import type { Lesson } from "@/types/content";

const productionDeployment: Lesson = {
  slug: "production-deployment",
  title: "Production Deployment: Containers, Process Managers, Graceful Shutdown and Health Checks",
  level: "advanced",
  minutes: 50,
  summary: "Ship a Node service that survives real operations: run it under a supervisor (systemd, PM2 or a container orchestrator), build a small non-root Docker image, shut down gracefully on SIGTERM, expose liveness and readiness checks, and deploy with zero downtime.",
  objectives: [
    "Choose between systemd, PM2 and containers/orchestrators for supervising a Node process",
    "Write a multi-stage Dockerfile that produces a small, non-root image where Node receives signals",
    "Implement graceful shutdown that drains in-flight requests with a hard deadline",
    "Design liveness, readiness and startup checks that help rather than cause outages",
    "Assemble a production checklist: config, logging, memory limits, rolling deploys",
  ],
  keyConcepts: ["Process supervisor", "systemd", "PM2", "Container image", "Multi-stage build", "PID 1 and signals", "SIGTERM", "Graceful shutdown", "Draining", "Liveness probe", "Readiness probe", "Startup probe", "Rolling deployment", "Immutable artefacts"],

  what: `**Production deployment** is everything between "it runs on my laptop" and "it runs reliably for users": packaging the code into an immutable artefact, starting it with the right configuration, keeping it running, routing traffic to it only when it is ready, and replacing it without dropping requests.

| Concern | Typical tool |
|---|---|
| Packaging | Container image (Docker/OCI), or a tarball + \`npm ci\` |
| Supervision (start, restart on crash, logs) | Kubernetes / ECS / Cloud Run, or systemd / PM2 on a VM |
| Multi-core | More replicas, or \`node:cluster\`/PM2 cluster mode on a VM (see the *Clustering* lesson) |
| Configuration and secrets | Environment variables injected at runtime (see *Environment Variables and Configuration*) |
| Traffic management | Load balancer + readiness checks |
| Shutdown | SIGTERM handler that drains connections |
| Observability | stdout JSON logs, metrics, traces (see *Production Logging*) |

A Node process is a long-running server with a single event loop; it is the supervisor's job to restart it and the load balancer's job to route around it, but only your code can shut down cleanly and report whether it is healthy.`,

  why: `Most production incidents in Node services are not code bugs but operational gaps: a deploy that drops thousands of in-flight requests because the process exits immediately on SIGTERM; a container that takes 10 seconds to stop because Node runs as PID 1 behind \`npm start\` and never sees the signal; a liveness probe that checks the database, so a 30-second database blip makes Kubernetes restart every pod at once; a 1.2 GB image with dev dependencies and compilers that is slow to pull and full of CVEs; or a service running as root, so one RCE owns the container. Each is fixed by a few lines of code or configuration, and together they decide whether deploys are boring or terrifying.`,

  how: `A typical container deployment of a new version:

1. CI runs tests, then builds an image from a **multi-stage Dockerfile** (\`npm ci\`, build, prune dev deps) and pushes it with an immutable tag (the Git SHA).
2. The orchestrator starts new containers with environment variables and secrets injected. Node starts, validates config (fail fast), connects to dependencies and starts listening.
3. A **startup/readiness probe** (\`GET /readyz\`) returns 200 once the app can serve; only then does the load balancer send traffic.
4. For each old container the orchestrator removes it from the load balancer and sends **SIGTERM**.
5. The old process flips readiness to 503, waits briefly for the load balancer to notice, stops accepting connections (\`server.close()\`), lets in-flight requests finish, closes database pools and exits with code 0.
6. If it has not exited within the grace period (\`terminationGracePeriodSeconds\`, default 30 s in Kubernetes; 10 s for \`docker stop\`), it receives **SIGKILL**, so your own drain deadline must be shorter.
7. Throughout, a **liveness probe** (\`GET /livez\`) restarts containers whose event loop is stuck.`,

  subtopics: [
    {
      title: "Process managers vs containers",
      body: `| | systemd | PM2 | Containers + orchestrator |
|---|---|---|---|
| Restart on crash | \`Restart=on-failure\` | built in | built in (restart policy, CrashLoopBackOff) |
| Multi-core | one unit per instance, or node:cluster | cluster mode (\`-i max\`) | more replicas |
| Zero-downtime reload | with a load balancer and several instances | \`pm2 reload\` (cluster mode) | rolling update |
| Stop signal | SIGTERM, then SIGKILL after \`TimeoutStopSec\` | **SIGINT**, then SIGKILL after \`kill_timeout\` (1.6 s by default) | SIGTERM, then SIGKILL after the grace period |
| Logs | journald | PM2 log files (needs rotation) | stdout collected by the platform |
| Best for | A few VMs, simple setups | VMs without containers | Most new deployments |

Do not stack supervisors: PM2 inside a Kubernetes pod adds a second restart policy, hides crashes from the orchestrator and makes resource limits harder to reason about. In containers, run **one Node process per container** and let the platform supervise it. Handle **both SIGTERM and SIGINT**, since different supervisors (and Ctrl+C locally) use different signals.`,
      code: {
        language: "text",
        code: `# /etc/systemd/system/orders-api.service
[Unit]
Description=Orders API
After=network-online.target

[Service]
User=orders
WorkingDirectory=/srv/orders-api
EnvironmentFile=/etc/orders-api/env
ExecStart=/usr/bin/node --enable-source-maps dist/server.js
Restart=on-failure
RestartSec=2
KillSignal=SIGTERM
TimeoutStopSec=30

[Install]
WantedBy=multi-user.target`,
      },
    },
    {
      title: "Docker basics for Node",
      body: `Key rules for a production image:

- **Multi-stage build**: install and compile in a builder stage; copy only \`node_modules\` (production deps) and built output into the final stage, so compilers, dev dependencies and sources stay out.
- **Pin the base image** to the major version you test with (\`node:24-slim\`, or a digest). \`slim\` (Debian) avoids musl surprises with native modules; \`alpine\` is smaller but uses musl.
- **Layer caching**: copy \`package.json\` and \`package-lock.json\` first and run \`npm ci\` before copying sources, so code changes do not reinstall dependencies.
- **\`.dockerignore\`**: exclude \`node_modules\`, \`.git\`, \`.env*\`, tests and local artefacts.
- **Run as non-root**: the official images include a \`node\` user; \`USER node\`.
- **Exec form \`CMD ["node", "dist/server.js"]\`**: Node becomes the container's main process and receives SIGTERM directly. Shell form (\`CMD node server.js\`) wraps it in \`/bin/sh -c\`, and \`npm start\` adds another process; both can swallow or delay signals.
- **PID 1**: the kernel does not apply default signal actions to PID 1, so a Node process without a SIGTERM handler ignores \`docker stop\` until it is killed 10 s later. Install handlers (you need them for graceful shutdown anyway) and, if the app spawns children, use \`docker run --init\` or \`tini\` to reap zombies.
- Configuration and secrets come from the environment at runtime, never \`ENV SECRET=...\` or \`COPY .env\`.`,
    },
    {
      title: "Graceful shutdown",
      body: `On SIGTERM a well-behaved server:

1. **Stops being ready**: \`/readyz\` returns 503 so load balancers stop routing new requests. In Kubernetes, endpoint removal and SIGTERM happen concurrently, so wait a few seconds (or use a \`preStop\` sleep) before closing the listener, otherwise new requests arrive at a closed port.
2. **Stops accepting connections**: \`server.close(cb)\`. The callback runs once all connections have ended. Since Node 19, \`close()\` also closes idle keep-alive connections; \`server.closeIdleConnections()\` and \`server.closeAllConnections()\` (Node 18.2+) give finer control.
3. **Drains** in-flight requests, background jobs and queue consumers (stop pulling new messages, finish or requeue the current ones).
4. **Closes resources**: database pools, Redis clients, message brokers, flushes logs and telemetry.
5. **Exits** with \`process.exitCode = 0\` (or lets the event loop empty). A **hard deadline** shorter than the platform's grace period calls \`server.closeAllConnections()\` and exits with code 1 so the shutdown never hangs.

Long-lived connections (WebSockets, SSE) need an explicit close message so clients reconnect to another instance. Make the handler idempotent: a second signal during shutdown should not start a second shutdown.`,
    },
    {
      title: "Health checks: liveness, readiness, startup",
      body: `| Probe | Question | On failure | Should check |
|---|---|---|---|
| **Liveness** (\`/livez\`) | Is the process stuck beyond repair? | Container is **restarted** | Only the process itself: the handler runs (event loop responsive). Not the database. |
| **Readiness** (\`/readyz\`) | Can it serve traffic right now? | Removed from the load balancer, **not** restarted | Startup complete, not shutting down, critical dependencies reachable (with short timeouts) |
| **Startup** | Has it finished booting? | Liveness/readiness wait until it passes | Slow migrations, cache warm-up |

A liveness check that pings the database turns a short database outage into a restart storm across every replica, making recovery slower. Keep health endpoints cheap, unauthenticated but not publicly exposed (or exposing no details), excluded from request logging, and give each dependency check a timeout well under the probe's timeout. Event-loop delay (from \`perf_hooks.monitorEventLoopDelay\`, see the *Performance* lesson) is a good signal to *report*; be careful about failing liveness on it, as an overloaded process restarted under load can cascade.`,
    },
    {
      title: "Production checklist",
      body: `- **Config**: validate env at start-up and exit non-zero on errors; \`NODE_ENV=production\` (Express and many libraries use it for caching and less verbose errors).
- **Memory**: set the container memory limit and size the V8 heap below it with \`--max-old-space-size\` (or \`NODE_OPTIONS\`), leaving room for buffers and native memory (see *Memory Management*).
- **CPU**: one process per container; scale replicas horizontally; size \`UV_THREADPOOL_SIZE\` only if profiling shows fs/crypto/dns queueing.
- **Errors**: let \`uncaughtException\` and unhandled rejections (which crash the process by default since Node 15) log and exit; the supervisor restarts it (see *Middleware and Error Handling*).
- **Logs**: JSON to stdout; **source maps** for compiled TypeScript with \`--enable-source-maps\`.
- **Networking**: TLS terminated at the load balancer or ingress; \`trust proxy\` set correctly; \`server.keepAliveTimeout\` longer than the load balancer's idle timeout (see *The HTTP Module*).
- **Releases**: immutable image tags, database migrations that are backward compatible with the previous version (expand → deploy → contract), rolling updates with \`maxUnavailable: 0\`, and a fast rollback path.
- **Supply chain**: \`npm ci\` from a lockfile, \`npm audit\`/Dependabot, and image scanning in CI.`,
    },
  ],

  syntax: {
    body: "A production Dockerfile for a TypeScript service (compiled with `tsc` to `dist/`), plus its `.dockerignore`:",
    code: {
      language: "dockerfile",
      filename: "Dockerfile",
      code: `# syntax=docker/dockerfile:1
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci                              # all deps, needed to compile
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
# exec form: node is the main process and receives SIGTERM
CMD ["node", "--enable-source-maps", "dist/server.js"]

# .dockerignore
# node_modules
# dist
# .git
# .env*
# coverage`,
    },
  },

  examples: [
    {
      id: "graceful-drain-model",
      title: "Draining in-flight requests with a hard deadline (modelled)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createServer() {
  let accepting = true;
  const inflight = new Map(); // id -> { timer, done }

  return {
    handle(id, ms) {
      if (!accepting) return console.log(\`req \${id}: 503 shutting down\`);
      const done = new Promise((resolve) => {
        const timer = setTimeout(() => {
          inflight.delete(id);
          console.log(\`req \${id}: 200 after \${ms}ms\`);
          resolve();
        }, ms);
        inflight.set(id, { timer, resolve });
      });
      inflight.get(id).done = done;
    },
    async shutdown(deadlineMs) {
      accepting = false;                              // like server.close() + readiness 503
      console.log(\`draining \${inflight.size} request(s)\`);
      let deadline;
      const drained = Promise.all([...inflight.values()].map((r) => r.done)).then(() => "drained");
      const timedOut = new Promise((r) => { deadline = setTimeout(() => r("deadline"), deadlineMs); });
      const outcome = await Promise.race([drained, timedOut]);
      clearTimeout(deadline);
      for (const [id, r] of inflight) {               // like server.closeAllConnections()
        clearTimeout(r.timer);
        console.log(\`req \${id}: connection destroyed\`);
      }
      inflight.clear();
      return outcome === "drained" ? 0 : 1;           // exit code
    },
  };
}

const a = createServer();
a.handle(1, 30);
a.handle(2, 80);
const exiting = a.shutdown(200);
a.handle(3, 10);
console.log("exit code", await exiting);

const b = createServer();
b.handle(4, 500);
console.log("exit code", await b.shutdown(100));`,
      expectedOutput: `draining 2 request(s)
req 3: 503 shutting down
req 1: 200 after 30ms
req 2: 200 after 80ms
exit code 0
draining 1 request(s)
req 4: connection destroyed
exit code 1`,
      explanation: "Server `a` finishes both in-flight requests within the deadline and exits cleanly; the request arriving after shutdown began is refused (in reality the load balancer has already stopped sending traffic thanks to the readiness check). Server `b` has a request slower than the deadline, so it force-closes the connection and exits with 1 before the platform's SIGKILL would. The real implementation uses `server.close()` and `server.closeAllConnections()`.",
    },
    {
      id: "readiness-with-timeouts",
      title: "A readiness check with per-dependency timeouts",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(\`timeout after \${ms}ms\`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function readiness(checks, timeoutMs) {
  const entries = await Promise.all(
    Object.entries(checks).map(async ([name, check]) => {
      try {
        await withTimeout(check(), timeoutMs);
        return [name, "ok"];
      } catch (err) {
        return [name, err.message];
      }
    }),
  );
  const healthy = entries.every(([, result]) => result === "ok");
  return { status: healthy ? 200 : 503, checks: Object.fromEntries(entries) };
}

console.log(await readiness({ db: () => sleep(5), redis: () => sleep(10) }, 50));
console.log(await readiness({ db: () => sleep(5), redis: () => sleep(300) }, 50));
console.log(await readiness({ db: () => Promise.reject(new Error("ECONNREFUSED")) }, 50));`,
      expectedOutput: `{ status: 200, checks: { db: 'ok', redis: 'ok' } }
{ status: 503, checks: { db: 'ok', redis: 'timeout after 50ms' } }
{ status: 503, checks: { db: 'ECONNREFUSED' } }`,
      explanation: "Checks run in parallel, so the endpoint answers within roughly one timeout even when a dependency hangs, comfortably inside the probe's own timeout. A hanging dependency becomes a 503 (remove from load balancing) instead of a probe timeout. In the real route the checks would be `pool.query(\"SELECT 1\")` and `redis.ping()`, and this logic belongs on `/readyz` only, never on `/livez`.",
    },
    {
      id: "graceful-shutdown-node",
      title: "Graceful shutdown and health endpoints in a real server (Node only)",
      level: "real-world",
      language: "javascript",
      filename: "src/server.js",
      code: `import { setTimeout as sleep } from "node:timers/promises";
import { app } from "./app.js";
import { config } from "./config.js";
import { pool, redis, logger } from "./deps.js";

let shuttingDown = false;
app.get("/livez", (req, res) => res.send("ok"));
app.get("/readyz", async (req, res) => {
  if (shuttingDown) return res.status(503).send("shutting down");
  const result = await readiness({ db: () => pool.query("SELECT 1"), redis: () => redis.ping() }, 1000);
  res.status(result.status).json(result);
});

const server = app.listen(config.port, () => logger.info({ port: config.port }, "listening"));
server.keepAliveTimeout = 65_000;          // longer than the load balancer's idle timeout

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "shutdown started");

  const hardDeadline = setTimeout(() => {
    logger.error("shutdown deadline reached, forcing exit");
    server.closeAllConnections();
    process.exit(1);
  }, 25_000);                               // below Kubernetes' 30 s grace period
  hardDeadline.unref();

  await sleep(5_000);                       // let the load balancer observe /readyz = 503
  await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  await Promise.allSettled([pool.end(), redis.quit()]);
  logger.info("shutdown complete");
  process.exitCode = 0;                     // event loop is now empty, the process exits
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));   // Ctrl+C and PM2`,
      explanation: "Expected behaviour on `docker stop` or a rolling update: logs `shutdown started`, `/readyz` returns 503 for about 5 seconds while traffic moves away, then the listener closes, in-flight requests complete, pools close and `shutdown complete` is logged before the process exits with code 0, well inside the grace period. If something hangs (a stuck request, an unclosed socket), the unref'd deadline timer forces an exit with code 1 at 25 s.",
    },
    {
      id: "k8s-probes",
      title: "Kubernetes probes and rollout settings for a Node service",
      level: "advanced",
      language: "yaml",
      filename: "deployment.yaml",
      code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders-api
spec:
  replicas: 3
  strategy:
    rollingUpdate: { maxUnavailable: 0, maxSurge: 1 }
  selector: { matchLabels: { app: orders-api } }
  template:
    metadata: { labels: { app: orders-api } }
    spec:
      terminationGracePeriodSeconds: 30
      containers:
        - name: api
          image: registry.example.com/orders-api:3f9c2ab   # immutable Git SHA tag
          ports: [{ containerPort: 3000 }]
          env:
            - { name: NODE_OPTIONS, value: "--max-old-space-size=384" }
          envFrom: [{ secretRef: { name: orders-api-secrets } }]
          resources:
            requests: { cpu: 250m, memory: 512Mi }
            limits: { memory: 512Mi }
          startupProbe:   { httpGet: { path: /livez, port: 3000 }, periodSeconds: 2, failureThreshold: 30 }
          livenessProbe:  { httpGet: { path: /livez, port: 3000 }, periodSeconds: 10, timeoutSeconds: 2, failureThreshold: 3 }
          readinessProbe: { httpGet: { path: /readyz, port: 3000 }, periodSeconds: 5, timeoutSeconds: 2 }`,
      explanation: "`maxUnavailable: 0` means a new pod must pass readiness before an old one is terminated. The heap is capped at 384 MB inside a 512 Mi limit so V8 collects garbage before the kernel OOM-kills the container. Liveness only checks the process, readiness checks dependencies, and the app's 25 s shutdown deadline fits inside the 30 s grace period. Multi-core scaling comes from replicas, not from clustering inside the pod (see the *Clustering* lesson).",
    },
  ],

  internals: `### Signals, PID 1 and containers
\`docker stop\` and Kubernetes send SIGTERM to the container's main process (PID 1 in its PID namespace) and SIGKILL after the grace period. Linux does not apply the default "terminate" action to PID 1 for signals it has no handler for, so a Node process without a SIGTERM handler simply ignores it and is killed abruptly 10 or 30 seconds later, dropping every in-flight request. With shell-form \`CMD\` or \`npm start\`, PID 1 is \`sh\` or \`npm\`, and whether the signal reaches Node depends on that wrapper. PID 1 is also responsible for reaping orphaned child processes; \`--init\` injects tini to do both jobs.

### What server.close() actually does
\`server.close()\` stops the listening socket immediately, so new TCP connections are refused by the kernel, but existing connections stay open. HTTP keep-alive connections can sit idle for \`keepAliveTimeout\`, which used to make \`close()\` wait for seconds; since Node 19 \`close()\` also closes idle connections. The callback fires only when every connection has ended, which is why a hard deadline with \`closeAllConnections()\` is needed for stuck clients.

### Why readiness flips before close
Load balancers learn about pod termination asynchronously (Kubernetes updates EndpointSlices while kubelet sends SIGTERM in parallel). If the process closes its listener instantly, requests routed during that propagation window hit a closed port and fail with connection errors. Failing readiness first and sleeping a few seconds (or a \`preStop\` hook) bridges that gap.`,

  mistakes: [
    {
      title: "Starting Node through npm or a shell in the container",
      explanation: "`CMD npm start` or shell-form `CMD node server.js` puts another process in front of Node, so SIGTERM may never reach your handler and every deploy ends in SIGKILL.",
      wrong: { language: "dockerfile", code: `CMD npm start` },
      right: { language: "dockerfile", code: `CMD ["node", "dist/server.js"]` },
    },
    {
      title: "Exiting immediately on SIGTERM",
      explanation: "`process.exit()` in the signal handler drops every in-flight request and skips closing pools. Drain first, with a deadline.",
      wrong: { language: "javascript", code: `process.on("SIGTERM", () => process.exit(0));` },
      right: { language: "javascript", code: `process.on("SIGTERM", () => shutdown("SIGTERM")); // readiness 503 → close → drain → cleanup` },
    },
    {
      title: "Checking dependencies in the liveness probe",
      explanation: "If the database is slow for a minute, every replica fails liveness and is restarted at once, adding cold starts and connection storms to the original problem. Dependency checks belong in readiness.",
      wrong: { language: "javascript", code: `app.get("/livez", async (req, res) => { await pool.query("SELECT 1"); res.send("ok"); });` },
      right: { language: "javascript", code: `app.get("/livez", (req, res) => res.send("ok")); // dependencies go in /readyz` },
    },
    {
      title: "Running the container as root with dev dependencies",
      explanation: "A single-stage `FROM node:24` + `npm install` image is huge, contains compilers and test tools, and runs as root. Use a multi-stage build, production dependencies only and `USER node`.",
    },
    {
      title: "PM2 inside Kubernetes",
      explanation: "Two supervisors fight: PM2 restarts crashes the orchestrator never sees, cluster mode multiplies memory inside a fixed limit, and PM2's own signal handling changes shutdown timing. Run `node` directly and scale with replicas.",
    },
  ],

  bestPractices: [
    "Build immutable images in CI with multi-stage Dockerfiles, `npm ci`, production-only dependencies, a pinned base image and `USER node`.",
    "Use exec-form `CMD [\"node\", ...]` and handle both SIGTERM and SIGINT.",
    "Shut down in order: fail readiness → short delay → `server.close()` → drain work → close pools → exit, with a hard deadline below the platform grace period.",
    "Keep liveness trivial; put dependency checks with short timeouts in readiness; add a startup probe for slow boots.",
    "One Node process per container; scale with replicas, and size `--max-old-space-size` below the memory limit.",
    "Validate configuration at start-up, log JSON to stdout, and enable source maps for compiled code.",
    "Roll out with `maxUnavailable: 0` and backward-compatible migrations, and keep rollback a single command.",
  ],

  interview: [
    {
      question: "Walk through what should happen when a Node pod receives SIGTERM.",
      answer: "Mark the instance not ready (readiness returns 503) and wait a few seconds for endpoints/load balancers to stop routing; call `server.close()` so no new connections are accepted while in-flight requests finish; stop consumers and background jobs; close database and Redis clients; flush logs; exit 0. A hard deadline shorter than `terminationGracePeriodSeconds` force-closes remaining connections and exits non-zero so the shutdown never ends in SIGKILL mid-request.",
      level: "advanced",
    },
    {
      question: "What is the difference between liveness and readiness probes?",
      answer: "Liveness asks whether the process is irrecoverably stuck; failing it restarts the container, so it should check only the process itself. Readiness asks whether the instance should receive traffic right now; failing it removes the pod from load balancing without restarting it, so it can check dependencies, warm-up state and shutdown state.",
      level: "intermediate",
    },
    {
      question: "Why might `docker stop` take 10 seconds for a Node container?",
      answer: "SIGTERM is not handled: either Node is PID 1 without a SIGTERM handler (the kernel ignores unhandled signals for PID 1), or a wrapper (`sh -c`, `npm start`) is PID 1 and does not forward the signal. Docker waits its 10 s default and sends SIGKILL. Fix with exec-form CMD, a signal handler that shuts down gracefully, and `--init` when children are spawned.",
      level: "intermediate",
    },
    {
      question: "When would you still use PM2 or systemd instead of containers?",
      answer: "On plain VMs or bare metal without an orchestrator: systemd is already present and handles restarts, logs and resource limits; PM2 adds cluster mode, zero-downtime `reload` and monitoring for teams that deploy Node directly. In Kubernetes or other container platforms, the orchestrator replaces them.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "health-status",
      title: "Turn dependency results into a health response",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`healthResponse(results, shuttingDown)\` for a readiness endpoint. \`results\` is an array of \`{ name, ok, critical }\`.

Return \`{ status, body }\` where:
- If \`shuttingDown\` is true: \`status: 503\`, \`body: { status: "shutting-down", failing: [] }\`.
- Else if any **critical** check failed: \`503\` and \`"unavailable"\`.
- Else if only non-critical checks failed: \`200\` and \`"degraded"\`.
- Else \`200\` and \`"ok"\`.

\`failing\` lists the names of all failed checks in input order (empty when shutting down).`,
      requirements: ["Shutdown overrides everything", "Critical failures return 503", "Non-critical failures keep the instance in rotation as degraded", "List failing check names in order"],
      input: `healthResponse([{ name: "db", ok: true, critical: true }, { name: "cache", ok: false, critical: false }], false)`,
      expectedOutput: `{ status: 200, body: { status: "degraded", failing: ["cache"] } }`,
      starter: `function healthResponse(results, shuttingDown) {
  return { status: 200, body: { status: "ok", failing: [] } };
}
`,
      hints: [
        "Handle `shuttingDown` first and return early.",
        "Compute `failed = results.filter((r) => !r.ok)`, then check `failed.some((r) => r.critical)`.",
      ],
      tests: [
        { description: "all healthy", call: `healthResponse([{ name: "db", ok: true, critical: true }], false)`, expected: { status: 200, body: { status: "ok", failing: [] } } },
        { description: "non-critical failure is degraded", call: `healthResponse([{ name: "db", ok: true, critical: true }, { name: "cache", ok: false, critical: false }], false)`, expected: { status: 200, body: { status: "degraded", failing: ["cache"] } } },
        { description: "critical failure is unavailable", call: `healthResponse([{ name: "db", ok: false, critical: true }, { name: "cache", ok: false, critical: false }], false)`, expected: { status: 503, body: { status: "unavailable", failing: ["db", "cache"] } } },
        { description: "shutting down wins", call: `healthResponse([{ name: "db", ok: true, critical: true }], true)`, expected: { status: 503, body: { status: "shutting-down", failing: [] } } },
        { description: "no checks configured", call: `healthResponse([], false)`, expected: { status: 200, body: { status: "ok", failing: [] } }, hidden: true },
      ],
      solution: `function healthResponse(results, shuttingDown) {
  if (shuttingDown) return { status: 503, body: { status: "shutting-down", failing: [] } };
  const failed = results.filter((r) => !r.ok);
  const failing = failed.map((r) => r.name);
  if (failed.some((r) => r.critical)) return { status: 503, body: { status: "unavailable", failing } };
  if (failed.length > 0) return { status: 200, body: { status: "degraded", failing } };
  return { status: 200, body: { status: "ok", failing } };
}`,
      explanation: "Only failures that make the instance unable to serve (a critical dependency) should remove it from rotation. A missing cache usually means slower responses, not failure, so the instance stays ready while reporting `degraded` for dashboards and alerts. Shutdown takes precedence so the load balancer drains the instance.",
    },
    {
      kind: "code",
      id: "with-timeout",
      title: "Bound a dependency check with a timeout",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `withTimeout(promise, ms)` that resolves or rejects like `promise` if it settles within `ms` milliseconds, and otherwise rejects with an `Error` whose message is `timeout after <ms>ms` (for example `timeout after 20ms`). Clear the timer when the promise settles first so it does not keep the process alive.",
      requirements: ["Resolve with the original value when fast enough", "Propagate the original rejection", "Reject with `timeout after <ms>ms` when too slow", "Always clear the timer"],
      starter: `function withTimeout(promise, ms) {
  return promise;
}
`,
      hints: [
        "Create a second promise that rejects inside a `setTimeout`, and race it against the original with `Promise.race`.",
        "Keep the timer id in a variable and call `clearTimeout` in `.finally()` on the raced promise.",
      ],
      tests: [
        { description: "fast promise resolves", call: `withTimeout(new Promise((r) => setTimeout(() => r("ok"), 10)), 100)`, expected: "ok" },
        { description: "slow promise times out", call: `withTimeout(new Promise((r) => setTimeout(() => r("late"), 150)), 20).catch((e) => e.message)`, expected: "timeout after 20ms" },
        { description: "original rejection propagates", call: `withTimeout(Promise.reject(new Error("ECONNREFUSED")), 50).catch((e) => e.message)`, expected: "ECONNREFUSED" },
        { description: "already resolved value", call: `withTimeout(Promise.resolve(42), 10)`, expected: 42, hidden: true },
      ],
      solution: `function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(\`timeout after \${ms}ms\`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}`,
      explanation: "`Promise.race` settles with whichever promise settles first. Clearing the timer in `finally` matters in Node: a pending timer keeps the event loop alive and would delay graceful shutdown. Note the slow operation itself keeps running; real code should also cancel it (for example by passing an `AbortSignal` such as `AbortSignal.timeout(ms)` to `fetch` or the database driver).",
    },
    {
      kind: "self-check",
      id: "deployable-service",
      title: "Make a service deployable",
      difficulty: "hard",
      language: "dockerfile",
      prompt: "Take an Express service written in TypeScript (`src/server.ts`, built with `npm run build` to `dist/`) that currently ships with `FROM node:24`, `COPY . .`, `RUN npm install` and `CMD npm start`, and has no signal handling. Write a production Dockerfile and `.dockerignore`, and describe (or write) the shutdown and health-check code.",
      requirements: [
        "Small, non-root image without dev dependencies or secrets",
        "Node receives signals directly",
        "Graceful shutdown with a deadline",
        "Separate liveness and readiness endpoints",
      ],
      hints: [
        "Two stages: one with all dependencies to build, then `npm prune --omit=dev`; copy only package.json, node_modules and dist into a slim final stage.",
        "Shutdown order: readiness 503 → wait → server.close → close pools → exit; deadline timer with `unref()` and `closeAllConnections()`.",
      ],
      checklist: [
        "Multi-stage build on a pinned `node:24-slim` (or alpine) base; lockfile copied before sources and installed with `npm ci`",
        "Final image contains only production dependencies and `dist/`, runs as `USER node`, and `.dockerignore` excludes `node_modules`, `.git` and `.env*`",
        "`CMD` uses exec form and starts `node` directly (no `npm start` or shell form)",
        "SIGTERM and SIGINT both trigger an idempotent shutdown that fails readiness, waits, closes the server, closes pools and exits 0",
        "A hard deadline below the platform grace period force-closes connections and exits 1",
        "`/livez` checks only the process; `/readyz` checks dependencies with timeouts and returns 503 during shutdown",
      ],
      solution: `# Dockerfile
# syntax=docker/dockerfile:1
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "--enable-source-maps", "dist/server.js"]

# .dockerignore
node_modules
dist
.git
.env*
coverage
test

# src/server.ts (shutdown and health, abbreviated)
# let shuttingDown = false;
# app.get("/livez", (_req, res) => res.send("ok"));
# app.get("/readyz", async (_req, res) => {
#   if (shuttingDown) return res.status(503).send("shutting down");
#   const r = await readiness({ db: () => pool.query("SELECT 1") }, 1000);
#   res.status(r.status).json(r);
# });
# const server = app.listen(config.port);
# async function shutdown(signal: string) {
#   if (shuttingDown) return;
#   shuttingDown = true;
#   setTimeout(() => { server.closeAllConnections(); process.exit(1); }, 25_000).unref();
#   await sleep(5_000);
#   await new Promise<void>((res, rej) => server.close((e) => (e ? rej(e) : res())));
#   await pool.end();
#   process.exitCode = 0;
# }
# process.on("SIGTERM", () => shutdown("SIGTERM"));
# process.on("SIGINT", () => shutdown("SIGINT"));`,
      explanation: "The original image shipped sources, dev dependencies and possibly `.env` (no `.dockerignore`), ran as root, and started through npm so SIGTERM never reached Node. The new image is smaller, has a smaller attack surface, and the process both receives and handles signals, so rolling deploys drain traffic instead of dropping it.",
    },
  ],

  quiz: [
    {
      id: "q-pd-exec-form",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Every deploy of a containerised API logs dozens of `ECONNRESET` errors from clients and the old container always takes exactly 10 seconds to stop. The Dockerfile ends with `CMD npm start`. What is the most likely cause?",
      options: [
        "The image is too large",
        "SIGTERM never reaches a handler in Node, so Docker sends SIGKILL after its 10 s timeout and in-flight requests are cut",
        "keepAliveTimeout is too long",
        "npm start sets NODE_ENV=development",
      ],
      answer: 1,
      explanation: "Use exec-form `CMD [\"node\", \"server.js\"]` and handle SIGTERM with a graceful shutdown; the 10 s stop time is Docker's default grace period before SIGKILL.",
    },
    {
      id: "q-pd-liveness",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A liveness probe should verify that the database is reachable so broken pods are restarted.",
      answer: false,
      explanation: "A database outage would then restart every replica at once. Dependency checks belong in readiness; liveness checks only that the process itself responds.",
    },
    {
      id: "q-pd-order",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which shutdown order minimises failed requests during a Kubernetes rolling update?",
      options: [
        "process.exit(0) immediately",
        "Close DB pool → server.close() → readiness 503",
        "Readiness 503 → short delay → server.close() and drain → close DB pool → exit",
        "server.closeAllConnections() → readiness 503 → exit",
      ],
      answer: 2,
      explanation: "Stop new traffic first, finish existing work while dependencies are still available, then release resources and exit.",
    },
    {
      id: "q-pd-pm2-signal",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which signal does PM2 send by default when stopping or reloading a process (so your app should handle it in addition to SIGTERM)?",
      accepted: ["SIGINT", "sigint"],
      explanation: "PM2 sends SIGINT and then SIGKILL after `kill_timeout`. Handling both SIGINT and SIGTERM makes the app work under PM2, Docker, Kubernetes and Ctrl+C.",
    },
    {
      id: "q-pd-memory",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A pod with a 512 Mi memory limit is repeatedly OOMKilled under load, but heap snapshots show no leak. What should you check first?",
      options: [
        "That `--max-old-space-size` leaves headroom below the container limit for buffers and native memory",
        "That the liveness probe period is long enough",
        "That the image uses alpine",
        "That the cluster module is enabled",
      ],
      answer: 0,
      explanation: "If V8 believes it may grow the heap close to or beyond the limit, garbage collection runs too late and the kernel kills the container. Cap the heap below the limit (see *Memory Management*).",
    },
  ],

  recap: [
    "Let one supervisor own the process: an orchestrator for containers, or systemd/PM2 on VMs; never stack them.",
    "Production images are multi-stage, slim, non-root and start Node with exec-form CMD so it receives signals.",
    "Graceful shutdown: readiness 503 → delay → server.close() → drain → close resources → exit, with a hard deadline.",
    "Liveness checks the process only; readiness checks dependencies and shutdown state; startup protects slow boots.",
    "Scale with replicas, cap the heap below the memory limit, and roll out with zero unavailable instances.",
  ],

  flashcards: [
    { id: "fc-pd-cmd", kind: "syntax", front: "Dockerfile CMD so Node receives SIGTERM?", back: "Exec form: `CMD [\"node\", \"dist/server.js\"]` (not shell form or `npm start`)." },
    { id: "fc-pd-probes", kind: "concept", front: "Liveness vs readiness?", back: "Liveness failing → container restarted (check the process only). Readiness failing → removed from load balancing (check dependencies, shutdown state)." },
    { id: "fc-pd-shutdown", kind: "interview", front: "Graceful shutdown steps?", back: "Fail readiness, wait briefly, server.close(), drain in-flight work, close pools, exit 0; hard deadline → closeAllConnections() and exit 1." },
    { id: "fc-pd-pid1", kind: "definition", front: "Why is PID 1 special for signals?", back: "The kernel does not apply default actions to PID 1, so without a handler SIGTERM is ignored; PID 1 must also reap zombies (`--init`/tini)." },
    { id: "fc-pd-pm2", kind: "mistake", front: "Why not run PM2 inside Kubernetes?", back: "Two supervisors: hidden restarts, memory multiplied by cluster mode inside a fixed limit, and altered shutdown signalling. Run node directly; scale with replicas." },
  ],

  references: [
    { label: "Node.js API: server.close()", url: "https://nodejs.org/api/net.html#serverclosecallback" },
    { label: "Node.js API: http server.closeAllConnections()", url: "https://nodejs.org/api/http.html#servercloseallconnections" },
    { label: "Node.js API: Signal events", url: "https://nodejs.org/api/process.html#signal-events" },
    { label: "Docker: Dockerfile reference (CMD)", url: "https://docs.docker.com/reference/dockerfile/#cmd" },
    { label: "Docker: Multi-stage builds", url: "https://docs.docker.com/build/building/multi-stage/" },
    { label: "Kubernetes: Configure liveness, readiness and startup probes", url: "https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/" },
    { label: "Kubernetes: Pod termination", url: "https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-termination" },
    { label: "PM2: Graceful start and shutdown", url: "https://pm2.keymetrics.io/docs/usage/signals-clean-restart/" },
  ],
};

export default productionDeployment;
