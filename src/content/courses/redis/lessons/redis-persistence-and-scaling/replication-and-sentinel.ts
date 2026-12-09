import type { Lesson } from "@/types/content";

const replicationAndSentinel: Lesson = {
  slug: "replication-and-sentinel",
  title: "Replication and High Availability: Replicas, PSYNC, WAIT and Sentinel",
  level: "advanced",
  minutes: 45,
  summary: "How asynchronous primary-replica replication works (replication ID, offset, backlog, full vs partial resync, diskless sync), what WAIT and WAITAOF do and do not guarantee, and how Sentinel detects failures, elects a leader and promotes a replica.",
  objectives: [
    "Explain how a replica stays in sync using a replication ID, an offset and the replication backlog",
    "Predict when a reconnecting replica gets a partial resync versus a full resync",
    "Explain why Redis replication can lose acknowledged writes on failover, and what WAIT, WAITAOF and min-replicas-to-write change",
    "Describe how Sentinel moves from SDOWN to ODOWN to an elected failover, and how clients discover the new primary",
    "Decide when reading from replicas is acceptable",
  ],
  keyConcepts: ["Primary / replica", "REPLICAOF", "Replication ID", "Replication offset", "Replication backlog", "PSYNC partial resync", "Full resync", "Diskless replication", "WAIT / WAITAOF", "Sentinel", "Quorum", "SDOWN / ODOWN", "Split brain", "min-replicas-to-write"],

  what: `**Replication** keeps one or more **replicas** as exact copies of a **primary** (called *master* in older docs and commands). The primary executes writes and streams them to replicas, which apply the same commands in the same order. Replicas are read-only by default and can serve reads, act as hot standbys, and take the cost of persistence or backups off the primary.

Redis replication is **asynchronous**: the primary replies to the client as soon as it has executed the write, without waiting for replicas.

**Redis Sentinel** is a separate distributed process (\`redis-sentinel\`, port 26379) that monitors a primary and its replicas, agrees with other Sentinels that the primary is down, **promotes a replica**, reconfigures the others, and tells clients the new primary's address. Replication plus Sentinel is the classic high-availability setup for non-clustered Redis. (Redis Cluster, next lesson, has failover built in.)`,

  why: `A single Redis server is a single point of failure: a crashed process, a dead VM or a lost availability zone takes down every feature that depends on it, and with persistence alone you wait for a restart and a reload.

Replication gives you:

- **Failover**: a replica already holds the data, so promoting it takes seconds instead of a cold restore.
- **Read scaling**: read-heavy workloads (leaderboards, cached pages) can spread reads across replicas.
- **Safer persistence**: you can disable disk persistence on a busy primary and snapshot from a replica instead.

But asynchronous replication has sharp edges that cause real incidents: writes acknowledged by the old primary can vanish after a failover, a partitioned old primary can keep accepting writes (split brain), and a replica that falls too far behind triggers a full resync that copies the whole dataset over the network. Designing around these requires understanding the mechanism.`,

  how: `1. **Handshake.** A replica configured with \`REPLICAOF host port\` connects, authenticates (\`masterauth\`), and sends \`PSYNC <replid> <offset>\`: the replication ID of the history it has, and how far into that history it got.
2. **Partial or full sync.** The primary keeps a **replication backlog**, a fixed-size circular buffer (\`repl-backlog-size\`, default 1 MB) of the most recent replication stream bytes. If the replica's replid matches the primary's history and the requested offset is still inside the backlog, the primary replies \`+CONTINUE\` and sends only the missing bytes. Otherwise it replies \`+FULLRESYNC <replid> <offset>\`, produces an RDB snapshot (to disk or, with diskless sync, straight to the socket), sends it, and then streams the writes that accumulated meanwhile.
3. **Streaming.** Every write the primary executes is appended to the backlog and sent to all replicas over the same RESP connection. Both sides advance their **offset** by the number of bytes. Replicas send \`REPLCONF ACK <offset>\` every second, which is how the primary knows how far each replica has got (\`INFO replication\` shows \`lag\` and offsets).
4. **Failover.** When a replica is promoted, it gets a **new replication ID** but remembers the old one as \`replid2\` together with the offset at which history forked. Other replicas of the old primary can therefore partially resync from the new primary instead of copying everything again.

Sentinel builds on this: it pings every instance, and when the primary stops answering for \`down-after-milliseconds\`, it orchestrates a promotion using \`REPLICAOF NO ONE\` on the chosen replica and \`REPLICAOF new-host new-port\` on the others.`,

  subtopics: [
    {
      title: "Replication ID, offset and the backlog",
      body: `A **replication ID** is a random 40-character string naming a particular history of the dataset. An **offset** is a byte position in that history. The pair \`(replid, offset)\` identifies an exact dataset version: two instances with the same pair hold the same data.

The **backlog** decides whether a short disconnection is cheap. If a replica is disconnected while the primary produces 30 MB of writes and the backlog is 1 MB, the replica's offset has fallen out of the buffer and it needs a **full resync**: a fork + RDB on the primary, a multi-gigabyte transfer and a full reload on the replica, during which the replica serves stale data or \`LOADING\` errors (depending on \`replica-serve-stale-data\` and \`repl-diskless-load\`).

Size the backlog to cover your longest expected disconnection: \`write bytes per second x seconds\`. For a primary writing 5 MB/s that should survive a 60-second network blip, use at least 300 MB. \`repl-backlog-ttl\` (default 3600 s) frees the backlog when no replicas are connected.`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> INFO replication
# Replication
role:master
connected_slaves:2
slave0:ip=10.0.1.12,port=6379,state=online,offset=918734412,lag=0
slave1:ip=10.0.2.14,port=6379,state=online,offset=918734120,lag=1
master_replid:8c4f2b4e3a0d9e1f7b6c5a4d3e2f1a0b9c8d7e6f
master_replid2:0000000000000000000000000000000000000000
master_repl_offset:918734412
repl_backlog_active:1
repl_backlog_size:268435456
repl_backlog_first_byte_offset:650298957
repl_backlog_histlen:268435456`,
      },
    },
    {
      title: "Full resync and diskless replication",
      body: `A full resync is the expensive path. With disk-based sync the primary forks, writes an RDB file to disk, then streams the file; with **diskless sync** (\`repl-diskless-sync yes\`, the default since Redis 7.0) the forked child writes the RDB directly to the replica sockets, avoiding disk I/O. \`repl-diskless-sync-delay\` waits a few seconds so that several replicas arriving together share one fork.

While the snapshot is being transferred, the primary buffers new writes for that replica in its **output buffer**. If the buffer exceeds \`client-output-buffer-limit replica 256mb 64mb 60\` (hard 256 MB, or over 64 MB for 60 s), the primary disconnects the replica, which then starts another full resync: a **resync loop** that is common with large datasets and heavy writes. Raise the replica output-buffer limit and the backlog together.

On the replica side, \`repl-diskless-load\` (\`disabled\` by default) can load the incoming RDB directly from the socket instead of saving it to disk first.`,
    },
    {
      title: "Asynchronous replication, lost writes, WAIT and WAITAOF",
      body: `Because the primary acknowledges before replicating, a write can be confirmed to a client and then **lost** if the primary dies before the write reaches any replica and a replica is promoted. Sentinel and Cluster minimise but do not eliminate this.

\`WAIT numreplicas timeout\` blocks the current client until at least \`numreplicas\` replicas have acknowledged all previous writes of that connection, or the timeout expires, and returns how many did. \`WAITAOF numlocal numreplicas timeout\` (Redis 7.2) additionally waits until the writes are **fsynced to the AOF** locally and/or on replicas.

Neither makes Redis strongly consistent: the write is already applied on the primary even if \`WAIT\` times out (there is no rollback), and failover may still choose a replica that did not receive it. Use them to **reduce** the loss window for important writes, and check the returned count.

\`min-replicas-to-write N\` with \`min-replicas-max-lag S\` makes the primary **refuse writes** (\`NOREPLICAS\`) when fewer than N replicas have acknowledged within S seconds. This bounds how long an isolated primary keeps accepting writes during a partition.`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> SET order:981:status paid
OK
127.0.0.1:6379> WAIT 1 100          # wait up to 100 ms for 1 replica ack
(integer) 1
127.0.0.1:6379> WAITAOF 1 1 200     # fsynced locally and on 1 replica?
1) (integer) 1
2) (integer) 1`,
      },
    },
    {
      title: "Sentinel: detection, agreement and failover",
      body: `Run **at least three Sentinels** on independent machines/zones. Each one:

1. Pings the primary, replicas and other Sentinels (it discovers them via the primary's \`__sentinel__:hello\` pub/sub channel).
2. Marks the primary **SDOWN** (subjectively down) when it has not answered validly for \`down-after-milliseconds\`.
3. Asks other Sentinels; when at least **quorum** of them agree, the primary is **ODOWN** (objectively down).
4. Runs a leader election for that failover epoch. The failover is only performed if a **majority of all Sentinels** vote for the leader, so a minority partition cannot fail over.
5. The leader picks the best replica (lowest \`replica-priority\` not equal to 0, then the largest replication offset, then the smallest run ID), sends it \`REPLICAOF NO ONE\`, reconfigures the other replicas, and publishes \`+switch-master\`.

**Quorum** only controls failure *detection*; the **majority** controls *authorisation*. With 3 Sentinels and quorum 2, one Sentinel can be lost and failover still works.

**Clients** never hard-code the primary's address. They ask any Sentinel \`SENTINEL GET-MASTER-ADDR-BY-NAME mymaster\`, connect, verify the role with \`ROLE\`, and reconnect through Sentinel on errors. Client libraries (node-redis, ioredis, redis-py) implement this when given the Sentinel list and master name.`,
      code: {
        language: "bash",
        code: `# sentinel.conf (same on three hosts)
port 26379
sentinel monitor mymaster 10.0.1.10 6379 2          # name, host, port, quorum
sentinel auth-pass mymaster s3cret
sentinel down-after-milliseconds mymaster 5000
sentinel failover-timeout mymaster 60000
sentinel parallel-syncs mymaster 1                   # replicas resyncing at once after failover

$ redis-cli -p 26379 SENTINEL GET-MASTER-ADDR-BY-NAME mymaster
1) "10.0.2.14"
2) "6379"`,
      },
    },
    {
      title: "Split brain and reading from replicas",
      body: `**Split brain:** the network isolates the old primary together with some clients. The majority side promotes a replica. Clients on the minority side keep writing to the old primary, which still believes it is primary. When the partition heals, Sentinel turns the old primary into a replica of the new one, and it **discards** its divergent writes by resyncing. \`min-replicas-to-write 1\` + \`min-replicas-max-lag 10\` bounds that window to about 10 seconds, because the isolated primary stops accepting writes once it no longer hears from replicas.

**Reading from replicas** is fine for data where a few milliseconds (or, during resync, much more) of staleness is acceptable: cached pages, leaderboards, analytics counters. It is wrong for read-your-own-writes flows ("I just changed my password, now log in"), for lock checks and for rate-limit counters, which must read from the primary. Replicas also expire keys differently: a replica does not delete expired keys itself but waits for the primary's \`DEL\`; since Redis 3.2 a replica will at least *report* a logically expired key as missing on read.`,
    },
  ],

  syntax: {
    body: "Configuring and inspecting replication on a replica, and the commands an operator uses:",
    code: {
      language: "bash",
      code: `# replica's redis.conf
replicaof 10.0.1.10 6379
masterauth s3cret
replica-read-only yes
replica-serve-stale-data yes       # answer reads while disconnected or syncing
repl-backlog-size 256mb            # set on the primary (and replicas, for after promotion)
repl-diskless-sync yes             # primary side, default since 7.0

# primary: protect against isolated writes
min-replicas-to-write 1
min-replicas-max-lag 10

# runtime commands
REPLICAOF 10.0.1.10 6379           # start replicating
REPLICAOF NO ONE                   # promote to primary (keeps data)
ROLE                               # master/slave/sentinel + offsets
INFO replication
WAIT 1 100
FAILOVER TO 10.0.2.14 6379 TIMEOUT 5000   # Redis 6.2+: coordinated, lossless switchover`,
    },
  },

  examples: [
    {
      id: "replication-offsets",
      title: "Offsets and lag between a primary and two replicas",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// The replication stream is a byte stream; offsets count bytes.
function resp(args) {
  let s = "*" + args.length + "\\r\\n";
  for (const a of args) s += "$" + a.length + "\\r\\n" + a + "\\r\\n";
  return s;
}

const primary = { offset: 0 };
const replicas = { r1: { offset: 0 }, r2: { offset: 0 } };

function write(args, deliverTo) {
  const bytes = resp(args).length;
  primary.offset += bytes;                    // primary applies and replies immediately
  for (const name of deliverTo) replicas[name].offset += bytes;
}

write(["SET", "a", "1"], ["r1", "r2"]);
write(["INCR", "views"], ["r1", "r2"]);
write(["SET", "b", "2"], ["r1"]);          // r2's link is slow
write(["DEL", "a"], []);                    // primary crashes right after replying

console.log("primary offset:", primary.offset);
for (const [name, r] of Object.entries(replicas)) {
  console.log(name, "offset:", r.offset, "behind by", primary.offset - r.offset, "bytes");
}`,
      expectedOutput: `primary offset: 99
r1 offset: 79 behind by 20 bytes
r2 offset: 52 behind by 47 bytes`,
      explanation: "Offsets advance by the exact number of bytes of each propagated command. If the primary dies now and Sentinel promotes r1 (the replica with the largest offset), the `DEL a` that the client already saw acknowledged is lost: that is asynchronous replication. Promoting r2 would lose even more, which is why Sentinel prefers the largest offset.",
    },
    {
      id: "psync-decision",
      title: "Partial or full resync?",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// What the primary keeps about its history
const primary = {
  replid: "b7c1",          // current history
  replid2: "a9f0",         // history it was promoted from (after a failover)
  secondReplidOffset: 5000, // offset at which the histories diverged
  offset: 9000,            // master_repl_offset
  backlogFirstByte: 7001,  // oldest byte still in the backlog
};

function psync(p, replid, offset) {
  const knownHistory =
    replid === p.replid || (replid === p.replid2 && offset <= p.secondReplidOffset);
  const inBacklog = offset + 1 >= p.backlogFirstByte && offset <= p.offset;
  return knownHistory && inBacklog ? "+CONTINUE (send " + (p.offset - offset) + " bytes)" : "+FULLRESYNC";
}

console.log(psync(primary, "b7c1", 8500)); // short blip
console.log(psync(primary, "b7c1", 6000)); // gone too long: fell out of the backlog
console.log(psync(primary, "a9f0", 4999)); // known history, but older than the backlog
console.log(psync(primary, "ffff", 8999)); // unknown history`,
      expectedOutput: `+CONTINUE (send 500 bytes)
+FULLRESYNC
+FULLRESYNC
+FULLRESYNC`,
      explanation: "A partial resync needs both a shared history (same replid, or the previous replid up to the fork offset) and the missing bytes still in the backlog. The third case knows the history but its offset (4999) is older than the oldest backlog byte (7001), so it still needs a full sync; with a larger backlog it would have continued. This is why the backlog should be sized to your longest expected disconnection, and why promoted replicas keep `replid2`.",
    },
    {
      id: "sentinel-votes",
      title: "Quorum detects, majority authorises",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function sentinelOutcome({ total, quorum, reachableSentinels, seeDown }) {
  const odown = seeDown >= quorum;                       // enough agree the primary is down
  const majority = Math.floor(total / 2) + 1;
  const canElectLeader = reachableSentinels >= majority; // votes needed to authorise
  if (!odown) return "primary considered up (only SDOWN at most)";
  return canElectLeader ? "failover" : "ODOWN but no failover (no majority)";
}

// 3 Sentinels, quorum 2, everyone reachable, 2 see it down
console.log(sentinelOutcome({ total: 3, quorum: 2, reachableSentinels: 3, seeDown: 2 }));
// 3 Sentinels, a network split leaves one Sentinel alone and it sees the primary down
console.log(sentinelOutcome({ total: 3, quorum: 1, reachableSentinels: 1, seeDown: 1 }));
// 5 Sentinels, quorum 2, two of them lost
console.log(sentinelOutcome({ total: 5, quorum: 2, reachableSentinels: 3, seeDown: 2 }));
// only one Sentinel sees a problem
console.log(sentinelOutcome({ total: 3, quorum: 2, reachableSentinels: 3, seeDown: 1 }));`,
      expectedOutput: `failover
ODOWN but no failover (no majority)
failover
primary considered up (only SDOWN at most)`,
      explanation: "Quorum is a detection threshold and can be lower than a majority, but the failover itself always needs a majority of all configured Sentinels to elect a leader. That is why a lone Sentinel cut off from the others can never promote a replica, and why two Sentinels are not enough: losing one leaves no majority.",
    },
    {
      id: "node-sentinel-client",
      title: "Connecting through Sentinel from Node.js (ioredis)",
      level: "real-world",
      language: "typescript",
      code: `import Redis from "ioredis";

// The app knows the Sentinels and the master *name*, never the primary's IP.
const redis = new Redis({
  sentinels: [
    { host: "sentinel-a.internal", port: 26379 },
    { host: "sentinel-b.internal", port: 26379 },
    { host: "sentinel-c.internal", port: 26379 },
  ],
  name: "mymaster",
  password: process.env.REDIS_PASSWORD,
  sentinelPassword: process.env.SENTINEL_PASSWORD,
  // Reconnect (through Sentinel) when the server says it is now a replica
  reconnectOnError: (err) => err.message.startsWith("READONLY"),
});

// Important writes: ask for one replica ack and check the answer
await redis.set("order:981:status", "paid");
const acked = await redis.wait(1, 100);
if (acked < 1) console.warn("order 981 not yet replicated; it may be lost on failover");`,
      explanation: "The client resolves the current primary via `SENTINEL GET-MASTER-ADDR-BY-NAME`, subscribes to `+switch-master`, and reconnects after a failover. Handling `READONLY` errors covers the window where a connection still points at the demoted primary. `WAIT` turns an invisible risk into a measurable one; the write itself is not rolled back if it returns 0.",
    },
  ],

  visualization: {
    id: "sd-cap-theorem",
    caption: "Redis replication with Sentinel favours availability: during a partition the majority side promotes a replica while the minority primary may keep accepting writes for up to `min-replicas-max-lag` seconds, and those writes are discarded when the partition heals.",
  },

  internals: `The primary keeps one **replication buffer** shared by the backlog and all replicas (Redis 7.0 changed this from per-replica copies to a shared, reference-counted list of blocks, cutting memory use with many replicas). Every write propagated by \`propagate()\` is appended there, and \`master_repl_offset\` increases by its byte length. Commands that are non-deterministic are propagated as their **effects**: \`SPOP\` is replicated as \`SREM\`, \`EXPIRE\` as absolute \`PEXPIREAT\`, and scripts are replicated by effect (the only mode since Redis 7.0), so replicas never re-run random choices.

Replicas send \`REPLCONF ACK <offset>\` every second (and immediately when \`WAIT\` is pending, via \`REPLCONF GETACK\`). \`WAIT\` records the target offset of the client's last write and blocks it until enough replicas ACK at or beyond that offset.

On promotion (\`REPLICAOF NO ONE\`), the replica calls \`shiftReplicationId()\`: the current replid becomes \`replid2\`, \`second_replid_offset\` is set to its offset + 1, and a new random replid is generated. That is what lets sibling replicas of the failed primary issue \`PSYNC old_replid offset\` to the new primary and get \`+CONTINUE\`.

Sentinel's state is persisted in \`sentinel.conf\` (it rewrites its own config file) and uses a monotonically increasing **configuration epoch** so that, after partitions heal, every Sentinel converges on the configuration with the highest epoch.`,

  mistakes: [
    {
      title: "Treating WAIT as a transaction commit",
      explanation: "`WAIT` does not make a write conditional. If it returns fewer replicas than requested, the write is still applied on the primary and may be either kept or lost depending on what happens next. Check the return value and decide (retry, alert, or record the risk); never assume a timeout undid anything.",
      wrong: {
        language: "typescript",
        code: `await redis.set("balance:7", "90");
await redis.wait(1, 50);     // ignored result
// assume it is now safely replicated`,
      },
      right: {
        language: "typescript",
        code: `await redis.set("balance:7", "90");
const acks = await redis.wait(1, 50);
if (acks < 1) metrics.increment("redis.unreplicated_write");
// Money balances belong in a database with synchronous commit, not Redis`,
      },
    },
    {
      title: "Running only two Sentinels (or all on one host)",
      explanation: "Failover needs a majority of all Sentinels. With two Sentinels, losing one leaves one: not a majority, so no failover ever happens. Putting all Sentinels on the primary's host means they die with it. Run three or five Sentinels on independent failure domains, typically one next to each Redis instance plus one elsewhere.",
    },
    {
      title: "Default backlog with large write volumes",
      explanation: "The default 1 MB backlog is exhausted in a fraction of a second on a busy primary, so every brief network blip or replica restart causes a full resync (fork + full RDB transfer). Size `repl-backlog-size` to write rate x longest tolerated disconnect, and raise `client-output-buffer-limit replica` so full syncs of large datasets can complete.",
    },
    {
      title: "Disabling persistence on a primary with automatic restarts",
      explanation: "If a primary without persistence crashes and systemd restarts it quickly, it comes back **empty** before Sentinel notices, and the replicas then dutifully replicate the empty dataset. Either keep persistence on the primary, or disable automatic restarts so Sentinel fails over first.",
    },
  ],

  bestPractices: [
    "Run at least three Sentinels in separate failure domains and point clients at Sentinel with the master name, never a fixed IP.",
    "Set `min-replicas-to-write 1` and `min-replicas-max-lag 10` on primaries that hold data you care about, to bound split-brain writes.",
    "Size `repl-backlog-size` and the replica output-buffer limit for your write rate so short disconnections use partial resync.",
    "Read from replicas only for data that tolerates staleness; route read-your-writes, locks and counters to the primary.",
    "Use `WAIT`/`WAITAOF` for the few writes that matter and check the returned count; keep truly critical data in a synchronous database.",
    "Rehearse failover regularly (`SENTINEL FAILOVER mymaster` or `FAILOVER`) and measure how long clients take to reconnect.",
  ],

  interview: [
    {
      question: "Can Redis lose a write that it acknowledged, even with replicas and Sentinel?",
      answer: "Yes. Replication is asynchronous: the primary replies before replicas receive the write. If the primary fails before propagating it and a replica is promoted, the write is gone. During a partition, an isolated primary can also accept writes that are discarded when it rejoins as a replica. `WAIT`, `WAITAOF` and `min-replicas-to-write` shrink the window but do not provide strong consistency.",
      level: "intermediate",
    },
    {
      question: "Explain partial resynchronisation. When does Redis fall back to a full sync?",
      answer: "A reconnecting replica sends `PSYNC replid offset`. If the primary recognises the history (its current replid, or its previous replid up to the fork offset after a failover) and the bytes after that offset are still in the circular replication backlog, it answers `+CONTINUE` and streams just the missing bytes. If the history is unknown or the offset fell out of the backlog, it answers `+FULLRESYNC` and sends a complete RDB snapshot followed by the buffered stream.",
      level: "advanced",
    },
    {
      question: "What is the difference between Sentinel's quorum and majority?",
      answer: "The quorum is how many Sentinels must agree that the primary is unreachable to mark it ODOWN. The majority (of all Sentinels) is needed to elect the Sentinel that performs the failover. Quorum can be tuned for detection sensitivity, but no failover can happen on a minority side of a partition, which prevents two Sentinels groups from promoting different replicas.",
      level: "advanced",
    },
    {
      question: "When would you read from replicas?",
      answer: "When the data tolerates staleness and the read volume justifies it: cached fragments, leaderboards, public counters, analytics. Not for read-after-write user flows, locks, rate limits or anything used to make a decision about a write. Remember replicas can lag significantly during load spikes or after a full resync.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "psync-reply",
      title: "Implement the primary's PSYNC decision",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `psyncReply(primary, replid, offset)`. `primary` has `{ replid, replid2, secondReplidOffset, offset, backlogFirstByte }`. The replica has processed bytes up to `offset` and wants byte `offset + 1` onwards. Return `\"CONTINUE\"` if (a) `replid` equals `primary.replid`, or equals `primary.replid2` and `offset <= primary.secondReplidOffset`, **and** (b) `offset + 1 >= backlogFirstByte` and `offset <= primary.offset`. Otherwise return `\"FULLRESYNC\"`. A replica sending `replid` `\"?\"` (first sync) always gets a full resync.",
      requirements: [
        "Check history (replid or replid2 up to the fork offset)",
        "Check that the missing bytes are still in the backlog",
        "Return exactly \"CONTINUE\" or \"FULLRESYNC\"",
      ],
      input: `psyncReply({ replid: "b", replid2: "a", secondReplidOffset: 500, offset: 1000, backlogFirstByte: 400 }, "b", 900)`,
      expectedOutput: `'CONTINUE'`,
      starter: `function psyncReply(primary, replid, offset) {
  return "CONTINUE";
}
`,
      hints: [
        "Split it into two booleans: `sameHistory` and `inBacklog`.",
        "`sameHistory = replid === p.replid || (replid === p.replid2 && offset <= p.secondReplidOffset)`.",
        "`inBacklog = offset + 1 >= p.backlogFirstByte && offset <= p.offset`. The first sync (`?`) never matches a replid.",
      ],
      tests: [
        { description: "short blip continues", call: `psyncReply({ replid: "b", replid2: "a", secondReplidOffset: 500, offset: 1000, backlogFirstByte: 400 }, "b", 900)`, expected: "CONTINUE" },
        { description: "fell out of backlog", call: `psyncReply({ replid: "b", replid2: "a", secondReplidOffset: 500, offset: 1000, backlogFirstByte: 400 }, "b", 100)`, expected: "FULLRESYNC" },
        { description: "old history before fork continues", call: `psyncReply({ replid: "b", replid2: "a", secondReplidOffset: 500, offset: 1000, backlogFirstByte: 400 }, "a", 450)`, expected: "CONTINUE" },
        { description: "old history past fork point", call: `psyncReply({ replid: "b", replid2: "a", secondReplidOffset: 500, offset: 1000, backlogFirstByte: 400 }, "a", 700)`, expected: "FULLRESYNC" },
        { description: "first sync", call: `psyncReply({ replid: "b", replid2: "a", secondReplidOffset: 500, offset: 1000, backlogFirstByte: 400 }, "?", -1)`, expected: "FULLRESYNC", hidden: true },
      ],
      solution: `function psyncReply(primary, replid, offset) {
  const p = primary;
  const sameHistory = replid === p.replid || (replid === p.replid2 && offset <= p.secondReplidOffset);
  const inBacklog = offset + 1 >= p.backlogFirstByte && offset <= p.offset;
  return sameHistory && inBacklog ? "CONTINUE" : "FULLRESYNC";
}`,
      explanation: "A partial resync is only safe if the replica's data is a prefix of the primary's history (same replid, or the pre-failover replid before the divergence point) and the bytes it is missing are still buffered. The fourth test is the divergence case: the replica has bytes the new primary never had, so it must be resynced from scratch.",
    },
    {
      kind: "code",
      id: "pick-replica",
      title: "Choose the replica Sentinel would promote",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `pickReplica(replicas)`. Each replica is `{ id, priority, offset, healthy }`. Ignore unhealthy replicas and replicas with `priority === 0` (never promote). Among the rest, choose the **lowest** priority; break ties by the **largest** offset; break remaining ties by the lexicographically smallest `id`. Return the chosen `id`, or `null` if none qualifies.",
      requirements: [
        "Exclude unhealthy and priority-0 replicas",
        "Lowest priority wins, then largest offset, then smallest id",
        "Return null when no replica qualifies",
      ],
      input: `pickReplica([{ id: "r1", priority: 100, offset: 50, healthy: true }, { id: "r2", priority: 100, offset: 80, healthy: true }])`,
      expectedOutput: `'r2'`,
      starter: `function pickReplica(replicas) {
  return replicas.length ? replicas[0].id : null;
}
`,
      hints: [
        "Filter first, then sort with a comparator.",
        "Comparator: `a.priority - b.priority || b.offset - a.offset || (a.id < b.id ? -1 : 1)`.",
        "Return `sorted[0]?.id ?? null`.",
      ],
      tests: [
        { description: "largest offset wins on equal priority", call: `pickReplica([{ id: "r1", priority: 100, offset: 50, healthy: true }, { id: "r2", priority: 100, offset: 80, healthy: true }])`, expected: "r2" },
        { description: "priority beats offset", call: `pickReplica([{ id: "r1", priority: 10, offset: 5, healthy: true }, { id: "r2", priority: 100, offset: 80, healthy: true }])`, expected: "r1" },
        { description: "priority 0 and unhealthy excluded", call: `pickReplica([{ id: "r1", priority: 0, offset: 99, healthy: true }, { id: "r2", priority: 50, offset: 1, healthy: false }])`, expected: null },
        { description: "id tie-break", call: `pickReplica([{ id: "rb", priority: 1, offset: 7, healthy: true }, { id: "ra", priority: 1, offset: 7, healthy: true }])`, expected: "ra", hidden: true },
      ],
      solution: `function pickReplica(replicas) {
  const candidates = replicas
    .filter((r) => r.healthy && r.priority !== 0)
    .sort((a, b) => a.priority - b.priority || b.offset - a.offset || (a.id < b.id ? -1 : 1));
  return candidates.length ? candidates[0].id : null;
}`,
      explanation: "Operators use `replica-priority` to steer failover (for example 0 for a backup-only replica in another region). Among equal priorities, the replica with the most replicated data minimises lost writes. Real Sentinel also excludes replicas that have been disconnected from the primary for too long.",
    },
    {
      kind: "self-check",
      id: "ha-design",
      title: "Design an HA layout across three availability zones",
      difficulty: "hard",
      language: "text",
      prompt: "Design a Sentinel-based deployment for a 10 GB Redis that stores sessions and a job queue, across three availability zones. Specify instances and their zones, Sentinel count and quorum, the replication and safety settings, how the Node.js app connects, and what happens step by step when zone A (with the primary) becomes unreachable.",
      requirements: [
        "Placement of primary, replicas and Sentinels",
        "Concrete config values with reasons",
        "A failure walkthrough including lost-write and split-brain analysis",
      ],
      hints: [
        "Three Sentinels, one per zone, survive the loss of any one zone.",
        "Think about what clients in zone A can still do during the partition.",
        "min-replicas-to-write bounds the isolated primary's write window.",
      ],
      checklist: [
        "Primary in one zone, one replica in each of the other two zones; one Sentinel per zone; quorum 2",
        "repl-backlog-size sized from the write rate (e.g. 256 MB) and min-replicas-to-write 1 / min-replicas-max-lag 10",
        "The app connects via the Sentinel list and master name, and handles READONLY/connection errors by reconnecting",
        "The walkthrough covers SDOWN, ODOWN with quorum 2, leader election with 2 of 3, promotion of the replica with the largest offset",
        "It states that writes acknowledged by the old primary but not replicated are lost, and that the isolated primary stops accepting writes after about 10 s",
      ],
      solution: `Placement
  zone A: redis-1 (primary), sentinel-a
  zone B: redis-2 (replica), sentinel-b
  zone C: redis-3 (replica), sentinel-c
  sentinel monitor app 10.0.A.10 6379 2  (quorum 2 of 3; majority is also 2)
  down-after-milliseconds 5000, failover-timeout 60000, parallel-syncs 1

Redis settings
  appendonly yes, appendfsync everysec          (sessions + queue)
  maxmemory-policy noeviction                    (queue must not be evicted)
  repl-backlog-size 256mb                        (≈ 4 MB/s writes x 60 s blip)
  client-output-buffer-limit replica 1gb 512mb 120
  min-replicas-to-write 1, min-replicas-max-lag 10

App
  ioredis with sentinels [a,b,c], name "app", reconnectOnError for READONLY.
  WAIT 1 100 after enqueueing critical jobs; metric when it returns 0.

Zone A partition
  t=0     zone A unreachable from B and C.
  t=5s    sentinel-b and sentinel-c mark redis-1 SDOWN, agree -> ODOWN (quorum 2).
          They elect a leader (2 of 3 votes = majority), pick redis-2 or redis-3
          by priority then largest offset, send REPLICAOF NO ONE, repoint the other.
  clients in B/C ask Sentinel, reconnect to the new primary (~5-10 s of errors).
  Lost writes: anything redis-1 acknowledged that had not reached the promoted
          replica (typically milliseconds of writes).
  Split brain: clients inside zone A keep writing to redis-1, but after 10 s
          without replica ACKs it refuses writes (NOREPLICAS). When zone A heals,
          sentinel-a learns the higher epoch, redis-1 becomes a replica and its
          divergent writes (≤ ~10 s) are discarded by a full resync.`,
      explanation: "One Sentinel per zone with quorum 2 survives any single-zone loss while preventing the minority zone from failing over. min-replicas-to-write turns unbounded split-brain writes into a bounded window, and the walkthrough makes the residual data-loss risk explicit, which is what reviewers expect from an HA design.",
    },
  ],

  quiz: [
    {
      id: "async-ack",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "By default, a Redis primary waits for at least one replica to receive a write before replying OK to the client.",
      answer: false,
      explanation: "Replication is asynchronous. The primary replies immediately; `WAIT` lets a client opt in to waiting for acknowledgements.",
    },
    {
      id: "backlog-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Every time a replica restarts (about 20 s), it performs a full resync of a 15 GB dataset. The primary writes ~3 MB/s. Which change helps most?",
      options: [
        "Increase repl-backlog-size to well above 60 MB",
        "Enable appendfsync always on the replica",
        "Lower down-after-milliseconds in Sentinel",
        "Switch the replica to replica-read-only no",
      ],
      answer: 0,
      optionNotes: [null, "Fsync policy does not affect resync type.", "That affects failover detection, not resync.", "Writability is unrelated to the backlog."],
      explanation: "20 s x 3 MB/s ≈ 60 MB of stream must stay in the backlog for a partial resync to succeed. Note a restarted replica can only PSYNC if it reloaded its replication ID and offset from its own RDB/AOF, which Redis does since 4.0.",
    },
    {
      id: "sentinel-count",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the minimum number of Sentinels that can still perform a failover after losing any one Sentinel?",
      options: ["1", "2", "3", "4"],
      answer: 2,
      explanation: "Failover requires a majority of all Sentinels. With 3, losing one leaves 2, which is a majority. With 2, losing one leaves 1, which is not.",
    },
    {
      id: "min-replicas",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the directive that makes a primary refuse writes when no replica has acknowledged within 10 seconds: `min-replicas-max-lag 10` and `_____ 1`.",
      accepted: ["min-replicas-to-write"],
      explanation: "`min-replicas-to-write 1` together with `min-replicas-max-lag 10` bounds how long an isolated primary keeps accepting writes.",
    },
    {
      id: "replica-reads",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which reads are reasonable to serve from replicas?",
      options: ["A public leaderboard", "Checking whether a distributed lock is held", "Cached product descriptions", "A login rate-limit counter"],
      answers: [0, 2],
      optionNotes: [null, "Lock checks must see the latest state.", null, "Stale counters let attackers exceed the limit."],
      explanation: "Replica reads suit data that tolerates staleness. Decisions that protect correctness or security must read the primary.",
    },
  ],

  recap: [
    "Replication is asynchronous: primaries ack before replicas apply, so failover can lose acknowledged writes.",
    "(replid, offset) identifies a dataset version; the circular backlog enables partial resync after short disconnects.",
    "Full resyncs fork and transfer a full RDB (diskless by default since 7.0); size the backlog and replica output buffer to avoid them.",
    "WAIT/WAITAOF reduce but do not remove the loss window; min-replicas-to-write bounds split-brain writes.",
    "Sentinel: SDOWN → ODOWN (quorum) → leader elected by majority → promote best replica; clients discover the primary through Sentinel.",
  ],

  flashcards: [
    { id: "fc-psync", kind: "definition", front: "PSYNC", back: "The command a replica uses to request replication from `(replid, offset)`; the primary answers `+CONTINUE` (partial) or `+FULLRESYNC`." },
    { id: "fc-backlog", kind: "concept", front: "What does the replication backlog do?", back: "Keeps the most recent replication stream bytes in a circular buffer so reconnecting replicas can catch up without a full resync." },
    { id: "fc-odown", kind: "definition", front: "SDOWN vs ODOWN", back: "SDOWN: one Sentinel thinks the primary is down. ODOWN: at least quorum Sentinels agree. Failover additionally needs a majority to elect a leader." },
    { id: "fc-wait", kind: "mistake", front: "Does a `WAIT` timeout roll back the write?", back: "No. The write stays applied on the primary; WAIT only reports how many replicas acknowledged it." },
    { id: "fc-replid2", kind: "interview", front: "Why does a promoted replica keep `replid2`?", back: "So replicas of the old primary can partially resync from it, since their data is a prefix of the old history up to the fork offset." },
  ],

  references: [
    { label: "Redis replication", url: "https://redis.io/docs/latest/operate/oss_and_stack/management/replication/" },
    { label: "High availability with Redis Sentinel", url: "https://redis.io/docs/latest/operate/oss_and_stack/management/sentinel/" },
    { label: "WAIT command", url: "https://redis.io/docs/latest/commands/wait/" },
    { label: "WAITAOF command", url: "https://redis.io/docs/latest/commands/waitaof/" },
  ],
};

export default replicationAndSentinel;
