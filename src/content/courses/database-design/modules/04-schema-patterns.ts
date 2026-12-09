import type { Module } from "@/types/content";
import hierarchiesAndTrees from "../lessons/schema-patterns/hierarchies-and-trees";
import polymorphicAssociationsAndInheritance from "../lessons/schema-patterns/polymorphic-associations-and-inheritance";
import softDeletesAuditAndHistory from "../lessons/schema-patterns/soft-deletes-audit-and-history";

const schemaPatterns: Module = {
  slug: "schema-patterns",
  title: "Schema Patterns",
  level: "advanced",
  introduction: `Some modelling problems come up in almost every product, and each has a small set of well-understood relational solutions with known trade-offs. This module covers three families of them: **trees and hierarchies** (categories, org charts, folders, threaded comments) with adjacency lists, closure tables, materialised paths and nested sets; **polymorphism** ("a comment belongs to a post, a photo or an order", "a payment is a card payment or a bank transfer") with exclusive arcs, shared supertypes and the three inheritance mappings; and **remembering the past** with soft deletes, archive tables, trigger-based audit logs and temporal tables with validity ranges. Throughout, the goal is the same as in Modules 2 and 3: keep the database able to enforce the rules, rather than trusting every piece of application code to remember them.`,
  objectives: [
    "Store and query hierarchies with the encoding that fits the read/write mix, and prevent cycles",
    "Model polymorphic associations and subtypes without giving up foreign keys",
    "Choose between soft delete, archive tables and hard delete, and implement each safely",
    "Record who changed what with audit triggers, and answer point-in-time questions with temporal tables",
  ],
  lessons: [hierarchiesAndTrees, polymorphicAssociationsAndInheritance, softDeletesAuditAndHistory],
  quiz: [
    {
      id: "m4-tree-encoding",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A comment system has deep threads that change constantly (new replies every second) and needs \"load the whole thread\". Which encoding is the best default?",
      options: ["Nested sets", "Adjacency list (`parent_id`) plus `post_id` on every comment", "A materialised path rebuilt nightly", "One table per depth level"],
      answer: 1,
      optionNotes: ["Every insert renumbers a large part of the tree.", null, "A nightly rebuild leaves new replies without a path all day.", "Depth is unbounded and queries become unions."],
      explanation: "Adjacency lists make inserts one-row writes; carrying `post_id` lets the whole thread load with one indexed query, and the tree is assembled in memory.",
    },
    {
      id: "m4-poly-fk",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A `(commentable_type, commentable_id)` pair can be protected by a foreign key as long as all target tables use integer ids.",
      answer: false,
      explanation: "A foreign key references exactly one table. A column whose values point into several tables cannot be an FK; use an exclusive arc (one nullable FK per target plus a `num_nonnulls` CHECK) or a shared supertype.",
    },
    {
      id: "m4-soft-delete-unique",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After adding `deleted_at` to `users`, a deleted user cannot sign up again with the same email. What is missing?",
      options: ["An index on deleted_at", "A partial unique index on email `WHERE deleted_at IS NULL` replacing the plain UNIQUE", "A trigger that deletes old rows", "A CHECK on deleted_at"],
      answer: 1,
      explanation: "Uniqueness should apply only to live rows; a partial unique index expresses exactly that.",
    },
    {
      id: "m4-temporal",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "What guarantees that a price-history table never holds two prices for the same product on the same day in PostgreSQL 17?",
      options: ["UNIQUE (product_id, valid_from)", "An exclusion constraint `EXCLUDE USING gist (product_id WITH =, valid WITH &&)`", "A CHECK constraint on the range", "A BEFORE INSERT trigger without locking"],
      answer: 1,
      optionNotes: ["Two periods can start on different days and still overlap.", null, "CHECK constraints see one row at a time.", "Without locking, two concurrent inserts can both pass the check."],
      explanation: "An exclusion constraint compares each new row with existing rows through an index, including concurrent inserts, and rejects overlapping periods for the same product.",
    },
    {
      id: "m4-audit",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are advantages of writing audit records with triggers rather than in application code?",
      options: ["Changes from scripts, migrations and other services are captured", "The audit row commits or rolls back with the change", "Audit tables no longer need retention", "The end user is recorded automatically without any application help"],
      answers: [0, 1],
      explanation: "Triggers see every writer and run in the same transaction. Retention still needs planning, and the end user must be passed by the application (e.g. `SET LOCAL app.user_id`).",
    },
  ],
  assignment: {
    title: "Add hierarchies, polymorphism and history to a document-management schema",
    brief: "Extend a document-management product: folders nest to any depth, comments can be attached to a folder, a document or a document version, documents are either uploaded files or online editor documents with different attributes, deleted folders go to a 30-day trash, and every permission change must be auditable. Design and implement the schema in PostgreSQL 17 with sample data and the key queries.",
    requirements: [
      "Folders with an adjacency list plus a derived structure (closure table or ltree path) and a cycle-safe move operation",
      "Comments targeting folder, document or version with real foreign keys (exclusive arc or shared supertype)",
      "Uploaded vs editor documents modelled with single-table or class-table inheritance, with a justification",
      "Trash for folders with restore and purge, using partial unique indexes for names that must be unique among live folders",
      "An audit trigger on the permissions table capturing old/new values, time and end user",
    ],
    acceptanceCriteria: [
      "Moving a folder under one of its own descendants is rejected by the database",
      "A comment cannot reference a missing document or two targets at once",
      "A trashed folder's name can be reused in the same parent, and restore fails clearly if the name is taken",
      "Rolling back a permission change leaves no audit row; committed changes record the end user",
      "Breadcrumb and subtree queries run without recursion on the derived structure",
    ],
    stretchGoals: ["Add a validity-period table for document retention policies with an exclusion constraint", "Expose live-only views and an RLS policy that hides trashed folders from the application role"],
  },
  summary: [
    "Adjacency lists are the default for trees; closure tables and paths speed up reads at the cost of writes; nested sets suit only read-mostly trees.",
    "Foreign keys do not prevent cycles: validate moves and protect recursive queries.",
    "Polymorphic `(type, id)` pairs cannot be FKs; use exclusive arcs or a shared supertype, and pick an inheritance mapping per subtype family.",
    "Soft delete needs partial unique indexes, a live-rows view and a purge plan; archive tables and hard delete fit other needs.",
    "Audit logs belong in triggers inside the same transaction; temporal tables use ranges with exclusion constraints for point-in-time queries.",
  ],
};

export default schemaPatterns;
