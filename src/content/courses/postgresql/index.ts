import type { Course } from "@/types/content";
import databaseFundamentals from "./modules/01-database-fundamentals";
import queryingData from "./modules/02-querying-data";
import typesAndConstraints from "./modules/03-types-and-constraints";
import modifyingData from "./modules/04-modifying-data";
import aggregation from "./modules/05-aggregation";
import joinsSubqueriesCtes from "./modules/06-joins-subqueries-ctes";
import windowFunctions from "./modules/07-window-functions";
import indexesAndQueryPlans from "./modules/08-indexes-and-query-plans";
import transactionsAndConcurrency from "./modules/09-transactions-and-concurrency";
import databaseObjects from "./modules/10-database-objects";
import databaseDesign from "./modules/11-database-design";
import operations from "./modules/12-operations";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "postgresql",
  title: "PostgreSQL and SQL",
  shortTitle: "PostgreSQL",
  icon: "database",
  category: "databases",
  tagline: "SQL from SELECT to window functions, indexes, transactions and MVCC.",
  description: "PostgreSQL is a powerful open-source relational database. This course teaches SQL thoroughly and then explains what Postgres does internally: query planning, indexes, MVCC, locking and replication.",
  prerequisites: ["software-engineering"],
  objectives: [
      "Write correct queries with joins, subqueries, CTEs and window functions",
      "Design tables with appropriate types and constraints",
      "Read EXPLAIN ANALYZE output and choose indexes",
      "Reason about transactions, isolation levels, locks and MVCC",
      "Use JSONB, views, functions, triggers and partitioning",
      "Operate Postgres: backups, replication and connection pooling"
  ],
  introduction: "SQL exercises run against a real PostgreSQL engine compiled to WebAssembly (PGlite) inside your browser, seeded with a sample store dataset. Nothing leaves your machine.",
  applications: ["Transactional application backends","Analytics and reporting","Geospatial and JSON workloads"],
  modules: [
    databaseFundamentals,
    queryingData,
    typesAndConstraints,
    modifyingData,
    aggregation,
    joinsSubqueriesCtes,
    windowFunctions,
    indexesAndQueryPlans,
    transactionsAndConcurrency,
    databaseObjects,
    databaseDesign,
    operations,
  ],
  projects: ["rest-api-app","booking-platform","analytics-dashboard"],
  references: [{"label":"PostgreSQL Documentation","url":"https://www.postgresql.org/docs/current/"}],
};

export default course;
