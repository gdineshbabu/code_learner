import type { Lesson } from "@/types/content";

const queryCostAndSecurity: Lesson = {
  slug: "query-cost-and-security",
  title: "Query Cost, Depth Limits and Persisted Queries",
  level: "advanced",
  minutes: 45,
  summary: "Protect a GraphQL API from expensive and malicious operations with depth limits, cost analysis, alias and batch limits, timeouts, trusted documents and APQ.",
  objectives: [
    "Explain why a single GraphQL request can cost thousands of times more than another",
    "Implement depth limiting and static cost analysis with list multipliers",
    "Distinguish trusted documents (allowlists) from Automatic Persisted Queries and know which one is a security control",
    "Decide what disabling introspection does and does not protect",
  ],
  keyConcepts: ["Query depth", "Cost / complexity analysis", "Alias amplification", "Batched operations", "Trusted documents", "Automatic Persisted Queries (APQ)", "Introspection", "Rate limiting by cost"],

  what: `GraphQL lets the **client** decide the shape and size of every response. That is the feature, and it is also the attack surface: a few hundred bytes of query text can ask the server to resolve millions of fields. **Query cost and security controls** are the server-side limits that bound how much work any single operation may trigger:

- **Depth limits** cap how deeply selections may nest.
- **Cost (complexity) analysis** estimates the work an operation will do *before* executing it, multiplying by list sizes.
- **Alias, token and batch limits** stop amplification tricks that stay shallow but wide.
- **Timeouts and cost-based rate limits** bound what actually runs.
- **Persisted queries** replace free-form query text with pre-registered documents, either as a performance optimisation (APQ) or as a strict allowlist (trusted documents).`,

  why: `With REST, the server decides what each endpoint returns, so the cost of \`GET /posts\` is roughly fixed and a rate limit of "100 requests per minute" is meaningful. In GraphQL one request can be \`{ me { name } }\` or a ten-level nested walk through \`posts → comments → author → posts\` with \`first: 100\` on every list. Counting requests says nothing about load.

Real incidents follow this pattern: a public API is taken down by a single crafted query, or a scraper extracts the whole dataset through deeply nested connections. Because all operations go through one endpoint, a WAF or CDN cannot tell a cheap request from a catastrophic one. Only the GraphQL server, which can parse the document, can make that decision, and it must do so **before** execution starts.`,

  how: `Every GraphQL request passes through **parse → validate → execute** (see *The execution algorithm* in module 2). Validation is the natural place for protection: the server already has the full document as an AST and the variables, so it can walk the selection tree and compute numbers without touching a database.

1. **Parse limits** (max tokens, max document size) stop huge documents from consuming CPU in the parser itself.
2. **Validation rules** run over the AST: the built-in \`NoFragmentCycles\` rule rejects recursive fragments, and you add rules for max depth, max aliases, max directives and max cost.
3. **Cost analysis** assigns each field a weight and multiplies child costs by the expected list size, taken from pagination arguments such as \`first\` or \`limit\` (which is why bounded pagination from module 3 is a prerequisite).
4. If the operation passes, **execution limits** apply: a timeout or abort signal, plus a per-client budget that is charged the operation's cost rather than "1 request".
5. **Persisted queries** move the decision earlier still: with trusted documents, the server only executes documents it has seen at build time, so arbitrary queries never reach the parser.`,

  subtopics: [
    {
      title: "Anatomy of an expensive query",
      body: `Expensive queries come in a few shapes, and each needs its own limit:

- **Deep nesting through cycles.** Blog schemas are naturally cyclic (\`User.posts → Post.author → User.posts …\`). Each level multiplies the number of resolved objects.
- **Wide lists.** \`posts(first: 1000) { comments(first: 1000) { … } }\` is only two levels deep but asks for a million comments.
- **Alias amplification.** Aliases let one field be requested many times in the same selection: \`a1: post(id: 1) { … } a2: post(id: 2) { … }\` repeated 10,000 times stays at depth 2. Aliases are also used to brute-force login mutations within a single HTTP request.
- **Batched operations.** Some servers accept a JSON *array* of operations per HTTP request, which multiplies everything again. Apollo Server rejects batches unless you set \`allowBatchedHttpRequests: true\`.
- **Fragment cycles** (\`fragment A on User { ...B } fragment B on User { ...A }\`) would recurse forever, but the spec's \`NoFragmentCycles\` validation rule already rejects them, so you do not need your own guard.`,
      code: {
        language: "graphql",
        code: `# Depth 7, cyclic: each level can multiply the result set
query Deep {
  user(id: "1") { posts(first: 50) { author { posts(first: 50) {
    comments(first: 50) { author { posts(first: 50) { title } } }
  } } } }
}

# Depth 2, but 3 x N copies of an expensive field via aliases
query Wide {
  p1: post(id: "1") { comments(first: 100) { body } }
  p2: post(id: "2") { comments(first: 100) { body } }
  p3: post(id: "3") { comments(first: 100) { body } }
}`,
      },
    },
    {
      title: "Depth limiting",
      body: `A **depth limit** rejects any operation whose selection tree is deeper than N levels (typical values are 7 to 12). It is cheap to compute and easy to explain to client teams. Its weakness is that it ignores width: a depth-3 query with \`first: 10000\` on every list passes. Count depth **after** expanding fragments (otherwise \`...UserFields\` hides nesting), and decide whether introspection fields such as \`__schema\` are exempt. Libraries such as \`graphql-depth-limit\` or GraphQL Armor's \`maxDepth\` implement this as a validation rule.`,
    },
    {
      title: "Cost (complexity) analysis",
      body: `**Cost analysis** gives each field a weight (often 1 for objects and 0 for scalars) and multiplies the cost of a field's children by how many items it can return. The multiplier comes from arguments (\`first\`, \`last\`, \`limit\`) or from a default/maximum declared on the field. The server rejects operations above a maximum cost and can report the computed cost in \`extensions\` so clients can see their budget.

This is a **static estimate**: it assumes every list is full. That is the right bias for protection. Public APIs publish their rules; GitHub's GraphQL API, for example, documents a node limit per call and a points-based hourly budget. Implementations: \`graphql-query-complexity\` (estimators per field), GraphQL Armor \`costLimit\`, and in Apollo Router the demand-control feature, which reads \`@cost\` and \`@listSize\` directives from the IBM-originated GraphQL cost specification.`,
      code: {
        language: "graphql",
        code: `# Directives used by cost-aware gateways (shape based on the GraphQL cost spec)
type Query {
  posts(first: Int = 10): [Post!]! @listSize(slicingArguments: ["first"], assumedSize: 10)
  search(term: String!): [SearchResult!]! @cost(weight: 10)
}`,
      },
    },
    {
      title: "Timeouts, budgets and rate limiting by cost",
      body: `Static analysis can be wrong (a resolver may call a slow service), so also bound **runtime**:

- A request **timeout** at the HTTP layer, and ideally an abort signal passed to resolvers so in-flight database queries are cancelled rather than left running after the client is gone.
- A **cost budget per client** (per API key, user or IP) in a store such as Redis: each operation subtracts its computed cost from a token bucket instead of counting 1. This is fair: a cheap \`{ me { name } }\` costs 1 point, an export query costs 5,000.
- **Per-field rate limits** for sensitive mutations such as \`login\` or \`requestPasswordReset\`, keyed by user or IP, so aliasing 500 \`login\` calls into one request does not bypass the limit.`,
    },
    {
      title: "Persisted queries: trusted documents vs APQ",
      body: `A **persisted query** is a document that the server stores and the client refers to by an id (usually a SHA-256 hash). There are two very different flavours:

| | Trusted documents (persisted query allowlist) | Automatic Persisted Queries (APQ) |
|---|---|---|
| Registration | At **build time**: a tool extracts every operation from the client code and uploads a manifest | At **runtime**: any client registers any query on a cache miss |
| Unknown query | Rejected | Client retries with full text, server stores it |
| Goal | **Security**: only your own app's operations can run | **Performance**: smaller requests, enables GET + CDN caching |
| Fits | First-party clients (your web and mobile apps) | Public APIs, mixed clients |

APQ flow: the client sends \`extensions: { persistedQuery: { version: 1, sha256Hash } }\` without the query. On a cache miss the server returns a \`PersistedQueryNotFound\` error, the client retries with both hash and query, the server verifies the hash and caches it. Because any client can register any query, **APQ is not a security control**. Trusted documents are: with them, the server never executes a document that was not shipped in your own app.`,
      code: {
        language: "json",
        code: `// 1st request: hash only
{ "extensions": { "persistedQuery": { "version": 1, "sha256Hash": "ecf4ed…" } },
  "variables": { "id": "1" } }
// server: { "errors": [{ "message": "PersistedQueryNotFound",
//            "extensions": { "code": "PERSISTED_QUERY_NOT_FOUND" } }] }

// retry: hash + full query; later requests send the hash only again
{ "query": "query Post($id: ID!) { post(id: $id) { title } }",
  "extensions": { "persistedQuery": { "version": 1, "sha256Hash": "ecf4ed…" } },
  "variables": { "id": "1" } }`,
      },
    },
    {
      title: "Introspection, suggestions and input validation",
      body: `**Introspection** (\`__schema\`, \`__type\`) returns the whole schema. Apollo Server disables it by default when \`NODE_ENV=production\`, and many teams turn it off on public endpoints. Understand what that buys you: it hides the schema from casual discovery, but it is **not** a security boundary. Field-suggestion errors ("Did you mean \`email\`?") can reconstruct much of the schema, your own clients ship the operations, and every field must be authorized anyway (module 3). Recent Apollo Server versions and GraphQL Armor can strip suggestions from error messages.

**Input validation** is still your job. GraphQL validates *types* (an \`Int\` is an integer), not *business rules*: enforce maximum string lengths, maximum \`first\` values (clamp or reject \`first: 100000\`), and allowed ranges in resolvers or with custom scalars and validation directives.`,
    },
  ],

  syntax: {
    body: "A hardened Apollo Server 5 setup in a Node 24 service. GraphQL Armor plugs in its validation rules; the exact option names come from its documentation and may change between versions.",
    code: {
      language: "typescript",
      filename: "server.ts",
      code: `import { ApolloServer } from "@apollo/server";
import { ApolloArmor } from "@escape.tech/graphql-armor";

const armor = new ApolloArmor({
  maxDepth: { n: 10 },
  maxAliases: { n: 15 },
  maxDirectives: { n: 20 },
  maxTokens: { n: 2000 },
  costLimit: { maxCost: 5000, objectCost: 2, scalarCost: 1, depthCostFactor: 1.5 },
  blockFieldSuggestion: { enabled: true },
});

const server = new ApolloServer({
  typeDefs,
  resolvers,
  ...armor.protect(),                 // adds validationRules + plugins
  introspection: process.env.NODE_ENV !== "production",
  allowBatchedHttpRequests: false,    // the default; shown for clarity
});`,
    },
  },

  examples: [
    {
      id: "depth-limit",
      title: "Computing query depth over a selection tree",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A tiny AST-like shape: every field has a name and optional selections.
const operation = {
  name: "query",
  selections: [
    { name: "user", selections: [
      { name: "posts", selections: [
        { name: "author", selections: [
          { name: "posts", selections: [{ name: "title" }] },
        ] },
      ] },
    ] },
  ],
};

function depth(node) {
  if (!node.selections || node.selections.length === 0) return 0;
  return 1 + Math.max(...node.selections.map(depth));
}

const d = depth(operation);
const MAX_DEPTH = 4;
console.log("depth:", d);
console.log("rejected:", d > MAX_DEPTH);`,
      expectedOutput: `depth: 5
rejected: true`,
      explanation: `Depth is the longest path from the operation root to a leaf field: \`user → posts → author → posts → title\` is 5 levels. A real implementation walks the graphql-js AST (\`OperationDefinition → SelectionSet → Field\`) and expands fragment spreads before measuring, but the recursion is exactly this.`,
    },
    {
      id: "cost-analysis",
      title: "Static cost analysis with list multipliers",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Each field instance costs 1. A field with "first"/"limit" multiplies
// the cost of everything below it by that page size.
function cost(selections, multiplier = 1) {
  let total = 0;
  for (const field of selections) {
    total += multiplier;
    if (field.selections) {
      const size = field.args?.first ?? field.args?.limit ?? 1;
      total += cost(field.selections, multiplier * size);
    }
  }
  return total;
}

const greedy = [
  { name: "users", args: { first: 10 }, selections: [
    { name: "name" },
    { name: "posts", args: { first: 20 }, selections: [
      { name: "title" },
      { name: "comments", args: { first: 5 }, selections: [{ name: "body" }] },
    ] },
  ] },
];

const modest = [
  { name: "users", args: { first: 10 }, selections: [
    { name: "name" },
    { name: "posts", args: { first: 5 }, selections: [
      { name: "title" },
      { name: "comments", args: { first: 3 }, selections: [{ name: "body" }] },
    ] },
  ] },
];

console.log("greedy cost:", cost(greedy));
console.log("modest cost:", cost(modest));`,
      expectedOutput: `greedy cost: 1421
modest cost: 271`,
      explanation: `For the greedy query: \`users\` 1, then 10 users × (\`name\` + \`posts\`) = 20, then 200 posts × (\`title\` + \`comments\`) = 400, then 1,000 comments × \`body\` = 1,000. Total 1,421. Both queries have the **same depth**, which is why depth limiting alone cannot tell them apart. Real cost tools let you weight fields differently (scalars 0, search 10) and use a declared default when \`first\` is omitted.`,
    },
    {
      id: "alias-limit",
      title: "Catching alias amplification",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// 100 aliased copies of the same field stay at depth 2.
const op = {
  selections: Array.from({ length: 100 }, (_, i) => ({
    alias: "p" + i,
    name: "post",
    args: { id: String(i) },
    selections: [{ name: "title" }],
  })),
};

function analyze(selections, level = 1, stats = { fields: 0, aliases: 0, depth: 0 }) {
  for (const f of selections) {
    stats.fields++;
    if (f.alias) stats.aliases++;
    stats.depth = Math.max(stats.depth, level);
    if (f.selections) analyze(f.selections, level + 1, stats);
  }
  return stats;
}

const limits = { maxDepth: 8, maxAliases: 15, maxFields: 500 };
const stats = analyze(op.selections);
const errors = [];
if (stats.depth > limits.maxDepth) errors.push("too deep: " + stats.depth);
if (stats.aliases > limits.maxAliases) errors.push("too many aliases: " + stats.aliases + " > " + limits.maxAliases);
if (stats.fields > limits.maxFields) errors.push("too many fields: " + stats.fields);

console.log(stats);
console.log(errors);`,
      expectedOutput: `{ fields: 200, aliases: 100, depth: 2 }
[ 'too many aliases: 100 > 15' ]`,
      explanation: `The depth check passes, but the alias count exposes the amplification. Alias limits also protect mutations: 100 aliased \`login(password: …)\` calls in one request would otherwise bypass an HTTP-level rate limiter that counts requests.`,
    },
    {
      id: "apq-flow",
      title: "Server side of Automatic Persisted Queries",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Stand-in for SHA-256 so the example runs anywhere; real APQ uses SHA-256 hex.
function hash(text) {
  let h = 5381;
  for (const ch of text) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  return h.toString(16);
}

const apqStore = new Map(); // in production: Redis or Memcached with a TTL

function handle(req) {
  const pq = req.extensions?.persistedQuery;
  if (!pq) return { data: "executed: " + req.query };
  if (req.query) {
    if (hash(req.query) !== pq.sha256Hash) {
      return { errors: [{ message: "provided sha does not match query" }] };
    }
    apqStore.set(pq.sha256Hash, req.query);
  } else if (!apqStore.has(pq.sha256Hash)) {
    return { errors: [{ message: "PersistedQueryNotFound", extensions: { code: "PERSISTED_QUERY_NOT_FOUND" } }] };
  }
  return { data: "executed: " + apqStore.get(pq.sha256Hash) };
}

const query = "{ me { name } }";
const ext = { persistedQuery: { version: 1, sha256Hash: hash(query) } };

const first = handle({ extensions: ext });            // hash only, cache miss
console.log(first.errors[0].message);
const retry = handle({ query, extensions: ext });     // client retries with text
console.log(retry.data);
const later = handle({ extensions: ext });            // hash only, cache hit
console.log(later.data);
const forged = handle({ query: "{ users { email } }", extensions: ext });
console.log(forged.errors[0].message);`,
      expectedOutput: `PersistedQueryNotFound
executed: { me { name } }
executed: { me { name } }
provided sha does not match query`,
      explanation: `This mirrors the APQ protocol: miss → \`PersistedQueryNotFound\` → retry with text → hash verified and stored → later requests send only the hash. Note that **any** text with a matching hash is accepted and stored, which is why APQ improves bandwidth and cacheability but does not restrict what can run. A trusted-documents server would replace the "store on retry" branch with a rejection.`,
    },
  ],

  internals: `In graphql-js, \`validate(schema, document, rules)\` runs all validation rules **in parallel** in a single AST traversal using \`visitInParallel\`, so adding depth, alias and cost rules costs one extra walk, not one per rule. A cost rule typically uses \`TypeInfo\` to know the field definition (and therefore its declared \`@listSize\` or estimator) at each node, reads argument values from the AST or from the request \`variables\`, and reports a \`GraphQLError\` if the total exceeds the limit. Because validation happens before execution, a rejected query never calls a resolver.

Parsing itself can be attacked: graphql-js accepts a \`maxTokens\` option in \`parse()\` so a megabyte of \`{ a a a a … }\` is rejected as the lexer counts tokens instead of building a huge AST.

Persisted query stores are just key-value maps from hash to document text. Servers usually also cache the **parsed and validated AST** keyed by the document string, so a persisted operation skips parsing and validation work entirely on repeat calls, which is a significant CPU saving at high request rates.`,

  mistakes: [
    {
      title: "Relying on depth limiting alone",
      explanation: `A depth limit of 10 still allows \`posts(first: 1000) { comments(first: 1000) { body } }\` at depth 3. Combine depth with **cost** (list multipliers) and **alias** limits, and enforce a maximum \`first\`.`,
      wrong: {
        language: "typescript",
        code: `new ApolloServer({ typeDefs, resolvers, validationRules: [depthLimit(10)] });`,
      },
      right: {
        language: "typescript",
        code: `new ApolloServer({
  typeDefs, resolvers,
  validationRules: [depthLimit(10), maxAliases(15), costLimit({ maxCost: 5000 })],
});
// and in the schema/resolvers: first is clamped to <= 100`,
      },
    },
    {
      title: "Treating APQ as an allowlist",
      explanation: `APQ registers any query a client sends on a cache miss, so an attacker can still run arbitrary operations. If the goal is "only our apps' queries may run", use **trusted documents**: generate a manifest at build time and reject unknown ids.`,
      wrong: {
        language: "text",
        code: `"We enabled APQ, so attackers can no longer send custom queries."`,
      },
      right: {
        language: "text",
        code: `APQ      → smaller requests, GET + CDN caching
Trusted documents (build-time manifest, unknown ids rejected) → security`,
      },
    },
    {
      title: "Counting requests instead of work",
      explanation: `A rate limit of 1,000 requests/minute treats \`{ me { id } }\` and a 50,000-node export the same. Charge each operation its computed cost from a per-client budget, and add per-field limits on sensitive mutations so aliasing cannot multiply attempts.`,
    },
    {
      title: "Assuming introspection off means the schema is secret",
      explanation: `Field suggestions, client bundles and error messages leak the schema. Disable introspection on public production endpoints if you like, but authorize every field as if the attacker knows the whole schema.`,
    },
  ],

  bestPractices: [
    "Layer controls: max tokens at parse time, depth + alias + cost limits at validation, timeouts and cost budgets at execution.",
    "Require pagination arguments on every list field and clamp `first`/`limit` to a documented maximum so cost analysis has real numbers.",
    "Use trusted documents (persisted query allowlist) for first-party web and mobile clients; keep APQ for performance on open APIs.",
    "Return the computed cost (and remaining budget) in `extensions` so client developers can see and fix expensive operations.",
    "Keep `allowBatchedHttpRequests` off unless you need it, and count every operation in a batch against limits if you enable it.",
    "Rate-limit authentication mutations per user/IP at the resolver level, not just per HTTP request.",
  ],

  interview: [
    {
      question: "Why is rate limiting harder for GraphQL than for REST, and how do you do it well?",
      answer: `In REST each endpoint has a roughly fixed cost, so counting requests approximates load. In GraphQL the client controls the shape, so two requests to the same endpoint can differ in cost by orders of magnitude, and aliases or batches can pack many operations into one request. The fix is to **estimate cost per operation** during validation (field weights × list sizes from \`first\`/\`limit\`), reject operations above a max cost, and charge the computed cost against a per-client token bucket. Add per-field limits for sensitive mutations.`,
      level: "advanced",
    },
    {
      question: "What is the difference between Automatic Persisted Queries and trusted documents?",
      answer: `Both identify a query by hash. **APQ** registers queries lazily at runtime: on a miss the server says \`PersistedQueryNotFound\`, the client resends the text, and the server stores it. Anyone can register anything, so it is a bandwidth and caching optimisation (short GET URLs for CDNs). **Trusted documents** are registered at build time from the client codebase; the server rejects any id not in the manifest, so only known operations run. That is a security control, suitable when you own all the clients.`,
      level: "intermediate",
    },
    {
      question: "Should you disable introspection in production?",
      answer: `It is reasonable on public endpoints for first-party apps, and Apollo Server does it by default in production. But it is defence in depth, not security: suggestions in error messages and shipped client code reveal the schema. Real protection is per-field authorization, cost limits and, where possible, trusted documents. For public developer APIs, introspection is usually left on because it powers tooling.`,
      level: "intermediate",
    },
  ],

  exercises: [
    {
      id: "estimate-cost",
      kind: "code",
      language: "javascript",
      title: "Implement a cost estimator",
      difficulty: "medium",
      prompt: `Write \`estimateCost(selections)\` for the tiny AST shape used in this lesson. Rules:

- Every field instance costs **1** multiplied by how many times it is resolved.
- If a field has \`args.first\` or \`args.last\`, its children are resolved that many times per parent (multiply).
- If a list field has neither, it counts as size 1.
- Fields without \`selections\` are leaves.`,
      requirements: [
        "Return a number",
        "Support nested multipliers (they multiply, not add)",
        "Treat `first` and `last` the same way",
      ],
      input: `[{ name: "posts", args: { first: 3 }, selections: [{ name: "title" }] }]`,
      expectedOutput: "4",
      hints: [
        "Recurse with a multiplier parameter that starts at 1.",
        "For each field add the current multiplier, then recurse into its selections with multiplier * (args.first ?? args.last ?? 1).",
      ],
      starter: `function estimateCost(selections, multiplier = 1) {
  // return the total cost
  return 0;
}`,
      solution: `function estimateCost(selections, multiplier = 1) {
  let total = 0;
  for (const field of selections) {
    total += multiplier;
    if (field.selections) {
      const size = field.args?.first ?? field.args?.last ?? 1;
      total += estimateCost(field.selections, multiplier * size);
    }
  }
  return total;
}`,
      tests: [
        { description: "single scalar", call: `estimateCost([{ name: "me", selections: [{ name: "name" }] }])`, expected: 2 },
        { description: "one list level", call: `estimateCost([{ name: "posts", args: { first: 3 }, selections: [{ name: "title" }] }])`, expected: 4 },
        { description: "nested lists multiply", call: `estimateCost([{ name: "posts", args: { first: 10 }, selections: [{ name: "comments", args: { last: 5 }, selections: [{ name: "body" }] }] }])`, expected: 61 },
        { description: "siblings add up", call: `estimateCost([{ name: "a", selections: [{ name: "x" }] }, { name: "b", args: { first: 2 }, selections: [{ name: "y" }, { name: "z" }] }])`, expected: 7, hidden: true },
      ],
      explanation: `The multiplier carries "how many parent objects exist at this level". Each field is resolved once per parent, so it adds the multiplier; its children then exist \`multiplier × pageSize\` times. This is the core of graphql-query-complexity's \`simpleEstimator\` combined with a list-size estimator.`,
    },
    {
      id: "harden-endpoint",
      kind: "self-check",
      language: "text",
      title: "Write a hardening plan for a public blog API",
      difficulty: "hard",
      prompt: `Your blog GraphQL API (\`User\`, \`Post\`, \`Comment\`, cyclic relations, \`login\` mutation) serves your own React and iOS apps plus a small number of third-party integrators. Write a one-page hardening plan: which limits you apply at parse, validation and execution time, with concrete numbers, how you handle persisted queries for each client type, and your introspection policy.`,
      requirements: [
        "Concrete limits for depth, aliases, cost and page size",
        "A persisted-query strategy per client type",
        "A rate-limiting strategy that accounts for cost",
      ],
      hints: [
        "Your own apps and third parties have different trust levels; they can use different endpoints or policies.",
        "Think about where the `login` mutation needs its own limit.",
      ],
      checklist: [
        "Depth limit (around 8-12), alias limit, max tokens and a max cost are all specified",
        "Every list field has a maximum `first`/`limit` and cost analysis uses it",
        "First-party apps use trusted documents (build-time manifest); third parties use free-form queries or APQ with stricter cost budgets",
        "Rate limiting charges computed cost per client, and `login` has a per-user/IP limit independent of aliasing",
        "Introspection policy is stated and the plan does not rely on it for security",
        "A timeout for execution is defined",
      ],
      solution: `Parse: maxTokens 2,000, max body 100 KB.
Validation: depth <= 10 (fragments expanded), aliases <= 15, directives <= 20,
cost <= 5,000 (objects 1, scalars 0, lists x first; first/last capped at 100, default 20).
Execution: 10 s timeout with AbortSignal passed to data sources.

Clients:
- React + iOS: trusted documents. CI extracts operations (GraphQL Codegen / persisted
  documents), uploads the manifest on deploy; the public endpoint rejects unknown ids.
- Integrators: separate endpoint or API-key policy that accepts free-form queries
  and APQ, with cost budget 50,000 points/hour per key (token bucket in Redis),
  cost returned in extensions.

Mutations: login limited to 5 attempts/min per account and 20/min per IP inside
the resolver, so aliases cannot multiply attempts. Batched HTTP requests disabled.

Introspection: off on the first-party endpoint, on for the integrator endpoint
(it powers their tooling). Every field is still authorized in resolvers.`,
      explanation: `A good plan layers independent controls, uses numbers that cost analysis can rely on (bounded pages), separates trusted first-party traffic from open third-party traffic, and never treats hiding the schema as the protection.`,
    },
  ],

  quiz: [
    {
      id: "qcs-depth-vs-cost",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A depth limit of 8 is configured. Which query is most likely to overload the server anyway?",
      options: [
        "`{ me { posts(first: 5) { title } } }`",
        "`{ posts(first: 1000) { comments(first: 1000) { body } } }`",
        "`{ post(id: \"1\") { author { name } } }`",
        "`{ __typename }`",
      ],
      answer: 1,
      explanation: "It is only 3 levels deep but asks for up to a million comments. Cost analysis with list multipliers catches it; depth limiting does not.",
    },
    {
      id: "qcs-apq-security",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Enabling Automatic Persisted Queries prevents clients from running queries you did not ship.",
      answer: false,
      explanation: "APQ registers any query on a cache miss. Only a build-time allowlist (trusted documents) restricts which operations can run.",
    },
    {
      id: "qcs-apq-error",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In the APQ protocol, what error message does the server return when it receives only a hash it has not stored yet?",
      accepted: ["PersistedQueryNotFound", "PERSISTED_QUERY_NOT_FOUND"],
      explanation: "`PersistedQueryNotFound` (code `PERSISTED_QUERY_NOT_FOUND`) tells the client to retry with the full query text plus the hash.",
    },
    {
      id: "qcs-fragment-cycle",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What happens to `fragment A on User { ...B } fragment B on User { ...A }` sent to a spec-compliant server?",
      options: [
        "It recurses until the depth limit plugin stops it",
        "It is rejected during validation by the NoFragmentCycles rule",
        "It runs once because fragments are deduplicated",
        "It crashes the parser",
      ],
      answer: 1,
      optionNotes: ["No custom plugin is needed; the spec already forbids cycles.", null, null, "Parsing succeeds; the cycle is a validation error."],
      explanation: "Fragment cycles are forbidden by the specification and rejected in validation, before any resolver runs.",
    },
    {
      id: "qcs-layers",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which controls run **before** any resolver is called?",
      options: ["Max tokens in the parser", "Cost analysis validation rule", "Execution timeout", "Trusted document lookup", "Per-field login rate limit inside the resolver"],
      answers: [0, 1, 3],
      explanation: "Parse limits, validation rules and persisted-document lookup all happen before execution. Timeouts and resolver-level rate limits act during execution.",
    },
  ],

  recap: [
    "One GraphQL request can cost anything from 1 to millions of field resolutions; request counting is not a load measure.",
    "Depth limits catch nesting, cost analysis catches width (list multipliers), alias/batch/token limits catch amplification.",
    "All of these run on the AST before execution, so rejected operations never touch a resolver.",
    "Trusted documents are a security allowlist; APQ is a bandwidth and caching optimisation.",
    "Disabling introspection hides the schema from casual discovery but is not a substitute for authorization and limits.",
  ],

  flashcards: [
    { id: "fc-qcs-cost", kind: "concept", front: "How does static cost analysis account for lists?", back: "It multiplies the cost of a field's children by the expected list size, read from `first`/`last`/`limit` arguments or a declared default." },
    { id: "fc-qcs-alias", kind: "definition", front: "Alias amplification", back: "Requesting the same expensive field many times in one selection using different aliases, keeping depth low while multiplying work." },
    { id: "fc-qcs-trusted", kind: "definition", front: "Trusted documents", back: "A build-time manifest of operations from your own clients; the server executes only documents whose id is in the manifest." },
    { id: "fc-qcs-apq", kind: "concept", front: "APQ request flow", back: "Send hash only → `PersistedQueryNotFound` on miss → resend hash + query → server verifies and stores → later requests send hash only." },
    { id: "fc-qcs-intro", kind: "mistake", front: "\"Introspection is off, so attackers can't see our schema.\"", back: "Suggestions, client bundles and errors leak the schema. Authorize every field regardless." },
  ],

  references: [
    { label: "GraphQL.org: Security", url: "https://graphql.org/learn/security/" },
    { label: "Apollo Server: Automatic persisted queries", url: "https://www.apollographql.com/docs/apollo-server/performance/apq" },
    { label: "GraphQL.org: Persisted documents", url: "https://graphql.org/learn/persistence/" },
    { label: "GraphQL Armor", url: "https://escape.tech/graphql-armor/docs/getting-started" },
    { label: "GitHub GraphQL API rate and node limits", url: "https://docs.github.com/en/graphql/overview/rate-limits-and-query-limits-for-the-graphql-api" },
  ],
};

export default queryCostAndSecurity;
