import type { Lesson } from "@/types/content";

const schemaMigrationsAndZeroDowntime: Lesson = {
  slug: "schema-migrations-and-zero-downtime",
  title: "Schema Evolution: Migrations, Locks and Zero-Downtime Changes",
  level: "advanced",
  minutes: 50,
  summary: "Change a live schema without outages: versioned migrations, which DDL takes which lock and which rewrites the table, safe recipes for NOT NULL, foreign keys and indexes, and the expand/contract pattern for renames and type changes.",
  objectives: [
    "Organise schema changes as versioned, reviewed, forward-only migrations",
    "Predict the lock level of common DDL and whether it rewrites the table",
    "Apply safe recipes: lock_timeout, NOT VALID + VALIDATE, CREATE INDEX CONCURRENTLY, batched backfills",
    "Plan renames, splits and type changes with expand/contract so old and new application versions run side by side",
  ],
  keyConcepts: ["Versioned migration", "Forward-only migration", "ACCESS EXCLUSIVE lock", "Lock queue", "lock_timeout", "Table rewrite", "NOT VALID / VALIDATE CONSTRAINT", "CREATE INDEX CONCURRENTLY", "Batched backfill", "Expand/contract (parallel change)", "Dual write / sync trigger"],

  what: `A schema is never finished. Products add features, rules change, mistakes surface, and data grows by orders of magnitude. **Schema evolution** is the discipline of changing a schema that is already holding production data and serving traffic.

It has two halves:

1. **Migrations as code.** Every change is a numbered, reviewed script (\`0042_add_orders_channel.sql\`) applied in order by a tool (Flyway, Liquibase, sqitch, Alembic, Prisma Migrate, Rails/Django migrations, golang-migrate...). The database records which versions it has applied, so every environment can be brought to the same state.
2. **Online (zero-downtime) changes.** Each migration must run while the application keeps reading and writing. That means knowing which statements take strong locks, which rewrite the whole table, and how to split a breaking change into steps that old and new application versions can both tolerate.

The PostgreSQL course gives a short introduction to expand/contract in [Real-World Schema Design](/learn/postgresql/database-design/real-world-schema-design) and covers lock modes in [Locks and Deadlocks](/learn/postgresql/transactions-and-concurrency/locks-and-deadlocks). This lesson is the detailed playbook.`,

  why: `Most self-inflicted database outages are migrations:

- \`ALTER TABLE orders ADD COLUMN ...\` needs an **ACCESS EXCLUSIVE** lock. It is instant, but if a long-running report holds a lock on \`orders\`, the ALTER *waits*, and every query that arrives after it queues behind the ALTER. The site stops for as long as the report runs.
- \`ALTER COLUMN id TYPE bigint\` on a 500 million row table **rewrites** the table and all its indexes while holding ACCESS EXCLUSIVE: hours of downtime, double the disk space.
- \`CREATE INDEX\` (without CONCURRENTLY) blocks all writes to the table for the whole build.
- Renaming a column in one deploy breaks every application instance still running the old code during a rolling deploy.

Teams that know these mechanics ship schema changes daily during business hours. Teams that do not schedule "maintenance windows" and still have incidents.`,

  how: `Zero-downtime evolution rests on four habits:

1. **Know the lock and the cost.** For each statement, ask: what lock does it take, and is it *metadata-only*, a *full scan* (validation), or a *full rewrite*? Metadata-only changes under a short lock are safe; scans should run under a weaker lock; rewrites on big tables must be replaced by a multi-step recipe.
2. **Never wait for a lock indefinitely.** Run DDL with \`SET lock_timeout = '2s'\` (and a \`statement_timeout\`). If the lock is not available, the migration fails fast and is retried, instead of freezing the queue behind it.
3. **Separate the expensive part from the locking part.** Add constraints \`NOT VALID\` (instant), then \`VALIDATE\` them under a lock that allows reads and writes. Build indexes \`CONCURRENTLY\`. Backfill data in small batches, each its own transaction.
4. **Make every step backward compatible (expand/contract).** First *expand* the schema so both old and new code work (add the new column, keep the old one in sync), then switch the code, then *contract* (drop the old shape) once nothing uses it. Each step is a separate deploy.`,

  subtopics: [
    {
      title: "Migrations as code",
      body: `Good migration practice is mostly discipline:

- **Versioned and immutable.** Once a migration has run anywhere shared, never edit it; write a new one. Tools checksum applied migrations to catch edits.
- **Forward-only in production.** "Down" migrations are useful in development, but rolling back a migration that dropped or transformed data cannot restore the data. In production, fix forward with a new migration, and make destructive steps (drops) the last step of an expand/contract sequence, after a waiting period.
- **Schema and code deploy separately.** A migration must be compatible with the application version currently running *and* the next one, because during a rolling deploy both run at once.
- **One concern per migration**, and no long transactions wrapping many DDL statements: a migration that holds ACCESS EXCLUSIVE on three tables while backfilling one of them is an outage.
- **Review DDL like code.** Many teams lint migrations automatically (for example with \`squawk\` or framework-specific checkers) to flag unsafe operations such as non-concurrent index builds or column type changes.
- **Test on production-sized data.** A migration that takes 50 ms on a dev database can take 40 minutes on the real table.`,
    },
    {
      title: "Locks and rewrites: what common DDL really does",
      body: `| Statement (PostgreSQL 17) | Lock | Cost |
|---|---|---|
| \`ADD COLUMN\` (nullable, or with a constant/non-volatile \`DEFAULT\`) | ACCESS EXCLUSIVE | Metadata only (since PG 11) |
| \`ADD COLUMN ... DEFAULT random()/gen_random_uuid()\` (volatile) | ACCESS EXCLUSIVE | **Full rewrite** |
| \`DROP COLUMN\` | ACCESS EXCLUSIVE | Metadata only (space reclaimed later) |
| \`ALTER COLUMN TYPE\` (e.g. int → bigint) | ACCESS EXCLUSIVE | **Full rewrite** + index rebuilds (exceptions: binary-compatible changes such as widening \`varchar(n)\` or \`numeric\` precision) |
| \`SET NOT NULL\` | ACCESS EXCLUSIVE | Full scan, unless a validated \`CHECK (col IS NOT NULL)\` exists (PG 12+) |
| \`ADD CONSTRAINT ... CHECK\` / \`FOREIGN KEY\` | ACCESS EXCLUSIVE / SHARE ROW EXCLUSIVE | Full scan to validate |
| \`... NOT VALID\` then \`VALIDATE CONSTRAINT\` | short lock, then SHARE UPDATE EXCLUSIVE | Scan without blocking reads/writes |
| \`CREATE INDEX\` | SHARE (blocks writes) | Full build |
| \`CREATE INDEX CONCURRENTLY\` | SHARE UPDATE EXCLUSIVE | Two scans, no write blocking; cannot run in a transaction |
| \`RENAME COLUMN / TABLE\` | ACCESS EXCLUSIVE | Metadata only, but **breaks running code** |

ACCESS EXCLUSIVE conflicts with everything, including plain \`SELECT\`. Even a metadata-only change is dangerous if it has to *wait* for that lock: PostgreSQL grants locks in queue order, so every later query lines up behind the waiting ALTER. That is what \`lock_timeout\` prevents.`,
      code: {
        language: "sql",
        code: `SET lock_timeout = '2s';          -- give up quickly instead of blocking the queue
SET statement_timeout = '15min';
ALTER TABLE orders ADD COLUMN channel text NOT NULL DEFAULT 'web';  -- metadata-only
-- on "canceling statement due to lock timeout": wait, then retry (the tool or a loop does this)`,
      },
    },
    {
      title: "Safe recipes for constraints and indexes",
      body: `**NOT NULL on a big table**

1. \`ALTER TABLE t ADD CONSTRAINT t_col_nn CHECK (col IS NOT NULL) NOT VALID;\` (instant)
2. Backfill NULLs in batches.
3. \`ALTER TABLE t VALIDATE CONSTRAINT t_col_nn;\` (scan, reads and writes continue)
4. \`ALTER TABLE t ALTER COLUMN col SET NOT NULL;\` (PG 12+ sees the valid CHECK and skips the scan)
5. \`ALTER TABLE t DROP CONSTRAINT t_col_nn;\`

**Foreign key on a big table:** \`ADD CONSTRAINT ... FOREIGN KEY ... NOT VALID\`, then \`VALIDATE CONSTRAINT\`. New rows are checked immediately; only existing rows wait for validation. (Module 2 introduced this for CHECK constraints.)

**Unique constraint:** \`CREATE UNIQUE INDEX CONCURRENTLY t_col_uq ON t (col);\` then \`ALTER TABLE t ADD CONSTRAINT t_col_key UNIQUE USING INDEX t_col_uq;\` (instant). A failed concurrent build leaves an \`INVALID\` index that must be dropped and rebuilt.

**Indexes in general:** always \`CONCURRENTLY\` on live tables, in its own migration without a surrounding transaction. Which indexes to create is covered in [Indexing for Access Patterns](/learn/database-design/physical-design-and-evolution/indexing-for-access-patterns).`,
    },
    {
      title: "Backfills: change data in batches",
      body: `A single \`UPDATE big_table SET new_col = ...\` on 200 million rows runs for a long time in one transaction: it holds row locks on everything it touched, prevents VACUUM from cleaning up anywhere, generates a burst of WAL that replicas must replay, and if it fails at 95% everything rolls back.

Instead, update in **batches** of a few thousand rows keyed by the primary key, each in its own transaction, with a short pause between batches if replication lag grows:

\`\`\`sql
UPDATE orders SET channel_id = c.id
FROM channels c
WHERE c.code = orders.channel AND orders.id IN (
  SELECT id FROM orders
  WHERE channel_id IS NULL
  ORDER BY id LIMIT 5000
);
-- repeat until 0 rows are updated
\`\`\`

Make backfills **idempotent** (the \`WHERE ... IS NULL\` above) so they can be stopped and restarted, and keep new rows correct while the backfill runs (a default, a trigger, or the application writing both columns).`,
    },
    {
      title: "Expand/contract for breaking changes",
      body: `Renames, splits, merges, type changes and moving data between tables are **breaking**: old code expects the old shape. The *expand/contract* (or *parallel change*) pattern turns one breaking change into several compatible ones:

1. **Expand:** add the new structure (\`plan\` column, new table, \`bigint\` column) alongside the old one. Keep them in sync for writes from *both* code versions, usually with a trigger (or dual writes in the application).
2. **Backfill** existing rows in batches.
3. **Migrate reads:** deploy code that reads the new structure (still writing both, or relying on the trigger).
4. **Migrate writes:** deploy code that writes only the new structure.
5. **Contract:** after every old instance, job and report is gone, drop the sync trigger and the old structure.

Example: changing \`orders.id\` from \`integer\` to \`bigint\` without a rewrite lock: add \`id_new bigint\`, sync it with a trigger, backfill in batches, build a unique index concurrently, then in one short transaction swap the primary key to the new column (\`ADD CONSTRAINT ... PRIMARY KEY USING INDEX\`), rename columns and repoint the sequence. Foreign keys from child tables need the same treatment.

Some changes are better avoided than migrated: prefer adding a column over renaming one when the old name is merely inelegant; use views to present a new shape to new code while the table catches up.`,
    },
  ],

  syntax: {
    body: "A safe migration for adding a required, unique column to a large table (each block is its own migration step):",
    code: {
      language: "sql",
      code: `-- 0051: expand (instant)
SET lock_timeout = '2s';
ALTER TABLE products ADD COLUMN sku text;
ALTER TABLE products ADD CONSTRAINT products_sku_nn CHECK (sku IS NOT NULL) NOT VALID;

-- 0052: backfill in batches (repeat until 0 rows)
UPDATE products SET sku = 'SKU-' || id
WHERE id IN (SELECT id FROM products WHERE sku IS NULL ORDER BY id LIMIT 5000);

-- 0053: enforce (no long ACCESS EXCLUSIVE lock)
ALTER TABLE products VALIDATE CONSTRAINT products_sku_nn;
ALTER TABLE products ALTER COLUMN sku SET NOT NULL;      -- uses the validated CHECK
ALTER TABLE products DROP CONSTRAINT products_sku_nn;

-- 0054: uniqueness (outside a transaction)
CREATE UNIQUE INDEX CONCURRENTLY products_sku_uq ON products (sku);
ALTER TABLE products ADD CONSTRAINT products_sku_key UNIQUE USING INDEX products_sku_uq;`,
    },
  },

  examples: [
    {
      id: "ddl-lock-modes",
      title: "See the lock each DDL statement takes",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `BEGIN;
ALTER TABLE products ADD COLUMN sku text;                         -- schema change
CREATE INDEX reviews_created_idx ON reviews (created_at);          -- plain index build
ALTER TABLE employees VALIDATE CONSTRAINT employees_manager_id_fkey;  -- validation

SELECT relation::regclass::text AS table_name, mode
FROM pg_locks
WHERE locktype = 'relation'
  AND pid = pg_backend_pid()
  AND relation::regclass::text IN ('products', 'reviews', 'employees')
ORDER BY 1, 2;
ROLLBACK;`,
      explanation: "Locks are held until the transaction ends, so inspecting `pg_locks` before ROLLBACK shows them. `ADD COLUMN` takes **AccessExclusiveLock** (blocks even SELECT), a plain `CREATE INDEX` takes **ShareLock** (reads allowed, writes blocked), and `VALIDATE CONSTRAINT` takes **ShareUpdateExclusiveLock**, which lets normal reads and writes continue. This is why expensive work is moved into VALIDATE and CONCURRENTLY steps.",
    },
    {
      id: "rewrite-detector",
      title: "Which ALTERs rewrite the table?",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- A rewrite creates a new data file, so the relation's filenode changes
CREATE TABLE steps (n serial, step text, filenode oid);
INSERT INTO steps (step, filenode) VALUES ('initial', pg_relation_filenode('products'));

ALTER TABLE products ADD COLUMN channel text NOT NULL DEFAULT 'web';
INSERT INTO steps (step, filenode) VALUES ('add column, constant default', pg_relation_filenode('products'));

ALTER TABLE products ALTER COLUMN price TYPE numeric(12,2);
INSERT INTO steps (step, filenode) VALUES ('widen numeric(10,2) -> (12,2)', pg_relation_filenode('products'));

ALTER TABLE products ADD COLUMN public_id uuid NOT NULL DEFAULT gen_random_uuid();
INSERT INTO steps (step, filenode) VALUES ('add column, volatile default', pg_relation_filenode('products'));

ALTER TABLE products ALTER COLUMN stock TYPE bigint;
INSERT INTO steps (step, filenode) VALUES ('integer -> bigint', pg_relation_filenode('products'));

SELECT step, filenode <> lag(filenode) OVER (ORDER BY n) AS rewrote_table
FROM steps ORDER BY n;`,
      explanation: "A constant default is stored once in the catalog and returned for old rows, and widening numeric precision with the same scale is binary compatible, so neither rewrites. A volatile default needs a different value per row, and int → bigint changes the on-disk width, so both rewrite the entire table and its indexes under ACCESS EXCLUSIVE. On a large production table, those two must be done with expand/contract instead.",
    },
    {
      id: "safe-not-null",
      title: "SET NOT NULL without a long exclusive lock",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `SET lock_timeout = '2s';

-- 1. Instant: new and updated rows must have a body from now on
ALTER TABLE reviews ADD CONSTRAINT reviews_body_nn CHECK (body IS NOT NULL) NOT VALID;

-- 2. Backfill old rows in batches (one batch shown; repeat until 0 rows)
UPDATE reviews SET body = ''
WHERE id IN (SELECT id FROM reviews WHERE body IS NULL ORDER BY id LIMIT 1000);

-- 3. Scan under SHARE UPDATE EXCLUSIVE: reads and writes keep working
ALTER TABLE reviews VALIDATE CONSTRAINT reviews_body_nn;

-- 4. PostgreSQL 12+ proves NOT NULL from the valid CHECK and skips the scan
ALTER TABLE reviews ALTER COLUMN body SET NOT NULL;
ALTER TABLE reviews DROP CONSTRAINT reviews_body_nn;

SELECT column_name, is_nullable
FROM information_schema.columns
WHERE table_name = 'reviews' AND column_name = 'body';`,
      explanation: "A direct `SET NOT NULL` scans the whole table while holding ACCESS EXCLUSIVE. Splitting it moves the scan into `VALIDATE CONSTRAINT`, which uses a lock that does not block normal traffic; the final `SET NOT NULL` is then a quick catalog change. `NOT VALID` still enforces the rule for all new writes immediately, so the backfill cannot be undone by concurrent inserts.",
    },
    {
      id: "expand-contract-rename",
      title: "Real world: renaming tier to plan with expand/contract",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `-- EXPAND: add the new column and keep both in sync for old and new code
ALTER TABLE customers ADD COLUMN plan text;

CREATE FUNCTION customers_sync_plan() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.plan IS NOT NULL THEN NEW.tier := NEW.plan;   -- new code wrote plan
    ELSE NEW.plan := NEW.tier;                           -- old code wrote tier
    END IF;
  ELSIF NEW.plan IS DISTINCT FROM OLD.plan THEN
    NEW.tier := NEW.plan;
  ELSIF NEW.tier IS DISTINCT FROM OLD.tier THEN
    NEW.plan := NEW.tier;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER customers_sync_plan BEFORE INSERT OR UPDATE ON customers
FOR EACH ROW EXECUTE FUNCTION customers_sync_plan();

-- BACKFILL (batched in production)
UPDATE customers SET plan = tier WHERE plan IS NULL;

-- During the rolling deploy both versions write:
UPDATE customers SET tier = 'gold' WHERE id = 2;          -- old version
UPDATE customers SET plan = 'platinum' WHERE id = 4;      -- new version
INSERT INTO customers (id, name, email, city, country, signup_date, plan)
VALUES (13, 'Mia Wong', 'mia@example.com', 'Sydney', 'Australia', '2024-10-01', 'gold');  -- new version

SELECT id, tier, plan, tier = plan AS in_sync
FROM customers WHERE id IN (1, 2, 4, 13) ORDER BY id;

-- CONTRACT (a later deploy, once no code reads or writes tier):
--   DROP TRIGGER customers_sync_plan ON customers; ALTER TABLE customers DROP COLUMN tier;`,
      explanation: "A plain `RENAME COLUMN` would break every running instance of the old code the moment it commits. Expand/contract adds `plan` next to `tier` and a trigger keeps them equal no matter which version writes. Note the INSERT branch: `tier` already holds its default `'standard'` when the trigger runs, so the trigger must prefer an explicitly supplied `plan`. Once all code uses `plan`, the contract step drops the trigger and the old column.",
    },
  ],

  internals: `**Why ADD COLUMN with a default is instant.** Since PostgreSQL 11, a non-volatile default for a new column is evaluated once and stored in \`pg_attribute.attmissingval\`. Existing tuples are physically shorter than the new row descriptor; when PostgreSQL reads a tuple with fewer attributes than the table has, it fills the missing ones from \`attmissingval\`. No tuple is touched. A volatile default (\`random()\`, \`clock_timestamp()\`, \`gen_random_uuid()\`) cannot be represented this way, so the table is rewritten.

**What a rewrite is.** PostgreSQL creates a new relation file (new \`relfilenode\`), copies every live tuple converted to the new format, rebuilds every index, and swaps the files at commit, all under ACCESS EXCLUSIVE. It needs enough free disk for a second copy and generates WAL for the whole table. \`DROP COLUMN\` avoids this by only marking the attribute as dropped (\`attisdropped\`); space is reclaimed as rows are updated or by a later rewrite (\`VACUUM FULL\`, \`pg_repack\`).

**The lock queue.** The lock manager grants conflicting requests in arrival order. While an ALTER waits for ACCESS EXCLUSIVE behind a transaction holding ACCESS SHARE (a running SELECT), newer ACCESS SHARE requests conflict with the *waiting* ALTER and queue behind it. \`lock_timeout\` bounds the wait; idle-in-transaction sessions are the usual culprits, so \`idle_in_transaction_session_timeout\` helps too.

**CREATE INDEX CONCURRENTLY** builds the index in phases: it registers the index as not-yet-valid, waits for transactions that might not see it, does a first scan, then a second pass to add tuples inserted meanwhile, waiting again for old snapshots. It cannot run in a transaction block because it commits between phases. If it fails, the catalog keeps an \`INVALID\` index that still costs writes until dropped.`,

  mistakes: [
    {
      title: "Running DDL without lock_timeout",
      explanation: "A migration that waits for ACCESS EXCLUSIVE behind a long query blocks every subsequent query on the table. Always set a short `lock_timeout` for DDL and retry on failure.",
      wrong: { language: "sql", code: `ALTER TABLE orders ADD COLUMN channel text;  -- may wait minutes, freezing all traffic` },
      right: { language: "sql", code: `SET lock_timeout = '2s';
ALTER TABLE orders ADD COLUMN channel text;  -- fails fast; the migration tool retries` },
    },
    {
      title: "Changing a column type in place on a large table",
      explanation: "`ALTER COLUMN ... TYPE bigint` rewrites the table and all its indexes under an exclusive lock. Use a new column, a sync trigger, a batched backfill and a quick swap instead.",
      wrong: { language: "sql", code: `ALTER TABLE events ALTER COLUMN id TYPE bigint;  -- 2 hours of downtime on 800M rows` },
      right: { language: "sql", code: `ALTER TABLE events ADD COLUMN id_new bigint;
-- trigger: NEW.id_new := NEW.id; backfill in batches;
CREATE UNIQUE INDEX CONCURRENTLY events_id_new_uq ON events (id_new);
-- short transaction: swap PK USING INDEX, rename columns, move the sequence` },
    },
    {
      title: "Creating indexes without CONCURRENTLY",
      explanation: "A plain `CREATE INDEX` holds a SHARE lock for the whole build, blocking INSERT, UPDATE and DELETE. Use `CREATE INDEX CONCURRENTLY` in a migration that is not wrapped in a transaction, and check for INVALID indexes if it fails.",
      wrong: { language: "sql", code: `CREATE INDEX orders_customer_idx ON orders (customer_id);` },
      right: { language: "sql", code: `CREATE INDEX CONCURRENTLY orders_customer_idx ON orders (customer_id);` },
    },
    {
      title: "Renaming or dropping in the same deploy as the code change",
      explanation: "During a rolling deploy, old and new code run together for minutes. A rename or drop that the new code expects breaks the old instances (and background workers, reports, other services). Split it into expand, migrate code, contract.",
    },
    {
      title: "One giant backfill UPDATE",
      explanation: "Updating millions of rows in one transaction bloats the table, holds row locks, blocks VACUUM progress and spikes replication lag; a failure rolls everything back. Batch by primary key, commit each batch, make it idempotent.",
    },
  ],

  bestPractices: [
    "Treat migrations as immutable, versioned code that is reviewed and linted for unsafe operations.",
    "Set `lock_timeout` (and `statement_timeout`) for every DDL migration and retry on lock timeouts.",
    "Make every migration compatible with both the currently running and the next application version.",
    "Use `NOT VALID` + `VALIDATE CONSTRAINT` for CHECK and FOREIGN KEY constraints on existing tables, and CHECK-then-SET NOT NULL for required columns.",
    "Build indexes with `CONCURRENTLY`, outside transactions, and attach unique constraints with `USING INDEX`.",
    "Backfill in idempotent batches keyed by primary key, monitoring replication lag.",
    "Use expand/contract for renames, splits and type changes; drop old structures only after a waiting period.",
    "Rehearse big migrations on a production-sized copy and measure duration and lock behaviour.",
  ],

  interview: [
    {
      question: "How would you add a NOT NULL column with a default to a 1-billion-row table in PostgreSQL 17 without downtime?",
      answer: "If the default is a constant (or any non-volatile expression), `ALTER TABLE t ADD COLUMN c text NOT NULL DEFAULT 'x'` is metadata-only since PostgreSQL 11: the default is stored in the catalog and old rows are not rewritten. Run it with a short `lock_timeout` so it does not queue behind long transactions, and retry if it times out. If the value must differ per row (volatile), add the column nullable, backfill in batches, add `CHECK (c IS NOT NULL) NOT VALID`, validate it, then `SET NOT NULL` (which uses the validated check) and drop the check.",
      level: "advanced",
    },
    {
      question: "Why can a fast ALTER TABLE take a whole site down?",
      answer: "Even metadata-only DDL needs an ACCESS EXCLUSIVE lock. If a long-running query or an idle-in-transaction session holds any lock on the table, the ALTER waits; because locks are granted in queue order, every new query on that table queues behind the waiting ALTER. Connection pools fill and the application stalls. `lock_timeout` makes the ALTER give up quickly so traffic continues, and it can be retried later.",
      level: "intermediate",
    },
    {
      question: "Describe expand/contract for renaming a column.",
      answer: "1) Expand: add the new column and a trigger (or dual writes) that keeps old and new columns in sync for writes from either code version. 2) Backfill existing rows in batches. 3) Deploy code that reads the new column. 4) Deploy code that writes only the new column. 5) Contract: once nothing uses the old column (check jobs, reports, other services), drop the trigger and the old column. Each step is backward compatible, so rolling deploys and rollbacks are safe.",
      level: "advanced",
    },
    {
      question: "What happens if CREATE INDEX CONCURRENTLY fails halfway?",
      answer: "It leaves an index marked INVALID in `pg_index.indisvalid`. It is not used for reads but is still maintained on writes (and for a unique index, may still enforce uniqueness on new rows). You must `DROP INDEX CONCURRENTLY` it and build again, or use `REINDEX INDEX CONCURRENTLY`. Migration tools should check for invalid indexes after concurrent builds.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "safe-required-sku",
      title: "Add a required, unique SKU the safe way",
      difficulty: "medium",
      language: "sql",
      prompt: `Add a \`sku\` column to \`products\` that ends up **NOT NULL** and **unique**, using the zero-downtime recipe. The starter adds the column and backfills it (\`'SKU-'\` followed by the id padded to 5 digits, e.g. \`SKU-00007\`) but stops there.

Finish the migration:

1. Enforce NOT NULL via a \`CHECK (sku IS NOT NULL) NOT VALID\` constraint, \`VALIDATE\` it, then \`SET NOT NULL\` and drop the helper check.
2. Create a unique index \`products_sku_uq\` and attach it as constraint **\`products_sku_key\`** with \`UNIQUE USING INDEX\`. (In production the index would be built \`CONCURRENTLY\` in its own step; the playground runs everything in one transaction, so use a plain \`CREATE UNIQUE INDEX\` here.)

Keep the verification query. Expected: \`is_nullable\` \`NO\`, 15 distinct SKUs, sample \`SKU-00007\`, 1 unique constraint.`,
      requirements: ["Use ADD CONSTRAINT ... NOT VALID and VALIDATE CONSTRAINT", "SET NOT NULL after validation", "Attach the unique index with UNIQUE USING INDEX as products_sku_key"],
      starter: `SET lock_timeout = '2s';
ALTER TABLE products ADD COLUMN sku text;
UPDATE products SET sku = 'SKU-' || lpad(id::text, 5, '0') WHERE sku IS NULL;

-- enforce NOT NULL and uniqueness here

SELECT (SELECT is_nullable FROM information_schema.columns
        WHERE table_name = 'products' AND column_name = 'sku') AS is_nullable,
       (SELECT count(DISTINCT sku) FROM products)           AS distinct_skus,
       (SELECT sku FROM products WHERE id = 7)              AS sample,
       (SELECT count(*) FROM pg_constraint
        WHERE conname = 'products_sku_key' AND contype = 'u') AS unique_constraints;`,
      hints: [
        "`ALTER TABLE products ADD CONSTRAINT products_sku_nn CHECK (sku IS NOT NULL) NOT VALID;` then `ALTER TABLE products VALIDATE CONSTRAINT products_sku_nn;`.",
        "Then `ALTER COLUMN sku SET NOT NULL` and `DROP CONSTRAINT products_sku_nn`.",
        "`CREATE UNIQUE INDEX products_sku_uq ON products (sku);` followed by `ALTER TABLE products ADD CONSTRAINT products_sku_key UNIQUE USING INDEX products_sku_uq;`.",
      ],
      tests: [
        { description: "sku is NOT NULL, unique and backfilled", expected: [{ is_nullable: "NO", distinct_skus: 15, sample: "SKU-00007", unique_constraints: 1 }] },
        { description: "unique constraint attached from the index", hidden: true, expected: [{ is_nullable: "NO", distinct_skus: 15, sample: "SKU-00007", unique_constraints: 1 }] },
      ],
      solution: `SET lock_timeout = '2s';
ALTER TABLE products ADD COLUMN sku text;
UPDATE products SET sku = 'SKU-' || lpad(id::text, 5, '0') WHERE sku IS NULL;

ALTER TABLE products ADD CONSTRAINT products_sku_nn CHECK (sku IS NOT NULL) NOT VALID;
ALTER TABLE products VALIDATE CONSTRAINT products_sku_nn;
ALTER TABLE products ALTER COLUMN sku SET NOT NULL;
ALTER TABLE products DROP CONSTRAINT products_sku_nn;

CREATE UNIQUE INDEX products_sku_uq ON products (sku);   -- CONCURRENTLY in production
ALTER TABLE products ADD CONSTRAINT products_sku_key UNIQUE USING INDEX products_sku_uq;

SELECT (SELECT is_nullable FROM information_schema.columns
        WHERE table_name = 'products' AND column_name = 'sku') AS is_nullable,
       (SELECT count(DISTINCT sku) FROM products)           AS distinct_skus,
       (SELECT sku FROM products WHERE id = 7)              AS sample,
       (SELECT count(*) FROM pg_constraint
        WHERE conname = 'products_sku_key' AND contype = 'u') AS unique_constraints;`,
      explanation: "The NOT VALID check is enforced for new writes immediately; VALIDATE scans existing rows under a lock that allows traffic; SET NOT NULL then reuses the proof instead of scanning under ACCESS EXCLUSIVE. `UNIQUE USING INDEX` turns an already-built unique index into a constraint instantly (the index is renamed to the constraint name), which is how a concurrently built index becomes a real constraint.",
    },
    {
      kind: "code",
      id: "expand-split-name",
      title: "Expand phase: split name into given and family names",
      difficulty: "hard",
      language: "sql",
      prompt: `New code wants \`customers.given_name\` and \`customers.family_name\`; old code still writes only \`name\`. The starter adds both columns and backfills them, but rows written by old code afterwards are not split.

Add a \`BEFORE INSERT OR UPDATE\` trigger that, whenever a row is inserted or its \`name\` changes, sets \`given_name\` to the text before the first space and \`family_name\` to everything after it. Keep the simulated old-code writes and the final query. Expected: \`(1, Ava, Patel-Jones)\`, \`(2, Ben, Carter)\`, \`(13, Mia, Wong)\`.`,
      requirements: ["A trigger function that recomputes the split on INSERT or when name changes", "A BEFORE INSERT OR UPDATE row trigger on customers", "Keep the backfill and the verification statements"],
      starter: `ALTER TABLE customers ADD COLUMN given_name text, ADD COLUMN family_name text;

UPDATE customers
SET given_name  = split_part(name, ' ', 1),
    family_name = nullif(substr(name, length(split_part(name, ' ', 1)) + 2), '');

-- add the sync trigger here

-- old application version keeps writing only "name"
INSERT INTO customers (id, name, email, city, country, signup_date)
VALUES (13, 'Mia Wong', 'mia@example.com', 'Sydney', 'Australia', '2024-10-01');
UPDATE customers SET name = 'Ava Patel-Jones' WHERE id = 1;

SELECT id, given_name, family_name FROM customers WHERE id IN (1, 2, 13) ORDER BY id;`,
      hints: [
        "Create the function and trigger *before* the simulated writes, otherwise they run without it.",
        "In the function: `IF TG_OP = 'INSERT' OR NEW.name IS DISTINCT FROM OLD.name THEN ... END IF; RETURN NEW;`.",
        "Reuse the backfill expressions with `NEW.name`: `NEW.given_name := split_part(NEW.name, ' ', 1);`.",
      ],
      tests: [
        {
          description: "rows written by old code are split",
          orderMatters: true,
          expected: [
            { id: 1, given_name: "Ava", family_name: "Patel-Jones" },
            { id: 2, given_name: "Ben", family_name: "Carter" },
            { id: 13, given_name: "Mia", family_name: "Wong" },
          ],
        },
        {
          description: "untouched rows keep their backfilled values",
          hidden: true,
          orderMatters: true,
          expected: [
            { id: 1, given_name: "Ava", family_name: "Patel-Jones" },
            { id: 2, given_name: "Ben", family_name: "Carter" },
            { id: 13, given_name: "Mia", family_name: "Wong" },
          ],
        },
      ],
      solution: `ALTER TABLE customers ADD COLUMN given_name text, ADD COLUMN family_name text;

UPDATE customers
SET given_name  = split_part(name, ' ', 1),
    family_name = nullif(substr(name, length(split_part(name, ' ', 1)) + 2), '');

CREATE FUNCTION customers_split_name() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.name IS DISTINCT FROM OLD.name THEN
    NEW.given_name  := split_part(NEW.name, ' ', 1);
    NEW.family_name := nullif(substr(NEW.name, length(split_part(NEW.name, ' ', 1)) + 2), '');
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER customers_split_name BEFORE INSERT OR UPDATE ON customers
FOR EACH ROW EXECUTE FUNCTION customers_split_name();

INSERT INTO customers (id, name, email, city, country, signup_date)
VALUES (13, 'Mia Wong', 'mia@example.com', 'Sydney', 'Australia', '2024-10-01');
UPDATE customers SET name = 'Ava Patel-Jones' WHERE id = 1;

SELECT id, given_name, family_name FROM customers WHERE id IN (1, 2, 13) ORDER BY id;`,
      explanation: "The backfill fixes existing rows once; the BEFORE trigger keeps the new columns correct for every later write from old code, so new code can start reading `given_name`/`family_name` at any time. Recomputing only when `name` changes means future writes from new code that set the new columns directly (without touching `name`) are not overwritten. In the contract phase, after old code is gone, the trigger and `name` are dropped.",
    },
    {
      kind: "self-check",
      id: "int-to-bigint-plan",
      title: "Plan an int → bigint primary key migration",
      difficulty: "expert",
      language: "sql",
      prompt: `\`events.id\` is an \`integer\` identity column at 1.9 billion (the limit is 2,147,483,647). The table has 1.9 billion rows, 600 GB, ~3,000 inserts/second, and \`event_attachments.event_id\` references it. Downtime of more than a few seconds is not acceptable.

Write the migration plan as a sequence of numbered steps with the SQL for each, including how to keep new rows correct during the backfill and how the final switch happens.`,
      requirements: ["No step may rewrite the table or hold ACCESS EXCLUSIVE for more than seconds", "Cover the referencing table's foreign key", "Explain monitoring and rollback points"],
      hints: [
        "Add `id_new bigint` and a trigger that sets it on insert. Do the same for `event_attachments.event_id_new`.",
        "Backfill in batches by id range; build unique indexes concurrently; add the new FK as NOT VALID and validate it.",
        "The switch is one short transaction with a lock_timeout: drop old constraints, attach the new PK USING INDEX, rename columns, move the identity/sequence.",
      ],
      checklist: [
        "Adds new bigint columns (no type change in place) and a trigger that fills them for new rows",
        "Backfills in idempotent batches by primary-key range, with replication lag monitoring",
        "Builds the new unique index with CREATE UNIQUE INDEX CONCURRENTLY",
        "Adds the new foreign key NOT VALID and validates it separately",
        "Performs the swap in a single short transaction with lock_timeout, using ADD CONSTRAINT ... PRIMARY KEY USING INDEX",
        "Moves the sequence/identity to the new column so ids continue past 2^31",
        "Keeps the old columns until a later contract step, giving a rollback point",
      ],
      solution: `-- 1. Expand (instant)
SET lock_timeout = '2s';
ALTER TABLE events ADD COLUMN id_new bigint;
ALTER TABLE event_attachments ADD COLUMN event_id_new bigint;

CREATE FUNCTION events_fill_id_new() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.id_new := NEW.id; RETURN NEW; END $$;
CREATE TRIGGER events_fill_id_new BEFORE INSERT OR UPDATE OF id ON events
FOR EACH ROW EXECUTE FUNCTION events_fill_id_new();

CREATE FUNCTION att_fill_event_id_new() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.event_id_new := NEW.event_id; RETURN NEW; END $$;
CREATE TRIGGER att_fill_event_id_new BEFORE INSERT OR UPDATE OF event_id ON event_attachments
FOR EACH ROW EXECUTE FUNCTION att_fill_event_id_new();

-- 2. Backfill in batches (script loops over id ranges, commits each, sleeps if replica lag > 5s)
UPDATE events SET id_new = id WHERE id BETWEEN $lo AND $lo + 9999 AND id_new IS NULL;
UPDATE event_attachments SET event_id_new = event_id
WHERE id BETWEEN $lo AND $lo + 9999 AND event_id_new IS NULL;

-- 3. Indexes and constraints without blocking
CREATE UNIQUE INDEX CONCURRENTLY events_id_new_uq ON events (id_new);
CREATE INDEX CONCURRENTLY event_attachments_event_id_new_idx ON event_attachments (event_id_new);
ALTER TABLE events ADD CONSTRAINT events_id_new_nn CHECK (id_new IS NOT NULL) NOT VALID;
ALTER TABLE events VALIDATE CONSTRAINT events_id_new_nn;

-- 4. Swap (one short transaction)
BEGIN;
SET LOCAL lock_timeout = '2s';
ALTER TABLE event_attachments DROP CONSTRAINT event_attachments_event_id_fkey;
ALTER TABLE events DROP CONSTRAINT events_pkey;
ALTER TABLE events ALTER COLUMN id DROP IDENTITY IF EXISTS;
ALTER TABLE events RENAME COLUMN id TO id_old;
ALTER TABLE events ALTER COLUMN id_old DROP NOT NULL;           -- new rows no longer fill it
ALTER TABLE events RENAME COLUMN id_new TO id;
ALTER TABLE events ALTER COLUMN id SET NOT NULL;            -- instant thanks to the valid CHECK
ALTER TABLE events ADD CONSTRAINT events_pkey PRIMARY KEY USING INDEX events_id_new_uq;
ALTER TABLE events ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY;
SELECT setval(pg_get_serial_sequence('events', 'id'), (SELECT max(id) FROM events));
ALTER TABLE event_attachments RENAME COLUMN event_id TO event_id_old;
ALTER TABLE event_attachments ALTER COLUMN event_id_old DROP NOT NULL;
ALTER TABLE event_attachments RENAME COLUMN event_id_new TO event_id;
ALTER TABLE event_attachments ADD CONSTRAINT event_attachments_event_id_fkey
  FOREIGN KEY (event_id) REFERENCES events (id) NOT VALID;
DROP TRIGGER events_fill_id_new ON events;
DROP TRIGGER att_fill_event_id_new ON event_attachments;
COMMIT;

-- 5. Validate the FK without blocking writes
ALTER TABLE event_attachments VALIDATE CONSTRAINT event_attachments_event_id_fkey;

-- 6. Contract (days later, after verifying): drop id_old, event_id_old, the helper CHECK and functions`,
      explanation: "Nothing rewrites the 600 GB table: new columns are metadata-only, a trigger keeps new rows correct, the backfill is batched and restartable, and indexes and constraints are built with CONCURRENTLY / NOT VALID + VALIDATE. The only exclusive locks are in the swap transaction, which only changes catalog entries and finishes in milliseconds (with lock_timeout so it never queues traffic). The old columns remain until the contract step, so the swap can be reversed if a problem appears. (`max(id)` in the swap uses the new unique index, so it is fast.)",
    },
  ],

  quiz: [
    {
      id: "q-instant-default",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In PostgreSQL 17, `ALTER TABLE big ADD COLUMN status text NOT NULL DEFAULT 'new'` rewrites every row of the table.",
      answer: false,
      explanation: "Since PostgreSQL 11 a non-volatile default is stored once in the catalog (`attmissingval`) and supplied for existing rows on read. Only volatile defaults force a rewrite. The statement still needs a brief ACCESS EXCLUSIVE lock.",
    },
    {
      id: "q-lock-queue",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A migration runs `ALTER TABLE orders ADD COLUMN note text` while a 10-minute analytics query is reading `orders`. What happens to new application queries on `orders` during those 10 minutes?",
      options: [
        "Nothing: ADD COLUMN is metadata-only",
        "They queue behind the waiting ALTER and stall",
        "They run normally; only writes are blocked",
        "The analytics query is cancelled automatically",
      ],
      answer: 1,
      optionNotes: ["The change is cheap once it has the lock, but it must wait to acquire ACCESS EXCLUSIVE.", null, "ACCESS EXCLUSIVE conflicts with plain SELECT's ACCESS SHARE too.", "PostgreSQL does not cancel lock holders for DDL."],
      explanation: "The ALTER waits for ACCESS EXCLUSIVE; later requests conflict with the queued ALTER and wait too. Use `lock_timeout` so the ALTER gives up and retries.",
    },
    {
      id: "q-concurrently-txn",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A migration tool wraps each migration in `BEGIN ... COMMIT`. A migration containing `CREATE INDEX CONCURRENTLY orders_status_idx ON orders (status);` fails. Why?",
      options: ["CONCURRENTLY is not supported on text columns", "CREATE INDEX CONCURRENTLY cannot run inside a transaction block", "The index name is too long", "It needs a lock_timeout"],
      answer: 1,
      explanation: "Concurrent builds commit internally between phases, so they must run outside an explicit transaction. Most tools have a per-migration flag to disable the wrapping transaction.",
    },
    {
      id: "q-recipe-order",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Order the safe NOT NULL recipe: (a) SET NOT NULL, (b) ADD CHECK (...) NOT VALID, (c) backfill, (d) VALIDATE CONSTRAINT, (e) DROP the CHECK.",
      options: ["b, c, d, a, e", "c, a, b, d, e", "a, c, b, d, e", "b, d, c, a, e"],
      answer: 0,
      explanation: "Add the unvalidated check (new writes enforced), backfill old rows, validate (scan without blocking), SET NOT NULL (uses the valid check, no scan), drop the helper check.",
    },
    {
      id: "q-expand-contract",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which changes normally require expand/contract rather than a single migration on a busy system?",
      options: ["Renaming a column used by the application", "Adding a nullable column", "Changing a column from integer to bigint on a large table", "Splitting one column into two"],
      answers: [0, 2, 3],
      explanation: "Renames and splits break running code; int → bigint rewrites the table. Adding a nullable column is backward compatible and metadata-only.",
    },
  ],

  recap: [
    "Migrations are versioned, immutable, reviewed code; fix forward in production.",
    "Know each statement's lock and cost: metadata-only, scan, or rewrite.",
    "Always use `lock_timeout` for DDL so a waiting ALTER cannot stall the whole table.",
    "NOT VALID + VALIDATE, CHECK-then-SET NOT NULL and CREATE INDEX CONCURRENTLY move expensive work out of exclusive locks.",
    "Backfill in idempotent batches; keep new rows correct with defaults or triggers.",
    "Expand/contract makes renames, splits and type changes compatible with rolling deploys.",
  ],

  flashcards: [
    { id: "fc-lock-timeout", kind: "syntax", front: "Stop DDL from blocking the lock queue?", back: "`SET lock_timeout = '2s';` before the ALTER, and retry on timeout." },
    { id: "fc-rewrite", kind: "concept", front: "Which ALTERs rewrite the table?", back: "Volatile column defaults and most `ALTER COLUMN TYPE` changes (e.g. int → bigint). Constant defaults and DROP COLUMN do not." },
    { id: "fc-not-null", kind: "syntax", front: "Safe SET NOT NULL on a large table?", back: "ADD CHECK (c IS NOT NULL) NOT VALID → backfill → VALIDATE → SET NOT NULL → DROP CHECK." },
    { id: "fc-using-index", kind: "syntax", front: "Turn a concurrently built unique index into a constraint?", back: "`ALTER TABLE t ADD CONSTRAINT t_c_key UNIQUE USING INDEX t_c_uq;`" },
    { id: "fc-expand", kind: "definition", front: "Expand/contract?", back: "Add the new shape and sync it, backfill, switch reads, switch writes, then drop the old shape, each step backward compatible." },
  ],

  references: [
    { label: "PostgreSQL: ALTER TABLE (notes on locks and rewrites)", url: "https://www.postgresql.org/docs/current/sql-altertable.html" },
    { label: "PostgreSQL: Explicit Locking (table-level lock modes)", url: "https://www.postgresql.org/docs/current/explicit-locking.html" },
    { label: "PostgreSQL: CREATE INDEX (Building Indexes Concurrently)", url: "https://www.postgresql.org/docs/current/sql-createindex.html#SQL-CREATEINDEX-CONCURRENTLY" },
    { label: "PostgreSQL: Client Connection Defaults (lock_timeout)", url: "https://www.postgresql.org/docs/current/runtime-config-client.html" },
  ],
};

export default schemaMigrationsAndZeroDowntime;
