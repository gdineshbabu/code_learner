# Database Design and Data Modelling: Coverage Map

Course objectives and curriculum topics → module → lesson (→ subtopic). 5 modules, 13 lessons. Status ✅ = covered with explanation, examples, exercises and quiz. Runnable SQL runs on the in-browser PostgreSQL engine (PGlite, PostgreSQL 17) against the shop dataset in `src/lib/code-execution/sql-seed.ts`; design work uses self-check exercises with a reference solution.

The curriculum source is the database section of `task.md` (Course 08, lines 894–948). That section is shared with the `postgresql` course: SQL syntax, query plans, transactions, MVCC, replication, backup and pooling are taught there. This course takes the design-oriented bullets ("Database design", "Real-world schema design", "Normalization", "Denormalization", constraints and keys as modelling tools) and goes deeper. Where the topics overlap, lessons link to the PostgreSQL course instead of repeating it.

## Course objectives

| Course objective | Where |
|---|---|
| Model entities, attributes and relationships | 01 modelling-fundamentals (`data-modelling-process`, `relationships-and-cardinality`) |
| Normalise to 3NF/BCNF and know when to denormalise | 03 normalisation (`normal-forms-1nf-to-3nf`, `bcnf-and-higher-normal-forms`, `denormalisation-and-read-models`) |
| Choose keys and constraints that enforce invariants | 02 keys-and-constraints (`choosing-keys`, `constraints-as-invariants`) |
| Design for common patterns: multi-tenancy, soft deletes, audit logs, hierarchies | 04 schema-patterns (`hierarchies-and-trees`, `polymorphic-associations-and-inheritance`, `soft-deletes-audit-and-history`); 05 `multi-tenancy-and-data-store-choices` |
| Choose between relational, document and key-value stores | 05 `multi-tenancy-and-data-store-choices` ("Flexible attributes: columns vs JSONB vs EAV"; "Relational, document, key-value, wide-column and graph stores") |
| Applications: schema design for new products, refactoring legacy schemas, warehouse modelling | 01 assignment (event ticketing); 03 assignment (normalise a legacy spreadsheet); 03 "Read models and CQRS"; 05 assignment (take a SaaS schema to production) |

## Topic map (task.md 894–948, design-related bullets)

| Topic | Module | Lesson | Subtopic / where | Status |
|---|---|---|---|---|
| Database fundamentals / relational model as a modelling tool | 01 modelling-fundamentals | data-modelling-process | "Conceptual, logical and physical models"; "From diagram to tables" | ✅ |
| Entities, attributes, ER diagrams | 01 modelling-fundamentals | data-modelling-process | "Finding entities: identity and lifecycle"; "Kinds of attributes"; "Reading crow's foot ER diagrams" | ✅ |
| Relationships, cardinality (1:1, 1:N, M:N), junction tables | 01 modelling-fundamentals | relationships-and-cardinality | "One-to-many"; "One-to-one"; "Many-to-many: junction tables are entities too"; "Self-referencing relationships" | ✅ |
| Foreign keys and referential actions | 01 modelling-fundamentals | relationships-and-cardinality | "Referential actions: what happens on delete" | ✅ |
| Primary keys: natural vs surrogate, identity, UUID v4/v7, composite keys | 02 keys-and-constraints | choosing-keys | all five subtopics | ✅ |
| Constraints: NOT NULL, CHECK, UNIQUE, exclusion, domains, deferrable | 02 keys-and-constraints | constraints-as-invariants | "NOT NULL and CHECK"; "UNIQUE, NULLs and conditional uniqueness"; "Exclusion constraints"; "Domains"; "Deferrable constraints" | ✅ |
| Adding constraints to live tables (NOT VALID / VALIDATE) | 02 keys-and-constraints | constraints-as-invariants | "Adding constraints to live tables"; extended in 05 `schema-migrations-and-zero-downtime` | ✅ |
| Normalization: anomalies, functional dependencies, 1NF–3NF | 03 normalisation | normal-forms-1nf-to-3nf | all five subtopics | ✅ |
| BCNF, 4NF, 5NF, dependency preservation | 03 normalisation | bcnf-and-higher-normal-forms | all four subtopics | ✅ |
| Denormalization: materialised views, counter caches, generated/snapshot columns, read models, CQRS | 03 normalisation | denormalisation-and-read-models | all five subtopics | ✅ |
| Hierarchies: adjacency list, recursive CTEs, closure table, materialised path/ltree, nested sets, cycle prevention | 04 schema-patterns | hierarchies-and-trees | all five subtopics | ✅ |
| Polymorphic associations, supertype/subtype, inheritance mappings, PostgreSQL INHERITS | 04 schema-patterns | polymorphic-associations-and-inheritance | all five subtopics | ✅ |
| Soft deletes, archive tables, hard delete and erasure | 04 schema-patterns | soft-deletes-audit-and-history | "Soft delete vs archive table vs hard delete"; "Making soft delete safe" | ✅ |
| Audit logs (trigger-based), end-user attribution | 04 schema-patterns | soft-deletes-audit-and-history | "Audit trails with triggers" | ✅ |
| Temporal/history tables, validity ranges, bitemporal data, event sourcing | 04 schema-patterns | soft-deletes-audit-and-history | "Temporal tables"; "Event sourcing" | ✅ |
| Indexes and composite indexes as a design decision (access patterns, FK indexes, partial/covering/expression, write cost) | 05 physical-design-and-evolution | indexing-for-access-patterns | all six subtopics; index internals and EXPLAIN ANALYZE are linked to the PostgreSQL course module `indexes-and-query-plans` | ✅ |
| Data types for correctness (money, time, text, enums) | 05 physical-design-and-evolution | indexing-for-access-patterns | "Choosing data types for correctness and size" | ✅ |
| Schema migrations, DDL locks and rewrites, zero-downtime changes, expand/contract | 05 physical-design-and-evolution | schema-migrations-and-zero-downtime | all five subtopics | ✅ |
| Multi-tenancy: shared schema, schema/database per tenant, tenant-scoped keys, row-level security | 05 physical-design-and-evolution | multi-tenancy-and-data-store-choices | "Choosing a tenancy model"; "Tenant-safe keys and foreign keys"; "Row-level security as the safety net" | ✅ |
| JSON and JSONB as a modelling choice (vs columns vs EAV) | 05 physical-design-and-evolution | multi-tenancy-and-data-store-choices | "Flexible attributes: columns vs JSONB vs EAV"; JSONB operators are taught in the PostgreSQL course (`json-and-jsonb`) | ✅ |
| SQL vs NoSQL modelling trade-offs (document, key-value, wide-column, graph) | 05 physical-design-and-evolution | multi-tenancy-and-data-store-choices | "Relational, document, key-value, wide-column and graph stores" | ✅ |
| Real-world schema design | all modules | module assignments | 01 event ticketing; 02 harden a schema; 03 legacy spreadsheet; 04 document management; 05 SaaS to production | ✅ |

## Covered by the PostgreSQL course (linked, not repeated)

SQL fundamentals, SELECT/INSERT/UPDATE/DELETE, WHERE, ORDER BY, GROUP BY, HAVING, joins, subqueries, CTEs, window functions, query execution plans and EXPLAIN ANALYZE, transactions, ACID, isolation levels, locks, deadlocks, MVCC, views and stored procedures/triggers syntax, partitioning, replication, backup and recovery, connection pooling and performance tuning. Design lessons reference these where they matter (e.g. lock modes in `schema-migrations-and-zero-downtime`, index internals in `indexing-for-access-patterns`).
