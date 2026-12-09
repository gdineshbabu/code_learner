import type { Lesson, Module } from "@/types/content";

/** Shared setup used by several runnable examples and exercises: 50,000 synthetic events. */
const EVENTS_SETUP = `CREATE TABLE events (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    integer     NOT NULL,
  kind       text        NOT NULL,
  created_at timestamptz NOT NULL
);
INSERT INTO events (user_id, kind, created_at)
SELECT (g % 5000) + 1,
       (ARRAY['view', 'click', 'purchase', 'signup'])[(g % 4) + 1],
       TIMESTAMPTZ '2024-01-01' + g * INTERVAL '1 minute'
FROM generate_series(1, 50000) AS g;`;

/** Helper that returns the EXPLAIN output of a query as one text value. */
const PLAN_OF = `CREATE FUNCTION plan_of(q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE line text; result text := '';
BEGIN
  FOR line IN EXECUTE 'EXPLAIN ' || q LOOP
    result := result || line || E'\\n';
  END LOOP;
  RETURN result;
END $$;`;

/* -------------------------------------------------------------------------- */
/* Lesson 1: Indexes and B-trees                                               */
/* -------------------------------------------------------------------------- */

const indexesAndBtrees: Lesson = {
  slug: "indexes-and-btrees",
  title: "Indexes: B-trees, Composite, Partial and Expression Indexes",
  level: "advanced",
  minutes: 45,
  summary: "How B-tree indexes find rows in a handful of page reads, how to design composite indexes (column order, leftmost prefix), when partial, expression, covering and non-B-tree indexes help, and what every index costs on writes.",
  objectives: [
    "Explain how a B-tree index turns a full table scan into a few page reads",
    "Design composite indexes with the right column order for a query",
    "Use unique, partial, expression and covering (INCLUDE) indexes",
    "Choose between B-tree, Hash, GIN, GiST, SP-GiST and BRIN",
    "Weigh read speed against write cost, storage and lock impact",
  ],
  keyConcepts: ["B-tree", "Fan-out and tree height", "Leftmost prefix rule", "Composite index", "Partial index", "Expression index", "Covering index (INCLUDE)", "Index-only scan", "GIN / GiST / BRIN", "CREATE INDEX CONCURRENTLY"],

  what: `An **index** is a separate data structure that maps values of one or more columns to the physical locations (**TIDs**: page number + item number) of the rows that contain them. It is like the index at the back of a book: instead of reading every page to find "MVCC", you look it up and jump straight to the right pages.

PostgreSQL's default index type is the **B-tree** (balanced tree), which keeps keys **sorted** and supports \`=\`, \`<\`, \`<=\`, \`>\`, \`>=\`, \`BETWEEN\`, \`IN\`, \`IS NULL\`, prefix \`LIKE 'abc%'\` (with the right collation/operator class) and \`ORDER BY\`. Other index types (GIN, GiST, BRIN, Hash, SP-GiST) handle full-text search, JSONB, arrays, geometry, ranges and huge append-only tables.

Primary keys and unique constraints automatically create a unique B-tree index. **Foreign keys do not.**`,

  why: `Without an index, finding the 10 events of one user among 50 million means reading every page of the table: a **sequential scan** that takes seconds and evicts useful data from cache. With a B-tree on \`user_id\`, PostgreSQL reads about four index pages plus the ten heap pages it needs: milliseconds.

Indexes are the single most effective performance tool in a relational database, and also a common source of problems: missing indexes on foreign keys make joins and cascading deletes slow; too many indexes slow down every INSERT and UPDATE and bloat storage; a composite index with the wrong column order is never used. Designing indexes from your actual query patterns is a core backend skill.`,

  how: `A B-tree is made of 8 kB pages arranged in levels:

1. **Leaf pages** hold sorted (key, TID) entries and are linked to their neighbours left and right, so range scans just walk along the leaves.
2. **Internal pages** hold separator keys and pointers to child pages.
3. The **root** page is the entry point.

Because each page holds hundreds of keys (the **fan-out**), the tree is very shallow: with ~300 keys per page, 3 levels cover 27 million rows and 4 levels cover 8 billion. A lookup descends from the root to a leaf (3–4 page reads, usually cached), then fetches the matching heap rows.

The tree stays balanced: when a leaf is full, it **splits** into two and a new separator is pushed into the parent; splits propagate upwards and, rarely, create a new root. All leaves are always at the same depth. PostgreSQL's implementation (Lehman–Yao) adds right-links and "high keys" so concurrent readers never block on splits.`,

  subtopics: [
    {
      title: "Creating and inspecting indexes",
      body: `\`CREATE INDEX name ON table (column)\` builds a B-tree. \`pg_indexes\` (or \`\\d table\` in psql) lists indexes and their definitions. Index names should describe the table and columns: \`orders_customer_id_idx\`.

Building an index reads the whole table and sorts it. A plain \`CREATE INDEX\` takes a \`SHARE\` lock that **blocks writes** for the duration. In production use \`CREATE INDEX CONCURRENTLY\`, which allows writes but takes longer, cannot run inside a transaction block, and leaves an \`INVALID\` index behind if it fails (drop it and retry).`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE INDEX orders_customer_id_idx ON orders (customer_id);

SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'orders'
ORDER BY indexname;`,
      },
    },
    {
      title: "Composite indexes and the leftmost-prefix rule",
      body: `A **composite** (multi-column) B-tree on \`(user_id, created_at)\` is sorted by \`user_id\` first, then by \`created_at\` within each user, like a phone book sorted by surname then first name. Consequences:

- \`WHERE user_id = 7\` can use it (leftmost column).
- \`WHERE user_id = 7 AND created_at > '2024-01-10'\` uses it perfectly: jump to user 7, then scan a contiguous range.
- \`WHERE created_at > '2024-01-10'\` alone generally cannot use it efficiently: matching rows are scattered across every user. (PostgreSQL 18 added *skip scan*, which can help when the leading column has few distinct values.)

**Column order rule of thumb:** equality columns first, then the range or sort column. An index on \`(user_id, created_at)\` also serves \`WHERE user_id = 7 ORDER BY created_at DESC LIMIT 10\` without a sort.`,
    },
    {
      title: "Unique, partial and expression indexes",
      body: `- **Unique index**: enforces uniqueness (that is how UNIQUE and PRIMARY KEY are implemented).
- **Partial index**: indexes only rows matching a predicate: \`CREATE INDEX … ON orders (ordered_at) WHERE status IN ('pending', 'paid')\`. Smaller, cheaper to maintain, and usable when the query's WHERE implies the predicate. Great for "hot" subsets (open orders, unprocessed jobs) and for partial uniqueness (\`UNIQUE (email) WHERE deleted_at IS NULL\`).
- **Expression index**: indexes a computed value: \`CREATE INDEX … ON customers (lower(email))\`. The query must use the *same expression* (\`WHERE lower(email) = $1\`). The function must be IMMUTABLE.`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE UNIQUE INDEX customers_email_lower_key ON customers (lower(email));

-- Rejected: same email in different case
INSERT INTO customers (id, name, email, city, country, signup_date)
VALUES (99, 'Dup', 'AVA@example.com', 'X', 'UK', '2024-10-01')
ON CONFLICT DO NOTHING;

SELECT count(*) AS customers FROM customers;  -- still 12`,
      },
    },
    {
      title: "Covering indexes and index-only scans",
      body: `If every column a query needs is in the index, PostgreSQL can answer from the index alone: an **Index Only Scan**. Because index entries carry no visibility information (MVCC), it checks the table's **visibility map**: for pages marked all-visible (set by VACUUM) it skips the heap; otherwise it fetches the heap tuple anyway (\`Heap Fetches\` in EXPLAIN ANALYZE).

\`INCLUDE\` adds non-key payload columns to the leaf entries without affecting ordering or uniqueness: \`CREATE UNIQUE INDEX … ON orders (id) INCLUDE (status)\`.`,
    },
    {
      title: "Beyond B-trees: GIN, GiST, SP-GiST, BRIN and Hash",
      body: `| Type | Good for | Example |
|---|---|---|
| B-tree | Equality, ranges, sorting on scalar values | \`(customer_id)\`, \`(created_at)\` |
| Hash | Equality only (rarely better than B-tree) | \`USING hash (token)\` |
| GIN | "Contains" queries on composite values: JSONB, arrays, full-text \`tsvector\`, trigram | \`USING gin (attributes)\` |
| GiST | Overlap / nearest-neighbour: geometry (PostGIS), ranges, exclusion constraints | \`USING gist (during)\` |
| SP-GiST | Space-partitioned data: IP addresses, quadtrees, text prefixes | \`USING spgist (ip)\` |
| BRIN | Huge tables whose values correlate with physical order (append-only timestamps) | \`USING brin (created_at)\` |

A BRIN index stores only the min/max per block range (128 pages by default), so it is tiny (kilobytes for a terabyte table) but only useful when data is physically clustered by that column.`,
    },
    {
      title: "The cost of indexes",
      body: `Every index must be updated on INSERT, on DELETE (eventually, by vacuum) and on UPDATE of an indexed column. Five indexes means roughly six writes per inserted row, more WAL, more replication traffic, more vacuum work and more memory pressure.

PostgreSQL's **HOT (heap-only tuple) updates** avoid touching indexes when no indexed column changes and the new row version fits on the same page, which is one more reason not to index columns that change frequently. Find unused indexes with \`pg_stat_user_indexes.idx_scan = 0\` (after a representative period) and drop them.`,
    },
  ],

  syntax: {
    body: "Index creation syntax:",
    code: {
      language: "sql",
      code: `CREATE [UNIQUE] INDEX [CONCURRENTLY] [IF NOT EXISTS] name
  ON table [USING btree | hash | gin | gist | spgist | brin]
  (column_or_expression [ASC | DESC] [NULLS FIRST | LAST], ...)
  [INCLUDE (payload_column, ...)]
  [WHERE predicate];

DROP INDEX [CONCURRENTLY] [IF EXISTS] name;
REINDEX INDEX [CONCURRENTLY] name;`,
    },
  },

  examples: [
    {
      id: "seq-vs-index",
      title: "Before and after an index",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `${EVENTS_SETUP}
ANALYZE events;

EXPLAIN SELECT * FROM events WHERE user_id = 42;   -- Seq Scan, Filter

CREATE INDEX events_user_idx ON events (user_id);

EXPLAIN SELECT * FROM events WHERE user_id = 42;   -- uses events_user_idx`,
      explanation: "The playground shows only the last result: a Bitmap Heap Scan driven by a Bitmap Index Scan on `events_user_idx`, estimated at about 40 cost units versus about 1,000 for the sequential scan. Run the first EXPLAIN alone to see `Seq Scan on events … Filter: (user_id = 42)`, which reads all 417 pages and discards 49,990 rows.",
    },
    {
      id: "composite-order",
      title: "Composite index: column order matters",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `${EVENTS_SETUP}
CREATE INDEX events_user_created_idx ON events (user_id, created_at);
ANALYZE events;

-- Uses both columns of the index: equality on the leading column, range on the second
EXPLAIN SELECT * FROM events
WHERE user_id = 7 AND created_at > '2024-01-10';`,
      explanation: "The Index Cond contains both `user_id = 7` and the `created_at` range, so PostgreSQL jumps to user 7's section of the index and reads only the matching contiguous entries (about 7 rows). Swap the condition to only `created_at > '2024-01-30'` and the planner falls back to a Seq Scan: the leading column is not constrained.",
    },
    {
      id: "expression-index",
      title: "Expression index for case-insensitive lookups",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `${EVENTS_SETUP}
CREATE INDEX events_kind_lower_idx ON events (lower(kind));
ANALYZE events;

EXPLAIN SELECT count(*) FROM events WHERE lower(kind) = 'signup' AND user_id > 4990;`,
      explanation: "The index stores `lower(kind)` values, so a query using exactly `lower(kind)` can use it. Here the planner even combines it with another index via a BitmapAnd if one exists. A query on `kind = 'signup'` (without lower) would not use this index, and `lower(kind) LIKE '%up'` could not either.",
    },
    {
      id: "partial-index",
      title: "Partial index for a hot subset",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `${EVENTS_SETUP}
CREATE INDEX events_purchases_idx ON events (created_at) WHERE kind = 'purchase';
ANALYZE events;

EXPLAIN SELECT * FROM events
WHERE kind = 'purchase' AND created_at > '2024-02-03';

-- Size comparison: the partial index covers only a quarter of the rows
SELECT pg_size_pretty(pg_relation_size('events_purchases_idx')) AS partial_index_size;`,
      explanation: "Only purchase events are indexed, so the index is roughly a quarter of the size of a full index on created_at. The planner uses it because the query's `kind = 'purchase'` matches the index predicate. Queues and soft-deleted tables use the same trick: `WHERE processed_at IS NULL` or `WHERE deleted_at IS NULL`.",
    },
    {
      id: "fk-index-real-world",
      title: "Real-world: indexing foreign keys for joins and deletes",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `-- Which foreign key columns have no index starting with them?
SELECT c.conrelid::regclass AS table_name,
       a.attname            AS fk_column
FROM pg_constraint c
JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
WHERE c.contype = 'f'
  AND NOT EXISTS (
    SELECT 1 FROM pg_index i
    WHERE i.indrelid = c.conrelid AND i.indkey[0] = c.conkey[1]
  )
ORDER BY 1, 2;`,
      explanation: "Every referencing column listed here causes a sequential scan when you join from the parent or delete a parent row (PostgreSQL must check for referencing rows). `order_items.order_id` is missing because it leads the composite primary key. In production, run this audit and add indexes such as `orders(customer_id)` and `order_items(product_id)`.",
    },
  ],

  visualization: {
    id: "db-index-btree",
    caption: "Insert keys and watch leaf pages fill and split, pushing separator keys into the parent. Then search for a key and count the pages visited from root to leaf: that count, not the table size, determines lookup cost.",
  },

  internals: `### Page layout

Each B-tree page is 8 kB: a header, an array of line pointers, and index tuples (key + 6-byte heap TID). Leaf pages have left/right sibling links and a **high key**, the upper bound for keys on that page. Internal pages store separators that are often **suffix-truncated** (only enough of the key to distinguish children), increasing fan-out.

### Since PostgreSQL 13 and later

- **Deduplication** (PG 13): repeated keys are stored once with a posting list of TIDs, making indexes on low-cardinality columns much smaller.
- **Bottom-up deletion** (PG 14): before splitting a page because of version churn from non-HOT updates, PostgreSQL removes index entries pointing to dead tuples, reducing bloat.
- **Skip scan** (PG 18): a composite index can be used even when the leading column is not constrained, by "skipping" through its distinct values; effective only when the leading column has few distinct values.

### Bitmap scans

When an index matches many rows scattered across the table, fetching them one at a time in index order would hit the same pages repeatedly and randomly. A **Bitmap Index Scan** first collects all matching TIDs into a bitmap (one bit per page if memory runs short: *lossy*), then a **Bitmap Heap Scan** reads the pages in physical order, rechecking the condition (\`Recheck Cond\`). Bitmaps from several indexes can be combined with BitmapAnd / BitmapOr.`,

  mistakes: [
    {
      title: "Wrong column order in a composite index",
      explanation: "An index on (created_at, user_id) cannot efficiently serve `WHERE user_id = 7 AND created_at > …`: rows for user 7 are scattered across the whole date range. Put equality columns first.",
      wrong: { language: "sql", code: `CREATE INDEX events_created_user_idx ON events (created_at, user_id);` },
      right: { language: "sql", code: `CREATE INDEX events_user_created_idx ON events (user_id, created_at);` },
    },
    {
      title: "Wrapping the indexed column in a function",
      explanation: "An index on `email` cannot be used for `WHERE lower(email) = …`, and an index on `created_at` cannot be used for `WHERE created_at::date = …`. Either create an expression index or rewrite the predicate as a range on the raw column.",
      wrong: { language: "sql", code: `SELECT * FROM events WHERE created_at::date = '2024-01-15';` },
      right: { language: "sql", code: `SELECT * FROM events\nWHERE created_at >= '2024-01-15' AND created_at < '2024-01-16';` },
    },
    {
      title: "Indexing everything",
      explanation: "Each extra index slows writes, consumes memory and disk, and adds vacuum work. Index for real query patterns, check `pg_stat_user_indexes` for unused indexes, and remove redundant ones (an index on (a) is redundant when (a, b) exists).",
    },
    {
      title: "Plain CREATE INDEX on a busy production table",
      explanation: "A plain CREATE INDEX blocks INSERT/UPDATE/DELETE until it finishes, which can take minutes. Use `CREATE INDEX CONCURRENTLY` outside a transaction and check for INVALID indexes if it fails.",
    },
  ],

  bestPractices: [
    "Design indexes from the queries you run: WHERE, JOIN and ORDER BY columns of frequent or slow queries.",
    "Index foreign key columns used in joins or cascaded deletes.",
    "In composite indexes, put equality columns first, then range/sort columns.",
    "Use partial indexes for hot subsets and expression indexes for computed lookups.",
    "Create indexes CONCURRENTLY in production and monitor `pg_stat_user_indexes` to drop unused ones.",
    "Verify every new index with EXPLAIN before and after.",
  ],

  interview: [
    {
      question: "How does a B-tree index speed up a lookup, and why is the tree so shallow?",
      answer: "Keys are kept sorted in pages arranged as a balanced tree. A lookup descends from the root through internal pages to a leaf, reading one page per level, then follows the TIDs to the heap. Each 8 kB page holds hundreds of keys (high fan-out), so even billions of rows need only 3–4 levels; lookups are O(log n) with a very large base.",
      level: "intermediate",
    },
    {
      question: "You have an index on (a, b). Which of these can use it: WHERE a = 1; WHERE b = 2; WHERE a = 1 AND b > 5; ORDER BY a, b?",
      answer: "`a = 1` yes (leftmost prefix). `a = 1 AND b > 5` yes, ideally: equality on a then range on b in one contiguous scan. `ORDER BY a, b` yes, the index provides that order. `b = 2` alone generally no (rows with b = 2 are scattered); PostgreSQL 18's skip scan can sometimes use it if `a` has few distinct values, or it may do a full index scan if that is cheaper than the table.",
      level: "intermediate",
    },
    {
      question: "Why might PostgreSQL ignore an index you created?",
      answer: "The query is not selective enough (reading most of the table sequentially is cheaper); the predicate does not match the index (function on the column, implicit cast, leading wildcard LIKE, wrong leading column); statistics are stale so estimates are wrong; the table is tiny; or the cost settings (random_page_cost) make random I/O look expensive. EXPLAIN shows which plan was chosen and the estimates behind it.",
      level: "advanced",
    },
    {
      question: "What is an index-only scan and why does it depend on VACUUM?",
      answer: "When all needed columns are in the index, PostgreSQL can skip the heap. But index entries do not carry MVCC visibility, so it consults the visibility map: pages marked all-visible (by VACUUM) need no heap visit. On a recently modified table with an outdated visibility map, an index-only scan still fetches heap tuples (Heap Fetches > 0).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "create-orders-indexes",
      title: "Create a composite and a partial index",
      difficulty: "easy",
      language: "sql",
      prompt: `Create two indexes on \`orders\`:

1. \`orders_customer_date_idx\` on \`(customer_id, ordered_at DESC)\` to serve "a customer's latest orders".
2. \`orders_open_idx\`, a **partial** index on \`ordered_at\` covering only orders whose status is \`'pending'\` or \`'paid'\`.

Then return \`indexname\` and \`indexdef\` from \`pg_indexes\` for table \`orders\`, ordered by indexname.`,
      requirements: ["Exact index names as given", "The partial index uses `WHERE status IN ('pending', 'paid')`", "Final SELECT from pg_indexes ordered by indexname"],
      starter: `-- CREATE INDEX ...
-- CREATE INDEX ...
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'orders'
ORDER BY indexname;
`,
      hints: [
        "`CREATE INDEX orders_customer_date_idx ON orders (customer_id, ordered_at DESC);`",
        "A partial index ends with a WHERE clause: `… ON orders (ordered_at) WHERE status IN ('pending', 'paid');`",
        "PostgreSQL normalises `IN (...)` to `= ANY (ARRAY[...])` in indexdef.",
      ],
      tests: [
        {
          description: "both new indexes plus the primary key exist",
          orderMatters: true,
          expected: [
            { indexname: "orders_customer_date_idx", indexdef: "CREATE INDEX orders_customer_date_idx ON public.orders USING btree (customer_id, ordered_at DESC)" },
            { indexname: "orders_open_idx", indexdef: "CREATE INDEX orders_open_idx ON public.orders USING btree (ordered_at) WHERE (status = ANY (ARRAY['pending'::text, 'paid'::text]))" },
            { indexname: "orders_pkey", indexdef: "CREATE UNIQUE INDEX orders_pkey ON public.orders USING btree (id)" },
          ],
        },
        {
          description: "three indexes in total",
          expected: [
            { indexname: "orders_customer_date_idx", indexdef: "CREATE INDEX orders_customer_date_idx ON public.orders USING btree (customer_id, ordered_at DESC)" },
            { indexname: "orders_open_idx", indexdef: "CREATE INDEX orders_open_idx ON public.orders USING btree (ordered_at) WHERE (status = ANY (ARRAY['pending'::text, 'paid'::text]))" },
            { indexname: "orders_pkey", indexdef: "CREATE UNIQUE INDEX orders_pkey ON public.orders USING btree (id)" },
          ],
        },
      ],
      solution: `CREATE INDEX orders_customer_date_idx ON orders (customer_id, ordered_at DESC);
CREATE INDEX orders_open_idx ON orders (ordered_at) WHERE status IN ('pending', 'paid');

SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'orders'
ORDER BY indexname;`,
      explanation: "The composite index stores each customer's orders newest-first, so `WHERE customer_id = $1 ORDER BY ordered_at DESC LIMIT 5` reads five leaf entries with no sort. The partial index only contains open orders, which a fulfilment dashboard queries constantly while delivered orders pile up.",
    },
    {
      kind: "code",
      id: "composite-for-query",
      title: "Index a query with equality and range",
      difficulty: "medium",
      language: "sql",
      prompt: `The starter creates 50,000 \`events\` and a helper \`plan_of(query text)\` that returns the EXPLAIN text. Create **one** index that lets this query use an index condition on **both** columns:

\`\`\`sql
SELECT * FROM events WHERE user_id = 7 AND created_at > '2024-01-10'
\`\`\`

Keep the final SELECT, which returns how many rows match and whether the plan's Index Cond covers both columns.`,
      requirements: ["Create a single B-tree index", "The plan's Index Cond must contain both the user_id equality and the created_at range"],
      starter: `${EVENTS_SETUP}
${PLAN_OF}

-- Create your index here, then refresh statistics:
ANALYZE events;

SELECT
  (SELECT count(*) FROM events WHERE user_id = 7 AND created_at > '2024-01-10') AS matching,
  plan_of('SELECT * FROM events WHERE user_id = 7 AND created_at > ''2024-01-10''')
    LIKE '%Index Cond: ((user_id = 7) AND (created_at >%' AS uses_both_columns;
`,
      hints: [
        "Which column is compared with `=` and which with `>`?",
        "Equality column first: `CREATE INDEX … ON events (user_id, created_at);`",
      ],
      tests: [
        { description: "7 rows match and the index covers both columns", expected: [{ matching: 7, uses_both_columns: true }] },
        { description: "plan check passes", expected: [{ matching: 7, uses_both_columns: true }], orderMatters: true },
      ],
      solution: `${EVENTS_SETUP}
${PLAN_OF}

CREATE INDEX events_user_created_idx ON events (user_id, created_at);
ANALYZE events;

SELECT
  (SELECT count(*) FROM events WHERE user_id = 7 AND created_at > '2024-01-10') AS matching,
  plan_of('SELECT * FROM events WHERE user_id = 7 AND created_at > ''2024-01-10''')
    LIKE '%Index Cond: ((user_id = 7) AND (created_at >%' AS uses_both_columns;`,
      explanation: "With `(user_id, created_at)`, entries for user 7 are contiguous and sorted by time, so one descent finds the first entry after 2024-01-10 and the scan stops at the end of user 7's section. An index on `(created_at, user_id)` or on `created_at` alone could only use the range, reading thousands of entries for all users.",
    },
    {
      kind: "code",
      id: "btree-levels",
      language: "javascript",
      title: "How tall is the tree?",
      difficulty: "medium",
      prompt: "Write `btreeLevels(rows, entriesPerPage)` returning the minimum number of levels a B-tree needs so that a lookup can reach any of `rows` keys, assuming every page (internal or leaf) holds `entriesPerPage` entries. One level (a single root/leaf page) holds `entriesPerPage` keys; each extra level multiplies capacity by `entriesPerPage`. Return 1 for 0 or 1 rows.",
      requirements: ["Use integer arithmetic in a loop (avoid floating-point logarithms)", "Return at least 1"],
      starter: `function btreeLevels(rows, entriesPerPage) {
  // capacity = entriesPerPage ** levels must be >= rows
}
`,
      hints: [
        "Start with `levels = 1` and `capacity = entriesPerPage`.",
        "While `capacity < rows`, multiply capacity by entriesPerPage and increment levels.",
      ],
      tests: [
        { description: "100 rows fit in one page of 100", call: "btreeLevels(100, 100)", expected: 1 },
        { description: "101 rows need two levels", call: "btreeLevels(101, 100)", expected: 2 },
        { description: "one million rows with fan-out 300", call: "btreeLevels(1000000, 300)", expected: 3 },
        { description: "one billion rows with fan-out 300", call: "btreeLevels(1000000000, 300)", expected: 4 },
        { description: "empty table", call: "btreeLevels(0, 300)", expected: 1, hidden: true },
      ],
      solution: `function btreeLevels(rows, entriesPerPage) {
  let levels = 1;
  let capacity = entriesPerPage;
  while (capacity < rows) {
    capacity *= entriesPerPage;
    levels++;
  }
  return levels;
}`,
      explanation: "Capacity grows exponentially with height: 300, 90,000, 27 million, 8.1 billion. That is why index lookups on huge tables still cost only 3–4 page reads, and why the top levels are almost always cached in shared buffers.",
    },
  ],

  quiz: [
    {
      id: "q-fk-index",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "PostgreSQL automatically creates an index on a foreign key column.",
      answer: false,
      explanation: "Only primary keys and unique constraints get automatic indexes. Index referencing columns yourself when you join on them or delete parent rows.",
    },
    {
      id: "q-composite",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Given `CREATE INDEX ON orders (customer_id, ordered_at)`, which predicates can use it efficiently? (Select all that apply)",
      options: [
        "`WHERE customer_id = 3`",
        "`WHERE customer_id = 3 AND ordered_at >= '2024-05-01'`",
        "`WHERE ordered_at >= '2024-05-01'` (alone)",
        "`WHERE customer_id = 3 ORDER BY ordered_at DESC LIMIT 1`",
      ],
      answers: [0, 1, 3],
      explanation: "The leading column must be constrained. The index also delivers ordered_at order within a customer, so ORDER BY … LIMIT needs no sort (scanned backwards for DESC).",
    },
    {
      id: "q-expression",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "There is an index on `customers(email)`. Why does `WHERE lower(email) = 'ava@example.com'` scan the whole table?",
      options: [
        "lower() is not allowed in WHERE",
        "The index stores email, not lower(email); create an expression index on lower(email)",
        "Indexes cannot be used on text columns",
        "The table needs VACUUM",
      ],
      answer: 1,
      explanation: "Indexes match expressions exactly. Use `CREATE INDEX ON customers (lower(email))` or store a normalised column.",
    },
    {
      id: "q-brin",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A 2 TB append-only `measurements` table is always queried by time range, and rows are inserted in time order. Which index is smallest while still effective?",
      options: ["B-tree on recorded_at", "BRIN on recorded_at", "GIN on recorded_at", "Hash on recorded_at"],
      answer: 1,
      explanation: "BRIN stores min/max per block range and works when values correlate with physical order, which is true for append-only time series. It is orders of magnitude smaller than a B-tree.",
    },
    {
      id: "q-cost",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the main downside of adding many indexes to a write-heavy table?",
      options: ["Reads become slower", "Every INSERT/UPDATE must maintain each index, adding I/O, WAL and vacuum work", "Indexes lock the table permanently", "Queries can only use one index"],
      answer: 1,
      explanation: "Indexes trade write cost and storage for read speed. Extra indexes also reduce HOT update opportunities.",
    },
  ],

  recap: [
    "A B-tree keeps keys sorted in a shallow, balanced tree of 8 kB pages; lookups cost a few page reads.",
    "Composite indexes follow the leftmost-prefix rule: equality columns first, then range/sort columns.",
    "Partial indexes cover hot subsets; expression indexes serve computed predicates; INCLUDE enables index-only scans.",
    "GIN (JSONB, arrays, text), GiST (ranges, geometry), BRIN (huge correlated tables) cover non-scalar needs.",
    "Indexes slow writes: index deliberately, build CONCURRENTLY, and drop unused ones.",
  ],

  flashcards: [
    { id: "fc-tid", kind: "definition", front: "What does a B-tree leaf entry contain?", back: "The key value(s) and a TID (heap page number + item offset) pointing to the row version." },
    { id: "fc-leftmost", kind: "concept", front: "Leftmost-prefix rule", back: "A composite index on (a, b, c) is efficient for predicates on a, (a, b) or (a, b, c), not b or c alone." },
    { id: "fc-partial", kind: "syntax", front: "Partial index syntax", back: "`CREATE INDEX name ON t (col) WHERE predicate;`" },
    { id: "fc-concurrently", kind: "mistake", front: "Why use CREATE INDEX CONCURRENTLY in production?", back: "Plain CREATE INDEX blocks writes for the whole build; CONCURRENTLY allows writes (but cannot run in a transaction block)." },
  ],

  references: [
    { label: "PostgreSQL docs: Indexes", url: "https://www.postgresql.org/docs/current/indexes.html" },
    { label: "PostgreSQL docs: Multicolumn Indexes", url: "https://www.postgresql.org/docs/current/indexes-multicolumn.html" },
    { label: "PostgreSQL docs: B-Tree Implementation", url: "https://www.postgresql.org/docs/current/btree.html" },
    { label: "PostgreSQL docs: CREATE INDEX", url: "https://www.postgresql.org/docs/current/sql-createindex.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Query plans and EXPLAIN ANALYZE                                   */
/* -------------------------------------------------------------------------- */

const explainAnalyze: Lesson = {
  slug: "explain-analyze",
  title: "Query Execution Plans: EXPLAIN and EXPLAIN ANALYZE",
  level: "advanced",
  minutes: 45,
  summary: "Read PostgreSQL execution plans: plan trees, cost estimates, actual rows and loops, scan types (Seq, Index, Index Only, Bitmap) and join algorithms (Nested Loop, Hash, Merge), and spot misestimates.",
  objectives: [
    "Read a plan tree from the innermost nodes outwards",
    "Interpret cost, rows and width estimates and EXPLAIN ANALYZE's actual values",
    "Explain when the planner picks Seq Scan, Index Scan, Index Only Scan or Bitmap Heap Scan",
    "Explain Nested Loop, Hash Join and Merge Join and when each wins",
    "Diagnose slow queries from estimate-versus-actual mismatches",
  ],
  keyConcepts: ["Plan tree", "Cost units", "Estimated vs actual rows", "loops", "Seq Scan", "Index Scan", "Index Only Scan", "Bitmap Heap Scan", "Nested Loop / Hash Join / Merge Join", "BUFFERS"],

  what: `A **query execution plan** is the tree of operations PostgreSQL will run to answer a query: scans that read tables, joins that combine them, and nodes that sort, aggregate or limit.

- \`EXPLAIN query\` shows the plan the **planner** chose and its **estimates**, without running the query.
- \`EXPLAIN ANALYZE query\` **runs the query** and adds the **actual** time, row counts and loops for every node.
- Options: \`BUFFERS\` (pages hit in cache / read from disk), \`VERBOSE\`, \`SETTINGS\`, \`FORMAT JSON\`, \`COSTS OFF\`, \`TIMING OFF\`.

Since PostgreSQL 18, \`EXPLAIN ANALYZE\` includes buffer statistics by default and prints actual rows with two decimals; in PostgreSQL 17 add \`BUFFERS\` explicitly. The playground's engine is newer, so you will see that format.`,

  why: `"The query is slow" is not actionable; the plan tells you **why**: a sequential scan over 50 million rows, a nested loop executed 200,000 times, a sort spilling to disk, an estimate of 1 row that turned out to be 500,000. Every performance investigation in PostgreSQL starts with \`EXPLAIN (ANALYZE, BUFFERS)\`.

Reading plans also tells you whether an index you added is used, whether a rewrite helped, and whether the planner's statistics are accurate. It is a standard topic in senior backend interviews.`,

  how: `**Planning.** For each table, the planner considers access paths (sequential scan, each usable index, bitmap combinations). For joins, it considers join orders and algorithms. It estimates the **cost** of each alternative with a model:

- \`seq_page_cost\` (1.0) per page read sequentially, \`random_page_cost\` (4.0 by default) per page read randomly,
- \`cpu_tuple_cost\`, \`cpu_index_tuple_cost\`, \`cpu_operator_cost\` per row/operator processed.

Row counts come from **statistics** collected by \`ANALYZE\` (\`pg_statistic\`, visible via \`pg_stats\`): number of rows, distinct values, most common values and frequencies, histograms, correlation. The cheapest total plan wins.

**Reading output.** Each node line shows \`(cost=startup..total rows=N width=W)\`: *startup* is the cost before the first row can be emitted, *total* the cost to return all rows, *rows* the estimated output rows, *width* the average row size in bytes. Child nodes are indented under their parent with \`->\`. Execution starts at the leaves; data flows upwards.

With ANALYZE you also get \`(actual time=first..last rows=N loops=L)\`. Times and rows are **per loop**: multiply by loops for totals.`,

  subtopics: [
    {
      title: "Scan nodes: Seq, Index, Index Only, Bitmap",
      body: `| Node | What it does | Chosen when |
|---|---|---|
| **Seq Scan** | Reads every page of the table in order, applies \`Filter\` | No usable index, or a large fraction of rows match |
| **Index Scan** | Descends the index, fetches each matching heap tuple in index order | Few rows match, or index order is needed (ORDER BY … LIMIT) |
| **Index Only Scan** | Answers from the index; checks the visibility map | All needed columns are in the index and pages are all-visible |
| **Bitmap Index Scan + Bitmap Heap Scan** | Collects matching TIDs into a bitmap, then reads heap pages in physical order (\`Recheck Cond\`) | A moderate number of rows match, or several indexes are combined (BitmapAnd/Or) |

\`Filter\` means rows were read and then discarded (look at \`Rows Removed by Filter\`); \`Index Cond\` means the index itself narrowed the search. A large "removed by filter" count often points to a missing or unusable index.`,
      code: {
        language: "sql",
        runnable: true,
        code: `${EVENTS_SETUP}
CREATE INDEX events_user_idx ON events (user_id);
ANALYZE events;

-- Selectivity decides the scan type. Try each line on its own:
-- EXPLAIN SELECT * FROM events WHERE id = 10;           -- Index Scan (1 row)
-- EXPLAIN SELECT * FROM events WHERE user_id < 300;     -- Bitmap Heap Scan (~6% of rows)
EXPLAIN SELECT * FROM events WHERE user_id < 3000;       -- Seq Scan (~60% of rows)`,
      },
    },
    {
      title: "Join nodes: Nested Loop, Hash Join, Merge Join",
      body: `- **Nested Loop**: for each row of the outer (upper) child, run the inner (lower) child. Ideal when the outer side is small and the inner side is an index lookup (\`Index Cond: (user_id = c.id)\`). Disastrous when the outer side is large and the inner is a scan; watch \`loops=\`.
- **Hash Join**: builds a hash table from the inner child (shown under a \`Hash\` node), then probes it with each outer row. Best for large unsorted equi-joins. If the hash exceeds \`work_mem\`, it splits into batches written to disk (\`Batches: 4\`).
- **Merge Join**: both children sorted on the join key (by Sort nodes or ordered index scans) are merged in one pass. Good for large inputs already sorted, and for FULL JOINs.

You can force alternatives for experiments with \`SET enable_hashjoin = off\`, \`enable_nestloop\`, \`enable_mergejoin\`, \`enable_seqscan\` (which do not forbid a plan, they make it look very expensive; since PG 18 disabled nodes are labelled \`Disabled: true\`). Never use these in production code.`,
    },
    {
      title: "Other common nodes",
      body: `- **Sort** (\`Sort Method: quicksort Memory: 25kB\` or \`external merge Disk: 4096kB\` when it spills). **Incremental Sort** reuses a partial order from an index.
- **Aggregate / HashAggregate / GroupAggregate**: GROUP BY via hashing or on sorted input.
- **Limit**: stops pulling rows early, which makes nodes with low startup cost (index scans) attractive.
- **Gather / Gather Merge**: parallel query workers.
- **Materialize**, **Memoize** (caches inner results of a nested loop for repeated keys, PG 14+), **CTE Scan**, **SubPlan / InitPlan**, **WindowAgg**, **Append** (UNION ALL, partitions).`,
    },
    {
      title: "Estimates vs actuals: finding the real problem",
      body: `The most valuable thing EXPLAIN ANALYZE shows is where **estimated rows** differ from **actual rows** by orders of magnitude. The planner chooses algorithms based on estimates, so a bad estimate leads to a bad plan: a nested loop chosen for "1 row" that actually runs 100,000 times.

Common causes: stale statistics (run \`ANALYZE\`), correlated columns the planner assumes independent (fix with \`CREATE STATISTICS … (dependencies)\`), functions on columns, skewed data beyond the most-common-values list (raise \`default_statistics_target\` or per-column statistics target), and tables that were never analysed (estimates based on page count only).`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- customers has never been ANALYZEd: the estimate is a default guess
EXPLAIN ANALYZE SELECT * FROM customers WHERE country = 'UK';
-- compare "rows=" in the estimate (cost=...) with "rows=" in (actual ...)`,
      },
    },
    {
      title: "EXPLAIN options and safe use",
      body: `\`EXPLAIN (ANALYZE, BUFFERS, VERBOSE, SETTINGS, WAL, FORMAT JSON)\`:

- **BUFFERS**: \`shared hit\` (pages found in PostgreSQL's cache), \`read\` (fetched from the OS/disk), \`dirtied\`, \`written\`, and \`temp\` for spills. I/O is usually what makes queries slow.
- **FORMAT JSON**: machine-readable; paste into visualisers such as explain.dalibo.com.
- **TIMING OFF**: lower overhead on queries with many rows (timing calls are not free).

> [!WARNING]
> EXPLAIN ANALYZE **executes** the statement. For UPDATE/DELETE/INSERT wrap it in \`BEGIN; EXPLAIN ANALYZE …; ROLLBACK;\` so the changes are discarded.`,
    },
  ],

  syntax: {
    body: "EXPLAIN syntax and anatomy of a node line:",
    code: {
      language: "text",
      code: `EXPLAIN [ ( option [, ...] ) ] statement
  options: ANALYZE, VERBOSE, COSTS, SETTINGS, BUFFERS, WAL, TIMING, SUMMARY, FORMAT { TEXT | JSON | YAML | XML }

Hash Join  (cost=19.23..1067.59 rows=4100 width=32) (actual time=0.1..9.8 rows=4800 loops=1)
  │           │       │        │         │                   │       │         │        └ times this node ran
  │           │       │        │         │                   │       │         └ actual rows per loop
  │           │       │        │         │                   └ ms to first row .. ms to last row (per loop)
  │           │       │        │         └ estimated average row width in bytes
  │           │       │        └ estimated rows returned
  │           │       └ estimated total cost (arbitrary units)
  │           └ estimated startup cost
  └ node type`,
    },
  },

  examples: [
    {
      id: "nested-loop",
      title: "Nested loop with an index lookup",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `${EVENTS_SETUP}
CREATE INDEX events_user_idx ON events (user_id);
ANALYZE events;
ANALYZE customers;

EXPLAIN
SELECT c.name, e.kind, e.created_at
FROM customers c
JOIN events e ON e.user_id = c.id
WHERE c.country = 'UK';`,
      explanation: "Only 2 UK customers are expected, so the planner loops over them (outer: Seq Scan on customers with a Filter) and, for each, looks up their events through `events_user_idx` (inner: Bitmap Heap Scan with `Recheck Cond: (user_id = c.id)`). The inner side runs once per outer row; with ANALYZE you would see `loops=2`.",
    },
    {
      id: "hash-join",
      title: "Hash join for large inputs",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `${EVENTS_SETUP}
ANALYZE events;
ANALYZE customers;

EXPLAIN ANALYZE
SELECT c.country, count(*) AS events
FROM events e
JOIN customers c ON c.id = e.user_id
GROUP BY c.country;`,
      explanation: "All events must be read, so a nested loop would be pointless. PostgreSQL builds a hash table from the small customers table (the `Hash` node), streams the 50,000 events through it, and aggregates with HashAggregate. Note that `actual rows` of the join is small because only user_ids 1–12 exist in customers.",
    },
    {
      id: "merge-join",
      title: "Merge join (forced for illustration)",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `BEGIN;
SET LOCAL enable_hashjoin = off;   -- LOCAL: only for this transaction
SET LOCAL enable_nestloop  = off;

EXPLAIN ANALYZE
SELECT o.id, c.name
FROM orders o
JOIN customers c ON c.id = o.customer_id;
COMMIT;`,
      explanation: "With hash and nested-loop joins discouraged, the planner sorts both inputs on the join key and merges them. On large tables with ordered index scans on both sides, a merge join needs no sort at all. Read the `Sort Method` lines: quicksort in memory. Disabling planner methods is a diagnostic tool only.",
    },
    {
      id: "limit-index-order",
      title: "LIMIT and index order: avoiding a sort",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `${EVENTS_SETUP}
CREATE INDEX events_created_idx ON events (created_at);
ANALYZE events;

EXPLAIN ANALYZE
SELECT * FROM events
WHERE created_at > '2024-01-30'
ORDER BY created_at
LIMIT 10;`,
      explanation: "Without the index the plan is Limit → Sort → Seq Scan (read 8,000+ matching rows, sort them, keep 10). With it, an Index Scan returns rows already in created_at order and the Limit node stops after 10: `actual rows=10` on the Index Scan even though its estimate is ~8,000. That is why startup cost matters for LIMIT queries.",
    },
    {
      id: "plan-json",
      title: "Real-world: capturing plans programmatically",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `${EVENTS_SETUP}
CREATE INDEX events_user_idx ON events (user_id);
ANALYZE events;

CREATE FUNCTION top_node(q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE p json;
BEGIN
  EXECUTE 'EXPLAIN (FORMAT JSON) ' || q INTO p;
  RETURN p -> 0 -> 'Plan' ->> 'Node Type';
END $$;

SELECT top_node('SELECT * FROM events WHERE id = 5')             AS by_primary_key,
       top_node('SELECT * FROM events WHERE user_id = 42')       AS by_user,
       top_node('SELECT * FROM events WHERE kind = ''view''')    AS by_kind;`,
      explanation: "JSON plans are easy to process. Teams use this idea in CI: run critical queries against a production-like dataset, assert that they still use the expected index, and fail the build on a plan regression. Tools like `auto_explain` log plans of slow queries automatically in production.",
    },
  ],

  internals: `### Where estimates come from

\`ANALYZE\` samples 300 × \`default_statistics_target\` (default 100, so 30,000) rows per table and stores per column: \`null_frac\`, \`n_distinct\`, \`most_common_vals\`/\`most_common_freqs\`, a \`histogram_bounds\` array for the rest, and \`correlation\` between physical and logical order. For \`user_id = 42\` the planner checks the MCV list, otherwise assumes \`(1 - sum(mcv freqs)) / (n_distinct - num_mcv)\`. For ranges it interpolates within histogram buckets. Conditions on different columns are assumed **independent** unless extended statistics say otherwise.

### Cost model for a scan

A Seq Scan costs about \`pages × seq_page_cost + rows × cpu_tuple_cost + rows × cpu_operator_cost\` (for the filter). An Index Scan costs index pages plus heap pages fetched, where heap pages are charged \`random_page_cost\` and adjusted by the column's correlation (well-correlated data means mostly sequential heap access). On SSDs, lowering \`random_page_cost\` to about 1.1 makes index scans more attractive and better reflects reality.

### Executor

Plans run as a pull-based iterator tree (each node's \`ExecProcNode\` returns the next tuple). JIT compilation (LLVM) of expressions kicks in for very expensive plans (\`jit_above_cost\`), visible as a JIT section in EXPLAIN ANALYZE.`,

  mistakes: [
    {
      title: "Running EXPLAIN ANALYZE on a write without a rollback",
      explanation: "EXPLAIN ANALYZE executes the statement, so an UPDATE or DELETE really modifies data.",
      wrong: { language: "sql", code: `EXPLAIN ANALYZE DELETE FROM orders WHERE status = 'cancelled';` },
      right: { language: "sql", code: `BEGIN;\nEXPLAIN ANALYZE DELETE FROM orders WHERE status = 'cancelled';\nROLLBACK;` },
    },
    {
      title: "Reading per-loop numbers as totals",
      explanation: "In a nested loop the inner node's `actual time` and `rows` are averages per loop. `actual time=0.05..0.05 rows=1 loops=200000` costs 10 seconds in total. Always multiply by loops.",
    },
    {
      title: "Tuning against an empty development database",
      explanation: "On tiny tables a Seq Scan is always cheapest, so EXPLAIN on a dev database tells you nothing about production. Test with production-like data volumes and distributions, then ANALYZE before EXPLAIN.",
    },
    {
      title: "Comparing cost numbers between different queries",
      explanation: "Costs are abstract units for comparing alternative plans of the *same* query. A query with cost 1,000 is not necessarily slower than another with cost 500; compare actual timings with EXPLAIN ANALYZE.",
    },
  ],

  bestPractices: [
    "Use `EXPLAIN (ANALYZE, BUFFERS)` on production-like data; read from the leaves upward.",
    "Look first for the largest gap between estimated and actual rows, then for the node with the most time × loops.",
    "Check `Rows Removed by Filter`, sort/hash spills to disk, and high `loops` counts on inner nodes.",
    "Run `ANALYZE` after bulk loads and large changes before judging a plan.",
    "Wrap EXPLAIN ANALYZE of data-modifying statements in a transaction and roll back.",
    "Log slow plans in production with `auto_explain` and track query statistics with `pg_stat_statements`.",
  ],

  interview: [
    {
      question: "What is the difference between EXPLAIN and EXPLAIN ANALYZE?",
      answer: "EXPLAIN shows the chosen plan with estimated costs and rows without running the query. EXPLAIN ANALYZE executes the query and adds actual time, rows and loops per node (and buffer usage with BUFFERS, default since PG 18). The comparison between estimates and actuals reveals planning problems; ANALYZE executes writes too, so wrap them in a rolled-back transaction.",
      level: "intermediate",
    },
    {
      question: "When would PostgreSQL choose a Bitmap Heap Scan over an Index Scan?",
      answer: "When a moderate number of rows match: too many for one random heap fetch per row, too few for a full sequential scan. The bitmap index scan collects TIDs, sorts them by page, and the heap scan reads each needed page once in physical order. Bitmaps also allow combining several indexes with AND/OR.",
      level: "advanced",
    },
    {
      question: "A query uses a Nested Loop with loops=500000 on the inner side and is slow. What likely went wrong and how do you fix it?",
      answer: "The planner probably underestimated the outer row count (estimated a few rows, got 500k), so a nested loop looked cheap. Check estimates on the outer node; fix the estimate with ANALYZE, higher statistics targets, extended statistics for correlated columns, or by rewriting predicates the planner cannot estimate (functions on columns). With correct estimates it would choose a hash join; ensure the inner side has an index if a nested loop is appropriate.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "force-merge-join",
      title: "Make the planner pick a merge join",
      difficulty: "medium",
      language: "sql",
      prompt: `The starter defines \`top_node(query)\`, which returns the top plan node type. With default settings, the join between \`orders\` and \`customers\` uses a **Hash Join**. Using only \`SET LOCAL enable_…\` planner settings inside a transaction (so they cannot leak into later work on the same connection), make the same query plan as a **Merge Join**, then return \`top_node(...)\` as \`join_node\`.`,
      requirements: ["Do not change the query text passed to top_node", "Only use SET LOCAL statements inside BEGIN … COMMIT to influence the planner", "Return a single column join_node"],
      starter: `CREATE FUNCTION top_node(q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE p json;
BEGIN
  EXECUTE 'EXPLAIN (FORMAT JSON) ' || q INTO p;
  RETURN p -> 0 -> 'Plan' ->> 'Node Type';
END $$;

BEGIN;
-- Add SET LOCAL statements here

SELECT top_node('SELECT o.id, c.name FROM orders o JOIN customers c ON c.id = o.customer_id') AS join_node;
COMMIT;
`,
      hints: [
        "Run the starter: it returns 'Hash Join'. Which settings discourage the other two join algorithms?",
        "`SET LOCAL enable_hashjoin = off;` and `SET LOCAL enable_nestloop = off;` after BEGIN.",
      ],
      tests: [
        { description: "top node is a Merge Join", expected: [{ join_node: "Merge Join" }] },
        { description: "single row result", expected: [{ join_node: "Merge Join" }], orderMatters: true },
      ],
      solution: `CREATE FUNCTION top_node(q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE p json;
BEGIN
  EXECUTE 'EXPLAIN (FORMAT JSON) ' || q INTO p;
  RETURN p -> 0 -> 'Plan' ->> 'Node Type';
END $$;

BEGIN;
SET LOCAL enable_hashjoin = off;
SET LOCAL enable_nestloop = off;

SELECT top_node('SELECT o.id, c.name FROM orders o JOIN customers c ON c.id = o.customer_id') AS join_node;
COMMIT;`,
      explanation: "The enable_* settings add a huge cost penalty to a plan type rather than forbidding it outright. With hash and nested-loop joins penalised, the cheapest remaining plan sorts both inputs and merges them. This is useful to compare alternatives with EXPLAIN ANALYZE when you suspect the planner picked the wrong algorithm, never as a permanent fix. `SET LOCAL` scopes the change to the transaction: a plain `SET` would stay in force for the rest of the session, which on a pooled connection means some other request inherits your crippled planner.",
    },
    {
      kind: "code",
      id: "worst-estimate",
      title: "Find the worst misestimate in a plan",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`worstEstimate(planText)\` that parses EXPLAIN ANALYZE text output and returns the node whose estimated rows differ most from its actual rows (per loop), as \`{ node, estimated, actual, factor }\`.

- A node line contains \`(cost=… rows=E width=…) (actual time=… rows=A loops=L)\`. Actual rows may be written with decimals (\`rows=12.00\`).
- \`node\` is the text before \`  (cost\`, with leading spaces and \`->\` removed and trimmed.
- \`factor = max(E, A) / max(min(E, A), 1)\`, rounded to 2 decimals.
- Ignore lines without both parts. Return the first node with the highest factor.`,
      requirements: ["Use a regular expression per line", "Handle decimal actual rows", "Avoid division by zero"],
      starter: `function worstEstimate(planText) {
  // split into lines, parse estimated and actual rows, track the worst
}
`,
      hints: [
        "A regex like `/^\\s*(?:->\\s*)?(.+?)\\s+\\(cost=[^)]*rows=(\\d+)[^)]*\\)\\s+\\(actual[^)]*rows=([\\d.]+)/`.",
        "Convert with Number(); compute the factor with Math.max/Math.min and `Math.max(min, 1)`.",
        "Round with `Math.round(x * 100) / 100`.",
      ],
      tests: [
        {
          description: "finds the customers scan misestimate",
          call: `worstEstimate("Merge Join  (cost=33.53..35.88 rows=20 width=36) (actual time=0.199..0.240 rows=20.00 loops=1)\\n  ->  Sort  (cost=1.63..1.68 rows=20 width=8) (actual time=0.040..0.053 rows=20.00 loops=1)\\n        ->  Seq Scan on orders o  (cost=0.00..1.20 rows=20 width=8) (actual time=0.016..0.030 rows=20.00 loops=1)\\n  ->  Sort  (cost=31.89..32.92 rows=410 width=36) (actual time=0.018..0.022 rows=12.00 loops=1)\\n        ->  Seq Scan on customers c  (cost=0.00..14.10 rows=410 width=36) (actual time=0.005..0.010 rows=12.00 loops=1)")`,
          expected: { node: "Sort", estimated: 410, actual: 12, factor: 34.17 },
        },
        {
          description: "underestimates count too",
          call: `worstEstimate("Nested Loop  (cost=0.5..99 rows=3 width=8) (actual time=0.1..900 rows=48000 loops=1)\\n  ->  Index Scan using a_idx on a  (cost=0.2..8 rows=1 width=4) (actual time=0.01..0.2 rows=1600 loops=1)")`,
          expected: { node: "Nested Loop", estimated: 3, actual: 48000, factor: 16000 },
        },
        {
          description: "zero actual rows does not divide by zero",
          call: `worstEstimate("Seq Scan on t  (cost=0.00..10.00 rows=50 width=4) (actual time=0.01..0.02 rows=0 loops=1)")`,
          expected: { node: "Seq Scan on t", estimated: 50, actual: 0, factor: 50 },
          hidden: true,
        },
      ],
      solution: `function worstEstimate(planText) {
  const re = /^\\s*(?:->\\s*)?(.+?)\\s+\\(cost=[^)]*rows=(\\d+)[^)]*\\)\\s+\\(actual[^)]*rows=([\\d.]+)/;
  let worst = null;
  for (const line of planText.split("\\n")) {
    const m = line.match(re);
    if (!m) continue;
    const estimated = Number(m[2]);
    const actual = Number(m[3]);
    const factor = Math.round((Math.max(estimated, actual) / Math.max(Math.min(estimated, actual), 1)) * 100) / 100;
    if (!worst || factor > worst.factor) {
      worst = { node: m[1].trim(), estimated, actual, factor };
    }
  }
  return worst;
}`,
      explanation: "Misestimates are the root cause of most bad plans, and the biggest ratio (in either direction) is where to start. The first test is a real plan from this playground: the never-analysed customers table is estimated at 410 rows but has 12. The Sort above it inherits the same misestimate and is found first. Visual tools such as explain.dalibo.com highlight exactly this ratio.",
    },
    {
      kind: "self-check",
      id: "diagnose-plan",
      title: "Diagnose a slow plan",
      difficulty: "hard",
      language: "text",
      prompt: `A report query takes 14 seconds. Explain what is wrong and propose two fixes.

\`\`\`text
Nested Loop  (cost=0.43..1250.60 rows=12 width=64) (actual time=0.05..14020.11 rows=182344 loops=1)
  ->  Seq Scan on orders o  (cost=0.00..980.00 rows=12 width=16) (actual time=0.01..95.2 rows=182344 loops=1)
        Filter: ((status = 'paid') AND (date_trunc('day', ordered_at) = '2024-06-01'))
        Rows Removed by Filter: 817656
  ->  Index Scan using customers_pkey on customers c  (cost=0.43..8.45 rows=1 width=48) (actual time=0.07..0.07 rows=1 loops=182344)
        Index Cond: (id = o.customer_id)
\`\`\``,
      requirements: ["Identify the misestimate", "Explain why it caused a nested loop", "Propose fixes for the predicate and statistics"],
      hints: ["Compare rows=12 with rows=182344 on the orders scan.", "What can the planner estimate about `date_trunc('day', ordered_at) = …`?"],
      checklist: [
        "Notes that orders was estimated at 12 rows but returned 182,344 (≈15,000× underestimate)",
        "Explains that the nested loop then ran the inner index scan 182,344 times (0.07 ms × 182k ≈ 13 s)",
        "Rewrites the predicate as a sargable range: `ordered_at >= '2024-06-01' AND ordered_at < '2024-06-02'`",
        "Suggests ANALYZE / extended statistics (status and date may be correlated) and an index such as (status, ordered_at)",
        "Mentions that with correct estimates the planner would likely choose a hash join",
      ],
      solution: "The planner cannot estimate selectivity through date_trunc(), so it guessed 12 rows; in reality 182,344 matched. Believing the outer side tiny, it chose a nested loop, executing the customers index lookup 182,344 times. Fix: rewrite the filter as a range on ordered_at (estimable and indexable), run ANALYZE, consider CREATE STATISTICS on (status, ordered_at) if correlated, and add an index on (status, ordered_at). With realistic estimates the planner would hash-join customers.",
      explanation: "The slow node is not necessarily the one with the obvious problem: the inner index scan is fast per loop but runs too many times because of an estimate on a different node. Always trace performance problems back to the first large estimate error.",
    },
  ],

  quiz: [
    {
      id: "q-analyze-runs",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`EXPLAIN ANALYZE DELETE FROM orders;` only shows a plan and does not delete anything.",
      answer: false,
      explanation: "ANALYZE executes the statement. Wrap it in BEGIN … ROLLBACK.",
    },
    {
      id: "q-loops",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "An inner node shows `actual time=0.020..0.040 rows=3 loops=1000`. How many rows did it return in total?",
      options: ["3", "1000", "3000", "0.04"],
      answer: 2,
      explanation: "Actual rows are per loop: 3 × 1000 = 3000.",
    },
    {
      id: "q-bitmap",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does `Recheck Cond` in a Bitmap Heap Scan indicate?",
      options: [
        "The index is corrupt",
        "Rows on fetched pages are re-tested because the bitmap may be lossy (page-level) or the index inexact",
        "The query is executed twice",
        "Statistics are stale",
      ],
      answer: 1,
      explanation: "When the bitmap only records pages (lossy) every row on those pages must be rechecked against the condition.",
    },
    {
      id: "q-join-choice",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Joining 10 million orders to 2 million customers with no useful ordering. Which join algorithm is typically best?",
      options: ["Nested Loop", "Hash Join", "Merge Join with explicit sorts", "Cross join"],
      answer: 1,
      explanation: "A hash join builds a hash table on the smaller side and probes it once per row of the larger side: linear in both inputs.",
    },
    {
      id: "q-startup",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "In `(cost=0.29..1722.29 rows=50000 …)` under a Limit node, why might the planner prefer this Index Scan over a Seq Scan + Sort with a lower total cost?",
      options: [
        "Index scans are always faster",
        "The Limit only needs the first few rows, and the index scan's startup cost is near zero",
        "Seq scans cannot be used with ORDER BY",
        "The total cost is ignored",
      ],
      answer: 1,
      explanation: "With LIMIT, the planner charges only a fraction of the child's total cost. A low-startup path that yields rows in order can stop early; Seq Scan + Sort must read and sort everything first.",
    },
  ],

  recap: [
    "EXPLAIN shows the chosen plan and estimates; EXPLAIN ANALYZE runs it and adds actual time, rows and loops.",
    "Read plans from the leaves up; per-loop numbers must be multiplied by loops.",
    "Seq Scan for large fractions, Index Scan for few rows or ordered output, Bitmap scans in between, Index Only Scan when the index covers the query.",
    "Nested Loop for small outer + indexed inner, Hash Join for large equi-joins, Merge Join for sorted inputs.",
    "Large estimate-versus-actual gaps are the usual root cause of bad plans.",
  ],

  flashcards: [
    { id: "fc-cost", kind: "definition", front: "cost=0.29..8.73", back: "Startup cost (before the first row) .. total cost (all rows), in planner units based on seq_page_cost = 1." },
    { id: "fc-filter-cond", kind: "concept", front: "`Index Cond` vs `Filter`", back: "Index Cond narrows the search inside the index; Filter discards rows after they were read." },
    { id: "fc-hash", kind: "interview", front: "How does a hash join work?", back: "Build a hash table on the smaller input's join key, then stream the other input and probe it. Spills to disk in batches beyond work_mem." },
    { id: "fc-explain-write", kind: "mistake", front: "Safely EXPLAIN ANALYZE an UPDATE", back: "`BEGIN; EXPLAIN ANALYZE UPDATE …; ROLLBACK;`" },
  ],

  references: [
    { label: "PostgreSQL docs: Using EXPLAIN", url: "https://www.postgresql.org/docs/current/using-explain.html" },
    { label: "PostgreSQL docs: EXPLAIN", url: "https://www.postgresql.org/docs/current/sql-explain.html" },
    { label: "PostgreSQL docs: Statistics Used by the Planner", url: "https://www.postgresql.org/docs/current/planner-stats.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: Performance optimization                                          */
/* -------------------------------------------------------------------------- */

const performanceOptimization: Lesson = {
  slug: "performance-optimization",
  title: "PostgreSQL Performance Optimization",
  level: "expert",
  minutes: 45,
  summary: "A systematic approach to PostgreSQL performance: find the expensive queries, write sargable predicates, keep statistics and vacuum healthy, avoid N+1 and OFFSET pagination, and tune the few settings that matter.",
  objectives: [
    "Find the queries worth optimising with pg_stat_statements and auto_explain",
    "Rewrite non-sargable predicates so indexes can be used",
    "Explain how statistics, autovacuum and bloat affect performance",
    "Avoid application-level anti-patterns such as N+1 queries and deep OFFSET pagination",
    "Tune key memory and planner settings with an understanding of their trade-offs",
  ],
  keyConcepts: ["pg_stat_statements", "auto_explain", "Sargable predicates", "ANALYZE and statistics targets", "Extended statistics", "Autovacuum and bloat", "N+1 queries", "Keyset pagination", "shared_buffers / work_mem / effective_cache_size / random_page_cost"],

  what: `**Performance optimization** in PostgreSQL is the practice of making the database do less work per request: reading fewer pages, processing fewer rows, making fewer round trips, and keeping the planner's information accurate. It operates at four levels, from most to least impactful:

1. **Queries and access patterns**: what the application asks for and how often (N+1 queries, unbounded result sets, OFFSET pagination).
2. **Query shape and indexes**: sargable predicates, appropriate indexes, avoiding unnecessary sorts and joins.
3. **Database health**: up-to-date statistics, effective autovacuum, controlled bloat.
4. **Configuration and hardware**: memory settings, cost parameters, connection management, disks.`,

  why: `A slow database usually looks like a slow application: timeouts, a thread pool exhausted by waiting requests, CPU at 100% on the database server, replicas lagging. Throwing hardware at it is expensive and often ineffective, because one bad query pattern can saturate any machine.

In practice a handful of queries account for most of the load. Finding them, understanding their plans and fixing them (often with one index or one rewrite) typically yields 10–1000× improvements, far more than any configuration change. Knowing the systematic process is what distinguishes guessing from engineering.`,

  how: `A repeatable process:

1. **Measure**: enable \`pg_stat_statements\` and sort by \`total_exec_time\` to find the queries consuming the most time overall (a 5 ms query run 2 million times a day beats a 10 s nightly report). Use \`auto_explain\` to log plans of statements slower than a threshold.
2. **Explain**: run \`EXPLAIN (ANALYZE, BUFFERS)\` on a representative parameter set against production-like data.
3. **Diagnose**: misestimates? Sequential scans of large tables? Many loops? Sorts or hashes spilling to disk? Large \`shared read\` counts (cold cache)?
4. **Fix** at the right level: rewrite the query, add or change an index, refresh statistics, change the access pattern in the application, and only then tune settings.
5. **Verify** with EXPLAIN ANALYZE and by watching pg_stat_statements over time.`,

  subtopics: [
    {
      title: "Sargable predicates",
      body: `A predicate is **sargable** (Search ARGument ABLE) when it compares an indexed column directly with a value the planner can use: \`col = $1\`, \`col > $1\`, \`col BETWEEN …\`, \`col LIKE 'abc%'\`. It becomes non-sargable when the column is transformed:

| Non-sargable | Sargable rewrite |
|---|---|
| \`WHERE created_at::date = '2024-01-15'\` | \`WHERE created_at >= '2024-01-15' AND created_at < '2024-01-16'\` |
| \`WHERE extract(year FROM ordered_at) = 2024\` | \`WHERE ordered_at >= '2024-01-01' AND ordered_at < '2025-01-01'\` |
| \`WHERE price * 1.2 > 120\` | \`WHERE price > 100\` |
| \`WHERE user_id::text = '42'\` | \`WHERE user_id = 42\` |
| \`WHERE lower(email) = $1\` | Expression index on \`lower(email)\` |
| \`WHERE name LIKE '%phone'\` | Trigram GIN index (\`pg_trgm\`) or full-text search |

Implicit casts from mismatched parameter types (an ORM sending \`numeric\` for an \`integer\` column) cause the same problem.`,
    },
    {
      title: "Statistics, autovacuum and bloat",
      body: `Every UPDATE and DELETE leaves **dead tuples** (old row versions kept for MVCC, see the Transactions module). **Autovacuum** removes them, updates the visibility map (enabling index-only scans), freezes old transaction IDs and runs \`ANALYZE\` to refresh statistics. When it falls behind, tables and indexes **bloat**: queries read more pages for the same rows, and estimates drift.

Watch \`pg_stat_user_tables\` (\`n_dead_tup\`, \`last_autovacuum\`, \`last_autoanalyze\`). For large, frequently updated tables lower the per-table thresholds: \`ALTER TABLE orders SET (autovacuum_vacuum_scale_factor = 0.02)\`. Long-running transactions prevent vacuum from removing dead tuples anywhere in the database, so keep transactions short. After bulk loads, run \`ANALYZE\` manually.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Statistics the planner has about a column (after ANALYZE)
ANALYZE orders;
SELECT attname, n_distinct, most_common_vals::text AS mcv, most_common_freqs::text AS freqs
FROM pg_stats
WHERE tablename = 'orders' AND attname = 'status';`,
      },
    },
    {
      title: "N+1 queries and round trips",
      body: `The **N+1 problem**: load a list of N orders, then run one query per order to load its customer, i.e. N+1 round trips. Each round trip costs network latency plus parse/plan/execute overhead; at 1 ms each, 500 orders cost half a second before any real work.

Fixes: a single JOIN, a second batched query (\`WHERE customer_id = ANY($1)\`), or the ORM's eager-loading feature (\`include\`, \`select_related\`, \`JOIN FETCH\`). Similarly, batch inserts (multi-row VALUES or COPY) instead of row-by-row inserts, and avoid chatty transactions.`,
      code: {
        language: "javascript",
        code: `// N+1: one query per order
const orders = await db.query("SELECT * FROM orders WHERE status = 'paid'");
for (const o of orders.rows) {
  o.customer = (await db.query("SELECT * FROM customers WHERE id = $1", [o.customer_id])).rows[0];
}

// 2 queries total
const ids = [...new Set(orders.rows.map((o) => o.customer_id))];
const customers = await db.query("SELECT * FROM customers WHERE id = ANY($1)", [ids]);`,
      },
    },
    {
      title: "Pagination and large result sets",
      body: `\`LIMIT 20 OFFSET 100000\` must produce and discard 100,000 rows before returning 20, so deep pages get linearly slower. **Keyset (cursor) pagination** remembers the last seen sort key and asks for rows after it:

\`\`\`sql
SELECT id, ordered_at FROM orders
WHERE (ordered_at, id) < ($last_ordered_at, $last_id)
ORDER BY ordered_at DESC, id DESC
LIMIT 20;
\`\`\`

With an index on \`(ordered_at, id)\` every page costs the same. Also select only the columns you need (wide rows with large text/JSONB values are TOASTed and expensive to fetch) and never return unbounded result sets to an API.`,
    },
    {
      title: "Configuration that matters",
      body: `| Setting | What it controls | Typical starting point |
|---|---|---|
| \`shared_buffers\` | PostgreSQL's own page cache | ~25% of RAM |
| \`effective_cache_size\` | Planner hint: memory available for caching (shared buffers + OS cache) | 50–75% of RAM |
| \`work_mem\` | Memory **per sort/hash node per query** before spilling to disk | 16–64 MB; beware: many connections × nodes |
| \`maintenance_work_mem\` | VACUUM, CREATE INDEX | 512 MB–2 GB |
| \`random_page_cost\` | Relative cost of random I/O | 1.1 on SSD/NVMe (default 4 assumes spinning disks) |
| \`max_connections\` | Backend processes | Keep low (100–300) and use a pooler |
| \`default_statistics_target\` | Statistics detail | 100; raise per column for skewed data |

Change one thing at a time and measure. \`work_mem\` can be raised per session or per transaction for a heavy report: \`SET LOCAL work_mem = '256MB'\`.`,
    },
  ],

  syntax: {
    body: "The most useful diagnostic queries (pg_stat_statements must be in `shared_preload_libraries` and created with `CREATE EXTENSION pg_stat_statements`):",
    code: {
      language: "sql",
      code: `-- Top queries by total time
SELECT calls, round(total_exec_time) AS total_ms, round(mean_exec_time, 2) AS mean_ms,
       rows, left(query, 80) AS query
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 10;

-- Tables with many sequential scans (missing index candidates)
SELECT relname, seq_scan, seq_tup_read, idx_scan, n_dead_tup, last_autovacuum
FROM pg_stat_user_tables
ORDER BY seq_tup_read DESC LIMIT 10;

-- Unused indexes
SELECT indexrelid::regclass AS index, idx_scan
FROM pg_stat_user_indexes WHERE idx_scan = 0;

-- auto_explain (postgresql.conf)
-- shared_preload_libraries = 'pg_stat_statements,auto_explain'
-- auto_explain.log_min_duration = '500ms'
-- auto_explain.log_analyze = on`,
    },
  },

  examples: [
    {
      id: "sargable-date",
      title: "Sargable date filter",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `${EVENTS_SETUP}
CREATE INDEX events_created_idx ON events (created_at);
ANALYZE events;

-- Non-sargable: the cast hides the column from the index (Seq Scan)
-- EXPLAIN SELECT count(*) FROM events WHERE created_at::date = '2024-01-15';

-- Sargable: a half-open range on the raw column (index range scan)
EXPLAIN SELECT count(*) FROM events
WHERE created_at >= '2024-01-15' AND created_at < '2024-01-16';`,
      explanation: "Both predicates select the same 1,440 events, but only the range form lets the planner descend the B-tree to 2024-01-15 and stop at 2024-01-16. Use half-open ranges (`>=` start, `<` next start) so you never miss the last microsecond of a day.",
    },
    {
      id: "implicit-cast",
      title: "An implicit cast disables an index",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `${EVENTS_SETUP}
CREATE INDEX events_user_idx ON events (user_id);
ANALYZE events;

EXPLAIN SELECT * FROM events WHERE user_id::text = '42';  -- Seq Scan + Filter
-- EXPLAIN SELECT * FROM events WHERE user_id = '42';     -- '42' is coerced to integer: index used`,
      explanation: "Casting the column means every row's value must be converted and compared, so the index on `user_id` is useless. An untyped literal `'42'` is fine because PostgreSQL converts the *constant* to integer. The real-world version is a driver sending parameters with the wrong type.",
    },
    {
      id: "stats-misestimate",
      title: "Correlated columns and extended statistics",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE addresses (city text, country text);
INSERT INTO addresses
SELECT c.city, c.country
FROM (VALUES ('Paris','France'), ('Lyon','France'), ('Berlin','Germany'),
             ('Munich','Germany'), ('Tokyo','Japan')) AS c(city, country),
     generate_series(1, 2000);
ANALYZE addresses;

-- The planner assumes city and country are independent: 1/5 × 2/5 → ~800 rows (actual 2000)
EXPLAIN ANALYZE SELECT * FROM addresses WHERE city = 'Paris' AND country = 'France';

CREATE STATISTICS addresses_city_country (dependencies) ON city, country FROM addresses;
ANALYZE addresses;
EXPLAIN ANALYZE SELECT * FROM addresses WHERE city = 'Paris' AND country = 'France';`,
      explanation: "City determines country, but the planner multiplies selectivities as if they were independent and underestimates. Functional-dependency statistics tell it that `country = 'France'` adds no extra filtering once `city = 'Paris'` is known, so the second estimate is about 2,000. On joins, such errors compound into bad algorithm choices.",
    },
    {
      id: "keyset-pagination",
      title: "Keyset pagination instead of OFFSET",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `${EVENTS_SETUP}
CREATE INDEX events_created_id_idx ON events (created_at, id);
ANALYZE events;

-- Page after the last row the client saw (created_at, id) = ('2024-01-20 00:00+00', 27360)
EXPLAIN ANALYZE
SELECT id, created_at FROM events
WHERE (created_at, id) > ('2024-01-20 00:00+00', 27360)
ORDER BY created_at, id
LIMIT 20;`,
      explanation: "The row comparison `(created_at, id) > (…)` matches the index order exactly, so the plan is a Limit over an Index Scan that reads only 20 entries, regardless of how deep the page is. `OFFSET 40000 LIMIT 20` would read and discard 40,000 rows.",
    },
    {
      id: "work-mem-spill",
      title: "Real-world: a sort that spills to disk",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `${EVENTS_SETUP}
ANALYZE events;

BEGIN;
SET LOCAL work_mem = '64kB';   -- deliberately tiny, reverts at COMMIT
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)
SELECT * FROM events ORDER BY kind, created_at DESC;
COMMIT;
-- Look for "Sort Method: external merge  Disk: ...kB".
-- Re-run with SET LOCAL work_mem = '16MB' to see "quicksort  Memory: ...kB".`,
      explanation: "When a sort does not fit in work_mem, PostgreSQL writes sorted runs to temporary files and merges them: much slower than an in-memory quicksort. Reporting queries often benefit from `SET LOCAL work_mem` inside their transaction, while the global value stays modest because it applies per sort/hash node per connection.",
    },
  ],

  internals: `### Why the order of fixes matters

PostgreSQL's cost is dominated by **pages touched**. An index turns O(n) page reads into O(log n + k); a rewrite that avoids a function on a column enables that; fixing an N+1 pattern removes N round trips of fixed overhead (parse, plan, network). Configuration changes typically yield percentages, not orders of magnitude.

### Plan caching

Prepared statements (used by most drivers) are planned with the actual parameter values for the first five executions; afterwards PostgreSQL may switch to a **generic plan** if it is not estimated to be worse. For skewed data (one customer with 90% of orders) the generic plan can be bad for some values; \`plan_cache_mode = force_custom_plan\` is the escape hatch.

### Vacuum internals in brief

VACUUM scans pages with dead tuples (using the visibility map to skip all-visible pages), removes index entries pointing to dead tuples, then marks heap space reusable. It does not return space to the OS (except trailing empty pages); \`VACUUM FULL\` or \`pg_repack\` rewrites a table to shrink it, with locking implications. Autovacuum triggers when dead tuples exceed \`autovacuum_vacuum_threshold + autovacuum_vacuum_scale_factor × reltuples\` (50 + 20% by default), which is too lax for very large tables.

> [!NOTE]
> \`VACUUM\` cannot run inside a transaction block, so it cannot run in this playground, where each script executes as one implicit transaction.`,

  mistakes: [
    {
      title: "Optimising by guesswork",
      explanation: "Adding indexes or changing settings without measuring often helps nothing and costs write performance. Start from pg_stat_statements and EXPLAIN (ANALYZE, BUFFERS).",
    },
    {
      title: "Setting work_mem very high globally",
      explanation: "work_mem applies per sort/hash node per query per connection. 200 connections × 3 nodes × 1 GB can exhaust memory and trigger the OOM killer. Keep it moderate globally and raise it per session or transaction for heavy reports.",
      wrong: { language: "sql", code: `ALTER SYSTEM SET work_mem = '2GB';` },
      right: { language: "sql", code: `BEGIN;\nSET LOCAL work_mem = '256MB';\n-- heavy reporting query\nCOMMIT;` },
    },
    {
      title: "Deep OFFSET pagination",
      explanation: "OFFSET n reads and discards n rows. Use keyset pagination on an indexed, unique sort key.",
      wrong: { language: "sql", code: `SELECT * FROM orders ORDER BY id LIMIT 20 OFFSET 200000;` },
      right: { language: "sql", code: `SELECT * FROM orders WHERE id > $1 ORDER BY id LIMIT 20;` },
    },
    {
      title: "Long-running idle transactions",
      explanation: "A session left `idle in transaction` holds a snapshot that prevents VACUUM from removing dead tuples created after it began, across the whole database, causing bloat. Set `idle_in_transaction_session_timeout` and keep transactions short.",
    },
  ],

  bestPractices: [
    "Enable pg_stat_statements everywhere and review the top queries by total time regularly.",
    "Write sargable predicates: compare raw indexed columns with constants of the right type.",
    "Eliminate N+1 queries with joins or batched `= ANY($1)` lookups.",
    "Use keyset pagination and select only the columns you need.",
    "Keep autovacuum healthy; tune per-table thresholds for large, busy tables and run ANALYZE after bulk loads.",
    "Set random_page_cost ≈ 1.1 on SSDs, shared_buffers ≈ 25% of RAM, and a modest global work_mem.",
  ],

  interview: [
    {
      question: "How would you approach a database that suddenly got slow?",
      answer: "Measure first: check pg_stat_activity for blocked or long-running queries and locks, pg_stat_statements for queries whose total or mean time changed, and system metrics (CPU, I/O, memory). Then EXPLAIN (ANALYZE, BUFFERS) the top offenders, looking for plan changes caused by statistics drift, new data distributions, bloat or a missing index. Fix the highest-impact query first and verify.",
      level: "advanced",
    },
    {
      question: "What is a sargable predicate? Give an example of making one sargable.",
      answer: "A predicate that can be answered with an index search because it compares the indexed column directly with a value. `WHERE date(created_at) = '2024-01-15'` is not sargable for an index on created_at; `WHERE created_at >= '2024-01-15' AND created_at < '2024-01-16'` is. Alternatively, index the expression.",
      level: "intermediate",
    },
    {
      question: "Why can table bloat slow down queries, and what causes it?",
      answer: "MVCC leaves dead row versions after UPDATE/DELETE. If vacuum does not reclaim them quickly (autovacuum too conservative, long-running transactions holding back the xmin horizon), tables and indexes grow, so scans read more pages for the same live data and index-only scans lose effectiveness. Fix with tuned autovacuum, short transactions, and pg_repack/VACUUM FULL for severe cases.",
      level: "advanced",
    },
    {
      question: "What does work_mem control and why is it dangerous to set high?",
      answer: "The memory each sort, hash join or hash aggregate node may use before spilling to temporary files. It is per node, per query, per connection, so the worst case multiplies: many concurrent connections running complex queries can use many times the configured value and exhaust RAM.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "make-sargable",
      title: "Make the predicate sargable",
      difficulty: "medium",
      language: "sql",
      prompt: `The starter creates 50,000 events with an index on \`created_at\` and a view \`jan_15\` that selects the events of 15 January 2024 using a cast. Rewrite **only the view's WHERE clause** so that the plan uses \`events_created_idx\` while returning the same 1,440 rows.`,
      requirements: ["Keep the view name jan_15 and SELECT *", "Return exactly the events of 2024-01-15 (UTC)", "The final SELECT must report uses_index = true"],
      starter: `${EVENTS_SETUP}
CREATE INDEX events_created_idx ON events (created_at);
ANALYZE events;
${PLAN_OF}

CREATE VIEW jan_15 AS
SELECT * FROM events
WHERE created_at::date = '2024-01-15';   -- rewrite this predicate

SELECT (SELECT count(*) FROM jan_15) AS matching,
       plan_of('SELECT * FROM jan_15') LIKE '%events_created_idx%' AS uses_index;
`,
      hints: [
        "A cast on the column prevents the B-tree on created_at from being used.",
        "Express \"on 15 January\" as a half-open range on the raw column.",
        "`WHERE created_at >= '2024-01-15' AND created_at < '2024-01-16'`",
      ],
      tests: [
        { description: "same 1,440 rows and the index is used", expected: [{ matching: 1440, uses_index: true }] },
        { description: "plan check", expected: [{ matching: 1440, uses_index: true }], orderMatters: true },
      ],
      solution: `${EVENTS_SETUP}
CREATE INDEX events_created_idx ON events (created_at);
ANALYZE events;
${PLAN_OF}

CREATE VIEW jan_15 AS
SELECT * FROM events
WHERE created_at >= '2024-01-15' AND created_at < '2024-01-16';

SELECT (SELECT count(*) FROM jan_15) AS matching,
       plan_of('SELECT * FROM jan_15') LIKE '%events_created_idx%' AS uses_index;`,
      explanation: "The half-open range compares the indexed column directly with two constants, so the planner can scan just the index range for that day (1,440 one-minute events). The session time zone is UTC, so the literals mean UTC midnight, matching what `::date` computed.",
    },
    {
      kind: "code",
      id: "choose-plan",
      title: "Seq scan or index scan? A cost estimator",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement a simplified version of the planner's choice. \`choosePlan({ tableRows, tablePages, matchingRows, randomPageCost = 4, seqPageCost = 1, cpuTupleCost = 0.01 })\` returns \`"index"\` or \`"seq"\`:

- seq cost = \`tablePages × seqPageCost + tableRows × cpuTupleCost\`
- index cost = \`matchingRows × randomPageCost + matchingRows × cpuTupleCost\` (one random heap page per matching row)
- Choose \`"index"\` only if its cost is strictly lower.`,
      requirements: ["Use default parameter values", "Return the string 'index' or 'seq'"],
      starter: `function choosePlan({ tableRows, tablePages, matchingRows }) {
  return "seq";
}
`,
      hints: [
        "Destructure all six parameters with defaults in the function signature.",
        "Compute both costs and compare: `indexCost < seqCost ? \"index\" : \"seq\"`.",
      ],
      tests: [
        { description: "10 of 50,000 rows → index", call: "choosePlan({ tableRows: 50000, tablePages: 417, matchingRows: 10 })", expected: "index" },
        { description: "3,000 rows on spinning-disk costs → seq", call: "choosePlan({ tableRows: 50000, tablePages: 417, matchingRows: 3000 })", expected: "seq" },
        { description: "just below break-even (228 rows) → index", call: "choosePlan({ tableRows: 50000, tablePages: 417, matchingRows: 228 })", expected: "index" },
        { description: "just above break-even (229 rows) → seq", call: "choosePlan({ tableRows: 50000, tablePages: 417, matchingRows: 229 })", expected: "seq" },
        { description: "SSD costs make 800 rows an index scan", call: "choosePlan({ tableRows: 50000, tablePages: 417, matchingRows: 800, randomPageCost: 1.1 })", expected: "index", hidden: true },
      ],
      solution: `function choosePlan({ tableRows, tablePages, matchingRows, randomPageCost = 4, seqPageCost = 1, cpuTupleCost = 0.01 }) {
  const seqCost = tablePages * seqPageCost + tableRows * cpuTupleCost;
  const indexCost = matchingRows * randomPageCost + matchingRows * cpuTupleCost;
  return indexCost < seqCost ? "index" : "seq";
}`,
      explanation: "With 417 pages and 50,000 rows the sequential scan costs 917 units. Each matching row fetched through the index costs about 4.01, so the break-even point is about 228 rows (0.46% of the table). Lowering random_page_cost to 1.1 for SSDs moves the break-even to about 826 rows. The real planner adds index page costs, correlation and caching effects, and bitmap scans fill the middle ground, but the trade-off is the same.",
    },
    {
      kind: "self-check",
      id: "tuning-plan",
      title: "Write a tuning plan from pg_stat_statements",
      difficulty: "hard",
      language: "text",
      prompt: `pg_stat_statements on an e-commerce database shows:

| calls | mean_ms | total_ms | query |
|---|---|---|---|
| 2,400,000 | 3.1 | 7,440,000 | SELECT * FROM customers WHERE id = $1 |
| 1,200 | 4,800 | 5,760,000 | SELECT … FROM orders WHERE lower(email) = $1 … |
| 300 | 9,500 | 2,850,000 | SELECT … ORDER BY created_at DESC LIMIT 20 OFFSET $1 |

Write a prioritised plan: what you would investigate and change for each query, and why the first row might be the biggest win even though each call is fast.`,
      requirements: ["Prioritise by total time", "Propose a concrete fix per query", "Mention verification"],
      hints: ["2.4 million calls of a primary-key lookup in one day suggests an access-pattern problem.", "Look at each query's predicate: which ones can use an index?"],
      checklist: [
        "Ranks query 1 first by total time and identifies a likely N+1 pattern; proposes batching (`= ANY($1)`), joins or caching",
        "Fixes query 2 with an expression index on lower(email) (or a normalised email column) and checks EXPLAIN",
        "Replaces OFFSET pagination in query 3 with keyset pagination on (created_at, id) plus a matching index",
        "Plans to verify with EXPLAIN (ANALYZE, BUFFERS) and by comparing pg_stat_statements after deployment",
        "Mentions that `SELECT *` should be narrowed to needed columns",
      ],
      solution: "1) Query 1 consumes the most total time: a 3 ms PK lookup called 2.4M times is an N+1 pattern (one lookup per order/list item). Batch with WHERE id = ANY($1) or a JOIN in the list query, or cache customer rows; also check why 3 ms is slow for a PK lookup (network, pool waits). 2) Query 2 cannot use an index because of lower(email): add CREATE INDEX CONCURRENTLY ON customers (lower(email)) or store a normalised email (citext) and query it directly. 3) Query 3 degrades with depth: switch to keyset pagination WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20 with an index on (created_at, id). Verify each change with EXPLAIN (ANALYZE, BUFFERS) and watch total_ms in pg_stat_statements after reset.",
      explanation: "Optimisation priority follows total cost, not per-call latency. Small, frequent queries often hide application-level patterns that a single code change removes entirely, while slow individual queries usually need an index or rewrite.",
    },
  ],

  quiz: [
    {
      id: "q-sargable",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which predicates can use a plain B-tree index on `ordered_at` (a date column)? (Select all that apply)",
      options: [
        "`ordered_at >= '2024-06-01' AND ordered_at < '2024-07-01'`",
        "`extract(month FROM ordered_at) = 6`",
        "`ordered_at = '2024-06-09'`",
        "`ordered_at::text LIKE '2024-06%'`",
      ],
      answers: [0, 2],
      explanation: "Direct comparisons and ranges on the raw column are sargable. Functions and casts on the column are not (unless an expression index matches them).",
    },
    {
      id: "q-nplus1",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A page lists 50 orders and runs one extra query per order to fetch its customer. What is this called and what is the fix?",
      options: [
        "Deadlock; use retries",
        "N+1 queries; fetch customers with a join or one batched query",
        "Fan-out; use DISTINCT",
        "Bloat; run VACUUM",
      ],
      answer: 1,
      explanation: "51 round trips instead of 1 or 2. Join, batch with `= ANY($1)`, or use the ORM's eager loading.",
    },
    {
      id: "q-workmem",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "EXPLAIN ANALYZE shows `Sort Method: external merge  Disk: 51200kB`. What does it mean?",
      options: [
        "The sort used an index",
        "The sort exceeded work_mem and spilled to temporary files",
        "The table is bloated",
        "The query was cancelled",
      ],
      answer: 1,
      explanation: "External merge sort writes sorted runs to disk. Raise work_mem for that query, sort fewer/narrower rows, or provide the order via an index.",
    },
    {
      id: "q-ssd",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which planner cost setting (default 4.0) is commonly lowered to about 1.1 on SSD storage?",
      accepted: ["random_page_cost"],
      explanation: "random_page_cost models the cost of non-sequential page reads relative to seq_page_cost (1.0). SSDs make random reads nearly as cheap as sequential ones.",
    },
    {
      id: "q-longtx",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A transaction left idle for hours can cause bloat in tables it never touched.",
      answer: true,
      explanation: "Its snapshot holds back the global xmin horizon, so vacuum cannot remove tuples deleted after it started in any table of the database.",
    },
  ],

  recap: [
    "Measure first: pg_stat_statements for top queries by total time, auto_explain for slow plans.",
    "Fix at the highest level: access patterns (N+1, pagination), then query shape and indexes, then health, then settings.",
    "Sargable predicates compare raw indexed columns with correctly typed values; casts and functions block indexes.",
    "Autovacuum and ANALYZE keep bloat down and statistics accurate; long transactions block cleanup.",
    "Key settings: shared_buffers, effective_cache_size, work_mem (per node!), random_page_cost, max_connections.",
  ],

  flashcards: [
    { id: "fc-pgss", kind: "definition", front: "pg_stat_statements", back: "Extension that aggregates execution statistics (calls, total/mean time, rows, buffers) per normalised query." },
    { id: "fc-sarg", kind: "concept", front: "Sargable", back: "A predicate an index can search directly: indexed column compared with a constant, no function/cast applied to the column." },
    { id: "fc-keyset", kind: "syntax", front: "Keyset pagination predicate", back: "`WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20`" },
    { id: "fc-workmem", kind: "mistake", front: "Why not set work_mem = 2GB globally?", back: "It is allocated per sort/hash node per query per connection; concurrency multiplies it and can exhaust RAM." },
  ],

  references: [
    { label: "PostgreSQL docs: Performance Tips", url: "https://www.postgresql.org/docs/current/performance-tips.html" },
    { label: "PostgreSQL docs: pg_stat_statements", url: "https://www.postgresql.org/docs/current/pgstatstatements.html" },
    { label: "PostgreSQL docs: auto_explain", url: "https://www.postgresql.org/docs/current/auto-explain.html" },
    { label: "PostgreSQL docs: Routine Vacuuming", url: "https://www.postgresql.org/docs/current/routine-vacuuming.html" },
    { label: "PostgreSQL docs: Resource Consumption settings", url: "https://www.postgresql.org/docs/current/runtime-config-resource.html" },
  ],
};

const indexesAndQueryPlans: Module = {
  slug: "indexes-and-query-plans",
  title: "Indexes, Query Plans and Performance",
  level: "advanced",
  introduction: `This module explains what makes queries fast or slow. You will learn how B-tree indexes work and how to design composite, partial and expression indexes; how to read execution plans with EXPLAIN and EXPLAIN ANALYZE, including scan types and join algorithms; and a systematic approach to PostgreSQL performance optimization. Examples generate 50,000-row tables in the playground so you can see realistic plans.`,
  objectives: [
    "Design indexes that match real query patterns",
    "Read and interpret EXPLAIN and EXPLAIN ANALYZE output",
    "Diagnose slow queries from plans and statistics",
    "Apply query, schema and configuration optimizations in the right order",
  ],
  lessons: [indexesAndBtrees, explainAnalyze, performanceOptimization],
  quiz: [
    {
      id: "m8-index-choice",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "The most frequent query is `WHERE tenant_id = $1 AND created_at >= $2 ORDER BY created_at DESC LIMIT 50`. Which index fits best?",
      options: ["(created_at)", "(tenant_id)", "(tenant_id, created_at)", "(created_at, tenant_id)"],
      answer: 2,
      explanation: "Equality column first, then the range/sort column: one descent per tenant and rows already in order, so the LIMIT stops early.",
    },
    {
      id: "m8-seq-ok",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A Seq Scan in a plan always indicates a missing index.",
      answer: false,
      explanation: "For small tables or queries returning a large fraction of rows, a sequential scan is the cheapest plan.",
    },
    {
      id: "m8-misestimate",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "EXPLAIN ANALYZE shows `rows=1` estimated vs `rows=250000` actual on the outer side of a Nested Loop. What is the most likely first step?",
      options: ["Increase shared_buffers", "Fix the estimate: ANALYZE, extended statistics or a sargable rewrite", "Add more CPU", "Disable nested loops globally"],
      answer: 1,
      explanation: "The wrong algorithm was chosen because of a bad estimate. Fix the information the planner has; do not hide it with global settings.",
    },
    {
      id: "m8-write-cost",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which update can be a HOT (heap-only tuple) update that skips index maintenance?",
      options: [
        "Changing an indexed column",
        "Changing a non-indexed column when the new version fits on the same page",
        "Any update on a table with a primary key",
        "Updates inside a transaction",
      ],
      answer: 1,
      explanation: "HOT updates require that no indexed column changes and that there is free space on the same heap page.",
    },
  ],
  assignment: {
    title: "Index and tune a 1-million-row orders workload",
    brief: "Generate a large synthetic dataset, define a realistic query workload, and optimise it using plans as evidence.",
    requirements: [
      "Generate at least 1,000,000 orders across 50,000 customers with generate_series (skewed distribution: some customers with many orders)",
      "Write five representative queries: customer order history, open orders dashboard, monthly revenue, search by email, deep pagination",
      "Capture EXPLAIN (ANALYZE, BUFFERS) for each query before and after your changes",
      "Add the minimum set of indexes (composite, partial, expression) and query rewrites needed",
    ],
    acceptanceCriteria: [
      "Each query's before/after plan and timing are documented with an explanation of the change",
      "No query uses OFFSET pagination or non-sargable predicates after optimisation",
      "Total index count is justified; unused or redundant indexes are not created",
    ],
    stretchGoals: ["Install pg_stat_statements locally, run a load test with pgbench custom scripts and report the top queries by total time"],
  },
  summary: [
    "B-tree indexes give logarithmic lookups; composite index column order follows equality-then-range.",
    "Partial, expression, covering and specialised (GIN, GiST, BRIN) indexes fit specific patterns.",
    "Plans are read from the leaves up; compare estimates with actuals and multiply by loops.",
    "Performance work starts with measurement and fixes access patterns and queries before settings.",
  ],
};

export default indexesAndQueryPlans;
