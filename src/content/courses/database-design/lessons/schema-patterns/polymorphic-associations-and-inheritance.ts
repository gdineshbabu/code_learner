import type { Lesson } from "@/types/content";

const polymorphicAssociationsAndInheritance: Lesson = {
  slug: "polymorphic-associations-and-inheritance",
  title: "Polymorphic Associations and Supertype/Subtype Modelling",
  level: "advanced",
  minutes: 45,
  summary: "Model \"a comment can belong to a post, a photo or an order\" and \"a payment is a card payment or a bank transfer\" without giving up foreign keys: exclusive arcs, shared supertypes, and single-, class- and concrete-table inheritance.",
  objectives: [
    "Explain why the `(target_type, target_id)` polymorphic pattern cannot be enforced by foreign keys",
    "Implement exclusive-arc foreign keys with a `num_nonnulls` CHECK",
    "Implement a shared supertype table that several entities inherit identity from",
    "Choose between single-table, class-table and concrete-table inheritance for subtypes",
    "Know the limitations of PostgreSQL's table INHERITS feature",
  ],
  keyConcepts: ["Polymorphic association", "Exclusive arc", "num_nonnulls", "Supertype/subtype", "Discriminator column", "Single-table inheritance", "Class-table inheritance", "Concrete-table inheritance", "Table INHERITS"],

  what: `Two related modelling problems come up in almost every application:

1. **Polymorphic associations:** one entity relates to *one of several* other entity types. A comment can be attached to a post, a photo *or* an order; an attachment belongs to a ticket *or* a message; a like targets anything "likeable".
2. **Supertype/subtype (generalisation):** several entity types share common attributes and identity but each has its own extra attributes. A *payment* is either a *card payment* (card brand, last 4 digits) or a *bank transfer* (IBAN, reference); a *party* is a *person* or an *organisation*.

ORMs popularised a shortcut for the first problem: two columns \`commentable_type text\` and \`commentable_id bigint\`. It is convenient, but the database cannot enforce it. This lesson covers the shortcut's costs and the relational designs that keep referential integrity: **exclusive arcs**, **shared supertype tables**, and the three classic ways to map subtypes to tables.`,

  why: `Polymorphic data is where integrity quietly erodes:

- With \`(commentable_type, commentable_id)\` there is **no foreign key**. Deleting a photo leaves orphan comments; a typo in the type string (\`'Photo'\` vs \`'photo'\`) creates rows nothing can find; ids pointing at nonexistent rows are accepted.
- Joins become conditional (\`CASE type WHEN ... \`), which planners handle poorly and developers get wrong.
- Subtype data stuffed into one wide table with dozens of nullable columns makes it impossible to say "a card payment must have a card brand" without convoluted CHECKs, and every query must remember which columns apply.

Modelling these cases explicitly keeps the database as the guardian of correctness (Module 2's theme) even when the domain has "one of several kinds" relationships.`,

  how: `There are three integrity-preserving answers to "a comment belongs to one of several parents":

- **Exclusive arc:** one nullable FK column per possible parent (\`post_id\`, \`photo_id\`, \`order_id\`) plus \`CHECK (num_nonnulls(post_id, photo_id, order_id) = 1)\`. Every link is a real FK with \`ON DELETE\` behaviour. Good for a small, stable set of parent types.
- **Shared supertype ("commentable"):** create a table \`commentable(id)\`; each post, photo and order gets a row there and references it with its own primary key (\`post.id REFERENCES commentable(id)\`). Comments reference \`commentable(id)\` with one ordinary FK. Scales to many parent types.
- **Separate join tables per parent:** \`post_comment\`, \`photo_comment\`, …, when comments on different parents behave differently anyway.

For subtypes, the mappings are:

- **Single-table inheritance (STI):** one table, a discriminator column (\`kind\`), nullable subtype columns, CHECKs tying columns to kinds.
- **Class-table inheritance (CTI):** a supertype table with shared columns and one table per subtype whose PK is also an FK to the supertype; a composite FK on \`(id, kind)\` stops a row from being two subtypes.
- **Concrete-table inheritance:** one complete table per subtype, no shared table; shared queries need \`UNION ALL\`.`,

  subtopics: [
    {
      title: "Why (type, id) polymorphism breaks integrity",
      body: `A foreign key references **one** table. \`commentable_id\` holds ids from several tables, so you cannot declare an FK for it. Consequences:

- **Orphans:** deleting a post leaves its comments behind unless every code path remembers to clean up.
- **Dangling ids:** nothing checks that photo 42 exists.
- **Free-text types:** \`commentable_type\` accepts \`'Psot'\`. A CHECK on allowed values helps, but still cannot verify the id.
- **Awkward joins and indexes:** you need \`(commentable_type, commentable_id)\` indexes and conditional joins per type.

It is tolerable for low-value, append-only data where orphans are harmless (an activity feed, analytics events). For anything users see or money depends on, prefer an enforceable design.`,
      code: {
        language: "sql",
        code: `-- The ORM-style pattern: no FK possible
CREATE TABLE comment (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  commentable_type text   NOT NULL,   -- 'Post' | 'Photo' | 'Order'
  commentable_id   bigint NOT NULL,   -- points into one of three tables
  body             text   NOT NULL
);`,
      },
    },
    {
      title: "Exclusive arcs with num_nonnulls",
      body: `Give the child one nullable FK per possible parent and require **exactly one** to be set:

\`CHECK (num_nonnulls(post_id, photo_id, order_id) = 1)\`

\`num_nonnulls\` (PostgreSQL 9.6+) counts non-null arguments. Each column is a real FK with its own \`ON DELETE\` action and index. Adding a parent type later is an \`ALTER TABLE\` adding a column and replacing the CHECK, which is acceptable when the set changes rarely.

Use **partial indexes** (\`... (post_id) WHERE post_id IS NOT NULL\`) so each FK index only contains the relevant rows. Uniqueness rules per parent ("one primary image per product") also become partial unique indexes.`,
    },
    {
      title: "Shared supertype table",
      body: `When many entity types can be commented on, liked or tagged, introduce a **supertype** that owns the shared identity:

\`\`\`sql
CREATE TABLE commentable (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, kind text NOT NULL);
CREATE TABLE post  (id bigint PRIMARY KEY REFERENCES commentable(id), title text NOT NULL);
CREATE TABLE photo (id bigint PRIMARY KEY REFERENCES commentable(id), url text NOT NULL);
CREATE TABLE comment (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                      commentable_id bigint NOT NULL REFERENCES commentable(id) ON DELETE CASCADE,
                      body text NOT NULL);
\`\`\`

Creating a post inserts into \`commentable\` first and reuses the id. Comments have a single, real FK. Deleting from \`commentable\` cascades to the comments (and you can cascade to the post too). The cost is an extra insert per entity and a shared id space.`,
    },
    {
      title: "Single-table, class-table and concrete-table inheritance",
      body: `| | Single table (STI) | Class table (CTI) | Concrete table |
|---|---|---|---|
| Tables | 1 | 1 supertype + 1 per subtype | 1 per subtype |
| Subtype columns | Nullable, guarded by CHECK per kind | NOT NULL in subtype table | NOT NULL |
| "All payments" query | Simple scan | Join or just the supertype | \`UNION ALL\` |
| FK to "any payment" | Yes | Yes (to supertype) | No single target |
| Adding a subtype | Add columns + CHECK | New table | New table |
| Best when | Few subtypes, few extra columns | Many subtype columns, shared FKs | Subtypes rarely queried together |

**STI** is simplest and fastest for small differences, as long as you write CHECKs like \`CHECK (kind <> 'card' OR (card_brand IS NOT NULL AND card_last4 IS NOT NULL))\`.

**CTI** is the most "relational": the subtype table's PK is an FK to the supertype. To stop a payment from being *both* a card and a transfer, put the discriminator in the supertype, add \`UNIQUE (id, kind)\`, and give each subtype a constant \`kind\` column with a composite FK \`(id, kind) REFERENCES payment(id, kind)\`.`,
    },
    {
      title: "PostgreSQL table inheritance (INHERITS) and its caveats",
      body: `PostgreSQL has \`CREATE TABLE card_payment (...) INHERITS (payment)\`: the child gets the parent's columns and \`SELECT * FROM payment\` also returns child rows. It looks like CTI for free, but:

- **Unique constraints, primary keys and foreign keys are not inherited across the hierarchy.** Two children can contain the same \`id\`, and an FK referencing \`payment\` does not see rows stored in children.
- Indexes are per table, and many tools and ORMs do not understand inheritance.

It was historically used for partitioning, which is now done with **declarative partitioning** (\`PARTITION BY\`). For domain modelling, prefer explicit CTI with ordinary FKs.`,
    },
  ],

  syntax: {
    body: "Exclusive arc and class-table inheritance with a discriminator guard:",
    code: {
      language: "sql",
      code: `-- Exclusive arc
CREATE TABLE attachment (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ticket_id  bigint REFERENCES ticket(id)  ON DELETE CASCADE,
  message_id bigint REFERENCES message(id) ON DELETE CASCADE,
  file_url   text NOT NULL,
  CHECK (num_nonnulls(ticket_id, message_id) = 1)
);
CREATE INDEX ON attachment (ticket_id)  WHERE ticket_id  IS NOT NULL;
CREATE INDEX ON attachment (message_id) WHERE message_id IS NOT NULL;

-- Class-table inheritance
CREATE TABLE payment (
  id     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind   text NOT NULL CHECK (kind IN ('card', 'transfer')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  UNIQUE (id, kind)
);
CREATE TABLE card_payment (
  id         bigint PRIMARY KEY,
  kind       text NOT NULL DEFAULT 'card' CHECK (kind = 'card'),
  card_brand text NOT NULL,
  last4      char(4) NOT NULL,
  FOREIGN KEY (id, kind) REFERENCES payment (id, kind) ON DELETE CASCADE
);`,
    },
  },

  examples: [
    {
      id: "polymorphic-orphans",
      title: "The (type, id) pattern accepts garbage",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE notes (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  target_type text    NOT NULL,
  target_id   integer NOT NULL,
  body        text    NOT NULL
);
INSERT INTO notes (target_type, target_id, body) VALUES
  ('product',  1,   'Check stock before Black Friday'),
  ('order',    9,   'Customer asked for gift wrap'),
  ('order',    999, 'Order that does not exist'),     -- dangling id accepted
  ('Prodcut',  2,   'Typo in the type');              -- unknown type accepted

SELECT n.body,
       CASE n.target_type
         WHEN 'product' THEN (SELECT name FROM products WHERE id = n.target_id)
         WHEN 'order'   THEN (SELECT 'order #' || id FROM orders WHERE id = n.target_id)
       END AS target
FROM notes n ORDER BY n.id;`,
      explanation: "All four inserts succeed. The last two notes are attached to nothing, and the only way to discover that is a conditional join per type. No foreign key can be declared because `target_id` points into different tables depending on `target_type`.",
    },
    {
      id: "exclusive-arc",
      title: "Exclusive arc: one real FK per parent type",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE; END $$;

CREATE TABLE notes (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id integer REFERENCES products(id) ON DELETE CASCADE,
  order_id   integer REFERENCES orders(id)   ON DELETE CASCADE,
  body       text NOT NULL,
  CONSTRAINT notes_one_target CHECK (num_nonnulls(product_id, order_id) = 1)
);

SELECT try_sql($q$INSERT INTO notes (product_id, body) VALUES (1, 'ok product note')$q$) AS product_note,
       try_sql($q$INSERT INTO notes (order_id, body)   VALUES (999, 'missing order')$q$) AS dangling_order,
       try_sql($q$INSERT INTO notes (product_id, order_id, body) VALUES (1, 9, 'two targets')$q$) AS two_targets,
       try_sql($q$INSERT INTO notes (body) VALUES ('no target')$q$) AS no_target;`,
      explanation: "The valid note succeeds; a nonexistent order fails the FK (`23503`); two targets or none fail the CHECK (`23514`). Each FK also carries `ON DELETE CASCADE`, so deleting order 9 would delete its notes automatically, which the `(type, id)` design could never do.",
    },
    {
      id: "class-table-inheritance",
      title: "Class-table inheritance with a discriminator guard",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE; END $$;

CREATE TABLE payment (
  id       integer PRIMARY KEY,
  order_id integer NOT NULL REFERENCES orders(id),
  kind     text NOT NULL CHECK (kind IN ('card', 'transfer')),
  amount   numeric(10,2) NOT NULL CHECK (amount > 0),
  UNIQUE (id, kind)
);
CREATE TABLE card_payment (
  id    integer PRIMARY KEY,
  kind  text NOT NULL DEFAULT 'card' CHECK (kind = 'card'),
  brand text NOT NULL,
  last4 char(4) NOT NULL CHECK (last4 ~ '^[0-9]{4}$'),
  FOREIGN KEY (id, kind) REFERENCES payment (id, kind) ON DELETE CASCADE
);
CREATE TABLE transfer_payment (
  id        integer PRIMARY KEY,
  kind      text NOT NULL DEFAULT 'transfer' CHECK (kind = 'transfer'),
  iban      text NOT NULL,
  reference text NOT NULL,
  FOREIGN KEY (id, kind) REFERENCES payment (id, kind) ON DELETE CASCADE
);

INSERT INTO payment VALUES (1, 1, 'card', 1938.50), (2, 2, 'transfer', 117.98);
INSERT INTO card_payment (id, brand, last4) VALUES (1, 'visa', '4242');

SELECT try_sql($q$INSERT INTO transfer_payment (id, iban, reference) VALUES (2, 'GB33BUKB20201555555555', 'INV-2')$q$) AS transfer_details,
       try_sql($q$INSERT INTO transfer_payment (id, iban, reference) VALUES (1, 'GB00X', 'oops')$q$) AS card_as_transfer;`,
      explanation: "Each subtype row shares its parent's id. Because the subtype's FK is on `(id, kind)` and its `kind` is pinned by a CHECK, payment 1 (a card) cannot also get a transfer row: the pair `(1, 'transfer')` does not exist in `payment`, so the insert fails with `23503`. Subtype columns are `NOT NULL` in their own tables, with no per-kind CHECK gymnastics.",
    },
    {
      id: "single-table-inheritance",
      title: "Single-table inheritance with per-kind CHECKs",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE; END $$;

CREATE TABLE payment (
  id        integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind      text NOT NULL CHECK (kind IN ('card', 'transfer')),
  amount    numeric(10,2) NOT NULL,
  brand     text,
  last4     char(4),
  iban      text,
  CONSTRAINT card_fields CHECK (
    kind <> 'card' OR (brand IS NOT NULL AND last4 IS NOT NULL AND iban IS NULL)),
  CONSTRAINT transfer_fields CHECK (
    kind <> 'transfer' OR (iban IS NOT NULL AND brand IS NULL AND last4 IS NULL))
);

SELECT try_sql($q$INSERT INTO payment (kind, amount, brand, last4) VALUES ('card', 10, 'visa', '4242')$q$) AS good_card,
       try_sql($q$INSERT INTO payment (kind, amount, iban) VALUES ('card', 10, 'GB00X')$q$) AS card_with_iban;`,
      explanation: "STI keeps everything in one table, so \"all payments\" is a single scan and any table can FK to `payment(id)`. The price is nullable subtype columns whose rules must be spelled out with `kind <> 'x' OR (...)` implications. With two subtypes and a few columns this is fine; with ten subtypes it becomes unreadable, which is when CTI wins.",
    },
  ],

  internals: `A foreign key is implemented by two system triggers: one on the referencing table that checks the parent row exists (with a \`FOR KEY SHARE\` lock) on insert/update, and one on the referenced table that applies the \`ON DELETE\`/\`ON UPDATE\` action. Each trigger is bound to a *single* referenced table and unique index, which is exactly why a column holding ids from several tables cannot be an FK.

\`num_nonnulls(...)\` is an ordinary variadic function evaluated per row by the CHECK constraint, so exclusive arcs cost nothing beyond the FK checks for the non-null column (FK triggers skip NULL references entirely).

In class-table inheritance, the composite FK \`(id, kind) → payment(id, kind)\` requires a unique index on \`payment(id, kind)\`. It is technically redundant with the primary key, but the FK machinery needs a unique constraint matching the referenced columns exactly.

PostgreSQL's \`INHERITS\` stores each child as a separate heap; a query on the parent becomes an \`Append\` over parent and children. Indexes and unique constraints are per heap, so global uniqueness across the hierarchy is impossible, and FKs check only the named table's own heap.`,

  mistakes: [
    {
      title: "Using (type, id) for data that needs integrity",
      explanation: "Comments, invoices, permissions and anything shown to users deserve real FKs. Use exclusive arcs or a supertype table instead of a polymorphic pair.",
      wrong: { language: "sql", code: `CREATE TABLE permission (
  subject_type text, subject_id bigint,   -- 'user' or 'team'
  resource_id  bigint NOT NULL
);` },
      right: { language: "sql", code: `CREATE TABLE permission (
  user_id     bigint REFERENCES app_user(id) ON DELETE CASCADE,
  team_id     bigint REFERENCES team(id)     ON DELETE CASCADE,
  resource_id bigint NOT NULL REFERENCES resource(id) ON DELETE CASCADE,
  CHECK (num_nonnulls(user_id, team_id) = 1)
);` },
    },
    {
      title: "Exclusive arc without the CHECK",
      explanation: "Several nullable FK columns without `num_nonnulls(...) = 1` allow rows with no parent or with two parents. The CHECK is what makes it an *exclusive* arc.",
    },
    {
      title: "CTI without a discriminator guard",
      explanation: "If subtype tables only use `id REFERENCES payment(id)`, the same payment can have both a card row and a transfer row. Add `kind` to the supertype, `UNIQUE (id, kind)`, and composite FKs from each subtype.",
    },
    {
      title: "Relying on INHERITS for uniqueness or FKs",
      explanation: "A primary key on the parent does not cover rows inserted into children, and FKs to the parent do not see child rows. Use explicit tables with FKs, or declarative partitioning for partitioning use cases.",
    },
  ],

  bestPractices: [
    "Reserve `(type, id)` polymorphism for low-value, append-only data where orphans are harmless, and document the trade-off.",
    "Use exclusive arcs for a small, stable set of parent types; always add `CHECK (num_nonnulls(...) = 1)` and partial indexes per FK.",
    "Use a shared supertype table when many entity types share a capability (comments, tags, likes, attachments).",
    "Choose STI for few subtypes with few extra columns, CTI when subtypes have substantial, required attributes or their own relationships.",
    "Guard CTI with a discriminator and composite FK so an instance belongs to exactly one subtype.",
    "Provide a view per subtype (supertype joined with subtype) so application queries stay simple.",
  ],

  interview: [
    {
      question: "Rails-style polymorphic associations store `commentable_type` and `commentable_id`. What are the trade-offs, and what would you do instead?",
      answer: "Pros: one table, one code path, unlimited parent types without schema changes. Cons: no foreign key, so orphans and dangling ids are possible, type strings can be wrong, deletes do not cascade, and joins are conditional. Alternatives: exclusive arcs (nullable FK per parent + `num_nonnulls(...) = 1`), a shared supertype table that every commentable entity references, or a separate comment/join table per parent type.",
      level: "intermediate",
    },
    {
      question: "How do you ensure a row in a class-table-inheritance design belongs to exactly one subtype?",
      answer: "Put a discriminator `kind` on the supertype with `UNIQUE (id, kind)`. Each subtype table carries a `kind` column fixed by `CHECK (kind = 'card')` (with a default) and a composite `FOREIGN KEY (id, kind) REFERENCES supertype(id, kind)`. A row can then only exist in the subtype matching its supertype kind. Ensuring a supertype row *has* its subtype row requires a deferred constraint trigger or creating both in one function/transaction.",
      level: "advanced",
    },
    {
      question: "Why not use PostgreSQL's INHERITS for subtypes?",
      answer: "Constraints are per physical table: primary keys and unique constraints on the parent do not cover child rows, and foreign keys referencing the parent ignore rows stored in children. Tooling support is weak. It is mostly a legacy partitioning mechanism, superseded by declarative partitioning.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "exclusive-arc-reviews",
      title: "Flags that target a review or a product",
      difficulty: "medium",
      language: "sql",
      prompt: `Moderators can flag either a **product** or a **review**. The starter's \`flags\` table uses the polymorphic \`(target_type, target_id)\` pattern, so the final query shows bad rows being accepted.

Rewrite \`flags\` as an **exclusive arc**: nullable \`product_id\` and \`review_id\` columns referencing \`products\` and \`reviews\`, with a CHECK that exactly one is set. Keep the \`reason\` column and adjust the four test statements to the new columns as shown in the comments. The expected results are: valid product flag \`ok\`, valid review flag \`ok\`, flag on missing review \`23503\`, flag with both targets \`23514\`.`,
      requirements: ["product_id and review_id are FKs", "CHECK uses num_nonnulls(...) = 1", "Keep the try_sql helper and the result column names"],
      starter: `CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE; END $$;

CREATE TABLE flags (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  target_type text NOT NULL,
  target_id   integer NOT NULL,
  reason      text NOT NULL
);

-- New column versions of these statements:
--   INSERT INTO flags (product_id, reason) VALUES (15, 'discontinued')
--   INSERT INTO flags (review_id, reason) VALUES (9, 'abusive')
--   INSERT INTO flags (review_id, reason) VALUES (999, 'missing')
--   INSERT INTO flags (product_id, review_id, reason) VALUES (1, 1, 'both')
SELECT try_sql($q$INSERT INTO flags (target_type, target_id, reason) VALUES ('product', 15, 'discontinued')$q$) AS product_flag,
       try_sql($q$INSERT INTO flags (target_type, target_id, reason) VALUES ('review', 9, 'abusive')$q$) AS review_flag,
       try_sql($q$INSERT INTO flags (target_type, target_id, reason) VALUES ('review', 999, 'missing')$q$) AS missing_review,
       try_sql($q$INSERT INTO flags (target_type, target_id, reason) VALUES ('both', 1, 'both')$q$) AS both_targets;`,
      hints: [
        "Replace the two polymorphic columns with `product_id integer REFERENCES products(id)` and `review_id integer REFERENCES reviews(id)`.",
        "Add `CHECK (num_nonnulls(product_id, review_id) = 1)` and swap in the four statements from the comments.",
      ],
      tests: [
        { description: "valid flags accepted, missing review and double target rejected", expected: [{ product_flag: "ok", review_flag: "ok", missing_review: "23503", both_targets: "23514" }] },
        { description: "FK and CHECK both enforced", hidden: true, expected: [{ product_flag: "ok", review_flag: "ok", missing_review: "23503", both_targets: "23514" }] },
      ],
      solution: `CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE; END $$;

CREATE TABLE flags (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id integer REFERENCES products(id) ON DELETE CASCADE,
  review_id  integer REFERENCES reviews(id)  ON DELETE CASCADE,
  reason     text NOT NULL,
  CHECK (num_nonnulls(product_id, review_id) = 1)
);

SELECT try_sql($q$INSERT INTO flags (product_id, reason) VALUES (15, 'discontinued')$q$) AS product_flag,
       try_sql($q$INSERT INTO flags (review_id, reason) VALUES (9, 'abusive')$q$) AS review_flag,
       try_sql($q$INSERT INTO flags (review_id, reason) VALUES (999, 'missing')$q$) AS missing_review,
       try_sql($q$INSERT INTO flags (product_id, review_id, reason) VALUES (1, 1, 'both')$q$) AS both_targets;`,
      explanation: "Each target is now a real foreign key, so review 999 is rejected with `23503`, and the `num_nonnulls` CHECK rejects a flag with two targets (`23514`). Deleting a review or product would cascade to its flags instead of leaving orphans.",
    },
    {
      kind: "code",
      id: "cti-shipments",
      title: "Class-table inheritance for shipments",
      difficulty: "hard",
      language: "sql",
      prompt: `Orders are shipped either by **courier** (needs a \`tracking_no\`) or as **store pickup** (needs a \`store_code\`). The starter has a supertype \`shipment\` and two subtype tables, but nothing stops shipment 1 (a courier shipment) from also getting a pickup row.

Add the discriminator guard: \`UNIQUE (id, kind)\` on \`shipment\`, a pinned \`kind\` column on each subtype (\`DEFAULT\` + \`CHECK\`), and composite foreign keys \`(id, kind)\`. Expected: courier details \`ok\`, pickup details for shipment 2 \`ok\`, pickup details for courier shipment 1 \`23503\`.`,
      requirements: ["shipment has UNIQUE (id, kind)", "each subtype has kind with DEFAULT and CHECK", "each subtype has FOREIGN KEY (id, kind) REFERENCES shipment (id, kind)"],
      starter: `CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE; END $$;

CREATE TABLE shipment (
  id       integer PRIMARY KEY,
  order_id integer NOT NULL REFERENCES orders(id),
  kind     text NOT NULL CHECK (kind IN ('courier', 'pickup'))
);
CREATE TABLE courier_shipment (
  id          integer PRIMARY KEY REFERENCES shipment(id),
  tracking_no text NOT NULL
);
CREATE TABLE pickup_shipment (
  id         integer PRIMARY KEY REFERENCES shipment(id),
  store_code text NOT NULL
);
INSERT INTO shipment VALUES (1, 5, 'courier'), (2, 11, 'pickup');

SELECT try_sql($q$INSERT INTO courier_shipment (id, tracking_no) VALUES (1, 'DHL123')$q$) AS courier_details,
       try_sql($q$INSERT INTO pickup_shipment (id, store_code) VALUES (2, 'MIL-01')$q$) AS pickup_details,
       try_sql($q$INSERT INTO pickup_shipment (id, store_code) VALUES (1, 'LDN-02')$q$) AS wrong_subtype;`,
      hints: [
        "The FK needs a unique constraint on exactly the referenced columns: add `UNIQUE (id, kind)` to `shipment`.",
        "In `pickup_shipment`: `kind text NOT NULL DEFAULT 'pickup' CHECK (kind = 'pickup')`, and `FOREIGN KEY (id, kind) REFERENCES shipment (id, kind)` instead of the single-column FK.",
      ],
      tests: [
        { description: "matching subtypes accepted, mismatched subtype rejected", expected: [{ courier_details: "ok", pickup_details: "ok", wrong_subtype: "23503" }] },
        { description: "a shipment can only have the subtype its kind says", hidden: true, expected: [{ courier_details: "ok", pickup_details: "ok", wrong_subtype: "23503" }] },
      ],
      solution: `CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE; END $$;

CREATE TABLE shipment (
  id       integer PRIMARY KEY,
  order_id integer NOT NULL REFERENCES orders(id),
  kind     text NOT NULL CHECK (kind IN ('courier', 'pickup')),
  UNIQUE (id, kind)
);
CREATE TABLE courier_shipment (
  id          integer PRIMARY KEY,
  kind        text NOT NULL DEFAULT 'courier' CHECK (kind = 'courier'),
  tracking_no text NOT NULL,
  FOREIGN KEY (id, kind) REFERENCES shipment (id, kind) ON DELETE CASCADE
);
CREATE TABLE pickup_shipment (
  id         integer PRIMARY KEY,
  kind       text NOT NULL DEFAULT 'pickup' CHECK (kind = 'pickup'),
  store_code text NOT NULL,
  FOREIGN KEY (id, kind) REFERENCES shipment (id, kind) ON DELETE CASCADE
);
INSERT INTO shipment VALUES (1, 5, 'courier'), (2, 11, 'pickup');

SELECT try_sql($q$INSERT INTO courier_shipment (id, tracking_no) VALUES (1, 'DHL123')$q$) AS courier_details,
       try_sql($q$INSERT INTO pickup_shipment (id, store_code) VALUES (2, 'MIL-01')$q$) AS pickup_details,
       try_sql($q$INSERT INTO pickup_shipment (id, store_code) VALUES (1, 'LDN-02')$q$) AS wrong_subtype;`,
      explanation: "Every pickup row now references the pair `(id, 'pickup')`. Shipment 1 exists only as `(1, 'courier')`, so the pickup insert fails the FK with `23503`. The default fills `kind` automatically, and the CHECK prevents a subtype row from claiming a different kind.",
    },
    {
      kind: "self-check",
      id: "parties-design",
      title: "Customers that are people or companies",
      difficulty: "hard",
      language: "sql",
      prompt: `A B2B/B2C shop sells to **people** (first name, last name, date of birth) and **organisations** (legal name, VAT number). Both have addresses, orders and support tickets. Design the tables, decide between STI and CTI, and show how \`orders\` references "a customer of either kind".`,
      requirements: ["Choose and justify STI or CTI", "Orders have a single FK to the customer", "Subtype attributes are required for their own subtype", "A customer cannot be both a person and an organisation"],
      hints: [
        "This is the classic *party* pattern: a supertype `party` with subtypes `person` and `organisation`.",
        "Orders, addresses and tickets reference the supertype.",
        "Use the `(id, kind)` composite FK guard if you choose CTI.",
      ],
      checklist: [
        "A supertype table (`party` or `customer`) owns the id and a `kind` discriminator",
        "Orders, addresses and tickets have one ordinary FK to the supertype",
        "Person and organisation attributes are NOT NULL in their subtype tables (CTI) or guarded by per-kind CHECKs (STI)",
        "A composite FK on (id, kind) or equivalent stops one party from being both subtypes",
        "VAT number is UNIQUE among organisations",
      ],
      solution: `CREATE TABLE party (
  id   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('person', 'organisation')),
  email text NOT NULL UNIQUE,
  UNIQUE (id, kind)
);
CREATE TABLE person (
  id            bigint PRIMARY KEY,
  kind          text NOT NULL DEFAULT 'person' CHECK (kind = 'person'),
  first_name    text NOT NULL,
  last_name     text NOT NULL,
  date_of_birth date,
  FOREIGN KEY (id, kind) REFERENCES party (id, kind) ON DELETE CASCADE
);
CREATE TABLE organisation (
  id         bigint PRIMARY KEY,
  kind       text NOT NULL DEFAULT 'organisation' CHECK (kind = 'organisation'),
  legal_name text NOT NULL,
  vat_number text NOT NULL UNIQUE,
  FOREIGN KEY (id, kind) REFERENCES party (id, kind) ON DELETE CASCADE
);
CREATE TABLE customer_order (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  party_id bigint NOT NULL REFERENCES party(id),
  placed_at timestamptz NOT NULL DEFAULT now()
);
-- CTI chosen: the subtypes have several required, different attributes
-- and their own uniqueness rule (VAT), which STI would express only with
-- nullable columns and a partial unique index.`,
      explanation: "The party pattern gives every customer one identity that other tables can reference with a normal FK, while each subtype keeps its own required columns and constraints. The composite FK prevents a party from having both subtype rows. STI would also be defensible with only a handful of columns, provided per-kind CHECKs and a partial unique index on VAT.",
    },
  ],

  quiz: [
    {
      id: "q-poly-fk",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why can't `commentable_id` in a `(commentable_type, commentable_id)` design have a foreign key?",
      options: ["Because it is nullable", "Because a foreign key references exactly one table and this column holds ids from several", "Because PostgreSQL does not allow FKs on bigint", "Because the type column is text"],
      answer: 1,
      explanation: "An FK is bound to one referenced table and unique index. A column whose meaning depends on another column's value cannot be declared as one.",
    },
    {
      id: "q-num-nonnulls",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `SELECT num_nonnulls(NULL, 5, NULL, 'x');` return?",
      options: ["0", "1", "2", "4"],
      answer: 2,
      explanation: "It counts the non-null arguments: `5` and `'x'`, so 2.",
    },
    {
      id: "q-cti-guard",
      format: "multiple",
      category: "completion",
      difficulty: "hard",
      prompt: "Which pieces are needed so a CTI subtype row can only exist for a supertype row of the matching kind?",
      options: ["`UNIQUE (id, kind)` on the supertype", "A `kind` column in the subtype pinned by CHECK (and usually DEFAULT)", "`FOREIGN KEY (id, kind) REFERENCES supertype (id, kind)`", "`INHERITS (supertype)`"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "INHERITS does not propagate uniqueness or FKs and does nothing for this guard."],
      explanation: "The composite FK needs a matching unique constraint, and the pinned `kind` makes the subtype reference only `(id, '<its kind>')`.",
    },
    {
      id: "q-inherits",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With `CREATE TABLE card_payment (...) INHERITS (payment)`, the primary key of `payment` also guarantees ids are unique across `card_payment` rows.",
      answer: false,
      explanation: "Unique constraints and primary keys apply only to the table they are declared on. Child rows can duplicate parent ids.",
    },
    {
      id: "q-sti-when",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Notifications are `email`, `sms` or `push`; each kind adds one or two optional columns and they are almost always listed together. Which mapping fits best?",
      options: ["Single-table inheritance", "Class-table inheritance", "Concrete-table inheritance", "(type, id) polymorphic association"],
      answer: 0,
      explanation: "Few subtype-specific columns and constant combined listing favour one table with a discriminator and per-kind CHECKs.",
    },
  ],

  recap: [
    "`(type, id)` polymorphism cannot have foreign keys: orphans, dangling ids and typos are all possible.",
    "Exclusive arcs = one nullable FK per parent type + `CHECK (num_nonnulls(...) = 1)`.",
    "A shared supertype table gives many entity types one referenceable identity.",
    "STI: one table + discriminator + per-kind CHECKs. CTI: supertype + subtype tables guarded by `(id, kind)` composite FKs. Concrete: separate tables, `UNION ALL` to combine.",
    "PostgreSQL INHERITS does not propagate PKs, unique constraints or FK visibility; avoid it for domain modelling.",
  ],

  flashcards: [
    { id: "fc-poly", kind: "mistake", front: "Main problem with `commentable_type` + `commentable_id`?", back: "No foreign key is possible, so orphans, dangling ids and invalid types are accepted." },
    { id: "fc-arc", kind: "syntax", front: "Exclusive arc constraint?", back: "`CHECK (num_nonnulls(post_id, photo_id, order_id) = 1)` with each column a real FK." },
    { id: "fc-cti", kind: "definition", front: "Class-table inheritance?", back: "A supertype table with shared columns plus one table per subtype whose PK is also an FK to the supertype." },
    { id: "fc-guard", kind: "concept", front: "How to stop a payment being both a card and a transfer in CTI?", back: "`kind` + `UNIQUE (id, kind)` on the supertype; pinned `kind` and `FOREIGN KEY (id, kind)` in each subtype." },
  ],

  references: [
    { label: "PostgreSQL: Comparison Functions (num_nonnulls)", url: "https://www.postgresql.org/docs/current/functions-comparison.html" },
    { label: "PostgreSQL: Foreign Keys", url: "https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-FK" },
    { label: "PostgreSQL: Inheritance (and its caveats)", url: "https://www.postgresql.org/docs/current/ddl-inherit.html" },
  ],
};

export default polymorphicAssociationsAndInheritance;
