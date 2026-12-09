import type { Lesson, Module } from "@/types/content";

/** Shared fixture: a denormalised "spreadsheet" of order lines. */
const FLAT_ORDERS_SQL = `CREATE TABLE order_lines_flat (
  order_no       integer NOT NULL,
  order_date     date    NOT NULL,
  customer_email text    NOT NULL,
  customer_name  text    NOT NULL,
  customer_city  text    NOT NULL,
  product_sku    text    NOT NULL,
  product_name   text    NOT NULL,
  unit_price     numeric(10,2) NOT NULL,
  quantity       integer NOT NULL,
  PRIMARY KEY (order_no, product_sku)
);
INSERT INTO order_lines_flat VALUES
  (1001, '2025-01-05', 'ava@example.com',  'Ava Patel',  'London', 'KB-01',  'Keyboard',  129.00, 1),
  (1001, '2025-01-05', 'ava@example.com',  'Ava Patel',  'London', 'MS-02',  'Mouse',      39.50, 2),
  (1002, '2025-01-07', 'ben@example.com',  'Ben Carter', 'Leeds',  'MS-02',  'Mouse',      39.50, 1),
  (1003, '2025-01-09', 'ava@example.com',  'Ava Patel',  'Londn',  'LMP-03', 'Desk Lamp',  34.99, 1),
  (1004, '2025-01-10', 'cara@example.com', 'Cara Diaz',  'Madrid', 'KB-01',  'Keyboard',  119.00, 1),
  (1004, '2025-01-10', 'cara@example.com', 'Cara Diaz',  'Madrid', 'LMP-03', 'Desk Lamp',  34.99, 3);`;

/* -------------------------------------------------------------------------- */
/* Lesson 1: anomalies, functional dependencies, 1NF-3NF                       */
/* -------------------------------------------------------------------------- */

const normalFormsTo3nf: Lesson = {
  slug: "normal-forms-1nf-to-3nf",
  title: "Normalisation 1NF to 3NF: Anomalies and Functional Dependencies",
  level: "intermediate",
  minutes: 45,
  summary: "Understand update, insert and delete anomalies, reason with functional dependencies, and normalise a flat order spreadsheet step by step to third normal form.",
  objectives: [
    "Recognise insert, update and delete anomalies in a denormalised table",
    "Identify functional dependencies, candidate keys and prime attributes",
    "Apply 1NF, 2NF and 3NF to a realistic table",
    "Verify that a decomposition is lossless with SQL",
  ],
  keyConcepts: ["Update anomaly", "Insert anomaly", "Delete anomaly", "Functional dependency", "Candidate key", "Prime attribute", "1NF", "2NF", "3NF", "Lossless decomposition"],

  what: `**Normalisation** is a systematic way to structure tables so that **each fact is stored exactly once**. It is defined by a sequence of **normal forms**, each removing a specific kind of redundancy:

- **First normal form (1NF):** every column holds a single atomic value, there are no repeating groups, and every row is identifiable by a key.
- **Second normal form (2NF):** 1NF, and no non-key column depends on only *part* of a composite candidate key.
- **Third normal form (3NF):** 2NF, and no non-key column depends on another non-key column (no *transitive* dependency).

The rules are stated in terms of **functional dependencies** (FDs): \`A → B\` means "if two rows agree on A, they must agree on B". For example, \`customer_email → customer_city\`: one email always has one city. Normalising means splitting tables so that every FD's left side is a key of its table.`,

  why: `Redundant data causes **anomalies**, which are bugs built into the schema:

- **Update anomaly:** a customer's city is stored on every order line. Change it in one place and forget another, and the database now holds two contradictory "truths". (In this lesson's dataset, Ava lives in both *London* and *Londn*.)
- **Insert anomaly:** you cannot record a new product until somebody orders it, because product data only exists inside order lines.
- **Delete anomaly:** deleting the only order that contained the Desk Lamp also deletes the fact that the Desk Lamp exists and what it is called.

Normalised schemas make these bugs impossible rather than merely unlikely. They also tend to be smaller (no repeated text) and make writes simpler: an update touches exactly one row. The usual target for operational (OLTP) databases is **3NF or BCNF**, with deliberate, controlled denormalisation where measurement shows a need (lesson 3).`,

  how: `Normalising a table is a repeatable procedure:

1. **List the attributes and find the functional dependencies.** Ask domain questions: "Can one order have two dates?" (no → \`order_no → order_date\`). "Can one product have two names?" (no → \`sku → product_name\`). "Can the same product have different prices on different orders?" (yes → price depends on the *line*, not the product).
2. **Find the candidate keys:** minimal attribute sets that determine all others. For the flat order table: \`(order_no, product_sku)\`.
3. **1NF:** split multi-valued or repeating columns into rows.
4. **2NF:** move attributes that depend on *part* of the key into their own table (\`order_no → order_date\`, \`product_sku → product_name\`).
5. **3NF:** move attributes that depend on a non-key attribute into their own table (\`order_no → customer_email → customer_city\`).
6. **Check the decomposition is lossless:** joining the new tables back must reproduce exactly the original rows, no more and no fewer. A decomposition is lossless when the common columns of each split are a key of at least one side.`,

  subtopics: [
    {
      title: "Functional dependencies and keys",
      body: `A functional dependency \`X → Y\` is a **rule about the domain**, not something you can prove from sample data. Data can only *disprove* an FD: if two rows have the same email and different cities, \`email → city\` does not hold in that data (either the rule is wrong, or the data is dirty).

Vocabulary you need:

- A **superkey** is any set of attributes that determines all others. A **candidate key** is a minimal superkey.
- A **prime attribute** belongs to at least one candidate key; others are **non-prime**.
- An FD is **trivial** when Y is a subset of X (\`(a, b) → a\`).
- **Partial dependency:** a non-prime attribute depends on a *proper subset* of a candidate key (violates 2NF).
- **Transitive dependency:** \`key → X → Y\` with X not a key and Y non-prime (violates 3NF).

> [!TIP]
> A quick SQL test for whether an FD \`X → Y\` holds in existing data: \`SELECT X FROM t GROUP BY X HAVING count(DISTINCT Y) > 1\`. Any rows returned are violations.`,
      code: {
        language: "sql",
        code: `-- Does customer_email -> customer_city hold?
SELECT customer_email
FROM order_lines_flat
GROUP BY customer_email
HAVING count(DISTINCT customer_city) > 1;`,
      },
    },
    {
      title: "First normal form: atomic values and no repeating groups",
      body: `A table is in 1NF when:

- each column holds **one value** of its type (no lists, no "a, b, c" strings),
- there are no **repeating groups** (\`item1\`, \`item2\`, \`item3\` columns),
- rows are unique (there is a key).

"Atomic" is relative to how the data is *used*. A \`timestamptz\` is atomic even though it has parts, because you never update the month on its own. A \`text[]\` or \`jsonb\` column is acceptable when the application always reads and writes the value as a whole and never needs to constrain, join or individually update its elements (Module 4 discusses JSONB). As soon as you need "find orders containing product X" or a foreign key per element, the value is not atomic for your purposes and must become rows.`,
      code: {
        language: "sql",
        code: `-- Not 1NF: a repeating group
-- orders(id, item1_sku, item1_qty, item2_sku, item2_qty, item3_sku, item3_qty)

-- 1NF: one row per line
CREATE TABLE order_line (
  order_id bigint  NOT NULL,
  sku      text    NOT NULL,
  qty      integer NOT NULL,
  PRIMARY KEY (order_id, sku)
);`,
      },
    },
    {
      title: "Second normal form: no partial dependencies",
      body: `2NF only matters for tables with a **composite** candidate key. In \`order_lines_flat\` the key is \`(order_no, product_sku)\`, but:

- \`order_no → order_date, customer_email\` (depends on part of the key)
- \`product_sku → product_name\` (depends on the other part)

Every line of order 1001 repeats its date; every line containing KB-01 repeats "Keyboard". To reach 2NF, move each partial dependency into a table keyed by that part:

- \`sales_order(order_no PK, order_date, customer_email, customer_name, customer_city)\`
- \`product(sku PK, product_name)\`
- \`order_line(order_no, sku, unit_price, quantity)\` with key \`(order_no, sku)\`

Note that \`unit_price\` **stays** on the line: KB-01 sold for 129.00 on order 1001 and 119.00 on order 1004, so the price depends on the whole key (the price *at the time of sale*). A list price, if needed, would be a separate attribute of \`product\`.`,
    },
    {
      title: "Third normal form: no transitive dependencies",
      body: `After 2NF, \`sales_order\` still contains \`order_no → customer_email → customer_name, customer_city\`. Customer details depend on the order only *through* the email, so every order by Ava repeats her name and city, and the "Londn" typo is possible.

Move the transitive part into its own table:

- \`customer(email PK, name, city)\`
- \`sales_order(order_no PK, order_date, customer_email FK)\`

The common definition (Zaniolo's) is: for every non-trivial FD \`X → A\`, either **X is a superkey** or **A is a prime attribute**. The informal mnemonic: *every non-key attribute must provide a fact about the key, the whole key, and nothing but the key*.

In practice you would also give \`customer\` a surrogate key (Module 2) rather than keying it on email.`,
    },
    {
      title: "Lossless decomposition",
      body: `Splitting a table is only correct if you can **join the pieces back** and get exactly the original rows. A decomposition of R into R1 and R2 is lossless when the shared columns form a key of R1 or of R2 (Heath's theorem). Splitting on \`customer_email\`, which is the key of \`customer\`, is lossless.

A **lossy** split joins back to *extra*, spurious rows. For example, splitting \`order_lines_flat\` into \`(order_no, product_sku)\` and \`(product_sku, unit_price)\` loses which price belonged to which order: joining back pairs order 1001's keyboard with both 129.00 and 119.00.

You can test losslessness with \`EXCEPT\` in both directions, as the exercises in this lesson do.`,
    },
  ],

  syntax: {
    body: "The flat order table, normalised to 3NF:",
    code: {
      language: "sql",
      code: `CREATE TABLE customer (
  email text PRIMARY KEY,          -- customer_email -> name, city
  name  text NOT NULL,
  city  text NOT NULL
);
CREATE TABLE product (
  sku  text PRIMARY KEY,           -- sku -> name
  name text NOT NULL
);
CREATE TABLE sales_order (
  order_no       integer PRIMARY KEY,   -- order_no -> date, customer
  order_date     date NOT NULL,
  customer_email text NOT NULL REFERENCES customer(email)
);
CREATE TABLE order_line (
  order_no   integer NOT NULL REFERENCES sales_order(order_no),
  sku        text    NOT NULL REFERENCES product(sku),
  unit_price numeric(10,2) NOT NULL,     -- (order_no, sku) -> price, qty
  quantity   integer NOT NULL,
  PRIMARY KEY (order_no, sku)
);`,
    },
  },

  examples: [
    {
      id: "anomalies-demo",
      title: "Seeing the three anomalies",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `${FLAT_ORDERS_SQL}

-- Update anomaly: Ava appears with two different cities.
-- Delete anomaly: removing order 1002 would delete Ben entirely.
-- Insert anomaly: a new product cannot be stored without an order.
SELECT customer_email,
       count(*)                                         AS lines_repeating_customer,
       string_agg(DISTINCT customer_city, ' / ')        AS cities
FROM order_lines_flat
GROUP BY customer_email
ORDER BY customer_email;`,
      explanation: "Ava's details are repeated on three lines, and one of them was typed as \"Londn\": the update anomaly is already in the data. Ben's only appearance is order 1002, so deleting that order deletes everything we know about Ben (delete anomaly). There is no way to add a new product such as a webcam without inventing an order (insert anomaly).",
    },
    {
      id: "fd-check",
      title: "Testing functional dependencies against data",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `${FLAT_ORDERS_SQL}

SELECT 'product_sku -> product_name' AS fd,
       NOT EXISTS (SELECT 1 FROM order_lines_flat GROUP BY product_sku
                   HAVING count(DISTINCT product_name) > 1) AS holds
UNION ALL
SELECT 'product_sku -> unit_price',
       NOT EXISTS (SELECT 1 FROM order_lines_flat GROUP BY product_sku
                   HAVING count(DISTINCT unit_price) > 1)
UNION ALL
SELECT 'order_no -> customer_email',
       NOT EXISTS (SELECT 1 FROM order_lines_flat GROUP BY order_no
                   HAVING count(DISTINCT customer_email) > 1)
UNION ALL
SELECT 'customer_email -> customer_city',
       NOT EXISTS (SELECT 1 FROM order_lines_flat GROUP BY customer_email
                   HAVING count(DISTINCT customer_city) > 1);`,
      explanation: "`sku → name` and `order_no → customer_email` hold. `sku → unit_price` does not: the keyboard sold at two prices, which tells you price belongs on the order line. `email → city` fails because of the typo; here the domain rule is right and the *data* is wrong, which is exactly what normalisation prevents in future. Data can refute an FD but never prove one; the rule comes from the business.",
    },
    {
      id: "normalise-to-3nf",
      title: "Decomposing to 3NF and proving it is lossless",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `${FLAT_ORDERS_SQL}
UPDATE order_lines_flat SET customer_city = 'London' WHERE customer_email = 'ava@example.com';

DROP SCHEMA IF EXISTS norm CASCADE;  -- the playground only resets the public schema
CREATE SCHEMA norm;
CREATE TABLE norm.customer    (email text PRIMARY KEY, name text NOT NULL, city text NOT NULL);
CREATE TABLE norm.product     (sku text PRIMARY KEY, name text NOT NULL);
CREATE TABLE norm.sales_order (order_no integer PRIMARY KEY, order_date date NOT NULL,
                               customer_email text NOT NULL REFERENCES norm.customer(email));
CREATE TABLE norm.order_line  (order_no integer NOT NULL REFERENCES norm.sales_order(order_no),
                               sku text NOT NULL REFERENCES norm.product(sku),
                               unit_price numeric(10,2) NOT NULL, quantity integer NOT NULL,
                               PRIMARY KEY (order_no, sku));

INSERT INTO norm.customer    SELECT DISTINCT customer_email, customer_name, customer_city FROM order_lines_flat;
INSERT INTO norm.product     SELECT DISTINCT product_sku, product_name FROM order_lines_flat;
INSERT INTO norm.sales_order SELECT DISTINCT order_no, order_date, customer_email FROM order_lines_flat;
INSERT INTO norm.order_line  SELECT order_no, product_sku, unit_price, quantity FROM order_lines_flat;

-- Join back and compare in both directions.
WITH rejoined AS (
  SELECT o.order_no, o.order_date, c.email, c.name, c.city, p.sku, p.name AS product_name, l.unit_price, l.quantity
  FROM norm.order_line l
  JOIN norm.sales_order o USING (order_no)
  JOIN norm.customer c ON c.email = o.customer_email
  JOIN norm.product p  ON p.sku = l.sku
)
SELECT (SELECT count(*) FROM norm.customer) AS customers,
       (SELECT count(*) FROM norm.product)  AS products,
       (SELECT count(*) FROM (SELECT * FROM order_lines_flat EXCEPT SELECT * FROM rejoined) a) AS missing_rows,
       (SELECT count(*) FROM (SELECT * FROM rejoined EXCEPT SELECT * FROM order_lines_flat) b) AS spurious_rows;`,
      explanation: "After fixing the typo, each fact lands in exactly one table: 3 customers, 3 products, 4 orders, 6 lines. Joining back yields zero missing and zero spurious rows, so the decomposition is lossless. If the typo had not been fixed, `INSERT INTO norm.customer` would fail with a primary key violation, because the FD `email → city` is now enforced by the key.",
    },
    {
      id: "insert-without-order",
      title: "Real-world: the anomalies are gone",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `-- In the normalised course dataset, products exist independently of orders.
INSERT INTO products (id, name, category_id, price, stock)
VALUES (16, 'Webcam HD', 2, 69.00, 25);          -- no insert anomaly

UPDATE customers SET city = 'Cambridge' WHERE id = 1;  -- one row, no update anomaly

DELETE FROM order_items WHERE order_id = 2;
DELETE FROM orders WHERE id = 2;                 -- Ben still exists: no delete anomaly

SELECT (SELECT count(*) FROM products WHERE name = 'Webcam HD') AS webcam_rows,
       (SELECT count(DISTINCT city) FROM customers WHERE id = 1) AS ava_cities,
       (SELECT count(*) FROM customers WHERE id = 2)             AS ben_rows;`,
      explanation: "Each of the three anomalies from the first example is now impossible: products, customers and orders have independent lifecycles, and every fact is updated in exactly one row. This is the practical payoff of 3NF.",
    },
  ],

  internals: `### What normalisation means for storage and queries

- **Row size.** Every PostgreSQL heap tuple carries a ~23-byte header plus alignment padding. Repeating a 30-byte customer name and city on millions of order lines costs real storage and, more importantly, cache: fewer rows fit per 8 KB page, so scans and index lookups touch more pages.
- **Write amplification.** Under MVCC, an \`UPDATE\` writes a **new row version** and (unless it is a HOT update) new index entries. Changing a customer's city in a denormalised table rewrites every order line that repeats it; in 3NF it rewrites one row.
- **Join cost.** Normalised reads need joins. PostgreSQL joins small-to-medium result sets very efficiently (nested loops over indexes, hash joins), so for OLTP queries that fetch tens or hundreds of rows, joins are rarely the bottleneck. Large analytical scans are where denormalised shapes (star schemas, read models) pay off.

### Normal forms are about dependencies, not table count

A table with 40 columns can be perfectly in BCNF if every column depends on the key; a two-column table can violate 2NF. The number of tables is a consequence, not a goal.

> [!NOTE]
> Codd introduced 1NF in 1970 and 2NF/3NF in 1971; Boyce and Codd defined BCNF in 1974. The theory predates SQL products, which is why textbook definitions use the words *relation*, *tuple* and *attribute* for table, row and column.`,

  mistakes: [
    {
      title: "Treating sample data as proof of a dependency",
      explanation: "Five rows where every SKU has one price do not prove `sku → price`. Ask the domain expert: \"Can the same product ever sell at different prices?\" Discounts, currencies and price changes usually mean yes.",
    },
    {
      title: "Moving per-transaction facts into master data",
      explanation: "Normalising `unit_price` into `products` loses historical prices: changing today's price would silently change last year's invoices. The price paid is a fact about the order line.",
      wrong: { language: "sql", code: `-- total computed from the *current* product price
SELECT sum(l.quantity * p.price) FROM order_line l JOIN product p USING (sku);` },
      right: { language: "sql", code: `-- the line stores the price at the time of sale
SELECT sum(l.quantity * l.unit_price) FROM order_line l;` },
    },
    {
      title: "Lossy decompositions",
      explanation: "Splitting a table on columns that are not a key of either piece produces spurious rows when joined back. Always split on a key, and verify with EXCEPT queries.",
    },
    {
      title: "Normalising snapshots that must not change",
      explanation: "An invoice must show the billing address as it was when issued. Storing only a reference to the customer's *current* address is over-normalisation; copy the address onto the invoice as a deliberate snapshot.",
    },
  ],

  bestPractices: [
    "Normalise operational schemas to at least 3NF by default, and denormalise only with a measured reason.",
    "Write functional dependencies down as domain rules, confirmed with domain experts, not inferred from samples.",
    "Distinguish master data (current facts) from transactional snapshots (facts as of a moment) such as prices and addresses on orders.",
    "Use `GROUP BY ... HAVING count(DISTINCT ...) > 1` to detect FD violations when cleaning legacy data.",
    "After a decomposition, prove it lossless with EXCEPT queries in both directions before dropping the old table.",
  ],

  interview: [
    {
      question: "Explain 1NF, 2NF and 3NF in one sentence each.",
      answer: "1NF: atomic values, no repeating groups, rows identified by a key. 2NF: no non-key attribute depends on only part of a composite candidate key. 3NF: no non-key attribute depends on another non-key attribute; every non-key fact is about the key, the whole key and nothing but the key.",
      level: "beginner",
    },
    {
      question: "What are update, insert and delete anomalies? Give an example.",
      answer: "They are consequences of storing a fact redundantly or only alongside another fact. Storing customer address on every order line causes update anomalies (change one copy, others are stale), insert anomalies (cannot store a customer with no orders) and delete anomalies (deleting their last order deletes the customer). Normalisation removes them by giving each fact one home.",
      level: "intermediate",
    },
    {
      question: "How do you know a decomposition is lossless?",
      answer: "The columns shared by the two parts must be a key (superkey) of at least one part (Heath's theorem); then the natural join of the parts reproduces exactly the original relation. Practically, join the new tables back and compare to the original with EXCEPT in both directions.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "find-fd-violations",
      title: "Find update anomalies in legacy data",
      difficulty: "easy",
      language: "sql",
      prompt: `The starter creates \`order_lines_flat\`, a legacy table that repeats customer data on every line. The business rule is \`customer_email → customer_city\`.

Return each email that violates the rule, with column \`email\` and column \`cities\`: the distinct cities found for it, sorted alphabetically and joined with \`', '\`.`,
      requirements: ["Group by customer_email", "Keep only groups with more than one distinct city", "Aggregate the distinct cities in alphabetical order"],
      starter: `${FLAT_ORDERS_SQL}

SELECT customer_email AS email, min(customer_city) AS cities
FROM order_lines_flat
GROUP BY customer_email;`,
      hints: [
        "A dependency is violated when one email maps to more than one city.",
        "Use `HAVING count(DISTINCT customer_city) > 1`.",
        "`string_agg(DISTINCT customer_city, ', ' ORDER BY customer_city)` builds the list.",
      ],
      tests: [
        { description: "only Ava violates email → city", expected: [{ email: "ava@example.com", cities: "Londn, London" }] },
        { description: "cities are sorted alphabetically", hidden: true, orderMatters: true, expected: [{ email: "ava@example.com", cities: "Londn, London" }] },
      ],
      solution: `${FLAT_ORDERS_SQL}

SELECT customer_email AS email,
       string_agg(DISTINCT customer_city, ', ' ORDER BY customer_city) AS cities
FROM order_lines_flat
GROUP BY customer_email
HAVING count(DISTINCT customer_city) > 1;`,
      explanation: "Grouping by the left side of the dependency and counting distinct right-side values finds every key that maps to more than one value. This query is the standard first step when migrating a legacy flat table: violations must be cleaned before the normalised tables (with their primary keys) can be loaded.",
    },
    {
      kind: "code",
      id: "decompose-flat-orders",
      title: "Normalise the flat order table to 3NF",
      difficulty: "medium",
      language: "sql",
      prompt: `Decompose \`order_lines_flat\` (the typo is already fixed in the starter) into four tables in schema \`norm\`:

- \`norm.customer(email PK, name, city)\`
- \`norm.product(sku PK, name)\`
- \`norm.sales_order(order_no PK, order_date, customer_email FK → norm.customer)\`
- \`norm.order_line(order_no FK, sku FK, unit_price, quantity, PK (order_no, sku))\`

Load them from the flat table with \`INSERT ... SELECT\`. Keep the final query, which counts rows and checks that joining back reproduces the flat table exactly.`,
      requirements: ["Create the four tables with the given keys", "Populate them with INSERT ... SELECT (DISTINCT where needed)", "unit_price stays on the order line", "Keep the final verification query"],
      starter: `${FLAT_ORDERS_SQL}
UPDATE order_lines_flat SET customer_city = 'London' WHERE customer_email = 'ava@example.com';

DROP SCHEMA IF EXISTS norm CASCADE;  -- the playground only resets the public schema
CREATE SCHEMA norm;
-- create and populate norm.customer, norm.product, norm.sales_order, norm.order_line

SELECT (SELECT count(*) FROM norm.customer)    AS customers,
       (SELECT count(*) FROM norm.product)     AS products,
       (SELECT count(*) FROM norm.sales_order) AS orders,
       (SELECT count(*) FROM norm.order_line)  AS lines,
       NOT EXISTS (
         SELECT order_no, order_date, customer_email, customer_name, customer_city,
                product_sku, product_name, unit_price, quantity
         FROM order_lines_flat
         EXCEPT
         SELECT o.order_no, o.order_date, c.email, c.name, c.city, p.sku, p.name, l.unit_price, l.quantity
         FROM norm.order_line l
         JOIN norm.sales_order o USING (order_no)
         JOIN norm.customer c ON c.email = o.customer_email
         JOIN norm.product p  ON p.sku = l.sku
       ) AS lossless;`,
      hints: [
        "Create parents before children so the foreign keys resolve.",
        "`INSERT INTO norm.customer SELECT DISTINCT customer_email, customer_name, customer_city FROM order_lines_flat;`",
        "Order lines need no DISTINCT: each flat row is one line.",
      ],
      tests: [
        { description: "3 customers, 3 products, 4 orders, 6 lines, lossless", expected: [{ customers: 3, products: 3, orders: 4, lines: 6, lossless: true }] },
        { description: "the join reproduces every original row", hidden: true, expected: [{ customers: 3, products: 3, orders: 4, lines: 6, lossless: true }] },
      ],
      solution: `${FLAT_ORDERS_SQL}
UPDATE order_lines_flat SET customer_city = 'London' WHERE customer_email = 'ava@example.com';

DROP SCHEMA IF EXISTS norm CASCADE;  -- the playground only resets the public schema
CREATE SCHEMA norm;
CREATE TABLE norm.customer (
  email text PRIMARY KEY,
  name  text NOT NULL,
  city  text NOT NULL
);
CREATE TABLE norm.product (
  sku  text PRIMARY KEY,
  name text NOT NULL
);
CREATE TABLE norm.sales_order (
  order_no       integer PRIMARY KEY,
  order_date     date NOT NULL,
  customer_email text NOT NULL REFERENCES norm.customer(email)
);
CREATE TABLE norm.order_line (
  order_no   integer NOT NULL REFERENCES norm.sales_order(order_no),
  sku        text    NOT NULL REFERENCES norm.product(sku),
  unit_price numeric(10,2) NOT NULL,
  quantity   integer NOT NULL,
  PRIMARY KEY (order_no, sku)
);

INSERT INTO norm.customer    SELECT DISTINCT customer_email, customer_name, customer_city FROM order_lines_flat;
INSERT INTO norm.product     SELECT DISTINCT product_sku, product_name FROM order_lines_flat;
INSERT INTO norm.sales_order SELECT DISTINCT order_no, order_date, customer_email FROM order_lines_flat;
INSERT INTO norm.order_line  SELECT order_no, product_sku, unit_price, quantity FROM order_lines_flat;

SELECT (SELECT count(*) FROM norm.customer)    AS customers,
       (SELECT count(*) FROM norm.product)     AS products,
       (SELECT count(*) FROM norm.sales_order) AS orders,
       (SELECT count(*) FROM norm.order_line)  AS lines,
       NOT EXISTS (
         SELECT order_no, order_date, customer_email, customer_name, customer_city,
                product_sku, product_name, unit_price, quantity
         FROM order_lines_flat
         EXCEPT
         SELECT o.order_no, o.order_date, c.email, c.name, c.city, p.sku, p.name, l.unit_price, l.quantity
         FROM norm.order_line l
         JOIN norm.sales_order o USING (order_no)
         JOIN norm.customer c ON c.email = o.customer_email
         JOIN norm.product p  ON p.sku = l.sku
       ) AS lossless;`,
      explanation: "Each table is keyed by the left side of one group of dependencies: email → name, city; sku → name; order_no → date, customer; (order_no, sku) → price, quantity. Every split is on a key, so the join reconstructs the original rows. The primary keys now *enforce* the dependencies, so the Londn/London anomaly can never reappear.",
    },
    {
      kind: "self-check",
      id: "normalise-timesheets",
      title: "Normalise a timesheet spreadsheet",
      difficulty: "medium",
      language: "text",
      prompt: `A consultancy tracks hours in one sheet with columns:

\`employee_id, employee_name, department, department_manager, project_code, project_name, client_name, client_country, week_start, hours\`

Rules: an employee belongs to one department; a department has one manager; a project belongs to one client; a client has one country; hours are logged per employee, project and week.

List the functional dependencies, the candidate key, the 2NF and 3NF violations, and the final 3NF tables.`,
      requirements: ["List every FD", "Name the candidate key", "Classify each violation as partial or transitive", "Give the final tables with keys"],
      hints: [
        "Hours depend on (employee_id, project_code, week_start).",
        "employee_id → name, department is a partial dependency; department → manager is transitive.",
        "project_code → client_name → client_country is another chain.",
      ],
      checklist: [
        "Candidate key: (employee_id, project_code, week_start)",
        "Partial dependencies: employee_id → employee_name, department; project_code → project_name, client_name",
        "Transitive dependencies: department → department_manager; client_name → client_country",
        "Final tables: employee, department, project, client, timesheet_entry (each with its key)",
      ],
      solution: `FDs:
  employee_id -> employee_name, department
  department -> department_manager
  project_code -> project_name, client_name
  client_name -> client_country
  (employee_id, project_code, week_start) -> hours
Candidate key: (employee_id, project_code, week_start)

2NF violations (partial): employee_id -> ...; project_code -> ...
3NF violations (transitive): department -> department_manager; client_name -> client_country

3NF tables:
  department(name PK, manager_employee_id FK)
  employee(id PK, name, department FK)
  client(name PK, country)          -- or surrogate id + name UNIQUE
  project(code PK, name, client FK)
  timesheet_entry(employee_id FK, project_code FK, week_start, hours,
                  PRIMARY KEY (employee_id, project_code, week_start))`,
      explanation: "Removing partial dependencies gives employee and project their own tables (2NF); removing transitive dependencies splits out department and client (3NF). The remaining timesheet table contains only the fact that truly depends on the full key: hours.",
    },
  ],

  quiz: [
    {
      id: "q-anomaly",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Product names are stored only on order lines. A new product cannot be added until someone orders it. Which anomaly is this?",
      options: ["Update anomaly", "Insert anomaly", "Delete anomaly", "Phantom read"],
      answer: 1,
      explanation: "You cannot insert one fact (a product exists) without another (an order line).",
    },
    {
      id: "q-2nf",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A table `enrolment(student_id, course_id, course_title, grade)` has key `(student_id, course_id)`. Which normal form does it violate first?",
      options: ["1NF", "2NF", "3NF", "None"],
      answer: 1,
      explanation: "`course_id → course_title` is a partial dependency on part of the composite key, which violates 2NF.",
    },
    {
      id: "q-3nf",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "`employee(id PK, name, dept_id, dept_name)`: what is wrong?",
      options: ["Nothing", "A partial dependency", "A transitive dependency id → dept_id → dept_name", "It is not in 1NF"],
      answer: 2,
      explanation: "dept_name depends on dept_id, a non-key attribute, so it depends on the key only transitively (3NF violation).",
    },
    {
      id: "q-fd-data",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "If every row in a table satisfies `sku → price`, the functional dependency is proven to hold.",
      answer: false,
      explanation: "Data can only disprove an FD. Whether it holds is a business rule: future rows may legitimately differ.",
    },
    {
      id: "q-lossless",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "When is splitting R into R1 and R2 guaranteed lossless?",
      options: [
        "When R1 and R2 have the same number of columns",
        "When the common columns are a key of R1 or of R2",
        "When both have surrogate keys",
        "Whenever the split follows foreign keys",
      ],
      answer: 1,
      explanation: "Heath's theorem: if the shared attributes functionally determine all attributes of one side, the natural join reproduces R exactly.",
    },
  ],

  recap: [
    "Redundancy causes update, insert and delete anomalies.",
    "Functional dependencies are domain rules; data can refute them but never prove them.",
    "1NF: atomic values, no repeating groups. 2NF: no partial dependencies. 3NF: no transitive dependencies.",
    "Facts about a transaction (price paid, address shipped to) belong to the transaction, not to master data.",
    "Decompose on keys and verify losslessness by joining back with EXCEPT.",
  ],

  flashcards: [
    { id: "fc-fd", kind: "definition", front: "Functional dependency `X → Y`?", back: "Any two rows that agree on X must agree on Y." },
    { id: "fc-2nf", kind: "concept", front: "What does 2NF remove?", back: "Partial dependencies: non-key attributes depending on part of a composite candidate key." },
    { id: "fc-3nf", kind: "concept", front: "What does 3NF remove?", back: "Transitive dependencies: non-key attributes depending on other non-key attributes." },
    { id: "fc-fdcheck", kind: "syntax", front: "SQL to find violations of `a → b`?", back: "`SELECT a FROM t GROUP BY a HAVING count(DISTINCT b) > 1;`" },
    { id: "fc-price", kind: "mistake", front: "Why keep `unit_price` on order lines?", back: "It is the price at the time of sale; the product's current price changes over time." },
  ],

  references: [
    { label: "PostgreSQL: Data Definition", url: "https://www.postgresql.org/docs/current/ddl.html" },
    { label: "PostgreSQL: Combining Queries (EXCEPT)", url: "https://www.postgresql.org/docs/current/queries-union.html" },
    { label: "Wikipedia: Database normalization (with history and formal definitions)", url: "https://en.wikipedia.org/wiki/Database_normalization" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: BCNF and higher normal forms                                      */
/* -------------------------------------------------------------------------- */

const bcnfAndBeyond: Lesson = {
  slug: "bcnf-and-higher-normal-forms",
  title: "BCNF, 4NF and the Limits of Normalisation",
  level: "advanced",
  minutes: 35,
  summary: "Go beyond 3NF: Boyce-Codd normal form for overlapping candidate keys, fourth normal form for independent multi-valued facts, and the trade-off between BCNF and dependency preservation.",
  objectives: [
    "Explain the difference between 3NF and BCNF with an example",
    "Decompose a relation into BCNF and recognise when dependencies are lost",
    "Identify multivalued dependencies and apply 4NF",
    "Decide pragmatically how far to normalise",
  ],
  keyConcepts: ["BCNF", "Overlapping candidate keys", "Dependency preservation", "Multivalued dependency", "4NF", "5NF / join dependency"],

  what: `**Boyce-Codd normal form (BCNF)** strengthens 3NF: for **every** non-trivial functional dependency \`X → Y\`, **X must be a superkey**. 3NF allows an exception when Y is a prime attribute (part of some candidate key); BCNF does not.

The difference only shows up in tables with **several overlapping composite candidate keys**, which is rare but does happen in scheduling, allocation and assignment problems.

**Fourth normal form (4NF)** deals with a different kind of redundancy: **multivalued dependencies** (MVDs). \`A ↠ B\` means "the set of B values for an A is independent of the other columns". Storing two independent multi-valued facts about the same entity in one table forces a cross product of rows.

**Fifth normal form (5NF)** handles *join dependencies*: tables that can only be reconstructed by joining three or more projections. It is mostly of theoretical interest.`,

  why: `Most schemas that reach 3NF are already in BCNF, so why learn it?

- **Assignment tables** ("which tutor teaches which student in which subject", "which pilot flies which aircraft type on which route") often have overlapping keys and real 3NF-but-not-BCNF anomalies: a tutor's subject is repeated for every student.
- **Independent lists** stored together (an employee's skills *and* languages in one table) cause 4NF anomalies: adding one language requires inserting a row per skill.
- In interviews and design reviews, knowing *why* you stop at 3NF in a specific case (dependency preservation) shows real understanding rather than rule-following.`,

  how: `**BCNF decomposition algorithm:** find an FD \`X → Y\` where X is not a superkey; split the table into \`(X ∪ Y)\` and \`(R − Y)\`; repeat on each part. Each split is lossless because X is a key of the first part.

**The catch:** a BCNF decomposition is always lossless but **not always dependency-preserving**. Some FD may end up spanning two tables, so no single table's key can enforce it anymore. 3NF, by contrast, can always be reached with a lossless **and** dependency-preserving decomposition. That is the pragmatic reason many designs stop at 3NF in the rare cases where they differ.

**4NF decomposition:** if \`A ↠ B\` and \`A ↠ C\` are independent, split \`(A, B, C)\` into \`(A, B)\` and \`(A, C)\`.`,

  subtopics: [
    {
      title: "The classic 3NF-but-not-BCNF example",
      body: `Consider \`tutoring(student, subject, tutor)\` with rules:

- Each student has one tutor per subject: \`(student, subject) → tutor\`.
- Each tutor teaches exactly one subject: \`tutor → subject\`.
- A subject may have several tutors.

Candidate keys: \`(student, subject)\` and \`(student, tutor)\`. All three attributes are prime, so the table is in **3NF** (every FD's right side is prime). But \`tutor → subject\` has a left side that is **not a superkey**, so it is **not in BCNF**.

The anomaly: "Dr Gray teaches Maths" is repeated for every student of Dr Gray. Change Dr Gray's subject and you must update many rows; a tutor with no students cannot be recorded at all.

**BCNF decomposition:** \`tutor(tutor PK, subject)\` and \`tutor_student(tutor, student)\`. Now each fact is stored once. However, the rule "one tutor per student per subject" now spans both tables and is no longer enforceable by a key; it needs a trigger or must be checked in the application.`,
    },
    {
      title: "Dependency preservation vs BCNF",
      body: `A decomposition **preserves dependencies** if every original FD can be checked within a single resulting table (or derived from FDs that can). This matters because PostgreSQL enforces FDs through **keys and unique constraints on one table**.

When BCNF would lose a dependency, you have options:

1. Stay in **3NF** and accept the controlled redundancy (the original table enforces both rules with its keys).
2. Go to **BCNF** and enforce the lost FD another way: a trigger, a materialised check, or a composite foreign key trick.
3. Keep **both**: BCNF tables plus a constraint that references them (for example, \`tutor_student\` carries \`subject\` too, with a composite FK \`(tutor, subject) → tutor(tutor, subject)\` and \`UNIQUE (student, subject)\`). This reintroduces a little redundancy that is *guarded* by the FK, so it cannot drift.

Option 3 is a useful general technique: redundancy is only dangerous when nothing keeps the copies consistent.`,
      code: {
        language: "sql",
        code: `CREATE TABLE tutor (
  tutor   text PRIMARY KEY,
  subject text NOT NULL,
  UNIQUE (tutor, subject)               -- target for the composite FK
);
CREATE TABLE tutor_student (
  student text NOT NULL,
  tutor   text NOT NULL,
  subject text NOT NULL,
  FOREIGN KEY (tutor, subject) REFERENCES tutor (tutor, subject) ON UPDATE CASCADE,
  PRIMARY KEY (student, tutor),
  UNIQUE (student, subject)             -- one tutor per student per subject
);`,
      },
    },
    {
      title: "Multivalued dependencies and 4NF",
      body: `Suppose employees have a set of **skills** and, independently, a set of **languages**, stored as \`employee_profile(employee, skill, language)\`. To record that Ana has skills {SQL, Go} and languages {English, Spanish} you need all four combinations, because otherwise a query could wrongly conclude "Ana's Go skill only goes with English".

This is a **multivalued dependency**: \`employee ↠ skill\` and \`employee ↠ language\`. The key is all three columns, so the table is in BCNF, yet it is massively redundant: adding a third language means inserting one row *per skill*.

**4NF** requires that every non-trivial MVD has a superkey on its left. The fix is to split independent facts: \`employee_skill(employee, skill)\` and \`employee_language(employee, language)\`.

If skills and languages were **not** independent (a translator certified for a language *in* a domain), the three-column table would be correct.`,
    },
    {
      title: "5NF and where to stop",
      body: `**5NF** (project-join normal form) addresses tables that cannot be split into two without loss but *can* be split into three. The textbook case is \`(supplier, part, project)\` with the rule "if a supplier supplies a part, and the part is used in a project, and the supplier supplies that project, then the supplier supplies that part to that project". Such cyclic rules are rare in practice.

A sensible practical target:

- **OLTP schemas:** BCNF where it is dependency-preserving, otherwise 3NF plus guarded redundancy; check for 4NF problems whenever a table combines two independent lists.
- **Analytics/reporting:** deliberately denormalised (star schemas, wide tables) with the normalised OLTP schema as the source of truth (next lesson).

Newer forms (6NF, used for temporal data and some data-vault designs) decompose every attribute into its own table; useful in niche systems, not as a default.`,
    },
  ],

  syntax: {
    body: "BCNF and 4NF decompositions of the two lesson examples:",
    code: {
      language: "sql",
      code: `-- BCNF: tutor -> subject gets its own table
CREATE TABLE tutor         (tutor text PRIMARY KEY, subject text NOT NULL);
CREATE TABLE tutor_student (tutor text NOT NULL REFERENCES tutor(tutor),
                            student text NOT NULL,
                            PRIMARY KEY (tutor, student));

-- 4NF: independent multi-valued facts in separate tables
CREATE TABLE employee_skill    (employee_id bigint NOT NULL, skill text NOT NULL,
                                PRIMARY KEY (employee_id, skill));
CREATE TABLE employee_language (employee_id bigint NOT NULL, language text NOT NULL,
                                PRIMARY KEY (employee_id, language));`,
    },
  },

  examples: [
    {
      id: "bcnf-anomaly",
      title: "A 3NF table with a BCNF anomaly",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE tutoring (
  student text NOT NULL,
  subject text NOT NULL,
  tutor   text NOT NULL,
  PRIMARY KEY (student, subject)
);
INSERT INTO tutoring VALUES
  ('Ana', 'Maths',   'Dr Gray'),
  ('Ana', 'Physics', 'Dr Hale'),
  ('Bo',  'Maths',   'Dr Gray'),
  ('Bo',  'Physics', 'Dr Ives'),
  ('Cy',  'Maths',   'Dr Jones');

-- The fact "tutor teaches subject" is repeated per student:
SELECT tutor, subject, count(*) AS times_stored
FROM tutoring
GROUP BY tutor, subject
ORDER BY times_stored DESC, tutor;`,
      explanation: "\"Dr Gray teaches Maths\" is stored twice, once per student. Nothing stops a future row `('Di', 'Physics', 'Dr Gray')`, which would contradict `tutor → subject`; the table's key `(student, subject)` does not enforce that rule. Every attribute is prime, so the table is in 3NF, but `tutor` is a determinant that is not a superkey: a BCNF violation.",
    },
    {
      id: "bcnf-decompose",
      title: "Decomposing to BCNF and checking losslessness",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE tutoring (student text, subject text, tutor text, PRIMARY KEY (student, subject));
INSERT INTO tutoring VALUES
  ('Ana','Maths','Dr Gray'), ('Ana','Physics','Dr Hale'), ('Bo','Maths','Dr Gray'),
  ('Bo','Physics','Dr Ives'), ('Cy','Maths','Dr Jones');

CREATE TABLE tutor (tutor text PRIMARY KEY, subject text NOT NULL);
CREATE TABLE tutor_student (
  tutor   text NOT NULL REFERENCES tutor(tutor),
  student text NOT NULL,
  PRIMARY KEY (tutor, student)
);
INSERT INTO tutor SELECT DISTINCT tutor, subject FROM tutoring;
INSERT INTO tutor_student SELECT tutor, student FROM tutoring;

-- Now a tutor with no students can exist...
INSERT INTO tutor VALUES ('Dr King', 'Chemistry');

-- ...and the join reproduces the original rows exactly.
SELECT count(*) AS rejoined_rows,
       count(*) FILTER (WHERE (ts.student, t.subject, t.tutor) IN
                        (SELECT student, subject, tutor FROM tutoring)) AS matching_rows
FROM tutor_student ts JOIN tutor t USING (tutor);`,
      explanation: "The split is on `tutor`, which is the key of the `tutor` table, so it is lossless: 5 rows come back and all 5 match the original. Each tutor's subject is stored once, and a tutor without students (Dr King) can be recorded. What was lost: no key now prevents a student having two Maths tutors; see the subtopic on dependency preservation for a guarded fix.",
    },
    {
      id: "fourth-nf",
      title: "4NF: independent lists cause a cross product",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `-- Not 4NF: skills and languages are independent facts about an employee
CREATE TABLE employee_profile (
  employee text, skill text, language text,
  PRIMARY KEY (employee, skill, language)
);
INSERT INTO employee_profile
SELECT 'Ana', s, l
FROM unnest(ARRAY['SQL', 'Go', 'Rust']) AS s,
     unnest(ARRAY['English', 'Spanish']) AS l;

-- 4NF: one table per independent multi-valued fact
CREATE TABLE employee_skill    AS SELECT DISTINCT employee, skill    FROM employee_profile;
CREATE TABLE employee_language AS SELECT DISTINCT employee, language FROM employee_profile;

SELECT (SELECT count(*) FROM employee_profile)  AS rows_not_4nf,
       (SELECT count(*) FROM employee_skill)
     + (SELECT count(*) FROM employee_language) AS rows_4nf;`,
      explanation: "Three skills × two languages force six rows in the combined table, and adding a third language would need three more inserts. The 4NF design stores five rows and grows additively (one row per new fact). The combined table is in BCNF (its only key is all columns), which shows that 4NF catches a redundancy BCNF cannot see.",
    },
    {
      id: "guarded-redundancy",
      title: "Real-world: BCNF plus a guarded copy to keep both rules",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE; END $$;

CREATE TABLE tutor (
  tutor   text PRIMARY KEY,
  subject text NOT NULL,
  UNIQUE (tutor, subject)
);
CREATE TABLE tutor_student (
  student text NOT NULL,
  tutor   text NOT NULL,
  subject text NOT NULL,
  FOREIGN KEY (tutor, subject) REFERENCES tutor (tutor, subject) ON UPDATE CASCADE,
  PRIMARY KEY (student, tutor),
  UNIQUE (student, subject)
);
INSERT INTO tutor VALUES ('Dr Gray', 'Maths'), ('Dr Lee', 'Maths'), ('Dr Hale', 'Physics');
INSERT INTO tutor_student VALUES ('Ana', 'Dr Gray', 'Maths');

SELECT try_sql($q$INSERT INTO tutor_student VALUES ('Ana', 'Dr Hale', 'Physics')$q$) AS second_subject,
       try_sql($q$INSERT INTO tutor_student VALUES ('Ana', 'Dr Lee', 'Maths')$q$)   AS second_maths_tutor,
       try_sql($q$INSERT INTO tutor_student VALUES ('Bo', 'Dr Gray', 'Physics')$q$) AS wrong_subject;`,
      explanation: "`subject` is copied into `tutor_student`, but the composite foreign key guarantees the copy always matches the tutor's subject (`ON UPDATE CASCADE` propagates changes). `UNIQUE (student, subject)` restores the rule lost in the plain BCNF split: Ana cannot get a second Maths tutor (`23505`), and Bo cannot be assigned Dr Gray for Physics (`23503`). Redundancy guarded by a constraint is safe redundancy.",
    },
  ],

  internals: `### Why PostgreSQL cares about keys, not normal forms

PostgreSQL has no concept of functional dependencies in general; it enforces exactly the dependencies expressed as **PRIMARY KEY / UNIQUE constraints** (X is a key → X determines every column of that table) and, across tables, **foreign keys**. Normal forms are a design-time discipline for making sure every real-world FD corresponds to some key, so the engine can enforce it.

The planner does use one form of FD knowledge: since PostgreSQL 9.1, if you \`GROUP BY\` a table's primary key you may select its other columns without listing them, because the engine knows the key determines them. This is why \`GROUP BY p.id\` lets you select \`p.name\`.

### Extended statistics and real-world FDs

\`CREATE STATISTICS ... (dependencies)\` (PostgreSQL 10+) lets the planner learn *soft* functional dependencies between columns (for example \`city → country\`) to improve row estimates for queries filtering on both. It is purely an optimiser hint: nothing is enforced. Its existence is a reminder that denormalised tables often contain FDs that the database knows nothing about unless you tell it.`,

  mistakes: [
    {
      title: "Assuming 3NF and BCNF are always the same",
      explanation: "They differ when candidate keys overlap. Assignment tables with rules like 'each X handles exactly one Y' are the usual suspects; check for determinants that are not keys.",
    },
    {
      title: "Combining independent multi-valued facts in one table",
      explanation: "Storing skills and languages (or sizes and colours available) in one table forces a cross product and makes inserts/deletes error-prone.",
      wrong: { language: "sql", code: `CREATE TABLE product_options (product_id bigint, size text, colour text,
  PRIMARY KEY (product_id, size, colour));  -- every size x colour combination` },
      right: { language: "sql", code: `CREATE TABLE product_size   (product_id bigint, size text,   PRIMARY KEY (product_id, size));
CREATE TABLE product_colour (product_id bigint, colour text, PRIMARY KEY (product_id, colour));
-- (use a combined table only if not every combination exists: that is a real fact)` },
    },
    {
      title: "Chasing higher normal forms without checking enforceability",
      explanation: "A BCNF design that silently drops a business rule is worse than a 3NF design that enforces it. Always check which FDs remain enforceable after decomposition.",
    },
  ],

  bestPractices: [
    "Look for determinants that are not keys: they signal BCNF violations even in 3NF tables.",
    "Before decomposing to BCNF, list which FDs would no longer be enforceable by a single table's key.",
    "Use composite foreign keys to guard intentional redundancy so copies can never drift.",
    "Split independent multi-valued facts into separate tables (4NF), unless combinations are meaningful facts.",
    "Treat 5NF and 6NF as specialised tools, not default targets.",
  ],

  interview: [
    {
      question: "What is the difference between 3NF and BCNF?",
      answer: "3NF allows a non-trivial FD X → A where X is not a superkey as long as A is a prime attribute; BCNF does not allow it: every determinant must be a superkey. They differ only with overlapping candidate keys, e.g. (student, subject) → tutor with tutor → subject.",
      level: "advanced",
    },
    {
      question: "Why might you deliberately stop at 3NF instead of BCNF?",
      answer: "Because BCNF decomposition is not always dependency-preserving: some FD may end up spanning two tables, so no key can enforce it. 3NF can always be reached losslessly while preserving dependencies. Alternatively you can go to BCNF and guard a redundant copy with a composite foreign key and unique constraint.",
      level: "advanced",
    },
    {
      question: "What is a multivalued dependency?",
      answer: "A ↠ B means that for a given A, the set of B values is independent of the other attributes. If an employee's skills and languages are independent, storing both in one table forces every combination; 4NF splits them into separate tables.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "bcnf-split",
      title: "Decompose the tutoring table into BCNF",
      difficulty: "medium",
      language: "sql",
      prompt: `The starter creates \`tutoring(student, subject, tutor)\` with key \`(student, subject)\` and the rule \`tutor → subject\`.

Create and fill:

- \`tutor(tutor PRIMARY KEY, subject NOT NULL)\`
- \`tutor_student(tutor REFERENCES tutor, student, PRIMARY KEY (tutor, student))\`

Keep the final query: it counts the new rows and checks that joining back gives exactly the original rows.`,
      requirements: ["Split on the determinant `tutor`", "Populate both tables from `tutoring`", "Keep the verification query"],
      starter: `CREATE TABLE tutoring (student text NOT NULL, subject text NOT NULL, tutor text NOT NULL,
                       PRIMARY KEY (student, subject));
INSERT INTO tutoring VALUES
  ('Ana','Maths','Dr Gray'), ('Ana','Physics','Dr Hale'), ('Bo','Maths','Dr Gray'),
  ('Bo','Physics','Dr Ives'), ('Cy','Maths','Dr Jones');

-- create and populate tutor and tutor_student here

SELECT (SELECT count(*) FROM tutor)         AS tutors,
       (SELECT count(*) FROM tutor_student) AS assignments,
       NOT EXISTS (SELECT ts.student, t.subject, t.tutor FROM tutor_student ts JOIN tutor t USING (tutor)
                   EXCEPT SELECT student, subject, tutor FROM tutoring)
   AND NOT EXISTS (SELECT student, subject, tutor FROM tutoring
                   EXCEPT SELECT ts.student, t.subject, t.tutor FROM tutor_student ts JOIN tutor t USING (tutor))
       AS lossless;`,
      hints: [
        "The determinant `tutor` becomes the key of a new table holding `subject`.",
        "Use `SELECT DISTINCT tutor, subject` to fill `tutor`.",
        "`tutor_student` gets one row per original row: `SELECT tutor, student FROM tutoring`.",
      ],
      tests: [
        { description: "4 tutors, 5 assignments, lossless", expected: [{ tutors: 4, assignments: 5, lossless: true }] },
        { description: "joining back reproduces the original rows", hidden: true, expected: [{ tutors: 4, assignments: 5, lossless: true }] },
      ],
      solution: `CREATE TABLE tutoring (student text NOT NULL, subject text NOT NULL, tutor text NOT NULL,
                       PRIMARY KEY (student, subject));
INSERT INTO tutoring VALUES
  ('Ana','Maths','Dr Gray'), ('Ana','Physics','Dr Hale'), ('Bo','Maths','Dr Gray'),
  ('Bo','Physics','Dr Ives'), ('Cy','Maths','Dr Jones');

CREATE TABLE tutor (
  tutor   text PRIMARY KEY,
  subject text NOT NULL
);
CREATE TABLE tutor_student (
  tutor   text NOT NULL REFERENCES tutor(tutor),
  student text NOT NULL,
  PRIMARY KEY (tutor, student)
);
INSERT INTO tutor SELECT DISTINCT tutor, subject FROM tutoring;
INSERT INTO tutor_student SELECT tutor, student FROM tutoring;

SELECT (SELECT count(*) FROM tutor)         AS tutors,
       (SELECT count(*) FROM tutor_student) AS assignments,
       NOT EXISTS (SELECT ts.student, t.subject, t.tutor FROM tutor_student ts JOIN tutor t USING (tutor)
                   EXCEPT SELECT student, subject, tutor FROM tutoring)
   AND NOT EXISTS (SELECT student, subject, tutor FROM tutoring
                   EXCEPT SELECT ts.student, t.subject, t.tutor FROM tutor_student ts JOIN tutor t USING (tutor))
       AS lossless;`,
      explanation: "Splitting on the violating determinant gives `tutor(tutor → subject)` and the remaining relationship `(tutor, student)`. Because `tutor` is a key of one side, the join is lossless. The `PRIMARY KEY (tutor, student)` replaces the original `(student, subject)` key, which shows the dependency `(student, subject) → tutor` is no longer enforced by any single table.",
    },
    {
      kind: "self-check",
      id: "find-4nf-issue",
      title: "Spot the normal-form violations",
      difficulty: "hard",
      language: "text",
      prompt: `For each table, state the highest normal form it satisfies (up to 4NF), the violating dependency, and the fix.

1. \`flight_crew(flight_no, pilot, aircraft_type)\` where each pilot is certified for exactly one aircraft type, each flight uses one aircraft type, and a flight has several pilots. Key: \`(flight_no, pilot)\`.
2. \`restaurant_menu(restaurant, cuisine, delivery_area)\` where cuisines and delivery areas are independent lists per restaurant. Key: all three columns.
3. \`booking(booking_id PK, guest_id, guest_email, room_no, room_floor)\`.`,
      requirements: ["Highest normal form for each", "The violating dependency", "A decomposition for each"],
      hints: [
        "In 1, which non-key attribute determines another attribute?",
        "In 2, look for independent multi-valued facts.",
        "In 3, look for transitive chains through guest_id and room_no.",
      ],
      checklist: [
        "Table 1 is in 1NF only: `pilot → aircraft_type` (and `flight_no → aircraft_type`) are partial dependencies on the composite key; fix with pilot(pilot, aircraft_type) and flight(flight_no, aircraft_type) plus flight_pilot(flight_no, pilot)",
        "Table 2 is in BCNF but not 4NF: `restaurant ↠ cuisine` and `restaurant ↠ delivery_area`; split into two tables",
        "Table 3 is in 2NF but not 3NF: `guest_id → guest_email`, `room_no → room_floor`; move them to guest and room tables",
        "Each fix states the key of every new table",
      ],
      solution: `1. flight_crew: key (flight_no, pilot). pilot -> aircraft_type and flight_no -> aircraft_type
   depend on PART of the key -> violates 2NF (1NF only).
   Fix: pilot(pilot PK, aircraft_type), flight(flight_no PK, aircraft_type),
        flight_pilot(flight_no, pilot, PK both).
   (The rule "a pilot on a flight must be certified for its aircraft type" now spans tables:
    guard it with a composite FK by copying aircraft_type into flight_pilot.)
2. restaurant_menu: all-key, so BCNF, but restaurant ->> cuisine and restaurant ->> delivery_area
   are independent MVDs -> not 4NF.
   Fix: restaurant_cuisine(restaurant, cuisine), restaurant_area(restaurant, delivery_area).
3. booking: single-column key, so 2NF; guest_id -> guest_email and room_no -> room_floor are
   transitive -> not 3NF.
   Fix: guest(guest_id PK, email), room(room_no PK, floor), booking(booking_id PK, guest_id FK, room_no FK).`,
      explanation: "Each case exercises a different rule: partial dependencies (2NF), transitive dependencies (3NF) and multivalued dependencies (4NF). The first case also shows the recurring theme of this lesson: when a rule spans tables after decomposition, guard it with a composite foreign key.",
    },
  ],

  quiz: [
    {
      id: "q-bcnf-def",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which condition defines BCNF?",
      options: [
        "Every attribute is atomic",
        "Every determinant of a non-trivial FD is a superkey",
        "No non-prime attribute depends on part of a key",
        "Every table has a surrogate key",
      ],
      answer: 1,
      explanation: "BCNF: for every non-trivial FD X → Y, X is a superkey.",
    },
    {
      id: "q-preserve",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "A lossless BCNF decomposition always preserves every functional dependency.",
      answer: false,
      explanation: "BCNF decompositions are lossless but can lose dependencies (the tutoring example). 3NF can always be achieved preserving dependencies.",
    },
    {
      id: "q-4nf",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`movie_details(movie, actor, genre)` lists each movie's actors and, independently, its genres. A movie with 10 actors and 3 genres needs how many rows?",
      options: ["13", "30", "10", "3"],
      answer: 1,
      explanation: "Independent multi-valued facts stored together require the cross product: 10 × 3 = 30. In 4NF it would be 10 + 3 = 13 rows across two tables.",
    },
    {
      id: "q-guard",
      format: "single",
      category: "completion",
      difficulty: "hard",
      prompt: "Which construct keeps an intentionally copied column consistent with its source table?",
      options: ["A CHECK constraint", "A composite foreign key that includes the copied column", "An index on the copied column", "A view"],
      answer: 1,
      explanation: "A composite FK `(tutor, subject) REFERENCES tutor(tutor, subject)` guarantees the copied subject matches the tutor's, and ON UPDATE CASCADE propagates changes.",
    },
  ],

  recap: [
    "BCNF: every determinant is a superkey; it differs from 3NF only with overlapping candidate keys.",
    "BCNF decompositions are lossless but may not preserve all dependencies.",
    "Guarded redundancy (copy + composite FK + UNIQUE) can keep both BCNF benefits and enforceable rules.",
    "4NF removes independent multi-valued facts stored in one table (cross-product redundancy).",
    "5NF/6NF are specialised; 3NF/BCNF plus 4NF awareness is the practical OLTP target.",
  ],

  flashcards: [
    { id: "fc-bcnf", kind: "definition", front: "BCNF?", back: "For every non-trivial FD X → Y, X is a superkey." },
    { id: "fc-bcnf-3nf", kind: "concept", front: "When do 3NF and BCNF differ?", back: "When candidate keys are composite and overlap, and some attribute determines part of a key (tutor → subject)." },
    { id: "fc-mvd", kind: "definition", front: "Multivalued dependency `A ↠ B`?", back: "For each A, the set of B values is independent of the other attributes." },
    { id: "fc-preserve", kind: "interview", front: "Why stop at 3NF sometimes?", back: "BCNF may lose a dependency (no single table can enforce it); 3NF is always lossless and dependency-preserving." },
  ],

  references: [
    { label: "PostgreSQL: Foreign Keys (composite)", url: "https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-FK" },
    { label: "PostgreSQL: CREATE STATISTICS (functional dependencies)", url: "https://www.postgresql.org/docs/current/sql-createstatistics.html" },
    { label: "Wikipedia: Boyce-Codd normal form", url: "https://en.wikipedia.org/wiki/Boyce%E2%80%93Codd_normal_form" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: denormalisation and read models                                   */
/* -------------------------------------------------------------------------- */

const denormalisation: Lesson = {
  slug: "denormalisation-and-read-models",
  title: "Denormalisation and Read Models",
  level: "advanced",
  minutes: 40,
  summary: "Denormalise deliberately: materialised views, counter caches maintained by triggers, generated columns, snapshot columns and CQRS read models, each with a clear consistency story.",
  objectives: [
    "Decide when denormalisation is justified by measurements",
    "Build and refresh materialised views, including concurrent refresh",
    "Maintain derived columns with triggers or generated columns and keep them correct",
    "Design read models (CQRS) and reason about their staleness",
  ],
  keyConcepts: ["Denormalisation", "Materialised view", "REFRESH CONCURRENTLY", "Counter cache", "Trigger", "Generated column", "Snapshot column", "CQRS read model", "Staleness"],

  what: `**Denormalisation** is deliberately storing data redundantly (copies, pre-computed aggregates, pre-joined shapes) to make **reads** cheaper, at the price of more complex or slower **writes** and a risk of inconsistency.

It is not the same as "never normalised". A well-designed system keeps a **normalised source of truth** and derives denormalised structures from it:

- **Materialised views:** a query's result stored as a table and refreshed on demand.
- **Counter caches / aggregates:** \`products.review_count\`, \`accounts.balance\` maintained on each write.
- **Generated columns:** values computed from other columns of the same row.
- **Snapshot columns:** facts copied at a moment in time (the price on an order line, the address on an invoice); strictly speaking these are *different facts*, not redundancy.
- **Read models:** separate tables, indexes or stores shaped for a specific screen or API, updated from events (CQRS).`,

  why: `Normalised schemas optimise for **correct writes**. Some read paths need something else:

- A product listing that shows average rating and review count for 50 products would otherwise aggregate millions of reviews on every page view.
- A dashboard summing a year of orders per region cannot scan 500 million rows within a 100 ms budget.
- A search page needs a document shaped for full-text search, joining six tables.
- A feed or timeline must be served in a few milliseconds at very high read volume.

Denormalisation buys read performance with three costs you must plan for: **write overhead** (more work per write), **consistency** (copies can be stale or wrong), and **operational complexity** (refresh jobs, backfills, rebuilds). The rule of thumb: measure first, denormalise the specific hot path, and always know how to rebuild the derived data from the source of truth.`,

  how: `Pick the mechanism by the **staleness you can tolerate** and **who maintains** the copy:

| Mechanism | Freshness | Maintained by | Good for |
|---|---|---|---|
| Plain view | Always fresh | Nothing (computed per query) | Simplifying queries; no speed-up |
| Generated column | Always fresh (same row) | Database on write | Derived values from one row (\`total = qty * price\`) |
| Trigger-maintained column | Fresh within the transaction | Database trigger | Counters, aggregates per parent |
| Materialised view | Stale until refreshed | Scheduled \`REFRESH\` | Reports, dashboards, heavy aggregates |
| Read model / cache | Eventually consistent | Application or event consumer | Very high read volume, other stores (search, Redis) |

Whatever you choose, document: the **source of truth**, the **update path**, the **acceptable staleness**, and the **rebuild procedure**.`,

  subtopics: [
    {
      title: "When (not) to denormalise",
      body: `Good reasons:

- A measured slow query on a hot path that indexes and query rewrites cannot fix.
- Aggregates that are expensive to compute and read far more often than the underlying data changes.
- Data shaped for a different engine (search index, cache, analytics warehouse).

Bad reasons:

- "Joins are slow" without measurement. PostgreSQL joins indexed rows quickly; an OLTP query joining five tables on keys usually takes well under a millisecond.
- Avoiding the effort of writing a join.
- Copying mutable master data (customer names) onto many rows "for convenience".

> [!TIP]
> Try the cheap options first: the right index (including covering indexes with \`INCLUDE\`), a rewritten query, or caching at the application layer. Denormalise in the schema when those are not enough.`,
    },
    {
      title: "Materialised views",
      body: `A **materialised view** stores the result of a query. Reads are as fast as reading a table (and you can index it), but the data is a **snapshot** as of the last \`REFRESH MATERIALIZED VIEW\`.

- A plain \`REFRESH\` recomputes the whole query and takes an \`ACCESS EXCLUSIVE\` lock, so **reads block** during the refresh.
- \`REFRESH MATERIALIZED VIEW CONCURRENTLY\` builds the new result alongside the old, then applies the difference, so reads continue. It requires a **unique index** on the materialised view and is slower overall.
- Refreshes are always full recomputations: PostgreSQL has no built-in incremental maintenance. For incremental aggregates, use trigger-maintained summary tables or extensions.

Schedule refreshes with \`pg_cron\` or an external job, and expose the refresh time so users know how fresh the numbers are.`,
      code: {
        language: "sql",
        code: `CREATE MATERIALIZED VIEW daily_revenue AS
SELECT ordered_at AS day, sum(oi.quantity * oi.unit_price) AS revenue
FROM orders o JOIN order_items oi ON oi.order_id = o.id
WHERE o.status <> 'cancelled'
GROUP BY ordered_at;

CREATE UNIQUE INDEX ON daily_revenue (day);           -- required for CONCURRENTLY
REFRESH MATERIALIZED VIEW CONCURRENTLY daily_revenue; -- readers are not blocked`,
      },
    },
    {
      title: "Counter caches and trigger-maintained aggregates",
      body: `Storing \`review_count\` and \`rating_sum\` on \`products\` turns "average rating for 50 products" into reading 50 rows. Keep them correct with a trigger that runs **in the same transaction** as the change to \`reviews\`, so the counter can never disagree with committed data.

Design details that matter:

- Handle **INSERT, DELETE and UPDATE** (including updates that move a row to another parent).
- Store **sums and counts**, not averages: averages cannot be updated incrementally without the count.
- **Hot rows:** every new review updates the same product row. For extremely hot counters (likes on a viral post), the row lock serialises writers. Mitigations: sharded counter rows summed at read time, or batching increments asynchronously.
- Keep a **reconciliation query** that recomputes from the source and compares, and run it periodically.`,
    },
    {
      title: "Generated columns and snapshot columns",
      body: `**Generated columns** (\`GENERATED ALWAYS AS (expr) STORED\`, PostgreSQL 12+) compute a value from other columns of the same row on every write. They cannot drift, can be indexed, and suit derived values like \`line_total\` or a normalised search key (\`lower(email)\`). PostgreSQL 18 also added **virtual** generated columns (computed on read) and made virtual the default when \`STORED\` is omitted.

**Snapshot columns** are often confused with denormalisation. \`order_items.unit_price\` and an invoice's billing address are *facts about the transaction at that moment*, legally and logically different from the product's current price or the customer's current address. Copying them is **correct modelling**, not a performance trade-off, and they must never be "synced" back to current values.`,
      code: {
        language: "sql",
        code: `ALTER TABLE order_items
  ADD COLUMN line_total numeric(12,2)
  GENERATED ALWAYS AS (quantity * unit_price) STORED;`,
      },
    },
    {
      title: "Read models and CQRS",
      body: `**CQRS** (Command Query Responsibility Segregation) separates the **write model** (normalised, constraint-heavy, transactional) from one or more **read models** shaped for queries: a JSON document per product page, a search index in OpenSearch, a leaderboard in Redis, a star schema in a warehouse.

Read models are updated asynchronously from changes, typically via:

- the **transactional outbox** pattern: write an event row in the same transaction as the business change, then a relay publishes it;
- **change data capture** (logical decoding, Debezium) from the write-ahead log.

Consequences you must design for: read models are **eventually consistent** (show "updated a few seconds ago", or read your own writes from the source), consumers must be **idempotent** (events can be delivered twice), and you need a way to **rebuild** a read model from scratch. Do not reach for CQRS for an ordinary CRUD app; it pays off when read and write shapes or scales differ dramatically.`,
    },
  ],

  syntax: {
    body: "The main denormalisation tools in PostgreSQL:",
    code: {
      language: "sql",
      code: `-- 1. Generated column (same-row derivation)
ALTER TABLE order_items ADD COLUMN line_total numeric(12,2)
  GENERATED ALWAYS AS (quantity * unit_price) STORED;

-- 2. Materialised view (+ unique index for concurrent refresh)
CREATE MATERIALIZED VIEW product_stats AS
SELECT product_id, count(*) AS reviews, avg(rating) AS avg_rating
FROM reviews GROUP BY product_id;
CREATE UNIQUE INDEX ON product_stats (product_id);
REFRESH MATERIALIZED VIEW CONCURRENTLY product_stats;

-- 3. Trigger-maintained counter
CREATE TRIGGER reviews_counts
AFTER INSERT OR UPDATE OR DELETE ON reviews
FOR EACH ROW EXECUTE FUNCTION reviews_maintain_counts();`,
    },
  },

  examples: [
    {
      id: "matview-basic",
      title: "A materialised view is a snapshot",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `CREATE MATERIALIZED VIEW product_sales AS
SELECT p.id AS product_id, p.name,
       sum(oi.quantity)                 AS units,
       sum(oi.quantity * oi.unit_price) AS revenue
FROM products p
JOIN order_items oi ON oi.product_id = p.id
JOIN orders o       ON o.id = oi.order_id
WHERE o.status <> 'cancelled'
GROUP BY p.id, p.name;

-- New sale after the view was built:
INSERT INTO orders VALUES (21, 4, 'paid', '2024-10-01');
INSERT INTO order_items VALUES (21, 1, 1, 1899.00);

CREATE TABLE before_refresh AS
SELECT revenue AS laptop_revenue_before FROM product_sales WHERE product_id = 1;

REFRESH MATERIALIZED VIEW product_sales;

SELECT b.laptop_revenue_before,
       (SELECT revenue FROM product_sales WHERE product_id = 1) AS laptop_revenue_after
FROM before_refresh b;`,
      explanation: "The view does not see the new order until it is refreshed: revenue for the Laptop Pro 14 is 3748.00 before and 5647.00 after. That staleness is the price of fast reads, so every materialised view needs an explicit refresh policy (and ideally a visible \"last updated\" time).",
    },
    {
      id: "generated-column",
      title: "Generated columns cannot drift",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE; END $$;

ALTER TABLE order_items
  ADD COLUMN line_total numeric(12,2) GENERATED ALWAYS AS (quantity * unit_price) STORED;

UPDATE order_items SET quantity = 3 WHERE order_id = 2 AND product_id = 12;

SELECT order_id, product_id, quantity, unit_price, line_total,
       try_sql('UPDATE order_items SET line_total = 0 WHERE order_id = 2') AS manual_write
FROM order_items
WHERE order_id = 2
ORDER BY product_id;`,
      explanation: "`line_total` is recomputed whenever `quantity` or `unit_price` changes (3 × 37.99 = 113.97), and writing it directly fails with `428C9`. A generated column is the safest form of denormalisation because the database owns the derivation; it only works for values computed from the same row.",
    },
    {
      id: "counter-cache-trigger",
      title: "A trigger-maintained counter cache",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `ALTER TABLE products
  ADD COLUMN review_count integer NOT NULL DEFAULT 0,
  ADD COLUMN rating_sum   integer NOT NULL DEFAULT 0;

-- Backfill from the source of truth
UPDATE products p
SET review_count = s.n, rating_sum = s.total
FROM (SELECT product_id, count(*) AS n, sum(rating) AS total
      FROM reviews GROUP BY product_id) s
WHERE s.product_id = p.id;

CREATE FUNCTION reviews_maintain_counts() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    UPDATE products SET review_count = review_count + 1, rating_sum = rating_sum + NEW.rating
    WHERE id = NEW.product_id;
  END IF;
  IF TG_OP IN ('DELETE', 'UPDATE') THEN
    UPDATE products SET review_count = review_count - 1, rating_sum = rating_sum - OLD.rating
    WHERE id = OLD.product_id;
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER reviews_counts
AFTER INSERT OR UPDATE OR DELETE ON reviews
FOR EACH ROW EXECUTE FUNCTION reviews_maintain_counts();

INSERT INTO reviews (id, product_id, customer_id, rating, body, created_at)
VALUES (13, 5, 9, 5, 'Silence!', '2024-09-01'), (14, 1, 4, 4, NULL, '2024-09-02');
DELETE FROM reviews WHERE id = 9;
UPDATE reviews SET rating = 2 WHERE id = 5;

-- Reconciliation: cached vs recomputed
SELECT p.id, p.review_count,
       round(p.rating_sum::numeric / nullif(p.review_count, 0), 2) AS avg_rating,
       (SELECT count(*) FROM reviews r WHERE r.product_id = p.id) AS recomputed_count
FROM products p
WHERE p.id IN (1, 5, 6)
ORDER BY p.id;`,
      explanation: "The trigger treats an UPDATE as \"remove old, add new\", which also handles a review moving to another product. Storing `rating_sum` rather than an average allows exact incremental updates. The final query is a reconciliation check: cached counts match the recomputed ones. Because the trigger runs inside the same transaction, the counter can never be out of sync with committed reviews.",
    },
    {
      id: "read-model-json",
      title: "Real-world: a read model for a product page",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `-- One pre-shaped JSON document per product, rebuilt from normalised tables.
CREATE TABLE product_page (
  product_id integer PRIMARY KEY,
  doc        jsonb   NOT NULL,
  built_at   timestamptz NOT NULL DEFAULT now()
);

INSERT INTO product_page (product_id, doc)
SELECT p.id,
       jsonb_build_object(
         'name', p.name,
         'price', p.price,
         'category', c.name,
         'parentCategory', pc.name,
         'reviews', coalesce((SELECT jsonb_agg(jsonb_build_object('rating', r.rating, 'body', r.body)
                                               ORDER BY r.created_at DESC)
                              FROM reviews r WHERE r.product_id = p.id), '[]'::jsonb)
       )
FROM products p
JOIN categories c       ON c.id = p.category_id
LEFT JOIN categories pc ON pc.id = c.parent_id
WHERE p.active;

-- The page is served with a single primary key lookup, no joins.
SELECT doc->>'name' AS name, doc->>'parentCategory' AS parent,
       jsonb_array_length(doc->'reviews') AS reviews
FROM product_page
WHERE product_id = 5;`,
      explanation: "The read model pre-joins products, categories and reviews into the exact shape the page needs, so serving it is one indexed lookup. In production it would be rebuilt per product when an outbox event or CDC message says something changed, and could live in PostgreSQL, Redis or a search engine. Because it is derived, it can always be dropped and rebuilt from the normalised tables.",
    },
  ],

  visualization: {
    id: "sd-caching",
    caption: "Read models and caches are the same idea at different layers: precomputed data served instead of recomputing from the source. Watch how invalidation and staleness behave; the same trade-offs apply to materialised views and denormalised tables.",
  },

  internals: `### How REFRESH works

\`REFRESH MATERIALIZED VIEW\` runs the defining query into a new heap and swaps the view's storage (relfilenode) to point at it, under an \`ACCESS EXCLUSIVE\` lock, so concurrent readers wait. With \`CONCURRENTLY\`, PostgreSQL computes the new result into a temporary table, performs a full outer join against the existing contents using the unique index, and applies only the \`DELETE\`/\`INSERT\` differences, holding just an \`EXCLUSIVE\` lock that still allows \`SELECT\`s. The diff makes concurrent refresh slower when most rows change.

### Triggers and MVCC cost

Each counter update in a trigger creates a new version of the parent row (MVCC). A product with 10,000 reviews per hour accumulates 10,000 dead tuples per hour on one row, which autovacuum must clean up; HOT (heap-only tuple) updates help when no indexed column changes and the page has free space, which is why counter columns should not be indexed and tables with hot counters benefit from a lower \`fillfactor\`.

### Generated columns

Stored generated columns are computed in the executor just before the row is written, like a \`BEFORE\` trigger that cannot be bypassed. The expression must be immutable (no \`now()\`, no subqueries), which is what guarantees the value depends only on the row.`,

  mistakes: [
    {
      title: "Denormalising before measuring",
      explanation: "Copying data to avoid joins adds permanent write complexity. Profile with EXPLAIN ANALYZE first; most join-heavy OLTP queries are fast with the right indexes.",
    },
    {
      title: "Maintaining copies in application code only",
      explanation: "If one code path updates `reviews` without updating `products.review_count`, the counter drifts forever. Use a trigger, a generated column or an event consumer with reconciliation, not scattered application code.",
      wrong: { language: "javascript", code: `await db.query("INSERT INTO reviews ...");
// forgot in the bulk import script:
// await db.query("UPDATE products SET review_count = review_count + 1 ...");` },
      right: { language: "sql", code: `CREATE TRIGGER reviews_counts
AFTER INSERT OR UPDATE OR DELETE ON reviews
FOR EACH ROW EXECUTE FUNCTION reviews_maintain_counts();` },
    },
    {
      title: "Storing averages instead of sums and counts",
      explanation: "An average cannot be updated incrementally without knowing how many values it covers. Store `sum` and `count`, compute the average at read time.",
    },
    {
      title: "Blocking readers with a plain REFRESH",
      explanation: "A plain refresh locks the materialised view exclusively; dashboards hang until it finishes. Add a unique index and use REFRESH ... CONCURRENTLY for views read during business hours.",
    },
    {
      title: "Syncing snapshot columns back to current values",
      explanation: "\"Fixing\" old order lines to today's product price or old invoices to the customer's new address rewrites history. Snapshot columns are facts as of a moment; leave them alone.",
    },
  ],

  bestPractices: [
    "Keep a normalised source of truth; treat every denormalised structure as derived and rebuildable.",
    "Document for each copy: source, update mechanism, acceptable staleness and rebuild procedure.",
    "Prefer generated columns and same-transaction triggers when freshness matters; materialised views or read models when staleness is acceptable.",
    "Use REFRESH MATERIALIZED VIEW CONCURRENTLY (with a unique index) for views read during business hours.",
    "Run periodic reconciliation queries comparing cached aggregates with recomputed values.",
    "Make event consumers that maintain read models idempotent and able to rebuild from scratch.",
  ],

  interview: [
    {
      question: "When would you denormalise a schema?",
      answer: "When a measured, important read path cannot meet its latency or throughput target with indexes and query changes, and the data is read much more often than written. I keep the normalised tables as the source of truth, choose a mechanism by tolerable staleness (generated column, trigger, materialised view, read model), and document how the copy is maintained and rebuilt.",
      level: "intermediate",
    },
    {
      question: "What is the difference between REFRESH MATERIALIZED VIEW and REFRESH MATERIALIZED VIEW CONCURRENTLY?",
      answer: "A plain refresh rebuilds the data and swaps it in under an ACCESS EXCLUSIVE lock, blocking readers. CONCURRENTLY computes the new result, diffs it against the current contents using a required unique index, and applies only the changes while allowing SELECTs. It is slower and needs the unique index, but avoids read downtime.",
      level: "advanced",
    },
    {
      question: "How does CQRS relate to denormalisation?",
      answer: "CQRS separates the write model from read models. Read models are denormalised projections optimised for queries, updated asynchronously from events (outbox or CDC). It is denormalisation at the architecture level, with eventual consistency, idempotent consumers and rebuildability as the design concerns.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "category-revenue-matview",
      title: "Build a revenue-per-category materialised view",
      difficulty: "medium",
      language: "sql",
      prompt: `Create a materialised view \`category_revenue\` with columns \`category\` (category name) and \`revenue\` (sum of \`quantity * unit_price\` for non-cancelled orders), grouped by the product's **direct** category. Add a unique index on \`category\` so it can be refreshed concurrently.

Then return all rows from the view ordered by \`revenue\` descending.`,
      requirements: ["CREATE MATERIALIZED VIEW category_revenue", "Exclude cancelled orders", "Create a unique index on category", "Order by revenue descending"],
      starter: `-- create the materialised view and its unique index

SELECT category, revenue FROM category_revenue ORDER BY revenue DESC;`,
      hints: [
        "Join `order_items → orders → products → categories`.",
        "Group by `c.name` and filter `o.status <> 'cancelled'`.",
        "`CREATE UNIQUE INDEX ON category_revenue (category);`",
      ],
      tests: [
        {
          description: "revenue per direct category",
          expected: [
            { category: "Computers", revenue: 6720 },
            { category: "Audio", revenue: 1316.97 },
            { category: "Kitchen", revenue: 1591 },
            { category: "Books", revenue: 477.92 },
            { category: "Home", revenue: 139.96 },
          ],
        },
        {
          description: "ordered by revenue descending",
          orderMatters: true,
          expected: [
            { category: "Computers", revenue: 6720 },
            { category: "Kitchen", revenue: 1591 },
            { category: "Audio", revenue: 1316.97 },
            { category: "Books", revenue: 477.92 },
            { category: "Home", revenue: 139.96 },
          ],
        },
      ],
      solution: `CREATE MATERIALIZED VIEW category_revenue AS
SELECT c.name AS category,
       sum(oi.quantity * oi.unit_price) AS revenue
FROM order_items oi
JOIN orders o     ON o.id = oi.order_id
JOIN products p   ON p.id = oi.product_id
JOIN categories c ON c.id = p.category_id
WHERE o.status <> 'cancelled'
GROUP BY c.name;

CREATE UNIQUE INDEX category_revenue_category_idx ON category_revenue (category);

SELECT category, revenue FROM category_revenue ORDER BY revenue DESC;`,
      explanation: "The view stores one row per category, so dashboards read five rows instead of aggregating every order line. The unique index makes `REFRESH MATERIALIZED VIEW CONCURRENTLY category_revenue` possible, so a scheduled refresh never blocks readers.",
    },
    {
      kind: "code",
      id: "order-count-trigger",
      title: "Maintain a customer order counter with a trigger",
      difficulty: "hard",
      language: "sql",
      prompt: `Add \`order_count integer NOT NULL DEFAULT 0\` to \`customers\`, backfill it from \`orders\`, and create a trigger that keeps it correct on **INSERT**, **DELETE** and **UPDATE** of \`orders\` (an update may move an order to another customer).

The starter already contains test writes and a final query. Expected: customer 1 has 4 orders, customer 2 has 2, customer 4 has 0 and customer 11 has 1, and every cached count matches the recomputed count.`,
      requirements: ["Add and backfill order_count", "AFTER INSERT OR UPDATE OR DELETE trigger, FOR EACH ROW", "Handle orders moving between customers", "Keep the starter's test writes and final query"],
      starter: `-- 1. add and backfill customers.order_count
-- 2. create the trigger function and trigger

-- test writes (keep)
INSERT INTO orders VALUES (21, 1, 'pending', '2024-10-01'), (22, 11, 'pending', '2024-10-02');
DELETE FROM order_items WHERE order_id = 19;
DELETE FROM orders WHERE id = 19;
UPDATE orders SET customer_id = 4 WHERE id = 7;
UPDATE orders SET customer_id = 2 WHERE id = 7;

SELECT c.id, c.order_count,
       c.order_count = (SELECT count(*) FROM orders o WHERE o.customer_id = c.id) AS matches
FROM customers c
WHERE c.id IN (1, 2, 4, 11)
ORDER BY c.id;`,
      hints: [
        "Backfill with `UPDATE customers c SET order_count = (SELECT count(*) FROM orders o WHERE o.customer_id = c.id);`",
        "In the trigger function, use `TG_OP` to know whether NEW, OLD or both exist.",
        "For UPDATE, decrement OLD.customer_id and increment NEW.customer_id. Return NULL from an AFTER trigger.",
      ],
      tests: [
        {
          description: "cached counts are correct after inserts, deletes and moves",
          expected: [
            { id: 1, order_count: 4, matches: true },
            { id: 2, order_count: 2, matches: true },
            { id: 4, order_count: 0, matches: true },
            { id: 11, order_count: 1, matches: true },
          ],
        },
        {
          description: "rows ordered by id",
          orderMatters: true,
          hidden: true,
          expected: [
            { id: 1, order_count: 4, matches: true },
            { id: 2, order_count: 2, matches: true },
            { id: 4, order_count: 0, matches: true },
            { id: 11, order_count: 1, matches: true },
          ],
        },
      ],
      solution: `ALTER TABLE customers ADD COLUMN order_count integer NOT NULL DEFAULT 0;

UPDATE customers c
SET order_count = (SELECT count(*) FROM orders o WHERE o.customer_id = c.id);

CREATE FUNCTION orders_maintain_count() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    UPDATE customers SET order_count = order_count + 1 WHERE id = NEW.customer_id;
  END IF;
  IF TG_OP IN ('DELETE', 'UPDATE') THEN
    UPDATE customers SET order_count = order_count - 1 WHERE id = OLD.customer_id;
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER orders_count
AFTER INSERT OR UPDATE OR DELETE ON orders
FOR EACH ROW EXECUTE FUNCTION orders_maintain_count();

INSERT INTO orders VALUES (21, 1, 'pending', '2024-10-01'), (22, 11, 'pending', '2024-10-02');
DELETE FROM order_items WHERE order_id = 19;
DELETE FROM orders WHERE id = 19;
UPDATE orders SET customer_id = 4 WHERE id = 7;
UPDATE orders SET customer_id = 2 WHERE id = 7;

SELECT c.id, c.order_count,
       c.order_count = (SELECT count(*) FROM orders o WHERE o.customer_id = c.id) AS matches
FROM customers c
WHERE c.id IN (1, 2, 4, 11)
ORDER BY c.id;`,
      explanation: "Customer 1 had 3 orders and gained order 21. Customer 2 lost order 19 but received order 7: the first update moves it from customer 4 to customer 4 (a no-op that still runs the trigger, decrementing and incrementing the same row), the second moves it to customer 2. So customer 4 ends with 0 and customer 2 with 2. Customer 11 gained order 22. Treating UPDATE as remove-then-add keeps the logic uniform. In production you would add `WHEN (OLD.customer_id IS DISTINCT FROM NEW.customer_id)` to the UPDATE trigger to skip no-op updates.",
    },
    {
      kind: "self-check",
      id: "read-model-design",
      title: "Design a read model for an activity feed",
      difficulty: "expert",
      language: "text",
      prompt: `A project-management app shows each user a feed: "Ana commented on *Task 42* in *Website*", 50 items per page, read 200 times more often than written. The normalised schema has \`users\`, \`projects\`, \`tasks\`, \`comments\`, \`project_members\`.

Design the read model: its table (or store) shape, how it is populated, how staleness is handled, and how it is rebuilt.`,
      requirements: ["Table/document shape with keys and indexes", "Population mechanism with consistency guarantees", "Staleness and read-your-writes strategy", "Rebuild procedure"],
      hints: [
        "A feed item can embed display names so a page needs no joins.",
        "Use a transactional outbox so the event exists if and only if the business change committed.",
        "Names change: decide whether feed items show historical or current names.",
      ],
      checklist: [
        "A feed table keyed for the access path, e.g. PRIMARY KEY (user_id, created_at, item_id) or an index on (user_id, created_at DESC)",
        "Denormalised display fields (actor name, task title, project name) inside each item",
        "Population via outbox or CDC with idempotent consumers (unique event id)",
        "Fan-out-on-write vs fan-out-on-read decision justified by the read/write ratio",
        "A rebuild job that regenerates feeds from the normalised tables",
        "Read-your-writes handled (e.g. the client inserts its own action optimistically or reads it from the source)",
      ],
      solution: `feed_item(
  user_id    bigint,          -- recipient
  created_at timestamptz,
  event_id   uuid,            -- idempotency key from the outbox
  actor_name text, verb text, task_title text, project_name text, task_id bigint,
  PRIMARY KEY (user_id, created_at, event_id)
)  -- page query: WHERE user_id = $1 AND created_at < $cursor ORDER BY created_at DESC LIMIT 50

Population: the comment transaction also inserts an outbox row (event_id, payload).
A relay reads the outbox and a consumer fans out one feed_item per project member
(fan-out on write: reads are 200x more frequent). INSERT ... ON CONFLICT DO NOTHING on
(user_id, created_at, event_id) makes replays harmless.

Staleness: seconds. The author's own UI appends the new comment optimistically, so they
never notice. Names are snapshots (what it was called when it happened); a nightly job can
refresh project/task names if product wants current names.

Rebuild: truncate per user (or all), regenerate from comments/tasks/projects joined with
project_members for the last N days, then resume consuming from the outbox position
recorded before the rebuild started.`,
      explanation: "A read model is defined by its access path, its update mechanism and its consistency contract. Fan-out on write suits read-heavy feeds; the outbox guarantees no event is lost or invented; idempotent inserts make retries safe; and a rebuild path means corruption or schema changes are recoverable.",
    },
  ],

  quiz: [
    {
      id: "q-matview-stale",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A materialised view automatically reflects new rows inserted into its base tables.",
      answer: false,
      explanation: "It stores a snapshot of the query result; it changes only when you run REFRESH MATERIALIZED VIEW.",
    },
    {
      id: "q-concurrent-req",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "`REFRESH MATERIALIZED VIEW CONCURRENTLY` requires what on the materialised view?",
      options: ["A primary key constraint", "A unique index", "A trigger", "A BRIN index"],
      answer: 1,
      explanation: "The concurrent refresh diffs old and new results by matching rows through a unique index (which must cover all rows, i.e. no WHERE clause).",
    },
    {
      id: "q-avg",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A trigger maintains `products.avg_rating` by setting it to `(avg_rating + NEW.rating) / 2` on each new review. What is wrong?",
      options: ["Nothing", "It weights the newest review as heavily as all previous reviews combined", "Triggers cannot update other tables", "It should be a BEFORE trigger"],
      answer: 1,
      explanation: "A running average needs the count. Store rating_sum and review_count and compute sum/count at read time.",
    },
    {
      id: "q-snapshot",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An invoice stores the customer's billing address. The customer later moves. What should happen to the invoice's address?",
      options: [
        "Update it to the new address to avoid denormalisation drift",
        "Keep it: it is a snapshot of the address at invoicing time",
        "Delete the invoice and reissue it",
        "Replace it with a foreign key to the customer's current address",
      ],
      answer: 1,
      explanation: "The invoice records a historical fact. Snapshot columns are correct modelling, not redundancy to be synced.",
    },
    {
      id: "q-mechanism",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which mechanisms keep the derived value **transactionally consistent** with its source? (Select all that apply)",
      options: ["Stored generated column", "AFTER trigger updating a counter", "Materialised view refreshed every 5 minutes", "Read model updated by a CDC consumer"],
      answers: [0, 1],
      explanation: "Generated columns and same-transaction triggers commit together with the source change. Materialised views and asynchronous read models are eventually consistent.",
    },
  ],

  recap: [
    "Denormalise deliberately, after measuring, and keep a normalised source of truth.",
    "Choose the mechanism by tolerable staleness: generated column / trigger (fresh), materialised view / read model (stale).",
    "REFRESH ... CONCURRENTLY needs a unique index and avoids blocking readers.",
    "Counter caches store sums and counts, are maintained by triggers, and need reconciliation checks.",
    "Snapshot columns (price paid, invoiced address) are correct modelling, not redundancy.",
    "Read models (CQRS) are eventually consistent, idempotently updated and must be rebuildable.",
  ],

  flashcards: [
    { id: "fc-denorm", kind: "definition", front: "Denormalisation?", back: "Deliberately storing redundant or pre-computed data to speed up reads, accepting write cost and consistency risk." },
    { id: "fc-concurrently", kind: "syntax", front: "Refresh a matview without blocking reads?", back: "`REFRESH MATERIALIZED VIEW CONCURRENTLY v;` (requires a unique index on v)." },
    { id: "fc-generated", kind: "syntax", front: "Stored derived column from the same row?", back: "`col type GENERATED ALWAYS AS (expr) STORED`" },
    { id: "fc-counter", kind: "mistake", front: "Why store rating_sum + count, not avg?", back: "Averages cannot be updated incrementally without the count." },
    { id: "fc-cqrs", kind: "concept", front: "What is a read model in CQRS?", back: "A denormalised projection shaped for queries, updated asynchronously from write-side events; eventually consistent and rebuildable." },
  ],

  references: [
    { label: "PostgreSQL: Materialized Views", url: "https://www.postgresql.org/docs/current/rules-materializedviews.html" },
    { label: "PostgreSQL: REFRESH MATERIALIZED VIEW", url: "https://www.postgresql.org/docs/current/sql-refreshmaterializedview.html" },
    { label: "PostgreSQL: Generated Columns", url: "https://www.postgresql.org/docs/current/ddl-generated-columns.html" },
    { label: "PostgreSQL: Trigger Functions (PL/pgSQL)", url: "https://www.postgresql.org/docs/current/plpgsql-trigger.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const normalisation: Module = {
  slug: "normalisation",
  title: "Normalisation and Denormalisation",
  level: "intermediate",
  introduction: `Normalisation is the theory behind "store each fact once". This module turns it into a practical tool: you will spot anomalies, reason with functional dependencies, normalise a flat spreadsheet to 3NF, understand where BCNF and 4NF go further, and then learn to denormalise deliberately with materialised views, triggers, generated columns and read models.`,
  objectives: [
    "Identify anomalies and functional dependencies in real tables",
    "Normalise to 3NF/BCNF with lossless decompositions",
    "Recognise multivalued dependencies (4NF)",
    "Denormalise safely with a clear consistency and rebuild story",
  ],
  lessons: [normalFormsTo3nf, bcnfAndBeyond, denormalisation],
  quiz: [
    {
      id: "m3-anomaly",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Deleting a cancelled order removes the only record that a customer exists. Which anomaly is this?",
      options: ["Insert", "Update", "Delete", "Lost update"],
      answer: 2,
      explanation: "A delete anomaly: removing one fact (the order) unintentionally removes another (the customer).",
    },
    {
      id: "m3-forms",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which normal form is violated by a transitive dependency `id → zip → city`?",
      options: ["1NF", "2NF", "3NF", "4NF"],
      answer: 2,
      explanation: "City depends on the key only through the non-key attribute zip.",
    },
    {
      id: "m3-bcnf",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "Every table in BCNF is also in 3NF.",
      answer: true,
      explanation: "BCNF is strictly stronger: it removes the 3NF exception for prime attributes.",
    },
    {
      id: "m3-denorm",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A dashboard shows monthly revenue and may be up to an hour old. Which tool fits best?",
      options: ["A plain view", "A materialised view refreshed hourly (concurrently)", "A trigger updating a counter on every order line", "Denormalising revenue into the customers table"],
      answer: 1,
      explanation: "Staleness is acceptable and the aggregate is expensive: a materialised view with a scheduled concurrent refresh is the simplest fit.",
    },
    {
      id: "m3-fd-sql",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the query that finds violations of `email → city`: `SELECT email FROM t GROUP BY email HAVING count(DISTINCT city) ____ 1;`",
      accepted: [">"],
      explanation: "Any email with more than one distinct city violates the dependency.",
    },
  ],
  assignment: {
    title: "Normalise a legacy spreadsheet and add a read model",
    brief: "You inherit a single 'orders.csv' table used by a small business: order number, date, customer name/email/phone/address, product code/name/category/list price, quantity, price paid, shipping method and cost, and sales rep name/region. Normalise it, migrate the data, and add one deliberate denormalisation for the sales dashboard.",
    requirements: [
      "List all functional dependencies with a justification from the business",
      "Produce a 3NF (or BCNF) schema with keys and constraints",
      "Write INSERT ... SELECT migration scripts and a lossless-join verification query",
      "Identify which columns are snapshots (kept on the order) versus master data",
      "Add one materialised view or trigger-maintained aggregate for the dashboard, with a refresh/reconciliation plan",
    ],
    acceptanceCriteria: [
      "The verification query shows zero missing and zero spurious rows",
      "Changing a customer's phone number updates exactly one row",
      "Historical order prices are unchanged when a product's list price changes",
      "The dashboard query reads the derived structure without scanning order lines",
    ],
    stretchGoals: ["Detect and report FD violations in the source data before migrating", "Implement REFRESH CONCURRENTLY on a schedule using pg_cron (or describe it)"],
  },
  summary: [
    "Anomalies come from storing facts redundantly; normalisation gives each fact one home.",
    "1NF atomic values, 2NF no partial dependencies, 3NF no transitive dependencies, BCNF every determinant a key.",
    "Decompose on keys (lossless) and check which dependencies remain enforceable.",
    "4NF separates independent multi-valued facts.",
    "Denormalise deliberately with generated columns, triggers, materialised views or read models, and always keep a rebuild path.",
  ],
};

export default normalisation;
