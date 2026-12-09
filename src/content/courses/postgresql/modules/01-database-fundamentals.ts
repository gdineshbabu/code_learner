import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Database fundamentals and the relational model                    */
/* -------------------------------------------------------------------------- */

const relationalDatabases: Lesson = {
  slug: "relational-databases",
  title: "Database Fundamentals and the Relational Model",
  level: "beginner",
  minutes: 30,
  summary: "What a database management system does for you, how the relational model organises data into tables linked by keys, and where PostgreSQL fits.",
  objectives: [
    "Explain what a DBMS provides beyond storing data in files",
    "Describe tables, rows, columns, schemas and keys in relational terms",
    "Explain how a foreign key links two tables and why data is split across tables",
    "Distinguish OLTP and OLAP workloads and relational from non-relational stores",
  ],
  keyConcepts: ["DBMS", "Relation (table)", "Tuple (row)", "Attribute (column)", "Primary key", "Foreign key", "Schema", "NULL", "OLTP vs OLAP"],

  what: `A **database** is an organised, persistent collection of data. A **database management system (DBMS)** is the software that stores that data on disk and lets many programs read and change it *safely* at the same time.

A **relational database** stores data in **tables** (formally *relations*). Each table has a fixed set of named, typed **columns** (*attributes*) and any number of **rows** (*tuples*). Tables are connected by **keys**: a *primary key* uniquely identifies each row, and a *foreign key* in another table refers to it.

**PostgreSQL** ("Postgres") is an open-source, object-relational DBMS that has been developed since 1986 (as POSTGRES at UC Berkeley) and is known for standards compliance, extensibility and reliability. You talk to it with **SQL**.`,

  why: `Writing application data to plain files works until it does not:

- **Concurrency.** Two web requests updating the same JSON file at once silently lose one update. A DBMS coordinates concurrent readers and writers.
- **Crash safety.** A power cut halfway through writing a file corrupts it. A DBMS guarantees a change is either fully saved or not at all (transactions and the write-ahead log).
- **Integrity.** Nothing stops a file from containing an order for a customer that does not exist. A DBMS enforces types and constraints on every write.
- **Querying.** Answering "total revenue per country last quarter" over files means writing and optimising loops by hand. SQL describes the result and the DBMS finds an efficient way to compute it, using indexes.

Almost every production backend (payments, bookings, inventory, user accounts) relies on these guarantees.`,

  how: `The relational model, introduced by E. F. Codd in 1970, rests on a few ideas:

1. **Everything is a table.** Data and query results are both sets of rows with the same columns, so the output of one query can be the input of another.
2. **Rows are identified by values, not positions.** There is no "row 5"; you find rows by the values in their key columns. Without \`ORDER BY\`, row order is undefined.
3. **Relationships are values too.** \`orders.customer_id = 3\` links an order to the customer whose \`id\` is 3. No pointers are stored; the database follows the relationship by matching values (a *join*).
4. **Each fact is stored once.** A customer's email lives in one row of \`customers\`; every order refers to it by id. Updating the email updates it everywhere.
5. **Declarative access.** You state *what* rows you want; the DBMS's planner decides *how* (which index, which join algorithm).

PostgreSQL implements this as a **client/server** system: your application (or \`psql\`) opens a connection to the server, sends SQL text, and receives rows back.`,

  subtopics: [
    {
      title: "Tables, rows, columns and schemas",
      body: `A **table** defines a shape: column names, a data type per column, and rules (constraints). Every row must fit that shape. A **schema** is a namespace that groups tables (PostgreSQL's default schema is \`public\`), and a **database** contains schemas. A single PostgreSQL server (a *cluster*) hosts many databases.

| Relational term | Everyday term | Example in our shop dataset |
|---|---|---|
| Relation | Table | \`customers\` |
| Tuple | Row | (1, 'Ava Patel', 'ava@example.com', …) |
| Attribute | Column | \`email\` (type \`text\`) |
| Domain | Data type + constraints | \`tier\` must be standard, gold or platinum |`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- Which tables exist in this database, and how many columns does each have?
SELECT table_name, count(*) AS column_count
FROM information_schema.columns
WHERE table_schema = 'public'
GROUP BY table_name
ORDER BY table_name;`,
      },
    },
    {
      title: "Keys: identifying and linking rows",
      body: `A **primary key** is a column (or set of columns) whose values are unique and never NULL, so it identifies exactly one row: \`customers.id\`. A **foreign key** is a column whose values must match a primary (or unique) key in another table: \`orders.customer_id\` references \`customers.id\`. The database rejects an order for customer 999 if no such customer exists.

Keys can be **surrogate** (an arbitrary generated number such as \`id\`) or **natural** (a real-world value such as an ISBN or email). Composite keys use several columns: \`order_items\` is keyed by \`(order_id, product_id)\`.

Constraints are covered in depth in the *Data Types and Constraints* module.`,
    },
    {
      title: "NULL: the absence of a value",
      body: `\`NULL\` means "unknown" or "not applicable", not zero and not an empty string. In our dataset, top-level categories have \`parent_id\` NULL and one review has a NULL \`body\`. Comparisons with NULL produce NULL (unknown), never true, so \`WHERE parent_id = NULL\` matches nothing; use \`IS NULL\`. This three-valued logic is a frequent source of bugs and is covered in detail in the *Querying Data* module.`,
    },
    {
      title: "OLTP vs OLAP, and relational vs non-relational",
      body: `**OLTP** (online transaction processing) workloads run many small, concurrent reads and writes that touch a few rows each: "place this order", "show this user's cart". **OLAP** (analytical processing) runs fewer, large queries that scan and aggregate millions of rows: "revenue by month by region". PostgreSQL is primarily an OLTP database that handles moderate analytics well; very large analytical workloads often move to columnar stores.

**Non-relational** (NoSQL) databases trade parts of the relational model for other properties: key-value stores (Redis) for speed, document stores (MongoDB) for flexible nested data, wide-column stores (Cassandra) for massive write throughput. PostgreSQL blurs the line with \`JSONB\` columns, which you will use later in the course.`,
    },
    {
      title: "Where PostgreSQL fits",
      body: `PostgreSQL is a general-purpose relational database with strong SQL-standard support, ACID transactions, rich types (arrays, ranges, JSONB, UUID, geometric types), and an extension system (PostGIS for geospatial, pgvector for embeddings, pg_stat_statements for query statistics). New major versions ship yearly and each is supported for five years. This course targets **PostgreSQL 17**; the in-browser playground runs PGlite, a WebAssembly build of PostgreSQL, so everything you type executes in a real Postgres engine.`,
    },
  ],

  syntax: {
    body: "A relational schema is just a set of table definitions. This is a simplified version of two tables from the shop dataset that every exercise uses:",
    code: {
      language: "sql",
      code: `CREATE TABLE customers (
  id          integer PRIMARY KEY,          -- identifies each row
  name        text    NOT NULL,
  email       text    NOT NULL UNIQUE,      -- no two customers share an email
  country     text    NOT NULL,
  signup_date date    NOT NULL
);

CREATE TABLE orders (
  id          integer PRIMARY KEY,
  customer_id integer NOT NULL REFERENCES customers(id),  -- foreign key
  status      text    NOT NULL,
  ordered_at  date    NOT NULL
);`,
    },
  },

  examples: [
    {
      id: "first-look",
      title: "A first look at a table",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `SELECT id, name, city, country, tier
FROM customers
ORDER BY id;`,
      explanation: "Each row is one customer and every row has exactly the same columns. The `id` column is the primary key: no two rows share it. Try removing `ORDER BY id`: the rows may come back in any order, because a table is a *set* of rows, not a list.",
    },
    {
      id: "follow-fk",
      title: "Following a foreign key by value",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- Order 4 belongs to which customer?
SELECT id, customer_id, status, ordered_at::text AS ordered_at
FROM orders
WHERE id = 4;

-- Look the customer up by the value stored in customer_id
SELECT id, name, email
FROM customers
WHERE id = 1;`,
      explanation: "The order row does not contain the customer's name, only `customer_id = 1`. To find the name you match that value against `customers.id`. The playground shows the result of the *last* statement. Joins (covered later) do this matching for many rows at once.",
    },
    {
      id: "fk-protects",
      title: "The database enforces relationships",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- Customer 999 does not exist, so this insert is rejected.
-- Run it and read the error message.
INSERT INTO orders (id, customer_id, status, ordered_at)
VALUES (100, 999, 'pending', '2024-10-01');`,
      explanation: "PostgreSQL raises `insert or update on table \"orders\" violates foreign key constraint \"orders_customer_id_fkey\"`. With plain files, this orphaned order would have been saved silently and caused bugs later. Integrity rules live in the database so every application that writes to it obeys them.",
    },
    {
      id: "one-fact-once",
      title: "Each fact stored once",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `-- Ava changes her email. One UPDATE fixes it for all of her orders,
-- because orders store only her id, not a copy of her email.
UPDATE customers SET email = 'ava.patel@example.com' WHERE id = 1;

SELECT o.id AS order_id, c.name, c.email
FROM orders AS o
JOIN customers AS c ON c.id = o.customer_id
WHERE c.id = 1
ORDER BY o.id;`,
      explanation: "Ava has three orders, and all of them now show the new email because the email exists in exactly one row. If each order had stored its own copy, you would need to update every copy and could miss some: an *update anomaly*. Avoiding this is the goal of normalization, covered in the Database Design module.",
    },
    {
      id: "catalog",
      title: "Real-world: the database describes itself",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `-- Every foreign key in the schema, from the system catalog
SELECT conrelid::regclass  AS from_table,
       confrelid::regclass AS to_table,
       conname             AS constraint_name
FROM pg_constraint
WHERE contype = 'f'
ORDER BY conrelid::regclass::text, conname;`,
      explanation: "PostgreSQL stores metadata about tables, columns and constraints in tables of its own: the **system catalog** (`pg_class`, `pg_attribute`, `pg_constraint`, …) and the standard `information_schema` views. Migration tools, ORMs and admin UIs read these to discover a schema. Here you can see every relationship in the shop dataset, including the self-references `categories → categories` and `employees → employees`.",
    },
  ],

  internals: `### What happens when you connect and query

1. **Connection.** The client opens a TCP (or Unix socket) connection to the \`postgres\` server process (historically called the *postmaster*). It authenticates the user and **forks a dedicated backend process** for this connection. One connection = one OS process, which is why connections are relatively expensive (see *Connection pooling* later).
2. **Parse and plan.** The backend parses the SQL text, checks names against the catalog, rewrites views, and the **planner** chooses an execution plan using table statistics.
3. **Execute.** The executor reads **8 kB pages** from the table files. Pages are cached in **shared buffers**, a shared memory area used by all backends; on a cache miss the page is read from the OS.
4. **Writes.** Changes are recorded first in the **write-ahead log (WAL)** and the WAL is flushed to disk on commit. Data pages are written later by the background writer and checkpointer. After a crash, Postgres replays the WAL to restore committed changes.

### On disk

Each table is stored as one or more files under the data directory (\`base/<database oid>/<relfilenode>\`), split into 1 GB segments. A row is stored as a *tuple* with a header containing visibility information (\`xmin\`, \`xmax\`) used by MVCC, which you will study in the Transactions module.

> [!NOTE]
> PGlite, which powers this playground, runs the same PostgreSQL code compiled to WebAssembly in single-user mode, so there is one "backend" and no network. Everything about SQL semantics, planning and MVCC behaves like a normal server.`,

  mistakes: [
    {
      title: "Relying on the order rows happen to come back in",
      explanation: "Tables are unordered sets. Rows often come back in insertion order on a fresh table, but after updates, deletes, vacuum or a different plan, the order changes. If order matters, say so with `ORDER BY`.",
      wrong: { language: "sql", code: `-- "Latest" order? Not guaranteed.\nSELECT id, ordered_at FROM orders LIMIT 1;` },
      right: { language: "sql", code: `SELECT id, ordered_at FROM orders\nORDER BY ordered_at DESC, id DESC\nLIMIT 1;` },
    },
    {
      title: "Copying related data into every row",
      explanation: "Storing the customer's name and email on every order looks convenient but means one fact lives in many places. Updates must touch every copy, and copies drift apart. Store the customer once and reference it by key.",
      wrong: { language: "sql", code: `CREATE TABLE orders (\n  id integer PRIMARY KEY,\n  customer_name  text,\n  customer_email text,   -- duplicated on every order\n  status text\n);` },
      right: { language: "sql", code: `CREATE TABLE orders (\n  id integer PRIMARY KEY,\n  customer_id integer NOT NULL REFERENCES customers(id),\n  status text NOT NULL\n);` },
    },
    {
      title: "Treating NULL as a normal value",
      explanation: "`NULL = NULL` is not true; it is NULL (unknown). Filters written with `= NULL` silently return no rows.",
      wrong: { language: "sql", code: `SELECT name FROM categories WHERE parent_id = NULL;  -- 0 rows` },
      right: { language: "sql", code: `SELECT name FROM categories WHERE parent_id IS NULL; -- Electronics, Home, Books` },
    },
  ],

  bestPractices: [
    "Model each real-world entity (customer, product, order) as its own table and link tables with foreign keys.",
    "Give every table a primary key; tables without one cannot reliably identify, update or replicate individual rows.",
    "Let the database enforce integrity (types, NOT NULL, UNIQUE, CHECK, foreign keys) instead of trusting every application to validate correctly.",
    "Always use `ORDER BY` when the order of results matters to your application.",
    "Use the system catalog or `information_schema` (or `\\d table` in psql) to inspect a schema rather than guessing column names.",
  ],

  interview: [
    {
      question: "What is the difference between a database and a DBMS?",
      answer: "The database is the stored data. The DBMS is the software that manages it: storage layout, query processing, concurrency control, crash recovery, security and integrity enforcement. PostgreSQL is a DBMS; the `shop` data it manages is a database.",
      level: "beginner",
    },
    {
      question: "What is a foreign key and what problem does it solve?",
      answer: "A foreign key is a column (or columns) whose values must match a primary or unique key in another (or the same) table. It enforces **referential integrity**: you cannot insert an order for a customer that does not exist, and by default you cannot delete a customer who still has orders. Without it, orphaned rows accumulate and joins silently drop data.",
      level: "beginner",
    },
    {
      question: "Why are rows in a relational table considered unordered?",
      answer: "The relational model defines a relation as a *set* of tuples, which has no order. Physically, PostgreSQL stores rows in heap pages where updates create new row versions in free space, so physical order changes over time, and the planner may read rows via an index or in parallel. Only `ORDER BY` guarantees an order.",
      level: "intermediate",
    },
    {
      question: "When would you choose PostgreSQL over a document database?",
      answer: "When data is naturally relational (entities with relationships), when you need multi-row transactions with strong consistency, ad-hoc queries and joins, and integrity constraints. A document store fits data accessed as whole self-contained documents with few cross-document relationships. PostgreSQL's JSONB lets you mix both: relational core tables with flexible JSON attributes.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "german-customers",
      title: "Customers in one country",
      difficulty: "easy",
      language: "sql",
      prompt: "Return the `name` and `city` of every customer whose `country` is `'Germany'`, ordered by `name`.",
      requirements: ["Select exactly the columns `name` and `city`", "Filter on the `country` column", "Order by `name` ascending"],
      expectedOutput: "Ivan Petrov | Berlin\nLena Fischer | Berlin",
      starter: `-- Write your query against the customers table
`,
      hints: [
        "Start with `SELECT name, city FROM customers`.",
        "Add `WHERE country = 'Germany'` (string literals use single quotes).",
        "Finish with `ORDER BY name`.",
      ],
      tests: [
        { description: "returns the two German customers", expected: [{ name: "Ivan Petrov", city: "Berlin" }, { name: "Lena Fischer", city: "Berlin" }] },
        { description: "rows are ordered by name", expected: [{ name: "Ivan Petrov", city: "Berlin" }, { name: "Lena Fischer", city: "Berlin" }], orderMatters: true },
      ],
      solution: `SELECT name, city
FROM customers
WHERE country = 'Germany'
ORDER BY name;`,
      explanation: "`SELECT` chooses the columns, `FROM` the table, `WHERE` keeps only rows whose `country` equals `'Germany'`, and `ORDER BY` sorts the result. Without `ORDER BY` the two rows could come back in either order.",
    },
    {
      kind: "code",
      id: "orders-by-email",
      title: "Follow a relationship by key",
      difficulty: "medium",
      language: "sql",
      prompt: "Return every order placed by the customer whose email is `chloe@example.com`, with columns `id`, `status` and `ordered_at` (cast to text), ordered by `ordered_at`. Do **not** hard-code the customer's id: look it up from the email inside the query.",
      requirements: ["Look up the customer id from `customers` using the email", "Return `id`, `status`, `ordered_at` (as text)", "Order by `ordered_at` ascending"],
      starter: `SELECT id, status, ordered_at::text AS ordered_at
FROM orders
WHERE customer_id = 1;  -- wrong customer, and hard-coded
`,
      hints: [
        "A query in parentheses can produce a single value: `(SELECT id FROM customers WHERE email = '...')`.",
        "Use that scalar subquery on the right-hand side of `customer_id = ...`.",
        "Keep `ordered_at::text AS ordered_at` so the date is returned as text, and add `ORDER BY ordered_at`.",
      ],
      tests: [
        {
          description: "returns Chloe's three orders",
          expected: [
            { id: 3, status: "delivered", ordered_at: "2024-02-03" },
            { id: 8, status: "delivered", ordered_at: "2024-04-02" },
            { id: 16, status: "shipped", ordered_at: "2024-08-01" },
          ],
        },
        {
          description: "ordered by date",
          orderMatters: true,
          expected: [
            { id: 3, status: "delivered", ordered_at: "2024-02-03" },
            { id: 8, status: "delivered", ordered_at: "2024-04-02" },
            { id: 16, status: "shipped", ordered_at: "2024-08-01" },
          ],
        },
      ],
      solution: `SELECT id, status, ordered_at::text AS ordered_at
FROM orders
WHERE customer_id = (
  SELECT id FROM customers WHERE email = 'chloe@example.com'
)
ORDER BY ordered_at;`,
      explanation: "Orders do not store emails, only `customer_id`. The inner query turns the email (a unique natural key) into the surrogate key `id = 3`, and the outer query uses it. Because `email` is UNIQUE, the subquery returns at most one value; if it could return several, PostgreSQL would raise an error and you would use `IN` instead.",
    },
    {
      kind: "self-check",
      id: "model-a-library",
      title: "Model a small library",
      difficulty: "medium",
      language: "sql",
      prompt: "A library tracks **members**, **books** and **loans** (a member borrows a book on a date and returns it later). Sketch the three tables: columns, a primary key for each, and the foreign keys that link them. Write it as `CREATE TABLE` statements.",
      requirements: ["Three tables with primary keys", "Loans reference both members and books", "A loan can be open (not yet returned)"],
      hints: [
        "Members and books are independent entities; loans connect them.",
        "A loan needs `member_id` and `book_id` columns that reference the other tables.",
        "An open loan has no return date yet: which value represents that?",
      ],
      checklist: [
        "`members` and `books` each have a primary key (e.g. `id integer PRIMARY KEY`)",
        "`loans` has `member_id REFERENCES members(id)` and `book_id REFERENCES books(id)`",
        "`loans` has `borrowed_on date NOT NULL` and a nullable `returned_on date` (NULL = still out)",
        "Member and book details (name, title) are stored once, not copied into `loans`",
        "`books.isbn` (if present) is marked UNIQUE",
      ],
      solution: `CREATE TABLE members (
  id        integer PRIMARY KEY,
  name      text NOT NULL,
  email     text NOT NULL UNIQUE,
  joined_on date NOT NULL
);

CREATE TABLE books (
  id     integer PRIMARY KEY,
  isbn   text NOT NULL UNIQUE,
  title  text NOT NULL,
  author text NOT NULL
);

CREATE TABLE loans (
  id          integer PRIMARY KEY,
  member_id   integer NOT NULL REFERENCES members(id),
  book_id     integer NOT NULL REFERENCES books(id),
  borrowed_on date    NOT NULL,
  returned_on date            -- NULL while the book is still borrowed
);`,
      explanation: "Each entity gets its own table with a primary key. `loans` is the relationship between members and books; it holds only the keys plus facts about the loan itself (dates). Using NULL for `returned_on` models \"not returned yet\" naturally and lets you find open loans with `WHERE returned_on IS NULL`.",
    },
  ],

  quiz: [
    {
      id: "q-fk-purpose",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does a foreign key on `orders.customer_id` guarantee?",
      options: [
        "Every order's `customer_id` matches an existing `customers.id` (or is NULL)",
        "Every customer has at least one order",
        "`customer_id` values are unique across orders",
        "Orders are stored physically next to their customer",
      ],
      answer: 0,
      optionNotes: [null, "Foreign keys constrain the referencing side only; customers without orders are fine.", "Uniqueness is a UNIQUE/PRIMARY KEY constraint; a customer can have many orders.", "Foreign keys say nothing about physical storage."],
      explanation: "A foreign key enforces referential integrity: each non-NULL value in the referencing column must exist in the referenced key. In the shop schema `customer_id` is also NOT NULL, so every order has a real customer.",
    },
    {
      id: "q-row-order",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Without `ORDER BY`, PostgreSQL guarantees rows are returned in the order they were inserted.",
      answer: false,
      explanation: "Row order without `ORDER BY` is unspecified. It depends on physical storage, updates, vacuum and the chosen plan.",
    },
    {
      id: "q-null",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "How many rows does this return? (Three categories have `parent_id` NULL.)",
      code: { language: "sql", code: `SELECT name FROM categories WHERE parent_id = NULL;` },
      options: ["0", "3", "6", "An error"],
      answer: 0,
      explanation: "`parent_id = NULL` evaluates to NULL (unknown) for every row, and WHERE keeps only rows where the condition is true. Use `IS NULL`.",
    },
    {
      id: "q-process",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In a standard PostgreSQL server, what happens when a client connects?",
      options: [
        "A new thread is created inside a shared server process",
        "A dedicated backend OS process is forked for that connection",
        "The client reads the data files directly",
        "The connection is queued until a worker thread is free",
      ],
      answer: 1,
      explanation: "PostgreSQL uses a process-per-connection model: the postmaster forks a backend process for each connection. That is why many idle connections are costly and why poolers such as PgBouncer exist.",
    },
    {
      id: "q-oltp",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which workload is OLTP?",
      options: [
        "A nightly job computing revenue per region over five years of orders",
        "A checkout endpoint inserting one order and three order items",
        "A data scientist scanning all reviews to train a model",
        "A dashboard aggregating 500 million page views",
      ],
      answer: 1,
      explanation: "OLTP workloads are many short transactions touching a few rows. The others scan and aggregate large volumes: OLAP.",
    },
  ],

  recap: [
    "A DBMS adds concurrency control, crash safety, integrity enforcement and declarative querying on top of storage.",
    "Relational data lives in tables of typed columns; rows are unordered and identified by key values.",
    "Primary keys identify rows; foreign keys link rows across tables and enforce referential integrity.",
    "NULL means unknown; compare it with IS NULL, never `= NULL`.",
    "PostgreSQL is a client/server, process-per-connection DBMS that logs changes to the WAL before applying them.",
  ],

  flashcards: [
    { id: "fc-relation", kind: "definition", front: "Relation, tuple, attribute", back: "Formal names for table, row and column in the relational model." },
    { id: "fc-pk", kind: "definition", front: "Primary key", back: "Column(s) whose values are unique and NOT NULL, identifying exactly one row." },
    { id: "fc-fk", kind: "concept", front: "What does a foreign key enforce?", back: "Referential integrity: every non-NULL value must exist in the referenced primary/unique key." },
    { id: "fc-null", kind: "mistake", front: "Why does `WHERE x = NULL` return nothing?", back: "Any comparison with NULL yields NULL (unknown), and WHERE keeps only true rows. Use `IS NULL`." },
    { id: "fc-backend", kind: "interview", front: "PostgreSQL connection model?", back: "One forked backend OS process per client connection, sharing memory (shared buffers) with the others." },
  ],

  references: [
    { label: "PostgreSQL docs: Tutorial – Concepts", url: "https://www.postgresql.org/docs/current/tutorial-concepts.html" },
    { label: "PostgreSQL docs: Architectural Fundamentals", url: "https://www.postgresql.org/docs/current/tutorial-arch.html" },
    { label: "PostgreSQL docs: System Catalogs", url: "https://www.postgresql.org/docs/current/catalogs.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: SQL fundamentals                                                  */
/* -------------------------------------------------------------------------- */

const sqlFundamentals: Lesson = {
  slug: "sql-fundamentals",
  title: "SQL Fundamentals: Statements, Syntax and Logical Query Order",
  level: "beginner",
  minutes: 30,
  summary: "How SQL is structured (DDL, DML, DCL, TCL), the lexical rules PostgreSQL applies to identifiers and literals, and the logical order in which a query's clauses are evaluated.",
  objectives: [
    "Classify SQL statements into DDL, DML, DCL and TCL",
    "Write identifiers, string literals, comments and casts correctly",
    "Explain the logical evaluation order of SELECT clauses and its consequences",
    "Create a table, insert rows and query them in one script",
  ],
  keyConcepts: ["Declarative language", "DDL / DML / DCL / TCL", "Identifiers vs literals", "Quoted identifiers", "Type casts (::)", "Logical query processing order", "psql"],

  what: `**SQL** (Structured Query Language) is the standard language for relational databases. It is **declarative**: a query describes the rows you want, not the steps to compute them. PostgreSQL implements most of the SQL standard plus many extensions (\`RETURNING\`, \`::\` casts, \`DISTINCT ON\`, JSONB operators…).

A SQL script is a sequence of **statements** separated by semicolons. Statements fall into four families: **DDL** defines structure (\`CREATE\`, \`ALTER\`, \`DROP\`), **DML** reads and changes data (\`SELECT\`, \`INSERT\`, \`UPDATE\`, \`DELETE\`), **DCL** controls permissions (\`GRANT\`, \`REVOKE\`) and **TCL** controls transactions (\`BEGIN\`, \`COMMIT\`, \`ROLLBACK\`).`,

  why: `SQL is the one interface every relational database shares, and ORMs and query builders ultimately generate it. Knowing it directly lets you:

- Debug the slow or wrong query an ORM produced by reading the actual SQL.
- Answer data questions in seconds without writing application code.
- Avoid classic mistakes that come from misunderstanding evaluation order, such as referencing a column alias in \`WHERE\` or filtering aggregates in the wrong clause.
- Write migrations (DDL) that are safe to run against production.`,

  how: `When PostgreSQL receives a statement it **parses** it into a tree, **analyses** it (resolving table and column names against the catalog, checking types), **rewrites** it (expanding views), **plans** it and **executes** it.

For a \`SELECT\`, you write clauses in this order:

\`SELECT … FROM … WHERE … GROUP BY … HAVING … ORDER BY … LIMIT\`

but they are **logically evaluated** in a different order:

1. \`FROM\` (and joins): build the input rows
2. \`WHERE\`: filter individual rows
3. \`GROUP BY\`: collapse rows into groups
4. \`HAVING\`: filter groups
5. \`SELECT\`: compute output expressions and aliases (window functions run here)
6. \`DISTINCT\`: remove duplicates
7. \`ORDER BY\`: sort
8. \`LIMIT\` / \`OFFSET\`: cut the result

This *logical* order defines what each clause can see. The planner is free to execute things physically in another order (for example using an index to avoid sorting) as long as the result is the same.`,

  subtopics: [
    {
      title: "Statement families: DDL, DML, DCL, TCL",
      body: `| Family | Purpose | Examples |
|---|---|---|
| DDL (data definition) | Create and change structure | \`CREATE TABLE\`, \`ALTER TABLE\`, \`DROP INDEX\` |
| DML (data manipulation) | Read and change rows | \`SELECT\`, \`INSERT\`, \`UPDATE\`, \`DELETE\`, \`MERGE\` |
| DCL (data control) | Permissions | \`GRANT SELECT ON orders TO analyst\`, \`REVOKE\` |
| TCL (transaction control) | Group statements atomically | \`BEGIN\`, \`COMMIT\`, \`ROLLBACK\`, \`SAVEPOINT\` |

Unlike many databases, **PostgreSQL DDL is transactional**: \`CREATE TABLE\` or \`ALTER TABLE\` inside a transaction can be rolled back. This makes schema migrations much safer.`,
    },
    {
      title: "Identifiers, keywords and quoting",
      body: `Keywords (\`SELECT\`, \`FROM\`) and unquoted identifiers (table and column names) are **case-insensitive**: PostgreSQL folds unquoted identifiers to **lower case**. \`SELECT Name FROM Customers\` works because it becomes \`name\` and \`customers\`.

Double quotes create **quoted identifiers** that keep their exact case and may contain spaces or keywords: \`"Order Total"\`. Once created with quotes and capitals, the name must *always* be quoted. Most teams use unquoted \`snake_case\` everywhere to avoid this.

> [!WARNING]
> Double quotes are for identifiers, single quotes are for string values. \`WHERE country = "UK"\` looks for a *column* named UK and fails.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT Name, COUNTRY            -- folded to name, country
FROM Customers                   -- folded to customers
WHERE country = 'UK';`,
      },
    },
    {
      title: "Literals, casts and comments",
      body: `- **Strings** use single quotes; escape a quote by doubling it: \`'O''Brien'\`. Dollar quoting avoids escaping entirely: \`$$It's fine$$\`.
- **Numbers** are written plainly: \`42\`, \`3.14\`, \`1e6\`.
- **Typed literals and casts**: \`DATE '2024-01-31'\`, \`'2024-01-31'::date\` (PostgreSQL shorthand) or the standard \`CAST('2024-01-31' AS date)\`.
- **Booleans**: \`true\`, \`false\`.
- **Comments**: \`-- to end of line\` and \`/* block */\`.

The playground returns dates as JavaScript Date objects, so exercises ask you to cast them with \`::text\` to get a stable \`'YYYY-MM-DD'\` string.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT 'O''Brien'               AS escaped_quote,
       $$It's dollar-quoted$$   AS dollar_quoted,
       '2024-01-31'::date + 1   AS next_day,       -- date + integer = date
       CAST('42' AS integer) * 2 AS doubled,
       pg_typeof(3.14)          AS literal_type;   -- numeric, not float`,
      },
    },
    {
      title: "Logical query processing order",
      body: `Because \`SELECT\` is evaluated *after* \`WHERE\`, a column alias defined in the select list does not exist yet when \`WHERE\` runs. \`ORDER BY\` runs after \`SELECT\`, so it *can* use the alias. Likewise, aggregates such as \`count(*)\` are computed by \`GROUP BY\`, so they cannot appear in \`WHERE\` (use \`HAVING\`).

| You want to… | Use |
|---|---|
| Filter rows before grouping | \`WHERE\` |
| Filter on an aggregate | \`HAVING\` |
| Sort by a computed alias | \`ORDER BY alias\` (allowed) |
| Filter by a computed alias | Repeat the expression, or wrap the query in a subquery/CTE |`,
    },
    {
      title: "psql, the command-line client",
      body: `\`psql\` ships with PostgreSQL and is the fastest way to explore a database. Commands starting with a backslash are **meta-commands** handled by psql itself, not SQL:

\`\`\`bash
psql "postgresql://app:secret@localhost:5432/shop"
\\l              # list databases
\\dt             # list tables
\\d orders       # describe a table: columns, indexes, constraints
\\x auto         # expanded display for wide rows
\\timing on      # show how long each statement takes
\\i schema.sql   # run a file
\\q              # quit
\`\`\`

GUI tools (pgAdmin, DBeaver, DataGrip) and this playground send the same SQL over the same protocol.`,
    },
  ],

  syntax: {
    body: "The general shape of the four main DML statements. Square brackets mark optional parts:",
    code: {
      language: "sql",
      code: `SELECT [DISTINCT] expr [AS alias], ...
FROM table [AS t] [JOIN other ON condition]
[WHERE row_condition]
[GROUP BY expr, ...]
[HAVING group_condition]
[ORDER BY expr [ASC | DESC], ...]
[LIMIT n [OFFSET m]];

INSERT INTO table (col1, col2) VALUES (v1, v2) [RETURNING ...];
UPDATE table SET col = expr [WHERE condition] [RETURNING ...];
DELETE FROM table [WHERE condition] [RETURNING ...];`,
    },
  },

  examples: [
    {
      id: "select-expressions",
      title: "SELECT computes expressions, not just columns",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `SELECT name,
       price,
       stock,
       price * stock      AS stock_value,
       upper(name)        AS shouting,
       price > 100        AS is_premium
FROM products
ORDER BY stock_value DESC;`,
      explanation: "Each output column can be any expression: arithmetic, function calls, comparisons (which produce booleans). `AS` names the result column. `ORDER BY stock_value` works because ORDER BY is evaluated after SELECT, when the alias exists.",
    },
    {
      id: "ddl-dml-script",
      title: "DDL and DML in one script",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE suppliers (
  id      integer PRIMARY KEY,
  name    text NOT NULL,
  country text NOT NULL
);

INSERT INTO suppliers (id, name, country) VALUES
  (1, 'Nordic Audio', 'Sweden'),
  (2, 'Kyoto Kitchenworks', 'Japan');

SELECT * FROM suppliers ORDER BY id;`,
      explanation: "`CREATE TABLE` (DDL) defines the structure, `INSERT` (DML) adds rows, `SELECT` reads them back. Statements are separated by semicolons and run in order. The playground resets the database before every run, so you can create and drop tables freely.",
    },
    {
      id: "alias-where-error",
      title: "Why WHERE cannot see a SELECT alias",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- Fails: column "stock_value" does not exist
-- SELECT name, price * stock AS stock_value FROM products WHERE stock_value > 10000;

-- Works: repeat the expression in WHERE ...
SELECT name, price * stock AS stock_value
FROM products
WHERE price * stock > 10000
ORDER BY stock_value DESC;`,
      explanation: "WHERE is evaluated before SELECT, so the alias is not defined yet. Repeating the expression is idiomatic; PostgreSQL computes it efficiently. For long expressions, wrap the query in a subquery or CTE and filter the alias in the outer query. Uncomment the first query to see the exact error.",
    },
    {
      id: "transactional-ddl",
      title: "DDL is transactional in PostgreSQL",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `BEGIN;
  CREATE TABLE temp_audit (id integer);
  ALTER TABLE products ADD COLUMN weight_kg numeric;
ROLLBACK;  -- undo both schema changes

SELECT count(*) AS temp_audit_tables
FROM information_schema.tables
WHERE table_name = 'temp_audit';`,
      explanation: "After the rollback, `temp_audit` does not exist and `products` has no `weight_kg` column. Migration tools rely on this: if step 3 of a migration fails, steps 1 and 2 are rolled back too, so the schema is never left half-migrated. (Some commands, such as `CREATE INDEX CONCURRENTLY`, cannot run inside a transaction block.)",
    },
    {
      id: "case-folding",
      title: "Real-world: the quoted-identifier trap",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `-- Some ORMs and GUI tools create quoted, capitalised names:
CREATE TABLE "Invoice" ("Id" integer PRIMARY KEY, "TotalAmount" numeric);
INSERT INTO "Invoice" VALUES (1, 99.50);

-- SELECT TotalAmount FROM Invoice;  -- fails: relation "invoice" does not exist
SELECT "Id", "TotalAmount" FROM "Invoice";`,
      explanation: "Unquoted names are folded to lower case, so `Invoice` becomes `invoice`, which does not match the table created as `\"Invoice\"`. Every query must now quote every name. This is a common pain when a schema created by one tool is queried by hand. Prefer lower-case snake_case names that never need quotes.",
    },
  ],

  internals: `### From text to result

1. **Lexer and parser** (generated with Flex and Bison) turn SQL text into a *raw parse tree*. Syntax errors are reported here, with a character position.
2. **Analyser** resolves names using the catalog and the \`search_path\` (normally \`"$user", public\`), assigns types to every expression and picks function/operator overloads. "column does not exist" errors come from here.
3. **Rewriter** applies rules, most importantly expanding views into their underlying queries.
4. **Planner/optimizer** enumerates possible plans (scan methods, join orders and algorithms) and estimates their cost from statistics in \`pg_statistic\`. It returns the cheapest plan tree.
5. **Executor** pulls rows through the plan tree one at a time (the *Volcano* or iterator model): each node asks its child for the next row.

### Protocol

Clients speak the PostgreSQL **frontend/backend protocol**. The *simple query* protocol sends a SQL string; the *extended query* protocol separates **Parse**, **Bind** (parameters) and **Execute**, which is how drivers implement parameterised queries (\`$1\`, \`$2\`) and prepared statements. Parameters are sent separately from the SQL text, which is why they prevent SQL injection.`,

  mistakes: [
    {
      title: "Using double quotes for string values",
      explanation: "Double quotes denote identifiers. PostgreSQL looks for a column called `UK` and raises `column \"UK\" does not exist`.",
      wrong: { language: "sql", code: `SELECT name FROM customers WHERE country = "UK";` },
      right: { language: "sql", code: `SELECT name FROM customers WHERE country = 'UK';` },
    },
    {
      title: "Referencing a SELECT alias in WHERE",
      explanation: "Aliases are created in the SELECT phase, which logically runs after WHERE. Repeat the expression or filter in an outer query.",
      wrong: { language: "sql", code: `SELECT price * 1.2 AS gross FROM products WHERE gross > 100;` },
      right: { language: "sql", code: `SELECT price * 1.2 AS gross FROM products WHERE price * 1.2 > 100;` },
    },
    {
      title: "Building SQL by string concatenation",
      explanation: "Concatenating user input into SQL text allows SQL injection (`' OR 1=1 --`). Always pass values as parameters; the driver sends them separately from the SQL text.",
      wrong: { language: "javascript", code: "const sql = `SELECT * FROM customers WHERE email = '${email}'`;\nawait client.query(sql);" },
      right: { language: "javascript", code: "await client.query(\n  \"SELECT * FROM customers WHERE email = $1\",\n  [email],\n);" },
    },
  ],

  bestPractices: [
    "Write keywords in upper case and identifiers in lower-case snake_case: readable and never needs quoting.",
    "List columns explicitly instead of `SELECT *` in application code, so schema changes do not silently change results.",
    "Always use parameterised queries from application code; never concatenate user input into SQL.",
    "Run schema migrations inside a transaction so a failure leaves the schema unchanged.",
    "Use `psql`'s `\\d table` and `\\timing` while developing to check structure and speed.",
  ],

  interview: [
    {
      question: "What is the logical order of evaluation of a SELECT statement?",
      answer: "FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT (including window functions) → DISTINCT → ORDER BY → LIMIT/OFFSET. It explains why WHERE cannot use select-list aliases or aggregates, why HAVING can filter aggregates, and why ORDER BY can use aliases. The physical plan may differ, but the result must match this logical order.",
      level: "beginner",
    },
    {
      question: "What does it mean that SQL is declarative?",
      answer: "You specify the result (which rows and columns satisfy which conditions) rather than the algorithm. The query planner chooses access paths, join order and join algorithms based on statistics and available indexes. The same query can run with different plans as data grows, without changing the SQL.",
      level: "beginner",
    },
    {
      question: "Is DDL transactional in PostgreSQL? Why does it matter?",
      answer: "Yes. Most DDL (`CREATE`, `ALTER`, `DROP`) can run inside a transaction and be rolled back, unlike MySQL or Oracle where DDL commits implicitly. A multi-step migration can therefore be atomic. Exceptions include `CREATE INDEX CONCURRENTLY`, `VACUUM` and `CREATE DATABASE`, which cannot run in a transaction block.",
      level: "intermediate",
    },
    {
      question: "How do parameterised queries prevent SQL injection?",
      answer: "With the extended query protocol, the SQL text with placeholders (`$1`) is parsed separately and the values are sent in a later Bind message. Values are never interpreted as SQL syntax, so input like `' OR 1=1 --` is just a string compared against a column.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "create-and-query",
      title: "Create, fill and query a table",
      difficulty: "easy",
      language: "sql",
      prompt: `Create a table \`suppliers\` with columns \`id\` (integer primary key), \`name\` (text, not null) and \`country\` (text, not null). Insert these three suppliers:

| id | name | country |
|---|---|---|
| 1 | Nordic Audio | Sweden |
| 2 | Kyoto Kitchenworks | Japan |
| 3 | Paper Trail Press | UK |

Finally, select all three columns ordered by \`name\`.`,
      requirements: ["One CREATE TABLE statement", "One INSERT with three rows", "A final SELECT of id, name, country ordered by name"],
      starter: `-- 1. CREATE TABLE suppliers (...);
-- 2. INSERT INTO suppliers ...;
-- 3. SELECT ...;
`,
      hints: [
        "Column definitions are `name type constraints`, separated by commas.",
        "One INSERT can add several rows: `VALUES (...), (...), (...)`.",
        "The last statement must be the SELECT; the checker compares its rows.",
      ],
      tests: [
        {
          description: "returns the three suppliers",
          expected: [
            { id: 2, name: "Kyoto Kitchenworks", country: "Japan" },
            { id: 1, name: "Nordic Audio", country: "Sweden" },
            { id: 3, name: "Paper Trail Press", country: "UK" },
          ],
        },
        {
          description: "ordered by name",
          orderMatters: true,
          expected: [
            { id: 2, name: "Kyoto Kitchenworks", country: "Japan" },
            { id: 1, name: "Nordic Audio", country: "Sweden" },
            { id: 3, name: "Paper Trail Press", country: "UK" },
          ],
        },
      ],
      solution: `CREATE TABLE suppliers (
  id      integer PRIMARY KEY,
  name    text NOT NULL,
  country text NOT NULL
);

INSERT INTO suppliers (id, name, country) VALUES
  (1, 'Nordic Audio', 'Sweden'),
  (2, 'Kyoto Kitchenworks', 'Japan'),
  (3, 'Paper Trail Press', 'UK');

SELECT id, name, country
FROM suppliers
ORDER BY name;`,
      explanation: "DDL creates the shape, DML fills and reads it. Listing the columns in the INSERT makes the statement robust to future column additions. Sorting by name puts Kyoto (K) before Nordic (N) before Paper (P).",
    },
    {
      kind: "code",
      id: "alias-filter",
      title: "Filter on a computed value",
      difficulty: "medium",
      language: "sql",
      prompt: "Return `name` and `price_with_tax` (price × 1.2, rounded to 2 decimals with `round(..., 2)`) for products whose price **with tax** is greater than 500. Order by `price_with_tax` descending.",
      requirements: ["Compute `round(price * 1.2, 2) AS price_with_tax`", "Filter on the taxed price", "Order by the alias descending"],
      starter: `SELECT name, round(price * 1.2, 2) AS price_with_tax
FROM products
WHERE price_with_tax > 500   -- this fails: why?
ORDER BY price_with_tax DESC;
`,
      hints: [
        "Run the starter and read the error: the alias does not exist when WHERE runs.",
        "Repeat the expression in WHERE: `WHERE price * 1.2 > 500`.",
        "ORDER BY may keep using the alias because it is evaluated after SELECT.",
      ],
      tests: [
        {
          description: "returns the four products above 500 with tax",
          expected: [
            { name: "Laptop Pro 14", price_with_tax: 2278.8 },
            { name: "Laptop Air 13", price_with_tax: 1438.8 },
            { name: "Espresso Machine", price_with_tax: 778.8 },
            { name: "Studio Monitor", price_with_tax: 598.8 },
          ],
        },
        {
          description: "ordered by price_with_tax descending",
          orderMatters: true,
          expected: [
            { name: "Laptop Pro 14", price_with_tax: 2278.8 },
            { name: "Laptop Air 13", price_with_tax: 1438.8 },
            { name: "Espresso Machine", price_with_tax: 778.8 },
            { name: "Studio Monitor", price_with_tax: 598.8 },
          ],
        },
      ],
      solution: `SELECT name, round(price * 1.2, 2) AS price_with_tax
FROM products
WHERE price * 1.2 > 500
ORDER BY price_with_tax DESC;`,
      explanation: "WHERE is logically evaluated before SELECT, so it cannot reference `price_with_tax`. Repeating the expression fixes it. ORDER BY runs after SELECT, so the alias is valid there. Headphones (349 × 1.2 = 418.80) are correctly excluded.",
    },
    {
      kind: "self-check",
      id: "classify-statements",
      title: "Classify statements",
      difficulty: "easy",
      language: "sql",
      prompt: `Classify each statement as DDL, DML, DCL or TCL:

\`\`\`sql
1. ALTER TABLE products ADD COLUMN sku text;
2. GRANT SELECT ON orders TO reporting;
3. UPDATE products SET stock = stock - 1 WHERE id = 4;
4. COMMIT;
5. DROP INDEX idx_orders_customer;
6. SELECT count(*) FROM reviews;
7. SAVEPOINT before_refund;
\`\`\``,
      requirements: ["Label all seven statements", "Explain why SELECT is DML"],
      hints: ["Does the statement change structure, data, permissions or transaction state?", "SELECT reads data; reading and writing data are both data manipulation."],
      checklist: [
        "1 and 5 are DDL (they change schema objects)",
        "3 and 6 are DML (they read or modify rows)",
        "2 is DCL (permissions)",
        "4 and 7 are TCL (transaction control)",
      ],
      solution: "1 DDL, 2 DCL, 3 DML, 4 TCL, 5 DDL, 6 DML (some texts call SELECT 'DQL', a query sub-category of DML), 7 TCL.",
      explanation: "The categories describe *what* a statement acts on: structure (DDL), rows (DML), privileges (DCL) or transaction boundaries (TCL). In PostgreSQL all of them except a few utility commands can run inside a transaction.",
    },
  ],

  quiz: [
    {
      id: "q-logical-order",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which clause is logically evaluated first?",
      options: ["SELECT", "WHERE", "FROM", "ORDER BY"],
      answer: 2,
      explanation: "FROM (with joins) produces the input rows; WHERE filters them; SELECT computes outputs; ORDER BY sorts last (before LIMIT).",
    },
    {
      id: "q-quotes",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why does this query fail?",
      code: { language: "sql", code: `SELECT name FROM customers WHERE city = "Paris";` },
      options: [
        "City names must be upper case",
        "Double quotes denote an identifier, so Postgres looks for a column named Paris",
        "WHERE cannot compare text columns",
        "A semicolon is not allowed",
      ],
      answer: 1,
      explanation: "String literals use single quotes. `\"Paris\"` is a quoted identifier, giving `column \"Paris\" does not exist`.",
    },
    {
      id: "q-fold",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`SELECT * FROM Orders` and `SELECT * FROM orders` refer to the same table when the table was created as `CREATE TABLE orders (...)`.",
      answer: true,
      explanation: "Unquoted identifiers are folded to lower case, so `Orders` becomes `orders`. Only quoted identifiers preserve case.",
    },
    {
      id: "q-ddl-rollback",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "After this script, does table `t` exist?",
      code: { language: "sql", code: `BEGIN;\nCREATE TABLE t (id int);\nROLLBACK;` },
      options: ["Yes, DDL commits implicitly", "No, the CREATE TABLE is rolled back", "Only its structure, without rows", "It depends on autocommit"],
      answer: 1,
      explanation: "PostgreSQL DDL is transactional, so CREATE TABLE inside a rolled-back transaction leaves no trace.",
    },
    {
      id: "q-tcl",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which SQL statement family (three-letter abbreviation) do `GRANT` and `REVOKE` belong to?",
      accepted: ["DCL"],
      explanation: "GRANT and REVOKE are Data Control Language: they manage privileges.",
    },
  ],

  recap: [
    "SQL is declarative: describe the result, the planner chooses the algorithm.",
    "DDL changes structure, DML reads/writes rows, DCL manages privileges, TCL controls transactions.",
    "Unquoted identifiers fold to lower case; double quotes are for identifiers, single quotes for strings.",
    "Logical order: FROM → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT.",
    "PostgreSQL DDL is transactional, so migrations can be rolled back atomically.",
  ],

  flashcards: [
    { id: "fc-order", kind: "concept", front: "Logical SELECT evaluation order", back: "FROM → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT/OFFSET" },
    { id: "fc-cast", kind: "syntax", front: "Two ways to cast '42' to integer", back: "`'42'::integer` (PostgreSQL) or `CAST('42' AS integer)` (standard)." },
    { id: "fc-quotes", kind: "mistake", front: "Single vs double quotes", back: "Single quotes: string values. Double quotes: identifiers (case-preserving)." },
    { id: "fc-families", kind: "definition", front: "DDL / DML / DCL / TCL", back: "Definition (CREATE/ALTER/DROP), Manipulation (SELECT/INSERT/UPDATE/DELETE), Control (GRANT/REVOKE), Transaction control (BEGIN/COMMIT/ROLLBACK)." },
  ],

  references: [
    { label: "PostgreSQL docs: SQL Syntax", url: "https://www.postgresql.org/docs/current/sql-syntax.html" },
    { label: "PostgreSQL docs: SELECT", url: "https://www.postgresql.org/docs/current/sql-select.html" },
    { label: "PostgreSQL docs: psql", url: "https://www.postgresql.org/docs/current/app-psql.html" },
    { label: "PostgreSQL docs: The Path of a Query", url: "https://www.postgresql.org/docs/current/query-path.html" },
  ],
};

const databaseFundamentals: Module = {
  slug: "database-fundamentals",
  title: "Databases, the Relational Model and SQL",
  level: "beginner",
  introduction: `This module builds the mental model the rest of the course relies on: what a database management system does, how the relational model organises data into tables connected by keys, and how SQL statements are structured and evaluated. Every query you run executes in a real PostgreSQL engine against a small online-shop dataset (customers, products, categories, orders, order items, employees and reviews).`,
  objectives: [
    "Explain what a DBMS provides and why applications use one",
    "Describe tables, rows, columns, primary keys and foreign keys",
    "Classify SQL statements and write syntactically correct SQL",
    "Explain the logical evaluation order of a SELECT statement",
  ],
  lessons: [relationalDatabases, sqlFundamentals],
  quiz: [
    {
      id: "m1-dbms",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which guarantees does a DBMS such as PostgreSQL provide that plain files do not? (Select all that apply)",
      options: ["Coordinated concurrent writes", "Recovery after a crash using a log", "Enforcement of constraints on every write", "Automatic generation of a REST API"],
      answers: [0, 1, 2],
      explanation: "Concurrency control, crash recovery (WAL) and integrity constraints are core DBMS features. REST APIs are built by applications or separate tools.",
    },
    {
      id: "m1-composite",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "`order_items` has `PRIMARY KEY (order_id, product_id)`. What does this mean?",
      options: [
        "order_id and product_id are each unique on their own",
        "The combination of order_id and product_id is unique, so a product appears at most once per order",
        "order_items has two primary keys",
        "Neither column may reference another table",
      ],
      answer: 1,
      explanation: "A composite primary key makes the *pair* unique (and both columns NOT NULL). The same product can appear in many orders, and an order can contain many products, but each pair once.",
    },
    {
      id: "m1-alias",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Which clause can reference a column alias defined in the SELECT list?",
      options: ["WHERE", "GROUP BY only in standard SQL", "ORDER BY", "FROM"],
      answer: 2,
      explanation: "ORDER BY is evaluated after SELECT, so aliases are visible. (PostgreSQL also accepts output aliases in GROUP BY as an extension, but WHERE never sees them.)",
    },
    {
      id: "m1-null",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In SQL, `NULL = NULL` evaluates to true.",
      answer: false,
      explanation: "It evaluates to NULL (unknown). Use `IS NULL` or `IS NOT DISTINCT FROM` to compare with NULL.",
    },
    {
      id: "m1-injection",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A login endpoint builds `SELECT * FROM users WHERE email = '` + input + `'`. What is the correct fix?",
      options: ["Escape single quotes with a regex", "Use a parameterised query with `$1`", "Use double quotes around the input", "Limit the input length"],
      answer: 1,
      explanation: "Parameters are sent separately from the SQL text and are never parsed as SQL. Hand-rolled escaping is fragile.",
    },
  ],
  assignment: {
    title: "Explore and document the shop schema",
    brief: "Use the playground (or psql against a local PostgreSQL) to reverse-engineer the shop dataset and write a short data dictionary.",
    requirements: [
      "List every table with its columns and data types using `information_schema.columns`",
      "List every primary key and foreign key using `pg_constraint` or `information_schema.table_constraints`",
      "Draw (on paper or in a tool) the relationships between the seven tables",
      "Write three queries that each answer a business question using only SELECT, WHERE and ORDER BY",
    ],
    acceptanceCriteria: [
      "The data dictionary includes all 7 tables and correctly identifies `order_items`' composite key",
      "The diagram shows both self-referencing relationships (categories.parent_id, employees.manager_id)",
      "Every query runs without errors and uses explicit column lists and ORDER BY",
    ],
    stretchGoals: ["Install PostgreSQL 17 locally, load the seed script and repeat the exploration using psql meta-commands (`\\dt`, `\\d orders`)"],
  },
  summary: [
    "A DBMS provides concurrency control, crash safety, integrity and declarative querying.",
    "The relational model stores facts once in tables and links them with primary and foreign keys.",
    "SQL statements are DDL, DML, DCL or TCL; PostgreSQL DDL is transactional.",
    "Clauses are evaluated FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT.",
  ],
};

export default databaseFundamentals;
