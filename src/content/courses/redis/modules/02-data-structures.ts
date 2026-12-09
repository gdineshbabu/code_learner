import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 4: Hashes, lists and sets                                           */
/* -------------------------------------------------------------------------- */

const hashesListsSets: Lesson = {
  slug: "hashes-lists-and-sets",
  title: "Hashes, Lists and Sets: Modelling Objects, Queues and Memberships",
  level: "beginner",
  minutes: 40,
  summary: "Model objects with hashes, ordered sequences and simple queues with lists, and unique memberships with sets, choosing commands by their time complexity.",
  objectives: [
    "Store and update objects field by field with hashes",
    "Use lists as stacks, queues and capped feeds, including blocking pops",
    "Use sets for uniqueness, membership tests and set algebra",
    "Choose the right structure from access patterns and Big-O costs",
  ],
  keyConcepts: ["Hash (field → value)", "HINCRBY", "Hash field expiry (7.4+)", "List (quicklist)", "LPUSH/RPOP queue", "LTRIM capped list", "BLMOVE reliable queue", "Set algebra", "Listpack / intset encodings"],

  what: `Beyond strings, three collection types cover most everyday modelling:

- A **hash** maps field names to string values inside one key, like a flat object: \`user:42 → { name: "Ada", plan: "pro", logins: "17" }\`.
- A **list** is an ordered sequence of strings with fast insertion and removal at both ends: a stack, a queue or a "latest N items" feed.
- A **set** is an unordered collection of **unique** strings with O(1) add, remove and membership tests, plus server-side union, intersection and difference.

Every collection key is created on first write and **deleted automatically when it becomes empty**, so you never have to create or clean up containers explicitly.`,

  why: `Using the right type turns application logic into single commands:

- Storing a user as a JSON string means read-modify-write for every field change (and a race between two writers). A hash lets you \`HINCRBY user:42 logins 1\` atomically without touching other fields.
- A "recent activity" feed is \`LPUSH\` + \`LTRIM 0 99\`: always the newest 100 items, bounded memory.
- "Has this user already voted?" is \`SADD poll:7:voters user:42\`, which returns 0 if they had. "Which tags do these two articles share?" is \`SINTER\`.

Picking a structure also decides your performance envelope: \`LINDEX\` in the middle of a million-element list is O(N), \`SISMEMBER\` is O(1). In production, the structure choice is the schema design.`,

  how: `All three types are stored as one key whose value object has a type and an **encoding**:

- **Small collections** use a compact **listpack**: a single contiguous byte array of entries. Lookups scan it linearly, but because it is tiny (≤128 entries and small values by default) that is faster than chasing pointers and uses far less memory.
- When a collection grows past the thresholds (\`hash-max-listpack-entries\`, \`hash-max-listpack-value\`, \`set-max-listpack-entries\`, \`set-max-intset-entries\`…) Redis converts it **once** into the general encoding: a **hash table** for hashes and sets, a **quicklist** (a linked list of listpack nodes) for lists. A set containing only integers uses an **intset** (sorted integer array) until it grows.

Commands then have the complexity of the underlying structure: hash and set operations on single members are O(1); list operations at the ends are O(1), and index-based operations in the middle are O(N).`,

  subtopics: [
    {
      title: "Hashes: objects with independently updatable fields",
      body: `\`HSET key f1 v1 f2 v2\` sets fields (returns how many were *new*), \`HGET\`/\`HMGET\` read them, \`HINCRBY\` increments a numeric field atomically, \`HDEL\` removes fields and \`HGETALL\` returns everything (O(N), avoid on huge hashes; use \`HSCAN\`).

Hashes are ideal for objects read and written field-wise: user profiles, shopping carts (\`cart:42 → { sku-1: 2, sku-9: 1 }\`), feature flags. Values are flat strings: nested data needs either JSON (lesson 5) or several keys.

Since **Redis 7.4**, individual fields can expire: \`HEXPIRE key 60 FIELDS 1 field\`, \`HTTL\`, \`HPERSIST\`. Earlier versions (and Valkey before 9.0) can only expire the whole key.`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> HSET user:42 name Ada plan pro logins 0
(integer) 3
127.0.0.1:6379> HINCRBY user:42 logins 1
(integer) 1
127.0.0.1:6379> HMGET user:42 name plan missing
1) "Ada"
2) "pro"
3) (nil)
127.0.0.1:6379> HSET user:42 plan team
(integer) 0
127.0.0.1:6379> HGETALL user:42
1) "name"
2) "Ada"
3) "plan"
4) "team"
5) "logins"
6) "1"`,
      },
    },
    {
      title: "Lists: stacks, queues, capped feeds and blocking pops",
      body: `- **Queue (FIFO):** \`LPUSH\` to add, \`RPOP\` to take the oldest.
- **Stack (LIFO):** \`LPUSH\` + \`LPOP\`.
- **Capped feed:** \`LPUSH feed:u42 event\` then \`LTRIM feed:u42 0 99\` (pipelined or in MULTI).
- **Blocking consumers:** \`BRPOP queue 5\` waits up to 5 s for an element instead of polling; \`BLMOVE src dst RIGHT LEFT 0\` atomically moves an item to a per-worker *processing* list so it is not lost if the worker crashes (the **reliable queue** pattern; \`BRPOPLPUSH\` is the deprecated predecessor).

Indexes are 0-based and **negative indexes count from the end** (\`-1\` is the last element), and \`LRANGE\` ranges are inclusive on both ends. For durable work queues with acknowledgements, prefer **streams** or BullMQ (Module 4).`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> RPUSH jobs a b c
(integer) 3
127.0.0.1:6379> LRANGE jobs 0 -1
1) "a"
2) "b"
3) "c"
127.0.0.1:6379> LMOVE jobs jobs:processing:w1 LEFT LEFT
"a"
127.0.0.1:6379> LREM jobs:processing:w1 1 a     # ack after processing
(integer) 1
127.0.0.1:6379> BRPOP empty-queue 1
(nil)
(1.01s)`,
      },
    },
    {
      title: "Sets: uniqueness and set algebra",
      body: `\`SADD\` returns how many members were actually added, so it doubles as an atomic "first time?" check. \`SISMEMBER\` / \`SMISMEMBER\` test membership in O(1). \`SCARD\` counts in O(1). \`SINTER\`, \`SUNION\`, \`SDIFF\` (and their \`STORE\` variants) compute algebra on the server; \`SINTERCARD key... LIMIT n\` (7.0+) counts an intersection without transferring it. \`SRANDMEMBER\` / \`SPOP\` sample randomly (raffles, random tasks).

Set algebra cost depends on set sizes (\`SINTER\` is O(N×M) in the worst case with N the smallest set), so run it on bounded sets or precompute results.`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> SADD tags:post:1 redis cache nosql
(integer) 3
127.0.0.1:6379> SADD tags:post:2 redis queue
(integer) 2
127.0.0.1:6379> SADD tags:post:2 redis
(integer) 0
127.0.0.1:6379> SINTER tags:post:1 tags:post:2
1) "redis"
127.0.0.1:6379> SISMEMBER tags:post:1 queue
(integer) 0`,
      },
    },
    {
      title: "Choosing between a hash, a JSON string and many keys",
      body: `| Need | Best fit |
|---|---|
| Read/update individual fields, flat values | Hash |
| Always read and write the whole object, nested data | String containing JSON (or Redis JSON) |
| Per-field TTL on old versions, or fields accessed by different services with different ACLs | Separate keys |
| Millions of tiny objects, memory-critical | Bucketed small hashes (Module 6) |

A hash with a few fields uses a listpack and is usually *smaller* than the same data as separate keys, because each top-level key costs roughly 50–70 bytes of overhead (dict entry, object header, key string, possibly an expires entry).`,
    },
  ],

  syntax: {
    body: "The most used commands with their complexity:",
    code: {
      language: "bash",
      code: `# Hashes
HSET key field value [field value ...]   # O(1) per field
HGET key field | HMGET key f1 f2         # O(1) per field
HINCRBY key field n | HINCRBYFLOAT       # O(1)
HDEL key field ... | HEXISTS | HLEN      # O(1)
HGETALL key | HKEYS | HVALS              # O(N) - beware big hashes
HSCAN key cursor [MATCH p] [COUNT n]     # incremental
HEXPIRE key seconds FIELDS n field ...   # 7.4+

# Lists
LPUSH/RPUSH key v ... | LPOP/RPOP key [count]   # O(1) per element
LRANGE key start stop                          # O(S+N)
LTRIM key start stop | LLEN key
LINDEX key i | LSET key i v | LINSERT          # O(N)
BLPOP/BRPOP key ... timeout | BLMOVE src dst LEFT|RIGHT LEFT|RIGHT timeout

# Sets
SADD/SREM key m ... | SISMEMBER | SMISMEMBER | SCARD   # O(1)
SMEMBERS key                                         # O(N)
SINTER/SUNION/SDIFF key ... | SINTERCARD n key ... [LIMIT l]
SRANDMEMBER key [count] | SPOP key [count] | SSCAN`,
    },
  },

  examples: [
    {
      id: "hash-cart",
      title: "A shopping cart as a hash",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Model of HSET / HINCRBY / HDEL / HGETALL on one key.
const cart = new Map(); // cart:42

function hincrby(field, n) {
  const next = Number(cart.get(field) ?? "0") + n;
  if (next <= 0) cart.delete(field); else cart.set(field, String(next));
  return next;
}

hincrby("sku-1", 2);   // HINCRBY cart:42 sku-1 2
hincrby("sku-9", 1);
hincrby("sku-1", 1);
hincrby("sku-9", -1);  // removing the last unit deletes the field (HDEL)

console.log(Object.fromEntries(cart)); // HGETALL cart:42
console.log("distinct items:", cart.size); // HLEN`,
      expectedOutput: `{ 'sku-1': '3' }
distinct items: 1`,
      explanation: "Each cart line is a field, and quantities change with one atomic `HINCRBY` each, so two browser tabs adding items at the same moment cannot overwrite each other the way a JSON-string cart would. Note Redis would leave a field at 0 or negative; the application issues `HDEL` (here modelled in the helper) when quantity reaches zero, ideally inside a script.",
    },
    {
      id: "capped-feed",
      title: "A capped activity feed with LPUSH + LTRIM",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const feed = []; // index 0 is the head (LPUSH side)

function lpush(v) { feed.unshift(v); return feed.length; }
function ltrim(start, stop) {
  const len = feed.length;
  const s = start < 0 ? len + start : start;
  const e = stop < 0 ? len + stop : stop;
  feed.splice(0, feed.length, ...feed.slice(Math.max(s, 0), e + 1));
}

for (let i = 1; i <= 7; i++) {
  lpush("event-" + i);
  ltrim(0, 4); // keep only the newest 5
}
console.log(feed);`,
      expectedOutput: `[ 'event-7', 'event-6', 'event-5', 'event-4', 'event-3' ]`,
      explanation: "`LPUSH` puts the newest event at the head and `LTRIM 0 4` discards everything past the 5th element, so memory stays bounded no matter how active the user is. In Redis send both commands in one pipeline or MULTI so readers never see an untrimmed list for long.",
    },
    {
      id: "reliable-queue",
      title: "Reliable queue with BLMOVE",
      level: "advanced",
      language: "bash",
      code: `# Producer
RPUSH queue:email '{"to":"ada@example.com","tpl":"welcome"}'

# Worker w1: atomically move the job to its processing list (blocks up to 5 s)
BLMOVE queue:email queue:email:processing:w1 LEFT RIGHT 5
"{\\"to\\":\\"ada@example.com\\",\\"tpl\\":\\"welcome\\"}"

# ... send the email ...

# Ack: remove exactly this job from the processing list
LREM queue:email:processing:w1 1 '{"to":"ada@example.com","tpl":"welcome"}'
(integer) 1

# Reaper (periodically): jobs stuck in a dead worker's processing list
# are moved back to queue:email with LMOVE.`,
      explanation: "A plain `BRPOP` removes the job before it is processed, so a crash loses it. `BLMOVE` hands the job over atomically: it is always in exactly one list. You then need a reaper for dead workers and must handle duplicates (a job may be re-run after a crash), which is why most teams adopt streams or BullMQ instead of hand-rolling this.",
    },
    {
      id: "set-real-world",
      title: "Real-world: idempotent vote counting and common interests",
      level: "real-world",
      language: "javascript",
      code: `// node-redis v4+
async function vote(redis, pollId, userId, option) {
  // SADD returns 1 only the first time this user is added: atomic dedupe.
  const firstTime = await redis.sAdd(\`poll:\${pollId}:voters\`, userId);
  if (!firstTime) return { accepted: false };
  await redis.hIncrBy(\`poll:\${pollId}:counts\`, option, 1);
  return { accepted: true };
}

async function sharedInterests(redis, a, b) {
  return redis.sInter([\`interests:\${a}\`, \`interests:\${b}\`]);
}`,
      explanation: "`SADD`'s return value gives race-free deduplication across all app servers. Combining it with a hash of counters keeps reading results O(options). To make vote + count fully atomic (no crash window between the two commands), move both into one Lua script or MULTI.",
    },
  ],

  internals: `### Listpack

A listpack is one allocation: a header (total bytes, element count), then entries each encoded as *[encoding+data][backlen]*, and an end byte. Small integers are stored in 1–2 bytes. Because the whole structure is contiguous it is cache-friendly and has almost no per-element overhead, but inserting in the middle means \`memmove\`, so Redis caps listpack sizes. Listpack replaced the older **ziplist** in Redis 7.0 (ziplist had a "cascading update" worst case). Config names changed accordingly (\`hash-max-ziplist-entries\` is now an alias of \`hash-max-listpack-entries\`).

### Conversions

| Type | Compact encoding | Converts when | Large encoding |
|---|---|---|---|
| Hash | listpack | > 128 fields or a value > 64 bytes | hashtable |
| Set | intset (all integers) / listpack (7.2+) | > 512 ints / > 128 members or member > 64 bytes | hashtable |
| List | quicklist of listpack nodes | always quicklist; each node limited by \`list-max-listpack-size\` (default -2 = 8 KB) | quicklist |

Conversion is one-way while the key exists: a hash that grew to 10,000 fields stays a hashtable even if you delete back down to 3. \`OBJECT ENCODING key\` and \`MEMORY USAGE key\` let you verify.

### Blocking pops

When \`BLPOP\` finds nothing, the client is parked in a per-database \`blocking_keys\` dictionary. When a push makes the key ready, Redis serves blocked clients in FIFO order after the pushing command completes, so blocked consumers are served fairly and the push is never lost between two consumers.`,

  mistakes: [
    {
      title: "Calling HGETALL / SMEMBERS / LRANGE 0 -1 on unbounded collections",
      explanation: "These are O(N) and block the server while building a huge reply. Iterate with HSCAN/SSCAN or read bounded ranges.",
      wrong: { language: "bash", code: `SMEMBERS followers:celebrity   # 30 million members` },
      right: { language: "bash", code: `SSCAN followers:celebrity 0 COUNT 500\n# ...continue with the returned cursor until it is 0` },
    },
    {
      title: "Storing objects as JSON strings when fields change independently",
      explanation: "Two writers updating different fields of a JSON string overwrite each other. Hash fields update independently and atomically.",
      wrong: { language: "javascript", code: `const u = JSON.parse(await redis.get("user:42"));\nu.logins++;\nawait redis.set("user:42", JSON.stringify(u)); // lost updates` },
      right: { language: "javascript", code: `await redis.hIncrBy("user:42", "logins", 1);` },
    },
    {
      title: "Using LINDEX / LSET / LREM as if lists were arrays",
      explanation: "Lists are linked structures; access by index is O(N). If you need random access by position, use a sorted set or a hash keyed by position.",
    },
    {
      title: "Building queues with RPOP polling",
      explanation: "Polling with RPOP in a loop wastes CPU and adds latency; it also loses jobs if a worker crashes after popping. Use blocking BLMOVE with a processing list, or streams with consumer groups.",
    },
  ],

  bestPractices: [
    "Model objects whose fields change independently as hashes; keep values flat.",
    "Bound every list with LTRIM (or use streams with MAXLEN) so memory cannot grow without limit.",
    "Use SADD/HSETNX return values for atomic first-time checks instead of read-then-write.",
    "Iterate large collections with HSCAN/SSCAN/ZSCAN and keep per-key element counts in the thousands where possible.",
    "Check OBJECT ENCODING and MEMORY USAGE when sizing: compact encodings can save several times the memory.",
  ],

  interview: [
    {
      question: "How would you implement a reliable work queue with Redis lists?",
      answer: "Producers RPUSH; workers BLMOVE from the queue to a per-worker processing list atomically, process, then LREM the job from the processing list as an ack. A reaper moves jobs from dead workers' processing lists back to the queue. Jobs may run more than once after failures, so handlers must be idempotent. Streams with consumer groups provide this (pending entries, XCLAIM) natively.",
      level: "intermediate",
    },
    {
      question: "Why can a hash be more memory-efficient than separate string keys?",
      answer: "Each top-level key carries dictionary entry, robj header, SDS key and possibly expires-entry overhead. A small hash is stored as a single listpack with minimal per-field overhead, so many small fields in one hash use much less memory than the same number of keys, as long as the hash stays below the listpack thresholds.",
      level: "advanced",
    },
    {
      question: "What is the complexity of SISMEMBER and of LINDEX?",
      answer: "SISMEMBER is O(1) (hash table lookup, or a small linear/binary search in compact encodings). LINDEX is O(N) in the distance from the nearest end because lists are linked quicklists.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "lrange-semantics",
      title: "Implement LRANGE index semantics",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `lrange(list, start, stop)` exactly like Redis: indexes are 0-based, negative indexes count from the end (`-1` = last), `stop` is **inclusive**, out-of-range indexes are clamped, and if `start` is after `stop` (after normalisation) or beyond the end, return `[]`.",
      requirements: ["Normalise negative indexes with `len + index`", "Clamp start to 0 and stop to len - 1", "Return a new array"],
      input: `lrange(["a","b","c","d"], 1, -2)`,
      expectedOutput: `[ 'b', 'c' ]`,
      starter: `function lrange(list, start, stop) {
  return list.slice(start, stop);
}
`,
      hints: [
        "If `start < 0` then `start = len + start`; same for `stop`.",
        "After normalising, clamp: `start = Math.max(start, 0)`, `stop = Math.min(stop, len - 1)`.",
        "If `start > stop` or `start >= len` return `[]`, otherwise `list.slice(start, stop + 1)`.",
      ],
      tests: [
        { description: "whole list", call: `lrange(["a","b","c"], 0, -1)`, expected: ["a", "b", "c"] },
        { description: "inclusive stop", call: `lrange(["a","b","c","d"], 1, 2)`, expected: ["b", "c"] },
        { description: "negative range", call: `lrange(["a","b","c","d"], -3, -2)`, expected: ["b", "c"] },
        { description: "out of range stop is clamped", call: `lrange(["a","b"], 0, 100)`, expected: ["a", "b"] },
        { description: "start beyond end", call: `lrange(["a","b"], 5, 10)`, expected: [], hidden: true },
        { description: "very negative start clamps to 0", call: `lrange(["a","b","c"], -100, 0)`, expected: ["a"], hidden: true },
      ],
      solution: `function lrange(list, start, stop) {
  const len = list.length;
  if (start < 0) start = len + start;
  if (stop < 0) stop = len + stop;
  start = Math.max(start, 0);
  stop = Math.min(stop, len - 1);
  if (start > stop || start >= len) return [];
  return list.slice(start, stop + 1);
}`,
      explanation: "Redis normalises negative indexes relative to the length, clamps to the valid range and treats `stop` as inclusive. This is why `LRANGE key 0 -1` returns everything and `LTRIM key 0 99` keeps 100 elements, a frequent off-by-one source when porting from `Array.prototype.slice`.",
    },
    {
      kind: "code",
      id: "friend-suggestions",
      title: "Friend suggestions with set algebra",
      difficulty: "medium",
      language: "javascript",
      prompt: "Each user's friends are stored as a set (`friends:<user>`). Implement `suggest(friends, user)` where `friends` is an object mapping user → array of friends. Return the users who are friends of the user's friends (SUNION of the friends' sets), excluding the user and existing friends (SDIFF), sorted by number of mutual friends (descending), then by name (ascending).",
      requirements: ["Use Set objects for union/difference", "Exclude the user and existing friends", "Sort by mutual count desc, then name asc"],
      input: `suggest({ ann: ["bob","cat"], bob: ["ann","dan"], cat: ["ann","dan","eve"], dan: ["bob","cat"], eve: ["cat"] }, "ann")`,
      expectedOutput: `[ 'dan', 'eve' ]`,
      starter: `function suggest(friends, user) {
  return [];
}
`,
      hints: [
        "`const mine = new Set(friends[user] ?? [])`.",
        "Loop over each friend f and each of `friends[f]`; count candidates in a Map, skipping `user` and members of `mine`.",
        "Sort the Map entries with `(a, b) => b[1] - a[1] || a[0].localeCompare(b[0])`.",
      ],
      tests: [
        { description: "basic suggestions", call: `suggest({ ann: ["bob","cat"], bob: ["ann","dan"], cat: ["ann","dan","eve"], dan: ["bob","cat"], eve: ["cat"] }, "ann")`, expected: ["dan", "eve"] },
        { description: "user with no friends", call: `suggest({ zed: [] }, "zed")`, expected: [] },
        { description: "ties sorted by name", call: `suggest({ a: ["b"], b: ["a","z","y"], y: ["b"], z: ["b"] }, "a")`, expected: ["y", "z"] },
        { description: "missing friend set treated as empty", call: `suggest({ a: ["b","c"], c: ["a","d"] }, "a")`, expected: ["d"], hidden: true },
      ],
      solution: `function suggest(friends, user) {
  const mine = new Set(friends[user] ?? []);
  const counts = new Map();
  for (const f of mine) {
    for (const candidate of friends[f] ?? []) {
      if (candidate === user || mine.has(candidate)) continue; // SDIFF
      counts.set(candidate, (counts.get(candidate) ?? 0) + 1);  // SUNION + mutual count
    }
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name]) => name);
}`,
      explanation: "In Redis this is `SUNIONSTORE tmp friends:bob friends:cat`, `SDIFF tmp friends:ann` and removing the user, which is fine for small sets. Ranking by mutual friends needs counts, which is exactly what `ZUNIONSTORE` over the friend sets (each member scoring 1) gives you, a preview of sorted sets in the next lesson.",
    },
  ],

  quiz: [
    {
      id: "q-hset-return",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "`user:1` already has fields `name` and `plan`. What does `HSET user:1 plan pro city Oslo` return?",
      options: ["(integer) 2", "(integer) 1", "OK", "(integer) 0"],
      answer: 1,
      explanation: "HSET returns the number of fields that were newly added. `plan` existed (updated), `city` is new: 1.",
    },
    {
      id: "q-lrange",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "After `RPUSH l a b c d e`, what does `LRANGE l -2 -1` return?",
      options: ["d e", "e", "c d e", "(empty array)"],
      answer: 0,
      explanation: "-2 is the second to last element (d), -1 the last (e), and stop is inclusive.",
    },
    {
      id: "q-empty-delete",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "When you remove the last member of a set with SREM, the key itself is deleted.",
      answer: true,
      explanation: "Collection keys are removed automatically when empty, so EXISTS returns 0 afterwards.",
    },
    {
      id: "q-queue-loss",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Workers use `BRPOP queue 0` and occasionally crash mid-job; those jobs are lost. What is the minimal Redis-list fix?",
      options: [
        "Use RPOP instead",
        "Use BLMOVE into a per-worker processing list and LREM after success",
        "Use LINDEX to peek first",
        "Increase the timeout",
      ],
      answer: 1,
      explanation: "BLMOVE atomically keeps the job in a processing list until the worker acknowledges it, so a reaper can requeue it after a crash.",
    },
    {
      id: "q-encoding",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about encodings are true? (Select all that apply)",
      options: [
        "Small hashes are stored as a listpack",
        "A hash converts back to a listpack automatically when it shrinks",
        "A set of small integers can be stored as an intset",
        "Lists are stored as a quicklist of listpack nodes",
      ],
      answers: [0, 2, 3],
      explanation: "Conversion to the larger encoding is one-way while the key exists; the other statements are true.",
    },
  ],

  recap: [
    "Hashes store objects with independently and atomically updatable fields; Redis 7.4 adds per-field TTL.",
    "Lists are O(1) at both ends: queues, stacks, capped feeds (LPUSH + LTRIM) and blocking pops.",
    "Sets provide uniqueness, O(1) membership and server-side union/intersection/difference.",
    "Small collections use compact listpack/intset encodings that convert one-way to hash tables/quicklists.",
    "Avoid O(N) commands on big collections; iterate with *SCAN.",
  ],

  flashcards: [
    { id: "fc-hash", kind: "definition", front: "Redis hash", back: "A key holding field → value pairs; fields can be read, written and incremented individually." },
    { id: "fc-capped", kind: "syntax", front: "Keep only the newest 100 items in a list?", back: "`LPUSH key item` then `LTRIM key 0 99`." },
    { id: "fc-sadd", kind: "concept", front: "How do you get an atomic first-time check with sets?", back: "`SADD` returns 1 if the member was added, 0 if it was already there." },
    { id: "fc-blmove", kind: "interview", front: "Reliable list-based queue?", back: "`BLMOVE queue processing:w1 ...`, process, then `LREM processing:w1 1 job`; reap stuck jobs." },
  ],

  references: [
    { label: "Redis docs: Hashes", url: "https://redis.io/docs/latest/develop/data-types/hashes/" },
    { label: "Redis docs: Lists", url: "https://redis.io/docs/latest/develop/data-types/lists/" },
    { label: "Redis docs: Sets", url: "https://redis.io/docs/latest/develop/data-types/sets/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 5: Sorted sets and specialised types                                */
/* -------------------------------------------------------------------------- */

const sortedSetsAndSpecial: Lesson = {
  slug: "sorted-sets-bitmaps-hyperloglog-geo-json",
  title: "Sorted Sets, Bitmaps, HyperLogLog, Geospatial and JSON",
  level: "intermediate",
  minutes: 45,
  summary: "Build leaderboards and time-ordered indexes with sorted sets, count users with bitmaps, estimate cardinality with HyperLogLog, search by location with geo commands and store documents with Redis JSON.",
  objectives: [
    "Model rankings, priority queues and time-based indexes with sorted sets",
    "Use bitmaps for compact per-user boolean flags and retention analysis",
    "Estimate unique counts with HyperLogLog and explain its error bound",
    "Run radius searches with GEOADD/GEOSEARCH and store nested documents with JSON.SET",
  ],
  keyConcepts: ["Sorted set (score + member)", "Skiplist", "ZADD options (NX, XX, GT, LT)", "Rank and range queries", "Bitmap (SETBIT/BITCOUNT/BITOP)", "HyperLogLog (PFADD/PFCOUNT)", "Geohash", "GEOSEARCH", "Redis JSON (JSONPath)"],

  what: `A **sorted set** (zset) is a set where every unique member has a floating-point **score**, and members are kept ordered by score (ties broken lexicographically by member). You can ask "what is Ada's rank?", "who are the top 10?" or "which members have scores between t1 and t2?" in O(log N).

Redis also offers specialised types built on strings and sorted sets:

- **Bitmaps**: a string treated as an array of bits; one bit per user per day is 1.5 MB for 12 million users.
- **HyperLogLog**: a probabilistic counter of distinct elements that uses at most **12 KB** per key with ~0.81% standard error.
- **Geospatial indexes**: sorted sets whose scores encode a 52-bit geohash, with commands for distance and radius search.
- **JSON** documents with JSONPath access, built into Redis 8 (previously the RedisJSON module in Redis Stack).`,

  why: `These types solve problems that are expensive in a relational database at high request rates:

- **Leaderboards**: "rank among 10 million players" requires \`COUNT(*) WHERE score > x\` in SQL; \`ZREVRANK\` answers in microseconds.
- **Time-windowed indexes**: "sessions idle for 30 minutes", "scheduled jobs due now", "sliding window rate limit" are sorted sets scored by timestamp.
- **Analytics at scale**: daily active users via \`BITCOUNT\`; unique visitors per page via HyperLogLog without storing every visitor ID.
- **Proximity**: "drivers within 3 km" via \`GEOSEARCH\`.
- **Documents**: atomic updates of one nested field (\`JSON.NUMINCRBY cart $.total 10\`) without rewriting the whole blob.`,

  how: `**Sorted sets** use two structures together once they exceed \`zset-max-listpack-entries\` (128) or a member longer than \`zset-max-listpack-value\` (64 bytes): a **hash table** member → score (O(1) \`ZSCORE\`) and a **skiplist** ordered by (score, member). A skiplist is a linked list with extra randomly-assigned "express lane" levels; each node also records the span of each link, so Redis can compute a **rank** while descending, giving O(log N) \`ZRANK\` and range queries. Small zsets are a listpack of (member, score) pairs kept in order.

**Bitmaps** are plain strings: \`SETBIT key offset 1\` grows the string as needed (max 2^32 bits = 512 MB). \`BITCOUNT\` uses population-count tricks, \`BITOP AND/OR/XOR/NOT\` combine bitmaps.

**HyperLogLog** hashes each element, uses the first 14 bits to pick one of 16,384 registers and stores in that register the longest run of leading zeros seen in the remaining bits. Rare long runs imply many distinct elements; a harmonic mean across registers gives the estimate. Small counts use a sparse encoding, large ones a 12 KB dense array.

**Geo** commands convert longitude/latitude into a 52-bit interleaved geohash used as the score, so nearby points have nearby scores; \`GEOSEARCH\` scans the geohash boxes covering the radius and filters by exact (haversine) distance.`,

  subtopics: [
    {
      title: "Sorted set commands and options",
      body: `- \`ZADD key [NX|XX] [GT|LT] [CH] [INCR] score member ...\`: \`NX\` add only new, \`XX\` update only existing, \`GT\`/\`LT\` update only if the new score is greater/less (perfect for "best score ever"), \`CH\` return the number changed.
- \`ZINCRBY key delta member\` returns the new score.
- \`ZRANGE key start stop [BYSCORE|BYLEX] [REV] [LIMIT offset count] [WITHSCORES]\` (Redis 6.2 unified form; \`ZREVRANGE\` and \`ZRANGEBYSCORE\` still work).
- \`ZRANK\`/\`ZREVRANK key member [WITHSCORE]\` (WITHSCORE in 7.2+), \`ZSCORE\`, \`ZMSCORE\`, \`ZCARD\`, \`ZCOUNT key min max\`.
- \`ZPOPMIN\`/\`ZPOPMAX\`/\`BZPOPMIN\` turn a zset into a **priority queue**; \`ZREMRANGEBYSCORE\` trims old entries in time-scored sets.
- Score ranges use \`(\` for exclusive bounds and \`-inf\`/\`+inf\`.

Equal scores are ordered lexicographically by member; with \`REV\` that order is reversed too.`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> ZADD lb 120 ada 95 bob 120 cy
(integer) 3
127.0.0.1:6379> ZINCRBY lb 10 bob
"105"
127.0.0.1:6379> ZRANGE lb 0 -1 REV WITHSCORES
1) "cy"
2) "120"
3) "ada"
4) "120"
5) "bob"
6) "105"
127.0.0.1:6379> ZREVRANK lb ada
(integer) 1
127.0.0.1:6379> ZADD lb GT 100 ada
(integer) 0
127.0.0.1:6379> ZRANGE lb 100 110 BYSCORE
1) "bob"`,
      },
    },
    {
      title: "Bitmaps for per-user flags and retention",
      body: `Map each user to an integer ID and set bit *id* in a per-day key: \`SETBIT active:2026-12-08 4211 1\`. \`BITCOUNT active:2026-12-08\` is that day's active users; \`BITOP AND retained active:2026-12-01 active:2026-12-08\` then \`BITCOUNT retained\` gives users active on both days. Bitmaps are dense: if IDs are sparse (e.g. random 64-bit IDs) the string becomes huge and mostly zeros, so use sequential IDs or a set/HyperLogLog instead. \`BITFIELD\` reads and writes multi-bit integers at arbitrary offsets (packed counters).`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> SETBIT active:d1 5 1
(integer) 0
127.0.0.1:6379> SETBIT active:d1 9 1
(integer) 0
127.0.0.1:6379> SETBIT active:d2 9 1
(integer) 0
127.0.0.1:6379> BITCOUNT active:d1
(integer) 2
127.0.0.1:6379> BITOP AND both active:d1 active:d2
(integer) 2
127.0.0.1:6379> BITCOUNT both
(integer) 1`,
      },
    },
    {
      title: "HyperLogLog: unique counts in 12 KB",
      body: `\`PFADD key element...\` returns 1 if the internal registers changed (the estimate may have changed). \`PFCOUNT key\` returns the estimate; with several keys it returns the cardinality of their **union**. \`PFMERGE dest src...\` merges sketches, so you can keep per-hour HLLs and merge them into per-day counts. You cannot list or remove members: it only answers "how many distinct". Standard error is 0.81%, so a true count of 1,000,000 typically reads within about ±8,100.`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> PFADD visitors:home u1 u2 u3 u1
(integer) 1
127.0.0.1:6379> PFADD visitors:home u2
(integer) 0
127.0.0.1:6379> PFCOUNT visitors:home
(integer) 3
127.0.0.1:6379> PFADD visitors:pricing u3 u4
(integer) 1
127.0.0.1:6379> PFCOUNT visitors:home visitors:pricing
(integer) 4`,
      },
    },
    {
      title: "Geospatial indexes",
      body: `\`GEOADD key lon lat member\` (longitude first!), \`GEODIST key a b km\`, \`GEOPOS\`, and \`GEOSEARCH key FROMMEMBER m | FROMLONLAT lon lat BYRADIUS r unit | BYBOX w h unit [ASC] [COUNT n] [WITHDIST]\` (6.2+, replaces \`GEORADIUS\`). Because the data is a sorted set you can also \`ZREM\` members and combine with other zset commands. Distances assume a spherical Earth (radius 6372797.560856 m), accurate enough for "nearby" features but not for surveying.`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> GEOADD cities -0.1276 51.5072 london 2.3522 48.8566 paris 13.405 52.52 berlin
(integer) 3
127.0.0.1:6379> GEODIST cities london paris km
"343.5..."
127.0.0.1:6379> GEOSEARCH cities FROMMEMBER london BYRADIUS 500 km ASC WITHDIST
1) 1) "london"
   2) "0.0000"
2) 1) "paris"
   2) "343.5..."`,
      },
    },
    {
      title: "JSON documents",
      body: `Redis 8 ships the JSON data type in core (earlier: the RedisJSON module / Redis Stack; Valkey offers the separate \`valkey-json\` module). Documents are stored as a parsed tree, so \`JSON.GET doc $.items[0].qty\`, \`JSON.SET doc $.status '"paid"'\` and \`JSON.NUMINCRBY doc $.total 15\` read or modify a path in place, atomically, without transferring the document. Combined with the query engine (\`FT.CREATE ... ON JSON\`) you can index fields for secondary-index search. Use JSON when documents are nested and partially updated; use a hash when they are flat.`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> JSON.SET cart:42 $ '{"items":[{"sku":"a","qty":1}],"total":10}'
OK
127.0.0.1:6379> JSON.NUMINCRBY cart:42 $.items[0].qty 2
"[3]"
127.0.0.1:6379> JSON.ARRAPPEND cart:42 $.items '{"sku":"b","qty":1}'
1) (integer) 2
127.0.0.1:6379> JSON.GET cart:42 $.items[*].sku
"[\\"a\\",\\"b\\"]"`,
      },
    },
  ],

  syntax: {
    body: "Signature summary for the types in this lesson:",
    code: {
      language: "bash",
      code: `ZADD key [NX|XX] [GT|LT] [CH] [INCR] score member [score member ...]
ZINCRBY key increment member
ZRANGE key start stop [BYSCORE|BYLEX] [REV] [LIMIT offset count] [WITHSCORES]
ZRANK / ZREVRANK key member [WITHSCORE]
ZSCORE key member | ZCARD key | ZCOUNT key min max
ZREMRANGEBYSCORE key min max | ZPOPMIN key [count] | BZPOPMIN key timeout
ZUNIONSTORE / ZINTERSTORE dest numkeys key ... [WEIGHTS w ...] [AGGREGATE SUM|MIN|MAX]

SETBIT key offset 0|1 | GETBIT key offset | BITCOUNT key [start end [BYTE|BIT]]
BITOP AND|OR|XOR|NOT dest key ... | BITPOS key bit | BITFIELD key ...

PFADD key element ... | PFCOUNT key ... | PFMERGE dest src ...

GEOADD key [NX|XX] [CH] lon lat member ...
GEOSEARCH key FROMMEMBER m|FROMLONLAT lon lat BYRADIUS r m|km|ft|mi|BYBOX w h unit [ASC|DESC] [COUNT n [ANY]] [WITHDIST] [WITHCOORD]

JSON.SET key path value [NX|XX] | JSON.GET key [path ...] | JSON.DEL key path
JSON.NUMINCRBY key path n | JSON.ARRAPPEND key path value ... | JSON.MGET key ... path`,
    },
  },

  examples: [
    {
      id: "zset-ordering",
      title: "Sorted-set ordering, ties and rank",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Order members like Redis: by score, then lexicographically by member.
const scores = { ada: 120, bob: 105, cy: 120, dee: 90 };
const cmp = ([ma, sa], [mb, sb]) => sa - sb || (ma < mb ? -1 : ma > mb ? 1 : 0);

const asc = Object.entries(scores).sort(cmp);
const desc = [...asc].reverse(); // REV reverses the tie order too

console.log("ZRANGE 0 -1:", asc.map(([m]) => m).join(" "));
console.log("ZRANGE 0 -1 REV:", desc.map(([m]) => m).join(" "));
console.log("ZREVRANK ada:", desc.findIndex(([m]) => m === "ada"));
console.log("ZCOUNT 100 120:", asc.filter(([, s]) => s >= 100 && s <= 120).length);`,
      expectedOutput: `ZRANGE 0 -1: dee bob ada cy
ZRANGE 0 -1 REV: cy ada bob dee
ZREVRANK ada: 1
ZCOUNT 100 120: 3`,
      explanation: "Ties (ada and cy at 120) are ordered by member bytes, and `REV` reverses that as well, so cy ranks above ada in a descending leaderboard. If you need \"first to reach the score ranks higher\", encode a tie-breaker into the score, e.g. `score * 1e10 + (MAX_TS - achievedAt)`, staying within the 53-bit integer precision of a double.",
    },
    {
      id: "sliding-time-index",
      title: "Time-scored sorted set: online users in the last 5 minutes",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// ZADD online <timestamp> <user> on every request;
// ZREMRANGEBYSCORE online -inf (now - 300000) to evict stale users.
const online = new Map(); // member -> score (ms)

function seen(user, now) { online.set(user, now); }       // ZADD (updates score)
function prune(now, windowMs) {                           // ZREMRANGEBYSCORE
  let removed = 0;
  for (const [u, t] of online) if (t < now - windowMs) { online.delete(u); removed++; }
  return removed;
}

seen("ada", 0);
seen("bob", 20000);
seen("ada", 200000); // ada active again: score moves forward
seen("cy", 250000);

const now = 330000;
console.log("removed:", prune(now, 300000));
console.log("online:", [...online.keys()].sort(), "count:", online.size); // ZCARD`,
      expectedOutput: `removed: 1
online: [ 'ada', 'cy' ] count: 2`,
      explanation: "The cutoff is 330000 - 300000 = 30000. Because `ZADD` *updates* an existing member's score, ada's first visit at 0 was replaced by 200000, so only bob (last seen at 20000) falls below the cutoff and is removed. Each member appears once with its latest timestamp, which is what makes a time-scored sorted set a natural presence index. The same pattern powers sliding-window rate limiters (Module 4) and session-expiry indexes.",
    },
    {
      id: "geo-distance",
      title: "Haversine distance the way GEODIST computes it",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const EARTH_RADIUS_M = 6372797.560856; // the constant Redis uses
const rad = (d) => (d * Math.PI) / 180;

function geodist(lon1, lat1, lon2, lat2) {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

const cities = { london: [-0.1276, 51.5072], paris: [2.3522, 48.8566], berlin: [13.405, 52.52], madrid: [-3.7038, 40.4168] };
const [lon, lat] = cities.london;

// GEOSEARCH cities FROMMEMBER london BYRADIUS 1000 km ASC WITHDIST
const hits = Object.entries(cities)
  .map(([name, [x, y]]) => [name, geodist(lon, lat, x, y) / 1000])
  .filter(([, km]) => km <= 1000)
  .sort((a, b) => a[1] - b[1]);
for (const [name, km] of hits) console.log(name, km.toFixed(1));`,
      expectedOutput: `london 0.0
paris 343.6
berlin 931.8`,
      explanation: "Redis first narrows candidates with geohash boxes (cheap sorted-set range scans), then applies exactly this haversine filter. Madrid (~1264 km) is outside the radius. Because coordinates are stored as a 52-bit geohash, `GEOPOS` returns values that differ from the input by a tiny amount, and distances can differ from this full-precision calculation in the last decimals.",
    },
    {
      id: "leaderboard-real-world",
      title: "Real-world: a game leaderboard service",
      level: "real-world",
      language: "javascript",
      code: `// node-redis v4+
const KEY = "lb:season:12";

export async function recordScore(redis, playerId, points) {
  // Keep each player's best score only (ZADD GT, Redis 6.2+).
  await redis.zAdd(KEY, { score: points, value: playerId }, { GT: true });
}

export async function top(redis, n = 10) {
  return redis.zRangeWithScores(KEY, 0, n - 1, { REV: true });
}

export async function around(redis, playerId, radius = 2) {
  const rank = await redis.zRevRank(KEY, playerId);
  if (rank === null) return [];
  const start = Math.max(rank - radius, 0);
  return redis.zRangeWithScores(KEY, start, rank + radius, { REV: true });
}`,
      explanation: "Three O(log N) operations power a full leaderboard: update best score, top N, and the neighbourhood around a player. Seasonal keys (`lb:season:12`) let you archive or expire old boards; for global boards with heavy write rates, shard by region and merge with `ZUNIONSTORE` periodically.",
    },
  ],

  internals: `### Skiplist with spans

Each zset node holds the member, score, a backward pointer and a level array of (forward pointer, span). The level of a new node is random (each extra level with probability 1/4, capped at 32). Searching starts at the top level and moves right while the next node is smaller, then down: expected O(log N). Summing spans while descending yields the rank, which is why \`ZRANK\` is O(log N) rather than O(N). Redis chose a skiplist over a balanced tree because it is simpler, supports range iteration naturally and performs comparably.

### HyperLogLog encoding

A dense HLL is 16,384 six-bit registers = 12,288 bytes plus a header. The sparse encoding run-length-encodes zero registers and is used until \`hll-sparse-max-bytes\` (3000) is exceeded. The value is stored as a regular string starting with \`HYLL\`, so you can \`GET\` it and \`SET\` it elsewhere. Estimation uses a bias-corrected algorithm for small and large ranges.

### Geohash

Longitude and latitude are each quantised to 26 bits and interleaved into a 52-bit integer, which fits exactly in a double's mantissa, so it can be a sorted-set score without loss. A radius search computes the 9 geohash cells (centre + neighbours) at a precision that covers the radius and runs a range scan per cell.

### JSON

The Redis 8 JSON type stores a parsed tree (not text). Path operations navigate the tree and modify nodes in place; \`JSON.GET\` serialises on the way out. Memory overhead per node is higher than a flat hash, so very large numbers of tiny documents are better served by hashes.`,

  mistakes: [
    {
      title: "Passing latitude before longitude to GEOADD",
      explanation: "Geo commands take longitude first. Swapping them puts London in the Indian Ocean or produces an out-of-range error for latitudes beyond ±85.05112878.",
      wrong: { language: "bash", code: `GEOADD shops 51.5072 -0.1276 london-store` },
      right: { language: "bash", code: `GEOADD shops -0.1276 51.5072 london-store` },
    },
    {
      title: "Using bitmaps with sparse, huge IDs",
      explanation: "`SETBIT key 9000000000 1` allocates a string over 1 GB long (or errors past 2^32 bits). Bitmaps only make sense for dense, sequential integer IDs.",
    },
    {
      title: "Expecting exact counts or membership from HyperLogLog",
      explanation: "PFCOUNT is an estimate (±0.81% standard error) and you cannot ask whether a specific user was counted. Use a set when you need exact counts or membership.",
    },
    {
      title: "Storing unbounded history in a time-scored sorted set",
      explanation: "Without pruning, a zset scored by time grows forever. Pair every ZADD with ZREMRANGEBYSCORE (or ZREMRANGEBYRANK) in the same pipeline/script, and set a key TTL.",
      wrong: { language: "bash", code: `ZADD events:user:1 1733650000000 evt-981` },
      right: { language: "bash", code: `ZADD events:user:1 1733650000000 evt-981\nZREMRANGEBYSCORE events:user:1 -inf 1733563600000\nEXPIRE events:user:1 86400` },
    },
  ],

  bestPractices: [
    "Use `ZADD GT` for \"best score\" boards and encode tie-breakers into the score when ties must be ordered by time.",
    "Bound time-scored sorted sets with ZREMRANGEBYSCORE and a key TTL.",
    "Use HyperLogLog for large approximate distinct counts and PFMERGE to roll up time buckets.",
    "Use bitmaps only with dense integer IDs; otherwise prefer sets or HLL.",
    "Choose JSON for nested, partially updated documents and hashes for flat objects; index JSON with the query engine when you need secondary lookups.",
  ],

  interview: [
    {
      question: "How are sorted sets implemented and why is ZRANK O(log N)?",
      answer: "Large zsets use a hash table (member → score) plus a skiplist ordered by (score, member). Each skiplist link stores its span (how many nodes it skips), so while descending from the top level Redis sums spans to compute the rank in O(log N). Small zsets use a sorted listpack.",
      level: "advanced",
    },
    {
      question: "How would you count unique daily visitors for 10,000 pages cheaply?",
      answer: "One HyperLogLog per page per day: PFADD visitors:<page>:<date> <userId>. Each uses at most 12 KB (much less when sparse) regardless of traffic, PFCOUNT gives ~0.81% error, and PFMERGE combines days into weeks. If exact counts or membership are required, use sets at a much higher memory cost.",
      level: "intermediate",
    },
    {
      question: "Design a 'drivers near me' feature with Redis.",
      answer: "Drivers send location updates: GEOADD drivers:<city> lon lat driverId (plus a ZADD of last-seen timestamp in a separate zset to remove stale drivers). Riders query GEOSEARCH drivers:<city> FROMLONLAT lon lat BYRADIUS 3 km ASC COUNT 20 WITHDIST. Shard keys by city or region to limit set size and spread load.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "leaderboard",
      title: "Leaderboard with Redis sorted-set semantics",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`createLeaderboard()\` returning:

- \`zadd(member, score, { gt } = {})\` → 1 if the member is new, else 0. With \`gt: true\`, an existing member's score is updated only if the new score is greater.
- \`zincrby(member, delta)\` → new score.
- \`top(n)\` → array of \`[member, score]\` for the n highest, ordered like \`ZRANGE 0 n-1 REV\` (score desc; equal scores by member in **descending** lexicographic order).
- \`revrank(member)\` → 0-based rank in that order, or \`null\`.`,
      requirements: ["Members are unique", "GT only raises scores", "Ordering matches ZRANGE ... REV exactly", "revrank returns null for unknown members"],
      input: `const lb = createLeaderboard(); lb.zadd("ada", 10); lb.zadd("bob", 10); lb.top(2)`,
      expectedOutput: `[ [ 'bob', 10 ], [ 'ada', 10 ] ]`,
      starter: `function createLeaderboard() {
  const scores = new Map();
  return {
    zadd(member, score) { scores.set(member, score); return 1; },
    zincrby(member, delta) { return 0; },
    top(n) { return []; },
    revrank(member) { return null; },
  };
}
`,
      hints: [
        "Keep a `Map` member → score. For `gt`, skip the update when `score <= current`.",
        "Write `ordered()` that sorts entries by `b[1] - a[1]`, then by member descending (`a[0] < b[0] ? 1 : -1`).",
        "`revrank` is `ordered().findIndex(...)`, mapped to `null` when it is -1.",
      ],
      tests: [
        { description: "zadd returns 1 for new, 0 for existing", call: `(() => { const lb = createLeaderboard(); return [lb.zadd("a", 1), lb.zadd("a", 5)]; })()`, expected: [1, 0] },
        { description: "top orders by score desc", call: `(() => { const lb = createLeaderboard(); lb.zadd("a", 1); lb.zadd("b", 3); lb.zadd("c", 2); return lb.top(2); })()`, expected: [["b", 3], ["c", 2]] },
        { description: "ties in reverse lexicographic order", call: `(() => { const lb = createLeaderboard(); lb.zadd("ada", 10); lb.zadd("cy", 10); lb.zadd("bob", 10); return lb.top(3).map(e => e[0]); })()`, expected: ["cy", "bob", "ada"] },
        { description: "GT only raises", call: `(() => { const lb = createLeaderboard(); lb.zadd("a", 50); lb.zadd("a", 40, { gt: true }); const x = lb.top(1)[0][1]; lb.zadd("a", 70, { gt: true }); return [x, lb.top(1)[0][1]]; })()`, expected: [50, 70] },
        { description: "zincrby and revrank", call: `(() => { const lb = createLeaderboard(); lb.zadd("a", 5); lb.zadd("b", 7); const s = lb.zincrby("a", 3); return [s, lb.revrank("a"), lb.revrank("b"), lb.revrank("zz")]; })()`, expected: [8, 0, 1, null] },
        { description: "zincrby creates missing members", call: `(() => { const lb = createLeaderboard(); return [lb.zincrby("new", 4), lb.top(5)]; })()`, expected: [4, [["new", 4]]], hidden: true },
      ],
      solution: `function createLeaderboard() {
  const scores = new Map();
  const ordered = () =>
    [...scores].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0));
  return {
    zadd(member, score, { gt } = {}) {
      const exists = scores.has(member);
      if (exists && gt && score <= scores.get(member)) return 0;
      scores.set(member, score);
      return exists ? 0 : 1;
    },
    zincrby(member, delta) {
      const next = (scores.get(member) ?? 0) + delta;
      scores.set(member, next);
      return next;
    },
    top(n) {
      return ordered().slice(0, n);
    },
    revrank(member) {
      const i = ordered().findIndex(([m]) => m === member);
      return i === -1 ? null : i;
    },
  };
}`,
      explanation: "The model sorts on each query (O(N log N)), which is fine for learning; Redis keeps the order permanently in a skiplist so `top` and `revrank` are O(log N + n). The tie-break rule matters: equal scores are ordered by member bytes, and REV flips that too, which surprises people who expect insertion order.",
    },
    {
      kind: "code",
      id: "bitmap-retention",
      title: "Daily active users and retention with bitmaps",
      difficulty: "medium",
      language: "javascript",
      prompt: "Model bitmaps as arrays of 0/1 (index = user ID). Implement `setbit(bitmap, offset, value)` that grows the array with zeros as needed and returns the **previous** bit (0 if beyond the end), `bitcount(bitmap)`, and `bitopAnd(a, b)` that returns a new bitmap whose length is the longer of the two (missing bits count as 0). Then implement `retention(day1, day2)` returning `{ day1: n1, retained: n }` where `n` is users active on both days.",
      requirements: ["setbit returns the old bit and grows the array", "bitopAnd pads the shorter bitmap with zeros", "retention uses bitopAnd + bitcount"],
      input: `const d1 = []; setbit(d1, 3, 1); setbit(d1, 7, 1); const d2 = []; setbit(d2, 7, 1); retention(d1, d2)`,
      expectedOutput: `{ day1: 2, retained: 1 }`,
      starter: `function setbit(bitmap, offset, value) { bitmap[offset] = value; return 0; }
function bitcount(bitmap) { return 0; }
function bitopAnd(a, b) { return []; }
function retention(day1, day2) { return { day1: 0, retained: 0 }; }
`,
      hints: [
        "In setbit, `while (bitmap.length <= offset) bitmap.push(0);` but read the old value first.",
        "bitcount: `bitmap.reduce((s, b) => s + b, 0)`.",
        "bitopAnd: loop to `Math.max(a.length, b.length)` and use `(a[i] ?? 0) & (b[i] ?? 0)`.",
      ],
      tests: [
        { description: "setbit returns previous value", call: `(() => { const b = []; return [setbit(b, 2, 1), setbit(b, 2, 1), setbit(b, 2, 0), b]; })()`, expected: [0, 1, 1, [0, 0, 0]] },
        { description: "bitcount", call: `bitcount([1, 0, 1, 1])`, expected: 3 },
        { description: "bitopAnd pads", call: `bitopAnd([1, 1, 0], [1, 0, 0, 1, 1])`, expected: [1, 0, 0, 0, 0] },
        { description: "retention", call: `(() => { const d1 = []; setbit(d1, 3, 1); setbit(d1, 7, 1); setbit(d1, 9, 1); const d2 = []; setbit(d2, 7, 1); setbit(d2, 9, 1); setbit(d2, 12, 1); return retention(d1, d2); })()`, expected: { day1: 3, retained: 2 } },
      ],
      solution: `function setbit(bitmap, offset, value) {
  const previous = bitmap[offset] ?? 0;
  while (bitmap.length <= offset) bitmap.push(0);
  bitmap[offset] = value;
  return previous;
}

function bitcount(bitmap) {
  return bitmap.reduce((sum, bit) => sum + bit, 0);
}

function bitopAnd(a, b) {
  const len = Math.max(a.length, b.length);
  const out = [];
  for (let i = 0; i < len; i++) out.push((a[i] ?? 0) & (b[i] ?? 0));
  return out;
}

function retention(day1, day2) {
  return { day1: bitcount(day1), retained: bitcount(bitopAnd(day1, day2)) };
}`,
      explanation: "This mirrors Redis exactly: SETBIT returns the old bit and zero-extends the string, BITOP treats missing bytes as zeros and produces a result as long as the longest input, and BITCOUNT is a population count. In Redis each bit really is one bit, so 10 million users cost 1.25 MB per day.",
    },
  ],

  quiz: [
    {
      id: "q-zrevrank",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `ZREVRANK lb bob` return?",
      code: { language: "bash", code: `ZADD lb 50 ada 80 bob 80 cy 20 dee` },
      options: ["0", "1", "2", "(nil)"],
      answer: 1,
      explanation: "Descending order: cy (80, ties reversed lexicographically), bob (80), ada, dee. bob is at rank 1.",
    },
    {
      id: "q-hll-size",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the maximum memory a single HyperLogLog key uses?",
      options: ["About 12 KB", "Proportional to the number of distinct elements", "1 MB", "64 bytes"],
      answer: 0,
      explanation: "Dense HLLs use 16,384 six-bit registers ≈ 12 KB regardless of cardinality.",
    },
    {
      id: "q-geo-order",
      format: "boolean",
      category: "bug",
      difficulty: "easy",
      prompt: "`GEOADD places 48.8566 2.3522 paris` stores Paris correctly.",
      answer: false,
      explanation: "Longitude comes first: `GEOADD places 2.3522 48.8566 paris`.",
    },
    {
      id: "q-structure-choice",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You must show each user's rank among 5 million players and update scores thousands of times per second. Which structure?",
      options: ["A hash of player → score", "A list sorted by the application", "A sorted set", "A HyperLogLog"],
      answer: 2,
      explanation: "Sorted sets maintain order on every update and answer rank queries in O(log N).",
    },
    {
      id: "q-zadd-gt",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which ZADD flag updates an existing member only when the new score is higher than the current one?",
      accepted: ["GT"],
      explanation: "`ZADD key GT score member` (Redis 6.2+) never lowers an existing score; new members are still added.",
    },
  ],

  recap: [
    "Sorted sets keep members ordered by score (ties by member) using a hash table + skiplist: O(log N) inserts, ranks and ranges.",
    "Time-scored sorted sets power sliding windows, schedulers and presence; always prune them.",
    "Bitmaps store dense per-ID flags compactly; BITOP + BITCOUNT give cohort analytics.",
    "HyperLogLog estimates distinct counts in ≤12 KB with ~0.81% error; PFMERGE combines sketches.",
    "Geo indexes are sorted sets of 52-bit geohashes; JSON (core in Redis 8) supports atomic path updates.",
  ],

  flashcards: [
    { id: "fc-zset", kind: "definition", front: "Sorted set", back: "Unique members each with a score, kept ordered by (score, member); skiplist + hash table." },
    { id: "fc-hll", kind: "concept", front: "HyperLogLog error and size?", back: "~0.81% standard error, at most ~12 KB per key; counts only, no membership." },
    { id: "fc-geo", kind: "mistake", front: "Argument order for GEOADD?", back: "Longitude, then latitude, then member." },
    { id: "fc-bitop", kind: "syntax", front: "Users active on both day1 and day2?", back: "`BITOP AND both active:day1 active:day2` then `BITCOUNT both`." },
    { id: "fc-ties", kind: "interview", front: "How are equal scores ordered in a sorted set?", back: "Lexicographically by member; REV queries reverse that order too." },
  ],

  references: [
    { label: "Redis docs: Sorted sets", url: "https://redis.io/docs/latest/develop/data-types/sorted-sets/" },
    { label: "Redis docs: Bitmaps", url: "https://redis.io/docs/latest/develop/data-types/bitmaps/" },
    { label: "Redis docs: HyperLogLog", url: "https://redis.io/docs/latest/develop/data-types/probabilistic/hyperloglogs/" },
    { label: "Redis docs: Geospatial", url: "https://redis.io/docs/latest/develop/data-types/geospatial/" },
    { label: "Redis docs: JSON", url: "https://redis.io/docs/latest/develop/data-types/json/" },
  ],
};

const dataStructures: Module = {
  slug: "redis-data-structures",
  title: "Redis Data Structures",
  level: "beginner",
  introduction: `Redis is valuable because of its data types: each one turns a common application problem into a single, fast, atomic server-side command. This module covers hashes, lists and sets for objects, queues and memberships, then sorted sets for rankings and time indexes, and the specialised bitmap, HyperLogLog, geospatial and JSON types. For each you will learn the commands, their complexity, the memory encodings behind them and the access patterns they fit.`,
  objectives: [
    "Select the right Redis type from an access pattern",
    "Use hashes, lists, sets and sorted sets with correct complexity expectations",
    "Apply bitmaps, HyperLogLog, geo and JSON to analytics, proximity and document use cases",
    "Explain compact encodings and when collections convert to larger ones",
  ],
  lessons: [hashesListsSets, sortedSetsAndSpecial],
  quiz: [
    {
      id: "m2-cart",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Several tabs update quantities in the same shopping cart concurrently. Which representation avoids lost updates with plain commands?",
      options: ["A JSON string per cart", "A hash with one field per SKU and HINCRBY", "A list of SKUs", "A HyperLogLog"],
      answer: 1,
      explanation: "HINCRBY updates one field atomically without rewriting the others.",
    },
    {
      id: "m2-latest",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "To keep only the 50 most recent notifications after `LPUSH notif:u1 msg`, run:",
      options: ["LTRIM notif:u1 0 49", "LTRIM notif:u1 0 50", "LTRIM notif:u1 1 50", "LREM notif:u1 50"],
      answer: 0,
      explanation: "LTRIM's stop index is inclusive: 0..49 is 50 elements.",
    },
    {
      id: "m2-unique",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which types can count distinct users? (Select all that apply)",
      options: ["Set (exact)", "HyperLogLog (approximate)", "Bitmap with sequential user IDs (exact)", "List (exact, O(1) dedupe)"],
      answers: [0, 1, 2],
      explanation: "Lists allow duplicates and have no O(1) membership test.",
    },
    {
      id: "m2-encoding",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A hash with 5 short fields is usually stored more compactly than 5 separate string keys.",
      answer: true,
      explanation: "Small hashes use a listpack, avoiding per-key overhead in the keyspace dictionary.",
    },
    {
      id: "m2-rank",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which complexity best describes `ZADD` on a large sorted set?",
      options: ["O(1)", "O(log N)", "O(N)", "O(N log N)"],
      answer: 1,
      explanation: "Insertion into the skiplist is O(log N).",
    },
  ],
  assignment: {
    title: "Design the Redis data model for a social app",
    brief: "Design and prototype (with JavaScript models or a real Redis) the keys and types for a small social app: profiles, follows, a capped home feed, post likes, a weekly leaderboard of most-liked authors, daily active users, unique profile visitors and nearby users.",
    requirements: [
      "Document every key pattern, its type, an example command, its complexity and its TTL/retention policy",
      "Use hashes for profiles, sets for follows/likes, a capped list or zset for feeds and a sorted set for the leaderboard",
      "Use bitmaps or HyperLogLog for DAU and unique visitors, justifying exact vs approximate",
      "Use GEOSEARCH for nearby users",
    ],
    acceptanceCriteria: [
      "No command in the hot path is O(N) on an unbounded collection",
      "Every time-based collection is pruned or expires",
      "A short memory estimate is provided for 1 million users",
    ],
    stretchGoals: ["Store posts as JSON documents and update their like counters with JSON.NUMINCRBY"],
  },
  summary: [
    "Hashes = objects, lists = sequences/queues, sets = uniqueness, sorted sets = order and ranking.",
    "Bitmaps, HyperLogLog, geo and JSON cover analytics, cardinality, proximity and documents.",
    "Complexity and bounded sizes matter more than raw speed on a single-threaded server.",
    "Compact encodings make small collections very memory-efficient.",
  ],
};

export default dataStructures;
