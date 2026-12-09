import type { Module } from "@/types/content";
import rdsAndAurora from "../lessons/databases/rds-and-aurora";
import dynamodb from "../lessons/databases/dynamodb";
import elasticache from "../lessons/databases/elasticache";

const databases: Module = {
  slug: "databases",
  title: "Databases: RDS, Aurora, DynamoDB and ElastiCache",
  level: "intermediate",
  introduction: "AWS offers a purpose-built database for each access pattern instead of one database for everything. This module covers the three you will meet in almost every architecture: Amazon RDS and Aurora for relational data with SQL, transactions and joins; DynamoDB for serverless key-value access with predictable millisecond latency at any scale; and ElastiCache for sub-millisecond caching and shared in-memory state. For each you will learn how it works internally, how it stays available across AZs, how it is priced, and how to choose it, using runnable simulations instead of real cloud resources.",
  objectives: [
    "Choose between RDS, Aurora, DynamoDB and ElastiCache for a given access pattern, scale and consistency need",
    "Design highly available, recoverable relational deployments with Multi-AZ, replicas, backups and RDS Proxy",
    "Model DynamoDB tables from access patterns and calculate capacity and cost",
    "Add a cache with the right strategy, TTLs, eviction policy and failover behaviour",
  ],
  lessons: [rdsAndAurora, dynamodb, elasticache],
  quiz: [
    {
      id: "m6-choose-db",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A reporting team needs ad-hoc SQL with joins across orders, customers and products, and the app needs ACID transactions. Which service fits best?",
      options: ["DynamoDB", "Amazon Aurora PostgreSQL", "ElastiCache for Valkey", "Amazon S3"],
      answer: 1,
      optionNotes: ["DynamoDB has no joins or ad-hoc queries on non-key attributes.", null, "A cache, not a system of record with SQL.", "Object storage; querying it needs Athena and it is not transactional OLTP."],
      explanation: "Relational workloads with joins and multi-row transactions belong in RDS or Aurora.",
    },
    {
      id: "m6-ha-vs-scale",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which options provide **automatic** failover within a Region? (Select all that apply)",
      options: ["RDS Multi-AZ DB instance", "RDS cross-Region read replica", "Aurora cluster with a replica in another AZ", "ElastiCache replication group with Multi-AZ enabled"],
      answers: [0, 2, 3],
      optionNotes: [null, "Read replicas must be promoted manually.", null, null],
      explanation: "Multi-AZ RDS, Aurora replicas and ElastiCache Multi-AZ fail over automatically. RDS read replicas are for read scaling and DR and need manual promotion.",
    },
    {
      id: "m6-dynamo-rcu",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "An API performs 100 strongly consistent DynamoDB reads per second of 6 KB items. How many RCUs does it need?",
      options: ["100", "150", "200", "600"],
      answer: 2,
      explanation: "ceil(6 / 4) = 2 RCU per read × 100 reads/s = 200 RCU.",
    },
    {
      id: "m6-cache-truth",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "It is safe to store orders only in ElastiCache as long as Multi-AZ is enabled.",
      answer: false,
      explanation: "Caches evict under memory pressure and replicate asynchronously; orders must live in a durable database.",
    },
    {
      id: "m6-lambda-conn",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A Lambda function at 1,000 concurrency needs relational data. Which design avoids exhausting database connections while keeping SQL?",
      options: ["Increase the instance size until max_connections is above 1,000", "Aurora with RDS Proxy (or the RDS Data API)", "Open a new connection per query and close it immediately", "Switch to Memcached"],
      answer: 1,
      explanation: "RDS Proxy multiplexes client connections onto a small pool. Opening a connection per query adds latency and connection churn; scaling up just for connections wastes money.",
    },
    {
      id: "m6-aurora-quorum",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Aurora keeps six copies of each data segment. How many must acknowledge a write?",
      accepted: ["4", "four", "4/6", "4 of 6"],
      explanation: "Write quorum 4/6, read quorum 3/6, across two copies in each of three AZs.",
    },
  ],
  assignment: {
    title: "Data tier for a ticket-booking platform",
    brief: "A ticket-booking platform sells seats for concerts. It needs a catalogue of events (read-heavy, browsed by city and date), seat reservations that must never be double-booked under a burst of 5,000 requests per second when popular sales open, user accounts and payments with full ACID guarantees, and sub-10 ms page loads. Design the data tier using the services in this module and back your choices with JavaScript simulations.",
    requirements: [
      "Assign each dataset (events, seats/reservations, users, payments, sessions) to RDS/Aurora, DynamoDB or ElastiCache with a justification",
      "Design the DynamoDB key schema (PK/SK, GSIs, TTL for unpaid holds) and show the condition expression that prevents double booking",
      "Specify the relational deployment: engine, Multi-AZ or Aurora replicas, backups/PITR retention, RDS Proxy",
      "Specify the cache: engine, deployment option, cache strategy, TTLs and stampede protection for the event page",
      "Write a JavaScript simulation of 1,000 concurrent reservation attempts for 100 seats using conditional writes, printing successful and rejected counts",
      "Write a capacity/cost estimate for the DynamoDB reservations table during a sale",
    ],
    acceptanceCriteria: [
      "The simulation never books more than 100 seats and each seat at most once",
      "Every access pattern is served by GetItem, Query or SQL with an index (no Scan on request paths)",
      "The design survives the loss of one AZ without data loss for payments",
      "Hot-key risks (a single popular event) are identified and mitigated",
      "Recovery objectives (RPO/RTO) are stated and matched to backup and replication settings",
    ],
    stretchGoals: [
      "Extend to two Regions with Aurora Global Database and DynamoDB global tables, and explain how double booking is avoided across Regions",
      "Use DynamoDB Streams to update the cached seat map and analytics asynchronously",
    ],
  },
  summary: [
    "RDS runs managed relational engines; Multi-AZ gives automatic failover, read replicas give read scaling, and PITR restores to any second in the retention window.",
    "Aurora decouples compute from a six-way, three-AZ quorum storage volume, enabling fast failover, up to 15 low-lag replicas, Serverless v2 and Global Database.",
    "DynamoDB is designed from access patterns: partition and sort keys, GSIs, capacity math, conditional writes and transactions, Streams and TTL.",
    "ElastiCache (Valkey, Redis OSS, Memcached) cuts latency and database load with cache-aside, TTLs, sensible eviction and cluster-mode sharding.",
    "Use purpose-built databases together: a relational system of record, DynamoDB for massive key-value access, and a cache in front of both.",
  ],
};

export default databases;
