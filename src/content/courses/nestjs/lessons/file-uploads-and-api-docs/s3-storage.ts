import type { Lesson } from "@/types/content";

const s3Storage: Lesson = {
  slug: "s3-storage",
  title: "AWS S3 Integration: SDK v3, Presigned URLs and Private Files",
  level: "advanced",
  minutes: 45,
  summary: "Store uploaded files in Amazon S3 from NestJS with the modular AWS SDK v3: a StorageService behind a token, presigned PUT and GET URLs for direct uploads and private downloads, multipart streaming for large files, least-privilege IAM and local development with MinIO.",
  objectives: [
    "Wrap `@aws-sdk/client-s3` in a Nest StorageModule with a configurable S3Client provider",
    "Issue presigned PUT and GET URLs so file bytes bypass the API process",
    "Verify direct uploads with HeadObject before marking files as available",
    "Stream large files with multipart uploads and understand S3's part limits",
    "Secure buckets with Block Public Access, IAM roles and least-privilege policies",
  ],
  keyConcepts: ["S3Client", "PutObjectCommand", "HeadObjectCommand", "getSignedUrl", "Presigned URL", "SigV4", "Multipart upload", "@aws-sdk/lib-storage", "Block Public Access", "IAM role", "MinIO", "forcePathStyle"],

  what: `**Amazon S3** is object storage: you put bytes under a **key** (\`products/42/3f9c.webp\`) in a **bucket** and read them back over HTTPS. There are no folders, only key prefixes, and objects are immutable: a "change" is a new PUT.

From Node you use the modular **AWS SDK for JavaScript v3**:

- \`@aws-sdk/client-s3\`: \`S3Client\` plus one command class per operation (\`PutObjectCommand\`, \`GetObjectCommand\`, \`HeadObjectCommand\`, \`DeleteObjectCommand\`, \`ListObjectsV2Command\`), sent with \`client.send(command)\`.
- \`@aws-sdk/s3-request-presigner\`: \`getSignedUrl(client, command, { expiresIn })\` creates a **presigned URL**, a time-limited URL that lets someone without AWS credentials perform exactly one operation on one key.
- \`@aws-sdk/lib-storage\`: \`Upload\`, which streams a body of unknown length to S3 using **multipart upload**.

In Nest, these live behind a \`StorageService\` provider so controllers and services never import the SDK directly.`,

  why: `Keeping user files on the API server's disk does not survive production: containers are ephemeral, replicas do not share disks, and backups, replication and CDN delivery must all be built by hand. S3 gives durable storage, lifecycle rules, encryption at rest by default and cheap delivery through CloudFront.

The *way* you integrate matters too. Proxying every upload through Nest with memory storage ties RAM and event-loop time to file size (see the previous lesson). **Presigned URLs** let browsers and mobile apps upload and download directly to S3 while the API still decides *who* may write *which key* with *which content type* and for *how long*. Private files (invoices, ID documents) stay private: the bucket blocks public access and every download is a short-lived signed GET issued after an authorisation check.`,

  how: `**Direct upload flow (recommended for user content):**

1. Client calls \`POST /products/42/images\` with \`{ contentType, size }\`. A guard and the service check permissions, size and allowed types.
2. The service generates a key (\`products/42/<uuid>.webp\`), stores an \`Upload\` row with status \`PENDING\`, and calls \`getSignedUrl(s3, new PutObjectCommand({ Bucket, Key, ContentType }), { expiresIn: 300 })\`.
3. The client \`PUT\`s the bytes to that URL with the same \`Content-Type\`. S3 recomputes the SigV4 signature from the request; a different key, method or signed header, or an expired URL, gives **403**.
4. The client calls \`POST /uploads/:id/complete\` (or an S3 event notification triggers a worker). The API sends \`HeadObjectCommand\` to confirm the object exists, checks \`ContentLength\` and \`ContentType\`, optionally queues scanning and image processing, then marks the row \`READY\`.
5. Downloads: \`GET /files/:id\` checks access and responds with a redirect to a presigned \`GetObjectCommand\` URL valid for a few minutes, or the file is served publicly through CloudFront with Origin Access Control when it is not sensitive.

The SDK signs requests with credentials from the **default provider chain**: environment variables, shared config, or, in production, the IAM role of the ECS task, EKS pod (IRSA or EKS Pod Identity) or EC2 instance.`,

  subtopics: [
    {
      title: "A StorageModule with an S3Client provider",
      body: `Create **one** \`S3Client\` per process (it holds an HTTP connection pool) through a factory provider that reads validated config. Expose a small \`StorageService\` contract (\`putObject\`, \`presignPut\`, \`presignGet\`, \`head\`, \`delete\`) under a token, so tests and local development can swap the implementation.

Do not pass \`accessKeyId\` / \`secretAccessKey\` in production code. Leave \`credentials\` unset and let the SDK use the role attached to the workload. For local development against **MinIO** or **LocalStack**, set \`endpoint\` and \`forcePathStyle: true\` (path-style URLs: \`http://localhost:9000/bucket/key\`).

Since early 2025, SDK v3 adds integrity checksums (CRC32) to uploads by default (\`requestChecksumCalculation: "WHEN_SUPPORTED"\`). Some S3-compatible services reject them; set \`requestChecksumCalculation: "WHEN_REQUIRED"\` and \`responseChecksumValidation: "WHEN_REQUIRED"\` for those.`,
      code: {
        language: "typescript",
        filename: "src/storage/storage.module.ts",
        code: `export const S3 = Symbol("S3_CLIENT");
export const STORAGE = Symbol("STORAGE");

@Global()
@Module({
  providers: [
    {
      provide: S3,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new S3Client({
          region: config.getOrThrow("AWS_REGION"),
          endpoint: config.get("S3_ENDPOINT"),           // only set for MinIO/LocalStack
          forcePathStyle: config.get("S3_ENDPOINT") !== undefined,
        }),
    },
    { provide: STORAGE, useClass: S3StorageService },
  ],
  exports: [STORAGE],
})
export class StorageModule implements OnApplicationShutdown {
  constructor(@Inject(S3) private readonly s3: S3Client) {}
  onApplicationShutdown() { this.s3.destroy(); }
}`,
      },
    },
    {
      title: "Presigned PUT and GET URLs",
      body: `\`getSignedUrl\` runs locally: it does not call AWS. It computes a **SigV4** signature over the method, host, path, query parameters (including \`X-Amz-Expires\`) and the headers you included in the command, using your current credentials. Consequences:

- Whatever you put in the command (\`ContentType\`, \`ContentDisposition\`, \`Metadata\`) becomes part of the signature; the client must send matching headers.
- A presigned PUT cannot enforce a **maximum size**. Check the declared size before signing and verify \`ContentLength\` with \`HeadObject\` afterwards, or use a **presigned POST** (\`@aws-sdk/s3-presigned-post\`) with a \`content-length-range\` condition, which S3 enforces.
- Expiry is at most 7 days, and never longer than the credentials that signed it: a URL signed with a role's temporary credentials stops working when those credentials expire. Use minutes, not days.
- Anyone holding the URL can use it until it expires. Treat it like a bearer token: do not log it.`,
      code: {
        language: "typescript",
        filename: "src/storage/s3-storage.service.ts",
        code: `@Injectable()
export class S3StorageService implements StorageService {
  private readonly bucket: string;
  constructor(@Inject(S3) private readonly s3: S3Client, config: ConfigService) {
    this.bucket = config.getOrThrow("S3_BUCKET");
  }

  presignPut(key: string, contentType: string, expiresIn = 300) {
    return getSignedUrl(this.s3, new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: contentType }), { expiresIn });
  }

  presignGet(key: string, downloadName: string, expiresIn = 120) {
    const cmd = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ResponseContentDisposition: \`attachment; filename="\${downloadName}"\`,
    });
    return getSignedUrl(this.s3, cmd, { expiresIn });
  }

  async head(key: string) {
    try {
      const out = await this.s3.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return { size: out.ContentLength ?? 0, contentType: out.ContentType ?? "" };
    } catch (err) {
      if (err instanceof NotFound) return null;
      throw err;
    }
  }
}`,
      },
    },
    {
      title: "Server-side uploads and multipart streaming",
      body: `When the API itself produces or must transform the file (generated PDFs, re-encoded images, CSV exports), upload from Nest:

- Small buffers: \`s3.send(new PutObjectCommand({ Bucket, Key, Body: buffer, ContentType }))\`.
- Streams or unknown length: \`new Upload({ client: s3, params: { Bucket, Key, Body: stream }, partSize: 8 * 1024 * 1024, queueSize: 4 }).done()\`. It buffers one part at a time per queue slot, so memory stays around \`partSize × queueSize\` regardless of file size.

S3 multipart rules: every part except the last must be **at least 5 MiB** and at most 5 GiB, and an upload has **at most 10,000 parts**, so the part size must grow with the object size. Abandoned multipart uploads keep their parts (and keep costing money) until aborted: add a lifecycle rule \`AbortIncompleteMultipartUpload\` after a few days.`,
    },
    {
      title: "Bucket security and IAM",
      body: `Secure defaults for new buckets: **S3 Block Public Access** is on, **Object Ownership** is "bucket owner enforced" (ACLs disabled), and objects are encrypted at rest with SSE-S3. Keep it that way and grant access through IAM:

- The API's role gets only what it uses, scoped to its prefix: \`s3:PutObject\`, \`s3:GetObject\`, \`s3:DeleteObject\` on \`arn:aws:s3:::shop-uploads/products/*\` (and \`s3:ListBucket\` with a prefix condition if it lists).
- Public assets (product photos) are served by **CloudFront with Origin Access Control**, so the bucket itself stays private.
- Private documents are only reachable through short presigned GETs issued after an authorisation check in Nest.
- Configure **CORS** on the bucket for direct browser uploads: allow \`PUT\` from your web origins with the \`Content-Type\` header.
- Add lifecycle rules for temporary prefixes (\`tmp/\`, unconfirmed uploads) and versioning for data you cannot lose.`,
    },
  ],

  syntax: {
    body: "The SDK v3 calls you will use most (display only).",
    code: {
      language: "typescript",
      code: `import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Upload } from "@aws-sdk/lib-storage";

const s3 = new S3Client({ region: "eu-west-1" });
await s3.send(new PutObjectCommand({ Bucket: "shop-uploads", Key: "reports/r1.csv", Body: csv, ContentType: "text/csv" }));
const head = await s3.send(new HeadObjectCommand({ Bucket: "shop-uploads", Key: "reports/r1.csv" }));
const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket: "shop-uploads", Key: "reports/r1.csv" }), { expiresIn: 120 });
await new Upload({ client: s3, params: { Bucket: "shop-uploads", Key: "exports/big.csv", Body: stream } }).done();
await s3.send(new DeleteObjectCommand({ Bucket: "shop-uploads", Key: "reports/r1.csv" }));`,
    },
  },

  examples: [
    {
      id: "object-keys",
      title: "Designing object keys",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

// The id comes from crypto.randomUUID() in real code; it is passed in here so the output is stable.
function objectKey({ tenantId, kind, ownerId, contentType, id }) {
  const ext = EXT[contentType];
  if (!ext) throw new Error("Unsupported content type " + contentType);
  return ["tenants", tenantId, kind, ownerId, id + "." + ext].join("/");
}

const key = objectKey({ tenantId: "t1", kind: "products", ownerId: "42", contentType: "image/webp", id: "3f9c2a7e" });
console.log(key);

// The prefix makes IAM scoping and lifecycle rules simple
const allowedPrefix = "tenants/t1/";
console.log(key.startsWith(allowedPrefix));

// The client's file name is metadata only, never part of the key
const original = "../../My Photo.WEBP";
console.log(JSON.stringify({ key, originalName: original }));

try {
  objectKey({ tenantId: "t1", kind: "products", ownerId: "42", contentType: "text/html", id: "x" });
} catch (err) {
  console.log(err.message);
}`,
      expectedOutput: `tenants/t1/products/42/3f9c2a7e.webp
true
{"key":"tenants/t1/products/42/3f9c2a7e.webp","originalName":"../../My Photo.WEBP"}
Unsupported content type text/html`,
      explanation: "Generated keys avoid collisions and path tricks, and the extension comes from the validated content type, not from the client. A tenant/entity prefix lets one IAM policy (`tenants/t1/*`) or lifecycle rule target exactly the right objects.",
    },
    {
      id: "presign-model",
      title: "How a presigned URL is signed and verified (HMAC model)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A simplified model of SigV4 presigning: the signer and S3 share a secret-derived key.
const enc = new TextEncoder();
const toHex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

const canonical = (method, path, contentType, expires) => [method, path, contentType, expires].join("\\n");

async function presign(secret, { method, key, contentType, expires }) {
  const sig = await hmac(secret, canonical(method, "/" + key, contentType, expires));
  return "/" + key + "?expires=" + expires + "&sig=" + sig;
}

// What S3 does when the request arrives
async function handle(secret, { method, url, contentType, now }) {
  const u = new URL(url, "https://shop-uploads.s3.amazonaws.com");
  const expires = Number(u.searchParams.get("expires"));
  if (now > expires) return "403 Request has expired";
  const expected = await hmac(secret, canonical(method, u.pathname, contentType, expires));
  return expected === u.searchParams.get("sig") ? "200 OK" : "403 SignatureDoesNotMatch";
}

const SECRET = "server-side-secret";
const url = await presign(SECRET, { method: "PUT", key: "products/42/a.webp", contentType: "image/webp", expires: 1000 });

console.log(await handle(SECRET, { method: "PUT", url, contentType: "image/webp", now: 900 }));
console.log(await handle(SECRET, { method: "PUT", url, contentType: "text/html", now: 900 }));
console.log(await handle(SECRET, { method: "PUT", url: url.replace("a.webp", "b.webp"), contentType: "image/webp", now: 900 }));
console.log(await handle(SECRET, { method: "DELETE", url, contentType: "image/webp", now: 900 }));
console.log(await handle(SECRET, { method: "PUT", url, contentType: "image/webp", now: 1001 }));`,
      expectedOutput: `200 OK
403 SignatureDoesNotMatch
403 SignatureDoesNotMatch
403 SignatureDoesNotMatch
403 Request has expired`,
      explanation: "The URL carries a signature over method, path, signed headers and expiry, so changing any of them invalidates it, and the client never sees the secret. Real SigV4 derives a signing key from the secret access key, date, region and service and signs a canonical request, but the security properties are the ones shown. Production verifiers also compare signatures in constant time.",
    },
    {
      id: "multipart-plan",
      title: "Choosing a multipart part size",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const MiB = 1024 * 1024;
const GiB = 1024 * MiB;
const MIN_PART = 5 * MiB;
const MAX_PARTS = 10000;

function planParts(size, preferred = 8 * MiB) {
  const partSize = Math.max(preferred, MIN_PART, Math.ceil(size / MAX_PARTS));
  const parts = Math.max(1, Math.ceil(size / partSize));
  const last = size - (parts - 1) * partSize;
  return { partSizeMiB: +(partSize / MiB).toFixed(2), parts, lastPartMiB: +(last / MiB).toFixed(2) };
}

console.log(planParts(20 * MiB));
console.log(planParts(1 * GiB));
console.log(planParts(200 * GiB)); // 8 MiB parts would need 25,600 parts: too many

// Memory used by lib-storage's Upload is roughly partSize x queueSize
const queueSize = 4;
console.log("buffer ~", 8 * queueSize, "MiB for any file size");`,
      expectedOutput: `{ partSizeMiB: 8, parts: 3, lastPartMiB: 4 }
{ partSizeMiB: 8, parts: 128, lastPartMiB: 8 }
{ partSizeMiB: 20.48, parts: 10000, lastPartMiB: 20.48 }
buffer ~ 32 MiB for any file size`,
      explanation: "Only the last part may be smaller than 5 MiB. For very large objects the 10,000-part limit forces bigger parts. `@aws-sdk/lib-storage` picks part sizes for you, but knowing the limits explains its memory use and why tiny `partSize` values fail on huge files.",
    },
    {
      id: "uploads-flow",
      title: "Real-world: direct upload with confirmation",
      level: "real-world",
      language: "typescript",
      code: `@Controller("products/:productId/images")
@UseGuards(JwtAuthGuard, PoliciesGuard)
export class ProductImagesController {
  constructor(private readonly images: ProductImagesService) {}

  @Post()
  @CheckPolicies((ability) => ability.can("update", "Product"))
  start(@Param("productId", ParseUUIDPipe) productId: string, @Body() dto: StartUploadDto) {
    return this.images.start(productId, dto); // { uploadId, url, headers: { "Content-Type": ... } }
  }

  @Post(":uploadId/complete")
  complete(@Param("uploadId", ParseUUIDPipe) uploadId: string) {
    return this.images.complete(uploadId);
  }
}

@Injectable()
export class ProductImagesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE) private readonly storage: StorageService,
    @InjectQueue("images") private readonly queue: Queue,
  ) {}

  async start(productId: string, { contentType, size }: StartUploadDto) {
    if (!ALLOWED.has(contentType)) throw new UnsupportedMediaTypeException();
    if (size > 10 * 1024 * 1024) throw new PayloadTooLargeException();
    const key = \`products/\${productId}/\${randomUUID()}.\${EXT[contentType]}\`;
    const upload = await this.prisma.upload.create({ data: { productId, key, contentType, declaredSize: size, status: "PENDING" } });
    const url = await this.storage.presignPut(key, contentType, 300);
    return { uploadId: upload.id, url, headers: { "Content-Type": contentType } };
  }

  async complete(uploadId: string) {
    const upload = await this.prisma.upload.findUniqueOrThrow({ where: { id: uploadId } });
    if (upload.status !== "PENDING") return upload;                 // idempotent
    const head = await this.storage.head(upload.key);
    if (!head) throw new BadRequestException("Object not uploaded yet");
    if (head.size > 10 * 1024 * 1024 || head.contentType !== upload.contentType) {
      await this.storage.delete(upload.key);
      return this.prisma.upload.update({ where: { id: uploadId }, data: { status: "REJECTED" } });
    }
    const ready = await this.prisma.upload.update({ where: { id: uploadId }, data: { status: "PROCESSING", size: head.size } });
    await this.queue.add("process-image", { uploadId }, { jobId: uploadId }); // sniff, scan, resize, then READY
    return ready;
  }
}`,
      explanation: "The API never touches file bytes, yet it controls everything: who can upload, which key, which type, how big and for how long. `complete` is idempotent and re-checks the real object, because the client could have uploaded something else or nothing at all. A daily job deletes `PENDING` rows older than a day together with their objects.",
    },
  ],

  internals: `**Signature Version 4**: the SDK builds a *canonical request* (method, URI-encoded path, sorted query string, signed headers, payload hash; presigned URLs use \`UNSIGNED-PAYLOAD\`), hashes it, and signs a *string to sign* that includes the timestamp and a credential scope (\`date/region/s3/aws4_request\`) with a key derived by chained HMAC-SHA256 from the secret key. Presigned URLs carry \`X-Amz-Algorithm\`, \`X-Amz-Credential\`, \`X-Amz-Date\`, \`X-Amz-Expires\`, \`X-Amz-SignedHeaders\`, \`X-Amz-Signature\` (and \`X-Amz-Security-Token\` for temporary credentials) as query parameters. S3 repeats the computation and compares.

**SDK v3 architecture**: each \`client.send(command)\` runs a middleware stack (serialize, build, retry, sign, deserialize). Retries use the standard mode with exponential backoff and a retry quota. The Node HTTP handler keeps sockets alive (\`maxSockets\` 50 by default), which is why you share one client per process and call \`destroy()\` on shutdown.

**Consistency**: since December 2020, S3 provides strong read-after-write consistency for PUTs and DELETEs, so a \`HeadObject\` right after the client's PUT sees the new object.`,

  mistakes: [
    {
      title: "Hard-coding access keys",
      explanation: "Long-lived keys in code or images leak through repositories, logs and container registries. Use the workload's IAM role; locally use `aws sso login` profiles or MinIO credentials from `.env`.",
      wrong: { language: "typescript", code: `new S3Client({ region: "eu-west-1", credentials: { accessKeyId: "AKIA...", secretAccessKey: "..." } })` },
      right: { language: "typescript", code: `new S3Client({ region: config.getOrThrow("AWS_REGION") }) // default provider chain → IAM role` },
    },
    {
      title: "Trusting a presigned PUT to limit size or content",
      explanation: "A presigned PUT allows any body. Confirm the object afterwards with `HeadObject` (size, content type) and process it asynchronously, or use a presigned POST with a `content-length-range` condition.",
    },
    {
      title: "Making the bucket public to serve images",
      explanation: "Disabling Block Public Access exposes every object, including ones uploaded under the wrong prefix. Serve public assets via CloudFront with Origin Access Control and keep the bucket private.",
    },
    {
      title: "Creating an S3Client per request",
      explanation: "Each client has its own connection pool and credential cache; per-request clients waste sockets and repeatedly resolve credentials. Provide one client as a singleton.",
      wrong: { language: "typescript", code: `async upload(file) { const s3 = new S3Client({}); await s3.send(...); }` },
      right: { language: "typescript", code: `constructor(@Inject(S3) private readonly s3: S3Client) {}` },
    },
  ],

  bestPractices: [
    "Hide the SDK behind a `StorageService` token; one `S3Client` per process, destroyed on shutdown.",
    "Use presigned PUT/POST for uploads and short presigned GET (or CloudFront) for downloads; keep expiries in minutes.",
    "Generate keys under tenant/entity prefixes; store the original file name only as metadata.",
    "Track uploads in the database (`PENDING` → `PROCESSING` → `READY`/`REJECTED`) and verify with `HeadObject` before use.",
    "Keep Block Public Access on, grant prefix-scoped IAM permissions to the workload role, and never ship access keys.",
    "Add lifecycle rules for incomplete multipart uploads and temporary prefixes; enable versioning for irreplaceable data.",
    "Develop locally against MinIO or LocalStack with `endpoint` and `forcePathStyle: true`.",
  ],

  interview: [
    {
      question: "Why use presigned URLs instead of uploading through the API?",
      answer: "The API stays the authority (authentication, authorisation, key choice, content type, expiry) but does not carry the bytes, so file size no longer affects API memory, CPU or request timeouts, and uploads scale with S3. The trade-offs: the API must verify the object after upload (HeadObject, scanning), a presigned PUT cannot cap size (use presigned POST or verify), and the URL is a bearer credential until it expires.",
      level: "intermediate",
    },
    {
      question: "How do you serve private files (invoices) from S3 to the right user?",
      answer: "Keep the bucket private. The client calls a Nest endpoint; a guard/policy checks that the user may read that invoice; the service returns or redirects to a presigned GET for that key with a short expiry (one or two minutes) and `ResponseContentDisposition` set to attachment with a safe file name. Never expose bucket listing or predictable public URLs. For high traffic, CloudFront signed URLs or cookies follow the same idea at the CDN.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "confirm-upload",
      title: "Decide the status of a direct upload",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `confirmUpload(upload, head, now)`.\n\n- `upload`: `{ status, contentType, maxSize, createdAt }` (times in ms).\n- `head`: the `HeadObject` result `{ size, contentType }`, or `null` if the object does not exist.\n- Pending uploads expire `15 * 60 * 1000` ms after `createdAt`.\n\nReturn, checking in this order:\n1. `{ status: upload.status, changed: false }` if `upload.status` is not `\"PENDING\"` (idempotent).\n2. `{ status: \"EXPIRED\", changed: true }` if `now - createdAt > 15 minutes`.\n3. `{ status: \"PENDING\", changed: false, reason: \"not uploaded\" }` if `head` is `null`.\n4. `{ status: \"REJECTED\", changed: true, reason: \"too large\" }` if `head.size > maxSize`.\n5. `{ status: \"REJECTED\", changed: true, reason: \"content type mismatch\" }` if the types differ.\n6. Otherwise `{ status: \"PROCESSING\", changed: true }`.",
      requirements: ["Follow the order exactly", "Return a new object; do not mutate inputs", "Exactly 15 minutes is still valid"],
      starter: `function confirmUpload(upload, head, now) {
  if (!head) return { status: "REJECTED", changed: true, reason: "not uploaded" };
  return { status: "PROCESSING", changed: true };
}
`,
      hints: [
        "Handle the idempotent case first: an upload that is already processed must not be re-evaluated.",
        "Use `>` for the expiry and size comparisons so boundary values are accepted.",
      ],
      tests: [
        { description: "valid upload", call: `confirmUpload({ status: "PENDING", contentType: "image/png", maxSize: 100, createdAt: 0 }, { size: 100, contentType: "image/png" }, 1000)`, expected: { status: "PROCESSING", changed: true } },
        { description: "not uploaded yet", call: `confirmUpload({ status: "PENDING", contentType: "image/png", maxSize: 100, createdAt: 0 }, null, 1000)`, expected: { status: "PENDING", changed: false, reason: "not uploaded" } },
        { description: "too large", call: `confirmUpload({ status: "PENDING", contentType: "image/png", maxSize: 100, createdAt: 0 }, { size: 101, contentType: "image/png" }, 1000)`, expected: { status: "REJECTED", changed: true, reason: "too large" } },
        { description: "type mismatch", call: `confirmUpload({ status: "PENDING", contentType: "image/png", maxSize: 100, createdAt: 0 }, { size: 10, contentType: "text/html" }, 1000)`, expected: { status: "REJECTED", changed: true, reason: "content type mismatch" } },
        { description: "already processed is idempotent", call: `confirmUpload({ status: "READY", contentType: "image/png", maxSize: 100, createdAt: 0 }, null, 99999999)`, expected: { status: "READY", changed: false }, hidden: true },
        { description: "expired beats everything else", call: `confirmUpload({ status: "PENDING", contentType: "image/png", maxSize: 100, createdAt: 0 }, { size: 1, contentType: "image/png" }, 900001)`, expected: { status: "EXPIRED", changed: true }, hidden: true },
        { description: "exactly 15 minutes is valid", call: `confirmUpload({ status: "PENDING", contentType: "image/png", maxSize: 100, createdAt: 0 }, { size: 1, contentType: "image/png" }, 900000)`, expected: { status: "PROCESSING", changed: true }, hidden: true },
      ],
      solution: `const TTL = 15 * 60 * 1000;

function confirmUpload(upload, head, now) {
  if (upload.status !== "PENDING") return { status: upload.status, changed: false };
  if (now - upload.createdAt > TTL) return { status: "EXPIRED", changed: true };
  if (head === null) return { status: "PENDING", changed: false, reason: "not uploaded" };
  if (head.size > upload.maxSize) return { status: "REJECTED", changed: true, reason: "too large" };
  if (head.contentType !== upload.contentType) return { status: "REJECTED", changed: true, reason: "content type mismatch" };
  return { status: "PROCESSING", changed: true };
}`,
      explanation: "This is the decision inside `complete()`: idempotency first, so retries and duplicate S3 events are harmless; then expiry, existence and the checks a presigned PUT cannot enforce. `changed` tells the caller whether to write to the database and enqueue processing.",
    },
    {
      kind: "self-check",
      id: "iam-policy",
      title: "Write a least-privilege IAM policy for the API role",
      difficulty: "medium",
      language: "json",
      prompt: "The shop API stores product images under `products/` and invoices under `invoices/` in the bucket `shop-uploads`. It uploads, reads and deletes objects and checks existence with HeadObject. It never lists the bucket and must not touch any other prefix. Write the IAM policy attached to the API's role.",
      requirements: ["Only the actions the API uses", "Only the two prefixes", "No wildcards on the bucket name or `s3:*`"],
      hints: [
        "`HeadObject` is authorised by `s3:GetObject`.",
        "Object-level actions take object ARNs like `arn:aws:s3:::bucket/prefix/*`.",
      ],
      checklist: [
        "`Version` is `2012-10-17`",
        "Actions are limited to `s3:PutObject`, `s3:GetObject` and `s3:DeleteObject`",
        "Resources are exactly `arn:aws:s3:::shop-uploads/products/*` and `arn:aws:s3:::shop-uploads/invoices/*`",
        "No `s3:ListBucket`, no `s3:*`, no `Resource: \"*\"`",
      ],
      solution: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ApiObjectAccess",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": [
        "arn:aws:s3:::shop-uploads/products/*",
        "arn:aws:s3:::shop-uploads/invoices/*"
      ]
    }
  ]
}`,
      explanation: "Presigned URLs are signed with the role's credentials, so they can never exceed this policy: even a leaked or forged presign request cannot reach other prefixes. Without `s3:ListBucket`, HeadObject on a missing key returns 403 instead of 404, which the storage service should treat as \"not found\" or the policy should add a prefix-scoped `ListBucket`.",
    },
  ],

  quiz: [
    {
      id: "q-s3-presign-network",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`getSignedUrl()` makes a request to AWS to create the presigned URL.",
      answer: false,
      explanation: "Signing is a local computation with the current credentials. Whether the URL works is only checked by S3 when it is used.",
    },
    {
      id: "q-s3-size",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You presign a PUT for an avatar after checking the client's declared size of 200 KB. What stops the client from uploading 2 GB?",
      options: ["The presigned URL embeds the size", "Nothing in the PUT itself; verify with HeadObject afterwards or use a presigned POST with content-length-range", "S3 rejects objects larger than the declared Content-Type allows", "The Multer limit on the API"],
      answer: 1,
      optionNotes: ["Presigned PUTs do not sign the body length by default.", null, "Content-Type does not imply a size.", "The bytes never pass through the API."],
      explanation: "Size enforcement needs a POST policy condition or a post-upload check.",
    },
    {
      id: "q-s3-local",
      format: "multiple",
      category: "completion",
      difficulty: "easy",
      prompt: "Which `S3Client` options are typically needed to talk to a local MinIO? (Select all that apply)",
      options: ["`endpoint: \"http://localhost:9000\"`", "`forcePathStyle: true`", "`useAccelerateEndpoint: true`", "`region` (any value, e.g. `us-east-1`)"],
      answers: [0, 1, 3],
      explanation: "MinIO is addressed by URL with path-style buckets; the SDK still requires a region for signing. Transfer acceleration is an AWS-only feature.",
    },
    {
      id: "q-s3-parts",
      format: "text",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the maximum number of parts in one S3 multipart upload? (number)",
      accepted: ["10000", "10,000"],
      explanation: "With at most 10,000 parts, large objects need larger parts; the minimum part size (except the last) is 5 MiB.",
    },
  ],

  recap: [
    "SDK v3 is modular: `S3Client` + command objects, `getSignedUrl` for presigning, `lib-storage` `Upload` for streaming multipart.",
    "In Nest, one client provider and a `StorageService` behind a token; credentials come from the workload's IAM role.",
    "Direct uploads: authorise and presign in Nest, client PUTs to S3, then confirm with HeadObject and process asynchronously.",
    "Presigned URLs are local SigV4 signatures, short-lived bearer credentials, bounded by the signer's permissions.",
    "Keep buckets private (Block Public Access, ACLs disabled), serve public assets via CloudFront OAC, scope IAM to prefixes.",
  ],

  flashcards: [
    { id: "fc-s3-presign", kind: "definition", front: "Presigned URL?", back: "A URL carrying a SigV4 signature and expiry that lets its holder perform one specific S3 operation on one key without AWS credentials." },
    { id: "fc-s3-multipart", kind: "concept", front: "S3 multipart limits?", back: "Parts 5 MiB to 5 GiB (last part may be smaller), at most 10,000 parts; abort incomplete uploads with a lifecycle rule." },
    { id: "fc-s3-local", kind: "syntax", front: "S3Client for MinIO?", back: "`new S3Client({ region: 'us-east-1', endpoint: 'http://localhost:9000', forcePathStyle: true })`" },
    { id: "fc-s3-head", kind: "concept", front: "Why HeadObject after a direct upload?", back: "To confirm the object exists and check its real size and content type, which a presigned PUT does not enforce." },
  ],

  references: [
    { label: "AWS SDK for JavaScript v3: S3 client", url: "https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/client/s3/" },
    { label: "Amazon S3: Uploading objects with presigned URLs", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html" },
    { label: "Amazon S3: Multipart upload limits", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/qfacts.html" },
    { label: "Amazon S3: Blocking public access", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html" },
    { label: "AWS Signature Version 4", url: "https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_sigv.html" },
    { label: "MinIO documentation", url: "https://min.io/docs/minio/linux/index.html" },
  ],
};

export default s3Storage;
