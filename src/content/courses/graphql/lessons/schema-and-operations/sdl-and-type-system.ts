import type { Lesson } from "@/types/content";

const sdlAndTypeSystem: Lesson = {
  slug: "sdl-and-type-system",
  title: "SDL and the GraphQL Type System",
  level: "beginner",
  minutes: 45,
  summary: "Describe an API with the Schema Definition Language: scalars, object types, lists and non-null, enums, input types, interfaces, unions, custom scalars and directives.",
  objectives: [
    "Write object, scalar, enum, input, interface and union types in SDL",
    "Read and combine list and non-null modifiers correctly",
    "Choose between interfaces and unions for polymorphic data",
    "Use built-in directives such as @deprecated, @specifiedBy and @oneOf",
  ],
  keyConcepts: ["SDL", "Root operation types", "Scalar", "Object type", "Non-null (!)", "List ([])", "Enum", "Input type", "Interface", "Union", "Custom scalar", "Directive"],

  what: `The **Schema Definition Language (SDL)** is the human-readable syntax for describing a GraphQL schema. A schema is a set of **named types** plus up to three **root operation types**: \`Query\` (reads), \`Mutation\` (writes) and \`Subscription\` (event streams).

Types come in six kinds: **scalars** (leaf values such as \`String\`), **object types** (sets of fields), **interfaces** (abstract field sets that objects implement), **unions** (one of several object types), **enums** (a fixed set of values) and **input objects** (structured arguments). Two **wrapping types** modify any of these: lists \`[T]\` and non-null \`T!\`. Directives such as \`@deprecated\` attach metadata.`,

  why: `The schema is the contract between frontend and backend teams. Because it is typed, the server rejects invalid queries before running any code, clients can generate TypeScript types from it, and IDEs can autocomplete every field. A well-modelled schema prevents whole classes of bugs: an \`enum\` makes invalid states unrepresentable, \`!\` documents what is guaranteed to exist, and \`input\` types make mutation arguments explicit.

Getting the type system right early matters because changing a field's type or nullability later is a **breaking change** for every client already in production.`,

  how: `The server builds an in-memory schema from SDL (schema-first) or from code (code-first; see module 4). During **validation**, every field in an incoming query is checked against its parent type. During **execution**, each field's resolver result is **coerced** to the declared type: scalars are serialised (an \`Int\` must fit in 32 bits), lists must be iterable, non-null fields must not be \`null\`, and abstract types (interfaces/unions) are resolved to a concrete object type.

Input values flow the other way. Arguments and variables are **input-coerced** against input types (scalars, enums and input objects only), so a resolver always receives values that already match the schema.`,

  subtopics: [
    {
      title: "Built-in scalars and object types",
      body: `The spec defines five scalars:

| Scalar | Meaning |
|---|---|
| \`Int\` | Signed 32-bit integer. Larger numbers are a serialisation error. |
| \`Float\` | Double-precision floating point |
| \`String\` | UTF-8 text |
| \`Boolean\` | \`true\` or \`false\` |
| \`ID\` | Unique identifier, serialised as a string, accepts string or integer input; not meant to be human-readable |

An **object type** groups fields. Each field has a type and may take **arguments**, which makes every field behave like a small function. Fields can return other object types, which is what makes the schema a graph.`,
      code: {
        language: "graphql",
        code: `type Post {
  id: ID!
  title: String!
  "Body rendered as plain text or HTML"
  body(format: BodyFormat = PLAIN): String!
  wordCount: Int!
  rating: Float
  published: Boolean!
  author: User!
  comments(first: Int = 10): [Comment!]!
}`,
      },
    },
    {
      title: "Lists and non-null modifiers",
      body: `By default **every field is nullable**. Adding \`!\` makes a type non-null; wrapping in \`[]\` makes it a list. They combine, and the position of \`!\` matters:

| Type | List itself | Items |
|---|---|---|
| \`[String]\` | may be null | may be null |
| \`[String!]\` | may be null | never null |
| \`[String]!\` | never null | may be null |
| \`[String!]!\` | never null | never null |

\`[Comment!]!\` is the most common shape for collections: there is always a list (possibly empty) and no holes in it. For **output** types, a non-null field that resolves to \`null\` causes an error that propagates to the nearest nullable parent. For **input** types, \`!\` means the argument is required. Module 3 discusses how to choose nullability deliberately.`,
    },
    {
      title: "Enums and input types",
      body: `An **enum** is a scalar restricted to named values. It serialises as a string in JSON but is validated: a query passing \`status: DRAFTED\` fails if that value does not exist. Server code can map enum values to internal representations (for example database integers).

**Input object types** (keyword \`input\`) group arguments. They can contain only scalars, enums, lists and other input types, never object types, because output types can have arguments and cycles to resolvers that make no sense as input. A common convention is one input type per mutation: \`createPost(input: CreatePostInput!)\`.

The **\`@oneOf\`** directive marks an input object where exactly one field must be provided, which models "look up by id *or* by slug" safely. It was added to the spec in the September 2025 edition and is supported by graphql-js 16.9+.`,
      code: {
        language: "graphql",
        code: `enum PostStatus {
  DRAFT
  PUBLISHED
  ARCHIVED
}

input CreatePostInput {
  title: String!
  body: String!
  tags: [String!] = []
  status: PostStatus = DRAFT
}

input PostLookup @oneOf {
  id: ID
  slug: String
}

type Query {
  post(by: PostLookup!): Post
}`,
      },
    },
    {
      title: "Interfaces and unions",
      body: `Both describe **abstract types** that resolve to one concrete object type at runtime.

- An **interface** declares fields that every implementing type must have. Clients can select shared fields directly and use inline fragments for type-specific fields. Interfaces can implement other interfaces (since the 2021 spec).
- A **union** lists object types that have *no required shared fields*. Clients must use fragments for every field except \`__typename\`.

Use an interface when the types share meaningful behaviour (\`Node { id }\`, \`Content { title author }\`). Use a union when they are genuinely different results grouped by context, such as search results or a mutation that returns either a success or an error type (module 3). The server must tell the executor which concrete type each value is, via \`__resolveType\` or \`isTypeOf\` (module 2).`,
      code: {
        language: "graphql",
        code: `interface Node {
  id: ID!
}

interface Content implements Node {
  id: ID!
  title: String!
  author: User!
}

type Post implements Content & Node {
  id: ID!
  title: String!
  author: User!
  body: String!
}

type Video implements Content & Node {
  id: ID!
  title: String!
  author: User!
  durationSeconds: Int!
}

union SearchResult = Post | Video | User`,
      },
    },
    {
      title: "Custom scalars, directives and descriptions",
      body: `A **custom scalar** (\`scalar DateTime\`) is a leaf type whose serialisation you implement on the server with three functions: \`serialize\` (internal → JSON), \`parseValue\` (variable JSON → internal) and \`parseLiteral\` (inline AST literal → internal). Use \`@specifiedBy(url:)\` to point clients at the format definition. Libraries such as \`graphql-scalars\` provide well-tested \`DateTime\`, \`EmailAddress\` and \`URL\` scalars.

**Directives** annotate the schema or a query. Built-in schema directives are \`@deprecated(reason:)\` (fields, arguments, input fields and enum values), \`@specifiedBy\` and \`@oneOf\`; built-in executable directives are \`@include\` and \`@skip\` (next lesson). Servers can declare custom directives with \`directive @name on LOCATION\`.

**Descriptions** are string literals placed before a definition (\`"..."\` or block strings \`"""..."""\`). They appear in introspection and IDE tooltips, so treat them as API documentation. Comments starting with \`#\` are discarded by the parser.`,
      code: {
        language: "graphql",
        code: `"""
An ISO-8601 date-time string in UTC, e.g. 2026-01-10T09:30:00Z
"""
scalar DateTime @specifiedBy(url: "https://scalars.graphql.org/andimarek/date-time")

type Post {
  id: ID!
  publishedAt: DateTime
  legacySlug: String @deprecated(reason: "Use \`slug\` instead.")
  slug: String!
}

directive @auth(requires: Role = USER) on OBJECT | FIELD_DEFINITION`,
      },
    },
  ],

  syntax: {
    body: "A compact schema touching every kind of type.",
    code: {
      language: "graphql",
      code: `schema {
  query: Query
  mutation: Mutation
}

scalar DateTime

enum Role { READER AUTHOR ADMIN }

interface Node { id: ID! }

type User implements Node {
  id: ID!
  name: String!
  role: Role!
  posts: [Post!]!
}

type Post implements Node {
  id: ID!
  title: String!
  createdAt: DateTime!
  author: User!
}

union SearchResult = User | Post

input CreatePostInput { title: String!, body: String! }

type Query {
  node(id: ID!): Node
  search(term: String!): [SearchResult!]!
}

type Mutation {
  createPost(input: CreatePostInput!): Post!
}`,
    },
  },

  examples: [
    {
      id: "int-range",
      title: "Why Int is 32-bit: scalar serialisation",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A simplified version of graphql-js's Int serializer
const MAX_INT = 2147483647;
const MIN_INT = -2147483648;

function serializeInt(value) {
  const num = typeof value === "boolean" ? Number(value) : value;
  if (typeof num !== "number" || !Number.isInteger(num)) {
    throw new TypeError("Int cannot represent non-integer value: " + JSON.stringify(value));
  }
  if (num > MAX_INT || num < MIN_INT) {
    throw new TypeError("Int cannot represent non 32-bit signed integer value: " + num);
  }
  return num;
}

for (const v of [42, true, 3.5, 5_000_000_000]) {
  try {
    console.log(v, "->", serializeInt(v));
  } catch (err) {
    console.log(v, "->", err.message);
  }
}`,
      expectedOutput: `42 -> 42
true -> 1
3.5 -> Int cannot represent non-integer value: 3.5
5000000000 -> Int cannot represent non 32-bit signed integer value: 5000000000`,
      explanation: `Scalars are enforced at **execution** time when a resolver's value is serialised. An \`Int\` field returning a database \`BIGINT\` such as a byte count overflows and becomes a field error. Model such values as \`Float\`, \`String\` or a custom scalar like \`BigInt\` instead.`,
    },
    {
      id: "nullability-check",
      title: "Checking a value against list and non-null modifiers",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Parse a type string like "[String!]!" into a checker
function parseType(t) {
  if (t.endsWith("!")) return { nonNull: true, of: parseType(t.slice(0, -1)) };
  if (t.startsWith("[")) return { list: true, of: parseType(t.slice(1, -1)) };
  return { named: t };
}

function isValid(value, type) {
  if (type.nonNull) return value !== null && isValid(value, type.of);
  if (value === null) return true;
  if (type.list) return Array.isArray(value) && value.every((v) => isValid(v, type.of));
  return typeof value === "string";
}

const samples = [null, [], ["a", null], ["a"]];
for (const t of ["[String]", "[String!]", "[String]!", "[String!]!"]) {
  const row = samples.map((s) => (isValid(s, parseType(t)) ? "ok" : "--"));
  console.log(t.padEnd(10), row.join(" "));
}`,
      expectedOutput: `[String]   ok ok ok ok
[String!]  ok ok -- ok
[String]!  -- ok ok ok
[String!]! -- ok -- ok`,
      explanation: `Columns are the values \`null\`, \`[]\`, \`["a", null]\` and \`["a"]\`. The table shows that \`!\` applies to whatever it directly follows: after the item type it forbids null items, after the brackets it forbids a null list. An empty list is valid for every variant.`,
    },
    {
      id: "custom-scalar",
      title: "Implementing a DateTime custom scalar",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Same three hooks graphql-js's GraphQLScalarType expects
const DateTime = {
  name: "DateTime",
  serialize(value) {
    // internal Date -> JSON string
    if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
      throw new TypeError("DateTime cannot serialize: " + String(value));
    }
    return value.toISOString();
  },
  parseValue(value) {
    // variables JSON -> internal Date
    if (typeof value !== "string" || !/^\\d{4}-\\d{2}-\\d{2}T/.test(value)) {
      throw new TypeError("DateTime expects an ISO-8601 string");
    }
    return new Date(value);
  },
  parseLiteral(ast) {
    // inline literal in the query, e.g. publishedAfter: "2026-01-01T00:00:00Z"
    if (ast.kind !== "StringValue") throw new TypeError("DateTime literal must be a string");
    return this.parseValue(ast.value);
  },
};

console.log(DateTime.serialize(new Date(Date.UTC(2026, 0, 10, 9, 30))));
console.log(DateTime.parseValue("2026-01-10T09:30:00Z").getUTCHours());
console.log(DateTime.parseLiteral({ kind: "StringValue", value: "2026-02-01T00:00:00Z" }).getUTCMonth());
try {
  DateTime.parseLiteral({ kind: "IntValue", value: "1767000000" });
} catch (err) {
  console.log(err.message);
}`,
      expectedOutput: `2026-01-10T09:30:00.000Z
9
1
DateTime literal must be a string`,
      explanation: `\`serialize\` handles **output**, \`parseValue\` handles values arriving via **variables** (already JSON-decoded) and \`parseLiteral\` handles values written **inline** in the query document (AST nodes). Implementing all three consistently means resolvers always see a real \`Date\`, and clients always see ISO strings.`,
    },
    {
      id: "blog-schema",
      title: "A realistic blog schema",
      level: "real-world",
      language: "graphql",
      filename: "schema.graphql",
      code: `"""
A registered user. Emails are only visible to the user themself and admins.
"""
type User implements Node {
  id: ID!
  handle: String!
  displayName: String!
  email: String
  role: Role!
  posts(first: Int = 10, after: String): PostConnection!
}

type Post implements Node {
  id: ID!
  slug: String!
  title: String!
  excerpt: String!
  body(format: BodyFormat = MARKDOWN): String!
  status: PostStatus!
  publishedAt: DateTime
  author: User!
  tags: [String!]!
  comments(first: Int = 20, after: String): CommentConnection!
}

type Comment implements Node {
  id: ID!
  text: String!
  author: User
  createdAt: DateTime!
}

enum BodyFormat { MARKDOWN HTML }
enum PostStatus { DRAFT PUBLISHED ARCHIVED }
enum Role { READER AUTHOR ADMIN }

type Query {
  viewer: User
  node(id: ID!): Node
  post(by: PostLookup!): Post
  search(term: String!, first: Int = 10): [SearchResult!]!
}`,
      explanation: `Notice the deliberate choices: \`email\` is nullable because authorisation may hide it; \`Comment.author\` is nullable because users can be deleted; lists are \`[T!]!\`; large collections are **connections** for pagination (module 3); \`body\` takes a \`format\` argument instead of duplicating fields. The \`Node\` interface enables global object lookup.`,
    },
  ],

  internals: `\`buildSchema(sdl)\` in graphql-js parses the SDL into a document AST and then creates \`GraphQLObjectType\`, \`GraphQLInterfaceType\`, \`GraphQLUnionType\`, \`GraphQLEnumType\`, \`GraphQLInputObjectType\` and \`GraphQLScalarType\` instances. Wrapping types are separate classes, \`GraphQLList\` and \`GraphQLNonNull\`, so \`[Post!]!\` is literally \`new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(Post)))\`.

Fields are defined **lazily** (as thunks) so types can reference each other cyclically: \`User.posts\` returns \`Post\` and \`Post.author\` returns \`User\`. The schema is then validated (\`assertValidSchema\`): interface implementations must include every interface field with a compatible type (covariant return types are allowed, so a field can be *more* non-null in the implementation), unions may contain only object types, input types may not reference output types, and input objects cannot contain unbreakable cycles of non-null fields.

At execution, an abstract type's value goes through \`resolveType\` to pick the concrete object type, and the executor checks that the chosen type is actually a possible type of that interface or union.`,

  mistakes: [
    {
      title: "Using an object type as an argument",
      explanation: `Arguments and input fields must be input types. Reusing an output \`type\` for mutation input is a schema validation error.`,
      wrong: {
        language: "graphql",
        code: `type PostData { title: String! body: String! }
type Mutation { createPost(data: PostData!): Post! }  # error: PostData is not an input type`,
      },
      right: {
        language: "graphql",
        code: `input CreatePostInput { title: String! body: String! }
type Mutation { createPost(input: CreatePostInput!): Post! }`,
      },
    },
    {
      title: "Returning large integers as Int",
      explanation: `\`Int\` is 32-bit. Counters, file sizes or Unix timestamps in milliseconds overflow and produce field errors in production once values grow.`,
      wrong: { language: "graphql", code: `type File { sizeBytes: Int! }` },
      right: { language: "graphql", code: `scalar BigInt\ntype File { sizeBytes: BigInt! }  # or Float, or String` },
    },
    {
      title: "Making everything non-null by reflex",
      explanation: `\`!\` is a promise you can never break without a breaking change. If a non-null field fails, null propagates upwards and can wipe out a large part of the response. Use \`!\` where the value is guaranteed, keep fields backed by unreliable services nullable.`,
    },
    {
      title: "Using a union when types share fields",
      explanation: `If every member has \`id\`, \`title\` and \`author\`, a union forces clients to repeat the same fragment for each type. An interface lets them select shared fields once.`,
    },
  ],

  bestPractices: [
    "Write descriptions for every type and non-obvious field; they are your API documentation.",
    "Use `[T!]!` for collections unless you have a reason to allow null items or a null list.",
    "Model fixed sets of values as enums, not free-form strings.",
    "Use one dedicated `input` type per mutation instead of long argument lists.",
    "Use well-tested custom scalars (for example from `graphql-scalars`) for dates, emails and URLs, and document them with `@specifiedBy`.",
    "Deprecate with a clear `reason` that names the replacement before removing anything.",
  ],

  interview: [
    {
      question: "What is the difference between an interface and a union in GraphQL?",
      answer: `An interface defines a set of fields that implementing object types must provide, so clients can query those shared fields directly on the abstract type. A union is just a set of object types with no shared contract; apart from \`__typename\`, every field must be selected through a fragment on a concrete type. Use interfaces for shared behaviour (\`Node\`, \`Content\`), unions for heterogeneous results (search results, success/error result types).`,
      level: "beginner",
    },
    {
      question: "Why can't you use an object type as an input?",
      answer: `Output object types can have fields with arguments, can contain interfaces and unions that need runtime type resolution, and can form arbitrary cycles resolved lazily by resolvers. None of that makes sense for a value supplied by the client. Input objects are plain data: they contain only scalars, enums, lists and other input objects, and they support default values. Keeping them separate also lets input and output shapes evolve independently.`,
      level: "intermediate",
    },
    {
      question: "Explain `[String]!` versus `[String!]`.",
      answer: `\`[String]!\` guarantees the list exists but its items may be null. \`[String!]\` allows the whole list to be null but guarantees no null items. For outputs, a null where non-null is required becomes an error that propagates to the nearest nullable parent; for inputs, the variable or argument is rejected during validation/coercion.`,
      level: "beginner",
    },
  ],

  exercises: [
    {
      id: "validate-type",
      kind: "code",
      language: "javascript",
      title: "Validate a value against a GraphQL type string",
      difficulty: "medium",
      prompt: `Implement \`matchesType(value, typeString)\` for output values. \`typeString\` uses the built-in scalars \`String\`, \`Int\`, \`Float\`, \`Boolean\` and \`ID\`, with any nesting of \`[...]\` and \`!\`. Return \`true\` if the value is valid for that type. Rules: \`Int\` must be an integer between -2147483648 and 2147483647; \`Float\` any finite number; \`ID\` a string or an integer; \`null\` is valid only where the type is nullable.`,
      requirements: [
        "Support any nesting of lists and non-null",
        "Enforce the 32-bit range for Int",
        "Treat null as valid only for nullable positions",
      ],
      input: `matchesType([1, null], "[Int]!")`,
      expectedOutput: "true",
      starter: `function matchesType(value, typeString) {
  return false;
}`,
      solution: `function matchesType(value, typeString) {
  if (typeString.endsWith("!")) {
    return value !== null && value !== undefined && matchesType(value, typeString.slice(0, -1));
  }
  if (value === null || value === undefined) return true;
  if (typeString.startsWith("[")) {
    return Array.isArray(value) && value.every((v) => matchesType(v, typeString.slice(1, -1)));
  }
  switch (typeString) {
    case "String": return typeof value === "string";
    case "Boolean": return typeof value === "boolean";
    case "Float": return typeof value === "number" && Number.isFinite(value);
    case "Int": return Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
    case "ID": return typeof value === "string" || Number.isInteger(value);
    default: return false;
  }
}`,
      hints: [
        "Strip the outermost wrapper first: a trailing `!` or surrounding brackets.",
        "Handle the non-null check before the null check, because `T!` must reject null while `T` accepts it.",
        "For named types use a `switch` on the scalar name; `Number.isInteger` helps for Int and ID.",
      ],
      tests: [
        { description: "nullable list with null item", call: `matchesType([1, null], "[Int]!")`, expected: true },
        { description: "non-null item rejects null", call: `matchesType([1, null], "[Int!]!")`, expected: false },
        { description: "null list allowed when list nullable", call: `matchesType(null, "[String!]")`, expected: true },
        { description: "Int overflow", call: `matchesType(5000000000, "Int")`, expected: false },
        { description: "ID accepts integers", call: `matchesType(42, "ID!")`, expected: true },
        { description: "nested lists", call: `matchesType([["a"], []], "[[String!]!]!")`, expected: true, hidden: true },
        { description: "Float rejects strings", call: `matchesType("1.5", "Float")`, expected: false, hidden: true },
      ],
      explanation: `Wrapping types are peeled off recursively from the outside in, exactly like graphql-js's \`completeValue\`: non-null first (reject null, then check the inner type), then list (check each item), then the named scalar. This is why \`!\` binds to whatever it immediately follows.`,
    },
    {
      id: "model-library",
      kind: "self-check",
      language: "graphql",
      title: "Model a schema for a course platform",
      difficulty: "medium",
      prompt: `Write SDL for a course platform with: users (id, name, optional avatar URL), courses (id, title, level, instructor, lessons), lessons that are either a \`VideoLesson\` (duration in seconds) or an \`ArticleLesson\` (word count), and a \`Query\` that can fetch a course by id or by slug and list courses filtered by level. Add a mutation to enrol the current user in a course.`,
      requirements: [
        "Use an enum for course level",
        "Use an interface for lessons",
        "Use an input type with @oneOf for the course lookup",
        "Use input + payload for the mutation",
      ],
      hints: [
        "Lessons share id, title and position, which suggests an interface rather than a union.",
        "`input CourseLookup @oneOf { id: ID slug: String }` lets clients use either key.",
      ],
      checklist: [
        "`enum Level` exists and `Course.level` uses it",
        "`interface Lesson` with `VideoLesson` and `ArticleLesson` implementing it",
        "`Course.lessons` is typed `[Lesson!]!`",
        "`Query.course(by: CourseLookup!): Course` with `CourseLookup` marked `@oneOf`",
        "`enrol(input: EnrolInput!): EnrolPayload!` with a separate input type",
        "Avatar URL is nullable; ids are `ID!`",
      ],
      solution: `scalar URL

enum Level { BEGINNER INTERMEDIATE ADVANCED }

type User {
  id: ID!
  name: String!
  avatarUrl: URL
}

interface Lesson {
  id: ID!
  title: String!
  position: Int!
}

type VideoLesson implements Lesson {
  id: ID!
  title: String!
  position: Int!
  durationSeconds: Int!
}

type ArticleLesson implements Lesson {
  id: ID!
  title: String!
  position: Int!
  wordCount: Int!
}

type Course {
  id: ID!
  slug: String!
  title: String!
  level: Level!
  instructor: User!
  lessons: [Lesson!]!
}

input CourseLookup @oneOf {
  id: ID
  slug: String
}

type Query {
  course(by: CourseLookup!): Course
  courses(level: Level): [Course!]!
}

input EnrolInput { courseId: ID! }

type EnrolPayload {
  course: Course
  enrolled: Boolean!
}

type Mutation {
  enrol(input: EnrolInput!): EnrolPayload!
}`,
      explanation: `The enum restricts levels, the interface lets clients query common lesson fields once and branch on type-specific fields with fragments, \`@oneOf\` encodes "exactly one lookup key", and the input/payload pair leaves room to add fields to both sides later without breaking clients.`,
    },
  ],

  quiz: [
    {
      id: "q-nullable-default",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In GraphQL, fields are non-null by default unless marked with `?`.",
      answer: false,
      explanation: "It is the opposite: fields are nullable by default and `!` marks them non-null. There is no `?` modifier.",
    },
    {
      id: "q-list-type",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A field is typed `[Tag!]` and its resolver returns `[tagA, null]`. What happens?",
      options: [
        "The response contains `[tagA, null]`",
        "The null item is silently dropped",
        "An error is raised and the whole list becomes `null`",
        "The whole response `data` becomes `null`",
      ],
      answer: 2,
      optionNotes: ["Items are non-null, so null is not allowed.", "GraphQL never silently drops items.", null, "Propagation stops at the nearest nullable position, which is the list itself."],
      explanation: "The item violates `Tag!`, so the error propagates to the nearest nullable parent: the list `[Tag!]` is nullable, so the field becomes `null` and an error is reported.",
    },
    {
      id: "q-input-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why is this schema invalid?",
      code: { language: "graphql", code: `type Address { city: String! }\ninput UpdateUserInput { name: String, address: Address }` },
      options: ["Input fields cannot be nullable", "`Address` is an object type and cannot be used inside an input type", "Input types must end with `Input`", "`String` is not allowed in inputs"],
      answer: 1,
      explanation: "Input objects can only contain scalars, enums, lists and other input objects. Define `input AddressInput { city: String! }`.",
    },
    {
      id: "q-polymorphism",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A `search` field returns users, posts and tags, which share no fields. Which type best models the result?",
      options: ["An interface `Searchable`", "A union `SearchResult = User | Post | Tag`", "An enum", "A custom scalar `JSON`"],
      answer: 1,
      explanation: "Unions group unrelated object types. An interface with no shared fields would be meaningless, and a JSON scalar throws away type safety.",
    },
    {
      id: "q-deprecated",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the directive used to mark a field as scheduled for removal: `legacyField: String @________(reason: \"Use newField\")`",
      accepted: ["deprecated", "@deprecated"],
      explanation: "`@deprecated(reason:)` hides the field from default introspection listings and tooling flags its use, while keeping it working.",
    },
  ],

  recap: [
    "SDL describes types; `Query`, `Mutation` and `Subscription` are the root entry points.",
    "Fields are nullable by default; `!` and `[]` wrap types and their position matters.",
    "Use enums for fixed values, `input` types for arguments, and `@oneOf` for exactly-one inputs.",
    "Interfaces share fields across types; unions group unrelated types; both resolve to a concrete type at runtime.",
    "Custom scalars implement `serialize`, `parseValue` and `parseLiteral`; `Int` is only 32-bit.",
  ],

  flashcards: [
    { id: "fc-scalars", kind: "definition", front: "The five built-in scalars", back: "`Int` (32-bit), `Float`, `String`, `Boolean`, `ID`." },
    { id: "fc-list-nonnull", kind: "syntax", front: "Meaning of `[Post!]!`", back: "A list that is never null and whose items are never null (it may be empty)." },
    { id: "fc-input", kind: "concept", front: "What may an input object contain?", back: "Only scalars, enums, lists and other input objects." },
    { id: "fc-scalar-hooks", kind: "concept", front: "Three functions of a custom scalar", back: "`serialize` (output), `parseValue` (variables), `parseLiteral` (inline literals)." },
    { id: "fc-oneof", kind: "definition", front: "What does `@oneOf` on an input type mean?", back: "Exactly one of its fields must be provided and non-null." },
  ],

  references: [
    { label: "GraphQL: Schemas and Types", url: "https://graphql.org/learn/schema/" },
    { label: "Spec: Type System", url: "https://spec.graphql.org/draft/#sec-Type-System" },
    { label: "graphql-scalars", url: "https://the-guild.dev/graphql/scalars" },
  ],
};

export default sdlAndTypeSystem;
