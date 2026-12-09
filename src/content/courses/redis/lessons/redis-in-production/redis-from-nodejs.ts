import type { Lesson } from "@/types/content";

const redisFromNodejs: Lesson = {
  slug: "redis-from-nodejs",
  title: "Redis from Node.js: Clients, Connections, Pipelining and Serialisation",
  level: "advanced",
  minutes: 45,
  summary: "Use node-redis and ioredis correctly in a Node.js 24 service: one long-lived client, error handling and reconnection, timeouts, pipelining, dedicated connections for blocking and pub/sub, safe serialisation, typed key builders, graceful shutdown and realistic tests.",
  objectives: [
    "Create, configure and share a single Redis client per process with node-redis v5 or ioredis",
    "Handle connection errors, reconnection with backoff and jitter, and command timeouts without crashing or hanging requests",
    "Explain auto-pipelining, explicit pipelines and MULTI from the client's point of view",
    "Use dedicated connections for blocking commands and subscribers",
    "Serialise values safely (JSON, dates, binary) behind a typed key/value wrapper",
    "Shut down gracefully and test Redis code against a real server",
  ],
  keyConcepts: ["node-redis v5", "ioredis", "Long-lived client", "error event", "Reconnect strategy", "Exponential backoff with jitter", "Offline queue", "Command timeout", "Auto-pipelining", "duplicate() connections", "Serialisation", "Key builder", "Graceful shutdown", "Testcontainers"],

  what: `A **Redis client library** turns JavaScript calls such as \`client.get("user:1")\` into RESP commands on a TCP (or TLS) socket, parses replies back into JavaScript values, and manages the connection's lifecycle: connecting, authenticating, selecting the protocol (RESP2 or RESP3), reconnecting after failures and queueing commands while disconnected.

In Node.js there are two mainstream clients:

- **node-redis** (\`npm i redis\`), maintained by Redis. Version 5 is current; it exposes camelCase command methods (\`hSet\`, \`zRangeWithScores\`), promise-based APIs, RESP3 support, client-side caching and built-in modules (JSON, Search, Time Series). Redis recommends it for new projects.
- **ioredis**, older and still widely used (BullMQ is built on it). It has first-class Cluster and Sentinel support, \`enableAutoPipelining\`, and a slightly different option set.

This lesson is about using either one **correctly in a long-running service**: the parts that do not show up in a "hello world" but decide whether a Redis outage becomes slow responses or a crashed fleet.`,

  why: `Most Redis incidents in Node.js services are caused by the application, not by Redis:

- A missing \`error\` listener lets a dropped connection emit an unhandled \`error\` event, which **crashes the process**. Every instance restarts at once when Redis fails over.
- Creating a client **per request** exhausts file descriptors and \`maxclients\`, adds a TCP/TLS/AUTH handshake to every request, and leaks connections on error paths.
- With default settings, commands issued while disconnected sit in an **offline queue**; a request handler awaiting \`get()\` can hang for many seconds, so a cache outage becomes an API outage.
- Using the shared client for \`BLPOP\` or \`SUBSCRIBE\` **blocks or repurposes** the connection every other request depends on.
- \`JSON.stringify\` silently turns \`Date\` into strings and drops \`undefined\`, \`Map\` and \`BigInt\` (the last one throws), producing subtle bugs after a cache round trip.

Getting these few decisions right once, in a small wrapper module, removes a whole class of production problems.`,

  how: `A client object owns **one TCP connection** (ioredis Cluster and node-redis pools own several). Commands are written to the socket in order, and because Redis replies in the same order, the client matches replies to promises with a simple FIFO queue: no request ids are needed.

1. **Connect once at startup.** Create the client, attach an \`error\` listener, \`await client.connect()\` (node-redis) or let ioredis connect automatically, and export the instance.
2. **Concurrent calls are pipelined.** When many \`await\`-ed calls are issued in the same event-loop turn, both clients write them back to back to the socket without waiting for each reply. node-redis does this by default; ioredis does it with \`enableAutoPipelining: true\`. N commands cost about one round trip instead of N.
3. **On disconnect** the client emits \`error\`/\`end\`/\`reconnecting\` events and calls your **reconnect strategy** to decide the delay before the next attempt (or to give up). Commands issued meanwhile go to the **offline queue** unless you disable it, in which case they fail fast.
4. **Blocking and pub/sub** commands change a connection's behaviour (it waits for a reply, or only receives pushed messages), so they get their own connection via \`client.duplicate()\`.
5. **On shutdown** you stop accepting work, let in-flight commands finish, then close the connection cleanly (\`close()\` in node-redis v5, \`quit()\` in ioredis and node-redis v4).`,

  subtopics: [
    {
      title: "node-redis v5 vs ioredis",
      body: `| | node-redis v5 (\`redis\`) | ioredis |
|---|---|---|
| Maintainer | Redis | Redis (community-originated) |
| Connect | explicit \`await client.connect()\` | automatic (or \`lazyConnect: true\`) |
| Command style | camelCase methods: \`hSet\`, \`zAdd\`, \`sendCommand([...])\` | lowercase: \`hset\`, \`zadd\`, \`call(...)\` |
| Auto-pipelining | always, per event-loop tick | opt-in: \`enableAutoPipelining\` |
| Explicit pipeline | \`client.multi()...execAsPipeline()\` | \`redis.pipeline()...exec()\` → \`[err, result][]\` |
| Transactions | \`client.multi()...exec()\` | \`redis.multi()...exec()\` |
| Cluster / Sentinel | \`createCluster\`, \`createSentinel\` | \`new Redis.Cluster\`, \`sentinels\` option |
| RESP3 | \`createClient({ RESP: 3 })\` | RESP2 |
| Close | \`close()\` (v5; \`quit()\` deprecated), \`destroy()\` for immediate | \`quit()\`, \`disconnect()\` for immediate |

Pick one per codebase. Libraries you depend on may bring their own (BullMQ requires an ioredis connection), which is fine: they are separate connections anyway.`,
      code: {
        language: "typescript",
        code: `// node-redis v5
import { createClient } from "redis";
const client = createClient({ url: process.env.REDIS_URL, RESP: 3 });
client.on("error", (err) => logger.warn({ err }, "redis error"));
await client.connect();

// ioredis
import Redis from "ioredis";
const redis = new Redis(process.env.REDIS_URL!, { enableAutoPipelining: true });
redis.on("error", (err) => logger.warn({ err }, "redis error"));`,
      },
    },
    {
      title: "One long-lived client, and why the error listener is mandatory",
      body: `Both clients are **EventEmitters**. Node's rule for EventEmitters is that an \`error\` event with no listener is thrown, which in a server becomes an uncaught exception and kills the process. Network blips, failovers, \`CLIENT KILL\`, idle timeouts on cloud load balancers and TLS renegotiation all emit \`error\`. The listener does not need to do much (log, increment a metric); its existence is what matters.

Create the client in a module that runs once at startup and import it everywhere. Per-request clients cost a TCP handshake, a TLS handshake (several round trips), an \`AUTH\`/\`HELLO\` exchange and a file descriptor, multiply connection counts by request concurrency, and leak when an exception skips \`close()\`.

> [!TIP]
> Set a **client name** (\`name\` option, or \`CLIENT SETNAME\`) such as \`orders-api\`. \`CLIENT LIST\` on the server then tells you which service owns which connections, which is invaluable when \`connected_clients\` spikes.`,
    },
    {
      title: "Reconnection, offline queue and timeouts",
      body: `**Reconnect strategy.** node-redis calls \`socket.reconnectStrategy(retries, cause)\`; return a delay in ms, \`false\` to stop, or an \`Error\`. ioredis calls \`retryStrategy(times)\`; return a delay or \`null\` to stop. Use **exponential backoff with jitter** so that a hundred app instances do not reconnect in lockstep and stampede a recovering server (the same thundering-herd idea as cache stampedes in Module 3).

**Offline queue.** While disconnected, commands are queued and replayed after reconnecting. That is convenient for a short blip, but it means a request can wait for the entire outage. For cache lookups prefer to **fail fast** and fall back to the database: node-redis \`disableOfflineQueue: true\`; ioredis \`enableOfflineQueue: false\` and a small \`maxRetriesPerRequest\` (default 20, each retry waiting for a reconnect).

**Timeouts.** Set a connect timeout (\`socket.connectTimeout\` / \`connectTimeout\`) and bound each call: ioredis has \`commandTimeout\`; with node-redis, wrap calls in a timeout helper (for example \`Promise.race\` with a timer, or an \`AbortSignal\`-aware wrapper). A cache should answer in single-digit milliseconds; anything above ~50-100 ms is better treated as a miss.`,
      code: {
        language: "typescript",
        code: `const client = createClient({
  url: process.env.REDIS_URL,
  name: "orders-api",
  disableOfflineQueue: true,            // cache: fail fast instead of queueing
  socket: {
    connectTimeout: 2_000,
    reconnectStrategy: (retries) =>     // exponential backoff, capped, with jitter
      Math.min(2 ** retries * 50, 5_000) * (0.5 + Math.random() / 2),
  },
});`,
      },
    },
    {
      title: "Pipelines and transactions from the client",
      body: `**Auto-pipelining**: \`await Promise.all(ids.map((id) => client.get(\`user:\${id}\`)))\` sends all GETs in one write and waits for one batch of replies. A loop with \`await\` inside sends one command per round trip and is N times slower.

**Explicit pipeline**: groups commands into a single write and returns all replies together. node-redis: \`client.multi().set(...).incr(...).execAsPipeline()\`. ioredis: \`redis.pipeline().set(...).incr(...).exec()\`, which resolves to \`[[err, result], ...]\` so one failed command does not reject the whole batch. Pipelines are **not atomic**; other clients' commands can interleave.

**MULTI/EXEC**: \`client.multi()...exec()\` wraps the batch in MULTI/EXEC so Redis runs it atomically (semantics in Module 1). With \`WATCH\` (optimistic locking), the WATCH, reads and MULTI must happen on the **same connection**, which matters if you use pools.`,
    },
    {
      title: "Dedicated connections: blocking commands and subscribers",
      body: `- A connection in **subscriber mode** (\`SUBSCRIBE\`/\`PSUBSCRIBE\` in RESP2) can only run subscribe-related commands. node-redis: \`const sub = client.duplicate(); await sub.connect(); await sub.subscribe("events", onMessage)\`. ioredis similarly requires a separate instance for subscribing.
- **Blocking commands** (\`BLPOP\`, \`BRPOPLPUSH\`/\`BLMOVE\`, \`XREADGROUP BLOCK\`, \`WAIT\`) hold the connection until data arrives. On the shared client, every other command would queue behind them. Use a duplicate connection per blocking consumer, or node-redis v5's \`createClientPool()\` which hands out isolated connections.
- Queue libraries such as BullMQ (Module 4) create the connections they need; give them a connection config, not your shared client.

> [!WARNING]
> With RESP3, node-redis can multiplex pushes on a normal connection, but keeping subscribers separate is still the simplest model to reason about and monitor.`,
    },
    {
      title: "Serialisation, binary data and key builders",
      body: `Redis stores **bytes**. Clients encode JS strings as UTF-8 and return strings by default. Everything else is your job:

- **JSON** is the usual format for objects. Watch the gaps: \`Date\` becomes an ISO string and comes back as a string; \`undefined\` properties disappear; \`Map\`/\`Set\` become \`{}\`; \`BigInt\` throws. Use a reviver for dates, or store epoch milliseconds explicitly.
- **Numbers** come back as strings (\`"42"\`) from GET/HGET; \`INCR\` returns a number. Convert at the boundary.
- **Binary** (images, compressed payloads, protobuf): node-redis v5 uses type mapping (\`client.withTypeMapping({ [RESP_TYPES.BLOB_STRING]: Buffer })\`); ioredis has \`getBuffer\`/\`hgetallBuffer\` variants.
- **Hashes** flatten one level: nested objects must be JSON-encoded per field.

Centralise **key names** in one module: \`keys.user(id)\` → \`app:v3:user:42\`. A builder enforces the prefix and version (bump \`v3\` to invalidate a whole cache generation), validates parts that would break patterns (\`:\`, \`*\`, spaces), and gives one place to add Cluster hash tags (\`{order:42}\`, Module 5).`,
      code: {
        language: "typescript",
        code: `// A typed cache wrapper: keys, TTL and (de)serialisation in one place.
type CacheSpec<T> = { key: (id: string) => string; ttlSeconds: number; revive?: (raw: any) => T };

export function typedCache<T>(spec: CacheSpec<T>) {
  return {
    async get(id: string): Promise<T | null> {
      const raw = await client.get(spec.key(id));
      if (raw === null) return null;
      const parsed = JSON.parse(raw);
      return spec.revive ? spec.revive(parsed) : (parsed as T);
    },
    async set(id: string, value: T): Promise<void> {
      await client.set(spec.key(id), JSON.stringify(value), {
        expiration: { type: "EX", value: spec.ttlSeconds }, // node-redis v5; v4 used { EX: n }
      });
    },
  };
}

export const userCache = typedCache<User>({
  key: (id) => \`app:v3:user:\${id}\`,
  ttlSeconds: 300,
  revive: (u) => ({ ...u, createdAt: new Date(u.createdAt) }),
});`,
      },
    },
    {
      title: "Graceful shutdown and testing",
      body: `**Shutdown.** On \`SIGTERM\` (Kubernetes, ECS, systemd): stop accepting HTTP requests, wait for in-flight work, close queue workers, then close Redis. \`client.close()\` (node-redis v5) / \`redis.quit()\` (ioredis) waits for pending replies before closing; \`destroy()\`/\`disconnect()\` drops them immediately. Closing Redis before the HTTP server finishes causes "client is closed" errors on the last requests.

**Testing.** Mocks (\`ioredis-mock\`, hand-written fakes) are fast but drift from real semantics: TTL edge cases, Lua, \`WATCH\`, encodings, error replies and Cluster cross-slot errors. For integration tests run a **real Redis** in Docker, typically with Testcontainers (\`new GenericContainer("redis:8").withExposedPorts(6379).start()\`) or a docker-compose service in CI. Use a unique key prefix per test (or \`FLUSHDB\` between tests on a dedicated instance), and keep pure logic (key builders, backoff, serialisation) in functions you can unit-test without Redis at all.`,
    },
  ],

  syntax: {
    body: "A production-ready node-redis v5 module (display-only; it needs Node.js and a Redis server):",
    code: {
      language: "typescript",
      filename: "src/redis.ts",
      code: `import { createClient } from "redis";

export const redis = createClient({
  url: process.env.REDIS_URL ?? "redis://localhost:6379",
  name: "orders-api",
  RESP: 3,
  disableOfflineQueue: true,
  socket: {
    connectTimeout: 2_000,
    reconnectStrategy: (retries, cause) => {
      if (retries > 20) return new Error("Redis unreachable", { cause });
      return Math.min(2 ** retries * 50, 5_000) * (0.5 + Math.random() / 2);
    },
  },
});

redis.on("error", (err) => metrics.increment("redis.error", { code: err.code }));
redis.on("reconnecting", () => metrics.increment("redis.reconnecting"));

await redis.connect();

export async function withTimeout<T>(p: Promise<T>, ms = 100): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(\`redis timeout after \${ms}ms\`)), ms);
  });
  try { return await Promise.race([p, timeout]); } finally { clearTimeout(timer!); }
}

process.once("SIGTERM", async () => {
  await httpServer.close();   // stop new requests, finish in-flight ones
  await redis.close();        // drains pending replies, then closes
});`,
    },
  },

  examples: [
    {
      id: "round-trips",
      title: "Sequential awaits vs pipelined calls",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A fake client: each "flush" of queued commands costs one network round trip.
function createFakeClient() {
  const store = new Map([["user:1", "Ada"], ["user:2", "Linus"], ["user:3", "Grace"]]);
  let queue = [];
  let roundTrips = 0;
  return {
    get(key) {
      return new Promise((resolve) => {
        queue.push(() => resolve(store.get(key) ?? null));
        if (queue.length === 1) {
          // like node-redis: flush everything queued in this tick as one write
          queueMicrotask(() => {
            roundTrips++;
            const batch = queue; queue = [];
            batch.forEach((reply) => reply());
          });
        }
      });
    },
    get roundTrips() { return roundTrips; },
  };
}

const ids = [1, 2, 3];

const a = createFakeClient();
for (const id of ids) await a.get("user:" + id);       // one command per round trip
console.log("sequential:", a.roundTrips);

const b = createFakeClient();
const names = await Promise.all(ids.map((id) => b.get("user:" + id)));
console.log("pipelined:", b.roundTrips, names);`,
      expectedOutput: `sequential: 3
pipelined: 1 [ 'Ada', 'Linus', 'Grace' ]`,
      explanation: "The fake client batches every command issued in the same tick into one flush, which is how node-redis auto-pipelining (and ioredis with `enableAutoPipelining`) behaves. An `await` inside a loop forces a round trip per key; `Promise.all` lets the client send them together. At 1 ms RTT and 100 keys this is the difference between 100 ms and about 1 ms.",
    },
    {
      id: "backoff-jitter",
      title: "Reconnect delays: plain exponential vs full jitter",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Deterministic pseudo-random generator so the output is reproducible.
function lcg(seed) {
  let s = seed;
  return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
}

const exponential = (retries) => Math.min(2 ** retries * 50, 5000);
const fullJitter = (retries, rand) => Math.round(rand() * exponential(retries));

console.log("exp   :", [0, 1, 2, 3, 4, 5, 6, 7].map(exponential));

// Ten app instances lose Redis at the same moment. When do they retry (attempt 3)?
const instances = Array.from({ length: 10 }, (_, i) => lcg(i + 1));
const plain = new Set(instances.map(() => exponential(3)));
const jittered = new Set(instances.map((rand) => fullJitter(3, rand)));
console.log("distinct retry times without jitter:", plain.size);
console.log("distinct retry times with jitter   :", jittered.size);`,
      expectedOutput: `exp   : [ 50, 100, 200, 400, 800, 1600, 3200, 5000 ]
distinct retry times without jitter: 1
distinct retry times with jitter   : 10`,
      explanation: "Without jitter every instance retries at exactly the same moment, so a recovering Redis (or a freshly promoted replica) receives a synchronized burst of connections and AUTH/HELLO handshakes. Full jitter spreads the same expected delay uniformly between 0 and the cap. Note the cap: unbounded exponential backoff would leave instances waiting minutes after Redis is already back.",
    },
    {
      id: "json-roundtrip",
      title: "What survives a JSON round trip through Redis",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const original = {
  id: 7,
  createdAt: new Date("2025-03-01T10:00:00Z"),
  nickname: undefined,
  tags: new Set(["a", "b"]),
};

const stored = JSON.stringify(original);          // what SET would store
console.log(stored);

const naive = JSON.parse(stored);
console.log(typeof naive.createdAt, "nickname" in naive, naive.tags);

// Revive dates explicitly and encode sets as arrays.
const encode = (o) => JSON.stringify({ ...o, tags: [...o.tags] });
const decode = (s) => {
  const o = JSON.parse(s);
  return { ...o, createdAt: new Date(o.createdAt), tags: new Set(o.tags) };
};
const back = decode(encode(original));
console.log(back.createdAt instanceof Date, back.tags.has("b"));`,
      expectedOutput: `{"id":7,"createdAt":"2025-03-01T10:00:00.000Z","tags":{}}
string false {}
true true`,
      explanation: "A cached object that round-trips through `JSON.stringify` loses its `Date` type, drops `undefined` properties and turns a `Set` into `{}`. Code that later calls `user.createdAt.getTime()` crashes only on cache hits, which makes the bug intermittent. Encode/decode explicitly in one typed wrapper instead of sprinkling `JSON.parse` across the codebase.",
    },
    {
      id: "ioredis-pipeline",
      title: "Real-world: ioredis pipeline, MULTI and a blocking worker",
      level: "real-world",
      language: "typescript",
      code: `import Redis from "ioredis";

const redis = new Redis(process.env.REDIS_URL!, {
  enableAutoPipelining: true,
  enableOfflineQueue: false,
  maxRetriesPerRequest: 1,
  commandTimeout: 200,
  retryStrategy: (times) => Math.min(2 ** times * 50, 5_000),
});
redis.on("error", (err) => log.warn({ err }, "redis"));

// Pipeline: one round trip, per-command results, not atomic
const results = await redis.pipeline()
  .hset("user:42", { name: "Ada", plan: "pro" })
  .expire("user:42", 3600)
  .zincrby("leaderboard", 10, "user:42")
  .exec();                       // [[null, 2], [null, 1], [null, "10"]]
for (const [err] of results!) if (err) log.error({ err }, "pipeline command failed");

// MULTI: atomic batch
await redis.multi().decrby("stock:sku-1", 1).lpush("orders", "o-991").exec();

// Blocking consumer on its own connection
const worker = redis.duplicate();
while (running) {
  const item = await worker.blpop("jobs", 5);   // waits up to 5 s
  if (item) await handle(JSON.parse(item[1]));
}
await worker.quit();`,
      explanation: "Each ioredis pipeline result is an `[error, value]` tuple, so check errors per command. `MULTI` makes the two writes atomic. The blocking `BLPOP` runs on a duplicated connection; on the shared client it would delay every other command by up to 5 seconds. For real job processing use BullMQ or Streams consumer groups (Module 4) instead of a hand-rolled BLPOP loop.",
    },
  ],

  internals: `### Reply matching

Redis guarantees replies arrive in request order on a connection. Clients keep a **command queue** of pending promises: writing a command pushes its resolver, and the RESP parser shifts one resolver per complete reply. This is why pipelining needs no ids, and why a single connection must never be shared by code that changes its mode (\`SUBSCRIBE\`, \`MONITOR\`, blocking commands) without the client knowing.

### Auto-pipelining in node-redis

Commands are encoded and appended to a write buffer; the socket write is scheduled for the end of the current tick. Everything issued synchronously (for example by \`Promise.all\`) becomes one \`socket.write\`, one TCP segment burst and one batch of replies, cutting syscalls on both sides. Redis reads the whole buffer and executes commands one by one, so there is no atomicity, just fewer round trips.

### Reconnection state machine

On socket \`close\`, the client rejects (or keeps queued, depending on options) commands that were **already written** but unanswered, since it cannot know whether they executed, then enters \`reconnecting\`. After a successful reconnect it re-sends \`HELLO\`/\`AUTH\`, \`CLIENT SETNAME\`, \`SELECT\`, and re-subscribes channels on subscriber connections, then flushes the offline queue. Commands that were in flight during the drop may therefore have executed **zero or one** times: non-idempotent writes (\`INCR\`, \`LPUSH\`) retried blindly can be applied twice.

### TLS and handshakes

A \`rediss://\` URL enables TLS. A fresh connection costs TCP (1 RTT) + TLS 1.3 (1 RTT) + \`HELLO 3 AUTH user pass\` (1 RTT), which is why pooling or reusing connections matters far more than micro-optimising commands.`,

  mistakes: [
    {
      title: "No error listener",
      explanation: "An EventEmitter `error` without a listener is thrown. During a failover every instance of the service crashes simultaneously.",
      wrong: { language: "typescript", code: `const client = createClient({ url });\nawait client.connect();` },
      right: { language: "typescript", code: `const client = createClient({ url });\nclient.on("error", (err) => log.warn({ err }, "redis error"));\nawait client.connect();` },
    },
    {
      title: "Awaiting inside a loop",
      explanation: "Each iteration waits for a full round trip before sending the next command. Issue the commands together and let the client pipeline them, or use MGET/HMGET.",
      wrong: { language: "typescript", code: `const users = [];\nfor (const id of ids) users.push(await client.get(\`user:\${id}\`));` },
      right: { language: "typescript", code: `const users = await client.mGet(ids.map((id) => \`user:\${id}\`));\n// or: await Promise.all(ids.map((id) => client.get(\`user:\${id}\`)))` },
    },
    {
      title: "Blocking or subscribing on the shared client",
      explanation: "`BLPOP` holds the connection for its timeout; `SUBSCRIBE` (RESP2) switches it into a mode where normal commands fail. Every request sharing the client stalls or errors.",
      wrong: { language: "typescript", code: `await client.subscribe("invalidations", onMsg); // the app's main client` },
      right: { language: "typescript", code: `const sub = client.duplicate();\nsub.on("error", onRedisError);\nawait sub.connect();\nawait sub.subscribe("invalidations", onMsg);` },
    },
    {
      title: "Letting cache reads wait for the whole outage",
      explanation: "With the offline queue enabled and no timeout, `await cache.get()` hangs while Redis is down, so a cache problem becomes request timeouts. Fail fast and fall back to the source of truth.",
      wrong: { language: "typescript", code: `const cached = await client.get(key); // may wait for reconnect` },
      right: { language: "typescript", code: `let cached = null;\ntry { cached = await withTimeout(client.get(key), 50); }\ncatch (err) { metrics.increment("cache.bypass"); }\nreturn cached ? JSON.parse(cached) : loadFromDb(id);` },
    },
    {
      title: "Blindly retrying non-idempotent commands",
      explanation: "If the connection drops after `INCRBY balance 100` was sent, you do not know whether it ran. Retrying may apply it twice. Make writes idempotent (SET with a request id, Lua scripts that check an idempotency key) before enabling automatic retries.",
    },
  ],

  bestPractices: [
    "Create one client per process at startup, name it, attach `error` (and `reconnecting`) listeners, and export it from a single module.",
    "Use a capped exponential backoff with jitter for reconnection, and decide per use case between fail-fast (caches) and queue-and-wait (critical writes with idempotency).",
    "Bound every Redis call with a timeout appropriate to its role; treat cache timeouts as misses and record a metric.",
    "Let the client pipeline concurrent calls (`Promise.all`, `mGet`, explicit pipelines) instead of awaiting inside loops.",
    "Give blocking commands, subscribers and queue libraries their own connections via `duplicate()` or the library's connection options.",
    "Centralise key building and (de)serialisation in typed helpers; include a version segment in cache keys.",
    "Close Redis last on shutdown, after the HTTP server and workers have drained.",
    "Run integration tests against a real Redis (Testcontainers or a CI service) and unit-test pure helpers without it.",
  ],

  interview: [
    {
      question: "Why should a Node.js service use a single shared Redis client rather than one per request?",
      answer: "A client holds a persistent connection; creating one costs TCP, TLS and AUTH/HELLO round trips plus a file descriptor, often several milliseconds versus sub-millisecond commands. Per-request clients multiply connection counts (hitting `maxclients`), leak on error paths and defeat pipelining. A single client multiplexes concurrent requests over one socket because Redis replies in order. Exceptions: blocking commands, subscribers and WATCH-based transactions need dedicated or pooled connections.",
      level: "intermediate",
    },
    {
      question: "Redis fails over and your API latency spikes to 30 seconds. What client settings would you look at?",
      answer: "The offline queue and retry settings. By default commands issued while disconnected are queued and retried (ioredis `maxRetriesPerRequest` defaults to 20), so requests wait for the whole failover. For cache reads, disable the offline queue (or lower retries), add per-command timeouts, and fall back to the database. Also check the reconnect strategy has a cap and jitter, and that Sentinel/Cluster-aware clients are used so they discover the new primary quickly.",
      level: "advanced",
    },
    {
      question: "What is the difference between a pipeline and MULTI/EXEC from a client's perspective?",
      answer: "Both send several commands in one round trip. A pipeline is purely a network optimisation: other clients' commands can interleave, and each command succeeds or fails independently. MULTI/EXEC queues the commands on the server and executes them atomically and in isolation at EXEC; combined with WATCH it provides optimistic concurrency, but it requires all of WATCH/MULTI/EXEC on the same connection. Neither provides rollback.",
      level: "intermediate",
    },
    {
      question: "How would you test code that uses Redis?",
      answer: "Split pure logic (key builders, serialisation, backoff, rate-limit math) into functions with fast unit tests. Test the Redis-touching code against a real Redis started by Testcontainers or a CI service container, isolating tests with unique key prefixes or FLUSHDB on a dedicated instance. Mocks are acceptable for higher-level tests where Redis is incidental, but they miss TTL, Lua, WATCH and Cluster semantics.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "reconnect-strategy",
      title: "Write a reconnect strategy with cap, jitter and give-up",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `makeReconnectStrategy({ baseMs, capMs, maxRetries, random })` returning a function `(retries) => number | false`. For `retries > maxRetries` return `false` (stop reconnecting). Otherwise compute `exp = Math.min(capMs, baseMs * 2 ** retries)` and return `Math.round(exp / 2 + random() * exp / 2)` (\"equal jitter\": at least half the delay, plus a random half). `random` is injected so the function is testable.",
      requirements: ["Return false once retries exceeds maxRetries", "Never exceed capMs", "Use the injected random function, not Math.random"],
      input: `makeReconnectStrategy({ baseMs: 100, capMs: 1000, maxRetries: 5, random: () => 0 })(2)`,
      expectedOutput: "200",
      starter: `function makeReconnectStrategy({ baseMs, capMs, maxRetries, random }) {
  return (retries) => baseMs * 2 ** retries;
}
`,
      hints: [
        "Check the give-up condition first.",
        "Cap the exponential value before applying jitter, so the result is always between exp/2 and exp.",
        "`Math.round(exp / 2 + random() * exp / 2)`.",
      ],
      tests: [
        { description: "random 0 gives half the delay", call: `makeReconnectStrategy({ baseMs: 100, capMs: 1000, maxRetries: 5, random: () => 0 })(2)`, expected: 200 },
        { description: "random ~1 gives about the full delay", call: `makeReconnectStrategy({ baseMs: 100, capMs: 1000, maxRetries: 5, random: () => 0.999 })(1)`, expected: 200 },
        { description: "capped", call: `makeReconnectStrategy({ baseMs: 100, capMs: 1000, maxRetries: 50, random: () => 0.5 })(20)`, expected: 750 },
        { description: "gives up after maxRetries", call: `makeReconnectStrategy({ baseMs: 100, capMs: 1000, maxRetries: 3, random: () => 0.5 })(4)`, expected: false },
        { description: "retry exactly at maxRetries still allowed", call: `makeReconnectStrategy({ baseMs: 10, capMs: 1000, maxRetries: 3, random: () => 0 })(3)`, expected: 40, hidden: true },
      ],
      solution: `function makeReconnectStrategy({ baseMs, capMs, maxRetries, random }) {
  return (retries) => {
    if (retries > maxRetries) return false;
    const exp = Math.min(capMs, baseMs * 2 ** retries);
    return Math.round(exp / 2 + random() * exp / 2);
  };
}`,
      explanation: "The returned function has the same shape as node-redis's `socket.reconnectStrategy` (returning `false` stops reconnecting). Capping keeps reconnection responsive after long outages, and jitter de-synchronises a fleet of instances so a recovering server is not hit by a reconnect storm. Injecting `random` makes the policy deterministic in tests.",
    },
    {
      kind: "code",
      id: "key-builder",
      title: "A namespaced, versioned key builder",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `createKeys(app, version)` returning `{ key(...parts), tagged(tag, ...parts) }`.\n\n- `key(\"user\", 42)` → `\"shop:v3:user:42\"` for `createKeys(\"shop\", 3)`.\n- Each part is converted with `String(part)`. A part that is empty or contains `:`, `*`, `?`, `[`, `]`, `{`, `}` or whitespace must throw an `Error` with message `invalid key part: <part>`.\n- `tagged(tag, ...parts)` wraps the validated tag in a Cluster hash tag right after the version: `tagged(\"order-7\", \"items\")` → `\"shop:v3:{order-7}:items\"`.",
      requirements: ["Prefix every key with app and v<version>", "Validate every part including the tag", "Use a hash tag in tagged keys"],
      input: `createKeys("shop", 3).key("user", 42)`,
      expectedOutput: `"shop:v3:user:42"`,
      starter: `function createKeys(app, version) {
  return {
    key: (...parts) => [app, ...parts].join(":"),
    tagged: (tag, ...parts) => [app, tag, ...parts].join(":"),
  };
}
`,
      hints: [
        "Write a `check(part)` helper that converts with `String` and tests a regular expression.",
        "A character class such as `/[:*?\\[\\]{}\\s]/` catches the forbidden characters.",
        "Build `[app, \"v\" + version, ...]` and join with `:`; for tagged keys insert `\"{\" + tag + \"}\"`.",
      ],
      tests: [
        { description: "plain key", call: `createKeys("shop", 3).key("user", 42)`, expected: "shop:v3:user:42" },
        { description: "tagged key", call: `createKeys("shop", 3).tagged("order-7", "items")`, expected: "shop:v3:{order-7}:items" },
        { description: "rejects colon", call: `(() => { try { createKeys("shop", 1).key("user", "a:b"); return "no error"; } catch (e) { return e.message; } })()`, expected: "invalid key part: a:b" },
        { description: "rejects glob characters", call: `(() => { try { createKeys("shop", 1).key("user*"); return "no error"; } catch (e) { return e.message; } })()`, expected: "invalid key part: user*" },
        { description: "rejects empty and whitespace", call: `["", "a b"].map((p) => { try { createKeys("s", 1).key(p); return "ok"; } catch (e) { return e.message; } })`, expected: ["invalid key part: ", "invalid key part: a b"], hidden: true },
        { description: "validates the tag too", call: `(() => { try { createKeys("s", 1).tagged("{x}", "y"); return "ok"; } catch (e) { return e.message; } })()`, expected: "invalid key part: {x}", hidden: true },
      ],
      solution: `function createKeys(app, version) {
  const check = (part) => {
    const s = String(part);
    if (s.length === 0 || /[:*?\\[\\]{}\\s]/.test(s)) throw new Error("invalid key part: " + s);
    return s;
  };
  const prefix = [app, "v" + version];
  return {
    key: (...parts) => [...prefix, ...parts.map(check)].join(":"),
    tagged: (tag, ...parts) => [...prefix, "{" + check(tag) + "}", ...parts.map(check)].join(":"),
  };
}`,
      explanation: "Centralising key construction prevents typos, keeps every key under an app prefix (so `SCAN MATCH shop:*` and ACL key patterns work), and lets you invalidate an entire cache generation by bumping the version. Rejecting glob and separator characters stops user input from producing keys that collide or that break `MATCH` patterns. Hash tags force related keys into one Cluster slot so multi-key commands and transactions keep working (Module 5).",
    },
  ],

  quiz: [
    {
      id: "q-error-listener",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What happens in a Node.js process if a node-redis client emits `error` and no `error` listener is attached?",
      options: ["The error is silently ignored", "The client logs it and reconnects", "The error is thrown and, unhandled, crashes the process", "The command is retried automatically"],
      answer: 2,
      explanation: "EventEmitter throws on an unlistened `error` event. Always attach a listener to every client, including duplicates.",
    },
    {
      id: "q-roundtrips",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With an auto-pipelining client and 2 ms round-trip time, roughly how long does this take for 50 ids (ignore server time)?",
      code: { language: "javascript", code: `for (const id of ids) await client.get("user:" + id);` },
      options: ["About 2 ms", "About 100 ms", "About 50 ms", "It depends on maxclients"],
      answer: 1,
      explanation: "Each `await` waits for one reply before the next command is issued, so auto-pipelining cannot batch anything: 50 round trips × 2 ms.",
    },
    {
      id: "q-duplicate",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which of these should run on a dedicated connection rather than the shared client?",
      options: ["BLPOP jobs 5", "SUBSCRIBE invalidations (RESP2)", "MGET a b c", "XREADGROUP ... BLOCK 2000", "INCR counter"],
      answers: [0, 1, 3],
      explanation: "Blocking commands hold the connection until data arrives or timeout, and RESP2 subscriber mode prevents normal commands. MGET and INCR are ordinary fast commands.",
    },
    {
      id: "q-json-date",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "After `JSON.parse(JSON.stringify({ at: new Date() }))`, `at` is a `Date` object again.",
      answer: false,
      explanation: "`Date` serialises to an ISO string and parses back as a string. Revive it explicitly.",
    },
    {
      id: "q-offline-queue",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A read-through product cache must never make requests slower than going straight to PostgreSQL. Which client configuration fits best?",
      options: [
        "Default offline queue and unlimited retries",
        "Disable the offline queue, add a short per-command timeout, and fall back to the database on error",
        "Open a new client per request so failures are isolated",
        "Use MULTI for every read",
      ],
      answer: 1,
      optionNotes: ["Requests wait for the whole outage.", null, "Adds handshakes to every request and still hangs on connect.", "MULTI adds overhead and does not help availability."],
      explanation: "Fail fast and degrade: a cache is an optimisation, so its failures should become misses, not latency.",
    },
    {
      id: "q-close",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "In node-redis v5, which client method gracefully closes the connection after pending replies arrive (replacing the deprecated `quit()`)?",
      accepted: ["close", "close()", "client.close()"],
      explanation: "`close()` waits for pending commands; `destroy()` closes immediately and rejects them.",
    },
  ],

  recap: [
    "One long-lived, named client per process; always attach an `error` listener.",
    "Reconnect with capped exponential backoff plus jitter; choose fail-fast or queueing per use case, and time-bound every call.",
    "Concurrent calls are pipelined automatically; awaiting in a loop costs one round trip per command.",
    "Blocking commands, subscribers and queue libraries need their own connections.",
    "Serialise through typed helpers (dates, numbers, binary), build keys in one module, close Redis last, and test against a real server.",
  ],

  flashcards: [
    { id: "fc-error-listener", kind: "mistake", front: "Why must every Redis client have an `error` listener?", back: "An unlistened `error` event on an EventEmitter is thrown and crashes the Node.js process." },
    { id: "fc-offline-queue", kind: "concept", front: "Offline queue", back: "Commands issued while disconnected are buffered and sent after reconnect. Disable for caches so requests fail fast." },
    { id: "fc-duplicate", kind: "syntax", front: "node-redis: get a separate connection for SUBSCRIBE", back: "`const sub = client.duplicate(); sub.on('error', h); await sub.connect(); await sub.subscribe(ch, fn)`" },
    { id: "fc-jitter", kind: "concept", front: "Why add jitter to reconnect backoff?", back: "So many clients do not retry at the same instant and overwhelm a recovering server." },
    { id: "fc-pipeline-results", kind: "syntax", front: "Shape of ioredis `pipeline().exec()` results", back: "An array of `[error, result]` tuples, one per command." },
  ],

  references: [
    { label: "node-redis (GitHub, docs and v4→v5 migration guide)", url: "https://github.com/redis/node-redis" },
    { label: "Redis docs: Node.js client guide", url: "https://redis.io/docs/latest/develop/clients/nodejs/" },
    { label: "ioredis (GitHub)", url: "https://github.com/redis/ioredis" },
    { label: "Redis docs: Pipelining", url: "https://redis.io/docs/latest/develop/use/pipelining/" },
    { label: "Testcontainers for Node.js", url: "https://node.testcontainers.org/" },
  ],
};

export default redisFromNodejs;
