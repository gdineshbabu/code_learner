import type { Lesson } from "@/types/content";

const replication: Lesson = {
  slug: "replication-and-high-availability",
  title: "Replication and High Availability: Streaming, Logical and Failover",
  level: "advanced",
  minutes: 45,
  summary: "Keep copies of a database on other servers with physical streaming replication or logical replication, scale reads, survive failures and understand replication lag.",
  objectives: [
    "Explain how physical streaming replication ships and replays WAL",
    "Choose between asynchronous and synchronous replication and the synchronous_commit levels",
    "Monitor replication lag and handle read-your-writes with read replicas",
    "Use logical replication (publications and subscriptions) for selective replication and upgrades",
    "Describe how failover works and what split brain and pg_rewind are",
  ],
  keyConcepts: ["Primary / standby", "Streaming replication", "WAL sender / receiver", "Hot standby", "Replication slot", "Synchronous replication", "Replication lag", "Logical replication", "Publication / subscription", "Failover", "Split brain", "pg_rewind"],

  what: `**Replication** keeps one or more **standby** servers continuously updated with the changes made on a **primary**. PostgreSQL has two built-in kinds:

- **Physical (streaming) replication** ships the primary's WAL byte for byte. The standby is an exact copy of the whole cluster (all databases), can serve **read-only** queries (*hot standby*) and can be **promoted** to primary if the primary fails.
- **Logical replication** decodes WAL into row changes (INSERT/UPDATE/DELETE) for selected tables and applies them on a subscriber that is an independent, writable database, possibly on a different major version.

High availability (HA) builds on physical replication plus a failover manager that detects a dead primary and promotes a standby.`,

  why: `A single database server is a single point of failure: a dead disk or a zone outage takes the application down, and restoring from backup takes hours. Replication brings recovery time down to seconds or minutes by keeping a warm copy ready.

Replicas also scale **reads**: reporting, search pages and analytics can be served by standbys so the primary keeps its capacity for writes. Logical replication solves different problems: zero-downtime major-version upgrades, feeding a subset of tables to another service or data warehouse, and change data capture (CDC) into Kafka with tools such as Debezium.`,

  how: `**Physical streaming:**

1. The standby starts from a base backup and connects to the primary using \`primary_conninfo\` (with a \`standby.signal\` file in its data directory).
2. On the primary, a **WAL sender** process streams WAL records as they are written; on the standby a **WAL receiver** writes them to disk and the **startup process** replays them into data pages, exactly as crash recovery would.
3. The standby reports back how far it has **written**, **flushed** and **replayed** (as LSNs). A **replication slot** makes the primary retain WAL until the slot's consumer has received it, so a disconnected standby can catch up later (at the cost of WAL accumulating on the primary).

**Synchronous replication:** with \`synchronous_standby_names\` set, COMMIT on the primary waits until the chosen standby(s) confirm, so an acknowledged commit survives losing the primary.

**Logical:** with \`wal_level = logical\`, a publication defines which tables' changes to send. The subscriber's apply worker receives the decoded changes and executes them as normal row operations on its own tables, matched by primary key (the *replica identity*).`,

  subtopics: [
    {
      title: "Setting up a streaming standby",
      body: `The standby is created from a base backup of the primary. \`pg_basebackup -R\` writes \`standby.signal\` and the \`primary_conninfo\` setting for you. Use a **physical replication slot** so the primary keeps the WAL the standby still needs, and monitor slots: an abandoned slot retains WAL forever and can fill the primary's disk (cap it with \`max_slot_wal_keep_size\`).

The standby accepts read-only queries while it replays (\`hot_standby = on\`, the default). \`SELECT pg_is_in_recovery()\` returns true on a standby.`,
      code: {
        language: "bash",
        code: `# On the primary (postgresql.conf / pg_hba.conf)
wal_level = replica
max_wal_senders = 10
max_slot_wal_keep_size = 50GB
# pg_hba.conf:  host replication replicator 10.0.0.0/16 scram-sha-256

psql -c "SELECT pg_create_physical_replication_slot('standby_1');"

# On the standby host: clone + configure in one step
pg_basebackup -h primary.internal -U replicator -D /var/lib/postgresql/17/main \\
  --wal-method=stream --slot=standby_1 --write-recovery-conf --progress
pg_ctl -D /var/lib/postgresql/17/main start`,
      },
    },
    {
      title: "Asynchronous vs synchronous replication",
      body: `By default replication is **asynchronous**: COMMIT returns as soon as the WAL is flushed locally; standbys follow milliseconds (or, under load, seconds) behind. If the primary dies, commits not yet received by a standby are lost on failover.

**Synchronous** replication trades latency for durability. \`synchronous_standby_names = 'ANY 1 (s1, s2)'\` makes each commit wait for at least one of two standbys. What the standby must have done before the primary acknowledges is controlled by \`synchronous_commit\`:

| Value | Commit waits until the standby has… | Survives |
|---|---|---|
| \`remote_write\` | written WAL to its OS (not fsynced) | primary loss, unless standby OS also crashes |
| \`on\` | flushed WAL to disk | loss of the primary |
| \`remote_apply\` | replayed it: visible to queries on the standby | loss of the primary, and gives read-your-writes on that standby |

With a single synchronous standby, its failure blocks all commits on the primary; that is why \`ANY 1 (s1, s2)\` with two candidates is common. \`synchronous_commit\` can be lowered per transaction for unimportant writes.`,
    },
    {
      title: "Replication lag and read replicas",
      body: `\`pg_stat_replication\` on the primary shows one row per connected standby with \`sent_lsn\`, \`write_lsn\`, \`flush_lsn\`, \`replay_lsn\` and the time-based \`write_lag\`, \`flush_lag\`, \`replay_lag\`. Lag in bytes is \`pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn)\`.

Reading from an asynchronous replica means **stale reads are possible**. A user who saves their profile and is redirected to a page served by a replica may see the old version. Strategies: route a user's reads to the primary for a few seconds after they write ("sticky primary"), track the LSN returned after the write and wait until the replica's \`pg_last_wal_replay_lsn()\` has passed it, or use \`remote_apply\` for those standbys.

Long queries on a standby can **conflict** with replay (for example VACUUM on the primary removed rows the query still needs). PostgreSQL then delays replay up to \`max_standby_streaming_delay\` (30 s by default) and cancels the query. \`hot_standby_feedback = on\` prevents those cancellations by telling the primary which rows standby queries still need, at the cost of more bloat on the primary.`,
      code: {
        language: "sql",
        code: `-- On the primary: one row per standby
SELECT application_name, state, sync_state,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn)) AS replay_lag_bytes,
       replay_lag
FROM pg_stat_replication;

-- Slots that retain WAL (inactive slots are a disk-space risk)
SELECT slot_name, slot_type, active,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS retained_wal
FROM pg_replication_slots;

-- On a standby
SELECT pg_is_in_recovery(), pg_last_wal_replay_lsn(), now() - pg_last_xact_replay_timestamp() AS lag;`,
      },
    },
    {
      title: "Logical replication: publications and subscriptions",
      body: `Logical replication copies selected tables between independent databases:

- Requires \`wal_level = logical\` on the publisher. The subscriber performs an initial table copy, then streams changes.
- Replicated tables need a **replica identity** (normally the primary key) so UPDATE and DELETE can find the row on the subscriber.
- Publications can filter rows (\`WHERE\`) and columns (PostgreSQL 15+).
- **Not replicated:** DDL (apply schema changes to the subscriber first), sequence values, and large objects. Conflicts (for example a duplicate key on the subscriber) stop the apply worker until resolved.

Typical uses: major-version upgrades with minimal downtime (replicate to a new-version cluster, then switch the application), consolidating data from several databases, and CDC. PostgreSQL 17 added logical slots that survive failover (\`failover = true\` with \`sync_replication_slots\` on the standby), \`pg_createsubscriber\` to convert a physical standby into a logical subscriber, and preservation of logical slots across \`pg_upgrade\`.`,
      code: {
        language: "sql",
        code: `-- On the publisher (wal_level = logical)
CREATE PUBLICATION shop_pub FOR TABLE orders, order_items
  WITH (publish = 'insert, update, delete');

-- On the subscriber (tables must already exist with compatible columns)
CREATE SUBSCRIPTION shop_sub
  CONNECTION 'host=old-primary dbname=shop user=replicator'
  PUBLICATION shop_pub
  WITH (copy_data = true, failover = true);   -- failover: PG 17+

SELECT subname, received_lsn, latest_end_lsn FROM pg_stat_subscription;`,
      },
    },
    {
      title: "Failover, split brain and pg_rewind",
      body: `PostgreSQL itself only provides the mechanism: \`pg_ctl promote\` or \`SELECT pg_promote()\` turns a standby into a primary on a new timeline. Deciding **when** to promote requires a cluster manager: **Patroni** (with etcd, Consul or Kubernetes as the consensus store), **pg_auto_failover**, **CloudNativePG** on Kubernetes, or a managed service's built-in HA.

The danger is **split brain**: the old primary was only unreachable, not dead, and both servers accept writes. Managers prevent it with leader leases in a consensus store and by **fencing** the old primary (stopping it, removing its virtual IP or blocking its port). Afterwards the old primary has diverged; \`pg_rewind\` rewinds its data directory to the point of divergence so it can rejoin as a standby of the new primary instead of being rebuilt from scratch (requires \`wal_log_hints = on\` or data checksums).

Applications connect through something that follows the current primary: a DNS name or virtual IP updated by the manager, a proxy (HAProxy, PgBouncer reconfigured by Patroni), or libpq's multi-host connection strings with \`target_session_attrs=read-write\`.`,
    },
  ],

  syntax: {
    body: "Core settings and functions:",
    code: {
      language: "sql",
      code: `-- primary
-- wal_level = replica | logical ; max_wal_senders ; max_slot_wal_keep_size
-- synchronous_standby_names = 'ANY 1 (s1, s2)' | 'FIRST 1 (s1, s2)'
-- synchronous_commit = off | local | remote_write | on | remote_apply
SELECT pg_create_physical_replication_slot('standby_1');
SELECT * FROM pg_stat_replication;
SELECT * FROM pg_replication_slots;

-- standby
-- primary_conninfo = 'host=... user=replicator' ; primary_slot_name = 'standby_1'
-- hot_standby_feedback ; max_standby_streaming_delay ; recovery_min_apply_delay
SELECT pg_is_in_recovery(), pg_last_wal_replay_lsn();
SELECT pg_promote();

-- logical
CREATE PUBLICATION pub FOR TABLE t1, t2 [WHERE (...)];
CREATE SUBSCRIPTION sub CONNECTION '...' PUBLICATION pub;`,
    },
  },

  examples: [
    {
      id: "lsn-diff",
      title: "Measuring lag in bytes with LSN arithmetic",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `-- Pretend the primary is at 0/3A000060 and a standby has replayed up to 0/39F81F28
SELECT pg_wal_lsn_diff('0/3A000060', '0/39F81F28')                 AS lag_bytes,
       pg_size_pretty(pg_wal_lsn_diff('0/3A000060', '0/39F81F28')) AS lag_pretty,
       pg_is_in_recovery()                                          AS am_i_a_standby,
       pg_current_wal_lsn()::text                                   AS this_server_lsn;`,
      explanation: "An LSN is a 64-bit byte position in the WAL, printed as two hex halves (`high/low`). `pg_wal_lsn_diff` subtracts them: here the standby is about 504 kB behind. On a real primary you would compute this against `replay_lsn` from `pg_stat_replication`. `pg_is_in_recovery()` is false because this engine is not a standby.",
    },
    {
      id: "lsn-parse-js",
      title: "Parsing LSNs in application monitoring code",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function lsnToBigInt(lsn) {
  const [hi, lo] = lsn.split("/");
  return (BigInt("0x" + hi) << 32n) + BigInt("0x" + lo);
}

const primary = "16/B374D848";
const replica = "16/B2E0A000";
const lag = lsnToBigInt(primary) - lsnToBigInt(replica);

console.log(lsnToBigInt("1/0"));
console.log(lag);
console.log((Number(lag) / 1024 / 1024).toFixed(2) + " MB behind");`,
      expectedOutput: `4294967296n
9713736n
9.26 MB behind`,
      explanation: "`1/0` is 2^32: the part before the slash is the high 32 bits. Monitoring agents that read `pg_stat_replication` as text use exactly this arithmetic to alert when a replica falls too far behind, for example to remove it from the read pool.",
    },
    {
      id: "read-your-writes",
      title: "Read-your-writes with LSN tracking",
      level: "advanced",
      language: "typescript",
      code: `import { Pool } from "pg";

const primary = new Pool({ connectionString: process.env.PRIMARY_URL });
const replica = new Pool({ connectionString: process.env.REPLICA_URL });

export async function updateProfile(userId: number, bio: string) {
  await primary.query("UPDATE users SET bio = $1 WHERE id = $2", [bio, userId]);
  const { rows } = await primary.query("SELECT pg_current_wal_insert_lsn()::text AS lsn");
  return rows[0].lsn as string;              // store in the session / a cookie
}

export async function readProfile(userId: number, minLsn?: string) {
  if (minLsn) {
    const { rows } = await replica.query(
      "SELECT pg_last_wal_replay_lsn() >= $1::pg_lsn AS caught_up", [minLsn]);
    if (!rows[0].caught_up) {
      // replica is behind this user's own write: read from the primary instead
      return (await primary.query("SELECT * FROM users WHERE id = $1", [userId])).rows[0];
    }
  }
  return (await replica.query("SELECT * FROM users WHERE id = $1", [userId])).rows[0];
}`,
      explanation: "After a write, the application remembers the primary's WAL position. Later reads go to the replica only if it has replayed past that position; otherwise they fall back to the primary. Users always see their own changes while most reads still go to replicas.",
    },
    {
      id: "upgrade-logical",
      title: "Real-world: major-version upgrade with logical replication",
      level: "real-world",
      language: "bash",
      code: `# 1. New PostgreSQL 17 cluster: copy the schema only
pg_dump --schema-only -h pg16 -d shop | psql -h pg17 -d shop

# 2. Publish everything on the old cluster (wal_level = logical), subscribe on the new one
psql -h pg16 -d shop -c "CREATE PUBLICATION upgrade_pub FOR ALL TABLES;"
psql -h pg17 -d shop -c "CREATE SUBSCRIPTION upgrade_sub
  CONNECTION 'host=pg16 dbname=shop user=replicator' PUBLICATION upgrade_pub;"

# 3. Wait until initial copy is done and lag is ~0, then in a short maintenance window:
#    stop writes -> wait for lag 0 -> sync sequences (not replicated!) -> switch app to pg17
psql -h pg16 -d shop -Atc "SELECT format('SELECT setval(%L, %s);', schemaname||'.'||sequencename, last_value)
                          FROM pg_sequences WHERE last_value IS NOT NULL" | psql -h pg17 -d shop`,
      explanation: "The old cluster keeps serving traffic while the new one catches up, so downtime shrinks to the final switchover. Sequences are the classic gotcha: logical replication copies rows but not sequence positions, so without the setval step the first INSERT on the new cluster fails with a duplicate key.",
    },
  ],

  internals: `### WAL is the replication stream

Physical replication reuses crash recovery. The standby's startup process is running recovery that never finishes: it keeps applying WAL records as the WAL receiver writes them. Because WAL describes physical page changes, standby and primary must run the same major version and architecture, and the standby is block-identical (including bloat and indexes).

### Feedback loop

The WAL receiver sends status messages with its write, flush and apply positions. The primary uses them for \`pg_stat_replication\`, to release waiting synchronous commits, and to advance the slot's \`restart_lsn\` (the oldest WAL still needed). With \`hot_standby_feedback\`, the standby also reports its oldest snapshot \`xmin\`, and the primary's VACUUM will not remove row versions newer than that.

### Logical decoding

With \`wal_level = logical\`, WAL records carry extra information (such as old key values). A logical replication slot runs the **output plugin** (\`pgoutput\` for built-in replication, \`wal2json\` or \`test_decoding\` for others) inside a WAL sender, reassembles changes per transaction and emits them in commit order. Large in-progress transactions can be streamed before commit (\`streaming = on\`/\`parallel\`) to avoid spilling to disk.`,

  mistakes: [
    {
      title: "Ignoring inactive replication slots",
      explanation: "A slot whose consumer is gone keeps every WAL segment from its `restart_lsn` onward. The primary's disk fills and the database stops. Monitor `pg_replication_slots` for `active = false` and set `max_slot_wal_keep_size` so a stale slot is invalidated instead of killing the primary.",
    },
    {
      title: "Assuming replicas are up to date",
      explanation: "Asynchronous replicas lag, sometimes by seconds under load. Reading back a just-written row from a replica returns old data or nothing.",
      wrong: { language: "typescript", code: `await primary.query("INSERT INTO orders ... RETURNING id");
const order = await replica.query("SELECT * FROM orders WHERE id = $1", [id]); // may be empty` },
      right: { language: "typescript", code: `const { rows } = await primary.query("INSERT INTO orders ... RETURNING *");
const order = rows[0]; // use RETURNING, or read from the primary right after writing` },
    },
    {
      title: "A single synchronous standby",
      explanation: "With `synchronous_standby_names = 's1'`, any outage or network blip on s1 makes every COMMIT on the primary hang. Use `ANY 1 (s1, s2)` with at least two candidates, or accept asynchronous replication.",
    },
    {
      title: "Forgetting that logical replication skips DDL and sequences",
      explanation: "Adding a column on the publisher only causes the subscriber's apply worker to fail when rows with the new column arrive. Apply schema changes to subscribers first (additive changes), and synchronise sequences before switching writes to a subscriber.",
    },
  ],

  bestPractices: [
    "Use a proven failover manager (Patroni, CloudNativePG, pg_auto_failover or a managed service) rather than scripts; test failover regularly.",
    "Use replication slots for standbys and cap them with `max_slot_wal_keep_size`; alert on inactive slots.",
    "Alert on replication lag in bytes and seconds; take badly lagging replicas out of the read pool.",
    "Route reads to replicas only where slightly stale data is acceptable; implement read-your-writes for user-facing flows.",
    "For synchronous replication, configure at least two candidate standbys with `ANY 1 (...)`.",
    "Remember replicas are not backups: keep PITR-capable backups as well.",
  ],

  interview: [
    {
      question: "What is the difference between physical and logical replication in PostgreSQL?",
      answer: "Physical replication streams WAL and replays it block by block: the standby is an identical, read-only copy of the entire cluster on the same major version, used for HA and read scaling. Logical replication decodes WAL into row-level changes for selected tables and applies them via SQL on an independent, writable database, which can be another major version; it does not replicate DDL or sequences. Physical is for failover; logical is for upgrades, partial replication, consolidation and CDC.",
      level: "intermediate",
    },
    {
      question: "How would you guarantee zero data loss on primary failure?",
      answer: "Use synchronous replication with `synchronous_commit = on` (or `remote_apply`) and `synchronous_standby_names = 'ANY 1 (s1, s2)'`, so every acknowledged commit is flushed on at least one standby. The failover manager must only promote a standby that was synchronous. The costs are higher commit latency (one network round-trip) and the need for at least two standbys so one outage does not block writes.",
      level: "advanced",
    },
    {
      question: "What is split brain and how is it prevented?",
      answer: "Two nodes both believe they are primary and accept writes, so data diverges and cannot be merged automatically. Prevention: a consensus-based leader election (Patroni with etcd/Consul/Kubernetes holds a leader lease that must be renewed), fencing the old primary (stop it, revoke its VIP, block connections), and clients that connect via a single routing layer. After a failover, the old primary is resynchronised with pg_rewind or rebuilt.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "replica-health",
      title: "Classify replicas by lag",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`replicaHealth(primaryLsn, standbys, maxLagBytes)\`.

- LSNs are strings like \`"16/B374D848"\`: hex high 32 bits, slash, hex low 32 bits.
- \`standbys\` is an array of \`{ name, replayLsn }\`.
- Return an array (same order) of \`{ name, lagBytes, healthy }\` where \`lagBytes\` is a **number** (primary minus replay position) and \`healthy\` is \`lagBytes <= maxLagBytes\`.`,
      requirements: ["Parse both halves as hexadecimal", "Handle LSNs whose high part differs", "lagBytes must be a Number, not a BigInt"],
      starter: `function lsnToNumber(lsn) {
  // "hi/lo" in hex
}

function replicaHealth(primaryLsn, standbys, maxLagBytes) {
  return [];
}
`,
      hints: [
        "`const [hi, lo] = lsn.split(\"/\")`, then `parseInt(hi, 16)` and `parseInt(lo, 16)`.",
        "The value is `hi * 2 ** 32 + lo`; this stays within Number's safe integer range for realistic LSNs.",
        "Map over standbys: `const lagBytes = p - lsnToNumber(s.replayLsn)`.",
      ],
      tests: [
        {
          description: "small lag within the threshold",
          call: `replicaHealth("0/3A000060", [{ name: "r1", replayLsn: "0/39F81F28" }], 1048576)`,
          expected: [{ name: "r1", lagBytes: 516408, healthy: true }],
        },
        {
          description: "crosses the high/low boundary",
          call: `replicaHealth("1/100", [{ name: "r1", replayLsn: "0/FFFFFF00" }, { name: "r2", replayLsn: "1/100" }], 256)`,
          expected: [
            { name: "r1", lagBytes: 512, healthy: false },
            { name: "r2", lagBytes: 0, healthy: true },
          ],
        },
        {
          description: "large lag marks replica unhealthy",
          call: `replicaHealth("16/B374D848", [{ name: "eu", replayLsn: "16/B2E0A000" }], 8388608)`,
          expected: [{ name: "eu", lagBytes: 9713736, healthy: false }],
          hidden: true,
        },
      ],
      solution: `function lsnToNumber(lsn) {
  const [hi, lo] = lsn.split("/");
  return parseInt(hi, 16) * 2 ** 32 + parseInt(lo, 16);
}

function replicaHealth(primaryLsn, standbys, maxLagBytes) {
  const p = lsnToNumber(primaryLsn);
  return standbys.map((s) => {
    const lagBytes = p - lsnToNumber(s.replayLsn);
    return { name: s.name, lagBytes, healthy: lagBytes <= maxLagBytes };
  });
}`,
      explanation: "An LSN is a 64-bit WAL byte offset printed as two 32-bit hex halves, so the high part must be scaled by 2^32 before adding the low part. Real WAL positions stay far below 2^53, so Number arithmetic is safe; this is the same computation as `pg_wal_lsn_diff`. A load balancer or connection router can use the `healthy` flag to remove lagging replicas from the read pool.",
    },
    {
      kind: "self-check",
      id: "ha-design",
      title: "Design an HA topology",
      difficulty: "hard",
      language: "yaml",
      prompt: "Design PostgreSQL 17 high availability for an order system across three availability zones: requirements are no loss of acknowledged orders when one zone fails, automatic failover under 1 minute, reporting queries offloaded from the primary, and a path to upgrade to the next major version with minimal downtime. Describe the nodes, replication settings, failover manager, how the app finds the primary, and the upgrade path.",
      requirements: ["Zero acknowledged-commit loss on single-zone failure", "Automatic failover without split brain", "Read scaling", "Upgrade path"],
      hints: [
        "Three nodes, one per zone, with synchronous replication to ANY 1 of the other two.",
        "Patroni + etcd (or CloudNativePG) for leader election; route via HAProxy/VIP or `target_session_attrs=read-write`; logical replication for the upgrade.",
      ],
      checklist: [
        "One primary and two standbys in different zones, created with base backups and replication slots",
        "synchronous_standby_names = 'ANY 1 (...)' with synchronous_commit = on (or remote_apply)",
        "A consensus-based failover manager with fencing; promotes only a synchronous standby",
        "Applications connect via a routing layer that follows the leader; read-only traffic sent to standbys with lag checks",
        "hot_standby_feedback / max_standby_streaming_delay considered for reporting queries",
        "Upgrade via logical replication to a new cluster (sequences synced) or pg_upgrade with a planned failover",
      ],
      solution: `# Topology: pg-a (zone a), pg-b (zone b), pg-c (zone c), managed by Patroni with a 3-node etcd
# Patroni bootstrap configuration (excerpt)
bootstrap:
  dcs:
    ttl: 30                       # leader lease; failover in ~30-45 s
    loop_wait: 10
    synchronous_mode: true        # Patroni maintains synchronous_standby_names
    synchronous_node_count: 1
    postgresql:
      use_slots: true
      parameters:
        wal_level: logical        # allows logical replication for upgrades/CDC
        synchronous_commit: "on"
        max_slot_wal_keep_size: 50GB
        hot_standby_feedback: "on"   # reporting queries on standbys are not cancelled
        wal_log_hints: "on"           # enables pg_rewind of a former primary

# Routing
#   HAProxy checks Patroni REST API:  /primary -> port 5000 (read-write)
#                                     /replica?lag=16MB -> port 5001 (read-only)
#   App writes to :5000, reporting service to :5001

# Failure of zone a (primary): etcd lease expires, Patroni promotes the synchronous
# standby (no acknowledged commit lost), old primary is fenced and later rejoined via pg_rewind.

# Upgrade to next major: build a new 3-node cluster, schema-only dump, publication FOR ALL TABLES
# + subscription, wait for lag 0, stop writes briefly, setval() sequences, repoint HAProxy.`,
      explanation: "Three zones with synchronous replication to any one standby means an acknowledged commit exists in at least two zones. The consensus store prevents split brain; slots plus wal_log_hints make standbys and old primaries easy to reattach. HAProxy health checks against Patroni give the app a stable endpoint, and logical replication enables near-zero-downtime major upgrades.",
    },
  ],

  quiz: [
    {
      id: "q-rep-dml",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A developer runs `DELETE FROM orders` on the primary by mistake. What happens on an asynchronous streaming standby?",
      options: ["Nothing, standbys ignore DELETE", "The delete is replayed within moments", "The standby keeps the rows until the next base backup", "The standby rejects it because it is read-only"],
      answer: 1,
      explanation: "Physical replication applies every WAL change. Read-only applies to client queries on the standby, not to replay.",
    },
    {
      id: "q-rep-remote-apply",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which `synchronous_commit` value guarantees that a committed row is immediately visible to queries on the synchronous standby?",
      options: ["local", "remote_write", "on", "remote_apply"],
      answer: 3,
      explanation: "`remote_apply` waits until the standby has replayed the commit. `on` only waits for the WAL to be flushed on the standby.",
    },
    {
      id: "q-rep-logical-not",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are NOT replicated by built-in logical replication (PostgreSQL 17)?",
      options: ["INSERT, UPDATE and DELETE on published tables", "DDL such as ALTER TABLE ADD COLUMN", "Sequence current values", "TRUNCATE on published tables"],
      answers: [1, 2],
      explanation: "Row changes and TRUNCATE (since PostgreSQL 11) are replicated; schema changes and sequence positions must be handled separately.",
    },
    {
      id: "q-rep-slot",
      format: "boolean",
      category: "scenario",
      difficulty: "medium",
      prompt: "A replication slot whose standby was decommissioned can cause the primary to run out of disk space.",
      answer: true,
      explanation: "The slot pins WAL from its restart_lsn onward. Drop unused slots and set max_slot_wal_keep_size.",
    },
    {
      id: "q-rep-rewind",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which PostgreSQL tool resynchronises a former primary that diverged after a failover so it can rejoin as a standby?",
      accepted: ["pg_rewind"],
      explanation: "pg_rewind copies only the blocks that changed since the timelines diverged, which is much faster than a new base backup.",
    },
  ],

  recap: [
    "Physical streaming replication ships WAL to read-only standbys that are exact copies of the cluster.",
    "Asynchronous replication can lose the last commits on failover; synchronous replication waits for a standby, ideally `ANY 1` of two.",
    "Monitor lag (pg_stat_replication) and slots (pg_replication_slots); stale replicas need read-your-writes handling.",
    "Logical replication copies selected tables' row changes, enabling upgrades and CDC, but not DDL or sequences.",
    "Failover needs a consensus-based manager and fencing to avoid split brain; pg_rewind reattaches old primaries.",
  ],

  flashcards: [
    { id: "fc-rep-hot", kind: "definition", front: "Hot standby", back: "A physical replica that accepts read-only queries while continuously replaying WAL from the primary." },
    { id: "fc-rep-slot", kind: "concept", front: "Replication slot", back: "A primary-side record of how far a consumer has received WAL; WAL is retained until then. Prevents standbys falling off, risks disk growth if abandoned." },
    { id: "fc-rep-lag", kind: "syntax", front: "Replay lag in bytes on the primary", back: "`SELECT application_name, pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) FROM pg_stat_replication;`" },
    { id: "fc-rep-pubsub", kind: "syntax", front: "Logical replication setup", back: "Publisher: `CREATE PUBLICATION p FOR TABLE t;` Subscriber: `CREATE SUBSCRIPTION s CONNECTION '...' PUBLICATION p;`" },
    { id: "fc-rep-split", kind: "interview", front: "What prevents split brain?", back: "Leader election via a consensus store (leases) plus fencing of the old primary, with clients routed through a leader-aware layer." },
  ],

  references: [
    { label: "PostgreSQL: High Availability, Load Balancing, and Replication", url: "https://www.postgresql.org/docs/current/high-availability.html" },
    { label: "PostgreSQL: Logical Replication", url: "https://www.postgresql.org/docs/current/logical-replication.html" },
    { label: "PostgreSQL: pg_stat_replication", url: "https://www.postgresql.org/docs/current/monitoring-stats.html#MONITORING-PG-STAT-REPLICATION-VIEW" },
    { label: "Patroni documentation", url: "https://patroni.readthedocs.io/" },
  ],
};

export default replication;
