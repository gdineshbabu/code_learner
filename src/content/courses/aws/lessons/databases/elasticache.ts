import type { Lesson } from "@/types/content";

const elasticache: Lesson = {
  slug: "elasticache",
  title: "Amazon ElastiCache: Valkey, Redis OSS and Memcached for Caching at Scale",
  level: "intermediate",
  minutes: 40,
  summary: "Add a managed in-memory cache in front of your databases: choosing Valkey, Redis OSS or Memcached, cache-aside vs write-through, TTLs and eviction, cluster mode sharding with hash slots, Multi-AZ failover and ElastiCache Serverless.",
  objectives: [
    "Choose between Valkey/Redis OSS and Memcached, and between serverless and node-based clusters",
    "Implement cache-aside and write-through and explain their consistency trade-offs",
    "Set TTLs and an eviction policy that match the data and memory budget",
    "Explain cluster mode: shards, 16,384 hash slots and hash tags",
    "Design for Multi-AZ failover, encryption and access control",
  ],
  keyConcepts: ["In-memory cache", "Valkey / Redis OSS / Memcached", "Cache-aside (lazy loading)", "Write-through", "TTL", "Eviction policy (maxmemory-policy)", "Cluster mode and shards", "Hash slots and hash tags", "Replication group and Multi-AZ", "ElastiCache Serverless", "Cache stampede"],

  what: `**Amazon ElastiCache** is a managed in-memory data store that serves reads in **sub-millisecond** time. It runs three engines:

- **Valkey**: the open-source (BSD-licensed, Linux Foundation) fork of Redis that AWS recommends for new workloads and prices lower than Redis OSS.
- **Redis OSS**: the original engine (ElastiCache supports versions up to 7.1). Valkey is API-compatible, so Redis clients and commands work unchanged.
- **Memcached**: a simple, multithreaded key-value cache with no replication or persistence.

You can run it as **ElastiCache Serverless** (no capacity planning; billed by data stored and ElastiCache Processing Units) or as **node-based clusters** where you choose node types, shards and replicas.`,

  why: `Databases are the slowest and most expensive part of most stacks. A product page that runs six SQL queries for data that changes once an hour wastes database capacity on every view. A cache solves:

- **Latency:** memory reads in microseconds instead of milliseconds of disk and query planning.
- **Database load and cost:** a 95% hit ratio means the database sees 1 in 20 reads, often avoiding a bigger instance or extra replicas.
- **Shared fast state:** sessions, rate-limit counters, leaderboards (sorted sets), queues and pub/sub across many stateless app servers or Lambda functions.

The hard parts are consistency (stale data) and failure modes (stampedes, evictions, failover), which this lesson focuses on.`,

  how: `### Where the cache sits

The cache is a separate service in your VPC (private subnets, security group allowing port 6379 or 11211 from the app tier). Your application, not the database, decides what to cache: ElastiCache does not automatically sit in front of RDS.

### Engines and topology

A Valkey/Redis OSS **replication group** has one or more **shards**; each shard has a **primary** (reads and writes) and up to **5 replicas** (reads) replicated asynchronously. With **cluster mode disabled** there is one shard; with **cluster mode enabled** keys are spread over up to 500 shards by **hash slot**: \`slot = CRC16(key) mod 16384\`, and each shard owns a range of slots. Memcached spreads keys across nodes with client-side hashing and has no replicas.

### Memory management

Each item can carry a **TTL**. When memory is full the engine **evicts** keys according to \`maxmemory-policy\` (ElastiCache's default parameter group uses \`volatile-lru\`: evict least-recently-used keys that have a TTL). If nothing is evictable, writes fail with an OOM error.

### Serverless

ElastiCache Serverless runs a Valkey, Redis OSS or Memcached-compatible endpoint across multiple AZs, scales memory and compute automatically, and replicates data for availability, with no shards or nodes to choose.`,

  subtopics: [
    {
      title: "Choosing an engine and deployment option",
      body: `| Need | Choose |
|---|---|
| Data structures (hashes, sorted sets, streams), replication, failover, persistence snapshots, pub/sub | **Valkey** (or Redis OSS for existing deployments) |
| Simplest possible multithreaded string cache, losing data on node failure is acceptable | **Memcached** |
| Unknown or spiky load, minimal operations | **Serverless** |
| Steady, large workloads, need for specific node types, data tiering or reserved nodes | **Node-based** cluster |

Related services: **Amazon MemoryDB** is a durable, Multi-AZ transaction-logged Valkey/Redis-compatible *primary database*; **DynamoDB Accelerator (DAX)** is a write-through cache specific to the DynamoDB API. ElastiCache is a cache: design so that losing it degrades performance, not correctness.`,
    },
    {
      title: "Caching strategies: cache-aside and write-through",
      body: `**Cache-aside (lazy loading):** read from the cache; on a miss, read the database, then store the result with a TTL. Only requested data is cached and a cache failure falls back to the database, but the first read is slow and data can be stale until the TTL expires or the key is invalidated.

**Write-through:** every database write also writes the cache, so reads are fresh and rarely miss, but you cache data nobody reads and every write pays double. In practice teams combine them: cache-aside for reads, **delete (invalidate) the key on write** so the next read reloads it, plus a TTL as a safety net for missed invalidations.

**Write-behind** (write to cache, flush to the database asynchronously) is fast but risks data loss and is rarely appropriate with a cache that can evict.`,
    },
    {
      title: "TTLs, eviction and stampedes",
      body: `Pick TTLs per data type from how stale it may be: seconds for stock levels, minutes for product pages, hours for reference data. Add **jitter** (e.g. ±10%) so keys written together do not all expire together.

When a hot key expires, hundreds of concurrent requests can miss at once and all hit the database: a **cache stampede** (thundering herd). Mitigations: **request coalescing** (one in-flight load per key per process), a short-lived lock key (\`SET lock:k 1 NX PX 5000\`) so only one process reloads, or **early refresh** before expiry.

Monitor \`Evictions\`, \`CacheHitRate\`, \`DatabaseMemoryUsagePercentage\` and \`CurrConnections\` in CloudWatch. Steady evictions mean the working set does not fit: add memory or shards, or shorten TTLs.`,
      code: {
        language: "bash",
        code: `# valkey-cli / redis-cli
SET product:42 '{"name":"Desk","price":199}' EX 300   # 5-minute TTL
TTL product:42                                          # (integer) 297
SET lock:product:42 1 NX PX 5000                        # OK only for the first caller
CONFIG GET maxmemory-policy                             # on ElastiCache: use a parameter group instead`,
      },
    },
    {
      title: "Cluster mode, shards and hash slots",
      body: `With cluster mode enabled the keyspace is divided into **16,384 hash slots**. A cluster-aware client computes \`CRC16(key) mod 16384\`, keeps a slot-to-shard map, and sends each command directly to the owning shard; if slots moved, the shard replies \`MOVED\` and the client refreshes its map. You can add or remove shards **online** (resharding moves slots).

Multi-key operations (\`MGET\`, transactions, Lua scripts) only work when all keys live in the **same slot**. **Hash tags** force this: only the substring inside the first \`{...}\` is hashed, so \`{user:1001}:profile\` and \`{user:1001}:cart\` share a slot. Overusing one tag recreates a hot shard, so tag by entity, not globally.`,
    },
    {
      title: "High availability, security and ElastiCache Serverless",
      body: `Enable **Multi-AZ with automatic failover**: replicas are placed in other AZs, and if a primary fails ElastiCache promotes a replica and updates the **primary endpoint** DNS, typically within tens of seconds. Replication is asynchronous, so the last writes before a failure can be lost: another reason caches must hold re-creatable data. **Global Datastore** replicates to other Regions for low-latency reads and DR.

Security: deploy in private subnets, restrict the security group, enable **encryption in transit (TLS)** and **at rest**, and authenticate with **RBAC users** or **IAM authentication** (Valkey and Redis OSS 7+), never a cache open to the VPC without auth.

**ElastiCache Serverless** removes capacity planning: it is always Multi-AZ, encrypted and scales automatically. You pay per GB-hour of data stored (with a small minimum) and per **ECPU** consumed by requests; set maximum limits to cap cost.`,
    },
  ],

  syntax: {
    body: "Creating caches with the AWS CLI and using them from Node.js 24 with the `iovalkey` client (display only):",
    code: {
      language: "bash",
      code: `# Serverless Valkey cache
aws elasticache create-serverless-cache --serverless-cache-name catalog-cache \\
  --engine valkey \\
  --subnet-ids subnet-priv-a subnet-priv-b subnet-priv-c \\
  --security-group-ids sg-cache \\
  --cache-usage-limits 'DataStorage={Maximum=10,Unit=GB},ECPUPerSecond={Maximum=50000}'

# Node-based: cluster mode enabled, 3 shards x (1 primary + 1 replica), Multi-AZ, TLS, at-rest encryption
aws elasticache create-replication-group --replication-group-id sessions \\
  --replication-group-description "session store" \\
  --engine valkey --engine-version 8.0 --cache-node-type cache.r7g.large \\
  --num-node-groups 3 --replicas-per-node-group 1 \\
  --automatic-failover-enabled --multi-az-enabled \\
  --transit-encryption-enabled --at-rest-encryption-enabled \\
  --user-group-ids app-users \\
  --cache-subnet-group-name cache-private --security-group-ids sg-cache

# Node.js (non-runnable here: needs a network)
# import { Cluster } from "iovalkey";
# const cache = new Cluster([{ host: "clustercfg.sessions.abc123.euw1.cache.amazonaws.com", port: 6379 }],
#   { dnsLookup: (a, cb) => cb(null, a), redisOptions: { tls: {}, username: "app", password: process.env.CACHE_TOKEN } });
# await cache.set("session:abc", JSON.stringify(session), "EX", 1800);`,
    },
  },

  examples: [
    {
      id: "cache-aside",
      title: "Cache-aside with TTL and invalidation on write",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let now = 0;                                   // fake clock in seconds
const db = new Map([["product:42", { price: 199 }]]);
const cache = new Map();                       // key -> { value, expiresAt }
let dbReads = 0;

function getProduct(key, ttl = 60) {
  const hit = cache.get(key);
  if (hit && hit.expiresAt > now) return { source: "cache", ...hit.value };
  dbReads++;
  const value = db.get(key);                   // miss: load from the database
  cache.set(key, { value, expiresAt: now + ttl });
  return { source: "db", ...value };
}

function updatePrice(key, price) {
  db.set(key, { price });                      // 1. write the source of truth
  cache.delete(key);                           // 2. invalidate, do not update
}

console.log(getProduct("product:42"));
now = 30; console.log(getProduct("product:42"));
updatePrice("product:42", 149);
now = 31; console.log(getProduct("product:42"));
now = 100; console.log(getProduct("product:42"));
console.log("database reads:", dbReads);`,
      expectedOutput: `{ source: 'db', price: 199 }
{ source: 'cache', price: 199 }
{ source: 'db', price: 149 }
{ source: 'db', price: 149 }
database reads: 3`,
      explanation: "The first read misses and populates the cache; the second is a hit. Updating the database and **deleting** the key means the next read reloads fresh data. The TTL bounds staleness if an invalidation is ever missed (at t=100 the entry written at t=31 has expired). Deleting instead of setting the new value avoids races where two concurrent writers leave the older value in the cache.",
    },
    {
      id: "lru-eviction",
      title: "How volatile-lru eviction behaves when memory is full",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// maxmemory measured in "slots" for simplicity; Map keeps insertion order = recency order
function createCache(maxItems) {
  const data = new Map(); // key -> { value, hasTtl }
  const touch = (k, entry) => { data.delete(k); data.set(k, entry); };
  return {
    get(k) { const e = data.get(k); if (!e) return null; touch(k, e); return e.value; },
    set(k, value, hasTtl = true) {
      if (data.has(k)) data.delete(k);
      while (data.size >= maxItems) {
        // volatile-lru: evict the least recently used key that has a TTL
        const victim = [...data].find(([, e]) => e.hasTtl);
        if (!victim) return "OOM command not allowed when used memory > 'maxmemory'";
        data.delete(victim[0]);
      }
      data.set(k, { value, hasTtl });
      return "OK";
    },
    keys: () => [...data.keys()],
  };
}

const c = createCache(3);
c.set("config", "v1", false);   // no TTL: never evicted by volatile-lru
c.set("a", 1); c.set("b", 2);
c.get("a");                     // a becomes most recently used
console.log(c.set("d", 4), c.keys());
console.log(c.set("e", 5), c.keys());
c.set("f", 6, false);           // evicts d
c.set("g", 7, false);           // evicts e: now only TTL-less keys remain
console.log(c.set("h", 8), c.keys());`,
      expectedOutput: `OK [ 'config', 'a', 'd' ]
OK [ 'config', 'd', 'e' ]
OOM command not allowed when used memory > 'maxmemory' [ 'config', 'f', 'g' ]`,
      explanation: "`volatile-lru` only evicts keys with a TTL, in least-recently-used order. Keys without a TTL are never evicted, so if they fill memory, writes fail with an OOM error. For a pure cache, give every key a TTL or use `allkeys-lru`; Valkey and Redis actually approximate LRU by sampling a few keys rather than keeping an exact list.",
    },
    {
      id: "hash-slots",
      title: "Hash slots and hash tags in cluster mode",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function crc16(str) {               // CRC16-XMODEM, as used by Valkey/Redis Cluster
  let crc = 0;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}

function hashSlot(key) {
  const open = key.indexOf("{");
  if (open !== -1) {
    const close = key.indexOf("}", open + 1);
    if (close > open + 1) key = key.slice(open + 1, close); // hash only the tag
  }
  return crc16(key) % 16384;
}

// 3 shards, each owning a contiguous slot range
const shardFor = (slot) => (slot <= 5460 ? "shard-1" : slot <= 10922 ? "shard-2" : "shard-3");

for (const key of ["user:1001", "user:1002", "{user:1001}:profile", "{user:1001}:cart"]) {
  const slot = hashSlot(key);
  console.log(key.padEnd(20), slot, shardFor(slot));
}`,
      expectedOutput: `user:1001            5712 shard-2
user:1002            9779 shard-2
{user:1001}:profile  5712 shard-2
{user:1001}:cart     5712 shard-2`,
      explanation: "Without tags, `{user:1001}:profile` would hash on the full key to a different slot (13123) than `{user:1001}:cart` (1883), and `MGET` across them would fail with `CROSSSLOT`. With the tag, both hash on `user:1001` and land on the same slot, so multi-key commands and transactions work.",
    },
    {
      id: "stampede",
      title: "Real-world: preventing a cache stampede with request coalescing",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let dbCalls = 0;
async function loadFromDb(key) { dbCalls++; await sleep(50); return "value-of-" + key; }

function makeReader({ coalesce }) {
  const cache = new Map();
  const inFlight = new Map();
  return async function get(key) {
    if (cache.has(key)) return cache.get(key);
    if (coalesce && inFlight.has(key)) return inFlight.get(key); // join the pending load
    const p = loadFromDb(key).then((v) => { cache.set(key, v); inFlight.delete(key); return v; });
    if (coalesce) inFlight.set(key, p);
    return p;
  };
}

for (const coalesce of [false, true]) {
  dbCalls = 0;
  const get = makeReader({ coalesce });
  // The hot key just expired and 100 requests arrive at once
  const results = await Promise.all(Array.from({ length: 100 }, () => get("homepage")));
  console.log(coalesce ? "coalesced:" : "naive:    ", dbCalls, "database calls,", results.length, "responses");
}`,
      expectedOutput: `naive:     100 database calls, 100 responses
coalesced: 1 database calls, 100 responses`,
      explanation: "On a miss every concurrent request goes to the database until the first load finishes, multiplying load by the concurrency exactly when the cache is cold. Coalescing shares one in-flight promise per key per process; across many servers, add a short lock key (`SET lock:k 1 NX PX 5000`) or refresh hot keys before they expire, and jitter TTLs so keys do not expire together.",
    },
  ],

  visualization: {
    id: "redis-cache-aside",
    caption: "Step through a read: the app checks the cache first, a miss falls through to the database, and the result is written back with a TTL. Then trigger a write and watch the key being invalidated so the next read reloads fresh data.",
  },

  internals: `### Single-threaded command execution

Valkey and Redis execute commands on a **single main thread** against in-memory data structures, which is why individual commands are atomic and why a slow command (\`KEYS *\`, a huge \`SMEMBERS\`, a long Lua script) blocks every other client. Modern versions offload network I/O to extra threads (Valkey 8 adds enhanced I/O threading that substantially raises throughput per node), and ElastiCache's **enhanced I/O** uses spare vCPUs for networking and TLS. Memcached is multithreaded throughout, which helps it use large nodes for simple GET/SET traffic.

### Memory accounting

Node memory is not all usable: ElastiCache reserves a share (\`reserved-memory-percent\`, 25% by default) for replication buffers, snapshots (fork + copy-on-write) and overhead. \`maxmemory\` is the remainder. Eviction uses **approximated LRU/LFU** by sampling a few keys (\`maxmemory-samples\`) instead of maintaining a global list. Expired keys are removed lazily on access and by a background sampler, so memory is reclaimed gradually.

### Replication and failover

Replicas receive an asynchronous stream of write commands after an initial full sync (an RDB snapshot). ElastiCache monitors primaries; on failure with Multi-AZ enabled it promotes the replica with the least replication lag and repoints the primary endpoint. In cluster mode the cluster bus (gossip between nodes) also marks failed primaries and clients learn the new topology via \`MOVED\` redirects and \`CLUSTER SHARDS\`.

### Data tiering

On \`r6gd\` nodes, ElastiCache can tier less frequently used values to local NVMe SSD while keeping all keys in memory, lowering cost per GB for large datasets where a small portion is hot.`,

  mistakes: [
    {
      title: "Caching without a TTL and updating the cache on write",
      explanation: "Setting the new value on every write races with concurrent readers and writers and can leave stale data cached forever. Invalidate on write and always set a TTL as a safety net.",
      wrong: { language: "javascript", code: `await db.updatePrice(id, price);\nawait cache.set("product:" + id, JSON.stringify(await db.getProduct(id))); // no TTL, racy` },
      right: { language: "javascript", code: `await db.updatePrice(id, price);\nawait cache.del("product:" + id); // next read reloads; reads use SET ... EX 300` },
    },
    {
      title: "Treating the cache as the source of truth",
      explanation: "Caches evict under memory pressure and replication is asynchronous, so a failover can lose recent writes. Anything that must not be lost (orders, balances) belongs in a database; use MemoryDB if you need a durable Valkey-compatible primary store.",
    },
    {
      title: "Running KEYS * or huge commands in production",
      explanation: "`KEYS` scans the whole keyspace on the single command thread and blocks all clients for seconds on large datasets. Use `SCAN` with a cursor, and keep values and collections bounded in size.",
      wrong: { language: "bash", code: `KEYS session:*` },
      right: { language: "bash", code: `SCAN 0 MATCH session:* COUNT 1000` },
    },
    {
      title: "Using multi-key commands across slots in cluster mode",
      explanation: "`MGET user:1:profile user:1:cart` fails with CROSSSLOT when the keys hash to different slots. Use hash tags (`{user:1}:profile`, `{user:1}:cart`) for keys that are used together.",
    },
  ],

  bestPractices: [
    "Default to Valkey for new caches; choose Serverless for unpredictable load and node-based clusters with reserved nodes for large steady workloads.",
    "Use cache-aside with invalidate-on-write, a TTL on every key and TTL jitter; protect hot keys from stampedes with coalescing or locks.",
    "Enable Multi-AZ with automatic failover and at least one replica per shard in production.",
    "Enable TLS and at-rest encryption, use RBAC or IAM authentication, and restrict the security group to the app tier.",
    "Design keys with namespaces and versions (`v2:product:42`) and use hash tags only for keys that must share a slot.",
    "Alarm on evictions, memory usage, CPU (engine CPU), replication lag and hit rate in CloudWatch.",
    "Make the application tolerate cache outages: time out quickly and fall back to the database with load shedding.",
  ],

  interview: [
    {
      question: "Explain cache-aside versus write-through. Which would you use for a product catalogue?",
      answer: "Cache-aside loads data into the cache on a read miss; write-through writes the cache whenever the database is written. Cache-aside only caches data that is read and tolerates cache failure, but has miss latency and possible staleness. Write-through keeps the cache fresh but caches unread data and slows writes. For a read-heavy catalogue I would use cache-aside with a TTL of a few minutes and invalidate the key when a product is updated.",
      level: "intermediate",
    },
    {
      question: "What is a cache stampede and how do you prevent it?",
      answer: "When a popular key expires, many concurrent requests miss simultaneously and all query the database, which can overload it. Prevent it with request coalescing (one in-flight load per key), a distributed lock (`SET lock NX PX`) so one worker recomputes while others serve stale data or wait, early probabilistic refresh before expiry, and TTL jitter so many keys do not expire together.",
      level: "advanced",
    },
    {
      question: "When would you choose Memcached over Valkey?",
      answer: "Only for a simple, ephemeral string cache where multithreaded performance on large nodes matters and losing data on node failure is acceptable. Valkey offers rich data structures, replication with automatic failover, snapshots, pub/sub, Lua and cluster mode, so it is the default choice for most workloads.",
      level: "beginner",
    },
    {
      question: "How does a client know which shard holds a key in cluster mode?",
      answer: "The keyspace is split into 16,384 hash slots; the client computes CRC16(key) mod 16384 (using only the hash tag inside {} if present) and looks up the slot in its cached slot map, fetched with CLUSTER SHARDS/SLOTS. If the slot has moved, the node responds with a MOVED redirect and the client refreshes its map.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "lru-cache",
      title: "Build an LRU cache",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createLruCache(capacity)` returning an object with `get(key)` (returns the value or `null`, and marks the key as most recently used) and `set(key, value)` (inserts or updates, marking it most recently used; when the cache would exceed `capacity`, evict the least recently used key). Also expose `keys()` returning keys from least to most recently used.",
      requirements: ["O(1)-style operations using a Map", "get refreshes recency", "set evicts the least recently used key when full", "keys() returns LRU to MRU order"],
      input: `const c = createLruCache(2); c.set("a", 1); c.set("b", 2); c.get("a"); c.set("c", 3); c.keys()`,
      expectedOutput: `[ 'a', 'c' ]`,
      starter: `function createLruCache(capacity) {
  const data = new Map();
  return {
    get(key) { return data.has(key) ? data.get(key) : null; },
    set(key, value) {
      data.set(key, value);
      if (data.size > capacity) data.delete([...data.keys()].pop());
    },
    keys() { return [...data.keys()]; },
  };
}
`,
      hints: [
        "A Map iterates in insertion order; deleting and re-inserting a key moves it to the end (most recent).",
        "The least recently used key is `data.keys().next().value`.",
      ],
      tests: [
        { description: "get refreshes recency", call: `(() => { const c = createLruCache(2); c.set("a", 1); c.set("b", 2); c.get("a"); c.set("c", 3); return c.keys(); })()`, expected: ["a", "c"] },
        { description: "miss returns null", call: `(() => { const c = createLruCache(1); c.set("a", 1); c.set("b", 2); return [c.get("a"), c.get("b")]; })()`, expected: [null, 2] },
        { description: "update does not evict", call: `(() => { const c = createLruCache(2); c.set("a", 1); c.set("b", 2); c.set("a", 9); return [c.keys(), c.get("a")]; })()`, expected: [["b", "a"], 9] },
        { description: "longer sequence", call: `(() => { const c = createLruCache(3); ["a","b","c"].forEach((k, i) => c.set(k, i)); c.get("a"); c.get("b"); c.set("d", 3); c.set("e", 4); return c.keys(); })()`, expected: ["b", "d", "e"], hidden: true },
      ],
      solution: `function createLruCache(capacity) {
  const data = new Map();
  return {
    get(key) {
      if (!data.has(key)) return null;
      const value = data.get(key);
      data.delete(key);
      data.set(key, value);
      return value;
    },
    set(key, value) {
      if (data.has(key)) data.delete(key);
      data.set(key, value);
      if (data.size > capacity) data.delete(data.keys().next().value);
    },
    keys() { return [...data.keys()]; },
  };
}`,
      explanation: "Re-inserting on access keeps the Map ordered from least to most recently used, so eviction removes the first key. Valkey approximates this by sampling instead of keeping a perfect order, trading accuracy for memory and speed.",
    },
    {
      kind: "code",
      id: "hash-slot-tags",
      title: "Support hash tags in slot calculation",
      difficulty: "hard",
      language: "javascript",
      prompt: "The starter provides `crc16(str)`. Write `hashSlot(key)` returning `crc16(k) % 16384`, where `k` is the substring between the first `{` and the first `}` after it **if that substring is non-empty**; otherwise `k` is the whole key. Example: `hashSlot(\"{user:1001}:cart\")` equals `hashSlot(\"user:1001\")` = 5712, while `{}foo` hashes the whole key.",
      requirements: ["Use only the first `{`", "Use the first `}` after that `{`", "Empty tags hash the whole key", "Keys without tags hash the whole key"],
      input: `hashSlot("{user:1001}:cart")`,
      expectedOutput: "5712",
      starter: `function crc16(str) {
  let crc = 0;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}

function hashSlot(key) {
  return crc16(key) % 16384;
}
`,
      hints: [
        "Find `open = key.indexOf(\"{\")`, then `close = key.indexOf(\"}\", open + 1)`.",
        "Only use the tag when `open !== -1` and `close > open + 1` (non-empty).",
      ],
      tests: [
        { description: "tagged key", call: `hashSlot("{user:1001}:cart")`, expected: 5712 },
        { description: "plain key", call: `hashSlot("foo")`, expected: 12182 },
        { description: "same tag same slot", call: `hashSlot("{user:1002}:profile") === hashSlot("user:1002")`, expected: true },
        { description: "empty tag hashes whole key", call: `hashSlot("{}foo")`, expected: 9500, hidden: true },
        { description: "first } after first { wins", call: `hashSlot("a{}{b}")`, expected: 15033, hidden: true },
      ],
      solution: `function crc16(str) {
  let crc = 0;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}

function hashSlot(key) {
  const open = key.indexOf("{");
  if (open !== -1) {
    const close = key.indexOf("}", open + 1);
    if (close > open + 1) return crc16(key.slice(open + 1, close)) % 16384;
  }
  return crc16(key) % 16384;
}`,
      explanation: "These are exactly the cluster specification's rules: only the first `{`, the first `}` after it, and only a non-empty tag. Clients implement this so they can route each command to the right shard without an extra hop.",
    },
    {
      kind: "self-check",
      id: "session-cache-design",
      title: "Design a production session and catalogue cache",
      difficulty: "medium",
      language: "bash",
      prompt: "An e-commerce API (ECS tasks in three AZs) needs (a) a session store for 2 million active sessions of ~2 KB each with 30-minute sliding expiry and (b) a product cache in front of Aurora. Write the AWS CLI command(s) to create the cache(s) and describe key naming, TTLs, eviction policy, failover and security.",
      requirements: ["Engine and deployment choice justified", "Memory sizing estimate", "Multi-AZ and automatic failover", "TLS, at-rest encryption, authentication", "Key design, TTLs and eviction policy"],
      hints: ["2M × 2 KB ≈ 4 GB of data before overhead; leave room for reserved memory.", "Sessions must not be evicted while products may be: consider separate caches or policies."],
      checklist: [
        "Valkey chosen (data structures, replication) with Serverless or node-based justified",
        "Sizing accounts for data size plus overhead and the 25% reserved memory",
        "Multi-AZ and automatic failover enabled with replicas in other AZs",
        "Encryption in transit and at rest enabled, RBAC/IAM auth configured, security group limited to the ECS tasks",
        "Session keys use `EX 1800` refreshed on each request; product keys have TTL with jitter and invalidate on update",
        "Eviction policy chosen deliberately (e.g. sessions in a separate cache sized to avoid eviction; products allkeys-lru or volatile-lru)",
      ],
      solution: `# Sessions: must not be evicted -> dedicated cache sized with headroom (≈4 GB data + overhead)
aws elasticache create-replication-group --replication-group-id sessions \\
  --replication-group-description "user sessions" \\
  --engine valkey --engine-version 8.0 --cache-node-type cache.r7g.large \\
  --num-node-groups 1 --replicas-per-node-group 2 \\
  --automatic-failover-enabled --multi-az-enabled \\
  --transit-encryption-enabled --at-rest-encryption-enabled \\
  --user-group-ids api-users --cache-subnet-group-name cache-private \\
  --security-group-ids sg-cache-from-ecs

# Products: spiky read load, fine to evict -> serverless with a cost cap
aws elasticache create-serverless-cache --serverless-cache-name products \\
  --engine valkey --subnet-ids subnet-a subnet-b subnet-c \\
  --security-group-ids sg-cache-from-ecs \\
  --cache-usage-limits 'DataStorage={Maximum=20,Unit=GB},ECPUPerSecond={Maximum=100000}'

# Keys and TTLs
#   session:<sessionId>  -> SET ... EX 1800 on login; EXPIRE 1800 on each request (sliding)
#   v1:product:<id>      -> cache-aside, EX 300 ± 30 s jitter, DEL on product update
# Eviction: sessions cache uses volatile-lru but is sized so evictions stay at 0 (alarm on Evictions > 0);
#   products cache evicts LRU freely.
# Failover: replicas in 2 other AZs; clients use the primary endpoint with TLS and retry on reconnect.`,
      explanation: "Separating data with different durability needs avoids sessions being evicted to make room for product pages. r7g.large has about 13 GiB, leaving room for 4 GB of sessions after reserved memory and fragmentation; two replicas across AZs give failover. Serverless fits the bursty catalogue with a usage cap to bound cost.",
    },
  ],

  quiz: [
    {
      id: "q-default-policy",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "With ElastiCache's default `maxmemory-policy` of `volatile-lru`, memory is full and every key was written **without** a TTL. What happens on the next write?",
      options: ["The least recently used key is evicted", "The write fails with an OOM error", "The node adds memory automatically", "The oldest key is evicted"],
      answer: 1,
      optionNotes: ["That is allkeys-lru; volatile-lru only evicts keys that have a TTL.", null, "Node-based clusters do not grow; serverless caches scale but this is about the policy.", null],
      explanation: "volatile-* policies only consider keys with an expiry. With none available, writes fail with \"OOM command not allowed\".",
    },
    {
      id: "q-hash-slots",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "How many hash slots does a Valkey/Redis OSS cluster divide the keyspace into?",
      accepted: ["16384", "16,384"],
      explanation: "slot = CRC16(key) mod 16384; each shard owns a range of slots.",
    },
    {
      id: "q-source-of-truth",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "With Multi-AZ automatic failover enabled, ElastiCache guarantees that no acknowledged writes are lost during a primary failure.",
      answer: false,
      explanation: "Replication is asynchronous, so writes acknowledged by the primary but not yet replicated can be lost. Use MemoryDB or a database for durable data.",
    },
    {
      id: "q-invalidate",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A service updates prices in Aurora and then calls `cache.set(key, newPrice)` with no TTL. Occasionally users see an old price for days. What is the most likely cause?",
      options: ["Aurora replica lag", "A race: a concurrent reader that loaded the old price wrote it to the cache after the update, and with no TTL it never expires", "The cache evicted the key", "TLS is not enabled"],
      answer: 1,
      explanation: "Reader A loads the old row, writer updates DB and sets the cache, reader A then sets the stale value. Invalidate (DEL) on write and always set a TTL so any stale entry self-heals.",
    },
    {
      id: "q-engine-choice",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which requirements rule out Memcached and point to Valkey? (Select all that apply)",
      options: ["Leaderboard with sorted sets", "Automatic failover to a replica", "Simple GET/SET of HTML fragments", "Pub/sub notifications between services"],
      answers: [0, 1, 3],
      explanation: "Memcached supports only simple key-value operations without replication or pub/sub. Simple GET/SET works on either engine.",
    },
  ],

  recap: [
    "ElastiCache provides managed Valkey, Redis OSS and Memcached; Valkey is the default choice, Serverless removes capacity planning.",
    "Cache-aside with invalidate-on-write and a TTL is the standard pattern; write-through trades write cost for freshness.",
    "Eviction follows maxmemory-policy (default volatile-lru); keys without TTL cannot be evicted under volatile policies.",
    "Cluster mode shards 16,384 hash slots across shards; hash tags keep related keys in one slot.",
    "Multi-AZ with automatic failover promotes a replica, but asynchronous replication means the cache is never the source of truth.",
  ],

  flashcards: [
    { id: "fc-cache-aside", kind: "definition", front: "Cache-aside (lazy loading)", back: "Read cache; on miss read the database and populate the cache with a TTL. On write, update the DB and delete the cache key." },
    { id: "fc-hash-tag", kind: "syntax", front: "What do hash tags do in cluster mode?", back: "Only the text inside the first non-empty {...} is hashed, so `{user:1}:a` and `{user:1}:b` share a slot and can be used in multi-key commands." },
    { id: "fc-stampede", kind: "concept", front: "Cache stampede", back: "Many concurrent misses on an expired hot key overload the database. Fix with request coalescing, locks, early refresh and TTL jitter." },
    { id: "fc-volatile-lru", kind: "mistake", front: "Why might writes fail with OOM on ElastiCache?", back: "Memory is full and the policy (default volatile-lru) can only evict keys with TTLs; keys without TTLs fill memory." },
    { id: "fc-memorydb", kind: "interview", front: "ElastiCache vs MemoryDB", back: "ElastiCache is a cache with async replication (possible data loss on failover). MemoryDB is a durable, transaction-logged Valkey/Redis-compatible primary database." },
  ],

  references: [
    { label: "Amazon ElastiCache User Guide", url: "https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/WhatIs.html" },
    { label: "Caching strategies", url: "https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html" },
    { label: "Comparing Valkey, Memcached and Redis OSS", url: "https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/SelectEngine.html" },
    { label: "Minimizing downtime with Multi-AZ", url: "https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/AutoFailover.html" },
    { label: "Valkey cluster specification", url: "https://valkey.io/topics/cluster-spec/" },
  ],
};

export default elasticache;
