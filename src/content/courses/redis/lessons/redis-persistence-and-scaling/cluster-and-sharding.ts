import type { Lesson } from "@/types/content";

const clusterAndSharding: Lesson = {
  slug: "cluster-and-sharding",
  title: "Redis Cluster: Hash Slots, Hash Tags, Redirections, Resharding and Failover",
  level: "advanced",
  minutes: 50,
  summary: "How Redis Cluster shards data across primaries with 16384 hash slots, how hash tags keep related keys together, how clients follow MOVED and ASK redirections, how slots migrate during resharding, and how the cluster detects failures and promotes replicas without Sentinel.",
  objectives: [
    "Compute a key's hash slot (CRC16 mod 16384) and use hash tags to co-locate related keys",
    "Explain why multi-key commands, transactions and Lua scripts must stay within one slot",
    "Describe how cluster-aware clients route commands and handle MOVED and ASK redirections",
    "Walk through a slot migration (resharding) and explain the IMPORTING/MIGRATING states",
    "Explain cluster failure detection (PFAIL/FAIL), replica election and when the cluster stops accepting writes",
    "Decide between a single instance, Sentinel, Redis Cluster and client-side sharding",
  ],
  keyConcepts: ["Sharding", "Hash slot", "CRC16 mod 16384", "Hash tags {...}", "CROSSSLOT", "MOVED redirection", "ASK redirection", "Slot migration / resharding", "Cluster bus", "Gossip", "PFAIL / FAIL", "Config epoch", "cluster-require-full-coverage", "Cluster-aware client"],

  what: `**Redis Cluster** is Redis's built-in way to **shard** a dataset across several primaries, each with its own replicas, so that memory and write throughput scale beyond one machine.

The keyspace is divided into **16384 hash slots**. Every key belongs to exactly one slot, \`CRC16(key) mod 16384\`, and every slot is owned by exactly one primary at a time. A three-primary cluster might give slots 0-5460 to node A, 5461-10922 to node B and 10923-16383 to node C. Nodes talk to each other over a separate **cluster bus** (by default the client port + 10000) using a gossip protocol, and replicas of a failed primary are promoted automatically, so Cluster provides sharding *and* high availability without Sentinel.

Clients are **cluster-aware**: they keep a map of slot → node, send each command straight to the node that owns the key, and update their map when a node answers with a **redirection** (\`MOVED\` or \`ASK\`). There is no proxy in the data path.`,

  why: `Replication (previous lesson) copies the *same* data to every node, so it scales reads and availability but not **dataset size** or **write throughput**: every write still goes to one primary, and the whole dataset must fit in one machine's RAM. When a cache grows to hundreds of gigabytes, or a counter-heavy workload needs more writes per second than one event loop can execute, you must split the data.

Sharding by hand (the app hashing keys to N servers) works until you need to add a server, move data, fail over a shard, or run a multi-key command. Redis Cluster standardises all of that: a fixed slot space that can be rebalanced online, built-in failover per shard, and a protocol that every major client library understands.

The price is a set of rules your data model must follow: **multi-key operations only work when all keys are in the same slot**, there is only database 0 in Redis Open Source cluster mode, and clients must handle redirections and topology changes. Most "we moved to Cluster and things broke" incidents come from ignoring those rules, so this lesson focuses on them.`,

  how: `1. **Slot computation.** For each key the client computes \`HASH_SLOT = CRC16(key) mod 16384\` (CRC16-XMODEM). If the key contains a **hash tag**, a non-empty substring between the first \`{\` and the next \`}\`, only that substring is hashed, so \`{user:42}:cart\` and \`{user:42}:profile\` land in the same slot.
2. **Routing.** On connect, the client calls \`CLUSTER SHARDS\` (Redis 7+; \`CLUSTER SLOTS\` on older versions) to learn which node owns which slot ranges, and sends each command to the owner.
3. **MOVED.** If the client's map is stale (a slot moved permanently), the node replies \`-MOVED 3999 10.0.0.12:6379\`. The client retries there and refreshes its slot map.
4. **ASK.** While a slot is *being* migrated, the source node answers for keys it still has, and replies \`-ASK 3999 10.0.0.12:6379\` for keys already moved. The client sends \`ASKING\` followed by the command to the target **for that one request only**, without updating its map.
5. **Failure handling.** Nodes ping each other over the cluster bus. A node that does not answer within \`cluster-node-timeout\` is flagged **PFAIL** (possible failure) by its observers; when a majority of primaries report it, it becomes **FAIL**. Its replicas then hold an election: the first replica to win votes from a majority of primaries increments the **config epoch**, promotes itself and takes over the slots.
6. **Coverage.** By default (\`cluster-require-full-coverage yes\`) if any slot has no reachable owner the whole cluster stops serving queries, because a partial answer could be wrong.`,

  subtopics: [
    {
      title: "Hash slots and hash tags",
      body: `Why 16384? It is small enough that the slot bitmap (2 KB) fits in every gossip heartbeat, and large enough to spread data across up to about 1000 primaries (the recommended upper limit).

The hash covers the **whole key**, so \`user:1000\` and \`user:1001\` are usually on different nodes. That is good for spreading load and bad for any command that touches both. **Hash tags** give you control: only the content of the first non-empty \`{...}\` is hashed.

| Key | Hashed part | Slot |
|---|---|---|
| \`user:1000\` | \`user:1000\` | 1649 |
| \`{user:1000}:cart\` | \`user:1000\` | 1649 |
| \`cart:{user:1000}\` | \`user:1000\` | 1649 |
| \`{}:a\` | \`{}:a\` (empty tag is ignored) | 4330 |
| \`a{b}{c}\` | \`b\` (first tag only) | 3300 |

Use tags that are **high-cardinality** (a user ID, an order ID). Tagging everything with \`{app}\` puts the whole dataset in one slot on one node: a **hot slot** that defeats sharding.`,
      code: {
        language: "bash",
        code: `127.0.0.1:7000> CLUSTER KEYSLOT foo
(integer) 12182
127.0.0.1:7000> CLUSTER KEYSLOT {user:1000}:cart
(integer) 1649
127.0.0.1:7000> CLUSTER COUNTKEYSINSLOT 1649
(integer) 3`,
      },
    },
    {
      title: "Multi-key commands, transactions and scripts",
      body: `A node can only execute a command if it owns every key involved. Commands such as \`MGET\`, \`MSET\`, \`SUNION\`, \`SINTERSTORE\`, \`RENAME\`, \`ZUNIONSTORE\`, \`BLMOVE\`, \`MULTI/EXEC\` blocks and \`EVAL\`/\`FCALL\` scripts with several keys fail with \`-CROSSSLOT Keys in request don't hash to the same slot\` unless all keys share a slot (some clients split \`MGET\`/\`MSET\` across nodes for you, which makes them non-atomic).

The rules that follow:

- Design key names with hash tags for every group of keys that must be updated atomically: \`{order:981}:items\`, \`{order:981}:status\`.
- Lua scripts must declare every key in \`KEYS[]\` (never build key names inside the script), so the client can route the call and the server can check the slot.
- \`KEYS\`, \`SCAN\`, \`FLUSHALL\`, \`DBSIZE\` act on **one node**: to scan the cluster, iterate over every primary.
- Classic \`PUBLISH\` is broadcast to every node; use **sharded pub/sub** (\`SPUBLISH\`/\`SSUBSCRIBE\`, Redis 7.0+) for high-volume channels (see Module 4).
- Redis Open Source cluster mode supports only **database 0** (\`SELECT 1\` fails). Valkey 9.0 added support for multiple numbered databases in cluster mode; check your server's docs before relying on it.`,
      code: {
        language: "bash",
        code: `127.0.0.1:7000> MSET user:1 a user:2 b
(error) CROSSSLOT Keys in request don't hash to the same slot
127.0.0.1:7000> MSET {user:1}:name Ada {user:1}:plan pro
OK
127.0.0.1:7000> SINTERSTORE {team:7}:both {team:7}:a {team:7}:b
(integer) 4`,
      },
    },
    {
      title: "Redirections: MOVED and ASK",
      body: `Cluster nodes do not proxy requests. If you send a command to the wrong node it answers with an error that tells you where to go:

- **\`-MOVED <slot> <host:port>\`**: the slot is permanently owned by another node. Retry there and **update the slot map** (most clients refresh the whole map with \`CLUSTER SHARDS\`, because one move usually means others moved too).
- **\`-ASK <slot> <host:port>\`**: the slot is mid-migration and this particular key has already been moved. Send \`ASKING\` and then the command to the target node, **once**, and keep the slot map unchanged: other keys of the slot may still be on the source.

A well-behaved client also caps the number of redirections per command (typically 5 to 16) so a misconfigured cluster cannot cause an infinite loop, and refreshes the topology on connection errors, because a failover changes owners without any \`MOVED\` being sent to the old node's clients.

\`redis-cli -c\` follows redirections for you, which is handy for exploring.`,
      code: {
        language: "bash",
        code: `$ redis-cli -p 7000 GET foo
(error) MOVED 12182 127.0.0.1:7002

$ redis-cli -c -p 7000 GET foo        # -c = cluster mode, follows redirects
-> Redirected to slot [12182] located at 127.0.0.1:7002
"bar"`,
      },
    },
    {
      title: "Resharding: migrating slots online",
      body: `Adding a primary does nothing until slots are moved to it. Moving a slot is an online, key-by-key process:

1. On the target: \`CLUSTER SETSLOT <slot> IMPORTING <source-id>\`.
2. On the source: \`CLUSTER SETSLOT <slot> MIGRATING <target-id>\`.
3. Repeatedly \`CLUSTER GETKEYSINSLOT <slot> <count>\` on the source and \`MIGRATE target-host port "" 0 timeout KEYS k1 k2 ...\`, which atomically copies each key to the target and deletes it from the source.
4. \`CLUSTER SETSLOT <slot> NODE <target-id>\` on both nodes (and ideally all primaries) to finalise ownership; the new owner bumps its config epoch and the change spreads by gossip.

During steps 1-3 the source serves keys it still has and returns \`ASK\` for missing ones; the target only accepts commands for that slot if they are preceded by \`ASKING\`. You rarely run these by hand: \`redis-cli --cluster reshard\` and \`redis-cli --cluster rebalance\` drive the whole process, and managed services do it for you.

**Big keys hurt here**: \`MIGRATE\` of a 2 GB sorted set blocks both nodes while it serialises and transfers (see the memory lesson in Module 6). Newer releases are introducing atomic, replication-based slot migration (Valkey 9.0 ships it, and recent Redis 8.x releases describe a similar feature); check the release notes of the version you run before relying on it.`,
      code: {
        language: "bash",
        code: `# Create a 3-primary, 3-replica cluster from six running nodes
redis-cli --cluster create 10.0.0.1:6379 10.0.0.2:6379 10.0.0.3:6379 \\
  10.0.0.4:6379 10.0.0.5:6379 10.0.0.6:6379 --cluster-replicas 1

# Add a fourth primary and move ~4096 slots to it
redis-cli --cluster add-node 10.0.0.7:6379 10.0.0.1:6379
redis-cli --cluster rebalance 10.0.0.1:6379 --cluster-use-empty-masters

# Health check: every slot covered, no open (half-migrated) slots
redis-cli --cluster check 10.0.0.1:6379`,
      },
    },
    {
      title: "Failure detection, failover and availability",
      body: `Every node pings a few random nodes each second and any node it has not heard from in half of \`cluster-node-timeout\`. Gossip messages carry each sender's view of other nodes, so failure reports spread.

- **PFAIL**: this node has not received a valid reply from X within \`cluster-node-timeout\` (default 15000 ms).
- **FAIL**: a node collects PFAIL/FAIL reports about X from a **majority of primaries** within a validity window, marks X as FAIL and broadcasts it.
- **Replica election**: replicas of the failed primary wait a short delay (shorter for replicas with a larger replication offset), then request votes. Primaries vote at most once per epoch; a replica that gets votes from a majority of primaries increments \`currentEpoch\`, promotes itself and claims the slots with its new **config epoch**. Higher config epochs win conflicting slot claims.

Consequences for availability:

- A shard with no healthy replica cannot fail over. \`cluster-allow-replica-migration\` lets a spare replica move to an orphaned primary.
- A minority partition (fewer than half the primaries) stops accepting writes after \`cluster-node-timeout\`, which bounds split-brain writes, but as with Sentinel, **acknowledged writes can still be lost** because replication is asynchronous.
- With \`cluster-require-full-coverage yes\` (default) one shard without an owner makes the whole cluster refuse queries. Setting it to \`no\` lets the remaining shards serve their slots, which is usually preferable for caches.
- Odd numbers of primaries spread across zones (for example 3 primaries + 3 replicas over three zones, each replica in a different zone from its primary) survive the loss of one zone.`,
    },
    {
      title: "Choosing a scaling strategy",
      body: `| Need | Option |
|---|---|
| Data fits in one node, need HA | Primary + replicas + **Sentinel** (or a managed HA instance) |
| Data or write rate exceeds one node | **Redis Cluster** (self-hosted or managed "cluster mode") |
| Many independent caches, no failover needs | Client-side sharding with consistent hashing, or a proxy such as Envoy's Redis proxy |
| Read-heavy, small dataset | Replicas for reads (accepting staleness) or **client-side caching** (\`CLIENT TRACKING\`) |

Before sharding, check whether you are really out of capacity: memory optimisation (Module 6), TTLs on cache keys, pipelining and the multi-threaded I/O in Redis 8 / Valkey 8 often postpone the need. Cluster adds operational and data-modelling cost; adopt it when one primary is genuinely not enough.

Most managed services (Amazon ElastiCache and MemoryDB, Google Memorystore, Azure Managed Redis, Redis Cloud) offer a cluster mode that speaks the same Cluster protocol, so the client-side rules in this lesson apply there too. Product names and engine options (Redis vs Valkey) change often; check the provider's current docs.`,
    },
  ],

  syntax: {
    body: "Minimal cluster node configuration and the commands you use to inspect a cluster:",
    code: {
      language: "bash",
      code: `# redis.conf for each cluster node
port 6379
cluster-enabled yes
cluster-config-file nodes-6379.conf    # written by Redis itself; never edit by hand
cluster-node-timeout 15000             # ms before a node is considered failing
cluster-require-full-coverage no       # keep serving healthy shards (good for caches)
cluster-allow-reads-when-down no
appendonly yes

# inspection
CLUSTER INFO                 # cluster_state:ok, cluster_slots_assigned:16384, epochs
CLUSTER SHARDS               # Redis 7+: shards, slot ranges, nodes and health
CLUSTER NODES                # one line per node (id, address, flags, slots)
CLUSTER KEYSLOT key          # which slot a key maps to
CLUSTER MYID
READONLY                     # on a replica connection: allow reads of its primary's slots`,
    },
  },

  examples: [
    {
      id: "cluster-keyslot",
      title: "Computing hash slots and honouring hash tags",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// CRC16-XMODEM, the checksum Redis Cluster uses
function crc16(str) {
  let crc = 0;
  for (const byte of new TextEncoder().encode(str)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function hashTag(key) {
  const start = key.indexOf("{");
  if (start === -1) return key;
  const end = key.indexOf("}", start + 1);
  if (end === -1 || end === start + 1) return key; // no "}" or empty tag: hash the whole key
  return key.slice(start + 1, end);
}

const keySlot = (key) => crc16(hashTag(key)) % 16384;

for (const key of ["foo", "user:1000", "user:1001", "{user:1000}:cart", "cart:{user:1000}", "{}:a", "a{b}{c}"]) {
  console.log(key.padEnd(18), keySlot(key));
}`,
      expectedOutput: `foo                12182
user:1000          1649
user:1001          5712
{user:1000}:cart   1649
cart:{user:1000}   1649
{}:a               4330
a{b}{c}            3300`,
      explanation: "`foo` → 12182 matches `CLUSTER KEYSLOT foo` on a real server. Adjacent IDs scatter across slots, while keys sharing the tag `{user:1000}` all map to 1649 wherever the tag appears in the key. An empty tag `{}` is ignored (the whole key is hashed) and only the first tag counts.",
    },
    {
      id: "cluster-moved",
      title: "A cluster-aware client following MOVED",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Server side: who really owns each slot range now
const owners = [
  { from: 0, to: 5460, node: "A" },
  { from: 5461, to: 10922, node: "B" },
  { from: 10923, to: 16383, node: "C" },
];
const ownerOf = (slot) => owners.find((r) => slot >= r.from && slot <= r.to).node;
const data = { A: new Map(), B: new Map(), C: new Map() };

function serverHandle(node, cmd, slot, key, value) {
  const owner = ownerOf(slot);
  if (owner !== node) return { error: "MOVED " + slot + " " + owner };
  if (cmd === "SET") { data[node].set(key, value); return { ok: "OK" }; }
  return { ok: data[node].get(key) ?? null };
}

// Client side: a cached slot map that starts out stale (thinks A owns everything)
const slotMap = new Map();
let redirects = 0;
function send(cmd, slot, key, value) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const node = slotMap.get(slot) ?? "A";
    const reply = serverHandle(node, cmd, slot, key, value);
    if (!reply.error) return reply.ok;
    const [, , target] = reply.error.split(" ");
    slotMap.set(slot, target);   // MOVED: remember the new owner
    redirects++;
  }
  throw new Error("too many redirects");
}

send("SET", 12182, "foo", "bar");
console.log(send("GET", 12182, "foo"), "redirects so far:", redirects);
send("SET", 1649, "user:1000", "Ada");
console.log(send("GET", 1649, "user:1000"), "redirects so far:", redirects);`,
      expectedOutput: `bar redirects so far: 1
Ada redirects so far: 1`,
      explanation: "The first command for slot 12182 hits node A, gets `MOVED 12182 C`, retries on C and caches the owner, so the `GET` goes straight to C. Slot 1649 really belongs to A, so no redirect happens. Real clients refresh the whole map with `CLUSTER SHARDS` on `MOVED` rather than one slot at a time, and cap redirects to avoid loops.",
    },
    {
      id: "cluster-ask",
      title: "Mid-migration: ASK versus MOVED",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Slot 1649 is migrating from A to D. Two of its three keys have been moved.
const source = new Map([["{user:1000}:cart", "3 items"]]);
const target = new Map([["{user:1000}:profile", "Ada"], ["{user:1000}:plan", "pro"]]);

function onSource(key) {
  if (source.has(key)) return source.get(key);
  return "-ASK 1649 D";               // slot is MIGRATING and this key is gone
}
function onTarget(key, asking) {
  if (!asking) return "-MOVED 1649 A"; // target only serves IMPORTING slots after ASKING
  return target.get(key) ?? null;
}

const slotMap = { 1649: "A" };
function get(key) {
  const reply = onSource(key);
  if (typeof reply === "string" && reply.startsWith("-ASK")) {
    // one-off redirect: ASKING + command on the target, slot map untouched
    return onTarget(key, true) + " (via ASK)";
  }
  return reply;
}

console.log(get("{user:1000}:cart"));
console.log(get("{user:1000}:profile"));
console.log("slot map still says", slotMap[1649]);
console.log("target without ASKING:", onTarget("{user:1000}:plan", false));`,
      expectedOutput: `3 items
Ada (via ASK)
slot map still says A
target without ASKING: -MOVED 1649 A`,
      explanation: "During migration a slot is split between two nodes. The source answers for keys it still holds and sends `ASK` for the rest; the client must not update its slot map, because the next key of the same slot may still be on the source. The target refuses normal requests for the importing slot (it redirects back with `MOVED`) unless the connection sent `ASKING` first. Once `CLUSTER SETSLOT 1649 NODE D` completes, the source answers `MOVED` and clients update their maps.",
    },
    {
      id: "cluster-node-client",
      title: "node-redis cluster client with hash-tagged keys",
      level: "real-world",
      language: "typescript",
      code: `import { createCluster } from "redis";

const cluster = createCluster({
  rootNodes: [
    { url: "redis://10.0.0.1:6379" },
    { url: "redis://10.0.0.2:6379" },
    { url: "redis://10.0.0.3:6379" },
  ],
  defaults: { password: process.env.REDIS_PASSWORD },
  useReplicas: false, // set true only for reads that tolerate staleness
});
cluster.on("error", (err) => console.error("redis cluster error", err));
await cluster.connect();

// All keys of one cart share the tag, so MULTI and Lua work on them
const cartKey = (userId: string) => \`{user:\${userId}}:cart\`;
const cartTotalKey = (userId: string) => \`{user:\${userId}}:cart:total\`;

export async function addToCart(userId: string, sku: string, priceCents: number) {
  await cluster
    .multi()
    .hIncrBy(cartKey(userId), sku, 1)
    .incrBy(cartTotalKey(userId), priceCents)
    .exec();
}

// Keys of different users live on different nodes: one command per user, sent in parallel
export async function cartSizes(userIds: string[]) {
  return Promise.all(userIds.map((id) => cluster.hLen(cartKey(id))));
}`,
      explanation: "The client discovers the topology from the root nodes, routes each command by slot and handles `MOVED`/`ASK` transparently. The `MULTI` works only because both keys contain `{user:<id>}`. Reading many users' carts is done as independent commands (automatically pipelined per node) instead of one cross-slot `MGET`.",
    },
  ],

  visualization: {
    id: "sd-consistent-hashing",
    caption: "Redis Cluster is a close cousin of consistent hashing: keys hash into a fixed space (16384 slots instead of a ring), and adding a node moves only the slots assigned to it instead of rehashing every key. Unlike a hash ring, slot ownership is explicit and rebalanced deliberately, not derived from node positions.",
  },

  internals: `Each node stores the cluster state in a \`clusterState\` struct: a 16384-entry array mapping slots to \`clusterNode\` pointers, the node table, \`currentEpoch\`, and per-slot \`migrating_slots_to\` / \`importing_slots_from\` markers. Keys are additionally indexed by slot (since Redis 7 each slot has its own dictionary), which makes \`CLUSTER GETKEYSINSLOT\` and \`COUNTKEYSINSLOT\` cheap and lets migration stream one slot's keys.

The **cluster bus** is a binary protocol on port + 10000 (or \`cluster-port\`). \`PING\`/\`PONG\` messages carry the sender's slot bitmap (16384 bits = 2 KB), its config epoch, flags, and gossip sections about a few other nodes. When two nodes claim the same slot, the claim with the higher **config epoch** wins; when two primaries end up with the same config epoch, the one with the lexicographically smaller node ID bumps its epoch, so ties always resolve.

Replica promotion uses \`FAILOVER_AUTH_REQUEST\` messages. Each primary grants at most one vote per epoch and refuses to vote for replicas of the same primary again for \`2 * cluster-node-timeout\`, preventing two replicas from being promoted at once. Manual failover (\`CLUSTER FAILOVER\` on a replica) first pauses clients on the primary until the replica has caught up to the primary's offset, so a planned switchover loses no writes.

\`nodes.conf\` is rewritten by the node on every configuration change and \`fsync\`ed; it is how a node rejoins with its identity and epoch after a restart.`,

  mistakes: [
    {
      title: "Running multi-key operations on unrelated keys",
      explanation: "Code that ran fine on a single instance (`MGET user:1 user:2`, `RENAME tmp:x final:x`, a Lua script touching `stock:7` and `orders:7`) fails with `CROSSSLOT` after moving to Cluster. Design key names so atomic groups share a hash tag, and replace cross-entity multi-key reads with per-key commands.",
      wrong: {
        language: "bash",
        code: `EVAL "redis.call('DECR', KEYS[1]); redis.call('RPUSH', KEYS[2], ARGV[1])" 2 stock:sku7 orders:sku7 o-981
(error) CROSSSLOT Keys in request don't hash to the same slot`,
      },
      right: {
        language: "bash",
        code: `EVAL "redis.call('DECR', KEYS[1]); redis.call('RPUSH', KEYS[2], ARGV[1])" 2 {sku7}:stock {sku7}:orders o-981
(integer) 1`,
      },
    },
    {
      title: "Using a low-cardinality hash tag",
      explanation: "Wrapping a constant or a tenant with most of your traffic in braces (`{app}:...`, `{tenant-big}:...`) puts all those keys in one slot on one primary. That node runs out of memory or CPU while the others idle, and the slot cannot be split. Tag by the smallest entity that needs atomicity (user, order, cart).",
    },
    {
      title: "Building key names inside Lua scripts",
      explanation: "A script that computes `'user:' .. ARGV[1]` and accesses it is not declared in `KEYS`, so the client cannot route the call and the server cannot verify the slot. It may work by accident on one node and fail or touch the wrong shard in Cluster. Pass every key through `KEYS[]`.",
      wrong: {
        language: "bash",
        code: `EVAL "return redis.call('GET', 'user:' .. ARGV[1])" 0 42`,
      },
      right: {
        language: "bash",
        code: `EVAL "return redis.call('GET', KEYS[1])" 1 user:42`,
      },
    },
    {
      title: "Running KEYS or SCAN against one node and assuming it is the whole dataset",
      explanation: "In a cluster, `SCAN`, `KEYS`, `DBSIZE`, `FLUSHDB` and `INFO keyspace` only cover the node you are connected to. Admin scripts must iterate over every primary (for example with node-redis `cluster.masters` or ioredis `cluster.nodes('master')`).",
    },
  ],

  bestPractices: [
    "Design key names with hash tags around the entity that needs atomic multi-key updates, and keep tags high-cardinality.",
    "Use a cluster-aware client, give it several seed nodes, and let it refresh topology on MOVED and connection errors.",
    "Spread primaries and their replicas across availability zones so no zone holds both a primary and its only replica.",
    "Set `cluster-require-full-coverage no` for caches so one failed shard does not take down the others; keep the default when partial answers would be wrong.",
    "Run `redis-cli --cluster check` in monitoring and after every reshard to catch uncovered or half-migrated (open) slots.",
    "Find and split big keys before resharding; a single huge key cannot be spread across nodes and blocks migration.",
    "Adopt Cluster when one primary is genuinely insufficient; for HA alone, replicas plus Sentinel or a managed HA instance are simpler.",
  ],

  interview: [
    {
      question: "How does Redis Cluster decide which node stores a key?",
      answer: "It computes `CRC16(key) mod 16384` to get one of 16384 hash slots; if the key contains a non-empty `{...}`, only the first such substring is hashed. Each slot is assigned to one primary, and cluster-aware clients cache the slot → node map (from `CLUSTER SHARDS`) and send commands directly to the owner.",
      level: "intermediate",
    },
    {
      question: "What is the difference between MOVED and ASK?",
      answer: "`MOVED` means the slot permanently belongs to another node: the client retries there and updates its slot map. `ASK` happens only during slot migration for a key that has already been moved: the client sends `ASKING` plus the command to the target once, without changing its map, because other keys in that slot may still be on the source.",
      level: "advanced",
    },
    {
      question: "Why can't you run MGET on arbitrary keys in a cluster, and how do you design around it?",
      answer: "A node can only execute commands on keys in slots it owns, and atomic multi-key commands would require cross-node coordination that Redis deliberately does not implement. Keys that must be read or written together get a shared hash tag (`{order:9}:items`, `{order:9}:status`). For unrelated keys you issue independent commands per key (clients pipeline them per node), accepting that the batch is not atomic.",
      level: "intermediate",
    },
    {
      question: "How does Redis Cluster fail over a primary, and can it lose writes?",
      answer: "Nodes flag an unresponsive node PFAIL after `cluster-node-timeout`; when a majority of primaries report it, it becomes FAIL. Its replicas request votes, and the one that wins a majority of primaries' votes (replicas with more replicated data try first) bumps the config epoch, promotes itself and takes the slots. Yes, it can lose acknowledged writes, because replication is asynchronous; a minority-side primary also accepts writes until it notices it is isolated after the node timeout.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cluster-hash-tag",
      title: "Extract the hashed part of a key",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `hashedPart(key)` that returns the part of a key Redis Cluster hashes. If the key contains `{`, and a `}` appears somewhere after that first `{`, and there is at least one character between them, return the characters between the **first** `{` and the **first `}` after it**. Otherwise return the whole key.",
      requirements: [
        "Only the first `{` is considered",
        "An empty tag `{}` means the whole key is hashed",
        "A missing closing brace means the whole key is hashed",
      ],
      input: `hashedPart("{user:42}:cart")`,
      expectedOutput: `'user:42'`,
      starter: `function hashedPart(key) {
  const m = key.match(/\\{(.*)\\}/);
  return m ? m[1] : key;
}
`,
      hints: [
        "A greedy regex grabs from the first `{` to the *last* `}`; that is not what Redis does.",
        "Use `indexOf('{')`, then `indexOf('}', start + 1)`.",
        "If `end === -1` or `end === start + 1`, return the key unchanged.",
      ],
      tests: [
        { description: "tag at start", call: `hashedPart("{user:42}:cart")`, expected: "user:42" },
        { description: "tag in the middle", call: `hashedPart("cart:{user:42}:v2")`, expected: "user:42" },
        { description: "no tag", call: `hashedPart("session:abc")`, expected: "session:abc" },
        { description: "only first tag counts", call: `hashedPart("a{b}{c}")`, expected: "b" },
        { description: "empty tag ignored", call: `hashedPart("{}:a")`, expected: "{}:a", hidden: true },
        { description: "unclosed brace", call: `hashedPart("x{abc")`, expected: "x{abc", hidden: true },
        { description: "nested braces", call: `hashedPart("{{a}}")`, expected: "{a", hidden: true },
      ],
      solution: `function hashedPart(key) {
  const start = key.indexOf("{");
  if (start === -1) return key;
  const end = key.indexOf("}", start + 1);
  if (end === -1 || end === start + 1) return key;
  return key.slice(start + 1, end);
}`,
      explanation: "Redis scans for the first `{` and then the first `}` after it; the tag is whatever lies between, and an empty tag disables tagging. The `{{a}}` case shows the rule is purely positional: the hashed part is `{a`. A greedy regex fails on keys with two tags or nested braces.",
    },
    {
      kind: "code",
      id: "cluster-crossslot",
      title: "Predict CROSSSLOT errors",
      difficulty: "medium",
      language: "javascript",
      prompt: "A `keySlot(key)` function is provided (CRC16 with hash tags, as in the lesson). Implement `checkCommand(keys)` that returns the slot number if all keys map to the same slot, or the string `\"CROSSSLOT\"` otherwise. Implement `groupBySlot(keys)` that returns an object mapping each slot (as a key) to the array of keys in it, preserving input order, so a client could split an `MGET` into per-slot commands.",
      requirements: [
        "checkCommand returns a number for single-slot key lists and \"CROSSSLOT\" otherwise",
        "groupBySlot returns { [slot]: keys[] } preserving the input order inside each group",
        "Reuse the provided keySlot",
      ],
      input: `checkCommand(["{user:1000}:cart", "{user:1000}:profile"])`,
      expectedOutput: `1649`,
      starter: `function crc16(str) {
  let crc = 0;
  for (const byte of new TextEncoder().encode(str)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}
function keySlot(key) {
  const s = key.indexOf("{");
  if (s !== -1) {
    const e = key.indexOf("}", s + 1);
    if (e !== -1 && e !== s + 1) key = key.slice(s + 1, e);
  }
  return crc16(key) % 16384;
}

function checkCommand(keys) {
  return keySlot(keys[0]);
}

function groupBySlot(keys) {
  return {};
}
`,
      hints: [
        "Compute the slot of the first key and compare every other key with it.",
        "For grouping, loop over the keys and push each one into `groups[keySlot(k)] ??= []`.",
        "Object keys are strings, but deep equality with `{ 1649: [...] }` works because numeric property names become strings.",
      ],
      tests: [
        { description: "same tag", call: `checkCommand(["{user:1000}:cart", "{user:1000}:profile"])`, expected: 1649 },
        { description: "different users", call: `checkCommand(["user:1000", "user:1001"])`, expected: "CROSSSLOT" },
        { description: "single key", call: `checkCommand(["foo"])`, expected: 12182 },
        { description: "grouping", call: `groupBySlot(["foo", "{user:1000}:a", "bar", "user:1000"])`, expected: { "1649": ["{user:1000}:a", "user:1000"], "5061": ["bar"], "12182": ["foo"] } },
        { description: "tagged keys share a slot", call: `checkCommand(["rate:{42}:min", "rate:{42}:hour"])`, expected: 8000, hidden: true },
      ],
      solution: `function crc16(str) {
  let crc = 0;
  for (const byte of new TextEncoder().encode(str)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}
function keySlot(key) {
  const s = key.indexOf("{");
  if (s !== -1) {
    const e = key.indexOf("}", s + 1);
    if (e !== -1 && e !== s + 1) key = key.slice(s + 1, e);
  }
  return crc16(key) % 16384;
}

function checkCommand(keys) {
  const slot = keySlot(keys[0]);
  return keys.every((k) => keySlot(k) === slot) ? slot : "CROSSSLOT";
}

function groupBySlot(keys) {
  const groups = {};
  for (const k of keys) {
    const slot = keySlot(k);
    (groups[slot] ??= []).push(k);
  }
  return groups;
}`,
      explanation: "This is exactly what the server checks before executing a multi-key command, and what cluster clients do when they transparently split `MGET`/`MSET` into per-slot batches. Note the split version is no longer atomic: each group runs on its own node at its own time.",
    },
    {
      kind: "self-check",
      id: "cluster-migration-plan",
      title: "Plan a move from a single instance to Redis Cluster",
      difficulty: "hard",
      language: "text",
      prompt: "An app uses one 60 GB Redis for: a product cache (`product:<id>`), carts (`cart:<userId>` hash and `cart_total:<userId>` string updated together in MULTI), a global leaderboard sorted set `leaderboard` with 40 million members, a rate limiter (`rl:<apiKey>:<window>`, Lua script touching two windows) and an admin script that runs `KEYS session:*`. Write a migration plan to a 4-primary, 4-replica cluster: key renames, code changes, risks and the cut-over procedure.",
      requirements: [
        "Identify every pattern that would break under Cluster and the fix for each",
        "Address the big leaderboard key",
        "Describe a cut-over that does not lose cart data",
      ],
      hints: [
        "Look for MULTI, Lua and multi-key reads: those need a shared hash tag.",
        "A single 40M-member sorted set lives in one slot on one node.",
        "KEYS is per node and blocking; think SCAN per primary.",
      ],
      checklist: [
        "Carts renamed to `{user:<id>}:cart` and `{user:<id>}:cart_total` so MULTI stays single-slot",
        "Rate-limit keys renamed to `rl:{<apiKey>}:<window>` and the Lua script receives both keys via KEYS[]",
        "Product cache needs no change (single-key access) but any MGET of many products is split per slot or replaced by pipelined GETs",
        "Leaderboard identified as a big/hot key, with a mitigation (sharded leaderboards merged at read time, or a dedicated instance) and its read/write load considered",
        "Admin KEYS replaced by SCAN with MATCH and COUNT iterated over every primary",
        "Cut-over plan: dual-write or migrate with a short write freeze for carts, verify key counts, switch the client to cluster mode, and keep the old instance read-only for rollback",
      ],
      solution: `Breakages and fixes
1. Carts: MULTI on cart:<id> + cart_total:<id> -> CROSSSLOT.
   Rename to {user:<id>}:cart and {user:<id>}:cart_total.
2. Rate limiter: Lua touches rl:<key>:<w1> and rl:<key>:<w2>.
   Rename to rl:{<key>}:<w>, pass both via KEYS[1], KEYS[2].
3. Product cache: GET per key works unchanged. Replace any MGET of
   many products with pipelined GETs (client groups them per node).
4. Leaderboard: one 40M-member zset (~3-4 GB) is a big key on one
   slot: one node takes all its memory and all ZADD/ZRANGE load, and
   it cannot be migrated cheaply. Options: shard into leaderboard:{0..15}
   by hash(userId) and merge top-N at read time (ZREVRANGE each shard,
   merge in the app), or keep it on a dedicated non-cluster instance.
5. Admin KEYS session:* -> for each primary: SCAN 0 MATCH session:* COUNT 1000.

Cut-over
 a. Deploy code that uses the new key names and a key-name module,
    behind a flag, still against the old instance; migrate existing
    cart and rate-limit keys with a SCAN + RENAME job (same instance,
    so RENAME is fine).
 b. Build the cluster, load data: RDB-based import tool or a SCAN +
    DUMP/RESTORE copier; product cache can simply start cold.
 c. Short write freeze for carts (or dual-write for a day), copy the
    remaining delta, compare key counts per prefix.
 d. Flip the client to createCluster(); watch MOVED rates, CROSSSLOT
    errors (should be zero) and per-node memory/ops balance.
 e. Keep the old instance read-only for 24 h for rollback.`,
      explanation: "Moving to Cluster is mostly a data-modelling exercise: anything atomic across keys needs a shared tag, big keys must be split before they become a hot node, and admin tooling must become node-aware. Doing the renames on the old single instance first makes the actual cut-over a pure infrastructure change.",
    },
  ],

  quiz: [
    {
      id: "cl-slot-count",
      format: "text",
      category: "concept",
      difficulty: "easy",
      prompt: "How many hash slots does Redis Cluster divide the keyspace into?",
      accepted: ["16384", "16,384"],
      explanation: "16384 slots; `HASH_SLOT = CRC16(key) mod 16384`.",
    },
    {
      id: "cl-tag-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Which pair of keys is guaranteed to be in the same slot?",
      options: ["`user:1` and `user:1:cart`", "`{user:1}:cart` and `orders:{user:1}`", "`{}:a` and `{}:b`", "`{a}{b}` and `{b}{a}`"],
      answer: 1,
      optionNotes: ["No tag, so each whole key is hashed separately.", null, "An empty tag is ignored, so the whole keys are hashed and differ (4330 vs 8329).", "Only the first tag counts: `a` vs `b`."],
      explanation: "Both keys contain the tag `user:1`, so only that substring is hashed for each.",
    },
    {
      id: "cl-ask",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "A client receives `-ASK 3999 10.0.0.9:6379`. What should it do?",
      options: [
        "Update its slot map so slot 3999 points to 10.0.0.9 and retry",
        "Send ASKING then the same command to 10.0.0.9, without updating the slot map",
        "Retry the same node after a short sleep",
        "Fail the request: the slot is unavailable during migration",
      ],
      answer: 1,
      optionNotes: ["That is the MOVED behaviour; other keys of slot 3999 may still be on the source.", null, "The source has already told you the key is not there.", "Migration is online; requests keep working via ASK."],
      explanation: "ASK is a one-off redirect for a slot being migrated. The target only accepts the command if the connection sends ASKING first.",
    },
    {
      id: "cl-crossslot-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After moving to Cluster, this transaction fails with CROSSSLOT. What is the best fix?",
      code: { language: "bash", code: `MULTI\nHINCRBY cart:42 sku-7 1\nINCRBY cart_total:42 1999\nEXEC` },
      options: [
        "Run the two commands without MULTI",
        "Rename the keys to `{cart:42}:items` and `{cart:42}:total`",
        "Use `SELECT 1` so both keys are in the same database",
        "Increase cluster-node-timeout",
      ],
      answer: 1,
      optionNotes: ["That loses atomicity and the total can drift from the items.", null, "Redis Open Source cluster mode only has database 0, and databases are not slots anyway.", "Timeouts are unrelated to slot routing."],
      explanation: "A shared hash tag puts both keys in one slot, so the transaction can run atomically on one node.",
    },
    {
      id: "cl-coverage",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With the default `cluster-require-full-coverage yes`, if one shard loses its primary and has no replica, the remaining shards keep serving their own slots.",
      answer: false,
      explanation: "With full coverage required, the cluster state becomes `fail` and all nodes stop serving queries. Set it to `no` to let healthy shards keep serving.",
    },
    {
      id: "cl-scaling-choice",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which situations justify moving from primary + replicas + Sentinel to Redis Cluster? (Select all that apply)",
      options: [
        "The dataset no longer fits in the RAM of the largest affordable node",
        "Write throughput exceeds what one primary can execute",
        "You need automatic failover",
        "Read traffic is high but the dataset is 2 GB",
      ],
      answers: [0, 1],
      optionNotes: [null, null, "Sentinel already provides failover.", "Replicas or client-side caching scale reads without sharding."],
      explanation: "Cluster shards data and writes. Failover and read scaling are available without it.",
    },
  ],

  recap: [
    "Cluster shards the keyspace into 16384 slots (CRC16 mod 16384); each slot has one owning primary.",
    "Hash tags `{...}` co-locate keys; multi-key commands, MULTI and Lua must stay in one slot or fail with CROSSSLOT.",
    "Clients route by slot map: MOVED = permanent move (update map), ASK = one-off during migration (send ASKING).",
    "Resharding migrates slots key by key (IMPORTING/MIGRATING + MIGRATE); big keys make it slow and blocking.",
    "Failover is built in (PFAIL → FAIL → replica election by majority of primaries, config epochs), but asynchronous replication can still lose writes.",
  ],

  flashcards: [
    { id: "fc-hash-slot", kind: "definition", front: "Hash slot formula", back: "`CRC16(key) mod 16384`, hashing only the first non-empty `{...}` tag if present." },
    { id: "fc-moved-ask", kind: "concept", front: "MOVED vs ASK", back: "MOVED: slot permanently elsewhere, update the slot map. ASK: slot mid-migration, send ASKING + command to target once, keep the map." },
    { id: "fc-crossslot", kind: "mistake", front: "`CROSSSLOT Keys in request don't hash to the same slot`", back: "A multi-key command, MULTI or script touched keys in different slots. Give related keys a shared hash tag." },
    { id: "fc-cluster-bus", kind: "definition", front: "Cluster bus", back: "Node-to-node binary gossip protocol on port + 10000 (or `cluster-port`) carrying pings, slot bitmaps, epochs and failure reports." },
    { id: "fc-full-coverage", kind: "syntax", front: "Let healthy shards serve when one shard is down", back: "`cluster-require-full-coverage no`" },
  ],

  references: [
    { label: "Redis docs: Scale with Redis Cluster", url: "https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/" },
    { label: "Redis Cluster specification", url: "https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/" },
    { label: "CLUSTER SHARDS command", url: "https://redis.io/docs/latest/commands/cluster-shards/" },
    { label: "Valkey: Cluster tutorial", url: "https://valkey.io/topics/cluster-tutorial/" },
    { label: "node-redis clustering guide", url: "https://github.com/redis/node-redis/blob/master/docs/clustering.md" },
  ],
};

export default clusterAndSharding;
