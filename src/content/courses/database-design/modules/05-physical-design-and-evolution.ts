import type { Module } from "@/types/content";
import indexingForAccessPatterns from "../lessons/physical-design-and-evolution/indexing-for-access-patterns";
import schemaMigrationsAndZeroDowntime from "../lessons/physical-design-and-evolution/schema-migrations-and-zero-downtime";
import multiTenancyAndDataStoreChoices from "../lessons/physical-design-and-evolution/multi-tenancy-and-data-store-choices";

const physicalDesignAndEvolution: Module = {
  slug: "physical-design-and-evolution",
  title: "Physical Design, Evolution and Data Store Choices",
  level: "advanced",
  introduction: `A logical model only becomes a working system once it has concrete types, indexes, an isolation strategy and a way to change safely. This module turns models into production schemas: deriving indexes and column types from the application's access patterns (the PostgreSQL course covers index internals and query plans in depth; here the focus is the design decision), evolving a live schema with versioned migrations, lock-aware DDL and expand/contract, and designing for many customers at once with tenant-scoped keys and row-level security. It closes by stepping back to the store itself: when typed columns, JSONB or EAV fit variable attributes, and when a document, key-value, wide-column or graph database is a better home for part of the data.`,
  objectives: [
    "Derive a minimal index set and correct column types from documented access patterns",
    "Plan schema changes that run without downtime, knowing each statement's lock and cost",
    "Design tenant isolation that the database enforces",
    "Choose between columns, JSONB and EAV, and between relational and NoSQL stores, from access patterns and integrity needs",
  ],
  lessons: [indexingForAccessPatterns, schemaMigrationsAndZeroDowntime, multiTenancyAndDataStoreChoices],
  quiz: [
    {
      id: "m5-fk-index",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "PostgreSQL automatically creates an index on the referencing column of a foreign key.",
      answer: false,
      explanation: "Only the referenced side needs (and has) a unique index. The referencing column must be indexed explicitly, otherwise joins from parent to children and ON DELETE checks scan the child table.",
    },
    {
      id: "m5-composite-order",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "The hottest query is `WHERE customer_id = $1 ORDER BY ordered_at DESC LIMIT 20`. Which index serves it best?",
      options: ["(ordered_at, customer_id)", "(customer_id, ordered_at)", "Two single-column indexes", "A GIN index on customer_id"],
      answer: 1,
      explanation: "Equality columns first, then the sort column: the index jumps to one customer's entries and reads them in order, stopping after 20.",
    },
    {
      id: "m5-lock-timeout",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Why should a migration run `SET lock_timeout = '2s'` before `ALTER TABLE orders ADD COLUMN note text`?",
      options: [
        "To make the ALTER itself run faster",
        "So that, if it must wait for its ACCESS EXCLUSIVE lock, it gives up instead of making all later queries queue behind it",
        "Because ADD COLUMN rewrites the table",
        "To allow the ALTER to run inside CREATE INDEX CONCURRENTLY",
      ],
      answer: 1,
      explanation: "The change is metadata-only, but waiting for the lock stalls every query that arrives afterwards. A short lock_timeout fails fast and the migration retries.",
    },
    {
      id: "m5-expand-contract",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the last step of an expand/contract column rename?",
      options: ["Add the new column", "Backfill the new column", "Switch reads to the new column", "Drop the sync trigger and the old column"],
      answer: 3,
      explanation: "Contract happens only after every reader and writer uses the new column; until then both columns stay in sync.",
    },
    {
      id: "m5-rls",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which roles are NOT restricted by a row-level security policy on a table with only `ENABLE ROW LEVEL SECURITY`?",
      options: ["Superusers", "The table owner", "Roles with BYPASSRLS", "A normal role granted SELECT"],
      answers: [0, 1, 2],
      explanation: "Superusers and BYPASSRLS roles always bypass RLS; the owner bypasses it unless FORCE ROW LEVEL SECURITY is set. Normal roles are filtered.",
    },
    {
      id: "m5-store",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Per-category product attributes (screen size for monitors, page count for books) that are displayed but rarely filtered. Best default in PostgreSQL?",
      options: ["One column per possible attribute", "An EAV table", "A JSONB column with a CHECK that it is an object", "A separate document database"],
      answer: 2,
      explanation: "Sparse, variable, mostly displayed attributes fit JSONB; promote any attribute that becomes a common filter to a typed column.",
    },
  ],
  assignment: {
    title: "Take a SaaS schema to production",
    brief: "Use the `multi-tenant-saas` project (or your own schema from earlier modules) and prepare it for production: document its access patterns, derive indexes and types, make tenancy enforceable, add a flexible-attributes feature, and ship one breaking change with zero downtime.",
    requirements: [
      "An access-pattern table (query, frequency, latency target) and the index set derived from it, including foreign-key indexes and at least one partial or covering index",
      "Column types reviewed for money, time, text and enumerations, with CHECK constraints",
      "tenant_id on every tenant-owned table, tenant-scoped composite keys and foreign keys, and RLS policies for a non-owner application role",
      "A custom-fields feature using JSONB with validation and an index for searchable fields",
      "A migration plan for renaming or splitting one column with expand/contract, including lock_timeout, a batched backfill and the contract step",
    ],
    acceptanceCriteria: [
      "Every listed access pattern is served by an index (verified with EXPLAIN in the PostgreSQL course's terms)",
      "A query run as the application role without a tenant filter returns only the current tenant's rows",
      "A child row cannot reference a parent of another tenant",
      "No migration step rewrites a large table or waits indefinitely for an ACCESS EXCLUSIVE lock",
      "Old and new application versions both work during the rename",
    ],
    stretchGoals: ["Partition the largest table by tenant or time and explain the choice", "Write a one-page decision record for moving one workload (sessions, events or search) to a non-relational store, or keeping it in PostgreSQL"],
  },
  summary: [
    "Indexes come from access patterns: index foreign keys, put equality columns before range/sort columns, and use partial, covering and expression indexes deliberately.",
    "Types are constraints: numeric for money, timestamptz for instants, text with CHECKs for bounded strings.",
    "Every DDL statement has a lock and a cost; lock_timeout, NOT VALID + VALIDATE, CONCURRENTLY and batched backfills keep changes online.",
    "Expand/contract makes breaking changes compatible with rolling deploys.",
    "Shared-schema tenancy needs tenant-scoped keys plus RLS; dedicated databases serve tenants with isolation requirements.",
    "Columns for core attributes, JSONB for variable ones; add other stores for concrete access-pattern or scale needs.",
  ],
};

export default physicalDesignAndEvolution;
