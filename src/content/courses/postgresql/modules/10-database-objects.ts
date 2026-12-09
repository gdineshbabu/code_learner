import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Views and materialized views                                      */
/* -------------------------------------------------------------------------- */

const viewsAndMaterializedViews: Lesson = {
  slug: "views-and-materialized-views",
  title: "Views and Materialized Views",
  level: "advanced",
  minutes: 40,
  summary: "Package queries as named, reusable relations: plain views that are expanded on every query, updatable views with CHECK OPTION, security options, and materialized views that store results until refreshed.",
  objectives: [
    "Create views and explain how the rewriter expands them into the outer query",
    "Write through updatable views and protect them with WITH CHECK OPTION",
    "Use security_barrier and security_invoker views to expose data safely",
    "Choose between a view, a materialized view and a summary table, and refresh materialized views correctly",
  ],
  keyConcepts: ["View", "Query rewriter", "Updatable view", "WITH CHECK OPTION", "security_barrier", "security_invoker", "Materialized view", "REFRESH MATERIALIZED VIEW", "CONCURRENTLY", "Staleness"],

  what: `A **view** is a stored \`SELECT\` statement with a name. You query it like a table (\`SELECT * FROM active_products\`), but it holds no data: every time you use it, PostgreSQL substitutes the view's definition into your query.

A **materialized view** also stores a query, but it **runs it once and saves the result rows on disk**, like a table. Reads are fast because nothing is recomputed, but the data is a snapshot: it only changes when you run \`REFRESH MATERIALIZED VIEW\`.

Both are *database objects*: they live in a schema, have owners and privileges, and appear in the catalog (\`pg_views\`, \`pg_matviews\`).`,

  why: `Real applications repeat the same joins and filters in many places: "active products with their category", "revenue per customer excluding cancelled orders". Copy-pasting that SQL into every report and service means that when the definition of "revenue" changes, some copies are missed.

- **Views** give one authoritative definition, hide schema complexity from consumers (BI tools, analysts, other services), and let you grant access to a subset of columns or rows without exposing the base table.
- **Materialized views** solve a different problem: an expensive aggregate (dashboard totals over millions of rows) that many users request but that may be a few minutes stale. Computing it once per refresh instead of once per page view can turn a 3-second query into a 3-millisecond one.`,

  how: `**Views.** \`CREATE VIEW\` stores the parsed query tree in the catalog (as an \`_RETURN\` rule in \`pg_rewrite\`). When a query references the view, the **rewriter** replaces the view reference with its definition *before planning*. The planner therefore sees one combined query and can push your filters into the view, use indexes on the base tables and eliminate unneeded work. A view adds essentially no runtime cost.

**Simple views are updatable.** If a view selects from exactly one table without aggregates, DISTINCT, GROUP BY, set operations or window functions, PostgreSQL automatically translates \`INSERT\`, \`UPDATE\` and \`DELETE\` on the view into operations on the base table. \`WITH CHECK OPTION\` rejects writes that would produce rows the view cannot see.

**Materialized views.** \`CREATE MATERIALIZED VIEW\` executes the query and writes the result into a heap like a table, which can be indexed. \`REFRESH MATERIALIZED VIEW\` re-runs the query and swaps in the new contents (taking an ACCESS EXCLUSIVE lock that blocks readers). With \`CONCURRENTLY\` it computes the new result into a temporary table, diffs it against the old one using a **unique index**, and applies only the changes, so readers are not blocked.`,

  subtopics: [
    {
      title: "Creating views and how the rewriter expands them",
      body: `Because a view is expanded into the outer query, filtering a view is as efficient as filtering the underlying query directly. Run the example below: the plan for \`WHERE id = 3\` shows an **Index Scan on customers_pkey** inside the aggregate, proving the filter was pushed down into the view's definition rather than computing every customer's count first.

Views can be built on other views. Keep chains shallow: deeply nested views are hard to reason about and can hide expensive joins that callers do not know they are paying for.`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE VIEW customer_order_counts AS
SELECT c.id, c.name, count(o.id) AS order_count
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id, c.name;

EXPLAIN SELECT * FROM customer_order_counts WHERE id = 3;`,
      },
    },
    {
      title: "Updatable views and WITH CHECK OPTION",
      body: `A view over one table with plain column references is **automatically updatable**. Writes go straight to the base table. Columns computed by expressions are read-only, and more complex views (joins, aggregates) can be made writable with \`INSTEAD OF\` triggers.

Without a check option, you can update a row *out of* the view: \`UPDATE low_stock SET stock = 500\` succeeds and the row simply disappears from the view. \`WITH CHECK OPTION\` (\`LOCAL\` or the default \`CASCADED\`, which also checks underlying views) raises \`new row violates check option for view\` instead. Use it when a view is the write API for a restricted subset of rows, for example per-tenant views.`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE VIEW low_stock AS
SELECT id, name, stock FROM products
WHERE stock < 10
WITH CHECK OPTION;

UPDATE low_stock SET stock = 5 WHERE id = 8;      -- allowed: still < 10
-- UPDATE low_stock SET stock = 50 WHERE id = 8;  -- error: violates check option

SELECT id, name, stock FROM low_stock ORDER BY id;`,
      },
    },
    {
      title: "Views as a security boundary: security_barrier and security_invoker",
      body: `Granting \`SELECT\` on a view but not on its base table is a classic way to expose only some columns or rows. Two options make this robust:

- **security_barrier**: without it, the planner may evaluate a cheap user-supplied function from the outer query *before* the view's own WHERE clause, and a malicious function could \`RAISE NOTICE\` the values of rows the view should hide. \`WITH (security_barrier)\` forces the view's conditions to be applied first (only *leakproof* functions may be pushed down).
- **security_invoker** (PostgreSQL 15+): by default, base tables are accessed with the **view owner's** privileges, and row-level security policies are checked against the owner. With \`WITH (security_invoker = true)\` they are checked against the **querying user**, which is what you want when combining views with row-level security.`,
      code: {
        language: "sql",
        code: `CREATE VIEW uk_customers WITH (security_barrier, security_invoker = true) AS
SELECT id, name, city            -- email deliberately not exposed
FROM customers
WHERE country = 'UK';

GRANT SELECT ON uk_customers TO support_agent;  -- no grant on customers itself`,
      },
    },
    {
      title: "CREATE OR REPLACE VIEW and its limits",
      body: `\`CREATE OR REPLACE VIEW\` can change the query, but the new definition must keep **the same columns, in the same order, with the same types**; it may only append new columns at the end. Renaming, removing or retyping a column requires \`DROP VIEW\` and \`CREATE VIEW\`, and dropping fails if other views depend on it unless you use \`CASCADE\` (which drops the dependants too). Also, \`SELECT *\` in a view is expanded to a fixed column list at creation time: columns added to the base table later do **not** appear in the view.

Since PostgreSQL DDL is transactional, wrap the drop-and-recreate of a view chain in one transaction so readers never see it missing.`,
    },
    {
      title: "Materialized views, refresh and CONCURRENTLY",
      body: `A materialized view is a cache you control. Refresh strategies:

| Strategy | How | Trade-off |
|---|---|---|
| Scheduled | \`REFRESH\` every N minutes from cron / pg_cron | Simple; data up to N minutes stale |
| After batch loads | Refresh at the end of an ETL job | Fresh after each load |
| Concurrent | \`REFRESH MATERIALIZED VIEW CONCURRENTLY\` | Readers not blocked; needs a UNIQUE index covering all rows; slower if most rows change |

A plain refresh takes an **ACCESS EXCLUSIVE** lock, so every \`SELECT\` on the view waits until it finishes. \`CONCURRENTLY\` only takes an EXCLUSIVE lock (reads allowed) but requires a unique index (without a WHERE clause) on the view. PostgreSQL has **no incremental refresh**: every refresh re-runs the whole query. If you need always-fresh aggregates, maintain a summary table with triggers or application code (see the Database Design module).`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE MATERIALIZED VIEW product_sales AS
SELECT p.id, p.name, coalesce(sum(oi.quantity), 0) AS units
FROM products p
LEFT JOIN order_items oi ON oi.product_id = p.id
GROUP BY p.id, p.name;

CREATE UNIQUE INDEX product_sales_id ON product_sales (id); -- enables CONCURRENTLY

INSERT INTO order_items VALUES (20, 4, 5, 39.50);  -- a new sale
SELECT units AS before_refresh FROM product_sales WHERE id = 4;  -- still 6

REFRESH MATERIALIZED VIEW CONCURRENTLY product_sales;
SELECT units AS after_refresh FROM product_sales WHERE id = 4;   -- 11`,
      },
    },
  ],

  syntax: {
    body: "View and materialized view DDL:",
    code: {
      language: "sql",
      code: `CREATE [OR REPLACE] [TEMP] VIEW name [(col, ...)]
  [WITH (security_barrier, security_invoker = true)]
AS select_query
[WITH [CASCADED | LOCAL] CHECK OPTION];

CREATE MATERIALIZED VIEW name AS select_query [WITH [NO] DATA];
CREATE UNIQUE INDEX ON name (key_col);
REFRESH MATERIALIZED VIEW [CONCURRENTLY] name [WITH [NO] DATA];

DROP VIEW [IF EXISTS] name [CASCADE];
DROP MATERIALIZED VIEW [IF EXISTS] name;`,
    },
  },

  examples: [
    {
      id: "simple-view",
      title: "A view as a reusable definition",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `CREATE VIEW product_catalog AS
SELECT p.id, p.name, c.name AS category, p.price, p.stock > 0 AS in_stock
FROM products p
JOIN categories c ON c.id = p.category_id
WHERE p.active;

SELECT name, category, price
FROM product_catalog
WHERE in_stock AND price < 50
ORDER BY price;`,
      explanation: "Callers no longer need to know about the join to categories, the `active` flag or how 'in stock' is defined. If the definition changes (say, stock reserved for pending orders), only the view changes. The outer WHERE is merged with the view's WHERE during planning.",
    },
    {
      id: "check-option-error",
      title: "WITH CHECK OPTION rejects rows that would leave the view",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE VIEW cheap_products AS
SELECT id, name, price FROM products WHERE price < 100
WITH CHECK OPTION;

-- Moving a product out of the view's range fails:
UPDATE cheap_products SET price = 150 WHERE id = 9;`,
      explanation: "The update would produce a row with price 150, which the view cannot see, so PostgreSQL raises `new row violates check option for view \"cheap_products\"`. Without the check option the update would succeed and the row would silently vanish from the view, a confusing outcome for an API built on the view.",
    },
    {
      id: "view-columns-frozen",
      title: "SELECT * in a view is frozen at creation time",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE VIEW all_categories AS SELECT * FROM categories;
ALTER TABLE categories ADD COLUMN slug text;

SELECT column_name
FROM information_schema.columns
WHERE table_name = 'all_categories'
ORDER BY ordinal_position;`,
      explanation: "The view still has only `id`, `name` and `parent_id`. PostgreSQL expanded `*` into an explicit column list when the view was created. To include `slug`, recreate the view (CREATE OR REPLACE may append the new column at the end). Prefer explicit column lists in views so their shape is obvious.",
    },
    {
      id: "matview-dashboard",
      title: "Materialized view for a dashboard",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE MATERIALIZED VIEW monthly_revenue AS
SELECT date_trunc('month', o.ordered_at)::date AS month,
       count(DISTINCT o.id)                   AS orders,
       sum(oi.quantity * oi.unit_price)       AS revenue
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
WHERE o.status <> 'cancelled'
GROUP BY 1;

CREATE UNIQUE INDEX monthly_revenue_month ON monthly_revenue (month);

SELECT month::text AS month, orders, revenue
FROM monthly_revenue
ORDER BY month;`,
      explanation: "The dashboard reads 9 precomputed rows instead of joining and aggregating every order on each page load. The unique index on `month` allows `REFRESH MATERIALIZED VIEW CONCURRENTLY monthly_revenue` from a scheduled job (for example every 10 minutes with pg_cron) without blocking dashboard readers.",
    },
    {
      id: "reporting-schema",
      title: "Real-world: a read-only reporting interface",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `CREATE SCHEMA IF NOT EXISTS reporting;

CREATE OR REPLACE VIEW reporting.orders AS
SELECT o.id, o.status, o.ordered_at, c.country, c.tier,
       (SELECT sum(quantity * unit_price) FROM order_items WHERE order_id = o.id) AS total
FROM orders o
JOIN customers c ON c.id = o.customer_id;     -- no names or emails exposed

-- In production: GRANT USAGE ON SCHEMA reporting TO bi_tool;
--                GRANT SELECT ON ALL TABLES IN SCHEMA reporting TO bi_tool;

SELECT country, count(*) AS orders, sum(total) AS revenue
FROM reporting.orders
WHERE status <> 'cancelled'
GROUP BY country
ORDER BY revenue DESC;`,
      explanation: "Analytics tools get a stable, documented interface that excludes personal data (names, emails). The base tables can be refactored as long as the views keep their columns. This is a common pattern for giving BI tools, data warehouses or partner teams access without coupling them to internal schema details.",
    },
  ],

  internals: `### Views are rules

A view is an empty relation (\`relkind = 'v'\` in \`pg_class\`) plus an \`ON SELECT DO INSTEAD\` rule named \`_RETURN\` in \`pg_rewrite\`. The **rewriter**, which runs between parse analysis and planning, replaces each range-table entry that refers to the view with a subquery containing the stored query tree. The planner then **flattens** that subquery when possible, which is why filters and joins on views optimise just like hand-written SQL. \`pg_get_viewdef('view_name')\` prints the stored definition.

Because the stored tree references columns by number, renaming a base-table column is reflected automatically in the view, but dropping a column used by a view is refused (dependency tracking in \`pg_depend\`).

### Auto-updatable views

For a simple view, the rewriter converts \`UPDATE view\` into \`UPDATE base_table\` with the view's WHERE added as an extra condition. CHECK OPTION adds a check on the new row after the write.

### Materialized views

A materialized view (\`relkind = 'm'\`) has a real heap file, statistics and indexes. \`REFRESH\` builds a new heap and swaps the relfilenode. \`REFRESH … CONCURRENTLY\` instead fills a temporary table, then runs a full outer join between old and new contents on the unique index to compute inserts, updates and deletes, and applies them with normal row operations (generating dead tuples that VACUUM later cleans up).`,

  mistakes: [
    {
      title: "Expecting a materialized view to update itself",
      explanation: "Materialized views never refresh automatically. Without a scheduled REFRESH, dashboards quietly show data from the day the view was created.",
      wrong: { language: "sql", code: `CREATE MATERIALIZED VIEW daily_sales AS SELECT ...;\n-- ...months later, still the original numbers` },
      right: { language: "sql", code: `-- With the pg_cron extension (or an external scheduler):\nSELECT cron.schedule('refresh-daily-sales', '*/10 * * * *',\n  'REFRESH MATERIALIZED VIEW CONCURRENTLY daily_sales');` },
    },
    {
      title: "REFRESH CONCURRENTLY without a unique index",
      explanation: "CONCURRENTLY needs a unique index without a WHERE clause on the materialized view to match old and new rows. Without one, PostgreSQL raises `cannot refresh materialized view concurrently` with a hint to create a unique index.",
      wrong: { language: "sql", code: `CREATE MATERIALIZED VIEW mv AS SELECT customer_id, count(*) AS n FROM orders GROUP BY 1;\nREFRESH MATERIALIZED VIEW CONCURRENTLY mv;  -- error` },
      right: { language: "sql", code: `CREATE UNIQUE INDEX mv_customer ON mv (customer_id);\nREFRESH MATERIALIZED VIEW CONCURRENTLY mv;` },
    },
    {
      title: "Using views as a performance optimisation",
      explanation: "A plain view stores no data; it is exactly as fast as the query it contains. Wrapping a slow query in a view does not make it faster. Use indexes, rewrite the query, or materialize it.",
    },
    {
      title: "Stacking views many levels deep",
      explanation: "A view on a view on a view hides joins and aggregates. Callers filtering a top-level view may unknowingly join ten tables. Keep view hierarchies shallow and document what each view costs.",
    },
  ],

  bestPractices: [
    "Use views to give one authoritative definition to business concepts (active customer, net revenue).",
    "List columns explicitly in view definitions instead of `SELECT *`.",
    "Add `WITH CHECK OPTION` to views that are used for writes.",
    "Use `security_barrier` (and `security_invoker` with row-level security) for views that restrict access.",
    "Always create a unique index on materialized views and refresh them CONCURRENTLY on a schedule.",
    "Document acceptable staleness for every materialized view and monitor when it was last refreshed.",
  ],

  interview: [
    {
      question: "What is the difference between a view and a materialized view?",
      answer: "A view stores only a query; it is expanded into every query that uses it, so results are always current and it costs the same as running the query. A materialized view stores the query's result on disk; reads are fast and it can be indexed, but data is stale until `REFRESH MATERIALIZED VIEW` re-runs the query.",
      level: "beginner",
    },
    {
      question: "Does querying a view prevent the planner from using indexes on the base table?",
      answer: "No. The rewriter substitutes the view definition before planning, and the planner flattens it, so predicates from the outer query are pushed down and base-table indexes are used. Exceptions are views containing constructs that block pushdown (aggregates when the filter is not on a grouping key, LIMIT, window functions, security_barrier with non-leakproof functions).",
      level: "intermediate",
    },
    {
      question: "How does REFRESH MATERIALIZED VIEW CONCURRENTLY work and what does it require?",
      answer: "It computes the new result into a temporary table, diffs it against the current contents by joining on a unique index, and applies only the differing rows with ordinary INSERT/UPDATE/DELETE, so it holds a lock that still allows SELECTs. It requires a unique index without a WHERE clause on the materialized view and is slower than a plain refresh when most rows change.",
      level: "advanced",
    },
    {
      question: "When would you use a summary table maintained by triggers instead of a materialized view?",
      answer: "When the aggregate must be always up to date (e.g. an account balance or inventory count), or when the full recomputation is too expensive to run frequently. Triggers update the summary incrementally per write, at the cost of write latency and lock contention on hot summary rows.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "order-count-view",
      title: "Create and query a view",
      difficulty: "easy",
      language: "sql",
      prompt: "Create a view `customer_order_counts` with columns `id`, `name` and `order_count` (number of orders per customer, **including customers with zero orders**). Then query the view for customers with at least 3 orders, returning `name` and `order_count`, ordered by name.",
      requirements: ["CREATE VIEW customer_order_counts", "Use a LEFT JOIN so every customer is in the view", "Final SELECT reads from the view"],
      starter: `CREATE VIEW customer_order_counts AS
SELECT c.id, c.name
FROM customers c;

SELECT name FROM customer_order_counts ORDER BY name;
`,
      hints: [
        "LEFT JOIN orders and use `count(o.id)` so customers without orders count as 0.",
        "Group by `c.id, c.name` inside the view.",
        "Filter in the outer query: `WHERE order_count >= 3`.",
      ],
      tests: [
        {
          description: "three customers have 3 orders",
          expected: [
            { name: "Ava Patel", order_count: 3 },
            { name: "Chloe Martin", order_count: 3 },
            { name: "George Brown", order_count: 3 },
          ],
        },
        {
          description: "ordered by name",
          orderMatters: true,
          expected: [
            { name: "Ava Patel", order_count: 3 },
            { name: "Chloe Martin", order_count: 3 },
            { name: "George Brown", order_count: 3 },
          ],
        },
      ],
      solution: `CREATE VIEW customer_order_counts AS
SELECT c.id, c.name, count(o.id) AS order_count
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id, c.name;

SELECT name, order_count
FROM customer_order_counts
WHERE order_count >= 3
ORDER BY name;`,
      explanation: "The view encapsulates the join and aggregation; the outer query filters it like a table. Because the view uses a LEFT JOIN, other queries against it (e.g. `WHERE order_count = 0`) also work correctly.",
    },
    {
      kind: "code",
      id: "low-stock-view",
      title: "Write through an updatable view",
      difficulty: "medium",
      language: "sql",
      prompt: "Create a view `low_stock` exposing `id`, `name` and `stock` of products with `stock < 10`, **with a check option**. Through the view, set the stock of product 8 (Espresso Machine) to 5. Finally select `id`, `name`, `stock` from the view ordered by id.",
      requirements: ["Single-table view with WITH CHECK OPTION", "UPDATE the view, not the products table", "Final SELECT from the view"],
      starter: `CREATE VIEW low_stock AS
SELECT id, name, stock FROM products WHERE stock < 10;

SELECT id, name, stock FROM low_stock ORDER BY id;
`,
      hints: [
        "Append `WITH CHECK OPTION` after the view's WHERE clause.",
        "`UPDATE low_stock SET stock = 5 WHERE id = 8;` is translated to an update of products.",
      ],
      tests: [
        {
          description: "three low-stock products, Espresso Machine now 5",
          expected: [
            { id: 7, name: "Studio Monitor", stock: 0 },
            { id: 8, name: "Espresso Machine", stock: 5 },
            { id: 15, name: "Retro Radio", stock: 5 },
          ],
        },
        {
          description: "ordered by id",
          orderMatters: true,
          expected: [
            { id: 7, name: "Studio Monitor", stock: 0 },
            { id: 8, name: "Espresso Machine", stock: 5 },
            { id: 15, name: "Retro Radio", stock: 5 },
          ],
        },
      ],
      solution: `CREATE VIEW low_stock AS
SELECT id, name, stock
FROM products
WHERE stock < 10
WITH CHECK OPTION;

UPDATE low_stock SET stock = 5 WHERE id = 8;

SELECT id, name, stock FROM low_stock ORDER BY id;`,
      explanation: "The view is automatically updatable (one table, plain columns), so the UPDATE is rewritten onto `products`. The check option would reject `SET stock = 50`, because the new row would fall outside the view. Try it to see the error.",
    },
    {
      kind: "code",
      id: "refresh-matview",
      title: "Materialize, change, refresh",
      difficulty: "medium",
      language: "sql",
      prompt: `1. Create a materialized view \`product_sales\` with \`id\`, \`name\` and \`units\` (total quantity sold per product, 0 for products never sold).
2. Insert two new order lines: \`(20, 4, 5, 39.50)\` and \`(14, 13, 3, 49.99)\` into \`order_items\`.
3. Refresh the materialized view.
4. Return the top 3 products by \`units\` (ties broken by id): \`id\`, \`name\`, \`units\`.`,
      requirements: ["CREATE MATERIALIZED VIEW product_sales", "Insert the two order lines after creating it", "REFRESH before the final query", "Order by units DESC, id; LIMIT 3"],
      starter: `CREATE MATERIALIZED VIEW product_sales AS
SELECT p.id, p.name, coalesce(sum(oi.quantity), 0) AS units
FROM products p
LEFT JOIN order_items oi ON oi.product_id = p.id
GROUP BY p.id, p.name;

INSERT INTO order_items (order_id, product_id, quantity, unit_price)
VALUES (20, 4, 5, 39.50), (14, 13, 3, 49.99);

-- Something is missing here...

SELECT id, name, units FROM product_sales ORDER BY units DESC, id LIMIT 3;
`,
      hints: [
        "Run the starter: the new sales are missing because the materialized view is a snapshot.",
        "Add `REFRESH MATERIALIZED VIEW product_sales;` before the final SELECT.",
      ],
      tests: [
        {
          description: "top three after refresh",
          orderMatters: true,
          expected: [
            { id: 4, name: "Wireless Mouse", units: 11 },
            { id: 13, name: "Designing Data-Intensive Applications", units: 7 },
            { id: 6, name: "Bluetooth Speaker", units: 4 },
          ],
        },
        {
          description: "new order lines are reflected",
          expected: [
            { id: 4, name: "Wireless Mouse", units: 11 },
            { id: 13, name: "Designing Data-Intensive Applications", units: 7 },
            { id: 6, name: "Bluetooth Speaker", units: 4 },
          ],
        },
      ],
      solution: `CREATE MATERIALIZED VIEW product_sales AS
SELECT p.id, p.name, coalesce(sum(oi.quantity), 0) AS units
FROM products p
LEFT JOIN order_items oi ON oi.product_id = p.id
GROUP BY p.id, p.name;

INSERT INTO order_items (order_id, product_id, quantity, unit_price)
VALUES (20, 4, 5, 39.50), (14, 13, 3, 49.99);

REFRESH MATERIALIZED VIEW product_sales;

SELECT id, name, units
FROM product_sales
ORDER BY units DESC, id
LIMIT 3;`,
      explanation: "Before the refresh the view still reports 6 mice and 4 copies of DDIA, the counts at creation time. REFRESH re-runs the stored query, picking up the new lines (6 + 5 = 11, 4 + 3 = 7). In production you would add a unique index on `id` and refresh CONCURRENTLY on a schedule.",
    },
  ],

  quiz: [
    {
      id: "q-view-storage",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A plain (non-materialized) view stores a copy of the rows its query returns.",
      answer: false,
      explanation: "A view stores only its query. Every reference to it is expanded into that query at planning time.",
    },
    {
      id: "q-stale",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A materialized view counts orders (20). You insert one order and immediately query the materialized view. What count do you see?",
      options: ["21", "20", "An error until it is refreshed", "It depends on autovacuum"],
      answer: 1,
      explanation: "Materialized views are snapshots; they show 20 until `REFRESH MATERIALIZED VIEW` runs.",
    },
    {
      id: "q-concurrently",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does `REFRESH MATERIALIZED VIEW CONCURRENTLY` require?",
      options: ["A primary key on the base table", "A unique index on the materialized view", "The pg_cron extension", "SERIALIZABLE isolation"],
      answer: 1,
      explanation: "The concurrent refresh diffs old and new rows by matching them on a unique index (without a WHERE clause).",
    },
    {
      id: "q-check-option",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`UPDATE active_products SET active = false WHERE id = 3` succeeds and the product disappears from the view. Which clause on the view would have prevented this?",
      options: ["security_barrier", "WITH CHECK OPTION", "security_invoker", "CREATE OR REPLACE"],
      answer: 1,
      explanation: "WITH CHECK OPTION rejects writes whose resulting rows would not satisfy the view's WHERE clause.",
    },
    {
      id: "q-replace",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which changes can `CREATE OR REPLACE VIEW` make to an existing view? (Select all that apply)",
      options: ["Change the WHERE clause", "Append a new column at the end", "Rename an existing column", "Change a column's type"],
      answers: [0, 1],
      explanation: "The replacement must keep existing columns with the same names, order and types; it may change the query and add columns at the end. Renames and type changes need DROP + CREATE.",
    },
  ],

  recap: [
    "Views are stored queries expanded by the rewriter; they cost the same as the query and always show current data.",
    "Simple single-table views are updatable; WITH CHECK OPTION keeps writes inside the view.",
    "security_barrier and security_invoker make views safe as access-control boundaries.",
    "Materialized views store results; they are stale until REFRESH, and CONCURRENTLY needs a unique index.",
    "`SELECT *` in a view is frozen at creation; CREATE OR REPLACE can only append columns.",
  ],

  flashcards: [
    { id: "fc-view", kind: "definition", front: "View", back: "A named, stored SELECT that is expanded into queries that reference it. Holds no data." },
    { id: "fc-matview", kind: "definition", front: "Materialized view", back: "A stored SELECT whose result rows are saved on disk; refreshed explicitly with REFRESH MATERIALIZED VIEW." },
    { id: "fc-conc", kind: "syntax", front: "Refresh without blocking readers", back: "`CREATE UNIQUE INDEX ON mv (key); REFRESH MATERIALIZED VIEW CONCURRENTLY mv;`" },
    { id: "fc-check", kind: "mistake", front: "Updating a row out of a view", back: "Without WITH CHECK OPTION the update succeeds and the row disappears from the view." },
  ],

  references: [
    { label: "PostgreSQL docs: CREATE VIEW", url: "https://www.postgresql.org/docs/current/sql-createview.html" },
    { label: "PostgreSQL docs: Materialized Views", url: "https://www.postgresql.org/docs/current/rules-materializedviews.html" },
    { label: "PostgreSQL docs: REFRESH MATERIALIZED VIEW", url: "https://www.postgresql.org/docs/current/sql-refreshmaterializedview.html" },
    { label: "PostgreSQL docs: Rules and Privileges (security_barrier)", url: "https://www.postgresql.org/docs/current/rules-privileges.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Functions, procedures and triggers                                */
/* -------------------------------------------------------------------------- */

const functionsProceduresTriggers: Lesson = {
  slug: "functions-procedures-triggers",
  title: "Functions, Stored Procedures and Triggers",
  level: "advanced",
  minutes: 50,
  summary: "Run logic inside the database: SQL and PL/pgSQL functions, volatility categories, stored procedures with CALL, DO blocks and error handling, and triggers for timestamps, auditing and validation.",
  objectives: [
    "Write SQL and PL/pgSQL functions, including set-returning functions",
    "Choose the correct volatility category and explain its effect on planning and indexes",
    "Explain how procedures differ from functions, including transaction control",
    "Write BEFORE and AFTER row triggers for timestamps, audit logs and validation, and know their pitfalls",
  ],
  keyConcepts: ["CREATE FUNCTION", "LANGUAGE sql vs plpgsql", "RETURNS TABLE / SETOF", "IMMUTABLE / STABLE / VOLATILE", "CREATE PROCEDURE / CALL", "DO block", "RAISE and EXCEPTION", "Trigger function", "BEFORE / AFTER, ROW / STATEMENT", "NEW / OLD / TG_OP", "SECURITY DEFINER"],

  what: `PostgreSQL can store and run code next to the data:

- A **function** (\`CREATE FUNCTION\`) takes arguments and returns a value, a row or a set of rows. It is called inside SQL expressions: \`SELECT order_total(id) FROM orders\`. Functions can be written in plain **SQL**, in **PL/pgSQL** (PostgreSQL's procedural language with variables, IF, loops and exception handling) or in other languages via extensions.
- A **procedure** (\`CREATE PROCEDURE\`, PostgreSQL 11+) is invoked with \`CALL\`, returns no value (only OUT parameters) and, unlike a function, may \`COMMIT\` or \`ROLLBACK\` inside its body.
- A **DO block** is an anonymous, one-off PL/pgSQL program.
- A **trigger** attaches a special function to a table so it runs automatically \`BEFORE\` or \`AFTER\` each \`INSERT\`, \`UPDATE\`, \`DELETE\` (or \`TRUNCATE\`).`,

  why: `Some logic belongs next to the data:

- **Integrity that every client must respect.** If three services write to \`products\`, a trigger that sets \`updated_at\` or writes an audit row cannot be forgotten by one of them.
- **Fewer round trips.** A function that validates, updates three tables and returns a result runs in one network call instead of many.
- **Reusable query logic.** \`order_total(order_id)\` gives every report the same definition.
- **Batch maintenance.** A procedure can process a large archive job in chunks, committing as it goes.

The trade-off is visibility: logic hidden in the database is easy to forget, harder to test and version, and can surprise developers ("why did my UPDATE write to another table?"). This lesson covers both how to write it and when not to.`,

  how: `**Function calls.** For \`LANGUAGE sql\` functions, the body is a SQL query; simple ones can even be **inlined** into the calling query by the planner. \`LANGUAGE plpgsql\` bodies are compiled to an instruction tree on first call in a session and cached; each embedded SQL statement is prepared and its plan cached too.

**Volatility** tells the planner what it may assume:

- \`IMMUTABLE\`: same arguments always give the same result, no database access (e.g. \`lower(text)\`). May be evaluated at plan time and **is required for expression indexes**.
- \`STABLE\`: same result within one statement for the same arguments; may read tables (e.g. \`now()\`, lookups). Can be used in index scan conditions.
- \`VOLATILE\` (default): may return different results each call or have side effects (\`random()\`, anything that writes). Re-evaluated for every row; blocks some optimisations.

**Triggers.** \`CREATE TRIGGER\` links a trigger function (\`RETURNS trigger\`) to a table and event. For each affected row (\`FOR EACH ROW\`) or once per statement (\`FOR EACH STATEMENT\`), the executor calls the function with special variables: \`NEW\` and \`OLD\` (the row versions), \`TG_OP\` ('INSERT', 'UPDATE', 'DELETE'), \`TG_TABLE_NAME\` and more. A BEFORE row trigger can modify \`NEW\` or return NULL to skip the row; AFTER triggers see the final row and their return value is ignored. Triggers run inside the same transaction as the statement that fired them, so an error in a trigger rolls back the whole statement.`,

  subtopics: [
    {
      title: "SQL functions and set-returning functions",
      body: `A SQL function's body is one or more SQL statements; the result of the last one is returned. Parameters are referenced by name (or \`$1\`, \`$2\`).

- \`RETURNS numeric\` returns a single value.
- \`RETURNS SETOF orders\` returns zero or more rows of a table's row type.
- \`RETURNS TABLE (order_id int, total numeric)\` declares the output columns inline.

Set-returning functions are used in FROM like a table (\`SELECT * FROM customer_orders(3)\`), which makes them **parameterised views**. Since PostgreSQL 14 you can also write the body in standard SQL form with \`BEGIN ATOMIC … END\`, which is parsed at creation time and tracks dependencies.`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE FUNCTION order_total(p_order int) RETURNS numeric
LANGUAGE sql STABLE AS $$
  SELECT coalesce(sum(quantity * unit_price), 0)
  FROM order_items WHERE order_id = p_order
$$;

CREATE FUNCTION customer_orders(p_customer int)
RETURNS TABLE (order_id int, status text, total numeric)
LANGUAGE sql STABLE AS $$
  SELECT o.id, o.status, order_total(o.id)
  FROM orders o WHERE o.customer_id = p_customer
  ORDER BY o.id
$$;

SELECT * FROM customer_orders(3);`,
      },
    },
    {
      title: "PL/pgSQL: variables, control flow, RAISE and exceptions",
      body: `PL/pgSQL adds \`DECLARE\`d variables, \`IF/ELSIF\`, \`CASE\`, \`LOOP/WHILE/FOR\` (including \`FOR row IN SELECT …\`), \`RETURN QUERY\` for set-returning functions, and dynamic SQL with \`EXECUTE format('… %I …', name)\` (\`%I\` quotes identifiers, \`%L\` literals, preventing injection).

\`RAISE NOTICE\` prints messages; \`RAISE EXCEPTION 'message %', value USING ERRCODE = '…'\` aborts with an error. A \`BEGIN … EXCEPTION WHEN … THEN … END\` block catches errors: internally it creates a **subtransaction** (savepoint), so changes made inside the block are rolled back when an exception is caught. Subtransactions are not free; avoid exception blocks inside tight loops over many rows.`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE FUNCTION safe_ratio(a numeric, b numeric) RETURNS numeric
LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
  RETURN a / b;
EXCEPTION
  WHEN division_by_zero THEN
    RAISE NOTICE 'division by zero, returning NULL';
    RETURN NULL;
END
$$;

SELECT safe_ratio(10, 4) AS ok, safe_ratio(1, 0) AS divided_by_zero;`,
      },
    },
    {
      title: "Volatility and why it matters",
      body: `Declaring the wrong volatility causes real bugs:

- Marking a function that reads a table as \`IMMUTABLE\` lets PostgreSQL use it in an **expression index** and pre-compute it at plan time. When the table changes, the index holds stale values and queries return wrong rows.
- Leaving a pure function as \`VOLATILE\` (the default) prevents it from being used in an index condition and forces evaluation once per row.

Rules of thumb: pure computations on arguments → IMMUTABLE; reads the database or depends on settings like the time zone → STABLE; writes or random → VOLATILE. Also consider \`PARALLEL SAFE\` (allows use in parallel plans) and \`STRICT\` (returns NULL immediately if any argument is NULL, skipping the call).`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- How built-in functions are classified: i = immutable, s = stable, v = volatile
SELECT DISTINCT proname, provolatile
FROM pg_proc
WHERE proname IN ('lower', 'now', 'random', 'clock_timestamp', 'abs')
ORDER BY proname;`,
      },
    },
    {
      title: "Stored procedures, CALL and DO blocks",
      body: `Procedures exist mainly for **transaction control**. A procedure called with \`CALL\` outside an explicit transaction block can \`COMMIT\` periodically, for example to archive millions of rows in batches of 10,000 so that locks are released and WAL is not held in one huge transaction. Functions can never commit: they always run inside the caller's transaction.

\`DO $$ … $$\` runs an anonymous PL/pgSQL block once: handy in migrations ("add this constraint only if it does not exist") without creating a permanent function.

> [!NOTE]
> The playground runs your whole script as a single multi-statement request, which counts as a transaction block. A procedure containing \`COMMIT\` therefore fails here with *invalid transaction termination*. The batching example below is shown read-only; procedures without COMMIT run normally.`,
      code: {
        language: "sql",
        code: `CREATE PROCEDURE archive_old_orders(batch_size int DEFAULT 10000)
LANGUAGE plpgsql AS $$
DECLARE moved int;
BEGIN
  LOOP
    WITH batch AS (
      DELETE FROM orders
      WHERE id IN (SELECT id FROM orders
                   WHERE ordered_at < now() - interval '2 years'
                   LIMIT batch_size)
      RETURNING *
    )
    INSERT INTO orders_archive SELECT * FROM batch;
    GET DIAGNOSTICS moved = ROW_COUNT;
    COMMIT;                          -- release locks after each batch
    EXIT WHEN moved < batch_size;
  END LOOP;
END
$$;

CALL archive_old_orders(5000);`,
      },
    },
    {
      title: "Triggers: BEFORE/AFTER, ROW/STATEMENT, NEW/OLD",
      body: `| Timing | Typical use | Return value matters? |
|---|---|---|
| BEFORE ROW | Normalise or default values (\`NEW.email := lower(NEW.email)\`), validate, set \`updated_at\` | Yes: return NEW (possibly modified), or NULL to skip the row |
| AFTER ROW | Audit logs, maintaining summary tables, notifications (\`pg_notify\`) | No |
| BEFORE/AFTER STATEMENT | Once per statement, e.g. refresh a cache flag; with \`REFERENCING NEW TABLE AS …\` (transition tables) an AFTER STATEMENT trigger sees all affected rows at once | No |
| INSTEAD OF ROW | Make complex views writable | Yes |

\`WHEN (condition)\` on CREATE TRIGGER skips the function call entirely when the condition is false, e.g. \`WHEN (OLD.* IS DISTINCT FROM NEW.*)\` to ignore no-op updates. \`UPDATE OF col\` fires only when that column is in the SET list. Multiple triggers on the same event fire in **alphabetical order of name**.`,
    },
    {
      title: "Trigger pitfalls and SECURITY DEFINER",
      body: `- **Hidden behaviour.** A developer reading \`UPDATE products …\` cannot see that it also writes three other tables. Name triggers clearly, document them, and keep them small.
- **Performance.** Row triggers run once per row: an \`UPDATE\` of 1 million rows calls the function 1 million times. Statement triggers with transition tables are far cheaper for bulk changes.
- **Recursion and cascades.** A trigger on A that updates B whose trigger updates A can loop. \`pg_trigger_depth()\` lets a trigger detect it was fired by another trigger.
- **Bulk loads and replication.** \`COPY\` fires row triggers; logical replication subscribers do not fire ordinary triggers by default.

**SECURITY DEFINER** functions run with the privileges of their *owner*, like setuid programs. They are useful for controlled privilege escalation (let users insert into an audit table they cannot otherwise write), but must pin \`SET search_path = pg_catalog, public\` (or schema-qualify everything); otherwise a user can create a malicious \`public.lower()\` function that the definer function calls with elevated rights.`,
    },
  ],

  syntax: {
    body: "Core DDL for functions, procedures and triggers:",
    code: {
      language: "sql",
      code: `CREATE [OR REPLACE] FUNCTION name(arg1 type [DEFAULT v], ...)
RETURNS type | SETOF type | TABLE (col type, ...) | trigger
LANGUAGE sql | plpgsql
[IMMUTABLE | STABLE | VOLATILE] [STRICT] [PARALLEL SAFE]
[SECURITY DEFINER] [SET search_path = ...]
AS $$ body $$;

CREATE [OR REPLACE] PROCEDURE name(args) LANGUAGE plpgsql AS $$ body $$;
CALL name(args);

DO $$ BEGIN ... END $$;

CREATE TRIGGER trigger_name
{BEFORE | AFTER | INSTEAD OF} {INSERT | UPDATE [OF col] | DELETE | TRUNCATE} [OR ...]
ON table
[REFERENCING NEW TABLE AS new_rows]
FOR EACH {ROW | STATEMENT}
[WHEN (condition)]
EXECUTE FUNCTION trigger_function();`,
    },
  },

  examples: [
    {
      id: "sql-function",
      title: "A reusable SQL function",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `CREATE FUNCTION order_total(p_order int) RETURNS numeric
LANGUAGE sql STABLE AS $$
  SELECT coalesce(sum(quantity * unit_price), 0)
  FROM order_items
  WHERE order_id = p_order
$$;

SELECT id, status, order_total(id) AS total
FROM orders
WHERE customer_id = 1
ORDER BY id;`,
      explanation: "The function gives every report the same definition of an order total. It reads a table, so it is STABLE, not IMMUTABLE. Calling it per row is fine for small result sets; for large ones, a join with GROUP BY lets the planner process all orders in one pass.",
    },
    {
      id: "updated-at-trigger",
      title: "Maintaining updated_at with a BEFORE trigger",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `ALTER TABLE products ADD COLUMN updated_at timestamptz;

CREATE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();   -- transaction start time
  RETURN NEW;                -- the (modified) row to write
END
$$;

CREATE TRIGGER products_set_updated_at
BEFORE UPDATE ON products
FOR EACH ROW
WHEN (OLD.* IS DISTINCT FROM NEW.*)   -- skip no-op updates
EXECUTE FUNCTION set_updated_at();

UPDATE products SET stock = stock - 1 WHERE id IN (3, 4);

SELECT id, stock, updated_at IS NOT NULL AS touched
FROM products WHERE id IN (2, 3, 4) ORDER BY id;`,
      explanation: "A BEFORE ROW trigger edits `NEW` before it is written, so every client that updates products gets a correct `updated_at` without remembering to set it. Product 2 was not updated, so it remains NULL. `now()` returns the transaction start time, so all rows updated in one transaction share a timestamp.",
    },
    {
      id: "audit-trigger",
      title: "A generic audit-log trigger",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE audit_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  table_name text  NOT NULL,
  op         text  NOT NULL,
  row_id     int,
  old_data   jsonb,
  new_data   jsonb,
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION audit() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO audit_log (table_name, op, row_id, old_data, new_data)
  VALUES (TG_TABLE_NAME, TG_OP, coalesce(NEW.id, OLD.id),
          CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END,
          CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END);
  RETURN NULL;  -- ignored for AFTER triggers
END
$$;

CREATE TRIGGER products_audit
AFTER INSERT OR UPDATE OR DELETE ON products
FOR EACH ROW EXECUTE FUNCTION audit();

UPDATE products SET price = 35.00 WHERE id = 11;
INSERT INTO products (id, name, category_id, price) VALUES (16, 'USB-C Hub', 2, 59.00);
DELETE FROM products WHERE id = 16;

SELECT op, row_id, old_data->>'price' AS old_price, new_data->>'price' AS new_price
FROM audit_log ORDER BY id;`,
      explanation: "`TG_OP` tells the function which event fired; `to_jsonb(OLD)` and `to_jsonb(NEW)` capture whole rows, so the same function can audit any table with an `id` column. Because the trigger runs in the same transaction, the audit row is committed if and only if the change is.",
    },
    {
      id: "validation-trigger",
      title: "Normalising and validating input in a BEFORE trigger",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE subscribers (id int PRIMARY KEY, email text NOT NULL UNIQUE);

CREATE FUNCTION normalise_email() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.email := lower(trim(NEW.email));
  IF NEW.email NOT LIKE '%_@_%' THEN
    RAISE EXCEPTION 'invalid email: %', NEW.email
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER subscribers_normalise
BEFORE INSERT OR UPDATE OF email ON subscribers
FOR EACH ROW EXECUTE FUNCTION normalise_email();

INSERT INTO subscribers VALUES (1, '  Mia@Example.COM '), (2, 'NOAH@example.com');
-- INSERT INTO subscribers VALUES (3, 'not-an-email');  -- raises invalid email

SELECT id, email FROM subscribers ORDER BY id;`,
      explanation: "Normalising before the UNIQUE check means `Mia@Example.COM` and `mia@example.com` cannot both be stored. Simple rules like this could also be a CHECK constraint plus a generated column; triggers are the tool when the rule needs procedural logic or other tables.",
    },
    {
      id: "plpgsql-report",
      title: "Real-world: a PL/pgSQL set-returning function",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `CREATE FUNCTION restock_report(threshold int DEFAULT 10)
RETURNS TABLE (product text, stock int, suggested_order int)
LANGUAGE plpgsql STABLE AS $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT p.name, p.stock,
                  coalesce((SELECT sum(quantity) FROM order_items oi
                            WHERE oi.product_id = p.id), 0) AS sold
           FROM products p
           WHERE p.active AND p.stock < threshold
           ORDER BY p.stock
  LOOP
    product := r.name;
    stock := r.stock;
    suggested_order := greatest(threshold - r.stock, r.sold * 2);
    RETURN NEXT;   -- emit one output row
  END LOOP;
END
$$;

SELECT * FROM restock_report(15);`,
      explanation: "Output columns declared in `RETURNS TABLE` act as variables; `RETURN NEXT` emits the current values as a row. The calling application gets a parameterised, reusable report with one call. Plain SQL could express this particular logic too; PL/pgSQL earns its place once logic needs loops, branching or error handling.",
    },
  ],

  internals: `### Where the code lives

Functions and procedures are rows in \`pg_proc\` (\`prokind\` = 'f' function, 'p' procedure, 'a' aggregate, 'w' window). The body is stored as text in \`prosrc\` (or as a parsed tree in \`prosqlbody\` for \`BEGIN ATOMIC\` SQL functions). Triggers are rows in \`pg_trigger\` pointing to a function.

### PL/pgSQL execution

On the first call in a session, PL/pgSQL parses the body into a tree of statements and caches it. Each SQL statement inside becomes a prepared statement through SPI (Server Programming Interface); after a few executions PostgreSQL may switch it to a **generic plan** cached for the session. Exception blocks create subtransactions with their own transaction IDs, which have a cost and count against \`pg_subtrans\`.

### SQL function inlining

A single-statement \`LANGUAGE sql\` function that is not SECURITY DEFINER, not STRICT in a way that changes semantics, and (for scalar functions) has a simple expression body can be **inlined**: its body replaces the call in the query tree, letting the planner optimise across it. Set-returning SQL functions declared STABLE or IMMUTABLE can be inlined into FROM, acting exactly like parameterised views.

### Trigger firing

The executor fires BEFORE ROW triggers as each row is about to be written, and queues AFTER ROW events in an **after-trigger queue**, firing them at the end of the statement (or at commit for \`DEFERRABLE INITIALLY DEFERRED\` constraint triggers). Foreign keys themselves are implemented as internal constraint triggers named \`RI_ConstraintTrigger_*\`.`,

  mistakes: [
    {
      title: "Declaring a table-reading function IMMUTABLE",
      explanation: "IMMUTABLE promises the result depends only on the arguments. PostgreSQL may cache it at plan time or store it in an expression index; when the table changes, you get stale and wrong results.",
      wrong: { language: "sql", code: `CREATE FUNCTION category_name(id int) RETURNS text\nLANGUAGE sql IMMUTABLE AS $$ SELECT name FROM categories WHERE categories.id = $1 $$;` },
      right: { language: "sql", code: `CREATE FUNCTION category_name(id int) RETURNS text\nLANGUAGE sql STABLE AS $$ SELECT name FROM categories WHERE categories.id = $1 $$;` },
    },
    {
      title: "Returning NULL from a BEFORE ROW trigger by accident",
      explanation: "In a BEFORE ROW trigger, returning NULL silently skips the row: the INSERT or UPDATE reports 0 rows and nothing is written. Always end with `RETURN NEW;` (or `RETURN OLD;` for DELETE).",
      wrong: { language: "sql", code: `CREATE FUNCTION touch() RETURNS trigger LANGUAGE plpgsql AS $$\nBEGIN\n  NEW.updated_at := now();\n  RETURN NULL;   -- row is silently discarded\nEND $$;` },
      right: { language: "sql", code: `CREATE FUNCTION touch() RETURNS trigger LANGUAGE plpgsql AS $$\nBEGIN\n  NEW.updated_at := now();\n  RETURN NEW;\nEND $$;` },
    },
    {
      title: "Building dynamic SQL by concatenation",
      explanation: "`EXECUTE 'SELECT * FROM ' || tbl` inside a function is an injection hole, and worse inside SECURITY DEFINER functions. Use `format()` with `%I` for identifiers and `%L` for literals, or `EXECUTE … USING` for values.",
      wrong: { language: "sql", code: `EXECUTE 'DELETE FROM ' || tbl || ' WHERE id = ' || id;` },
      right: { language: "sql", code: `EXECUTE format('DELETE FROM %I WHERE id = $1', tbl) USING id;` },
    },
    {
      title: "Putting business workflows in chains of triggers",
      explanation: "Triggers that fire other triggers that send notifications create behaviour nobody can follow or test. Use triggers for data-level invariants (timestamps, audit, denormalised counters); keep business workflows (emails, payments) in application code.",
    },
  ],

  bestPractices: [
    "Declare the narrowest correct volatility; add STRICT and PARALLEL SAFE where they apply.",
    "Prefer LANGUAGE sql for simple functions (they can be inlined); use PL/pgSQL when you need variables, branching or exception handling.",
    "Use triggers for invariants every writer must respect: updated_at, audit logs, normalisation.",
    "Keep trigger functions short, name triggers descriptively (`products_set_updated_at`) and add `WHEN` conditions to avoid needless calls.",
    "Pin `SET search_path` on every SECURITY DEFINER function and revoke EXECUTE from PUBLIC where appropriate.",
    "Keep database code in version-controlled migrations and test it like application code.",
  ],

  interview: [
    {
      question: "What is the difference between a function and a stored procedure in PostgreSQL?",
      answer: "A function returns a value (or set) and is called within SQL expressions; it always runs inside the caller's transaction and cannot COMMIT. A procedure (PG 11+) is invoked with CALL, returns nothing except OUT parameters, and when called outside an explicit transaction block can COMMIT or ROLLBACK inside its body, e.g. to process data in batches.",
      level: "intermediate",
    },
    {
      question: "Explain IMMUTABLE, STABLE and VOLATILE.",
      answer: "IMMUTABLE: result depends only on arguments, forever; may be pre-evaluated at plan time and used in expression indexes. STABLE: consistent within a single statement and may read the database (now(), lookups); usable in index conditions. VOLATILE: may change on every call or have side effects; evaluated per row, no such optimisations. Mislabelling a function more strictly than it deserves leads to wrong results.",
      level: "advanced",
    },
    {
      question: "BEFORE vs AFTER triggers: when do you use each?",
      answer: "BEFORE ROW triggers can change NEW or cancel the row, so they suit normalisation, defaults and validation. AFTER triggers see the final committed-to-be row (after constraints like defaults are applied) and are used for side effects such as audit logs or maintaining summary tables. AFTER STATEMENT triggers with transition tables handle bulk changes efficiently.",
      level: "intermediate",
    },
    {
      question: "What are the risks of SECURITY DEFINER functions?",
      answer: "They run with the owner's privileges. If search_path is not pinned, a caller can create objects (functions, operators, tables) in a schema earlier on their path that the function resolves instead of the intended ones, executing attacker code with elevated privileges. Mitigate with `SET search_path = pg_catalog, pg_temp` plus schema-qualified names, minimal owner privileges and restricted EXECUTE grants.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "customer-orders-fn",
      title: "A set-returning function",
      difficulty: "medium",
      language: "sql",
      prompt: "Create a SQL function `customer_orders(p_customer int)` that returns a table `(order_id int, status text, total numeric)`: one row per order of that customer, where `total` is the sum of `quantity * unit_price` of the order's items. Then return `SELECT * FROM customer_orders(3)` ordered by order_id.",
      requirements: ["LANGUAGE sql, declared STABLE", "RETURNS TABLE (order_id int, status text, total numeric)", "Final statement selects from customer_orders(3)"],
      starter: `CREATE FUNCTION customer_orders(p_customer int)
RETURNS TABLE (order_id int, status text, total numeric)
LANGUAGE sql STABLE AS $$
  SELECT o.id, o.status, 0::numeric
  FROM orders o
  WHERE o.customer_id = p_customer
$$;

SELECT * FROM customer_orders(3) ORDER BY order_id;
`,
      hints: [
        "Join `order_items oi ON oi.order_id = o.id` inside the function.",
        "Group by `o.id, o.status` and compute `sum(oi.quantity * oi.unit_price)`.",
      ],
      tests: [
        {
          description: "Chloe's three orders with totals",
          expected: [
            { order_id: 3, status: "delivered", total: 528.98 },
            { order_id: 8, status: "delivered", total: 87.98 },
            { order_id: 16, status: "shipped", total: 208 },
          ],
        },
        {
          description: "ordered by order_id",
          orderMatters: true,
          expected: [
            { order_id: 3, status: "delivered", total: 528.98 },
            { order_id: 8, status: "delivered", total: 87.98 },
            { order_id: 16, status: "shipped", total: 208 },
          ],
        },
      ],
      solution: `CREATE FUNCTION customer_orders(p_customer int)
RETURNS TABLE (order_id int, status text, total numeric)
LANGUAGE sql STABLE AS $$
  SELECT o.id, o.status, sum(oi.quantity * oi.unit_price)
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.customer_id = p_customer
  GROUP BY o.id, o.status
$$;

SELECT * FROM customer_orders(3) ORDER BY order_id;`,
      explanation: "The function behaves like a parameterised view: callers pass a customer id and receive rows. Output column names come from the RETURNS TABLE clause, not from the aliases inside the body. It reads tables, so STABLE is the correct volatility, and as a simple SQL function it can be inlined into the calling query.",
    },
    {
      kind: "code",
      id: "email-trigger",
      title: "A normalising BEFORE trigger",
      difficulty: "medium",
      language: "sql",
      prompt: `The starter creates a \`subscribers\` table. Write a trigger function \`normalise_email()\` and a **BEFORE INSERT OR UPDATE** row trigger on \`subscribers\` that stores emails trimmed and lower-cased. Then insert \`(1, '  Mia@Example.COM ')\` and \`(2, 'NOAH@example.com')\` and return \`id\`, \`email\` ordered by id.`,
      requirements: ["Trigger function RETURNS trigger in plpgsql", "Modify NEW.email and RETURN NEW", "BEFORE … FOR EACH ROW trigger", "Insert happens after the trigger is created"],
      starter: `CREATE TABLE subscribers (id int PRIMARY KEY, email text NOT NULL UNIQUE);

-- CREATE FUNCTION normalise_email() ...
-- CREATE TRIGGER ...

INSERT INTO subscribers VALUES (1, '  Mia@Example.COM '), (2, 'NOAH@example.com');
SELECT id, email FROM subscribers ORDER BY id;
`,
      hints: [
        "`CREATE FUNCTION normalise_email() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN … END $$;`",
        "Inside: `NEW.email := lower(trim(NEW.email)); RETURN NEW;`",
        "`CREATE TRIGGER subscribers_normalise BEFORE INSERT OR UPDATE ON subscribers FOR EACH ROW EXECUTE FUNCTION normalise_email();`",
      ],
      tests: [
        {
          description: "emails are trimmed and lower-cased",
          expected: [
            { id: 1, email: "mia@example.com" },
            { id: 2, email: "noah@example.com" },
          ],
        },
        {
          description: "ordered by id",
          orderMatters: true,
          expected: [
            { id: 1, email: "mia@example.com" },
            { id: 2, email: "noah@example.com" },
          ],
        },
      ],
      solution: `CREATE TABLE subscribers (id int PRIMARY KEY, email text NOT NULL UNIQUE);

CREATE FUNCTION normalise_email() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.email := lower(trim(NEW.email));
  RETURN NEW;
END
$$;

CREATE TRIGGER subscribers_normalise
BEFORE INSERT OR UPDATE ON subscribers
FOR EACH ROW EXECUTE FUNCTION normalise_email();

INSERT INTO subscribers VALUES (1, '  Mia@Example.COM '), (2, 'NOAH@example.com');
SELECT id, email FROM subscribers ORDER BY id;`,
      explanation: "A BEFORE ROW trigger receives the row about to be written in NEW and returns the version to store. Because it runs before the UNIQUE index is checked, case variants of the same address collide as intended. Forgetting `RETURN NEW` (returning NULL) would silently skip every insert.",
    },
    {
      kind: "code",
      id: "audit-trigger-ex",
      title: "Audit price changes",
      difficulty: "hard",
      language: "sql",
      prompt: `Create a table \`price_history(product_id int, old_price numeric, new_price numeric)\` and an **AFTER UPDATE** row trigger on \`products\` that inserts a row into it **only when the price actually changes**. Then run:

\`\`\`sql
UPDATE products SET price = 35.00 WHERE id = 11;
UPDATE products SET stock = stock + 5 WHERE id = 11;   -- no price change
UPDATE products SET price = price * 0.9 WHERE category_id = 6;
\`\`\`

Finally return \`product_id\`, \`old_price\`, \`new_price\` from \`price_history\` ordered by product_id.`,
      requirements: ["AFTER UPDATE … FOR EACH ROW trigger", "Only log when OLD.price differs from NEW.price (WHEN clause or IF)", "Run the three updates after creating the trigger"],
      starter: `CREATE TABLE price_history (product_id int, old_price numeric, new_price numeric);

-- trigger function + trigger here

UPDATE products SET price = 35.00 WHERE id = 11;
UPDATE products SET stock = stock + 5 WHERE id = 11;
UPDATE products SET price = price * 0.9 WHERE category_id = 6;

SELECT product_id, old_price, new_price FROM price_history ORDER BY product_id;
`,
      hints: [
        "The trigger function inserts `(NEW.id, OLD.price, NEW.price)` and can `RETURN NULL` (ignored for AFTER triggers).",
        "Add `WHEN (OLD.price IS DISTINCT FROM NEW.price)` to the CREATE TRIGGER so stock-only updates are skipped.",
        "Category 6 has three books (ids 12, 13, 14).",
      ],
      tests: [
        {
          description: "four price changes logged, stock update ignored",
          orderMatters: true,
          expected: [
            { product_id: 11, old_price: 34.99, new_price: 35 },
            { product_id: 12, old_price: 37.99, new_price: 34.19 },
            { product_id: 13, old_price: 49.99, new_price: 44.99 },
            { product_id: 14, old_price: 42, new_price: 37.8 },
          ],
        },
        {
          description: "exactly four rows",
          expected: [
            { product_id: 11, old_price: 34.99, new_price: 35 },
            { product_id: 12, old_price: 37.99, new_price: 34.19 },
            { product_id: 13, old_price: 49.99, new_price: 44.99 },
            { product_id: 14, old_price: 42, new_price: 37.8 },
          ],
        },
      ],
      solution: `CREATE TABLE price_history (product_id int, old_price numeric, new_price numeric);

CREATE FUNCTION log_price_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO price_history (product_id, old_price, new_price)
  VALUES (NEW.id, OLD.price, NEW.price);
  RETURN NULL;
END
$$;

CREATE TRIGGER products_price_history
AFTER UPDATE OF price ON products
FOR EACH ROW
WHEN (OLD.price IS DISTINCT FROM NEW.price)
EXECUTE FUNCTION log_price_change();

UPDATE products SET price = 35.00 WHERE id = 11;
UPDATE products SET stock = stock + 5 WHERE id = 11;
UPDATE products SET price = price * 0.9 WHERE category_id = 6;

SELECT product_id, old_price, new_price FROM price_history ORDER BY product_id;`,
      explanation: "`UPDATE OF price` prevents the trigger from firing for statements that do not mention price, and the WHEN clause skips rows whose price did not change (e.g. `SET price = price`). `products.price` is numeric(10,2), so 37.99 × 0.9 = 34.191 is stored as 34.19. The history row is written in the same transaction as the update.",
    },
  ],

  quiz: [
    {
      id: "q-before-null",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A BEFORE INSERT ROW trigger function ends with `RETURN NULL;`. What happens to `INSERT INTO t VALUES (1)`?",
      options: ["The row is inserted with NULL values", "The insert is silently skipped (INSERT 0 0)", "An error is raised", "The row is inserted unchanged"],
      answer: 1,
      explanation: "Returning NULL from a BEFORE ROW trigger tells the executor to skip the operation for that row.",
    },
    {
      id: "q-immutable-index",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which volatility must a function have to be used in an expression index?",
      options: ["VOLATILE", "STABLE", "IMMUTABLE", "Any"],
      answer: 2,
      explanation: "Index entries are computed once at write time, so the function must always return the same result for the same input: IMMUTABLE.",
    },
    {
      id: "q-commit",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A PL/pgSQL function can COMMIT part of its work and continue.",
      answer: false,
      explanation: "Functions always run inside the caller's transaction. Only procedures invoked with CALL (outside an explicit transaction block) may COMMIT or ROLLBACK.",
    },
    {
      id: "q-tg-op",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which special trigger variable holds 'INSERT', 'UPDATE' or 'DELETE'?",
      accepted: ["TG_OP"],
      explanation: "`TG_OP` names the operation that fired the trigger; `TG_TABLE_NAME`, `TG_WHEN` and `TG_LEVEL` give more context.",
    },
    {
      id: "q-trigger-use",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which are good uses of triggers? (Select all that apply)",
      options: [
        "Setting updated_at on every UPDATE",
        "Writing an audit row for every change to a sensitive table",
        "Calling a payment provider's HTTP API when an order is paid",
        "Lower-casing emails before insert",
      ],
      answers: [0, 1, 3],
      explanation: "Triggers suit data-level invariants. External side effects like HTTP calls do not belong in a transaction (they cannot be rolled back and hold locks while waiting); use an outbox table or LISTEN/NOTIFY and a worker.",
    },
  ],

  recap: [
    "Functions return values or sets and run inside the caller's transaction; procedures use CALL and may COMMIT.",
    "SQL functions are simple and inlinable; PL/pgSQL adds variables, control flow and exception handling.",
    "Volatility (IMMUTABLE/STABLE/VOLATILE) guides the planner; mislabelling causes wrong results.",
    "BEFORE ROW triggers modify or skip rows via NEW/RETURN; AFTER triggers do side effects like auditing.",
    "Keep triggers small, documented and limited to invariants; pin search_path for SECURITY DEFINER.",
  ],

  flashcards: [
    { id: "fc-fn-vs-proc", kind: "interview", front: "Function vs procedure", back: "Function: returns a value, used in SQL, cannot commit. Procedure: CALLed, no return value, can COMMIT/ROLLBACK inside." },
    { id: "fc-volatility", kind: "definition", front: "IMMUTABLE / STABLE / VOLATILE", back: "Same result forever / within a statement / may change every call or have side effects." },
    { id: "fc-trigger-return", kind: "mistake", front: "BEFORE ROW trigger returns NULL", back: "The row operation is silently skipped. Return NEW (or OLD for DELETE)." },
    { id: "fc-trigger-syntax", kind: "syntax", front: "Row trigger syntax", back: "`CREATE TRIGGER t BEFORE UPDATE ON tbl FOR EACH ROW EXECUTE FUNCTION fn();`" },
  ],

  references: [
    { label: "PostgreSQL docs: CREATE FUNCTION", url: "https://www.postgresql.org/docs/current/sql-createfunction.html" },
    { label: "PostgreSQL docs: Function Volatility Categories", url: "https://www.postgresql.org/docs/current/xfunc-volatility.html" },
    { label: "PostgreSQL docs: PL/pgSQL", url: "https://www.postgresql.org/docs/current/plpgsql.html" },
    { label: "PostgreSQL docs: CREATE PROCEDURE", url: "https://www.postgresql.org/docs/current/sql-createprocedure.html" },
    { label: "PostgreSQL docs: Triggers", url: "https://www.postgresql.org/docs/current/triggers.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: JSON and JSONB                                                    */
/* -------------------------------------------------------------------------- */

const jsonAndJsonb: Lesson = {
  slug: "json-and-jsonb",
  title: "JSON and JSONB: Semi-Structured Data in PostgreSQL",
  level: "advanced",
  minutes: 45,
  summary: "Store, query, build, update and index JSON documents: json vs jsonb, extraction and containment operators, JSON construction and expansion functions, SQL/JSON path, GIN indexes and when to use columns instead.",
  objectives: [
    "Explain the difference between json and jsonb and choose correctly",
    "Query documents with ->, ->>, #>>, @>, ? and SQL/JSON path expressions",
    "Build JSON from relational rows and expand JSON back into rows",
    "Update documents with jsonb_set, || and -, and index them with GIN",
  ],
  keyConcepts: ["json vs jsonb", "-> and ->>", "#> and #>>", "Containment @>", "Key existence ?", "jsonb_build_object / jsonb_agg", "jsonb_set / || / -", "jsonb_array_elements / jsonb_each / jsonb_to_recordset", "SQL/JSON path", "GIN jsonb_ops vs jsonb_path_ops"],

  what: `PostgreSQL has two JSON types:

- **json** stores the input text exactly as given (whitespace, key order, duplicate keys) and re-parses it on every access.
- **jsonb** stores a parsed **binary** representation: keys are de-duplicated (last one wins) and sorted, whitespace is dropped, and access is fast. jsonb supports containment operators and **GIN indexes**.

On top of these types PostgreSQL offers operators to extract values (\`->\`, \`->>\`, \`#>\`, \`#>>\`), test documents (\`@>\`, \`?\`, \`?|\`, \`?&\`), functions to build JSON from rows (\`jsonb_build_object\`, \`jsonb_agg\`, \`to_jsonb\`), to expand JSON into rows (\`jsonb_array_elements\`, \`jsonb_each\`, \`jsonb_to_recordset\`), to modify it (\`jsonb_set\`, \`||\`, \`-\`) and the standard **SQL/JSON path** language (\`jsonb_path_query\`, \`@?\`, \`@@\`).`,

  why: `Not every attribute fits a fixed column:

- **Variable attributes.** Headphones have \`battery_hours\`, keyboards have \`switches\`, books have \`isbn\`. A column per attribute leaves most columns NULL; a separate attribute table (EAV) makes queries painful.
- **External payloads.** Webhook bodies, API responses and event data arrive as JSON and are worth storing verbatim.
- **API responses.** Building the nested JSON for an endpoint (an order with its items) in one SQL query avoids N+1 queries and object-mapping code.

JSONB lets you keep a relational core (ids, foreign keys, prices with constraints) and add flexible, indexable documents where flexibility pays off. Overusing it, though, throws away types, constraints and statistics, so knowing *when not to* matters as much as the syntax.`,

  how: `A jsonb value is stored as a tree with a header and offset tables, so looking up a key in an object is a binary search over sorted keys rather than a text scan. Numbers are stored as PostgreSQL \`numeric\`, so \`1.50\` and \`1.5\` are equal.

- \`->\` returns **jsonb** (so you can keep navigating); \`->>\` returns **text** (for comparisons, casts and display). \`#>\` / \`#>>\` take a path array: \`attrs #>> '{dimensions,width}'\`.
- \`@>\` tests **containment**: does the left document contain the right one (\`attrs @> '{"wireless": true}'\`)? \`?\` tests whether a top-level key (or array string element) exists.
- Modifications always produce a **new** value: \`jsonb_set(doc, '{path}', new_value)\`, \`doc || '{"k": 1}'\` (shallow merge), \`doc - 'key'\` (remove). Updating one key rewrites the whole value in a new row version (MVCC), and large values are stored compressed out of line (TOAST).

A **GIN index** on a jsonb column indexes keys and values so that \`@>\`, \`?\`, \`?|\`, \`?&\`, \`@?\` and \`@@\` can be answered without scanning every row.`,

  subtopics: [
    {
      title: "json vs jsonb",
      body: `| | json | jsonb |
|---|---|---|
| Storage | Original text | Parsed binary |
| Preserves whitespace, key order, duplicates | Yes | No (last duplicate wins, keys sorted) |
| Insert cost | Lower (validation only) | Slightly higher (parse and convert) |
| Read / query cost | Re-parsed on every access | Fast |
| Containment (\`@>\`), existence (\`?\`) | No | Yes |
| GIN indexing | No | Yes |
| Equality comparison | No \`=\` operator | Yes |

Use **jsonb** by default. Use json only if you must reproduce the exact input text (e.g. to verify a signed webhook payload byte for byte).`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT '{"b": 1, "a": 2, "a": 3}'::json::text  AS json_keeps_text,
       '{"b": 1, "a": 2, "a": 3}'::jsonb::text AS jsonb_normalised,
       '{"price": 1.50}'::jsonb = '{"price": 1.5}'::jsonb AS numeric_equal;`,
      },
    },
    {
      title: "Extracting values: ->, ->>, #>, #>>",
      body: `Chain \`->\` to navigate objects (by key) and arrays (by zero-based index; negative indexes count from the end), finishing with \`->>\` to get text. Cast text results for comparisons: \`(attrs->>'battery_hours')::int > 20\`. Comparing \`attrs->'battery_hours' > '20'\` compares jsonb values, which works for numbers but is easy to get wrong with strings.

Missing keys return NULL rather than raising errors, which is convenient but means a typo in a key name silently returns nothing. PostgreSQL 14+ also supports **subscripting**: \`attrs['brand']\` (returns jsonb) and \`UPDATE … SET attrs['brand'] = '"Acme"'\`.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT doc -> 'customer'                  AS customer_jsonb,
       doc -> 'customer' ->> 'name'        AS customer_name,
       doc #>> '{items,0,sku}'             AS first_sku,
       doc -> 'items' -> -1 ->> 'qty'      AS last_qty,
       jsonb_typeof(doc -> 'items')        AS items_type
FROM (SELECT '{"customer": {"name": "Ava"},
               "items": [{"sku": "A1", "qty": 2}, {"sku": "B7", "qty": 5}]}'::jsonb AS doc) d;`,
      },
    },
    {
      title: "Containment, existence and SQL/JSON path",
      body: `- \`doc @> '{"wireless": true}'\`: the document contains this key/value (nested objects and arrays match recursively; \`'{"colors": ["black"]}'\` matches any array containing "black").
- \`doc ? 'battery_hours'\`: the key exists at the top level. \`?|\` any of an array of keys, \`?&\` all of them.
- **SQL/JSON path** (PostgreSQL 12+) is a small query language: \`$.colors[*] ? (@ == "silver")\`. \`doc @? 'path'\` asks whether the path returns any item; \`doc @@ 'predicate'\` evaluates a boolean predicate such as \`'$.battery_hours > 25'\`. \`jsonb_path_query(doc, path)\` returns matching items as rows.

PostgreSQL 17 also added the SQL-standard \`JSON_TABLE\`, \`JSON_VALUE\`, \`JSON_QUERY\` and \`JSON_EXISTS\` functions.`,
    },
    {
      title: "Building JSON from rows and expanding JSON into rows",
      body: `**Building:** \`to_jsonb(row)\` turns a row into an object; \`jsonb_build_object('k', v, …)\` builds one explicitly; \`jsonb_agg(expr ORDER BY …)\` aggregates rows into an array. Combining them returns a nested API response in one query, with no N+1 round trips.

**Expanding:** \`jsonb_array_elements(arr)\` (and \`_text\`) turns an array into rows; \`jsonb_each(obj)\` / \`jsonb_each_text\` turn an object into key/value rows; \`jsonb_to_recordset(arr) AS x(col type, …)\` turns an array of objects into typed rows, perfect for bulk-inserting a JSON payload into a real table. These are set-returning functions, so in FROM they are implicitly LATERAL and can reference earlier tables.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- JSON payload (e.g. from an API request) to typed rows
SELECT x.sku, x.qty, x.qty * 2 AS doubled
FROM jsonb_to_recordset('[{"sku": "A1", "qty": 2}, {"sku": "B7", "qty": 5}]')
     AS x(sku text, qty int);`,
      },
    },
    {
      title: "Updating documents: jsonb_set, || and -",
      body: `- \`jsonb_set(doc, '{path}', value [, create_missing])\` replaces (or adds) the value at a path. The value must be jsonb: \`'25'\`, \`'"text"'\` (note the inner double quotes) or \`to_jsonb(expr)\`.
- \`doc || '{"warranty_years": 2}'\` merges top-level keys (right side wins). It is shallow: merging \`{"a": {"x": 1}}\` with \`{"a": {"y": 2}}\` replaces \`a\` entirely.
- \`doc - 'key'\` removes a key; \`doc - '{k1,k2}'::text[]\` several; \`doc #- '{path}'\` a nested element.

Watch operator precedence: \`doc || '{…}' - 'key'\` is parsed as \`doc || ('{…}' - 'key')\` and fails on unknown types. Add parentheses and casts: \`(doc || '{…}'::jsonb) - 'key'\`.`,
    },
    {
      title: "Indexing JSONB and choosing JSONB vs columns",
      body: `| Index | Supports | Size |
|---|---|---|
| \`GIN (attrs)\` (default \`jsonb_ops\`) | \`@>\`, \`?\`, \`?|\`, \`?&\`, \`@?\`, \`@@\` | Larger: indexes every key and value separately |
| \`GIN (attrs jsonb_path_ops)\` | \`@>\`, \`@?\`, \`@@\` only | Smaller and faster for containment (hashes of full paths) |
| B-tree expression \`((attrs->>'brand'))\` | \`=\`, ranges, ORDER BY on one extracted key | Small, very selective |

**Use columns** for attributes that every row has, that you filter, join, sort or aggregate on often, or that need constraints (NOT NULL, foreign keys, CHECK). The planner keeps statistics for columns but has only rough estimates for expressions inside JSON. **Use JSONB** for sparse, varying or externally defined attributes. A common design: relational columns for the core plus an \`attrs jsonb\` column, with frequently queried keys promoted to generated columns (\`brand text GENERATED ALWAYS AS (attrs->>'brand') STORED\`).`,
    },
  ],

  syntax: {
    body: "JSONB operators and functions at a glance:",
    code: {
      language: "sql",
      code: `doc -> 'key'          doc -> 0          -- jsonb by key / array index
doc ->> 'key'                             -- text
doc #> '{a,b,0}'      doc #>> '{a,b,0}'   -- by path (jsonb / text)
doc @> '{"k": "v"}'   '{"k":"v"}' <@ doc  -- containment
doc ? 'k'   doc ?| array['a','b']   doc ?& array['a','b']
doc @? '$.items[*] ? (@.qty > 3)'         -- path returns any item?
doc @@ '$.total > 100'                    -- path predicate true?

jsonb_build_object('k', v, ...)   jsonb_build_array(...)   to_jsonb(row)
jsonb_agg(expr ORDER BY ...)      jsonb_object_agg(key, value)
jsonb_array_elements(arr)  jsonb_each(obj)  jsonb_to_recordset(arr) AS x(c type)
jsonb_set(doc, '{path}', new_value)   doc || other   doc - 'key'   doc #- '{path}'

CREATE INDEX ON t USING gin (doc);                  -- jsonb_ops
CREATE INDEX ON t USING gin (doc jsonb_path_ops);   -- containment only, smaller`,
    },
  },

  examples: [
    {
      id: "attrs-column",
      title: "Flexible product attributes",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `ALTER TABLE products ADD COLUMN attrs jsonb NOT NULL DEFAULT '{}';

UPDATE products SET attrs = '{"brand": "Acme", "wireless": true, "colors": ["black", "silver"]}' WHERE id = 4;
UPDATE products SET attrs = '{"brand": "Sonora", "wireless": true, "battery_hours": 30, "colors": ["black"]}' WHERE id = 5;
UPDATE products SET attrs = '{"brand": "Acme", "wireless": true, "battery_hours": 20}' WHERE id = 6;
UPDATE products SET attrs = '{"brand": "Keyco", "wireless": false, "switches": "brown"}' WHERE id = 3;

SELECT id, name, attrs ->> 'brand' AS brand,
       (attrs ->> 'battery_hours')::int AS battery_hours
FROM products
WHERE attrs ? 'brand'
ORDER BY id;`,
      explanation: "Each product stores only the attributes that apply to it. `->>` extracts text, which is cast to int for numeric use. Products without a battery get NULL rather than an error. Core facts (price, stock, category) stay in typed, constrained columns.",
    },
    {
      id: "containment-path",
      title: "Containment and JSON path queries",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `ALTER TABLE products ADD COLUMN attrs jsonb NOT NULL DEFAULT '{}';
UPDATE products SET attrs = '{"brand": "Acme", "wireless": true, "colors": ["black", "silver"]}' WHERE id = 4;
UPDATE products SET attrs = '{"brand": "Sonora", "wireless": true, "battery_hours": 30, "colors": ["black"]}' WHERE id = 5;
UPDATE products SET attrs = '{"brand": "Acme", "wireless": true, "battery_hours": 20}' WHERE id = 6;

SELECT id, name,
       attrs @> '{"wireless": true}'                 AS is_wireless,
       attrs @> '{"colors": ["silver"]}'             AS comes_in_silver,
       attrs @? '$.colors[*] ? (@ == "black")'       AS has_black_path,
       attrs @@ '$.battery_hours > 25'               AS long_battery
FROM products
WHERE id IN (4, 5, 6)
ORDER BY id;`,
      explanation: "`@>` checks that the document contains the given structure; arrays match if they contain the listed elements. The path operators express conditions inside arrays and comparisons. For product 4, `$.battery_hours > 25` has no value to compare, so `@@` returns NULL (unknown) rather than false.",
    },
    {
      id: "build-order-doc",
      title: "Building a nested API response",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `SELECT jsonb_build_object(
         'order_id', o.id,
         'status',   o.status,
         'customer', jsonb_build_object('name', c.name, 'country', c.country),
         'items',    jsonb_agg(jsonb_build_object(
                        'product', p.name,
                        'qty',     oi.quantity,
                        'price',   oi.unit_price) ORDER BY p.name),
         'total',    sum(oi.quantity * oi.unit_price)
       ) AS order_json
FROM orders o
JOIN customers   c  ON c.id = o.customer_id
JOIN order_items oi ON oi.order_id = o.id
JOIN products    p  ON p.id = oi.product_id
WHERE o.id = 5
GROUP BY o.id, o.status, c.name, c.country;`,
      explanation: "One query returns exactly the shape an API endpoint needs: order fields, a nested customer object and an items array. The application serialises it directly, avoiding one query per item (the N+1 problem). `jsonb_agg(… ORDER BY …)` controls the array order.",
    },
    {
      id: "update-jsonb",
      title: "Updating parts of a document",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `ALTER TABLE products ADD COLUMN attrs jsonb NOT NULL DEFAULT '{}';
UPDATE products SET attrs = '{"brand": "Acme", "wireless": true, "battery_hours": 20}' WHERE id = 6;

UPDATE products
SET attrs = jsonb_set(attrs, '{battery_hours}', '25')         -- replace a value
WHERE id = 6;

UPDATE products
SET attrs = (attrs || '{"warranty_years": 2}'::jsonb) - 'wireless'  -- merge, then remove
WHERE id = 6;

SELECT attrs, attrs::text AS as_text FROM products WHERE id = 6;`,
      explanation: "Each modification builds a new jsonb value and writes a new row version. Note the parentheses and the explicit `::jsonb` cast: without them, `-` binds to the string literal first and PostgreSQL cannot resolve the operator. In the text output, keys appear in jsonb's internal order (shorter keys first, then alphabetical).",
    },
    {
      id: "gin-index",
      title: "Real-world: GIN index for an event store",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE events (
  id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  payload jsonb NOT NULL
);

INSERT INTO events (payload)
SELECT jsonb_build_object(
         'type',    (ARRAY['page_view', 'click', 'purchase'])[g % 3 + 1],
         'user_id', g % 1000,
         'meta',    jsonb_build_object('country', (ARRAY['UK', 'DE', 'FR', 'US'])[g % 4 + 1]))
FROM generate_series(1, 20000) AS g;

CREATE INDEX events_payload_gin ON events USING gin (payload jsonb_path_ops);
ANALYZE events;

EXPLAIN SELECT count(*) FROM events
WHERE payload @> '{"type": "purchase", "meta": {"country": "DE"}}';`,
      explanation: "The plan uses a **Bitmap Index Scan on events_payload_gin** followed by a Bitmap Heap Scan: the GIN index finds rows whose payload contains the given nested structure without reading every document. `jsonb_path_ops` is ideal here because the workload only uses containment; for `?` key-existence queries you would need the default `jsonb_ops` class.",
    },
  ],

  internals: `### jsonb storage

A jsonb datum is a tree of containers. Each object container stores a header with the number of pairs, then a table of **JEntries** (type and offset/length), keys sorted by length and then bytewise, followed by values. Key lookup is therefore a binary search. Every 32nd JEntry stores an absolute offset (others store lengths), balancing compressibility with random access. Large documents (over about 2 kB) are compressed and moved to the **TOAST** table; reading one key still de-TOASTs and decompresses the whole value, which is why very large documents are slow to query even for one field.

### GIN index

GIN (Generalized Inverted Index) maps each **key** extracted from a document to a posting list (or posting tree) of row TIDs. \`jsonb_ops\` extracts every key and every value as separate items (flagged as key or value); a containment query looks up all its items and intersects the posting lists, then rechecks candidate rows. \`jsonb_path_ops\` extracts one hash per *path-to-value*, so its entries are fewer and more selective, but it cannot answer "does this key exist". New entries are first added to a **pending list** (fast inserts) and merged into the main structure in bulk by VACUUM or when the list exceeds \`gin_pending_list_limit\`.

### Statistics

The planner has no per-key statistics for jsonb contents; selectivity for \`@>\` uses fixed estimates. Expression indexes (e.g. on \`(attrs->>'brand')\`) or generated columns give the planner real statistics for frequently filtered keys.`,

  mistakes: [
    {
      title: "Comparing ->'key' instead of ->>'key' with text",
      explanation: "`->` returns jsonb, so comparing it to a plain string literal compares jsonb values: `attrs->'brand' = 'Acme'` tries to parse `Acme` as JSON and fails. Use `->>` for text, or compare against a JSON string literal.",
      wrong: { language: "sql", code: `SELECT * FROM products WHERE attrs -> 'brand' = 'Acme';  -- invalid input syntax for type json` },
      right: { language: "sql", code: `SELECT * FROM products WHERE attrs ->> 'brand' = 'Acme';\n-- or, index-friendly with GIN:\nSELECT * FROM products WHERE attrs @> '{"brand": "Acme"}';` },
    },
    {
      title: "Putting core relational data into JSON",
      explanation: "Storing `customer_id`, `price` or `status` inside a document loses types, NOT NULL, CHECK and foreign keys, and gives the planner no statistics. Queries become slower and data quality erodes. Keep anything you join, constrain or aggregate on in real columns.",
      wrong: { language: "sql", code: `CREATE TABLE orders (id int PRIMARY KEY, data jsonb);  -- customer_id, status, total all inside data` },
      right: { language: "sql", code: `CREATE TABLE orders (\n  id int PRIMARY KEY,\n  customer_id int NOT NULL REFERENCES customers(id),\n  status text NOT NULL,\n  metadata jsonb NOT NULL DEFAULT '{}'   -- optional extras only\n);` },
    },
    {
      title: "Passing plain text to jsonb_set",
      explanation: "The new value must be valid jsonb. `jsonb_set(doc, '{brand}', 'Acme')` fails because `Acme` is not JSON. Write `'\"Acme\"'` or `to_jsonb('Acme'::text)`.",
    },
    {
      title: "Expecting || to merge nested objects deeply",
      explanation: "`||` only merges top-level keys. `'{\"a\": {\"x\": 1}}' || '{\"a\": {\"y\": 2}}'` yields `{\"a\": {\"y\": 2}}`. Use `jsonb_set` on the nested path for deep updates.",
    },
  ],

  bestPractices: [
    "Use jsonb, not json, unless you must preserve the exact input text.",
    "Keep identifiers, foreign keys and frequently filtered or aggregated fields in typed columns; use jsonb for sparse or variable attributes.",
    "Query with containment (`@>`) where possible so a GIN index can be used; choose jsonb_path_ops if you only need containment.",
    "Add expression indexes or generated columns for hot keys (`(attrs->>'brand')`).",
    "Build API responses with jsonb_build_object/jsonb_agg to avoid N+1 queries.",
    "Validate document shape with CHECK constraints (`CHECK (jsonb_typeof(attrs) = 'object')`, `CHECK (attrs ? 'brand')`) where it matters.",
  ],

  interview: [
    {
      question: "What is the difference between json and jsonb?",
      answer: "json stores the original text and re-parses it on access; it preserves whitespace, key order and duplicate keys. jsonb stores a decomposed binary form with sorted, de-duplicated keys: slightly slower to write, much faster to query, and it supports containment/existence operators, equality and GIN indexes. jsonb is the default choice.",
      level: "beginner",
    },
    {
      question: "How would you index a jsonb column, and what is the difference between jsonb_ops and jsonb_path_ops?",
      answer: "With a GIN index. The default jsonb_ops indexes every key and value separately and supports `@>`, `?`, `?|`, `?&` and the path operators. jsonb_path_ops indexes a hash per path-to-value, so it is smaller and faster for containment but cannot support key-existence operators. For equality or range filters on one key, a B-tree expression index on `(doc->>'key')` is better.",
      level: "advanced",
    },
    {
      question: "When should you not use JSONB?",
      answer: "When data has a stable, known schema, needs constraints or foreign keys, is joined or aggregated frequently, or is updated field by field at high frequency (each update rewrites the whole document and creates a new row version). JSON also hides data from the planner's statistics. Use columns there and reserve jsonb for genuinely variable or external data.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "wireless-products",
      title: "Query JSONB attributes",
      difficulty: "easy",
      language: "sql",
      prompt: "The starter adds an `attrs jsonb` column and fills it for four products. Return `id`, `name` and `brand` (the `brand` attribute as text) of every product whose attributes contain `\"wireless\": true`, ordered by id.",
      requirements: ["Use the containment operator @>", "Extract brand with ->>", "Order by id"],
      starter: `ALTER TABLE products ADD COLUMN attrs jsonb NOT NULL DEFAULT '{}';
UPDATE products SET attrs = '{"brand": "Acme", "wireless": true, "colors": ["black", "silver"]}' WHERE id = 4;
UPDATE products SET attrs = '{"brand": "Sonora", "wireless": true, "battery_hours": 30}' WHERE id = 5;
UPDATE products SET attrs = '{"brand": "Acme", "wireless": true, "battery_hours": 20}' WHERE id = 6;
UPDATE products SET attrs = '{"brand": "Keyco", "wireless": false, "switches": "brown"}' WHERE id = 3;

SELECT id, name, attrs -> 'brand' AS brand
FROM products
ORDER BY id;
`,
      hints: [
        "Filter with `WHERE attrs @> '{\"wireless\": true}'`.",
        "`attrs -> 'brand'` returns jsonb; `attrs ->> 'brand'` returns text.",
      ],
      tests: [
        {
          description: "three wireless products with their brands",
          expected: [
            { id: 4, name: "Wireless Mouse", brand: "Acme" },
            { id: 5, name: "Noise-Cancelling Headphones", brand: "Sonora" },
            { id: 6, name: "Bluetooth Speaker", brand: "Acme" },
          ],
        },
        {
          description: "ordered by id",
          orderMatters: true,
          expected: [
            { id: 4, name: "Wireless Mouse", brand: "Acme" },
            { id: 5, name: "Noise-Cancelling Headphones", brand: "Sonora" },
            { id: 6, name: "Bluetooth Speaker", brand: "Acme" },
          ],
        },
      ],
      solution: `ALTER TABLE products ADD COLUMN attrs jsonb NOT NULL DEFAULT '{}';
UPDATE products SET attrs = '{"brand": "Acme", "wireless": true, "colors": ["black", "silver"]}' WHERE id = 4;
UPDATE products SET attrs = '{"brand": "Sonora", "wireless": true, "battery_hours": 30}' WHERE id = 5;
UPDATE products SET attrs = '{"brand": "Acme", "wireless": true, "battery_hours": 20}' WHERE id = 6;
UPDATE products SET attrs = '{"brand": "Keyco", "wireless": false, "switches": "brown"}' WHERE id = 3;

SELECT id, name, attrs ->> 'brand' AS brand
FROM products
WHERE attrs @> '{"wireless": true}'
ORDER BY id;`,
      explanation: "`@>` matches documents containing the key with that exact JSON value (the keyboard has `false`, and other products have no key at all). It is the operator a GIN index accelerates. `->>` returns the brand as text instead of a JSON string.",
    },
    {
      kind: "code",
      id: "customer-orders-json",
      title: "Build nested JSON per customer",
      difficulty: "medium",
      language: "sql",
      prompt: "For customers 1 and 2, return `name` and `orders`: a jsonb **array** of objects `{\"order_id\": …, \"status\": …}` for each of their orders, ordered by order id inside the array. Order the result rows by name.",
      requirements: ["One row per customer", "Use jsonb_agg with jsonb_build_object", "Array elements ordered by order id"],
      starter: `SELECT c.name, o.id AS order_id, o.status
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE c.id IN (1, 2)
ORDER BY c.name, o.id;
`,
      hints: [
        "Group by customer and aggregate: `jsonb_agg(… ORDER BY o.id)`.",
        "Each element: `jsonb_build_object('order_id', o.id, 'status', o.status)`.",
      ],
      tests: [
        {
          description: "two customers with nested order arrays",
          orderMatters: true,
          expected: [
            {
              name: "Ava Patel",
              orders: [
                { order_id: 1, status: "delivered" },
                { order_id: 4, status: "delivered" },
                { order_id: 13, status: "paid" },
              ],
            },
            {
              name: "Ben Carter",
              orders: [
                { order_id: 2, status: "delivered" },
                { order_id: 19, status: "cancelled" },
              ],
            },
          ],
        },
        {
          description: "one row per customer",
          expected: [
            {
              name: "Ava Patel",
              orders: [
                { order_id: 1, status: "delivered" },
                { order_id: 4, status: "delivered" },
                { order_id: 13, status: "paid" },
              ],
            },
            {
              name: "Ben Carter",
              orders: [
                { order_id: 2, status: "delivered" },
                { order_id: 19, status: "cancelled" },
              ],
            },
          ],
        },
      ],
      solution: `SELECT c.name,
       jsonb_agg(jsonb_build_object('order_id', o.id, 'status', o.status) ORDER BY o.id) AS orders
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE c.id IN (1, 2)
GROUP BY c.id, c.name
ORDER BY c.name;`,
      explanation: "jsonb_build_object turns each order row into an object, and jsonb_agg collects them per customer into an array, ordered by the ORDER BY inside the aggregate. This is how a single query can return the nested JSON an API endpoint needs.",
    },
    {
      kind: "code",
      id: "color-counts",
      title: "Expand JSON arrays into rows",
      difficulty: "medium",
      language: "sql",
      prompt: "Using the starter's `attrs` data, count how many products are available in each colour. Return `color` and `products`, ordered by color.",
      requirements: ["Expand the `colors` array with jsonb_array_elements_text", "Group by colour"],
      starter: `ALTER TABLE products ADD COLUMN attrs jsonb NOT NULL DEFAULT '{}';
UPDATE products SET attrs = '{"brand": "Acme", "colors": ["black", "silver"]}' WHERE id = 4;
UPDATE products SET attrs = '{"brand": "Sonora", "colors": ["black"]}' WHERE id = 5;
UPDATE products SET attrs = '{"brand": "Keyco", "colors": ["white", "black"]}' WHERE id = 3;
UPDATE products SET attrs = '{"brand": "Acme"}' WHERE id = 6;

SELECT id, attrs -> 'colors' AS colors FROM products WHERE attrs ? 'colors';
`,
      hints: [
        "In FROM: `FROM products p, jsonb_array_elements_text(p.attrs -> 'colors') AS color` (set-returning functions are implicitly LATERAL).",
        "Products without a `colors` key produce no rows, so they drop out automatically.",
        "`GROUP BY color` and `count(*)`.",
      ],
      tests: [
        {
          description: "three colours counted",
          orderMatters: true,
          expected: [
            { color: "black", products: 3 },
            { color: "silver", products: 1 },
            { color: "white", products: 1 },
          ],
        },
        {
          description: "black appears on three products",
          expected: [
            { color: "black", products: 3 },
            { color: "silver", products: 1 },
            { color: "white", products: 1 },
          ],
        },
      ],
      solution: `ALTER TABLE products ADD COLUMN attrs jsonb NOT NULL DEFAULT '{}';
UPDATE products SET attrs = '{"brand": "Acme", "colors": ["black", "silver"]}' WHERE id = 4;
UPDATE products SET attrs = '{"brand": "Sonora", "colors": ["black"]}' WHERE id = 5;
UPDATE products SET attrs = '{"brand": "Keyco", "colors": ["white", "black"]}' WHERE id = 3;
UPDATE products SET attrs = '{"brand": "Acme"}' WHERE id = 6;

SELECT color, count(*) AS products
FROM products p,
     jsonb_array_elements_text(p.attrs -> 'colors') AS color
GROUP BY color
ORDER BY color;`,
      explanation: "`jsonb_array_elements_text` produces one text row per array element for each product (a lateral expansion), turning the nested array into ordinary rows that GROUP BY can count. For a NULL array (no `colors` key) it returns no rows.",
    },
  ],

  quiz: [
    {
      id: "q-arrow",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is the type of `'{\"a\": 1}'::jsonb ->> 'a'`?",
      options: ["jsonb", "integer", "text", "numeric"],
      answer: 2,
      explanation: "`->>` always returns text; `->` returns jsonb. Cast the text to use it as a number.",
    },
    {
      id: "q-dup-keys",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `SELECT '{\"a\": 1, \"a\": 2}'::jsonb::text` return?",
      options: ["{\"a\": 1, \"a\": 2}", "{\"a\": 1}", "{\"a\": 2}", "An error"],
      answer: 2,
      explanation: "jsonb keeps only the last value for a duplicate key. json would preserve the original text.",
    },
    {
      id: "q-path-ops",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Queries use only `payload @> '{…}'`. Which index is the best fit?",
      options: [
        "B-tree on payload",
        "GIN (payload jsonb_path_ops)",
        "Hash index on payload",
        "GIN (payload) with jsonb_ops because it supports more operators",
      ],
      answer: 1,
      optionNotes: ["B-tree cannot answer containment.", null, "Hash indexes support only whole-value equality.", "It works, but it is larger and slower for pure containment workloads."],
      explanation: "jsonb_path_ops indexes hashed paths to values: smaller and faster for containment-only workloads.",
    },
    {
      id: "q-precedence",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Why does `UPDATE products SET attrs = attrs || '{\"x\": 1}' - 'wireless'` fail with *operator is not unique: unknown - unknown*?",
      options: [
        "|| is not defined for jsonb",
        "`-` binds tighter than `||`, so PostgreSQL tries to subtract from an untyped string literal",
        "Keys cannot be removed from jsonb",
        "UPDATE cannot use operators",
      ],
      answer: 1,
      explanation: "`-` has higher precedence, so the expression is `attrs || ('{…}' - 'wireless')`, with two untyped literals. Write `(attrs || '{\"x\": 1}'::jsonb) - 'wireless'`.",
    },
    {
      id: "q-jsonb-vs-cols",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Moving every column of a table into a single jsonb column usually makes queries faster because there are fewer columns.",
      answer: false,
      explanation: "It loses types, constraints and planner statistics, makes every field update rewrite the whole document, and forces expression indexes for every filter. Keep stable, frequently queried fields as columns.",
    },
  ],

  recap: [
    "Prefer jsonb: binary, de-duplicated, fast to query, indexable; json only preserves raw text.",
    "`->` returns jsonb, `->>` text; `#>`/`#>>` navigate paths; `@>` tests containment; `?` key existence.",
    "Build nested JSON with jsonb_build_object + jsonb_agg; expand with jsonb_array_elements, jsonb_each, jsonb_to_recordset.",
    "Update with jsonb_set, || (shallow merge) and -, minding operator precedence.",
    "Index containment with GIN (jsonb_path_ops for containment only); keep core relational data in columns.",
  ],

  flashcards: [
    { id: "fc-json-jsonb", kind: "definition", front: "json vs jsonb", back: "json: original text, re-parsed on access. jsonb: parsed binary, sorted and de-duplicated keys, indexable with GIN." },
    { id: "fc-arrows", kind: "syntax", front: "-> vs ->>", back: "`->` returns jsonb (keep navigating); `->>` returns text (compare, cast, display)." },
    { id: "fc-contain", kind: "syntax", front: "Find rows whose doc has brand Acme, index-friendly", back: "`WHERE doc @> '{\"brand\": \"Acme\"}'` with a GIN index on doc." },
    { id: "fc-pathops", kind: "interview", front: "jsonb_path_ops vs jsonb_ops", back: "path_ops: smaller, faster, containment/path operators only. jsonb_ops (default): also supports ?, ?|, ?& key existence." },
  ],

  references: [
    { label: "PostgreSQL docs: JSON Types", url: "https://www.postgresql.org/docs/current/datatype-json.html" },
    { label: "PostgreSQL docs: JSON Functions and Operators", url: "https://www.postgresql.org/docs/current/functions-json.html" },
    { label: "PostgreSQL docs: GIN Indexes (jsonb operator classes)", url: "https://www.postgresql.org/docs/current/gin-builtin-opclasses.html" },
  ],
};

const databaseObjects: Module = {
  slug: "database-objects",
  title: "Views, Functions, Triggers and JSONB",
  level: "advanced",
  introduction: `PostgreSQL is more than tables and queries. This module covers the objects that let you package and automate logic inside the database: views and materialized views for reusable or precomputed queries, functions, stored procedures and triggers for logic that every writer must respect, and JSONB for semi-structured data that does not fit fixed columns. For each, you will learn how it works internally and when it is the wrong tool.`,
  objectives: [
    "Create views and materialized views and choose a refresh strategy",
    "Write SQL and PL/pgSQL functions and procedures with correct volatility",
    "Implement triggers for timestamps, auditing and validation, and recognise their risks",
    "Store, query, build, update and index JSONB documents",
  ],
  lessons: [viewsAndMaterializedViews, functionsProceduresTriggers, jsonAndJsonb],
  quiz: [
    {
      id: "m10-dashboard",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A dashboard aggregates 50 million orders; numbers may be up to 15 minutes old and readers must never be blocked. What fits best?",
      options: [
        "A plain view",
        "A materialized view with a unique index, refreshed CONCURRENTLY every 15 minutes",
        "A trigger that recomputes the full aggregate on every insert",
        "A jsonb column on each order",
      ],
      answer: 1,
      explanation: "The materialized view precomputes the heavy aggregate; CONCURRENTLY with a unique index keeps readers unblocked during refreshes.",
    },
    {
      id: "m10-volatile",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "An expression index on `category_label(category_id)` returns outdated labels after categories are renamed. What is the root cause?",
      options: [
        "The index needs REINDEX daily",
        "The function reads a table but was declared IMMUTABLE",
        "Expression indexes do not support text",
        "The function should be VOLATILE STRICT",
      ],
      answer: 1,
      explanation: "Index entries are computed at write time. A function that reads other tables is not immutable; declaring it so lets PostgreSQL store values that go stale.",
    },
    {
      id: "m10-proc",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Only procedures, not functions, can issue COMMIT inside their body.",
      answer: true,
      explanation: "Procedures invoked by CALL outside an explicit transaction block can control transactions; functions always run within the caller's transaction.",
    },
    {
      id: "m10-jsonb-key",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Which operator tests whether a jsonb object has a top-level key `brand`?",
      options: ["`attrs @> 'brand'`", "`attrs ? 'brand'`", "`attrs -> 'brand'`", "`attrs #> 'brand'`"],
      answer: 1,
      explanation: "`?` tests key existence. `@>` tests containment of a JSON structure, `->` extracts a value.",
    },
    {
      id: "m10-trigger-timing",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "You need to lower-case emails before the UNIQUE index is checked. Which trigger type?",
      options: ["AFTER INSERT ROW", "BEFORE INSERT ROW", "AFTER INSERT STATEMENT", "INSTEAD OF INSERT"],
      answer: 1,
      explanation: "Only BEFORE ROW triggers can modify NEW before the row is written and constraints are checked.",
    },
  ],
  assignment: {
    title: "Product catalogue platform layer",
    brief: "Extend the shop schema with database-level features that a catalogue service would rely on: flexible attributes, history, reusable queries and a precomputed bestseller list.",
    requirements: [
      "Add `attrs jsonb NOT NULL DEFAULT '{}'` to products with a CHECK that it is an object, populate it for at least six products, and add a GIN index",
      "Create a `product_catalog` view joining categories (with breadcrumb via the category parent) and exposing brand from attrs",
      "Add `updated_at` maintained by a BEFORE UPDATE trigger and a `price_history` table filled by an AFTER UPDATE trigger only when price changes",
      "Create a `bestsellers` materialized view (units and revenue per product, excluding cancelled orders) with a unique index",
      "Write a SQL function `products_by_attr(key text, value text)` returning SETOF products using containment",
    ],
    acceptanceCriteria: [
      "Updating a product's stock sets updated_at but adds no price_history row; changing its price adds exactly one",
      "`EXPLAIN` of a containment query on a larger generated dataset shows the GIN index being used",
      "`REFRESH MATERIALIZED VIEW CONCURRENTLY bestsellers` succeeds and reflects newly inserted order items",
      "Every function declares the correct volatility and the reasoning is written down",
    ],
    stretchGoals: ["Make `product_catalog` writable for price changes with an INSTEAD OF UPDATE trigger", "Replace the row-level price history trigger with a statement-level trigger using transition tables and compare their cost on a 100,000-row update"],
  },
  summary: [
    "Views give queries a name and are expanded at planning time; materialized views store results until refreshed.",
    "Functions encapsulate reusable logic; volatility labels must be honest; procedures add transaction control.",
    "Triggers enforce invariants every writer must respect; keep them small, visible and fast.",
    "JSONB stores flexible documents with rich operators and GIN indexing; core relational data still belongs in columns.",
  ],
};

export default databaseObjects;
