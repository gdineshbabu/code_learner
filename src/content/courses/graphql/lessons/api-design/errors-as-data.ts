import type { Lesson } from "@/types/content";

const errorsAsData: Lesson = {
  slug: "errors-as-data",
  title: "Error Handling and Errors as Data",
  level: "intermediate",
  minutes: 45,
  summary: "Read and produce the GraphQL errors array, classify errors with extensions.code, mask unexpected failures in production, and model expected failures as data with payload userErrors or result unions.",
  objectives: [
    "Describe the shape of a GraphQL error and how partial data works",
    "Classify errors with machine-readable extensions codes",
    "Mask internal errors in production while keeping them observable",
    "Choose between top-level errors, userErrors payloads and result unions",
    "Write client code that handles each kind of error",
  ],
  keyConcepts: ["errors array", "locations and path", "extensions.code", "Partial data", "Error masking", "userErrors", "Result union", "Expected vs unexpected errors"],

  what: `A GraphQL response has up to three top-level keys: \`data\`, \`errors\` and \`extensions\`. When something goes wrong, the server adds an entry to the **errors array**. Each entry has a \`message\`, usually \`locations\` (line and column in the operation) and \`path\` (which response field failed), and optionally \`extensions\`, a free-form map where servers put a machine-readable \`code\` and other details.

Because fields are resolved independently, a response can contain **both** data and errors: this is **partial data**.

Not every failure belongs in that array, though. **Errors as data** is the design pattern of modelling *expected* failures (validation failed, title already taken, post not found) as part of the schema, either as a \`userErrors\` list on a mutation payload or as a **union** of success and error types, so clients see them as typed results instead of strings.`,

  why: `REST APIs signal failure with status codes. GraphQL over HTTP usually returns **200 OK** for any response that executed (the GraphQL-over-HTTP spec allows \`application/graphql-response+json\` to use 4xx/5xx only when there is no \`data\`), so clients cannot rely on the status code. Without a clear error strategy:

- Clients parse English \`message\` strings to decide what to show, and break when wording changes.
- Stack traces and SQL errors leak to the public in \`message\`.
- A form submission with an invalid title becomes indistinguishable from a database outage.
- Partial failures go unnoticed because the client only checks \`data\`.

A consistent approach (codes in \`extensions\`, masked internals, expected failures as typed data) makes errors as reliable as the rest of the schema.`,

  how: `Errors come from three phases:

1. **Request errors** happen before execution: syntax errors, validation errors (unknown field, wrong variable type) or a missing operation. There is no \`data\` key at all.
2. **Field errors** happen during execution when a resolver throws or a non-null field yields null. The field becomes \`null\` (propagating to the nearest nullable parent), an error with a \`path\` is added, and everything else still resolves.
3. **Domain outcomes** are not errors to the executor at all: your resolver *returns* an object describing the problem (\`ValidationError\`, \`userErrors: [...]\`), which the client selects like any other data.

Servers turn thrown exceptions into error entries through a formatting hook (Apollo Server's \`formatError\`, GraphQL Yoga's error masking, NestJS's \`formatError\` option on \`GraphQLModule\`). That hook is where you attach \`extensions.code\`, log the original error with its stack, and replace unexpected messages with a generic one.`,

  subtopics: [
    {
      title: "Anatomy of the errors array and partial data",
      body: `The spec requires \`message\`; \`locations\` and \`path\` are included when they can be determined; \`extensions\` is reserved for implementers. Path segments are field names (or aliases) and list indexes, so \`["post", "comments", 1, "author"]\` points at exactly one value.

If the error occurred during execution, \`data\` is present (possibly \`null\` if the null bubbled to the root). If it occurred before execution, \`data\` is absent. A robust client therefore checks both: render what it got, and handle each error by path.

Field errors in nullable fields are the mechanism that gives GraphQL **resilience**: a broken recommendations service costs one widget, not the page (see *Schema design, nullability and evolution*).`,
      code: {
        language: "json",
        code: `{
  "data": {
    "post": {
      "title": "Hello GraphQL",
      "author": null
    }
  },
  "errors": [
    {
      "message": "Users service unavailable",
      "locations": [{ "line": 4, "column": 5 }],
      "path": ["post", "author"],
      "extensions": { "code": "SERVICE_UNAVAILABLE" }
    }
  ]
}`,
      },
    },
    {
      title: "Error codes in extensions",
      body: `Messages are for humans; \`extensions.code\` is for programs. Apollo Server 4+ uses these built-in codes, which many other servers and clients copy:

| Code | Meaning |
|---|---|
| \`GRAPHQL_PARSE_FAILED\` | Syntax error in the document |
| \`GRAPHQL_VALIDATION_FAILED\` | Document is invalid against the schema |
| \`BAD_USER_INPUT\` | Argument or variable value is invalid |
| \`PERSISTED_QUERY_NOT_FOUND\` | Automatic persisted query hash unknown (module 4) |
| \`OPERATION_RESOLUTION_FAILURE\` | Operation could not be determined |
| \`INTERNAL_SERVER_ERROR\` | Default for anything unclassified |

\`UNAUTHENTICATED\` and \`FORBIDDEN\` are conventions you throw yourself (Apollo Server 4 removed the \`AuthenticationError\` classes; you create a \`GraphQLError\` with the code). Keep the list short, document it, and add structured fields (\`field\`, \`retryAfter\`) rather than encoding details in the message.`,
      code: {
        language: "typescript",
        code: `import { GraphQLError } from "graphql";

throw new GraphQLError("You must be signed in to comment.", {
  extensions: { code: "UNAUTHENTICATED" },
});

throw new GraphQLError("first must be between 1 and 100.", {
  extensions: { code: "BAD_USER_INPUT", argumentName: "first" },
});`,
      },
    },
    {
      title: "Masking unexpected errors in production",
      body: `Anything you did not deliberately create as a client-safe error (a \`TypeError\`, a database driver error, a timeout) may contain internals: SQL, hostnames, stack traces. In production:

- Replace the message with a generic one (\`"Internal server error"\`) and set \`code: "INTERNAL_SERVER_ERROR"\`.
- Remove \`extensions.stacktrace\` (Apollo Server includes it only when \`includeStacktraceInErrorResponses\` is true, which defaults to true unless \`NODE_ENV\` is \`production\` or \`test\`).
- Log the original error with a request ID and include that ID in \`extensions\` so support can correlate reports.

GraphQL Yoga masks unexpected errors by default; Apollo Server and NestJS let you do it in \`formatError(formattedError, error)\`. The rule: **errors you throw on purpose are safe to show; everything else is masked.**`,
    },
    {
      title: "Errors as data: userErrors payloads",
      body: `Expected, user-actionable failures (invalid input, business rule violations) are part of the mutation's contract, so model them in the schema. The simplest pattern, popularised by Shopify's API, adds a \`userErrors\` list to each mutation payload:

- \`field\`: the input path the error relates to (\`["input", "title"]\`), so forms can highlight it.
- \`message\`: a human-readable, translated message.
- \`code\`: an enum, so clients can branch reliably.

The mutation returns normally with \`post: null\` and a non-empty \`userErrors\`. No entry is added to the top-level \`errors\`, which stays reserved for exceptional failures. The downside: nothing forces clients to select \`userErrors\`, and success and failure fields coexist on one type.`,
      code: {
        language: "graphql",
        code: `enum CreatePostErrorCode { TITLE_EMPTY TITLE_TAKEN TITLE_TOO_LONG }

type UserError {
  field: [String!]
  message: String!
  code: CreatePostErrorCode!
}

type CreatePostPayload {
  post: Post
  userErrors: [UserError!]!
}`,
      },
    },
    {
      title: "Errors as data: result unions",
      body: `A stricter variant returns a **union** of the success type and each error type. Clients must use inline fragments to read the result, and the \`__typename\` tells them which case occurred, so error handling becomes as type-safe as success handling. Generated TypeScript types turn the union into a discriminated union.

Defining an \`Error\` interface that all error types implement lets clients select \`... on Error { message }\` as a fallback, so adding a new error type later does not leave old clients with an empty object.

Rule of thumb for choosing: **top-level errors** for exceptional, non-actionable failures (outages, bugs, authentication at the request level); **userErrors** or **unions** for outcomes the UI must handle. Pick one of the two data patterns and apply it consistently.`,
      code: {
        language: "graphql",
        code: `interface Error { message: String! }

type CreatePostSuccess { post: Post! }
type ValidationError implements Error { message: String! field: String! }
type TitleTakenError implements Error { message: String! existingPost: Post! }

union CreatePostResult = CreatePostSuccess | ValidationError | TitleTakenError

type Mutation {
  createPost(input: CreatePostInput!): CreatePostResult!
}

mutation NewPost($input: CreatePostInput!) {
  createPost(input: $input) {
    __typename
    ... on CreatePostSuccess { post { id title } }
    ... on ValidationError { field }
    ... on TitleTakenError { existingPost { id } }
    ... on Error { message }
  }
}`,
      },
    },
  ],

  syntax: {
    body: "Throwing a classified error and masking unexpected ones in Apollo Server 4/5 (the same `formatError` hook exists on NestJS's `GraphQLModule.forRoot`).",
    code: {
      language: "typescript",
      code: `import { ApolloServer } from "@apollo/server";
import { GraphQLError, type GraphQLFormattedError } from "graphql";

const SAFE_CODES = new Set(["BAD_USER_INPUT", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND",
  "GRAPHQL_PARSE_FAILED", "GRAPHQL_VALIDATION_FAILED", "PERSISTED_QUERY_NOT_FOUND"]);

const server = new ApolloServer({
  typeDefs,
  resolvers,
  includeStacktraceInErrorResponses: false,
  formatError(formatted: GraphQLFormattedError, error: unknown) {
    const code = formatted.extensions?.code as string | undefined;
    if (code && SAFE_CODES.has(code)) return formatted;
    logger.error({ err: error, path: formatted.path }, "unexpected GraphQL error");
    return { message: "Internal server error", path: formatted.path,
      extensions: { code: "INTERNAL_SERVER_ERROR" } };
  },
});`,
    },
  },

  examples: [
    {
      id: "partial-data",
      title: "Partial data: one field fails, the rest resolves",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Resolve a flat set of fields; failures become null plus an error entry.
async function execute(fields) {
  const data = {};
  const errors = [];
  for (const [name, resolve] of Object.entries(fields)) {
    try {
      data[name] = await resolve();
    } catch (err) {
      data[name] = null;
      errors.push({
        message: err.message,
        path: [name],
        extensions: { code: err.code ?? "INTERNAL_SERVER_ERROR" },
      });
    }
  }
  return errors.length ? { data, errors } : { data };
}

function fail(message, code) {
  const err = new Error(message);
  err.code = code;
  return err;
}

const result = await execute({
  post: async () => ({ title: "Hello GraphQL" }),
  recommendations: async () => { throw fail("Recs service timed out", "SERVICE_UNAVAILABLE"); },
  viewer: async () => ({ displayName: "Ada" }),
});

console.log(result.data);
console.log(result.errors.length, result.errors[0].path, result.errors[0].extensions.code);`,
      expectedOutput: `{ post: { title: 'Hello GraphQL' }, recommendations: null, viewer: { displayName: 'Ada' } }
1 [ 'recommendations' ] SERVICE_UNAVAILABLE`,
      explanation: `Each root field is resolved independently. The failing one becomes \`null\` (it is nullable here) and contributes exactly one error with a \`path\` and a code; the others still return data. A real executor also records \`locations\` and applies null propagation for non-null fields. Note how a client that only looked at \`errors\` and gave up would throw away a perfectly good post.`,
    },
    {
      id: "masking",
      title: "Masking unexpected errors",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class ClientSafeError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

const logged = [];
function formatError(err, path, isProduction) {
  if (err instanceof ClientSafeError) {
    return { message: err.message, path, extensions: { code: err.code } };
  }
  const requestId = "req-42";
  logged.push(requestId + ": " + err.message);
  return {
    message: isProduction ? "Internal server error" : err.message,
    path,
    extensions: { code: "INTERNAL_SERVER_ERROR", requestId },
  };
}

const dbError = new Error('relation "post_tags" does not exist');
const authError = new ClientSafeError("Sign in to comment.", "UNAUTHENTICATED");

console.log(formatError(authError, ["addComment"], true));
console.log(formatError(dbError, ["post", "tags"], true).message);
console.log(formatError(dbError, ["post", "tags"], false).message);
console.log(logged);`,
      expectedOutput: `{ message: 'Sign in to comment.', path: [ 'addComment' ], extensions: { code: 'UNAUTHENTICATED' } }
Internal server error
relation "post_tags" does not exist
[ 'req-42: relation "post_tags" does not exist', 'req-42: relation "post_tags" does not exist' ]`,
      explanation: `Errors created deliberately for clients pass through untouched. Anything else is logged in full and, in production, replaced by a generic message with a request ID for correlation. This mirrors GraphQL Yoga's default masking and the \`formatError\` hook in Apollo Server and NestJS.`,
    },
    {
      id: "union-result",
      title: "Union results: resolving __typename and handling cases on the client",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const takenTitles = new Map([["hello graphql", { id: "UG9zdDox" }]]);

// Server: the resolver returns a tagged object instead of throwing
function createPost({ title }) {
  if (title.trim().length === 0) {
    return { __typename: "ValidationError", field: "title", message: "Title is required." };
  }
  const existing = takenTitles.get(title.toLowerCase());
  if (existing) {
    return { __typename: "TitleTakenError", message: "Title already used.", existingPost: existing };
  }
  return { __typename: "CreatePostSuccess", post: { id: "UG9zdDoy", title } };
}

// Client: exhaustive handling keyed on __typename
function describe(result) {
  switch (result.__typename) {
    case "CreatePostSuccess":
      return "created " + result.post.id;
    case "ValidationError":
      return "fix field " + result.field + ": " + result.message;
    case "TitleTakenError":
      return "see existing post " + result.existingPost.id;
    default:
      return "error: " + result.message; // ... on Error fallback
  }
}

console.log(describe(createPost({ title: "Pagination deep dive" })));
console.log(describe(createPost({ title: "  " })));
console.log(describe(createPost({ title: "Hello GraphQL" })));
console.log(describe({ __typename: "RateLimitedError", message: "Slow down." }));`,
      expectedOutput: `created UG9zdDoy
fix field title: Title is required.
see existing post UG9zdDox
error: Slow down.`,
      explanation: `For an abstract (union or interface) return type, the server must determine the concrete type of each value; graphql-js uses a \`resolveType\` function, or a \`__typename\` property on the returned object by default. The client switches on \`__typename\`. The \`default\` branch is why an \`Error\` interface matters: a \`RateLimitedError\` added after this client shipped still has a \`message\` the client can show.`,
    },
    {
      id: "nest-user-errors",
      title: "Real world: userErrors payload in a NestJS 11 resolver",
      level: "real-world",
      language: "typescript",
      filename: "posts.resolver.ts",
      code: `import { Args, Mutation, Resolver } from "@nestjs/graphql";
import { CreatePostInput } from "./dto/create-post.input";
import { CreatePostPayload } from "./dto/create-post.payload";
import { PostsService, TitleTakenException } from "./posts.service";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/auth-user";

@Resolver()
export class PostsResolver {
  constructor(private readonly posts: PostsService) {}

  @Mutation(() => CreatePostPayload)
  async createPost(
    @Args("input") input: CreatePostInput,
    @CurrentUser() user: AuthUser,
  ): Promise<CreatePostPayload> {
    const userErrors = [];
    if (input.title.trim().length === 0) {
      userErrors.push({ field: ["input", "title"], message: "Title is required.", code: "TITLE_EMPTY" });
    }
    if (input.title.length > 120) {
      userErrors.push({ field: ["input", "title"], message: "Max 120 characters.", code: "TITLE_TOO_LONG" });
    }
    if (userErrors.length) return { post: null, userErrors };

    try {
      const post = await this.posts.create(user.id, input);
      return { post, userErrors: [] };
    } catch (err) {
      if (err instanceof TitleTakenException) {
        return { post: null, userErrors: [{ field: ["input", "title"], message: err.message, code: "TITLE_TAKEN" }] };
      }
      throw err; // unexpected: becomes a masked top-level error via formatError
    }
  }
}`,
      explanation: `Expected domain failures are returned as data, translated from a domain exception into a typed \`UserError\`. Unexpected failures are rethrown so they become top-level errors that the global \`formatError\` masks and logs. In a larger codebase the validation would live in a pipe or the service; class-validator errors from NestJS's \`ValidationPipe\` arrive as top-level \`BAD_USER_INPUT\`-style errors unless you map them into \`userErrors\`.`,
    },
  ],

  internals: `In graphql-js, every resolver call is wrapped so that a thrown error or a rejected promise is caught and converted into a \`GraphQLError\` via \`locatedError(originalError, fieldNodes, path)\`. That attaches \`locations\` from the AST nodes and the response \`path\`, and keeps the original exception on \`error.originalError\` so formatting hooks can inspect its class. The executor then calls the field's completion with \`null\`, which triggers null propagation if the field is non-null, and stores the error in the execution context's error list. Only the first error for a given path is kept when nulls propagate.

Errors-as-data never goes through this machinery: a resolver that returns \`{ __typename: "ValidationError", ... }\` is a successful resolution. For unions and interfaces, value completion calls \`resolveType\` (or uses the default, which reads \`__typename\` or calls \`isTypeOf\` on each possible type) and then executes the selection set for that concrete type, merging fields from matching inline fragments.

Before execution, parse and validation errors short-circuit the request: the server returns \`{ errors: [...] }\` with no \`data\` key. Under the GraphQL-over-HTTP specification with the \`application/graphql-response+json\` media type, such responses use a 4xx status, while any response that includes \`data\` uses 200.`,

  mistakes: [
    {
      title: "Treating any errors entry as total failure",
      explanation: `A client that does \`if (response.errors) throw ...\` discards valid partial data and turns a minor failure into a broken page. Render what is in \`data\` and handle errors per \`path\`. Apollo Client's \`errorPolicy: "all"\` exposes both.`,
      wrong: {
        language: "javascript",
        code: `const res = await fetchGraphQL(query);
if (res.errors) throw new Error(res.errors[0].message);
render(res.data);`,
      },
      right: {
        language: "javascript",
        code: `const res = await fetchGraphQL(query);
for (const e of res.errors ?? []) reportFieldError(e.path, e.extensions?.code);
if (res.data) render(res.data);`,
      },
    },
    {
      title: "Branching on error messages",
      explanation: `\`if (err.message.includes("not found"))\` breaks the moment someone rewords or translates the message. Branch on \`extensions.code\` or, for expected failures, on \`__typename\` / \`userErrors[].code\`.`,
    },
    {
      title: "Leaking internals in production",
      explanation: `Returning raw database or runtime errors exposes table names, queries and stack traces to attackers. Mask unexpected errors and log them server-side with a correlation ID.`,
      wrong: {
        language: "javascript",
        code: `formatError: (formatted) => formatted, // passes SQL errors and stacks through`,
      },
      right: {
        language: "javascript",
        code: `formatError: (formatted, err) =>
  isClientSafe(formatted) ? formatted : maskAndLog(formatted, err),`,
      },
    },
    {
      title: "Throwing for validation failures the UI must handle",
      explanation: `Throwing a \`BAD_USER_INPUT\` error for "title already taken" works, but the result is untyped: the client has to dig through \`extensions\` and cannot get the related \`existingPost\`. Expected outcomes deserve schema types.`,
    },
  ],

  bestPractices: [
    "Always set `extensions.code` on errors you throw deliberately, from a small, documented list.",
    "Mask every error you did not create on purpose, and log the original with a request ID.",
    "Keep top-level `errors` for exceptional failures; model expected, actionable outcomes as data.",
    "Pick one errors-as-data style (payload `userErrors` or result unions) and use it consistently across mutations.",
    "With unions, give all error types a shared `Error` interface so clients have a fallback.",
    "On the client, render partial data and handle errors by `path`; never parse messages.",
    "Disable stack traces in production responses (`includeStacktraceInErrorResponses: false` in Apollo Server).",
  ],

  interview: [
    {
      question: "What is partial data in GraphQL and why does it exist?",
      answer: `Fields resolve independently, so when one fails the executor sets it (or its nearest nullable ancestor) to \`null\`, records an error with the \`path\`, and keeps resolving everything else. The response contains both \`data\` and \`errors\`. It exists for resilience: one failing backend should not cost the whole response. Clients should render the data they got and handle the errors per path.`,
      level: "beginner",
    },
    {
      question: "When would you model an error in the schema instead of throwing?",
      answer: `When the failure is an expected, user-actionable outcome of the operation, like validation failures, "title already taken" or "insufficient balance". Modelling it as \`userErrors\` or a result union makes it typed, discoverable through introspection and impossible to confuse with an outage. Unexpected failures (bugs, outages) and request-level problems (unauthenticated) stay as top-level errors with codes.`,
      level: "intermediate",
    },
    {
      question: "Compare userErrors payloads with result unions.",
      answer: `\`userErrors\` is simple: every payload has \`post\` and \`userErrors\`, and clients check the list. But nothing forces clients to select it and the success and error fields coexist. Unions (\`CreatePostSuccess | ValidationError | ...\`) make each case a distinct type, give generated clients discriminated unions and allow error-specific fields; the costs are more types, inline fragments in every query, and the need for an \`Error\` interface so clients handle new error types gracefully.`,
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "format-error",
      kind: "code",
      language: "javascript",
      title: "Write a production formatError",
      difficulty: "medium",
      prompt: `Implement \`formatError(formatted)\` where \`formatted\` is a GraphQL error object \`{ message, path?, locations?, extensions? }\`.

- If \`extensions.code\` is one of \`BAD_USER_INPUT\`, \`UNAUTHENTICATED\`, \`FORBIDDEN\`, \`NOT_FOUND\`, return the error unchanged except that \`extensions.stacktrace\` must be removed if present.
- Otherwise return \`{ message: "Internal server error", path, extensions: { code: "INTERNAL_SERVER_ERROR" } }\` (keep \`path\` as given, even if undefined), and push the original \`message\` into the global array \`errorLog\`.`,
      requirements: [
        "Safe codes pass through with stacktrace removed",
        "Everything else is masked with code INTERNAL_SERVER_ERROR",
        "Masked errors keep their path",
        "Original messages of masked errors are appended to errorLog",
      ],
      starter: `const errorLog = [];

function formatError(formatted) {
  return formatted;
}`,
      hints: [
        "Read the code with optional chaining: formatted.extensions?.code.",
        "Use a Set of safe codes and check membership.",
        "To remove stacktrace without mutating the input, rebuild extensions with object rest: const { stacktrace, ...rest } = formatted.extensions.",
      ],
      solution: `const errorLog = [];
const SAFE = new Set(["BAD_USER_INPUT", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND"]);

function formatError(formatted) {
  const code = formatted.extensions?.code;
  if (SAFE.has(code)) {
    const { stacktrace, ...rest } = formatted.extensions;
    return { ...formatted, extensions: rest };
  }
  errorLog.push(formatted.message);
  return {
    message: "Internal server error",
    path: formatted.path,
    extensions: { code: "INTERNAL_SERVER_ERROR" },
  };
}`,
      tests: [
        {
          description: "safe error passes through",
          call: `formatError({ message: "Sign in", path: ["me"], extensions: { code: "UNAUTHENTICATED" } })`,
          expected: { message: "Sign in", path: ["me"], extensions: { code: "UNAUTHENTICATED" } },
        },
        {
          description: "unknown error is masked",
          call: `formatError({ message: "connect ECONNREFUSED 10.0.0.5:5432", path: ["post"] })`,
          expected: { message: "Internal server error", path: ["post"], extensions: { code: "INTERNAL_SERVER_ERROR" } },
        },
        {
          description: "stacktrace is removed from safe errors",
          call: `formatError({ message: "Bad id", extensions: { code: "BAD_USER_INPUT", stacktrace: ["at x"] } }).extensions`,
          expected: { code: "BAD_USER_INPUT" },
          hidden: true,
        },
        {
          description: "masked messages are logged",
          call: `(formatError({ message: "boom", extensions: { code: "WEIRD" } }), errorLog[errorLog.length - 1])`,
          expected: "boom",
          hidden: true,
        },
      ],
      explanation: `An allow-list is safer than a deny-list: new, unforeseen error types are masked by default. Removing \`stacktrace\` matters even for safe errors because development settings sometimes leak into production. Logging the original keeps the masked failure debuggable.`,
    },
    {
      id: "union-mutation-design",
      kind: "self-check",
      language: "graphql",
      title: "Design a union result for addComment",
      difficulty: "medium",
      prompt: `Design \`addComment\` so that the following outcomes are typed: success (returns the comment and the post's new comment count), post not found, comments locked on the post (include when they were locked), and comment body too long (include the maximum length). Then write the client mutation that handles all cases.`,
      requirements: [
        "Use an Error interface implemented by every error type",
        "Use a union for the result",
        "Include error-specific fields",
        "Write the client operation with inline fragments and a fallback",
      ],
      checklist: [
        "`interface Error { message: String! }` exists and each error type implements it",
        "`union AddCommentResult = AddCommentSuccess | PostNotFoundError | CommentsLockedError | CommentTooLongError`",
        "`CommentsLockedError` has `lockedAt: DateTime!` and `CommentTooLongError` has `maxLength: Int!`",
        "The mutation takes `input: AddCommentInput!` and returns `AddCommentResult!`",
        "The client operation selects `__typename`, each specific case, and `... on Error { message }`",
      ],
      hints: [
        "Each outcome is its own object type; the union lists them all.",
        "The success type can include the updated post so the client cache refreshes its count.",
      ],
      solution: `interface Error { message: String! }

type AddCommentSuccess { comment: Comment! post: Post! }
type PostNotFoundError implements Error { message: String! postId: ID! }
type CommentsLockedError implements Error { message: String! lockedAt: DateTime! }
type CommentTooLongError implements Error { message: String! maxLength: Int! }

union AddCommentResult = AddCommentSuccess | PostNotFoundError | CommentsLockedError | CommentTooLongError

input AddCommentInput { postId: ID! body: String! }

type Mutation {
  addComment(input: AddCommentInput!): AddCommentResult!
}

mutation AddComment($input: AddCommentInput!) {
  addComment(input: $input) {
    __typename
    ... on AddCommentSuccess { comment { id body } post { id commentCount } }
    ... on CommentsLockedError { lockedAt }
    ... on CommentTooLongError { maxLength }
    ... on Error { message }
  }
}`,
      explanation: `Each outcome carries exactly the data the UI needs to react (a date to display, a limit for the input counter). Returning the updated \`post\` lets normalized caches update the comment count without a refetch. The \`Error\` interface fallback keeps old clients working when new error types are added.`,
    },
  ],

  quiz: [
    {
      id: "err-no-data",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A client sends a query selecting a field that does not exist in the schema. What does the response look like?",
      options: ["`{ data: null, errors: [...] }`", "`{ errors: [...] }` with no `data` key", "`{ data: { field: null }, errors: [...] }`", "An HTTP 404 with an HTML body"],
      answer: 1,
      optionNotes: ["`data: null` means execution started and a null reached the root.", null, "That is a field (execution) error, not a validation error.", null],
      explanation: "Validation errors stop the request before execution, so the response has `errors` and no `data` entry at all.",
    },
    {
      id: "err-path",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "The author resolver of the second comment of `post` throws. What is the error's `path`?",
      code: { language: "graphql", code: `query { post(id: "1") { comments { body author { displayName } } } }` },
      options: ["`[\"post\", \"comments\", \"author\"]`", "`[\"post\", \"comments\", 1, \"author\"]`", "`[\"post\", \"comments\", 2, \"author\"]`", "`[\"author\"]`"],
      answer: 1,
      explanation: "Paths include zero-based list indexes, so the second comment is index 1.",
    },
    {
      id: "err-expected",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which failures are good candidates for errors as data (userErrors or union types)?",
      options: ["Comment body exceeds 2,000 characters", "PostgreSQL connection pool exhausted", "Username already taken during sign-up", "Null pointer bug in a resolver", "Coupon code expired at checkout"],
      answers: [0, 2, 4],
      explanation: "Expected, user-actionable outcomes belong in the schema. Infrastructure failures and bugs are exceptional and should be masked top-level errors.",
    },
    {
      id: "err-code-text",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Machine-readable error classification goes in which key of a GraphQL error object? (`error.________.code`)",
      accepted: ["extensions"],
      explanation: "The spec reserves `extensions` for implementer-defined data; `code` inside it is the common convention.",
    },
    {
      id: "err-status",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A GraphQL response that contains partial `data` and a non-empty `errors` array is normally returned with HTTP status 200.",
      answer: true,
      explanation: "Whenever `data` is present the request was executed, and the GraphQL-over-HTTP spec uses 200. Clients must inspect the body for errors.",
    },
  ],

  recap: [
    "Errors have `message`, `locations`, `path` and `extensions`; `extensions.code` is for machines.",
    "Validation errors produce no `data`; execution errors produce partial data plus errors.",
    "Mask anything you did not throw deliberately; log originals with a correlation ID.",
    "Expected, actionable failures belong in the schema as `userErrors` or result unions.",
    "Unions with an `Error` interface give typed, extensible error handling on the client.",
  ],

  flashcards: [
    { id: "fc-err-1", kind: "definition", front: "Partial data", back: "A response with both `data` and `errors`: failed fields are null (or their nearest nullable ancestor), the rest resolves normally." },
    { id: "fc-err-2", kind: "syntax", front: "Throw a classified error in graphql-js", back: "`throw new GraphQLError(\"msg\", { extensions: { code: \"FORBIDDEN\" } })`" },
    { id: "fc-err-3", kind: "concept", front: "userErrors vs top-level errors", back: "`userErrors` (data) for expected, actionable outcomes; top-level `errors` for exceptional failures and bugs." },
    { id: "fc-err-4", kind: "concept", front: "Why give union error types a shared Error interface?", back: "So clients can select `... on Error { message }` and gracefully handle error types added later." },
    { id: "fc-err-5", kind: "mistake", front: "`if (res.errors) throw` on the client", back: "Discards valid partial data. Render `data` and handle each error by `path`." },
  ],

  references: [
    { label: "GraphQL Spec: Response Format, Errors", url: "https://spec.graphql.org/October2021/#sec-Errors" },
    { label: "GraphQL over HTTP specification", url: "https://graphql.github.io/graphql-over-http/draft/" },
    { label: "Apollo Server: Error handling", url: "https://www.apollographql.com/docs/apollo-server/data/errors" },
    { label: "GraphQL Yoga: Error masking", url: "https://the-guild.dev/graphql/yoga-server/docs/features/error-masking" },
  ],
};

export default errorsAsData;
