import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: What is system design? Requirements and capacity estimation      */
/* -------------------------------------------------------------------------- */

const whatIsSystemDesign: Lesson = {
  slug: "what-is-system-design",
  title: "What Is System Design? Requirements and Back-of-the-Envelope Estimation",
  level: "beginner",
  minutes: 35,
  summary: "Learn what system design is, how to separate functional from non-functional requirements, and how to turn user numbers into QPS, storage and bandwidth estimates.",
  objectives: [
    "Define system design and the kinds of decisions it involves",
    "Separate functional requirements (what the system does) from non-functional requirements (how well it does it)",
    "Turn daily active users into average and peak requests per second",
    "Estimate storage and bandwidth with explicit, checkable assumptions",
  ],
  keyConcepts: ["Functional requirements", "Non-functional requirements", "SLOs", "QPS", "Peak factor", "Back-of-the-envelope estimation", "Powers of ten"],

  what: `**System design** is the process of choosing the components of a software system (clients, services, databases, caches, queues, CDNs), how they talk to each other, and where data lives, so that the system meets its requirements **at the scale and cost you expect**.

A design is a set of **trade-offs**, not a single correct answer. A chat app for 500 employees and a chat app for 500 million users have the same features but completely different architectures, because the numbers (requests per second, data volume, latency targets) are different.

Every design starts from two lists:

- **Functional requirements**: what the system must *do* ("users can send a message", "users can upload a photo").
- **Non-functional requirements**: how *well* it must do it ("p99 send latency under 200 ms", "99.95% availability", "messages are never lost").`,

  why: `Without explicit requirements and numbers, teams either **under-build** (the database melts on launch day) or **over-build** (a 40-service Kubernetes platform for 200 users). Both are expensive.

- Requirements tell you *which* problems are worth solving: strong consistency for payments, but eventual consistency is fine for like counts.
- Estimates tell you *whether* a simple design is enough: 50 writes per second fits on one PostgreSQL instance; 500,000 writes per second does not.
- In interviews and design reviews, a clear requirements list and a few honest numbers are what separate a structured design from a list of buzzwords.`,

  how: `A repeatable design process looks like this:

1. **Clarify scope.** List the core use cases and explicitly park the rest ("search is out of scope").
2. **Functional requirements.** Write them as user-visible actions: *create*, *read*, *update*, *notify*.
3. **Non-functional requirements.** Quantify them: availability (99.9%?), latency (p99 < 300 ms?), durability, consistency, compliance, cost.
4. **Estimate.** Convert users into traffic: \`QPS = DAU × actions per user per day ÷ 86,400\`. Multiply by a **peak factor** (2–10×). Estimate storage (\`writes/day × bytes per write × retention × replication\`) and bandwidth (\`QPS × payload size\`).
5. **API and data model.** Define the endpoints and entities that satisfy the functional requirements.
6. **High-level design.** Draw the boxes: clients → load balancer → services → caches/databases/queues.
7. **Deep dives.** Go deeper on the hardest part (hot keys, fan-out, consistency) and discuss bottlenecks, trade-offs and failure modes.

Estimates use round numbers on purpose: a day is ~10⁵ seconds (86,400), so 1 million requests per day is roughly 12 requests per second.`,

  subtopics: [
    {
      title: "Functional requirements",
      body: `Functional requirements describe **behaviour visible to a user or another system**. Good ones are concrete and testable:

- "A user can shorten a long URL and receives a 7-character code."
- "Opening a short URL redirects to the original within the expiry window."
- "The owner can see click counts per day."

Keep the list short (3–5 core features). Every feature you add multiplies the design surface. Explicitly naming what is **out of scope** (custom domains, analytics export) is part of the requirement work.`,
    },
    {
      title: "Non-functional requirements",
      body: `Non-functional requirements (NFRs, also called *quality attributes*) describe **how well** the system behaves. The common ones:

| NFR | Typical way to state it |
|---|---|
| Availability | 99.9% of minutes per month the API returns non-5xx |
| Latency | p99 of \`GET /feed\` under 250 ms |
| Throughput | Sustain 20k writes/s at peak |
| Durability | No acknowledged write is ever lost (RPO = 0) |
| Consistency | Reads after a write by the same user see the write |
| Scalability | Handle 10× traffic growth without redesign |
| Cost / compliance | Data stays in the EU; under $X per month |

NFRs drive architecture far more than features do. "Users can post a message" is the same feature at any scale; "p99 under 100 ms for 300 million users" forces caching, sharding and replication.

> [!TIP]
> Turn every adjective into a number. "Fast" becomes "p95 < 200 ms". "Highly available" becomes "99.95% monthly". A number can be tested, monitored and alerted on.`,
    },
    {
      title: "SLIs, SLOs and SLAs",
      body: `Quantified NFRs are usually expressed with three related terms:

- **SLI (Service Level Indicator)**: the measurement, e.g. *fraction of requests served under 300 ms*.
- **SLO (Service Level Objective)**: the internal target for that measurement, e.g. *99% over 28 days*.
- **SLA (Service Level Agreement)**: a contract with customers, usually looser than the SLO, with financial penalties if broken.

The gap between 100% and the SLO is the **error budget**. A 99.9% monthly SLO allows about 43 minutes of failure per month; teams spend that budget on deployments and experiments.`,
    },
    {
      title: "Back-of-the-envelope estimation",
      body: `Estimation converts business numbers into engineering numbers. Memorise a few anchors:

| Quantity | Value |
|---|---|
| Seconds per day | 86,400 ≈ 10⁵ |
| 1 million req/day | ≈ 12 req/s |
| 1 billion req/day | ≈ 11,600 req/s |
| KB / MB / GB / TB / PB | 10³ / 10⁶ / 10⁹ / 10¹² / 10¹⁵ bytes |
| Peak-to-average ratio | 2× (global B2B) to 10× (sports, flash sales) |

Then derive, in order: **average QPS → peak QPS → storage per day → storage over retention (× replication) → bandwidth**. State every assumption ("average photo 500 KB, 3 replicas, kept 5 years"), because interviewers and reviewers check the assumptions, not the arithmetic.`,
      code: {
        language: "text",
        code: `Read-heavy social app, 10M DAU
- reads:  10M × 50 / 86,400  ≈ 5,800 QPS  (peak ×3 ≈ 17,400)
- writes: 10M × 2  / 86,400  ≈ 230 QPS    (peak ×3 ≈ 700)
- read:write ratio ≈ 25:1  → cache and read replicas pay off
- storage: 20M photos/day × 500 KB = 10 TB/day ≈ 3.65 PB/year (before replication)`,
      },
    },
  ],

  syntax: {
    body: "A system design write-up has a conventional structure. Using the same skeleton every time keeps you from skipping steps:",
    code: {
      language: "text",
      code: `1. Requirements
   Functional:      [3-5 user-visible actions]
   Non-functional:  [availability, latency (pXX), durability, consistency, scale]
   Out of scope:    [explicitly parked features]
2. Estimates        [DAU, QPS avg/peak, read:write ratio, storage, bandwidth]
3. API              [METHOD /path  -> request / response]
4. Data model       [entities, keys, access patterns, choice of store]
5. High-level design [client -> LB -> services -> cache / DB / queue / CDN]
6. Deep dives       [the 1-2 hardest problems]
7. Bottlenecks, trade-offs, failure modes`,
    },
  },

  examples: [
    {
      id: "qps-basic",
      title: "From daily users to requests per second",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const SECONDS_PER_DAY = 86400;

function averageQps(dailyActiveUsers, requestsPerUserPerDay) {
  return (dailyActiveUsers * requestsPerUserPerDay) / SECONDS_PER_DAY;
}

const avg = averageQps(1000000, 30); // 1M users, 30 requests each
console.log("average QPS:", Math.round(avg));
console.log("peak QPS (x4):", Math.round(avg * 4));

// Rule of thumb: 1M requests per day is about 12 per second
console.log("1M/day =", (1000000 / SECONDS_PER_DAY).toFixed(1), "req/s");`,
      expectedOutput: `average QPS: 347
peak QPS (x4): 1389
1M/day = 11.6 req/s`,
      explanation: "Average QPS is total daily requests divided by 86,400 seconds. Systems must be sized for **peak**, not average, so the average is multiplied by a peak factor. The last line is the anchor worth memorising: one million requests per day is only about 12 per second, which a single small server handles easily.",
    },
    {
      id: "capacity-calculator",
      title: "A full capacity estimate for a photo-sharing app",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const SECONDS_PER_DAY = 86400;

function estimate(a) {
  const writesPerDay = a.dau * a.uploadsPerUser;
  const readsPerDay = a.dau * a.viewsPerUser;
  const writeQps = writesPerDay / SECONDS_PER_DAY;
  const readQps = readsPerDay / SECONDS_PER_DAY;
  const bytesPerDay = writesPerDay * a.photoBytes;
  return {
    writeQps: Math.round(writeQps),
    peakWriteQps: Math.round(writeQps * a.peakFactor),
    readQps: Math.round(readQps),
    peakReadQps: Math.round(readQps * a.peakFactor),
    readWriteRatio: a.viewsPerUser / a.uploadsPerUser,
    storageTBPerDay: bytesPerDay / 1e12,
    storagePBRetained: bytesPerDay * 365 * a.years * a.replicas / 1e15,
    egressGBps: Number((readQps * a.photoBytes / 1e9).toFixed(2)),
  };
}

const result = estimate({
  dau: 10000000,       // 10M daily active users
  uploadsPerUser: 2,   // photos uploaded per user per day
  viewsPerUser: 50,    // photos viewed per user per day
  photoBytes: 500000,  // 500 KB average photo
  peakFactor: 3,
  years: 5,
  replicas: 3,
});

for (const [key, value] of Object.entries(result)) {
  console.log(key + ":", value);
}`,
      expectedOutput: `writeQps: 231
peakWriteQps: 694
readQps: 5787
peakReadQps: 17361
readWriteRatio: 25
storageTBPerDay: 10
storagePBRetained: 54.75
egressGBps: 2.89`,
      explanation: "Every output follows from a stated assumption, so a reviewer can challenge any single input. The results already shape the architecture: a 25:1 read:write ratio says *cache aggressively*; 10 TB/day says *object storage, not a relational database, for photo bytes*; ~2.9 GB/s of average egress says *serve images from a CDN*. Metadata (a few hundred bytes per photo) can still live in a database.",
    },
    {
      id: "requirements-as-data",
      title: "Requirements as data: checking NFRs against measurements",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Non-functional requirements written as testable SLOs
const slos = [
  { name: "availability", target: 0.999, kind: "min" },
  { name: "p99LatencyMs", target: 300, kind: "max" },
  { name: "errorRate", target: 0.001, kind: "max" },
];

// Measurements for the last 28 days (from the metrics system)
const measured = { availability: 0.9994, p99LatencyMs: 340, errorRate: 0.0004 };

for (const slo of slos) {
  const value = measured[slo.name];
  const ok = slo.kind === "min" ? value >= slo.target : value <= slo.target;
  console.log((ok ? "PASS " : "FAIL ") + slo.name + " = " + value + " (target " + slo.target + ")");
}

// Error budget: how much of the allowed unavailability did we use?
const allowed = 1 - 0.999;          // 0.1% of the month
const used = 1 - measured.availability;
console.log("error budget used:", Math.round((used / allowed) * 100) + "%");`,
      expectedOutput: `PASS availability = 0.9994 (target 0.999)
FAIL p99LatencyMs = 340 (target 300)
PASS errorRate = 0.0004 (target 0.001)
error budget used: 60%`,
      explanation: "Writing NFRs as numbers makes them checkable by code: this is exactly what SLO dashboards and alerting rules do. The availability SLO passes with 40% of the error budget left, but p99 latency is over target, so the next engineering work should focus on tail latency rather than new features.",
    },
    {
      id: "servers-needed",
      title: "Real-world: how many servers do we need?",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Load test result: one instance sustains 800 req/s at acceptable p99.
// We never plan to run instances at 100%: keep 40% headroom for spikes,
// deploys (instances restarting) and the loss of one availability zone.
function instancesNeeded(peakQps, qpsPerInstance, targetUtilization, zones) {
  const usable = qpsPerInstance * targetUtilization;
  const base = Math.ceil(peakQps / usable);
  // Survive losing one zone: remaining zones must carry all traffic.
  const perZone = Math.ceil(base / (zones - 1));
  return { base, perZone, total: perZone * zones };
}

console.log(instancesNeeded(17361, 800, 0.6, 3));`,
      expectedOutput: `{ base: 37, perZone: 19, total: 57 }`,
      explanation: "Capacity planning layers several safety margins: target utilisation (here 60%) leaves headroom for bursts and garbage-collection pauses, and **N+1 zone planning** means any two zones must carry the full peak if the third fails. The naive answer (17,361 ÷ 800 ≈ 22 instances) would be overloaded at peak and collapse on a zone outage.",
    },
  ],

  internals: `### Why the numbers matter: where each limit comes from

Rough, current-hardware capacities you can use as sanity checks (they vary widely with payload and query shape):

| Component | Order of magnitude |
|---|---|
| Stateless web/API instance (Node.js, Go) | 1k–10k simple req/s per instance |
| PostgreSQL primary (simple indexed writes, good SSD) | ~5k–20k writes/s |
| PostgreSQL read with index, cached in RAM | tens of thousands/s per node |
| Redis single instance | ~100k+ simple ops/s |
| Kafka partition | tens of MB/s sequential writes |
| 1 Gbps NIC | ~125 MB/s |

An estimate tells you which **tier** of design you need:

- Under ~1k QPS and under a few TB: a monolith on a single primary database with a replica is usually right.
- 10k–100k QPS: caching, read replicas, stateless horizontal scaling, CDN.
- Beyond that, or tens of TB of hot data: sharding, partitioned queues, multi-region.

### Peak factors are not constant

Traffic follows daily and weekly cycles (diurnal patterns) plus events (product launches, TV adverts, Black Friday). Measure the real **peak-to-average ratio** from existing metrics where you can. For new products, assume 2–3× for steady global traffic and 10× or more for event-driven spikes.

> [!NOTE]
> Estimation is about the **order of magnitude**. 5,787 vs 6,000 QPS changes nothing; 6,000 vs 600,000 changes everything.`,

  mistakes: [
    {
      title: "Jumping to boxes before requirements",
      explanation: "Drawing Kafka, Redis and Kubernetes before agreeing on what the system does and how big it is leads to designs that solve the wrong problem. Spend the first minutes on requirements and numbers; they justify every component you add later.",
    },
    {
      title: "Sizing for average instead of peak",
      explanation: "Average QPS hides the daily peak and event spikes. A system sized for the average is overloaded for several hours every day.",
      wrong: { language: "javascript", code: `const servers = Math.ceil(avgQps / qpsPerServer); // overloaded at peak` },
      right: { language: "javascript", code: `const peakQps = avgQps * peakFactor;\nconst servers = Math.ceil(peakQps / (qpsPerServer * 0.6)); // peak + headroom` },
    },
    {
      title: "Vague non-functional requirements",
      explanation: "\"Fast\", \"scalable\" and \"always available\" cannot be tested. State percentiles, availability targets and durability guarantees as numbers, and name which operations they apply to (writes and reads often have different targets).",
    },
    {
      title: "Mixing bits and bytes, or binary and decimal units",
      explanation: "Network links are sold in **bits** per second, storage in **bytes**. 1 Gbps is 125 MB/s, not 1 GB/s. For estimates, decimal units (1 KB = 1,000 bytes) are fine; just be consistent.",
    },
  ],

  bestPractices: [
    "Start every design by writing functional requirements, non-functional requirements and out-of-scope items before drawing anything.",
    "Quantify every NFR with a percentile, a percentage or a duration, and attach it to specific operations.",
    "Write estimates as a chain of explicit assumptions so each can be challenged independently.",
    "Derive the read:write ratio early: it decides whether caching, replicas or write-optimised storage matter most.",
    "Plan capacity for peak traffic, target 50–70% utilisation, and survive the loss of one zone (N+1).",
    "Revisit estimates with real metrics after launch; production data beats any spreadsheet.",
  ],

  interview: [
    {
      question: "What is the difference between functional and non-functional requirements? Give an example of each for a chat app.",
      answer: "Functional requirements describe what the system does: *a user can send a message to a group; members receive it in real time; history is searchable*. Non-functional requirements describe how well it does it: *p99 delivery under 500 ms, messages are never lost once acknowledged, 99.95% availability, history retained 7 years*. NFRs drive most architectural choices.",
      level: "beginner",
    },
    {
      question: "Your service has 50 million DAU, each making 20 API calls per day. Estimate average and peak QPS.",
      answer: "50M × 20 = 1 billion calls per day. Divided by ~86,400 s gives about 11,600 QPS on average. With a peak factor of 3 that is roughly 35,000 QPS at peak. I would state the peak factor as an assumption and validate it against real traffic curves.",
      level: "intermediate",
    },
    {
      question: "Why do you estimate storage and bandwidth, not only QPS?",
      answer: "They point to different bottlenecks. QPS sizes compute and database connection limits; storage decides the database type and whether you must shard or move blobs to object storage; bandwidth decides whether you need a CDN and how much egress costs. A system with modest QPS can still need a CDN if each response is a 5 MB video chunk.",
      level: "intermediate",
    },
    {
      question: "What is an error budget and how does it change engineering behaviour?",
      answer: "The error budget is 1 − SLO, e.g. 0.1% for a 99.9% availability SLO (≈43 minutes/month). While budget remains, teams can ship quickly and take risks; when it is exhausted, they freeze risky launches and prioritise reliability work. It turns reliability into a measurable trade-off between velocity and stability rather than an argument.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "capacity-plan",
      title: "Capacity planning calculator",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `capacityPlan({ dau, actionsPerUser, peakFactor, qpsPerServer, targetUtilization })` that returns an object `{ avgQps, peakQps, servers }`.\n\n- `avgQps` = `dau × actionsPerUser ÷ 86400`, rounded to the nearest integer.\n- `peakQps` = the **unrounded** average × `peakFactor`, rounded to the nearest integer.\n- `servers` = the **unrounded** peak divided by `qpsPerServer × targetUtilization`, rounded **up**.",
      requirements: ["Use 86,400 seconds per day", "Round only the returned values, not intermediate ones", "`servers` must use Math.ceil"],
      input: "capacityPlan({ dau: 1000000, actionsPerUser: 20, peakFactor: 2, qpsPerServer: 500, targetUtilization: 0.5 })",
      expectedOutput: "{ avgQps: 231, peakQps: 463, servers: 2 }",
      starter: `function capacityPlan({ dau, actionsPerUser, peakFactor, qpsPerServer, targetUtilization }) {
  // 1. average QPS from daily volume
  // 2. peak QPS
  // 3. servers needed at the target utilisation
  return {};
}
`,
      hints: [
        "Compute `const avg = dau * actionsPerUser / 86400;` and keep it unrounded.",
        "`const peak = avg * peakFactor;` and `servers = Math.ceil(peak / (qpsPerServer * targetUtilization))`.",
        "Only call `Math.round` when building the returned object.",
      ],
      tests: [
        { description: "1M DAU, 20 actions, 2x peak", call: "capacityPlan({ dau: 1000000, actionsPerUser: 20, peakFactor: 2, qpsPerServer: 500, targetUtilization: 0.5 })", expected: { avgQps: 231, peakQps: 463, servers: 2 } },
        { description: "50M DAU, 100 actions, 3x peak", call: "capacityPlan({ dau: 50000000, actionsPerUser: 100, peakFactor: 3, qpsPerServer: 2000, targetUtilization: 0.6 })", expected: { avgQps: 57870, peakQps: 173611, servers: 145 } },
        { description: "tiny service still needs one server", call: "capacityPlan({ dau: 1000, actionsPerUser: 5, peakFactor: 10, qpsPerServer: 100, targetUtilization: 0.7 })", expected: { avgQps: 0, peakQps: 1, servers: 1 }, hidden: true },
      ],
      solution: `function capacityPlan({ dau, actionsPerUser, peakFactor, qpsPerServer, targetUtilization }) {
  const avg = (dau * actionsPerUser) / 86400;
  const peak = avg * peakFactor;
  const servers = Math.ceil(peak / (qpsPerServer * targetUtilization));
  return { avgQps: Math.round(avg), peakQps: Math.round(peak), servers };
}`,
      explanation: "The calculation mirrors a real capacity plan: daily volume → average rate → peak rate → instances at a safe utilisation. Rounding only at the end avoids compounding rounding error, and `Math.ceil` ensures you never provision a fraction of a server too few. The tiny-service case shows why: 0.58 peak QPS still needs one instance.",
    },
    {
      kind: "code",
      id: "storage-estimate",
      title: "Storage over retention",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `storageTB({ writesPerDay, bytesPerWrite, retentionDays, replicas, growthPerYear })` that returns total stored terabytes (decimal, 1 TB = 10¹² bytes) **at the end of the retention period**, rounded to 2 decimals.\n\nDaily write volume grows: in year *k* (0-based) daily writes are `writesPerDay × (1 + growthPerYear)^k`. Treat a year as 365 days and each day `d` (0-based) as belonging to year `Math.floor(d / 365)`. Multiply the result by `replicas`.",
      requirements: ["Sum day by day (or year by year) over `retentionDays`", "Apply growth per whole year", "Multiply by replicas and round to 2 decimals"],
      input: "storageTB({ writesPerDay: 1e6, bytesPerWrite: 1000, retentionDays: 365, replicas: 3, growthPerYear: 0 })",
      expectedOutput: "1.1",
      starter: `function storageTB({ writesPerDay, bytesPerWrite, retentionDays, replicas, growthPerYear }) {
  let bytes = 0;
  // add each day's writes, applying yearly growth
  return bytes;
}
`,
      hints: [
        "Loop `for (let d = 0; d < retentionDays; d++)` and compute the year with `Math.floor(d / 365)`.",
        "Each day adds `writesPerDay * Math.pow(1 + growthPerYear, year) * bytesPerWrite` bytes.",
        "At the end: `Math.round(bytes * replicas / 1e12 * 100) / 100`.",
      ],
      tests: [
        { description: "1 year, no growth, 3 replicas", call: "storageTB({ writesPerDay: 1e6, bytesPerWrite: 1000, retentionDays: 365, replicas: 3, growthPerYear: 0 })", expected: 1.1 },
        { description: "2 years with 100% growth", call: "storageTB({ writesPerDay: 1e6, bytesPerWrite: 1000, retentionDays: 730, replicas: 1, growthPerYear: 1 })", expected: 1.1 },
        { description: "photo app: 20M x 500 KB for 30 days, 3 replicas", call: "storageTB({ writesPerDay: 2e7, bytesPerWrite: 5e5, retentionDays: 30, replicas: 3, growthPerYear: 0.5 })", expected: 900 },
        { description: "zero retention stores nothing", call: "storageTB({ writesPerDay: 1e6, bytesPerWrite: 1000, retentionDays: 0, replicas: 3, growthPerYear: 0 })", expected: 0, hidden: true },
      ],
      solution: `function storageTB({ writesPerDay, bytesPerWrite, retentionDays, replicas, growthPerYear }) {
  let bytes = 0;
  for (let d = 0; d < retentionDays; d++) {
    const year = Math.floor(d / 365);
    bytes += writesPerDay * Math.pow(1 + growthPerYear, year) * bytesPerWrite;
  }
  return Math.round((bytes * replicas) / 1e12 * 100) / 100;
}`,
      explanation: "Growth matters for long retention: with 100% yearly growth, year two stores twice as much as year one, so two years hold 3× the first year's volume, not 2×. Replication multiplies raw storage (3 replicas is common for durability). Real capacity plans also add index overhead and free-space headroom (often 20–30%).",
    },
    {
      kind: "self-check",
      id: "requirements-pastebin",
      title: "Write requirements and estimates for a Pastebin",
      difficulty: "medium",
      language: "text",
      prompt: "Write the requirements section for a Pastebin-like service (users paste text, get a link, others read it). Produce: functional requirements, quantified non-functional requirements, out-of-scope items, and estimates for 5 million new pastes per day, average paste 10 KB, read:write ratio 10:1, retention 1 year.",
      requirements: ["3–5 functional requirements", "At least 4 quantified NFRs", "QPS (average and peak), storage per day and per year"],
      hints: [
        "Functional: create paste, read paste, expiry, optional private pastes.",
        "5M/day ÷ 86,400 ≈ 58 writes/s; reads are 10× that.",
        "5M × 10 KB = 50 GB/day; multiply by 365 for a year.",
      ],
      checklist: [
        "Functional requirements include create, read by link, and expiry",
        "NFRs include an availability target (e.g. 99.9%), read latency percentile (e.g. p99 < 200 ms), and durability",
        "Out-of-scope list names at least one feature (e.g. editing, syntax highlighting, search)",
        "Write QPS ≈ 58 average; read QPS ≈ 580 average; peak computed with a stated factor",
        "Storage ≈ 50 GB/day and ≈ 18 TB/year before replication",
        "Notes that paste bodies suit object storage while metadata suits a database",
      ],
      solution: `Functional: create a paste (returns a short link); read a paste by link; pastes expire (default 30 days, max 1 year); optional unlisted/private pastes.
Out of scope: editing, search, syntax highlighting, user accounts.
NFRs: 99.9% monthly availability for reads; p99 read < 200 ms; acknowledged pastes are durable (3 replicas); links are unguessable (>= 7 random base62 chars).
Estimates: writes 5M/86,400 ≈ 58/s (peak x3 ≈ 175/s); reads 580/s (peak ≈ 1,750/s).
Storage: 5M x 10 KB = 50 GB/day ≈ 18.25 TB/year raw, ≈ 55 TB with 3 replicas.
Implication: load is small enough for one primary DB for metadata + object storage (S3) for bodies + a cache/CDN for hot pastes.`,
      explanation: "The numbers show a modest write load and a moderate storage footprint, which argues for a simple design: metadata in a relational database, bodies in object storage, and a cache for popular pastes. The checklist focuses on whether requirements are testable and estimates are traceable to assumptions.",
    },
  ],

  quiz: [
    {
      id: "q-fr-nfr",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these is a **non-functional** requirement?",
      options: ["Users can follow other users", "The feed endpoint returns in under 250 ms at p99", "Users can delete their posts", "Admins can ban accounts"],
      answer: 1,
      explanation: "Latency targets describe how well the system performs, not what it does. The other options are user-visible features (functional requirements).",
    },
    {
      id: "q-qps",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "Roughly how many requests per second is 100 million requests per day?",
      options: ["~120", "~1,200", "~12,000", "~120,000"],
      answer: 1,
      explanation: "100,000,000 ÷ 86,400 ≈ 1,157. A useful anchor: 1M/day ≈ 12/s, so 100M/day ≈ 1,200/s.",
    },
    {
      id: "q-peak",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Servers should be provisioned for the average QPS, because autoscaling will handle everything else instantly.",
      answer: false,
      explanation: "Autoscaling takes minutes to add capacity and has limits. You size for peak with headroom; autoscaling helps with slower trends and cost, not instant spikes.",
    },
    {
      id: "q-units",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "An engineer says: \"Our servers have 10 Gbps NICs, so each can serve 10 GB of video per second.\" What is wrong?",
      options: ["Nothing", "Gbps is gigabits; 10 Gbps ≈ 1.25 GB/s", "NICs are measured in GiB", "Video cannot be served from servers"],
      answer: 1,
      explanation: "Network bandwidth is in bits. Divide by 8: 10 Gbps ≈ 1.25 GB/s, before protocol overhead.",
    },
    {
      id: "q-error-budget",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "A service has a 99.9% availability SLO over 30 days. About how many minutes of downtime does the error budget allow? (whole number)",
      accepted: ["43", "43.2"],
      explanation: "30 days × 1,440 minutes = 43,200 minutes. 0.1% of that is 43.2 minutes.",
    },
    {
      id: "q-nfr-drive",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Estimates show 25:1 reads to writes, 10 TB of new images per day and ~3 GB/s egress. Which design choices do these numbers justify? (Select all that apply)",
      options: ["A cache in front of read paths", "Object storage for image bytes", "A CDN for image delivery", "Storing images as BLOBs in the primary relational database"],
      answers: [0, 1, 2],
      explanation: "A high read ratio favours caching; terabytes per day of blobs belong in object storage; gigabytes per second of egress need a CDN. Putting images in the primary database bloats it, slows backups and replication, and wastes expensive IOPS.",
    },
  ],

  recap: [
    "System design is choosing components and trade-offs to meet requirements at a given scale and cost.",
    "Functional requirements = what the system does; non-functional = how well (latency, availability, durability, consistency, cost).",
    "Quantify NFRs as SLOs; the gap to 100% is the error budget.",
    "QPS = DAU × actions ÷ 86,400; size for peak (2–10×) with headroom, not for average.",
    "Storage = writes/day × size × retention × replicas; bandwidth = QPS × payload.",
    "The read:write ratio and data volume decide whether you need caches, replicas, object storage or a CDN.",
  ],

  flashcards: [
    { id: "fc-fr", kind: "definition", front: "Functional vs non-functional requirement?", back: "Functional = behaviour (*users can post*). Non-functional = quality (*p99 < 200 ms, 99.9% available*)." },
    { id: "fc-qps", kind: "concept", front: "How do you get average QPS from DAU?", back: "`DAU × actions per user per day ÷ 86,400`. 1M requests/day ≈ 12 req/s." },
    { id: "fc-slo", kind: "definition", front: "SLI vs SLO vs SLA?", back: "SLI = the measurement; SLO = internal target; SLA = customer contract with penalties (looser than the SLO)." },
    { id: "fc-bits", kind: "mistake", front: "How many MB/s is a 1 Gbps link?", back: "About **125 MB/s**: network speeds are in bits; divide by 8." },
    { id: "fc-budget", kind: "interview", front: "How much downtime does 99.9% allow per 30 days?", back: "≈ 43 minutes (0.1% of 43,200 minutes)." },
  ],

  references: [
    { label: "Google SRE Book: Service Level Objectives", url: "https://sre.google/sre-book/service-level-objectives/" },
    { label: "AWS Well-Architected Framework", url: "https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html" },
    { label: "Latency numbers every programmer should know (Jeff Dean)", url: "https://gist.github.com/jboner/2841832" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Latency, throughput and percentiles                              */
/* -------------------------------------------------------------------------- */

const latencyThroughput: Lesson = {
  slug: "latency-and-throughput",
  title: "Latency, Throughput and Tail Percentiles",
  level: "beginner",
  minutes: 35,
  summary: "Measure how fast (latency) and how much (throughput) a system handles, compute p50/p95/p99 correctly, and use Little's law to connect them.",
  objectives: [
    "Distinguish latency, response time and throughput",
    "Compute p50, p95 and p99 from raw samples and explain why averages mislead",
    "Apply Little's law to relate throughput, latency and concurrency",
    "Explain tail-latency amplification in fan-out architectures",
  ],
  keyConcepts: ["Latency", "Throughput", "Percentiles (p50/p95/p99)", "Tail latency", "Little's law", "Queueing and utilisation", "Latency numbers"],

  what: `**Latency** is how long one operation takes: the time from sending a request to receiving the full response. **Throughput** is how many operations the system completes per unit of time (requests per second, MB per second, messages per second).

They are related but different. A highway can have high throughput (thousands of cars per hour) while each car still takes 30 minutes to travel (latency). Adding lanes raises throughput without making any single trip faster.

Because latency varies from request to request, we describe it with **percentiles**: p50 (the median), p95 and p99 (the slowest 5% and 1% of requests). The slow end of the distribution is called the **tail**.`,

  why: `Users experience individual requests, not averages. If 1% of page loads take 4 seconds, a user who loads 100 pages per day hits that slow path about once per day, and heavy users (often your most valuable) hit it most.

- Averages hide problems: 99 requests at 10 ms and 1 at 5,000 ms average to ~60 ms, which looks fine.
- Throughput limits decide how many machines you need and when queues start to grow.
- Latency and throughput interact: as utilisation approaches 100%, queues form and latency explodes, so you cannot simply run servers at full load.
- SLOs are written in percentiles ("p99 < 300 ms"), so you must compute them correctly.`,

  how: `**Measuring latency.** Record the duration of every request (or a sample) and compute percentiles over a window. The **nearest-rank** method: sort the samples ascending and take the value at position \`ceil(p/100 × n)\` (1-based). Monitoring systems use histograms or sketches (HDR histograms, t-digest, Prometheus histogram buckets) to approximate this without storing every sample.

**Measuring throughput.** Count completed operations per second. The maximum sustainable throughput is found by load testing: increase the offered load until latency SLOs break or errors appear.

**Connecting them: Little's law.** For a stable system, \`L = λ × W\`: the average number of requests in flight (*L*, concurrency) equals the arrival rate (*λ*, throughput) times the average time each spends in the system (*W*, latency). At 2,000 req/s and 150 ms latency, about 300 requests are in flight, so you need at least 300 concurrent connections, threads or async slots.

**Utilisation and queueing.** As a server approaches full utilisation, requests wait in a queue. In a simple queueing model the average time in system grows like \`service time ÷ (1 − utilisation)\`: at 50% busy, latency is 2× the service time; at 90%, 10×; at 99%, 100×.`,

  subtopics: [
    {
      title: "Latency vs response time",
      body: `Strictly, *latency* is the time a request spends waiting to be handled, and *response time* is what the client sees: network time + queueing + service time. In everyday engineering usage, "latency" usually means client-observed response time. Always state **where** it is measured: client-side latency includes DNS, TLS and the internet; server-side latency (measured in the load balancer or app) does not.`,
    },
    {
      title: "Percentiles and why averages mislead",
      body: `A **percentile** pX is the value below which X% of samples fall. p50 is the typical experience; p99 is the experience of the unluckiest 1 in 100.

- Averages are pulled by outliers and hide bimodal distributions (e.g. cache hits at 2 ms and misses at 200 ms).
- **Percentiles cannot be averaged**. The average of each server's p99 is *not* the fleet's p99. Aggregate the raw histograms, then compute the percentile.
- Always report several: p50, p95, p99 and max (or p99.9) tell different stories.

> [!WARNING]
> Load-testing tools that wait for each response before sending the next one under-report tail latency (*coordinated omission*): when the server stalls, the tool stops sending, so the stall is recorded once instead of for every request that would have arrived.`,
    },
    {
      title: "Little's law and concurrency",
      body: `\`L = λW\` holds for any stable system regardless of distribution. Practical uses:

- **Connection pools:** 500 queries/s × 20 ms = 10 connections busy on average; size the pool above that for bursts.
- **Thread pools / worker counts:** 1,000 jobs/s × 2 s each = 2,000 jobs in flight.
- **Spotting trouble:** if concurrency rises while throughput is flat, latency must have risen: something downstream is slowing.`,
      code: {
        language: "javascript",
        code: `const throughput = 2000;   // requests per second
const latency = 0.150;     // seconds
console.log(throughput * latency); // 300 requests in flight`,
      },
    },
    {
      title: "Tail-latency amplification in fan-out",
      body: `When one user request fans out to many backend calls in parallel (search over 100 shards, a feed built from 50 services), the user waits for the **slowest** one. If each backend is slow 1% of the time, the chance that at least one of *N* calls is slow is \`1 − 0.99^N\`:

| Fan-out N | P(at least one slow) |
|---|---|
| 1 | 1% |
| 10 | 9.6% |
| 100 | 63.4% |

So the backend's p99 becomes the frontend's *median*. Mitigations: hedged requests (send a duplicate after the p95 delay and use the first reply), reducing fan-out, timeouts with partial results, and fixing backend tails.`,
    },
    {
      title: "Latency numbers to know",
      body: `Order-of-magnitude latencies (modern hardware, approximate):

| Operation | Time |
|---|---|
| L1 cache reference | ~1 ns |
| Main memory reference | ~100 ns |
| Read 1 MB sequentially from memory | ~10 µs |
| Random read from NVMe SSD | ~20–100 µs |
| Round trip within a data center | ~0.5 ms |
| Read 1 MB sequentially from SSD | ~0.2–1 ms |
| Disk (HDD) seek | ~5–10 ms |
| Round trip US East ↔ Europe | ~70–90 ms |

The lesson: memory is ~1,000× faster than SSD random reads, and crossing an ocean costs tens of milliseconds that no code optimisation can remove. That is why caches live in memory and CDNs put data close to users.`,
    },
  ],

  syntax: {
    body: "The nearest-rank percentile, which is the definition most monitoring tools approximate:",
    code: {
      language: "javascript",
      code: `function percentile(samples, p) {
  const sorted = [...samples].sort((a, b) => a - b); // numeric sort!
  const rank = Math.ceil((p / 100) * sorted.length);  // 1-based rank
  return sorted[Math.max(0, rank - 1)];
}`,
    },
  },

  examples: [
    {
      id: "avg-vs-percentile",
      title: "Averages hide the tail",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function percentile(samples, p) {
  const sorted = [...samples].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.max(0, rank - 1)];
}

// 100 requests: 95 fast cache hits, 4 DB reads, 1 very slow request
const latencies = [];
for (let i = 0; i < 95; i++) latencies.push(12);
latencies.push(180, 190, 210, 240);
latencies.push(2400);

const avg = latencies.reduce((sum, x) => sum + x, 0) / latencies.length;
console.log("average:", avg.toFixed(1), "ms");
console.log("p50:", percentile(latencies, 50), "ms");
console.log("p95:", percentile(latencies, 95), "ms");
console.log("p99:", percentile(latencies, 99), "ms");
console.log("max:", Math.max(...latencies), "ms");`,
      expectedOutput: `average: 43.6 ms
p50: 12 ms
p95: 12 ms
p99: 240 ms
max: 2400 ms`,
      explanation: "The average (43.6 ms) describes no real request: most take 12 ms and a few take hundreds or thousands. Percentiles show the shape: p50 and p95 are fast, p99 reveals the slow database path, and max shows an outlier worth investigating (a lock, a GC pause, a retry).",
    },
    {
      id: "littles-law",
      title: "Little's law: sizing a connection pool",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// L = lambda * W
function inFlight(requestsPerSecond, latencyMs) {
  return requestsPerSecond * (latencyMs / 1000);
}

// API: 3,000 req/s, each runs one DB query taking 8 ms on average
console.log("DB connections busy:", inFlight(3000, 8));

// The DB slows down to 40 ms per query under a bad index...
console.log("after slowdown:", inFlight(3000, 40));

// ...with a pool of 50 connections, max throughput is capped:
const poolSize = 50;
console.log("max req/s at 40 ms:", poolSize / 0.040);`,
      expectedOutput: `DB connections busy: 24
after slowdown: 120
max req/s at 40 ms: 1250`,
      explanation: "When the database slows from 8 ms to 40 ms, the same traffic needs five times as many concurrent connections. With a fixed pool of 50, throughput is capped at 1,250 req/s, so the remaining requests queue up waiting for a connection and latency grows further. This is how one slow dependency cascades into a whole-system slowdown.",
    },
    {
      id: "queueing-utilisation",
      title: "Why servers cannot run at 100%: latency vs utilisation",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// M/M/1 queue: average time in system = serviceTime / (1 - utilisation)
const serviceTimeMs = 10;

for (const utilisation of [0.5, 0.7, 0.8, 0.9, 0.95, 0.99]) {
  const latency = serviceTimeMs / (1 - utilisation);
  console.log(Math.round(utilisation * 100) + "% busy -> " + latency.toFixed(0) + " ms");
}`,
      expectedOutput: `50% busy -> 20 ms
70% busy -> 33 ms
80% busy -> 50 ms
90% busy -> 100 ms
95% busy -> 200 ms
99% busy -> 1000 ms`,
      explanation: "In the simplest queueing model (random arrivals, random service times, one server), average latency stays reasonable up to ~70% utilisation and then rises steeply. Real systems differ in detail, but the hockey-stick shape is universal, which is why capacity plans target 50–70% utilisation and why latency alerts often fire before CPU alerts.",
    },
    {
      id: "fan-out-tail",
      title: "Real-world: tail-latency amplification in a search fan-out",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Each shard answers slowly (above its p99) 1% of the time.
function probAtLeastOneSlow(fanout, pSlow) {
  return 1 - Math.pow(1 - pSlow, fanout);
}

for (const n of [1, 10, 50, 100, 500]) {
  const pct = (probAtLeastOneSlow(n, 0.01) * 100).toFixed(1);
  console.log("fan-out " + n + ": " + pct + "% of user requests wait for a slow shard");
}

// Hedged requests: after the p95 delay, send a duplicate to a replica.
// Now a shard is slow only if BOTH copies are slow: 0.01 * 0.01.
const hedged = (probAtLeastOneSlow(100, 0.0001) * 100).toFixed(1);
console.log("fan-out 100 with hedging: " + hedged + "%");`,
      expectedOutput: `fan-out 1: 1.0% of user requests wait for a slow shard
fan-out 10: 9.6% of user requests wait for a slow shard
fan-out 50: 39.5% of user requests wait for a slow shard
fan-out 100: 63.4% of user requests wait for a slow shard
fan-out 500: 99.3% of user requests wait for a slow shard
fan-out 100 with hedging: 1.0%`,
      explanation: "Search engines and feed services fan out to many partitions, so per-shard tail latency dominates user-facing latency. Hedged (or *backup*) requests, described in Google's *The Tail at Scale*, cut the effective slow probability from 1% to 0.01% per shard at the cost of a few percent extra load. The model assumes independent slowness; correlated slowness (a shared overloaded host) weakens the benefit.",
    },
  ],

  internals: `### How monitoring systems compute percentiles

Storing every latency sample is too expensive at 100k req/s. Production systems use **histograms**:

- **Prometheus histograms** count samples into fixed buckets (\`le="0.1"\`, \`le="0.25"\`, …). \`histogram_quantile(0.99, …)\` interpolates within the bucket, so accuracy depends on bucket boundaries. Native histograms (Prometheus 2.40+, stable in Prometheus 3) use exponential buckets for better accuracy.
- **HDR Histogram** keeps logarithmic buckets with configurable precision (e.g. 3 significant digits) at a fixed memory cost.
- **t-digest / DDSketch** are mergeable sketches: per-server sketches can be combined into a correct fleet-wide percentile, unlike averaging per-server p99s.

### Where latency goes in a request

A typical API call's response time is the sum of: DNS lookup, TCP handshake (1 RTT), TLS handshake (1 RTT with TLS 1.3), request transfer, **queueing** in the load balancer and server, application time (often dominated by database and downstream calls), and response transfer. Connection reuse (HTTP keep-alive, HTTP/2, HTTP/3) removes the handshake costs from all but the first request.

### Throughput ceilings

Throughput is capped by the **bottleneck resource**: CPU, memory bandwidth, disk IOPS, network, lock contention, or a downstream dependency's limit. Adding capacity anywhere else does nothing. Load tests should report which resource saturates first.

> [!NOTE]
> Percentile definitions differ slightly between tools (nearest-rank, linear interpolation, bucket interpolation). For SLOs, consistency over time matters more than the exact method.`,

  mistakes: [
    {
      title: "Sorting numbers as strings",
      explanation: "`Array.prototype.sort()` without a comparator sorts lexicographically, so 100 comes before 20. Percentiles computed this way are silently wrong.",
      wrong: { language: "javascript", code: `const sorted = latencies.sort(); // [100, 20, 3] -> lexicographic` },
      right: { language: "javascript", code: `const sorted = [...latencies].sort((a, b) => a - b); // numeric, non-mutating` },
    },
    {
      title: "Averaging percentiles across servers",
      explanation: "The mean of ten servers' p99 values is not the p99 of all requests. One overloaded server can have a 2 s p99 that disappears in the average. Merge histograms (or sketches) first, then compute the percentile.",
    },
    {
      title: "Reporting only the average",
      explanation: "Dashboards showing only mean latency miss tail regressions entirely. Always chart at least p50, p95 and p99, and alert on the percentile named in your SLO.",
    },
    {
      title: "Confusing throughput gains with latency gains",
      explanation: "Adding servers raises throughput and can reduce queueing latency, but it does not make an individual 300 ms database query faster. If service time dominates, optimise the work (indexes, caching, fewer round trips), not the server count.",
    },
  ],

  bestPractices: [
    "Express latency SLOs as percentiles (p95/p99) for specific endpoints, measured at a stated point (load balancer or client).",
    "Record latency in histograms that can be merged; never average percentiles.",
    "Keep utilisation of latency-sensitive services around 50–70% to stay on the flat part of the queueing curve.",
    "Use Little's law to size connection pools, worker counts and queue consumers.",
    "Set timeouts on every downstream call, and consider hedged requests for high fan-out reads.",
    "Load test with open-loop tools (constant arrival rate) to avoid coordinated omission.",
  ],

  interview: [
    {
      question: "Why do we use p99 instead of average latency in SLOs?",
      answer: "Averages are skewed by outliers and hide the distribution's shape. p99 tells you the experience of the slowest 1% of requests, which is what heavy users and fan-out callers hit regularly. A system with a fine average can have a terrible tail caused by GC pauses, cache misses or lock contention.",
      level: "beginner",
    },
    {
      question: "A service handles 5,000 req/s with 200 ms average latency. How many requests are in flight, and what does that imply?",
      answer: "By Little's law, L = 5,000 × 0.2 = 1,000 concurrent requests. Each instance must support that share of concurrency: with 10 instances, ~100 in-flight requests each, so thread pools, connection pools and file descriptor limits must accommodate it. If latency doubles, concurrency doubles too.",
      level: "intermediate",
    },
    {
      question: "What is tail-latency amplification and how do you mitigate it?",
      answer: "When a request fans out to N backends and waits for all, the probability of hitting at least one slow backend is 1 − (1 − p)^N, so a backend's rare tail becomes common at the frontend. Mitigations: reduce fan-out, hedged/backup requests after a percentile delay, tied requests with cancellation, timeouts with partial results, and reducing variance at the backend (avoiding GC pauses, isolating noisy neighbours).",
      level: "advanced",
    },
    {
      question: "Why does latency rise sharply as CPU utilisation approaches 100%?",
      answer: "Requests arrive randomly. When the server is nearly always busy, new arrivals usually find others ahead of them and must queue. In an M/M/1 model, time in system is service time ÷ (1 − utilisation), which goes to infinity as utilisation approaches 1. That is why capacity planning keeps headroom.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "latency-percentiles",
      title: "Compute a latency summary",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `latencySummary(samples)` that returns `{ p50, p95, p99, max }` using the **nearest-rank** method: sort ascending (numerically), and pX is the element at 1-based rank `ceil(X/100 × n)`. Do not mutate the input array. For an empty array return `null`.",
      requirements: ["Numeric sort without mutating the input", "Nearest-rank percentiles", "Return null for no samples"],
      input: "latencySummary([30, 10, 20, 40, 50])",
      expectedOutput: "{ p50: 30, p95: 50, p99: 50, max: 50 }",
      starter: `function latencySummary(samples) {
  // sort a copy, then pick ranks
}
`,
      hints: [
        "Copy and sort: `const s = [...samples].sort((a, b) => a - b);`.",
        "Write a helper `pick(p) { return s[Math.ceil(p / 100 * s.length) - 1]; }`.",
        "Guard `if (samples.length === 0) return null;` first.",
      ],
      tests: [
        { description: "five samples", call: "latencySummary([30, 10, 20, 40, 50])", expected: { p50: 30, p95: 50, p99: 50, max: 50 } },
        { description: "numeric (not string) sort", call: "latencySummary([100, 9, 20, 3])", expected: { p50: 9, p95: 100, p99: 100, max: 100 } },
        { description: "100 samples 1..100", call: "latencySummary(Array.from({ length: 100 }, (_, i) => 100 - i))", expected: { p50: 50, p95: 95, p99: 99, max: 100 } },
        { description: "empty input", call: "latencySummary([])", expected: null },
        { description: "does not mutate input", call: "(() => { const a = [3, 1, 2]; latencySummary(a); return a; })()", expected: [3, 1, 2], hidden: true },
      ],
      solution: `function latencySummary(samples) {
  if (samples.length === 0) return null;
  const s = [...samples].sort((a, b) => a - b);
  const pick = (p) => s[Math.max(0, Math.ceil((p / 100) * s.length) - 1)];
  return { p50: pick(50), p95: pick(95), p99: pick(99), max: s[s.length - 1] };
}`,
      explanation: "Nearest-rank picks an actual observed sample, so every reported percentile is a latency some real request experienced. Copying before sorting avoids mutating the caller's array (a subtle bug when the same array feeds other metrics), and the numeric comparator avoids the lexicographic sort trap.",
    },
    {
      kind: "code",
      id: "concurrency-planner",
      title: "Little's law planner",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `planWorkers({ arrivalsPerSecond, latencyMs, perWorkerConcurrency, headroom })` returning `{ inFlight, workers }`.\n\n- `inFlight` = arrivals × latency in seconds (Little's law), rounded **up** to an integer.\n- `workers` = enough workers so that the in-flight load uses at most `(1 - headroom)` of their total concurrency: `ceil(inFlight / (perWorkerConcurrency × (1 - headroom)))`, using the rounded `inFlight`.",
      requirements: ["Convert milliseconds to seconds", "Round in-flight requests up", "Apply headroom when sizing workers"],
      input: "planWorkers({ arrivalsPerSecond: 2000, latencyMs: 150, perWorkerConcurrency: 50, headroom: 0.4 })",
      expectedOutput: "{ inFlight: 300, workers: 10 }",
      starter: `function planWorkers({ arrivalsPerSecond, latencyMs, perWorkerConcurrency, headroom }) {
  return { inFlight: 0, workers: 0 };
}
`,
      hints: [
        "L = λ × W, with W in seconds: `arrivalsPerSecond * latencyMs / 1000`.",
        "Round with `Math.ceil`, then divide by `perWorkerConcurrency * (1 - headroom)`.",
      ],
      tests: [
        { description: "2,000 rps at 150 ms", call: "planWorkers({ arrivalsPerSecond: 2000, latencyMs: 150, perWorkerConcurrency: 50, headroom: 0.4 })", expected: { inFlight: 300, workers: 10 } },
        { description: "fractional in-flight rounds up", call: "planWorkers({ arrivalsPerSecond: 15, latencyMs: 30, perWorkerConcurrency: 1, headroom: 0 })", expected: { inFlight: 1, workers: 1 } },
        { description: "slow downstream", call: "planWorkers({ arrivalsPerSecond: 500, latencyMs: 2000, perWorkerConcurrency: 100, headroom: 0.5 })", expected: { inFlight: 1000, workers: 20 }, hidden: true },
      ],
      solution: `function planWorkers({ arrivalsPerSecond, latencyMs, perWorkerConcurrency, headroom }) {
  const inFlight = Math.ceil(arrivalsPerSecond * (latencyMs / 1000));
  const workers = Math.ceil(inFlight / (perWorkerConcurrency * (1 - headroom)));
  return { inFlight, workers };
}`,
      explanation: "Little's law gives the average number of concurrent requests; headroom absorbs bursts and latency spikes. Notice how strongly latency drives capacity: the slow-downstream case needs 20 workers for only 500 rps because each request is held for 2 seconds.",
    },
  ],

  quiz: [
    {
      id: "q-p99-meaning",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A dashboard shows p99 latency = 800 ms. What does that mean?",
      options: ["The average request takes 800 ms", "99% of requests took 800 ms or less", "1% of requests took 800 ms or less", "The slowest request took 800 ms"],
      answer: 1,
      explanation: "p99 is the value at or below which 99% of samples fall; the slowest 1% took longer than 800 ms.",
    },
    {
      id: "q-sort-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const latencies = [100, 25, 3];\nconsole.log(latencies.sort()[0]);` },
      options: ["3", "25", "100", "undefined"],
      answer: 2,
      explanation: "Without a comparator, sort converts values to strings and compares them lexicographically: \"100\" < \"25\" < \"3\". Use `(a, b) => a - b` for numbers.",
    },
    {
      id: "q-little",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "A queue consumer processes 400 messages/s, each taking 50 ms. By Little's law, how many messages are being processed concurrently on average?",
      accepted: ["20"],
      explanation: "L = λW = 400 × 0.05 = 20.",
    },
    {
      id: "q-avg-p99",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "The fleet-wide p99 can be computed by averaging the p99 reported by each server.",
      answer: false,
      explanation: "Percentiles are not additive. You must merge the underlying histograms or sketches and compute the percentile on the combined distribution.",
    },
    {
      id: "q-fanout",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A page calls 20 microservices in parallel; each has a 1% chance of exceeding 1 second. Roughly what fraction of page loads take more than 1 second?",
      options: ["1%", "~5%", "~18%", "20%"],
      answer: 2,
      explanation: "1 − 0.99²⁰ ≈ 0.182. The probability is a bit below 20% because some page loads hit several slow services at once.",
      optionNotes: ["That is the per-service rate; fan-out multiplies exposure.", null, null, "Close, but 20 × 1% double-counts loads that hit multiple slow services."],
    },
    {
      id: "q-throughput",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Each request spends 250 ms waiting on a single SQL query. Which changes reduce **per-request latency**? (Select all that apply)",
      options: ["Adding an index so the query takes 5 ms", "Doubling the number of API servers while load is low", "Caching the query result in Redis", "Raising the DB connection pool size from 20 to 200 while utilisation is low"],
      answers: [0, 2],
      explanation: "When the system is not saturated, latency is dominated by service time. Faster queries (index) and avoiding the query (cache) cut it. More servers or connections raise throughput capacity but do not make an unqueued 250 ms query faster.",
    },
  ],

  recap: [
    "Latency = time per operation; throughput = operations per unit time. They are related but independently tunable.",
    "Describe latency with percentiles (p50, p95, p99, max); averages hide the tail.",
    "Nearest-rank percentile: sort numerically, take element at rank ceil(p/100 × n).",
    "Never average percentiles; merge histograms or sketches.",
    "Little's law L = λW links throughput, latency and concurrency.",
    "Latency explodes as utilisation approaches 100%; keep headroom.",
    "Fan-out turns backend tail latency into common frontend latency; hedge, time out, reduce fan-out.",
  ],

  flashcards: [
    { id: "fc-lat-thr", kind: "definition", front: "Latency vs throughput?", back: "Latency: how long one operation takes. Throughput: how many operations complete per second." },
    { id: "fc-little", kind: "concept", front: "State Little's law.", back: "`L = λ × W`: concurrency = arrival rate × time in system." },
    { id: "fc-tail", kind: "interview", front: "P(at least one slow) with fan-out N and per-call slow probability p?", back: "`1 − (1 − p)^N`. With p = 1% and N = 100: ~63%." },
    { id: "fc-sort", kind: "mistake", front: "Why is `[100, 25, 3].sort()` wrong for latencies?", back: "Default sort compares strings: result is `[100, 25, 3]`. Use `(a, b) => a - b`." },
    { id: "fc-queue", kind: "concept", front: "M/M/1 latency at 90% utilisation vs service time?", back: "Service time ÷ (1 − 0.9) = **10×** the service time." },
  ],

  references: [
    { label: "Google SRE Book: Monitoring Distributed Systems", url: "https://sre.google/sre-book/monitoring-distributed-systems/" },
    { label: "The Tail at Scale (Dean & Barroso, CACM)", url: "https://cacm.acm.org/research/the-tail-at-scale/" },
    { label: "Prometheus: Histograms and summaries", url: "https://prometheus.io/docs/practices/histograms/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const foundations: Module = {
  slug: "foundations",
  title: "System Design Foundations",
  level: "beginner",
  introduction: `This module gives you the vocabulary and the habits every later design depends on: turning a vague product idea into functional and non-functional requirements, estimating traffic, storage and bandwidth with honest numbers, and measuring performance with latency percentiles and throughput instead of averages.`,
  objectives: [
    "Write functional and quantified non-functional requirements for a system",
    "Produce back-of-the-envelope estimates for QPS, storage and bandwidth",
    "Compute and interpret p50/p95/p99 latency",
    "Use Little's law and queueing intuition to reason about capacity",
  ],
  lessons: [whatIsSystemDesign, latencyThroughput],
  quiz: [
    {
      id: "m1-order",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the best first step in a system design discussion?",
      options: ["Choose a database", "Clarify requirements and scale", "Draw microservices", "Pick a cloud provider"],
      answer: 1,
      explanation: "Requirements and estimates justify every later choice. Picking technology first leads to designs that solve the wrong problem.",
    },
    {
      id: "m1-estimate",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A service receives 864 million requests per day with a peak factor of 3. What peak QPS should you plan for?",
      options: ["3,000", "10,000", "30,000", "300,000"],
      answer: 2,
      explanation: "864M ÷ 86,400 = 10,000 average QPS; × 3 = 30,000 at peak.",
    },
    {
      id: "m1-slo",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An SLA is usually stricter than the internal SLO for the same service.",
      answer: false,
      explanation: "The SLO is the stricter internal target, so the team notices and fixes problems before the contractual SLA (with penalties) is breached.",
    },
    {
      id: "m1-little",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Throughput stays at 1,000 req/s but the number of in-flight requests rises from 100 to 400. What happened?",
      options: ["Latency fell to 25 ms", "Average latency rose from 100 ms to 400 ms", "Throughput quadrupled", "Nothing meaningful"],
      answer: 1,
      explanation: "By Little's law W = L/λ: 100/1000 = 0.1 s before, 400/1000 = 0.4 s after. Something downstream got slower.",
    },
    {
      id: "m1-p99",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about percentiles are true? (Select all that apply)",
      options: ["p50 is the median", "Averaging per-host p99s gives the fleet p99", "p99 ≥ p95 for the same data", "Percentiles are best computed from mergeable histograms at scale"],
      answers: [0, 2, 3],
      explanation: "p50 is the median and percentiles are monotonic. Averaging per-host percentiles is incorrect; merge histograms or sketches instead.",
    },
  ],
  assignment: {
    title: "Requirements and capacity sheet for a video-call scheduling app",
    brief: "Produce a one-page design input document for a meeting-scheduling service (like Calendly) expected to reach 2 million DAU within a year. It will be the basis for the architecture work in later modules.",
    requirements: [
      "List 4–6 functional requirements and at least 3 explicit out-of-scope items",
      "List at least 5 quantified non-functional requirements (availability, p99 latency per key endpoint, durability, consistency, data residency)",
      "Estimate average and peak read/write QPS with stated assumptions",
      "Estimate storage for 3 years, including replication",
      "Write a small JavaScript calculator that reproduces your numbers from the assumptions",
    ],
    acceptanceCriteria: [
      "Every NFR is a number attached to an operation, not an adjective",
      "Every estimate can be traced back to a named assumption",
      "The calculator output matches the document",
      "The document states which components the numbers justify (and which they do not, e.g. no sharding needed yet)",
    ],
    stretchGoals: ["Add an error-budget table for your availability SLO per month and per quarter"],
  },
  summary: [
    "Start with functional requirements, quantified non-functional requirements and out-of-scope items.",
    "Estimates flow from DAU → QPS (avg and peak) → storage → bandwidth; state every assumption.",
    "SLOs make NFRs testable; error budgets make reliability a managed trade-off.",
    "Use percentiles for latency, Little's law for concurrency, and keep utilisation below the queueing knee.",
  ],
};

export default foundations;
