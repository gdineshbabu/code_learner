import type { Lesson } from "@/types/content";

const memoryOptimisation: Lesson = {
  slug: "memory-optimisation",
  title: "Memory Optimisation: Accounting, Compact Encodings, Bucketing and Big Keys",
  level: "advanced",
  minutes: 40,
  summary: "Read Redis memory metrics correctly, exploit compact encodings (listpack, intset), bucket millions of tiny objects into small hashes, find and safely delete big keys, and tame fragmentation.",
  objectives: [
    "Interpret INFO memory fields: used_memory, used_memory_rss, peak and mem_fragmentation_ratio",
    "Measure individual keys with MEMORY USAGE and find big keys with redis-cli --bigkeys / --memkeys",
    "Explain listpack and intset encodings and the thresholds that convert them to full structures",
    "Apply the bucketed-hash pattern to cut per-key overhead for millions of small values",
    "Delete big keys without blocking (UNLINK, lazyfree) and manage fragmentation with active defrag",
  ],
  keyConcepts: ["used_memory", "used_memory_rss", "mem_fragmentation_ratio", "MEMORY USAGE", "Per-key overhead", "listpack", "intset", "hash-max-listpack-entries", "OBJECT ENCODING", "Bucketed hashes", "Big keys", "UNLINK / lazyfree", "Active defragmentation", "jemalloc"],

  what: `Redis keeps the whole dataset in RAM, so **memory is the capacity limit**: it decides how many keys fit, how much the instance costs, when eviction starts (Module 3) and whether a \`fork()\` for persistence (Module 5) can succeed.

Memory optimisation is the practice of **measuring** where bytes go (dataset vs overhead vs fragmentation vs buffers) and **reducing** them with the right data shapes: compact encodings for small collections, fewer and smaller keys, shorter values, compression and TTLs. It also covers **big keys**: single keys holding millions of elements or hundreds of megabytes, which are both a memory problem and a latency problem.`,

  why: `RAM is the most expensive resource in a Redis deployment. Typical gains from the techniques in this lesson are large, not marginal:

- Storing 100 million tiny values as **separate string keys** can cost several times more than the data itself, because each key carries tens of bytes of bookkeeping. Packing them into small hashes has cut real datasets by 70-80%.
- A **big key** (a set with 10 million members) makes \`DEL\`, migration in Cluster, replication of that key and \`SMEMBERS\` block the event loop for seconds.
- A high **fragmentation ratio** can mean the OS sees 2x the memory Redis thinks it uses, triggering the OOM killer while \`used_memory\` looks healthy.

Understanding the numbers also prevents bad decisions such as upgrading instance size when the real fix was a TTL that was never set.`,

  how: `Every key in the main dictionary costs a hash-table entry, a key string (SDS) and a value object (\`robj\`), plus allocator rounding: roughly **50-70 bytes of overhead per key** before the value itself. Collections then add their own per-element overhead depending on **encoding**:

| Type | Compact encoding (small) | Full encoding (large) |
|---|---|---|
| Hash | listpack | hashtable |
| Sorted set | listpack | skiplist + hashtable |
| Set | intset (all integers) or listpack | hashtable |
| List | listpack (single node) | quicklist of listpacks |
| String | int / embstr (≤ 44 bytes) | raw |

A **listpack** is one contiguous byte array of entries with variable-length headers: no pointers, excellent cache locality, but O(N) lookup. Redis uses it while the collection is below thresholds such as \`hash-max-listpack-entries\` (default 128) and \`hash-max-listpack-value\` (default 64 bytes), where O(N) on a tiny N is fast. Exceeding either threshold converts the value **once and permanently** to the full encoding.

So the main levers are: **fewer keys** (group small values into small hashes), **stay under the compact thresholds**, **smaller values** (compact serialisation, compression for large blobs), and **expire what you do not need**.`,

  subtopics: [
    {
      title: "Reading INFO memory",
      body: `| Field | Meaning |
|---|---|
| \`used_memory\` | Bytes allocated by Redis through its allocator (dataset + overhead + buffers) |
| \`used_memory_dataset\` / \`used_memory_overhead\` | Split between your data and internal structures (dict tables, client buffers, replication backlog, AOF buffer) |
| \`used_memory_rss\` | Bytes the OS has mapped for the process (what the OOM killer sees) |
| \`used_memory_peak\` | Highest \`used_memory\` seen; memory freed after a peak is often not returned to the OS |
| \`mem_fragmentation_ratio\` | \`used_memory_rss / used_memory\` |
| \`maxmemory\` | Configured limit (\`0\` = none) |

Interpreting the ratio: around **1.0-1.5** is normal. Well above 1.5 means fragmentation (many freed small allocations, often after deleting or shrinking lots of keys) or a recent peak. **Below 1.0** means part of Redis is swapped to disk, which destroys latency: fix it immediately.

\`MEMORY STATS\` gives a finer breakdown, and \`MEMORY DOCTOR\` prints human-readable advice.`,
      code: {
        language: "bash",
        code: `redis-cli INFO memory | grep -E "used_memory:|used_memory_rss:|used_memory_peak:|mem_fragmentation_ratio|maxmemory:"
# used_memory:2147483648
# used_memory_rss:2791728742
# used_memory_peak:3006477107
# mem_fragmentation_ratio:1.30
# maxmemory:4294967296

redis-cli MEMORY USAGE user:42            # bytes for one key, including overhead
redis-cli MEMORY USAGE big:set SAMPLES 0  # 0 = inspect every element (slow on big keys)`,
      },
    },
    {
      title: "Compact encodings and their thresholds",
      body: `Default thresholds (Redis 7.x/8.x):

| Setting | Default | Applies to |
|---|---|---|
| \`hash-max-listpack-entries\` / \`-value\` | 128 / 64 | hashes |
| \`zset-max-listpack-entries\` / \`-value\` | 128 / 64 | sorted sets |
| \`set-max-intset-entries\` | 512 | sets of integers |
| \`set-max-listpack-entries\` / \`-value\` | 128 / 64 | small non-integer sets (Redis 7.2+) |
| \`list-max-listpack-size\` | -2 (8 KB per node) | list nodes |

Before Redis 7 these were called \`*-ziplist-*\`; the old names still work as aliases. Check what a key uses with \`OBJECT ENCODING key\`.

Raising thresholds (say to 512 entries) saves more memory but makes each access O(N) over a bigger listpack. Changes only affect values created or converted afterwards; existing full encodings never shrink back. Measure with \`MEMORY USAGE\` and \`SLOWLOG\` before and after.`,
      code: {
        language: "bash",
        code: `HSET small f1 v1 f2 v2
OBJECT ENCODING small          # "listpack"
HSET small long-field "<a 100-byte value>"
OBJECT ENCODING small          # "hashtable" (value > 64 bytes)

SADD ids 1 2 3
OBJECT ENCODING ids            # "intset"
SADD ids hello
OBJECT ENCODING ids            # "listpack" (7.2+) or "hashtable"`,
      },
    },
    {
      title: "Bucketed hashes for millions of tiny objects",
      body: `If you store \`user:123456:last_seen → 1733650000\` for 50 million users, each key pays the full per-key overhead for a 10-byte value. Instead, split the id into a **bucket** and a **field**:

- key \`last_seen:1234\` (id / 100, integer division), field \`56\` (id % 100), value \`1733650000\`.

Each hash holds at most 100 entries, stays a listpack, and the per-key overhead is paid once per 100 values. This is the pattern Instagram described for 300 million photo-to-user mappings (from about 21 GB to about 5 GB).

Trade-offs: you lose **per-value TTL** (hash field expiry with \`HEXPIRE\` exists since Redis 7.4; small hashes with field TTLs use a slightly larger \`listpackex\` encoding, so measure), \`SCAN\` over keys sees buckets, and the bucket size must keep every hash under the listpack thresholds. Use it for dense numeric id spaces with small values; do not use it for large objects.`,
    },
    {
      title: "Smaller keys and values",
      body: `- **Key names** are stored in full for every key. \`app:v3:user:42\` is fine; a 120-character key repeated 100 million times is 12 GB. Keep prefixes short but readable.
- **Values**: store only the fields you read. Prefer a hash with a few fields, or a compact serialisation (MessagePack, protobuf) for large objects. Integers in strings and hashes are stored efficiently when they fit in 64 bits.
- **Compression**: for values over a few KB (HTML fragments, large JSON), compress in the client (gzip, zstd, lz4). It costs CPU on the app side and makes values opaque to Redis commands, so do not compress values you need to \`HGET\` or \`INCR\`.
- **TTLs everywhere** for cache data: an expired-and-forgotten key is the most common memory leak. Audit with \`INFO keyspace\` (\`keys=... expires=...\`): if \`expires\` is far below \`keys\` on a cache instance, something writes without TTLs.`,
    },
    {
      title: "Big keys: finding them and deleting them safely",
      body: `A **big key** is a single key with a large value (multi-MB string) or many elements (100k+ members). Problems: O(N) commands on it block the server; it cannot be split across Cluster nodes, so one shard gets hot and full; migrating or replicating it causes latency spikes; deleting it with \`DEL\` frees millions of allocations synchronously.

**Finding:** \`redis-cli --bigkeys\` (largest key per type by element count) and \`redis-cli --memkeys\` (largest by \`MEMORY USAGE\`) scan the keyspace with \`SCAN\`, so they are safe-ish on production, though they add load. Offline, analyse an RDB file with tools such as \`rdb-cli\`/\`redis-rdb-tools\`.

**Deleting:** use \`UNLINK\` (Redis 4+): it removes the key from the keyspace immediately and frees the memory in a background thread. Enable \`lazyfree-lazy-eviction\`, \`lazyfree-lazy-expire\`, \`lazyfree-lazy-server-del\` and \`lazyfree-lazy-user-del\` so eviction, expiry, implicit deletes and \`DEL\` all free asynchronously (check your version's defaults). For collections you want to drain gradually, iterate with \`HSCAN\`/\`SSCAN\`/\`ZSCAN\` and remove in batches.

**Preventing:** cap collections by design (shard a giant set into \`followers:{user}:0..15\`, trim lists and streams with \`LTRIM\`/\`XTRIM MAXLEN ~\`, expire time-bucketed keys).`,
    },
    {
      title: "Fragmentation and active defrag",
      body: `Redis uses **jemalloc**, which groups allocations into size classes inside pages. When many keys are deleted or values shrink, pages become partly empty but cannot be returned to the OS while a single allocation remains in them. RSS stays high while \`used_memory\` drops: \`mem_fragmentation_ratio\` rises.

**Active defragmentation** (\`activedefrag yes\`) makes Redis move values into fresh allocations incrementally inside the event loop, controlled by \`active-defrag-ignore-bytes\`, \`active-defrag-threshold-lower\`/\`-upper\` and CPU limits \`active-defrag-cycle-min\`/\`-max\`. It costs some CPU, so enable it when fragmentation is persistently high. Alternatives: restart a replica and fail over to it, which rebuilds memory compactly. \`MEMORY PURGE\` asks jemalloc to release dirty pages.`,
    },
  ],

  syntax: {
    body: "Memory inspection and tuning commands (display-only):",
    code: {
      language: "bash",
      code: `INFO memory                      # totals, RSS, fragmentation, peak
INFO keyspace                    # db0:keys=1200000,expires=1180000,avg_ttl=...
MEMORY USAGE key [SAMPLES n]     # bytes used by one key
MEMORY STATS                     # detailed breakdown
MEMORY DOCTOR                    # advice in plain English
OBJECT ENCODING key              # listpack | hashtable | intset | skiplist | quicklist | embstr | int | raw

CONFIG SET hash-max-listpack-entries 256
CONFIG SET activedefrag yes
CONFIG SET lazyfree-lazy-user-del yes

UNLINK big:key                   # non-blocking delete

redis-cli --bigkeys              # biggest key per type (by elements)
redis-cli --memkeys              # biggest keys by memory`,
    },
  },

  examples: [
    {
      id: "bucket-mapping",
      title: "Mapping ids to bucket keys and fields",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const BUCKET = 100;
const location = (id) => ({ key: "last_seen:" + Math.floor(id / BUCKET), field: String(id % BUCKET) });

for (const id of [7, 1234556, 1234599, 1234600]) {
  const { key, field } = location(id);
  console.log(id, "->", "HSET", key, field, "<ts>");
}`,
      expectedOutput: `7 -> HSET last_seen:0 7 <ts>
1234556 -> HSET last_seen:12345 56 <ts>
1234599 -> HSET last_seen:12345 99 <ts>
1234600 -> HSET last_seen:12346 0 <ts>`,
      explanation: "Consecutive ids share a bucket key, so at most 100 fields land in each hash, well under the default `hash-max-listpack-entries` of 128. Reads become `HGET last_seen:12345 56`. Choosing the bucket size is a trade-off: larger buckets amortise more key overhead but must stay under the listpack thresholds.",
    },
    {
      id: "bucket-savings",
      title: "Estimating the saving from bucketing",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Rough model (bytes). Real numbers: measure with MEMORY USAGE.
const PER_KEY_OVERHEAD = 60;      // dict entry + robj + key SDS header + allocator rounding
const KEY_NAME = 18;              // "last_seen:1234567"
const VALUE = 16;                 // small string value incl. header
const LISTPACK_ENTRY = 14;        // field + value with listpack headers

function separateKeys(n) { return n * (PER_KEY_OVERHEAD + KEY_NAME + VALUE); }
function bucketed(n, bucketSize) {
  const buckets = Math.ceil(n / bucketSize);
  return buckets * (PER_KEY_OVERHEAD + KEY_NAME) + n * LISTPACK_ENTRY;
}

const n = 50_000_000;
const gb = (b) => (b / 1024 ** 3).toFixed(2) + " GB";
console.log("separate keys:", gb(separateKeys(n)));
console.log("buckets of 100:", gb(bucketed(n, 100)));
console.log("saving:", Math.round((1 - bucketed(n, 100) / separateKeys(n)) * 100) + "%");`,
      expectedOutput: `separate keys: 4.38 GB
buckets of 100: 0.69 GB
saving: 84%`,
      explanation: "The model is deliberately simple, but it shows why the pattern works: the per-key overhead dominates when values are tiny, and bucketing pays it once per 100 values. In practice, confirm with `MEMORY USAGE` on a sample of real keys and buckets, because exact overheads vary with value sizes and Redis version.",
    },
    {
      id: "find-big-keys",
      title: "Finding big keys from a sample (what --memkeys reports)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A sample of keys with their type, element count and MEMORY USAGE in bytes.
const sample = [
  { key: "session:a1", type: "hash", elements: 6, bytes: 312 },
  { key: "followers:42", type: "set", elements: 2_400_000, bytes: 118_000_000 },
  { key: "feed:global", type: "list", elements: 950_000, bytes: 61_000_000 },
  { key: "page:/home", type: "string", elements: 1, bytes: 4_200_000 },
  { key: "rate:ip:1.2.3.4", type: "string", elements: 1, bytes: 72 },
];

function bigKeys(keys, { maxBytes, maxElements }) {
  return keys
    .filter((k) => k.bytes > maxBytes || k.elements > maxElements)
    .sort((a, b) => b.bytes - a.bytes)
    .map((k) => k.key + " (" + k.type + ", " + (k.bytes / 1e6).toFixed(1) + " MB)");
}

console.log(bigKeys(sample, { maxBytes: 1_000_000, maxElements: 100_000 }));`,
      expectedOutput: `[ 'followers:42 (set, 118.0 MB)', 'feed:global (list, 61.0 MB)', 'page:/home (string, 4.2 MB)' ]`,
      explanation: "Big-key audits flag keys above a size or element threshold. Each finding has a different fix: shard `followers:42` into several smaller sets, cap `feed:global` with `LTRIM`, and compress or shrink the 4 MB cached page. Delete any of them with `UNLINK`, never `DEL`, to avoid blocking the event loop while millions of allocations are freed.",
    },
    {
      id: "bucket-client",
      title: "Real-world: a bucketed store in node-redis",
      level: "real-world",
      language: "typescript",
      code: `const BUCKET = 100; // keep <= hash-max-listpack-entries (128)

const loc = (userId: number) => ({
  key: \`ls:\${Math.floor(userId / BUCKET)}\`,
  field: String(userId % BUCKET),
});

export async function setLastSeen(userId: number, ts: number) {
  const { key, field } = loc(userId);
  await redis.hSet(key, field, ts);
}

export async function getLastSeen(userId: number): Promise<number | null> {
  const { key, field } = loc(userId);
  const v = await redis.hGet(key, field);
  return v === null ? null : Number(v);
}

// Verify the encoding stays compact in a staging environment:
//   OBJECT ENCODING ls:12345   -> "listpack"
//   MEMORY USAGE ls:12345      -> compare with 100 separate keys`,
      explanation: "The application keeps a simple `get/set by userId` API while the storage layout is optimised. A short key prefix (`ls:`) also helps at scale. Verify in staging that buckets remain `listpack`; if values grow beyond 64 bytes, buckets silently convert to `hashtable` and much of the saving disappears.",
    },
  ],

  visualization: {
    id: "dsa-hash-table",
    caption: "A full `hashtable` encoding has buckets with pointers to entries, which costs memory per element. Compare this with a listpack: one contiguous array scanned linearly, which is why small hashes are so compact.",
  },

  internals: `### What one key costs

For a string key \`SET k v\`: a \`dictEntry\` (key pointer, value pointer, next pointer), the key as an SDS string (header + bytes + terminator), a \`robj\` (type, encoding, LRU/LFU bits, refcount, pointer), and the value. Short strings up to 44 bytes use the **embstr** encoding, which allocates the \`robj\` and the SDS in one block; integers may be shared objects. jemalloc then rounds each allocation up to a size class (8, 16, 32, 48, 64, 80 ...). Keys with TTLs also live in a second dictionary, the **expires** table.

### Listpack layout

A listpack is \`[total-bytes][num-elements][entry][entry]...[end]\`. Each entry stores an encoding byte (small integers and short strings are packed tightly), the data and a back-length so it can be traversed backwards. Hashes store field and value as consecutive entries. Insertions may \`realloc\` and \`memmove\` the whole block, which is why thresholds keep it small.

### Conversion

When an \`HSET\` makes a hash exceed \`hash-max-listpack-entries\` or inserts a value longer than \`hash-max-listpack-value\`, Redis converts it to a \`dict\` in the same command (an O(N) step for N ≤ the threshold). There is no automatic conversion back if the hash shrinks; a rewrite (for example \`RENAME\` from a freshly rebuilt key, or a restart loading from RDB) re-creates it compactly.

### Lazy free

\`UNLINK\` measures the "free effort" of a value; small values are freed inline, large ones are handed to a **bio** background thread. The key disappears from the keyspace immediately, so the operation is O(1) for the main thread.`,

  mistakes: [
    {
      title: "Reading only used_memory",
      explanation: "The OS kills processes based on RSS, not `used_memory`. A healthy-looking `used_memory` with a fragmentation ratio of 2.0 can still lead to OOM kills, and a ratio below 1.0 means swapping. Alert on RSS and the ratio too.",
    },
    {
      title: "Deleting a big key with DEL",
      explanation: "DEL frees every element synchronously in the event loop. On a 10-million-member set that can stall the server for seconds and trigger failovers.",
      wrong: { language: "bash", code: `DEL followers:celebrity` },
      right: { language: "bash", code: `UNLINK followers:celebrity\n# and enable: lazyfree-lazy-user-del yes (makes DEL behave like UNLINK)` },
    },
    {
      title: "Bucket size larger than the listpack threshold",
      explanation: "Buckets of 1,000 entries with the default threshold of 128 become full hashtables, and the memory saving mostly vanishes. Either keep buckets under the threshold or raise the threshold deliberately and measure latency.",
      wrong: { language: "javascript", code: `const key = "ls:" + Math.floor(id / 1000); // 1000 fields per hash` },
      right: { language: "javascript", code: `const key = "ls:" + Math.floor(id / 100); // stays a listpack (<= 128)` },
    },
    {
      title: "Unbounded collections",
      explanation: "Activity feeds, notification lists and streams that are only ever appended to become big keys. Trim on write (`LPUSH` + `LTRIM 0 999`, `XADD ... MAXLEN ~ 100000`) or bucket them by time with TTLs.",
    },
  ],

  bestPractices: [
    "Monitor used_memory, used_memory_rss, mem_fragmentation_ratio, evicted_keys and the keys/expires ratio, and alert before maxmemory is reached.",
    "Leave headroom (commonly 25-50% of RAM) for fork copy-on-write during RDB/AOF rewrites, client buffers and fragmentation.",
    "Group tiny values into bucketed hashes that stay under the listpack thresholds; verify with OBJECT ENCODING and MEMORY USAGE.",
    "Give every cache key a TTL and keep key names short and consistent.",
    "Run `redis-cli --bigkeys`/`--memkeys` regularly (off-peak) and treat big keys as design bugs: shard, trim or expire them.",
    "Use UNLINK and enable the lazyfree-* options so deletes, expiry and eviction never free large values on the main thread.",
    "Compress large opaque blobs in the client; keep structured values uncompressed if Redis needs to operate on them.",
  ],

  interview: [
    {
      question: "You need to store a small integer for each of 200 million users. How would you lay it out in Redis and why?",
      answer: "Not as 200 million string keys, because per-key overhead (dict entry, robj, key SDS, allocator rounding, ~50-70 bytes) would dwarf the data. Use bucketed hashes: key `x:<id / 100>`, field `<id % 100>`. Each hash stays under `hash-max-listpack-entries` so it is a compact listpack, and overhead is paid per bucket. Verify with MEMORY USAGE. If the data is a bit/flag per user, a bitmap (`SETBIT`) is even smaller. Trade-offs: no per-value TTL and keys are less self-describing.",
      level: "advanced",
    },
    {
      question: "mem_fragmentation_ratio is 1.9. What does it mean and what can you do?",
      answer: "RSS is 1.9x the memory Redis has allocated: jemalloc holds partly empty pages, typically after large deletions or many values changing size, or memory from an earlier peak has not been returned. Options: enable `activedefrag` (incremental, costs CPU), `MEMORY PURGE`, or fail over to a freshly restarted replica. Also check it is not just a small dataset where fixed RSS dominates the ratio. A ratio below 1 would instead indicate swapping.",
      level: "advanced",
    },
    {
      question: "What is a big key and why is it dangerous beyond memory usage?",
      answer: "A key with a very large value or very many elements. Any O(N) command on it (DEL, SMEMBERS, HGETALL, LRANGE 0 -1) blocks the single-threaded server; it cannot be split across Cluster shards, so it creates a hot, full shard; migrating or replicating it causes latency spikes and output-buffer pressure. Find them with --bigkeys/--memkeys, delete with UNLINK, and redesign by sharding, trimming or expiring.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "bucket-locate",
      title: "Bucket locator with threshold check",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `createBucketer(prefix, bucketSize, maxListpackEntries = 128)`.\n\n- If `bucketSize > maxListpackEntries`, throw an `Error` with message `bucket size exceeds listpack threshold`.\n- Otherwise return `{ locate(id) }` where `locate(id)` returns `{ key, field }` with `key = prefix + \":\" + Math.floor(id / bucketSize)` and `field = String(id % bucketSize)`.\n- `locate` must throw `Error(\"id must be a non-negative integer\")` for negative or non-integer ids.",
      requirements: ["Validate the bucket size up front", "Validate ids", "field is a string"],
      input: `createBucketer("ls", 100).locate(1234556)`,
      expectedOutput: `{ key: 'ls:12345', field: '56' }`,
      starter: `function createBucketer(prefix, bucketSize, maxListpackEntries = 128) {
  return {
    locate(id) {
      return { key: prefix + ":" + id, field: id };
    },
  };
}
`,
      hints: [
        "Throw before returning the object if the bucket size is too big.",
        "`Number.isInteger(id) && id >= 0` checks the id.",
        "Use integer division with `Math.floor` and the remainder operator `%`.",
      ],
      tests: [
        { description: "locates an id", call: `createBucketer("ls", 100).locate(1234556)`, expected: { key: "ls:12345", field: "56" } },
        { description: "bucket boundary", call: `createBucketer("ls", 100).locate(1234600)`, expected: { key: "ls:12346", field: "0" } },
        { description: "rejects oversized buckets", call: `(() => { try { createBucketer("ls", 1000); return "ok"; } catch (e) { return e.message; } })()`, expected: "bucket size exceeds listpack threshold" },
        { description: "custom threshold allows bigger buckets", call: `createBucketer("x", 500, 512).locate(1001)`, expected: { key: "x:2", field: "1" } },
        { description: "rejects bad ids", call: `[-1, 1.5].map((id) => { try { createBucketer("ls", 100).locate(id); return "ok"; } catch (e) { return e.message; } })`, expected: ["id must be a non-negative integer", "id must be a non-negative integer"], hidden: true },
      ],
      solution: `function createBucketer(prefix, bucketSize, maxListpackEntries = 128) {
  if (bucketSize > maxListpackEntries) throw new Error("bucket size exceeds listpack threshold");
  return {
    locate(id) {
      if (!Number.isInteger(id) || id < 0) throw new Error("id must be a non-negative integer");
      return { key: prefix + ":" + Math.floor(id / bucketSize), field: String(id % bucketSize) };
    },
  };
}`,
      explanation: "Guarding the bucket size against the configured listpack threshold encodes the reason the pattern works directly in code: if buckets exceed the threshold, Redis converts them to hashtables and the memory saving disappears. Validating ids prevents fractional or negative ids from producing odd keys such as `ls:-1`.",
    },
    {
      kind: "code",
      id: "memory-report",
      title: "Memory health report from INFO memory",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `memoryReport(infoText)`. `infoText` is the raw output of `INFO memory`: lines of `field:value` (ignore lines starting with `#` and blank lines). Return `{ fragmentation, usedPctOfMax, alerts }`:\n\n- `fragmentation` = `used_memory_rss / used_memory`, rounded to 2 decimals (as a number).\n- `usedPctOfMax` = `used_memory / maxmemory * 100` rounded to an integer, or `null` if `maxmemory` is `0`.\n- `alerts` (array, in this order): `\"swapping\"` if fragmentation < 1; `\"fragmented\"` if fragmentation > 1.5; `\"near-maxmemory\"` if usedPctOfMax ≥ 90; `\"no-maxmemory\"` if maxmemory is 0.",
      requirements: ["Parse field:value lines", "Round as specified", "Alerts in the specified order"],
      input: `memoryReport("# Memory\\nused_memory:1000\\nused_memory_rss:1600\\nmaxmemory:1100")`,
      expectedOutput: `{ fragmentation: 1.6, usedPctOfMax: 91, alerts: [ 'fragmented', 'near-maxmemory' ] }`,
      starter: `function memoryReport(infoText) {
  return { fragmentation: 0, usedPctOfMax: null, alerts: [] };
}
`,
      hints: [
        "Split on newlines, skip comments, and split each line at the first `:`.",
        "Convert values with `Number(...)`.",
        "`Math.round(x * 100) / 100` rounds to 2 decimals.",
      ],
      tests: [
        { description: "fragmented and near the limit", call: `memoryReport("# Memory\\nused_memory:1000\\nused_memory_rss:1600\\nmaxmemory:1100")`, expected: { fragmentation: 1.6, usedPctOfMax: 91, alerts: ["fragmented", "near-maxmemory"] } },
        { description: "healthy", call: `memoryReport("used_memory:2000\\nused_memory_rss:2400\\nmaxmemory:4000\\n")`, expected: { fragmentation: 1.2, usedPctOfMax: 50, alerts: [] } },
        { description: "swapping without maxmemory", call: `memoryReport("# Memory\\n\\nused_memory:3000\\nused_memory_rss:2000\\nused_memory_human:2.93K\\nmaxmemory:0")`, expected: { fragmentation: 0.67, usedPctOfMax: null, alerts: ["swapping", "no-maxmemory"] } },
      ],
      solution: `function memoryReport(infoText) {
  const info = {};
  for (const line of infoText.split("\\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf(":");
    info[t.slice(0, i)] = t.slice(i + 1);
  }
  const used = Number(info.used_memory);
  const rss = Number(info.used_memory_rss);
  const max = Number(info.maxmemory);
  const fragmentation = Math.round((rss / used) * 100) / 100;
  const usedPctOfMax = max === 0 ? null : Math.round((used / max) * 100);
  const alerts = [];
  if (fragmentation < 1) alerts.push("swapping");
  if (fragmentation > 1.5) alerts.push("fragmented");
  if (usedPctOfMax !== null && usedPctOfMax >= 90) alerts.push("near-maxmemory");
  if (max === 0) alerts.push("no-maxmemory");
  return { fragmentation, usedPctOfMax, alerts };
}`,
      explanation: "This is the core of a Redis memory check in a monitoring script or exporter. Fragmentation below 1 indicates swapping (urgent), above 1.5 indicates wasted RSS; usage near maxmemory means eviction or OOM errors are imminent; and `maxmemory 0` on a cache means Redis will grow until the OS kills it.",
    },
  ],

  quiz: [
    {
      id: "q-frag",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "`mem_fragmentation_ratio` is 0.8. What is the most likely situation?",
      options: ["Memory is heavily fragmented", "Part of Redis's memory is swapped to disk", "Active defrag is running", "maxmemory is set too high"],
      answer: 1,
      explanation: "RSS smaller than allocated memory means some pages are not resident: they are in swap. Latency will be terrible; add RAM or reduce the dataset.",
    },
    {
      id: "q-encoding",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With default settings, what does `OBJECT ENCODING h` return after this?",
      code: { language: "bash", code: `HSET h a 1 b 2\nHSET h c "<a 200-byte string>"\nHDEL h c` },
      options: ["listpack", "hashtable", "ziplist", "intset"],
      answer: 1,
      explanation: "The 200-byte value exceeded `hash-max-listpack-value` (64), converting the hash to `hashtable`. Deleting the field does not convert it back.",
    },
    {
      id: "q-unlink",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "UNLINK removes the key from the keyspace immediately but frees large values in a background thread.",
      answer: true,
      explanation: "That is why UNLINK is O(1) for the main thread regardless of value size.",
    },
    {
      id: "q-bucketing",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which are real trade-offs of storing tiny values in bucketed hashes instead of separate keys?",
      options: [
        "Per-value TTLs need hash-field expiry (Redis 7.4+) or are lost",
        "Every read becomes O(N) over the whole dataset",
        "Buckets must stay under listpack thresholds to keep the saving",
        "Key-level tools (SCAN, --bigkeys) see buckets, not individual values",
      ],
      answers: [0, 2, 3],
      optionNotes: [null, "Reads are O(bucket size), which is small and bounded, not O(dataset).", null, null],
      explanation: "Bucketing trades key-level features for memory; lookups stay fast because each bucket is small.",
    },
    {
      id: "q-keys-expires",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which `INFO` section shows `keys=...,expires=...` per database, useful to spot cache keys written without TTLs?",
      accepted: ["keyspace", "INFO keyspace"],
      explanation: "`INFO keyspace` reports key counts and how many have an expiry; on a cache instance they should be close.",
    },
  ],

  recap: [
    "used_memory is what Redis allocated; RSS is what the OS sees; their ratio reveals fragmentation (>1.5) or swapping (<1).",
    "Small hashes, sets, sorted sets and lists use compact listpack/intset encodings until thresholds are exceeded; conversion is one-way.",
    "Per-key overhead dominates for tiny values; bucketed hashes amortise it.",
    "Big keys are latency and scaling hazards: find with --bigkeys/--memkeys, delete with UNLINK, redesign by sharding or trimming.",
    "TTLs on cache data, short key names, compression for large blobs and active defrag complete the toolkit.",
  ],

  flashcards: [
    { id: "fc-frag-ratio", kind: "definition", front: "`mem_fragmentation_ratio`", back: "`used_memory_rss / used_memory`. ~1-1.5 normal, >1.5 fragmented, <1 swapping." },
    { id: "fc-listpack", kind: "concept", front: "listpack", back: "Compact contiguous encoding for small hashes, sets, sorted sets and list nodes; O(N) access but very little memory." },
    { id: "fc-hash-threshold", kind: "syntax", front: "Default hash listpack thresholds", back: "`hash-max-listpack-entries 128`, `hash-max-listpack-value 64` (bytes)." },
    { id: "fc-unlink", kind: "mistake", front: "Why not `DEL` a 10M-member set?", back: "DEL frees synchronously and blocks the event loop; UNLINK frees in a background thread." },
    { id: "fc-memkeys", kind: "syntax", front: "Find the largest keys by memory", back: "`redis-cli --memkeys` (by element count: `--bigkeys`)." },
  ],

  references: [
    { label: "Redis docs: Memory optimization", url: "https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/memory-optimization/" },
    { label: "Redis docs: MEMORY USAGE", url: "https://redis.io/docs/latest/commands/memory-usage/" },
    { label: "Redis docs: INFO", url: "https://redis.io/docs/latest/commands/info/" },
    { label: "Redis docs: UNLINK", url: "https://redis.io/docs/latest/commands/unlink/" },
    { label: "Redis docs: redis-cli (big keys and memory keys)", url: "https://redis.io/docs/latest/develop/tools/cli/" },
  ],
};

export default memoryOptimisation;
