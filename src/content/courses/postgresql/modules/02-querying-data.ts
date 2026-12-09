import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: SELECT and WHERE                                                  */
/* -------------------------------------------------------------------------- */

const selectAndWhere: Lesson = {
  slug: "select-and-where",
  title: "SELECT and WHERE: Projecting Columns and Filtering Rows",
  level: "beginner",
  minutes: 35,
  summary: "Choose columns and computed expressions with SELECT, filter rows with WHERE using comparison, logical, range, list and pattern operators, handle NULL correctly and remove duplicates with DISTINCT.",
  objectives: [
    "Select columns, expressions and aliases from a table",
    "Filter rows with comparison, AND/OR/NOT, BETWEEN, IN, LIKE and ILIKE",
    "Apply three-valued logic correctly when columns contain NULL",
    "Remove duplicate rows with DISTINCT and DISTINCT ON",
  ],
  keyConcepts: ["Projection", "Selection (filter)", "Predicate", "Three-valued logic", "IS NULL / IS DISTINCT FROM", "IN / BETWEEN", "LIKE / ILIKE", "DISTINCT / DISTINCT ON"],

  what: `\`SELECT\` is the statement that reads data. Its two most basic jobs are **projection** (choosing which columns and computed values appear in the result) and **selection** (choosing which rows appear, with \`WHERE\`).

\`WHERE\` takes a **predicate**: a boolean expression evaluated once per row. Only rows for which the predicate is **true** are kept. Rows where it is **false** or **NULL** (unknown) are discarded. Predicates combine comparison operators (\`=\`, \`<>\`, \`<\`, \`>=\`…), logical operators (\`AND\`, \`OR\`, \`NOT\`) and SQL's convenience operators (\`BETWEEN\`, \`IN\`, \`LIKE\`, \`ILIKE\`, \`IS NULL\`).

\`DISTINCT\` removes duplicate rows from the result.`,

  why: `Almost every request an application makes to its database is a filtered read: "this user's orders", "active products under 50 euros", "reviews without a comment". Getting the filter right matters for two reasons:

- **Correctness.** A filter that mishandles NULL silently drops or includes rows. \`NOT IN\` with a NULL in the list, for instance, returns *no rows at all*, a classic production bug.
- **Performance.** Filtering in the database, close to the data, lets PostgreSQL use indexes and send only the rows you need over the network. Fetching a whole table and filtering in application code wastes I/O, memory and bandwidth.`,

  how: `Logically, PostgreSQL evaluates \`FROM\` first (producing every row of the table), then evaluates the \`WHERE\` predicate for each row, then computes the \`SELECT\` list for the surviving rows, then applies \`DISTINCT\`.

The predicate uses **three-valued logic**: every comparison yields \`true\`, \`false\` or \`NULL\` (unknown). Any comparison with a NULL operand yields NULL. \`AND\` and \`OR\` follow these rules:

| a | b | a AND b | a OR b |
|---|---|---|---|
| true | NULL | NULL | true |
| false | NULL | false | NULL |
| NULL | NULL | NULL | NULL |

\`NOT NULL\` is still NULL. Because \`WHERE\` keeps only *true* rows, both \`x = 5\` and \`NOT (x = 5)\` exclude rows where \`x\` is NULL.

Physically, the planner may not scan every row: with a suitable index it jumps straight to matching rows (see the *Indexes* module). The logical result is the same.`,

  subtopics: [
    {
      title: "Projection: columns, expressions and aliases",
      body: `The select list can contain columns, literals, arithmetic, function calls and boolean expressions. \`AS alias\` names an output column (the \`AS\` keyword is optional but clearer). \`SELECT *\` returns every column in table order: handy for exploration, risky in application code because adding a column changes every result.

You can also qualify columns with the table name or alias (\`p.name\`), which becomes essential once a query reads several tables.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT p.name,
       p.price,
       p.price * 0.9         AS sale_price,
       p.stock > 0           AS in_stock,
       'EUR'                 AS currency
FROM products AS p
WHERE p.category_id = 3;`,
      },
    },
    {
      title: "Comparison and logical operators",
      body: `\`=\`, \`<>\` (or \`!=\`), \`<\`, \`<=\`, \`>\`, \`>=\` work on numbers, text (alphabetical by collation), dates and booleans. Combine them with \`AND\`, \`OR\` and \`NOT\`.

**Precedence:** \`NOT\` binds tighter than \`AND\`, which binds tighter than \`OR\`. So \`a OR b AND c\` means \`a OR (b AND c)\`. Always add parentheses when mixing \`AND\` and \`OR\`; it costs nothing and prevents bugs.

A boolean column can be used directly as a predicate: \`WHERE active\` is the same as \`WHERE active = true\`.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Audio or Kitchen products that are in stock and under 100
SELECT name, category_id, price, stock
FROM products
WHERE (category_id = 3 OR category_id = 5)
  AND stock > 0
  AND price < 100;`,
      },
    },
    {
      title: "Ranges, lists and patterns: BETWEEN, IN, LIKE, ILIKE",
      body: `- \`x BETWEEN a AND b\` is shorthand for \`x >= a AND x <= b\`: **both ends inclusive**. For timestamps prefer a half-open range (\`>= start AND < next_start\`) so you do not miss values like 23:59:59.5.
- \`x IN (1, 2, 3)\` is shorthand for \`x = 1 OR x = 2 OR x = 3\`.
- \`LIKE\` matches patterns: \`%\` = any sequence of characters (including none), \`_\` = exactly one character. It is **case-sensitive**.
- \`ILIKE\` is PostgreSQL's case-insensitive LIKE. Regular expressions are available with \`~\` and \`~*\`.

A leading wildcard (\`LIKE '%phone%'\`) cannot use an ordinary B-tree index; for fast substring search use a trigram (\`pg_trgm\`) index or full-text search.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT name, email, signup_date::text AS signup_date
FROM customers
WHERE signup_date BETWEEN '2023-01-01' AND '2023-12-31'
  AND country IN ('UK', 'Italy', 'Japan')
  AND name ILIKE '%a%';`,
      },
    },
    {
      title: "NULL and three-valued logic",
      body: `Test for NULL with \`IS NULL\` / \`IS NOT NULL\`. To compare two values treating NULLs as equal, use \`IS DISTINCT FROM\` / \`IS NOT DISTINCT FROM\`: \`NULL IS NOT DISTINCT FROM NULL\` is true.

The most dangerous NULL trap is **\`NOT IN\` with a NULL in the list**. \`x NOT IN (1, NULL)\` means \`x <> 1 AND x <> NULL\`; the second part is NULL, so the whole predicate is never true and the query returns nothing. Use \`NOT EXISTS\` (covered in the *Subqueries* lesson) or filter NULLs out of the list.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT NULL = NULL                     AS equals_null,       -- NULL
       NULL IS NULL                    AS is_null,           -- true
       NULL::int IS DISTINCT FROM 1    AS distinct_from,     -- true
       (NULL AND false)                AS null_and_false,    -- false
       (NULL OR true)                  AS null_or_true;      -- true`,
      },
    },
    {
      title: "DISTINCT and DISTINCT ON",
      body: `\`SELECT DISTINCT a, b\` removes rows whose *entire* select list duplicates another row. NULLs are treated as equal for this purpose. DISTINCT costs a sort or hash over the result, so do not add it "just in case": duplicates often signal a join mistake that should be fixed instead.

PostgreSQL's **\`DISTINCT ON (expr)\`** keeps only the **first row of each group** of rows sharing \`expr\`, where "first" is defined by \`ORDER BY\`. The ORDER BY must start with the DISTINCT ON expressions. It is a compact way to get "the latest order per customer".`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Latest order per customer
SELECT DISTINCT ON (customer_id)
       customer_id, id AS order_id, status, ordered_at::text AS ordered_at
FROM orders
ORDER BY customer_id, ordered_at DESC;`,
      },
    },
  ],

  syntax: {
    body: "The filtering operators in one place:",
    code: {
      language: "sql",
      code: `SELECT [DISTINCT | DISTINCT ON (expr, ...)] expr [AS alias], ...
FROM table [AS alias]
WHERE  col =  value            -- also <>, <, <=, >, >=
  AND  col BETWEEN low AND high -- inclusive on both ends
  AND  col IN (v1, v2, v3)
  AND  col LIKE 'pre%'         -- % any chars, _ one char; ILIKE ignores case
  AND  col IS NULL             -- never "= NULL"
  AND  a IS DISTINCT FROM b    -- NULL-safe inequality
  AND  NOT (cond1 OR cond2);`,
    },
  },

  examples: [
    {
      id: "basic-filter",
      title: "A basic filter with explicit columns",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `SELECT name, price, stock
FROM products
WHERE price < 50
ORDER BY price;`,
      explanation: "Only products cheaper than 50 survive the WHERE clause. Listing columns explicitly documents what the query needs and keeps the result stable if columns are added. `price` is `numeric(10,2)`, so comparisons are exact decimal comparisons.",
    },
    {
      id: "precedence",
      title: "AND/OR precedence changes the answer",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- Without parentheses: tier = 'gold' OR (tier = 'platinum' AND country = 'France')
SELECT name, tier, country FROM customers
WHERE tier = 'gold' OR tier = 'platinum' AND country = 'France';

-- With parentheses: (gold or platinum) AND French
-- SELECT name, tier, country FROM customers
-- WHERE (tier = 'gold' OR tier = 'platinum') AND country = 'France';`,
      explanation: "The first query returns all three gold customers plus Chloe (platinum, France), because AND binds tighter than OR. Swap the comments to run the parenthesised version: it returns only Chloe. Parentheses make intent explicit.",
    },
    {
      id: "not-in-null",
      title: "The NOT IN + NULL trap",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `-- Products whose category is not a parent of another category.
-- categories.parent_id contains NULLs, so NOT IN returns NO rows:
SELECT count(*) AS not_in_result
FROM products
WHERE category_id NOT IN (SELECT parent_id FROM categories);

-- Filtering NULLs out of the list gives the intended answer:
SELECT count(*) AS fixed_result
FROM products
WHERE category_id NOT IN (SELECT parent_id FROM categories WHERE parent_id IS NOT NULL);`,
      explanation: "The subquery returns `NULL, 1, 1, NULL, 4, NULL`. For any product, `category_id <> NULL` is NULL, so the NOT IN predicate is never true and the first count is 0. The second query excludes the NULLs and counts 14 products: every product except the Desk Lamp, which sits directly in the parent category Home (id 4). `NOT EXISTS` avoids the trap entirely.",
    },
    {
      id: "pattern-search",
      title: "Pattern matching with LIKE, ILIKE and regex",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `SELECT name,
       name LIKE 'Laptop%'       AS starts_laptop,
       name ILIKE '%LAPTOP%'     AS contains_laptop_ci,
       name ~ '^[A-Z][a-z]+ [A-Z]' AS two_capitalised_words
FROM products
WHERE name ILIKE '%o%'
ORDER BY name
LIMIT 6;`,
      explanation: "`LIKE` is case-sensitive, `ILIKE` is not, and `~` applies a POSIX regular expression. Each comparison in the select list produces a boolean column, which is a quick way to test patterns before using them in WHERE.",
    },
    {
      id: "real-world-search",
      title: "Real-world: an admin search screen",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `-- Admin "find customer" box: matches name or email, optional tier filter.
-- In an app, 'ar' and 'standard' would be parameters ($1, $2).
SELECT id, name, email, tier
FROM customers
WHERE (name ILIKE '%' || 'ar' || '%' OR email ILIKE '%' || 'ar' || '%')
  AND ('standard' IS NULL OR tier = 'standard')
ORDER BY name;`,
      explanation: "The `$2 IS NULL OR tier = $2` pattern makes a filter optional with one statement. Parentheses around the OR group are essential: without them the tier filter would apply only to the email branch. For large tables, substring search with leading `%` needs a trigram index to be fast.",
    },
  ],

  visualization: {
    id: "sql-joins",
    caption: "Although this visualization focuses on joins, start with a single table: watch how a WHERE predicate keeps only rows where it evaluates to true. Every later operation (joins, grouping) builds on this row-by-row filtering.",
  },

  internals: `### How a WHERE clause is executed

- The planner turns the predicate into **quals** (qualification expressions) attached to a scan node. In \`EXPLAIN\` you see them as \`Filter: (price < 50)\` on a \`Seq Scan\`, or as \`Index Cond:\` when an index can apply them directly.
- AND-ed conditions are split into separate quals. The planner estimates each one's **selectivity** (the fraction of rows that pass) from column statistics in \`pg_stats\`: most-common values, histograms and the NULL fraction. These estimates decide whether an index is worth using.
- \`IN (list)\` becomes \`= ANY('{...}'::type[])\`, which a B-tree index can serve with a single scan.
- \`BETWEEN\` is rewritten to \`>= AND <=\` during parsing.
- \`LIKE 'abc%'\` (no leading wildcard) can use a B-tree index if the index uses the \`C\` collation or the \`text_pattern_ops\` operator class.

### DISTINCT

DISTINCT is implemented with either a **Sort + Unique** node or a **HashAggregate** node; the planner picks the cheaper one. DISTINCT ON always needs input sorted by its expressions, which an index can provide.

> [!NOTE]
> Conditions are not guaranteed to be evaluated left-to-right or to short-circuit. Do not write \`WHERE x <> 0 AND 10 / x > 1\` expecting the first part to protect the division; use \`CASE\` when evaluation order matters.`,

  mistakes: [
    {
      title: "Comparing with NULL using = or <>",
      explanation: "`= NULL` and `<> NULL` always evaluate to NULL, so no rows match. Use `IS NULL`, `IS NOT NULL` or `IS DISTINCT FROM`.",
      wrong: { language: "sql", code: `SELECT id FROM reviews WHERE body = NULL;` },
      right: { language: "sql", code: `SELECT id FROM reviews WHERE body IS NULL;` },
    },
    {
      title: "Mixing AND and OR without parentheses",
      explanation: "AND binds tighter than OR, so the condition groups differently than it reads.",
      wrong: { language: "sql", code: `-- Returns ALL cancelled orders, not just customer 2's\nSELECT id FROM orders\nWHERE customer_id = 2 AND status = 'pending' OR status = 'cancelled';` },
      right: { language: "sql", code: `SELECT id FROM orders\nWHERE customer_id = 2 AND (status = 'pending' OR status = 'cancelled');` },
    },
    {
      title: "Using BETWEEN on timestamps for a whole day",
      explanation: "`BETWEEN '2024-01-01' AND '2024-01-31'` on a timestamp column stops at midnight at the start of January 31, missing almost the whole day. Use a half-open range.",
      wrong: { language: "sql", code: `WHERE created_at BETWEEN '2024-01-01' AND '2024-01-31'` },
      right: { language: "sql", code: `WHERE created_at >= '2024-01-01' AND created_at < '2024-02-01'` },
    },
    {
      title: "Adding DISTINCT to hide duplicate rows from a bad join",
      explanation: "If a query returns unexpected duplicates, the cause is usually a join that multiplies rows. DISTINCT hides the symptom, costs a sort or hash, and can produce wrong aggregates. Fix the join or use EXISTS.",
    },
  ],

  bestPractices: [
    "Always parenthesise conditions that mix AND and OR.",
    "Use IS NULL / IS DISTINCT FROM for NULL-aware comparisons; never `= NULL`.",
    "Prefer NOT EXISTS over NOT IN when the list comes from a subquery that might contain NULL.",
    "Use half-open ranges (`>= start AND < end`) for dates and timestamps.",
    "Filter in SQL rather than in application code so indexes can be used and less data is transferred.",
    "Select only the columns you need; avoid `SELECT *` in production queries.",
  ],

  interview: [
    {
      question: "Why does `WHERE col NOT IN (SELECT ...)` sometimes return no rows?",
      answer: "If the subquery returns any NULL, then for every row `col <> NULL` is NULL, so `NOT IN` evaluates to NULL or false, never true, and WHERE discards every row. Use `NOT EXISTS`, which only tests for the presence of matching rows, or exclude NULLs in the subquery.",
      level: "intermediate",
    },
    {
      question: "Explain SQL's three-valued logic.",
      answer: "Boolean expressions can be true, false or NULL (unknown). Comparisons involving NULL yield NULL. `TRUE OR NULL` is true and `FALSE AND NULL` is false because the result is determined regardless of the unknown; otherwise the result is NULL. WHERE, JOIN ON and HAVING keep rows only when the condition is true, while CHECK constraints *accept* rows when the condition is NULL.",
      level: "intermediate",
    },
    {
      question: "What is the difference between DISTINCT and DISTINCT ON?",
      answer: "DISTINCT removes rows that are duplicates across all selected columns. DISTINCT ON (exprs) is a PostgreSQL extension that keeps the first row for each distinct value of exprs, where first is determined by ORDER BY (which must begin with the same expressions). It is useful for 'latest row per group' queries.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cheap-computers",
      title: "Affordable computer accessories",
      difficulty: "easy",
      language: "sql",
      prompt: "Return the `name` and `price` of products in category `2` (Computers) that cost **less than 200**, ordered by `price` ascending.",
      requirements: ["Two conditions combined with AND", "Columns `name`, `price`", "Ordered by price ascending"],
      starter: `SELECT name, price
FROM products
WHERE category_id = 2;
`,
      hints: [
        "Add a second condition to the WHERE clause.",
        "Combine `category_id = 2` and `price < 200` with AND, then add `ORDER BY price`.",
      ],
      tests: [
        { description: "returns the two cheap computer products", expected: [{ name: "Wireless Mouse", price: 39.5 }, { name: "Mechanical Keyboard", price: 129 }] },
        { description: "ordered by price", orderMatters: true, expected: [{ name: "Wireless Mouse", price: 39.5 }, { name: "Mechanical Keyboard", price: 129 }] },
      ],
      solution: `SELECT name, price
FROM products
WHERE category_id = 2
  AND price < 200
ORDER BY price;`,
      explanation: "Both conditions must be true for a row to be kept. The two laptops fail `price < 200`; products in other categories fail `category_id = 2`.",
    },
    {
      kind: "code",
      id: "critical-reviews",
      title: "Reviews that need attention",
      difficulty: "medium",
      language: "sql",
      prompt: "Support wants every review that has **no text** (`body` is NULL) **or** a rating of **3 or less**. Return `id`, `rating` and `body`, ordered by `id`.",
      requirements: ["Handle NULL correctly", "Combine both conditions with OR", "Order by id"],
      starter: `SELECT id, rating, body
FROM reviews
WHERE body = NULL OR rating <= 3
ORDER BY id;
`,
      hints: [
        "Run the starter: review 11 (rating 4, no body) is missing. Why?",
        "`body = NULL` is never true. Use `body IS NULL`.",
      ],
      tests: [
        {
          description: "returns reviews 5, 9, 11 and 12",
          expected: [
            { id: 5, rating: 3, body: "Decent for the price." },
            { id: 9, rating: 2, body: "Uncomfortable after an hour." },
            { id: 11, rating: 4, body: null },
            { id: 12, rating: 3, body: "Fine, but the screen is small." },
          ],
        },
        {
          description: "ordered by id",
          orderMatters: true,
          hidden: true,
          expected: [
            { id: 5, rating: 3, body: "Decent for the price." },
            { id: 9, rating: 2, body: "Uncomfortable after an hour." },
            { id: 11, rating: 4, body: null },
            { id: 12, rating: 3, body: "Fine, but the screen is small." },
          ],
        },
      ],
      solution: `SELECT id, rating, body
FROM reviews
WHERE body IS NULL OR rating <= 3
ORDER BY id;`,
      explanation: "For review 11, `body = NULL` is NULL and `rating <= 3` is false; `NULL OR false` is NULL, so the row is dropped. `body IS NULL` is true, so `true OR false` keeps it.",
    },
    {
      kind: "code",
      id: "premium-countries",
      title: "Countries without duplicates",
      difficulty: "medium",
      language: "sql",
      prompt: "Return each distinct `country` that has at least one customer in tier `standard` **or** `gold`, as a single column `country`, ordered alphabetically. Use `IN` for the tier list. Each country must appear only once.",
      requirements: ["Use IN with two values", "Remove duplicates", "Order alphabetically"],
      starter: `SELECT country
FROM customers
WHERE tier IN ('standard', 'gold')
ORDER BY country;
`,
      hints: [
        "Run the starter: UK and Germany appear twice because two customers live in each.",
        "Add DISTINCT right after SELECT.",
      ],
      tests: [
        { description: "returns eight countries, each once", expected: [{ country: "Germany" }, { country: "Ghana" }, { country: "India" }, { country: "Italy" }, { country: "Japan" }, { country: "Korea" }, { country: "Portugal" }, { country: "UK" }] },
        { description: "alphabetical order", orderMatters: true, expected: [{ country: "Germany" }, { country: "Ghana" }, { country: "India" }, { country: "Italy" }, { country: "Japan" }, { country: "Korea" }, { country: "Portugal" }, { country: "UK" }] },
      ],
      solution: `SELECT DISTINCT country
FROM customers
WHERE tier IN ('standard', 'gold')
ORDER BY country;`,
      explanation: "IN is shorthand for two OR-ed equality tests, matching ten customers. Ava and Ben both live in the UK and Ivan and Lena both live in Germany, so without DISTINCT those countries appear twice. DISTINCT collapses identical rows; ORDER BY then sorts the remaining eight.",
    },
  ],

  quiz: [
    {
      id: "q-between",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`price BETWEEN 10 AND 20` includes products priced exactly 10 and exactly 20.",
      answer: true,
      explanation: "BETWEEN is inclusive on both ends: it means `price >= 10 AND price <= 20`.",
    },
    {
      id: "q-null-or",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `SELECT (NULL OR true) AS a, (NULL AND true) AS b;` return?",
      options: ["a = true, b = NULL", "a = NULL, b = NULL", "a = true, b = true", "a = NULL, b = false"],
      answer: 0,
      explanation: "OR with true is true regardless of the unknown. AND with true depends on the unknown value, so it is NULL.",
    },
    {
      id: "q-like",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which pattern matches 'Chef Knife' with `LIKE`?",
      options: ["'chef%'", "'C_ef%'", "'%Knife_'", "'Chef'"],
      answer: 1,
      optionNotes: ["LIKE is case-sensitive; use ILIKE for this.", null, "`_` requires exactly one more character after 'Knife'.", "Without wildcards LIKE requires an exact match."],
      explanation: "`_` matches exactly one character ('h') and `%` matches the rest. LIKE is case-sensitive, so 'chef%' does not match.",
    },
    {
      id: "q-not-in",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "`SELECT * FROM products WHERE id NOT IN (SELECT product_id FROM wishlist)` returns 0 rows although many products are not in any wishlist. What is the most likely cause?",
      options: ["NOT IN is not supported on integers", "wishlist.product_id contains at least one NULL", "The subquery returns too many rows", "NOT IN requires DISTINCT"],
      answer: 1,
      explanation: "One NULL in the NOT IN list makes the predicate NULL for every row. Use NOT EXISTS or filter NULLs out.",
    },
    {
      id: "q-distinct-on",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete: `SELECT ____ (customer_id) customer_id, id FROM orders ORDER BY customer_id, ordered_at DESC;` returns the latest order per customer. (Two words.)",
      accepted: ["DISTINCT ON"],
      explanation: "DISTINCT ON keeps the first row per customer_id according to the ORDER BY, i.e. the most recent order.",
    },
  ],

  recap: [
    "SELECT projects columns and expressions; WHERE keeps rows whose predicate is true.",
    "Comparisons with NULL yield NULL; use IS NULL and IS DISTINCT FROM.",
    "AND binds tighter than OR: parenthesise mixed conditions.",
    "BETWEEN is inclusive; IN is a list of OR-ed equalities; LIKE is case-sensitive, ILIKE is not.",
    "NOT IN with a NULL in the list returns no rows; prefer NOT EXISTS.",
    "DISTINCT removes duplicate rows; DISTINCT ON keeps the first row per group.",
  ],

  flashcards: [
    { id: "fc-3vl", kind: "concept", front: "Result of `NULL = NULL`?", back: "NULL (unknown), not true. Use `IS NULL` or `IS NOT DISTINCT FROM`." },
    { id: "fc-ilike", kind: "syntax", front: "Case-insensitive pattern match in PostgreSQL", back: "`name ILIKE '%laptop%'` (or `~*` for regex)." },
    { id: "fc-notin", kind: "mistake", front: "Why avoid NOT IN (subquery)?", back: "A single NULL in the subquery result makes the predicate never true: zero rows. Use NOT EXISTS." },
    { id: "fc-precedence", kind: "definition", front: "Logical operator precedence", back: "NOT > AND > OR. `a OR b AND c` = `a OR (b AND c)`." },
    { id: "fc-distinct-on", kind: "interview", front: "Latest row per group in one SELECT?", back: "`SELECT DISTINCT ON (group_col) ... ORDER BY group_col, ts DESC`." },
  ],

  references: [
    { label: "PostgreSQL docs: Queries – Table Expressions (WHERE)", url: "https://www.postgresql.org/docs/current/queries-table-expressions.html" },
    { label: "PostgreSQL docs: Comparison Functions and Operators", url: "https://www.postgresql.org/docs/current/functions-comparison.html" },
    { label: "PostgreSQL docs: Pattern Matching", url: "https://www.postgresql.org/docs/current/functions-matching.html" },
    { label: "PostgreSQL docs: SELECT DISTINCT", url: "https://www.postgresql.org/docs/current/sql-select.html#SQL-DISTINCT" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Sorting, limiting and expressions                                 */
/* -------------------------------------------------------------------------- */

const sortingLimitingExpressions: Lesson = {
  slug: "sorting-limiting-and-expressions",
  title: "ORDER BY, LIMIT, Pagination and Conditional Expressions",
  level: "beginner",
  minutes: 35,
  summary: "Sort results deterministically, control NULL placement, page through results with LIMIT/OFFSET and keyset pagination, and transform values with CASE, COALESCE, NULLIF and built-in string, numeric and date functions.",
  objectives: [
    "Sort by multiple keys, directions and expressions, controlling NULL placement",
    "Return top-N results with LIMIT and explain why OFFSET pagination degrades",
    "Implement keyset (cursor) pagination with a tie-breaker",
    "Use CASE, COALESCE and NULLIF to derive values and handle NULLs",
    "Apply common string, numeric and date/time functions",
  ],
  keyConcepts: ["ORDER BY", "ASC / DESC", "NULLS FIRST / LAST", "Deterministic ordering", "LIMIT / OFFSET", "FETCH FIRST", "Keyset pagination", "CASE", "COALESCE", "NULLIF"],

  what: `\`ORDER BY\` sorts the result by one or more expressions, each ascending (\`ASC\`, default) or descending (\`DESC\`). \`LIMIT n\` returns at most *n* rows and \`OFFSET m\` skips the first *m*: together they produce "top N" lists and pages.

**Conditional expressions** compute values row by row: \`CASE\` is SQL's if/else, \`COALESCE(a, b, …)\` returns the first non-NULL argument, and \`NULLIF(a, b)\` returns NULL when \`a = b\`. PostgreSQL also ships hundreds of built-in functions for strings (\`lower\`, \`concat\`, \`split_part\`), numbers (\`round\`, \`ceil\`) and dates (\`date_trunc\`, \`extract\`, \`age\`, \`to_char\`).`,

  why: `Every list in a user interface (newest orders, cheapest products, search results) needs a stable order and a page size. Getting this wrong causes visible bugs:

- **Unstable pages.** Sorting by a non-unique column (\`ordered_at\`) lets rows with equal values swap between requests, so users see duplicates or miss rows across pages.
- **Slow deep pages.** \`OFFSET 100000\` makes the database read and throw away 100,000 rows on every request. Keyset pagination stays fast at any depth.
- **NULL surprises.** In PostgreSQL NULLs sort *last* ascending and *first* descending, so "most recent first" may put rows with no date at the top.

Conditional expressions let the database return presentation-ready values (labels, defaults, safe ratios) in one round trip.`,

  how: `Sorting happens after SELECT in the logical order, so ORDER BY can reference output aliases or column positions (\`ORDER BY 2\`). Rows are compared key by key: the second key only breaks ties in the first, and so on.

The executor implements ORDER BY with a **Sort** node (quicksort in memory up to \`work_mem\`, otherwise an external merge sort on disk) or avoids sorting altogether by reading an **index** that is already in the requested order. With \`LIMIT\`, a Sort node switches to a **top-N heapsort** that only keeps the best *n* rows in memory.

\`OFFSET m\` is implemented by producing rows and discarding the first *m*, so cost grows linearly with the offset. **Keyset pagination** instead remembers the sort key of the last row shown and asks for rows *after* it: \`WHERE (ordered_at, id) > ($last_date, $last_id)\`. With an index on \`(ordered_at, id)\` the database seeks directly to that position.`,

  subtopics: [
    {
      title: "Multi-key ordering and NULL placement",
      body: `\`ORDER BY tier DESC, name\` sorts by tier descending, then by name ascending within each tier. Each key has its own direction.

In PostgreSQL, **NULL is treated as larger than every value**: NULLs come last in \`ASC\` and first in \`DESC\`. Override with \`NULLS FIRST\` or \`NULLS LAST\`. Text is sorted by the column's **collation**, so the order of accented or mixed-case strings depends on locale settings.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Top-level categories (parent_id NULL) first, then children by parent
SELECT name, parent_id
FROM categories
ORDER BY parent_id NULLS FIRST, name;`,
      },
    },
    {
      title: "Deterministic ordering and tie-breakers",
      body: `If the sort keys are not unique, the order among tied rows is **undefined** and may change between executions or after data changes. Several orders share a date in a real shop; with \`LIMIT\` this means the "top 10" can differ between two identical requests. Always end ORDER BY with a unique column (usually the primary key) when results are paged or compared.`,
    },
    {
      title: "LIMIT, OFFSET and FETCH FIRST",
      body: `\`LIMIT 10 OFFSET 20\` returns rows 21–30. The SQL-standard spelling is \`OFFSET 20 ROWS FETCH FIRST 10 ROWS ONLY\`; \`FETCH FIRST 3 ROWS WITH TIES\` also returns any rows tied with the last one. LIMIT without ORDER BY returns an arbitrary subset.

OFFSET pagination is simple but has two problems: cost grows with the page number, and rows inserted or deleted between requests shift every later page, causing duplicates or skipped rows.`,
    },
    {
      title: "Keyset (cursor) pagination",
      body: `Keyset pagination uses the last row of the previous page as a cursor. PostgreSQL supports **row-value comparison**, which compares tuples lexicographically: \`(a, b) > (x, y)\` means \`a > x OR (a = x AND b > y)\`. With an index on the same columns, each page is a fast index range scan regardless of depth.

Trade-offs: you cannot jump to "page 37" directly, and the sort key must be unique (add the id as a tie-breaker). APIs usually encode the cursor as an opaque token.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Page 1
SELECT id, ordered_at::text AS ordered_at FROM orders
ORDER BY ordered_at, id LIMIT 3;

-- Next page: rows after the last one seen ('2024-02-03', 3)
SELECT id, ordered_at::text AS ordered_at FROM orders
WHERE (ordered_at, id) > ('2024-02-03', 3)
ORDER BY ordered_at, id LIMIT 3;`,
      },
    },
    {
      title: "CASE, COALESCE and NULLIF",
      body: `**Searched CASE** evaluates conditions in order and returns the first match: \`CASE WHEN stock = 0 THEN 'out' WHEN stock < 20 THEN 'low' ELSE 'ok' END\`. Without ELSE, unmatched rows get NULL. **Simple CASE** compares one expression to values: \`CASE status WHEN 'paid' THEN 1 ... END\`. CASE is also the only reliable way to control evaluation order (for example to avoid a division by zero).

\`COALESCE(body, '(no comment)')\` supplies a default for NULL. \`NULLIF(stock, 0)\` turns a zero into NULL, which makes \`price / NULLIF(stock, 0)\` return NULL instead of raising "division by zero".`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT name, stock,
       CASE WHEN stock = 0  THEN 'out of stock'
            WHEN stock < 20 THEN 'low'
            ELSE 'ok' END              AS stock_status,
       round(price / NULLIF(stock, 0), 2) AS price_per_unit_in_stock
FROM products
WHERE id IN (1, 7, 8);`,
      },
    },
    {
      title: "String, numeric and date functions",
      body: `A selection of everyday functions:

| Kind | Examples |
|---|---|
| String | \`lower\`, \`upper\`, \`length\`, \`trim\`, \`left\`, \`substring\`, \`replace\`, \`split_part(email, '@', 2)\`, \`concat_ws(', ', city, country)\`, \`a || b\` |
| Numeric | \`round(x, 2)\`, \`ceil\`, \`floor\`, \`abs\`, \`greatest\`, \`least\`, \`mod\`, integer division \`7 / 2 = 3\` |
| Date/time | \`now()\`, \`current_date\`, \`date_trunc('month', ts)\`, \`extract(year FROM d)\`, \`age(a, b)\`, \`d + interval '7 days'\`, \`to_char(d, 'Mon YYYY')\` |

\`||\` returns NULL if any operand is NULL; \`concat\` and \`concat_ws\` skip NULLs. Integer division truncates: write \`7 / 2.0\` or cast to numeric for a fractional result.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT name,
       split_part(email, '@', 1)                     AS handle,
       concat_ws(', ', city, country)                AS location,
       to_char(signup_date, 'Mon YYYY')              AS joined,
       date_trunc('month', signup_date)::date::text  AS signup_month,
       ('2024-12-31'::date - signup_date)            AS days_until_year_end_2024
FROM customers
ORDER BY signup_date
LIMIT 5;`,
      },
    },
  ],

  syntax: {
    body: "Sorting, paging and conditional expressions:",
    code: {
      language: "sql",
      code: `SELECT col,
       CASE WHEN cond1 THEN v1 WHEN cond2 THEN v2 ELSE v3 END AS label,
       COALESCE(nullable_col, default_value)                  AS filled,
       NULLIF(a, b)                                           AS null_if_equal
FROM t
ORDER BY expr1 [ASC | DESC] [NULLS FIRST | NULLS LAST], unique_col
LIMIT n OFFSET m;                                  -- or: FETCH FIRST n ROWS ONLY

-- Keyset pagination: rows after the last (sort_key, id) returned
SELECT ... FROM t
WHERE (sort_key, id) > ($1, $2)
ORDER BY sort_key, id
LIMIT n;`,
    },
  },

  examples: [
    {
      id: "top-n",
      title: "Top 3 most expensive active products",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `SELECT name, price
FROM products
WHERE active
ORDER BY price DESC, id
LIMIT 3;`,
      explanation: "WHERE filters, ORDER BY sorts descending by price, LIMIT keeps the first three. The `id` tie-breaker makes the result deterministic if two products ever share a price.",
    },
    {
      id: "nulls-desc",
      title: "NULLs sort first in DESC order",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- Without NULLS LAST, categories with no parent appear first in DESC order
SELECT name, parent_id FROM categories ORDER BY parent_id DESC;

-- SELECT name, parent_id FROM categories ORDER BY parent_id DESC NULLS LAST;`,
      explanation: "PostgreSQL treats NULL as larger than any value, so DESC puts NULLs at the top. Add `NULLS LAST` (run the commented query) when \"missing\" values should go to the bottom, for example a leaderboard where some players have no score.",
    },
    {
      id: "case-sort",
      title: "Custom sort order with CASE",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- Show orders in workflow order rather than alphabetical status order
SELECT id, status
FROM orders
ORDER BY CASE status
           WHEN 'pending'   THEN 1
           WHEN 'paid'      THEN 2
           WHEN 'shipped'   THEN 3
           WHEN 'delivered' THEN 4
           ELSE 5
         END,
         id
LIMIT 8;`,
      explanation: "A simple CASE maps each status to its position in the workflow, and ORDER BY sorts by that number. Alphabetical order would put 'cancelled' first and 'shipped' last. An ENUM type (next module) bakes this order into the type itself.",
    },
    {
      id: "offset-vs-keyset",
      title: "OFFSET vs keyset: same page, different cost",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `-- Page 5 (3 rows per page) with OFFSET: the engine produces 15 rows and discards 12
SELECT id, ordered_at::text AS ordered_at
FROM orders ORDER BY ordered_at, id LIMIT 3 OFFSET 12;

-- The same page with keyset pagination, given the last row of page 4 was order 12 (2024-06-09)
SELECT id, ordered_at::text AS ordered_at
FROM orders
WHERE (ordered_at, id) > ('2024-06-09', 12)
ORDER BY ordered_at, id LIMIT 3;`,
      explanation: "Both queries return orders 13, 14 and 15. On 20 rows the difference is invisible, but OFFSET's work grows with the page number while keyset pagination, backed by an index on `(ordered_at, id)`, seeks directly to the start of the page. Keyset pages are also stable when new orders are inserted earlier in the list.",
    },
    {
      id: "report-row",
      title: "Real-world: presentation-ready product listing",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `SELECT id,
       initcap(name)                                   AS display_name,
       to_char(price, 'FM999G990D00')                  AS price_label,
       CASE WHEN NOT active THEN 'discontinued'
            WHEN stock = 0  THEN 'sold out'
            WHEN stock < 10 THEN 'only ' || stock || ' left'
            ELSE 'in stock' END                        AS availability,
       greatest(price - 10, 0)                         AS price_after_voucher
FROM products
ORDER BY active DESC, stock = 0, price DESC, id
LIMIT 8;`,
      explanation: "One query returns everything a product grid needs: formatted price, an availability label and a voucher price that never goes negative. The ORDER BY uses boolean expressions as keys (`false` sorts before `true`), so active, in-stock products come first. Keep heavy formatting in the application when it depends on the user's locale.",
    },
  ],

  internals: `### Sort strategies

\`EXPLAIN\` reveals how sorting is done:

- **Index Scan** in the requested order: no Sort node at all. An index on \`(ordered_at, id)\` serves both \`ORDER BY ordered_at, id\` and its exact reverse.
- **Sort** with \`Sort Method: quicksort Memory: 25kB\`: fits in \`work_mem\` (default 4 MB).
- \`Sort Method: external merge Disk: 10240kB\`: spilled to temporary files; consider more \`work_mem\` for that query or an index.
- \`Sort Method: top-N heapsort\`: used with LIMIT, keeping only N rows in a bounded heap.
- **Incremental Sort** (PostgreSQL 13+): when input is already sorted by a prefix of the keys (e.g. from an index on \`customer_id\`), only groups of equal prefixes are sorted.

### Why OFFSET is linear

The executor has no way to skip rows without producing them: the Limit node pulls and discards \`OFFSET\` rows from its child before returning any. With a matching index this still means walking \`OFFSET\` index entries and visiting heap pages.

### Expression evaluation

Expressions are compiled into a flat program of steps evaluated per row; with \`jit = on\` and expensive queries, PostgreSQL can JIT-compile them using LLVM. Functions are marked \`IMMUTABLE\`, \`STABLE\` or \`VOLATILE\`: \`now()\` is stable (same value throughout a statement, in fact the transaction start time), while \`clock_timestamp()\` is volatile and changes on every call.`,

  mistakes: [
    {
      title: "Paginating without a unique tie-breaker",
      explanation: "Rows with equal sort keys can come back in a different order on each request, so they appear on two pages or on none.",
      wrong: { language: "sql", code: `SELECT id FROM orders ORDER BY ordered_at LIMIT 10 OFFSET 10;` },
      right: { language: "sql", code: `SELECT id FROM orders ORDER BY ordered_at, id LIMIT 10 OFFSET 10;` },
    },
    {
      title: "Concatenating with || when a value may be NULL",
      explanation: "`'a' || NULL` is NULL, so one missing value wipes out the whole string. Use `concat`/`concat_ws` or COALESCE.",
      wrong: { language: "sql", code: `SELECT name || ': ' || body AS line FROM reviews;  -- NULL for review 11` },
      right: { language: "sql", code: `SELECT name || ': ' || COALESCE(body, '(no comment)') AS line FROM ...;\n-- or concat_ws(': ', name, body)` },
    },
    {
      title: "Integer division where a fraction is expected",
      explanation: "Dividing two integers truncates toward zero: `5 / 2 = 2`. Cast one operand to numeric.",
      wrong: { language: "sql", code: `SELECT 5 / 2 AS ratio;      -- 2` },
      right: { language: "sql", code: `SELECT 5 / 2.0 AS ratio;    -- 2.5000000000000000\nSELECT 5::numeric / 2;     -- 2.5000000000000000` },
    },
    {
      title: "Using deep OFFSET pages for infinite scroll",
      explanation: "Every additional page makes the query slower, and concurrent inserts shift rows between pages. Use keyset pagination with an index on the sort keys.",
    },
  ],

  bestPractices: [
    "End every paginated ORDER BY with a unique column such as the primary key.",
    "Use keyset pagination for feeds, infinite scroll and APIs; reserve OFFSET for small, admin-style tables.",
    "Create an index matching the ORDER BY (and filter) of hot listing queries so no Sort node is needed.",
    "State NULLS FIRST/LAST explicitly when NULLs can appear in a sort key.",
    "Protect divisions with NULLIF(divisor, 0) and defaults with COALESCE.",
    "Format for display (currency, locale-specific dates) in the application layer when it depends on the user's locale.",
  ],

  interview: [
    {
      question: "Why is OFFSET pagination slow for deep pages, and what is the alternative?",
      answer: "OFFSET n forces the executor to produce and discard n rows before returning the page, so cost grows linearly with depth, and concurrent inserts/deletes shift rows between pages. Keyset pagination stores the sort key of the last row (plus a unique tie-breaker) and queries `WHERE (key, id) > ($1, $2) ORDER BY key, id LIMIT n`. With an index on `(key, id)` each page is an index range scan of n rows, independent of depth.",
      level: "intermediate",
    },
    {
      question: "Where do NULLs sort in PostgreSQL by default?",
      answer: "NULLs are considered larger than any non-NULL value: last in ascending order, first in descending order. Override with NULLS FIRST / NULLS LAST. An index can be created with the same NULLS option so it can serve the ORDER BY.",
      level: "beginner",
    },
    {
      question: "How do you avoid a division-by-zero error in SQL?",
      answer: "Wrap the divisor in NULLIF: `a / NULLIF(b, 0)` yields NULL when b is zero, optionally wrapped in COALESCE to provide a default. A CASE expression also works and guarantees evaluation order, whereas WHERE conditions are not guaranteed to short-circuit.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "stock-report",
      title: "Stock status labels",
      difficulty: "easy",
      language: "sql",
      prompt: "For products with **stock below 50**, return `name`, `stock` and `stock_status`, where `stock_status` is `'out of stock'` when stock is 0, `'low'` when stock is below 20, and `'ok'` otherwise. Order by `stock`, then `name`.",
      requirements: ["Use a searched CASE expression", "Alias it stock_status", "Filter stock < 50", "ORDER BY stock, name"],
      starter: `SELECT name, stock
FROM products
WHERE stock < 50
ORDER BY stock, name;
`,
      hints: [
        "CASE conditions are checked top to bottom; put `stock = 0` first.",
        "`CASE WHEN stock = 0 THEN 'out of stock' WHEN stock < 20 THEN 'low' ELSE 'ok' END AS stock_status`.",
      ],
      tests: [
        {
          description: "returns eight labelled products",
          expected: [
            { name: "Studio Monitor", stock: 0, stock_status: "out of stock" },
            { name: "Retro Radio", stock: 5, stock_status: "low" },
            { name: "Espresso Machine", stock: 8, stock_status: "low" },
            { name: "Laptop Pro 14", stock: 12, stock_status: "low" },
            { name: "Laptop Air 13", stock: 25, stock_status: "ok" },
            { name: "Noise-Cancelling Headphones", stock: 30, stock_status: "ok" },
            { name: "Chef Knife", stock: 40, stock_status: "ok" },
            { name: "Bluetooth Speaker", stock: 45, stock_status: "ok" },
          ],
        },
        {
          description: "ordered by stock then name",
          orderMatters: true,
          hidden: true,
          expected: [
            { name: "Studio Monitor", stock: 0, stock_status: "out of stock" },
            { name: "Retro Radio", stock: 5, stock_status: "low" },
            { name: "Espresso Machine", stock: 8, stock_status: "low" },
            { name: "Laptop Pro 14", stock: 12, stock_status: "low" },
            { name: "Laptop Air 13", stock: 25, stock_status: "ok" },
            { name: "Noise-Cancelling Headphones", stock: 30, stock_status: "ok" },
            { name: "Chef Knife", stock: 40, stock_status: "ok" },
            { name: "Bluetooth Speaker", stock: 45, stock_status: "ok" },
          ],
        },
      ],
      solution: `SELECT name,
       stock,
       CASE WHEN stock = 0  THEN 'out of stock'
            WHEN stock < 20 THEN 'low'
            ELSE 'ok'
       END AS stock_status
FROM products
WHERE stock < 50
ORDER BY stock, name;`,
      explanation: "CASE returns the result of the first WHEN that is true. Because `stock = 0` is checked first, the Studio Monitor gets 'out of stock' rather than 'low'.",
    },
    {
      kind: "code",
      id: "keyset-page",
      title: "Fetch the next page with keyset pagination",
      difficulty: "medium",
      language: "sql",
      prompt: "An API lists orders sorted by `ordered_at`, then `id`, three per page. The last order on the current page was **id 12, ordered on 2024-06-09**. Return the next page: `id` and `ordered_at` (as text). Do not use OFFSET.",
      requirements: ["Use a row-value comparison on (ordered_at, id)", "ORDER BY ordered_at, id", "LIMIT 3, no OFFSET"],
      starter: `SELECT id, ordered_at::text AS ordered_at
FROM orders
ORDER BY ordered_at, id
LIMIT 3;
`,
      hints: [
        "You need rows that come *after* ('2024-06-09', 12) in (ordered_at, id) order.",
        "`WHERE (ordered_at, id) > ('2024-06-09', 12)`.",
      ],
      tests: [
        {
          description: "returns orders 13, 14 and 15",
          expected: [
            { id: 13, ordered_at: "2024-06-30" },
            { id: 14, ordered_at: "2024-07-04" },
            { id: 15, ordered_at: "2024-07-19" },
          ],
        },
        {
          description: "in page order",
          orderMatters: true,
          expected: [
            { id: 13, ordered_at: "2024-06-30" },
            { id: 14, ordered_at: "2024-07-04" },
            { id: 15, ordered_at: "2024-07-19" },
          ],
        },
      ],
      solution: `SELECT id, ordered_at::text AS ordered_at
FROM orders
WHERE (ordered_at, id) > ('2024-06-09', 12)
ORDER BY ordered_at, id
LIMIT 3;`,
      explanation: "The row comparison is lexicographic: a row qualifies if its date is later, or the date is equal and the id is larger. The id tie-breaker guarantees no order is skipped or repeated when several share a date.",
    },
    {
      kind: "code",
      id: "review-lines",
      title: "Default text for missing values",
      difficulty: "medium",
      language: "sql",
      prompt: "For reviews of products `6` and `13`, return `id` and `body`, replacing a missing body with the text `'(no comment)'`. Order by `id`.",
      requirements: ["Filter with IN", "Use COALESCE", "Keep the column name `body`"],
      starter: `SELECT id, body
FROM reviews
WHERE product_id IN (6, 13)
ORDER BY id;
`,
      hints: ["Which function returns its first non-NULL argument?", "`COALESCE(body, '(no comment)') AS body`."],
      tests: [
        {
          description: "replaces the NULL body",
          expected: [
            { id: 5, body: "Decent for the price." },
            { id: 7, body: "Essential reading." },
            { id: 8, body: "Dense but worth it." },
            { id: 11, body: "(no comment)" },
          ],
        },
        {
          description: "ordered by id",
          orderMatters: true,
          expected: [
            { id: 5, body: "Decent for the price." },
            { id: 7, body: "Essential reading." },
            { id: 8, body: "Dense but worth it." },
            { id: 11, body: "(no comment)" },
          ],
        },
      ],
      solution: `SELECT id, COALESCE(body, '(no comment)') AS body
FROM reviews
WHERE product_id IN (6, 13)
ORDER BY id;`,
      explanation: "COALESCE evaluates its arguments left to right and returns the first that is not NULL. Review 11 has no body, so the default is used; the alias keeps the output column named `body`.",
    },
  ],

  quiz: [
    {
      id: "q-nulls-asc",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "In `SELECT name FROM categories ORDER BY parent_id;`, where do the three categories with NULL parent_id appear?",
      options: ["First", "Last", "Randomly", "They are excluded"],
      answer: 1,
      explanation: "PostgreSQL sorts NULLs as larger than any value, so they come last in ascending order (first in descending).",
    },
    {
      id: "q-offset",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With an index on the sort column, `LIMIT 20 OFFSET 100000` is as fast as `LIMIT 20 OFFSET 0`.",
      answer: false,
      explanation: "The executor still produces and discards 100,000 rows (walking index entries and heap pages). Keyset pagination avoids this.",
    },
    {
      id: "q-nullif",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `SELECT 10 / NULLIF(0, 0) AS r;` return?",
      options: ["0", "An error: division by zero", "NULL", "10"],
      answer: 2,
      explanation: "NULLIF(0, 0) is NULL, and any arithmetic with NULL yields NULL instead of raising an error.",
    },
    {
      id: "q-int-div",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `SELECT 7 / 2 AS r;` return in PostgreSQL?",
      options: ["3.5", "3", "4", "An error"],
      answer: 1,
      explanation: "Both operands are integers, so integer division truncates to 3. Use `7 / 2.0` for 3.5.",
    },
    {
      id: "q-keyset-tie",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "An API paginates with `WHERE ordered_at > $last ORDER BY ordered_at LIMIT 10`. Users report missing orders. Why?",
      options: [
        "ordered_at should be cast to text",
        "Orders sharing the last row's ordered_at value are skipped on the next page",
        "LIMIT must be combined with OFFSET",
        "The ORDER BY should be descending",
      ],
      answer: 1,
      explanation: "If the page ends in the middle of rows with equal dates, `> $last` skips the remaining ones. Add a unique tie-breaker: `WHERE (ordered_at, id) > ($1, $2) ORDER BY ordered_at, id`.",
    },
  ],

  recap: [
    "ORDER BY sorts by keys in sequence; each key can be ASC/DESC with NULLS FIRST/LAST.",
    "PostgreSQL sorts NULLs last ascending and first descending by default.",
    "Always include a unique tie-breaker when paginating.",
    "OFFSET cost grows with depth; keyset pagination with a row-value comparison stays fast.",
    "CASE is SQL's if/else; COALESCE supplies defaults; NULLIF prevents division by zero.",
    "Integer division truncates; `||` propagates NULL while concat_ws skips it.",
  ],

  flashcards: [
    { id: "fc-keyset", kind: "syntax", front: "Keyset pagination predicate", back: "`WHERE (sort_key, id) > ($last_key, $last_id) ORDER BY sort_key, id LIMIT n`" },
    { id: "fc-nulls", kind: "definition", front: "Default NULL sort position in PostgreSQL", back: "NULLs are larger than any value: last in ASC, first in DESC." },
    { id: "fc-coalesce", kind: "definition", front: "COALESCE(a, b, c)", back: "Returns the first non-NULL argument (NULL if all are NULL)." },
    { id: "fc-tiebreak", kind: "mistake", front: "Why add `id` to ORDER BY when paginating?", back: "Without a unique tie-breaker, tied rows can reorder between requests, causing duplicates or gaps across pages." },
    { id: "fc-topn", kind: "interview", front: "What sort method does PostgreSQL use for ORDER BY ... LIMIT 10?", back: "Top-N heapsort: keeps only the best 10 rows in a bounded heap (unless an index already provides the order)." },
  ],

  references: [
    { label: "PostgreSQL docs: Sorting Rows (ORDER BY)", url: "https://www.postgresql.org/docs/current/queries-order.html" },
    { label: "PostgreSQL docs: LIMIT and OFFSET", url: "https://www.postgresql.org/docs/current/queries-limit.html" },
    { label: "PostgreSQL docs: Conditional Expressions", url: "https://www.postgresql.org/docs/current/functions-conditional.html" },
    { label: "PostgreSQL docs: Date/Time Functions", url: "https://www.postgresql.org/docs/current/functions-datetime.html" },
    { label: "PostgreSQL docs: String Functions", url: "https://www.postgresql.org/docs/current/functions-string.html" },
  ],
};

const queryingData: Module = {
  slug: "querying-data",
  title: "Querying Data: SELECT, WHERE, ORDER BY and Expressions",
  level: "beginner",
  introduction: `This module teaches the everyday core of SQL: reading rows from a single table, filtering them precisely (including the NULL edge cases that trip up experienced developers), sorting and paginating results in a way that scales, and shaping values with CASE, COALESCE and built-in functions. Everything here is a building block for joins, aggregation and window functions later in the course.`,
  objectives: [
    "Write SELECT queries with explicit columns, expressions and aliases",
    "Filter rows with WHERE using correct three-valued logic",
    "Sort deterministically and paginate with LIMIT/OFFSET and keyset pagination",
    "Transform values with CASE, COALESCE, NULLIF and built-in functions",
  ],
  lessons: [selectAndWhere, sortingLimitingExpressions],
  quiz: [
    {
      id: "m2-where-null",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`reviews` has 12 rows, one with a NULL `body`. How many rows does `SELECT count(*) FROM reviews WHERE body <> 'Essential reading.';` count?",
      options: ["12", "11", "10", "0"],
      answer: 2,
      explanation: "One row equals 'Essential reading.' (false) and one row has NULL body (`NULL <> '...'` is NULL). Both are excluded, leaving 10.",
    },
    {
      id: "m2-order-alias",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "ORDER BY can reference a column alias defined in the SELECT list.",
      answer: true,
      explanation: "ORDER BY is evaluated after SELECT, so aliases are available there (unlike in WHERE).",
    },
    {
      id: "m2-pagination",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A mobile feed with infinite scroll over 50 million posts gets slower the further users scroll. What change helps most?",
      options: [
        "Increase the page size",
        "Switch from OFFSET to keyset pagination on (created_at, id) with a matching index",
        "Add DISTINCT to the query",
        "Sort in the application instead of the database",
      ],
      answer: 1,
      explanation: "Keyset pagination makes each page an index range scan of constant cost, independent of how deep the user scrolls.",
    },
    {
      id: "m2-ops",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which predicates match the customer named 'Ava Patel'? (Select all that apply)",
      options: ["name LIKE 'Ava%'", "name ILIKE 'ava%'", "name LIKE 'ava%'", "name IN ('Ava Patel', NULL)"],
      answers: [0, 1, 3],
      explanation: "LIKE is case-sensitive, so 'ava%' fails; ILIKE ignores case. `IN ('Ava Patel', NULL)` is `name = 'Ava Patel' OR name = NULL`, which is `true OR NULL` = true.",
    },
    {
      id: "m2-case",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `SELECT CASE WHEN 5 > 3 THEN 'a' WHEN 5 > 1 THEN 'b' END;` return?",
      options: ["'a'", "'b'", "'a' and 'b'", "NULL"],
      answer: 0,
      explanation: "CASE returns the result of the first true condition and stops.",
    },
  ],
  assignment: {
    title: "Build the queries behind a product catalogue page",
    brief: "Write the SQL a shop's catalogue page would run against the shop dataset: search, filters, labels and stable pagination.",
    requirements: [
      "A search query that matches products by case-insensitive substring of the name",
      "Optional filters for a price range (inclusive) and a list of category ids, written so a NULL parameter disables the filter",
      "An `availability` label computed with CASE (discontinued / sold out / low / in stock)",
      "Keyset pagination by price descending with the id as tie-breaker, with a worked example fetching page 2",
    ],
    acceptanceCriteria: [
      "Every query has a deterministic ORDER BY ending in a unique column",
      "No query uses `= NULL` or NOT IN over a nullable list",
      "Page 1 and page 2 together return each product at most once and no product is skipped",
    ],
    stretchGoals: ["Use EXPLAIN on each query and note whether a Sort node appears; propose an index that removes it"],
  },
  summary: [
    "WHERE keeps rows whose predicate is true; NULL comparisons are unknown and filtered out.",
    "Use IS NULL, IS DISTINCT FROM and NOT EXISTS to stay safe around NULLs.",
    "ORDER BY with a unique tie-breaker makes results deterministic; NULLs sort last ascending by default.",
    "Keyset pagination scales where OFFSET does not.",
    "CASE, COALESCE, NULLIF and built-in functions shape values inside the query.",
  ],
};

export default queryingData;
