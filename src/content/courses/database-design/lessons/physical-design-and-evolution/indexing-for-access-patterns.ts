import type { Lesson } from "@/types/content";

const indexingForAccessPatterns: Lesson = {
  slug: "indexing-for-access-patterns",
  title: "Physical Design: Indexing for Access Patterns and Choosing Data Types",
  level: "intermediate",
  minutes: 45,
  summary: "Turn a logical model into a physical one: derive indexes from the application's access patterns, index foreign keys, order composite columns, use partial, covering and expression indexes, and choose column types that are correct and compact.",
  objectives: [
    "List an application's access patterns and derive a minimal index set from them",
    "Find and fix foreign keys that have no supporting index",
    "Order composite index columns (equality first, then range or sort) and use partial, covering and expression indexes",
    "Weigh the write and storage cost of every index against the reads it serves",
    "Choose column types for money, time, text and enumerations that prevent bugs and save space",
  ],
  keyConcepts: ["Access pattern", "Physical design", "Foreign key index", "Composite index column order", "Partial index", "Covering index (INCLUDE)", "Expression index", "Write amplification", "numeric vs float", "timestamptz", "Enum vs lookup table vs CHECK"],

  what: `**Physical design** is the step where a logical model (entities, attributes, relationships, keys) becomes concrete PostgreSQL: exact column types, column order, indexes, and sometimes partitioning. The logical model says *what* is stored; the physical design decides *how* it is stored so the application's real queries are fast and the data stays correct.

Two decisions dominate everyday physical design:

1. **Indexes.** Which secondary structures exist so that each important query can find its rows without reading the whole table. An index is a design artefact derived from a list of **access patterns**: the concrete questions the application asks ("the 20 newest orders of customer X", "all unpaid invoices due before a date").
2. **Data types.** Whether a price is \`numeric\` or \`double precision\`, whether a timestamp carries a time zone, whether a status is an enum, a lookup table or a \`CHECK\`. Types decide correctness (rounding, time zones), storage size and how easy the schema is to change later.

This lesson treats indexing as a **design activity**. How the B-tree works internally and how to read \`EXPLAIN ANALYZE\` output are covered in depth in the PostgreSQL course; here you learn to decide which indexes a schema needs before it ships.`,

  why: `Most production performance incidents in relational systems trace back to physical design, not to the database engine:

- A **missing index on a foreign key** makes deleting a customer scan the entire \`orders\` table, and makes the most common join in the application a sequential scan once the table grows.
- A composite index in the **wrong column order** exists, gets maintained on every write, and is still useless for the query it was created for.
- **Too many indexes** turn every \`INSERT\` into ten index writes, bloat WAL and replication traffic, and prevent cheap in-place (HOT) updates.
- **Wrong types** cause correctness bugs that no index can fix: a \`float\` money column that cannot store 0.10 exactly, a \`timestamp without time zone\` that silently shifts an hour at daylight-saving changes, a \`varchar(50)\` that rejects a real customer's name.

Designing indexes and types from the access patterns up front is far cheaper than discovering them from a 3 a.m. alert on a 500 GB table, where every fix is now a careful online migration (next lesson).`,

  how: `A repeatable process turns requirements into a physical design:

1. **Write down the access patterns.** For each screen, API endpoint and background job, record the query shape: filter columns (equality or range), sort order, limit, columns returned, and how often it runs. Also note write rates per table.
2. **Index every foreign key** that is used for joins or whose parent rows can be deleted or have their key updated. PostgreSQL indexes primary keys and unique constraints automatically, but **not** the referencing side of a foreign key.
3. **Design composite indexes per pattern.** Put columns compared with equality first, then the single range or sort column. One well-ordered index often serves several patterns because any **leading prefix** of its columns is usable.
4. **Narrow or widen deliberately.** Use a **partial index** (\`WHERE status = 'pending'\`) when queries only ever target a small subset; add \`INCLUDE\` columns when a hot query can then be answered from the index alone; use an **expression index** when queries filter on a computed value such as \`lower(email)\`.
5. **Count the cost.** Every index is updated on each insert, on deletes (via vacuum) and on updates of indexed columns. Drop indexes that are unused or are a prefix of another index.
6. **Choose types for correctness first, size second.** \`numeric\` or integer minor units for money, \`timestamptz\` for instants, \`text\` with \`CHECK\` for bounded strings, \`bigint\` for keys, and a deliberate choice between enum, lookup table and \`CHECK\` for categorical values.
7. **Verify with data.** Load realistic volumes, run each access pattern with \`EXPLAIN (ANALYZE, BUFFERS)\`, and watch \`pg_stat_user_indexes\` in production.`,

  subtopics: [
    {
      title: "Access patterns come first",
      body: `An index only makes sense relative to a query. Before creating any index, write a short **access-pattern table**:

| # | Pattern | Filter | Sort / limit | Frequency |
|---|---|---|---|---|
| A1 | Customer's order history | \`customer_id = ?\` | \`ordered_at DESC\` limit 20 | 300/s |
| A2 | Order detail with lines | \`order_items.order_id = ?\` | none | 300/s |
| A3 | Warehouse queue | \`status = 'paid'\` | \`ordered_at\` limit 100 | 1/s |
| A4 | Login | \`lower(email) = ?\` | none | 50/s |
| A5 | Monthly revenue report | \`ordered_at\` range | group by month | 1/day |

Then derive one index per pattern and merge them where one index serves several patterns. Patterns that run once a day over most of the table (A5) usually need **no** index: a sequential scan of the whole table is the right plan for a whole-table report.

This mirrors how document and key-value stores force you to design (Module 6): the difference is that a relational schema still answers *unplanned* queries correctly, just more slowly, so you can add indexes as new patterns appear.`,
    },
    {
      title: "Foreign keys need an index on the referencing side",
      body: `\`PRIMARY KEY\` and \`UNIQUE\` create indexes automatically. \`REFERENCES\` does **not**. For \`orders.customer_id REFERENCES customers(id)\`, the index on \`customers.id\` exists, but nothing indexes \`orders.customer_id\`. Two things then become slow as \`orders\` grows:

- **Joins and lookups** from the parent: "orders of customer 42" (the most common query in most apps).
- **Deleting or re-keying a parent row.** The foreign key's system trigger must check that no child references the deleted customer; without an index that check is a sequential scan of \`orders\`, executed **once per deleted parent row**, while holding locks.

An index whose **leading column** is the foreign key column covers it. In the seed dataset, \`order_items\` has \`PRIMARY KEY (order_id, product_id)\`, so \`order_items.order_id\` is covered, but \`order_items.product_id\` is not.

> [!TIP]
> Make "every foreign key has an index, or a written reason why not" a schema review rule. The catalog query in the examples below finds the exceptions automatically and fits nicely into a CI check.`,
      code: {
        language: "sql",
        code: `CREATE INDEX orders_customer_id_idx ON orders (customer_id);
CREATE INDEX order_items_product_id_idx ON order_items (product_id);`,
      },
    },
    {
      title: "Composite indexes: column order is the design",
      body: `A B-tree on \`(a, b, c)\` is sorted by \`a\`, then by \`b\` within each \`a\`, then by \`c\`. It can efficiently serve:

- \`WHERE a = ?\`, \`WHERE a = ? AND b = ?\`, \`WHERE a = ? AND b = ? AND c > ?\`
- \`WHERE a = ? ORDER BY b\` (rows come out already sorted, so \`LIMIT\` stops early)

It serves \`WHERE b = ?\` alone poorly or not at all, because matching \`b\` values are scattered across every \`a\`. (PostgreSQL 18 added *skip scan*, which helps when the skipped leading column has few distinct values, but do not design around it.)

Rules of thumb:

1. **Equality columns first**, then **one** range or sort column last. \`(customer_id, ordered_at)\` serves "orders of customer X, newest first"; \`(ordered_at, customer_id)\` does not.
2. Among equality columns, order by which **prefixes other queries need**, not by "most selective first". Selectivity matters far less than prefix reuse.
3. An index on \`(a, b)\` makes a separate index on \`(a)\` **redundant**. Drop the shorter one.
4. Match the sort direction only when mixing directions: \`ORDER BY a ASC, b DESC\` needs \`(a, b DESC)\`; a uniform \`ORDER BY\` can scan the index backwards.`,
    },
    {
      title: "Partial, covering and expression indexes",
      body: `Three tools let one index fit a pattern precisely:

- **Partial index**: \`CREATE INDEX ... WHERE status = 'paid'\`. Only matching rows are indexed. A work queue of 2,000 pending rows inside a 200M-row table gets a tiny, hot index. The query's \`WHERE\` must imply the index predicate for the planner to use it. Partial **unique** indexes express conditional rules such as "one active subscription per account" (Module 2).
- **Covering index**: \`CREATE INDEX ... (customer_id, ordered_at) INCLUDE (status, total)\`. The included columns are stored in leaf entries but are not part of the search key. If every column a query needs is in the index, PostgreSQL can perform an **index-only scan** and skip the table (when the visibility map says the pages are all-visible). Use it for a few very hot queries, not everywhere, since it widens the index.
- **Expression index**: \`CREATE INDEX ... (lower(email))\`. Indexes a computed value. The query must use the **same expression** (\`WHERE lower(email) = lower($1)\`). Common for case-insensitive lookups, \`(payload->>'type')\` on JSONB, or \`date_trunc\` buckets (the function must be \`IMMUTABLE\`).

Other index types matter for specific designs: **GIN** for \`jsonb\`, arrays and full-text search; **GiST** for ranges and exclusion constraints; **BRIN** for huge append-only tables where a column correlates with physical order (event time in a log table), at a tiny fraction of a B-tree's size.`,
      code: {
        language: "sql",
        code: `-- Warehouse queue: only paid orders, oldest first
CREATE INDEX orders_paid_queue_idx ON orders (ordered_at) WHERE status = 'paid';

-- Order history served from the index alone
CREATE INDEX orders_history_idx ON orders (customer_id, ordered_at DESC) INCLUDE (status);

-- Case-insensitive login
CREATE UNIQUE INDEX customers_email_lower_key ON customers (lower(email));`,
      },
    },
    {
      title: "The write cost of indexes",
      body: `Indexes are not free. Each one adds:

- **Write amplification**: an \`INSERT\` writes the heap tuple plus one entry per index, each generating WAL that is also shipped to every replica.
- **Lost HOT updates**: PostgreSQL can update a row "in place" on the same page without touching indexes (a *heap-only tuple* update) only if **no indexed column changed**. Indexing a frequently updated column such as \`last_seen_at\` forces every update to insert new entries into **every** index on the table.
- **Memory pressure**: indexes compete with table data for \`shared_buffers\` and the OS cache.
- **Maintenance**: vacuum must clean every index; bloated indexes need \`REINDEX CONCURRENTLY\`.

Audit regularly: \`pg_stat_user_indexes.idx_scan = 0\` after a full business cycle (including month-end jobs) marks candidates for removal, and indexes that are a leading prefix of another index are usually redundant. A reasonable target for an OLTP table is "every index justified by a named access pattern or constraint".`,
    },
    {
      title: "Choosing data types for correctness and size",
      body: `| Data | Use | Avoid | Why |
|---|---|---|---|
| Money | \`numeric(12,2)\` or \`bigint\` minor units (cents) | \`real\`, \`double precision\`, \`money\` | Floats cannot represent 0.10 exactly; \`money\` depends on the \`lc_monetary\` setting and has no currency |
| Instants (when something happened) | \`timestamptz\` | \`timestamp\` | \`timestamptz\` stores UTC and converts on display; \`timestamp\` stores wall-clock time with no zone, so its meaning depends on whoever wrote it |
| Calendar dates (birthday, due date) | \`date\` | \`timestamptz\` | A birthday is not an instant |
| Strings | \`text\` + \`CHECK (char_length(x) <= n)\` when a limit is a real rule | \`varchar(n)\` "for performance", \`char(n)\` | In PostgreSQL \`text\` and \`varchar\` are stored identically; \`char(n)\` pads with spaces |
| Keys | \`bigint\` identity or \`uuid\` (v7) | \`integer\` on big tables | Module 2 |
| Flags | \`boolean NOT NULL\` | \`'Y'/'N'\` text | Self-documenting, 1 byte |
| Semi-structured extras | \`jsonb\` | \`json\`, \`text\` | Module 4 |

**Categorical values** (status, plan, country) have three designs:

- \`CHECK (status IN (...))\`: simplest, easy to change (drop and re-add the constraint), no join. Best for small sets owned by the code.
- **Enum type**: 4 bytes, ordered, type-safe. Adding values is easy (\`ALTER TYPE ... ADD VALUE\`); renaming a value is possible; **removing** a value is not supported without recreating the type.
- **Lookup table + FK**: values are data, can carry attributes (display name, sort order, active flag) and can be managed without DDL. Best when non-developers edit the list or values have metadata.

Column order also has a small physical effect: PostgreSQL aligns 8-byte types on 8-byte boundaries, so interleaving \`boolean\` and \`bigint\` columns wastes padding. On very large tables, grouping fixed-width 8-byte columns first can save a few bytes per row; never let it override readability on ordinary tables.`,
    },
  ],

  syntax: {
    body: "The index variants used in physical design:",
    code: {
      language: "sql",
      code: `-- Plain and composite B-tree (equality columns first, range/sort last)
CREATE INDEX orders_customer_id_idx       ON orders (customer_id);
CREATE INDEX orders_customer_recent_idx   ON orders (customer_id, ordered_at DESC);

-- Partial: index only the rows a query targets
CREATE INDEX orders_paid_queue_idx        ON orders (ordered_at) WHERE status = 'paid';

-- Covering: extra payload columns for index-only scans
CREATE INDEX orders_history_cover_idx     ON orders (customer_id, ordered_at) INCLUDE (status);

-- Expression: index a computed value (query must use the same expression)
CREATE UNIQUE INDEX customers_email_ci_key ON customers (lower(email));

-- Other access methods
CREATE INDEX events_payload_gin  ON events USING gin (payload jsonb_path_ops);
CREATE INDEX events_time_brin    ON events USING brin (occurred_at);

-- On a live production table, build without blocking writes (not inside a transaction)
CREATE INDEX CONCURRENTLY orders_customer_id_idx ON orders (customer_id);`,
    },
  },

  examples: [
    {
      id: "fk-index-audit",
      title: "Find foreign keys without a supporting index",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `-- For every single-column foreign key, is there an index whose FIRST column is that column?
SELECT c.conrelid::regclass AS table_name,
       a.attname            AS fk_column,
       c.confrelid::regclass AS references_table
FROM pg_constraint c
JOIN pg_attribute a
  ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace
  AND NOT EXISTS (
    SELECT 1 FROM pg_index i
    WHERE i.indrelid = c.conrelid
      AND i.indkey[0] = c.conkey[1]      -- leading index column
  )
ORDER BY 1::text, 2;`,
      explanation: "The seed schema declares foreign keys but, like most schemas written without a review, indexes none of the referencing columns except `order_items.order_id`, which is the leading column of the composite primary key. The result lists `products.category_id`, `orders.customer_id`, `order_items.product_id`, `reviews.product_id`, `reviews.customer_id`, `categories.parent_id` and `employees.manager_id`. Each is a join that becomes a sequential scan as data grows, and a parent delete that scans the child table. (This version handles single-column FKs; for composite FKs compare the whole `conkey` array with a prefix of `indkey`.)",
    },
    {
      id: "composite-order",
      title: "Column order decides which queries an index serves",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE big_orders AS
SELECT g AS id,
       (g % 5000) + 1                         AS customer_id,
       date '2024-01-01' + (g % 365)          AS ordered_at,
       (ARRAY['pending','paid','shipped'])[g % 3 + 1] AS status
FROM generate_series(1, 60000) AS g;

CREATE INDEX big_orders_cust_date_idx ON big_orders (customer_id, ordered_at DESC);
ANALYZE big_orders;

-- Equality on the leading column + sort on the second: rows come out pre-sorted
EXPLAIN (COSTS OFF)
SELECT id, ordered_at FROM big_orders
WHERE customer_id = 42
ORDER BY ordered_at DESC
LIMIT 5;`,
      explanation: "With an equality on `customer_id` and an `ORDER BY ordered_at DESC LIMIT 5`, the plan walks the index for customer 42 in already-sorted order and stops after five entries: an `Index Scan` (or bitmap scan on very small data) with **no Sort node**. Change the query to `WHERE ordered_at = '2024-03-01'` alone and the planner can no longer use the index efficiently, because `ordered_at` is not the leading column. Exact plans depend on statistics and version, so read them as shapes, not as fixed output.",
    },
    {
      id: "partial-covering",
      title: "A partial index for a work queue",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE jobs AS
SELECT g AS id,
       CASE WHEN g % 500 = 0 THEN 'queued' ELSE 'done' END AS state,
       timestamptz '2024-01-01' + g * interval '1 minute' AS created_at
FROM generate_series(1, 50000) AS g;

CREATE INDEX jobs_all_state_idx ON jobs (state, created_at);
CREATE INDEX jobs_queued_idx    ON jobs (created_at) WHERE state = 'queued';
ANALYZE jobs;

SELECT indexrelid::regclass AS index_name,
       pg_relation_size(indexrelid) / 8192 AS pages
FROM pg_index WHERE indrelid = 'jobs'::regclass
ORDER BY 1::text;`,
      explanation: "Only 100 of 50,000 jobs are queued, but the full index stores an entry for every row. The partial index stores just the 100 queued rows, so it is a page or two instead of hundreds: it stays in memory, costs nothing when `done` rows are inserted, and still serves `WHERE state = 'queued' ORDER BY created_at LIMIT 10`. When a job moves to `done`, its entry leaves the partial index's live set, which keeps the queue index small forever.",
    },
    {
      id: "types-correctness",
      title: "Types that prevent bugs: money and time zones",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `SELECT
  (0.1::float8 + 0.2::float8) = 0.3::float8          AS float_adds_up,
  (0.1::numeric + 0.2::numeric) = 0.3::numeric       AS numeric_adds_up,
  (SELECT sum(0.10::float8) FROM generate_series(1, 10)) = 1.0 AS ten_dimes_float,
  (SELECT sum(0.10::numeric) FROM generate_series(1, 10)) = 1.0 AS ten_dimes_numeric,
  -- The same instant shown in two zones: timestamptz stores one UTC value
  (timestamptz '2024-03-31 00:30:00+00' AT TIME ZONE 'Europe/London')::text AS london_wall_clock,
  (timestamptz '2024-03-31 01:30:00+00' AT TIME ZONE 'Europe/London')::text AS one_hour_later_in_london;`,
      explanation: "`float8` arithmetic is binary floating point: 0.1 + 0.2 is not exactly 0.3 and ten dimes do not sum to exactly 1.0, which is how invoice totals end up a cent off. `numeric` is exact decimal arithmetic. The time-zone columns show 31 March 2024, when the UK switched to summer time at 01:00 UTC: one real hour later the London wall clock jumps from 00:30 to 02:30. Storing instants as `timestamptz` (UTC internally) keeps durations and ordering correct; storing wall-clock `timestamp` values loses that information.",
    },
  ],

  internals: `### What an index costs on each write

When a row is inserted, PostgreSQL writes the tuple to a heap page and then calls each index's insert routine (\`aminsert\`) with the key built from the new tuple. Every one of those writes is WAL-logged, and after each checkpoint the first change to a page logs the **whole 8 kB page** (full-page writes), so many indexes on random keys multiply WAL volume.

On \`UPDATE\`, PostgreSQL creates a new tuple version (MVCC). If no indexed column changed and the page has room, it performs a **HOT update**: the new version is chained from the old one on the same page and indexes are not touched. If any indexed column changed, *every* index gets a new entry. \`pg_stat_user_tables.n_tup_hot_upd\` compared with \`n_tup_upd\` shows how often you get the cheap path; adding an index on a hot column can collapse that ratio.

### How the planner picks an index

The planner estimates selectivity from \`pg_statistic\` (gathered by \`ANALYZE\`): most common values, histograms and correlation between value order and physical order. It compares the cost of a sequential scan, an index scan, an index-only scan (needs the visibility map) and a bitmap scan. That is why an index on a low-selectivity column (\`status\` with three values) is often ignored, and why partial indexes work: their predicate removes the unselective part.

### Foreign key checks

A foreign key is implemented with system triggers. Deleting a parent row fires a trigger that runs, in effect, \`SELECT 1 FROM child WHERE fk = $1 FOR KEY SHARE\`. Without an index on \`child.fk\`, that is a sequential scan for every deleted parent row, and with \`ON DELETE CASCADE\` the same lookup is used to find rows to delete.`,

  mistakes: [
    {
      title: "Assuming foreign keys are indexed automatically",
      explanation: "Some other databases (MySQL/InnoDB) create an index for each foreign key. PostgreSQL does not. Schemas ported from MySQL, or generated by ORMs, frequently ship with unindexed FKs that only hurt once the child table is large.",
      wrong: { language: "sql", code: `CREATE TABLE comments (
  id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  post_id bigint NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  body    text NOT NULL
);
-- Deleting one post scans all comments.` },
      right: { language: "sql", code: `CREATE TABLE comments (
  id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  post_id bigint NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  body    text NOT NULL
);
CREATE INDEX comments_post_id_idx ON comments (post_id);` },
    },
    {
      title: "Range column before equality column",
      explanation: "With the range column first, the index is sorted by date across all customers, so finding one customer's rows means scanning every entry in the date range.",
      wrong: { language: "sql", code: `CREATE INDEX orders_date_customer_idx ON orders (ordered_at, customer_id);
-- for: WHERE customer_id = $1 AND ordered_at >= $2` },
      right: { language: "sql", code: `CREATE INDEX orders_customer_date_idx ON orders (customer_id, ordered_at);` },
    },
    {
      title: "Indexing every column \"just in case\"",
      explanation: "Single-column indexes on every column rarely match real multi-column patterns, slow every write, block HOT updates, and fill memory. Each index should map to a named access pattern or constraint.",
    },
    {
      title: "Expression mismatch with an expression index",
      explanation: "An index on `lower(email)` is not used by `WHERE email = $1` or `WHERE upper(email) = ...`. The query must use the exact indexed expression.",
      wrong: { language: "sql", code: `CREATE INDEX users_email_lower_idx ON users (lower(email));
SELECT * FROM users WHERE email ILIKE $1;   -- cannot use the index` },
      right: { language: "sql", code: `SELECT * FROM users WHERE lower(email) = lower($1);` },
    },
    {
      title: "Storing money in floating point",
      explanation: "`real`/`double precision` cannot store most decimal fractions exactly, so sums drift by fractions of a cent and equality checks fail. Use `numeric(p,s)` or integer minor units, and store the currency alongside.",
      wrong: { language: "sql", code: `price double precision NOT NULL` },
      right: { language: "sql", code: `price_minor bigint NOT NULL CHECK (price_minor >= 0),
currency    char(3) NOT NULL REFERENCES currency(code)` },
    },
  ],

  bestPractices: [
    "Write the access-pattern table (filter, sort, limit, frequency) before creating indexes, and name each index after the pattern or columns it serves.",
    "Index the referencing side of every foreign key unless you can state why it is never joined or deleted from.",
    "In composite indexes put equality columns first and one range or sort column last; drop indexes that are a prefix of another.",
    "Prefer partial indexes for small hot subsets (queues, active rows) and reserve INCLUDE for a few very hot queries.",
    "Measure: check `pg_stat_user_indexes.idx_scan` and the HOT update ratio before and after adding indexes.",
    "Use `numeric` or integer minor units for money, `timestamptz` for instants, `date` for calendar dates and `text` with `CHECK` for bounded strings.",
    "Build indexes on live tables with `CREATE INDEX CONCURRENTLY` (next lesson).",
  ],

  interview: [
    {
      question: "How do you decide which indexes a new table needs?",
      answer: "I start from access patterns, not columns: list each query with its filters, sort, limit and frequency, plus the table's write rate. Primary key and unique constraints give some indexes for free; I add one for every foreign key that is joined or whose parent can be deleted; then I design composite indexes with equality columns first and the range/sort column last, merging patterns that share a prefix. Small hot subsets get partial indexes. Rare full-table reports usually get none. Finally I validate with realistic data volumes and EXPLAIN ANALYZE, and monitor index usage after release.",
      level: "intermediate",
    },
    {
      question: "Why can adding an index slow down an UPDATE-heavy table even if the index is never used for reads?",
      answer: "Each index must be maintained on writes. More importantly, PostgreSQL's HOT optimisation only applies when no indexed column changes; if you index a frequently updated column, every update must insert new entries into all indexes on the table instead of chaining the new tuple version on the same page. That increases I/O, WAL, replication lag and vacuum work.",
      level: "advanced",
    },
    {
      question: "Enum type, lookup table or CHECK constraint for an order status?",
      answer: "A CHECK constraint is the simplest when the set is small and owned by code; changing it is a constraint swap. An enum is compact and ordered and adding values is easy, but values cannot be removed without recreating the type. A lookup table with a foreign key is best when values carry metadata (labels, sort order, active flags) or are managed as data by non-developers. For a lifecycle status that drives code paths I usually choose CHECK or enum; for something like product categories, a lookup table.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "index-the-foreign-keys",
      title: "Index every foreign key in the shop schema",
      difficulty: "easy",
      language: "sql",
      prompt: `The final query in the starter is the foreign-key audit from the examples: it lists every foreign key column that is **not** the leading column of any index.

Add \`CREATE INDEX\` statements **above** the audit so that it returns **no rows**. Create exactly one index per unindexed foreign key; do not add an index for \`order_items.order_id\`, which the composite primary key already covers.`,
      requirements: ["One CREATE INDEX per unindexed foreign key column", "Do not modify the audit query", "Do not drop any constraint"],
      starter: `-- Add your CREATE INDEX statements here


-- Audit: foreign keys without a supporting index (keep unchanged)
SELECT c.conrelid::regclass::text AS table_name, a.attname AS fk_column
FROM pg_constraint c
JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace
  AND NOT EXISTS (SELECT 1 FROM pg_index i
                  WHERE i.indrelid = c.conrelid AND i.indkey[0] = c.conkey[1])
ORDER BY 1, 2;`,
      hints: [
        "Run the starter first: the audit tells you exactly which seven columns need an index.",
        "The tables involved are categories, products, orders, order_items, employees and reviews (reviews has two).",
        "For example: `CREATE INDEX orders_customer_id_idx ON orders (customer_id);`",
      ],
      tests: [
        { description: "the audit returns no unindexed foreign keys", expected: [] },
        { description: "all seven indexes exist", hidden: true, expected: [] },
      ],
      solution: `CREATE INDEX categories_parent_id_idx    ON categories (parent_id);
CREATE INDEX products_category_id_idx    ON products (category_id);
CREATE INDEX orders_customer_id_idx      ON orders (customer_id);
CREATE INDEX order_items_product_id_idx  ON order_items (product_id);
CREATE INDEX employees_manager_id_idx    ON employees (manager_id);
CREATE INDEX reviews_product_id_idx      ON reviews (product_id);
CREATE INDEX reviews_customer_id_idx     ON reviews (customer_id);

-- Audit: foreign keys without a supporting index (keep unchanged)
SELECT c.conrelid::regclass::text AS table_name, a.attname AS fk_column
FROM pg_constraint c
JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace
  AND NOT EXISTS (SELECT 1 FROM pg_index i
                  WHERE i.indrelid = c.conrelid AND i.indkey[0] = c.conkey[1])
ORDER BY 1, 2;`,
      explanation: "PostgreSQL never indexes the referencing side of a foreign key for you. Each new index makes joins from the parent and parent deletes (the FK trigger's lookup) index-driven. `order_items.order_id` was already covered because it is the first column of the composite primary key, so an extra index there would be pure write overhead. On a production database each statement would be `CREATE INDEX CONCURRENTLY`, run outside a transaction.",
    },
    {
      kind: "code",
      id: "correct-column-types",
      title: "Choose correct types for an invoice line",
      difficulty: "medium",
      language: "sql",
      prompt: `Create a table \`invoice_lines\` with these columns and types chosen for correctness:

- \`id\`: a \`bigint\` identity primary key
- \`description\`: a string of at most 200 characters, using \`text\` plus a \`CHECK\` (not \`varchar\`)
- \`unit_price\`: exact money with 2 decimal places, \`numeric(12,2)\`, never negative
- \`quantity\`: an integer greater than zero
- \`billed_at\`: an **instant** in time (time-zone aware)
- \`service_date\`: a calendar day

The final query (keep it) inspects the catalog. It should list the columns in order with data types \`bigint\`, \`text\`, \`numeric\`, \`integer\`, \`timestamp with time zone\`, \`date\`, and report that the table has at least three CHECK constraints.`,
      requirements: ["Use the exact column names and order given", "description must be text with a length CHECK", "At least three CHECK constraints in total"],
      starter: `CREATE TABLE invoice_lines (
  id           serial PRIMARY KEY,
  description  varchar(200),
  unit_price   double precision,
  quantity     integer,
  billed_at    timestamp,
  service_date timestamp
);

SELECT c.column_name, c.data_type,
       (SELECT count(*) >= 3 FROM pg_constraint
        WHERE conrelid = 'invoice_lines'::regclass AND contype = 'c') AS has_checks
FROM information_schema.columns c
WHERE c.table_name = 'invoice_lines'
ORDER BY c.ordinal_position;`,
      hints: [
        "Replace each type; `serial` is an `integer`, not a `bigint` identity.",
        "Instants use `timestamptz`; calendar days use `date`; exact money uses `numeric(12,2)`.",
        "Add `CHECK (char_length(description) <= 200)`, `CHECK (unit_price >= 0)` and `CHECK (quantity > 0)`.",
      ],
      tests: [
        {
          description: "columns have correct types and checks exist",
          orderMatters: true,
          expected: [
            { column_name: "id", data_type: "bigint", has_checks: true },
            { column_name: "description", data_type: "text", has_checks: true },
            { column_name: "unit_price", data_type: "numeric", has_checks: true },
            { column_name: "quantity", data_type: "integer", has_checks: true },
            { column_name: "billed_at", data_type: "timestamp with time zone", has_checks: true },
            { column_name: "service_date", data_type: "date", has_checks: true },
          ],
        },
        {
          description: "money is exact and instants are time-zone aware",
          hidden: true,
          orderMatters: true,
          expected: [
            { column_name: "id", data_type: "bigint", has_checks: true },
            { column_name: "description", data_type: "text", has_checks: true },
            { column_name: "unit_price", data_type: "numeric", has_checks: true },
            { column_name: "quantity", data_type: "integer", has_checks: true },
            { column_name: "billed_at", data_type: "timestamp with time zone", has_checks: true },
            { column_name: "service_date", data_type: "date", has_checks: true },
          ],
        },
      ],
      solution: `CREATE TABLE invoice_lines (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  description  text NOT NULL CHECK (char_length(description) <= 200),
  unit_price   numeric(12,2) NOT NULL CHECK (unit_price >= 0),
  quantity     integer NOT NULL CHECK (quantity > 0),
  billed_at    timestamptz NOT NULL DEFAULT now(),
  service_date date NOT NULL
);

SELECT c.column_name, c.data_type,
       (SELECT count(*) >= 3 FROM pg_constraint
        WHERE conrelid = 'invoice_lines'::regclass AND contype = 'c') AS has_checks
FROM information_schema.columns c
WHERE c.table_name = 'invoice_lines'
ORDER BY c.ordinal_position;`,
      explanation: "`numeric(12,2)` does exact decimal arithmetic, so totals never drift by fractions of a cent. `timestamptz` stores a UTC instant and converts on output, so the billing moment is unambiguous across servers and daylight-saving changes; `service_date` is a calendar concept, so `date` is right. `text` with a `CHECK` behaves exactly like `varchar(200)` in storage and speed, but the limit is a named, easily changed rule. NOT NULL is not a CHECK constraint (`contype = 'c'`), so the three explicit CHECKs are what the test counts.",
    },
    {
      kind: "self-check",
      id: "design-index-set",
      title: "Derive an index set from access patterns",
      difficulty: "hard",
      language: "sql",
      prompt: `A support-ticket system has this table (50M rows, 200 inserts/s, 500 updates/s mostly to \`status\` and \`updated_at\`):

\`\`\`sql
CREATE TABLE tickets (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id      bigint NOT NULL REFERENCES orgs(id),
  requester_id bigint NOT NULL REFERENCES users(id),
  assignee_id bigint REFERENCES users(id),
  status      text NOT NULL CHECK (status IN ('open','pending','solved','closed')),
  priority    smallint NOT NULL,
  subject     text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
\`\`\`

Access patterns:

1. An org's tickets, newest first, paginated (very frequent).
2. An agent's **open** tickets ordered by priority then age (frequent; at most a few thousand open tickets per agent; 95% of tickets are closed).
3. A requester's tickets ("my requests").
4. Deleting a user (rare, but must not time out).
5. A nightly export of tickets updated in the last 24 hours.

Write the \`CREATE INDEX\` statements you would add and justify each in a comment. State which patterns get no new index and why.`,
      requirements: ["One justified index per pattern that needs one", "Correct composite column order", "Consider the update-heavy columns and the 95% closed ratio"],
      hints: [
        "Pattern 1 is equality on org_id plus a sort on created_at.",
        "Pattern 2 only ever touches open tickets: think partial index. Avoid indexing columns that change constantly unless necessary.",
        "Patterns 3 and 4 both need the user foreign keys indexed; pattern 5 runs once a day.",
      ],
      checklist: [
        "Index on (org_id, created_at DESC) or (org_id, created_at, id) for pattern 1",
        "Partial index on (assignee_id, priority, created_at) WHERE status IN ('open','pending') or similar for pattern 2",
        "Indexes on requester_id and assignee_id so FK checks on user deletion are not sequential scans",
        "No B-tree on updated_at (or a deliberate BRIN/justification) because it changes on every update and the export is nightly",
        "Mentions CREATE INDEX CONCURRENTLY for a live 50M-row table",
      ],
      solution: `-- P1: org timeline, equality then sort; id breaks ties for keyset pagination
CREATE INDEX CONCURRENTLY tickets_org_created_idx
  ON tickets (org_id, created_at DESC, id DESC);

-- P2: agent queue; partial keeps it tiny (5% of rows) and only open-ish rows churn in it
CREATE INDEX CONCURRENTLY tickets_agent_queue_idx
  ON tickets (assignee_id, priority, created_at)
  WHERE status IN ('open', 'pending');

-- P3 + P4: requester history and FK check when a user is deleted
CREATE INDEX CONCURRENTLY tickets_requester_idx ON tickets (requester_id, created_at DESC);

-- P4: FK check on assignee_id for user deletion (closed tickets included)
CREATE INDEX CONCURRENTLY tickets_assignee_idx ON tickets (assignee_id);

-- P5: no B-tree on updated_at. It changes on ~every update, so indexing it
-- would kill HOT updates on a 500 updates/s table. A nightly scan (or a
-- change-capture/outbox feed) is cheaper. If needed, a BRIN on created_at
-- helps time-ranged exports because insert order correlates with it.`,
      explanation: "Each index maps to a pattern and respects equality-first ordering. The partial index on open tickets exploits the 95% closed ratio. The user FKs need indexes for deletes regardless of read patterns. Avoiding an index on the hottest updated column preserves HOT updates, which matters more for this workload than speeding up one nightly job.",
    },
  ],

  quiz: [
    {
      id: "q-fk-auto",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "PostgreSQL automatically creates an index on the referencing column when you declare a FOREIGN KEY.",
      answer: false,
      explanation: "Only PRIMARY KEY, UNIQUE and EXCLUDE constraints create indexes. The referencing side of a foreign key must be indexed explicitly.",
    },
    {
      id: "q-composite",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which index best serves `WHERE account_id = $1 AND created_at >= $2 ORDER BY created_at`?",
      options: ["(created_at, account_id)", "(account_id, created_at)", "(account_id) and (created_at) as two separate indexes", "(created_at)"],
      answer: 1,
      optionNotes: ["The range column first scatters one account's rows across the whole date range.", null, "Two single-column indexes can be combined with a bitmap AND, but the result is not ordered and does far more work.", "Ignores the equality filter entirely."],
      explanation: "Equality column first, then the range/sort column: the scan starts at (account, date) and reads consecutive, already-sorted entries.",
    },
    {
      id: "q-partial-use",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "An index exists: `CREATE INDEX ON jobs (created_at) WHERE state = 'queued'`. Which query can use it?",
      options: [
        "`SELECT * FROM jobs ORDER BY created_at LIMIT 10`",
        "`SELECT * FROM jobs WHERE state = 'queued' ORDER BY created_at LIMIT 10`",
        "`SELECT * FROM jobs WHERE state <> 'done' ORDER BY created_at LIMIT 10`",
        "`SELECT * FROM jobs WHERE created_at > now() - interval '1 day'`",
      ],
      answer: 1,
      explanation: "The planner uses a partial index only when the query's WHERE clause provably implies the index predicate. `state <> 'done'` does not imply `state = 'queued'`.",
    },
    {
      id: "q-hot",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "You add an index on `users.last_seen_at`, which is updated on every request. What is the most significant side effect?",
      options: [
        "Reads on `users` become slower",
        "Updates can no longer be HOT, so every update writes new entries into every index on the table",
        "The table is rewritten",
        "Vacuum stops running",
      ],
      answer: 1,
      explanation: "HOT (heap-only tuple) updates require that no indexed column changes. Indexing a hot column forces full index maintenance on every update.",
    },
    {
      id: "q-types",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which type choices are correct? (Select all that apply)",
      options: ["`numeric(12,2)` for prices", "`double precision` for account balances", "`timestamptz` for when a payment happened", "`date` for a date of birth"],
      answers: [0, 2, 3],
      explanation: "Floating point cannot represent decimal money exactly. Instants use timestamptz; calendar dates use date.",
    },
    {
      id: "q-include",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the clause that adds non-key payload columns to a B-tree index so a query can use an index-only scan: `CREATE INDEX ON orders (customer_id) ______ (status);`",
      accepted: ["INCLUDE", "include"],
      explanation: "`INCLUDE` columns are stored in the leaf entries but are not part of the search key (PostgreSQL 11+).",
    },
  ],

  recap: [
    "Physical design starts from an access-pattern table: filter, sort, limit, frequency, plus write rates.",
    "PostgreSQL does not index foreign keys for you; index the referencing side for joins and parent deletes.",
    "Composite indexes: equality columns first, one range/sort column last; any leading prefix is usable.",
    "Partial indexes target hot subsets, INCLUDE enables index-only scans, expression indexes need the same expression in the query.",
    "Every index costs writes, WAL, memory and possibly HOT updates; drop unused and redundant ones.",
    "Types are correctness decisions: numeric or minor units for money, timestamptz for instants, text + CHECK for bounded strings.",
  ],

  flashcards: [
    { id: "fc-fk-index", kind: "concept", front: "Does PostgreSQL index foreign key columns automatically?", back: "No. Only the referenced side (PK/UNIQUE) is indexed. Index the referencing column yourself." },
    { id: "fc-order", kind: "concept", front: "Column order rule for composite B-tree indexes?", back: "Equality-filtered columns first, then a single range or sort column." },
    { id: "fc-partial", kind: "definition", front: "Partial index?", back: "An index with a `WHERE` predicate that only contains matching rows; used when the query's WHERE implies the predicate." },
    { id: "fc-hot", kind: "concept", front: "When is an UPDATE a HOT update?", back: "When no indexed column changes and the new tuple fits on the same heap page; indexes are not touched." },
    { id: "fc-money", kind: "mistake", front: "Why not store money as double precision?", back: "Binary floats cannot represent most decimal fractions exactly; sums drift. Use numeric or integer minor units." },
    { id: "fc-text", kind: "syntax", front: "Bounded string in PostgreSQL, idiomatically?", back: "`name text NOT NULL CHECK (char_length(name) <= 100)`; text and varchar perform identically." },
  ],

  references: [
    { label: "PostgreSQL: Indexes", url: "https://www.postgresql.org/docs/current/indexes.html" },
    { label: "PostgreSQL: Multicolumn Indexes", url: "https://www.postgresql.org/docs/current/indexes-multicolumn.html" },
    { label: "PostgreSQL: Partial Indexes", url: "https://www.postgresql.org/docs/current/indexes-partial.html" },
    { label: "PostgreSQL: Index-Only Scans and Covering Indexes", url: "https://www.postgresql.org/docs/current/indexes-index-only-scans.html" },
    { label: "PostgreSQL: Data Types", url: "https://www.postgresql.org/docs/current/datatype.html" },
    { label: "PostgreSQL: Heap-Only Tuples (HOT)", url: "https://www.postgresql.org/docs/current/storage-hot.html" },
  ],
};

export default indexingForAccessPatterns;
