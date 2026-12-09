import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Normalization and denormalization                                 */
/* -------------------------------------------------------------------------- */

const normalization: Lesson = {
  slug: "normalization-and-denormalization",
  title: "Normalization and Denormalization",
  level: "advanced",
  minutes: 45,
  summary: "Use functional dependencies and the normal forms (1NF to BCNF) to remove update, insert and delete anomalies, then denormalize deliberately when reads need it.",
  objectives: [
    "Recognise insert, update and delete anomalies in a flat table",
    "Identify functional dependencies and use them to reach 3NF/BCNF",
    "Decompose a denormalized table into normalized tables without losing data",
    "Choose a safe denormalization technique and keep it consistent",
  ],
  keyConcepts: ["Update / insert / delete anomaly", "Functional dependency", "Candidate key", "1NF", "2NF", "3NF", "BCNF", "Denormalization", "Derived data", "Historical snapshot"],

  what: `**Normalization** is the process of organising columns into tables so that **each fact is stored exactly once**. It is guided by *functional dependencies*: if knowing \`email\` determines \`city\`, then \`email → city\`, and that fact belongs in a table keyed by email, not repeated on every order line.

The **normal forms** are increasingly strict rules:

- **1NF:** every column holds a single atomic value; no repeating groups (\`product1\`, \`product2\`, …).
- **2NF:** 1NF, and no non-key column depends on only *part* of a composite key.
- **3NF:** 2NF, and no non-key column depends on another non-key column (no transitive dependencies).
- **BCNF:** every determinant is a candidate key.

**Denormalization** is the deliberate reintroduction of redundancy (copies, cached totals, pre-joined tables) to make specific reads faster or to preserve history, accepting the cost of keeping copies consistent.`,

  why: `A flat "everything in one table" design looks simple until it is changed:

- **Update anomaly:** a customer's city is stored on every order line. Changing it in one row but not the others leaves the database saying two contradictory things.
- **Insert anomaly:** you cannot record a new product until someone orders it, because product data only exists on order lines.
- **Delete anomaly:** deleting the only order for a product also deletes everything you knew about that product.

Normalized schemas make these bugs impossible by construction, keep writes small and keep constraints simple. But normalization costs joins at read time; at scale, some read paths (dashboards, feeds, counters) justify controlled denormalization. Knowing both lets you choose deliberately instead of by accident.`,

  how: `The practical procedure:

1. **List the attributes** and the real-world rules ("an email belongs to one customer", "a product has one current price").
2. **Write the functional dependencies** X → Y: the value of X determines Y. For a flat order report: \`order_id → customer_email\`, \`customer_email → customer_city\`, \`(order_id, product) → quantity\`.
3. **Find candidate keys**: minimal column sets that determine all other columns. Here \`(order_id, product)\`.
4. **Decompose** so that every dependency's left side is a key of its table: \`customers(email → city)\`, \`orders(order_id → email)\`, \`order_lines((order_id, product) → quantity)\`.
5. **Check the decomposition is lossless**: joining the new tables on their keys reproduces the original rows exactly; foreign keys enforce that it stays so.

Denormalize *after* normalizing, for measured reasons, and always with an owner for consistency: a trigger, a transaction in application code, a materialized view refresh, or the explicit decision that the copy is a historical snapshot that must *not* change.`,

  subtopics: [
    {
      title: "Anomalies in a flat table",
      body: `Build a flat report that repeats customer data on every order line, then update the city on one line only. The same email now has two cities: the table contradicts itself, and no constraint could stop it because the dependency \`email → city\` is not expressed as a key anywhere.`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE TABLE order_report AS
SELECT o.id AS order_id, c.email AS customer_email, c.city AS customer_city,
       p.name AS product_name, oi.quantity
FROM orders o
JOIN customers   c  ON c.id = o.customer_id
JOIN order_items oi ON oi.order_id = o.id
JOIN products    p  ON p.id = oi.product_id;

-- Ava moves, but only one of her five lines is updated
UPDATE order_report SET customer_city = 'Bristol' WHERE order_id = 1;

SELECT customer_email, string_agg(DISTINCT customer_city, ', ') AS cities
FROM order_report
GROUP BY customer_email
HAVING count(DISTINCT customer_city) > 1;`,
      },
    },
    {
      title: "Functional dependencies and keys",
      body: `A **functional dependency** X → Y holds when any two rows that agree on X must agree on Y. Dependencies come from business rules, not from the data you happen to have: the current rows might *suggest* that \`city → country\`, but two cities named "Paris" (France and Texas) break it.

A **candidate key** is a minimal set of columns that determines every other column. A table is in **BCNF** when the left side of every non-trivial dependency is a (super)key. In practice, aim for **3NF/BCNF** for transactional tables: every non-key column describes "the key, the whole key and nothing but the key".`,
    },
    {
      title: "1NF, 2NF and 3NF with the shop schema",
      body: `- **1NF violation:** \`orders(id, products text)\` storing \`'Laptop, Mouse'\`. You cannot index, join or constrain the individual products. Fix: one row per product in \`order_items\`. (PostgreSQL arrays and JSONB are allowed, but use them for values you treat as a unit, not for relationships you join on.)
- **2NF violation:** \`order_items(order_id, product_id, quantity, product_name)\`: \`product_name\` depends only on \`product_id\`, part of the key. Fix: keep the name in \`products\`.
- **3NF violation:** \`customers(id, city, country, country_currency)\`: \`country_currency\` depends on \`country\`, not on the customer. Fix: a \`countries\` table.

The seed schema is in 3NF, with one deliberate exception discussed below: \`order_items.unit_price\`.`,
    },
    {
      title: "Denormalization techniques",
      body: `| Technique | Example | Kept consistent by |
|---|---|---|
| Cached counter / total | \`products.review_count\` | Trigger or same transaction as the write |
| Summary table | \`daily_revenue(day, revenue)\` | Scheduled job or incremental upsert |
| Materialized view | \`MATERIALIZED VIEW category_sales\` | \`REFRESH MATERIALIZED VIEW [CONCURRENTLY]\` (see Database Objects module) |
| Copied attribute | \`orders.customer_country\` for partitioning/reporting | Trigger, or immutability |
| JSONB document | \`orders.shipping_address jsonb\` | Written once at checkout |

Each copy needs a single owner and a reconciliation query that can detect drift (\`SELECT … WHERE cached <> recomputed\`).`,
    },
    {
      title: "Historical snapshots are not redundancy",
      body: `\`order_items.unit_price\` duplicates \`products.price\`, but it records a *different fact*: the price **at the time of purchase**. Order 9 bought the Laptop Pro 14 for 1849.00 while the catalogue now says 1899.00. Updating the catalogue must not rewrite past invoices.

The same reasoning applies to shipping addresses on orders, tax rates on invoices and exchange rates on payments. When a value must be frozen at a point in time, copying it is the correct normalized design, because the dependency is \`(order, product) → price paid\`, not \`product → price\`.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT oi.order_id, p.name, oi.unit_price AS price_paid, p.price AS current_price
FROM order_items oi
JOIN products p ON p.id = oi.product_id
WHERE oi.unit_price <> p.price
ORDER BY oi.order_id;`,
      },
    },
  ],

  syntax: {
    body: "Normalization is expressed with ordinary DDL: one table per entity, keys for each functional dependency, and foreign keys tying them together.",
    code: {
      language: "sql",
      code: `-- Flat (unnormalized)
-- order_report(order_id, customer_email, customer_city, product_name, quantity)

-- Normalized (3NF): each dependency's determinant is a key
CREATE TABLE report_customers (email text PRIMARY KEY, city text NOT NULL);
CREATE TABLE report_orders (
  order_id       integer PRIMARY KEY,
  customer_email text NOT NULL REFERENCES report_customers(email)
);
CREATE TABLE report_lines (
  order_id     integer NOT NULL REFERENCES report_orders(order_id),
  product_name text    NOT NULL,
  quantity     integer NOT NULL,
  PRIMARY KEY (order_id, product_name)
);`,
    },
  },

  examples: [
    {
      id: "insert-anomaly",
      title: "Insert and delete anomalies",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE order_report AS
SELECT o.id AS order_id, c.email AS customer_email, p.name AS product_name, oi.quantity
FROM orders o
JOIN customers c ON c.id = o.customer_id
JOIN order_items oi ON oi.order_id = o.id
JOIN products p ON p.id = oi.product_id;

-- Delete anomaly: removing order 7 (the only order of the Studio Monitor)
DELETE FROM order_report WHERE order_id = 7;

-- The product has vanished from the report entirely;
-- in the normalized schema it still exists in products.
SELECT (SELECT count(*) FROM order_report WHERE product_name = 'Studio Monitor') AS in_report,
       (SELECT count(*) FROM products     WHERE name = 'Studio Monitor')         AS in_products;`,
      explanation: "In the flat table, product facts only exist as part of order lines, so deleting the line deletes the product knowledge (delete anomaly), and a new product cannot be recorded until it is ordered (insert anomaly). The normalized `products` table keeps the product regardless of orders.",
    },
    {
      id: "decompose",
      title: "Lossless decomposition",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE order_report AS
SELECT o.id AS order_id, c.email AS customer_email, c.city AS customer_city,
       p.name AS product_name, oi.quantity
FROM orders o
JOIN customers c ON c.id = o.customer_id
JOIN order_items oi ON oi.order_id = o.id
JOIN products p ON p.id = oi.product_id;

CREATE TABLE report_customers AS SELECT DISTINCT customer_email AS email, customer_city AS city FROM order_report;
CREATE TABLE report_orders    AS SELECT DISTINCT order_id, customer_email FROM order_report;
CREATE TABLE report_lines     AS SELECT order_id, product_name, quantity FROM order_report;

-- Re-joining reproduces the original rows exactly: 0 differences
SELECT count(*) AS differences FROM (
  (SELECT * FROM order_report
   EXCEPT
   SELECT l.order_id, o.customer_email, c.city, l.product_name, l.quantity
   FROM report_lines l
   JOIN report_orders o    ON o.order_id = l.order_id
   JOIN report_customers c ON c.email = o.customer_email)
) d;`,
      explanation: "Splitting along functional dependencies is *lossless*: joining the pieces back on their keys gives exactly the original rows. `EXCEPT` returns rows present in the original but missing from the rejoined result: none. A bad split (e.g. lines without order_id) would lose the association and produce differences.",
    },
    {
      id: "trigger-counter",
      title: "Denormalized counter maintained by a trigger",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `ALTER TABLE products ADD COLUMN review_count integer NOT NULL DEFAULT 0;
UPDATE products p
SET review_count = (SELECT count(*) FROM reviews r WHERE r.product_id = p.id);

CREATE FUNCTION bump_review_count() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE products SET review_count = review_count + 1 WHERE id = NEW.product_id;
    RETURN NEW;
  ELSE
    UPDATE products SET review_count = review_count - 1 WHERE id = OLD.product_id;
    RETURN OLD;
  END IF;
END $$;

CREATE TRIGGER reviews_count
AFTER INSERT OR DELETE ON reviews
FOR EACH ROW EXECUTE FUNCTION bump_review_count();

INSERT INTO reviews (id, product_id, customer_id, rating, created_at)
VALUES (13, 13, 9, 5, '2024-09-01');

-- Reconciliation query: cached vs recomputed (expect no rows)
SELECT p.id, p.review_count, count(r.id) AS actual
FROM products p LEFT JOIN reviews r ON r.product_id = p.id
GROUP BY p.id, p.review_count
HAVING p.review_count <> count(r.id);`,
      explanation: "Product listing pages show review counts for many products; counting reviews on every page view is wasteful. The cached column is backfilled once and then maintained in the same transaction as each review insert/delete, so it cannot drift. The final query is the reconciliation check you would run periodically; it returns nothing. Note the cost: every review insert now also updates (and row-locks) the product row, which can become a hot spot.",
    },
    {
      id: "summary-table",
      title: "Summary table with incremental upsert",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE daily_revenue (
  day     date PRIMARY KEY,
  revenue numeric(12,2) NOT NULL
);

-- Initial build
INSERT INTO daily_revenue
SELECT o.ordered_at, sum(oi.quantity * oi.unit_price)
FROM orders o JOIN order_items oi ON oi.order_id = o.id
WHERE o.status <> 'cancelled'
GROUP BY o.ordered_at;

-- Incremental update when a new order line arrives for an existing day
INSERT INTO daily_revenue (day, revenue) VALUES ('2024-09-28', 34.99)
ON CONFLICT (day) DO UPDATE SET revenue = daily_revenue.revenue + EXCLUDED.revenue;

SELECT day::text AS day, revenue FROM daily_revenue ORDER BY day DESC LIMIT 3;`,
      explanation: "Dashboards read one small row per day instead of aggregating every order line. The upsert keeps it incrementally up to date. Unlike a materialized view, it never needs a full refresh, but every writer must remember to update it, so in practice this logic lives in one function, trigger or job.",
    },
    {
      id: "jsonb-snapshot",
      title: "Real-world: freezing an order as a document",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `ALTER TABLE orders ADD COLUMN receipt jsonb;

UPDATE orders o
SET receipt = jsonb_build_object(
  'customer', (SELECT jsonb_build_object('name', c.name, 'email', c.email, 'city', c.city)
               FROM customers c WHERE c.id = o.customer_id),
  'lines', (SELECT jsonb_agg(jsonb_build_object('product', p.name, 'qty', oi.quantity,
                                                'unit_price', oi.unit_price) ORDER BY p.name)
            FROM order_items oi JOIN products p ON p.id = oi.product_id
            WHERE oi.order_id = o.id)
)
WHERE o.id = 5;

-- The receipt stays correct even if the customer later moves or products are renamed
UPDATE customers SET city = 'Rome' WHERE id = 5;
SELECT receipt->'customer'->>'city' AS city_on_receipt,
       jsonb_array_length(receipt->'lines') AS line_count
FROM orders WHERE id = 5;`,
      explanation: "Invoices and receipts are legal documents: they must show what was true at purchase time. Storing a JSONB snapshot at checkout is a deliberate, *immutable* denormalization. The live tables stay normalized for operations; the snapshot is never updated, so there is nothing to keep consistent.",
    },
  ],

  internals: `### Why redundancy causes anomalies

Constraints in PostgreSQL (PRIMARY KEY, UNIQUE, FOREIGN KEY) enforce dependencies only when the determinant is a key of the table. In a flat table, \`email → city\` is not a key, so nothing prevents two rows with the same email and different cities. Normalization turns every business dependency into a key constraint the database checks on each write, using a unique B-tree index.

### The cost side

Normalized reads need joins. PostgreSQL's hash and nested-loop joins on indexed keys are cheap for OLTP lookups, so 3NF schemas rarely hurt transactional workloads. The cost appears in wide analytical queries joining many large tables, and in counts/aggregates recomputed on every request.

### Keeping denormalized data correct

- **Triggers** run inside the writing transaction, so cached values commit or roll back atomically with the change. They add write latency and can create lock hot spots (many reviews updating the same product row).
- **Materialized views** are rebuilt in bulk; \`REFRESH … CONCURRENTLY\` needs a unique index and computes a diff.
- **Application-maintained copies** are only safe when the write and the copy update happen in the same transaction; dual writes across services need an outbox or change-data-capture pipeline (logical replication, covered in the Operations module).`,

  mistakes: [
    {
      title: "Storing lists in a delimited string",
      explanation: "A comma-separated column violates 1NF: you cannot index, join, constrain or count the items reliably. Use a child table (or a junction table for many-to-many).",
      wrong: { language: "sql", code: `CREATE TABLE orders (id int PRIMARY KEY, product_ids text); -- '1,4,12'` },
      right: { language: "sql", code: `CREATE TABLE order_items (\n  order_id   int REFERENCES orders(id),\n  product_id int REFERENCES products(id),\n  quantity   int NOT NULL,\n  PRIMARY KEY (order_id, product_id)\n);` },
    },
    {
      title: "Denormalizing without an owner",
      explanation: "A cached column updated \"by the API\" drifts the first time a script, admin tool or second service writes without updating it. Maintain it in a trigger or a single transactional code path, and run a reconciliation query.",
    },
    {
      title: "Normalizing away historical facts",
      explanation: "Replacing `order_items.unit_price` with a join to `products.price` makes old invoices change when the catalogue changes. Values that must be frozen in time are separate facts, not redundancy.",
      wrong: { language: "sql", code: `SELECT oi.quantity * p.price AS line_total   -- today's price!\nFROM order_items oi JOIN products p ON p.id = oi.product_id;` },
      right: { language: "sql", code: `SELECT oi.quantity * oi.unit_price AS line_total -- price paid\nFROM order_items oi;` },
    },
    {
      title: "Over-normalizing stable values",
      explanation: "Splitting every attribute into its own lookup table (a `first_names` table, a `booleans` table) adds joins without removing any anomaly. Normalize to remove real dependencies, not on principle.",
    },
  ],

  bestPractices: [
    "Design transactional tables to 3NF/BCNF first; denormalize only for a measured read problem.",
    "Write down the functional dependencies (business rules) and make each determinant a key.",
    "Copy values that must be frozen in time (prices paid, addresses shipped to) and never update the copies.",
    "Give every denormalized value a single owner (trigger, job, matview refresh) and a reconciliation query.",
    "Prefer materialized views or summary tables for analytics over adding redundant columns to OLTP tables.",
  ],

  interview: [
    {
      question: "Explain 1NF, 2NF and 3NF briefly.",
      answer: "1NF: atomic values, no repeating groups. 2NF: no non-key attribute depends on part of a composite key. 3NF: no non-key attribute depends on another non-key attribute (no transitive dependencies). Informally: every non-key column depends on the key, the whole key and nothing but the key.",
      level: "intermediate",
    },
    {
      question: "What is the difference between 3NF and BCNF?",
      answer: "BCNF requires the left side of every non-trivial functional dependency to be a superkey. 3NF relaxes this when the dependent attribute is part of some candidate key (a prime attribute). Violations of BCNF that are still 3NF arise with overlapping composite candidate keys and are rare in practice.",
      level: "advanced",
    },
    {
      question: "When would you denormalize, and how do you keep the data correct?",
      answer: "When a specific, measured read path is too expensive normalized: counters shown on every page, dashboard aggregates, search documents. Keep copies correct with a single owner: a trigger in the same transaction, a refreshable materialized view, or an idempotent job, plus a reconciliation query. Also denormalize deliberately for historical snapshots that must not change.",
      level: "advanced",
    },
    {
      question: "Is storing the unit price on order lines a normalization violation?",
      answer: "No. It records the price paid at purchase time, which depends on (order, product), not on the product alone. The catalogue price is a different, changeable fact. Removing it would rewrite history whenever prices change.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "detect-update-anomaly",
      title: "Detect an update anomaly",
      difficulty: "easy",
      language: "sql",
      prompt: "The starter builds a flat `order_report` and then updates a customer's city on **one** row only. Write a query that finds every `customer_email` that now has more than one city, returning `customer_email` and `cities` (the number of distinct cities).",
      requirements: ["Keep the provided setup statements", "Group by customer_email", "Return emails with more than one distinct city"],
      starter: `CREATE TABLE order_report AS
SELECT o.id AS order_id, c.email AS customer_email, c.city AS customer_city,
       p.name AS product_name, oi.quantity
FROM orders o
JOIN customers c ON c.id = o.customer_id
JOIN order_items oi ON oi.order_id = o.id
JOIN products p ON p.id = oi.product_id;

UPDATE order_report SET customer_city = 'Bristol' WHERE order_id = 1;

-- Your query: emails with more than one city
`,
      hints: ["`count(DISTINCT customer_city)` per email.", "Filter groups with `HAVING count(DISTINCT customer_city) > 1`."],
      tests: [
        { description: "Ava's email now has two cities", expected: [{ customer_email: "ava@example.com", cities: 2 }] },
        { description: "no other email is affected", hidden: true, expected: [{ customer_email: "ava@example.com", cities: 2 }] },
      ],
      solution: `CREATE TABLE order_report AS
SELECT o.id AS order_id, c.email AS customer_email, c.city AS customer_city,
       p.name AS product_name, oi.quantity
FROM orders o
JOIN customers c ON c.id = o.customer_id
JOIN order_items oi ON oi.order_id = o.id
JOIN products p ON p.id = oi.product_id;

UPDATE order_report SET customer_city = 'Bristol' WHERE order_id = 1;

SELECT customer_email, count(DISTINCT customer_city) AS cities
FROM order_report
GROUP BY customer_email
HAVING count(DISTINCT customer_city) > 1;`,
      explanation: "The dependency `customer_email → customer_city` should hold, but the flat table cannot enforce it. Updating only order 1's two lines leaves Ava's other three lines with London. This query is exactly the kind of data-quality check that a normalized design makes unnecessary.",
    },
    {
      kind: "code",
      id: "decompose-report",
      title: "Decompose into 3NF",
      difficulty: "medium",
      language: "sql",
      prompt: `The starter creates the flat \`order_report(order_id, customer_email, customer_city, product_name, quantity)\`. Decompose it into three tables filled from the report:

- \`report_customers(email PRIMARY KEY, city)\`
- \`report_orders(order_id PRIMARY KEY, customer_email REFERENCES report_customers)\`
- \`report_lines(order_id REFERENCES report_orders, product_name, quantity, PRIMARY KEY (order_id, product_name))\`

Finish with: \`SELECT (SELECT count(*) FROM report_customers) AS customers, (SELECT count(*) FROM report_orders) AS orders, (SELECT count(*) FROM report_lines) AS lines;\``,
      requirements: ["Create the three tables with the keys shown", "Fill them with INSERT … SELECT [DISTINCT] from order_report", "End with the provided count query"],
      starter: `CREATE TABLE order_report AS
SELECT o.id AS order_id, c.email AS customer_email, c.city AS customer_city,
       p.name AS product_name, oi.quantity
FROM orders o
JOIN customers c ON c.id = o.customer_id
JOIN order_items oi ON oi.order_id = o.id
JOIN products p ON p.id = oi.product_id;

-- Create and fill report_customers, report_orders, report_lines here

SELECT count(*) AS customers, 0 AS orders, 0 AS lines FROM order_report;
`,
      hints: [
        "Create the parent tables first so the foreign keys can be declared.",
        "`INSERT INTO report_customers SELECT DISTINCT customer_email, customer_city FROM order_report;` (one city per email in the untouched report).",
        "Orders need DISTINCT too (an order has several lines); lines need no DISTINCT.",
      ],
      tests: [
        { description: "11 customers, 20 orders, 34 lines", expected: [{ customers: 11, orders: 20, lines: 34 }] },
        { description: "no rows lost or duplicated", hidden: true, expected: [{ customers: 11, orders: 20, lines: 34 }] },
      ],
      solution: `CREATE TABLE order_report AS
SELECT o.id AS order_id, c.email AS customer_email, c.city AS customer_city,
       p.name AS product_name, oi.quantity
FROM orders o
JOIN customers c ON c.id = o.customer_id
JOIN order_items oi ON oi.order_id = o.id
JOIN products p ON p.id = oi.product_id;

CREATE TABLE report_customers (
  email text PRIMARY KEY,
  city  text NOT NULL
);
CREATE TABLE report_orders (
  order_id       integer PRIMARY KEY,
  customer_email text NOT NULL REFERENCES report_customers(email)
);
CREATE TABLE report_lines (
  order_id     integer NOT NULL REFERENCES report_orders(order_id),
  product_name text    NOT NULL,
  quantity     integer NOT NULL,
  PRIMARY KEY (order_id, product_name)
);

INSERT INTO report_customers SELECT DISTINCT customer_email, customer_city FROM order_report;
INSERT INTO report_orders    SELECT DISTINCT order_id, customer_email FROM order_report;
INSERT INTO report_lines     SELECT order_id, product_name, quantity FROM order_report;

SELECT (SELECT count(*) FROM report_customers) AS customers,
       (SELECT count(*) FROM report_orders)    AS orders,
       (SELECT count(*) FROM report_lines)     AS lines;`,
      explanation: "Each table is keyed by the determinant of its dependency: email → city, order_id → email, (order_id, product) → quantity. 11 customers have orders (Kofi has none), 20 orders, 34 lines. If the report had contained contradictory cities, the primary key on `email` would have rejected the insert: the anomaly is now impossible.",
    },
    {
      kind: "code",
      id: "cached-review-count",
      title: "Maintain a cached counter",
      difficulty: "hard",
      language: "sql",
      prompt: `Add a denormalized \`products.review_count integer NOT NULL DEFAULT 0\`, backfill it from \`reviews\`, and keep it correct with an AFTER INSERT OR DELETE row trigger on \`reviews\`. Then run exactly these changes:

\`\`\`sql
INSERT INTO reviews (id, product_id, customer_id, rating, body, created_at)
VALUES (13, 13, 9, 5, 'Must read', '2024-09-01'), (14, 5, 2, 4, NULL, '2024-09-02');
DELETE FROM reviews WHERE id = 9;
\`\`\`

Finish with \`SELECT id, name, review_count FROM products WHERE review_count > 0 ORDER BY review_count DESC, id;\``,
      requirements: ["Backfill with an UPDATE … subquery", "Trigger handles both INSERT and DELETE using TG_OP", "Run the given INSERT and DELETE after creating the trigger"],
      starter: `ALTER TABLE products ADD COLUMN review_count integer NOT NULL DEFAULT 0;

-- 1. backfill
-- 2. trigger function + trigger
-- 3. the INSERT and DELETE from the task

SELECT id, name, review_count FROM products WHERE review_count > 0 ORDER BY review_count DESC, id;
`,
      hints: [
        "Backfill: `UPDATE products p SET review_count = (SELECT count(*) FROM reviews r WHERE r.product_id = p.id);`",
        "In plpgsql, `IF TG_OP = 'INSERT' THEN … NEW.product_id … ELSE … OLD.product_id … END IF;`",
        "AFTER row triggers may return NULL or the row; return NEW for inserts and OLD for deletes.",
      ],
      tests: [
        {
          description: "counts reflect the inserts and the delete",
          orderMatters: true,
          expected: [
            { id: 13, name: "Designing Data-Intensive Applications", review_count: 3 },
            { id: 2, name: "Laptop Air 13", review_count: 2 },
            { id: 5, name: "Noise-Cancelling Headphones", review_count: 2 },
            { id: 6, name: "Bluetooth Speaker", review_count: 2 },
            { id: 1, name: "Laptop Pro 14", review_count: 1 },
            { id: 4, name: "Wireless Mouse", review_count: 1 },
            { id: 8, name: "Espresso Machine", review_count: 1 },
            { id: 12, name: "Clean Code", review_count: 1 },
          ],
        },
        {
          description: "headphones: +1 insert −1 delete = 2",
          hidden: true,
          expected: [
            { id: 13, name: "Designing Data-Intensive Applications", review_count: 3 },
            { id: 2, name: "Laptop Air 13", review_count: 2 },
            { id: 5, name: "Noise-Cancelling Headphones", review_count: 2 },
            { id: 6, name: "Bluetooth Speaker", review_count: 2 },
            { id: 1, name: "Laptop Pro 14", review_count: 1 },
            { id: 4, name: "Wireless Mouse", review_count: 1 },
            { id: 8, name: "Espresso Machine", review_count: 1 },
            { id: 12, name: "Clean Code", review_count: 1 },
          ],
        },
      ],
      solution: `ALTER TABLE products ADD COLUMN review_count integer NOT NULL DEFAULT 0;

UPDATE products p
SET review_count = (SELECT count(*) FROM reviews r WHERE r.product_id = p.id);

CREATE FUNCTION bump_review_count() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE products SET review_count = review_count + 1 WHERE id = NEW.product_id;
    RETURN NEW;
  ELSE
    UPDATE products SET review_count = review_count - 1 WHERE id = OLD.product_id;
    RETURN OLD;
  END IF;
END $$;

CREATE TRIGGER reviews_count
AFTER INSERT OR DELETE ON reviews
FOR EACH ROW EXECUTE FUNCTION bump_review_count();

INSERT INTO reviews (id, product_id, customer_id, rating, body, created_at)
VALUES (13, 13, 9, 5, 'Must read', '2024-09-01'), (14, 5, 2, 4, NULL, '2024-09-02');
DELETE FROM reviews WHERE id = 9;

SELECT id, name, review_count FROM products WHERE review_count > 0 ORDER BY review_count DESC, id;`,
      explanation: "The backfill makes the cache correct once; the trigger keeps it correct for every later change in the same transaction as the change. DDIA goes from 2 to 3, the headphones gain review 14 and lose review 9 (net 2). Without the trigger, the counts would silently drift from the truth.",
    },
  ],

  quiz: [
    {
      id: "q-anomaly",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A table stores the supplier's phone number on every product row. Changing the phone requires updating 40 rows, and one was missed. Which anomaly is this?",
      options: ["Insert anomaly", "Update anomaly", "Delete anomaly", "Phantom read"],
      answer: 1,
      explanation: "The same fact is stored many times and a partial update leaves contradictory values: an update anomaly.",
    },
    {
      id: "q-2nf",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "`order_items(order_id, product_id, quantity, product_name)` with key (order_id, product_id) violates which normal form first?",
      options: ["1NF", "2NF", "3NF only", "None"],
      answer: 1,
      explanation: "`product_name` depends on `product_id` alone, part of the composite key: a partial dependency, which 2NF forbids.",
    },
    {
      id: "q-3nf",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "`customers(id, country, country_currency)`: which dependency breaks 3NF?",
      options: ["id → country", "country → country_currency", "id → id", "country_currency → id"],
      answer: 1,
      explanation: "currency depends on country, a non-key column: a transitive dependency id → country → currency.",
    },
    {
      id: "q-unit-price",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`order_items.unit_price` should be removed and replaced by a join to `products.price` to achieve 3NF.",
      answer: false,
      explanation: "It records the price paid at purchase time, a different fact from the current catalogue price. Removing it would change historical invoices.",
    },
    {
      id: "q-denorm-owner",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which approaches keep a cached `orders_count` on customers consistent? (Select all that apply)",
      options: [
        "A trigger on orders that increments/decrements it",
        "Updating it in the same transaction as every order insert/delete, in one code path",
        "Updating it from a frontend after the API responds",
        "A nightly reconciliation job that recomputes and fixes drift",
      ],
      answers: [0, 1, 3],
      explanation: "Triggers and same-transaction updates keep it atomic; a reconciliation job repairs drift. A frontend update is not transactional with the write and is easily skipped.",
    },
  ],

  recap: [
    "Redundancy causes update, insert and delete anomalies.",
    "Functional dependencies (business rules) determine the keys; every determinant should be a key (BCNF).",
    "1NF: atomic values; 2NF: no partial dependencies; 3NF: no transitive dependencies.",
    "Decompositions along dependencies are lossless: joining back reproduces the data.",
    "Denormalize deliberately (counters, summaries, matviews, snapshots) with a single owner and a reconciliation check.",
  ],

  flashcards: [
    { id: "fc-fd", kind: "definition", front: "Functional dependency X → Y", back: "Any two rows with the same X must have the same Y." },
    { id: "fc-3nf", kind: "concept", front: "3NF in one sentence", back: "Every non-key column depends on the key, the whole key and nothing but the key." },
    { id: "fc-snapshot", kind: "interview", front: "Is a price copied onto an order line redundant?", back: "No: it is the price paid at that time, a separate fact that must not change with the catalogue." },
    { id: "fc-denorm", kind: "mistake", front: "Biggest risk of denormalization", back: "Copies drifting out of sync because no single, transactional owner maintains them." },
  ],

  references: [
    { label: "PostgreSQL docs: Constraints", url: "https://www.postgresql.org/docs/current/ddl-constraints.html" },
    { label: "PostgreSQL docs: Trigger functions (PL/pgSQL)", url: "https://www.postgresql.org/docs/current/plpgsql-trigger.html" },
    { label: "PostgreSQL docs: Materialized Views", url: "https://www.postgresql.org/docs/current/rules-materializedviews.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Real-world schema design                                          */
/* -------------------------------------------------------------------------- */

const schemaDesign: Lesson = {
  slug: "real-world-schema-design",
  title: "Real-World Schema Design: From Requirements to Migrations",
  level: "advanced",
  minutes: 50,
  summary: "A repeatable design process (entities, relationships, keys, constraints, indexes) plus the production patterns that matter: identifiers, audit columns, soft deletes, multi-tenancy, money, enums, history tables and zero-downtime migrations.",
  objectives: [
    "Turn requirements into entities, relationships and cardinalities",
    "Choose keys, types and constraints that encode business rules",
    "Apply production patterns: audit columns, soft deletes, multi-tenancy, history tables",
    "Plan schema changes that run without downtime using expand/contract",
  ],
  keyConcepts: ["Entity-relationship modelling", "Cardinality (1:1, 1:N, M:N)", "Junction table", "Surrogate vs natural key", "UUIDv7", "Audit columns", "Soft delete", "Row-level security", "Lookup table vs enum vs CHECK", "Polymorphic association", "EAV vs JSONB", "Expand/contract migration"],

  what: `**Schema design** is turning a description of a business ("customers book rooms for time slots; bookings can be cancelled; invoices are issued monthly") into tables, columns, keys and constraints that store it correctly and serve its queries efficiently.

A good schema:

- represents each entity and relationship explicitly,
- encodes business rules as **constraints** the database enforces (not just application code),
- uses appropriate **types** (\`numeric\` for money, \`timestamptz\` for instants),
- has **indexes** for the access paths the application actually uses,
- and can **evolve** through migrations without taking the application down.`,

  why: `The schema outlives every version of the application code that uses it. Data written with a bad model (floats for money, local timestamps without zones, missing foreign keys, a polymorphic \`owner_id\` that can point anywhere) is expensive to clean up years later, and some damage is irrecoverable.

Schema decisions also drive performance and operations: identifier choice affects index locality and sharding, multi-tenancy affects security and partitioning, and migration strategy decides whether a deploy locks a hot table for minutes. These are some of the most common senior-level interview topics because the trade-offs are real.`,

  how: `A practical design process:

1. **Requirements → nouns and verbs.** Nouns become candidate entities (customer, room, booking, invoice); verbs become relationships (customer *makes* booking, booking *reserves* room).
2. **Cardinality.** For each relationship, ask "how many on each side?":
   - **1:N** → foreign key on the "many" side (\`bookings.room_id\`).
   - **M:N** → junction table with two foreign keys and a composite key (\`order_items\`).
   - **1:1** → foreign key with UNIQUE, or columns in the same table if always present.
3. **Keys.** Pick a primary key per table (usually a surrogate identity/UUID) and add UNIQUE constraints for natural keys (email, SKU).
4. **Constraints.** NOT NULL by default; CHECK for value rules; FOREIGN KEYs with deliberate ON DELETE behaviour; exclusion constraints for overlaps.
5. **Access paths.** List the top queries and index for them (foreign keys, filters, sort orders).
6. **Lifecycle.** Audit columns, soft delete or history, retention, and how the schema will change.`,

  subtopics: [
    {
      title: "Relationships and cardinality",
      body: `| Relationship | Example | Implementation |
|---|---|---|
| 1:N | customer → orders | \`orders.customer_id REFERENCES customers\` |
| M:N | orders ↔ products | junction \`order_items(order_id, product_id, …)\` with composite PK |
| 1:1 | customer → loyalty_account | \`loyalty_accounts.customer_id UNIQUE REFERENCES customers\` |
| Self 1:N | employee → manager | \`employees.manager_id REFERENCES employees\` |

A junction table is a real entity: it often carries attributes of the relationship itself (\`quantity\`, \`unit_price\`, \`role\`, \`joined_at\`). Index the second foreign key separately (\`order_items(product_id)\`), because the composite primary key only serves lookups by its leading column.`,
    },
    {
      title: "Identifiers: identity, UUID and natural keys",
      body: `- **\`bigint GENERATED ALWAYS AS IDENTITY\`**: compact (8 bytes), sequential (good B-tree locality), but guessable and assigned by one database.
- **UUID**: globally unique, can be generated by clients and across services, safe to expose. Random UUIDv4 values scatter inserts across the index, causing page splits and cache misses on large tables. **UUIDv7** (time-ordered) keeps most of the locality of sequential ids; PostgreSQL 18 adds a built-in \`uuidv7()\` function, and on 17 you generate them in the application or with an extension.
- **Natural keys** (email, ISBN, country code) change more often than expected (emails change, ISBNs get reissued). Keep them as UNIQUE columns and use a surrogate primary key, except for truly stable codes (ISO country/currency codes).`,
    },
    {
      title: "Audit columns, soft deletes and history",
      body: `Most tables benefit from \`created_at timestamptz NOT NULL DEFAULT now()\` and \`updated_at timestamptz\` (maintained by a trigger). Always use **timestamptz** for instants: it stores UTC and converts on display.

**Soft delete** (\`deleted_at timestamptz\`) keeps rows recoverable and referenced data intact, but every query and every UNIQUE rule must account for deleted rows. Use **partial unique indexes** (\`… WHERE deleted_at IS NULL\`) so a deleted user's email can be reused, and consider a view of live rows.

For full history, use a **history table** (\`prices_history(product_id, price, valid_from, valid_to)\`) written by triggers, or temporal ranges (\`tstzrange\`) with exclusion constraints to prevent overlapping validity periods.`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE TABLE accounts (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
-- unique among live accounts only, case-insensitive
CREATE UNIQUE INDEX accounts_email_live_idx
  ON accounts (lower(email)) WHERE deleted_at IS NULL;

INSERT INTO accounts (email) VALUES ('sam@example.com'), ('kim@example.com');
UPDATE accounts SET deleted_at = now() WHERE email = 'sam@example.com';
INSERT INTO accounts (email) VALUES ('Sam@Example.com');   -- allowed: old one is deleted

SELECT id, email, deleted_at IS NOT NULL AS is_deleted FROM accounts ORDER BY id;`,
      },
    },
    {
      title: "Multi-tenancy",
      body: `SaaS applications store many customers' (tenants') data together. Options:

- **Shared tables with \`tenant_id\`** on every row: simplest to operate and scale to many tenants. Put \`tenant_id\` first in composite keys and indexes, and include it in foreign keys (\`FOREIGN KEY (tenant_id, project_id) REFERENCES projects (tenant_id, id)\`) so rows cannot reference another tenant's data.
- **Schema per tenant**: stronger isolation, but thousands of schemas complicate migrations and catalog size.
- **Database per tenant**: strongest isolation, highest operational cost.

PostgreSQL **row-level security** (RLS) enforces tenant isolation in the database: \`ALTER TABLE … ENABLE ROW LEVEL SECURITY\` plus a policy \`USING (tenant_id = current_setting('app.tenant_id')::int)\`. The application sets \`app.tenant_id\` per transaction, and a forgotten WHERE clause can no longer leak data.`,
      code: {
        language: "sql",
        code: `ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON projects
  USING (tenant_id = current_setting('app.tenant_id')::bigint);

-- per request / transaction (the app role must not own the table or bypass RLS)
BEGIN;
SET LOCAL app.tenant_id = '42';
SELECT * FROM projects;   -- only tenant 42's rows
COMMIT;`,
      },
    },
    {
      title: "Value domains: money, enums, lookup tables and CHECK",
      body: `- **Money**: \`numeric(12,2)\` (or integer cents). Never \`float\`/\`double precision\`, which cannot represent 0.10 exactly. Avoid the \`money\` type (locale-dependent formatting). Store the currency alongside amounts when more than one is possible.
- **Small fixed sets** (\`status\`): a \`text\` column with a CHECK constraint (as \`orders.status\` does) is easy to change with a migration; a PostgreSQL **enum** is compact and ordered but values cannot be removed easily; a **lookup table** with a foreign key is best when values carry attributes (labels, sort order) or are managed by users.
- **Avoid polymorphic associations** such as \`comments(commentable_type, commentable_id)\`: no foreign key can be declared, so orphans accumulate. Use separate nullable FKs with a CHECK that exactly one is set, or separate junction tables.
- **EAV vs JSONB:** entity-attribute-value tables (\`attributes(entity_id, key, value text)\`) lose types and make queries painful. For truly variable attributes, a \`jsonb\` column with a GIN index is usually better; keep core, queried, constrained fields as real columns.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Exactly-one-parent instead of a polymorphic (type, id) pair
CREATE TABLE comments (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id integer REFERENCES products(id),
  order_id   integer REFERENCES orders(id),
  body       text NOT NULL,
  CHECK (num_nonnulls(product_id, order_id) = 1)
);
INSERT INTO comments (product_id, body) VALUES (1, 'Great laptop');
INSERT INTO comments (order_id, body)   VALUES (5, 'Gift wrap please');
SELECT id, product_id, order_id, body FROM comments ORDER BY id;`,
      },
    },
    {
      title: "Zero-downtime migrations: expand and contract",
      body: `Many \`ALTER TABLE\` forms take an **ACCESS EXCLUSIVE** lock (see the Locks lesson). On a busy table, even a fast DDL statement queues behind long transactions and blocks every query queued after it. Safe patterns:

1. **Expand:** add new structures compatibly: nullable columns or columns with constant defaults (instant since PostgreSQL 11), new tables, indexes \`CONCURRENTLY\`, constraints \`NOT VALID\` followed by \`VALIDATE CONSTRAINT\`.
2. **Migrate:** deploy code that writes both old and new; backfill in small batches.
3. **Switch reads** to the new structure.
4. **Contract:** stop writing the old structure, then drop it in a later release.

Set \`lock_timeout\` (e.g. \`'5s'\`) in migration sessions so a blocked DDL fails fast instead of stalling production traffic. Renaming a column in one step breaks every running instance of the old code; expand/contract (add new, dual-write, switch, drop old) avoids that.`,
      code: {
        language: "sql",
        code: `SET lock_timeout = '5s';

-- expand
ALTER TABLE customers ADD COLUMN phone text;                       -- instant
CREATE INDEX CONCURRENTLY customers_phone_idx ON customers (phone); -- no write lock
ALTER TABLE orders ADD CONSTRAINT orders_customer_fk2
  FOREIGN KEY (customer_id) REFERENCES customers(id) NOT VALID;    -- no full scan now
ALTER TABLE orders VALIDATE CONSTRAINT orders_customer_fk2;         -- weaker lock

-- ... deploy code, backfill in batches ...

-- contract (later release)
ALTER TABLE customers DROP COLUMN legacy_phone;`,
      },
    },
  ],

  syntax: {
    body: "A production-style table template combining the patterns in this lesson:",
    code: {
      language: "sql",
      code: `CREATE TABLE subscriptions (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id    bigint      NOT NULL REFERENCES tenants(id),
  customer_id  bigint      NOT NULL,
  plan_code    text        NOT NULL REFERENCES plans(code),       -- lookup table
  status       text        NOT NULL DEFAULT 'active'
               CHECK (status IN ('trialing', 'active', 'past_due', 'cancelled')),
  price        numeric(10,2) NOT NULL CHECK (price >= 0),
  currency     char(3)     NOT NULL,
  starts_at    timestamptz NOT NULL,
  ends_at      timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz,
  CHECK (ends_at IS NULL OR ends_at > starts_at),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES customers (tenant_id, id)
);
CREATE INDEX subscriptions_tenant_customer_idx ON subscriptions (tenant_id, customer_id);`,
    },
  },

  examples: [
    {
      id: "booking-schema",
      title: "A booking schema with enforced rules",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE rooms (
  id       integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name     text    NOT NULL UNIQUE,
  capacity integer NOT NULL CHECK (capacity > 0)
);

CREATE TABLE bookings (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id     integer NOT NULL REFERENCES rooms(id),
  customer_id integer NOT NULL REFERENCES customers(id),
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL,
  status      text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bookings_time_order CHECK (ends_at > starts_at)
);
CREATE INDEX bookings_room_starts_idx ON bookings (room_id, starts_at);

INSERT INTO rooms (name, capacity) VALUES ('Atlas', 8), ('Borealis', 4);
INSERT INTO bookings (room_id, customer_id, starts_at, ends_at)
VALUES (1, 1, '2024-10-01 09:00', '2024-10-01 10:00');

SELECT conrelid::regclass::text AS table_name, conname, contype::text AS type
FROM pg_constraint
WHERE conrelid IN ('rooms'::regclass, 'bookings'::regclass)
  AND contype IN ('p', 'u', 'c', 'f')
ORDER BY table_name, conname;`,
      explanation: "Each business rule is a constraint: rooms have unique names and positive capacity; bookings reference real rooms and customers, end after they start, and have a closed set of statuses. The catalog query lists them (`p` primary key, `u` unique, `c` check, `f` foreign key). The index supports the main access path: a room's bookings by time.",
    },
    {
      id: "m2m-junction",
      title: "Many-to-many with attributes on the relationship",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE tags (
  id   integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE
);
CREATE TABLE product_tags (
  product_id integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  tag_id     integer NOT NULL REFERENCES tags(id)     ON DELETE CASCADE,
  tagged_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (product_id, tag_id)
);
CREATE INDEX product_tags_tag_idx ON product_tags (tag_id);  -- reverse lookups

INSERT INTO tags (name) VALUES ('bestseller'), ('gift-idea'), ('remote-work');
INSERT INTO product_tags (product_id, tag_id) VALUES (1, 1), (1, 3), (4, 3), (6, 2), (12, 1);

SELECT t.name AS tag, string_agg(p.name, ', ' ORDER BY p.name) AS products
FROM tags t
JOIN product_tags pt ON pt.tag_id = t.id
JOIN products p      ON p.id = pt.product_id
GROUP BY t.name
ORDER BY t.name;`,
      explanation: "The junction table's composite primary key prevents tagging a product twice and serves 'tags of a product'. The extra index on `tag_id` serves the reverse question 'products with a tag'. CASCADE is appropriate here: a tag assignment has no meaning without both sides.",
    },
    {
      id: "price-history",
      title: "History table maintained by a trigger",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE price_history (
  product_id integer NOT NULL REFERENCES products(id),
  old_price  numeric(10,2) NOT NULL,
  new_price  numeric(10,2) NOT NULL,
  changed_at timestamptz   NOT NULL DEFAULT now()
);

CREATE FUNCTION log_price_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO price_history (product_id, old_price, new_price)
  VALUES (OLD.id, OLD.price, NEW.price);
  RETURN NEW;
END $$;

CREATE TRIGGER products_price_history
AFTER UPDATE OF price ON products
FOR EACH ROW WHEN (OLD.price IS DISTINCT FROM NEW.price)
EXECUTE FUNCTION log_price_change();

UPDATE products SET price = price * 0.9 WHERE category_id = 6;  -- 10% off books
UPDATE products SET stock = stock - 1 WHERE id = 1;             -- not a price change

SELECT product_id, old_price, new_price FROM price_history ORDER BY product_id;`,
      explanation: "The `WHEN` clause and `UPDATE OF price` make the trigger fire only for real price changes, so the stock update leaves no history row. Audit and pricing teams can now answer 'what was the price on date X?' without the application remembering to log anything.",
    },
    {
      id: "money-float",
      title: "Why money is numeric",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `SELECT 0.1::float8 + 0.2::float8           AS float_sum,
       (0.1::float8 + 0.2::float8) = 0.3     AS float_equal,
       0.1::numeric + 0.2::numeric           AS numeric_sum,
       (0.1::numeric + 0.2::numeric) = 0.3   AS numeric_equal;`,
      explanation: "Binary floating point cannot represent 0.1 exactly, so sums drift and equality checks fail (`0.30000000000000004`). `numeric` is exact decimal arithmetic: correct for prices, balances and tax. It is slower than float, which matters only for heavy scientific computation, not for money.",
    },
    {
      id: "tenant-fk",
      title: "Real-world: tenant-safe foreign keys",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE tenants  (id integer PRIMARY KEY, name text NOT NULL);
CREATE TABLE projects (
  tenant_id integer NOT NULL REFERENCES tenants(id),
  id        integer NOT NULL,
  name      text    NOT NULL,
  PRIMARY KEY (tenant_id, id)
);
CREATE TABLE tasks (
  tenant_id  integer NOT NULL,
  id         integer GENERATED ALWAYS AS IDENTITY,
  project_id integer NOT NULL,
  title      text    NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, project_id) REFERENCES projects (tenant_id, id)
);

INSERT INTO tenants VALUES (1, 'Acme'), (2, 'Globex');
INSERT INTO projects VALUES (1, 10, 'Website'), (2, 20, 'Mobile app');
INSERT INTO tasks (tenant_id, project_id, title) VALUES (1, 10, 'Design header');

-- A task of tenant 2 pointing at tenant 1's project is rejected by the composite FK
DO $$
BEGIN
  INSERT INTO tasks (tenant_id, project_id, title) VALUES (2, 10, 'Cross-tenant leak');
EXCEPTION WHEN foreign_key_violation THEN
  RAISE NOTICE 'rejected: %', SQLERRM;
END $$;

SELECT tenant_id, project_id, title FROM tasks ORDER BY tenant_id;`,
      explanation: "Including `tenant_id` in primary and foreign keys makes cross-tenant references impossible, not just unlikely. It also clusters each tenant's rows in composite indexes and makes later partitioning or sharding by tenant straightforward. Row-level security can be layered on top for reads.",
    },
  ],

  internals: `### Identifier choice and B-tree behaviour

A B-tree index on a sequential key always inserts at the right-most leaf page, which stays hot in memory, and pages fill to about 90%. Random UUIDv4 keys insert into random leaves: each insert may touch a page not in cache, and page splits leave pages half-full, so indexes are larger and writes generate more WAL (full-page images after checkpoints). UUIDv7 puts a millisecond timestamp in the high bits, restoring mostly-append behaviour.

### Cost of schema changes

- \`ADD COLUMN\` with no default or a non-volatile default is a catalog-only change since PostgreSQL 11 (the default is stored in \`pg_attribute.attmissingval\`).
- Changing a column type usually **rewrites** the table and its indexes under an ACCESS EXCLUSIVE lock (exceptions: e.g. \`varchar(n)\` → \`text\`).
- \`ADD CONSTRAINT … NOT VALID\` skips checking existing rows; \`VALIDATE CONSTRAINT\` scans them with a SHARE UPDATE EXCLUSIVE lock that allows normal reads and writes.
- \`CREATE INDEX CONCURRENTLY\` scans the table twice and waits for older transactions, but never blocks writes. It cannot run inside a transaction block.

### RLS

Row-level security policies are added to queries by the rewriter/planner as extra quals. Table owners and roles with \`BYPASSRLS\` skip them (unless \`FORCE ROW LEVEL SECURITY\`), so applications must connect as a non-owner role.`,

  mistakes: [
    {
      title: "Using float for money",
      explanation: "Floating point arithmetic is inexact; totals drift by fractions of a cent and equality checks fail. Use numeric(p,s) or integer minor units.",
      wrong: { language: "sql", code: `CREATE TABLE invoices (id int PRIMARY KEY, total double precision);` },
      right: { language: "sql", code: `CREATE TABLE invoices (id int PRIMARY KEY, total numeric(12,2) NOT NULL, currency char(3) NOT NULL);` },
    },
    {
      title: "timestamp without time zone for events",
      explanation: "`timestamp` stores a wall-clock reading with no zone, so servers or users in different zones silently disagree, and DST transitions create ambiguous values. Use `timestamptz` for instants; keep `date` or `timestamp` only for genuinely local concepts (a birthday, a store's opening hour).",
    },
    {
      title: "Polymorphic foreign keys",
      explanation: "`(owner_type, owner_id)` cannot be a foreign key, so deletes leave orphans and typos in owner_type go unnoticed. Use one nullable FK per parent with a `num_nonnulls(...) = 1` CHECK, or separate tables.",
      wrong: { language: "sql", code: `CREATE TABLE comments (\n  id int PRIMARY KEY,\n  commentable_type text,  -- 'product' | 'order'\n  commentable_id   int    -- no FK possible\n);` },
      right: { language: "sql", code: `CREATE TABLE comments (\n  id int PRIMARY KEY,\n  product_id int REFERENCES products(id),\n  order_id   int REFERENCES orders(id),\n  CHECK (num_nonnulls(product_id, order_id) = 1)\n);` },
    },
    {
      title: "Soft delete with a plain UNIQUE constraint",
      explanation: "With `UNIQUE (email)` a soft-deleted user blocks anyone from signing up with that email again. Use a partial unique index `WHERE deleted_at IS NULL`.",
    },
    {
      title: "Renaming or retyping a column in one deploy",
      explanation: "Old application instances still running during a rolling deploy break immediately, and a type change may rewrite the table under an exclusive lock. Use expand/contract over several releases.",
    },
  ],

  bestPractices: [
    "Start from the access patterns and business rules; encode every rule you can as a constraint.",
    "Use `bigint` identity or UUIDv7 surrogate keys; keep natural keys as UNIQUE columns.",
    "Make columns NOT NULL unless absence is meaningful; use timestamptz for instants and numeric for money.",
    "Index every foreign key column used in joins or cascaded deletes.",
    "Prefer text + CHECK or lookup tables over enums for sets that will change.",
    "Use expand/contract migrations, `lock_timeout`, `CREATE INDEX CONCURRENTLY` and `NOT VALID` constraints for changes on live tables.",
  ],

  interview: [
    {
      question: "How do you model a many-to-many relationship?",
      answer: "With a junction table holding foreign keys to both sides, a composite primary key (or a surrogate key plus a UNIQUE pair), any attributes of the relationship (quantity, role, timestamps) and an index on the second foreign key for reverse lookups.",
      level: "beginner",
    },
    {
      question: "Auto-increment integers or UUIDs for primary keys?",
      answer: "Identity bigints are small and index-friendly but sequential, guessable and tied to one database. UUIDs can be generated anywhere and safely exposed, but random v4 UUIDs hurt index locality and are 16 bytes. UUIDv7 combines global uniqueness with time ordering. Common choice: bigint identity internally, or UUIDv7 when ids are created across services or exposed publicly.",
      level: "intermediate",
    },
    {
      question: "How would you design multi-tenancy in PostgreSQL?",
      answer: "For many small tenants: shared tables with a tenant_id column on every row, tenant_id leading composite primary keys, foreign keys and indexes, and row-level security policies based on a per-transaction setting. For few large or regulated tenants: schema- or database-per-tenant. Partition or shard by tenant_id when one database is no longer enough.",
      level: "advanced",
    },
    {
      question: "How do you rename a column on a busy table without downtime?",
      answer: "Expand/contract: add the new column, deploy code that writes both and reads old, backfill in batches, deploy code that reads new, stop writing the old column, then drop it later. Use lock_timeout so DDL fails fast instead of queueing behind long transactions and blocking traffic.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "booking-constraints",
      title: "Design a booking schema that enforces its rules",
      difficulty: "hard",
      language: "sql",
      prompt: `Create two tables:

- \`rooms(id, name, capacity)\`: identity primary key, **unique** name, capacity must be **> 0**.
- \`bookings(id, room_id, customer_id, starts_at, ends_at, status)\`: identity primary key, foreign keys to \`rooms\` and \`customers\`, \`ends_at\` must be **after** \`starts_at\`, \`status\` defaults to \`'confirmed'\` and must be \`'confirmed'\` or \`'cancelled'\`.

Insert rooms **Atlas** (capacity 8) and **Borealis** (capacity 4). The starter's final query tries six inserts and reports \`ok\` or the SQLSTATE error code each produced; your constraints must make it return the expected codes.`,
      requirements: ["All columns NOT NULL", "UNIQUE, CHECK and FOREIGN KEY constraints as described", "Keep the try_sql helper and the final SELECT unchanged"],
      starter: `-- Your CREATE TABLE statements and room inserts here


CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;

SELECT * FROM (VALUES
 ('valid booking', try_sql($q$INSERT INTO bookings (room_id, customer_id, starts_at, ends_at) VALUES ((SELECT id FROM rooms WHERE name = 'Atlas'), 1, '2024-10-02 09:00', '2024-10-02 10:00')$q$)),
 ('ends before it starts', try_sql($q$INSERT INTO bookings (room_id, customer_id, starts_at, ends_at) VALUES ((SELECT id FROM rooms WHERE name = 'Atlas'), 1, '2024-10-02 11:00', '2024-10-02 10:00')$q$)),
 ('unknown customer', try_sql($q$INSERT INTO bookings (room_id, customer_id, starts_at, ends_at) VALUES ((SELECT id FROM rooms WHERE name = 'Atlas'), 999, '2024-10-03 09:00', '2024-10-03 10:00')$q$)),
 ('bad status', try_sql($q$INSERT INTO bookings (room_id, customer_id, starts_at, ends_at, status) VALUES ((SELECT id FROM rooms WHERE name = 'Borealis'), 2, '2024-10-03 09:00', '2024-10-03 10:00', 'maybe')$q$)),
 ('duplicate room name', try_sql($q$INSERT INTO rooms (name, capacity) VALUES ('Atlas', 6)$q$)),
 ('zero capacity', try_sql($q$INSERT INTO rooms (name, capacity) VALUES ('Cosmos', 0)$q$))
) AS t(check_name, result);
`,
      hints: [
        "SQLSTATE 23514 is check_violation, 23503 foreign_key_violation, 23505 unique_violation.",
        "`capacity integer NOT NULL CHECK (capacity > 0)` and `name text NOT NULL UNIQUE`.",
        "A table-level `CHECK (ends_at > starts_at)` compares two columns; `status text NOT NULL DEFAULT 'confirmed' CHECK (status IN (...))`.",
      ],
      tests: [
        {
          description: "every rule is enforced with the right error class",
          orderMatters: true,
          expected: [
            { check_name: "valid booking", result: "ok" },
            { check_name: "ends before it starts", result: "23514" },
            { check_name: "unknown customer", result: "23503" },
            { check_name: "bad status", result: "23514" },
            { check_name: "duplicate room name", result: "23505" },
            { check_name: "zero capacity", result: "23514" },
          ],
        },
        {
          description: "the valid booking is accepted",
          expected: [
            { check_name: "valid booking", result: "ok" },
            { check_name: "ends before it starts", result: "23514" },
            { check_name: "unknown customer", result: "23503" },
            { check_name: "bad status", result: "23514" },
            { check_name: "duplicate room name", result: "23505" },
            { check_name: "zero capacity", result: "23514" },
          ],
        },
      ],
      solution: `CREATE TABLE rooms (
  id       integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name     text    NOT NULL UNIQUE,
  capacity integer NOT NULL CHECK (capacity > 0)
);

CREATE TABLE bookings (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id     integer     NOT NULL REFERENCES rooms(id),
  customer_id integer     NOT NULL REFERENCES customers(id),
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL,
  status      text        NOT NULL DEFAULT 'confirmed'
              CHECK (status IN ('confirmed', 'cancelled')),
  CONSTRAINT bookings_time_order CHECK (ends_at > starts_at)
);
CREATE INDEX bookings_room_starts_idx ON bookings (room_id, starts_at);

INSERT INTO rooms (name, capacity) VALUES ('Atlas', 8), ('Borealis', 4);

CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;

SELECT * FROM (VALUES
 ('valid booking', try_sql($q$INSERT INTO bookings (room_id, customer_id, starts_at, ends_at) VALUES ((SELECT id FROM rooms WHERE name = 'Atlas'), 1, '2024-10-02 09:00', '2024-10-02 10:00')$q$)),
 ('ends before it starts', try_sql($q$INSERT INTO bookings (room_id, customer_id, starts_at, ends_at) VALUES ((SELECT id FROM rooms WHERE name = 'Atlas'), 1, '2024-10-02 11:00', '2024-10-02 10:00')$q$)),
 ('unknown customer', try_sql($q$INSERT INTO bookings (room_id, customer_id, starts_at, ends_at) VALUES ((SELECT id FROM rooms WHERE name = 'Atlas'), 999, '2024-10-03 09:00', '2024-10-03 10:00')$q$)),
 ('bad status', try_sql($q$INSERT INTO bookings (room_id, customer_id, starts_at, ends_at, status) VALUES ((SELECT id FROM rooms WHERE name = 'Borealis'), 2, '2024-10-03 09:00', '2024-10-03 10:00', 'maybe')$q$)),
 ('duplicate room name', try_sql($q$INSERT INTO rooms (name, capacity) VALUES ('Atlas', 6)$q$)),
 ('zero capacity', try_sql($q$INSERT INTO rooms (name, capacity) VALUES ('Cosmos', 0)$q$))
) AS t(check_name, result);`,
      explanation: "Each invalid insert is rejected by a specific constraint, and the SQLSTATE identifies which kind: 23514 (CHECK), 23503 (FOREIGN KEY), 23505 (UNIQUE). Testing constraints this way, by attempting invalid writes, is exactly how you should test a schema in CI. Preventing *overlapping* bookings needs an exclusion constraint on a time range (`EXCLUDE USING gist (room_id WITH =, tstzrange(starts_at, ends_at) WITH &&)`), which requires the btree_gist extension.",
    },
    {
      kind: "code",
      id: "soft-delete-unique",
      title: "Soft delete with reusable emails",
      difficulty: "medium",
      language: "sql",
      prompt: `Create \`accounts(id identity PK, email text NOT NULL, deleted_at timestamptz)\` so that **live** accounts have case-insensitively unique emails, but a soft-deleted account's email can be reused. Then run:

\`\`\`sql
INSERT INTO accounts (email) VALUES ('sam@example.com'), ('kim@example.com');
UPDATE accounts SET deleted_at = '2024-06-01' WHERE email = 'sam@example.com';
INSERT INTO accounts (email) VALUES ('sam@example.com');
\`\`\`

Finish with \`SELECT id, email, deleted_at IS NOT NULL AS is_deleted FROM accounts ORDER BY id;\``,
      requirements: ["Use a partial unique index on lower(email)", "Only rows with deleted_at IS NULL are constrained"],
      starter: `CREATE TABLE accounts (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email      text NOT NULL UNIQUE,
  deleted_at timestamptz
);

INSERT INTO accounts (email) VALUES ('sam@example.com'), ('kim@example.com');
UPDATE accounts SET deleted_at = '2024-06-01' WHERE email = 'sam@example.com';
INSERT INTO accounts (email) VALUES ('sam@example.com');

SELECT id, email, deleted_at IS NOT NULL AS is_deleted FROM accounts ORDER BY id;
`,
      hints: [
        "A plain UNIQUE on email is case-sensitive and also counts deleted rows.",
        "Remove it and add `CREATE UNIQUE INDEX … ON accounts (lower(email)) WHERE deleted_at IS NULL;`",
      ],
      tests: [
        {
          description: "the email is reused after soft delete",
          orderMatters: true,
          expected: [
            { id: 1, email: "sam@example.com", is_deleted: true },
            { id: 2, email: "kim@example.com", is_deleted: false },
            { id: 3, email: "sam@example.com", is_deleted: false },
          ],
        },
        {
          description: "three accounts exist",
          expected: [
            { id: 1, email: "sam@example.com", is_deleted: true },
            { id: 2, email: "kim@example.com", is_deleted: false },
            { id: 3, email: "sam@example.com", is_deleted: false },
          ],
        },
      ],
      solution: `CREATE TABLE accounts (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email      text NOT NULL,
  deleted_at timestamptz
);
CREATE UNIQUE INDEX accounts_email_live_idx
  ON accounts (lower(email))
  WHERE deleted_at IS NULL;

INSERT INTO accounts (email) VALUES ('sam@example.com'), ('kim@example.com');
UPDATE accounts SET deleted_at = '2024-06-01' WHERE email = 'sam@example.com';
INSERT INTO accounts (email) VALUES ('sam@example.com');

SELECT id, email, deleted_at IS NOT NULL AS is_deleted FROM accounts ORDER BY id;`,
      explanation: "The partial index only contains live rows, so the deleted Sam no longer occupies the email. Indexing `lower(email)` also makes the rule case-insensitive: inserting `SAM@example.com` while the new Sam is live fails with a unique violation. The starter's plain UNIQUE gets the rule wrong twice: it rejects the legitimate reuse (the deleted row still holds the email) and it would happily accept `SAM@example.com` as a different address.",
    },
    {
      kind: "self-check",
      id: "subscription-design",
      title: "Design a SaaS subscription schema",
      difficulty: "hard",
      language: "sql",
      prompt: "Design the schema for a multi-tenant SaaS billing system: tenants have customers; customers subscribe to plans (a plan has a code, monthly price and currency); subscriptions change plan over time and can be cancelled; invoices are issued per subscription per period with line items. Write the CREATE TABLE statements and the indexes for: (1) a customer's active subscription, (2) a tenant's unpaid invoices, (3) invoice lines by invoice.",
      requirements: ["Every table carries tenant_id and tenant-safe foreign keys", "Money as numeric with a currency", "Subscription history is preserved (no overwriting plan changes)", "Invoices snapshot the price charged"],
      hints: [
        "Separate the catalogue (plans) from what was sold (subscriptions, invoice lines).",
        "Plan changes can end one subscription row and start another, or use a subscription_periods table with valid_from/valid_to.",
        "Invoice lines should copy amount and description at issue time, like order_items.unit_price.",
      ],
      checklist: [
        "tenants, customers, plans, subscriptions, invoices, invoice_lines tables exist with primary keys",
        "Composite foreign keys include tenant_id (e.g. (tenant_id, customer_id) → customers)",
        "Amounts are numeric(12,2) with a currency char(3); no float",
        "Subscriptions have starts_at/ends_at timestamptz with CHECK (ends_at IS NULL OR ends_at > starts_at) and a status CHECK",
        "Invoice lines store their own amount (snapshot), not a reference to the current plan price",
        "Indexes: (tenant_id, customer_id) WHERE status = 'active' on subscriptions; (tenant_id, status) or partial WHERE paid_at IS NULL on invoices; (invoice_id) on lines",
      ],
      solution: `CREATE TABLE tenants (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL);

CREATE TABLE customers (
  tenant_id bigint NOT NULL REFERENCES tenants(id),
  id        bigint GENERATED ALWAYS AS IDENTITY,
  email     text   NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, email)
);

CREATE TABLE plans (
  tenant_id     bigint NOT NULL REFERENCES tenants(id),
  code          text   NOT NULL,
  monthly_price numeric(12,2) NOT NULL CHECK (monthly_price >= 0),
  currency      char(3) NOT NULL,
  PRIMARY KEY (tenant_id, code)
);

CREATE TABLE subscriptions (
  tenant_id   bigint NOT NULL,
  id          bigint GENERATED ALWAYS AS IDENTITY,
  customer_id bigint NOT NULL,
  plan_code   text   NOT NULL,
  status      text   NOT NULL CHECK (status IN ('trialing','active','past_due','cancelled')),
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES customers (tenant_id, id),
  FOREIGN KEY (tenant_id, plan_code)   REFERENCES plans (tenant_id, code),
  CHECK (ends_at IS NULL OR ends_at > starts_at)
);
CREATE INDEX subscriptions_active_idx ON subscriptions (tenant_id, customer_id) WHERE status = 'active';

CREATE TABLE invoices (
  tenant_id       bigint NOT NULL,
  id              bigint GENERATED ALWAYS AS IDENTITY,
  subscription_id bigint NOT NULL,
  period_start    date   NOT NULL,
  period_end      date   NOT NULL,
  currency        char(3) NOT NULL,
  issued_at       timestamptz NOT NULL DEFAULT now(),
  paid_at         timestamptz,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, subscription_id) REFERENCES subscriptions (tenant_id, id),
  UNIQUE (tenant_id, subscription_id, period_start),
  CHECK (period_end > period_start)
);
CREATE INDEX invoices_unpaid_idx ON invoices (tenant_id, issued_at) WHERE paid_at IS NULL;

CREATE TABLE invoice_lines (
  tenant_id   bigint NOT NULL,
  invoice_id  bigint NOT NULL,
  line_no     int    NOT NULL,
  description text   NOT NULL,
  amount      numeric(12,2) NOT NULL,
  PRIMARY KEY (tenant_id, invoice_id, line_no),
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES invoices (tenant_id, id) ON DELETE CASCADE
);`,
      explanation: "Tenant-scoped composite keys make cross-tenant references impossible. Plan changes create new subscription rows (or periods), preserving history. Invoices and lines snapshot what was charged, so later price changes do not alter issued invoices. Partial indexes target the hot queries (active subscriptions, unpaid invoices) while staying small.",
    },
  ],

  quiz: [
    {
      id: "q-m2m",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Students can enrol in many courses and courses have many students. How do you model it?",
      options: ["A course_ids array on students", "A foreign key on students to courses", "A junction table enrolments(student_id, course_id, …)", "A comma-separated list on courses"],
      answer: 2,
      explanation: "M:N relationships need a junction table with a foreign key to each side; it can also hold attributes like enrolled_at and grade.",
    },
    {
      id: "q-uuid",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why can random UUIDv4 primary keys slow down inserts on large tables?",
      options: [
        "UUIDs cannot be indexed with B-trees",
        "Inserts land on random index pages, causing cache misses and page splits",
        "UUID comparison is not supported",
        "They are generated by the database sequentially",
      ],
      answer: 1,
      explanation: "Random keys spread inserts across the whole index. Sequential or time-ordered keys (identity, UUIDv7) append to the right edge, which stays cached.",
    },
    {
      id: "q-soft",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "With `email text UNIQUE` and soft deletes via `deleted_at`, a user who deleted their account cannot sign up again. Fix?",
      options: [
        "Drop the uniqueness rule",
        "Replace it with a partial unique index WHERE deleted_at IS NULL",
        "Hard-delete instead",
        "Add deleted_at to a CHECK constraint",
      ],
      answer: 1,
      explanation: "A partial unique index enforces uniqueness only among live rows.",
    },
    {
      id: "q-polymorphic",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A `(commentable_type, commentable_id)` pair can be protected by a regular PostgreSQL foreign key.",
      answer: false,
      explanation: "A foreign key references exactly one table. Use separate nullable FKs with a CHECK, or separate tables.",
    },
    {
      id: "q-expand",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "You must rename `customers.name` to `full_name` with rolling deploys and no downtime. First step?",
      options: [
        "ALTER TABLE customers RENAME COLUMN name TO full_name",
        "Add full_name, dual-write from the application, backfill, then switch reads",
        "Create a new database",
        "Stop the application during the migration",
      ],
      answer: 1,
      explanation: "Expand/contract keeps old and new code working during the transition; dropping `name` happens in a later release.",
    },
  ],

  recap: [
    "Design from requirements: entities, relationships (1:1, 1:N, M:N via junction tables), keys, constraints, indexes.",
    "Surrogate identity/UUIDv7 keys plus UNIQUE natural keys; timestamptz for instants; numeric for money.",
    "Soft deletes need partial unique indexes; history tables or temporal ranges preserve change history.",
    "Multi-tenancy: tenant_id in keys and FKs, optionally enforced by row-level security.",
    "Avoid polymorphic FKs and EAV; use JSONB for truly variable attributes.",
    "Change live schemas with expand/contract, lock_timeout, CONCURRENTLY and NOT VALID.",
  ],

  flashcards: [
    { id: "fc-junction", kind: "definition", front: "Junction table", back: "A table with foreign keys to two tables, implementing a many-to-many relationship (and holding its attributes)." },
    { id: "fc-uuidv7", kind: "concept", front: "Why UUIDv7 over UUIDv4 for keys?", back: "Its leading timestamp bits make new keys roughly increasing, preserving B-tree insert locality." },
    { id: "fc-expand", kind: "interview", front: "Expand/contract migration", back: "Add new structure → dual-write and backfill → switch reads → stop old writes → drop old structure later." },
    { id: "fc-partial-unique", kind: "syntax", front: "Unique email among live rows only", back: "`CREATE UNIQUE INDEX ON accounts (lower(email)) WHERE deleted_at IS NULL;`" },
    { id: "fc-money", kind: "mistake", front: "Type for money?", back: "`numeric(p,s)` (or integer cents) plus a currency code. Never float." },
  ],

  references: [
    { label: "PostgreSQL docs: Data Definition", url: "https://www.postgresql.org/docs/current/ddl.html" },
    { label: "PostgreSQL docs: Row Security Policies", url: "https://www.postgresql.org/docs/current/ddl-rowsecurity.html" },
    { label: "PostgreSQL docs: ALTER TABLE (lock levels, NOT VALID)", url: "https://www.postgresql.org/docs/current/sql-altertable.html" },
    { label: "PostgreSQL docs: Partial Indexes", url: "https://www.postgresql.org/docs/current/indexes-partial.html" },
  ],
};

const databaseDesign: Module = {
  slug: "database-design",
  title: "Database Design: Normalization and Real-World Schemas",
  level: "advanced",
  introduction: `Writing queries is half of the job; the other half is designing tables that make correct data easy and wrong data impossible. This module covers normalization theory (functional dependencies, 1NF to BCNF) and when to break it deliberately, then a practical design process and the production patterns used in real schemas: identifiers, audit columns, soft deletes, multi-tenancy, money, history tables and zero-downtime migrations.`,
  objectives: [
    "Normalize a schema using functional dependencies and explain each normal form",
    "Choose and maintain denormalizations safely",
    "Design schemas that encode business rules as constraints",
    "Plan schema changes that can run against a live production database",
  ],
  lessons: [normalization, schemaDesign],
  quiz: [
    {
      id: "m11-dependency",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which design makes the rule \"each email has exactly one city\" enforceable by PostgreSQL?",
      options: [
        "Storing email and city on every order line",
        "A customers table with email as a key and city as a column",
        "A CHECK constraint on order lines",
        "An index on (email, city)",
      ],
      answer: 1,
      explanation: "When the determinant (email) is a key, there can be only one row and therefore only one city per email.",
    },
    {
      id: "m11-denorm",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A product page shows the average rating, computed from 2 million reviews on every request. Which denormalization fits best?",
      options: [
        "Copy every review into the products table",
        "Cache rating_sum and rating_count on products, maintained by a trigger or in the same transaction",
        "Remove the reviews table",
        "Compute it in the browser",
      ],
      answer: 1,
      explanation: "Cached aggregates updated transactionally make reads O(1) and stay consistent; a reconciliation job can verify them.",
    },
    {
      id: "m11-timestamptz",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`timestamptz` stores the client's time zone alongside the timestamp.",
      answer: false,
      explanation: "It stores an absolute instant (internally UTC) and converts to the session's TimeZone on output. The original zone is not stored.",
    },
    {
      id: "m11-tenant",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which measures help prevent one tenant from seeing or referencing another tenant's data in shared tables? (Select all that apply)",
      options: [
        "Composite foreign keys including tenant_id",
        "Row-level security policies on tenant_id",
        "Random UUID primary keys",
        "Connecting as a role that does not own the tables",
      ],
      answers: [0, 1, 3],
      explanation: "Composite FKs stop cross-tenant references; RLS filters reads/writes; owners bypass RLS so the app must use a non-owner role. Random ids only make guessing harder.",
    },
  ],
  assignment: {
    title: "Design and migrate a booking platform schema",
    brief: "Design the database for a room-booking platform (organisations, rooms, users, bookings, payments) and write both the initial schema and a follow-up zero-downtime migration.",
    requirements: [
      "An ER description listing entities, relationships and cardinalities",
      "CREATE TABLE statements in 3NF with keys, NOT NULL, CHECK and foreign keys with deliberate ON DELETE actions",
      "Audit columns, soft delete for users with a partial unique index on email, and a price snapshot on bookings",
      "Indexes for: a room's bookings by time, a user's upcoming bookings, an organisation's unpaid payments",
      "A migration script that splits `users.name` into `first_name`/`last_name` using expand/contract with lock_timeout",
    ],
    acceptanceCriteria: [
      "Invalid data (end before start, unknown room, negative price, duplicate live email) is rejected by constraints, proven with test inserts",
      "Every foreign key used in joins has an index",
      "The migration never takes an ACCESS EXCLUSIVE lock for longer than a catalog-only change",
    ],
    stretchGoals: ["Prevent overlapping bookings with an exclusion constraint on tstzrange (requires btree_gist on a real server)", "Add row-level security by organisation"],
  },
  summary: [
    "Normalize along functional dependencies so constraints can enforce every fact once.",
    "Denormalize deliberately, with a single transactional owner and reconciliation checks; snapshots of historical values are correct design.",
    "Encode business rules as types and constraints; choose keys, tenancy and soft-delete patterns consciously.",
    "Evolve live schemas with expand/contract, lock_timeout, NOT VALID and CONCURRENTLY.",
  ],
};

export default databaseDesign;
