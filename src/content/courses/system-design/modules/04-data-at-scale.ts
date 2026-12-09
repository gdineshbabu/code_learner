import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Database scaling and replication                                 */
/* -------------------------------------------------------------------------- */

const databaseScalingReplication: Lesson = {
  slug: "database-scaling-and-replication",
  title: "Database Scaling and Replication: Leaders, Followers and Quorums",
  level: "intermediate",
  minutes: 45,
  summary: "Climb the database scaling ladder, then learn how leader-follower, multi-leader and leaderless replication work, what replication lag breaks, and how quorums (R + W > N) give overlap.",
  objectives: [
    "Order the database scaling options from cheapest to most disruptive",
    "Compare leader-follower, multi-leader and leaderless replication",
    "Explain synchronous, asynchronous and semi-synchronous replication and their durability trade-offs",
    "Handle replication lag with read-your-writes routing",
    "Reason about quorum reads and writes with R + W > N, sloppy quorums and hinted handoff",
  ],
  keyConcepts: ["Scaling ladder", "Read replicas", "Leader-follower", "Multi-leader", "Leaderless (Dynamo-style)", "Replication lag", "Read-your-writes", "Failover", "Quorum R + W > N", "Hinted handoff"],

  what: `**Database scaling** is the set of techniques that let a data store handle more reads, more writes and more data than one well-tuned machine can. **Replication** is one of those techniques: keeping a **copy of the same data on several machines** (replicas) so that reads can be spread out, data survives machine loss, and a standby can take over when the primary fails.

Replication answers three questions differently in every database:

- **Who accepts writes?** One leader (PostgreSQL, MySQL), several leaders (multi-region active-active setups), or any replica (Cassandra, DynamoDB-style leaderless stores).
- **When is a write acknowledged?** After the leader alone has it (asynchronous), after at least one follower has it (semi-synchronous), or after *W* of *N* replicas have it (quorum).
- **Where can reads go?** Only the leader (fresh), any follower (possibly stale), or *R* replicas with the newest version winning.`,

  why: `A single database server is the most common bottleneck in a growing system and also a single point of failure.

- **Read scaling:** most applications read far more than they write (10:1 to 100:1). Read replicas multiply read capacity without touching the write path.
- **High availability:** if the primary's disk or zone fails, a replica with (almost) all the data can be promoted in seconds instead of restoring from a backup for hours.
- **Durability:** a write that exists on three machines in three zones survives events that destroy one machine.
- **Latency:** replicas in other regions let users read nearby.

But replication introduces new failure modes: stale reads, lost writes on failover, and conflicting writes. Choosing the replication model is choosing which of those you accept.`,

  how: `### The scaling ladder (cheapest first)

1. **Fix queries:** add indexes, remove N+1 queries, paginate. Often a 10–100× win for free.
2. **Vertical scaling:** more CPU, RAM (so the working set fits in memory) and faster disks.
3. **Connection pooling:** PgBouncer or RDS Proxy so thousands of app connections share a few hundred database connections.
4. **Caching:** keep hot reads in Redis or an in-process cache (covered in the Caching module).
5. **Read replicas:** send read-only queries to followers.
6. **Functional partitioning:** move whole tables or services to their own databases.
7. **Sharding:** split one table's rows across many databases (next lesson).

### Leader-follower replication

All writes go to the **leader**. The leader writes them to its log (PostgreSQL's **WAL**, MySQL's **binlog**) and streams the log to **followers**, which replay it in the same order. Followers serve reads.

- **Asynchronous:** the leader acknowledges the client before followers confirm. Fast, but a leader crash can lose the last few acknowledged writes.
- **Synchronous:** the leader waits for a follower to confirm. No loss on failover, but a slow or dead follower blocks writes.
- **Semi-synchronous:** wait for *one* follower (or *any k of n*), stream to the rest asynchronously: the common production compromise.

### Leaderless replication and quorums

Every replica accepts reads and writes. A client (or coordinator) sends each write to all **N** replicas and waits for **W** acknowledgements; it reads from **R** replicas and takes the value with the highest version. If **R + W > N**, every read set overlaps every write set in at least one replica, so a read sees the latest acknowledged write.`,

  subtopics: [
    {
      title: "Leader-follower (single-leader) replication",
      body: `The default for relational databases. Ordering is simple because one node decides the order of all writes.

| Aspect | Behaviour |
|---|---|
| Writes | Only the leader |
| Reads | Leader (fresh) or followers (may lag) |
| Conflicts | None: one writer |
| Failure | Leader loss needs failover (promote a follower) |
| Examples | PostgreSQL streaming replication, MySQL, MongoDB replica sets, Amazon RDS/Aurora |

Write throughput is still capped by one machine, which is why write-heavy systems eventually shard.`,
    },
    {
      title: "Multi-leader replication",
      body: `Several leaders (usually one per region or data center) accept writes and replicate to each other asynchronously. Users write to the nearby leader, so write latency is local and a region can keep working if the inter-region link fails.

The price is **write conflicts**: two users edit the same row in two regions at the same time. Resolution strategies include last-write-wins (by timestamp, which silently drops data), application-level merge, or conflict-free data types (CRDTs, see the CAP lesson). Collaborative editors and offline-first mobile apps are multi-leader systems in disguise: every device is a leader.

> [!WARNING]
> Avoid multi-leader for data with invariants such as account balances or unique usernames unless you route each record's writes to one "home" leader.`,
    },
    {
      title: "Leaderless replication: quorums, sloppy quorums and hinted handoff",
      body: `Dynamo-style stores (Cassandra, ScyllaDB, Riak; Amazon's original Dynamo paper) let any replica take writes.

- **Quorum condition:** with N replicas, write to W and read from R. **R + W > N** guarantees overlap. Typical: N = 3, W = 2, R = 2. **W > N/2** additionally prevents two conflicting writes from both reaching a majority.
- **Tunable consistency:** Cassandra's \`ONE\`, \`QUORUM\`, \`ALL\`, \`LOCAL_QUORUM\` choose R and W per query.
- **Read repair:** when a read sees an older version on one replica, the coordinator writes the newest value back.
- **Anti-entropy:** a background process compares replicas (often with Merkle trees) and fixes differences.
- **Sloppy quorum + hinted handoff:** if some of a key's home replicas are unreachable, the write is accepted by other nodes holding a *hint*; they hand the data back when the home replica recovers. This keeps writes available but means R + W > N **no longer guarantees** that a read sees the write until handoff completes.`,
    },
    {
      title: "Replication lag and read-your-writes",
      body: `With asynchronous followers, a follower may be milliseconds to minutes behind. Classic anomalies:

- **Read-your-writes violation:** a user updates their profile, refreshes, and the request hits a lagging follower that shows the old profile.
- **Monotonic reads violation:** two refreshes hit two followers with different lag; data appears to go back in time.

Fixes: read a user's *own* data from the leader for a short window after they write; track the WAL position (LSN) of the user's last write and only use followers that have replayed past it; or pin a user's session to one follower.`,
      code: {
        language: "sql",
        code: `-- PostgreSQL: how far behind is each standby? (run on the primary)
SELECT application_name, state, sync_state,
       write_lag, flush_lag, replay_lag
FROM pg_stat_replication;

-- On a standby: time since the last replayed transaction
SELECT now() - pg_last_xact_replay_timestamp() AS replay_delay;`,
      },
    },
    {
      title: "Failover and its hazards",
      body: `When the leader dies, a follower must be promoted and clients redirected (by DNS, a virtual IP, a proxy, or a cluster manager like Patroni or the managed service's control plane).

Hazards:

- **Lost writes:** with async replication, writes acknowledged by the old leader but not replicated are lost. If the old leader comes back, its extra writes conflict with the new history.
- **Split brain:** two nodes both believe they are leader and both accept writes. Prevented with consensus-based leader election and **fencing** (covered in the Distributed Systems module).
- **Timeout choice:** too short causes unnecessary failovers during load spikes; too long means minutes of write downtime.`,
    },
  ],

  syntax: {
    body: "Quorum arithmetic and leader-follower routing in a few lines:",
    code: {
      language: "javascript",
      code: `// Leaderless quorum: does every read see the latest acknowledged write?
const overlaps = (n, r, w) => r + w > n;
const noConflictingMajorities = (n, w) => w > n / 2;

// Leader-follower routing: writes to the leader, reads to a fresh-enough follower
function route(query, replicas, maxLagMs) {
  if (query.isWrite) return "leader";
  const ok = replicas.filter((r) => r.lagMs <= maxLagMs);
  return ok.length ? ok[0].name : "leader";
}`,
    },
  },

  examples: [
    {
      id: "async-lag",
      title: "Asynchronous replication: a stale read after a write",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A leader and one asynchronous follower that applies the log later.
const leader = { data: {}, log: [] };
const follower = { data: {}, applied: 0 };

function write(key, value) {
  leader.data[key] = value;
  leader.log.push({ key, value });
  return "ack"; // acknowledged before the follower has it
}

function replicate() {
  while (follower.applied < leader.log.length) {
    const entry = leader.log[follower.applied++];
    follower.data[entry.key] = entry.value;
  }
}

write("profile:42:name", "Ada");
replicate();
write("profile:42:name", "Ada Lovelace"); // user renames themselves

console.log("leader read:  ", leader.data["profile:42:name"]);
console.log("follower read:", follower.data["profile:42:name"], "(stale)");
console.log("lag in log entries:", leader.log.length - follower.applied);

replicate();
console.log("after catch-up:", follower.data["profile:42:name"]);`,
      expectedOutput: `leader read:   Ada Lovelace
follower read: Ada (stale)
lag in log entries: 1
after catch-up: Ada Lovelace`,
      explanation: "The leader acknowledges the write immediately and ships its log to the follower later. Until the follower replays the log, reads routed to it return the old value. This is exactly how PostgreSQL streaming replication and MySQL async replication behave; the lag is usually milliseconds but grows under heavy write load or long-running queries on the replica.",
    },
    {
      id: "quorum-overlap",
      title: "Which quorum configurations guarantee overlap?",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function describe(n, r, w) {
  const overlap = r + w > n;
  const tolerate = { writes: n - w, reads: n - r };
  return "N=" + n + " R=" + r + " W=" + w +
    " | overlap: " + (overlap ? "yes" : "NO ") +
    " | survives " + tolerate.writes + " down for writes, " + tolerate.reads + " for reads";
}

console.log(describe(3, 2, 2)); // classic QUORUM/QUORUM
console.log(describe(3, 1, 3)); // fast reads, fragile writes
console.log(describe(3, 3, 1)); // fast writes, fragile reads
console.log(describe(3, 1, 1)); // fastest, but reads may be stale
console.log(describe(5, 3, 3)); // 5 replicas, majority quorums`,
      expectedOutput: `N=3 R=2 W=2 | overlap: yes | survives 1 down for writes, 1 for reads
N=3 R=1 W=3 | overlap: yes | survives 0 down for writes, 2 for reads
N=3 R=3 W=1 | overlap: yes | survives 2 down for writes, 0 for reads
N=3 R=1 W=1 | overlap: NO  | survives 2 down for writes, 2 for reads
N=5 R=3 W=3 | overlap: yes | survives 2 down for writes, 2 for reads`,
      explanation: "R + W > N trades latency and availability between reads and writes. W = N makes every write wait for the slowest replica and fail if any replica is down; R = 1 makes reads cheap. R = W = 1 is fastest and most available but reads can miss recent writes. With N = 5 and majority quorums, the system tolerates two failed replicas for both reads and writes.",
    },
    {
      id: "quorum-read-repair",
      title: "Quorum read with version comparison and read repair",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Three replicas of key "cart:7". Replica C missed the latest write.
const replicas = {
  A: { version: 5, value: ["book", "pen"] },
  B: { version: 5, value: ["book", "pen"] },
  C: { version: 4, value: ["book"] },
};

function quorumRead(names, r) {
  const responses = names.slice(0, r).map((name) => ({ name, ...replicas[name] }));
  const newest = responses.reduce((a, b) => (b.version > a.version ? b : a));
  // Read repair: push the newest version to replicas that returned older data
  for (const resp of responses) {
    if (resp.version < newest.version) {
      replicas[resp.name] = { version: newest.version, value: newest.value };
      console.log("read repair ->", resp.name);
    }
  }
  return newest;
}

// R = 2: the two fastest replicas to respond happen to be C and A
const result = quorumRead(["C", "A", "B"], 2);
console.log("value:", result.value, "version:", result.version);
console.log("C now:", replicas.C);`,
      expectedOutput: `read repair -> C
value: [ 'book', 'pen' ] version: 5
C now: { version: 5, value: [ 'book', 'pen' ] }`,
      explanation: "Because W = 2 and R = 2 with N = 3, at least one of the two replicas read must hold version 5. The coordinator returns the highest version and asynchronously repairs the stale replica, so later reads that hit C are correct too. Real systems compare versions with timestamps (Cassandra) or version vectors (Riak) rather than a single integer.",
    },
    {
      id: "read-your-writes-router",
      title: "Real-world: a read router with read-your-writes",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Followers report their replay position (LSN, here a simple integer).
const followers = [
  { name: "replica-1", replayedLsn: 1040 },
  { name: "replica-2", replayedLsn: 1052 },
  { name: "replica-3", replayedLsn: 990 },
];

// After each write the app stores the leader's LSN in the user's session.
const sessions = { alice: { lastWriteLsn: 1050 }, bob: { lastWriteLsn: 0 } };

function routeRead(user) {
  const needed = sessions[user].lastWriteLsn;
  const fresh = followers.filter((f) => f.replayedLsn >= needed);
  if (fresh.length === 0) return "leader";
  // spread load: pick the fresh follower with the lowest replay position
  // that is still fresh enough (keeps the most up-to-date one for others)
  fresh.sort((a, b) => a.replayedLsn - b.replayedLsn);
  return fresh[0].name;
}

console.log("alice ->", routeRead("alice"));
console.log("bob   ->", routeRead("bob"));
sessions.alice.lastWriteLsn = 1060; // alice writes again
console.log("alice ->", routeRead("alice"));`,
      expectedOutput: `alice -> replica-2
bob   -> replica-3
alice -> leader`,
      explanation: "Tracking the log position of each user's last write lets the router use followers whenever they are fresh enough *for that user*, and fall back to the leader otherwise. Users who have not written recently can read from any follower. PostgreSQL exposes LSNs via `pg_current_wal_lsn()` and `pg_last_wal_replay_lsn()`; MySQL uses GTIDs for the same purpose.",
    },
  ],

  internals: `### How PostgreSQL streaming replication works

1. Every change is first written to the **write-ahead log (WAL)** on the primary and flushed to disk before commit returns.
2. A **walsender** process on the primary streams WAL records to a **walreceiver** on each standby.
3. The standby writes the WAL to disk and a **startup process** replays it, applying physical page changes. Standbys are byte-for-byte copies, which is why they are read-only (*hot standby*).
4. \`synchronous_commit\` and \`synchronous_standby_names\` (e.g. \`ANY 1 (s1, s2)\`) decide how many standbys must confirm before a commit returns. \`remote_apply\` even waits until the standby has *replayed* the change, giving read-your-writes on that standby.
5. **Logical replication** (publications/subscriptions) streams row-level changes instead of pages, allowing different versions, selective tables and writable subscribers.

### How leaderless writes travel

The coordinator hashes the key to find its N preference-list replicas (see Consistent Hashing), sends the write to all N in parallel and returns once W have acknowledged. Replicas that were slow still receive the write; replicas that were down are fixed later by hinted handoff, read repair or anti-entropy using **Merkle trees**, which let two replicas find differing key ranges by comparing only hashes.

### Why R + W > N is not linearizability

Even with strict quorums, a write that is in progress (reached only some replicas) can be seen by one reader and not by a later one, and clock-based last-write-wins can drop concurrent writes. Quorums give *overlap*, not full linearizability; Cassandra adds lightweight transactions (Paxos) for compare-and-set.

> [!NOTE]
> Managed databases hide much of this: Amazon Aurora replicates storage six ways across three zones with a 4/6 write quorum and 3/6 read quorum, so its compute replicas share one storage layer instead of replaying a log into their own copy.`,

  mistakes: [
    {
      title: "Adding read replicas before fixing queries",
      explanation: "A missing index makes every replica slow. Replicas multiply capacity; they do not fix an O(n) scan. Check `EXPLAIN ANALYZE`, indexes and query counts first.",
    },
    {
      title: "Reading your own write from a lagging follower",
      explanation: "Routing every SELECT to replicas breaks flows such as \"save, then redirect to the edit page\". Route reads that must reflect the user's recent write to the leader, or to a follower known to be caught up.",
      wrong: { language: "javascript", code: `await db.leader.query("UPDATE users SET name = $1 WHERE id = $2", [name, id]);\nreturn db.replica.query("SELECT * FROM users WHERE id = $1", [id]); // may be stale` },
      right: { language: "javascript", code: `await db.leader.query("UPDATE users SET name = $1 WHERE id = $2", [name, id]);\nreturn db.leader.query("SELECT * FROM users WHERE id = $1", [id]); // own write: read from leader` },
    },
    {
      title: "Assuming asynchronous replication cannot lose data",
      explanation: "With async replication an acknowledged commit may exist only on the leader. If the leader's disk dies before shipping it, a promoted follower does not have it. Use semi-synchronous replication (at least one standby confirms) for data you cannot afford to lose.",
    },
    {
      title: "Choosing R + W ≤ N and expecting fresh reads",
      explanation: "With N = 3 and R = W = 1, a read can hit a replica that never received the write. That may be fine for metrics, but not for a shopping cart checkout. Pick R and W per query based on what the read needs.",
    },
  ],

  bestPractices: [
    "Climb the scaling ladder in order: queries and indexes, vertical scaling, pooling, caching, replicas, then partitioning.",
    "Use semi-synchronous replication (at least one standby in another zone confirms) for important data.",
    "Monitor replication lag as a first-class metric and alert well before it breaks user flows.",
    "Route reads that must see the caller's own writes to the leader or to followers past the caller's last write position.",
    "Use a proven failover manager (managed service, Patroni, orchestrator) with fencing; never script ad-hoc promotions.",
    "In leaderless stores, choose consistency per query (QUORUM for money, ONE for analytics) and run regular anti-entropy repair.",
  ],

  interview: [
    {
      question: "How would you scale a PostgreSQL database that is at 90% CPU from read traffic?",
      answer: "First find the expensive queries (pg_stat_statements) and fix indexes or N+1 patterns. Then add a cache for hot reads, add connection pooling, and add read replicas for read-only queries, routing reads that need the user's own recent writes to the primary. Vertical scaling is a quick stop-gap. Sharding is only needed if writes or data size outgrow one primary.",
      level: "intermediate",
    },
    {
      question: "Explain synchronous vs asynchronous replication and the trade-off.",
      answer: "Synchronous replication waits for a replica to confirm before acknowledging a commit, so a failover loses nothing, but every write pays the replica round trip and stalls if the replica is unavailable. Asynchronous replication acknowledges immediately: faster and more available, but recent writes can be lost if the leader fails. Semi-synchronous (wait for any one of several replicas) is the usual compromise.",
      level: "intermediate",
    },
    {
      question: "With N = 3 replicas, what R and W would you choose and why?",
      answer: "R = 2, W = 2 gives R + W > N, so reads overlap the latest acknowledged write, while tolerating one replica down for both reads and writes. For write-heavy logging where staleness is fine, W = 1, R = 1 maximises availability. For read-heavy data that must be fresh, W = 3, R = 1 makes reads cheap but writes fail if any replica is down.",
      level: "advanced",
    },
    {
      question: "What is hinted handoff and how does it weaken quorum guarantees?",
      answer: "When a key's home replicas are unreachable, a sloppy quorum lets other nodes accept the write with a hint naming the intended replica; they forward it when that replica returns. Writes stay available during partitions, but because the W acknowledgements may come from non-home nodes, a quorum read of the home replicas can miss the write until handoff completes.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "quorum-read",
      title: "Implement a quorum read",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `quorumRead(responses, r)`. `responses` is an array in **arrival order**; each element is either `null` (replica timed out) or `{ replica, version, value }`. Use the first `r` non-null responses.\n\n- If fewer than `r` replicas answered, return `{ error: \"insufficient replicas\" }`.\n- Otherwise return `{ value, version, stale }`: the value and version of the highest version among the used responses, and `stale` = the replica names (in arrival order) among the used responses whose version is lower.",
      requirements: ["Skip null responses", "Use only the first r successful responses", "Return the newest value and the stale replicas to repair"],
      input: "quorumRead([{ replica: \"A\", version: 3, value: \"x\" }, null, { replica: \"C\", version: 4, value: \"y\" }], 2)",
      expectedOutput: "{ value: 'y', version: 4, stale: [ 'A' ] }",
      starter: `function quorumRead(responses, r) {
  // collect the first r successful responses
  // pick the newest; list the stale ones
}
`,
      hints: [
        "`const used = responses.filter(Boolean).slice(0, r);`",
        "If `used.length < r` return the error object.",
        "Find the max version with `reduce`, then `used.filter(x => x.version < newest.version).map(x => x.replica)`.",
      ],
      tests: [
        { description: "newest wins, stale replica listed", call: "quorumRead([{ replica: \"A\", version: 3, value: \"x\" }, null, { replica: \"C\", version: 4, value: \"y\" }], 2)", expected: { value: "y", version: 4, stale: ["A"] } },
        { description: "all agree", call: "quorumRead([{ replica: \"A\", version: 7, value: 1 }, { replica: \"B\", version: 7, value: 1 }, { replica: \"C\", version: 6, value: 0 }], 2)", expected: { value: 1, version: 7, stale: [] } },
        { description: "not enough replicas answered", call: "quorumRead([null, { replica: \"B\", version: 1, value: \"a\" }, null], 2)", expected: { error: "insufficient replicas" } },
        { description: "only the first r responses are used", call: "quorumRead([{ replica: \"A\", version: 1, value: \"old\" }, { replica: \"B\", version: 1, value: \"old\" }, { replica: \"C\", version: 9, value: \"new\" }], 2)", expected: { value: "old", version: 1, stale: [] }, hidden: true },
      ],
      solution: `function quorumRead(responses, r) {
  const used = responses.filter(Boolean).slice(0, r);
  if (used.length < r) return { error: "insufficient replicas" };
  const newest = used.reduce((a, b) => (b.version > a.version ? b : a));
  const stale = used.filter((x) => x.version < newest.version).map((x) => x.replica);
  return { value: newest.value, version: newest.version, stale };
}`,
      explanation: "A coordinator waits only for the first R replies, which is why quorum reads tolerate slow or dead replicas. The hidden test shows the danger of R + W ≤ N: if the write reached only replica C (W = 1) and we read 2 of 3, we can miss it entirely. The `stale` list drives read repair.",
    },
    {
      kind: "code",
      id: "lag-aware-routing",
      title: "Lag-aware replica routing",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `routeRead({ replicas, maxLagMs, msSinceLastWrite })` that returns the name of the replica to read from.\n\n- A replica is eligible if `lagMs <= maxLagMs` **and** `lagMs < msSinceLastWrite` (it has already replayed the user's last write).\n- Among eligible replicas pick the one with the **lowest** `lagMs`; on ties pick the one that appears first in the array.\n- If none is eligible, return `\"leader\"`.\n- `msSinceLastWrite` is `Infinity` when the user has never written.",
      requirements: ["Filter by both the global lag limit and the user's last write", "Choose the lowest lag, first on ties", "Fall back to the leader"],
      input: "routeRead({ replicas: [{ name: \"r1\", lagMs: 40 }, { name: \"r2\", lagMs: 5 }], maxLagMs: 1000, msSinceLastWrite: 20 })",
      expectedOutput: "'r2'",
      starter: `function routeRead({ replicas, maxLagMs, msSinceLastWrite }) {
  return replicas[0].name;
}
`,
      hints: [
        "Filter: `replicas.filter(r => r.lagMs <= maxLagMs && r.lagMs < msSinceLastWrite)`.",
        "Loop to find the minimum so ties keep the first element (a strict `<` comparison).",
      ],
      tests: [
        { description: "recent write excludes the laggy replica", call: "routeRead({ replicas: [{ name: \"r1\", lagMs: 40 }, { name: \"r2\", lagMs: 5 }], maxLagMs: 1000, msSinceLastWrite: 20 })", expected: "r2" },
        { description: "write too recent for every replica", call: "routeRead({ replicas: [{ name: \"r1\", lagMs: 40 }, { name: \"r2\", lagMs: 30 }], maxLagMs: 1000, msSinceLastWrite: 10 })", expected: "leader" },
        { description: "never wrote: any replica under the lag limit", call: "routeRead({ replicas: [{ name: \"r1\", lagMs: 5000 }, { name: \"r2\", lagMs: 300 }, { name: \"r3\", lagMs: 300 }], maxLagMs: 1000, msSinceLastWrite: Infinity })", expected: "r2" },
        { description: "all replicas beyond the lag limit", call: "routeRead({ replicas: [{ name: \"r1\", lagMs: 5000 }], maxLagMs: 1000, msSinceLastWrite: Infinity })", expected: "leader", hidden: true },
      ],
      solution: `function routeRead({ replicas, maxLagMs, msSinceLastWrite }) {
  let best = null;
  for (const r of replicas) {
    if (r.lagMs > maxLagMs || r.lagMs >= msSinceLastWrite) continue;
    if (best === null || r.lagMs < best.lagMs) best = r;
  }
  return best ? best.name : "leader";
}`,
      explanation: "Two conditions protect two guarantees: the global `maxLagMs` bounds how stale *any* read can be, and comparing lag to the time since the user's last write gives read-your-writes. Using time is an approximation; production routers compare log positions (LSN/GTID), which is exact.",
    },
  ],

  quiz: [
    {
      id: "q-ladder",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A database is slow and `EXPLAIN` shows a sequential scan on a 50M-row table for the most common query. What should you do first?",
      options: ["Add three read replicas", "Shard the table", "Add an appropriate index", "Switch to a NoSQL database"],
      answer: 2,
      explanation: "The cheapest step on the scaling ladder is fixing the query. Replicas would each perform the same slow scan.",
    },
    {
      id: "q-quorum",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "With N = 5 replicas, which configuration guarantees that reads overlap the latest acknowledged write?",
      options: ["R = 2, W = 2", "R = 2, W = 3", "R = 1, W = 4", "R = 3, W = 3"],
      answer: 3,
      explanation: "Overlap requires R + W > N, i.e. > 5. Only R = 3, W = 3 (sum 6) qualifies. R = 2, W = 3 and R = 1, W = 4 sum to exactly 5, which is not enough.",
      optionNotes: ["Sum 4 ≤ 5.", "Sum 5 is not greater than N = 5.", "Sum 5 is not greater than N = 5.", null],
    },
    {
      id: "q-async-loss",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With asynchronous replication, a write that the leader acknowledged can be lost if the leader fails and a follower is promoted.",
      answer: true,
      explanation: "The acknowledgement happened before followers received the write. If the leader dies before shipping it, the promoted follower never had it.",
    },
    {
      id: "q-ryw",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Users report that after editing their bio, the page still shows the old bio for a second or two. All SELECTs go to read replicas. What is the cause?",
      options: ["The cache TTL is too long", "Replication lag: the read hit a follower that had not replayed the write", "The write failed", "The leader is out of disk"],
      answer: 1,
      explanation: "This is a read-your-writes violation from asynchronous replication lag. Route the user's own reads to the leader briefly, or to followers past their last write's LSN.",
    },
    {
      id: "q-multi-leader",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which are real consequences of multi-leader replication across regions? (Select all that apply)",
      options: ["Local write latency in each region", "Concurrent writes to the same record can conflict", "Writes are automatically linearizable", "A region can keep accepting writes when the inter-region link is down"],
      answers: [0, 1, 3],
      explanation: "Multi-leader gives local writes and partition tolerance at the cost of conflicts that must be resolved. It does not provide linearizability.",
    },
  ],

  recap: [
    "Scale in order: queries/indexes → vertical → pooling → cache → read replicas → functional partitioning → sharding.",
    "Leader-follower: one writer, followers replay the log; simple ordering, write capacity of one node.",
    "Async replication is fast but can lose acknowledged writes on failover; semi-sync is the common compromise.",
    "Replication lag breaks read-your-writes and monotonic reads; route by log position or to the leader.",
    "Multi-leader gives local writes and partition tolerance but creates write conflicts.",
    "Leaderless: R + W > N gives read/write overlap; sloppy quorums and hinted handoff trade that guarantee for availability.",
  ],

  flashcards: [
    { id: "fc-quorum", kind: "concept", front: "What does R + W > N guarantee?", back: "Every read quorum overlaps every write quorum in at least one replica, so a read can see the latest acknowledged write." },
    { id: "fc-semisync", kind: "definition", front: "Semi-synchronous replication?", back: "The leader waits for at least one (or any k) follower to confirm before acknowledging; the rest replicate asynchronously." },
    { id: "fc-hinted", kind: "definition", front: "Hinted handoff?", back: "A node temporarily stores a write for an unreachable replica with a hint, then forwards it when the replica recovers." },
    { id: "fc-ryw", kind: "mistake", front: "Why does \"save then reload\" sometimes show old data?", back: "The reload read hit a lagging follower. Read the user's own writes from the leader or a caught-up follower." },
    { id: "fc-ladder", kind: "interview", front: "Database scaling ladder, cheapest first?", back: "Indexes/queries, vertical scaling, connection pooling, caching, read replicas, functional partitioning, sharding." },
  ],

  references: [
    { label: "PostgreSQL: High Availability, Load Balancing, and Replication", url: "https://www.postgresql.org/docs/current/high-availability.html" },
    { label: "PostgreSQL: pg_stat_replication view", url: "https://www.postgresql.org/docs/current/monitoring-stats.html#MONITORING-PG-STAT-REPLICATION-VIEW" },
    { label: "Amazon Dynamo paper (2007)", url: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf" },
    { label: "Apache Cassandra: tunable consistency", url: "https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Sharding and partitioning                                        */
/* -------------------------------------------------------------------------- */

const shardingPartitioning: Lesson = {
  slug: "sharding-and-partitioning",
  title: "Sharding and Partitioning: Splitting Data Across Tables and Machines",
  level: "intermediate",
  minutes: 45,
  summary: "Split data by range, hash or directory, choose a shard key that spreads load and keeps queries local, and handle hot keys, cross-shard queries and resharding.",
  objectives: [
    "Distinguish partitioning within one database from sharding across many",
    "Compare range, hash and directory-based sharding",
    "Choose a shard key from access patterns and measure skew",
    "Explain hot keys, cross-shard queries and transactions, and resharding costs",
  ],
  keyConcepts: ["Vertical (functional) partitioning", "Horizontal partitioning", "Declarative partitioning", "Shard key", "Range / hash / directory sharding", "Skew and hot keys", "Scatter-gather", "Resharding"],

  what: `**Partitioning** splits one large dataset into smaller pieces. **Sharding** is horizontal partitioning where the pieces (**shards**) live on **different database servers**, each holding a subset of the rows and serving reads and writes for them.

There are two directions to split:

- **Vertical / functional partitioning:** different tables or features go to different databases (users in one, orders in another, analytics in a third). Each database still holds *all* rows of its tables.
- **Horizontal partitioning:** the rows of one table are split by a **partition key** (also called **shard key**): users A–M on shard 1, N–Z on shard 2; or \`hash(user_id) % 8\`.

Inside a single PostgreSQL server, horizontal partitioning is a built-in feature (*declarative partitioning*); across servers, sharding is done by the application, a proxy (Vitess, Citus) or the database itself (Cassandra, DynamoDB, CockroachDB, MongoDB).`,

  why: `Replication copies **all** the data to every replica, so it multiplies read capacity but not write capacity or storage. When one primary cannot keep up:

- **Writes** exceed what one machine's CPU, disk IOPS or WAL throughput can absorb.
- **Data size** exceeds what one machine can store, back up and restore in reasonable time (restoring 20 TB takes many hours).
- **Working set** no longer fits in memory, so every query hits disk.

Sharding spreads writes, storage and memory across machines: 16 shards give roughly 16× the write capacity. Partitioning within one server, meanwhile, makes huge tables manageable: old partitions can be dropped instantly instead of running a slow \`DELETE\`, and queries scan only relevant partitions (*partition pruning*).`,

  how: `Every sharded system needs a function \`shardFor(key) → shard\` and a router that applies it.

1. **Range sharding:** each shard owns a contiguous key range (\`created_at\` by month, user names A–F). Range scans are efficient, but sequential keys (timestamps, auto-increment ids) send *all* new writes to the last shard: a **hot shard**.
2. **Hash sharding:** \`shard = hash(key) mod N\` (or a hash ring). Spreads keys evenly and avoids sequential hot spots, but range queries must ask every shard, and naive \`mod N\` moves most keys when N changes.
3. **Directory (lookup) sharding:** a lookup table maps each key (or tenant) to a shard. Fully flexible (move a big tenant to its own shard), but the directory is an extra hop and a critical dependency that must be cached and highly available.

**Choosing the shard key** is the most important decision: it should have high cardinality, spread writes evenly, and be present in the most frequent queries so that they hit **one** shard. For a multi-tenant SaaS app that is usually \`tenant_id\`; for a chat app, \`conversation_id\`; for a social network, \`user_id\`.

Queries that do not include the shard key become **scatter-gather**: the router asks every shard and merges results, so latency is the slowest shard's and cost grows with N.`,

  subtopics: [
    {
      title: "PostgreSQL declarative partitioning",
      body: `Since PostgreSQL 10, a parent table can be declared \`PARTITION BY RANGE\`, \`LIST\` or \`HASH\` (hash since 11). Rows are routed to child partitions automatically, and the planner prunes partitions that cannot match the \`WHERE\` clause. Since PostgreSQL 11, indexes created on the parent are created on every partition, and unique constraints must include the partition key.

Typical uses: time-series and event tables partitioned by month (drop old months with \`DETACH\`/\`DROP\`), and multi-tenant tables partitioned by tenant list. This is partitioning *within one server*; it improves manageability and pruning but not the server's total write capacity.`,
      code: {
        language: "sql",
        code: `CREATE TABLE events (
  id         bigint GENERATED ALWAYS AS IDENTITY,
  tenant_id  int         NOT NULL,
  created_at timestamptz NOT NULL,
  payload    jsonb,
  PRIMARY KEY (id, created_at)          -- must include the partition key
) PARTITION BY RANGE (created_at);

CREATE TABLE events_2026_11 PARTITION OF events
  FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
CREATE TABLE events_2026_12 PARTITION OF events
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

-- Retention: removing a month is a metadata operation, not a huge DELETE
ALTER TABLE events DETACH PARTITION events_2026_11;
DROP TABLE events_2026_11;`,
      },
    },
    {
      title: "Range vs hash vs directory sharding",
      body: `| Strategy | Even load | Range queries | Adding shards | Watch out for |
|---|---|---|---|---|
| Range | Only if keys are uniform | Efficient (one or few shards) | Split a range | Sequential keys → hot last shard |
| Hash (mod N) | Yes | Scatter to all shards | Moves ~most keys | Rebalancing cost |
| Hash ring / fixed slots | Yes | Scatter | Moves ~1/N of keys | Needs vnodes or many slots |
| Directory | Whatever you assign | Depends | Move entries one by one | Directory availability |

Many real systems combine them: **fixed hash slots** (Redis Cluster uses 16,384 slots; Vitess and Citus use many shards per node) give hash distribution plus directory-like flexibility, because you move *slots* between nodes instead of rehashing keys.`,
    },
    {
      title: "Hot keys and the celebrity problem",
      body: `Even a perfect hash cannot fix a single key that receives a huge share of traffic: a celebrity's profile, a viral post, a big tenant. All requests for that key hit one shard.

Mitigations:

- **Cache** the hot key's reads (often enough on its own).
- **Key salting / splitting:** write to \`post:123#0..#9\` (10 sub-keys on different shards) and sum on read, e.g. for like counters.
- **Dedicated shards** for very large tenants (directory sharding).
- **Rate limiting** or request coalescing for the hottest keys.`,
    },
    {
      title: "Cross-shard queries and transactions",
      body: `Once data is split, some operations span shards:

- **Scatter-gather reads:** "top 10 posts across all users" must query every shard and merge. Mitigate with denormalised read models or a separate analytics store.
- **Joins across shards:** avoided by **co-locating** related rows under the same shard key (orders and order items both keyed by \`customer_id\`).
- **Multi-shard writes:** need two-phase commit (slow, blocking on coordinator failure) or a saga with compensating actions (covered in the Messaging and Service Architecture modules).
- **Global uniqueness:** auto-increment ids are per shard; use UUIDv7, Snowflake-style ids (timestamp + machine id + sequence) or a ticket service.`,
    },
    {
      title: "Resharding",
      body: `Data grows, so shard counts must change. Approaches:

1. **Pre-split** into many logical shards (e.g. 1,024) mapped onto a few physical servers; grow by moving logical shards, never by rehashing.
2. **Consistent hashing** so adding a node moves only about 1/N of keys (next lesson).
3. **Online migration:** copy data to the new layout, dual-write or stream changes (CDC), verify, switch reads, then switch writes.

Naive \`hash % N\` is the worst option: going from 4 to 5 shards moves about 80% of keys.`,
    },
  ],

  syntax: {
    body: "The three shard-routing functions side by side:",
    code: {
      language: "javascript",
      code: `// Range: boundaries are sorted upper bounds (exclusive)
const ranges = [{ upTo: "g", shard: 0 }, { upTo: "p", shard: 1 }, { upTo: "~", shard: 2 }];
const rangeShard = (key) => ranges.find((r) => key < r.upTo).shard;

// Hash: stable hash, then modulo
const hashShard = (key, n) => fnv1a(key) % n;

// Directory: explicit mapping with a default rule
const directory = new Map([["tenant-big", 7]]);
const dirShard = (tenant, n) => directory.get(tenant) ?? fnv1a(tenant) % n;`,
    },
  },

  examples: [
    {
      id: "range-vs-hash-hotspot",
      title: "Sequential ids: range sharding creates a hot shard",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// 4 shards; range sharding by id: each shard owns 250,000 ids.
const rangeShard = (id) => Math.min(3, Math.floor(id / 250000));
const hashShard = (id) => fnv1a(String(id)) % 4;

// Today's new orders get ids 900,000..900,999 (auto-increment)
const rangeCounts = [0, 0, 0, 0];
const hashCounts = [0, 0, 0, 0];
for (let id = 900000; id < 901000; id++) {
  rangeCounts[rangeShard(id)]++;
  hashCounts[hashShard(id)]++;
}
console.log("range sharding writes per shard:", rangeCounts);
console.log("hash sharding writes per shard: ", hashCounts);`,
      expectedOutput: `range sharding writes per shard: [ 0, 0, 0, 1000 ]
hash sharding writes per shard:  [ 250, 250, 250, 250 ]`,
      explanation: "All new auto-increment ids fall into the last range, so one shard takes 100% of today's writes while three sit idle. Hashing scatters consecutive ids across shards. The price: a query like \"orders with id between 900,000 and 901,000\" must now ask every shard.",
    },
    {
      id: "skew-measurement",
      title: "Measuring skew from a hot key",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function skew(requests, shards) {
  const counts = new Array(shards).fill(0);
  for (const key of requests) counts[fnv1a(key) % shards]++;
  const avg = requests.length / shards;
  return { counts, maxOverAvg: Number((Math.max(...counts) / avg).toFixed(2)) };
}

// 8,000 requests spread over 800 users...
const normal = [];
for (let i = 0; i < 8000; i++) normal.push("user:" + (i % 800));
console.log("normal:   ", skew(normal, 8));

// ...plus a celebrity whose profile gets 4,000 extra requests
const withCelebrity = normal.concat(new Array(4000).fill("user:celebrity"));
console.log("celebrity:", skew(withCelebrity, 8));`,
      expectedOutput: `normal:    { counts: [ 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000 ], maxOverAvg: 1 }
celebrity: { counts: [ 1000, 5000, 1000, 1000, 1000, 1000, 1000, 1000 ], maxOverAvg: 3.33 }`,
      explanation: "`maxOverAvg` (the busiest shard's load divided by the average) is the number to watch: the system saturates when its hottest shard does. Hashing spreads *keys* evenly but cannot split a single hot *key*: the celebrity's 4,000 requests all land on shard 1, which now carries 3.33× the average load while the others are unchanged. Cache or salt such keys.",
    },
    {
      id: "mod-n-movement",
      title: "Why hash mod N makes resharding painful",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function moved(keyCount, oldN, newN) {
  let count = 0;
  for (let k = 0; k < keyCount; k++) {
    if (k % oldN !== k % newN) count++;
  }
  return count;
}

const keys = 100000;
for (const [from, to] of [[4, 5], [8, 9], [8, 16], [10, 11]]) {
  const m = moved(keys, from, to);
  console.log(from + " -> " + to + " shards: " + (m / keys * 100).toFixed(1) + "% of keys move");
}`,
      expectedOutput: `4 -> 5 shards: 80.0% of keys move
8 -> 9 shards: 88.9% of keys move
8 -> 16 shards: 50.0% of keys move
10 -> 11 shards: 90.9% of keys move`,
      explanation: "With `key mod N`, a key stays put only if `key mod oldN === key mod newN`, which is rare. Adding one shard to ten moves about 91% of all data: a massive migration and a cache stampede if the shards are caches. Doubling (8 → 16) moves exactly half, which is why some systems only ever double. Consistent hashing reduces movement to about 1/N.",
    },
    {
      id: "directory-sharding",
      title: "Real-world: multi-tenant directory sharding with logical shards",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// 64 logical shards mapped onto physical database servers.
const LOGICAL = 64;
const logicalToServer = new Array(LOGICAL).fill(null).map((_, i) => "db-" + (i % 4));

// Big tenants are pinned to dedicated servers in the directory.
const directory = new Map([["acme-corp", "db-dedicated-1"]]);

function serverFor(tenantId) {
  if (directory.has(tenantId)) return directory.get(tenantId);
  return logicalToServer[fnv1a(tenantId) % LOGICAL];
}

console.log("acme-corp ->", serverFor("acme-corp"));
console.log("tiny-shop ->", serverFor("tiny-shop"));

// Scaling out: move logical shard of tiny-shop to a new server db-4.
const slot = fnv1a("tiny-shop") % LOGICAL;
logicalToServer[slot] = "db-4";
console.log("tiny-shop ->", serverFor("tiny-shop"), "(slot " + slot + " moved)");`,
      expectedOutput: `acme-corp -> db-dedicated-1
tiny-shop -> db-2
tiny-shop -> db-4 (slot 14 moved)`,
      explanation: "Hashing tenants into many **logical** shards, then mapping logical shards to servers, combines even distribution with cheap rebalancing: moving one slot moves only the tenants in it. An explicit directory entry overrides the hash for tenants big enough to need their own hardware. Citus, Vitess and Redis Cluster all use variants of this idea.",
    },
  ],

  internals: `### How a sharded query is executed

A router (in the application library, a proxy such as Vitess's VTGate or PgBouncer-plus-logic, or a coordinator node like Citus) parses the query:

1. If the \`WHERE\` clause pins the shard key (\`tenant_id = 42\`), it computes the shard and forwards the query unchanged: **single-shard query**.
2. Otherwise it rewrites the query for every shard (pushing down filters, \`LIMIT\` and partial aggregates such as \`COUNT\` and \`SUM\`), runs them in parallel and merges: **scatter-gather**. \`ORDER BY ... LIMIT 10\` becomes "top 10 from each shard, then merge-sort and take 10".
3. Writes touching multiple shards need a distributed transaction protocol (two-phase commit) or are rejected, depending on the system.

### Partition pruning in PostgreSQL

For a partitioned table, the planner compares the query's predicates with each partition's bounds and removes partitions that cannot match, both at plan time and (since PostgreSQL 11) at execution time for parameters. Each surviving partition is a normal table with its own indexes and its own vacuum, which is why very large tables become easier to maintain.

### Moving data during resharding

Online resharding usually: (1) snapshots the source shard, (2) streams ongoing changes via logical replication or CDC, (3) verifies row counts and checksums, (4) briefly blocks writes for that key range, (5) flips the routing entry, (6) resumes writes on the new shard. The routing metadata itself lives in a highly available store (etcd, ZooKeeper, a config table) and is cached by every router.

> [!NOTE]
> Distributed SQL databases (CockroachDB, YugabyteDB, Spanner, TiDB) automate all of this: they split ranges automatically when they grow, move them between nodes, and use consensus per range.`,

  mistakes: [
    {
      title: "Sharding too early",
      explanation: "Sharding makes joins, transactions, unique constraints, migrations and backups harder forever. A single well-indexed PostgreSQL primary with replicas handles far more than most products need. Shard when measurements say writes or data size require it.",
    },
    {
      title: "Choosing a low-cardinality or monotonically increasing shard key",
      explanation: "Sharding by `country` gives a few huge shards; sharding by `created_at` ranges sends all new writes to one shard. Prefer high-cardinality keys that appear in most queries (`user_id`, `tenant_id`).",
      wrong: { language: "javascript", code: `const shard = rangeShardByMonth(order.createdAt); // all of today's writes hit one shard` },
      right: { language: "javascript", code: `const shard = hash(order.customerId) % LOGICAL_SHARDS; // spread writes, keep a customer's orders together` },
    },
    {
      title: "Using hash(key) % N with a changing N",
      explanation: "Adding or removing a server remaps most keys, causing huge migrations or cache miss storms. Use many fixed logical shards or consistent hashing.",
    },
    {
      title: "Using a non-stable hash function",
      explanation: "Language hash functions may be randomised per process (Python's `hash()` for strings, for example). Shard routing must use a stable, documented hash (FNV, MurmurHash, xxHash, CRC32) so every router agrees.",
    },
  ],

  bestPractices: [
    "Exhaust indexing, caching, replicas and functional partitioning before sharding rows.",
    "Choose a high-cardinality shard key that appears in the most frequent queries and co-locate related data under it.",
    "Pre-split into many logical shards (hundreds or thousands) mapped onto fewer physical servers.",
    "Measure skew as max-shard-load ÷ average and watch for hot keys; cache or salt them.",
    "Use globally unique ids (UUIDv7, Snowflake-style) instead of per-shard auto-increment.",
    "Use PostgreSQL declarative partitioning for time-based retention and pruning inside one server.",
  ],

  interview: [
    {
      question: "What is the difference between partitioning and sharding?",
      answer: "Partitioning is the general idea of splitting a dataset into pieces; it can happen inside one database server (PostgreSQL declarative partitioning) for manageability and pruning. Sharding is horizontal partitioning across multiple servers, so each server stores and serves a subset of rows, scaling writes and storage. Vertical/functional partitioning splits by tables or features rather than rows.",
      level: "beginner",
    },
    {
      question: "How would you choose a shard key for a multi-tenant SaaS application?",
      answer: "Usually `tenant_id`: almost every query is scoped to one tenant, so queries stay single-shard, and tenant data can be co-located for joins and transactions. Risks are very large tenants (hot shards), mitigated with directory overrides that give big tenants dedicated shards, and cross-tenant analytics, which go to a separate warehouse.",
      level: "intermediate",
    },
    {
      question: "How do you handle a hot key such as a celebrity's post receiving millions of likes?",
      answer: "Reads: cache aggressively, possibly replicating the hot entry to many cache nodes. Writes: split the counter into N sub-keys (`likes:post#0..#N`) spread across shards, increment a random one, and sum on read (or aggregate asynchronously). Also consider buffering increments in memory and flushing periodically.",
      level: "advanced",
    },
    {
      question: "You need to go from 8 to 12 database shards with no downtime. How?",
      answer: "Ideally the data is already in many logical shards, so you move logical shards to new servers: snapshot, stream changes (logical replication/CDC), verify, briefly pause writes for that slot, flip the routing map, resume. If the system uses hash mod 8, first migrate to a logical-shard or consistent-hashing scheme, because mod 12 would move most keys.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "shard-skew",
      title: "Measure shard skew",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `shardLoad(keys, shardCount)` that routes each key with the provided `fnv1a(key) % shardCount` and returns `{ counts, maxOverAvg }`, where `counts[i]` is the number of keys on shard *i* and `maxOverAvg` is the busiest shard's count divided by the average count, rounded to 2 decimals. The `fnv1a` function is provided in the starter: keep it.",
      requirements: ["Route with fnv1a(key) % shardCount", "Count per shard in an array of length shardCount", "maxOverAvg rounded to 2 decimals as a number"],
      input: "shardLoad([\"a\", \"a\", \"a\", \"b\"], 2)",
      expectedOutput: "{ counts: [...], maxOverAvg: 1.5 }",
      starter: `function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function shardLoad(keys, shardCount) {
  const counts = new Array(shardCount).fill(0);
  return { counts, maxOverAvg: 0 };
}
`,
      hints: [
        "Loop over keys: `counts[fnv1a(key) % shardCount]++`.",
        "Average = `keys.length / shardCount`; ratio = `Math.max(...counts) / avg`.",
        "Round with `Number(ratio.toFixed(2))` or `Math.round(ratio * 100) / 100`.",
      ],
      tests: [
        { description: "a single hot key dominates", call: "shardLoad([\"a\", \"a\", \"a\", \"b\"], 2).maxOverAvg", expected: 1.5 },
        { description: "all requests for one key -> ratio equals shard count", call: "shardLoad(new Array(100).fill(\"hot\"), 4).maxOverAvg", expected: 4 },
        { description: "counts sum to the number of keys", call: "shardLoad(Array.from({ length: 1000 }, (_, i) => \"k\" + i), 8).counts.reduce((a, b) => a + b, 0)", expected: 1000 },
        { description: "counts array has one entry per shard", call: "shardLoad([\"x\"], 5).counts.length", expected: 5, hidden: true },
      ],
      solution: `function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function shardLoad(keys, shardCount) {
  const counts = new Array(shardCount).fill(0);
  for (const key of keys) counts[fnv1a(key) % shardCount]++;
  const avg = keys.length / shardCount;
  const maxOverAvg = Math.round((Math.max(...counts) / avg) * 100) / 100;
  return { counts, maxOverAvg };
}`,
      explanation: "A max-over-average of 1.0 means perfect balance; a value equal to the shard count means one shard does all the work, so adding shards gains nothing. Capacity planning for sharded systems uses the hottest shard, not the average.",
    },
    {
      kind: "code",
      id: "mod-n-moved",
      title: "Count keys that move when N changes",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `movedFraction(keys, oldN, newN)` for integer keys routed with `key % N`. Return the fraction of keys whose shard changes, rounded to 3 decimals. Then write `doublingKeepsHalf(keys, n)` that returns `true` if, when going from `n` to `2n` shards, every key either stays on shard `s` or moves to shard `s + n` (the property that makes doubling a cheap split).",
      requirements: ["Compare key % oldN with key % newN", "Round the fraction to 3 decimals", "Check the split property for doubling"],
      input: "movedFraction([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19], 4, 5)",
      expectedOutput: "0.8",
      starter: `function movedFraction(keys, oldN, newN) {
  return 0;
}

function doublingKeepsHalf(keys, n) {
  return false;
}
`,
      hints: [
        "Count keys where `k % oldN !== k % newN`, divide by `keys.length`.",
        "For doubling: with `s = k % n`, check `k % (2 * n)` is `s` or `s + n` for every key (`keys.every`).",
      ],
      tests: [
        { description: "4 -> 5 moves 80%", call: "movedFraction(Array.from({ length: 20 }, (_, i) => i), 4, 5)", expected: 0.8 },
        { description: "8 -> 16 moves 50%", call: "movedFraction(Array.from({ length: 1600 }, (_, i) => i), 8, 16)", expected: 0.5 },
        { description: "same N moves nothing", call: "movedFraction([5, 17, 99], 7, 7)", expected: 0 },
        { description: "doubling splits each shard in two", call: "doublingKeepsHalf(Array.from({ length: 500 }, (_, i) => i * 7), 6)", expected: true },
        { description: "3 -> 4 moves 75% of 0..11", call: "movedFraction(Array.from({ length: 12 }, (_, i) => i), 3, 4)", expected: 0.75, hidden: true },
      ],
      solution: `function movedFraction(keys, oldN, newN) {
  let moved = 0;
  for (const k of keys) if (k % oldN !== k % newN) moved++;
  return Math.round((moved / keys.length) * 1000) / 1000;
}

function doublingKeepsHalf(keys, n) {
  return keys.every((k) => {
    const s = k % n;
    const t = k % (2 * n);
    return t === s || t === s + n;
  });
}`,
      explanation: "Changing N from 4 to 5 relocates 80% of keys, because a key stays only when its residues agree. Doubling is special: each old shard splits into exactly two new shards, so data only moves from shard s to shard s + n, which allows a split-in-place. Consistent hashing generalises cheap movement to any change in N.",
    },
    {
      kind: "self-check",
      id: "shard-key-design",
      title: "Design the sharding scheme for a chat service",
      difficulty: "hard",
      language: "text",
      prompt: "A chat service stores 50 billion messages (growing 2 billion/month). Main queries: (1) load the latest 50 messages of a conversation, (2) send a message to a conversation, (3) list a user's conversations ordered by last activity. Propose the shard key(s), partitioning scheme, how to handle very large group chats, and how you would add capacity.",
      requirements: ["Name the shard key for messages and justify it", "Explain how query 3 is served without scatter-gather", "Describe resharding"],
      hints: [
        "Which id appears in queries 1 and 2?",
        "Query 3 is keyed by user, not conversation: consider a second table sharded differently.",
        "Think about logical shards and time-ordered ids inside a conversation.",
      ],
      checklist: [
        "Messages are sharded by `conversation_id` so queries 1 and 2 hit one shard",
        "Within a shard, messages are ordered by a time-sortable id (Snowflake/UUIDv7) with an index on (conversation_id, message_id)",
        "A separate `user_conversations` table sharded by `user_id` serves query 3, updated on each new message (denormalisation)",
        "Large group chats are identified as hot keys and mitigated (caching recent messages, rate limiting, dedicated shard)",
        "Capacity grows by moving logical shards (or a consistent hash ring), not by hash mod N",
        "Mentions old-message retention or tiering (e.g. time-based partitions within each shard)",
      ],
      solution: `Shard key for messages: conversation_id (hash) into 4,096 logical shards mapped onto physical nodes. Loading and sending messages for a conversation touch one shard. Primary key (conversation_id, message_id) where message_id is time-sortable (Snowflake), so "latest 50" is an index range scan in reverse.

User inbox: table user_conversations(user_id, conversation_id, last_message_at) sharded by user_id. Sending a message updates the row for each member (asynchronously via a queue for large groups). Query 3 reads one shard.

Hot conversations (huge groups/channels): cache the latest page in Redis, limit send rate, and allow pinning a conversation to a dedicated shard via a directory override.

Capacity: move logical shards to new nodes with snapshot + CDC + routing flip. Inside each shard, partition messages by month so old months can be moved to cheaper storage.`,
      explanation: "Good shard keys come from access patterns: messages are always accessed by conversation, inboxes by user, so each gets its own table and key. Denormalising the inbox avoids scatter-gather at the cost of extra writes, a classic sharding trade-off.",
    },
  ],

  quiz: [
    {
      id: "q-range-hot",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An orders table is range-sharded by `order_id` (auto-increment). Shard 7 is at 95% CPU and shards 0–6 are nearly idle. Why?",
      options: ["Shard 7 has slower hardware", "All new ids fall in the last range, so all new writes hit one shard", "The hash function is broken", "Replication lag"],
      answer: 1,
      explanation: "Monotonically increasing keys plus range sharding concentrate all new writes on the shard owning the newest range.",
    },
    {
      id: "q-mod-move",
      format: "text",
      category: "output",
      difficulty: "medium",
      prompt: "Integer keys are routed with `key % N`. Roughly what percentage of keys move when N goes from 4 to 5? (number only)",
      accepted: ["80", "80%"],
      explanation: "A key stays only if key mod 4 equals key mod 5, which happens for 4 out of every 20 consecutive keys: 20% stay, 80% move.",
    },
    {
      id: "q-partition-pg",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "PostgreSQL declarative partitioning spreads a table's rows across multiple database servers.",
      answer: false,
      explanation: "Declarative partitioning splits a table into child tables inside one server. Spreading across servers is sharding, done by extensions (Citus), proxies or the application.",
    },
    {
      id: "q-shard-key",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which properties make a good shard key? (Select all that apply)",
      options: ["High cardinality", "Present in the most frequent queries", "Monotonically increasing", "Spreads writes evenly"],
      answers: [0, 1, 3],
      explanation: "Monotonically increasing keys create hot shards under range sharding. A good key has many distinct values, spreads load, and lets common queries target a single shard.",
    },
    {
      id: "q-scatter",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Users are sharded by `user_id`. What happens to `SELECT * FROM users WHERE email = 'a@b.com'`?",
      options: ["It hits exactly one shard", "It must be sent to every shard (scatter-gather) unless there is a global email index", "It fails", "It is routed by hashing the email"],
      answer: 1,
      explanation: "The query does not contain the shard key, so the router cannot know which shard holds the row. Systems add a global secondary index (an email → user_id lookup table, itself sharded by email).",
    },
  ],

  recap: [
    "Partitioning splits data; sharding puts the pieces on different servers to scale writes and storage.",
    "Functional partitioning splits by feature/table; horizontal partitioning splits rows by a key.",
    "Range sharding supports range scans but suffers hot spots with sequential keys; hash sharding spreads load but scatters range queries.",
    "Directory and logical-shard schemes make rebalancing cheap; hash mod N moves most keys when N changes.",
    "Pick a high-cardinality shard key present in frequent queries; co-locate related rows; watch max-over-average skew.",
    "Cross-shard queries need scatter-gather, denormalised read models or global indexes; cross-shard writes need 2PC or sagas.",
  ],

  flashcards: [
    { id: "fc-shard-vs-part", kind: "definition", front: "Partitioning vs sharding?", back: "Partitioning splits data into pieces (possibly on one server). Sharding = horizontal partitioning across multiple servers." },
    { id: "fc-hot-key", kind: "concept", front: "Why can't hashing fix a celebrity key?", back: "Hashing spreads *keys*; a single hot key always maps to one shard. Cache it or split it into sub-keys." },
    { id: "fc-modn", kind: "mistake", front: "What fraction of keys move from N = 10 to N = 11 with mod-N?", back: "About 91%. Use logical shards or consistent hashing instead." },
    { id: "fc-scatter", kind: "concept", front: "What is a scatter-gather query?", back: "A query without the shard key: sent to all shards in parallel and merged; latency = slowest shard." },
    { id: "fc-pg-part", kind: "syntax", front: "PostgreSQL syntax to range-partition a table?", back: "`CREATE TABLE t (...) PARTITION BY RANGE (created_at);` then `CREATE TABLE t_2026_12 PARTITION OF t FOR VALUES FROM (...) TO (...);`" },
  ],

  references: [
    { label: "PostgreSQL: Table Partitioning", url: "https://www.postgresql.org/docs/current/ddl-partitioning.html" },
    { label: "Vitess: Sharding concepts", url: "https://vitess.io/docs/reference/features/sharding/" },
    { label: "Redis Cluster specification (hash slots)", url: "https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: Consistent hashing                                               */
/* -------------------------------------------------------------------------- */

const consistentHashing: Lesson = {
  slug: "consistent-hashing",
  title: "Consistent Hashing: Rings, Virtual Nodes and Minimal Key Movement",
  level: "advanced",
  minutes: 45,
  summary: "Place nodes and keys on a hash ring so that adding or removing a node moves only about 1/N of keys, use virtual nodes for even load, and compare with rendezvous and jump hashing.",
  objectives: [
    "Explain how a consistent hash ring maps keys to nodes",
    "Measure key movement on node addition and removal and compare it with mod-N",
    "Use virtual nodes to reduce load imbalance and measure the improvement",
    "Compare ring hashing with rendezvous (HRW) and jump consistent hashing",
  ],
  keyConcepts: ["Hash ring", "Clockwise successor", "Virtual nodes (vnodes)", "Key movement", "Load imbalance", "Preference list / replication", "Rendezvous (HRW) hashing", "Jump consistent hash"],

  what: `**Consistent hashing** is a way to assign keys to a changing set of nodes so that when a node is added or removed, **only the keys near that node move**, about \`1/N\` of the total, instead of nearly all of them.

The classic form is a **hash ring**: the output space of a hash function (for example 0 to 2³² − 1) is treated as a circle. Each node is hashed to one or more positions on the circle. A key is hashed onto the same circle and belongs to the **first node found clockwise** from its position.

Because each node owns only the arc between its predecessor and itself, adding a node steals part of one neighbour's arc and removing a node hands its arc to the next node; every other key stays where it was.`,

  why: `Distributed caches and databases constantly change membership: nodes fail, autoscaling adds capacity, operators replace hardware. With \`hash(key) % N\`:

- Adding the 11th cache server remaps ~91% of keys, so the cache hit rate collapses and the database behind it is flooded (a **cache stampede**).
- Adding a database node would mean migrating most of the data.

Consistent hashing bounds the disruption to the keys that must move for balance anyway. It underpins Amazon Dynamo and DynamoDB's partitioning lineage, Apache Cassandra and ScyllaDB token rings, Riak, memcached client libraries (ketama), load balancers that need session affinity (Envoy's ring hash and Maglev policies), and CDNs choosing which edge server caches a URL.`,

  how: `1. **Hash nodes onto the ring.** For node \`A\`, compute \`hash("A#0")\`, \`hash("A#1")\`, … for *v* **virtual nodes** (vnodes), each a point on the ring owned by A.
2. **Sort** all points by position.
3. **Look up a key:** compute \`h = hash(key)\`, binary-search for the first point with position ≥ h; if none, wrap around to the first point. The owner of that point owns the key.
4. **Add a node:** insert its points. Each new point takes over the arc between its predecessor and itself; only those keys move, all *to* the new node.
5. **Remove a node:** delete its points. Its arcs merge into the next points clockwise; only its keys move.
6. **Replication:** walk clockwise from the key and take the first *R* **distinct physical** nodes as the key's replicas (Dynamo's *preference list*).

**Why virtual nodes?** With one point per node, arcs have very different lengths (a random split of the circle), so one node may own 3× the keys of another. With 100–256 points per node, each node owns many small arcs whose total is close to \`1/N\`. Vnodes also let a removed node's load spread over many successors instead of one, and let stronger machines take more vnodes (weighting).`,

  subtopics: [
    {
      title: "Key movement: consistent hashing vs mod-N",
      body: `When going from N to N + 1 nodes, the ideal is that only \`1/(N+1)\` of keys move (just enough to fill the new node).

| Change | mod-N moves | Ring with vnodes moves (≈) |
|---|---|---|
| 4 → 5 nodes | ~80% | ~20% |
| 10 → 11 nodes | ~91% | ~9% |
| 100 → 101 nodes | ~99% | ~1% |

All moved keys go to the new node; no key moves between two old nodes. On removal, only the removed node's keys move.`,
    },
    {
      title: "Virtual nodes and load balance",
      body: `With *v* random points per node, the share each node owns has a standard deviation of roughly \`1/√v\` relative to the mean. Some typical choices:

- Cassandra historically used \`num_tokens: 256\`; since Cassandra 4.0 the default is 16 tokens with a token-allocation algorithm that picks balanced positions.
- Memcached's ketama clients use ~100–160 points per server.

More vnodes give better balance but larger ring metadata and slower membership changes, and in replicated stores more vnodes per node increase the chance that losing several nodes makes some ranges unavailable.`,
    },
    {
      title: "Rendezvous (highest random weight) hashing",
      body: `**Rendezvous hashing (HRW)** needs no ring: for each key, score every node with \`hash(node + key)\` and pick the node with the **highest** score. If a node disappears, only keys for which it was the winner move, each to its second-highest node, so movement is minimal and load is spread evenly without vnodes.

Cost: O(N) hashes per lookup, fine for tens or hundreds of nodes. Picking the top *k* scores gives *k* replicas. It is used in some CDNs, Apache Ignite and many internal routing layers.`,
      code: {
        language: "javascript",
        code: `function rendezvous(key, nodes, hash) {
  let best = null, bestScore = -1;
  for (const node of nodes) {
    const score = hash(node + ":" + key);
    if (score > bestScore) { best = node; bestScore = score; }
  }
  return best;
}`,
      },
    },
    {
      title: "Jump consistent hash and bounded loads",
      body: `**Jump consistent hash** (Lamping & Veach, Google, 2014) maps a key to a bucket in \`[0, N)\` with a tiny loop, no memory and near-perfect balance, and moves only \`1/N\` of keys when N grows. Its limitation: buckets are numbered, so you can only add or remove the **last** bucket. It suits sharded storage with numbered shards, not caches where arbitrary nodes fail.

**Consistent hashing with bounded loads** (Google, 2017) caps each node at \`(1 + ε) × average\` load; a key whose node is full goes to the next node clockwise. It is used in load balancers (e.g. HAProxy's \`hash-balance-factor\`) to stop hot keys from overloading a single backend.`,
    },
  ],

  syntax: {
    body: "A minimal ring with virtual nodes and binary-search lookup:",
    code: {
      language: "javascript",
      code: `class HashRing {
  constructor(vnodes) { this.vnodes = vnodes; this.points = []; } // [{ pos, node }] sorted
  addNode(node) {
    for (let i = 0; i < this.vnodes; i++) this.points.push({ pos: hash(node + "#" + i), node });
    this.points.sort((a, b) => a.pos - b.pos);
  }
  removeNode(node) { this.points = this.points.filter((p) => p.node !== node); }
  getNode(key) {
    const h = hash(key);
    let lo = 0, hi = this.points.length;          // first point with pos >= h
    while (lo < hi) { const mid = (lo + hi) >> 1; if (this.points[mid].pos < h) lo = mid + 1; else hi = mid; }
    return this.points[lo % this.points.length].node; // wrap around
  }
}`,
    },
  },

  examples: [
    {
      id: "ring-basic",
      title: "A tiny ring: which node owns each key?",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Small ring of size 100 so positions are easy to read.
const nodes = [
  { name: "A", pos: 10 },
  { name: "B", pos: 45 },
  { name: "C", pos: 80 },
];

function owner(keyPos) {
  for (const n of nodes) if (n.pos >= keyPos) return n.name; // first clockwise
  return nodes[0].name; // wrap around past the top of the ring
}

for (const k of [5, 10, 30, 60, 95]) console.log("key at " + k + " -> " + owner(k));

// Add node D at 60: only keys in (45, 60] move, from C to D
nodes.splice(2, 0, { name: "D", pos: 60 });
console.log("after adding D at 60:");
for (const k of [5, 10, 30, 60, 95]) console.log("key at " + k + " -> " + owner(k));`,
      expectedOutput: `key at 5 -> A
key at 10 -> A
key at 30 -> B
key at 60 -> C
key at 95 -> A
after adding D at 60:
key at 5 -> A
key at 10 -> A
key at 30 -> B
key at 60 -> D
key at 95 -> A`,
      explanation: "Each node owns the arc that ends at its position. Key 95 wraps around past the top of the ring to A. Adding D at position 60 splits C's arc (45, 80]: keys in (45, 60] move to D, everything else is untouched.",
    },
    {
      id: "movement-vs-modn",
      title: "Measuring key movement: ring vs mod-N",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function hash(str) {
  let h = 0x811c9dc5;                       // FNV-1a
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); // murmur3 finaliser for better mixing
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

function buildRing(nodes, vnodes) {
  const points = [];
  for (const n of nodes) for (let i = 0; i < vnodes; i++) points.push({ pos: hash(n + "#" + i), node: n });
  return points.sort((a, b) => a.pos - b.pos);
}
function lookup(points, key) {
  const h = hash(key);
  let lo = 0, hi = points.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (points[mid].pos < h) lo = mid + 1; else hi = mid; }
  return points[lo % points.length].node;
}

const keys = Array.from({ length: 10000 }, (_, i) => "key-" + i);
const before = buildRing(["A", "B", "C", "D"], 100);
const after = buildRing(["A", "B", "C", "D", "E"], 100);

let ringMoved = 0, movedToE = 0, modMoved = 0;
for (const k of keys) {
  const a = lookup(before, k), b = lookup(after, k);
  if (a !== b) { ringMoved++; if (b === "E") movedToE++; }
  if (hash(k) % 4 !== hash(k) % 5) modMoved++;
}
console.log("ring:  " + (ringMoved / 100).toFixed(1) + "% moved, all to E: " + (ringMoved === movedToE));
console.log("mod-N: " + (modMoved / 100).toFixed(1) + "% moved");`,
      expectedOutput: `ring:  24.8% moved, all to E: true
mod-N: 79.5% moved`,
      explanation: "Adding a fifth node to a ring moves 24.8% of keys here, close to the ideal 20% (the exact figure depends on where E's 100 vnodes land), and every moved key goes to the new node E: no data shuffles between existing nodes. The mod-N scheme moves about 80%, almost all of it between nodes that did not change.",
    },
    {
      id: "vnode-balance",
      title: "Virtual nodes even out the load",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
function buildRing(nodes, vnodes) {
  const points = [];
  for (const n of nodes) for (let i = 0; i < vnodes; i++) points.push({ pos: hash(n + "#" + i), node: n });
  return points.sort((a, b) => a.pos - b.pos);
}
function lookup(points, key) {
  const h = hash(key);
  let lo = 0, hi = points.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (points[mid].pos < h) lo = mid + 1; else hi = mid; }
  return points[lo % points.length].node;
}

const nodes = ["A", "B", "C", "D"];
const keys = Array.from({ length: 20000 }, (_, i) => "user:" + i);

for (const v of [1, 10, 100, 500]) {
  const ring = buildRing(nodes, v);
  const counts = { A: 0, B: 0, C: 0, D: 0 };
  for (const k of keys) counts[lookup(ring, k)]++;
  const values = Object.values(counts);
  const mean = keys.length / nodes.length;
  const sd = Math.sqrt(values.reduce((s, x) => s + (x - mean) ** 2, 0) / values.length);
  console.log("vnodes=" + v + " max/avg=" + (Math.max(...values) / mean).toFixed(2) + " stddev=" + (sd / mean * 100).toFixed(1) + "%");
}`,
      expectedOutput: `vnodes=1 max/avg=2.19 stddev=74.1%
vnodes=10 max/avg=1.15 stddev=14.0%
vnodes=100 max/avg=1.11 stddev=7.9%
vnodes=500 max/avg=1.05 stddev=2.8%`,
      explanation: "With a single point per node, ring arcs are random lengths, so here one node owns 2.19× its fair share. As vnodes increase, each node's share is the sum of many small arcs and converges on 25%: the relative standard deviation shrinks roughly with 1/√v. Production rings use tens to hundreds of vnodes per node.",
    },
    {
      id: "replica-preference-list",
      title: "Real-world: Dynamo-style preference lists for replication",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Ring positions (0-99) for 4 physical nodes with 2 vnodes each.
const points = [
  { pos: 5, node: "A" }, { pos: 20, node: "B" }, { pos: 33, node: "A" },
  { pos: 47, node: "C" }, { pos: 58, node: "D" }, { pos: 71, node: "B" },
  { pos: 84, node: "C" }, { pos: 92, node: "D" },
];

// Walk clockwise from the key, collecting the first R DISTINCT physical nodes.
function preferenceList(keyPos, r) {
  let i = points.findIndex((p) => p.pos >= keyPos);
  if (i === -1) i = 0;
  const result = [];
  for (let step = 0; step < points.length && result.length < r; step++) {
    const node = points[(i + step) % points.length].node;
    if (!result.includes(node)) result.push(node);
  }
  return result;
}

console.log("key at 30:", preferenceList(30, 3));
console.log("key at 90:", preferenceList(90, 3));
console.log("key at 2: ", preferenceList(2, 3));`,
      expectedOutput: `key at 30: [ 'A', 'C', 'D' ]
key at 90: [ 'D', 'A', 'B' ]
key at 2:  [ 'A', 'B', 'C' ]`,
      explanation: "Replicated stores store each key on the next R distinct physical nodes clockwise. Skipping vnodes of a node already chosen matters: without it, key 30 could be stored twice on A and a single machine failure would lose two of three replicas. Cassandra adds rack- and zone-awareness on top, so replicas also land in different failure domains.",
    },
  ],

  visualization: {
    id: "sd-consistent-hashing",
    caption: "Add and remove nodes and change the number of virtual nodes. Watch which key arcs change colour: only the arcs adjacent to the changed node move, and more virtual nodes make each node's total share more even.",
  },

  internals: `### Data structures

A ring is a **sorted array** (or balanced tree) of \`(position, node)\` pairs. Lookup is a binary search: O(log(N × v)). Adding a node inserts *v* points (O(N·v) for an array, O(v log(N·v)) for a tree). Clients typically rebuild the array whenever membership changes, which is cheap for thousands of points.

### Hash function choice

The hash must be **stable** across processes and languages (every client must compute the same position) and well-mixed. Common choices: MD5 (ketama, for historical reasons), MurmurHash3 (Cassandra's \`Murmur3Partitioner\`), xxHash. Cryptographic strength is not needed; distribution is.

### Membership and token ownership in Cassandra

Each node owns tokens (ring positions). Membership and token ownership spread via **gossip**. A coordinator computes the key's token with Murmur3 and finds replicas by walking the ring, honouring the replication strategy (\`NetworkTopologyStrategy\` places replicas in different racks/data centers). When a node joins, it **streams** the ranges it now owns from the existing replicas before serving them.

### Movement math

With N nodes each owning ~1/N of the ring, adding one node makes it own ~1/(N+1) of keys; those are exactly the keys that move. Removing a node moves exactly that node's ~1/N share. Contrast with mod-N, where a key stays only if \`h mod N = h mod (N+1)\`, which happens for about 1/(N+1) of keys, so ~N/(N+1) move.

> [!TIP]
> If your system uses many fixed slots (Redis Cluster's 16,384 hash slots) you already get consistent-hashing-like behaviour: nodes own sets of slots, and rebalancing moves slots rather than rehashing keys.`,

  mistakes: [
    {
      title: "Using one point per node",
      explanation: "Without virtual nodes, arcs vary wildly in size and one server can own a multiple of its fair share. Use tens to hundreds of vnodes per node, or a balanced token-allocation algorithm.",
    },
    {
      title: "Forgetting the wrap-around",
      explanation: "Keys hashed after the last point belong to the **first** point on the ring. Forgetting this returns `undefined` for a slice of keys.",
      wrong: { language: "javascript", code: `const idx = points.findIndex((p) => p.pos >= h);\nreturn points[idx].node; // idx is -1 past the last point` },
      right: { language: "javascript", code: `const idx = points.findIndex((p) => p.pos >= h);\nreturn points[idx === -1 ? 0 : idx].node; // wrap around` },
    },
    {
      title: "Placing replicas on vnodes of the same machine",
      explanation: "Taking the next R *points* instead of the next R *distinct physical nodes* can put two replicas on one server (or one rack), defeating replication.",
    },
    {
      title: "Using a process-randomised or language-specific hash",
      explanation: "If clients disagree on positions, they disagree on owners. Use a stable hash (Murmur3, xxHash, FNV, MD5) and document it.",
    },
  ],

  bestPractices: [
    "Use consistent hashing (or many fixed slots) whenever node membership changes and data or cache contents must stay put.",
    "Use 100–256 virtual nodes per node, or a balanced token allocator, and weight vnodes by node capacity.",
    "Pick replicas as the next R distinct physical nodes, spread across racks or availability zones.",
    "Use a stable, well-mixed, non-randomised hash function shared by every client.",
    "Consider rendezvous hashing for small node sets and jump hash for numbered shards.",
    "Combine with bounded-load techniques or caching when individual hot keys can overload a node.",
  ],

  interview: [
    {
      question: "Explain consistent hashing and why it is better than hash mod N for a cache cluster.",
      answer: "Nodes and keys are hashed onto a circle; a key belongs to the first node clockwise. When a node joins, it takes only the keys between its predecessor and itself; when it leaves, only its keys move to its successor. So ~1/N of keys move instead of ~N/(N+1) with mod N, which avoids a cluster-wide cache miss storm every time a server is added or fails.",
      level: "intermediate",
    },
    {
      question: "What are virtual nodes and what problems do they solve?",
      answer: "Each physical node is placed at many points on the ring. This evens out the random arc lengths (load imbalance shrinks roughly with 1/√v), spreads a failed node's load across many successors instead of one, and allows heterogeneous capacity by giving bigger machines more vnodes. Costs: more metadata and, in replicated stores, more correlated-failure exposure.",
      level: "intermediate",
    },
    {
      question: "How does a Dynamo-style system decide where to store the three replicas of a key?",
      answer: "It hashes the key onto the ring and walks clockwise, collecting the first three distinct physical nodes (the preference list), optionally ensuring they are in different racks or zones. Writes go to all three with a write quorum; if one is down, a sloppy quorum may use the next node with a hint for handoff.",
      level: "advanced",
    },
    {
      question: "Compare ring hashing, rendezvous hashing and jump consistent hash.",
      answer: "Ring hashing: O(log n) lookup with vnodes, arbitrary nodes can join/leave, needs vnodes for balance. Rendezvous: O(n) per lookup, no ring or vnodes, excellent balance and minimal movement, natural top-k replicas; good for small n. Jump hash: O(log n) time, zero memory, near-perfect balance, but buckets are numbered so only the last can be removed; good for numbered shards, not for arbitrary failures.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "hash-ring",
      title: "Build a hash ring with virtual nodes",
      difficulty: "hard",
      language: "javascript",
      prompt: "Complete the `HashRing` class using the provided `hash` function.\n\n- `constructor(vnodes)`: number of points per physical node.\n- `addNode(name)`: add points at `hash(name + \"#\" + i)` for `i` in `0..vnodes-1`.\n- `removeNode(name)`: remove all of that node's points.\n- `getNode(key)`: the node owning the first point with position ≥ `hash(key)`, wrapping to the first point; `null` if the ring is empty.\n- `nodes()`: sorted array of distinct node names.",
      requirements: ["Keep points sorted by position", "Wrap around past the last point", "Return null on an empty ring", "Only the removed node's keys move on removal"],
      input: "const r = new HashRing(50); r.addNode(\"A\"); r.addNode(\"B\"); r.getNode(\"user:1\")",
      expectedOutput: "'A' or 'B' (deterministic for a given hash)",
      starter: `function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

class HashRing {
  constructor(vnodes) {
    this.vnodes = vnodes;
    this.points = []; // { pos, node } sorted by pos
  }
  addNode(name) {}
  removeNode(name) {}
  getNode(key) {
    return null;
  }
  nodes() {
    return [];
  }
}
`,
      hints: [
        "In `addNode`, push `{ pos: hash(name + \"#\" + i), node: name }` for each i, then sort by `pos`.",
        "In `getNode`, binary search for the first `pos >= hash(key)`; if the index equals `points.length`, use 0.",
        "`nodes()` can be `[...new Set(this.points.map(p => p.node))].sort()`.",
      ],
      tests: [
        { description: "empty ring returns null", call: "new HashRing(10).getNode(\"x\")", expected: null },
        { description: "single node owns everything", call: "(() => { const r = new HashRing(10); r.addNode(\"A\"); return [\"a\", \"b\", \"c\"].map(k => r.getNode(k)); })()", expected: ["A", "A", "A"] },
        { description: "nodes() lists distinct sorted names", call: "(() => { const r = new HashRing(5); r.addNode(\"C\"); r.addNode(\"A\"); r.addNode(\"B\"); r.removeNode(\"B\"); return r.nodes(); })()", expected: ["A", "C"] },
        { description: "removing a node moves only its keys", call: "(() => { const r = new HashRing(50); for (const n of [\"A\", \"B\", \"C\", \"D\"]) r.addNode(n); const keys = Array.from({ length: 2000 }, (_, i) => \"k\" + i); const before = keys.map(k => r.getNode(k)); r.removeNode(\"C\"); return keys.every((k, i) => before[i] === \"C\" || r.getNode(k) === before[i]); })()", expected: true },
        { description: "adding a node moves keys only to the new node", call: "(() => { const r = new HashRing(50); for (const n of [\"A\", \"B\", \"C\"]) r.addNode(n); const keys = Array.from({ length: 2000 }, (_, i) => \"k\" + i); const before = keys.map(k => r.getNode(k)); r.addNode(\"D\"); return keys.every((k, i) => r.getNode(k) === before[i] || r.getNode(k) === \"D\"); })()", expected: true },
        { description: "with 100 vnodes and 4 nodes, each node gets 15-35% of keys", call: "(() => { const r = new HashRing(100); for (const n of [\"A\", \"B\", \"C\", \"D\"]) r.addNode(n); const c = {}; for (let i = 0; i < 4000; i++) { const n = r.getNode(\"user:\" + i); c[n] = (c[n] || 0) + 1; } return Object.values(c).every(x => x > 600 && x < 1400) && Object.keys(c).length === 4; })()", expected: true, hidden: true },
      ],
      solution: `function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

class HashRing {
  constructor(vnodes) {
    this.vnodes = vnodes;
    this.points = [];
  }
  addNode(name) {
    for (let i = 0; i < this.vnodes; i++) {
      this.points.push({ pos: hash(name + "#" + i), node: name });
    }
    this.points.sort((a, b) => a.pos - b.pos);
  }
  removeNode(name) {
    this.points = this.points.filter((p) => p.node !== name);
  }
  getNode(key) {
    if (this.points.length === 0) return null;
    const h = hash(key);
    let lo = 0;
    let hi = this.points.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.points[mid].pos < h) lo = mid + 1;
      else hi = mid;
    }
    return this.points[lo === this.points.length ? 0 : lo].node;
  }
  nodes() {
    return [...new Set(this.points.map((p) => p.node))].sort();
  }
}`,
      explanation: "The tests check the defining properties rather than specific positions: removal only relocates the removed node's keys, addition only moves keys *to* the new node, and with enough vnodes each node's share is close to 1/N. Binary search keeps lookups O(log points), which matters when a client routes every request through the ring.",
    },
    {
      kind: "code",
      id: "rendezvous-hash",
      title: "Rendezvous (HRW) hashing with replicas",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `hrw(key, nodes, k)` that returns the `k` nodes with the highest scores `hash(node + \":\" + key)`, ordered from highest score to lowest. Use the provided `hash`. If `k` exceeds the number of nodes, return all nodes ranked.",
      requirements: ["Score every node with hash(node + ':' + key)", "Sort by score descending", "Return the top k names"],
      input: "hrw(\"photo:1\", [\"a\", \"b\", \"c\"], 1)",
      expectedOutput: "[ <the single best node> ]",
      starter: `function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

function hrw(key, nodes, k) {
  return nodes.slice(0, k);
}
`,
      hints: [
        "Map nodes to `{ node, score: hash(node + \":\" + key) }`.",
        "Sort by `b.score - a.score` and slice the first k.",
      ],
      tests: [
        { description: "returns k distinct nodes", call: "new Set(hrw(\"photo:1\", [\"a\", \"b\", \"c\", \"d\"], 3)).size", expected: 3 },
        { description: "ranking is independent of input order", call: "JSON.stringify(hrw(\"x\", [\"n1\", \"n2\", \"n3\", \"n4\"], 4)) === JSON.stringify(hrw(\"x\", [\"n4\", \"n3\", \"n2\", \"n1\"], 4))", expected: true },
        { description: "removing a non-winner never changes the winner", call: "(() => { const nodes = [\"a\", \"b\", \"c\", \"d\", \"e\"]; for (let i = 0; i < 500; i++) { const key = \"k\" + i; const w = hrw(key, nodes, 1)[0]; const loser = nodes.find(n => n !== w); if (hrw(key, nodes.filter(n => n !== loser), 1)[0] !== w) return false; } return true; })()", expected: true },
        { description: "removing the winner promotes the runner-up", call: "(() => { const nodes = [\"a\", \"b\", \"c\", \"d\"]; for (let i = 0; i < 300; i++) { const key = \"k\" + i; const [w, second] = hrw(key, nodes, 2); if (hrw(key, nodes.filter(n => n !== w), 1)[0] !== second) return false; } return true; })()", expected: true },
        { description: "k larger than node count", call: "hrw(\"z\", [\"a\", \"b\"], 5).length", expected: 2, hidden: true },
      ],
      solution: `function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

function hrw(key, nodes, k) {
  return nodes
    .map((node) => ({ node, score: hash(node + ":" + key) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((x) => x.node);
}`,
      explanation: "Each key ranks all nodes independently, so removing a node only affects keys that ranked it first, and those fall to their second choice: minimal movement without a ring or vnodes. Taking the top k gives a natural replica set. The O(n) cost per lookup is why HRW is preferred for small node counts.",
    },
  ],

  quiz: [
    {
      id: "q-ring-owner",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "A ring of size 100 has nodes at positions A=20, B=50, C=90. Which node owns a key hashed to 95?",
      options: ["A", "B", "C", "None"],
      answer: 0,
      explanation: "There is no node at or after 95, so the lookup wraps around to the first node, A at 20.",
    },
    {
      id: "q-movement",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A consistent-hash cache cluster grows from 9 to 10 nodes. About what fraction of keys change owner?",
      options: ["~10%", "~50%", "~90%", "100%"],
      answer: 0,
      explanation: "The new node takes over about 1/10 of the key space; those are the only keys that move. With mod N, about 90% would move.",
    },
    {
      id: "q-vnodes",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "What do virtual nodes provide? (Select all that apply)",
      options: ["More even key distribution", "Spreading a failed node's load over many nodes", "A way to weight more powerful machines", "Strong consistency"],
      answers: [0, 1, 2],
      explanation: "Vnodes improve balance, spread failover load and allow weighting. Consistency is a property of the replication protocol, not of key placement.",
    },
    {
      id: "q-wrap-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Some keys return `undefined` from this lookup. Why?",
      code: { language: "javascript", code: `function getNode(points, h) {\n  return points.find((p) => p.pos >= h).node;\n}` },
      options: ["`find` is too slow", "Keys hashed beyond the last point have no match; the lookup must wrap to the first point", "The points are not hashed", "`pos` should be compared with `>`"],
      answer: 1,
      explanation: "For a key hashed after the highest point, `find` returns undefined (and `.node` throws). The ring wraps: such keys belong to the first point.",
    },
    {
      id: "q-jump",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "Jump consistent hash is a good fit for a memcached cluster where any server may fail at any time.",
      answer: false,
      explanation: "Jump hash maps to numbered buckets and only supports adding or removing the last bucket. Arbitrary node failure would require renumbering. Ring or rendezvous hashing fits better.",
    },
  ],

  recap: [
    "Consistent hashing places nodes and keys on a ring; a key belongs to the first node clockwise (wrapping around).",
    "Adding or removing a node moves only ~1/N of keys, all to or from that node; mod-N moves ~N/(N+1).",
    "Virtual nodes even out load (imbalance ~1/√v), spread failover load and allow weighting.",
    "Replicas = next R distinct physical nodes clockwise, across failure domains.",
    "Rendezvous hashing: score every node, highest wins; O(n) lookups, no vnodes needed.",
    "Jump hash: memoryless and balanced but only for numbered buckets.",
  ],

  flashcards: [
    { id: "fc-ring", kind: "definition", front: "How does a hash ring assign a key?", back: "Hash the key onto the ring; the first node point at or after it (clockwise, wrapping) owns it." },
    { id: "fc-vnode", kind: "concept", front: "Why use virtual nodes?", back: "Even load distribution, spreading a failed node's keys across many nodes, and weighting by capacity." },
    { id: "fc-move", kind: "interview", front: "Keys moved when adding the (N+1)th node: ring vs mod-N?", back: "Ring: ~1/(N+1). mod-N: ~N/(N+1)." },
    { id: "fc-hrw", kind: "definition", front: "Rendezvous (HRW) hashing?", back: "For each key, compute hash(node, key) for every node and pick the highest; removing a node only moves keys it won." },
    { id: "fc-replica", kind: "mistake", front: "Replica placement bug on a vnode ring?", back: "Taking the next R points instead of the next R **distinct physical** nodes can put replicas on the same machine." },
  ],

  references: [
    { label: "Karger et al.: Consistent Hashing and Random Trees (1997)", url: "https://www.cs.princeton.edu/courses/archive/fall09/cos518/papers/chash.pdf" },
    { label: "Amazon Dynamo paper (2007)", url: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf" },
    { label: "Apache Cassandra: Dynamo architecture and tokens", url: "https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html" },
    { label: "A Fast, Minimal Memory, Consistent Hash Algorithm (Jump hash)", url: "https://arxiv.org/abs/1406.2294" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const dataAtScale: Module = {
  slug: "data-at-scale",
  title: "Scaling Data: Replication, Sharding and Consistent Hashing",
  level: "intermediate",
  introduction: `The database is usually the hardest part of a system to scale, because it holds state. This module climbs the scaling ladder from indexes to replicas to shards: how replication copies data and what lag and failover break, how quorums give overlap without a leader, how to split data by range, hash or directory, and how consistent hashing keeps data in place when nodes come and go.`,
  objectives: [
    "Choose the cheapest effective database scaling step for a given bottleneck",
    "Explain replication models, replication lag and quorum reads/writes",
    "Design a sharding scheme with a justified shard key and a resharding plan",
    "Implement consistent hashing with virtual nodes and measure key movement",
  ],
  lessons: [databaseScalingReplication, shardingPartitioning, consistentHashing],
  quiz: [
    {
      id: "m4-replicas-writes",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Adding read replicas increases a single-leader database's write capacity.",
      answer: false,
      explanation: "Every replica must apply every write, and only the leader accepts writes. Replicas scale reads and availability; sharding scales writes.",
    },
    {
      id: "m4-quorum",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A leaderless store has N = 3. The team wants reads to see the latest acknowledged write while tolerating one replica down for both reads and writes. Which setting?",
      options: ["R = 1, W = 1", "R = 2, W = 2", "R = 3, W = 1", "R = 1, W = 3"],
      answer: 1,
      explanation: "R + W = 4 > 3 gives overlap, and both R and W can be met with one replica down. R = 3 or W = 3 fails when any replica is down.",
    },
    {
      id: "m4-shardkey",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A B2B SaaS app scopes almost every query by `tenant_id`. One tenant is 30× larger than the rest. What is the best plan?",
      options: ["Shard by created_at", "Shard by tenant_id and pin the large tenant to a dedicated shard via a directory", "Shard by country", "Do not shard; use multi-leader replication"],
      answer: 1,
      explanation: "tenant_id keeps queries single-shard; a directory override handles the hot tenant.",
    },
    {
      id: "m4-ring",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why do distributed caches use consistent hashing instead of `hash(key) % N`?",
      options: ["It is faster to compute", "It moves only ~1/N of keys when membership changes", "It guarantees strong consistency", "It needs no hash function"],
      answer: 1,
      explanation: "Minimising key movement preserves cache hit rates when servers are added or fail.",
    },
    {
      id: "m4-lag",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which techniques give users read-your-writes with asynchronous read replicas? (Select all that apply)",
      options: ["Read the user's own data from the leader for a short window after they write", "Route reads only to followers whose replay position is past the user's last write LSN", "Increase the replica count", "Pin the user's session to the leader for reads of data they just modified"],
      answers: [0, 1, 3],
      explanation: "All three routing strategies ensure the read sees the write. More replicas do not reduce lag on any individual replica.",
    },
  ],
  assignment: {
    title: "Data layer plan for a growing marketplace",
    brief: "A marketplace's single PostgreSQL primary handles 4k writes/s and 40k reads/s at peak, holds 6 TB, and grows 3× per year. Produce a data-layer plan for the next two years and a small simulation that supports it.",
    requirements: [
      "Order the scaling steps you would take and the metric that triggers each",
      "Specify the replication setup (sync/semi-sync/async, number and placement of replicas) and how read-your-writes is handled",
      "Choose shard keys for listings, orders and users, with justification from access patterns",
      "Describe the resharding approach (logical shards or consistent hashing) and the online migration steps",
      "Write a JavaScript simulation that measures shard skew and key movement for your scheme",
    ],
    acceptanceCriteria: [
      "Each step is justified with a number (QPS, data size, lag) rather than intuition",
      "No common query in your plan requires scatter-gather, or the plan explains how it is served",
      "The simulation shows less than 1/N + 5% of keys moving when adding a node",
      "Failure modes (lost writes on failover, hot keys, split brain) are named with mitigations",
    ],
    stretchGoals: ["Add PostgreSQL declarative partitioning DDL for the orders table with monthly retention"],
  },
  summary: [
    "Climb the scaling ladder: fix queries, scale up, pool, cache, replicate, partition, then shard.",
    "Replication scales reads and availability; asynchronous lag and failover create stale reads and lost writes to design around.",
    "Quorums with R + W > N give overlap in leaderless stores; sloppy quorums trade that for availability.",
    "Shard keys come from access patterns; logical shards and consistent hashing make growth cheap.",
  ],
};

export default dataAtScale;
