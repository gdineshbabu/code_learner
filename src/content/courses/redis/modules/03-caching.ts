import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 6: maxmemory and eviction policies                                  */
/* -------------------------------------------------------------------------- */

const evictionPolicies: Lesson = {
  slug: "maxmemory-and-eviction",
  title: "Memory Limits and Eviction Policies: LRU, LFU, TTL and noeviction",
  level: "intermediate",
  minutes: 35,
  summary: "Configure maxmemory, choose an eviction policy for caches vs data stores, and understand how Redis approximates LRU and LFU without per-key linked lists.",
  objectives: [
    "Configure maxmemory and pick a maxmemory-policy for a cache, a session store or a queue",
    "Explain the difference between LRU and LFU and when each wins",
    "Describe how Redis approximates LRU with sampling and LFU with a logarithmic counter",
    "Monitor evictions and recognise eviction-related incidents",
  ],
  keyConcepts: ["maxmemory", "maxmemory-policy", "noeviction", "allkeys-lru / volatile-lru", "allkeys-lfu / volatile-lfu", "volatile-ttl", "Approximated LRU (sampling)", "Morris counter (LFU)", "evicted_keys"],

  what: `Redis keeps data in RAM, and RAM is finite. The \`maxmemory\` setting caps how much memory the dataset may use. When a write would exceed it, Redis applies the **eviction policy** (\`maxmemory-policy\`): either refuse the write (\`noeviction\`) or delete some existing keys to make room.

The policies differ in **which keys are candidates** (all keys, or only keys with a TTL, called *volatile*) and **how victims are chosen**: least recently used (**LRU**), least frequently used (**LFU**), shortest remaining TTL, or random.`,

  why: `Choosing the wrong policy causes quiet, expensive incidents:

- A **cache** configured with \`noeviction\` (the default) starts returning \`OOM command not allowed when used memory > 'maxmemory'\` errors to every write once full. The app treats Redis as down.
- A **job queue or session store** configured with \`allkeys-lru\` silently **deletes jobs or logs users out** under memory pressure.
- A cache with skewed popularity (a few hot products, a long tail) under plain LRU can have its hot keys pushed out by a one-off batch scan; LFU protects them.

Eviction is also a capacity signal: a steadily rising \`evicted_keys\` counter means your cache is too small for its working set, and hit ratio is falling.`,

  how: `Before executing a command that may grow memory, Redis calls \`performEvictions()\`. If \`used_memory\` (minus replication and AOF buffers) exceeds \`maxmemory\`, it repeatedly picks a victim according to the policy and deletes it until usage is under the limit (or it gives up, in which case the write fails with an OOM error).

| Policy | Candidates | Victim |
|---|---|---|
| \`noeviction\` (default) | none | writes fail with OOM; reads and deletes still work |
| \`allkeys-lru\` | all keys | least recently used (approximated) |
| \`allkeys-lfu\` | all keys | least frequently used (approximated) |
| \`allkeys-random\` | all keys | random |
| \`volatile-lru\` / \`volatile-lfu\` / \`volatile-random\` | keys with a TTL | as above |
| \`volatile-ttl\` | keys with a TTL | shortest remaining TTL |

Redis does **not** keep an exact LRU linked list (that would cost two pointers per key and lock-step updates). Each object stores a 24-bit field: in LRU mode a coarse last-access clock; in LFU mode a 16-bit decay timestamp plus an 8-bit logarithmic access counter. To evict, Redis **samples** \`maxmemory-samples\` keys (default 5), adds them to a small **eviction pool** (16 entries) kept sorted by idle time / frequency, and evicts the best candidate in the pool. With 10 samples the result is very close to true LRU.`,

  subtopics: [
    {
      title: "Choosing a policy",
      body: `- **Pure cache, every key re-creatable:** \`allkeys-lru\` (recency matters) or \`allkeys-lfu\` (popularity is skewed and stable). Set TTLs anyway for freshness.
- **Mixed instance (cache keys with TTL + persistent keys without):** \`volatile-lru\`/\`volatile-lfu\` evict only TTL keys. If no volatile key exists, writes fail like \`noeviction\`. Better: separate instances.
- **Queues, locks, sessions, primary data:** \`noeviction\`, and alert on memory well before the limit. BullMQ explicitly requires \`noeviction\`.
- **\`volatile-ttl\`:** when TTL encodes priority ("this can go first").

Memory pressure is easier to reason about on single-purpose instances: one for cache (evicting), one for durable state (not evicting).`,
      code: {
        language: "bash",
        code: `# redis.conf (or CONFIG SET at runtime)
maxmemory 4gb
maxmemory-policy allkeys-lfu
maxmemory-samples 10

127.0.0.1:6379> CONFIG GET maxmemory-policy
1) "maxmemory-policy"
2) "allkeys-lfu"
127.0.0.1:6379> INFO stats
...
keyspace_hits:982341
keyspace_misses:40211
evicted_keys:1534
...`,
      },
    },
    {
      title: "LRU vs LFU",
      body: `**LRU** evicts the key not accessed for the longest time. It adapts instantly to changing access patterns, but a single pass over many cold keys (a report job, a crawler) makes them all "recent" and flushes genuinely hot keys.

**LFU** (Redis 4.0+) evicts the key accessed least often, with a decay so that past popularity fades. It resists scan pollution and keeps the stable hot set, but adapts more slowly when popularity shifts (yesterday's viral article lingers until its counter decays).

Tuning: \`lfu-log-factor\` (default 10) controls how many hits are needed to saturate the 8-bit counter (with factor 10, roughly 1 million hits reach 255); \`lfu-decay-time\` (default 1, minutes) controls decay: the counter is decremented by one for every decay period (in minutes) the key goes untouched.`,
    },
    {
      title: "What happens at the limit with noeviction",
      body: `With \`noeviction\`, commands that may increase memory (\`SET\`, \`LPUSH\`, \`HSET\`…) fail with \`-OOM command not allowed when used memory > 'maxmemory'.\` while \`GET\`, \`DEL\` and other non-growing commands keep working. Lua scripts that would write are rejected up front. Applications must treat OOM as an error to alert on, not retry blindly.

Memory also counts client output buffers and replication backlog in \`used_memory\`, so a slow replica or a pub/sub subscriber that does not read can push an instance into eviction or OOM even if the dataset did not grow (Module 6).`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> CONFIG SET maxmemory 1mb
OK
127.0.0.1:6379> SET big "...2 MB of data..."
(error) OOM command not allowed when used memory > 'maxmemory'.
127.0.0.1:6379> GET small
"still readable"`,
      },
    },
    {
      title: "Observing access metadata",
      body: `\`OBJECT IDLETIME key\` returns seconds since last access (LRU policies), \`OBJECT FREQ key\` returns the logarithmic counter (LFU policies only). \`redis-cli --hotkeys\` scans the keyspace and reports keys with the highest LFU counters, which requires an LFU policy to be active. \`INFO stats\` exposes \`evicted_keys\`, \`keyspace_hits\` and \`keyspace_misses\`, from which you compute the hit ratio = hits / (hits + misses).`,
    },
  ],

  syntax: {
    body: "Configuration and inspection commands:",
    code: {
      language: "bash",
      code: `CONFIG SET maxmemory 2gb
CONFIG SET maxmemory-policy allkeys-lru   # noeviction | allkeys-lru | allkeys-lfu |
                                          # allkeys-random | volatile-lru | volatile-lfu |
                                          # volatile-random | volatile-ttl
CONFIG SET maxmemory-samples 10
CONFIG SET lfu-log-factor 10
CONFIG SET lfu-decay-time 1
OBJECT IDLETIME key      # LRU policies
OBJECT FREQ key          # LFU policies
INFO memory              # used_memory, maxmemory, mem_fragmentation_ratio
INFO stats               # evicted_keys, keyspace_hits, keyspace_misses
redis-cli --hotkeys      # requires an LFU policy`,
    },
  },

  examples: [
    {
      id: "lru-map",
      title: "Exact LRU with a JavaScript Map",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Map preserves insertion order; re-inserting on access moves a key to the end.
class LRU {
  constructor(capacity) { this.capacity = capacity; this.map = new Map(); }
  get(key) {
    if (!this.map.has(key)) return null;
    const v = this.map.get(key);
    this.map.delete(key); this.map.set(key, v); // mark as most recent
    return v;
  }
  set(key, value) {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
      console.log("evict", oldest);
    }
  }
}

const c = new LRU(3);
c.set("a", 1); c.set("b", 2); c.set("c", 3);
c.get("a");          // a is now most recent
c.set("d", 4);       // evicts b
console.log([...c.map.keys()]);`,
      expectedOutput: `evict b
[ 'c', 'a', 'd' ]`,
      explanation: "An exact LRU needs an ordering updated on every read. That is cheap in a single process, but for Redis it would mean two extra pointers per key (16 bytes × millions of keys) and list manipulation on every access. Redis instead stores a 24-bit clock per object and approximates LRU by sampling.",
    },
    {
      id: "scan-pollution",
      title: "Scan pollution: LRU vs LFU",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Capacity 3. "hot" is read 50 times, then a batch job reads 3 cold keys once each.
function simulate(policy) {
  const cache = new Map(); // key -> { last, freq }
  let tick = 0;
  const touch = (k) => {
    tick++;
    const e = cache.get(k) ?? { last: 0, freq: 0 };
    e.last = tick; e.freq++;
    cache.set(k, e);
    if (cache.size > 3) {
      let victim = null;
      for (const [key, m] of cache) {
        if (key === k) continue; // never evict the key just written
        const worse = policy === "lru" ? (victim === null || m.last < cache.get(victim).last)
                                       : (victim === null || m.freq < cache.get(victim).freq);
        if (worse) victim = key;
      }
      cache.delete(victim);
    }
  };
  for (let i = 0; i < 50; i++) touch("hot");
  for (const k of ["cold1", "cold2", "cold3"]) touch(k);
  return cache.has("hot") ? "hot survived" : "hot evicted";
}
console.log("LRU:", simulate("lru"));
console.log("LFU:", simulate("lfu"));`,
      expectedOutput: `LRU: hot evicted
LFU: hot survived`,
      explanation: "Three one-off reads are enough for LRU to evict the hottest key, because it only looks at recency. LFU remembers that `hot` was used 50 times. Real Redis LFU uses a probabilistic logarithmic counter with decay rather than an exact count, but the effect is the same: batch scans do not flush the stable hot set.",
    },
    {
      id: "approx-lru",
      title: "Approximated LRU by sampling",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// 10 keys with idle times; Redis samples N keys and evicts the idlest of the sample.
const idle = { k0: 5, k1: 90, k2: 12, k3: 60, k4: 1, k5: 300, k6: 45, k7: 2, k8: 30, k9: 8 };
const keys = Object.keys(idle);

// Deterministic PRNG (mulberry32) so the output is reproducible.
let seed = 42;
function rand() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function evictOne(samples) {
  let best = null;
  for (let i = 0; i < samples; i++) {
    const k = keys[Math.floor(rand() * keys.length)];
    if (best === null || idle[k] > idle[best]) best = k;
  }
  return best;
}

console.log("true LRU victim: k5 (idle 300)");
for (const n of [1, 3, 5, 10]) {
  seed = 42;
  let hits = 0, top2 = 0;
  for (let t = 0; t < 1000; t++) {
    const k = evictOne(n);
    if (k === "k5") hits++;
    if (k === "k5" || k === "k1") top2++;
  }
  console.log("samples=" + n + ": evicted k5 in " + (hits / 10).toFixed(1) + "% of 1000 trials, one of the 2 idlest in " + (top2 / 10).toFixed(1) + "%");
}`,
      expectedOutput: `true LRU victim: k5 (idle 300)
samples=1: evicted k5 in 11.1% of 1000 trials, one of the 2 idlest in 19.4%
samples=3: evicted k5 in 26.9% of 1000 trials, one of the 2 idlest in 49.2%
samples=5: evicted k5 in 41.3% of 1000 trials, one of the 2 idlest in 66.7%
samples=10: evicted k5 in 64.3% of 1000 trials, one of the 2 idlest in 88.2%`,
      explanation: "With more samples the chance of including the truly idlest key rises, so the approximation converges on real LRU (sampling here is with replacement over only 10 keys; in a real keyspace each sample is almost always distinct). Redis improves on plain sampling with a 16-entry **eviction pool** that remembers good candidates across evictions, which is why `maxmemory-samples 5` already performs close to true LRU and 10 is nearly indistinguishable, at slightly higher CPU cost.",
    },
    {
      id: "cache-instance-config",
      title: "Real-world: separate cache and state instances",
      level: "real-world",
      language: "yaml",
      code: `# docker-compose.yml excerpt
services:
  redis-cache:
    image: redis:8
    command: >
      redis-server --maxmemory 6gb --maxmemory-policy allkeys-lfu
      --maxmemory-samples 10 --save "" --appendonly no
  redis-state:            # sessions, locks, BullMQ queues
    image: redis:8
    command: >
      redis-server --maxmemory 2gb --maxmemory-policy noeviction
      --appendonly yes --appendfsync everysec`,
      explanation: "The cache instance evicts freely and skips persistence (it can be rebuilt from the database), while the state instance never evicts and persists every second. Mixing both workloads in one instance forces a compromise policy that is wrong for half the keys. Leave headroom: `maxmemory` should be well below the container or VM memory to accommodate fork copy-on-write, buffers and fragmentation.",
    },
  ],

  visualization: {
    id: "sd-caching",
    caption: "Fill the cache past its capacity and switch eviction policies. Watch which entries are evicted under LRU vs LFU when a burst of one-off keys arrives.",
  },

  internals: `### Per-object metadata

Every \`robj\` has a 24-bit \`lru\` field. Under LRU policies it stores a clock in seconds resolution (wrapping roughly every 194 days), updated on access (not by \`OBJECT\`, \`TYPE\` or \`TOUCH\` in some modes). Under LFU policies the same 24 bits hold a 16-bit *last decrement time* in minutes and an 8-bit *logarithmic counter*.

### The logarithmic counter

New keys start at counter 5 (\`LFU_INIT_VAL\`) so they are not evicted immediately. On each access the counter is incremented with probability \`1 / ((counter - 5) * lfu-log-factor + 1)\`, so it grows quickly at first and then very slowly (a Morris counter). With the default factor 10, ~100 hits give ≈10, ~1,000 hits ≈18, ~100,000 ≈142 and ~1,000,000 hits saturate at 255. On access, the counter is first decayed by the number of \`lfu-decay-time\` periods elapsed since the last decrement.

### Eviction loop

\`performEvictions()\` computes how many bytes to free, then loops: for each database, sample keys from \`dict\` (allkeys-*) or \`expires\` (volatile-*), insert them into the 16-slot \`EvictionPoolLRU\` ordered by idle score (for LFU the score is 255 − counter), and delete the best entry. Deletions can be lazy (\`lazyfree-lazy-eviction yes\`) so freeing a large value does not block. If eviction cannot free enough memory within a time limit, it continues incrementally in a background time event.

> [!NOTE]
> Replicas ignore \`maxmemory\` by default (\`replica-ignore-maxmemory yes\`) and rely on the primary's evictions arriving as DELs, so give replicas the same memory headroom as the primary.`,

  mistakes: [
    {
      title: "Running a cache with the default noeviction policy",
      explanation: "Once full, every write fails with OOM, which the application usually reports as \"Redis is down\". Set an allkeys-* policy on cache instances.",
      wrong: { language: "bash", code: `maxmemory 4gb\n# maxmemory-policy left at default: noeviction` },
      right: { language: "bash", code: `maxmemory 4gb\nmaxmemory-policy allkeys-lru` },
    },
    {
      title: "Using an evicting policy on an instance that holds queues or sessions",
      explanation: "allkeys-* policies can delete BullMQ job hashes, lock keys or sessions under memory pressure, causing lost jobs and duplicate processing. Durable state needs noeviction and alerts.",
    },
    {
      title: "Choosing volatile-* and forgetting TTLs",
      explanation: "volatile policies only evict keys with a TTL. If cache writes omit EX/PX, nothing is evictable and writes fail with OOM exactly like noeviction.",
    },
    {
      title: "Setting maxmemory equal to the machine's RAM",
      explanation: "Fork for RDB/AOF rewrite (copy-on-write), client buffers, replication backlog and fragmentation all need headroom. Leave 25–40% of RAM free on persistent instances.",
    },
  ],

  bestPractices: [
    "Always set maxmemory explicitly and choose a policy that matches the instance's role.",
    "Use allkeys-lru or allkeys-lfu for caches; noeviction for queues, locks and primary data.",
    "Split cache and durable state into separate instances or databases in separate deployments.",
    "Monitor evicted_keys, hit ratio and used_memory against maxmemory, and alert before the limit.",
    "Raise maxmemory-samples to 10 if eviction quality matters more than a little CPU.",
  ],

  interview: [
    {
      question: "How does Redis implement LRU eviction?",
      answer: "Approximately. Each object stores a 24-bit last-access clock. When memory must be freed, Redis samples maxmemory-samples keys (default 5), feeds them into a 16-entry eviction pool sorted by idle time, and evicts the idlest. This avoids the memory and CPU cost of a global linked list while getting results close to true LRU, especially with 10 samples.",
      level: "advanced",
    },
    {
      question: "When would you choose LFU over LRU?",
      answer: "When popularity is skewed and fairly stable, e.g. product catalog or configuration caches, and when batch jobs or crawlers would otherwise flush the hot set (scan pollution). LRU adapts faster to sudden shifts in access patterns. LFU in Redis uses a logarithmic, decaying counter tuned with lfu-log-factor and lfu-decay-time.",
      level: "intermediate",
    },
    {
      question: "Your Redis returns 'OOM command not allowed'. What do you check?",
      answer: "Policy (probably noeviction, or volatile-* with no TTL keys), used_memory vs maxmemory in INFO memory, what is using memory (MEMORY STATS, --bigkeys, client output buffers via CLIENT LIST, replication backlog), and whether the instance is a cache (switch to allkeys-*) or durable state (scale up/shard and find the growth source).",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "lru-cache",
      title: "Implement an LRU cache with eviction callbacks",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `class LRUCache` with `constructor(capacity, onEvict = () => {})`, `get(key)` (returns the value or `undefined` and marks it most recently used), `set(key, value)` (inserts/updates and marks it most recent; evicts the least recently used entry when over capacity, calling `onEvict(key, value)`), and a `keys()` method returning keys from least to most recently used.",
      requirements: ["O(1) get and set using a Map", "Updating an existing key must not evict anything", "onEvict receives the evicted key and value"],
      input: `const c = new LRUCache(2); c.set("a", 1); c.set("b", 2); c.get("a"); c.set("c", 3); c.keys()`,
      expectedOutput: `[ 'a', 'c' ]`,
      starter: `class LRUCache {
  constructor(capacity, onEvict = () => {}) {
    this.capacity = capacity;
    this.onEvict = onEvict;
    this.map = new Map();
  }
  get(key) { return this.map.get(key); }
  set(key, value) { this.map.set(key, value); }
  keys() { return [...this.map.keys()]; }
}
`,
      hints: [
        "A Map iterates in insertion order. Deleting and re-inserting a key moves it to the end (most recent).",
        "In `get`, if the key exists, delete and re-set it before returning.",
        "In `set`, after inserting, if `size > capacity`, the first key from `this.map.keys().next().value` is the LRU entry.",
      ],
      tests: [
        { description: "evicts least recently used", call: `(() => { const c = new LRUCache(2); c.set("a", 1); c.set("b", 2); c.get("a"); c.set("c", 3); return c.keys(); })()`, expected: ["a", "c"] },
        { description: "get returns undefined for missing", call: `(() => { const c = new LRUCache(1); return c.get("x"); })()`, expected: undefined },
        { description: "update does not evict", call: `(() => { const c = new LRUCache(2); c.set("a", 1); c.set("b", 2); c.set("a", 10); return [c.keys(), c.get("a")]; })()`, expected: [["b", "a"], 10] },
        { description: "onEvict is called with key and value", call: `(() => { const ev = []; const c = new LRUCache(1, (k, v) => ev.push([k, v])); c.set("a", 1); c.set("b", 2); c.set("c", 3); return ev; })()`, expected: [["a", 1], ["b", 2]] },
      ],
      solution: `class LRUCache {
  constructor(capacity, onEvict = () => {}) {
    this.capacity = capacity;
    this.onEvict = onEvict;
    this.map = new Map();
  }
  get(key) {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }
  set(key, value) {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) {
      const oldest = this.map.keys().next().value;
      const oldValue = this.map.get(oldest);
      this.map.delete(oldest);
      this.onEvict(oldest, oldValue);
    }
  }
  keys() {
    return [...this.map.keys()];
  }
}`,
      explanation: "JavaScript's Map keeps insertion order, so the first key is always the least recently used once every access re-inserts. This is an exact LRU suitable for an in-process L1 cache in front of Redis; Redis itself approximates LRU to avoid per-key ordering overhead.",
    },
    {
      kind: "code",
      id: "lfu-cache",
      title: "LFU cache with LRU tie-breaking",
      difficulty: "hard",
      language: "javascript",
      prompt: "Implement `createLFU(capacity)` returning `{ get(key), set(key, value), keys() }`. Each `get` hit or `set` increments the key's use count (a new key starts at 1). When inserting a **new** key into a full cache, first evict the key with the lowest count; among equal counts evict the least recently used. `keys()` returns the current keys sorted alphabetically. `get` returns `undefined` on miss.",
      requirements: ["Track count and last-use tick per key", "Evict before inserting a new key when full", "Ties broken by least recent use"],
      input: `const c = createLFU(2); c.set("a", 1); c.set("b", 2); c.get("a"); c.set("c", 3); c.keys()`,
      expectedOutput: `[ 'a', 'c' ]`,
      starter: `function createLFU(capacity) {
  const entries = new Map();
  return {
    get(key) { return entries.get(key); },
    set(key, value) { entries.set(key, value); },
    keys() { return [...entries.keys()].sort(); },
  };
}
`,
      hints: [
        "Store `{ value, count, tick }` per key and a global `tick` incremented on every access.",
        "To evict, scan entries for the smallest `count`, then the smallest `tick`.",
        "Updating an existing key never evicts; only a new key arriving at a full cache does.",
      ],
      tests: [
        { description: "evicts lowest count", call: `(() => { const c = createLFU(2); c.set("a", 1); c.set("b", 2); c.get("a"); c.set("c", 3); return c.keys(); })()`, expected: ["a", "c"] },
        { description: "ties broken by least recent use", call: `(() => { const c = createLFU(2); c.set("a", 1); c.set("b", 2); c.set("c", 3); return c.keys(); })()`, expected: ["b", "c"] },
        { description: "updates count as uses", call: `(() => { const c = createLFU(2); c.set("a", 1); c.set("a", 2); c.set("b", 3); c.get("b"); c.get("b"); c.set("c", 4); return [c.keys(), c.get("a")]; })()`, expected: [["b", "c"], undefined] },
        { description: "hot key survives a scan", call: `(() => { const c = createLFU(3); c.set("hot", 1); for (let i = 0; i < 10; i++) c.get("hot"); for (const k of ["x","y","z","w"]) c.set(k, 0); return c.keys().includes("hot"); })()`, expected: true, hidden: true },
      ],
      solution: `function createLFU(capacity) {
  const entries = new Map();
  let tick = 0;

  function evict() {
    let victim = null;
    for (const [key, e] of entries) {
      if (victim === null) { victim = key; continue; }
      const v = entries.get(victim);
      if (e.count < v.count || (e.count === v.count && e.tick < v.tick)) victim = key;
    }
    entries.delete(victim);
  }

  return {
    get(key) {
      const e = entries.get(key);
      if (!e) return undefined;
      e.count++;
      e.tick = ++tick;
      return e.value;
    },
    set(key, value) {
      const e = entries.get(key);
      if (e) {
        e.value = value;
        e.count++;
        e.tick = ++tick;
        return;
      }
      if (entries.size >= capacity) evict();
      entries.set(key, { value, count: 1, tick: ++tick });
    },
    keys() {
      return [...entries.keys()].sort();
    },
  };
}`,
      explanation: "Frequency decides the victim; recency only breaks ties. This exact LFU is O(N) per eviction for clarity (an O(1) version uses frequency buckets of linked lists). Redis's LFU differs in two ways: counts are logarithmic and probabilistic (8 bits), and they decay over time so formerly popular keys eventually become evictable.",
    },
  ],

  quiz: [
    {
      id: "q-default-policy",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is Redis's default maxmemory-policy?",
      options: ["allkeys-lru", "volatile-lru", "noeviction", "allkeys-lfu"],
      answer: 2,
      explanation: "The default is noeviction: once maxmemory is reached, writes that need memory fail with OOM errors.",
    },
    {
      id: "q-volatile-no-ttl",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An instance uses volatile-lru but none of its keys have TTLs. What happens at maxmemory?",
      options: ["Random keys are evicted", "Least recently used keys are evicted anyway", "Writes fail with OOM, like noeviction", "Redis restarts"],
      answer: 2,
      explanation: "volatile policies only consider keys with a TTL. With no candidates, Redis cannot free memory and rejects writes.",
    },
    {
      id: "q-lfu-scan",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "LFU is more resistant than LRU to a one-off batch job reading many cold keys.",
      answer: true,
      explanation: "One access gives cold keys a low frequency, so the frequently used hot set is kept.",
    },
    {
      id: "q-samples",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "What does increasing `maxmemory-samples` from 5 to 10 do?",
      options: [
        "Doubles memory available for keys",
        "Makes eviction closer to true LRU/LFU at slightly higher CPU cost",
        "Evicts 10 keys at a time",
        "Enables LFU",
      ],
      answer: 1,
      explanation: "More sampled candidates per eviction improve the approximation of the ideal victim.",
    },
    {
      id: "q-queue-policy",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which policy should an instance dedicated to BullMQ queues use?",
      options: ["allkeys-lru", "allkeys-random", "volatile-ttl", "noeviction"],
      answer: 3,
      explanation: "Evicting job data corrupts queues; BullMQ requires noeviction.",
    },
  ],

  recap: [
    "maxmemory caps dataset memory; maxmemory-policy decides what happens at the cap.",
    "noeviction (default) fails writes with OOM; allkeys-* evict any key; volatile-* only keys with TTLs.",
    "LRU favours recency; LFU favours popularity and resists scan pollution.",
    "Redis approximates LRU/LFU with sampling and an eviction pool, using 24 bits of metadata per object.",
    "Caches should evict; queues, locks and sessions must not.",
  ],

  flashcards: [
    { id: "fc-noeviction", kind: "definition", front: "`noeviction` policy", back: "At maxmemory, commands that need more memory fail with an OOM error; nothing is deleted." },
    { id: "fc-lru-approx", kind: "concept", front: "How does Redis approximate LRU?", back: "Samples N keys (maxmemory-samples), keeps a 16-entry pool of best candidates, evicts the idlest." },
    { id: "fc-lfu-counter", kind: "concept", front: "Redis LFU counter", back: "8-bit logarithmic (Morris) counter incremented probabilistically and decayed every lfu-decay-time minutes." },
    { id: "fc-volatile", kind: "mistake", front: "volatile-lru but writes fail with OOM?", back: "No keys have TTLs, so there is nothing evictable." },
  ],

  references: [
    { label: "Redis docs: Key eviction", url: "https://redis.io/docs/latest/develop/reference/eviction/" },
    { label: "Redis docs: OBJECT FREQ", url: "https://redis.io/docs/latest/commands/object-freq/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 7: Caching patterns                                                 */
/* -------------------------------------------------------------------------- */

const cachingPatterns: Lesson = {
  slug: "caching-patterns",
  title: "Caching Patterns: Cache-Aside, Read/Write-Through, Write-Behind, Stampedes and Invalidation",
  level: "intermediate",
  minutes: 50,
  summary: "Implement cache-aside correctly, compare read-through, write-through and write-behind, protect the database from cache stampedes and keep caches consistent with sound invalidation.",
  objectives: [
    "Implement cache-aside reads and invalidate-on-write updates",
    "Compare read-through, write-through, write-behind and refresh-ahead",
    "Prevent cache stampedes with single-flight, locks, early recomputation and TTL jitter",
    "Choose an invalidation strategy and reason about stale-data races",
  ],
  keyConcepts: ["Cache-aside (lazy loading)", "Read-through", "Write-through", "Write-behind (write-back)", "Refresh-ahead / stale-while-revalidate", "Cache stampede (dogpile)", "Single-flight / request coalescing", "Probabilistic early expiration", "Invalidation vs update", "Negative caching", "Client-side caching (CLIENT TRACKING)"],

  what: `A **cache** stores the result of an expensive operation (database query, API call, rendering) so later requests can reuse it. A **caching pattern** defines who reads and writes the cache, when, and how it stays consistent with the **source of truth** (usually a database).

The main patterns:

- **Cache-aside (lazy loading):** the application checks Redis; on a miss it loads from the database and writes the result into Redis with a TTL. On updates it writes the database and **deletes** the cache key.
- **Read-through:** the same, but the *cache layer* (a library or service) loads on miss, so callers only talk to the cache.
- **Write-through:** every write goes to the cache and the database synchronously.
- **Write-behind (write-back):** writes go to the cache and are flushed to the database asynchronously in batches.
- **Refresh-ahead / stale-while-revalidate:** popular entries are refreshed *before* or *while* they expire so users rarely see a miss.`,

  why: `Caching is the most common reason teams adopt Redis, and the most common source of subtle bugs:

- **Load reduction:** a 95% hit ratio means the database handles 1 in 20 reads, which often decides whether you need a bigger database.
- **Latency:** sub-millisecond reads for hot data.
- **Failure modes:** a popular key expiring can send thousands of simultaneous identical queries to the database (a **stampede**) and take it down; a careless update order can leave the cache **stale for its whole TTL**; caching \`null\` lookups wrongly hides new data, while *not* caching them lets attackers hammer the database with non-existent IDs.

"There are only two hard things in computer science: cache invalidation and naming things." The patterns in this lesson are how practitioners keep the first one manageable.`,

  how: `**Cache-aside read path**

1. \`GET product:42\`. Hit → deserialise and return.
2. Miss → query the database.
3. \`SET product:42 <json> EX <ttl>\` and return.

**Cache-aside write path**

1. Update the database (commit).
2. \`DEL product:42\` (or \`UNLINK\`). The next read repopulates it.

Deleting rather than updating the cache is preferred because it is idempotent and avoids races where two concurrent writers set the cache in the opposite order to their database commits. The TTL is a safety net that bounds how long any inconsistency can last.

**Stampede protection** ensures that when a hot key is missing, only **one** loader recomputes it while others wait for that result or are served a slightly stale value: in-process **single-flight** (coalesce concurrent misses in one process), a **distributed lock** (\`SET lock:product:42 token NX PX 5000\`) across processes, **probabilistic early expiration** (each reader may refresh a bit early with probability rising as expiry nears), and **TTL jitter** to stop mass simultaneous expiry.`,

  subtopics: [
    {
      title: "Read-through, write-through, write-behind and refresh-ahead",
      body: `| Pattern | Reads | Writes | Consistency | Risk |
|---|---|---|---|---|
| Cache-aside | App loads on miss | App writes DB, deletes key | Eventual, bounded by TTL | Stampedes, stale windows |
| Read-through | Cache layer loads on miss | (any) | Same as cache-aside | Coupling to a cache library |
| Write-through | Cache always warm | Cache + DB synchronously | Strong-ish for single writer | Write latency; caches data never read |
| Write-behind | Cache always warm | Cache now, DB later in batches | DB lags | Data loss if cache dies before flush |
| Refresh-ahead | Refresh before expiry | (any) | Fresher hot keys | Wasted refreshes for cold keys |

Write-behind is powerful for high write rates (counters, view counts, last-seen timestamps) where losing a few seconds is acceptable: increment in Redis, flush aggregated values every N seconds. Never use it for money or orders unless Redis is configured durably and you accept the operational complexity.`,
    },
    {
      title: "Cache stampede (dogpile) protection",
      body: `When a hot key expires, every request in flight misses at once. With 2,000 requests per second and a 300 ms query, about 600 identical queries hit the database before the first one repopulates the cache.

- **Single-flight per process:** keep a \`Map<key, Promise>\` of in-flight loads; concurrent callers await the same promise. Reduces N requests per process to 1.
- **Distributed lock:** the first process to \`SET lock:k token NX PX 3000\` recomputes; others briefly wait and re-read, or serve stale data.
- **Stale-while-revalidate:** store a logical "fresh until" time inside the value and a longer physical TTL; after the soft expiry, serve the stale value and refresh in the background once.
- **Probabilistic early expiration (XFetch):** refresh early if \`now - delta * beta * ln(random()) >= expiry\`, where \`delta\` is how long recomputation takes. Expensive keys refresh earlier; no coordination needed.
- **Jitter:** \`ttl = base + random(0, base * 0.1)\` prevents many keys written together from expiring together.`,
    },
    {
      title: "Invalidation strategies and the stale-set race",
      body: `**Delete on write** (cache-aside) has a well-known race: reader A misses and reads the *old* row from the database; writer B updates the row and deletes the key; then A writes the old value into the cache. The cache is now stale until the TTL expires. Mitigations: short TTLs, **delayed double delete** (delete again a few hundred ms after the write), versioned values (only \`SET\` if the version is newer, via a Lua compare), or driving invalidation from the database's change stream (CDC such as Debezium, or PostgreSQL logical replication) so invalidations follow commit order.

Other strategies: **versioned keys** (\`product:42:v17\`; bump the version in a small key on write so old entries simply stop being read), **tag/group invalidation** (a set of keys per tag, deleted together), and **pub/sub broadcast** to clear in-process L1 caches on every app server. Redis 6+ **client-side caching** (\`CLIENT TRACKING\`, RESP3 push) lets the server notify clients when keys they cached locally change.`,
    },
    {
      title: "Negative caching, serialisation and key design",
      body: `- **Negative caching:** cache "not found" results with a short TTL (e.g. \`SET product:999 __none__ EX 30\`) to stop repeated misses from hitting the database. Combine with a Bloom filter (\`BF.ADD\`/\`BF.EXISTS\`, built into Redis 8) for very large ID spaces.
- **Serialisation:** JSON is readable; MessagePack or protobuf are smaller and faster. Compress large values (but measure). Include a schema version in the key (\`v2:product:42\`) so a deploy that changes the shape does not read old entries.
- **Granularity:** cache objects close to how they are read (a rendered product card vs raw rows). Coarse entries mean fewer round trips but wider invalidation.`,
    },
  ],

  syntax: {
    body: "The Redis commands behind the patterns:",
    code: {
      language: "bash",
      code: `# cache-aside read
GET product:42                         # (nil) on miss
SET product:42 '{"id":42,...}' EX 330  # populate with jittered TTL

# invalidate on write
UNLINK product:42                      # non-blocking delete

# stampede lock
SET lock:product:42 7f3a NX PX 3000    # OK -> you recompute; (nil) -> someone else is
# release only if still ours (Lua compare-and-delete, Module 4)

# negative cache
SET product:999 __none__ EX 30

# client-side caching (RESP3)
HELLO 3
CLIENT TRACKING ON
GET product:42                         # server now tracks this key for this client
# ... another client writes product:42 ...
# -> push message: invalidate [product:42]`,
    },
  },

  examples: [
    {
      id: "cache-aside-basic",
      title: "Cache-aside read and invalidate-on-write",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const db = new Map([[42, { id: 42, name: "Desk Lamp", price: 3499 }]]);
let dbReads = 0;
const cache = new Map(); // stands in for Redis

async function getProduct(id) {
  const key = "product:" + id;
  if (cache.has(key)) return JSON.parse(cache.get(key));      // hit
  dbReads++;
  const row = db.get(id) ?? null;                              // miss: load
  if (row) cache.set(key, JSON.stringify(row));                // SET ... EX ttl
  return row;
}

async function updatePrice(id, price) {
  db.set(id, { ...db.get(id), price });                        // 1. write DB
  cache.delete("product:" + id);                               // 2. DEL cache key
}

await getProduct(42);
await getProduct(42);
await updatePrice(42, 2999);
const p = await getProduct(42);
console.log("price:", p.price, "db reads:", dbReads);`,
      expectedOutput: `price: 2999 db reads: 2`,
      explanation: "The first read misses and loads; the second hits. The update writes the database first and then deletes the key, so the next read reloads the new price. Deleting (rather than writing the new value into the cache) means a failed or reordered cache update cannot leave a wrong value behind; the worst case is one extra miss.",
    },
    {
      id: "stampede",
      title: "Stampede: 50 concurrent misses with and without single-flight",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeLoader() {
  const stats = { calls: 0 };
  const load = async (key) => { stats.calls++; await sleep(20); return key.toUpperCase(); };
  return { stats, load };
}

async function naive(load) {
  const cache = new Map();
  return async (key) => {
    if (cache.has(key)) return cache.get(key);
    const v = await load(key);
    cache.set(key, v);
    return v;
  };
}

function singleFlight(load) {
  const cache = new Map();
  const inflight = new Map();
  return async (key) => {
    if (cache.has(key)) return cache.get(key);
    if (!inflight.has(key)) {
      inflight.set(key, load(key).then((v) => { cache.set(key, v); return v; })
        .finally(() => inflight.delete(key)));
    }
    return inflight.get(key);
  };
}

const a = makeLoader();
const getA = await naive(a.load);
await Promise.all(Array.from({ length: 50 }, () => getA("hot")));
console.log("naive loader calls:", a.stats.calls);

const b = makeLoader();
const getB = singleFlight(b.load);
await Promise.all(Array.from({ length: 50 }, () => getB("hot")));
console.log("single-flight loader calls:", b.stats.calls);`,
      expectedOutput: `naive loader calls: 50
single-flight loader calls: 1`,
      explanation: "All 50 requests check the cache before any load completes, so the naive version issues 50 identical database queries. Single-flight stores the in-flight promise and every concurrent caller awaits it. This protects one process; across many app servers add a Redis lock or stale-while-revalidate so each *cluster* recomputes once.",
    },
    {
      id: "stale-set-race",
      title: "The stale-set race in cache-aside",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Interleaving of a slow reader (A) and a writer (B), step by step.
const db = { price: 100 };
const cache = new Map();
const log = (m) => console.log(m);

// A: cache miss, reads DB (gets the OLD value) but is slow to write the cache
let aValue;
log("A: GET product -> miss");
aValue = db.price;
log("A: SELECT price -> " + aValue);

// B: updates DB and invalidates
db.price = 80;
log("B: UPDATE price = 80");
cache.delete("product");
log("B: DEL product");

// A finally populates the cache with the value it read before the update
cache.set("product", aValue);
log("A: SET product " + aValue);

log("cache now serves " + cache.get("product") + " but DB has " + db.price);

// Mitigation: delayed double delete (B deletes again after a short delay)
cache.delete("product");
log("B (after 500 ms): DEL product -> next read loads " + db.price);`,
      expectedOutput: `A: GET product -> miss
A: SELECT price -> 100
B: UPDATE price = 80
B: DEL product
A: SET product 100
cache now serves 100 but DB has 80
B (after 500 ms): DEL product -> next read loads 80`,
      explanation: "Even with correct write ordering, a reader that read the database before the update can repopulate the cache after the invalidation. This window is small but real under load. TTLs bound the damage; a delayed second delete, version checks on SET, or invalidation driven by the database's change log (CDC) close it further.",
    },
    {
      id: "production-cache",
      title: "Real-world: cache-aside helper with jitter, negative caching and a lock",
      level: "real-world",
      language: "typescript",
      code: `import { randomUUID } from "node:crypto";
import type { RedisClientType } from "redis";

const NONE = "__none__";
const RELEASE = "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0";

export async function cached<T>(
  redis: RedisClientType,
  key: string,
  ttlSeconds: number,
  load: () => Promise<T | null>,
): Promise<T | null> {
  const hit = await redis.get(key);
  if (hit !== null) return hit === NONE ? null : (JSON.parse(hit) as T);

  const token = randomUUID();
  const gotLock = await redis.set(\`lock:\${key}\`, token, { NX: true, PX: 5000 });
  if (!gotLock) {
    // Someone else is loading: wait briefly and re-read instead of hitting the DB.
    await new Promise((r) => setTimeout(r, 50));
    const retry = await redis.get(key);
    if (retry !== null) return retry === NONE ? null : (JSON.parse(retry) as T);
  }

  try {
    const value = await load();
    const jitter = Math.floor(Math.random() * ttlSeconds * 0.1);
    if (value === null) await redis.set(key, NONE, { EX: 30 });           // negative cache
    else await redis.set(key, JSON.stringify(value), { EX: ttlSeconds + jitter });
    return value;
  } finally {
    if (gotLock) await redis.eval(RELEASE, { keys: [\`lock:\${key}\`], arguments: [token] });
  }
}`,
      explanation: "This helper combines the defences: TTL jitter, short-lived negative caching for missing rows, and a Redis lock so only one process recomputes a hot key (others wait 50 ms and re-read, falling back to loading themselves if still missing). The lock is released with a compare-and-delete script so a slow loader never deletes a lock acquired by someone else after its own expired (Module 4).",
    },
  ],

  visualization: {
    id: "redis-cache-aside",
    caption: "Send reads and writes through the cache-aside flow. Watch a miss populate Redis, a hit skip the database, and a write invalidate the key so the next read reloads fresh data.",
  },

  internals: `### Why delete beats update

Consider two writers W1 and W2 updating the same row. If each writes the database and then *sets* the cache, the network can deliver W2's cache write before W1's, leaving W1's older value cached even though W2 committed last. With *delete*, both operations converge to "no entry" regardless of order, and the next reader loads the committed state. Deletes are also idempotent, so retries are safe.

### Ordering: DB first, then cache

If you delete the cache first and then write the database, a reader can sneak in between, load the old row and repopulate the cache, which then stays stale for the full TTL. Writing the database first shrinks the window to the race shown in the advanced example.

### Hit ratio maths

Effective latency ≈ \`hit_ratio × cache_latency + (1 − hit_ratio) × (cache_latency + db_latency)\`. Database load ≈ \`(1 − hit_ratio) × request_rate\`. Going from 90% to 99% hit ratio cuts database load by **10×**, which is why TTL tuning, key design and warming matter more than raw Redis speed.

### Client-side caching

With \`CLIENT TRACKING ON\` (Redis 6+), the server remembers which keys each client has read (default mode) or which prefixes it subscribed to (\`BCAST PREFIX\`), and sends an invalidation push message when they change. The client keeps an in-process copy and serves it with zero network cost until invalidated. Tracking state uses server memory (\`tracking-table-max-keys\`), and invalidation is asynchronous, so there is still a short staleness window.`,

  mistakes: [
    {
      title: "Updating the cache instead of deleting it on writes",
      explanation: "Concurrent writers can set the cache in the opposite order of their database commits, leaving an old value cached for the full TTL.",
      wrong: { language: "javascript", code: `await db.update(id, data);\nawait redis.set(key, JSON.stringify(data), { EX: 300 });` },
      right: { language: "javascript", code: `await db.update(id, data);\nawait redis.unlink(key); // next read reloads committed state` },
    },
    {
      title: "Invalidating before writing the database",
      explanation: "A reader between the delete and the commit reloads the old row and caches it.",
      wrong: { language: "javascript", code: `await redis.del(key);\nawait db.update(id, data);` },
      right: { language: "javascript", code: `await db.update(id, data);\nawait redis.del(key);` },
    },
    {
      title: "No stampede protection on expensive hot keys",
      explanation: "A homepage aggregate that takes 2 s to compute and is requested 1,000 times per second will trigger hundreds of parallel recomputations every time it expires. Use single-flight plus a lock or stale-while-revalidate.",
    },
    {
      title: "Caching without TTLs \"because we invalidate on write\"",
      explanation: "Invalidations get lost (bugs, failed deletes, writes from other services, manual SQL fixes). A TTL bounds how long any mistake survives.",
    },
    {
      title: "Treating a cache outage as fatal",
      explanation: "If Redis is unavailable, a cache-aside read path should fall back to the database (with timeouts and a circuit breaker), not return 500s. Make sure the database can survive the extra load, or shed load deliberately.",
    },
  ],

  bestPractices: [
    "Default to cache-aside with delete-on-write, writing the database first.",
    "Give every cache entry a TTL with jitter; version key names when the value shape changes.",
    "Protect expensive hot keys with single-flight, a short Redis lock, or stale-while-revalidate.",
    "Cache negative lookups briefly; consider a Bloom filter for very large ID spaces.",
    "Measure hit ratio, miss latency and database load; tune TTLs from data rather than guesswork.",
    "Use write-behind only for data where losing the last few seconds is acceptable.",
  ],

  interview: [
    {
      question: "Explain cache-aside and why writes delete rather than update the cache.",
      answer: "Reads check the cache, load from the database on a miss and populate the cache with a TTL. Writes commit to the database, then delete the key. Deleting is idempotent and order-independent: concurrent writers converge to an empty entry and the next read loads the committed state, whereas concurrent cache updates can land in the wrong order and leave stale data for the whole TTL.",
      level: "intermediate",
    },
    {
      question: "What is a cache stampede and how do you prevent it?",
      answer: "When a hot key expires, many concurrent requests miss simultaneously and all recompute the value, overloading the database. Prevent it with request coalescing (single-flight) per process, a distributed lock so one process recomputes while others wait or serve stale data, stale-while-revalidate (soft TTL inside the value, longer hard TTL), probabilistic early expiration (XFetch), and TTL jitter to avoid synchronized expiry.",
      level: "intermediate",
    },
    {
      question: "Compare write-through and write-behind.",
      answer: "Write-through writes the cache and database synchronously, so the cache is always warm and consistent for a single writer, at the cost of write latency and caching data that may never be read. Write-behind acknowledges after writing the cache and flushes to the database asynchronously, giving very fast writes and batching but risking data loss if the cache fails before the flush and making the database lag.",
      level: "advanced",
    },
    {
      question: "Even with DB-first-then-delete, how can the cache end up stale?",
      answer: "A reader that missed and read the old row before the update can write that old value into the cache after the writer's delete. Mitigate with TTLs, delayed double delete, conditional sets with version numbers (Lua), or invalidation from the database's change data capture stream, which follows commit order.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cache-aside-single-flight",
      title: "Cache-aside with TTL and single-flight",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`createCache({ load, ttlMs, clock })\` returning \`{ get(key), invalidate(key) }\`:

- \`get\` returns a promise of the value. Serve from cache while \`clock() < storedAt + ttlMs\`.
- On a miss, call \`load(key)\` (async). **Concurrent misses for the same key must share one \`load\` call.**
- If \`load\` rejects, the error propagates to every waiting caller and nothing is cached, so the next \`get\` retries.
- \`invalidate(key)\` deletes the entry.`,
      requirements: ["One load per key for concurrent misses", "TTL based on the injected clock", "Errors are not cached", "invalidate forces a reload"],
      input: `const c = createCache({ load: async (k) => k + "!", ttlMs: 100, clock: () => 0 }); await c.get("a")`,
      expectedOutput: `"a!"`,
      starter: `function createCache({ load, ttlMs, clock }) {
  return {
    async get(key) { return load(key); },
    invalidate(key) {},
  };
}
`,
      hints: [
        "Keep `entries = new Map()` of `{ value, at }` and `inflight = new Map()` of promises.",
        "On a miss, if `inflight` has the key return that promise; otherwise create it with `load(key).then(...)` and remove it in `.finally`.",
        "Only write to `entries` inside the `.then` success path, so rejections are not cached.",
      ],
      tests: [
        { description: "concurrent misses share one load", call: `(async () => { let calls = 0; const c = createCache({ load: async (k) => { calls++; await new Promise(r => setTimeout(r, 10)); return k.toUpperCase(); }, ttlMs: 1000, clock: () => 0 }); const r = await Promise.all([c.get("a"), c.get("a"), c.get("a")]); return [r, calls]; })()`, expected: [["A", "A", "A"], 1] },
        { description: "hit within TTL, reload after", call: `(async () => { let t = 0, calls = 0; const c = createCache({ load: async () => ++calls, ttlMs: 100, clock: () => t }); const a = await c.get("k"); t = 99; const b = await c.get("k"); t = 100; const d = await c.get("k"); return [a, b, d]; })()`, expected: [1, 1, 2] },
        { description: "errors are not cached", call: `(async () => { let calls = 0; const c = createCache({ load: async () => { calls++; if (calls === 1) throw new Error("db down"); return "ok"; }, ttlMs: 100, clock: () => 0 }); let msg; try { await c.get("k"); } catch (e) { msg = e.message; } const v = await c.get("k"); return [msg, v, calls]; })()`, expected: ["db down", "ok", 2] },
        { description: "invalidate forces reload", call: `(async () => { let calls = 0; const c = createCache({ load: async () => ++calls, ttlMs: 1000, clock: () => 0 }); await c.get("k"); c.invalidate("k"); return await c.get("k"); })()`, expected: 2 },
        { description: "different keys load independently", call: `(async () => { let calls = 0; const c = createCache({ load: async (k) => { calls++; return k; }, ttlMs: 1000, clock: () => 0 }); await Promise.all([c.get("a"), c.get("b"), c.get("a")]); return calls; })()`, expected: 2, hidden: true },
      ],
      solution: `function createCache({ load, ttlMs, clock }) {
  const entries = new Map();
  const inflight = new Map();

  return {
    get(key) {
      const e = entries.get(key);
      if (e && clock() < e.at + ttlMs) return Promise.resolve(e.value);
      if (inflight.has(key)) return inflight.get(key);

      const p = load(key)
        .then((value) => {
          entries.set(key, { value, at: clock() });
          return value;
        })
        .finally(() => inflight.delete(key));
      inflight.set(key, p);
      return p;
    },
    invalidate(key) {
      entries.delete(key);
    },
  };
}`,
      explanation: "The in-flight map is request coalescing: the first miss creates the promise, later concurrent misses return the same promise. Caching only on success means a transient database error is retried by the next request instead of being served for a whole TTL. The injected clock makes TTL behaviour deterministic to test.",
    },
    {
      kind: "code",
      id: "stale-while-revalidate",
      title: "Stale-while-revalidate",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`createSWR({ load, freshMs, staleMs, clock })\` with an async \`get(key)\` returning \`{ value, status }\`:

- No entry, or older than \`freshMs + staleMs\`: await \`load\`, store it, return status \`"miss"\`.
- Age < \`freshMs\`: return the cached value with status \`"fresh"\`.
- Otherwise (stale but within \`staleMs\`): return the cached value immediately with status \`"stale"\` and start **one** background refresh (a second stale read while a refresh is running must not start another). When the refresh resolves, store the new value. A failed refresh keeps the old value.

Age is \`clock() - storedAt\`.`,
      requirements: ["Three states: miss, fresh, stale", "Stale reads never wait for load", "At most one background refresh per key", "Failed refresh keeps the old value"],
      input: "see tests",
      expectedOutput: `{ value: 1, status: 'stale' }`,
      starter: `function createSWR({ load, freshMs, staleMs, clock }) {
  const entries = new Map();
  return {
    async get(key) {
      const value = await load(key);
      return { value, status: "miss" };
    },
  };
}
`,
      hints: [
        "Store `{ value, at }` and keep a `refreshing = new Set()` of keys.",
        "In the stale branch: if the key is not in `refreshing`, add it and call `load(key).then(store).catch(() => {}).finally(() => refreshing.delete(key))` without awaiting.",
        "Compute `age` once at the start of `get`.",
      ],
      tests: [
        { description: "miss then fresh", call: `(async () => { let t = 0, n = 0; const c = createSWR({ load: async () => ++n, freshMs: 100, staleMs: 1000, clock: () => t }); const a = await c.get("k"); t = 50; const b = await c.get("k"); return [a, b]; })()`, expected: [{ value: 1, status: "miss" }, { value: 1, status: "fresh" }] },
        { description: "stale returns old value and refreshes once", call: `(async () => { let t = 0, n = 0; const c = createSWR({ load: async () => { n++; await new Promise(r => setTimeout(r, 5)); return n; }, freshMs: 100, staleMs: 1000, clock: () => t }); await c.get("k"); t = 200; const s1 = await c.get("k"); const s2 = await c.get("k"); await new Promise(r => setTimeout(r, 20)); const after = await c.get("k"); return [s1, s2, after, n]; })()`, expected: [{ value: 1, status: "stale" }, { value: 1, status: "stale" }, { value: 2, status: "fresh" }, 2] },
        { description: "too old is a blocking miss", call: `(async () => { let t = 0, n = 0; const c = createSWR({ load: async () => ++n, freshMs: 100, staleMs: 100, clock: () => t }); await c.get("k"); t = 200; return await c.get("k"); })()`, expected: { value: 2, status: "miss" } },
        { description: "failed refresh keeps old value", call: `(async () => { let t = 0, n = 0; const c = createSWR({ load: async () => { n++; if (n === 2) throw new Error("x"); return n; }, freshMs: 10, staleMs: 1000, clock: () => t }); await c.get("k"); t = 20; const s = await c.get("k"); await new Promise(r => setTimeout(r, 5)); const s2 = await c.get("k"); return [s.value, s2]; })()`, expected: [1, { value: 1, status: "stale" }], hidden: true },
      ],
      solution: `function createSWR({ load, freshMs, staleMs, clock }) {
  const entries = new Map();
  const refreshing = new Set();

  const store = (key, value) => entries.set(key, { value, at: clock() });

  return {
    async get(key) {
      const e = entries.get(key);
      const age = e ? clock() - e.at : Infinity;

      if (!e || age >= freshMs + staleMs) {
        const value = await load(key);
        store(key, value);
        return { value, status: "miss" };
      }
      if (age < freshMs) return { value: e.value, status: "fresh" };

      if (!refreshing.has(key)) {
        refreshing.add(key);
        load(key)
          .then((value) => store(key, value))
          .catch(() => {})
          .finally(() => refreshing.delete(key));
      }
      return { value: e.value, status: "stale" };
    },
  };
}`,
      explanation: "Users get an instant (slightly stale) answer while exactly one refresh runs in the background, so a hot key never produces a latency spike or a stampede at expiry. In Redis you implement it by storing `freshUntil` inside the value and setting the key's physical TTL to `fresh + stale`, using a `SET NX` lock to ensure only one process refreshes. The same idea is the HTTP `stale-while-revalidate` Cache-Control directive.",
    },
  ],

  quiz: [
    {
      id: "q-write-order",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Which write sequence minimises stale cache entries in cache-aside?",
      options: [
        "DEL key, then UPDATE database",
        "UPDATE database, then DEL key",
        "UPDATE database, then SET key new value",
        "SET key new value, then UPDATE database",
      ],
      answer: 1,
      optionNotes: ["A reader between DEL and UPDATE recaches the old row.", null, "Concurrent writers can set values in the wrong order.", "If the DB write fails, the cache holds data that was never committed."],
      explanation: "Commit first, then delete: the next read loads the committed state, and deletes are order-independent and idempotent.",
    },
    {
      id: "q-stampede",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which techniques reduce cache stampedes? (Select all that apply)",
      options: ["Single-flight request coalescing", "TTL jitter", "Stale-while-revalidate", "Making all TTLs identical"],
      answers: [0, 1, 2],
      explanation: "Identical TTLs cause synchronized expiry, which makes stampedes worse.",
    },
    {
      id: "q-write-behind",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which data is the best fit for write-behind through Redis?",
      options: ["Payment captures", "Article view counters flushed to the DB every 10 s", "User password changes", "Order status transitions"],
      answer: 1,
      explanation: "Write-behind risks losing unflushed writes; it suits high-volume data where small losses are acceptable.",
    },
    {
      id: "q-negative",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Caching \"not found\" results for a short time can protect the database from repeated lookups of non-existent IDs.",
      answer: true,
      explanation: "This is negative caching. Keep the TTL short so newly created records become visible quickly.",
    },
    {
      id: "q-hitratio",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "A service receives 10,000 reads/s. Hit ratio improves from 90% to 99%. Database reads per second go from … to …?",
      options: ["9,000 → 9,900", "1,000 → 100", "1,000 → 900", "100 → 10"],
      answer: 1,
      explanation: "Misses are 10% then 1% of 10,000: 1,000/s → 100/s, a 10× reduction.",
    },
  ],

  recap: [
    "Cache-aside: read cache → load DB on miss → SET with TTL; write DB → DEL key.",
    "Read-through/write-through/write-behind/refresh-ahead trade consistency, latency and durability differently.",
    "Stampedes are prevented with single-flight, locks, stale-while-revalidate, early recomputation and jitter.",
    "Invalidation is racy even when done right: TTLs bound staleness; CDC or version checks tighten it.",
    "Negative caching and graceful fallback on Redis outages are part of a production cache.",
  ],

  flashcards: [
    { id: "fc-cache-aside", kind: "definition", front: "Cache-aside", back: "App checks cache, loads from DB on miss and populates the cache; writes go to DB then delete the key." },
    { id: "fc-stampede", kind: "concept", front: "Cache stampede", back: "Many concurrent misses on a hot key all recompute it at once, overloading the source." },
    { id: "fc-delete", kind: "interview", front: "Why delete instead of update the cache on write?", back: "Deletes are idempotent and order-independent; concurrent updates can leave an older value cached." },
    { id: "fc-wb", kind: "concept", front: "Write-behind risk", back: "Writes acknowledged from the cache can be lost if it fails before flushing to the DB." },
    { id: "fc-jitter", kind: "mistake", front: "Why add jitter to TTLs?", back: "Keys written together would otherwise expire together and cause a burst of misses." },
  ],

  references: [
    { label: "Redis docs: Client-side caching", url: "https://redis.io/docs/latest/develop/reference/client-side-caching/" },
    { label: "Redis glossary: cache stampede and caching strategies", url: "https://redis.io/glossary/cache-stampede/" },
    { label: "AWS whitepaper: Database caching strategies using Redis", url: "https://docs.aws.amazon.com/whitepapers/latest/database-caching-strategies-using-redis/caching-patterns.html" },
  ],
};

const caching: Module = {
  slug: "redis-caching",
  title: "Caching with Redis: Eviction and Patterns",
  level: "intermediate",
  introduction: `Caching is Redis's most common job and the place where small design mistakes become outages. This module covers what happens when memory runs out (maxmemory and LRU/LFU eviction, and how Redis approximates them cheaply) and the application-level patterns that decide correctness: cache-aside, read-through, write-through, write-behind, stampede protection and invalidation.`,
  objectives: [
    "Configure memory limits and eviction policies for caches vs durable state",
    "Implement cache-aside with invalidate-on-write and TTL jitter",
    "Protect hot keys from stampedes",
    "Reason about consistency windows and invalidation races",
  ],
  lessons: [evictionPolicies, cachingPatterns],
  quiz: [
    {
      id: "m3-policy",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "An instance used purely as a product-page cache keeps failing writes with OOM errors. Best fix?",
      options: ["Switch maxmemory-policy to allkeys-lru or allkeys-lfu", "Disable maxmemory", "Use volatile-ttl without adding TTLs", "Restart Redis nightly"],
      answer: 0,
      explanation: "A cache should evict. Disabling maxmemory risks the OS OOM killer instead.",
    },
    {
      id: "m3-ttl",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "If you invalidate on every write, cache entries no longer need TTLs.",
      answer: false,
      explanation: "Invalidations get lost through bugs, other writers and races; TTLs bound the damage.",
    },
    {
      id: "m3-swr",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does stale-while-revalidate give users when an entry is past its soft TTL?",
      options: ["An error", "The stale value immediately while one background refresh runs", "A blocking reload on every request", "An empty response"],
      answer: 1,
      explanation: "Serving stale while refreshing once avoids both latency spikes and stampedes.",
    },
    {
      id: "m3-lfu",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statement about Redis LFU is correct?",
      options: [
        "It stores an exact 64-bit hit count per key",
        "It uses an 8-bit logarithmic counter that decays over time",
        "It is the default policy",
        "It only works with keys that have a TTL",
      ],
      answer: 1,
      explanation: "LFU uses a probabilistic logarithmic counter with decay; allkeys-lfu applies to all keys.",
    },
    {
      id: "m3-race",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Name the mitigation where the writer deletes the cache key a second time a short while after the update (two words).",
      accepted: ["double delete", "delayed double delete"],
      explanation: "Delayed double delete removes values recached by readers that loaded the old row before the update.",
    },
  ],
  assignment: {
    title: "Production-grade cache layer",
    brief: "Build a cache module for a Node.js service backed by PostgreSQL (or a mock repository) and Redis, and prove its behaviour under concurrency and failure.",
    requirements: [
      "Cache-aside reads with TTL jitter, negative caching and a versioned key prefix",
      "Invalidate-on-write with DB-first ordering and a delayed second delete",
      "Stampede protection: in-process single-flight plus a Redis SET NX PX lock with compare-and-delete release",
      "Graceful degradation: if Redis times out, read from the database and record a metric",
    ],
    acceptanceCriteria: [
      "A load test with 500 concurrent requests for an expired hot key triggers exactly one database query per app instance",
      "Hit ratio and miss latency are exported as metrics",
      "Stopping Redis does not cause request failures, only higher latency",
    ],
    stretchGoals: ["Add an in-process L1 cache invalidated via Redis client-side caching (CLIENT TRACKING) or pub/sub"],
  },
  summary: [
    "Set maxmemory and a role-appropriate eviction policy; caches evict, durable state must not.",
    "Redis approximates LRU/LFU cheaply with sampling and compact per-object metadata.",
    "Cache-aside with DB-first-then-delete and TTLs is the safe default.",
    "Stampede protection and invalidation strategy are part of designing any cache.",
  ],
};

export default caching;
