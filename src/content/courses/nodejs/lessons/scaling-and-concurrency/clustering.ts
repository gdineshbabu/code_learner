import type { Lesson } from "@/types/content";

const clustering: Lesson = {
  slug: "clustering",
  title: "Clustering: Using Every CPU Core for HTTP Servers",
  level: "advanced",
  minutes: 40,
  summary: "Scale a Node HTTP server across cores with node:cluster: primary and workers sharing a port, scheduling policies, restarting crashed workers, zero-downtime reloads, shared-state pitfalls, and when to prefer PM2 or container replicas.",
  objectives: [
    "Explain how node:cluster lets several processes accept connections on one port",
    "Size a cluster with os.availableParallelism() and restart crashed workers safely",
    "Perform a zero-downtime rolling restart",
    "Design for stateless workers (shared session stores, sticky sessions for WebSockets)",
    "Choose between cluster, PM2 cluster mode and container replicas behind a load balancer",
  ],
  keyConcepts: ["cluster.isPrimary", "cluster.fork()", "Shared listening socket", "SCHED_RR vs SCHED_NONE", "os.availableParallelism()", "Crash restart with backoff", "Rolling restart", "Stateless workers", "Sticky sessions", "Horizontal scaling"],

  what: `\`node:cluster\` runs **several copies of the same Node program** as separate processes that all serve one TCP port. One process, the **primary**, forks N **workers** (one per core is typical). Each worker is a full Node process (its own PID, V8 heap and event loop) that runs your server code; when a worker calls \`server.listen(3000)\`, the primary arranges for connections on port 3000 to be shared among all workers.

| Term | Meaning |
|---|---|
| \`cluster.isPrimary\` | \`true\` in the process started with \`node app.js\` (formerly \`isMaster\`, deprecated) |
| \`cluster.fork(env?)\` | Start a worker running the same entry script |
| \`cluster.workers\` | Map of live workers by id |
| \`'exit'\` event | A worker died: \`(worker, code, signal)\` |
| \`worker.disconnect()\` | Stop accepting new connections, finish in-flight ones, then exit |
| \`cluster.schedulingPolicy\` | \`SCHED_RR\` (primary distributes round-robin) or \`SCHED_NONE\` (OS decides) |

Clustering is about **throughput of a whole server**: N independent event loops can handle roughly N times the CPU-bound share of the request load. It complements worker threads (offloading individual heavy tasks) and child processes (running other programs).`,

  why: `A single Node process uses one core for JavaScript. On an 8-core VM, a plain \`node server.js\` leaves 7 cores almost idle while requests queue behind one busy event loop. Clustering lets one deployment unit use the whole machine and adds **resilience**: if one worker crashes on a bad request, the others keep serving while the primary starts a replacement.

It also forces good architecture. Because workers do not share memory, any state kept in a JavaScript variable (in-memory sessions, rate-limit counters, caches, WebSocket rooms) is silently per-worker. Teams discover this as "random logouts" or "rate limits are 8x too generous" right after enabling clustering. The same lesson applies to every horizontally scaled system (multiple pods, multiple VMs), so learning it here prepares you for Kubernetes and load balancers in general.`,

  how: `1. You run \`node server.js\`. The process sees \`cluster.isPrimary === true\` and calls \`cluster.fork()\` N times. Each fork is \`child_process.fork()\` of the same script with an environment variable marking it as a worker, plus an IPC channel.
2. Each worker runs the same file, sees \`isPrimary === false\` and calls \`http.createServer(...).listen(3000)\`.
3. Inside a worker, \`listen()\` does not bind the port itself. It sends a message over IPC to the primary, which creates (or reuses) the **one** listening socket.
4. **Distribution**, depending on \`cluster.schedulingPolicy\`:
   - **\`SCHED_RR\`** (default everywhere except Windows): the primary \`accept()\`s each connection and passes the socket handle to the next worker in round-robin order over IPC.
   - **\`SCHED_NONE\`** (default on Windows): the primary sends the listening socket handle to every worker; workers \`accept()\` directly and the OS decides who wins. In practice this often overloads a few workers, which is why round-robin became the default.
   You can override with \`cluster.schedulingPolicy\` before the first fork or with \`NODE_CLUSTER_SCHED_POLICY=rr|none\`.
5. Once a connection belongs to a worker, all of its requests (HTTP keep-alive, a WebSocket) stay with that worker until the connection closes.
6. When a worker exits, the primary receives \`'exit'\`. Nothing restarts it automatically; your primary code decides whether to fork a replacement.`,

  subtopics: [
    {
      title: "Sizing: how many workers?",
      body: `Use \`os.availableParallelism()\` (Node 18.14+), which respects CPU affinity and is the recommended replacement for \`os.cpus().length\`. Start with one worker per available core. Fewer can be better when the machine also runs a database or sidecars, or when each worker uses a lot of memory (8 workers × 500 MB heap = 4 GB). In containers, older Node versions ignored cgroup CPU quotas (a pod limited to 2 CPUs on a 32-core node reported 32); recent libuv versions take quotas into account on Linux, but fractional limits and other platforms still differ, so pass the worker count explicitly (\`WEB_CONCURRENCY=2\`) when it matters.`,
      code: {
        language: "javascript",
        code: `import { availableParallelism } from "node:os";
const workers = Number(process.env.WEB_CONCURRENCY) || availableParallelism();`,
      },
    },
    {
      title: "Restarting crashed workers without crash loops",
      body: `Listen for \`cluster.on("exit")\` and fork a replacement, unless the exit was intentional (\`worker.exitedAfterDisconnect === true\`, set when you called \`disconnect()\`/\`kill()\`) or the primary is shutting down. Add **backoff**: if a bug crashes workers on start-up, an immediate restart loop burns CPU and floods logs. Track recent crash timestamps; delay restarts exponentially and give up (exit the primary with a non-zero code so the orchestrator notices) after too many crashes in a time window.`,
    },
    {
      title: "Zero-downtime rolling restart",
      body: `To deploy new code or rotate memory without dropping requests, replace workers **one at a time**:

1. Fork a new worker and wait for its \`'listening'\` event.
2. Call \`old.disconnect()\`: the old worker stops accepting connections, finishes in-flight requests and exits.
3. Repeat for the next old worker.

Because at least N workers accept connections during the whole process, clients never see refused connections. Trigger it with a signal such as \`SIGUSR2\` sent to the primary. Workers must close keep-alive connections promptly on disconnect (\`server.close()\` plus \`server.closeIdleConnections()\`), and you should set a hard kill timeout for stuck workers.`,
    },
    {
      title: "State is not shared: sessions, caches and WebSockets",
      body: `Each worker has its own memory. Anything that must be consistent across requests belongs in a **shared store**:

- **Sessions**: Redis or the database (or stateless JWTs).
- **Rate limiting**: counters in Redis so the limit applies per user, not per worker.
- **Caches**: per-worker caches are fine for immutable data, but invalidation must be broadcast (Redis pub/sub) or use a shared cache.
- **WebSockets / Socket.IO**: a long-polling fallback sends several HTTP requests that must reach the same worker. Use **sticky sessions** (e.g. \`@socket.io/sticky\`, or an L7 load balancer with affinity) and an adapter (Redis) to broadcast events across workers.
- **Scheduled jobs**: a \`setInterval\` cron in every worker runs N times; run it only in one process or use a job queue with locking.`,
    },
    {
      title: "cluster vs PM2 vs containers",
      body: `| Approach | What it is | When it fits |
|---|---|---|
| \`node:cluster\` in your code | Primary + workers in one deployment unit | VMs or bare metal where you run one service per machine |
| **PM2** cluster mode (\`pm2 start app.js -i max\`) | Uses \`node:cluster\` for you, adds restarts, log handling, \`pm2 reload\` (rolling restart) | Traditional servers without an orchestrator |
| **Containers / Kubernetes replicas** | One single-process Node container per replica, a Service/load balancer spreads traffic | The modern default for cloud deployments |

In Kubernetes, prefer **one Node process per container** and scale with replicas (and the Horizontal Pod Autoscaler). The orchestrator already restarts crashed containers, does rolling updates, health checks and load balancing; a cluster primary inside the container hides crashes from it, complicates memory limits and duplicates that work. Use \`node:cluster\` when you control a machine directly and want to use all of its cores.`,
    },
  ],

  syntax: {
    body: "The minimal clustered HTTP server:",
    code: {
      language: "javascript",
      filename: "server.mjs",
      code: `import cluster from "node:cluster";
import http from "node:http";
import { availableParallelism } from "node:os";

if (cluster.isPrimary) {
  const count = availableParallelism();
  console.log(\`primary \${process.pid} starting \${count} workers\`);
  for (let i = 0; i < count; i++) cluster.fork();

  cluster.on("exit", (worker, code, signal) => {
    console.log(\`worker \${worker.process.pid} died (\${signal ?? code})\`);
    if (!worker.exitedAfterDisconnect) cluster.fork(); // replace crashed workers
  });
} else {
  http.createServer((req, res) => res.end(\`handled by \${process.pid}\\n\`)).listen(3000);
}

// $ node server.mjs          (on a 4-core machine)
// primary 41000 starting 4 workers
// $ curl localhost:3000 ; curl localhost:3000
// handled by 41001
// handled by 41002          (PIDs vary; new connections rotate across workers)`,
    },
  },

  examples: [
    {
      id: "round-robin-dispatch",
      title: "Round-robin distribution, skipping dead workers (modelled)",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// What the primary does under SCHED_RR: hand each new connection to the next live worker.
const workers = [1, 2, 3].map((id) => ({ id, alive: true }));
let next = 0;

function dispatch() {
  for (let i = 0; i < workers.length; i++) {
    const w = workers[(next + i) % workers.length];
    if (w.alive) {
      next = (next + i + 1) % workers.length;
      return w.id;
    }
  }
  throw new Error("no live workers");
}

console.log(Array.from({ length: 6 }, dispatch));
workers[1].alive = false; // worker 2 crashes
console.log(Array.from({ length: 4 }, dispatch));`,
      expectedOutput: `[ 1, 2, 3, 1, 2, 3 ]
[ 1, 3, 1, 3 ]`,
      explanation: "Round-robin spreads **connections** evenly regardless of how fast each worker is, and skipping dead workers keeps traffic flowing while a replacement starts. Note it balances connections, not requests: one keep-alive connection sending 1,000 requests stays on one worker.",
    },
    {
      id: "per-worker-state",
      title: "The per-worker state bug, and the shared-store fix (modelled)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const workers = [1, 2].map((id) => ({ id, sessions: new Map() }));
let i = 0;
const nextWorker = () => workers[i++ % workers.length];

function login(user) {
  const w = nextWorker();
  w.sessions.set("sid-1", user);
  return "worker " + w.id + ": logged in " + user;
}
function me() {
  const w = nextWorker();
  return "worker " + w.id + ": " + (w.sessions.get("sid-1") ?? "401 not logged in");
}

console.log(login("ada"));
console.log(me());          // a different worker has no idea who you are

const redisLike = new Map(); // one shared store for every worker
for (const w of workers) w.sessions = redisLike;
console.log(login("ada"));
console.log(me());`,
      expectedOutput: `worker 1: logged in ada
worker 2: 401 not logged in
worker 1: logged in ada
worker 2: ada`,
      explanation: "In-memory sessions work in development (one process) and break as soon as requests are spread across workers, pods or servers. Moving state into a shared store (Redis, the database) or into the request itself (a signed JWT cookie) makes workers interchangeable, which is the precondition for any horizontal scaling.",
    },
    {
      id: "rolling-restart",
      title: "Advanced: zero-downtime rolling restart on SIGUSR2",
      level: "advanced",
      language: "javascript",
      filename: "primary.mjs",
      code: `import cluster from "node:cluster";
import { once } from "node:events";
import { availableParallelism } from "node:os";

cluster.setupPrimary({ exec: new URL("./worker.mjs", import.meta.url).pathname });
for (let i = 0; i < availableParallelism(); i++) cluster.fork();

let reloading = false;
process.on("SIGUSR2", async () => {
  if (reloading) return;
  reloading = true;
  const old = Object.values(cluster.workers);
  for (const worker of old) {
    const fresh = cluster.fork();
    await once(fresh, "listening");          // new worker is accepting connections
    worker.disconnect();                     // old one stops accepting, drains, exits
    const timer = setTimeout(() => worker.kill("SIGKILL"), 30_000); // hard limit
    await once(worker, "exit");
    clearTimeout(timer);
    console.log(\`replaced \${worker.process.pid} with \${fresh.process.pid}\`);
  }
  reloading = false;
});

// worker.mjs: close keep-alive sockets when the primary disconnects us
// process.on("disconnect", () => { server.close(); server.closeIdleConnections(); });

// $ kill -USR2 <primary pid>
// replaced 52011 with 52101
// replaced 52012 with 52102     (one line per worker; no request fails during the reload)`,
      explanation: "Capacity never drops below N workers: a replacement is listening before the old worker stops accepting. `disconnect()` lets in-flight requests finish and `exitedAfterDisconnect` will be `true`, so the crash-restart handler does not fork an extra worker. The hard `SIGKILL` timeout stops a worker with a hung request from blocking the deployment forever. `pm2 reload` implements the same algorithm.",
    },
    {
      id: "k8s-replicas",
      title: "Real-world: the container alternative, one process per pod",
      level: "real-world",
      language: "yaml",
      filename: "deployment.yaml",
      code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders-api
spec:
  replicas: 4                     # instead of 4 cluster workers
  strategy:
    rollingUpdate: { maxUnavailable: 0, maxSurge: 1 }   # zero-downtime rollout
  selector: { matchLabels: { app: orders-api } }
  template:
    metadata: { labels: { app: orders-api } }
    spec:
      terminationGracePeriodSeconds: 30
      containers:
        - name: api
          image: registry.example.com/orders-api:2.4.1
          command: ["node", "dist/server.js"]          # single process, no cluster
          resources:
            requests: { cpu: "1", memory: "512Mi" }
            limits: { memory: "512Mi" }
          readinessProbe: { httpGet: { path: /ready, port: 3000 } }
          livenessProbe: { httpGet: { path: /health, port: 3000 } }`,
      explanation: "Kubernetes provides everything the cluster primary does (restart on crash via the liveness probe and restart policy, rolling updates, load balancing through the Service) plus scheduling across machines and autoscaling. One process per container keeps memory limits, metrics and crash signals simple. The application must still be stateless, exactly as with `node:cluster`.",
    },
  ],

  visualization: {
    id: "sd-load-balancer",
    caption: "The cluster primary behaves like the load balancer in this diagram: with round-robin, each new connection goes to the next server. Remove a server and watch traffic shift to the survivors; this is exactly what happens when a cluster worker crashes before its replacement is listening.",
  },

  internals: `### How one port is shared

Only the primary owns the listening socket. With **SCHED_RR**, the primary's libuv loop accepts connections and sends each accepted socket to a worker over the IPC channel. Under the hood this passes the file descriptor with \`SCM_RIGHTS\` on a Unix domain socket: the kernel duplicates the descriptor into the worker's table, and the worker wraps it in a \`net.Socket\`. With **SCHED_NONE**, the listening descriptor itself is duplicated into each worker, and every worker's event loop waits on it; the kernel wakes one (or several, the "thundering herd") per connection, and busy workers that happen to be waiting in epoll win more often, giving uneven load.

### What the primary does and does not do

The primary is a normal Node process running *your* primary branch. It does not run request handlers, but if it crashes, all workers lose their IPC channel and exit. Keep the primary tiny: fork, restart, reload, forward signals.

### Costs

Each worker is a full process: separate V8 heap (often 50–150 MB baseline for a real app), separate JIT warm-up, separate connection pools. Eight workers each opening a database pool of 10 means 80 database connections; size pools per worker accordingly. Memory is not shared, although the OS shares read-only code pages of the Node binary.

### Ports and listening in workers

\`server.listen(0)\` in workers gives every worker the *same* random port (the primary allocates one). Handles created with \`exclusive: true\` or \`reusePort\`-style setups bypass the cluster and bind directly. UDP (\`dgram\`) sockets are also shared through the primary unless \`exclusive\` is set.

### Relationship to Linux SO_REUSEPORT

An alternative outside \`node:cluster\` is to start N independent Node processes that each bind the same port with \`SO_REUSEPORT\` (Node 22.12+ exposes \`reusePort: true\` in \`server.listen\` on supported platforms), letting the kernel load-balance by connection hash. This avoids the primary as a middleman, at the cost of managing the processes yourself.`,

  mistakes: [
    {
      title: "Keeping shared state in worker memory",
      explanation: "Sessions, rate-limit counters, WebSocket room membership and caches stored in variables are per worker. Users get logged out at random and limits become N times higher. Store shared state in Redis or a database, or make requests self-contained (signed tokens).",
      wrong: { language: "javascript", code: `const sessions = new Map(); // different Map in every worker
app.post("/login", (req, res) => { sessions.set(id, user); /* ... */ });` },
      right: { language: "javascript", code: `import session from "express-session";
import { RedisStore } from "connect-redis";
app.use(session({ store: new RedisStore({ client: redis }), secret: process.env.SESSION_SECRET, resave: false, saveUninitialized: false }));` },
    },
    {
      title: "Restarting crashed workers in a tight loop",
      explanation: "If workers crash during start-up (bad config, missing env var), an unconditional `cluster.fork()` in the exit handler spins forever. Use exponential backoff and give up after a threshold so the process supervisor or orchestrator surfaces the failure.",
      wrong: { language: "javascript", code: `cluster.on("exit", () => cluster.fork()); // infinite crash loop` },
      right: { language: "javascript", code: `cluster.on("exit", (worker) => {
  if (worker.exitedAfterDisconnect || shuttingDown) return;
  const decision = restartPolicy.recordCrash(Date.now());
  if (decision.action === "give-up") process.exit(1);
  setTimeout(() => cluster.fork(), decision.delayMs);
});` },
    },
    {
      title: "Running cron jobs in every worker",
      explanation: "A `setInterval` that sends daily emails runs once per worker: eight workers send eight emails. Run scheduled work in the primary, in a single dedicated process, or through a job queue with distributed locking.",
    },
    {
      title: "Running node:cluster inside Kubernetes pods by default",
      explanation: "A primary that silently restarts workers hides crashes from the orchestrator, makes memory limits harder to reason about (N heaps in one cgroup) and CPU limits are often fractional (500m), so N workers simply compete for the same CPU share. Prefer one process per container and more replicas.",
    },
    {
      title: "Using the deprecated isMaster / setupMaster",
      explanation: "Since Node 16, `cluster.isPrimary` and `cluster.setupPrimary()` replace `isMaster` and `setupMaster`, which remain only as deprecated aliases.",
    },
  ],

  bestPractices: [
    "Make workers stateless: keep sessions, counters and pub/sub in Redis or a database.",
    "Size the cluster with `os.availableParallelism()` or an explicit `WEB_CONCURRENCY`, and size DB pools per worker.",
    "Restart crashed workers with exponential backoff and a crash-loop limit.",
    "Use rolling restarts (fork, wait for 'listening', disconnect old) with a hard kill timeout.",
    "Keep the primary minimal; it must never run request handlers or heavy logic.",
    "In Kubernetes, prefer one Node process per container and scale with replicas.",
    "Use sticky sessions plus a Redis adapter for Socket.IO with long-polling fallback.",
  ],

  interview: [
    {
      question: "How can multiple Node processes listen on the same port with node:cluster?",
      answer: "Workers do not bind the port themselves. When a worker calls listen(), it asks the primary over IPC. The primary owns the single listening socket. With the default round-robin policy (SCHED_RR, all platforms except Windows), the primary accepts each connection and passes the socket handle to a worker via IPC (SCM_RIGHTS fd passing). With SCHED_NONE, the listening handle is shared with all workers and the OS decides which worker accepts.",
      level: "advanced",
    },
    {
      question: "What breaks when you move an app from one process to a cluster, and how do you fix it?",
      answer: "Anything that relies on process memory being shared: in-memory sessions (random logouts), rate limiting (limits multiplied by worker count), caches (inconsistent invalidation), WebSocket rooms and Socket.IO long-polling (requests landing on different workers), and scheduled jobs (run N times). Fixes: move state to Redis or the database, use stateless tokens, a Redis adapter and sticky sessions for Socket.IO, and run scheduled jobs in one place.",
      level: "intermediate",
    },
    {
      question: "Would you use node:cluster in a Kubernetes deployment?",
      answer: "Usually not. Kubernetes already provides process supervision, rolling updates, health checks and load balancing across replicas, and it scales across machines. Running one Node process per container keeps memory limits, metrics and crash visibility simple; you scale with replicas and the HPA. node:cluster (or PM2) is most useful when you manage VMs or bare-metal servers directly and need to use all cores of one machine.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "next-live-worker",
      title: "Pick the next live worker",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `pickNext(workers, last)` for a round-robin dispatcher. `workers` is an array of `{ id, alive }` objects and `last` is the index of the worker that received the previous connection (`-1` initially). Return the **index** of the next live worker after `last`, wrapping around. If no worker is alive, return `-1`.",
      requirements: ["Start searching at `last + 1` and wrap around", "Skip workers whose `alive` is false", "Return -1 when none are alive"],
      input: "pickNext([{ id: 1, alive: true }, { id: 2, alive: false }, { id: 3, alive: true }], 0)",
      expectedOutput: "2",
      starter: `function pickNext(workers, last) {
  return (last + 1) % workers.length;
}
`,
      hints: [
        "Loop `step` from 1 to `workers.length` and look at index `(last + step) % workers.length`.",
        "Returning inside the loop on the first live worker gives round-robin; return -1 after the loop.",
      ],
      tests: [
        { description: "simple rotation", call: "pickNext([{ id: 1, alive: true }, { id: 2, alive: true }], 0)", expected: 1 },
        { description: "skips dead worker", call: "pickNext([{ id: 1, alive: true }, { id: 2, alive: false }, { id: 3, alive: true }], 0)", expected: 2 },
        { description: "wraps around", call: "pickNext([{ id: 1, alive: true }, { id: 2, alive: true }, { id: 3, alive: false }], 1)", expected: 0 },
        { description: "initial call", call: "pickNext([{ id: 1, alive: false }, { id: 2, alive: true }], -1)", expected: 1 },
        { description: "nobody alive", call: "pickNext([{ id: 1, alive: false }, { id: 2, alive: false }], 0)", expected: -1, hidden: true },
      ],
      solution: `function pickNext(workers, last) {
  for (let step = 1; step <= workers.length; step++) {
    const index = (last + step) % workers.length;
    if (workers[index].alive) return index;
  }
  return -1;
}`,
      explanation: "Checking at most `workers.length` positions guarantees termination, and starting just after the previous choice preserves fairness. Including the previous worker itself as the last candidate (step = length) handles the case where only one worker is alive.",
    },
    {
      kind: "code",
      id: "restart-backoff",
      title: "Crash-loop protection with exponential backoff",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`restartDecision(crashTimes, now, { maxCrashes = 5, windowMs = 60_000, baseDelayMs = 100 } = {})\`.

\`crashTimes\` is an array of timestamps (ms) of worker crashes, including the crash that just happened. Count the crashes with \`now - t < windowMs\` (recent crashes).

- If the recent count is **greater than** \`maxCrashes\`, return \`{ action: "give-up" }\`.
- Otherwise return \`{ action: "restart", delayMs: baseDelayMs * 2 ** (recent - 1) }\` (100, 200, 400 … ms).`,
      requirements: ["Ignore crashes older than the window", "Exponential delay based on the number of recent crashes", "Give up once the limit is exceeded"],
      starter: `function restartDecision(crashTimes, now, options = {}) {
  return { action: "restart", delayMs: 0 };
}
`,
      hints: [
        "Destructure the options with defaults, then `const recent = crashTimes.filter((t) => now - t < windowMs).length`.",
        "Check `recent > maxCrashes` first; otherwise compute `baseDelayMs * 2 ** (recent - 1)`.",
      ],
      tests: [
        { description: "first crash restarts quickly", call: "restartDecision([1000], 1000)", expected: { action: "restart", delayMs: 100 } },
        { description: "third recent crash backs off", call: "restartDecision([0, 500, 1000], 1000)", expected: { action: "restart", delayMs: 400 } },
        { description: "old crashes are ignored", call: "restartDecision([0, 10, 20, 120000], 120000)", expected: { action: "restart", delayMs: 100 } },
        { description: "too many recent crashes", call: "restartDecision([1, 2, 3, 4, 5, 6], 10)", expected: { action: "give-up" } },
        { description: "custom options", call: "restartDecision([0, 1], 2, { maxCrashes: 1, windowMs: 10, baseDelayMs: 50 })", expected: { action: "give-up" }, hidden: true },
        { description: "custom base delay", call: "restartDecision([0, 1], 2, { baseDelayMs: 50 })", expected: { action: "restart", delayMs: 100 }, hidden: true },
      ],
      solution: `function restartDecision(crashTimes, now, { maxCrashes = 5, windowMs = 60_000, baseDelayMs = 100 } = {}) {
  const recent = crashTimes.filter((t) => now - t < windowMs).length;
  if (recent > maxCrashes) return { action: "give-up" };
  return { action: "restart", delayMs: baseDelayMs * 2 ** (recent - 1) };
}`,
      explanation: "A sliding window distinguishes an occasional crash (restart fast) from a systematic failure (back off, then give up). Giving up by exiting the primary with a non-zero code hands the problem to the next supervisor (systemd, PM2, Kubernetes), which can alert and apply its own backoff, the same idea as Kubernetes' CrashLoopBackOff.",
    },
  ],

  quiz: [
    {
      id: "q-cl-default-policy",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "On Linux, how are incoming connections distributed among cluster workers by default?",
      options: [
        "The OS picks a worker (SCHED_NONE)",
        "The primary accepts connections and hands them to workers round-robin (SCHED_RR)",
        "Each worker binds its own port",
        "Requests (not connections) are balanced by URL hash",
      ],
      answer: 1,
      explanation: "SCHED_RR is the default on all platforms except Windows. The primary accepts and passes socket handles to workers in turn.",
    },
    {
      id: "q-cl-ratelimit",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After clustering an API on an 8-core machine, an in-memory limit of 100 requests/minute per user lets users make about 800. Why?",
      options: [
        "Round-robin is broken",
        "Each worker keeps its own counter, so the effective limit is multiplied by the number of workers",
        "The primary resets counters on each fork",
        "Rate limiting cannot work with HTTP keep-alive",
      ],
      answer: 1,
      explanation: "Worker memory is not shared. Store counters in Redis (atomic INCR with expiry) so all workers enforce one limit.",
    },
    {
      id: "q-cl-exited",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`worker.exitedAfterDisconnect` is `true` when a worker exited because you called `disconnect()` or `kill()` on it, which lets the exit handler avoid restarting it.",
      answer: true,
      explanation: "It distinguishes intentional exits (reloads, shutdown) from crashes.",
    },
    {
      id: "q-cl-k8s",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "You deploy to Kubernetes with pods limited to 1 CPU. What is the recommended way to scale the Node API?",
      options: [
        "node:cluster with availableParallelism() workers per pod",
        "One Node process per container and more replicas (optionally with an HPA)",
        "PM2 cluster mode inside each container",
        "UV_THREADPOOL_SIZE=128",
      ],
      answer: 1,
      explanation: "The orchestrator handles restarts, rollouts and load balancing; one process per pod fits the CPU and memory limits. Several workers inside a 1-CPU pod would only compete for the same CPU share.",
    },
    {
      id: "q-cl-ordering",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "In a rolling restart, after forking a replacement worker, which worker event do you wait for before disconnecting the old one?",
      accepted: ["listening", "'listening'", "\"listening\""],
      explanation: "'listening' means the new worker is accepting connections, so capacity never drops.",
    },
  ],

  recap: [
    "node:cluster forks N workers of the same script; the primary shares one listening socket among them.",
    "SCHED_RR (default except Windows) distributes connections round-robin from the primary.",
    "Restart crashed workers with backoff; roll restarts one worker at a time for zero downtime.",
    "Worker memory is separate: put sessions, counters, pub/sub and jobs in shared infrastructure.",
    "On Kubernetes, prefer one process per container and scale with replicas.",
  ],

  flashcards: [
    { id: "fc-cl-what", kind: "definition", front: "What does node:cluster do?", back: "Forks multiple worker processes running the same server code that share one port; the primary distributes connections." },
    { id: "fc-cl-policy", kind: "concept", front: "SCHED_RR vs SCHED_NONE?", back: "RR: primary accepts and hands connections round-robin (default except Windows). NONE: workers accept directly, the OS decides (often uneven)." },
    { id: "fc-cl-size", kind: "syntax", front: "Recommended API for the number of workers?", back: "`os.availableParallelism()` (or an explicit env var in containers)." },
    { id: "fc-cl-rolling", kind: "interview", front: "Zero-downtime reload steps?", back: "For each old worker: fork new → wait for 'listening' → old.disconnect() → wait for 'exit' (with a kill timeout)." },
    { id: "fc-cl-state", kind: "mistake", front: "Why do users get randomly logged out after clustering?", back: "In-memory sessions are per worker; move them to Redis/DB or use stateless tokens." },
  ],

  references: [
    { label: "Node.js API: Cluster", url: "https://nodejs.org/api/cluster.html" },
    { label: "Node.js API: os.availableParallelism()", url: "https://nodejs.org/api/os.html#osavailableparallelism" },
    { label: "PM2: Cluster mode", url: "https://pm2.keymetrics.io/docs/usage/cluster-mode/" },
    { label: "Socket.IO: Using multiple nodes", url: "https://socket.io/docs/v4/using-multiple-nodes/" },
    { label: "Kubernetes: Deployments", url: "https://kubernetes.io/docs/concepts/workloads/controllers/deployment/" },
  ],
};

export default clustering;
