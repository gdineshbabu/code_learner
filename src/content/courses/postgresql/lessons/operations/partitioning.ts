import type { Lesson } from "@/types/content";

const partitioning: Lesson = {
  slug: "partitioning",
  title: "Table Partitioning: Range, List and Hash",
  level: "advanced",
  minutes: 45,
  summary: "Split one very large logical table into smaller physical partitions so queries scan less, old data can be dropped instantly and maintenance stays manageable.",
  objectives: [
    "Create range, list and hash partitioned tables with declarative partitioning",
    "Explain partition pruning at plan time and at execution time, and verify it with EXPLAIN",
    "Manage partitions over time: create ahead, attach, detach and drop for retention",
    "Recognise the constraints partitioning imposes on keys, indexes and queries, and when not to partition",
  ],
  keyConcepts: ["Partitioned table", "Partition key", "Range partitioning", "List partitioning", "Hash partitioning", "Default partition", "Partition pruning", "ATTACH / DETACH PARTITION", "Retention", "Partitionwise join"],

  what: `**Partitioning** splits one logical table into several physical tables called **partitions**. Applications keep querying the parent (\`measurements\`); PostgreSQL routes each inserted row to the right partition and, when a query filters on the **partition key**, reads only the partitions that can contain matching rows.

\`\`\`sql
CREATE TABLE measurements (...) PARTITION BY RANGE (taken_at);
CREATE TABLE measurements_2024_01 PARTITION OF measurements
  FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
\`\`\`

PostgreSQL supports three strategies: **RANGE** (time series, ordered ids), **LIST** (explicit values such as region or status) and **HASH** (spread rows evenly by a hash of the key). Since PostgreSQL 10 this is *declarative*: no triggers or inheritance tricks are needed.`,

  why: `Tables that grow without bound (events, logs, metrics, order history) eventually hurt in ways indexes cannot fix. Deleting a year of old rows with \`DELETE\` rewrites nothing but leaves millions of dead tuples for VACUUM, generates huge WAL and bloats indexes. VACUUM and index rebuilds on a 2 TB table take hours. Queries over "last week" still traverse indexes sized for five years of data.

With partitioning, retention becomes \`DROP TABLE measurements_2019_01\` (instant, no bloat), maintenance runs per partition, recent partitions stay hot in cache, and queries that filter on the key touch only a fraction of the data.`,

  how: `A partitioned table (\`relkind = 'p'\`) stores **no rows itself**; it holds the partition key definition and the list of partitions with their **bounds**.

1. **Routing.** On INSERT the executor evaluates the key and finds the partition whose bounds contain it (binary search for range/hash). No matching partition and no DEFAULT partition means an error. Since PostgreSQL 11, an UPDATE that changes the key moves the row to the new partition (internally a delete plus insert).
2. **Pruning.** The planner compares WHERE conditions on the key with each partition's bounds and removes partitions that cannot match (**plan-time pruning**). When the value is only known at run time (a parameter in a prepared statement, a subquery result) the executor prunes before scanning (**run-time pruning**), shown in EXPLAIN as \`(never executed)\` or \`Subplans Removed\`.
3. **Append.** The remaining partitions are scanned under an \`Append\` (or \`Merge Append\` for ordered output) node, each with its own indexes and statistics.`,

  subtopics: [
    {
      title: "Range partitioning for time series",
      body: `Range bounds are **inclusive at FROM and exclusive at TO**, so monthly partitions chain perfectly: \`FROM ('2024-01-01') TO ('2024-02-01')\`, then \`FROM ('2024-02-01') TO ('2024-03-01')\`. Overlapping bounds are rejected when you create the partition.

Pick the granularity from your query and retention patterns: daily for very high volume with short retention, monthly for most business data. Every query that should benefit must filter on the key, so the key is usually the timestamp that the application already filters by.`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE TABLE measurements (
  sensor_id int     NOT NULL,
  taken_at  date    NOT NULL,
  value     numeric NOT NULL
) PARTITION BY RANGE (taken_at);

CREATE TABLE measurements_2024_01 PARTITION OF measurements
  FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
CREATE TABLE measurements_2024_02 PARTITION OF measurements
  FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');

INSERT INTO measurements
SELECT g % 5, DATE '2024-01-01' + (g % 60), g
FROM generate_series(1, 1000) AS g;

-- tableoid tells you which physical table each row lives in
SELECT tableoid::regclass::text AS partition, count(*)
FROM measurements
GROUP BY 1 ORDER BY 1;`,
      },
    },
    {
      title: "List and hash partitioning",
      body: `**LIST** assigns explicit values to each partition: \`FOR VALUES IN ('eu', 'uk')\`. It suits low-cardinality keys with natural groupings (region, tenant tier, lifecycle status), for example to place EU customers' data on a separate tablespace.

**HASH** uses \`FOR VALUES WITH (MODULUS 4, REMAINDER 0)\`. Rows are spread by a hash of the key, so partitions stay roughly equal in size. Hash partitioning does not help with retention (old data is in every partition) and prunes only on equality; it is used to split a huge table on a key like \`user_id\` to parallelise maintenance and keep per-partition indexes small.

Partitions can themselves be partitioned (**sub-partitioning**), for example by month and then by hash of tenant, but every level multiplies the number of tables to manage.`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE TABLE events (id bigint, user_id int NOT NULL) PARTITION BY HASH (user_id);
CREATE TABLE events_p0 PARTITION OF events FOR VALUES WITH (MODULUS 4, REMAINDER 0);
CREATE TABLE events_p1 PARTITION OF events FOR VALUES WITH (MODULUS 4, REMAINDER 1);
CREATE TABLE events_p2 PARTITION OF events FOR VALUES WITH (MODULUS 4, REMAINDER 2);
CREATE TABLE events_p3 PARTITION OF events FOR VALUES WITH (MODULUS 4, REMAINDER 3);

INSERT INTO events SELECT g, g % 1000 FROM generate_series(1, 20000) AS g;

SELECT tableoid::regclass::text AS partition, count(*) AS rows
FROM events GROUP BY 1 ORDER BY 1;`,
      },
    },
    {
      title: "The default partition",
      body: `\`CREATE TABLE t_default PARTITION OF t DEFAULT\` catches rows that match no other partition, so an insert for a month you forgot to create does not fail. It is a safety net with a cost: when you later create a partition whose range overlaps rows already in the default partition, the command fails, and to verify that no such rows exist PostgreSQL must scan the default partition while holding a lock. Monitor it and keep it empty; the real fix is creating partitions **ahead of time** (a scheduled job or the \`pg_partman\` extension).`,
    },
    {
      title: "Keys, indexes and constraints on partitioned tables",
      body: `- **Primary keys and UNIQUE constraints must include the partition key.** Each partition enforces uniqueness only within itself, so \`PRIMARY KEY (id)\` on a table partitioned by \`created_at\` is rejected; use \`PRIMARY KEY (id, created_at)\`.
- \`CREATE INDEX\` on the parent creates a matching index on every existing and future partition. \`CREATE INDEX CONCURRENTLY\` is not supported on the parent: create the parent index with \`ON ONLY\`, build each partition's index concurrently, then \`ALTER INDEX … ATTACH PARTITION\`.
- Foreign keys **from** a partitioned table work, and since PostgreSQL 12 foreign keys can also **reference** a partitioned table.
- Each partition has its own statistics. \`ANALYZE\` the parent too: autovacuum never analyzes the parent itself, and the planner uses parent-level statistics for queries that span partitions.`,
      code: {
        language: "sql",
        code: `CREATE TABLE page_views (
  id        bigint GENERATED ALWAYS AS IDENTITY,
  viewed_at timestamptz NOT NULL,
  path      text NOT NULL,
  PRIMARY KEY (id, viewed_at)          -- must contain the partition key
) PARTITION BY RANGE (viewed_at);

-- Index every partition without long write locks:
CREATE INDEX page_views_path_idx ON ONLY page_views (path);              -- invalid until all attached
CREATE INDEX CONCURRENTLY page_views_2025_01_path_idx ON page_views_2025_01 (path);
ALTER INDEX page_views_path_idx ATTACH PARTITION page_views_2025_01_path_idx;`,
      },
    },
    {
      title: "Lifecycle: attach, detach and drop",
      body: `- **Retention:** \`DROP TABLE measurements_2019_01\` removes a month instantly and returns the disk space, unlike \`DELETE\`.
- **Archive first:** \`ALTER TABLE measurements DETACH PARTITION measurements_2019_01\` turns the partition into a normal table you can dump and drop later. \`DETACH PARTITION … CONCURRENTLY\` (PostgreSQL 14+) avoids blocking queries on the parent.
- **Bulk load:** load and index a staging table, add a \`CHECK\` constraint matching the future bounds, then \`ATTACH PARTITION\`. Because the CHECK proves every row fits, PostgreSQL skips the validation scan, and ATTACH needs only a \`SHARE UPDATE EXCLUSIVE\` lock on the parent.`,
    },
  ],

  syntax: {
    body: "The declarative partitioning commands:",
    code: {
      language: "sql",
      code: `CREATE TABLE parent (...) PARTITION BY { RANGE | LIST | HASH } (column_or_expression [, ...]);

CREATE TABLE child PARTITION OF parent FOR VALUES FROM (low) TO (high);       -- range: [low, high)
CREATE TABLE child PARTITION OF parent FOR VALUES IN (v1, v2, ...);           -- list
CREATE TABLE child PARTITION OF parent FOR VALUES WITH (MODULUS m, REMAINDER r); -- hash
CREATE TABLE child PARTITION OF parent DEFAULT;                               -- catch-all

ALTER TABLE parent ATTACH PARTITION existing_table FOR VALUES ...;
ALTER TABLE parent DETACH PARTITION child [ CONCURRENTLY | FINALIZE ];

SELECT tableoid::regclass, * FROM parent;   -- which partition holds each row`,
    },
  },

  examples: [
    {
      id: "pruning-plan",
      title: "Partition pruning in EXPLAIN",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE order_history (id int, status text, ordered_at date NOT NULL)
  PARTITION BY RANGE (ordered_at);
CREATE TABLE order_history_q1 PARTITION OF order_history FOR VALUES FROM ('2024-01-01') TO ('2024-04-01');
CREATE TABLE order_history_q2 PARTITION OF order_history FOR VALUES FROM ('2024-04-01') TO ('2024-07-01');
CREATE TABLE order_history_q3 PARTITION OF order_history FOR VALUES FROM ('2024-07-01') TO ('2024-10-01');

INSERT INTO order_history SELECT id, status, ordered_at FROM orders;

EXPLAIN (COSTS OFF)
SELECT count(*) FROM order_history
WHERE ordered_at >= '2024-05-01' AND ordered_at < '2024-06-01';`,
      explanation: "The plan contains a single `Seq Scan on order_history_q2`: the planner compared the WHERE range with each partition's bounds and removed Q1 and Q3 entirely. Remove the WHERE clause and run again: you get an `Append` over all three partitions.",
    },
    {
      id: "runtime-pruning",
      title: "Run-time pruning when the value is not known while planning",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE orders_by_status (id int, status text NOT NULL, ordered_at date)
  PARTITION BY LIST (status);
CREATE TABLE obs_open      PARTITION OF orders_by_status FOR VALUES IN ('pending', 'paid', 'shipped');
CREATE TABLE obs_done      PARTITION OF orders_by_status FOR VALUES IN ('delivered');
CREATE TABLE obs_cancelled PARTITION OF orders_by_status FOR VALUES IN ('cancelled');
INSERT INTO orders_by_status SELECT id, status, ordered_at FROM orders;

-- The status comes from a subquery, so the planner cannot prune; the executor does.
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT * FROM orders_by_status
WHERE status = (SELECT 'paid');`,
      explanation: "All three partitions appear in the plan, but two are marked `(never executed)`: once the InitPlan produced `'paid'`, the executor skipped the partitions that cannot hold it. Prepared statements with generic plans (`WHERE ordered_at = $1`) benefit in the same way.",
    },
    {
      id: "row-movement",
      title: "Updating the partition key moves the row",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE orders_by_status (id int, status text NOT NULL)
  PARTITION BY LIST (status);
CREATE TABLE obs_open PARTITION OF orders_by_status FOR VALUES IN ('pending', 'paid', 'shipped');
CREATE TABLE obs_done PARTITION OF orders_by_status FOR VALUES IN ('delivered', 'cancelled');
INSERT INTO orders_by_status SELECT id, status FROM orders;

UPDATE orders_by_status SET status = 'delivered' WHERE id = 5;   -- shipped → delivered

SELECT id, status, tableoid::regclass::text AS lives_in
FROM orders_by_status WHERE id = 5;`,
      explanation: "Order 5 now lives in `obs_done`. Since PostgreSQL 11 the UPDATE deletes the row from the old partition and inserts it into the new one. This is more expensive than an in-place update, so a partition key that changes often (like a status) is usually a poor choice for very hot tables; a time key that never changes is ideal.",
    },
    {
      id: "attach-detach",
      title: "Real-world: monthly retention with detach and a fast attach",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE audit_log (at date NOT NULL, actor text, action text) PARTITION BY RANGE (at);
CREATE TABLE audit_log_2024_08 PARTITION OF audit_log FOR VALUES FROM ('2024-08-01') TO ('2024-09-01');
CREATE TABLE audit_log_2024_09 PARTITION OF audit_log FOR VALUES FROM ('2024-09-01') TO ('2024-10-01');
INSERT INTO audit_log VALUES ('2024-08-03', 'ana', 'login'), ('2024-09-14', 'raj', 'export');

-- 1. Prepare next month's data in a standalone table (bulk load, build indexes ...)
CREATE TABLE audit_log_2024_10 (LIKE audit_log INCLUDING ALL);
INSERT INTO audit_log_2024_10 VALUES ('2024-10-02', 'ana', 'logout');
-- 2. A CHECK matching the bounds lets ATTACH skip the validation scan
ALTER TABLE audit_log_2024_10 ADD CONSTRAINT bounds
  CHECK (at >= '2024-10-01' AND at < '2024-11-01');
ALTER TABLE audit_log ATTACH PARTITION audit_log_2024_10
  FOR VALUES FROM ('2024-10-01') TO ('2024-11-01');

-- 3. Retire the oldest month: detach (keep as archive) or drop
ALTER TABLE audit_log DETACH PARTITION audit_log_2024_08;

SELECT tableoid::regclass::text AS partition, at::text, actor, action
FROM audit_log ORDER BY at;`,
      explanation: "The parent now covers September and October only, and August still exists as a plain table (`audit_log_2024_08`) ready to be dumped to cold storage and dropped. In production a scheduled job (or `pg_partman`) creates partitions several periods ahead and detaches or drops expired ones, so no insert ever lands outside a partition.",
    },
  ],

  internals: `### What the planner does with partitions

Partition bounds are stored in \`pg_class.relpartbound\` and loaded into a sorted **partition descriptor** per parent. Plan-time pruning turns WHERE clauses on the key into a set of matching partition indexes by binary search over that descriptor, so even thousands of partitions are pruned quickly. Before PostgreSQL 12, pruning happened after the planner had already opened and built paths for every partition, which made planning slow with many partitions; modern versions prune first and only lock and plan surviving partitions.

### Run-time pruning

When the key is compared to a parameter or subquery result, the executor runs pruning steps at **executor startup** (parameters of a generic plan) or **during execution** (values from InitPlans or the outer side of a nested loop). EXPLAIN ANALYZE shows pruned children as \`(never executed)\` or a \`Subplans Removed: N\` line.

### Cross-partition operations

Each partition is a real heap with its own visibility map, free space map, indexes and statistics, vacuumed independently. \`enable_partitionwise_join\` and \`enable_partitionwise_aggregate\` (both **off** by default because they increase planning cost) let joins and aggregates between identically partitioned tables run partition by partition. Too many partitions still costs memory per backend (relation cache entries, locks for queries that touch many partitions), so prefer hundreds to tens of thousands.`,

  mistakes: [
    {
      title: "Queries that do not filter on the partition key",
      explanation: "Partitioning only speeds up queries that constrain the key. A lookup by `user_id` on a table partitioned by month scans every partition's index (an Append of 60 index scans instead of one). Choose the key from the dominant access pattern, and keep secondary lookups indexed.",
      wrong: {
        language: "sql",
        code: `-- partitioned by created_at, but the hot query never mentions it
SELECT * FROM events WHERE user_id = 42 ORDER BY created_at DESC LIMIT 20;`,
      },
      right: {
        language: "sql",
        code: `-- bound the time range so pruning can kick in
SELECT * FROM events
WHERE user_id = 42 AND created_at >= now() - interval '30 days'
ORDER BY created_at DESC LIMIT 20;`,
      },
    },
    {
      title: "Expecting a primary key on id alone",
      explanation: "Uniqueness is enforced per partition, so PostgreSQL rejects a primary key or unique constraint that does not include all partition key columns (`unique constraint on partitioned table must include all partitioning columns`).",
      wrong: { language: "sql", code: "CREATE TABLE logs (id bigint PRIMARY KEY, at timestamptz NOT NULL) PARTITION BY RANGE (at);" },
      right: { language: "sql", code: "CREATE TABLE logs (id bigint, at timestamptz NOT NULL, PRIMARY KEY (id, at)) PARTITION BY RANGE (at);" },
    },
    {
      title: "Deleting old data instead of dropping partitions",
      explanation: "`DELETE FROM logs WHERE at < '2024-01-01'` on a partitioned table works, but throws away the main benefit: it creates dead tuples, WAL and bloat. Detach or drop whole partitions; align partition boundaries with the retention period so that is always possible.",
    },
    {
      title: "Partitioning a table that is not big",
      explanation: "A 5 GB table with good indexes is usually faster unpartitioned: every query pays planning overhead and multi-partition scans lose the single-index ordering. Consider partitioning when a table reaches hundreds of GB, when retention requires removing large time slices, or when maintenance windows are no longer met.",
    },
  ],

  bestPractices: [
    "Choose the partition key from the most common filter and the retention unit; usually an immutable creation timestamp.",
    "Create partitions ahead of time with a scheduled job or `pg_partman`, and alert if rows ever land in the DEFAULT partition.",
    "Use `DETACH PARTITION CONCURRENTLY` and `DROP TABLE` for retention instead of DELETE.",
    "Bulk-load into a standalone table, add a CHECK matching the bounds, then ATTACH to avoid a validation scan.",
    "Verify pruning with EXPLAIN on real queries, including prepared statements with parameters.",
    "Keep the partition count moderate (hundreds, not hundreds of thousands) and ANALYZE the parent table periodically.",
  ],

  interview: [
    {
      question: "When would you partition a PostgreSQL table, and how would you choose the key?",
      answer: "When a table is very large and growing (hundreds of GB or more), when old data must be removed regularly, or when vacuum and index maintenance no longer fit. The key should match the dominant filter and the retention unit, typically an immutable timestamp with range partitioning by day or month. List partitioning fits natural groupings like region; hash partitioning spreads load evenly when no range key exists. I would confirm with EXPLAIN that the main queries prune.",
      level: "advanced",
    },
    {
      question: "What is partition pruning and when can it fail to happen?",
      answer: "Pruning removes partitions that cannot contain matching rows, using WHERE conditions on the partition key: at plan time for constants, at executor startup or during execution for parameters and subquery values. It fails when the query does not reference the key, when the key is wrapped in an expression that does not match the partition expression (e.g. `date_trunc('day', at) = …` on a table partitioned by `at`), or when `enable_partition_pruning` is off.",
      level: "advanced",
    },
    {
      question: "Why must a unique constraint on a partitioned table include the partition key?",
      answer: "Each partition has its own indexes, and PostgreSQL has no global index spanning partitions. Uniqueness is therefore only enforceable within a partition. If the constraint includes the partition key, any two equal key tuples necessarily land in the same partition, so per-partition uniqueness implies global uniqueness.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "quarterly-partitions",
      title: "Partition orders by quarter",
      difficulty: "medium",
      language: "sql",
      prompt: `Create \`order_history (id int, customer_id int, status text, ordered_at date NOT NULL)\`, **range-partitioned** on \`ordered_at\` into three quarters of 2024: \`order_history_q1\` (Jan–Mar), \`order_history_q2\` (Apr–Jun) and \`order_history_q3\` (Jul–Sep). Copy every row from \`orders\` into it, then return each partition's name and row count:

\`\`\`text
partition         | row_count
order_history_q1  | ...
\`\`\``,
      requirements: ["Use PARTITION BY RANGE (ordered_at)", "Bounds must not overlap and must cover all 2024 Q1–Q3 dates", "Return columns partition (text) and row_count, ordered by partition"],
      starter: `CREATE TABLE order_history (
  id          int,
  customer_id int,
  status      text,
  ordered_at  date NOT NULL
) PARTITION BY RANGE (ordered_at);

-- create the three partitions here

INSERT INTO order_history SELECT id, customer_id, status, ordered_at FROM orders;

SELECT tableoid::regclass::text AS partition, count(*) AS row_count
FROM order_history
GROUP BY 1
ORDER BY 1;
`,
      hints: [
        "Running the starter fails with `no partition of relation \"order_history\" found for row`: the parent stores nothing itself.",
        "Range bounds are inclusive FROM and exclusive TO, so Q1 is `FROM ('2024-01-01') TO ('2024-04-01')`.",
        "`CREATE TABLE order_history_q2 PARTITION OF order_history FOR VALUES FROM ('2024-04-01') TO ('2024-07-01');`",
      ],
      tests: [
        {
          description: "rows are routed to the right quarter",
          orderMatters: true,
          expected: [
            { partition: "order_history_q1", row_count: 7 },
            { partition: "order_history_q2", row_count: 6 },
            { partition: "order_history_q3", row_count: 7 },
          ],
        },
        {
          description: "all 20 orders are stored",
          expected: [
            { partition: "order_history_q1", row_count: 7 },
            { partition: "order_history_q2", row_count: 6 },
            { partition: "order_history_q3", row_count: 7 },
          ],
        },
      ],
      solution: `CREATE TABLE order_history (
  id          int,
  customer_id int,
  status      text,
  ordered_at  date NOT NULL
) PARTITION BY RANGE (ordered_at);

CREATE TABLE order_history_q1 PARTITION OF order_history FOR VALUES FROM ('2024-01-01') TO ('2024-04-01');
CREATE TABLE order_history_q2 PARTITION OF order_history FOR VALUES FROM ('2024-04-01') TO ('2024-07-01');
CREATE TABLE order_history_q3 PARTITION OF order_history FOR VALUES FROM ('2024-07-01') TO ('2024-10-01');

INSERT INTO order_history SELECT id, customer_id, status, ordered_at FROM orders;

SELECT tableoid::regclass::text AS partition, count(*) AS row_count
FROM order_history
GROUP BY 1
ORDER BY 1;`,
      explanation: "Each TO bound equals the next FROM bound, so there are no gaps or overlaps (`2024-03-31` goes to Q1, `2024-04-01` to Q2). `tableoid` is a system column holding the OID of the physical table a row came from; casting it to `regclass` shows the partition name.",
    },
    {
      kind: "code",
      id: "archive-cancelled",
      title: "Archive a list partition",
      difficulty: "hard",
      language: "sql",
      prompt: `The starter creates \`orders_by_status\`, list-partitioned into \`obs_open\` (pending, paid, shipped), \`obs_done\` (delivered) and \`obs_cancelled\` (cancelled), and loads all orders. Cancelled orders must be archived: remove them from \`orders_by_status\` **without running DELETE**, keeping them in a table named \`obs_cancelled\`. Return one row with \`parent_rows\` (rows still in orders_by_status) and \`archived_rows\` (rows in obs_cancelled).`,
      requirements: ["Do not use DELETE", "obs_cancelled must still exist and hold the cancelled orders", "Return a single row with parent_rows and archived_rows"],
      starter: `CREATE TABLE orders_by_status (id int, status text NOT NULL, ordered_at date)
  PARTITION BY LIST (status);
CREATE TABLE obs_open      PARTITION OF orders_by_status FOR VALUES IN ('pending', 'paid', 'shipped');
CREATE TABLE obs_done      PARTITION OF orders_by_status FOR VALUES IN ('delivered');
CREATE TABLE obs_cancelled PARTITION OF orders_by_status FOR VALUES IN ('cancelled');
INSERT INTO orders_by_status SELECT id, status, ordered_at FROM orders;

-- archive the cancelled orders here

SELECT (SELECT count(*) FROM orders_by_status) AS parent_rows,
       (SELECT count(*) FROM obs_cancelled)    AS archived_rows;
`,
      hints: [
        "A partition can be turned back into an ordinary standalone table.",
        "`ALTER TABLE orders_by_status DETACH PARTITION obs_cancelled;`",
      ],
      tests: [
        { description: "cancelled orders leave the parent but are kept", expected: [{ parent_rows: 18, archived_rows: 2 }] },
        { description: "single result row", orderMatters: true, expected: [{ parent_rows: 18, archived_rows: 2 }] },
      ],
      solution: `CREATE TABLE orders_by_status (id int, status text NOT NULL, ordered_at date)
  PARTITION BY LIST (status);
CREATE TABLE obs_open      PARTITION OF orders_by_status FOR VALUES IN ('pending', 'paid', 'shipped');
CREATE TABLE obs_done      PARTITION OF orders_by_status FOR VALUES IN ('delivered');
CREATE TABLE obs_cancelled PARTITION OF orders_by_status FOR VALUES IN ('cancelled');
INSERT INTO orders_by_status SELECT id, status, ordered_at FROM orders;

ALTER TABLE orders_by_status DETACH PARTITION obs_cancelled;

SELECT (SELECT count(*) FROM orders_by_status) AS parent_rows,
       (SELECT count(*) FROM obs_cancelled)    AS archived_rows;`,
      explanation: "DETACH PARTITION is a catalog change: no rows are rewritten, no dead tuples are created, and the data stays in `obs_cancelled` as a normal table that can be dumped and dropped later. On a busy production table use `DETACH PARTITION … CONCURRENTLY` (outside a transaction block) to avoid an ACCESS EXCLUSIVE lock on the parent. Note that after detaching, inserting a new cancelled order into the parent fails unless a new partition or DEFAULT exists.",
    },
  ],

  quiz: [
    {
      id: "q-part-bounds",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A partition is created `FOR VALUES FROM ('2024-01-01') TO ('2024-02-01')`. Where does a row with `2024-02-01` go?",
      options: ["Into this partition", "Into the partition whose range starts at 2024-02-01 (or DEFAULT, or an error)", "Into both partitions", "It is silently dropped"],
      answer: 1,
      explanation: "Range bounds are inclusive at FROM and exclusive at TO, so consecutive monthly partitions share boundary values without overlapping.",
    },
    {
      id: "q-part-pk",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "`CREATE TABLE logs (id bigint PRIMARY KEY, at timestamptz NOT NULL) PARTITION BY RANGE (at);` succeeds.",
      answer: false,
      explanation: "A primary key on a partitioned table must include all partition key columns, because uniqueness is enforced per partition. Use `PRIMARY KEY (id, at)`.",
    },
    {
      id: "q-part-retention",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An events table partitioned by month keeps 13 months. What is the best way to remove the oldest month each month?",
      options: ["DELETE FROM events WHERE created_at < …, then VACUUM FULL", "DETACH PARTITION (CONCURRENTLY) then archive/DROP TABLE the old partition", "TRUNCATE events", "UPDATE the rows to mark them deleted"],
      answer: 1,
      explanation: "Detaching and dropping a partition is a metadata operation that frees disk immediately and creates no dead tuples or index bloat.",
      optionNotes: ["Works, but creates massive WAL, bloat and a full table rewrite with an exclusive lock.", null, "Removes everything, not just one month.", "Leaves the data and adds more dead tuples."],
    },
    {
      id: "q-part-never-executed",
      format: "text",
      category: "output",
      difficulty: "hard",
      prompt: "In EXPLAIN ANALYZE output of a partitioned query, what two-word marker shows that a partition was skipped by run-time pruning? (in parentheses in the plan)",
      accepted: ["never executed", "(never executed)"],
      explanation: "Partitions pruned during execution still appear in the plan, marked `(never executed)`. Partitions pruned at executor startup are summarised as `Subplans Removed: N`.",
    },
    {
      id: "q-part-hash",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about HASH partitioning are true?",
      options: ["It spreads rows roughly evenly across partitions", "It makes dropping old data by date easy", "It can prune on equality conditions on the key", "It requires specifying MODULUS and REMAINDER"],
      answers: [0, 2, 3],
      explanation: "Hash partitioning balances data and prunes on `key = value`, but rows of every age are in every partition, so it does not help time-based retention.",
    },
  ],

  recap: [
    "A partitioned table is a routing layer over physical partitions; it stores no rows itself.",
    "RANGE suits time series and retention, LIST suits explicit groupings, HASH spreads load evenly.",
    "Pruning (plan-time and run-time) only helps queries that filter on the partition key.",
    "Unique constraints must include the partition key; indexes are created per partition.",
    "Manage partitions ahead of time; retire data with DETACH/DROP instead of DELETE.",
  ],

  flashcards: [
    { id: "fc-part-range", kind: "syntax", front: "Create a monthly range partition", back: "`CREATE TABLE m_2024_01 PARTITION OF m FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');`" },
    { id: "fc-part-pruning", kind: "definition", front: "Partition pruning", back: "Skipping partitions whose bounds cannot match the query's conditions on the partition key, at plan time or at run time." },
    { id: "fc-part-tableoid", kind: "syntax", front: "See which partition holds each row", back: "`SELECT tableoid::regclass, * FROM parent;`" },
    { id: "fc-part-unique", kind: "mistake", front: "Why is `PRIMARY KEY (id)` rejected on a table partitioned by `at`?", back: "There are no global indexes; uniqueness is per partition, so the key must include the partition column: `PRIMARY KEY (id, at)`." },
    { id: "fc-part-attach", kind: "concept", front: "How to ATTACH a big partition without a validation scan", back: "Add a CHECK constraint matching the partition bounds to the table first; PostgreSQL uses it as proof and skips the scan." },
  ],

  references: [
    { label: "PostgreSQL: Table Partitioning", url: "https://www.postgresql.org/docs/current/ddl-partitioning.html" },
    { label: "PostgreSQL: CREATE TABLE … PARTITION OF", url: "https://www.postgresql.org/docs/current/sql-createtable.html" },
    { label: "PostgreSQL: ALTER TABLE (ATTACH/DETACH PARTITION)", url: "https://www.postgresql.org/docs/current/sql-altertable.html" },
  ],
};

export default partitioning;
