import type { Lesson } from "@/types/content";

const restApiAndRouting: Lesson = {
  slug: "rest-api-and-routing",
  title: "REST API Development and Routing",
  level: "intermediate",
  minutes: 45,
  summary: "Design REST APIs (resources, methods, status codes, idempotency, pagination, validation, versioning), build a router from scratch, and use Express 5 routing with its new path syntax and modular routers.",
  objectives: [
    "Model an API as resources with correct methods, status codes and headers",
    "Explain idempotency and safe methods, and make POST retries safe with idempotency keys",
    "Implement method + path routing with parameters, 404 and 405 handling",
    "Use Express 5 routers and the path-to-regexp v8 syntax (`/*splat`, `{/:optional}`)",
  ],
  keyConcepts: ["Resources and representations", "HTTP methods and idempotency", "Status codes", "Location header", "Pagination (offset vs cursor)", "Input validation", "API versioning", "Route matching", "Route params", "405 + Allow", "express.Router", "path-to-regexp v8"],

  what: `**REST** (Representational State Transfer) is an architectural style for HTTP APIs. In practice, a "REST API" means:

- The API exposes **resources** identified by URLs (\`/users\`, \`/users/42\`, \`/users/42/orders\`).
- Clients act on them with standard **HTTP methods**: \`GET\` reads, \`POST\` creates, \`PUT\` replaces, \`PATCH\` partially updates, \`DELETE\` removes.
- Responses use meaningful **status codes** and **headers** (\`201 Created\` + \`Location\`, \`404\`, \`409\`, \`Cache-Control\`).
- Each request is **stateless**: it carries everything the server needs (including credentials), so any instance can serve it.

**Routing** is the server-side mechanism that maps an incoming *method + path* to the handler for that resource, extracting **parameters** such as \`:id\` along the way.`,

  why: `A predictable API is cheaper for everyone. Clients (web, mobile, partners) can reuse HTTP knowledge instead of reading bespoke docs, and the infrastructure in between already understands the semantics:

- Caches and CDNs cache \`GET\` responses but never \`POST\`.
- Proxies, SDKs and browsers **retry** idempotent requests (\`GET\`, \`PUT\`, \`DELETE\`) after network failures, so those must be safe to repeat.
- Monitoring dashboards split errors by status class: \`4xx\` means "client's fault", \`5xx\` means "page the on-call engineer". Returning \`200 { "error": ... }\` hides outages.
- Unbounded list endpoints (\`GET /orders\` returning a million rows) are a common cause of memory spikes and timeouts; pagination is part of the API contract.

Routing done badly causes its own bugs: routes shadowing each other, \`404\` where \`405\` is correct, and parameters that are not validated before hitting the database.`,

  how: `A request flows through three decisions:

1. **Route matching.** The router compares \`req.method\` and the URL's \`pathname\` with registered patterns, in registration order (Express) or by specificity (radix-tree routers like Fastify's find-my-way). Pattern segments like \`:id\` capture values into \`params\`; the query string is parsed separately into \`query\`.
2. **Validation.** Params, query and body are untrusted strings/JSON. They are parsed and checked against a schema (Zod, Valibot, JSON Schema) and rejected with \`400\` or \`422\` before any business logic runs.
3. **Handling and response.** The handler calls the service layer and maps the result to a status code, headers and a JSON body.

If no route matches the path, the answer is \`404 Not Found\`. If the path exists but not for that method (\`DELETE /users\`), the correct answer is \`405 Method Not Allowed\` with an \`Allow\` header listing the supported methods.`,

  subtopics: [
    {
      title: "Resources, URLs and methods",
      body: `Use **nouns** for resources and let the method carry the verb:

| Method | Path | Meaning | Success status |
|---|---|---|---|
| \`GET\` | \`/articles\` | List (filtered, paginated) | \`200\` |
| \`POST\` | \`/articles\` | Create | \`201\` + \`Location: /articles/7\` |
| \`GET\` | \`/articles/7\` | Read one | \`200\` (\`404\` if missing) |
| \`PUT\` | \`/articles/7\` | Replace entirely | \`200\` or \`204\` |
| \`PATCH\` | \`/articles/7\` | Partial update | \`200\` |
| \`DELETE\` | \`/articles/7\` | Remove | \`204\` |
| \`GET\` | \`/articles/7/comments\` | Sub-collection | \`200\` |

Avoid \`/getArticles\` or \`/articles/7/delete\`. Actions that do not fit CRUD can be modelled as sub-resources (\`POST /orders/9/cancellation\`) or, pragmatically, \`POST /orders/9/cancel\`.`,
    },
    {
      title: "Safe and idempotent methods",
      body: `- **Safe** methods (\`GET\`, \`HEAD\`, \`OPTIONS\`) must not change server state.
- **Idempotent** methods (\`GET\`, \`HEAD\`, \`PUT\`, \`DELETE\`, \`OPTIONS\`) have the same effect whether sent once or many times. Deleting an already-deleted article leaves the same state (a second call may return \`404\`, which is fine: idempotency is about *state*, not the response).
- \`POST\` is neither; \`PATCH\` is not guaranteed to be idempotent (\`{ "op": "increment" }\` is not).

Network failures make clients retry. To make \`POST /payments\` safe to retry, accept an **\`Idempotency-Key\`** header: store the key with the result of the first request and return the stored result for repeats instead of charging twice.`,
    },
    {
      title: "Status codes you will actually use",
      body: `| Code | Use it when |
|---|---|
| \`200 OK\` | Successful read or update with a body |
| \`201 Created\` | Resource created; include \`Location\` |
| \`202 Accepted\` | Work queued, will complete later |
| \`204 No Content\` | Success, no body (\`DELETE\`) |
| \`304 Not Modified\` | Conditional GET, ETag matched |
| \`400 Bad Request\` | Malformed syntax (invalid JSON, wrong types) |
| \`401 Unauthorized\` | Missing or invalid credentials |
| \`403 Forbidden\` | Authenticated but not allowed |
| \`404 Not Found\` | No such resource (or hide existence) |
| \`405 Method Not Allowed\` | Path exists, method does not; send \`Allow\` |
| \`409 Conflict\` | State conflict (duplicate email, version mismatch) |
| \`415 Unsupported Media Type\` | Wrong \`Content-Type\` |
| \`422 Unprocessable Content\` | Well-formed but fails validation rules |
| \`429 Too Many Requests\` | Rate limited; send \`Retry-After\` |
| \`500\` / \`503\` | Bug / temporarily unavailable |

Return a consistent error body, ideally **RFC 9457 Problem Details** (\`application/problem+json\` with \`type\`, \`title\`, \`status\`, \`detail\`).`,
    },
    {
      title: "Pagination, filtering and sorting",
      body: `**Offset pagination** (\`?limit=20&offset=40\`) is simple and allows jumping to page N, but deep offsets are slow (the database still scans skipped rows) and items shift when rows are inserted. **Cursor (keyset) pagination** (\`?limit=20&cursor=eyJpZCI6NDB9\`) returns items *after* the last seen key (\`WHERE id > 40 ORDER BY id LIMIT 20\`), stays fast at any depth and is stable under inserts. Either way, **cap \`limit\`** (e.g. max 100), return a \`nextCursor\` or links, and whitelist sortable/filterable fields instead of passing them straight into SQL.`,
    },
    {
      title: "Validation and versioning",
      body: `Validate at the edge with a schema and reject unknown or invalid input before it reaches services. Parse, don't just check: convert \`"42"\` to a number once and pass typed values inward.

Version when you must make a **breaking** change (removing or renaming fields, changing types or semantics). Common strategies: a path prefix (\`/v1/users\`, the most visible and cache-friendly), a header (\`Accept: application/vnd.acme.v2+json\`), or date-based versions (\`Api-Version: 2025-06-01\`). Additive changes (new optional fields, new endpoints) do not need a new version if clients ignore unknown fields.`,
    },
    {
      title: "Express 5 routing and path syntax",
      body: `Express 5 (the npm \`latest\` since v5.1, March 2025) upgraded to **path-to-regexp v8**, which changes path strings:

| Express 4 | Express 5 | Notes |
|---|---|---|
| \`/files/*\` | \`/files/*splat\` | Wildcards must be named; \`req.params.splat\` is an **array** of segments |
| \`/:id?\` | \`{/:id}\` | Optional parts use braces |
| \`/user(s)?\` | \`/user{s}\` | No regex groups in strings; use a RegExp route if needed |
| \`/*\` (match all) | \`/{*splat}\` | Brace form also matches the root \`/\` |

Other routing-related changes: \`req.query\` is a read-only getter and uses the simple query parser by default (\`?a[b]=1\` is no longer turned into a nested object unless you set \`"query parser": "extended"\`); \`req.body\` is \`undefined\` unless a body parser ran; \`app.del()\` is gone (use \`app.delete()\`).

Split routes into modules with \`express.Router()\` and mount them: \`app.use("/v1/users", usersRouter)\`. Use \`Router({ mergeParams: true })\` when a nested router needs the parent's params.`,
      code: {
        language: "javascript",
        filename: "routes/users.mjs",
        code: `import { Router } from "express";

export const users = Router();

users.get("/", listUsers);              // GET /v1/users
users.post("/", createUser);            // POST /v1/users
users.get("/:id", getUser);             // GET /v1/users/42
users.get("/:id/avatar{.:ext}", avatar);// /v1/users/42/avatar or /avatar.png
users.get("/:id/files/*path", file);    // req.params.path = ["a", "b.txt"]

// app.mjs
// app.use("/v1/users", users);`,
      },
    },
  ],

  syntax: {
    body: "A small REST resource in Express 5 with the conventional status codes:",
    code: {
      language: "javascript",
      filename: "app.mjs",
      code: `import express from "express";

const app = express();
app.use(express.json({ limit: "100kb" }));   // sets req.body for JSON requests

app.get("/v1/articles", async (req, res) => {
  const limit = Math.min(Number(req.query.limit ?? 20), 100);
  res.json(await articles.list({ limit, cursor: req.query.cursor }));
});

app.post("/v1/articles", async (req, res) => {
  const input = ArticleInput.parse(req.body);          // schema validation (e.g. Zod)
  const article = await articles.create(input);
  res.status(201).location(\`/v1/articles/\${article.id}\`).json(article);
});

app.delete("/v1/articles/:id", async (req, res) => {
  await articles.remove(req.params.id);
  res.sendStatus(204);
});

app.listen(3000);`,
    },
  },

  examples: [
    {
      id: "router-from-scratch",
      title: "A router from scratch: params, 404 and 405",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function createRouter() {
  const routes = [];
  return {
    add(method, pattern, handler) {
      routes.push({ method, parts: pattern.split("/").filter(Boolean), handler });
    },
    handle(method, url) {
      const { pathname, searchParams } = new URL(url, "http://localhost");
      const segments = pathname.split("/").filter(Boolean);
      const allowed = [];
      for (const route of routes) {
        if (route.parts.length !== segments.length) continue;
        const params = {};
        const ok = route.parts.every((part, i) => {
          if (part.startsWith(":")) { params[part.slice(1)] = decodeURIComponent(segments[i]); return true; }
          return part === segments[i];
        });
        if (!ok) continue;
        if (route.method !== method) { allowed.push(route.method); continue; }
        return route.handler({ params, query: Object.fromEntries(searchParams) });
      }
      if (allowed.length) return { status: 405, headers: { allow: allowed.join(", ") } };
      return { status: 404 };
    },
  };
}

const router = createRouter();
router.add("GET", "/users", ({ query }) => ({ status: 200, body: { page: Number(query.page ?? 1) } }));
router.add("POST", "/users", () => ({ status: 201 }));
router.add("GET", "/users/:id", ({ params }) => ({ status: 200, body: { id: params.id } }));

console.log(router.handle("GET", "/users?page=3"));
console.log(router.handle("GET", "/users/ada%20l"));
console.log(router.handle("DELETE", "/users"));
console.log(router.handle("GET", "/teams"));`,
      expectedOutput: `{ status: 200, body: { page: 3 } }
{ status: 200, body: { id: 'ada l' } }
{ status: 405, headers: { allow: 'GET, POST' } }
{ status: 404 }`,
      explanation: "This is the essence of every router: split the path into segments, compare literal segments, capture `:param` segments (URL-decoded) and parse the query separately. Collecting the methods of routes whose *path* matched lets the router answer `405` with an `Allow` header instead of a misleading `404`. Production routers compile patterns into regexes or a radix tree so lookup does not scan every route.",
    },
    {
      id: "idempotency-key",
      title: "Making POST retries safe with an Idempotency-Key",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const payments = [];
const idempotencyStore = new Map(); // in production: Redis or a DB table with a TTL

async function createPayment(req) {
  const key = req.headers["idempotency-key"];
  if (key && idempotencyStore.has(key)) {
    const saved = idempotencyStore.get(key);
    if (saved.fingerprint !== JSON.stringify(req.body)) {
      return { status: 422, body: { error: "Idempotency-Key reused with a different body" } };
    }
    return { ...saved.response, replayed: true };
  }
  const payment = { id: payments.length + 1, amount: req.body.amount };
  payments.push(payment);
  const response = { status: 201, body: payment };
  if (key) idempotencyStore.set(key, { fingerprint: JSON.stringify(req.body), response });
  return response;
}

const req = { headers: { "idempotency-key": "k-123" }, body: { amount: 50 } };
console.log(await createPayment(req));
console.log(await createPayment(req)); // client retried after a timeout
console.log(await createPayment({ headers: { "idempotency-key": "k-123" }, body: { amount: 99 } }));
console.log("payments stored:", payments.length);`,
      expectedOutput: `{ status: 201, body: { id: 1, amount: 50 } }
{ status: 201, body: { id: 1, amount: 50 }, replayed: true }
{ status: 422, body: { error: 'Idempotency-Key reused with a different body' } }
payments stored: 1`,
      explanation: "The retry returns the original response instead of charging twice; reusing the key with a different payload is rejected as a client bug. Real implementations also handle the race where two identical requests arrive concurrently (insert the key first with a unique constraint, mark it \"in progress\", and return `409` to the second).",
    },
    {
      id: "cursor-pagination",
      title: "Advanced: cursor pagination with an opaque cursor",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const rows = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, title: "post " + (i + 1) }));

const encode = (obj) => btoa(JSON.stringify(obj));
const decode = (s) => JSON.parse(atob(s));

function listPosts({ limit = "3", cursor } = {}) {
  const n = Math.min(Math.max(Number.parseInt(limit, 10) || 3, 1), 100);
  const afterId = cursor ? decode(cursor).id : 0;
  // SQL equivalent: SELECT * FROM posts WHERE id > $1 ORDER BY id LIMIT $2 + 1
  const page = rows.filter((r) => r.id > afterId).slice(0, n + 1);
  const hasMore = page.length > n;
  const data = page.slice(0, n);
  return { data: data.map((r) => r.id), nextCursor: hasMore ? encode({ id: data.at(-1).id }) : null };
}

let res = listPosts({ limit: "3" });
console.log(res);
res = listPosts({ limit: "3", cursor: res.nextCursor });
console.log(res.data, decode(res.nextCursor));
res = listPosts({ limit: "3", cursor: res.nextCursor });
console.log(res);`,
      expectedOutput: `{ data: [ 1, 2, 3 ], nextCursor: 'eyJpZCI6M30=' }
[ 4, 5, 6 ] { id: 6 }
{ data: [ 7 ], nextCursor: null }`,
      explanation: "Fetching `limit + 1` rows tells you whether another page exists without a `COUNT(*)`. The cursor is opaque (base64 JSON), so you can change its contents later without breaking clients. Because the query is `WHERE id > last`, it uses the primary-key index and stays fast on page 10,000, unlike `OFFSET 200000`.",
    },
    {
      id: "express-modular-api",
      title: "Real-world: a versioned Express 5 API with modular routers (Node only)",
      level: "real-world",
      language: "javascript",
      filename: "src/app.mjs",
      code: `import express from "express";
import { z } from "zod";

const ArticleInput = z.object({ title: z.string().min(1).max(200), body: z.string() });
const db = new Map();
let nextId = 1;

const articles = express.Router();

articles.get("/", (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  res.json({ data: [...db.values()].slice(0, limit) });
});

articles.post("/", (req, res) => {
  const parsed = ArticleInput.safeParse(req.body);
  if (!parsed.success) {
    return res.status(422).json({ title: "Validation failed", issues: parsed.error.issues.map((i) => i.path.join(".")) });
  }
  const article = { id: nextId++, ...parsed.data };
  db.set(article.id, article);
  res.status(201).location(\`/v1/articles/\${article.id}\`).json(article);
});

articles.get("/:id", (req, res) => {
  const article = db.get(Number(req.params.id));
  if (!article) return res.status(404).json({ title: "Not Found" });
  res.json(article);
});

// Comments nested under an article need the parent's :id
const comments = express.Router({ mergeParams: true });
comments.get("/", (req, res) => res.json({ articleId: req.params.id, data: [] }));
articles.use("/:id/comments", comments);

const app = express();
app.use(express.json({ limit: "100kb" }));
app.use("/v1/articles", articles);
app.listen(3000);

// $ curl -s -X POST localhost:3000/v1/articles -H 'content-type: application/json' -d '{"title":""}'
// {"title":"Validation failed","issues":["title","body"]}
// $ curl -s -X POST localhost:3000/v1/articles -H 'content-type: application/json' -d '{"title":"Hi","body":"..."}'
// {"id":1,"title":"Hi","body":"..."}
// $ curl -s localhost:3000/v1/articles/1/comments
// {"articleId":"1","data":[]}`,
      explanation: "Routers keep each resource in its own module, mounted under a version prefix. Validation happens at the edge and returns `422` with the failing fields. `mergeParams: true` is required for the nested router to see `:id`; without it `req.params.id` would be `undefined`. Note that params are always strings: convert them explicitly.",
    },
  ],

  internals: `### How Express matches routes

Express keeps a **stack** of layers (middleware and routes) in registration order. For each request it walks the stack, testing each layer's compiled regular expression against the path. path-to-regexp v8 compiles \`/users/:id\` into roughly \`^/users/([^/]+?)/?$\` (case-insensitive and trailing-slash tolerant by default). The first matching route for the method handles the request; calling \`next()\` continues the walk. Because matching is linear and order-dependent, \`/users/me\` must be registered **before** \`/users/:id\`.

Path-to-regexp v8 removed regex features inside path strings partly for **security**: some v0.1.x/v6 patterns could compile into regexes with catastrophic backtracking (ReDoS, CVE-2024-45296). The new syntax is deliberately limited.

### Radix-tree routers

Fastify (find-my-way) and many Go routers build a **radix tree** of path segments, so lookup cost depends on path length, not on the number of routes, and static segments win over parameters regardless of registration order.

### Statelessness and scaling

Because each request carries its own credentials and state lives in databases/caches, any instance behind the load balancer can serve any request. In-process state (a \`Map\` of sessions, an in-memory idempotency store) breaks this the moment you run a second instance; that is why the examples' stores become Redis or a table in production.`,

  mistakes: [
    {
      title: "Registering a parameter route before a static one",
      explanation: "Express matches in order, so `/users/:id` captures `/users/me` with `id = \"me\"`.",
      wrong: { language: "javascript", code: `app.get("/users/:id", getUser);\napp.get("/users/me", getMe);    // never reached` },
      right: { language: "javascript", code: `app.get("/users/me", getMe);\napp.get("/users/:id", getUser);` },
    },
    {
      title: "Returning 200 with an error body",
      explanation: "`res.json({ error: \"not found\" })` sends 200. Clients, caches and monitoring then treat failures as successes. Set the proper status code.",
      wrong: { language: "javascript", code: `if (!user) return res.json({ error: "not found" });` },
      right: { language: "javascript", code: `if (!user) return res.status(404).json({ title: "Not Found" });` },
    },
    {
      title: "Using Express 4 wildcard syntax in Express 5",
      explanation: "Unnamed wildcards and `?` optionals throw `TypeError: Missing parameter name` at startup with path-to-regexp v8.",
      wrong: { language: "javascript", code: `app.get("/assets/*", serve);\napp.get("/posts/:page?", list);` },
      right: { language: "javascript", code: `app.get("/assets/*file", serve);   // req.params.file is an array\napp.get("/posts{/:page}", list);` },
    },
    {
      title: "Unbounded list endpoints",
      explanation: "`GET /orders` that returns every row works in development and falls over in production. Always paginate with a capped `limit`.",
    },
    {
      title: "Trusting params and query types",
      explanation: "`req.params.id` and `req.query.limit` are strings (or arrays/undefined for query). `\"10\" + 1` is `\"101\"`. Parse and validate them with a schema.",
    },
  ],

  bestPractices: [
    "Name resources with plural nouns; let HTTP methods express the action.",
    "Return precise status codes: 201 + Location on create, 204 on delete, 405 + Allow for wrong methods, 422 for validation errors.",
    "Use a consistent error format such as RFC 9457 Problem Details.",
    "Paginate every collection with a capped limit; prefer cursor pagination for large or fast-changing data.",
    "Validate params, query and body with a schema at the edge; pass typed values inward.",
    "Support `Idempotency-Key` on POST endpoints that create money-moving or otherwise non-repeatable effects.",
    "Version only for breaking changes; make additive changes backwards compatible.",
    "Group routes per resource with `express.Router()` and mount them under a version prefix.",
  ],

  interview: [
    {
      question: "What is the difference between PUT and PATCH, and which is idempotent?",
      answer: "PUT replaces the whole resource with the representation in the body; sending it twice leaves the same state, so it is idempotent. PATCH applies a partial modification; it can be idempotent (setting a field) but is not guaranteed to be (incrementing a counter, appending to a list), so clients and proxies must not assume it is safe to retry.",
      level: "intermediate",
    },
    {
      question: "When would you return 404 versus 405?",
      answer: "404 when no resource exists at that path at all. 405 when the path identifies a resource but it does not support the method, e.g. DELETE /users when only GET and POST exist; the response must include an Allow header listing supported methods. Some APIs deliberately return 404 instead of 403 for resources the caller may not know exist.",
      level: "beginner",
    },
    {
      question: "Why is cursor pagination usually better than offset pagination for large tables?",
      answer: "OFFSET N forces the database to read and discard N rows, so deep pages get slower linearly, and concurrent inserts shift rows so items are duplicated or skipped between pages. Keyset/cursor pagination filters with WHERE key > last_seen ORDER BY key LIMIT n, which uses an index seek and gives stable results. The trade-off is that you cannot jump directly to page 500.",
      level: "advanced",
    },
    {
      question: "What changed in routing between Express 4 and Express 5?",
      answer: "Express 5 uses path-to-regexp v8: wildcards must be named (/*splat), optional segments use braces ({/:id}), regex characters in path strings are not supported, and wildcard params are arrays. req.query is a getter using the simple parser by default, req.body is undefined without a body parser, and rejected promises from async handlers are forwarded to error middleware automatically.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "match-route",
      title: "Match a route pattern",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`matchRoute(pattern, path)\` that returns an object of params if \`path\` matches \`pattern\`, or \`null\` otherwise.

- Segments starting with \`:\` capture a value (URL-decoded).
- Other segments must match exactly.
- A trailing slash on \`path\` is ignored (\`/users/\` matches \`/users\`).
- A query string on \`path\` is ignored.`,
      requirements: ["Return {} for a match without params", "Decode captured values", "Ignore trailing slash and query string", "Return null for different segment counts"],
      input: `matchRoute("/users/:id/posts/:postId", "/users/7/posts/hello%20world")`,
      expectedOutput: `{ id: '7', postId: 'hello world' }`,
      starter: `function matchRoute(pattern, path) {
  return pattern === path ? {} : null;
}
`,
      hints: [
        "Strip the query (`path.split(\"?\")[0]`) and split both strings on `/`, filtering out empty segments.",
        "Compare segment counts first, then loop: `:name` captures `decodeURIComponent(segment)`, anything else must be equal.",
      ],
      tests: [
        { description: "captures two params", call: `matchRoute("/users/:id/posts/:postId", "/users/7/posts/hello%20world")`, expected: { id: "7", postId: "hello world" } },
        { description: "static match returns {}", call: `matchRoute("/health", "/health")`, expected: {} },
        { description: "different literal returns null", call: `matchRoute("/users/:id", "/teams/1")`, expected: null },
        { description: "trailing slash and query ignored", call: `matchRoute("/users/:id", "/users/42/?expand=true")`, expected: { id: "42" } },
        { description: "extra segment returns null", call: `matchRoute("/users/:id", "/users/1/posts")`, expected: null, hidden: true },
      ],
      solution: `function matchRoute(pattern, path) {
  const split = (s) => s.split("/").filter(Boolean);
  const patternParts = split(pattern);
  const pathParts = split(path.split("?")[0]);
  if (patternParts.length !== pathParts.length) return null;
  const params = {};
  for (let i = 0; i < patternParts.length; i++) {
    const p = patternParts[i];
    if (p.startsWith(":")) params[p.slice(1)] = decodeURIComponent(pathParts[i]);
    else if (p !== pathParts[i]) return null;
  }
  return params;
}`,
      explanation: "Segment-by-segment comparison is how simple routers work. Filtering empty segments makes trailing slashes harmless (Express's default `strict: false` behaves the same), and decoding captured values gives handlers the real string. Production routers precompile patterns to avoid re-splitting on every request.",
    },
    {
      kind: "code",
      id: "router-405",
      title: "Router with 404, 405 and Allow",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createRouter()\` returning \`{ add(method, pattern, handler), handle(method, path) }\`.

- \`handle\` finds the first route whose method **and** pattern match and returns \`handler(params)\`.
- If no pattern matches the path at all, return \`{ status: 404 }\`.
- If patterns match the path but none for this method, return \`{ status: 405, allow: "GET, POST" }\` listing the matching routes' methods in registration order without duplicates.
- \`HEAD\` requests should be served by a \`GET\` route when no explicit \`HEAD\` route exists.

Pattern rules are the same as the previous exercise (\`:param\` segments).`,
      requirements: ["Match method and path", "Return 404 vs 405 correctly", "Build the Allow list in order without duplicates", "Fall back from HEAD to GET"],
      starter: `function createRouter() {
  const routes = [];
  return {
    add(method, pattern, handler) { routes.push({ method, pattern, handler }); },
    handle(method, path) {
      const route = routes.find((r) => r.method === method && r.pattern === path);
      return route ? route.handler({}) : { status: 404 };
    },
  };
}
`,
      hints: [
        "Write a helper that matches a pattern and returns params or null; then loop over all routes once.",
        "During the loop, collect methods of path-matching routes into an array (skip duplicates). For `HEAD`, try the loop with `HEAD` first, then with `GET`.",
      ],
      tests: [
        {
          description: "dispatches with params",
          call: `(() => { const r = createRouter(); r.add("GET", "/users/:id", (p) => ({ status: 200, id: p.id })); return r.handle("GET", "/users/9"); })()`,
          expected: { status: 200, id: "9" },
        },
        {
          description: "405 with Allow",
          call: `(() => { const r = createRouter(); r.add("GET", "/users", () => ({ status: 200 })); r.add("POST", "/users", () => ({ status: 201 })); r.add("GET", "/users", () => ({ status: 200 })); return r.handle("DELETE", "/users"); })()`,
          expected: { status: 405, allow: "GET, POST" },
        },
        {
          description: "404 for unknown path",
          call: `(() => { const r = createRouter(); r.add("GET", "/users", () => ({ status: 200 })); return r.handle("GET", "/teams"); })()`,
          expected: { status: 404 },
        },
        {
          description: "HEAD falls back to GET",
          call: `(() => { const r = createRouter(); r.add("GET", "/files/:name", (p) => ({ status: 200, name: p.name })); return r.handle("HEAD", "/files/a.txt"); })()`,
          expected: { status: 200, name: "a.txt" },
          hidden: true,
        },
      ],
      solution: `function createRouter() {
  const routes = [];
  const match = (pattern, path) => {
    const a = pattern.split("/").filter(Boolean);
    const b = path.split("?")[0].split("/").filter(Boolean);
    if (a.length !== b.length) return null;
    const params = {};
    for (let i = 0; i < a.length; i++) {
      if (a[i].startsWith(":")) params[a[i].slice(1)] = decodeURIComponent(b[i]);
      else if (a[i] !== b[i]) return null;
    }
    return params;
  };
  return {
    add(method, pattern, handler) { routes.push({ method, pattern, handler }); },
    handle(method, path) {
      const allow = [];
      const tryMethod = (m) => {
        for (const route of routes) {
          const params = match(route.pattern, path);
          if (!params) continue;
          if (!allow.includes(route.method)) allow.push(route.method);
          if (route.method === m) return route.handler(params);
        }
        return null;
      };
      const result = tryMethod(method) ?? (method === "HEAD" ? tryMethod("GET") : null);
      if (result) return result;
      return allow.length ? { status: 405, allow: allow.join(", ") } : { status: 404 };
    },
  };
}`,
      explanation: "Distinguishing \"no such path\" from \"wrong method\" requires remembering which routes matched the path. Node's `http` module and Express both answer `HEAD` with the `GET` handler (Node then drops the body). Returning `405` with `Allow` is required by RFC 9110 and helps clients and API explorers discover the interface.",
    },
  ],

  quiz: [
    {
      id: "q-idempotent",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which methods are idempotent according to HTTP semantics? (Select all that apply)",
      options: ["GET", "POST", "PUT", "DELETE", "PATCH"],
      answers: [0, 2, 3],
      explanation: "GET, HEAD, OPTIONS, PUT and DELETE are idempotent. POST is not, and PATCH is not guaranteed to be.",
      optionNotes: [null, "Two POSTs normally create two resources.", null, null, "PATCH can be idempotent for some payloads, but HTTP does not guarantee it."],
    },
    {
      id: "q-create-status",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "`POST /v1/orders` successfully creates order 81. What is the best response?",
      options: ["200 with the order", "201 with the order and `Location: /v1/orders/81`", "204 with no body", "202 Accepted"],
      answer: 1,
      explanation: "201 Created with a Location header pointing at the new resource is the standard. 202 is for work that will complete later.",
    },
    {
      id: "q-express5-wildcard",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After upgrading to Express 5, `app.get(\"/static/*\", handler)` throws at startup. What is the fix?",
      options: ["Use `/static/(.*)`", "Use `/static/*path` (named wildcard)", "Downgrade path-to-regexp", "Use `/static/**`"],
      answer: 1,
      explanation: "path-to-regexp v8 requires wildcards to be named; the captured value is an array of segments in `req.params.path`.",
    },
    {
      id: "q-route-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Routes are registered as `app.get(\"/users/:id\", a)` then `app.get(\"/users/me\", b)`. Which handler serves `GET /users/me`?",
      options: ["a, with req.params.id === \"me\"", "b", "Both, a then b", "Neither, it is ambiguous and returns 500"],
      answer: 0,
      explanation: "Express matches in registration order; the parameter route matches first and, unless it calls next(), b never runs.",
    },
    {
      id: "q-merge-params",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which Router option lets a nested router read params (like `:id`) defined in its parent's mount path?",
      accepted: ["mergeParams", "mergeParams: true"],
      explanation: "`express.Router({ mergeParams: true })` merges parent params into `req.params`.",
    },
  ],

  recap: [
    "Resources are nouns in URLs; methods are the verbs; status codes and headers carry the outcome.",
    "GET/PUT/DELETE are idempotent, POST is not; use Idempotency-Key to make POST retries safe.",
    "404 means no such path; 405 + Allow means wrong method.",
    "Paginate with capped limits; cursor pagination scales better than OFFSET.",
    "Validate everything at the edge; version only for breaking changes.",
    "Express 5 uses path-to-regexp v8: named wildcards (`/*splat`) and brace optionals (`{/:id}`).",
  ],

  flashcards: [
    { id: "fc-idempotent", kind: "definition", front: "Idempotent request?", back: "Sending it N times has the same effect on server state as sending it once (GET, PUT, DELETE)." },
    { id: "fc-405", kind: "concept", front: "Correct response for an unsupported method on an existing path?", back: "`405 Method Not Allowed` with an `Allow` header." },
    { id: "fc-express5-optional", kind: "syntax", front: "Express 5 syntax for an optional `:id` segment?", back: "`/posts{/:id}` (braces), replacing Express 4's `/posts/:id?`." },
    { id: "fc-cursor", kind: "interview", front: "Why cursor pagination?", back: "Index seek (`WHERE id > cursor`) stays fast at any depth and results are stable under inserts." },
    { id: "fc-route-order", kind: "mistake", front: "`/users/me` returns the user with id \"me\". Why?", back: "`/users/:id` was registered first; register static routes before parameter routes." },
  ],

  references: [
    { label: "RFC 9110: HTTP Semantics (methods and status codes)", url: "https://www.rfc-editor.org/rfc/rfc9110" },
    { label: "RFC 9457: Problem Details for HTTP APIs", url: "https://www.rfc-editor.org/rfc/rfc9457" },
    { label: "Express 5: Routing guide", url: "https://expressjs.com/en/guide/routing.html" },
    { label: "Express: Migrating to Express 5", url: "https://expressjs.com/en/guide/migrating-5.html" },
    { label: "MDN: HTTP request methods", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods" },
  ],
};

export default restApiAndRouting;
