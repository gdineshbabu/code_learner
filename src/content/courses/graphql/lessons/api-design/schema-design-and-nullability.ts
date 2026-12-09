import type { Lesson } from "@/types/content";

const schemaDesignAndNullability: Lesson = {
  slug: "schema-design-and-nullability",
  title: "Schema Design, Nullability and Evolution",
  level: "intermediate",
  minutes: 45,
  summary: "Design a schema around client use cases: choose nullability deliberately, shape mutations with input and payload types, use global IDs, and evolve the schema without versioning.",
  objectives: [
    "Decide when a field should be non-null and predict the blast radius of a null in a non-null field",
    "Design a schema from client use cases instead of mirroring database tables",
    "Write specific mutations with a single input type and a dedicated payload type",
    "Evolve a schema additively with @deprecated and recognise breaking changes",
    "Explain global object identification and the Node interface",
  ],
  keyConcepts: ["Nullability", "Null bubbling", "Demand-driven schema", "Input and payload types", "@deprecated", "Breaking vs non-breaking changes", "Global IDs", "Node interface"],

  what: `**Schema design** is the set of decisions that turn your domain (users, posts, comments) into a GraphQL type system that clients will depend on for years: which types and fields exist, what they are called, which are nullable, how mutations accept input and report results, and how all of this changes over time.

The schema is a **public contract**. Unlike a REST endpoint you can version as \`/v2\`, a GraphQL API conventionally has **one evolving schema**, so the choices you make on day one (especially nullability and mutation shape) are expensive to reverse. This lesson covers the conventions the GraphQL community has converged on: deliberate nullability, demand-driven types, \`input\`/payload pairs for mutations, global IDs, and additive evolution with \`@deprecated\`.`,

  why: `Most painful GraphQL APIs are not slow; they are badly shaped. Common symptoms:

- A single failing microservice blanks an entire page, because a deeply nested non-null field turned one error into a \`null\` for the whole query.
- Clients cannot add a field to a mutation response without a breaking change, because the mutation returns a bare \`Post\` instead of a payload object.
- The schema leaks database column names (\`usr_id\`, \`is_del\`), so every table refactor becomes an API break.
- Mobile apps from two years ago still call fields you want to remove, and you have no way to know which.

Good design rules prevent all four, and they are cheap to apply up front.`,

  how: `GraphQL's type system gives you a few precise levers:

1. **Nullability** is part of the type: \`String\` may be \`null\`, \`String!\` never is. If a resolver fails or returns \`null\` for a non-null field, the executor **propagates the null to the nearest nullable parent** (module 2, *Execution*, covers the mechanics). So \`!\` is a promise you make *and* a decision about how much of the response you are willing to lose on error.
2. **Input object types** let a mutation take one structured argument that can grow new optional fields without breaking callers.
3. **Payload object types** wrap a mutation's result so you can add fields (the changed object, related objects, user errors) later.
4. **Directives** such as the built-in \`@deprecated(reason: "...")\` annotate fields and enum values (and since the October 2021 spec, arguments and input fields) so tools and introspection can warn clients.
5. **Interfaces** such as \`Node { id: ID! }\` let clients refetch any object by a globally unique ID.

Because the server sees every operation, you can measure field usage and remove deprecated fields only when traffic reaches zero, instead of versioning the whole API.`,

  subtopics: [
    {
      title: "Nullability: guarantees vs resilience",
      body: `Every field is nullable unless you add \`!\`. That default is deliberate: GraphQL resolves fields independently, often from different services, and a nullable field lets one failure become a localised \`null\` plus an entry in \`errors\` rather than wiping out its parents.

A practical rule set used by many large schemas:

- **Non-null** for things that are guaranteed by the object's existence: \`id: ID!\`, \`createdAt: DateTime!\`, a post's \`title: String!\` if your database column is \`NOT NULL\`.
- **Nullable** for fields that are resolved from another service or table and could fail, and for genuinely optional data (\`bio\`, \`publishedAt\` of a draft).
- **Lists**: \`[Post!]!\` is usually right: the list itself always exists (possibly empty) and contains no holes. Use \`[Post]\` only if an individual item can fail independently and you want the rest.
- **Arguments and input fields**: make them non-null when required. Here non-null is cheap; it only constrains the caller and is validated before execution.

Changing a nullable output field to non-null is safe for clients, but the reverse is a **breaking change**, so when in doubt start nullable for outputs and strict for inputs.`,
      code: {
        language: "graphql",
        code: `type Post {
  id: ID!                 # always present when the Post exists
  title: String!          # NOT NULL column
  publishedAt: DateTime   # null while the post is a draft
  author: User            # resolved from the users service; may fail independently
  tags: [String!]!        # always a list, never contains null
  comments(first: Int = 10, after: String): CommentConnection!
}`,
      },
    },
    {
      title: "Demand-driven design, not database mirroring",
      body: `Design types from the screens and use cases that will consume them, then map them to storage in resolvers. A \`User\` type should expose \`displayName\` and \`avatarUrl(size: Int)\`, not \`first_name\`, \`last_name\` and \`avatar_s3_key\`. Hide join tables entirely: \`Post.tags: [Tag!]!\` rather than \`Post.postTags { tagId }\`.

Naming conventions most tooling expects:

- Types, interfaces, unions, enums, inputs: \`PascalCase\` (\`BlogPost\`, \`CreatePostInput\`).
- Fields and arguments: \`camelCase\` (\`publishedAt\`, \`authorId\`).
- Enum values: \`SCREAMING_SNAKE_CASE\` (\`PUBLISHED\`, \`DRAFT\`).
- Mutations: verb first, \`createPost\`, \`publishPost\`, \`addCommentToPost\`.
- Booleans read as predicates: \`isPublished\`, \`viewerHasLiked\`.

Avoid generic escape hatches such as a \`JSON\` scalar or \`metadata: String\` holding serialized data; they defeat typing, tooling and field-level usage tracking.`,
    },
    {
      title: "Specific mutations with input and payload types",
      body: `Prefer **specific, intention-revealing mutations** (\`publishPost\`, \`archivePost\`) over a generic \`updatePost(patch: PostPatch)\` that can do anything. Specific mutations map to business rules, are easy to authorise, and are easy to deprecate individually.

Each mutation takes **one required input object** and returns **its own payload type**:

- \`input CreatePostInput\` can gain optional fields later without breaking existing calls, and clients pass it as one variable.
- \`type CreatePostPayload\` can later expose the created \`post\`, the updated \`author\` (so client caches refresh), and \`userErrors\` (see the *Errors as data* lesson), all without changing the mutation's signature.

Returning the bare \`Post!\` works on day one but leaves you nowhere to put the next field you need.`,
      code: {
        language: "graphql",
        code: `input CreatePostInput {
  title: String!
  body: String!
  tagIds: [ID!] = []
}

type CreatePostPayload {
  post: Post
  author: User
  userErrors: [UserError!]!
}

type Mutation {
  createPost(input: CreatePostInput!): CreatePostPayload!
  publishPost(input: PublishPostInput!): PublishPostPayload!
}`,
      },
    },
    {
      title: "Evolving without versions: additive changes and @deprecated",
      body: `GraphQL APIs are usually **versionless**: because clients select fields explicitly, adding a field never changes any existing response. You evolve by addition and retire by deprecation.

**Safe (non-breaking)** changes: adding a type, adding a field to an output type, adding an optional argument or optional input field, adding an enum value *that clients handle* (output enums can surprise exhaustive client code, so treat this as "dangerous"), making an output field non-null, making an argument nullable.

**Breaking** changes: removing or renaming a field, type or enum value; changing a field's type; making an output field nullable; adding a required argument or required input field; making an argument non-null; removing a type from a union or an interface from a type.

The workflow: add the replacement, mark the old field \`@deprecated(reason: "Use displayName.")\`, watch per-field usage metrics (Apollo GraphOS, Hive and similar tools collect them from traces) and remove it when traffic is gone. Run a schema diff in CI (\`graphql-inspector diff\` or the \`findBreakingChanges\` function in \`graphql-js\`) so accidental breaks fail the build.`,
      code: {
        language: "graphql",
        code: `type User {
  id: ID!
  name: String @deprecated(reason: "Use displayName, which respects privacy settings.")
  displayName: String!
}

enum PostStatus {
  DRAFT
  PUBLISHED
  HIDDEN @deprecated(reason: "Use ARCHIVED.")
  ARCHIVED
}`,
      },
    },
    {
      title: "Global IDs and the Node interface",
      body: `The **Global Object Identification** convention (from Relay, now widely adopted) gives every refetchable object an \`id: ID!\` that is unique across *all* types, and a root field \`node(id: ID!): Node\` that can fetch any of them. Clients and normalized caches (Apollo Client, Relay, urql Graphcache) use it to refetch and to merge updates.

A common implementation encodes the type name and the database key, for example \`base64("Post:42")\` gives \`"UG9zdDo0Mg=="\`. Treat IDs as **opaque**: clients must not parse them, which leaves you free to change the encoding or the underlying key. The \`ID\` scalar is serialized as a string even when your database key is an integer.

Remember that \`node(id:)\` is a generic entry point to every type, so it must apply the same authorization as the type-specific fields (see *Authentication and authorization*).`,
      code: {
        language: "graphql",
        code: `interface Node {
  id: ID!
}

type User implements Node { id: ID! displayName: String! }
type Post implements Node { id: ID! title: String! }

type Query {
  node(id: ID!): Node
  nodes(ids: [ID!]!): [Node]!
}`,
      },
    },
  ],

  syntax: {
    body: "A compact, well-designed slice of a blog schema showing the conventions from this lesson.",
    code: {
      language: "graphql",
      code: `interface Node { id: ID! }

enum PostStatus { DRAFT PUBLISHED ARCHIVED }

type Post implements Node {
  id: ID!
  title: String!
  status: PostStatus!
  author: User                        # nullable: cross-service
  excerpt(maxLength: Int = 140): String!
}

input PublishPostInput { postId: ID! notifyFollowers: Boolean = true }

type PublishPostPayload {
  post: Post
  userErrors: [UserError!]!
}

type Mutation {
  publishPost(input: PublishPostInput!): PublishPostPayload!
}`,
    },
  },

  examples: [
    {
      id: "null-bubbling-fixed",
      title: "How far does a null travel?",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// The failing leaf becomes null if it is nullable; otherwise the null
// moves to the parent, and so on, until a nullable position absorbs it.
function bubble(path) {
  for (let i = path.length - 1; i >= 0; i--) {
    if (!path[i].nonNull) {
      return "null stops at '" + path[i].field + "'";
    }
  }
  return "null reaches the root: data is null";
}

const allNonNull = [
  { field: "feed", nonNull: true },
  { field: "feed[0]", nonNull: true },
  { field: "author", nonNull: true },
  { field: "avatarUrl", nonNull: true },
];
const nullableAuthor = allNonNull.map((s) =>
  s.field === "author" ? { field: "author", nonNull: false } : s
);
const nullableItems = allNonNull.map((s) =>
  s.field === "feed[0]" ? { field: "feed[0]", nonNull: false } : s
);

console.log(bubble(allNonNull));
console.log(bubble(nullableAuthor));
console.log(bubble(nullableItems));`,
      expectedOutput: `null reaches the root: data is null
null stops at 'author'
null stops at 'feed[0]'`,
      explanation: `With every position non-null, one broken avatar URL nulls the entire \`data\`. Making \`Post.author\` nullable confines the damage to one post's author. Making list items nullable (\`[Post]!\`) would instead drop just that one post. Each run varies the nullability of one position. Choosing *where* nulls stop is the core nullability design decision.`,
    },
    {
      id: "global-id-codec",
      title: "Encoding and decoding opaque global IDs",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function toGlobalId(type, localId) {
  return btoa(type + ":" + localId);
}

function fromGlobalId(globalId) {
  let decoded;
  try {
    decoded = atob(globalId);
  } catch {
    return null;
  }
  const sep = decoded.indexOf(":");
  if (sep <= 0) return null;
  return { type: decoded.slice(0, sep), id: decoded.slice(sep + 1) };
}

const id = toGlobalId("Post", 42);
console.log(id);
console.log(fromGlobalId(id));
console.log(fromGlobalId("not base64!"));

// A node resolver dispatches on the decoded type
const loaders = {
  Post: (key) => ({ __typename: "Post", id: toGlobalId("Post", key), title: "Hello" }),
  User: (key) => ({ __typename: "User", id: toGlobalId("User", key), displayName: "Ada" }),
};
function resolveNode(globalId) {
  const parsed = fromGlobalId(globalId);
  if (!parsed || !loaders[parsed.type]) return null;
  return loaders[parsed.type](parsed.id);
}
console.log(resolveNode(toGlobalId("User", 7)));`,
      expectedOutput: `UG9zdDo0Mg==
{ type: 'Post', id: '42' }
null
{ __typename: 'User', id: 'VXNlcjo3', displayName: 'Ada' }`,
      explanation: `\`btoa("Post:42")\` gives \`UG9zdDo0Mg==\`. Decoding splits on the first colon so local IDs may themselves contain colons. Invalid input returns \`null\` rather than throwing, which matches \`node(id:): Node\` being nullable. Note the local ID comes back as a **string**; convert it before querying an integer column. In production, also check that the decoded type is one the caller is allowed to see.`,
    },
    {
      id: "blog-schema-real-world",
      title: "Real world: a blog schema designed for evolution",
      level: "real-world",
      language: "graphql",
      code: `"""A person who can write posts and comments."""
type User implements Node {
  id: ID!
  displayName: String!
  name: String @deprecated(reason: "Use displayName.")
  avatarUrl(size: Int = 64): String
  posts(first: Int, after: String, status: PostStatus): PostConnection!
}

type Post implements Node {
  id: ID!
  title: String!
  body(format: BodyFormat = MARKDOWN): String!
  status: PostStatus!
  publishedAt: DateTime
  author: User
  viewerCanEdit: Boolean!
}

enum BodyFormat { MARKDOWN HTML PLAIN }

input UpdatePostTitleInput { postId: ID! title: String! }

type UpdatePostTitlePayload {
  post: Post
  userErrors: [UserError!]!
}

type Mutation {
  createPost(input: CreatePostInput!): CreatePostPayload!
  updatePostTitle(input: UpdatePostTitleInput!): UpdatePostTitlePayload!
  publishPost(input: PublishPostInput!): PublishPostPayload!
}`,
      explanation: `Notice the design moves: descriptions in \`"""\` block strings (they show up in introspection and IDEs), a deprecated field kept alongside its replacement, field arguments (\`size\`, \`format\`) instead of multiple near-duplicate fields, a viewer-specific capability flag (\`viewerCanEdit\`) so clients do not re-implement permission logic, and narrow mutations each with input and payload types. \`author\` is nullable because it may come from another service.`,
    },
  ],

  internals: `Nullability is enforced during **value completion**, the step where the executor turns a resolver's return value into the response value for a field's declared type. For a \`NonNull\` type, completion first completes the inner type and, if the result is \`null\`, raises a field error. The spec then says the error is handled by the **parent**: if the parent position is nullable it becomes \`null\`, otherwise the error keeps propagating. Only one error entry is recorded for the original failure, with its \`path\`.

\`@deprecated\` is just a directive in the schema. Introspection exposes it through \`isDeprecated\` and \`deprecationReason\` on \`__Field\` and \`__EnumValue\` (and on \`__InputValue\` since the 2021 spec when you request \`includeDeprecated: true\`). Execution ignores it entirely: deprecated fields keep working until you remove them.

Breaking-change detectors such as \`findBreakingChanges(oldSchema, newSchema)\` in \`graphql-js\` compare two schemas type by type and field by field, classifying changes as breaking (e.g. \`FIELD_REMOVED\`, \`ARG_ADDED\` non-null) or dangerous (\`VALUE_ADDED_TO_ENUM\`, \`ARG_DEFAULT_VALUE_CHANGE\`). Usage-based tools go further by checking the change against operations actually seen in production traffic.`,

  mistakes: [
    {
      title: "Making everything non-null",
      explanation: `It feels type-safe, but a failure in any deeply nested non-null field nulls every ancestor up to the first nullable one, often the whole \`data\`. One flaky recommendation service then breaks the entire page. Reserve \`!\` for fields that really cannot fail once their parent exists.`,
      wrong: {
        language: "graphql",
        code: `type Query { feed: [Post!]! }
type Post { id: ID! author: User! }
type User { id: ID! avatarUrl: String! }  # CDN outage -> data: null`,
      },
      right: {
        language: "graphql",
        code: `type Query { feed: [Post!]! }
type Post { id: ID! author: User }        # failure stops here
type User { id: ID! avatarUrl: String }`,
      },
    },
    {
      title: "Mutations with positional scalar arguments and bare return types",
      explanation: `\`createPost(title: String!, body: String!): Post\` cannot grow cleanly: adding a required argument breaks callers, and there is nowhere to return validation errors or related objects. Use one input object and a payload type from the start.`,
      wrong: {
        language: "graphql",
        code: `type Mutation {
  createPost(title: String!, body: String!): Post
}`,
      },
      right: {
        language: "graphql",
        code: `type Mutation {
  createPost(input: CreatePostInput!): CreatePostPayload!
}`,
      },
    },
    {
      title: "Renaming a field in place",
      explanation: `Renaming \`name\` to \`displayName\` instantly breaks every deployed client that selects \`name\`, including mobile apps you cannot force-upgrade. Add the new field, deprecate the old one, and remove it only when usage metrics show zero traffic.`,
    },
    {
      title: "Mirroring database tables",
      explanation: `Exposing \`post_tags\` join rows, foreign keys like \`authorId\` without the \`author\` object, or internal flags like \`isDeleted\` couples clients to your storage. Model relationships as fields that return objects, and keep storage details in resolvers.`,
    },
  ],

  bestPractices: [
    "Make input arguments strict (non-null when required) and output fields nullable unless the value is guaranteed by the parent's existence.",
    "Use `[Item!]!` for lists by default; it is the most convenient shape for clients.",
    "Give every mutation one `input` argument and its own `...Payload` return type.",
    "Write descriptions (`\"\"\"...\"\"\"`) on types and non-obvious fields; they are your API documentation in every GraphQL IDE.",
    "Deprecate with a reason that names the replacement, and remove only after usage metrics reach zero.",
    "Run a breaking-change check against the production schema in CI.",
    "Use opaque global IDs and implement `Node` for refetchable types.",
  ],

  interview: [
    {
      question: "How do you decide whether a field should be nullable?",
      answer: `Ask two questions: can the value legitimately be absent, and can resolving it fail independently of its parent? If either is yes, make it nullable. Non-null is a guarantee *and* a blast-radius decision: a null in a non-null field propagates to the nearest nullable ancestor. I make IDs and columns guaranteed by the row non-null, cross-service relations nullable, lists \`[T!]!\`, and input fields strict. Output nullable-to-non-null is non-breaking, so starting nullable keeps options open.`,
      level: "intermediate",
    },
    {
      question: "How do you version a GraphQL API?",
      answer: `Usually you don't. Because clients select fields explicitly, additions never change existing responses. You evolve additively, mark replaced fields and enum values \`@deprecated(reason:)\`, track per-field usage from operation traces, and remove fields once unused. CI runs a schema diff to block accidental breaking changes. Versioned endpoints are reserved for rare wholesale redesigns.`,
      level: "intermediate",
    },
    {
      question: "Why use input and payload types for mutations?",
      answer: `An input object lets clients pass one variable and lets you add optional fields without breaking anyone. A payload type gives a stable place to return the mutated object, other affected objects for cache updates, and user-facing errors, all of which you can add later without changing the mutation signature.`,
      level: "beginner",
    },
    {
      question: "What is the Node interface for?",
      answer: `It is the Global Object Identification convention: every refetchable type implements \`Node { id: ID! }\` with a globally unique, opaque ID, and \`Query.node(id:)\` can fetch any of them. Normalized client caches key objects by it, and frameworks like Relay refetch fragments through it. It must enforce the same authorization as type-specific entry points.`,
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "classify-schema-changes",
      kind: "code",
      language: "javascript",
      title: "Classify schema changes",
      difficulty: "medium",
      prompt: `Write \`classifyChange(change)\` that returns \`"breaking"\` or \`"safe"\` for a described schema change on an **output** type field or an **argument**. A change is an object \`{ kind, ... }\` with these kinds:

- \`"FIELD_ADDED"\`, \`"FIELD_REMOVED"\`
- \`"FIELD_NULLABILITY"\` with \`from\` and \`to\` each \`"nullable"\` or \`"nonNull"\` (output field)
- \`"ARG_ADDED"\` with \`nonNull\` (boolean) and \`hasDefault\` (boolean)
- \`"ARG_NULLABILITY"\` with \`from\` and \`to\` (argument)`,
      requirements: [
        "Removing a field is breaking; adding one is safe",
        "Output field nullable -> nonNull is safe; nonNull -> nullable is breaking",
        "Adding a non-null argument without a default is breaking; any other added argument is safe",
        "Argument nullable -> nonNull is breaking; nonNull -> nullable is safe",
      ],
      starter: `function classifyChange(change) {
  // return "breaking" or "safe"
  return "safe";
}`,
      hints: [
        "Think from the client's point of view: what could an existing, unchanged query or response handler no longer cope with?",
        "Output fields: clients must handle whatever they could receive. Arguments: clients must be able to keep sending what they sent before.",
        "Switch on change.kind; for nullability compare change.from and change.to.",
      ],
      solution: `function classifyChange(change) {
  switch (change.kind) {
    case "FIELD_ADDED":
      return "safe";
    case "FIELD_REMOVED":
      return "breaking";
    case "FIELD_NULLABILITY":
      return change.from === "nonNull" && change.to === "nullable" ? "breaking" : "safe";
    case "ARG_ADDED":
      return change.nonNull && !change.hasDefault ? "breaking" : "safe";
    case "ARG_NULLABILITY":
      return change.from === "nullable" && change.to === "nonNull" ? "breaking" : "safe";
    default:
      return "breaking";
  }
}`,
      tests: [
        { description: "removing a field is breaking", call: `classifyChange({ kind: "FIELD_REMOVED" })`, expected: "breaking" },
        { description: "adding a field is safe", call: `classifyChange({ kind: "FIELD_ADDED" })`, expected: "safe" },
        { description: "output nonNull -> nullable breaks", call: `classifyChange({ kind: "FIELD_NULLABILITY", from: "nonNull", to: "nullable" })`, expected: "breaking" },
        { description: "output nullable -> nonNull is safe", call: `classifyChange({ kind: "FIELD_NULLABILITY", from: "nullable", to: "nonNull" })`, expected: "safe" },
        { description: "required arg without default breaks", call: `classifyChange({ kind: "ARG_ADDED", nonNull: true, hasDefault: false })`, expected: "breaking" },
        { description: "required arg with default is safe", call: `classifyChange({ kind: "ARG_ADDED", nonNull: true, hasDefault: true })`, expected: "safe", hidden: true },
        { description: "argument becomes required: breaking", call: `classifyChange({ kind: "ARG_NULLABILITY", from: "nullable", to: "nonNull" })`, expected: "breaking", hidden: true },
        { description: "argument becomes optional: safe", call: `classifyChange({ kind: "ARG_NULLABILITY", from: "nonNull", to: "nullable" })`, expected: "safe", hidden: true },
      ],
      explanation: `Output and input positions have opposite variance. For outputs, the server may *narrow* what it returns (never null) but not widen it (clients did not expect null). For inputs, the server may *widen* what it accepts (now optional) but not narrow it (clients that omitted the argument would now fail validation). A non-null argument with a default is safe because omitting it still validates.`,
    },
    {
      id: "redesign-mutation",
      kind: "self-check",
      language: "graphql",
      title: "Redesign a leaky blog schema",
      difficulty: "medium",
      prompt: `This schema was generated from database tables. Redesign it following the lesson's conventions:

\`\`\`graphql
type posts {
  post_id: Int!
  author_id: Int!
  title: String!
  body: String!
  is_deleted: Boolean!
  author_avatar: String!
}
type Mutation {
  savePost(post_id: Int, title: String, body: String, is_deleted: Boolean): posts
}
\`\`\``,
      requirements: [
        "Rename types and fields to GraphQL conventions",
        "Replace foreign keys with object relationships",
        "Replace savePost with specific mutations using input and payload types",
        "Choose nullability deliberately and justify it in comments",
      ],
      checklist: [
        "Type is `Post` (PascalCase) with camelCase fields and implements `Node` with `id: ID!`",
        "`author_id` is replaced by `author: User` (nullable, with a comment explaining why)",
        "`is_deleted` and `author_avatar` are not exposed on Post; avatar lives on User",
        "There are separate `createPost`, `updatePost...` and `deletePost` (or `archivePost`) mutations",
        "Each mutation takes `input: XInput!` and returns `XPayload!` containing the object and `userErrors`",
      ],
      hints: [
        "Start from what a post page needs, not from the table columns.",
        "savePost does three different things depending on its arguments; split it by intent.",
      ],
      solution: `interface Node { id: ID! }

type User implements Node {
  id: ID!
  displayName: String!
  avatarUrl(size: Int = 64): String   # CDN-derived; may be absent
}

type Post implements Node {
  id: ID!               # opaque global ID, not the integer key
  title: String!        # NOT NULL column
  body: String!
  author: User          # nullable: the author may be deleted or the users service may fail
}

input CreatePostInput { title: String! body: String! }
type CreatePostPayload { post: Post userErrors: [UserError!]! }

input UpdatePostContentInput { postId: ID! title: String body: String }
type UpdatePostContentPayload { post: Post userErrors: [UserError!]! }

input DeletePostInput { postId: ID! }
type DeletePostPayload { deletedPostId: ID userErrors: [UserError!]! }

type UserError { message: String! field: [String!] }

type Mutation {
  createPost(input: CreatePostInput!): CreatePostPayload!
  updatePostContent(input: UpdatePostContentInput!): UpdatePostContentPayload!
  deletePost(input: DeletePostInput!): DeletePostPayload!
}`,
      explanation: `Soft-delete flags are a storage concern: deleted posts simply are not returned. The avatar belongs to the user, reached via the relationship. Splitting \`savePost\` gives each operation clear validation and authorization rules, and payload types leave room for growth.`,
    },
  ],

  quiz: [
    {
      id: "sd-null-bubble",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Schema: `type Query { post(id: ID!): Post }`, `type Post { title: String! author: User! }`, `type User { name: String! }`. The `name` resolver throws. What is `data`?",
      options: ["`{ post: { title: \"...\", author: { name: null } } }`", "`{ post: { title: \"...\", author: null } }`", "`{ post: null }`", "`null`"],
      answer: 2,
      optionNotes: ["`name` is non-null, so it cannot be null.", "`author` is non-null too, so the null keeps moving up.", null, "`Query.post` is nullable, so the null stops there."],
      explanation: "The null moves from `name` (non-null) to `author` (non-null) to `post`, which is nullable and absorbs it. One error is reported with path `[\"post\", \"author\", \"name\"]`.",
    },
    {
      id: "sd-breaking",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which changes are breaking for existing clients?",
      options: ["Adding an optional argument to a field", "Changing an output field from `String!` to `String`", "Adding a required field to an input type used by a mutation", "Adding a new field to `Post`", "Removing an enum value"],
      answers: [1, 2, 4],
      explanation: "Clients do not expect null from a previously non-null output; existing mutation calls would fail validation without the new required input field; removed enum values break queries and responses that use them. Optional arguments and new fields are additive.",
    },
    {
      id: "sd-deprecated-exec",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A field marked `@deprecated` returns an error when a client queries it.",
      answer: false,
      explanation: "`@deprecated` only adds metadata visible through introspection and tooling. The field keeps working until you remove it.",
    },
    {
      id: "sd-payload",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the main benefit of returning `CreatePostPayload!` instead of `Post` from `createPost`?",
      options: ["It is faster to execute", "You can add fields (e.g. userErrors, related objects) later without breaking the signature", "It makes the mutation idempotent", "It is required by the GraphQL specification"],
      answer: 1,
      explanation: "A payload object is an extension point. The spec does not require it; it is a widely adopted convention.",
    },
    {
      id: "sd-enum-case",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the directive so tooling warns clients: `name: String @________(reason: \"Use displayName.\")`",
      accepted: ["deprecated"],
      explanation: "`@deprecated` is one of the built-in directives defined by the specification.",
    },
  ],

  recap: [
    "Nullability is a promise and a blast-radius decision: nulls in non-null fields propagate to the nearest nullable ancestor.",
    "Strict inputs, nullable-unless-guaranteed outputs, and `[T!]!` lists are sensible defaults.",
    "Design from client use cases; hide tables, join rows and storage flags.",
    "Mutations: specific verbs, one `input` object, one `...Payload` result.",
    "Evolve additively, deprecate with reasons, remove based on usage, and diff schemas in CI.",
    "Global IDs are opaque strings; `Node` plus `node(id:)` enables refetching and cache normalization.",
  ],

  flashcards: [
    { id: "fc-sd-1", kind: "concept", front: "What happens when a non-null field resolves to null?", back: "A field error is recorded and the null propagates to the nearest nullable ancestor (possibly making `data` null)." },
    { id: "fc-sd-2", kind: "syntax", front: "Mark a field as deprecated", back: "`oldField: String @deprecated(reason: \"Use newField.\")`" },
    { id: "fc-sd-3", kind: "concept", front: "Output field `String` -> `String!`: breaking or safe?", back: "Safe. The reverse (`String!` -> `String`) is breaking." },
    { id: "fc-sd-4", kind: "definition", front: "Node interface", back: "`interface Node { id: ID! }` plus `Query.node(id:)`: every refetchable object has a globally unique opaque ID." },
    { id: "fc-sd-5", kind: "mistake", front: "Why not `createPost(title:, body:): Post`?", back: "No room to grow: new required args break callers and there is nowhere to return user errors or related objects. Use input + payload types." },
  ],

  references: [
    { label: "GraphQL Learn: Schemas and Types", url: "https://graphql.org/learn/schema/" },
    { label: "GraphQL Best Practices: Nullability", url: "https://graphql.org/learn/best-practices/#nullability" },
    { label: "GraphQL Spec: Handling Field Errors", url: "https://spec.graphql.org/October2021/#sec-Handling-Field-Errors" },
    { label: "GraphQL Global Object Identification", url: "https://graphql.org/learn/global-object-identification/" },
    { label: "graphql-js: findBreakingChanges", url: "https://graphql.org/graphql-js/utilities/" },
  ],
};

export default schemaDesignAndNullability;
