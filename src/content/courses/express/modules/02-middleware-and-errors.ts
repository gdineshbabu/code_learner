import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: The middleware pipeline                                          */
/* -------------------------------------------------------------------------- */

const middlewarePipeline: Lesson = {
  slug: "middleware-pipeline",
  title: "The Middleware Pipeline: Order, Built-ins, Third-Party and Your Own",
  level: "intermediate",
  minutes: 35,
  summary: "Understand middleware as an ordered pipeline of (req, res, next) functions, use the built-in and popular third-party middleware, and write your own.",
  objectives: [
    "Explain the (req, res, next) contract and what next() does",
    "Predict execution order for app-level, router-level and route-level middleware",
    "Configure built-in middleware: express.json, express.urlencoded, express.static",
    "Write reusable middleware such as request IDs, timing and authorization guards",
  ],
  keyConcepts: ["Middleware function", "next()", "Pipeline order", "Path-scoped middleware", "Middleware factories", "res.locals", "next('route')"],

  what: `**Middleware** is any function with the signature \`(req, res, next)\` that Express calls while processing a request. Each middleware can:

1. Read or modify \`req\` and \`res\` (parse a body, attach the current user, set headers).
2. **End** the request by sending a response.
3. **Pass control** to the next function in the stack by calling \`next()\`.

Route handlers are middleware too: they are simply the last functions in the chain for a given path. An Express app is therefore a **pipeline**: a request enters at the top of the stack and flows down through every matching middleware until one of them responds.`,

  why: `Most web servers need the same cross-cutting behaviour on many routes: logging, body parsing, authentication, CORS, compression, rate limiting. Without middleware you would copy that code into every handler, and forgetting it once (for example, an auth check) becomes a security bug.

Middleware lets you write such behaviour **once** and apply it to the whole app, a router, a path prefix or a single route, in a well-defined order. Most of the Express ecosystem (helmet, cors, morgan, passport, express-rate-limit) is distributed as middleware, so knowing how the pipeline works is what lets you combine them correctly.`,

  how: `\`app.use(fn)\` and \`app.METHOD(path, fn)\` append **layers** to the router stack. For each request, Express keeps an index into that stack:

1. It finds the next layer whose path (and method, for routes) matches.
2. It calls the layer's function with \`req\`, \`res\` and a \`next\` closure that, when invoked, resumes the search from the following index.
3. If a function sends a response and does not call \`next\`, processing stops there.
4. If a function calls \`next(err)\` with an argument (other than \`"route"\`/\`"router"\`), Express switches to **error mode**: it skips normal middleware and only runs **error-handling middleware** (four parameters), covered in the next lesson.
5. If the end of the stack is reached without a response, Express's *final handler* sends **404**.

Code written **after** \`next()\` inside a middleware runs when \`next()\` returns, but Express's \`next\` does not wait for downstream async work. To observe the end of a request, listen to \`res.on("finish")\` instead.`,

  subtopics: [
    {
      title: "Where middleware can be attached",
      body: `| Scope | Syntax | Runs for |
|---|---|---|
| Application | \`app.use(fn)\` | Every request |
| Path-scoped | \`app.use("/admin", fn)\` | \`/admin\` and everything below it, any method |
| Router-level | \`router.use(fn)\` | Requests that reach that router |
| Route-level | \`app.get("/x", auth, handler)\` | Only that method and path |
| Array | \`app.post("/x", [parse, validate], handler)\` | Same as listing them inline |

Order is **registration order**. A logger registered after the routes only runs for requests no route responded to, a classic mistake.`,
    },
    {
      title: "Built-in middleware",
      body: `Express 5 ships these middleware functions (all from the \`body-parser\` and \`serve-static\` packages):

- \`express.json({ limit: "100kb", strict: true, type: "application/json" })\`: parses JSON bodies into \`req.body\`.
- \`express.urlencoded({ extended: false })\`: parses HTML form bodies. In Express 5 \`extended\` defaults to \`false\` (Node's \`querystring\`), so nested \`a[b]=c\` keys are not expanded unless you opt in.
- \`express.text()\` and \`express.raw()\`: bodies as a string or a \`Buffer\` (useful for webhooks that need the raw bytes for signature checks).
- \`express.static(root, options)\`: serves files (see *Static files and templating*).

Each parser only acts when the request's \`Content-Type\` matches its \`type\` option; otherwise it calls \`next()\` and leaves \`req.body\` undefined. Bodies over \`limit\` produce a **413** error.`,
    },
    {
      title: "Popular third-party middleware",
      body: `- **morgan** or **pino-http**: request logging (see *Production readiness*).
- **cors**: Cross-Origin Resource Sharing headers and preflight handling.
- **helmet**: security headers. **express-rate-limit**: request throttling (both in *Security hardening*).
- **cookie-parser**: parses the \`Cookie\` header into \`req.cookies\`, optionally verifying signed cookies.
- **compression**: gzip/brotli response compression (often done by the reverse proxy instead).
- **express-session** / **passport**: sessions and authentication strategies.

Middleware packages are usually **factories**: you call \`cors(options)\` and it returns the \`(req, res, next)\` function. This is the pattern you should use for your own configurable middleware.`,
    },
    {
      title: "Skipping ahead: next('route') and next('router')",
      body: `Calling \`next("route")\` inside a route-level middleware skips the remaining handlers of **that route** and continues with the next matching route. \`next("router")\` exits the current router entirely and continues in the parent. Both are niche but useful for feature flags or conditional handlers (\`if (!req.query.preview) return next("route")\`). They only work in middleware added with \`app.METHOD\`/\`router.METHOD\`, not \`app.use\`.`,
    },
    {
      title: "Writing your own middleware",
      body: `Good middleware does one thing, is configurable through a factory, and always ends in exactly one of: respond, \`next()\`, or \`next(err)\`. Store per-request data on \`res.locals\` (or a clearly named \`req\` property with a TypeScript declaration merge), never on module-level variables, which are shared by all concurrent requests.

In Express 5, middleware can be \`async\`: if the returned promise rejects, Express calls \`next(err)\` for you.`,
      code: {
        language: "javascript",
        code: `export function requireRole(role) {
  return (req, res, next) => {
    const user = res.locals.user;
    if (!user) return res.status(401).json({ error: "Not authenticated" });
    if (!user.roles.includes(role)) return res.status(403).json({ error: "Forbidden" });
    next();
  };
}

app.delete("/api/users/:id", requireRole("admin"), deleteUser);`,
      },
    },
  ],

  syntax: {
    body: "Middleware is a function `(req, res, next)`. Register it with `app.use`, `router.use`, or inline before a route handler.",
    code: {
      language: "javascript",
      code: `function logger(req, res, next) {
  console.log(req.method, req.originalUrl);
  next();                          // hand over to the next layer
}

app.use(logger);                   // every request
app.use("/api", express.json());   // only under /api
app.get("/me", authenticate, (req, res) => res.json(res.locals.user));

// Factory pattern for configurable middleware
const timeout = (ms) => (req, res, next) => {
  req.setTimeout(ms);
  next();
};
app.use(timeout(5000));`,
    },
  },

  examples: [
    {
      id: "pipeline-order",
      title: "Watching the pipeline run in order",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A minimal model of Express's stack and next().
function createApp() {
  const stack = [];
  return {
    use(fn) { stack.push(fn); },
    handle(req, res) {
      let i = 0;
      const next = () => {
        const fn = stack[i++];
        if (fn) fn(req, res, next);
        else console.log("final handler: 404");
      };
      next();
    },
  };
}

const app = createApp();
app.use((req, res, next) => { console.log("1 logger"); next(); });
app.use((req, res, next) => { console.log("2 parse body"); req.body = {}; next(); });
app.use((req, res, next) => {
  console.log("3 auth");
  if (!req.user) return console.log("   -> 401 sent, pipeline stops");
  next();
});
app.use((req, res, next) => console.log("4 handler"));

app.handle({ user: null }, {});
console.log("---");
app.handle({ user: "ada" }, {});`,
      expectedOutput: `1 logger
2 parse body
3 auth
   -> 401 sent, pipeline stops
---
1 logger
2 parse body
3 auth
4 handler`,
      explanation: "`next` is a closure over the current index. Each middleware decides whether the request continues. When `auth` responds without calling `next`, nothing below it runs. This is exactly how a missing `next()` call makes a request hang in a real app: nothing responds and nothing continues.",
    },
    {
      id: "onion",
      title: "Code after next() and res.on('finish')",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const listeners = [];
const res = {
  statusCode: 200,
  on(event, fn) { if (event === "finish") listeners.push(fn); },
  send(body) {
    console.log("send:", body);
    listeners.forEach((fn) => fn());
  },
};

function timing(req, res, next) {
  console.log("timing: before next");
  res.on("finish", () => console.log("timing: finished with", res.statusCode));
  next();
  console.log("timing: after next returned (response may not be sent yet)");
}

async function handler(req, res) {
  await new Promise((r) => setTimeout(r, 10)); // simulated DB call
  res.send("hello");
}

timing({}, res, () => handler({}, res));`,
      expectedOutput: `timing: before next
timing: after next returned (response may not be sent yet)
send: hello
timing: finished with 200`,
      explanation: "Express's `next()` is not awaited: it returns as soon as the downstream handler hits its first `await`. Code placed after `next()` therefore runs *before* async handlers finish. To measure duration or log status, subscribe to `res.on('finish')`, which fires when the response has been handed to the OS. This differs from Koa, where `await next()` waits for downstream middleware.",
    },
    {
      id: "request-id",
      title: "Request ID middleware with a factory",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function requestId({ header = "x-request-id", generate }) {
  return (req, res, next) => {
    const incoming = req.headers[header];
    // Accept a well-formed upstream id, otherwise generate our own
    const id = typeof incoming === "string" && /^[\\w-]{8,64}$/.test(incoming) ? incoming : generate();
    res.locals.requestId = id;
    res.headers[header] = id;
    next();
  };
}

let counter = 0;
const mw = requestId({ generate: () => "req-" + String(++counter).padStart(6, "0") });

for (const headers of [{}, { "x-request-id": "abc12345-from-lb" }, { "x-request-id": "<script>" }]) {
  const res = { locals: {}, headers: {} };
  mw({ headers }, res, () => {});
  console.log(res.locals.requestId);
}`,
      expectedOutput: `req-000001
abc12345-from-lb
req-000002`,
      explanation: "The factory captures configuration once; the returned function runs per request. Upstream IDs (from a load balancer) are reused so logs correlate across services, but they are **validated** first, because headers are attacker-controlled and the value ends up in logs and response headers. In production you would generate IDs with `crypto.randomUUID()`.",
    },
    {
      id: "real-world-stack",
      title: "Real-world: a production middleware stack (server code)",
      level: "real-world",
      language: "javascript",
      code: `import express from "express";
import helmet from "helmet";
import cors from "cors";
import pinoHttp from "pino-http";
import { rateLimit } from "express-rate-limit";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);                         // behind one load balancer

app.use(pinoHttp());                               // 1. log everything, first
app.use(helmet());                                 // 2. security headers
app.use(cors({ origin: ["https://app.example.com"], credentials: true }));
app.use(rateLimit({ windowMs: 60_000, limit: 100 }));
app.use(express.json({ limit: "50kb" }));          // 3. parse bodies
app.use(authenticate);                             // 4. sets res.locals.user (may be anonymous)

app.use("/api/v1", apiRouter);                     // 5. routes
app.use(notFound);                                 // 6. 404 for unmatched routes
app.use(errorHandler);                             // 7. error middleware last`,
      explanation: "Order expresses policy: logging first so even rejected requests are logged; security headers and CORS before anything can respond; rate limiting before expensive parsing; parsing before authentication that reads the body; routes; then 404 and error handlers at the very end.",
    },
  ],

  visualization: {
    id: "node-middleware-pipeline",
    caption: "Send requests through the pipeline and watch each middleware either call next() or end the response. Trigger an error to see Express skip regular middleware and jump to the error handler.",
  },

  internals: `### The \`next\` function

Inside the \`router\` package, \`handle(req, res, done)\` defines a local \`next(err)\` and an index \`idx\`. Each call to \`next\`:

1. Inspects \`err\`: \`"route"\` and \`"router"\` are special signals; any other truthy value becomes the *layer error*.
2. Advances \`idx\` until it finds a layer whose path matches \`req.url\`. For route layers it also checks the method.
3. Calls \`layer.handleRequest(req, res, next)\` (regular) or \`layer.handleError(err, req, res, next)\` (error mode), chosen by \`fn.length\`: functions with **four declared parameters** are error handlers.
4. In Express 5, if the handler returns a promise, the layer attaches \`.then(null, next)\` so a rejection becomes \`next(err)\`.

Because dispatch is a chain of synchronous calls, a deep stack of synchronous middleware adds stack frames; Express defers to \`setImmediate\` periodically (the "sync" counter) to avoid stack overflow with very many layers.

### Mounting

\`app.use("/api", fn)\` stores a non-strict, prefix-matching layer. Before calling \`fn\` the router removes the prefix from \`req.url\` and appends it to \`req.baseUrl\`; when \`fn\` calls \`next\`, the original values are restored so later layers see the full URL.`,

  mistakes: [
    {
      title: "Forgetting to call next()",
      explanation: "A middleware that neither responds nor calls `next()` leaves the request hanging until the client or server times out.",
      wrong: { language: "javascript", code: `app.use((req, res, next) => {\n  console.log(req.method, req.url);\n  // missing next()\n});` },
      right: { language: "javascript", code: `app.use((req, res, next) => {\n  console.log(req.method, req.url);\n  next();\n});` },
    },
    {
      title: "Registering middleware after the routes it should affect",
      explanation: "Middleware only applies to layers registered after it. A body parser added after the routes leaves `req.body` undefined in those routes.",
      wrong: { language: "javascript", code: `app.post("/items", createItem);\napp.use(express.json()); // too late for /items` },
      right: { language: "javascript", code: `app.use(express.json());\napp.post("/items", createItem);` },
    },
    {
      title: "Storing per-request data in module scope",
      explanation: "Node handles many requests concurrently on one thread. A module-level `currentUser` is overwritten by the next request and leaks data between users.",
      wrong: { language: "javascript", code: `let currentUser;\napp.use((req, res, next) => { currentUser = decode(req); next(); });` },
      right: { language: "javascript", code: `app.use((req, res, next) => { res.locals.user = decode(req); next(); });\n// or AsyncLocalStorage for deep call stacks` },
    },
    {
      title: "Calling next() and also responding",
      explanation: "Responding and then calling `next()` lets a later handler try to respond again, causing `ERR_HTTP_HEADERS_SENT`. Pick one.",
    },
  ],

  bestPractices: [
    "Order middleware deliberately: logging, security headers/CORS, rate limiting, parsing, auth, routes, 404, error handler.",
    "Scope expensive middleware to the routes that need it (`app.use('/uploads', multer...)`) instead of applying it globally.",
    "Write middleware as factories that take options and return `(req, res, next)`.",
    "Set explicit `limit` options on body parsers to bound memory per request.",
    "Use `res.on('finish')` for after-response work such as metrics, not code after `next()`.",
  ],

  interview: [
    {
      question: "What is middleware in Express and how does next() work?",
      answer: "Middleware is a function `(req, res, next)` in an ordered stack. Express calls the first matching one; calling `next()` makes the router continue from the following layer, `next(err)` switches to error-handling middleware, and responding without calling next ends the chain.",
      level: "beginner",
    },
    {
      question: "How does Express tell an error handler from regular middleware?",
      answer: "By arity: `fn.length === 4`, i.e. `(err, req, res, next)`. That is why you must declare all four parameters even if you don't use `next`; a three-parameter function is treated as regular middleware and skipped in error mode.",
      level: "intermediate",
    },
    {
      question: "How is Express middleware different from Koa's?",
      answer: "Koa middleware is `async (ctx, next)` and `await next()` resolves when all downstream middleware has finished, giving an onion model where code after `await next()` sees the final response. Express's `next()` is fire-and-forget: it does not return a promise for downstream completion, so post-processing uses `res.on('finish')`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "compose-pipeline",
      title: "Implement a middleware runner",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`run(middlewares, req)\` that executes an array of \`(req, res, next)\` functions in order with a shared \`res = { body: null }\` object and **returns \`res.body\`**. Rules:

- \`next()\` continues to the next function.
- If a function does not call \`next\`, stop.
- If the chain ends without any function setting \`res.body\`, set \`res.body = "404"\`.

All middleware in this exercise is synchronous.`,
      requirements: ["Run middleware in order", "Stop when next is not called", "Default body '404' when nothing responded"],
      input: `run([(req, res, next) => { req.n = 1; next(); }, (req, res) => { res.body = "n=" + req.n; }], {})`,
      expectedOutput: `"n=1"`,
      starter: `function run(middlewares, req) {
  const res = { body: null };
  // call middlewares[0] with a next() that moves to the following one
  return res.body;
}
`,
      hints: [
        "Keep an index variable and define `next` as a function that increments it and calls the next middleware.",
        "When the index passes the end of the array, set the 404 body if `res.body` is still null.",
        "Call `next()` once to start the chain.",
      ],
      tests: [
        { description: "passes data along", call: `run([(req, res, next) => { req.n = 1; next(); }, (req, res) => { res.body = "n=" + req.n; }], {})`, expected: "n=1" },
        { description: "stops when next is not called", call: `run([(req, res) => { res.body = "first"; }, (req, res) => { res.body = "second"; }], {})`, expected: "first" },
        { description: "404 when nothing responds", call: `run([(req, res, next) => next()], {})`, expected: "404" },
        { description: "empty stack is 404", call: `run([], {})`, expected: "404", hidden: true },
      ],
      solution: `function run(middlewares, req) {
  const res = { body: null };
  let i = 0;
  function next() {
    const fn = middlewares[i++];
    if (!fn) {
      if (res.body === null) res.body = "404";
      return;
    }
    fn(req, res, next);
  }
  next();
  return res.body;
}`,
      explanation: "This is the core of Express's router: an index and a `next` closure. Reaching the end of the stack without a response is what triggers Express's final 404 handler.",
    },
    {
      kind: "code",
      id: "path-scoped-use",
      title: "Path-scoped middleware with prefix stripping",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`createApp()\` returning \`{ use, handle }\`:

- \`use(fn)\` or \`use(prefix, fn)\` registers middleware. A prefix matches when \`url === prefix\` or \`url.startsWith(prefix + "/")\`.
- \`handle(url)\` runs matching middleware in order with \`req = { url, baseUrl: "" }\` and returns an array of strings collected in \`req.trace\` (create it as \`[]\`).
- While a prefixed middleware runs, \`req.url\` must have the prefix removed (use \`"/"\` if nothing remains) and \`req.baseUrl\` must equal the prefix. Restore both before moving on.`,
      requirements: ["Prefix match on segment boundaries", "Strip and restore url/baseUrl", "Return req.trace"],
      input: `const app = createApp(); app.use("/api", (req, res, next) => { req.trace.push(req.baseUrl + "|" + req.url); next(); }); app.handle("/api/users")`,
      expectedOutput: `["/api|/users"]`,
      starter: `function createApp() {
  const stack = [];
  return {
    use(prefix, fn) {},
    handle(url) {
      return [];
    },
  };
}
`,
      hints: [
        "Normalise `use(fn)` to prefix `\"\"` so every URL matches.",
        "In `next`, skip layers whose prefix does not match; for a match, compute the stripped url and set baseUrl before calling fn.",
        "Save the original url/baseUrl and restore them inside the `next` you pass to the layer (before continuing).",
      ],
      tests: [
        { description: "strips prefix", call: `(() => { const app = createApp(); app.use("/api", (req, res, next) => { req.trace.push(req.baseUrl + "|" + req.url); next(); }); return app.handle("/api/users"); })()`, expected: ["/api|/users"] },
        { description: "exact prefix becomes /", call: `(() => { const app = createApp(); app.use("/api", (req, res, next) => { req.trace.push(req.url); next(); }); return app.handle("/api"); })()`, expected: ["/"] },
        { description: "no match on partial segment", call: `(() => { const app = createApp(); app.use("/api", (req, res, next) => { req.trace.push("api"); next(); }); return app.handle("/apiary"); })()`, expected: [] },
        { description: "restores url for later middleware", call: `(() => { const app = createApp(); app.use("/api", (req, res, next) => { req.trace.push(req.url); next(); }); app.use((req, res, next) => { req.trace.push(req.baseUrl + req.url); next(); }); return app.handle("/api/x"); })()`, expected: ["/x", "/api/x"] },
        { description: "global middleware sees everything in order", call: `(() => { const app = createApp(); app.use((req, res, next) => { req.trace.push("a"); next(); }); app.use("/b", (req, res, next) => { req.trace.push("b"); }); app.use((req, res, next) => { req.trace.push("c"); next(); }); return app.handle("/b/1"); })()`, expected: ["a", "b"], hidden: true },
      ],
      solution: `function createApp() {
  const stack = [];
  return {
    use(prefix, fn) {
      if (typeof prefix === "function") { fn = prefix; prefix = ""; }
      stack.push({ prefix, fn });
    },
    handle(url) {
      const req = { url, baseUrl: "", trace: [] };
      let i = 0;
      function next() {
        while (i < stack.length) {
          const { prefix, fn } = stack[i++];
          const original = { url: req.url, baseUrl: req.baseUrl };
          const matches = prefix === "" || req.url === prefix || req.url.startsWith(prefix + "/");
          if (!matches) continue;
          if (prefix) {
            req.url = req.url.slice(prefix.length) || "/";
            req.baseUrl = original.baseUrl + prefix;
          }
          fn(req, {}, () => {
            req.url = original.url;
            req.baseUrl = original.baseUrl;
            next();
          });
          return;
        }
      }
      next();
      return req.trace;
    },
  };
}`,
      explanation: "This mirrors how `app.use(path, fn)` trims the mount path and exposes it as `req.baseUrl`, then restores the original URL when the layer calls `next`. Matching on `prefix + '/'` ensures `/api` does not match `/apiary`.",
    },
  ],

  quiz: [
    {
      id: "q-order-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged for `GET /hello`?",
      code: { language: "javascript", code: `app.use((req, res, next) => { console.log("A"); next(); });\napp.get("/hello", (req, res) => { console.log("B"); res.send("hi"); });\napp.use((req, res, next) => { console.log("C"); next(); });` },
      options: ["A B", "A B C", "B", "A C B"],
      answer: 0,
      explanation: "The route handler responds without calling `next()`, so the third middleware never runs for this request. It only runs for paths no earlier layer responded to.",
    },
    {
      id: "q-json-limit",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A client posts a 2 MB JSON body to an app using `express.json()` with defaults. What happens?",
      options: ["It is parsed normally", "Express responds 413 Payload Too Large via the error pipeline", "req.body is truncated to 100kb", "The server crashes"],
      answer: 1,
      explanation: "The default limit is 100kb. The parser calls `next(err)` with a 413 error, which reaches your error handler (or the default one).",
    },
    {
      id: "q-urlencoded",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In Express 5, `express.urlencoded()` parses `user[name]=ada` into `{ user: { name: 'ada' } }` by default.",
      answer: false,
      explanation: "Express 5 defaults `extended` to `false`, which uses Node's querystring and yields `{ 'user[name]': 'ada' }`. Pass `{ extended: true }` for qs-style nesting.",
    },
    {
      id: "q-after-next",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Where should a middleware record the response status for metrics?",
      options: ["On the line after `next()`", "In `res.on('finish', ...)`", "In a `setTimeout` after next()", "Inside `req.on('data')`"],
      answer: 1,
      explanation: "`next()` returns before async handlers finish. The `finish` event fires once the response has been fully handed off, with the final status code.",
    },
    {
      id: "q-arity",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "How many declared parameters must a function have for Express to treat it as error-handling middleware?",
      accepted: ["4", "four"],
      explanation: "Express checks `fn.length === 4`: `(err, req, res, next)`.",
    },
    {
      id: "q-factory",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are good reasons to write middleware as a factory `(options) => (req, res, next) => {}`? (Select all that apply)",
      options: ["Configuration is captured once at startup", "It makes the middleware run faster per request than any other style", "The same middleware can be reused with different options", "It matches the convention used by cors, helmet and rate limiters"],
      answers: [0, 2, 3],
      explanation: "Factories are about configuration and reuse; they are not inherently faster.",
    },
  ],

  recap: [
    "Middleware is `(req, res, next)`; it responds, calls `next()`, or calls `next(err)`.",
    "Layers run in registration order; scope by app, path prefix, router or route.",
    "Built-ins: `express.json`, `urlencoded` (extended false in v5), `text`, `raw`, `static`; parsers act only on matching Content-Type and enforce `limit`.",
    "Third-party middleware is usually a factory; write yours the same way.",
    "`next()` does not wait for downstream async work; use `res.on('finish')` for after-response logic.",
  ],

  flashcards: [
    { id: "fc-mw", kind: "definition", front: "Express middleware signature?", back: "`(req, res, next)`; error middleware is `(err, req, res, next)`." },
    { id: "fc-hang", kind: "mistake", front: "Request hangs forever. First thing to check?", back: "A middleware that neither responds nor calls `next()`." },
    { id: "fc-route-skip", kind: "syntax", front: "Skip the remaining handlers of the current route?", back: "`next(\"route\")` (only in `app.METHOD` / `router.METHOD` middleware)." },
    { id: "fc-finish", kind: "concept", front: "How do you run code after the response is sent?", back: "`res.on(\"finish\", fn)` (and `close` for aborted connections)." },
  ],

  references: [
    { label: "Express: Using middleware", url: "https://expressjs.com/en/guide/using-middleware.html" },
    { label: "Express: Writing middleware", url: "https://expressjs.com/en/guide/writing-middleware.html" },
    { label: "Express 5 API: express.json()", url: "https://expressjs.com/en/5x/api.html#express.json" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Error handling                                                   */
/* -------------------------------------------------------------------------- */

const errorHandling: Lesson = {
  slug: "error-handling",
  title: "Error Handling: Error Middleware, Async Errors and 404s",
  level: "intermediate",
  minutes: 35,
  summary: "Route every failure to one error-handling middleware, use Express 5's automatic promise rejection forwarding, and return safe, consistent error responses.",
  objectives: [
    "Write error-handling middleware and register it last",
    "Explain how Express 5 forwards rejected promises, and how Express 4 differed",
    "Model expected failures with HTTP error classes that carry a status",
    "Return safe error responses without leaking internals, and handle 404s",
  ],
  keyConcepts: ["Error-handling middleware", "next(err)", "Async error forwarding", "HttpError classes", "Operational vs programmer errors", "Default error handler", "404 catch-all"],

  what: `Express has a dedicated path for failures. When a handler **throws synchronously**, calls **\`next(err)\`**, or (since Express 5) **returns a rejected promise**, Express stops running normal middleware and looks for the next **error-handling middleware**: a function declared with four parameters \`(err, req, res, next)\`.

If you do not register one, Express's built-in **default error handler** responds with status 500 (or \`err.status\`) and, outside production, the stack trace as HTML.

Centralising errors in one handler lets every route simply throw, while one function decides the status code, the response format and what gets logged.`,

  why: `Without a central error path, every handler needs its own \`try/catch\`, status mapping and logging, and the inevitable gaps cause:

- **Hanging requests**: in Express 4 an \`async\` handler that rejected was never forwarded, so the client waited until timeout and Node logged an *unhandled rejection*.
- **Leaked internals**: raw database errors or stack traces sent to clients reveal table names and library versions to attackers.
- **Inconsistent responses**: some errors return HTML, others JSON with different shapes, which makes client error handling fragile.

A single error handler with typed error classes fixes all three.`,

  how: `1. A layer function throws, calls \`next(err)\`, or returns a promise that rejects (Express 5 attaches \`.catch(next)\` internally).
2. The router enters **error mode**: it skips every layer whose function has fewer than four parameters.
3. It calls the next matching error handler with \`(err, req, res, next)\`. That handler can respond, or call \`next(err)\` to pass to another error handler (for example a logger first, a responder second).
4. If no custom handler responds, Express's \`finalhandler\` sets \`res.statusCode\` from \`err.status\`/\`err.statusCode\` (if 4xx/5xx, else 500), writes a minimal HTML page, and adds \`err.headers\` if present.

A request that matched **no route** is not an error: it falls off the end of the stack. Add a normal middleware after all routes to turn it into a 404, either by responding directly or by calling \`next(new NotFoundError())\` to reuse the error format.`,

  subtopics: [
    {
      title: "Error-handling middleware",
      body: `Declare **four parameters**, even if you do not use \`next\`: Express decides by \`fn.length\`. Register error handlers **after** all routes and regular middleware, because the router only moves forward.

If headers were already sent (an error happened mid-stream), you cannot send a new status. Delegate to Express's default handler with \`next(err)\`, which closes the connection.`,
      code: {
        language: "javascript",
        code: `app.use((err, req, res, next) => {
  if (res.headersSent) return next(err); // let Express close the socket
  const status = err.status ?? 500;
  req.log?.error({ err }, "request failed");
  res.status(status).json({
    error: status >= 500 ? "Internal Server Error" : err.message,
  });
});`,
      },
    },
    {
      title: "Async errors: Express 5 vs Express 4",
      body: `**Express 5:** if a handler or middleware returns a promise (any \`async\` function does), Express calls \`next(err)\` when it rejects. Throwing inside an \`async\` handler is enough.

**Express 4:** only *synchronous* throws were caught. A rejected promise was ignored, so you had to wrap every async handler (\`asyncHandler(fn)\`), call \`next(err)\` in a \`try/catch\`, or install \`express-async-errors\`, which monkey-patched the router.

Express 5 still cannot catch errors thrown in a **callback that runs later**, such as inside \`setTimeout\` or an old-style \`fs.readFile\` callback: by then the handler's promise has already resolved. Convert callbacks to promises (\`fs/promises\`, \`util.promisify\`) so errors flow through \`await\`.`,
      code: {
        language: "javascript",
        code: `// Express 5: just throw / await
app.get("/users/:id", async (req, res) => {
  const user = await users.findById(req.params.id); // rejection -> error handler
  if (!user) throw new NotFoundError("User not found");
  res.json(user);
});

// Express 4 needed a wrapper:
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
app.get("/users/:id", asyncHandler(async (req, res) => { /* ... */ }));`,
      },
    },
    {
      title: "HTTP error classes",
      body: `Throwing plain \`Error\`s forces the error handler to guess the status. Instead, define a small hierarchy that carries the status, a stable machine-readable \`code\`, and whether the message is safe to show. The \`http-errors\` package (used internally by Express) provides \`createError(404, "msg")\`; many teams write their own to control fields. The REST APIs course shows how to render them as RFC 9457 *problem details*.`,
      code: {
        language: "javascript",
        code: `export class HttpError extends Error {
  constructor(status, message, { code, expose = status < 500, cause } = {}) {
    super(message, { cause });
    this.name = new.target.name;
    this.status = status;
    this.code = code;
    this.expose = expose; // safe to show message to the client?
  }
}
export class NotFoundError extends HttpError {
  constructor(message = "Not found") { super(404, message, { code: "NOT_FOUND" }); }
}
export class ConflictError extends HttpError {
  constructor(message) { super(409, message, { code: "CONFLICT" }); }
}`,
      },
    },
    {
      title: "Operational vs programmer errors",
      body: `**Operational errors** are expected failures of a correct program: invalid input, missing record, a downstream timeout. Handle them: return 4xx/503, retry, or degrade.

**Programmer errors** are bugs: \`TypeError: cannot read properties of undefined\`, wrong arguments. Respond 500, log with full context, and fix the code. For errors that escape Express entirely (\`uncaughtException\`, \`unhandledRejection\` from background work), log and **shut down gracefully**, because the process may be in an unknown state; let your orchestrator restart it.`,
    },
  ],

  syntax: {
    body: "Error handlers have four parameters and go last. Trigger them by throwing, by `next(err)`, or by rejecting a returned promise (Express 5).",
    code: {
      language: "javascript",
      code: `// trigger
app.get("/a", (req, res) => { throw new Error("sync"); });
app.get("/b", (req, res, next) => next(new Error("explicit")));
app.get("/c", async (req, res) => { await failingCall(); }); // Express 5

// 404 for unmatched routes (regular middleware, after all routes)
app.use((req, res, next) => next(new NotFoundError(\`Cannot \${req.method} \${req.path}\`)));

// error handler (four params, last)
app.use((err, req, res, next) => {
  res.status(err.status ?? 500).json({ error: err.expose ? err.message : "Internal Server Error" });
});`,
    },
  },

  examples: [
    {
      id: "error-mode",
      title: "Error mode skips regular middleware",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function handle(stack, req) {
  let i = 0;
  const res = {};
  function next(err) {
    while (i < stack.length) {
      const fn = stack[i++];
      const isErrorHandler = fn.length === 4;
      if (err && isErrorHandler) return fn(err, req, res, next);
      if (!err && !isErrorHandler) {
        try { return fn(req, res, next); } catch (e) { return next(e); }
      }
    }
    console.log(err ? "default handler: 500" : "default handler: 404");
  }
  next();
}

handle([
  (req, res, next) => { console.log("parse"); next(); },
  (req, res, next) => { console.log("route throws"); throw new Error("boom"); },
  (req, res, next) => console.log("never runs"),
  (err, req, res, next) => console.log("error handler:", err.message),
], {});

handle([
  (req, res, next) => next(new Error("first")),
  (err, req, res) => console.log("3 params: treated as normal middleware"),
], {});`,
      expectedOutput: `parse
route throws
error handler: boom
default handler: 500`,
      explanation: "Express chooses error handlers by `fn.length`. In the second stack, the handler declared only three parameters, so it is skipped in error mode and the default handler responds. Always declare `(err, req, res, next)`.",
    },
    {
      id: "async-forwarding",
      title: "Express 5 forwards rejected promises; Express 4 did not",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Stands in for Node's unhandled-rejection tracker (a real unhandled
// rejection would crash this sandbox, just as it crashes Node 15+).
const unhandled = [];

function callLayer(fn, req, res, next, { express5 }) {
  try {
    const ret = fn(req, res, next);
    if (ret && typeof ret.then === "function") {
      if (express5) ret.then(null, (err) => next(err || new Error("Rejected with falsy value")));
      else ret.catch((err) => unhandled.push(err.message)); // Express 4 ignored it
    }
  } catch (err) {
    next(err);
  }
}

const handler = async (req, res) => {
  await Promise.resolve();
  throw new Error("database unavailable");
};
const next = (label) => (err) => console.log(label, "-> next(err):", err.message);

callLayer(handler, {}, {}, next("express 5"), { express5: true });
callLayer(handler, {}, {}, next("express 4"), { express5: false });

setTimeout(() => console.log("express 4: request still hanging; unhandled:", unhandled), 20);`,
      expectedOutput: `express 5 -> next(err): database unavailable
express 4: request still hanging; unhandled: [ 'database unavailable' ]`,
      explanation: "The try/catch only sees synchronous throws. Express 5 additionally checks whether the handler returned a thenable and attaches a rejection handler that calls `next(err)`. In Express 4 the rejection went nowhere: the client hung and Node reported an unhandled rejection (which crashes the process by default since Node 15).",
    },
    {
      id: "error-mapper",
      title: "Mapping errors to safe responses",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
    this.expose = status < 500;
  }
}

function toResponse(err, { production }) {
  // Map well-known library errors to HTTP semantics
  if (err.type === "entity.too.large") err = new HttpError(413, "Body too large", "PAYLOAD_TOO_LARGE");
  if (err.code === "23505") err = new HttpError(409, "Resource already exists", "CONFLICT"); // PG unique violation

  const status = Number.isInteger(err.status) && err.status >= 400 ? err.status : 500;
  const body = {
    error: err.expose ? err.message : "Internal Server Error",
    code: err.expose ? err.code : "INTERNAL",
  };
  if (!production && status >= 500) body.debug = err.message;
  return { status, body };
}

console.log(toResponse(new HttpError(404, "Order not found", "NOT_FOUND"), { production: true }));
console.log(toResponse(Object.assign(new Error("dup key"), { code: "23505" }), { production: true }));
console.log(toResponse(new TypeError("x is undefined"), { production: true }));
console.log(toResponse(new TypeError("x is undefined"), { production: false }));`,
      expectedOutput: `{ status: 404, body: { error: 'Order not found', code: 'NOT_FOUND' } }
{ status: 409, body: { error: 'Resource already exists', code: 'CONFLICT' } }
{ status: 500, body: { error: 'Internal Server Error', code: 'INTERNAL' } }
{ status: 500, body: { error: 'Internal Server Error', code: 'INTERNAL', debug: 'x is undefined' } }`,
      explanation: "Known infrastructure errors (body-parser's `entity.too.large`, PostgreSQL's unique-violation code `23505`) are translated to meaningful 4xx responses. Unknown errors become a generic 500 so implementation details never reach clients in production; the full error is logged server-side instead.",
    },
    {
      id: "real-world-handler",
      title: "Real-world: logging, 404 and error handler (server code)",
      level: "real-world",
      language: "javascript",
      code: `// errors.js
export function notFound(req, res, next) {
  next(new NotFoundError(\`No route for \${req.method} \${req.originalUrl}\`));
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const status = err.status ?? err.statusCode ?? 500;
  const log = req.log ?? console;
  if (status >= 500) log.error({ err, requestId: res.locals.requestId }, "unhandled error");
  else log.warn({ code: err.code, path: req.path }, err.message);

  if (err.headers) res.set(err.headers);         // e.g. Retry-After, WWW-Authenticate
  res.status(status).json({
    error: err.expose ?? status < 500 ? err.message : "Internal Server Error",
    code: err.code ?? (status < 500 ? "BAD_REQUEST" : "INTERNAL"),
    requestId: res.locals.requestId,
  });
}

// app.js
app.use("/api/v1", api);
app.use(notFound);
app.use(errorHandler);

// server.js: errors outside the request pipeline
process.on("unhandledRejection", (reason) => {
  logger.fatal({ reason }, "unhandled rejection");
  shutdown(1); // graceful shutdown, then exit
});`,
      explanation: "One handler logs 5xx with the request ID (so support can find the log line), returns a consistent JSON shape, and copies `err.headers` for errors that need them. Process-level handlers catch failures in background work that never touched Express.",
    },
  ],

  internals: `### Where Express 5 catches async errors

In the \`router\` package (v2, used by Express 5), \`Layer.prototype.handleRequest\` calls your function inside \`try/catch\`. If the return value is a **promise** (checked via \`typeof ret.then === "function"\`), it attaches \`ret.then(null, (err) => next(err || new Error("Rejected promise")))\`. The same applies to \`handleError\` for async error handlers and to \`router.param\` callbacks.

### The default error handler

When the stack is exhausted in error mode, \`finalhandler\`:

1. Uses \`err.status\` or \`err.statusCode\` if it is in the 4xx/5xx range, otherwise 500.
2. Uses \`err.message\` as the body only when \`err.expose\` is true (as set by \`http-errors\` for 4xx), otherwise the status text.
3. Includes the stack in development (\`env !== "production"\`, i.e. \`NODE_ENV\`).
4. If headers were already sent, destroys the socket since the response cannot be completed.

### Why error handlers must be last

The router only advances forward. An error raised in layer 7 can only be handled by an error handler at index > 7. Error handlers registered at the top of the stack never see route errors.`,

  mistakes: [
    {
      title: "Error handler with three parameters",
      explanation: "Without the fourth parameter, Express treats the function as normal middleware; it is skipped in error mode (and receives `req` as `err` in normal mode).",
      wrong: { language: "javascript", code: `app.use((err, req, res) => {\n  res.status(500).json({ error: err.message });\n});` },
      right: { language: "javascript", code: `// eslint-disable-next-line no-unused-vars\napp.use((err, req, res, next) => {\n  res.status(500).json({ error: "Internal Server Error" });\n});` },
    },
    {
      title: "Throwing inside a later callback",
      explanation: "Express can only catch synchronous throws and rejections of the returned promise. A throw inside `setTimeout` or a Node-style callback crashes the process.",
      wrong: { language: "javascript", code: `app.get("/file", (req, res) => {\n  fs.readFile("x.json", (err, data) => {\n    if (err) throw err; // uncaught exception\n    res.send(data);\n  });\n});` },
      right: { language: "javascript", code: `import { readFile } from "node:fs/promises";\napp.get("/file", async (req, res) => {\n  res.send(await readFile("x.json")); // rejection -> error handler\n});` },
    },
    {
      title: "Sending raw error messages for 5xx",
      explanation: "Database and library messages expose internals (SQL, hostnames, versions). Show messages only for expected 4xx errors.",
      wrong: { language: "javascript", code: `res.status(500).json({ error: err.message, stack: err.stack });` },
      right: { language: "javascript", code: `logger.error({ err }, "failed");\nres.status(500).json({ error: "Internal Server Error", requestId });` },
    },
    {
      title: "Keeping Express 4 async wrappers forever",
      explanation: "After upgrading to Express 5, `express-async-errors` is unnecessary and patches internals that changed. Remove it and plain `asyncHandler` wrappers to reduce noise.",
    },
  ],

  bestPractices: [
    "Register one 404 middleware and one error handler after all routes; keep error formatting in one place.",
    "Throw typed `HttpError` subclasses carrying `status`, `code` and `expose` instead of building responses in every handler.",
    "Never leak stack traces or raw driver messages to clients; log them with a request ID instead.",
    "Use promise-based APIs so every failure flows through `await` into Express 5's error forwarding.",
    "Treat process-level `uncaughtException`/`unhandledRejection` as fatal: log, shut down gracefully, let the orchestrator restart.",
  ],

  interview: [
    {
      question: "How do you handle errors in async route handlers in Express 5 vs Express 4?",
      answer: "Express 5 inspects the handler's return value and forwards a rejected promise to `next(err)`, so `async` handlers can simply throw. Express 4 ignored returned promises, so you needed `try/catch` with `next(err)`, a wrapper like `asyncHandler`, or `express-async-errors`. In both versions errors thrown in deferred callbacks are not caught.",
      level: "intermediate",
    },
    {
      question: "Why does an error handler need four parameters?",
      answer: "Express distinguishes error-handling middleware from regular middleware by `Function.length`. Only four-parameter functions are invoked in error mode, so omitting `next` silently disables the handler.",
      level: "beginner",
    },
    {
      question: "What should happen if an error occurs after the response has started streaming?",
      answer: "The status and headers are already on the wire, so you cannot send a new error response. The handler should check `res.headersSent` and call `next(err)`, letting Express's default handler destroy the socket so the client sees an incomplete response instead of a falsely successful one.",
      level: "advanced",
    },
    {
      question: "What is the difference between operational and programmer errors?",
      answer: "Operational errors are expected runtime conditions (invalid input, not found, timeout) that a correct program handles and maps to responses. Programmer errors are bugs; the right response is a 500, logging, and fixing the code. Unknown-state failures outside requests warrant restarting the process.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "dispatch-with-errors",
      title: "Pipeline with async error forwarding",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`async function dispatch(stack)\` that runs middleware like Express 5 and resolves to the **final \`res\` object** \`{ status, body }\` (start with \`{ status: 200, body: null }\`).

- Regular middleware has 3 params, error middleware 4 (use \`fn.length\`).
- A synchronous throw or a **rejected returned promise** must call \`next(err)\`.
- In error mode, skip regular middleware; in normal mode, skip error middleware.
- When the stack ends: with an error and no response, set \`{ status: err.status || 500, body: "default error" }\`; without an error and no response, set \`{ status: 404, body: "not found" }\`.
- A middleware "responds" by setting \`res.body\`. Resolve once the pipeline finishes (it is fine to wait a macrotask with \`await new Promise(r => setTimeout(r, 0))\` before returning).`,
      requirements: ["Arity-based dispatch", "Catch sync throws and promise rejections", "404 and default error fallbacks"],
      input: `dispatch([async (req, res) => { throw Object.assign(new Error("x"), { status: 409 }); }])`,
      expectedOutput: `{ status: 409, body: "default error" }`,
      starter: `async function dispatch(stack) {
  const res = { status: 200, body: null };
  // implement next(err) and run the stack
  return res;
}
`,
      hints: [
        "Write `next(err)` that loops forward to the first layer of the right kind (by `fn.length`).",
        "Call the layer inside try/catch; if the return value has `.then`, attach `.catch(next)`.",
        "Handle the end of the stack inside `next` when `i === stack.length`. Wait a tick before returning `res` so async layers settle.",
      ],
      tests: [
        { description: "normal response", call: `dispatch([(req, res, next) => next(), (req, res) => { res.body = "ok"; }])`, expected: { status: 200, body: "ok" } },
        { description: "404 when nothing responds", call: `dispatch([(req, res, next) => next()])`, expected: { status: 404, body: "not found" } },
        { description: "async rejection reaches error handler", call: `dispatch([async (req, res) => { throw new Error("db"); }, (req, res) => { res.body = "skipped"; }, (err, req, res, next) => { res.status = 503; res.body = err.message; }])`, expected: { status: 503, body: "db" } },
        { description: "default error uses err.status", call: `dispatch([async (req, res) => { throw Object.assign(new Error("x"), { status: 409 }); }])`, expected: { status: 409, body: "default error" } },
        { description: "sync throw and error handler passing on", call: `dispatch([(req, res) => { throw new Error("a"); }, (err, req, res, next) => next(err)])`, expected: { status: 500, body: "default error" }, hidden: true },
      ],
      solution: `async function dispatch(stack) {
  const res = { status: 200, body: null };
  const req = {};
  let i = 0;
  function next(err) {
    while (i < stack.length) {
      const fn = stack[i++];
      const isErr = fn.length === 4;
      if (Boolean(err) !== isErr) continue;
      try {
        const ret = isErr ? fn(err, req, res, next) : fn(req, res, next);
        if (ret && typeof ret.then === "function") ret.then(null, (e) => next(e || new Error("rejected")));
      } catch (e) {
        next(e);
      }
      return;
    }
    if (res.body === null) {
      if (err) { res.status = err.status || 500; res.body = "default error"; }
      else { res.status = 404; res.body = "not found"; }
    }
  }
  next();
  await new Promise((r) => setTimeout(r, 0));
  return res;
}`,
      explanation: "`Boolean(err) !== isErr` implements the two modes: in normal mode only 3-arity layers run, in error mode only 4-arity layers run. Attaching a rejection handler to the returned promise is precisely what Express 5 added over Express 4.",
    },
    {
      kind: "self-check",
      id: "error-classes-design",
      title: "Design an error module for an API",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `errors.js` for an Express 5 API: a base `HttpError`, at least four subclasses, a `notFound` middleware and an `errorHandler` that logs 5xx with a request ID and responds with a consistent JSON shape. Map body-parser's `entity.parse.failed` to 400.",
      requirements: ["Base class with status, code, expose", "404 middleware", "Error handler checks headersSent", "No internal details for 5xx"],
      hints: ["`err.type` is set by body-parser (`entity.parse.failed`, `entity.too.large`).", "Use `res.locals.requestId` set by an earlier middleware."],
      checklist: [
        "`HttpError` extends `Error`, sets `name`, `status`, `code`, `expose` and supports `cause`",
        "Subclasses for 400 (validation), 401, 403, 404 and 409 exist",
        "`errorHandler` has four parameters and delegates with `next(err)` when `res.headersSent`",
        "5xx responses use a generic message; the real error is logged with the request ID",
        "Malformed JSON bodies produce 400 instead of 500",
      ],
      solution: `export class HttpError extends Error {
  constructor(status, message, { code = "ERROR", expose = status < 500, cause } = {}) {
    super(message, { cause });
    this.name = new.target.name; this.status = status; this.code = code; this.expose = expose;
  }
}
export class BadRequestError extends HttpError { constructor(m = "Bad request", details) { super(400, m, { code: "BAD_REQUEST" }); this.details = details; } }
export class UnauthorizedError extends HttpError { constructor(m = "Authentication required") { super(401, m, { code: "UNAUTHENTICATED" }); } }
export class ForbiddenError extends HttpError { constructor(m = "Forbidden") { super(403, m, { code: "FORBIDDEN" }); } }
export class NotFoundError extends HttpError { constructor(m = "Not found") { super(404, m, { code: "NOT_FOUND" }); } }
export class ConflictError extends HttpError { constructor(m = "Conflict") { super(409, m, { code: "CONFLICT" }); } }

export const notFound = (req, res, next) => next(new NotFoundError(\`No route for \${req.method} \${req.path}\`));

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err.type === "entity.parse.failed") err = new BadRequestError("Malformed JSON body");
  const status = err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500) req.log.error({ err, requestId: res.locals.requestId }, "unhandled");
  res.status(status).json({
    error: err.expose ? err.message : "Internal Server Error",
    code: err.expose ? err.code : "INTERNAL",
    details: err.expose ? err.details : undefined,
    requestId: res.locals.requestId,
  });
}`,
      explanation: "Typed errors move status decisions to the place that knows the failure, and a single handler guarantees a consistent, safe response. Mapping body-parser errors avoids blaming the server for client mistakes.",
    },
  ],

  quiz: [
    {
      id: "q-async-v5",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In Express 5, an `async` route handler that throws will reach your error-handling middleware without any wrapper.",
      answer: true,
      explanation: "Express 5 forwards rejected promises returned by handlers to `next(err)`.",
    },
    {
      id: "q-timeout-throw",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What happens in Express 5 here?",
      code: { language: "javascript", code: `app.get("/x", (req, res) => {\n  setTimeout(() => { throw new Error("late"); }, 10);\n});` },
      options: ["The error handler runs", "The process gets an uncaught exception (and crashes by default)", "Express returns 500", "Nothing; errors in timers are ignored"],
      answer: 1,
      explanation: "The throw happens in a later task, outside the handler's call and outside any returned promise. Express cannot see it.",
    },
    {
      id: "q-position",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "An error handler registered as the **first** `app.use` never runs for route errors. Why?",
      options: ["Error handlers must be async", "The router only moves forward; error handlers must come after the layers that can fail", "It needs to be registered with app.error", "It must call next()"],
      answer: 1,
      explanation: "In error mode Express searches forward from the failing layer. Put error handlers last.",
    },
    {
      id: "q-default-status",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With no custom error handler, what status does the client get?",
      code: { language: "javascript", code: `app.get("/x", () => {\n  const e = new Error("Gone for good");\n  e.status = 410;\n  throw e;\n});` },
      options: ["500", "410", "404", "200"],
      answer: 1,
      explanation: "The default handler uses `err.status`/`err.statusCode` when it is a 4xx/5xx code.",
    },
    {
      id: "q-404-not-error",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A request that matches no route triggers your error-handling middleware automatically.",
      answer: false,
      explanation: "Unmatched requests fall off the end of the stack into the final handler's 404. Add a regular middleware after the routes that responds 404 or calls `next(new NotFoundError())`.",
    },
    {
      id: "q-what-to-expose",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which details are appropriate to include in a production 500 response body? (Select all that apply)",
      options: ["A generic message", "A request/correlation ID", "The SQL query that failed", "The stack trace"],
      answers: [0, 1],
      explanation: "Clients need something to report (request ID) and a generic message. Queries and stacks belong in server logs.",
    },
  ],

  recap: [
    "Error middleware has four parameters and is registered after all routes.",
    "Throwing, `next(err)` and (Express 5) rejected promises all route to error handlers; deferred callback throws do not.",
    "Express 4 needed wrappers or `express-async-errors` for async handlers.",
    "Use typed HttpError classes and one handler that maps them to safe, consistent responses.",
    "404s are not errors by default: add a catch-all middleware after the routes.",
  ],

  flashcards: [
    { id: "fc-err-sig", kind: "syntax", front: "Error handler signature?", back: "`(err, req, res, next)`: all four declared, registered last." },
    { id: "fc-v5-async", kind: "concept", front: "What did Express 5 change about async errors?", back: "Rejected promises returned from middleware/handlers are forwarded to `next(err)` automatically." },
    { id: "fc-headers-sent-err", kind: "mistake", front: "Error after streaming started: what should the handler do?", back: "`if (res.headersSent) return next(err)` so Express closes the connection." },
    { id: "fc-operational", kind: "interview", front: "Operational vs programmer error?", back: "Operational: expected runtime failure to handle (404, timeout). Programmer: a bug; return 500, log, fix." },
  ],

  references: [
    { label: "Express: Error handling", url: "https://expressjs.com/en/guide/error-handling.html" },
    { label: "Express: Migrating to Express 5 (rejected promises)", url: "https://expressjs.com/en/guide/migrating-5.html" },
    { label: "Node.js: process 'unhandledRejection'", url: "https://nodejs.org/api/process.html#event-unhandledrejection" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const middlewareAndErrors: Module = {
  slug: "middleware-and-errors",
  title: "Middleware and Error Handling",
  level: "intermediate",
  introduction: "Middleware is the heart of Express: every feature, from body parsing to authentication, is a function in an ordered pipeline. This module explains exactly how that pipeline runs, how to write and order middleware, and how errors (including async ones in Express 5) are routed to a single, safe error handler.",
  objectives: [
    "Predict middleware execution order and scope",
    "Use built-in and third-party middleware and write your own factories",
    "Centralise error handling with four-argument middleware",
    "Explain Express 5's async error forwarding and its limits",
  ],
  lessons: [middlewarePipeline, errorHandling],
  quiz: [
    {
      id: "m2-order",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Requests to `/api/orders` are logged twice and rate-limited before CORS headers are added, so browsers see CORS errors on 429 responses. What should change?",
      options: ["Add CORS inside each route", "Register cors before the rate limiter and remove the duplicate logger", "Move the error handler first", "Use next('route') in the logger"],
      answer: 1,
      explanation: "Middleware order is policy. CORS must run before anything that can respond (including the limiter) so every response carries CORS headers.",
    },
    {
      id: "m2-error-mode",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "After `next(err)` is called, which functions does Express invoke next?",
      options: ["Every remaining middleware", "Only remaining four-parameter middleware whose path matches", "Only the default handler", "Route handlers for the same path"],
      answer: 1,
      explanation: "Error mode skips regular middleware and runs matching error handlers in order.",
    },
    {
      id: "m2-async",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`express-async-errors` is still required in Express 5 to catch rejected promises in handlers.",
      answer: false,
      explanation: "Express 5 handles this natively.",
    },
    {
      id: "m2-body",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "`req.body` is undefined only for `POST /webhooks`. The app has `app.use('/api', express.json())`. Why?",
      options: ["Webhooks cannot have bodies", "The parser is scoped to `/api`, and `/webhooks` is outside it", "JSON parsing is disabled in Express 5", "The webhook route must be async"],
      answer: 1,
      explanation: "Path-scoped middleware only runs for its prefix.",
    },
    {
      id: "m2-finish",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which `res` event fires once the response has been fully handed to the OS? (event name)",
      accepted: ["finish", "'finish'", "\"finish\""],
      explanation: "`res.on('finish')` is the hook for logging status and duration after the response.",
    },
  ],
  assignment: {
    title: "Observability and error pipeline",
    brief: "Extend your notes API from module 1 with a deliberate middleware stack and centralised error handling.",
    requirements: [
      "Add request-ID and timing middleware (factory style) that log method, path, status and duration on `finish`",
      "Scope `express.json({ limit: '20kb' })` to `/api` and map oversized and malformed bodies to 413/400",
      "Create HttpError classes and throw them from handlers instead of responding inline",
      "Add a 404 catch-all and a single error handler returning `{ error, code, requestId }`",
    ],
    acceptanceCriteria: [
      "An async handler that throws returns the JSON error format (no wrappers used)",
      "Unknown routes return 404 JSON, not Express's HTML page",
      "500 responses never contain stack traces or driver messages",
      "Every log line includes the request ID, and the same ID is returned in `X-Request-Id`",
    ],
    stretchGoals: ["Use AsyncLocalStorage so services can log with the request ID without passing it around"],
  },
  summary: [
    "Middleware runs in registration order; each one responds, calls next() or calls next(err).",
    "Scope middleware by app, path, router or route; write configurable middleware as factories.",
    "Error handlers have four parameters, come last, and centralise status mapping and logging.",
    "Express 5 forwards rejected promises; callbacks that throw later are still uncaught.",
  ],
};

export default middlewareAndErrors;
