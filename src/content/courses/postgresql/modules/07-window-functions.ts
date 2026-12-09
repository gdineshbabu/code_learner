import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Window functions: OVER, partitions and ranking                    */
/* -------------------------------------------------------------------------- */

const rankingAndPartitions: Lesson = {
  slug: "ranking-and-partitions",
  title: "Window Functions: OVER, PARTITION BY and Ranking",
  level: "intermediate",
  minutes: 40,
  summary: "Compute values across related rows without collapsing them: aggregates over partitions, row_number, rank, dense_rank, ntile and top-N per group.",
  objectives: [
    "Explain how a window function differs from GROUP BY aggregation",
    "Use PARTITION BY and ORDER BY inside OVER to define windows",
    "Choose between row_number, rank and dense_rank when ties exist",
    "Solve top-N-per-group and percentage-of-total problems",
  ],
  keyConcepts: ["Window function", "OVER clause", "PARTITION BY", "Window ORDER BY", "row_number / rank / dense_rank", "ntile / percent_rank", "WINDOW clause", "Top-N per group"],

  what: `A **window function** computes a value for each row using a set of related rows: its **window**. Unlike \`GROUP BY\`, which collapses each group into one output row, a window function **keeps every row** and adds a column.

The \`OVER (…)\` clause defines the window:

- \`PARTITION BY\` splits rows into independent groups (like GROUP BY, but without collapsing).
- \`ORDER BY\` orders rows inside each partition, which ranking and running calculations need.
- An optional **frame** (next lesson) narrows the window to rows near the current one.

Any aggregate (\`sum\`, \`avg\`, \`count\`…) becomes a window function when followed by \`OVER\`. PostgreSQL also has dedicated window functions: \`row_number\`, \`rank\`, \`dense_rank\`, \`ntile\`, \`percent_rank\`, \`cume_dist\`, \`lag\`, \`lead\`, \`first_value\`, \`last_value\`, \`nth_value\`.`,

  why: `Many business questions compare a row with its peers:

- "Rank employees by salary **within their department**."
- "Each product's share of its category's revenue."
- "The best-selling product **in each category**" (top-N per group).
- "How does this salary compare with the department average?"

With only GROUP BY you would aggregate in a subquery and join it back to the detail rows, often several times. Window functions express these in one pass, are easier to read, and are usually faster because the table is scanned once. They are a staple of analytics, reporting dashboards and SQL interviews.`,

  how: `Window functions run in the **SELECT** phase, after \`FROM\`, \`WHERE\`, \`GROUP BY\` and \`HAVING\`, and before \`DISTINCT\`, \`ORDER BY\` and \`LIMIT\`. Consequences:

1. They see only rows that survived WHERE (and the grouped rows, if the query has GROUP BY).
2. You **cannot** use them in WHERE or HAVING. To filter on a window result (e.g. \`rank = 1\`), compute it in a subquery or CTE and filter outside.
3. You *can* apply a window function to an aggregate: \`rank() OVER (ORDER BY sum(amount) DESC)\` in a grouped query.

The executor sorts rows by the PARTITION BY and ORDER BY keys (or reuses an index order), then streams through each partition, maintaining the state needed for each function. Several window functions with the same window definition share one sort.`,

  subtopics: [
    {
      title: "Aggregates as window functions",
      body: `\`avg(salary) OVER (PARTITION BY department)\` attaches the department average to every employee row. With no PARTITION BY, the window is the whole result: \`sum(x) OVER ()\` is the grand total, perfect for percentages.

Compare with GROUP BY: \`SELECT department, avg(salary) FROM employees GROUP BY department\` returns 4 rows; the window version returns all 10 employees, each with their department's average next to them.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT name, department, salary,
       round(avg(salary) OVER (PARTITION BY department)) AS dept_avg,
       salary - round(avg(salary) OVER (PARTITION BY department)) AS vs_avg,
       round(100.0 * salary / sum(salary) OVER (), 1) AS pct_of_payroll
FROM employees
ORDER BY department, salary DESC;`,
      },
    },
    {
      title: "row_number, rank and dense_rank",
      body: `All three number rows in the window's ORDER BY; they differ on **ties**:

| rating | row_number | rank | dense_rank |
|---|---|---|---|
| 5 | 1 | 1 | 1 |
| 5 | 2 | 1 | 1 |
| 4 | 3 | 3 | 2 |

- \`row_number()\` always gives distinct numbers; among ties the order is **arbitrary** unless you add a tie-breaker column.
- \`rank()\` gives ties the same rank and leaves gaps after them (1, 1, 3).
- \`dense_rank()\` gives ties the same rank without gaps (1, 1, 2).

Use row_number for "exactly one per group", rank for competition-style results, dense_rank for "the top 3 distinct values".`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT id, rating,
       row_number() OVER (ORDER BY rating DESC, id) AS row_num,
       rank()       OVER (ORDER BY rating DESC)     AS rnk,
       dense_rank() OVER (ORDER BY rating DESC)     AS dense_rnk
FROM reviews
ORDER BY rating DESC, id;`,
      },
    },
    {
      title: "Top-N per group",
      body: `Because window functions cannot appear in WHERE, top-N per group is a two-step query: number the rows per partition in a subquery or CTE, then filter on the number outside.

PostgreSQL also offers \`SELECT DISTINCT ON (category_id) … ORDER BY category_id, price DESC\`, a concise non-standard way to get exactly one row per group. Since PostgreSQL 15 the planner can stop computing \`row_number()\`/\`rank()\` early when the outer query filters with \`<=\` on it ("run condition"), making top-N queries cheaper.`,
    },
    {
      title: "ntile, percent_rank and cume_dist",
      body: `- \`ntile(n)\` splits ordered rows into *n* buckets of (nearly) equal size: quartiles, deciles, "top third".
- \`percent_rank()\` = (rank − 1) / (rows − 1): 0 for the first row, 1 for the last.
- \`cume_dist()\` = fraction of rows with a value ≤ the current one.

These power percentile reports such as "which salary band is this employee in?". For the value *at* a percentile, use the ordered-set aggregate \`percentile_cont(0.5) WITHIN GROUP (ORDER BY salary)\` instead.`,
    },
    {
      title: "Named windows with the WINDOW clause",
      body: `When several functions share a window, define it once:

\`\`\`sql
SELECT name,
       rank()       OVER w AS rnk,
       percent_rank() OVER w AS pct
FROM employees
WINDOW w AS (PARTITION BY department ORDER BY salary DESC);
\`\`\`

A named window can be extended: \`OVER (w ROWS BETWEEN 1 PRECEDING AND CURRENT ROW)\`. Sharing a definition also guarantees a single sort.`,
    },
  ],

  syntax: {
    body: "General form of a window function call:",
    code: {
      language: "sql",
      code: `function_name(args) OVER (
  [PARTITION BY expr, ...]
  [ORDER BY expr [ASC | DESC] [NULLS FIRST | LAST], ...]
  [frame_clause]            -- ROWS | RANGE | GROUPS BETWEEN ... AND ...
)

-- or with a named window
SELECT f(x) OVER w FROM t WINDOW w AS (PARTITION BY ... ORDER BY ...);`,
    },
  },

  examples: [
    {
      id: "rank-in-dept",
      title: "Rank within a department",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `SELECT name, department, salary,
       rank() OVER (PARTITION BY department ORDER BY salary DESC) AS dept_rank
FROM employees
ORDER BY department, dept_rank;`,
      explanation: "The ranking restarts at 1 for every department because of PARTITION BY. The outer ORDER BY only controls display order; the window's ORDER BY controls the ranking.",
    },
    {
      id: "top-product-per-category",
      title: "Most expensive product per category",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `WITH ranked AS (
  SELECT name, category_id, price,
         row_number() OVER (PARTITION BY category_id ORDER BY price DESC, id) AS rn
  FROM products
  WHERE active
)
SELECT category_id, name, price
FROM ranked
WHERE rn = 1
ORDER BY category_id;`,
      explanation: "The CTE numbers products per category, most expensive first; the outer query keeps number 1. `id` is a tie-breaker so the result is deterministic if two products share a price. Note that WHERE active is applied before the window is computed: Retro Radio (inactive) never competes. Category 1 (Electronics) has no direct products, so it is absent.",
    },
    {
      id: "distinct-on",
      title: "The same with DISTINCT ON",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `SELECT DISTINCT ON (category_id) category_id, name, price
FROM products
WHERE active
ORDER BY category_id, price DESC, id;`,
      explanation: "`DISTINCT ON (category_id)` keeps the first row of each category according to ORDER BY, whose leading columns must match the DISTINCT ON expressions. It is PostgreSQL-specific and limited to one row per group; window functions generalise to top-N and to ties.",
    },
    {
      id: "rank-aggregate",
      title: "Ranking aggregated values",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `SELECT p.name,
       sum(oi.quantity)                                   AS units_sold,
       dense_rank() OVER (ORDER BY sum(oi.quantity) DESC) AS popularity
FROM order_items oi
JOIN products p ON p.id = oi.product_id
GROUP BY p.id, p.name
ORDER BY popularity, p.name;`,
      explanation: "GROUP BY runs first, producing one row per product; the window function then ranks those grouped rows by an aggregate. dense_rank keeps tied products on the same level without gaps, which reads well in a leaderboard.",
    },
    {
      id: "share-of-category",
      title: "Real-world: share of category revenue",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `WITH product_revenue AS (
  SELECT p.category_id, p.name, sum(oi.quantity * oi.unit_price) AS revenue
  FROM order_items oi
  JOIN orders o   ON o.id = oi.order_id AND o.status <> 'cancelled'
  JOIN products p ON p.id = oi.product_id
  GROUP BY p.category_id, p.name
)
SELECT c.name AS category, pr.name AS product, pr.revenue,
       round(100 * pr.revenue / sum(pr.revenue) OVER (PARTITION BY pr.category_id), 1) AS pct_of_category,
       ntile(4) OVER (ORDER BY pr.revenue DESC) AS revenue_quartile
FROM product_revenue pr
JOIN categories c ON c.id = pr.category_id
ORDER BY c.name, pr.revenue DESC;`,
      explanation: "A merchandising dashboard needs each product's contribution within its category and an overall quartile. The partitioned sum gives the category total on every row; ntile over the whole result assigns quartiles across all products. Both are computed in a single pass after aggregation.",
    },
  ],

  internals: `### WindowAgg

In EXPLAIN, window functions appear as a **WindowAgg** node above a **Sort** (or an index scan that already delivers rows in partition/order key order). The node reads one partition at a time into a tuplestore (spilling to disk beyond \`work_mem\`), tracks peer groups (rows with equal ORDER BY values) and evaluates each function.

- Ranking functions need only counters, so they are O(n) after sorting.
- Aggregates over the default frame are computed incrementally as the frame end advances. Moving frames use an *inverse transition function* when the aggregate has one (sum, count, avg on numbers) to subtract rows leaving the frame, otherwise the frame is re-aggregated.
- Different window definitions require different sort orders; PostgreSQL orders the WindowAgg nodes to minimise re-sorting.

Since PostgreSQL 15, a filter like \`WHERE rn <= 3\` on an outer query becomes a **Run Condition** in the WindowAgg node, which stops evaluating once the condition can no longer be true.`,

  mistakes: [
    {
      title: "Filtering on a window function in WHERE",
      explanation: "Window functions are evaluated after WHERE, so they cannot be referenced there (`window functions are not allowed in WHERE`). Wrap the query and filter outside.",
      wrong: { language: "sql", code: `SELECT name, row_number() OVER (ORDER BY salary DESC) AS rn\nFROM employees\nWHERE rn <= 3;` },
      right: { language: "sql", code: `SELECT name FROM (\n  SELECT name, row_number() OVER (ORDER BY salary DESC) AS rn\n  FROM employees\n) t\nWHERE rn <= 3;` },
    },
    {
      title: "Using row_number without a tie-breaker",
      explanation: "If two rows tie on the ORDER BY keys, row_number assigns them in arbitrary order, so 'the top one' can change between runs. Add a unique column (such as id) to the window ORDER BY, or use rank if ties should share a position.",
    },
    {
      title: "Confusing the window ORDER BY with the query ORDER BY",
      explanation: "The ORDER BY inside OVER defines ranking and frame order; it does not sort the output. Without a final ORDER BY, output order is unspecified even if it often looks sorted.",
    },
  ],

  bestPractices: [
    "Prefer window functions over self-joins to aggregated subqueries when you need detail rows plus group values.",
    "Always add a unique tie-breaker to the window ORDER BY when using row_number.",
    "Use a CTE to compute ranks, then filter in the outer query for top-N per group.",
    "Define shared windows once with the WINDOW clause.",
    "An index matching (PARTITION BY columns, ORDER BY columns) can eliminate the sort.",
  ],

  interview: [
    {
      question: "What is the difference between GROUP BY and a window function?",
      answer: "GROUP BY collapses each group to one output row, so detail columns are lost. A window function computes a value over a set of related rows but returns one result per input row, so you can show each employee alongside their department's average or rank.",
      level: "beginner",
    },
    {
      question: "Explain row_number vs rank vs dense_rank.",
      answer: "All number rows by the window ORDER BY. row_number gives unique sequential numbers (ties broken arbitrarily). rank gives ties the same number and skips the following numbers (1,1,3). dense_rank gives ties the same number without gaps (1,1,2).",
      level: "beginner",
    },
    {
      question: "How do you get the top 3 products by revenue in each category?",
      answer: "Aggregate revenue per product, then `row_number() OVER (PARTITION BY category_id ORDER BY revenue DESC, product_id)` in a CTE, and filter `WHERE rn <= 3` outside. Use rank/dense_rank if ties should all be included. Alternatively LATERAL with ORDER BY … LIMIT 3 per category.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "dept-rank",
      title: "Salary rank within department",
      difficulty: "easy",
      language: "sql",
      prompt: "Return `name`, `department`, `salary` and `dept_rank` (rank by salary, highest = 1, restarting in each department) for every employee. Order by department, then dept_rank.",
      requirements: ["Use rank() with PARTITION BY department", "Highest salary ranks 1"],
      starter: `SELECT name, department, salary
FROM employees
ORDER BY department, salary DESC;
`,
      hints: ["`rank() OVER (PARTITION BY … ORDER BY …)`", "Order the window by `salary DESC`."],
      tests: [
        {
          description: "every employee ranked within their department",
          orderMatters: true,
          expected: [
            { name: "Omar Haddad", department: "Engineering", salary: 210000, dept_rank: 1 },
            { name: "Priya Nair", department: "Engineering", salary: 165000, dept_rank: 2 },
            { name: "Lucas Weber", department: "Engineering", salary: 145000, dept_rank: 3 },
            { name: "Sofia Alvarez", department: "Engineering", salary: 118000, dept_rank: 4 },
            { name: "Tom Becker", department: "Engineering", salary: 112000, dept_rank: 5 },
            { name: "Maya Lindqvist", department: "Executive", salary: 250000, dept_rank: 1 },
            { name: "Grace Liu", department: "Sales", salary: 180000, dept_rank: 1 },
            { name: "Noah Wilson", department: "Sales", salary: 95000, dept_rank: 2 },
            { name: "Isla Murphy", department: "Sales", salary: 91000, dept_rank: 3 },
            { name: "Raj Malhotra", department: "Support", salary: 88000, dept_rank: 1 },
          ],
        },
        {
          description: "ten rows returned",
          expected: [
            { name: "Omar Haddad", department: "Engineering", salary: 210000, dept_rank: 1 },
            { name: "Priya Nair", department: "Engineering", salary: 165000, dept_rank: 2 },
            { name: "Lucas Weber", department: "Engineering", salary: 145000, dept_rank: 3 },
            { name: "Sofia Alvarez", department: "Engineering", salary: 118000, dept_rank: 4 },
            { name: "Tom Becker", department: "Engineering", salary: 112000, dept_rank: 5 },
            { name: "Maya Lindqvist", department: "Executive", salary: 250000, dept_rank: 1 },
            { name: "Grace Liu", department: "Sales", salary: 180000, dept_rank: 1 },
            { name: "Noah Wilson", department: "Sales", salary: 95000, dept_rank: 2 },
            { name: "Isla Murphy", department: "Sales", salary: 91000, dept_rank: 3 },
            { name: "Raj Malhotra", department: "Support", salary: 88000, dept_rank: 1 },
          ],
        },
      ],
      solution: `SELECT name, department, salary,
       rank() OVER (PARTITION BY department ORDER BY salary DESC) AS dept_rank
FROM employees
ORDER BY department, dept_rank;`,
      explanation: "PARTITION BY restarts the ranking for each department, and the window ORDER BY decides who is first. The final ORDER BY only arranges the output.",
    },
    {
      kind: "code",
      id: "top-per-category",
      title: "Most expensive active product per category",
      difficulty: "medium",
      language: "sql",
      prompt: "For each category that has active products, return the single most expensive **active** product: `category_id`, `name`, `price`. Use a window function (not DISTINCT ON). Order by category_id.",
      requirements: ["Use row_number() partitioned by category_id", "Only active products", "Filter on the row number in an outer query"],
      starter: `SELECT category_id, name, price,
       row_number() OVER (PARTITION BY category_id ORDER BY price DESC) AS rn
FROM products
WHERE active;
`,
      hints: [
        "Put the starter query in a CTE or subquery.",
        "Filter `WHERE rn = 1` in the outer query and select only the requested columns.",
      ],
      tests: [
        {
          description: "five categories, one product each",
          expected: [
            { category_id: 2, name: "Laptop Pro 14", price: 1899 },
            { category_id: 3, name: "Studio Monitor", price: 499 },
            { category_id: 4, name: "Desk Lamp", price: 34.99 },
            { category_id: 5, name: "Espresso Machine", price: 649 },
            { category_id: 6, name: "Designing Data-Intensive Applications", price: 49.99 },
          ],
        },
        {
          description: "ordered by category_id",
          orderMatters: true,
          expected: [
            { category_id: 2, name: "Laptop Pro 14", price: 1899 },
            { category_id: 3, name: "Studio Monitor", price: 499 },
            { category_id: 4, name: "Desk Lamp", price: 34.99 },
            { category_id: 5, name: "Espresso Machine", price: 649 },
            { category_id: 6, name: "Designing Data-Intensive Applications", price: 49.99 },
          ],
        },
      ],
      solution: `WITH ranked AS (
  SELECT category_id, name, price,
         row_number() OVER (PARTITION BY category_id ORDER BY price DESC, id) AS rn
  FROM products
  WHERE active
)
SELECT category_id, name, price
FROM ranked
WHERE rn = 1
ORDER BY category_id;`,
      explanation: "The window numbers products within each category from most to least expensive. Because window functions cannot be filtered in the same query level, the outer query keeps rn = 1. Adding `id` as a tie-breaker makes the choice deterministic.",
    },
    {
      kind: "code",
      id: "pct-of-dept",
      title: "Share of department payroll",
      difficulty: "medium",
      language: "sql",
      prompt: "For employees in the **Engineering** department, return `name`, `salary` and `pct_of_dept`: their salary as a percentage of the department's total salary, rounded to 1 decimal. Order by salary descending.",
      requirements: ["Use sum(salary) OVER (…)", "Multiply by 100.0 to avoid integer division", "Round to 1 decimal"],
      starter: `SELECT name, salary, salary / sum(salary) AS pct_of_dept
FROM employees
WHERE department = 'Engineering';
`,
      hints: [
        "Without OVER, sum is a plain aggregate and needs GROUP BY. Add `OVER ()` to make it a window function.",
        "`round(100.0 * salary / sum(salary) OVER (), 1)`; integer / integer would truncate to 0.",
      ],
      tests: [
        {
          description: "five engineers with their percentage",
          orderMatters: true,
          expected: [
            { name: "Omar Haddad", salary: 210000, pct_of_dept: 28.0 },
            { name: "Priya Nair", salary: 165000, pct_of_dept: 22.0 },
            { name: "Lucas Weber", salary: 145000, pct_of_dept: 19.3 },
            { name: "Sofia Alvarez", salary: 118000, pct_of_dept: 15.7 },
            { name: "Tom Becker", salary: 112000, pct_of_dept: 14.9 },
          ],
        },
        {
          description: "percentages are rounded to one decimal",
          expected: [
            { name: "Omar Haddad", salary: 210000, pct_of_dept: 28.0 },
            { name: "Priya Nair", salary: 165000, pct_of_dept: 22.0 },
            { name: "Lucas Weber", salary: 145000, pct_of_dept: 19.3 },
            { name: "Sofia Alvarez", salary: 118000, pct_of_dept: 15.7 },
            { name: "Tom Becker", salary: 112000, pct_of_dept: 14.9 },
          ],
        },
      ],
      solution: `SELECT name, salary,
       round(100.0 * salary / sum(salary) OVER (PARTITION BY department), 1) AS pct_of_dept
FROM employees
WHERE department = 'Engineering'
ORDER BY salary DESC;`,
      explanation: "WHERE runs first, leaving five engineers. `sum(salary) OVER (PARTITION BY department)` (or `OVER ()` here, since only one department remains) puts the department total (750,000) on every row. Multiplying by `100.0` makes the arithmetic numeric instead of integer.",
    },
  ],

  quiz: [
    {
      id: "q-ranks",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Scores are 90, 90, 80. What does `dense_rank() OVER (ORDER BY score DESC)` return for 80?",
      options: ["2", "3", "1", "NULL"],
      answer: 0,
      explanation: "dense_rank gives the tied 90s rank 1 and continues without a gap: 80 gets 2. rank() would give 3.",
    },
    {
      id: "q-where-window",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does `SELECT name, rank() OVER (ORDER BY salary DESC) AS r FROM employees WHERE r = 1;` fail?",
      options: [
        "rank() needs PARTITION BY",
        "Window functions and their aliases are evaluated after WHERE",
        "rank() cannot be aliased",
        "ORDER BY is required at the end",
      ],
      answer: 1,
      explanation: "WHERE runs before the SELECT phase where window functions are computed. Filter in an outer query.",
    },
    {
      id: "q-rows-kept",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`SELECT department, avg(salary) OVER (PARTITION BY department) FROM employees` returns one row per department.",
      answer: false,
      explanation: "Window functions keep every input row: it returns 10 rows, each with its department's average.",
    },
    {
      id: "q-ntile",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which window function splits ordered rows into a given number of roughly equal buckets (e.g. quartiles)?",
      accepted: ["ntile", "ntile()"],
      explanation: "`ntile(4) OVER (ORDER BY x)` assigns bucket numbers 1–4.",
    },
  ],

  recap: [
    "Window functions add a computed column per row without collapsing rows.",
    "PARTITION BY defines independent groups; the window ORDER BY defines ranking order.",
    "row_number is unique, rank leaves gaps after ties, dense_rank does not.",
    "Window functions run in the SELECT phase: filter on them from an outer query.",
    "Top-N per group = number rows per partition, then filter rn <= N.",
  ],

  flashcards: [
    { id: "fc-over", kind: "definition", front: "What turns `sum(x)` into a window function?", back: "An `OVER (…)` clause. It then returns a value for every row instead of collapsing rows." },
    { id: "fc-rank-gap", kind: "concept", front: "Ranks for scores 10, 10, 8 with rank() and dense_rank()", back: "rank: 1, 1, 3. dense_rank: 1, 1, 2." },
    { id: "fc-topn", kind: "syntax", front: "Top 1 per group pattern", back: "`WITH r AS (SELECT *, row_number() OVER (PARTITION BY g ORDER BY v DESC, id) rn FROM t) SELECT * FROM r WHERE rn = 1`" },
    { id: "fc-tiebreak", kind: "mistake", front: "Why add `id` to a row_number window ORDER BY?", back: "To break ties deterministically; otherwise tied rows are numbered in arbitrary order." },
  ],

  references: [
    { label: "PostgreSQL docs: Window Functions tutorial", url: "https://www.postgresql.org/docs/current/tutorial-window.html" },
    { label: "PostgreSQL docs: Window Function list", url: "https://www.postgresql.org/docs/current/functions-window.html" },
    { label: "PostgreSQL docs: Window Function Calls (syntax)", url: "https://www.postgresql.org/docs/current/sql-expressions.html#SYNTAX-WINDOW-FUNCTIONS" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Frames and offset functions                                       */
/* -------------------------------------------------------------------------- */

const framesAndOffsets: Lesson = {
  slug: "frames-and-offset-functions",
  title: "Window Frames, Running Totals, LAG/LEAD and Gaps-and-Islands",
  level: "advanced",
  minutes: 45,
  summary: "Control exactly which rows a window aggregate sees with ROWS, RANGE and GROUPS frames; compare rows with lag and lead; and solve running-total, moving-average and gaps-and-islands problems.",
  objectives: [
    "Explain the default window frame and the last_value surprise it causes",
    "Write running totals and moving averages with explicit frames",
    "Compare each row with previous or next rows using lag and lead",
    "Group consecutive rows into islands with the row_number difference technique",
  ],
  keyConcepts: ["Window frame", "ROWS vs RANGE vs GROUPS", "UNBOUNDED PRECEDING / CURRENT ROW", "Peer rows", "Running total", "Moving average", "lag / lead", "first_value / last_value / nth_value", "Gaps and islands"],

  what: `For aggregate and value functions (\`sum\`, \`avg\`, \`first_value\`, \`last_value\`, \`nth_value\`), the window is narrowed further by a **frame**: the subset of the partition, relative to the current row, that the function actually sees.

\`\`\`sql
sum(amount) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)
\`\`\`

means "the current row and the six rows before it": a 7-row moving sum.

**Offset functions** \`lag(x, n)\` and \`lead(x, n)\` read a value from the row *n* positions before or after the current one in the partition's order. They ignore the frame. Together, frames and offsets cover time-series analysis in plain SQL: running totals, moving averages, period-over-period change, time between events, streaks.`,

  why: `Time-series questions are everywhere in production systems:

- Finance: cumulative revenue month by month, month-over-month growth.
- Product analytics: days between a user's orders, login streaks, session detection.
- Monitoring: 7-day moving averages that smooth noisy metrics.

Without frames and lag/lead these require self-joins on "the previous row", which are awkward to write (what is "previous" when dates have gaps?) and quadratic in cost. Window frames compute them in a single sorted pass. Understanding the **default frame** also prevents a classic bug where \`last_value\` appears to return the current row.`,

  how: `A frame has a **mode** and two **bounds**:

- **ROWS** counts physical rows: \`2 PRECEDING\` means two rows back.
- **RANGE** works on *values* of the ORDER BY column: \`INTERVAL '7 days' PRECEDING\` includes every row whose date is within 7 days. Rows with equal ORDER BY values (**peers**) are always all in or all out.
- **GROUPS** counts peer groups: \`1 PRECEDING\` means the previous set of tied values.

Bounds: \`UNBOUNDED PRECEDING\`, \`n PRECEDING\`, \`CURRENT ROW\`, \`n FOLLOWING\`, \`UNBOUNDED FOLLOWING\`. You can also \`EXCLUDE CURRENT ROW | GROUP | TIES\`.

**The default frame.** With an ORDER BY in OVER and no frame clause, the frame is \`RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW\`: from the partition start to the current row *and its peers*. That gives running totals for free, but means \`last_value()\` returns the current row (or its last peer), not the partition's last row. Without ORDER BY, the frame is the whole partition.`,

  subtopics: [
    {
      title: "Running totals and the peer trap",
      body: `\`sum(x) OVER (ORDER BY day)\` is a running total thanks to the default frame. But because the default is RANGE, **rows with the same ORDER BY value are summed together**: two orders on the same day both show the total including each other. If you want a strictly row-by-row running total, say \`ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW\` and add a tie-breaker to ORDER BY.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Ratings have many ties: compare RANGE (default) with ROWS
SELECT rating,
       sum(rating) OVER (ORDER BY rating)                          AS range_running,
       sum(rating) OVER (ORDER BY rating, id ROWS UNBOUNDED PRECEDING) AS rows_running
FROM reviews
ORDER BY rating, id;`,
      },
    },
    {
      title: "Moving averages with ROWS and RANGE",
      body: `A **moving (rolling) average** uses a sliding frame. With \`ROWS BETWEEN 2 PRECEDING AND CURRENT ROW\` each value averages the current and previous two *rows*, regardless of how far apart they are in time. If you want "the last 30 days", use RANGE with an interval offset, which handles irregular spacing correctly: days without data simply contribute nothing.

The first rows of a partition have smaller frames (only one or two rows available), so early moving averages are noisier. Filter them out or show them separately if that matters.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT created_at::text AS day, rating,
       count(*) OVER (ORDER BY created_at
                      RANGE BETWEEN INTERVAL '30 days' PRECEDING AND CURRENT ROW) AS reviews_last_30d,
       round(avg(rating) OVER (ORDER BY created_at
                      RANGE BETWEEN INTERVAL '30 days' PRECEDING AND CURRENT ROW), 2) AS avg_last_30d
FROM reviews
ORDER BY created_at;`,
      },
    },
    {
      title: "lag and lead",
      body: `\`lag(expr, offset = 1, default = NULL)\` returns \`expr\` from the row \`offset\` rows before the current one *within the partition*; \`lead\` looks ahead. The first row of each partition has no predecessor, so lag returns the default (NULL unless you provide one).

Typical uses: change versus previous period (\`revenue - lag(revenue)\`), growth rate (\`revenue / lag(revenue) - 1\`), time between events (\`ordered_at - lag(ordered_at)\`), detecting state changes (\`status <> lag(status)\`).`,
    },
    {
      title: "first_value, last_value and nth_value",
      body: `These return a value from a specific position **in the frame**. \`first_value\` works as expected with the default frame (the frame always starts at the partition start). \`last_value\` and \`nth_value\` usually need the frame extended to the whole partition:

\`\`\`sql
last_value(name) OVER (PARTITION BY department ORDER BY salary DESC
                       ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)
\`\`\`

Often it is simpler to use \`first_value\` with the opposite sort order.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT department, name, salary,
       first_value(name) OVER w_default AS highest_paid,
       last_value(name)  OVER w_default AS last_value_default_frame,
       last_value(name)  OVER (w_default ROWS BETWEEN UNBOUNDED PRECEDING
                                              AND UNBOUNDED FOLLOWING) AS lowest_paid
FROM employees
WINDOW w_default AS (PARTITION BY department ORDER BY salary DESC)
ORDER BY department, salary DESC;`,
      },
    },
    {
      title: "Gaps and islands",
      body: `An **island** is a run of consecutive values (consecutive login days, consecutive months with orders); **gaps** separate islands. The classic trick: within each partition, subtract \`row_number()\` from the value. For consecutive values both increase by 1, so the difference is constant inside an island and changes after a gap. Group by that difference.

| day | row_number | day − row_number |
|---|---|---|
| Mar 1 | 1 | Feb 29 |
| Mar 2 | 2 | Feb 29 |
| Mar 3 | 3 | Feb 29 |
| Mar 7 | 4 | Mar 3 |
| Mar 8 | 5 | Mar 3 |

Two groups: a 3-day streak and a 2-day streak. An alternative for state changes is to flag rows where \`value <> lag(value)\` and take a running sum of the flags as the island id.`,
    },
  ],

  syntax: {
    body: "Frame clause grammar:",
    code: {
      language: "sql",
      code: `{ ROWS | RANGE | GROUPS } frame_start
{ ROWS | RANGE | GROUPS } BETWEEN frame_start AND frame_end
  [ EXCLUDE { CURRENT ROW | GROUP | TIES | NO OTHERS } ]

frame_start / frame_end:
  UNBOUNDED PRECEDING | offset PRECEDING | CURRENT ROW
  | offset FOLLOWING | UNBOUNDED FOLLOWING

lag(expr [, offset [, default]]) OVER (PARTITION BY ... ORDER BY ...)
lead(expr [, offset [, default]]) OVER (...)`,
    },
  },

  examples: [
    {
      id: "monthly-running",
      title: "Monthly revenue with running total and month-over-month change",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `WITH monthly AS (
  SELECT date_trunc('month', o.ordered_at)::date AS month,
         sum(oi.quantity * oi.unit_price)       AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
  GROUP BY 1
)
SELECT month::text AS month,
       revenue,
       sum(revenue) OVER (ORDER BY month)            AS running_total,
       revenue - lag(revenue) OVER (ORDER BY month)  AS change_vs_prev
FROM monthly
ORDER BY month;`,
      explanation: "Aggregate to one row per month first, then apply window functions. Months are unique, so the default RANGE frame behaves like ROWS. January has no previous month, so its change is NULL.",
    },
    {
      id: "days-between-orders",
      title: "Days between a customer's orders",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `SELECT customer_id, id AS order_id, ordered_at::text AS ordered_at,
       ordered_at - lag(ordered_at) OVER (PARTITION BY customer_id ORDER BY ordered_at) AS days_since_prev,
       lead(id) OVER (PARTITION BY customer_id ORDER BY ordered_at) AS next_order_id
FROM orders
WHERE customer_id IN (1, 3, 7)
ORDER BY customer_id, ordered_at;`,
      explanation: "PARTITION BY customer_id makes lag and lead stay within one customer's history. Subtracting two dates gives an integer number of days. lead shows which order came next (NULL for the most recent one). Retention and churn analyses are built from exactly these columns.",
    },
    {
      id: "moving-average-rows",
      title: "Three-review moving average",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `SELECT id, created_at::text AS created_at, rating,
       round(avg(rating) OVER (ORDER BY created_at, id
                               ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS moving_avg_3
FROM reviews
ORDER BY created_at, id;`,
      explanation: "Each row averages itself and the two previous reviews. The first two rows average over fewer rows (1 and 2). A ROWS frame needs a deterministic order, hence the `id` tie-breaker.",
    },
    {
      id: "streaks",
      title: "Gaps and islands: login streaks",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `WITH logins(user_id, day) AS (
  VALUES (1, DATE '2024-03-01'), (1, '2024-03-02'), (1, '2024-03-03'),
         (1, '2024-03-07'), (1, '2024-03-08'),
         (2, '2024-03-01'), (2, '2024-03-03')
),
grouped AS (
  SELECT user_id, day,
         day - (row_number() OVER (PARTITION BY user_id ORDER BY day))::int AS island
  FROM logins
)
SELECT user_id,
       min(day)::text AS streak_start,
       max(day)::text AS streak_end,
       count(*)       AS days
FROM grouped
GROUP BY user_id, island
ORDER BY user_id, streak_start;`,
      explanation: "For consecutive days, `day - row_number` is constant, so it labels each island. Grouping by (user, island) yields one row per streak with its start, end and length. The same idea finds consecutive months with orders, uptime periods or sequences of ids without gaps.",
    },
    {
      id: "status-changes",
      title: "Real-world: detecting changes and sessionising events",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `-- Page views; a new session starts after 30 minutes of inactivity
WITH views(user_id, at) AS (
  VALUES (1, TIMESTAMP '2024-05-01 09:00'), (1, '2024-05-01 09:10'),
         (1, '2024-05-01 09:55'), (1, '2024-05-01 10:05'),
         (2, '2024-05-01 09:00')
),
flagged AS (
  SELECT user_id, at,
         CASE WHEN at - lag(at) OVER (PARTITION BY user_id ORDER BY at) <= INTERVAL '30 minutes'
              THEN 0 ELSE 1 END AS is_new_session
  FROM views
)
SELECT user_id, at::text AS at,
       sum(is_new_session) OVER (PARTITION BY user_id ORDER BY at) AS session_no
FROM flagged
ORDER BY user_id, at;`,
      explanation: "lag finds the gap since the previous event; a gap over 30 minutes (or no previous event) flags a new session. A running sum of the flags numbers the sessions. Product analytics tools compute sessions exactly like this, directly in SQL warehouses or PostgreSQL.",
    },
  ],

  internals: `### How frames are evaluated

The WindowAgg node keeps the current partition in a tuplestore and maintains frame head and tail pointers as the current row advances.

- **Growing frames** (\`UNBOUNDED PRECEDING … CURRENT ROW\`) only add rows, so aggregates are updated incrementally in O(1) per row.
- **Sliding frames** (\`n PRECEDING\`) must also remove rows. If the aggregate defines an *inverse transition function* (\`sum\`, \`count\`, \`avg\` for numeric types do), PostgreSQL subtracts the departing row; otherwise (e.g. \`max\`) it recomputes the aggregate over the frame, which is O(frame size) per row.
- **RANGE with an offset** requires exactly one ORDER BY column of a type that supports \`+\`/\`-\` with the offset (numbers, dates, timestamps with intervals).
- \`lag\`/\`lead\` simply read the tuplestore at a relative position and ignore the frame.

The planner sorts by \`PARTITION BY\` keys followed by \`ORDER BY\` keys. An index on \`(customer_id, ordered_at)\` can provide that order and remove the Sort node entirely.`,

  mistakes: [
    {
      title: "last_value with the default frame",
      explanation: "With ORDER BY and no frame clause, the frame ends at the current row, so last_value returns the current row (or its last peer). Extend the frame to UNBOUNDED FOLLOWING, or use first_value with the reverse order.",
      wrong: { language: "sql", code: `SELECT name,\n       last_value(name) OVER (ORDER BY salary DESC) AS lowest_paid\nFROM employees;` },
      right: { language: "sql", code: `SELECT name,\n       first_value(name) OVER (ORDER BY salary ASC) AS lowest_paid\nFROM employees;` },
    },
    {
      title: "Running totals that jump on ties",
      explanation: "The default RANGE frame includes all peers of the current row, so rows with equal ORDER BY values show the same (combined) running total. Use ROWS and a unique tie-breaker for row-by-row totals.",
      wrong: { language: "sql", code: `sum(amount) OVER (ORDER BY ordered_at)` },
      right: { language: "sql", code: `sum(amount) OVER (ORDER BY ordered_at, id\n                  ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)` },
    },
    {
      title: "Using ROWS for calendar windows",
      explanation: "`ROWS 6 PRECEDING` means six rows, not six days. With missing days it spans more than a week. Use `RANGE BETWEEN INTERVAL '6 days' PRECEDING AND CURRENT ROW`, or join to a complete calendar from generate_series first.",
    },
    {
      title: "Forgetting PARTITION BY in lag",
      explanation: "Without PARTITION BY customer_id, lag compares a customer's first order with another customer's last order. Partition by the entity whose history you are analysing.",
    },
  ],

  bestPractices: [
    "Write the frame clause explicitly whenever you use sum/avg/last_value with ORDER BY; do not rely on the default.",
    "Aggregate to the reporting grain (day, month) first, then apply window functions.",
    "Use RANGE with intervals for time-based windows and ROWS for count-based windows.",
    "Always partition lag/lead by the entity whose history you are comparing.",
    "Use the row_number difference or a running sum of change flags for gaps-and-islands problems.",
  ],

  interview: [
    {
      question: "What is the default window frame and why does it matter?",
      answer: "With ORDER BY in the window and no frame clause, it is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` (including peers). Running sums work automatically, but last_value returns the current row's peer group rather than the partition's last row, and tied rows share a running total. Without ORDER BY, the frame is the entire partition.",
      level: "intermediate",
    },
    {
      question: "What is the difference between ROWS and RANGE frames?",
      answer: "ROWS counts physical rows relative to the current row. RANGE uses the ORDER BY value: offsets are value distances (e.g. 7 days), and peers with equal values are always included together. GROUPS counts peer groups.",
      level: "intermediate",
    },
    {
      question: "How would you find the longest streak of consecutive days a user logged in?",
      answer: "Deduplicate to one row per user per day, compute `day - row_number() OVER (PARTITION BY user ORDER BY day)` as an island key, group by user and key to get streak lengths with count(*), then take the max per user. This is the gaps-and-islands technique.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "running-revenue",
      title: "Monthly running total",
      difficulty: "medium",
      language: "sql",
      prompt: "Compute revenue per month (sum of `quantity * unit_price` for **non-cancelled** orders, month from `date_trunc('month', ordered_at)`), and return `month` (as text, e.g. `2024-01-01`), `revenue` and `running_total`. Order by month.",
      requirements: ["Aggregate to one row per month first", "Exclude cancelled orders", "running_total is the cumulative sum ordered by month", "Cast month to date then text"],
      starter: `SELECT date_trunc('month', o.ordered_at)::date::text AS month,
       sum(oi.quantity * oi.unit_price) AS revenue
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
WHERE o.status <> 'cancelled'
GROUP BY 1
ORDER BY 1;
`,
      hints: [
        "You can apply a window function directly to an aggregate: `sum(sum(...)) OVER (ORDER BY ...)`.",
        "Or put the starter in a CTE and compute `sum(revenue) OVER (ORDER BY month)` outside.",
      ],
      tests: [
        {
          description: "nine months with cumulative totals",
          orderMatters: true,
          expected: [
            { month: "2024-01-01", revenue: 2056.48, running_total: 2056.48 },
            { month: "2024-02-01", revenue: 727.96, running_total: 2784.44 },
            { month: "2024-03-01", revenue: 2021.99, running_total: 4806.43 },
            { month: "2024-04-01", revenue: 2065.98, running_total: 6872.41 },
            { month: "2024-05-01", revenue: 867.0, running_total: 7739.41 },
            { month: "2024-06-01", revenue: 243.48, running_total: 7982.89 },
            { month: "2024-07-01", revenue: 1191.0, running_total: 9173.89 },
            { month: "2024-08-01", revenue: 857.0, running_total: 10030.89 },
            { month: "2024-09-01", revenue: 214.96, running_total: 10245.85 },
          ],
        },
        {
          description: "the final running total equals total revenue",
          hidden: true,
          expected: [
            { month: "2024-01-01", revenue: 2056.48, running_total: 2056.48 },
            { month: "2024-02-01", revenue: 727.96, running_total: 2784.44 },
            { month: "2024-03-01", revenue: 2021.99, running_total: 4806.43 },
            { month: "2024-04-01", revenue: 2065.98, running_total: 6872.41 },
            { month: "2024-05-01", revenue: 867.0, running_total: 7739.41 },
            { month: "2024-06-01", revenue: 243.48, running_total: 7982.89 },
            { month: "2024-07-01", revenue: 1191.0, running_total: 9173.89 },
            { month: "2024-08-01", revenue: 857.0, running_total: 10030.89 },
            { month: "2024-09-01", revenue: 214.96, running_total: 10245.85 },
          ],
        },
      ],
      solution: `WITH monthly AS (
  SELECT date_trunc('month', o.ordered_at)::date AS month,
         sum(oi.quantity * oi.unit_price)       AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
  GROUP BY 1
)
SELECT month::text AS month,
       revenue,
       sum(revenue) OVER (ORDER BY month ROWS UNBOUNDED PRECEDING) AS running_total
FROM monthly
ORDER BY month;`,
      explanation: "The CTE reduces the data to the monthly grain; the window sum then accumulates month by month. `ROWS UNBOUNDED PRECEDING` makes the frame explicit (months are unique, so RANGE would give the same result here).",
    },
    {
      kind: "code",
      id: "days-since-prev",
      title: "Days since previous order",
      difficulty: "medium",
      language: "sql",
      prompt: "For customers 1, 3 and 7, return `customer_id`, `order_id`, `ordered_at` (as text) and `days_since_prev`: the number of days since that customer's previous order (NULL for their first). Order by customer_id, then ordered_at.",
      requirements: ["Use lag partitioned by customer", "Subtract dates to get days", "NULL for each customer's first order"],
      starter: `SELECT customer_id, id AS order_id, ordered_at::text AS ordered_at,
       ordered_at - lag(ordered_at) OVER (ORDER BY ordered_at) AS days_since_prev
FROM orders
WHERE customer_id IN (1, 3, 7)
ORDER BY customer_id, ordered_at;
`,
      hints: [
        "The starter compares orders across different customers. What is missing in the OVER clause?",
        "Add `PARTITION BY customer_id` so lag only looks at the same customer's orders.",
      ],
      tests: [
        {
          description: "nine orders with gaps per customer",
          orderMatters: true,
          expected: [
            { customer_id: 1, order_id: 1, ordered_at: "2024-01-10", days_since_prev: null },
            { customer_id: 1, order_id: 4, ordered_at: "2024-02-18", days_since_prev: 39 },
            { customer_id: 1, order_id: 13, ordered_at: "2024-06-30", days_since_prev: 133 },
            { customer_id: 3, order_id: 3, ordered_at: "2024-02-03", days_since_prev: null },
            { customer_id: 3, order_id: 8, ordered_at: "2024-04-02", days_since_prev: 59 },
            { customer_id: 3, order_id: 16, ordered_at: "2024-08-01", days_since_prev: 121 },
            { customer_id: 7, order_id: 6, ordered_at: "2024-03-11", days_since_prev: null },
            { customer_id: 7, order_id: 10, ordered_at: "2024-05-06", days_since_prev: 56 },
            { customer_id: 7, order_id: 18, ordered_at: "2024-09-02", days_since_prev: 119 },
          ],
        },
        {
          description: "each customer's first order has NULL",
          expected: [
            { customer_id: 1, order_id: 1, ordered_at: "2024-01-10", days_since_prev: null },
            { customer_id: 1, order_id: 4, ordered_at: "2024-02-18", days_since_prev: 39 },
            { customer_id: 1, order_id: 13, ordered_at: "2024-06-30", days_since_prev: 133 },
            { customer_id: 3, order_id: 3, ordered_at: "2024-02-03", days_since_prev: null },
            { customer_id: 3, order_id: 8, ordered_at: "2024-04-02", days_since_prev: 59 },
            { customer_id: 3, order_id: 16, ordered_at: "2024-08-01", days_since_prev: 121 },
            { customer_id: 7, order_id: 6, ordered_at: "2024-03-11", days_since_prev: null },
            { customer_id: 7, order_id: 10, ordered_at: "2024-05-06", days_since_prev: 56 },
            { customer_id: 7, order_id: 18, ordered_at: "2024-09-02", days_since_prev: 119 },
          ],
        },
      ],
      solution: `SELECT customer_id, id AS order_id, ordered_at::text AS ordered_at,
       ordered_at - lag(ordered_at) OVER (PARTITION BY customer_id ORDER BY ordered_at) AS days_since_prev
FROM orders
WHERE customer_id IN (1, 3, 7)
ORDER BY customer_id, ordered_at;`,
      explanation: "Partitioning restricts lag to one customer's own history, so each customer's first order has no predecessor and gets NULL. `date - date` yields an integer number of days.",
    },
    {
      kind: "code",
      id: "login-streaks",
      title: "Gaps and islands: streaks",
      difficulty: "hard",
      language: "sql",
      prompt: `The starter defines a \`logins(user_id, day)\` CTE. Return one row per streak of **consecutive** days per user: \`user_id\`, \`streak_start\` and \`streak_end\` (as text) and \`days\` (length). Order by user_id, then streak_start.`,
      requirements: ["Keep the provided logins CTE", "Use row_number() to label islands", "Group by user and island"],
      starter: `WITH logins(user_id, day) AS (
  VALUES (1, DATE '2024-03-01'), (1, '2024-03-02'), (1, '2024-03-03'),
         (1, '2024-03-07'), (1, '2024-03-08'),
         (2, '2024-03-01'), (2, '2024-03-03')
)
SELECT user_id, day::text AS day
FROM logins
ORDER BY user_id, day;
`,
      hints: [
        "Inside a second CTE compute `day - (row_number() OVER (PARTITION BY user_id ORDER BY day))::int AS island`.",
        "Consecutive days share the same island value.",
        "Group by user_id and island; use min(day), max(day) and count(*).",
      ],
      tests: [
        {
          description: "four streaks",
          orderMatters: true,
          expected: [
            { user_id: 1, streak_start: "2024-03-01", streak_end: "2024-03-03", days: 3 },
            { user_id: 1, streak_start: "2024-03-07", streak_end: "2024-03-08", days: 2 },
            { user_id: 2, streak_start: "2024-03-01", streak_end: "2024-03-01", days: 1 },
            { user_id: 2, streak_start: "2024-03-03", streak_end: "2024-03-03", days: 1 },
          ],
        },
        {
          description: "streak lengths are correct",
          expected: [
            { user_id: 1, streak_start: "2024-03-01", streak_end: "2024-03-03", days: 3 },
            { user_id: 1, streak_start: "2024-03-07", streak_end: "2024-03-08", days: 2 },
            { user_id: 2, streak_start: "2024-03-01", streak_end: "2024-03-01", days: 1 },
            { user_id: 2, streak_start: "2024-03-03", streak_end: "2024-03-03", days: 1 },
          ],
        },
      ],
      solution: `WITH logins(user_id, day) AS (
  VALUES (1, DATE '2024-03-01'), (1, '2024-03-02'), (1, '2024-03-03'),
         (1, '2024-03-07'), (1, '2024-03-08'),
         (2, '2024-03-01'), (2, '2024-03-03')
),
grouped AS (
  SELECT user_id, day,
         day - (row_number() OVER (PARTITION BY user_id ORDER BY day))::int AS island
  FROM logins
)
SELECT user_id,
       min(day)::text AS streak_start,
       max(day)::text AS streak_end,
       count(*)       AS days
FROM grouped
GROUP BY user_id, island
ORDER BY user_id, streak_start;`,
      explanation: "Within a streak, day and row_number both increase by one per row, so their difference is constant; after a gap, day jumps further than row_number and the difference changes. Grouping by that difference collapses each streak into one row. `date - integer` is a date, which is a fine grouping key.",
    },
  ],

  quiz: [
    {
      id: "q-default-frame",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the frame of `sum(x) OVER (ORDER BY d)` when no frame clause is given?",
      options: [
        "The entire partition",
        "RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW",
        "ROWS BETWEEN 1 PRECEDING AND CURRENT ROW",
        "Only the current row",
      ],
      answer: 1,
      explanation: "With ORDER BY, the default frame runs from the partition start to the current row and its peers (RANGE mode).",
    },
    {
      id: "q-lastvalue",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "Salaries are unique. What does `last_value(name) OVER (ORDER BY salary DESC)` return on each row?",
      options: ["The lowest-paid employee", "The highest-paid employee", "The current row's name", "NULL"],
      answer: 2,
      explanation: "The default frame ends at the current row (no ties), so the last value in the frame is the current row itself.",
    },
    {
      id: "q-lag-first",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `lag(amount) OVER (PARTITION BY customer_id ORDER BY day)` return for a customer's first row?",
      options: ["0", "NULL", "The previous customer's last amount", "An error"],
      answer: 1,
      explanation: "There is no earlier row within the partition, so lag returns its default, NULL (or the third argument if given).",
    },
    {
      id: "q-calendar",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Daily metrics have missing days. Which frame gives a true 7-day rolling sum?",
      options: [
        "ROWS BETWEEN 6 PRECEDING AND CURRENT ROW",
        "RANGE BETWEEN INTERVAL '6 days' PRECEDING AND CURRENT ROW",
        "GROUPS BETWEEN 6 PRECEDING AND CURRENT ROW",
        "The default frame",
      ],
      answer: 1,
      explanation: "RANGE with an interval offset uses date values, so missing days do not stretch the window. ROWS and GROUPS count rows/peer groups.",
    },
    {
      id: "q-islands",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which techniques can assign island ids to consecutive runs? (Select all that apply)",
      options: [
        "`value - row_number() OVER (PARTITION BY k ORDER BY value)` for consecutive integers/dates",
        "A running sum of a 'changed vs lag()' flag",
        "`rank() OVER (ORDER BY value)` alone",
        "`ntile(2) OVER (ORDER BY value)`",
      ],
      answers: [0, 1],
      explanation: "The row_number difference is constant within consecutive runs, and summing change flags increments the id at each break. rank and ntile do not detect gaps.",
    },
  ],

  recap: [
    "Frames narrow the window for aggregates and value functions; lag/lead ignore frames.",
    "Default frame with ORDER BY = RANGE UNBOUNDED PRECEDING to CURRENT ROW (including peers).",
    "ROWS counts rows, RANGE uses value distances (great for dates), GROUPS counts peer groups.",
    "lag/lead compare rows with their neighbours; always partition by the entity.",
    "Gaps and islands: value − row_number is constant within a consecutive run.",
  ],

  flashcards: [
    { id: "fc-frame", kind: "definition", front: "Window frame", back: "The subset of the partition, relative to the current row, that an aggregate or value function sees." },
    { id: "fc-default", kind: "mistake", front: "Why does last_value(x) OVER (ORDER BY y) return the current row?", back: "The default frame ends at the current row (and its peers). Use ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING." },
    { id: "fc-moving", kind: "syntax", front: "3-row moving average", back: "`avg(x) OVER (ORDER BY d, id ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)`" },
    { id: "fc-islands", kind: "interview", front: "Gaps-and-islands key", back: "`day - row_number() OVER (PARTITION BY user ORDER BY day)` is constant within a streak of consecutive days." },
  ],

  references: [
    { label: "PostgreSQL docs: Window Function Calls (frames)", url: "https://www.postgresql.org/docs/current/sql-expressions.html#SYNTAX-WINDOW-FUNCTIONS" },
    { label: "PostgreSQL docs: Window Functions", url: "https://www.postgresql.org/docs/current/functions-window.html" },
  ],
};

const windowFunctions: Module = {
  slug: "window-functions",
  title: "Window Functions",
  level: "advanced",
  introduction: `Window functions are the most powerful analytical feature of SQL: they compute rankings, running totals, moving averages and comparisons with neighbouring rows while keeping every detail row. This module starts with partitions and ranking functions, then moves to frames, offset functions and classic analytics patterns such as top-N per group and gaps-and-islands.`,
  objectives: [
    "Use OVER, PARTITION BY and window ORDER BY correctly",
    "Choose the right ranking function for data with ties",
    "Control frames for running totals and moving averages",
    "Solve period-over-period, top-N and gaps-and-islands problems in SQL",
  ],
  lessons: [rankingAndPartitions, framesAndOffsets],
  quiz: [
    {
      id: "m7-phase",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In the logical evaluation order, when are window functions computed?",
      options: ["Before WHERE", "Between WHERE and GROUP BY", "After GROUP BY/HAVING, in the SELECT phase", "After ORDER BY"],
      answer: 2,
      explanation: "They operate on the rows produced by FROM/WHERE/GROUP BY/HAVING, before DISTINCT, ORDER BY and LIMIT.",
    },
    {
      id: "m7-rownum",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You must return exactly one 'latest order' per customer even if two orders share a date. What should the window ORDER BY be?",
      options: ["ordered_at DESC", "ordered_at DESC, id DESC", "customer_id", "No ORDER BY"],
      answer: 1,
      explanation: "A unique tie-breaker makes row_number deterministic when dates tie.",
    },
    {
      id: "m7-frame-rows",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` always covers exactly seven calendar days.",
      answer: false,
      explanation: "It covers seven rows. With missing or duplicate days that is not seven calendar days; use RANGE with an interval.",
    },
    {
      id: "m7-share",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Which expression gives each row's percentage of the grand total of `amount`?",
      options: [
        "`100.0 * amount / sum(amount)`",
        "`100.0 * amount / sum(amount) OVER ()`",
        "`100.0 * amount / count(*) OVER ()`",
        "`percent_rank() OVER (ORDER BY amount)`",
      ],
      answer: 1,
      explanation: "`sum(amount) OVER ()` is the total over all rows, available on each row without GROUP BY.",
    },
  ],
  assignment: {
    title: "Sales analytics report",
    brief: "Produce a set of analytics queries over the shop dataset that a product manager could paste into a dashboard.",
    requirements: [
      "Monthly revenue with running total, month-over-month change and percentage change",
      "Top 2 products by revenue in each category, handling ties with rank()",
      "For each customer: number of orders, average days between orders (using lag) and days since their last order relative to 2024-10-01",
      "A 3-order moving average of order value per customer",
    ],
    acceptanceCriteria: [
      "All window frames are written explicitly where the default would be ambiguous",
      "Running totals end at the overall non-cancelled revenue (10,245.85)",
      "Queries return deterministic results (tie-breakers present) and run without errors",
    ],
    stretchGoals: ["Find each customer's longest streak of consecutive months with at least one order using gaps-and-islands"],
  },
  summary: [
    "Window functions add per-row results computed over related rows without collapsing them.",
    "Ranking functions differ in tie handling; add tie-breakers for deterministic results.",
    "Frames (ROWS/RANGE/GROUPS) control running and moving calculations; know the default frame.",
    "lag/lead and the row_number difference technique solve time-series and streak problems.",
  ],
};

export default windowFunctions;
