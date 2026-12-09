import type { Lesson } from "@/types/content";

const openapiDocumentation: Lesson = {
  slug: "openapi-documentation",
  title: "Documenting APIs with OpenAPI 3.1",
  level: "intermediate",
  minutes: 45,
  summary: "Describe a REST API as a machine-readable OpenAPI document, reuse schemas with $ref, choose design-first or code-first, and keep docs, clients and tests in sync.",
  objectives: [
    "Read and write the main parts of an OpenAPI 3.1 document: info, servers, paths, operations, components and security",
    "Reuse schemas, parameters and responses with `$ref`",
    "Compare design-first and code-first workflows, including `@nestjs/swagger`",
    "Use the document for linting, client generation, mock servers and contract tests so it cannot drift from the implementation",
  ],
  keyConcepts: ["OpenAPI Specification", "JSON Schema 2020-12", "Operation", "components", "$ref", "securitySchemes", "Design-first", "Code-first", "Spectral", "Contract testing"],

  what: `The **OpenAPI Specification** (OAS, formerly *Swagger*) is a vendor-neutral, language-agnostic format for describing HTTP APIs in YAML or JSON. One document lists the API's servers, every path and HTTP method (an **operation**), its parameters, request bodies, possible responses with their schemas, and how clients authenticate.

**OpenAPI 3.1** (2021) aligned its schema language fully with **JSON Schema 2020-12**, so any JSON Schema validator understands your models. **OpenAPI 3.2** was published in September 2025 and adds features such as the \`QUERY\` method, streaming media types and hierarchical tags; 3.1 remains the most widely supported version in tooling today, and the concepts in this lesson apply to both.

Because the document is machine-readable it drives an ecosystem: interactive documentation (Swagger UI, Redoc, Scalar), generated clients and server stubs, mock servers, linters and contract tests.`,

  why: `APIs are used by people who cannot read your source code. Hand-written wiki pages go stale the first week, and every client team re-derives types from trial and error.

A single, versioned OpenAPI document becomes the **contract** everyone shares:

- frontend, mobile and partner developers get accurate interactive docs and generated typed clients;
- reviewers can discuss an API design *before* any code exists;
- CI can lint the design against style rules, detect breaking changes between versions and test that the implementation actually honours the document;
- gateways and security scanners import it to configure routing, validation and tests.`,

  how: `An OpenAPI document is a tree:

1. **\`openapi\`** declares the spec version (\`3.1.1\`), **\`info\`** holds title, version and contact, **\`servers\`** lists base URLs.
2. **\`paths\`** maps URL templates (\`/orders/{orderId}\`) to **path items**, each containing operations keyed by method (\`get\`, \`post\` ...). An operation has an \`operationId\`, \`parameters\` (path, query, header, cookie), an optional \`requestBody\` and a map of \`responses\` keyed by status code.
3. Request and response bodies are described per **media type** (\`application/json\`, \`application/problem+json\`) with a JSON Schema.
4. **\`components\`** holds reusable definitions (\`schemas\`, \`parameters\`, \`responses\`, \`securitySchemes\`, \`examples\`) referenced with **\`$ref\`**, e.g. \`$ref: "#/components/schemas/Order"\`.
5. **\`security\`** (top-level or per operation) says which \`securitySchemes\` apply.

Tools parse the tree, resolve \`$ref\`s, and generate docs, code or tests from it.`,

  subtopics: [
    {
      title: "Document structure",
      body: `A minimal but complete OpenAPI 3.1 document for one resource. Note how the path parameter, the \`Order\` schema and the 404 error response are each defined once under \`components\` and referenced with \`$ref\`, and how \`info.version\` versions the document rather than the specification:`,
      code: {
        language: "yaml",
        filename: "openapi.yaml",
        code: `openapi: 3.1.1
info:
  title: Orders API
  version: 1.4.0          # version of this document, not the OAS version
servers:
  - url: https://api.example.com/v1
paths:
  /orders/{orderId}:
    parameters:
      - $ref: "#/components/parameters/OrderId"
    get:
      operationId: getOrder
      summary: Get an order
      tags: [orders]
      responses:
        "200":
          description: The order
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Order" }
        "404":
          $ref: "#/components/responses/NotFound"
components:
  parameters:
    OrderId:
      name: orderId
      in: path
      required: true
      schema: { type: string, pattern: "^ord_[a-z0-9]+$" }
  schemas:
    Order:
      type: object
      required: [id, status, total]
      properties:
        id: { type: string, examples: ["ord_81f2"] }
        status: { type: string, enum: [pending, paid, shipped] }
        total: { type: integer, description: Amount in cents, minimum: 0 }
        note: { type: [string, "null"] }   # 3.1: JSON Schema type arrays replace "nullable"
    Problem:
      type: object
      properties:
        type: { type: string, format: uri-reference }
        title: { type: string }
        status: { type: integer }
        detail: { type: string }
  responses:
    NotFound:
      description: Order not found
      content:
        application/problem+json:
          schema: { $ref: "#/components/schemas/Problem" }`,
      },
    },
    {
      title: "Schemas: what changed in 3.1",
      body: `In OpenAPI 3.0 the Schema Object was a *dialect* that differed from JSON Schema in confusing ways. 3.1 adopts JSON Schema 2020-12 directly:

- \`nullable: true\` is gone; use \`type: [string, "null"]\` or \`oneOf\` with \`{ type: "null" }\`.
- \`example\` (singular) on schemas is deprecated in favour of JSON Schema \`examples\` (an array).
- \`exclusiveMinimum\` / \`exclusiveMaximum\` are numbers, not booleans.
- Keywords such as \`const\`, \`if\`/\`then\`/\`else\`, \`$defs\`, \`prefixItems\` and \`unevaluatedProperties\` are allowed.
- \`$ref\` may have sibling keywords like \`description\`.
- A top-level \`webhooks\` section describes requests *your* API sends to clients, and \`paths\` became optional.

Composition (\`allOf\`, \`oneOf\`, \`anyOf\`) plus \`discriminator\` model polymorphic payloads, e.g. different payment method types.`,
    },
    {
      title: "Security schemes",
      body: `\`components.securitySchemes\` declares *how* clients authenticate; \`security\` declares *where* it applies. An empty list \`security: []\` on an operation makes it public. Supported types: \`apiKey\` (header, query or cookie), \`http\` (\`bearer\`, \`basic\`), \`oauth2\` with flows and scopes, \`openIdConnect\` (discovery URL) and \`mutualTLS\`.`,
      code: {
        language: "yaml",
        code: `components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
    oauth:
      type: oauth2
      flows:
        authorizationCode:
          authorizationUrl: https://auth.example.com/authorize
          tokenUrl: https://auth.example.com/token
          scopes:
            orders:read: Read orders
            orders:write: Create and change orders
security:
  - bearerAuth: []
paths:
  /health:
    get:
      security: []          # public
      responses: { "200": { description: OK } }
  /orders:
    post:
      security:
        - oauth: [orders:write]
      responses: { "201": { description: Created } }`,
      },
    },
    {
      title: "Design-first vs code-first",
      body: `| | Design-first (contract-first) | Code-first |
|---|---|---|
| Source of truth | Hand-written \`openapi.yaml\` in the repo | Annotations/decorators in code; document generated at build or runtime |
| Strengths | Review the API before coding; frontend and backend work in parallel against mocks; language-independent | Never forgets an endpoint; less duplication for a single service; fast to start |
| Risks | Implementation may drift from the document unless tested | Design decisions happen implicitly in code; docs quality depends on annotation discipline |
| Typical tools | Editors, Spectral, Prism mock server, generators for server stubs | \`@nestjs/swagger\`, FastAPI, springdoc, \`zod-openapi\` |

Both work. What matters is that the document is **verified** against the running implementation in CI, so it cannot silently drift.`,
    },
    {
      title: "Code-first with @nestjs/swagger",
      body: `In NestJS 11 the \`@nestjs/swagger\` package builds the document from controllers, DTO classes and decorators. The CLI plugin (\`"plugins": ["@nestjs/swagger"]\` in \`nest-cli.json\`) reads TypeScript types and JSDoc so most \`@ApiProperty()\` decorators become unnecessary. Serve Swagger UI with \`SwaggerModule.setup\` and export the JSON for client generation.`,
      code: {
        language: "typescript",
        filename: "main.ts",
        code: `import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";

const app = await NestFactory.create(AppModule);
const config = new DocumentBuilder()
  .setTitle("Orders API")
  .setVersion("1.4.0")
  .addBearerAuth()
  .build();
const document = SwaggerModule.createDocument(app, config);
SwaggerModule.setup("docs", app, document, { jsonDocumentUrl: "openapi.json" });
await app.listen(3000);

// orders.controller.ts
@ApiTags("orders")
@ApiBearerAuth()
@Controller("orders")
export class OrdersController {
  @Get(":id")
  @ApiOkResponse({ type: OrderDto })
  @ApiNotFoundResponse({ description: "Order not found" })
  findOne(@Param("id") id: string): Promise<OrderDto> { return this.orders.find(id); }
}`,
      },
    },
    {
      title: "Keeping docs in sync: lint, generate, diff, test",
      body: `Treat the OpenAPI document like code and give it a pipeline:

1. **Lint** with **Spectral** (\`spectral lint openapi.yaml\`) or Redocly CLI using rulesets that enforce your style guide: every operation has an \`operationId\` and description, errors use \`application/problem+json\`, paths are kebab-case and plural, no unused components.
2. **Diff** against the last released version (oasdiff, openapi-diff) and fail the build on unapproved breaking changes.
3. **Generate** clients and types (\`openapi-typescript\`, OpenAPI Generator, Orval) so consumers never hand-write request types.
4. **Mock** with Prism so frontends can build before the backend is done.
5. **Contract test** the running server against the document (Schemathesis, Dredd, or validating real responses in integration tests) so the implementation cannot drift.
6. **Validate requests at runtime** from the same schemas (e.g. \`express-openapi-validator\`) when design-first.`,
      code: {
        language: "yaml",
        filename: ".spectral.yaml",
        code: `extends: ["spectral:oas"]
rules:
  operation-operationId: error
  operation-description: warn
  errors-use-problem-json:
    description: 4xx/5xx responses must use application/problem+json
    given: "$.paths.*.*.responses[?(@property >= '400')].content"
    severity: error
    then:
      field: application/problem+json
      function: truthy`,
      },
    },
  ],

  syntax: {
    body: "The skeleton every OpenAPI 3.1 document follows:",
    code: {
      language: "yaml",
      code: `openapi: 3.1.1                 # spec version (3.2.0 for the newest features)
info: { title: <name>, version: <document version> }
servers: [{ url: <base URL> }]
security: [{ <schemeName>: [<scopes>] }]
tags: [{ name: <tag> }]
paths:
  /<resource>/{<param>}:
    <method>:
      operationId: <uniqueName>
      parameters: [ ... ]                  # in: path | query | header | cookie
      requestBody: { content: { <media type>: { schema: ... } } }
      responses:
        "<status>": { description: ..., content: { <media type>: { schema: ... } } }
components:
  schemas: { ... }
  parameters: { ... }
  responses: { ... }
  securitySchemes: { ... }
webhooks: { ... }               # 3.1+`,
    },
  },

  examples: [
    {
      id: "walk-paths",
      title: "Listing operations from an OpenAPI document",
      level: "basic",
      language: "javascript",
      runnable: true,
      explanation: "An OpenAPI document is plain data. Walking `paths` and the HTTP method keys gives the operation list that documentation tools display. Non-method keys such as `parameters` and `summary` on a path item are skipped.",
      code: `const doc = {
  openapi: "3.1.1",
  info: { title: "Orders API", version: "1.4.0" },
  paths: {
    "/orders": {
      get: { operationId: "listOrders", responses: { "200": { description: "OK" } } },
      post: { operationId: "createOrder", responses: { "201": { description: "Created" }, "422": { description: "Invalid" } } },
    },
    "/orders/{orderId}": {
      parameters: [{ name: "orderId", in: "path", required: true }],
      get: { operationId: "getOrder", responses: { "200": { description: "OK" }, "404": { description: "Not found" } } },
    },
  },
};

const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
for (const [path, item] of Object.entries(doc.paths)) {
  for (const method of METHODS.filter((m) => m in item)) {
    const op = item[method];
    console.log(method.toUpperCase().padEnd(6), path, "->", op.operationId, Object.keys(op.responses).join(","));
  }
}`,
      expectedOutput: `GET    /orders -> listOrders 200
POST   /orders -> createOrder 201,422
GET    /orders/{orderId} -> getOrder 200,404`,
    },
    {
      id: "resolve-ref",
      title: "Resolving local $ref pointers",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      explanation: "A local `$ref` is a JSON Pointer into the same document. The resolver splits it on `/`, unescapes `~1` (slash) and `~0` (tilde), and walks the object. Real tools also handle remote files, cycles and sibling keywords.",
      code: `const doc = {
  components: {
    schemas: {
      Money: { type: "object", properties: { amount: { type: "integer" }, currency: { type: "string" } } },
      Order: { type: "object", properties: { id: { type: "string" }, total: { $ref: "#/components/schemas/Money" } } },
    },
  },
};

function resolvePointer(root, ref) {
  if (!ref.startsWith("#/")) throw new Error("only local refs supported");
  return ref
    .slice(2)
    .split("/")
    .map((s) => s.replaceAll("~1", "/").replaceAll("~0", "~"))
    .reduce((node, key) => {
      if (node == null || !(key in node)) throw new Error(\`cannot resolve \${ref}\`);
      return node[key];
    }, root);
}

function deref(root, node) {
  if (Array.isArray(node)) return node.map((n) => deref(root, n));
  if (node && typeof node === "object") {
    if (node.$ref) return deref(root, resolvePointer(root, node.$ref));
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, deref(root, v)]));
  }
  return node;
}

const order = deref(doc, { $ref: "#/components/schemas/Order" });
console.log(Object.keys(order.properties.total.properties));
try { resolvePointer(doc, "#/components/schemas/Missing"); } catch (e) { console.log(e.message); }`,
      expectedOutput: `[ 'amount', 'currency' ]
cannot resolve #/components/schemas/Missing`,
    },
    {
      id: "lint-rules",
      title: "A mini linter: enforcing an API style guide",
      level: "advanced",
      language: "javascript",
      runnable: true,
      explanation: "Linters like Spectral run rules (JSONPath + function) over the document. This version checks three common rules: every operation has an operationId, ids are unique, and every 4xx/5xx response uses `application/problem+json`.",
      code: `const doc = {
  paths: {
    "/orders": {
      get: { operationId: "listOrders", responses: { "200": {}, "400": { content: { "application/problem+json": {} } } } },
      post: { responses: { "201": {}, "422": { content: { "application/json": {} } } } },
    },
    "/orders/{id}": {
      get: { operationId: "listOrders", responses: { "200": {} } },
    },
  },
};

function lint(doc) {
  const issues = [];
  const seen = new Set();
  for (const [path, item] of Object.entries(doc.paths)) {
    for (const [method, op] of Object.entries(item)) {
      const where = \`\${method.toUpperCase()} \${path}\`;
      if (!op.operationId) issues.push(\`\${where}: missing operationId\`);
      else if (seen.has(op.operationId)) issues.push(\`\${where}: duplicate operationId \${op.operationId}\`);
      else seen.add(op.operationId);
      for (const [status, res] of Object.entries(op.responses)) {
        if (Number(status) >= 400 && !res.content?.["application/problem+json"]) {
          issues.push(\`\${where} \${status}: errors must use application/problem+json\`);
        }
      }
    }
  }
  return issues;
}

lint(doc).forEach((i) => console.log(i));`,
      expectedOutput: `POST /orders: missing operationId
POST /orders 422: errors must use application/problem+json
GET /orders/{id}: duplicate operationId listOrders`,
    },
    {
      id: "contract-check",
      title: "Real world: checking a response against the contract",
      level: "real-world",
      language: "javascript",
      runnable: true,
      explanation: "Contract tests send requests to the real server and validate each response against the schema for that status code. This minimal validator handles `type` (including 3.1 type arrays with `null`), `required` and `enum`, which already catches the most common drift: a renamed field or a new status value that was never documented.",
      code: `const OrderSchema = {
  type: "object",
  required: ["id", "status", "total"],
  properties: {
    id: { type: "string" },
    status: { type: "string", enum: ["pending", "paid", "shipped"] },
    total: { type: "integer" },
    note: { type: ["string", "null"] },
  },
};

function typeOf(v) {
  if (v === null) return "null";
  if (Number.isInteger(v)) return "integer";
  return typeof v;
}

function validate(schema, value, path = "$") {
  const errors = [];
  const types = [].concat(schema.type ?? []);
  const actual = typeOf(value);
  if (types.length && !types.includes(actual) && !(actual === "integer" && types.includes("number"))) {
    return [\`\${path}: expected \${types.join("|")}, got \${actual}\`];
  }
  if (schema.enum && !schema.enum.includes(value)) errors.push(\`\${path}: \${JSON.stringify(value)} not in enum\`);
  for (const key of schema.required ?? []) if (!(key in value)) errors.push(\`\${path}.\${key}: required\`);
  for (const [key, sub] of Object.entries(schema.properties ?? {})) {
    if (key in value) errors.push(...validate(sub, value[key], \`\${path}.\${key}\`));
  }
  return errors;
}

console.log(validate(OrderSchema, { id: "ord_1", status: "paid", total: 1250, note: null }));
console.log(validate(OrderSchema, { id: "ord_2", status: "refunded", totalCents: 990 }));`,
      expectedOutput: `[]
[ '$.total: required', '$.status: "refunded" not in enum' ]`,
    },
  ],

  internals: `**Parsing and bundling.** Tools first parse YAML/JSON, then *bundle* (pull external \`$ref\` files into one document) and *dereference* (replace refs with their targets). References use JSON Pointer (RFC 6901), so \`~1\` encodes \`/\`: a reference to the path \`/orders/{id}\` is \`#/paths/~1orders~1{id}\`. Cyclic schemas (a \`Category\` with \`children: Category[]\`) cannot be fully dereferenced, so generators keep them as named types.

**Schema dialect.** In 3.1, each Schema Object is JSON Schema 2020-12 plus a few OpenAPI vocabulary keywords (\`discriminator\`, \`xml\`, \`externalDocs\`). The document may set \`jsonSchemaDialect\` to change the default dialect. This is why generic validators like Ajv (with its 2020 build) can validate payloads against OpenAPI 3.1 schemas directly.

**Code-first generation in NestJS.** \`SwaggerModule.createDocument\` scans every controller through Nest's metadata reflection: route decorators give path and method, \`@Api*\` decorators add responses and tags, and DTO classes are turned into schemas from \`@ApiProperty\` metadata. Without the CLI plugin, TypeScript types are erased at runtime, so properties without decorators are invisible; the plugin adds the metadata at compile time by reading the TypeScript AST.

**Client generation.** Generators map each operation to a function named after \`operationId\`, schemas to types, and security schemes to auth configuration. Changing an \`operationId\` therefore renames a function in every generated SDK, which is why operationIds should be treated as part of the public contract.`,

  mistakes: [
    {
      title: "Documenting only the happy path",
      explanation: "If only `200` is documented, generated clients cannot type errors and consumers do not know which failures to handle. Document every expected status, especially 400/401/403/404/409/422/429, with a shared problem details response.",
      wrong: { language: "yaml", code: `responses:\n  "200": { description: OK }` },
      right: { language: "yaml", code: `responses:\n  "200": { $ref: "#/components/responses/Order" }\n  "404": { $ref: "#/components/responses/NotFound" }\n  "422": { $ref: "#/components/responses/ValidationFailed" }` },
    },
    {
      title: "Using 3.0 `nullable` in a 3.1 document",
      explanation: "OpenAPI 3.1 dropped `nullable`; most 3.1 tools ignore it, so `null` values fail validation. Use a JSON Schema type array.",
      wrong: { language: "yaml", code: `openapi: 3.1.1\n# ...\nnote: { type: string, nullable: true }` },
      right: { language: "yaml", code: `note: { type: [string, "null"] }` },
    },
    {
      title: "Copy-pasting schemas instead of using $ref",
      explanation: "Inline duplicates of `Order` in five operations drift apart and generate five different client types (`Order`, `Order1`, `InlineResponse200` ...). Define it once under `components.schemas` and reference it.",
    },
    {
      title: "Docs that are never verified",
      explanation: "A hand-written document without contract tests is a wish, not a contract. Run schema validation of real responses (or Schemathesis/Dredd) in CI, and a breaking-change diff on every pull request.",
    },
    {
      title: "Missing or unstable operationIds",
      explanation: "Without `operationId`, generators invent names like `ordersIdGet`; renaming one later breaks every SDK user. Pick clear, unique, stable ids such as `getOrder`.",
    },
  ],

  bestPractices: [
    "Keep the OpenAPI document in the same repository as the code and review changes to it in pull requests.",
    "Define schemas, parameters, error responses and security schemes once under `components` and reference them with `$ref`.",
    "Document every response status, all errors as `application/problem+json`, with realistic `examples`.",
    "Give every operation a stable, unique `operationId`, a summary, a description and tags.",
    "Lint with Spectral or Redocly against your API style guide and run a breaking-change diff in CI.",
    "Verify the implementation against the document with contract tests; generate clients instead of hand-writing them.",
    "Target OpenAPI 3.1 for JSON Schema compatibility; adopt 3.2 once your toolchain supports it.",
  ],

  interview: [
    {
      question: "What is the difference between Swagger and OpenAPI?",
      answer: "Swagger was the original specification created by Wordnik/SmartBear. In 2015 it was donated to the Linux Foundation's OpenAPI Initiative and renamed the OpenAPI Specification (Swagger 2.0 became the basis of OpenAPI 3.0). Today *OpenAPI* is the specification and *Swagger* refers to SmartBear's tools such as Swagger UI and Swagger Editor.",
      level: "beginner",
    },
    {
      question: "What changed between OpenAPI 3.0 and 3.1?",
      answer: "3.1 fully aligns schemas with JSON Schema 2020-12: `nullable` replaced by type arrays, `examples` arrays, numeric exclusive bounds, `const`, `if/then/else` and more. It also adds top-level `webhooks`, makes `paths` optional, allows `$ref` siblings like `description`, adds `license.identifier` (SPDX) and the `jsonSchemaDialect` field.",
      level: "intermediate",
    },
    {
      question: "Design-first or code-first: which would you choose?",
      answer: "Design-first when several teams or external partners depend on the API, since the contract can be reviewed and mocked before implementation and is language-neutral. Code-first for a single service owned by one team where velocity matters and annotations keep docs complete. Either way, CI must verify that document and implementation agree (contract tests, lint, breaking-change diff).",
      level: "intermediate",
    },
    {
      question: "How do you prevent the OpenAPI document from drifting from the implementation?",
      answer: "Make one side generated from the other (code-first generation, or server stubs/validators generated from the spec), validate real responses against the schemas in integration tests or with tools like Schemathesis, lint the document, diff it for breaking changes in every PR, and publish it from CI rather than by hand.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "list-operations",
      kind: "code",
      language: "javascript",
      title: "Build an operation index",
      difficulty: "easy",
      prompt: `Write \`listOperations(doc)\` that returns an array of strings \`"METHOD /path operationId"\` for every operation in \`doc.paths\`, in document order. Only keys that are HTTP methods (\`get\`, \`put\`, \`post\`, \`delete\`, \`options\`, \`head\`, \`patch\`, \`trace\`) are operations; ignore others such as \`parameters\` or \`summary\`. If \`operationId\` is missing use \`"(none)"\`.`,
      requirements: [
        "Method in upper case",
        "Skip non-method keys on path items",
        "Fallback text for missing operationId",
      ],
      hints: [
        "Iterate `Object.entries(doc.paths)`, then `Object.entries(pathItem)`.",
        "Keep a `Set` of method names and `continue` when the key is not in it.",
      ],
      starter: `function listOperations(doc) {
  return Object.keys(doc.paths);
}`,
      solution: `const METHODS = new Set(["get", "put", "post", "delete", "options", "head", "patch", "trace"]);

function listOperations(doc) {
  const out = [];
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    for (const [key, op] of Object.entries(item)) {
      if (!METHODS.has(key)) continue;
      out.push(\`\${key.toUpperCase()} \${path} \${op.operationId ?? "(none)"}\`);
    }
  }
  return out;
}`,
      tests: [
        { description: "lists operations", call: `listOperations({ paths: { "/a": { get: { operationId: "getA" }, post: { operationId: "createA" } } } })`, expected: ["GET /a getA", "POST /a createA"] },
        { description: "skips non-method keys", call: `listOperations({ paths: { "/a/{id}": { summary: "x", parameters: [], delete: { operationId: "deleteA" } } } })`, expected: ["DELETE /a/{id} deleteA"] },
        { description: "missing operationId", call: `listOperations({ paths: { "/h": { head: {} } } })`, expected: ["HEAD /h (none)"], hidden: true },
        { description: "no paths", call: `listOperations({ openapi: "3.1.1", webhooks: {} })`, expected: [], hidden: true },
      ],
      explanation: "Path items mix operations with shared fields (`summary`, `description`, `parameters`, `servers`). Filtering by the fixed set of method names is exactly what documentation renderers do. Handling a missing `paths` matters because 3.1 made it optional (a webhooks-only document is valid).",
    },
    {
      id: "deref",
      kind: "code",
      language: "javascript",
      title: "Resolve $ref pointers",
      difficulty: "hard",
      prompt: `Write \`deref(doc, node)\` that returns a copy of \`node\` where every object of the form \`{ "$ref": "#/..." }\` is replaced (recursively) by the resolved target in \`doc\`. Pointer segments must be unescaped: \`~1\` becomes \`/\` and \`~0\` becomes \`~\`. If a reference cannot be resolved, throw \`Error("unresolved " + ref)\`. You may assume there are no cycles.`,
      requirements: [
        "Works for nested objects and arrays",
        "Unescapes ~1 and ~0 in that order",
        "Throws for unresolved references",
      ],
      hints: [
        "Write a helper `resolve(ref)` that splits `ref.slice(2)` on `/` and walks `doc`.",
        "In `deref`, handle arrays, then objects with `$ref`, then plain objects via `Object.fromEntries`; return primitives unchanged.",
      ],
      starter: `function deref(doc, node) {
  return node;
}`,
      solution: `function deref(doc, node) {
  const resolve = (ref) => {
    let cur = doc;
    for (const raw of ref.slice(2).split("/")) {
      const key = raw.replaceAll("~1", "/").replaceAll("~0", "~");
      if (cur === null || typeof cur !== "object" || !(key in cur)) throw new Error("unresolved " + ref);
      cur = cur[key];
    }
    return cur;
  };
  if (Array.isArray(node)) return node.map((n) => deref(doc, n));
  if (node && typeof node === "object") {
    if (typeof node.$ref === "string") return deref(doc, resolve(node.$ref));
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, deref(doc, v)]));
  }
  return node;
}`,
      tests: [
        { description: "simple ref", call: `deref({ components: { schemas: { Id: { type: "string" } } } }, { $ref: "#/components/schemas/Id" })`, expected: { type: "string" } },
        { description: "nested refs inside arrays", call: `deref({ c: { A: { type: "integer" }, B: { items: [{ $ref: "#/c/A" }] } } }, { list: { $ref: "#/c/B" } })`, expected: { list: { items: [{ type: "integer" }] } } },
        { description: "escaped slash in path key", call: `deref({ paths: { "/orders": { get: { operationId: "listOrders" } } } }, { $ref: "#/paths/~1orders/get" })`, expected: { operationId: "listOrders" } },
        { description: "unresolved throws", call: `(() => { try { deref({}, { $ref: "#/nope" }); return "no error"; } catch (e) { return e.message; } })()`, expected: "unresolved #/nope", hidden: true },
      ],
      explanation: "`$ref` values are JSON Pointers. Splitting on `/` and unescaping `~1` before `~0` follows RFC 6901 (the reverse order would turn `~01` into `/` incorrectly). Recursing into the resolved target handles references that point to schemas which themselves contain references.",
    },
    {
      id: "write-spec",
      kind: "self-check",
      language: "yaml",
      title: "Write an OpenAPI 3.1 document for a books API",
      difficulty: "medium",
      prompt: "Write an OpenAPI 3.1 document for `GET /books` (cursor pagination with `limit` and `cursor`), `POST /books` and `GET /books/{bookId}`. Requests need a bearer JWT except `GET /books`, which is public. Use components for the Book schema, the bookId parameter, and a shared problem details error response.",
      requirements: [
        "Valid 3.1 structure with info, servers, paths and components",
        "Security scheme declared and applied correctly",
        "All errors documented with application/problem+json",
      ],
      hints: [
        "Declare `bearerAuth` under components.securitySchemes and apply it globally; override with `security: []` on the public operation.",
        "Use `type: [string, \"null\"]` for nullable fields and `$ref` for every reused piece.",
      ],
      starter: `openapi: 3.1.1
info:
  title: Books API
  version: 1.0.0
paths: {}`,
      solution: `openapi: 3.1.1
info: { title: Books API, version: 1.0.0 }
servers: [{ url: https://api.example.com/v1 }]
security: [{ bearerAuth: [] }]
paths:
  /books:
    get:
      operationId: listBooks
      security: []
      parameters:
        - { name: limit, in: query, schema: { type: integer, minimum: 1, maximum: 100, default: 20 } }
        - { name: cursor, in: query, schema: { type: string } }
      responses:
        "200":
          description: A page of books
          content:
            application/json:
              schema:
                type: object
                required: [data]
                properties:
                  data: { type: array, items: { $ref: "#/components/schemas/Book" } }
                  nextCursor: { type: [string, "null"] }
        "400": { $ref: "#/components/responses/Problem" }
    post:
      operationId: createBook
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/NewBook" }
      responses:
        "201":
          description: Created
          headers: { Location: { schema: { type: string } } }
          content: { application/json: { schema: { $ref: "#/components/schemas/Book" } } }
        "401": { $ref: "#/components/responses/Problem" }
        "422": { $ref: "#/components/responses/Problem" }
  /books/{bookId}:
    get:
      operationId: getBook
      parameters: [{ $ref: "#/components/parameters/BookId" }]
      responses:
        "200": { description: The book, content: { application/json: { schema: { $ref: "#/components/schemas/Book" } } } }
        "401": { $ref: "#/components/responses/Problem" }
        "404": { $ref: "#/components/responses/Problem" }
components:
  securitySchemes:
    bearerAuth: { type: http, scheme: bearer, bearerFormat: JWT }
  parameters:
    BookId: { name: bookId, in: path, required: true, schema: { type: string } }
  schemas:
    NewBook:
      type: object
      required: [title, author]
      properties:
        title: { type: string, minLength: 1 }
        author: { type: string }
        isbn: { type: [string, "null"] }
    Book:
      allOf:
        - $ref: "#/components/schemas/NewBook"
        - type: object
          required: [id]
          properties: { id: { type: string } }
    Problem:
      type: object
      properties:
        type: { type: string }
        title: { type: string }
        status: { type: integer }
        detail: { type: string }
  responses:
    Problem:
      description: Error
      content: { application/problem+json: { schema: { $ref: "#/components/schemas/Problem" } } }`,
      explanation: "Global `security` plus a per-operation `security: []` override expresses \"authenticated by default, one public endpoint\". Reusing `Book`, `BookId` and `Problem` through `$ref` keeps generated clients small and consistent, and `allOf` derives the response model from the input model.",
      checklist: [
        "`openapi: 3.1.x`, `info.title`, `info.version` and `servers` are present",
        "Every operation has a unique operationId",
        "`bearerAuth` is declared under components.securitySchemes and `GET /books` overrides it with `security: []`",
        "Book, the bookId parameter and the error response are defined once and referenced with $ref",
        "Error responses use `application/problem+json`; nullable fields use type arrays, not `nullable`",
        "`POST /books` documents 201 with a Location header",
      ],
    },
  ],

  quiz: [
    {
      id: "q-ref",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the reference to a reusable schema named Order: `$ref: \"#/components/______/Order\"`",
      accepted: ["schemas"],
      explanation: "Reusable models live under `components.schemas`; the `$ref` is a JSON Pointer into the document.",
    },
    {
      id: "q-nullable",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "In an `openapi: 3.1.1` document, responses with `\"note\": null` fail validation even though the schema says `{ type: string, nullable: true }`. Why?",
      options: ["3.1 requires `x-nullable`", "`nullable` was removed in 3.1; use `type: [string, \"null\"]`", "null is never allowed in JSON APIs", "The field must be listed in `required`"],
      answer: 1,
      explanation: "OpenAPI 3.1 uses JSON Schema 2020-12, which expresses nullability with a type array (or `oneOf` with `type: \"null\"`). `nullable` is a 3.0-only keyword.",
    },
    {
      id: "q-public-op",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "The document has a global `security: [{ bearerAuth: [] }]`. How do you make one operation public?",
      options: ["Delete `bearerAuth` from components", "Add `security: []` to that operation", "Add `public: true` to the operation", "Use `x-security: none`"],
      answer: 1,
      explanation: "Operation-level `security` overrides the global value; an empty array means no security requirement.",
    },
    {
      id: "q-drift",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which practices help keep an OpenAPI document and the implementation in sync?",
      options: ["Contract tests that validate real responses against the schemas", "Breaking-change diff in CI", "Editing the published docs page by hand after each release", "Generating the document from code annotations", "Generating clients from the document"],
      answers: [0, 1, 3, 4],
      optionNotes: [null, null, "Manual editing is exactly how drift happens.", null, "Generated clients fail fast when the contract and server disagree."],
      explanation: "Drift is prevented by automation: one side generated from the other, plus tests and diffs that fail the build.",
    },
    {
      id: "q-swagger",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "OpenAPI 3.1 schemas are fully compatible with JSON Schema 2020-12.",
      answer: true,
      explanation: "That alignment is the headline change of 3.1: a schema object is a JSON Schema 2020-12 schema plus a few OpenAPI-specific keywords.",
    },
  ],

  recap: [
    "OpenAPI is the standard machine-readable description of HTTP APIs; 3.1 aligns with JSON Schema 2020-12 and 3.2 (2025) adds newer features.",
    "Structure: `openapi`, `info`, `servers`, `paths` → operations → parameters/requestBody/responses, `components`, `security`, `webhooks`.",
    "Reuse via `$ref` JSON Pointers into `components`; use type arrays instead of `nullable` in 3.1.",
    "Design-first gives reviewable, mockable contracts; code-first (e.g. `@nestjs/swagger`) never forgets an endpoint.",
    "Lint (Spectral), diff, generate clients, mock and contract-test so documentation cannot drift.",
  ],

  flashcards: [
    { id: "fc-oas", kind: "definition", front: "What does an OpenAPI operation consist of?", back: "A method under a path with `operationId`, `parameters`, optional `requestBody`, and `responses` keyed by status code (plus tags, security, summary)." },
    { id: "fc-31", kind: "concept", front: "Headline change in OpenAPI 3.1?", back: "Full alignment with JSON Schema 2020-12 (type arrays instead of `nullable`, `examples`, `const` ...), plus top-level `webhooks`." },
    { id: "fc-pointer", kind: "syntax", front: "JSON Pointer for the path `/orders/{id}`?", back: "`#/paths/~1orders~1{id}` (`/` is escaped as `~1`)." },
    { id: "fc-spectral", kind: "concept", front: "What is Spectral used for?", back: "Linting OpenAPI documents against rulesets that encode an API style guide." },
    { id: "fc-nest", kind: "syntax", front: "Expose Swagger UI in NestJS?", back: "`SwaggerModule.setup(\"docs\", app, SwaggerModule.createDocument(app, new DocumentBuilder().build()))`" },
  ],

  references: [
    { label: "OpenAPI Specification (latest)", url: "https://spec.openapis.org/oas/latest.html" },
    { label: "OpenAPI Specification v3.1.1", url: "https://spec.openapis.org/oas/v3.1.1.html" },
    { label: "Learn OpenAPI (OpenAPI Initiative)", url: "https://learn.openapis.org/" },
    { label: "NestJS: OpenAPI (Swagger)", url: "https://docs.nestjs.com/openapi/introduction" },
    { label: "Spectral documentation", url: "https://docs.stoplight.io/docs/spectral/674b27b261c3c-overview" },
    { label: "JSON Schema 2020-12", url: "https://json-schema.org/draft/2020-12" },
  ],
};

export default openapiDocumentation;
