import type { Lesson } from "@/types/content";

const graphqlFundamentals: Lesson = {
  slug: "graphql-fundamentals",
  title: "What GraphQL Is and How a Request Works",
  level: "beginner",
  minutes: 30,
  summary: "Understand GraphQL as a typed query language and runtime, how a request travels over HTTP, and when it beats (or loses to) REST.",
  objectives: [
    "Explain what the GraphQL specification defines and what it leaves to servers",
    "Describe the shape of a GraphQL HTTP request and response",
    "Compare GraphQL with REST for over-fetching, under-fetching and evolution",
    "Recognise the main server and client libraries in the JavaScript ecosystem",
  ],
  keyConcepts: ["Schema", "Operation", "Selection set", "Single endpoint", "data / errors", "Over-fetching", "Under-fetching", "Introspection"],

  what: `**GraphQL** is a query language for APIs plus a specification for the runtime that executes those queries. A server publishes a **schema**: a typed description of every object, field and relationship it can return. A client sends an **operation** (a query, mutation or subscription) that lists exactly the fields it wants, and the server replies with JSON in the *same shape* as the request.

GraphQL was built at Facebook in 2012 for its mobile apps, open-sourced in 2015, and is now governed by the GraphQL Foundation (Linux Foundation). The [specification](https://spec.graphql.org/) defines the language, the type system, validation and execution. It deliberately does **not** define storage, transport, authentication or caching; those are decisions for each server.`,

  why: `REST APIs expose fixed resources. A mobile screen that shows a post, its author's name and the three latest comments may need three round trips (*under-fetching*) and receive dozens of unused fields in each response (*over-fetching*). Adding a field for one client changes the payload for every client.

GraphQL lets each client declare its own data requirements in one request, against a contract the server enforces with types. Teams use it to aggregate many backends behind one API, to serve web and mobile clients with different needs from one schema, and to evolve an API continuously instead of shipping \`/v2\` endpoints.`,

  how: `A GraphQL server goes through three phases for every request:

1. **Parse** the query string into an abstract syntax tree (AST). Syntax errors stop here.
2. **Validate** the AST against the schema: every field must exist on its type, arguments must have the right types, fragments must be used, and so on. Invalid operations never execute.
3. **Execute** by walking the selection set from the root type (\`Query\`, \`Mutation\` or \`Subscription\`) and calling a **resolver** function for each field. The results are assembled into a JSON tree that mirrors the query.

Over HTTP, the client normally sends a \`POST\` to a single endpoint such as \`/graphql\` with a JSON body \`{ "query", "variables", "operationName" }\`. The response body is \`{ "data", "errors", "extensions" }\`. The *Execution algorithm* lesson in the next module walks through phase 3 in detail.`,

  subtopics: [
    {
      title: "The specification versus implementations",
      body: `The spec is a document; you never "install GraphQL" itself. You install an implementation. In JavaScript the reference implementation is **graphql-js** (\`graphql\` on npm, v16 is the stable line), which provides \`parse\`, \`validate\`, \`execute\` and \`buildSchema\`. Servers wrap it with HTTP handling and plugins:

| Library | Role |
|---|---|
| \`graphql\` (graphql-js) | Reference parser, validator, executor |
| Apollo Server 5 | Standalone or framework-integrated server with plugins |
| GraphQL Yoga | Server built on the Fetch API, runs on Node, Bun, Deno, edge runtimes |
| Mercurius | Fastify plugin with JIT execution |
| \`@nestjs/graphql\` | NestJS integration (Apollo or Mercurius driver), code-first or schema-first |
| Apollo Client, urql, Relay | Client libraries with normalized caches |

Other languages have their own implementations (graphql-java, Strawberry for Python, gqlgen for Go, Hot Chocolate for .NET) that all follow the same spec, so a client cannot tell which one it is talking to.`,
    },
    {
      title: "The request and response over HTTP",
      body: `The **GraphQL over HTTP** specification (maintained by the GraphQL Foundation) standardises the transport. A request is usually a \`POST\` with \`Content-Type: application/json\` and a body containing \`query\` (the document text), optional \`variables\` (a JSON object) and optional \`operationName\` (which operation to run when the document has several). Queries may also be sent as \`GET\` with URL parameters, which matters for caching (module 4).

The response contains \`data\` (the result tree, or \`null\`), an \`errors\` array when something went wrong, and an optional \`extensions\` map for server metadata such as tracing. Modern servers reply with media type \`application/graphql-response+json\`, which lets them use proper HTTP status codes (for example 400 for a validation error); with the legacy \`application/json\` media type, servers return 200 even for many errors. Either way, **always inspect \`errors\`**, not only the status code.`,
      code: {
        language: "bash",
        code: `curl -X POST https://api.example.com/graphql \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/graphql-response+json" \\
  -d '{"query":"query PostTitle($id: ID!) { post(id: $id) { title } }","variables":{"id":"p1"},"operationName":"PostTitle"}'

# {"data":{"post":{"title":"Hello GraphQL"}}}`,
      },
    },
    {
      title: "GraphQL versus REST",
      body: `Neither is universally better; they optimise for different things.

| Concern | REST | GraphQL |
|---|---|---|
| Endpoints | Many, one per resource | Usually one |
| Response shape | Decided by the server | Decided by the client query |
| Fetching related data | Multiple round trips or bespoke \`?include=\` params | Nested selection in one request |
| HTTP caching | Natural: GET per URL, ETags, CDNs | Harder: needs GET + persisted queries or app-level caches |
| Typing | Optional (OpenAPI) | Built in and enforced |
| Versioning | Often \`/v1\`, \`/v2\` | Continuous evolution with \`@deprecated\` |
| Errors | HTTP status codes | \`errors\` array, partial data |
| Cost control | Per endpoint | Needs depth/complexity limits |

Choose GraphQL when many clients need different views of interconnected data, or when you aggregate several services. Prefer REST for simple CRUD, file transfer, public cache-heavy content, and webhooks.`,
    },
    {
      title: "Introspection and tooling",
      body: `A GraphQL schema can describe itself. Any server built on a spec-compliant implementation answers **introspection** queries against the meta-fields \`__schema\` and \`__type\`. Tools use this to power autocompletion in GraphiQL and Apollo Sandbox, to generate TypeScript types (GraphQL Code Generator) and to detect breaking changes. Every object also has a \`__typename\` meta-field that returns the name of its concrete type, which clients use for caching and for handling unions.

Introspection is a development convenience; many teams disable it in production for public APIs. That reduces casual discovery, but it is not a security boundary, as module 4 explains.`,
      code: {
        language: "graphql",
        code: `{
  __type(name: "Post") {
    name
    fields { name type { name kind ofType { name } } }
  }
}`,
      },
    },
  ],

  syntax: {
    body: "A minimal schema and a query against it. The response mirrors the query's shape.",
    code: {
      language: "graphql",
      code: `# Schema (server)
type Query {
  post(id: ID!): Post
}

type Post {
  id: ID!
  title: String!
  author: User!
}

type User {
  id: ID!
  name: String!
}

# Operation (client)
query PostWithAuthor {
  post(id: "p1") {
    title
    author { name }
  }
}

# Response
# { "data": { "post": { "title": "Hello GraphQL", "author": { "name": "Ada" } } } }`,
    },
  },

  examples: [
    {
      id: "request-body",
      title: "Building a GraphQL HTTP request body",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const query = \`query PostTitle($id: ID!) {
  post(id: $id) { title }
}\`;

const body = {
  query,
  variables: { id: "p1" },
  operationName: "PostTitle",
};

// This is what fetch("/graphql", { method: "POST", body: JSON.stringify(body) }) sends
const json = JSON.stringify(body);
console.log(Object.keys(JSON.parse(json)));
console.log(JSON.parse(json).variables);
console.log(json.includes("\\\\n") ? "newlines are escaped in JSON" : "single line");`,
      expectedOutput: `[ 'query', 'variables', 'operationName' ]
{ id: 'p1' }
newlines are escaped in JSON`,
      explanation: `A GraphQL request is plain JSON: the document text in \`query\`, values in \`variables\`, and an \`operationName\`. Nothing about it is special to GraphQL at the HTTP layer, which is why any HTTP client (fetch, curl, axios) can call a GraphQL API. Notice the values travel in \`variables\`, not concatenated into the query string.`,
    },
    {
      id: "shape-mirrors-query",
      title: "The response mirrors the selection set",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A stored record with more fields than any one client needs
const post = {
  id: "p1",
  title: "Hello GraphQL",
  body: "A very long article body...",
  createdAt: "2026-01-10",
  author: { id: "u1", name: "Ada", email: "ada@example.com", bio: "..." },
};

// A selection set as a nested object: true = leaf field
const selection = { title: true, author: { name: true } };

function select(value, sel) {
  const out = {};
  for (const [field, sub] of Object.entries(sel)) {
    out[field] = sub === true ? value[field] : select(value[field], sub);
  }
  return out;
}

const data = select(post, selection);
console.log(data);
console.log("REST payload bytes:", JSON.stringify(post).length);
console.log("GraphQL payload bytes:", JSON.stringify(data).length);`,
      expectedOutput: `{ title: 'Hello GraphQL', author: { name: 'Ada' } }
REST payload bytes: 169
GraphQL payload bytes: 49`,
      explanation: `This tiny \`select\` function captures the core contract of GraphQL: the client describes a tree of fields and receives exactly that tree. The REST-style payload carries the body, email and bio the screen never shows. Real servers do this with resolvers and validation against a schema, but the shape rule is the same.`,
    },
    {
      id: "partial-data",
      title: "Reading data and errors together",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A typical response where one field failed but the rest succeeded
const response = {
  data: {
    post: { title: "Hello GraphQL", viewCount: null },
  },
  errors: [
    {
      message: "Analytics service unavailable",
      path: ["post", "viewCount"],
      extensions: { code: "SERVICE_UNAVAILABLE" },
    },
  ],
};

function handle({ data, errors = [] }) {
  for (const e of errors) {
    console.log("field", e.path.join("."), "failed:", e.extensions?.code);
  }
  if (data?.post) console.log("render title:", data.post.title);
}

handle(response);`,
      expectedOutput: `field post.viewCount failed: SERVICE_UNAVAILABLE
render title: Hello GraphQL`,
      explanation: `GraphQL supports **partial success**: a failing nullable field becomes \`null\` and an entry with a \`path\` is added to \`errors\`, while the rest of \`data\` is still usable. Clients must check both. Module 3's *Errors as data* lesson covers how to design for this.`,
    },
    {
      id: "fetch-client",
      title: "A minimal typed fetch client",
      level: "real-world",
      language: "typescript",
      runnable: false,
      filename: "graphql-client.ts",
      code: `type GraphQLResponse<T> = {
  data?: T | null;
  errors?: { message: string; path?: (string | number)[]; extensions?: Record<string, unknown> }[];
};

export async function gql<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const res = await fetch("https://api.example.com/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/graphql-response+json, application/json",
    },
    body: JSON.stringify({ query, variables }),
  });
  const body = (await res.json()) as GraphQLResponse<T>;
  if (body.errors?.length && !body.data) {
    throw new Error(body.errors.map((e) => e.message).join("; "));
  }
  return body.data as T;
}

// usage
const { post } = await gql<{ post: { title: string } | null }>(
  "query ($id: ID!) { post(id: $id) { title } }",
  { id: "p1" },
);`,
      explanation: `Many apps start with nothing more than \`fetch\`. The helper sends the standard body, accepts both media types, and throws only when there is no data at all, leaving partial errors to the caller. Larger apps adopt Apollo Client, urql or Relay for caching and generated types, but the wire format stays identical.`,
    },
  ],

  internals: `graphql-js turns the query string into an AST with a hand-written lexer and recursive-descent parser. The AST nodes (\`OperationDefinition\`, \`Field\`, \`FragmentSpread\`, \`Variable\` …) carry source locations, which is where the \`locations\` in error objects come from.

Validation runs a list of **rules** defined by the spec (about 25 in graphql-js 16, such as \`FieldsOnCorrectTypeRule\`, \`NoUnusedFragmentsRule\`, \`NoFragmentCyclesRule\`) in a single visitor pass over the AST with a \`TypeInfo\` helper that tracks the current schema type. Because parsing and validation depend only on the document and the schema, production servers cache parsed and validated documents keyed by the query string or its hash, so repeated operations skip straight to execution.

The schema itself is an in-memory graph of \`GraphQLObjectType\`, \`GraphQLScalarType\` and similar objects. Introspection is not magic: \`__schema\` and \`__type\` are ordinary fields with built-in resolvers that read this graph.`,

  mistakes: [
    {
      title: "Checking only the HTTP status",
      explanation: `With the legacy \`application/json\` media type, many servers return \`200 OK\` even when the response contains \`errors\`. Code that only checks \`res.ok\` silently renders \`undefined\` values.`,
      wrong: {
        language: "javascript",
        code: `const res = await fetch("/graphql", { method: "POST", headers, body });
if (!res.ok) throw new Error("failed");
const { data } = await res.json();
render(data.post.title); // crashes when data is null`,
      },
      right: {
        language: "javascript",
        code: `const { data, errors } = await (await fetch("/graphql", { method: "POST", headers, body })).json();
if (errors?.length) report(errors);
if (data?.post) render(data.post.title);`,
      },
    },
    {
      title: "Building queries with string concatenation",
      explanation: `Interpolating user input into the query text breaks caching (every query string is unique), defeats persisted queries, and opens the door to query injection. Pass values through \`variables\`.`,
      wrong: {
        language: "javascript",
        code: "const query = `{ post(id: \"${userInput}\") { title } }`;",
      },
      right: {
        language: "javascript",
        code: `const query = "query Post($id: ID!) { post(id: $id) { title } }";
const body = JSON.stringify({ query, variables: { id: userInput } });`,
      },
    },
    {
      title: "Treating GraphQL as a database query language",
      explanation: `GraphQL does not talk to a database by itself and has no joins, filters or sorting built in. Every field is backed by a resolver you write. Arguments such as \`orderBy\` or \`filter\` exist only if the schema designer adds them.`,
    },
  ],

  bestPractices: [
    "Give every operation a descriptive name (`query PostPage`), which makes logs, tracing and persisted queries readable.",
    "Always pass dynamic values through `variables`, never by building query strings.",
    "Handle `data` and `errors` independently on the client; partial data is normal.",
    "Send `Accept: application/graphql-response+json, application/json` so modern servers can use accurate status codes.",
    "Pick GraphQL for client-driven, relationship-heavy data needs, not as a default replacement for every REST endpoint.",
  ],

  interview: [
    {
      question: "What problems does GraphQL solve compared with REST, and what does it make harder?",
      answer: `It removes over-fetching and under-fetching by letting clients select fields and traverse relationships in one request, gives a typed contract with introspection-based tooling, and allows evolving the API without versions. It makes **HTTP caching** harder (one POST endpoint), shifts **cost control** to the server (arbitrary nesting needs depth/complexity limits), and makes **N+1** data access easy to introduce, so batching (DataLoader) becomes mandatory.`,
      level: "beginner",
    },
    {
      question: "Walk through what happens when a GraphQL server receives a request.",
      answer: `The HTTP layer extracts \`query\`, \`variables\` and \`operationName\`. The document is **parsed** into an AST (syntax errors return immediately), **validated** against the schema with the spec's rules (unknown fields, wrong argument types, unused fragments), then **executed**: variables are coerced, the chosen operation's root selection set is resolved field by field via resolvers, values are completed and serialised according to their types, and \`{ data, errors }\` is returned. Parse and validate results are typically cached per document.`,
      level: "intermediate",
    },
    {
      question: "Why might a GraphQL response contain both `data` and `errors`?",
      answer: `Because execution continues past field errors. A resolver that throws makes that field \`null\` (or its nearest nullable ancestor) and adds an error with a \`path\`; sibling fields still resolve. This partial-success model lets a page render most of its content when one backend is down.`,
      level: "intermediate",
    },
  ],

  exercises: [
    {
      id: "select-fields",
      kind: "code",
      language: "javascript",
      title: "Implement field selection",
      difficulty: "easy",
      prompt: `Write \`selectFields(value, selection)\` that returns only the requested fields. \`selection\` is a nested object where \`true\` marks a leaf field and an object marks a nested selection. If a nested value is an **array**, apply the sub-selection to each element. If a nested value is \`null\`, keep \`null\`.`,
      requirements: [
        "Return a new object containing only the selected keys",
        "Recurse into nested objects",
        "Map sub-selections over arrays",
        "Preserve null for missing nested objects",
      ],
      input: `selectFields({ id: 1, title: "A", tags: ["x"] }, { title: true })`,
      expectedOutput: `{ title: "A" }`,
      starter: `function selectFields(value, selection) {
  // return only the fields listed in selection
  return value;
}`,
      solution: `function selectFields(value, selection) {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) return value.map((item) => selectFields(item, selection));
  const out = {};
  for (const [field, sub] of Object.entries(selection)) {
    out[field] = sub === true ? value[field] : selectFields(value[field], sub);
  }
  return out;
}`,
      hints: [
        "Loop over the keys of `selection`, not of `value`.",
        "Handle `null` and arrays first, before treating the value as an object.",
        "For an array, call `selectFields` on each element with the same sub-selection.",
      ],
      tests: [
        { description: "selects leaf fields", call: `selectFields({ id: 1, title: "A", body: "B" }, { title: true })`, expected: { title: "A" } },
        { description: "recurses into objects", call: `selectFields({ title: "A", author: { name: "Ada", email: "a@x" } }, { author: { name: true } })`, expected: { author: { name: "Ada" } } },
        { description: "maps over arrays", call: `selectFields({ comments: [{ id: 1, text: "hi" }, { id: 2, text: "yo" }] }, { comments: { text: true } })`, expected: { comments: [{ text: "hi" }, { text: "yo" }] } },
        { description: "keeps null nested values", call: `selectFields({ author: null }, { author: { name: true } })`, expected: { author: null }, hidden: true },
      ],
      explanation: `The function walks the **selection**, not the data, which is exactly how GraphQL execution works: only requested fields are produced, in the requested shape. Lists apply the same sub-selection to each item, and \`null\` short-circuits further descent, mirroring how a null object field has no children in a response.`,
    },
    {
      id: "rest-vs-graphql-choice",
      kind: "self-check",
      language: "text",
      title: "Choose an API style",
      difficulty: "medium",
      prompt: `A company has (a) a public image CDN, (b) a mobile app whose home screen shows a user's profile, their 5 latest orders with product names, and unread notifications, and (c) a webhook that payment providers call. For each, decide REST or GraphQL and justify the choice in two or three sentences.`,
      requirements: [
        "Make a decision for each of the three cases",
        "Mention caching, round trips or client variability in the justification",
      ],
      hints: [
        "Think about which cases have one fixed consumer and which have varying data needs.",
        "Binary content and third-party callers who dictate the request format rarely benefit from a query language.",
      ],
      checklist: [
        "Image CDN: REST/plain HTTP, because GET URLs are cached by CDNs and browsers and there is nothing to select",
        "Mobile home screen: GraphQL, because one request fetches profile, orders and notifications with only the needed fields",
        "Webhook: REST, because the provider defines the payload and calls a fixed URL",
        "At least one justification mentions HTTP caching or round trips explicitly",
      ],
      solution: `(a) REST/static HTTP. Images are binary, identified by URL, and benefit from CDN and browser caching keyed by URL; GraphQL adds nothing.
(b) GraphQL. The screen needs data from three domains in one round trip, and the mobile client wants small payloads; a single query selects exactly profile fields, the 5 latest orders with product names and unread notifications.
(c) REST. The payment provider dictates the request format and calls a fixed URL; you cannot make it send GraphQL operations.`,
      explanation: `GraphQL shines when the **client** decides what data it needs across related entities. When the resource is a URL-addressable file or the caller is a third party with a fixed contract, plain HTTP endpoints are simpler and cache better.`,
    },
  ],

  quiz: [
    {
      id: "q-spec-scope",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these does the GraphQL specification itself define?",
      options: ["The query language syntax", "Validation rules", "How to store data in a database", "The execution algorithm", "How users authenticate"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Storage is entirely up to your resolvers.", null, "Authentication is left to the server and transport layer."],
      explanation: "The spec covers language, type system, introspection, validation, execution and response format. Storage, transport details, auth and caching are implementation concerns.",
    },
    {
      id: "q-body-fields",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "A standard GraphQL POST body contains `query`, `variables` and which third field used to pick one operation from a document with several?",
      options: ["operation", "operationName", "name", "type"],
      answer: 1,
      explanation: "`operationName` selects which named operation in the document to execute.",
    },
    {
      id: "q-200-errors",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "If a GraphQL response has HTTP status 200, it is safe to assume no errors occurred.",
      answer: false,
      explanation: "With `application/json` responses servers often return 200 for field errors and even some request errors. Always inspect the `errors` array.",
    },
    {
      id: "q-scenario-cache",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your team serves a public, rarely changing product catalogue to anonymous users and relies heavily on CDN caching. What is the main GraphQL drawback to plan for?",
      options: ["GraphQL cannot return lists", "POST requests to one endpoint are not cached by CDNs by default", "GraphQL responses cannot be gzipped", "GraphQL requires WebSockets"],
      answer: 1,
      explanation: "CDNs cache by URL and method. GraphQL's default POST-to-one-URL is not cacheable; you need GET requests (often with persisted queries) or application-level caching.",
    },
    {
      id: "q-typename",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which meta-field, available on every object type, returns the name of the object's concrete type?",
      accepted: ["__typename"],
      explanation: "`__typename` is implicitly defined on every object, interface and union selection and is used heavily by client caches.",
    },
  ],

  recap: [
    "GraphQL is a spec for a typed query language and its execution; implementations such as graphql-js do the work.",
    "Requests are usually `POST /graphql` with `{ query, variables, operationName }`; responses are `{ data, errors, extensions }`.",
    "Every request is parsed, validated against the schema, then executed by resolvers.",
    "Responses mirror the query shape and can contain partial data plus errors.",
    "GraphQL trades easy HTTP caching and simple cost control for client-driven, single-round-trip data fetching.",
  ],

  flashcards: [
    { id: "fc-phases", kind: "concept", front: "The three phases of handling a GraphQL request", back: "Parse → validate → execute." },
    { id: "fc-response", kind: "definition", front: "Top-level keys of a GraphQL response", back: "`data`, `errors` (only when something failed) and optional `extensions`." },
    { id: "fc-over-under", kind: "definition", front: "Over-fetching vs under-fetching", back: "Over-fetching: receiving fields you do not use. Under-fetching: needing extra round trips because one response lacks related data." },
    { id: "fc-introspection", kind: "concept", front: "What is introspection?", back: "Querying the schema itself through `__schema` and `__type`, used by IDEs and code generators." },
  ],

  references: [
    { label: "GraphQL: Introduction", url: "https://graphql.org/learn/" },
    { label: "GraphQL Specification", url: "https://spec.graphql.org/" },
    { label: "GraphQL over HTTP", url: "https://graphql.github.io/graphql-over-http/" },
    { label: "Serving over HTTP (graphql.org)", url: "https://graphql.org/learn/serving-over-http/" },
  ],
};

export default graphqlFundamentals;
