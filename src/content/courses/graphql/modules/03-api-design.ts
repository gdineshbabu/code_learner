import type { Module } from "@/types/content";
import schemaDesignAndNullability from "../lessons/api-design/schema-design-and-nullability";
import paginationConnections from "../lessons/api-design/pagination-connections";
import errorsAsData from "../lessons/api-design/errors-as-data";
import authenticationAndAuthorization from "../lessons/api-design/authentication-and-authorization";

const mod: Module = {
  slug: "api-design",
  title: "Errors, Pagination and Authorization",
  level: "intermediate",
  introduction: "A GraphQL schema is a long-lived contract with every client that uses it, so its shape matters as much as its speed. This module covers the design conventions that make a schema pleasant to use and safe to change: deliberate nullability, demand-driven types, input and payload types for mutations, global IDs and additive evolution with @deprecated; cursor-based pagination with the Relay connection specification; a clear split between unexpected errors in the errors array and expected failures modelled as data; and authentication and authorization that hold on every path through the graph. Module 4 then covers how to choose between schema-first and code-first and how to split the schema across teams with federation.",
  objectives: [
    "Choose nullability per field and predict its effect on partial results",
    "Design mutations with specific names, single input types and payloads that return changed entities and user errors",
    "Evolve a schema additively, deprecate fields safely and recognise breaking changes",
    "Implement cursor connections with opaque keyset cursors and bounded page sizes",
    "Separate unexpected errors (masked, coded) from expected domain failures (userErrors or result unions)",
    "Authenticate once per request and enforce authorization in the domain layer at type and field level",
  ],
  lessons: [schemaDesignAndNullability, paginationConnections, errorsAsData, authenticationAndAuthorization],
  quiz: [
    {
      id: "m3-nullable-relation",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`Post.author` is backed by a separate users service that sometimes times out. Feed pages list 20 posts. Which declaration keeps one failing author from blanking the whole feed?",
      options: ["`author: User!` on a `posts: [Post!]!` list", "`author: User` (nullable)", "`author: [User!]!`", "Make `posts` return `String`"],
      answer: 1,
      explanation: "With a nullable `author`, a failure becomes `author: null` plus an error for that one post. With `User!` inside `[Post!]!`, the null propagates up through the non-null list and the whole `posts` field (or more) becomes null.",
    },
    {
      id: "m3-breaking",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which schema changes are breaking for existing clients?",
      options: [
        "Adding a new optional argument to a field",
        "Removing a field that clients still query",
        "Changing an output field from `String!` to `String`",
        "Adding a required (non-null, no default) field to an input type",
      ],
      answers: [1, 2, 3],
      optionNotes: ["Optional additions are safe.", null, "Clients that relied on the non-null guarantee may crash on null.", null],
      explanation: "Removals, weakening output guarantees and new required inputs break existing operations or assumptions. Additive, optional changes are safe; deprecate before removing.",
    },
    {
      id: "m3-cursor",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why do connection cursors usually encode keyset values (such as `created_at` and `id`) rather than an offset?",
      options: [
        "Offsets cannot be base64-encoded",
        "Keyset cursors stay stable when rows are inserted or deleted and let the database seek with an index",
        "The Relay specification forbids offsets",
        "Keyset cursors make totalCount free",
      ],
      answer: 1,
      explanation: "An offset shifts when rows are added or removed (causing duplicates or gaps) and forces the database to skip rows. A keyset cursor resumes after a known row using an index. The spec only requires cursors to be opaque strings.",
    },
    {
      id: "m3-errors-as-data",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`createPost` can fail because the slug is already taken. How should the client learn about it?",
      options: [
        "HTTP 409 status",
        "A top-level error with a generic message",
        "A typed `userErrors` entry (or a result-union member) in the mutation payload",
        "Returning `null` for the payload without explanation",
      ],
      answer: 2,
      explanation: "An expected, user-fixable failure is part of the domain, so model it in the schema where clients get types and fields (like `field: [\"slug\"]`). The errors array is for unexpected failures.",
    },
    {
      id: "m3-authz-path",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "Checking draft visibility only in the `Query.post` resolver is enough, because that is how clients fetch a single post.",
      answer: false,
      explanation: "The same post is reachable through `node(id:)`, `User.posts`, `Comment.post`, search and mutation payloads. Authorization must live in the domain layer (or loaders) that every path uses.",
    },
    {
      id: "m3-masking",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which key of a GraphQL error object is the conventional place for a machine-readable `code` such as `UNAUTHENTICATED`?",
      accepted: ["extensions", "extensions.code"],
      explanation: "The spec reserves `extensions` on each error for implementation-specific data; servers put `code` (and other details) there.",
    },
  ],
  assignment: {
    title: "Redesign the blog API contract",
    brief: "Refine the blog API from modules 1 and 2 into a schema you would be comfortable publishing to third-party clients. Revisit nullability, reshape mutations, paginate every unbounded list, introduce an error strategy and enforce authorization consistently. Deliver the updated SDL, the resolver changes and a short design note explaining each decision.",
    requirements: [
      "Every field's nullability is deliberate; relations backed by other services are nullable, and lists are `[T!]!` unless there is a reason not to be",
      "Mutations are specific (`publishPost`, not `updatePost(status:)`), take one `input` argument and return a payload with the changed entity and `userErrors`",
      "Every unbounded list (`posts`, `User.posts`, `Post.comments`) is a Relay connection with opaque keyset cursors, a default page size and a maximum of 100",
      "Unexpected errors are masked in production and carry `extensions.code`; authentication and authorization failures use `UNAUTHENTICATED` and `FORBIDDEN`",
      "The viewer is authenticated once in the context factory; draft visibility and email privacy are enforced in services used by every resolver and loader",
      "A renamed field is introduced next to the old one, which is marked `@deprecated(reason: ...)`",
    ],
    acceptanceCriteria: [
      "Paginating through 250 seeded comments with `first: 100` and `after` returns every comment exactly once while new comments are inserted concurrently",
      "Requesting `first: 1000` is rejected or clamped to 100",
      "Creating a post with a duplicate slug returns `userErrors: [{ field: [\"input\", \"slug\"], code: \"SLUG_TAKEN\" }]` and no top-level error",
      "A thrown database error appears to clients as a masked message with `extensions.code: \"INTERNAL_SERVER_ERROR\"` while the original is logged",
      "A draft post cannot be read by another user via `post`, `node`, `User.posts` or search",
      "A schema diff (for example with `graphql-inspector` or graphql-js `findBreakingChanges`) against the module 1 schema lists only intended breaking changes, each documented in the design note",
    ],
    stretchGoals: [
      "Return a result union (`CreatePostResult = CreatePostSuccess | SlugTaken | ValidationFailed`) for one mutation and compare the client code with the userErrors approach",
      "Implement `Query.node(id:)` with global IDs and verify authorization runs for every type it can return",
      "Expose `totalCount` only where it is cheap and document why",
    ],
  },
  summary: [
    "Nullability trades guarantees for resilience: non-null where the value always exists, nullable where it can fail or be hidden.",
    "Design from client use cases: specific mutations with input and payload types, global IDs, and additive evolution with @deprecated instead of versions.",
    "Cursor connections (edges, node, cursor, pageInfo) with opaque keyset cursors give stable, index-friendly pagination; always cap page sizes.",
    "The errors array is for unexpected failures (masked, with extensions.code); expected failures are data in payloads or result unions.",
    "Authenticate once into the context and authorize in the domain layer so every path through the graph enforces the same rules.",
  ],
};

export default mod;
