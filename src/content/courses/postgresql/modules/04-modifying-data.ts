import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: INSERT, RETURNING and upserts                                     */
/* -------------------------------------------------------------------------- */

const insertAndUpsert: Lesson = {
  slug: "insert-and-upsert",
  title: "INSERT, RETURNING and Upserts with ON CONFLICT",
  level: "beginner",
  minutes: 35,
  summary: "Add rows with INSERT (single, multi-row and INSERT … SELECT), read generated values back with RETURNING, and make inserts idempotent with ON CONFLICT.",
  objectives: [
    "Write INSERT statements with explicit column lists, DEFAULT values and multiple rows",
    "Copy query results into a table with INSERT … SELECT",
    "Use RETURNING to get generated ids and final values without a second query",
    "Write upserts with ON CONFLICT DO NOTHING and DO UPDATE using EXCLUDED",
  ],
  keyConcepts: ["Column list", "DEFAULT", "Multi-row VALUES", "INSERT … SELECT", "RETURNING", "ON CONFLICT", "EXCLUDED", "Conflict target", "COPY"],

  what: `\`INSERT\` adds new rows to a table. You name the target table, optionally list the columns you are providing, and supply the values either as literal rows (\`VALUES (...), (...)\`) or as the result of a query (\`INSERT … SELECT\`). Columns you leave out receive their **default** value (or NULL if none is defined).

PostgreSQL adds two powerful extensions: **\`RETURNING\`** sends back the rows exactly as they were stored (including generated ids and defaults), and **\`ON CONFLICT\`** turns an insert that would violate a unique constraint into a "do nothing" or an update: an **upsert**.`,

  why: `Almost every feature of an application writes data: sign-ups, orders, events, imports. Getting inserts right matters in production because:

- **Generated values.** The application usually needs the new row's id immediately (to redirect, to insert child rows). \`RETURNING\` gives it in the same round trip, with no race.
- **Idempotency.** Webhooks, retries and message queues deliver the same event more than once. \`ON CONFLICT DO NOTHING\` makes a repeated insert harmless.
- **Sync and counters.** "Insert this product, or update its stock if it already exists" is a single atomic statement with \`ON CONFLICT DO UPDATE\`, instead of a check-then-insert that breaks under concurrency.
- **Bulk loading.** Multi-row \`VALUES\`, \`INSERT … SELECT\` and \`COPY\` are orders of magnitude faster than one statement per row.`,

  how: `For each row to insert, PostgreSQL:

1. Builds the full row: provided values for listed columns, \`DEFAULT\` expressions for the rest (identity/sequence values, \`now()\`, constants), NULL otherwise.
2. Coerces each value to the column's type (\`'2024-10-01'\` becomes a \`date\`).
3. Checks \`NOT NULL\` and \`CHECK\` constraints and fires \`BEFORE INSERT\` triggers.
4. Writes the new tuple into a heap page with free space and inserts an entry into **every index** on the table.
5. Checks unique and foreign-key constraints. A unique violation normally aborts the statement; with \`ON CONFLICT\` the executor instead skips the row or updates the existing one.
6. Evaluates \`RETURNING\` against the stored row and sends it to the client.

The whole statement is atomic: if row 999 of 1,000 fails a constraint, none of the 1,000 rows are inserted.`,

  subtopics: [
    {
      title: "Column lists, DEFAULT and multi-row VALUES",
      body: `Always name the columns you insert into. Positional inserts (\`INSERT INTO t VALUES (...)\`) silently break when a column is added or reordered. Omitted columns get their default; you can also request it explicitly with the \`DEFAULT\` keyword. One \`INSERT\` can carry many rows, which is much faster than many single-row statements because parsing, planning and network round trips happen once.`,
      code: {
        language: "sql",
        runnable: true,
        code: `INSERT INTO customers (id, name, email, city, country, tier, signup_date)
VALUES
  (13, 'Mina Okafor', 'mina@example.com', 'Lagos', 'Nigeria', DEFAULT, '2024-10-01'),
  (14, 'Noel Dubois', 'noel@example.com', 'Lyon',  'France',  'gold',  '2024-10-02');

SELECT id, name, tier, signup_date::text AS signup_date
FROM customers WHERE id >= 13 ORDER BY id;`,
      },
    },
    {
      title: "INSERT … SELECT",
      body: `Instead of \`VALUES\`, the source can be any query. The rows it returns are inserted, matched to the column list by **position**, so the select list must line up with the column list. This is how you archive rows, build summary tables or backfill a new table from existing data entirely inside the database, without shipping rows to the application and back.`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE TABLE out_of_stock_alerts (product_id integer, name text, noticed_on date DEFAULT current_date);

INSERT INTO out_of_stock_alerts (product_id, name)
SELECT id, name FROM products WHERE stock = 0;

SELECT product_id, name FROM out_of_stock_alerts;`,
      },
    },
    {
      title: "RETURNING",
      body: `\`RETURNING\` turns an INSERT (and UPDATE, DELETE, MERGE) into a statement that also produces rows. It sees the row **as stored**, after defaults, triggers and type coercion. Use it to fetch identity values (\`RETURNING id\`) instead of the racy pattern of selecting \`max(id)\` afterwards. Drivers expose it like any SELECT result.`,
    },
    {
      title: "ON CONFLICT: DO NOTHING and DO UPDATE",
      body: `\`ON CONFLICT (conflict_target)\` names a unique index or constraint (by columns, or \`ON CONSTRAINT name\`). When an inserted row would violate it:

- \`DO NOTHING\` skips the row silently (it is not returned by RETURNING).
- \`DO UPDATE SET …\` updates the **existing** row instead. Inside \`SET\` and \`WHERE\`, the table name (or alias) refers to the existing row, and the special table **\`EXCLUDED\`** refers to the row you tried to insert.

An optional \`WHERE\` on \`DO UPDATE\` makes the update conditional (for example, only overwrite if the incoming data is newer). Upserts are atomic and safe under concurrency: two sessions upserting the same key never both insert.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Email is UNIQUE. The first row conflicts with Ava's existing row.
INSERT INTO customers (id, name, email, city, country, signup_date)
VALUES (20, 'Ava P.', 'ava@example.com', 'Leeds', 'UK', '2024-10-05'),
       (21, 'Omar Said', 'omar@example.com', 'Cairo', 'Egypt', '2024-10-05')
ON CONFLICT (email) DO NOTHING
RETURNING id, name;   -- only Omar is returned`,
      },
    },
    {
      title: "COPY for bulk loading",
      body: `For large imports, \`COPY\` streams rows in CSV or text format directly into a table, skipping per-statement overhead. It is the fastest way to load data and what \`pg_dump\` uses. \`COPY … FROM 'file'\` reads a file on the **server** (requires privileges); psql's \`\\copy\` reads a file on the **client** and streams it. Drivers expose \`COPY FROM STDIN\` for application-side bulk loads.

\`\`\`sql
COPY products (id, name, category_id, price, stock)
FROM '/var/lib/postgresql/import/products.csv'
WITH (FORMAT csv, HEADER true);

-- psql, file on your laptop:
\\copy products (id, name, category_id, price, stock) FROM 'products.csv' WITH (FORMAT csv, HEADER true)
\`\`\``,
    },
  ],

  syntax: {
    body: "The full shape of an INSERT in PostgreSQL:",
    code: {
      language: "sql",
      code: `INSERT INTO table_name [AS alias] (col1, col2, ...)
{ VALUES (v1, v2, ...) [, (...)]
| query
| DEFAULT VALUES }
[ ON CONFLICT [ (conflict_column, ...) | ON CONSTRAINT constraint_name ]
    { DO NOTHING
    | DO UPDATE SET col = EXCLUDED.col [, ...] [ WHERE condition ] } ]
[ RETURNING expr [AS name] [, ...] ];`,
    },
  },

  examples: [
    {
      id: "single-insert-returning",
      title: "Insert one row and get it back",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `INSERT INTO categories (id, name, parent_id)
VALUES (7, 'Gaming', 1)
RETURNING id, name, parent_id;`,
      explanation: "The new category is a child of Electronics (`parent_id = 1`). `RETURNING` sends the stored row back, so the application does not need a follow-up SELECT. The foreign key on `parent_id` is checked: try `parent_id = 99` to see the insert rejected.",
    },
    {
      id: "defaults-applied",
      title: "Defaults fill omitted columns",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `-- stock defaults to 0 and active defaults to true
INSERT INTO products (id, name, category_id, price)
VALUES (16, 'USB-C Hub', 2, 59.00)
RETURNING id, name, stock, active;`,
      explanation: "Only four columns are provided. `stock` and `active` receive their `DEFAULT` values from the table definition (0 and true). RETURNING proves what was actually stored, which is how you discover defaults and trigger-computed values from application code.",
    },
    {
      id: "insert-select-summary",
      title: "Build a summary table with INSERT … SELECT",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE customer_order_counts (
  customer_id integer PRIMARY KEY,
  order_count integer NOT NULL
);

INSERT INTO customer_order_counts (customer_id, order_count)
SELECT customer_id, count(*)
FROM orders
GROUP BY customer_id;

SELECT * FROM customer_order_counts ORDER BY order_count DESC, customer_id;`,
      explanation: "The SELECT's two output columns map by position onto `(customer_id, order_count)`. The work happens entirely inside the server. Grouping is covered in the Aggregation module; here notice only that any query can feed an INSERT.",
    },
    {
      id: "upsert-stock",
      title: "Upsert: insert new products, add stock to existing ones",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `INSERT INTO products AS p (id, name, category_id, price, stock)
VALUES (4,  'Wireless Mouse', 2, 39.50, 20),   -- exists: add 20 to stock
       (16, 'USB-C Hub',      2, 59.00, 40)    -- new: inserted
ON CONFLICT (id) DO UPDATE
  SET stock = p.stock + EXCLUDED.stock
RETURNING id, name, stock;`,
      explanation: "Product 4 already exists, so instead of failing the row updates the existing stock: `p.stock` is the existing value (150) and `EXCLUDED.stock` is the proposed value (20), giving 170. Product 16 is new and is inserted with stock 40. Both rows appear in RETURNING. A delivery-import job can run this repeatedly without check-then-insert races.",
    },
    {
      id: "upsert-conditional",
      title: "Real-world: idempotent event ingestion with a conditional upsert",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE product_prices (
  product_id integer PRIMARY KEY,
  price      numeric(10,2) NOT NULL,
  updated_at timestamptz   NOT NULL
);
INSERT INTO product_prices VALUES (1, 1899.00, '2024-10-01 10:00+00');

-- A price feed sends events out of order. Only apply newer ones.
INSERT INTO product_prices AS pp (product_id, price, updated_at)
VALUES (1, 1799.00, '2024-09-30 09:00+00')   -- older event: ignored
ON CONFLICT (product_id) DO UPDATE
  SET price = EXCLUDED.price, updated_at = EXCLUDED.updated_at
  WHERE EXCLUDED.updated_at > pp.updated_at;

SELECT product_id, price FROM product_prices;`,
      explanation: "The `WHERE` on `DO UPDATE` compares the incoming event's timestamp with the stored one. The late-arriving older event is discarded, so replays and out-of-order delivery cannot roll the price back. This pattern (\"last writer by timestamp wins\") is common in sync jobs and CDC consumers.",
    },
  ],

  internals: `### Where a new row goes

A heap table has no order. The inserting backend asks the **free space map (FSM)** for a page with room, writes the tuple there with its header (\`xmin\` = the inserting transaction id, \`xmax\` = 0) and logs the change to the WAL. Then it inserts an entry into **every index** on the table. More indexes means slower inserts: each one is an extra B-tree insertion and WAL record.

### How ON CONFLICT is safe under concurrency

\`ON CONFLICT\` uses *speculative insertion*: the backend first checks the unique index for a conflicting key; if none is found it inserts the heap tuple marked as speculative, then inserts into the unique index. If another session inserted the same key in the meantime, the speculative tuple is "killed" and the statement retries with the conflict path (\`DO NOTHING\` or \`DO UPDATE\`, which locks the existing row first). This is why the conflict target **must** be backed by a unique index or constraint.

### Sequences and gaps

Identity and \`serial\` columns draw values from a **sequence**. \`nextval()\` is never rolled back, so failed inserts, rolled-back transactions and \`ON CONFLICT\` rows that do not insert all consume numbers and leave gaps. Ids are unique, not gapless.

### COPY

\`COPY\` bypasses the per-statement parse/plan cycle and batches heap writes (it can use bulk-insert buffer strategies), which is why it is typically several times faster than even multi-row INSERT.`,

  mistakes: [
    {
      title: "Inserting without a column list",
      explanation: "Positional inserts depend on the current column order. Adding a column later makes them fail, or worse, put values in the wrong columns if the types happen to match.",
      wrong: { language: "sql", code: `INSERT INTO categories VALUES (7, 'Gaming', 1);` },
      right: { language: "sql", code: `INSERT INTO categories (id, name, parent_id) VALUES (7, 'Gaming', 1);` },
    },
    {
      title: "Check-then-insert instead of an upsert",
      explanation: "Selecting to see whether a row exists and inserting if not is a race: two concurrent requests both see \"no row\" and both insert, causing a unique violation (or a duplicate if no constraint exists). Let the database decide atomically.",
      wrong: { language: "javascript", code: `const { rows } = await db.query("SELECT 1 FROM subscribers WHERE email = $1", [email]);\nif (rows.length === 0) {\n  await db.query("INSERT INTO subscribers (email) VALUES ($1)", [email]); // race!\n}` },
      right: { language: "sql", code: `INSERT INTO subscribers (email) VALUES ($1)\nON CONFLICT (email) DO NOTHING;` },
    },
    {
      title: "Fetching the new id with max(id)",
      explanation: "`SELECT max(id)` after an insert can return another session's row. Use RETURNING.",
      wrong: { language: "sql", code: `INSERT INTO orders (id, customer_id, status, ordered_at) VALUES (21, 4, 'pending', current_date);\nSELECT max(id) FROM orders;` },
      right: { language: "sql", code: `INSERT INTO orders (id, customer_id, status, ordered_at)\nVALUES (21, 4, 'pending', current_date)\nRETURNING id;` },
    },
    {
      title: "ON CONFLICT on columns without a unique index",
      explanation: "The conflict target must match a unique index or constraint. Otherwise PostgreSQL raises `there is no unique or exclusion constraint matching the ON CONFLICT specification`.",
      wrong: { language: "sql", code: `INSERT INTO customers (id, name, email, city, country, signup_date)\nVALUES (30, 'X', 'x@example.com', 'Rome', 'Italy', '2024-10-01')\nON CONFLICT (city) DO NOTHING;  -- city is not unique` },
      right: { language: "sql", code: `... ON CONFLICT (email) DO NOTHING;  -- email has a UNIQUE constraint` },
    },
  ],

  bestPractices: [
    "Always list target columns explicitly in INSERT statements.",
    "Use `RETURNING` to obtain generated ids, defaults and trigger-computed values in the same round trip.",
    "Make writes that may be retried idempotent with `ON CONFLICT DO NOTHING` or a conditional `DO UPDATE`.",
    "Batch inserts: multi-row VALUES for hundreds of rows, `COPY` for thousands to millions.",
    "Back every natural key you upsert on (email, external_id, sku) with a UNIQUE constraint.",
    "Remember that each index slows inserts; do not add indexes you do not query.",
  ],

  interview: [
    {
      question: "How do you implement an upsert in PostgreSQL, and why is it better than SELECT then INSERT?",
      answer: "`INSERT … ON CONFLICT (key) DO UPDATE SET col = EXCLUDED.col`. It is atomic: PostgreSQL uses speculative insertion against the unique index, so concurrent sessions cannot both insert the same key, and the conflicting row is locked before it is updated. SELECT-then-INSERT has a race window between the check and the insert.",
      level: "intermediate",
    },
    {
      question: "What is the EXCLUDED pseudo-table?",
      answer: "Inside `ON CONFLICT DO UPDATE`, `EXCLUDED` holds the row that was proposed for insertion (after BEFORE INSERT triggers). The target table name or alias refers to the existing row. `SET stock = p.stock + EXCLUDED.stock` combines both.",
      level: "intermediate",
    },
    {
      question: "Why can identity columns have gaps?",
      answer: "Sequence increments are not transactional: once `nextval()` hands out a number it is never returned, even if the transaction rolls back or an ON CONFLICT path skips the insert. Sequences also cache values per session. Ids are guaranteed unique and increasing per sequence, not contiguous. If you need gapless numbering (invoice numbers), use a separate counter row updated in the same transaction.",
      level: "advanced",
    },
    {
      question: "What is the fastest way to load 10 million rows into PostgreSQL?",
      answer: "`COPY` (or `\\copy` / `COPY FROM STDIN` from a driver), ideally into a table without secondary indexes, then create indexes and constraints afterwards, and run `ANALYZE`. For very large loads, increase `maintenance_work_mem` for index builds and consider loading into an unlogged staging table first.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "insert-with-default",
      title: "Register a new customer",
      difficulty: "easy",
      language: "sql",
      prompt: `Insert a customer with id \`13\`, name \`Mina Okafor\`, email \`mina@example.com\`, city \`Lagos\`, country \`Nigeria\` and signup date \`2024-10-01\`. Do **not** provide a tier: let the column default apply. Return the new row's \`id\`, \`name\` and \`tier\` with \`RETURNING\`.`,
      requirements: ["Use an explicit column list without `tier`", "Use RETURNING id, name, tier", "The INSERT must be the last statement"],
      starter: `INSERT INTO customers (id, name, email, city, country, signup_date)
VALUES ( /* values here */ );
`,
      hints: [
        "String and date literals use single quotes: `'2024-10-01'`.",
        "Leave `tier` out of the column list; its default is `'standard'`.",
        "Append `RETURNING id, name, tier` before the semicolon.",
      ],
      tests: [
        { description: "returns the inserted customer", expected: [{ id: 13, name: "Mina Okafor", tier: "standard" }] },
        { description: "tier comes from the column default", expected: [{ id: 13, name: "Mina Okafor", tier: "standard" }], hidden: true },
      ],
      solution: `INSERT INTO customers (id, name, email, city, country, signup_date)
VALUES (13, 'Mina Okafor', 'mina@example.com', 'Lagos', 'Nigeria', '2024-10-01')
RETURNING id, name, tier;`,
      explanation: "Columns missing from the column list get their DEFAULT, here `'standard'` from the `customers` definition. RETURNING reports the stored row, proving the default was applied without a second query.",
    },
    {
      kind: "code",
      id: "archive-insert-select",
      title: "Archive unavailable products",
      difficulty: "medium",
      language: "sql",
      prompt: "Create a table `product_archive (id integer PRIMARY KEY, name text NOT NULL, price numeric(10,2) NOT NULL)`. Using a single `INSERT … SELECT`, copy every product that is **inactive or out of stock** (`stock = 0`) into it. Finish with `SELECT id, name, price FROM product_archive ORDER BY id`.",
      requirements: ["Create the table", "Use INSERT … SELECT (no VALUES)", "Filter with `active = false OR stock = 0`", "End with the SELECT ordered by id"],
      starter: `CREATE TABLE product_archive (
  id    integer PRIMARY KEY,
  name  text NOT NULL,
  price numeric(10,2) NOT NULL
);

-- INSERT INTO product_archive ... SELECT ...

SELECT id, name, price FROM product_archive ORDER BY id;
`,
      hints: [
        "The source query is `SELECT id, name, price FROM products WHERE ...`.",
        "Use `NOT active OR stock = 0` (or `active = false OR stock = 0`).",
        "Column positions in the SELECT must match the INSERT column list.",
      ],
      tests: [
        {
          description: "archives the two unavailable products",
          expected: [
            { id: 7, name: "Studio Monitor", price: 499 },
            { id: 15, name: "Retro Radio", price: 59 },
          ],
        },
        {
          description: "ordered by id",
          orderMatters: true,
          expected: [
            { id: 7, name: "Studio Monitor", price: 499 },
            { id: 15, name: "Retro Radio", price: 59 },
          ],
        },
      ],
      solution: `CREATE TABLE product_archive (
  id    integer PRIMARY KEY,
  name  text NOT NULL,
  price numeric(10,2) NOT NULL
);

INSERT INTO product_archive (id, name, price)
SELECT id, name, price
FROM products
WHERE active = false OR stock = 0;

SELECT id, name, price FROM product_archive ORDER BY id;`,
      explanation: "INSERT … SELECT copies rows set-wise inside the server. Studio Monitor is active but has stock 0; Retro Radio has stock but is inactive. A single statement means the copy is atomic: either both rows are archived or neither.",
    },
    {
      kind: "code",
      id: "upsert-delivery",
      title: "Apply a stock delivery with an upsert",
      difficulty: "hard",
      language: "sql",
      prompt: `A delivery arrives: 20 more **Wireless Mouse** (id 4, category 2, price 39.50) and 40 of a new product **USB-C Hub** (id 16, category 2, price 59.00). Write **one** INSERT that adds the new product and, for an existing product, **adds** the delivered quantity to the current stock. Return \`id\`, \`name\` and \`stock\`.`,
      requirements: ["One INSERT statement with two VALUES rows", "ON CONFLICT (id) DO UPDATE", "New stock = existing stock + delivered stock", "RETURNING id, name, stock"],
      starter: `INSERT INTO products (id, name, category_id, price, stock)
VALUES (4, 'Wireless Mouse', 2, 39.50, 20),
       (16, 'USB-C Hub', 2, 59.00, 40)
RETURNING id, name, stock;  -- fails: product 4 already exists
`,
      hints: [
        "Add `ON CONFLICT (id) DO UPDATE SET stock = ...` between VALUES and RETURNING.",
        "`EXCLUDED.stock` is the delivered quantity (20); `products.stock` is the current one.",
        "Give the table an alias (`INSERT INTO products AS p`) to write `p.stock + EXCLUDED.stock`.",
      ],
      tests: [
        { description: "mouse stock increased to 170 and hub inserted with 40", expected: [{ id: 4, name: "Wireless Mouse", stock: 170 }, { id: 16, name: "USB-C Hub", stock: 40 }] },
        { description: "existing stock is added to, not replaced", expected: [{ id: 4, name: "Wireless Mouse", stock: 170 }, { id: 16, name: "USB-C Hub", stock: 40 }], hidden: true },
      ],
      solution: `INSERT INTO products AS p (id, name, category_id, price, stock)
VALUES (4, 'Wireless Mouse', 2, 39.50, 20),
       (16, 'USB-C Hub', 2, 59.00, 40)
ON CONFLICT (id) DO UPDATE
  SET stock = p.stock + EXCLUDED.stock
RETURNING id, name, stock;`,
      explanation: "Row 4 conflicts on the primary key, so the DO UPDATE branch runs with `p.stock = 150` and `EXCLUDED.stock = 20`. Row 16 has no conflict and is inserted normally. Writing `SET stock = EXCLUDED.stock` would have *replaced* the stock with 20, a classic upsert bug.",
    },
  ],

  quiz: [
    {
      id: "q-excluded",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In `ON CONFLICT (id) DO UPDATE SET stock = EXCLUDED.stock`, what does `EXCLUDED.stock` refer to?",
      options: ["The stock of the existing row", "The stock value from the row you tried to insert", "The stock before the transaction started", "Rows deleted by the statement"],
      answer: 1,
      optionNotes: ["The existing row is referenced by the table name or alias.", null, "Nothing in the syntax refers to a pre-transaction snapshot.", "EXCLUDED has nothing to do with deletes."],
      explanation: "EXCLUDED is the proposed row that was excluded from insertion because of the conflict.",
    },
    {
      id: "q-atomic-multi",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A multi-row INSERT of 3 rows fails a CHECK constraint on the third row. How many rows are in the table afterwards (from this statement)?",
      options: ["0", "2", "3", "It depends on autocommit"],
      answer: 0,
      explanation: "A statement is atomic. Any error aborts the whole statement, so none of its rows remain.",
    },
    {
      id: "q-returning",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`RETURNING` shows values after defaults and BEFORE triggers have been applied.",
      answer: true,
      explanation: "RETURNING is evaluated on the row as actually stored, so defaults, identity values and trigger modifications are visible.",
    },
    {
      id: "q-do-nothing-returning",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "Two rows are inserted with `ON CONFLICT (email) DO NOTHING RETURNING id`. The first conflicts, the second does not. How many rows does RETURNING produce?",
      options: ["0", "1", "2", "An error is raised"],
      answer: 1,
      explanation: "Rows skipped by DO NOTHING are not returned. Only the row that was actually inserted appears.",
    },
    {
      id: "q-bulk",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You must import a 5 GB CSV file of events nightly. What is the best approach?",
      options: ["One INSERT per line from a script", "COPY (or \\copy) into the table", "INSERT … SELECT from the CSV", "ON CONFLICT DO NOTHING for each line"],
      answer: 1,
      explanation: "COPY streams rows without per-statement overhead and is the standard bulk-load path.",
    },
  ],

  recap: [
    "Always name the target columns; omitted columns get their DEFAULT.",
    "Multi-row VALUES and INSERT … SELECT insert many rows in one atomic statement.",
    "RETURNING gives back stored rows, including generated ids and defaults.",
    "ON CONFLICT (target) DO NOTHING / DO UPDATE implements atomic upserts; EXCLUDED is the proposed row.",
    "COPY is the fastest bulk-load path; sequences can leave gaps.",
  ],

  flashcards: [
    { id: "fc-upsert", kind: "syntax", front: "Upsert syntax", back: "`INSERT … ON CONFLICT (key) DO UPDATE SET col = EXCLUDED.col`" },
    { id: "fc-excluded", kind: "definition", front: "EXCLUDED", back: "Pseudo-table holding the row proposed for insertion in an ON CONFLICT DO UPDATE." },
    { id: "fc-returning", kind: "concept", front: "Why use RETURNING?", back: "Get stored values (ids, defaults) in the same round trip, without racy follow-up queries." },
    { id: "fc-target", kind: "mistake", front: "ON CONFLICT target requirement", back: "It must match a unique index or constraint (or exclusion constraint for DO NOTHING)." },
  ],

  references: [
    { label: "PostgreSQL docs: INSERT", url: "https://www.postgresql.org/docs/current/sql-insert.html" },
    { label: "PostgreSQL docs: Returning Data from Modified Rows", url: "https://www.postgresql.org/docs/current/dml-returning.html" },
    { label: "PostgreSQL docs: COPY", url: "https://www.postgresql.org/docs/current/sql-copy.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: UPDATE, DELETE, TRUNCATE and MERGE                                */
/* -------------------------------------------------------------------------- */

const updateDeleteMerge: Lesson = {
  slug: "update-delete-merge",
  title: "UPDATE, DELETE, TRUNCATE and MERGE",
  level: "beginner",
  minutes: 40,
  summary: "Change and remove rows safely: UPDATE with expressions and joins, DELETE with USING, TRUNCATE for whole tables, and MERGE for synchronising a table with a source.",
  objectives: [
    "Write UPDATE statements with computed values and correct WHERE clauses",
    "Update and delete based on other tables with UPDATE … FROM and DELETE … USING",
    "Choose between DELETE and TRUNCATE",
    "Synchronise a table from a source with MERGE and inspect actions with RETURNING",
    "Apply safe-update habits: preview, transactions, RETURNING",
  ],
  keyConcepts: ["UPDATE … SET", "UPDATE … FROM", "DELETE … USING", "RETURNING", "TRUNCATE", "ON DELETE CASCADE", "MERGE", "merge_action()", "Dead tuples"],

  what: `\`UPDATE\` changes column values in existing rows; \`DELETE\` removes rows. Both take a \`WHERE\` clause that decides which rows are affected; **without it, every row in the table is affected**. PostgreSQL lets both statements consult other tables (\`UPDATE … FROM\`, \`DELETE … USING\`) and return the affected rows with \`RETURNING\`.

\`TRUNCATE\` empties whole tables instantly. \`MERGE\` (standard SQL, available since PostgreSQL 15) compares a source with a target table and, per row, decides whether to UPDATE, DELETE, INSERT or do nothing. PostgreSQL 17 added \`RETURNING\` to MERGE.`,

  why: `Data changes constantly: orders move from \`paid\` to \`shipped\`, prices change, stock decreases, users ask to be deleted. These statements are also where the most expensive production incidents happen: a missing \`WHERE\` that sets every customer's email to the same value, or a delete that cascades much further than expected.

Knowing the set-based forms lets you replace slow application loops ("for each order, update the product") with one statement that is atomic and orders of magnitude faster, and knowing the safety habits lets you run them with confidence.`,

  how: `An UPDATE or DELETE first runs like a SELECT: it finds the target rows using the \`WHERE\` clause (and joins from \`FROM\`/\`USING\`), possibly via an index. Then, for each target row:

- **DELETE** marks the existing row version as deleted by setting its \`xmax\` to the current transaction id. The row stays on disk until VACUUM removes it.
- **UPDATE** does the same to the old version **and inserts a complete new row version** with the new values (PostgreSQL never updates a row in place). Indexes get new entries unless the update qualifies as a HOT update (no indexed column changed and the new version fits on the same page).

Each affected row is **locked** until the transaction ends, so a concurrent UPDATE of the same row waits. Foreign-key actions (\`ON DELETE CASCADE\`, \`RESTRICT\`) and triggers run as part of the statement. As with INSERT, the whole statement is atomic.`,

  subtopics: [
    {
      title: "UPDATE with expressions",
      body: `\`SET\` can assign several columns at once, and the right-hand side can refer to the row's **current** values: \`SET stock = stock - 1\`. All expressions see the old values, so \`SET a = b, b = a\` swaps two columns. You can set a column back to its default with \`SET col = DEFAULT\`. Combine with \`RETURNING\` to see exactly what changed.`,
      code: {
        language: "sql",
        runnable: true,
        code: `UPDATE products
SET price = price * 0.90,       -- 10% off
    stock = stock + 5
WHERE category_id = 5           -- Kitchen
RETURNING id, name, price, stock;`,
      },
    },
    {
      title: "UPDATE … FROM and DELETE … USING",
      body: `When the rows to change, or the new values, depend on another table, list it in \`FROM\` (for UPDATE) or \`USING\` (for DELETE) and join it in the \`WHERE\` clause. This is a PostgreSQL extension; the standard alternative is a subquery (\`WHERE customer_id IN (SELECT …)\`), which also works.

> [!WARNING]
> In \`UPDATE … FROM\`, if a target row matches **several** source rows, only one of them (unpredictably chosen) is used. Aggregate the source first (for example in a subquery with \`GROUP BY\`) so each target row matches at most one source row.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Promote customers who have a delivered order of 1,000+ to gold
UPDATE customers AS c
SET tier = 'gold'
FROM orders AS o, order_items AS oi
WHERE o.customer_id = c.id
  AND oi.order_id = o.id
  AND o.status = 'delivered'
  AND oi.unit_price * oi.quantity >= 1000
  AND c.tier = 'standard'
RETURNING c.id, c.name, c.tier;`,
      },
    },
    {
      title: "DELETE, cascades and TRUNCATE",
      body: `\`DELETE FROM t WHERE …\` removes matching rows one by one, fires row triggers, checks foreign keys and can return the deleted rows. In the shop schema \`order_items.order_id\` is declared \`ON DELETE CASCADE\`, so deleting an order also deletes its items, while deleting a customer who has orders is **rejected** (the default \`NO ACTION\`).

\`TRUNCATE t\` removes **all** rows by swapping in a new empty file: it is near-instant regardless of size, reclaims disk space immediately, and can reset identity sequences (\`RESTART IDENTITY\`). But it takes an \`ACCESS EXCLUSIVE\` lock, does not fire row-level DELETE triggers, cannot have a WHERE clause, and fails if other tables reference it unless you add \`CASCADE\`. It is transactional in PostgreSQL (it can be rolled back).

| | DELETE | TRUNCATE |
|---|---|---|
| WHERE clause | Yes | No (whole table) |
| Speed on big tables | Proportional to rows | Constant |
| Space reclaimed | After VACUUM | Immediately |
| Row triggers / RETURNING | Yes | No |
| Lock | Row locks | ACCESS EXCLUSIVE on table |`,
    },
    {
      title: "MERGE",
      body: `\`MERGE\` joins a **source** (table, subquery or VALUES) to a **target** and runs a list of \`WHEN\` clauses for each source row:

- \`WHEN MATCHED [AND cond] THEN UPDATE SET … | DELETE | DO NOTHING\`
- \`WHEN NOT MATCHED [BY TARGET] [AND cond] THEN INSERT … | DO NOTHING\`
- \`WHEN NOT MATCHED BY SOURCE THEN …\` (PostgreSQL 17+): target rows with no source row, e.g. to delete products missing from a full feed.

The first \`WHEN\` clause whose condition matches wins. PostgreSQL 17 added \`RETURNING\` with the \`merge_action()\` function, which reports \`'INSERT'\`, \`'UPDATE'\` or \`'DELETE'\` per row.

MERGE vs \`INSERT … ON CONFLICT\`: ON CONFLICT is designed for concurrency (it handles a racing insert of the same key); MERGE is more flexible (deletes, multiple conditional branches) but under concurrent inserts of the same key it can still raise a unique violation. Use ON CONFLICT for upserts by key in OLTP code, MERGE for batch synchronisation.`,
    },
    {
      title: "Safe-update habits",
      body: `1. **Preview first.** Write the statement as a \`SELECT\` with the same \`FROM\`/\`WHERE\` and check the rows and the count.
2. **Use a transaction.** \`BEGIN; UPDATE …; \` check the reported row count or \`RETURNING\` output, then \`COMMIT\` or \`ROLLBACK\`.
3. **Return what changed.** \`RETURNING\` lets you log or verify the exact rows.
4. **Batch huge changes.** Updating 50 million rows in one statement holds locks for a long time, bloats the table and generates a lot of WAL (which replicas must replay). Update in batches of a few thousand rows by key range.
5. **Guard rails.** psql can be configured to stop on errors (\`\\set ON_ERROR_STOP on\`), and many teams require a reviewed migration for any production data fix.`,
      code: {
        language: "sql",
        runnable: true,
        code: `BEGIN;
UPDATE orders SET status = 'shipped'
WHERE status = 'paid'
RETURNING id, status;        -- inspect: 3 rows, as expected?
ROLLBACK;                     -- or COMMIT once verified

SELECT status, count(*) AS orders FROM orders GROUP BY status ORDER BY status;`,
      },
    },
  ],

  syntax: {
    body: "The general forms. `FROM`/`USING` join extra tables; the `WHERE` clause both joins and filters.",
    code: {
      language: "sql",
      code: `UPDATE table [AS t]
SET col1 = expr [, col2 = DEFAULT, ...]
[FROM other_table [, ...]]
[WHERE condition]
[RETURNING expr, ...];

DELETE FROM table [AS t]
[USING other_table [, ...]]
[WHERE condition]
[RETURNING expr, ...];

TRUNCATE [TABLE] t1 [, t2] [RESTART IDENTITY] [CASCADE];

MERGE INTO target [AS t]
USING source [AS s] ON join_condition
WHEN MATCHED [AND cond] THEN { UPDATE SET ... | DELETE | DO NOTHING }
WHEN NOT MATCHED [AND cond] THEN { INSERT (cols) VALUES (...) | DO NOTHING }
[RETURNING merge_action(), ...];   -- PostgreSQL 17+`,
    },
  },

  examples: [
    {
      id: "update-one",
      title: "Update one row by primary key",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `UPDATE orders
SET status = 'delivered'
WHERE id = 5
RETURNING id, status, ordered_at::text AS ordered_at;`,
      explanation: "Filtering on the primary key guarantees at most one row changes. The client receives `UPDATE 1` plus the RETURNING row. If the WHERE matched nothing you would get `UPDATE 0`, a useful signal that an id was wrong.",
    },
    {
      id: "delete-cascade",
      title: "DELETE and ON DELETE CASCADE",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- Order 7 (cancelled) has one item. The FK on order_items cascades.
DELETE FROM orders WHERE id = 7 RETURNING id, status;

SELECT count(*) AS items_left_for_order_7
FROM order_items
WHERE order_id = 7;`,
      explanation: "Deleting the order also deletes its `order_items` row because that foreign key was declared `ON DELETE CASCADE`. Try `DELETE FROM customers WHERE id = 1;` instead: it fails, because `orders.customer_id` uses the default `NO ACTION` and Ava still has orders.",
    },
    {
      id: "delete-using",
      title: "DELETE … USING another table",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- GDPR request: remove all reviews written by customers in France
DELETE FROM reviews AS r
USING customers AS c
WHERE c.id = r.customer_id
  AND c.country = 'France'
RETURNING r.id, r.product_id, r.rating;`,
      explanation: "`USING` brings `customers` into scope so the WHERE clause can join on it. Three reviews by Chloe are removed and returned, which you could write to an audit log. The equivalent standard form is `WHERE customer_id IN (SELECT id FROM customers WHERE country = 'France')`.",
    },
    {
      id: "update-from-aggregate",
      title: "Decrease stock from paid orders",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `UPDATE products AS p
SET stock = p.stock - s.sold
FROM (
  SELECT oi.product_id, sum(oi.quantity) AS sold
  FROM order_items AS oi
  JOIN orders AS o ON o.id = oi.order_id
  WHERE o.status = 'paid'
  GROUP BY oi.product_id
) AS s
WHERE p.id = s.product_id
RETURNING p.id, p.name, p.stock;`,
      explanation: "The subquery aggregates the quantities per product first, so each product matches **exactly one** source row. Without the GROUP BY, a product appearing in two paid orders would match two rows and only one quantity would be subtracted. The CHECK constraint `stock >= 0` would abort the whole statement if any stock went negative.",
    },
    {
      id: "merge-sync",
      title: "Real-world: synchronise a price feed with MERGE",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE supplier_feed (id integer, name text, category_id integer, price numeric(10,2), discontinued boolean);
INSERT INTO supplier_feed VALUES
  (3,  'Mechanical Keyboard', 2, 119.00, false),  -- price change
  (15, 'Retro Radio',         3,  59.00, true),   -- discontinued
  (16, 'Pour-Over Kettle',    5,  55.00, false);  -- new product

MERGE INTO products AS p
USING supplier_feed AS f ON p.id = f.id
WHEN MATCHED AND f.discontinued THEN
  UPDATE SET active = false, stock = 0
WHEN MATCHED THEN
  UPDATE SET price = f.price
WHEN NOT MATCHED AND NOT f.discontinued THEN
  INSERT (id, name, category_id, price) VALUES (f.id, f.name, f.category_id, f.price)
RETURNING merge_action() AS action, p.id, p.name, p.price, p.active;`,
      explanation: "Each feed row is matched to `products` by id. The first matching WHEN clause wins, so the `discontinued` branch must come before the general MATCHED branch. `merge_action()` (PostgreSQL 17+) tells you per row which action ran, ideal for sync logs. In older versions you would run the statement without RETURNING and audit with triggers.",
    },
  ],

  visualization: {
    id: "db-transactions",
    caption: "Wrap an UPDATE in a transaction and step through it: the change is visible to your session immediately but only becomes visible to others at COMMIT, and ROLLBACK discards it entirely. This is the safety net behind the preview-then-commit habit.",
  },

  internals: `### UPDATE = DELETE + INSERT (of a row version)

Because of MVCC, an UPDATE writes a **new tuple** and sets \`xmax\` on the old one. Readers that started earlier keep seeing the old version; new readers see the new one. Consequences:

- An UPDATE of every row in a 10 GB table temporarily needs up to ~20 GB: old versions remain until **VACUUM** marks their space reusable. This is *table bloat*.
- **HOT (heap-only tuple) updates**: if no indexed column changes and the new version fits on the same page, PostgreSQL chains the new version from the old one and skips index insertions. Leaving free space in pages (\`fillfactor\` < 100) on update-heavy tables makes HOT updates more likely.
- Updating a row to the same values still writes a new version. Add \`WHERE col IS DISTINCT FROM new_value\` to skip no-op updates.

### DELETE and TRUNCATE

DELETE only stamps \`xmax\`; dead tuples are reclaimed later by (auto)vacuum and the file usually does not shrink. TRUNCATE creates a new, empty relation file (a new *relfilenode*) and schedules the old file for removal at commit, which is why it is instant and why it needs an exclusive lock: no other transaction may be reading the old file.

### Row locks

Every updated or deleted row is locked (\`FOR UPDATE\`-strength) until commit. A second transaction updating the same row waits; under READ COMMITTED it then re-checks the WHERE condition against the newly committed version (*EvalPlanQual*). Locks and isolation are covered in the Transactions and Concurrency module.`,

  mistakes: [
    {
      title: "Forgetting the WHERE clause",
      explanation: "An UPDATE or DELETE without WHERE affects every row. It usually happens when a statement is run partially selected in a GUI, or a WHERE line is commented out.",
      wrong: { language: "sql", code: `UPDATE customers SET email = 'new@example.com';  -- every customer!` },
      right: { language: "sql", code: `BEGIN;\nUPDATE customers SET email = 'new@example.com' WHERE id = 4 RETURNING id, email;\n-- check: exactly 1 row?\nCOMMIT;` },
    },
    {
      title: "UPDATE … FROM with a one-to-many source",
      explanation: "If a target row joins to several source rows, PostgreSQL uses an arbitrary one and silently ignores the others. Aggregate the source so it has one row per target key.",
      wrong: { language: "sql", code: `-- Product 4 appears in several orders: only one quantity is subtracted\nUPDATE products p SET stock = p.stock - oi.quantity\nFROM order_items oi WHERE oi.product_id = p.id;` },
      right: { language: "sql", code: `UPDATE products p SET stock = p.stock - s.sold\nFROM (SELECT product_id, sum(quantity) AS sold\n      FROM order_items GROUP BY product_id) s\nWHERE s.product_id = p.id;` },
    },
    {
      title: "Using DELETE to empty a huge table",
      explanation: "`DELETE FROM events` on 100 million rows writes 100 million dead tuples and lots of WAL, then needs VACUUM. If you really want the table empty, TRUNCATE is instant and frees space immediately.",
      wrong: { language: "sql", code: `DELETE FROM staging_events;  -- slow, leaves bloat` },
      right: { language: "sql", code: `TRUNCATE staging_events;     -- instant, space reclaimed` },
    },
    {
      title: "Unbatched mass updates in production",
      explanation: "One statement updating millions of rows holds row locks for minutes, blocks other writers and creates replication lag. Process in key ranges and commit between batches.",
      right: { language: "sql", code: `UPDATE orders SET archived = true\nWHERE id BETWEEN 1 AND 10000 AND ordered_at < '2023-01-01';\n-- commit, then the next id range` },
    },
  ],

  bestPractices: [
    "Write the SELECT version of an UPDATE/DELETE first and check the row count before running it.",
    "Run manual data fixes inside `BEGIN … COMMIT` and verify with `RETURNING` before committing.",
    "Aggregate the source of `UPDATE … FROM` so each target row matches at most one source row.",
    "Choose foreign-key actions deliberately: CASCADE for owned children (order items), RESTRICT/NO ACTION for independent entities (customers).",
    "Use TRUNCATE for emptying staging tables; DELETE when you need a WHERE, triggers or RETURNING.",
    "Batch large updates and deletes by key range to limit lock time, bloat and replication lag.",
    "Use `INSERT … ON CONFLICT` for concurrent upserts and MERGE for batch synchronisation.",
  ],

  interview: [
    {
      question: "How does PostgreSQL implement UPDATE internally, and what are the consequences?",
      answer: "It writes a new row version and marks the old one with `xmax` (MVCC). Old versions stay until VACUUM, so heavy updates cause bloat and need autovacuum tuning; indexes need new entries unless the update is HOT (no indexed column changed and room on the same page). Lowering `fillfactor` on update-heavy tables helps HOT updates.",
      level: "advanced",
    },
    {
      question: "What are the differences between DELETE and TRUNCATE?",
      answer: "DELETE removes selected rows (WHERE), fires row triggers, supports RETURNING, takes row locks and leaves dead tuples for VACUUM. TRUNCATE removes all rows by replacing the table file: constant time, immediate space reclaim, optional RESTART IDENTITY, but an ACCESS EXCLUSIVE lock, no row triggers and it requires CASCADE if other tables reference it. Both are transactional in PostgreSQL.",
      level: "intermediate",
    },
    {
      question: "When would you use MERGE instead of INSERT … ON CONFLICT?",
      answer: "MERGE when synchronising a table with a batch source that needs several actions: update some, delete others, insert new rows, with conditions per branch (and, in 17+, `WHEN NOT MATCHED BY SOURCE` and RETURNING). ON CONFLICT is better for concurrent single-key upserts in OLTP code because it is designed to resolve racing inserts of the same key without errors.",
      level: "intermediate",
    },
    {
      question: "A teammate ran an UPDATE without WHERE in production. What could have prevented it, and how do you recover?",
      answer: "Prevention: reviewed migration scripts, running fixes inside a transaction and checking the row count before COMMIT, least-privilege roles, and tooling that warns on unqualified UPDATE/DELETE. Recovery: if not committed, ROLLBACK. If committed, restore the affected column values from a backup using point-in-time recovery to a separate instance just before the statement, then copy the values back with UPDATE … FROM.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "raise-book-prices",
      title: "Raise book prices",
      difficulty: "easy",
      language: "sql",
      prompt: "Increase the price of every product in the **Books** category (`category_id = 6`) by 10%. Return `id`, `name` and the new `price` with RETURNING. (The `price` column is `numeric(10,2)`, so values are rounded to cents when stored.)",
      requirements: ["One UPDATE statement", "Only category 6 is changed", "RETURNING id, name, price"],
      starter: `UPDATE products
SET price = price * 1.10
RETURNING id, name, price;   -- something important is missing
`,
      hints: [
        "Without a WHERE clause every product is updated.",
        "Add `WHERE category_id = 6` before RETURNING.",
      ],
      tests: [
        {
          description: "returns the three updated books",
          expected: [
            { id: 12, name: "Clean Code", price: 41.79 },
            { id: 13, name: "Designing Data-Intensive Applications", price: 54.99 },
            { id: 14, name: "The Pragmatic Programmer", price: 46.2 },
          ],
        },
        {
          description: "no other products are updated",
          hidden: true,
          expected: [
            { id: 12, name: "Clean Code", price: 41.79 },
            { id: 13, name: "Designing Data-Intensive Applications", price: 54.99 },
            { id: 14, name: "The Pragmatic Programmer", price: 46.2 },
          ],
        },
      ],
      solution: `UPDATE products
SET price = price * 1.10
WHERE category_id = 6
RETURNING id, name, price;`,
      explanation: "`price * 1.10` is computed from the current value of each row. Storing 41.789 into `numeric(10,2)` rounds it to 41.79. RETURNING shows the stored, rounded values. The starter lacks a WHERE clause and would update all 15 products.",
    },
    {
      kind: "code",
      id: "delete-cancelled",
      title: "Purge cancelled orders",
      difficulty: "medium",
      language: "sql",
      prompt: "Delete every order whose status is `cancelled`. Their order items must disappear too (check how the foreign key is defined). Then return a single row with two columns: `orders` (remaining orders) and `order_items` (remaining order items).",
      requirements: ["One DELETE on orders", "Do not delete order_items manually: rely on the foreign key", "Final SELECT returns columns `orders` and `order_items`"],
      starter: `-- DELETE ...

SELECT (SELECT count(*) FROM orders)      AS orders,
       (SELECT count(*) FROM order_items) AS order_items;
`,
      hints: [
        "`DELETE FROM orders WHERE status = 'cancelled';`",
        "`order_items.order_id` is declared `ON DELETE CASCADE`, so items go automatically.",
        "There are 20 orders and 34 items before; two cancelled orders have one item each.",
      ],
      tests: [
        { description: "18 orders and 32 items remain", expected: [{ orders: 18, order_items: 32 }] },
        { description: "items of cancelled orders were removed by the cascade", expected: [{ orders: 18, order_items: 32 }], hidden: true },
      ],
      solution: `DELETE FROM orders WHERE status = 'cancelled';

SELECT (SELECT count(*) FROM orders)      AS orders,
       (SELECT count(*) FROM order_items) AS order_items;`,
      explanation: "Orders 7 and 19 are cancelled and each has one item. The cascade deletes those items in the same statement, keeping referential integrity. Without CASCADE the DELETE would fail with a foreign-key violation and you would have to delete the children first.",
    },
    {
      kind: "code",
      id: "stock-from-paid",
      title: "Reserve stock for paid orders",
      difficulty: "hard",
      language: "sql",
      prompt: "Decrease each product's `stock` by the **total quantity** of that product across all orders with status `paid`. Use a single `UPDATE … FROM` with an aggregated subquery. Return `id`, `name` and the new `stock` of the updated products.",
      requirements: ["Single UPDATE … FROM", "Source subquery aggregates quantity per product for paid orders", "RETURNING id, name, stock"],
      starter: `UPDATE products AS p
SET stock = p.stock - oi.quantity
FROM order_items AS oi
WHERE oi.product_id = p.id
RETURNING p.id, p.name, p.stock;   -- uses every order, not just paid ones
`,
      hints: [
        "Build the source first: `SELECT oi.product_id, sum(oi.quantity) AS sold FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.status = 'paid' GROUP BY oi.product_id`.",
        "Put it in `FROM ( ... ) AS s` and join with `WHERE p.id = s.product_id`.",
        "Set `stock = p.stock - s.sold` and qualify the RETURNING columns with `p.`.",
      ],
      tests: [
        {
          description: "six products have reduced stock",
          expected: [
            { id: 1, name: "Laptop Pro 14", stock: 11 },
            { id: 3, name: "Mechanical Keyboard", stock: 59 },
            { id: 4, name: "Wireless Mouse", stock: 147 },
            { id: 12, name: "Clean Code", stock: 99 },
            { id: 13, name: "Designing Data-Intensive Applications", stock: 78 },
            { id: 14, name: "The Pragmatic Programmer", stock: 54 },
          ],
        },
        {
          description: "only paid orders are counted",
          hidden: true,
          expected: [
            { id: 1, name: "Laptop Pro 14", stock: 11 },
            { id: 3, name: "Mechanical Keyboard", stock: 59 },
            { id: 4, name: "Wireless Mouse", stock: 147 },
            { id: 12, name: "Clean Code", stock: 99 },
            { id: 13, name: "Designing Data-Intensive Applications", stock: 78 },
            { id: 14, name: "The Pragmatic Programmer", stock: 54 },
          ],
        },
      ],
      solution: `UPDATE products AS p
SET stock = p.stock - s.sold
FROM (
  SELECT oi.product_id, sum(oi.quantity) AS sold
  FROM order_items AS oi
  JOIN orders AS o ON o.id = oi.order_id
  WHERE o.status = 'paid'
  GROUP BY oi.product_id
) AS s
WHERE p.id = s.product_id
RETURNING p.id, p.name, p.stock;`,
      explanation: "Paid orders are 9, 13 and 18. The subquery sums quantities per product (e.g. 3 wireless mice from order 13), so each product joins to exactly one source row. The update then subtracts the totals atomically. Aggregating first is what makes `UPDATE … FROM` deterministic.",
    },
    {
      kind: "code",
      id: "merge-price-list",
      title: "Apply a price list with MERGE",
      difficulty: "hard",
      language: "sql",
      prompt: `Create a staging table \`price_updates (product_id integer PRIMARY KEY, name text, category_id integer, new_price numeric(10,2))\` containing:

| product_id | name | category_id | new_price |
|---|---|---|---|
| 3 | Mechanical Keyboard | 2 | 119.00 |
| 9 | Chef Knife | 5 | 85.00 |
| 16 | Pour-Over Kettle | 5 | 55.00 |

Use **one MERGE** to update the price of existing products and insert products that do not exist yet. Return \`merge_action() AS action\`, \`id\`, \`name\` and \`price\` for every affected row.`,
      requirements: ["Create and fill price_updates", "MERGE INTO products USING price_updates", "WHEN MATCHED → UPDATE price; WHEN NOT MATCHED → INSERT", "RETURNING merge_action() AS action, id, name, price"],
      starter: `CREATE TABLE price_updates (
  product_id  integer PRIMARY KEY,
  name        text,
  category_id integer,
  new_price   numeric(10,2)
);
INSERT INTO price_updates VALUES
  (3, 'Mechanical Keyboard', 2, 119.00),
  (9, 'Chef Knife', 5, 85.00),
  (16, 'Pour-Over Kettle', 5, 55.00);

-- MERGE INTO products AS p USING price_updates AS u ON ...
`,
      hints: [
        "Match on `p.id = u.product_id`.",
        "`WHEN MATCHED THEN UPDATE SET price = u.new_price`.",
        "`WHEN NOT MATCHED THEN INSERT (id, name, category_id, price) VALUES (u.product_id, u.name, u.category_id, u.new_price)`, then `RETURNING merge_action() AS action, p.id, p.name, p.price`.",
      ],
      tests: [
        {
          description: "two updates and one insert",
          expected: [
            { action: "UPDATE", id: 3, name: "Mechanical Keyboard", price: 119 },
            { action: "UPDATE", id: 9, name: "Chef Knife", price: 85 },
            { action: "INSERT", id: 16, name: "Pour-Over Kettle", price: 55 },
          ],
        },
        {
          description: "merge_action() reports the action per row",
          hidden: true,
          expected: [
            { action: "UPDATE", id: 3, name: "Mechanical Keyboard", price: 119 },
            { action: "UPDATE", id: 9, name: "Chef Knife", price: 85 },
            { action: "INSERT", id: 16, name: "Pour-Over Kettle", price: 55 },
          ],
        },
      ],
      solution: `CREATE TABLE price_updates (
  product_id  integer PRIMARY KEY,
  name        text,
  category_id integer,
  new_price   numeric(10,2)
);
INSERT INTO price_updates VALUES
  (3, 'Mechanical Keyboard', 2, 119.00),
  (9, 'Chef Knife', 5, 85.00),
  (16, 'Pour-Over Kettle', 5, 55.00);

MERGE INTO products AS p
USING price_updates AS u ON p.id = u.product_id
WHEN MATCHED THEN
  UPDATE SET price = u.new_price
WHEN NOT MATCHED THEN
  INSERT (id, name, category_id, price)
  VALUES (u.product_id, u.name, u.category_id, u.new_price)
RETURNING merge_action() AS action, p.id, p.name, p.price;`,
      explanation: "MERGE joins every source row to the target. Products 3 and 9 exist, so the MATCHED branch updates their price; 16 does not, so the NOT MATCHED branch inserts it (stock and active take their defaults). `RETURNING` with `merge_action()` requires PostgreSQL 17 or later.",
    },
  ],

  quiz: [
    {
      id: "q-no-where",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "How many rows does this statement change in the shop dataset (15 products)?",
      code: { language: "sql", code: `UPDATE products SET active = true;` },
      options: ["0", "1", "14", "15"],
      answer: 3,
      explanation: "Without WHERE every row is updated, even rows whose value does not change (14 are already true, but all 15 get a new row version).",
    },
    {
      id: "q-truncate",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about TRUNCATE in PostgreSQL are true? (Select all that apply)",
      options: ["It can be rolled back inside a transaction", "It fires row-level DELETE triggers", "It takes an ACCESS EXCLUSIVE lock", "It accepts a WHERE clause"],
      answers: [0, 2],
      optionNotes: [null, "Only statement-level TRUNCATE triggers fire, not row-level DELETE triggers.", null, "TRUNCATE always empties whole tables."],
      explanation: "TRUNCATE is transactional in PostgreSQL and takes the strongest table lock. It does not fire row DELETE triggers and has no WHERE.",
    },
    {
      id: "q-swap",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "A row has `a = 1, b = 2`. What does it contain after `UPDATE t SET a = b, b = a`?",
      options: ["a = 2, b = 2", "a = 2, b = 1", "a = 1, b = 1", "An error"],
      answer: 1,
      explanation: "All SET expressions are evaluated against the old row values, so the columns are swapped.",
    },
    {
      id: "q-merge-order",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In MERGE, if several `WHEN MATCHED` clauses could apply to a row, all of them are executed in order.",
      answer: false,
      explanation: "Only the first WHEN clause whose condition is satisfied runs for each source row. Put the more specific clauses first.",
    },
    {
      id: "q-delete-customer",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`DELETE FROM customers WHERE id = 1` fails. Ava has three orders and `orders.customer_id` has a plain `REFERENCES customers(id)`. Why?",
      options: ["Customers can never be deleted", "The default ON DELETE action is NO ACTION, which rejects deleting a referenced row", "DELETE needs USING", "The customer row is locked"],
      answer: 1,
      explanation: "Without an explicit ON DELETE clause, a foreign key prevents deleting rows that are still referenced. You must delete or reassign her orders first, or declare a different action.",
    },
  ],

  recap: [
    "UPDATE and DELETE affect every row matched by WHERE; no WHERE means every row.",
    "UPDATE … FROM and DELETE … USING join other tables; aggregate one-to-many sources first.",
    "RETURNING shows exactly which rows changed; preview with SELECT and use transactions for manual fixes.",
    "TRUNCATE empties tables instantly with an exclusive lock; DELETE is row-by-row and leaves dead tuples.",
    "MERGE runs the first matching WHEN branch per source row; RETURNING merge_action() needs PostgreSQL 17+.",
    "Under MVCC an UPDATE writes a new row version; VACUUM later reclaims old ones.",
  ],

  flashcards: [
    { id: "fc-update-from", kind: "syntax", front: "Update using another table", back: "`UPDATE t SET col = s.val FROM s WHERE s.key = t.key;`" },
    { id: "fc-delete-using", kind: "syntax", front: "Delete using another table", back: "`DELETE FROM t USING s WHERE s.key = t.key AND s.flag;`" },
    { id: "fc-truncate", kind: "concept", front: "DELETE vs TRUNCATE", back: "DELETE: WHERE, triggers, RETURNING, dead tuples. TRUNCATE: whole table, instant, ACCESS EXCLUSIVE lock, space freed immediately." },
    { id: "fc-mvcc-update", kind: "interview", front: "What does UPDATE physically do in PostgreSQL?", back: "Writes a new row version and sets xmax on the old one; VACUUM reclaims the old version later." },
    { id: "fc-merge-action", kind: "definition", front: "merge_action()", back: "PostgreSQL 17+ function usable in MERGE … RETURNING; returns 'INSERT', 'UPDATE' or 'DELETE' per row." },
  ],

  references: [
    { label: "PostgreSQL docs: UPDATE", url: "https://www.postgresql.org/docs/current/sql-update.html" },
    { label: "PostgreSQL docs: DELETE", url: "https://www.postgresql.org/docs/current/sql-delete.html" },
    { label: "PostgreSQL docs: TRUNCATE", url: "https://www.postgresql.org/docs/current/sql-truncate.html" },
    { label: "PostgreSQL docs: MERGE", url: "https://www.postgresql.org/docs/current/sql-merge.html" },
  ],
};

const modifyingData: Module = {
  slug: "modifying-data",
  title: "Modifying Data: INSERT, UPDATE, DELETE and MERGE",
  level: "beginner",
  introduction: `Reading data is only half the job. This module covers every way to change it: inserting single rows, batches and query results; upserting with ON CONFLICT; updating and deleting with joins to other tables; emptying tables with TRUNCATE; and synchronising data with MERGE. Along the way you will learn what each statement does physically under MVCC and the habits that keep production data safe.`,
  objectives: [
    "Insert rows with explicit columns, defaults, multi-row VALUES and INSERT … SELECT",
    "Use RETURNING to read back generated and changed values",
    "Write atomic upserts with ON CONFLICT and batch syncs with MERGE",
    "Update and delete rows safely, including set-based forms that join other tables",
    "Explain how UPDATE and DELETE work under MVCC and why bloat happens",
  ],
  lessons: [insertAndUpsert, updateDeleteMerge],
  quiz: [
    {
      id: "m4-returning-statements",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which statements support a RETURNING clause in PostgreSQL 17? (Select all that apply)",
      options: ["INSERT", "UPDATE", "DELETE", "MERGE", "TRUNCATE"],
      answers: [0, 1, 2, 3],
      explanation: "INSERT, UPDATE and DELETE have long supported RETURNING; MERGE gained it in PostgreSQL 17. TRUNCATE does not return rows.",
    },
    {
      id: "m4-upsert-race",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Two API servers receive the same `user.created` webhook at the same moment. Which statement stores the user exactly once without errors?",
      options: [
        "SELECT to check, then INSERT if missing",
        "INSERT … ON CONFLICT (external_id) DO NOTHING",
        "DELETE the user, then INSERT",
        "MERGE without a unique constraint",
      ],
      answer: 1,
      explanation: "ON CONFLICT resolves racing inserts against the unique index atomically. Check-then-insert has a race window, and MERGE can still raise a unique violation under concurrent inserts.",
    },
    {
      id: "m4-update-bloat",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Updating every row of a table in PostgreSQL can temporarily roughly double its size on disk.",
      answer: true,
      explanation: "Each UPDATE writes a new row version; the old versions remain until VACUUM marks their space reusable.",
    },
    {
      id: "m4-cascade",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Order 1 has two order items, and `order_items.order_id` is `ON DELETE CASCADE`. How many order_items rows remain after `DELETE FROM orders WHERE id = 1` (34 before)?",
      options: ["34", "33", "32", "The DELETE fails"],
      answer: 2,
      explanation: "The cascade deletes both items of order 1, leaving 32.",
    },
    {
      id: "m4-safe",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "You must fix the status of 40 orders by hand in production. What is the safest workflow?",
      options: [
        "Run the UPDATE directly; you can always fix it later",
        "Run the matching SELECT, then BEGIN; UPDATE … RETURNING; verify the count; COMMIT",
        "TRUNCATE and reload the orders table",
        "Disable foreign keys first",
      ],
      answer: 1,
      explanation: "Preview, run in a transaction, verify with RETURNING or the row count, then commit (or roll back).",
    },
  ],
  assignment: {
    title: "Build an inventory sync script",
    brief: "Write a SQL script that processes a day's warehouse activity against the shop dataset: new deliveries, a supplier price feed, shipped orders and data cleanup. Every step must be idempotent or safely guarded.",
    requirements: [
      "Create a `deliveries (product_id, quantity)` staging table and apply it to `products.stock` with INSERT … ON CONFLICT or UPDATE … FROM (aggregate duplicates first)",
      "Create a `supplier_feed` table and apply it with one MERGE that updates prices, deactivates discontinued products and inserts new ones",
      "Mark all `paid` orders as `shipped` and decrease stock accordingly, in one transaction",
      "Delete reviews older than a cutoff date with DELETE … RETURNING to log what was removed",
    ],
    acceptanceCriteria: [
      "Running the whole script twice does not double-apply deliveries (use a processed flag or delete the staging rows after applying)",
      "No product ends with negative stock (the CHECK constraint is never violated)",
      "Every modifying statement uses RETURNING or is followed by a verification SELECT",
      "The script runs top to bottom in the playground without errors",
    ],
    stretchGoals: ["Use `WHEN NOT MATCHED BY SOURCE` (PostgreSQL 17) to deactivate products that are missing from a full supplier feed"],
  },
  summary: [
    "INSERT supports explicit columns, defaults, multi-row VALUES, INSERT … SELECT and RETURNING.",
    "ON CONFLICT gives atomic, concurrency-safe upserts; EXCLUDED is the proposed row.",
    "UPDATE/DELETE affect every row their WHERE matches and can join other tables with FROM/USING.",
    "TRUNCATE empties tables instantly; MERGE synchronises a target with a source per row.",
    "Under MVCC, updates and deletes leave old row versions for VACUUM: batch large changes.",
  ],
};

export default modifyingData;
