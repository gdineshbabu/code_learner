import type { Module } from "@/types/content";
import redisFromNodejs from "../lessons/redis-in-production/redis-from-nodejs";
import memoryOptimisation from "../lessons/redis-in-production/memory-optimisation";
import securityAndOperations from "../lessons/redis-in-production/security-and-operations";

const redisInProduction: Module = {
  slug: "redis-in-production",
  title: "Redis in Production: Clients, Memory, Security and Operations",
  level: "advanced",
  introduction: `The final module is about running Redis well once it is part of a real system. You will use Redis from Node.js the way production services do (one long-lived client, timeouts, reconnection with backoff, pipelining, dedicated connections for blocking and pub/sub, typed serialisation and graceful shutdown), measure and reduce memory (compact encodings, bucketed hashes, big keys, fragmentation), and secure and operate the server (network exposure, ACL users, TLS, patching, metrics, SLOWLOG and latency diagnosis, alerting and rolling upgrades). Most Redis outages come from these areas rather than from the data structures themselves.`,
  objectives: [
    "Build a resilient Node.js Redis integration with correct connection management, timeouts and error handling",
    "Measure memory usage accurately and reduce it with encodings, bucketing and big-key remediation",
    "Harden a Redis deployment with private networking, per-service ACL users, TLS and prompt patching",
    "Monitor Redis with INFO-based alerts and diagnose latency with SLOWLOG, LATENCY and commandstats",
    "Avoid the classic production pitfalls: KEYS, MONITOR, unbounded buffers, per-request clients and big keys",
  ],
  lessons: [redisFromNodejs, memoryOptimisation, securityAndOperations],
  quiz: [
    {
      id: "m6-client-per-request",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "An Express handler creates a new Redis client, connects, runs one GET and quits, on every request. What is the main problem?",
      options: [
        "GET is not allowed on new connections",
        "Each request pays TCP/TLS/AUTH handshakes and uses a new connection, exhausting file descriptors and maxclients under load",
        "Redis caches responses per connection",
        "Nothing, this is the recommended pattern",
      ],
      answer: 1,
      explanation: "Create one long-lived client per process at startup and share it; concurrent commands are pipelined over it automatically.",
    },
    {
      id: "m6-error-listener",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "If a node-redis or ioredis client emits an `error` event and no listener is attached, the Node.js process can crash.",
      answer: true,
      explanation: "An EventEmitter `error` event without a listener is thrown. Always attach `client.on('error', ...)`.",
    },
    {
      id: "m6-bigkey",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`redis-cli --memkeys` shows a 3 GB set `seen:all`. You need to remove it without blocking production traffic. What do you run?",
      options: ["DEL seen:all", "UNLINK seen:all", "FLUSHALL ASYNC", "EXPIRE seen:all 0"],
      answer: 1,
      optionNotes: ["DEL frees the memory synchronously on the main thread.", null, "That deletes every key in every database.", "Expiring deletes synchronously unless lazyfree-lazy-expire is enabled, and is an indirect way to do it."],
      explanation: "UNLINK removes the key from the keyspace immediately and frees its memory in a background thread.",
    },
    {
      id: "m6-acl",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Three services share one Redis with a single `requirepass`. Which change gives each service least privilege?",
      options: [
        "Rename FLUSHALL with rename-command",
        "Create an ACL user per service with `-@all`, the needed categories, `~<prefix>:*` key patterns, and disable the default user",
        "Run three databases with SELECT",
        "Enable protected mode",
      ],
      answer: 1,
      optionNotes: ["It hides one command but every service can still access every key.", null, "Databases are not a security boundary and are unavailable in Redis Cluster.", "Protected mode only matters when there is no password."],
      explanation: "ACL users restrict commands, keys and channels per service, and make logs show which service did what.",
    },
    {
      id: "m6-frag",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "INFO memory shows `used_memory:4294967296` and `used_memory_rss:2147483648`. What is the most likely situation?",
      options: [
        "Heavy fragmentation",
        "The OS has swapped part of Redis's memory out (ratio 0.5)",
        "Everything is normal",
        "maxmemory is set too high",
      ],
      answer: 1,
      explanation: "mem_fragmentation_ratio = RSS / used_memory = 0.5. A ratio below 1 means part of the allocated memory is not resident, usually because it was swapped, which causes severe latency.",
    },
    {
      id: "m6-slowlog",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which command lists recent commands whose execution exceeded the configured time threshold, including their arguments and client?",
      accepted: ["SLOWLOG GET", "SLOWLOG", "slowlog get"],
      explanation: "`SLOWLOG GET [n]` returns the newest entries; the threshold is `slowlog-log-slower-than` in microseconds.",
    },
  ],
  assignment: {
    title: "Production-readiness review of a Redis-backed service",
    brief: "Take a Node.js 24 service that uses Redis for caching, sessions and a job queue (one of your earlier assignments, or the course's notification-system project) and make it production-ready: a robust client layer, a memory budget, a hardened server configuration, dashboards and alerts, and a runbook.",
    requirements: [
      "A single shared client module (node-redis v5 or ioredis) with named connections, an error listener, capped exponential backoff with jitter, per-call timeouts, a typed key builder and graceful shutdown; blocking and subscriber work on duplicated connections",
      "A memory report: INFO memory before and after, MEMORY USAGE for representative keys, at least one optimisation applied (bucketed hashes, listpack thresholds, compression or TTLs) with measured savings, and a big-key scan",
      "A hardened configuration: private bind, protected mode, an aclfile with one user per service (default user off), TLS between app and Redis, slowlog and latency monitor thresholds",
      "Prometheus (redis_exporter) or cloud-monitor alerts for memory, evictions, rejected connections, persistence status, replication link and p99 latency, plus a one-page latency runbook",
    ],
    acceptanceCriteria: [
      "Restarting Redis during a load test produces failed or retried requests but no crashed Node.js process and no hung requests beyond the configured timeout",
      "Integration tests run against a real Redis (or Valkey) container in CI",
      "ACL DRYRUN or a test proves each service user is denied FLUSHALL, KEYS and keys outside its prefix",
      "The memory report shows a measured reduction and no single key above an agreed size limit",
      "An induced slow command (for example a large HGETALL) appears in SLOWLOG with the offending client's name",
    ],
    stretchGoals: [
      "Perform a rolling upgrade (replica first, failover, old primary) to a newer Redis 8 or Valkey 8 patch release with traffic running and record the client-visible error rate",
      "Enable client-side caching (CLIENT TRACKING) for a hot read path and measure the latency and load change",
    ],
  },
  summary: [
    "One long-lived, named client per process with an error listener, backoff with jitter, timeouts, and separate connections for blocking and pub/sub.",
    "Memory is the capacity limit: measure with INFO and MEMORY USAGE, exploit compact encodings, bucket tiny objects, and fix big keys with UNLINK and redesign.",
    "Security is layered: private network, protected mode, per-service ACL users, TLS, protected configs and prompt patching.",
    "Operate by metrics: alert on memory, evictions, rejected connections, persistence, replication and p99 latency; diagnose with SLOWLOG and LATENCY.",
    "Upgrade replicas first and fail over; read release notes for behaviour and licence changes across Redis and Valkey.",
  ],
};

export default redisInProduction;
