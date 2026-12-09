import type { Lesson } from "@/types/content";

const performanceDeploymentAndMigration: Lesson = {
  slug: "performance-deployment-and-migration",
  title: "Performance, Deployment and Migrating from Express 4 to 5",
  level: "advanced",
  minutes: 45,
  summary: "Keep the event loop free, use compression and HTTP caching, scale across cores and containers, ship a small and safe Docker image behind a reverse proxy, and upgrade an Express 4 codebase to Express 5 systematically.",
  objectives: [
    "Find and remove event-loop blocking work, and measure before optimising",
    "Use compression, ETags and Cache-Control so clients and proxies do less work",
    "Scale an Express service across CPU cores and instances while keeping it stateless",
    "Build a production Docker image and deploy behind a reverse proxy with correct proxy settings",
    "Migrate an Express 4 app to Express 5 using a checklist, the codemods and the test suite",
  ],
  keyConcepts: ["Event-loop blocking", "Event-loop delay", "Profiling (--cpu-prof, autocannon)", "compression", "ETag / 304 Not Modified", "Cache-Control", "node:cluster", "Stateless processes", "Multi-stage Docker build", "Reverse proxy and trust proxy", "Express 5 breaking changes", "@expressjs/codemod"],

  what: `This lesson covers the last mile between "it works on my machine" and "it runs well for real users":

- **Performance**: an Express process serves every request on **one JavaScript thread**. Throughput depends on keeping that thread free (no synchronous CPU or I/O work in handlers), sending fewer bytes (compression) and answering repeated requests cheaply (HTTP caching with ETags and \`Cache-Control\`).
- **Scaling and deployment**: running one process per CPU core or one container per replica behind a load balancer, packaged as a small, non-root Docker image, fronted by a reverse proxy that terminates TLS.
- **Migration**: moving an existing Express 4 application to **Express 5**, the current major version, using an explicit checklist of breaking changes, the official codemods and your test suite as the safety net.`,

  why: `The most common Express performance incident is not "Express is slow"; it is one handler that runs \`bcrypt.hashSync\`, parses a 50 MB JSON body or loops over a large array, freezing **every** other request on that instance, including health probes, which then fail and trigger restarts. Measuring and fixing that kind of hot spot matters far more than micro-optimising middleware.

Deployment details decide whether the app is reliable: an image that runs as root, ships dev dependencies or cannot receive \`SIGTERM\` turns every deploy into a risk. And because Express 4 is in maintenance with a limited support window, most teams must upgrade to Express 5. Doing it with a checklist and tests turns a scary upgrade into a routine pull request.`,

  how: `**Performance.** Node runs your handlers on the event loop. While a handler executes synchronous code, no other callback (another request, a timer, a probe) can run. The rule is: do I/O asynchronously, move heavy CPU work to \`worker_threads\` or a job queue, and **measure** with load tests (\`autocannon\`) and profiles (\`node --cpu-prof\`, Clinic.js) before changing code. Compression middleware transforms the response stream; Express's \`res.send\` computes an **ETag** and replies **304 Not Modified** with no body when the client already has the current version.

**Scaling.** One Node process uses one core for JavaScript. To use more, run several processes: \`node:cluster\` workers sharing a port, a process manager, or, most commonly today, **more container replicas** behind a load balancer. That only works if processes are **stateless**: sessions, rate-limit counters and caches live in Redis or the database, not in memory.

**Deployment.** A multi-stage Dockerfile installs production dependencies with \`npm ci --omit=dev\`, copies the code, switches to the unprivileged \`node\` user and starts \`node\` directly. A reverse proxy or cloud load balancer terminates TLS and forwards requests; Express is told how many proxies to trust so \`req.ip\` and \`req.protocol\` are correct.

**Migration.** Upgrade dependencies, run the codemods, fix what they cannot (path syntax, removed signatures, \`req.query\`/\`req.body\` semantics), then let the Supertest suite from the first lesson prove that every endpoint still honours its contract.`,

  subtopics: [
    {
      title: "Keep the event loop free and measure first",
      body: `Blocking work in a request handler delays every request on that process. Typical culprits:

- **Synchronous APIs**: \`fs.readFileSync\`, \`crypto.pbkdf2Sync\`, \`bcrypt.hashSync\`, \`zlib.gzipSync\` inside handlers. Use the async versions; they run on libuv's thread pool.
- **Large JSON**: \`JSON.parse\`/\`JSON.stringify\` of multi-megabyte payloads is synchronous. Cap bodies with \`express.json({ limit: "100kb" })\` (module 4) and paginate responses (module 3).
- **CPU-heavy logic**: report generation, image resizing, big sorts. Move it to \`worker_threads\` (for example with a pool such as Piscina) or to a background job queue and return \`202 Accepted\`.
- **Catastrophic regexes** on user input (ReDoS). Express 5's path matcher was changed for exactly this reason.

Measure instead of guessing:

\`\`\`bash
npx autocannon -c 50 -d 20 http://localhost:3000/api/products   # throughput and latency percentiles
node --cpu-prof src/server.js                                     # writes a .cpuprofile to open in Chrome DevTools
\`\`\`

In production, export **event-loop delay** (\`perf_hooks.monitorEventLoopDelay()\`) and p95/p99 latency per route as metrics. A rising p99 event-loop delay is the clearest signal that something is blocking.`,
    },
    {
      title: "Compression and HTTP caching",
      body: `**Compression.** The \`compression\` middleware gzip/deflate/brotli-encodes responses larger than its \`threshold\` (1 kB by default) when the client's \`Accept-Encoding\` allows it, and adds \`Vary: Accept-Encoding\`. JSON typically shrinks by 70 to 90 percent. If a reverse proxy (nginx, a CDN, a cloud load balancer) already compresses, do it **there** instead and skip the middleware, so the Node thread spends no CPU on it.

**ETags and 304.** For GET and HEAD, \`res.send\` and \`res.json\` compute a **weak ETag** from the body (setting \`etag\`, enabled by default) and compare it with the request's \`If-None-Match\`. If they match, Express replies \`304 Not Modified\` with no body: the server still runs the handler, but the network transfer and client parsing are saved. Static files from \`express.static\` also get \`ETag\` and \`Last-Modified\`.

**Cache-Control** tells browsers and CDNs what they may store:

| Response | Header |
|---|---|
| Fingerprinted static assets (\`app.3f9a1c.js\`) | \`public, max-age=31536000, immutable\` |
| HTML entry points | \`no-cache\` (store, but revalidate every time) |
| Per-user API data | \`private, no-cache\` or \`no-store\` for sensitive data |
| Public, slowly changing API data | \`public, max-age=60, stale-while-revalidate=300\` |

For expensive queries, add an application cache (Redis, cache-aside) in the service layer, not in the route.`,
    },
    {
      title: "Using all CPU cores: cluster, processes and replicas",
      body: `A single Node process runs JavaScript on one core. Options to use a multi-core machine:

1. **More container replicas** (Kubernetes, ECS, Cloud Run): one Node process per container, scaled horizontally behind a load balancer. This is the default choice today because the platform handles restarts, rolling deploys and health checks.
2. **\`node:cluster\`**: a primary process forks N workers that share one listening port; on Linux and macOS the primary accepts connections and distributes them round-robin. Useful on a single VM without an orchestrator.
3. **A process manager** such as PM2 in cluster mode, which wraps \`node:cluster\` and adds restarts and log handling.

Do not combine cluster mode with container replicas by default: it hides crashes from the orchestrator and makes memory limits harder to set. Whatever you choose, processes must be **stateless**: an in-memory session store or rate limiter gives each process its own view of the world, so users get logged out or limits multiply by the number of processes. Keep shared state in Redis or PostgreSQL (module 4).`,
    },
    {
      title: "Deploying: Docker image, reverse proxy and trust proxy",
      body: `A production image should be small, reproducible and unprivileged:

- Base it on an LTS image such as \`node:24-slim\` (or \`node:24-alpine\`), pinned to a major version.
- Install with \`npm ci --omit=dev\` from the lockfile, in a layer that is cached unless \`package*.json\` changes.
- Copy only what runs (\`.dockerignore\` excludes \`node_modules\`, tests, \`.env\`, \`.git\`).
- Set \`NODE_ENV=production\`, run as the built-in \`node\` user, and start with exec-form \`CMD ["node", "src/server.js"]\` so \`SIGTERM\` reaches Node (see *Production readiness*).
- Configuration and secrets come from the platform at runtime, never from the image.

In front of the app, a reverse proxy or managed load balancer terminates TLS, enforces timeouts and body limits, and may serve static assets and compress. Because the client's address and scheme then arrive in \`X-Forwarded-For\` and \`X-Forwarded-Proto\`, set \`app.set("trust proxy", 1)\` (the number of proxy hops you actually have) so \`req.ip\`, \`req.protocol\` and \`req.secure\` are correct; module 4 explains why \`true\` is dangerous. A CI pipeline then runs lint, type checks and the test suite, builds the image once and promotes the same image through staging to production.`,
    },
    {
      title: "Migrating from Express 4 to Express 5",
      body: `Express 5 requires **Node.js 18 or newer** and became the \`latest\` release on npm in March 2025 (5.1). Most of its changes were introduced earlier in this course; this is the consolidated checklist:

| Area | Express 4 | Express 5 |
|---|---|---|
| Async errors | Rejected promises ignored (needed wrappers) | Rejections forwarded to error middleware (module 2) |
| Wildcards | \`/*\`, \`*\` | Named: \`/*splat\`, or \`/{*splat}\` to also match \`/\` |
| Optional params | \`/:id?\` | Braces: \`{/:id}\` |
| Inline regex | \`/:id(\\\\d+)\` | Not supported in strings; validate the param or pass a \`RegExp\` |
| \`req.query\` | Writable, \`qs\` "extended" parser | Read-only getter, "simple" parser by default (module 3) |
| \`req.body\` | \`{}\` when no parser ran | \`undefined\` when no parser ran |
| \`express.urlencoded\` | \`extended: true\` default | \`extended: false\` default |
| Removed APIs | \`app.del\`, \`req.param()\`, \`res.send(status)\`, \`res.json(obj, status)\`, \`res.sendfile\`, \`redirect("back")\` | \`app.delete\`, explicit \`req.params/query/body\`, \`res.sendStatus\`, \`res.status().json()\`, \`res.sendFile\`, \`req.get("Referrer")\` with a fallback URL |
| Pluralised | \`req.acceptsCharset\`, \`acceptsEncoding\`, \`acceptsLanguage\` | \`req.acceptsCharsets\`, \`acceptsEncodings\`, \`acceptsLanguages\` |
| \`res.status(code)\` | Accepted any value | Throws for non-integers or codes outside 100 to 999 |
| \`express.static\` | Served files inside dot-directories such as \`.well-known\` | \`dotfiles: "ignore"\` applies to them too; opt in per mount |
| \`app.listen\` errors | Emitted only on the server | Also passed to the callback as its first argument |

A safe migration order:

1. Make sure the Express 4 app has a passing Supertest suite covering every route.
2. Upgrade Node to 24 LTS, then install \`express@5\` and compatible middleware versions.
3. Run the official codemods (\`npx @expressjs/codemod upgrade\`) for mechanical renames.
4. Start the app: path-syntax errors throw at registration time, so the server fails fast and tells you which route to fix.
5. Remove async wrappers such as \`express-async-errors\`, fix \`req.query\` assignments and \`req.body\` defaults, run the suite, and deploy behind a canary or a small percentage of traffic first.`,
    },
  ],

  syntax: {
    body: "Typical production wiring in `createApp`: proxy trust, compression (if the proxy does not compress), ETags and cache headers for static assets.",
    code: {
      language: "javascript",
      filename: "src/app.js",
      code: `import express from "express";
import compression from "compression";

export function createApp(deps) {
  const app = express();
  app.set("trust proxy", 1);              // exactly one load balancer in front
  app.set("etag", "weak");                // the default; "strong" or false are alternatives
  app.use(compression());                 // skip if the proxy/CDN compresses

  app.use("/assets", express.static("dist/assets", {
    immutable: true,
    maxAge: "1y",                         // files are fingerprinted: app.3f9a1c.js
  }));
  app.use("/api", apiRouter(deps));
  return app;
}`,
    },
  },

  examples: [
    {
      id: "blocking-vs-chunked",
      title: "A blocking handler starves every other request",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// One thread serves every request. CPU work that never yields makes all other requests wait.
const yieldToEventLoop = () => new Promise((resolve) => setTimeout(resolve, 0));

function buildReportBlocking(rows) {
  let total = 0;
  for (let i = 0; i < rows; i++) total += i % 7;      // pretend this is per-row aggregation
  console.log("  report finished, total =", total);
}

async function buildReportChunked(rows, chunkSize) {
  let total = 0, chunks = 0;
  for (let start = 0; start < rows; start += chunkSize) {
    const end = Math.min(start + chunkSize, rows);
    for (let i = start; i < end; i++) total += i % 7;
    chunks++;
    await yieldToEventLoop();                          // let queued callbacks run between chunks
  }
  console.log("  report finished, total =", total, "in", chunks, "chunks");
}

for (const [label, buildReport] of [
  ["Blocking handler:", () => buildReportBlocking(300_000)],
  ["Chunked handler:", () => buildReportChunked(300_000, 100_000)],
]) {
  console.log(label);
  // A health probe arrives right after the report request started.
  const probe = new Promise((resolve) => setTimeout(() => { console.log("  GET /healthz answered"); resolve(); }, 0));
  await buildReport();
  await probe;
}`,
      expectedOutput: `Blocking handler:
  report finished, total = 899997
  GET /healthz answered
Chunked handler:
  GET /healthz answered
  report finished, total = 899997 in 3 chunks`,
      explanation: "The probe's callback is ready almost immediately, but in the blocking version it can only run after the whole loop finishes: on a real server with millions of rows that is seconds of downtime for *every* client on the instance. Yielding between chunks lets queued work interleave. Chunking is a stopgap; for genuinely heavy CPU work, move it to `worker_threads` or a job queue so the request thread only coordinates.",
    },
    {
      id: "etag-304",
      title: "ETags and 304 Not Modified, step by step",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Express computes an ETag from the response body; here a small FNV-1a hash stands in for SHA-1.
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}
const weakEtag = (body) => 'W/"' + body.length.toString(16) + "-" + fnv1a(body) + '"';

// What res.send does for GET requests: set ETag, then answer 304 if the client's copy is fresh.
function send(req, data) {
  const body = JSON.stringify(data);
  const etag = weakEtag(body);
  const headers = { "cache-control": "private, no-cache", etag };
  if (req.headers["if-none-match"] === etag) {
    return { status: 304, headers, body: "" };          // no body: the client reuses its copy
  }
  return { status: 200, headers, body };
}

let products = [{ id: 1, name: "Keyboard", priceCents: 4999 }];

const first = send({ headers: {} }, products);
console.log(first.status, first.headers.etag, first.body.length + " bytes");

const second = send({ headers: { "if-none-match": first.headers.etag } }, products);
console.log(second.status, second.headers.etag, second.body.length + " bytes");

products = [{ id: 1, name: "Keyboard", priceCents: 3999 }];   // data changed
const third = send({ headers: { "if-none-match": first.headers.etag } }, products);
console.log(third.status, third.headers.etag, third.body.length + " bytes");`,
      expectedOutput: `200 W/"2e-14e8edb6" 46 bytes
304 W/"2e-14e8edb6" 0 bytes
200 W/"2e-cd648fd1" 46 bytes`,
      explanation: "The ETag is a fingerprint of the body: same data, same tag. `private, no-cache` lets the browser keep a copy but forces it to revalidate, and revalidation is cheap when the answer is a bodiless 304. When the price changes, the tag changes, so the client receives the new body. Express's real implementation uses the `etag` package (length plus a SHA-1 digest) and the `fresh` package for the comparison, which also understands lists, `*` and `If-Modified-Since`.",
    },
    {
      id: "migration-linter",
      title: "Scanning an Express 4 codebase for Express 5 breaking changes",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A tiny Express 4 -> 5 migration linter: scan source lines for removed APIs and old path syntax.
const rules = [
  { re: /\\bapp\\.del\\(/, fix: "app.del() was removed: use app.delete()" },
  { re: /\\breq\\.param\\(/, fix: "req.param() was removed: read req.params, req.body or req.query explicitly" },
  { re: /\\bres\\.send\\(\\s*\\d{3}\\s*\\)/, fix: "res.send(status) was removed: use res.sendStatus(status)" },
  { re: /\\bres\\.json\\([^)]*,\\s*\\d{3}\\s*\\)/, fix: "res.json(obj, status) was removed: use res.status(status).json(obj)" },
  { re: /\\bres\\.sendfile\\(/, fix: "res.sendfile() was removed: use res.sendFile()" },
  { re: /\\.(redirect|location)\\(\\s*["']back["']/, fix: "the 'back' shortcut was removed: use req.get(\\"Referrer\\") || \\"/\\"" },
  { re: /["'][^"']*:\\w+\\([^"']*["']/, fix: "inline regex in a path is not supported: validate the param instead" },
  { re: /["'][^"']*:\\w+\\?[^"']*["']/, fix: "optional params use braces: \\"/:id?\\" -> \\"{/:id}\\"" },
  { re: /["'](\\/?|[^"']*\\/)\\*["']/, fix: "wildcards must be named: \\"/*\\" -> \\"/*splat\\" (or \\"/{*splat}\\" to also match \\"/\\")" },
];

function lint(lines) {
  const findings = [];
  lines.forEach((line, i) => {
    for (const rule of rules) if (rule.re.test(line)) findings.push("line " + (i + 1) + ": " + rule.fix);
  });
  return findings;
}

const legacy = [
  'app.get("/users/:id([0-9]+)", getUser);',
  'app.get("/reports/:year?", listReports);',
  'app.del("/users/:id", (req, res) => res.send(204));',
  'app.post("/login", (req, res) => res.json({ error: "Invalid" }, 401));',
  'app.get("/old", (req, res) => res.redirect("back"));',
  'app.get("/search", (req, res) => res.json(find(req.param("q"))));',
  'app.get("*", (req, res) => res.sendfile("public/index.html"));',
  'app.get("/users/:id", getUser);',
];

const findings = lint(legacy);
findings.forEach((f) => console.log(f));
console.log(findings.length + " issue(s) found");`,
      expectedOutput: `line 1: inline regex in a path is not supported: validate the param instead
line 2: optional params use braces: "/:id?" -> "{/:id}"
line 3: app.del() was removed: use app.delete()
line 3: res.send(status) was removed: use res.sendStatus(status)
line 4: res.json(obj, status) was removed: use res.status(status).json(obj)
line 5: the 'back' shortcut was removed: use req.get("Referrer") || "/"
line 6: req.param() was removed: read req.params, req.body or req.query explicitly
line 7: res.sendfile() was removed: use res.sendFile()
line 7: wildcards must be named: "/*" -> "/*splat" (or "/{*splat}" to also match "/")
9 issue(s) found`,
      explanation: "Most Express 5 breaking changes are syntactic, so they can be found mechanically before you run anything. The official codemods (`npx @expressjs/codemod upgrade`) work on the syntax tree rather than regexes and rewrite many of these for you. Path-syntax problems are also caught at startup, because path-to-regexp v8 throws when a route is registered. Behavioural changes (read-only `req.query`, `req.body` being `undefined`, async error forwarding) cannot be found by scanning; that is what the test suite is for.",
    },
    {
      id: "production-dockerfile",
      title: "Real-world: a multi-stage production Dockerfile",
      level: "real-world",
      language: "dockerfile",
      filename: "Dockerfile",
      code: `# syntax=docker/dockerfile:1
FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src

USER node
EXPOSE 3000
# Exec form: node is PID 1 and receives SIGTERM directly (graceful shutdown).
CMD ["node", "src/server.js"]`,
      explanation: "The dependency layer is rebuilt only when the manifests change, so code-only changes build in seconds. `npm ci --omit=dev` installs exactly the lockfile without test tooling. The runtime stage contains no compilers or caches, runs as the unprivileged `node` user that the official image provides, and starts Node directly so the SIGTERM handler from the previous lesson runs. For a TypeScript project, add a build stage that runs `tsc` and copy only the compiled output. Pair it with a `.dockerignore` that excludes `node_modules`, `.git`, tests and `.env*` files.",
    },
  ],

  visualization: {
    id: "node-event-loop",
    caption: "Step through the event loop and notice that a timer or an incoming request callback can only run when the call stack is empty. A synchronous loop in one Express handler keeps the stack busy, so every other request on that process waits, which is exactly the effect shown in the blocking-handler example.",
  },

  internals: `### How Express produces a 304

\`res.send\` (which \`res.json\` calls) converts the body to a Buffer, and, if the \`etag fn\` setting is enabled and no \`ETag\` header was set, computes one with the \`etag\` package: a weak tag of the form \`W/"<length in hex>-<base64 SHA-1 prefix>"\`. It then checks \`req.fresh\`, which uses the \`fresh\` package to compare \`If-None-Match\` (or \`If-Modified-Since\`) with the response headers, and honours \`Cache-Control: no-cache\` from the client. If fresh, Express sets the status to 304, removes the content headers and ends the response without a body. Only GET and HEAD requests with a 2xx or 304 status are considered.

### How compression wraps the response

\`compression()\` replaces \`res.write\` and \`res.end\` with versions that pipe through a \`zlib\` stream. On the first write it inspects the \`Content-Type\` (via the \`compressible\` database), the \`Content-Length\` against the threshold, the request's \`Accept-Encoding\` and any \`Cache-Control: no-transform\`, then either starts compressing (setting \`Content-Encoding\`, removing \`Content-Length\`) or passes through. The zlib work runs in libuv's thread pool, but the bookkeeping and buffer copies still cost the main thread, which is why compression at the proxy is preferred at high volume.

### How node:cluster shares a port

\`cluster.fork()\` starts worker processes running the same script with an IPC channel to the primary. When a worker calls \`server.listen(3000)\`, it asks the primary for a handle. With the default round-robin scheduling (all platforms except Windows), the primary owns the listening socket, accepts each connection and passes it to a worker over IPC. Workers share nothing else: each has its own heap, event loop and module state, which is why in-memory sessions break under cluster.

### What changed inside Express 5

Express 5 replaced the router with the standalone \`router\` package (which forwards rejected promises) and \`path-to-regexp\` 0.1 with v8, moved body parsing to \`body-parser\` 2 (which adds brotli request decoding and no longer defaults \`req.body\` to \`{}\`), and dropped legacy dependencies and Node versions below 18. The public request/response API is otherwise the same, which is why most migrations are small.`,

  mistakes: [
    {
      title: "Synchronous crypto or file I/O inside a handler",
      explanation: "`bcrypt.hashSync` or `fs.readFileSync` in a request path blocks every concurrent request for its whole duration. Under load this shows up as latency spikes across unrelated routes and failing health checks.",
      wrong: { language: "javascript", code: `app.post("/signup", (req, res) => {\n  const hash = bcrypt.hashSync(req.body.password, 12);   // blocks ~250 ms\n  res.status(201).json(users.create(req.body.email, hash));\n});` },
      right: { language: "javascript", code: `app.post("/signup", async (req, res) => {\n  const hash = await bcrypt.hash(req.body.password, 12);  // runs in the thread pool\n  res.status(201).json(await users.create(req.body.email, hash));\n});` },
    },
    {
      title: "Keeping state in process memory and then scaling out",
      explanation: "The default `MemoryStore` of express-session, an in-memory rate limiter or a module-level cache each give every process and replica its own copy. After scaling to three replicas, users are randomly logged out and rate limits triple. Move shared state to Redis or the database before adding processes.",
    },
    {
      title: "Long-lived caching of files that are not fingerprinted",
      explanation: "`maxAge: \"1y\"` on `index.html` or `app.js` (without a content hash in the name) means users keep running old code after a deploy. Use long `max-age` plus `immutable` only for fingerprinted files and `no-cache` for HTML entry points.",
    },
    {
      title: "Shipping dev dependencies and running as root",
      explanation: "A `FROM node` image with `npm install` and the default root user is large, slow to pull, contains test tools and compilers, and gives an attacker who achieves code execution root inside the container. Use `npm ci --omit=dev`, a slim base and `USER node`.",
      wrong: { language: "dockerfile", code: `FROM node:24\nCOPY . .\nRUN npm install\nCMD npm start` },
      right: { language: "dockerfile", code: `FROM node:24-slim\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY src ./src\nUSER node\nCMD ["node", "src/server.js"]` },
    },
    {
      title: "Upgrading to Express 5 without tests",
      explanation: "Path syntax errors fail loudly at startup, but behavioural changes do not: a middleware that assigns `req.query`, code that assumes `req.body` is `{}`, or a client that relied on nested `a[b]=c` query parsing only fail on specific requests. Write the route contract tests first, then upgrade.",
    },
  ],

  bestPractices: [
    "Never use synchronous I/O or crypto in request handlers; move CPU-heavy work to worker threads or a job queue.",
    "Load-test and profile before optimising; track p95/p99 latency and event-loop delay in production.",
    "Compress at the proxy or CDN when possible; otherwise use the `compression` middleware with its default threshold.",
    "Keep ETags enabled and set explicit `Cache-Control` per kind of response; fingerprint static assets and cache them for a year.",
    "Scale with stateless processes: one Node process per container, more replicas for more load, shared state in Redis or PostgreSQL.",
    "Build a multi-stage, non-root image with `npm ci --omit=dev`, exec-form `CMD` and runtime-injected configuration.",
    "Set `trust proxy` to the exact number of proxy hops in front of the app.",
    "Migrate to Express 5 behind a passing test suite: upgrade Node, run the codemods, fix startup errors, then canary the release.",
  ],

  interview: [
    {
      question: "One endpoint is slow, and during its requests every other endpoint gets slow too. What is happening and how do you fix it?",
      answer: "The endpoint is blocking the event loop with synchronous work (CPU-heavy computation, sync crypto or file I/O, huge `JSON.parse`/`stringify`). Because Node runs JavaScript on one thread per process, nothing else can run until it finishes. Confirm with a CPU profile (`node --cpu-prof`, Clinic.js) and the event-loop delay metric, then switch to async APIs, cap payload sizes and paginate, or move the computation to `worker_threads` or a background job.",
      level: "intermediate",
    },
    {
      question: "How does Express decide to return 304 Not Modified?",
      answer: "For GET and HEAD with a 2xx status, `res.send` generates a weak ETag from the body (unless ETags are disabled or one was set), then checks `req.fresh`: the `fresh` package compares the request's `If-None-Match` against the ETag (or `If-Modified-Since` against `Last-Modified`) and respects `Cache-Control: no-cache`. If fresh, Express sends 304 with no body. The handler still runs, so ETags save bandwidth and client work, not server computation.",
      level: "advanced",
    },
    {
      question: "Cluster mode, PM2 or more containers: how do you scale an Express app across cores?",
      answer: "In containerised environments, run one Node process per container and scale replicas, letting the orchestrator handle restarts, health checks and rolling deploys. `node:cluster` or PM2 cluster mode suit a single VM without an orchestrator. In all cases the processes must be stateless: sessions, rate limits and caches go to Redis or the database, because workers do not share memory.",
      level: "advanced",
    },
    {
      question: "How would you plan an Express 4 to 5 migration for a large service?",
      answer: "First make sure route contracts are covered by Supertest tests. Upgrade Node to a supported LTS (Express 5 needs 18+, use 24), bump Express and its middleware, run `npx @expressjs/codemod upgrade`, then start the app: path-to-regexp v8 throws on old wildcard, optional and inline-regex syntax at registration. Fix removed APIs (`res.send(status)`, `req.param`, `app.del`, `redirect('back')`), stop assigning `req.query`, handle `req.body` being `undefined`, delete async wrappers, run the suite, and release to a canary first.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "migrate-path",
      title: "Convert Express 4 route paths to Express 5 syntax",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`migratePath(path)\` that rewrites an Express 4 route path into Express 5 (path-to-regexp v8) syntax:

1. Remove inline regex groups after a parameter: \`/:id([0-9]+)\` becomes \`/:id\` (the route must then validate the value itself).
2. Turn optional parameters into brace groups: \`/:year?\` becomes \`{/:year}\`. Several optional parameters each get their own group.
3. Name unnamed wildcards: a \`*\` that is not already followed by a name becomes \`*splat\`. The bare path \`"*"\` becomes \`"/*splat"\`.

Paths that are already valid must be returned unchanged.`,
      requirements: ["Strip inline regex groups", "Convert optional params to brace groups", "Name unnamed wildcards", "Leave valid Express 5 paths unchanged"],
      input: `migratePath("/reports/:year?")`,
      expectedOutput: `"/reports{/:year}"`,
      starter: `function migratePath(path) {
  // apply the three rewrites in order
  return path;
}
`,
      hints: [
        "Apply the rules in order with `String.prototype.replace` and global regexes; removing regex groups first means `/:id([0-9]+)?` becomes `/:id?` and is then handled by the optional rule.",
        "Inline regex: `/:(\\w+)\\([^)]*\\)/g` replaced by `\":$1\"`. Optional param: `/\\/:(\\w+)\\?/g` replaced by `\"{/:$1}\"`.",
        "For wildcards, use a negative lookahead so already-named ones are skipped: `/\\*(?!\\w)/g` replaced by `\"*splat\"`. Handle the bare `\"*\"` case first.",
      ],
      tests: [
        { description: "valid paths are unchanged", call: `migratePath("/users/:id")`, expected: "/users/:id" },
        { description: "optional parameter", call: `migratePath("/reports/:year?")`, expected: "/reports{/:year}" },
        { description: "trailing wildcard", call: `migratePath("/files/*")`, expected: "/files/*splat" },
        { description: "bare wildcard", call: `migratePath("*")`, expected: "/*splat" },
        { description: "inline regex is removed", call: `migratePath("/items/:id([0-9]+)")`, expected: "/items/:id" },
        { description: "several optional parameters", call: `migratePath("/archive/:year?/:month?")`, expected: "/archive{/:year}{/:month}" },
        { description: "regex plus optional", call: `migratePath("/a/:id([0-9]+)?")`, expected: "/a{/:id}", hidden: true },
        { description: "named wildcard stays named", call: `migratePath("/assets/*splat")`, expected: "/assets/*splat", hidden: true },
      ],
      solution: `function migratePath(path) {
  if (path === "*") return "/*splat";
  return path
    .replace(/:(\\w+)\\([^)]*\\)/g, ":$1")      // 1. drop inline regex groups
    .replace(/\\/:(\\w+)\\?/g, "{/:$1}")         // 2. optional params -> brace groups
    .replace(/\\*(?!\\w)/g, "*splat");          // 3. name unnamed wildcards
}`,
      explanation: "Order matters: stripping regex groups first exposes a trailing `?` that the optional-parameter rule then converts, and the negative lookahead `(?!\\w)` makes the wildcard rule idempotent, so running the migration twice does no harm. Express 5 drops these features because path-to-regexp v0.1 compiled them into regexes that could backtrack catastrophically; the validation that `([0-9]+)` used to do now belongs in a Zod schema or `router.param`.",
    },
    {
      kind: "code",
      id: "is-fresh",
      title: "Decide whether a cached response is still fresh",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`isFresh(reqHeaders, resHeaders)\` (header names are lower-case) that returns \`true\` when the server may answer **304 Not Modified**, following the same rules as the \`fresh\` package Express uses:

1. If the request has neither \`if-none-match\` nor \`if-modified-since\`, return \`false\`.
2. If the request's \`cache-control\` contains the directive \`no-cache\`, return \`false\`.
3. If \`if-none-match\` is present, use **only** it: \`"*"\` is fresh when the response has an \`etag\`; otherwise split the value on commas and return \`true\` if any tag equals the response \`etag\` using **weak comparison** (ignore a leading \`W/\` on both sides).
4. Otherwise compare dates: fresh when \`last-modified\` is at or before \`if-modified-since\`. Missing or unparseable dates are not fresh.`,
      requirements: ["Handle requests without conditional headers", "Respect no-cache", "Weak ETag comparison over a comma-separated list, including *", "If-Modified-Since fallback only without If-None-Match"],
      input: `isFresh({ "if-none-match": '"abc"' }, { etag: 'W/"abc"' })`,
      expectedOutput: `true`,
      starter: `function isFresh(reqHeaders, resHeaders) {
  return false;
}
`,
      hints: [
        "Return early for the two `false` cases first; a regex such as `/(?:^|,)\\s*no-cache\\s*(?:,|$)/` matches the directive without matching `no-cache-foo`.",
        "Normalise tags with `tag.trim().replace(/^W\\//, \"\")` and compare with `some` over `noneMatch.split(\",\")`.",
        "For dates use `Date.parse`, check `Number.isNaN`, and return `lastModified <= since`.",
      ],
      tests: [
        { description: "no conditional headers", call: `isFresh({}, { etag: 'W/"2e-14e8edb6"' })`, expected: false },
        { description: "exact ETag match", call: `isFresh({ "if-none-match": 'W/"2e-14e8edb6"' }, { etag: 'W/"2e-14e8edb6"' })`, expected: true },
        { description: "weak comparison ignores W/", call: `isFresh({ "if-none-match": '"2e-14e8edb6"' }, { etag: 'W/"2e-14e8edb6"' })`, expected: true },
        { description: "list of tags", call: `isFresh({ "if-none-match": '"other", W/"2e-14e8edb6"' }, { etag: 'W/"2e-14e8edb6"' })`, expected: true },
        { description: "mismatch", call: `isFresh({ "if-none-match": '"other"' }, { etag: 'W/"2e-14e8edb6"' })`, expected: false },
        { description: "star matches any existing entity", call: `isFresh({ "if-none-match": "*" }, { etag: 'W/"2e-14e8edb6"' })`, expected: true },
        { description: "no-cache forces a full response", call: `isFresh({ "if-none-match": 'W/"2e-14e8edb6"', "cache-control": "no-cache" }, { etag: 'W/"2e-14e8edb6"' })`, expected: false },
        { description: "If-Modified-Since after Last-Modified", call: `isFresh({ "if-modified-since": "Wed, 01 Jan 2025 12:00:00 GMT" }, { "last-modified": "Wed, 01 Jan 2025 10:00:00 GMT" })`, expected: true },
        { description: "If-Modified-Since before Last-Modified", call: `isFresh({ "if-modified-since": "Wed, 01 Jan 2025 08:00:00 GMT" }, { "last-modified": "Wed, 01 Jan 2025 10:00:00 GMT" })`, expected: false, hidden: true },
        { description: "If-None-Match takes precedence over dates", call: `isFresh({ "if-none-match": '"x"', "if-modified-since": "Wed, 01 Jan 2025 12:00:00 GMT" }, { etag: 'W/"2e-14e8edb6"', "last-modified": "Wed, 01 Jan 2025 10:00:00 GMT" })`, expected: false, hidden: true },
      ],
      solution: `function isFresh(reqHeaders, resHeaders) {
  const noneMatch = reqHeaders["if-none-match"];
  const modifiedSince = reqHeaders["if-modified-since"];
  if (!noneMatch && !modifiedSince) return false;

  if (/(?:^|,)\\s*no-cache\\s*(?:,|$)/.test(reqHeaders["cache-control"] ?? "")) return false;

  if (noneMatch) {
    if (noneMatch.trim() === "*") return Boolean(resHeaders.etag);
    const etag = resHeaders.etag;
    if (!etag) return false;
    const strip = (tag) => tag.trim().replace(/^W\\//, "");
    return noneMatch.split(",").some((tag) => strip(tag) === strip(etag));
  }

  const lastModified = Date.parse(resHeaders["last-modified"] ?? "");
  const since = Date.parse(modifiedSince);
  if (Number.isNaN(lastModified) || Number.isNaN(since)) return false;
  return lastModified <= since;
}`,
      explanation: "This is RFC 9110's conditional GET logic in miniature. `If-None-Match` is more precise than dates (one-second resolution), so when present it wins outright. Weak comparison is correct for GET revalidation because weak tags promise semantic, not byte-for-byte, equality, which is what Express's default ETags provide. Honouring `no-cache` lets a client force a full response (for example a hard reload).",
    },
    {
      kind: "self-check",
      id: "deploy-checklist",
      title: "Containerise and harden an Express service for deployment",
      difficulty: "medium",
      language: "dockerfile",
      prompt: `You inherit this Dockerfile for an Express 5 API that sits behind one cloud load balancer and uses PostgreSQL:

\`\`\`dockerfile
FROM node:latest
COPY . .
RUN npm install
ENV DATABASE_URL=postgres://admin:secret@db/prod
CMD npm start
\`\`\`

Rewrite it as a production image and write the matching \`.dockerignore\`. Then list, as comments at the end, the two Express settings and the one server setting you would check in \`app.js\`/\`server.js\` before the first deploy.`,
      requirements: ["Pinned LTS base image and multi-stage build", "Reproducible production-only install", "No secrets in the image", "Unprivileged user and exec-form CMD", "Notes on trust proxy, NODE_ENV-dependent behaviour and keepAliveTimeout"],
      starter: `# Dockerfile
FROM node:latest
COPY . .
RUN npm install
ENV DATABASE_URL=postgres://admin:secret@db/prod
CMD npm start
`,
      hints: [
        "Start from `node:24-slim` and split dependency installation into its own stage so it is cached.",
        "Secrets such as `DATABASE_URL` belong in the platform's secret store and are injected as environment variables at runtime.",
        "Remember the lessons on signals (exec form), proxies (`trust proxy`) and load balancer idle timeouts.",
      ],
      checklist: [
        "The base image is a pinned Node LTS tag (e.g. `node:24-slim`), not `latest`",
        "Dependencies are installed with `npm ci --omit=dev` in a cached layer that copies only `package.json` and `package-lock.json` first",
        "No credentials or `DATABASE_URL` value appear in the Dockerfile or image; `.dockerignore` excludes `.env*`, `.git`, `node_modules` and tests",
        "`NODE_ENV=production` is set and the container runs as `USER node`",
        "`CMD` uses exec form and starts `node` directly",
        "Notes mention `app.set(\"trust proxy\", 1)`, `NODE_ENV=production` hiding stack traces, and `server.keepAliveTimeout` above the load balancer idle timeout",
      ],
      solution: `# Dockerfile
# syntax=docker/dockerfile:1
FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]

# .dockerignore
# node_modules
# .git
# .env*
# test
# coverage
# Dockerfile
# *.md

# Before the first deploy:
# 1. app.set("trust proxy", 1): exactly one load balancer, so req.ip and req.protocol are correct
#    and rate limiting keys on the real client address.
# 2. NODE_ENV=production (set above): the default error handler hides stack traces and views are cached;
#    configuration is validated at startup and DATABASE_URL comes from the secret store at runtime.
# 3. server.keepAliveTimeout = 65_000 and server.headersTimeout = 66_000 (load balancer idle timeout is 60 s),
#    plus the SIGTERM handler from the production-readiness lesson.`,
      explanation: "The rewrite removes four production risks at once: an unpinned base image that changes under you, dev dependencies and source files you do not need, a credential baked into every layer of the image (anyone who can pull it can read the password), and a shell-form `CMD` that keeps SIGTERM from reaching Node. The settings at the end connect the image to the rest of the module: correct client IPs behind the proxy, production error behaviour, and no intermittent 502s from keep-alive races.",
    },
  ],

  quiz: [
    {
      id: "q-blocking",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A `/export` endpoint sorts 2 million rows in memory. While it runs, `/healthz` on the same instance times out and the orchestrator restarts the container. What is the best fix?",
      options: ["Increase the liveness probe timeout", "Run the export in a worker thread or background job and return 202 with a status URL", "Add the compression middleware", "Run the server with more memory"],
      answer: 1,
      explanation: "The sort blocks the event loop, so nothing else on that process can run. Moving the CPU work off the request thread keeps the service responsive; the other options treat symptoms.",
      optionNotes: ["The probe would pass later, but every real request is still stalled.", null, "Compression adds CPU work; it does not unblock the loop.", "Memory is not the bottleneck; the single JavaScript thread is."],
    },
    {
      id: "q-304-handler-runs",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "When Express answers a GET with `304 Not Modified` because of a matching ETag, the route handler and its database query were skipped.",
      answer: false,
      explanation: "The ETag is computed from the body the handler produced, so the handler must run first. A 304 saves bandwidth and client parsing; to save server work, add an application cache.",
    },
    {
      id: "q-stateless",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After scaling from one to four replicas, users are logged out at random. The app uses `express-session` with no `store` option. Why?",
      options: ["Cookies cannot be shared between replicas", "The default MemoryStore keeps sessions in each process, so a request routed to another replica finds no session", "Express 5 removed session support", "The cookie `SameSite` attribute must be `None`"],
      answer: 1,
      explanation: "Each process has its own memory. Use a shared store (Redis, PostgreSQL) so every replica sees the same sessions.",
    },
    {
      id: "q-express5-changes",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which of these are breaking changes in Express 5? (Select all that apply)",
      options: ["`res.send(404)` no longer sets the status code", "`req.body` is `undefined` when no body parser handled the request", "Rejected promises from handlers are forwarded to error middleware", "`app.use` no longer accepts routers", "`express.urlencoded` defaults to `extended: false`"],
      answers: [0, 1, 2, 4],
      explanation: "`res.send(status)` was removed (use `res.sendStatus`), `req.body` is no longer defaulted to `{}`, async rejections are now forwarded (a behavioural change that removes the need for wrappers), and urlencoded parsing defaults to the simple parser. Mounting routers with `app.use` works as before.",
      optionNotes: [null, null, null, "Routers are mounted exactly as in Express 4.", null],
    },
    {
      id: "q-wildcard-output",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the Express 5 equivalent of the Express 4 catch-all `app.get(\"*\", spaFallback)` so that it also matches `/`: `app.get(\"____\", spaFallback)`",
      accepted: ["/{*splat}", "/{*path}", "/{*rest}"],
      explanation: "Wildcards must be named, and wrapping in braces makes the segment optional so the root path also matches. `/*splat` alone requires at least one segment.",
    },
    {
      id: "q-docker-cmd",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Which Dockerfile line lets the Node process receive SIGTERM directly?",
      options: ["`CMD npm start`", "`CMD node src/server.js`", "`CMD [\"node\", \"src/server.js\"]`", "`RUN node src/server.js`"],
      answer: 2,
      explanation: "Exec form runs `node` as PID 1 without a shell in between. Shell form wraps the command in `/bin/sh -c`, and `RUN` executes at build time, not at container start.",
    },
  ],

  recap: [
    "One thread per process: never block it; measure with load tests, profiles and event-loop delay.",
    "Compress at the proxy when possible; ETags give cheap 304s; set `Cache-Control` per kind of response.",
    "Scale with stateless processes and more replicas; keep sessions, limits and caches in shared stores.",
    "Ship a slim, multi-stage, non-root image with `npm ci --omit=dev` and exec-form `CMD`; set `trust proxy` correctly.",
    "Migrate to Express 5 behind tests: Node 18+ (use 24), codemods, new path syntax, removed APIs, `req.query`/`req.body` semantics.",
  ],

  flashcards: [
    { id: "fc-blocking", kind: "concept", front: "Why does one slow synchronous handler slow down every route?", back: "Express handlers share one JavaScript thread per process; until the synchronous work ends, no other callback can run." },
    { id: "fc-etag", kind: "definition", front: "What does a matching `If-None-Match` produce in Express?", back: "`304 Not Modified` with no body. The handler still ran; only the transfer is saved." },
    { id: "fc-cache-immutable", kind: "syntax", front: "Cache header for fingerprinted static assets?", back: "`Cache-Control: public, max-age=31536000, immutable` (in `express.static`: `{ maxAge: \"1y\", immutable: true }`)." },
    { id: "fc-scale", kind: "interview", front: "What must be true before you run more than one Express process?", back: "The app must be stateless: sessions, rate-limit counters and caches live in Redis or the database." },
    { id: "fc-express5-wildcard", kind: "mistake", front: "Express 5 throws on `app.get(\"/*\")`. Fix?", back: "Name the wildcard: `/*splat`, or `/{*splat}` to also match `/`." },
    { id: "fc-express5-node", kind: "definition", front: "Minimum Node.js version for Express 5?", back: "Node.js 18; target the current LTS (Node 24) in production." },
  ],

  references: [
    { label: "Express: Migrating to Express 5", url: "https://expressjs.com/en/guide/migrating-5.html" },
    { label: "Express: Production best practices (performance and reliability)", url: "https://expressjs.com/en/advanced/best-practice-performance.html" },
    { label: "Express: Behind proxies", url: "https://expressjs.com/en/guide/behind-proxies.html" },
    { label: "Node.js: Don't block the event loop", url: "https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop" },
    { label: "Node.js: Cluster", url: "https://nodejs.org/api/cluster.html" },
    { label: "MDN: HTTP caching", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching" },
    { label: "Docker: Node.js language guide", url: "https://docs.docker.com/guides/nodejs/" },
  ],
};

export default performanceDeploymentAndMigration;
