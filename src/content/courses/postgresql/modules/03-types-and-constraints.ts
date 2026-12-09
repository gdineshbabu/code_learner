import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Data types                                                        */
/* -------------------------------------------------------------------------- */

const dataTypes: Lesson = {
  slug: "data-types",
  title: "PostgreSQL Data Types: Choosing the Right Column Type",
  level: "beginner",
  minutes: 40,
  summary: "Pick the right type for every column: exact numeric vs floating point, text vs varchar, booleans, dates, timestamps with and without time zone, intervals, UUIDs, arrays, enums and identity columns.",
  objectives: [
    "Choose between integer, bigint, numeric and double precision for a given value",
    "Explain why text is the default string type in PostgreSQL",
    "Use date, timestamptz and interval correctly, including time-zone behaviour",
    "Use UUID, array and enum types and know their trade-offs",
    "Generate surrogate keys with identity columns instead of serial",
  ],
  keyConcepts: ["integer / bigint", "numeric (exact)", "double precision (approximate)", "text vs varchar(n)", "timestamptz", "interval", "uuid", "Arrays", "Enum types", "GENERATED AS IDENTITY", "Casting"],

  what: `Every column in PostgreSQL has a **data type** that defines which values it can hold, how much space they take, which operators and functions apply to them and how they sort. PostgreSQL has an unusually rich type system:

- **Numeric:** \`smallint\`, \`integer\`, \`bigint\`, exact \`numeric(p, s)\`, approximate \`real\` / \`double precision\`.
- **Character:** \`text\`, \`varchar(n)\`, \`char(n)\`.
- **Boolean:** \`boolean\` (true, false, NULL).
- **Date/time:** \`date\`, \`time\`, \`timestamp\`, \`timestamptz\`, \`interval\`.
- **Others:** \`uuid\`, \`jsonb\`, \`bytea\`, network types (\`inet\`), ranges (\`daterange\`), geometric types, **arrays** of any type, and user-defined **enum** and composite types.`,

  why: `The type is the first line of data integrity and has real consequences in production:

- **Money stored as floating point** accumulates rounding errors: \`0.1 + 0.2\` is not \`0.3\` in \`double precision\`. Invoices that are off by a cent cause reconciliation failures.
- **\`integer\` primary keys overflow** at about 2.1 billion rows; migrating a busy table to \`bigint\` later is painful.
- **\`timestamp\` without time zone** stores wall-clock time with no zone, so a server or user in another zone misinterprets it.
- **Strings for everything** ("2024-13-45" in a text column) push validation into every application and prevent date arithmetic and efficient indexing.

Choosing the right type makes invalid values impossible, saves space and lets the planner use the right operators and indexes.`,

  how: `When you insert a value, PostgreSQL parses the literal with the column type's **input function** (for example \`date_in\`) and rejects it if it is not valid: \`'2024-02-30'::date\` raises an error. Stored values use the type's internal binary representation: an \`integer\` is 4 bytes, a \`date\` is a 4-byte day count, a \`timestamptz\` is an 8-byte count of microseconds since 2000-01-01 UTC.

**Casts** convert between types, either explicitly (\`'42'::integer\`) or implicitly when PostgreSQL knows a safe conversion (an \`integer\` compared with a \`numeric\` is promoted to \`numeric\`). Operators are resolved by type: \`date - date\` returns an integer number of days, \`timestamp - timestamp\` returns an \`interval\`, \`text || text\` concatenates.

Variable-length types (\`text\`, \`numeric\`, arrays, \`jsonb\`) use the **varlena** format: a length header followed by the data. Values larger than about 2 kB are compressed and/or moved out of line into a **TOAST** table automatically.`,

  subtopics: [
    {
      title: "Integers, numeric and floating point",
      body: `| Type | Size | Range / precision | Use for |
|---|---|---|---|
| \`smallint\` | 2 B | ±32,767 | small codes, priorities |
| \`integer\` | 4 B | ±2.1 billion | counts, quantities |
| \`bigint\` | 8 B | ±9.2 × 10¹⁸ | primary keys of large tables, byte counts |
| \`numeric(p, s)\` | variable | exact, up to 131,072 digits before the point | money, anything that must add up exactly |
| \`double precision\` | 8 B | ~15 significant digits, approximate | measurements, scientific data, ML features |

\`numeric(10, 2)\` stores up to 10 digits, 2 after the decimal point; inserting 12.345 rounds to 12.35, and a value with too many integer digits raises "numeric field overflow". Floating-point types follow IEEE 754, so most decimal fractions cannot be represented exactly. Numeric arithmetic is slower than integer or float arithmetic, but correctness wins for money.`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT 0.1::float8 + 0.2::float8         AS float_sum,      -- 0.30000000000000004
       0.1::float8 + 0.2::float8 = 0.3   AS float_equal,    -- false
       0.1::numeric + 0.2::numeric = 0.3 AS numeric_equal,  -- true
       12.345::numeric(5, 2)             AS rounded,        -- 12.35
       2147483647::bigint + 1            AS past_int_max;`,
      },
    },
    {
      title: "text, varchar(n) and char(n)",
      body: `In PostgreSQL, \`text\` and \`varchar(n)\` are stored **identically** and perform the same; \`varchar(n)\` merely adds a length check. \`char(n)\` pads with spaces and is almost never what you want.

Recommended practice: use \`text\` and, if a real business rule limits the length, express it as a \`CHECK (length(code) <= 20)\` constraint, which is easy to change later. One subtlety: an *explicit cast* to \`varchar(n)\` silently truncates (\`'abc'::varchar(2)\` is \`'ab'\`), while *inserting* an over-long value into a \`varchar(n)\` column raises an error.`,
    },
    {
      title: "Dates, timestamps, time zones and intervals",
      body: `- \`date\`: a calendar day, no time.
- \`timestamp\` (without time zone): a wall-clock reading with no zone attached. PostgreSQL never converts it.
- \`timestamptz\` (with time zone): an **absolute instant**. Input is converted to UTC for storage; output is converted to the session's \`TimeZone\` setting. The zone itself is not stored.
- \`interval\`: a duration such as \`'1 month 2 days 03:00'\`, stored as separate months, days and microseconds because months and days have variable length.

Use **\`timestamptz\` for events** (created_at, paid_at). Use \`date\` for calendar concepts (birthdays, due dates). Plain \`timestamp\` fits only truly zone-less values such as "store opens at 09:00 local time".

Arithmetic: \`date - date\` is an integer (days); \`date + integer\` adds days; \`timestamptz + interval '1 month'\` respects month lengths (Jan 31 + 1 month = Feb 29 in 2024).`,
      code: {
        language: "sql",
        runnable: true,
        code: `SELECT ('2024-03-15'::date - '2024-01-01'::date)                       AS days_between,
       ('2024-01-31'::date + interval '1 month')::date::text             AS plus_one_month,
       age('2024-12-31'::date, '2023-01-15'::date)::text                 AS age_text,
       (timestamptz '2024-06-01 12:00:00+00' AT TIME ZONE 'Asia/Tokyo')::text AS tokyo_wall_clock,
       extract(dow FROM '2024-06-01'::date)                              AS day_of_week; -- 6 = Saturday`,
      },
    },
    {
      title: "Booleans and UUIDs",
      body: `\`boolean\` accepts \`true\`/\`false\` and also the input strings \`'t'\`, \`'yes'\`, \`'on'\`, \`'1'\` (and their negatives). It takes 1 byte. Use it instead of \`'Y'/'N'\` text columns.

\`uuid\` stores a 128-bit identifier in 16 bytes (versus 36+ bytes as text). \`gen_random_uuid()\` (built in since PostgreSQL 13) generates a random **version 4** UUID. UUIDs let clients generate ids without a database round trip and do not leak row counts, but random v4 values are scattered across a B-tree index, causing more page splits and cache misses than sequential ids. Time-ordered **UUIDv7** values avoid this; PostgreSQL 18 adds a built-in \`uuidv7()\`, and on 17 they can be generated by the application or an extension.`,
    },
    {
      title: "Arrays and enum types",
      body: `Any type can be used as an **array**: \`text[]\`, \`integer[]\`. Arrays are 1-based; useful operators are \`@>\` (contains), \`&&\` (overlaps), \`= ANY(array)\`, and functions \`array_length\`, \`unnest\`, \`array_agg\`. Arrays suit small, ordered lists of tags or values that are always read with their row. If you need to join on, constrain or update individual elements, a separate table is better.

An **enum** is a user-defined type with a fixed, ordered list of labels: \`CREATE TYPE order_status AS ENUM ('pending', 'paid', ...)\`. Enums take 4 bytes, reject unknown values and sort in declaration order. Adding a value is easy (\`ALTER TYPE ... ADD VALUE\`), but removing or renaming values is hard. For lists that change often, use a lookup table with a foreign key or a \`text\` column with a CHECK constraint (as the shop dataset does).`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE TYPE order_state AS ENUM ('pending', 'paid', 'shipped', 'delivered', 'cancelled');

SELECT 'paid'::order_state < 'shipped'::order_state   AS enum_ordering,  -- true: declaration order
       ARRAY['sql', 'json'] @> ARRAY['sql']            AS contains_sql,
       3 = ANY(ARRAY[1, 2, 3])                         AS any_match,
       (ARRAY[10, 20, 30])[1]                          AS first_element;  -- arrays are 1-based`,
      },
    },
    {
      title: "Identity columns vs serial",
      body: `Surrogate keys are usually generated by a **sequence**. The modern, SQL-standard way is an **identity column**:

\`\`\`sql
id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY
\`\`\`

\`GENERATED ALWAYS\` rejects manually supplied ids unless you write \`OVERRIDING SYSTEM VALUE\`; \`GENERATED BY DEFAULT\` accepts them. The older \`serial\` / \`bigserial\` pseudo-types create an integer column with a \`DEFAULT nextval('..._seq')\`; they still work but the sequence is a separate object with looser ownership and permission semantics. Prefer identity columns for new tables (PostgreSQL 10+).

Sequences are **not transactional**: a rolled-back insert still consumes a value, so gaps in ids are normal and must not be relied upon.`,
    },
  ],

  syntax: {
    body: "A table that uses a range of types correctly:",
    code: {
      language: "sql",
      code: `CREATE TYPE payment_method AS ENUM ('card', 'bank_transfer', 'wallet');

CREATE TABLE payments (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  public_id   uuid          NOT NULL DEFAULT gen_random_uuid(),
  order_id    integer       NOT NULL,
  amount      numeric(12,2) NOT NULL,          -- exact money
  currency    char(3)       NOT NULL,          -- ISO code, fixed length is fine here
  method      payment_method NOT NULL,
  captured    boolean       NOT NULL DEFAULT false,
  tags        text[]        NOT NULL DEFAULT '{}',
  paid_at     timestamptz   NOT NULL DEFAULT now(),  -- an instant
  refund_window interval    NOT NULL DEFAULT interval '30 days'
);`,
    },
  },

  examples: [
    {
      id: "type-inspection",
      title: "Inspect the types of the shop dataset",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `SELECT table_name, column_name, data_type, numeric_precision, numeric_scale
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name IN ('products', 'orders')
ORDER BY table_name, ordinal_position;`,
      explanation: "`products.price` is `numeric` with precision 10 and scale 2: exact money. `orders.ordered_at` is a `date`. `pg_typeof(expr)` shows the type of any expression, which helps when an operator behaves unexpectedly.",
    },
    {
      id: "invalid-input",
      title: "Types reject invalid values",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `-- February 30th does not exist: the date input function rejects it.
SELECT '2024-02-30'::date;`,
      explanation: "This raises the error `date/time field value out of range: \"2024-02-30\"`. A text column would happily store it and every consumer would have to cope. Change the literal to `'2024-02-29'` (2024 is a leap year) and it succeeds.",
    },
    {
      id: "identity",
      title: "Identity columns generate keys",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE tickets (
  id       integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title    text NOT NULL,
  priority smallint NOT NULL DEFAULT 3
);

INSERT INTO tickets (title) VALUES ('Login fails'), ('Typo on pricing page');
INSERT INTO tickets (title, priority) VALUES ('Checkout 500 error', 1);

-- INSERT INTO tickets (id, title) VALUES (99, 'x');  -- error: cannot insert a non-DEFAULT value into column "id"

SELECT id, title, priority FROM tickets ORDER BY id;`,
      explanation: "The identity column fills `id` with 1, 2, 3 from its sequence, and `priority` falls back to its DEFAULT when omitted. Uncomment the explicit-id insert to see GENERATED ALWAYS protecting the sequence from being bypassed (which would later cause duplicate-key errors).",
    },
    {
      id: "timestamptz-demo",
      title: "timestamptz stores an instant, displays in the session zone",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE events (id int, happened_at timestamptz, local_wall timestamp);
INSERT INTO events VALUES (1, '2024-06-01 12:00:00+00', '2024-06-01 12:00:00');

BEGIN;
SET LOCAL TIME ZONE 'America/New_York';   -- LOCAL: reverts at COMMIT
SELECT happened_at::text AS as_seen_in_new_york,   -- 08:00 -04
       local_wall::text  AS wall_clock_unchanged   -- 12:00, no conversion
FROM events;
COMMIT;`,
      explanation: "The `timestamptz` value is the same instant, rendered as 08:00 in New York (UTC−4 in June). The plain `timestamp` is just a wall-clock reading and is shown unchanged in every zone: if it was meant as UTC, readers in New York now misinterpret it by four hours.",
    },
    {
      id: "array-tags",
      title: "Real-world: tagging with arrays",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE posts (
  id    integer PRIMARY KEY,
  title text NOT NULL,
  tags  text[] NOT NULL DEFAULT '{}'
);
INSERT INTO posts VALUES
  (1, 'Indexing 101',   ARRAY['sql', 'performance']),
  (2, 'Intro to JSONB', ARRAY['sql', 'json']),
  (3, 'CSS Grid',       ARRAY['css']);

SELECT title,
       tags,
       tags && ARRAY['json', 'css'] AS mentions_json_or_css
FROM posts
WHERE 'sql' = ANY(tags)
ORDER BY id;`,
      explanation: "Arrays keep a short list of tags with the row and support containment (`@>`), overlap (`&&`) and `ANY`. A GIN index on `tags` makes `@>` and `&&` fast. If tags needed their own attributes (description, owner) or referential integrity, a `post_tags` join table would be the better model.",
    },
  ],

  internals: `### Storage and alignment

Each row (heap tuple) has a ~23-byte header followed by column values. Fixed-width types are **aligned** to 2, 4 or 8 bytes, so column order can waste padding: \`(smallint, bigint, smallint)\` uses more space than \`(bigint, smallint, smallint)\`. On very large tables, ordering columns from widest fixed-width to narrowest, then variable-length ones, can save several percent.

### varlena and TOAST

\`text\`, \`numeric\`, arrays and \`jsonb\` are *varlena* values with a 1- or 4-byte length header. When a row would exceed about 2 kB, PostgreSQL first compresses large values (pglz, or lz4 if configured) and then moves them into the table's **TOAST** relation, leaving a pointer in the row. Queries that do not select the large column never read the TOAST data.

### Dates and times

\`date\` is a 4-byte count of days from 2000-01-01; \`timestamp\` and \`timestamptz\` are both 8-byte microsecond counts. The only difference is how input and output are interpreted: timestamptz converts input to UTC using the given or session zone and converts output to the session zone. The time-zone rules come from the IANA tz database compiled into PostgreSQL.

### numeric

\`numeric\` is stored in base 10,000 digits (each 2 bytes) plus a header, which is why it is exact but slower than hardware integer or float arithmetic.`,

  mistakes: [
    {
      title: "Storing money in float or double precision",
      explanation: "Binary floating point cannot represent most decimal fractions exactly, so sums drift. Use numeric with a fixed scale (or integer cents).",
      wrong: { language: "sql", code: `CREATE TABLE invoices (id int, total double precision);` },
      right: { language: "sql", code: `CREATE TABLE invoices (id int, total numeric(12,2) NOT NULL);` },
    },
    {
      title: "Using timestamp (without time zone) for events",
      explanation: "A plain timestamp has no zone, so the same value means different instants to servers and users in different zones, and DST transitions create ambiguous values. Use timestamptz for anything that happened at a point in time.",
      wrong: { language: "sql", code: `created_at timestamp DEFAULT now()` },
      right: { language: "sql", code: `created_at timestamptz NOT NULL DEFAULT now()` },
    },
    {
      title: "Using integer (or serial) for the primary key of a fast-growing table",
      explanation: "integer tops out at 2,147,483,647. High-volume tables (events, logs, messages) can reach that, and switching to bigint later rewrites the table and every referencing column. Use bigint identity for tables that may grow large.",
      wrong: { language: "sql", code: `id serial PRIMARY KEY` },
      right: { language: "sql", code: `id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY` },
    },
    {
      title: "Storing dates or numbers as text",
      explanation: "Text dates sort incorrectly ('10/2/2024' < '9/1/2024'), accept invalid values and cannot use date arithmetic. Parse at the boundary and store the proper type.",
    },
  ],

  bestPractices: [
    "Use numeric(p, s) for money and other exact decimals; use double precision only for approximate measurements.",
    "Use timestamptz for event times and date for calendar days; keep the server and sessions in UTC and convert for display.",
    "Use text for strings and express real length limits as CHECK constraints.",
    "Use bigint GENERATED ALWAYS AS IDENTITY for surrogate keys of tables that can grow large; prefer identity over serial.",
    "Use enums only for small, stable value sets; use lookup tables or CHECK constraints for lists that change.",
    "Use arrays for small lists read together with the row; normalise into a table when elements need their own constraints or joins.",
  ],

  interview: [
    {
      question: "What is the difference between timestamp and timestamptz?",
      answer: "Both store 8 bytes. timestamptz represents an absolute instant: input is converted to UTC (using the offset in the literal or the session TimeZone) and output is converted to the session TimeZone. timestamp stores a wall-clock value with no zone and never converts it. Use timestamptz for events; the zone itself is not stored, so keep it in a separate column if you need it.",
      level: "intermediate",
    },
    {
      question: "Why should you not store currency in a float column?",
      answer: "Floating-point types use binary fractions, so values such as 0.1 are approximations and repeated arithmetic accumulates rounding errors (0.1 + 0.2 ≠ 0.3). numeric performs exact decimal arithmetic with a declared scale, which is what accounting requires. Alternatively store integer minor units (cents).",
      level: "beginner",
    },
    {
      question: "text or varchar(255)?",
      answer: "In PostgreSQL they have identical storage and performance; varchar(n) only adds a length check. Arbitrary limits like 255 are a habit from other databases. Use text, and add a CHECK constraint when a genuine business limit exists; changing a CHECK is cheaper and clearer than altering a column type.",
      level: "beginner",
    },
    {
      question: "What are the pros and cons of UUID primary keys?",
      answer: "Pros: globally unique, can be generated by clients or multiple services without coordination, do not reveal row counts. Cons: 16 bytes vs 8 for bigint (larger indexes and foreign keys), and random v4 UUIDs insert at random positions in B-tree indexes, causing page splits, poor cache locality and more WAL. Time-ordered UUIDv7 keeps most benefits while inserting near the end of the index.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "identity-tickets",
      title: "A table with an identity key and defaults",
      difficulty: "easy",
      language: "sql",
      prompt: `Create a table \`tickets\` with:
- \`id\` integer, **generated always as identity**, primary key
- \`title\` text, not null
- \`priority\` smallint, not null, default \`3\`

Insert \`'Login fails'\` and \`'Typo on pricing page'\` **without** specifying id or priority, then insert \`'Checkout 500 error'\` with priority \`1\`. Finally return \`id\`, \`title\`, \`priority\` ordered by \`id\`.`,
      requirements: ["Use GENERATED ALWAYS AS IDENTITY", "Use DEFAULT 3 for priority", "Never supply id values", "Final SELECT ordered by id"],
      starter: `CREATE TABLE tickets (
  -- columns here
);
`,
      hints: [
        "`id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY`.",
        "`priority smallint NOT NULL DEFAULT 3`.",
        "For the first insert list only the title column: `INSERT INTO tickets (title) VALUES ('...'), ('...');`",
      ],
      tests: [
        {
          description: "ids are generated and priority defaults to 3",
          expected: [
            { id: 1, title: "Login fails", priority: 3 },
            { id: 2, title: "Typo on pricing page", priority: 3 },
            { id: 3, title: "Checkout 500 error", priority: 1 },
          ],
        },
        {
          description: "ordered by id",
          orderMatters: true,
          expected: [
            { id: 1, title: "Login fails", priority: 3 },
            { id: 2, title: "Typo on pricing page", priority: 3 },
            { id: 3, title: "Checkout 500 error", priority: 1 },
          ],
        },
      ],
      solution: `CREATE TABLE tickets (
  id       integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title    text     NOT NULL,
  priority smallint NOT NULL DEFAULT 3
);

INSERT INTO tickets (title) VALUES ('Login fails'), ('Typo on pricing page');
INSERT INTO tickets (title, priority) VALUES ('Checkout 500 error', 1);

SELECT id, title, priority
FROM tickets
ORDER BY id;`,
      explanation: "Omitted columns take their DEFAULT; for an identity column the default is the next sequence value. The sequence starts at 1 and increments per row, so the three tickets get ids 1, 2 and 3.",
    },
    {
      kind: "code",
      id: "membership-days",
      title: "Date arithmetic",
      difficulty: "medium",
      language: "sql",
      prompt: "For customers who signed up **on or after 2024-01-01**, return `name`, `signup_date` (as text) and `days_member`: the number of days from `signup_date` to `2024-12-31`. Order by `days_member` descending.",
      requirements: ["Subtract two dates to get an integer", "Cast signup_date to text in the output", "Order by days_member descending"],
      starter: `SELECT name, signup_date::text AS signup_date
FROM customers
WHERE signup_date >= '2024-01-01';
`,
      hints: [
        "`date - date` returns an integer number of days.",
        "`('2024-12-31'::date - signup_date) AS days_member`.",
      ],
      tests: [
        {
          description: "six 2024 customers with day counts",
          expected: [
            { name: "Ivan Petrov", signup_date: "2024-01-05", days_member: 361 },
            { name: "Daniel Kim", signup_date: "2024-02-10", days_member: 325 },
            { name: "Farah Khan", signup_date: "2024-05-21", days_member: 224 },
            { name: "Julia Santos", signup_date: "2024-06-14", days_member: 200 },
            { name: "Kofi Mensah", signup_date: "2024-08-03", days_member: 150 },
            { name: "Lena Fischer", signup_date: "2024-09-19", days_member: 103 },
          ],
        },
        {
          description: "longest membership first",
          orderMatters: true,
          hidden: true,
          expected: [
            { name: "Ivan Petrov", signup_date: "2024-01-05", days_member: 361 },
            { name: "Daniel Kim", signup_date: "2024-02-10", days_member: 325 },
            { name: "Farah Khan", signup_date: "2024-05-21", days_member: 224 },
            { name: "Julia Santos", signup_date: "2024-06-14", days_member: 200 },
            { name: "Kofi Mensah", signup_date: "2024-08-03", days_member: 150 },
            { name: "Lena Fischer", signup_date: "2024-09-19", days_member: 103 },
          ],
        },
      ],
      solution: `SELECT name,
       signup_date::text                  AS signup_date,
       ('2024-12-31'::date - signup_date) AS days_member
FROM customers
WHERE signup_date >= '2024-01-01'
ORDER BY days_member DESC;`,
      explanation: "Subtracting dates yields an integer day count (2024 is a leap year, so Jan 5 → Dec 31 is 361 days). Casting the literal to date makes the intent explicit; comparing `signup_date >= '2024-01-01'` works because the untyped literal is coerced to the column's type.",
    },
    {
      kind: "code",
      id: "array-posts",
      title: "Query an array column",
      difficulty: "medium",
      language: "sql",
      prompt: `Create a table \`posts\` (\`id\` integer primary key, \`title\` text not null, \`tags\` text[] not null default \`'{}'\`) and insert:

| id | title | tags |
|---|---|---|
| 1 | Indexing 101 | sql, performance |
| 2 | Intro to JSONB | sql, json |
| 3 | CSS Grid | css |

Return \`title\` and \`tag_count\` (number of tags) for posts whose tags **contain** \`'sql'\`, ordered by \`title\`.`,
      requirements: ["Use a text[] column", "Use the @> containment operator (or = ANY)", "Use array_length(tags, 1) for tag_count"],
      starter: `CREATE TABLE posts (
  id    integer PRIMARY KEY,
  title text NOT NULL,
  tags  text[] NOT NULL DEFAULT '{}'
);
-- insert the three posts, then query
`,
      hints: [
        "Array literals: `ARRAY['sql', 'performance']` or `'{sql,performance}'`.",
        "`WHERE tags @> ARRAY['sql']` keeps rows whose array contains 'sql'.",
        "`array_length(tags, 1) AS tag_count` counts elements in dimension 1.",
      ],
      tests: [
        { description: "two posts tagged sql", expected: [{ title: "Indexing 101", tag_count: 2 }, { title: "Intro to JSONB", tag_count: 2 }] },
        { description: "ordered by title", orderMatters: true, expected: [{ title: "Indexing 101", tag_count: 2 }, { title: "Intro to JSONB", tag_count: 2 }] },
      ],
      solution: `CREATE TABLE posts (
  id    integer PRIMARY KEY,
  title text NOT NULL,
  tags  text[] NOT NULL DEFAULT '{}'
);

INSERT INTO posts (id, title, tags) VALUES
  (1, 'Indexing 101',   ARRAY['sql', 'performance']),
  (2, 'Intro to JSONB', ARRAY['sql', 'json']),
  (3, 'CSS Grid',       ARRAY['css']);

SELECT title, array_length(tags, 1) AS tag_count
FROM posts
WHERE tags @> ARRAY['sql']
ORDER BY title;`,
      explanation: "`@>` is true when the left array contains every element of the right array. `array_length(arr, 1)` returns the length of the first dimension (NULL for an empty array, so use `cardinality(tags)` if you need 0). A GIN index on `tags` would let `@>` avoid scanning every row.",
    },
  ],

  quiz: [
    {
      id: "q-money-type",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Which type should store an invoice total in euros?",
      options: ["double precision", "real", "numeric(12,2)", "text"],
      answer: 2,
      optionNotes: ["Approximate binary floating point accumulates rounding errors.", "Even less precise than double precision.", null, "Prevents arithmetic and validation."],
      explanation: "numeric gives exact decimal arithmetic with a fixed scale of 2 decimal places.",
    },
    {
      id: "q-float-equal",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `SELECT 0.1::float8 + 0.2::float8 = 0.3;` return?",
      options: ["true", "false", "NULL", "An error"],
      answer: 1,
      explanation: "The float sum is 0.30000000000000004, which is not equal to 0.3. With numeric the comparison is true.",
    },
    {
      id: "q-varchar",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In PostgreSQL, `varchar(255)` is faster than `text` because its length is bounded.",
      answer: false,
      explanation: "They are stored the same way and perform identically; varchar(n) only adds a length check on input.",
    },
    {
      id: "q-tz",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does a timestamptz column store?",
      options: [
        "The local time and the name of the time zone",
        "An absolute instant (internally UTC); it is displayed in the session's time zone",
        "Text in ISO 8601 format",
        "The server's local time",
      ],
      answer: 1,
      explanation: "timestamptz normalises input to UTC and converts to the session TimeZone on output. The original zone name is not kept.",
    },
    {
      id: "q-identity",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the column definition: `id bigint GENERATED ALWAYS AS ________ PRIMARY KEY` (one word).",
      accepted: ["IDENTITY"],
      explanation: "Identity columns are the SQL-standard replacement for serial, backed by an owned sequence.",
    },
    {
      id: "q-date-minus",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is the type of `'2024-03-15'::date - '2024-01-01'::date`?",
      options: ["interval", "integer (days)", "date", "numeric"],
      answer: 1,
      explanation: "Subtracting two dates returns the number of days as an integer (74 here). Subtracting timestamps returns an interval.",
    },
  ],

  recap: [
    "Pick types that make invalid data impossible: dates as date, instants as timestamptz, money as numeric.",
    "numeric is exact; real/double precision are approximate IEEE 754 floats.",
    "text and varchar(n) perform the same; add CHECK constraints for real length limits.",
    "timestamptz stores an instant in UTC and displays it in the session zone; timestamp never converts.",
    "UUIDs, arrays and enums are powerful but have trade-offs (index locality, normalisation, inflexibility).",
    "Prefer GENERATED AS IDENTITY over serial; bigint for tables that may grow large; sequences have gaps.",
  ],

  flashcards: [
    { id: "fc-numeric", kind: "definition", front: "numeric(10,2)", back: "Exact decimal with up to 10 digits total, 2 after the point. Values are rounded to the scale; too many integer digits overflow." },
    { id: "fc-tstz", kind: "concept", front: "timestamptz vs timestamp", back: "timestamptz = absolute instant (stored UTC, shown in session zone). timestamp = zone-less wall-clock reading." },
    { id: "fc-identity", kind: "syntax", front: "Modern auto-increment primary key", back: "`id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY`" },
    { id: "fc-float-money", kind: "mistake", front: "Why not double precision for prices?", back: "Binary floating point cannot represent most decimals exactly; sums drift (0.1 + 0.2 ≠ 0.3)." },
    { id: "fc-uuid", kind: "interview", front: "Downside of random UUIDv4 primary keys?", back: "16-byte keys and random insert positions in the B-tree: more page splits, worse cache locality, more WAL. UUIDv7 is time-ordered." },
  ],

  references: [
    { label: "PostgreSQL docs: Data Types", url: "https://www.postgresql.org/docs/current/datatype.html" },
    { label: "PostgreSQL docs: Numeric Types", url: "https://www.postgresql.org/docs/current/datatype-numeric.html" },
    { label: "PostgreSQL docs: Date/Time Types", url: "https://www.postgresql.org/docs/current/datatype-datetime.html" },
    { label: "PostgreSQL docs: Arrays", url: "https://www.postgresql.org/docs/current/arrays.html" },
    { label: "PostgreSQL docs: CREATE TABLE (identity columns)", url: "https://www.postgresql.org/docs/current/sql-createtable.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Constraints and keys                                              */
/* -------------------------------------------------------------------------- */

const constraintsAndKeys: Lesson = {
  slug: "constraints-and-keys",
  title: "Constraints: Primary Keys, Foreign Keys, UNIQUE, CHECK and NOT NULL",
  level: "intermediate",
  minutes: 45,
  summary: "Make the database guarantee data integrity with NOT NULL, DEFAULT, PRIMARY KEY, FOREIGN KEY (with ON DELETE/ON UPDATE actions), UNIQUE and CHECK constraints, and add constraints safely to existing tables.",
  objectives: [
    "Declare column and table constraints and name them",
    "Choose primary keys (surrogate vs natural, composite) and explain the index they create",
    "Define foreign keys and pick the right ON DELETE action",
    "Use UNIQUE (including NULLS NOT DISTINCT) and CHECK constraints for business rules",
    "Add constraints to large existing tables safely with NOT VALID and VALIDATE",
  ],
  keyConcepts: ["Integrity constraint", "NOT NULL", "DEFAULT", "PRIMARY KEY", "Composite key", "FOREIGN KEY / REFERENCES", "ON DELETE CASCADE / RESTRICT / SET NULL", "UNIQUE", "NULLS NOT DISTINCT", "CHECK", "NOT VALID / VALIDATE CONSTRAINT"],

  what: `A **constraint** is a rule attached to a table that every row must satisfy. PostgreSQL checks constraints on every \`INSERT\` and \`UPDATE\` (and, for foreign keys, on \`DELETE\` of referenced rows) and rejects any statement that would break them.

| Constraint | Guarantees |
|---|---|
| \`NOT NULL\` | The column always has a value |
| \`DEFAULT\` (not strictly a constraint) | A value is supplied when the insert omits the column |
| \`PRIMARY KEY\` | Unique + not null: identifies each row |
| \`FOREIGN KEY\` | Values exist in the referenced table |
| \`UNIQUE\` | No two rows share the value(s) |
| \`CHECK\` | A boolean condition holds for every row |
| \`EXCLUDE\` | No two rows "conflict" under given operators (e.g. overlapping bookings) |`,

  why: `Application code is not a reliable place to enforce integrity on its own:

- **Race conditions.** Two requests check "is this email taken?" at the same moment, both see "no", and both insert. Only a UNIQUE constraint (backed by an index) prevents the duplicate.
- **Multiple writers.** Background jobs, admin scripts, other services and manual fixes all bypass a single app's validation.
- **Bugs.** A missing validation in one code path silently writes negative stock or orphaned order items, and the bad data is discovered months later.

Constraints make invalid states **unrepresentable**. They also document the data model and give the query planner facts it can use (for example, removing an unnecessary join to a table referenced by a unique key).`,

  how: `- **NOT NULL** and **CHECK** are evaluated against the new row on each insert or update; they cannot look at other rows.
- **PRIMARY KEY** and **UNIQUE** create a unique **B-tree index**. Inserting a row probes the index; a duplicate key raises error \`23505 unique_violation\`.
- **FOREIGN KEY** is implemented with internal **triggers**. Inserting or updating the referencing row looks up the referenced key (taking a \`FOR KEY SHARE\` lock on it). Deleting or updating a referenced row looks for referencing rows and applies the declared action (\`NO ACTION\`, \`RESTRICT\`, \`CASCADE\`, \`SET NULL\`, \`SET DEFAULT\`).
- Constraints are checked **immediately** at the end of each statement by default. Foreign keys and unique constraints can be declared \`DEFERRABLE\`, so the check runs at \`COMMIT\` instead.

Constraints are stored in the catalog table \`pg_constraint\` with a type code: \`p\` primary key, \`f\` foreign key, \`u\` unique, \`c\` check, \`x\` exclusion (and, from PostgreSQL 18, \`n\` for NOT NULL).`,

  subtopics: [
    {
      title: "NOT NULL and DEFAULT",
      body: `Make columns \`NOT NULL\` unless a missing value is genuinely meaningful. Every nullable column forces every query to think about three-valued logic.

\`DEFAULT\` supplies a value when an INSERT omits the column (or writes \`DEFAULT\`): \`created_at timestamptz NOT NULL DEFAULT now()\`, \`active boolean NOT NULL DEFAULT true\`. A default does **not** prevent an explicit NULL; combine it with NOT NULL. Since PostgreSQL 11, \`ALTER TABLE ... ADD COLUMN ... DEFAULT <constant>\` is instant: the default is stored in the catalog instead of rewriting every row.`,
    },
    {
      title: "Primary keys: surrogate, natural and composite",
      body: `A primary key is \`UNIQUE\` + \`NOT NULL\`, and a table can have only one. It creates a unique index named \`<table>_pkey\`.

- **Surrogate keys** (\`id bigint GENERATED ALWAYS AS IDENTITY\`) are meaningless, stable and compact. Most tables use them.
- **Natural keys** (ISBN, country code) carry meaning, but real-world identifiers change more often than expected (emails, even "permanent" codes). If you use a surrogate key, still declare the natural key UNIQUE.
- **Composite keys** (\`PRIMARY KEY (order_id, product_id)\` in \`order_items\`) fit pure relationship tables and also prevent the same product appearing twice in one order. Column order matters for the index: it serves lookups by \`order_id\` alone but not by \`product_id\` alone.`,
    },
    {
      title: "Foreign keys and referential actions",
      body: `\`customer_id integer NOT NULL REFERENCES customers(id)\` requires each value to exist in \`customers.id\` (which must have a PRIMARY KEY or UNIQUE constraint). What happens when the referenced row is deleted or its key updated is controlled by the **referential action**:

| Action | Effect on referencing rows |
|---|---|
| \`NO ACTION\` (default) | Error if referencing rows exist (checked at end of statement, deferrable) |
| \`RESTRICT\` | Error immediately, cannot be deferred |
| \`CASCADE\` | Delete (or update) the referencing rows too |
| \`SET NULL\` | Set the referencing column(s) to NULL |
| \`SET DEFAULT\` | Set them to their default value |

Use \`CASCADE\` for rows that cannot exist without their parent (order items of an order: the seed uses it). Use the default/RESTRICT for independent entities (you should not delete a customer who has orders). \`ON UPDATE\` actions matter only if keys change, which surrogate keys never do.

> [!WARNING]
> PostgreSQL does **not** automatically index the referencing column. Without an index on \`orders.customer_id\`, deleting a customer scans the whole \`orders\` table, and joins by customer are slower. Index foreign key columns.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- order_items references orders ON DELETE CASCADE in the seed
SELECT count(*) AS items_before FROM order_items WHERE order_id = 5;
DELETE FROM orders WHERE id = 5;
SELECT count(*) AS items_after FROM order_items WHERE order_id = 5;  -- 0: cascaded`,
      },
    },
    {
      title: "UNIQUE constraints and NULLs",
      body: `\`UNIQUE (email)\` or \`UNIQUE (customer_id, product_id)\` forbids duplicate values or combinations. By default **NULLs are distinct** from each other, so a UNIQUE column can hold many NULLs; a composite unique key with one NULL component never conflicts.

PostgreSQL 15 added \`UNIQUE NULLS NOT DISTINCT\`, which treats NULLs as equal so only one NULL (or one \`(x, NULL)\` combination) is allowed.

Two related tools:
- A **partial unique index** enforces uniqueness on a subset: \`CREATE UNIQUE INDEX ON users (email) WHERE deleted_at IS NULL\` allows re-registering a deleted account's email.
- An **expression unique index** enforces case-insensitive uniqueness: \`CREATE UNIQUE INDEX ON users (lower(email))\`.`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE TABLE seats (event_id int, seat text, UNIQUE (event_id, seat));
INSERT INTO seats VALUES (1, NULL), (1, NULL);   -- allowed: NULLs are distinct

CREATE TABLE seats_strict (event_id int, seat text, UNIQUE NULLS NOT DISTINCT (event_id, seat));
INSERT INTO seats_strict VALUES (1, NULL);
-- INSERT INTO seats_strict VALUES (1, NULL);   -- error: duplicate key

SELECT (SELECT count(*) FROM seats) AS seats_rows, (SELECT count(*) FROM seats_strict) AS strict_rows;`,
      },
    },
    {
      title: "CHECK constraints",
      body: `A CHECK constraint is a boolean expression over the row's own columns: \`CHECK (price >= 0)\`, \`CHECK (valid_until > valid_from)\`, \`CHECK (tier IN ('standard', 'gold', 'platinum'))\`. Column-level checks reference one column; table-level checks can reference several.

A CHECK **passes when the expression is true or NULL**. \`CHECK (discount < 50)\` accepts a NULL discount; add NOT NULL if that is not intended. CHECK expressions must be immutable and cannot query other tables (use a foreign key or a trigger for cross-table rules).

Name your constraints (\`CONSTRAINT coupons_valid_range CHECK (...)\`) so error messages and migrations are readable.`,
    },
    {
      title: "Adding constraints to existing tables safely",
      body: `\`ALTER TABLE ... ADD CONSTRAINT\` normally scans the whole table to validate existing rows while holding a lock that blocks writes. On a large, busy table that can mean minutes of blocked traffic. The safe two-step pattern:

\`\`\`sql
-- 1. Enforce for new rows only (fast, short lock)
ALTER TABLE orders ADD CONSTRAINT orders_customer_fk
  FOREIGN KEY (customer_id) REFERENCES customers(id) NOT VALID;

-- 2. Validate existing rows later (only a SHARE UPDATE EXCLUSIVE lock: reads and writes continue)
ALTER TABLE orders VALIDATE CONSTRAINT orders_customer_fk;
\`\`\`

\`NOT VALID\` works for CHECK and FOREIGN KEY constraints. For UNIQUE, build the index first with \`CREATE UNIQUE INDEX CONCURRENTLY\` and then \`ADD CONSTRAINT ... UNIQUE USING INDEX\`. A \`NOT NULL\` column can be added cheaply by first adding a \`CHECK (col IS NOT NULL) NOT VALID\`, validating it, then setting NOT NULL (PostgreSQL uses the validated check to skip the scan).`,
    },
  ],

  syntax: {
    body: "Column constraints, table constraints and ALTER TABLE forms:",
    code: {
      language: "sql",
      code: `CREATE TABLE coupons (
  code        text PRIMARY KEY,                                   -- column constraint
  percent_off integer NOT NULL CHECK (percent_off BETWEEN 1 AND 90),
  customer_id integer REFERENCES customers(id) ON DELETE SET NULL,
  valid_from  date NOT NULL DEFAULT current_date,
  valid_until date NOT NULL,
  CONSTRAINT coupons_valid_range CHECK (valid_until > valid_from), -- table constraint
  CONSTRAINT coupons_one_per_customer UNIQUE (customer_id, valid_from)
);

ALTER TABLE t ADD CONSTRAINT name CHECK (expr) [NOT VALID];
ALTER TABLE t VALIDATE CONSTRAINT name;
ALTER TABLE t DROP CONSTRAINT name;
ALTER TABLE t ALTER COLUMN c SET NOT NULL;
ALTER TABLE t ALTER COLUMN c SET DEFAULT value;`,
    },
  },

  examples: [
    {
      id: "list-constraints",
      title: "List the constraints of a table",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `SELECT conname                      AS constraint_name,
       contype                      AS kind,      -- p, f, u, c (n = NOT NULL, PostgreSQL 18+)
       pg_get_constraintdef(oid)    AS definition
FROM pg_constraint
WHERE conrelid = 'products'::regclass
ORDER BY contype, conname;`,
      explanation: "The catalog shows the primary key, the foreign key to categories and the two CHECK constraints (price ≥ 0, stock ≥ 0) of the `products` table. On engines from PostgreSQL 18, NOT NULL constraints are listed too, with kind `n`. In psql, `\\d products` shows the same information.",
    },
    {
      id: "check-violation",
      title: "A CHECK constraint rejects a bad update",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `-- Selling 20 Studio Monitors when stock is 0 would make stock negative.
UPDATE products SET stock = stock - 20 WHERE id = 7;`,
      explanation: "The update fails with `new row for relation \"products\" violates check constraint \"products_stock_check\"`. The whole statement is rolled back, so no row changes. Without the constraint, an overselling bug would silently produce negative stock.",
    },
    {
      id: "fk-actions",
      title: "CASCADE vs RESTRICT in one schema",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE wishlist_items (
  customer_id integer NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  product_id  integer NOT NULL REFERENCES products(id)  ON DELETE RESTRICT,
  added_on    date    NOT NULL DEFAULT current_date,
  PRIMARY KEY (customer_id, product_id)
);
INSERT INTO wishlist_items (customer_id, product_id) VALUES (11, 5), (11, 8), (12, 1);

DELETE FROM customers WHERE id = 11;            -- Kofi has no orders: his wishlist cascades away
-- DELETE FROM products WHERE id = 1;           -- error: still referenced by a wishlist (and by orders)

SELECT customer_id, product_id FROM wishlist_items ORDER BY customer_id, product_id;`,
      explanation: "Deleting customer 11 removes his two wishlist rows automatically because a wishlist entry is meaningless without its customer. Products use RESTRICT: you must not silently lose data by deleting a product people reference. Only Lena's entry (12, 1) remains.",
    },
    {
      id: "not-valid",
      title: "NOT VALID: enforce for new rows first",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `-- Existing data violates the new rule (some products cost less than 40) ...
ALTER TABLE products ADD CONSTRAINT products_min_price CHECK (price >= 40) NOT VALID;

SELECT conname, convalidated FROM pg_constraint WHERE conname = 'products_min_price';

-- ... but new rows must comply:
-- INSERT INTO products (id, name, category_id, price) VALUES (99, 'Sticker', 6, 2);  -- error

-- VALIDATE would fail until old rows are fixed:
-- ALTER TABLE products VALIDATE CONSTRAINT products_min_price;`,
      explanation: "`NOT VALID` skips checking existing rows, so the constraint is added instantly even though cheap products exist, and `convalidated` is false. New inserts and updates are checked. After cleaning up old data, `VALIDATE CONSTRAINT` scans the table without blocking writes and flips `convalidated` to true.",
    },
    {
      id: "booking-exclusion",
      title: "Real-world: prevent double bookings with EXCLUDE",
      level: "real-world",
      language: "sql",
      runnable: false,
      code: `CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE room_bookings (
  id      integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id integer   NOT NULL,
  during  daterange NOT NULL,
  CHECK (NOT isempty(during)),
  EXCLUDE USING gist (room_id WITH =, during WITH &&)   -- same room AND overlapping dates
);

INSERT INTO room_bookings (room_id, during) VALUES
  (1, '[2024-07-01,2024-07-05)'),
  (1, '[2024-07-05,2024-07-08)'),   -- touches but does not overlap: OK
  (2, '[2024-07-01,2024-07-05)');   -- different room: OK
-- INSERT INTO room_bookings (room_id, during) VALUES (1, '[2024-07-03,2024-07-06)');  -- conflict!

SELECT id, room_id, during::text AS during FROM room_bookings ORDER BY id;`,
      explanation: "A UNIQUE constraint cannot express \"no overlapping ranges\". An exclusion constraint generalises it: no two rows may have equal `room_id` **and** overlapping (`&&`) date ranges. It is enforced by a GiST index, so it is race-free under concurrency, which an application-level \"check then insert\" is not. Inserting the commented booking would fail with `conflicting key value violates exclusion constraint`. The `btree_gist` extension (shipped with PostgreSQL's contrib modules) is needed so the plain equality on `room_id` can live in a GiST index; it is not available in this browser playground, so this example is shown read-only.",
    },
  ],

  internals: `### Unique enforcement

A unique or primary key constraint is backed by a unique B-tree index. On insert, PostgreSQL descends the index to the leaf where the key would go and checks for an existing **live** entry. If a concurrent, uncommitted transaction has inserted the same key, the inserter **waits** for that transaction to commit or abort before deciding: that waiting is what makes UNIQUE race-free.

### Foreign keys are triggers

Each foreign key creates system triggers (\`RI_ConstraintTrigger\`). On the referencing side, inserts and updates run a query like \`SELECT 1 FROM customers WHERE id = $1 FOR KEY SHARE\`, locking the parent row against deletion until the transaction ends. On the referenced side, deletes run \`SELECT 1 FROM orders WHERE customer_id = $1\`: without an index on \`orders.customer_id\` this is a sequential scan per deleted row.

### Deferrable constraints

\`DEFERRABLE INITIALLY DEFERRED\` postpones the check to COMMIT. This lets you insert rows in any order inside a transaction (useful for circular references) or swap unique values between two rows. NOT NULL and CHECK constraints are never deferrable.

### Validation and locks

\`ADD CONSTRAINT\` takes an \`ACCESS EXCLUSIVE\` (CHECK) or \`SHARE ROW EXCLUSIVE\` (FOREIGN KEY) lock and, unless \`NOT VALID\`, scans the table while holding it. \`VALIDATE CONSTRAINT\` takes only \`SHARE UPDATE EXCLUSIVE\`, which allows concurrent reads and writes. The \`convalidated\` column of \`pg_constraint\` records the state. Lock modes are covered in the *Transactions and Concurrency* module.`,

  mistakes: [
    {
      title: "Relying on 'check then insert' instead of UNIQUE",
      explanation: "Two concurrent requests can both see that an email is free and both insert. Only a unique index serialises them. Catch the unique-violation error (SQLSTATE 23505) and turn it into a friendly message.",
      wrong: { language: "javascript", code: "const taken = await db.query(\"SELECT 1 FROM users WHERE email = $1\", [email]);\nif (taken.rowCount === 0) {\n  await db.query(\"INSERT INTO users (email) VALUES ($1)\", [email]); // race!\n}" },
      right: { language: "sql", code: `ALTER TABLE users ADD CONSTRAINT users_email_key UNIQUE (email);\n-- then just INSERT and handle error 23505, or use\n-- INSERT ... ON CONFLICT (email) DO NOTHING` },
    },
    {
      title: "Forgetting that CHECK accepts NULL",
      explanation: "A CHECK passes when its expression is NULL, so a nullable column with `CHECK (rating BETWEEN 1 AND 5)` still accepts NULL ratings.",
      wrong: { language: "sql", code: `rating integer CHECK (rating BETWEEN 1 AND 5)  -- NULL allowed` },
      right: { language: "sql", code: `rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5)` },
    },
    {
      title: "Not indexing foreign key columns",
      explanation: "PostgreSQL indexes the referenced key (it is a primary key) but not the referencing column. Deletes on the parent and joins from parent to children then scan the child table.",
      right: { language: "sql", code: `CREATE INDEX orders_customer_id_idx ON orders (customer_id);` },
    },
    {
      title: "Using ON DELETE CASCADE everywhere",
      explanation: "Cascading from a customer to orders, payments and invoices means one accidental DELETE wipes financial history. Cascade only for dependent rows that have no meaning alone (order items, wishlist entries); restrict or soft-delete the rest.",
    },
  ],

  bestPractices: [
    "Declare NOT NULL on every column unless NULL has a clear meaning.",
    "Give every table a primary key; use surrogate identity keys and declare natural keys UNIQUE as well.",
    "Index every foreign key column that is used for joins or for deletes on the parent.",
    "Choose ON DELETE actions deliberately: CASCADE for owned children, RESTRICT/NO ACTION for independent entities.",
    "Name constraints explicitly so violations and migrations are self-explanatory.",
    "On large tables add CHECK and FOREIGN KEY constraints with NOT VALID, then VALIDATE separately.",
    "Map constraint violations (SQLSTATE 23505, 23503, 23514, 23502) to user-friendly errors in the application.",
  ],

  interview: [
    {
      question: "What is the difference between a primary key and a unique constraint?",
      answer: "Both create a unique B-tree index. A primary key also implies NOT NULL on all its columns, and a table can have only one; it is the default target of foreign keys and is used by logical replication to identify rows. A table can have many UNIQUE constraints, and their columns may be NULL (multiple NULLs allowed unless NULLS NOT DISTINCT).",
      level: "beginner",
    },
    {
      question: "Explain the ON DELETE options for a foreign key.",
      answer: "NO ACTION (default) raises an error if referencing rows exist, checked at the end of the statement (deferrable). RESTRICT raises immediately and cannot be deferred. CASCADE deletes the referencing rows. SET NULL / SET DEFAULT update the referencing column. Use CASCADE for children owned by the parent, and restrict for independent entities to avoid accidental mass deletion.",
      level: "intermediate",
    },
    {
      question: "Why is a UNIQUE constraint better than checking for duplicates in application code?",
      answer: "Application checks suffer from a time-of-check/time-of-use race: concurrent transactions both pass the check and both insert. A unique index is checked atomically during insertion; a concurrent inserter of the same key waits for the first transaction and then fails. It also protects against every other writer (scripts, other services).",
      level: "intermediate",
    },
    {
      question: "How would you add a foreign key to a 500-million-row table in production?",
      answer: "Ensure the referencing column is indexed (CREATE INDEX CONCURRENTLY). Add the constraint with NOT VALID, which only takes a brief lock and enforces it for new rows. Fix any orphaned rows, then run ALTER TABLE ... VALIDATE CONSTRAINT, which scans the table while allowing concurrent reads and writes. Set a lock_timeout so the ALTER does not queue behind long transactions and block traffic.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "coupons-table",
      title: "Design a table with CHECK constraints",
      difficulty: "easy",
      language: "sql",
      prompt: `Create a table \`coupons\` with:
- \`code\` text primary key
- \`percent_off\` integer, not null, must be **between 1 and 90**
- \`valid_from\` and \`valid_until\`, both date, not null
- a table constraint named \`coupons_valid_range\` requiring \`valid_until > valid_from\`

Then list the table's primary key and check constraints with:

\`\`\`sql
SELECT conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'coupons'::regclass AND contype IN ('p', 'c')
ORDER BY conname;
\`\`\``,
      requirements: ["Column CHECK on percent_off (let PostgreSQL name it)", "Named table constraint coupons_valid_range", "Finish with the catalog query"],
      starter: `CREATE TABLE coupons (
  code        text PRIMARY KEY,
  percent_off integer NOT NULL,
  valid_from  date NOT NULL,
  valid_until date NOT NULL
);

SELECT conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'coupons'::regclass AND contype IN ('p', 'c')
ORDER BY conname;
`,
      hints: [
        "A column check goes after the column type: `percent_off integer NOT NULL CHECK (percent_off BETWEEN 1 AND 90)`.",
        "A named table constraint goes after the last column: `CONSTRAINT coupons_valid_range CHECK (valid_until > valid_from)`.",
        "PostgreSQL rewrites BETWEEN as `>= AND <=` in the stored definition.",
      ],
      tests: [
        {
          description: "primary key and both checks exist",
          expected: [
            { conname: "coupons_percent_off_check", definition: "CHECK (((percent_off >= 1) AND (percent_off <= 90)))" },
            { conname: "coupons_pkey", definition: "PRIMARY KEY (code)" },
            { conname: "coupons_valid_range", definition: "CHECK ((valid_until > valid_from))" },
          ],
        },
        {
          description: "ordered by constraint name",
          orderMatters: true,
          hidden: true,
          expected: [
            { conname: "coupons_percent_off_check", definition: "CHECK (((percent_off >= 1) AND (percent_off <= 90)))" },
            { conname: "coupons_pkey", definition: "PRIMARY KEY (code)" },
            { conname: "coupons_valid_range", definition: "CHECK ((valid_until > valid_from))" },
          ],
        },
      ],
      solution: `CREATE TABLE coupons (
  code        text PRIMARY KEY,
  percent_off integer NOT NULL CHECK (percent_off BETWEEN 1 AND 90),
  valid_from  date NOT NULL,
  valid_until date NOT NULL,
  CONSTRAINT coupons_valid_range CHECK (valid_until > valid_from)
);

SELECT conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'coupons'::regclass AND contype IN ('p', 'c')
ORDER BY conname;`,
      explanation: "Unnamed constraints get generated names (`<table>_<column>_check`, `<table>_pkey`). The multi-column rule must be a table constraint because it references two columns. The catalog stores the normalised expression, which is why BETWEEN appears as two comparisons.",
    },
    {
      kind: "code",
      id: "cascade-wishlist",
      title: "Foreign keys with ON DELETE CASCADE",
      difficulty: "medium",
      language: "sql",
      prompt: `Create \`wishlist_items\` with \`customer_id\` (integer, not null, references \`customers\`, **deleting a customer deletes their wishlist rows**), \`product_id\` (integer, not null, references \`products\`) and a composite primary key \`(customer_id, product_id)\`.

Insert the rows (11, 5), (11, 8), (12, 1), (12, 13). Then delete customer **11** and return the remaining \`customer_id\`, \`product_id\` ordered by both columns.`,
      requirements: ["ON DELETE CASCADE on customer_id", "Composite primary key", "DELETE FROM customers WHERE id = 11", "Final SELECT ordered by customer_id, product_id"],
      starter: `CREATE TABLE wishlist_items (
  customer_id integer NOT NULL REFERENCES customers(id),
  product_id  integer NOT NULL REFERENCES products(id),
  PRIMARY KEY (customer_id, product_id)
);
INSERT INTO wishlist_items VALUES (11, 5), (11, 8), (12, 1), (12, 13);
DELETE FROM customers WHERE id = 11;
SELECT customer_id, product_id FROM wishlist_items ORDER BY customer_id, product_id;
`,
      hints: [
        "Run the starter: the DELETE fails because wishlist rows still reference customer 11.",
        "Add `ON DELETE CASCADE` after `REFERENCES customers(id)`.",
      ],
      tests: [
        { description: "customer 11's wishlist rows are gone", expected: [{ customer_id: 12, product_id: 1 }, { customer_id: 12, product_id: 13 }] },
        { description: "ordered by customer_id, product_id", orderMatters: true, expected: [{ customer_id: 12, product_id: 1 }, { customer_id: 12, product_id: 13 }] },
      ],
      solution: `CREATE TABLE wishlist_items (
  customer_id integer NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  product_id  integer NOT NULL REFERENCES products(id),
  PRIMARY KEY (customer_id, product_id)
);

INSERT INTO wishlist_items (customer_id, product_id) VALUES
  (11, 5), (11, 8), (12, 1), (12, 13);

DELETE FROM customers WHERE id = 11;

SELECT customer_id, product_id
FROM wishlist_items
ORDER BY customer_id, product_id;`,
      explanation: "With the default NO ACTION, deleting a referenced customer raises a foreign key violation. CASCADE tells PostgreSQL to delete dependent wishlist rows as part of the same statement. Customer 11 (Kofi) has no orders or reviews, so nothing else blocks the delete.",
    },
    {
      kind: "code",
      id: "add-check-existing",
      title: "Add a constraint to an existing table",
      difficulty: "medium",
      language: "sql",
      prompt: "Business rule: an order line may contain **at most 10 units**. Add a CHECK constraint named `order_items_quantity_max` to the existing `order_items` table enforcing `quantity <= 10`. Then return `conname` and `definition` (via `pg_get_constraintdef(oid)`) for all **check** constraints (`contype = 'c'`) on `order_items`, ordered by `conname`.",
      requirements: ["Use ALTER TABLE ... ADD CONSTRAINT", "Name the constraint order_items_quantity_max", "Query pg_constraint filtered to contype = 'c'"],
      starter: `SELECT conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'order_items'::regclass AND contype = 'c'
ORDER BY conname;
`,
      hints: [
        "`ALTER TABLE order_items ADD CONSTRAINT <name> CHECK (<expr>);` must come before the SELECT.",
        "Existing rows all have quantity ≤ 3, so validation succeeds immediately; NOT VALID is not needed here.",
      ],
      tests: [
        {
          description: "both check constraints are listed",
          expected: [
            { conname: "order_items_quantity_check", definition: "CHECK ((quantity > 0))" },
            { conname: "order_items_quantity_max", definition: "CHECK ((quantity <= 10))" },
          ],
        },
        {
          description: "ordered by name",
          orderMatters: true,
          expected: [
            { conname: "order_items_quantity_check", definition: "CHECK ((quantity > 0))" },
            { conname: "order_items_quantity_max", definition: "CHECK ((quantity <= 10))" },
          ],
        },
      ],
      solution: `ALTER TABLE order_items
  ADD CONSTRAINT order_items_quantity_max CHECK (quantity <= 10);

SELECT conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'order_items'::regclass AND contype = 'c'
ORDER BY conname;`,
      explanation: "ADD CONSTRAINT validates every existing row (all pass) and from then on rejects inserts or updates with more than 10 units. The table already had the unnamed `quantity > 0` check from its CREATE TABLE. On a huge production table you would add it `NOT VALID` and `VALIDATE` it separately to avoid a long blocking scan.",
    },
  ],

  quiz: [
    {
      id: "q-pk-null",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A primary key column can contain one NULL value.",
      answer: false,
      explanation: "PRIMARY KEY implies NOT NULL for every key column.",
    },
    {
      id: "q-unique-nulls",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Table `t (email text UNIQUE)`. How many of these inserts succeed? `INSERT INTO t VALUES (NULL); INSERT INTO t VALUES (NULL); INSERT INTO t VALUES ('a'); INSERT INTO t VALUES ('a');`",
      options: ["1", "2", "3", "4"],
      answer: 2,
      explanation: "By default NULLs are distinct, so both NULL inserts succeed; the second 'a' violates the constraint. Three succeed. `UNIQUE NULLS NOT DISTINCT` would allow only one NULL.",
    },
    {
      id: "q-check-null",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`reviews.rating integer CHECK (rating BETWEEN 1 AND 5)`. A bug inserts reviews without a rating. What happens?",
      options: ["The insert fails with a check violation", "The insert succeeds with rating NULL", "The rating defaults to 1", "PostgreSQL rewrites it to 0"],
      answer: 1,
      explanation: "CHECK passes when the expression is NULL. Add NOT NULL to require a rating.",
    },
    {
      id: "q-fk-action",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which ON DELETE action fits `order_items.order_id → orders.id`?",
      options: ["CASCADE", "SET NULL", "NO ACTION, and delete items manually first", "SET DEFAULT"],
      answer: 0,
      optionNotes: [null, "An order item without an order is meaningless, and order_id is NOT NULL.", "Works, but every caller must remember to delete children first.", "There is no sensible default order."],
      explanation: "Order items are owned by their order and cannot exist without it, so deleting the order should delete its items. The seed schema uses exactly this.",
    },
    {
      id: "q-not-valid",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about `ADD CONSTRAINT ... NOT VALID` are true? (Select all that apply)",
      options: [
        "Existing rows are not checked when the constraint is added",
        "New inserts and updates are checked immediately",
        "It is available for CHECK and FOREIGN KEY constraints",
        "It is available for PRIMARY KEY constraints",
      ],
      answers: [0, 1, 2],
      explanation: "NOT VALID defers validation of existing rows only, for CHECK and FOREIGN KEY constraints. For unique/primary keys, build the index concurrently and attach it with USING INDEX.",
    },
    {
      id: "q-fk-index",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Declaring `orders.customer_id REFERENCES customers(id)` automatically creates an index on `orders.customer_id`.",
      answer: false,
      explanation: "Only the referenced side has an index (customers' primary key). Create the index on the referencing column yourself.",
    },
  ],

  recap: [
    "Constraints make invalid data unrepresentable and are enforced for every writer, race-free.",
    "PRIMARY KEY = UNIQUE + NOT NULL, one per table, backed by a unique B-tree index.",
    "Foreign keys enforce referential integrity; pick NO ACTION/RESTRICT, CASCADE or SET NULL deliberately, and index the referencing column.",
    "UNIQUE allows multiple NULLs unless NULLS NOT DISTINCT (PostgreSQL 15+).",
    "CHECK constraints accept NULL results; combine with NOT NULL when a value is required.",
    "On big tables add CHECK/FK constraints NOT VALID, then VALIDATE without blocking writes.",
  ],

  flashcards: [
    { id: "fc-pk-unique", kind: "concept", front: "PRIMARY KEY vs UNIQUE", back: "PK = UNIQUE + NOT NULL, one per table. UNIQUE allows NULLs (distinct by default) and many per table." },
    { id: "fc-cascade", kind: "definition", front: "ON DELETE CASCADE", back: "Deleting the referenced row also deletes the rows that reference it." },
    { id: "fc-check-null", kind: "mistake", front: "Does `CHECK (x > 0)` reject NULL?", back: "No. CHECK passes when the expression is true or NULL. Add NOT NULL." },
    { id: "fc-not-valid", kind: "syntax", front: "Add a FK to a huge table without a long blocking scan", back: "`ADD CONSTRAINT ... FOREIGN KEY ... NOT VALID;` then `ALTER TABLE ... VALIDATE CONSTRAINT ...;`" },
    { id: "fc-fk-index", kind: "interview", front: "Does PostgreSQL index foreign key columns automatically?", back: "No. Only the referenced key is indexed. Index the referencing column for joins and parent deletes." },
  ],

  references: [
    { label: "PostgreSQL docs: Constraints", url: "https://www.postgresql.org/docs/current/ddl-constraints.html" },
    { label: "PostgreSQL docs: ALTER TABLE", url: "https://www.postgresql.org/docs/current/sql-altertable.html" },
    { label: "PostgreSQL docs: pg_constraint", url: "https://www.postgresql.org/docs/current/catalog-pg-constraint.html" },
    { label: "PostgreSQL docs: Error Codes (SQLSTATE)", url: "https://www.postgresql.org/docs/current/errcodes-appendix.html" },
  ],
};

const typesAndConstraints: Module = {
  slug: "types-and-constraints",
  title: "Data Types and Constraints",
  level: "beginner",
  introduction: `A good schema makes bad data impossible. This module covers how to choose column types (exact vs approximate numbers, text, dates and time zones, UUIDs, arrays, enums, identity keys) and how to declare constraints (NOT NULL, DEFAULT, primary keys, foreign keys with referential actions, UNIQUE and CHECK) so PostgreSQL enforces your business rules for every writer, safely and without race conditions.`,
  objectives: [
    "Choose appropriate PostgreSQL types for money, text, time and identifiers",
    "Generate surrogate keys with identity columns",
    "Declare primary keys, foreign keys, unique and check constraints",
    "Pick foreign key referential actions and index foreign keys",
    "Add constraints to existing production tables safely",
  ],
  lessons: [dataTypes, constraintsAndKeys],
  quiz: [
    {
      id: "m3-types",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A ride-sharing app records when each trip started, for drivers in 40 countries. Which type should `started_at` use?",
      options: ["timestamp", "timestamptz", "date", "text in ISO 8601"],
      answer: 1,
      explanation: "A trip start is an absolute instant; timestamptz stores it unambiguously and renders it in any session's zone.",
    },
    {
      id: "m3-race",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Two signup requests for the same email arrive simultaneously and both succeed, creating duplicate users. What is the robust fix?",
      options: ["Check for the email in a SELECT before inserting", "Add a UNIQUE constraint on email and handle error 23505", "Use a longer HTTP timeout", "Sort users by email"],
      answer: 1,
      explanation: "Only a unique index enforces uniqueness atomically across concurrent transactions.",
    },
    {
      id: "m3-identity",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Identity column values are guaranteed to have no gaps.",
      answer: false,
      explanation: "Sequence values are consumed even when a transaction rolls back, so gaps are normal.",
    },
    {
      id: "m3-constraints",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which constraints are backed by an index? (Select all that apply)",
      options: ["PRIMARY KEY", "UNIQUE", "CHECK", "EXCLUDE"],
      answers: [0, 1, 3],
      explanation: "PRIMARY KEY and UNIQUE use unique B-tree indexes; EXCLUDE uses a GiST (or other) index. CHECK only inspects the row being written.",
    },
    {
      id: "m3-numeric",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is stored when inserting 19.999 into a `numeric(6,2)` column?",
      options: ["19.99", "20.00", "19.999", "An error"],
      answer: 1,
      explanation: "numeric rounds to the declared scale: 19.999 rounds to 20.00 (half away from zero).",
    },
  ],
  assignment: {
    title: "Design a constrained schema for an event-ticketing service",
    brief: "Write the DDL for venues, events, ticket types and purchases so that the database itself rejects invalid data.",
    requirements: [
      "Use identity primary keys, timestamptz for event start/end and numeric for prices",
      "Foreign keys with deliberate ON DELETE actions (and a comment explaining each choice)",
      "CHECK constraints: end after start, non-negative prices, capacity > 0, quantity between 1 and 10",
      "UNIQUE constraints: one venue name per city; a customer may hold at most one purchase per event per ticket type",
      "An index on every foreign key column",
    ],
    acceptanceCriteria: [
      "The script runs top to bottom in the playground without errors",
      "At least five deliberately invalid INSERT statements each fail with the expected constraint name",
      "Every constraint has an explicit, descriptive name",
    ],
    stretchGoals: [
      "Prevent overlapping events in the same venue with an EXCLUDE constraint over a tstzrange",
      "Write a migration that adds a new CHECK constraint using NOT VALID followed by VALIDATE",
    ],
  },
  summary: [
    "Types are the first integrity check: numeric for money, timestamptz for instants, text for strings.",
    "Identity columns are the modern way to generate surrogate keys; bigint for large tables.",
    "Primary, unique and exclusion constraints are index-backed and race-free.",
    "Foreign keys need explicit ON DELETE choices and an index on the referencing column.",
    "CHECK accepts NULL; NOT VALID + VALIDATE adds constraints to big tables without long locks.",
  ],
};

export default typesAndConstraints;
