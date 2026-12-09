# PostgreSQL course: curriculum coverage

Source: `task.md`, "COURSE 08: Database and PostgreSQL". Every bullet maps to the module and lesson
that teaches it (subtopic in parentheses where useful).

## Modules and lessons

| # | Module | Lessons |
|---|---|---|
| 01 | `database-fundamentals` | `relational-databases`, `sql-fundamentals` |
| 02 | `querying-data` | `select-and-where`, `sorting-limiting-and-expressions` |
| 03 | `types-and-constraints` | `data-types`, `constraints-and-keys` |
| 04 | `modifying-data` | `insert-and-upsert`, `update-delete-merge` |
| 05 | `aggregation` | `aggregates-and-group-by`, `having-and-grouping-sets` |
| 06 | `joins-subqueries-ctes` | `joins`, `subqueries`, `ctes-and-recursive-ctes` |
| 07 | `window-functions` | `ranking-and-partitions`, `frames-and-offset-functions` |
| 08 | `indexes-and-query-plans` | `indexes-and-btrees`, `explain-analyze`, `performance-optimization` |
| 09 | `transactions-and-concurrency` | `transactions-and-acid`, `isolation-levels-and-mvcc`, `locks-and-deadlocks` |
| 10 | `database-objects` | `views-and-materialized-views`, `functions-procedures-triggers`, `json-and-jsonb` |
| 11 | `database-design` | `normalization-and-denormalization`, `real-world-schema-design` |
| 12 | `operations` | `connection-pooling`, `partitioning`, `replication-and-high-availability`, `backup-and-recovery` |

30 lessons in total.

## Curriculum bullets

| Bullet | Module | Lesson | Status |
|---|---|---|---|
| Database fundamentals | 01 | `relational-databases` (Tables, rows, columns and schemas; OLTP vs OLAP) | ✅ |
| Relational databases | 01 | `relational-databases` (Keys; relational vs non-relational; Where PostgreSQL fits) | ✅ |
| SQL fundamentals | 01 | `sql-fundamentals` (Statement families; Logical query processing order; psql) | ✅ |
| Data types | 03 | `data-types` | ✅ |
| Constraints | 03 | `constraints-and-keys` (NOT NULL and DEFAULT; Adding constraints safely) | ✅ |
| Primary keys | 03 | `constraints-and-keys` (Primary keys: surrogate, natural and composite) | ✅ |
| Foreign keys | 03 | `constraints-and-keys` (Foreign keys and referential actions) | ✅ |
| Unique constraints | 03 | `constraints-and-keys` (UNIQUE constraints and NULLs) | ✅ |
| Check constraints | 03 | `constraints-and-keys` (CHECK constraints) | ✅ |
| SELECT | 02 | `select-and-where` (Projection) | ✅ |
| INSERT | 04 | `insert-and-upsert` | ✅ |
| UPDATE | 04 | `update-delete-merge` (UPDATE with expressions; UPDATE … FROM) | ✅ |
| DELETE | 04 | `update-delete-merge` (DELETE, cascades and TRUNCATE) | ✅ |
| WHERE | 02 | `select-and-where` (operators; BETWEEN, IN, LIKE; NULL and three-valued logic) | ✅ |
| ORDER BY | 02 | `sorting-limiting-and-expressions` (Multi-key ordering; Keyset pagination) | ✅ |
| GROUP BY | 05 | `aggregates-and-group-by` | ✅ |
| HAVING | 05 | `having-and-grouping-sets` (HAVING vs WHERE) | ✅ |
| Joins | 06 | `joins` | ✅ |
| Subqueries | 06 | `subqueries` | ✅ |
| CTEs | 06 | `ctes-and-recursive-ctes` (WITH; Materialization; Data-modifying CTEs) | ✅ |
| Recursive CTEs | 06 | `ctes-and-recursive-ctes` (WITH RECURSIVE; Cycles and termination) | ✅ |
| Window functions | 07 | `ranking-and-partitions`, `frames-and-offset-functions` | ✅ |
| Indexes | 08 | `indexes-and-btrees` | ✅ |
| Composite indexes | 08 | `indexes-and-btrees` (Composite indexes and the leftmost-prefix rule) | ✅ |
| Query execution plans | 08 | `explain-analyze` (Scan nodes; Join nodes) | ✅ |
| EXPLAIN ANALYZE | 08 | `explain-analyze` (Estimates vs actuals; EXPLAIN options) | ✅ |
| Normalization | 11 | `normalization-and-denormalization` (Functional dependencies; 1NF, 2NF and 3NF) | ✅ |
| Denormalization | 11 | `normalization-and-denormalization` (Denormalization techniques) | ✅ |
| Transactions | 09 | `transactions-and-acid` | ✅ |
| ACID | 09 | `transactions-and-acid` (The four ACID properties in PostgreSQL) | ✅ |
| Isolation levels | 09 | `isolation-levels-and-mvcc` (The anomalies; Isolation levels; Retrying serialization failures) | ✅ |
| Locks | 09 | `locks-and-deadlocks` (Row-level lock modes; Table-level locks; Advisory locks) | ✅ |
| Deadlocks | 09 | `locks-and-deadlocks` (Deadlocks: cause, detection, prevention) | ✅ |
| MVCC | 09 | `isolation-levels-and-mvcc` (MVCC: xmin, xmax; VACUUM, HOT updates and wraparound) | ✅ |
| Views | 10 | `views-and-materialized-views` | ✅ |
| Materialized views | 10 | `views-and-materialized-views` (Materialized views, refresh and CONCURRENTLY) | ✅ |
| Stored procedures | 10 | `functions-procedures-triggers` (SQL functions; PL/pgSQL; Stored procedures, CALL and DO) | ✅ |
| Triggers | 10 | `functions-procedures-triggers` (Triggers; Trigger pitfalls) | ✅ |
| JSON and JSONB | 10 | `json-and-jsonb` | ✅ |
| Partitioning | 12 | `partitioning` | ✅ |
| Replication | 12 | `replication-and-high-availability` | ✅ |
| Backup and recovery | 12 | `backup-and-recovery` | ✅ |
| Connection pooling | 12 | `connection-pooling` | ✅ |
| PostgreSQL performance optimization | 08 | `performance-optimization` (Sargable predicates; Statistics and autovacuum; N+1; Configuration) | ✅ |
| Database design | 11 | `real-world-schema-design` (Relationships and cardinality; Identifiers; Value domains) | ✅ |
| Real-world schema design | 11 | `real-world-schema-design` (Audit columns and soft deletes; Multi-tenancy; Zero-downtime migrations) | ✅ |
| Interactive SQL environment with a safe local dataset | all | Runnable SQL examples and graded SQL exercises run on PGlite in the browser against `src/lib/code-execution/sql-seed.ts` | ✅ |
