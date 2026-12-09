import type { Lesson } from "@/types/content";

const resolvers: Lesson = {
  slug: "resolvers",
  title: "Resolvers: Connecting the Schema to Data",
  level: "intermediate",
  minutes: 40,
  summary: "Write resolver functions with the (parent, args, context, info) signature, rely on default resolvers, build per-request context and resolve abstract types.",
  objectives: [
    "Explain the four resolver arguments and what each one is for",
    "Predict when the default field resolver runs and what it returns",
    "Build a per-request context object for auth, services and loaders",
    "Resolve interfaces and unions with __resolveType or isTypeOf",
    "Keep resolvers thin by delegating business logic to services",
  ],
  keyConcepts: ["Resolver map", "parent / args / context / info", "Default field resolver", "Per-request context", "Resolver chain", "__resolveType", "Thin resolvers"],

  what: `A **resolver** is the function that produces the value for one field of one type. The schema (module 1) says *what* can be asked for; resolvers say *how* each field gets its value. Every field in a GraphQL schema has a resolver, but most of them you never write: when you omit one, the server uses a **default resolver** that simply reads the property with the same name from the parent object.

Resolvers are organised in a **resolver map**: an object keyed by type name, then by field name, for example \`Query.post\`, \`Post.author\` and \`User.email\`. Each one receives the same four arguments: \`(parent, args, context, info)\`.`,

  why: `GraphQL clients can ask for any combination of fields, so the server cannot have one handler per request shape the way a REST endpoint does. Resolvers break the work into small, field-sized pieces that the executor combines for whatever query arrives.

That design gives you real benefits in production: a field like \`Post.author\` is written once and works in every query that reaches it, expensive fields only run when they are selected, and field-level rules (such as "only the owner may read \`email\`") live next to the field they protect. Getting resolvers wrong has an equally real cost: per-field database calls (the N+1 problem of the next lessons), data leaking between users through a shared context, and business logic scattered across hundreds of tiny functions.`,

  how: `For each selected field, the executor looks up \`resolvers[ParentType][fieldName]\`. If it exists, it is called with:

1. **parent** (also called \`source\` or \`root\`): the value the *parent* field resolved to. For root fields (\`Query.*\`, \`Mutation.*\`) it is the server's \`rootValue\`, usually \`undefined\`.
2. **args**: the field's arguments, already coerced and validated against the schema, with variables substituted.
3. **context**: one object shared by every resolver in the *current request*, built by your server per request (viewer, services, DataLoaders).
4. **info**: execution metadata: \`fieldName\`, \`returnType\`, \`parentType\`, \`path\`, \`fieldNodes\` (the AST of this field), \`fragments\`, \`variableValues\`, \`operation\` and the \`schema\`.

The resolver can return a plain value, \`null\`, an array, or a **Promise** of any of these. Whatever it returns becomes the \`parent\` of the resolvers for the next level of the selection, forming a **resolver chain** that follows the shape of the query.`,

  subtopics: [
    {
      title: "The resolver map and the default resolver",
      body: `In schema-first servers (Apollo Server, GraphQL Yoga, \`@graphql-tools/schema\`) you pass type definitions plus a resolver map; the library attaches each function to its field. Any field without an entry gets graphql-js's \`defaultFieldResolver\`: it reads \`parent[info.fieldName]\` and, if that property is a function, calls it with \`(args, context, info)\`. This is why a \`Post\` row with a \`title\` column needs no \`Post.title\` resolver.

You only write field resolvers when the value is **not** a same-named property: a renamed column (\`created_at\` vs \`createdAt\`), a relation (\`Post.author\` from \`authorId\`), a computed value (\`User.fullName\`) or a field with access rules. Code-first libraries generate the same map from classes or builders (see *Code-first vs schema-first* in module 4).`,
      code: {
        language: "javascript",
        code: `const resolvers = {
  Query: {
    post: (_parent, { id }, ctx) => ctx.services.posts.findById(id),
  },
  Post: {
    createdAt: (post) => post.created_at,                       // renamed column
    author: (post, _args, ctx) => ctx.loaders.userById.load(post.authorId), // relation
    // title, body: no resolver needed, the default resolver reads post.title / post.body
  },
};`,
      },
    },
    {
      title: "parent and the resolver chain",
      body: `Execution is top-down. \`Query.post\` returns a post row; that row becomes \`parent\` for every field selected inside \`post { ... }\`. If \`Post.author\` returns a user row, that becomes \`parent\` for \`author { ... }\`. A resolver never sees its grandparent, so if a child needs data from higher up, the parent must include it in what it returns (or the child must load it).

A useful consequence: **resolvers can return internal shapes**. \`Query.post\` may return the raw database row including \`authorId\`, a field that is not in the schema at all; only selected schema fields are ever sent to the client.`,
    },
    {
      title: "context: per-request dependencies",
      body: `The context is created **once per request** by a function you give the server (\`context: async ({ req }) => ({ ... })\` in Apollo Server, \`context\` in Yoga, \`context: ({ req }) => ({ req })\` in NestJS GraphQL). It typically holds the authenticated viewer, request-scoped DataLoaders and handles to services or a database client.

Because every resolver in the request receives the **same object**, it is the right place for per-request caches, and the **wrong** place for anything shared between users. A context object reused across requests leaks one user's identity and cached rows into another user's response. Authentication itself is covered in *Authentication and authorization* (module 3).`,
    },
    {
      title: "args and info",
      body: `\`args\` arrives already validated: required arguments are present, enums are valid values, input objects match their shape, and default values from the schema are applied. Your resolver should still enforce **business** rules (for example \`first\` must be at most 100).

\`info\` is mostly used by tooling: tracing plugins read \`info.path\`, caching plugins read cache hints, and **lookahead** helpers inspect \`info.fieldNodes\` to see which sub-fields were requested (for example to add a SQL join only when \`author\` is selected). Treat \`info\` as read-only and avoid coupling business logic to the AST.`,
    },
    {
      title: "Resolving interfaces and unions",
      body: `When a field returns an abstract type (\`interface Node\`, \`union SearchResult = Post | User\`), the executor must know the **concrete** object type of each value before it can run the inline fragments (\`... on Post { title }\`). You provide that in one of three ways:

- \`__resolveType(obj, context, info)\` on the interface/union, returning the type **name** (a string).
- \`__isTypeOf(obj)\` on each object type, returning a boolean; the executor tries each possible type.
- A \`__typename\` string property on the object itself, which graphql-js's default type resolver checks first.

Returning nothing (or a type that is not a member) is a runtime field error, not a silent \`null\`.`,
    },
    {
      title: "Thin resolvers, fat services",
      body: `A resolver should translate between GraphQL and your domain: read args and context, call a service, and return the result. Validation rules, authorization policies and database queries belong in **services** (or the domain layer) that can be unit-tested and reused by REST controllers, jobs and other resolvers.

This keeps one source of truth for rules such as "a draft is visible only to its author": put the check in \`postService.findVisible(viewer, id)\` rather than duplicating it in \`Query.post\`, \`User.posts\` and \`Query.search\`.`,
    },
  ],

  syntax: {
    body: "Schema fragment and the matching resolver map, showing every argument position and an abstract-type resolver.",
    code: {
      language: "graphql",
      code: `type Query {
  post(id: ID!): Post          # resolvers.Query.post(parent, args, context, info)
  search(term: String!): [SearchResult!]!
}

type Post {
  id: ID!
  title: String!               # default resolver: parent.title
  createdAt: String!           # resolvers.Post.createdAt(post) => post.created_at
  author: User!                # resolvers.Post.author(post, args, ctx)
}

type User {
  id: ID!
  name: String!
  email: String                # resolvers.User.email(user, args, ctx) with an owner check
}

union SearchResult = Post | User  # resolvers.SearchResult.__resolveType(obj)`,
    },
  },

  examples: [
    {
      id: "default-resolver",
      title: "Resolver map with the default field resolver",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const users = [{ id: "u1", name: "Ada", email: "ada@example.com" }];
const posts = [
  { id: "p1", title: "Hello GraphQL", authorId: "u1", created_at: "2026-01-05" },
  { id: "p2", title: "Resolvers 101", authorId: "u1", created_at: "2026-02-11" },
];

const resolvers = {
  Query: {
    post: (_parent, args) => posts.find((p) => p.id === args.id) ?? null,
  },
  Post: {
    author: (post) => users.find((u) => u.id === post.authorId),
    createdAt: (post) => post.created_at, // column name differs from field name
  },
};

// What graphql-js does when a type has no resolver for a field
function defaultFieldResolver(source, args, context, info) {
  const value = source[info.fieldName];
  return typeof value === "function" ? value.call(source, args, context, info) : value;
}

function resolveField(typeName, fieldName, parent, args = {}) {
  const resolve = resolvers[typeName]?.[fieldName] ?? defaultFieldResolver;
  return resolve(parent, args, {}, { fieldName, parentType: typeName });
}

const post = resolveField("Query", "post", undefined, { id: "p2" });
console.log(resolveField("Post", "title", post));      // default resolver
console.log(resolveField("Post", "createdAt", post));  // explicit resolver
console.log(resolveField("Post", "summary", post));    // no such property
const author = resolveField("Post", "author", post);
console.log(resolveField("User", "name", author));
console.log(resolveField("Query", "post", undefined, { id: "nope" }));`,
      expectedOutput: `Resolvers 101
2026-02-11
undefined
Ada
null`,
      explanation: `\`resolveField\` mimics the executor's lookup: use \`resolvers[Type][field]\` if present, otherwise the default resolver. \`Post.title\` and \`User.name\` have no resolver and simply read the property. \`Post.createdAt\` needs one because the row uses \`created_at\`. The value returned by \`Query.post\` becomes the \`parent\` of \`Post.author\`, which in turn becomes the parent of \`User.name\`: that is the resolver chain. In a real server, an \`undefined\` result for a schema field becomes \`null\` in the response (and an error if the field is non-null).`,
    },
    {
      id: "per-request-context",
      title: "Per-request context and async resolvers",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const db = {
  users: new Map([["u1", { id: "u1", name: "Ada", email: "ada@example.com" }]]),
  async findUser(id) {
    return this.users.get(id) ?? null;
  },
};

const resolvers = {
  Query: {
    me: (_parent, _args, ctx) => (ctx.viewerId ? ctx.db.findUser(ctx.viewerId) : null),
  },
  User: {
    // Field-level rule: only the owner sees their email
    email: (user, _args, ctx) => (ctx.viewerId === user.id ? user.email : null),
  },
};

// Called once per HTTP request by the server
function createContext(request) {
  const token = request.headers.authorization;
  return { db, viewerId: token === "Bearer ada-token" ? "u1" : null };
}

// Hand-executes: query { me { name email } }
async function runMe(request) {
  const ctx = createContext(request);
  const me = await resolvers.Query.me(undefined, {}, ctx); // a promise is fine
  if (me === null) return { me: null };
  return { me: { name: me.name, email: resolvers.User.email(me, {}, ctx) } };
}

console.log(await runMe({ headers: { authorization: "Bearer ada-token" } }));
console.log(await runMe({ headers: {} }));`,
      expectedOutput: `{ me: { name: 'Ada', email: 'ada@example.com' } }
{ me: null }`,
      explanation: `\`createContext\` runs per request and derives the viewer from the request headers (a stand-in for real token verification). Both resolvers read \`ctx\` rather than globals, so two concurrent requests can never see each other's viewer. \`Query.me\` returns a promise; the executor awaits it before resolving child fields. Real servers execute the selection automatically; \`runMe\` just makes the order visible.`,
    },
    {
      id: "resolve-type",
      title: "Resolving a union with __resolveType",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// union SearchResult = Post | User
const resolvers = {
  SearchResult: {
    __resolveType(obj) {
      if (typeof obj.__typename === "string") return obj.__typename; // tagged by the data layer
      if ("title" in obj) return "Post";
      if ("name" in obj) return "User";
      return null; // executor raises an error for this item
    },
  },
};

// { search(term: "a") { __typename ... on Post { title } ... on User { name } } }
const fieldsByType = { Post: ["title"], User: ["name"] };
const results = [
  { id: "p1", title: "Hello GraphQL" },
  { id: "u1", name: "Ada" },
  { __typename: "User", id: "u2", name: "Grace", title: "Admiral" },
];

for (const item of results) {
  const typeName = resolvers.SearchResult.__resolveType(item);
  const out = { __typename: typeName };
  for (const field of fieldsByType[typeName]) out[field] = item[field];
  console.log(out);
}`,
      expectedOutput: `{ __typename: 'Post', title: 'Hello GraphQL' }
{ __typename: 'User', name: 'Ada' }
{ __typename: 'User', name: 'Grace' }`,
      explanation: `For each item, the executor asks \`__resolveType\` for the concrete type name and then applies only the inline fragment for that type. The third item shows why **duck typing is fragile**: a user with a \`title\` property would have been misclassified as a \`Post\` if the data layer had not tagged it with \`__typename\`. Prefer explicit tags (or \`instanceof\` checks on domain classes) over guessing from property names.`,
    },
    {
      id: "thin-resolvers-apollo",
      title: "Thin resolvers with typed context in Apollo Server",
      level: "real-world",
      language: "typescript",
      filename: "src/server.ts",
      code: `import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { typeDefs } from "./schema";
import type { Resolvers } from "./generated/graphql"; // GraphQL Code Generator output
import { createLoaders, type Loaders } from "./loaders";
import { PostService } from "./services/post-service";
import { verifyToken, type Viewer } from "./auth";

export interface Context {
  viewer: Viewer | null;
  loaders: Loaders;
  posts: PostService;
}

const resolvers: Resolvers<Context> = {
  Query: {
    // translate GraphQL -> service call; no SQL, no policy logic here
    post: (_parent, { id }, { posts, viewer }) => posts.findVisible(viewer, id),
  },
  Mutation: {
    publishPost: (_parent, { id }, { posts, viewer }) => posts.publish(viewer, id),
  },
  Post: {
    author: (post, _args, { loaders }) => loaders.userById.load(post.authorId),
  },
};

const server = new ApolloServer<Context>({ typeDefs, resolvers });

const { url } = await startStandaloneServer(server, {
  // runs once per request: never return a shared, mutable object here
  context: async ({ req }) => {
    const viewer = await verifyToken(req.headers.authorization);
    return { viewer, loaders: createLoaders(), posts: new PostService(viewer) };
  },
  listen: { port: 4000 },
});
console.log("GraphQL ready at " + url);`,
      explanation: `This is the shape most production servers converge on. The \`context\` function builds a fresh object per request containing the viewer, new DataLoaders and services. Resolvers are one-liners that call services, and generated \`Resolvers<Context>\` types (from GraphQL Code Generator) make \`parent\`, \`args\` and the return value type-safe against the schema. NestJS GraphQL reaches the same structure with \`@Resolver\` classes and injected services.`,
    },
  ],

  internals: `In graphql-js, building a schema from SDL plus a resolver map (\`makeExecutableSchema\`) copies each function onto the field definition's \`resolve\` property, and \`__resolveType\` onto the abstract type's \`resolveType\`. At execution time, \`executeField\` reads \`fieldDef.resolve ?? defaultFieldResolver\`, builds the \`info\` object (\`GraphQLResolveInfo\`), and calls the resolver with \`(source, args, contextValue, info)\`. Arguments are computed by \`getArgumentValues\`, which coerces literals and variables against the argument types and applies defaults.

If the resolver returns a promise, graphql-js keeps the result as a promise and waits for it in \`completeValue\`; if every resolver in a request is synchronous, the whole execution returns synchronously with no promise overhead. A thrown error or rejected promise is turned into a \`GraphQLError\` with the field's \`path\` and source \`locations\` (see the next lesson). For abstract types, \`completeAbstractValue\` calls \`resolveType\` (or the default, which checks \`__typename\` then each type's \`isTypeOf\`) and verifies the result is a possible type of that interface or union.`,

  mistakes: [
    {
      title: "Sharing one context object between requests",
      explanation: `Creating the context (or its DataLoaders) at module load time means every request shares it. The viewer of one request, and rows cached for them, become visible to the next. Always build context inside the per-request function.`,
      wrong: {
        language: "javascript",
        code: `const context = { loaders: createLoaders() }; // created once at startup

const server = new ApolloServer({ typeDefs, resolvers });
startStandaloneServer(server, {
  context: async ({ req }) => {
    context.viewer = await verifyToken(req.headers.authorization); // races across requests
    return context;
  },
});`,
      },
      right: {
        language: "javascript",
        code: `startStandaloneServer(server, {
  context: async ({ req }) => ({
    viewer: await verifyToken(req.headers.authorization),
    loaders: createLoaders(), // fresh per request
  }),
});`,
      },
    },
    {
      title: "Expecting the default resolver to map different names",
      explanation: `The default resolver reads exactly \`parent[fieldName]\`. A database row with \`created_at\` or a nested shape like \`profile.displayName\` silently resolves to \`undefined\`, which becomes \`null\` (or a non-null error). Add an explicit field resolver, or map rows to domain objects in the data layer.`,
      wrong: {
        language: "javascript",
        code: `// schema: type Post { createdAt: String! }
const resolvers = { Query: { post: () => db.query("SELECT * FROM posts WHERE id = 1") } };
// row is { id: 1, created_at: "..." } -> "Cannot return null for non-nullable field Post.createdAt."`,
      },
      right: {
        language: "javascript",
        code: `const resolvers = {
  Query: { post: () => db.query("SELECT * FROM posts WHERE id = 1") },
  Post: { createdAt: (row) => row.created_at },
};`,
      },
    },
    {
      title: "Putting business rules in individual resolvers",
      explanation: `If \`Query.post\` checks "drafts are visible only to the author" but \`User.posts\` and \`Query.search\` do not, the rule can be bypassed simply by asking for the data through another path in the graph. Put the rule in a service or the data layer that every path uses.`,
    },
    {
      title: "Returning a type name that is not a member of the union",
      explanation: `\`__resolveType\` must return the name of a possible type exactly as declared in the schema (\`"Post"\`, not \`"post"\` or a class). Otherwise the request fails with *Abstract type "SearchResult" must resolve to an Object type at runtime*. Tag objects with \`__typename\` in the data layer when shapes overlap.`,
    },
  ],

  bestPractices: [
    "Keep resolvers thin: read `args` and `context`, call a service, return the result.",
    "Build context once per request, including fresh DataLoader instances; never mutate a module-level context.",
    "Rely on the default resolver for same-named properties; add field resolvers only for renames, relations, computed values and field-level rules.",
    "Return domain objects or rows from parent resolvers and let child field resolvers load relations lazily (with DataLoader).",
    "Generate resolver types from the schema (GraphQL Code Generator, or a code-first library) so parent/args/return types cannot drift.",
    "Resolve abstract types explicitly with `__typename` tags or `instanceof`, not by guessing from optional properties.",
  ],

  interview: [
    {
      question: "What are the four arguments of a resolver and what is each one for?",
      answer: `\`parent\` is the value returned by the parent field's resolver (the \`rootValue\` for root fields). \`args\` holds the field's arguments, coerced and validated against the schema. \`context\` is a per-request object shared by all resolvers, used for the viewer, services and DataLoaders. \`info\` is execution metadata: field name, return and parent type, response path, the field's AST nodes, fragments, variables and the schema. It is used by tracing, caching and lookahead tools.`,
      level: "beginner",
    },
    {
      question: "What happens when a field has no resolver?",
      answer: `The executor uses the default field resolver, which returns \`parent[fieldName]\`, calling it as a method with \`(args, context, info)\` if it is a function. That is why scalar fields on plain objects rarely need resolvers. If the property does not exist the value is \`undefined\`, which is completed as \`null\` and raises an error if the field is non-null.`,
      level: "intermediate",
    },
    {
      question: "Why must the context be created per request, and what typically goes in it?",
      answer: `Every resolver in a request shares the context, so it is the right place for request-scoped state: the authenticated viewer, DataLoaders whose caches must not outlive the request, and services configured for that viewer. Sharing it across requests would leak identities and cached data between users and create race conditions under concurrency.`,
      level: "intermediate",
    },
    {
      question: "How does the server know which fragment to apply for an item of a union or interface type?",
      answer: `The executor needs the concrete object type. It calls the abstract type's \`resolveType\` (\`__resolveType\` in a resolver map), or, if absent, the default type resolver, which uses the object's \`__typename\` property or tries each possible type's \`isTypeOf\`. The result must be a member type; then only selections whose type condition matches that type are executed.`,
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "implement-resolve-field",
      kind: "code",
      language: "javascript",
      title: "Implement field resolution with a default resolver",
      difficulty: "easy",
      prompt: `Write \`resolveField(resolvers, typeName, fieldName, parent, args, context)\` that behaves like the executor's resolver lookup:

- If \`resolvers[typeName][fieldName]\` exists, call it with \`(parent, args, context, info)\` where \`info\` is \`{ fieldName, parentType: typeName }\`.
- Otherwise use the default resolver: read \`parent[fieldName]\`; if it is a function, call it **as a method of parent** with \`(args, context, info)\`.
- Return whatever the resolver returns (it may be a promise).`,
      requirements: [
        "Look up the resolver by type name and field name; tolerate types with no entry in the map",
        "Pass all four arguments to explicit resolvers",
        "The default resolver reads the same-named property and calls functions with `this` bound to the parent",
      ],
      starter: `function resolveField(resolvers, typeName, fieldName, parent, args, context) {
  // look up resolvers[typeName][fieldName], otherwise fall back to the default resolver
  return parent[fieldName];
}`,
      hints: [
        "Optional chaining (`resolvers[typeName]?.[fieldName]`) handles types that have no entry at all.",
        "For the default resolver, check `typeof value === \"function\"` and use `value.call(parent, args, context, info)`.",
      ],
      solution: `function resolveField(resolvers, typeName, fieldName, parent, args, context) {
  const info = { fieldName, parentType: typeName };
  const resolve = resolvers[typeName]?.[fieldName];
  if (resolve) return resolve(parent, args, context, info);
  const value = parent[fieldName];
  return typeof value === "function" ? value.call(parent, args, context, info) : value;
}`,
      tests: [
        {
          description: "default resolver reads a property",
          call: `resolveField({}, "Post", "title", { title: "Hello" }, {}, {})`,
          expected: "Hello",
        },
        {
          description: "explicit resolver receives parent and args",
          call: `resolveField({ Post: { excerpt: (p, a) => p.body.slice(0, a.length) } }, "Post", "excerpt", { body: "GraphQL rocks" }, { length: 7 }, {})`,
          expected: "GraphQL",
        },
        {
          description: "explicit resolver receives context and info",
          call: `resolveField({ User: { email: (u, a, ctx, info) => ctx.viewer + ":" + info.parentType + "." + info.fieldName } }, "User", "email", {}, {}, { viewer: "u1" })`,
          expected: "u1:User.email",
        },
        {
          description: "default resolver calls methods with this = parent",
          call: `resolveField({}, "User", "fullName", { first: "Ada", last: "Lovelace", fullName() { return this.first + " " + this.last; } }, {}, {})`,
          expected: "Ada Lovelace",
          hidden: true,
        },
        {
          description: "missing property resolves to undefined (null in JSON)",
          call: `resolveField({ Post: {} }, "Post", "missing", {}, {}, {}) === undefined`,
          expected: true,
          hidden: true,
        },
      ],
      explanation: `This is the core of graphql-js's \`executeField\`: \`fieldDef.resolve ?? defaultFieldResolver\`. The default resolver's method-call behaviour is what allows domain classes with getters or methods to be returned directly from parent resolvers.`,
    },
    {
      id: "blog-resolver-map",
      kind: "code",
      language: "javascript",
      title: "Write a resolver map for a blog",
      difficulty: "medium",
      prompt: `Given the in-memory \`DB\` below, implement \`createResolvers(db)\` returning a resolver map for this schema:

\`\`\`graphql
type Query { post(id: ID!): Post  postsByAuthor(authorId: ID!): [Post!]! }
type Post { id: ID! title: String! author: User! publishedAt: String }
type User { id: ID! name: String! posts: [Post!]! }
\`\`\`

- \`Query.post\` returns the post or \`null\`.
- \`Query.postsByAuthor\` returns that author's posts (empty array if none).
- \`Post.author\` resolves the user from \`authorId\`.
- \`Post.publishedAt\` reads the \`published_at\` column.
- \`User.posts\` returns the user's posts.`,
      requirements: [
        "Return an object keyed by type name, then field name",
        "Use the `parent` argument in Post and User field resolvers",
        "Do not add resolvers for fields that the default resolver already handles (id, title, name)",
      ],
      starter: `const DB = {
  users: [{ id: "u1", name: "Ada" }, { id: "u2", name: "Grace" }],
  posts: [
    { id: "p1", title: "Intro", authorId: "u1", published_at: "2026-03-01" },
    { id: "p2", title: "Draft", authorId: "u1", published_at: null },
    { id: "p3", title: "Compilers", authorId: "u2", published_at: "2026-04-12" },
  ],
};

function createResolvers(db) {
  return {
    Query: {
      post: (_parent, args) => db.posts.find((p) => p.id === args.id),
    },
  };
}`,
      hints: [
        "`Query.post` must return `null` (not `undefined`) when nothing matches: use `?? null`.",
        "Field resolvers receive the parent row as the first argument: `author: (post) => db.users.find((u) => u.id === post.authorId)`.",
      ],
      solution: `const DB = {
  users: [{ id: "u1", name: "Ada" }, { id: "u2", name: "Grace" }],
  posts: [
    { id: "p1", title: "Intro", authorId: "u1", published_at: "2026-03-01" },
    { id: "p2", title: "Draft", authorId: "u1", published_at: null },
    { id: "p3", title: "Compilers", authorId: "u2", published_at: "2026-04-12" },
  ],
};

function createResolvers(db) {
  return {
    Query: {
      post: (_parent, args) => db.posts.find((p) => p.id === args.id) ?? null,
      postsByAuthor: (_parent, args) => db.posts.filter((p) => p.authorId === args.authorId),
    },
    Post: {
      author: (post) => db.users.find((u) => u.id === post.authorId),
      publishedAt: (post) => post.published_at,
    },
    User: {
      posts: (user) => db.posts.filter((p) => p.authorId === user.id),
    },
  };
}`,
      tests: [
        {
          description: "Query.post returns a post",
          call: `createResolvers(DB).Query.post(undefined, { id: "p3" }).title`,
          expected: "Compilers",
        },
        {
          description: "Query.post returns null for an unknown id",
          call: `createResolvers(DB).Query.post(undefined, { id: "zz" })`,
          expected: null,
        },
        {
          description: "Post.author follows authorId",
          call: `createResolvers(DB).Post.author(DB.posts[2]).name`,
          expected: "Grace",
        },
        {
          description: "Post.publishedAt maps the column",
          call: `DB.posts.map((p) => createResolvers(DB).Post.publishedAt(p))`,
          expected: ["2026-03-01", null, "2026-04-12"],
        },
        {
          description: "User.posts and Query.postsByAuthor",
          call: `[createResolvers(DB).User.posts(DB.users[0]).map((p) => p.id), createResolvers(DB).Query.postsByAuthor(undefined, { authorId: "u9" })]`,
          expected: [["p1", "p2"], []],
          hidden: true,
        },
      ],
      explanation: `Root resolvers use \`args\`; type field resolvers use \`parent\`. Fields like \`id\`, \`title\` and \`name\` are handled by the default resolver. Note that \`Post.author\` here performs one lookup per post: with a real database that is the N+1 problem solved later in this module with DataLoader.`,
    },
    {
      id: "design-context-factory",
      kind: "self-check",
      language: "typescript",
      title: "Design a per-request context factory",
      difficulty: "medium",
      prompt: `Design the \`context\` function for a blog API served by Apollo Server (or GraphQL Yoga). It must authenticate the request from a bearer token, expose the viewer, create request-scoped DataLoaders for users and posts, and provide services that enforce visibility rules. Write the \`Context\` interface and the factory, and show one resolver that uses it.`,
      requirements: [
        "A typed `Context` interface",
        "Context built inside the per-request callback",
        "Fresh loaders per request",
        "One thin resolver using the context",
      ],
      hints: [
        "Anonymous requests should still get a context, with `viewer: null`, so public fields work.",
        "Pass the viewer into services so policy checks live in one place, not in each resolver.",
      ],
      checklist: [
        "The context object is created inside the per-request callback, never at module scope",
        "An invalid or missing token yields `viewer: null` rather than throwing for public queries",
        "DataLoaders are constructed inside the factory (new instances per request)",
        "Resolvers only read args/context and call a service; no SQL or policy logic in the resolver",
        "The `Context` type is used as the server's generic so resolvers are typed",
      ],
      solution: `import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import DataLoader from "dataloader";

export interface Context {
  viewer: { id: string; role: "reader" | "admin" } | null;
  loaders: {
    userById: DataLoader<string, User | null>;
    postById: DataLoader<string, Post | null>;
  };
  posts: PostService;
}

async function buildContext(authorization: string | undefined): Promise<Context> {
  const viewer = authorization ? await verifyBearerToken(authorization).catch(() => null) : null;
  return {
    viewer,
    loaders: {
      userById: new DataLoader((ids) => userRepo.findByIds(ids)),
      postById: new DataLoader((ids) => postRepo.findByIds(ids)),
    },
    posts: new PostService(postRepo, viewer),
  };
}

const resolvers = {
  Query: {
    post: (_p: unknown, args: { id: string }, ctx: Context) => ctx.posts.findVisible(args.id),
  },
};

const server = new ApolloServer<Context>({ typeDefs, resolvers });
await startStandaloneServer(server, {
  context: ({ req }) => buildContext(req.headers.authorization),
});`,
      explanation: `The context is the request's dependency container. Building it per request isolates users from each other and bounds the lifetime of loader caches. Turning auth failures into \`viewer: null\` lets public fields keep working while protected fields reject the request (see *Authentication and authorization* in module 3).`,
    },
  ],

  quiz: [
    {
      id: "res-parent",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In the query `{ post(id: 1) { author { name } } }`, what is the `parent` argument passed to the `User.name` resolver?",
      options: ["The root value", "The value returned by Query.post", "The value returned by Post.author", "The args object { id: 1 }"],
      answer: 2,
      optionNotes: ["Only root fields receive the root value.", "That is the parent of `Post.author`, one level higher.", null, "Arguments arrive in `args`, not `parent`."],
      explanation: "Each resolver's parent is the value its parent field resolved to. `name` is selected inside `author`, so its parent is the user object returned by `Post.author`.",
    },
    {
      id: "res-default-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "The schema declares `type Post { createdAt: String! }` and `Query.post` returns `{ id: 1, created_at: \"2026-01-01\" }`. No `Post.createdAt` resolver exists. What does `{ post(id: 1) { createdAt } }` return?",
      options: [
        "{ post: { createdAt: \"2026-01-01\" } }",
        "{ post: { createdAt: null } } with no errors",
        "{ post: null } plus an error about a non-nullable field",
        "A validation error before execution",
      ],
      answer: 2,
      explanation: "The default resolver reads `parent.createdAt`, which is undefined. A null for a non-null field is a field error that propagates to the nearest nullable parent (`post`), so `post` becomes null and the error is reported.",
    },
    {
      id: "res-context-scope",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "The `context` object is shared by all resolvers within one request but should not be shared between requests.",
      answer: true,
      explanation: "Context is request-scoped. Sharing it across requests leaks viewers and cached data between users.",
    },
    {
      id: "res-resolve-type",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "In a schema-first resolver map, which special key do you define on a union or interface to return the concrete type name of a value?",
      accepted: ["__resolveType", "__resolvetype", "resolveType"],
      explanation: "`__resolveType(obj, context, info)` returns the concrete type name. The alternative is `__isTypeOf` on each object type, or a `__typename` property on the value.",
    },
    {
      id: "res-thin",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Drafts must be visible only to their author. Drafts are reachable through `Query.post`, `User.posts` and `Query.search`. Where should the rule live?",
      options: [
        "In Query.post only, since that is the main entry point",
        "In a shared service/data-layer function that every resolver calls",
        "In the client, by filtering drafts out",
        "In a schema directive on the Post type's title field",
      ],
      answer: 1,
      explanation: "In a graph, the same data is reachable through many paths. A rule enforced in one resolver can be bypassed through another, so it must live in a shared service or data layer.",
    },
  ],

  recap: [
    "A resolver produces the value of one field; signature `(parent, args, context, info)`; it may return a value or a promise.",
    "Fields without resolvers use the default resolver, which reads `parent[fieldName]` (calling it if it is a function).",
    "Each resolved value becomes the `parent` of the next level: resolvers form a chain shaped like the query.",
    "Context is created per request and carries the viewer, services and DataLoaders; never share it across requests.",
    "Unions and interfaces need `__resolveType`, `__isTypeOf` or a `__typename` tag to pick the concrete type.",
    "Keep resolvers thin and put business rules in services so every path through the graph enforces them.",
  ],

  flashcards: [
    { id: "fc-res-signature", kind: "syntax", front: "Resolver signature", back: "`(parent, args, context, info)`; returns a value, null, a list or a Promise." },
    { id: "fc-res-default", kind: "concept", front: "What does the default field resolver do?", back: "Returns `parent[info.fieldName]`; if that is a function, calls it with `(args, context, info)` and `this = parent`." },
    { id: "fc-res-context", kind: "concept", front: "What belongs in the GraphQL context?", back: "Request-scoped dependencies: authenticated viewer, fresh DataLoaders, services. Built once per request." },
    { id: "fc-res-abstract", kind: "definition", front: "`__resolveType`", back: "Function on an interface/union that returns the concrete object type name for a value, so the executor can apply the matching fragments." },
    { id: "fc-res-mistake", kind: "mistake", front: "Context created at module scope", back: "Leaks viewer and cached data between concurrent requests. Create it inside the per-request context callback." },
  ],

  references: [
    { label: "GraphQL Learn: Execution and resolvers", url: "https://graphql.org/learn/execution/" },
    { label: "Apollo Server: Resolvers", url: "https://www.apollographql.com/docs/apollo-server/data/resolvers" },
    { label: "Apollo Server: Context and contextValue", url: "https://www.apollographql.com/docs/apollo-server/data/context" },
    { label: "GraphQL Specification: Value Resolution", url: "https://spec.graphql.org/October2021/#sec-Value-Resolution" },
  ],
};

export default resolvers;
