import type { Lesson } from "@/types/content";

const fileUploads: Lesson = {
  slug: "file-uploads",
  title: "File Uploads with Multer: Interceptors, Validation and Safe Handling",
  level: "advanced",
  minutes: 50,
  summary: "Accept multipart/form-data uploads in NestJS with Multer interceptors, validate size and real content type with ParseFilePipe, choose memory or disk storage, set limits, and handle untrusted files safely.",
  objectives: [
    "Explain how a multipart/form-data request is structured and parsed",
    "Use FileInterceptor, FilesInterceptor, FileFieldsInterceptor and AnyFilesInterceptor with @UploadedFile(s)",
    "Validate uploads with ParseFilePipe / ParseFilePipeBuilder, MaxFileSizeValidator and FileTypeValidator",
    "Choose between memoryStorage and diskStorage and configure Multer limits",
    "Treat every uploaded file as hostile: sniff content, generate names, stream large files and scan for malware",
  ],
  keyConcepts: ["multipart/form-data", "Multer", "FileInterceptor", "@UploadedFile", "ParseFilePipe", "MaxFileSizeValidator", "FileTypeValidator", "Magic numbers", "memoryStorage / diskStorage", "limits.fileSize", "@fastify/multipart", "Malware scanning"],

  what: `A **file upload** is an HTTP request whose body is encoded as \`multipart/form-data\`: the body is split into **parts** separated by a random **boundary** string announced in the \`Content-Type\` header. Each part has its own headers (\`Content-Disposition: form-data; name="image"; filename="mug.png"\`, \`Content-Type: image/png\`) followed by raw bytes. Text fields and files travel in the same request.

NestJS (on the default Express adapter) parses these requests with **Multer**, exposed through \`@nestjs/platform-express\`:

- **Interceptors** decide which fields contain files: \`FileInterceptor('image')\` (one file), \`FilesInterceptor('images', 5)\` (an array under one field), \`FileFieldsInterceptor([...])\` (several named fields), \`AnyFilesInterceptor()\` (any field) and \`NoFilesInterceptor()\` (text fields only).
- **Parameter decorators** \`@UploadedFile()\` and \`@UploadedFiles()\` hand the parsed file objects (\`Express.Multer.File\`: \`originalname\`, \`mimetype\`, \`size\`, \`buffer\` or \`path\`) to your handler.
- **\`ParseFilePipe\`** runs validators such as \`MaxFileSizeValidator\` and \`FileTypeValidator\` before your code sees the file.

The text fields of the same request arrive in \`@Body()\` and go through your normal DTO validation from the *DTOs, Validation and Serialization* lesson.`,

  why: `Product images, invoices, CSV imports and avatars are in almost every business API, and uploads are one of the most abused entry points:

- **Denial of service**: Multer has **no file size limit by default**. With in-memory storage, a single 5 GB upload can exhaust the heap and crash every request on that instance.
- **Content spoofing**: the \`mimetype\` and \`originalname\` come from the client. An attacker can label an HTML page with a script as \`image/png\`; if you later serve it from your domain with a guessed content type, you have stored XSS.
- **Path traversal**: a filename like \`../../app/main.js\` written to disk naively can overwrite files.
- **Malware distribution**: your bucket becomes a host for infected files downloaded by staff or customers.

Nest's interceptor + pipe design lets you declare limits and validation next to the route, so every upload endpoint is reviewed the same way and invalid files are rejected with 400/413/422 before business logic runs.`,

  how: `1. The client sends \`POST /products/42/images\` with \`Content-Type: multipart/form-data; boundary=----X\`.
2. \`FileInterceptor('image', options)\` runs **before the route handler** (interceptors run after guards). It creates a Multer middleware for that route and invokes it on the raw request stream. Multer uses **busboy** to parse parts as they stream in.
3. For each file part, the **storage engine** decides where bytes go: \`memoryStorage()\` collects them into \`file.buffer\`; \`diskStorage()\` pipes them to a file and sets \`file.path\`. \`limits\` are enforced while streaming: exceeding \`fileSize\` aborts with \`LIMIT_FILE_SIZE\`, which Nest maps to **413 Payload Too Large**; other Multer errors (unexpected field, too many files) become **400**.
4. Text fields are put on \`req.body\`, the file on \`req.file\` (or \`req.files\`).
5. Nest resolves parameters: \`@UploadedFile(new ParseFilePipe({ validators }))\` reads \`req.file\` and runs each validator in order. Since NestJS 11, \`FileValidator.isValid\` may be **async**, which \`FileTypeValidator\` uses to inspect the file's first bytes.
6. Your handler receives a validated file and typically hands it to a storage service (S3 in the next lesson), never to the filesystem under its original name.`,

  subtopics: [
    {
      title: "Choosing the interceptor",
      body: `Each interceptor maps to a Multer method:

| Interceptor | Multer | Handler parameter |
|---|---|---|
| \`FileInterceptor('image')\` | \`single\` | \`@UploadedFile() file\` |
| \`FilesInterceptor('images', 8)\` | \`array\` | \`@UploadedFiles() files: File[]\` |
| \`FileFieldsInterceptor([{ name: 'cover', maxCount: 1 }, { name: 'gallery', maxCount: 8 }])\` | \`fields\` | \`@UploadedFiles() files: { cover?: File[]; gallery?: File[] }\` |
| \`AnyFilesInterceptor()\` | \`any\` | \`@UploadedFiles() files: File[]\` |
| \`NoFilesInterceptor()\` | \`none\` | only \`@Body()\` |

A file sent under a field name the interceptor does not expect produces **400 Unexpected field**. Prefer the most specific interceptor: \`AnyFilesInterceptor\` accepts files the handler never looks at, which wastes memory and widens the attack surface. Install \`@types/multer\` to get the \`Express.Multer.File\` type.`,
      code: {
        language: "typescript",
        filename: "src/products/product-images.controller.ts",
        code: `@Controller("products/:productId/images")
export class ProductImagesController {
  @Post()
  @UseInterceptors(FileInterceptor("image"))
  uploadOne(@Param("productId", ParseIntPipe) productId: number, @UploadedFile() file: Express.Multer.File) {
    return { name: file.originalname, size: file.size, type: file.mimetype };
  }

  @Post("gallery")
  @UseInterceptors(FilesInterceptor("images", 8))           // at most 8 files in "images"
  uploadMany(@UploadedFiles() files: Express.Multer.File[]) {
    return files.map((f) => f.size);
  }
}`,
      },
    },
    {
      title: "Validating files with ParseFilePipe",
      body: `\`ParseFilePipe\` takes a list of \`FileValidator\`s plus options (\`errorHttpStatusCode\`, default 400; \`exceptionFactory\`; \`fileIsRequired\`, default \`true\`). \`ParseFilePipeBuilder\` is a fluent alternative that instantiates validators for you. With \`FilesInterceptor\`, the validators run against **every** file in the array.

- **\`MaxFileSizeValidator({ maxSize })\`** passes when \`file.size\` is smaller than \`maxSize\` bytes. It runs **after** the whole file has been received, so it is a business rule, not a DoS protection: always also set Multer's \`limits.fileSize\`.
- **\`FileTypeValidator({ fileType })\`** accepts a string or a RegExp. **Since NestJS 11** (it arrived in an 11.0.x patch and was refined in 11.1) it detects the type from the file's **magic numbers** using the \`file-type\` package and compares that, not the client's \`mimetype\`. Options: \`skipMagicNumbersValidation\` (compare only the client \`mimetype\`, for formats without signatures such as CSV or SVG) and \`fallbackToMimetype\` (use the client \`mimetype\` when detection fails or there is no buffer).

> [!WARNING]
> Before that change (NestJS 10 and the first 11.0 releases), \`FileTypeValidator\` only compared the client-supplied \`mimetype\` string, so a renamed file passed. Magic-number detection needs \`file.buffer\`: with \`diskStorage\` there is no buffer and validation fails unless you enable \`fallbackToMimetype\` (which brings back the weak check) or sniff the file yourself.`,
      code: {
        language: "typescript",
        code: `@Post()
@UseInterceptors(FileInterceptor("image", { limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
upload(
  @UploadedFile(
    new ParseFilePipeBuilder()
      .addFileTypeValidator({ fileType: /^image\\/(jpeg|png|webp)$/ })
      .addMaxSizeValidator({ maxSize: 5 * 1024 * 1024, errorMessage: "Images must be under 5 MB" })
      .build({ errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY }),
  )
  file: Express.Multer.File,
) {}`,
      },
    },
    {
      title: "memoryStorage vs diskStorage, and limits",
      body: `If you pass neither \`dest\` nor \`storage\`, Nest's Multer keeps files **in memory** (\`file.buffer\`).

- **memoryStorage**: simplest; the buffer can be sniffed, resized and sent to S3 in one go. Memory use is \`fileSize limit × concurrent uploads\`, so it suits small files (images, documents up to a few MB).
- **diskStorage({ destination, filename })**: streams to a temp directory; good for large files you will process from disk. **You must delete the temp file** when done (also when validation fails), and \`filename\` must be generated by you, never \`file.originalname\`.

Multer \`limits\` are enforced while streaming: \`fileSize\` (bytes per file), \`files\` (number of file parts), \`fields\` / \`fieldSize\` (text fields, default field size 1 MB), \`parts\` and \`headerPairs\`. Configure defaults once with \`MulterModule.register()\` / \`registerAsync()\` in the feature module and override per route via the interceptor's second argument.`,
      code: {
        language: "typescript",
        filename: "src/products/products.module.ts",
        code: `@Module({
  imports: [
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        storage: memoryStorage(),
        limits: {
          fileSize: config.get<number>("UPLOAD_MAX_BYTES", 5 * 1024 * 1024),
          files: 8,
          fields: 20,
          fieldSize: 64 * 1024,
        },
      }),
    }),
  ],
  controllers: [ProductImagesController],
  providers: [ProductImagesService],
})
export class ProductsModule {}`,
      },
    },
    {
      title: "Fastify: @fastify/multipart",
      body: `Multer is Express middleware. In **NestJS 11** the built-in \`FileInterceptor\` family is Express-only; with \`FastifyAdapter\` you register **\`@fastify/multipart\`** (\`await app.register(multipart, { limits: { fileSize } })\`) and read files in the handler or a small custom interceptor with \`await req.file()\` (one file, exposes a \`file\` stream) or \`req.parts()\` (async iterator). Set \`limits.fileSize\` explicitly (the plugin's default follows Fastify's \`bodyLimit\`, 1 MiB); when a file exceeds it, the plugin throws \`RequestFileTooLargeError\` while you consume the stream (\`throwFileSizeLimit\`, enabled by default).

> [!NOTE]
> NestJS 12.1 added first-party Fastify upload interceptors in \`@nestjs/platform-fastify/multipart\` (same decorator API, backed by \`@fastify/multipart\`). On NestJS 11, which this course targets, use the plugin directly as shown.`,
      code: {
        language: "typescript",
        code: `// main.ts (Fastify)
const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());
await app.register(multipart, { limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

// controller: stream the single file straight to storage
@Post("products/:id/images")
async upload(@Req() req: FastifyRequest, @Param("id") id: string) {
  const data = await req.file();                       // { filename, mimetype, file: Readable, fields }
  if (!data) throw new BadRequestException("image is required");
  return this.images.saveStream(id, data.file, data.mimetype);
}`,
      },
    },
    {
      title: "Treat uploads as hostile",
      body: `A safe upload pipeline does more than check a size:

1. **Sniff content, do not trust \`mimetype\`.** Detect the type from magic numbers, then derive the stored extension and \`Content-Type\` from the *detected* type. A file can be a valid image **and** valid HTML at the same time, so also serve files with \`X-Content-Type-Options: nosniff\` and, for user content, from a separate domain or with \`Content-Disposition: attachment\`.
2. **Generate names.** Store under a random id (UUID) and keep \`originalname\` only as sanitised metadata for display. This removes path traversal, collisions and Unicode tricks in one step.
3. **Re-encode images** (for example with \`sharp\`) to strip EXIF metadata such as GPS coordinates and to neutralise polyglot payloads.
4. **Stream large files** instead of buffering: use diskStorage, Fastify's \`req.file()\` stream, or, better, let clients upload **directly to S3 with presigned URLs** (next lesson) so bytes never pass through Node.
5. **Scan for malware** asynchronously: put new files in a *quarantine* state, scan with ClamAV (\`clamd\`) or a managed scanner such as Amazon GuardDuty Malware Protection for S3, and only mark them available when clean.
6. **Rate-limit and authorise** upload endpoints like any other write endpoint (see the Authentication module).`,
    },
  ],

  syntax: {
    body: "The full shape of a validated single-file upload: interceptor with limits, pipe with validators, text fields in a DTO.",
    code: {
      language: "typescript",
      filename: "src/products/product-images.controller.ts",
      code: `import { Body, Controller, HttpStatus, Param, ParseFilePipeBuilder, ParseIntPipe, Post, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export class UploadImageDto {
  @IsOptional() @IsString() @MaxLength(200) alt?: string;
  @IsOptional() @Type(() => Boolean) @IsBoolean() primary?: boolean;     // multipart fields are strings
}

@Controller("products/:productId/images")
export class ProductImagesController {
  constructor(private readonly images: ProductImagesService) {}

  @Post()
  @UseInterceptors(FileInterceptor("image", { limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } }))
  upload(
    @Param("productId", ParseIntPipe) productId: number,
    @Body() dto: UploadImageDto,
    @UploadedFile(
      new ParseFilePipeBuilder()
        .addFileTypeValidator({ fileType: /^image\\/(jpeg|png|webp)$/ })
        .addMaxSizeValidator({ maxSize: MAX_IMAGE_BYTES })
        .build({ errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY, fileIsRequired: true }),
    )
    file: Express.Multer.File,
  ) {
    return this.images.add(productId, file, dto);
  }
}`,
    },
  },

  examples: [
    {
      id: "magic-bytes",
      title: "Detecting the real type from magic numbers",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// The first bytes of most binary formats are a fixed signature ("magic number").
const SIGNATURES = [
  { mime: "image/jpeg", ext: "jpg", bytes: [0xff, 0xd8, 0xff] },
  { mime: "image/png", ext: "png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: "image/gif", ext: "gif", bytes: [0x47, 0x49, 0x46, 0x38] },           // "GIF8"
  { mime: "application/pdf", ext: "pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // "%PDF-"
];

const ascii = (s) => Array.from(s, (c) => c.charCodeAt(0));
const matchesAt = (buf, bytes, offset) => bytes.every((b, i) => buf[offset + i] === b);

function detect(buf) {
  // WebP: "RIFF" at 0 and "WEBP" at 8 (bytes 4..7 are the file length)
  if (matchesAt(buf, ascii("RIFF"), 0) && matchesAt(buf, ascii("WEBP"), 8)) return { mime: "image/webp", ext: "webp" };
  const hit = SIGNATURES.find((s) => matchesAt(buf, s.bytes, 0));
  return hit ? { mime: hit.mime, ext: hit.ext } : undefined;
}

const uploads = [
  { originalname: "mug.png", mimetype: "image/png", buffer: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]) },
  { originalname: "photo.jpeg", mimetype: "image/jpeg", buffer: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]) },
  { originalname: "banner.webp", mimetype: "application/octet-stream", buffer: new Uint8Array(ascii("RIFF").concat([36, 0, 0, 0], ascii("WEBPVP8 "))) },
  { originalname: "cute-cat.png", mimetype: "image/png", buffer: new Uint8Array(ascii("<html><script>steal()</script>")) },
];

for (const f of uploads) {
  const real = detect(f.buffer);
  console.log(f.originalname, "| client says", f.mimetype, "| content is", real ? real.mime : "unknown");
}`,
      expectedOutput: `mug.png | client says image/png | content is image/png
photo.jpeg | client says image/jpeg | content is image/jpeg
banner.webp | client says application/octet-stream | content is image/webp
cute-cat.png | client says image/png | content is unknown`,
      explanation: "This is what `file-type` (used by NestJS 11's `FileTypeValidator`) does at a much larger scale: read the first bytes and match known signatures. The last upload claims to be a PNG but contains HTML; trusting `mimetype` would have accepted it. Note the opposite case too: the WebP was labelled `application/octet-stream` by the client but is a perfectly valid image. Text formats (CSV, JSON, SVG) have no reliable signature, which is why `skipMagicNumbersValidation` exists.",
    },
    {
      id: "parse-file-pipe-model",
      title: "How ParseFilePipe runs validators (a model)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class MaxFileSizeValidator {
  constructor({ maxSize }) { this.maxSize = maxSize; }
  async isValid(file) { return file.size < this.maxSize; }
  buildErrorMessage(file) {
    return "Validation failed (current file size is " + file.size + ", expected size is less than " + this.maxSize + ")";
  }
}

class FileTypeValidator {
  constructor({ fileType, detect }) { this.fileType = fileType; this.detect = detect; }
  async isValid(file) {
    const detected = this.detect(file.buffer);            // magic numbers, not file.mimetype
    return detected !== undefined && this.fileType.test(detected);
  }
  buildErrorMessage(file) { return "Validation failed (expected type is " + this.fileType + ")"; }
}

class ParseFilePipe {
  constructor({ validators = [], fileIsRequired = true, errorHttpStatusCode = 400 }) {
    Object.assign(this, { validators, fileIsRequired, errorHttpStatusCode });
  }
  async transform(file) {
    if (!file) {
      if (this.fileIsRequired) throw { status: this.errorHttpStatusCode, message: "File is required" };
      return file;
    }
    for (const v of this.validators) {                  // first failing validator wins
      if (!(await v.isValid(file))) throw { status: this.errorHttpStatusCode, message: v.buildErrorMessage(file) };
    }
    return file;
  }
}

const detect = (buf) => (buf[0] === 0xff && buf[1] === 0xd8 ? "image/jpeg" : buf[0] === 0x89 && buf[1] === 0x50 ? "image/png" : undefined);
const pipe = new ParseFilePipe({
  errorHttpStatusCode: 422,
  validators: [new MaxFileSizeValidator({ maxSize: 1000 }), new FileTypeValidator({ fileType: /^image\\/(jpeg|png)$/, detect })],
});

const cases = [
  { originalname: "ok.jpg", size: 600, mimetype: "image/jpeg", buffer: [0xff, 0xd8, 0xff] },
  { originalname: "huge.png", size: 5000, mimetype: "image/png", buffer: [0x89, 0x50, 0x4e] },
  { originalname: "evil.png", size: 300, mimetype: "image/png", buffer: [0x3c, 0x68, 0x74] },
  undefined,
];
for (const file of cases) {
  try {
    const f = await pipe.transform(file);
    console.log("accepted", f.originalname);
  } catch (e) {
    console.log(e.status, e.message);
  }
}`,
      expectedOutput: `accepted ok.jpg
422 Validation failed (current file size is 5000, expected size is less than 1000)
422 Validation failed (expected type is /^image\\/(jpeg|png)$/)
422 File is required`,
      explanation: "`ParseFilePipe` is an ordinary pipe whose `transform` receives the file object. It checks presence (`fileIsRequired`), then awaits each validator in order and throws an `HttpException` with the configured status for the first failure. Validators are async in NestJS 11 precisely so `FileTypeValidator` can load `file-type` and inspect the buffer. The messages here are modelled on Nest's own.",
    },
    {
      id: "product-gallery-upload",
      title: "Cover image + gallery with FileFieldsInterceptor",
      level: "advanced",
      language: "typescript",
      filename: "src/products/product-images.controller.ts",
      code: `const imagePipe = new ParseFilePipeBuilder()
  .addFileTypeValidator({ fileType: /^image\\/(jpeg|png|webp)$/ })
  .addMaxSizeValidator({ maxSize: 5 * 1024 * 1024 })
  .build({ errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY });

@Controller("products/:productId/images")
@Roles(["STAFF", "ADMIN"])
export class ProductImagesController {
  constructor(private readonly images: ProductImagesService) {}

  @Put()
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: "cover", maxCount: 1 },
        { name: "gallery", maxCount: 8 },
      ],
      { limits: { fileSize: 5 * 1024 * 1024, files: 9 } },
    ),
  )
  async replaceImages(
    @Param("productId", ParseIntPipe) productId: number,
    @UploadedFiles() files: { cover?: Express.Multer.File[]; gallery?: Express.Multer.File[] },
  ) {
    const cover = files.cover?.[0];
    if (!cover) throw new BadRequestException("cover is required");

    // ParseFilePipe validates a single file or an array; run it per field here
    await imagePipe.transform(cover);
    for (const g of files.gallery ?? []) await imagePipe.transform(g);

    return this.images.replaceAll(productId, cover, files.gallery ?? []);
  }
}`,
      explanation: "With `FileFieldsInterceptor`, `@UploadedFiles()` is an object keyed by field name, each value an array. Because a pipe on `@UploadedFiles()` would receive that object, this example calls the same pipe per file explicitly (custom validators that accept the object are the alternative). `limits.files` caps the total number of file parts so a client cannot stream 1000 tiny files.",
    },
    {
      id: "safe-image-service",
      title: "Real-world: sniff, re-encode, name and quarantine",
      level: "real-world",
      language: "typescript",
      filename: "src/products/product-images.service.ts",
      code: `import sharp from "sharp";
import { randomUUID } from "node:crypto";

@Injectable()
export class ProductImagesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE) private readonly storage: StorageService,      // S3 implementation in the next lesson
    @InjectQueue("malware-scan") private readonly scanQueue: Queue,
  ) {}

  async add(productId: number, file: Express.Multer.File, dto: UploadImageDto) {
    // 1. Re-encode: normalises the format, strips EXIF (GPS!), defeats polyglots, bounds dimensions
    const webp = await sharp(file.buffer, { limitInputPixels: 40_000_000 })
      .rotate()                                                     // apply EXIF orientation, then drop metadata
      .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();

    // 2. Our own name; the original is metadata only
    const id = randomUUID();
    const key = \`products/\${productId}/images/\${id}.webp\`;
    await this.storage.put(key, webp, { contentType: "image/webp" });

    // 3. Quarantined until the scanner says it is clean
    const image = await this.prisma.productImage.create({
      data: { id, productId, key, alt: dto.alt ?? null, originalName: sanitizeFilename(file.originalname), status: "PENDING_SCAN" },
    });
    await this.scanQueue.add("scan", { imageId: id, key });
    return image;
  }
}`,
      explanation: "The controller has already enforced limits and magic-number type checks; the service then re-encodes the image, which is the strongest defence for images because only pixel data survives. The stored key is generated, the original filename is sanitised and kept only for display, and the image stays `PENDING_SCAN` until an asynchronous scanner (queues are covered in a later module) marks it `READY`. Public endpoints list only `READY` images.",
    },
  ],

  internals: `### Inside \`FileInterceptor\`

\`FileInterceptor(field, localOptions)\` is a **mixin**: it returns a class implementing \`NestInterceptor\` that injects the optional \`MULTER_MODULE_OPTIONS\` token (from \`MulterModule.register\`), merges it with the local options and creates \`multer(options).single(field)\`. In \`intercept()\` it wraps that Express middleware in a Promise, calling it with \`ctx.getRequest()\` and \`ctx.getResponse()\`. If Multer reports an error, \`transformException\` converts it: \`LIMIT_FILE_SIZE\` → \`PayloadTooLargeException\` (413), the other \`LIMIT_*\` codes and "Unexpected field" → \`BadRequestException\` (400). Only after the body is fully parsed does \`next.handle()\` call your handler, which is why guards (earlier in the pipeline) can reject unauthenticated uploads **before** any bytes are buffered.

### How Multer parses the stream

Multer wraps **busboy**, a streaming multipart parser. Busboy scans the incoming chunks for the boundary, emits \`field\` events for text parts and \`file\` events with a readable stream for file parts. The storage engine's \`_handleFile\` consumes that stream: \`memoryStorage\` concatenates chunks into a Buffer, \`diskStorage\` pipes into \`fs.createWriteStream\`. \`limits\` are passed to busboy, which stops reading and flags truncation once a limit is hit, so an oversized upload is cut off without being fully read. Multer 2.x (2025) fixed denial-of-service bugs in 1.x; keep \`@nestjs/platform-express\` up to date so you get the patched version.

### \`FileTypeValidator\` in NestJS 11

On first use the validator loads the ESM-only \`file-type\` package with a dynamic \`import()\` and calls \`fileTypeFromBuffer(file.buffer)\`, which inspects the leading bytes (and, for container formats, a little more) against hundreds of signatures. The detected MIME type is matched against your string or RegExp. Because \`file-type\` is ESM, Jest setups based on CommonJS may need \`--experimental-vm-modules\`; Nest logs a warning when the import fails. \`MaxFileSizeValidator\` simply compares \`file.size\`, which Multer computes while storing.`,

  mistakes: [
    {
      title: "No Multer size limit",
      explanation: "`MaxFileSizeValidator` runs after Multer has already read the entire file into memory. Without `limits.fileSize`, an attacker can upload gigabytes and exhaust the heap before the pipe ever runs.",
      wrong: { language: "typescript", code: `@UseInterceptors(FileInterceptor("image"))
upload(@UploadedFile(new ParseFilePipe({ validators: [new MaxFileSizeValidator({ maxSize: 5e6 })] })) file) {}` },
      right: { language: "typescript", code: `@UseInterceptors(FileInterceptor("image", { limits: { fileSize: 5e6, files: 1 } }))
upload(@UploadedFile(new ParseFilePipe({ validators: [new MaxFileSizeValidator({ maxSize: 5e6 })] })) file) {}` },
    },
    {
      title: "Trusting `file.mimetype` and `file.originalname`",
      explanation: "Both are copied from the part headers the client wrote. Decide the type from content (magic numbers or re-encoding), store under a generated name and set the `Content-Type` yourself.",
      wrong: { language: "typescript", code: `if (!file.mimetype.startsWith("image/")) throw new BadRequestException();
await writeFile(join("uploads", file.originalname), file.buffer);` },
      right: { language: "typescript", code: `const type = await fileTypeFromBuffer(file.buffer);          // or FileTypeValidator in NestJS 11
if (!type || !["image/jpeg", "image/png"].includes(type.mime)) throw new UnprocessableEntityException();
await this.storage.put(\`uploads/\${randomUUID()}.\${type.ext}\`, file.buffer, { contentType: type.mime });` },
    },
    {
      title: "Using FileTypeValidator with diskStorage",
      explanation: "Magic-number detection needs `file.buffer`, which disk storage does not provide. Validation then fails for every file, and the tempting fix `fallbackToMimetype: true` silently returns to trusting the client. With disk storage, read the first bytes of `file.path` yourself (or use `fileTypeFromFile`) in a custom validator.",
    },
    {
      title: "Forgetting to clean up temp files",
      explanation: "With `diskStorage`, files stay on disk when a later pipe rejects the request or the handler throws. Delete them in a `finally` block or an exception filter, or prefer memory storage for small files and direct-to-S3 uploads for large ones.",
    },
    {
      title: "Expecting typed fields in a multipart body",
      explanation: "Every text field in `multipart/form-data` is a string. `primary=true` arrives as `\"true\"` and nested JSON as a string. Use `@Type(() => Boolean)` / `@Type(() => Number)` with `transform: true`, or send metadata in a separate JSON request.",
    },
  ],

  bestPractices: [
    "Set `limits.fileSize` and `limits.files` on every upload route (or module-wide via `MulterModule`), and keep `MaxFileSizeValidator` for the user-facing message.",
    "Validate content with magic numbers (NestJS 11 `FileTypeValidator`) and derive extension and `Content-Type` from the detected type.",
    "Store files under generated keys; keep the sanitised original name only as metadata.",
    "Use the most specific interceptor (`FileInterceptor` / `FileFieldsInterceptor`) instead of `AnyFilesInterceptor`.",
    "Re-encode user images with a library such as sharp to strip metadata and normalise format.",
    "Keep uploads out of the API process for large files: presigned direct-to-S3 uploads or streaming.",
    "Quarantine new files and scan them asynchronously before making them visible.",
    "Serve user content with `X-Content-Type-Options: nosniff` and preferably from a separate domain or CDN.",
  ],

  interview: [
    {
      question: "Why is `MaxFileSizeValidator` alone not enough to protect an upload endpoint?",
      answer: "Pipes run after the interceptor has parsed the request. With memory storage the whole file is already in RAM when the validator checks `file.size`, so a huge upload can exhaust memory first. Multer's `limits.fileSize` is enforced by busboy while streaming and aborts early with 413. Use both: the limit for resource protection, the validator for a clear business rule and message.",
      level: "intermediate",
    },
    {
      question: "How does NestJS 11's FileTypeValidator decide a file's type, and what are its limits?",
      answer: "It loads the `file-type` package and inspects the file buffer's magic numbers, comparing the detected MIME type with the configured string or RegExp, instead of trusting the client's `mimetype` (which earlier versions did). Limits: it needs `file.buffer` (not available with disk storage), it cannot detect text formats such as CSV, JSON or SVG (use `skipMagicNumbersValidation` and validate content separately), and a file can match an image signature while also containing other payloads (polyglots), so re-encoding and safe serving are still needed.",
      level: "advanced",
    },
    {
      question: "Your service must accept 2 GB video uploads. How do you design it?",
      answer: "Do not proxy the bytes through the Nest process with memory storage. Issue a presigned (multipart) S3 upload so the client uploads directly to S3; the API only authorises the upload, records a pending row and later confirms the object exists (HEAD) and has an acceptable size and type. If the API must receive the bytes, stream them (Fastify `req.file()` or busboy) into `@aws-sdk/lib-storage` `Upload` without buffering, with strict limits and timeouts. Processing and scanning run asynchronously in workers.",
      level: "advanced",
    },
    {
      question: "What does a multipart/form-data request look like on the wire?",
      answer: "The `Content-Type` header declares `multipart/form-data; boundary=<random>`. The body is a sequence of parts separated by `--<boundary>` lines, ending with `--<boundary>--`. Each part has headers, at least `Content-Disposition: form-data; name=\"field\"` and for files `filename=\"...\"` plus an optional `Content-Type`, then a blank line and the raw content. That is why text fields arrive as strings and why the parser must stream through the body looking for boundaries.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "sanitize-filename",
      title: "Sanitise an uploaded filename",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `sanitizeFilename(name)` that turns a client-supplied `originalname` into a safe display name:\n1. Keep only the part after the last `/` or `\\` (strip directories).\n2. Lowercase it.\n3. Split at the **last** `.` if that dot is not the first character: the part after is the extension, the part before is the base. Otherwise the whole string is the base and there is no extension.\n4. In the base, replace every run of characters other than `a-z` and `0-9` with a single `-`, then trim `-` from both ends. Truncate the base to 40 characters (trim a trailing `-` again). If the base is empty, use `\"file\"`.\n5. In the extension, remove every character other than `a-z` and `0-9`.\n6. Return `base + \".\" + ext`, or just `base` if the extension is empty.",
      requirements: ["Strip both `/` and `\\` directory parts", "Only the last dot separates the extension", "Leading-dot names have no extension", "Empty base becomes `file`"],
      input: `sanitizeFilename("../../My Photo (1).JPG")`,
      expectedOutput: `"my-photo-1.jpg"`,
      starter: `function sanitizeFilename(name) {
  return name.toLowerCase().replace(/ /g, "-");
}
`,
      hints: [
        "Use `name.split(\"/\").pop()` and then split on the backslash the same way.",
        "Find the extension with `lastIndexOf(\".\")` and only treat it as an extension when the index is greater than 0.",
        "`base.replace(/[^a-z0-9]+/g, \"-\").replace(/^-+|-+$/g, \"\")` collapses and trims; apply the trim again after `slice(0, 40)`.",
      ],
      tests: [
        { description: "path traversal and spaces", call: `sanitizeFilename("../../My Photo (1).JPG")`, expected: "my-photo-1.jpg" },
        { description: "windows path", call: `sanitizeFilename("C:\\\\Users\\\\ada\\\\Invoice #2024.PDF")`, expected: "invoice-2024.pdf" },
        { description: "only the last dot", call: `sanitizeFilename("archive.tar.gz")`, expected: "archive-tar.gz" },
        { description: "leading dot has no extension", call: `sanitizeFilename(".htaccess")`, expected: "htaccess" },
        { description: "empty base", call: `sanitizeFilename("<<>>.png")`, expected: "file.png", hidden: true },
        { description: "truncation", call: `sanitizeFilename("a".repeat(39) + " bbbb.webp")`, expected: "a".repeat(39) + ".webp", hidden: true },
      ],
      solution: `function sanitizeFilename(name) {
  let n = name.split("/").pop().split("\\\\").pop().toLowerCase();
  const dot = n.lastIndexOf(".");
  let base = n;
  let ext = "";
  if (dot > 0) {
    base = n.slice(0, dot);
    ext = n.slice(dot + 1);
  }
  const trim = (s) => s.replace(/^-+|-+$/g, "");
  base = trim(trim(base.replace(/[^a-z0-9]+/g, "-")).slice(0, 40));
  if (!base) base = "file";
  ext = ext.replace(/[^a-z0-9]/g, "");
  return ext ? base + "." + ext : base;
}`,
      explanation: "Directory stripping prevents path traversal, character allow-listing removes control characters, Unicode look-alikes and shell metacharacters, and truncation bounds header and column sizes. Even so, the sanitised name is for display and `Content-Disposition` only: the storage key is always generated (a UUID), so two customers uploading `photo.jpg` never collide.",
    },
    {
      kind: "code",
      id: "validate-upload",
      title: "Validate an upload by content, not by label",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `validateUpload(file, rules)` where `file` is `undefined` or `{ originalname, mimetype, size, bytes }` (`bytes` is an array of the first bytes) and `rules` is `{ maxSize, allowed }` (an array of MIME types). Detect the type from `bytes`:\n- JPEG: `ff d8 ff` → `image/jpeg`, extension `jpg`\n- PNG: `89 50 4e 47 0d 0a 1a 0a` → `image/png`, `png`\n- GIF: `47 49 46 38` → `image/gif`, `gif`\n- WebP: `52 49 46 46` at offset 0 and `57 45 42 50` at offset 8 → `image/webp`, `webp`\n\nReturn, checking in this order:\n1. `{ ok: false, error: \"File is required\" }` if `file` is missing\n2. `{ ok: false, error: \"File too large\" }` if `size >= maxSize`\n3. `{ ok: false, error: \"Unrecognised file content\" }` if no signature matches\n4. `{ ok: false, error: \"Type <mime> not allowed\" }` if the detected type is not in `allowed`\n5. otherwise `{ ok: true, mime, ext, mimetypeMismatch }` where `mimetypeMismatch` is `true` when the client's `mimetype` differs from the detected one.",
      requirements: ["Never use `file.mimetype` to decide validity", "Check in the listed order", "Offsets matter for WebP", "Report a mismatch between label and content"],
      input: `validateUpload({ originalname: "a.png", mimetype: "image/png", size: 10, bytes: [0xff, 0xd8, 0xff, 0xe0] }, { maxSize: 100, allowed: ["image/jpeg", "image/png"] })`,
      expectedOutput: `{ ok: true, mime: "image/jpeg", ext: "jpg", mimetypeMismatch: true }`,
      starter: `function validateUpload(file, rules) {
  if (file.size > rules.maxSize) return { ok: false, error: "File too large" };
  if (!rules.allowed.includes(file.mimetype)) return { ok: false, error: "Type " + file.mimetype + " not allowed" };
  return { ok: true, mime: file.mimetype, ext: file.originalname.split(".").pop(), mimetypeMismatch: false };
}
`,
      hints: [
        "Write a helper `at(bytes, signature, offset)` that compares each signature byte with `bytes[offset + i]`.",
        "Keep a table of `{ mime, ext, parts: [[signature, offset], ...] }` and find the first entry whose parts all match.",
        "Note the size rule is `>=`: a file exactly `maxSize` bytes long is rejected, like `MaxFileSizeValidator`.",
      ],
      tests: [
        { description: "mislabelled but allowed JPEG", call: `validateUpload({ originalname: "a.png", mimetype: "image/png", size: 10, bytes: [0xff, 0xd8, 0xff, 0xe0] }, { maxSize: 100, allowed: ["image/jpeg", "image/png"] })`, expected: { ok: true, mime: "image/jpeg", ext: "jpg", mimetypeMismatch: true } },
        { description: "HTML pretending to be PNG", call: `validateUpload({ originalname: "x.png", mimetype: "image/png", size: 10, bytes: [0x3c, 0x68, 0x74, 0x6d, 0x6c] }, { maxSize: 100, allowed: ["image/png"] })`, expected: { ok: false, error: "Unrecognised file content" } },
        { description: "GIF not allowed", call: `validateUpload({ originalname: "x.gif", mimetype: "image/gif", size: 10, bytes: [0x47, 0x49, 0x46, 0x38, 0x39, 0x61] }, { maxSize: 100, allowed: ["image/png"] })`, expected: { ok: false, error: "Type image/gif not allowed" } },
        { description: "missing file", call: `validateUpload(undefined, { maxSize: 100, allowed: ["image/png"] })`, expected: { ok: false, error: "File is required" } },
        { description: "size equal to max is rejected", call: `validateUpload({ originalname: "a.png", mimetype: "image/png", size: 100, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }, { maxSize: 100, allowed: ["image/png"] })`, expected: { ok: false, error: "File too large" }, hidden: true },
        { description: "WebP with offset", call: `validateUpload({ originalname: "b.webp", mimetype: "image/webp", size: 50, bytes: [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50] }, { maxSize: 100, allowed: ["image/webp"] })`, expected: { ok: true, mime: "image/webp", ext: "webp", mimetypeMismatch: false }, hidden: true },
      ],
      solution: `const SIGNATURES = [
  { mime: "image/jpeg", ext: "jpg", parts: [[[0xff, 0xd8, 0xff], 0]] },
  { mime: "image/png", ext: "png", parts: [[[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0]] },
  { mime: "image/gif", ext: "gif", parts: [[[0x47, 0x49, 0x46, 0x38], 0]] },
  { mime: "image/webp", ext: "webp", parts: [[[0x52, 0x49, 0x46, 0x46], 0], [[0x57, 0x45, 0x42, 0x50], 8]] },
];

const at = (bytes, sig, offset) => sig.every((b, i) => bytes[offset + i] === b);

function detect(bytes) {
  return SIGNATURES.find((s) => s.parts.every(([sig, offset]) => at(bytes, sig, offset)));
}

function validateUpload(file, rules) {
  if (!file) return { ok: false, error: "File is required" };
  if (file.size >= rules.maxSize) return { ok: false, error: "File too large" };
  const hit = detect(file.bytes);
  if (!hit) return { ok: false, error: "Unrecognised file content" };
  if (!rules.allowed.includes(hit.mime)) return { ok: false, error: "Type " + hit.mime + " not allowed" };
  return { ok: true, mime: hit.mime, ext: hit.ext, mimetypeMismatch: file.mimetype !== hit.mime };
}`,
      explanation: "The decision is based entirely on content: the client's label is only compared afterwards, which is useful for logging suspicious uploads. The extension returned comes from the detected type, so the stored object gets a correct `Content-Type` and file extension even when the client mislabelled it. This mirrors what NestJS 11's `FileTypeValidator` plus `MaxFileSizeValidator` do inside `ParseFilePipe`.",
    },
  ],

  quiz: [
    {
      id: "q-default-limit",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Multer enforces a sensible maximum file size by default, so `limits.fileSize` is optional.",
      answer: false,
      explanation: "Multer has no default file size limit. Always configure `limits.fileSize` (and `files`), especially with memory storage.",
    },
    {
      id: "q-interceptor-choice",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A form sends one `cover` image and up to six `gallery` images in the same request. Which interceptor fits best?",
      options: ["FileInterceptor('cover')", "FilesInterceptor('gallery', 7)", "FileFieldsInterceptor([{ name: 'cover', maxCount: 1 }, { name: 'gallery', maxCount: 6 }])", "AnyFilesInterceptor()"],
      answer: 2,
      optionNotes: ["Only accepts the `cover` field; `gallery` files would cause 400 Unexpected field.", "Only accepts the `gallery` field.", null, "Works, but accepts any field and any number of files, which is wider than needed."],
      explanation: "`FileFieldsInterceptor` declares several named file fields with individual `maxCount`s; `@UploadedFiles()` then returns `{ cover?: File[], gallery?: File[] }`.",
    },
    {
      id: "q-filetype-sources",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which `Express.Multer.File` properties are controlled by the client and must not be trusted? (Select all that apply)",
      options: ["`originalname`", "`mimetype`", "`size` as measured by Multer", "`buffer` contents"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Multer computes `size` from the bytes it actually received, so it is reliable (within the limits you set).", null],
      explanation: "The name and declared type come from the part headers the client wrote, and the content is whatever the client sent. Only server-computed values such as `size` are trustworthy, and the content must be validated.",
    },
    {
      id: "q-disk-filetype",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "After switching to `diskStorage`, every upload fails `FileTypeValidator` in NestJS 11, even valid PNGs. Why?",
      code: {
        language: "typescript",
        code: `@UseInterceptors(FileInterceptor("image", { storage: diskStorage({ destination: "/tmp/uploads" }) }))
upload(@UploadedFile(new ParseFilePipe({ validators: [new FileTypeValidator({ fileType: "image/png" })] })) file) {}`,
      },
      options: ["`fileType` must be a RegExp", "Disk storage provides `file.path` but no `file.buffer`, so magic-number detection cannot run", "diskStorage always sets `mimetype` to `application/octet-stream`", "ParseFilePipe does not work with diskStorage at all"],
      answer: 1,
      explanation: "Magic-number validation reads `file.buffer`. Without it, the validator fails unless `fallbackToMimetype` is set, which reverts to the weak client-supplied check. Sniff the file on disk in a custom validator instead.",
    },
    {
      id: "q-413",
      format: "text",
      category: "output",
      difficulty: "medium",
      prompt: "A client uploads a file larger than the interceptor's `limits.fileSize`. Which HTTP status code does Nest return? (number only)",
      accepted: ["413"],
      explanation: "Nest maps Multer's `LIMIT_FILE_SIZE` error to `PayloadTooLargeException` (413). Other Multer limit errors become 400.",
    },
    {
      id: "q-csv",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need to accept CSV product imports. What is the right way to validate the type in NestJS 11?",
      options: ["`FileTypeValidator({ fileType: 'text/csv' })` with defaults is enough", "`FileTypeValidator` with `skipMagicNumbersValidation: true` plus parsing and validating the CSV content itself", "Check that `originalname` ends with `.csv`", "No validation is needed for text files"],
      answer: 1,
      explanation: "CSV has no magic number, so detection fails with the defaults. Skip magic-number detection for the label check and rely on actually parsing the content (columns, row limits, encoding) as the real validation.",
    },
  ],

  recap: [
    "Uploads are `multipart/form-data`; Multer (via `@nestjs/platform-express`) parses them in interceptors.",
    "`FileInterceptor`, `FilesInterceptor`, `FileFieldsInterceptor`, `AnyFilesInterceptor` + `@UploadedFile(s)` choose which fields carry files.",
    "`ParseFilePipe`/`ParseFilePipeBuilder` run `MaxFileSizeValidator` and `FileTypeValidator`; in NestJS 11 the type check sniffs magic numbers from `file.buffer`.",
    "Always set Multer `limits`; memory storage for small files, disk or streaming for large ones, and delete temp files.",
    "Never trust `mimetype`/`originalname`: sniff or re-encode, generate keys, scan asynchronously, serve with `nosniff`.",
    "On Fastify (NestJS 11) use `@fastify/multipart` directly.",
  ],

  flashcards: [
    { id: "fc-interceptors", kind: "syntax", front: "Single file upload in field `image`?", back: "`@UseInterceptors(FileInterceptor('image'))` + `@UploadedFile() file: Express.Multer.File`" },
    { id: "fc-magic", kind: "definition", front: "Magic number?", back: "A fixed byte signature at the start of a file format (PNG: `89 50 4E 47 0D 0A 1A 0A`, JPEG: `FF D8 FF`) used to detect the real type." },
    { id: "fc-limit", kind: "mistake", front: "Why set `limits.fileSize` if you already use MaxFileSizeValidator?", back: "The validator runs after the whole file is buffered; the Multer limit aborts while streaming (413)." },
    { id: "fc-filetype11", kind: "concept", front: "What changed in NestJS 11's FileTypeValidator?", back: "It detects the type from content with `file-type` (magic numbers) instead of trusting `file.mimetype`; options `skipMagicNumbersValidation` and `fallbackToMimetype`." },
    { id: "fc-storage", kind: "concept", front: "memoryStorage vs diskStorage?", back: "Memory: `file.buffer`, simple, RAM-bound. Disk: `file.path`, for large files, you must delete temp files and generate names." },
  ],

  references: [
    { label: "NestJS: File upload", url: "https://docs.nestjs.com/techniques/file-upload" },
    { label: "Multer README", url: "https://github.com/expressjs/multer#readme" },
    { label: "file-type package", url: "https://github.com/sindresorhus/file-type" },
    { label: "@fastify/multipart", url: "https://github.com/fastify/fastify-multipart" },
    { label: "OWASP File Upload Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html" },
    { label: "MDN: multipart/form-data and POST", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Methods/POST" },
  ],
};

export default fileUploads;
