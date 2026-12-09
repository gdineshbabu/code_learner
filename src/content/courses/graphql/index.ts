import type { Course } from "@/types/content";
import m01 from "./modules/01-schema-and-operations";
import m02 from "./modules/02-execution-and-performance";
import m03 from "./modules/03-api-design";
import m04 from "./modules/04-production";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "graphql",
  title: "GraphQL: Schemas, Resolvers and Performance",
  shortTitle: "GraphQL",
  icon: "share-2",
  category: "backend",
  tagline: "Schema design, queries, mutations, resolvers, N+1 and DataLoader.",
  description: "GraphQL is a query language and runtime for APIs where clients ask for exactly the data they need. It shifts complexity from the client to a typed schema and resolver layer.",
  prerequisites: ["javascript","rest-apis"],
  objectives: [
      "Design GraphQL schemas with types, inputs, enums and interfaces",
      "Write queries, mutations, fragments and variables",
      "Implement resolvers and understand execution order",
      "Solve N+1 with batching (DataLoader)",
      "Secure and scale GraphQL APIs"
  ],
  introduction: "Runnable examples include a tiny resolver executor so you can watch resolution order and batching without a server.",
  applications: ["Aggregating multiple backends","Mobile clients with varied data needs","Public APIs with flexible queries"],
  modules: [m01, m02, m03, m04],
  projects: ["blog-platform"],
  references: [{"label":"GraphQL Learn","url":"https://graphql.org/learn/"},{"label":"GraphQL Specification","url":"https://spec.graphql.org/"}],
};

export default course;
