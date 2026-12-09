import type { Module } from "@/types/content";
import persistenceRdbAndAof from "../lessons/redis-persistence-and-scaling/persistence-rdb-and-aof";
import replicationAndSentinel from "../lessons/redis-persistence-and-scaling/replication-and-sentinel";
import clusterAndSharding from "../lessons/redis-persistence-and-scaling/cluster-and-sharding";

const persistenceAndScaling: Module = {
  slug: "redis-persistence-and-scaling",
  title: "Persistence, Replication and Scaling: RDB, AOF, Sentinel and Cluster",
  level: "advanced",
  introduction: `An in-memory store is only useful in production if it survives restarts, machine failures and growth. This module covers the three layers that make that possible: **persistence** (RDB snapshots, the append-only file and hybrid mode, with their durability windows and fork costs), **replication and high availability** (asynchronous replicas, partial vs full resync, WAIT/WAITAOF, and Sentinel failover), and **horizontal scaling** with Redis Cluster (hash slots, hash tags, redirections, resharding and built-in failover). Throughout, the recurring theme is the same: Redis trades strict durability and consistency for speed, so you must know exactly which writes can be lost and design around it.`,
  objectives: [
    "Choose and configure RDB, AOF or hybrid persistence for caches, session stores and primary data",
    "Explain how replication stays in sync and when acknowledged writes can be lost on failover",
    "Deploy Sentinel correctly (quorum, majority, client discovery) and bound split-brain writes",
    "Model keys for Redis Cluster with hash tags and handle MOVED/ASK redirections and resharding",
    "Pick between a single instance, Sentinel and Cluster based on dataset size, write rate and availability needs",
  ],
  lessons: [persistenceRdbAndAof, replicationAndSentinel, clusterAndSharding],
  quiz: [
    {
      id: "m5-everysec",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A session store uses `appendonly yes` with `appendfsync everysec`. The VM loses power. Roughly how much acknowledged data can be lost?",
      options: ["Nothing", "About one second of writes", "Everything since the last RDB snapshot", "The whole dataset"],
      answer: 1,
      optionNotes: ["Only `appendfsync always` gets close to zero loss on power failure.", null, "With AOF enabled, Redis loads the AOF, not just the last snapshot.", "The AOF on disk is intact up to the last fsync."],
      explanation: "With `everysec`, writes are fsynced about once per second, so a power loss or kernel crash can lose roughly the last second. A Redis process crash alone loses nothing, because the data is already in the OS page cache.",
    },
    {
      id: "m5-async-repl",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With one primary, two replicas and three Sentinels, a write acknowledged to the client can never be lost on failover.",
      answer: false,
      explanation: "Replication is asynchronous. If the primary fails after acknowledging a write but before sending it to any replica, the promoted replica does not have it. WAIT/WAITAOF and min-replicas-to-write reduce the window but do not close it.",
    },
    {
      id: "m5-sentinel-count",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A team runs two Sentinels with quorum 1. When one Sentinel's host dies together with the primary, no failover happens. Why?",
      options: [
        "Quorum 1 is too low to detect failures",
        "Failover needs a majority of all Sentinels (2 of 2) to elect a leader, and only one is left",
        "Sentinel never fails over when a Sentinel host is down",
        "Replicas must be promoted manually with Sentinel",
      ],
      answer: 1,
      explanation: "Quorum only governs detection (ODOWN). Authorising the failover requires a majority of all configured Sentinels. With two, losing one leaves no majority, so run at least three in separate failure domains.",
    },
    {
      id: "m5-hash-tag",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "In Redis Cluster, a Lua script must atomically update `stock:sku9` and `reserved:sku9`. What do you change?",
      options: [
        "Nothing: Lua scripts can touch any keys in a cluster",
        "Rename the keys to `{sku9}:stock` and `{sku9}:reserved` and pass both in KEYS",
        "Run the script on every primary",
        "Switch the script to MULTI/EXEC",
      ],
      answer: 1,
      explanation: "Multi-key scripts, transactions and commands require all keys in one hash slot. A shared hash tag guarantees it; MULTI has the same restriction.",
    },
    {
      id: "m5-cluster-redirect",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which redirection error tells a cluster client that a slot is now permanently owned by another node, so it should update its slot map?",
      accepted: ["MOVED", "-MOVED"],
      explanation: "`MOVED <slot> <host:port>` is permanent; `ASK` is a one-off redirect during slot migration.",
    },
    {
      id: "m5-fork",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which operations fork the Redis process and can therefore cause copy-on-write memory growth and fork latency? (Select all that apply)",
      options: ["BGSAVE", "BGREWRITEAOF", "A full resync to a replica", "A partial resync (+CONTINUE)", "WAIT"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Partial resync streams bytes from the backlog; no snapshot is needed.", "WAIT only blocks the client until replica ACKs arrive."],
      explanation: "Snapshots, AOF rewrites and full resyncs (disk-based or diskless) all fork a child that serialises the dataset. Leave memory headroom and consider doing persistence on replicas for large datasets.",
    },
  ],
  assignment: {
    title: "Durable, highly available Redis for a checkout service",
    brief: "A checkout service stores carts, idempotency keys and a BullMQ order queue in Redis. Design and demonstrate a deployment that survives a process crash, a VM loss and growth to five times today's dataset, and document exactly which writes can still be lost.",
    requirements: [
      "Persistence configuration (AOF policy, hybrid preamble, RDB schedule) with a written justification for each data type, plus a tested backup and restore procedure",
      "A primary with two replicas and three Sentinels in separate failure domains (containers or VMs), with min-replicas-to-write and a sized replication backlog",
      "A Node.js client that connects through Sentinel, handles READONLY/reconnects, and uses WAIT for order-creation writes, recording a metric when it returns 0",
      "A Redis Cluster version of the same data model with hash-tagged keys (`{cart:<id>}`, `{order:<id>}`) and a demonstration of resharding one slot range while traffic runs",
    ],
    acceptanceCriteria: [
      "Killing the Redis process and restarting it loses no acknowledged cart writes",
      "Stopping the primary's VM triggers a Sentinel failover within the configured timeout and the client resumes without a restart",
      "Cluster commands that touch several keys of one cart or order never fail with CROSSSLOT, and `redis-cli --cluster check` reports all 16384 slots covered after resharding",
      "The write-up states the loss window for each failure (process crash, power loss, failover, partition) and the settings that bound it",
    ],
    stretchGoals: [
      "Measure copy-on-write growth and `latest_fork_usec` during BGSAVE under write load, then move persistence to a replica and compare",
      "Run the same failover test against Valkey and note any behavioural or configuration differences",
    ],
  },
  summary: [
    "RDB snapshots are compact and fast to load but lose writes since the last snapshot; AOF with everysec bounds loss to about a second; hybrid gives both.",
    "Forks (BGSAVE, AOF rewrite, full resync) cost latency and copy-on-write memory: plan headroom and disable THP.",
    "Replication is asynchronous; partial resync relies on the backlog; Sentinel needs three or more nodes and a majority to fail over.",
    "Redis Cluster shards 16384 slots across primaries; hash tags keep related keys together, and clients follow MOVED/ASK.",
    "Every HA option can still lose acknowledged writes; keep truly critical data in a synchronously replicated database.",
  ],
};

export default persistenceAndScaling;
