import type { Course } from "@/types/content";
import modellingFundamentals from "./modules/01-modelling-fundamentals";
import keysAndConstraints from "./modules/02-keys-and-constraints";
import normalisation from "./modules/03-normalisation";
import schemaPatterns from "./modules/04-schema-patterns";
import physicalDesignAndEvolution from "./modules/05-physical-design-and-evolution";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "database-design",
  title: "Database Design and Data Modelling",
  shortTitle: "Database Design",
  icon: "table",
  category: "databases",
  tagline: "Entities, relationships, normalisation, and designing schemas that last.",
  description: "Database design is the discipline of modelling data so it stays correct, queryable and fast as an application grows.",
  prerequisites: ["postgresql"],
  objectives: [
      "Model entities, attributes and relationships",
      "Normalise to 3NF/BCNF and know when to denormalise",
      "Choose keys and constraints that enforce invariants",
      "Design for common patterns: multi-tenancy, soft deletes, audit logs, hierarchies",
      "Choose between relational, document and key-value stores"
  ],
  introduction: "Design exercises are self-checked against concrete criteria; SQL exercises run on the in-browser PostgreSQL engine.",
  applications: ["Schema design for new products","Refactoring legacy schemas","Data warehouse modelling"],
  modules: [modellingFundamentals, keysAndConstraints, normalisation, schemaPatterns, physicalDesignAndEvolution],
  projects: ["booking-platform","multi-tenant-saas"],
  references: [{"label":"PostgreSQL: Data Definition","url":"https://www.postgresql.org/docs/current/ddl.html"}],
};

export default course;
