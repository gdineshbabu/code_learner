import type { Lesson } from "@/types/content";

const logging: Lesson = {
  slug: "logging",
  title: "Production Logging: Structured Logs, Request IDs and Observability",
  level: "intermediate",
  minutes: 40,
  summary: "Replace console.log with structured JSON logging (pino): levels, child loggers, redaction, worker-thread transports, pino-http request logs, correlation IDs with AsyncLocalStorage, and how logs fit with metrics and traces.",
  objectives: [
    "Explain why console.log is a poor production logger and what structured logging fixes",
    "Configure pino with levels, child loggers, redaction and transports",
    "Attach a request ID to every log line with pino-http and AsyncLocalStorage",
    "Decide what to log at each level and what must never be logged",
  ],
  keyConcepts: ["Structured (JSON) logging", "Log levels", "pino", "Child loggers", "Redaction", "Transports (worker threads)", "pino-http", "Correlation / request ID", "AsyncLocalStorage", "OpenTelemetry", "diagnostics_channel"],

  what: `**Logging** is recording what a running program did so that humans and machines can investigate it later. In production you cannot attach a debugger; logs, together with **metrics** (numbers over time) and **traces** (the path of one request across services), are how you find out why something broke.

**Structured logging** means each log entry is a machine-parseable record, usually one JSON object per line, with consistent fields:

\`\`\`json
{"level":50,"time":1700000000000,"service":"orders","reqId":"8f2c…","userId":42,"err":{"type":"Error","message":"card declined"},"msg":"payment failed"}
\`\`\`

In Node the de-facto standard is [pino](https://getpino.io): a very fast JSON logger with levels, child loggers, redaction and transports that run in a worker thread. \`pino-http\` adds one log line per HTTP request.`,

  why: `At 3 a.m. during an incident you need to answer questions like "which requests failed for customer 42 in the last ten minutes, and what did they have in common?". That is impossible with \`console.log("error!", err)\` scattered through the code:

- Plain text cannot be filtered by field (\`userId\`, \`status\`, \`durationMs\`) in a log platform (Loki, Elasticsearch, Datadog, CloudWatch).
- Interleaved lines from concurrent requests cannot be grouped without a **request ID**.
- Without levels you cannot reduce noise in production or turn on debug output for a single module.
- Careless logging leaks passwords, tokens and personal data into systems with weaker access controls, which is a security and GDPR problem.
- Heavy synchronous logging blocks the event loop and slows every request.`,

  how: `1. Create **one root logger** at startup from config (\`level\`, \`redact\` paths, base fields like \`service\` and \`version\`).
2. Each log call (\`logger.info(obj, msg)\`) first checks the level: if it is below the threshold it returns immediately, costing almost nothing.
3. Otherwise pino serialises the bindings, the object and the message into a JSON line, applying redaction, and writes it to a destination (stdout by default).
4. **Child loggers** (\`logger.child({ reqId })\`) pre-serialise extra fields once, so every line they emit carries them.
5. Per request, middleware (\`pino-http\`) creates a child logger with a request ID and logs once when the response finishes (status, duration). \`AsyncLocalStorage\` makes that child logger reachable from deep code without passing it through every function.
6. The process writes to **stdout**; the platform (Docker, Kubernetes, systemd) collects the stream and ships it to a log store. Pretty-printing and shipping happen outside the hot path: in a transport worker thread or in a separate process.`,

  subtopics: [
    {
      title: "Why console.log is not a production logger",
      body: `- **No levels**: \`console.log\`/\`console.error\` only choose stdout vs stderr; you cannot raise the threshold to \`warn\` in production.
- **Unstructured**: \`console.log("user", user, "failed")\` uses \`util.inspect\`, producing multi-line text that log platforms cannot parse into fields.
- **Blocking or unbounded**: \`process.stdout\` writes are synchronous for files and terminals (and for pipes on Linux), so heavy logging stalls the event loop; where writes are asynchronous, a slow destination makes data queue in memory.
- **Expensive formatting**: \`util.inspect\` walks objects deeply on every call, even in hot paths.

\`console.*\` is fine for CLIs and quick scripts. For services, use a logger that writes one JSON object per line, filters by level cheaply and can redact.`,
    },
    {
      title: "Log levels and what to log at each",
      body: `pino's levels (numbers in the output) and a practical policy:

| Level | Value | Use for | Example |
|---|---|---|---|
| \`fatal\` | 60 | The process is about to exit | Cannot connect to DB at startup |
| \`error\` | 50 | A request/job failed and needs attention | Unhandled exception in a handler, 5xx |
| \`warn\` | 40 | Unexpected but handled; may need attention | Retry succeeded, deprecated API used, slow query |
| \`info\` | 30 | Important business/lifecycle events | Server started, request completed, order placed |
| \`debug\` | 20 | Detail for developers diagnosing a problem | SQL parameters, cache hit/miss |
| \`trace\` | 10 | Very verbose internals | Every function entry |

Production usually runs at \`info\`. A 4xx caused by the client is usually \`info\` or \`warn\`, not \`error\`: alerting on client mistakes creates noise. Log an error **once**, where it is handled (typically the error middleware from the HTTP module), not at every layer it passes through.`,
    },
    {
      title: "pino: child loggers, serializers, redaction and transports",
      body: `- \`logger.child({ module: "billing" })\` returns a logger whose lines include \`module\`; children are cheap because bindings are serialised once.
- **Serializers** shape complex values: \`pino.stdSerializers.err\` turns an \`Error\` into \`{ type, message, stack, ...props }\`, including \`cause\` chains. Always log errors under the \`err\` key: \`logger.error({ err }, "payment failed")\`.
- **Redaction** with \`redact: ["req.headers.authorization", "*.password"]\` replaces values with \`"[Redacted]"\` (or removes them with \`remove: true\`) using precompiled paths, so it stays fast.
- **Transports** (\`pino.transport({ target: "pino-pretty" })\`) run in a **worker thread** and receive lines through a shared buffer, so formatting and shipping do not block the main thread. Use \`pino-pretty\` only in development; in production write raw JSON to stdout.
- **Log method signature**: object first, message second: \`logger.info({ orderId }, "order placed")\`. Avoid string interpolation such as \`\` \`order \${id} placed\` \`\`, which defeats field search.`,
    },
    {
      title: "Correlation IDs with pino-http and AsyncLocalStorage",
      body: `A **correlation (request) ID** ties together every line produced while handling one request, and, when forwarded in an \`x-request-id\` header (or the W3C \`traceparent\` header), across services.

- \`pino-http\` creates \`req.log\`, a child logger carrying \`req.id\`, and logs \`"request completed"\` with status and \`responseTime\` when the response finishes.
- Code far from the handler (repositories, SDK wrappers) does not have \`req\`. \`AsyncLocalStorage\` (from \`node:async_hooks\`) stores a value for the duration of an async call chain: \`als.run(store, fn)\` makes \`als.getStore()\` return \`store\` inside \`fn\` and in every callback, promise and timer created from it.
- Accept an incoming ID only if it looks valid (length, charset) to prevent log injection, otherwise generate one with \`crypto.randomUUID()\`, and echo it in the response header so support teams can find logs from a customer's report.`,
    },
    {
      title: "Where logs go, and logs vs metrics vs traces",
      body: `Following the Twelve-Factor App, a service writes its log stream to **stdout** and never manages log files or rotation itself. Docker/Kubernetes capture stdout; an agent (Fluent Bit, Vector, the OpenTelemetry Collector, CloudWatch agent) ships it to storage. This keeps the app simple and lets the platform buffer when the log backend is slow.

Logs are one of three signals:

- **Logs**: discrete events with context. Great for "what happened to this request?".
- **Metrics**: aggregated numbers (request rate, error rate, p99 latency, event loop delay). Cheap to store, ideal for dashboards and alerts.
- **Traces**: timed spans of one request across services. Ideal for "where did the 2 seconds go?".

**OpenTelemetry** (\`@opentelemetry/sdk-node\` plus auto-instrumentations) produces traces and metrics and can inject \`trace_id\`/\`span_id\` into pino lines so you can jump from a log line to its trace. Instrumentation libraries hook into Node via \`node:diagnostics_channel\`, a built-in publish/subscribe API on which core modules publish events such as \`http.server.request.start\`.`,
      code: {
        language: "javascript",
        code: `import diagnostics_channel from "node:diagnostics_channel";

// Observe every incoming HTTP request without touching application code
diagnostics_channel.subscribe("http.server.request.start", ({ request }) => {
  console.log("request start", request.method, request.url);
});`,
      },
    },
  ],

  syntax: {
    body: "A typical pino setup and the call signatures you use every day:",
    code: {
      language: "javascript",
      code: `import pino from "pino";

export const logger = pino({
  level: config.logLevel,                       // "info" in production
  base: { service: "orders-api", version: process.env.APP_VERSION },
  redact: { paths: ["req.headers.authorization", "req.headers.cookie", "*.password"], censor: "[Redacted]" },
  transport: config.env === "development" ? { target: "pino-pretty" } : undefined,
});

logger.info("server started");                           // message only
logger.info({ port: 3000 }, "server started");           // fields + message
logger.error({ err }, "payment failed");                 // errors under 'err'
const log = logger.child({ module: "billing" });         // bound fields
log.debug({ sql, params }, "query");                     // skipped cheaply at 'info'
if (logger.isLevelEnabled("debug")) log.debug({ dump: expensive() }, "state");`,
    },
  },

  examples: [
    {
      id: "tiny-structured-logger",
      title: "How a structured logger works: levels and child bindings",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const LEVELS = { trace: 10, debug: 20, info: 30, warn: 40, error: 50, fatal: 60 };

function createLogger({ level = "info", bindings = {}, now = () => Date.now(), write = (line) => console.log(line) } = {}) {
  const threshold = LEVELS[level];
  const logger = {};
  for (const [name, value] of Object.entries(LEVELS)) {
    logger[name] = (obj, msg) => {
      if (value < threshold) return;                   // cheap early exit
      if (typeof obj === "string") { msg = obj; obj = {}; }
      write(JSON.stringify({ level: value, time: now(), ...bindings, ...obj, msg }));
    };
  }
  logger.child = (extra) => createLogger({ level, bindings: { ...bindings, ...extra }, now, write });
  return logger;
}

let t = 1700000000000;                                 // injected clock = deterministic output
const log = createLogger({ bindings: { service: "orders" }, now: () => t++ });

log.debug("cache miss");                               // below 'info': not written
log.info("server started");
const reqLog = log.child({ reqId: "r-1" });
reqLog.warn({ ms: 812 }, "slow query");`,
      expectedOutput: `{"level":30,"time":1700000000000,"service":"orders","msg":"server started"}
{"level":40,"time":1700000000001,"service":"orders","reqId":"r-1","ms":812,"msg":"slow query"}`,
      explanation: "This is pino's design in miniature: numeric levels, an early return below the threshold, one JSON object per line, and child loggers that carry bound fields (`reqId`) automatically. Injecting `now` and `write` makes the logger testable; real pino uses `Date.now()` and writes to stdout through `sonic-boom`.",
    },
    {
      id: "redaction",
      title: "Redacting secrets before they reach the log",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const SENSITIVE = new Set(["password", "authorization", "cookie", "token", "cardnumber"]);

function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, SENSITIVE.has(k.toLowerCase()) ? "[Redacted]" : redact(v)]),
    );
  }
  return value;
}

const incoming = {
  user: "ada",
  password: "hunter2",
  headers: { Authorization: "Bearer eyJhbGciOi...", accept: "application/json" },
  items: [{ sku: "A1", cardNumber: "4242424242424242" }],
};

console.log(JSON.stringify(redact(incoming)));
console.log(incoming.password); // the original object is not mutated`,
      expectedOutput: `{"user":"ada","password":"[Redacted]","headers":{"Authorization":"[Redacted]","accept":"application/json"},"items":[{"sku":"A1","cardNumber":"[Redacted]"}]}
hunter2`,
      explanation: "Redaction must happen **inside the logger**, so a developer who logs a whole request object cannot leak credentials by accident. This version matches key names anywhere (simple but slower); pino's `redact` option compiles explicit paths such as `req.headers.authorization` or `*.password` ahead of time for speed. Redaction is a safety net, not permission to log sensitive objects: prefer logging only the fields you need.",
    },
    {
      id: "als-request-id",
      title: "Advanced: request IDs everywhere with AsyncLocalStorage (Node)",
      level: "advanced",
      language: "javascript",
      filename: "logger.mjs",
      code: `import http from "node:http";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import pino from "pino";

const root = pino({ base: { service: "orders" }, timestamp: false });
const als = new AsyncLocalStorage();

// Any module can call log() and get the current request's child logger
export const log = () => als.getStore()?.logger ?? root;

const VALID_ID = /^[A-Za-z0-9-]{8,64}$/;

async function findOrder(id) {           // deep in the data layer: no req parameter
  await new Promise((r) => setTimeout(r, 5));
  log().debug({ orderId: id }, "loading order");
  return { id, total: 99 };
}

http.createServer((req, res) => {
  const incoming = req.headers["x-request-id"];
  const reqId = typeof incoming === "string" && VALID_ID.test(incoming) ? incoming : randomUUID();
  res.setHeader("x-request-id", reqId);

  als.run({ logger: root.child({ reqId }) }, async () => {
    const order = await findOrder("o-7");
    log().info({ orderId: order.id }, "order served");
    res.end(JSON.stringify(order));
  });
}).listen(3000);

// $ curl -H "x-request-id: test-req-0001" localhost:3000
// stdout (custom 'base' replaces pid/hostname; timestamp disabled for brevity):
// {"level":30,"service":"orders","reqId":"test-req-0001","orderId":"o-7","msg":"order served"}`,
      explanation: "`als.run()` binds a store to everything that runs asynchronously from that callback, including the `await` inside `findOrder`, so `log()` returns the request's child logger without threading it through every function. Validating the incoming header prevents log injection (newlines, huge values). The `debug` line is not printed because the default level is `info`. Since Node 24, AsyncLocalStorage is built on `AsyncContextFrame`, making propagation cheaper than the older async_hooks implementation.",
    },
    {
      id: "pino-http-express",
      title: "Real-world: Express 5 request logging with pino-http",
      level: "real-world",
      language: "javascript",
      filename: "src/app.mjs",
      code: `import express from "express";
import pino from "pino";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";
import { config } from "./config.ts";

export const logger = pino({
  level: config.logLevel,
  base: { service: "orders-api", version: config.version },
  redact: ["req.headers.authorization", "req.headers.cookie", 'res.headers["set-cookie"]'],
  transport: config.env === "development" ? { target: "pino-pretty" } : undefined,
});

const app = express();

app.use(pinoHttp({
  logger,
  genReqId: (req, res) => {
    const id = req.headers["x-request-id"] ?? randomUUID();
    res.setHeader("x-request-id", id);
    return id;
  },
  customLogLevel: (req, res, err) =>
    err || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info",
  autoLogging: { ignore: (req) => req.url === "/healthz" },   // no health-check noise
}));

app.get("/orders/:id", async (req, res) => {
  req.log.debug({ orderId: req.params.id }, "loading order");
  res.json(await orders.get(req.params.id));
});

// Central error handler (see the error-handling lesson): log once, with the request's logger
app.use((err, req, res, next) => {
  req.log.error({ err }, "request failed");
  res.status(500).json({ error: "Internal Server Error", requestId: req.id });
});

// One line per request in production (wrapped here for readability):
// {"level":30,"time":1733650000000,"service":"orders-api","version":"1.4.2",
//  "req":{"id":"5b1e...","method":"GET","url":"/orders/42",...},"res":{"statusCode":200,...},
//  "responseTime":12,"msg":"request completed"}`,
      explanation: "pino-http attaches `req.log` (a child logger with the request ID) and logs exactly one line per request when the response finishes, with method, URL, status and `responseTime`. Choosing the level from the status code makes 5xx searchable as errors while 404s stay warnings, and skipping health checks removes thousands of useless lines. Returning `req.id` in the error body lets users quote it to support.",
    },
  ],

  visualization: {
    id: "node-middleware-pipeline",
    caption: "Logging middleware such as pino-http sits at the very start of the pipeline: it assigns the request ID and child logger before any other middleware runs, and logs the outcome after the response finishes, even when a later middleware throws.",
  },

  internals: `### Why pino is fast

pino avoids the two big costs of naive loggers. First, **serialisation**: bindings of a child logger are stringified once when the child is created and concatenated onto each line, level checks are a numeric comparison, and messages are built with hand-written JSON string assembly instead of a generic \`util.inspect\`. Second, **I/O**: output goes through \`sonic-boom\`, which buffers writes to a file descriptor. Pretty-printing and shipping run in **transports**, which pino loads in a \`worker_threads\` worker (via \`thread-stream\`) and feeds through a SharedArrayBuffer ring buffer, so expensive formatting never runs on the main event loop.

### stdout is sometimes synchronous

In Node, writes to \`process.stdout\`/\`process.stderr\` are synchronous when the destination is a file or (on POSIX) a terminal, and for pipes on Linux. A synchronous write blocks the event loop until the kernel accepts the bytes; if a container's log pipe is full because the collector is slow, every request waits. Keeping lines small, logging at \`info\` and above, and letting a dedicated agent drain stdout keeps this cost low.

### Losing logs on crash

Asynchronous destinations buffer data. If the process exits with \`process.exit()\` while lines are buffered, they can be lost. pino flushes synchronously on exit for its default stdout destination; with asynchronous destinations call \`logger.flush()\` (or rely on pino's exit handling) before exiting. For an \`uncaughtException\`, log at \`fatal\` and exit; do not keep running in an unknown state.

### How AsyncLocalStorage propagates

Each async resource (promise, timer, socket callback) captures the current async context when it is created and restores it when its callback runs. In Node 24 this uses \`AsyncContextFrame\` (enabled by default), an implementation aligned with the TC39 AsyncContext proposal that avoids most \`async_hooks\` overhead.`,

  mistakes: [
    {
      title: "Interpolating values into the message",
      explanation: "Values baked into the message string cannot be filtered or aggregated, and the message differs per request so you cannot count occurrences. Put data in fields and keep messages constant.",
      wrong: { language: "javascript", code: `logger.info(\`User \${user.id} paid \${amount} for order \${order.id}\`);` },
      right: { language: "javascript", code: `logger.info({ userId: user.id, amount, orderId: order.id }, "payment captured");` },
    },
    {
      title: "Logging secrets and personal data",
      explanation: "Passwords, tokens, session cookies, API keys, full card numbers and often emails, addresses or full request bodies must never be logged. Log stores are widely accessible, retained for a long time and copied to third parties. Log identifiers (user ID), configure redaction as a safety net, and never log entire `req`/`req.body` objects.",
      wrong: { language: "javascript", code: `logger.info({ body: req.body, headers: req.headers }, "login attempt");` },
      right: { language: "javascript", code: `logger.info({ userId: user?.id, ip: req.ip, success: false }, "login attempt");` },
    },
    {
      title: "Logging the same error at every layer",
      explanation: "Catch-log-rethrow in the repository, service and controller produces three error lines (and three alerts) for one failure. Throw (with `cause`) in inner layers and log once in the central error handler, where request context is available.",
      wrong: { language: "javascript", code: `try { return await db.query(sql); }\ncatch (err) { logger.error(err); throw err; } // logged again upstream` },
      right: { language: "javascript", code: `try { return await db.query(sql); }\ncatch (err) { throw new Error("orders query failed", { cause: err }); } // logged once by the error middleware` },
    },
    {
      title: "Logging errors without the err key",
      explanation: "`logger.error(err.message)` drops the stack trace, error type and `cause`. `logger.error(err)` works in pino but `logger.error({ err }, \"msg\")` is the convention that lets the err serializer and log platform index error fields consistently.",
    },
    {
      title: "Pretty-printing or writing log files in production",
      explanation: "`pino-pretty` output is for humans and cannot be parsed reliably; writing and rotating files inside the container fills disks and loses logs when the container is replaced. Emit JSON on stdout and let the platform collect it.",
    },
  ],

  bestPractices: [
    "Use a structured logger (pino) and emit one JSON object per line to stdout; let the platform ship logs.",
    "Use constant messages and put variable data in fields; log errors as `{ err }`.",
    "Give every request an ID (accept a valid incoming `x-request-id` or generate one), log it on every line and return it in the response.",
    "Use AsyncLocalStorage or `req.log` instead of passing loggers through every function.",
    "Configure redaction for credentials and never log full bodies, headers, tokens or personal data.",
    "Run at `info` in production, make the level configurable at runtime or by env var, and guard expensive debug payloads with `isLevelEnabled`.",
    "Log an error once, where it is handled, and choose levels so `error` means \"someone should look at this\".",
    "Complement logs with metrics and traces (OpenTelemetry) and correlate them via trace IDs.",
  ],

  interview: [
    {
      question: "What is structured logging and why is it preferred over console.log in services?",
      answer: "Each log entry is a machine-readable record (typically a JSON line) with consistent fields such as level, time, service, request ID, user ID and error details. Log platforms can then filter, aggregate and alert on fields. console.log has no levels, produces unstructured multi-line text via util.inspect, cannot redact, and can block the event loop because stdout writes are often synchronous.",
      level: "beginner",
    },
    {
      question: "How would you make every log line produced while handling a request include the request ID, including logs from deep library code?",
      answer: "Create a child logger with the request ID in middleware (pino-http does this as req.log) and store it in an AsyncLocalStorage via als.run() for the duration of the request. Any code can then call als.getStore()?.logger. AsyncLocalStorage propagates through promises, timers and callbacks created inside run(). Accept an incoming x-request-id only if it is valid, otherwise generate a UUID, and return it in the response header.",
      level: "intermediate",
    },
    {
      question: "Why does pino run transports in a worker thread, and what can still block the main thread?",
      answer: "Formatting (pretty-printing) and shipping logs over the network are CPU and I/O work that would otherwise run on the event loop. A transport worker receives raw lines through a shared buffer and does that work in parallel. The main thread still pays for building each JSON line and for synchronous writes to stdout when the destination is a file, terminal or Linux pipe, so excessive logging at debug level can still hurt latency.",
      level: "advanced",
    },
    {
      question: "What should never appear in logs, and how do you enforce it?",
      answer: "Passwords, session cookies, Authorization headers, API keys, JWTs, full payment card data, and personal data beyond what is necessary (emails, addresses, health data). Enforce it by logging explicit fields instead of whole objects, configuring logger redaction for known paths, code review and lint rules, and scanning log samples in CI or with the log platform's sensitive-data detection.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "build-logger",
      title: "Build a leveled logger with child bindings",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`createLogger({ level, write, now, bindings })\`:

- Levels: \`trace\` 10, \`debug\` 20, \`info\` 30, \`warn\` 40, \`error\` 50, \`fatal\` 60. \`level\` defaults to \`"info"\`, \`bindings\` to \`{}\`.
- Each level method accepts \`(msg)\` or \`(obj, msg?)\`. Lines below the threshold are not written and \`now()\` is not called for them.
- A written line is \`write(JSON.stringify(record))\` where \`record\` is \`{ level, time: now(), ...bindings, ...obj }\` plus \`msg\` **only if a message was given**.
- \`logger.child(extra)\` returns a logger with the same level/write/now and merged bindings (\`extra\` wins).
- \`logger.isLevelEnabled(name)\` returns whether that level would be written.`,
      requirements: ["Filter by numeric level", "Support both call signatures", "Child loggers merge bindings", "Omit msg when absent"],
      starter: `function createLogger({ level = "info", write, now, bindings = {} }) {
  const log = (obj, msg) => write(JSON.stringify({ time: now(), ...bindings, ...obj, msg }));
  return { trace: log, debug: log, info: log, warn: log, error: log, fatal: log };
}
`,
      hints: [
        "Keep a `LEVELS` map and compare `LEVELS[name] >= LEVELS[level]` before doing anything else.",
        "If the first argument is a string, treat it as the message and use `{}` as the object. Add `msg` with `if (msg !== undefined) record.msg = msg`. `child` can simply call `createLogger` again with `{ ...bindings, ...extra }`.",
      ],
      tests: [
        {
          description: "filters below threshold",
          call: `(() => { const out = []; const log = createLogger({ level: "warn", write: (l) => out.push(JSON.parse(l)), now: () => 1 }); log.info("x"); log.error({ code: 7 }, "boom"); return out; })()`,
          expected: [{ level: 50, time: 1, code: 7, msg: "boom" }],
        },
        {
          description: "message-only and object-only calls",
          call: `(() => { const out = []; const log = createLogger({ write: (l) => out.push(l), now: () => 5 }); log.info("hello"); log.warn({ ms: 900 }); return out; })()`,
          expected: ["{\"level\":30,\"time\":5,\"msg\":\"hello\"}", "{\"level\":40,\"time\":5,\"ms\":900}"],
        },
        {
          description: "child loggers merge bindings",
          call: `(() => { const out = []; const log = createLogger({ write: (l) => out.push(JSON.parse(l)), now: () => 2, bindings: { service: "api" } }); log.child({ reqId: "r1" }).child({ userId: 9 }).info({ status: 200 }, "done"); return out; })()`,
          expected: [{ level: 30, time: 2, service: "api", reqId: "r1", userId: 9, status: 200, msg: "done" }],
        },
        {
          description: "isLevelEnabled and now() not called when filtered",
          call: `(() => { let calls = 0; const log = createLogger({ level: "error", write: () => {}, now: () => ++calls }); log.debug("a"); log.warn("b"); log.fatal("c"); return [calls, log.isLevelEnabled("debug"), log.isLevelEnabled("fatal")]; })()`,
          expected: [1, false, true],
          hidden: true,
        },
      ],
      solution: `function createLogger({ level = "info", write, now, bindings = {} }) {
  const LEVELS = { trace: 10, debug: 20, info: 30, warn: 40, error: 50, fatal: 60 };
  const threshold = LEVELS[level];
  const logger = {
    isLevelEnabled: (name) => LEVELS[name] >= threshold,
    child: (extra) => createLogger({ level, write, now, bindings: { ...bindings, ...extra } }),
  };
  for (const [name, value] of Object.entries(LEVELS)) {
    logger[name] = (obj, msg) => {
      if (value < threshold) return;
      if (typeof obj === "string") { msg = obj; obj = {}; }
      const record = { level: value, time: now(), ...bindings, ...obj };
      if (msg !== undefined) record.msg = msg;
      write(JSON.stringify(record));
    };
  }
  return logger;
}`,
      explanation: "The level check happens first, so filtered calls cost one comparison and no allocation, which is why leaving `debug` calls in production code is acceptable. Child loggers reuse the same sink and level while layering bindings, exactly how `req.log` in pino-http carries the request ID. Injecting `write` and `now` makes the logger fully deterministic in tests.",
    },
    {
      kind: "code",
      id: "redact-paths",
      title: "Path-based redaction",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`redactPaths(obj, paths, censor = "[Redacted]")\` like pino's \`redact\` option. \`paths\` are dot-separated (e.g. \`"req.headers.authorization"\`); a \`*\` segment matches every key at that level (e.g. \`"*.password"\`).

- Return a **new** object; never mutate the input.
- Only replace keys that exist; missing paths are ignored (do not create keys).
- Non-object values along a path stop the match.`,
      requirements: ["Support exact paths and '*' wildcards", "Do not mutate the input", "Ignore missing paths"],
      starter: `function redactPaths(obj, paths, censor = "[Redacted]") {
  for (const p of paths) {
    const key = p.split(".").pop();
    if (key in obj) obj[key] = censor;
  }
  return obj;
}
`,
      hints: [
        "Deep-copy first with `structuredClone(obj)`, then walk each path on the copy.",
        "Write a recursive `apply(node, segments)`: if it is the last segment, replace the key (or every key for `*`) if present; otherwise recurse into `node[seg]` (or every child for `*`) when it is a non-null object.",
      ],
      tests: [
        {
          description: "exact path",
          call: `redactPaths({ req: { headers: { authorization: "Bearer x", accept: "json" } } }, ["req.headers.authorization"])`,
          expected: { req: { headers: { authorization: "[Redacted]", accept: "json" } } },
        },
        {
          description: "wildcard segment and custom censor",
          call: `redactPaths({ user: { name: "ada", password: "p1" }, admin: { password: "p2" }, n: 1 }, ["*.password"], "***")`,
          expected: { user: { name: "ada", password: "***" }, admin: { password: "***" }, n: 1 },
        },
        {
          description: "missing paths ignored and input not mutated",
          call: `(() => { const input = { a: { b: 1 }, c: "x" }; const out = redactPaths(input, ["a.z", "c.d", "q.r", "a.b"]); return [out, input]; })()`,
          expected: [{ a: { b: "[Redacted]" }, c: "x" }, { a: { b: 1 }, c: "x" }],
          hidden: true,
        },
      ],
      solution: `function redactPaths(obj, paths, censor = "[Redacted]") {
  const copy = structuredClone(obj);
  const isObj = (v) => v !== null && typeof v === "object";

  function apply(node, segs) {
    if (!isObj(node)) return;
    const [seg, ...rest] = segs;
    const keys = seg === "*" ? Object.keys(node) : Object.hasOwn(node, seg) ? [seg] : [];
    for (const k of keys) {
      if (rest.length === 0) node[k] = censor;
      else apply(node[k], rest);
    }
  }

  for (const p of paths) apply(copy, p.split("."));
  return copy;
}`,
      explanation: "Explicit paths are cheaper and more predictable than redacting every key named `token` anywhere, which is why pino compiles them ahead of time (with `fast-redact`). Copying first matters: a logger that mutates the object you pass would corrupt the real request. Using `Object.hasOwn` prevents creating keys for missing paths, so logs do not suggest fields that never existed.",
    },
    {
      kind: "self-check",
      id: "request-logging-setup",
      title: "Add production logging to an Express 5 API",
      difficulty: "hard",
      language: "javascript",
      prompt: "Add structured logging to an existing Express 5 API: a pino root logger configured from `config`, pino-http with request IDs, AsyncLocalStorage so services can log with the request ID, redaction, a central error handler that logs once, and fatal logging on `uncaughtException`.",
      requirements: [
        "Root logger: level from config, `service`/`version` base fields, redaction for auth headers and cookies",
        "pino-http with `genReqId` honouring a valid `x-request-id` and echoing it",
        "An AsyncLocalStorage-backed `log()` helper usable from service code",
        "Pretty output only in development; raw JSON to stdout otherwise",
      ],
      hints: [
        "Register a small middleware right after pino-http: `app.use((req, res, next) => als.run({ logger: req.log }, next))`.",
        "In `process.on(\"uncaughtException\", (err) => { logger.fatal({ err }, \"uncaught exception\"); process.exit(1); })`, keep the handler minimal and exit.",
      ],
      checklist: [
        "Every line for one request (including service-layer logs) shares the same `reqId`",
        "A request with `Authorization: Bearer abc` never shows `abc` in the logs",
        "A thrown error produces exactly one `error` line containing `err.stack`, and the response includes the request ID",
        "`/healthz` requests produce no log lines",
        "Setting `LOG_LEVEL=debug` shows debug lines without code changes; production output is single-line JSON",
      ],
      solution: `// src/logger.mjs
import pino from "pino";
import { AsyncLocalStorage } from "node:async_hooks";
import { config } from "./config.ts";

export const logger = pino({
  level: config.logLevel,
  base: { service: "orders-api", version: config.version },
  redact: ["req.headers.authorization", "req.headers.cookie", 'res.headers["set-cookie"]', "*.password"],
  transport: config.env === "development" ? { target: "pino-pretty" } : undefined,
});
export const als = new AsyncLocalStorage();
export const log = () => als.getStore()?.logger ?? logger;

// src/app.mjs
import express from "express";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";
import { logger, als, log } from "./logger.mjs";

const VALID_ID = /^[A-Za-z0-9-]{8,64}$/;
const app = express();

app.use(pinoHttp({
  logger,
  genReqId(req, res) {
    const h = req.headers["x-request-id"];
    const id = typeof h === "string" && VALID_ID.test(h) ? h : randomUUID();
    res.setHeader("x-request-id", id);
    return id;
  },
  customLogLevel: (req, res, err) => (err || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info"),
  autoLogging: { ignore: (req) => req.url === "/healthz" },
}));
app.use((req, res, next) => als.run({ logger: req.log }, next));

app.get("/healthz", (req, res) => res.send("ok"));
app.get("/orders/:id", async (req, res) => {
  res.json(await orderService.get(req.params.id)); // orderService calls log().debug(...)
});

app.use((err, req, res, next) => {
  req.log.error({ err }, "request failed");
  res.status(err.status ?? 500).json({ error: "Internal Server Error", requestId: req.id });
});

process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "uncaught exception");
  process.exit(1);
});

export default app;`,
      explanation: "pino-http provides the per-request child logger and the completion line; AsyncLocalStorage makes that same child reachable from services without changing their signatures. Redaction is configured once at the root, so every child inherits it. Logging only in the error handler avoids duplicate error lines, and exiting on uncaughtException lets the orchestrator restart a clean process.",
    },
  ],

  quiz: [
    {
      id: "q-log-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "With `const logger = pino({ level: \"warn\" })`, which calls produce output?",
      code: { language: "javascript", code: `logger.debug("a");\nlogger.info("b");\nlogger.warn("c");\nlogger.error("d");` },
      options: ["a, b, c, d", "c, d", "d only", "b, c, d"],
      answer: 1,
      explanation: "The threshold is warn (40); warn (40) and error (50) are at or above it. debug (20) and info (30) return immediately.",
    },
    {
      id: "q-never-log",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these should never be written to application logs? (Select all that apply)",
      options: ["The Authorization header", "The request ID", "A user's password from a login body", "The HTTP status code", "A session cookie", "The user's numeric ID"],
      answers: [0, 2, 4],
      explanation: "Credentials and session identifiers give an attacker access. Request IDs, status codes and internal user IDs are what logs should contain.",
    },
    {
      id: "q-console-sync",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "`console.log` in Node is always asynchronous, so it can never block the event loop.",
      answer: false,
      explanation: "stdout/stderr writes are synchronous for files and POSIX terminals, and for pipes on Linux. Heavy logging can therefore block the event loop.",
    },
    {
      id: "q-correlation",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Logs from your repository layer cannot be tied to the HTTP request that caused them, and you do not want to add a `logger` parameter to 80 functions. What is the idiomatic Node solution?",
      options: ["A global variable holding the current request", "AsyncLocalStorage holding a per-request child logger", "Logging the full request object in every function", "Switching to synchronous database calls"],
      answer: 1,
      explanation: "AsyncLocalStorage keeps a value per async call chain, so concurrent requests each see their own logger. A global variable would be overwritten by concurrent requests.",
      optionNotes: ["Concurrent requests interleave on the event loop, so a single global would be overwritten by whichever request ran last.", null, "That leaks data and still does not correlate lines.", "Blocking calls would destroy throughput and do not solve correlation."],
    },
    {
      id: "q-err-key",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the pino convention for logging an error with its stack: `logger.error({ ___ }, \"payment failed\")`",
      accepted: ["err"],
      explanation: "pino's standard err serializer runs on the `err` key, producing `type`, `message`, `stack` and any extra properties.",
    },
  ],

  recap: [
    "Use structured JSON logs (pino) instead of console.log: levels, fields, redaction, low overhead.",
    "Messages stay constant; data goes in fields; errors go under `err` and are logged once.",
    "Request IDs on every line (pino-http + AsyncLocalStorage) make concurrent requests traceable.",
    "Never log credentials or unnecessary personal data; configure redaction as a safety net.",
    "Write to stdout and let the platform collect logs; add metrics and traces with OpenTelemetry, built on diagnostics_channel.",
  ],

  flashcards: [
    { id: "fc-structured", kind: "definition", front: "Structured logging?", back: "Each entry is a machine-parseable record (one JSON object per line) with consistent fields, so logs can be filtered and aggregated." },
    { id: "fc-pino-levels", kind: "syntax", front: "pino level numbers?", back: "trace 10, debug 20, info 30, warn 40, error 50, fatal 60." },
    { id: "fc-child", kind: "concept", front: "What does `logger.child({ reqId })` do?", back: "Returns a logger that adds `reqId` to every line; bindings are serialised once, so it is cheap." },
    { id: "fc-als", kind: "interview", front: "How do deep functions get the request's logger?", back: "AsyncLocalStorage: `als.run({ logger }, handler)` then `als.getStore().logger` anywhere in that async chain." },
    { id: "fc-interpolate", kind: "mistake", front: "Why not ``logger.info(`user ${id} paid`)``?", back: "Data in the message cannot be filtered or counted. Use `logger.info({ userId: id }, \"payment captured\")`." },
  ],

  references: [
    { label: "pino documentation", url: "https://getpino.io/" },
    { label: "pino-http", url: "https://github.com/pinojs/pino-http" },
    { label: "Node.js API: AsyncLocalStorage", url: "https://nodejs.org/api/async_context.html#class-asynclocalstorage" },
    { label: "Node.js API: A note on process I/O", url: "https://nodejs.org/api/process.html#a-note-on-process-io" },
    { label: "Node.js API: Diagnostics Channel", url: "https://nodejs.org/api/diagnostics_channel.html" },
    { label: "OpenTelemetry JavaScript", url: "https://opentelemetry.io/docs/languages/js/" },
    { label: "The Twelve-Factor App: Logs", url: "https://12factor.net/logs" },
  ],
};

export default logging;
