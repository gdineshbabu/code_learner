import type { Module } from "@/types/content";
import resolvers from "../lessons/execution-and-performance/resolvers";
import executionAlgorithm from "../lessons/execution-and-performance/execution-algorithm";
import nPlusOneAndDataLoader from "../lessons/execution-and-performance/n-plus-one-and-dataloader";

const mod: Module = {
  slug: "execution-and-performance",
  title: "Resolvers, Execution and DataLoader",
  level: "intermediate",
  introduction: "Module 1 described what clients can ask for. This module is about the server side: how a GraphQL server turns a document into a response. You will write resolvers and build a per-request context, follow the execution algorithm from parsing and validation through field collection, value completion and null propagation, and then fix the performance problem this per-field design creates, the N+1 query pattern, with DataLoader batching and caching. Limiting operation cost, persisted queries and cross-request caching build on these mechanics and are covered in module 4.",
  objectives: [
    "Implement resolvers with the (parent, args, context, info) signature and a per-request context",
    "Trace a request through parse, validate and execute, including serial mutations and null propagation",
    "Predict the shape of partial results and the errors array for a failing field",
    "Detect N+1 query patterns and remove them with request-scoped DataLoaders",
    "Keep loader caches correct after mutations and choose between DataLoader and join-based alternatives",
  ],
  lessons: [resolvers, executionAlgorithm, nPlusOneAndDataLoader],
  quiz: [
    {
      id: "m2-default-resolver",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "`Query.me` returns `{ id: \"u1\", display_name: \"Ada\" }`. The schema has `type User { id: ID! displayName: String }` and no `User` resolvers. What is `data` for `{ me { displayName } }`?",
      options: [
        "`{ me: { displayName: \"Ada\" } }`",
        "`{ me: { displayName: null } }`",
        "`{ me: null }` with an error",
        "A validation error",
      ],
      answer: 1,
      optionNotes: ["The default resolver does not convert snake_case to camelCase.", null, "`displayName` is nullable, so no error is raised.", "The document is valid; the problem is at runtime."],
      explanation: "The default resolver reads `parent.displayName`, which is undefined and completes to `null`. Because the field is nullable there is no error; add a `User.displayName` resolver or map rows in the data layer.",
    },
    {
      id: "m2-null-propagation",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Schema: `type Query { post(id: ID!): Post }`, `type Post { title: String! author: User! }`, `type User { name: String! }`. `User.name` throws for the selected post. What is `data`?",
      options: [
        "`{ post: { title: \"…\", author: { name: null } } }`",
        "`{ post: { title: \"…\", author: null } }`",
        "`{ post: null }`",
        "`null`",
      ],
      answer: 2,
      explanation: "`name` is non-null, so its null propagates to `author`, which is also non-null, so it propagates to `post`, the nearest nullable position. One error with path `[\"post\", \"author\", \"name\"]` is reported.",
    },
    {
      id: "m2-serial",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Fields inside a mutation's payload selection set (below the root mutation field) are also executed serially.",
      answer: false,
      explanation: "Only the root fields of a mutation operation run serially. Nested selections are executed normally, so their resolvers may run concurrently.",
    },
    {
      id: "m2-dataloader-batch",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`Post.author` uses `ctx.loaders.userById.load(post.authorId)`. A query lists 100 posts by 12 distinct authors. How many times does the user batch function run?",
      options: ["Once, with 12 keys", "Once, with 100 keys", "12 times", "100 times"],
      answer: 0,
      explanation: "All 100 `load` calls happen in the same tick; duplicate keys are served from the per-request cache, so one batch with the 12 distinct ids is dispatched.",
    },
    {
      id: "m2-context",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which belong in the per-request GraphQL context?",
      options: ["The authenticated viewer", "New DataLoader instances", "A cache shared by all users with a 10-minute TTL", "Services configured for the viewer"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "A shared cache lives outside the context (for example Redis behind a service); putting it in a per-request object misrepresents its scope.", null],
      explanation: "Context holds request-scoped dependencies. Shared, cross-request caches belong in the data layer and are reached through services or batch functions.",
    },
    {
      id: "m2-batch-order",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "A DataLoader batch function must return an array with the same length and the same ____ as its keys. (one word)",
      accepted: ["order"],
      explanation: "DataLoader matches results to keys by index, so rows from `ANY($1)` must be re-indexed to the key order, with `null` or an `Error` for missing ones.",
    },
  ],
  assignment: {
    title: "Implement and optimise the blog API resolvers",
    brief: "Implement the blog schema you designed in module 1 (users, posts, comments, tags, likes) with Apollo Server 5, GraphQL Yoga or NestJS 11 on PostgreSQL. First write straightforward resolvers, measure the queries a realistic page issues, then remove every N+1 with request-scoped DataLoaders and prove it with a test.",
    requirements: [
      "A resolver map (or code-first resolvers) for `Query`, `Mutation`, `Post`, `Comment` and `User`, with field resolvers only where the default resolver is not enough",
      "A typed per-request context containing the viewer, services and a `createLoaders()` result",
      "`__resolveType` (or `__typename` tags) for the `SearchResult` union and the `Node` interface",
      "A query logger or counter in development that reports the number of SQL statements per operation",
      "Loaders for `userById`, `postById`, `commentsByPostId`, `tagsByPostId` and `likeCountByPostId`, each returning results aligned with keys",
      "Mutations that change users or posts refresh the affected loader entries with `clear`/`prime` before resolving their payload",
    ],
    acceptanceCriteria: [
      "The `PostPage` operation (20 posts with authors, tags, like counts, 10 comments each with authors) runs a constant number of SQL statements (at most one per field per level) regardless of the number of posts",
      "An automated test executes that operation against seeded data and asserts the statement count",
      "A failing non-null field produces partial data with `null` at the nearest nullable parent and one error with the correct `path`",
      "A mutation that updates a post's title and returns `post { title author { name } }` returns the new title in the same request",
      "Two concurrent requests from different viewers never share loader instances (verified by constructing loaders inside the context function)",
    ],
    stretchGoals: [
      "Add OpenTelemetry spans per resolver and per SQL statement and compare traces before and after batching",
      "Replace one loader with a lookahead join for the feed query and compare latency",
      "Generate resolver types with GraphQL Code Generator so parent and args types follow the schema",
    ],
  },
  summary: [
    "Resolvers produce one field each, with `(parent, args, context, info)`; unspecified fields use the default resolver reading `parent[fieldName]`.",
    "Context is built per request and carries the viewer, services and DataLoaders.",
    "Execution parses and validates the document, collects fields, runs query fields in parallel and root mutation fields serially, and completes values against their types.",
    "A null in a non-null position propagates to the nearest nullable parent; errors carry `path` and `locations` and the response may contain partial data.",
    "Per-field resolvers cause N+1 queries; request-scoped DataLoaders batch keys per tick and cache per request, making query count follow depth instead of row count.",
  ],
};

export default mod;
