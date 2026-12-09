import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Aggregate functions and GROUP BY                                  */
/* -------------------------------------------------------------------------- */

const aggregatesAndGroupBy: Lesson = {
  slug: "aggregates-and-group-by",
  title: "Aggregate Functions and GROUP BY",
  level: "beginner",
  minutes: 35,
  summary: "Summarise many rows into one with count, sum, avg, min and max, split the summary into groups with GROUP BY, and use FILTER, string_agg and date_trunc for real reports.",
  objectives: [
    "Use count(*), count(column) and count(DISTINCT column) correctly",
    "Explain how aggregates treat NULL and empty inputs",
    "Group rows with GROUP BY and know which columns may appear in the SELECT list",
    "Compute several conditional aggregates in one pass with FILTER",
    "Build time-series reports with date_trunc and lists with string_agg / array_agg",
  ],
  keyConcepts: ["Aggregate function", "count(*) vs count(col)", "count(DISTINCT)", "GROUP BY", "Functional dependency", "FILTER clause", "string_agg / array_agg", "date_trunc", "HashAggregate vs GroupAggregate"],

  what: `An **aggregate function** takes a set of rows and returns a single value: \`count(*)\` counts rows, \`sum(price)\` adds values, \`avg\`, \`min\` and \`max\` do what their names say. Without \`GROUP BY\`, the whole (filtered) table is one set, so the query returns exactly one row.

\`GROUP BY\` splits the rows into **groups** that share the same values in the listed columns and computes the aggregates once per group. "Orders per status", "revenue per product", "sign-ups per month" are all \`GROUP BY\` queries. The result has one row per distinct group key.`,

  why: `Dashboards, invoices, analytics and monitoring are built from aggregates. Computing them in the database instead of in application code matters because:

- **Data volume.** Sending 10 million order rows to the application to add them up wastes network and memory; the database returns one number per group.
- **Correctness.** Aggregates have precise rules for NULLs and duplicates (\`count(DISTINCT customer_id)\`) that are easy to get wrong in hand-written loops.
- **Performance.** PostgreSQL can aggregate using hashing, pre-sorted indexes and parallel workers.

Misunderstanding aggregates is also a top source of wrong numbers in reports: counting NULLs you did not mean to, averaging over the wrong rows, or double counting after a join.`,

  how: `Logically, after \`FROM\` and \`WHERE\` have produced the input rows:

1. **GROUP BY** partitions the rows by the values of the grouping expressions. All rows with equal keys (NULLs are treated as equal here) form one group.
2. Each aggregate function keeps a **transition state** per group (for \`avg\`: a running sum and count), updates it with every row, and produces a final value when the group is complete.
3. **SELECT** then produces one output row per group. Each output expression must be either a grouping key, an aggregate, or something computed from those, because any other column could have many different values within a group.

Physically the planner chooses between **HashAggregate** (build a hash table keyed by the group values; no sort needed) and **GroupAggregate** (sort rows by the key, or read them pre-sorted from an index, and emit each group when the key changes).`,

  subtopics: [
    {
      title: "count(*), count(column) and count(DISTINCT column)",
      body: `- \`count(*)\` counts **rows**, regardless of contents.
- \`count(col)\` counts rows where \`col\` is **not NULL**.
- \`count(DISTINCT col)\` counts distinct non-NULL values.

One review in the dataset has a NULL \`body\`, so the three forms give different answers. Picking the wrong one is a very common reporting bug.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT count(*)                    AS reviews,
       count(body)                 AS reviews_with_text,
       count(DISTINCT customer_id) AS distinct_reviewers
FROM reviews;`,
      },
    },
    {
      title: "sum, avg, min, max and NULL handling",
      body: `All aggregates except \`count(*)\` **ignore NULL inputs**: \`avg(rating)\` divides by the number of non-NULL ratings, not by the number of rows. Over an **empty** input, \`count\` returns 0 but \`sum\`, \`avg\`, \`min\` and \`max\` return **NULL**, so wrap them with \`coalesce(sum(x), 0)\` when a report must show zero.

Types matter: \`sum\` of an \`integer\` column returns \`bigint\`, \`avg\` of integers returns \`numeric\` (with many decimal places: use \`round(avg(x), 2)\`), and \`min\`/\`max\` work on any sortable type including text and dates.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT sum(price)                 AS total,          -- NULL, not 0
       coalesce(sum(price), 0)    AS total_or_zero,
       count(*)                   AS how_many,       -- 0
       max(name)                  AS last_name_alphabetically
FROM products
WHERE price > 10000;             -- matches no rows`,
      },
    },
    {
      title: "GROUP BY rules",
      body: `Every column in the SELECT list that is not inside an aggregate must appear in \`GROUP BY\`; otherwise PostgreSQL raises \`column "x" must appear in the GROUP BY clause or be used in an aggregate function\`. There is one exception: if you group by a table's **primary key**, you may select any other column of that table, because it is *functionally dependent* on the key (one key → one value).

You can group by expressions (\`GROUP BY date_trunc('month', ordered_at)\`) and, as a PostgreSQL convenience, by output column position (\`GROUP BY 1\`) or output alias. Grouping by several columns creates one group per distinct **combination**.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Grouping by the primary key lets us select other customer columns
SELECT c.id, c.name, c.country, count(o.id) AS orders
FROM customers AS c
JOIN orders AS o ON o.customer_id = c.id
GROUP BY c.id
ORDER BY orders DESC, c.id
LIMIT 5;`,
      },
    },
    {
      title: "Conditional aggregates with FILTER",
      body: `\`agg(...) FILTER (WHERE condition)\` feeds only the rows matching the condition into that one aggregate. It lets you compute many conditional metrics in a **single pass** over the data, instead of one query per condition or awkward \`sum(CASE WHEN … THEN 1 ELSE 0 END)\` expressions (which also work and are portable to databases without FILTER).`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT customer_id,
       count(*)                                        AS orders,
       count(*) FILTER (WHERE status = 'delivered')    AS delivered,
       count(*) FILTER (WHERE status = 'cancelled')    AS cancelled
FROM orders
GROUP BY customer_id
ORDER BY customer_id;`,
      },
    },
    {
      title: "string_agg, array_agg and time buckets",
      body: `\`string_agg(expr, separator ORDER BY …)\` concatenates values into one string and \`array_agg(expr ORDER BY …)\` builds an array. Without the inner \`ORDER BY\`, the order of elements is unspecified.

For time series, group by a **bucket**: \`date_trunc('month', ts)\` rounds a date or timestamp down to the start of its month (also \`'day'\`, \`'week'\`, \`'quarter'\`, \`'year'\`, \`'hour'\`). \`to_char(ts, 'YYYY-MM')\` produces a label instead. Note that buckets with no rows simply do not appear; to show empty months you join to a generated series (\`generate_series\`), covered with joins.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT date_trunc('month', ordered_at)::date::text AS month,
       count(*)                                    AS orders,
       array_agg(id ORDER BY id)                   AS order_ids,
       string_agg(DISTINCT status, ', ')           AS statuses
FROM orders
GROUP BY 1
ORDER BY 1;`,
      },
    },
  ],

  syntax: {
    body: "Aggregates appear in the SELECT list (and HAVING / ORDER BY). Optional parts are in brackets:",
    code: {
      language: "sql",
      code: `SELECT group_col1, group_col2,
       agg_function([DISTINCT] expr [ORDER BY sort_expr]) [FILTER (WHERE cond)] AS alias
FROM table
[WHERE row_condition]           -- filters rows BEFORE grouping
GROUP BY group_col1, group_col2 -- one output row per distinct combination
[ORDER BY ...];

-- Common aggregates
count(*)  count(expr)  count(DISTINCT expr)
sum(expr) avg(expr)    min(expr)  max(expr)
string_agg(expr, ', ' ORDER BY expr)   array_agg(expr ORDER BY expr)
bool_and(expr)  bool_or(expr)  -- every / any`,
    },
  },

  examples: [
    {
      id: "whole-table",
      title: "One summary row for the whole table",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `SELECT count(*)              AS products,
       min(price)            AS cheapest,
       max(price)            AS most_expensive,
       round(avg(price), 2)  AS average_price,
       sum(stock)            AS units_in_stock
FROM products
WHERE active;`,
      explanation: "Without GROUP BY, all rows that pass the WHERE clause form a single group, so the result is exactly one row. The inactive Retro Radio is excluded before aggregation. `round(avg(price), 2)` tidies the numeric average.",
    },
    {
      id: "group-by-status",
      title: "Orders per status",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `SELECT status, count(*) AS orders
FROM orders
GROUP BY status
ORDER BY orders DESC, status;`,
      explanation: "GROUP BY status creates one group per distinct status (five groups). `count(*)` is evaluated per group. Ordering by the aggregate alias is allowed because ORDER BY runs after SELECT; the tie-breaker on `status` makes the order deterministic.",
    },
    {
      id: "revenue-per-product",
      title: "Revenue per product from line items",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `SELECT product_id,
       sum(quantity)              AS units_sold,
       sum(quantity * unit_price) AS revenue,
       count(DISTINCT order_id)   AS orders
FROM order_items
GROUP BY product_id
ORDER BY revenue DESC
LIMIT 5;`,
      explanation: "Aggregates can take expressions: `sum(quantity * unit_price)` multiplies per row, then sums per group. `unit_price` is the price at the time of the order, which may differ from the current `products.price`, so revenue must come from line items. Joining to `products` to show names is covered in the Joins lesson.",
    },
    {
      id: "multi-column-group",
      title: "Grouping by two columns and by expressions",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `SELECT to_char(ordered_at, 'YYYY-"Q"Q')           AS quarter,
       status,
       count(*)                                    AS orders
FROM orders
WHERE status <> 'cancelled'
GROUP BY quarter, status
ORDER BY quarter, orders DESC, status;`,
      explanation: "Each group is a (quarter, status) combination. Combinations that never occur produce no row. `to_char` with the `Q` pattern builds a label such as `2024-Q1`; double-quoted text inside the pattern is copied literally. PostgreSQL lets GROUP BY use the output alias `quarter`.",
    },
    {
      id: "kpi-dashboard",
      title: "Real-world: a KPI row with FILTER",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `SELECT count(*)                                              AS total_orders,
       count(*) FILTER (WHERE status IN ('paid', 'shipped', 'delivered')) AS successful,
       count(*) FILTER (WHERE status = 'cancelled')          AS cancelled,
       round(100.0 * count(*) FILTER (WHERE status = 'cancelled') / count(*), 1)
                                                             AS cancel_rate_pct,
       count(DISTINCT customer_id)                           AS active_customers,
       min(ordered_at)::text                                 AS first_order,
       max(ordered_at)::text                                 AS last_order
FROM orders;`,
      explanation: "A dashboard tile set computed in one table scan. FILTER restricts individual aggregates while the rest still see all rows. `100.0 * …` forces numeric division; `2 / 20` with integers would be 0. Queries like this back admin dashboards and are good candidates for materialized views once tables grow.",
    },
  ],

  internals: `### Transition functions

Each aggregate is defined in \`pg_aggregate\` by a **state type**, a **transition function** called for every input row, and an optional **final function**. \`avg(integer)\` keeps \`{count, sum}\` and divides at the end; \`count\` keeps a bigint counter. Some aggregates also define a **combine function**, which lets **parallel workers** each aggregate part of the table (Partial Aggregate) and a leader merge the partial states (Finalize Aggregate). You will see these node names in EXPLAIN output for large tables.

### HashAggregate vs GroupAggregate

- **HashAggregate** builds an in-memory hash table with one entry per group. Fast when the number of groups is moderate. If it exceeds \`work_mem\` (× \`hash_mem_multiplier\`), PostgreSQL 13+ spills partitions to disk instead of failing.
- **GroupAggregate** needs input sorted by the group key. It is chosen when an index already provides that order, when there are very many groups, or when the aggregate has an \`ORDER BY\`/\`DISTINCT\` argument.

\`count(DISTINCT x)\` requires sorting or de-duplicating values within each group, which is why it is noticeably slower than \`count(x)\` on large tables.

### Floating point vs numeric

\`sum\`/\`avg\` over \`numeric\` are exact; over \`double precision\` the result can depend on the order rows were added, which may vary between plans (parallel vs serial). Use \`numeric\` for money.`,

  mistakes: [
    {
      title: "Selecting a column that is neither grouped nor aggregated",
      explanation: "Within one group a non-grouped column can have many values, so PostgreSQL refuses the query (MySQL in old modes silently picked one). Add the column to GROUP BY, aggregate it, or group by the primary key.",
      wrong: { language: "sql", code: `SELECT customer_id, status, count(*)\nFROM orders\nGROUP BY customer_id;  -- ERROR: status must appear in GROUP BY` },
      right: { language: "sql", code: `SELECT customer_id, count(*) AS orders,\n       string_agg(status, ', ' ORDER BY id) AS statuses\nFROM orders\nGROUP BY customer_id;` },
    },
    {
      title: "Using count(column) when you meant count(*)",
      explanation: "`count(body)` skips NULL bodies. If the question is \"how many reviews\", count rows.",
      wrong: { language: "sql", code: `SELECT count(body) AS reviews FROM reviews;  -- 11, one review has no text` },
      right: { language: "sql", code: `SELECT count(*) AS reviews FROM reviews;     -- 12` },
    },
    {
      title: "Expecting sum() of no rows to be 0",
      explanation: "Aggregates other than count return NULL over an empty set. Applications then show blank cells or crash on null arithmetic.",
      wrong: { language: "sql", code: `SELECT sum(quantity) FROM order_items WHERE order_id = 999;  -- NULL` },
      right: { language: "sql", code: `SELECT coalesce(sum(quantity), 0) FROM order_items WHERE order_id = 999;  -- 0` },
    },
    {
      title: "Integer division inside a ratio",
      explanation: "`count(*)` is bigint; dividing two integers truncates. Multiply by `100.0` or cast to numeric first.",
      wrong: { language: "sql", code: `SELECT count(*) FILTER (WHERE status = 'cancelled') / count(*) AS rate FROM orders;  -- 0` },
      right: { language: "sql", code: `SELECT round(count(*) FILTER (WHERE status = 'cancelled')::numeric / count(*), 3) AS rate FROM orders;  -- 0.100` },
    },
  ],

  bestPractices: [
    "Decide explicitly between `count(*)`, `count(col)` and `count(DISTINCT col)`; name the alias after what is counted.",
    "Wrap sums that feed reports in `coalesce(..., 0)` when empty groups must show zero.",
    "Filter rows in WHERE before grouping; it shrinks the input to the aggregation.",
    "Use FILTER to compute many conditional metrics in one pass instead of many queries.",
    "Always add an inner ORDER BY to `string_agg`/`array_agg` when the order of elements matters.",
    "Compute money aggregates on `numeric` columns, and round only for display.",
  ],

  interview: [
    {
      question: "What is the difference between count(*), count(col) and count(DISTINCT col)?",
      answer: "`count(*)` counts rows. `count(col)` counts rows where col is not NULL. `count(DISTINCT col)` counts distinct non-NULL values. On a reviews table with one NULL body, `count(*)` = 12 and `count(body)` = 11.",
      level: "beginner",
    },
    {
      question: "Why does PostgreSQL reject `SELECT customer_id, status, count(*) FROM orders GROUP BY customer_id`?",
      answer: "After grouping there is one output row per customer, but a customer can have orders with several statuses, so `status` has no single value. Every non-aggregated select-list expression must be a grouping key or functionally dependent on one (PostgreSQL recognises dependency on a grouped primary key).",
      level: "beginner",
    },
    {
      question: "How does PostgreSQL execute GROUP BY?",
      answer: "With HashAggregate (hash table per group key, spilling to disk beyond work_mem since PG 13) or GroupAggregate (sorted input, from a Sort node or an index). For big tables it can run Partial Aggregate in parallel workers and Finalize Aggregate in the leader, using combine functions.",
      level: "advanced",
    },
    {
      question: "How would you compute the number of paid, shipped and cancelled orders per customer in one query?",
      answer: "`SELECT customer_id, count(*) FILTER (WHERE status = 'paid') AS paid, count(*) FILTER (WHERE status = 'shipped') AS shipped, count(*) FILTER (WHERE status = 'cancelled') AS cancelled FROM orders GROUP BY customer_id;` FILTER (or `sum(CASE … END)` in other databases) pivots statuses into columns in a single scan.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "orders-per-status",
      title: "Count orders per status",
      difficulty: "easy",
      language: "sql",
      prompt: "Return each order `status` with the number of orders in that status as `order_count`. Order by `order_count` descending, then by `status` ascending.",
      requirements: ["Columns `status` and `order_count`", "GROUP BY status", "ORDER BY order_count DESC, status"],
      starter: `SELECT status, count(*) AS order_count
FROM orders;
`,
      hints: [
        "The starter fails because `status` is not grouped. Add `GROUP BY status`.",
        "Then add `ORDER BY order_count DESC, status`.",
      ],
      tests: [
        {
          description: "returns five statuses with counts",
          expected: [
            { status: "delivered", order_count: 10 },
            { status: "paid", order_count: 3 },
            { status: "shipped", order_count: 3 },
            { status: "cancelled", order_count: 2 },
            { status: "pending", order_count: 2 },
          ],
        },
        {
          description: "ordered by count desc, then status",
          orderMatters: true,
          expected: [
            { status: "delivered", order_count: 10 },
            { status: "paid", order_count: 3 },
            { status: "shipped", order_count: 3 },
            { status: "cancelled", order_count: 2 },
            { status: "pending", order_count: 2 },
          ],
        },
      ],
      solution: `SELECT status, count(*) AS order_count
FROM orders
GROUP BY status
ORDER BY order_count DESC, status;`,
      explanation: "GROUP BY collapses the 20 orders into one row per status and `count(*)` counts each group. The secondary sort on `status` breaks the ties between paid/shipped and cancelled/pending so the order is deterministic.",
    },
    {
      kind: "code",
      id: "category-stock-summary",
      title: "Stock summary per category",
      difficulty: "medium",
      language: "sql",
      prompt: "For **active** products only, return one row per `category_id` with: `products` (number of products), `cheapest` (min price), `priciest` (max price) and `units_in_stock` (total stock). Order by `category_id`.",
      requirements: ["Exclude inactive products with WHERE", "Group by category_id", "Use count, min, max and sum with the exact aliases", "Order by category_id"],
      starter: `SELECT category_id
FROM products
ORDER BY category_id;
`,
      hints: [
        "Filter first: `WHERE active` keeps only active products.",
        "Aggregates: `count(*)`, `min(price)`, `max(price)`, `sum(stock)`.",
        "Group by `category_id` and alias each aggregate as requested.",
      ],
      tests: [
        {
          description: "five categories with correct aggregates",
          expected: [
            { category_id: 2, products: 4, cheapest: 39.5, priciest: 1899, units_in_stock: 247 },
            { category_id: 3, products: 3, cheapest: 89.99, priciest: 499, units_in_stock: 75 },
            { category_id: 4, products: 1, cheapest: 34.99, priciest: 34.99, units_in_stock: 90 },
            { category_id: 5, products: 3, cheapest: 45, priciest: 649, units_in_stock: 118 },
            { category_id: 6, products: 3, cheapest: 37.99, priciest: 49.99, units_in_stock: 235 },
          ],
        },
        {
          description: "ordered by category_id",
          orderMatters: true,
          expected: [
            { category_id: 2, products: 4, cheapest: 39.5, priciest: 1899, units_in_stock: 247 },
            { category_id: 3, products: 3, cheapest: 89.99, priciest: 499, units_in_stock: 75 },
            { category_id: 4, products: 1, cheapest: 34.99, priciest: 34.99, units_in_stock: 90 },
            { category_id: 5, products: 3, cheapest: 45, priciest: 649, units_in_stock: 118 },
            { category_id: 6, products: 3, cheapest: 37.99, priciest: 49.99, units_in_stock: 235 },
          ],
        },
      ],
      solution: `SELECT category_id,
       count(*)   AS products,
       min(price) AS cheapest,
       max(price) AS priciest,
       sum(stock) AS units_in_stock
FROM products
WHERE active
GROUP BY category_id
ORDER BY category_id;`,
      explanation: "WHERE removes the inactive Retro Radio *before* grouping, so Audio (3) has 3 products and its cheapest is the Bluetooth Speaker at 89.99 instead of the radio at 59.00. Each aggregate is computed per category group.",
    },
    {
      kind: "code",
      id: "quarterly-report",
      title: "Quarterly order report with FILTER",
      difficulty: "medium",
      language: "sql",
      prompt: "Build a quarterly report. Return `quarter` (formatted like `2024-Q1` using `to_char(ordered_at, 'YYYY-\"Q\"Q')`), `orders` (all orders), `delivered` (orders with status `delivered`, using FILTER) and `customers` (distinct customers who ordered). Order by `quarter`.",
      requirements: ["Group by the quarter label", "Use count(*) FILTER (WHERE …) for delivered", "Use count(DISTINCT customer_id)", "Order by quarter"],
      starter: `SELECT to_char(ordered_at, 'YYYY-"Q"Q') AS quarter,
       count(*) AS orders
FROM orders
GROUP BY quarter
ORDER BY quarter;
`,
      hints: [
        "Add `count(*) FILTER (WHERE status = 'delivered') AS delivered`.",
        "Add `count(DISTINCT customer_id) AS customers`.",
      ],
      tests: [
        {
          description: "three quarters with orders, delivered and customers",
          expected: [
            { quarter: "2024-Q1", orders: 7, delivered: 5, customers: 6 },
            { quarter: "2024-Q2", orders: 6, delivered: 3, customers: 6 },
            { quarter: "2024-Q3", orders: 7, delivered: 2, customers: 7 },
          ],
        },
        {
          description: "ordered by quarter",
          orderMatters: true,
          expected: [
            { quarter: "2024-Q1", orders: 7, delivered: 5, customers: 6 },
            { quarter: "2024-Q2", orders: 6, delivered: 3, customers: 6 },
            { quarter: "2024-Q3", orders: 7, delivered: 2, customers: 7 },
          ],
        },
      ],
      solution: `SELECT to_char(ordered_at, 'YYYY-"Q"Q')         AS quarter,
       count(*)                                     AS orders,
       count(*) FILTER (WHERE status = 'delivered') AS delivered,
       count(DISTINCT customer_id)                  AS customers
FROM orders
GROUP BY quarter
ORDER BY quarter;`,
      explanation: "One pass over orders computes all three metrics per quarter. In Q1, Ava ordered twice, so 7 orders come from 6 distinct customers. FILTER restricts only the `delivered` count; `orders` still sees every row of the group.",
    },
  ],

  quiz: [
    {
      id: "q-count-null",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "The reviews table has 12 rows and one row has a NULL `body`. What does `SELECT count(body) FROM reviews` return?",
      options: ["12", "11", "1", "NULL"],
      answer: 1,
      explanation: "count(column) skips NULLs, so it returns 11. count(*) would return 12.",
    },
    {
      id: "q-sum-empty",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `SELECT sum(stock) FROM products WHERE price > 100000` return?",
      options: ["0", "NULL", "No rows", "An error"],
      answer: 1,
      optionNotes: ["Only count returns 0 for empty input.", null, "An aggregate without GROUP BY always returns exactly one row.", "Summing an empty set is valid."],
      explanation: "Without GROUP BY there is always one result row. sum over no rows is NULL; use coalesce to get 0.",
    },
    {
      id: "q-group-error",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does this query fail?",
      code: { language: "sql", code: `SELECT category_id, name, avg(price)\nFROM products\nGROUP BY category_id;` },
      options: [
        "avg cannot be used on numeric columns",
        "`name` is neither grouped nor aggregated, and a category has many names",
        "GROUP BY must list every column of the table",
        "category_id must be aliased",
      ],
      answer: 1,
      explanation: "Each category group contains several product names, so `name` has no single value per group. Aggregate it (string_agg) or remove it.",
    },
    {
      id: "q-filter",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`count(*) FILTER (WHERE status = 'paid')` removes non-paid rows from the whole query's result.",
      answer: false,
      explanation: "FILTER affects only that one aggregate. Other aggregates in the same SELECT still see all rows of the group.",
    },
    {
      id: "q-distinct-count",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the expression to count how many different customers placed orders: `count(______ customer_id)`",
      accepted: ["DISTINCT", "distinct"],
      explanation: "`count(DISTINCT customer_id)` counts each customer once regardless of how many orders they placed.",
    },
  ],

  recap: [
    "Aggregates reduce many rows to one value; without GROUP BY the whole input is one group.",
    "count(*) counts rows, count(col) counts non-NULL values, count(DISTINCT col) counts distinct values.",
    "Aggregates ignore NULLs; sum/avg/min/max of an empty set are NULL.",
    "Every non-aggregated select column must be grouped (or depend on a grouped primary key).",
    "FILTER computes conditional aggregates in one pass; date_trunc/to_char create time buckets.",
  ],

  flashcards: [
    { id: "fc-count-forms", kind: "concept", front: "count(*) vs count(col)", back: "count(*) counts rows; count(col) counts rows where col IS NOT NULL." },
    { id: "fc-empty-sum", kind: "mistake", front: "sum() over zero rows returns…", back: "NULL. Use `coalesce(sum(x), 0)`." },
    { id: "fc-filter", kind: "syntax", front: "Conditional aggregate in PostgreSQL", back: "`count(*) FILTER (WHERE status = 'paid')`" },
    { id: "fc-date-trunc", kind: "syntax", front: "Group orders by month", back: "`GROUP BY date_trunc('month', ordered_at)`" },
    { id: "fc-hashagg", kind: "interview", front: "Two physical aggregation strategies", back: "HashAggregate (hash table per group) and GroupAggregate (sorted input)." },
  ],

  references: [
    { label: "PostgreSQL docs: Aggregate Functions (tutorial)", url: "https://www.postgresql.org/docs/current/tutorial-agg.html" },
    { label: "PostgreSQL docs: Aggregate Functions reference", url: "https://www.postgresql.org/docs/current/functions-aggregate.html" },
    { label: "PostgreSQL docs: GROUP BY and HAVING", url: "https://www.postgresql.org/docs/current/queries-table-expressions.html#QUERIES-GROUP" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: HAVING, ROLLUP, CUBE and GROUPING SETS                           */
/* -------------------------------------------------------------------------- */

const havingAndGroupingSets: Lesson = {
  slug: "having-and-grouping-sets",
  title: "HAVING, ROLLUP, CUBE and GROUPING SETS",
  level: "intermediate",
  minutes: 35,
  summary: "Filter groups with HAVING, and produce subtotals and grand totals in one query with ROLLUP, CUBE and GROUPING SETS.",
  objectives: [
    "Choose correctly between WHERE and HAVING",
    "Filter groups on one or more aggregate conditions",
    "Produce subtotals and grand totals with ROLLUP and CUBE",
    "Define arbitrary grouping combinations with GROUPING SETS and label them with GROUPING()",
  ],
  keyConcepts: ["HAVING", "WHERE vs HAVING", "ROLLUP", "CUBE", "GROUPING SETS", "GROUPING()", "Subtotal rows", "Logical query order"],

  what: `\`HAVING\` is a filter that runs **after** grouping: it keeps or discards whole groups based on aggregate values, for example "customers with at least three orders" or "departments whose average salary exceeds 100,000". \`WHERE\`, in contrast, filters individual rows **before** they are grouped.

**Grouping sets** extend \`GROUP BY\` to compute several groupings in one query: \`ROLLUP (a, b)\` produces groups by \`(a, b)\`, subtotals by \`(a)\` and a grand total; \`CUBE (a, b)\` produces every combination; \`GROUPING SETS (...)\` lets you list exactly the combinations you want. In subtotal rows, the columns that were "rolled up" are NULL, and the \`GROUPING()\` function tells you which ones.`,

  why: `Business questions are often about groups that pass a threshold: VIP customers, best-selling products, underperforming stores, suspicious accounts with too many failed logins. HAVING expresses these directly in SQL.

Reports also need subtotals and totals: revenue per region and country with a subtotal per region and a grand total at the bottom. Without grouping sets you would run several queries and \`UNION ALL\` them together, scanning the table once per level. \`ROLLUP\`/\`CUBE\` compute all levels in a single pass and keep the totals consistent with the details.`,

  how: `Recall the logical order: \`FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT\`.

- **WHERE** sees individual rows; aggregates do not exist yet, so \`WHERE count(*) > 2\` is an error.
- **GROUP BY** builds groups and computes aggregates.
- **HAVING** sees one row per group (the grouping keys and aggregates) and keeps groups for which the condition is true. It may use aggregates that do not appear in the SELECT list.

With grouping sets, the executor computes several groupings. Each output row belongs to one grouping set; columns not part of that set are output as NULL. \`GROUPING(col, …)\` returns a bit mask where bit = 1 means "this column is aggregated away in this row", which distinguishes a subtotal NULL from a real NULL value in the data.`,

  subtopics: [
    {
      title: "HAVING vs WHERE",
      body: `Use **WHERE** for conditions on raw columns: they shrink the input before the (expensive) grouping step. Use **HAVING** only for conditions on aggregates. A condition on a grouping column (\`HAVING status = 'paid'\`) works but is better written as WHERE so rows are discarded earlier; the planner often moves such conditions down automatically, but being explicit makes intent clear.

| Condition | Clause |
|---|---|
| \`status <> 'cancelled'\` | WHERE |
| \`ordered_at >= '2024-04-01'\` | WHERE |
| \`count(*) >= 3\` | HAVING |
| \`avg(rating) >= 4 AND count(*) >= 2\` | HAVING |`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Non-cancelled orders, customers with 2+ of them
SELECT customer_id, count(*) AS orders
FROM orders
WHERE status <> 'cancelled'      -- row filter
GROUP BY customer_id
HAVING count(*) >= 2             -- group filter
ORDER BY orders DESC, customer_id;`,
      },
    },
    {
      title: "ROLLUP: hierarchical subtotals",
      body: `\`GROUP BY ROLLUP (a, b)\` is shorthand for \`GROUPING SETS ((a, b), (a), ())\`: detail rows, a subtotal per \`a\`, and a grand total. The order of columns matters: it describes a hierarchy (year → month, region → country, department → title).`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT department, title, count(*) AS headcount, sum(salary) AS payroll
FROM employees
GROUP BY ROLLUP (department, title)
ORDER BY department NULLS LAST, title NULLS LAST;`,
      },
    },
    {
      title: "CUBE and GROUPING SETS",
      body: `\`CUBE (a, b)\` produces **all** combinations: \`(a, b)\`, \`(a)\`, \`(b)\` and \`()\`. With n columns that is 2ⁿ groupings, so use it for small cross-tab reports. \`GROUPING SETS\` lets you list the exact groupings: \`GROUPING SETS ((country), (tier))\` gives counts per country and per tier in one result, without the combination rows.

All three can be mixed with normal grouping columns: \`GROUP BY year, ROLLUP (region, country)\`.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT country, tier, count(*) AS customers
FROM customers
GROUP BY GROUPING SETS ((country), (tier))
ORDER BY country NULLS LAST, tier NULLS LAST;`,
      },
    },
    {
      title: "Labelling totals with GROUPING()",
      body: `In subtotal rows the rolled-up columns are NULL. If the data itself can contain NULLs, you cannot tell the two apart by looking at the value. \`GROUPING(col)\` returns 1 when \`col\` was aggregated away in this row and 0 otherwise. Use it to print labels (\`'All departments'\`) and to sort totals after details.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT CASE WHEN GROUPING(status) = 1 THEN 'TOTAL' ELSE status END AS status,
       count(*) AS orders
FROM orders
GROUP BY ROLLUP (status)
ORDER BY GROUPING(status), status;`,
      },
    },
  ],

  syntax: {
    body: "HAVING follows GROUP BY; grouping-set constructs replace or extend the GROUP BY list.",
    code: {
      language: "sql",
      code: `SELECT a, b, agg(x)
FROM t
WHERE row_condition
GROUP BY a, b
HAVING group_condition;          -- may use aggregates

GROUP BY ROLLUP (a, b)           -- (a,b), (a), ()
GROUP BY CUBE (a, b)             -- (a,b), (a), (b), ()
GROUP BY GROUPING SETS ((a, b), (a), ())   -- explicit list
GROUPING(a)                      -- 1 if a is rolled up in this row, else 0`,
    },
  },

  examples: [
    {
      id: "having-basic",
      title: "Customers with three or more orders",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `SELECT customer_id, count(*) AS order_count
FROM orders
GROUP BY customer_id
HAVING count(*) >= 3
ORDER BY customer_id;`,
      explanation: "All orders are grouped per customer, then HAVING keeps only groups whose count is at least 3: customers 1, 3 and 7. The aggregate is repeated in HAVING because the alias `order_count` is defined in SELECT, which runs later.",
    },
    {
      id: "having-multiple",
      title: "Several aggregate conditions",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `SELECT product_id,
       count(*)              AS review_count,
       round(avg(rating), 2) AS avg_rating
FROM reviews
GROUP BY product_id
HAVING count(*) >= 2 AND avg(rating) >= 4
ORDER BY avg_rating DESC;`,
      explanation: "A product needs at least two reviews *and* an average of 4 or more. Requiring a minimum number of reviews avoids ranking a product with a single 5-star review above well-reviewed ones, a standard trick in rating systems.",
    },
    {
      id: "having-not-in-select",
      title: "HAVING on an aggregate that is not selected",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `SELECT department, count(*) AS headcount
FROM employees
GROUP BY department
HAVING avg(salary) > 120000
ORDER BY department;`,
      explanation: "HAVING can use any aggregate, even one not in the select list. Engineering (average 150,000), Executive (250,000) and Sales (122,000) qualify; Support (88,000) is removed.",
    },
    {
      id: "rollup-labelled",
      title: "Payroll report with a labelled grand total",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `SELECT CASE WHEN GROUPING(department) = 1 THEN 'All departments'
            ELSE department END                AS department,
       count(*)                                AS headcount,
       sum(salary)                             AS total_salary,
       round(avg(salary))                      AS avg_salary
FROM employees
GROUP BY ROLLUP (department)
ORDER BY GROUPING(department), department;`,
      explanation: "ROLLUP adds a grand-total row computed in the same pass. Sorting by `GROUPING(department)` first keeps detail rows (0) above the total (1). Because the label is derived from GROUPING() rather than from `department IS NULL`, it stays correct even if some employees had a NULL department.",
    },
    {
      id: "cube-crosstab",
      title: "Real-world: a cross-tab with CUBE",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `SELECT coalesce(tier, '(all tiers)')       AS tier,
       coalesce(country, '(all countries)') AS country,
       count(*)                             AS customers,
       GROUPING(tier, country)              AS grouping_level
FROM customers
WHERE country IN ('UK', 'Germany', 'France')
GROUP BY CUBE (tier, country)
ORDER BY grouping_level, tier, country;`,
      explanation: "CUBE produces details (level 0), totals per tier (1), totals per country (2) and a grand total (3). `GROUPING(tier, country)` is a bit mask: tier is the high bit, country the low bit. BI tools generate exactly this kind of query for pivot tables. Here `coalesce` is safe for labels because neither column contains NULL in the data.",
    },
  ],

  internals: `### Where HAVING runs in the plan

In EXPLAIN output, a HAVING condition appears as a **Filter** on the \`HashAggregate\`/\`GroupAggregate\` node: groups are computed first and then filtered. A WHERE condition appears on the scan node below, so rows are discarded before they ever reach the aggregate. When a HAVING clause contains no aggregates (only grouping columns), the planner moves it down into WHERE automatically.

### How grouping sets are executed

For \`ROLLUP\`, PostgreSQL can sort once and compute all hierarchical levels in a single \`GroupAggregate\` pass, because sorted \`(a, b)\` input is also sorted by \`(a)\`. For \`CUBE\` and arbitrary \`GROUPING SETS\`, it may need several sort orders; since PostgreSQL 10 it can instead use a **MixedAggregate** node that hashes some sets and sorts others in one scan. Either way the table is read once, unlike a \`UNION ALL\` of separate GROUP BY queries.

### GROUPING() bit masks

\`GROUPING(a, b, c)\` returns an integer whose bits correspond to the arguments from left (most significant) to right: bit set = argument not part of the current grouping set. \`GROUPING(tier, country) = 3\` means both are rolled up: the grand total.`,

  mistakes: [
    {
      title: "Putting an aggregate condition in WHERE",
      explanation: "WHERE runs before aggregates exist: `aggregate functions are not allowed in WHERE`.",
      wrong: { language: "sql", code: `SELECT customer_id, count(*)\nFROM orders\nWHERE count(*) >= 3\nGROUP BY customer_id;` },
      right: { language: "sql", code: `SELECT customer_id, count(*)\nFROM orders\nGROUP BY customer_id\nHAVING count(*) >= 3;` },
    },
    {
      title: "Using HAVING for row-level filters",
      explanation: "It works, but conveys the wrong intent and can make the database group rows it will throw away. Row conditions belong in WHERE.",
      wrong: { language: "sql", code: `SELECT status, count(*) FROM orders\nGROUP BY status\nHAVING status <> 'cancelled';` },
      right: { language: "sql", code: `SELECT status, count(*) FROM orders\nWHERE status <> 'cancelled'\nGROUP BY status;` },
    },
    {
      title: "Referencing a select alias in HAVING",
      explanation: "HAVING is evaluated before SELECT, so the alias does not exist yet (PostgreSQL raises `column \"order_count\" does not exist`). Repeat the aggregate.",
      wrong: { language: "sql", code: `SELECT customer_id, count(*) AS order_count\nFROM orders GROUP BY customer_id\nHAVING order_count >= 3;` },
      right: { language: "sql", code: `SELECT customer_id, count(*) AS order_count\nFROM orders GROUP BY customer_id\nHAVING count(*) >= 3;` },
    },
    {
      title: "Detecting total rows with IS NULL",
      explanation: "If the grouped column can contain real NULLs, `department IS NULL` matches both the NULL group and the grand total. Use GROUPING().",
      wrong: { language: "sql", code: `CASE WHEN department IS NULL THEN 'Total' ELSE department END` },
      right: { language: "sql", code: `CASE WHEN GROUPING(department) = 1 THEN 'Total' ELSE department END` },
    },
  ],

  bestPractices: [
    "Filter rows with WHERE and groups with HAVING; never use HAVING for conditions that do not involve aggregates.",
    "Add a minimum-count condition (`HAVING count(*) >= n`) when ranking by averages to avoid tiny, noisy groups.",
    "Use ROLLUP for hierarchical subtotals and GROUPING SETS for unrelated groupings instead of UNION ALL of several queries.",
    "Label and sort subtotal rows with GROUPING(), not with IS NULL checks.",
    "Keep CUBE to a few columns: the number of groupings doubles with every column.",
  ],

  interview: [
    {
      question: "What is the difference between WHERE and HAVING?",
      answer: "WHERE filters rows before grouping and cannot use aggregates. HAVING filters groups after GROUP BY and can use aggregates (including ones not selected). Put row conditions in WHERE so less data is grouped.",
      level: "beginner",
    },
    {
      question: "Can you use HAVING without GROUP BY?",
      answer: "Yes. Without GROUP BY the whole input is one group, so HAVING decides whether the single aggregate row is returned at all: `SELECT count(*) FROM orders HAVING count(*) > 100` returns zero rows if there are 100 or fewer orders.",
      level: "intermediate",
    },
    {
      question: "What do ROLLUP and CUBE produce, and how do you identify subtotal rows?",
      answer: "`ROLLUP(a, b)` = grouping sets (a,b), (a), (); `CUBE(a, b)` = (a,b), (a), (b), (). In subtotal rows the rolled-up columns are NULL. `GROUPING(col)` returns 1 for rolled-up columns, which distinguishes them from genuine NULL data and is used for labels and ordering.",
      level: "intermediate",
    },
    {
      question: "Why prefer GROUPING SETS over a UNION ALL of several GROUP BY queries?",
      answer: "GROUPING SETS reads the input once and computes all groupings in one plan (sorted and/or hashed), so it is faster and guarantees that totals are computed from the same snapshot of data as the details. UNION ALL scans the table once per branch.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "repeat-customers",
      title: "Find repeat customers",
      difficulty: "easy",
      language: "sql",
      prompt: "Return `customer_id` and `order_count` for every customer with **at least 3 orders** (any status). Order by `customer_id`.",
      requirements: ["Group orders by customer_id", "Filter groups with HAVING", "Order by customer_id"],
      starter: `SELECT customer_id, count(*) AS order_count
FROM orders
GROUP BY customer_id
ORDER BY customer_id;
`,
      hints: [
        "The starter returns every customer. Add a group filter.",
        "`HAVING count(*) >= 3` goes between GROUP BY and ORDER BY.",
      ],
      tests: [
        { description: "customers 1, 3 and 7 have three orders", expected: [{ customer_id: 1, order_count: 3 }, { customer_id: 3, order_count: 3 }, { customer_id: 7, order_count: 3 }] },
        { description: "ordered by customer_id", orderMatters: true, expected: [{ customer_id: 1, order_count: 3 }, { customer_id: 3, order_count: 3 }, { customer_id: 7, order_count: 3 }] },
      ],
      solution: `SELECT customer_id, count(*) AS order_count
FROM orders
GROUP BY customer_id
HAVING count(*) >= 3
ORDER BY customer_id;`,
      explanation: "GROUP BY produces one row per customer; HAVING removes groups with fewer than 3 orders. The condition repeats `count(*)` because the alias is not yet defined when HAVING runs.",
    },
    {
      kind: "code",
      id: "well-reviewed-products",
      title: "Well-reviewed products",
      difficulty: "medium",
      language: "sql",
      prompt: "Return `product_id`, `review_count` and `avg_rating` (average rating rounded to 2 decimals) for products with **at least 2 reviews** and an **average rating of at least 4**. Order by `product_id`.",
      requirements: ["Group reviews by product_id", "Two aggregate conditions in HAVING", "round(avg(rating), 2) AS avg_rating", "Order by product_id"],
      starter: `SELECT product_id, count(*) AS review_count, round(avg(rating), 2) AS avg_rating
FROM reviews
GROUP BY product_id
HAVING avg(rating) >= 4
ORDER BY product_id;
`,
      hints: [
        "The starter includes products with a single review. Add the second condition.",
        "Combine conditions with AND: `HAVING count(*) >= 2 AND avg(rating) >= 4`.",
        "Compare the unrounded `avg(rating)` in HAVING; rounding is only for display.",
      ],
      tests: [
        { description: "products 2 and 13 qualify", expected: [{ product_id: 2, review_count: 2, avg_rating: 4 }, { product_id: 13, review_count: 2, avg_rating: 4.5 }] },
        { description: "ordered by product_id", orderMatters: true, expected: [{ product_id: 2, review_count: 2, avg_rating: 4 }, { product_id: 13, review_count: 2, avg_rating: 4.5 }] },
      ],
      solution: `SELECT product_id,
       count(*)              AS review_count,
       round(avg(rating), 2) AS avg_rating
FROM reviews
GROUP BY product_id
HAVING count(*) >= 2 AND avg(rating) >= 4
ORDER BY product_id;`,
      explanation: "Products 1, 4, 8 and 12 have high ratings but only one review each, so the count condition removes them. Products 5 (avg 3.0) and 6 (avg 3.5) have two reviews but fail the rating condition.",
    },
    {
      kind: "code",
      id: "payroll-rollup",
      title: "Payroll report with a grand total",
      difficulty: "hard",
      language: "sql",
      prompt: "Return one row per `department` with `headcount` and `total_salary`, plus a **grand total** row whose department is labelled `All departments`. Use `ROLLUP` and `GROUPING()` for the label. Order the departments alphabetically with the total row last.",
      requirements: ["GROUP BY ROLLUP (department)", "Label the total row with GROUPING(department)", "Columns: department, headcount, total_salary", "Total row last"],
      starter: `SELECT department, count(*) AS headcount, sum(salary) AS total_salary
FROM employees
GROUP BY department
ORDER BY department;
`,
      hints: [
        "`GROUP BY ROLLUP (department)` adds a row where department is NULL: the grand total.",
        "Label it: `CASE WHEN GROUPING(department) = 1 THEN 'All departments' ELSE department END AS department`.",
        "Sort with `ORDER BY GROUPING(department), department` so the total comes last.",
      ],
      tests: [
        {
          description: "four departments and a grand total",
          expected: [
            { department: "Engineering", headcount: 5, total_salary: 750000 },
            { department: "Executive", headcount: 1, total_salary: 250000 },
            { department: "Sales", headcount: 3, total_salary: 366000 },
            { department: "Support", headcount: 1, total_salary: 88000 },
            { department: "All departments", headcount: 10, total_salary: 1454000 },
          ],
        },
        {
          description: "departments alphabetical, total last",
          orderMatters: true,
          expected: [
            { department: "Engineering", headcount: 5, total_salary: 750000 },
            { department: "Executive", headcount: 1, total_salary: 250000 },
            { department: "Sales", headcount: 3, total_salary: 366000 },
            { department: "Support", headcount: 1, total_salary: 88000 },
            { department: "All departments", headcount: 10, total_salary: 1454000 },
          ],
        },
      ],
      solution: `SELECT CASE WHEN GROUPING(department) = 1 THEN 'All departments'
            ELSE department END AS department,
       count(*)    AS headcount,
       sum(salary) AS total_salary
FROM employees
GROUP BY ROLLUP (department)
ORDER BY GROUPING(department), department;`,
      explanation: "ROLLUP (department) = GROUPING SETS ((department), ()). The empty set yields the grand total with department NULL and GROUPING(department) = 1. Sorting on GROUPING() first places details (0) before the total (1); within details, `department` sorts alphabetically. Note that `ORDER BY department` here refers to the output column, which for the total row is the label, but the GROUPING() key already puts it last.",
    },
  ],

  quiz: [
    {
      id: "q-where-having",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which clause can filter on `count(*)`?",
      options: ["WHERE", "HAVING", "FROM", "Both WHERE and HAVING"],
      answer: 1,
      explanation: "Aggregates are computed by GROUP BY, which runs after WHERE. Only HAVING (and SELECT/ORDER BY) can reference them.",
    },
    {
      id: "q-rollup-rows",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "The orders table has 5 distinct statuses. How many rows does `SELECT status, count(*) FROM orders GROUP BY ROLLUP (status)` return?",
      options: ["5", "6", "10", "1"],
      answer: 1,
      explanation: "One row per status plus one grand-total row: 6.",
    },
    {
      id: "q-cube-sets",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "`GROUP BY CUBE (a, b, c)` computes how many grouping sets?",
      options: ["3", "4", "6", "8"],
      answer: 3,
      explanation: "CUBE produces every subset of the columns: 2³ = 8 grouping sets.",
    },
    {
      id: "q-having-alias",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "In PostgreSQL, `HAVING order_count > 2` works when `count(*) AS order_count` is in the SELECT list.",
      answer: false,
      explanation: "HAVING is evaluated before SELECT, so output aliases are not visible there. Repeat `count(*)`.",
    },
    {
      id: "q-grouping-fn",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about `GROUPING(department)` are true? (Select all that apply)",
      options: [
        "It returns 1 in rows where department has been rolled up",
        "It distinguishes a subtotal NULL from a real NULL department",
        "It can be used in ORDER BY",
        "It counts the number of rows in the group",
      ],
      answers: [0, 1, 2],
      explanation: "GROUPING() reports whether a column is aggregated away in the current row. It is commonly used in SELECT (labels) and ORDER BY (put totals last). It does not count rows.",
    },
  ],

  recap: [
    "WHERE filters rows before grouping; HAVING filters groups after aggregation.",
    "HAVING can use aggregates not in SELECT but cannot use SELECT aliases.",
    "ROLLUP(a, b) = (a,b), (a), (); CUBE(a, b) adds (b); GROUPING SETS lists sets explicitly.",
    "Rolled-up columns are NULL in subtotal rows; GROUPING() identifies them reliably.",
    "Grouping sets compute all levels in one scan, unlike UNION ALL of separate queries.",
  ],

  flashcards: [
    { id: "fc-having", kind: "definition", front: "HAVING", back: "A filter on groups, evaluated after GROUP BY; may use aggregate functions." },
    { id: "fc-rollup", kind: "syntax", front: "ROLLUP (a, b) expands to…", back: "GROUPING SETS ((a, b), (a), ())" },
    { id: "fc-cube", kind: "syntax", front: "CUBE (a, b) expands to…", back: "GROUPING SETS ((a, b), (a), (b), ())" },
    { id: "fc-grouping", kind: "concept", front: "What does GROUPING(col) return?", back: "1 if col is rolled up (aggregated away) in this row, 0 otherwise." },
    { id: "fc-where-agg", kind: "mistake", front: "`WHERE count(*) > 3` error", back: "Aggregates are not allowed in WHERE; move the condition to HAVING." },
  ],

  references: [
    { label: "PostgreSQL docs: GROUP BY and HAVING", url: "https://www.postgresql.org/docs/current/queries-table-expressions.html#QUERIES-GROUP" },
    { label: "PostgreSQL docs: GROUPING SETS, CUBE, and ROLLUP", url: "https://www.postgresql.org/docs/current/queries-table-expressions.html#QUERIES-GROUPING-SETS" },
    { label: "PostgreSQL docs: Grouping Operations (GROUPING function)", url: "https://www.postgresql.org/docs/current/functions-aggregate.html#FUNCTIONS-GROUPING-TABLE" },
  ],
};

const aggregation: Module = {
  slug: "aggregation",
  title: "Aggregation: GROUP BY, HAVING and Grouping Sets",
  level: "intermediate",
  introduction: `Most questions asked of a database are summaries: how many, how much, on average, per what. This module teaches aggregate functions and their NULL rules, grouping with GROUP BY, conditional aggregates with FILTER, filtering groups with HAVING, and multi-level reports with ROLLUP, CUBE and GROUPING SETS, plus how PostgreSQL executes them with hashing or sorting.`,
  objectives: [
    "Compute correct summaries with count, sum, avg, min and max, including NULL and empty-set behaviour",
    "Group rows by columns and expressions, following the GROUP BY rules",
    "Use FILTER, string_agg, array_agg and date_trunc in reports",
    "Filter groups with HAVING and distinguish it from WHERE",
    "Produce subtotals and totals with ROLLUP, CUBE, GROUPING SETS and GROUPING()",
  ],
  lessons: [aggregatesAndGroupBy, havingAndGroupingSets],
  quiz: [
    {
      id: "m5-order",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Put these clauses in logical evaluation order: HAVING, WHERE, GROUP BY, SELECT.",
      options: ["WHERE → GROUP BY → HAVING → SELECT", "SELECT → WHERE → GROUP BY → HAVING", "GROUP BY → WHERE → HAVING → SELECT", "WHERE → HAVING → GROUP BY → SELECT"],
      answer: 0,
      explanation: "Rows are filtered (WHERE), grouped (GROUP BY), groups filtered (HAVING), then output expressions computed (SELECT).",
    },
    {
      id: "m5-avg-null",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A column contains the values 4, NULL, 2. What is `avg(col)`?",
      options: ["2", "3", "NULL", "6"],
      answer: 1,
      explanation: "NULL inputs are ignored, so the average is (4 + 2) / 2 = 3.",
    },
    {
      id: "m5-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Product managers want: revenue per category, per category and month, and one grand total, in a single result. What is the most appropriate construct?",
      options: ["Three queries combined with UNION ALL", "GROUP BY ROLLUP (category, month)", "GROUP BY CUBE (category, month)", "A HAVING clause"],
      answer: 1,
      optionNotes: ["Works, but scans the data three times.", null, "CUBE would also add per-month totals across all categories, which were not requested.", "HAVING filters groups; it does not create subtotals."],
      explanation: "ROLLUP (category, month) yields exactly (category, month), (category) and () in one pass.",
    },
    {
      id: "m5-filter-equivalent",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Which expression is equivalent to `count(*) FILTER (WHERE status = 'paid')`?",
      options: [
        "sum(CASE WHEN status = 'paid' THEN 1 ELSE 0 END)",
        "count(status = 'paid')",
        "count(DISTINCT status)",
        "max(status = 'paid')",
      ],
      answer: 0,
      optionNotes: [null, "`status = 'paid'` is false (not NULL) for other rows, so count() still counts them.", "That counts distinct statuses.", "That returns a boolean."],
      explanation: "The CASE expression adds 1 only for paid rows. It is the portable form of FILTER.",
    },
    {
      id: "m5-group-pk",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "`SELECT c.id, c.name, count(*) FROM customers c JOIN orders o ON o.customer_id = c.id GROUP BY c.id` is valid in PostgreSQL.",
      answer: true,
      explanation: "Because `c.id` is the primary key of customers, `c.name` is functionally dependent on it, so PostgreSQL allows it without listing it in GROUP BY.",
    },
  ],
  assignment: {
    title: "Sales reporting pack",
    brief: "Produce the SQL behind a monthly sales report for the shop's management, using only aggregation features from this module (simple joins are allowed where noted).",
    requirements: [
      "Orders per month (date_trunc) with counts per status as separate columns using FILTER",
      "Revenue per product from order_items, top 5 by revenue, excluding cancelled orders (join orders to filter status)",
      "Customers with at least 2 non-cancelled orders (WHERE + HAVING)",
      "A payroll summary by department and title with subtotals per department and a grand total using ROLLUP and GROUPING() labels",
    ],
    acceptanceCriteria: [
      "Every query runs without errors and has a deterministic ORDER BY",
      "Row-level conditions are in WHERE and aggregate conditions in HAVING",
      "Total and subtotal rows are labelled via GROUPING(), not IS NULL",
      "Monetary sums use numeric values from order_items.unit_price, not current product prices",
    ],
    stretchGoals: ["Show months with zero orders by joining to `generate_series('2024-01-01'::date, '2024-12-01', interval '1 month')`"],
  },
  summary: [
    "Aggregates collapse rows into values; GROUP BY computes them per group.",
    "Mind NULLs: count(*) vs count(col), and NULL results over empty input.",
    "FILTER computes conditional aggregates; string_agg/array_agg build lists; date_trunc builds time buckets.",
    "HAVING filters groups after aggregation; WHERE filters rows before it.",
    "ROLLUP, CUBE and GROUPING SETS produce subtotals in one pass; GROUPING() labels them.",
  ],
};

export default aggregation;
