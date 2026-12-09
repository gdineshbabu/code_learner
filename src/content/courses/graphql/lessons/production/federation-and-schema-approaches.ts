import type { Lesson } from "@/types/content";

const federationAndSchemaApproaches: Lesson = {
  slug: "federation-and-schema-approaches",
  title: "Schema-First vs Code-First, Federation and Operating the Graph",
  level: "advanced",
  minutes: 50,
  summary: "Choose between schema-first and code-first servers, split one graph across teams with Apollo Federation 2, and operate it with schema checks and per-resolver observability.",
  objectives: [
    "Compare schema-first (SDL + resolver map) and code-first (NestJS, Pothos, TypeGraphQL) and pick one for a team",
    "Generate end-to-end types with GraphQL Code Generator",
    "Explain how Federation 2 entities, @key and reference resolvers let a router join data from several subgraphs",
    "Run breaking-change checks and instrument resolvers for observability",
  ],
  keyConcepts: ["Schema-first", "Code-first", "GraphQL Code Generator", "Schema stitching", "Apollo Federation 2", "Subgraph / supergraph", "Entity and @key", "Reference resolver", "Query plan", "Schema registry and checks"],

  what: `This lesson covers two decisions that shape a GraphQL platform as it grows.

**How you author the schema.** In **schema-first** development you write SDL by hand and attach a resolver map whose shape matches it. In **code-first** development you write classes or builder calls in TypeScript and the library *generates* the SDL from them (NestJS with \`@nestjs/graphql\`, Pothos, TypeGraphQL).

**How many services serve the graph.** A single server is simplest. When many teams own different domains, **Apollo Federation 2** lets each team run a **subgraph** for its types; a **router** composes them into one **supergraph** and plans each client query across subgraphs. **Schema stitching** (\`@graphql-tools/stitch\`) is the older, gateway-configured alternative.

Both choices bring operational needs: a **schema registry** with breaking-change checks, and **observability** per operation and per field.`,

  why: `A schema is a contract used by many clients, often for years. The authoring style decides where drift can happen: schema-first can let SDL and resolvers disagree; code-first keeps them in one place but can hide the contract inside decorators. Teams need to make this choice deliberately, and they need generated types so resolvers and client code are checked against the schema.

At scale, one GraphQL server owned by one team becomes a bottleneck: every domain team must change the same codebase and deploy together. Federation keeps the single graph that clients love while letting the users team, posts team and comments team ship independently. That independence is only safe with automated composition and breaking-change checks, and with tracing that shows which subgraph and which resolver made a request slow.`,

  how: `- **Schema-first**: \`typeDefs\` (SDL) + \`resolvers\` (an object keyed by type and field) are combined with \`makeExecutableSchema\` from \`@graphql-tools/schema\` or passed directly to Apollo Server. Codegen produces TypeScript types for resolver signatures from the SDL.
- **Code-first**: decorated classes (\`@ObjectType\`, \`@Field\`) or builder calls describe types; resolvers are methods. At startup the library builds a \`GraphQLSchema\` object and can print SDL (NestJS \`autoSchemaFile\`). Types flow from your TypeScript models.
- **Federation**: each subgraph adds federation directives (\`@key\`, \`@shareable\`, \`@external\`, \`@requires\`) and exposes \`_entities\` / \`_service\` fields. A composition step (\`rover supergraph compose\` or a managed registry) validates and merges subgraph schemas into a supergraph. The router receives a client query, builds a **query plan** (which subgraph fetches, in what order), executes it, and merges results. To jump between subgraphs it sends entity **representations** (\`{ __typename: "User", id: "7" }\`) to the owning subgraph's \`_entities\` field, which calls that type's **reference resolver**.`,

  subtopics: [
    {
      title: "Schema-first",
      body: `You write the contract first, in SDL, and implement it. Strengths: the schema is readable by non-TypeScript people (mobile, product), design reviews happen on SDL diffs, and it is language-neutral. Risks: SDL and resolvers can drift (a typo in a resolver key silently falls back to the default resolver), so pair it with **GraphQL Code Generator** (\`@graphql-codegen/typescript-resolvers\`) to type every resolver against the SDL, and with tests. Popular stacks: Apollo Server or GraphQL Yoga with \`.graphql\` files, plus codegen.`,
      code: {
        language: "typescript",
        code: `import { makeExecutableSchema } from "@graphql-tools/schema";
import type { Resolvers } from "./generated/graphql"; // from GraphQL Code Generator

const typeDefs = /* GraphQL */ \`
  type Post { id: ID!  title: String!  author: User! }
  type User { id: ID!  name: String! }
  type Query { post(id: ID!): Post }
\`;

const resolvers: Resolvers = {
  Query: { post: (_p, { id }, ctx) => ctx.loaders.post.load(id) },
  Post: { author: (post, _a, ctx) => ctx.loaders.user.load(post.authorId) },
};

export const schema = makeExecutableSchema({ typeDefs, resolvers });`,
      },
    },
    {
      title: "Code-first with NestJS 11",
      body: `\`@nestjs/graphql\` with the Apollo (or Mercurius) driver supports both styles; code-first is the common choice in Nest projects. Classes decorated with \`@ObjectType()\` and \`@Field()\` define types, \`@Resolver(() => Post)\` classes hold \`@Query\`, \`@Mutation\` and \`@ResolveField\` methods, and \`autoSchemaFile\` writes the generated SDL to disk so it can still be reviewed and checked. Nest's dependency injection supplies services and request-scoped loaders. Other code-first libraries: **Pothos** (plugin-based builder with excellent inference, no decorators) and **TypeGraphQL** (decorators, similar to Nest).`,
      code: {
        language: "typescript",
        code: `@ObjectType()
export class Post {
  @Field(() => ID) id: string;
  @Field() title: string;
  authorId: string;                       // not exposed: no @Field
}

@Resolver(() => Post)
export class PostResolver {
  constructor(private readonly posts: PostService) {}

  @Query(() => Post, { nullable: true })
  post(@Args("id", { type: () => ID }) id: string) {
    return this.posts.findById(id);
  }

  @ResolveField(() => User)
  author(@Parent() post: Post, @Context() ctx: GqlContext) {
    return ctx.loaders.user.load(post.authorId);
  }
}

// app.module.ts
GraphQLModule.forRoot<ApolloDriverConfig>({ driver: ApolloDriver, autoSchemaFile: "schema.gql" });`,
      },
    },
    {
      title: "Choosing an approach",
      body: `| | Schema-first | Code-first |
|---|---|---|
| Source of truth | SDL files | TypeScript code |
| Type safety | Via codegen from SDL | Native, from your classes/builders |
| Drift risk | SDL vs resolvers (mitigated by codegen) | Generated SDL may change unnoticed (commit it, review diffs) |
| Readability for other teams | High | Requires printing the SDL |
| Good fit | Contract-driven, polyglot, design-first teams | TypeScript-only teams, NestJS apps, heavy reuse of models |

Either way, commit the printed SDL, run schema checks in CI, and use **client-side codegen** (\`@graphql-codegen/client-preset\`) so frontend operations are typed too. The choice matters less than keeping one source of truth.`,
    },
    {
      title: "Schema stitching vs Federation 2",
      body: `**Schema stitching** merges several remote schemas at a gateway; the gateway configuration knows how types connect (for example via merged types and key selections). It works with any GraphQL service but centralizes the join logic.

**Apollo Federation 2** pushes the join logic into the subgraphs themselves:

- An **entity** is a type with \`@key(fields: "id")\`; any subgraph can contribute fields to it.
- The subgraph that can look up an entity implements a **reference resolver** (\`__resolveReference\` in Apollo Subgraph, \`@ResolveReference()\` in NestJS).
- \`@shareable\` marks fields that more than one subgraph may resolve; \`@external\` + \`@requires\` let a subgraph compute a field from another subgraph's data; \`@override\` migrates a field between subgraphs.
- Each subgraph opts in with \`extend schema @link(url: "https://specs.apollo.dev/federation/v2.9", import: [...])\` (pick the version your router supports).

The router (Apollo's Rust-based Router, or alternatives such as Hive Gateway and WunderGraph Cosmo, which implement the same federation spec) composes the supergraph and executes query plans.`,
      code: {
        language: "graphql",
        code: `# users subgraph
extend schema @link(url: "https://specs.apollo.dev/federation/v2.9", import: ["@key"])
type User @key(fields: "id") { id: ID!  name: String! }

# posts subgraph: owns Post and contributes User.posts
extend schema @link(url: "https://specs.apollo.dev/federation/v2.9", import: ["@key"])
type Post @key(fields: "id") { id: ID!  title: String!  author: User! }
type User @key(fields: "id") { id: ID!  posts: [Post!]! }
type Query { post(id: ID!): Post  feed(first: Int = 10): [Post!]! }`,
      },
    },
    {
      title: "Query plans and entity resolution",
      body: `For \`{ feed { title author { name posts { title } } } }\` the router plans:

1. Fetch from **posts**: \`feed { title author { __typename id } }\` (the subgraph only knows the author's key).
2. Fetch from **users**: \`_entities(representations: [{ __typename: "User", id: "7" }, …]) { ... on User { name } }\`. All authors go in **one** batched call; this is federation's built-in protection against cross-service N+1, but the reference resolver must itself use a DataLoader, or it will query the database once per representation.
3. Fetch from **posts** again for \`User.posts\`, then merge everything into the response shape.

Plans can run fetches in parallel when they do not depend on each other. Keep plans shallow by putting fields that are read together in the same subgraph; every hop adds latency.`,
    },
    {
      title: "Schema registry, checks and observability",
      body: `In a multi-team graph, **composition** and **breaking-change detection** must run in CI before deploy:

- **Breaking for clients**: removing a field or type, renaming, changing an output field from non-null to nullable or to an incompatible type, adding a required argument or required input field, removing an enum value.
- **Safe**: adding fields, types, optional arguments, and making an output field non-null (when the data truly never is null).
- Tools: \`rover subgraph check\` against GraphOS (which also checks against real client usage), GraphQL Hive, and \`graphql-inspector diff\`. Use \`@deprecated\` and usage metrics to retire fields (see module 3 on schema evolution).

**Observability**: require operation names (\`query PostPage\`) so metrics group by operation, record per-field timings (Apollo usage reporting, \`@opentelemetry/instrumentation-graphql\`, envelop's OpenTelemetry plugin), and propagate trace context from the router into subgraphs so one trace shows the whole query plan.`,
    },
  ],

  syntax: {
    body: "A federated subgraph in NestJS 11 (code-first). `autoSchemaFile: { federation: 2 }` emits the federation `@link` for you.",
    code: {
      language: "typescript",
      filename: "users/user.resolver.ts",
      code: `@ObjectType()
@Directive('@key(fields: "id")')
export class User {
  @Field(() => ID) id: string;
  @Field() name: string;
}

@Resolver(() => User)
export class UserResolver {
  constructor(private readonly users: UserService) {}

  @ResolveReference()
  resolveReference(ref: { __typename: "User"; id: string }, @Context() ctx: GqlContext) {
    return ctx.loaders.user.load(ref.id);   // batched: _entities may contain hundreds of refs
  }
}

// users/app.module.ts
GraphQLModule.forRoot<ApolloFederationDriverConfig>({
  driver: ApolloFederationDriver,
  autoSchemaFile: { federation: 2 },
});`,
    },
  },

  examples: [
    {
      id: "code-first-builder",
      title: "A tiny code-first builder that prints SDL",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Code-first: types are defined as data/code; SDL is an output, not an input.
const types = [];

function objectType(name, fields) {
  types.push({ name, fields });
  return name;
}

const User = objectType("User", {
  id: { type: "ID!" },
  name: { type: "String!" },
});
objectType("Post", {
  id: { type: "ID!" },
  title: { type: "String!" },
  author: { type: User + "!", resolve: (post) => ({ id: post.authorId }) },
});

function printSchema() {
  return types
    .map((t) => {
      const lines = Object.entries(t.fields).map(([f, def]) => "  " + f + ": " + def.type);
      return "type " + t.name + " {\\n" + lines.join("\\n") + "\\n}";
    })
    .join("\\n");
}

console.log(printSchema());`,
      expectedOutput: `type User {
  id: ID!
  name: String!
}
type Post {
  id: ID!
  title: String!
  author: User!
}`,
      explanation: `Type definitions and resolvers live together (\`author\` carries its \`resolve\` function), and the SDL is **generated**. Real code-first libraries work the same way: Pothos builder calls or NestJS decorators produce \`GraphQLObjectType\` instances, and \`printSchema\` turns them into the SDL file you commit and review.`,
    },
    {
      id: "federated-entities",
      title: "A router resolving entities across two subgraphs",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// users subgraph: owns User and can resolve it by key
const usersDb = { "7": { id: "7", name: "Ada" }, "9": { id: "9", name: "Linus" } };
const usersSubgraph = {
  _entities(representations) {
    return representations.map((ref) => {
      if (ref.__typename === "User") return usersDb[ref.id];   // __resolveReference
      return null;
    });
  },
};

// posts subgraph: owns Post and only knows the author's key
const postsSubgraph = {
  feed() {
    return [
      { title: "Intro to GraphQL", author: { __typename: "User", id: "7" } },
      { title: "DataLoader deep dive", author: { __typename: "User", id: "9" } },
      { title: "Federation 2", author: { __typename: "User", id: "7" } },
    ];
  },
};

// router: executes the query plan for { feed { title author { name } } }
function executePlan() {
  const feed = postsSubgraph.feed();
  console.log("Fetch(posts): feed { title author { __typename id } }");

  const keys = [...new Set(feed.map((p) => p.author.id))];
  const reps = keys.map((id) => ({ __typename: "User", id }));
  console.log("Fetch(users): _entities x" + reps.length + " in one request");
  const users = usersSubgraph._entities(reps);

  const byId = new Map(users.map((u) => [u.id, u]));
  return feed.map((p) => ({ title: p.title, author: { name: byId.get(p.author.id).name } }));
}

for (const post of executePlan()) console.log(post.title + " by " + post.author.name);`,
      expectedOutput: `Fetch(posts): feed { title author { __typename id } }
Fetch(users): _entities x2 in one request
Intro to GraphQL by Ada
DataLoader deep dive by Linus
Federation 2 by Ada`,
      explanation: `The posts subgraph returns only the author's **key** (a representation). The router deduplicates the representations, sends them in a single \`_entities\` call to the users subgraph, and merges the names back. Three posts cost two subgraph requests, not four. Inside the users subgraph, \`_entities\` should still call a DataLoader so the lookups become one database query.`,
    },
    {
      id: "resolver-tracing",
      title: "Instrumenting resolvers for per-field metrics",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const stats = new Map(); // "Type.field" -> call count

function instrument(resolvers) {
  const wrapped = {};
  for (const [type, fields] of Object.entries(resolvers)) {
    wrapped[type] = {};
    for (const [field, fn] of Object.entries(fields)) {
      const key = type + "." + field;
      wrapped[type][field] = async (...args) => {
        stats.set(key, (stats.get(key) ?? 0) + 1);
        return fn(...args);                     // real tracing would also time this and open a span
      };
    }
  }
  return wrapped;
}

const resolvers = instrument({
  Query: { feed: async () => [{ id: "1", authorId: "7" }, { id: "2", authorId: "7" }, { id: "3", authorId: "9" }] },
  Post: { author: async (post) => ({ id: post.authorId }) },
});

// Minimal execution of { feed { author { id } } }
const posts = await resolvers.Query.feed();
await Promise.all(posts.map((p) => resolvers.Post.author(p)));

console.log(stats);`,
      expectedOutput: `Map(2) { 'Query.feed' => 1, 'Post.author' => 3 }`,
      explanation: `Wrapping every resolver is how tracing plugins work: they intercept each field execution and record timing, errors and call counts per \`Type.field\` path. Seeing \`Post.author\` called once per post is exactly the signal that points you to a missing DataLoader. Production tools (OpenTelemetry instrumentation, Apollo usage reporting) also attach the operation name, which is why unnamed operations make dashboards useless.`,
    },
    {
      id: "rover-ci",
      title: "Composition and checks in CI",
      level: "real-world",
      language: "yaml",
      filename: ".github/workflows/posts-subgraph.yml",
      code: `name: posts-subgraph
on: [pull_request]
jobs:
  schema-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24 }
      - run: npm ci && npm run print-schema        # writes schema.graphql from code-first types
      - run: curl -sSL https://rover.apollo.dev/nix/latest | sh
      - run: ~/.rover/bin/rover subgraph check my-graph@prod --name posts --schema schema.graphql
        env:
          APOLLO_KEY: \${{ secrets.APOLLO_KEY }}`,
      explanation: `On each pull request the posts team prints its subgraph SDL and asks the registry two questions: does it still **compose** with the other subgraphs, and does it **break** any operation that real clients sent recently? Only then can the team deploy independently. Equivalent flows exist with GraphQL Hive (\`hive schema:check\`) or \`graphql-inspector diff\` against the committed SDL.`,
    },
  ],

  internals: `A federated subgraph is an ordinary GraphQL server with two extra root fields added by the subgraph library: \`_service { sdl }\`, which returns the subgraph's SDL including federation directives (used for composition), and \`_entities(representations: [_Any!]!): [_Entity]!\`, where \`_Entity\` is a union of every type with \`@key\`. For each representation, the library reads \`__typename\`, finds that type's reference resolver and calls it with the representation; the router then continues executing the remaining selections on the returned objects.

Composition takes every subgraph SDL, merges type definitions, checks that shared fields are compatible and marked \`@shareable\`, and verifies **satisfiability**: that every field in the supergraph can actually be reached by some query plan. The output is a supergraph SDL annotated with \`@join__*\` directives that tell the router which subgraph resolves which field and with which key. The router's query planner walks the client operation against this annotated schema and produces a tree of \`Fetch\`, \`Sequence\`, \`Parallel\` and \`Flatten\` nodes, which it caches per operation, so planning cost is paid once per distinct operation.

Code-first libraries build the same \`GraphQLSchema\` object that \`buildSchema(sdl)\` would; NestJS reads decorator metadata (via \`reflect-metadata\`) at bootstrap, constructs \`GraphQLObjectType\`s, and if \`autoSchemaFile\` is set, prints them with graphql-js's \`printSchema\`.`,

  mistakes: [
    {
      title: "Reference resolvers without batching",
      explanation: `The router batches all representations into one \`_entities\` call, but a naive reference resolver queries the database once per representation, recreating N+1 inside the subgraph.`,
      wrong: {
        language: "typescript",
        code: `User: {
  __resolveReference: (ref, ctx) => ctx.db.user.findUnique({ where: { id: ref.id } }),
}`,
      },
      right: {
        language: "typescript",
        code: `User: {
  __resolveReference: (ref, ctx) => ctx.loaders.user.load(ref.id), // one WHERE id IN (...) query
}`,
      },
    },
    {
      title: "Splitting subgraphs by technical layer instead of domain",
      explanation: `Subgraphs such as "database-graph" and "cache-graph" force almost every query to hop across services. Split by **domain ownership** (users, posts, billing) so that fields read together usually live together and each team owns its slice end to end.`,
    },
    {
      title: "Never reviewing generated SDL in code-first projects",
      explanation: `Changing a TypeScript property from \`string\` to \`string | null\` (with \`nullable: true\`) is a one-line refactor that silently becomes a breaking schema change. Commit the generated SDL and run schema checks so contract changes are visible in pull requests.`,
      wrong: {
        language: "text",
        code: `schema.gql in .gitignore; no schema check in CI`,
      },
      right: {
        language: "text",
        code: `schema.gql committed; CI runs graphql-inspector diff or rover subgraph check`,
      },
    },
    {
      title: "Using federation for a single small team",
      explanation: `Federation adds a router, composition, a registry and cross-service latency. For one team and one deployable, a modular monolith (one server with feature modules) is simpler and faster. Adopt federation when organizational boundaries demand independent deploys.`,
    },
  ],

  bestPractices: [
    "Pick one source of truth (SDL or code) and generate everything else: resolver types, client types and committed SDL.",
    "Use GraphQL Code Generator for both server resolver types (schema-first) and client operations (any approach).",
    "Split subgraphs by domain ownership and keep fields that are read together in the same subgraph to keep query plans shallow.",
    "Back every reference resolver with a DataLoader; `_entities` calls can carry hundreds of representations.",
    "Run composition and breaking-change checks against real client usage in CI before any subgraph deploys.",
    "Require named operations and propagate trace context from router to subgraphs so latency can be attributed per field and per service.",
  ],

  interview: [
    {
      question: "Schema-first or code-first: how do you choose?",
      answer: `Schema-first makes the SDL the contract: easy to review across teams and languages, but resolvers can drift unless codegen types them. Code-first derives the schema from TypeScript (NestJS, Pothos, TypeGraphQL): strong inference and less duplication, but the contract is implicit unless you print and review the SDL. In a TypeScript/NestJS team I'd go code-first with committed generated SDL and CI schema checks; in a contract-driven, multi-language organization, schema-first with codegen.`,
      level: "intermediate",
    },
    {
      question: "Explain how Apollo Federation resolves a field owned by another subgraph.",
      answer: `Types shared across subgraphs are entities marked with \`@key\`. When a query crosses a boundary, the subgraph that owns the parent returns only the key fields plus \`__typename\` (a representation). The router, following its query plan, sends all representations in one \`_entities\` request to the subgraph that contributes the requested fields; that subgraph's reference resolver loads each entity, and the router merges the results into the response. Composition has verified ahead of time that such a plan exists.`,
      level: "advanced",
    },
    {
      question: "Which schema changes are breaking, and how do you prevent them in a federated graph?",
      answer: `Breaking: removing or renaming fields/types/enum values, changing a field's type incompatibly, making an output field nullable (clients assumed non-null), adding required arguments or required input fields. Safe: additions, optional arguments, deprecations. Prevent them with a schema registry: CI runs composition and a check against recent client operations (rover subgraph check, GraphQL Hive), and fields are retired via \`@deprecated\` plus usage monitoring before removal.`,
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "breaking-changes",
      kind: "code",
      language: "javascript",
      title: "Detect breaking schema changes",
      difficulty: "hard",
      prompt: `Schemas are given as \`{ TypeName: { fieldName: "TypeString" } }\` where non-null types end with \`!\` (for example \`"String!"\`, \`"[Post!]!"\`). Implement \`breakingChanges(oldSchema, newSchema)\` returning a **sorted** array of messages:

- \`"Type removed: T"\` when a type disappears.
- \`"Field removed: T.f"\` when a field of a surviving type disappears.
- \`"Field became nullable: T.f"\` when the old type ended with \`!\` and the new type is the old type without the trailing \`!\`.
- \`"Field type changed: T.f"\` for any other type difference.

Added types and fields, and nullable → non-null, are **not** breaking.`,
      requirements: [
        "Return messages sorted alphabetically",
        "Do not report removed fields of a removed type separately",
        "Treat nullable to non-null output changes as safe",
      ],
      input: `breakingChanges({ Post: { title: "String!" } }, { Post: { title: "String" } })`,
      expectedOutput: `[ 'Field became nullable: Post.title' ]`,
      hints: [
        "Loop over old types; if the type is missing in the new schema, report it and continue.",
        "For each old field compare old vs new type strings: missing → removed; old === new + \"!\" → became nullable; new === old + \"!\" → safe; otherwise changed.",
      ],
      starter: `function breakingChanges(oldSchema, newSchema) {
  return [];
}`,
      solution: `function breakingChanges(oldSchema, newSchema) {
  const out = [];
  for (const [type, fields] of Object.entries(oldSchema)) {
    const next = newSchema[type];
    if (!next) {
      out.push("Type removed: " + type);
      continue;
    }
    for (const [field, oldType] of Object.entries(fields)) {
      const newType = next[field];
      if (newType === undefined) out.push("Field removed: " + type + "." + field);
      else if (newType === oldType || newType === oldType + "!") continue;
      else if (oldType === newType + "!") out.push("Field became nullable: " + type + "." + field);
      else out.push("Field type changed: " + type + "." + field);
    }
  }
  return out.sort();
}`,
      tests: [
        { description: "no changes", call: `breakingChanges({ Post: { id: "ID!" } }, { Post: { id: "ID!", title: "String" } })`, expected: [] },
        { description: "nullable output is breaking", call: `breakingChanges({ Post: { title: "String!" } }, { Post: { title: "String" } })`, expected: ["Field became nullable: Post.title"] },
        { description: "non-null tightening is safe", call: `breakingChanges({ Post: { title: "String" } }, { Post: { title: "String!" } })`, expected: [] },
        {
          description: "removals and type changes, sorted",
          call: `breakingChanges({ User: { id: "ID!", name: "String!" }, Post: { id: "ID!", tags: "[String!]!" }, Draft: { id: "ID!" } }, { User: { id: "ID!" }, Post: { id: "ID!", tags: "String" } })`,
          expected: ["Field removed: User.name", "Field type changed: Post.tags", "Type removed: Draft"],
        },
      ],
      explanation: `This is a miniature of what \`graphql-inspector diff\` and registry checks do: walk the old schema, find each definition in the new one, and classify the difference from the **client's** point of view. Output fields can safely become stricter (non-null) but not looser, because existing clients assume non-null values. Real tools also inspect arguments (adding a required argument is breaking) and input types, where the nullability rule is reversed.`,
    },
    {
      id: "design-subgraphs",
      kind: "self-check",
      language: "graphql",
      title: "Split the blog graph into subgraphs",
      difficulty: "hard",
      prompt: `Three teams own the blog platform: **identity** (users, profiles), **content** (posts, tags) and **community** (comments, likes). Write Federation 2 SDL for three subgraphs so that the query \`{ post(id: "1") { title author { name } comments { body author { name } } viewerHasLiked } }\` works. Then describe the query plan the router will execute.`,
      requirements: [
        "Each type is owned by the subgraph of the team responsible for it",
        "Entities use @key and the right subgraphs implement reference resolvers",
        "Describe the fetch order of the query plan",
      ],
      hints: [
        "`User` and `Post` are entities; community contributes fields to `Post` (`comments`, `viewerHasLiked`).",
        "A subgraph that only references an entity declares the type with its @key fields (and can mark it `resolvable: false` if it never resolves it).",
      ],
      checklist: [
        "Each subgraph has `extend schema @link(url: \"https://specs.apollo.dev/federation/v2.x\", import: [...])`",
        "`User @key(fields: \"id\")` is defined in identity with `name`; other subgraphs only reference it by key",
        "`Post @key(fields: \"id\")` is owned by content; community adds `comments` and `viewerHasLiked` to Post",
        "`Comment.author` returns `User` and is resolved by identity via `_entities`",
        "Query plan: content (post title + author key) → in parallel identity (author name) and community (comments, viewerHasLiked) → identity (comment authors' names)",
        "Reference resolvers in identity and community are batched with DataLoader",
      ],
      solution: `# identity subgraph
extend schema @link(url: "https://specs.apollo.dev/federation/v2.9", import: ["@key"])
type User @key(fields: "id") { id: ID!  name: String! }

# content subgraph
extend schema @link(url: "https://specs.apollo.dev/federation/v2.9", import: ["@key"])
type Post @key(fields: "id") { id: ID!  title: String!  author: User! }
type User @key(fields: "id", resolvable: false) { id: ID! }
type Query { post(id: ID!): Post }

# community subgraph
extend schema @link(url: "https://specs.apollo.dev/federation/v2.9", import: ["@key"])
type Post @key(fields: "id") {
  id: ID!
  comments(first: Int = 20): [Comment!]!
  viewerHasLiked: Boolean!
}
type Comment @key(fields: "id") { id: ID!  body: String!  author: User! }
type User @key(fields: "id", resolvable: false) { id: ID! }

# Query plan
# 1. content:   post(id) { title author { id } id }
# 2. parallel:
#    identity:  _entities([User 7]) { name }
#    community: _entities([Post 1]) { comments { body author { id } } viewerHasLiked }
# 3. identity:  _entities([comment authors...]) { name }   (deduplicated, one call)`,
      explanation: `Ownership follows teams, entities connect them, and only subgraphs that can look up an entity resolve it. The plan has three levels of fetches; steps that do not depend on each other run in parallel, and each hop to identity batches all user keys into one \`_entities\` request.`,
    },
  ],

  quiz: [
    {
      id: "fed-key",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In Federation 2, what does `@key(fields: \"id\")` on a type declare?",
      options: [
        "A database primary key",
        "That the type is an entity that can be referenced and resolved across subgraphs by `id`",
        "That `id` is a unique scalar type",
        "That the type can only be queried by id",
      ],
      answer: 1,
      explanation: "`@key` makes the type an entity; representations `{ __typename, id }` let the router fetch it from any subgraph that resolves it.",
    },
    {
      id: "fed-entities-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A feed returns 50 posts written by 12 distinct authors. With a correct query plan, how many `_entities` requests does the router send to the users subgraph to fetch author names?",
      options: ["50", "12", "1", "0"],
      answer: 2,
      explanation: "The router batches all (deduplicated) representations for one plan step into a single `_entities` request.",
    },
    {
      id: "fed-codefirst",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In a code-first NestJS project there is no SDL, so schema breaking-change checks are not possible.",
      answer: false,
      explanation: "Code-first libraries generate a full GraphQLSchema; `autoSchemaFile` prints it as SDL, which you commit and check like any other schema.",
    },
    {
      id: "fed-breaking",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which changes to an output type would a schema check flag as breaking for existing clients?",
      options: [
        "Adding a field `Post.readingTime: Int`",
        "Changing `Post.title: String!` to `Post.title: String`",
        "Removing the enum value `DRAFT` from `PostStatus`",
        "Adding a required argument to `Query.feed`",
        "Changing `Post.subtitle: String` to `Post.subtitle: String!`",
      ],
      answers: [1, 2, 3],
      explanation: "Loosening nullability of outputs, removing enum values and adding required arguments can break existing operations. Adding fields and tightening output nullability are safe.",
    },
    {
      id: "fed-ref-resolver",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After moving to Federation, the users database receives 200 identical-shape queries per feed request. What is the most likely cause?",
      options: [
        "The router does not batch `_entities`",
        "The users subgraph's reference resolver loads each user individually instead of through a DataLoader",
        "Introspection is enabled",
        "The supergraph is not composed",
      ],
      answer: 1,
      explanation: "The router sends one `_entities` call, but a per-representation database query inside the reference resolver recreates N+1. Batch it with a per-request DataLoader.",
    },
  ],

  recap: [
    "Schema-first: SDL is the contract, resolvers implement it, codegen keeps them aligned. Code-first: TypeScript is the source and SDL is generated.",
    "Commit SDL either way and use GraphQL Code Generator for typed resolvers and typed client operations.",
    "Federation 2 joins subgraphs through entities (`@key`), representations and reference resolvers; the router plans and merges.",
    "`_entities` batches cross-subgraph lookups; reference resolvers still need DataLoader.",
    "Composition checks, breaking-change checks against client usage, named operations and per-field tracing make a multi-team graph safe to operate.",
  ],

  flashcards: [
    { id: "fc-fed-entity", kind: "definition", front: "Federation entity", back: "A type marked with `@key` that several subgraphs can contribute fields to and that can be fetched by its key via `_entities`." },
    { id: "fc-fed-rep", kind: "definition", front: "Representation", back: "`{ __typename, ...keyFields }`: the minimal object the router passes to `_entities` to identify an entity in another subgraph." },
    { id: "fc-fed-ref", kind: "syntax", front: "How do you resolve an entity by key in Apollo Subgraph and in NestJS?", back: "`__resolveReference(ref, ctx)` in the resolver map; a method decorated with `@ResolveReference()` in NestJS." },
    { id: "fc-fed-cf", kind: "concept", front: "Code-first in one sentence", back: "Define types and resolvers in code (classes, decorators or builders) and let the library generate the SDL." },
    { id: "fc-fed-stitch", kind: "concept", front: "Schema stitching vs Federation", back: "Stitching configures joins at the gateway; Federation declares them in each subgraph's schema (`@key`, reference resolvers) and composes them." },
  ],

  references: [
    { label: "Apollo Federation documentation", url: "https://www.apollographql.com/docs/graphos/schema-design/federated-schemas/federation" },
    { label: "NestJS: GraphQL quick start", url: "https://docs.nestjs.com/graphql/quick-start" },
    { label: "NestJS: GraphQL federation", url: "https://docs.nestjs.com/graphql/federation" },
    { label: "GraphQL Code Generator", url: "https://the-guild.dev/graphql/codegen" },
    { label: "Pothos GraphQL", url: "https://pothos-graphql.dev/" },
    { label: "GraphQL Tools: Schema stitching", url: "https://the-guild.dev/graphql/stitching" },
  ],
};

export default federationAndSchemaApproaches;
