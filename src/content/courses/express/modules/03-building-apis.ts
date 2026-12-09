import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Validation with Zod                                              */
/* -------------------------------------------------------------------------- */

const validationWithZod: Lesson = {
  slug: "validation-with-zod",
  title: "Validating Input with Zod",
  level: "intermediate",
  minutes: 30,
  summary: "Validate and coerce request bodies, params and query strings at the edge of your app with Zod schemas and a reusable validation middleware.",
  objectives: [
    "Explain why every request input must be validated on the server",
    "Write Zod schemas for bodies, params and query strings, including coercion",
    "Build a reusable `validate` middleware that works with Express 5's read-only req.query",
    "Return clear 400/422 responses listing every validation issue",
  ],
  keyConcepts: ["Trust boundary", "Schema", "safeParse", "Coercion", "Unknown key stripping", "z.infer", "Validation middleware"],

  what: `**Input validation** checks that data arriving from a client has the shape, types and constraints your code expects *before* any business logic runs. A **schema library** such as **Zod** lets you declare that shape once:

\`\`\`ts
const CreateUser = z.object({ email: z.email(), age: z.number().int().min(13) });
\`\`\`

and then **parse** untrusted input with it. Parsing either returns **typed, cleaned data** or a list of **issues** describing exactly what is wrong. Zod 4 (current major) also infers TypeScript types from schemas, so the validator and the type never drift apart.`,

  why: `Everything in \`req\` is controlled by the client, including attackers. Without validation:

- A missing field causes \`TypeError: cannot read properties of undefined\` deep in a service, returned as a confusing 500.
- A string where a number was expected silently becomes \`NaN\` or concatenates (\`"5" + 1 === "51"\`).
- Extra fields such as \`{ "role": "admin" }\` get spread into a database insert (**mass assignment**).
- Objects where strings were expected enable NoSQL operator injection (\`{ "$ne": null }\`).

Client-side validation improves UX but provides **no security**: anyone can send requests with \`curl\`. The server is the trust boundary.`,

  how: `A Zod schema is an immutable object describing a type plus refinements. \`schema.safeParse(input)\`:

1. Walks the input alongside the schema. For \`z.object\`, it checks each declared key and, by default, **strips unknown keys** from the output.
2. Runs type checks (\`typeof\`, \`Array.isArray\`), then refinements (\`.min()\`, \`.regex()\`, custom \`.refine()\`), collecting **all** issues rather than stopping at the first.
3. Applies **coercion** (\`z.coerce.number()\` runs \`Number(input)\`) and **transforms** (\`.transform()\`, \`.default()\`).
4. Returns \`{ success: true, data }\` or \`{ success: false, error }\`, where \`error.issues\` is an array of \`{ code, path, message }\`.

In Express, a validation middleware parses \`req.body\`, \`req.params\` and \`req.query\` and stores the results. Because Express 5 makes \`req.query\` a read-only getter, store parsed values on a new property (or \`res.locals\`) instead of reassigning.`,

  subtopics: [
    {
      title: "Schemas for each part of the request",
      body: `Validate each input source with a schema that matches how it arrives:

- **Body** (JSON): real types, so use \`z.number()\`, \`z.boolean()\`, nested objects and arrays.
- **Params**: always strings. Use \`z.coerce.number().int().positive()\` for numeric IDs or \`z.uuid()\`.
- **Query**: strings, arrays of strings or missing. Use \`z.coerce\`, \`.default()\` and enums: \`z.enum(["asc", "desc"]).default("asc")\`.

Be careful with \`z.coerce.boolean()\`: it uses \`Boolean(value)\`, so the string \`"false"\` becomes \`true\`. Prefer \`z.enum(["true", "false"]).transform((v) => v === "true")\` or Zod 4's \`z.stringbool()\` for query flags.`,
      code: {
        language: "typescript",
        code: `import { z } from "zod";

export const ListOrdersQuery = z.object({
  status: z.enum(["pending", "paid", "shipped"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  includeItems: z.stringbool().default(false),
});

export const OrderParams = z.object({ id: z.coerce.number().int().positive() });

export const CreateOrderBody = z.object({
  customerId: z.uuid(),
  items: z.array(z.object({ sku: z.string().min(1), qty: z.number().int().min(1) })).min(1),
  note: z.string().max(500).optional(),
});

export type CreateOrder = z.infer<typeof CreateOrderBody>;`,
      },
    },
    {
      title: "A reusable validate middleware",
      body: `A factory takes schemas for each request part, parses them all, and either responds with every issue or stores the parsed data for the handler. Responding **400 Bad Request** is the conventional choice for malformed input; some APIs use **422 Unprocessable Content** for syntactically valid JSON that fails semantic rules. Pick one and use it consistently (see the REST course's *Status codes* lesson).`,
      code: {
        language: "typescript",
        code: `export const validate = (schemas: { body?: z.ZodType; params?: z.ZodType; query?: z.ZodType }) =>
  (req: Request, res: Response, next: NextFunction) => {
    const issues: { in: string; path: string; message: string }[] = [];
    const parsed: Record<string, unknown> = {};
    for (const part of ["params", "query", "body"] as const) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part]);
      if (result.success) parsed[part] = result.data;
      else for (const i of result.error.issues) issues.push({ in: part, path: i.path.join("."), message: i.message });
    }
    if (issues.length) return res.status(400).json({ error: "Validation failed", issues });
    res.locals.valid = parsed;   // req.query is read-only in Express 5
    next();
  };

router.post("/orders", validate({ body: CreateOrderBody }), createOrder);`,
      },
    },
    {
      title: "Strip, strict or passthrough",
      body: `By default \`z.object\` **strips** unknown keys from the output, which defends against mass assignment as long as you use \`result.data\` and not the original \`req.body\`. \`z.strictObject({...})\` (or \`.strict()\`) instead **rejects** unknown keys, useful for catching client typos in public APIs. \`z.looseObject\` keeps them. Never pass the raw body into an ORM \`create(req.body)\` call.`,
    },
    {
      title: "Validation vs authorization vs business rules",
      body: `Schemas answer "is this input well-formed?". They should not answer "is this user allowed to do this?" (authorization) or "does this SKU exist and is it in stock?" (business rules needing the database). Keep those in services, where they can return 403/404/409. Validation at the edge means services can assume well-typed input.`,
    },
  ],

  syntax: {
    body: "Define schemas with `z.*` builders, parse with `safeParse`, and use `z.infer` to get the static type.",
    code: {
      language: "typescript",
      code: `import { z } from "zod";

const User = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.email(),
  age: z.number().int().min(13).optional(),
  tags: z.array(z.string()).max(10).default([]),
});
type User = z.infer<typeof User>;

const result = User.safeParse(input);
if (!result.success) console.log(result.error.issues);
else save(result.data);   // typed, stripped of unknown keys`,
    },
  },

  examples: [
    {
      id: "hand-validator",
      title: "What a schema validator does (modelled in plain JS)",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A tiny Zod-like validator: collects ALL issues and strips unknown keys.
const str = (opts = {}) => (v, path, issues) => {
  if (typeof v !== "string") return issues.push({ path, message: "Expected string" });
  if (opts.min && v.length < opts.min) issues.push({ path, message: \`Min length \${opts.min}\` });
  return v;
};
const int = (opts = {}) => (v, path, issues) => {
  if (!Number.isInteger(v)) return issues.push({ path, message: "Expected integer" });
  if (opts.min !== undefined && v < opts.min) issues.push({ path, message: \`Must be >= \${opts.min}\` });
  return v;
};
const object = (shape) => (v, path = "", issues = []) => {
  if (typeof v !== "object" || v === null) { issues.push({ path, message: "Expected object" }); return; }
  const out = {};
  for (const [key, check] of Object.entries(shape)) out[key] = check(v[key], path ? path + "." + key : key, issues);
  return out;
};
const safeParse = (schema, input) => {
  const issues = [];
  const data = schema(input, "", issues);
  return issues.length ? { success: false, issues } : { success: true, data };
};

const CreateUser = object({ name: str({ min: 2 }), age: int({ min: 13 }) });
console.log(JSON.stringify(safeParse(CreateUser, { name: "Ada", age: 36, role: "admin" })));
console.log(JSON.stringify(safeParse(CreateUser, { name: "A", age: "36" })));`,
      expectedOutput: `{"success":true,"data":{"name":"Ada","age":36}}
{"success":false,"issues":[{"path":"name","message":"Min length 2"},{"path":"age","message":"Expected integer"}]}`,
      explanation: "Two properties of real schema libraries show up here. Unknown keys (`role`) are **dropped** from the output, preventing mass assignment. And **all** issues are reported at once, so the client can fix every field in one round trip.",
    },
    {
      id: "coercion",
      title: "Coercing query strings safely",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Query values are always strings (or arrays). Model z.coerce.number() and the boolean trap.
const coerceNumber = (v) => Number(v);
const coerceBoolean = (v) => Boolean(v);           // what z.coerce.boolean() does
const stringBool = (v) => {                        // what z.stringbool() does
  if (["true", "1", "yes", "on"].includes(String(v).toLowerCase())) return true;
  if (["false", "0", "no", "off"].includes(String(v).toLowerCase())) return false;
  throw new Error("Invalid boolean: " + v);
};

console.log(coerceNumber("20"), coerceNumber(""), coerceNumber("abc"));
console.log(coerceBoolean("false"), coerceBoolean(""));
console.log(stringBool("false"), stringBool("1"));
try { stringBool("maybe"); } catch (e) { console.log(e.message); }`,
      expectedOutput: `20 0 NaN
true false
false true
Invalid boolean: maybe`,
      explanation: "`Number(\"\")` is `0`, not an error, so combine coercion with constraints (`.int().min(1)`) that reject nonsense. `Boolean(\"false\")` is `true` because any non-empty string is truthy, which is why naive boolean coercion of query flags is a classic bug.",
    },
    {
      id: "validate-middleware-model",
      title: "Validation middleware storing parsed data",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function validate(schemas) {
  return (req, res, next) => {
    const issues = [];
    const valid = {};
    for (const part of ["params", "query", "body"]) {
      if (!schemas[part]) continue;
      const result = schemas[part](req[part]);
      if (result.ok) valid[part] = result.value;
      else issues.push(...result.issues.map((m) => part + ": " + m));
    }
    if (issues.length) return res.status(400).json({ error: "Validation failed", issues });
    res.locals.valid = valid;
    next();
  };
}

const idParam = (p) => {
  const id = Number(p.id);
  return Number.isInteger(id) && id > 0 ? { ok: true, value: { id } } : { ok: false, issues: ["id must be a positive integer"] };
};

const makeRes = () => ({
  locals: {},
  status(code) { this.code = code; return this; },
  json(body) { console.log(this.code, JSON.stringify(body)); },
});

const mw = validate({ params: idParam });
const res1 = makeRes();
mw({ params: { id: "42" } }, res1, () => console.log("handler got", res1.locals.valid.params));
mw({ params: { id: "4x" } }, makeRes(), () => console.log("not reached"));`,
      expectedOutput: `handler got { id: 42 }
400 {"error":"Validation failed","issues":["params: id must be a positive integer"]}`,
      explanation: "The middleware either short-circuits with 400 or calls `next()` with typed values on `res.locals.valid`. The handler never sees the raw string `\"42\"`; it reads the converted number. Storing results outside `req.query` sidesteps Express 5's read-only getter.",
    },
    {
      id: "real-world-zod",
      title: "Real-world: typed route with Zod and Express 5",
      level: "real-world",
      language: "typescript",
      code: `import { z } from "zod";
import { Router } from "express";

const Body = z.strictObject({
  title: z.string().trim().min(1).max(200),
  dueDate: z.iso.date().optional(),          // "2026-12-31"
  priority: z.enum(["low", "normal", "high"]).default("normal"),
});

export const tasks = Router();

tasks.post("/", async (req, res) => {
  const parsed = Body.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Validation failed",
      issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
  }
  const task = await taskService.create(res.locals.user.id, parsed.data); // typed input
  res.status(201).location(\`/tasks/\${task.id}\`).json(task);
});`,
      explanation: "`z.strictObject` rejects unknown keys so clients learn about typos. `parsed.data` has the type `{ title: string; dueDate?: string; priority: \"low\" | \"normal\" | \"high\" }` with the default applied, and it is what reaches the service, never `req.body` itself.",
    },
  ],

  internals: `### How Zod parses

Each schema class implements an internal parse method that receives the input and a context collecting issues. Object schemas iterate their **shape** (not the input's keys), which is why unknown keys are dropped by default and why prototype-polluting keys like \`__proto__\` in the input never reach the output object. Issues carry a \`path\` array that grows as parsing descends (\`["items", 0, "qty"]\`).

Zod 4 rewrote the core for performance (precompiled object parsers where \`eval\` is allowed) and introduced top-level string formats (\`z.email()\`, \`z.uuid()\`, \`z.iso.date()\`), \`z.stringbool()\`, and helpers \`z.treeifyError()\`/\`z.flattenError()\` for formatting errors.

### Where validation sits in the pipeline

Body parsers run first and only guarantee *syntactically* valid JSON. Validation middleware runs next, per route, so each endpoint declares its own contract. Services receive typed data and enforce business rules. This layering means a malformed request is rejected after parsing a few kilobytes, before any database query.`,

  mistakes: [
    {
      title: "Using req.body after validating",
      explanation: "Validation that discards its output gives no protection against extra keys or uncoerced types.",
      wrong: { language: "typescript", code: `Body.parse(req.body);\nawait db.user.create({ data: req.body }); // role: "admin" slips through` },
      right: { language: "typescript", code: `const data = Body.parse(req.body);\nawait db.user.create({ data });` },
    },
    {
      title: "z.coerce.boolean() for query flags",
      explanation: "`Boolean(\"false\")` is `true`. Use `z.stringbool()` or an enum transform.",
      wrong: { language: "typescript", code: `const Q = z.object({ archived: z.coerce.boolean() }); // ?archived=false -> true` },
      right: { language: "typescript", code: `const Q = z.object({ archived: z.stringbool().default(false) });` },
    },
    {
      title: "Assigning to req.query in Express 5",
      explanation: "`req.query` is a getter in Express 5; assigning to it throws a TypeError in strict mode (ES modules).",
      wrong: { language: "typescript", code: `req.query = Query.parse(req.query);` },
      right: { language: "typescript", code: `res.locals.query = Query.parse(req.query);` },
    },
    {
      title: "Throwing parse errors as 500s",
      explanation: "`schema.parse()` throws a `ZodError`. If the error handler does not recognise it, clients get a 500 for their own mistake. Use `safeParse`, or map `ZodError` to 400 in the error handler.",
    },
  ],

  bestPractices: [
    "Validate params, query and body for every route at the edge, and pass only parsed data inward.",
    "Derive TypeScript types from schemas with `z.infer` instead of maintaining parallel interfaces.",
    "Bound everything: string lengths, array sizes, numeric ranges and pagination limits.",
    "Return all issues with paths in a consistent error format so clients can highlight fields.",
    "Share schemas with the frontend (in a monorepo) for UX, but never rely on client-side validation for security.",
  ],

  interview: [
    {
      question: "Why validate on the server if the frontend already validates?",
      answer: "The server is the trust boundary: clients can be bypassed with curl, scripts or modified apps. Frontend validation is for user experience. Server validation protects data integrity and security (mass assignment, injection, crashes from unexpected types).",
      level: "beginner",
    },
    {
      question: "What is mass assignment and how does schema validation prevent it?",
      answer: "Mass assignment is passing client-provided objects straight into persistence, letting attackers set fields they shouldn't (role, isVerified, ownerId). Object schemas that strip or reject unknown keys, combined with only using the parsed output, ensure only whitelisted fields reach the database.",
      level: "intermediate",
    },
    {
      question: "parse vs safeParse in Zod?",
      answer: "`parse` returns data or throws a `ZodError`; `safeParse` returns a discriminated union `{ success, data | error }` without throwing. In middleware `safeParse` keeps control flow explicit; `parse` is fine if your error handler maps `ZodError` to 400.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "query-schema",
      title: "Parse a list query",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`parseListQuery(query)\` for \`GET /products\`. \`query\` is what Express gives you (values are strings, arrays of strings, or missing). Return \`{ ok: true, value }\` or \`{ ok: false, issues }\` where \`issues\` is an array of field names that failed, in the order \`limit\`, \`sort\`, \`inStock\`.

- \`limit\`: integer 1–100, default \`20\`. If an array is given, use its first element.
- \`sort\`: one of \`"price"\`, \`"-price"\`, \`"name"\`, default \`"name"\`.
- \`inStock\`: \`"true"\` or \`"false"\` → boolean, default \`false\`.
- Unknown keys are ignored (not included in \`value\`).`,
      requirements: ["Defaults for missing values", "Collect all failing fields", "Only known keys in value"],
      input: `parseListQuery({ limit: "50", sort: "-price" })`,
      expectedOutput: `{ ok: true, value: { limit: 50, sort: "-price", inStock: false } }`,
      starter: `function parseListQuery(query) {
  return { ok: true, value: query };
}
`,
      hints: [
        "Normalise arrays first: `const first = (v) => Array.isArray(v) ? v[0] : v;`.",
        "For limit, `Number(raw)` then check `Number.isInteger(n) && n >= 1 && n <= 100`.",
        "Push the field name into `issues` when it fails, and return early only after checking all three.",
      ],
      tests: [
        { description: "valid values", call: `parseListQuery({ limit: "50", sort: "-price", inStock: "true" })`, expected: { ok: true, value: { limit: 50, sort: "-price", inStock: true } } },
        { description: "defaults applied and unknown key ignored", call: `parseListQuery({ admin: "1" })`, expected: { ok: true, value: { limit: 20, sort: "name", inStock: false } } },
        { description: "array uses first value", call: `parseListQuery({ limit: ["5", "500"] })`, expected: { ok: true, value: { limit: 5, sort: "name", inStock: false } } },
        { description: "all issues reported", call: `parseListQuery({ limit: "0", sort: "rating", inStock: "yes" })`, expected: { ok: false, issues: ["limit", "sort", "inStock"] } },
        { description: "non-integer limit", call: `parseListQuery({ limit: "2.5" })`, expected: { ok: false, issues: ["limit"] }, hidden: true },
      ],
      solution: `function parseListQuery(query) {
  const first = (v) => (Array.isArray(v) ? v[0] : v);
  const issues = [];
  const value = {};

  const rawLimit = first(query.limit);
  const limit = rawLimit === undefined ? 20 : Number(rawLimit);
  if (Number.isInteger(limit) && limit >= 1 && limit <= 100) value.limit = limit;
  else issues.push("limit");

  const sort = first(query.sort) ?? "name";
  if (["price", "-price", "name"].includes(sort)) value.sort = sort;
  else issues.push("sort");

  const rawStock = first(query.inStock);
  if (rawStock === undefined || rawStock === "false") value.inStock = false;
  else if (rawStock === "true") value.inStock = true;
  else issues.push("inStock");

  return issues.length ? { ok: false, issues } : { ok: true, value };
}`,
      explanation: "This is what `z.object({ limit: z.coerce.number().int().min(1).max(100).default(20), sort: z.enum([...]).default('name'), inStock: z.stringbool().default(false) })` does for you: normalise, coerce, constrain, default, and collect every issue.",
    },
    {
      kind: "self-check",
      id: "zod-schemas",
      title: "Write Zod schemas for a signup endpoint",
      difficulty: "easy",
      language: "typescript",
      prompt: "Write Zod 4 schemas and a route for `POST /signup` accepting `email`, `password` (12–128 chars), `displayName` (1–50, trimmed) and optional `marketingOptIn` boolean. Reject unknown keys. Respond 400 with issues on failure and 201 on success.",
      requirements: ["strictObject", "Typed data passed to the service", "Issue paths in the response"],
      hints: ["`z.email()` is a top-level format in Zod 4.", "Use `parsed.error.issues.map(...)` to build the response."],
      checklist: [
        "Schema uses `z.strictObject` (or `.strict()`) so unknown keys like `role` are rejected",
        "Password has both min and max length (max bounds hashing cost)",
        "`displayName` uses `.trim()` before `.min(1)`",
        "The service receives `parsed.data`, never `req.body`",
        "Failure response lists each issue with a dotted path",
      ],
      solution: `const Signup = z.strictObject({
  email: z.email().max(254),
  password: z.string().min(12).max(128),
  displayName: z.string().trim().min(1).max(50),
  marketingOptIn: z.boolean().default(false),
});

router.post("/signup", async (req, res) => {
  const parsed = Signup.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Validation failed",
      issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
  }
  const user = await accounts.signup(parsed.data);
  res.status(201).json({ id: user.id });
});`,
      explanation: "A max password length prevents attackers sending megabyte passwords to burn CPU in the hash function. Strict objects give clear feedback for typos and block privilege fields.",
    },
  ],

  quiz: [
    {
      id: "q-client-validation",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "If the React form validates every field, the Express API does not need to validate them again.",
      answer: false,
      explanation: "Clients can be bypassed entirely. The server must validate all input.",
    },
    {
      id: "q-strip",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is `result.data`?",
      code: { language: "typescript", code: `const S = z.object({ name: z.string() });\nconst result = S.safeParse({ name: "Ada", isAdmin: true });` },
      options: ["`{ name: 'Ada', isAdmin: true }`", "`{ name: 'Ada' }`", "It fails because of the extra key", "`undefined`"],
      answer: 1,
      optionNotes: ["Unknown keys are not kept by default.", null, "That is `z.strictObject` behaviour, not `z.object`.", "Parsing succeeds."],
      explanation: "`z.object` strips unknown keys by default.",
    },
    {
      id: "q-coerce-bool",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`GET /items?archived=false` returns archived items. The schema is `z.object({ archived: z.coerce.boolean() })`. Why?",
      options: ["Query strings can't be validated", "`Boolean('false')` is `true`", "Zod ignores query params", "`archived` must be a number"],
      answer: 1,
      explanation: "Coercion uses JavaScript's `Boolean()`, and any non-empty string is truthy. Use `z.stringbool()`.",
    },
    {
      id: "q-params-type",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Which schema correctly validates `req.params.id` that should be a positive integer?",
      options: ["`z.number().int().positive()`", "`z.coerce.number().int().positive()`", "`z.string().int()`", "`z.int()` without coercion"],
      answer: 1,
      explanation: "Route params are strings; they must be coerced before numeric checks.",
    },
    {
      id: "q-where-rules",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which checks belong in a Zod schema at the edge rather than in a service? (Select all that apply)",
      options: ["`quantity` is an integer ≥ 1", "The product with this SKU exists", "`email` is a syntactically valid address", "The user may edit this order"],
      answers: [0, 2],
      explanation: "Schemas check shape and format. Existence and permissions need data and context, so they belong in services.",
    },
  ],

  recap: [
    "All request input is untrusted; the server is the trust boundary.",
    "Zod schemas parse input into typed, cleaned data or a full list of issues.",
    "Params and query values are strings: coerce deliberately, and avoid `z.coerce.boolean()` for flags.",
    "A validate middleware stores parsed data (not on `req.query` in Express 5) and returns 400 with issues.",
    "Keep authorization and data-dependent rules in services.",
  ],

  flashcards: [
    { id: "fc-safeparse", kind: "syntax", front: "Zod parse without throwing?", back: "`schema.safeParse(input)` → `{ success: true, data } | { success: false, error }`." },
    { id: "fc-mass", kind: "definition", front: "Mass assignment", back: "Passing client objects straight to persistence so attackers can set unintended fields. Prevented by whitelisting schemas." },
    { id: "fc-infer", kind: "syntax", front: "Get a TS type from a Zod schema?", back: "`type T = z.infer<typeof Schema>`" },
    { id: "fc-bool", kind: "mistake", front: "Why is `?flag=false` true?", back: "`z.coerce.boolean()` uses `Boolean(\"false\")`, which is `true`. Use `z.stringbool()`." },
  ],

  references: [
    { label: "Zod documentation", url: "https://zod.dev/" },
    { label: "OWASP: Input Validation Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html" },
    { label: "OWASP: Mass Assignment Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Static files and templating                                      */
/* -------------------------------------------------------------------------- */

const staticFilesAndTemplating: Lesson = {
  slug: "static-files-and-templating",
  title: "Static Files and Server-Side Templating",
  level: "intermediate",
  minutes: 25,
  summary: "Serve static assets efficiently and safely with express.static, and render HTML on the server with a view engine that escapes output by default.",
  objectives: [
    "Serve static assets with express.static and choose caching options",
    "Explain how path traversal and dotfiles are prevented",
    "Configure a view engine and render templates with res.render",
    "Prevent XSS by relying on auto-escaping and understanding raw output",
  ],
  keyConcepts: ["express.static", "Cache-Control / immutable", "Path traversal", "View engine", "res.render", "Auto-escaping", "XSS"],

  what: `**Static files** are assets sent to the client as-is: images, CSS, JavaScript bundles, fonts, \`robots.txt\`. \`express.static(root)\` is middleware (from the \`serve-static\` package) that maps the request path to a file under \`root\` and streams it with the right \`Content-Type\`, \`ETag\`, \`Last-Modified\` and range support.

**Templating** generates HTML on the server by combining a template file with data. Express defines a small view-engine interface: you register an engine (EJS, Pug, Handlebars, Eta, …), and \`res.render("view", data)\` produces HTML and sends it.`,

  why: `Many Express apps serve at least some HTML or assets: an admin panel, emails previewed in the browser, a marketing page, a single-page app's \`index.html\`, or a fully server-rendered site.

Doing it by hand is error-prone: you would need to prevent \`/../../etc/passwd\` path traversal, set MIME types, handle \`If-None-Match\` for 304s and ranges for video. With templates, concatenating strings into HTML invites **cross-site scripting (XSS)** unless every value is escaped. Express's static middleware and template engines solve these problems with safe defaults.`,

  how: `**express.static**

1. Only handles \`GET\` and \`HEAD\`. Decodes \`req.path\` and joins it with \`root\` using \`path.normalize\`, then rejects any result that would escape \`root\` (403).
2. Applies the \`dotfiles\` policy (default \`"ignore"\`: behave as if the file does not exist).
3. \`stat\`s the file. If missing and \`fallthrough\` is \`true\` (default), calls \`next()\` so later routes can handle the path.
4. Streams the file via the \`send\` package, setting \`Content-Type\` from the extension, \`ETag\`, \`Last-Modified\`, \`Cache-Control: public, max-age=<maxAge>\`, and answering 304 or 206 when appropriate. For a directory it serves \`index.html\` or redirects to add a trailing slash.

**res.render**

1. Resolves the view file using \`app.get("views")\` and \`app.get("view engine")\`.
2. Merges \`app.locals\`, \`res.locals\` and the data you pass.
3. Calls the engine's \`(filePath, options, callback)\` function (compiled templates are cached when \`view cache\` is enabled, the default in production).
4. Sends the resulting HTML with \`Content-Type: text/html\`.`,

  subtopics: [
    {
      title: "Configuring express.static",
      body: `| Option | Default | Use |
|---|---|---|
| \`maxAge\` | \`0\` | Sets \`Cache-Control: max-age\`. Use long values only for fingerprinted files |
| \`immutable\` | \`false\` | Adds \`immutable\` so browsers skip revalidation |
| \`index\` | \`"index.html"\` | Directory index file, or \`false\` |
| \`dotfiles\` | \`"ignore"\` | \`"deny"\` returns 403, \`"allow"\` serves them |
| \`fallthrough\` | \`true\` | \`false\` turns missing files into 404 errors |
| \`etag\` / \`lastModified\` | \`true\` | Conditional request support |
| \`setHeaders\` | - | Function to add headers per file |

Mount with a virtual prefix (\`app.use("/static", express.static("public"))\`) and resolve the root from the module location (\`path.join(import.meta.dirname, "public")\`), not from the process's working directory.`,
      code: {
        language: "javascript",
        code: `import path from "node:path";

const publicDir = path.join(import.meta.dirname, "public");

// Fingerprinted build output: cache for a year
app.use("/assets", express.static(path.join(publicDir, "assets"), { maxAge: "1y", immutable: true }));
// Everything else: always revalidate (ETag makes it cheap)
app.use(express.static(publicDir, { maxAge: 0 }));`,
      },
    },
    {
      title: "Single-page app fallback",
      body: `A client-side router needs every unknown non-API GET to return \`index.html\`. Register the fallback **after** the API routers and static middleware, and use Express 5 syntax. Exclude API paths so a mistyped API URL still returns a JSON 404 instead of HTML.`,
      code: {
        language: "javascript",
        code: `app.use("/api", api);
app.use(express.static(publicDir));
app.get("/{*splat}", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile("index.html", { root: publicDir });
});`,
      },
    },
    {
      title: "View engines and res.render",
      body: `Set the engine and views directory, then render templates by name. Data in \`res.locals\` (for example the current user set by auth middleware) is available in every template without passing it explicitly. Use layouts/partials (Pug \`extends\`, EJS \`include\`) to share headers and footers.

Popular engines: **EJS** (HTML with \`<%= %>\` tags), **Pug** (indentation-based), **Handlebars** (logic-less), **Eta** (fast, EJS-like). For component-based server rendering of React, use a framework such as Next.js instead.`,
      code: {
        language: "javascript",
        code: `app.set("view engine", "ejs");
app.set("views", path.join(import.meta.dirname, "views"));

app.get("/orders/:id", async (req, res) => {
  const order = await orders.find(req.params.id);
  res.render("order", { order, title: \`Order #\${order.id}\` });
});

// views/order.ejs
// <h1><%= title %></h1>             escaped output
// <p>Note: <%= order.note %></p>    "<script>" becomes "&lt;script&gt;"
// <%- include("partials/footer") %> unescaped: only for trusted HTML`,
      },
    },
    {
      title: "Escaping and XSS",
      body: `Every value interpolated into HTML must be **escaped**: \`&\` → \`&amp;\`, \`<\` → \`&lt;\`, \`>\` → \`&gt;\`, \`"\` → \`&quot;\`, \`'\` → \`&#39;\`. Engines do this for their default output tag (\`<%= %>\` in EJS, \`#{}\` in Pug, \`{{ }}\` in Handlebars). Raw tags (\`<%- %>\`, \`!{}\`, \`{{{ }}}\`) bypass escaping and must only receive trusted or sanitised HTML.

HTML escaping is **context-specific**: it is not enough inside \`<script>\` blocks, inline event handlers, or URLs (\`href="javascript:..."\`). Pass data to scripts as JSON in a \`<script type="application/json">\` element, validate URLs, and add a Content Security Policy (see *Security hardening*).`,
    },
  ],

  syntax: {
    body: "Static files and views are configured once at startup.",
    code: {
      language: "javascript",
      code: `app.use(express.static("public", { dotfiles: "ignore", maxAge: "1h" }));
app.use("/uploads", express.static("uploads", { fallthrough: false }));

app.set("view engine", "pug");
app.set("views", "./views");
app.locals.siteName = "Acme";          // available in every template
res.locals.user = req.user;            // available in this request's templates
res.render("dashboard", { stats });    // renders views/dashboard.pug`,
    },
  },

  examples: [
    {
      id: "escape-html",
      title: "Escaping output: the core of template safety",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ESC[c]);

const comment = '<img src=x onerror="alert(document.cookie)">';
console.log("<p>" + comment + "</p>");               // vulnerable
console.log("<p>" + escapeHtml(comment) + "</p>");   // safe text`,
      expectedOutput: `<p><img src=x onerror="alert(document.cookie)"></p>
<p>&lt;img src=x onerror=&quot;alert(document.cookie)&quot;&gt;</p>`,
      explanation: "Unescaped, the browser parses the comment as an `<img>` tag and runs the `onerror` handler: stored XSS. Escaped, the same characters render as visible text. Template engines apply exactly this transformation to their default output tags. `&` must be escaped first (or in one pass as here) to avoid double-escaping errors.",
    },
    {
      id: "mini-template",
      title: "A tiny template engine with escaped and raw tags",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
const get = (data, path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), data);

// {{ path }} escapes, {{{ path }}} is raw (trusted HTML only)
function render(template, data) {
  return template
    .replace(/\\{\\{\\{\\s*([\\w.]+)\\s*\\}\\}\\}/g, (_, p) => String(get(data, p) ?? ""))
    .replace(/\\{\\{\\s*([\\w.]+)\\s*\\}\\}/g, (_, p) => escapeHtml(get(data, p)));
}

const tpl = "<h1>{{ title }}</h1><p>By {{ author.name }}</p><footer>{{{ footer }}}</footer>";
console.log(render(tpl, {
  title: "Tips & Tricks <2026>",
  author: { name: "Ada" },
  footer: "<small>&copy; Acme</small>", // trusted, authored by us
}));`,
      expectedOutput: `<h1>Tips &amp; Tricks &lt;2026&gt;</h1><p>By Ada</p><footer><small>&copy; Acme</small></footer>`,
      explanation: "Triple braces are processed first so they are not mistaken for double braces. Escaping is the default and raw output requires a deliberately different, more visible syntax, which is the design principle behind every mainstream template engine.",
    },
    {
      id: "traversal-guard",
      title: "How static middleware blocks path traversal",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Simplified version of the checks done by serve-static/send.
function resolveStatic(root, urlPath, { dotfiles = "ignore" } = {}) {
  let decoded;
  try { decoded = decodeURIComponent(urlPath); } catch { return { status: 400 }; }
  if (decoded.includes("\\0")) return { status: 400 };
  const parts = [];
  for (const seg of decoded.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      if (parts.length === 0) return { status: 403 }; // would escape root
      parts.pop();
      continue;
    }
    parts.push(seg);
  }
  if (parts.some((p) => p.startsWith("."))) {
    if (dotfiles === "deny") return { status: 403 };
    if (dotfiles === "ignore") return { status: 404 };
  }
  return { status: 200, file: root + "/" + parts.join("/") };
}

console.log(resolveStatic("/srv/public", "/css/site.css"));
console.log(resolveStatic("/srv/public", "/img/../css/site.css"));
console.log(resolveStatic("/srv/public", "/../../etc/passwd"));
console.log(resolveStatic("/srv/public", "/%2e%2e/%2e%2e/etc/passwd"));
console.log(resolveStatic("/srv/public", "/.env"));`,
      expectedOutput: `{ status: 200, file: '/srv/public/css/site.css' }
{ status: 200, file: '/srv/public/css/site.css' }
{ status: 403 }
{ status: 403 }
{ status: 404 }`,
      explanation: "Paths are decoded **before** normalising, so URL-encoded `%2e%2e` cannot sneak past the check. Any attempt to climb above the root is refused, and dotfiles such as `.env` or `.git` are hidden by default. This is why you should always serve user-facing files through `express.static` or `res.sendFile(name, { root })` rather than joining paths yourself.",
    },
    {
      id: "server-rendered-page",
      title: "Real-world: server-rendered page with layout and locals",
      level: "real-world",
      language: "javascript",
      code: `// app.js
app.set("view engine", "pug");
app.set("views", path.join(import.meta.dirname, "views"));
app.locals.siteName = "Acme Support";

app.use((req, res, next) => {
  res.locals.user = req.session?.user ?? null;   // every view can show the user
  res.locals.cspNonce = crypto.randomUUID();     // used by helmet's CSP and <script nonce>
  next();
});

app.get("/tickets", async (req, res) => {
  const tickets = await ticketService.list(res.locals.user.id);
  res.render("tickets/index", { tickets });
});

// views/layout.pug
// doctype html
// html
//   head
//     title= siteName
//     link(rel="stylesheet" href="/assets/app.3f9a1c.css")
//   body
//     if user
//       p Signed in as #{user.name}
//     block content
//
// views/tickets/index.pug
// extends ../layout
// block content
//   each t in tickets
//     li= t.subject            (escaped)`,
      explanation: "`app.locals` holds app-wide values, `res.locals` per-request values such as the user and a CSP nonce, and templates inherit a shared layout. Fingerprinted asset URLs (`app.3f9a1c.css`) allow `immutable` long-term caching while the HTML itself is revalidated.",
    },
  ],

  internals: `### serve-static and send

\`express.static\` is \`serve-static\`, which delegates to the \`send\` package. \`send\` checks for null bytes and malicious paths (403 for traversal above root), applies the dotfiles policy per path segment, then calls \`fs.stat\`. It computes a weak ETag from file size and mtime (no hashing of contents), evaluates conditional headers (\`If-None-Match\`, \`If-Modified-Since\`, \`If-Range\`) via the \`fresh\` package, parses \`Range\` for partial content (206), and finally pipes an \`fs.createReadStream\` into \`res\`. Streaming means memory use is constant regardless of file size.

### View lookup and caching

\`res.render\` creates (or reuses) a \`View\` object that resolves the file path (trying the default extension and \`index\` files). With \`view cache\` enabled (default when \`NODE_ENV=production\`), compiled template functions are cached in memory, so templates are read and compiled only once. In development, they are recompiled on every request so edits appear immediately. Forgetting \`NODE_ENV=production\` therefore makes rendering much slower in production.`,

  mistakes: [
    {
      title: "Relative static root",
      explanation: "`express.static(\"public\")` resolves against `process.cwd()`. Starting the app from another directory serves nothing (or the wrong folder).",
      wrong: { language: "javascript", code: `app.use(express.static("public"));` },
      right: { language: "javascript", code: `app.use(express.static(path.join(import.meta.dirname, "public")));` },
    },
    {
      title: "Long max-age on non-fingerprinted files",
      explanation: "`maxAge: '1y'` on `/app.js` means users keep the old file for a year after you deploy. Only cache long when the filename changes with content.",
      wrong: { language: "javascript", code: `app.use(express.static(dist, { maxAge: "1y" })); // includes index.html and app.js` },
      right: { language: "javascript", code: `app.use("/assets", express.static(path.join(dist, "assets"), { maxAge: "1y", immutable: true }));\napp.use(express.static(dist)); // index.html revalidates` },
    },
    {
      title: "Using raw output for user content",
      explanation: "Raw tags skip escaping. Rendering user-provided content with them is stored XSS.",
      wrong: { language: "html", code: `<div class="bio"><%- user.bio %></div>` },
      right: { language: "html", code: `<div class="bio"><%= user.bio %></div>\n<!-- or sanitise with DOMPurify/sanitize-html if HTML is required -->` },
    },
    {
      title: "Serving uploads from the app's public folder",
      explanation: "User uploads mixed with app assets can overwrite or impersonate them (an uploaded `app.js` or `.html`). Store uploads separately (ideally object storage), serve them with `Content-Disposition: attachment` or from a different domain.",
    },
  ],

  bestPractices: [
    "Let a CDN or reverse proxy serve static assets in production when possible; keep `express.static` for simplicity and development.",
    "Fingerprint build assets and cache them with `maxAge: '1y', immutable: true`; revalidate HTML.",
    "Resolve static and view directories from `import.meta.dirname`, not the working directory.",
    "Rely on auto-escaping and treat every raw-output tag as a code-review red flag.",
    "Run with `NODE_ENV=production` so view caching is enabled.",
  ],

  interview: [
    {
      question: "How does express.static prevent directory traversal?",
      answer: "It decodes and normalises the requested path relative to the root and rejects any path that would resolve outside the root (403). It also refuses null bytes and, by default, ignores dotfiles. Only GET/HEAD are handled.",
      level: "intermediate",
    },
    {
      question: "What is the difference between app.locals and res.locals?",
      answer: "`app.locals` persists for the lifetime of the app and is shared by all requests (site name, helpers). `res.locals` exists only for one request (current user, CSRF token, nonce). Both are merged into template data by `res.render`.",
      level: "beginner",
    },
    {
      question: "Why is HTML escaping not sufficient everywhere?",
      answer: "Escaping is context-specific. Inside `<script>`, event-handler attributes, CSS or URLs, HTML entity encoding doesn't stop injection (e.g. `javascript:` URLs). Use JSON serialisation for script data, URL validation for links, and a CSP as defense in depth.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "escape-render",
      title: "Render a list safely",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`renderComments(comments)\` that returns an HTML string \`<ul>...</ul>\` with one \`<li><b>AUTHOR</b>: TEXT</li>\` per comment. Escape \`& < > " '\` in both author and text (\`&amp; &lt; &gt; &quot; &#39;\`). An empty array returns \`<ul></ul>\`.`,
      requirements: ["Escape every interpolated value", "Keep order", "No extra whitespace"],
      input: `renderComments([{ author: "Ada", text: "1 < 2" }])`,
      expectedOutput: `"<ul><li><b>Ada</b>: 1 &lt; 2</li></ul>"`,
      starter: `function renderComments(comments) {
  return "<ul>" + comments.map((c) => "<li><b>" + c.author + "</b>: " + c.text + "</li>").join("") + "</ul>";
}
`,
      hints: ["Write an `escapeHtml` helper with a lookup table.", "Use a single regex `/[&<>\"']/g` so `&` is not double-escaped."],
      tests: [
        { description: "escapes text", call: `renderComments([{ author: "Ada", text: "1 < 2" }])`, expected: "<ul><li><b>Ada</b>: 1 &lt; 2</li></ul>" },
        { description: "escapes author with quotes", call: `renderComments([{ author: "O'Neil \\"Bob\\"", text: "hi" }])`, expected: "<ul><li><b>O&#39;Neil &quot;Bob&quot;</b>: hi</li></ul>" },
        { description: "empty list", call: `renderComments([])`, expected: "<ul></ul>" },
        { description: "script injection neutralised", call: `renderComments([{ author: "x", text: "<script>&</script>" }])`, expected: "<ul><li><b>x</b>: &lt;script&gt;&amp;&lt;/script&gt;</li></ul>", hidden: true },
      ],
      solution: `const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ESC[c]);

function renderComments(comments) {
  const items = comments.map((c) => "<li><b>" + escapeHtml(c.author) + "</b>: " + escapeHtml(c.text) + "</li>");
  return "<ul>" + items.join("") + "</ul>";
}`,
      explanation: "Escaping every interpolated value, including fields that look harmless like an author name, is what template engines do by default. A single-pass replace avoids turning `&lt;` into `&amp;lt;`.",
    },
    {
      kind: "code",
      id: "static-resolver",
      title: "Safe static path resolver",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`resolveAsset(urlPath)\` for files under the root \`/srv/www\`. Return the absolute file path string, or a status number:

- \`400\` if decoding fails (\`decodeURIComponent\` throws) or the path contains a null byte.
- \`403\` if \`..\` segments would climb above the root, or any segment starts with \`.\` (dotfiles denied).
- Paths ending in \`/\` (or empty) get \`index.html\` appended.
- \`.\` and empty segments are ignored; \`..\` removes the previous segment.`,
      requirements: ["Decode before normalising", "Deny traversal and dotfiles with 403", "Directory index"],
      input: `resolveAsset("/docs/")`,
      expectedOutput: `"/srv/www/docs/index.html"`,
      starter: `function resolveAsset(urlPath) {
  return "/srv/www" + urlPath;
}
`,
      hints: [
        "Decode inside try/catch first; then check for '\\0'.",
        "Split on '/', and keep a stack of segments: push names, pop on '..' (403 if the stack is empty).",
        "Remember whether the original decoded path ended with '/' to add index.html.",
      ],
      tests: [
        { description: "plain file", call: `resolveAsset("/css/app.css")`, expected: "/srv/www/css/app.css" },
        { description: "directory index", call: `resolveAsset("/docs/")`, expected: "/srv/www/docs/index.html" },
        { description: "root index", call: `resolveAsset("/")`, expected: "/srv/www/index.html" },
        { description: "encoded traversal denied", call: `resolveAsset("/%2e%2e/etc/passwd")`, expected: 403 },
        { description: "dotfile denied", call: `resolveAsset("/.git/config")`, expected: 403 },
        { description: "bad encoding", call: `resolveAsset("/%E0%A4%A")`, expected: 400, hidden: true },
        { description: "inner .. allowed", call: `resolveAsset("/a/b/../c.txt")`, expected: "/srv/www/a/c.txt", hidden: true },
      ],
      solution: `function resolveAsset(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return 400;
  }
  if (decoded.includes("\\0")) return 400;
  const stack = [];
  for (const seg of decoded.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      if (stack.length === 0) return 403;
      stack.pop();
      continue;
    }
    if (seg.startsWith(".")) return 403;
    stack.push(seg);
  }
  const isDir = decoded === "" || decoded.endsWith("/");
  if (isDir) stack.push("index.html");
  return "/srv/www/" + stack.join("/");
}`,
      explanation: "Decoding first means encoded dots are normalised like literal ones. A segment stack makes traversal detection exact: popping past the root is the only way to escape it. This mirrors the checks in `send`, the library behind `express.static` and `res.sendFile`.",
    },
  ],

  quiz: [
    {
      id: "q-fallthrough",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "With default options, what does `express.static` do when the requested file does not exist?",
      options: ["Responds 404 immediately", "Calls `next()` so later middleware can handle the request", "Responds 403", "Throws an error"],
      answer: 1,
      explanation: "`fallthrough: true` is the default, which lets routes after the static middleware handle the path.",
    },
    {
      id: "q-escape-tag",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Which EJS line is vulnerable to XSS when `bio` is user input?",
      options: ["`<%= bio %>`", "`<%- bio %>`", "`<%# bio %>`", "None of them"],
      answer: 1,
      explanation: "`<%-` outputs raw, unescaped HTML. `<%=` escapes; `<%#` is a comment.",
    },
    {
      id: "q-immutable",
      format: "boolean",
      category: "scenario",
      difficulty: "medium",
      prompt: "It is safe to serve `index.html` with `Cache-Control: max-age=31536000, immutable`.",
      answer: false,
      explanation: "index.html's URL never changes, so users would keep a stale version referencing old assets. Long-lived immutable caching is only for content-hashed filenames.",
    },
    {
      id: "q-locals",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Where should middleware put the logged-in user so every template rendered for that request can show it?",
      options: ["`app.locals.user`", "`res.locals.user`", "`global.user`", "`process.env.USER`"],
      answer: 1,
      explanation: "`res.locals` is per request. `app.locals` would leak the user to everyone.",
    },
    {
      id: "q-view-cache",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which environment variable value enables Express's view cache by default? (NODE_ENV=____)",
      accepted: ["production"],
      explanation: "`view cache` defaults to true when `NODE_ENV === 'production'`.",
    },
  ],

  recap: [
    "`express.static` streams files with MIME types, ETags, ranges and 304s, and blocks traversal and dotfiles.",
    "Cache fingerprinted assets for a year with `immutable`; revalidate HTML.",
    "`res.render` merges `app.locals`, `res.locals` and data, then runs the configured engine.",
    "Default template output is escaped; raw tags are for trusted HTML only.",
    "Escaping is context-specific; add CSP and avoid injecting into scripts and URLs.",
  ],

  flashcards: [
    { id: "fc-static", kind: "syntax", front: "Serve `public/` with 1-hour caching?", back: "`app.use(express.static(dir, { maxAge: \"1h\" }))`" },
    { id: "fc-dotfiles", kind: "concept", front: "Default `dotfiles` behaviour of express.static?", back: "`\"ignore\"`: dotfiles are treated as nonexistent (falls through / 404)." },
    { id: "fc-xss", kind: "definition", front: "Stored XSS", back: "Attacker-supplied script saved by the app and rendered unescaped to other users." },
    { id: "fc-render", kind: "syntax", front: "Render `views/home.ejs` with data?", back: "`app.set(\"view engine\", \"ejs\"); res.render(\"home\", { items })`" },
  ],

  references: [
    { label: "Express: Serving static files", url: "https://expressjs.com/en/starter/static-files.html" },
    { label: "Express: Using template engines", url: "https://expressjs.com/en/guide/using-template-engines.html" },
    { label: "OWASP: XSS Prevention Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: Structuring larger apps                                          */
/* -------------------------------------------------------------------------- */

const structuringLargerApps: Lesson = {
  slug: "structuring-larger-apps",
  title: "Structuring Larger Express Apps: Layers, Controllers and Services",
  level: "intermediate",
  minutes: 30,
  summary: "Organise a growing Express codebase into routes, controllers, services and repositories with an app factory and dependency injection.",
  objectives: [
    "Separate HTTP concerns from business logic and data access",
    "Build an app factory that receives its dependencies",
    "Choose between layer-based and feature-based folder structures",
    "Validate configuration at startup",
  ],
  keyConcepts: ["Layered architecture", "Controller", "Service", "Repository", "App factory", "Dependency injection", "Feature folders", "Config validation"],

  what: `Express is unopinionated: it gives you routing and middleware and nothing about where code should live. As an app grows past a few routes, most teams adopt a **layered architecture**:

- **Routes** map method + path to a controller and attach route-level middleware (validation, auth).
- **Controllers** (handlers) translate HTTP into calls: read validated input from \`req\`/\`res.locals\`, call a service, choose the status code and response shape.
- **Services** hold **business logic**: rules, orchestration, transactions. They know nothing about \`req\` or \`res\`.
- **Repositories** (data access) encapsulate SQL/ORM queries.

An **app factory** \`createApp(deps)\` wires these together, receiving dependencies (database, logger, clock, external clients) as arguments instead of importing globals.`,

  why: `A single \`app.js\` with SQL inside route handlers works for a prototype, then becomes painful:

- Business rules are duplicated across handlers and impossible to reuse from a CLI, a queue worker or a GraphQL resolver.
- Tests need a real database and HTTP server for every rule, because logic is tangled with \`req\`/\`res\`.
- Swapping a dependency (a payment provider, an ORM) means touching every handler.

Layers with explicit dependencies make each piece testable in isolation, reusable from other entry points, and replaceable.`,

  how: `Dependencies point **inward**: routes → controllers → services → repositories. Each layer only calls the one below and receives it through a constructor/factory argument.

1. **Composition root**: \`server.js\` reads and validates configuration, creates infrastructure (DB pool, logger), builds repositories and services, then calls \`createApp({ services, logger })\` and \`listen\`.
2. **createApp** builds the Express app: global middleware, routers created by factories such as \`ordersRouter(services.orders)\`, 404 and error handlers. It does **not** listen.
3. A **controller** reads \`res.locals.valid\` and \`res.locals.user\`, calls \`orders.place(user.id, input)\`, and maps the result to \`201\`.
4. A **service** enforces rules and throws domain errors (\`OutOfStockError\`). The error handler maps them to HTTP (409).

Tests call \`createApp\` with fake services (unit-like HTTP tests) or real services with a test database (integration tests).`,

  subtopics: [
    {
      title: "Layer-based vs feature-based folders",
      body: `**Layer-based** (\`controllers/\`, \`services/\`, \`repositories/\`) is easy to start but scatters one feature across many folders. **Feature-based** (\`modules/orders/{orders.routes,orders.controller,orders.service,orders.repository,orders.schemas}.js\`) keeps everything for one capability together, makes ownership clear, and scales better for larger teams. Shared infrastructure (\`db\`, \`logger\`, \`errors\`, \`config\`) lives in a \`lib/\` or \`core/\` folder.

\`\`\`text
src/
  app.js            createApp(deps)
  server.js         composition root + listen + shutdown
  config.js         env parsing/validation
  lib/              db.js, logger.js, errors.js
  modules/
    orders/         routes, controller, service, repository, schemas, tests
    users/
\`\`\``,
    },
    {
      title: "Keep Express out of services",
      body: `A service function should accept plain data and return plain data or throw domain errors. If it takes \`req\` or calls \`res.status\`, it cannot be reused by a background job and its tests need fake HTTP objects. Likewise, services should throw \`OrderNotFoundError\`, not \`HttpError(404)\`; the mapping from domain errors to status codes belongs at the HTTP edge.`,
    },
    {
      title: "Dependency injection without a framework",
      body: `Plain functions and closures are enough: \`createOrderService({ orderRepo, inventory, clock })\` returns an object of methods. This is **constructor injection**: dependencies are explicit, tests pass fakes, and there is no hidden global state. Frameworks like NestJS automate this with a DI container and decorators (see the NestJS course), but the principle is the same.`,
      code: {
        language: "javascript",
        code: `export function createOrderService({ orderRepo, inventory, clock }) {
  return {
    async place(userId, { items }) {
      for (const item of items) {
        if (!(await inventory.isAvailable(item.sku, item.qty))) throw new OutOfStockError(item.sku);
      }
      return orderRepo.insert({ userId, items, placedAt: clock.now() });
    },
  };
}`,
      },
    },
    {
      title: "Configuration as a validated module",
      body: `Read \`process.env\` in exactly **one** place, validate it at startup with a schema (Zod works well), and export a typed, frozen config object. A missing \`DATABASE_URL\` should crash the process immediately with a clear message, not cause a confusing error on the first request an hour later. Node 20.6+ can load \`.env\` files with \`node --env-file=.env\` (and \`process.loadEnvFile()\`), so \`dotenv\` is often unnecessary.`,
      code: {
        language: "javascript",
        code: `import { z } from "zod";

const Env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.url(),
  JWT_SECRET: z.string().min(32),
});

export const config = Object.freeze(Env.parse(process.env)); // throws at startup if invalid`,
      },
    },
  ],

  syntax: {
    body: "The canonical shape: a factory per layer, wired in a composition root.",
    code: {
      language: "javascript",
      code: `// app.js
export function createApp({ services, logger }) {
  const app = express();
  app.use(express.json());
  app.use("/api/orders", ordersRouter(services.orders));
  app.use(notFound);
  app.use(errorHandler(logger));
  return app;
}

// server.js (composition root)
const db = createPool(config.DATABASE_URL);
const services = { orders: createOrderService({ orderRepo: createOrderRepo(db), clock: Date }) };
const app = createApp({ services, logger });
const server = app.listen(config.PORT);`,
    },
  },

  examples: [
    {
      id: "fat-handler",
      title: "Before: everything in the handler (server code)",
      level: "basic",
      language: "javascript",
      code: `app.post("/orders", async (req, res) => {
  if (!req.body.items?.length) return res.status(400).json({ error: "No items" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const item of req.body.items) {
      const { rows } = await client.query("SELECT stock FROM products WHERE sku = $1 FOR UPDATE", [item.sku]);
      if (!rows[0] || rows[0].stock < item.qty) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: \`Out of stock: \${item.sku}\` });
      }
      await client.query("UPDATE products SET stock = stock - $1 WHERE sku = $2", [item.qty, item.sku]);
    }
    const { rows } = await client.query("INSERT INTO orders (user_id) VALUES ($1) RETURNING *", [req.user.id]);
    await client.query("COMMIT");
    res.status(201).json(rows[0]);
  } finally {
    client.release();
  }
});`,
      explanation: "Validation, transactions, SQL, business rules and HTTP status decisions are fused together. Testing the out-of-stock rule requires a database and an HTTP request, and a nightly import job that places orders would have to duplicate all of it.",
    },
    {
      id: "layers-runnable",
      title: "After: layers with injected dependencies",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class OutOfStockError extends Error {
  constructor(sku) { super("Out of stock: " + sku); this.sku = sku; }
}

// Repository: data access only (in-memory stand-in for SQL)
function createInventoryRepo(stock) {
  return {
    available: async (sku) => stock.get(sku) ?? 0,
    decrement: async (sku, qty) => stock.set(sku, stock.get(sku) - qty),
  };
}

// Service: business rules, no HTTP
function createOrderService({ inventory, clock }) {
  let nextId = 1;
  return {
    async place(userId, items) {
      for (const it of items) {
        if ((await inventory.available(it.sku)) < it.qty) throw new OutOfStockError(it.sku);
      }
      for (const it of items) await inventory.decrement(it.sku, it.qty);
      return { id: nextId++, userId, items, placedAt: clock.now() };
    },
  };
}

// Controller: HTTP translation only
const placeOrder = (orders) => async (req, res) => {
  try {
    const order = await orders.place(req.userId, req.body.items);
    res.status(201).json(order);
  } catch (err) {
    if (err instanceof OutOfStockError) return res.status(409).json({ error: err.message });
    throw err;
  }
};

// Wiring (composition root) with a fixed clock for determinism
const inventory = createInventoryRepo(new Map([["book", 2]]));
const orders = createOrderService({ inventory, clock: { now: () => "2026-01-01T00:00:00Z" } });
const handler = placeOrder(orders);

const fakeRes = () => ({ status(c) { this.c = c; return this; }, json(b) { console.log(this.c, JSON.stringify(b)); } });
await handler({ userId: 7, body: { items: [{ sku: "book", qty: 2 }] } }, fakeRes());
await handler({ userId: 8, body: { items: [{ sku: "book", qty: 1 }] } }, fakeRes());`,
      expectedOutput: `201 {"id":1,"userId":7,"items":[{"sku":"book","qty":2}],"placedAt":"2026-01-01T00:00:00Z"}
409 {"error":"Out of stock: book"}`,
      explanation: "Each layer has one job. The service is testable without HTTP, the repository can be swapped for PostgreSQL without touching rules, and injecting the clock makes timestamps deterministic in tests. The controller maps the domain error to 409; in a real app that mapping would usually live in the central error handler.",
    },
    {
      id: "router-factory",
      title: "Router factories and createApp",
      level: "advanced",
      language: "javascript",
      code: `// modules/orders/orders.routes.js
export function ordersRouter({ orders }) {
  const r = Router();
  r.post("/", requireAuth, validate({ body: CreateOrder }), async (req, res) => {
    const order = await orders.place(res.locals.user.id, res.locals.valid.body);
    res.status(201).location(\`/api/orders/\${order.id}\`).json(order);
  });
  r.get("/:id", requireAuth, validate({ params: IdParam }), async (req, res) => {
    res.json(await orders.get(res.locals.user.id, res.locals.valid.params.id));
  });
  return r;
}

// app.js
export function createApp({ services, logger }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(requestId(), httpLogger(logger), express.json({ limit: "50kb" }), authenticate(services.auth));
  app.use("/api/orders", ordersRouter(services));
  app.use("/api/users", usersRouter(services));
  app.use(notFound);
  app.use(errorHandler({ logger, map: domainErrorToHttp }));
  return app;
}`,
      explanation: "Routers are created by functions that receive services, so the same router can be mounted with fake services in tests. `createApp` contains no `listen`, no `process.env` reads and no database connections: everything comes in through arguments.",
    },
    {
      id: "domain-error-map",
      title: "Real-world: mapping domain errors at the edge",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `class DomainError extends Error {}
class NotFound extends DomainError {}
class Conflict extends DomainError {}
class Forbidden extends DomainError {}

const STATUS = new Map([[NotFound, 404], [Conflict, 409], [Forbidden, 403]]);

function domainErrorToHttp(err) {
  for (const [Type, status] of STATUS) {
    if (err instanceof Type) return { status, message: err.message };
  }
  return { status: 500, message: "Internal Server Error" };
}

console.log(domainErrorToHttp(new NotFound("Order 9 not found")));
console.log(domainErrorToHttp(new Conflict("Email already registered")));
console.log(domainErrorToHttp(new RangeError("bug")));`,
      expectedOutput: `{ status: 404, message: 'Order 9 not found' }
{ status: 409, message: 'Email already registered' }
{ status: 500, message: 'Internal Server Error' }`,
      explanation: "Services speak the domain language (`NotFound`, `Conflict`); the HTTP layer owns the translation table. The same service can then be used by a GraphQL resolver that maps `NotFound` to a GraphQL error code instead of 404.",
    },
  ],

  internals: `### Why the app factory matters for tests and process management

\`createApp\` returns a request listener without side effects. \`supertest(app)\` can start it on an ephemeral port per test file, and multiple app instances with different fakes can run in the same process (see *Testing with Supertest*). \`server.js\` owns process-level concerns: signal handlers, graceful shutdown, clustering.

### Module singletons vs injection

ES modules are evaluated once and cached, so \`import { db } from "./db.js"\` gives every importer the same instance. That is convenient but makes tests reach for module mocking (\`vi.mock\`, \`mock.module\`) and creates hidden ordering constraints (the pool connects at import time). Passing dependencies explicitly removes import-time side effects and makes the dependency graph visible in one place, the composition root.

### Request-scoped context

Some data (request ID, current user, transaction) is needed deep in services. Passing it as arguments is explicit; \`AsyncLocalStorage\` from \`node:async_hooks\` offers implicit request-scoped context that survives \`await\`, commonly used for logging correlation IDs.`,

  mistakes: [
    {
      title: "Passing req and res into services",
      explanation: "Services become tied to HTTP, impossible to reuse from jobs or other transports, and hard to test.",
      wrong: { language: "javascript", code: `async function createUser(req, res) {\n  const user = await db.insert(req.body);\n  res.status(201).json(user);\n}` },
      right: { language: "javascript", code: `// service\nasync function createUser(input) { return userRepo.insert(input); }\n// controller\nres.status(201).json(await users.createUser(res.locals.valid.body));` },
    },
    {
      title: "Reading process.env all over the codebase",
      explanation: "Scattered `process.env.X` reads defer failures to runtime, hide required configuration, and return strings where numbers are expected.",
      wrong: { language: "javascript", code: `const limit = process.env.RATE_LIMIT; // "100" (string) or undefined` },
      right: { language: "javascript", code: `import { config } from "./config.js";\nconst limit = config.RATE_LIMIT; // validated number` },
    },
    {
      title: "Calling listen inside app.js",
      explanation: "Importing the app in tests opens a real port and the process never exits. Export the app (or factory) and listen in `server.js`.",
    },
    {
      title: "Over-layering tiny apps",
      explanation: "A three-route internal tool doesn't need repositories, services and DI. Introduce layers when duplication or testing pain appears; keep the dependency direction rule from day one.",
    },
  ],

  bestPractices: [
    "Separate `createApp(deps)` from `server.js`; only the composition root creates infrastructure and listens.",
    "Keep services free of Express types; throw domain errors and map them to HTTP at the edge.",
    "Prefer feature folders for medium and large apps; colocate schemas and tests with the feature.",
    "Validate configuration once at startup and fail fast.",
    "Inject time, randomness and external clients so tests are deterministic.",
  ],

  interview: [
    {
      question: "How would you structure a large Express application?",
      answer: "Feature modules each containing routes, controller, service, repository and schemas; shared infrastructure in a core folder; an app factory that receives dependencies; a composition root that validates config, builds infrastructure and starts the server. Dependencies flow inward and services don't know about HTTP.",
      level: "intermediate",
    },
    {
      question: "What is the difference between a controller and a service?",
      answer: "A controller translates between HTTP and the application: it reads validated input, calls services, and chooses status codes and response shapes. A service implements business rules and orchestration independent of transport, so it can be reused by jobs, CLIs or other APIs.",
      level: "beginner",
    },
    {
      question: "Why inject dependencies instead of importing singletons?",
      answer: "Explicit dependencies make the graph visible, remove import-time side effects, and allow substituting fakes in tests without module mocking. They also allow different configurations (two databases, a different clock) in the same process.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "user-service",
      title: "A testable service with injected dependencies",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createUserService({ repo, clock })\` returning \`{ register(input) }\` (async).

- \`repo\` has \`findByEmail(email)\` (async, returns user or null) and \`insert(user)\` (async, returns the stored user).
- \`register({ email, name })\` lowercases and trims the email. If a user with that email exists, throw an error with \`name = "ConflictError"\`.
- Otherwise insert \`{ email, name, createdAt: clock.now() }\` and return the result of \`insert\`.
- The service must not reference any global state.`,
      requirements: ["Normalise email", "ConflictError on duplicates", "Use injected clock"],
      input: `register({ email: " Ada@Example.com ", name: "Ada" })`,
      expectedOutput: `{ email: "ada@example.com", name: "Ada", createdAt: "T0" }`,
      starter: `function createUserService({ repo, clock }) {
  return {
    async register(input) {
      return repo.insert(input);
    },
  };
}
`,
      hints: [
        "Normalise with `input.email.trim().toLowerCase()`.",
        "Create the error with `const e = new Error(...); e.name = \"ConflictError\"; throw e;`.",
        "Tests build their own in-memory repo; only call the methods described.",
      ],
      tests: [
        {
          description: "registers with normalised email and injected time",
          call: `(async () => { const store = []; const repo = { findByEmail: async (e) => store.find((u) => u.email === e) ?? null, insert: async (u) => (store.push(u), u) }; const s = createUserService({ repo, clock: { now: () => "T0" } }); return s.register({ email: " Ada@Example.com ", name: "Ada" }); })()`,
          expected: { email: "ada@example.com", name: "Ada", createdAt: "T0" },
        },
        {
          description: "duplicate email (case-insensitive) throws ConflictError",
          call: `(async () => { const store = [{ email: "ada@example.com" }]; const repo = { findByEmail: async (e) => store.find((u) => u.email === e) ?? null, insert: async (u) => (store.push(u), u) }; const s = createUserService({ repo, clock: { now: () => "T0" } }); try { await s.register({ email: "ADA@example.com", name: "x" }); return "no error"; } catch (e) { return e.name; } })()`,
          expected: "ConflictError",
        },
        {
          description: "does not insert on conflict",
          call: `(async () => { let inserts = 0; const repo = { findByEmail: async () => ({}), insert: async (u) => (inserts++, u) }; const s = createUserService({ repo, clock: { now: () => 1 } }); try { await s.register({ email: "a@b.c", name: "x" }); } catch {} return inserts; })()`,
          expected: 0,
          hidden: true,
        },
      ],
      solution: `function createUserService({ repo, clock }) {
  return {
    async register({ email, name }) {
      const normalised = email.trim().toLowerCase();
      if (await repo.findByEmail(normalised)) {
        const err = new Error("Email already registered");
        err.name = "ConflictError";
        throw err;
      }
      return repo.insert({ email: normalised, name, createdAt: clock.now() });
    },
  };
}`,
      explanation: "Because the repository and clock are injected, each test builds exactly the world it needs in a few lines, with no database, no HTTP and no time-dependent assertions. The controller later maps `ConflictError` to 409.",
    },
    {
      kind: "self-check",
      id: "refactor-plan",
      title: "Refactor a fat handler into layers",
      difficulty: "hard",
      language: "javascript",
      prompt: "Take the *Before: everything in the handler* example from this lesson and refactor it into `orders.routes.js`, `orders.controller.js`, `orders.service.js` and `orders.repository.js`, plus the wiring in `app.js`/`server.js`. Keep the transaction semantics.",
      requirements: ["Validation middleware on the route", "Service owns the transaction and rules", "Repository owns SQL", "Domain error mapped to 409"],
      hints: ["Give the repository a `withTransaction(fn)` helper that passes a transactional repo to `fn`.", "The service throws `OutOfStockError`; the error handler maps it."],
      checklist: [
        "No SQL appears outside the repository file",
        "The service never references `req`, `res` or status codes",
        "The transaction (BEGIN/COMMIT/ROLLBACK) wraps stock checks and the insert atomically",
        "`createApp` receives the service as an argument and does not call `listen`",
        "A unit test for the out-of-stock rule can run without a database",
      ],
      solution: `// orders.repository.js
export const createOrderRepo = (pool) => ({
  async withTransaction(fn) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(txRepo(client));
      await client.query("COMMIT");
      return result;
    } catch (e) { await client.query("ROLLBACK"); throw e; }
    finally { client.release(); }
  },
});
const txRepo = (c) => ({
  lockStock: async (sku) => (await c.query("SELECT stock FROM products WHERE sku=$1 FOR UPDATE", [sku])).rows[0]?.stock ?? 0,
  decrement: (sku, qty) => c.query("UPDATE products SET stock = stock - $1 WHERE sku = $2", [qty, sku]),
  insertOrder: async (userId) => (await c.query("INSERT INTO orders (user_id) VALUES ($1) RETURNING *", [userId])).rows[0],
});

// orders.service.js
export const createOrderService = ({ orderRepo }) => ({
  place: (userId, { items }) => orderRepo.withTransaction(async (tx) => {
    for (const it of items) if ((await tx.lockStock(it.sku)) < it.qty) throw new OutOfStockError(it.sku);
    for (const it of items) await tx.decrement(it.sku, it.qty);
    return tx.insertOrder(userId);
  }),
});

// orders.routes.js
export const ordersRouter = ({ orders }) => Router()
  .post("/", requireAuth, validate({ body: CreateOrder }), async (req, res) => {
    res.status(201).json(await orders.place(res.locals.user.id, res.locals.valid.body));
  });`,
      explanation: "The repository exposes a transaction boundary without leaking SQL; the service expresses the rule in domain terms and can be tested with a fake `withTransaction`; the route only wires middleware and HTTP status.",
    },
  ],

  quiz: [
    {
      id: "q-layer-for-rule",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "\"A customer may have at most 3 open support tickets\" belongs in which layer?",
      options: ["Route", "Controller", "Service", "Repository"],
      answer: 2,
      explanation: "It is a business rule, independent of HTTP and of how tickets are stored.",
    },
    {
      id: "q-app-factory",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are benefits of `createApp(deps)` without `listen`? (Select all that apply)",
      options: ["Tests can inject fake services", "Supertest can bind to an ephemeral port", "It makes requests faster", "server.js can own signal handling and shutdown"],
      answers: [0, 1, 3],
      explanation: "The factory pattern is about testability and separation of process concerns, not raw performance.",
    },
    {
      id: "q-service-http",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A service should throw `HttpError(404)` when a record is missing.",
      answer: false,
      explanation: "Services throw domain errors (`NotFoundError`); mapping to HTTP status codes happens at the edge so the service can be reused by non-HTTP callers.",
    },
    {
      id: "q-config",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "An app starts successfully but the first payment request fails with `Invalid API key: undefined`. Which practice would have caught this earlier?",
      options: ["Using feature folders", "Validating configuration with a schema at startup", "Adding more logging", "Using app.locals"],
      answer: 1,
      explanation: "Validating env at startup makes missing configuration a boot-time crash with a clear message.",
    },
    {
      id: "q-folders",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the main advantage of feature-based folders over layer-based folders?",
      options: ["Fewer files", "Everything for one capability is colocated, improving cohesion and ownership", "Express requires it", "It removes the need for services"],
      answer: 1,
      explanation: "Feature folders keep related routes, logic, data access and tests together.",
    },
  ],

  recap: [
    "Routes → controllers → services → repositories; dependencies point inward.",
    "Controllers translate HTTP; services hold business rules without Express types; repositories hold queries.",
    "`createApp(deps)` builds the app; `server.js` is the composition root that creates infrastructure and listens.",
    "Inject dependencies (including clock and IDs) to make tests fast and deterministic.",
    "Validate configuration once at startup and fail fast.",
  ],

  flashcards: [
    { id: "fc-root", kind: "definition", front: "Composition root", back: "The single place (e.g. server.js) where concrete dependencies are created and wired together." },
    { id: "fc-controller", kind: "concept", front: "Controller responsibilities?", back: "Read validated input, call a service, choose status and response shape. No business rules or SQL." },
    { id: "fc-domain-errors", kind: "interview", front: "Where are domain errors mapped to HTTP?", back: "At the edge: the controller or, better, the central error handler." },
    { id: "fc-feature", kind: "concept", front: "Feature folder contents?", back: "routes, controller, service, repository, schemas and tests for one capability." },
  ],

  references: [
    { label: "Express: Application structure FAQ", url: "https://expressjs.com/en/starter/faq.html" },
    { label: "Node.js: AsyncLocalStorage", url: "https://nodejs.org/api/async_context.html#class-asynclocalstorage" },
    { label: "Node.js: --env-file", url: "https://nodejs.org/api/cli.html#--env-filefile" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const buildingApis: Module = {
  slug: "building-apis",
  title: "Building Real APIs: Validation, Views and Structure",
  level: "intermediate",
  introduction: "With routing and middleware in place, this module covers what turns a demo into a maintainable application: validating every input at the edge with Zod, serving static assets and server-rendered HTML safely, and organising code into layers with explicit dependencies so it stays testable as it grows.",
  objectives: [
    "Validate params, query and body with schemas and a reusable middleware",
    "Serve static files with correct caching and render templates without XSS",
    "Structure an app into routes, controllers, services and repositories",
    "Wire dependencies through an app factory and a composition root",
  ],
  lessons: [validationWithZod, staticFilesAndTemplating, structuringLargerApps],
  quiz: [
    {
      id: "m3-trust",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Where is the trust boundary for input validation in a web API?",
      options: ["The browser", "The API server", "The database", "The CDN"],
      answer: 1,
      explanation: "Only the server is under your control for every request.",
    },
    {
      id: "m3-query-readonly",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After upgrading to Express 5, `req.query = schema.parse(req.query)` throws `TypeError: Cannot set property query`. Fix?",
      options: ["Use `req.params` instead", "Store the parsed result in `res.locals` (or another property)", "Downgrade body-parser", "Call `app.set('query parser', false)`"],
      answer: 1,
      explanation: "`req.query` is a getter in Express 5.",
    },
    {
      id: "m3-raw",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Template engines escape output by default; raw output tags exist for trusted HTML.",
      answer: true,
      explanation: "Escaped-by-default output is the main XSS defence in server-rendered apps.",
    },
    {
      id: "m3-layers",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A nightly job must import orders using the same rules as `POST /orders`. What design makes this easy?",
      options: ["Call the HTTP endpoint from the job", "Business rules in a service with injected dependencies, used by both the controller and the job", "Copy the handler code into the job", "Put the rules in middleware"],
      answer: 1,
      explanation: "Transport-independent services are reusable from any entry point.",
    },
    {
      id: "m3-static-cache",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which files should get `Cache-Control: public, max-age=31536000, immutable`?",
      options: ["index.html", "Content-hashed bundles like app.3f9a1c.js", "API JSON responses", "Every file in public/"],
      answer: 1,
      explanation: "Only URLs that change whenever content changes can be cached forever.",
    },
  ],
  assignment: {
    title: "Refactor the notes API into a layered, validated app",
    brief: "Restructure your notes API into feature modules with Zod validation, an app factory and a small server-rendered admin page.",
    requirements: [
      "Feature folder `modules/notes` with routes, controller, service, repository (in-memory) and schemas",
      "Zod schemas for params, query (pagination, tag filter) and body; a `validate` middleware storing results in `res.locals.valid`",
      "`createApp({ services, logger })` with no `listen`; `server.js` validates env with Zod and starts the server",
      "An `/admin/notes` page rendered with a template engine that displays user-written note titles safely",
    ],
    acceptanceCriteria: [
      "Invalid input returns 400 with a list of issues and paths",
      "Unknown body keys never reach the repository",
      "The service can be unit-tested with a fake repository and fixed clock",
      "A note titled `<script>alert(1)</script>` renders as text on the admin page",
    ],
    stretchGoals: ["Serve a built frontend from `/assets` with immutable caching and an SPA fallback"],
  },
  summary: [
    "Validate every input at the edge with schemas; pass only parsed data inward.",
    "express.static and res.render provide safe defaults; escaping and caching choices still matter.",
    "Layered architecture separates HTTP, business rules and data access.",
    "App factories and composition roots make dependencies explicit and tests simple.",
  ],
};

export default buildingApis;
