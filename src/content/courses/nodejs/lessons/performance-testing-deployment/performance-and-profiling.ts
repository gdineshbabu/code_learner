import type { Lesson } from "@/types/content";

const performanceAndProfiling: Lesson = {
  slug: "performance-and-profiling",
  title: "Performance: Measuring, Profiling and Optimising Node Services",
  level: "advanced",
  minutes: 45,
  summary: "Measure before you optimise: load-test with autocannon, read p50/p99 latency, watch event-loop delay and utilisation, profile CPU with --cpu-prof and DevTools flame graphs, then apply the fixes that actually matter in Node.",
  objectives: [
    "Load-test an HTTP service and interpret throughput and latency percentiles",
    "Monitor event-loop delay and event-loop utilisation in production",
    "Capture and read a CPU profile / flame graph to find hot functions",
    "Apply the common high-impact optimisations: no sync I/O on hot paths, caching, connection reuse, smaller payloads",
    "Explain at a high level how V8 hidden classes, inline caches and deoptimisation affect hot code",
  ],
  keyConcepts: ["Throughput vs latency", "p50 / p99 percentiles", "autocannon", "Event-loop delay", "Event-loop utilisation (ELU)", "--cpu-prof", "Flame graph", "Hidden classes and inline caches", "Deoptimisation", "performance.mark / measure", "Keep-alive and connection pooling"],

  what: `Performance work in Node.js is the discipline of making a service handle **more requests per second** (throughput) with **lower and more predictable response times** (latency) using fewer resources. It has three steps that always come in the same order:

1. **Measure** the system under a realistic load (requests/second, latency percentiles, CPU, memory, event-loop delay).
2. **Profile** to find *where* the time goes (CPU profiles, flame graphs, traces).
3. **Fix the biggest bottleneck**, then measure again.

Node gives you the tools built in: \`node:perf_hooks\` (\`performance.now()\`, \`mark/measure\`, \`monitorEventLoopDelay\`, \`eventLoopUtilization\`), the V8 profiler (\`--cpu-prof\`, \`--inspect\` + Chrome DevTools), and diagnostic reports. Load generators such as **autocannon** and visualisers such as **0x** and **Clinic.js** fill the gaps.`,

  why: `In a Node process a single JavaScript thread serves every request (see the *Event loop* module). One slow synchronous function does not just slow one request: it delays **every** request queued behind it. That makes Node performance problems look strange from the outside: average latency is fine, but p99 latency spikes to seconds, health checks time out, and Kubernetes restarts healthy pods.

Guessing is expensive. Teams routinely "optimise" string concatenation while the real cost is a \`JSON.stringify\` of a 5 MB object, a missing database index, or a new TLS handshake per outbound request. Measuring first turns performance from folklore into engineering, and lets you prove a change helped.`,

  how: `**Load testing** drives many concurrent connections at an endpoint and records the latency of every request. Results are summarised as percentiles: p50 (median), p90, p99, max. Percentiles matter more than averages because users experience the tail, and one user page often triggers many requests.

**Event-loop delay** is measured by scheduling a timer and checking how late it fires; \`monitorEventLoopDelay()\` does this with a high-resolution histogram. **Event-loop utilisation (ELU)** is the fraction of time the loop spent running JavaScript and callbacks versus idling in the poll phase: an ELU near 1.0 means the process is CPU-bound and adding traffic will only add queueing.

**CPU profiling** samples the call stack every ~1 ms (V8's sampling profiler). Stacks that appear in many samples are where the time goes. A **flame graph** draws those stacks: width = share of samples, so the widest frames at the top are your hot functions.

Once you know the hot spot, the fix is usually architectural (cache, batch, stream, move work to a worker thread, reuse connections) rather than micro-level.`,

  subtopics: [
    {
      title: "Measuring: throughput, latency percentiles and autocannon",
      body: `Run the service in production mode on a quiet machine, warm it up, then drive load. **autocannon** (\`npx autocannon -c 100 -d 30 http://localhost:3000/orders\`) opens 100 connections for 30 seconds and prints a latency table (2.5%, 50%, 97.5%, 99%, avg, stdev, max) and req/sec. Other tools: \`wrk\`, \`k6\` (scriptable scenarios), \`oha\`.

Rules for meaningful numbers:
- Test one change at a time and repeat runs; noise of 5-10 % is normal.
- Do not run the load generator on the same cores as the server if you can avoid it.
- Watch **p99 and max**, not just the average.
- Record CPU, memory and event-loop delay alongside the latency numbers.
- Make test data realistic (payload sizes, cache hit ratio, database size).`,
      code: {
        language: "bash",
        code: `npx autocannon -c 100 -d 30 http://localhost:3000/orders
# Prints a latency table (2.5% / 50% / 97.5% / 99% / Avg / Stdev / Max),
# a req/sec and bytes/sec table, and a total such as:
# "1234k requests in 30.02s, 412 MB read"`,
      },
    },
    {
      title: "Event-loop delay and utilisation",
      body: `\`perf_hooks.monitorEventLoopDelay()\` returns a histogram of how late the loop was (in nanoseconds). Export \`p50\`/\`p99\`/\`max\` as metrics. \`performance.eventLoopUtilization()\` returns \`{ idle, active, utilization }\`; pass a previous reading to get the delta for an interval.

Rough guidance: event-loop p99 delay above ~50-100 ms or ELU consistently above ~0.8-0.9 means the process is saturated. Scale out (more processes, see the *Scaling* module) or remove CPU work from the main thread.`,
      code: {
        language: "javascript",
        code: `import { monitorEventLoopDelay, performance } from "node:perf_hooks";

const h = monitorEventLoopDelay({ resolution: 20 });
h.enable();
let last = performance.eventLoopUtilization();

setInterval(() => {
  const elu = performance.eventLoopUtilization(last); // delta since last reading
  last = performance.eventLoopUtilization();
  console.log({
    loopDelayP99ms: (h.percentile(99) / 1e6).toFixed(1),
    utilization: elu.utilization.toFixed(2),
  });
  h.reset();
}, 10_000).unref();`,
      },
    },
    {
      title: "CPU profiling and flame graphs",
      body: `- \`node --cpu-prof server.js\` writes a \`.cpuprofile\` file when the process exits; open it in Chrome DevTools (Performance panel) or VS Code.
- \`node --inspect server.js\` then \`chrome://inspect\` lets you start/stop recording against a live process (bind the inspector only to localhost; it allows arbitrary code execution).
- \`npx 0x server.js\` produces an interactive flame graph; \`npx clinic doctor -- node server.js\` diagnoses whether the problem is CPU, I/O, GC or event-loop blocking, and \`clinic flame\` / \`clinic bubbleprof\` drill down.
- \`node --prof\` + \`node --prof-process\` produce V8's text tick report (older but dependency-free).

Read a flame graph from the top: wide plateaus are functions that were *on CPU themselves*. Look for your code (not \`node:internal\`) with surprising width: JSON serialisation, regexes, synchronous crypto (\`pbkdf2Sync\`), template rendering, logging.`,
    },
    {
      title: "Common high-impact wins",
      body: `| Symptom | Typical fix |
|---|---|
| \`*Sync\` calls or CPU-heavy loops on the request path | Async APIs; move CPU work to worker threads |
| Large \`JSON.stringify\`/\`parse\` | Paginate, select fewer fields, stream NDJSON |
| Same expensive result computed per request | Cache (in-memory LRU or Redis) with TTL; memoise |
| New TCP/TLS connection per outbound call | Keep-alive agents; \`fetch\` (undici) pools connections per origin by default |
| New DB connection per query | Use a connection pool sized to the DB's limits |
| N+1 queries | Batch (\`WHERE id = ANY($1)\`), DataLoader |
| gzip in Node at high volume | Compress at the reverse proxy/CDN, or cache compressed output |
| Excessive logging | Async structured logger (pino), sample debug logs |

Most production wins come from **doing less work** (cache, batch, smaller payloads) and **not blocking the loop**, not from micro-optimising JavaScript.`,
    },
    {
      title: "V8 optimisation basics: hidden classes, inline caches, deopts",
      body: `V8 compiles hot functions with its optimising tiers (Maglev and TurboFan) using type feedback collected while the code ran in the Ignition interpreter. Objects get a **hidden class** (map) describing their layout; property access sites remember the maps they have seen in **inline caches**. A site that sees one map is *monomorphic* and fast; several maps make it *polymorphic*; many make it *megamorphic* and slow.

If assumptions break (a number field suddenly holds a string, a new property is added later), V8 **deoptimises** and falls back to the interpreter. Practical guidance: create objects with the same properties in the same order (initialise all fields in the constructor), avoid \`delete\` on hot objects (set to \`undefined\` instead), keep arrays homogeneous. Only care about this inside a profiled hot loop; \`node --trace-deopt\` shows deopts when you need proof.`,
    },
    {
      title: "Timing code: performance.now, mark and measure",
      body: `\`performance.now()\` is a monotonic, high-resolution clock (milliseconds with fractions); use it, never \`Date.now()\`, for durations. \`performance.mark(name)\` and \`performance.measure(name, start, end)\` create entries that a \`PerformanceObserver\` can collect, and that appear in DevTools timelines. \`process.hrtime.bigint()\` gives nanoseconds as a BigInt. For micro-benchmarks, warm up first, run many iterations and compare distributions; JIT compilation and GC make single runs misleading. Node also ships \`node:diagnostics_channel\` and \`AsyncLocalStorage\`-based tracing used by OpenTelemetry to time requests end-to-end.`,
    },
  ],

  syntax: {
    body: "The perf_hooks toolbox at a glance:",
    code: {
      language: "javascript",
      code: `import { performance, PerformanceObserver, monitorEventLoopDelay } from "node:perf_hooks";

const t0 = performance.now();                 // high-res monotonic ms
performance.mark("db:start");
// ... work ...
performance.mark("db:end");
performance.measure("db", "db:start", "db:end");

new PerformanceObserver((list) => {
  for (const e of list.getEntries()) console.log(e.name, e.duration.toFixed(1), "ms");
}).observe({ entryTypes: ["measure"] });

const delay = monitorEventLoopDelay();        // histogram in nanoseconds
delay.enable();
const elu = performance.eventLoopUtilization(); // { idle, active, utilization }

// CLI
// node --cpu-prof server.js          -> CPU.<date>.<pid>.cpuprofile on exit
// node --inspect=127.0.0.1:9229 app  -> attach Chrome DevTools`,
    },
  },

  examples: [
    {
      id: "percentiles",
      title: "Computing latency percentiles",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Latencies (ms) recorded by a load test. One slow outlier.
const samples = [12, 15, 11, 14, 13, 250, 16, 12, 14, 13];

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  // nearest-rank method
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.max(0, rank - 1)];
}

const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
console.log("avg", avg);
console.log("p50", percentile(samples, 50));
console.log("p90", percentile(samples, 90));
console.log("p99", percentile(samples, 99));`,
      expectedOutput: `avg 37
p50 13
p90 16
p99 250`,
      explanation: "The average (37 ms) describes no real request: most took about 13 ms and one took 250 ms. Percentiles show both the typical experience (p50) and the tail (p99). Note the `[...values]` copy: `sort` mutates in place, and the default sort is lexicographic, so the numeric comparator is required.",
    },
    {
      id: "micro-measure",
      title: "Measuring a function with performance.now()",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function measure(label, fn, iterations = 1000) {
  for (let i = 0; i < 100; i++) fn(); // warm-up so the JIT can optimise
  const start = performance.now();
  for (let i = 0; i < iterations; i++) fn();
  const perCall = (performance.now() - start) / iterations;
  console.log(label, perCall.toFixed(4), "ms per call");
}

const data = Array.from({ length: 1000 }, (_, i) => ({ id: i, name: "item" + i }));

measure("JSON round-trip", () => JSON.parse(JSON.stringify(data)));
measure("structuredClone", () => structuredClone(data));
measure("map copy", () => data.map((d) => ({ ...d })));`,
      explanation: "This runs in the browser sandbox and prints three timings, but the numbers depend on your machine, engine version and what else is running, so no fixed output is given. The pattern matters: warm up, repeat many times, divide. Treat micro-benchmark results as hints; confirm any improvement with a load test of the real endpoint.",
    },
    {
      id: "memoize-ttl",
      title: "Advanced: caching an expensive call with TTL and request coalescing",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `let now = 0;                       // injected clock for determinism
let backendCalls = 0;

async function loadPrices(region) {  // pretend this takes 200 ms over the network
  backendCalls++;
  return { region, version: backendCalls };
}

function cached(fn, ttlMs) {
  const store = new Map();         // key -> { value: Promise, expires }
  return (key) => {
    const hit = store.get(key);
    if (hit && hit.expires > now) return hit.value;
    const value = fn(key).catch((err) => { store.delete(key); throw err; });
    store.set(key, { value, expires: now + ttlMs });
    return value;
  };
}

const getPrices = cached(loadPrices, 60_000);

// 3 concurrent requests share ONE backend call (the promise is cached)
const [a, b, c] = await Promise.all([getPrices("eu"), getPrices("eu"), getPrices("eu")]);
console.log(a.version, b.version, c.version, "calls:", backendCalls);

now = 30_000;
console.log((await getPrices("eu")).version, "calls:", backendCalls);

now = 61_000;                      // TTL expired
console.log((await getPrices("eu")).version, "calls:", backendCalls);`,
      expectedOutput: `1 1 1 calls: 1
1 calls: 1
2 calls: 2`,
      explanation: "Caching the **promise** (not the resolved value) coalesces concurrent misses into one backend call, preventing a thundering herd when a hot key expires. Failed promises are evicted so errors are not cached. In production add a size bound (see the LRU in *Memory management*) and expose hit-ratio metrics.",
    },
    {
      id: "keepalive-real",
      title: "Real-world: finding and fixing a hot path (Node only)",
      level: "real-world",
      language: "javascript",
      filename: "profile-session.sh / server.mjs",
      code: `// 1) Baseline: npx autocannon -c 50 -d 20 http://localhost:3000/report
//    -> p99 ≈ 900 ms, event-loop delay p99 ≈ 400 ms, ELU ≈ 0.98  (CPU-bound)
// 2) Profile:  node --cpu-prof server.mjs   (run load, then Ctrl+C)
//    Flame graph: 70% of samples in JSON.stringify <- buildReport <- handler
// 3) Fix: stop serialising the whole report per request

import http from "node:http";

let cachedBody = null, cachedAt = 0;

async function getReportBody() {
  if (cachedBody && Date.now() - cachedAt < 5_000) return cachedBody;
  const report = await buildReport();          // DB queries, aggregation
  cachedBody = Buffer.from(JSON.stringify(report)); // serialise once
  cachedAt = Date.now();
  return cachedBody;
}

http.createServer(async (req, res) => {
  const body = await getReportBody();
  res.writeHead(200, { "content-type": "application/json", "content-length": body.length });
  res.end(body);
}).listen(3000);

// 4) Re-measure: p99 and event-loop delay drop sharply, ELU falls well below 1.0.
//    Always confirm with the same load test as the baseline.`,
      explanation: "The workflow is the lesson: baseline, profile, fix the widest frame, re-measure with the same test. Here the fix caches the serialised Buffer for 5 seconds; a stale-for-5s report was acceptable to the business. Exact numbers depend on hardware and data size, which is why you compare runs rather than trusting absolute figures.",
    },
  ],

  visualization: {
    id: "node-event-loop",
    caption: "Add a long synchronous task to the call stack and watch every queued callback wait behind it. That waiting time is exactly what event-loop delay measures and why one CPU-heavy handler raises p99 latency for all requests.",
  },

  internals: `### How V8 executes and optimises your code

Source is parsed to bytecode and run by the **Ignition** interpreter, which records type feedback in feedback vectors. Hot functions are compiled by **Sparkplug** (fast baseline compiler), then **Maglev** (mid-tier optimiser) and finally **TurboFan** (top-tier optimiser) using that feedback. Optimised code contains guards (checks on hidden classes, small-integer types); if a guard fails, V8 **deoptimises** to the interpreter and may re-optimise later with broader feedback.

### Sampling profilers

\`--cpu-prof\` uses V8's sampling profiler: a separate thread interrupts the main thread at a fixed interval (default ~1 ms, adjustable with \`--cpu-prof-interval\`) and records the stack. Cost is low enough for staging; results are statistical, so short functions may not appear at all, and inlined functions are attributed to their callers.

### Event-loop delay measurement

\`monitorEventLoopDelay\` arms a libuv timer at the chosen resolution; when it fires it records how much later than scheduled it ran into an HDR histogram. ELU is computed by libuv tracking the time spent inside the poll phase's blocking wait (idle) versus everything else (active), so it costs almost nothing to read.

### Why throughput and latency trade off

Queueing theory (Little's law: concurrency = throughput × latency) explains why latency explodes as utilisation approaches 100 %: requests spend more time waiting than being served. Keeping CPU/ELU headroom (e.g. scale out at ~70 %) keeps tail latency stable.`,

  mistakes: [
    {
      title: "Optimising without measuring",
      explanation: "Rewriting loops or swapping libraries based on blog benchmarks rarely changes request latency. Profile first; the bottleneck is usually serialisation, I/O round-trips, missing indexes or blocking calls.",
    },
    {
      title: "Reporting averages instead of percentiles",
      explanation: "An average hides the slow tail that users and timeouts actually hit. Report p50, p95/p99 and max, and track them over time.",
      wrong: { language: "javascript", code: `metrics.gauge("latency_avg_ms", total / count);` },
      right: { language: "javascript", code: `// Histogram metric: lets the dashboard compute p50/p95/p99
latencyHistogram.observe({ route: "/orders" }, durationMs);` },
    },
    {
      title: "Synchronous work on the request path",
      explanation: "`readFileSync`, `pbkdf2Sync`, `zlib.gzipSync` or big synchronous loops block every concurrent request. Use async APIs or worker threads.",
      wrong: { language: "javascript", code: `app.post("/login", (req, res) => {\n  const hash = crypto.pbkdf2Sync(pw, salt, 600_000, 32, "sha256"); // blocks ~hundreds of ms\n});` },
      right: { language: "javascript", code: `const pbkdf2 = util.promisify(crypto.pbkdf2);\napp.post("/login", async (req, res) => {\n  const hash = await pbkdf2(pw, salt, 600_000, 32, "sha256"); // thread pool\n});` },
    },
    {
      title: "Creating a new client or connection per request",
      explanation: "Constructing a database client, Redis client or HTTP agent inside a handler pays connection and TLS setup every time and can exhaust server connection limits. Create clients once at startup and reuse them (pooling).",
    },
    {
      title: "Benchmarking with NODE_ENV unset or with --inspect attached",
      explanation: "Frameworks (Express view caching, React SSR) behave differently in development mode, and an attached debugger slows execution. Benchmark the production configuration.",
    },
  ],

  bestPractices: [
    "Follow the loop: baseline load test → profile → fix the biggest cost → re-run the same test.",
    "Export latency histograms, event-loop delay p99 and ELU as metrics, and alert on them.",
    "Keep the main thread free: no `*Sync` APIs or heavy CPU work in handlers; use worker threads for CPU tasks.",
    "Reuse connections: database pools, keep-alive HTTP agents, one shared `fetch`/undici dispatcher.",
    "Cache expensive results with TTLs and size bounds; coalesce concurrent misses.",
    "Send less data: pagination, field selection, compression at the proxy or CDN.",
    "Initialise object fields consistently in constructors; avoid `delete` on hot objects.",
    "Leave CPU headroom (scale out before ~70-80 % utilisation) to keep tail latency stable.",
  ],

  interview: [
    {
      question: "A Node API has a fine average latency but p99 latency of several seconds. How do you investigate?",
      answer: "Check event-loop delay and ELU first: if they are high, something is blocking the main thread (synchronous I/O, large JSON, CPU-heavy code, long GC pauses). Capture a CPU profile under load (`--cpu-prof` or DevTools) and look at the widest frames in the flame graph. If the loop is healthy, the time is spent waiting on I/O: trace downstream calls (database, HTTP) with OpenTelemetry, check connection pool saturation and slow queries. Fix the largest contributor and re-run the same load test.",
      level: "advanced",
    },
    {
      question: "What is event-loop utilisation and how is it different from CPU usage?",
      answer: "ELU is the fraction of wall time the event loop was active (running JS and callbacks) rather than idle waiting for I/O in the poll phase. CPU usage counts all threads in the process (thread pool, GC helper threads, JIT compiler), so a process can show 150 % CPU with ELU 0.4, or ELU near 1.0 while the machine has idle cores. ELU near 1.0 means the JS thread is saturated and more traffic will only queue.",
      level: "intermediate",
    },
    {
      question: "What are hidden classes and inline caches, and when should you care?",
      answer: "V8 gives objects with the same property layout the same hidden class (map). Property access sites cache the maps they have seen (inline caches) so repeated access is a fast offset load. Sites that see many different shapes become megamorphic and slow, and broken assumptions trigger deoptimisation. You should only care inside a profiled hot path: keep object shapes consistent and types stable there.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "latency-summary",
      title: "Summarise load-test latencies",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `summarize(samples)` that takes an array of latencies in milliseconds and returns `{ count, min, max, p50, p99 }` using the **nearest-rank** percentile method: sort ascending, rank = `Math.ceil(p / 100 * n)`, value = `sorted[rank - 1]`. Do not mutate the input array. For an empty array return `{ count: 0, min: null, max: null, p50: null, p99: null }`.",
      requirements: ["Numeric (not lexicographic) sort", "Do not mutate the input", "Nearest-rank percentiles", "Handle empty input"],
      input: `summarize([30, 10, 20, 40, 1000])`,
      expectedOutput: `{ count: 5, min: 10, max: 1000, p50: 30, p99: 1000 }`,
      starter: `function summarize(samples) {
  const sorted = samples.sort();
  const pick = (p) => sorted[Math.floor((p / 100) * sorted.length)];
  return { count: samples.length, min: sorted[0], max: sorted[sorted.length - 1], p50: pick(50), p99: pick(99) };
}
`,
      hints: [
        "`sort()` without a comparator compares strings: 1000 sorts before 20. It also mutates the original.",
        "Use `[...samples].sort((a, b) => a - b)` and `sorted[Math.ceil(p / 100 * n) - 1]`; return early for `n === 0`.",
      ],
      tests: [
        { description: "basic", call: `summarize([30, 10, 20, 40, 1000])`, expected: { count: 5, min: 10, max: 1000, p50: 30, p99: 1000 } },
        { description: "does not mutate input", call: `(() => { const a = [3, 1, 2]; summarize(a); return a; })()`, expected: [3, 1, 2] },
        { description: "100 samples", call: `summarize(Array.from({ length: 100 }, (_, i) => 100 - i))`, expected: { count: 100, min: 1, max: 100, p50: 50, p99: 99 } },
        { description: "empty input", call: `summarize([])`, expected: { count: 0, min: null, max: null, p50: null, p99: null }, hidden: true },
      ],
      solution: `function summarize(samples) {
  const n = samples.length;
  if (n === 0) return { count: 0, min: null, max: null, p50: null, p99: null };
  const sorted = [...samples].sort((a, b) => a - b);
  const pick = (p) => sorted[Math.max(1, Math.ceil((p / 100) * n)) - 1];
  return { count: n, min: sorted[0], max: sorted[n - 1], p50: pick(50), p99: pick(99) };
}`,
      explanation: "The starter has three classic bugs: default lexicographic sort, mutation of the caller's array, and an off-by-one percentile formula. Load-testing tools use histograms (e.g. HDR histograms) rather than sorting raw samples, but the percentile definition is the same idea.",
    },
    {
      kind: "code",
      id: "coalescing-cache",
      title: "Cache with TTL and request coalescing",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createCache(loader, ttlMs, clock)\` returning \`get(key)\`. \`loader(key)\` returns a promise; \`clock()\` returns the current time in ms.

- Concurrent \`get\` calls for the same key while a load is in flight must share **one** loader call.
- A successful value is reused until \`ttlMs\` after it was requested (expiry = time of the load + ttlMs; expired when \`clock() >= expiry\`).
- A rejected load must **not** be cached: the next \`get\` calls the loader again.`,
      requirements: ["Cache the promise, not the value", "Respect TTL using the injected clock", "Evict on rejection"],
      starter: `function createCache(loader, ttlMs, clock) {
  return async (key) => loader(key);
}
`,
      hints: [
        "Store `{ promise, expires }` in a Map keyed by `key`.",
        "On a miss, create the promise with `.catch(err => { map.delete(key); throw err; })` before storing it.",
      ],
      tests: [
        {
          description: "coalesces concurrent calls",
          call: `(async () => { let calls = 0; const get = createCache(async (k) => { calls++; return k + calls; }, 1000, () => 0); const r = await Promise.all([get("a"), get("a"), get("a")]); return [r, calls]; })()`,
          expected: [["a1", "a1", "a1"], 1],
        },
        {
          description: "expires after ttl",
          call: `(async () => { let t = 0, calls = 0; const get = createCache(async () => ++calls, 100, () => t); await get("k"); t = 99; const b = await get("k"); t = 100; const c = await get("k"); return [b, c, calls]; })()`,
          expected: [1, 2, 2],
        },
        {
          description: "does not cache failures",
          call: `(async () => { let calls = 0; const get = createCache(async () => { calls++; if (calls === 1) throw new Error("down"); return "ok"; }, 1000, () => 0); let first; try { await get("x"); } catch (e) { first = e.message; } const second = await get("x"); return [first, second, calls]; })()`,
          expected: ["down", "ok", 2],
          hidden: true,
        },
      ],
      solution: `function createCache(loader, ttlMs, clock) {
  const entries = new Map();
  return (key) => {
    const hit = entries.get(key);
    if (hit && clock() < hit.expires) return hit.promise;
    const promise = loader(key).catch((err) => {
      if (entries.get(key)?.promise === promise) entries.delete(key);
      throw err;
    });
    entries.set(key, { promise, expires: clock() + ttlMs });
    return promise;
  };
}`,
      explanation: "Storing the in-flight promise collapses N concurrent misses into one backend call, which protects databases and upstream APIs when a hot key expires. The identity check before deleting avoids removing a newer entry that replaced the failed one. Production caches also bound their size (LRU) so memory cannot grow without limit.",
    },
  ],

  quiz: [
    {
      id: "q-perf-p99",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why do performance dashboards show p99 latency rather than only the average?",
      options: ["p99 is cheaper to compute", "Averages hide the slow tail that real users and timeouts experience", "p99 is always lower than the average", "Load-testing tools cannot compute averages"],
      answer: 1,
      explanation: "A few very slow requests barely move the average but determine user experience and timeout failures. p99 shows the latency 1 % of requests exceed.",
    },
    {
      id: "q-perf-elu",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Under load, event-loop utilisation is 0.99 and event-loop delay p99 is 600 ms, while the database reports low load. What is the most likely cause?",
      options: ["Slow database queries", "CPU-bound or synchronous work on the main JavaScript thread", "Too few database connections", "Network latency to clients"],
      answer: 1,
      optionNotes: ["Waiting on a slow database leaves the loop idle, not busy.", null, "Pool exhaustion makes requests wait but the loop stays idle.", "Network waits do not keep the loop active."],
      explanation: "A saturated loop with a healthy database means JavaScript itself is the bottleneck: profile the CPU to find the hot function.",
    },
    {
      id: "q-perf-flame",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In a flame graph, the width of a frame represents how much of the sampled time that function (and its children) was on the stack.",
      answer: true,
      explanation: "Width is the share of samples. The x-axis is not time order; it is usually sorted alphabetically or by merging identical stacks.",
    },
    {
      id: "q-perf-flag",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which Node.js CLI flag writes a `.cpuprofile` file when the process exits? (`node ____ server.js`)",
      accepted: ["--cpu-prof"],
      explanation: "`--cpu-prof` starts the V8 sampling profiler at startup and writes the profile on exit; `--cpu-prof-dir` and `--cpu-prof-interval` tune it.",
    },
    {
      id: "q-perf-shapes",
      format: "single",
      category: "bug",
      difficulty: "hard",
      code: {
        language: "javascript",
        code: `function makePoint(x, y, withLabel) {
  const p = {};
  if (withLabel) p.label = "pt";
  p.x = x;
  p.y = y;
  return p;
}`,
      },
      prompt: "A profiled hot loop calls `distance(makePoint(...))` millions of times. What V8 issue does this factory create?",
      options: ["It leaks memory", "Points get different hidden classes (property order differs), making property access polymorphic", "It forces garbage collection on every call", "Nothing: V8 ignores property order"],
      answer: 1,
      explanation: "Objects built with different property orders get different hidden classes, so `p.x` access sites see multiple maps. Initialise all fields in the same order (e.g. `{ label: withLabel ? \"pt\" : undefined, x, y }`).",
    },
  ],

  recap: [
    "Measure, profile, fix the biggest cost, re-measure: never optimise on guesses.",
    "Report latency percentiles (p50/p99/max), not averages.",
    "Event-loop delay and ELU tell you whether the JavaScript thread is the bottleneck.",
    "`--cpu-prof`, `--inspect` + DevTools, 0x and Clinic.js turn CPU time into flame graphs.",
    "Biggest wins: no sync work on hot paths, caching and coalescing, connection reuse, smaller payloads.",
    "Stable object shapes keep V8's inline caches fast; deopts only matter in profiled hot code.",
  ],

  flashcards: [
    { id: "fc-perf-elu", kind: "definition", front: "Event-loop utilisation (ELU)?", back: "Fraction of time the event loop was active (running JS/callbacks) vs idle in the poll phase. Near 1.0 = JS thread saturated." },
    { id: "fc-perf-cpuprof", kind: "syntax", front: "How to capture a CPU profile without extra tools?", back: "`node --cpu-prof app.js`, then open the `.cpuprofile` in Chrome DevTools or VS Code." },
    { id: "fc-perf-percentile", kind: "concept", front: "Why p99 over average?", back: "Averages hide the tail; p99 shows the latency the slowest 1 % of requests exceed, which drives timeouts and user experience." },
    { id: "fc-perf-ic", kind: "interview", front: "Monomorphic vs megamorphic property access?", back: "Monomorphic: the access site sees one hidden class (fast). Megamorphic: many shapes (slow generic lookup)." },
    { id: "fc-perf-coalesce", kind: "concept", front: "Request coalescing?", back: "Caching the in-flight promise so concurrent misses for the same key share one backend call." },
  ],

  references: [
    { label: "Node.js API: Performance measurement (perf_hooks)", url: "https://nodejs.org/api/perf_hooks.html" },
    { label: "Node.js Learn: Profiling Node.js applications", url: "https://nodejs.org/en/learn/getting-started/profiling" },
    { label: "Node.js Learn: Flame graphs", url: "https://nodejs.org/en/learn/diagnostics/flame-graphs" },
    { label: "Node.js CLI: --cpu-prof", url: "https://nodejs.org/api/cli.html#--cpu-prof" },
    { label: "V8 blog: Maglev", url: "https://v8.dev/blog/maglev" },
    { label: "autocannon", url: "https://github.com/mcollina/autocannon" },
  ],
};

export default performanceAndProfiling;
