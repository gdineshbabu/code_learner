import type { Lesson } from "@/types/content";

const memoryManagement: Lesson = {
  slug: "memory-management",
  title: "Memory Management: the V8 Heap, Garbage Collection and Leaks",
  level: "advanced",
  minutes: 45,
  summary: "How Node uses memory: V8's generational heap and garbage collector, process.memoryUsage(), heap limits in containers, the usual leak patterns, heap snapshots, and weak references.",
  objectives: [
    "Describe V8's generational heap (new space, old space) and how Scavenge and Mark-Sweep-Compact work",
    "Read process.memoryUsage() and tell heap growth from Buffer/external growth",
    "Size the heap correctly for containers with --max-old-space-size",
    "Recognise the four classic leak patterns and fix them",
    "Find a leak by comparing heap snapshots, and use WeakMap/WeakRef where appropriate",
  ],
  keyConcepts: ["Reachability", "New space / old space", "Scavenge", "Mark-Sweep-Compact", "Orinoco (parallel, concurrent, incremental GC)", "rss / heapUsed / external / arrayBuffers", "--max-old-space-size", "Heap snapshot", "Retainers", "WeakMap / WeakRef / FinalizationRegistry"],

  what: `JavaScript manages memory automatically: you allocate by creating objects, and V8's **garbage collector (GC)** frees objects that are no longer **reachable** from a root (global object, the current call stack, active handles, closures that are themselves reachable).

A Node process's memory has several parts:

| Part | What lives there |
|---|---|
| **V8 heap** | JS objects, strings, closures, arrays (\`heapTotal\`, \`heapUsed\`) |
| **External / ArrayBuffers** | Buffer and ArrayBuffer backing stores allocated outside the JS heap |
| **Native** | libuv, OpenSSL, compiled code, thread stacks, addon allocations |
| **RSS** | Resident set size: everything the OS has in RAM for the process |

A **memory leak** in a garbage-collected language is not "forgot to free"; it is "something still references data you no longer need", so the GC must keep it.`,

  why: `Long-running servers magnify small leaks. A cache that grows by 1 KB per request reaches gigabytes in a day. The symptoms are familiar: RSS climbs steadily, GC pauses grow longer (raising p99 latency), and eventually the process dies with \`FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory\` or is **OOM-killed** by the container runtime (exit code 137) with no JavaScript stack at all.

Understanding the heap lets you set correct limits for your container, distinguish real leaks from normal heap growth, and find the retaining reference quickly instead of restarting pods on a schedule.`,

  how: `V8 uses a **generational** heap based on the observation that most objects die young:

1. New objects are allocated in the **young generation** (new space), a small region split into two semi-spaces. When it fills, a **Scavenge** (minor GC) copies live objects to the other semi-space; objects that survive two scavenges are **promoted** to the old generation. Scavenges are frequent and fast because they only touch live objects.
2. The **old generation** (old space) holds long-lived objects. It is collected by **Mark-Sweep-Compact** (major GC): mark everything reachable from roots, sweep (free) the rest, and compact fragmented pages.
3. The **Orinoco** project made the GC parallel (several helper threads), concurrent (marking runs while JavaScript runs) and incremental (work split into small steps), so main-thread pauses are usually milliseconds.

The old-space limit is set by \`--max-old-space-size\` (MiB). When the heap cannot grow further, V8 runs last-resort GCs and then aborts the process.`,

  subtopics: [
    {
      title: "Reading process.memoryUsage()",
      body: `\`process.memoryUsage()\` returns bytes:

- \`rss\`: total resident memory of the process (heap + native + code + stacks). What the container limit is compared against.
- \`heapTotal\`: memory V8 has reserved for the JS heap; \`heapUsed\`: what live (and not-yet-collected) objects occupy.
- \`external\`: memory of C++ objects bound to JS objects, including Buffer contents.
- \`arrayBuffers\`: the part of \`external\` used by ArrayBuffers and Buffers.

\`process.memoryUsage.rss()\` is a cheaper call when you only need RSS. Diagnose by trend: \`heapUsed\` growing after each major GC points to a JS leak; \`external\`/\`arrayBuffers\` growing points to retained Buffers (e.g. accumulated request bodies); RSS growing while both are flat points to native memory or allocator fragmentation.`,
      code: {
        language: "javascript",
        code: `const mb = (n) => (n / 1024 / 1024).toFixed(1) + " MB";
const m = process.memoryUsage();
console.log({ rss: mb(m.rss), heapUsed: mb(m.heapUsed), heapTotal: mb(m.heapTotal), external: mb(m.external) });
// e.g. { rss: '48.3 MB', heapUsed: '5.1 MB', heapTotal: '6.9 MB', external: '1.6 MB' } (varies)`,
      },
    },
    {
      title: "Heap limits and containers",
      body: `V8 picks a default old-space limit from available memory. Since Node 20 this calculation is **cgroup-aware**, so in a container with a 2 GiB memory limit the heap limit is derived from 2 GiB rather than the host's RAM. Still, the heap is only part of RSS: Buffers, native memory and thread stacks need room too.

Common practice: set \`--max-old-space-size\` explicitly to roughly **50-75 % of the container limit** (e.g. \`NODE_OPTIONS=--max-old-space-size=1536\` for a 2 GiB pod). Too high and the kernel OOM-kills the process (exit 137, no stack trace); too low and V8 throws "heap out of memory" under legitimate load. Check the effective limit with \`v8.getHeapStatistics().heap_size_limit\`.`,
    },
    {
      title: "The classic leak patterns",
      body: `1. **Unbounded caches and collections**: a module-level \`Map\` keyed by user id, request id or URL that is never pruned. Fix with an LRU size bound and TTL.
2. **Listeners never removed**: \`emitter.on\` inside a request handler on a long-lived emitter (see *Events*). Each closure retains its request. Node warns at 11 listeners (\`MaxListenersExceededWarning\`).
3. **Closures retaining large objects**: a callback that only needs \`req.id\` but closes over the whole \`req\` (and its body), stored in a long-lived structure.
4. **Timers and intervals**: \`setInterval\` never cleared keeps its callback and everything it references alive; same for pending promises that never settle and hold references.

Others: accumulating logs/metrics in arrays, global variables created by accident (impossible in ESM/strict mode), and AsyncLocalStorage stores holding big objects.`,
    },
    {
      title: "Heap snapshots: finding what retains memory",
      body: `A heap snapshot is a full graph of the JS heap. Ways to take one:

- \`v8.writeHeapSnapshot()\` from code (or behind an admin endpoint / signal handler).
- \`node --heapsnapshot-signal=SIGUSR2 app.js\`, then \`kill -USR2 <pid>\`.
- \`node --heapsnapshot-near-heap-limit=2 app.js\` writes up to 2 snapshots automatically when nearing the limit.
- Chrome DevTools (\`--inspect\`), Memory tab.

Technique: take snapshot A after warm-up, apply load, force/allow GC, take snapshot B, then use DevTools **Comparison** view sorted by "Size Delta". Open a growing constructor (e.g. \`IncomingMessage\`, \`Array\`, a class of yours) and read the **Retainers** panel bottom-up until you reach your code: that chain is the reference keeping memory alive. Snapshots pause the process and need roughly the heap size again in memory, so take them on a single instance taken out of rotation.`,
    },
    {
      title: "WeakMap, WeakRef and FinalizationRegistry",
      body: `- **WeakMap / WeakSet** hold keys weakly: an entry does not keep its key object alive. Perfect for attaching metadata to objects you do not own (per-request data keyed by the request, per-socket state) without leaking. Keys must be objects (or non-registered symbols); WeakMaps are not iterable and have no size.
- **WeakRef** holds a reference that does not prevent collection; \`ref.deref()\` returns the object or \`undefined\`.
- **FinalizationRegistry** calls a cleanup callback some time *after* an object is collected.

GC timing is unspecified: never rely on finalizers for correctness (closing files, releasing locks). Use explicit \`close()\`/\`using\` for resources and weak structures only for caches and metadata.`,
    },
  ],

  syntax: {
    body: "Memory diagnostics toolbox:",
    code: {
      language: "bash",
      code: `# Heap limit (MiB) for old space
node --max-old-space-size=1536 server.js
NODE_OPTIONS="--max-old-space-size=1536" npm start

# Snapshots
node --heapsnapshot-signal=SIGUSR2 server.js     # kill -USR2 <pid>
node --heapsnapshot-near-heap-limit=2 server.js  # auto-dump before OOM

# GC tracing (verbose, for investigation only)
node --trace-gc server.js
# [12345:0x...]  1520 ms: Scavenge 6.1 (8.3) -> 5.4 (9.3) MB, 1.2 / 0.0 ms ...

# In code
#   import v8 from "node:v8";
#   v8.getHeapStatistics().heap_size_limit
#   v8.writeHeapSnapshot()  -> "Heap.20261208.101500.4242.0.001.heapsnapshot"`,
    },
  },

  examples: [
    {
      id: "lru-cache",
      title: "A bounded LRU cache with Map",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Map preserves insertion order, so the first key is the least recently used
class LRU {
  constructor(max) { this.max = max; this.map = new Map(); }
  get(key) {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key);
    this.map.delete(key);        // move to the "most recent" end
    this.map.set(key, value);
    return value;
  }
  set(key, value) {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);   // evict
    }
  }
}

const cache = new LRU(2);
cache.set("a", 1);
cache.set("b", 2);
cache.get("a");          // a is now most recent
cache.set("c", 3);       // evicts b
console.log([...cache.map.keys()]);
console.log(cache.get("b"));`,
      expectedOutput: `[ 'a', 'c' ]
undefined`,
      explanation: "An unbounded `Map` used as a cache is the most common leak in Node services. A size bound turns 'grows forever' into 'uses at most N entries'. Libraries such as `lru-cache` add TTLs, size-by-bytes and stale-while-revalidate on the same idea.",
    },
    {
      id: "weakmap-semantics",
      title: "WeakMap: per-object metadata without keeping objects alive",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const meta = new WeakMap();

function track(req) {
  meta.set(req, { startedAt: 1000, retries: 0 });
}

let req = { url: "/orders" };
track(req);
console.log(meta.has(req), meta.get(req).retries);

// WeakMaps only accept objects (or non-registered symbols) as keys
try {
  meta.set("req-1", {});
} catch (err) {
  console.log(err.constructor.name);
}

// Not iterable and no size: you cannot observe which keys are still alive
console.log("size" in meta, typeof meta[Symbol.iterator]);

req = null; // the entry is now collectable along with the request object`,
      expectedOutput: `true 0
TypeError
false undefined`,
      explanation: "A WeakMap entry lives exactly as long as its key is reachable from somewhere else. Using a normal `Map` here would retain every request forever. The lack of iteration and `size` is deliberate: exposing them would make GC timing observable.",
    },
    {
      id: "closure-retention",
      title: "Advanced: a closure that retains far more than it needs",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const pending = new Map(); // long-lived: callbacks awaiting a webhook

function registerBad(req) {
  // The closure references req, so the whole request (with its 5 MB body) is retained
  pending.set(req.id, () => "done " + req.id);
}

function registerGood(req) {
  const id = req.id;          // copy only what the callback needs
  pending.set(id, () => "done " + id);
}

const bigBody = "x".repeat(5_000_000);
registerBad({ id: "r1", body: bigBody });
registerGood({ id: "r2", body: bigBody });

console.log(pending.get("r1")(), pending.get("r2")());
console.log("pending entries:", pending.size);
// Also delete entries when the webhook arrives or after a timeout:
pending.delete("r1");
pending.delete("r2");
console.log("pending entries:", pending.size);`,
      expectedOutput: `done r1 done r2
pending entries: 2
pending entries: 0`,
      explanation: "Both callbacks behave the same, but `registerBad` keeps the entire request object reachable through the closure as long as the Map entry exists. Copy primitives out before creating long-lived closures, and always remove entries on completion and on timeout; otherwise lost webhooks become a slow leak.",
    },
    {
      id: "leak-hunt",
      title: "Real-world: hunting a leak with heap snapshots (Node only)",
      level: "real-world",
      language: "javascript",
      filename: "server.mjs",
      code: `import http from "node:http";
import v8 from "node:v8";

const seen = new Map(); // BUG: grows by one entry per unique session, never pruned

http.createServer((req, res) => {
  if (req.url === "/__heapdump" && req.socket.remoteAddress === "127.0.0.1") {
    const file = v8.writeHeapSnapshot(); // blocks while writing
    res.end(file + "\\n");
    return;
  }
  const session = req.headers["x-session"] ?? crypto.randomUUID();
  seen.set(session, { headers: req.headers, at: Date.now() });
  res.end("ok\\n");
}).listen(3000);

// Procedure:
// 1. curl localhost:3000/__heapdump         -> Heap.<date>.<pid>.0.001.heapsnapshot
// 2. npx autocannon -c 50 -d 60 localhost:3000
// 3. curl localhost:3000/__heapdump         -> Heap.<date>.<pid>.0.002.heapsnapshot
// 4. DevTools > Memory > load both > "Comparison": Object and Map entries grow by
//    tens of thousands; Retainers: table in Map -> seen in (closure) -> server.mjs
// 5. Fix: bounded LRU with TTL, or store only what is needed.`,
      explanation: "Snapshot comparison turns 'memory keeps growing' into a concrete retaining path ending at a variable in your code. Protect any diagnostic endpoint (here: localhost only), and remember snapshots block the event loop and need extra memory, so take them from an instance removed from the load balancer.",
    },
  ],

  internals: `### Pointer compression and heap layout

V8 can store pointers as 32-bit offsets within a 4 GiB "cage" (pointer compression), which shrinks heap usage substantially. Chrome enables it; official Node builds do **not** by default (it would cap the heap at 4 GiB), so object pointers in Node are 64-bit.

### Young generation

New space is small (a few to tens of MiB, tunable with \`--max-semi-space-size\`). Scavenge is a Cheney-style copying collector: it copies reachable objects and leaves garbage behind for free, so cost is proportional to *survivors*, not garbage. Allocating many short-lived objects is therefore cheap; promoting many medium-lived objects (e.g. request data kept for seconds) is what makes old-space GC expensive. Write barriers record old-to-new pointers so a scavenge does not have to scan the whole old space.

### Old generation

Major GC uses tri-colour marking. With Orinoco, marking starts concurrently on helper threads when the heap approaches a limit, the main thread does a short finalisation pause, sweeping runs concurrently, and compaction is done in parallel on selected fragmented pages. Large objects (over ~half a page) live in a dedicated large-object space and are never moved.

### Buffers and external memory

Buffer contents live outside the V8 heap (Node's allocator, with a pool for small Buffers created with \`Buffer.from\`/\`allocUnsafe\`). V8 is told about this external memory so that it can trigger GCs when external usage grows; the backing store is freed when the owning JS object is collected. That is why a leaked reference to a small Buffer slice can retain a whole 8 KiB pool slab or a large parent buffer.`,

  mistakes: [
    {
      title: "Using a module-level Map as an unbounded cache",
      explanation: "Every unique key adds an entry forever. Bound the size (LRU) and add TTLs, or use an external cache such as Redis.",
      wrong: { language: "javascript", code: `const cache = new Map();\nexport async function getUser(id) {\n  if (!cache.has(id)) cache.set(id, await db.findUser(id));\n  return cache.get(id);\n}` },
      right: { language: "javascript", code: `import { LRUCache } from "lru-cache";\nconst cache = new LRUCache({ max: 10_000, ttl: 60_000 });\nexport async function getUser(id) {\n  let user = cache.get(id);\n  if (!user) cache.set(id, (user = await db.findUser(id)));\n  return user;\n}` },
    },
    {
      title: "Setting --max-old-space-size equal to (or above) the container limit",
      explanation: "The heap is only part of RSS. If the heap is allowed to reach the container limit, Buffers and native memory push RSS over it and the kernel OOM-kills the process (exit 137) with no diagnostics. Leave 25-50 % headroom.",
    },
    {
      title: "Clearing intervals and listeners only on the happy path",
      explanation: "An interval started per connection must be cleared when the connection closes for any reason, including errors.",
      wrong: { language: "javascript", code: `ws.on("open", () => {\n  const t = setInterval(() => ws.ping(), 30_000);\n  ws.on("message", (m) => { if (m === "bye") clearInterval(t); });\n});` },
      right: { language: "javascript", code: `ws.on("open", () => {\n  const t = setInterval(() => ws.ping(), 30_000);\n  ws.once("close", () => clearInterval(t)); // runs on every kind of disconnect\n});` },
    },
    {
      title: "Relying on FinalizationRegistry to release resources",
      explanation: "Finalizers may run late or never (e.g. at process exit). Close files, sockets and DB connections explicitly; use weak references only for caches and metadata.",
    },
    {
      title: "Calling global.gc() to 'fix' memory",
      explanation: "Forcing GC (only available with `--expose-gc`) pauses the process and does not free reachable objects, which is what a leak is. Find the retainer instead.",
    },
  ],

  bestPractices: [
    "Export `rss`, `heapUsed` and `external` as metrics and alert on steady growth, not on single spikes.",
    "Set `--max-old-space-size` to ~50-75 % of the container memory limit.",
    "Bound every in-memory cache or collection by size and time.",
    "Remove listeners, intervals and pending-map entries on every exit path (close, error, timeout).",
    "Copy only the fields a long-lived closure needs; do not capture whole requests.",
    "Use `--heapsnapshot-near-heap-limit` in staging and compare snapshots to find retainers.",
    "Use WeakMap for metadata attached to objects you do not own.",
    "Stream large payloads instead of buffering them in memory (see the *Streams* lesson).",
  ],

  interview: [
    {
      question: "How does V8's garbage collector work at a high level?",
      answer: "It is generational. New objects go into a small young generation collected by Scavenge, a copying collector whose cost depends on survivors; objects surviving two scavenges are promoted to the old generation. The old generation is collected by Mark-Sweep-Compact: mark everything reachable from roots, sweep unreachable objects and compact fragmented pages. The Orinoco work makes marking concurrent and incremental and sweeping/compaction parallel, so main-thread pauses are short.",
      level: "intermediate",
    },
    {
      question: "A pod restarts every few hours with exit code 137. What is happening and how do you approach it?",
      answer: "Exit 137 is SIGKILL, typically the kernel OOM killer enforcing the container memory limit, so RSS exceeded the limit. Check whether the V8 heap limit is set below the container limit (if not, set --max-old-space-size to ~50-75 % so V8 fails with a diagnosable heap OOM first). Graph heapUsed, external and rss to see which grows. If the heap grows, take heap snapshots before and after load and compare to find the retainer; if external grows, look for retained Buffers; if only RSS grows, suspect native memory or fragmentation.",
      level: "advanced",
    },
    {
      question: "When would you use a WeakMap instead of a Map?",
      answer: "When the key is an object whose lifetime you do not control and the value is derived metadata that should disappear with the object, for example per-request or per-socket data, or memoised results keyed by an object. A WeakMap does not keep its keys alive, so entries vanish when the key is collected. It is not iterable and has no size, so it is unsuitable when you need to enumerate entries or use primitive keys.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "lru-ttl",
      title: "LRU cache with TTL",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`class TtlLru\` with \`constructor(max, ttlMs, clock)\`, \`get(key)\`, \`set(key, value)\` and a \`size\` getter.

- At most \`max\` entries; when full, evict the **least recently used** (a \`get\` hit counts as use).
- An entry expires \`ttlMs\` after it was **set**; \`get\` of an expired entry returns \`undefined\` and deletes it. Expired when \`clock() >= setAt + ttlMs\`.
- \`clock()\` returns the current time in ms.`,
      requirements: ["Bounded by max", "LRU order updated on get", "TTL based on set time", "size reflects stored entries"],
      starter: `class TtlLru {
  constructor(max, ttlMs, clock) {
    this.map = new Map();
  }
  get(key) {
    return this.map.get(key);
  }
  set(key, value) {
    this.map.set(key, value);
  }
  get size() {
    return this.map.size;
  }
}
`,
      hints: [
        "Store `{ value, expires }` in a Map; Map iteration order is insertion order.",
        "On a get hit, delete and re-insert the key to mark it most recent; on set, evict `this.map.keys().next().value` while size > max.",
      ],
      tests: [
        { description: "evicts least recently used", call: `(() => { const c = new TtlLru(2, 1000, () => 0); c.set("a", 1); c.set("b", 2); c.get("a"); c.set("c", 3); return [c.get("a"), c.get("b") ?? "evicted", c.get("c"), c.size]; })()`, expected: [1, "evicted", 3, 2] },
        { description: "expires after ttl", call: `(() => { let t = 0; const c = new TtlLru(5, 100, () => t); c.set("k", "v"); t = 99; const before = c.get("k"); t = 100; const after = c.get("k"); return [before, after ?? "expired", c.size]; })()`, expected: ["v", "expired", 0] },
        { description: "set refreshes value and ttl", call: `(() => { let t = 0; const c = new TtlLru(5, 100, () => t); c.set("k", 1); t = 80; c.set("k", 2); t = 150; return [c.get("k"), c.size]; })()`, expected: [2, 1], hidden: true },
      ],
      solution: `class TtlLru {
  constructor(max, ttlMs, clock) {
    this.max = max;
    this.ttlMs = ttlMs;
    this.clock = clock;
    this.map = new Map();
  }
  get(key) {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (this.clock() >= entry.expires) {
      this.map.delete(key);
      return undefined;
    }
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }
  set(key, value) {
    this.map.delete(key);
    this.map.set(key, { value, expires: this.clock() + this.ttlMs });
    while (this.map.size > this.max) {
      this.map.delete(this.map.keys().next().value);
    }
  }
  get size() {
    return this.map.size;
  }
}`,
      explanation: "A JavaScript Map is already an ordered hash map, so deleting and re-inserting moves a key to the end in O(1), giving an LRU without a separate linked list. The TTL bounds staleness, and the size bound guarantees the cache cannot become a memory leak however many distinct keys arrive.",
    },
    {
      kind: "self-check",
      id: "diagnose-memory",
      title: "Diagnose a memory incident",
      difficulty: "hard",
      language: "text",
      prompt: `A Node 24 API runs in Kubernetes with a 1 GiB memory limit and no Node flags. Dashboards over 6 hours show: \`rss\` 300 MB → 1 GiB then a restart with exit code 137; \`heapUsed\` 120 MB → 850 MB, rising after every major GC; \`external\` flat at 20 MB. The service keeps an in-memory map of WebSocket clients and a per-user rate-limit map.

Write an incident analysis: what the numbers tell you, the immediate mitigation, how you would find the root cause, and the likely fixes.`,
      requirements: ["Interpret each metric", "Give a mitigation", "Describe a snapshot-based investigation", "Propose concrete fixes"],
      hints: [
        "Which of heap vs external is growing, and what does exit 137 mean?",
        "Think about the two long-lived maps: when are entries removed? Take snapshots before and after load and look at retainers.",
      ],
      checklist: [
        "Identifies exit 137 as a SIGKILL from the OOM killer because RSS hit the container limit",
        "Concludes the leak is in the JS heap (heapUsed rising after major GCs, external flat)",
        "Recommends setting --max-old-space-size below the limit (~600-750 MB) plus --heapsnapshot-near-heap-limit",
        "Describes comparing two heap snapshots and following Retainers to the owning Map",
        "Proposes removing WebSocket entries on close/error and bounding/expiring the rate-limit map (or moving it to Redis)",
      ],
      solution: `Analysis
- Exit 137 = SIGKILL: the kernel OOM killer terminated the container when RSS reached the 1 GiB limit. No JS stack trace because V8 never got to throw.
- heapUsed grows and does not drop after major GCs -> objects remain reachable: a JS-level leak. external is flat, so Buffers are not the cause.
- Without --max-old-space-size the heap limit is derived from the cgroup limit, leaving too little room for non-heap memory.

Mitigation
- NODE_OPTIONS="--max-old-space-size=700 --heapsnapshot-near-heap-limit=1" so the process fails as a diagnosable heap OOM and writes a snapshot.
- Temporarily raise replicas/limits; alert on heapUsed slope.

Investigation
- On one instance removed from the load balancer (or in staging with replayed traffic): snapshot after warm-up, run load 15-30 min, snapshot again.
- DevTools Comparison view sorted by Size Delta; expand the growing types (e.g. WebSocket, Object, Array) and follow Retainers to "clients" or "rateLimits" maps in our modules.

Likely fixes
- WebSocket map: delete the client in a single 'close' handler (fires after errors too); clear per-client intervals there.
- Rate-limit map: store a window per user with an expiry and sweep expired entries, use a bounded LRU, or move to Redis with TTL (also needed for multiple replicas).
- Add a regression test: open/close 10k fake connections and assert map size returns to 0.`,
      explanation: "The skill is reading which memory segment grows, then using snapshots to find the retaining path. Long-lived maps keyed by connections or users are the usual suspects, and they need removal on every exit path plus a bound.",
    },
  ],

  quiz: [
    {
      id: "q-mem-scavenge",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why is a Scavenge (young-generation GC) usually fast?",
      options: ["It only runs when the process is idle", "Its cost is proportional to the live objects it copies, and most young objects are already dead", "It never pauses the main thread", "It frees memory without checking reachability"],
      answer: 1,
      explanation: "Scavenge copies survivors to the other semi-space; dead objects cost nothing. The generational hypothesis says most objects die young, so few are copied.",
    },
    {
      id: "q-mem-external",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`rss` and `external`/`arrayBuffers` grow steadily, but `heapUsed` is flat. What is the most likely cause?",
      options: ["Too many closures", "Retained Buffers, e.g. request bodies collected into an array that is never cleared", "Hidden class changes", "A large number of small strings"],
      answer: 1,
      explanation: "Buffer contents live outside the V8 heap and are counted in external/arrayBuffers. Closures and strings live on the heap.",
    },
    {
      id: "q-mem-weakmap",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An entry in a WeakMap keeps its key object alive as long as the WeakMap exists.",
      answer: false,
      explanation: "WeakMap keys are held weakly: when nothing else references the key, the key and its value become collectable.",
    },
    {
      id: "q-mem-137",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A container has a 512 MiB limit and the app is started with `--max-old-space-size=512`. Under load it is killed with exit code 137 instead of a heap OOM error. Why?",
      options: ["The flag is in KB, not MB", "The heap is allowed to use the whole limit, so heap + Buffers + native memory exceed it and the kernel kills the process", "Node ignores the flag in containers", "Exit 137 means a JavaScript exception"],
      answer: 1,
      explanation: "RSS = heap + everything else. Set the old-space limit well below the container limit (e.g. 300-384 MiB) so V8 hits its limit first.",
    },
    {
      id: "q-mem-leaks",
      format: "multiple",
      category: "bug",
      difficulty: "medium",
      prompt: "Which of these can cause a memory leak in a long-running server? (Select all that apply)",
      options: ["`setInterval` started per connection and never cleared", "A module-level Map keyed by request id that is never pruned", "Creating many short-lived objects inside a request handler", "`emitter.on(...)` on a global emitter inside each request"],
      answers: [0, 1, 3],
      explanation: "Short-lived allocations are cheap and collected by Scavenge. Uncleared intervals, unbounded maps and accumulating listeners keep data reachable forever.",
    },
  ],

  recap: [
    "Memory is freed when objects become unreachable; a leak is an unwanted reference.",
    "V8's heap is generational: fast Scavenge for new space, Mark-Sweep-Compact for old space, mostly concurrent/parallel.",
    "`heapUsed` growth means a JS leak; `external`/`arrayBuffers` growth means retained Buffers; check `rss` against the container limit.",
    "Set `--max-old-space-size` below the container limit; exit 137 means the OOM killer acted.",
    "Classic leaks: unbounded caches, lingering listeners, closures capturing too much, uncleared timers.",
    "Compare heap snapshots and follow retainers; use WeakMap for object-keyed metadata.",
  ],

  flashcards: [
    { id: "fc-mem-gen", kind: "concept", front: "Generational hypothesis?", back: "Most objects die young, so V8 collects a small young generation often (Scavenge) and the old generation rarely (Mark-Sweep-Compact)." },
    { id: "fc-mem-usage", kind: "definition", front: "`rss` vs `heapUsed`?", back: "`rss`: all resident memory of the process. `heapUsed`: memory used by JS objects on the V8 heap." },
    { id: "fc-mem-flag", kind: "syntax", front: "Limit the V8 old-space heap to 1.5 GiB?", back: "`node --max-old-space-size=1536 app.js` (value in MiB)." },
    { id: "fc-mem-137", kind: "interview", front: "Container exit code 137?", back: "128 + 9 = SIGKILL, usually the OOM killer because RSS exceeded the memory limit." },
    { id: "fc-mem-snap", kind: "concept", front: "How to find a leak with snapshots?", back: "Snapshot after warm-up, apply load, snapshot again, use DevTools Comparison and follow Retainers to your code." },
  ],

  references: [
    { label: "Node.js Learn: Understanding and tuning memory", url: "https://nodejs.org/en/learn/diagnostics/memory/understanding-and-tuning-memory" },
    { label: "Node.js Learn: Using heap snapshots", url: "https://nodejs.org/en/learn/diagnostics/memory/using-heap-snapshot" },
    { label: "Node.js API: process.memoryUsage()", url: "https://nodejs.org/api/process.html#processmemoryusage" },
    { label: "Node.js API: v8.writeHeapSnapshot()", url: "https://nodejs.org/api/v8.html#v8writeheapsnapshotfilenameoptions" },
    { label: "V8 blog: Trash talk (Orinoco garbage collector)", url: "https://v8.dev/blog/trash-talk" },
    { label: "MDN: WeakMap", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakMap" },
  ],
};

export default memoryManagement;
