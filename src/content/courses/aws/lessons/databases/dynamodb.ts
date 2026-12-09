import type { Lesson } from "@/types/content";

const dynamodb: Lesson = {
  slug: "dynamodb",
  title: "Amazon DynamoDB: Keys, Access Patterns, Capacity, Consistency and Streams",
  level: "intermediate",
  minutes: 50,
  summary: "Design for a serverless key-value and document database: partition and sort keys, item collections, GSIs and LSIs, on-demand vs provisioned capacity and RCU/WCU math, read consistency, conditional writes, transactions, single-table design, Streams and TTL.",
  objectives: [
    "Choose partition and sort keys from a list of access patterns",
    "Distinguish Query from Scan and GSIs from LSIs",
    "Calculate read and write capacity units for an item size and consistency level",
    "Use condition expressions and transactions to keep data correct under concurrency",
    "React to changes with DynamoDB Streams and expire data with TTL",
  ],
  keyConcepts: ["Table, item, attribute", "Partition key and sort key", "Item collection", "Query vs Scan", "Global and local secondary indexes", "On-demand vs provisioned capacity", "RCU and WCU", "Eventually vs strongly consistent reads", "Condition expressions", "TransactWriteItems", "Single-table design", "DynamoDB Streams", "TTL"],

  what: `**Amazon DynamoDB** is a fully managed, serverless **NoSQL key-value and document database** that delivers single-digit-millisecond latency at any scale. There are no servers, versions or connections to manage: you create a **table**, choose a **primary key**, and read and write **items** (JSON-like records of up to **400 KB**) over an HTTPS API.

Every item is addressed by its primary key: either a **partition key** alone (e.g. \`userId\`) or a **partition key + sort key** (e.g. \`customerId\` + \`orderDate\`). Apart from the key, items in the same table can have completely different attributes.`,

  why: `Relational databases scale writes vertically and need connection management, which hurts with spiky, serverless traffic. DynamoDB solves a different set of problems:

- **Predictable performance at any scale:** the same millisecond latency at 10 or 10 million requests per second, because each request touches a small, known set of partitions.
- **Zero operations:** no patching, failover, vacuuming or storage provisioning; data is replicated across three AZs automatically.
- **Serverless fit:** HTTP API with IAM auth (no connection pools), on-demand pricing that scales to zero, native Lambda triggers via Streams.

The price is **up-front access-pattern design**: there are no joins and no ad-hoc queries on arbitrary attributes, so you model the data around the questions your application asks.`,

  how: `### Partitions

DynamoDB hashes the **partition key** to decide which internal **partition** stores the item. Each partition holds up to about 10 GB and serves up to **3,000 read units and 1,000 write units per second**; DynamoDB splits partitions automatically as data and traffic grow. Within a partition key, items are stored **sorted by sort key**, forming an **item collection**.

### Reading

- **GetItem**: one item by full primary key.
- **Query**: all items with one partition key, optionally narrowed by a sort key condition (\`=\`, \`<\`, \`between\`, \`begins_with\`), in sort order, up to 1 MB per page.
- **Scan**: reads the entire table and filters afterwards. You pay for everything read, so Scan is for exports and maintenance, not request paths.

### Indexes

A **global secondary index (GSI)** has its own partition and sort key, its own capacity, and is updated **asynchronously** (eventually consistent reads only). A **local secondary index (LSI)** shares the table's partition key with an alternative sort key, supports strongly consistent reads, must be created with the table and limits each item collection to 10 GB.

### Capacity

In **on-demand** mode you pay per request; in **provisioned** mode you set read and write capacity units (optionally with auto scaling) and pay per hour. One **RCU** = one strongly consistent read per second of up to 4 KB (or two eventually consistent reads); one **WCU** = one write per second of up to 1 KB. Transactional operations cost double.`,

  subtopics: [
    {
      title: "Partition keys, sort keys and item design",
      body: `A good partition key has **high cardinality** and spreads traffic evenly (\`userId\`, \`orderId\`, \`deviceId\`). Bad keys concentrate traffic: \`status = "OPEN"\` or today's date as a partition key creates a **hot partition** that throttles even when the table has spare capacity overall. Adaptive capacity helps by shifting throughput to hot partitions, but cannot exceed the per-partition limits for a single key.

The sort key enables range queries and hierarchy. Composite sort keys such as \`ORDER#2026-11-30#o-981\` let one Query fetch "all orders in November" with \`begins_with(SK, "ORDER#2026-11")\`. Keep items small: large, rarely read attributes (e.g. full documents) belong in S3 with a pointer in the item, because you pay capacity per KB read.`,
    },
    {
      title: "GSIs, LSIs and sparse indexes",
      body: `Create a GSI for each additional access pattern, for example \`GSI1PK = email\` to look up users by email. You choose which attributes are **projected** into the index (\`KEYS_ONLY\`, \`INCLUDE\`, \`ALL\`); querying an index never fetches unprojected attributes from the table, so project what the query needs. A table can have up to 20 GSIs by default and 5 LSIs.

Indexes are **sparse**: an item without the index key attributes is not written to the index. Setting \`GSI2PK = "OPEN"\` only on open orders (and removing it when they close) gives a tiny index of open orders. Writes to the table consume index write capacity for each affected index, and if a provisioned GSI throttles, writes to the base table are throttled too.`,
    },
    {
      title: "Capacity modes and RCU/WCU math",
      body: `Read cost = \`ceil(itemSizeKB / 4)\` RCU per strongly consistent read; half that for eventually consistent, double for transactional. Write cost = \`ceil(itemSizeKB / 1)\` WCU, doubled for transactional. A Query sums the sizes of all items read (not returned after filtering) before rounding to 4 KB.

**On-demand** (default for new tables in the console) suits unpredictable or spiky traffic and new apps; it scales instantly up to double the previous peak and further over minutes. **Provisioned** with auto scaling is cheaper for steady, predictable traffic, and **reserved capacity** discounts it further. You can switch modes (a limited number of times per day).`,
    },
    {
      title: "Consistency, conditional writes and transactions",
      body: `Reads are **eventually consistent** by default (usually consistent within a second) and cost half. Pass \`ConsistentRead: true\` for strong consistency on tables and LSIs; GSIs and Streams are always eventually consistent.

A **condition expression** makes a write succeed only if the current item matches, atomically. Use it for uniqueness (\`attribute_not_exists(PK)\`), state machines (\`#status = :pending\`) and **optimistic locking** with a version number. **TransactWriteItems** commits up to 100 actions across tables all-or-nothing, with optional conditions on each; it costs two write units per KB and fails with \`TransactionCanceledException\` if any condition fails or another transaction conflicts.`,
      code: {
        language: "json",
        code: `{
  "TableName": "app",
  "Key": { "PK": { "S": "ACCOUNT#42" }, "SK": { "S": "PROFILE" } },
  "UpdateExpression": "SET balance = balance - :amt, version = version + :one",
  "ConditionExpression": "version = :expected AND balance >= :amt",
  "ExpressionAttributeValues": {
    ":amt": { "N": "25" }, ":one": { "N": "1" }, ":expected": { "N": "7" }
  }
}`,
      },
    },
    {
      title: "Single-table design",
      body: `Because there are no joins, related entities that are read together are stored **in the same table under the same partition key**, using generic key names (\`PK\`, \`SK\`) and prefixes:

| PK | SK | Entity |
|---|---|---|
| \`CUSTOMER#c1\` | \`PROFILE\` | customer |
| \`CUSTOMER#c1\` | \`ORDER#2026-11-02#o1\` | order summary |
| \`CUSTOMER#c1\` | \`ORDER#2026-11-30#o2\` | order summary |
| \`ORDER#o2\` | \`ITEM#1\` | order line |

One Query on \`PK = CUSTOMER#c1\` returns the profile and all orders in date order: a pre-joined result. Single-table design minimises round trips but makes the model harder to read and evolve; many teams use a table per bounded context or service as a pragmatic middle ground. Start from the list of access patterns, not from entities.`,
    },
    {
      title: "Streams, TTL and global tables",
      body: `**DynamoDB Streams** records item-level changes (new image, old image or both) for 24 hours, ordered per item. A Lambda event source mapping reads the stream in batches to update search indexes, send notifications, maintain aggregates or replicate data: the change-data-capture backbone of event-driven designs. Kinesis Data Streams for DynamoDB is an alternative with longer retention.

**Time to Live (TTL)** deletes items after an epoch-seconds timestamp attribute passes, at no write cost, typically within a few days of expiry. Expired items may still appear in reads until deleted, so filter on the TTL attribute if it matters. TTL deletions appear in Streams as system deletes, which is handy for archiving expired items.

**Global tables** replicate a table across Regions for multi-Region, multi-active applications (last-writer-wins by default, with a multi-Region strong consistency option). **PITR** restores to any second in the last 1–35 days.`,
    },
  ],

  syntax: {
    body: "Table creation and the core data-plane calls with the AWS CLI (display only):",
    code: {
      language: "bash",
      code: `aws dynamodb create-table --table-name app \\
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \\
      AttributeName=GSI1PK,AttributeType=S AttributeName=GSI1SK,AttributeType=S \\
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \\
  --global-secondary-indexes '[{"IndexName":"GSI1","KeySchema":[{"AttributeName":"GSI1PK","KeyType":"HASH"},{"AttributeName":"GSI1SK","KeyType":"RANGE"}],"Projection":{"ProjectionType":"ALL"}}]' \\
  --billing-mode PAY_PER_REQUEST \\
  --stream-specification StreamEnabled=true,StreamViewType=NEW_AND_OLD_IMAGES

aws dynamodb update-time-to-live --table-name app \\
  --time-to-live-specification Enabled=true,AttributeName=expiresAt

# Unique insert: fails with ConditionalCheckFailedException if the user exists
aws dynamodb put-item --table-name app \\
  --item '{"PK":{"S":"USER#ada"},"SK":{"S":"PROFILE"},"email":{"S":"ada@example.com"}}' \\
  --condition-expression "attribute_not_exists(PK)"

# November 2026 orders for customer c1, newest first
aws dynamodb query --table-name app \\
  --key-condition-expression "PK = :pk AND begins_with(SK, :m)" \\
  --expression-attribute-values '{":pk":{"S":"CUSTOMER#c1"},":m":{"S":"ORDER#2026-11"}}' \\
  --no-scan-index-forward`,
    },
  },

  examples: [
    {
      id: "capacity-math",
      title: "Read and write capacity unit math",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function readUnits(sizeKB, mode) {
  const base = Math.ceil(sizeKB / 4);              // per 4 KB, strongly consistent
  if (mode === "eventual") return base / 2;
  if (mode === "transactional") return base * 2;
  return base;
}
function writeUnits(sizeKB, transactional = false) {
  const base = Math.ceil(sizeKB);                   // per 1 KB
  return transactional ? base * 2 : base;
}

console.log("3.5 KB read:", readUnits(3.5, "strong"), readUnits(3.5, "eventual"), readUnits(3.5, "transactional"));
console.log("9 KB read:  ", readUnits(9, "strong"), readUnits(9, "eventual"));
console.log("2.5 KB write:", writeUnits(2.5), writeUnits(2.5, true));
// 500 eventually consistent reads/s of 6 KB items + 100 writes/s of 1.2 KB
console.log("RCU:", 500 * readUnits(6, "eventual"), "WCU:", 100 * writeUnits(1.2));`,
      expectedOutput: `3.5 KB read: 1 0.5 2
9 KB read:   3 1.5
2.5 KB write: 3 6
RCU: 500 WCU: 200`,
      explanation: "Sizes round up to the unit boundary per item, so a 1.2 KB item costs as much to write as a 2 KB one. Shaving attributes (shorter attribute names, moving blobs to S3) directly reduces cost. Eventually consistent reads are half price, which is why they are the default.",
    },
    {
      id: "query-item-collection",
      title: "Query an item collection with a sort-key condition",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const table = [
  { PK: "CUSTOMER#c1", SK: "PROFILE", name: "Ada" },
  { PK: "CUSTOMER#c1", SK: "ORDER#2026-10-28#o7", total: 30 },
  { PK: "CUSTOMER#c1", SK: "ORDER#2026-11-02#o8", total: 12 },
  { PK: "CUSTOMER#c1", SK: "ORDER#2026-11-30#o9", total: 99 },
  { PK: "CUSTOMER#c2", SK: "ORDER#2026-11-05#o3", total: 45 },
];

function query({ pk, beginsWith = "", forward = true, limit = Infinity }) {
  const rows = table
    .filter((i) => i.PK === pk && i.SK.startsWith(beginsWith)) // key condition: touches one partition
    .sort((a, b) => (a.SK < b.SK ? -1 : a.SK > b.SK ? 1 : 0)); // stored in sort-key order
  if (!forward) rows.reverse();
  return rows.slice(0, limit).map((i) => i.SK);
}

console.log(query({ pk: "CUSTOMER#c1" }));
console.log(query({ pk: "CUSTOMER#c1", beginsWith: "ORDER#2026-11" }));
console.log(query({ pk: "CUSTOMER#c1", beginsWith: "ORDER#", forward: false, limit: 1 }));`,
      expectedOutput: `[ 'ORDER#2026-10-28#o7', 'ORDER#2026-11-02#o8', 'ORDER#2026-11-30#o9', 'PROFILE' ]
[ 'ORDER#2026-11-02#o8', 'ORDER#2026-11-30#o9' ]
[ 'ORDER#2026-11-30#o9' ]`,
      explanation: "A Query names exactly one partition key and can only constrain the sort key, so it never touches other customers' data. Composite, ISO-dated sort keys make \"orders in a month\" a `begins_with` and \"latest order\" a reverse query with `Limit: 1` (`ScanIndexForward: false`). Real DynamoDB does the sort for free because items are stored in order.",
    },
    {
      id: "optimistic-locking",
      title: "Optimistic locking with a condition expression",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const store = new Map([["ACCOUNT#42", { balance: 100, version: 7 }]]);

// Simulates UpdateItem with ConditionExpression "version = :expected AND balance >= :amt"
function withdraw(key, amount, expectedVersion) {
  const item = store.get(key);
  if (item.version !== expectedVersion || item.balance < amount) {
    return "ConditionalCheckFailedException";
  }
  store.set(key, { balance: item.balance - amount, version: item.version + 1 }); // atomic
  return "OK balance=" + (item.balance - amount);
}

// Two requests read the item (version 7) concurrently, then both try to write
const seenByA = store.get("ACCOUNT#42").version;
const seenByB = store.get("ACCOUNT#42").version;
console.log("A:", withdraw("ACCOUNT#42", 70, seenByA));
console.log("B:", withdraw("ACCOUNT#42", 70, seenByB));
// B re-reads and retries with fresh state
console.log("B retry:", withdraw("ACCOUNT#42", 70, store.get("ACCOUNT#42").version));`,
      expectedOutput: `A: OK balance=30
B: ConditionalCheckFailedException
B retry: ConditionalCheckFailedException`,
      explanation: "Without the condition both withdrawals would succeed against a stale read and the balance would go negative (a lost update). The condition is evaluated atomically on the storage node, so the second writer fails; on retry the fresh read shows only 30, and the business rule `balance >= :amt` rejects it. This needs no locks and no transactions.",
    },
    {
      id: "on-demand-vs-provisioned",
      title: "Real-world: on-demand vs provisioned cost for a steady workload",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Approximate us-east-1 prices (Standard table class)
const ON_DEMAND = { perMillionWrites: 0.625, perMillionReads: 0.125 };
const PROVISIONED = { wcuHour: 0.00065, rcuHour: 0.00013 };
const SECONDS = 30 * 24 * 3600, HOURS = 30 * 24;

// Steady traffic: 200 writes/s of 1 KB, 1,000 eventually consistent reads/s of 4 KB
const writeUnitsPerSec = 200 * 1;
const readUnitsPerSec = 1000 * 0.5;

const onDemand =
  (writeUnitsPerSec * SECONDS / 1e6) * ON_DEMAND.perMillionWrites +
  (readUnitsPerSec * SECONDS / 1e6) * ON_DEMAND.perMillionReads;

// Provisioned with auto scaling targeting 70% utilisation
const wcu = Math.ceil(writeUnitsPerSec / 0.7);
const rcu = Math.ceil(readUnitsPerSec / 0.7);
const provisioned = wcu * PROVISIONED.wcuHour * HOURS + rcu * PROVISIONED.rcuHour * HOURS;

console.log("provisioned capacity:", { wcu, rcu });
console.log("on-demand   $" + onDemand.toFixed(2));
console.log("provisioned $" + provisioned.toFixed(2));`,
      expectedOutput: `provisioned capacity: { wcu: 286, rcu: 715 }
on-demand   $486.00
provisioned $200.77`,
      explanation: "For steady, predictable traffic provisioned capacity with auto scaling is roughly 2–3x cheaper even with 30% headroom. On-demand wins for spiky, unpredictable or low-volume tables (it scales to zero cost when idle) and needs no capacity planning, which is why it is a good default for new workloads. Storage (about $0.25 per GB-month) is extra in both modes.",
    },
  ],

  internals: `### Request routing

A request first hits a fleet of **request routers**, which authenticate it (SigV4/IAM), look up the table's **partition map** and forward it to the storage node holding the **leader replica** of the item's partition. Each partition is a **replication group of three replicas in three AZs** coordinated with Multi-Paxos. A write is acknowledged once the leader has persisted it and at least one other replica has written it to its log (2 of 3); strongly consistent reads go to the leader, eventually consistent reads can go to any replica, which is why they may be slightly stale and cost half.

### Partition splitting and adaptive capacity

When a partition exceeds its size or throughput limits, DynamoDB splits it, moving half the key range to a new partition with no downtime. **Adaptive capacity** instantly lends unused throughput to hot partitions and can isolate very hot items onto their own partition, but a single partition-key value is still capped at 3,000 RCU / 1,000 WCU per second. That is why key design matters more than total capacity.

### Secondary indexes

GSIs are separate partitioned tables maintained by an asynchronous propagation process: after the base-table write is acknowledged, the change is applied to the index, usually within a second. LSIs live on the same partition as the base items and are updated synchronously, which is what enables strongly consistent LSI reads and also why item collections with LSIs are capped at 10 GB.

### Transactions

Transactions use a transaction coordinator that runs a two-phase protocol across the involved partitions with timestamp ordering, so ordinary single-item writes never pay for transactional overhead.`,

  mistakes: [
    {
      title: "Using Scan with a filter on a request path",
      explanation: "A FilterExpression is applied **after** items are read, so a Scan for one user's orders reads (and bills) the whole table and gets slower as data grows. Model the access pattern with a key or GSI and use Query.",
      wrong: { language: "bash", code: `aws dynamodb scan --table-name orders \\\n  --filter-expression "customerId = :c" --expression-attribute-values '{":c":{"S":"c1"}}'` },
      right: { language: "bash", code: `aws dynamodb query --table-name app \\\n  --key-condition-expression "PK = :pk AND begins_with(SK, :o)" \\\n  --expression-attribute-values '{":pk":{"S":"CUSTOMER#c1"},":o":{"S":"ORDER#"}}'` },
    },
    {
      title: "Low-cardinality or time-based partition keys",
      explanation: "A partition key like `date = 2026-11-30` or `status = OPEN` funnels all current traffic into one partition and throttles at 1,000 WCU. Use high-cardinality keys, or add a calculated suffix (write sharding: `2026-11-30#0` … `#9`) and query the shards in parallel.",
    },
    {
      title: "Reading your own write from a GSI",
      explanation: "GSIs are eventually consistent and `ConsistentRead: true` is not supported on them. Immediately after creating a user, a GSI lookup by email may miss it. Read via the base table key when you need the latest state, or design the flow to tolerate the delay.",
    },
    {
      title: "Read-modify-write without a condition",
      explanation: "GetItem, change in code, PutItem overwrites concurrent updates (lost update). Use UpdateExpression for atomic counters (`SET views = views + :one`) and condition expressions or a version attribute for everything else.",
    },
  ],

  bestPractices: [
    "List every access pattern before designing keys; design keys and GSIs so each pattern is a GetItem or Query.",
    "Choose high-cardinality partition keys and use write sharding for unavoidable hot keys.",
    "Start with on-demand capacity; switch to provisioned with auto scaling (and reserved capacity) once traffic is steady and well understood.",
    "Use condition expressions for uniqueness, state transitions and optimistic locking; use transactions only when multiple items must change atomically.",
    "Keep items small; store large blobs in S3 and project only the attributes each GSI query needs.",
    "Enable PITR and deletion protection on production tables; use TTL to expire sessions, idempotency keys and temporary data for free.",
    "Use Streams with Lambda for derived data (search, aggregates, notifications) instead of dual writes from the application.",
  ],

  interview: [
    {
      question: "What is the difference between a GSI and an LSI?",
      answer: "An LSI uses the same partition key as the table with a different sort key; it must be created at table creation, shares the table's capacity, supports strongly consistent reads, and caps each item collection at 10 GB. A GSI can have any partition and sort key, can be added any time, has its own capacity, is updated asynchronously and only supports eventually consistent reads. GSIs are the usual choice; LSIs are for alternate sort orders that need strong consistency.",
      level: "intermediate",
    },
    {
      question: "How many RCUs do you need for 200 strongly consistent reads per second of 9 KB items? And eventually consistent?",
      answer: "Each 9 KB read rounds up to 3 × 4 KB, so 3 RCU per strongly consistent read: 600 RCU. Eventually consistent reads cost half: 300 RCU. Transactional reads would cost 1,200 RCU.",
      level: "beginner",
    },
    {
      question: "How would you prevent two users from registering the same email in DynamoDB?",
      answer: "Uniqueness on a non-key attribute needs its own item. In one TransactWriteItems, put the user item (`PK = USER#id`) and a uniqueness item (`PK = EMAIL#ada@example.com`), both with `attribute_not_exists(PK)`. If the email item exists the whole transaction is cancelled. Changing the email deletes the old marker and puts the new one in the same transaction.",
      level: "advanced",
    },
    {
      question: "Your table has plenty of provisioned capacity but requests are throttled. Why?",
      answer: "Probably a hot partition: a single partition key (or small set) receives more than the per-partition limit of 1,000 WCU or 3,000 RCU per second, or a provisioned GSI is under-provisioned and back-pressures the table. Use CloudWatch Contributor Insights to find hot keys, then redesign the key, add write sharding, or cache hot reads with DAX or ElastiCache.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "capacity-units",
      title: "Calculate capacity units",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `capacityUnits({ op, sizeKB, mode })` where `op` is `\"read\"` or `\"write\"` and `mode` is `\"eventual\"`, `\"strong\"` or `\"transactional\"` (writes use `\"standard\"` or `\"transactional\"`). Reads cost `ceil(size/4)` units when strong, half when eventual, double when transactional. Writes cost `ceil(size/1)`, doubled when transactional.",
      requirements: ["Round sizes up to 4 KB for reads and 1 KB for writes", "Halve eventually consistent reads", "Double transactional operations"],
      input: `capacityUnits({ op: "read", sizeKB: 9, mode: "eventual" })`,
      expectedOutput: "1.5",
      starter: `function capacityUnits({ op, sizeKB, mode }) {
  return Math.ceil(sizeKB);
}
`,
      hints: [
        "Compute the base with `Math.ceil(sizeKB / 4)` for reads and `Math.ceil(sizeKB)` for writes.",
        "Then apply the multiplier: 0.5 for eventual, 2 for transactional, 1 otherwise.",
      ],
      tests: [
        { description: "eventual read 9 KB", call: `capacityUnits({ op: "read", sizeKB: 9, mode: "eventual" })`, expected: 1.5 },
        { description: "strong read 4 KB", call: `capacityUnits({ op: "read", sizeKB: 4, mode: "strong" })`, expected: 1 },
        { description: "standard write 2.5 KB", call: `capacityUnits({ op: "write", sizeKB: 2.5, mode: "standard" })`, expected: 3 },
        { description: "transactional write 0.3 KB", call: `capacityUnits({ op: "write", sizeKB: 0.3, mode: "transactional" })`, expected: 2, hidden: true },
        { description: "transactional read 5 KB", call: `capacityUnits({ op: "read", sizeKB: 5, mode: "transactional" })`, expected: 4, hidden: true },
      ],
      solution: `function capacityUnits({ op, sizeKB, mode }) {
  const base = op === "read" ? Math.ceil(sizeKB / 4) : Math.ceil(sizeKB);
  if (mode === "transactional") return base * 2;
  if (op === "read" && mode === "eventual") return base / 2;
  return base;
}`,
      explanation: "Capacity is consumed per item in fixed-size chunks: 4 KB for reads and 1 KB for writes. Consistency and transactions change the multiplier. The same rules determine on-demand request units, so the math drives cost in both modes.",
    },
    {
      kind: "code",
      id: "dynamo-query",
      title: "Implement Query semantics",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `query(items, { pk, skBeginsWith, skBetween, forward, limit })`. Return the `SK` values of items whose `PK === pk` and whose `SK` satisfies the optional condition (`skBeginsWith` string prefix, or `skBetween` as `[low, high]` inclusive, string comparison), sorted ascending by `SK` (descending if `forward === false`), truncated to `limit` if given.",
      requirements: ["Only one partition key is read", "Support begins_with and between", "Sort by SK, reversible", "Apply limit after sorting"],
      input: `query(items, { pk: "C#1", skBetween: ["O#2026-01", "O#2026-06"] })`,
      starter: `function query(items, { pk, skBeginsWith, skBetween, forward = true, limit }) {
  return items.filter((i) => i.PK === pk).map((i) => i.SK);
}
`,
      hints: [
        "Filter by PK first, then by the sort key condition.",
        "Sort with a string comparator; reverse when `forward === false`; then `slice(0, limit)` when a limit is set.",
      ],
      tests: [
        { description: "between", call: `query([{PK:"C#1",SK:"O#2026-07"},{PK:"C#1",SK:"O#2026-03"},{PK:"C#1",SK:"O#2025-12"},{PK:"C#2",SK:"O#2026-04"}], { pk: "C#1", skBetween: ["O#2026-01", "O#2026-06"] })`, expected: ["O#2026-03"] },
        { description: "begins_with sorted", call: `query([{PK:"C#1",SK:"O#2"},{PK:"C#1",SK:"PROFILE"},{PK:"C#1",SK:"O#1"}], { pk: "C#1", skBeginsWith: "O#" })`, expected: ["O#1", "O#2"] },
        { description: "reverse with limit", call: `query([{PK:"C#1",SK:"O#1"},{PK:"C#1",SK:"O#3"},{PK:"C#1",SK:"O#2"}], { pk: "C#1", forward: false, limit: 2 })`, expected: ["O#3", "O#2"] },
        { description: "inclusive bounds", call: `query([{PK:"A",SK:"a"},{PK:"A",SK:"c"},{PK:"A",SK:"b"}], { pk: "A", skBetween: ["a", "b"] })`, expected: ["a", "b"], hidden: true },
      ],
      solution: `function query(items, { pk, skBeginsWith, skBetween, forward = true, limit }) {
  let rows = items.filter((i) => i.PK === pk);
  if (skBeginsWith !== undefined) rows = rows.filter((i) => i.SK.startsWith(skBeginsWith));
  if (skBetween) rows = rows.filter((i) => i.SK >= skBetween[0] && i.SK <= skBetween[1]);
  rows.sort((a, b) => (a.SK < b.SK ? -1 : a.SK > b.SK ? 1 : 0));
  if (forward === false) rows.reverse();
  const keys = rows.map((i) => i.SK);
  return limit === undefined ? keys : keys.slice(0, limit);
}`,
      explanation: "Key conditions are exactly these operations on one partition's sorted item collection, which is why Query is fast regardless of table size. Note that real DynamoDB applies `Limit` to items *evaluated*, before any FilterExpression, which can surprise you when filters are used.",
    },
    {
      kind: "self-check",
      id: "single-table-design",
      title: "Design keys for an e-commerce access-pattern list",
      difficulty: "hard",
      language: "json",
      prompt: "Design a single DynamoDB table (PK/SK plus GSIs) for these access patterns: (1) get customer profile by id; (2) list a customer's orders newest first; (3) get an order with all its line items; (4) look up a customer by email; (5) list all orders with status SHIPPED for a given day for the warehouse; (6) expire abandoned carts after 7 days. Provide example items as JSON and state which operation serves each pattern.",
      requirements: ["Every pattern served by GetItem or Query (no Scan)", "Example items for customer, order, line item and cart", "At least one GSI with a sensible key", "TTL attribute for carts"],
      hints: ["Use `CUSTOMER#id` / `ORDER#date#id` for pattern 2 and `ORDER#id` / `ITEM#n` for pattern 3.", "Pattern 5 can use a sparse GSI keyed on `STATUS#SHIPPED#2026-11-30`; consider sharding it if volume is high."],
      checklist: [
        "Profile: PK `CUSTOMER#<id>`, SK `PROFILE` served by GetItem",
        "Orders: SK `ORDER#<isoDate>#<orderId>` under the customer, Query with ScanIndexForward false",
        "Order + lines: PK `ORDER#<id>` with SK `META` and `ITEM#<n>`, one Query",
        "Email lookup: GSI (or a uniqueness item) keyed on email",
        "Shipped-by-day: GSI keyed on status and date, populated only for relevant items (sparse)",
        "Cart items carry an `expiresAt` epoch-seconds attribute with TTL enabled",
      ],
      solution: `[
  { "PK": "CUSTOMER#c1", "SK": "PROFILE", "name": "Ada", "email": "ada@example.com",
    "GSI1PK": "EMAIL#ada@example.com", "GSI1SK": "CUSTOMER#c1" },
  { "PK": "CUSTOMER#c1", "SK": "ORDER#2026-11-30T09:12:00Z#o9", "total": 99, "status": "SHIPPED" },
  { "PK": "ORDER#o9", "SK": "META", "customerId": "c1", "status": "SHIPPED",
    "GSI2PK": "STATUS#SHIPPED#2026-11-30", "GSI2SK": "09:40:00Z#o9" },
  { "PK": "ORDER#o9", "SK": "ITEM#1", "sku": "BOOK-42", "qty": 1, "price": 59 },
  { "PK": "ORDER#o9", "SK": "ITEM#2", "sku": "MUG-7", "qty": 2, "price": 20 },
  { "PK": "CART#c1", "SK": "ITEM#BOOK-42", "qty": 1, "expiresAt": 1765440000 }
]
// 1 GetItem PK=CUSTOMER#c1, SK=PROFILE
// 2 Query PK=CUSTOMER#c1 AND begins_with(SK,"ORDER#"), ScanIndexForward=false
// 3 Query PK=ORDER#o9 (returns META + ITEM#*)
// 4 Query GSI1 GSI1PK=EMAIL#ada@example.com
// 5 Query GSI2 GSI2PK=STATUS#SHIPPED#2026-11-30 (sparse: only shipped orders carry GSI2PK)
// 6 TTL enabled on expiresAt (epoch seconds = now + 7 days, refreshed on cart activity)`,
      explanation: "Each pattern maps to a key or index, so every request reads a bounded item collection. The order summary is denormalised under the customer for listing, while full order details live under the order id: duplication is normal in DynamoDB and is kept in sync with transactions or Streams.",
    },
  ],

  quiz: [
    {
      id: "q-scan-filter",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A Scan with a FilterExpression that matches 10 items in a 1 GB table only consumes read capacity for those 10 items.",
      answer: false,
      explanation: "Filters are applied after reading. You pay for every item scanned, here the whole 1 GB table.",
    },
    {
      id: "q-rcu",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "How many RCUs are consumed by one **eventually consistent** GetItem of a 10 KB item?",
      options: ["1", "1.5", "2.5", "3"],
      answer: 1,
      optionNotes: [null, null, "Sizes round up to 4 KB boundaries before halving: 10 KB is 3 units, not 2.5.", "That is the strongly consistent cost."],
      explanation: "ceil(10 / 4) = 3 RCU for a strongly consistent read; eventually consistent costs half, 1.5 RCU.",
    },
    {
      id: "q-gsi-consistency",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Right after `PutItem` for a new user, the signup flow calls `Query` on the `EmailIndex` GSI with `ConsistentRead: true` to confirm the user exists. What happens?",
      options: ["It always finds the user", "The request fails with a ValidationException because GSIs do not support consistent reads", "It returns the user after a 1-second delay", "It reads from the base table instead"],
      answer: 1,
      explanation: "GSIs only support eventually consistent reads. Without the flag, the query may not yet see the new item. Read the base table by key for read-after-write.",
    },
    {
      id: "q-hot-key",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "An IoT table uses `date` (e.g. `2026-11-30`) as the partition key and `deviceId#timestamp` as the sort key. Writes throttle at about 1,000 per second even though on-demand mode is on. Best fix?",
      options: ["Switch to provisioned mode with 10,000 WCU", "Use deviceId as the partition key (or add a shard suffix to the date)", "Add a GSI on date", "Enable DynamoDB Streams"],
      answer: 1,
      explanation: "All writes for a day hit one partition key, which is limited to 1,000 WCU per second regardless of table capacity. Spread writes with a high-cardinality key or write sharding.",
    },
    {
      id: "q-conditional",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which problems are solved with a DynamoDB condition expression on a single write? (Select all that apply)",
      options: ["Insert only if the item does not already exist", "Prevent lost updates with a version number", "Atomically update two items in different tables", "Allow a state change only from PENDING to PAID"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Changing several items atomically needs TransactWriteItems.", null],
      explanation: "Conditions apply to one item atomically. Multi-item atomicity requires a transaction (which can also carry conditions).",
    },
    {
      id: "q-ttl",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "DynamoDB TTL expects the expiry attribute to contain a timestamp in what format? (two words)",
      accepted: ["epoch seconds", "unix seconds", "unix epoch seconds", "epoch time", "unix timestamp"],
      explanation: "TTL reads a Number attribute holding Unix epoch time in seconds. Items past that time are deleted in the background, typically within a few days.",
    },
  ],

  recap: [
    "DynamoDB is a serverless key-value/document database: tables of items (≤ 400 KB) addressed by partition key (+ optional sort key).",
    "Design from access patterns: GetItem and Query on keys and GSIs; avoid Scan on request paths.",
    "RCU = 4 KB strongly consistent read (half for eventual, double for transactional); WCU = 1 KB write (double for transactional).",
    "Spread traffic with high-cardinality partition keys; each key is limited to 3,000 RCU / 1,000 WCU per second.",
    "Condition expressions give atomic uniqueness, state checks and optimistic locking; TransactWriteItems handles up to 100 items atomically.",
    "Streams feed Lambda for change data capture; TTL expires items for free.",
  ],

  flashcards: [
    { id: "fc-pk-sk", kind: "definition", front: "Partition key vs sort key", back: "The partition key is hashed to choose the partition; the sort key orders items within that partition key (an item collection) and enables range queries." },
    { id: "fc-rcu-wcu", kind: "syntax", front: "RCU and WCU sizes", back: "1 RCU = one strongly consistent 4 KB read/s (two eventually consistent); 1 WCU = one 1 KB write/s. Transactions cost 2x." },
    { id: "fc-gsi-lsi", kind: "concept", front: "GSI vs LSI", back: "GSI: any keys, added anytime, own capacity, eventually consistent only. LSI: same partition key, created with the table, strong reads allowed, 10 GB collection limit." },
    { id: "fc-scan", kind: "mistake", front: "Why is Scan + FilterExpression slow and costly?", back: "It reads every item and filters afterwards; you pay for all data read. Use Query on a key or GSI." },
    { id: "fc-streams", kind: "interview", front: "What are DynamoDB Streams used for?", back: "Ordered, 24-hour change logs per item, consumed by Lambda for search indexing, aggregates, notifications, replication and event-driven workflows." },
  ],

  references: [
    { label: "Amazon DynamoDB Developer Guide", url: "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Introduction.html" },
    { label: "Best practices for designing and architecting with DynamoDB", url: "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/best-practices.html" },
    { label: "Read/write capacity mode", url: "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/capacity-mode.html" },
    { label: "Condition expressions", url: "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Expressions.ConditionExpressions.html" },
    { label: "DynamoDB transactions", url: "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transactions.html" },
    { label: "Change data capture with DynamoDB Streams", url: "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html" },
    { label: "Time to Live (TTL)", url: "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html" },
  ],
};

export default dynamodb;
