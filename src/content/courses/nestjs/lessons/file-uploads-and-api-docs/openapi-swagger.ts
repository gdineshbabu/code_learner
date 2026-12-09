import type { Lesson } from "@/types/content";

const openapiSwagger: Lesson = {
  slug: "openapi-swagger",
  title: "API Documentation with OpenAPI and @nestjs/swagger",
  level: "advanced",
  minutes: 40,
  summary: "Generate an accurate OpenAPI 3 document from a NestJS 11 app with @nestjs/swagger: DocumentBuilder and SwaggerModule, the CLI plugin, response and auth decorators, generic paginated schemas, file-upload docs, and treating the spec as a contract checked in CI.",
  objectives: [
    "Set up DocumentBuilder and SwaggerModule and serve Swagger UI and the JSON document",
    "Describe DTOs, responses, errors and authentication with @nestjs/swagger decorators and the CLI plugin",
    "Document generic responses with @ApiExtraModels and getSchemaPath, and multipart uploads with @ApiConsumes",
    "Use the generated document as a contract: client generation and breaking-change checks in CI",
  ],
  keyConcepts: ["OpenAPI 3", "DocumentBuilder", "SwaggerModule.setup", "@ApiProperty", "CLI plugin", "@ApiOkResponse", "@ApiBearerAuth", "@ApiExtraModels", "getSchemaPath", "@ApiConsumes", "Contract testing", "Breaking change"],

  what: `**OpenAPI** (formerly Swagger) is a machine-readable description of an HTTP API: paths, operations, parameters, request bodies, responses, schemas and security schemes, in JSON or YAML. Tools render it as interactive docs (Swagger UI, Redoc, Scalar), generate typed clients and mock servers, and diff versions to catch breaking changes.

\`@nestjs/swagger\` builds that document **from your code**. It walks every controller and route that Nest's router knows about, reads route metadata (method, path, \`@Param\`, \`@Query\`, \`@Body\` and their types) plus the \`@Api*\` decorators you add, and assembles an OpenAPI 3.0 document. With the **CLI plugin** enabled, most DTO property metadata is generated at compile time from TypeScript types and class-validator decorators, so you write far fewer decorators by hand.`,

  why: `Hand-written API docs drift from the code within weeks. Frontend and mobile teams then guess field names, optionality and error shapes, and integration bugs reach production.

Generating the spec from the same controllers and DTOs that handle requests keeps docs close to reality, and the document becomes useful far beyond a docs page:

- **Typed clients** for web and mobile (\`openapi-typescript\`, OpenAPI Generator, Orval) instead of hand-typed fetch calls.
- **Contract checks in CI**: diff the generated spec against the main branch and fail the build on breaking changes (removed fields, new required inputs).
- **Partner onboarding**: external integrators get a complete, try-it-out reference with authentication.

Decorators also force you to think about the *responses* of each endpoint (status codes, error bodies), which is where most undocumented behaviour hides.`,

  how: `1. In \`main.ts\`, \`new DocumentBuilder().setTitle().setVersion().addBearerAuth().build()\` creates the base document (info, servers, security schemes).
2. \`SwaggerModule.createDocument(app, config)\` scans the application. Since \`@nestjs/swagger\` 7+ you pass a **factory** (\`() => SwaggerModule.createDocument(app, config)\`) to \`setup\`, so the document is built lazily on first request.
3. For each route, the explorer combines: the HTTP method and path from \`@Get()\`/\`@Post()\`, parameter types from \`design:paramtypes\` metadata, the DTO class for \`@Body()\`, and \`@Api*\` decorator metadata (stored with \`Reflect.defineMetadata\`).
4. DTO classes are turned into schemas under \`components.schemas\` using \`@ApiProperty\` metadata. TypeScript types are erased at runtime, so without decorators or the plugin a property is invisible. The **CLI plugin** (\`"plugins": ["@nestjs/swagger"]\` in \`nest-cli.json\`) runs during \`nest build\` and injects that metadata for every property in \`*.dto.ts\` and \`*.entity.ts\` files.
5. \`SwaggerModule.setup('docs', app, factory)\` serves Swagger UI at \`/docs\` and the JSON at \`/docs-json\` (YAML at \`/docs-yaml\`).`,

  subtopics: [
    {
      title: "Setup: DocumentBuilder and SwaggerModule",
      body: `Configure the document once in \`main.ts\`. Useful options:

- \`addBearerAuth()\` registers an HTTP bearer security scheme; \`@ApiBearerAuth()\` on controllers marks operations as requiring it, and Swagger UI shows an *Authorize* button.
- \`addServer()\` lists environments; \`addTag()\` adds descriptions for groups created with \`@ApiTags()\`.
- \`SwaggerModule.setup\` options: \`jsonDocumentUrl\`, \`yamlDocumentUrl\`, \`swaggerOptions: { persistAuthorization: true }\`, \`ui: false\` to serve only the raw document.

Decide deliberately whether docs are public. For internal APIs, serve them only in non-production environments or behind authentication, and publish the JSON to your developer portal from CI instead.`,
      code: {
        language: "typescript",
        filename: "src/main.ts",
        code: `const app = await NestFactory.create(AppModule);

const config = new DocumentBuilder()
  .setTitle("Shop API")
  .setDescription("Catalog, orders and payments")
  .setVersion("1.4.0")
  .addBearerAuth()
  .addServer("https://api.shop.example", "Production")
  .build();

const documentFactory = () => SwaggerModule.createDocument(app, config, {
  operationIdFactory: (controllerKey, methodKey) => \`\${controllerKey.replace("Controller", "")}_\${methodKey}\`,
});

if (process.env.API_DOCS === "true") {
  SwaggerModule.setup("docs", app, documentFactory, { swaggerOptions: { persistAuthorization: true } });
}
await app.listen(process.env.PORT ?? 3000);`,
      },
    },
    {
      title: "Describing DTOs: @ApiProperty and the CLI plugin",
      body: `Every DTO property needs schema metadata. Write it by hand with \`@ApiProperty({ example, description, minimum, enum })\` and \`@ApiPropertyOptional()\`, or enable the **CLI plugin**, which adds \`@ApiProperty\` automatically based on the TypeScript type and optionality (\`?\`). Plugin options:

- \`classValidatorShim: true\` (default) maps class-validator rules to schema keywords (\`@Min(1)\` → \`minimum: 1\`, \`@IsEmail()\` → \`format: email\`, \`@MaxLength\` → \`maxLength\`).
- \`introspectComments: true\` turns JSDoc comments into \`description\` and \`@example\` into \`example\`.

Use the mapped-type helpers from \`@nestjs/swagger\` (\`PartialType\`, \`PickType\`, \`OmitType\`, \`IntersectionType\`), not from \`@nestjs/mapped-types\`, so derived DTOs keep their schema metadata. Hide internal fields with \`@ApiHideProperty()\`.

With SWC builds, the plugin runs via \`nest build\` with \`"builder": "swc"\` and \`typeCheck: true\`, or by generating metadata with \`PluginMetadataGenerator\` and loading it via \`SwaggerModule.loadPluginMetadata\`.`,
      code: {
        language: "typescript",
        filename: "src/products/dto/create-product.dto.ts",
        code: `export class CreateProductDto {
  /** Display name shown in the catalog. @example "Ceramic mug" */
  @IsString() @MaxLength(120)
  name: string;

  /** Price in cents. @example 1299 */
  @IsInt() @Min(1)
  priceCents: number;

  @IsEnum(ProductStatus)
  @ApiProperty({ enum: ProductStatus, enumName: "ProductStatus" })
  status: ProductStatus;

  @IsOptional() @IsArray() @IsUUID("4", { each: true })
  categoryIds?: string[];
}

export class UpdateProductDto extends PartialType(CreateProductDto) {} // from @nestjs/swagger`,
      },
    },
    {
      title: "Documenting responses, errors and auth",
      body: `The explorer cannot know what a handler returns (the return type is often a \`Promise\` of an entity, and errors are thrown). Declare responses explicitly:

- Success: \`@ApiOkResponse({ type: ProductDto })\`, \`@ApiCreatedResponse\`, \`@ApiNoContentResponse\`; arrays with \`{ type: ProductDto, isArray: true }\`.
- Errors: \`@ApiNotFoundResponse\`, \`@ApiConflictResponse\`, \`@ApiBadRequestResponse({ type: ValidationErrorDto })\`. Document the error body shape your exception filter actually produces.
- Parameters: \`@ApiParam\`, \`@ApiQuery({ name: "cursor", required: false })\` when they are not described by a DTO, \`@ApiHeader({ name: "Idempotency-Key" })\` for required headers.
- Security: \`@ApiBearerAuth()\`; use \`@ApiExcludeEndpoint()\` or \`@ApiExcludeController()\` for internal routes such as health checks and webhooks you do not want listed.

Bundle repeated combinations with \`applyDecorators\` (from the request pipeline module), e.g. an \`@Auth(Role.Admin)\` decorator that applies the guard, \`@ApiBearerAuth()\`, \`@ApiUnauthorizedResponse()\` and \`@ApiForbiddenResponse()\` together.`,
    },
    {
      title: "Generic responses and file uploads",
      body: `TypeScript generics vanish at runtime, so \`Page<ProductDto>\` cannot be reflected. Register the item model with \`@ApiExtraModels(Page, ProductDto)\` and compose the schema with \`allOf\` and \`getSchemaPath()\` inside a custom decorator.

For uploads handled by Multer, declare the multipart body: \`@ApiConsumes("multipart/form-data")\` plus \`@ApiBody({ schema: { type: "object", properties: { image: { type: "string", format: "binary" } } } })\`. Swagger UI then renders a file picker. For presigned direct uploads, document the JSON \`start\` and \`complete\` endpoints instead; the PUT to S3 is outside your API.`,
      code: {
        language: "typescript",
        filename: "src/common/api-paginated-response.decorator.ts",
        code: `export class Page<T> {
  @ApiProperty() nextCursor: string | null;
  items: T[];
}

export const ApiPaginatedResponse = <M extends Type<unknown>>(model: M) =>
  applyDecorators(
    ApiExtraModels(Page, model),
    ApiOkResponse({
      schema: {
        allOf: [
          { $ref: getSchemaPath(Page) },
          { properties: { items: { type: "array", items: { $ref: getSchemaPath(model) } } } },
        ],
      },
    }),
  );

// usage
@Get()
@ApiPaginatedResponse(ProductDto)
list(@Query() q: ListProductsQuery) { return this.products.list(q); }`,
      },
    },
    {
      title: "The spec as a contract: generation and CI checks",
      body: `Treat \`openapi.json\` as a build artefact with a review process:

1. A script creates the Nest app (without calling \`listen\`), builds the document and writes it to \`openapi.json\`. Bootstrapping requires the module graph to construct, so infrastructure providers should connect lazily or be overridden in this script.
2. CI regenerates the file and fails if it differs from the committed one, so every API change shows up in code review as a spec diff.
3. A diff tool such as **oasdiff** compares the new spec with the one on \`main\` and fails on breaking changes: removed paths or response fields, new required request fields, narrowed enums, changed types.
4. Clients are generated from the committed spec (\`openapi-typescript\` for types, Orval or OpenAPI Generator for full clients), so frontends fail to compile when the contract changes.

Version your API (\`/v1\`, header or media-type versioning with Nest's \`enableVersioning\`) when a breaking change is unavoidable.`,
    },
  ],

  syntax: {
    body: "A fully documented controller (display only).",
    code: {
      language: "typescript",
      code: `@ApiTags("products")
@ApiBearerAuth()
@Controller({ path: "products", version: "1" })
export class ProductsController {
  @Get(":id")
  @ApiOkResponse({ type: ProductDto })
  @ApiNotFoundResponse({ type: ErrorDto })
  findOne(@Param("id", ParseUUIDPipe) id: string) {}

  @Post()
  @ApiCreatedResponse({ type: ProductDto })
  @ApiConflictResponse({ description: "SKU already exists", type: ErrorDto })
  create(@Body() dto: CreateProductDto) {}

  @Post(":id/image")
  @UseInterceptors(FileInterceptor("image"))
  @ApiConsumes("multipart/form-data")
  @ApiBody({ schema: { type: "object", properties: { image: { type: "string", format: "binary" } }, required: ["image"] } })
  upload(@UploadedFile() file: Express.Multer.File) {}
}`,
    },
  },

  examples: [
    {
      id: "metadata-to-schema",
      title: "How decorator metadata becomes an OpenAPI schema (model)",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// @ApiProperty stores metadata per class and property; here we store it explicitly.
const registry = new Map();
function apiProperty(cls, name, options) {
  const props = registry.get(cls) ?? {};
  props[name] = options;
  registry.set(cls, props);
}

class CreateProductDto {}
apiProperty(CreateProductDto, "name", { type: "string", maxLength: 120, example: "Ceramic mug" });
apiProperty(CreateProductDto, "priceCents", { type: "integer", minimum: 1 });
apiProperty(CreateProductDto, "tags", { type: "array", items: { type: "string" }, required: false });

function toSchema(cls) {
  const props = registry.get(cls) ?? {};
  const properties = {};
  const required = [];
  for (const [name, { required: isRequired = true, ...schema }] of Object.entries(props)) {
    properties[name] = schema;
    if (isRequired) required.push(name);
  }
  return { type: "object", properties, required };
}

const doc = { components: { schemas: { [CreateProductDto.name]: toSchema(CreateProductDto) } } };
console.log(JSON.stringify(doc.components.schemas.CreateProductDto.required));
console.log(JSON.stringify(doc.components.schemas.CreateProductDto.properties.priceCents));

// A property without metadata is invisible: TypeScript types are erased at runtime
class UndecoratedDto { constructor() { this.secret = ""; } }
console.log(JSON.stringify(toSchema(UndecoratedDto)));`,
      expectedOutput: `["name","priceCents"]
{"type":"integer","minimum":1}
{"type":"object","properties":{},"required":[]}`,
      explanation: "This is why `@ApiProperty` (or the CLI plugin, which writes the equivalent metadata at build time) is necessary: the explorer can only document what has been recorded at runtime. Properties are required unless marked optional, matching `@ApiPropertyOptional()` and the plugin's handling of `?`.",
    },
    {
      id: "breaking-change-check",
      title: "Detecting breaking response changes between two specs",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const v1 = {
  paths: { "/products": ["get", "post"], "/products/{id}": ["get", "delete"] },
  schemas: { ProductDto: { required: ["id", "name", "priceCents"], properties: ["id", "name", "priceCents", "sku"] } },
};
const v2 = {
  paths: { "/products": ["get", "post"], "/products/{id}": ["get"] },
  schemas: { ProductDto: { required: ["id", "name", "priceCents"], properties: ["id", "name", "priceCents", "currency"] } },
};

function breakingChanges(oldSpec, newSpec) {
  const out = [];
  for (const [path, methods] of Object.entries(oldSpec.paths)) {
    for (const m of methods) {
      if (!(newSpec.paths[path] ?? []).includes(m)) out.push("removed operation " + m.toUpperCase() + " " + path);
    }
  }
  for (const [name, schema] of Object.entries(oldSpec.schemas)) {
    const next = newSpec.schemas[name];
    if (!next) { out.push("removed schema " + name); continue; }
    for (const p of schema.properties) {
      if (!next.properties.includes(p)) out.push("removed property " + name + "." + p);
    }
  }
  return out;
}

const problems = breakingChanges(v1, v2);
problems.forEach((p) => console.log(p));
console.log(problems.length ? "CI: fail" : "CI: pass");`,
      expectedOutput: `removed operation DELETE /products/{id}
removed property ProductDto.sku
CI: fail`,
      explanation: "Adding `currency` to a response is backwards compatible; removing `sku` or an operation breaks existing clients. Tools like oasdiff implement hundreds of such rules (request vs response direction matters: a new *required request* field is breaking, a new *response* field is not).",
    },
    {
      id: "generate-spec-script",
      title: "Real-world: writing openapi.json in CI",
      level: "real-world",
      language: "typescript",
      filename: "scripts/generate-openapi.ts",
      code: `import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { writeFileSync } from "node:fs";
import { AppModule } from "../src/app.module";

async function main() {
  const app = await NestFactory.create(AppModule, { logger: false });
  app.enableVersioning();               // same global config as main.ts, or paths differ
  app.setGlobalPrefix("api");
  const config = new DocumentBuilder().setTitle("Shop API").setVersion(process.env.npm_package_version ?? "0.0.0").addBearerAuth().build();
  const document = SwaggerModule.createDocument(app, config);
  writeFileSync("openapi.json", JSON.stringify(document, null, 2) + "\\n");
  await app.close();
}
main();

// .github/workflows/ci.yml (excerpt)
// - run: npx ts-node scripts/generate-openapi.ts
// - run: git diff --exit-code openapi.json            # spec must be committed
// - run: oasdiff breaking origin/main:openapi.json openapi.json --fail-on ERR`,
      explanation: "Global settings that affect paths (global prefix, versioning) must match `main.ts`; extract them into a shared `configureApp(app)` function used by both. The committed spec turns every API change into a reviewable diff, and the breaking-change gate protects existing clients.",
    },
  ],

  internals: `\`SwaggerModule.createDocument\` uses the \`SwaggerScanner\`, which iterates over the application's modules and their controllers, and for each controller uses the \`SwaggerExplorer\` to walk methods with route metadata (\`path\`, \`method\` keys set by \`@Get()\` etc.). Explorers read metadata keys such as \`swagger/apiResponse\`, \`swagger/apiOperation\` and \`swagger/apiModelPropertiesArray\` that the \`@Api*\` decorators wrote with \`Reflect.defineMetadata\`. Parameter types come from TypeScript's emitted \`design:paramtypes\`, which is why \`emitDecoratorMetadata\` must be enabled.

Schemas are produced by the \`SchemaObjectFactory\`: for each DTO class it reads property metadata, recurses into nested classes (lazy \`type: () => Child\` avoids circular-import \`undefined\`), and registers them in \`components.schemas\` by class name, so **two DTOs with the same class name overwrite each other**. The CLI plugin is a TypeScript transformer: during compilation it visits DTO classes and adds a static \`_OPENAPI_METADATA_FACTORY()\` method returning property types, which the explorer calls at runtime.`,

  mistakes: [
    {
      title: "Using PartialType from @nestjs/mapped-types",
      explanation: "The mapped-types package copies validation metadata but not Swagger metadata, so derived DTOs show up empty in the docs. Import the helpers from `@nestjs/swagger` when you use Swagger.",
      wrong: { language: "typescript", code: `import { PartialType } from "@nestjs/mapped-types";` },
      right: { language: "typescript", code: `import { PartialType } from "@nestjs/swagger";` },
    },
    {
      title: "Documenting only the happy path",
      explanation: "Clients need to know the 400 validation shape, 401/403, 404 and 409 cases to handle them. Add error responses with the real body type produced by your exception filter.",
    },
    {
      title: "Two DTO classes with the same name",
      explanation: "Schemas are keyed by class name; `ProductDto` in the catalog module silently replaces `ProductDto` in the orders module. Give classes unique names or set `@ApiSchema({ name })`.",
    },
    {
      title: "Exposing internal docs publicly in production",
      explanation: "A public Swagger UI advertises every internal and admin route. Gate it by environment or authentication and publish the reviewed spec to a developer portal instead.",
    },
  ],

  bestPractices: [
    "Enable the CLI plugin with `introspectComments` and let class-validator rules drive schema constraints.",
    "Declare every response status, including errors, with their real body types.",
    "Use `@nestjs/swagger` mapped types and unique DTO class names.",
    "Wrap repeated decorator sets (auth, pagination) in `applyDecorators` helpers.",
    "Generate `openapi.json` in CI from a shared app-configuration function, commit it, and gate merges on breaking-change diffs.",
    "Generate clients from the spec instead of hand-writing request types.",
  ],

  interview: [
    {
      question: "Why does @nestjs/swagger need decorators or a compiler plugin to document DTO properties?",
      answer: "TypeScript types are erased when compiled to JavaScript; at runtime a class only has the metadata that decorators recorded (plus `design:type` for decorated properties). `@ApiProperty` records type, optionality, enum and constraints. The CLI plugin is a TypeScript transformer that generates this metadata at build time from the type information the compiler has, so you do not have to annotate every property manually.",
      level: "intermediate",
    },
    {
      question: "How do you prevent breaking API changes from reaching clients?",
      answer: "Make the OpenAPI document a committed artefact generated from code, regenerate it in CI and require it to match, then diff it against the main branch with a tool such as oasdiff and fail on breaking changes (removed operations or response fields, new required request fields, type changes). Generated clients add a compile-time safety net. When a break is necessary, introduce a new version (`/v2` or header versioning), run both, and deprecate the old one with a timeline.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "required-request-fields",
      title: "Flag breaking changes in a request schema",
      difficulty: "medium",
      language: "javascript",
      prompt: "Request bodies break clients in the *opposite* direction from responses. Write `requestBreaks(oldSchema, newSchema)` where each schema is `{ properties: { [name]: { type, enum? } }, required: string[] }`. Return a sorted array of messages:\n- `\"new required field <name>\"` for each field required in the new schema that was not required in the old one.\n- `\"type changed <name>\"` when a field exists in both with a different `type`.\n- `\"enum narrowed <name>\"` when a field has an `enum` in both and some old value is missing from the new enum.\n\nRemoving an optional request field or adding an optional one is **not** breaking.",
      requirements: ["Return messages sorted alphabetically", "Do not report additions of optional fields", "Return [] when nothing breaks"],
      starter: `function requestBreaks(oldSchema, newSchema) {
  return newSchema.required.filter((f) => !oldSchema.required.includes(f));
}
`,
      hints: [
        "Loop over `newSchema.required` for the first rule, and over the names present in both `properties` objects for the other two.",
        "`oldEnum.some((v) => !newEnum.includes(v))` detects narrowing; finish with `.sort()`.",
      ],
      tests: [
        { description: "new required field", call: `requestBreaks({ properties: { a: { type: "string" } }, required: ["a"] }, { properties: { a: { type: "string" }, b: { type: "integer" } }, required: ["a", "b"] })`, expected: ["new required field b"] },
        { description: "optional addition is fine", call: `requestBreaks({ properties: { a: { type: "string" } }, required: ["a"] }, { properties: { a: { type: "string" }, note: { type: "string" } }, required: ["a"] })`, expected: [] },
        { description: "type change and narrowed enum", call: `requestBreaks({ properties: { qty: { type: "string" }, status: { type: "string", enum: ["A", "B"] } }, required: [] }, { properties: { qty: { type: "integer" }, status: { type: "string", enum: ["A"] } }, required: [] })`, expected: ["enum narrowed status", "type changed qty"] },
        { description: "optional field becoming required", call: `requestBreaks({ properties: { x: { type: "string" } }, required: [] }, { properties: { x: { type: "string" } }, required: ["x"] })`, expected: ["new required field x"], hidden: true },
        { description: "widened enum is fine", call: `requestBreaks({ properties: { s: { type: "string", enum: ["A"] } }, required: ["s"] }, { properties: { s: { type: "string", enum: ["A", "B"] } }, required: ["s"] })`, expected: [], hidden: true },
      ],
      solution: `function requestBreaks(oldSchema, newSchema) {
  const out = [];
  for (const f of newSchema.required) {
    if (!oldSchema.required.includes(f)) out.push("new required field " + f);
  }
  for (const [name, next] of Object.entries(newSchema.properties)) {
    const prev = oldSchema.properties[name];
    if (!prev) continue;
    if (prev.type !== next.type) out.push("type changed " + name);
    if (prev.enum && next.enum && prev.enum.some((v) => !next.enum.includes(v))) out.push("enum narrowed " + name);
  }
  return out.sort();
}`,
      explanation: "Old clients keep sending the old request shape. They do not send new required fields and may send old enum values or old types, so those changes break them; new optional fields are simply absent. For responses the rule flips: removing fields or widening enums breaks clients that read them.",
    },
    {
      kind: "self-check",
      id: "document-orders-endpoint",
      title: "Document the order placement endpoint",
      difficulty: "medium",
      language: "typescript",
      prompt: "Document `POST /v1/orders`: requires a bearer token and an `Idempotency-Key` header, takes `CreateOrderDto` (`items: { productId: uuid, qty: int ≥ 1 }[]`, 1 to 50 items), returns 201 `OrderDto`, 400 validation error, 401, 409 insufficient stock and 422 idempotency key reused with a different body. Write the controller method and DTOs with decorators.",
      requirements: ["Nested DTO array documented with its item type", "All listed statuses documented", "Header and auth documented"],
      hints: [
        "Use `@ValidateNested({ each: true })`, `@Type(() => OrderLineDto)` and `@ApiProperty({ type: [OrderLineDto] })` for the array.",
        "`@ApiHeader({ name: 'Idempotency-Key', required: true })` documents the header.",
      ],
      checklist: [
        "`OrderLineDto` has `productId` (`@IsUUID()`) and `qty` (`@IsInt() @Min(1)`) documented",
        "`CreateOrderDto.items` uses `@ArrayMinSize(1)`, `@ArrayMaxSize(50)` and an array item type in the schema",
        "The method has `@ApiBearerAuth()` and `@ApiHeader` for `Idempotency-Key`",
        "Responses 201, 400, 401, 409 and 422 are declared with body types",
      ],
      solution: `export class OrderLineDto {
  @ApiProperty({ format: "uuid" }) @IsUUID() productId: string;
  @ApiProperty({ minimum: 1, example: 2 }) @IsInt() @Min(1) qty: number;
}

export class CreateOrderDto {
  @ApiProperty({ type: [OrderLineDto], minItems: 1, maxItems: 50 })
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50)
  @ValidateNested({ each: true }) @Type(() => OrderLineDto)
  items: OrderLineDto[];
}

@Post()
@ApiBearerAuth()
@ApiHeader({ name: "Idempotency-Key", required: true, description: "Unique per checkout attempt (UUID)" })
@ApiCreatedResponse({ type: OrderDto })
@ApiBadRequestResponse({ type: ValidationErrorDto })
@ApiUnauthorizedResponse({ type: ErrorDto })
@ApiConflictResponse({ type: ErrorDto, description: "Insufficient stock" })
@ApiUnprocessableEntityResponse({ type: ErrorDto, description: "Idempotency-Key reused with a different body" })
create(@Body() dto: CreateOrderDto, @Headers("idempotency-key") key: string, @CurrentUser() user: AuthUser) {
  return this.orders.place(user.id, dto, key);
}`,
      explanation: "The schema now tells clients everything they need to integrate without reading the code: input limits, retry semantics via the idempotency header, and the distinct error cases they must handle.",
    },
  ],

  quiz: [
    {
      id: "q-sw-json",
      format: "text",
      category: "output",
      difficulty: "easy",
      prompt: "After `SwaggerModule.setup('docs', app, documentFactory)`, at which path is the JSON document served by default?",
      accepted: ["/docs-json", "docs-json"],
      explanation: "Swagger UI is at `/docs`, the JSON at `/docs-json` and YAML at `/docs-yaml`, unless overridden with `jsonDocumentUrl` / `yamlDocumentUrl`.",
    },
    {
      id: "q-sw-generic",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "How do you document a response of type `Page<ProductDto>`?",
      options: ["`@ApiOkResponse({ type: Page<ProductDto> })`", "`@ApiExtraModels` plus an `allOf` schema using `getSchemaPath()`", "The CLI plugin infers generics automatically", "It cannot be documented"],
      answer: 1,
      optionNotes: ["Generic type arguments do not exist at runtime.", null, "The plugin cannot attach a runtime value for a type argument.", null],
      explanation: "Compose the schema explicitly from registered models, usually inside an `ApiPaginatedResponse(model)` decorator.",
    },
    {
      id: "q-sw-mapped",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`UpdateProductDto extends PartialType(CreateProductDto)` shows no properties in Swagger UI, but validation works. Most likely cause?",
      options: ["`PartialType` was imported from `@nestjs/mapped-types`", "The DTO needs a constructor", "Swagger does not support optional properties", "`ValidationPipe` must run before Swagger"],
      answer: 0,
      explanation: "Only the `@nestjs/swagger` versions of the mapped-type helpers copy OpenAPI metadata.",
    },
    {
      id: "q-sw-breaking",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which changes break existing clients? (Select all that apply)",
      options: ["Adding an optional field to a request body", "Removing a field from a response", "Making an optional request field required", "Adding a new field to a response"],
      answers: [1, 2],
      explanation: "Clients may read removed response fields and do not send newly required inputs. Additive optional changes are compatible.",
    },
  ],

  recap: [
    "`DocumentBuilder` + `SwaggerModule.createDocument` + `setup` produce and serve an OpenAPI 3 document from the app's routes.",
    "DTO schemas come from `@ApiProperty` metadata, mostly generated by the CLI plugin from types, JSDoc and class-validator rules.",
    "Declare responses and errors explicitly; use `@ApiBearerAuth`, `@ApiHeader`, `@ApiConsumes` and composed decorators.",
    "Generics need `@ApiExtraModels` and `getSchemaPath`; use `@nestjs/swagger` mapped types and unique class names.",
    "Commit the generated spec, check it in CI, gate breaking changes and generate clients from it.",
  ],

  flashcards: [
    { id: "fc-sw-plugin", kind: "concept", front: "What does the @nestjs/swagger CLI plugin do?", back: "At build time it adds OpenAPI property metadata to DTO/entity classes from TypeScript types, `?` optionality, JSDoc comments and class-validator rules." },
    { id: "fc-sw-upload", kind: "syntax", front: "Document a Multer file field `image`?", back: "`@ApiConsumes('multipart/form-data')` + `@ApiBody({ schema: { type: 'object', properties: { image: { type: 'string', format: 'binary' } } } })`" },
    { id: "fc-sw-break", kind: "definition", front: "Breaking change (API)?", back: "A change after which a previously valid client request or response handling fails: removed operations/response fields, new required inputs, type changes, narrowed enums." },
  ],

  references: [
    { label: "NestJS: OpenAPI introduction", url: "https://docs.nestjs.com/openapi/introduction" },
    { label: "NestJS: OpenAPI CLI plugin", url: "https://docs.nestjs.com/openapi/cli-plugin" },
    { label: "NestJS: OpenAPI operations", url: "https://docs.nestjs.com/openapi/operations" },
    { label: "OpenAPI Specification 3.0", url: "https://spec.openapis.org/oas/v3.0.3" },
    { label: "oasdiff", url: "https://github.com/oasdiff/oasdiff" },
    { label: "openapi-typescript", url: "https://openapi-ts.dev/" },
  ],
};

export default openapiSwagger;
