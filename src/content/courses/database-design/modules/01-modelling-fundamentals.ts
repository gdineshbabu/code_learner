import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: the data modelling process, entities, attributes, ER diagrams    */
/* -------------------------------------------------------------------------- */

const dataModellingProcess: Lesson = {
  slug: "data-modelling-process",
  title: "The Data Modelling Process: Entities, Attributes and ER Diagrams",
  level: "beginner",
  minutes: 35,
  summary: "Turn business requirements into a conceptual, logical and physical model: find entities and attributes, draw an ER diagram and translate it into tables.",
  objectives: [
    "Describe the conceptual, logical and physical levels of a data model",
    "Identify entities, attributes and relationships from a requirements text",
    "Read and draw crow's foot ER diagrams",
    "Translate an ER diagram into PostgreSQL CREATE TABLE statements",
  ],
  keyConcepts: ["Conceptual model", "Logical model", "Physical model", "Entity", "Attribute", "Relationship", "ER diagram", "Crow's foot notation", "Identity"],

  what: `**Data modelling** is the process of deciding *what* information a system stores, *how* the pieces relate to each other and *which rules* the data must always obey, before (and while) you write any \`CREATE TABLE\`.

The result is a **data model**, usually drawn as an **Entity-Relationship (ER) diagram**:

- An **entity** is a kind of thing the business cares about and can tell apart: a *customer*, an *order*, a *product*.
- An **attribute** is a fact about one entity: a customer's *email*, an order's *status*.
- A **relationship** connects entities: a customer *places* orders; an order *contains* products.

Models are built at three levels of detail: **conceptual** (business vocabulary, no technology), **logical** (tables, columns, keys, normalised) and **physical** (a concrete database: types, indexes, partitions).`,

  why: `The schema is the most expensive part of an application to change. Code can be redeployed in minutes, but a production table with a billion rows, dozens of services reading it and years of history cannot be reshaped casually.

A deliberate modelling step prevents the classic failures:

- **Missing concepts** discovered late ("an order can be split across two shipments"), forcing a painful migration.
- **Duplicated facts** (the customer's address copied into every order) that drift out of sync.
- **Ambiguous columns** such as \`status\` meaning different things to different teams.
- **Rules that live only in code**, so a script or a second service silently writes invalid data.

A model is also a communication tool: product managers, engineers and analysts can all review an ER diagram, while very few people can review a 40-file migration folder.`,

  how: `A practical modelling loop looks like this:

1. **Collect requirements and examples.** Read user stories, existing spreadsheets, reports and API payloads. Ask for *real* sample data, including edge cases.
2. **Find candidate entities.** Nouns that have their own identity and lifecycle (*customer*, *invoice*) are entities. Nouns that only describe something (*colour*, *email*) are attributes.
3. **Find relationships and their cardinality.** Verbs connect entities (*customer places order*). For each one, ask "how many on each side, and is it optional?" (next lesson).
4. **Decide identity.** How do we tell two customers apart? This becomes the primary key (Module 2).
5. **Add attributes and rules.** Types, required vs optional, allowed values, uniqueness.
6. **Normalise** so every fact is stored once (Module 3).
7. **Make it physical.** Choose PostgreSQL types, constraints, indexes, then validate the model against the queries the application must run.

The loop repeats: real queries and real data usually reveal a missed entity or a wrong cardinality, and it is far cheaper to fix that on a diagram than in production.`,

  subtopics: [
    {
      title: "Conceptual, logical and physical models",
      body: `The three levels answer different questions and have different audiences:

| Level | Answers | Contains | Audience |
|---|---|---|---|
| Conceptual | What does the business talk about? | Entities, relationships, a few key attributes | Product, domain experts |
| Logical | How is the data structured, independent of a vendor? | All attributes, primary/foreign keys, normalised relations | Engineers, architects |
| Physical | How is it stored in *this* database? | Types (\`bigint\`, \`timestamptz\`), indexes, partitioning, storage options | Engineers, DBAs |

You do not need three separate documents for every feature. For a small change the conceptual and logical levels might be a whiteboard sketch. What matters is that you consciously decide the *what* before the *how*: arguing about \`varchar(255)\` vs \`text\` before agreeing whether an order can have several shipping addresses is wasted effort.`,
    },
    {
      title: "Finding entities: identity and lifecycle",
      body: `A useful test for "is this an entity?" is: **does it have its own identity and lifecycle?**

- A *customer* is created, updated and possibly closed independently of anything else, and two customers with the same name are still different people. Entity.
- An *address* is trickier. If addresses are just text printed on a label, it is an attribute (or a few attributes) of the order. If customers save several addresses, choose a default and reuse them, an address becomes an entity with its own rows.
- A *status* such as \`paid\` is usually an attribute. It becomes an entity (a lookup table) when it needs its own attributes, such as a display label, a sort order or translations.

> [!TIP]
> When unsure, ask "would we ever want to list, count or update these on their own?" If yes, it is probably an entity.`,
    },
    {
      title: "Kinds of attributes",
      body: `Attributes come in several shapes, and each maps differently to tables:

- **Simple** attributes hold one atomic value (\`email\`). They become a column.
- **Composite** attributes are made of parts (\`address\` = street, city, postcode, country). Store the parts as separate columns when you filter or validate them separately; otherwise a single text column may be fine.
- **Multi-valued** attributes can hold several values per entity (a customer's phone numbers). They become a **separate table** with one row per value, never a comma-separated column.
- **Derived** attributes can be computed from other data (an order's total from its line items, a person's age from a birth date). Usually do not store them; compute them in queries or views. Store them deliberately only as a denormalisation (Module 3).
- **Optional** attributes may be unknown. They become nullable columns, and the model should say what \`NULL\` *means* (unknown? not applicable?).`,
    },
    {
      title: "Reading crow's foot ER diagrams",
      body: `**Crow's foot** (Information Engineering) notation is the most common notation in industry tools such as dbdiagram, Lucidchart, DataGrip and pgModeler. Each relationship end is drawn with two symbols: the inner one is the *minimum*, the outer one the *maximum*.

| Symbol at line end | Meaning |
|---|---|
| \`\\|\\|\` (two bars) | exactly one (mandatory) |
| \`o\\|\` (circle, bar) | zero or one (optional) |
| \`\\|<\` (bar, crow's foot) | one or many |
| \`o<\` (circle, crow's foot) | zero or many |

Read a line from one entity to the other: \`customers ||--o< orders\` reads "each customer places **zero or many** orders; each order belongs to **exactly one** customer".

Academic texts often use **Chen notation** instead (rectangles for entities, diamonds for relationships, ovals for attributes). It expresses the same ideas, but it is bulky for real schemas.`,
      code: {
        language: "text",
        code: `customers ||--o< orders        : places
orders    ||--|< order_items   : contains
products  ||--o< order_items   : "appears in"
categories o|--o< categories   : "is parent of"`,
      },
    },
    {
      title: "From diagram to tables",
      body: `The mechanical translation rules for a relational database are:

1. Each **entity** becomes a table; each simple attribute becomes a column.
2. Each entity gets a **primary key**.
3. A **one-to-many** relationship becomes a foreign key column on the *many* side.
4. A **many-to-many** relationship becomes a **junction table** with two foreign keys.
5. A **multi-valued** attribute becomes a child table.
6. Mandatory relationships become \`NOT NULL\` foreign keys; business rules become \`CHECK\`, \`UNIQUE\` and other constraints.

The course dataset (\`customers\`, \`orders\`, \`order_items\`, \`products\`, \`categories\`) is exactly such a translation, which is why it is a good model to study throughout this course.`,
    },
  ],

  syntax: {
    body: "A minimal translation of `customer places order` into PostgreSQL. The foreign key sits on the *many* side, and `NOT NULL` encodes \"every order has a customer\".",
    code: {
      language: "sql",
      code: `CREATE TABLE customer (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, -- identity
  email      text NOT NULL UNIQUE,                            -- simple, unique attribute
  full_name  text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE customer_order (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id bigint NOT NULL REFERENCES customer(id),        -- 1:N, mandatory
  status      text NOT NULL CHECK (status IN ('pending', 'paid', 'shipped')),
  placed_at   timestamptz NOT NULL DEFAULT now()
);`,
    },
  },

  examples: [
    {
      id: "inspect-existing-model",
      title: "Reverse-engineer the course schema from the catalog",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `-- Every foreign key is a relationship in the ER diagram.
SELECT tc.table_name        AS child_table,
       kcu.column_name      AS fk_column,
       ccu.table_name       AS parent_table
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
  ON kcu.constraint_name = tc.constraint_name
JOIN information_schema.constraint_column_usage ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
ORDER BY child_table, fk_column;`,
      explanation: "The `information_schema` views describe the schema itself. Listing foreign keys gives you the edges of the ER diagram: for example `orders.customer_id → customers` and the self-reference `categories.parent_id → categories`. This is how tools draw diagrams of an existing database, and it is a good first step when you inherit an unfamiliar schema.",
    },
    {
      id: "multi-valued-attribute",
      title: "A multi-valued attribute becomes a child table",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- Customers can have several phone numbers: one row per value.
CREATE TABLE customer_phones (
  customer_id integer NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  phone       text    NOT NULL,
  kind        text    NOT NULL CHECK (kind IN ('mobile', 'home', 'work')),
  PRIMARY KEY (customer_id, phone)
);

INSERT INTO customer_phones VALUES
  (1, '+44 7700 900001', 'mobile'),
  (1, '+44 20 7946 0001', 'work'),
  (3, '+33 6 12 34 56 78', 'mobile');

SELECT c.name, count(p.phone) AS phones,
       string_agg(p.kind || ': ' || p.phone, '; ' ORDER BY p.kind) AS numbers
FROM customers c
LEFT JOIN customer_phones p ON p.customer_id = c.id
WHERE c.id IN (1, 2, 3)
GROUP BY c.id, c.name
ORDER BY c.id;`,
      explanation: "Ava has two numbers, Ben none and Chloe one. Because each phone is its own row, you can enforce uniqueness per customer (the composite primary key), validate the `kind`, index phones for lookup and count them with plain SQL. A `phones text` column holding `'0770..., 0207...'` could do none of that.",
    },
    {
      id: "derived-vs-stored",
      title: "Derived attributes: compute instead of store",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- An order total is derived from its line items.
SELECT o.id,
       o.status,
       sum(oi.quantity * oi.unit_price) AS total
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
WHERE o.customer_id = 1
GROUP BY o.id, o.status
ORDER BY o.id;`,
      explanation: "The seed schema does not store `orders.total`; it is derived from `order_items`. That guarantees the total can never disagree with the lines. Customer 1 has orders 1, 4 and 13 with totals 1938.50, 198.98 and 118.50. Storing the total would be a deliberate denormalisation for read speed, which needs a mechanism (trigger or application logic) to keep it correct.",
    },
    {
      id: "requirements-to-ddl",
      title: "Real-world: from a requirements paragraph to tables",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `-- Requirements: "A gym runs classes. Each class has a coach and a capacity.
-- Members book places in class sessions. A session is one class at one time.
-- A member can book a session only once."
--
-- Entities: coach, gym_class, class_session, member. Booking = relationship
-- member <-> class_session (M:N) with its own attribute booked_at.
CREATE TABLE coach  (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL);
CREATE TABLE member (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, email text NOT NULL UNIQUE);
CREATE TABLE gym_class (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name     text NOT NULL UNIQUE,
  coach_id bigint NOT NULL REFERENCES coach(id),
  capacity integer NOT NULL CHECK (capacity > 0)
);
CREATE TABLE class_session (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  class_id  bigint NOT NULL REFERENCES gym_class(id),
  starts_at timestamptz NOT NULL,
  UNIQUE (class_id, starts_at)
);
CREATE TABLE booking (
  member_id  bigint NOT NULL REFERENCES member(id),
  session_id bigint NOT NULL REFERENCES class_session(id),
  booked_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (member_id, session_id)      -- "only once"
);

SELECT table_name, count(*) AS columns
FROM information_schema.columns
WHERE table_name IN ('coach', 'member', 'gym_class', 'class_session', 'booking')
GROUP BY table_name
ORDER BY table_name;`,
      explanation: "Each sentence of the requirement maps to a schema element: *each class has a coach* → `coach_id NOT NULL`; *a session is one class at one time* → `UNIQUE (class_id, starts_at)`; *book only once* → the composite primary key on `booking`. Capacity enforcement (no more bookings than `capacity`) cannot be expressed as a simple constraint; it needs a transaction with a row lock or a counter column, which is a good example of a rule you must consciously place somewhere.",
    },
  ],

  internals: `### What the database actually stores

PostgreSQL does not know about "entities". It stores **relations** (tables) as heap files of 8 KB pages, and it records your model in the **system catalogs**:

- \`pg_class\` has one row per table, index, sequence and view.
- \`pg_attribute\` has one row per column, with its type and \`NOT NULL\` flag.
- \`pg_constraint\` stores primary keys, foreign keys, unique and check constraints. A foreign key is literally a row saying "column X of table A references column Y of table B", plus the internal triggers that enforce it.

The \`information_schema\` views used in the examples are an SQL-standard layer over those catalogs, which is why ER tools can reverse-engineer any database.

### Why the conceptual model still matters

Some facts in the conceptual model have no direct physical equivalent: "a member may not book more places than a class's capacity", "an order may only be shipped after it is paid". The physical model must turn each one into *something*: a constraint, a trigger, a transaction pattern or a documented application rule. Keeping the conceptual model around makes these gaps visible instead of accidental.

> [!NOTE]
> Physical choices feed back into the model. For example, PostgreSQL stores each row with a ~23-byte header, so a table with billions of tiny rows (a junction table) costs more than its column sizes suggest. Such costs occasionally justify a different logical shape.`,

  mistakes: [
    {
      title: "Starting with tables instead of questions",
      explanation: "Jumping straight to `CREATE TABLE` bakes in whatever the first developer imagined. Begin with the questions the system must answer and the rules it must obey; the tables follow from those.",
    },
    {
      title: "Storing multi-valued attributes in one column",
      explanation: "Comma-separated lists, `tag1;tag2` strings or numbered columns (`phone1`, `phone2`, `phone3`) cannot be constrained, indexed or joined properly and break the moment someone needs a fourth value.",
      wrong: { language: "sql", code: `CREATE TABLE customer (
  id     bigint PRIMARY KEY,
  phones text            -- '0770 900001,020 7946 0001'
);` },
      right: { language: "sql", code: `CREATE TABLE customer_phone (
  customer_id bigint NOT NULL REFERENCES customer(id),
  phone       text   NOT NULL,
  PRIMARY KEY (customer_id, phone)
);` },
    },
    {
      title: "Modelling one entity as several overlapping tables",
      explanation: "Separate `buyers`, `sellers` and `admins` tables that each store name, email and password duplicate the same identity. When one person is both buyer and seller, you get two accounts. Model the shared identity once (`users`) and the role-specific data in related tables or a role column.",
    },
    {
      title: "Using vague names",
      explanation: "Columns like `data`, `info`, `type`, `flag` or `value` force every reader to guess. Name columns after the fact they hold (`shipping_status`, `is_verified`) and keep the domain vocabulary consistent across tables.",
    },
  ],

  bestPractices: [
    "Collect real sample data and edge cases before designing: they reveal cardinalities and optional attributes faster than interviews.",
    "Keep a lightweight ER diagram in the repository (e.g. Mermaid or dbdiagram text) and update it in the same pull request as migrations.",
    "Use the business's vocabulary for table and column names, and pick one naming convention (snake_case, singular or plural) for the whole schema.",
    "For every relationship, write down both cardinality and optionality explicitly; do not leave them implied.",
    "List the invariants (\"an order total is never negative\") next to the model and decide where each one is enforced.",
    "Validate the model by writing the 5–10 most important queries against it before shipping.",
  ],

  interview: [
    {
      question: "What is the difference between a conceptual, logical and physical data model?",
      answer: "The conceptual model captures business concepts and relationships with no technical detail. The logical model adds all attributes, keys and normalised structure but stays vendor-neutral. The physical model maps that to a specific database: data types, indexes, partitioning, storage parameters. Each level adds detail and narrows the audience.",
      level: "beginner",
    },
    {
      question: "How do you decide whether something is an entity or an attribute?",
      answer: "Ask whether it has its own identity and lifecycle, and whether you need to list, count, update or relate it independently. An address printed once on a label is an attribute; addresses a customer saves, reuses and sets as default are an entity. Requirements change this: a status that gains labels, ordering or translations is promoted to a lookup table.",
      level: "intermediate",
    },
    {
      question: "How would you approach designing the schema for a new feature?",
      answer: "Gather requirements and real examples, list entities and relationships with cardinalities, decide identity (primary keys), add attributes and constraints for the invariants, normalise to 3NF, then write the critical queries against the draft and check indexes and access patterns. Only then write the migration, ideally reviewed alongside an updated ER diagram.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "er-to-ddl",
      title: "Translate an ER fragment into tables",
      difficulty: "easy",
      language: "sql",
      prompt: `A conference app has this ER fragment: \`speakers ||--o< talks\` ("a speaker gives zero or many talks; a talk has exactly one speaker").

Create two tables:

- \`speakers\`: \`id\` (bigint identity primary key), \`full_name\` (text, required), \`email\` (text, required, unique).
- \`talks\`: \`id\` (bigint identity primary key), \`speaker_id\` (bigint, required, references \`speakers\`), \`title\` (text, required), \`duration_minutes\` (integer, required, between 5 and 120).

Keep the final \`SELECT\` from the starter: it lists the columns you created.`,
      requirements: ["Use the exact table and column names", "Every column is NOT NULL", "`talks.speaker_id` is a foreign key to `speakers(id)`", "Keep the final information_schema query"],
      starter: `CREATE TABLE speakers (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  full_name text NOT NULL,
  email     text NOT NULL UNIQUE
);

-- Create the talks table here

SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name IN ('speakers', 'talks')
ORDER BY table_name, ordinal_position;`,
      hints: [
        "The foreign key belongs on the *many* side of the relationship.",
        "`speaker_id bigint NOT NULL REFERENCES speakers(id)` makes the relationship mandatory.",
        "Use `CHECK (duration_minutes BETWEEN 5 AND 120)` for the allowed range.",
      ],
      tests: [
        {
          description: "both tables have the expected columns, types and nullability",
          expected: [
            { table_name: "speakers", column_name: "id", data_type: "bigint", is_nullable: "NO" },
            { table_name: "speakers", column_name: "full_name", data_type: "text", is_nullable: "NO" },
            { table_name: "speakers", column_name: "email", data_type: "text", is_nullable: "NO" },
            { table_name: "talks", column_name: "id", data_type: "bigint", is_nullable: "NO" },
            { table_name: "talks", column_name: "speaker_id", data_type: "bigint", is_nullable: "NO" },
            { table_name: "talks", column_name: "title", data_type: "text", is_nullable: "NO" },
            { table_name: "talks", column_name: "duration_minutes", data_type: "integer", is_nullable: "NO" },
          ],
        },
        {
          description: "columns appear in declaration order",
          orderMatters: true,
          hidden: true,
          expected: [
            { table_name: "speakers", column_name: "id", data_type: "bigint", is_nullable: "NO" },
            { table_name: "speakers", column_name: "full_name", data_type: "text", is_nullable: "NO" },
            { table_name: "speakers", column_name: "email", data_type: "text", is_nullable: "NO" },
            { table_name: "talks", column_name: "id", data_type: "bigint", is_nullable: "NO" },
            { table_name: "talks", column_name: "speaker_id", data_type: "bigint", is_nullable: "NO" },
            { table_name: "talks", column_name: "title", data_type: "text", is_nullable: "NO" },
            { table_name: "talks", column_name: "duration_minutes", data_type: "integer", is_nullable: "NO" },
          ],
        },
      ],
      solution: `CREATE TABLE speakers (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  full_name text NOT NULL,
  email     text NOT NULL UNIQUE
);

CREATE TABLE talks (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  speaker_id       bigint NOT NULL REFERENCES speakers(id),
  title            text NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 5 AND 120)
);

SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name IN ('speakers', 'talks')
ORDER BY table_name, ordinal_position;`,
      explanation: "The one-to-many relationship becomes a foreign key on `talks`, the *many* side. `NOT NULL` turns the minimum cardinality \"exactly one speaker\" into an enforced rule, and the `CHECK` constraint encodes the business range. The catalog query proves the physical model matches the logical one.",
    },
    {
      kind: "self-check",
      id: "library-er",
      title: "Model a library lending system",
      difficulty: "medium",
      language: "text",
      prompt: `Draw (in crow's foot text notation) the ER model for this requirement, then list the tables you would create:

"A library owns many copies of each book. A book has an ISBN, a title and one or more authors. Members borrow copies; each loan records when it was borrowed, when it is due and when it was returned. A copy can be on at most one open loan at a time. Members can reserve a *book* (not a specific copy)."`,
      requirements: ["Identify every entity and relationship", "Give cardinality and optionality for every relationship", "Distinguish book (the title) from copy (the physical item)", "State how 'at most one open loan per copy' could be enforced"],
      hints: [
        "There are at least five entities: book, author, copy, member, loan (plus reservation).",
        "Book ↔ author is many-to-many; book → copy is one-to-many.",
        "A partial unique index on `loan(copy_id) WHERE returned_at IS NULL` enforces one open loan per copy.",
      ],
      checklist: [
        "`book` and `copy` are separate entities (`book ||--o< copy`)",
        "`book` ↔ `author` is M:N, resolved with a `book_author` junction table",
        "`loan` references both `member` and `copy`, and has borrowed_at, due_at and nullable returned_at",
        "`reservation` references `book` (not `copy`) and `member`",
        "The one-open-loan rule is enforced with a partial unique index (or an equivalent constraint), not just application code",
      ],
      solution: `book    ||--o< copy         : "has physical"
book    }|--|{ author       : "written by"   -> junction book_author(book_id, author_id)
member  ||--o< loan         : borrows
copy    ||--o< loan         : "is lent in"
member  ||--o< reservation  : places
book    ||--o< reservation  : "is reserved in"

Tables:
book(isbn PK or id PK + isbn UNIQUE, title)
author(id PK, name)
book_author(book_id FK, author_id FK, PK(book_id, author_id))
copy(id PK, book_id FK NOT NULL, barcode UNIQUE, acquired_on)
member(id PK, email UNIQUE, name)
loan(id PK, copy_id FK NOT NULL, member_id FK NOT NULL,
     borrowed_at NOT NULL, due_at NOT NULL, returned_at NULL,
     CHECK (due_at > borrowed_at))
CREATE UNIQUE INDEX one_open_loan_per_copy ON loan(copy_id) WHERE returned_at IS NULL;
reservation(id PK, book_id FK, member_id FK, created_at, fulfilled_at NULL)`,
      explanation: "The key insight is separating the *work* (book) from the *physical item* (copy): loans attach to copies, reservations to books. The open-loan rule is a conditional uniqueness rule, which PostgreSQL expresses elegantly with a partial unique index; enforcing it only in code would allow double lending under concurrent requests.",
    },
  ],

  quiz: [
    {
      id: "q-levels",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "At which modelling level do you decide between `timestamptz` and `date` for a column?",
      options: ["Conceptual", "Logical", "Physical", "None: types are decided by the ORM"],
      answer: 2,
      explanation: "Concrete data types belong to the physical model, which targets a specific database. The conceptual model only says \"orders have a placement time\".",
    },
    {
      id: "q-crowsfoot",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "How do you read `departments ||--o< employees`?",
      options: [
        "Each department has exactly one employee",
        "Each department has zero or many employees; each employee belongs to exactly one department",
        "Each employee has zero or many departments",
        "Departments and employees are many-to-many",
      ],
      answer: 1,
      explanation: "`||` on the department side means each employee relates to exactly one department; `o<` on the employee side means a department has zero or many employees.",
    },
    {
      id: "q-multivalued",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Users can store any number of email addresses and mark one as primary. What is the best model?",
      options: [
        "Columns `email1`, `email2`, `email3`",
        "A `text[]` column plus a `primary_email` column",
        "A `user_emails(user_id, email, is_primary)` table with a partial unique index on `(user_id) WHERE is_primary`",
        "A comma-separated `emails` column",
      ],
      answer: 2,
      optionNotes: ["Fixed columns cap the number of values and make queries awkward.", "Arrays cannot have per-element foreign keys or uniqueness across users, and keeping `primary_email` consistent is manual.", null, "Strings cannot be constrained or indexed per value."],
      explanation: "A multi-valued attribute becomes a child table. The partial unique index guarantees at most one primary email per user, and a unique index on `email` can stop two users claiming the same address.",
    },
    {
      id: "q-derived",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Derived attributes such as an order total should normally be stored in their own column so that queries are fast.",
      answer: false,
      explanation: "By default, derive them in queries or views so they can never disagree with the source data. Storing them is a deliberate denormalisation that needs a mechanism to stay correct.",
    },
    {
      id: "q-entity-text",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "A many-to-many relationship between two entities is implemented with what kind of table? (two words)",
      accepted: ["junction table", "join table", "association table", "bridge table", "link table"],
      explanation: "A junction (join, association, bridge) table holds one row per related pair, with a foreign key to each side.",
    },
  ],

  recap: [
    "Data modelling decides what is stored, how it relates and which rules it obeys, before writing DDL.",
    "Conceptual → logical → physical adds detail: business terms, then keys and normal forms, then types and indexes.",
    "Entities have identity and a lifecycle; attributes describe them; relationships connect them.",
    "Multi-valued attributes become child tables; derived attributes are usually computed, not stored.",
    "Crow's foot notation shows minimum and maximum cardinality at each end of a relationship.",
    "Every invariant in the model must be enforced somewhere: a constraint, index, trigger or documented code path.",
  ],

  flashcards: [
    { id: "fc-entity", kind: "definition", front: "What is an entity?", back: "A kind of thing the business cares about that has its own **identity** and **lifecycle** (customer, order). It becomes a table." },
    { id: "fc-levels", kind: "concept", front: "Conceptual vs logical vs physical model?", back: "Conceptual: business concepts. Logical: attributes, keys, normalised, vendor-neutral. Physical: concrete types, indexes, storage for one database." },
    { id: "fc-crow", kind: "syntax", front: "What does `||--o<` mean?", back: "Exactly one on the left side; zero or many on the right side (a mandatory parent with optional children)." },
    { id: "fc-multivalued", kind: "mistake", front: "Why not store tags as `'a,b,c'` in one column?", back: "You cannot constrain, index, join or count individual values. Use a child or junction table." },
    { id: "fc-catalog", kind: "concept", front: "Where does PostgreSQL store your foreign keys?", back: "In the `pg_constraint` system catalog (visible through `information_schema.table_constraints`)." },
  ],

  references: [
    { label: "PostgreSQL: Data Definition", url: "https://www.postgresql.org/docs/current/ddl.html" },
    { label: "PostgreSQL: The Information Schema", url: "https://www.postgresql.org/docs/current/information-schema.html" },
    { label: "PostgreSQL: System Catalogs", url: "https://www.postgresql.org/docs/current/catalogs.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: relationships and cardinality                                     */
/* -------------------------------------------------------------------------- */

const relationshipsAndCardinality: Lesson = {
  slug: "relationships-and-cardinality",
  title: "Relationships and Cardinality: 1:1, 1:N and M:N",
  level: "beginner",
  minutes: 40,
  summary: "Model one-to-one, one-to-many, many-to-many and self-referencing relationships correctly, including optionality, junction tables with attributes and referential actions.",
  objectives: [
    "Determine cardinality and optionality for a relationship from requirements",
    "Implement 1:1, 1:N and M:N relationships with foreign keys and junction tables",
    "Give junction tables their own attributes and keys",
    "Choose ON DELETE behaviour that matches the business meaning",
  ],
  keyConcepts: ["Cardinality", "Optionality", "One-to-one", "One-to-many", "Many-to-many", "Junction table", "Self-referencing relationship", "Referential actions"],

  what: `**Cardinality** describes *how many* instances of one entity can relate to an instance of another. There are three basic kinds:

- **One-to-one (1:1):** a customer has at most one loyalty profile, and each profile belongs to one customer.
- **One-to-many (1:N):** a customer places many orders; each order has one customer.
- **Many-to-many (M:N):** an order contains many products; a product appears in many orders.

Each side also has an **optionality** (minimum cardinality): is the relationship *mandatory* (at least one) or *optional* (zero allowed)? "Every order has exactly one customer" and "a customer may have zero orders" are two different facts about the same relationship.`,

  why: `Getting cardinality wrong is one of the most expensive modelling mistakes, because it decides *where foreign keys live*:

- Model "an order has one shipping address" as a column, then the business allows split shipments, and every query, API and report touching addresses must change.
- Model M:N as a 1:N (a \`product.order_id\` column) and you can only ever sell a product once.
- Forget optionality and you either reject valid data (\`NOT NULL\` where zero is allowed) or accept invalid data (nullable where every row must have a parent).

Correct cardinalities also let the database **enforce** the rules: a unique foreign key guarantees 1:1, a composite primary key on a junction table prevents duplicate pairs, \`NOT NULL\` guarantees mandatory participation.`,

  how: `Ask two questions **for each direction** of the relationship:

1. "For one A, how many B can there be?" (zero, one, many)
2. "For one B, how many A can there be?"

Then apply the mapping:

| Cardinality | Implementation |
|---|---|
| 1:N | Foreign key column on the N side (\`orders.customer_id\`) |
| 1:1 | Foreign key on one side **plus a UNIQUE constraint** (or make the FK the primary key) |
| M:N | Junction table with two foreign keys and a composite primary key |
| Self 1:N | Foreign key to the same table (\`employees.manager_id\`) |

Optionality maps to \`NOT NULL\` on the foreign key (mandatory parent). The opposite minimum, "every customer has at least one order", cannot be expressed with a simple constraint, because the parent row must exist before any child. It needs deferred constraint triggers or is enforced in application workflows.`,

  subtopics: [
    {
      title: "One-to-many: the workhorse",
      body: `Most relationships are 1:N. The foreign key goes on the *many* side, because each child row points to exactly one parent while a parent can be referenced by any number of rows.

In the course dataset: \`orders.customer_id → customers\`, \`products.category_id → categories\`, \`reviews.product_id → products\`.

> [!WARNING]
> PostgreSQL automatically indexes primary keys and unique constraints, but **not foreign key columns**. Without an index on \`orders.customer_id\`, "orders of customer 42" scans the whole table, and deleting a customer scans \`orders\` to check for references. Index foreign keys you join or filter on.`,
      code: {
        language: "sql",
        code: `CREATE INDEX orders_customer_id_idx ON orders (customer_id);`,
      },
    },
    {
      title: "One-to-one: shared primary key or unique foreign key",
      body: `A true 1:1 is rarer than it looks. Common legitimate reasons:

- **Optional extension data**: a \`customer_profiles\` row exists only for customers who filled in a profile.
- **Separating hot and cold columns**: large, rarely read columns (a long bio, a document blob) split from a frequently read table.
- **Security boundaries**: sensitive columns (tax ids) in a table with tighter permissions.
- **Subtypes**: \`payments\` with one row in \`card_payments\` *or* \`bank_payments\`.

The cleanest implementation makes the child's **primary key also the foreign key**. That guarantees at most one child per parent, with no extra index. If both sides are mandatory, you usually should just merge the two tables.`,
      code: {
        language: "sql",
        code: `CREATE TABLE customer_profiles (
  customer_id integer PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
  bio         text,
  avatar_url  text
);`,
      },
    },
    {
      title: "Many-to-many: junction tables are entities too",
      body: `A relational table cannot hold "a list of products" in one row, so an M:N relationship becomes a **junction table**. \`order_items\` in the dataset is one: \`(order_id, product_id)\` is its primary key, so the same product cannot appear twice on one order.

Junction tables frequently grow **attributes of the relationship itself**: the quantity and the price *at the time of purchase* belong neither to the order nor to the product. When that happens the junction is really an entity (an *order line*, an *enrolment*, a *membership*) and deserves a good name.

Choose the primary key deliberately:

- \`PRIMARY KEY (a_id, b_id)\` if a pair may appear only once.
- A surrogate \`id\` plus extra columns if the same pair may appear several times (a student retaking a course in a different term: \`UNIQUE (student_id, course_id, term)\`).`,
    },
    {
      title: "Self-referencing relationships",
      body: `An entity can relate to itself. \`employees.manager_id → employees.id\` is a self-referencing 1:N (one manager, many reports), and \`categories.parent_id\` builds a tree. The top of the hierarchy has \`NULL\` as its parent.

Self-referencing M:N relationships need a junction table with two foreign keys to the same table: "user follows user", "product is an accessory of product". Add a \`CHECK (follower_id <> followee_id)\` when self-links make no sense. Querying hierarchies (recursive CTEs, closure tables) is covered in Module 4.`,
      code: {
        language: "sql",
        code: `CREATE TABLE follows (
  follower_id bigint NOT NULL REFERENCES users(id),
  followee_id bigint NOT NULL REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, followee_id),
  CHECK (follower_id <> followee_id)
);`,
      },
    },
    {
      title: "Referential actions: what happens on delete",
      body: `A foreign key also defines what happens when the referenced row is deleted or its key updated:

| Action | Effect | Use when |
|---|---|---|
| \`NO ACTION\` (default) / \`RESTRICT\` | Reject the delete while children exist | Children are important records (orders of a customer) |
| \`CASCADE\` | Delete the children too | Children are *parts* of the parent (order lines of an order) |
| \`SET NULL\` | Set the FK to NULL | The relationship is optional (a ticket's assignee leaves) |
| \`SET DEFAULT\` | Set the FK to its default | Reassign to a placeholder row |

\`NO ACTION\` and \`RESTRICT\` differ only in timing: \`NO ACTION\` checks at the end of the statement (or transaction, if deferred), \`RESTRICT\` immediately. Since PostgreSQL 15 you can limit \`SET NULL\` to some columns of a composite key: \`ON DELETE SET NULL (assignee_id)\`.

> [!WARNING]
> \`ON DELETE CASCADE\` is a business decision, not a convenience. Cascading from \`customers\` to \`orders\` would silently destroy financial records.`,
    },
  ],

  syntax: {
    body: "The three basic shapes side by side:",
    code: {
      language: "sql",
      code: `-- 1:N  (FK on the many side)
CREATE TABLE invoice (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id bigint NOT NULL REFERENCES customer(id)       -- mandatory parent
);

-- 1:1  (FK is also the PK)
CREATE TABLE invoice_pdf (
  invoice_id bigint PRIMARY KEY REFERENCES invoice(id) ON DELETE CASCADE,
  storage_key text NOT NULL
);

-- M:N  (junction table with its own attributes)
CREATE TABLE invoice_line (
  invoice_id bigint  NOT NULL REFERENCES invoice(id) ON DELETE CASCADE,
  product_id bigint  NOT NULL REFERENCES product(id),
  quantity   integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(12,2) NOT NULL,
  PRIMARY KEY (invoice_id, product_id)
);`,
    },
  },

  examples: [
    {
      id: "one-to-one-enforced",
      title: "Enforcing 1:1 with a shared primary key",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `-- Helper: run a statement and return 'ok' or the error instead of aborting.
CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE stmt;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE || ' ' || SQLERRM;
END $$;

CREATE TABLE customer_profiles (
  customer_id integer PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
  bio         text,
  avatar_url  text
);

SELECT try_sql($q$INSERT INTO customer_profiles VALUES (1, 'Coffee lover', NULL)$q$)   AS first_profile,
       try_sql($q$INSERT INTO customer_profiles VALUES (1, 'Second profile', NULL)$q$) AS second_profile,
       try_sql($q$INSERT INTO customer_profiles VALUES (99, 'Ghost', NULL)$q$)        AS unknown_customer;`,
      explanation: "The first insert succeeds. The second fails with `23505` (unique violation): the primary key allows only one profile per customer, which is what makes the relationship 1:1. The third fails with `23503` (foreign key violation) because customer 99 does not exist. The `try_sql` helper catches each error inside PL/pgSQL so all three results appear as one row; you will reuse this trick throughout the course.",
    },
    {
      id: "junction-query",
      title: "Navigating M:N through the junction table",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- Which customers bought each book? (orders <-> products via order_items)
SELECT p.name AS book,
       string_agg(DISTINCT c.name, ', ') AS bought_by
FROM products p
JOIN categories cat ON cat.id = p.category_id AND cat.name = 'Books'
JOIN order_items oi ON oi.product_id = p.id
JOIN orders o       ON o.id = oi.order_id AND o.status <> 'cancelled'
JOIN customers c    ON c.id = o.customer_id
GROUP BY p.name
ORDER BY p.name;`,
      explanation: "Two joins cross the junction: `products → order_items → orders`, then one more to `customers`. `DISTINCT` inside `string_agg` removes duplicates when a customer bought the same book in two orders. This is the typical shape of every M:N query.",
    },
    {
      id: "referential-actions",
      title: "CASCADE vs RESTRICT vs SET NULL",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE || ' ' || SQLERRM; END $$;

CREATE TABLE projects (id integer PRIMARY KEY, name text NOT NULL);
CREATE TABLE tasks (
  id          integer PRIMARY KEY,
  project_id  integer NOT NULL REFERENCES projects(id) ON DELETE CASCADE,  -- part-of
  assignee_id integer REFERENCES employees(id) ON DELETE SET NULL           -- optional
);
CREATE TABLE invoices (
  id         integer PRIMARY KEY,
  project_id integer NOT NULL REFERENCES projects(id) ON DELETE RESTRICT    -- must keep
);

INSERT INTO projects VALUES (1, 'Website'), (2, 'Mobile app');
INSERT INTO tasks VALUES (10, 1, 5), (11, 1, 6), (20, 2, 6);
INSERT INTO invoices VALUES (100, 2);

-- Run the deletes in one statement and keep their results...
CREATE TABLE outcome AS
SELECT try_sql('DELETE FROM employees WHERE id = 6') AS delete_employee,
       try_sql('DELETE FROM projects WHERE id = 1')  AS delete_project_1,
       try_sql('DELETE FROM projects WHERE id = 2')  AS delete_project_2;

-- ...then inspect the tables in a new statement (a new snapshot).
SELECT o.*,
       (SELECT count(*) FROM tasks)                           AS tasks_left,
       (SELECT count(*) FROM tasks WHERE assignee_id IS NULL) AS unassigned
FROM outcome o;`,
      explanation: "Deleting employee 6 sets `assignee_id` to NULL on tasks 11 and 20 (`SET NULL`). Deleting project 1 cascades to tasks 10 and 11. Deleting project 2 is rejected (`23001` restrict violation) because an invoice references it, so task 20 survives: one task remains and it is unassigned. The counts are read in a separate statement because a statement only sees data as of its own start (its snapshot). Each action encodes a different business meaning.",
    },
    {
      id: "enrolment-with-history",
      title: "Real-world: a junction that becomes an entity",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `-- Students can retake a course in a later term, so (student, course)
-- is NOT unique; (student, course, term_start) is.
CREATE TABLE students (id integer PRIMARY KEY, name text NOT NULL);
CREATE TABLE courses  (id integer PRIMARY KEY, code text NOT NULL UNIQUE);
CREATE TABLE enrolments (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id integer NOT NULL REFERENCES students(id),
  course_id  integer NOT NULL REFERENCES courses(id),
  term_start date    NOT NULL,             -- sortable, unlike 'spring'/'autumn'
  grade      text    CHECK (grade IN ('A', 'B', 'C', 'D', 'F')),
  UNIQUE (student_id, course_id, term_start)
);
CREATE INDEX enrolments_course_idx ON enrolments (course_id);

INSERT INTO students VALUES (1, 'Ana'), (2, 'Bo');
INSERT INTO courses  VALUES (1, 'DB101'), (2, 'OS201');
INSERT INTO enrolments (student_id, course_id, term_start, grade) VALUES
  (1, 1, '2024-01-15', 'F'),
  (1, 1, '2024-09-02', 'B'),
  (2, 1, '2024-09-02', 'A'),
  (2, 2, '2024-09-02', NULL);

-- Latest attempt per student and course
SELECT DISTINCT ON (s.id, c.id) s.name, c.code, e.term_start::text AS term, e.grade
FROM enrolments e
JOIN students s ON s.id = e.student_id
JOIN courses c  ON c.id = e.course_id
ORDER BY s.id, c.id, e.term_start DESC;`,
      explanation: "The enrolment has its own attributes (term, grade) and its own identity, so it gets a surrogate key and a business uniqueness rule. The secondary index on `course_id` serves \"who is enrolled in DB101?\"; the unique constraint's index already serves lookups by `student_id` because it is the leading column. `DISTINCT ON` returns Ana's latest DB101 attempt (B), Bo's DB101 (A) and Bo's ungraded OS201. Note that the term is stored as a `date`: labels like `'2024-spring'` and `'2024-autumn'` would sort alphabetically and pick the wrong attempt.",
    },
  ],

  visualization: {
    id: "sql-joins",
    caption: "Joins are how relationships are navigated at query time. Compare INNER and LEFT joins: a LEFT JOIN from customers to orders keeps customers with zero orders, which is exactly the *optional* side of a 1:N relationship.",
  },

  internals: `### How PostgreSQL enforces a foreign key

A foreign key is implemented with **internal triggers** (\`RI_ConstraintTrigger\`):

- On **INSERT/UPDATE of the child**, PostgreSQL looks up the parent key using the parent's unique index and takes a \`FOR KEY SHARE\` lock on the parent row, so the parent cannot be deleted concurrently before the child commits.
- On **DELETE/UPDATE of the parent**, it searches the child table for referencing rows. Without an index on the child's FK column, this is a **sequential scan of the child table for every deleted parent row**, which is why bulk-deleting customers can take minutes.

The referenced columns must have a primary key or unique constraint, so the parent lookup is always indexed. The referencing side is your responsibility.

### Lock interplay

\`FOR KEY SHARE\` is a weak lock: it does not block ordinary updates of non-key columns of the parent (which take \`FOR NO KEY UPDATE\`). This was introduced in PostgreSQL 9.3; before that, inserting order lines could block updates to the order row and cause surprising contention.

### Cardinality the database cannot see

PostgreSQL can enforce *maximums* (one via \`UNIQUE\`) and *mandatory parents* (via \`NOT NULL\`), but not *minimum children* ("an order has at least one line") or *maximum N > 1* ("at most 3 addresses"). Those need triggers, deferred constraint triggers, or a design that makes violations unrepresentable.`,

  mistakes: [
    {
      title: "Putting the foreign key on the wrong side",
      explanation: "A `customers.order_id` column means a customer can have only one order. The FK always goes on the *many* side.",
      wrong: { language: "sql", code: `CREATE TABLE customer (
  id       bigint PRIMARY KEY,
  order_id bigint REFERENCES customer_order(id) -- one order per customer!
);` },
      right: { language: "sql", code: `CREATE TABLE customer_order (
  id          bigint PRIMARY KEY,
  customer_id bigint NOT NULL REFERENCES customer(id)
);` },
    },
    {
      title: "Junction tables without a uniqueness rule",
      explanation: "A junction table with only a surrogate `id` lets the same pair be inserted twice, double-counting memberships or tags. Add a composite primary key or a `UNIQUE (a_id, b_id)` constraint.",
      wrong: { language: "sql", code: `CREATE TABLE product_tags (
  id bigserial PRIMARY KEY,
  product_id bigint REFERENCES products(id),
  tag_id     bigint REFERENCES tags(id)
);` },
      right: { language: "sql", code: `CREATE TABLE product_tags (
  product_id bigint NOT NULL REFERENCES products(id),
  tag_id     bigint NOT NULL REFERENCES tags(id),
  PRIMARY KEY (product_id, tag_id)
);` },
    },
    {
      title: "Forgetting to index foreign keys",
      explanation: "Joins and parent deletes scan the child table without an index on the FK column. PostgreSQL does not create it for you (unlike MySQL/InnoDB, which does).",
    },
    {
      title: "Using CASCADE by habit",
      explanation: "Cascading deletes from important entities (customers, accounts) can wipe out financial or legal records with a single statement. Cascade only into rows that are true *parts* of the parent.",
    },
  ],

  bestPractices: [
    "Write the cardinality and optionality of every relationship in both directions before creating tables.",
    "Index every foreign key column that is used in joins, filters or parent deletes.",
    "Give junction tables a composite primary key, or a surrogate key plus a UNIQUE constraint for the business pair.",
    "Name junction tables after the relationship when it has meaning (`enrolments`, `memberships`, `order_items`) rather than `a_b`.",
    "Choose ON DELETE per relationship: CASCADE for parts, RESTRICT for records you must keep, SET NULL for optional links.",
    "Implement 1:1 with the FK as the child's primary key; merge the tables if both sides are mandatory and always read together.",
  ],

  interview: [
    {
      question: "How do you implement a many-to-many relationship in a relational database?",
      answer: "With a junction table holding a foreign key to each side and a composite primary key (or unique constraint) on the pair. Attributes of the relationship itself (quantity, role, joined_at) live on the junction table, which often deserves its own domain name such as `enrolment` or `order_line`.",
      level: "beginner",
    },
    {
      question: "How can you guarantee a one-to-one relationship?",
      answer: "Make the child's foreign key unique, most simply by using it as the child's primary key (`profile.user_id PRIMARY KEY REFERENCES users`). That caps the child side at one. If both sides must exist, either merge the tables or use deferrable constraints so both rows can be inserted in one transaction.",
      level: "intermediate",
    },
    {
      question: "Why are unindexed foreign keys a performance problem even if you never join on them?",
      answer: "Deleting or updating the key of a parent row forces PostgreSQL to check the child table for references. Without an index this is a sequential scan per parent row, so bulk deletes become O(parents × children). It also holds locks longer, increasing contention.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "tags-junction",
      title: "Add product tags (M:N)",
      difficulty: "easy",
      language: "sql",
      prompt: `Products can have many tags and a tag applies to many products.

1. Create \`tags(id integer PRIMARY KEY, name text NOT NULL UNIQUE)\`.
2. Create the junction table \`product_tags(product_id, tag_id)\` with foreign keys to \`products\` and \`tags\` and a composite primary key.
3. Insert tags \`(1, 'portable')\` and \`(2, 'gift')\`. Tag products 2, 4 and 6 as portable; products 6, 9 and 12 as gift.
4. Return one row per tagged product with columns \`product\` (product name) and \`tags\` (tag names joined with \`', '\` in alphabetical order), ordered by product name.`,
      requirements: ["Composite primary key on product_tags", "Foreign keys to both parents", "Columns named `product` and `tags`", "Order by product name"],
      starter: `CREATE TABLE tags (
  id   integer PRIMARY KEY,
  name text NOT NULL UNIQUE
);

-- 1. create product_tags
-- 2. insert tags and product_tags rows
-- 3. query

SELECT name AS product, '' AS tags FROM products WHERE false;`,
      hints: [
        "`PRIMARY KEY (product_id, tag_id)` goes after the column list.",
        "Join `products → product_tags → tags`, then `GROUP BY p.id, p.name`.",
        "`string_agg(t.name, ', ' ORDER BY t.name)` builds the sorted list.",
      ],
      tests: [
        {
          description: "returns the five tagged products with their tags",
          expected: [
            { product: "Bluetooth Speaker", tags: "gift, portable" },
            { product: "Chef Knife", tags: "gift" },
            { product: "Clean Code", tags: "gift" },
            { product: "Laptop Air 13", tags: "portable" },
            { product: "Wireless Mouse", tags: "portable" },
          ],
        },
        {
          description: "rows are ordered by product name",
          orderMatters: true,
          expected: [
            { product: "Bluetooth Speaker", tags: "gift, portable" },
            { product: "Chef Knife", tags: "gift" },
            { product: "Clean Code", tags: "gift" },
            { product: "Laptop Air 13", tags: "portable" },
            { product: "Wireless Mouse", tags: "portable" },
          ],
        },
      ],
      solution: `CREATE TABLE tags (
  id   integer PRIMARY KEY,
  name text NOT NULL UNIQUE
);

CREATE TABLE product_tags (
  product_id integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  tag_id     integer NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, tag_id)
);

INSERT INTO tags (id, name) VALUES (1, 'portable'), (2, 'gift');
INSERT INTO product_tags (product_id, tag_id) VALUES
  (2, 1), (4, 1), (6, 1),
  (6, 2), (9, 2), (12, 2);

SELECT p.name AS product,
       string_agg(t.name, ', ' ORDER BY t.name) AS tags
FROM products p
JOIN product_tags pt ON pt.product_id = p.id
JOIN tags t          ON t.id = pt.tag_id
GROUP BY p.id, p.name
ORDER BY p.name;`,
      explanation: "The junction table stores one row per (product, tag) pair; the composite primary key prevents tagging a product twice with the same tag. `ON DELETE CASCADE` is appropriate here because a tagging has no meaning once the product or tag is gone. Product 6 (Bluetooth Speaker) has both tags, so it appears once with an aggregated list.",
    },
    {
      kind: "code",
      id: "popular-products",
      title: "Query across the orders ↔ products relationship",
      difficulty: "medium",
      language: "sql",
      prompt: `\`order_items\` is the junction between \`orders\` and \`products\`. Find products bought by **at least 3 distinct customers**, ignoring cancelled orders.

Return \`name\` and \`customers\` (the distinct customer count), ordered by \`customers\` descending, then \`name\`.`,
      requirements: ["Join order_items, orders and products", "Exclude orders with status 'cancelled'", "Count distinct customers, not order lines", "Filter groups with HAVING"],
      starter: `SELECT p.name, count(*) AS customers
FROM order_items oi
JOIN products p ON p.id = oi.product_id
GROUP BY p.id, p.name
ORDER BY customers DESC, p.name;`,
      hints: [
        "You need `orders` to know the customer and the status.",
        "`count(DISTINCT o.customer_id)` counts each customer once even if they ordered twice.",
        "Filter rows with `WHERE o.status <> 'cancelled'` and groups with `HAVING count(DISTINCT o.customer_id) >= 3`.",
      ],
      tests: [
        {
          description: "returns the four products with three distinct customers",
          expected: [
            { name: "Clean Code", customers: 3 },
            { name: "Desk Lamp", customers: 3 },
            { name: "Mechanical Keyboard", customers: 3 },
            { name: "The Pragmatic Programmer", customers: 3 },
          ],
        },
        {
          description: "ordered by customers desc, then name",
          orderMatters: true,
          hidden: true,
          expected: [
            { name: "Clean Code", customers: 3 },
            { name: "Desk Lamp", customers: 3 },
            { name: "Mechanical Keyboard", customers: 3 },
            { name: "The Pragmatic Programmer", customers: 3 },
          ],
        },
      ],
      solution: `SELECT p.name, count(DISTINCT o.customer_id) AS customers
FROM order_items oi
JOIN orders o   ON o.id = oi.order_id
JOIN products p ON p.id = oi.product_id
WHERE o.status <> 'cancelled'
GROUP BY p.id, p.name
HAVING count(DISTINCT o.customer_id) >= 3
ORDER BY customers DESC, p.name;`,
      explanation: "Customers are reached through two hops: product → order_items → orders. Counting `DISTINCT o.customer_id` avoids counting a repeat buyer twice, and the status filter happens before grouping. Ten other products have exactly two buyers and are filtered out by `HAVING`.",
    },
    {
      kind: "self-check",
      id: "cardinality-decisions",
      title: "Decide cardinalities for a ride-sharing app",
      difficulty: "hard",
      language: "sql",
      prompt: `For each relationship below, state the cardinality and optionality in both directions and write the DDL fragment that implements it:

1. A rider has a wallet; a wallet belongs to one rider.
2. A driver can be registered with several vehicles over time but drives **one active vehicle** at a time.
3. A trip has one rider and (once accepted) one driver.
4. Riders can save favourite drivers.`,
      requirements: ["Cardinality and optionality for each relationship", "DDL for each relationship", "Enforce the single active vehicle rule in the database"],
      hints: [
        "Wallet: 1:1. Use the rider id as the wallet's primary key.",
        "Driver-vehicle is 1:N; the 'one active' rule is a partial unique index.",
        "A trip's driver is optional until acceptance (nullable FK); favourites are M:N.",
      ],
      checklist: [
        "Wallet uses `rider_id` as PRIMARY KEY and foreign key (1:1)",
        "`vehicles.driver_id NOT NULL` plus `CREATE UNIQUE INDEX ... ON vehicles(driver_id) WHERE is_active`",
        "`trips.rider_id NOT NULL` and `trips.driver_id` nullable, with a CHECK tying driver_id to status (e.g. requested trips may have no driver)",
        "Favourites as a junction table with PRIMARY KEY (rider_id, driver_id)",
      ],
      solution: `-- 1. 1:1, wallet mandatory for its rider
CREATE TABLE wallets (
  rider_id bigint PRIMARY KEY REFERENCES riders(id) ON DELETE CASCADE,
  balance_cents bigint NOT NULL DEFAULT 0 CHECK (balance_cents >= 0)
);

-- 2. 1:N, at most one active vehicle per driver
CREATE TABLE vehicles (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  driver_id bigint NOT NULL REFERENCES drivers(id),
  plate     text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX one_active_vehicle ON vehicles (driver_id) WHERE is_active;

-- 3. rider mandatory, driver optional until accepted
CREATE TABLE trips (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  rider_id  bigint NOT NULL REFERENCES riders(id),
  driver_id bigint REFERENCES drivers(id),
  status    text NOT NULL CHECK (status IN ('requested', 'accepted', 'completed', 'cancelled')),
  CHECK (status IN ('requested', 'cancelled') OR driver_id IS NOT NULL)
);
CREATE INDEX trips_rider_idx  ON trips (rider_id);
CREATE INDEX trips_driver_idx ON trips (driver_id);

-- 4. M:N
CREATE TABLE favourite_drivers (
  rider_id  bigint NOT NULL REFERENCES riders(id) ON DELETE CASCADE,
  driver_id bigint NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
  PRIMARY KEY (rider_id, driver_id)
);`,
      explanation: "Each rule maps to a precise construct: shared PK for 1:1, a partial unique index for 'one active at a time', a nullable FK plus a status CHECK for 'optional until accepted', and a junction table for M:N. Pushing these rules into the schema means no code path can violate them.",
    },
  ],

  quiz: [
    {
      id: "q-fk-side",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In a 1:N relationship between `authors` (1) and `posts` (N), where does the foreign key go?",
      options: ["`authors.post_id`", "`posts.author_id`", "In a junction table", "On both tables"],
      answer: 1,
      explanation: "The *many* side holds the reference to its single parent: each post points to one author.",
    },
    {
      id: "q-one-to-one",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Which addition turns `user_settings.user_id bigint REFERENCES users(id)` into a 1:1 relationship?",
      options: ["`NOT NULL`", "`UNIQUE` (or making it the PRIMARY KEY)", "`ON DELETE CASCADE`", "An index on `users.id`"],
      answer: 1,
      optionNotes: ["NOT NULL makes the parent mandatory but still allows many settings rows per user.", null, "Cascading affects deletes, not cardinality.", "`users.id` is already indexed as a primary key."],
      explanation: "Uniqueness on the foreign key limits each user to at most one settings row.",
    },
    {
      id: "q-delete-actions",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which relationships are reasonable candidates for `ON DELETE CASCADE`? (Select all that apply)",
      options: ["order → order_items", "customer → orders", "post → post_tags (junction)", "employee → payroll records"],
      answers: [0, 2],
      explanation: "Order lines and tag links are parts of their parent with no meaning on their own. Orders and payroll records are business and legal records that must not disappear because a parent row was deleted.",
    },
    {
      id: "q-fk-index",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "PostgreSQL automatically creates an index on every foreign key column.",
      answer: false,
      explanation: "It indexes primary keys and unique constraints, not referencing columns. Create indexes on FK columns you join on or whose parents get deleted.",
    },
    {
      id: "q-bug-junction",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Users report that some students appear twice in a class list. What is the bug?",
      code: { language: "sql", code: `CREATE TABLE class_members (
  id         bigserial PRIMARY KEY,
  class_id   bigint NOT NULL REFERENCES classes(id),
  student_id bigint NOT NULL REFERENCES students(id)
);` },
      options: [
        "`bigserial` should be `integer`",
        "There is no uniqueness on `(class_id, student_id)`",
        "The foreign keys should be nullable",
        "The table needs ON DELETE CASCADE",
      ],
      answer: 1,
      explanation: "Without a composite primary key or `UNIQUE (class_id, student_id)`, retries or double clicks insert the same pair twice.",
    },
  ],

  recap: [
    "Ask about cardinality and optionality in both directions for every relationship.",
    "1:N → FK on the many side; 1:1 → unique FK (often the child's PK); M:N → junction table.",
    "Junction tables often carry attributes of the relationship and deserve real names.",
    "Self-referencing FKs model hierarchies and networks within one table.",
    "ON DELETE actions encode business meaning: CASCADE for parts, RESTRICT for records, SET NULL for optional links.",
    "Index foreign key columns: PostgreSQL does not do it automatically.",
  ],

  flashcards: [
    { id: "fc-cardinality", kind: "definition", front: "Cardinality vs optionality?", back: "Cardinality is the **maximum** (one or many); optionality is the **minimum** (zero or one)." },
    { id: "fc-mn", kind: "syntax", front: "How do you prevent duplicate pairs in a junction table?", back: "`PRIMARY KEY (a_id, b_id)` or a surrogate key plus `UNIQUE (a_id, b_id)`." },
    { id: "fc-noaction", kind: "concept", front: "NO ACTION vs RESTRICT?", back: "Both reject deleting a referenced parent. NO ACTION checks at end of statement (or commit if deferred); RESTRICT checks immediately and cannot be deferred." },
    { id: "fc-fkindex", kind: "mistake", front: "Why index FK columns?", back: "Joins and parent deletes/updates must search the child table; without an index each check is a sequential scan." },
    { id: "fc-selfref", kind: "concept", front: "How is an org chart modelled?", back: "A self-referencing FK: `employees.manager_id REFERENCES employees(id)`, NULL for the root." },
  ],

  references: [
    { label: "PostgreSQL: Foreign Keys", url: "https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-FK" },
    { label: "PostgreSQL: Explicit Locking (row-level locks)", url: "https://www.postgresql.org/docs/current/explicit-locking.html#LOCKING-ROWS" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const modellingFundamentals: Module = {
  slug: "modelling-fundamentals",
  title: "Data Modelling Fundamentals",
  level: "beginner",
  introduction: `Every durable application starts with a good model of its data. This module teaches the modelling process from requirements to tables: how to find entities, attributes and relationships, how to draw and read ER diagrams, and how to translate cardinalities (1:1, 1:N, M:N) into foreign keys and junction tables that the database can enforce.`,
  objectives: [
    "Run a modelling process from requirements to a physical schema",
    "Read and draw crow's foot ER diagrams",
    "Implement 1:1, 1:N, M:N and self-referencing relationships",
    "Choose referential actions that match the business meaning",
  ],
  lessons: [dataModellingProcess, relationshipsAndCardinality],
  quiz: [
    {
      id: "m1-entity",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "In a hotel system, which of these is most clearly an **entity** rather than an attribute?",
      options: ["Room colour", "Reservation", "Guest's email", "Check-in date"],
      answer: 1,
      explanation: "A reservation has its own identity and lifecycle (created, confirmed, cancelled) and relates guests to rooms. The others describe an entity.",
    },
    {
      id: "m1-mn",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Doctors see many patients and patients see many doctors. How many tables do you need for doctors, patients and their relationship?",
      options: ["1", "2", "3", "4"],
      answer: 2,
      explanation: "Two entity tables plus one junction table (for example `appointments`).",
    },
    {
      id: "m1-optional",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Every invoice **must** belong to a customer. Which column definition expresses that?",
      options: [
        "`customer_id bigint REFERENCES customers(id)`",
        "`customer_id bigint NOT NULL REFERENCES customers(id)`",
        "`customer_id bigint UNIQUE REFERENCES customers(id)`",
        "`customer_id bigint DEFAULT 0`",
      ],
      answer: 1,
      explanation: "The foreign key guarantees the referenced customer exists; NOT NULL guarantees there is one.",
    },
    {
      id: "m1-derived",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A comma-separated list column is an acceptable way to model a multi-valued attribute if the list is short.",
      answer: false,
      explanation: "Length does not matter: you still lose constraints, indexing, joins and per-value updates. Use a child table.",
    },
    {
      id: "m1-cascade",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A support ticket has an optional `assignee_id` referencing `agents`. When an agent leaves and their row is deleted, tickets must remain but become unassigned. Which action fits?",
      options: ["ON DELETE CASCADE", "ON DELETE RESTRICT", "ON DELETE SET NULL", "No foreign key at all"],
      answer: 2,
      explanation: "SET NULL keeps the ticket and clears the optional link. CASCADE would delete tickets; RESTRICT would block removing the agent; dropping the FK allows dangling ids.",
    },
  ],
  assignment: {
    title: "Model an event-ticketing platform",
    brief: "Produce a conceptual ER diagram and a physical PostgreSQL schema for a ticketing platform: organisers create events at venues; events have several ticket types with prices and quotas; customers place orders containing tickets; each ticket is issued for one seat (seated events) or general admission.",
    requirements: [
      "An ER diagram in crow's foot text notation with cardinality and optionality on every relationship",
      "CREATE TABLE statements with primary keys, foreign keys and NOT NULL where mandatory",
      "At least one junction table that carries its own attributes",
      "Explicit ON DELETE choice for every foreign key, with a one-line justification",
      "Indexes on foreign keys used for the five most important queries (list them)",
    ],
    acceptanceCriteria: [
      "The schema runs without errors in the SQL playground",
      "A seat cannot be sold twice for the same event (enforced by a constraint or unique index)",
      "Deleting an event with sold tickets is rejected",
      "Every relationship in the diagram maps to exactly one foreign key or junction table",
    ],
    stretchGoals: ["Model refunds and partial refunds without losing the original order lines", "Add a waitlist for sold-out ticket types"],
  },
  summary: [
    "Model before you migrate: requirements → entities and relationships → keys and rules → physical schema.",
    "Entities have identity and lifecycle; multi-valued attributes become child tables.",
    "Cardinality decides where foreign keys live; optionality decides NOT NULL.",
    "Junction tables implement M:N and often become entities with their own attributes.",
    "Referential actions and FK indexes are part of the design, not afterthoughts.",
  ],
};

export default modellingFundamentals;
