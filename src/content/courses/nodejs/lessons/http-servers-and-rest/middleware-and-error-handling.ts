import type { Lesson } from "@/types/content";

const middlewareAndErrorHandling: Lesson = {
  slug: "middleware-and-error-handling",
  title: "Middleware and Error Handling",
  level: "intermediate",
  minutes: 45,
  summary: "Compose request pipelines with middleware (next, ordering, the onion model), and handle errors properly: operational vs programmer errors, HttpError classes, a central error handler, Express 5 async forwarding, 404s and process-level crash handlers.",
  objectives: [
    "Explain how a middleware pipeline works and implement `compose`/`next` from scratch",
    "Order middleware correctly (logging, security, parsing, auth, routes, 404, errors)",
    "Distinguish operational from programmer errors and model them with error classes",
    "Build one central error handler that never leaks internals, and handle process-level failures",
  ],
  keyConcepts: ["Middleware", "next()", "Onion model", "Middleware order", "Error-handling middleware (4 args)", "Express 5 async errors", "HttpError classes", "Operational vs programmer errors", "404 handler", "unhandledRejection / uncaughtException", "Error cause"],

  what: `**Middleware** is a function that sits in the request pipeline between the server receiving a request and the route handler producing a response. Each middleware can inspect or modify the request, respond early, or pass control onward by calling \`next()\`.

\`\`\`text
request → requestId → logger → helmet → cors → json parser → auth → router → 404 → error handler
\`\`\`

In Express a middleware has the signature \`(req, res, next)\`; an **error-handling middleware** has four parameters, \`(err, req, res, next)\`. Koa and Hono use \`async (ctx, next) => {}\` where \`await next()\` runs everything downstream and then returns, giving the **onion model**.

**Error handling** is the discipline of turning failures into the right response (and log entry) without crashing the process, leaking internals, or hiding bugs.`,

  why: `Cross-cutting concerns (request IDs, logging, authentication, CORS, body parsing, rate limiting, timing) apply to many routes. Without middleware each handler repeats them and some inevitably forget. A pipeline puts each concern in one place and makes the order explicit.

Error handling decides how failures look to users and operators:

- Without a central handler, every route has its own \`try/catch\` with inconsistent status codes and formats.
- Sending \`err.stack\` or SQL error text to clients leaks file paths, library versions and schema details useful to attackers.
- Swallowing errors (\`catch {}\`) turns outages into silent data loss.
- In Express 4, a rejected promise in an \`async\` handler was **not** caught: the request hung and an unhandled rejection crashed the process. Express 5 fixes this, but only if you understand where errors go.`,

  how: `**Express-style pipeline.** The app keeps an ordered list of layers. For each request it starts at index 0. Calling \`next()\` advances to the next matching layer; calling \`next(err)\` (or throwing / rejecting in Express 5) switches to **error mode**: normal middleware is skipped and only four-argument error handlers run. If nothing handles the request, Express's final handler sends \`404\` (or \`500\` for an error).

**Onion model.** In \`compose\`-style frameworks, \`await next()\` returns once all downstream middleware have finished, so code *after* \`next()\` runs on the way back out. That is how a timing or logging middleware measures the full request, and how an outer \`try/catch\` around \`await next()\` becomes the global error handler.

**Error flow.** Code throws typed errors (\`new NotFoundError("User 7")\`); nothing in between catches them unless it can add value; the central handler maps known (operational) errors to their status and message, logs unknown ones with full detail, and returns a generic \`500\` to the client. Errors that escape everything reach \`process\`-level handlers, which log and exit so the process manager restarts a clean instance.`,

  subtopics: [
    {
      title: "Writing middleware",
      body: `A middleware must do exactly one of: call \`next()\`, call \`next(err)\`, or end the response. Doing none leaves the request hanging; doing two (e.g. \`res.json()\` then \`next()\`) causes \`ERR_HTTP_HEADERS_SENT\`. Middleware can be global (\`app.use(fn)\`), mounted on a path prefix (\`app.use("/admin", fn)\`), or attached to a single route (\`app.get("/x", auth, handler)\`). Configurable middleware is written as a **factory** that returns the function.`,
      code: {
        language: "javascript",
        code: `import { randomUUID } from "node:crypto";

export function requestId({ header = "x-request-id" } = {}) {
  return (req, res, next) => {
    req.id = req.get(header) ?? randomUUID();
    res.set(header, req.id);
    next();
  };
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.role !== role) return next(new ForbiddenError());
    next();
  };
}`,
      },
    },
    {
      title: "Ordering middleware",
      body: `Order is behaviour. A typical Express 5 app:

1. Request ID and logger (so every later log line, including errors, has the ID)
2. Security headers (\`helmet\`), CORS
3. Rate limiting (before expensive work)
4. Body parsers (\`express.json({ limit })\`), cookie parser
5. Authentication (populates \`req.user\`)
6. Routers
7. **404 handler** (a normal middleware after all routes)
8. **Error handler** (four arguments, registered last)

Putting the JSON parser after the router means \`req.body\` is \`undefined\`; putting the error handler before routes means it never sees their errors.`,
    },
    {
      title: "Operational vs programmer errors",
      body: `- **Operational errors** are expected failures in a correct program: invalid input, resource not found, permission denied, a downstream timeout, a unique-constraint violation. Handle them: map to a 4xx (or 503), log at info/warn level, keep serving.
- **Programmer errors** are bugs: \`TypeError: Cannot read properties of undefined\`, wrong arguments, broken invariants. You cannot "handle" a bug at runtime. Return a generic 500, log with full stack at error level, alert, and fix the code.

Model operational errors as classes with a \`status\` and a safe, client-facing message. Anything that is *not* one of your classes is treated as a bug.`,
      code: {
        language: "javascript",
        code: `export class HttpError extends Error {
  constructor(status, message, options) {
    super(message, options);            // options.cause keeps the original error
    this.name = new.target.name;
    this.status = status;
    this.expose = status < 500;         // safe to show the message to clients
  }
}
export class NotFoundError extends HttpError {
  constructor(what = "Resource") { super(404, \`\${what} not found\`); }
}
export class ConflictError extends HttpError {
  constructor(message, options) { super(409, message, options); }
}`,
      },
    },
    {
      title: "The central error handler",
      body: `Express recognises an error handler by its **arity**: exactly four declared parameters \`(err, req, res, next)\`. Register it after everything else. It should:

1. If \`res.headersSent\` is true (an error during streaming), delegate with \`next(err)\` so Express closes the connection.
2. Decide the status: \`err.status\` for known errors, otherwise 500.
3. Log: operational errors briefly, unknown errors with stack and request context (ID, method, path, user).
4. Respond in a consistent format (e.g. Problem Details), **never** including \`err.stack\` or raw database messages in production.

Third-party errors often carry their own codes; translate them at the boundary (a Postgres \`23505\` unique violation becomes \`ConflictError\`), using \`{ cause }\` to keep the original for logs.`,
    },
    {
      title: "Async errors: Express 4 vs Express 5",
      body: `In **Express 4**, only synchronous throws were caught. A rejected promise from an \`async\` handler was ignored by Express: the request hung and Node reported an unhandled rejection. Projects wrapped every handler (\`asyncHandler(fn)\`) or used \`express-async-errors\`.

In **Express 5**, if a handler or middleware returns a promise that rejects, Express calls \`next(err)\` for you. Remove the wrappers. Errors thrown in callbacks *outside* the promise chain (inside a \`setTimeout\`, an event listener, a stream \`'data'\` handler) are still not caught by anyone; promisify such code or pass errors to \`next\` explicitly.`,
    },
    {
      title: "Process-level handlers: last resort, then exit",
      body: `- \`process.on("unhandledRejection", ...)\`: since Node 15 the default mode is \`throw\`, so an unhandled rejection crashes the process like an uncaught exception.
- \`process.on("uncaughtException", ...)\`: after one, the process is in an **unknown state** (half-finished operations, leaked locks). The Node docs are explicit: it is not safe to resume.

Use these hooks only to **log** the error (synchronously or with a short flush) and **exit with a non-zero code**, letting the process manager (systemd, Docker, Kubernetes, PM2) start a fresh instance. Ideally stop accepting new requests and give in-flight ones a few seconds first (graceful shutdown is covered in the deployment lesson).`,
      code: {
        language: "javascript",
        code: `process.on("uncaughtException", (err, origin) => {
  logger.fatal({ err, origin }, "uncaught exception, exiting");
  process.exit(1);
});
process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "unhandled rejection, exiting");
  process.exit(1);
});`,
      },
    },
  ],

  syntax: {
    body: "Middleware, 404 and error handler in Express 5:",
    code: {
      language: "javascript",
      code: `const app = express();

app.use(requestId());                         // (req, res, next)
app.use(express.json({ limit: "100kb" }));
app.use("/v1/users", usersRouter);

app.use((req, res, next) => {                 // 404: nothing matched
  next(new NotFoundError(\`Route \${req.method} \${req.path}\`));
});

app.use((err, req, res, next) => {            // 4 params = error handler
  if (res.headersSent) return next(err);
  const status = err.status ?? 500;
  if (status >= 500) req.log.error({ err }, "request failed");
  res.status(status).json({
    title: err.expose ? err.message : "Internal Server Error",
    status,
    requestId: req.id,
  });
});`,
    },
  },

  examples: [
    {
      id: "onion-compose",
      title: "The onion model: compose with async next()",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function compose(middleware) {
  return function run(ctx) {
    let lastIndex = -1;
    function dispatch(i) {
      if (i <= lastIndex) return Promise.reject(new Error("next() called multiple times"));
      lastIndex = i;
      const fn = middleware[i];
      if (!fn) return Promise.resolve();
      try {
        return Promise.resolve(fn(ctx, () => dispatch(i + 1)));
      } catch (err) {
        return Promise.reject(err);
      }
    }
    return dispatch(0);
  };
}

const log = [];
const app = compose([
  async (ctx, next) => { log.push("timer in"); await next(); log.push("timer out"); },
  async (ctx, next) => { log.push("auth in"); ctx.user = "ada"; await next(); log.push("auth out"); },
  async (ctx) => { log.push("handler for " + ctx.user); ctx.body = { ok: true }; },
]);

const ctx = {};
await app(ctx);
console.log(log);
console.log(ctx.body);`,
      expectedOutput: `[ 'timer in', 'auth in', 'handler for ada', 'auth out', 'timer out' ]
{ ok: true }`,
      explanation: "Each `await next()` runs the rest of the pipeline and then resumes, so the first middleware wraps everything: ideal for timing, logging and a global `try/catch`. The `lastIndex` guard catches a classic bug, calling `next()` twice. This is essentially the code inside `koa-compose`.",
    },
    {
      id: "express-style-pipeline",
      title: "Express-style next(err): skipping to the error handler",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createApp() {
  const stack = [];
  return {
    use(fn) { stack.push(fn); },
    async handle(req) {
      const res = { status: 200, body: undefined };
      let i = 0;
      async function next(err) {
        const layer = stack[i++];
        if (!layer) {
          if (err) { res.status = 500; res.body = "Internal Server Error"; }
          return;
        }
        const isErrorHandler = layer.length === 4;
        try {
          if (err && isErrorHandler) await layer(err, req, res, next);
          else if (!err && !isErrorHandler) await layer(req, res, next);
          else await next(err); // skip layers that do not fit the current mode
        } catch (e) {
          await next(e); // like Express 5: throws and rejections become next(err)
        }
      }
      await next();
      return res;
    },
  };
}

const app = createApp();
app.use((req, res, next) => { req.trace = ["parsed"]; return next(); });
app.use(async (req, res, next) => {
  if (req.path === "/boom") throw new Error("db connection lost");
  if (req.path === "/users/7") { res.body = { id: 7 }; return; }
  return next();
});
app.use((req, res, next) => next(Object.assign(new Error("Not found"), { status: 404 })));
app.use((err, req, res, next) => {
  res.status = err.status ?? 500;
  res.body = res.status < 500 ? err.message : "Internal Server Error";
});

console.log(await app.handle({ path: "/users/7" }));
console.log(await app.handle({ path: "/nope" }));
console.log(await app.handle({ path: "/boom" }));`,
      expectedOutput: `{ status: 200, body: { id: 7 } }
{ status: 404, body: 'Not found' }
{ status: 500, body: 'Internal Server Error' }`,
      explanation: "The dispatcher uses `fn.length` to tell error handlers (4 params) from normal middleware, exactly like Express. Once an error exists, normal middleware is skipped until an error handler is found. The thrown database error is turned into a generic 500 so its message never reaches the client, while the 404 (an expected, operational error) shows its message.",
    },
    {
      id: "error-classes-mapping",
      title: "Advanced: error classes, cause and a safe error response",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class HttpError extends Error {
  constructor(status, message, options) {
    super(message, options);
    this.name = new.target.name;
    this.status = status;
    this.expose = status < 500;
  }
}
class ConflictError extends HttpError {
  constructor(message, options) { super(409, message, options); }
}

// Translate a driver error at the boundary (Postgres unique violation = 23505).
async function createUser(email) {
  try {
    const err = new Error('duplicate key value violates unique constraint "users_email_key"');
    err.code = "23505";
    throw err;
  } catch (err) {
    if (err.code === "23505") throw new ConflictError("Email already registered", { cause: err });
    throw err;
  }
}

function toResponse(err, { production }) {
  const status = err instanceof HttpError ? err.status : 500;
  const body = { status, title: err.expose ? err.message : "Internal Server Error" };
  if (!production && !err.expose) body.detail = err.message;
  return body;
}

try {
  await createUser("ada@example.com");
} catch (err) {
  console.log(err.name, err instanceof HttpError);
  console.log(toResponse(err, { production: true }));
  console.log("logged cause:", err.cause.code);
}
const bug = new TypeError("Cannot read properties of undefined (reading 'id')");
console.log(toResponse(bug, { production: true }));
console.log(toResponse(bug, { production: false }));`,
      expectedOutput: `ConflictError true
{ status: 409, title: 'Email already registered' }
logged cause: 23505
{ status: 500, title: 'Internal Server Error' }
{ status: 500, title: 'Internal Server Error', detail: "Cannot read properties of undefined (reading 'id')" }`,
      explanation: "`new.target.name` gives each subclass the right `name` without repeating it. The database error is translated into a domain-level `ConflictError` with the original attached as `cause` (ES2022), so the client gets a clear 409 while logs keep the driver details. Unknown errors (bugs) become a generic 500 in production and only reveal their message in development. Note how `util.inspect` switches to double quotes when a string contains single quotes.",
    },
    {
      id: "express5-production-setup",
      title: "Real-world: Express 5 pipeline with central error handling (Node only)",
      level: "real-world",
      language: "javascript",
      filename: "src/app.mjs",
      code: `import express from "express";
import helmet from "helmet";
import pino from "pino";
import pinoHttp from "pino-http";
import { HttpError, NotFoundError } from "./errors.mjs";
import { usersRouter } from "./routes/users.mjs";

const logger = pino();
export const app = express();

app.disable("x-powered-by");
app.use(pinoHttp({ logger }));               // adds req.id and req.log
app.use(helmet());
app.use(express.json({ limit: "100kb" }));

app.use("/v1/users", usersRouter);           // async handlers, no try/catch needed in Express 5

app.use((req, res, next) => next(new NotFoundError(\`Route \${req.method} \${req.path}\`)));

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  // body-parser errors carry status/expose too (400 bad JSON, 413 too large)
  const status = err instanceof HttpError || err.expose ? err.status : 500;
  if (status >= 500) req.log.error({ err }, "unhandled error");
  else req.log.info({ err: { name: err.name, message: err.message } }, "request rejected");
  res.status(status).type("application/problem+json").json({
    type: "about:blank",
    title: status >= 500 ? "Internal Server Error" : err.message,
    status,
    instance: req.originalUrl,
    requestId: req.id,
  });
});

process.on("unhandledRejection", (reason) => { logger.fatal({ err: reason }, "unhandledRejection"); process.exit(1); });
process.on("uncaughtException", (err) => { logger.fatal({ err }, "uncaughtException"); process.exit(1); });

// $ curl -s localhost:3000/v1/nope
// {"type":"about:blank","title":"Route GET /v1/nope not found","status":404,"instance":"/v1/nope","requestId":1}
// $ curl -s localhost:3000/v1/users -H 'content-type: application/json' -d '{bad'
// {"type":"about:blank","title":"Expected property name or '}' in JSON at position 1 (line 1 column 2)","status":400,"instance":"/v1/users","requestId":2}`,
      explanation: "Order matters: logging first (so every line has `req.id`), then security headers, body parsing, routers, the 404 middleware and finally the error handler. Errors from body-parser are already `http-errors` objects with `status` and `expose`, so they are reported as 400/413 instead of 500. Process-level handlers log and exit; the orchestrator restarts the service.",
    },
  ],

  visualization: {
    id: "node-middleware-pipeline",
    caption: "Send requests through the pipeline and watch each layer either call `next()`, respond early, or raise an error. When an error occurs, notice how normal middleware is skipped until the error handler at the end of the stack.",
  },

  internals: `### How Express dispatches

\`app.use\` and \`app.get\` push **Layer** objects onto the router's stack. Each layer has a path matcher and a handler. The router's internal \`next(err)\` function loops from the current index: it skips layers whose path does not match, skips request handlers when \`err\` is set, and skips error handlers (\`fn.length === 4\`) when it is not. In Express 5 (router v2) each handler call is wrapped so that a returned promise that rejects calls \`next(err)\`; a thrown synchronous error is caught with \`try/catch\` the same way. When the stack is exhausted, the **finalhandler** package sends 404 or, for an error, \`err.status\`/\`err.statusCode\` (or 500) with a plain HTML body.

Because arity is detected with \`Function.prototype.length\`, an error handler written with a default parameter (\`(err, req, res, next = noop)\`) or rest parameters has a length below 4 and is treated as normal middleware. Bundlers that drop unused parameters can cause the same bug, which is why linters warn on removing the unused \`next\`.

### Errors and the event loop

\`try/catch\` only catches errors thrown on the same call stack or awaited promises. A \`throw\` inside a \`setTimeout\` callback or an EventEmitter listener happens on a new stack, escapes every middleware and becomes an \`uncaughtException\`. An \`'error'\` event emitted with no listener is thrown the same way. That is why streams and emitters inside handlers need explicit \`'error'\` handling (or \`pipeline\`/\`once\` which convert them to rejections).`,

  mistakes: [
    {
      title: "Error handler with three parameters",
      explanation: "Express identifies error handlers by `fn.length === 4`. Dropping the unused `next` turns it into a normal middleware that never receives errors.",
      wrong: { language: "javascript", code: `app.use((err, req, res) => {\n  res.status(500).json({ error: err.message });\n});` },
      right: { language: "javascript", code: `// eslint-disable-next-line no-unused-vars\napp.use((err, req, res, next) => {\n  res.status(err.status ?? 500).json({ title: err.expose ? err.message : "Internal Server Error" });\n});` },
    },
    {
      title: "Sending a response and calling next()",
      explanation: "After `res.json()`, calling `next()` lets later handlers try to respond again: `ERR_HTTP_HEADERS_SENT`. Use `return res.json(...)`.",
      wrong: { language: "javascript", code: `if (!req.user) res.status(401).json({ title: "Unauthorized" });\nnext();` },
      right: { language: "javascript", code: `if (!req.user) return res.status(401).json({ title: "Unauthorized" });\nnext();` },
    },
    {
      title: "Leaking stack traces and internal messages",
      explanation: "`res.status(500).json({ error: err.stack })` reveals file paths, dependencies and sometimes SQL. Log details server-side; send a generic message plus a request ID clients can quote to support.",
    },
    {
      title: "Keeping the process alive after uncaughtException",
      explanation: "Logging and continuing leaves the process in an unknown state (open transactions, held locks, corrupt in-memory caches). Log and exit; let the supervisor restart it.",
      wrong: { language: "javascript", code: `process.on("uncaughtException", (err) => console.error(err)); // and keep serving` },
      right: { language: "javascript", code: `process.on("uncaughtException", (err) => {\n  logger.fatal({ err }, "uncaught exception");\n  process.exit(1);\n});` },
    },
    {
      title: "Throwing inside a callback that Express cannot see",
      explanation: "Errors thrown inside timers, event listeners or callback APIs are not part of the handler's promise, so Express 5 cannot forward them. Promisify (`await once(stream, \"end\")`, `fs/promises`) or call `next(err)` yourself.",
      wrong: { language: "javascript", code: `app.get("/r", (req, res) => {\n  stream.on("data", (d) => { if (bad(d)) throw new Error("bad"); }); // crashes the process\n});` },
      right: { language: "javascript", code: `app.get("/r", async (req, res) => {\n  for await (const d of stream) { if (bad(d)) throw new BadRequestError("bad"); }\n  res.end();\n});` },
    },
  ],

  bestPractices: [
    "Keep each middleware single-purpose and configurable through a factory function.",
    "Register in a deliberate order: request ID/logging, security, rate limiting, parsing, auth, routes, 404, error handler.",
    "Throw typed errors (`HttpError` subclasses) from anywhere; handle them in one central error handler.",
    "Translate third-party errors at the boundary and keep the original as `cause`.",
    "Never send stacks or raw internal messages to clients; include a request ID instead.",
    "In Express 5 drop `asyncHandler` wrappers; still guard callback-style code.",
    "Use process-level handlers only to log and exit with a non-zero code.",
  ],

  interview: [
    {
      question: "How does Express know a middleware is an error handler?",
      answer: "By its arity: Function.prototype.length must be 4, i.e. (err, req, res, next). When next(err) is called (or, in Express 5, a handler throws or rejects), the router skips regular middleware and runs the next 4-argument handler whose path matches.",
      level: "beginner",
    },
    {
      question: "What is the difference between operational and programmer errors, and how does it affect handling?",
      answer: "Operational errors are expected runtime conditions in correct code (validation failures, not found, timeouts, conflicts); you handle them with appropriate status codes and keep running. Programmer errors are bugs (TypeError, wrong arguments, broken invariants); you cannot recover meaningfully, so you return a generic 500, log with full context and fix the code. For uncaught bugs at process level, the safe response is to log and restart the process.",
      level: "intermediate",
    },
    {
      question: "What changed about async error handling in Express 5, and what is still not covered?",
      answer: "Express 5 forwards rejected promises returned by middleware and handlers to next(err), so async handlers no longer need wrappers. Errors thrown asynchronously outside that promise, e.g. in setTimeout callbacks, event listeners or callback-style APIs, are still not caught and become uncaught exceptions; such code must be promisified or call next(err) explicitly.",
      level: "intermediate",
    },
    {
      question: "Explain the onion model and give a use case.",
      answer: "In compose-style frameworks (Koa, Hono), each middleware awaits next(), which runs all downstream middleware and resolves when they finish. Code before next() runs on the way in and code after it on the way out. A timing middleware records the start, awaits next(), then logs the duration and sets a header; a try/catch around await next() in the first middleware acts as the global error handler.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "implement-compose",
      title: "Implement compose()",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`compose(middleware)\` that takes an array of \`async (ctx, next) => {}\` functions and returns \`(ctx) => Promise\`.

- \`next()\` runs the next middleware and returns a promise that resolves when it (and everything after it) finishes.
- Calling \`next()\` after the last middleware resolves immediately.
- If a middleware calls \`next()\` **twice**, the second call must reject with an error whose message is \`"next() called multiple times"\`.
- Errors (sync throws or rejections) must propagate as a rejected promise.`,
      requirements: ["Onion order (code after await next() runs on the way out)", "Guard against calling next() twice", "Propagate sync and async errors as rejections"],
      starter: `function compose(middleware) {
  return async function (ctx) {
    for (const fn of middleware) await fn(ctx, async () => {});
  };
}
`,
      hints: [
        "Write an inner `dispatch(i)` that calls `middleware[i](ctx, () => dispatch(i + 1))`.",
        "Track the highest index dispatched so far; if `dispatch(i)` is called with `i <= lastIndex`, return a rejected promise. Wrap the call in `try/catch` and `Promise.resolve` it.",
      ],
      tests: [
        {
          description: "onion order",
          call: `(async () => { const log = []; await compose([async (c, n) => { log.push(1); await n(); log.push(6); }, async (c, n) => { log.push(2); await n(); log.push(5); }, async (c, n) => { log.push(3); await n(); log.push(4); }])({}); return log; })()`,
          expected: [1, 2, 3, 4, 5, 6],
        },
        {
          description: "errors propagate to the caller",
          call: `compose([async (c, n) => { await n(); }, () => { throw new Error("boom"); }])({}).then(() => "ok", (e) => e.message)`,
          expected: "boom",
        },
        {
          description: "outer try/catch catches downstream errors",
          call: `(async () => { const ctx = {}; await compose([async (c, n) => { try { await n(); } catch (e) { c.status = 500; c.msg = e.message; } }, async () => { throw new Error("db down"); }])(ctx); return ctx; })()`,
          expected: { status: 500, msg: "db down" },
        },
        {
          description: "calling next twice rejects",
          call: `compose([async (c, n) => { await n(); await n(); }])({}).then(() => "ok", (e) => e.message)`,
          expected: "next() called multiple times",
          hidden: true,
        },
      ],
      solution: `function compose(middleware) {
  return function (ctx) {
    let lastIndex = -1;
    function dispatch(i) {
      if (i <= lastIndex) return Promise.reject(new Error("next() called multiple times"));
      lastIndex = i;
      const fn = middleware[i];
      if (!fn) return Promise.resolve();
      try {
        return Promise.resolve(fn(ctx, () => dispatch(i + 1)));
      } catch (err) {
        return Promise.reject(err);
      }
    }
    return dispatch(0);
  };
}`,
      explanation: "Recursion through `dispatch(i + 1)` gives the onion: each middleware's `next` is a promise for the rest of the chain. `Promise.resolve` normalises sync middleware, and the `try/catch` turns synchronous throws into rejections so callers see one error channel. The index guard detects double `next()` calls, which would otherwise run downstream handlers twice and send two responses.",
    },
    {
      kind: "code",
      id: "error-to-response",
      title: "Map errors to safe responses",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`toErrorResponse(err, { production })\` returning \`{ status, body }\`:

- If \`err.status\` is an integer from 400 to 499: use it, and \`body = { title: err.message }\`.
- If \`err.status\` is an integer from 500 to 599: use it, but \`body = { title: "Internal Server Error" }\`.
- Anything else (no status, invalid status, non-Error values): status \`500\`, \`body = { title: "Internal Server Error" }\`.
- When \`production\` is \`false\` and the status is 5xx, also add \`body.detail\` with \`String(err?.message ?? err)\`.`,
      requirements: ["Expose messages only for 4xx", "Treat invalid or missing status as 500", "Add detail only outside production", "Handle thrown non-Error values"],
      starter: `function toErrorResponse(err, { production }) {
  return { status: err.status, body: { title: err.message } };
}
`,
      hints: [
        "Compute `status` first: `Number.isInteger(err?.status) && err.status >= 400 && err.status <= 599 ? err.status : 500`.",
        "`throw \"oops\"` gives a string, so use optional chaining (`err?.message`) and `String(...)` for the detail.",
      ],
      tests: [
        { description: "4xx exposes message", call: `toErrorResponse(Object.assign(new Error("User not found"), { status: 404 }), { production: true })`, expected: { status: 404, body: { title: "User not found" } } },
        { description: "unknown error hides message in production", call: `toErrorResponse(new TypeError("x is undefined"), { production: true })`, expected: { status: 500, body: { title: "Internal Server Error" } } },
        { description: "dev adds detail", call: `toErrorResponse(new TypeError("x is undefined"), { production: false })`, expected: { status: 500, body: { title: "Internal Server Error", detail: "x is undefined" } } },
        { description: "503 keeps status but hides message", call: `toErrorResponse(Object.assign(new Error("pool exhausted"), { status: 503 }), { production: true })`, expected: { status: 503, body: { title: "Internal Server Error" } } },
        { description: "invalid status and non-Error values", call: `[toErrorResponse(Object.assign(new Error("weird"), { status: 200 }), { production: true }).status, toErrorResponse("oops", { production: false }).body.detail]`, expected: [500, "oops"], hidden: true },
      ],
      solution: `function toErrorResponse(err, { production }) {
  const s = err?.status;
  const status = Number.isInteger(s) && s >= 400 && s <= 599 ? s : 500;
  if (status < 500) return { status, body: { title: err.message } };
  const body = { title: "Internal Server Error" };
  if (!production) body.detail = String(err?.message ?? err);
  return { status, body };
}`,
      explanation: "Client errors are the caller's to fix, so their message is safe and useful. Server errors are yours: their messages may contain internals, so production shows a generic title (pair it with a request ID and server-side logging). Validating the status protects against libraries that set nonsense values, and JavaScript allows throwing any value, so the handler must cope with non-Error throws.",
    },
  ],

  quiz: [
    {
      id: "q-order",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`req.body` is always `undefined` in this Express 5 app. Why?",
      code: {
        language: "javascript",
        code: `app.use("/v1/users", usersRouter);
app.use(express.json());`,
      },
      options: ["Express 5 removed express.json", "The JSON parser is registered after the router, so it runs too late", "The client must send text/plain", "req.body only works with app.post"],
      answer: 1,
      explanation: "Middleware runs in registration order; the router handles the request before the parser ever runs. In Express 5, `req.body` is `undefined` when no parser ran.",
    },
    {
      id: "q-arity",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`app.use((err, req, res) => res.status(500).end())` is treated as an error-handling middleware by Express.",
      answer: false,
      explanation: "Error handlers need four declared parameters; this function has a length of 3 and is treated as ordinary middleware (with `err` actually being `req`).",
    },
    {
      id: "q-onion-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With a Koa-style compose, what does this log?",
      code: {
        language: "javascript",
        code: `compose([
  async (c, next) => { console.log("A1"); await next(); console.log("A2"); },
  async (c, next) => { console.log("B1"); await next(); console.log("B2"); },
])({});`,
      },
      options: ["A1 A2 B1 B2", "A1 B1 B2 A2", "A1 B1 A2 B2", "B1 B2 A1 A2"],
      answer: 1,
      explanation: "Code after `await next()` runs once everything downstream has finished, so the inner middleware unwinds first.",
    },
    {
      id: "q-error-types",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which are **operational** errors that a handler should translate into a 4xx/503 response? (Select all that apply)",
      options: ["Email already registered (unique violation)", "`TypeError: Cannot read properties of undefined`", "Upstream payment API timed out", "Request body fails schema validation", "Calling a function with arguments in the wrong order"],
      answers: [0, 2, 3],
      explanation: "Conflicts, downstream timeouts and invalid input are expected conditions. TypeErrors and wrong argument order are bugs (programmer errors).",
    },
    {
      id: "q-uncaught",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "What should an `uncaughtException` handler in a web service do?",
      options: ["Log and continue serving requests", "Log the error, then exit with a non-zero code so the supervisor restarts the process", "Restart the HTTP server object in-process", "Nothing; never register one"],
      answer: 1,
      explanation: "After an uncaught exception the process state is unknown. Log (optionally drain briefly) and exit; a fresh process is the only safe recovery.",
    },
  ],

  recap: [
    "Middleware either calls next(), calls next(err), or ends the response, exactly one of them.",
    "Order defines behaviour: logging, security, parsing, auth, routes, 404, error handler.",
    "Error handlers have 4 parameters; Express 5 forwards async rejections to them automatically.",
    "Operational errors map to 4xx/503 with safe messages; bugs become a generic 500 and an alert.",
    "Translate driver errors at the boundary and keep the original as `cause`.",
    "uncaughtException / unhandledRejection: log and exit, never continue.",
  ],

  flashcards: [
    { id: "fc-mw-sig", kind: "syntax", front: "Express middleware vs error handler signatures?", back: "`(req, res, next)` vs `(err, req, res, next)` (must declare 4 params)." },
    { id: "fc-onion", kind: "concept", front: "What is the onion model?", back: "`await next()` runs downstream middleware and returns, so code after it runs on the way out (timing, logging, global try/catch)." },
    { id: "fc-op-vs-prog", kind: "definition", front: "Operational vs programmer error?", back: "Operational: expected failures in correct code (not found, timeout). Programmer: bugs (TypeError). Handle the first; fix the second." },
    { id: "fc-express5-async", kind: "interview", front: "Do Express 5 async handlers need try/catch to reach the error handler?", back: "No. Rejected promises are forwarded to next(err) automatically." },
    { id: "fc-headers-sent-errors", kind: "mistake", front: "Error occurs mid-stream after headers were sent. What should the error handler do?", back: "Delegate with `next(err)` so Express destroys the connection; you cannot change the status anymore." },
  ],

  references: [
    { label: "Express: Using middleware", url: "https://expressjs.com/en/guide/using-middleware.html" },
    { label: "Express: Error handling", url: "https://expressjs.com/en/guide/error-handling.html" },
    { label: "Node.js API: process 'uncaughtException'", url: "https://nodejs.org/api/process.html#event-uncaughtexception" },
    { label: "Node.js API: Errors", url: "https://nodejs.org/api/errors.html" },
    { label: "MDN: Error cause", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause" },
  ],
};

export default middlewareAndErrorHandling;
