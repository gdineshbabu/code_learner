import type { Lesson } from "@/types/content";

const softDeletesAuditAndHistory: Lesson = {
  slug: "soft-deletes-audit-and-history",
  title: "Soft Deletes, Audit Trails and Temporal History",
  level: "advanced",
  minutes: 50,
  summary: "Decide how a schema remembers the past: soft delete vs archive table vs hard delete, trigger-based audit logs, and validity-period (temporal) tables that answer \"what was true on date X?\".",
  objectives: [
    "Compare soft delete, archive tables and hard delete, including their effect on constraints, foreign keys and privacy law",
    "Implement soft delete without breaking uniqueness (partial unique indexes) or reads (views, row-level security)",
    "Write a generic row-level audit trigger that records who changed what, using jsonb",
    "Model validity periods with range types and exclusion constraints, and run point-in-time queries",
  ],
  keyConcepts: ["Soft delete", "Archive table", "Hard delete / erasure", "Partial unique index", "Audit log", "to_jsonb(OLD/NEW)", "History table", "Validity period (daterange/tstzrange)", "Exclusion constraint", "Point-in-time query", "Bitemporal data", "Event sourcing"],

  what: `Most tables only store the **current** state of the world: the customer's current address, the product's current price. Real systems also need to answer questions about the **past**:

- "Undo: restore the project I deleted by mistake yesterday."
- "Who changed this invoice's amount, and what was it before?"
- "What was this product's list price on 2024-03-11, when that order was placed?"

Three schema patterns answer these, each for a different question:

| Pattern | Answers | Typical shape |
|---|---|---|
| **Soft delete / archive** | "Can I get it back? Was it ever here?" | \`deleted_at\` column, or rows moved to an \`*_archive\` table |
| **Audit trail** | "Who changed what, when?" | append-only \`audit_log\` filled by triggers |
| **Temporal (history) table** | "What was true at time T?" | rows with a validity range \`[valid_from, valid_to)\` |

The PostgreSQL course introduces audit columns, soft delete and history tables in [Real-World Schema Design](/learn/postgresql/database-design/real-world-schema-design). This lesson goes deeper into the design trade-offs: what each pattern does to keys, foreign keys, queries and compliance.`,

  why: `"Just add a \`deleted\` flag" is one of the most common schema decisions, and one of the most regretted:

- Every query in the codebase must remember \`WHERE NOT deleted\`. One forgotten filter shows deleted users in an admin search, or counts cancelled subscriptions as revenue.
- A plain \`UNIQUE (email)\` now blocks a person from signing up again after deleting their account.
- Foreign keys still point at "deleted" parents, so the database happily lets new orders reference a deleted product.
- Privacy law (GDPR "right to erasure", CCPA) may require actually removing personal data; a soft-deleted row is still personal data.

Audit and history requirements fail differently: application-level "log the change" code is skipped by migrations, admin scripts and other services, so the one change an auditor asks about is the one that was never logged. And overwriting a price in place destroys the information needed to explain an old invoice. Designing these patterns into the schema, enforced by the database, avoids all of this.`,

  how: `Each pattern relies on a different database mechanism:

1. **Soft delete** keeps the row and sets \`deleted_at\`. *Partial* unique indexes (\`... WHERE deleted_at IS NULL\`) keep uniqueness among live rows; a **view** (or a row-level-security policy) gives the application a "live rows only" relation so filters cannot be forgotten.
2. **Archive on delete** moves the row out: \`WITH gone AS (DELETE ... RETURNING *) INSERT INTO x_archive SELECT ... FROM gone\` is one atomic statement. The live table stays small and its constraints stay simple.
3. **Audit trail**: an \`AFTER INSERT OR UPDATE OR DELETE\` row trigger writes \`to_jsonb(OLD)\` and \`to_jsonb(NEW)\` plus \`current_user\`, time and transaction id into an append-only log. Because the trigger runs inside the same transaction, the log entry commits or rolls back with the change, and every writer is captured.
4. **Temporal table**: each version of a fact is a row with a validity range (\`daterange\`/\`tstzrange\`). An **exclusion constraint** (\`EXCLUDE USING gist (... WITH =, valid WITH &&)\`) guarantees periods never overlap, and a point-in-time query is a join on \`valid @> some_date\`.`,

  subtopics: [
    {
      title: "Soft delete vs archive table vs hard delete",
      body: `| | Soft delete (\`deleted_at\`) | Archive table | Hard delete |
|---|---|---|---|
| Undo | Trivial: set \`deleted_at = NULL\` | Move row back | Only from backups |
| Live-table queries | Need a filter (or view) | No change | No change |
| Uniqueness | Needs partial unique indexes | No change | No change |
| Foreign keys | Children may reference a "deleted" parent | Children must be archived too (or FK blocks the delete) | \`ON DELETE\` rules apply |
| Table/index size | Grows forever | Live table stays small | Smallest |
| Privacy erasure | Data is still there | Data is still there | Data is gone (except backups/WAL) |

Rules of thumb:

- Use **soft delete** for short-lived "trash can" undo (often with a purge job after 30 days) and for entities users expect to restore.
- Use an **archive table** when deleted data must be kept for reporting or legal reasons but the application never reads it.
- Use **hard delete** (or anonymisation) for personal data that must be erased, and for data with no business value once gone.
- An entity with a lifecycle (orders: \`pending → paid → cancelled\`) usually needs a **status**, not a delete flag. A cancelled order is not deleted; it is a fact with a state.`,
    },
    {
      title: "Making soft delete safe: partial indexes, views and foreign keys",
      body: `A soft-delete design needs three supports, otherwise it leaks:

1. **Partial unique indexes.** \`CREATE UNIQUE INDEX ON users (lower(email)) WHERE deleted_at IS NULL\` enforces "one *live* account per email" and lets a deleted account's email be reused. The same \`WHERE\` makes the index smaller and faster for live-row queries.
2. **A live-rows relation.** Rename the base table (\`users_all\`) and expose \`CREATE VIEW users AS SELECT * FROM users_all WHERE deleted_at IS NULL\`. Simple views are automatically updatable, so the application keeps using \`users\` and cannot forget the filter. Row-level security with a \`USING (deleted_at IS NULL)\` policy achieves the same for roles that should never see deleted rows.
3. **Foreign-key semantics.** A foreign key only checks that the parent *row* exists, not that it is live. Decide explicitly: should soft-deleting a project also soft-delete its tasks (do it in the same transaction, or in a trigger)? Should inserting a task into a deleted project be blocked (a trigger, or a composite FK to a \`(id, is_active)\` unique key)?

Also index for the common path: most queries filter \`deleted_at IS NULL\`, so partial indexes with that predicate serve them well.`,
      code: {
        language: "sql",
        code: `ALTER TABLE users RENAME TO users_all;
CREATE VIEW users AS SELECT * FROM users_all WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX users_email_live_uq ON users_all (lower(email)) WHERE deleted_at IS NULL;
CREATE INDEX users_purge_idx ON users_all (deleted_at) WHERE deleted_at IS NOT NULL;  -- for the purge job`,
      },
    },
    {
      title: "Audit trails with triggers",
      body: `An **audit log** records every change as an immutable row: table, primary key, operation, old and new values, who, when and in which transaction. Two common shapes:

- **Generic audit table** (one table for the whole schema) storing \`old_row jsonb\` and \`new_row jsonb\`. One trigger function serves every table; querying is done with jsonb operators. This is the pattern behind tools such as the \`pgaudit\`-adjacent "audit trigger" scripts and many in-house systems.
- **Per-table history table** (\`invoice_history\` with the same columns as \`invoice\` plus \`changed_at\`, \`changed_by\`, \`op\`). Typed columns, easier to query, more DDL to maintain.

Design points:

- **Who** changed it: \`current_user\` is the database role, which is often one shared application role. Pass the *end user* from the application with \`SET LOCAL app.user_id = '42'\` at the start of each transaction and read it in the trigger with \`current_setting('app.user_id', true)\`.
- **Append-only**: revoke \`UPDATE\`/\`DELETE\` on the log from the application role. An audit log the application can edit is not evidence.
- **Volume**: auditing a hot table doubles its write volume. Partition the log by month and drop or offload old partitions according to the retention policy.
- **Statement vs row**: \`pgaudit\` (an extension) logs *statements* to the server log for security auditing; trigger audit logs record *row values* for business history. They answer different questions.`,
    },
    {
      title: "Temporal tables: validity periods and point-in-time queries",
      body: `When the question is "what was true at time T?", store each version of a fact with the period it was valid for, as a half-open range \`[from, to)\` where \`to\` is unbounded (\`NULL\`/infinity) for the current version.

- Use **range types** (\`daterange\`, \`tstzrange\`) rather than two columns: ranges come with containment (\`@>\`), overlap (\`&&\`) and adjacency (\`-|-\`) operators and GiST indexing.
- Enforce "at most one version at any time" with an **exclusion constraint**: \`EXCLUDE USING gist (product_id WITH =, valid WITH &&)\`. Using \`=\` on a scalar column in a GiST index needs the \`btree_gist\` extension (or wrapping the id as a single-value range, as in the examples). PostgreSQL 18 adds \`PRIMARY KEY (product_id, valid WITHOUT OVERLAPS)\` as SQL-standard syntax for the same rule; on PostgreSQL 17 use \`EXCLUDE\`.
- **Changing** a value is then two statements in one transaction: close the current period (\`upper = change_date\`) and insert the new version from \`change_date\`.
- A **point-in-time query** joins on containment: \`JOIN prices p ON p.product_id = oi.product_id AND p.valid @> o.ordered_at\`.

**Valid time vs transaction time.** *Valid time* is when a fact was true in the real world (a price effective from 1 March). *Transaction time* is when the database learned it (the price change was entered on 3 March). Tables with both are **bitemporal**; they can answer "what did we *believe* on 2 March the price was on 1 March?", which matters for finance, insurance and regulatory reporting.`,
    },
    {
      title: "Event sourcing: history as the source of truth",
      body: `Audit logs and history tables are *derived* from current-state tables. **Event sourcing** inverts this: the source of truth is an append-only table of domain events (\`AccountOpened\`, \`MoneyDeposited\`, \`MoneyWithdrawn\`), and current state is a projection computed from them (a balance table, a read model).

It gives a perfect audit trail and the ability to rebuild projections, but it costs a lot: every read model must be maintained, event schemas must be versioned forever, and simple questions ("what is the balance?") need projections or snapshots. Use it for domains where the history *is* the business (ledgers, workflows); for most CRUD entities, current-state tables plus an audit trigger give 90% of the value at a fraction of the complexity. Read models and projections are covered in the [Denormalisation and Read Models](/learn/database-design/normalisation/denormalisation-and-read-models) lesson.`,
    },
  ],

  syntax: {
    body: "The three building blocks side by side:",
    code: {
      language: "sql",
      code: `-- 1. Soft delete with uniqueness among live rows
ALTER TABLE customer ADD COLUMN deleted_at timestamptz;
CREATE UNIQUE INDEX customer_email_live_uq ON customer (lower(email)) WHERE deleted_at IS NULL;

-- 2. Archive on delete, atomically
WITH gone AS (DELETE FROM invoice WHERE id = $1 RETURNING *)
INSERT INTO invoice_archive SELECT gone.*, now() FROM gone;

-- 3. Validity periods that can never overlap
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE product_price (
  product_id bigint NOT NULL REFERENCES product(id),
  price      numeric(10,2) NOT NULL,
  valid      daterange NOT NULL,
  EXCLUDE USING gist (product_id WITH =, valid WITH &&)
);
SELECT price FROM product_price WHERE product_id = $1 AND valid @> DATE '2024-03-11';`,
    },
  },

  examples: [
    {
      id: "soft-delete-reuse-email",
      title: "Soft delete with a partial unique index",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `ALTER TABLE customers ADD COLUMN deleted_at timestamptz;

-- Replace "email unique forever" with "email unique among live customers"
ALTER TABLE customers DROP CONSTRAINT customers_email_key;
CREATE UNIQUE INDEX customers_email_live_uq ON customers (lower(email)) WHERE deleted_at IS NULL;

CREATE VIEW live_customers AS SELECT * FROM customers WHERE deleted_at IS NULL;

-- Lena deletes her account, then signs up again later with the same email
UPDATE customers SET deleted_at = now() WHERE id = 12;
INSERT INTO customers (id, name, email, city, country, signup_date)
VALUES (13, 'Lena Fischer', 'lena@example.com', 'Hamburg', 'Germany', '2024-10-01');

SELECT c.id, c.city, c.deleted_at IS NOT NULL AS deleted,
       EXISTS (SELECT 1 FROM live_customers l WHERE l.id = c.id) AS visible_in_app
FROM customers c
WHERE c.email = 'lena@example.com'
ORDER BY c.id;`,
      explanation: "The original `UNIQUE (email)` would reject the second sign-up. The partial unique index only covers rows with `deleted_at IS NULL`, so the deleted row (id 12) no longer competes and the new account (id 13) is accepted. Indexing `lower(email)` also stops `Lena@Example.com` from creating a duplicate live account. The view is what the application should query: it shows only id 13.",
    },
    {
      id: "archive-on-delete",
      title: "Archive table filled by DELETE ... RETURNING",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE reviews_archive (
  LIKE reviews,
  archived_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id)
);

-- Customer 7 asks us to remove their reviews from the site but we must keep them for 1 year
WITH gone AS (
  DELETE FROM reviews WHERE customer_id = 7 RETURNING *
)
INSERT INTO reviews_archive
SELECT gone.*, now() FROM gone;

SELECT (SELECT count(*) FROM reviews)         AS live_reviews,
       (SELECT count(*) FROM reviews_archive) AS archived_reviews,
       (SELECT string_agg(id::text, ',' ORDER BY id) FROM reviews_archive) AS archived_ids;`,
      explanation: "The data-modifying CTE deletes and returns the rows, and the outer INSERT writes them to the archive in the same statement, so a crash cannot leave a review deleted but not archived. `LIKE reviews` copies the column definitions (and NOT NULL), but not foreign keys: archived rows must survive even if the product is later removed. The live table stays small and needs no `deleted_at` filters.",
    },
    {
      id: "generic-audit-trigger",
      title: "A generic audit trigger with jsonb diffs",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE audit_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  table_name text        NOT NULL,
  row_pk     text        NOT NULL,
  action     text        NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
  changed_by text        NOT NULL DEFAULT coalesce(current_setting('app.user_id', true), current_user),
  changed_at timestamptz NOT NULL DEFAULT now(),
  txid       bigint      NOT NULL DEFAULT txid_current(),
  old_row    jsonb,
  new_row    jsonb
);

CREATE FUNCTION audit_row() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO audit_log (table_name, row_pk, action, old_row, new_row)
  VALUES (TG_TABLE_NAME,
          CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END::text,
          TG_OP,
          CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END,
          CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END);
  RETURN NULL;  -- return value of AFTER row triggers is ignored
END $$;

CREATE TRIGGER products_audit
AFTER INSERT OR UPDATE OR DELETE ON products
FOR EACH ROW EXECUTE FUNCTION audit_row();

SELECT set_config('app.user_id', 'admin:ava', false);   -- the app sets this per transaction
UPDATE products SET price = 1799.00 WHERE id = 1;
UPDATE products SET stock = stock - 1, active = false WHERE id = 14;

-- Show only the columns that actually changed
SELECT a.id, a.row_pk, a.changed_by, k AS column_name,
       a.old_row -> k AS old_value, a.new_row -> k AS new_value
FROM audit_log a
CROSS JOIN LATERAL jsonb_object_keys(a.new_row) AS k
WHERE a.action = 'UPDATE' AND a.old_row -> k IS DISTINCT FROM a.new_row -> k
ORDER BY a.id, k;`,
      explanation: "One trigger function audits any table with an `id` column: `to_jsonb(OLD)` and `to_jsonb(NEW)` snapshot the whole row, and the final query diffs them key by key. Because the trigger runs in the writer's transaction, a rolled-back change leaves no audit row, and changes made by scripts or other services are captured too. `current_setting('app.user_id', true)` returns NULL instead of failing when the application did not set it, so the role name is the fallback.",
    },
    {
      id: "temporal-prices",
      title: "Real world: price history with non-overlapping periods",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `-- int4range(id, id, '[]') turns the id into a one-value range, so plain GiST can compare it;
-- in production use btree_gist and write "product_id WITH =".
CREATE TABLE product_prices (
  product_id integer       NOT NULL REFERENCES products(id),
  price      numeric(10,2) NOT NULL CHECK (price >= 0),
  valid      daterange     NOT NULL CHECK (NOT isempty(valid)),
  CONSTRAINT one_price_at_a_time
    EXCLUDE USING gist (int4range(product_id, product_id, '[]') WITH =, valid WITH &&)
);

INSERT INTO product_prices VALUES
  (1, 1999.00, '[2023-01-01,2024-01-01)'),
  (1, 1899.00, '[2024-01-01,)');

-- A price change on 2024-09-01: close the open period, open a new one (same transaction)
UPDATE product_prices SET valid = daterange(lower(valid), '2024-09-01')
WHERE product_id = 1 AND upper_inf(valid);
INSERT INTO product_prices VALUES (1, 1799.00, '[2024-09-01,)');

CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE; END $$;

-- Point-in-time query: list price on the day of each order, plus a rejected overlap
SELECT o.id AS order_id, o.ordered_at::text AS ordered_at, oi.unit_price, pp.price AS list_price,
       try_sql($q$INSERT INTO product_prices VALUES (1, 1.00, '[2024-06-01,2024-07-01)')$q$) AS overlapping_insert
FROM order_items oi
JOIN orders o ON o.id = oi.order_id
JOIN product_prices pp ON pp.product_id = oi.product_id AND pp.valid @> o.ordered_at
WHERE oi.product_id = 1
ORDER BY o.id;`,
      explanation: "Each price version owns a half-open date range. The exclusion constraint rejects any second row for the same product whose range overlaps (`23P01`), so the history can never contain two prices for one day. The change on 2024-09-01 closes the open period and opens a new one. `pp.valid @> o.ordered_at` picks the version valid on the order date: both 2024 orders were placed under the 1899.00 list price, and order 9 shows a 50.00 discount was given.",
    },
  ],

  visualization: {
    id: "db-transactions",
    caption: "Audit and archive writes are only trustworthy because they share the transaction of the change they record. Step through a transaction that commits and one that rolls back, and notice that a rolled-back UPDATE leaves no audit row either.",
  },

  internals: `**Soft delete under MVCC.** PostgreSQL already keeps old row versions until VACUUM removes them, but those are invisible to queries and cannot be restored by the application. A soft delete is an ordinary \`UPDATE\`: it writes a new tuple version, and because \`deleted_at\` is usually not indexed (except in partial index predicates), it can often be a HOT update. Rows that are soft-deleted stay in every non-partial index forever, which is why large soft-delete tables benefit from partial indexes \`WHERE deleted_at IS NULL\` and from a purge job.

**Partial unique indexes** are checked only for rows that satisfy the predicate at insert/update time. When a row's \`deleted_at\` changes from NULL to a timestamp, PostgreSQL removes nothing from the index immediately (the old tuple's entry stays until VACUUM), but uniqueness checks look at tuple visibility, so the dead entry no longer conflicts.

**Triggers and transactions.** Row-level \`AFTER\` triggers are queued and fire at the end of each statement, inside the same transaction. \`to_jsonb(OLD)\` serialises the row using each column's output function. The audit insert is WAL-logged with the original change and committed or rolled back atomically with it. \`txid_current()\` assigns a transaction id if the transaction has none yet, so all rows changed by one business operation can be grouped.

**Exclusion constraints** are enforced through a GiST index: on insert, PostgreSQL searches the index for an existing entry that satisfies *all* the listed operators (same product **and** overlapping range); finding one raises \`23P01 exclusion_violation\`. Concurrent inserts are handled like unique indexes, by waiting for the other transaction to finish before deciding.`,

  mistakes: [
    {
      title: "Keeping a plain UNIQUE constraint on a soft-deleted table",
      explanation: "After soft delete, the deleted row still holds the email, so the user can never sign up again and the support team ends up hard-deleting rows by hand. Make uniqueness conditional on being live.",
      wrong: { language: "sql", code: `ALTER TABLE users ADD COLUMN deleted_at timestamptz;
-- email stays UNIQUE across live and deleted rows` },
      right: { language: "sql", code: `ALTER TABLE users DROP CONSTRAINT users_email_key;
CREATE UNIQUE INDEX users_email_live_uq ON users (lower(email)) WHERE deleted_at IS NULL;` },
    },
    {
      title: "Relying on every query to remember the deleted filter",
      explanation: "A single report, ORM default scope bypass or ad-hoc query without `deleted_at IS NULL` silently includes deleted data. Give the application a relation that already filters (a view over the base table, or an RLS policy) and reserve the base table for admin and purge jobs.",
      wrong: { language: "sql", code: `SELECT count(*) FROM subscriptions WHERE plan = 'pro';  -- counts cancelled-and-deleted ones too` },
      right: { language: "sql", code: `CREATE VIEW active_subscriptions AS
  SELECT * FROM subscriptions_all WHERE deleted_at IS NULL;
SELECT count(*) FROM active_subscriptions WHERE plan = 'pro';` },
    },
    {
      title: "Treating soft delete as GDPR erasure",
      explanation: "A soft-deleted row (and its audit log entries, archive copies and search-index documents) still contains personal data. Erasure needs a hard delete or anonymisation of every copy, including `old_row`/`new_row` in audit logs, within the legal deadline. Design for it up front: keep personal data in few columns/tables so it can be scrubbed.",
    },
    {
      title: "Writing audit records from application code only",
      explanation: "Application-level audit logging misses migrations, psql sessions, batch jobs and other services, and can log a change whose transaction later rolls back. A trigger writes the record in the same transaction as the change, for every writer.",
    },
    {
      title: "Storing history with two date columns and no overlap check",
      explanation: "With `valid_from`/`valid_to` columns and no constraint, two concurrent price changes can produce overlapping periods, and a point-in-time join then returns two rows per order line, doubling revenue in reports. Use a range type with an exclusion constraint.",
      wrong: { language: "sql", code: `CREATE TABLE price (product_id bigint, price numeric, valid_from date, valid_to date);` },
      right: { language: "sql", code: `CREATE TABLE price (
  product_id bigint NOT NULL, price numeric NOT NULL, valid daterange NOT NULL,
  EXCLUDE USING gist (product_id WITH =, valid WITH &&)  -- needs btree_gist
);` },
    },
  ],

  bestPractices: [
    "Decide per entity: lifecycle status, soft delete, archive or hard delete. Do not add `deleted_at` to every table by reflex.",
    "Pair soft delete with partial unique indexes, a live-rows view (or RLS policy), and a purge job with a documented retention period.",
    "Model state changes (cancelled, suspended) as a status column, not as deletion.",
    "Write audit logs with triggers in the same transaction, make them append-only for the application role, and capture the end user via a transaction-local setting.",
    "Store validity periods as range types with an exclusion constraint; use half-open `[from, to)` ranges so adjacent periods do not overlap.",
    "Keep personal data concentrated so erasure requests can be served, and include audit logs and archives in the erasure process.",
    "Partition large audit and history tables by time so retention is a cheap `DROP`/`DETACH PARTITION`.",
  ],

  interview: [
    {
      question: "What are the downsides of soft delete, and how do you mitigate them?",
      answer: "Every query must exclude deleted rows; uniqueness constraints must ignore them; foreign keys still accept references to deleted parents; tables and indexes keep growing; and the data is not actually erased for privacy purposes. Mitigations: a live-rows view or RLS policy as the application's only entry point, partial unique indexes `WHERE deleted_at IS NULL`, explicit cascade rules for children (soft-delete them in the same transaction or block new references), a purge job with retention, and hard delete/anonymisation for personal data. If the application never needs to read deleted rows, an archive table is usually simpler.",
      level: "intermediate",
    },
    {
      question: "How would you implement an audit log that captures the end user, not just the database role?",
      answer: "The application sets a transaction-local setting at the start of each transaction, e.g. `SET LOCAL app.user_id = '42'` (or `set_config('app.user_id', '42', true)`). An AFTER row trigger on each audited table inserts into an append-only `audit_log` with `current_setting('app.user_id', true)`, the operation, `to_jsonb(OLD)`/`to_jsonb(NEW)`, `now()` and `txid_current()`. `SET LOCAL` is scoped to the transaction, so it is safe with connection pools in transaction mode. The application role gets INSERT only (via the trigger, which can be SECURITY DEFINER) and no UPDATE/DELETE on the log.",
      level: "advanced",
    },
    {
      question: "How do you guarantee that a product never has two prices on the same day in a price-history table?",
      answer: "Store the validity as a `daterange` and add `EXCLUDE USING gist (product_id WITH =, valid WITH &&)` (with the `btree_gist` extension for the `=` on a scalar). The database then rejects any overlapping period, including from concurrent transactions. Changing a price closes the current range and inserts a new one in one transaction. PostgreSQL 18 also supports `PRIMARY KEY (product_id, valid WITHOUT OVERLAPS)` for the same rule.",
      level: "advanced",
    },
    {
      question: "What is the difference between valid time and transaction time?",
      answer: "Valid time is when a fact was true in the modelled world (an address effective from 1 May). Transaction time is when the fact was recorded in the database (entered on 3 May, corrected on 10 May). A bitemporal table stores both, so you can reproduce what a report would have shown at any past moment even after corrections, which audit-heavy domains (finance, insurance, healthcare) require.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "archive-cancelled-orders",
      title: "Archive cancelled orders and their lines atomically",
      difficulty: "medium",
      language: "sql",
      prompt: `The shop wants cancelled orders out of the live \`orders\` table but kept in \`orders_archive\` (with an \`archived_at\` column) and their lines in \`order_items_archive\`. The starter creates the archive tables but only *copies* the data.

Change the data movement so cancelled orders are **deleted** from \`orders\` (their lines go with them via \`ON DELETE CASCADE\`) and both archives are filled, all in **one statement**. Keep the final verification query unchanged. Expected: 18 live orders, 2 archived orders, 2 archived items, 32 live items.`,
      requirements: ["Use DELETE ... RETURNING inside a data-modifying CTE", "Archive the order lines of exactly the deleted orders", "Do everything in a single statement"],
      starter: `CREATE TABLE orders_archive (LIKE orders, archived_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE order_items_archive (LIKE order_items);

INSERT INTO orders_archive SELECT o.*, now() FROM orders o WHERE o.status = 'cancelled';
INSERT INTO order_items_archive
SELECT oi.* FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.status = 'cancelled';

SELECT (SELECT count(*) FROM orders)              AS live_orders,
       (SELECT count(*) FROM orders_archive)      AS archived_orders,
       (SELECT count(*) FROM order_items_archive) AS archived_items,
       (SELECT count(*) FROM order_items)         AS live_items;`,
      hints: [
        "Start with `WITH gone AS (DELETE FROM orders WHERE status = 'cancelled' RETURNING *)`.",
        "Add a second CTE that inserts into `order_items_archive` the lines whose `order_id IN (SELECT id FROM gone)`; all parts of one statement see the same snapshot, so the lines are still visible.",
        "Finish with `INSERT INTO orders_archive SELECT gone.*, now() FROM gone`.",
      ],
      tests: [
        { description: "cancelled orders moved, lines archived", expected: [{ live_orders: 18, archived_orders: 2, archived_items: 2, live_items: 32 }] },
        { description: "nothing else deleted", hidden: true, expected: [{ live_orders: 18, archived_orders: 2, archived_items: 2, live_items: 32 }] },
      ],
      solution: `CREATE TABLE orders_archive (LIKE orders, archived_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE order_items_archive (LIKE order_items);

WITH gone AS (
  DELETE FROM orders WHERE status = 'cancelled' RETURNING *
), lines AS (
  INSERT INTO order_items_archive
  SELECT oi.* FROM order_items oi WHERE oi.order_id IN (SELECT id FROM gone)
)
INSERT INTO orders_archive SELECT gone.*, now() FROM gone;

SELECT (SELECT count(*) FROM orders)              AS live_orders,
       (SELECT count(*) FROM orders_archive)      AS archived_orders,
       (SELECT count(*) FROM order_items_archive) AS archived_items,
       (SELECT count(*) FROM order_items)         AS live_items;`,
      explanation: "All sub-statements of a `WITH` run against the same snapshot, so the `lines` CTE still sees the order items even though the `DELETE` (and its cascade) removes them. Because it is one statement, it is atomic even without an explicit transaction: either both archives are filled and the live rows removed, or nothing happens. Orders 7 and 19 (one line each) move to the archive.",
    },
    {
      kind: "code",
      id: "point-in-time-discount",
      title: "Discount versus the list price on the order date",
      difficulty: "hard",
      language: "sql",
      prompt: `The starter creates a \`product_prices\` history for **Laptop Air 13** (product 2): 1199.00 until 2024-07-01, then 1179.00. The report should show, for every order line of product 2, the **list price valid on the order date** and the discount given (\`list_price - unit_price\`).

The starter joins on the *current* price, so old orders look discounted. Fix the join. Return \`order_id\`, \`ordered_at\` (as text), \`unit_price\`, \`list_price\`, \`discount\`, ordered by \`order_id\`.`,
      requirements: ["Keep the history table and data from the starter", "Match the price whose range contains the order date", "Cast ordered_at to text and order by order_id"],
      starter: `CREATE TABLE product_prices (
  product_id integer       NOT NULL REFERENCES products(id),
  price      numeric(10,2) NOT NULL,
  valid      daterange     NOT NULL,
  EXCLUDE USING gist (int4range(product_id, product_id, '[]') WITH =, valid WITH &&)
);
INSERT INTO product_prices VALUES
  (2, 1199.00, '[2023-06-01,2024-07-01)'),
  (2, 1179.00, '[2024-07-01,)');

SELECT o.id AS order_id, o.ordered_at::text AS ordered_at, oi.unit_price,
       pp.price AS list_price, pp.price - oi.unit_price AS discount
FROM order_items oi
JOIN orders o ON o.id = oi.order_id
JOIN product_prices pp ON pp.product_id = oi.product_id AND upper_inf(pp.valid)
WHERE oi.product_id = 2
ORDER BY o.id;`,
      hints: [
        "`upper_inf(pp.valid)` always picks the open-ended (current) price.",
        "Replace it with a containment test between the range and the order's date: `pp.valid @> o.ordered_at`.",
      ],
      tests: [
        {
          description: "list price comes from the period containing the order date",
          orderMatters: true,
          expected: [
            { order_id: 6, ordered_at: "2024-03-11", unit_price: 1199, list_price: 1199, discount: 0 },
            { order_id: 15, ordered_at: "2024-07-19", unit_price: 1149, list_price: 1179, discount: 30 },
          ],
        },
        {
          description: "each order line matches exactly one price version",
          hidden: true,
          orderMatters: true,
          expected: [
            { order_id: 6, ordered_at: "2024-03-11", unit_price: 1199, list_price: 1199, discount: 0 },
            { order_id: 15, ordered_at: "2024-07-19", unit_price: 1149, list_price: 1179, discount: 30 },
          ],
        },
      ],
      solution: `CREATE TABLE product_prices (
  product_id integer       NOT NULL REFERENCES products(id),
  price      numeric(10,2) NOT NULL,
  valid      daterange     NOT NULL,
  EXCLUDE USING gist (int4range(product_id, product_id, '[]') WITH =, valid WITH &&)
);
INSERT INTO product_prices VALUES
  (2, 1199.00, '[2023-06-01,2024-07-01)'),
  (2, 1179.00, '[2024-07-01,)');

SELECT o.id AS order_id, o.ordered_at::text AS ordered_at, oi.unit_price,
       pp.price AS list_price, pp.price - oi.unit_price AS discount
FROM order_items oi
JOIN orders o ON o.id = oi.order_id
JOIN product_prices pp ON pp.product_id = oi.product_id AND pp.valid @> o.ordered_at
WHERE oi.product_id = 2
ORDER BY o.id;`,
      explanation: "`@>` (contains) matches each order to the single price version whose half-open range includes the order date. Order 6 (March) was sold at the 1199.00 list price; order 15 (July) was sold at 1149.00 when the list price was 1179.00, a 30.00 discount. The exclusion constraint guarantees at most one matching version, so the join can never duplicate order lines.",
    },
    {
      kind: "self-check",
      id: "saas-deletion-policy",
      title: "Design deletion, audit and erasure for a project-management SaaS",
      difficulty: "expert",
      language: "sql",
      prompt: `A project-management SaaS has \`users\`, \`projects\`, \`tasks\` and \`comments\`. Requirements:

- Deleted projects (with their tasks and comments) can be restored from a trash for 30 days, then are gone.
- Every change to a task's \`status\`, \`assignee_id\` or \`due_date\` must be auditable for 2 years, including which end user made it.
- A user who closes their account can request erasure; their personal data must be removed within 30 days, but other users' projects must keep working.

Write the DDL and the key SQL (trash, restore, purge, audit trigger, erasure).`,
      requirements: ["Choose soft delete / archive / hard delete per entity and justify it", "Show partial unique indexes and a live-rows access path", "Show an audit trigger capturing the end user and an erasure procedure that also covers audit data"],
      hints: [
        "Trash with restore is a good fit for soft delete on `projects`; tasks and comments can inherit visibility from their project rather than each getting `deleted_at`.",
        "Pass the end user with `SET LOCAL app.user_id` and read it in the trigger; partition the audit table by month for the 2-year retention.",
        "Erasure: anonymise the user row (or delete it and set `author_id` to a tombstone user) and scrub their values from audit jsonb.",
      ],
      checklist: [
        "`projects.deleted_at` plus a view or RLS policy that hides deleted projects and their tasks/comments",
        "Partial unique index for any name/slug that must be unique among live rows (e.g. `(workspace_id, lower(slug)) WHERE deleted_at IS NULL`)",
        "A purge job deletes projects with `deleted_at < now() - interval '30 days'`, cascading to tasks and comments",
        "An AFTER UPDATE trigger on tasks writes old/new values of the audited columns with `current_setting('app.user_id', true)`",
        "The audit table is append-only for the application role and partitioned (or otherwise pruned) for 2-year retention",
        "Erasure anonymises or removes the user's personal data everywhere it is copied, including audit rows, while keeping foreign keys valid (tombstone user or SET NULL)",
      ],
      solution: `CREATE TABLE users (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email      text,
  name       text,
  erased_at  timestamptz,
  CHECK (erased_at IS NULL OR (email IS NULL AND name IS NULL))
);
CREATE UNIQUE INDEX users_email_uq ON users (lower(email)) WHERE email IS NOT NULL;

CREATE TABLE projects (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  workspace_id bigint NOT NULL,
  slug         text   NOT NULL,
  owner_id     bigint REFERENCES users(id) ON DELETE SET NULL,
  deleted_at   timestamptz
);
CREATE UNIQUE INDEX projects_slug_live_uq ON projects (workspace_id, lower(slug)) WHERE deleted_at IS NULL;

CREATE TABLE tasks (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_id  bigint NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  status      text   NOT NULL,
  assignee_id bigint REFERENCES users(id) ON DELETE SET NULL,
  due_date    date
);
CREATE TABLE comments (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  task_id   bigint NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  author_id bigint REFERENCES users(id) ON DELETE SET NULL,
  body      text NOT NULL
);

-- Live access path (application queries only these)
CREATE VIEW live_projects AS SELECT * FROM projects WHERE deleted_at IS NULL;
CREATE VIEW live_tasks AS
  SELECT t.* FROM tasks t JOIN projects p ON p.id = t.project_id WHERE p.deleted_at IS NULL;

-- Trash / restore / purge
UPDATE projects SET deleted_at = now() WHERE id = $1;
UPDATE projects SET deleted_at = NULL  WHERE id = $1;   -- fails on slug clash: user must rename
DELETE FROM projects WHERE deleted_at < now() - interval '30 days';  -- cascades

-- Audit
CREATE TABLE task_audit (
  task_id    bigint      NOT NULL,
  changed_by bigint,
  changed_at timestamptz NOT NULL DEFAULT now(),
  old_values jsonb       NOT NULL,
  new_values jsonb       NOT NULL
) PARTITION BY RANGE (changed_at);
-- monthly partitions created ahead by a job; old ones detached and dropped after 2 years

CREATE FUNCTION audit_task() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF (OLD.status, OLD.assignee_id, OLD.due_date) IS DISTINCT FROM (NEW.status, NEW.assignee_id, NEW.due_date) THEN
    INSERT INTO task_audit (task_id, changed_by, old_values, new_values)
    VALUES (NEW.id, current_setting('app.user_id', true)::bigint,
            jsonb_build_object('status', OLD.status, 'assignee_id', OLD.assignee_id, 'due_date', OLD.due_date),
            jsonb_build_object('status', NEW.status, 'assignee_id', NEW.assignee_id, 'due_date', NEW.due_date));
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER tasks_audit AFTER UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION audit_task();
REVOKE UPDATE, DELETE ON task_audit FROM app_role;

-- Erasure (one transaction)
BEGIN;
UPDATE users SET email = NULL, name = NULL, erased_at = now() WHERE id = $1;
UPDATE comments SET body = '[removed]' WHERE author_id = $1;
UPDATE task_audit SET changed_by = NULL WHERE changed_by = $1;   -- run as owner, not app_role
COMMIT;`,
      explanation: "Projects get soft delete because users expect a trash with restore; tasks and comments inherit visibility through the project, so only one `deleted_at` must be maintained and the purge cascades. The slug index is partial so a trashed project's slug can be reused. The audit trigger records only meaningful changes with the end user from a transaction-local setting, into a time-partitioned append-only table whose retention is a partition drop. Erasure anonymises the user row in place (keeping foreign keys valid), scrubs free text they authored and removes their id from the audit trail, which a soft delete alone would never achieve.",
    },
  ],

  quiz: [
    {
      id: "q-partial-unique",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Users are soft-deleted with `deleted_at`. A deleted user tries to sign up again with the same email and gets a unique violation. What is the right fix?",
      options: [
        "Hard-delete the old row whenever this happens",
        "Replace the UNIQUE constraint with a unique index `... WHERE deleted_at IS NULL`",
        "Append a random suffix to the old row's email on delete",
        "Drop the uniqueness rule entirely",
      ],
      answer: 1,
      optionNotes: ["That defeats the purpose of soft delete (restorability) and is easy to forget.", null, "Works but corrupts the stored data and breaks restore; a partial index expresses the rule directly.", "Then two live accounts could share an email."],
      explanation: "A partial unique index enforces uniqueness only among live rows, which is exactly the business rule.",
    },
    {
      id: "q-audit-rollback",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "If a transaction updates a row (firing an AFTER UPDATE audit trigger) and then rolls back, the audit row remains in the audit table.",
      answer: false,
      explanation: "The trigger's insert is part of the same transaction, so it is rolled back too. The audit log records exactly the changes that committed.",
    },
    {
      id: "q-exclusion-overlap",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`product_prices` has `EXCLUDE USING gist (product_id WITH =, valid WITH &&)` and contains `(1, '[2024-01-01,2024-06-01)')`. Which insert for product 1 succeeds?",
      options: ["`'[2024-05-31,2024-12-31)'`", "`'[2024-06-01,2024-12-31)'`", "`'[2023-12-01,2024-01-02)'`", "`'[2024-01-01,)'`"],
      answer: 1,
      explanation: "Ranges are half-open: `[2024-01-01,2024-06-01)` ends just before 1 June, so a period starting on 2024-06-01 is adjacent, not overlapping. All the others share at least one day with the existing period.",
    },
    {
      id: "q-erasure",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A user requests erasure of their personal data. The users table uses soft delete and has an audit trigger. Which places must the erasure process handle?",
      options: ["The users row (hard delete or anonymise)", "Old/new values in the audit log", "Archive tables and exported copies", "Nothing: setting `deleted_at` is enough"],
      answers: [0, 1, 2],
      explanation: "Personal data must be removed from every copy the system keeps: the row itself, audit snapshots that contain it, and archives. Soft delete only hides the row.",
    },
    {
      id: "q-snapshot-cte",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the atomic archive statement: `WITH gone AS (DELETE FROM invoices WHERE paid_at < '2020-01-01' ________ *) INSERT INTO invoices_archive SELECT * FROM gone;`",
      accepted: ["RETURNING", "returning"],
      explanation: "`RETURNING *` makes the DELETE produce the removed rows so the outer INSERT can write them to the archive in the same statement.",
    },
  ],

  recap: [
    "Soft delete, archive tables and hard delete answer different needs: restore, retention, and erasure.",
    "Soft delete needs partial unique indexes, a live-rows view or RLS policy, explicit child-row semantics and a purge job.",
    "`DELETE ... RETURNING` inside a CTE moves rows to an archive atomically.",
    "Trigger-based audit logs capture every writer inside the same transaction; pass the end user with `SET LOCAL`.",
    "Temporal tables store validity ranges; an exclusion constraint prevents overlaps and `@>` answers point-in-time questions.",
    "Privacy erasure must reach every copy, including audit logs and archives.",
  ],

  flashcards: [
    { id: "fc-partial-uq", kind: "syntax", front: "Unique email among non-deleted users?", back: "`CREATE UNIQUE INDEX ON users (lower(email)) WHERE deleted_at IS NULL;`" },
    { id: "fc-archive", kind: "syntax", front: "Move rows to an archive atomically?", back: "`WITH gone AS (DELETE FROM t WHERE ... RETURNING *) INSERT INTO t_archive SELECT * FROM gone;`" },
    { id: "fc-audit-user", kind: "concept", front: "How does an audit trigger know the end user?", back: "The app runs `SET LOCAL app.user_id = '...'` per transaction; the trigger reads `current_setting('app.user_id', true)`." },
    { id: "fc-temporal", kind: "definition", front: "Exclusion constraint for non-overlapping validity periods?", back: "`EXCLUDE USING gist (product_id WITH =, valid WITH &&)` with `btree_gist`; PG 18 also offers `WITHOUT OVERLAPS`." },
    { id: "fc-bitemporal", kind: "definition", front: "Bitemporal table?", back: "Stores both valid time (when the fact was true) and transaction time (when it was recorded)." },
  ],

  references: [
    { label: "PostgreSQL: Partial Indexes", url: "https://www.postgresql.org/docs/current/indexes-partial.html" },
    { label: "PostgreSQL: Data-Modifying Statements in WITH", url: "https://www.postgresql.org/docs/current/queries-with.html#QUERIES-WITH-MODIFYING" },
    { label: "PostgreSQL: Trigger Functions (PL/pgSQL)", url: "https://www.postgresql.org/docs/current/plpgsql-trigger.html" },
    { label: "PostgreSQL: Range Types and Exclusion Constraints", url: "https://www.postgresql.org/docs/current/rangetypes.html" },
    { label: "PostgreSQL: Row Security Policies", url: "https://www.postgresql.org/docs/current/ddl-rowsecurity.html" },
  ],
};

export default softDeletesAuditAndHistory;
