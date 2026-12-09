import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Joins                                                             */
/* -------------------------------------------------------------------------- */

const joins: Lesson = {
  slug: "joins",
  title: "Joins: Combining Rows from Related Tables",
  level: "intermediate",
  minutes: 40,
  summary: "Combine rows from several tables with INNER, LEFT, RIGHT, FULL, CROSS and self joins, and avoid the classic join bugs: lost rows, duplicated rows and double counting.",
  objectives: [
    "Write INNER, LEFT, RIGHT, FULL OUTER and CROSS joins and predict their row counts",
    "Use a self join to relate rows of the same table (employees to managers)",
    "Find rows with no match (anti join) and rows with at least one match (semi join)",
    "Recognise join fan-out and avoid double counting in aggregates",
  ],
  keyConcepts: ["Join condition (ON)", "INNER JOIN", "LEFT / RIGHT / FULL OUTER JOIN", "CROSS JOIN", "Self join", "Anti join", "Semi join", "Fan-out"],

  what: `A **join** combines rows from two tables into wider rows, pairing each row of the left table with the rows of the right table that satisfy a **join condition** (usually "this foreign key equals that primary key").

- **INNER JOIN** keeps only pairs that match.
- **LEFT (OUTER) JOIN** keeps every left row; where there is no match, the right-hand columns are NULL.
- **RIGHT JOIN** is the mirror image; **FULL OUTER JOIN** keeps unmatched rows from both sides.
- **CROSS JOIN** pairs every row with every row (a Cartesian product).
- A **self join** joins a table to itself using two aliases, for example employees to their managers.`,

  why: `Normalised schemas split facts across tables: an order row knows its \`customer_id\` but not the customer's name; an order item knows a \`product_id\` but not the product's category. Almost every useful question ("revenue per category", "customers who never ordered", "who reports to whom") needs data from several tables at once.

Joins are also where most wrong-but-plausible results come from. An INNER join silently drops customers without orders; joining two one-to-many relationships multiplies rows and inflates sums. Knowing exactly how many rows each join produces is the difference between a correct report and a misleading one.`,

  how: `Logically, \`A JOIN B ON cond\` forms every pair (a, b) and keeps those where \`cond\` is true. Outer joins then add back unmatched rows padded with NULLs:

1. Compute the matching pairs (the inner join).
2. LEFT: for each row of A that matched nothing, add (a, NULL…).
3. RIGHT: for each row of B that matched nothing, add (NULL…, b).
4. FULL: do both.

Physically, PostgreSQL never builds the full Cartesian product. The planner chooses a **nested loop** (for each outer row, look up matches, ideally through an index), a **hash join** (build a hash table on the smaller input, probe it with the other) or a **merge join** (walk two sorted inputs in step). You will read these in EXPLAIN output in the *Indexes and Query Plans* module.

Joins are associative for inner joins, so the planner reorders them freely. Outer joins restrict reordering, and a condition placed in \`WHERE\` instead of \`ON\` can turn an outer join back into an inner one.`,

  subtopics: [
    {
      title: "INNER JOIN and table aliases",
      body: `An inner join returns only rows that have a partner on both sides. Aliases (\`FROM products AS p\`) keep queries short and are required when the same table appears twice. Always qualify columns (\`p.name\`, \`c.name\`) when both tables have a column with that name, otherwise PostgreSQL raises \`column reference "name" is ambiguous\`.

\`JOIN\` alone means \`INNER JOIN\`. \`USING (col)\` is shorthand when both columns share a name; \`NATURAL JOIN\` joins on *every* same-named column and is dangerous because adding a column (say \`updated_at\`) to both tables silently changes the join.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT p.name AS product, c.name AS category, p.price
FROM products AS p
JOIN categories AS c ON c.id = p.category_id
ORDER BY c.name, p.price DESC;`,
      },
    },
    {
      title: "LEFT, RIGHT and FULL outer joins",
      body: `A LEFT JOIN keeps every row from the left table. It is the right choice whenever the left rows must appear even without matches: "all customers with their order count, including zero".

> [!WARNING]
> A filter on the right table in \`WHERE\` removes the NULL-padded rows and turns a LEFT JOIN into an inner join. Put conditions about the *right* table in the \`ON\` clause when you want to keep unmatched left rows.

RIGHT JOIN is rarely used: swap the tables and use LEFT JOIN instead, which reads more naturally. FULL OUTER JOIN is useful for reconciliation: comparing two lists and seeing rows that exist on only one side.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Every customer and their paid orders; customers without one still appear
SELECT c.name, o.id AS paid_order
FROM customers AS c
LEFT JOIN orders AS o
  ON o.customer_id = c.id
 AND o.status = 'paid'          -- condition in ON keeps unmatched customers
ORDER BY c.name;`,
      },
    },
    {
      title: "Self joins and CROSS JOIN",
      body: `A **self join** treats one table as two by giving it two aliases. \`employees.manager_id\` references \`employees.id\`, so joining \`employees e\` to \`employees m ON m.id = e.manager_id\` shows each employee next to their manager. Use LEFT JOIN so the CEO (manager NULL) is not lost.

**CROSS JOIN** returns every combination: 12 customers × 6 categories = 72 rows. It is useful to generate a grid (every month × every product) that you then LEFT JOIN facts onto so that missing combinations show as zero.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT e.name AS employee, e.title, m.name AS manager
FROM employees AS e
LEFT JOIN employees AS m ON m.id = e.manager_id
ORDER BY e.id;`,
      },
    },
    {
      title: "Semi joins and anti joins",
      body: `A **semi join** returns left rows that have *at least one* match, each left row once: "customers who have placed an order". Write it with \`EXISTS\` (or \`IN\`), not with a plain join, which would repeat the customer once per order.

An **anti join** returns left rows with *no* match: "customers who never ordered". Two idiomatic forms:

- \`LEFT JOIN … WHERE right.id IS NULL\`
- \`WHERE NOT EXISTS (SELECT 1 FROM … )\`

Both are planned as an *Anti Join* by PostgreSQL. Avoid \`NOT IN (subquery)\` when the subquery can return NULL (explained in the next lesson).`,
    },
    {
      title: "Fan-out and double counting",
      body: `Joining a row to a one-to-many relationship repeats it once per child. Joining it to **two** independent one-to-many relationships multiplies them: a customer with 3 orders and 2 reviews produces 3 × 2 = 6 rows, so \`count(r.id)\` reports 6 reviews and \`sum\` over order amounts is inflated.

Fixes: aggregate each child table separately in a subquery/CTE and join the already-aggregated results, or use \`count(DISTINCT …)\` when counting (which does not fix sums).`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Wrong: reviews are counted once per order
SELECT c.name, count(DISTINCT o.id) AS orders, count(r.id) AS reviews_wrong
FROM customers c
LEFT JOIN orders  o ON o.customer_id = c.id
LEFT JOIN reviews r ON r.customer_id = c.id
WHERE c.id = 1
GROUP BY c.name;   -- Ava: 3 orders, 2 reviews, but reports 6`,
      },
    },
  ],

  syntax: {
    body: "Join syntax. Joins chain left to right; each ON can reference any table introduced before it.",
    code: {
      language: "sql",
      code: `SELECT ...
FROM a
[INNER] JOIN b ON b.a_id = a.id
LEFT  [OUTER] JOIN c ON c.b_id = b.id AND c.kind = 'x'
RIGHT [OUTER] JOIN d ON ...
FULL  [OUTER] JOIN e ON ...
CROSS JOIN f
JOIN g USING (shared_column);`,
    },
  },

  examples: [
    {
      id: "order-lines",
      title: "Three-table join: order lines with product names",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `SELECT o.id AS order_id,
       c.name AS customer,
       p.name AS product,
       oi.quantity,
       oi.unit_price
FROM orders o
JOIN customers   c  ON c.id = o.customer_id
JOIN order_items oi ON oi.order_id = o.id
JOIN products    p  ON p.id = oi.product_id
WHERE o.id IN (1, 5)
ORDER BY o.id, p.name;`,
      explanation: "Each join follows one foreign key. `order_items` is the junction table between orders and products (a many-to-many relationship), so an order with three items yields three rows. Order 5 has three lines, order 1 has two: 5 rows total.",
    },
    {
      id: "left-join-count",
      title: "Customers with their order count, including zero",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `SELECT c.name, count(o.id) AS order_count
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id, c.name
ORDER BY order_count DESC, c.name;`,
      explanation: "With an INNER JOIN, Kofi Mensah (no orders) would vanish. With LEFT JOIN he appears with `o.id` NULL, and `count(o.id)` ignores NULLs, so his count is 0. `count(*)` would wrongly report 1 because it counts the padded row.",
    },
    {
      id: "where-kills-left",
      title: "The WHERE clause that turns LEFT into INNER",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- Intended: every customer with their delivered orders (or NULL).
-- Actual: Daniel, Farah, Julia and Lena vanish.
SELECT c.name, o.id
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.status = 'delivered' OR o.status IS NULL
ORDER BY c.name;`,
      explanation: "Kofi survives because his padded row has a NULL status, but customers whose orders are all non-delivered (Daniel cancelled, Farah shipped, Julia and Lena pending) get rows with a non-NULL status, which the WHERE removes, so they disappear entirely. Moving `o.status = 'delivered'` into the ON clause keeps every customer exactly once per delivered order or once with NULL. Compare the row counts of both versions.",
    },
    {
      id: "full-outer-reconcile",
      title: "FULL OUTER JOIN for reconciliation",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `-- Compare products that were ordered with products that were reviewed
WITH ordered  AS (SELECT DISTINCT product_id FROM order_items),
     reviewed AS (SELECT DISTINCT product_id FROM reviews)
SELECT coalesce(o.product_id, r.product_id) AS product_id,
       o.product_id IS NOT NULL AS was_ordered,
       r.product_id IS NOT NULL AS was_reviewed
FROM ordered o
FULL OUTER JOIN reviewed r ON r.product_id = o.product_id
WHERE o.product_id IS NULL OR r.product_id IS NULL
ORDER BY product_id;`,
      explanation: "FULL OUTER JOIN keeps rows that exist on either side only. Filtering for a NULL on one side lists the differences: products ordered but never reviewed. The same pattern reconciles payments against invoices, or a CSV import against existing rows.",
    },
    {
      id: "category-revenue",
      title: "Real-world: revenue per top-level category",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `SELECT coalesce(parent.name, cat.name) AS top_category,
       sum(oi.quantity * oi.unit_price)  AS revenue
FROM order_items oi
JOIN orders     o      ON o.id = oi.order_id AND o.status <> 'cancelled'
JOIN products   p      ON p.id = oi.product_id
JOIN categories cat    ON cat.id = p.category_id
LEFT JOIN categories parent ON parent.id = cat.parent_id
GROUP BY 1
ORDER BY revenue DESC;`,
      explanation: "Categories form a two-level tree. Joining `categories` twice (once as the product's category, once as its parent) rolls Computers and Audio up into Electronics. Revenue uses `order_items.unit_price` (the price at purchase time), and cancelled orders are excluded in the ON clause of an inner join, which is equivalent to WHERE here.",
    },
  ],

  visualization: {
    id: "sql-joins",
    caption: "Switch between INNER, LEFT, RIGHT and FULL joins and watch which rows of each table survive and which columns are padded with NULL. Pay attention to the unmatched rows on each side.",
  },

  internals: `### How PostgreSQL executes joins

- **Nested Loop:** for each row from the outer input, scan the inner input for matches. Cheap when the outer side is small and the inner side has an index on the join key (an *Index Scan* per outer row). Also the only algorithm that handles arbitrary non-equality conditions.
- **Hash Join:** reads the smaller input and builds an in-memory hash table keyed on the join column, then streams the larger input and probes it. Excellent for large unsorted equi-joins; limited by \`work_mem\` (spills to disk in batches when the hash table does not fit).
- **Merge Join:** both inputs sorted on the join key (via an index or a Sort node) are walked in lock-step. Good for large inputs that are already sorted.

### Join order

For *n* tables there are many possible orders. The planner searches them exhaustively up to \`join_collapse_limit\` / \`from_collapse_limit\` (default 8) and switches to the genetic optimizer (GEQO) at \`geqo_threshold\` (default 12) tables. Anti and semi joins appear in plans as \`Hash Anti Join\`, \`Nested Loop Semi Join\` and so on, which is why \`NOT EXISTS\` is usually as fast as the LEFT JOIN … IS NULL form.

> [!NOTE]
> Foreign keys do not create indexes on the referencing column. An index on \`orders(customer_id)\` is what makes a nested-loop join from customers to orders fast.`,

  mistakes: [
    {
      title: "Filtering the optional side in WHERE",
      explanation: "A condition on the right-hand table of a LEFT JOIN in WHERE removes the NULL-padded rows, so unmatched left rows disappear. Move it into ON.",
      wrong: { language: "sql", code: `SELECT c.name, o.id\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.status = 'paid';` },
      right: { language: "sql", code: `SELECT c.name, o.id\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid';` },
    },
    {
      title: "Summing across two one-to-many joins",
      explanation: "Joining orders and reviews to customers multiplies rows. Aggregate each child table separately first, then join the aggregates.",
      wrong: { language: "sql", code: `SELECT c.name, count(r.id) AS reviews\nFROM customers c\nJOIN orders o  ON o.customer_id = c.id\nJOIN reviews r ON r.customer_id = c.id\nGROUP BY c.name;` },
      right: { language: "sql", code: `SELECT c.name, coalesce(r.n, 0) AS reviews\nFROM customers c\nLEFT JOIN (SELECT customer_id, count(*) AS n\n           FROM reviews GROUP BY customer_id) r\n  ON r.customer_id = c.id;` },
    },
    {
      title: "Using count(*) after a LEFT JOIN",
      explanation: "`count(*)` counts the NULL-padded row as 1. Count a column from the right table instead: `count(o.id)`.",
    },
    {
      title: "Forgetting the join condition",
      explanation: "`FROM orders, customers WHERE o.status = 'paid'` with no join predicate is a Cartesian product (20 × 12 = 240 rows). Explicit `JOIN … ON` syntax makes a missing condition a syntax error instead of a silent bug.",
    },
  ],

  bestPractices: [
    "Use explicit `JOIN … ON` syntax, never comma joins with conditions in WHERE.",
    "Alias every table and qualify every column in multi-table queries.",
    "Default to LEFT JOIN when the left rows must all appear; put right-table filters in ON.",
    "Use `EXISTS` / `NOT EXISTS` for semi and anti joins instead of joins plus DISTINCT.",
    "Index foreign key columns that you join on (`orders(customer_id)`, `order_items(product_id)`).",
    "Before aggregating, ask how many rows each join produces per left row.",
  ],

  interview: [
    {
      question: "What is the difference between INNER JOIN and LEFT JOIN?",
      answer: "INNER JOIN returns only pairs that satisfy the condition. LEFT JOIN returns every row of the left table at least once; rows without a match get NULLs in the right table's columns. Use LEFT when absence of a match is meaningful (customers without orders).",
      level: "beginner",
    },
    {
      question: "How do you find rows in table A that have no related rows in table B?",
      answer: "An anti join: `SELECT … FROM a WHERE NOT EXISTS (SELECT 1 FROM b WHERE b.a_id = a.id)` or `LEFT JOIN b ON … WHERE b.id IS NULL`. Avoid `NOT IN (SELECT a_id FROM b)` if `a_id` can be NULL, because then NOT IN returns no rows at all.",
      level: "intermediate",
    },
    {
      question: "Explain nested loop, hash and merge joins. When does the planner choose each?",
      answer: "Nested loop iterates the outer input and looks up matches in the inner one; best when the outer side is small and the inner has an index. Hash join builds a hash table on the smaller input and probes it; best for large equi-joins without useful ordering. Merge join walks two inputs sorted on the key; best when both are large and already sorted (e.g. via indexes). The planner picks based on estimated row counts and costs.",
      level: "advanced",
    },
    {
      question: "A report's revenue doubled after someone added a join to reviews. Why?",
      answer: "Fan-out: each order row was repeated once per matching review, so `sum(amount)` counted each order multiple times. Aggregate reviews in a subquery (one row per key) before joining, or join on a one-to-one relationship.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "audio-products",
      title: "Products with their category",
      difficulty: "easy",
      language: "sql",
      prompt: "Return `product` (product name), `category` (category name) and `price` for every product in the **Audio** category, ordered by price descending.",
      requirements: ["Join products to categories", "Filter on the category name, not a hard-coded id", "Columns: product, category, price"],
      starter: `SELECT name AS product, price
FROM products
WHERE category_id = 3;
`,
      hints: [
        "`JOIN categories c ON c.id = p.category_id` links each product to its category.",
        "Filter with `WHERE c.name = 'Audio'` and alias the name columns as `product` and `category`.",
      ],
      tests: [
        {
          description: "returns the four Audio products",
          expected: [
            { product: "Studio Monitor", category: "Audio", price: 499 },
            { product: "Noise-Cancelling Headphones", category: "Audio", price: 349 },
            { product: "Bluetooth Speaker", category: "Audio", price: 89.99 },
            { product: "Retro Radio", category: "Audio", price: 59 },
          ],
        },
        {
          description: "ordered by price descending",
          orderMatters: true,
          expected: [
            { product: "Studio Monitor", category: "Audio", price: 499 },
            { product: "Noise-Cancelling Headphones", category: "Audio", price: 349 },
            { product: "Bluetooth Speaker", category: "Audio", price: 89.99 },
            { product: "Retro Radio", category: "Audio", price: 59 },
          ],
        },
      ],
      solution: `SELECT p.name AS product, c.name AS category, p.price
FROM products p
JOIN categories c ON c.id = p.category_id
WHERE c.name = 'Audio'
ORDER BY p.price DESC;`,
      explanation: "The join attaches the category row to each product; filtering on `c.name` avoids depending on surrogate ids that differ between environments. Both tables have a `name` column, so each must be qualified and aliased.",
    },
    {
      kind: "code",
      id: "customers-without-orders",
      title: "Anti join: customers who never ordered",
      difficulty: "medium",
      language: "sql",
      prompt: "Return the `id` and `name` of every customer who has **no orders at all**, ordered by id.",
      requirements: ["Use an anti join (LEFT JOIN … IS NULL or NOT EXISTS)", "Return columns id and name"],
      starter: `SELECT c.id, c.name
FROM customers c
JOIN orders o ON o.customer_id = c.id
ORDER BY c.id;
`,
      hints: [
        "An INNER JOIN can only return customers who *do* have orders.",
        "LEFT JOIN orders and keep rows where `o.id IS NULL`, or use `WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)`.",
      ],
      tests: [
        { description: "only Kofi Mensah has no orders", expected: [{ id: 11, name: "Kofi Mensah" }] },
        { description: "ordered by id", orderMatters: true, expected: [{ id: 11, name: "Kofi Mensah" }] },
      ],
      solution: `SELECT c.id, c.name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.id IS NULL
ORDER BY c.id;`,
      explanation: "The LEFT JOIN keeps every customer; customers with no orders get a NULL-padded row, and `o.id IS NULL` keeps exactly those. `o.id` is the primary key, so it can only be NULL in padded rows, which makes it the safe column to test.",
    },
    {
      kind: "code",
      id: "employee-manager",
      title: "Self join: who reports to whom",
      difficulty: "medium",
      language: "sql",
      prompt: "Return `employee` and `manager` (the manager's name) for **every** employee, ordered by employee id. The CEO has no manager and must appear with a NULL manager.",
      requirements: ["Join employees to itself with two aliases", "Keep the CEO (use an outer join)", "Columns: employee, manager"],
      starter: `SELECT e.name AS employee, e.manager_id
FROM employees e
ORDER BY e.id;
`,
      hints: [
        "Alias the table twice: `employees e` for the employee and `employees m` for the manager.",
        "`LEFT JOIN employees m ON m.id = e.manager_id` keeps the CEO.",
      ],
      tests: [
        {
          description: "ten employees with their managers",
          orderMatters: true,
          expected: [
            { employee: "Maya Lindqvist", manager: null },
            { employee: "Omar Haddad", manager: "Maya Lindqvist" },
            { employee: "Priya Nair", manager: "Omar Haddad" },
            { employee: "Lucas Weber", manager: "Priya Nair" },
            { employee: "Sofia Alvarez", manager: "Priya Nair" },
            { employee: "Tom Becker", manager: "Priya Nair" },
            { employee: "Grace Liu", manager: "Maya Lindqvist" },
            { employee: "Noah Wilson", manager: "Grace Liu" },
            { employee: "Isla Murphy", manager: "Grace Liu" },
            { employee: "Raj Malhotra", manager: "Maya Lindqvist" },
          ],
        },
        {
          description: "the CEO is included",
          expected: [
            { employee: "Maya Lindqvist", manager: null },
            { employee: "Omar Haddad", manager: "Maya Lindqvist" },
            { employee: "Priya Nair", manager: "Omar Haddad" },
            { employee: "Lucas Weber", manager: "Priya Nair" },
            { employee: "Sofia Alvarez", manager: "Priya Nair" },
            { employee: "Tom Becker", manager: "Priya Nair" },
            { employee: "Grace Liu", manager: "Maya Lindqvist" },
            { employee: "Noah Wilson", manager: "Grace Liu" },
            { employee: "Isla Murphy", manager: "Grace Liu" },
            { employee: "Raj Malhotra", manager: "Maya Lindqvist" },
          ],
        },
      ],
      solution: `SELECT e.name AS employee, m.name AS manager
FROM employees e
LEFT JOIN employees m ON m.id = e.manager_id
ORDER BY e.id;`,
      explanation: "The same table plays two roles. Each employee row is matched with the row whose `id` equals its `manager_id`. An inner join would drop Maya, whose `manager_id` is NULL and therefore matches nothing.",
    },
  ],

  quiz: [
    {
      id: "q-left-count",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "There are 12 customers and 20 orders; every order has a customer and exactly one customer has no orders. How many rows does this return?",
      code: { language: "sql", code: `SELECT c.id, o.id\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id;` },
      options: ["12", "20", "21", "240"],
      answer: 2,
      explanation: "The 20 orders each match one customer (20 rows), plus one NULL-padded row for the customer without orders: 21.",
    },
    {
      id: "q-cross",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "How many rows does `SELECT * FROM categories CROSS JOIN employees` return (6 categories, 10 employees)?",
      options: ["16", "10", "60", "6"],
      answer: 2,
      explanation: "A cross join returns every combination: 6 × 10 = 60.",
    },
    {
      id: "q-where-on",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A developer wants all customers, with their cancelled orders if any. The query returns only 2 customers. What is the fix?",
      code: { language: "sql", code: `SELECT c.name, o.id\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.status = 'cancelled';` },
      options: [
        "Use RIGHT JOIN",
        "Move `o.status = 'cancelled'` into the ON clause",
        "Use count(*)",
        "Add DISTINCT",
      ],
      answer: 1,
      explanation: "The WHERE condition is false/unknown for NULL-padded rows and for other statuses, removing those customers. In ON it only restricts which orders match.",
    },
    {
      id: "q-natural",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "NATURAL JOIN is safe in production because it only joins on primary and foreign keys.",
      answer: false,
      explanation: "NATURAL JOIN joins on every column with the same name in both tables, regardless of keys. Adding a common column like `created_at` silently changes results.",
    },
    {
      id: "q-semi",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which queries return each customer who has at least one order **exactly once**? (Select all that apply)",
      options: [
        "`SELECT c.* FROM customers c JOIN orders o ON o.customer_id = c.id`",
        "`SELECT c.* FROM customers c WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)`",
        "`SELECT c.* FROM customers c WHERE c.id IN (SELECT customer_id FROM orders)`",
        "`SELECT c.* FROM customers c LEFT JOIN orders o ON o.customer_id = c.id`",
      ],
      answers: [1, 2],
      explanation: "EXISTS and IN are semi joins: each customer appears once regardless of how many orders match. The plain join repeats customers per order, and the LEFT JOIN also includes customers without orders.",
    },
  ],

  recap: [
    "INNER keeps matches only; LEFT/RIGHT/FULL add unmatched rows padded with NULLs; CROSS returns all combinations.",
    "Self joins use two aliases of one table, e.g. employees and their managers.",
    "Conditions on the optional side of an outer join belong in ON, not WHERE.",
    "Anti join = NOT EXISTS or LEFT JOIN … IS NULL; semi join = EXISTS or IN.",
    "Joining two one-to-many relationships multiplies rows: aggregate first, then join.",
  ],

  flashcards: [
    { id: "fc-left", kind: "definition", front: "LEFT JOIN", back: "Returns all left rows; right columns are NULL when no row matches the ON condition." },
    { id: "fc-anti", kind: "syntax", front: "Two ways to write an anti join", back: "`WHERE NOT EXISTS (SELECT 1 FROM b WHERE b.a_id = a.id)` or `LEFT JOIN b ON … WHERE b.id IS NULL`." },
    { id: "fc-fanout", kind: "mistake", front: "Why do sums inflate after adding a join?", back: "Fan-out: each row is repeated once per matching child row. Aggregate children before joining." },
    { id: "fc-algos", kind: "interview", front: "Three physical join algorithms", back: "Nested loop (index lookups per outer row), hash join (build + probe hash table), merge join (walk sorted inputs)." },
  ],

  references: [
    { label: "PostgreSQL docs: Joins Between Tables", url: "https://www.postgresql.org/docs/current/tutorial-join.html" },
    { label: "PostgreSQL docs: Table Expressions (joined tables)", url: "https://www.postgresql.org/docs/current/queries-table-expressions.html" },
    { label: "PostgreSQL docs: Planner/Optimizer", url: "https://www.postgresql.org/docs/current/planner-optimizer.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Subqueries                                                        */
/* -------------------------------------------------------------------------- */

const subqueries: Lesson = {
  slug: "subqueries",
  title: "Subqueries: Scalar, IN, EXISTS, Correlated and LATERAL",
  level: "intermediate",
  minutes: 35,
  summary: "Nest queries inside queries: scalar subqueries, IN and EXISTS tests, correlated subqueries, derived tables in FROM and LATERAL for per-row top-N.",
  objectives: [
    "Use scalar subqueries, derived tables and subqueries in WHERE",
    "Choose between IN, EXISTS and joins, and avoid the NOT IN NULL trap",
    "Write correlated subqueries and explain how they are evaluated",
    "Use LATERAL to compute per-row results such as the latest order per customer",
  ],
  keyConcepts: ["Scalar subquery", "Derived table", "IN / NOT IN", "EXISTS / NOT EXISTS", "Correlated subquery", "LATERAL", "ANY / ALL"],

  what: `A **subquery** is a \`SELECT\` nested inside another statement. Where it appears decides what it must return:

- In the select list or a comparison, a **scalar subquery** must return at most one row with one column: \`(SELECT avg(price) FROM products)\`.
- After \`IN\`, \`ANY\` or \`ALL\` it returns a single column of values.
- After \`EXISTS\` it only matters whether it returns any row.
- In \`FROM\` it is a **derived table** that must have an alias and can return any shape.

A **correlated** subquery references columns of the outer query, so conceptually it is evaluated once per outer row. **LATERAL** lets a subquery in \`FROM\` do the same.`,

  why: `Many questions are naturally two-step: "products priced above *the average*", "customers who have *any* delivered order", "each customer's *latest* order". Subqueries express the inner step directly, without temporary tables in application code.

They also give you precise control over semantics: \`EXISTS\` returns each outer row once no matter how many matches exist (avoiding join fan-out), and LATERAL solves "top N per group" elegantly. Knowing their NULL behaviour avoids one of SQL's most famous bugs: \`NOT IN\` with a NULL in the list returning nothing.`,

  how: `PostgreSQL does not execute subqueries literally as written. The planner transforms them:

1. **Uncorrelated scalar subqueries** are evaluated once and the result is reused (an *InitPlan* in EXPLAIN).
2. \`IN (subquery)\` and \`EXISTS (correlated subquery)\` are usually **pulled up** into semi joins; \`NOT EXISTS\` into anti joins. They are then planned like any join (hash, merge or nested loop).
3. Simple derived tables in FROM are **flattened** into the outer query.
4. Correlated subqueries that cannot be pulled up run as a *SubPlan*, re-executed per outer row (with caching of results for repeated parameter values in recent versions).

So prefer the form that states your intent most clearly; the optimizer often produces the same plan for EXISTS, IN and the equivalent join.`,

  subtopics: [
    {
      title: "Scalar subqueries and derived tables",
      body: `A scalar subquery can stand anywhere a single value is allowed. If it returns no rows the value is NULL; if it returns more than one row PostgreSQL raises \`more than one row returned by a subquery used as an expression\`.

A **derived table** is a subquery in FROM. It must have an alias and is useful to aggregate first and join afterwards, or to filter on a computed alias (because the outer query sees the inner query's output columns).`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Price compared with the catalogue average (scalar subquery)
SELECT name, price,
       round(price - (SELECT avg(price) FROM products), 2) AS diff_from_avg
FROM products
ORDER BY diff_from_avg DESC
LIMIT 5;`,
      },
    },
    {
      title: "IN, NOT IN and the NULL trap",
      body: `\`x IN (subquery)\` is true if x equals any returned value. \`x NOT IN (subquery)\` is true only if x differs from *every* value. If the subquery returns a NULL, \`x <> NULL\` is unknown, so NOT IN can never be true and the query returns **zero rows**.

\`employees.manager_id\` contains a NULL (the CEO), so \`WHERE id NOT IN (SELECT manager_id FROM employees)\` returns nothing. \`NOT EXISTS\` does not have this problem because it only checks whether a matching row exists.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Who manages nobody? NOT IN returns 0 rows because of the CEO's NULL manager_id
SELECT name FROM employees
WHERE id NOT IN (SELECT manager_id FROM employees);

-- NOT EXISTS gives the intended answer
SELECT e.name FROM employees e
WHERE NOT EXISTS (SELECT 1 FROM employees r WHERE r.manager_id = e.id)
ORDER BY e.name;`,
      },
    },
    {
      title: "EXISTS and correlated subqueries",
      body: `A **correlated** subquery references the outer row (\`WHERE o.customer_id = c.id\`). Read it as "for this customer, does a matching row exist?". \`EXISTS\` stops at the first match and ignores the select list, so \`SELECT 1\` is conventional.

Correlated subqueries also work in the select list: \`(SELECT count(*) FROM orders o WHERE o.customer_id = c.id)\` computes a per-row value. For many outer rows, a join to a pre-aggregated derived table is often faster, but modern PostgreSQL handles both reasonably for moderate sizes.`,
    },
    {
      title: "ANY and ALL",
      body: `\`x = ANY (subquery)\` is the same as \`IN\`. \`x > ALL (subquery)\` is true if x is greater than every value (and true for an empty set). \`ANY\` also works with arrays, which is how drivers pass lists safely: \`WHERE id = ANY($1::int[])\`.

\`price > ALL (SELECT price FROM products WHERE category_id = 6)\` finds products pricier than every book. Like NOT IN, \`ALL\` becomes unknown if the subquery contains NULL.`,
    },
    {
      title: "LATERAL: a subquery per row",
      body: `A normal derived table cannot reference other tables in the same FROM clause. With \`LATERAL\`, it can, and it is re-evaluated for each row to its left. This is the cleanest way to write **top-N per group**: for each customer, the latest order (\`ORDER BY ordered_at DESC LIMIT 1\`).

Use \`CROSS JOIN LATERAL\` to drop rows where the subquery returns nothing, or \`LEFT JOIN LATERAL … ON true\` to keep them. Set-returning functions in FROM (\`generate_series\`, \`jsonb_array_elements\`) are implicitly lateral.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- The two most expensive items in each order
SELECT o.id AS order_id, top.product_id, top.line_total
FROM orders o
CROSS JOIN LATERAL (
  SELECT oi.product_id, oi.quantity * oi.unit_price AS line_total
  FROM order_items oi
  WHERE oi.order_id = o.id
  ORDER BY line_total DESC
  LIMIT 2
) AS top
WHERE o.id <= 5
ORDER BY o.id, top.line_total DESC;`,
      },
    },
  ],

  syntax: {
    body: "Where subqueries can appear:",
    code: {
      language: "sql",
      code: `SELECT col, (SELECT max(x) FROM t2) AS scalar        -- scalar subquery
FROM (SELECT ... FROM t3) AS derived                    -- derived table (alias required)
CROSS JOIN LATERAL (SELECT ... WHERE t4.id = derived.id LIMIT 1) AS l
WHERE col IN (SELECT y FROM t5)                         -- IN / NOT IN
  AND EXISTS (SELECT 1 FROM t6 WHERE t6.k = derived.k)  -- correlated EXISTS
  AND col > ALL (SELECT z FROM t7);                     -- ANY / ALL`,
    },
  },

  examples: [
    {
      id: "above-average",
      title: "Filter with a scalar subquery",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `SELECT name, price
FROM products
WHERE price > (SELECT avg(price) FROM products)
ORDER BY price DESC;`,
      explanation: "The average price (346.76) is computed once by the uncorrelated subquery. You cannot write `WHERE price > avg(price)` because aggregates are not allowed in WHERE.",
    },
    {
      id: "exists-delivered",
      title: "Semi join with EXISTS",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- Customers with at least one delivered order, each listed once
SELECT c.name, c.country
FROM customers c
WHERE EXISTS (
  SELECT 1 FROM orders o
  WHERE o.customer_id = c.id AND o.status = 'delivered'
)
ORDER BY c.name;`,
      explanation: "George Brown has two delivered orders but appears once. A JOIN would list him twice and need DISTINCT. EXISTS states the intent (\"has any\") and is planned as a semi join.",
    },
    {
      id: "correlated-select",
      title: "Correlated subqueries in the select list",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `SELECT p.name,
       (SELECT count(*) FROM reviews r WHERE r.product_id = p.id)          AS review_count,
       (SELECT round(avg(rating), 2) FROM reviews r WHERE r.product_id = p.id) AS avg_rating
FROM products p
WHERE p.category_id IN (2, 3)
ORDER BY review_count DESC, p.name;`,
      explanation: "Each subquery runs for the current product row. Products without reviews get a count of 0 and an average of NULL (avg of no rows). This avoids the fan-out you would get joining reviews and then other child tables.",
    },
    {
      id: "derived-then-filter",
      title: "Derived table: aggregate, then filter on the alias",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `SELECT customer_id, order_count
FROM (
  SELECT customer_id, count(*) AS order_count
  FROM orders
  GROUP BY customer_id
) AS per_customer
WHERE order_count >= 3
ORDER BY customer_id;`,
      explanation: "The outer query sees `order_count` as an ordinary column, so it can filter on it. (HAVING would also work here; derived tables shine when you need to join the aggregate to other tables.)",
    },
    {
      id: "latest-per-customer",
      title: "Real-world: latest order per customer with LATERAL",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `SELECT c.name, last_order.id AS order_id, last_order.status,
       last_order.ordered_at::text AS ordered_at
FROM customers c
LEFT JOIN LATERAL (
  SELECT o.id, o.status, o.ordered_at
  FROM orders o
  WHERE o.customer_id = c.id
  ORDER BY o.ordered_at DESC
  LIMIT 1
) AS last_order ON true
ORDER BY c.name;`,
      explanation: "For each customer the lateral subquery picks the newest order. `LEFT JOIN LATERAL … ON true` keeps Kofi, who has no orders. With an index on `orders(customer_id, ordered_at DESC)` each lookup reads a single index entry, so this scales to millions of customers. `DISTINCT ON` and window functions are alternative solutions.",
    },
  ],

  internals: `### InitPlan vs SubPlan

\`EXPLAIN\` shows an **InitPlan** for an uncorrelated subquery that runs once before the main plan, and a **SubPlan** for a correlated subquery that re-runs per outer row. A SubPlan over a large outer table without an index is a classic slow query.

### Pull-up and flattening

During planning, \`pull_up_sublinks\` converts \`EXISTS\` and \`IN\` sublinks in WHERE into semi joins, and \`NOT EXISTS\` into anti joins, so they can use hash or merge join algorithms. \`NOT IN\` is *not* converted to an anti join because of its NULL semantics, which is another reason to prefer NOT EXISTS. Simple subqueries in FROM are flattened into the parent query unless they contain LIMIT, aggregates, window functions or volatile functions that prevent it.

### LATERAL

A lateral subquery becomes the inner side of a **Nested Loop** whose parameters come from the outer row. That is efficient when the inner side is an index scan with a small LIMIT, and slow when it must scan a large table each time.`,

  mistakes: [
    {
      title: "NOT IN with a nullable subquery",
      explanation: "If the subquery returns any NULL, NOT IN yields no rows. Use NOT EXISTS, or filter NULLs out of the subquery.",
      wrong: { language: "sql", code: `SELECT name FROM employees\nWHERE id NOT IN (SELECT manager_id FROM employees);  -- 0 rows` },
      right: { language: "sql", code: `SELECT e.name FROM employees e\nWHERE NOT EXISTS (\n  SELECT 1 FROM employees r WHERE r.manager_id = e.id\n);` },
    },
    {
      title: "A scalar subquery that can return several rows",
      explanation: "Using `=` with a subquery that returns more than one row fails at runtime (possibly only once data grows). Use IN, or guarantee uniqueness (unique column, aggregate, LIMIT 1 with ORDER BY).",
      wrong: { language: "sql", code: `SELECT * FROM orders\nWHERE customer_id = (SELECT id FROM customers WHERE country = 'UK');` },
      right: { language: "sql", code: `SELECT * FROM orders\nWHERE customer_id IN (SELECT id FROM customers WHERE country = 'UK');` },
    },
    {
      title: "Forgetting the alias on a derived table",
      explanation: "Before PostgreSQL 16 every subquery in FROM required an alias (`subquery in FROM must have an alias`). It is optional since 16, but always naming it keeps queries portable and readable.",
    },
  ],

  bestPractices: [
    "Prefer `NOT EXISTS` over `NOT IN` for anti joins.",
    "Use `EXISTS` to test for related rows instead of joining and de-duplicating.",
    "Use LATERAL (with a supporting index) for top-N-per-group lookups.",
    "Move complex nested subqueries into named CTEs for readability.",
    "Check EXPLAIN for SubPlans that execute once per row over large tables.",
  ],

  interview: [
    {
      question: "Why can `NOT IN (subquery)` return no rows?",
      answer: "`x NOT IN (a, b, NULL)` means `x <> a AND x <> b AND x <> NULL`. The last comparison is unknown, so the whole condition is never true. If the subquery returns any NULL, no outer row qualifies. NOT EXISTS checks row existence and is unaffected.",
      level: "intermediate",
    },
    {
      question: "What is a correlated subquery and how does PostgreSQL execute it?",
      answer: "A subquery that references columns of the outer query. Logically it runs once per outer row. The planner tries to pull EXISTS/IN forms up into semi/anti joins; otherwise it runs as a SubPlan per row, which is fast only if each execution is cheap (typically an index lookup).",
      level: "intermediate",
    },
    {
      question: "How would you get the three most recent orders for each customer?",
      answer: "Either `CROSS JOIN LATERAL (SELECT … FROM orders WHERE customer_id = c.id ORDER BY ordered_at DESC LIMIT 3)`, ideally with an index on `(customer_id, ordered_at DESC)`, or a window function `row_number() OVER (PARTITION BY customer_id ORDER BY ordered_at DESC)` filtered to `<= 3` in an outer query. LATERAL is faster when there are many orders per customer and a good index; the window approach reads all orders once.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "above-average-price",
      title: "Products above the average price",
      difficulty: "easy",
      language: "sql",
      prompt: "Return `name` and `price` of products whose price is greater than the average price of **all** products, ordered by price descending.",
      requirements: ["Compute the average in a subquery", "Do not hard-code the average"],
      starter: `SELECT name, price
FROM products
WHERE price > avg(price);  -- aggregates are not allowed in WHERE
`,
      hints: ["Wrap the aggregate in its own SELECT: `(SELECT avg(price) FROM products)`.", "Add `ORDER BY price DESC`."],
      tests: [
        {
          description: "five products above the average",
          expected: [
            { name: "Laptop Pro 14", price: 1899 },
            { name: "Laptop Air 13", price: 1199 },
            { name: "Espresso Machine", price: 649 },
            { name: "Studio Monitor", price: 499 },
            { name: "Noise-Cancelling Headphones", price: 349 },
          ],
        },
        {
          description: "ordered by price descending",
          orderMatters: true,
          expected: [
            { name: "Laptop Pro 14", price: 1899 },
            { name: "Laptop Air 13", price: 1199 },
            { name: "Espresso Machine", price: 649 },
            { name: "Studio Monitor", price: 499 },
            { name: "Noise-Cancelling Headphones", price: 349 },
          ],
        },
      ],
      solution: `SELECT name, price
FROM products
WHERE price > (SELECT avg(price) FROM products)
ORDER BY price DESC;`,
      explanation: "WHERE filters individual rows before any aggregation, so it cannot call `avg` directly. The scalar subquery computes the average (346.76) once, and each row's price is compared with it.",
    },
    {
      kind: "code",
      id: "never-ordered",
      title: "Products that were never ordered",
      difficulty: "medium",
      language: "sql",
      prompt: "Using `NOT EXISTS`, return the `id` and `name` of products that do not appear in any order item, ordered by id.",
      requirements: ["Use a correlated NOT EXISTS subquery", "Return id and name"],
      starter: `SELECT p.id, p.name
FROM products p
ORDER BY p.id;
`,
      hints: ["The subquery should look for an order_items row with the same product_id.", "`WHERE NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.product_id = p.id)`"],
      tests: [
        { description: "only Retro Radio was never ordered", expected: [{ id: 15, name: "Retro Radio" }] },
        { description: "ordered by id", orderMatters: true, expected: [{ id: 15, name: "Retro Radio" }] },
      ],
      solution: `SELECT p.id, p.name
FROM products p
WHERE NOT EXISTS (
  SELECT 1
  FROM order_items oi
  WHERE oi.product_id = p.id
)
ORDER BY p.id;`,
      explanation: "For each product, the correlated subquery checks whether any order line references it. NOT EXISTS keeps products with no such line. PostgreSQL plans this as an anti join, and unlike NOT IN it is safe even if a column contained NULLs.",
    },
    {
      kind: "code",
      id: "latest-order-lateral",
      title: "Latest order per customer",
      difficulty: "hard",
      language: "sql",
      prompt: "For every customer **who has at least one order**, return `name`, `order_id` and `ordered_at` (as text) of their most recent order. Order by name. Use `LATERAL`.",
      requirements: ["Use CROSS JOIN LATERAL with ORDER BY … LIMIT 1", "Exclude customers without orders", "Cast the date to text"],
      starter: `SELECT c.name, o.id AS order_id, o.ordered_at::text AS ordered_at
FROM customers c
JOIN orders o ON o.customer_id = c.id
ORDER BY c.name;  -- returns every order, not just the latest
`,
      hints: [
        "The lateral subquery can reference `c.id`: `SELECT id, ordered_at FROM orders o WHERE o.customer_id = c.id`.",
        "Inside it, `ORDER BY ordered_at DESC LIMIT 1`.",
        "CROSS JOIN LATERAL drops customers for whom the subquery returns no row.",
      ],
      tests: [
        {
          description: "eleven customers with their newest order",
          expected: [
            { name: "Ava Patel", order_id: 13, ordered_at: "2024-06-30" },
            { name: "Ben Carter", order_id: 19, ordered_at: "2024-09-10" },
            { name: "Chloe Martin", order_id: 16, ordered_at: "2024-08-01" },
            { name: "Daniel Kim", order_id: 7, ordered_at: "2024-03-15" },
            { name: "Elena Rossi", order_id: 15, ordered_at: "2024-07-19" },
            { name: "Farah Khan", order_id: 11, ordered_at: "2024-05-25" },
            { name: "George Brown", order_id: 18, ordered_at: "2024-09-02" },
            { name: "Hana Suzuki", order_id: 12, ordered_at: "2024-06-09" },
            { name: "Ivan Petrov", order_id: 17, ordered_at: "2024-08-15" },
            { name: "Julia Santos", order_id: 14, ordered_at: "2024-07-04" },
            { name: "Lena Fischer", order_id: 20, ordered_at: "2024-09-28" },
          ],
          orderMatters: true,
        },
        {
          description: "Kofi (no orders) is excluded",
          hidden: true,
          expected: [
            { name: "Ava Patel", order_id: 13, ordered_at: "2024-06-30" },
            { name: "Ben Carter", order_id: 19, ordered_at: "2024-09-10" },
            { name: "Chloe Martin", order_id: 16, ordered_at: "2024-08-01" },
            { name: "Daniel Kim", order_id: 7, ordered_at: "2024-03-15" },
            { name: "Elena Rossi", order_id: 15, ordered_at: "2024-07-19" },
            { name: "Farah Khan", order_id: 11, ordered_at: "2024-05-25" },
            { name: "George Brown", order_id: 18, ordered_at: "2024-09-02" },
            { name: "Hana Suzuki", order_id: 12, ordered_at: "2024-06-09" },
            { name: "Ivan Petrov", order_id: 17, ordered_at: "2024-08-15" },
            { name: "Julia Santos", order_id: 14, ordered_at: "2024-07-04" },
            { name: "Lena Fischer", order_id: 20, ordered_at: "2024-09-28" },
          ],
        },
      ],
      solution: `SELECT c.name, lo.id AS order_id, lo.ordered_at::text AS ordered_at
FROM customers c
CROSS JOIN LATERAL (
  SELECT o.id, o.ordered_at
  FROM orders o
  WHERE o.customer_id = c.id
  ORDER BY o.ordered_at DESC
  LIMIT 1
) AS lo
ORDER BY c.name;`,
      explanation: "LATERAL lets the subquery see the current customer row. For each customer it sorts that customer's orders newest first and keeps one. CROSS JOIN LATERAL removes customers for whom the subquery is empty; LEFT JOIN LATERAL … ON true would keep them with NULLs.",
    },
  ],

  quiz: [
    {
      id: "q-notin",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "`SELECT 1 WHERE 5 NOT IN (1, 2, NULL);` returns:",
      options: ["One row", "No rows", "An error", "NULL"],
      answer: 1,
      explanation: "`5 <> NULL` is unknown, so the AND chain is unknown, and WHERE drops the row.",
    },
    {
      id: "q-scalar-many",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What happens if a scalar subquery used with `=` returns two rows?",
      options: ["The first row is used", "PostgreSQL raises an error", "NULL is used", "Both values are compared"],
      answer: 1,
      explanation: "`more than one row returned by a subquery used as an expression`. Use IN, or ensure the subquery returns at most one row.",
    },
    {
      id: "q-exists-select",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In `EXISTS (SELECT 1 FROM …)`, the value selected (1) affects the result.",
      answer: false,
      explanation: "EXISTS only checks whether at least one row is returned; the select list is ignored.",
    },
    {
      id: "q-lateral",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does LATERAL allow a subquery in FROM to do?",
      options: [
        "Run in parallel",
        "Reference columns of tables listed before it in the same FROM clause",
        "Return more than one column",
        "Modify data",
      ],
      answer: 1,
      explanation: "Without LATERAL, a FROM subquery is independent. With it, the subquery can use columns from preceding FROM items and is evaluated per row.",
    },
  ],

  recap: [
    "Scalar subqueries return one value; more than one row is an error, no rows is NULL.",
    "EXISTS / IN implement semi joins; NOT EXISTS implements anti joins safely.",
    "NOT IN returns nothing if the subquery yields a NULL.",
    "Correlated subqueries reference the outer row; the planner often rewrites them into joins.",
    "LATERAL subqueries run per row and solve top-N-per-group problems.",
  ],

  flashcards: [
    { id: "fc-scalar", kind: "definition", front: "Scalar subquery", back: "A subquery returning at most one row and one column, usable anywhere a value is allowed." },
    { id: "fc-notin", kind: "mistake", front: "Danger of NOT IN (subquery)", back: "If the subquery returns any NULL, NOT IN is never true and returns no rows." },
    { id: "fc-lateral", kind: "syntax", front: "Top 1 per group with LATERAL", back: "`CROSS JOIN LATERAL (SELECT … WHERE child.parent_id = p.id ORDER BY … LIMIT 1) x`" },
    { id: "fc-subplan", kind: "concept", front: "InitPlan vs SubPlan", back: "InitPlan: uncorrelated, runs once. SubPlan: correlated, runs per outer row." },
  ],

  references: [
    { label: "PostgreSQL docs: Subquery Expressions", url: "https://www.postgresql.org/docs/current/functions-subquery.html" },
    { label: "PostgreSQL docs: LATERAL Subqueries", url: "https://www.postgresql.org/docs/current/queries-table-expressions.html#QUERIES-LATERAL" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: CTEs and recursive CTEs                                           */
/* -------------------------------------------------------------------------- */

const ctes: Lesson = {
  slug: "ctes-and-recursive-ctes",
  title: "Common Table Expressions and Recursive Queries",
  level: "intermediate",
  minutes: 40,
  summary: "Name intermediate results with WITH, control CTE materialization, modify data inside CTEs and walk hierarchies and graphs with WITH RECURSIVE.",
  objectives: [
    "Structure complex queries as a pipeline of named CTEs",
    "Explain when PostgreSQL inlines or materializes a CTE",
    "Write recursive CTEs to traverse trees such as org charts and category hierarchies",
    "Track depth and paths and prevent infinite recursion on cyclic data",
  ],
  keyConcepts: ["WITH clause", "CTE inlining", "MATERIALIZED / NOT MATERIALIZED", "Data-modifying CTE", "WITH RECURSIVE", "Anchor and recursive term", "UNION vs UNION ALL", "Cycle detection"],

  what: `A **common table expression (CTE)** is a named subquery defined at the start of a statement with \`WITH name AS (…)\`. Later parts of the statement can reference it like a table. Several CTEs can be chained, each using the ones before it.

A **recursive CTE** (\`WITH RECURSIVE\`) references itself. It consists of an **anchor** query (the starting rows) and a **recursive** query that produces new rows from the rows found in the previous step, joined with \`UNION [ALL]\`. It repeats until no new rows appear. This lets SQL traverse hierarchies (org charts, category trees, threaded comments) and graphs of unknown depth.`,

  why: `Without CTEs, multi-step logic becomes deeply nested subqueries that are read inside-out. CTEs let you write the same logic top-down: "first compute revenue per customer, then the average, then compare". Each step has a name, can be tested on its own, and can be reused within the statement.

Hierarchical data is everywhere: managers and reports, parent categories, folder trees, bill-of-materials, dependency graphs. Without recursion you would either loop in application code (one query per level: the N+1 problem) or hard-code a fixed number of self joins that breaks when the tree gets deeper.`,

  how: `**Non-recursive CTEs.** Since PostgreSQL 12, a CTE that is referenced once, has no side effects and is not recursive is **inlined** into the main query, so the planner optimises across it (for example pushing a filter down into it). A CTE referenced more than once is **materialized**: computed once into a temporary result, then scanned. You can override this with \`AS MATERIALIZED\` or \`AS NOT MATERIALIZED\`. Before version 12, every CTE was materialized, acting as an "optimisation fence".

**Recursive CTEs** are evaluated iteratively:

1. Run the anchor term; put its rows in the result and in a *working table*.
2. Run the recursive term with the CTE name referring to the working table only (the rows found in the previous iteration).
3. Append the new rows to the result; they become the next working table. With \`UNION\` (not ALL), rows already seen are discarded.
4. Stop when an iteration produces no rows.

So recursion is really a loop, breadth-first by level.`,

  subtopics: [
    {
      title: "WITH: naming steps of a query",
      body: `Each CTE is like a local view that exists for one statement. Chain them to build a readable pipeline:

\`\`\`sql
WITH paid_orders AS (…),
     revenue AS (SELECT … FROM paid_orders …),
     ranked  AS (SELECT … FROM revenue …)
SELECT * FROM ranked WHERE …;
\`\`\`

A CTE can be referenced several times in the main query (for example a per-customer total and the average of those totals), which a derived table cannot do without repeating itself.`,
      code: {
        language: "sql",
        runnable: true,
        code: `WITH line_totals AS (
  SELECT order_id, sum(quantity * unit_price) AS total
  FROM order_items
  GROUP BY order_id
)
SELECT o.status,
       count(*)              AS orders,
       round(avg(lt.total), 2) AS avg_order_value
FROM orders o
JOIN line_totals lt ON lt.order_id = o.id
GROUP BY o.status
ORDER BY avg_order_value DESC;`,
      },
    },
    {
      title: "Materialization: MATERIALIZED and NOT MATERIALIZED",
      body: `Inlining usually helps: \`WITH c AS (SELECT * FROM orders) SELECT * FROM c WHERE id = 5\` can use the primary key index because the filter is pushed into the CTE. Forcing \`MATERIALIZED\` is useful when a CTE is expensive and you want it computed exactly once, or when you deliberately want to stop the planner from mixing it into the outer query (for example to evaluate a volatile function once).

CTEs containing data-modifying statements or volatile functions, and recursive CTEs, are always materialized.`,
      code: {
        language: "sql",
        runnable: true,
        code: `EXPLAIN
WITH c AS MATERIALIZED (SELECT * FROM orders)
SELECT * FROM c WHERE id = 5;
-- Compare with NOT MATERIALIZED: the CTE Scan disappears and the filter
-- is applied directly to orders.`,
      },
    },
    {
      title: "Data-modifying CTEs",
      body: `In PostgreSQL, \`INSERT\`, \`UPDATE\` and \`DELETE\` with \`RETURNING\` can appear inside \`WITH\`. The main query can use the returned rows, so you can archive and delete in one atomic statement, or insert a parent and its children together.

All sub-statements run with the **same snapshot**: they cannot see each other's changes to the tables, only the \`RETURNING\` output. Avoid modifying the same row twice in one statement.`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE TABLE cancelled_archive (LIKE orders);

-- Move cancelled orders to the archive in one atomic statement.
-- (Their order_items rows are removed by ON DELETE CASCADE.)
WITH moved AS (
  DELETE FROM orders
  WHERE status = 'cancelled'
  RETURNING *
)
INSERT INTO cancelled_archive
SELECT * FROM moved;

SELECT id, status FROM cancelled_archive ORDER BY id;`,
      },
    },
    {
      title: "WITH RECURSIVE: walking a hierarchy",
      body: `The anchor selects the starting node(s); the recursive term joins the table to the CTE to find the next level. To walk **down** an org chart, join \`employees.manager_id = cte.id\`. To walk **up** (a chain of command), join \`employees.id = cte.manager_id\`.

Add columns that accumulate along the way: a \`depth\` counter (\`cte.depth + 1\`) and a \`path\` (string concatenation or an array: \`cte.path || e.id\`). Ordering by the path produces a natural tree layout.`,
      code: {
        language: "sql",
        runnable: true,
        code: `WITH RECURSIVE org AS (
  SELECT id, name, title, 0 AS depth, ARRAY[id] AS path
  FROM employees
  WHERE manager_id IS NULL                 -- anchor: the CEO
  UNION ALL
  SELECT e.id, e.name, e.title, org.depth + 1, org.path || e.id
  FROM employees e
  JOIN org ON e.manager_id = org.id        -- recursive step: direct reports
)
SELECT repeat('    ', depth) || name AS org_chart, title
FROM org
ORDER BY path;`,
      },
    },
    {
      title: "Cycles, termination and generated series",
      body: `If the data contains a cycle (A manages B, B manages A), \`UNION ALL\` recursion never ends. Protections:

- Keep a path array and stop when the next id is already in it: \`WHERE NOT e.id = ANY(org.path)\`.
- Use the SQL-standard \`CYCLE id SET is_cycle USING path\` clause (PostgreSQL 14+), which does this for you.
- Add a depth limit: \`WHERE org.depth < 20\`.
- \`UNION\` instead of \`UNION ALL\` discards duplicate rows, which stops cycles only if the rows are fully identical (not when they carry a growing depth).

Recursive CTEs can also generate sequences (a calendar of dates), though \`generate_series\` is simpler for that.`,
    },
  ],

  syntax: {
    body: "General forms of CTEs:",
    code: {
      language: "sql",
      code: `WITH a AS [NOT] [MATERIALIZED] (SELECT ...),
     b AS (SELECT ... FROM a)
SELECT ... FROM b;

WITH RECURSIVE r (col1, col2) AS (
  SELECT ...                      -- anchor term (non-recursive)
  UNION [ALL]
  SELECT ... FROM r JOIN t ON ... -- recursive term, references r once
)
[CYCLE id SET is_cycle USING path]  -- optional cycle detection (PG 14+)
SELECT ... FROM r;`,
    },
  },

  examples: [
    {
      id: "cte-pipeline",
      title: "A readable pipeline: customers above average revenue",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `WITH revenue AS (
  SELECT o.customer_id, sum(oi.quantity * oi.unit_price) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
  GROUP BY o.customer_id
)
SELECT c.name, r.revenue
FROM revenue r
JOIN customers c ON c.id = r.customer_id
WHERE r.revenue > (SELECT avg(revenue) FROM revenue)
ORDER BY r.revenue DESC;`,
      explanation: "The `revenue` CTE is referenced twice: once as a table to join and once to compute its own average. Because it is referenced twice, PostgreSQL materializes it once and scans it in both places.",
    },
    {
      id: "chain-of-command",
      title: "Walking up the hierarchy",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `WITH RECURSIVE chain AS (
  SELECT id, name, title, manager_id, 0 AS depth
  FROM employees WHERE name = 'Tom Becker'
  UNION ALL
  SELECT m.id, m.name, m.title, m.manager_id, chain.depth + 1
  FROM employees m
  JOIN chain ON m.id = chain.manager_id
)
SELECT depth, name, title FROM chain ORDER BY depth;`,
      explanation: "The anchor finds Tom. Each iteration finds the manager of the rows from the previous iteration: Priya, then Omar, then Maya. Maya's `manager_id` is NULL, so the next iteration finds nothing and recursion stops.",
    },
    {
      id: "subtree-salary",
      title: "Aggregating over a subtree",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `-- Total salary cost of everyone under each manager (all levels)
WITH RECURSIVE reports AS (
  SELECT id AS manager_id, id AS employee_id FROM employees
  UNION ALL
  SELECT r.manager_id, e.id
  FROM reports r
  JOIN employees e ON e.manager_id = r.employee_id
)
SELECT m.name AS manager,
       count(*) - 1                 AS headcount_below,
       sum(e.salary) - m.salary     AS salary_below
FROM reports r
JOIN employees m ON m.id = r.manager_id
JOIN employees e ON e.id = r.employee_id
GROUP BY m.id, m.name, m.salary
HAVING count(*) > 1
ORDER BY salary_below DESC;`,
      explanation: "The anchor pairs every employee with themselves; the recursive term extends each pair to the next level down. The result is a *closure table* of (ancestor, descendant) pairs, which aggregates naturally. Subtracting the manager's own row gives everything *below* them.",
    },
    {
      id: "cycle-clause",
      title: "Detecting cycles with the CYCLE clause",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE links (src text, dst text);
INSERT INTO links VALUES ('a','b'), ('b','c'), ('c','a'), ('c','d');

WITH RECURSIVE walk AS (
  SELECT src, dst FROM links WHERE src = 'a'
  UNION ALL
  SELECT l.src, l.dst FROM links l JOIN walk w ON l.src = w.dst
) CYCLE dst SET is_cycle USING path
SELECT src, dst, is_cycle, path::text AS path FROM walk;`,
      explanation: "The graph a→b→c→a contains a cycle. Without protection, UNION ALL would loop forever. The CYCLE clause tracks the visited `dst` values in `path` and marks a row `is_cycle = true` instead of recursing again when a node repeats.",
    },
    {
      id: "category-breadcrumbs",
      title: "Real-world: category breadcrumbs",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `WITH RECURSIVE tree AS (
  SELECT id, name, name AS breadcrumb, 1 AS level
  FROM categories WHERE parent_id IS NULL
  UNION ALL
  SELECT c.id, c.name, t.breadcrumb || ' > ' || c.name, t.level + 1
  FROM categories c
  JOIN tree t ON c.parent_id = t.id
)
SELECT p.name AS product, t.breadcrumb
FROM products p
JOIN tree t ON t.id = p.category_id
ORDER BY t.breadcrumb, p.name;`,
      explanation: "E-commerce sites show breadcrumbs such as `Electronics > Audio`. The recursive CTE computes the full path for every category in one query, however deep the tree, and then joins it to products. With an adjacency list (`parent_id`), this is the standard way to read trees.",
    },
  ],

  internals: `### Execution of WITH RECURSIVE

EXPLAIN shows a **Recursive Union** node with two children: the anchor and the recursive term, which contains a **WorkTable Scan** over the rows of the previous iteration. Results are accumulated in a tuplestore; with \`UNION\` a hash table of seen rows is kept to discard duplicates (memory grows with the result).

Restrictions: the recursive term may reference the CTE only once, and may not use aggregates, window functions over the CTE, or \`LIMIT\` in ways that would make iteration ill-defined.

### CTE scans

A materialized CTE becomes a **CTE Scan** node over a tuplestore filled on first read. Inlined CTEs leave no trace in the plan: the planner sees an ordinary subquery. Data-modifying CTEs always run to completion, even if the main query does not read all their rows.

### Alternatives for trees

Recursive CTEs over an adjacency list are flexible but re-walk the tree on every query. For read-heavy, rarely changing trees, consider a materialized path (\`ltree\` extension), nested sets, or a closure table maintained on write.`,

  mistakes: [
    {
      title: "Recursing forever on cyclic data",
      explanation: "With UNION ALL and a cycle in the data, the recursive term always finds new rows. Track the path, use the CYCLE clause, or add a depth limit.",
      wrong: { language: "sql", code: `WITH RECURSIVE w AS (\n  SELECT dst FROM links WHERE src = 'a'\n  UNION ALL\n  SELECT l.dst FROM links l JOIN w ON l.src = w.dst\n)\nSELECT * FROM w;  -- never terminates if a cycle exists` },
      right: { language: "sql", code: `WITH RECURSIVE w AS (\n  SELECT dst, ARRAY[dst] AS path FROM links WHERE src = 'a'\n  UNION ALL\n  SELECT l.dst, w.path || l.dst FROM links l JOIN w ON l.src = w.dst\n  WHERE NOT l.dst = ANY (w.path)\n)\nSELECT * FROM w;` },
    },
    {
      title: "Joining in the wrong direction",
      explanation: "To go down a tree, match children to the current rows (`e.manager_id = cte.id`). Writing `e.id = cte.manager_id` walks up instead, returning ancestors.",
    },
    {
      title: "Assuming a CTE is always an optimisation fence",
      explanation: "Advice from before PostgreSQL 12 says CTEs are always materialized. Since 12, single-reference side-effect-free CTEs are inlined. Use `MATERIALIZED` explicitly when you rely on fence behaviour.",
    },
    {
      title: "Type mismatch between anchor and recursive term",
      explanation: "The column types come from the anchor. `SELECT name AS path` (text) followed by `path || ' > ' || c.name` works, but an anchor of `'root'` (unknown literal) or `1` (integer) combined with a numeric recursive term raises a type error. Cast in the anchor: `'root'::text`.",
    },
  ],

  bestPractices: [
    "Use CTEs to name logical steps; keep each one focused on a single transformation.",
    "Use UNION ALL in recursive CTEs unless you need de-duplication, and guard against cycles explicitly.",
    "Carry depth and path columns for ordering, indentation and cycle detection.",
    "Index the parent/foreign key column used in the recursive join (`employees(manager_id)`).",
    "Use `MATERIALIZED` only deliberately; let PostgreSQL inline CTEs by default.",
  ],

  interview: [
    {
      question: "How does a recursive CTE execute?",
      answer: "The anchor runs once and seeds a working table. The recursive term repeatedly runs against the working table (only the previous iteration's rows), appending its output to the result and making it the new working table, until an iteration returns no rows. It is iterative, breadth-first evaluation, not true recursion.",
      level: "intermediate",
    },
    {
      question: "Are CTEs optimisation fences in PostgreSQL?",
      answer: "They were before PostgreSQL 12: every CTE was materialized, preventing predicate push-down. Since 12, non-recursive, side-effect-free CTEs referenced once are inlined. CTEs referenced multiple times are materialized by default. `AS MATERIALIZED` / `AS NOT MATERIALIZED` override the choice.",
      level: "advanced",
    },
    {
      question: "How would you prevent infinite loops in a recursive query over a graph?",
      answer: "Track visited nodes in an array path and exclude nodes already on the path, or use the SQL-standard `CYCLE` clause (PG 14+), or impose a maximum depth. UNION instead of UNION ALL only helps when repeated rows are completely identical.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cte-revenue-above-avg",
      title: "Customers above average revenue",
      difficulty: "medium",
      language: "sql",
      prompt: "Using a CTE named `revenue` that computes each customer's total revenue (sum of `quantity * unit_price` over their **non-cancelled** orders), return `name` and `revenue` for customers whose revenue is above the average customer revenue. Order by revenue descending.",
      requirements: ["Define a CTE named revenue", "Exclude cancelled orders", "Compare against the average of the CTE's revenue column"],
      starter: `WITH revenue AS (
  -- customer_id, revenue
)
SELECT 1;
`,
      hints: [
        "Inside the CTE: join orders to order_items, filter `status <> 'cancelled'`, group by customer_id.",
        "In the main query, join customers and filter with `r.revenue > (SELECT avg(revenue) FROM revenue)`.",
      ],
      tests: [
        {
          description: "four customers above average",
          expected: [
            { name: "Ivan Petrov", revenue: 2627 },
            { name: "Ava Patel", revenue: 2255.98 },
            { name: "George Brown", revenue: 2126.96 },
            { name: "Elena Rossi", revenue: 1922 },
          ],
        },
        {
          description: "ordered by revenue descending",
          orderMatters: true,
          expected: [
            { name: "Ivan Petrov", revenue: 2627 },
            { name: "Ava Patel", revenue: 2255.98 },
            { name: "George Brown", revenue: 2126.96 },
            { name: "Elena Rossi", revenue: 1922 },
          ],
        },
      ],
      solution: `WITH revenue AS (
  SELECT o.customer_id, sum(oi.quantity * oi.unit_price) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
  GROUP BY o.customer_id
)
SELECT c.name, r.revenue
FROM revenue r
JOIN customers c ON c.id = r.customer_id
WHERE r.revenue > (SELECT avg(revenue) FROM revenue)
ORDER BY r.revenue DESC;`,
      explanation: "The CTE produces one row per customer with orders. Its average is taken over customers (not over order lines), which is the meaningful benchmark. Referencing the CTE twice is exactly what CTEs are good at.",
    },
    {
      kind: "code",
      id: "chain-of-command-ex",
      title: "Chain of command",
      difficulty: "hard",
      language: "sql",
      prompt: "Starting from the employee **Tom Becker**, return his chain of command up to the CEO with columns `name`, `title` and `depth` (Tom is depth 0, his manager 1, …), ordered by depth.",
      requirements: ["Use WITH RECURSIVE", "Anchor on Tom Becker by name", "Walk up via manager_id", "Columns: name, title, depth"],
      starter: `WITH RECURSIVE chain AS (
  SELECT id, name, title, manager_id, 0 AS depth
  FROM employees WHERE name = 'Tom Becker'
  -- UNION ALL ... recursive term
)
SELECT name, title, depth FROM chain ORDER BY depth;
`,
      hints: [
        "The recursive term selects from employees `m` joined to `chain`.",
        "Walking up means `m.id = chain.manager_id`.",
        "Increment depth: `chain.depth + 1`.",
      ],
      tests: [
        {
          description: "four levels from Tom to the CEO",
          orderMatters: true,
          expected: [
            { name: "Tom Becker", title: "Engineer", depth: 0 },
            { name: "Priya Nair", title: "Engineering Manager", depth: 1 },
            { name: "Omar Haddad", title: "CTO", depth: 2 },
            { name: "Maya Lindqvist", title: "CEO", depth: 3 },
          ],
        },
        {
          description: "contains exactly four rows",
          expected: [
            { name: "Tom Becker", title: "Engineer", depth: 0 },
            { name: "Priya Nair", title: "Engineering Manager", depth: 1 },
            { name: "Omar Haddad", title: "CTO", depth: 2 },
            { name: "Maya Lindqvist", title: "CEO", depth: 3 },
          ],
        },
      ],
      solution: `WITH RECURSIVE chain AS (
  SELECT id, name, title, manager_id, 0 AS depth
  FROM employees
  WHERE name = 'Tom Becker'
  UNION ALL
  SELECT m.id, m.name, m.title, m.manager_id, chain.depth + 1
  FROM employees m
  JOIN chain ON m.id = chain.manager_id
)
SELECT name, title, depth
FROM chain
ORDER BY depth;`,
      explanation: "Each iteration finds the manager of the previous level's row. When the CEO is reached, her `manager_id` is NULL, the join matches nothing and recursion ends. The starter only returns the anchor row.",
    },
    {
      kind: "code",
      id: "category-paths",
      title: "Category paths",
      difficulty: "hard",
      language: "sql",
      prompt: "Return every category's `id` and its full `path` from the root, with names separated by `' > '` (e.g. `Electronics > Audio`). Order by path.",
      requirements: ["Anchor on root categories (parent_id IS NULL)", "Append child names in the recursive term", "Columns: id, path"],
      starter: `SELECT id, name AS path
FROM categories
ORDER BY path;
`,
      hints: [
        "Anchor: `SELECT id, name AS path FROM categories WHERE parent_id IS NULL`.",
        "Recursive term: join `categories c ON c.parent_id = tree.id` and build `tree.path || ' > ' || c.name`.",
      ],
      tests: [
        {
          description: "six category paths",
          expected: [
            { id: 6, path: "Books" },
            { id: 1, path: "Electronics" },
            { id: 3, path: "Electronics > Audio" },
            { id: 2, path: "Electronics > Computers" },
            { id: 4, path: "Home" },
            { id: 5, path: "Home > Kitchen" },
          ],
        },
        {
          description: "ordered by path",
          orderMatters: true,
          expected: [
            { id: 6, path: "Books" },
            { id: 1, path: "Electronics" },
            { id: 3, path: "Electronics > Audio" },
            { id: 2, path: "Electronics > Computers" },
            { id: 4, path: "Home" },
            { id: 5, path: "Home > Kitchen" },
          ],
        },
      ],
      solution: `WITH RECURSIVE tree AS (
  SELECT id, name AS path
  FROM categories
  WHERE parent_id IS NULL
  UNION ALL
  SELECT c.id, tree.path || ' > ' || c.name
  FROM categories c
  JOIN tree ON c.parent_id = tree.id
)
SELECT id, path
FROM tree
ORDER BY path;`,
      explanation: "Roots seed the recursion with their own names. Each iteration adds the next level's children, prefixing their name with the parent's path. Because `name` is `text`, the anchor and recursive columns have matching types.",
    },
  ],

  quiz: [
    {
      id: "q-recursive-stop",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "When does a recursive CTE stop iterating?",
      options: ["After 100 iterations", "When the recursive term returns no new rows", "When the anchor returns no rows", "When it reaches a NULL"],
      answer: 1,
      explanation: "Evaluation repeats until the working table is empty. There is no built-in iteration limit, which is why cycles cause infinite loops.",
    },
    {
      id: "q-inline",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In PostgreSQL 17, a CTE referenced exactly once in a SELECT, with no side effects, is inlined into the outer query by default.",
      answer: true,
      explanation: "Since PostgreSQL 12 such CTEs are inlined, so filters can be pushed down. Use AS MATERIALIZED to force the old behaviour.",
    },
    {
      id: "q-direction",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This query should list everyone *below* Omar (id 2) but returns Omar and the CEO. Which join condition fixes the recursive term?",
      code: { language: "sql", code: `WITH RECURSIVE sub AS (\n  SELECT id, manager_id, name FROM employees WHERE id = 2\n  UNION ALL\n  SELECT e.id, e.manager_id, e.name\n  FROM employees e JOIN sub ON e.id = sub.manager_id\n)\nSELECT name FROM sub;` },
      options: ["`e.manager_id = sub.id`", "`e.id = sub.id`", "`e.manager_id = sub.manager_id`", "Use UNION instead of UNION ALL"],
      answer: 0,
      explanation: "To go down, find employees whose manager is a row already found: `e.manager_id = sub.id`. The original walks up the hierarchy.",
    },
    {
      id: "q-cycle-kw",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which clause, added after a recursive CTE definition since PostgreSQL 14, marks and stops cycles automatically? (one word)",
      accepted: ["CYCLE"],
      explanation: "`CYCLE col SET is_cycle USING path` tracks visited values and stops recursing when one repeats.",
    },
  ],

  recap: [
    "CTEs name intermediate results; chain them to read complex logic top-down.",
    "Since PG 12, single-use side-effect-free CTEs are inlined; multi-use ones are materialized.",
    "Data-modifying CTEs with RETURNING let one statement move or create related rows atomically.",
    "Recursive CTEs = anchor + recursive term, iterated until no new rows.",
    "Carry depth and path columns; guard against cycles with path checks, CYCLE or depth limits.",
  ],

  flashcards: [
    { id: "fc-cte", kind: "definition", front: "Common table expression", back: "A named subquery in a WITH clause, usable like a table within one statement." },
    { id: "fc-rec-parts", kind: "concept", front: "Parts of a recursive CTE", back: "Anchor term (seed rows) UNION [ALL] recursive term (references the CTE, reads the previous iteration)." },
    { id: "fc-down", kind: "syntax", front: "Recursive join to walk DOWN a tree", back: "`JOIN cte ON child.parent_id = cte.id`" },
    { id: "fc-fence", kind: "interview", front: "Force a CTE to be computed once", back: "`WITH x AS MATERIALIZED (…)`" },
  ],

  references: [
    { label: "PostgreSQL docs: WITH Queries (CTEs)", url: "https://www.postgresql.org/docs/current/queries-with.html" },
    { label: "PostgreSQL docs: SELECT – WITH clause", url: "https://www.postgresql.org/docs/current/sql-select.html#SQL-WITH" },
  ],
};

const joinsSubqueriesCtes: Module = {
  slug: "joins-subqueries-ctes",
  title: "Joins, Subqueries and CTEs",
  level: "intermediate",
  introduction: `Real questions need data from several tables and several steps. This module covers every join type and the bugs they cause (lost rows, fan-out), subqueries in all their forms including correlated subqueries and LATERAL, and common table expressions, including recursive CTEs for walking the employee hierarchy and the category tree of the shop dataset.`,
  objectives: [
    "Combine tables with the right join type and predict row counts",
    "Use subqueries, EXISTS and LATERAL to express multi-step questions",
    "Structure complex queries with CTEs and understand their materialization",
    "Traverse hierarchies safely with recursive CTEs",
  ],
  lessons: [joins, subqueries, ctes],
  quiz: [
    {
      id: "m6-join-type",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A report must list every product with its total units sold, showing 0 for products never sold. Which join from products to order_items is needed?",
      options: ["INNER JOIN", "LEFT JOIN", "CROSS JOIN", "Self join"],
      answer: 1,
      explanation: "LEFT JOIN keeps unsold products; `coalesce(sum(oi.quantity), 0)` turns their NULL sum into 0.",
    },
    {
      id: "m6-notexists",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why is `NOT EXISTS` generally preferred over `NOT IN (subquery)`?",
      options: [
        "NOT EXISTS is always faster",
        "NOT IN returns no rows if the subquery yields a NULL, and cannot be planned as an anti join",
        "NOT IN is not standard SQL",
        "NOT EXISTS can return duplicates",
      ],
      answer: 1,
      explanation: "NOT IN's NULL semantics make it both surprising and harder to optimise. NOT EXISTS is NULL-safe and becomes an anti join.",
    },
    {
      id: "m6-recursive",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need all subcategories at any depth below 'Electronics'. What is the best tool?",
      options: ["Three self joins", "A recursive CTE", "A window function", "GROUP BY parent_id"],
      answer: 1,
      explanation: "A recursive CTE handles any depth; fixed self joins break when the tree grows deeper.",
    },
    {
      id: "m6-fanout",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Adding `count(DISTINCT …)` fixes inflated SUMs caused by joining two one-to-many tables.",
      answer: false,
      explanation: "DISTINCT helps counts of identifiers, but sums of amounts still include repeated rows (and DISTINCT on amounts would wrongly merge equal values). Aggregate each child table before joining.",
    },
    {
      id: "m6-lateral",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Which construct most directly expresses \"for each customer, their 3 most expensive order lines\"?",
      options: ["A scalar subquery", "CROSS JOIN LATERAL with ORDER BY … LIMIT 3", "A FULL OUTER JOIN", "A non-recursive CTE"],
      answer: 1,
      explanation: "LATERAL lets a FROM-clause subquery reference the current customer and apply LIMIT per customer.",
    },
  ],
  assignment: {
    title: "Customer 360 report",
    brief: "Build a single SQL statement (using CTEs) that produces one row per customer summarising their relationship with the shop, correct in the presence of multiple orders and reviews.",
    requirements: [
      "One row per customer, including customers with no orders",
      "Columns: name, order_count, non-cancelled revenue, review_count, average rating, latest order date (as text)",
      "Aggregate orders/order_items and reviews in separate CTEs, then LEFT JOIN them to customers",
      "Include each customer's top-level favourite category (by revenue) using a LATERAL subquery or a recursive category CTE",
    ],
    acceptanceCriteria: [
      "Kofi Mensah appears with 0 orders and NULL/0 values",
      "Ava Patel shows 3 orders and 2 reviews (no fan-out inflation)",
      "Revenue totals match a separate query summing order_items for non-cancelled orders",
    ],
    stretchGoals: ["Add each customer's manager-style 'account owner' by mapping countries to sales employees and walking up the hierarchy to the VP"],
  },
  summary: [
    "Choose join types deliberately: INNER drops unmatched rows, outer joins keep them with NULLs.",
    "Semi and anti joins (EXISTS / NOT EXISTS) avoid duplicates and the NOT IN NULL trap.",
    "LATERAL subqueries compute per-row results such as latest-N-per-group.",
    "CTEs organise multi-step logic; recursive CTEs traverse trees and graphs of any depth.",
  ],
};

export default joinsSubqueriesCtes;
