import type { Lesson } from "@/types/content";

const productionReadiness: Lesson = {
  slug: "production-readiness",
  title: "Production Readiness: Structured Logging, Health Checks and Graceful Shutdown",
  level: "advanced",
  minutes: 45,
  summary: "Make an Express service operable: structured JSON logs with request correlation and redaction, production configuration, liveness and readiness endpoints, and a shutdown sequence that never drops in-flight requests.",
  objectives: [
    "Emit structured JSON logs with pino and pino-http, including request IDs and redacted secrets",
    "Choose log levels and decide what (not) to log",
    "Configure an Express app for production with NODE_ENV and validated environment variables",
    "Implement separate liveness and readiness endpoints with dependency timeouts",
    "Shut down gracefully on SIGTERM: fail readiness, drain connections, close resources, enforce a deadline",
    "Handle uncaught exceptions and unhandled rejections safely",
  ],
  keyConcepts: ["Structured logging", "pino / pino-http", "Log levels", "Redaction", "Correlation IDs", "NODE_ENV=production", "Liveness vs readiness", "SIGTERM", "server.close()", "Keep-alive timeouts", "uncaughtException"],

  what: `**Production readiness** is the set of behaviours that let other systems and people run your app safely: a load balancer must know when to send it traffic, an orchestrator such as Kubernetes must be able to stop it without cutting requests in half, and an on-call engineer must be able to reconstruct what happened from its logs at 3 a.m.

For an Express service this boils down to four capabilities:

1. **Structured logs**: one JSON object per event, written to stdout, carrying a request ID.
2. **Production configuration**: \`NODE_ENV=production\` and validated, environment-provided settings and secrets.
3. **Health endpoints**: *liveness* ("is the process healthy?") and *readiness* ("should I receive traffic right now?").
4. **Graceful shutdown**: on \`SIGTERM\`, stop taking new work, finish in-flight requests, release resources and exit within a deadline.`,

  why: `Containers are stopped and started constantly: every deploy, autoscaling event and node upgrade sends \`SIGTERM\` to running instances. Without graceful shutdown each deploy drops in-flight requests (users see 502s, half-written operations, retried payments). Without readiness checks, traffic arrives before the database pool is connected, or keeps arriving at an instance that is shutting down.

Logs are how you debug production. \`console.log("error!", err)\` produces unsearchable text without context; structured JSON with a request ID, user ID and duration lets you filter one failing request across services in seconds. And a single logged \`Authorization\` header is a security incident, so redaction must be built in, not remembered.`,

  how: `In a typical deployment the request path is *client → load balancer or ingress → container → Node process → Express app*. Each capability hooks into a different layer:

- **pino-http** is middleware at the top of the stack. It creates a child logger per request (\`req.log\`) bound to a request ID and writes one completion line on \`res.on("finish")\` with method, URL, status and \`responseTime\`.
- **Health endpoints** are ordinary routes registered *before* authentication and rate limiting. The orchestrator polls them: a failing **readiness** probe removes the instance from load balancing; a failing **liveness** probe restarts the container.
- **Shutdown** lives in \`server.js\`, outside Express. \`process.on("SIGTERM")\` flips a \`ready\` flag (readiness now returns 503), calls \`server.close()\` which stops accepting new connections and waits for active ones to finish, then closes the database pool and exits. A timer forces remaining connections closed if draining exceeds the platform's grace period (30 seconds by default in Kubernetes).`,

  subtopics: [
    {
      title: "Structured logging with pino and pino-http",
      body: `**pino** writes newline-delimited JSON with minimal overhead; **pino-http** adds per-request logging as middleware. Log to **stdout** and let the platform (Docker, Kubernetes, a log agent) ship logs to your backend; the app should not manage log files.

\`\`\`js
import pino from "pino";
import pinoHttp from "pino-http";
import { randomUUID } from "node:crypto";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: { paths: ["req.headers.authorization", "req.headers.cookie", "*.password", "*.token"], censor: "[REDACTED]" },
  ...(process.env.NODE_ENV === "development" && { transport: { target: "pino-pretty" } }),
});

app.use(pinoHttp({
  logger,
  genReqId: (req, res) => {
    const id = req.headers["x-request-id"] ?? randomUUID();
    res.setHeader("X-Request-Id", id);
    return id;
  },
  customLogLevel: (req, res, err) => (err || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info"),
}));

app.get("/api/orders/:id", async (req, res) => {
  req.log.info({ orderId: req.params.id }, "loading order");   // carries reqId automatically
  res.json(await orders.get(req.params.id));
});
\`\`\`

\`pino-pretty\` is for local development only: in production, keep raw JSON so the log backend can index fields. For request IDs deep inside services without passing \`req\` around, combine pino with \`AsyncLocalStorage\` (see *Structuring larger apps*).`,
    },
    {
      title: "Log levels and what to log",
      body: `| Level | Use for |
|---|---|
| \`fatal\` (60) | The process is about to exit (uncaught exception, failed startup) |
| \`error\` (50) | A request or job failed unexpectedly (5xx, failed dependency) |
| \`warn\` (40) | Something unusual but handled (4xx spikes, retries, deprecated usage) |
| \`info\` (30) | Lifecycle and one line per request: started, listening, shutting down |
| \`debug\` (20) / \`trace\` (10) | Detailed diagnostics, off in production by default |

**Do** log: request ID, method, route, status, duration, user/tenant ID, error type and stack (for 5xx), dependency names and timings.

**Never** log: passwords, tokens, \`Authorization\`/\`Cookie\` headers, full request bodies on sensitive routes, card numbers, or personal data you are not allowed to retain. Use \`redact\` as a safety net, but prefer logging explicit fields over dumping whole objects. Log a 5xx once, in the error handler, not at every layer it passes through.`,
    },
    {
      title: "Production configuration and NODE_ENV",
      body: `Set \`NODE_ENV=production\` in production. Express reads it into \`app.get("env")\` and changes behaviour:

- the default error handler (finalhandler) responds with the status message only, **without the stack trace** it shows in development;
- view templates are cached (\`view cache\` is enabled), avoiding a disk read and compile per render;
- many libraries (template engines, some middleware) switch to their fast paths.

Everything else comes from the environment, validated once at startup as shown in *Configuration as a validated module* (module 3): a missing \`DATABASE_URL\` must crash the process with a clear message before it listens. Node 24 can load env files with \`node --env-file=.env\` (or \`--env-file-if-exists\`) for local development; in production, inject variables and **secrets** from the platform (Kubernetes Secrets, a cloud secret manager), never bake them into the image or commit them.`,
    },
    {
      title: "Liveness, readiness and startup checks",
      body: `- **Liveness** (\`GET /healthz\`): "is this process able to serve at all?" Return 200 cheaply. **Do not check the database here**: if the database is down, restarting every API container does not help and causes a restart storm.
- **Readiness** (\`GET /readyz\`): "should traffic be routed here now?" Check critical dependencies (a \`SELECT 1\` on the pool) **with a short timeout**, and return 503 while starting up, while dependencies are unavailable, or once shutdown has begun.
- **Startup** probes (Kubernetes) give slow-starting apps time before liveness checks begin.

Register health routes before authentication, rate limiting and request logging (or exclude them from logs with pino-http's \`autoLogging.ignore\`) so probes are neither blocked nor flooding the logs. Keep responses small and never include secrets or internal hostnames.`,
      code: {
        language: "javascript",
        code: `app.get("/healthz", (req, res) => res.json({ status: "ok" }));

app.get("/readyz", async (req, res) => {
  if (!state.ready) return res.status(503).json({ status: "not_ready" });
  try {
    await pool.query({ text: "SELECT 1", query_timeout: 1000 });
    res.json({ status: "ready" });
  } catch {
    res.status(503).json({ status: "degraded" });
  }
});`,
      },
    },
    {
      title: "Graceful shutdown and keep-alive timeouts",
      body: `On \`SIGTERM\` (sent by Docker, Kubernetes, systemd and most PaaS platforms) or \`SIGINT\` (Ctrl+C):

1. **Fail readiness** so the load balancer stops sending new requests. In Kubernetes, endpoint removal propagates asynchronously, so many teams add a short \`preStop\` sleep (5 to 10 seconds) before the signal is delivered.
2. **\`server.close(callback)\`**: the server stops accepting new connections; the callback runs once all existing connections have ended. Since Node 19, \`close()\` also closes idle keep-alive connections, so it no longer waits for them to time out.
3. **Deadline**: if requests are still running after N seconds (below the platform's grace period), call \`server.closeAllConnections()\` and continue.
4. **Release resources** after the server has drained: flush queues, \`await pool.end()\`, disconnect Redis.
5. **Exit** with code 0 (or 1 if shutdown failed).

Separately, set \`server.keepAliveTimeout\` **longer than the load balancer's idle timeout** (60 seconds on AWS ALB by default; Node's default is 5 seconds). Otherwise Node may close an idle connection just as the balancer reuses it, producing intermittent 502s. Keep \`server.headersTimeout\` slightly above \`keepAliveTimeout\`.`,
    },
    {
      title: "Uncaught exceptions and unhandled rejections",
      body: `Since Node 15 an **unhandled promise rejection** crashes the process by default (\`--unhandled-rejections=throw\`), surfacing as an \`uncaughtException\`. Express 5 already forwards rejections from route handlers to your error handler (module 2), so what remains are bugs in timers, event emitters and fire-and-forget promises.

After an uncaught exception the process may be in an unknown state (half-updated objects, leaked locks). The safe policy is: **log it at \`fatal\`, attempt a quick graceful shutdown, and exit with a non-zero code**, letting the orchestrator start a fresh instance. Do not swallow the error and keep serving.

\`\`\`js
process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "uncaught exception, shutting down");
  shutdown("uncaughtException", 1);
});
\`\`\``,
    },
  ],

  syntax: {
    body: "The essential production hooks in `server.js`: listen, mark ready, and shut down on signals.",
    code: {
      language: "javascript",
      filename: "src/server.js",
      code: `const server = app.listen(config.PORT, () => {
  state.ready = true;
  logger.info({ port: config.PORT }, "listening");
});
server.keepAliveTimeout = 65_000;   // > load balancer idle timeout
server.headersTimeout = 66_000;

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));`,
    },
  },

  examples: [
    {
      id: "json-logger",
      title: "Structured logs: levels, child loggers and JSON lines",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A miniature pino: numeric levels, JSON output, child loggers with bound fields.
const LEVELS = { trace: 10, debug: 20, info: 30, warn: 40, error: 50, fatal: 60 };

function createLogger({ level = "info", bindings = {}, now = () => Date.now(), write = console.log } = {}) {
  const min = LEVELS[level];
  const log = {};
  for (const [name, value] of Object.entries(LEVELS)) {
    log[name] = (obj, msg) => {
      if (value < min) return;                       // below threshold: cheap no-op
      if (typeof obj === "string") { msg = obj; obj = {}; }
      write(JSON.stringify({ level: value, time: now(), ...bindings, ...obj, msg }));
    };
  }
  log.child = (extra) => createLogger({ level, bindings: { ...bindings, ...extra }, now, write });
  return log;
}

const logger = createLogger({ bindings: { service: "orders-api" }, now: () => 1767225600000 });
logger.debug("cache warmed");                        // dropped at level "info"
logger.info("server listening");

const reqLog = logger.child({ reqId: "req-42" });     // what pino-http gives you as req.log
reqLog.warn({ userId: "u_7", attempts: 4 }, "login throttled");
reqLog.error({ err: { type: "TimeoutError", message: "db timeout" } }, "request failed");`,
      expectedOutput: `{"level":30,"time":1767225600000,"service":"orders-api","msg":"server listening"}
{"level":40,"time":1767225600000,"service":"orders-api","reqId":"req-42","userId":"u_7","attempts":4,"msg":"login throttled"}
{"level":50,"time":1767225600000,"service":"orders-api","reqId":"req-42","err":{"type":"TimeoutError","message":"db timeout"},"msg":"request failed"}`,
      explanation: "Every line is one JSON object, so a log backend can filter `reqId = \"req-42\"` or `level >= 50` without regexes. Child loggers bind context once (service, request ID) and every later line includes it. Disabled levels return immediately, which is why pino can leave `debug` calls in hot paths. The clock is injected here only to make the output deterministic; pino uses epoch milliseconds by default too.",
    },
    {
      id: "readiness-checks",
      title: "Readiness with dependency timeouts and a shutdown flag",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(label + " timed out after " + ms + "ms")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function createReadiness(checks, { timeoutMs = 50 } = {}) {
  let shuttingDown = false;
  return {
    markShuttingDown() { shuttingDown = true; },
    async check() {
      if (shuttingDown) return { status: 503, body: { status: "shutting_down" } };
      const entries = await Promise.all(Object.entries(checks).map(async ([name, fn]) => {
        try { await withTimeout(fn(), timeoutMs, name); return [name, "ok"]; }
        catch (err) { return [name, err.message]; }
      }));
      const ok = entries.every(([, v]) => v === "ok");
      return { status: ok ? 200 : 503, body: { status: ok ? "ready" : "degraded", checks: Object.fromEntries(entries) } };
    },
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let dbUp = true;
const readiness = createReadiness({
  database: async () => { if (!dbUp) throw new Error("ECONNREFUSED"); },
  cache: () => sleep(5),
});
const show = (r) => console.log(r.status, JSON.stringify(r.body));

show(await readiness.check());
dbUp = false;
show(await readiness.check());
show(await createReadiness({ payments: () => sleep(200) }, { timeoutMs: 20 }).check());
readiness.markShuttingDown();
show(await readiness.check());`,
      expectedOutput: `200 {"status":"ready","checks":{"database":"ok","cache":"ok"}}
503 {"status":"degraded","checks":{"database":"ECONNREFUSED","cache":"ok"}}
503 {"status":"degraded","checks":{"payments":"payments timed out after 20ms"}}
503 {"status":"shutting_down"}`,
      explanation: "Checks run in parallel and each is bounded by a timeout, so a hung dependency makes the probe fail fast instead of hanging until the orchestrator's probe timeout. Once shutdown starts, readiness returns 503 immediately, which is how the load balancer learns to stop routing new requests here. In production you would return less detail publicly (or only to internal callers) to avoid exposing topology.",
    },
    {
      id: "graceful-shutdown-sim",
      title: "Simulating graceful shutdown: drain, refuse, deadline",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A fake server that behaves like http.Server.close(): stop accepting, call back when drained.
function createFakeServer() {
  const inFlight = new Map();                       // request name -> timer
  let accepting = true, onDrained = null;
  const check = () => {
    if (!accepting && inFlight.size === 0 && onDrained) { const cb = onDrained; onDrained = null; cb(); }
  };
  return {
    handle(name, ms) {
      if (!accepting) return console.log("  refused", name, "(server closing)");
      inFlight.set(name, setTimeout(() => { inFlight.delete(name); console.log("  finished", name); check(); }, ms));
    },
    close(cb) { accepting = false; onDrained = cb; check(); },
    get inFlight() { return inFlight.size; },
    closeAllConnections() {
      console.log("  deadline hit: destroying", inFlight.size, "connection(s)");
      for (const t of inFlight.values()) clearTimeout(t);
      inFlight.clear();
    },
  };
}

function shutdown({ server, state, closePool, deadlineMs }) {
  return new Promise((resolve) => {
    state.ready = false;                                       // 1. readiness -> 503
    console.log("  SIGTERM: readiness -> 503, draining", server.inFlight, "request(s)");
    const timer = setTimeout(async () => {                     // 3. hard deadline
      server.closeAllConnections();
      await closePool();
      resolve("forced");
    }, deadlineMs);
    server.close(async () => {                                 // 2. stop accepting, wait
      clearTimeout(timer);
      await closePool();                                       // 4. resources last
      resolve("clean");
    });
  });
}

const closePool = async () => console.log("  db pool closed");

console.log("Scenario 1: requests finish in time");
let server = createFakeServer();
server.handle("GET /orders", 10);
server.handle("POST /checkout", 30);
const done = shutdown({ server, state: {}, closePool, deadlineMs: 100 });
server.handle("GET /late", 5);
console.log("  exit:", await done);

console.log("Scenario 2: a request outlives the deadline");
server = createFakeServer();
server.handle("GET /report", 1000);
console.log("  exit:", await shutdown({ server, state: {}, closePool, deadlineMs: 50 }));`,
      expectedOutput: `Scenario 1: requests finish in time
  SIGTERM: readiness -> 503, draining 2 request(s)
  refused GET /late (server closing)
  finished GET /orders
  finished POST /checkout
  db pool closed
  exit: clean
Scenario 2: a request outlives the deadline
  SIGTERM: readiness -> 503, draining 1 request(s)
  deadline hit: destroying 1 connection(s)
  db pool closed
  exit: forced`,
      explanation: "The order matters: readiness flips first, new work is refused, in-flight requests finish, and only then is the database pool closed (closing it first would make the draining requests fail). The deadline guarantees the process exits before the orchestrator's grace period runs out and it sends SIGKILL, which would skip cleanup entirely.",
    },
    {
      id: "server-js-production",
      title: "Real-world: server.js with logging, health state and graceful shutdown",
      level: "real-world",
      language: "javascript",
      filename: "src/server.js",
      code: `import pino from "pino";
import { config } from "./config.js";          // validated env (module 3)
import { createApp } from "./app.js";
import { createPool } from "./lib/db.js";

const logger = pino({
  level: config.LOG_LEVEL,
  redact: { paths: ["req.headers.authorization", "req.headers.cookie", "*.password"], censor: "[REDACTED]" },
});
const pool = createPool(config.DATABASE_URL);
const state = { ready: false };

// createApp mounts pino-http, /healthz and /readyz (which reads state.ready), routes, 404 and error handler
const app = createApp({ pool, logger, state });

const server = app.listen(config.PORT, (error) => {
  if (error) {                                   // Express 5 passes listen errors (e.g. EADDRINUSE) here
    logger.fatal({ err: error }, "failed to listen");
    process.exit(1);
  }
  state.ready = true;
  logger.info({ port: config.PORT, env: config.NODE_ENV }, "listening");
});
server.keepAliveTimeout = 65_000;                 // AWS ALB idle timeout is 60 s
server.headersTimeout = 66_000;

let shuttingDown = false;
function shutdown(reason, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  state.ready = false;
  logger.info({ reason }, "shutting down");

  const force = setTimeout(() => {
    logger.warn("drain deadline reached, closing remaining connections");
    server.closeAllConnections();
  }, config.SHUTDOWN_TIMEOUT_MS).unref();

  server.close(async (err) => {
    clearTimeout(force);
    try {
      await pool.end();
      logger.info("shutdown complete");
    } catch (closeErr) {
      logger.error({ err: closeErr }, "error while closing resources");
      exitCode = 1;
    }
    process.exit(err ? 1 : exitCode);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "uncaught exception");
  shutdown("uncaughtException", 1);
});`,
      explanation: "All process-level concerns live in `server.js`; `app.js` stays a pure factory that tests can import. `SHUTDOWN_TIMEOUT_MS` should be lower than the platform's grace period (e.g. 20 s against Kubernetes' default 30 s). The `unref()` on the deadline timer means it does not by itself keep the process alive. pino's default stdout destination is synchronous, so the final log lines are written before `process.exit`.",
    },
  ],

  internals: `### What server.close() actually does

An \`http.Server\` is a \`net.Server\`. \`close()\` stops the listening socket from accepting new TCP connections; already-accepted connections are untouched. Node tracks each connection's state: since Node 19, \`close()\` also calls \`closeIdleConnections()\`, destroying keep-alive sockets that are not currently serving a request. Sockets with an active request stay open; when the response finishes, Node sees the server is closing and ends that socket instead of keeping it alive. When the last connection is gone, the \`close\` event fires and your callback runs. \`closeAllConnections()\` destroys every socket, including those mid-response, which is why it is only a last resort.

### Signals and PID 1

\`SIGTERM\`'s default action terminates the process immediately, skipping your cleanup. Registering \`process.on("SIGTERM")\` replaces that default. In a container, the first process is PID 1, which the Linux kernel treats specially: signals with no installed handler are ignored. If you start the app via a shell (\`CMD npm start\` in shell form), the shell may be PID 1 and not forward the signal, so Node never sees it and the container is killed with \`SIGKILL\` after the grace period. Run \`node\` directly in exec form (\`CMD ["node", "src/server.js"]\`) or use a tiny init such as \`tini\` (\`docker run --init\`).

### Why pino is fast

pino avoids expensive work on the hot path: level checks are a numeric comparison, bindings of child loggers are pre-serialised once into a JSON string fragment, and messages are concatenated rather than built through generic object formatting. Pretty-printing and shipping run in a separate process or worker (\`pino-pretty\`, transports), keeping the event loop free for requests.`,

  mistakes: [
    {
      title: "Closing the database pool before the server has drained",
      explanation: "If shutdown ends the pool first, every in-flight request fails with a connection error during what should be a clean deploy. Close the HTTP server, wait for the callback, then close resources.",
      wrong: { language: "javascript", code: `process.on("SIGTERM", async () => {\n  await pool.end();\n  server.close();\n});` },
      right: { language: "javascript", code: `process.on("SIGTERM", () => {\n  state.ready = false;\n  server.close(async () => {\n    await pool.end();\n    process.exit(0);\n  });\n});` },
    },
    {
      title: "Calling process.exit() immediately on SIGTERM",
      explanation: "Exiting at once is no better than not handling the signal: in-flight requests are cut off and clients receive connection resets. Drain first, with a deadline.",
    },
    {
      title: "Checking the database in the liveness probe",
      explanation: "When the database has an outage, every API pod fails liveness and is restarted repeatedly, adding load and making recovery slower. Liveness should only reflect the process itself; put dependency checks in readiness.",
    },
    {
      title: "Logging whole request objects and secrets",
      explanation: "Dumping `req.headers` or `req.body` leaks bearer tokens, cookies and passwords into a log system with broad access and long retention.",
      wrong: { language: "javascript", code: `logger.info({ headers: req.headers, body: req.body }, "login attempt");` },
      right: { language: "javascript", code: `req.log.info({ email: req.body.email }, "login attempt");\n// plus pino redact paths as a safety net` },
    },
    {
      title: "Starting the app through npm in a container",
      explanation: "With `CMD npm start`, signals may not reach the Node process reliably (npm or a shell becomes PID 1), so graceful shutdown never runs and the container is killed after the grace period. Use `CMD [\"node\", \"src/server.js\"]` or an init process.",
    },
    {
      title: "Keeping the process alive after an uncaught exception",
      explanation: "An `uncaughtException` handler that only logs leaves the app running in an unknown state, possibly holding locks or corrupted caches. Log, shut down, exit non-zero, and let the orchestrator restart it.",
    },
  ],

  bestPractices: [
    "Log JSON to stdout with pino; one completion line per request with request ID, route, status and duration.",
    "Accept a validated upstream `X-Request-Id`, otherwise generate one, and echo it in the response.",
    "Configure `redact` for authorization, cookies, passwords and tokens, and log explicit fields rather than whole objects.",
    "Run with `NODE_ENV=production` and validate all configuration at startup; inject secrets from the platform.",
    "Separate cheap liveness from dependency-aware readiness; bound readiness checks with timeouts.",
    "On SIGTERM: fail readiness, `server.close()`, wait with a deadline shorter than the grace period, close resources, exit.",
    "Set `keepAliveTimeout` above the load balancer's idle timeout and `headersTimeout` slightly above that.",
    "Treat uncaught exceptions as fatal: log at `fatal` and exit non-zero.",
  ],

  interview: [
    {
      question: "Walk through a graceful shutdown of an Express service in Kubernetes.",
      answer: "Kubernetes removes the pod from Service endpoints and sends SIGTERM (optionally after a preStop hook). The handler marks the app not ready so readiness returns 503, calls `server.close()` so no new connections are accepted while active requests finish (idle keep-alive sockets are closed by Node 19+), starts a deadline timer below `terminationGracePeriodSeconds` (30 s default) that calls `server.closeAllConnections()`, and in the close callback ends the DB pool and other clients, then exits 0. If it does not exit in time, Kubernetes sends SIGKILL.",
      level: "advanced",
    },
    {
      question: "What is the difference between liveness and readiness probes?",
      answer: "Liveness answers 'should this container be restarted?'; it must be cheap and independent of downstream dependencies. Readiness answers 'should traffic be routed here right now?'; it can check the database with a timeout and returns 503 during startup, dependency outages and shutdown. Failing readiness removes the pod from the load balancer without restarting it.",
      level: "intermediate",
    },
    {
      question: "Why use structured logging instead of console.log strings?",
      answer: "Structured JSON lines have named fields (level, time, reqId, userId, status, durationMs) that log backends index, so you can filter and aggregate without regexes and correlate one request across services. Libraries like pino add levels, child loggers with bound context, redaction and low overhead.",
      level: "intermediate",
    },
    {
      question: "Intermittent 502s appear behind an AWS ALB only on idle connections. What is a likely cause?",
      answer: "Node's `server.keepAliveTimeout` (5 s by default) is shorter than the ALB's idle timeout (60 s), so Node closes an idle connection at the moment the ALB reuses it. Set `keepAliveTimeout` above the balancer's idle timeout (e.g. 65 s) and `headersTimeout` slightly higher.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "redact-paths",
      title: "Implement log redaction",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`redact(value, paths, censor = "[REDACTED]")\` that returns a **copy** of a JSON-compatible object with the given paths replaced by \`censor\`.

- A path is dot-separated: \`"password"\`, \`"req.headers.authorization"\`.
- A \`*\` segment matches every key at that level: \`"*.token"\` redacts \`token\` in every top-level object.
- Paths that do not exist are ignored (do not create keys).
- The input must not be mutated.`,
      requirements: ["Copy, do not mutate", "Support nested dot paths", "Support * wildcards", "Ignore missing paths"],
      input: `redact({ email: "a@b.c", password: "hunter2" }, ["password"])`,
      expectedOutput: `{ email: "a@b.c", password: "[REDACTED]" }`,
      starter: `function redact(value, paths, censor = "[REDACTED]") {
  // copy value, then walk each path
  return value;
}
`,
      hints: [
        "Copy first with `JSON.parse(JSON.stringify(value))`; logs are JSON anyway.",
        "Write a recursive helper `apply(node, parts)` that handles the first segment and recurses with the rest.",
        "For `*`, iterate `Object.keys(node)`; otherwise use `[head]`. Skip keys that are not own properties, and only replace when no segments remain.",
      ],
      tests: [
        { description: "top-level key", call: `redact({ email: "a@b.c", password: "hunter2" }, ["password"])`, expected: { email: "a@b.c", password: "[REDACTED]" } },
        { description: "nested path", call: `redact({ req: { headers: { authorization: "Bearer x", host: "api" } } }, ["req.headers.authorization"])`, expected: { req: { headers: { authorization: "[REDACTED]", host: "api" } } } },
        { description: "wildcard segment", call: `redact({ user: { token: "t1", id: 1 }, session: { token: "t2" }, n: 5 }, ["*.token"])`, expected: { user: { token: "[REDACTED]", id: 1 }, session: { token: "[REDACTED]" }, n: 5 } },
        { description: "missing paths are ignored", call: `redact({ a: 1, b: { c: 2 } }, ["x", "a.y", "b.d"])`, expected: { a: 1, b: { c: 2 } } },
        { description: "custom censor", call: `redact({ card: "4111" }, ["card"], "***")`, expected: { card: "***" } },
        { description: "does not mutate the input", call: `(() => { const o = { password: "p", nested: { token: "t" } }; redact(o, ["password", "nested.token"]); return o; })()`, expected: { password: "p", nested: { token: "t" } }, hidden: true },
      ],
      solution: `function redact(value, paths, censor = "[REDACTED]") {
  const copy = JSON.parse(JSON.stringify(value));

  function apply(node, parts) {
    if (node === null || typeof node !== "object") return;
    const [head, ...rest] = parts;
    const keys = head === "*" ? Object.keys(node) : [head];
    for (const key of keys) {
      if (!Object.hasOwn(node, key)) continue;
      if (rest.length === 0) node[key] = censor;
      else apply(node[key], rest);
    }
  }

  for (const path of paths) apply(copy, path.split("."));
  return copy;
}`,
      explanation: "This mirrors pino's `redact` option (which compiles paths ahead of time for speed). Copying first guarantees the object your code is still using is not altered by logging. Checking `Object.hasOwn` avoids creating keys and avoids walking inherited properties, and recursion handles any depth, with `*` fanning out over one level.",
    },
    {
      kind: "code",
      id: "inflight-tracker",
      title: "Track in-flight requests and drain them",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`createInFlightTracker()\` returning \`{ middleware, drain, inFlight }\`:

- \`middleware(req, res, next)\`: increments the in-flight count, decrements it **exactly once** when \`res\` emits \`"finish"\` **or** \`"close"\` (both may fire; register listeners with \`res.on(event, fn)\`), then calls \`next()\`.
- \`drain(timeoutMs)\`: switches the tracker into draining mode **permanently** and returns a promise resolving to \`"drained"\` once the count reaches 0 (immediately if already 0), or \`"timeout"\` after \`timeoutMs\`.
- While draining, \`middleware\` must not call \`next\`; instead it responds with \`res.set("Connection", "close")\` and \`res.status(503).json({ error: "Server is shutting down" })\`.
- \`inFlight\` is a getter for the current count.`,
      requirements: ["Count requests and decrement once per request", "drain resolves 'drained' or 'timeout'", "Reject new requests with 503 while draining"],
      input: `const t = createInFlightTracker(); /* one request starts, then drain(1000) is called, then it finishes */`,
      expectedOutput: `"drained"`,
      starter: `function createInFlightTracker() {
  let count = 0;
  return {
    get inFlight() { return count; },
    middleware(req, res, next) {
      next();
    },
    drain(timeoutMs) {
      return Promise.resolve("drained");
    },
  };
}
`,
      hints: [
        "Use a per-request `done` flag inside the middleware so `finish` followed by `close` only decrements once.",
        "Keep a list of pending drain resolvers; after each decrement, if the count is 0, resolve them all with \"drained\".",
        "In `drain`, start a `setTimeout` that resolves \"timeout\"; clear it if the drained resolver runs first.",
      ],
      tests: [
        { description: "counts and decrements once", call: `(() => { const t = createInFlightTracker(); const h = {}; t.middleware({}, { on(e, f) { h[e] = f; } }, () => {}); const during = t.inFlight; h.finish(); h.close(); return [during, t.inFlight]; })()`, expected: [1, 0] },
        { description: "calls next for normal requests", call: `(() => { const t = createInFlightTracker(); let called = 0; t.middleware({}, { on() {} }, () => { called++; }); return called; })()`, expected: 1 },
        { description: "drain waits for in-flight requests", call: `(async () => { const t = createInFlightTracker(); const h = {}; t.middleware({}, { on(e, f) { h[e] = f; } }, () => {}); setTimeout(() => h.finish(), 10); return t.drain(1000); })()`, expected: "drained" },
        { description: "drain times out", call: `(async () => { const t = createInFlightTracker(); t.middleware({}, { on() {} }, () => {}); return t.drain(20); })()`, expected: "timeout" },
        { description: "503 with Connection: close while draining", call: `(() => { const t = createInFlightTracker(); t.drain(10); const res = { statusCode: 200, headers: {}, on() {}, set(k, v) { this.headers[k] = v; return this; }, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } }; let nextCalled = false; t.middleware({}, res, () => { nextCalled = true; }); return [res.statusCode, res.headers.Connection, res.body, nextCalled, t.inFlight]; })()`, expected: [503, "close", { error: "Server is shutting down" }, false, 0] },
        { description: "drain with nothing in flight resolves immediately", call: `createInFlightTracker().drain(5000)`, expected: "drained", hidden: true },
      ],
      solution: `function createInFlightTracker() {
  let count = 0;
  let draining = false;
  let waiters = [];

  const settle = () => {
    if (count !== 0) return;
    const current = waiters;
    waiters = [];
    current.forEach((resolve) => resolve("drained"));
  };

  return {
    get inFlight() { return count; },

    middleware(req, res, next) {
      if (draining) {
        res.set("Connection", "close");
        return res.status(503).json({ error: "Server is shutting down" });
      }
      count++;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        count--;
        settle();
      };
      res.on("finish", finish);
      res.on("close", finish);
      next();
    },

    drain(timeoutMs) {
      draining = true;
      if (count === 0) return Promise.resolve("drained");
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          waiters = waiters.filter((w) => w !== onDrained);
          resolve("timeout");
        }, timeoutMs);
        const onDrained = (result) => {
          clearTimeout(timer);
          resolve(result);
        };
        waiters.push(onDrained);
      });
    },
  };
}`,
      explanation: "Listening to both `finish` (response fully sent) and `close` (connection ended, possibly aborted by the client) is the robust way to detect request completion in Node; the `done` flag prevents double-decrementing when both fire. While draining, `Connection: close` tells the client (or proxy) not to reuse the socket, so the server can close it. This is the core of libraries such as `http-terminator` and of what `server.close()` does at the connection level.",
    },
  ],

  quiz: [
    {
      id: "q-close-semantics",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does `server.close(cb)` do on a Node 24 HTTP server?",
      options: ["Destroys every open socket immediately", "Stops accepting new connections, closes idle keep-alive connections, and calls `cb` once active connections have ended", "Exits the process after responding 503 to all requests", "Pauses the event loop until requests finish"],
      answer: 1,
      explanation: "`close` stops the listener; since Node 19 it also closes idle connections. Busy connections finish their current response. `closeAllConnections()` is the forceful variant.",
      optionNotes: ["That is `server.closeAllConnections()`.", null, null, null],
    },
    {
      id: "q-shutdown-order",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "During each deploy a few requests fail with \"connection terminated\" from the database driver. The SIGTERM handler calls `await pool.end()` and then `server.close()`. What is the fix?",
      options: ["Increase the pool size", "Close the server first and end the pool in the `close` callback", "Remove the SIGTERM handler", "Call `process.exit(0)` first"],
      answer: 1,
      explanation: "In-flight requests still need the pool. Drain HTTP first, then release the resources those requests depend on.",
    },
    {
      id: "q-liveness-db",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A liveness probe should run `SELECT 1` against the database so Kubernetes restarts the API when the database is down.",
      answer: false,
      explanation: "Restarting API pods does not fix a database outage and causes restart storms. Dependency checks belong in readiness.",
    },
    {
      id: "q-node-env",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which effects does `NODE_ENV=production` have on an Express 5 app? (Select all that apply)",
      options: ["The default error handler stops sending stack traces", "View template caching is enabled", "Async errors are forwarded to error middleware", "Express starts in cluster mode"],
      answers: [0, 1],
      explanation: "Error-detail suppression and view caching depend on the environment. Promise forwarding is always on in Express 5, and Express never clusters itself.",
      optionNotes: [null, null, "Express 5 does this in every environment.", "Clustering is a Node/process-manager concern, not an Express setting."],
    },
    {
      id: "q-level-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "A pino logger is created with `level: \"warn\"`. Which calls produce output?",
      code: { language: "javascript", code: `logger.info("a");\nlogger.warn("b");\nlogger.debug("c");\nlogger.error("d");` },
      options: ["a, b, c, d", "b, d", "b only", "d only"],
      answer: 1,
      explanation: "Only levels at or above the threshold are written: warn (40) and error (50).",
    },
    {
      id: "q-keepalive",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which `http.Server` property must be set higher than the load balancer's idle timeout to avoid intermittent 502s? (`server.____`)",
      accepted: ["keepAliveTimeout", "server.keepAliveTimeout"],
      explanation: "If Node closes idle keep-alive sockets before the balancer does, the balancer can send a request on a socket Node is closing.",
    },
  ],

  recap: [
    "Log JSON lines to stdout with pino/pino-http; bind a request ID; redact secrets; log 5xx once at `error`.",
    "`NODE_ENV=production` hides stack traces and caches views; all other config is validated at startup.",
    "Liveness is cheap and dependency-free; readiness checks dependencies with timeouts and fails during shutdown.",
    "Shutdown order: readiness 503 → `server.close()` → deadline with `closeAllConnections()` → close pools → exit.",
    "Run `node` directly (exec form) so SIGTERM reaches it; treat uncaught exceptions as fatal.",
  ],

  flashcards: [
    { id: "fc-shutdown-order", kind: "concept", front: "Graceful shutdown order on SIGTERM?", back: "Fail readiness → `server.close()` → wait with a deadline (`closeAllConnections()`) → close DB/Redis → exit." },
    { id: "fc-live-ready", kind: "definition", front: "Liveness vs readiness?", back: "Liveness: restart me if this fails (cheap, no dependencies). Readiness: route traffic to me only if this passes (checks dependencies, fails during shutdown)." },
    { id: "fc-pino-http", kind: "syntax", front: "Log with the current request's context inside a handler using pino-http?", back: "`req.log.info({ orderId }, \"loading order\")`; the child logger already carries the request ID." },
    { id: "fc-keepalive", kind: "mistake", front: "Random 502s behind a load balancer on reused connections?", back: "`server.keepAliveTimeout` is shorter than the balancer's idle timeout; raise it (and `headersTimeout`)." },
    { id: "fc-pid1", kind: "mistake", front: "Why might SIGTERM never reach Node in a container?", back: "A shell or npm is PID 1 and does not forward it. Use `CMD [\"node\", \"server.js\"]` (exec form) or an init like tini." },
  ],

  references: [
    { label: "Express: Health checks and graceful shutdown", url: "https://expressjs.com/en/advanced/healthcheck-graceful-shutdown.html" },
    { label: "Express: Production best practices (performance and reliability)", url: "https://expressjs.com/en/advanced/best-practice-performance.html" },
    { label: "Node.js: server.close()", url: "https://nodejs.org/api/http.html#serverclosecallback" },
    { label: "Node.js: server.keepAliveTimeout", url: "https://nodejs.org/api/http.html#serverkeepalivetimeout" },
    { label: "pino documentation", url: "https://getpino.io/" },
    { label: "Kubernetes: Liveness, readiness and startup probes", url: "https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/" },
  ],
};

export default productionReadiness;
