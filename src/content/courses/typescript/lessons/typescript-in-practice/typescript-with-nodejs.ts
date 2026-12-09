import type { Lesson } from "@/types/content";

const typescriptWithNodejs: Lesson = {
  slug: "typescript-with-nodejs",
  title: "TypeScript with Node.js 24: Typed Services, Express 5 Handlers and Runtime Validation",
  level: "advanced",
  minutes: 45,
  summary: "Structure a type-safe Node.js 24 service: ESM with NodeNext, native type stripping, typed configuration, Express 5 request types, error handling and schema validation at the boundaries.",
  objectives: [
    "Set up a Node.js 24 TypeScript service with ESM, NodeNext and native type stripping",
    "Load and validate environment configuration into a precise type",
    "Type Express 5 handlers with `Request<Params, ResBody, ReqBody, Query>` and handle errors as `unknown`",
    "Use a schema validator (Zod) so runtime validation and static types come from one source",
  ],
  keyConcepts: ["@types/node", "ESM + NodeNext", "Type stripping", "Typed config", "Express Request generics", "Async error handling", "Zod schemas and z.infer", "Typed EventEmitter", "Result types"],

  what: `On the backend, TypeScript code runs on Node.js, which executes JavaScript. Types for Node's own APIs (\`fs\`, \`http\`, \`process\`, \`events\`) come from the **\`@types/node\`** package, whose major version should match your Node.js major version. Frameworks such as Express ship or depend on their own declarations (\`@types/express\` v5 for Express 5).

Node.js 24 can **run \`.ts\` files directly** by stripping types, so a modern service can use TypeScript in development without a build step, and use \`tsc\` for type checking and for producing optimised output. The key backend discipline is the **boundary rule**: every value entering the service (HTTP bodies, query strings, environment variables, message-queue payloads, database rows from untyped drivers) is \`unknown\` until validated, and validation libraries like **Zod** derive the static type from the runtime schema so the two cannot drift apart.`,

  why: `Backend bugs are expensive: a missing field in a request body can write corrupt data, a misread environment variable can point production at the wrong database, and an unhandled rejected promise can crash the process. Many of these are type errors in disguise.

TypeScript on Node.js lets you:

- Fail **at startup** when configuration is wrong, instead of on the first request that needs it.
- Make the contract of each endpoint explicit (params, query, body, response), shared with frontend clients.
- Treat errors as \`unknown\` and map them to correct HTTP status codes consistently.
- Refactor domain logic confidently, because handlers, services and repositories agree on types.`,

  how: `A typical request flows through layers, each with a typing responsibility:

1. **Startup**: \`process.env\` (\`Record<string, string | undefined>\`) is parsed once into a typed \`Config\`; invalid config exits the process with a clear message.
2. **Routing**: Express's \`Request\` is generic, \`Request<Params, ResBody, ReqBody, ReqQuery>\`. These generics are **assertions about shape**, not checks: Express parses JSON into \`req.body\` without knowing your types.
3. **Validation**: a schema (\`z.object({...})\`) checks \`req.body\` at runtime; \`schema.parse\` returns a value typed by \`z.infer<typeof schema>\`, so after this line the type is *earned*, not assumed.
4. **Domain/service layer**: plain typed functions, often returning a discriminated \`Result\` type for expected failures.
5. **Error middleware**: in Express 5, rejected promises from async handlers are forwarded to error middleware automatically; the handler receives \`err: unknown\` and maps it to a status code.

With native type stripping, Node.js removes the type syntax when loading each file (no type checking). \`tsc --noEmit\` in CI and the editor provide the checking.`,

  subtopics: [
    {
      title: "Project setup for Node.js 24",
      body: `A modern service uses ESM (\`"type": "module"\`), \`module\`/\`moduleResolution: NodeNext\` so TypeScript enforces Node's import rules, and options that keep files compatible with type stripping:

\`\`\`json
{
  "compilerOptions": {
    "target": "ES2024",
    "module": "NodeNext",
    "strict": true,
    "verbatimModuleSyntax": true,
    "erasableSyntaxOnly": true,
    "rewriteRelativeImportExtensions": true,
    "outDir": "dist",
    "types": ["node"]
  },
  "include": ["src"]
}
\`\`\`

Run in development with \`node --watch --env-file=.env src/server.ts\`, check types with \`tsc --noEmit\`, and build with \`tsc\` for production. \`rewriteRelativeImportExtensions\` lets you write \`import { db } from "./db.ts"\` (what Node needs when running sources) and have tsc emit \`./db.js\`. Install \`@types/node@24\` to match the runtime.`,
    },
    {
      title: "Typing configuration from the environment",
      body: `\`process.env.PORT\` is \`string | undefined\`: honest, but inconvenient everywhere. Parse it **once** at startup into a typed, frozen object:

\`\`\`ts
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url(),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type Env = z.infer<typeof EnvSchema>;
export const env: Env = Object.freeze(EnvSchema.parse(process.env)); // throws on bad config
\`\`\`

You may also see \`declare global { namespace NodeJS { interface ProcessEnv { PORT?: string } } }\`. That augmentation only adds autocompletion; it validates nothing, so it does not replace parsing.`,
    },
    {
      title: "Typed Express 5 handlers",
      body: `\`Request\` and \`RequestHandler\` take generics in this order: **route params, response body, request body, query**. \`Response<ResBody>\` types \`res.json()\`.

\`\`\`ts
import type { Request, Response, NextFunction } from "express";

type Params = { id: string };                 // route params are always strings
type Query = { include?: string };
type OrderDto = { id: string; total: number };

app.get("/orders/:id", async (req: Request<Params, OrderDto, never, Query>, res: Response<OrderDto>) => {
  const order = await orders.find(req.params.id);
  if (!order) return res.status(404).end();
  res.json({ id: order.id, total: order.total }); // checked against OrderDto
});
\`\`\`

Remember that these generics describe what you *expect*; \`req.body\` and \`req.query\` still need runtime validation. In **Express 5**, an async handler that throws or rejects is passed to error middleware automatically (in Express 4 you needed a wrapper or \`express-async-errors\`).`,
    },
    {
      title: "Errors as unknown and HTTP error mapping",
      body: `Every \`catch\` and every error middleware receives \`unknown\`. Define your own error hierarchy for *expected* failures, and map everything else to 500:

\`\`\`ts
export class HttpError extends Error {
  constructor(readonly status: number, message: string, readonly details?: unknown) {
    super(message);
    this.name = "HttpError";
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, details: err.details });
  if (err instanceof z.ZodError) return res.status(400).json({ error: "Validation failed", details: err.issues });
  logger.error({ err }, "unhandled error");
  res.status(500).json({ error: "Internal Server Error" }); // never leak internals
}
\`\`\`

Note that \`readonly status\` in the constructor is a parameter property, which is not erasable syntax; under \`erasableSyntaxOnly\` declare the fields and assign them explicitly instead.`,
    },
    {
      title: "Runtime validation with Zod: one source of truth",
      body: `Writing an interface *and* a validator means two descriptions that can drift. Schema libraries (Zod, Valibot, ArkType, TypeBox) invert this: you write the runtime schema, and derive the static type.

\`\`\`ts
const CreateOrder = z.object({
  customerId: z.uuid(),
  items: z.array(z.object({ sku: z.string().min(1), qty: z.number().int().positive() })).min(1),
  note: z.string().max(500).optional(),
});
type CreateOrder = z.infer<typeof CreateOrder>;

app.post("/orders", async (req, res) => {
  const input = CreateOrder.parse(req.body); // throws ZodError -> 400 via error middleware
  const order = await orderService.create(input); // input: CreateOrder
  res.status(201).json(order);
});
\`\`\`

\`parse\` throws; \`safeParse\` returns \`{ success: true, data } | { success: false, error }\`, a discriminated union you narrow with \`if (result.success)\`. (Examples use Zod 4 syntax such as \`z.uuid()\`; Zod 3 wrote \`z.string().uuid()\`.)`,
    },
    {
      title: "Typed events and streams",
      body: `Recent versions of \`@types/node\` make \`EventEmitter\` generic over an event map, so \`emit\` and \`on\` check event names and argument tuples:

\`\`\`ts
import { EventEmitter } from "node:events";

type OrderEvents = {
  created: [order: { id: string; total: number }];
  failed: [orderId: string, reason: Error];
};

const bus = new EventEmitter<OrderEvents>();
bus.on("created", (order) => console.log(order.total)); // order is typed
bus.emit("failed", "o-1", new Error("card declined"));
bus.emit("created", { id: 1 }); // error: id must be a string, total is missing
\`\`\`

Async iterators and streams are typed too: \`for await (const line of readline.createInterface({ input }))\` yields \`string\`, and \`Readable.from(items)\` preserves the element type through \`pipeline\` stages.`,
    },
  ],

  syntax: {
    body: "The shapes you will write most often in a typed Node.js service.",
    code: {
      language: "typescript",
      code: `// Express handler generics: Params, ResBody, ReqBody, Query
import type { Request, Response, NextFunction, RequestHandler } from "express";
type GetUser = RequestHandler<{ id: string }, UserDto | { error: string }, never, { expand?: string }>;

// Schema-first types
const UserInput = z.object({ email: z.email(), name: z.string().min(1) });
type UserInput = z.infer<typeof UserInput>;
const result = UserInput.safeParse(req.body); // { success: true; data } | { success: false; error }

// Error middleware: four parameters, err is unknown
function onError(err: unknown, req: Request, res: Response, next: NextFunction) {}

// Typed event emitter
const events = new EventEmitter<{ ready: []; data: [chunk: Buffer] }>();`,
    },
  },

  examples: [
    {
      id: "env-loader",
      title: "A typed environment loader without dependencies",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `type Env = {
  nodeEnv: "development" | "test" | "production";
  port: number;
  databaseUrl: string;
};

function loadEnv(raw: Record<string, string | undefined>): Env {
  const errors: string[] = [];

  const nodeEnv = raw.NODE_ENV ?? "development";
  if (nodeEnv !== "development" && nodeEnv !== "test" && nodeEnv !== "production") {
    errors.push("NODE_ENV must be development, test or production");
  }

  const port = Number(raw.PORT ?? "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) errors.push("PORT must be 1-65535");

  const databaseUrl = raw.DATABASE_URL ?? "";
  if (!databaseUrl.startsWith("postgres://")) errors.push("DATABASE_URL must be a postgres:// URL");

  if (errors.length > 0) throw new Error("Invalid environment:\\n- " + errors.join("\\n- "));
  return Object.freeze({ nodeEnv: nodeEnv as Env["nodeEnv"], port, databaseUrl });
}

console.log(loadEnv({ PORT: "8080", DATABASE_URL: "postgres://localhost/shop" }));

try {
  loadEnv({ NODE_ENV: "prod", PORT: "99999" });
} catch (err) {
  console.log(err instanceof Error ? err.message : String(err));
}`,
      expectedOutput: `{ nodeEnv: 'development', port: 8080, databaseUrl: 'postgres://localhost/shop' }
Invalid environment:
- NODE_ENV must be development, test or production
- PORT must be 1-65535
- DATABASE_URL must be a postgres:// URL`,
      explanation: "In a service you would call `loadEnv(process.env)` once at startup and import the frozen result everywhere. Collecting all errors (instead of throwing on the first) makes misconfigured deployments much faster to fix. The single `as Env[\"nodeEnv\"]` is justified because the preceding check proves it; Zod's `z.enum` would infer this without a cast.",
    },
    {
      id: "mini-schema",
      title: "How schema libraries derive types from runtime validators",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `// A tiny Zod-like core: each schema is a parser that returns typed data or throws.
type Schema<T> = { parse(input: unknown, path?: string): T };
type Infer<S> = S extends Schema<infer T> ? T : never;

const str = (): Schema<string> => ({
  parse(input, path = "value") {
    if (typeof input !== "string") throw new Error(path + ": expected string");
    return input;
  },
});

const num = (): Schema<number> => ({
  parse(input, path = "value") {
    if (typeof input !== "number" || Number.isNaN(input)) throw new Error(path + ": expected number");
    return input;
  },
});

function object<Shape extends Record<string, Schema<unknown>>>(shape: Shape): Schema<{ [K in keyof Shape]: Infer<Shape[K]> }> {
  return {
    parse(input, path = "value") {
      if (typeof input !== "object" || input === null) throw new Error(path + ": expected object");
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(shape)) {
        out[key] = shape[key]!.parse((input as Record<string, unknown>)[key], path + "." + key);
      }
      return out as { [K in keyof Shape]: Infer<Shape[K]> };
    },
  };
}

const CreateUser = object({ email: str(), age: num() });
type CreateUser = Infer<typeof CreateUser>; // { email: string; age: number }

const body: unknown = JSON.parse('{"email":"ada@example.com","age":36,"isAdmin":true}');
const input: CreateUser = CreateUser.parse(body);
console.log(input); // unknown keys are stripped, like Zod's default

try {
  CreateUser.parse({ email: "x@y.z", age: "36" });
} catch (err) {
  console.log((err as Error).message);
}`,
      expectedOutput: `{ email: 'ada@example.com', age: 36 }
value.age: expected number`,
      explanation: "The schema is a runtime value, and its *type* carries the parsed type. `Infer` extracts it with a conditional type, and `object` maps each property schema to its inferred type. That is exactly how `z.infer<typeof schema>` works, which is why schema-first validation keeps runtime checks and static types in sync. Unknown keys (`isAdmin`) are dropped, preventing mass-assignment bugs.",
    },
    {
      id: "typed-emitter",
      title: "A type-safe event emitter",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `type EventMap = Record<string, unknown[]>;

class TypedEmitter<E extends EventMap> {
  private listeners: { [K in keyof E]?: Array<(...args: E[K]) => void> } = {};

  on<K extends keyof E>(event: K, listener: (...args: E[K]) => void): () => void {
    (this.listeners[event] ??= []).push(listener);
    return () => {
      this.listeners[event] = this.listeners[event]?.filter((l) => l !== listener);
    };
  }

  emit<K extends keyof E>(event: K, ...args: E[K]): number {
    const list = this.listeners[event] ?? [];
    for (const listener of list) listener(...args);
    return list.length;
  }
}

type OrderEvents = {
  created: [order: { id: string; total: number }];
  shipped: [orderId: string, carrier: "dhl" | "ups"];
};

const bus = new TypedEmitter<OrderEvents>();
const off = bus.on("created", (order) => console.log("created", order.id, order.total));
bus.on("shipped", (id, carrier) => console.log("shipped", id, "via", carrier));

bus.emit("created", { id: "o-1", total: 99 });
bus.emit("shipped", "o-1", "dhl");
off();
console.log("listeners notified:", bus.emit("created", { id: "o-2", total: 5 }));
// bus.emit("shipped", "o-1", "fedex"); // error: '"fedex"' is not assignable to '"dhl" | "ups"'`,
      expectedOutput: `created o-1 99
shipped o-1 via dhl
listeners notified: 0`,
      explanation: "The event map ties each event name to a tuple of argument types, so `emit` and `on` check both the name and the arguments, and listener parameters are inferred. This is the same idea `@types/node` uses for `EventEmitter<T>`. The `on` method returns an unsubscribe function, a common pattern that avoids memory leaks in long-running services.",
    },
    {
      id: "express-route",
      title: "Real-world: a validated Express 5 route with typed errors",
      level: "real-world",
      language: "typescript",
      filename: "src/routes/orders.ts",
      code: `import express, { type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import { orderService } from "../services/order-service.ts";
import { HttpError } from "../http-error.ts";

const router = express.Router();

const OrderParams = z.object({ id: z.uuid() });
const CreateOrderBody = z.object({
  customerId: z.uuid(),
  items: z.array(z.object({ sku: z.string().min(1), qty: z.number().int().positive() })).min(1),
});
type CreateOrderBody = z.infer<typeof CreateOrderBody>;

type OrderDto = { id: string; status: "pending" | "paid"; total: number };

router.get("/:id", async (req: Request<{ id: string }>, res: Response<OrderDto>) => {
  const { id } = OrderParams.parse(req.params);   // ZodError -> 400
  const order = await orderService.findById(id);
  if (!order) throw new HttpError(404, "Order not found"); // Express 5 forwards async throws
  res.json(order);
});

router.post("/", async (req: Request<{}, OrderDto, unknown>, res: Response<OrderDto>) => {
  const body: CreateOrderBody = CreateOrderBody.parse(req.body);
  const order = await orderService.create(body);
  res.status(201).json(order);
});

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: "Validation failed", issues: err.issues });
  } else if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
  } else {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

export default router;`,
      explanation: "The request body is typed `unknown` in the route signature on purpose: nothing about it is known until the schema parses it. Params, body and response each have a single source of truth. Because Express 5 forwards rejected promises to the error middleware, handlers can simply `throw`, and the middleware maps `unknown` errors to status codes in one place. Imports use `.ts` extensions with `rewriteRelativeImportExtensions`, so the same files run under Node's type stripping and compile with tsc.",
    },
  ],

  visualization: {
    id: "node-middleware-pipeline",
    caption: "Follow a request through the middleware pipeline. Types are asserted at the router (generics on Request), earned at the validation step (schema.parse), and errors of type `unknown` flow to the error middleware at the end.",
  },

  internals: `### What happens when Node.js runs a .ts file

Node.js 24 loads \`.ts\`, \`.mts\` and \`.cts\` files through its module loader, which passes the source to **Amaro** (SWC compiled to WebAssembly) in *strip-only* mode. Type annotations are replaced with whitespace so line and column numbers are preserved without source maps. Constructs that need code generation (\`enum\`, runtime \`namespace\`, parameter properties) throw \`ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX\` unless \`--experimental-transform-types\` is used. \`tsconfig.json\` is **not read** by Node, and files inside \`node_modules\` are never stripped, so published packages must still ship JavaScript.

### Where Express's types come from

\`@types/express\` declares \`Request\` as an interface extending \`http.IncomingMessage\`, with generics for params, response body, request body and query, and a \`Locals\` generic for \`res.locals\`. Route-string parsing is typed too: \`app.get("/users/:id", (req) => req.params.id)\` infers \`{ id: string }\` through template literal types (\`RouteParameters<"/users/:id">\`). None of this exists at runtime: Express parses bodies with \`express.json()\` and fills \`req.body\` with whatever the client sent.

### Why schema inference works

A Zod schema object has a phantom output type (Zod 4 stores it under an internal \`_output\` property type). \`z.infer<T>\` is a conditional/indexed-access type that reads it. Each combinator (\`z.object\`, \`z.array\`, \`.optional()\`) is a generic function whose return type is computed from its arguments with mapped and conditional types, the same techniques covered in the type-level programming module.`,

  mistakes: [
    {
      title: "Treating Request generics as validation",
      explanation: "`Request<{}, {}, CreateUserDto>` makes `req.body` *typed* as `CreateUserDto` without checking it. Clients can send anything.",
      wrong: { language: "typescript", code: `app.post("/users", (req: Request<{}, {}, CreateUserDto>, res) => {\n  users.insert(req.body); // unvalidated, extra fields included\n});` },
      right: { language: "typescript", code: `app.post("/users", (req: Request<{}, {}, unknown>, res) => {\n  const dto = CreateUserDto.parse(req.body); // validated and stripped\n  users.insert(dto);\n});` },
    },
    {
      title: "Reading process.env throughout the codebase",
      explanation: "Scattered `process.env.X!` reads defer configuration errors until the code path runs (maybe at 3 a.m.) and hide which variables the service needs. Parse once at startup into a typed config module.",
      wrong: { language: "typescript", code: `const pool = new Pool({ connectionString: process.env.DATABASE_URL! });` },
      right: { language: "typescript", code: `import { env } from "./config.ts"; // validated at startup\nconst pool = new Pool({ connectionString: env.DATABASE_URL });` },
    },
    {
      title: "Mismatched @types/node version",
      explanation: "`@types/node@18` on a Node.js 24 runtime hides newer APIs (or `@types/node@24` on Node 20 shows APIs that do not exist). Keep the major version aligned with the runtime used in production.",
    },
    {
      title: "Leaking internal errors to clients",
      explanation: "Sending `err.message` or stack traces for unknown errors exposes internals (SQL, file paths). Map known error classes explicitly and return a generic 500 for everything else, logging the details server-side.",
      wrong: { language: "typescript", code: `app.use((err: any, req, res, next) => res.status(500).json({ error: err.message, stack: err.stack }));` },
      right: { language: "typescript", code: `app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {\n  logger.error({ err });\n  res.status(500).json({ error: "Internal Server Error" });\n});` },
    },
  ],

  bestPractices: [
    "Use ESM with `module: NodeNext`, `verbatimModuleSyntax` and `erasableSyntaxOnly` so code runs under Node's type stripping and compiles with tsc.",
    "Pin `@types/node` to your Node.js major version and run `tsc --noEmit` in CI.",
    "Parse configuration once at startup into a frozen, typed object; exit with all errors listed if it is invalid.",
    "Type request bodies as `unknown` and validate them with a schema; derive DTO types with `z.infer`.",
    "Centralise error handling: custom error classes for expected failures, one middleware mapping `unknown` errors to responses.",
    "Share request/response types (or schemas) with frontend clients from a common package to keep contracts in sync.",
  ],

  interview: [
    {
      question: "How do you ensure request bodies match their TypeScript types in an Express app?",
      answer: "TypeScript cannot check them because they arrive at runtime. Type the body as `unknown`, validate with a schema library such as Zod (`schema.parse(req.body)`), and derive the static type from the schema with `z.infer`. Errors from parsing are mapped to 400 responses in error middleware. Request generics alone only assert a type.",
      level: "intermediate",
    },
    {
      question: "Can Node.js run TypeScript directly? What are the limitations?",
      answer: "Yes. Node.js 22.18+/23.6+ strips types by default, and Node 24 LTS includes it. It does not type-check, ignores tsconfig.json, supports only erasable syntax (no enums, runtime namespaces or parameter properties without `--experimental-transform-types`), requires explicit file extensions and `import type` for type-only imports, and does not process files in node_modules.",
      level: "intermediate",
    },
    {
      question: "How does error handling differ between Express 4 and Express 5 for async handlers?",
      answer: "In Express 4 a rejected promise from an async handler was not caught by the router, causing unhandled rejections unless you wrapped handlers or used express-async-errors. Express 5 forwards rejected promises and thrown errors to the error-handling middleware automatically. In TypeScript, that middleware's `err` parameter should be `unknown` and narrowed.",
      level: "advanced",
    },
    {
      question: "Why derive types from schemas instead of writing interfaces and validators separately?",
      answer: "Two separate descriptions drift: someone adds a field to the interface but not to the validator, and invalid data is typed as valid. With schema-first libraries, the runtime schema is the single source of truth and the static type is computed from it, so they cannot disagree.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "validate-order-body",
      title: "Validate a request body into a typed DTO",
      difficulty: "medium",
      language: "typescript",
      prompt: `Write \`parseCreateOrder(body: unknown): Result\` where

\`\`\`ts
type CreateOrder = { customerId: string; items: { sku: string; qty: number }[]; note?: string };
type Result = { ok: true; value: CreateOrder } | { ok: false; errors: string[] };
\`\`\`

Rules (collect **all** errors, using these exact messages):
- body must be a non-null object, otherwise return only \`"body must be an object"\`.
- \`customerId\` must be a non-empty string → \`"customerId is required"\`.
- \`items\` must be a non-empty array → \`"items must be a non-empty array"\`.
- each item needs a non-empty string \`sku\` and an integer \`qty\` ≥ 1 → \`"items[i] is invalid"\` (with the index).
- \`note\`, if present, must be a string of at most 200 characters → \`"note is invalid"\`.

On success, return a **new** object containing only the known fields (drop unknown keys; omit \`note\` if absent).`,
      requirements: ["Return a discriminated Result", "Collect every error message in order of the rules", "Strip unknown properties"],
      input: `parseCreateOrder({ customerId: "c1", items: [{ sku: "A", qty: 2 }], admin: true })`,
      expectedOutput: "{ ok: true, value: { customerId: 'c1', items: [ { sku: 'A', qty: 2 } ] } }",
      starter: `type CreateOrder = { customerId: string; items: { sku: string; qty: number }[]; note?: string };
type Result = { ok: true; value: CreateOrder } | { ok: false; errors: string[] };

function parseCreateOrder(body: unknown): Result {
  return { ok: false, errors: [] };
}
`,
      hints: [
        "Narrow `body` with `typeof body === \"object\" && body !== null` then treat it as `Record<string, unknown>`.",
        "Push messages into an `errors` array; return `{ ok: false, errors }` if it is non-empty at the end.",
        "Build the result item by item: `items.map((i) => ({ sku: i.sku, qty: i.qty }))`, and add `note` only when it is defined.",
      ],
      tests: [
        { description: "valid body, unknown keys stripped", call: `parseCreateOrder({ customerId: "c1", items: [{ sku: "A", qty: 2, price: 0 }], admin: true })`, expected: { ok: true, value: { customerId: "c1", items: [{ sku: "A", qty: 2 }] } } },
        { description: "not an object", call: `parseCreateOrder(null)`, expected: { ok: false, errors: ["body must be an object"] } },
        { description: "collects multiple errors", call: `parseCreateOrder({ customerId: "", items: [] })`, expected: { ok: false, errors: ["customerId is required", "items must be a non-empty array"] } },
        { description: "invalid item index", call: `parseCreateOrder({ customerId: "c1", items: [{ sku: "A", qty: 1 }, { sku: "B", qty: 1.5 }] })`, expected: { ok: false, errors: ["items[1] is invalid"] } },
        { description: "note kept when valid", call: `parseCreateOrder({ customerId: "c1", items: [{ sku: "A", qty: 1 }], note: "ring twice" })`, expected: { ok: true, value: { customerId: "c1", items: [{ sku: "A", qty: 1 }], note: "ring twice" } }, hidden: true },
        { description: "note too long", call: `parseCreateOrder({ customerId: "c1", items: [{ sku: "A", qty: 1 }], note: "x".repeat(201) }).errors`, expected: ["note is invalid"], hidden: true },
        { description: "items not an array", call: `parseCreateOrder({ customerId: "c1", items: "A" }).errors`, expected: ["items must be a non-empty array"], hidden: true },
      ],
      solution: `type CreateOrder = { customerId: string; items: { sku: string; qty: number }[]; note?: string };
type Result = { ok: true; value: CreateOrder } | { ok: false; errors: string[] };

function parseCreateOrder(body: unknown): Result {
  if (typeof body !== "object" || body === null) {
    return { ok: false, errors: ["body must be an object"] };
  }
  const b = body as Record<string, unknown>;
  const errors: string[] = [];

  const customerId = b.customerId;
  if (typeof customerId !== "string" || customerId.length === 0) errors.push("customerId is required");

  const items: { sku: string; qty: number }[] = [];
  if (!Array.isArray(b.items) || b.items.length === 0) {
    errors.push("items must be a non-empty array");
  } else {
    b.items.forEach((raw: unknown, i: number) => {
      const item = raw as { sku?: unknown; qty?: unknown } | null;
      if (
        typeof item === "object" && item !== null &&
        typeof item.sku === "string" && item.sku.length > 0 &&
        typeof item.qty === "number" && Number.isInteger(item.qty) && item.qty >= 1
      ) {
        items.push({ sku: item.sku, qty: item.qty });
      } else {
        errors.push("items[" + i + "] is invalid");
      }
    });
  }

  const note = b.note;
  if (note !== undefined && (typeof note !== "string" || note.length > 200)) errors.push("note is invalid");

  if (errors.length > 0) return { ok: false, errors };
  const value: CreateOrder = { customerId: customerId as string, items };
  if (typeof note === "string") value.note = note;
  return { ok: true, value };
}`,
      explanation: "This is what a schema library does for you: narrow `unknown` step by step, collect issues, and build a fresh object containing only known fields (protecting against mass assignment such as `admin: true`). The discriminated `Result` forces the caller to check `ok` before touching `value`, which maps naturally to a 400 response with `errors`.",
    },
    {
      kind: "code",
      id: "http-error-mapper",
      title: "Map unknown errors to HTTP responses",
      difficulty: "easy",
      language: "typescript",
      prompt: `Implement an error class \`HttpError\` (with a numeric \`status\` and a message) and \`toHttpResponse(err: unknown): { status: number; body: { error: string } }\`:

- \`HttpError\` → its status and message.
- An object with \`name === "ValidationError"\` (from any library) → 400 with its \`message\` (or \`"Validation failed"\` if it has none).
- Anything else → 500 with \`"Internal Server Error"\` (never leak the original message).`,
      requirements: ["Use `instanceof` for your own error class", "Use structural checks for foreign errors", "Never expose unknown error messages"],
      input: `toHttpResponse(new HttpError(404, "Order not found"))`,
      expectedOutput: "{ status: 404, body: { error: 'Order not found' } }",
      starter: `class HttpError extends Error {}

function toHttpResponse(err: unknown): { status: number; body: { error: string } } {
  return { status: 200, body: { error: "" } };
}
`,
      hints: [
        "Give `HttpError` a constructor `(status: number, message: string)` that calls `super(message)` and assigns `this.status = status` (declare the field explicitly).",
        "For foreign errors, check `typeof err === \"object\" && err !== null && (err as { name?: unknown }).name === \"ValidationError\"`.",
      ],
      tests: [
        { description: "HttpError", call: `toHttpResponse(new HttpError(404, "Order not found"))`, expected: { status: 404, body: { error: "Order not found" } } },
        { description: "foreign validation error", call: `toHttpResponse({ name: "ValidationError", message: "email is invalid" })`, expected: { status: 400, body: { error: "email is invalid" } } },
        { description: "unknown errors are hidden", call: `toHttpResponse(new Error("SELECT * FROM users failed"))`, expected: { status: 500, body: { error: "Internal Server Error" } } },
        { description: "thrown strings", call: `toHttpResponse("oops")`, expected: { status: 500, body: { error: "Internal Server Error" } }, hidden: true },
        { description: "validation error without message", call: `toHttpResponse({ name: "ValidationError" })`, expected: { status: 400, body: { error: "Validation failed" } }, hidden: true },
        { description: "HttpError is an Error", call: `new HttpError(409, "conflict") instanceof Error`, expected: true, hidden: true },
      ],
      solution: `class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

function toHttpResponse(err: unknown): { status: number; body: { error: string } } {
  if (err instanceof HttpError) {
    return { status: err.status, body: { error: err.message } };
  }
  if (typeof err === "object" && err !== null && (err as { name?: unknown }).name === "ValidationError") {
    const message = (err as { message?: unknown }).message;
    return { status: 400, body: { error: typeof message === "string" && message ? message : "Validation failed" } };
  }
  return { status: 500, body: { error: "Internal Server Error" } };
}`,
      explanation: "Own error classes can be recognised with `instanceof`; errors from other libraries (possibly from a different copy of a package) are safer to recognise structurally. Declaring `status` as a field (instead of a `readonly status` parameter property) keeps the class compatible with `erasableSyntaxOnly` and Node's type stripping.",
    },
    {
      kind: "self-check",
      id: "typed-express-service",
      title: "Type an Express 5 endpoint end to end",
      difficulty: "hard",
      language: "typescript",
      prompt: "Write an Express 5 router for `PATCH /users/:id` that updates a user's `name` and/or `email`. Use Zod for params and body, a typed service function `updateUser(id: string, patch: UserPatch): Promise<User | null>`, typed responses, and centralised error handling. The body must contain at least one of the two fields.",
      requirements: ["Zod schemas for params and body with inferred types", "Typed `Response<UserDto>`", "404 when the service returns null", "Errors handled by error middleware"],
      hints: ["`z.object({ name: z.string().min(1).optional(), email: z.email().optional() }).refine((b) => b.name !== undefined || b.email !== undefined, ...)`.", "Throw an `HttpError(404, ...)` and let Express 5 forward it."],
      checklist: [
        "Params are validated (`z.object({ id: z.uuid() })`) rather than trusting `req.params.id`",
        "The patch type is `z.infer<typeof UserPatch>`, not a separately written interface",
        "The body schema rejects an empty patch (refine or equivalent)",
        "The handler's response is typed as `Response<UserDto>` and does not include internal fields (e.g. password hash)",
        "No try/catch in the handler: thrown errors reach the error middleware, which maps ZodError to 400 and HttpError to its status",
      ],
      solution: `import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { updateUser } from "../services/users.ts";
import { HttpError } from "../http-error.ts";

const UserParams = z.object({ id: z.uuid() });
const UserPatch = z
  .object({ name: z.string().min(1).optional(), email: z.email().optional() })
  .refine((b) => b.name !== undefined || b.email !== undefined, { message: "Provide name or email" });
export type UserPatch = z.infer<typeof UserPatch>;

type UserDto = { id: string; name: string; email: string };

export const usersRouter = Router();

usersRouter.patch("/:id", async (req: Request<{ id: string }, UserDto, unknown>, res: Response<UserDto>) => {
  const { id } = UserParams.parse(req.params);
  const patch = UserPatch.parse(req.body);
  const user = await updateUser(id, patch);
  if (!user) throw new HttpError(404, "User not found");
  res.json({ id: user.id, name: user.name, email: user.email });
});`,
      explanation: "Every untrusted input (params and body) passes through a schema, and the service receives a type derived from that schema. The response is built explicitly from a DTO type, so internal fields cannot leak by accident. Express 5 forwards the thrown errors to the central error middleware shown in the lesson.",
    },
  ],

  quiz: [
    {
      id: "q-request-generics-order",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In `Request<A, B, C, D>` from `@types/express`, what are A, B, C and D?",
      options: ["Body, Query, Params, Response", "Params, Response body, Request body, Query", "Query, Params, Body, Locals", "Headers, Params, Body, Query"],
      answer: 1,
      explanation: "The order is route params, response body, request body, query (then locals). `Response<ResBody>` uses the same response body type.",
    },
    {
      id: "q-body-validation",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Declaring `req: Request<{}, {}, CreateUserDto>` makes Express reject requests whose body does not match `CreateUserDto`.",
      answer: false,
      explanation: "Generics are erased. Express parses whatever JSON arrives; validation must be done at runtime with a schema or hand-written checks.",
    },
    {
      id: "q-node-strip",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about running `node src/server.ts` on Node.js 24 are true? (Select all that apply)",
      options: ["Type errors are reported before execution", "Enums require `--experimental-transform-types`", "tsconfig.json paths aliases are applied", "Relative imports need explicit file extensions"],
      answers: [1, 3],
      explanation: "Node only strips erasable types: no type checking, no tsconfig reading (so no `paths`), non-erasable syntax needs a flag, and ESM import rules (extensions) still apply.",
    },
    {
      id: "q-safeparse",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Given a Zod schema `S = z.object({ n: z.number() })`, what does this log?",
      code: { language: "typescript", code: `const r = S.safeParse({ n: "1" });\nconsole.log(r.success ? r.data.n + 1 : "invalid");` },
      options: ["2", "11", "invalid", "It throws a ZodError"],
      answer: 2,
      explanation: "`safeParse` never throws; it returns a discriminated union. `\"1\"` is not a number, so `success` is false and the else branch runs.",
    },
    {
      id: "q-env-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A service crashed in production hours after deploy because `REDIS_URL` was missing and was first read inside a rarely used job. What design prevents this?",
      options: ["Use `process.env.REDIS_URL!` everywhere", "Parse and validate all environment variables at startup into a typed config and fail fast", "Add `REDIS_URL` to ProcessEnv via declaration merging", "Wrap the job in try/catch"],
      answer: 1,
      explanation: "Fail-fast configuration parsing makes a misconfigured deploy fail immediately. Declaration merging only changes types; a non-null assertion just hides the problem.",
    },
  ],

  recap: [
    "Node.js 24 runs erasable TypeScript directly; `tsc --noEmit` still provides the type checking.",
    "Use ESM + NodeNext, `verbatimModuleSyntax`, `erasableSyntaxOnly`, and match `@types/node` to the runtime.",
    "Parse environment variables once at startup into a frozen, typed config.",
    "`Request<Params, ResBody, ReqBody, Query>` describes shapes; schemas (Zod) validate them and supply the types.",
    "Express 5 forwards async errors to error middleware, where `err: unknown` is mapped to status codes.",
    "Typed event maps make emitters and listeners agree on event names and payloads.",
  ],

  flashcards: [
    { id: "fc-zod-infer", kind: "syntax", front: "Derive a type from a Zod schema", back: "`type User = z.infer<typeof UserSchema>`" },
    { id: "fc-req-generics", kind: "definition", front: "Express `Request` generic order", back: "`Request<Params, ResBody, ReqBody, ReqQuery, Locals>`" },
    { id: "fc-express5-async", kind: "concept", front: "Async handler throws in Express 5", back: "The rejection is forwarded to error-handling middleware automatically (Express 4 needed a wrapper)." },
    { id: "fc-processenv", kind: "mistake", front: "Augmenting `NodeJS.ProcessEnv` validates env vars?", back: "No. It only changes types. Parse `process.env` at startup with real checks." },
    { id: "fc-node-ts", kind: "interview", front: "Limits of Node.js native TypeScript", back: "No type checking, no tsconfig, erasable syntax only, explicit extensions, no stripping inside node_modules." },
  ],

  references: [
    { label: "Node.js: Modules: TypeScript", url: "https://nodejs.org/api/typescript.html" },
    { label: "Express 5 migration guide", url: "https://expressjs.com/en/guide/migrating-5.html" },
    { label: "Zod documentation", url: "https://zod.dev/" },
    { label: "TypeScript Handbook: Modules reference (NodeNext)", url: "https://www.typescriptlang.org/docs/handbook/modules/reference.html" },
  ],
};

export default typescriptWithNodejs;
