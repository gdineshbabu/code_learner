import type { Module } from "@/types/content";
import graphqlFundamentals from "../lessons/schema-and-operations/graphql-fundamentals";
import sdlAndTypeSystem from "../lessons/schema-and-operations/sdl-and-type-system";
import queriesVariablesFragments from "../lessons/schema-and-operations/queries-variables-fragments";
import mutationsAndSubscriptions from "../lessons/schema-and-operations/mutations-and-subscriptions";

const mod: Module = {
  slug: "schema-and-operations",
  title: "Schemas and Operations",
  level: "beginner",
  introduction: "This module teaches the GraphQL language from both sides of the wire. You start with what GraphQL is and how a request travels over HTTP, then learn to describe an API with the Schema Definition Language and its type system, and finally write the three kinds of operations clients send: queries (with arguments, aliases, variables, fragments and directives), mutations and subscriptions. Later modules build on this to explain how servers execute operations and how to design and run schemas in production.",
  objectives: [
    "Explain the GraphQL request lifecycle and compare GraphQL with REST",
    "Model a domain in SDL with scalars, objects, enums, inputs, interfaces, unions and correct nullability",
    "Write reusable, variable-driven queries with fragments, aliases and @include/@skip",
    "Write mutations and subscriptions and explain their execution semantics and transports",
  ],
  lessons: [graphqlFundamentals, sdlAndTypeSystem, queriesVariablesFragments, mutationsAndSubscriptions],
  quiz: [
    {
      id: "m1-shape",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which statement best describes the shape of a successful GraphQL response?",
      options: [
        "It is always the full object stored in the database",
        "It mirrors the selection set of the operation, keyed by response keys",
        "It is an array of rows",
        "It depends on the HTTP method used",
      ],
      answer: 1,
      explanation: "The `data` tree has exactly the fields that were selected, under their aliases or names.",
    },
    {
      id: "m1-nonnull",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Which type guarantees a list is always present and never contains null items, but may be empty?",
      options: ["[Post]", "[Post!]", "[Post]!", "[Post!]!"],
      answer: 3,
      explanation: "The inner `!` forbids null items; the outer `!` forbids a null list. Empty lists are allowed by every variant.",
    },
    {
      id: "m1-input-vs-type",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An `input` type may contain fields whose type is an `interface`.",
      answer: false,
      explanation: "Input objects can contain only scalars, enums, lists and other input objects.",
    },
    {
      id: "m1-variables-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A mobile client builds a new query string for every search term by interpolating it. Which problem is NOT caused by this?",
      options: [
        "The server cannot reuse cached parse/validation results",
        "Persisted queries become impossible",
        "Possible query injection through unescaped input",
        "Mutations start running in parallel",
      ],
      answer: 3,
      explanation: "String interpolation hurts caching, persisted queries and safety, but has nothing to do with mutation execution order.",
    },
    {
      id: "m1-union-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`search` returns `[SearchResult!]!` where `union SearchResult = Post | User`. The query is `{ search(term: \"ql\") { __typename ... on Post { title } } }` and the results are one Post and one User. What is `data.search`?",
      options: [
        "`[{ __typename: \"Post\", title: \"…\" }, { __typename: \"User\" }]`",
        "`[{ __typename: \"Post\", title: \"…\" }]`",
        "`[{ title: \"…\" }, { title: null }]`",
        "A validation error",
      ],
      answer: 0,
      explanation: "The User still appears; the inline fragment does not match it, so only `__typename` is selected for that item.",
    },
    {
      id: "m1-mutation-tx",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "If the second of two root mutation fields fails, the first field's write is automatically rolled back.",
      answer: false,
      explanation: "Root mutation fields execute serially but not transactionally. Use one mutation with a database transaction for atomic changes.",
    },
    {
      id: "m1-transport",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are common transports for GraphQL subscriptions in the JavaScript ecosystem?",
      options: ["WebSocket with the graphql-ws protocol", "Server-Sent Events", "SMTP", "gRPC streaming as defined by the GraphQL spec"],
      answers: [0, 1],
      optionNotes: [null, null, "SMTP is email.", "The GraphQL spec defines no transport at all."],
      explanation: "graphql-ws over WebSockets and SSE (graphql-sse, Yoga's default) are the standard choices; the spec itself is transport-agnostic.",
    },
  ],
  assignment: {
    title: "Design the schema and client operations for a blog API",
    brief: "Write the SDL for a blog platform (users, posts, comments, tags) and the client operations its web app needs. This schema is the foundation you will implement resolvers for in module 2 and refine for pagination, errors and auth in module 3.",
    requirements: [
      "SDL with `Query`, `Mutation` and `Subscription`, at least one enum, one input type per mutation, one interface (`Node`) and one union (`SearchResult`)",
      "A `DateTime` custom scalar documented with `@specifiedBy`, and at least one `@deprecated` field with a reason",
      "Deliberate nullability: every field's `!` (or its absence) justified in a short comment or description",
      "Client operations: a `PostPage` query using variables and at least two named fragments, a `Search` query using inline fragments and `@include`, an `AddComment` mutation and a `CommentAdded` subscription",
      "Every operation is named and uses variables for all dynamic values",
    ],
    acceptanceCriteria: [
      "The SDL parses and validates (for example with `graphql`'s `buildSchema` or an IDE plugin) without errors",
      "Every client operation validates against the schema (no unused fragments or variables, no conflicting fields)",
      "Mutations return payload types that include the changed entity with its `id`",
      "The subscription selects exactly one root field and takes the post id as an argument",
    ],
    stretchGoals: [
      "Add an `@oneOf` input for looking posts up by id or slug",
      "Generate TypeScript types for your operations with GraphQL Code Generator",
    ],
  },
  summary: [
    "GraphQL requests are parsed, validated and executed against a typed schema; responses mirror the query and may contain partial data plus errors.",
    "The type system combines named types (scalars, objects, interfaces, unions, enums, inputs) with list and non-null wrappers.",
    "Queries use arguments, aliases, typed variables, fragments and @include/@skip; validation rejects inconsistent documents before execution.",
    "Mutations run root fields serially and should use input/payload types; subscriptions stream results for events over graphql-ws or SSE.",
  ],
};

export default mod;
