import type { Module } from "@/types/content";
import connectionPooling from "../lessons/operations/connection-pooling";
import partitioning from "../lessons/operations/partitioning";
import replication from "../lessons/operations/replication";
import backupAndRecovery from "../lessons/operations/backup-and-recovery";

const operations: Module = {
  slug: "operations",
  title: "Operating PostgreSQL: Pooling, Partitioning, Replication and Backups",
  level: "advanced",
  introduction: `A correct schema and fast queries are not enough once real traffic and real data arrive. This module covers what keeps PostgreSQL healthy in production: connection pooling so hundreds of app processes share a few dozen server connections, partitioning so very large tables stay manageable, replication for read scaling and high availability, and backups with point-in-time recovery so a bad deploy or a lost server is an incident, not a disaster.`,
  objectives: [
    "Size application pools and configure PgBouncer for elastic workloads without breaking session features",
    "Partition large tables and manage partitions over their lifetime",
    "Explain physical and logical replication, replication lag and failover",
    "Design a backup strategy that meets a stated RPO and RTO and prove it with restore drills",
  ],
  lessons: [connectionPooling, partitioning, replication, backupAndRecovery],
  quiz: [
    {
      id: "m12-pool-sizing",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An API autoscales from 10 to 60 replicas, each with an app pool of 20, against a database with `max_connections = 300`. What is the most robust fix for connection errors at peak?",
      options: [
        "Raise max_connections to 1500",
        "Put PgBouncer in transaction mode between the API and PostgreSQL with a fixed server pool",
        "Lower each app pool to 1 connection",
        "Restart the database at peak times",
      ],
      answer: 1,
      explanation: "A pooler decouples client connections (which scale with replicas) from server connections (which should scale with CPU cores). Raising max_connections only moves the failure to CPU and memory.",
      optionNotes: ["1,500 backends on a typical server cause contention and memory pressure; throughput falls.", null, "This would serialise each replica's requests and waste the app's concurrency.", "Does not address the cause."],
    },
    {
      id: "m12-partition-retention",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Dropping a monthly partition removes its rows without creating dead tuples in the remaining partitions.",
      answer: true,
      explanation: "A partition is its own table, so DROP (or DETACH then DROP) is a catalog operation that frees the files immediately; the other partitions are untouched.",
    },
    {
      id: "m12-replication-lag",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A user saves their profile and the next page, read from an asynchronous replica, still shows the old value. What is this?",
      options: ["A deadlock", "Replication lag breaking read-your-writes consistency", "A failed backup", "Partition pruning"],
      answer: 1,
      explanation: "Asynchronous replicas apply WAL slightly behind the primary. Route a user's reads to the primary for a short time after their writes, or wait for the replica to reach the write's LSN.",
    },
    {
      id: "m12-pitr",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which pieces are required to restore a database to 14:32 yesterday, just before an accidental DELETE? (Select all that apply)",
      options: [
        "A base backup taken before 14:32",
        "Continuous WAL archive from that base backup up to 14:32",
        "A recovery_target_time setting",
        "A pg_dump taken at midnight",
      ],
      answers: [0, 1, 2],
      explanation: "Point-in-time recovery replays archived WAL on top of a physical base backup and stops at the recovery target. A logical dump can only restore to the moment it was taken.",
    },
    {
      id: "m12-transaction-mode",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Behind PgBouncer in transaction mode, a job runs `SELECT pg_advisory_lock(7)` and later `SELECT pg_advisory_unlock(7)` in separate transactions. What can go wrong?",
      options: [
        "Nothing, advisory locks are global",
        "The unlock may run on a different server connection, so the lock stays held by a connection that another client now uses",
        "PgBouncer rejects advisory locks",
        "The lock is converted to a row lock",
      ],
      answer: 1,
      explanation: "Session-level advisory locks belong to the server connection. Use `pg_advisory_xact_lock` inside one transaction, or a session-mode pool for this job.",
    },
  ],
  assignment: {
    title: "Production readiness plan for the shop database",
    brief: `The shop database from earlier modules is going live: 30 API replicas behind an autoscaler, an \`events\` table growing by 50 million rows per month with 13 months of retention, a reporting dashboard, and a business requirement of **RPO 5 minutes / RTO 1 hour**. Write an operations plan with configuration and SQL for each part, and prove the partitioning part in the SQL playground.`,
    requirements: [
      "Connection budget: show the arithmetic, choose app pool sizes, and configure PgBouncer (modes, pool sizes, timeouts) including a session-mode path for migrations",
      "Partitioning: DDL for a monthly range-partitioned events table with a primary key that includes the partition key, plus the monthly job that creates future partitions and detaches expired ones",
      "Replication: one synchronous or asynchronous standby (justify which), a read replica for the dashboard, and how the app avoids stale reads after writes",
      "Backups: base backup schedule, WAL archiving settings, off-site retention, and a step-by-step PITR restore runbook",
      "Monitoring: the queries or metrics you alert on (pool waiting, idle in transaction, replication lag, archiver failures, DEFAULT partition rows)",
    ],
    acceptanceCriteria: [
      "The partitioning DDL runs in the SQL playground and EXPLAIN shows pruning for a one-month query",
      "Server connections at peak stay well below max_connections, with the arithmetic shown",
      "The backup design meets RPO 5 minutes and the runbook includes a timed restore drill against the 1-hour RTO",
      "Every session-dependent feature (LISTEN, session advisory locks, SET) is either avoided or routed through session mode",
    ],
    stretchGoals: [
      "Describe a zero-downtime major-version upgrade using logical replication",
      "Add an automated weekly restore test that verifies row counts and records restore duration",
    ],
  },
  summary: [
    "Pools keep active connections near what the hardware can run; PgBouncer decouples elastic clients from a fixed server pool.",
    "Partition only very large, growing tables, on the key queries filter by, and retire data with DETACH/DROP.",
    "Physical replication gives HA and read scaling with lag to design for; logical replication moves selected tables and enables upgrades.",
    "Backups are only real once restored: combine base backups, WAL archiving and regular PITR drills to meet RPO and RTO.",
  ],
};

export default operations;
