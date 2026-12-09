import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: What Redis is and how it executes commands                       */
/* -------------------------------------------------------------------------- */

const redisArchitecture: Lesson = {
  slug: "redis-architecture",
  title: "What Redis Is: In-Memory Data Structures, the Event Loop and RESP",
  level: "beginner",
  minutes: 30,
  summary: "Understand what Redis is, why it is fast, how a single-threaded event loop executes commands atomically, how clients speak RESP, and where Redis 7/8 and the Valkey fork fit in.",
  objectives: [
    "Explain what an in-memory data structure server is and where it fits next to a primary database",
    "Describe why one command executes atomically on the single command-execution thread",
    "Read and write the RESP wire protocol that every Redis client speaks",
    "Distinguish Redis Open Source 7.x/8.x, Redis Stack modules and the Valkey fork, including the licensing changes",
  ],
  keyConcepts: ["In-memory store", "Data structure server", "Single-threaded command execution", "I/O threads", "RESP2 / RESP3", "Keyspace", "Valkey fork", "Licensing (BSD, RSALv2/SSPLv1, AGPLv3)"],

  what: `**Redis** (REmote DIctionary Server) is an **in-memory data structure server**. A client connects over TCP and sends commands such as \`SET\`, \`INCR\`, \`HSET\`, \`ZADD\` or \`XADD\`; Redis applies them to data held in RAM and replies, usually in well under a millisecond.

Unlike a plain key-value cache that stores opaque blobs, each Redis key holds a **typed value**: a string, hash, list, set, sorted set, stream, bitmap, HyperLogLog, geospatial index or (since Redis 8, built in) a JSON document. The server implements the operations on those types, so "add 10 points to this player and tell me their new rank" is one network round trip instead of read-modify-write in your application.

Redis is used as a **cache**, **session store**, **rate limiter**, **lock service**, **leaderboard**, **job queue** and **message broker**. It can persist to disk (RDB snapshots and an append-only file), but it is designed around the assumption that the working data set fits in memory.`,

  why: `Primary databases such as PostgreSQL are durable and flexible, but every query pays for parsing, planning, buffer management and disk-oriented data structures. Many hot paths need something much cheaper:

- **Latency.** A product page that calls the database 30 times per request is slow; caching those results in Redis turns 5 ms queries into 0.2 ms lookups.
- **Atomic counters and coordination across many app servers.** Ten Node.js instances cannot share an in-process \`Map\`. They can all \`INCR\` the same Redis key, and Redis guarantees each increment is applied exactly once and in order.
- **Specialised structures.** A leaderboard needs "insert with score, get rank" in O(log N); a unique-visitor counter needs approximate cardinality in 12 KB; a queue needs blocking pops. Redis ships these as first-class commands.

Knowing how Redis actually executes commands is what lets you use it safely: you will understand why a single command is atomic, why one slow command stalls every client, and why "GET then SET" from your app is *not* atomic.`,

  how: `A Redis server is one process built around an **event loop** (its own small library, \`ae\`). The loop waits on many client sockets with \`epoll\`/\`kqueue\`, and when data arrives it:

1. **Reads** bytes from the socket into the client's query buffer.
2. **Parses** them as **RESP** (REdis Serialization Protocol) into a command name and arguments.
3. **Looks up** the command in the command table, checks arity, ACL permissions and (in Cluster) key slots.
4. **Executes** the command against the in-memory keyspace: a hash table mapping key strings to typed objects.
5. **Appends** the reply to the client's output buffer and, if persistence or replication is on, propagates the write to the AOF buffer and replica streams.
6. **Writes** replies back to sockets when they become writable.

Step 4 runs on **one main thread**, so commands execute one at a time. That is the source of Redis's simplest guarantee: **every individual command is atomic and isolated**. Nobody can observe a half-applied \`INCR\` or \`LPUSH\`.

Since Redis 6.0, optional **I/O threads** can parallelise steps 1, 2 and 6 (socket reads, parsing and writes), and background threads handle slow housekeeping such as freeing large values (\`UNLINK\`), \`fsync\` and closing files. Command execution itself still happens on the main thread.`,

  subtopics: [
    {
      title: "Why single-threaded execution is fast",
      body: `It sounds like a limitation, but for an in-memory store the bottleneck is usually the network and memory access, not CPU. A single thread avoids locks, context switches and cache-line contention, and an operation on a hash table takes nanoseconds. One Redis instance commonly serves 100k+ simple operations per second per core; pipelining pushes that much higher.

The trade-off: **any slow command blocks every client**. \`KEYS *\` on 50 million keys, \`SMEMBERS\` on a set with a million members, \`DEL\` on a huge hash, or a long Lua script all stall the loop. Production rules such as "use \`SCAN\`, not \`KEYS\`" and "use \`UNLINK\` for big keys" follow directly from this model (see *Production Pitfalls* in Module 6).`,
    },
    {
      title: "RESP: the wire protocol",
      body: `Clients and server speak **RESP**, a simple text-prefixed binary-safe protocol. A command is sent as an **array of bulk strings**: \`*<count>\\r\\n\` followed by \`$<byte length>\\r\\n<bytes>\\r\\n\` for each argument. Replies start with a type byte: \`+\` simple string, \`-\` error, \`:\` integer, \`$\` bulk string (\`$-1\` is nil in RESP2), \`*\` array.

**RESP3** (Redis 6+, opt in with \`HELLO 3\`) adds maps, sets, doubles, booleans, a real null (\`_\`) and **push** messages, which enable client-side caching invalidation and pub/sub on the same connection.`,
      code: {
        language: "text",
        code: `Client sends SET user:1 Ada as:
*3\\r\\n$3\\r\\nSET\\r\\n$6\\r\\nuser:1\\r\\n$3\\r\\nAda\\r\\n

Possible replies:
+OK\\r\\n                 simple string
:42\\r\\n                 integer (e.g. from INCR)
$3\\r\\nAda\\r\\n          bulk string (from GET)
$-1\\r\\n                 nil (RESP2, key missing)
-WRONGTYPE Operation against a key holding the wrong kind of value\\r\\n`,
      },
    },
    {
      title: "The keyspace, databases and key naming",
      body: `All data lives in a **keyspace**: a hash table from key to value object, plus a second table (\`expires\`) holding TTLs for keys that have them. A standalone server has 16 numbered logical databases (\`SELECT 0\`–\`15\`), but they share one thread and one memory limit, and **Redis Cluster supports only database 0**, so treat them as legacy and use key prefixes instead.

Use a consistent, colon-separated naming convention such as \`app:entity:id[:field]\` (\`shop:cart:42\`, \`rl:login:203.0.113.7\`). Keys are binary-safe strings up to 512 MB, but short readable keys save memory and make \`SCAN MATCH shop:cart:*\` and \`--bigkeys\` reports useful.`,
    },
    {
      title: "Redis 7, Redis 8, Redis Stack and Valkey",
      body: `- **Redis 7.0 (2022)** added Functions, sharded pub/sub, multi-part AOF and listpack everywhere; **7.2** finished the listpack migration for small sets; **7.4 (2024)** added per-field hash expiry (\`HEXPIRE\`).
- **Licensing.** Redis was BSD-licensed up to 7.2. In March 2024 Redis Ltd. moved new versions (7.4+) to a dual **RSALv2 / SSPLv1** source-available licence. In response, the Linux Foundation launched **Valkey**, a BSD-licensed fork of Redis 7.2.4 backed by AWS, Google Cloud, Oracle and others; Valkey 8.0 (2024) added multi-threaded I/O improvements and per-slot cluster stats. With **Redis 8.0 (2025)** Redis added **AGPLv3** as a third licence option, making it OSI open source again.
- **Redis 8** also folds the former Redis Stack modules (JSON, the query engine, time series, probabilistic structures such as Bloom filters) into the core "Redis Open Source" distribution, and adds vector sets.

For the core commands in this course (strings, hashes, lists, sets, sorted sets, streams, transactions, Lua, replication, Cluster) Redis 7.2, Redis 8 and Valkey 8 are wire-compatible. Check the docs of the distribution you run for newer extras.`,
    },
  ],

  syntax: {
    body: "Talk to a server with `redis-cli` (or `valkey-cli`). Every line is one command; replies are shown the way `redis-cli` prints them.",
    code: {
      language: "bash",
      code: `$ redis-cli -h localhost -p 6379
127.0.0.1:6379> PING
PONG
127.0.0.1:6379> SET greeting "hello"
OK
127.0.0.1:6379> GET greeting
"hello"
127.0.0.1:6379> TYPE greeting
string
127.0.0.1:6379> INCR greeting
(error) ERR value is not an integer or out of range
127.0.0.1:6379> LPUSH greeting x
(error) WRONGTYPE Operation against a key holding the wrong kind of value
127.0.0.1:6379> INFO server
# Server
redis_version:8.0.2
...`,
    },
  },

  examples: [
    {
      id: "resp-encode",
      title: "Encoding a command as RESP",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Every client library does exactly this before writing to the socket.
function encode(args) {
  let out = "*" + args.length + "\\r\\n";
  for (const arg of args) {
    const s = String(arg);
    out += "$" + new TextEncoder().encode(s).length + "\\r\\n" + s + "\\r\\n";
  }
  return out;
}

const wire = encode(["SET", "user:1", "Ada"]);
// Make the control characters visible:
console.log(JSON.stringify(wire));
console.log("bytes on the wire:", new TextEncoder().encode(wire).length);`,
      expectedOutput: `"*3\\r\\n$3\\r\\nSET\\r\\n$6\\r\\nuser:1\\r\\n$3\\r\\nAda\\r\\n"
bytes on the wire: 34`,
      explanation: "A command is an array (`*3`) of bulk strings, each prefixed with its **byte** length. Because lengths are explicit, values may contain any bytes, including newlines: RESP is binary-safe. Most of the 34 bytes are framing, which is one reason pipelining many small commands into one write matters.",
    },
    {
      id: "atomic-incr-vs-get-set",
      title: "Why INCR is safe but GET-then-SET is not",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A tiny model of the server: commands run one at a time (single thread).
const store = new Map([["views", 0]]);
const server = {
  GET: (k) => store.get(k),
  SET: (k, v) => { store.set(k, v); return "OK"; },
  INCR: (k) => { const v = (store.get(k) ?? 0) + 1; store.set(k, v); return v; },
};

// Two app servers each do read-modify-write with separate commands.
// The server interleaves their commands: A:GET, B:GET, A:SET, B:SET
const a = server.GET("views");
const b = server.GET("views");
server.SET("views", a + 1);
server.SET("views", b + 1);
console.log("GET+SET result:", store.get("views")); // one update lost

store.set("views", 0);
// INCR does read-modify-write inside ONE command, so it cannot interleave.
server.INCR("views");
server.INCR("views");
console.log("INCR result:", store.get("views"));`,
      expectedOutput: `GET+SET result: 1
INCR result: 2`,
      explanation: "Each command is atomic, but a *sequence* of commands from one client can interleave with another client's commands. The lost update happens in your application, not inside Redis. Fix it with a single atomic command (`INCR`, `HINCRBY`, `ZINCRBY`), a Lua script, or `WATCH`/`MULTI`/`EXEC` (lesson 3).",
    },
    {
      id: "slow-command-blocks",
      title: "One slow command delays every client",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Simulated command queue on the single execution thread.
// cost = microseconds of CPU each command needs.
const queue = [
  { client: "A", cmd: "GET user:1", cost: 1 },
  { client: "B", cmd: "KEYS *", cost: 2000000 }, // scans 20M keys (~2s)
  { client: "C", cmd: "GET user:2", cost: 1 },
  { client: "D", cmd: "INCR hits", cost: 1 },
];

let clock = 0;
for (const job of queue) {
  clock += job.cost;
  console.log(job.client, job.cmd.padEnd(10), "finished at", (clock / 1000).toFixed(3), "ms");
}`,
      expectedOutput: `A GET user:1 finished at 0.001 ms
B KEYS *     finished at 2000.001 ms
C GET user:2 finished at 2000.002 ms
D INCR hits  finished at 2000.003 ms`,
      explanation: "Clients C and D sent trivial commands but waited two seconds because the event loop was busy with `KEYS *`. This head-of-line blocking is why `KEYS`, unbounded `SMEMBERS`/`HGETALL`/`LRANGE 0 -1` on big keys, and long Lua scripts are production incidents. `SCAN` does the same work in small increments so other clients interleave.",
    },
    {
      id: "node-client",
      title: "Real-world: connecting from Node.js with node-redis",
      level: "real-world",
      language: "javascript",
      code: `import { createClient } from "redis"; // node-redis v4/v5

const client = createClient({ url: process.env.REDIS_URL ?? "redis://localhost:6379" });
client.on("error", (err) => console.error("Redis error", err)); // never leave this out

await client.connect();

await client.set("greeting", "hello", { EX: 60 }); // SET greeting hello EX 60
const value = await client.get("greeting");          // "hello"
const views = await client.incr("page:home:views");  // atomic counter

console.log(value, views);
await client.quit(); // QUIT flushes pending replies, then closes`,
      explanation: "Client libraries (node-redis, ioredis, redis-py, Jedis, go-redis) encode commands as RESP, keep a persistent connection and auto-pipeline concurrent calls. Always attach an `error` listener: without one, a dropped connection crashes a Node process. Create one client per process and reuse it; do not connect per request.",
    },
  ],

  internals: `### The main loop

\`aeMain\` loops forever: it computes the nearest timer, calls \`epoll_wait\`/\`kevent\`, then runs file events (readable/writable sockets) and time events. The most important time event is \`serverCron\`, which runs \`hz\` times per second (default 10) and handles active key expiry, rehashing, statistics, client timeouts and triggering background saves.

### Objects and encodings

Each value is a \`robj\` with a **type** (string, list, hash, set, zset, stream) and an **encoding** that can change as the value grows: a small hash is a compact **listpack**; past \`hash-max-listpack-entries\` (128) it converts to a real hash table. \`OBJECT ENCODING key\` shows which one you have. These compact encodings are why small collections are so memory-efficient (Module 6).

### Incremental rehashing

The keyspace is a hash table that doubles when full. Instead of rehashing millions of keys at once (which would block), Redis keeps two tables during a resize and moves a few buckets on every operation and in \`serverCron\`. This is a recurring Redis design theme: **do expensive work incrementally so the single thread never stalls.**

### Threads you do have

- **I/O threads** (\`io-threads\` config, Redis 6+; reworked in Redis 8 and Valkey 8): read/parse and write sockets in parallel.
- **bio threads**: \`close()\`, \`fsync()\` for AOF, and lazy freeing (\`UNLINK\`, \`FLUSHALL ASYNC\`, \`lazyfree-lazy-*\` options).
- **fork()ed child**: RDB snapshots and AOF rewrites run in a child process using copy-on-write memory.

> [!NOTE]
> Version details (I/O thread design, default configs) change between Redis and Valkey releases. The invariant that commands on one instance execute serially, one at a time, holds for all of them.`,

  mistakes: [
    {
      title: "Treating several commands from the app as one atomic operation",
      explanation: "Each command is atomic; a sequence is not. Two app servers doing GET, compute, SET will lose updates. Use a single atomic command, a Lua script or WATCH/MULTI/EXEC.",
      wrong: { language: "javascript", code: `const stock = Number(await redis.get("stock:42"));\nif (stock > 0) await redis.set("stock:42", stock - 1); // two buyers can both see 1` },
      right: { language: "javascript", code: `const left = await redis.decr("stock:42");\nif (left < 0) { await redis.incr("stock:42"); throw new Error("sold out"); }` },
    },
    {
      title: "Using Redis as the only copy of important data without understanding persistence",
      explanation: "With default settings Redis can lose the last seconds of writes on a crash, and a cache with eviction enabled deletes keys by design. Store the source of truth in a durable database unless you have deliberately configured AOF, replication and backups for Redis-as-primary.",
    },
    {
      title: "Opening a new connection per request",
      explanation: "TCP + TLS + AUTH handshakes cost far more than the command. Create one client (or a small pool for blocking commands) at startup and reuse it.",
      wrong: { language: "javascript", code: `app.get("/", async (req, res) => {\n  const c = createClient(); await c.connect();\n  res.send(await c.get("home"));\n  await c.quit();\n});` },
      right: { language: "javascript", code: `const redis = createClient(); await redis.connect(); // once, at startup\napp.get("/", async (req, res) => res.send(await redis.get("home")));` },
    },
    {
      title: "Using numbered databases for isolation",
      explanation: "`SELECT 1` databases share CPU, memory limit and persistence, are not supported in Cluster, and `FLUSHALL` wipes them all. Use key prefixes for namespacing and separate instances for real isolation.",
    },
  ],

  bestPractices: [
    "Adopt a key naming convention (`app:entity:id:field`) and document it; it makes SCAN patterns, ACL key patterns and memory analysis practical.",
    "Keep every command cheap: prefer O(1)/O(log N) commands and bound O(N) ones with COUNT, LIMIT or ranges.",
    "Reuse long-lived client connections and always attach error and reconnect handling.",
    "Decide up front whether Redis is a cache (data can be lost or evicted) or a primary store (needs AOF, replicas, backups), and configure it accordingly.",
    "Pin the server flavour and version (Redis 7.2, Redis 8.x, Valkey 8.x) in infrastructure code and read release notes for licence and behaviour changes.",
  ],

  interview: [
    {
      question: "Redis is single-threaded. How can it be so fast?",
      answer: "Data lives in RAM in purpose-built structures, so most commands cost nanoseconds to microseconds of CPU. One thread avoids locking and context switches; an event loop multiplexes thousands of sockets with epoll. The real limits are network round trips and memory bandwidth, which pipelining and I/O threads (Redis 6+) address. Command execution remains serial, which also gives per-command atomicity for free.",
      level: "beginner",
    },
    {
      question: "Is a single Redis command atomic? Is a sequence of commands atomic?",
      answer: "A single command is atomic and isolated because commands execute one at a time on the main thread. A sequence is not: other clients' commands can run in between. For multi-step atomicity use MULTI/EXEC (with WATCH for optimistic checks), a Lua script/Function, or redesign around a single atomic command.",
      level: "intermediate",
    },
    {
      question: "What is Valkey and why does it exist?",
      answer: "Valkey is a Linux Foundation fork of Redis 7.2.4, created in 2024 after Redis Ltd. switched new Redis releases from BSD to the source-available RSALv2/SSPLv1 licences. Valkey stays BSD-licensed and is backed by major cloud providers; it is protocol-compatible for core commands. Redis 8 later added AGPLv3 as an option. In practice you choose based on licence requirements, managed-service availability and the newer features each project adds.",
      level: "intermediate",
    },
    {
      question: "What are I/O threads, and do they make Redis multi-threaded?",
      answer: "I/O threads (io-threads, Redis 6+) parallelise reading, parsing and writing client sockets, which helps when network handling dominates. Command execution against the keyspace still happens on one main thread, so atomicity guarantees and the 'one slow command blocks everyone' property are unchanged.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resp-encoder",
      title: "Write a RESP command encoder",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `encodeCommand(args)` that turns an array of arguments into a RESP array of bulk strings. Numbers must be converted to strings. Lengths are **UTF-8 byte** lengths, not character counts. For example `encodeCommand([\"PING\"])` returns `\"*1\\r\\n$4\\r\\nPING\\r\\n\"`.",
      requirements: ["Start with `*<number of args>` and CRLF", "Each arg is `$<byte length>` CRLF `<value>` CRLF", "Use UTF-8 byte length (`new TextEncoder().encode(s).length`)"],
      input: `encodeCommand(["GET", "k"])`,
      expectedOutput: `"*2\\r\\n$3\\r\\nGET\\r\\n$1\\r\\nk\\r\\n"`,
      starter: `function encodeCommand(args) {
  // Build "*<n>\\r\\n" then "$<len>\\r\\n<value>\\r\\n" for each argument.
  return "";
}
`,
      hints: [
        "Convert every argument with `String(arg)` first.",
        "`\"é\".length` is 1 but it is 2 bytes in UTF-8: use `new TextEncoder().encode(s).length`.",
        "Concatenate: `\"*\" + args.length + \"\\r\\n\"`, then for each arg `\"$\" + bytes + \"\\r\\n\" + s + \"\\r\\n\"`.",
      ],
      tests: [
        { description: "PING", call: `encodeCommand(["PING"])`, expected: "*1\r\n$4\r\nPING\r\n" },
        { description: "SET with three args", call: `encodeCommand(["SET", "k", "v"])`, expected: "*3\r\n$3\r\nSET\r\n$1\r\nk\r\n$1\r\nv\r\n" },
        { description: "numbers become strings", call: `encodeCommand(["INCRBY", "n", 10])`, expected: "*3\r\n$6\r\nINCRBY\r\n$1\r\nn\r\n$2\r\n10\r\n" },
        { description: "UTF-8 byte length", call: `encodeCommand(["SET", "city", "Zürich"])`, expected: "*3\r\n$3\r\nSET\r\n$4\r\ncity\r\n$7\r\nZürich\r\n", hidden: true },
      ],
      solution: `function encodeCommand(args) {
  const enc = new TextEncoder();
  let out = "*" + args.length + "\\r\\n";
  for (const arg of args) {
    const s = String(arg);
    out += "$" + enc.encode(s).length + "\\r\\n" + s + "\\r\\n";
  }
  return out;
}`,
      explanation: "RESP frames are length-prefixed so the server knows exactly how many bytes to read, which is what makes the protocol binary-safe. Using character length would corrupt the stream for any non-ASCII value: \"Zürich\" is 6 characters but 7 bytes.",
    },
    {
      kind: "code",
      id: "resp-reply-parser",
      title: "Parse simple RESP2 replies",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `parseReply(text)` for a single RESP2 reply of these types: `+` simple string → the string, `-` error → `{ error: \"<message>\" }`, `:` integer → a number, `$` bulk string → the string (or `null` for `$-1`), `*` array of bulk strings or integers → an array (or `null` for `*-1`). You can assume the input is one complete, well-formed reply.",
      requirements: ["Handle +, -, :, $ and * types", "`$-1` and `*-1` return null", "Arrays may contain bulk strings, integers and nil bulk strings"],
      input: `parseReply("*2\\r\\n$3\\r\\nfoo\\r\\n:7\\r\\n")`,
      expectedOutput: `[ 'foo', 7 ]`,
      starter: `function parseReply(text) {
  const type = text[0];
  // Split the rest on CRLF and interpret by type.
  return undefined;
}
`,
      hints: [
        "Split the text on `\"\\r\\n\"` into lines and walk them with an index.",
        "Write a recursive `readOne()` that looks at `lines[i][0]` and consumes 1 line (for +, -, :) or 2 lines (for $) or 1 + N items (for *).",
        "For `$n`, the next line is the payload; for `$-1` there is no payload line.",
      ],
      tests: [
        { description: "simple string", call: `parseReply("+OK\\r\\n")`, expected: "OK" },
        { description: "integer", call: `parseReply(":42\\r\\n")`, expected: 42 },
        { description: "nil bulk", call: `parseReply("$-1\\r\\n")`, expected: null },
        { description: "error", call: `parseReply("-WRONGTYPE Operation against a key holding the wrong kind of value\\r\\n")`, expected: { error: "WRONGTYPE Operation against a key holding the wrong kind of value" } },
        { description: "array with nil", call: `parseReply("*3\\r\\n$1\\r\\na\\r\\n$-1\\r\\n:5\\r\\n")`, expected: ["a", null, 5], hidden: true },
      ],
      solution: `function parseReply(text) {
  const lines = text.split("\\r\\n");
  let i = 0;
  function readOne() {
    const line = lines[i++];
    const type = line[0];
    const rest = line.slice(1);
    if (type === "+") return rest;
    if (type === "-") return { error: rest };
    if (type === ":") return Number(rest);
    if (type === "$") {
      if (rest === "-1") return null;
      return lines[i++];
    }
    if (type === "*") {
      const n = Number(rest);
      if (n === -1) return null;
      const items = [];
      for (let k = 0; k < n; k++) items.push(readOne());
      return items;
    }
    throw new Error("unknown type " + type);
  }
  return readOne();
}`,
      explanation: "RESP is parsed by reading the type byte and then consuming exactly as many lines as the type demands, recursing for arrays. This simplified parser splits on CRLF, which works for the test data; a real parser reads exactly `n` bytes for bulk strings so payloads may contain CRLF themselves.",
    },
  ],

  quiz: [
    {
      id: "q-atomic",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which statement about atomicity in Redis is correct?",
      options: [
        "Every individual command is atomic; a sequence of commands from one client is not",
        "Nothing is atomic because Redis is in-memory",
        "All commands sent on one connection are executed atomically together",
        "Only commands inside Lua are atomic",
      ],
      answer: 0,
      optionNotes: [null, "Being in-memory has nothing to do with atomicity; serial execution gives per-command atomicity.", "Other clients' commands can interleave between yours.", "Lua scripts are atomic, but so is every single command."],
      explanation: "Commands execute one at a time on the main thread, so each command is atomic. Multi-command atomicity requires MULTI/EXEC or a script.",
    },
    {
      id: "q-resp-len",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the RESP encoding of the argument `hello`: `?\\r\\nhello\\r\\n`. Type the missing prefix.",
      accepted: ["$5"],
      explanation: "Bulk strings are `$` followed by the byte length (5), CRLF, the bytes, CRLF.",
    },
    {
      id: "q-keys-blocking",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "During an incident, someone runs `KEYS session:*` on a production instance with 40 million keys. What happens to other clients?",
      options: [
        "Nothing; KEYS runs in a background thread",
        "Their commands wait until KEYS finishes, so latency spikes for everyone",
        "Redis automatically converts KEYS into SCAN",
        "Only clients using the session:* keys are affected",
      ],
      answer: 1,
      explanation: "KEYS is O(N) and runs on the single command thread. Every other command queues behind it. Use SCAN with MATCH and COUNT instead.",
    },
    {
      id: "q-iothreads",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Enabling `io-threads` lets two `INCR` commands on different keys execute at the same time on different CPU cores.",
      answer: false,
      explanation: "I/O threads parallelise socket reads, parsing and writes. Command execution stays on the main thread.",
    },
    {
      id: "q-valkey",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about Redis licensing and Valkey are accurate? (Select all that apply)",
      options: [
        "Redis up to 7.2 was BSD-licensed",
        "Valkey forked from Redis 7.2.4 and remains BSD-licensed",
        "Redis 7.4 was released under RSALv2/SSPLv1",
        "Valkey is a closed-source managed service only",
      ],
      answers: [0, 1, 2],
      explanation: "Redis moved to RSALv2/SSPLv1 from 7.4 (2024); Valkey forked 7.2.4 under BSD at the Linux Foundation. Redis 8 added AGPLv3 as an option. Valkey is open source and can be self-hosted.",
    },
  ],

  recap: [
    "Redis is an in-memory server of typed data structures accessed over TCP with RESP.",
    "Commands execute one at a time on the main thread, so each command is atomic; sequences are not.",
    "One slow O(N) command blocks every client: keep commands cheap and bounded.",
    "I/O threads (Redis 6+) parallelise networking, not command execution.",
    "Redis ≤7.2 was BSD; 7.4 moved to RSALv2/SSPLv1; Redis 8 added AGPLv3; Valkey is the BSD fork of 7.2.4.",
  ],

  flashcards: [
    { id: "fc-redis", kind: "definition", front: "What is Redis?", back: "An in-memory **data structure server**: keys map to typed values (strings, hashes, lists, sets, sorted sets, streams…) manipulated by server-side commands." },
    { id: "fc-atomic", kind: "concept", front: "Why is a single Redis command atomic?", back: "Commands execute serially on one main thread, so no other command can observe or interleave with a half-applied command." },
    { id: "fc-resp", kind: "syntax", front: "RESP encoding of `GET k`?", back: "`*2\\r\\n$3\\r\\nGET\\r\\n$1\\r\\nk\\r\\n`" },
    { id: "fc-valkey", kind: "interview", front: "What is Valkey?", back: "The Linux Foundation's BSD-licensed fork of Redis 7.2.4, created in 2024 after Redis changed its licence." },
    { id: "fc-keys", kind: "mistake", front: "Why is `KEYS *` dangerous in production?", back: "It is O(N) on the single command thread and blocks every other client until it finishes. Use `SCAN`." },
  ],

  references: [
    { label: "Redis docs: Redis Open Source overview", url: "https://redis.io/docs/latest/get-started/" },
    { label: "Redis serialization protocol (RESP) specification", url: "https://redis.io/docs/latest/develop/reference/protocol-spec/" },
    { label: "Valkey project", url: "https://valkey.io/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Strings, counters, keys and expiry                               */
/* -------------------------------------------------------------------------- */

const stringsAndExpiry: Lesson = {
  slug: "strings-keys-and-expiry",
  title: "Strings, Counters and Key Expiry (TTL)",
  level: "beginner",
  minutes: 35,
  summary: "Use the string type for values, counters and flags, set and inspect time-to-live, and understand how Redis actually removes expired keys.",
  objectives: [
    "Store, read and conditionally write strings with SET options (NX, XX, EX, PX, KEEPTTL, GET)",
    "Build atomic counters with INCR, INCRBY and INCRBYFLOAT",
    "Set, read and remove TTLs and predict how commands affect them",
    "Explain lazy and active expiry and why expired keys can still use memory",
  ],
  keyConcepts: ["String type", "SET NX/XX/EX/PX", "INCR counters", "TTL / PTTL", "EXPIRE NX/XX/GT/LT", "Lazy expiry", "Active expiry cycle", "Expiry on replicas"],

  what: `The **string** is Redis's most basic type: a binary-safe byte sequence up to 512 MB stored under a key. "String" is misleading: it holds text, JSON, serialised protobuf, an image thumbnail, or an integer that Redis can increment atomically.

Any key, of any type, can be given a **time to live (TTL)**. When the TTL elapses the key behaves as if it never existed. Expiry is how caches age out stale data, how sessions log users out, and how rate-limit windows reset.`,

  why: `Most Redis usage in real systems is strings plus TTLs:

- **Caching** a rendered fragment or a serialised DB row for 5 minutes: \`SET product:42 <json> EX 300\`.
- **Counters** shared by every app instance: page views, failed logins, API quota usage with \`INCR\`.
- **Idempotency keys and locks**: "only one worker may process payment 981" with \`SET ... NX PX 30000\`.
- **One-time tokens**: password-reset codes that must disappear after 15 minutes.

Without server-side expiry every application would need cron jobs to delete stale data, and they would race with readers. Understanding *how* expiry works also prevents classic bugs: a \`SET\` that silently wipes a TTL, or memory that does not drop when you expect it to.`,

  how: `- \`SET key value\` replaces whatever was there (of any type) and, by default, **removes any existing TTL**.
- Options make \`SET\` conditional and atomic: \`NX\` (only if absent), \`XX\` (only if present), \`EX seconds\` / \`PX ms\` / \`EXAT\` / \`PXAT\` (set TTL), \`KEEPTTL\` (keep existing TTL), \`GET\` (return the old value).
- \`INCR\`/\`DECR\`/\`INCRBY\` parse the string as a 64-bit signed integer, add, and store the result. A missing key counts as 0. A non-integer value returns an error.
- \`EXPIRE key seconds\` / \`PEXPIRE\` attach a TTL; \`TTL\`/\`PTTL\` read it (\`-1\` = no TTL, \`-2\` = key does not exist); \`PERSIST\` removes it.

Internally the TTL is stored as an **absolute Unix timestamp in milliseconds** in a separate \`expires\` dictionary. Redis removes expired keys in two ways:

1. **Lazy (passive) expiry:** every command that touches a key first checks whether it has expired; if so, it is deleted before the command proceeds.
2. **Active expiry:** a background cycle in \`serverCron\` repeatedly samples keys that have a TTL and deletes the expired ones, continuing while a large share of the sample was expired, within a CPU time budget.

Together they guarantee you never *read* an expired key, while memory for keys nobody touches is reclaimed gradually.`,

  subtopics: [
    {
      title: "SET options: conditional and atomic writes",
      body: `\`SET\` with options replaces several older commands (\`SETNX\`, \`SETEX\`, \`PSETEX\`, \`GETSET\`) and does everything in one atomic step:

| Option | Meaning |
|---|---|
| \`NX\` | Write only if the key does **not** exist (create) |
| \`XX\` | Write only if the key **does** exist (update) |
| \`EX s\` / \`PX ms\` | Relative TTL |
| \`EXAT ts\` / \`PXAT ts\` | Absolute Unix-time expiry |
| \`KEEPTTL\` | Keep the existing TTL instead of clearing it |
| \`GET\` | Return the previous value (nil if none) |

\`SET lock:job:9 worker-a NX PX 30000\` is the foundation of distributed locks (Module 4). If the condition fails, \`SET\` replies nil instead of \`OK\`.`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> SET session:abc "u:42" NX EX 1800
OK
127.0.0.1:6379> SET session:abc "u:99" NX EX 1800
(nil)
127.0.0.1:6379> SET session:abc "u:42;admin" XX KEEPTTL GET
"u:42"
127.0.0.1:6379> TTL session:abc
(integer) 1797`,
      },
    },
    {
      title: "Counters: INCR, INCRBY, INCRBYFLOAT",
      body: `Counters are strings with integer encoding. \`INCR\` returns the **new** value, which is what makes patterns like "allocate the next ID" or "count requests in this window" one round trip. \`INCRBY key -5\` decrements; \`INCRBYFLOAT\` handles decimals (stored as text, so prefer integer cents for money).

A common idiom is "increment and set TTL on first use": \`INCR\` returns 1 when the key was just created, so the client sets \`EXPIRE\` only then. Because that is two commands, a crash between them leaves a counter without a TTL; wrap them in \`MULTI\` or a Lua script, or use \`SET key 0 EX 60 NX\` followed by \`INCR\` (Module 4 builds rate limiters on this).`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> INCR page:home:views
(integer) 1
127.0.0.1:6379> INCRBY page:home:views 10
(integer) 11
127.0.0.1:6379> INCRBYFLOAT price 0.1
"0.1"
127.0.0.1:6379> SET name ada
OK
127.0.0.1:6379> INCR name
(error) ERR value is not an integer or out of range`,
      },
    },
    {
      title: "Which commands keep or clear a TTL",
      body: `- **Clear the TTL:** \`SET\` (without \`KEEPTTL\`), \`GETSET\`, \`PERSIST\`, and any command that *deletes and recreates* the key (e.g. \`RENAME\` onto it transfers the source's TTL).
- **Keep the TTL:** commands that *modify* the value in place: \`INCR\`, \`APPEND\`, \`SETRANGE\`, \`LPUSH\`, \`HSET\`, \`ZADD\`…
- \`EXPIRE\` options (Redis 7.0+): \`NX\` set only if no TTL, \`XX\` only if a TTL exists, \`GT\`/\`LT\` only if the new TTL is greater/less than the current one. \`EXPIRE\` with a zero or negative value deletes the key immediately.
- Since Redis 7.4 individual **hash fields** can have their own TTL (\`HEXPIRE\`, \`HTTL\`); before that, only whole keys could expire.`,
    },
    {
      title: "Expiry with replicas and persistence",
      body: `Replicas do **not** expire keys independently. When the primary expires a key (lazily or actively) it propagates a \`DEL\`/\`UNLINK\` to replicas and the AOF. Since Redis 3.2, a replica nevertheless reports an expired key as missing to readers, so you do not read stale data from a replica, but its memory is freed only when the primary's \`DEL\` arrives. TTLs are stored as absolute timestamps, so a large clock difference between machines (or restoring an RDB file days later) makes keys expire "early" relative to the original intent.`,
    },
  ],

  syntax: {
    body: "The core string and expiry commands with their replies:",
    code: {
      language: "bash",
      code: `SET key value [NX | XX] [GET] [EX s | PX ms | EXAT ts | PXAT ts | KEEPTTL]
GET key                    # bulk string or (nil)
MSET k1 v1 k2 v2           # OK  (atomic, sets all)
MGET k1 k2 missing         # 1) "v1" 2) "v2" 3) (nil)
INCR key | DECR key        # (integer) new value
INCRBY key n | INCRBYFLOAT key f
APPEND key suffix          # (integer) new length
STRLEN key
GETEX key EX 60            # read and set TTL atomically (6.2+)
GETDEL key                 # read and delete atomically (6.2+)
EXPIRE key s [NX|XX|GT|LT] # (integer) 1 if TTL set, 0 otherwise
TTL key | PTTL key         # remaining s / ms, -1 no TTL, -2 no key
PERSIST key                # remove TTL
EXISTS k1 k2               # number of keys that exist
DEL k1 k2 | UNLINK k1 k2   # number deleted (UNLINK frees memory in background)`,
    },
  },

  examples: [
    {
      id: "ttl-lifecycle",
      title: "TTL lifecycle with a fake clock",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A miniature keyspace with an injected clock so time is deterministic.
let now = 0;
const data = new Map();
const expires = new Map(); // key -> absolute expiry time in ms

function expireIfNeeded(key) {
  const at = expires.get(key);
  if (at !== undefined && at <= now) { data.delete(key); expires.delete(key); }
}
function set(key, value, px) {
  data.set(key, value);
  expires.delete(key);                 // plain SET clears any TTL
  if (px !== undefined) expires.set(key, now + px);
}
function get(key) { expireIfNeeded(key); return data.has(key) ? data.get(key) : null; }
function pttl(key) {
  expireIfNeeded(key);
  if (!data.has(key)) return -2;
  return expires.has(key) ? expires.get(key) - now : -1;
}

set("otp:42", "913442", 5000);
console.log(get("otp:42"), pttl("otp:42"));
now = 4999;
console.log(get("otp:42"), pttl("otp:42"));
now = 5000;
console.log(get("otp:42"), pttl("otp:42"));
set("config", "v1");
console.log(pttl("config"));`,
      expectedOutput: `913442 5000
913442 1
null -2
-1`,
      explanation: "The TTL is stored as an absolute time (`now + px`). Every read first runs the lazy-expiry check, so at exactly 5000 ms the key is gone and `PTTL` returns `-2` (no such key). A key without a TTL returns `-1`. Injecting the clock is also how you should unit-test expiry logic in your own code.",
    },
    {
      id: "set-clears-ttl",
      title: "The SET-clears-TTL trap",
      level: "intermediate",
      language: "bash",
      code: `127.0.0.1:6379> SET counter 10 EX 60
OK
127.0.0.1:6379> INCR counter          # in-place modification keeps the TTL
(integer) 11
127.0.0.1:6379> TTL counter
(integer) 58
127.0.0.1:6379> SET counter 20        # plain SET removes the TTL
OK
127.0.0.1:6379> TTL counter
(integer) -1
127.0.0.1:6379> SET counter 30 KEEPTTL
OK`,
      explanation: "A cache refresh written as a plain `SET` turns an expiring key into a permanent one; over weeks this leaks memory and serves stale data. Always pass `EX`/`PX` (or `KEEPTTL`) when overwriting keys that are supposed to expire.",
    },
    {
      id: "active-expiry-sim",
      title: "Lazy vs active expiry: why memory lingers",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// 10 keys expire at t=100; nobody reads them afterwards.
let now = 0;
const expires = new Map();
for (let i = 0; i < 10; i++) expires.set("k" + i, 100);
expires.set("live", 10000);

now = 200;
console.log("keys in memory before active cycle:", expires.size);

// Active expiry: sample up to N keys with a TTL per cycle, delete expired ones.
// (Deterministic order here; Redis walks the expires table incrementally.)
function activeExpireCycle(sampleSize) {
  let removed = 0;
  for (const [key, at] of [...expires].slice(0, sampleSize)) {
    if (at <= now) { expires.delete(key); removed++; }
  }
  return removed;
}

let cycle = 0;
while (true) {
  const removed = activeExpireCycle(4);
  cycle++;
  console.log("cycle", cycle, "removed", removed, "left", expires.size);
  if (removed / 4 < 0.25) break; // few expired keys in sample: stop for now
}`,
      expectedOutput: `keys in memory before active cycle: 11
cycle 1 removed 4 left 7
cycle 2 removed 4 left 3
cycle 3 removed 2 left 1
cycle 4 removed 0 left 1`,
      explanation: "Lazy expiry alone would keep those 10 keys forever because nothing reads them. The active cycle samples keys with TTLs and keeps looping while the sample shows many expired keys, so a burst of expirations is reclaimed quickly, but it is bounded by a CPU budget. That is why `INFO keyspace` can show more keys than you expect right after a mass expiry, and why `expired_keys` in `INFO stats` grows gradually.",
    },
    {
      id: "otp-real-world",
      title: "Real-world: one-time password with attempts limit",
      level: "real-world",
      language: "javascript",
      code: `// node-redis v4+: store an OTP for 10 minutes, allow 5 attempts.
async function issueOtp(redis, userId, code) {
  await redis.set(\`otp:\${userId}\`, code, { EX: 600 });
  await redis.del(\`otp:\${userId}:attempts\`);
}

async function verifyOtp(redis, userId, attempt) {
  const attempts = await redis.incr(\`otp:\${userId}:attempts\`);
  if (attempts === 1) await redis.expire(\`otp:\${userId}:attempts\`, 600);
  if (attempts > 5) return "locked";

  // GETDEL: read and delete in one atomic step so a code can be used only once.
  const stored = await redis.getDel(\`otp:\${userId}\`);
  if (stored === null) return "expired";
  if (stored !== attempt) {
    // Put it back with its remaining lifetime is tricky; simplest is to re-issue.
    return "wrong";
  }
  return "ok";
}`,
      explanation: "TTL makes the code self-destruct without cron jobs, `INCR` gives an attempt counter shared across app instances, and `GETDEL` (6.2+) makes the code single-use atomically: two concurrent requests cannot both read the same code. In production you would wrap the attempts `INCR`+`EXPIRE` in a script so a crash cannot leave a counter without a TTL.",
    },
  ],

  internals: `### Where TTLs live

Each database has two dictionaries: \`dict\` (key → value object) and \`expires\` (key → absolute expiry time in ms). Keys without TTLs do not appear in \`expires\`, which is why active expiry only has to look at keys that can expire.

### Lazy expiry

\`expireIfNeeded()\` runs inside the key lookup used by every command. If the key has expired (and the server is a primary), it deletes the key, increments \`expired_keys\`, propagates \`DEL\` to replicas/AOF, and the command sees an empty key.

### Active expiry

\`activeExpireCycle()\` runs from \`serverCron\` (\`hz\` times per second) in a *slow* mode and also in a *fast* mode before the event loop sleeps. It visits keys in the \`expires\` table, deletes expired ones, and keeps going while the proportion of expired keys found stays above a threshold, stopping when its time budget (a percentage of CPU) is used. \`active-expire-effort\` (1–10, Redis 6+) trades CPU for faster reclamation.

### String encodings

\`OBJECT ENCODING\` reports \`int\` for values that fit in a 64-bit integer (small ones 0–9999 can even share preallocated objects), \`embstr\` for strings ≤ 44 bytes (object header and bytes allocated in one chunk) and \`raw\` for larger strings. \`APPEND\` converts \`embstr\` to \`raw\`.

> [!NOTE]
> Expiry precision is 1 ms (Redis 2.6+). A key with a past absolute expiry (for example from \`EXPIREAT\`) is deleted immediately.`,

  mistakes: [
    {
      title: "Overwriting a cached value without a TTL",
      explanation: "Plain `SET` removes the TTL, turning a cache entry into a permanent key.",
      wrong: { language: "bash", code: `SET product:42 "{...}"` },
      right: { language: "bash", code: `SET product:42 "{...}" EX 300` },
    },
    {
      title: "Setting the TTL in a separate step from creating the key",
      explanation: "If the client crashes between `INCR` and `EXPIRE`, the counter never expires. Use one atomic command or a script.",
      wrong: { language: "javascript", code: `const n = await redis.incr(key);\nif (n === 1) await redis.expire(key, 60); // crash here = immortal key` },
      right: { language: "javascript", code: `const n = await redis.eval(\n  "local n = redis.call('INCR', KEYS[1]) if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end return n",\n  { keys: [key], arguments: ["60"] }\n);` },
    },
    {
      title: "Storing money as INCRBYFLOAT",
      explanation: "`INCRBYFLOAT` uses long double arithmetic and stores text; rounding errors accumulate. Store integer minor units (cents) and use `INCRBY`.",
    },
    {
      title: "Giving every cache key the same TTL",
      explanation: "Keys written together (e.g. after a deploy warms the cache) expire together, sending a synchronized burst of misses to the database. Add random jitter to TTLs (see Caching Patterns).",
      wrong: { language: "javascript", code: `await redis.set(key, value, { EX: 300 });` },
      right: { language: "javascript", code: `const ttl = 300 + Math.floor(Math.random() * 60); // 300–359s\nawait redis.set(key, value, { EX: ttl });` },
    },
  ],

  bestPractices: [
    "Give every cache or ephemeral key a TTL at write time with `SET ... EX/PX`; reserve TTL-less keys for data you intend to keep.",
    "Use the atomic variants (`SET NX`, `GETDEL`, `GETEX`, `SET ... GET`) instead of read-then-write sequences.",
    "Add jitter to TTLs of keys written in bulk to avoid synchronized expirations.",
    "Store integers (cents, counts) rather than floats when you need exact arithmetic.",
    "Inject a clock in code that computes TTLs or windows so it is unit-testable.",
  ],

  interview: [
    {
      question: "How does Redis delete expired keys?",
      answer: "Two mechanisms. Lazy expiry: every key lookup checks the TTL and deletes the key if expired, so clients never see expired data. Active expiry: a periodic cycle in serverCron samples keys from the expires dictionary, deletes expired ones and repeats while many sampled keys are expired, within a CPU budget. On replicas, expired keys are hidden from reads but actually deleted when the primary propagates DEL.",
      level: "intermediate",
    },
    {
      question: "What do TTL return values -1 and -2 mean?",
      answer: "`-1`: the key exists but has no TTL. `-2`: the key does not exist (or has already expired). Since Redis 2.8; older versions returned -1 for both.",
      level: "beginner",
    },
    {
      question: "Does INCR reset a key's TTL? Does SET?",
      answer: "INCR modifies the value in place and keeps the TTL. SET replaces the value and clears the TTL unless KEEPTTL (6.0+) or a new EX/PX is given.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "mini-redis-strings",
      title: "Mini Redis: strings with TTL and an injected clock",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`createStore(clock)\` where \`clock()\` returns the current time in ms. It returns an object with:

- \`set(key, value, opts = {})\` supporting \`opts.px\` (TTL in ms), \`opts.nx\` (only if absent), \`opts.xx\` (only if present) and \`opts.keepTtl\`. Returns \`"OK"\` or \`null\` when an NX/XX condition fails. Plain set clears any TTL.
- \`get(key)\` → value or \`null\`.
- \`incr(key)\` → new integer (missing key counts as 0, TTL kept). Throw \`Error("ERR value is not an integer or out of range")\` if the stored value is not an integer string.
- \`pttl(key)\` → remaining ms, \`-1\` if no TTL, \`-2\` if missing.

Expired keys must behave as missing (lazy expiry).`,
      requirements: ["Store values as strings", "Store TTLs as absolute times", "Check expiry before every operation", "NX/XX return null when the condition fails"],
      input: `const s = createStore(() => 0); s.set("a", "1", { px: 100 }); s.incr("a"); s.pttl("a")`,
      expectedOutput: "100",
      starter: `function createStore(clock) {
  const data = new Map();
  const expires = new Map();
  return {
    set(key, value, opts = {}) { data.set(key, String(value)); return "OK"; },
    get(key) { return data.has(key) ? data.get(key) : null; },
    incr(key) { return 0; },
    pttl(key) { return -1; },
  };
}
`,
      hints: [
        "Write a helper `alive(key)` that deletes the key from both maps if `expires.get(key) <= clock()`, then returns `data.has(key)`.",
        "In `set`, evaluate NX/XX against `alive(key)` first. Then: if `px` is given set `expires` to `clock() + px`; else if not `keepTtl` delete the TTL.",
        "In `incr`, check the value with `/^-?\\d+$/` before converting with `Number`.",
      ],
      tests: [
        { description: "get after set", call: `(() => { const s = createStore(() => 0); s.set("k", "v"); return s.get("k"); })()`, expected: "v" },
        { description: "key expires at its deadline", call: `(() => { let t = 0; const s = createStore(() => t); s.set("k", "v", { px: 50 }); t = 49; const a = s.get("k"); t = 50; return [a, s.get("k"), s.pttl("k")]; })()`, expected: ["v", null, -2] },
        { description: "NX and XX conditions", call: `(() => { const s = createStore(() => 0); return [s.set("k", "1", { xx: true }), s.set("k", "1", { nx: true }), s.set("k", "2", { nx: true }), s.get("k")]; })()`, expected: [null, "OK", null, "1"] },
        { description: "incr keeps TTL, plain set clears it", call: `(() => { let t = 0; const s = createStore(() => t); s.set("c", "5", { px: 1000 }); t = 400; const n = s.incr("c"); const p1 = s.pttl("c"); s.set("c", "9"); return [n, p1, s.pttl("c")]; })()`, expected: [6, 600, -1] },
        { description: "incr on missing and on non-integer", call: `(() => { const s = createStore(() => 0); const a = s.incr("n"); s.set("x", "abc"); try { s.incr("x"); return "no error"; } catch (e) { return [a, e.message]; } })()`, expected: [1, "ERR value is not an integer or out of range"] },
        { description: "keepTtl and NX on an expired key", call: `(() => { let t = 0; const s = createStore(() => t); s.set("k", "a", { px: 100 }); s.set("k", "b", { keepTtl: true }); const p = s.pttl("k"); t = 100; return [p, s.set("k", "c", { nx: true }), s.pttl("k")]; })()`, expected: [100, "OK", -1], hidden: true },
      ],
      solution: `function createStore(clock) {
  const data = new Map();
  const expires = new Map();

  function alive(key) {
    const at = expires.get(key);
    if (at !== undefined && at <= clock()) {
      data.delete(key);
      expires.delete(key);
    }
    return data.has(key);
  }

  return {
    set(key, value, opts = {}) {
      const exists = alive(key);
      if (opts.nx && exists) return null;
      if (opts.xx && !exists) return null;
      data.set(key, String(value));
      if (opts.px !== undefined) expires.set(key, clock() + opts.px);
      else if (!opts.keepTtl) expires.delete(key);
      return "OK";
    },
    get(key) {
      return alive(key) ? data.get(key) : null;
    },
    incr(key) {
      const current = alive(key) ? data.get(key) : "0";
      if (!/^-?\\d+$/.test(current)) throw new Error("ERR value is not an integer or out of range");
      const next = Number(current) + 1;
      data.set(key, String(next)); // TTL untouched
      return next;
    },
    pttl(key) {
      if (!alive(key)) return -2;
      return expires.has(key) ? expires.get(key) - clock() : -1;
    },
  };
}`,
      explanation: "`alive()` is lazy expiry: every operation calls it first, so an expired key is indistinguishable from a missing one. TTLs are absolute deadlines, which makes `pttl` a subtraction and lets the clock be swapped for tests. `incr` writes only the value map, so the TTL survives, exactly like Redis; plain `set` clears it unless `keepTtl` is passed.",
    },
    {
      kind: "code",
      id: "expire-options",
      title: "EXPIRE with NX / XX / GT / LT",
      difficulty: "hard",
      language: "javascript",
      prompt: "Implement `expireWithOption(currentTtlMs, newTtlMs, option)` that returns `{ applied, ttl }` following Redis 7 semantics. `currentTtlMs` is `null` if the key has no TTL. `option` is one of `undefined`, `\"NX\"`, `\"XX\"`, `\"GT\"`, `\"LT\"`. A key with no TTL counts as an **infinite** TTL for GT/LT. If applied, `ttl` is `newTtlMs`; otherwise `ttl` is the unchanged `currentTtlMs`.",
      requirements: ["NX: only when there is no TTL", "XX: only when a TTL exists", "GT: only if new > current (no TTL = infinite, so never)", "LT: only if new < current (no TTL = infinite, so always)"],
      input: `expireWithOption(null, 5000, "LT")`,
      expectedOutput: "{ applied: true, ttl: 5000 }",
      starter: `function expireWithOption(currentTtlMs, newTtlMs, option) {
  return { applied: true, ttl: newTtlMs };
}
`,
      hints: [
        "Convert `null` to `Infinity` for the GT/LT comparisons.",
        "Compute a boolean `ok` with a switch over the option, then return accordingly.",
      ],
      tests: [
        { description: "no option always applies", call: `expireWithOption(1000, 5000)`, expected: { applied: true, ttl: 5000 } },
        { description: "NX skips when TTL exists", call: `expireWithOption(1000, 5000, "NX")`, expected: { applied: false, ttl: 1000 } },
        { description: "XX skips when no TTL", call: `expireWithOption(null, 5000, "XX")`, expected: { applied: false, ttl: null } },
        { description: "GT never applies to a key without TTL", call: `expireWithOption(null, 5000, "GT")`, expected: { applied: false, ttl: null } },
        { description: "LT applies to a key without TTL", call: `expireWithOption(null, 5000, "LT")`, expected: { applied: true, ttl: 5000 }, hidden: true },
        { description: "GT extends a shorter TTL", call: `expireWithOption(1000, 5000, "GT")`, expected: { applied: true, ttl: 5000 }, hidden: true },
      ],
      solution: `function expireWithOption(currentTtlMs, newTtlMs, option) {
  const current = currentTtlMs === null ? Infinity : currentTtlMs;
  let ok;
  switch (option) {
    case "NX": ok = currentTtlMs === null; break;
    case "XX": ok = currentTtlMs !== null; break;
    case "GT": ok = newTtlMs > current; break;
    case "LT": ok = newTtlMs < current; break;
    default: ok = true;
  }
  return ok ? { applied: true, ttl: newTtlMs } : { applied: false, ttl: currentTtlMs };
}`,
      explanation: "Redis documents that a non-volatile key is treated as having an infinite TTL for GT and LT. GT is handy for sliding sessions that should only ever be extended; LT for capping how long something may live.",
    },
  ],

  quiz: [
    {
      id: "q-ttl-values",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does the final command return?",
      code: { language: "bash", code: `SET a 1 EX 100\nSET a 2\nTTL a` },
      options: ["100", "-1", "-2", "(nil)"],
      answer: 1,
      explanation: "The second SET has no EX/KEEPTTL, so it clears the TTL. The key exists without expiry: -1.",
    },
    {
      id: "q-incr-ttl",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`INCR` on a key with a TTL keeps the TTL.",
      answer: true,
      explanation: "Commands that modify a value in place (INCR, APPEND, LPUSH, HSET…) keep the TTL.",
    },
    {
      id: "q-nx",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "The key `lock` already exists. What does `SET lock me NX PX 3000` return?",
      options: ["OK", "(nil)", "(integer) 0", "An error"],
      answer: 1,
      explanation: "With NX, SET replies nil when the key exists and does nothing.",
    },
    {
      id: "q-lazy-active",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about expiry are true? (Select all that apply)",
      options: [
        "A client can never read a value after its TTL has passed",
        "An expired key that is never accessed may stay in memory for a while",
        "Replicas actively expire keys on their own schedule and send DEL to the primary",
        "TTLs are stored as absolute timestamps",
      ],
      answers: [0, 1, 3],
      explanation: "Lazy checks hide expired keys; active expiry reclaims untouched ones gradually; TTLs are absolute ms timestamps. Replicas wait for the primary's DEL.",
    },
    {
      id: "q-bug-ttl",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A rate-limit counter sometimes never resets. What is the bug?",
      code: { language: "javascript", code: `const n = await redis.incr(key);\nif (n === 1) {\n  await redis.expire(key, 60);\n}` },
      options: [
        "INCR clears the TTL",
        "If the process dies between INCR and EXPIRE, the key never gets a TTL",
        "EXPIRE must be called before INCR",
        "n is a string, so n === 1 is never true",
      ],
      answer: 1,
      explanation: "Two separate commands are not atomic. Use a Lua script or MULTI so INCR and EXPIRE are applied together.",
    },
  ],

  recap: [
    "Strings are binary-safe values up to 512 MB; integer strings support atomic INCR/DECR.",
    "SET options (NX, XX, EX/PX, KEEPTTL, GET) give atomic conditional writes.",
    "Plain SET clears a TTL; in-place modifications keep it.",
    "TTL -1 = no expiry, -2 = no key; TTLs are stored as absolute ms timestamps.",
    "Expired keys are removed lazily on access and actively by a sampling cycle.",
  ],

  flashcards: [
    { id: "fc-setnx", kind: "syntax", front: "Create a key only if absent, expiring in 30 s?", back: "`SET key value NX EX 30`" },
    { id: "fc-ttl", kind: "definition", front: "TTL returns -1 vs -2?", back: "-1: key exists without TTL. -2: key does not exist." },
    { id: "fc-lazy", kind: "concept", front: "Lazy vs active expiry?", back: "Lazy: checked on every access. Active: background sampling of keys with TTLs, within a CPU budget." },
    { id: "fc-keepttl", kind: "mistake", front: "Why did my cache key stop expiring?", back: "A plain `SET` cleared the TTL. Pass `EX`/`PX` or `KEEPTTL` on every overwrite." },
  ],

  references: [
    { label: "Redis docs: SET", url: "https://redis.io/docs/latest/commands/set/" },
    { label: "Redis docs: EXPIRE (including how expiry works)", url: "https://redis.io/docs/latest/commands/expire/" },
    { label: "Redis docs: Strings", url: "https://redis.io/docs/latest/develop/data-types/strings/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: Pipelining, transactions and Lua                                 */
/* -------------------------------------------------------------------------- */

const pipeliningTransactions: Lesson = {
  slug: "pipelining-transactions-and-lua",
  title: "Pipelining, Transactions (MULTI/EXEC/WATCH) and Lua Scripts",
  level: "intermediate",
  minutes: 40,
  summary: "Cut round trips with pipelining, group commands with MULTI/EXEC, implement optimistic concurrency with WATCH, and run atomic server-side logic with Lua scripts and Redis Functions.",
  objectives: [
    "Explain the difference between pipelining (a network optimisation) and transactions (an atomicity guarantee)",
    "Use MULTI/EXEC and predict behaviour when a queued command fails",
    "Implement check-and-set with WATCH and retry loops",
    "Write Lua scripts with KEYS/ARGV, and know when to use EVALSHA and Redis 7 Functions",
  ],
  keyConcepts: ["Round-trip time (RTT)", "Pipelining", "MULTI / EXEC / DISCARD", "No rollback", "WATCH (optimistic locking)", "EVAL / EVALSHA", "KEYS vs ARGV", "Redis Functions (FCALL)"],

  what: `Three related tools let you go beyond one command at a time:

- **Pipelining** sends many commands without waiting for each reply, then reads all replies. It is purely a **network** optimisation: other clients' commands may still interleave.
- **Transactions** (\`MULTI\` … \`EXEC\`) queue commands and execute them **together, with no other client's command in between**. Combined with \`WATCH\` they implement optimistic concurrency control.
- **Lua scripts** (\`EVAL\`) and **Functions** (Redis 7+, \`FCALL\`) run logic *inside* the server atomically, so you can read, decide and write in one step.`,

  why: `Network latency dominates Redis performance. A command takes ~1 µs of server CPU, but a round trip between an app server and Redis in the same region takes 200–500 µs. Writing 1,000 keys one at a time costs ~1,000 RTTs (hundreds of ms); pipelined, it costs about one.

Correctness is the other driver. "Move 10 credits from A to B only if A has at least 10" needs a read, a decision and two writes with nobody changing A in between. Without transactions or scripts you get lost updates and double spending, the same race seen in lesson 1, now with real money.`,

  how: `**Pipelining**: the client writes commands back-to-back on the socket; Redis processes them in order and queues replies; the client reads replies in the same order. Libraries do this explicitly (\`client.multi()\` without exec semantics, \`pipeline()\` in ioredis) or automatically (node-redis batches commands issued in the same tick).

**MULTI/EXEC**: after \`MULTI\`, the server replies \`QUEUED\` to each command instead of executing it. \`EXEC\` runs the queue sequentially as one isolated unit and returns an array of replies. \`DISCARD\` drops the queue.

- If a command is **rejected while queuing** (syntax error, wrong arity), \`EXEC\` aborts the whole transaction (\`EXECABORT\`).
- If a command **fails at execution time** (e.g. \`INCR\` on a non-integer), the error appears in its slot and **the other commands still run**. There is **no rollback**.

**WATCH key...** marks keys before \`MULTI\`. If any watched key is modified by anyone before \`EXEC\`, \`EXEC\` returns nil and nothing runs; the client re-reads and retries. This is optimistic locking (check-and-set).

**Lua**: \`EVAL script numkeys key... arg...\` runs a script on the main thread. While it runs nothing else executes, so read-decide-write is atomic. Keys go in \`KEYS[]\` and other values in \`ARGV[]\` so Cluster can route the script and verify all keys hash to the same slot.`,

  subtopics: [
    {
      title: "Pipelining vs transactions",
      body: `| | Pipeline | MULTI/EXEC | Lua script |
|---|---|---|---|
| Saves round trips | Yes | Yes (when pipelined) | Yes |
| Isolation from other clients | No | Yes | Yes |
| Can read then decide | No | Only via WATCH + retry | Yes |
| Rollback on error | No | No | No (writes already done stay) |

They compose: clients usually *pipeline* the \`MULTI\`, queued commands and \`EXEC\` so a transaction costs one RTT.`,
    },
    {
      title: "Transaction errors and the absence of rollback",
      body: `Redis deliberately has no rollback: commands fail only for programming errors (wrong type, bad syntax), which should be caught in development, and skipping rollback keeps the server simple and fast. Make sure each queued command is valid for the key types you expect.`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> SET name ada
OK
127.0.0.1:6379> MULTI
OK
127.0.0.1:6379(TX)> INCR counter
QUEUED
127.0.0.1:6379(TX)> INCR name
QUEUED
127.0.0.1:6379(TX)> SET done yes
QUEUED
127.0.0.1:6379(TX)> EXEC
1) (integer) 1
2) (error) ERR value is not an integer or out of range
3) OK`,
      },
    },
    {
      title: "WATCH: optimistic check-and-set",
      body: `\`WATCH\` is ideal when conflicts are rare: you pay nothing extra when nobody else touches the key, and retry when they do. Watches are cleared by \`EXEC\`, \`DISCARD\`, \`UNWATCH\` or disconnect. A key that **expires** while watched also counts as modified (since Redis 6.0.9). Under heavy contention WATCH retries thrash; a Lua script is better because it never conflicts.`,
      code: {
        language: "bash",
        code: `# Client A                                # Client B
WATCH balance:alice
GET balance:alice        -> "50"
                                           SET balance:alice 0
MULTI
DECRBY balance:alice 10  -> QUEUED
EXEC                     -> (nil)   # aborted: retry from WATCH`,
      },
    },
    {
      title: "Lua scripts, EVALSHA and Redis 7 Functions",
      body: `Scripts are cached by SHA1: \`SCRIPT LOAD\` returns the hash and \`EVALSHA sha ...\` runs it without resending the body (clients fall back to \`EVAL\` on \`NOSCRIPT\`). Since scripts may be flushed on restart or failover, client libraries handle this automatically.

**Functions** (Redis 7.0+) are named libraries loaded with \`FUNCTION LOAD\` and called with \`FCALL name numkeys ...\`. They are persisted in RDB/AOF and replicated, so they survive restarts, behaving like stored procedures. Prefer them for shared server-side logic.

Rules for both: declare every key you touch in \`KEYS\`; keep them short (a long script blocks everyone; \`busy-reply-threshold\`, default 5 s, only makes Redis *answer* \`BUSY\` and allow \`SCRIPT KILL\`); and do not rely on non-deterministic inputs. Since Redis 5/7 scripts replicate their **effects** (the write commands), not the script text.`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> EVAL "local v = redis.call('GET', KEYS[1]) if v == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0" 1 lock:job:9 worker-a
(integer) 1
127.0.0.1:6379> FUNCTION LOAD "#!lua name=util\\nredis.register_function('incr_capped', function(keys, args) local v = redis.call('INCR', keys[1]) if v > tonumber(args[1]) then redis.call('DECR', keys[1]) return -1 end return v end)"
"util"
127.0.0.1:6379> FCALL incr_capped 1 seats:show:7 100
(integer) 1`,
      },
    },
  ],

  syntax: {
    body: "Transaction and scripting commands at a glance:",
    code: {
      language: "bash",
      code: `WATCH key [key ...]      # OK; must be issued before MULTI
MULTI                    # OK; following commands reply QUEUED
EXEC                     # array of replies, or (nil) if a WATCHed key changed
DISCARD                  # drop the queue
UNWATCH

EVAL script numkeys [key ...] [arg ...]
EVALSHA sha1 numkeys [key ...] [arg ...]
EVAL_RO / EVALSHA_RO ...  # read-only variants, can run on replicas (7.0+)
SCRIPT LOAD script        # returns sha1
SCRIPT EXISTS sha1 | SCRIPT FLUSH | SCRIPT KILL
FUNCTION LOAD [REPLACE] "#!lua name=lib\\n..."
FCALL fn numkeys [key ...] [arg ...]`,
    },
  },

  examples: [
    {
      id: "pipeline-rtt",
      title: "What pipelining saves",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Model: 1,000 SET commands, 0.3 ms network round trip, 2 µs server time each.
const n = 1000;
const rttMs = 0.3;
const serverMs = 0.002;

const oneByOne = n * (rttMs + serverMs);
const batchSize = 100;
const batches = Math.ceil(n / batchSize);
const pipelined = batches * rttMs + n * serverMs;

console.log("sequential:", oneByOne.toFixed(1), "ms");
console.log("pipelined in batches of 100:", pipelined.toFixed(1), "ms");
console.log("speed-up:", Math.round(oneByOne / pipelined) + "x");`,
      expectedOutput: `sequential: 302.0 ms
pipelined in batches of 100: 5.0 ms
speed-up: 60x`,
      explanation: "Server work is identical in both cases; the difference is the number of round trips. Batching (here 100 commands per write) also keeps client and server buffers bounded. Very large pipelines make Redis buffer all replies in memory, so batches of hundreds to a few thousand commands are typical.",
    },
    {
      id: "watch-retry-model",
      title: "WATCH: a version-check model",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Every write bumps a per-key version; WATCH remembers the version.
const store = new Map([["balance:alice", { value: 50, version: 1 }]]);
function write(key, value) {
  const prev = store.get(key);
  store.set(key, { value, version: (prev ? prev.version : 0) + 1 });
}

function transfer(amount, interfere) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const watched = store.get("balance:alice").version;   // WATCH
    const balance = store.get("balance:alice").value;     // GET
    if (balance < amount) return "insufficient (attempt " + attempt + ")";
    if (interfere && attempt === 1) write("balance:alice", balance - 45); // other client
    // EXEC: run only if nobody wrote the watched key
    if (store.get("balance:alice").version !== watched) {
      console.log("attempt", attempt, "EXEC -> nil, retrying");
      continue;
    }
    write("balance:alice", balance - amount);
    return "ok, balance " + store.get("balance:alice").value;
  }
  return "gave up";
}

console.log(transfer(10, true));`,
      expectedOutput: `attempt 1 EXEC -> nil, retrying
insufficient (attempt 2)`,
      explanation: "The first attempt read 50, but another client spent 45 before EXEC, so the watched key changed and EXEC aborted. The retry re-reads 5 and correctly refuses. Without WATCH, the transfer would have written 40, silently overwriting the other client's spend.",
    },
    {
      id: "lua-transfer",
      title: "Atomic transfer as a Lua script",
      level: "advanced",
      language: "bash",
      code: `# transfer.lua
# local from = tonumber(redis.call('GET', KEYS[1]) or '0')
# local amount = tonumber(ARGV[1])
# if from < amount then return redis.error_reply('INSUFFICIENT_FUNDS') end
# redis.call('DECRBY', KEYS[1], amount)
# redis.call('INCRBY', KEYS[2], amount)
# return from - amount

$ redis-cli SET acct:{u1}:a 50
OK
$ redis-cli --eval transfer.lua acct:{u1}:a acct:{u1}:b , 10
(integer) 40
$ redis-cli --eval transfer.lua acct:{u1}:a acct:{u1}:b , 100
(error) INSUFFICIENT_FUNDS`,
      explanation: "The script reads, checks and writes with no possibility of interleaving and never needs a retry. Both keys share the hash tag `{u1}` so in Cluster they live in the same slot (scripts may only touch keys of one slot). In `redis-cli --eval`, keys and args are separated by ` , `.",
    },
    {
      id: "node-multi",
      title: "Real-world: transactions and scripts in node-redis",
      level: "real-world",
      language: "javascript",
      code: `// Pipelined MULTI/EXEC: one round trip, isolated execution.
const [, , count] = await redis
  .multi()
  .hSet("order:981", { status: "paid", paidAt: Date.now() })
  .zAdd("orders:paid", { score: Date.now(), value: "981" })
  .incr("stats:paid")
  .exec();

// WATCH-based check-and-set with retries (isolated connection required).
await redis.executeIsolated(async (conn) => {
  for (let i = 0; i < 5; i++) {
    await conn.watch("inventory:sku-1");
    const stock = Number(await conn.get("inventory:sku-1"));
    if (stock <= 0) { await conn.unwatch(); throw new Error("sold out"); }
    try {
      await conn.multi().set("inventory:sku-1", String(stock - 1)).exec();
      return;
    } catch (err) {
      if (err.name !== "WatchError") throw err; // aborted: retry
    }
  }
  throw new Error("too much contention");
});`,
      explanation: "node-redis sends MULTI…EXEC in one pipelined write. WATCH state lives on a connection, so it must run on an isolated (non-shared) connection; node-redis v4 throws `WatchError` when EXEC returns nil. (In node-redis v5 the equivalent is a dedicated client from a pool.) For a hot SKU the Lua/`DECR` approach is better because WATCH retries pile up under contention.",
    },
  ],

  internals: `### How MULTI queues commands

After \`MULTI\` the client gets the \`CLIENT_MULTI\` flag. Each command is validated (existence, arity) and appended to \`client->mstate\`; an invalid one sets a dirty flag that makes \`EXEC\` fail with \`EXECABORT\`. \`EXEC\` then loops over the queue calling each command, with no event-loop iteration in between, so nothing interleaves. The whole transaction is propagated to replicas and the AOF wrapped in \`MULTI\`/\`EXEC\`, so replicas apply it atomically too.

### How WATCH is implemented

Each database keeps a \`watched_keys\` dictionary: key → list of clients watching it. Any command that modifies a key calls \`signalModifiedKey()\` → \`touchWatchedKey()\`, which flags those clients \`CLIENT_DIRTY_CAS\`. \`EXEC\` on a dirty client returns a null reply without running anything. Cost is O(1) per modification, which is why WATCH is cheap.

### Scripts

Redis embeds Lua 5.1. A script runs inside the main thread with \`redis.call\` (errors abort the script) or \`redis.pcall\` (errors returned as values). Writes made before an error are **not** undone. While a script exceeds \`busy-reply-threshold\` (formerly \`lua-time-limit\`), other clients receive \`BUSY\` errors; \`SCRIPT KILL\` works only if the script has not written yet, otherwise \`SHUTDOWN NOSAVE\` is the only way out.

> [!WARNING]
> Pipelining does not make a batch atomic, and MULTI does not make a batch transactional in the SQL sense (no rollback, no read-your-writes inside the queue). Choose the tool for the guarantee you actually need.`,

  mistakes: [
    {
      title: "Expecting a pipeline to be atomic",
      explanation: "A pipeline only batches network I/O. Another client's command can run between your pipelined commands.",
      wrong: { language: "javascript", code: `// Not atomic!\nconst p = redis.pipeline();\np.get("stock"); p.decr("stock");\nawait p.exec();` },
      right: { language: "javascript", code: `await redis.eval("if tonumber(redis.call('GET', KEYS[1])) > 0 then return redis.call('DECR', KEYS[1]) end return -1", 1, "stock");` },
    },
    {
      title: "Reading inside MULTI and using the value",
      explanation: "Inside MULTI, GET replies `QUEUED`; the value only arrives in EXEC's results, too late to decide anything. Read before MULTI (with WATCH) or use a script.",
    },
    {
      title: "Building scripts with string interpolation instead of KEYS/ARGV",
      explanation: "Interpolating values creates a new script (new SHA) for every call, filling the script cache, and hides keys from Cluster routing. Pass keys in KEYS and values in ARGV.",
      wrong: { language: "javascript", code: `redis.eval(\`return redis.call('INCRBY', 'quota:\${user}', \${n})\`, 0);` },
      right: { language: "javascript", code: `redis.eval("return redis.call('INCRBY', KEYS[1], ARGV[1])", 1, \`quota:\${user}\`, n);` },
    },
    {
      title: "Long-running scripts",
      explanation: "A script iterating over a large collection blocks the whole server. Keep scripts O(small) and move heavy processing to the application with SCAN-style iteration.",
    },
  ],

  bestPractices: [
    "Pipeline independent commands in bounded batches (hundreds to low thousands).",
    "Use a single atomic command when one exists; use Lua/Functions for read-decide-write; use WATCH only when contention is low.",
    "Always pass keys through KEYS and values through ARGV; keep all keys of a script in one hash slot for Cluster.",
    "Load shared scripts as Functions (Redis 7+) or rely on the client's EVALSHA caching.",
    "Validate command types in tests: MULTI has no rollback, so a runtime error leaves partial writes.",
  ],

  interview: [
    {
      question: "What is the difference between pipelining and MULTI/EXEC?",
      answer: "Pipelining is a client-side network optimisation: send many commands, then read many replies, saving round trips. Commands from other clients can still interleave. MULTI/EXEC is a server-side guarantee: queued commands run sequentially with no other commands in between. They are often combined to get both.",
      level: "intermediate",
    },
    {
      question: "Do Redis transactions roll back?",
      answer: "No. If a command is rejected while queuing, EXEC aborts everything. If a command fails during execution (e.g. wrong type), its error is returned in the results array and the other commands still apply. Redis argues such errors are programming bugs; the design keeps the engine simple and fast.",
      level: "intermediate",
    },
    {
      question: "How does WATCH work and when would you choose Lua instead?",
      answer: "WATCH marks keys; any modification by another client (or expiry) before EXEC flags the connection and EXEC returns nil, so the client retries. It is optimistic concurrency, cheap when conflicts are rare. Under high contention retries waste work, and logic needing reads is awkward, so a Lua script/Function that reads, decides and writes atomically on the server is better.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "multi-exec-model",
      title: "Model MULTI/EXEC/WATCH semantics",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`createServer()\` returning \`{ set, get, incr, client }\`. \`set(k, v)\`, \`get(k)\`, \`incr(k)\` are immediate commands from "other clients". \`client()\` returns a connection with:

- \`watch(...keys)\`
- \`multi()\` → start queuing
- \`queue(cmd, ...args)\` where cmd is \`"SET" | "GET" | "INCR"\`; returns \`"QUEUED"\`, or \`"ERR"\` for an unknown command (which marks the transaction as aborted)
- \`exec()\` → \`null\` if any watched key was written since \`watch\`; \`"EXECABORT"\` if a queued command was unknown; otherwise an array of results. A runtime error (INCR on a non-integer) is returned in its slot as the string \`"ERR not integer"\` and the other commands still run.

After \`exec\`, watches and the queue are cleared. Track writes with a per-key version number.`,
      requirements: ["Per-key versions incremented on every write", "WATCH remembers versions", "Unknown command → EXECABORT", "Runtime errors do not roll back"],
      input: `const s = createServer(); const c = s.client(); c.multi(); c.queue("SET", "a", "1"); c.queue("INCR", "a"); c.exec()`,
      expectedOutput: `[ 'OK', 2 ]`,
      starter: `function createServer() {
  const data = new Map();
  return {
    set(k, v) { data.set(k, String(v)); return "OK"; },
    get(k) { return data.has(k) ? data.get(k) : null; },
    incr(k) { const n = Number(data.get(k) ?? 0) + 1; data.set(k, String(n)); return n; },
    client() {
      const q = [];
      return {
        watch() {},
        multi() {},
        queue(cmd, ...args) { q.push([cmd, args]); return "QUEUED"; },
        exec() { return []; },
      };
    },
  };
}
`,
      hints: [
        "Keep `versions = new Map()` and a `write(k, v)` helper used by SET and INCR that bumps the version.",
        "`watch` stores `[key, versions.get(key) ?? 0]` pairs; `exec` compares them with the current versions.",
        "In `exec`, run each queued command inside try/catch and push `\"ERR not integer\"` on failure.",
      ],
      tests: [
        { description: "plain transaction returns all results", call: `(() => { const s = createServer(); const c = s.client(); c.multi(); c.queue("SET", "a", "1"); c.queue("INCR", "a"); c.queue("GET", "a"); return c.exec(); })()`, expected: ["OK", 2, "2"] },
        { description: "watched key modified → null and nothing runs", call: `(() => { const s = createServer(); s.set("bal", "50"); const c = s.client(); c.watch("bal"); s.set("bal", "5"); c.multi(); c.queue("SET", "bal", "40"); return [c.exec(), s.get("bal")]; })()`, expected: [null, "5"] },
        { description: "untouched watch succeeds", call: `(() => { const s = createServer(); s.set("bal", "50"); const c = s.client(); c.watch("bal"); s.set("other", "x"); c.multi(); c.queue("SET", "bal", "40"); return [c.exec(), s.get("bal")]; })()`, expected: [["OK"], "40"] },
        { description: "runtime error does not roll back", call: `(() => { const s = createServer(); s.set("name", "ada"); const c = s.client(); c.multi(); c.queue("INCR", "n"); c.queue("INCR", "name"); c.queue("SET", "done", "y"); return [c.exec(), s.get("n"), s.get("done")]; })()`, expected: [[1, "ERR not integer", "OK"], "1", "y"] },
        { description: "unknown command aborts everything", call: `(() => { const s = createServer(); const c = s.client(); c.multi(); c.queue("SET", "a", "1"); const r = c.queue("FLY", "a"); return [r, c.exec(), s.get("a")]; })()`, expected: ["ERR", "EXECABORT", null], hidden: true },
        { description: "watches are cleared after exec", call: `(() => { const s = createServer(); const c = s.client(); c.watch("k"); s.set("k", "1"); c.multi(); c.exec(); s.set("k", "2"); c.multi(); c.queue("GET", "k"); return c.exec(); })()`, expected: ["2"], hidden: true },
      ],
      solution: `function createServer() {
  const data = new Map();
  const versions = new Map();
  const write = (k, v) => {
    data.set(k, String(v));
    versions.set(k, (versions.get(k) ?? 0) + 1);
  };
  const commands = {
    SET: (k, v) => { write(k, v); return "OK"; },
    GET: (k) => (data.has(k) ? data.get(k) : null),
    INCR: (k) => {
      const cur = data.get(k) ?? "0";
      if (!/^-?\\d+$/.test(cur)) throw new Error("not integer");
      const n = Number(cur) + 1;
      write(k, n);
      return n;
    },
  };
  return {
    set: commands.SET,
    get: commands.GET,
    incr: commands.INCR,
    client() {
      let watched = [];
      let queue = [];
      let aborted = false;
      const reset = () => { watched = []; queue = []; aborted = false; };
      return {
        watch(...keys) {
          for (const k of keys) watched.push([k, versions.get(k) ?? 0]);
        },
        multi() { queue = []; aborted = false; },
        queue(cmd, ...args) {
          if (!commands[cmd]) { aborted = true; return "ERR"; }
          queue.push([cmd, args]);
          return "QUEUED";
        },
        exec() {
          const dirty = watched.some(([k, v]) => (versions.get(k) ?? 0) !== v);
          const wasAborted = aborted;
          const q = queue;
          reset();
          if (wasAborted) return "EXECABORT";
          if (dirty) return null;
          return q.map(([cmd, args]) => {
            try { return commands[cmd](...args); }
            catch { return "ERR not integer"; }
          });
        },
      };
    },
  };
}`,
      explanation: "Versions play the role of Redis's `touchWatchedKey` flagging: any write after WATCH makes EXEC return null. A queue-time error aborts the whole transaction, while an execution-time error only fills its own slot, so earlier and later commands still apply: exactly Redis's no-rollback semantics. Clearing state after EXEC mirrors how EXEC always unwatches.",
    },
    {
      kind: "self-check",
      id: "lua-capped-incr",
      title: "Write a Lua script: increment with a cap",
      difficulty: "medium",
      language: "text",
      prompt: "Write a Lua script for `EVAL` that increments `KEYS[1]` by `ARGV[1]` only if the result would not exceed `ARGV[2]`, sets a TTL of `ARGV[3]` seconds when the key is created, and returns the new value, or `-1` if the cap would be exceeded. Show the `EVAL` call for key `seats:show:7`, increment 2, cap 100, TTL 86400.",
      requirements: ["Use KEYS and ARGV, no interpolated values", "Convert ARGV strings with tonumber", "Set the TTL only when the key did not exist", "Return -1 without writing when over the cap"],
      hints: ["`redis.call('GET', KEYS[1])` returns false (not nil) for a missing key in Lua.", "Compute `current + inc` first, compare to the cap, and only then call INCRBY."],
      checklist: [
        "The script reads the current value with `tonumber(redis.call('GET', KEYS[1]) or '0')`",
        "It returns -1 before any write when `current + inc > cap`",
        "It calls INCRBY with the increment and EXPIRE only when the key was missing",
        "The EVAL call passes numkeys = 1, then the key, then the three arguments",
      ],
      solution: `local current = tonumber(redis.call('GET', KEYS[1]) or '0')
local inc = tonumber(ARGV[1])
local cap = tonumber(ARGV[2])
if current + inc > cap then
  return -1
end
local existed = redis.call('EXISTS', KEYS[1]) == 1
local value = redis.call('INCRBY', KEYS[1], inc)
if not existed then
  redis.call('EXPIRE', KEYS[1], tonumber(ARGV[3]))
end
return value

-- call:
-- EVAL "<script above>" 1 seats:show:7 2 100 86400`,
      explanation: "Because the script runs atomically, the check and the increment cannot be separated by another client's booking, so the cap is never exceeded. The TTL is set in the same atomic step as creation, so no immortal keys. Missing keys come back from `redis.call('GET')` as `false`, hence the `or '0'`.",
    },
  ],

  quiz: [
    {
      id: "q-exec-error",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`name` holds \"ada\". What does EXEC return?",
      code: { language: "bash", code: `MULTI\nSET x 1\nINCR name\nSET y 2\nEXEC` },
      options: [
        "(nil): the transaction is rolled back",
        "EXECABORT error",
        "1) OK 2) (error) ERR value is not an integer… 3) OK",
        "1) OK and then execution stops",
      ],
      answer: 2,
      explanation: "INCR name is valid syntax, so it is queued. At execution it fails, its error is returned in place and the other commands run. No rollback.",
    },
    {
      id: "q-watch-nil",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "When does EXEC return nil (a null reply)?",
      options: [
        "When any queued command errors at runtime",
        "When a WATCHed key was modified (or expired) after WATCH",
        "When the transaction contains a read command",
        "When the server is a replica",
      ],
      answer: 1,
      explanation: "A null EXEC reply means the optimistic check failed: a watched key changed, so nothing was executed.",
    },
    {
      id: "q-pipeline-atomic",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Commands sent in one pipeline are guaranteed to execute without other clients' commands in between.",
      answer: false,
      explanation: "Pipelining is a network optimisation only. Use MULTI/EXEC or a script for isolation.",
    },
    {
      id: "q-keys-argv",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Why should keys be passed through `KEYS[]` rather than built inside a Lua script? (Select all that apply)",
      options: [
        "Cluster uses them to route the script and check all keys are in one slot",
        "It lets the same script (same SHA) be reused with different keys",
        "Lua cannot concatenate strings",
        "ACLs and tooling can see which keys a script accesses",
      ],
      answers: [0, 1, 3],
      explanation: "Declared keys allow routing, slot checks and key-permission checks, and keep the script body constant so EVALSHA caching works. Lua can concatenate strings with `..`.",
    },
  ],

  recap: [
    "Pipelining saves round trips but gives no isolation.",
    "MULTI/EXEC executes a queue in isolation; there is no rollback for runtime errors.",
    "WATCH implements optimistic check-and-set: EXEC returns nil if a watched key changed.",
    "Lua scripts and Redis 7 Functions run read-decide-write logic atomically on the server.",
    "Declare keys in KEYS, values in ARGV, and keep scripts short because they block the server.",
  ],

  flashcards: [
    { id: "fc-pipe", kind: "definition", front: "Pipelining", back: "Sending many commands without waiting for replies, then reading replies in order. Saves RTTs; not atomic." },
    { id: "fc-rollback", kind: "concept", front: "Does MULTI/EXEC roll back?", back: "No. Queue-time errors abort EXEC entirely; runtime errors are returned per command and the rest still run." },
    { id: "fc-watch", kind: "syntax", front: "Optimistic update pattern?", back: "`WATCH k` → `GET k` → compute → `MULTI` → writes → `EXEC`; if EXEC returns nil, retry." },
    { id: "fc-functions", kind: "interview", front: "Redis Functions vs EVAL?", back: "Functions (7.0+) are named, persisted and replicated libraries called with FCALL; EVAL scripts are ad-hoc and cached by SHA only until restart." },
  ],

  references: [
    { label: "Redis docs: Pipelining", url: "https://redis.io/docs/latest/develop/use/pipelining/" },
    { label: "Redis docs: Transactions", url: "https://redis.io/docs/latest/develop/interact/transactions/" },
    { label: "Redis docs: Scripting with Lua", url: "https://redis.io/docs/latest/develop/interact/programmability/eval-intro/" },
    { label: "Redis docs: Functions", url: "https://redis.io/docs/latest/develop/interact/programmability/functions-intro/" },
  ],
};

const foundations: Module = {
  slug: "redis-foundations",
  title: "Redis Foundations: Architecture, Strings, Expiry and Atomicity",
  level: "beginner",
  introduction: `This module builds the mental model every later topic depends on: Redis is a single-threaded server of typed in-memory structures that speaks RESP. You will learn why individual commands are atomic, how strings, counters and TTLs work (and how expired keys are really removed), and how to group work efficiently and safely with pipelining, MULTI/EXEC/WATCH and Lua scripts.`,
  objectives: [
    "Explain Redis's execution model and its consequences for latency and atomicity",
    "Use strings, counters and TTLs correctly, including SET options",
    "Choose between pipelining, transactions, WATCH and Lua for a given problem",
    "Place Redis 7/8 and Valkey in the current ecosystem",
  ],
  lessons: [redisArchitecture, stringsAndExpiry, pipeliningTransactions],
  quiz: [
    {
      id: "m1-why-fast",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the main reason a single Redis instance can handle so many operations per second?",
      options: [
        "It runs every command on a separate thread",
        "Data is in memory in specialised structures, executed by a lock-free single-threaded event loop",
        "It skips the network entirely",
        "It compresses all values",
      ],
      answer: 1,
      explanation: "In-memory structures make commands cheap and the event loop avoids locking overhead. The network remains the main cost, mitigated with pipelining.",
    },
    {
      id: "m1-ttl",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does the last command return?",
      code: { language: "bash", code: `SET k v PX 1000\nAPPEND k x\nPTTL k  # 10 ms after SET` },
      options: ["-1", "about 990", "-2", "1000"],
      answer: 1,
      explanation: "APPEND modifies in place and keeps the TTL, so roughly 990 ms remain.",
    },
    {
      id: "m1-tool",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "You need to decrement stock only if it is above zero, under heavy contention for a flash sale. Which approach is best?",
      options: [
        "GET then SET from the application",
        "A pipeline containing GET and DECR",
        "WATCH/MULTI/EXEC with retries",
        "A Lua script (or DECR plus compensating INCR) executed atomically on the server",
      ],
      answer: 3,
      optionNotes: ["Races and loses updates.", "Pipelines are not atomic and cannot branch on the GET result.", "Correct but thrashes with retries under heavy contention.", null],
      explanation: "Server-side atomic logic never conflicts, so it scales under contention where optimistic WATCH retries would pile up.",
    },
    {
      id: "m1-licence",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Valkey is a BSD-licensed fork of Redis 7.2.4 hosted by the Linux Foundation.",
      answer: true,
      explanation: "It was created in 2024 after Redis 7.4 moved to RSALv2/SSPLv1.",
    },
    {
      id: "m1-expiry-text",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which `SET` option keeps a key's existing TTL when overwriting its value?",
      accepted: ["KEEPTTL"],
      explanation: "`SET key value KEEPTTL` (Redis 6.0+) replaces the value without clearing the TTL.",
    },
  ],
  assignment: {
    title: "Build a tested mini key-value server",
    brief: "Extend the mini store from the exercises into a small in-memory server model in JavaScript with strings, counters, TTLs, MULTI/EXEC/WATCH and a RESP encoder, then compare its behaviour with a real Redis or Valkey instance using `redis-cli`.",
    requirements: [
      "Support SET (NX, XX, PX, KEEPTTL), GET, INCR, DEL, PTTL, EXPIRE with an injected clock",
      "Implement MULTI/EXEC/WATCH with per-key versions and no rollback",
      "Encode every command your tests send as RESP and assert the exact bytes",
      "Run the same command sequences against a real server (Docker `redis:8` or `valkey/valkey:8`) and record the replies",
    ],
    acceptanceCriteria: [
      "Unit tests cover lazy expiry at the exact deadline, SET clearing TTL and INCR keeping it",
      "A test shows EXEC returning null after a concurrent write to a watched key",
      "Your model's replies match the real server's for all recorded sequences",
    ],
    stretchGoals: ["Implement an active-expiry sampler and measure how many cycles it needs to reclaim 10,000 expired keys"],
  },
  summary: [
    "Commands execute serially on one thread: each command is atomic; slow commands block everyone.",
    "Strings hold any bytes and integer counters; SET options give atomic conditional writes.",
    "TTLs are absolute timestamps removed lazily on access and actively by sampling.",
    "Pipelining saves round trips; MULTI/EXEC isolates; WATCH adds optimistic checks; Lua makes read-decide-write atomic.",
  ],
};

export default foundations;
