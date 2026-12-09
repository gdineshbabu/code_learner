import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Amazon S3 fundamentals                                            */
/* -------------------------------------------------------------------------- */

const amazonS3: Lesson = {
  slug: "amazon-s3",
  title: "Amazon S3: Buckets, Objects, Consistency, Versioning and Secure Access",
  level: "beginner",
  minutes: 40,
  summary: "Store any amount of data as objects in S3: keys and prefixes, strong consistency, versioning and delete markers, encryption defaults, Block Public Access, presigned URLs and multipart uploads.",
  objectives: [
    "Explain buckets, objects, keys and why S3 has no real folders",
    "Predict the behaviour of overwrite and delete in versioned buckets",
    "Secure buckets with Block Public Access, bucket policies and default encryption",
    "Use presigned URLs and multipart upload for direct client uploads of large files",
    "List objects efficiently with prefixes and delimiters",
  ],
  keyConcepts: ["Bucket", "Object and key", "Prefix and delimiter", "Strong consistency", "Versioning", "Delete marker", "Block Public Access", "SSE-S3 / SSE-KMS", "Presigned URL", "Multipart upload"],

  what: `**Amazon Simple Storage Service (S3)** is object storage with practically unlimited capacity. You store **objects** (any bytes: images, logs, backups, Parquet files, static websites) in **buckets**. Each object has a **key** (its full name, e.g. \`invoices/2026/03/inv-1042.pdf\`), the data (up to 5 TB), **metadata**, and optionally a **version ID** and **tags**.

S3 is a **regional** service designed for **99.999999999% (11 nines) durability**: objects are stored redundantly across at least three Availability Zones (except One Zone classes). It is accessed through an HTTPS API (\`PutObject\`, \`GetObject\`, \`ListObjectsV2\`…), not mounted like a disk.`,

  why: `Almost every AWS architecture uses S3: user uploads, static website assets served through CloudFront, application logs, data lakes, backups and build artefacts. It solves problems that file servers and disks handle badly:

- **Scale without planning:** no volumes to grow; store petabytes.
- **Durability:** 11 nines means that if you store 10 million objects, you can expect to lose one about every 10,000 years.
- **Cost tiers:** storage classes from frequent access down to about $1 per TB-month for archives (next lesson).
- **Decoupling:** clients can upload directly to S3 with presigned URLs, keeping large files off your servers.

Misconfigured S3 access is also one of the most common causes of cloud data leaks, so knowing its security model is essential.`,

  how: `### Namespace

Bucket names are **globally unique** across all AWS accounts (3–63 lowercase characters). Inside a bucket the namespace is **flat**: \`photos/2026/cat.jpg\` is one key; the slashes only *look* like folders. The console and \`ListObjectsV2\` simulate folders by grouping keys on a **prefix** and a **delimiter** (\`/\`), returning **CommonPrefixes**.

### Consistency

Since December 2020, S3 provides **strong read-after-write consistency** for all PUT, DELETE and LIST operations at no extra cost: after a successful write, any subsequent read or list returns the new data. (Before, overwrites and deletes were only eventually consistent.)

### Versioning

A bucket is *unversioned*, *versioning-enabled* or *versioning-suspended*. With versioning enabled, every PUT creates a new **version** with its own version ID, and a DELETE without a version ID does not remove data: it inserts a **delete marker** that becomes the current version, so GETs return 404 while older versions remain recoverable.

### Access and encryption

Access is denied by default. It is granted through **IAM policies** (on users and roles), **bucket policies** (resource-based JSON on the bucket) and, rarely today, ACLs (disabled by default via *Object Ownership: Bucket owner enforced*). **Block Public Access** settings override any policy that would make data public and are on by default for new buckets. Since January 2023, all new objects are encrypted at rest by default with **SSE-S3**; you can choose **SSE-KMS** for key-level access control and audit.`,

  subtopics: [
    {
      title: "Keys, prefixes and listing",
      body: `\`ListObjectsV2\` returns up to 1,000 keys per page in UTF-8 binary order, with a continuation token for the next page. Passing \`Prefix=photos/2026/\` and \`Delimiter=/\` returns the objects directly "in" that folder plus the next level of "subfolders" as \`CommonPrefixes\`.

Prefixes also matter for performance: S3 supports at least **3,500 PUT/COPY/POST/DELETE** and **5,500 GET/HEAD requests per second per partitioned prefix**, and partitions automatically as load grows. Spreading hot traffic across several prefixes increases aggregate throughput.`,
    },
    {
      title: "Versioning, delete markers and MFA delete",
      body: `Versioning protects against accidental overwrites and deletes, and is required for replication (CRR/SRR) and Object Lock. Each version is billed as a separate object, so combine versioning with lifecycle rules that expire **noncurrent versions** after N days.

To permanently delete an object in a versioned bucket you must delete **each version ID** explicitly. **MFA Delete** (root user only) additionally requires an MFA code to permanently delete versions or change versioning state; **Object Lock** (WORM) prevents deletion for a retention period, e.g. for compliance or ransomware protection.`,
    },
    {
      title: "Security: Block Public Access, bucket policies and encryption",
      body: `A bucket policy grants access to principals, often with conditions. A common production policy denies any request not using TLS:`,
      code: {
        language: "json",
        filename: "bucket-policy.json",
        code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowAppRoleReadWriteUploads",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::111122223333:role/photo-api" },
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::acme-photos-prod/uploads/*"
    },
    {
      "Sid": "DenyInsecureTransport",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": ["arn:aws:s3:::acme-photos-prod", "arn:aws:s3:::acme-photos-prod/*"],
      "Condition": { "Bool": { "aws:SecureTransport": "false" } }
    }
  ]
}`,
      },
    },
    {
      title: "Presigned URLs and multipart upload",
      body: `A **presigned URL** embeds a SigV4 signature made with *your* credentials, granting whoever holds the URL time-limited permission for one operation (e.g. \`PUT\` a specific key). Browsers and mobile apps upload straight to S3 without your servers proxying the bytes. Maximum validity is 7 days with long-term credentials, and never longer than the signing credentials themselves (a role session's URL dies when the session expires).

**Multipart upload** splits large objects into parts (5 MiB to 5 GiB each, up to 10,000 parts) uploaded in parallel and retried individually; it is required above 5 GB and recommended above ~100 MB. Incomplete uploads keep their parts (and you keep paying for them) until aborted, so add a lifecycle rule \`AbortIncompleteMultipartUpload\`.`,
    },
  ],

  syntax: {
    body: "Common S3 operations with the AWS CLI (non-runnable; outputs abbreviated):",
    code: {
      language: "bash",
      code: `aws s3api create-bucket --bucket acme-photos-prod --region eu-west-1 \\
  --create-bucket-configuration LocationConstraint=eu-west-1
aws s3api put-bucket-versioning --bucket acme-photos-prod \\
  --versioning-configuration Status=Enabled

aws s3 cp ./cat.jpg s3://acme-photos-prod/uploads/2026/cat.jpg
# upload: ./cat.jpg to s3://acme-photos-prod/uploads/2026/cat.jpg

aws s3api list-objects-v2 --bucket acme-photos-prod --prefix uploads/ --delimiter /
# { "CommonPrefixes": [ { "Prefix": "uploads/2025/" }, { "Prefix": "uploads/2026/" } ] }

aws s3 presign s3://acme-photos-prod/uploads/2026/cat.jpg --expires-in 900
# https://acme-photos-prod.s3.eu-west-1.amazonaws.com/uploads/2026/cat.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=900&...`,
    },
  },

  examples: [
    {
      id: "list-with-delimiter",
      title: "How ListObjectsV2 simulates folders",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const keys = [
  "index.html",
  "photos/2025/beach.jpg",
  "photos/2026/cat.jpg",
  "photos/2026/dog.jpg",
  "photos/readme.txt",
  "videos/intro.mp4",
].sort();

function listObjects(allKeys, prefix = "", delimiter) {
  const contents = [];
  const commonPrefixes = new Set();
  for (const key of allKeys) {
    if (!key.startsWith(prefix)) continue;
    const rest = key.slice(prefix.length);
    const idx = delimiter ? rest.indexOf(delimiter) : -1;
    if (idx === -1) contents.push(key);
    else commonPrefixes.add(prefix + rest.slice(0, idx + delimiter.length));
  }
  return { contents, commonPrefixes: [...commonPrefixes] };
}

console.log(listObjects(keys, "", "/"));
console.log(listObjects(keys, "photos/", "/"));
console.log(listObjects(keys, "photos/2026/").contents.length, "objects under photos/2026/");`,
      expectedOutput: `{ contents: [ 'index.html' ], commonPrefixes: [ 'photos/', 'videos/' ] }
{ contents: [ 'photos/readme.txt' ], commonPrefixes: [ 'photos/2025/', 'photos/2026/' ] }
2 objects under photos/2026/`,
      explanation: "There are no directories: grouping by delimiter happens at list time. Without a delimiter, a prefix lists every key beneath it recursively. This is also why \"renaming a folder\" in S3 means copying and deleting every object under the prefix.",
    },
    {
      id: "versioned-bucket",
      title: "Versioning and delete markers",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class VersionedBucket {
  constructor() { this.versions = new Map(); this.nextId = 1; }
  put(key, body) {
    const list = this.versions.get(key) || [];
    const id = "v" + this.nextId++;
    list.push({ id, body });
    this.versions.set(key, list);
    return id;
  }
  delete(key, versionId) {
    const list = this.versions.get(key) || [];
    if (versionId) { // permanent delete of one version
      this.versions.set(key, list.filter((v) => v.id !== versionId));
      return "deleted " + versionId;
    }
    list.push({ id: "v" + this.nextId++, deleteMarker: true });
    this.versions.set(key, list);
    return "delete marker added";
  }
  get(key, versionId) {
    const list = this.versions.get(key) || [];
    const v = versionId ? list.find((x) => x.id === versionId) : list[list.length - 1];
    if (!v || v.deleteMarker) return "404 NoSuchKey";
    return v.body;
  }
}

const b = new VersionedBucket();
b.put("report.csv", "draft");
b.put("report.csv", "final");
console.log(b.get("report.csv"));
console.log(b.delete("report.csv"));
console.log(b.get("report.csv"));
console.log(b.get("report.csv", "v1"));
console.log(b.delete("report.csv", "v3"));   // remove the delete marker
console.log(b.get("report.csv"));`,
      expectedOutput: `final
delete marker added
404 NoSuchKey
draft
deleted v3
final`,
      explanation: "A simple DELETE only adds a delete marker, so data is recoverable: removing the marker (deleting its version ID) restores the previous version. Every version is billed, which is why versioned buckets need lifecycle rules for noncurrent versions.",
    },
    {
      id: "multipart-plan",
      title: "Planning a multipart upload",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const MiB = 1024 * 1024;
const GiB = 1024 * MiB;
const MIN_PART = 5 * MiB, MAX_PART = 5 * GiB, MAX_PARTS = 10000;

function planMultipart(sizeBytes, preferredPart = 64 * MiB) {
  if (sizeBytes > 5 * 1024 * GiB) return { error: "objects are limited to 5 TiB" };
  // Grow the part size until the object fits in 10,000 parts
  let part = Math.max(MIN_PART, preferredPart);
  while (Math.ceil(sizeBytes / part) > MAX_PARTS) part *= 2;
  if (part > MAX_PART) return { error: "cannot fit" };
  return { partSizeMiB: part / MiB, parts: Math.ceil(sizeBytes / part) };
}

console.log("2 GiB video:  ", planMultipart(2 * GiB));
console.log("800 GiB dump: ", planMultipart(800 * GiB));
console.log("6 TiB archive:", planMultipart(6 * 1024 * GiB));`,
      expectedOutput: `2 GiB video:   { partSizeMiB: 64, parts: 32 }
800 GiB dump:  { partSizeMiB: 128, parts: 6400 }
6 TiB archive: { error: 'objects are limited to 5 TiB' }`,
      explanation: "Part size must keep the part count within 10,000, so very large objects need larger parts. Parts upload in parallel (higher throughput) and only failed parts are retried. The AWS SDKs' transfer managers (e.g. `@aws-sdk/lib-storage` `Upload`) apply the same logic for you.",
    },
    {
      id: "s3-monthly-bill",
      title: "Real-world: estimating an S3 bill",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Approximate us-east-1 S3 Standard prices
const PRICE = { storageGbMonth: 0.023, putPer1000: 0.005, getPer1000: 0.0004, egressPerGb: 0.09 };

function s3Monthly({ storedGb, puts, gets, egressGb }) {
  const lines = {
    storage: storedGb * PRICE.storageGbMonth,
    puts: (puts / 1000) * PRICE.putPer1000,
    gets: (gets / 1000) * PRICE.getPer1000,
    egress: Math.max(0, egressGb - 100) * PRICE.egressPerGb, // first 100 GB/month free
  };
  const total = Object.values(lines).reduce((a, b) => a + b, 0);
  return Object.fromEntries([...Object.entries(lines), ["total", total]].map(([k, v]) => [k, Number(v.toFixed(2))]));
}

// Photo app: 2 TB stored, 3M uploads, 60M views served directly from S3, 5 TB egress
console.log(s3Monthly({ storedGb: 2048, puts: 3e6, gets: 6e7, egressGb: 5120 }));`,
      expectedOutput: `{ storage: 47.1, puts: 15, gets: 24, egress: 451.8, total: 537.9 }`,
      explanation: "Storage is often the smallest line item: data transfer out to the internet dominates here. Serving images through CloudFront usually lowers egress cost per GB and offloads GET requests (transfer from S3 to CloudFront is free). Prices are approximate and Region-dependent.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Find S3 in the architecture: static assets flow from S3 through CloudFront to users, while the application tier reads and writes objects through the S3 API (ideally via a VPC gateway endpoint).",
  },

  internals: `### How S3 stores an object

S3 is a large distributed system of independent microservices. A PUT is received by a front-end fleet, authenticated and authorised, then the object is split and stored with **erasure coding** across many disks in at least three AZs before success is returned. Erasure coding (data + parity shards) achieves 11 nines of durability with less overhead than full copies. Background processes continuously verify checksums and repair lost shards.

### Index and consistency

A separate **index subsystem** maps bucket + key to the object's storage locations. The 2020 move to strong consistency was achieved by adding a replicated cache-coherence protocol (a "witness" that tracks the latest writes) in front of the metadata store, so reads never see stale index entries. LIST is also strongly consistent.

### Integrity

Clients can send a checksum (CRC32, CRC32C, SHA-1, SHA-256, and CRC64NVME) with uploads; S3 verifies it and stores it. Since 2025, the SDKs calculate CRC-based checksums by default.

> [!NOTE]
> S3 bucket names are part of DNS (\`bucket.s3.region.amazonaws.com\`), which is why they are globally unique and why names with dots break virtual-hosted-style HTTPS certificates.`,

  mistakes: [
    {
      title: "Disabling Block Public Access to share a few files",
      explanation: "Turning off Block Public Access to serve a website or share files risks exposing everything in the bucket through a later policy mistake. Serve public content through CloudFront with Origin Access Control and keep the bucket private, or use presigned URLs for individual files.",
      wrong: { language: "json", code: `{ "Effect": "Allow", "Principal": "*", "Action": "s3:GetObject", "Resource": "arn:aws:s3:::acme-assets/*" }` },
      right: { language: "json", code: `{\n  "Effect": "Allow",\n  "Principal": { "Service": "cloudfront.amazonaws.com" },\n  "Action": "s3:GetObject",\n  "Resource": "arn:aws:s3:::acme-assets/*",\n  "Condition": { "StringEquals": { "AWS:SourceArn": "arn:aws:cloudfront::111122223333:distribution/E1ABCDEF" } }\n}` },
    },
    {
      title: "Enabling versioning without lifecycle rules",
      explanation: "Every overwrite keeps the old version forever, so frequently updated objects silently multiply storage costs. Add `NoncurrentVersionExpiration` (e.g. 30 days, keep the newest 3 versions).",
    },
    {
      title: "Proxying large uploads through application servers",
      explanation: "Streaming user uploads through EC2 or Lambda wastes bandwidth, memory and time (and hits Lambda's 6 MB payload limit). Generate a presigned PUT URL or a presigned POST and let the client upload directly to S3.",
    },
    {
      title: "Treating S3 like a file system",
      explanation: "There are no atomic renames, appends or locks. Renaming a prefix means copying every object. Design key layouts and write-once patterns accordingly, or use EFS when you need POSIX semantics.",
    },
  ],

  bestPractices: [
    "Keep Block Public Access on at the account level; publish content through CloudFront with Origin Access Control.",
    "Use bucket-owner-enforced Object Ownership (ACLs disabled) and manage access with IAM and bucket policies.",
    "Deny non-TLS requests with an `aws:SecureTransport` condition; use SSE-KMS where you need key-level access control and audit.",
    "Enable versioning for important data, with lifecycle rules for noncurrent versions and incomplete multipart uploads.",
    "Upload directly from clients with presigned URLs; use multipart upload for files over ~100 MB.",
    "Access S3 from private subnets through a gateway VPC endpoint to avoid NAT Gateway data charges.",
  ],

  interview: [
    {
      question: "What consistency model does S3 provide today?",
      answer: "Strong read-after-write consistency for all operations, including overwrites, deletes and list operations, since December 2020, at no additional cost. Before that, new-object PUTs were read-after-write consistent but overwrites, deletes and lists were eventually consistent.",
      level: "beginner",
    },
    {
      question: "A user deletes an object in a versioned bucket. Is the data gone? How do you restore it?",
      answer: "No. A DELETE without a version ID inserts a delete marker as the current version, so GET returns 404 but previous versions still exist. Restore it by deleting the delete marker (DELETE with the marker's version ID) or by copying the desired version on top. Permanent deletion requires deleting specific version IDs.",
      level: "intermediate",
    },
    {
      question: "How would you let a mobile app upload 2 GB videos securely without passing them through your API?",
      answer: "The API authenticates the user, then generates presigned URLs for a multipart upload (CreateMultipartUpload, presigned UploadPart URLs, then CompleteMultipartUpload) scoped to a user-specific key prefix with a short expiry. The bucket stays private, a lifecycle rule aborts incomplete uploads, and an S3 event notification triggers post-processing.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "list-objects",
      title: "Implement prefix and delimiter listing",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `listObjects(keys, prefix, delimiter)` that mimics `ListObjectsV2`. Return `{ contents, commonPrefixes }`, both sorted arrays. A key matching the prefix goes into `contents` unless the remainder after the prefix contains the delimiter, in which case `prefix + remainder-up-to-and-including-the-first-delimiter` is added (once) to `commonPrefixes`. If `delimiter` is empty or undefined, everything matching goes to `contents`.",
      requirements: ["Filter by prefix", "Group by the first delimiter after the prefix", "De-duplicate and sort common prefixes", "Support no delimiter"],
      input: `listObjects(["a/1", "a/b/2", "c"], "a/", "/")`,
      expectedOutput: `{ contents: [ 'a/1' ], commonPrefixes: [ 'a/b/' ] }`,
      starter: `function listObjects(keys, prefix, delimiter) {
  return { contents: keys.filter((k) => k.startsWith(prefix)), commonPrefixes: [] };
}
`,
      hints: [
        "Compute `rest = key.slice(prefix.length)` for matching keys.",
        "Use `rest.indexOf(delimiter)` to find the first delimiter.",
        "Collect prefixes in a Set, then spread and sort.",
      ],
      tests: [
        { description: "one level under a/", call: `listObjects(["a/1", "a/b/2", "c"], "a/", "/")`, expected: { contents: ["a/1"], commonPrefixes: ["a/b/"] } },
        { description: "root listing", call: `listObjects(["x/1", "x/2", "y/1", "z"], "", "/")`, expected: { contents: ["z"], commonPrefixes: ["x/", "y/"] } },
        { description: "no delimiter is recursive", call: `listObjects(["a/1", "a/b/2"], "a/")`, expected: { contents: ["a/1", "a/b/2"], commonPrefixes: [] } },
        { description: "unsorted input", call: `listObjects(["logs/b/1", "logs/a/1", "logs/z"], "logs/", "/")`, expected: { contents: ["logs/z"], commonPrefixes: ["logs/a/", "logs/b/"] }, hidden: true },
      ],
      solution: `function listObjects(keys, prefix = "", delimiter) {
  const contents = [];
  const prefixes = new Set();
  for (const key of keys) {
    if (!key.startsWith(prefix)) continue;
    const rest = key.slice(prefix.length);
    const idx = delimiter ? rest.indexOf(delimiter) : -1;
    if (idx === -1) contents.push(key);
    else prefixes.add(prefix + rest.slice(0, idx + delimiter.length));
  }
  return { contents: contents.sort(), commonPrefixes: [...prefixes].sort() };
}`,
      explanation: "S3 returns keys in lexicographic order and rolls up everything after the first delimiter into a common prefix. This is how consoles and tools show \"folders\" in a flat namespace.",
    },
    {
      kind: "code",
      id: "versioning-sim",
      title: "Count billable versions after a series of operations",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `billableVersions(ops)` where `ops` is an array like `[\"put a\", \"put a\", \"delete a\", \"put b\"]` executed on a **versioning-enabled** bucket. `put k` adds a version, `delete k` adds a delete marker (not billable as data). Return `{ dataVersions, deleteMarkers, visibleKeys }` where `visibleKeys` is a sorted array of keys whose current version is not a delete marker.",
      requirements: ["Each put adds a data version", "Each delete adds a delete marker", "Visible keys have a non-marker current version"],
      input: `billableVersions(["put a", "put a", "delete a", "put b"])`,
      expectedOutput: `{ dataVersions: 3, deleteMarkers: 1, visibleKeys: [ 'b' ] }`,
      starter: `function billableVersions(ops) {
  const keys = new Set();
  for (const op of ops) {
    const [action, key] = op.split(" ");
    if (action === "put") keys.add(key);
    else keys.delete(key);
  }
  return { dataVersions: keys.size, deleteMarkers: 0, visibleKeys: [...keys] };
}
`,
      hints: [
        "Track the last operation per key in a Map to know whether it is visible.",
        "Count puts and deletes separately: nothing is ever removed.",
      ],
      tests: [
        { description: "overwrite and delete", call: `billableVersions(["put a", "put a", "delete a", "put b"])`, expected: { dataVersions: 3, deleteMarkers: 1, visibleKeys: ["b"] } },
        { description: "put after delete makes key visible again", call: `billableVersions(["put a", "delete a", "put a"])`, expected: { dataVersions: 2, deleteMarkers: 1, visibleKeys: ["a"] } },
        { description: "empty", call: `billableVersions([])`, expected: { dataVersions: 0, deleteMarkers: 0, visibleKeys: [] } },
        { description: "sorted visible keys", call: `billableVersions(["put z", "put m", "put a", "delete m"])`, expected: { dataVersions: 3, deleteMarkers: 1, visibleKeys: ["a", "z"] }, hidden: true },
      ],
      solution: `function billableVersions(ops) {
  let dataVersions = 0, deleteMarkers = 0;
  const current = new Map();
  for (const op of ops) {
    const [action, key] = op.split(" ");
    if (action === "put") { dataVersions++; current.set(key, "data"); }
    else { deleteMarkers++; current.set(key, "marker"); }
  }
  const visibleKeys = [...current].filter(([, v]) => v === "data").map(([k]) => k).sort();
  return { dataVersions, deleteMarkers, visibleKeys };
}`,
      explanation: "In a versioned bucket storage only grows: overwrites and deletes add versions or markers. The visible state is just the newest entry per key. This is exactly why noncurrent-version lifecycle rules are essential.",
    },
    {
      kind: "self-check",
      id: "secure-bucket",
      title: "Harden an uploads bucket",
      difficulty: "medium",
      language: "json",
      prompt: "Write the configuration (as JSON snippets or CLI commands) for a private uploads bucket: Block Public Access, ACLs disabled, versioning, default SSE-KMS encryption with a customer managed key and bucket keys, a bucket policy that only allows the `upload-api` role to put objects under `incoming/` and denies non-TLS requests, and a lifecycle rule that aborts incomplete multipart uploads after 7 days.",
      requirements: ["Block Public Access (all four settings)", "Object Ownership BucketOwnerEnforced", "Versioning enabled", "SSE-KMS default encryption with BucketKeyEnabled", "Bucket policy with role allow + TLS deny", "Abort incomplete MPU rule"],
      hints: ["`put-public-access-block` has four booleans.", "Bucket keys reduce KMS request costs."],
      checklist: [
        "BlockPublicAcls, IgnorePublicAcls, BlockPublicPolicy, RestrictPublicBuckets all true",
        "ObjectOwnership set to BucketOwnerEnforced",
        "Versioning Status Enabled",
        "ServerSideEncryptionConfiguration with aws:kms, a KMS key ARN and BucketKeyEnabled true",
        "Allow statement scoped to `arn:aws:s3:::bucket/incoming/*` for the upload-api role only",
        "Deny statement on aws:SecureTransport false for both the bucket and its objects",
        "Lifecycle rule with AbortIncompleteMultipartUpload DaysAfterInitiation 7",
      ],
      solution: `aws s3api put-public-access-block --bucket acme-uploads --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-ownership-controls --bucket acme-uploads --ownership-controls 'Rules=[{ObjectOwnership=BucketOwnerEnforced}]'
aws s3api put-bucket-versioning --bucket acme-uploads --versioning-configuration Status=Enabled
aws s3api put-bucket-encryption --bucket acme-uploads --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"aws:kms","KMSMasterKeyID":"arn:aws:kms:eu-west-1:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab"},"BucketKeyEnabled":true}]}'
aws s3api put-bucket-lifecycle-configuration --bucket acme-uploads --lifecycle-configuration '{"Rules":[{"ID":"abort-mpu","Status":"Enabled","Filter":{},"AbortIncompleteMultipartUpload":{"DaysAfterInitiation":7}}]}'
# Bucket policy: Allow s3:PutObject for role/upload-api on arn:aws:s3:::acme-uploads/incoming/*, Deny s3:* when aws:SecureTransport is false.`,
      explanation: "Layered controls: Block Public Access is a guardrail that overrides mistakes; Object Ownership removes ACL complexity; the bucket policy implements least privilege; KMS adds key-level access control and CloudTrail audit of decrypts; lifecycle rules prevent hidden cost.",
    },
  ],

  quiz: [
    {
      id: "q-folders",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "S3 stores objects in a hierarchical directory tree, like a file system.",
      answer: false,
      explanation: "The namespace is flat; `/` in keys is only a convention that listing with a delimiter turns into apparent folders.",
    },
    {
      id: "q-delete-marker",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "In a versioning-enabled bucket you PUT `a.txt` twice, then DELETE `a.txt` without a version ID. How many object versions (including markers) exist for `a.txt`?",
      options: ["0", "1", "2", "3"],
      answer: 3,
      explanation: "Two data versions plus one delete marker. The data versions are still stored and billed.",
    },
    {
      id: "q-consistency",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Right after a successful overwrite PUT of an existing key, a GET of that key returns…",
      options: ["Possibly the old data for a few seconds", "The new data (strong read-after-write consistency)", "A 409 Conflict", "A 404 until replication completes"],
      answer: 1,
      explanation: "Since December 2020, S3 is strongly consistent for all reads after writes, including overwrites and deletes.",
    },
    {
      id: "q-public-site",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need to serve a public static website from S3 with HTTPS on a custom domain while keeping the bucket private. What should you use?",
      options: ["Disable Block Public Access and use the S3 website endpoint", "CloudFront with Origin Access Control and a bucket policy allowing only that distribution", "Presigned URLs for every visitor", "Make each object's ACL public-read"],
      answer: 1,
      optionNotes: ["Works but makes the bucket public, and the website endpoint does not support HTTPS.", null, "Impractical for a public site.", "ACLs are disabled by default and this makes data public."],
      explanation: "CloudFront provides HTTPS, caching and custom domains; OAC lets only the distribution read the private bucket.",
    },
    {
      id: "q-multipart",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about multipart upload are true? (Select all that apply)",
      options: ["Parts can be uploaded in parallel", "It is required for objects larger than 5 GB", "Incomplete uploads are cleaned up automatically after 24 hours", "An object can have up to 10,000 parts"],
      answers: [0, 1, 3],
      explanation: "Incomplete uploads persist (and are billed) until aborted; use an AbortIncompleteMultipartUpload lifecycle rule.",
    },
    {
      id: "q-tls",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which global condition key do bucket policies use to deny requests that are not sent over HTTPS?",
      accepted: ["aws:SecureTransport", "aws:securetransport"],
      explanation: "`\"Bool\": { \"aws:SecureTransport\": \"false\" }` in a Deny statement rejects plain HTTP requests.",
    },
  ],

  recap: [
    "S3 stores objects (up to 5 TB) under keys in globally uniquely named, regional buckets; folders are an illusion of prefixes.",
    "Strong read-after-write consistency for all operations since 2020; 11 nines durability across ≥ 3 AZs.",
    "Versioning turns deletes into delete markers; pair it with noncurrent-version lifecycle rules.",
    "Private by default: Block Public Access, ACLs disabled, SSE-S3 encryption by default; grant access with IAM and bucket policies.",
    "Presigned URLs and multipart upload let clients upload large files directly and reliably.",
  ],

  flashcards: [
    { id: "fc-key", kind: "definition", front: "What is an S3 key?", back: "The full name of an object within a bucket, e.g. `photos/2026/cat.jpg`. The namespace is flat; prefixes simulate folders." },
    { id: "fc-marker", kind: "concept", front: "What happens on DELETE in a versioned bucket?", back: "A delete marker becomes the current version; GET returns 404, older versions remain and can be restored." },
    { id: "fc-presign", kind: "interview", front: "What limits a presigned URL's lifetime?", back: "The expiry you set (max 7 days with SigV4) and the lifetime of the credentials that signed it." },
    { id: "fc-rate", kind: "concept", front: "S3 request rate per prefix", back: "At least 3,500 writes and 5,500 reads per second per partitioned prefix; scales by adding prefixes." },
    { id: "fc-public", kind: "mistake", front: "How should a public website on S3 be served?", back: "Through CloudFront with Origin Access Control; keep Block Public Access on and the bucket private." },
  ],

  references: [
    { label: "Amazon S3 User Guide", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html" },
    { label: "S3 consistency model", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html#ConsistencyModel" },
    { label: "Using versioning in S3 buckets", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html" },
    { label: "Blocking public access", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html" },
    { label: "Uploading with presigned URLs", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Storage classes and lifecycle policies                           */
/* -------------------------------------------------------------------------- */

const storageClasses: Lesson = {
  slug: "s3-storage-classes-and-lifecycle",
  title: "S3 Storage Classes and Lifecycle Policies",
  level: "intermediate",
  minutes: 35,
  summary: "Match data to the right S3 storage class by access pattern, account for minimum durations and retrieval fees, and automate tiering and expiry with lifecycle rules.",
  objectives: [
    "Compare S3 storage classes by price, retrieval cost, latency, minimums and resilience",
    "Calculate the true monthly cost of a class for a given access pattern",
    "Write lifecycle rules for transitions, expiration, noncurrent versions and incomplete uploads",
    "Decide between lifecycle rules and Intelligent-Tiering",
  ],
  keyConcepts: ["S3 Standard", "Standard-IA and One Zone-IA", "Intelligent-Tiering", "Glacier Instant / Flexible / Deep Archive", "Minimum storage duration", "Retrieval fees", "Lifecycle transition and expiration"],

  what: `Every S3 object has a **storage class** that determines its price per GB-month, the cost and speed of reading it back, minimum billing rules, and how many AZs hold it. All classes except One Zone ones store data across at least three AZs with 11 nines durability; they differ mainly in **availability, access cost and retrieval latency**.

**Lifecycle policies** are bucket-level rules that automatically **transition** objects to cheaper classes as they age and **expire** (delete) them when no longer needed, including old versions and abandoned multipart uploads.`,

  why: `Data access fades with age: logs are read in the first days, invoices for a month, backups almost never. Keeping everything in S3 Standard wastes money; moving everything to Glacier makes recovery slow and expensive.

The price spread is large (approximate us-east-1): Standard ≈ $23 per TB-month, Glacier Deep Archive ≈ $1 per TB-month. For a company with 500 TB of logs, the right lifecycle policy is the difference between about $138,000 and well under $20,000 a year. But colder classes add **retrieval fees** and **minimum durations**, so the wrong transition can *increase* the bill. This lesson gives you the arithmetic to decide.`,

  how: `### Storage classes (approximate us-east-1 prices)

| Class | $/GB-month | Retrieval | First byte | Min duration | Min billable size | AZs |
|---|---|---|---|---|---|---|
| Standard | 0.023 | free | ms | none | none | ≥ 3 |
| Intelligent-Tiering | 0.023 → 0.0125 → 0.004 (auto) | free | ms (optional archive tiers: hours) | none | objects < 128 KB not tiered | ≥ 3 |
| Standard-IA | 0.0125 | $0.01/GB | ms | 30 days | 128 KB | ≥ 3 |
| One Zone-IA | 0.01 | $0.01/GB | ms | 30 days | 128 KB | 1 |
| Glacier Instant Retrieval | 0.004 | $0.03/GB | ms | 90 days | 128 KB | ≥ 3 |
| Glacier Flexible Retrieval | 0.0036 | per GB, by tier | minutes to 12 h | 90 days | 40 KB overhead | ≥ 3 |
| Glacier Deep Archive | 0.00099 | per GB, by tier | 12 to 48 h | 180 days | 40 KB overhead | ≥ 3 |

**Minimum duration:** deleting or transitioning an object early still bills the remaining days. **Minimum size:** a 10 KB object in Standard-IA is billed as 128 KB. Glacier Flexible and Deep Archive objects must be **restored** (a temporary copy is made available for N days) before they can be read.

### Lifecycle evaluation

S3 evaluates lifecycle rules asynchronously, roughly once a day: when an object's age (days since creation, rounded up to the next midnight UTC) reaches a rule's threshold, S3 queues the transition or expiration. Rules filter by **prefix**, **tags** and **object size**. Transitions only go "downhill" in a waterfall (Standard → IA → Glacier IR → Glacier Flexible → Deep Archive), and objects must stay at least 30 days in Standard before a lifecycle transition to Standard-IA or One Zone-IA.`,

  subtopics: [
    {
      title: "Choosing a class by access pattern",
      body: `- **Frequently accessed, latency-sensitive:** Standard.
- **Unknown or changing patterns:** Intelligent-Tiering moves each object between frequent, infrequent (after 30 days without access) and archive instant access (after 90 days) tiers automatically for a small monitoring fee (about $0.0025 per 1,000 objects per month), with no retrieval fees.
- **Infrequent but needs milliseconds (e.g. monthly reports, DR copies):** Standard-IA; One Zone-IA only for re-creatable data.
- **Rarely accessed but must be instant (medical images, news archives):** Glacier Instant Retrieval.
- **Archives where hours are fine:** Glacier Flexible Retrieval; **compliance archives kept 7–10 years:** Deep Archive.`,
    },
    {
      title: "Lifecycle rule anatomy",
      body: `A rule has an ID, a status, a filter, and one or more actions:

- \`Transitions\` (Days or Date → StorageClass)
- \`Expiration\` (Days, or \`ExpiredObjectDeleteMarker\` to clean up orphaned markers)
- \`NoncurrentVersionTransitions\` / \`NoncurrentVersionExpiration\` (NoncurrentDays, optionally \`NewerNoncurrentVersions\` to keep the latest N)
- \`AbortIncompleteMultipartUpload\` (DaysAfterInitiation)

Since September 2024, lifecycle transitions skip objects smaller than 128 KB by default, because per-object transition requests and minimum billable sizes make tiering tiny objects uneconomical.`,
      code: {
        language: "json",
        filename: "lifecycle.json",
        code: `{
  "Rules": [
    {
      "ID": "app-logs-tiering",
      "Status": "Enabled",
      "Filter": { "Prefix": "logs/" },
      "Transitions": [
        { "Days": 30, "StorageClass": "STANDARD_IA" },
        { "Days": 90, "StorageClass": "GLACIER_IR" },
        { "Days": 365, "StorageClass": "DEEP_ARCHIVE" }
      ],
      "Expiration": { "Days": 2555 },
      "NoncurrentVersionExpiration": { "NoncurrentDays": 30, "NewerNoncurrentVersions": 3 },
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 }
    }
  ]
}`,
      },
    },
    {
      title: "Hidden costs: transitions, retrievals and minimums",
      body: `- **Transition requests** cost money per object (around $0.01 per 1,000 to IA, more to Glacier classes, e.g. about $0.05 per 1,000 to Deep Archive). Transitioning millions of tiny objects can cost more than it saves; aggregate small files first (e.g. compact logs into larger files).
- **Retrieval fees** in IA and Glacier IR are per GB read: data that turns out to be read often can cost more in IA than in Standard.
- **Early deletion:** deleting a Deep Archive object after 30 days still bills 180 days.

Use **S3 Storage Lens** and **Storage Class Analysis** to observe real access patterns before designing rules.`,
    },
  ],

  syntax: {
    body: "Applying a lifecycle configuration and uploading directly into a class (non-runnable):",
    code: {
      language: "bash",
      code: `aws s3api put-bucket-lifecycle-configuration \\
  --bucket acme-logs --lifecycle-configuration file://lifecycle.json

# Upload straight into a class (skips the 30-day Standard minimum for IA transitions)
aws s3 cp backup.tar.gz s3://acme-backups/2026/ --storage-class DEEP_ARCHIVE

# Restore an archived object for 7 days using the Bulk tier
aws s3api restore-object --bucket acme-backups --key 2026/backup.tar.gz \\
  --restore-request '{"Days":7,"GlacierJobParameters":{"Tier":"Bulk"}}'`,
    },
  },

  examples: [
    {
      id: "class-cost",
      title: "True monthly cost including retrievals",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Approximate us-east-1 prices
const classes = {
  STANDARD:    { storage: 0.023,  retrievalPerGb: 0 },
  STANDARD_IA: { storage: 0.0125, retrievalPerGb: 0.01 },
  GLACIER_IR:  { storage: 0.004,  retrievalPerGb: 0.03 },
};

function monthlyCost(cls, storedGb, readGbPerMonth) {
  const c = classes[cls];
  return storedGb * c.storage + readGbPerMonth * c.retrievalPerGb;
}

const storedGb = 1000;
for (const reads of [50, 1000, 3000]) {
  const row = Object.keys(classes).map((cls) => cls + "=$" + monthlyCost(cls, storedGb, reads).toFixed(2));
  console.log(("reads " + reads + " GB/mo").padEnd(20), row.join("  "));
}`,
      expectedOutput: `reads 50 GB/mo       STANDARD=$23.00  STANDARD_IA=$13.00  GLACIER_IR=$5.50
reads 1000 GB/mo     STANDARD=$23.00  STANDARD_IA=$22.50  GLACIER_IR=$34.00
reads 3000 GB/mo     STANDARD=$23.00  STANDARD_IA=$42.50  GLACIER_IR=$94.00`,
      explanation: "Colder classes win only when data is read rarely. Once you read about the whole dataset once a month, Standard-IA is roughly break-even and Glacier IR is far more expensive. Access pattern, not data age alone, decides the class. (Request charges, ignored here, also rise in colder classes.)",
    },
    {
      id: "minimums",
      title: "Minimum duration and minimum size charges",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const rules = {
  STANDARD:     { price: 0.023,   minDays: 0,   minKb: 0 },
  STANDARD_IA:  { price: 0.0125,  minDays: 30,  minKb: 128 },
  DEEP_ARCHIVE: { price: 0.00099, minDays: 180, minKb: 0 },
};

// Cost of storing ONE object of sizeKb for daysStored, then deleting it
function objectCost(cls, sizeKb, daysStored) {
  const r = rules[cls];
  const billedKb = Math.max(sizeKb, r.minKb);
  const billedDays = Math.max(daysStored, r.minDays);
  const gb = billedKb / (1024 * 1024);
  return gb * r.price * (billedDays / 30);
}

const fmt = (x) => "$" + (x * 1e6).toFixed(3) + " per million objects";
console.log("10 KB for 10 days in STANDARD:    ", fmt(objectCost("STANDARD", 10, 10)));
console.log("10 KB for 10 days in STANDARD_IA: ", fmt(objectCost("STANDARD_IA", 10, 10)));
console.log("1 GB deleted after 30 days, DEEP: ", "$" + objectCost("DEEP_ARCHIVE", 1048576, 30).toFixed(5));
console.log("1 GB kept 180 days, DEEP:         ", "$" + objectCost("DEEP_ARCHIVE", 1048576, 180).toFixed(5));`,
      expectedOutput: `10 KB for 10 days in STANDARD:     $0.073 per million objects
10 KB for 10 days in STANDARD_IA:  $1.526 per million objects
1 GB deleted after 30 days, DEEP:  $0.00594
1 GB kept 180 days, DEEP:          $0.00594`,
      explanation: "Small, short-lived objects are about 20 times more expensive in Standard-IA than in Standard because each is billed as at least 128 KB for at least 30 days. Deleting a Deep Archive object after 30 days costs exactly the same as keeping it for 180 days. Minimums make cold classes suitable only for large, long-lived objects.",
    },
    {
      id: "lifecycle-evaluator",
      title: "A lifecycle rule evaluator",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const rule = {
  prefix: "logs/",
  minSizeBytes: 131072,
  transitions: [
    { days: 30, storageClass: "STANDARD_IA" },
    { days: 90, storageClass: "GLACIER_IR" },
    { days: 365, storageClass: "DEEP_ARCHIVE" },
  ],
  expirationDays: 730,
};

function evaluate(obj, r) {
  if (!obj.key.startsWith(r.prefix)) return "STANDARD (rule does not apply)";
  if (r.expirationDays && obj.ageDays >= r.expirationDays) return "EXPIRED";
  if (obj.size < r.minSizeBytes) return "STANDARD (too small to transition)";
  let cls = "STANDARD";
  for (const t of r.transitions) if (obj.ageDays >= t.days) cls = t.storageClass;
  return cls;
}

const objects = [
  { key: "logs/app-01.gz", size: 5e6, ageDays: 12 },
  { key: "logs/app-02.gz", size: 5e6, ageDays: 45 },
  { key: "logs/app-03.gz", size: 5e6, ageDays: 400 },
  { key: "logs/tiny.json", size: 2000, ageDays: 400 },
  { key: "logs/app-04.gz", size: 5e6, ageDays: 800 },
  { key: "images/a.png", size: 5e6, ageDays: 400 },
];
for (const o of objects) console.log(o.key.padEnd(16), "->", evaluate(o, rule));`,
      expectedOutput: `logs/app-01.gz   -> STANDARD
logs/app-02.gz   -> STANDARD_IA
logs/app-03.gz   -> DEEP_ARCHIVE
logs/tiny.json   -> STANDARD (too small to transition)
logs/app-04.gz   -> EXPIRED
images/a.png     -> STANDARD (rule does not apply)`,
      explanation: "The latest transition whose day threshold has passed wins, expiration overrides transitions, and filters (prefix, minimum size) decide whether the rule applies at all. Real S3 also applies these actions asynchronously, so an object may remain in its old class for a day or so after crossing a threshold.",
    },
    {
      id: "log-retention-plan",
      title: "Real-world: one year of logs with and without lifecycle",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// 2 TB of new logs every month. Compare storage cost over 12 months.
const price = { STANDARD: 0.023, STANDARD_IA: 0.0125, GLACIER_IR: 0.004 };
const monthlyIngestGb = 2048;

function classAtAge(ageMonths) {
  if (ageMonths >= 3) return "GLACIER_IR";
  if (ageMonths >= 1) return "STANDARD_IA";
  return "STANDARD";
}

function yearCost(useLifecycle) {
  let total = 0;
  for (let month = 0; month < 12; month++) {
    for (let batch = 0; batch <= month; batch++) {
      const age = month - batch;
      const cls = useLifecycle ? classAtAge(age) : "STANDARD";
      total += monthlyIngestGb * price[cls];
    }
  }
  return total;
}

const flat = yearCost(false), tiered = yearCost(true);
console.log("All Standard:    $" + flat.toFixed(0));
console.log("With lifecycle:  $" + tiered.toFixed(0));
console.log("Saved:           " + ((1 - tiered / flat) * 100).toFixed(0) + "%");`,
      expectedOutput: `All Standard:    $3674
With lifecycle:  $1471
Saved:           60%`,
      explanation: "Each month adds a batch of logs that ages through the classes. Even with this simple three-step policy, storage cost drops by about 60% in the first year, and the gap widens as data accumulates. A real plan would add Deep Archive after a year, an expiration date from your retention policy, and transition-request costs.",
    },
  ],

  internals: `### How S3 executes lifecycle rules

Lifecycle is a background process: S3 scans bucket metadata, determines eligible objects and enqueues actions. There is usually a delay between eligibility and action, and billing changes when the action completes (except that expiration billing stops as soon as the object is eligible). Rules can be up to 1,000 per bucket.

### Intelligent-Tiering internals

S3 tracks last access per object. After 30 consecutive days without access the object moves to the Infrequent Access tier, after 90 days to Archive Instant Access; any access moves it back to Frequent. Optional asynchronous Archive Access (90+ days) and Deep Archive Access (180+ days) tiers require restores. Because tier moves are automatic and free, it is the default choice for data with unknown patterns, provided objects are larger than 128 KB.

### Glacier restores

A restore creates a temporary Standard-priced copy alongside the archived object for the number of days you request. Flexible Retrieval offers Expedited (1–5 minutes), Standard (3–5 hours) and Bulk (5–12 hours) tiers; Deep Archive offers Standard (within 12 hours) and Bulk (within 48 hours). Restore completion can trigger an S3 event notification.

> [!NOTE]
> The old standalone "Amazon Glacier" vault API still exists, but new designs should use the S3 Glacier storage classes through the normal S3 API and lifecycle rules.`,

  mistakes: [
    {
      title: "Transitioning millions of tiny objects",
      explanation: "Each transition is a billed request, and IA classes bill at least 128 KB per object. For small files (thumbnails, JSON events), transitions can cost more than they save. Aggregate small objects, use size filters, or keep them in Standard / Intelligent-Tiering.",
      wrong: { language: "json", code: `{ "Filter": { "Prefix": "events/" }, "Transitions": [{ "Days": 30, "StorageClass": "STANDARD_IA" }] }` },
      right: { language: "json", code: `{ "Filter": { "And": { "Prefix": "events/", "ObjectSizeGreaterThan": 1048576 } },\n  "Transitions": [{ "Days": 30, "StorageClass": "STANDARD_IA" }] }` },
    },
    {
      title: "Using One Zone-IA for the only copy of important data",
      explanation: "One Zone-IA stores data in a single AZ; losing that AZ can lose the data. Use it only for data you can re-create (thumbnails, secondary replicas).",
    },
    {
      title: "Archiving data that needs fast restores",
      explanation: "If a DR runbook requires restoring a 5 TB backup in under an hour, Glacier Flexible or Deep Archive cannot meet it. Match retrieval latency to the recovery time objective; Glacier Instant Retrieval returns data in milliseconds.",
    },
  ],

  bestPractices: [
    "Measure access patterns (Storage Class Analysis, Storage Lens) before writing transition rules.",
    "Use Intelligent-Tiering when access patterns are unknown or vary per object.",
    "Always add AbortIncompleteMultipartUpload and noncurrent version expiration rules.",
    "Filter transitions by object size and aggregate small files to avoid per-object costs.",
    "Upload known-cold data directly into its class (e.g. backups to DEEP_ARCHIVE).",
    "Align expiration with legal retention requirements; use Object Lock if deletion must be prevented.",
  ],

  interview: [
    {
      question: "When would you choose Intelligent-Tiering over lifecycle rules?",
      answer: "When access patterns are unknown, unpredictable or differ per object: Intelligent-Tiering moves each object based on its own access history, with no retrieval fees and only a small per-object monitoring charge. Lifecycle rules are better when age reliably predicts access (logs, backups), when you need Deep Archive on a fixed schedule, or when objects are small (< 128 KB are not tiered).",
      level: "intermediate",
    },
    {
      question: "Why can moving data to Standard-IA increase costs?",
      answer: "Standard-IA charges a retrieval fee per GB read, a 30-day minimum storage duration, a 128 KB minimum billable object size and higher request prices. Frequently read data, small objects, or objects deleted within 30 days can cost more than in Standard.",
      level: "intermediate",
    },
    {
      question: "Design a retention policy for audit logs that must be kept 7 years, are queried in the first 2 weeks, and occasionally needed within hours during investigations.",
      answer: "Write logs to Standard (or Intelligent-Tiering) under a logs/ prefix, compacted into large files. Lifecycle: transition to Standard-IA at 30 days, Glacier Flexible Retrieval at 90 days (hours-level restores fit investigations), Deep Archive at 1 year, expire at 7 years (2,555 days). Enable versioning plus Object Lock in compliance mode for tamper-proofing, and noncurrent version expiration.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "class-for-age",
      title: "Which class is an object in?",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `classForAge(transitions, ageDays, expirationDays)` where `transitions` is an array of `{ days, storageClass }` (in any order). Return `\"EXPIRED\"` if `expirationDays` is defined and `ageDays >= expirationDays`; otherwise the storage class of the transition with the **largest** `days` that is `<= ageDays`, or `\"STANDARD\"` if none applies.",
      requirements: ["Handle unsorted transitions", "Expiration wins over transitions", "Default to STANDARD"],
      input: `classForAge([{ days: 30, storageClass: "STANDARD_IA" }], 45)`,
      expectedOutput: `"STANDARD_IA"`,
      starter: `function classForAge(transitions, ageDays, expirationDays) {
  return transitions.length ? transitions[0].storageClass : "STANDARD";
}
`,
      hints: ["Filter transitions with `days <= ageDays`.", "Pick the one with the maximum `days` (sort or reduce)."],
      tests: [
        { description: "after first transition", call: `classForAge([{ days: 30, storageClass: "STANDARD_IA" }], 45)`, expected: "STANDARD_IA" },
        { description: "before any transition", call: `classForAge([{ days: 30, storageClass: "STANDARD_IA" }], 10)`, expected: "STANDARD" },
        { description: "unsorted transitions", call: `classForAge([{ days: 365, storageClass: "DEEP_ARCHIVE" }, { days: 30, storageClass: "STANDARD_IA" }, { days: 90, storageClass: "GLACIER_IR" }], 120)`, expected: "GLACIER_IR" },
        { description: "expired", call: `classForAge([{ days: 30, storageClass: "STANDARD_IA" }], 400, 365)`, expected: "EXPIRED" },
        { description: "exact boundary", call: `classForAge([{ days: 90, storageClass: "GLACIER_IR" }], 90, 365)`, expected: "GLACIER_IR", hidden: true },
      ],
      solution: `function classForAge(transitions, ageDays, expirationDays) {
  if (expirationDays !== undefined && ageDays >= expirationDays) return "EXPIRED";
  const eligible = transitions.filter((t) => t.days <= ageDays);
  if (eligible.length === 0) return "STANDARD";
  return eligible.reduce((a, b) => (b.days > a.days ? b : a)).storageClass;
}`,
      explanation: "Lifecycle transitions form a waterfall by age, so the deepest threshold reached determines the class. Checking expiration first mirrors S3, where an expired object is removed regardless of its class.",
    },
    {
      kind: "code",
      id: "cheapest-class",
      title: "Pick the cheapest class for an access pattern",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `cheapestClass({ storedGb, readGbPerMonth, avgObjectKb, monthsKept })`. Consider STANDARD (0.023/GB-mo, no retrieval, no minimums), STANDARD_IA (0.0125, $0.01/GB read, 128 KB min size, 1 month min) and GLACIER_IR (0.004, $0.03/GB read, 128 KB min size, 3 months min). Billable GB = `storedGb * max(avgObjectKb, minKb) / avgObjectKb`. Billable months = `max(monthsKept, minMonths)`. Total = billableGb × price × billableMonths + readGbPerMonth × retrieval × monthsKept. Return the name of the cheapest class (ties: the warmer class).",
      requirements: ["Apply minimum object size", "Apply minimum duration", "Add retrieval fees for each month kept", "Ties go to the warmer class"],
      input: "cheapestClass({ storedGb: 1000, readGbPerMonth: 10, avgObjectKb: 1024, monthsKept: 12 })",
      expectedOutput: `"GLACIER_IR"`,
      starter: `function cheapestClass(p) {
  return "STANDARD";
}
`,
      hints: [
        "Store the three classes in an array ordered warm → cold.",
        "Compute each total, then keep the first with the strictly lowest cost.",
        "Small objects inflate billable GB: 10 KB objects billed as 128 KB = 12.8×.",
      ],
      tests: [
        { description: "archive-like data", call: "cheapestClass({ storedGb: 1000, readGbPerMonth: 10, avgObjectKb: 1024, monthsKept: 12 })", expected: "GLACIER_IR" },
        { description: "hot data", call: "cheapestClass({ storedGb: 1000, readGbPerMonth: 5000, avgObjectKb: 1024, monthsKept: 12 })", expected: "STANDARD" },
        { description: "tiny objects stay in Standard", call: "cheapestClass({ storedGb: 100, readGbPerMonth: 1, avgObjectKb: 8, monthsKept: 12 })", expected: "STANDARD" },
        { description: "short-lived data: minimum duration bites", call: "cheapestClass({ storedGb: 1000, readGbPerMonth: 300, avgObjectKb: 2048, monthsKept: 1 })", expected: "STANDARD_IA", hidden: true },
      ],
      solution: `function cheapestClass({ storedGb, readGbPerMonth, avgObjectKb, monthsKept }) {
  const classes = [
    { name: "STANDARD", price: 0.023, retrieval: 0, minKb: 0, minMonths: 0 },
    { name: "STANDARD_IA", price: 0.0125, retrieval: 0.01, minKb: 128, minMonths: 1 },
    { name: "GLACIER_IR", price: 0.004, retrieval: 0.03, minKb: 128, minMonths: 3 },
  ];
  let best = null;
  for (const c of classes) {
    const billableGb = (storedGb * Math.max(avgObjectKb, c.minKb)) / avgObjectKb;
    const months = Math.max(monthsKept, c.minMonths);
    const total = billableGb * c.price * months + readGbPerMonth * c.retrieval * monthsKept;
    if (!best || total < best.total) best = { name: c.name, total };
  }
  return best.name;
}`,
      explanation: "The cheapest class depends on three factors at once: how much you read, how big objects are, and how long you keep them. This is the reasoning that Intelligent-Tiering automates per object, and that you must do yourself when writing lifecycle rules.",
    },
    {
      kind: "self-check",
      id: "lifecycle-design",
      title: "Write a lifecycle configuration for a backup bucket",
      difficulty: "medium",
      language: "json",
      prompt: "A versioned bucket stores nightly database dumps (5–50 GB each) under `db/`. Requirements: restore the last 7 days within minutes; keep 35 days of dumps reasonably accessible; keep monthly dumps (tagged `type=monthly`) for 7 years at the lowest cost; delete old versions after 7 days; clean up failed uploads. Write the lifecycle JSON.",
      requirements: ["Separate rules for daily and monthly dumps (tag filter)", "Transitions match restore needs", "Expiration for dailies", "Noncurrent version and MPU cleanup"],
      hints: ["Tag-based filters use `\"Filter\": { \"And\": { \"Prefix\": ..., \"Tags\": [...] } }`.", "Deep Archive has a 180-day minimum, fine for 7-year retention."],
      checklist: [
        "Daily rule: prefix db/, transition to STANDARD_IA (or GLACIER_IR) at 30 days at the earliest, expiration at ~35–40 days",
        "Monthly rule filtered by tag type=monthly: transition to DEEP_ARCHIVE (e.g. at 30–90 days), expiration at 2,555 days",
        "Daily rule does not expire monthly dumps (e.g. dailies tagged type=daily, or monthly copies stored under a separate prefix)",
        "NoncurrentVersionExpiration NoncurrentDays 7",
        "AbortIncompleteMultipartUpload DaysAfterInitiation 1–7",
      ],
      solution: `{
  "Rules": [
    { "ID": "daily-dumps", "Status": "Enabled",
      "Filter": { "And": { "Prefix": "db/", "Tags": [{ "Key": "type", "Value": "daily" }] } },
      "Transitions": [{ "Days": 30, "StorageClass": "STANDARD_IA" }],
      "Expiration": { "Days": 36 } },
    { "ID": "monthly-dumps", "Status": "Enabled",
      "Filter": { "And": { "Prefix": "db/", "Tags": [{ "Key": "type", "Value": "monthly" }] } },
      "Transitions": [{ "Days": 30, "StorageClass": "DEEP_ARCHIVE" }],
      "Expiration": { "Days": 2555 } },
    { "ID": "housekeeping", "Status": "Enabled", "Filter": {},
      "NoncurrentVersionExpiration": { "NoncurrentDays": 7 },
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 3 } }
  ]
}`,
      explanation: "Tag filters let one bucket hold data with different retention needs. Recent dailies stay in Standard for fast restores; IA is a cheap holding area until expiry; monthly dumps go straight to Deep Archive because 12–48-hour restores are acceptable for long-term compliance copies.",
    },
  ],

  quiz: [
    {
      id: "q-cheapest",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which storage class has the lowest storage price per GB?",
      options: ["S3 Standard-IA", "S3 Glacier Instant Retrieval", "S3 Glacier Deep Archive", "S3 One Zone-IA"],
      answer: 2,
      explanation: "Deep Archive is around $0.00099 per GB-month, roughly $1 per TB-month, at the cost of 12–48-hour retrieval and a 180-day minimum.",
    },
    {
      id: "q-onezone",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which data is a reasonable fit for S3 One Zone-IA?",
      options: ["The only copy of customer contracts", "Thumbnails that can be regenerated from originals", "Compliance archives", "Database backups for disaster recovery"],
      answer: 1,
      explanation: "One Zone-IA stores data in a single AZ, so use it only for data you can re-create or have elsewhere.",
    },
    {
      id: "q-min-duration",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "You upload a 1 TB object to Glacier Deep Archive and delete it after 60 days. For how many days of storage are you billed?",
      options: ["60", "90", "180", "365"],
      answer: 2,
      explanation: "Deep Archive has a 180-day minimum storage duration; early deletion bills the remaining days.",
    },
    {
      id: "q-it",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "S3 Intelligent-Tiering charges a retrieval fee when an object in the Infrequent Access tier is read.",
      answer: false,
      explanation: "Intelligent-Tiering has no retrieval fees for its automatic tiers; reading an object simply moves it back to the Frequent tier. You pay a small monitoring fee per object instead.",
    },
    {
      id: "q-lifecycle-actions",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which actions can an S3 lifecycle rule perform? (Select all that apply)",
      options: ["Transition current versions to another storage class", "Expire noncurrent versions", "Abort incomplete multipart uploads", "Compress objects to save space"],
      answers: [0, 1, 2],
      explanation: "Lifecycle can transition, expire (current and noncurrent) and abort multipart uploads. It never modifies object contents.",
    },
    {
      id: "q-glacier-ir",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which Glacier storage class returns data in milliseconds without a restore step? (Give its name)",
      accepted: ["Glacier Instant Retrieval", "S3 Glacier Instant Retrieval", "GLACIER_IR", "Instant Retrieval"],
      explanation: "Glacier Instant Retrieval serves reads directly with millisecond latency, with a higher per-GB retrieval fee and 90-day minimum.",
    },
  ],

  recap: [
    "Storage classes trade storage price against retrieval cost, latency, minimum duration/size and AZ redundancy.",
    "Standard for hot data; Intelligent-Tiering for unknown patterns; IA and Glacier IR for rare but instant access; Glacier Flexible / Deep Archive for archives.",
    "Retrieval fees and minimums can make cold classes more expensive for hot, small or short-lived data.",
    "Lifecycle rules transition and expire objects by age, with prefix, tag and size filters.",
    "Always clean up noncurrent versions and incomplete multipart uploads.",
  ],

  flashcards: [
    { id: "fc-min", kind: "concept", front: "Minimum storage durations", back: "Standard-IA / One Zone-IA: 30 days. Glacier IR / Flexible: 90 days. Deep Archive: 180 days." },
    { id: "fc-it", kind: "definition", front: "S3 Intelligent-Tiering", back: "Automatically moves each object between access tiers based on its access history; no retrieval fees; small monitoring fee per object; objects < 128 KB stay in the frequent tier." },
    { id: "fc-mpu", kind: "syntax", front: "Lifecycle action that removes abandoned upload parts", back: "`AbortIncompleteMultipartUpload` with `DaysAfterInitiation`." },
    { id: "fc-ia-small", kind: "mistake", front: "Why are tiny objects expensive in Standard-IA?", back: "Each object is billed as at least 128 KB, for at least 30 days, and transitions cost per request." },
    { id: "fc-restore", kind: "interview", front: "How do you read an object in Glacier Deep Archive?", back: "Issue RestoreObject (Standard ≤ 12 h or Bulk ≤ 48 h); S3 creates a temporary copy for the requested days." },
  ],

  references: [
    { label: "Amazon S3 storage classes", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html" },
    { label: "Managing the lifecycle of objects", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html" },
    { label: "Lifecycle transition constraints", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-transition-general-considerations.html" },
    { label: "Amazon S3 pricing", url: "https://aws.amazon.com/s3/pricing/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: EBS and EFS                                                       */
/* -------------------------------------------------------------------------- */

const ebsAndEfs: Lesson = {
  slug: "ebs-and-efs",
  title: "Block and File Storage: Amazon EBS, Instance Store and Amazon EFS",
  level: "intermediate",
  minutes: 35,
  summary: "Choose and size block volumes (gp3, io2, st1, sc1), understand snapshots and AZ scope, and use EFS for shared POSIX file storage, then pick between S3, EBS and EFS.",
  objectives: [
    "Compare EBS volume types and size gp3 IOPS and throughput",
    "Explain EBS AZ scope, snapshots and how to move data between AZs",
    "Describe EFS architecture, throughput modes and storage classes",
    "Choose between S3, EBS, EFS and instance store for a workload",
  ],
  keyConcepts: ["Block storage", "gp3 / io2 / st1 / sc1", "IOPS vs throughput", "Incremental snapshots", "Instance store", "NFS", "EFS mount targets", "EFS throughput modes"],

  what: `**Amazon EBS (Elastic Block Store)** provides network-attached **block volumes** for EC2: they appear as disks (\`/dev/nvme1n1\`) that you format with a file system. A volume lives in **one Availability Zone** and attaches to instances in that AZ. It persists independently of the instance and can be backed up with **snapshots**.

**Instance store** is temporary block storage on disks physically attached to the host: very fast, free with the instance type, but lost when the instance stops or fails.

**Amazon EFS (Elastic File System)** is a fully managed **NFS file system** that thousands of Linux instances, containers and Lambda functions in multiple AZs can mount at the same time. It grows and shrinks automatically; you pay for what you store.`,

  why: `Applications need different storage semantics:

- A database needs a **low-latency disk** with predictable IOPS → EBS (gp3 or io2).
- A fleet of web servers or containers needs **shared files** (CMS uploads, ML models, home directories) → EFS.
- A cache or scratch space needs **maximum speed** and can lose data → instance store.
- Large unstructured objects accessed over HTTP → S3 (previous lessons).

Choosing the wrong one causes outages (an EBS volume cannot fail over to another AZ by itself), poor performance (a gp3 volume left at 3,000 IOPS under a busy database) or unnecessary cost (io2 where gp3 would do, or EFS Standard for cold data).`,

  how: `### EBS volume types (approximate us-east-1 prices)

| Type | Media | Performance | Price | Use |
|---|---|---|---|---|
| **gp3** | SSD | 3,000 IOPS and 125 MiB/s baseline at any size; provision more IOPS and throughput independently | ~$0.08/GB-mo + extra IOPS/throughput | Default for boot and most workloads |
| gp2 | SSD | 3 IOPS per GB (min 100), burst to 3,000 below 1 TiB | ~$0.10/GB-mo | Legacy; migrate to gp3 |
| **io2 Block Express** | SSD | Up to 256,000 IOPS, sub-millisecond latency, 99.999% durability | ~$0.125/GB-mo + per provisioned IOPS | Critical databases |
| **st1** | HDD | Throughput-optimised, up to 500 MiB/s | ~$0.045/GB-mo | Big sequential data, logs |
| **sc1** | HDD | Cold, up to 250 MiB/s | ~$0.015/GB-mo | Rarely accessed sequential data |

HDD types cannot be boot volumes. Performance also depends on the **instance's EBS bandwidth**: a small instance can cap a fast volume.

### Snapshots

A snapshot is a point-in-time backup stored in AWS-managed S3 storage. The first snapshot copies all used blocks; later ones are **incremental** (only changed blocks), yet each snapshot can restore the full volume. Snapshots are **regional**, so restoring a snapshot into another AZ is how you move a volume across AZs; copying it to another Region supports DR. Volumes restored from snapshots load blocks lazily from S3 on first access, unless **Fast Snapshot Restore** is enabled.

### EFS

An EFS file system is regional (Standard) or single-AZ (One Zone). You create a **mount target** (an ENI with an IP) in each AZ's subnet; clients mount via NFSv4.1, usually with the \`amazon-efs-utils\` helper that adds TLS. Data is stored redundantly across AZs and provides close-to-open consistency for multiple writers.`,

  subtopics: [
    {
      title: "IOPS, throughput and I/O size",
      body: `**IOPS** counts operations per second; **throughput** counts bytes per second. They are linked by I/O size: \`throughput = IOPS × I/O size\`. A database doing 16 KiB random reads at 3,000 IOPS moves only ~47 MiB/s, so it is IOPS-bound; a log processor doing 1 MiB sequential reads hits the 125 MiB/s gp3 baseline at only 125 IOPS, so it is throughput-bound.

The effective performance is the **minimum** of the volume's IOPS limit, the volume's throughput limit and the instance's EBS limits. CloudWatch metrics \`VolumeReadOps\`, \`VolumeQueueLength\` and the newer \`VolumeIOPSExceededCheck\` / \`VolumeThroughputExceededCheck\` tell you which limit you are hitting.`,
    },
    {
      title: "EBS durability, encryption and Multi-Attach",
      body: `- gp3/io1/st1/sc1 are designed for 99.8–99.9% annual durability (an annual failure rate of 0.1–0.2%), io2 for 99.999%. Volumes are replicated within their AZ only, so **snapshots are your real backup**, automated with Amazon Data Lifecycle Manager or AWS Backup.
- **Encryption** uses KMS and covers data at rest, in transit to the instance and snapshots; enable **EBS encryption by default** per Region.
- **Multi-Attach** (io1/io2) attaches one volume to up to 16 Nitro instances in the same AZ, but requires a cluster-aware file system; a normal ext4/XFS mounted twice will corrupt.`,
    },
    {
      title: "EFS throughput modes and storage classes",
      body: `- **Elastic throughput** (recommended default): scales automatically with workload, pay per GB transferred. Good for spiky or unknown patterns.
- **Provisioned throughput:** pay for a fixed throughput regardless of size, for steady high-throughput workloads.
- **Bursting throughput:** throughput scales with stored size and burst credits; small file systems can run out of credits.

Storage classes: **Standard** (~$0.30/GB-month), **Infrequent Access** (~$0.016/GB-month plus per-GB access charges) and **Archive** (~$0.008). **Lifecycle management** moves files not accessed for N days to IA/Archive and back on access. Compared with gp3 (~$0.08/GB), EFS Standard is more expensive per GB, but you pay only for used bytes and get multi-AZ sharing.

For Windows (SMB) workloads use **FSx for Windows File Server**; for HPC use **FSx for Lustre**; for NetApp features use **FSx for NetApp ONTAP**.`,
    },
  ],

  syntax: {
    body: "Creating, attaching and snapshotting a gp3 volume; mounting EFS (non-runnable):",
    code: {
      language: "bash",
      code: `aws ec2 create-volume --availability-zone eu-west-1a --size 200 \\
  --volume-type gp3 --iops 6000 --throughput 250 --encrypted
# { "VolumeId": "vol-0a1b2c3d4e5f60718", "State": "creating", ... }

aws ec2 attach-volume --volume-id vol-0a1b2c3d4e5f60718 \\
  --instance-id i-0f1e2d3c4b5a69788 --device /dev/sdf
# On the instance: sudo mkfs -t xfs /dev/nvme1n1 && sudo mount /dev/nvme1n1 /data

aws ec2 create-snapshot --volume-id vol-0a1b2c3d4e5f60718 --description "pre-upgrade"

# EFS: mount with TLS using amazon-efs-utils
sudo mount -t efs -o tls fs-0123456789abcdef0:/ /mnt/shared`,
    },
  },

  examples: [
    {
      id: "gp2-vs-gp3",
      title: "gp2 vs gp3: performance and price",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Approximate us-east-1 prices
function gp2(sizeGb) {
  const iops = Math.min(16000, Math.max(100, sizeGb * 3));
  return { iops, monthly: sizeGb * 0.10 };
}
function gp3(sizeGb, iops = 3000, throughput = 125) {
  const extraIops = Math.max(0, iops - 3000) * 0.005;
  const extraThroughput = Math.max(0, throughput - 125) * 0.04;
  return { iops, monthly: sizeGb * 0.08 + extraIops + extraThroughput };
}

for (const size of [100, 500, 2000]) {
  const a = gp2(size);
  const b = gp3(size, a.iops > 3000 ? a.iops : 3000);
  console.log(size + " GB | gp2:", a.iops, "IOPS $" + a.monthly.toFixed(2), "| gp3:", b.iops, "IOPS $" + b.monthly.toFixed(2));
}`,
      expectedOutput: `100 GB | gp2: 300 IOPS $10.00 | gp3: 3000 IOPS $8.00
500 GB | gp2: 1500 IOPS $50.00 | gp3: 3000 IOPS $40.00
2000 GB | gp2: 6000 IOPS $200.00 | gp3: 6000 IOPS $175.00`,
      explanation: "gp2 ties IOPS to size, so small volumes are slow (outside burst credits) and you might over-provision size just to get IOPS. gp3 gives 3,000 IOPS at any size, about 20% cheaper per GB, and lets you buy IOPS separately. Migrating gp2 to gp3 is an online `ModifyVolume` operation with no downtime.",
    },
    {
      id: "effective-performance",
      title: "Which limit bounds your workload?",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function effective({ volumeIops, volumeMiBps, instanceIops, instanceMiBps }, ioSizeKiB) {
  const iopsLimit = Math.min(volumeIops, instanceIops);
  const mibpsLimit = Math.min(volumeMiBps, instanceMiBps);
  const throughputAtIopsLimit = (iopsLimit * ioSizeKiB) / 1024;
  if (throughputAtIopsLimit <= mibpsLimit) {
    return { iops: iopsLimit, mibps: Math.round(throughputAtIopsLimit), boundBy: "IOPS" };
  }
  return { iops: Math.round((mibpsLimit * 1024) / ioSizeKiB), mibps: mibpsLimit, boundBy: "throughput" };
}

const setup = { volumeIops: 3000, volumeMiBps: 125, instanceIops: 20000, instanceMiBps: 593 };
console.log("OLTP 16 KiB random:", effective(setup, 16));
console.log("Scan 1 MiB sequential:", effective(setup, 1024));
console.log("Small instance cap:", effective({ ...setup, volumeIops: 16000, volumeMiBps: 1000, instanceMiBps: 87 }, 256));`,
      expectedOutput: `OLTP 16 KiB random: { iops: 3000, mibps: 47, boundBy: 'IOPS' }
Scan 1 MiB sequential: { iops: 125, mibps: 125, boundBy: 'throughput' }
Small instance cap: { iops: 348, mibps: 87, boundBy: 'throughput' }`,
      explanation: "Small random I/O exhausts IOPS long before throughput; large sequential I/O exhausts throughput with few IOPS. In the third case an expensive, fast volume is throttled by a small instance's EBS bandwidth: always check the instance's EBS-optimised limits before buying more volume performance.",
    },
    {
      id: "incremental-snapshots",
      title: "Incremental snapshots",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A 10-block volume. Each snapshot stores only blocks changed since the previous one.
let volume = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
const snapshots = [];
let previous = null;

function snapshot(name) {
  const changed = volume.map((v, i) => (!previous || previous[i] !== v ? i : -1)).filter((i) => i >= 0);
  snapshots.push({ name, storedBlocks: changed.length, image: [...volume] });
  previous = [...volume];
}

snapshot("day1");
volume[2] = "C"; volume[3] = "D";
snapshot("day2");
volume[9] = "J";
snapshot("day3");

for (const s of snapshots) console.log(s.name, "stores", s.storedBlocks, "blocks; restores to", s.image.join(""));
console.log("Total stored:", snapshots.reduce((n, s) => n + s.storedBlocks, 0), "blocks for 3 full restore points");`,
      expectedOutput: `day1 stores 10 blocks; restores to abcdefghij
day2 stores 2 blocks; restores to abCDefghij
day3 stores 1 blocks; restores to abCDefghiJ
Total stored: 13 blocks for 3 full restore points`,
      explanation: "Every snapshot is a complete restore point, but only changed blocks are stored and billed. When you delete a snapshot, EBS keeps any blocks still referenced by other snapshots, so deleting `day1` would not break `day2`. Snapshot pricing (around $0.05/GB-month) therefore depends on change rate, not on volume size times snapshot count. Snapshot Archive tier is cheaper for long-term retention of rarely restored snapshots.",
    },
    {
      id: "storage-chooser",
      title: "Real-world: choosing S3, EBS, EFS or instance store",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function chooseStorage(w) {
  if (w.ephemeralOk && w.needsMaxIops) return "Instance store";
  if (w.sharedAcrossInstances && w.posix) return w.windows ? "FSx for Windows File Server" : "EFS";
  if (w.blockDevice || w.database) return w.iopsNeeded > 80000 ? "EBS io2 Block Express" : "EBS gp3";
  if (w.httpAccess || w.unstructured) return "S3";
  return "S3";
}

const workloads = [
  { name: "PostgreSQL data dir on EC2", database: true, iopsNeeded: 12000 },
  { name: "Trading DB, 150k IOPS", database: true, iopsNeeded: 150000 },
  { name: "WordPress uploads for 6 web servers", sharedAcrossInstances: true, posix: true },
  { name: "Spark shuffle scratch space", ephemeralOk: true, needsMaxIops: true },
  { name: "User-uploaded videos", httpAccess: true, unstructured: true },
  { name: "Shared drive for Windows app servers", sharedAcrossInstances: true, posix: true, windows: true },
];
for (const w of workloads) console.log(chooseStorage(w).padEnd(28), "<-", w.name);`,
      expectedOutput: `EBS gp3                      <- PostgreSQL data dir on EC2
EBS io2 Block Express        <- Trading DB, 150k IOPS
EFS                          <- WordPress uploads for 6 web servers
Instance store               <- Spark shuffle scratch space
S3                           <- User-uploaded videos
FSx for Windows File Server  <- Shared drive for Windows app servers`,
      explanation: "The questions are: does it need a block device, is it shared, does it need POSIX semantics, can it be lost, and how is it accessed? Note that many \"shared file\" requirements disappear when an application is changed to read and write S3 directly, which is usually cheaper and more scalable than a shared file system.",
    },
  ],

  internals: `### EBS is network storage

An EBS volume is not a local disk: it is replicated across multiple servers within its AZ and accessed over the network. On Nitro instances the Nitro card presents it as an NVMe device and handles the network protocol and encryption in hardware, which is why encryption has no measurable performance cost. Latency is typically sub-millisecond for SSD types; io2 Block Express uses a purpose-built storage network (SRD) for consistent sub-millisecond latency.

### Lazy loading from snapshots

A volume created from a snapshot is usable immediately, but blocks are fetched from S3 the first time they are read, so first reads are slow. For databases restored from snapshots, either enable Fast Snapshot Restore (billed per snapshot per AZ-hour) or pre-warm by reading every block (e.g. with \`fio\` or \`dd\`).

### EFS architecture

EFS spreads file data and metadata across many storage servers in multiple AZs. Each mount target is an ENI in a subnet; clients in that AZ talk NFS to it. Metadata-heavy workloads (many small files, \`ls\` on large directories) are slower than on local disks because each operation is a network round trip; EFS performs best with parallel access from many clients.

> [!NOTE]
> EFS and EBS charge differently: EBS bills **provisioned** size whether used or not, EFS bills **used** bytes. A 1 TB gp3 volume with 50 GB used still costs ~$80 per month.`,

  mistakes: [
    {
      title: "Expecting an EBS volume to survive an AZ outage",
      explanation: "EBS is replicated only within its AZ. If the AZ fails, the volume is unavailable. Use snapshots (or AWS Backup) and multi-AZ application designs; managed databases like RDS Multi-AZ handle this for you.",
    },
    {
      title: "Keeping gp2 volumes",
      explanation: "gp2 is more expensive per GB and ties IOPS to size. Migrate to gp3 in place with ModifyVolume; no detach or downtime is required.",
      wrong: { language: "bash", code: `aws ec2 create-volume --volume-type gp2 --size 1000   # bought size to get 3,000 IOPS` },
      right: { language: "bash", code: `aws ec2 modify-volume --volume-id vol-0a1b2c3d4e5f60718 --volume-type gp3 --iops 3000 --throughput 125\naws ec2 modify-volume --volume-id vol-0a1b2c3d4e5f60718 --size 200   # (shrinking is not possible; new volumes can be smaller)` },
    },
    {
      title: "Mounting one EBS volume on two instances with a normal file system",
      explanation: "Multi-Attach does not provide locking. Two hosts writing ext4 or XFS simultaneously corrupt the file system. Use EFS or FSx for shared access, or a cluster-aware file system.",
    },
    {
      title: "Paying for unattached volumes and old snapshots",
      explanation: "Volumes left behind after instances are terminated (DeleteOnTermination=false) and snapshots never cleaned up accumulate silently. Use Data Lifecycle Manager retention and tag-based cleanup reports.",
    },
  ],

  bestPractices: [
    "Default to gp3 and provision IOPS/throughput explicitly from measured needs; reserve io2 for critical high-IOPS databases.",
    "Turn on EBS encryption by default in every Region you use.",
    "Automate snapshots with Data Lifecycle Manager or AWS Backup and copy critical ones to another Region.",
    "Check instance EBS bandwidth limits when sizing volume performance.",
    "Use EFS with Elastic throughput and lifecycle management for shared Linux files; prefer S3 when the application can use an object API.",
    "Treat instance store as disposable: caches, buffers and replicated data only.",
  ],

  interview: [
    {
      question: "How do you move an EBS volume to another Availability Zone?",
      answer: "Create a snapshot (regional), then create a new volume from that snapshot in the target AZ and attach it to an instance there. For another Region, copy the snapshot to that Region first. Volumes themselves cannot be moved.",
      level: "beginner",
    },
    {
      question: "A database on gp3 shows high latency and queue length. How do you diagnose and fix it?",
      answer: "Compare VolumeReadOps/WriteOps and throughput against the volume's provisioned IOPS and throughput, check VolumeIOPSExceededCheck/ThroughputExceededCheck, and the instance's EBS bandwidth limit. If the volume is the bottleneck, raise gp3 IOPS/throughput online with ModifyVolume (or move to io2). If the instance is the bottleneck, use a larger or EBS-optimised instance type.",
      level: "intermediate",
    },
    {
      question: "EBS vs EFS vs S3 for storing user uploads for a web fleet?",
      answer: "EBS cannot be shared safely across instances or AZs. EFS gives a shared POSIX path with no code changes but costs more per GB. S3 is cheapest, unlimited, serves files directly or via CloudFront and supports presigned uploads, but requires using the object API. For new applications S3 is usually the right choice; EFS fits legacy apps that need a shared file path.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "gp3-cost",
      title: "gp3 monthly cost",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `gp3MonthlyCost({ sizeGb, iops = 3000, throughput = 125 })` returning the monthly cost rounded to 2 decimals (a number). Prices: $0.08 per GB-month, $0.005 per provisioned IOPS-month **above 3,000**, $0.04 per MiB/s-month **above 125**. Return `null` if `iops < 3000` or `throughput < 125` (gp3 baselines cannot be reduced).",
      requirements: ["Charge storage for all GB", "Charge only IOPS above 3,000 and throughput above 125", "Validate baselines", "Round to 2 decimals"],
      input: "gp3MonthlyCost({ sizeGb: 100 })",
      expectedOutput: "8",
      starter: `function gp3MonthlyCost({ sizeGb, iops = 3000, throughput = 125 }) {
  return sizeGb * 0.08 + iops * 0.005 + throughput * 0.04;
}
`,
      hints: ["Use `Math.max(0, iops - 3000)`.", "Round with `Math.round(x * 100) / 100`."],
      tests: [
        { description: "baseline volume", call: "gp3MonthlyCost({ sizeGb: 100 })", expected: 8 },
        { description: "extra IOPS", call: "gp3MonthlyCost({ sizeGb: 500, iops: 6000 })", expected: 55 },
        { description: "extra IOPS and throughput", call: "gp3MonthlyCost({ sizeGb: 1000, iops: 10000, throughput: 500 })", expected: 130 },
        { description: "below baseline is invalid", call: "gp3MonthlyCost({ sizeGb: 100, iops: 1000 })", expected: null, hidden: true },
      ],
      solution: `function gp3MonthlyCost({ sizeGb, iops = 3000, throughput = 125 }) {
  if (iops < 3000 || throughput < 125) return null;
  const total = sizeGb * 0.08 + (iops - 3000) * 0.005 + (throughput - 125) * 0.04;
  return Math.round(total * 100) / 100;
}`,
      explanation: "gp3 decouples performance from size: the baseline 3,000 IOPS and 125 MiB/s are included, and you pay only for extra performance. That is why a small database volume can be fast without buying unused capacity.",
    },
    {
      kind: "code",
      id: "bottleneck",
      title: "Find the storage bottleneck",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `bottleneck({ volumeIops, volumeMiBps, instanceIops, instanceMiBps }, ioSizeKiB, demandIops)`. Compute the achievable IOPS for this I/O size: the minimum of the volume and instance IOPS limits **and** the IOPS allowed by the smaller throughput limit (`throughputLimit * 1024 / ioSizeKiB`). If `demandIops` is within the achievable IOPS return `\"ok\"`, otherwise return which limit binds first: `\"volume-iops\"`, `\"instance-iops\"`, `\"volume-throughput\"` or `\"instance-throughput\"` (the one giving the lowest IOPS; on ties prefer that order).",
      requirements: ["Compute four IOPS ceilings", "Return ok when demand fits", "Name the lowest ceiling with tie-break order"],
      input: "bottleneck({ volumeIops: 3000, volumeMiBps: 125, instanceIops: 20000, instanceMiBps: 593 }, 16, 5000)",
      expectedOutput: `"volume-iops"`,
      starter: `function bottleneck(limits, ioSizeKiB, demandIops) {
  return demandIops <= limits.volumeIops ? "ok" : "volume-iops";
}
`,
      hints: [
        "Build an ordered list: [[\"volume-iops\", volumeIops], [\"instance-iops\", instanceIops], [\"volume-throughput\", volumeMiBps*1024/io], [\"instance-throughput\", instanceMiBps*1024/io]].",
        "Find the minimum value; the first entry with it wins ties.",
      ],
      tests: [
        { description: "small random I/O is IOPS-bound", call: "bottleneck({ volumeIops: 3000, volumeMiBps: 125, instanceIops: 20000, instanceMiBps: 593 }, 16, 5000)", expected: "volume-iops" },
        { description: "large I/O is throughput-bound", call: "bottleneck({ volumeIops: 3000, volumeMiBps: 125, instanceIops: 20000, instanceMiBps: 593 }, 1024, 200)", expected: "volume-throughput" },
        { description: "small instance caps throughput", call: "bottleneck({ volumeIops: 16000, volumeMiBps: 1000, instanceIops: 12000, instanceMiBps: 87 }, 256, 1000)", expected: "instance-throughput" },
        { description: "demand fits", call: "bottleneck({ volumeIops: 3000, volumeMiBps: 125, instanceIops: 20000, instanceMiBps: 593 }, 16, 2500)", expected: "ok" },
        { description: "instance IOPS limit", call: "bottleneck({ volumeIops: 64000, volumeMiBps: 1000, instanceIops: 10000, instanceMiBps: 1250 }, 8, 20000)", expected: "instance-iops", hidden: true },
      ],
      solution: `function bottleneck(l, ioSizeKiB, demandIops) {
  const ceilings = [
    ["volume-iops", l.volumeIops],
    ["instance-iops", l.instanceIops],
    ["volume-throughput", (l.volumeMiBps * 1024) / ioSizeKiB],
    ["instance-throughput", (l.instanceMiBps * 1024) / ioSizeKiB],
  ];
  let lowest = ceilings[0];
  for (const c of ceilings) if (c[1] < lowest[1]) lowest = c;
  return demandIops <= lowest[1] ? "ok" : lowest[0];
}`,
      explanation: "Converting throughput limits into IOPS at the workload's I/O size puts all four limits on the same scale, so the smallest one is the bottleneck. This is the reasoning behind every EBS performance investigation.",
    },
    {
      kind: "self-check",
      id: "efs-design",
      title: "Shared storage for a containerised CMS",
      difficulty: "medium",
      language: "text",
      prompt: "A CMS runs as 6 ECS tasks across 3 AZs and needs a shared, persistent directory for 400 GB of uploads, 90% of which are not accessed after a month. Design the storage: service, availability, throughput mode, cost controls, security, and backups.",
      requirements: ["Pick the service and availability option", "Choose a throughput mode", "Cost-optimise cold files", "Secure access and plan backups"],
      hints: ["ECS tasks can mount EFS volumes natively.", "EFS lifecycle management can move cold files automatically."],
      checklist: [
        "EFS Standard (regional) with a mount target in each of the 3 AZs",
        "Elastic throughput mode (spiky CMS access)",
        "Lifecycle management: transition to IA after 30 days (and Archive later), transition back on access",
        "Security group on mount targets allowing NFS (2049) only from the task security group; encryption at rest and TLS in transit",
        "EFS access points to enforce a POSIX user/root directory per application",
        "AWS Backup plan for the file system",
        "Mentions S3 as a cheaper long-term alternative if the CMS supports object storage",
      ],
      solution: "EFS Standard, mount targets in 3 private subnets, SG ingress TCP 2049 from the ECS task SG only, encryption at rest (KMS) and in transit (efs-utils TLS / ECS transitEncryption). Elastic throughput. Lifecycle: IA after 30 days, Archive after 90 days, back to Standard on first access. Access point /cms with uid/gid 1000. AWS Backup daily with 35-day retention. Approximate cost: 40 GB Standard (~$12) + 360 GB IA (~$6) vs ~$120 all Standard.",
      explanation: "EFS solves shared POSIX storage across AZs; lifecycle management fixes its high per-GB price for cold files. Locking down mount targets with security groups and access points applies least privilege to a network file system.",
    },
  ],

  quiz: [
    {
      id: "q-ebs-scope",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the scope of an EBS volume?",
      options: ["Global", "Regional", "A single Availability Zone", "A single instance forever"],
      answer: 2,
      explanation: "An EBS volume exists in one AZ and can attach only to instances in that AZ. Snapshots are regional.",
    },
    {
      id: "q-gp3-baseline",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What baseline performance does every gp3 volume get regardless of size?",
      options: ["100 IOPS and 25 MiB/s", "3 IOPS per GB", "3,000 IOPS and 125 MiB/s", "16,000 IOPS and 1,000 MiB/s"],
      answer: 2,
      explanation: "gp3 includes 3,000 IOPS and 125 MiB/s at any size; you can provision more independently.",
    },
    {
      id: "q-throughput-calc",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const iops = 4000, ioKiB = 64;\nconsole.log((iops * ioKiB) / 1024);` },
      options: ["62.5", "250", "4000", "256000"],
      answer: 1,
      explanation: "4,000 IOPS × 64 KiB = 256,000 KiB/s = 250 MiB/s, which already exceeds the gp3 baseline of 125 MiB/s.",
    },
    {
      id: "q-instance-store",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Data on an instance store volume survives an instance stop and start.",
      answer: false,
      explanation: "Instance store is ephemeral: stop, hibernation, termination or host failure loses its data. It survives only reboots.",
    },
    {
      id: "q-efs-fit",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which are good use cases for Amazon EFS? (Select all that apply)",
      options: ["Shared content directory for Linux web servers in 3 AZs", "Boot volume for an EC2 instance", "Shared ML model files mounted by Lambda functions", "Home directories for a fleet of Linux build agents"],
      answers: [0, 2, 3],
      explanation: "EFS provides shared NFS storage for many clients (EC2, ECS, EKS, Lambda). Boot volumes must be EBS (or instance store).",
    },
    {
      id: "q-snapshot",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "EBS snapshots after the first one only store changed blocks. They are called ____ snapshots.",
      accepted: ["incremental"],
      explanation: "Incremental snapshots store only blocks changed since the previous snapshot, while each remains a full restore point.",
    },
  ],

  recap: [
    "EBS = AZ-scoped network block volumes; gp3 is the default, io2 for critical high-IOPS, st1/sc1 HDD for sequential data.",
    "Throughput = IOPS × I/O size; the effective limit is the minimum of volume and instance limits.",
    "Snapshots are incremental, regional and the way to back up and move volumes across AZs and Regions.",
    "Instance store is fast but ephemeral.",
    "EFS = managed, multi-AZ NFS for shared Linux access, billed per used GB with lifecycle tiers.",
  ],

  flashcards: [
    { id: "fc-gp3", kind: "definition", front: "gp3 in one line", back: "General-purpose SSD EBS volume with 3,000 IOPS and 125 MiB/s baseline at any size, extra IOPS/throughput provisioned separately." },
    { id: "fc-throughput", kind: "concept", front: "Relationship between IOPS and throughput", back: "Throughput = IOPS × I/O size. Small random I/O is IOPS-bound; large sequential I/O is throughput-bound." },
    { id: "fc-move-az", kind: "interview", front: "How to get an EBS volume into another AZ?", back: "Snapshot it, then create a new volume from the snapshot in the target AZ." },
    { id: "fc-multi", kind: "mistake", front: "Why not mount one EBS volume on two instances with ext4?", back: "No cluster locking: concurrent writes corrupt the file system. Use EFS/FSx or a cluster-aware FS with Multi-Attach." },
    { id: "fc-efs", kind: "definition", front: "What is an EFS mount target?", back: "An ENI with an IP address in a subnet (one per AZ) through which clients mount the file system over NFS." },
  ],

  references: [
    { label: "Amazon EBS volume types", url: "https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volume-types.html" },
    { label: "Amazon EBS snapshots", url: "https://docs.aws.amazon.com/ebs/latest/userguide/ebs-snapshots.html" },
    { label: "Amazon EFS User Guide", url: "https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html" },
    { label: "EC2 instance store", url: "https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/InstanceStorage.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const storage: Module = {
  slug: "storage",
  title: "Storage: S3, Storage Classes, EBS and EFS",
  level: "intermediate",
  introduction: `AWS offers three fundamentally different kinds of storage: object storage (S3), block storage (EBS and instance store) and file storage (EFS and FSx). This module explains how each works internally, how to secure and pay for it, and how to choose between them. You will simulate S3 listing and versioning, compute storage-class and lifecycle costs, and find EBS performance bottlenecks, all without creating a bucket or volume.`,
  objectives: [
    "Store and secure data in S3 with versioning, encryption and private access",
    "Optimise S3 costs with storage classes and lifecycle rules",
    "Size and back up EBS volumes and recognise performance bottlenecks",
    "Choose between S3, EBS, EFS and instance store",
  ],
  lessons: [amazonS3, storageClasses, ebsAndEfs],
  quiz: [
    {
      id: "m4-type",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Which storage type is mounted as a disk by exactly one EC2 instance (normally) and formatted with a file system?",
      options: ["S3", "EBS", "EFS", "CloudFront"],
      answer: 1,
      explanation: "EBS volumes are block devices. S3 is object storage over HTTP; EFS is a shared network file system.",
    },
    {
      id: "m4-durability",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "S3 Standard stores objects across at least three Availability Zones.",
      answer: true,
      explanation: "All S3 classes except One Zone classes store data redundantly across at least three AZs.",
    },
    {
      id: "m4-lifecycle",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Application logs are read heavily for 7 days, occasionally for 3 months, and must be kept 5 years. Which plan fits best?",
      options: ["Everything in Standard forever", "Standard → Standard-IA at 30 days → Glacier Flexible/Deep Archive later → expire at 5 years", "Upload directly to Deep Archive", "One Zone-IA from day one"],
      answer: 1,
      explanation: "Lifecycle transitions follow the access pattern; Standard-IA requires 30 days in Standard first, and archives suit the long tail. Expiration enforces retention.",
    },
    {
      id: "m4-efs-vs-ebs",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Twelve Linux containers in three AZs must read and write the same directory tree. What should you use?",
      options: ["One EBS gp3 volume with Multi-Attach", "Amazon EFS", "Instance store", "A Glacier vault"],
      answer: 1,
      explanation: "EFS is a multi-AZ shared file system. Multi-Attach is limited to one AZ and needs a cluster-aware file system.",
    },
    {
      id: "m4-costs",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which of these quietly increase storage bills? (Select all that apply)",
      options: ["Noncurrent object versions without expiration rules", "Incomplete multipart uploads", "Unattached EBS volumes", "Enabling S3 default encryption with SSE-S3"],
      answers: [0, 1, 2],
      explanation: "Old versions, abandoned upload parts and orphaned volumes all incur storage charges. SSE-S3 has no additional cost.",
    },
  ],
  assignment: {
    title: "Storage plan for a media platform",
    brief: "A video-sharing platform stores 50 TB of user uploads (growing 5 TB/month), generates thumbnails, keeps raw uploads for 3 years, and runs a PostgreSQL database on EC2 with 8,000 IOPS of 16 KiB random I/O. Produce a storage design and cost model.",
    requirements: [
      "Bucket design: key layout, versioning, Block Public Access, encryption and upload flow (presigned multipart)",
      "Lifecycle JSON for raw uploads and thumbnails, with noncurrent and multipart cleanup",
      "EBS design for the database (type, size, IOPS, throughput, snapshots) with a check against instance limits",
      "A JavaScript model computing 12 months of S3 storage cost with and without lifecycle, plus the EBS monthly cost",
    ],
    acceptanceCriteria: [
      "Bucket is private; public delivery goes through CloudFront",
      "Lifecycle rules respect minimum durations and avoid tiny-object transitions",
      "The EBS volume meets 8,000 IOPS at 16 KiB and the instance can sustain the resulting throughput",
      "The cost model prints monthly totals and the 12-month saving",
    ],
    stretchGoals: ["Compare the database on EBS gp3 vs io2 vs Amazon RDS (see the Databases module)"],
  },
  summary: [
    "S3: flat key namespace, strong consistency, 11 nines durability, private by default, versioning with delete markers.",
    "Presigned URLs and multipart uploads move large client uploads directly into S3.",
    "Storage classes and lifecycle rules can cut storage cost dramatically, but minimums and retrieval fees must be modelled.",
    "EBS gives AZ-scoped block volumes (gp3 by default) backed up by incremental regional snapshots.",
    "EFS provides shared, multi-AZ NFS storage billed per used GB; instance store is fast but ephemeral.",
  ],
};

export default storage;
