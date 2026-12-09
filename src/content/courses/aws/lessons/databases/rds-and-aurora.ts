import type { Lesson } from "@/types/content";

const rdsAndAurora: Lesson = {
  slug: "rds-and-aurora",
  title: "Amazon RDS and Aurora: Managed Relational Databases, Multi-AZ, Replicas and Backups",
  level: "intermediate",
  minutes: 45,
  summary: "Run PostgreSQL and MySQL without managing servers: RDS engines, Multi-AZ instance and cluster deployments, read replicas, backups and point-in-time recovery, RDS Proxy, and how Aurora's quorum-based storage, Serverless v2 and Global Database change the trade-offs.",
  objectives: [
    "Explain what RDS manages for you and what you still own",
    "Compare Multi-AZ DB instance, Multi-AZ DB cluster and read replicas by purpose, replication mode and failover time",
    "Use automated backups, snapshots and point-in-time recovery to meet an RPO",
    "Explain why RDS Proxy matters for Lambda and connection-heavy applications",
    "Describe Aurora's six-copy quorum storage and choose between provisioned, Serverless v2 and Global Database",
  ],
  keyConcepts: ["DB instance and engine", "Multi-AZ DB instance", "Multi-AZ DB cluster", "Read replica", "Automated backups and PITR", "RDS Proxy", "Aurora cluster volume", "Quorum writes (4/6) and reads (3/6)", "Aurora Serverless v2 and ACUs", "Aurora Global Database"],

  what: `**Amazon Relational Database Service (RDS)** runs a relational database engine for you on AWS-managed infrastructure. You choose an engine (**PostgreSQL, MySQL, MariaDB, Oracle, SQL Server or Db2**), an instance class (e.g. \`db.r7g.large\`) and storage; RDS handles provisioning, OS and engine patching, automated backups, monitoring, replication and failover.

**Amazon Aurora** is an AWS-built engine family inside RDS that is wire-compatible with **MySQL** and **PostgreSQL**. Your SQL, drivers and ORMs work unchanged, but Aurora replaces the engine's storage layer with a distributed, self-healing **cluster volume** replicated six ways across three Availability Zones.`,

  why: `Running a database yourself on EC2 means owning installation, patching, backups, replication, failover scripts, disk growth and monitoring, and every one of those is a way to lose data at 3 a.m. Managed databases solve concrete production problems:

- **Durability and recovery:** automated daily snapshots plus transaction logs let you restore to any second in the retention window after a bad migration or a \`DELETE\` without \`WHERE\`.
- **Availability:** Multi-AZ deployments fail over automatically when an instance or AZ fails.
- **Read scaling:** replicas offload reporting and read-heavy traffic from the writer.
- **Less undifferentiated work:** the team ships features instead of babysitting \`pg_basebackup\`.

You still own schema design, query performance, indexes, connection management, parameter tuning and security groups.`,

  how: `### RDS building blocks

A **DB instance** is a managed VM running one engine, with **EBS storage** (gp3 or io2 Block Express) attached. It lives in a **DB subnet group** (private subnets in at least two AZs) and is reached through a **DNS endpoint**, never a fixed IP, because failover changes the IP behind the name.

### High availability options

| Option | Replication | Standby readable? | Typical failover |
|---|---|---|---|
| **Multi-AZ DB instance** | Synchronous, block level, 1 standby | No | 60–120 s |
| **Multi-AZ DB cluster** (MySQL, PostgreSQL) | Semi-synchronous, 1 writer + 2 readers in 3 AZs | Yes | Typically under 35 s |
| **Read replica** | Asynchronous, engine-native | Yes | Manual promotion |
| **Aurora replica** | Shared cluster volume | Yes | Typically about 30 s or less |

Multi-AZ is for **availability**; read replicas are for **read scaling** (and cross-Region disaster recovery). A Multi-AZ DB instance standby cannot serve reads.

### Aurora

Aurora compute instances (one writer, up to 15 readers) all attach to the same **cluster volume**. The writer ships only **redo log records** to storage nodes instead of full data pages; storage nodes apply them and materialise pages. Each 10 GiB segment is stored as **six copies, two per AZ**, and a write is durable when **4 of 6** acknowledge; reads need **3 of 6**. Readers see changes within milliseconds because they share the same storage.`,

  subtopics: [
    {
      title: "RDS engines and what is managed",
      body: `RDS supports PostgreSQL, MySQL, MariaDB, Oracle, Microsoft SQL Server and IBM Db2, plus Aurora MySQL- and PostgreSQL-compatible editions. You pick a **major version** (for example PostgreSQL 17) and RDS applies minor versions during your **maintenance window** if auto minor version upgrade is on. Major upgrades are explicit; use **Blue/Green Deployments** to create a synchronised staging copy, upgrade it, then switch over with typically under a minute of downtime.

You get no OS or superuser access: RDS exposes a restricted master user and **parameter groups** (engine settings like \`work_mem\`) and **option groups** (engine features). If you need OS access or unsupported extensions, use RDS Custom (Oracle, SQL Server) or self-manage on EC2.`,
    },
    {
      title: "Multi-AZ DB instance vs Multi-AZ DB cluster",
      body: `A **Multi-AZ DB instance** keeps a synchronous standby in another AZ. Each write is committed on both before acknowledging, so failover loses no committed data (RPO 0). On failure, RDS flips the endpoint's DNS CNAME to the standby, which then runs crash recovery; the standby serves no traffic in normal operation.

A **Multi-AZ DB cluster** (MySQL and PostgreSQL) has a writer and **two readable standbys** in three AZs. Commits wait for at least one standby to acknowledge (semi-synchronous), it exposes a writer endpoint and a reader endpoint, and failover is typically under 35 seconds. It costs three instances but gives you both HA and read capacity.`,
    },
    {
      title: "Read replicas",
      body: `Read replicas use the engine's **asynchronous** replication (PostgreSQL streaming replication, MySQL binlog). RDS supports up to 15 read replicas for MySQL, MariaDB and PostgreSQL, in the same or another Region. Because replication is async, replicas show **replica lag**: a user who writes and immediately reads from a replica may not see their own write. Route read-your-own-writes traffic to the writer.

A replica can be **promoted** to a standalone writable instance, which is the classic cross-Region disaster recovery pattern for non-Aurora engines. Promotion breaks replication; it is not an automatic failover.`,
    },
    {
      title: "Backups, snapshots and point-in-time recovery",
      body: `**Automated backups** take a daily storage snapshot during the backup window and continuously archive transaction logs to S3 (every 5 minutes). Retention is 1–35 days (0 disables them). **Point-in-time recovery (PITR)** restores to any second between the earliest restorable time and the **latest restorable time**, typically within the last 5 minutes.

Every restore creates a **new DB instance** with a new endpoint; you cannot restore "in place". **Manual snapshots** persist until you delete them and can be copied cross-Region and cross-account (use AWS Backup to automate this). Snapshots are incremental and stored in S3-backed storage; the first is full size.`,
      code: {
        language: "bash",
        code: `# Restore to 10:41:59 UTC, one second before the bad migration
aws rds restore-db-instance-to-point-in-time \\
  --source-db-instance-identifier orders-prod \\
  --target-db-instance-identifier orders-restore-1041 \\
  --restore-time 2026-11-30T10:41:59Z \\
  --db-subnet-group-name private-db \\
  --no-publicly-accessible`,
      },
    },
    {
      title: "RDS Proxy and connection management",
      body: `Each PostgreSQL connection is a server process using several MB of memory, and \`max_connections\` is derived from instance memory. A Lambda function scaling to 800 concurrent environments, each holding a connection, can exhaust a small database instantly.

**RDS Proxy** is a managed, highly available connection pooler. Clients connect to the proxy; it **multiplexes** many client connections onto a small pool of database connections, reusing a DB connection between transactions. It also authenticates with IAM and credentials from Secrets Manager, and during failover it holds client connections and routes them to the new writer, reducing failover time by up to 66% for Aurora and RDS. Session state such as \`SET\` commands or temporary tables can **pin** a client to one DB connection, which reduces multiplexing.`,
    },
    {
      title: "Aurora Serverless v2 and Global Database",
      body: `**Aurora Serverless v2** instances scale capacity in fine-grained **Aurora Capacity Units** (1 ACU ≈ 2 GiB of memory plus matching CPU and network) between a minimum and maximum you set, in 0.5 ACU steps, within seconds and without dropping connections. On supported engine versions the minimum can be **0 ACUs**, letting idle dev clusters auto-pause. Serverless v2 and provisioned instances can be mixed in one cluster.

**Aurora Global Database** replicates the cluster volume to secondary Regions using dedicated storage-level replication with typical lag under one second. Secondary clusters serve local reads; on a Regional outage you can fail over (promote a secondary) with an RPO of seconds and an RTO of around a minute, or use **switchover** for planned moves with no data loss. Writes in secondaries can be forwarded to the primary with **write forwarding**.`,
    },
  ],

  syntax: {
    body: "Creating a production PostgreSQL 17 instance and an Aurora cluster with the AWS CLI (display only; outputs abbreviated):",
    code: {
      language: "bash",
      code: `# RDS PostgreSQL, Multi-AZ DB instance, encrypted, password managed in Secrets Manager
aws rds create-db-instance \\
  --db-instance-identifier orders-prod \\
  --engine postgres --engine-version 17.4 \\
  --db-instance-class db.r7g.large \\
  --storage-type gp3 --allocated-storage 200 \\
  --multi-az \\
  --master-username app_admin --manage-master-user-password \\
  --storage-encrypted \\
  --backup-retention-period 14 \\
  --db-subnet-group-name private-db \\
  --vpc-security-group-ids sg-0db0123456789abcd \\
  --no-publicly-accessible --deletion-protection

# Aurora PostgreSQL cluster with one Serverless v2 writer
aws rds create-db-cluster \\
  --db-cluster-identifier catalog \\
  --engine aurora-postgresql --engine-version 17.4 \\
  --serverless-v2-scaling-configuration MinCapacity=0.5,MaxCapacity=16 \\
  --master-username app_admin --manage-master-user-password \\
  --storage-encrypted --db-subnet-group-name private-db
aws rds create-db-instance --db-instance-identifier catalog-writer \\
  --db-cluster-identifier catalog --engine aurora-postgresql \\
  --db-instance-class db.serverless

aws rds describe-db-clusters --db-cluster-identifier catalog \\
  --query 'DBClusters[0].[Endpoint,ReaderEndpoint]'
# [ "catalog.cluster-c1a2b3.eu-west-1.rds.amazonaws.com",
#   "catalog.cluster-ro-c1a2b3.eu-west-1.rds.amazonaws.com" ]`,
    },
  },

  examples: [
    {
      id: "sync-vs-async",
      title: "Why Multi-AZ loses no data but a read replica can",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Simulate 10 committed writes, then the primary dies.
function simulate({ mode, lagWrites }) {
  const primary = [];
  const copy = [];
  for (let i = 1; i <= 10; i++) {
    primary.push(i);
    if (mode === "sync") copy.push(i);           // commit waits for the standby
  }
  if (mode === "async") copy.push(...primary.slice(0, primary.length - lagWrites));
  // Primary fails: the copy becomes the new primary
  const lost = primary.filter((w) => !copy.includes(w));
  return { mode, committed: primary.length, survived: copy.length, lost };
}

console.log(simulate({ mode: "sync", lagWrites: 0 }));
console.log(simulate({ mode: "async", lagWrites: 3 }));`,
      expectedOutput: `{ mode: 'sync', committed: 10, survived: 10, lost: [] }
{ mode: 'async', committed: 10, survived: 7, lost: [ 8, 9, 10 ] }`,
      explanation: "Multi-AZ DB instances replicate synchronously: the client only gets a commit after the standby has the write, so RPO is zero. Read replicas replicate asynchronously; writes still in flight (the replica lag) are lost if you promote the replica after the primary dies. That is why replicas are for read scaling and DR, not for zero-data-loss failover.",
    },
    {
      id: "aurora-quorum",
      title: "Aurora's 4/6 write and 3/6 read quorum",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Each protection group: 6 storage copies, 2 in each of 3 AZs
const WRITE_QUORUM = 4, READ_QUORUM = 3;

function quorum(failed) {
  // failed = { a: 0..2, b: 0..2, c: 0..2 } copies lost per AZ
  const healthy = ["a", "b", "c"].reduce((n, az) => n + 2 - (failed[az] || 0), 0);
  return { healthy, canWrite: healthy >= WRITE_QUORUM, canRead: healthy >= READ_QUORUM };
}

console.log("one disk lost      ", quorum({ a: 1 }));
console.log("whole AZ lost      ", quorum({ a: 2 }));
console.log("AZ + one more copy ", quorum({ a: 2, b: 1 }));
console.log("AZ + two more      ", quorum({ a: 2, b: 1, c: 1 }));`,
      expectedOutput: `one disk lost       { healthy: 5, canWrite: true, canRead: true }
whole AZ lost       { healthy: 4, canWrite: true, canRead: true }
AZ + one more copy  { healthy: 3, canWrite: false, canRead: true }
AZ + two more       { healthy: 2, canWrite: false, canRead: false }`,
      explanation: "Because 4 + 3 > 6 every read quorum overlaps every write quorum, and 4 + 4 > 6 prevents two conflicting writes. Aurora survives an entire AZ outage without losing write availability, and an AZ plus one more copy without losing data or read availability. Lost copies are rebuilt from peers in seconds because segments are only 10 GiB.",
    },
    {
      id: "connection-exhaustion",
      title: "Lambda connection storms and RDS Proxy multiplexing",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Rough RDS PostgreSQL default: max_connections = LEAST(DBInstanceClassMemory / 9531392, 5000)
function maxConnections(memoryGiB) {
  const bytes = memoryGiB * 1024 ** 3;
  return Math.min(Math.floor(bytes / 9531392), 5000);
}

function needed({ concurrency, avgQueryMs, invocationMs, proxy }) {
  if (!proxy) return concurrency;                    // one connection held per environment
  // With multiplexing a DB connection is only busy while a transaction runs
  return Math.ceil(concurrency * (avgQueryMs / invocationMs));
}

const limit = maxConnections(4); // db.t4g.medium has 4 GiB
const load = { concurrency: 800, avgQueryMs: 15, invocationMs: 120 };
console.log("max_connections:", limit);
console.log("direct:", needed({ ...load, proxy: false }));
console.log("via RDS Proxy:", needed({ ...load, proxy: true }));`,
      expectedOutput: `max_connections: 450
direct: 800
via RDS Proxy: 100`,
      explanation: "Without a pooler every warm Lambda environment holds its own connection, so 800 concurrent invocations need 800 connections and fail with \"too many clients\". RDS Proxy lends a database connection only for the duration of a transaction, so the pool needs roughly concurrency × (query time / invocation time). Avoid session state that pins connections, or the benefit disappears. (The formula is the RDS default; actual DBInstanceClassMemory is slightly below the nominal memory.)",
    },
    {
      id: "serverless-v2-cost",
      title: "Real-world: Aurora Serverless v2 vs provisioned for a spiky workload",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Approximate us-east-1 Aurora PostgreSQL (Standard) prices
const ACU_HOUR = 0.12;           // Serverless v2, per ACU-hour
const R7G_XLARGE_HOUR = 0.553;   // provisioned db.r7g.xlarge (32 GiB ~ 16 ACU)

// ACUs needed per hour of a typical weekday: quiet nights, busy lunchtime spike
const dayProfile = [1,1,1,1,1,1,2,4,6,6,8,16,16,8,6,6,6,4,4,2,2,1,1,1];

const serverlessDay = dayProfile.reduce((sum, acu) => sum + acu * ACU_HOUR, 0);
const serverlessMonth = serverlessDay * 30;
const provisionedMonth = R7G_XLARGE_HOUR * 24 * 30; // must be sized for the 16-ACU peak

console.log("ACU-hours per day:", dayProfile.reduce((a, b) => a + b, 0));
console.log("Serverless v2 / month: $" + serverlessMonth.toFixed(2));
console.log("Provisioned  / month: $" + provisionedMonth.toFixed(2));`,
      expectedOutput: `ACU-hours per day: 105
Serverless v2 / month: $378.00
Provisioned  / month: $398.16`,
      explanation: "Per unit of capacity Serverless v2 costs more than a provisioned instance (16 ACU-hours = $1.92 vs $0.553), so it only wins when average utilisation is low relative to the peak. Here the average is about 4.4 ACUs against a 16-ACU peak and the costs are close; a flatter profile favours provisioned (plus Reserved Instances), a spikier or idle-heavy one favours Serverless v2. Storage and I/O are billed separately in both cases. Prices are approximate.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Locate the database tier: RDS or Aurora instances sit in private subnets across two or three AZs, reachable only from the application tier's security group. Follow a write to the primary and its replication to the standby or Aurora storage nodes in each AZ.",
  },

  internals: `### Multi-AZ DB instance failover

The primary and standby each have an EBS volume; writes are synchronously replicated at the block level. RDS health monitoring detects instance, storage, network or AZ failure (or you trigger a reboot with failover). It then promotes the standby, which performs crash recovery on its already up-to-date volume, and updates the endpoint's DNS record. Clients must reconnect and must not cache DNS longer than the record's short TTL: JVM apps with infinite DNS caching are a classic cause of "failover took 20 minutes".

### Aurora's log-is-the-database design

In a traditional engine a write produces a log record, a dirty page flush, a double-write buffer and a binlog, all of which would be multiplied by replication. Aurora's writer sends only **redo log records** to the six storage nodes of the affected segment and acknowledges the commit when 4 respond. Storage nodes coalesce log records into pages in the background, gossip to fill gaps and continuously back up to S3. Crash recovery is near-instant because there is no log replay at startup; storage nodes replay on demand.

Aurora replicas receive the same redo stream asynchronously and only update pages already in their buffer cache, which is why replica lag is typically in the tens of milliseconds. Failover promotes a replica (by **failover tier** priority) to writer without copying data.

### Storage billing

Aurora storage grows automatically in 10 GiB increments and you pay for used storage. Choose **Aurora Standard** (pay per I/O) for moderate I/O or **Aurora I/O-Optimized** (no I/O charges, higher instance and storage price) when I/O exceeds roughly a quarter of the database bill.`,

  mistakes: [
    {
      title: "Using a read replica as the high-availability plan",
      explanation: "Read replicas are asynchronous and are not promoted automatically. If the primary fails you need manual promotion, application reconfiguration and you lose the lagging writes. Use Multi-AZ (or Aurora replicas) for HA, and replicas for read scaling and cross-Region DR.",
    },
    {
      title: "Connecting to an instance by IP or caching DNS forever",
      explanation: "Failover changes the IP behind the endpoint. Applications that resolve the endpoint once at startup keep connecting to the dead host.",
      wrong: { language: "text", code: `DATABASE_URL=postgres://app@10.0.12.34:5432/orders\n# JVM: networkaddress.cache.ttl=-1 (cache forever)` },
      right: { language: "text", code: `DATABASE_URL=postgres://app@orders-prod.c1a2b3.eu-west-1.rds.amazonaws.com:5432/orders\n# JVM: networkaddress.cache.ttl=5 ; or connect through RDS Proxy` },
    },
    {
      title: "Sending every read to the reader endpoint, including read-after-write",
      explanation: "After a user updates their profile, reading it from a replica may return the old value because of replication lag. Route reads that must see the user's own writes to the writer (or to the same session on the writer) and send only lag-tolerant reads to replicas.",
    },
    {
      title: "Putting the database in a public subnet",
      explanation: "`--publicly-accessible` plus a permissive security group exposes the database to the internet. Keep databases in private subnets, allow inbound 5432/3306 only from the app tier's security group, and use Session Manager port forwarding or a bastion for admin access.",
      wrong: { language: "bash", code: `aws rds create-db-instance ... --publicly-accessible\n# SG inbound: tcp/5432 from 0.0.0.0/0` },
      right: { language: "bash", code: `aws rds create-db-instance ... --no-publicly-accessible\n# SG inbound: tcp/5432 from sg-app (source = security group)` },
    },
  ],

  bestPractices: [
    "Use Multi-AZ (or Aurora with at least one replica in another AZ) for every production database; enable deletion protection.",
    "Set backup retention to meet your RPO (7–35 days), copy snapshots to another Region/account with AWS Backup, and test restores regularly.",
    "Let RDS manage the master password in Secrets Manager (`--manage-master-user-password`) and use IAM database authentication or per-app users with least privilege.",
    "Put RDS Proxy in front of databases used by Lambda or other connection-heavy, bursty clients.",
    "Connect through endpoints (cluster, reader, proxy) with short DNS TTLs and retry logic for failover.",
    "Use Performance Insights / CloudWatch Database Insights to find top SQL before scaling the instance up.",
    "Use Blue/Green Deployments for major version upgrades and risky parameter changes.",
  ],

  interview: [
    {
      question: "What is the difference between Multi-AZ and read replicas in RDS?",
      answer: "Multi-AZ is for availability: a standby in another AZ receives synchronous (DB instance) or semi-synchronous (DB cluster) replication and RDS fails over automatically, with no committed data lost. A Multi-AZ DB instance standby cannot serve reads. Read replicas are for read scaling: they use asynchronous replication, are readable, can live in other Regions, show replica lag, and must be promoted manually. They can be combined: a Multi-AZ primary with replicas.",
      level: "beginner",
    },
    {
      question: "How does Aurora achieve high durability and fast failover?",
      answer: "Aurora separates compute from a distributed storage layer. Data is split into 10 GiB segments, each replicated six ways across three AZs. Writes need a 4/6 quorum and reads 3/6, so it tolerates losing an AZ for writes and an AZ plus one node for reads. The writer only sends redo log records to storage, and replicas share the same volume, so promoting a replica requires no data copy and failover typically completes in about 30 seconds or less.",
      level: "intermediate",
    },
    {
      question: "Your Lambda-based API intermittently fails with 'too many connections' against RDS PostgreSQL during traffic spikes. What do you do?",
      answer: "Each concurrent Lambda environment opens its own connection, so concurrency spikes exceed max_connections. Put RDS Proxy in front of the database so client connections are multiplexed onto a small pool; open the connection outside the handler so environments reuse it; avoid session-pinning statements; consider capping function concurrency with reserved concurrency; and right-size max_connections. Scaling the instance just to get more connections is the expensive fix.",
      level: "advanced",
    },
    {
      question: "A developer ran a destructive migration at 14:05. How do you recover with RDS?",
      answer: "Use point-in-time recovery to restore the instance to 14:04:59 (within the backup retention window). This creates a new instance; either repoint the application to it or export the affected tables from it and import them into production. Then investigate why the migration ran without a review and consider snapshots before migrations in the pipeline.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "aurora-quorum-exercise",
      title: "Compute Aurora quorum availability",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `quorumStatus(failedPerAz)` where `failedPerAz` is an array of three numbers (copies lost in AZ a, b and c, each 0–2). Each AZ holds 2 of the 6 copies. Return `{ healthy, canWrite, canRead }` using a write quorum of 4 and a read quorum of 3.",
      requirements: ["Count healthy copies across three AZs", "Write requires at least 4 healthy copies", "Read requires at least 3 healthy copies"],
      input: "quorumStatus([2, 0, 0])",
      expectedOutput: "{ healthy: 4, canWrite: true, canRead: true }",
      starter: `function quorumStatus(failedPerAz) {
  const healthy = 6 - failedPerAz.reduce((a, b) => a + b, 0);
  return { healthy, canWrite: healthy > 3, canRead: healthy > 3 };
}
`,
      hints: [
        "Healthy copies = 6 minus the sum of failed copies.",
        "The read quorum is smaller than the write quorum: compare with 3, not 4.",
      ],
      tests: [
        { description: "AZ lost", call: "quorumStatus([2, 0, 0])", expected: { healthy: 4, canWrite: true, canRead: true } },
        { description: "AZ plus one copy", call: "quorumStatus([2, 1, 0])", expected: { healthy: 3, canWrite: false, canRead: true } },
        { description: "all healthy", call: "quorumStatus([0, 0, 0])", expected: { healthy: 6, canWrite: true, canRead: true } },
        { description: "four copies lost", call: "quorumStatus([2, 1, 1])", expected: { healthy: 2, canWrite: false, canRead: false }, hidden: true },
      ],
      solution: `function quorumStatus(failedPerAz) {
  const healthy = 6 - failedPerAz.reduce((a, b) => a + b, 0);
  return { healthy, canWrite: healthy >= 4, canRead: healthy >= 3 };
}`,
      explanation: "Aurora picks quorums so that reads always overlap the latest write (3 + 4 > 6) and writes always overlap each other (4 + 4 > 6). Losing an AZ removes two copies and still leaves a write quorum, which is the design goal.",
    },
    {
      kind: "code",
      id: "choose-reader",
      title: "Route a read to a replica that is fresh enough",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `routeRead(replicas, maxLagMs, needsOwnWrite)`. `replicas` is an array of `{ id, lagMs, healthy }`. If `needsOwnWrite` is true return `\"writer\"`. Otherwise return the id of the healthy replica with the lowest lag that is `<= maxLagMs` (ties: the first in the array); if none qualifies, return `\"writer\"`.",
      requirements: ["Read-your-writes goes to the writer", "Ignore unhealthy replicas", "Respect the lag threshold", "Pick the lowest-lag replica"],
      input: `routeRead([{ id: "r1", lagMs: 900, healthy: true }, { id: "r2", lagMs: 40, healthy: true }], 500, false)`,
      expectedOutput: `'r2'`,
      starter: `function routeRead(replicas, maxLagMs, needsOwnWrite) {
  return replicas[0] ? replicas[0].id : "writer";
}
`,
      hints: [
        "Handle `needsOwnWrite` first.",
        "Filter by `healthy && lagMs <= maxLagMs`, then reduce to the minimum lag.",
      ],
      tests: [
        { description: "lowest-lag replica", call: `routeRead([{ id: "r1", lagMs: 900, healthy: true }, { id: "r2", lagMs: 40, healthy: true }], 500, false)`, expected: "r2" },
        { description: "read-your-writes", call: `routeRead([{ id: "r1", lagMs: 5, healthy: true }], 500, true)`, expected: "writer" },
        { description: "all too stale", call: `routeRead([{ id: "r1", lagMs: 2000, healthy: true }], 500, false)`, expected: "writer" },
        { description: "unhealthy skipped", call: `routeRead([{ id: "r1", lagMs: 1, healthy: false }, { id: "r2", lagMs: 300, healthy: true }], 500, false)`, expected: "r2", hidden: true },
        { description: "tie keeps first", call: `routeRead([{ id: "a", lagMs: 10, healthy: true }, { id: "b", lagMs: 10, healthy: true }], 50, false)`, expected: "a", hidden: true },
      ],
      solution: `function routeRead(replicas, maxLagMs, needsOwnWrite) {
  if (needsOwnWrite) return "writer";
  let best = null;
  for (const r of replicas) {
    if (!r.healthy || r.lagMs > maxLagMs) continue;
    if (!best || r.lagMs < best.lagMs) best = r;
  }
  return best ? best.id : "writer";
}`,
      explanation: "Applications (or smart drivers such as the AWS Advanced JDBC/Node.js wrappers) split reads and writes. Replica lag is visible in CloudWatch as `ReplicaLag` (RDS) or `AuroraReplicaLag`; reads that must see the latest state belong on the writer.",
    },
    {
      kind: "self-check",
      id: "prod-postgres",
      title: "Specify a production RDS PostgreSQL deployment",
      difficulty: "medium",
      language: "bash",
      prompt: "Write the AWS CLI commands (or equivalent JSON) to create a production RDS for PostgreSQL 17 database for an orders service: private subnets in three AZs, Multi-AZ, gp3 storage with autoscaling, encryption with a customer managed KMS key, a Secrets Manager-managed master password, 14-day backups, deletion protection, Performance Insights, and an RDS Proxy that the application uses.",
      requirements: ["DB subnet group over private subnets", "Multi-AZ, encrypted, not publicly accessible", "Managed master password", "Backups and deletion protection", "RDS Proxy with IAM auth and a target group"],
      hints: ["`create-db-subnet-group` comes first.", "`--max-allocated-storage` enables storage autoscaling; `create-db-proxy` needs a secret ARN and an IAM role that can read it."],
      checklist: [
        "Subnet group lists only private subnets in at least two (ideally three) AZs",
        "`--multi-az`, `--storage-encrypted --kms-key-id`, `--no-publicly-accessible` present",
        "`--manage-master-user-password` used instead of a plaintext password",
        "`--backup-retention-period 14` and `--deletion-protection` present",
        "Security group allows 5432 only from the app/proxy security group",
        "`create-db-proxy` with `--require-tls`, an auth config using the secret, and `register-db-proxy-targets` for the instance",
      ],
      solution: `aws rds create-db-subnet-group --db-subnet-group-name orders-private \\
  --db-subnet-group-description "orders private" \\
  --subnet-ids subnet-priv-a subnet-priv-b subnet-priv-c

aws rds create-db-instance --db-instance-identifier orders-prod \\
  --engine postgres --engine-version 17.4 --db-instance-class db.r7g.large \\
  --storage-type gp3 --allocated-storage 100 --max-allocated-storage 1000 \\
  --multi-az --no-publicly-accessible \\
  --storage-encrypted --kms-key-id alias/orders-db \\
  --master-username orders_admin --manage-master-user-password \\
  --backup-retention-period 14 --deletion-protection \\
  --enable-performance-insights --enable-iam-database-authentication \\
  --db-subnet-group-name orders-private --vpc-security-group-ids sg-orders-db

aws rds create-db-proxy --db-proxy-name orders-proxy --engine-family POSTGRESQL \\
  --auth '[{"AuthScheme":"SECRETS","SecretArn":"arn:aws:secretsmanager:eu-west-1:111122223333:secret:rds!db-abc123","IAMAuth":"REQUIRED"}]' \\
  --role-arn arn:aws:iam::111122223333:role/orders-proxy-secrets \\
  --vpc-subnet-ids subnet-priv-a subnet-priv-b subnet-priv-c \\
  --vpc-security-group-ids sg-orders-proxy --require-tls

aws rds register-db-proxy-targets --db-proxy-name orders-proxy \\
  --db-instance-identifiers orders-prod
# sg-orders-db inbound: tcp/5432 from sg-orders-proxy only; app connects to the proxy endpoint with an IAM auth token`,
      explanation: "Each flag maps to a production concern: Multi-AZ for availability, encryption with a CMK for key control and audit, managed secrets so no password lives in code, backups plus deletion protection for recoverability, and a proxy for connection pooling and faster failover.",
    },
  ],

  quiz: [
    {
      id: "q-standby-read",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In an RDS Multi-AZ **DB instance** deployment, you can send read queries to the standby to scale reads.",
      answer: false,
      explanation: "The Multi-AZ DB instance standby is not accessible. Use read replicas, a Multi-AZ DB cluster (two readable standbys) or Aurora replicas for read scaling.",
    },
    {
      id: "q-pitr",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You restore an RDS instance to a point in time 20 minutes ago. What happens?",
      options: ["The existing instance is rewound in place", "A new DB instance with a new endpoint is created", "Only the changed tables are restored", "The restore fails unless a manual snapshot exists"],
      answer: 1,
      optionNotes: ["RDS never restores in place.", null, "Restores are whole-instance; you can then copy tables from the new instance.", "PITR uses automated backups and transaction logs, not manual snapshots."],
      explanation: "PITR always creates a new instance from the latest daily snapshot plus replayed transaction logs. You then switch the application or copy the data you need.",
    },
    {
      id: "q-aurora-az",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "An entire AZ hosting two of Aurora's six storage copies goes down. What is the effect on the cluster volume?",
      options: ["Reads and writes continue", "Reads continue, writes stop", "Both stop until the AZ recovers", "Data is lost"],
      answer: 0,
      explanation: "Four copies remain, which meets the 4/6 write quorum and the 3/6 read quorum. Losing one more copy would stop writes but not reads.",
    },
    {
      id: "q-proxy",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are benefits of RDS Proxy? (Select all that apply)",
      options: ["Multiplexes many client connections onto fewer database connections", "Reduces failover time for applications", "Makes the database readable from the internet", "Integrates with Secrets Manager and IAM authentication", "Caches query results"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "The proxy is only reachable inside the VPC.", null, "RDS Proxy pools connections; it does not cache results."],
      explanation: "RDS Proxy pools and multiplexes connections, preserves client connections across failover and centralises credentials. It is not a query cache.",
    },
    {
      id: "q-replica-lag",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After saving a new shipping address, users sometimes see their old address on the confirmation page. The code writes via the cluster endpoint and reads via the reader endpoint. What is the cause?",
      options: ["The write failed silently", "Replica lag: the reader has not applied the write yet", "The reader endpoint caches results for 60 seconds", "Aurora does not support UPDATE on replicas"],
      answer: 1,
      explanation: "Replicas apply changes asynchronously (typically milliseconds for Aurora, longer for RDS replicas). Read-your-own-writes queries must go to the writer.",
    },
    {
      id: "q-acu",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Aurora Serverless v2 measures capacity in units of roughly 2 GiB of memory with matching CPU. What is the unit's abbreviation?",
      accepted: ["ACU", "ACUs", "Aurora Capacity Unit", "Aurora Capacity Units"],
      explanation: "Aurora Capacity Units (ACUs) scale in 0.5 increments between the configured minimum (as low as 0 on supported versions) and maximum.",
    },
  ],

  recap: [
    "RDS manages engines (PostgreSQL, MySQL, MariaDB, Oracle, SQL Server, Db2): provisioning, patching, backups and failover; you own schema, queries and access.",
    "Multi-AZ = availability (sync standby, or semi-sync cluster with readable standbys); read replicas = async read scaling and cross-Region DR.",
    "Automated backups enable PITR to any second in a 1–35 day window; restores create a new instance.",
    "RDS Proxy pools and multiplexes connections, essential for Lambda and bursty clients.",
    "Aurora stores six copies across three AZs with 4/6 write and 3/6 read quorums; replicas share storage; Serverless v2 scales in ACUs; Global Database replicates across Regions in about a second.",
  ],

  flashcards: [
    { id: "fc-multiaz", kind: "concept", front: "Multi-AZ DB instance vs read replica", back: "Multi-AZ: synchronous standby, automatic failover, not readable. Read replica: asynchronous, readable, manual promotion, can be cross-Region." },
    { id: "fc-quorum", kind: "definition", front: "Aurora storage quorums", back: "6 copies across 3 AZs; write quorum 4/6, read quorum 3/6. Survives an AZ loss for writes, AZ + 1 copy for reads." },
    { id: "fc-pitr", kind: "concept", front: "What does point-in-time recovery create?", back: "A new DB instance restored from the daily snapshot plus transaction logs, to any second up to the latest restorable time (about 5 minutes ago)." },
    { id: "fc-proxy", kind: "interview", front: "Why put RDS Proxy in front of a database used by Lambda?", back: "Each Lambda environment would hold its own connection; the proxy multiplexes them onto a small pool, keeps clients connected during failover and uses Secrets Manager/IAM auth." },
    { id: "fc-dns", kind: "mistake", front: "Why must apps connect via the RDS endpoint name with short DNS caching?", back: "Failover changes the IP behind the endpoint; cached IPs keep pointing at the failed instance." },
  ],

  references: [
    { label: "Amazon RDS User Guide", url: "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Welcome.html" },
    { label: "Multi-AZ deployments for Amazon RDS", url: "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.html" },
    { label: "Working with read replicas", url: "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html" },
    { label: "Amazon RDS Proxy", url: "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html" },
    { label: "Amazon Aurora storage and reliability", url: "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.Overview.StorageReliability.html" },
    { label: "Aurora Serverless v2", url: "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-serverless-v2.html" },
    { label: "Aurora Global Database", url: "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database.html" },
  ],
};

export default rdsAndAurora;
