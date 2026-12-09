import type { Module } from "@/types/content";
import queryCostAndSecurity from "../lessons/production/query-cost-and-security";
import caching from "../lessons/production/caching";
import federationAndSchemaApproaches from "../lessons/production/federation-and-schema-approaches";

const mod: Module = {
  slug: "production",
  title: "Production GraphQL: Security, Caching and Federation",
  level: "advanced",
  introduction: "The earlier modules built a correct, well-designed and efficient GraphQL API. This module makes it survive production traffic. You will bound the work any single operation can trigger (depth, cost and alias limits, persisted queries), cache at the CDN, server, data and client layers without leaking private data, and grow from one server to a federated graph owned by several teams, with the schema checks and observability that make that safe. It also settles the schema-first vs code-first question for TypeScript and NestJS teams.",
  objectives: [
    "Reject expensive or abusive operations before execution using depth, alias and cost analysis",
    "Use trusted documents and APQ for the right purposes",
    "Design a caching strategy across CDN, response, data-layer and normalized client caches",
    "Choose schema-first or code-first and keep the schema contract reviewable",
    "Explain and design a Federation 2 supergraph with entities and reference resolvers",
  ],
  lessons: [queryCostAndSecurity, caching, federationAndSchemaApproaches],
  quiz: [
    {
      id: "m4-layers",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A public blog API is overloaded by a crawler sending `{ posts(first: 500) { comments(first: 500) { author { name } } } }` at a modest request rate. Which control addresses the root cause?",
      options: [
        "A lower requests-per-minute limit",
        "Cost analysis with list multipliers plus a maximum `first`",
        "Disabling introspection",
        "Enabling Automatic Persisted Queries",
      ],
      answer: 1,
      optionNotes: ["Each request is huge; a request count does not measure that.", null, "The crawler already knows the schema; hiding it does not limit cost.", "APQ registers any query, so it does not stop this one."],
      explanation: "The query is shallow but wide (250,000 comments). Cost analysis multiplies by list sizes and rejects it before execution; clamping `first` bounds the worst case.",
    },
    {
      id: "m4-private-cache",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "If one field in a response is hinted `scope: PRIVATE`, the whole response must not be stored in a shared CDN cache.",
      answer: true,
      explanation: "The overall policy takes the most restrictive scope; a single private field makes the response private.",
    },
    {
      id: "m4-trusted",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Your only clients are your own web and iOS apps. Which mechanism guarantees that only operations shipped in those apps can execute?",
      options: ["Automatic Persisted Queries", "Trusted documents (persisted query allowlist)", "GET requests", "A depth limit"],
      answer: 1,
      explanation: "Trusted documents are registered at build time and unknown ids are rejected; APQ registers anything at runtime.",
    },
    {
      id: "m4-federation-batch",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In a federated graph, how does the router fetch `name` for 30 post authors owned by the users subgraph?",
      options: [
        "30 `user(id:)` queries",
        "One `_entities` request with the deduplicated representations",
        "It reads the users database directly",
        "It cannot; cross-subgraph fields are not allowed",
      ],
      answer: 1,
      explanation: "The query plan collects representations `{ __typename: \"User\", id }` and sends them in one `_entities` call; the subgraph's reference resolver (backed by DataLoader) loads them.",
    },
    {
      id: "m4-codefirst-text",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In NestJS's code-first GraphQL setup, which `GraphQLModule` option writes the generated SDL to a file? (option name)",
      accepted: ["autoSchemaFile"],
      explanation: "`autoSchemaFile` makes Nest print the schema built from decorators, so it can be committed and checked.",
    },
    {
      id: "m4-dataloader-shared",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "Creating one DataLoader at module scope and reusing it for all requests is a good way to add cross-request caching.",
      answer: false,
      explanation: "DataLoader's cache has no TTL and no authorization context; it belongs to one request. Use a data-layer cache with TTLs for cross-request caching.",
    },
  ],
  assignment: {
    title: "Harden, cache and federate the blog API",
    brief: "Take the blog GraphQL API from the earlier modules (users, posts, comments, likes) and make it production-ready. Split it into two subgraphs, protect it against expensive operations, and add caching that is fast for anonymous readers and safe for signed-in users. You may use Apollo Server 5 or NestJS 11 with the Apollo driver; any Federation 2 compatible router is fine.",
    requirements: [
      "Split the schema into an `identity` subgraph (User) and a `content` subgraph (Post, Comment) using Federation 2 entities; reference resolvers use per-request DataLoaders",
      "Compose the supergraph locally and serve it through a router",
      "Enforce max depth, max aliases, max tokens and a cost limit with list multipliers; clamp every `first` argument",
      "Support trusted documents for the first-party client, rejecting unknown document ids",
      "Add `@cacheControl` hints so public post pages are cacheable for 5 minutes and any viewer-specific field makes responses private",
      "Serve persisted queries over GET and verify the `Cache-Control` header for a public and a private operation",
      "Add a CI script that prints each subgraph's SDL and fails on breaking changes against the committed version",
    ],
    acceptanceCriteria: [
      "A query fetching posts with their authors' names performs one `_entities` call and one users database query per request",
      "A crafted wide query (e.g. `first: 1000` nested twice) is rejected before any resolver runs, with an error explaining the cost",
      "100 aliased copies of a field are rejected by the alias limit",
      "An unknown document id from the first-party endpoint returns an error and executes nothing",
      "Anonymous `PostPage` responses carry `max-age=300, public`; adding `viewerHasLiked` changes them to `private`",
      "Removing a field or making a non-null output field nullable fails the CI schema check",
    ],
    stretchGoals: [
      "Return the computed cost and remaining budget in `extensions` and enforce a per-API-key cost budget in Redis",
      "Add OpenTelemetry tracing that shows router and subgraph spans for one operation",
      "Implement entity-tag invalidation of a response cache when `updatePost` runs",
    ],
  },
  summary: [
    "GraphQL load is per operation, not per request: limit depth, width (cost with list multipliers), aliases and tokens before execution, and bound runtime with timeouts and cost budgets.",
    "Trusted documents are a security allowlist; APQ is a bandwidth and CDN-caching optimisation.",
    "Caching works in layers: GET + persisted queries for CDNs, cache hints (minimum maxAge, private wins), response caches with tag invalidation, data-layer caches, and normalized client caches.",
    "Schema-first and code-first both work if there is one source of truth, generated types and committed SDL.",
    "Federation 2 lets teams own subgraphs joined through entities and reference resolvers; composition, schema checks and tracing keep the shared graph healthy.",
  ],
};

export default mod;
