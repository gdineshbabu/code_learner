import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Scalability, vertical vs horizontal scaling                      */
/* -------------------------------------------------------------------------- */

const scalability: Lesson = {
  slug: "scalability-horizontal-vs-vertical",
  title: "Scalability: Vertical vs Horizontal Scaling",
  level: "beginner",
  minutes: 35,
  summary: "Understand what it means for a system to scale, when to buy a bigger machine versus more machines, why stateless services scale out easily, and what limits scaling (Amdahl's law and the Universal Scalability Law).",
  objectives: [
    "Define scalability in terms of throughput, latency and cost as load grows",
    "Compare vertical (scale-up) and horizontal (scale-out) scaling and their limits",
    "Make a service stateless by externalising sessions and files",
    "Explain why adding nodes gives diminishing (or negative) returns using Amdahl's law and the USL",
    "Describe how autoscalers decide how many instances to run",
  ],
  keyConcepts: ["Scalability", "Vertical scaling", "Horizontal scaling", "Stateless services", "Session externalisation", "Autoscaling", "Amdahl's law", "Universal Scalability Law"],

  what: `**Scalability** is a system's ability to handle more load (users, requests, data) by adding resources, while keeping latency and cost per request acceptable. A scalable system does not need a redesign every time traffic doubles.

There are two basic ways to add resources:

- **Vertical scaling (scale up):** give one machine more CPU, RAM, faster disks or a faster network. The application does not change.
- **Horizontal scaling (scale out):** add more machines and spread the work across them behind a load balancer. The application must be designed so any instance can serve any request.

Scalability is not the same as performance. A fast system that serves one user in 5 ms but falls over at 200 users is performant but not scalable.`,

  why: `Traffic grows (marketing campaigns, new markets, seasonal peaks) and data grows forever. You need a plan for both:

- Vertical scaling is the cheapest *engineering* fix, but it hits hard ceilings (the largest instance available) and keeps a single point of failure.
- Horizontal scaling removes the ceiling and adds redundancy, but requires stateless services, load balancing and, for databases, replication or sharding.
- Choosing the wrong one wastes money: rewriting a 300 req/s app into 20 microservices is as costly as trying to run a 300,000 req/s service on one giant box.
- Understanding *why* adding servers stops helping (contention and coordination) prevents expensive surprises at the next growth step.`,

  how: `**Vertical scaling** works until you reach the biggest machine you can buy or rent (cloud instances top out at a few hundred vCPUs and several TB of RAM). Price per unit of capacity usually rises at the top end, and an upgrade often needs a restart.

**Horizontal scaling** relies on three ingredients:

1. **Stateless application tier.** No request depends on data held in one instance's memory or disk. Sessions go to a shared store (Redis, a database) or into signed tokens; uploads go to object storage.
2. **A load balancer** that spreads requests across healthy instances.
3. **Scalable state.** Databases scale with read replicas, caching, and eventually sharding (covered in the *Data at scale* module).

**Limits to scaling.** Not all work parallelises. **Amdahl's law** says that if a fraction *s* of the work is serial, the maximum speedup with *N* workers is \`1 / (s + (1 − s)/N)\`, never more than \`1/s\`. The **Universal Scalability Law (USL)** adds a *coherency* cost (nodes coordinating with each other, e.g. cache invalidation, distributed locks): \`C(N) = N / (1 + α(N − 1) + βN(N − 1))\`. With β > 0, throughput eventually **decreases** as you add nodes.

**Autoscaling** adjusts the number of instances from a metric. Kubernetes' Horizontal Pod Autoscaler uses \`desired = ceil(current × currentMetric / targetMetric)\`, clamped to min/max replicas, with a tolerance band to avoid flapping.`,

  subtopics: [
    {
      title: "Vertical scaling (scale up)",
      body: `Upgrading the machine is the fastest way to add capacity: no code changes, no distributed-systems problems. It is the right first step for many databases, because a single strong primary avoids sharding complexity.

Limits:

- **Hard ceiling**: the largest instance type, and some software cannot use many cores efficiently.
- **Single point of failure**: one machine, one failure domain.
- **Downtime** for resizing (on many platforms) and **non-linear cost** at the top tiers.

> [!TIP]
> "Scale up first, scale out when you must" is a reasonable default for stateful components such as relational databases. For stateless web tiers, scaling out is so cheap that it is the default from day one.`,
    },
    {
      title: "Horizontal scaling (scale out)",
      body: `Adding identical instances behind a load balancer gives near-linear throughput gains for stateless work, plus redundancy: losing one of ten instances removes 10% of capacity instead of 100%.

The costs are architectural: a load balancer, health checks, deployment tooling, shared state, and distributed failure modes (partial failures, network partitions, clock skew). Horizontal scaling also enables **elasticity**: adding instances for the evening peak and removing them at night.`,
    },
    {
      title: "Stateless services and session externalisation",
      body: `An instance is **stateless** when it keeps nothing between requests that another instance would need. Common sources of hidden state and their fixes:

| Hidden state | Fix |
|---|---|
| In-memory session (\`req.session\` in process memory) | Redis/DB-backed sessions, or signed JWT/cookie sessions |
| Files uploaded to local disk | Object storage (S3, GCS) |
| In-process cache used as source of truth | Shared cache, with DB as source of truth |
| Scheduled jobs running on "the" server | A dedicated scheduler or a leader-elected worker |
| WebSocket connections | Connection gateway + pub/sub so any instance can deliver |

Sticky sessions (pinning a user to one instance) are a workaround, not a fix: when that instance dies, the user's session dies with it.`,
      code: {
        language: "javascript",
        code: `// Stateful: works with 1 instance, breaks behind a load balancer
const sessions = new Map(); // lives in THIS process only

// Stateless: every instance reads the same store
// await redis.set("sess:" + id, JSON.stringify(data), { EX: 1800 });
// const data = JSON.parse(await redis.get("sess:" + id));`,
      },
    },
    {
      title: "Amdahl's law and the Universal Scalability Law",
      body: `**Amdahl's law**: with serial fraction *s*, speedup on *N* nodes is \`1 / (s + (1 − s)/N)\`. If 5% of the work is serial (a global lock, a single primary database write), you can never exceed 20× speedup, however many servers you add.

**USL** (Neil Gunther) models two penalties:

- **α (contention)**: queueing for shared resources (locks, a primary DB). Produces Amdahl-style flattening.
- **β (coherency/crosstalk)**: the cost of nodes keeping each other consistent; grows with N². Produces a **peak** after which throughput falls.

The peak is at \`N* = sqrt((1 − α) / β)\`. Fitting α and β to load-test results tells you how far a design can scale before it needs re-architecting (for example, removing a shared lock or partitioning the data).`,
    },
    {
      title: "Autoscaling",
      body: `Autoscalers add or remove instances from metrics (CPU, requests per instance, queue depth, custom metrics). Key design points:

- **Choose a metric that tracks load**: CPU for compute-bound services; requests in flight or queue lag for I/O-bound ones.
- **Scale out fast, scale in slowly** (stabilisation windows) to avoid flapping.
- **Warm-up time** matters: a JVM or a model server may need minutes before serving at full speed, so autoscaling cannot absorb second-scale spikes; headroom must.
- **Min replicas ≥ 2** (ideally one per availability zone) so a single failure does not cause an outage.
- **Scheduled scaling** for known peaks (a 9 a.m. login wave, a televised event) beats reactive scaling.`,
    },
  ],

  syntax: {
    body: "The two scaling-limit formulas and the HPA rule, as small functions you can reuse:",
    code: {
      language: "javascript",
      code: `// Amdahl: serial fraction s, N nodes
const amdahl = (s, n) => 1 / (s + (1 - s) / n);

// USL: relative capacity with contention alpha and coherency beta
const usl = (n, alpha, beta) => n / (1 + alpha * (n - 1) + beta * n * (n - 1));

// Kubernetes HPA (simplified): desired replicas from a utilisation metric
const desired = (current, metric, target) => Math.ceil(current * (metric / target));`,
    },
  },

  examples: [
    {
      id: "scale-up-vs-out-cost",
      title: "Cost and failure impact: one big box vs many small ones",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Illustrative prices (per hour); capacity in requests per second
const options = [
  { name: "1 x 64-core", count: 1, rpsEach: 16000, pricePerHour: 3.2 },
  { name: "8 x 8-core", count: 8, rpsEach: 2000, pricePerHour: 0.38 },
];

for (const o of options) {
  const capacity = o.count * o.rpsEach;
  const cost = o.count * o.pricePerHour;
  const afterOneFailure = (o.count - 1) * o.rpsEach;
  console.log(o.name + ": capacity " + capacity + " rps, $" + cost.toFixed(2) + "/h, "
    + "after one failure " + afterOneFailure + " rps");
}`,
      expectedOutput: `1 x 64-core: capacity 16000 rps, $3.20/h, after one failure 0 rps
8 x 8-core: capacity 16000 rps, $3.04/h, after one failure 14000 rps`,
      explanation: "Both options give the same capacity at a similar price, but the failure impact is completely different: losing the single big machine is a full outage, while losing one of eight small machines removes only 12.5% of capacity. That redundancy, not raw price, is usually the strongest argument for scaling out stateless tiers.",
    },
    {
      id: "sticky-state-bug",
      title: "Why in-memory sessions break behind a load balancer",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function makeInstance(name, sharedStore) {
  const localSessions = new Map();
  const store = sharedStore || localSessions;
  return {
    name,
    login(user) { store.set("sess-" + user, { user }); },
    whoami(user) { return store.has("sess-" + user) ? user : "anonymous"; },
  };
}

function run(label, instances) {
  let next = 0;
  const route = () => instances[next++ % instances.length]; // round-robin
  route().login("ada");                 // request 1 -> instance A
  const result = route().whoami("ada"); // request 2 -> instance B
  console.log(label + ": " + result);
}

run("in-memory sessions", [makeInstance("A"), makeInstance("B")]);

const redisLike = new Map(); // stands in for Redis shared by all instances
run("shared session store", [makeInstance("A", redisLike), makeInstance("B", redisLike)]);`,
      expectedOutput: `in-memory sessions: anonymous
shared session store: ada`,
      explanation: "The first login lands on instance A and the next request on instance B, which has never seen the session, so the user appears logged out. Moving sessions into a shared store (Redis, a database) or a signed token makes every instance interchangeable, which is the precondition for horizontal scaling and for replacing instances freely.",
    },
    {
      id: "amdahl-usl",
      title: "Diminishing returns: Amdahl's law vs the USL",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const amdahl = (s, n) => 1 / (s + (1 - s) / n);
const usl = (n, alpha, beta) => n / (1 + alpha * (n - 1) + beta * n * (n - 1));

console.log("nodes | Amdahl (5% serial) | USL (a=0.05, b=0.001)");
for (const n of [1, 2, 8, 16, 32, 64, 128]) {
  console.log(String(n).padStart(5) + " | " + amdahl(0.05, n).toFixed(2).padStart(18)
    + " | " + usl(n, 0.05, 0.001).toFixed(2).padStart(6));
}
console.log("USL peak at N =", Math.round(Math.sqrt((1 - 0.05) / 0.001)));`,
      expectedOutput: `nodes | Amdahl (5% serial) | USL (a=0.05, b=0.001)
    1 |               1.00 |   1.00
    2 |               1.90 |   1.90
    8 |               5.93 |   5.69
   16 |               9.14 |   8.04
   32 |              12.55 |   9.03
   64 |              15.42 |   7.82
  128 |              17.41 |   5.42
USL peak at N = 31`,
      explanation: "With 5% serial work, Amdahl's law caps speedup below 20× no matter how many nodes you add. The USL adds a coherency cost that grows with the square of the node count, so throughput peaks (around 31 nodes here) and then *falls*: more nodes spend more time coordinating than working. When load tests show this shape, the fix is architectural (partition data, remove shared locks), not more hardware.",
    },
    {
      id: "hpa-simulation",
      title: "Real-world: simulating a Kubernetes-style autoscaler",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Simplified HPA: target 60% CPU, tolerance 10%, 2..20 replicas
function nextReplicas(current, cpuPercent, target = 60, min = 2, max = 20) {
  const ratio = cpuPercent / target;
  if (Math.abs(ratio - 1) <= 0.1) return current; // within tolerance: no change
  const desired = Math.ceil(current * ratio);
  return Math.min(max, Math.max(min, desired));
}

// Traffic ramps up then down; CPU is total demand spread over replicas.
const demand = [120, 240, 480, 900, 1500, 900, 300]; // "CPU percent-units" of work
let replicas = 2;
for (const work of demand) {
  const cpu = Math.round(work / replicas);
  const next = nextReplicas(replicas, cpu);
  console.log("demand " + work + ": " + replicas + " replicas at " + cpu + "% -> " + next);
  replicas = next;
}`,
      expectedOutput: `demand 120: 2 replicas at 60% -> 2
demand 240: 2 replicas at 120% -> 4
demand 480: 4 replicas at 120% -> 8
demand 900: 8 replicas at 113% -> 16
demand 1500: 16 replicas at 94% -> 20
demand 900: 20 replicas at 45% -> 15
demand 300: 15 replicas at 20% -> 5`,
      explanation: "The autoscaler multiplies replicas by the ratio of observed to target utilisation and clamps the result. Notice that at demand 1500 it hits the max of 20 replicas and runs hot (75% at that point): max limits protect the budget and downstream databases but can cause overload. Real HPAs also apply stabilisation windows (by default 5 minutes for scale-down) so short dips do not remove capacity that is needed again seconds later.",
    },
  ],

  internals: `### What actually limits horizontal scaling

Stateless web tiers scale almost linearly until they hit a **shared resource**:

- **The database primary**: every instance writes to it. More app servers mean more connections and more lock contention. Connection poolers (PgBouncer), read replicas and caching relieve it; sharding removes it.
- **Connection limits**: 100 instances × a pool of 20 = 2,000 database connections, beyond what PostgreSQL handles comfortably (each connection is a backend process).
- **Coordination**: distributed locks, cache invalidation broadcasts, cluster membership gossip all grow with node count (the USL's β term).
- **Load balancer and network**: a single LB or NAT gateway becomes a throughput or connection-tracking limit.

### Why vertical scaling has non-linear limits

Bigger machines add cores, but memory bandwidth, NUMA effects (cross-socket memory access is slower) and lock contention inside the software mean 4× the cores rarely gives 4× the throughput. Single-threaded components (a Redis instance executes commands on one main thread) gain nothing from extra cores.

### How cloud autoscaling works

Kubernetes' HPA queries the metrics API every 15 seconds by default, computes desired replicas, ignores changes within a 10% tolerance, and applies a scale-down stabilisation window (300 s by default). Cloud VM autoscaling groups (AWS Auto Scaling, GCP managed instance groups) work similarly with target-tracking policies plus instance warm-up periods.

> [!NOTE]
> Autoscaling the app tier without protecting the database just moves the bottleneck. Cap max replicas or connection counts so a traffic spike cannot open more connections than the database can serve.`,

  mistakes: [
    {
      title: "Keeping state in the application instance",
      explanation: "In-memory sessions, local file uploads and per-instance caches as the source of truth make instances non-interchangeable. Users get logged out, uploads vanish, and you cannot replace or scale instances freely.",
      wrong: { language: "javascript", code: `app.post("/upload", (req, res) => {\n  fs.writeFileSync("/var/uploads/" + req.file.name, req.file.data); // only on this instance\n});` },
      right: { language: "javascript", code: `app.post("/upload", async (req, res) => {\n  await s3.putObject({ Bucket: "uploads", Key: req.file.name, Body: req.file.data });\n});` },
    },
    {
      title: "Scaling the app tier into a database bottleneck",
      explanation: "Adding app instances multiplies database connections and load. If the database is the bottleneck, more app servers make latency worse. Measure the bottleneck first; add caching, replicas or connection pooling before adding app servers.",
    },
    {
      title: "Relying on autoscaling for sudden spikes",
      explanation: "New instances take tens of seconds to minutes to boot and warm up. A flash-sale spike arrives in seconds. Keep static headroom, pre-scale on schedule for known events, and shed load gracefully when capacity runs out.",
    },
    {
      title: "Assuming linear scaling",
      explanation: "Doubling nodes does not double throughput when there is serial work or coordination. Load-test at several cluster sizes and fit the curve instead of extrapolating from one data point.",
    },
  ],

  bestPractices: [
    "Make application instances stateless: sessions in Redis or signed tokens, files in object storage, jobs in a queue.",
    "Scale up stateful components (databases) first; scale out stateless tiers from day one.",
    "Run at least two instances per tier, spread across availability zones.",
    "Autoscale on a metric that reflects saturation (CPU, in-flight requests, queue lag), scale out fast and scale in slowly.",
    "Protect shared dependencies with connection pooling and max-replica limits.",
    "Load test at multiple sizes to find where scaling flattens (Amdahl/USL), and remove the shared bottleneck before you reach it.",
  ],

  interview: [
    {
      question: "When would you choose vertical scaling over horizontal scaling?",
      answer: "For stateful components where scaling out is complex (a relational primary database), for moderate load that fits on one large machine, and when engineering time is more expensive than hardware. Scaling up avoids distributed-systems complexity. I would still add a replica for failover, because a single machine is a single point of failure, and plan the horizontal path (read replicas, sharding) for when the largest instance is no longer enough.",
      level: "beginner",
    },
    {
      question: "What does it mean for a service to be stateless, and why does it matter for scaling?",
      answer: "A stateless service keeps no per-client data in its own memory or disk between requests; any instance can handle any request because state lives in shared stores (database, Redis, object storage) or in the request itself (signed tokens). This makes instances interchangeable, so a load balancer can spread traffic freely, autoscalers can add or remove instances, and a crashed instance loses nothing.",
      level: "beginner",
    },
    {
      question: "Your load test shows throughput rising to 32 nodes and then falling at 64. Explain and propose fixes.",
      answer: "That is the USL's coherency term: nodes spend time coordinating (cache invalidation broadcasts, distributed locks, cluster gossip, hot rows in a shared database), and that cost grows roughly with N². Fixes reduce cross-node coordination: partition data so nodes own disjoint keys, replace global locks with per-key or optimistic concurrency, batch invalidations, and move hot shared counters to sharded counters.",
      level: "advanced",
    },
    {
      question: "How does a horizontal pod autoscaler decide how many replicas to run?",
      answer: "It computes desired = ceil(current replicas × current metric / target metric), skips changes within a tolerance (10% by default), clamps to min/max replicas, and applies stabilisation windows so scale-down only happens after the metric stays low for a while. With multiple metrics it takes the maximum desired count.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "usl-best-n",
      title: "Find the best cluster size with the USL",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `uslCapacity(n, alpha, beta)` returning `n / (1 + alpha*(n-1) + beta*n*(n-1))`, and `bestClusterSize(alpha, beta, maxNodes)` that returns the integer `n` in `1..maxNodes` with the **highest** capacity (the smallest such `n` on ties).",
      requirements: ["Implement the USL formula exactly", "Search every n from 1 to maxNodes", "Return the smallest n on ties"],
      input: "bestClusterSize(0.05, 0.001, 100)",
      expectedOutput: "31",
      starter: `function uslCapacity(n, alpha, beta) {
  return n;
}

function bestClusterSize(alpha, beta, maxNodes) {
  return maxNodes;
}
`,
      hints: [
        "Track `best` and `bestValue` while looping from 1 to maxNodes.",
        "Only replace `best` when the new value is strictly greater, which keeps the smallest n on ties.",
        "With beta = 0 there is no peak, so the answer is maxNodes.",
      ],
      tests: [
        { description: "capacity of 1 node is 1", call: "uslCapacity(1, 0.1, 0.01)", expected: 1 },
        { description: "peak for a=0.05, b=0.001", call: "bestClusterSize(0.05, 0.001, 100)", expected: 31 },
        { description: "peak limited by maxNodes", call: "bestClusterSize(0.05, 0.001, 10)", expected: 10 },
        { description: "no coherency cost: use all nodes", call: "bestClusterSize(0.1, 0, 50)", expected: 50 },
        { description: "heavy coherency cost", call: "bestClusterSize(0.2, 0.02, 100)", expected: 6, hidden: true },
      ],
      solution: `function uslCapacity(n, alpha, beta) {
  return n / (1 + alpha * (n - 1) + beta * n * (n - 1));
}

function bestClusterSize(alpha, beta, maxNodes) {
  let best = 1;
  let bestValue = uslCapacity(1, alpha, beta);
  for (let n = 2; n <= maxNodes; n++) {
    const value = uslCapacity(n, alpha, beta);
    if (value > bestValue) {
      best = n;
      bestValue = value;
    }
  }
  return best;
}`,
      explanation: "The USL peak is near `sqrt((1 - alpha) / beta)`; for alpha 0.05 and beta 0.001 that is about 30.8, and the integer search confirms 31. With heavy coherency cost the peak comes very early (6 nodes), which is what a design with global locks or chatty consensus looks like. When beta is zero the curve only flattens, so more nodes always help a little.",
    },
    {
      kind: "code",
      id: "hpa-desired",
      title: "Implement the autoscaler rule",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `desiredReplicas({ current, metric, target, min, max, tolerance })`:\n\n1. `ratio = metric / target`.\n2. If `|ratio - 1| <= tolerance`, return `current` unchanged.\n3. Otherwise `desired = ceil(current × ratio)`, clamped to `[min, max]`.",
      requirements: ["Respect the tolerance band", "Round up", "Clamp to min and max"],
      input: "desiredReplicas({ current: 4, metric: 90, target: 60, min: 2, max: 10, tolerance: 0.1 })",
      expectedOutput: "6",
      starter: `function desiredReplicas({ current, metric, target, min, max, tolerance }) {
  return current;
}
`,
      hints: [
        "Compute the ratio first and check the tolerance with Math.abs.",
        "Clamp with `Math.min(max, Math.max(min, desired))`.",
      ],
      tests: [
        { description: "scale out 4 -> 6", call: "desiredReplicas({ current: 4, metric: 90, target: 60, min: 2, max: 10, tolerance: 0.1 })", expected: 6 },
        { description: "within tolerance: unchanged", call: "desiredReplicas({ current: 4, metric: 64, target: 60, min: 2, max: 10, tolerance: 0.1 })", expected: 4 },
        { description: "scale in but not below min", call: "desiredReplicas({ current: 5, metric: 6, target: 60, min: 2, max: 10, tolerance: 0.1 })", expected: 2 },
        { description: "clamped at max", call: "desiredReplicas({ current: 8, metric: 300, target: 60, min: 2, max: 10, tolerance: 0.1 })", expected: 10, hidden: true },
      ],
      solution: `function desiredReplicas({ current, metric, target, min, max, tolerance }) {
  const ratio = metric / target;
  if (Math.abs(ratio - 1) <= tolerance) return current;
  const desired = Math.ceil(current * ratio);
  return Math.min(max, Math.max(min, desired));
}`,
      explanation: "The ratio expresses how far the fleet is from its target utilisation; multiplying the current count by it gives the count that would bring each replica back to target, assuming load spreads evenly. The tolerance band prevents constant small adjustments, and the clamp keeps availability (min) and cost or downstream protection (max) under control.",
    },
  ],

  quiz: [
    {
      id: "q-vertical",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which is a drawback of vertical scaling?",
      options: ["Requires the application to be stateless", "There is a hard ceiling on machine size and it remains a single point of failure", "It always requires sharding", "It cannot increase RAM"],
      answer: 1,
      explanation: "Scaling up needs no code changes but is bounded by the largest machine available, and one machine is still one failure domain.",
    },
    {
      id: "q-stateless",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "After moving from 1 to 3 app instances behind a round-robin load balancer, users are randomly logged out. Most likely cause?",
      options: ["The load balancer is too slow", "Sessions are stored in each instance's memory", "The database is overloaded", "TLS certificates differ between instances"],
      answer: 1,
      explanation: "In-memory sessions exist only on the instance that created them. Requests routed elsewhere see no session. Store sessions in Redis or use signed tokens.",
    },
    {
      id: "q-amdahl",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "If 10% of a job is strictly serial, what is the maximum possible speedup from parallelism according to Amdahl's law? (number only)",
      accepted: ["10", "10x"],
      explanation: "The limit as N → ∞ is 1/s = 1/0.1 = 10.",
    },
    {
      id: "q-usl",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Under the Universal Scalability Law, adding nodes can make total throughput go down.",
      answer: true,
      explanation: "The coherency term β·N·(N−1) grows quadratically; past the peak N* = sqrt((1−α)/β), coordination costs outweigh added capacity.",
    },
    {
      id: "q-autoscale",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "A ticket sale opens at exactly 10:00 and traffic jumps 20× within 30 seconds. Which measures help? (Select all that apply)",
      options: ["Scheduled pre-scaling before 10:00", "Relying only on CPU-based reactive autoscaling", "A waiting room / admission control to shed excess load", "Caching the static event page at a CDN"],
      answers: [0, 2, 3],
      explanation: "Reactive autoscaling takes minutes, so it cannot absorb a 30-second spike. Pre-scaling, admission control and offloading cacheable content are the standard tools.",
      optionNotes: [null, "Instances would arrive after the spike has already overloaded the fleet.", null, null],
    },
  ],

  recap: [
    "Scalability = handling more load by adding resources without redesign or runaway cost per request.",
    "Vertical scaling is simple but bounded and keeps a single point of failure; horizontal scaling adds capacity and redundancy.",
    "Horizontal scaling requires stateless instances: externalise sessions, files and scheduled jobs.",
    "Amdahl's law caps speedup at 1/serial-fraction; the USL shows throughput can fall past a peak due to coordination.",
    "Autoscalers use desired = ceil(current × metric/target) with tolerance, clamps and stabilisation; keep headroom for fast spikes.",
  ],

  flashcards: [
    { id: "fc-up-out", kind: "definition", front: "Vertical vs horizontal scaling?", back: "Vertical: bigger machine. Horizontal: more machines behind a load balancer." },
    { id: "fc-stateless", kind: "concept", front: "What makes a service stateless?", back: "No per-client data kept in instance memory/disk between requests; state lives in shared stores or signed tokens." },
    { id: "fc-amdahl", kind: "concept", front: "Amdahl's law formula?", back: "`speedup = 1 / (s + (1 − s)/N)`, capped at `1/s`." },
    { id: "fc-usl", kind: "interview", front: "Where does USL throughput peak?", back: "At `N* = sqrt((1 − α) / β)`." },
    { id: "fc-sticky", kind: "mistake", front: "Why are sticky sessions not a real fix for stateful instances?", back: "When the pinned instance dies or is replaced, the user's session is lost; load also becomes uneven." },
  ],

  references: [
    { label: "Kubernetes: Horizontal Pod Autoscaling", url: "https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/" },
    { label: "AWS Well-Architected: Performance Efficiency pillar", url: "https://docs.aws.amazon.com/wellarchitected/latest/performance-efficiency-pillar/welcome.html" },
    { label: "The Twelve-Factor App: Processes (stateless)", url: "https://12factor.net/processes" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Load balancing                                                   */
/* -------------------------------------------------------------------------- */

const loadBalancing: Lesson = {
  slug: "load-balancing",
  title: "Load Balancing: Algorithms, Health Checks and L4 vs L7",
  level: "intermediate",
  minutes: 40,
  summary: "Spread traffic across instances with round-robin, least-connections, weighted and power-of-two-choices algorithms, and understand L4 vs L7 balancers, health checks, sticky sessions and LB redundancy.",
  objectives: [
    "Explain what a load balancer does and where it sits in an architecture",
    "Compare L4 (transport) and L7 (application) load balancing",
    "Implement round-robin, least-connections and smooth weighted round-robin",
    "Explain power-of-two-choices and why it beats random selection",
    "Design health checks and avoid making the load balancer a single point of failure",
  ],
  keyConcepts: ["Load balancer", "L4 vs L7", "Round-robin", "Least connections", "Smooth weighted round-robin", "Power of two choices", "Health checks", "Sticky sessions", "Connection draining"],

  what: `A **load balancer (LB)** is a component that receives client traffic and forwards each request or connection to one of several backend instances. It makes a pool of servers look like one service.

It does three jobs:

1. **Distribution:** pick a backend for each request using an algorithm (round-robin, least-connections, weighted, hashing).
2. **Health management:** stop sending traffic to instances that fail health checks, and resume when they recover.
3. **A stable entry point:** clients talk to one address (a DNS name or virtual IP) while backends come and go during deploys and autoscaling.

Load balancers come as hardware appliances, software (NGINX, HAProxy, Envoy) or managed cloud services (AWS ALB/NLB, Google Cloud Load Balancing).`,

  why: `Horizontal scaling only works if traffic actually reaches all instances evenly and avoids broken ones.

- Without an LB, clients would need to know every server and handle failures themselves.
- A poor algorithm overloads some servers while others idle: round-robin with requests of very different cost can leave one server with all the slow reports.
- Health checks turn an instance crash from an outage into a capacity dip.
- L7 balancers enable routing by path or header (\`/api\` to one service, \`/static\` to another), canary releases and TLS termination in one place.
- The LB itself must be redundant, or you have simply moved the single point of failure.`,

  how: `**Placement.** Clients resolve a DNS name to the LB's address. The LB accepts the connection and forwards it to a backend chosen by the algorithm. Large systems layer balancers: DNS/anycast across regions → L4 balancers → L7 proxies → service instances.

**L4 vs L7.**

- **L4 (transport layer)** balancers route TCP/UDP connections using IPs and ports only. They do not read HTTP, so they are very fast and protocol-agnostic, but every request on a long-lived connection goes to the same backend.
- **L7 (application layer)** balancers terminate HTTP(S), parse requests, and route each request using path, host, headers or cookies. They can retry, rewrite, compress, and add tracing headers, at the cost of more CPU per request.

**Algorithms.**

- **Round-robin:** cycle through backends in order. Good when requests and servers are uniform.
- **Weighted round-robin:** servers with weight 3 get 3× the requests of weight 1. *Smooth* weighted round-robin (NGINX) interleaves picks instead of sending bursts.
- **Least connections / least outstanding requests:** pick the backend with the fewest active requests; adapts to uneven request costs.
- **Power of two choices:** pick two backends at random and send to the less loaded one. Nearly as good as least-connections without global state.
- **Hashing (IP hash, consistent hashing):** the same key goes to the same backend, useful for cache locality (see the consistent hashing lesson).

**Health checks.** Active checks probe \`/healthz\` every few seconds; a backend is marked down after N failures and up after M successes. Passive checks (outlier detection) eject backends that return errors on real traffic.`,

  subtopics: [
    {
      title: "L4 vs L7 load balancing",
      body: `| | L4 (e.g. AWS NLB, IPVS, Maglev) | L7 (e.g. AWS ALB, NGINX, Envoy, HAProxy in HTTP mode) |
|---|---|---|
| Sees | IP, port, TCP/UDP | Full HTTP request: path, headers, cookies |
| Balances | Connections | Individual requests |
| TLS | Usually passes through | Usually terminates |
| Features | Very high throughput, low latency, static IPs | Path/host routing, retries, header rewrites, auth, canaries |
| Cost | Low CPU per packet | Parsing and TLS per request |

With HTTP/2 or gRPC, a client multiplexes many requests over **one** TCP connection. An L4 balancer pins that connection (and all its requests) to one backend, causing imbalance. Use an L7 balancer (or client-side balancing) for gRPC.`,
    },
    {
      title: "Round-robin and weighted round-robin",
      body: `**Round-robin** keeps an index and returns \`backends[i++ % n]\`. It is stateless apart from the counter and fair when every request costs the same.

**Weighted round-robin** handles heterogeneous servers (a 16-core box next to 4-core boxes) or gradual traffic shifts (send 5% to a canary). The naive version sends weight-5 server five requests in a row; **smooth weighted round-robin** spreads them out. NGINX's algorithm: on each pick, add each server's weight to its \`current\` value, choose the server with the highest \`current\`, then subtract the total weight from the chosen server. For weights {a: 5, b: 1, c: 1} it produces \`a a b a c a a\`.`,
    },
    {
      title: "Least connections and power of two choices",
      body: `**Least connections** (or *least outstanding requests*) routes each request to the backend with the fewest in-flight requests. Slow requests keep a backend's count high, so it naturally receives less new work. This works well when request costs vary widely.

It needs accurate, shared state. With many independent LB nodes, each sees only its own connections, and all of them may pick the same "least loaded" backend at once (*herding*).

**Power of two choices** (P2C) samples two random backends and picks the less loaded. Theory (Mitzenmacher) shows the maximum load drops dramatically compared with random choice, from roughly \`log n / log log n\` to \`log log n\`, while needing only local information. Envoy and NGINX (\`random two least_conn\`) support it.`,
      code: {
        language: "text",
        code: `# NGINX upstream examples
upstream api {
  least_conn;                          # least connections
  server 10.0.0.1:8080 weight=3;       # weighted
  server 10.0.0.2:8080;
  server 10.0.0.3:8080 max_fails=3 fail_timeout=10s;   # passive health
}

upstream api_p2c {
  random two least_conn;               # power of two choices
  server 10.0.0.1:8080;
  server 10.0.0.2:8080;
}`,
      },
    },
    {
      title: "Health checks, connection draining and slow start",
      body: `- **Liveness vs readiness:** a liveness check asks "is the process alive?"; a readiness check asks "can it serve traffic now?" (dependencies reachable, warm-up done). The LB should use **readiness**.
- **Thresholds:** e.g. interval 5 s, unhealthy after 3 failures, healthy after 2 successes. Too aggressive and a GC pause ejects a healthy node; too lax and users hit a dead one for 30+ seconds.
- **Connection draining (deregistration delay):** during deploys, stop sending *new* requests to an instance but let in-flight ones finish.
- **Slow start:** ramp a newly healthy instance's weight up over 30–60 s so a cold cache or JIT is not flooded instantly.

> [!WARNING]
> Do not make the health endpoint check every dependency deeply. If the database blips, every instance fails health checks at once, and the LB removes the entire fleet, turning a partial problem into a total outage.`,
    },
    {
      title: "Sticky sessions and LB redundancy",
      body: `**Sticky sessions** (session affinity, via a cookie or IP hash) send a client to the same backend each time. They help with in-memory caches or legacy stateful apps, but they unbalance load and lose state when the instance dies. Prefer stateless services.

**Redundancy:** a single LB is a single point of failure. Common patterns:

- A **pair** of LBs sharing a virtual IP with failover (VRRP/keepalived), active-passive.
- **Managed cloud LBs**, which are internally distributed across zones.
- **DNS** returning several LB addresses, or **anycast** advertising the same IP from many locations, with ECMP routing spreading traffic across LB nodes.`,
    },
  ],

  syntax: {
    body: "The core of three algorithms in a few lines each:",
    code: {
      language: "javascript",
      code: `// Round-robin
let i = 0;
const roundRobin = (backends) => backends[i++ % backends.length];

// Least connections
const leastConn = (backends) =>
  backends.reduce((best, b) => (b.active < best.active ? b : best));

// Smooth weighted round-robin (NGINX)
function smoothWeighted(backends) {
  const total = backends.reduce((s, b) => s + b.weight, 0);
  let best = null;
  for (const b of backends) {
    b.current += b.weight;
    if (!best || b.current > best.current) best = b;
  }
  best.current -= total;
  return best;
}`,
    },
  },

  examples: [
    {
      id: "round-robin-health",
      title: "Round-robin that skips unhealthy backends",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function createRoundRobin(backends) {
  let index = 0;
  return function next() {
    for (let tries = 0; tries < backends.length; tries++) {
      const b = backends[index % backends.length];
      index++;
      if (b.healthy) return b.name;
    }
    return null; // no healthy backend: return 503
  };
}

const backends = [
  { name: "app-1", healthy: true },
  { name: "app-2", healthy: true },
  { name: "app-3", healthy: true },
];
const next = createRoundRobin(backends);

console.log([next(), next(), next(), next()].join(" "));
backends[1].healthy = false; // health check fails on app-2
console.log([next(), next(), next(), next()].join(" "));`,
      expectedOutput: `app-1 app-2 app-3 app-1
app-3 app-1 app-3 app-1`,
      explanation: "Round-robin cycles through the list. After the first four picks the rotation points at app-2; once its health check fails, the balancer skips it and moves on to app-3, so the two healthy servers share the load evenly. A real balancer would also restore app-2 after it passes a few consecutive health checks.",
    },
    {
      id: "least-connections-vs-rr",
      title: "Least connections vs round-robin with uneven request costs",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Every 4th request is a slow report (10 time units); others take 1.
const costs = [];
for (let i = 0; i < 24; i++) costs.push(i % 4 === 0 ? 10 : 1);

function simulate(pick) {
  const servers = [0, 1, 2, 3].map((id) => ({ id, busyUntil: 0, active: 0, work: 0 }));
  costs.forEach((cost, t) => {
    // one request arrives per time unit; finished requests release their slot
    for (const s of servers) if (s.busyUntil <= t) s.active = 0;
    const s = pick(servers, t);
    s.active++;
    s.busyUntil = Math.max(s.busyUntil, t) + cost;
    s.work += cost;
  });
  return servers.map((s) => s.work).join(",");
}

const rr = (servers, t) => servers[t % servers.length];
const least = (servers) => servers.reduce((best, s) => (s.busyUntil < best.busyUntil ? s : best));

console.log("round-robin work per server:", simulate(rr));
console.log("least-loaded work per server:", simulate(least));`,
      expectedOutput: `round-robin work per server: 60,6,6,6
least-loaded work per server: 22,22,19,15`,
      explanation: "Every slow report happens to land on server 0 under round-robin, because the request pattern lines up with the rotation: server 0 does 60 units of work while the others do 6. Picking the server that will be free soonest (a stand-in for least outstanding work) spreads the slow requests much more evenly (22/22/19/15). Real traffic patterns are rarely this regular, but uneven request costs are common, and they are why least-connections is the default choice for APIs with mixed endpoints.",
    },
    {
      id: "smooth-weighted",
      title: "Smooth weighted round-robin (the NGINX algorithm)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function createSmoothWeighted(weights) {
  const servers = Object.entries(weights).map(([name, weight]) => ({ name, weight, current: 0 }));
  const total = servers.reduce((sum, s) => sum + s.weight, 0);
  return function next() {
    let best = null;
    for (const s of servers) {
      s.current += s.weight;
      if (best === null || s.current > best.current) best = s;
    }
    best.current -= total;
    return best.name;
  };
}

const next = createSmoothWeighted({ a: 5, b: 1, c: 1 });
const picks = [];
for (let i = 0; i < 7; i++) picks.push(next());
console.log(picks.join(" "));

// Canary: send 10% of traffic to the new version
const canary = createSmoothWeighted({ stable: 9, canary: 1 });
const counts = { stable: 0, canary: 0 };
for (let i = 0; i < 100; i++) counts[canary()]++;
console.log(counts);`,
      expectedOutput: `a a b a c a a
{ stable: 90, canary: 10 }`,
      explanation: "Each round, every server earns its weight in `current`; the richest is picked and pays the total back. Over a full cycle (7 picks) each server is chosen exactly `weight` times, but the picks are interleaved instead of `a a a a a b c`, which avoids bursts to one server. The same mechanism implements exact percentage-based canary traffic.",
    },
    {
      id: "power-of-two",
      title: "Real-world: power of two choices vs random selection",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Deterministic pseudo-random generator so the output is reproducible
function lcg(seed) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function maxLoad(strategy, servers, requests, seed) {
  const rand = lcg(seed);
  const load = new Array(servers).fill(0);
  for (let r = 0; r < requests; r++) {
    const a = Math.floor(rand() * servers);
    if (strategy === "random") {
      load[a]++;
    } else {
      const b = Math.floor(rand() * servers);
      load[load[a] <= load[b] ? a : b]++;
    }
  }
  return Math.max(...load);
}

const servers = 100, requests = 10000; // average load = 100 per server
console.log("random choice, busiest server:", maxLoad("random", servers, requests, 42));
console.log("two choices,   busiest server:", maxLoad("p2c", servers, requests, 42));`,
      expectedOutput: `random choice, busiest server: 141
two choices,   busiest server: 102`,
      explanation: "With purely random assignment, the busiest of 100 servers ends up well above the average of 100 requests. Sampling just two servers and choosing the less loaded keeps the maximum within a couple of requests of the average. P2C gives most of the benefit of least-connections while every LB node only needs the load of two backends, which is why it is popular in distributed proxies like Envoy.",
    },
  ],

  visualization: {
    id: "sd-load-balancer",
    caption: "Send requests through the load balancer and switch between round-robin, least-connections and weighted modes. Mark a server unhealthy and watch traffic shift; add a slow request and see how least-connections steers around the busy server.",
  },

  internals: `### How an L4 balancer forwards packets

High-performance L4 balancers (Google's Maglev, Facebook's Katran, Linux IPVS) do not proxy connections. They pick a backend per **flow** (source IP/port, destination IP/port, protocol) using a consistent hash, then forward packets via NAT, IP-in-IP encapsulation or **direct server return** (DSR), where the backend replies to the client directly and the LB only handles inbound packets. Consistent hashing of flows means any LB node in an anycast/ECMP group sends the same connection to the same backend, even without shared state.

### How an L7 proxy works

An L7 proxy (Envoy, NGINX) terminates the client connection, parses HTTP, chooses an upstream cluster by route (host, path, headers), picks an endpoint by algorithm, and sends the request over a **pooled** upstream connection. That pooling is why L7 balancers balance per request even with keep-alive clients. Features like retries, timeouts, circuit breaking and outlier detection live at this layer.

### Where the "active connections" number comes from

Least-connections relies on the LB's own counters of in-flight requests per backend. With N independent proxy instances, each sees about 1/N of the traffic, so their views are partial. Power-of-two-choices tolerates this well; strict least-connections across many LB nodes can herd traffic onto the same backend.

### DNS load balancing

DNS can return multiple A/AAAA records or region-specific answers (GeoDNS, latency-based routing). It is coarse: clients and resolvers cache answers for the TTL, so failover takes at least that long, and you cannot see per-request load. It is used for **global** traffic steering in front of regional load balancers, not as a replacement for them.`,

  mistakes: [
    {
      title: "Using round-robin for highly variable request costs",
      explanation: "Round-robin assumes every request is equally expensive. Mixed workloads (a 5 ms read next to a 5 s export) overload whichever server receives the heavy ones. Use least-outstanding-requests or P2C, or route heavy endpoints to a separate pool.",
    },
    {
      title: "Health checks that test too much (or too little)",
      explanation: "A health endpoint that returns 200 even when the app cannot reach its database keeps a broken instance in rotation; one that fails whenever any dependency is slow can eject the whole fleet at once. Check the instance's own ability to serve, with shallow dependency checks and sensible thresholds.",
      wrong: { language: "javascript", code: `app.get("/healthz", async (req, res) => {\n  await db.query("SELECT count(*) FROM orders"); // slow, fails fleet-wide on DB blip\n  await paymentsApi.ping();                       // a third party can now take you down\n  res.send("ok");\n});` },
      right: { language: "javascript", code: `app.get("/readyz", (req, res) => {\n  // own readiness: warm-up done, not shutting down, pool has free connections\n  if (!warmedUp || shuttingDown) return res.status(503).end();\n  res.send("ok");\n});` },
    },
    {
      title: "Balancing gRPC/HTTP/2 at L4",
      explanation: "HTTP/2 multiplexes many requests over one long-lived connection. An L4 balancer routes connections, so one backend receives every request from that client. Use an L7 balancer or client-side load balancing for gRPC.",
    },
    {
      title: "A single load balancer instance",
      explanation: "If the LB is one VM, you have moved the single point of failure rather than removed it. Use managed multi-zone balancers or an active-passive pair with a floating IP.",
    },
  ],

  bestPractices: [
    "Default to least-outstanding-requests or power-of-two-choices for APIs; use round-robin only for uniform workloads.",
    "Use readiness checks with failure/success thresholds, connection draining on deploy and slow start for new instances.",
    "Prefer stateless backends over sticky sessions.",
    "Use L7 balancing for HTTP/2 and gRPC, path-based routing, retries and canaries; L4 for raw TCP/UDP throughput and static IPs.",
    "Run load balancers redundantly across availability zones; use DNS or anycast for multi-region steering.",
    "Expose per-backend request counts, latency and error rates from the LB; they are the first place to see an unhealthy instance.",
  ],

  interview: [
    {
      question: "What is the difference between L4 and L7 load balancing?",
      answer: "L4 balancers work on TCP/UDP connections using IPs and ports; they are fast, protocol-agnostic and do not inspect payloads, but balance per connection. L7 balancers terminate HTTP, inspect paths/headers/cookies and balance per request, enabling content-based routing, retries, header manipulation and TLS termination, at higher CPU cost. Large systems often use both: L4 at the edge, L7 proxies behind it.",
      level: "beginner",
    },
    {
      question: "When would you choose least-connections over round-robin?",
      answer: "When request costs vary widely or servers differ in speed. Round-robin ignores how busy a server is, so a server that received several slow requests keeps receiving new ones. Least-connections routes to whichever has the fewest in-flight requests, which adapts automatically. For many independent LB nodes, power-of-two-choices gives similar benefits without needing a global view.",
      level: "intermediate",
    },
    {
      question: "How would you deploy a new version with zero downtime behind a load balancer?",
      answer: "Rolling or blue-green deploy: bring up new instances, wait until readiness checks pass, register them (with slow start), then deregister old instances with connection draining so in-flight requests finish before shutdown. For risk control, use weighted routing to send a small percentage to the new version first (canary), watch error rates and latency, then shift the rest.",
      level: "intermediate",
    },
    {
      question: "How do large L4 load balancers like Maglev avoid being a bottleneck or single point of failure?",
      answer: "They run many LB nodes advertising the same virtual IP via anycast/BGP, and routers spread flows across them with ECMP. Each node picks a backend with consistent hashing on the flow 5-tuple, so all nodes agree without shared state and a node failure only moves the flows it was handling. Direct server return lets responses bypass the LB entirely, so it handles only the (small) inbound traffic.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "rr-healthy",
      title: "Round-robin over healthy backends",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `roundRobinPicks(backends, count)` that returns an array of `count` backend names chosen by round-robin, **skipping** backends whose `healthy` is `false`. The rotation index advances over the full list (healthy or not). If no backend is healthy, every pick is `null`.",
      requirements: ["Keep a rotating index over the full list", "Skip unhealthy backends", "Return null picks when none are healthy"],
      input: "roundRobinPicks([{ name: 'a', healthy: true }, { name: 'b', healthy: false }, { name: 'c', healthy: true }], 4)",
      expectedOutput: "[ 'a', 'c', 'a', 'c' ]",
      starter: `function roundRobinPicks(backends, count) {
  const picks = [];
  return picks;
}
`,
      hints: [
        "Keep `let index = 0` outside the loop that produces picks.",
        "For each pick, try up to `backends.length` positions, incrementing `index` each time, and stop at the first healthy one.",
        "If none of the tries found a healthy backend, push `null`.",
      ],
      tests: [
        { description: "all healthy cycles in order", call: "roundRobinPicks([{ name: 'a', healthy: true }, { name: 'b', healthy: true }], 3)", expected: ["a", "b", "a"] },
        { description: "skips the unhealthy backend", call: "roundRobinPicks([{ name: 'a', healthy: true }, { name: 'b', healthy: false }, { name: 'c', healthy: true }], 4)", expected: ["a", "c", "a", "c"] },
        { description: "no healthy backends", call: "roundRobinPicks([{ name: 'a', healthy: false }], 2)", expected: [null, null] },
        { description: "only the last is healthy", call: "roundRobinPicks([{ name: 'a', healthy: false }, { name: 'b', healthy: false }, { name: 'c', healthy: true }], 2)", expected: ["c", "c"], hidden: true },
      ],
      solution: `function roundRobinPicks(backends, count) {
  const picks = [];
  let index = 0;
  for (let p = 0; p < count; p++) {
    let chosen = null;
    for (let tries = 0; tries < backends.length; tries++) {
      const b = backends[index % backends.length];
      index++;
      if (b.healthy) { chosen = b.name; break; }
    }
    picks.push(chosen);
  }
  return picks;
}`,
      explanation: "The index walks the whole list so the rotation stays fair when a backend returns to health. Bounding the inner loop by the list length guarantees termination when every backend is down; a real LB would then return 503 Service Unavailable instead of hanging.",
    },
    {
      kind: "code",
      id: "least-connections-sim",
      title: "Least-connections assignment",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `leastConnections(serverNames, events)`. Events are processed in order: `{ type: 'start', id }` assigns request `id` to the server with the fewest **active** requests (ties: earliest in `serverNames`); `{ type: 'end', id }` finishes that request, decrementing its server's count. Return an object mapping each request id to its server name.",
      requirements: ["Track active counts per server", "Break ties by server order", "Decrement on end events"],
      input: "leastConnections(['s1', 's2'], [{ type: 'start', id: 'r1' }, { type: 'start', id: 'r2' }, { type: 'end', id: 'r1' }, { type: 'start', id: 'r3' }])",
      expectedOutput: "{ r1: 's1', r2: 's2', r3: 's1' }",
      starter: `function leastConnections(serverNames, events) {
  const assignment = {};
  return assignment;
}
`,
      hints: [
        "Keep `const active = {}` with every server initialised to 0.",
        "For a start event, loop over `serverNames` and keep the first one with the smallest count (use `<`, not `<=`).",
        "For an end event, look up `assignment[id]` and decrement that server.",
      ],
      tests: [
        { description: "freed server is reused", call: "leastConnections(['s1', 's2'], [{ type: 'start', id: 'r1' }, { type: 'start', id: 'r2' }, { type: 'end', id: 'r1' }, { type: 'start', id: 'r3' }])", expected: { r1: "s1", r2: "s2", r3: "s1" } },
        { description: "spreads across three servers", call: "leastConnections(['a', 'b', 'c'], [{ type: 'start', id: '1' }, { type: 'start', id: '2' }, { type: 'start', id: '3' }, { type: 'start', id: '4' }])", expected: { "1": "a", "2": "b", "3": "c", "4": "a" } },
        { description: "long request keeps its server busy", call: "leastConnections(['a', 'b'], [{ type: 'start', id: 'slow' }, { type: 'start', id: 'x' }, { type: 'end', id: 'x' }, { type: 'start', id: 'y' }, { type: 'end', id: 'y' }, { type: 'start', id: 'z' }])", expected: { slow: "a", x: "b", y: "b", z: "b" }, hidden: true },
      ],
      solution: `function leastConnections(serverNames, events) {
  const assignment = {};
  const active = {};
  for (const name of serverNames) active[name] = 0;
  for (const event of events) {
    if (event.type === "start") {
      let best = serverNames[0];
      for (const name of serverNames) {
        if (active[name] < active[best]) best = name;
      }
      active[best]++;
      assignment[event.id] = best;
    } else {
      active[assignment[event.id]]--;
    }
  }
  return assignment;
}`,
      explanation: "The hidden test shows the algorithm's strength: the long-running `slow` request keeps server `a` busy, so every subsequent short request goes to `b`. Round-robin would have alternated blindly and stacked work on `a`.",
    },
    {
      kind: "code",
      id: "smooth-wrr",
      title: "Smooth weighted round-robin",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `smoothWeightedPicks(weights, count)` where `weights` is an object like `{ a: 5, b: 1, c: 1 }`. Return `count` picks using the NGINX smooth weighted algorithm: every pick, add each server's weight to its `current`; choose the server with the highest `current` (ties: the first in object key order); subtract the total weight from the chosen server's `current`.",
      requirements: ["All `current` values start at 0", "Ties go to the earliest server in key order", "Over a full cycle each server is picked exactly `weight` times"],
      input: "smoothWeightedPicks({ a: 5, b: 1, c: 1 }, 7)",
      expectedOutput: "[ 'a', 'a', 'b', 'a', 'c', 'a', 'a' ]",
      starter: `function smoothWeightedPicks(weights, count) {
  const names = Object.keys(weights);
  const picks = [];
  for (let i = 0; i < count; i++) picks.push(names[i % names.length]);
  return picks;
}
`,
      hints: [
        "Build `const current = {}` with every name at 0 and compute `total` once.",
        "Each pick: loop names, `current[n] += weights[n]`, track the max using strict `>` so the first wins ties.",
        "After choosing, `current[best] -= total`.",
      ],
      tests: [
        { description: "classic 5/1/1 sequence", call: "smoothWeightedPicks({ a: 5, b: 1, c: 1 }, 7)", expected: ["a", "a", "b", "a", "c", "a", "a"] },
        { description: "equal weights behave like round-robin", call: "smoothWeightedPicks({ x: 1, y: 1, z: 1 }, 4)", expected: ["x", "y", "z", "x"] },
        { description: "2/1 interleaves", call: "smoothWeightedPicks({ big: 2, small: 1 }, 6)", expected: ["big", "small", "big", "big", "small", "big"] },
        { description: "counts match weights over a cycle", call: "(() => { const c = {}; for (const p of smoothWeightedPicks({ a: 3, b: 2, c: 5 }, 10)) c[p] = (c[p] || 0) + 1; return c; })()", expected: { c: 5, a: 3, b: 2 }, hidden: true },
      ],
      solution: `function smoothWeightedPicks(weights, count) {
  const names = Object.keys(weights);
  const total = names.reduce((sum, n) => sum + weights[n], 0);
  const current = {};
  for (const n of names) current[n] = 0;
  const picks = [];
  for (let i = 0; i < count; i++) {
    let best = null;
    for (const n of names) {
      current[n] += weights[n];
      if (best === null || current[n] > current[best]) best = n;
    }
    current[best] -= total;
    picks.push(best);
  }
  return picks;
}`,
      explanation: "The sum of all `current` values is always zero after a pick (the total weight is added, then subtracted from one server), so the values stay bounded. A server with a larger weight accumulates credit faster and is chosen more often, but after each pick it pays back the total, which pushes it behind the others briefly. That is what interleaves the picks and avoids bursts.",
    },
  ],

  quiz: [
    {
      id: "q-l4-l7",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "You need to route `/api/*` to one service and `/images/*` to another. Which load balancer type do you need?",
      options: ["L4 (TCP)", "L7 (HTTP)", "DNS round-robin", "Either L4 or L7"],
      answer: 1,
      explanation: "Path-based routing requires reading the HTTP request, which only an L7 balancer does.",
    },
    {
      id: "q-swrr-output",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "Using smooth weighted round-robin with weights `{ a: 2, b: 1 }`, what are the first three picks?",
      options: ["a a b", "a b a", "b a a", "a b b"],
      answer: 1,
      explanation: "Pick 1: currents a=2, b=1 → a (a becomes −1). Pick 2: a=1, b=2 → b (b becomes −1). Pick 3: a=3, b=0 → a (a becomes 0). Result: a b a.",
    },
    {
      id: "q-grpc",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A gRPC service behind an L4 load balancer shows one backend at 95% CPU and others idle. Why?",
      options: ["gRPC does not support load balancing", "HTTP/2 multiplexes many requests over one connection, which L4 pins to one backend", "The health check interval is too long", "Round-robin is broken"],
      answer: 1,
      explanation: "L4 balancers pick a backend per connection. A few long-lived HTTP/2 connections carry all requests, so load cannot spread. Use L7 or client-side balancing.",
    },
    {
      id: "q-health",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Health checks should fail whenever any downstream dependency (database, third-party API) is slow.",
      answer: false,
      explanation: "Deep dependency checks make all instances fail together, so the LB removes the entire fleet. Health checks should reflect whether *this* instance can serve; dependency issues are handled by timeouts, circuit breakers and degraded responses.",
    },
    {
      id: "q-p2c",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about power-of-two-choices are true? (Select all that apply)",
      options: ["It samples two backends and sends to the less loaded", "It needs a global, perfectly consistent view of all backend loads", "Its maximum load is far lower than purely random selection", "It works well with many independent load balancer nodes"],
      answers: [0, 2, 3],
      explanation: "P2C needs only the load of two sampled backends, which is why it works well across many independent LB nodes, and it dramatically reduces the maximum load compared with random selection.",
    },
  ],

  recap: [
    "A load balancer distributes traffic, removes unhealthy instances and provides one stable entry point.",
    "L4 balances connections by IP/port; L7 parses HTTP and balances per request with content-based routing.",
    "Round-robin suits uniform work; least-connections and power-of-two-choices adapt to uneven request costs.",
    "Smooth weighted round-robin interleaves picks proportionally to weight (useful for canaries and mixed hardware).",
    "Use readiness checks with thresholds, connection draining and slow start; avoid deep dependency checks.",
    "The LB must itself be redundant: managed multi-zone LBs, active-passive pairs, DNS or anycast.",
  ],

  flashcards: [
    { id: "fc-lb", kind: "definition", front: "Three jobs of a load balancer?", back: "Distribute traffic, manage health (eject/restore backends), provide a stable entry point." },
    { id: "fc-l4l7", kind: "concept", front: "L4 vs L7 balancing unit?", back: "L4 balances **connections**; L7 balances **requests**." },
    { id: "fc-p2c", kind: "concept", front: "Power of two choices?", back: "Pick two random backends, send to the less loaded. Near-optimal balance with local information." },
    { id: "fc-swrr", kind: "syntax", front: "Smooth weighted RR step?", back: "All: `current += weight`; pick max `current`; chosen: `current -= totalWeight`." },
    { id: "fc-drain", kind: "interview", front: "What is connection draining?", back: "Stop sending new requests to an instance being removed while letting in-flight requests finish." },
  ],

  references: [
    { label: "NGINX: HTTP load balancing", url: "https://docs.nginx.com/nginx/admin-guide/load-balancer/http-load-balancer/" },
    { label: "Envoy: Load balancing overview", url: "https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/load_balancing/overview" },
    { label: "AWS Elastic Load Balancing: How it works", url: "https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html" },
    { label: "Maglev: A Fast and Reliable Software Network Load Balancer (Google)", url: "https://research.google/pubs/maglev-a-fast-and-reliable-software-network-load-balancer/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: Availability and reliability                                     */
/* -------------------------------------------------------------------------- */

const availabilityReliability: Lesson = {
  slug: "availability-and-reliability",
  title: "Availability, Reliability and Redundancy",
  level: "intermediate",
  minutes: 40,
  summary: "Quantify availability in nines, compute the availability of serial and parallel systems, relate MTBF and MTTR, and choose redundancy patterns (N+1, active-active, active-passive) that actually improve uptime.",
  objectives: [
    "Distinguish availability, reliability and durability",
    "Convert availability percentages into allowed downtime",
    "Compute availability of components in series and in parallel",
    "Use MTBF and MTTR to reason about availability",
    "Choose between N+1, active-passive and active-active redundancy",
  ],
  keyConcepts: ["Availability", "Reliability", "Durability", "Nines", "Serial vs parallel composition", "MTBF", "MTTR", "Redundancy", "Single point of failure", "Correlated failure"],

  what: `**Availability** is the fraction of time a system is able to serve requests correctly. It is usually written as a percentage or as "nines": 99.9% is *three nines*.

**Reliability** is the probability that a system performs correctly over a period without failure. A system that crashes for one second every hour has excellent availability (99.97%) but poor reliability (it fails 24 times a day).

**Durability** is the probability that stored data is not lost. Amazon S3 is designed for 99.999999999% (eleven nines) durability of objects over a year, while its availability target is far lower (99.99% for S3 Standard): data may be briefly unreachable but is very unlikely to be lost.

All three are improved by **redundancy**: having more than one of each critical component so a single failure does not stop the service.`,

  why: `Every component fails eventually: disks, servers, network links, whole data centres, and (most often) deploys and configuration changes.

- Availability targets decide architecture: 99% allows 3.65 days of downtime per year and can run on one server; 99.99% allows under an hour and needs multi-zone redundancy and automated failover.
- Dependencies multiply: a request that passes through five 99.9% services is at best ~99.5% available.
- Redundancy is only useful if failures are **independent**: two replicas in the same rack, on the same power feed, running the same buggy config, fail together.
- Durability matters separately: losing customer data is usually far worse than a short outage.`,

  how: `**Nines and downtime.** Allowed downtime = \`(1 − availability) × period\`.

| Availability | Per year | Per 30-day month |
|---|---|---|
| 99% | 3.65 days | 7.2 hours |
| 99.9% | 8.76 hours | 43.2 minutes |
| 99.95% | 4.38 hours | 21.6 minutes |
| 99.99% | 52.6 minutes | 4.32 minutes |
| 99.999% | 5.26 minutes | 25.9 seconds |

**Serial composition.** If a request needs components A *and* B, both must be up: \`A_total = A₁ × A₂ × … × Aₙ\`. Availability only gets worse as you add serial dependencies.

**Parallel composition.** If any one of N redundant replicas can serve, the system fails only when all fail: \`A_total = 1 − (1 − A₁)(1 − A₂)…(1 − Aₙ)\`. Two independent 99% replicas give 99.99%.

**MTBF and MTTR.** For a repairable component, \`availability = MTBF / (MTBF + MTTR)\`, where MTBF is mean time between failures and MTTR mean time to repair (detect + diagnose + fix + recover). Halving MTTR improves availability as much as doubling MTBF, and is usually much cheaper: better monitoring, automated failover, fast rollback.`,

  subtopics: [
    {
      title: "Availability vs reliability vs durability",
      body: `- **Availability:** *is it up right now?* Measured as uptime fraction or successful-request ratio.
- **Reliability:** *does it keep working without failing?* Measured as MTBF or probability of failure-free operation over time.
- **Durability:** *is the data still there?* Measured as probability of not losing an object per year.

Many teams measure availability as the **ratio of successful requests** (non-5xx within the latency SLO) rather than wall-clock uptime, because partial outages (one region, one endpoint) matter in proportion to the users they affect.`,
    },
    {
      title: "Serial and parallel composition",
      body: `A typical request path is a **chain** (LB → API → database), and each link may be a **group** of replicas:

\`\`\`text
          ┌─ API-1 (99.9%) ─┐
LB 99.99% ┤                 ├── DB primary+standby (99.95%)
          └─ API-2 (99.9%) ─┘

API pair:  1 − (0.001)²            = 0.999999
Total:     0.9999 × 0.999999 × 0.9995 ≈ 0.99940  (≈ 99.94%)
\`\`\`

Two lessons: the weakest serial component dominates (here the database), and adding replicas to a component that is already highly available barely helps. Spend redundancy where availability is lowest.`,
    },
    {
      title: "MTBF, MTTR and why recovery speed matters",
      body: `\`A = MTBF / (MTBF + MTTR)\`. A service that fails once a month (MTBF ≈ 720 h):

| MTTR | Availability |
|---|---|
| 4 hours | 99.45% |
| 1 hour | 99.86% |
| 5 minutes | 99.99% |

MTTR breaks down into **time to detect** (alerting), **time to mitigate** (rollback, failover, traffic shift) and **time to fully repair**. Mature teams optimise mitigation: roll back first, investigate later. Automated failover can bring MTTR for common failures down to seconds.`,
    },
    {
      title: "Redundancy patterns",
      body: `- **N+1 (or N+2):** run one (or two) more instances than needed for peak, so one failure (or one failure during maintenance) keeps full capacity.
- **Active-passive (hot/warm/cold standby):** a standby takes over when the primary fails. Simple for stateful systems (database primary + standby), but failover takes time and the standby's capacity sits idle.
- **Active-active:** all replicas serve traffic. No failover delay and no idle capacity, but each must have headroom to absorb a failed peer's load, and stateful active-active (multi-writer) needs conflict resolution.
- **Failure domains:** spread replicas across racks, availability zones and regions so a single power, network or zone failure does not take out every copy.

> [!WARNING]
> Redundancy does not protect against **correlated** failures: a bad config pushed to all replicas, a shared dependency (DNS, auth service), or a bug triggered by the same input. Staged rollouts, cell-based architecture and blast-radius limits address these.`,
    },
    {
      title: "Durability",
      body: `Durability comes from keeping **multiple independent copies** and repairing lost ones quickly:

- **Replication** across disks, machines and zones (3 copies is common).
- **Erasure coding** (e.g. 10 data + 4 parity fragments) gives similar durability with less storage overhead than full copies.
- **Fast re-replication**: the risk window is the time between losing one copy and rebuilding it.
- **Backups and point-in-time recovery** protect against *logical* loss (a \`DELETE\` without \`WHERE\`, ransomware), which replication faithfully copies.

Durability guarantees should be tied to the write path: a write is durable only once it has been acknowledged by enough replicas (or fsynced) *before* the client is told "OK".`,
    },
  ],

  syntax: {
    body: "The four formulas used in every availability calculation:",
    code: {
      language: "javascript",
      code: `const serial = (parts) => parts.reduce((a, p) => a * p, 1);
const parallel = (parts) => 1 - parts.reduce((a, p) => a * (1 - p), 1);
const fromMtbf = (mtbfHours, mttrHours) => mtbfHours / (mtbfHours + mttrHours);
const downtimeMinutesPerYear = (availability) => (1 - availability) * 365 * 24 * 60;`,
    },
  },

  examples: [
    {
      id: "nines-table",
      title: "Turning nines into a downtime budget",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const MINUTES_PER_YEAR = 365 * 24 * 60;
const MINUTES_PER_MONTH = 30 * 24 * 60;

for (const a of [0.99, 0.999, 0.9999, 0.99999]) {
  const yearMin = (1 - a) * MINUTES_PER_YEAR;
  const monthMin = (1 - a) * MINUTES_PER_MONTH;
  console.log((a * 100).toFixed(3) + "%: " + yearMin.toFixed(1) + " min/year, "
    + monthMin.toFixed(2) + " min/month");
}`,
      expectedOutput: `99.000%: 5256.0 min/year, 432.00 min/month
99.900%: 525.6 min/year, 43.20 min/month
99.990%: 52.6 min/year, 4.32 min/month
99.999%: 5.3 min/year, 0.43 min/month`,
      explanation: "Each extra nine cuts allowed downtime by 10×. At four nines you have about 4 minutes a month: less than the time it takes a human to get paged, open a laptop and roll back. That is why 99.99% and above require automated detection and failover, not heroics.",
    },
    {
      id: "serial-parallel",
      title: "Serial vs parallel composition",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const serial = (parts) => parts.reduce((acc, p) => acc * p, 1);
const parallel = (parts) => 1 - parts.reduce((acc, p) => acc * (1 - p), 1);
const pct = (a) => (a * 100).toFixed(4) + "%";

// A request touches five services in a chain, each 99.9%
console.log("5 services in series:", pct(serial([0.999, 0.999, 0.999, 0.999, 0.999])));

// One 99% server vs two or three independent replicas
console.log("1 replica:", pct(0.99));
console.log("2 replicas:", pct(parallel([0.99, 0.99])));
console.log("3 replicas:", pct(parallel([0.99, 0.99, 0.99])));

// Full path: LB -> API pair -> DB (primary + standby with 99.95% failover)
const total = serial([0.9999, parallel([0.999, 0.999]), 0.9995]);
console.log("LB + API pair + DB:", pct(total));`,
      expectedOutput: `5 services in series: 99.5010%
1 replica: 99.0000%
2 replicas: 99.9900%
3 replicas: 99.9999%
LB + API pair + DB: 99.9399%`,
      explanation: "Every serial dependency multiplies in, so a chain of five 99.9% services is only ~99.5%. Parallel replicas multiply *unavailability*: two 99% replicas fail together only 0.01% of the time, assuming independent failures. In the full path, the database is the weakest link; adding a third API replica would change almost nothing.",
    },
    {
      id: "mtbf-mttr",
      title: "MTTR is the cheapest lever",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const availability = (mtbfHours, mttrHours) => mtbfHours / (mtbfHours + mttrHours);
const pct = (a) => (a * 100).toFixed(3) + "%";

const mtbf = 720; // fails about once every 30 days
for (const [label, mttr] of [["manual fix, 4 h", 4], ["on-call rollback, 1 h", 1], ["auto-rollback, 5 min", 5 / 60]]) {
  console.log(label.padEnd(22) + pct(availability(mtbf, mttr)));
}

// Doubling MTBF (fewer failures) vs halving MTTR give the same result:
console.log("MTBF x2:", pct(availability(1440, 4)), "| MTTR /2:", pct(availability(720, 2)));`,
      expectedOutput: `manual fix, 4 h       99.448%
on-call rollback, 1 h 99.861%
auto-rollback, 5 min  99.988%
MTBF x2: 99.723% | MTTR /2: 99.723%`,
      explanation: "With the same failure rate, recovering in 5 minutes instead of 4 hours moves the service from two nines to nearly four. Mathematically, doubling MTBF and halving MTTR are equivalent, but making failures rarer is often hard (complex systems, frequent changes) while making recovery faster (alerting, automated rollback, failover) is a well-understood engineering investment.",
    },
    {
      id: "correlated-failure",
      title: "Real-world: replicas in one zone vs across zones",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Each instance: 99.5% available on its own.
// Each availability zone: 99.9% available (power, network, cooling).
const instance = 0.995;
const zone = 0.999;
const parallel = (parts) => 1 - parts.reduce((acc, p) => acc * (1 - p), 1);
const pct = (a) => (a * 100).toFixed(5) + "%";

// Three instances, all in ONE zone: the zone is a shared (serial) dependency.
const sameZone = zone * parallel([instance, instance, instance]);

// Three instances in THREE zones: each "instance in its zone" is independent.
const perZone = zone * instance;
const multiZone = parallel([perZone, perZone, perZone]);

console.log("3 replicas, 1 zone: ", pct(sameZone));
console.log("3 replicas, 3 zones:", pct(multiZone));`,
      expectedOutput: `3 replicas, 1 zone:  99.89999%
3 replicas, 3 zones: 99.99998%`,
      explanation: "Three replicas in one zone can never beat the zone's own 99.9%: the zone is a serial dependency hiding behind the apparent redundancy. Spreading the same three replicas across zones removes that shared failure domain. This is the reason cloud providers' higher SLAs require multi-zone deployments, and why correlated failures (shared config, shared dependency) must be considered explicitly.",
    },
  ],

  internals: `### Measuring availability in practice

- **Time-based:** fraction of minutes in which a synthetic probe succeeded. Simple, but a 30-second outage and a 59-second outage both count as "one bad minute".
- **Request-based:** \`good requests / total requests\` over a window (e.g. 28 days), where "good" means non-5xx and within the latency threshold. This weights outages by how many users they hurt and is the basis of most SLOs.

### Failover mechanics and their hidden downtime

Active-passive failover involves: detecting the failure (missed heartbeats over a timeout, say 10–30 s), deciding (avoiding *split brain*, where both nodes believe they are primary; usually solved with a quorum or a lease), promoting the standby, and redirecting clients (DNS update, virtual IP move, or a proxy config change). Managed databases typically fail over in 30–120 seconds. Each step adds to MTTR, and a failover that has never been tested often fails when needed.

### Why the math is optimistic

The formulas assume **independent** failures and **instant** failover. In reality, failures correlate (same software version, same dependency, a regional event), detection takes time, and overloaded survivors may fail when a peer's traffic shifts to them (*cascading failure*). Treat computed availability as an upper bound and validate it with game days and chaos experiments.

> [!NOTE]
> Cloud provider SLAs are **compensation** commitments (service credits), not engineering guarantees. Design from your own measured dependency availability and failure modes, not from the SLA page.`,

  mistakes: [
    {
      title: "Adding replicas in the same failure domain",
      explanation: "Three servers in one rack, one zone or behind one switch share a single point of failure. Spread replicas across zones and verify that their dependencies (database, cache, DNS) are also redundant.",
    },
    {
      title: "Ignoring serial dependencies",
      explanation: "Promising 99.99% for a service that synchronously calls a 99.9% third-party API is impossible. Either make the dependency asynchronous or optional (degrade gracefully), add a fallback, or set your SLO below the dependency's.",
      wrong: { language: "javascript", code: `// 99.99% target, but every request blocks on a 99.9% recommendation service\nconst recs = await recommendations.get(userId);\nreturn render(page, recs);` },
      right: { language: "javascript", code: `// Degrade gracefully: the page still renders if recommendations fail\nconst recs = await withTimeout(recommendations.get(userId), 150).catch(() => []);\nreturn render(page, recs);` },
    },
    {
      title: "Treating replication as backup",
      explanation: "Replication copies every change, including accidental deletes and corruption, to all replicas within milliseconds. You still need point-in-time backups, tested restores and retention policies for durability against logical errors.",
    },
    {
      title: "Never testing failover",
      explanation: "An untested standby often has stale config, missing permissions or insufficient capacity. Run regular failover drills (game days) so the path that matters during an incident is exercised in calm conditions.",
    },
  ],

  bestPractices: [
    "Define availability per user-facing operation as a request-based SLO, and derive per-dependency targets from it.",
    "Remove single points of failure in every tier, including load balancers, DNS, databases and secrets/config stores.",
    "Spread replicas across failure domains (zones, and regions for the highest targets).",
    "Invest in MTTR: fast detection, automated rollback, automated failover and practised runbooks.",
    "Make non-critical dependencies optional with timeouts and fallbacks so they cannot reduce core availability.",
    "Keep backups separate from replication, and test restores regularly.",
  ],

  interview: [
    {
      question: "What is the difference between availability and durability? Give an example.",
      answer: "Availability is whether the system can serve requests now; durability is whether stored data survives. S3 Standard targets 99.99% availability but is designed for 11 nines of durability: during an outage your object may be temporarily unreachable, but it is almost never lost. A cache can be highly available yet have no durability at all.",
      level: "beginner",
    },
    {
      question: "A request passes through an API gateway (99.99%), an auth service (99.9%) and an order service with two independent replicas (99.5% each). What is the end-to-end availability?",
      answer: "Order pair: 1 − 0.005² = 0.999975. Serial: 0.9999 × 0.999 × 0.999975 ≈ 0.998875, about 99.89%. The auth service dominates; improving it (replicas across zones, caching auth decisions) would help far more than another order-service replica.",
      level: "intermediate",
    },
    {
      question: "Active-active vs active-passive: what are the trade-offs?",
      answer: "Active-passive keeps a standby that takes over on failure: simpler for stateful systems (single writer, no conflicts) but failover takes time (detection + promotion + redirect) and the standby's capacity is idle. Active-active serves from all replicas: no failover gap and better capacity use, but every node must have headroom to absorb a failed peer's share, and multi-writer state needs conflict resolution or partitioned ownership. Stateless tiers are almost always active-active; databases are commonly active-passive.",
      level: "intermediate",
    },
    {
      question: "Why might adding redundancy fail to improve availability in practice?",
      answer: "Because failures are often correlated: the same bad deploy or config reaches every replica, replicas share a dependency (DNS, auth, a database), a regional event takes out co-located copies, or failover itself is slow, untested or causes split brain. Survivors may also overload when traffic shifts (cascading failure). Mitigations: staged rollouts, cell-based isolation, independent failure domains, load shedding and regular failover testing.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "availability-tree",
      title: "Availability of a nested architecture",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `availabilityOf(node)` where `node` is either a number (a component's availability) or an object `{ serial: [...] }` or `{ parallel: [...] }` whose items are nodes. Serial multiplies availabilities; parallel is `1 − Π(1 − a)`. Return the result **rounded to 6 decimal places** (as a number). Round only the final result.",
      requirements: ["Support arbitrary nesting (recursion)", "Implement serial and parallel formulas", "Round only at the top level to 6 decimals"],
      input: "availabilityOf({ serial: [0.9999, { parallel: [0.999, 0.999] }, 0.9995] })",
      expectedOutput: "0.999399",
      starter: `function availabilityOf(node) {
  return 1;
}
`,
      hints: [
        "Write an inner recursive function `calc(node)` that returns an unrounded number.",
        "If `typeof node === 'number'` return it; if `node.serial`, multiply `calc` of each child; if `node.parallel`, compute `1 - product(1 - calc(child))`.",
        "Round once: `Math.round(calc(node) * 1e6) / 1e6`.",
      ],
      tests: [
        { description: "single component", call: "availabilityOf(0.99)", expected: 0.99 },
        { description: "two in series", call: "availabilityOf({ serial: [0.99, 0.99] })", expected: 0.9801 },
        { description: "two in parallel", call: "availabilityOf({ parallel: [0.99, 0.99] })", expected: 0.9999 },
        { description: "LB + API pair + DB", call: "availabilityOf({ serial: [0.9999, { parallel: [0.999, 0.999] }, 0.9995] })", expected: 0.999399 },
        { description: "two regions, each a serial stack", call: "availabilityOf({ parallel: [{ serial: [0.999, 0.995] }, { serial: [0.999, 0.995] }] })", expected: 0.999964, hidden: true },
      ],
      solution: `function availabilityOf(node) {
  function calc(n) {
    if (typeof n === "number") return n;
    if (n.serial) return n.serial.reduce((acc, child) => acc * calc(child), 1);
    return 1 - n.parallel.reduce((acc, child) => acc * (1 - calc(child)), 1);
  }
  return Math.round(calc(node) * 1e6) / 1e6;
}`,
      explanation: "Real architectures are trees of serial chains and redundant groups, so a recursive evaluator mirrors the diagram directly. The two-region case shows the power of redundancy at the top: each region alone is ~99.4%, but two independent regions together reach ~99.996%. Rounding only once avoids compounding rounding error across levels.",
    },
    {
      kind: "code",
      id: "downtime-budget",
      title: "Downtime budget and required MTTR",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write two functions:\n\n- `downtimeMinutes(availability, days)`: allowed downtime in minutes over `days` days, rounded to 1 decimal.\n- `maxMttrMinutes(availability, failuresPerMonth)`: the largest average repair time (minutes, rounded down to an integer) that still meets `availability` over a 30-day month with that many failures.",
      requirements: ["Use 1,440 minutes per day", "Round downtime to 1 decimal", "Divide the monthly budget by the number of failures and floor it"],
      input: "maxMttrMinutes(0.999, 4)",
      expectedOutput: "10",
      starter: `function downtimeMinutes(availability, days) {
  return 0;
}

function maxMttrMinutes(availability, failuresPerMonth) {
  return 0;
}
`,
      hints: [
        "Budget = `(1 - availability) * days * 1440`.",
        "Round to 1 decimal with `Math.round(x * 10) / 10`.",
        "For MTTR: `Math.floor(budgetFor30Days / failuresPerMonth)`.",
      ],
      tests: [
        { description: "99.9% over 30 days", call: "downtimeMinutes(0.999, 30)", expected: 43.2 },
        { description: "99.99% over a year", call: "downtimeMinutes(0.9999, 365)", expected: 52.6 },
        { description: "4 failures/month at 99.9%", call: "maxMttrMinutes(0.999, 4)", expected: 10 },
        { description: "2 failures/month at 99.99%", call: "maxMttrMinutes(0.9999, 2)", expected: 2, hidden: true },
      ],
      solution: `function downtimeMinutes(availability, days) {
  return Math.round((1 - availability) * days * 1440 * 10) / 10;
}

function maxMttrMinutes(availability, failuresPerMonth) {
  const budget = (1 - availability) * 30 * 1440;
  return Math.floor(budget / failuresPerMonth);
}`,
      explanation: "This is how SLOs become operational requirements. At 99.99% with two incidents a month, each must be fully mitigated within about 2 minutes, which rules out manual intervention and forces automated detection and rollback or failover. At 99.9% with four incidents, a human on-call response of ~10 minutes is feasible.",
    },
    {
      kind: "self-check",
      id: "remove-spofs",
      title: "Find and remove single points of failure",
      difficulty: "medium",
      language: "text",
      prompt: "An e-commerce site runs: one NGINX VM → three app servers (all in zone A) → one PostgreSQL VM with nightly backups to the same VM's disk → one Redis instance holding sessions. Payments call a third-party API synchronously. Identify every single point of failure and correlated-failure risk, propose a redundant design, and estimate availability before and after (state your per-component assumptions).",
      requirements: ["List each SPOF and correlated risk", "Propose a fix for each", "Compute before/after availability with stated assumptions"],
      hints: [
        "Look for components with only one instance and for shared failure domains (zone A, the DB disk).",
        "Backups on the same disk are not backups. Sessions in one Redis is a SPOF for login state.",
        "Model the old path as serial; model replicas across zones as parallel groups.",
      ],
      checklist: [
        "Identifies the single NGINX VM, single PostgreSQL VM, single Redis and the single zone as SPOFs",
        "Identifies backups on the same disk as a durability risk (not real backups)",
        "Proposes a managed multi-zone LB (or an active-passive pair with a floating IP)",
        "Proposes app servers spread across at least two zones",
        "Proposes a PostgreSQL primary + synchronous or semi-synchronous standby in another zone with automated failover, and off-host backups with point-in-time recovery",
        "Proposes replicated Redis (or signed-token sessions) for session state",
        "Makes the payment call resilient (timeouts, retries with idempotency keys, or async with order status), noting it is still a serial dependency for checkout",
        "Shows before/after availability using serial and parallel formulas with stated assumptions",
      ],
      solution: `SPOFs: single NGINX VM; all app servers in zone A (zone is a shared failure domain); single PostgreSQL VM; backups stored on the DB VM's own disk (lost together with it); single Redis holding sessions; synchronous third-party payments (serial dependency).

Fixes: managed L7 LB across zones; app servers in 3 zones (N+1 so any 2 zones carry peak); PostgreSQL primary + standby in another zone with automated failover, WAL archiving and daily snapshots to object storage in another region (PITR), restore tested monthly; Redis with a replica and automatic failover, or stateless signed sessions; payments: timeout + retry with idempotency key, and accept orders as "payment pending" if the provider is down.

Assumptions: VM 99.5%, zone 99.9%, managed LB 99.99%, managed DB with failover 99.95%, managed Redis 99.9%.
Before: LB 0.995 x zone 0.999 x apps (inside zone) ~1 x DB 0.995 x Redis 0.995 ≈ 0.984 (≈98.4%).
After: LB 0.9999 x apps across 3 zones (1-(1-0.999x0.995)^3 ≈ 0.99999) x DB 0.9995 x Redis 0.999 ≈ 0.9984 (≈99.84%), checkout additionally bounded by the payment provider's availability.`,
      explanation: "The exercise trains the habit of walking every tier and asking 'what if this one thing fails?', including failure domains (zones) and durability (backups) rather than just process counts. The numbers show the scale of the gain: removing SPOFs typically buys more than an order of magnitude less downtime.",
    },
  ],

  quiz: [
    {
      id: "q-nines-month",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "About how much downtime per 30-day month does 99.99% availability allow?",
      options: ["~43 minutes", "~4.3 minutes", "~26 seconds", "~7 hours"],
      answer: 1,
      explanation: "43,200 minutes × 0.0001 = 4.32 minutes.",
    },
    {
      id: "q-serial-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const serial = (p) => p.reduce((a, x) => a * x, 1);\nconsole.log(serial([0.99, 0.99, 0.99]).toFixed(4));` },
      options: ["0.9900", "0.9703", "0.9999", "2.9700"],
      answer: 1,
      explanation: "0.99³ = 0.970299, which rounds to 0.9703. Three 99% components in series give about 97% availability.",
    },
    {
      id: "q-parallel",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Two independent replicas are each 90% available. What is the availability of the pair (as a percentage, number only)?",
      accepted: ["99", "99%"],
      explanation: "1 − (0.1 × 0.1) = 0.99 = 99%.",
    },
    {
      id: "q-replication-backup",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A synchronous database replica in another zone removes the need for backups.",
      answer: false,
      explanation: "Replication protects against hardware and zone failure but copies logical errors (bad deletes, corruption) immediately. Backups with point-in-time recovery are still required.",
    },
    {
      id: "q-mttr",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A service fails about once a week and takes 2 hours to restore. Which change improves availability the most for the least effort, typically?",
      options: ["Rewrite the service to never fail", "Automated rollback and alerting that cut restore time to 5 minutes", "Add a second replica in the same rack", "Buy a bigger server"],
      answer: 1,
      explanation: "Availability = MTBF/(MTBF + MTTR). Cutting MTTR from 120 to 5 minutes raises availability from ~98.8% to ~99.95%. Same-rack replicas share failure domains; bigger servers do not prevent most failures.",
    },
    {
      id: "q-spof",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which of these are correlated-failure risks that extra replicas alone do **not** fix? (Select all that apply)",
      options: ["A bad configuration pushed to all replicas at once", "One server's disk failing", "All replicas depending on one DNS provider", "A bug triggered by a specific malformed request"],
      answers: [0, 2, 3],
      explanation: "A single disk failure is independent and is exactly what replicas protect against. Shared config, shared dependencies and deterministic bugs hit every replica together; they need staged rollouts, dependency redundancy and input validation.",
    },
  ],

  recap: [
    "Availability = fraction of time (or requests) served correctly; reliability = failure-free operation over time; durability = data not lost.",
    "Each nine cuts allowed downtime 10×: 99.9% ≈ 43 min/month, 99.99% ≈ 4.3 min/month.",
    "Serial: multiply availabilities. Parallel: 1 − product of unavailabilities. The weakest serial link dominates.",
    "Availability = MTBF / (MTBF + MTTR); faster recovery is usually the cheapest improvement.",
    "Use N+1, active-passive or active-active redundancy across independent failure domains.",
    "Redundancy does not fix correlated failures; replication does not replace backups.",
  ],

  flashcards: [
    { id: "fc-serial", kind: "syntax", front: "Availability of components in series?", back: "Product of availabilities: `A₁ × A₂ × … × Aₙ`." },
    { id: "fc-parallel", kind: "syntax", front: "Availability of N redundant replicas?", back: "`1 − (1 − A₁)(1 − A₂)…(1 − Aₙ)`." },
    { id: "fc-mtbf", kind: "concept", front: "Availability from MTBF and MTTR?", back: "`MTBF / (MTBF + MTTR)`." },
    { id: "fc-durability", kind: "definition", front: "Availability vs durability?", back: "Availability: can I reach it now? Durability: will the data still exist?" },
    { id: "fc-replica-backup", kind: "mistake", front: "Why is a replica not a backup?", back: "It replicates deletes and corruption instantly; backups preserve past states for recovery." },
  ],

  references: [
    { label: "Google SRE Book: Embracing Risk", url: "https://sre.google/sre-book/embracing-risk/" },
    { label: "AWS Well-Architected: Reliability pillar", url: "https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html" },
    { label: "Amazon S3: Data protection and durability", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/DataDurability.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const scalingAvailability: Module = {
  slug: "scaling-and-availability",
  title: "Scalability, Load Balancing and Availability",
  level: "intermediate",
  introduction: `This module covers how systems grow and how they stay up. You will compare scaling up with scaling out and learn what limits each, implement the load-balancing algorithms that spread traffic across instances, and quantify availability with nines, serial/parallel composition and MTBF/MTTR so redundancy goes where it actually helps.`,
  objectives: [
    "Choose between vertical and horizontal scaling and make services stateless",
    "Explain scaling limits with Amdahl's law and the Universal Scalability Law",
    "Implement and compare round-robin, least-connections, weighted and power-of-two-choices balancing",
    "Calculate end-to-end availability and design redundancy across failure domains",
  ],
  lessons: [scalability, loadBalancing, availabilityReliability],
  quiz: [
    {
      id: "m2-stateless",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the main prerequisite for scaling an application tier horizontally?",
      options: ["A NoSQL database", "Stateless instances", "Microservices", "Kubernetes"],
      answer: 1,
      explanation: "If any instance can serve any request, you can add, remove and replace instances behind a load balancer freely. The other options are neither necessary nor sufficient.",
    },
    {
      id: "m2-lb-algo",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your API mixes 10 ms lookups with 3 s report exports on the same pool. Which balancing algorithm keeps load most even?",
      options: ["Round-robin", "IP hash", "Least outstanding requests", "DNS round-robin"],
      answer: 2,
      explanation: "Least outstanding requests accounts for in-flight work, so servers busy with long exports receive fewer new requests.",
    },
    {
      id: "m2-availability",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A checkout path calls four services in series, each 99.9% available. What is the best possible checkout availability?",
      options: ["99.9%", "~99.6%", "~99.99%", "~96%"],
      answer: 1,
      explanation: "0.999⁴ ≈ 0.996. Serial dependencies multiply, so the path is less available than any single service.",
    },
    {
      id: "m2-usl",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "If a system has zero serial work and zero coordination cost, the USL predicts linear scaling.",
      answer: true,
      explanation: "With α = β = 0, C(N) = N: perfect linear scaling. Any contention or coherency cost bends the curve.",
    },
    {
      id: "m2-redundancy",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which practices improve availability? (Select all that apply)",
      options: ["Spreading replicas across availability zones", "Automated rollback on elevated error rates", "Adding more replicas in the same rack", "Making non-critical dependencies optional with timeouts and fallbacks"],
      answers: [0, 1, 3],
      explanation: "Independent failure domains, lower MTTR and fewer hard serial dependencies all raise availability. Same-rack replicas share power and network, so they add little.",
    },
  ],
  assignment: {
    title: "Scale and harden a single-server web app",
    brief: "You inherit a Node.js app running on one VM with in-memory sessions, local file uploads and a local PostgreSQL. Traffic is expected to grow 10× and the business wants 99.95% availability. Produce a scaling and availability plan, and prototype the load-balancing logic.",
    requirements: [
      "List every piece of instance-local state and how you will externalise it",
      "Draw the target architecture (as a markdown table or ASCII diagram) with load balancer, app tier across zones, database with standby, and session store",
      "Compute expected availability of the old and new architectures with stated per-component assumptions",
      "Implement a small JavaScript load balancer module offering round-robin, least-connections and smooth weighted round-robin, with health-check-based ejection",
      "Define health check, draining and autoscaling parameters (thresholds, intervals, min/max replicas)",
    ],
    acceptanceCriteria: [
      "No user-visible state remains on application instances",
      "Calculated availability of the new design meets or explains the gap to 99.95%",
      "The load balancer module passes tests showing unhealthy backends are skipped and weights are respected over a cycle",
      "The plan states how deploys happen without dropping in-flight requests",
    ],
    stretchGoals: ["Add power-of-two-choices with a seeded random generator and compare max load against random selection"],
  },
  summary: [
    "Scale stateful components up first and stateless tiers out; make instances stateless to enable scaling out.",
    "Scaling flattens (Amdahl) and can reverse (USL) when work is serial or coordination-heavy.",
    "Load balancers distribute traffic and eject unhealthy backends; pick the algorithm to match request-cost variance.",
    "Availability composes multiplicatively in series and via unavailability in parallel; MTTR is a powerful lever.",
    "Redundancy only helps across independent failure domains; replication is not a backup.",
  ],
};

export default scalingAvailability;
