import type { Lesson } from "@/types/content";

const multiTenancyAndDataStoreChoices: Lesson = {
  slug: "multi-tenancy-and-data-store-choices",
  title: "Multi-Tenancy, Flexible Attributes and Choosing a Data Store",
  level: "advanced",
  minutes: 55,
  summary: "Isolate customers in a SaaS schema (shared tables with tenant_id and row-level security, schema per tenant, database per tenant), decide between columns, JSONB and EAV for flexible attributes, and choose between relational, document, key-value, wide-column and graph stores from the access patterns.",
  objectives: [
    "Compare shared-table, schema-per-tenant and database-per-tenant isolation on security, cost, operations and scale",
    "Make tenant isolation enforceable with tenant-scoped keys, composite foreign keys and row-level security",
    "Choose between typed columns, JSONB and EAV for variable attributes",
    "Decide when a relational database is the right store and when a document, key-value, wide-column or graph store fits better",
  ],
  keyConcepts: ["Multi-tenancy", "tenant_id", "Composite tenant foreign key", "Row-level security (RLS)", "Schema per tenant", "Database per tenant", "Noisy neighbour", "Sharding by tenant", "JSONB", "EAV (entity-attribute-value)", "Document store", "Key-value store", "Wide-column store", "Graph database", "Access-pattern-first modelling"],

  what: `This lesson covers two decisions that shape a schema for years.

**Multi-tenancy.** A SaaS product serves many customer organisations (*tenants*) from one system. The data model must guarantee that tenant A never sees tenant B's data, while keeping cost and operations manageable for thousands of tenants. There are three classic layouts:

| Model | Layout | Isolation |
|---|---|---|
| **Shared schema** | Every table has \`tenant_id\`; all tenants share tables | Logical: keys, foreign keys and row-level security |
| **Schema per tenant** | One PostgreSQL schema per tenant with identical tables | Namespace: \`search_path\` per connection |
| **Database per tenant** | One database (or cluster) per tenant | Physical: separate storage, backups, resources |

**Data store choice.** Not all data fits relational tables equally well. *Flexible attributes* (a product catalogue where every category has different fields) can be typed columns, a JSONB document column, or an EAV table. At the system level, some workloads are better served by document, key-value, wide-column or graph databases. Knowing what each model is good at stops teams from both forcing everything into rigid tables and abandoning relational integrity for no reason.`,

  why: `Tenant data leaks are among the most damaging bugs a SaaS company can ship: one missing \`WHERE tenant_id = ?\` in one endpoint exposes a customer's data to another customer. If isolation depends only on every developer remembering a filter, it will eventually fail. The tenancy model also decides operational cost: 10,000 tenant databases need 10,000 migrations, backups and connection pools; one shared schema needs a plan for the one tenant that is 1,000 times bigger than the rest (the *noisy neighbour*).

Store choice has similar long-term effects. A team that puts everything into a document database often rebuilds joins, constraints and transactions in application code; a team that models a highly variable catalogue as 200 sparse columns or as EAV fights the schema daily. Choosing based on the **access patterns and integrity requirements** avoids both.`,

  how: `**Isolation in a shared schema** is enforced in layers:

1. **Tenant-scoped keys.** Every tenant-owned table carries \`tenant_id NOT NULL\`; uniqueness rules are per tenant (\`UNIQUE (tenant_id, slug)\`).
2. **Composite foreign keys.** Child rows reference \`(tenant_id, parent_id)\` so the database rejects a task in tenant 1 that points to a project in tenant 2.
3. **Row-level security.** \`ALTER TABLE ... ENABLE ROW LEVEL SECURITY\` plus a policy \`USING (tenant_id = current_setting('app.tenant_id')::bigint)\` makes PostgreSQL add the filter to *every* query by the application role, including ones a developer forgot to filter. The application sets the tenant per transaction (\`SET LOCAL app.tenant_id = '42'\`).
4. **Indexes lead with tenant_id**, so each tenant's queries touch only that tenant's part of the index; large deployments shard or partition by \`tenant_id\` (for example with Citus) because tenants rarely need to be joined with each other.

**Flexible attributes**: put attributes that every row has, that are filtered/joined on, or that need constraints into **typed columns**; put genuinely variable, sparse attributes into a **JSONB** column with a GIN index and CHECK constraints on the parts that matter. Use **EAV** only when attributes must be defined at runtime with per-attribute metadata, and even then consider JSONB first.

**Store choice** starts from the queries: list the reads and writes, their consistency needs and their scale, then pick the model whose native operations match them.`,

  subtopics: [
    {
      title: "Choosing a tenancy model",
      body: `| | Shared schema + tenant_id | Schema per tenant | Database per tenant |
|---|---|---|---|
| Tenants supported | Millions | Hundreds to low thousands (catalog bloat beyond) | Tens to hundreds (or very large/regulated tenants) |
| Isolation strength | Logical (RLS, FKs) | Namespace | Physical |
| Migrations | Once | Once per schema | Once per database |
| Per-tenant backup/restore | Hard (filter by tenant) | Medium (\`pg_dump -n\`) | Easy |
| Cross-tenant analytics | Easy | UNION over schemas | ETL |
| Noisy neighbours | Shared resources; mitigate with partitioning/sharding | Shared resources | Isolated |
| Cost per tenant | Lowest | Low | Highest |

Most SaaS products start with a **shared schema** and add a **hybrid**: large or regulated customers (data residency, contractual isolation) get a dedicated database running the same schema, with a routing table mapping tenant → database. Designing every table with \`tenant_id\` from day one keeps that move possible; adding it later is one of the most painful migrations there is.`,
    },
    {
      title: "Tenant-safe keys and foreign keys",
      body: `A plain \`FOREIGN KEY (project_id) REFERENCES projects (id)\` only checks that the project exists *somewhere*. If the application (or an attacker manipulating ids) inserts a task for tenant 1 with tenant 2's project id, the FK accepts it, and tenant 1 can now read tenant 2's project name through the join.

Make the tenant part of the reference:

- Parent: \`UNIQUE (tenant_id, id)\` (or a composite primary key \`(tenant_id, id)\`).
- Child: \`FOREIGN KEY (tenant_id, project_id) REFERENCES projects (tenant_id, id)\`.

Now a child row can only point to a parent of the same tenant. Unique business keys become per-tenant too: \`UNIQUE (tenant_id, lower(email))\` lets two companies each have a user \`admin@...\`. Composite keys also make sharding by tenant natural: every row and every join carries the shard key.`,
      code: {
        language: "sql",
        code: `CREATE TABLE projects (
  tenant_id bigint NOT NULL REFERENCES tenants(id),
  id        bigint GENERATED ALWAYS AS IDENTITY,
  name      text   NOT NULL,
  PRIMARY KEY (tenant_id, id)
);
CREATE TABLE tasks (
  tenant_id  bigint NOT NULL,
  id         bigint GENERATED ALWAYS AS IDENTITY,
  project_id bigint NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, project_id) REFERENCES projects (tenant_id, id)
);`,
      },
    },
    {
      title: "Row-level security as the safety net",
      body: `Row-level security (RLS) attaches **policies** to a table. When enabled, every query by a role subject to RLS gets the policy's \`USING\` expression added as a filter, and every inserted or updated row must satisfy the \`WITH CHECK\` expression (default: the \`USING\` expression).

Key facts for a correct setup:

- **Superusers and roles with \`BYPASSRLS\` skip policies**, and so does the **table owner** unless you run \`ALTER TABLE ... FORCE ROW LEVEL SECURITY\`. The application must connect as a dedicated, non-owner role.
- With RLS enabled and **no policy**, the default is deny: the role sees nothing.
- Pass the tenant with a transaction-local setting: \`SET LOCAL app.tenant_id = '42'\` (or \`set_config('app.tenant_id', '42', true)\`). It is reset at transaction end, which keeps it safe with connection pools in transaction mode. Use \`current_setting('app.tenant_id', true)\` if a missing setting should mean "no rows" rather than an error.
- Policy expressions run for every row, so keep them simple and make sure \`tenant_id\` is the leading column of the indexes the queries use.

RLS is a **safety net**, not a replacement for tenant-aware queries: keep writing \`WHERE tenant_id = $1\` so the planner can use indexes well and code reviews can see intent.`,
    },
    {
      title: "Flexible attributes: columns vs JSONB vs EAV",
      body: `A catalogue where laptops have \`ram_gb\` and \`cpu\`, books have \`isbn\` and \`pages\`, and headphones have \`battery_hours\` has three relational encodings:

| | Typed columns (incl. subtype tables) | JSONB column | EAV table \`(entity_id, attribute, value)\` |
|---|---|---|---|
| Types and constraints | Full | CHECK on expressions, or validate in app | Everything is text unless you add one value column per type |
| Querying | Plain SQL | \`->>\`, \`@>\`, \`jsonb_path_query\` | A join or a pivot per attribute |
| Indexing | B-tree per column | GIN on the document, B-tree on expressions | Index on (attribute, value), poor selectivity |
| Schema changes | Migration per attribute | None | None |
| Storage | Compact | Keys repeated per row (compressed when large) | One row per value, plus per-row overhead |

Guidelines:

- Attributes that **every** row has, that you filter, join, sort or aggregate on, or that need constraints: **columns**.
- Sparse, variable, mostly displayed attributes: **JSONB**, with \`CHECK (jsonb_typeof(specs) = 'object')\` and expression indexes for the few keys you filter on.
- **EAV** is mostly a legacy pattern. It is justified when users define attributes at runtime *and* each attribute has metadata (label, unit, validation rules) that lives in an \`attribute_definitions\` table. Even then, the values are often better stored as JSONB keyed by attribute id.

The PostgreSQL course covers JSONB operators and GIN indexes in [JSON and JSONB](/learn/postgresql/database-objects/json-and-jsonb); this lesson is about the modelling decision.`,
    },
    {
      title: "Relational, document, key-value, wide-column and graph stores",
      body: `| Model | Examples | Strength | Weakness | Good fit |
|---|---|---|---|---|
| **Relational** | PostgreSQL, MySQL | Joins, constraints, multi-row transactions, ad-hoc queries | Horizontal write scaling needs sharding | Most business data: orders, accounts, inventory |
| **Document** | MongoDB, Couchbase, Firestore | Aggregates read and written as one document; flexible shape | Cross-document joins and constraints are weak; duplicated data must be kept in sync | Content, catalogues, user profiles, data read as a whole |
| **Key-value** | Redis, DynamoDB, etcd | Very fast get/put by key, simple scaling | Only key lookups (plus limited secondary indexes) | Sessions, caches, feature flags, carts, rate limits |
| **Wide-column** | Cassandra, ScyllaDB, Bigtable | Massive write throughput, partitioned by key, time-ordered rows | Queries must be designed per partition key; no joins | Time series, event logs, IoT, messaging inboxes |
| **Graph** | Neo4j, Amazon Neptune | Multi-hop traversals and path queries | Less suited to bulk aggregation; smaller ecosystem | Social graphs, recommendations, fraud rings, network topology |

Two modelling styles follow from this:

- **Relational modelling is data-first.** Normalise the facts, then any query can be answered with joins and indexes.
- **NoSQL modelling is query-first.** List every access pattern up front and shape keys and documents to serve each with one lookup (for example DynamoDB *single-table design*, where several entity types share a table and composite sort keys encode relationships). New access patterns often mean new copies of the data.

PostgreSQL covers much of the middle ground itself: JSONB for documents, \`hstore\`/key lookups, partitioning for time series, recursive CTEs for graph-like queries. A separate store is justified by a concrete requirement (sub-millisecond caching, write throughput beyond one primary, deep graph traversals), not by schema flexibility alone. Caching with Redis is covered in the Redis course; table partitioning in the PostgreSQL course.`,
    },
  ],

  syntax: {
    body: "Shared-schema tenancy with row-level security (PostgreSQL 17):",
    code: {
      language: "sql",
      code: `CREATE ROLE app_user LOGIN;                         -- not the owner, no BYPASSRLS
GRANT SELECT, INSERT, UPDATE, DELETE ON projects TO app_user;

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects FORCE ROW LEVEL SECURITY;      -- apply to the owner too

CREATE POLICY tenant_isolation ON projects
  USING      (tenant_id = current_setting('app.tenant_id', true)::bigint)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::bigint);

-- per request, in the application:
BEGIN;
SET LOCAL app.tenant_id = '42';
SELECT * FROM projects;                              -- only tenant 42's rows
COMMIT;`,
    },
  },

  examples: [
    {
      id: "tenant-composite-fk",
      title: "Composite foreign keys stop cross-tenant references",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE tenants (id integer PRIMARY KEY, name text NOT NULL);
CREATE TABLE projects (
  tenant_id integer NOT NULL REFERENCES tenants(id),
  id        integer NOT NULL,
  name      text    NOT NULL,
  PRIMARY KEY (tenant_id, id)
);
CREATE TABLE tasks (
  tenant_id  integer NOT NULL REFERENCES tenants(id),
  id         integer NOT NULL,
  project_id integer NOT NULL,
  title      text    NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, project_id) REFERENCES projects (tenant_id, id)
);

INSERT INTO tenants VALUES (1, 'Acme'), (2, 'Globex');
INSERT INTO projects VALUES (1, 10, 'Acme website'), (2, 20, 'Globex payroll');

CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE; END $$;

SELECT try_sql($q$INSERT INTO tasks VALUES (1, 1, 10, 'Fix footer')$q$)     AS same_tenant,
       try_sql($q$INSERT INTO tasks VALUES (1, 2, 20, 'Read payroll')$q$)   AS cross_tenant;`,
      explanation: "Acme's task pointing at Acme's project is accepted. The second insert claims to be an Acme task but references Globex's project 20; because the foreign key includes `tenant_id`, PostgreSQL looks for project `(1, 20)`, finds none and rejects it with `23503`. With a plain `REFERENCES projects(id)` the leak would have been accepted.",
    },
    {
      id: "rls-tenant-isolation",
      title: "Row-level security filters every query",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- Roles are cluster-wide, so create it only if a previous run has not
DO $$ BEGIN CREATE ROLE app_user; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
GRANT USAGE ON SCHEMA public TO app_user;

CREATE TABLE invoices (
  tenant_id integer NOT NULL,
  id        integer PRIMARY KEY,
  amount    numeric(10,2) NOT NULL
);
INSERT INTO invoices VALUES (1, 100, 250.00), (1, 101, 99.00), (2, 200, 1200.00);
GRANT SELECT, INSERT ON invoices TO app_user;

ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON invoices
  USING (tenant_id = current_setting('app.tenant_id', true)::integer);

-- What the application does for a request from tenant 1:
SET ROLE app_user;
SELECT set_config('app.tenant_id', '1', false);
SELECT current_user AS role, id, amount
FROM invoices          -- no WHERE tenant_id: the policy adds it
ORDER BY id;
RESET ROLE;            -- back to the superuser so the playground can reset`,
      explanation: "As the non-owner role `app_user`, the query has no tenant filter, yet only tenant 1's invoices are returned: the policy's `USING` expression is added to every query. The table owner and superusers bypass RLS (unless `FORCE ROW LEVEL SECURITY`), which is why the application must connect as a separate role. In a real application use `SET LOCAL` inside each transaction instead of a session-level setting.",
    },
    {
      id: "jsonb-vs-eav",
      title: "The same attributes as EAV and as JSONB",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `-- EAV: one row per (product, attribute)
CREATE TABLE product_attributes (
  product_id integer NOT NULL REFERENCES products(id),
  attribute  text    NOT NULL,
  value      text    NOT NULL,
  PRIMARY KEY (product_id, attribute)
);
INSERT INTO product_attributes VALUES
  (1, 'ram_gb', '32'), (1, 'cpu', 'M3 Pro'),
  (2, 'ram_gb', '16'), (2, 'cpu', 'M3'),
  (5, 'battery_hours', '30'), (6, 'battery_hours', '20');

-- EAV query "laptops with at least 16 GB": pivot, then cast text back to a number
SELECT p.name,
       max(a.value) FILTER (WHERE a.attribute = 'ram_gb')::int AS ram_gb,
       max(a.value) FILTER (WHERE a.attribute = 'cpu')         AS cpu
FROM products p JOIN product_attributes a ON a.product_id = p.id
GROUP BY p.name
HAVING max(a.value) FILTER (WHERE a.attribute = 'ram_gb')::int >= 16;

-- JSONB: one document per product, typed values, indexable
ALTER TABLE products ADD COLUMN specs jsonb NOT NULL DEFAULT '{}'
  CHECK (jsonb_typeof(specs) = 'object');
UPDATE products p SET specs = s.doc
FROM (SELECT product_id,
             jsonb_object_agg(attribute,
               CASE WHEN value ~ '^[0-9]+$' THEN to_jsonb(value::int) ELSE to_jsonb(value) END) AS doc
      FROM product_attributes GROUP BY product_id) s
WHERE s.product_id = p.id;
CREATE INDEX products_specs_gin ON products USING gin (specs jsonb_path_ops);

SELECT name, specs->>'cpu' AS cpu, (specs->>'ram_gb')::int AS ram_gb, specs
FROM products
WHERE specs @> '{"cpu": "M3"}' OR (specs->>'ram_gb')::int >= 32
ORDER BY id;`,
      explanation: "The EAV version needs a pivot with one `FILTER` aggregate per attribute and casts every value from text; nothing stops `ram_gb = 'lots'`. The JSONB version keeps numbers as numbers, supports containment queries (`@>`) served by a GIN index, and returns the whole attribute set in one column. For attributes that become important (filtered on by every query, needing constraints), promote them to real columns.",
    },
    {
      id: "document-vs-relational",
      title: "Real world: an order as a document vs as rows",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `-- What a document store would keep for order 6: the whole aggregate in one document
CREATE TABLE order_documents AS
SELECT o.id,
       jsonb_build_object(
         'customer', jsonb_build_object('id', c.id, 'name', c.name, 'city', c.city),
         'status', o.status,
         'items', jsonb_agg(jsonb_build_object('product', p.name, 'qty', oi.quantity, 'price', oi.unit_price)
                            ORDER BY p.id)
       ) AS doc
FROM orders o
JOIN customers c ON c.id = o.customer_id
JOIN order_items oi ON oi.order_id = o.id
JOIN products p ON p.id = oi.product_id
GROUP BY o.id, c.id;

-- A product is renamed. Relational: one row. Documents: every order that embeds it.
UPDATE products SET name = 'Laptop Air 13 (M3)' WHERE id = 2;

SELECT (SELECT doc FROM order_documents WHERE id = 6) AS order_6_document,
       (SELECT count(*) FROM order_documents
        WHERE doc @> '{"items": [{"product": "Laptop Air 13"}]}') AS documents_with_old_name;`,
      explanation: "Reading order 6 from the document is a single lookup with no joins, which is what document stores optimise for. The cost appears on writes: the product rename touched one row in `products`, but both order documents that embed the old name still show it until application code finds and rewrites them. For an order *snapshot* that is actually correct (the name at purchase time), for a customer's current city it would be a bug. Deciding which embedded data is a snapshot and which must stay current is the core document-modelling question.",
    },
  ],

  internals: `**How RLS is applied.** During query rewriting, PostgreSQL adds each applicable policy's \`USING\` expression as a security barrier qualifier on the table scan. Permissive policies for the same command are OR-ed together; restrictive policies (\`AS RESTRICTIVE\`) are AND-ed with the result. User-supplied functions in other \`WHERE\` clauses are not allowed to see rows before the policy filter unless they are marked \`LEAKPROOF\`, which can stop some indexes from being used with non-leakproof operators. \`current_setting()\` is stable within a statement, so the planner evaluates it once and can use an index on \`tenant_id\`.

**Tenant locality.** In a shared table, rows of one tenant are scattered across the heap as they are inserted over time. Indexes that lead with \`tenant_id\` keep each tenant's entries contiguous in the B-tree, so a tenant's queries read few index pages. Partitioning by \`tenant_id\` (hash or list) or sharding (Citus distributes tables by a distribution column and co-locates rows with the same \`tenant_id\` on one node) extends that locality to the heap and to machines.

**Schema-per-tenant costs.** Every table, index and sequence is a catalog entry and at least one file on disk. 5,000 tenants × 100 tables × ~3 relations is 1.5 million relations: catalog caches grow per connection, \`pg_dump\` and migrations slow down, and autovacuum must visit every table.

**JSONB storage.** \`jsonb\` is stored in a decomposed binary format with sorted keys and an offset table, so key lookup does not reparse text. Values over about 2 kB are compressed and moved to TOAST; reading any key of a large document detoasts the whole value, which is why large, frequently updated documents are expensive: every update writes a new copy of the whole document.`,

  mistakes: [
    {
      title: "Foreign keys that ignore the tenant",
      explanation: "`REFERENCES projects(id)` lets a row of tenant A point to a parent of tenant B. Include `tenant_id` in the key and the foreign key so the database enforces tenant consistency.",
      wrong: { language: "sql", code: `CREATE TABLE tasks (tenant_id bigint NOT NULL, project_id bigint REFERENCES projects(id));` },
      right: { language: "sql", code: `CREATE TABLE tasks (
  tenant_id bigint NOT NULL, project_id bigint NOT NULL,
  FOREIGN KEY (tenant_id, project_id) REFERENCES projects (tenant_id, id)
);` },
    },
    {
      title: "Testing RLS as the table owner or a superuser",
      explanation: "Owners and superusers bypass RLS, so tests pass while nothing is actually filtered, or production connects as the owner and policies never apply. Connect the application as a dedicated role and use `FORCE ROW LEVEL SECURITY`.",
      wrong: { language: "sql", code: `-- app connects as the migration/owner role
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;  -- owner still sees everything` },
      right: { language: "sql", code: `ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices FORCE ROW LEVEL SECURITY;
-- app connects as app_user (non-owner, NOBYPASSRLS)` },
    },
    {
      title: "Session-level tenant settings with a connection pool",
      explanation: "`SET app.tenant_id = '1'` (session level) survives on the pooled connection and the next request, for another tenant, inherits it if it forgets to set its own. Use `SET LOCAL` (or `set_config(..., true)`) inside each transaction.",
    },
    {
      title: "Using EAV (or JSONB) for core attributes",
      explanation: "Price, status, owner and other attributes that every row has and that queries filter on belong in typed columns with constraints. Putting them in EAV or JSONB loses types, constraints and efficient indexes for no gain.",
      wrong: { language: "sql", code: `SELECT * FROM products WHERE (attrs->>'price')::numeric < 100 AND attrs->>'status' = 'active';` },
      right: { language: "sql", code: `SELECT * FROM products WHERE price < 100 AND status = 'active';  -- columns with CHECKs and indexes` },
    },
    {
      title: "Choosing a NoSQL store for \"schema flexibility\" alone",
      explanation: "The schema does not disappear in a document store; it moves into application code and into every document ever written. Pick a store for concrete access-pattern, scale or latency requirements, and remember PostgreSQL's JSONB already offers flexible documents with transactions and joins.",
    },
  ],

  bestPractices: [
    "Put `tenant_id NOT NULL` on every tenant-owned table from day one, even if you start with one tenant.",
    "Make keys, unique constraints and foreign keys tenant-scoped: `(tenant_id, id)`, `UNIQUE (tenant_id, slug)`.",
    "Enforce isolation with RLS for a non-owner application role, set the tenant with `SET LOCAL`, and still filter by tenant explicitly in queries.",
    "Lead indexes with `tenant_id` and plan partitioning or sharding by tenant before the largest tenant becomes a problem.",
    "Use typed columns for core attributes, JSONB (with GIN and CHECK constraints) for sparse variable ones, and EAV only with a strong reason.",
    "Choose a data store from a written list of access patterns, consistency needs and scale, not from schema flexibility.",
    "When embedding data in documents, decide explicitly which copies are snapshots and which must be kept current, and who updates them.",
  ],

  interview: [
    {
      question: "How would you design multi-tenancy for a B2B SaaS with 20,000 small customers and a few very large ones?",
      answer: "A shared schema with `tenant_id` on every table for the long tail: tenant-scoped composite keys and foreign keys, RLS policies for a non-owner application role, `SET LOCAL app.tenant_id` per transaction, and indexes leading with `tenant_id`. Plan for scale by sharding or partitioning by `tenant_id` (e.g. Citus) and support a hybrid: very large or regulated tenants get a dedicated database with the same schema, found via a tenant routing table. Schema-per-tenant does not scale well to 20,000 tenants because of catalog size and migration time.",
      level: "advanced",
    },
    {
      question: "What does row-level security give you, and what are its pitfalls?",
      answer: "It makes PostgreSQL add a tenant (or ownership) filter to every query and check every written row, so a forgotten `WHERE` cannot leak data. Pitfalls: superusers, BYPASSRLS roles and table owners bypass it (use a dedicated role and FORCE ROW LEVEL SECURITY); the tenant setting must be transaction-local with pooled connections; policies with expensive expressions slow every query; and non-leakproof functions can limit index use. It should be a safety net alongside explicit tenant filters.",
      level: "advanced",
    },
    {
      question: "When would you use JSONB instead of columns, and when EAV?",
      answer: "Columns for attributes that are always present, queried, joined, sorted or constrained. JSONB for sparse, variable attributes that differ per category or come from external sources, with a GIN index for containment queries and expression indexes or generated columns for the few hot keys. EAV only when attributes are defined at runtime with rich metadata and you accept pivot queries; often even then a JSONB column keyed by attribute id is simpler and faster.",
      level: "intermediate",
    },
    {
      question: "When is a document database a better choice than PostgreSQL?",
      answer: "When data is naturally read and written as self-contained aggregates (a content item, a product listing, a user profile), relationships between aggregates are few, and you need features a specific product offers such as built-in horizontal scaling, offline sync or a managed serverless model. It is a worse choice when data is highly relational, needs multi-entity transactions and constraints, or will be queried in ways not known in advance. PostgreSQL with JSONB covers many 'document' needs while keeping joins and transactions.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "rls-projects-policy",
      title: "Isolate tenants with a row-level security policy",
      difficulty: "medium",
      language: "sql",
      prompt: `The starter creates a shared \`projects\` table for three tenants and an application role \`app_user\`, then runs a request for **tenant 2**: it reads all visible projects and tries to insert a project for tenant 1.

Right now tenant 2 sees everyone's projects and the cross-tenant insert succeeds. Enable row-level security on \`projects\` and add a policy so that \`app_user\` only sees and only writes rows whose \`tenant_id\` equals \`current_setting('app.tenant_id', true)::integer\`.

Expected: \`visible\` = \`Data platform, Billing\` and \`cross_tenant_insert\` = \`42501\` (insufficient privilege: the new row violates the policy). Keep the final \`RESET ROLE\`.`,
      requirements: ["ENABLE ROW LEVEL SECURITY on projects", "A policy with USING and (explicit or implied) WITH CHECK on tenant_id", "Do not add a WHERE clause to the final query"],
      starter: `DO $$ BEGIN CREATE ROLE app_user; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
GRANT USAGE ON SCHEMA public TO app_user;

CREATE TABLE projects (
  id        integer PRIMARY KEY,
  tenant_id integer NOT NULL,
  name      text    NOT NULL
);
INSERT INTO projects VALUES
  (1, 1, 'Website'), (2, 1, 'Mobile app'),
  (3, 2, 'Data platform'), (4, 2, 'Billing'),
  (5, 3, 'Research');
GRANT SELECT, INSERT ON projects TO app_user;

CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE; END $$;

-- add row-level security here

-- request from tenant 2
SET ROLE app_user;
SELECT set_config('app.tenant_id', '2', false);
SELECT (SELECT string_agg(name, ', ' ORDER BY id) FROM projects)                AS visible,
       try_sql($q$INSERT INTO projects VALUES (6, 1, 'Sneaky project')$q$)      AS cross_tenant_insert;
RESET ROLE;  -- keep this last: the playground needs its superuser back`,
      hints: [
        "`ALTER TABLE projects ENABLE ROW LEVEL SECURITY;` alone denies everything for app_user; you also need a policy.",
        "`CREATE POLICY tenant_isolation ON projects USING (tenant_id = current_setting('app.tenant_id', true)::integer);` If you omit WITH CHECK, the USING expression is also used to check new rows.",
      ],
      tests: [
        { description: "tenant 2 sees only its projects and cannot write tenant 1's", expected: [{ visible: "Data platform, Billing", cross_tenant_insert: "42501" }] },
        { description: "policy applies to both reads and writes", hidden: true, expected: [{ visible: "Data platform, Billing", cross_tenant_insert: "42501" }] },
      ],
      solution: `DO $$ BEGIN CREATE ROLE app_user; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
GRANT USAGE ON SCHEMA public TO app_user;

CREATE TABLE projects (
  id        integer PRIMARY KEY,
  tenant_id integer NOT NULL,
  name      text    NOT NULL
);
INSERT INTO projects VALUES
  (1, 1, 'Website'), (2, 1, 'Mobile app'),
  (3, 2, 'Data platform'), (4, 2, 'Billing'),
  (5, 3, 'Research');
GRANT SELECT, INSERT ON projects TO app_user;

CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE; END $$;

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON projects
  USING      (tenant_id = current_setting('app.tenant_id', true)::integer)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::integer);

-- request from tenant 2
SET ROLE app_user;
SELECT set_config('app.tenant_id', '2', false);
SELECT (SELECT string_agg(name, ', ' ORDER BY id) FROM projects)                AS visible,
       try_sql($q$INSERT INTO projects VALUES (6, 1, 'Sneaky project')$q$)      AS cross_tenant_insert;
RESET ROLE;  -- keep this last: the playground needs its superuser back`,
      explanation: "With RLS enabled, every query by `app_user` (not the owner, not a superuser) is filtered by the policy's USING expression, so tenant 2 sees only its two projects although the query has no WHERE clause. The WITH CHECK expression rejects the insert of a row for tenant 1 with SQLSTATE `42501`. The superuser that created the table would still see everything, which is why the request runs as `app_user`.",
    },
    {
      kind: "code",
      id: "eav-to-jsonb",
      title: "Migrate EAV attributes to a JSONB column",
      difficulty: "hard",
      language: "sql",
      prompt: `The starter stores product attributes in an EAV table \`product_attributes(product_id, attribute, value)\`. Migrate them into a new column \`products.specs jsonb NOT NULL DEFAULT '{}'\` (one object per product built with \`jsonb_object_agg\`), add a GIN index on it, and then query the JSONB column (not the EAV table) for products whose specs contain \`{"connection": "bluetooth"}\`.

Return \`name\` and \`battery_hours\` (the \`battery_hours\` value as text), ordered by \`name\`.`,
      requirements: ["Add specs jsonb NOT NULL DEFAULT '{}'", "Fill it with jsonb_object_agg grouped by product_id", "Filter with the @> containment operator and order by name"],
      starter: `CREATE TABLE product_attributes (
  product_id integer NOT NULL REFERENCES products(id),
  attribute  text    NOT NULL,
  value      text    NOT NULL,
  PRIMARY KEY (product_id, attribute)
);
INSERT INTO product_attributes VALUES
  (3, 'connection', 'usb'),       (3, 'layout', 'ISO'),
  (4, 'connection', 'bluetooth'), (4, 'battery_hours', '12'),
  (5, 'connection', 'bluetooth'), (5, 'battery_hours', '30'),
  (6, 'connection', 'bluetooth'), (6, 'battery_hours', '20'),
  (7, 'connection', 'xlr');

-- migrate to products.specs and query it
SELECT p.name, a.value AS battery_hours
FROM products p JOIN product_attributes a ON a.product_id = p.id
WHERE a.attribute = 'connection'
ORDER BY p.name;`,
      hints: [
        "`ALTER TABLE products ADD COLUMN specs jsonb NOT NULL DEFAULT '{}';` then `UPDATE products p SET specs = s.doc FROM (SELECT product_id, jsonb_object_agg(attribute, value) AS doc FROM product_attributes GROUP BY product_id) s WHERE s.product_id = p.id;`",
        "Query: `SELECT name, specs->>'battery_hours' AS battery_hours FROM products WHERE specs @> '{\"connection\": \"bluetooth\"}' ORDER BY name;`",
      ],
      tests: [
        {
          description: "bluetooth products with battery hours from specs",
          orderMatters: true,
          expected: [
            { name: "Bluetooth Speaker", battery_hours: "20" },
            { name: "Noise-Cancelling Headphones", battery_hours: "30" },
            { name: "Wireless Mouse", battery_hours: "12" },
          ],
        },
        {
          description: "non-bluetooth products are excluded",
          hidden: true,
          orderMatters: true,
          expected: [
            { name: "Bluetooth Speaker", battery_hours: "20" },
            { name: "Noise-Cancelling Headphones", battery_hours: "30" },
            { name: "Wireless Mouse", battery_hours: "12" },
          ],
        },
      ],
      solution: `CREATE TABLE product_attributes (
  product_id integer NOT NULL REFERENCES products(id),
  attribute  text    NOT NULL,
  value      text    NOT NULL,
  PRIMARY KEY (product_id, attribute)
);
INSERT INTO product_attributes VALUES
  (3, 'connection', 'usb'),       (3, 'layout', 'ISO'),
  (4, 'connection', 'bluetooth'), (4, 'battery_hours', '12'),
  (5, 'connection', 'bluetooth'), (5, 'battery_hours', '30'),
  (6, 'connection', 'bluetooth'), (6, 'battery_hours', '20'),
  (7, 'connection', 'xlr');

ALTER TABLE products ADD COLUMN specs jsonb NOT NULL DEFAULT '{}'
  CHECK (jsonb_typeof(specs) = 'object');

UPDATE products p SET specs = s.doc
FROM (SELECT product_id, jsonb_object_agg(attribute, value) AS doc
      FROM product_attributes GROUP BY product_id) s
WHERE s.product_id = p.id;

CREATE INDEX products_specs_gin ON products USING gin (specs jsonb_path_ops);

SELECT name, specs->>'battery_hours' AS battery_hours
FROM products
WHERE specs @> '{"connection": "bluetooth"}'
ORDER BY name;`,
      explanation: "`jsonb_object_agg` turns each product's attribute rows into one object such as `{\"connection\": \"bluetooth\", \"battery_hours\": \"12\"}`. The containment operator `@>` matches documents that include the given key/value pair and can be served by the `jsonb_path_ops` GIN index; `->>` extracts a value as text. After verifying the migration, the EAV table can be dropped (contract step).",
    },
    {
      kind: "self-check",
      id: "choose-tenancy-and-store",
      title: "Choose the tenancy model and stores for a product",
      difficulty: "expert",
      language: "text",
      prompt: `You are designing the data layer for a field-service SaaS: 3,000 small companies (5–50 technicians each) and 4 enterprise customers (one requires its data to stay in the EU and contractually isolated). Data: customers, sites, work orders with line items and invoices; per-industry custom fields on work orders (HVAC has refrigerant type, plumbing has pipe material...); GPS pings from technicians every 10 seconds (about 20,000 writes/second at peak), kept 90 days; and a live "where are my technicians" map.

Write a short design: tenancy model, isolation mechanisms, how custom fields are stored, and which store(s) hold which data, with reasons.`,
      requirements: ["Justify the tenancy model, including the enterprise exceptions", "Describe the isolation mechanisms concretely", "Assign each kind of data to a store and model with a reason"],
      hints: [
        "Work orders and invoices are relational and need transactions and constraints.",
        "Custom fields vary per industry and are mostly displayed: think JSONB plus field definitions.",
        "GPS pings are high-volume, time-ordered and expire; the live map needs only the latest position per technician.",
      ],
      checklist: [
        "Shared PostgreSQL schema with tenant_id for the small tenants, with composite tenant keys and RLS for a non-owner app role",
        "Dedicated database (same schema, EU region) for the isolated enterprise customer, with a tenant routing table",
        "Custom fields as JSONB on work orders, validated against per-tenant field definitions, with GIN or expression indexes for searchable fields",
        "GPS pings in a time-partitioned table (or a wide-column/time-series store) with retention by dropping partitions",
        "Latest technician positions in a key-value store (or an upserted table) keyed by technician for the live map",
        "Reasons are given in terms of access patterns, consistency and scale",
      ],
      solution: `Tenancy
- Shared PostgreSQL schema for the 3,000 small tenants and three enterprise tenants: every table has tenant_id NOT NULL,
  composite keys (tenant_id, id), FKs on (tenant_id, parent_id), UNIQUE (tenant_id, ...) business keys.
- Application connects as app_user (non-owner, NOBYPASSRLS); RLS policies on every tenant table
  USING/WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::bigint); SET LOCAL per transaction.
- Indexes lead with tenant_id; if growth demands it, shard by tenant_id (e.g. Citus) since tenants never join each other.
- The EU/isolated enterprise customer gets a dedicated PostgreSQL database in an EU region running the same migrations;
  a small global tenant_directory(tenant_id, region, dsn) table routes connections.

Custom fields
- work_orders has core typed columns (status, site_id, scheduled_for, assignee_id, totals with CHECKs)
  plus custom_fields jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(custom_fields) = 'object').
- custom_field_definitions(tenant_id, key, label, type, required, options) drives forms and validation in the app.
- GIN (jsonb_path_ops) index for containment filters; expression index for any field a tenant searches heavily.
  Not EAV: values are displayed with the work order and rarely aggregated.

Stores
- PostgreSQL (relational): customers, sites, work orders, line items, invoices, payments: transactions, FKs, reporting.
- GPS history: append-only, 20k writes/s, queried by technician + time range, 90-day retention.
  Option A: PostgreSQL table partitioned by day (BRIN on recorded_at, index on (technician_id, recorded_at)),
  drop partitions after 90 days, possibly on a separate cluster from OLTP.
  Option B at higher scale: a wide-column/time-series store partitioned by (technician_id, day).
- Live map: only the latest position per technician, read constantly: key-value store (Redis hash keyed by
  tenant:technician with a TTL), or an upserted latest_position table if the write rate is acceptable.`,
      explanation: "The shared schema gives the lowest cost and single migrations for thousands of small tenants, with composite keys and RLS making isolation enforceable; the contractual/residency requirement is met by a physically separate database with the same schema rather than by changing the model for everyone. Custom fields are sparse, per-industry and mostly displayed, which is the JSONB sweet spot. Location data has a completely different shape (high-rate, append-only, time-bounded), so it is separated by partitioning or a specialised store, and the live map needs only key lookups of the latest value.",
    },
  ],

  quiz: [
    {
      id: "q-rls-owner",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "After `ALTER TABLE invoices ENABLE ROW LEVEL SECURITY` and creating a policy, the table's owner is also restricted by the policy.",
      answer: false,
      explanation: "Owners (and superusers, and BYPASSRLS roles) bypass RLS unless the table also has `FORCE ROW LEVEL SECURITY`. Superusers and BYPASSRLS roles bypass it even then.",
    },
    {
      id: "q-tenant-fk",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`tasks` has `tenant_id` and `project_id REFERENCES projects(id)`. What can go wrong?",
      options: [
        "Nothing; the FK guarantees integrity",
        "A task can reference a project belonging to another tenant",
        "Projects cannot be deleted",
        "Inserts into tasks will be slow",
      ],
      answer: 1,
      explanation: "The FK only checks that the project exists. Reference `(tenant_id, project_id)` against `projects (tenant_id, id)` so the tenant must match.",
    },
    {
      id: "q-tenancy-model",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A SaaS expects 50,000 small tenants, wants cheap onboarding and single migrations, and has no physical-isolation requirement. Which model fits best?",
      options: ["Database per tenant", "Schema per tenant", "Shared schema with tenant_id and RLS", "One table per tenant"],
      answer: 2,
      optionNotes: ["50,000 databases means 50,000 migrations, backups and pools.", "Catalog size and migration time explode at this tenant count.", null, "Same catalog explosion as schema per tenant, with worse ergonomics."],
      explanation: "Shared schema scales to very many tenants at the lowest cost; isolation is enforced with tenant-scoped keys and RLS.",
    },
    {
      id: "q-jsonb-vs-columns",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which attributes of a product catalogue usually belong in typed columns rather than JSONB?",
      options: ["price", "status (active/archived)", "per-category display attributes such as 'refrigerant type'", "category_id"],
      answers: [0, 1, 3],
      explanation: "Attributes every row has, that are filtered, joined or constrained (price, status, foreign keys) should be columns. Sparse, category-specific display attributes suit JSONB.",
    },
    {
      id: "q-set-local",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "With a transaction-mode connection pool, which command sets the tenant for the current transaction only? `SET _____ app.tenant_id = '42';`",
      accepted: ["LOCAL", "local"],
      explanation: "`SET LOCAL` lasts until the end of the transaction, so the setting cannot leak to the next request on the same pooled connection.",
    },
    {
      id: "q-store-choice",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which workload is the strongest case for a key-value store next to PostgreSQL?",
      options: ["Invoices with line items and payments", "User sessions looked up by session id on every request, with expiry", "Monthly revenue reports", "A product catalogue with category filters"],
      answer: 1,
      explanation: "Sessions are pure get/put by key with a TTL and very high read rates, which is exactly what key-value stores optimise for. The others need relational queries or transactions.",
    },
  ],

  recap: [
    "Tenancy models trade isolation for cost: shared schema (cheapest, logical isolation), schema per tenant, database per tenant (strongest, costliest).",
    "In a shared schema, make keys and foreign keys tenant-scoped and add RLS for a non-owner role with `SET LOCAL app.tenant_id`.",
    "Lead indexes with `tenant_id`; partition or shard by tenant as the system grows; isolate special tenants in dedicated databases.",
    "Columns for core attributes, JSONB for sparse variable ones, EAV only with runtime-defined attributes and metadata.",
    "Relational modelling is data-first; document, key-value and wide-column modelling is query-first.",
    "Choose additional stores for concrete access-pattern, scale or latency needs, not for schema flexibility alone.",
  ],

  flashcards: [
    { id: "fc-tenant-fk", kind: "syntax", front: "Tenant-safe foreign key?", back: "`FOREIGN KEY (tenant_id, project_id) REFERENCES projects (tenant_id, id)` with `UNIQUE/PK (tenant_id, id)` on the parent." },
    { id: "fc-rls", kind: "syntax", front: "RLS policy for tenant isolation?", back: "`CREATE POLICY p ON t USING (tenant_id = current_setting('app.tenant_id', true)::bigint);` plus ENABLE (and FORCE) ROW LEVEL SECURITY." },
    { id: "fc-rls-bypass", kind: "mistake", front: "Who bypasses RLS?", back: "Superusers, roles with BYPASSRLS, and the table owner unless FORCE ROW LEVEL SECURITY is set." },
    { id: "fc-eav", kind: "definition", front: "EAV?", back: "Entity-attribute-value: one row per (entity, attribute, value). Flexible but untyped and needs pivots; prefer JSONB." },
    { id: "fc-query-first", kind: "concept", front: "How does NoSQL modelling differ from relational?", back: "It is query-first: keys and documents are shaped for known access patterns; relational is data-first with ad-hoc joins." },
  ],

  references: [
    { label: "PostgreSQL: Row Security Policies", url: "https://www.postgresql.org/docs/current/ddl-rowsecurity.html" },
    { label: "PostgreSQL: CREATE POLICY", url: "https://www.postgresql.org/docs/current/sql-createpolicy.html" },
    { label: "PostgreSQL: JSON Types (jsonb indexing)", url: "https://www.postgresql.org/docs/current/datatype-json.html" },
    { label: "PostgreSQL: Schemas", url: "https://www.postgresql.org/docs/current/ddl-schemas.html" },
    { label: "PostgreSQL: Table Partitioning", url: "https://www.postgresql.org/docs/current/ddl-partitioning.html" },
  ],
};

export default multiTenancyAndDataStoreChoices;
