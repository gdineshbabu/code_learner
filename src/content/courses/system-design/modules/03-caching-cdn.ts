import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Caching                                                          */
/* -------------------------------------------------------------------------- */

const caching: Lesson = {
  slug: "caching",
  title: "Caching: Strategies, Eviction, Invalidation and Stampedes",
  level: "intermediate",
  minutes: 45,
  summary: "Use caches to cut latency and database load: cache-aside, read-through, write-through, write-back and write-around; TTLs and invalidation; LRU and LFU eviction; and protection against stampedes and hot keys.",
  objectives: [
    "Explain where caches sit (client, CDN, application, database) and what they trade away",
    "Choose between cache-aside, read-through, write-through, write-back and write-around",
    "Implement LRU and LFU eviction and explain when each wins",
    "Design TTLs and invalidation that bound staleness",
    "Prevent cache stampedes and handle hot keys",
    "Compute the effect of hit ratio on latency and backend load",
  ],
  keyConcepts: ["Cache hit ratio", "Cache-aside", "Read-through", "Write-through", "Write-back", "Write-around", "TTL", "Invalidation", "LRU", "LFU", "Cache stampede", "Request coalescing", "Hot keys"],

  what: `A **cache** is a fast, usually in-memory store that keeps copies of data that is expensive to fetch or compute, so later requests can be served without going back to the source of truth.

Caches exist at every layer: the browser, a CDN edge, an in-process map in your service, a shared cache like **Redis** or **Memcached**, and the database's own buffer pool. They all follow the same idea: memory is orders of magnitude faster than disk or a network round trip to another service.

A cache **hit** is served from the cache; a **miss** goes to the source and usually fills the cache. The fraction of hits is the **hit ratio**. Because a cache holds copies, every cache also introduces the question of **staleness**: how out of date can the copy be?`,

  why: `Most production workloads are read-heavy and skewed: a small fraction of keys (popular products, celebrity profiles, the home page) receives most of the traffic.

- **Latency:** a Redis lookup inside a data centre takes well under a millisecond; the same data from a complex SQL query can take 20–200 ms.
- **Load:** at a 95% hit ratio the database sees only 5% of reads, so one primary can serve 20× more traffic.
- **Cost:** memory is cheaper than scaling a database cluster for peak read load.
- **Resilience:** a cache can keep serving (possibly stale) data while a backend is slow or briefly down.

The price is complexity: stale data, invalidation bugs, cold-start and stampede effects, and an extra component that can fail.`,

  how: `**Reading.** The two common read patterns:

- **Cache-aside (lazy loading):** the application checks the cache; on a miss it reads the database, writes the result into the cache with a TTL, and returns it. The cache knows nothing about the database.
- **Read-through:** the application only talks to the cache; the cache (or a library around it) loads from the database on a miss.

**Writing.** Choose how writes reach the cache and the database:

- **Write-through:** write to the cache and the database synchronously; the cache is always fresh, writes are slower.
- **Write-back (write-behind):** write to the cache only and flush to the database later in batches; very fast writes, but data is lost if the cache dies before flushing.
- **Write-around:** write to the database only and invalidate (delete) the cache entry; the next read reloads it. Good when written data is rarely read soon after.

**Expiry and invalidation.** Every entry gets a **TTL** (time to live) that bounds staleness. On writes, the application usually **deletes** the key (rather than updating it) so the next read repopulates it from the source of truth.

**Eviction.** When memory is full, the cache evicts entries by a policy: **LRU** (least recently used), **LFU** (least frequently used), FIFO, or random. Redis offers \`allkeys-lru\`, \`allkeys-lfu\`, \`volatile-ttl\` and others via \`maxmemory-policy\`.`,

  subtopics: [
    {
      title: "Cache-aside and read-through",
      body: `Cache-aside is the most common pattern with Redis or Memcached because it is simple and resilient: if the cache is down, the application can still read from the database (slower).

\`\`\`text
read(key):
  value = cache.get(key)
  if value != null: return value            # hit
  value = db.query(key)                      # miss
  cache.set(key, value, ttl = 300s)
  return value
\`\`\`

Read-through moves this logic into the cache layer (e.g. a caching library, DAX in front of DynamoDB). The application code is cleaner, but the cache now needs to know how to load data.`,
    },
    {
      title: "Write strategies: through, back and around",
      body: `| Strategy | Write path | Read after write | Risk | Good for |
|---|---|---|---|---|
| Write-through | cache + DB synchronously | Fresh | Slower writes; caches data that may never be read | Read-after-write heavy data (profiles, settings) |
| Write-back | cache now, DB later in batches | Fresh (from cache) | Data loss if cache fails before flush | Counters, metrics, high-rate writes that tolerate small loss |
| Write-around | DB only, invalidate cache | First read is a miss | Read-after-write miss | Logs, bulk imports, rarely re-read data |

In practice, **cache-aside + delete-on-write** (a form of write-around) is the default for most web applications because the database remains the single source of truth.`,
    },
    {
      title: "TTLs and invalidation",
      body: `"There are only two hard things in computer science: cache invalidation and naming things." (Phil Karlton)

- **TTL** caps how stale an entry can get, even if an invalidation is missed. Pick it from the business tolerance: product prices may allow 60 s; an account balance may allow none.
- **Delete, do not update, on write.** Updating the cache from the writer races with concurrent readers repopulating an old value. Deleting is idempotent and safe to retry.
- **Order matters:** update the database first, then delete the cache key. Deleting first lets a concurrent reader reload the *old* value before the database write lands.
- **Event-driven invalidation:** publish change events (or use change data capture from the database log) so all services holding a copy can delete it.
- **Versioned keys:** include a version in the key (\`user:42:v7\`); bumping the version makes old entries unreachable without deleting them.`,
    },
    {
      title: "Eviction policies: LRU and LFU",
      body: `- **LRU** evicts the entry not used for the longest time. It adapts quickly to changing popularity but is fooled by one-off scans: reading a million keys once can flush all the genuinely hot ones.
- **LFU** evicts the entry used least often. It keeps long-term favourites through scans, but needs **aging** (decaying counters) so yesterday's hot key does not stay forever.
- Real systems approximate: Redis samples a few keys and evicts the best candidate (approximated LRU/LFU with a logarithmic, decaying frequency counter). Modern in-process caches like Caffeine use W-TinyLFU, combining a small LRU window with a frequency sketch.

In JavaScript, a \`Map\` iterates in insertion order, so deleting and re-inserting a key on access moves it to the "most recent" end, which gives an O(1) LRU.`,
    },
    {
      title: "Stampedes, hot keys and cold starts",
      body: `A **cache stampede** (thundering herd, dog-piling) happens when a popular key expires and hundreds of concurrent requests all miss and hit the database at once. Defences:

- **Request coalescing (single-flight):** only one request recomputes the value; others wait for the same promise.
- **Locks / leases:** the first miss takes a short lock in Redis (\`SET key:lock NX PX 5000\`); others serve stale data or wait.
- **Jittered TTLs:** add randomness (e.g. 300 s ± 10%) so keys written together do not expire together.
- **Stale-while-revalidate / early refresh:** serve the old value and refresh in the background before expiry.

A **hot key** (one celebrity profile receiving 200k reads/s) can overload the single cache node that owns it. Fixes: a small in-process cache in front of Redis, replicating the key under several names (\`key#1..#8\`) and picking one randomly, or read replicas for the cache.

A **cold cache** after a restart or deploy sends all traffic to the database. Warm caches gradually, or keep caches outside the deployable application.`,
    },
  ],

  syntax: {
    body: "Cache-aside with Redis in Node.js (node-redis v4+ API). This is a reference snippet; it needs a running Redis and is not runnable in the browser:",
    code: {
      language: "javascript",
      code: `async function getProduct(id) {
  const key = "product:" + id;
  const cached = await redis.get(key);
  if (cached !== null) return JSON.parse(cached);           // hit

  const product = await db.query("SELECT * FROM products WHERE id = $1", [id]);
  const ttl = 300 + Math.floor(Math.random() * 30);          // jittered TTL
  await redis.set(key, JSON.stringify(product), { EX: ttl }); // fill on miss
  return product;
}

async function updateProduct(id, fields) {
  await db.query("UPDATE products SET ... WHERE id = $1", [id]); // 1. source of truth
  await redis.del("product:" + id);                              // 2. invalidate
}`,
    },
  },

  examples: [
    {
      id: "cache-aside",
      title: "Cache-aside with TTL and delete-on-write",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let now = 0; // simulated clock in seconds
const db = { rows: { 1: "Laptop $999" }, reads: 0 };
const cache = new Map(); // key -> { value, expiresAt }

function get(id) {
  const entry = cache.get(id);
  if (entry && entry.expiresAt > now) return entry.value + " (hit)";
  db.reads++;
  const value = db.rows[id];
  cache.set(id, { value, expiresAt: now + 60 });
  return value + " (miss)";
}

function update(id, value) {
  db.rows[id] = value; // write the source of truth first
  cache.delete(id);    // then invalidate
}

console.log(get(1));
console.log(get(1));
now = 30;  console.log(get(1));
update(1, "Laptop $899");
console.log(get(1));
now = 200; console.log(get(1)); // TTL expired
console.log("DB reads:", db.reads);`,
      expectedOutput: `Laptop $999 (miss)
Laptop $999 (hit)
Laptop $999 (hit)
Laptop $899 (miss)
Laptop $899 (miss)
DB reads: 3`,
      explanation: "The first read misses and fills the cache; later reads within the TTL hit. The update writes the database and deletes the key, so the next read reloads the new price instead of serving the stale one. Finally the TTL expires and the entry is reloaded. Five reads cost only three database queries; with real traffic and longer TTLs, the ratio is far better.",
    },
    {
      id: "lru-map",
      title: "An O(1) LRU cache with Map",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map(); // iteration order = least recent first
  }
  get(key) {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key);
    this.map.delete(key);      // move to most-recent end
    this.map.set(key, value);
    return value;
  }
  set(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
      console.log("evicted", oldest);
    }
  }
}

const cache = new LRUCache(3);
cache.set("a", 1);
cache.set("b", 2);
cache.set("c", 3);
cache.get("a");        // a is now most recently used
cache.set("d", 4);     // evicts b, the least recently used
console.log([...cache.map.keys()]);`,
      expectedOutput: `evicted b
[ 'c', 'a', 'd' ]`,
      explanation: "A JavaScript `Map` remembers insertion order, so deleting and re-inserting a key on every access keeps the least recently used key at the front. Eviction removes the first key from the iterator, and the final order (`c`, `a`, `d`) lists keys from least to most recently used. Both operations are O(1), the same complexity as the classic hash map + doubly linked list implementation.",
    },
    {
      id: "stampede-coalescing",
      title: "Cache stampede vs request coalescing",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `let dbCalls = 0;
const slowQuery = (key) => new Promise((resolve) => {
  dbCalls++;
  setTimeout(() => resolve("value-of-" + key), 50);
});

// Naive cache-aside: every concurrent miss queries the database
function makeNaive() {
  const cache = new Map();
  return async (key) => {
    if (cache.has(key)) return cache.get(key);
    const value = await slowQuery(key);
    cache.set(key, value);
    return value;
  };
}

// Single-flight: concurrent misses share one in-flight promise
function makeCoalescing() {
  const cache = new Map();
  const inFlight = new Map();
  return async (key) => {
    if (cache.has(key)) return cache.get(key);
    if (!inFlight.has(key)) {
      inFlight.set(key, slowQuery(key).then((value) => {
        cache.set(key, value);
        inFlight.delete(key);
        return value;
      }));
    }
    return inFlight.get(key);
  };
}

const naive = makeNaive();
await Promise.all(Array.from({ length: 100 }, () => naive("home")));
console.log("naive DB calls:", dbCalls);

dbCalls = 0;
const coalesced = makeCoalescing();
await Promise.all(Array.from({ length: 100 }, () => coalesced("home")));
console.log("coalesced DB calls:", dbCalls);`,
      expectedOutput: `naive DB calls: 100
coalesced DB calls: 1`,
      explanation: "When a hot key is missing (first request after deploy, or right after expiry), 100 concurrent requests all see a miss before the first query returns, so the naive version sends 100 identical queries to the database. Coalescing stores the in-flight promise so every concurrent caller awaits the same result. Across many servers, the same idea is implemented with a short Redis lock or by serving stale data while one worker refreshes.",
    },
    {
      id: "hit-ratio-math",
      title: "Real-world: what a few points of hit ratio are worth",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const readsPerSecond = 50000;
const cacheMs = 1;   // Redis round trip
const dbMs = 25;     // database query

for (const hit of [0.8, 0.9, 0.95, 0.99]) {
  const dbQps = readsPerSecond * (1 - hit);
  // every request pays the cache lookup; misses also pay the DB
  const avgMs = cacheMs + (1 - hit) * dbMs;
  console.log("hit " + (hit * 100) + "%: DB " + Math.round(dbQps) + " qps, avg latency "
    + avgMs.toFixed(2) + " ms");
}`,
      expectedOutput: `hit 80%: DB 10000 qps, avg latency 6.00 ms
hit 90%: DB 5000 qps, avg latency 3.50 ms
hit 95%: DB 2500 qps, avg latency 2.25 ms
hit 99%: DB 500 qps, avg latency 1.25 ms`,
      explanation: "Backend load is proportional to the **miss** ratio, not the hit ratio. Going from 95% to 99% looks like a small improvement but cuts database traffic by 5× (2,500 → 500 qps). That is why teams invest in larger caches, better keys and warming: the last few percent of hit ratio are often the most valuable. Note the averages hide a bimodal distribution: hits take ~1 ms, misses ~26 ms.",
    },
  ],

  visualization: {
    id: "sd-caching",
    caption: "Send reads and writes through the cache and switch strategies (cache-aside, write-through, write-back). Watch the hit ratio, which requests reach the database, and what happens to unflushed writes when you crash the cache in write-back mode.",
  },

  internals: `### Inside Redis as a cache

- **Single-threaded command execution** (with I/O threads for networking since Redis 6) makes each command atomic and very fast (~100k+ ops/s per instance), but one slow command (\`KEYS *\`, a huge \`HGETALL\`) blocks everyone.
- **Expiry:** keys with a TTL are removed *lazily* (checked on access) and *actively* (a background cycle samples keys with TTLs and deletes expired ones), so memory is reclaimed without scanning everything.
- **Eviction:** when \`maxmemory\` is reached, Redis samples \`maxmemory-samples\` keys (default 5) and evicts the best candidate under the configured policy. LFU mode uses an 8-bit logarithmic counter with time-based decay.
- **Clustering:** Redis Cluster splits the keyspace into 16,384 hash slots spread over primaries, each with replicas. A hot key still lives on one slot, hence one primary.

### Consistency between cache and database

Cache-aside is **not** strongly consistent. A classic race: reader A misses and reads the old value from the DB; writer B updates the DB and deletes the key; reader A then writes its stale value into the cache, which survives until the TTL. Mitigations: short TTLs, delayed double-delete (delete again a few hundred ms after the write), versioned values with compare-and-set, or invalidation driven by the database's change stream (CDC) in commit order. For data that must never be stale (balances, inventory decrements), read from the source of truth.

### Where caches live

| Layer | Example | Typical TTL |
|---|---|---|
| Browser | HTTP cache, Service Worker | minutes to a year (immutable assets) |
| CDN edge | CloudFront, Fastly, Cloudflare | seconds to days |
| Reverse proxy | NGINX \`proxy_cache\`, Varnish | seconds to minutes |
| Application (in-process) | LRU map, Caffeine | seconds |
| Distributed cache | Redis, Memcached | minutes to hours |
| Database | PostgreSQL shared buffers, OS page cache | managed automatically |

> [!NOTE]
> An in-process cache is the fastest (no network) but each instance has its own copy, so invalidation must reach every instance and memory is duplicated. A shared cache adds a network hop but has one copy to invalidate.`,

  mistakes: [
    {
      title: "Deleting the cache before writing the database",
      explanation: "If the key is deleted first, a concurrent reader can miss, read the old row and re-cache it before the write commits, leaving stale data until the TTL expires. Write the database first, then delete the key.",
      wrong: { language: "javascript", code: `await redis.del("user:" + id);        // a reader re-caches the OLD row here
await db.update("users", id, changes);` },
      right: { language: "javascript", code: `await db.update("users", id, changes); // commit the source of truth
await redis.del("user:" + id);         // then invalidate` },
    },
    {
      title: "Caching without a TTL",
      explanation: "Without a TTL, any missed invalidation (a bug, a failed delete, a direct database fix) leaves wrong data cached forever, and memory fills with keys nobody reads. Always set a TTL as a safety net, even when you also invalidate explicitly.",
    },
    {
      title: "Same TTL for everything written at once",
      explanation: "Warming 100,000 keys with an identical 300 s TTL makes them all expire in the same second, sending a synchronised wave of misses to the database. Add jitter to TTLs.",
      wrong: { language: "javascript", code: `await redis.set(key, value, { EX: 300 });` },
      right: { language: "javascript", code: `const ttl = 300 + Math.floor(Math.random() * 60); // 300-359 s\nawait redis.set(key, value, { EX: ttl });` },
    },
    {
      title: "Using the cache as the source of truth by accident",
      explanation: "With write-back or cache-only data, a cache restart or eviction silently loses data. Unless losing it is acceptable (view counters, rate-limit counters), the database must hold the authoritative copy, and the cache must be rebuildable from it.",
    },
  ],

  bestPractices: [
    "Default to cache-aside with delete-on-write: database first, then invalidate the key.",
    "Always set TTLs, add jitter, and choose TTLs from the business tolerance for staleness.",
    "Protect hot keys from stampedes with request coalescing, locks or stale-while-revalidate.",
    "Monitor hit ratio, evictions, memory, and latency of the cache itself; alert on sudden hit-ratio drops.",
    "Design cache keys deliberately: include tenant, locale and version; never cache per-user data under a shared key.",
    "Size the cache from the working set (hot keys × value size) and pick LRU or LFU based on access patterns.",
    "Make the system survive a cold or failed cache: rate-limit misses, and capacity-plan the database for a degraded hit ratio.",
  ],

  interview: [
    {
      question: "Explain cache-aside vs write-through. When would you use each?",
      answer: "Cache-aside: the application reads the cache, loads from the DB on a miss and fills the cache; writes go to the DB and invalidate the key. It is simple, keeps the DB authoritative and tolerates cache failure, but the first read after a write misses. Write-through writes the cache and DB synchronously on every write, so reads are always hits and fresh, at the cost of slower writes and caching data that may never be read. I default to cache-aside and use write-through for data that is almost always read right after it is written.",
      level: "intermediate",
    },
    {
      question: "What is a cache stampede and how do you prevent it?",
      answer: "When a hot key expires or is evicted, many concurrent requests miss at the same moment and all hit the backend, which can overload it and cause a cascading failure. Prevention: request coalescing so one request recomputes and others wait; a distributed lock or lease; serving stale data while one worker refreshes (stale-while-revalidate or probabilistic early expiration); and jittered TTLs so keys do not expire together.",
      level: "intermediate",
    },
    {
      question: "LRU or LFU: which would you pick for a product catalogue cache?",
      answer: "It depends on access patterns. Catalogue traffic is usually skewed with stable best-sellers, but periodic batch jobs (sitemaps, feeds) scan the whole catalogue once. LRU would let those scans flush the best-sellers; LFU with aging keeps frequently read items through scans. So LFU (or W-TinyLFU) is a good fit, with aging so items that were popular last season eventually leave.",
      level: "advanced",
    },
    {
      question: "How do you handle a single extremely hot key in a Redis cluster?",
      answer: "A hot key maps to one hash slot and therefore one primary, so adding nodes does not help. Options: add a short-lived in-process cache on each app server for that key; replicate it under several suffixed keys spread across slots and read a random one; read from Redis replicas; or precompute and push the value to the CDN edge if it is public. Detect hot keys with `redis-cli --hotkeys` (LFU mode) or client-side metrics.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "lru-cache",
      title: "Implement an LRU cache",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `class LRUCache` with `constructor(capacity)`, `get(key)` (returns the value, or `-1` if missing, and marks the key as most recently used) and `put(key, value)` (inserts or updates, marks the key as most recently used, and evicts the **least recently used** key when the size exceeds capacity). Both operations should be O(1).",
      requirements: ["get returns -1 on a miss", "get and put both refresh recency", "Evict the least recently used key when over capacity"],
      input: "const c = new LRUCache(2); c.put('a', 1); c.put('b', 2); c.get('a'); c.put('c', 3); [c.get('a'), c.get('b'), c.get('c')]",
      expectedOutput: "[1, -1, 3]",
      starter: `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
  }
  get(key) {
    return -1;
  }
  put(key, value) {
  }
}
`,
      hints: [
        "Use a `Map`: it iterates keys in insertion order.",
        "To mark a key as recently used, delete it and set it again.",
        "To evict, take `this.map.keys().next().value` (the oldest) and delete it.",
      ],
      tests: [
        { description: "evicts least recently used", call: "(() => { const c = new LRUCache(2); c.put('a', 1); c.put('b', 2); c.get('a'); c.put('c', 3); return [c.get('a'), c.get('b'), c.get('c')]; })()", expected: [1, -1, 3] },
        { description: "put on existing key updates and refreshes", call: "(() => { const c = new LRUCache(2); c.put('a', 1); c.put('b', 2); c.put('a', 10); c.put('c', 3); return [c.get('a'), c.get('b'), c.get('c')]; })()", expected: [10, -1, 3] },
        { description: "capacity 1", call: "(() => { const c = new LRUCache(1); c.put('x', 1); c.put('y', 2); return [c.get('x'), c.get('y')]; })()", expected: [-1, 2] },
        { description: "miss on empty cache", call: "new LRUCache(3).get('nope')", expected: -1, hidden: true },
      ],
      solution: `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map();
  }
  get(key) {
    if (!this.map.has(key)) return -1;
    const value = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }
  put(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) {
      this.map.delete(this.map.keys().next().value);
    }
  }
}`,
      explanation: "The Map's insertion order doubles as the recency list: the first key is the least recently used, the last is the most recent. Deleting and re-inserting on every access is O(1), as is removing the first key, so the cache matches the classic hash map + doubly linked list design with far less code.",
    },
    {
      kind: "code",
      id: "lfu-cache",
      title: "Implement an LFU cache",
      difficulty: "hard",
      language: "javascript",
      prompt: "Implement `class LFUCache` with `constructor(capacity)`, `get(key)` and `put(key, value)`. Each successful `get` and each `put` increments the key's use count (a new key starts at 1). When inserting a new key into a full cache, evict the key with the **lowest** use count; on ties, evict the one **least recently used**. `get` returns `-1` on a miss. A capacity of 0 stores nothing. (An O(n) eviction scan is acceptable.)",
      requirements: ["Track frequency and recency per key", "Evict lowest frequency, ties by least recent use", "Capacity 0 stores nothing"],
      input: "LeetCode-style sequence: put(1,1), put(2,2), get(1), put(3,3), get(2), get(3), put(4,4), get(1), get(3), get(4)",
      expectedOutput: "[1, -1, 3, -1, 3, 4]",
      starter: `class LFUCache {
  constructor(capacity) {
    this.capacity = capacity;
  }
  get(key) {
    return -1;
  }
  put(key, value) {
  }
}
`,
      hints: [
        "Store entries as `{ value, freq, lastUsed }` in a Map, with a global `tick` counter incremented on every access.",
        "On `get` hit and on `put`: `freq++` and `lastUsed = ++tick`.",
        "To evict, scan all entries for the smallest `freq`, breaking ties with the smallest `lastUsed`.",
      ],
      tests: [
        { description: "classic LFU sequence", call: "(() => { const c = new LFUCache(2); const out = []; c.put(1, 1); c.put(2, 2); out.push(c.get(1)); c.put(3, 3); out.push(c.get(2)); out.push(c.get(3)); c.put(4, 4); out.push(c.get(1)); out.push(c.get(3)); out.push(c.get(4)); return out; })()", expected: [1, -1, 3, -1, 3, 4] },
        { description: "frequent key survives a scan", call: "(() => { const c = new LFUCache(2); c.put('hot', 1); c.get('hot'); c.get('hot'); c.put('s1', 0); c.put('s2', 0); c.put('s3', 0); return [c.get('hot'), c.get('s1'), c.get('s2'), c.get('s3')]; })()", expected: [1, -1, -1, 0] },
        { description: "capacity 0", call: "(() => { const c = new LFUCache(0); c.put(1, 1); return c.get(1); })()", expected: -1 },
        { description: "update existing value counts as a use", call: "(() => { const c = new LFUCache(2); c.put('a', 1); c.put('b', 2); c.put('a', 5); c.put('c', 3); return [c.get('a'), c.get('b'), c.get('c')]; })()", expected: [5, -1, 3], hidden: true },
      ],
      solution: `class LFUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map();
    this.tick = 0;
  }
  get(key) {
    const entry = this.map.get(key);
    if (!entry) return -1;
    entry.freq++;
    entry.lastUsed = ++this.tick;
    return entry.value;
  }
  put(key, value) {
    if (this.capacity === 0) return;
    const existing = this.map.get(key);
    if (existing) {
      existing.value = value;
      existing.freq++;
      existing.lastUsed = ++this.tick;
      return;
    }
    if (this.map.size >= this.capacity) {
      let victim = null;
      let victimEntry = null;
      for (const [k, e] of this.map) {
        if (victimEntry === null || e.freq < victimEntry.freq ||
            (e.freq === victimEntry.freq && e.lastUsed < victimEntry.lastUsed)) {
          victim = k;
          victimEntry = e;
        }
      }
      this.map.delete(victim);
    }
    this.map.set(key, { value, freq: 1, lastUsed: ++this.tick });
  }
}`,
      explanation: "The second test is the reason to choose LFU: a scan of one-off keys (`s1`, `s2`, `s3`) keeps evicting other one-off keys, while the frequently used `hot` key survives. Under LRU, the scan would have evicted `hot`. The O(1) production version keeps a map from frequency to an LRU-ordered list plus a `minFreq` pointer; real caches also decay frequencies over time.",
    },
    {
      kind: "code",
      id: "write-policy-sim",
      title: "Write-through vs write-back: DB writes and data at risk",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `simulateWrites(policy, keys, flushEvery)` where `keys` is the sequence of keys written. Return `{ dbWrites, lostOnCrash }`.\n\n- `'write-through'`: every write goes to the DB immediately; nothing is lost on crash.\n- `'write-back'`: writes mark the key dirty in the cache. After every `flushEvery`-th write (i.e. after write number `flushEvery`, `2×flushEvery`, …) all dirty keys are flushed, costing **one DB write per distinct dirty key**, and the dirty set is cleared. The cache then crashes after the last write: `lostOnCrash` is the number of still-dirty keys.",
      requirements: ["Count one DB write per write in write-through", "Coalesce repeated writes to the same key in write-back", "Report dirty keys at the end as lost"],
      input: "simulateWrites('write-back', ['a', 'a', 'a', 'b', 'a', 'b'], 4)",
      expectedOutput: "{ dbWrites: 2, lostOnCrash: 2 }",
      starter: `function simulateWrites(policy, keys, flushEvery) {
  return { dbWrites: 0, lostOnCrash: 0 };
}
`,
      hints: [
        "Write-through is one line: `{ dbWrites: keys.length, lostOnCrash: 0 }`.",
        "For write-back keep a `Set` of dirty keys; after each write `i` (1-based) check `i % flushEvery === 0`.",
        "On flush, add `dirty.size` to `dbWrites` and clear the set; at the end, `lostOnCrash = dirty.size`.",
      ],
      tests: [
        { description: "write-through writes every time", call: "simulateWrites('write-through', ['a', 'a', 'a', 'b', 'a', 'b'], 3)", expected: { dbWrites: 6, lostOnCrash: 0 } },
        { description: "write-back coalesces, flushed at the end", call: "simulateWrites('write-back', ['a', 'a', 'a', 'b', 'a', 'b'], 3)", expected: { dbWrites: 3, lostOnCrash: 0 } },
        { description: "write-back loses unflushed keys", call: "simulateWrites('write-back', ['a', 'a', 'a', 'b', 'a', 'b'], 4)", expected: { dbWrites: 2, lostOnCrash: 2 } },
        { description: "hot counter: 1000 increments, flush every 100", call: "simulateWrites('write-back', Array(1000).fill('views'), 100)", expected: { dbWrites: 10, lostOnCrash: 0 }, hidden: true },
      ],
      solution: `function simulateWrites(policy, keys, flushEvery) {
  if (policy === "write-through") return { dbWrites: keys.length, lostOnCrash: 0 };
  let dbWrites = 0;
  const dirty = new Set();
  keys.forEach((key, index) => {
    dirty.add(key);
    if ((index + 1) % flushEvery === 0) {
      dbWrites += dirty.size;
      dirty.clear();
    }
  });
  return { dbWrites, lostOnCrash: dirty.size };
}`,
      explanation: "Write-back shines for hot, frequently overwritten keys: 1,000 view-counter increments become 10 database writes. The cost is the window of unflushed data: if the cache crashes between flushes, those updates are gone. That trade-off is acceptable for counters and analytics, not for orders or payments, which should use write-through or write to the database directly.",
    },
  ],

  quiz: [
    {
      id: "q-cache-aside-order",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A team sees occasional stale user profiles that persist until the TTL expires. Their update code deletes the Redis key and then updates PostgreSQL. What is the bug?",
      options: ["Redis is too slow", "A concurrent reader can re-cache the old row between the delete and the DB update", "They should never use TTLs", "PostgreSQL does not support updates under load"],
      answer: 1,
      explanation: "Delete-then-write leaves a window where a reader misses, reads the old row and caches it. Write the database first, then delete; consider a delayed second delete for extra safety.",
    },
    {
      id: "q-write-back",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which write strategy risks losing acknowledged writes if the cache node crashes?",
      options: ["Write-through", "Write-around", "Write-back", "Cache-aside with delete-on-write"],
      answer: 2,
      explanation: "Write-back acknowledges writes once they are in the cache and flushes later, so unflushed writes are lost on a crash.",
    },
    {
      id: "q-lru-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "An LRU cache with capacity 2 receives: `put(a)`, `put(b)`, `get(a)`, `put(c)`, `get(b)`. What does the final `get(b)` return?",
      options: ["b's value", "A miss", "a's value", "An error"],
      answer: 1,
      explanation: "After `get(a)`, `b` is the least recently used. Inserting `c` evicts `b`, so `get(b)` misses.",
    },
    {
      id: "q-hit-ratio",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "A service receives 40,000 reads/s. By what factor does database read load drop when the cache hit ratio improves from 90% to 98%? (number only)",
      accepted: ["5", "5x"],
      explanation: "Misses fall from 10% (4,000/s) to 2% (800/s): a 5× reduction. Backend load tracks the miss ratio.",
    },
    {
      id: "q-stampede",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Every day at 09:00 the database spikes because many cache keys written at 08:55 expire simultaneously. Which fixes help? (Select all that apply)",
      options: ["Add random jitter to TTLs", "Coalesce concurrent misses for the same key", "Remove TTLs entirely", "Refresh hot keys in the background before they expire"],
      answers: [0, 1, 3],
      explanation: "Jitter spreads expiries, coalescing collapses concurrent misses, and early refresh avoids the miss altogether. Removing TTLs trades the spike for unbounded staleness and memory growth.",
    },
    {
      id: "q-lfu-scan",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "An LRU cache is resistant to one-off scans that read many keys exactly once.",
      answer: false,
      explanation: "Each scanned key becomes the most recently used, pushing genuinely hot keys out. LFU (with aging) or scan-resistant policies like W-TinyLFU handle scans better.",
    },
  ],

  recap: [
    "Caches trade freshness for latency and backend load; backend load is proportional to the miss ratio.",
    "Cache-aside + write DB then delete key is the default; write-through keeps the cache fresh; write-back is fast but risks loss.",
    "Always set TTLs (with jitter) as a safety net, even with explicit invalidation.",
    "LRU adapts quickly but is scan-sensitive; LFU keeps long-term favourites but needs aging.",
    "Prevent stampedes with coalescing, locks, early refresh and jitter; handle hot keys with local caches or key replication.",
    "Design for a cold or failed cache: the database must survive a degraded hit ratio.",
  ],

  flashcards: [
    { id: "fc-aside", kind: "definition", front: "Cache-aside in one line?", back: "App reads cache; on miss reads DB, fills cache with TTL; on write updates DB then deletes the key." },
    { id: "fc-writeback", kind: "concept", front: "Write-back trade-off?", back: "Very fast, coalesced writes vs losing unflushed data if the cache fails." },
    { id: "fc-lru-map", kind: "syntax", front: "How do you get the LRU key from a JS Map used as an LRU?", back: "`map.keys().next().value` (insertion order; re-insert on access)." },
    { id: "fc-stampede", kind: "interview", front: "What is a cache stampede?", back: "Many concurrent misses on the same expired hot key all hitting the backend at once." },
    { id: "fc-order", kind: "mistake", front: "Correct order for update + invalidate?", back: "Write the database first, then delete the cache key." },
  ],

  references: [
    { label: "Redis: Key eviction", url: "https://redis.io/docs/latest/develop/reference/eviction/" },
    { label: "AWS: Caching best practices", url: "https://aws.amazon.com/caching/best-practices/" },
    { label: "Scaling Memcache at Facebook (NSDI 2013)", url: "https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: CDN                                                              */
/* -------------------------------------------------------------------------- */

const cdn: Lesson = {
  slug: "cdn",
  title: "Content Delivery Networks (CDNs)",
  level: "intermediate",
  minutes: 40,
  summary: "Serve content from edge locations near users: pull vs push CDNs, Cache-Control and s-maxage, stale-while-revalidate, cache keys and Vary, versioned assets vs purges, origin shields and TLS at the edge.",
  objectives: [
    "Explain how a CDN routes users to nearby edge servers and what it caches",
    "Compare pull and push CDNs",
    "Control CDN caching with Cache-Control, s-maxage and stale-while-revalidate",
    "Design cache keys that maximise hit ratio without leaking private data",
    "Choose between versioned asset URLs and purges for invalidation",
    "Calculate origin load from edge and shield hit ratios",
  ],
  keyConcepts: ["Edge / PoP", "Origin", "Pull vs push CDN", "Cache-Control", "s-maxage", "stale-while-revalidate", "Cache key", "Vary", "Purge / invalidation", "Versioned URLs", "Origin shield", "TLS termination"],

  what: `A **Content Delivery Network (CDN)** is a globally distributed network of caching servers, grouped into **points of presence (PoPs)** or *edges*, that sit between users and your **origin** (your servers or object storage).

When a user requests \`https://cdn.example.com/img/hero.jpg\`, DNS or anycast routing sends them to a nearby edge. If the edge has a fresh copy, it responds immediately (a **hit**); otherwise it fetches the object from the origin (a **miss**), stores it according to caching rules, and serves it.

CDNs started with static files (images, JavaScript, CSS, video segments) and now also cache API responses, terminate TLS, absorb DDoS attacks, and run code at the edge (CloudFront Functions, Cloudflare Workers, Fastly Compute).`,

  why: `Physics limits latency: a round trip from Sydney to a server in Virginia takes ~200 ms before any work is done, and a page needs many round trips (DNS, TCP, TLS, HTML, assets).

- **Latency:** serving from an edge a few milliseconds away removes most of that distance for cacheable content.
- **Origin offload:** with a 95% hit ratio, the origin sees 1 in 20 requests. For video, this is the difference between a few origin servers and thousands.
- **Bandwidth cost:** CDN egress is typically cheaper than cloud origin egress at scale, and edges absorb traffic spikes.
- **Resilience and security:** edges can serve stale content when the origin is down and absorb volumetric DDoS attacks far from your infrastructure.`,

  how: `**Routing users to an edge.** CDNs use **anycast** (the same IP announced from many PoPs, and BGP routes users to a nearby one) and/or **DNS-based steering** (the CDN's DNS returns the address of a PoP close to the user's resolver).

**Caching rules.** The edge decides what to store and for how long from HTTP headers set by the origin (and CDN configuration):

- \`Cache-Control: public, max-age=60\` → any cache may store it for 60 s.
- \`s-maxage=600\` → overrides \`max-age\` for **shared** caches (CDNs, proxies) only; browsers still use \`max-age\`.
- \`private\` → only the browser may store it; \`no-store\` → nobody may store it.
- \`stale-while-revalidate=30\` → after expiry, serve stale for up to 30 s while refreshing in the background.
- \`immutable\` → the content at this URL never changes; skip revalidation.

**Cache key.** By default the key is the URL (scheme, host, path, query). The CDN can add or remove parts (ignore tracking query parameters, include a device-class header). The \`Vary\` response header tells caches which request headers change the response.

**Pull vs push.** A *pull* CDN fetches from the origin on the first miss (lazy, most common). A *push* CDN (or pre-warming) uploads content to the CDN ahead of time, useful for large files that must be available instantly (game patches, video releases).

**Tiered caching / origin shield.** Edges that miss ask a regional **shield** cache first, so the origin receives at most one request per object per shield instead of one per edge.`,

  subtopics: [
    {
      title: "Pull vs push CDNs",
      body: `| | Pull (origin pull) | Push |
|---|---|---|
| How content arrives | Edge fetches from origin on first miss | You upload content to the CDN storage in advance |
| Setup | Point the CDN at your origin; set headers | Integrate uploads into your publishing pipeline |
| First request | Slow (miss) per edge | Fast everywhere |
| Storage | Only what users request | Everything you push |
| Best for | Websites, APIs, long-tail content | Large, predictable releases; very large files |

Most modern setups are pull-based with an object-storage origin (e.g. CloudFront in front of S3), sometimes with pre-warming for launches.`,
    },
    {
      title: "Cache-Control for shared caches",
      body: `How a CDN typically decides the TTL of a response (simplified; each CDN can override with its own rules):

1. \`no-store\` or \`private\` → do not cache.
2. \`s-maxage=N\` → cache for N seconds (shared caches only).
3. \`max-age=N\` → cache for N seconds.
4. \`Expires\` header → until that date (legacy; \`max-age\` wins if both exist).
5. Otherwise → the CDN's default TTL (or not cached, depending on configuration).

\`no-cache\` is misleadingly named: it means *store, but revalidate with the origin before every use* (a conditional request with \`If-None-Match\`/\`If-Modified-Since\`, answered by a cheap \`304 Not Modified\`).`,
      code: {
        language: "text",
        code: `# Hashed static asset: cache "forever"
Cache-Control: public, max-age=31536000, immutable

# HTML page: browser revalidates, CDN caches 60 s, serves stale while refreshing
Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=300

# Personalised API response: browser only
Cache-Control: private, max-age=30

# Secrets / one-time data
Cache-Control: no-store`,
      },
    },
    {
      title: "Cache keys and Vary",
      body: `The **cache key** decides which requests share a cached object. Too specific and the hit ratio collapses; too general and users get the wrong content.

- **Normalise query strings:** strip \`utm_*\`, \`fbclid\` and other tracking parameters; sort parameters so \`?a=1&b=2\` and \`?b=2&a=1\` match.
- **\`Vary\`** lists request headers that change the response. \`Vary: Accept-Encoding\` is fine (few values). \`Vary: User-Agent\` or \`Vary: Cookie\` fragments the cache into thousands of variants: normalise into a small header first (e.g. \`X-Device: mobile|desktop\`) and vary on that.
- **Never** let personalised responses be cached under a shared key. A missing \`private\` on a response containing a user's account page is a classic data-leak incident.`,
    },
    {
      title: "Invalidation: versioned URLs vs purges",
      body: `**Versioned (fingerprinted) URLs:** build tools put a content hash in the file name (\`app.3f9a1c.js\`). A new deploy produces a new URL, so there is nothing to invalidate; the old file can be cached for a year with \`immutable\`. The HTML that references it is cached briefly (or revalidated).

**Purges (invalidations):** ask the CDN to drop cached objects by URL, prefix or tag (*surrogate keys* / cache tags). Needed for content whose URL must stay stable (article pages, product images). Purges take from under a second to minutes to propagate, may be rate-limited or billed, and wildcard purges can cause a burst of origin traffic.

Use versioned URLs for build artefacts and tag-based purges for content managed in a CMS.`,
    },
    {
      title: "Origin shield, TLS at the edge and dynamic content",
      body: `- **Origin shield / tiered cache:** all edges in a region fetch through one shield PoP. With 300 edges and a popular new object, the origin sees one request instead of 300. Shields also collapse concurrent misses (request coalescing at the edge).
- **TLS termination at the edge:** the TLS handshake happens a few milliseconds from the user, and the edge keeps warm, reused connections to the origin. This speeds up even uncacheable requests.
- **Dynamic content:** APIs can be cached for short TTLs (1–10 s *micro-caching*) to flatten spikes, or kept uncacheable but still benefit from edge TLS, connection reuse and optimised backbone routing.
- **Edge compute:** small functions at the edge rewrite URLs, normalise cache keys, do A/B assignment or verify JWTs without a trip to the origin.`,
    },
  ],

  syntax: {
    body: "Setting CDN-friendly headers from an Express 5 server (reference snippet; Node.js APIs are not runnable in the browser sandbox):",
    code: {
      language: "javascript",
      code: `// Fingerprinted build assets: cache for a year, never revalidate
app.use("/assets", express.static("dist/assets", {
  setHeaders: (res) => res.set("Cache-Control", "public, max-age=31536000, immutable"),
}));

// Public HTML: CDN caches 60 s and can serve stale for 5 min while refreshing
app.get("/", (req, res) => {
  res.set("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
  res.send(renderHome());
});

// Personalised data must never be stored by the CDN
app.get("/api/me", requireAuth, (req, res) => {
  res.set("Cache-Control", "private, no-store");
  res.json(req.user);
});`,
    },
  },

  examples: [
    {
      id: "origin-load",
      title: "Origin load with and without an origin shield",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const totalRps = 200000; // requests per second hitting the CDN

function originRps(edgeHit, shieldHit = 0) {
  return totalRps * (1 - edgeHit) * (1 - shieldHit);
}

console.log("edge 90%:", Math.round(originRps(0.9)), "rps to origin");
console.log("edge 99%:", Math.round(originRps(0.99)), "rps to origin");
console.log("edge 90% + shield 80%:", Math.round(originRps(0.9, 0.8)), "rps to origin");

// A brand-new popular object requested at 300 edges at the same moment
const edges = 300;
console.log("first-fetch origin requests without shield:", edges);
console.log("first-fetch origin requests with 3 regional shields:", 3);`,
      expectedOutput: `edge 90%: 20000 rps to origin
edge 99%: 2000 rps to origin
edge 90% + shield 80%: 4000 rps to origin
first-fetch origin requests without shield: 300
first-fetch origin requests with 3 regional shields: 3`,
      explanation: "Origin load is the request rate multiplied by every layer's **miss** ratio. Edges miss more than you might expect because each PoP has its own cache and long-tail content is spread thin; a shield aggregates those misses so popular-but-not-hot objects are fetched once per region. Shields also collapse the burst of first requests for a new object.",
    },
    {
      id: "ttl-resolver",
      title: "How a shared cache derives TTL from Cache-Control",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function parseCacheControl(header) {
  const directives = {};
  for (const part of header.split(",")) {
    const [rawName, rawValue] = part.trim().split("=");
    if (!rawName) continue;
    directives[rawName.toLowerCase()] = rawValue === undefined ? true : Number(rawValue);
  }
  return directives;
}

function sharedTtl(header) {
  const d = parseCacheControl(header);
  if (d["no-store"] || d["private"] || d["no-cache"]) return 0;
  if (typeof d["s-maxage"] === "number") return d["s-maxage"];
  if (typeof d["max-age"] === "number") return d["max-age"];
  return 0;
}

const headers = [
  "public, max-age=31536000, immutable",
  "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
  "private, max-age=600",
  "no-store",
  "max-age=120",
];
for (const h of headers) console.log(String(sharedTtl(h)).padStart(8) + "  <- " + h);`,
      expectedOutput: `31536000  <- public, max-age=31536000, immutable
      60  <- public, max-age=0, s-maxage=60, stale-while-revalidate=300
       0  <- private, max-age=600
       0  <- no-store
     120  <- max-age=120`,
      explanation: "`s-maxage` lets one header give browsers and CDNs different lifetimes: here the browser always revalidates (`max-age=0`) while the CDN serves the page for 60 seconds. `private` keeps personalised responses out of shared caches even though a `max-age` is present. This resolver treats `no-cache` as TTL 0 for simplicity; a real cache stores the response and revalidates it on every use.",
    },
    {
      id: "cache-key-normalisation",
      title: "Cache key normalisation and Vary fragmentation",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const TRACKING = new Set(["utm_source", "utm_medium", "utm_campaign", "fbclid", "gclid"]);

function cacheKey(url, deviceClass) {
  const [path, query = ""] = url.split("?");
  const params = query
    .split("&")
    .filter((p) => p && !TRACKING.has(p.split("=")[0]))
    .sort();
  return path + (params.length ? "?" + params.join("&") : "") + " [" + deviceClass + "]";
}

function deviceClass(userAgent) {
  return /Mobile|Android|iPhone/.test(userAgent) ? "mobile" : "desktop";
}

const requests = [
  ["/shoes?color=red&size=9&utm_source=mail", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)"],
  ["/shoes?size=9&color=red", "Mozilla/5.0 (Linux; Android 15) Mobile"],
  ["/shoes?color=red&size=9&fbclid=abc", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"],
  ["/shoes?size=9&color=red&gclid=xyz", "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5)"],
];

const rawKeys = new Set(requests.map(([url, ua]) => url + " " + ua));
const normalised = new Set(requests.map(([url, ua]) => cacheKey(url, deviceClass(ua))));
console.log("raw URL + User-Agent variants:", rawKeys.size);
console.log("normalised variants:", normalised.size);
for (const key of normalised) console.log(key);`,
      expectedOutput: `raw URL + User-Agent variants: 4
normalised variants: 2
/shoes?color=red&size=9 [mobile]
/shoes?color=red&size=9 [desktop]`,
      explanation: "Caching on the raw URL plus `Vary: User-Agent` would create a separate entry for every tracking parameter and every browser version, so almost every request would miss. Stripping tracking parameters, sorting the rest, and collapsing the user agent into a two-value device class gives two cache entries for the same four requests. CDNs implement this with cache policies or edge functions.",
    },
    {
      id: "fingerprinted-assets",
      title: "Real-world: fingerprinted asset URLs instead of purges",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// FNV-1a 32-bit hash: small, deterministic, good enough for file fingerprints
function fnv1a(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function fingerprint(name, contents) {
  const dot = name.lastIndexOf(".");
  return name.slice(0, dot) + "." + fnv1a(contents).slice(0, 8) + name.slice(dot);
}

const v1 = fingerprint("app.js", "console.log('v1')");
const v1again = fingerprint("app.js", "console.log('v1')");
const v2 = fingerprint("app.js", "console.log('v2')");

console.log("same content, same URL:", v1 === v1again);
console.log("new content, new URL:", v1 !== v2);
console.log("URL shape:", /^app\\.[0-9a-f]{8}\\.js$/.test(v2));`,
      expectedOutput: `same content, same URL: true
new content, new URL: true
URL shape: true`,
      explanation: "Build tools (Vite, webpack, Next.js) name each asset after a hash of its contents. Unchanged files keep their URL and stay cached in browsers and CDNs; changed files get a new URL, so clients fetch the new version the moment the HTML references it. No purge is needed, and assets can be served with `max-age=31536000, immutable`. Production tools use stronger hashes (e.g. SHA-256 or xxhash) truncated to a few characters.",
    },
  ],

  internals: `### Request path through a CDN

1. **DNS/anycast:** the browser resolves \`cdn.example.com\` (often a CNAME to the CDN) and connects to a nearby PoP.
2. **TLS:** the edge presents your certificate (uploaded or CDN-managed) and terminates TLS close to the user; HTTP/2 and HTTP/3 (QUIC) are typically supported at the edge regardless of what the origin speaks.
3. **Cache lookup:** the edge computes the cache key and checks its local storage (memory for hot objects, SSD for the rest).
4. **Miss path:** the edge asks a tier-2 cache or origin shield; on a further miss it fetches from the origin over a pooled, long-lived connection. Concurrent misses for the same key are usually **collapsed** into one origin fetch.
5. **Store and serve:** the response is stored with a TTL from headers/config and returned. Range requests (video) may be cached as chunks.

### Freshness and revalidation

When a cached object expires, the edge does not always re-download it: it sends a **conditional request** (\`If-None-Match: "etag"\`). If unchanged, the origin answers \`304 Not Modified\` with no body, and the edge resets the TTL. \`stale-while-revalidate\` lets the edge answer instantly with the stale copy while this happens in the background; \`stale-if-error\` lets it serve stale content while the origin returns errors.

### Why hit ratios differ by content type

Hit ratio depends on popularity distribution and on how many PoPs share the load. Hashed static assets reach 95–99%+; HTML with short TTLs is lower; long-tail images (millions of rarely viewed product photos) may sit at 60–80% at individual edges because each edge evicts them before they are requested again. Tiered caching raises the *effective* hit ratio seen by the origin.

> [!NOTE]
> CDN caches are eventually consistent by design. After a purge or a deploy, different PoPs may briefly serve different versions. Design HTML and asset versioning so a mixed state still works (old HTML referencing old hashed assets that remain available).`,

  mistakes: [
    {
      title: "Caching personalised responses publicly",
      explanation: "If an API returns user-specific data with `Cache-Control: public` (or no header and a CDN default TTL), the next user can receive the first user's data. Mark personalised responses `private` or `no-store`, and configure the CDN to bypass the cache when an `Authorization` header or session cookie is present.",
      wrong: { language: "javascript", code: `app.get("/api/account", (req, res) => {\n  res.set("Cache-Control", "public, max-age=300"); // shared caches may store it!\n  res.json(loadAccount(req.user.id));\n});` },
      right: { language: "javascript", code: `app.get("/api/account", (req, res) => {\n  res.set("Cache-Control", "private, no-store");\n  res.json(loadAccount(req.user.id));\n});` },
    },
    {
      title: "Long TTLs on non-versioned URLs",
      explanation: "Serving `/app.js` with a one-year max-age means users keep the old file after a deploy, possibly mismatched with new HTML. Long TTLs belong only on fingerprinted URLs; stable URLs need short TTLs, revalidation or purges.",
    },
    {
      title: "Fragmenting the cache key",
      explanation: "Including tracking parameters, full cookies or `Vary: User-Agent` in the cache key creates thousands of variants of the same object, so the hit ratio collapses and the origin takes the load. Normalise keys to only what changes the response.",
    },
    {
      title: "Relying on purges for every deploy",
      explanation: "Purges are asynchronous, can be rate-limited, and a wildcard purge sends a thundering herd to the origin. Use content-hashed asset names so deploys need no purge, and reserve purges for CMS content.",
    },
  ],

  bestPractices: [
    "Fingerprint static assets and serve them with `max-age=31536000, immutable`.",
    "Give HTML and public API responses short shared TTLs (`s-maxage`) with `stale-while-revalidate` and `stale-if-error`.",
    "Mark personalised responses `private`/`no-store` and bypass the CDN cache for authenticated requests.",
    "Normalise cache keys: strip tracking parameters, sort query strings, vary only on low-cardinality headers.",
    "Enable an origin shield/tiered caching for long-tail content and to collapse first-fetch bursts.",
    "Use tag-based purges (surrogate keys) for CMS content and avoid broad wildcard purges.",
    "Monitor hit ratio by content type, origin request rate, and edge error rate; alert on hit-ratio drops after deploys.",
  ],

  interview: [
    {
      question: "How does a CDN reduce latency for a user far from your origin?",
      answer: "Routing (anycast or DNS steering) sends the user to a nearby PoP, so TCP/TLS handshakes and cached responses are served over a short round trip. For misses, the edge reuses warm connections to the origin over the CDN's backbone and may go through a regional shield, which is faster than the user's own cold connection across the internet. TLS termination at the edge saves round trips even for uncacheable requests.",
      level: "beginner",
    },
    {
      question: "What does `s-maxage` do, and why use it together with `max-age=0`?",
      answer: "`s-maxage` sets the freshness lifetime for shared caches (CDNs, proxies) and overrides `max-age` for them; browsers ignore it. `max-age=0, s-maxage=60` lets the CDN serve a page for 60 seconds while browsers always revalidate, so a purge or new deploy reaches users within at most a minute without browsers holding stale copies.",
      level: "intermediate",
    },
    {
      question: "How would you invalidate content on a CDN after a deploy?",
      answer: "For build assets, avoid invalidation entirely: content-hashed filenames mean new code gets new URLs and old ones can stay cached for a year. The HTML that references them gets a short `s-maxage` or is purged. For CMS content with stable URLs, use tag-based purges (surrogate keys) for exactly the affected objects, plus short TTLs as a safety net, and avoid global wildcard purges that cause an origin stampede.",
      level: "intermediate",
    },
    {
      question: "Your origin gets overwhelmed every time a popular new video is published, even though the CDN hit ratio is 98%. Why, and how do you fix it?",
      answer: "The hit ratio is averaged over all content; a new object starts with 0% hits at every PoP, so hundreds of edges miss at the same moment and each fetches from the origin. Fixes: enable an origin shield/tiered caching so edges fetch through one regional cache, ensure request collapsing is on, pre-warm (push) the object to the shield or edges before announcing it, and serve large video as cacheable segments.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "shared-cache-ttl",
      title: "Resolve the CDN TTL from Cache-Control",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `sharedCacheTtl(header, defaultTtl)` returning the number of seconds a CDN should cache a response:\n\n1. If the header contains `no-store`, `private` or `no-cache` → `0`.\n2. Else if `s-maxage=N` is present → `N`.\n3. Else if `max-age=N` is present → `N`.\n4. Else → `defaultTtl`.\n\nDirective names are case-insensitive and separated by commas with optional spaces. An empty header uses the default.",
      requirements: ["Parse comma-separated directives case-insensitively", "s-maxage takes precedence over max-age", "private/no-store/no-cache disable shared caching"],
      input: "sharedCacheTtl('public, max-age=0, s-maxage=60', 300)",
      expectedOutput: "60",
      starter: `function sharedCacheTtl(header, defaultTtl) {
  return defaultTtl;
}
`,
      hints: [
        "Split on `,`, trim each part, then split on `=` into name and value.",
        "Lower-case the name and store directives in an object.",
        "Check the rules in order; use `Number(value)` for ages.",
      ],
      tests: [
        { description: "s-maxage wins", call: "sharedCacheTtl('public, max-age=0, s-maxage=60', 300)", expected: 60 },
        { description: "max-age only", call: "sharedCacheTtl('max-age=120', 300)", expected: 120 },
        { description: "private is not cached", call: "sharedCacheTtl('private, max-age=600', 300)", expected: 0 },
        { description: "case-insensitive no-store", call: "sharedCacheTtl('No-Store', 300)", expected: 0 },
        { description: "empty header uses default", call: "sharedCacheTtl('', 300)", expected: 300 },
        { description: "extra spaces and immutable", call: "sharedCacheTtl('public,  MAX-AGE=31536000 , immutable', 300)", expected: 31536000, hidden: true },
      ],
      solution: `function sharedCacheTtl(header, defaultTtl) {
  const d = {};
  for (const part of header.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const [name, value] = trimmed.split("=");
    d[name.trim().toLowerCase()] = value === undefined ? true : Number(value.trim());
  }
  if (d["no-store"] || d["private"] || d["no-cache"]) return 0;
  if (typeof d["s-maxage"] === "number") return d["s-maxage"];
  if (typeof d["max-age"] === "number") return d["max-age"];
  return defaultTtl;
}`,
      explanation: "This mirrors the precedence rules in RFC 9111 for shared caches, simplified: privacy and no-store directives win, then the shared-cache-specific `s-maxage`, then `max-age`, then the CDN's configured default. Getting the `private` rule right is the difference between a fast site and a data leak.",
    },
    {
      kind: "code",
      id: "origin-capacity",
      title: "Origin capacity from layered hit ratios",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `originPlan({ rps, edgeHitRatio, shieldHitRatio, originRpsPerServer })` that returns `{ originRps, servers }`.\n\n- `originRps` = `rps × (1 − edgeHitRatio) × (1 − shieldHitRatio)`, rounded to the nearest integer.\n- `servers` = `ceil(originRps / originRpsPerServer)`, but at least 2 (for redundancy).\n\n`shieldHitRatio` may be omitted (treat as 0).",
      requirements: ["Multiply miss ratios of each layer", "Default the shield hit ratio to 0", "Never return fewer than 2 servers"],
      input: "originPlan({ rps: 200000, edgeHitRatio: 0.9, shieldHitRatio: 0.8, originRpsPerServer: 500 })",
      expectedOutput: "{ originRps: 4000, servers: 8 }",
      starter: `function originPlan({ rps, edgeHitRatio, shieldHitRatio, originRpsPerServer }) {
  return { originRps: rps, servers: 1 };
}
`,
      hints: [
        "Use a default in the destructuring: `shieldHitRatio = 0`.",
        "Round `originRps` before computing servers.",
        "`Math.max(2, Math.ceil(originRps / originRpsPerServer))`.",
      ],
      tests: [
        { description: "edge + shield", call: "originPlan({ rps: 200000, edgeHitRatio: 0.9, shieldHitRatio: 0.8, originRpsPerServer: 500 })", expected: { originRps: 4000, servers: 8 } },
        { description: "no shield", call: "originPlan({ rps: 200000, edgeHitRatio: 0.9, originRpsPerServer: 500 })", expected: { originRps: 20000, servers: 40 } },
        { description: "tiny origin load still gets 2 servers", call: "originPlan({ rps: 1000, edgeHitRatio: 0.99, shieldHitRatio: 0.5, originRpsPerServer: 500 })", expected: { originRps: 5, servers: 2 } },
        { description: "everything cached", call: "originPlan({ rps: 50000, edgeHitRatio: 1, shieldHitRatio: 0, originRpsPerServer: 100 })", expected: { originRps: 0, servers: 2 }, hidden: true },
      ],
      solution: `function originPlan({ rps, edgeHitRatio, shieldHitRatio = 0, originRpsPerServer }) {
  const originRps = Math.round(rps * (1 - edgeHitRatio) * (1 - shieldHitRatio));
  const servers = Math.max(2, Math.ceil(originRps / originRpsPerServer));
  return { originRps, servers };
}`,
      explanation: "Each cache layer multiplies in its miss ratio, so a modest shield hit ratio (80%) cuts origin capacity needs by 5×. The minimum of two servers reflects that capacity and availability are separate requirements: even a nearly idle origin needs redundancy, because the CDN will route every miss (and every uncacheable request) to it.",
    },
    {
      kind: "self-check",
      id: "news-site-cdn",
      title: "Design the caching strategy for a news site",
      difficulty: "medium",
      language: "text",
      prompt: "A news site serves 30,000 requests/s at peak, mostly anonymous readers, with logged-in subscribers seeing a personalised header. Articles are edited after publication (corrections), breaking news must appear within 30 seconds, and images are uploaded through a CMS. Specify Cache-Control headers per content type, cache-key rules, how corrections and deploys are invalidated, and how personalisation avoids breaking caching.",
      requirements: ["Headers for HTML, JS/CSS, images, and personalised API", "Cache-key normalisation rules", "Invalidation for deploys and article corrections", "A personalisation approach compatible with caching"],
      hints: [
        "Separate the anonymous article page (cacheable) from the personalised header (fetched client-side or assembled at the edge).",
        "Hashed JS/CSS need no purge; articles need short s-maxage plus tag-based purges.",
        "Think about which query parameters and cookies must not enter the cache key.",
      ],
      checklist: [
        "Hashed JS/CSS use `public, max-age=31536000, immutable`",
        "Article HTML uses a short shared TTL (e.g. `s-maxage=30`) with `stale-while-revalidate` and `stale-if-error`, and browsers revalidate (`max-age=0` or short)",
        "Personalised data (subscriber header, account API) is `private`/`no-store` and loaded separately (client-side fetch or edge-side include), so the article HTML stays shared",
        "Cache key strips tracking parameters and ignores cookies except where explicitly needed",
        "Corrections trigger a tag/URL purge of the article (and section pages listing it), with the short TTL as a backstop",
        "CMS images get stable URLs with versioning on replacement (or purge) and long TTLs",
        "Origin shield enabled, and origin capacity estimated from the expected hit ratio",
      ],
      solution: `Headers:
- /assets/*.[hash].js|css: public, max-age=31536000, immutable
- Article and section HTML (anonymous): public, max-age=0, s-maxage=30, stale-while-revalidate=60, stale-if-error=86400
- Images from CMS: public, max-age=86400, s-maxage=604800; replaced images get a new versioned URL (/img/123-v2.jpg)
- /api/me, subscriber header fragment: private, no-store

Cache key: path + sorted query params minus utm_*, fbclid, gclid; cookies excluded; bypass cache when Authorization is present. Vary only on Accept-Encoding.

Personalisation: article HTML is identical for everyone; the subscriber header is fetched client-side from /api/me (or composed at the edge via an edge function / ESI), so the page stays cacheable.

Invalidation: deploys need no purge (hashed assets); HTML updates within 30 s via s-maxage. Corrections publish a purge by surrogate key "article-123" which also tags section/front pages listing the article.

Capacity: with ~95% edge hit and 80% shield hit, origin sees 30,000 x 0.05 x 0.2 = 300 rps for HTML/images plus uncached API traffic; size origin for at least 3x that to survive purges and cold caches.`,
      explanation: "The key design move is separating shared content from personal content so the expensive part (the article page) remains cacheable for everyone. Short shared TTLs meet the 30-second freshness requirement without purges for most updates, while targeted purges handle corrections immediately and fingerprinting handles deploys.",
    },
  ],

  quiz: [
    {
      id: "q-smaxage",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A response has `Cache-Control: max-age=0, s-maxage=120`. How long may a CDN serve it without revalidating?",
      options: ["0 seconds", "120 seconds", "It may not cache it", "Until purged"],
      answer: 1,
      explanation: "`s-maxage` applies to shared caches and overrides `max-age` for them. Browsers use `max-age=0` and revalidate every time.",
    },
    {
      id: "q-private",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After enabling a CDN, some users see other users' account names in the page header. What is the most likely cause?",
      options: ["The CDN's TLS certificate is wrong", "A personalised response is cached under a shared key (missing `private`/`no-store` or cache bypass for logged-in users)", "The origin is overloaded", "The CDN uses anycast"],
      answer: 1,
      explanation: "Personalised HTML or API responses stored in a shared cache are served to the next user who requests the same URL.",
    },
    {
      id: "q-fingerprint",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Assets with a content hash in the file name can be cached for a year because a changed file gets a new URL.",
      answer: true,
      explanation: "New content means a new hash and URL, so long TTLs never serve outdated code. Only the referencing HTML needs a short TTL.",
    },
    {
      id: "q-vary",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "The CDN hit ratio for product pages is 12%. Responses include `Vary: User-Agent`. What is the best fix?",
      options: ["Increase the TTL to a day", "Normalise the user agent into a small device-class header and vary on that", "Purge the cache more often", "Disable compression"],
      answer: 1,
      explanation: "User-Agent strings have thousands of distinct values, so each creates a separate cache entry. Collapsing them into `mobile`/`desktop` restores sharing.",
      optionNotes: ["Longer TTLs do not help when almost every request has a unique cache key.", null, "Purging lowers the hit ratio further.", "Compression is unrelated; `Vary: Accept-Encoding` has few values."],
    },
    {
      id: "q-origin-math",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "A CDN receives 100,000 rps with a 95% edge hit ratio and a 60% shield hit ratio. How many rps reach the origin? (number only)",
      accepted: ["2000", "2,000"],
      explanation: "100,000 × 0.05 × 0.4 = 2,000 rps.",
    },
    {
      id: "q-cdn-benefits",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which benefits can a CDN provide even for **uncacheable** dynamic requests? (Select all that apply)",
      options: ["TLS termination close to the user", "Warm, reused connections to the origin", "DDoS absorption at the edge", "Serving the response without contacting the origin"],
      answers: [0, 1, 2],
      explanation: "Uncacheable requests must reach the origin, but they still benefit from short-distance TLS handshakes, pooled origin connections over the CDN backbone and edge-level attack filtering.",
    },
  ],

  recap: [
    "A CDN serves content from edges near users; misses go to a shield and then the origin.",
    "Pull CDNs fetch on first miss (most common); push/pre-warming suits large, predictable releases.",
    "`s-maxage` sets shared-cache TTL; `private`/`no-store` keep personalised data out; `stale-while-revalidate` hides refresh latency.",
    "Normalise cache keys and vary only on low-cardinality headers to keep hit ratios high.",
    "Fingerprinted asset URLs avoid purges; use tag-based purges for CMS content.",
    "Origin load = request rate × product of miss ratios; shields collapse misses across edges.",
  ],

  flashcards: [
    { id: "fc-cdn", kind: "definition", front: "What is a CDN?", back: "A distributed network of edge caches (PoPs) between users and the origin that serves content from nearby locations." },
    { id: "fc-smaxage", kind: "syntax", front: "`s-maxage` vs `max-age`?", back: "`s-maxage` applies to shared caches (CDN) and overrides `max-age` there; browsers use `max-age`." },
    { id: "fc-swr", kind: "concept", front: "What does `stale-while-revalidate=60` do?", back: "After expiry, serve the stale copy for up to 60 s while fetching a fresh one in the background." },
    { id: "fc-shield", kind: "interview", front: "What is an origin shield?", back: "A regional cache tier that all edges fetch through, so the origin gets one request per object instead of one per edge." },
    { id: "fc-public-leak", kind: "mistake", front: "Most dangerous CDN misconfiguration?", back: "Caching personalised responses under a shared key (missing `private`/`no-store`), leaking one user's data to others." },
  ],

  references: [
    { label: "MDN: Cache-Control", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control" },
    { label: "RFC 9111: HTTP Caching", url: "https://www.rfc-editor.org/rfc/rfc9111" },
    { label: "Amazon CloudFront: How caching works", url: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/ConfiguringCaching.html" },
    { label: "MDN: HTTP caching", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const cachingCdn: Module = {
  slug: "caching-and-cdn",
  title: "Caching and CDNs",
  level: "intermediate",
  introduction: `Caching is the single most effective tool for cutting latency and backend load in read-heavy systems, and also a common source of subtle bugs. This module covers application-level caching (patterns, eviction, invalidation, stampedes) and then moves the cache to the network edge with CDNs, where HTTP headers and cache keys decide what is stored and for whom.`,
  objectives: [
    "Choose cache read/write strategies and eviction policies for a workload",
    "Implement LRU and LFU caches and reason about staleness and invalidation",
    "Protect backends from stampedes and hot keys",
    "Configure CDN caching with Cache-Control, cache keys, versioning and shields",
  ],
  lessons: [caching, cdn],
  quiz: [
    {
      id: "m3-miss-ratio",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Backend load from a cached read path is proportional to which quantity?",
      options: ["Hit ratio", "Miss ratio", "Cache size", "TTL"],
      answer: 1,
      explanation: "Only misses reach the backend, so its load is request rate × miss ratio. Improving 95% → 99% hits cuts backend reads 5×.",
    },
    {
      id: "m3-strategy",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You cache video view counters that are incremented 50,000 times per second and can tolerate losing a few seconds of increments. Which write strategy fits?",
      options: ["Write-through", "Write-back with periodic flush", "No caching", "Write-around"],
      answer: 1,
      explanation: "Write-back coalesces many increments into a periodic DB write. The small risk of loss on crash is acceptable for view counts.",
    },
    {
      id: "m3-assets",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "What is the recommended way to update cached JavaScript bundles on a CDN after each deploy?",
      options: ["Purge `/*` after every deploy", "Use content-hashed file names with long immutable TTLs", "Set `no-store` on all JS", "Use `Vary: Cookie`"],
      answer: 1,
      explanation: "Fingerprinted names change only when content changes, so no purge is needed and browsers/CDNs can cache aggressively.",
    },
    {
      id: "m3-stampede",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Request coalescing means concurrent misses for the same key share a single backend fetch.",
      answer: true,
      explanation: "One request loads the value; the others await the same in-flight result, preventing a stampede.",
    },
    {
      id: "m3-layers",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are valid cache layers in a web system? (Select all that apply)",
      options: ["Browser HTTP cache", "CDN edge", "Redis/Memcached", "Database buffer pool"],
      answers: [0, 1, 2, 3],
      explanation: "Caching happens at every layer; each has different scope, latency and invalidation characteristics.",
    },
  ],
  assignment: {
    title: "Add a caching layer to a product catalogue API",
    brief: "A product catalogue API (40k reads/s, 200 writes/s, PostgreSQL p99 query time 40 ms) needs p99 under 20 ms and a 5× cut in database load. Design and prototype the cache and CDN configuration.",
    requirements: [
      "Choose read and write strategies per endpoint (product detail, search results, price/stock) with justified TTLs",
      "Implement an in-memory LRU or LFU cache with TTLs and request coalescing in JavaScript, with tests",
      "Define cache keys (including locale/currency) and invalidation on product updates",
      "Specify Cache-Control headers for public product pages, images and personalised endpoints",
      "Compute the hit ratio required to meet the database load target and the resulting origin rps behind the CDN",
    ],
    acceptanceCriteria: [
      "Tests show coalescing turns N concurrent misses into one backend call",
      "Updates invalidate in the correct order (DB first, then cache) with a TTL safety net",
      "No personalised data can be stored in a shared cache",
      "Calculations show the target hit ratio and resulting DB qps",
    ],
    stretchGoals: ["Add stale-while-revalidate behaviour to your in-memory cache and measure its effect on p99 in a simulation"],
  },
  summary: [
    "Caches cut latency and backend load; backend load tracks the miss ratio.",
    "Cache-aside with DB-first invalidation and TTLs is the safe default; write-back trades durability for write speed.",
    "LRU and LFU suit different access patterns; stampedes and hot keys need explicit protection.",
    "CDNs cache at the edge under HTTP header control; versioned URLs, normalised keys and shields keep hit ratios high and origins safe.",
  ],
};

export default cachingCdn;
