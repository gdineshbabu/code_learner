import type { Lesson } from "@/types/content";

const executionAlgorithm: Lesson = {
  slug: "execution-algorithm",
  title: "The Execution Algorithm: Parse, Validate, Execute",
  level: "intermediate",
  minutes: 45,
  summary: "Follow a request through parsing, validation and execution: field collection, parallel vs serial execution, value completion, null propagation and error paths.",
  objectives: [
    "Describe the three phases a GraphQL server runs for every request",
    "Explain how CollectFields merges fields, fragments and @skip/@include",
    "Contrast parallel execution of query fields with serial execution of mutation root fields",
    "Predict where a null lands when a non-null field fails",
    "Read the errors array: message, path, locations and extensions",
  ],
  keyConcepts: ["Parse / validate / execute", "Document AST", "CollectFields", "ExecuteSelectionSet", "Serial mutation execution", "CompleteValue", "Null propagation", "Error path", "Introspection"],

  what: `Every GraphQL request goes through the same pipeline defined by the GraphQL specification:

1. **Parse** the query text into a document **AST** (syntax errors stop here).
2. **Validate** the document against the schema with a fixed set of rules (unknown fields, wrong argument types, unused variables, fragment cycles and so on).
3. **Execute** the chosen operation: walk the selection sets level by level, call resolvers, and **complete** each value into the shape the schema promises.

The result is always \`{ data, errors }\`: \`data\` mirrors the query's shape, and \`errors\` lists any problems with a \`path\` showing exactly where they happened.`,

  why: `Understanding the algorithm turns GraphQL behaviour that looks surprising into something predictable. Why did one failing field null out the whole \`post\`? Null propagation. Why did two mutations not race each other? Serial root execution. Why did a response include data *and* errors? Partial results. Why does the same query string cost less on the second request? Parse/validate caching.

It also tells you where performance goes: parsing and validation cost CPU per request unless cached, and execution cost is dominated by resolvers, which the executor calls once per field **per object**. That last point is the root of the N+1 problem covered in the next lesson.`,

  how: `Execution starts at the operation's root type (\`Query\`, \`Mutation\` or \`Subscription\`) with the root value as \`parent\`. For each selection set the executor:

1. **CollectFields**: flattens the selection set into an ordered map of *response key → field nodes*, expanding fragment spreads and inline fragments whose type condition matches, dropping fields excluded by \`@skip\`/\`@include\`, and merging fields that share a response key.
2. **ExecuteField** for each entry: coerce arguments, call the resolver, then **CompleteValue** with the field's declared type: enforce non-null, map lists item by item, serialize scalars and enums, resolve abstract types, and recurse into the sub-selection for objects.
3. Assemble the result object in **selection order**.

For queries, fields at the same level may be executed in parallel (graphql-js starts all of them and awaits them together). For mutations, the **root fields** are executed **serially**, each one completing (including its sub-selection) before the next begins.`,

  subtopics: [
    {
      title: "Parse and validate",
      body: `The parser turns the request string into a \`DocumentNode\` containing operation and fragment definitions. Validation then runs every rule from the spec's validation section against the schema: fields must exist on their parent type, arguments must have the right types, variables must be defined and used, fragments must be used and must not form cycles, leaf fields must not have sub-selections and object fields must have one, and fields merged under the same response key must be compatible.

If validation fails, **nothing executes**: the response has only \`errors\` and no \`data\` key. Because a valid document is valid for that schema forever, servers cache parsed and validated documents keyed by the query string (Apollo Server and GraphQL Yoga do this by default), and persisted queries (module 4) can skip the work entirely.`,
    },
    {
      title: "CollectFields: fragments, directives and merging",
      body: `Before resolving anything, the executor flattens the selection set. Fragment spreads (\`...PostMeta\`) and inline fragments (\`... on Post\`) are expanded only if their type condition applies to the current object type. Fields with \`@skip(if: true)\` or \`@include(if: false)\` are removed. Fields that share the same **response key** (the alias, or the field name) are grouped together, so \`author { name }\` and \`author { id }\` in different fragments become one \`author\` field whose sub-selections are merged.

This is why fragments are free at runtime: the same field selected three times is still resolved once. Validation's *OverlappingFieldsCanBeMerged* rule guarantees that grouped fields have the same arguments and compatible types, so merging is always safe.`,
    },
    {
      title: "Parallel queries, serial mutations",
      body: `The spec says query fields "may be executed in parallel" because resolving data must be side-effect free. graphql-js calls every field resolver at a level synchronously, collecting promises, and then awaits them together, so independent I/O overlaps.

Mutation root fields are different: \`mutation { createPost(...) { id } publishPost(...) { id } }\` must run \`createPost\` to completion before \`publishPost\` starts, so later mutations can depend on earlier ones. Only the **top level** is serial; fields inside each mutation's payload are executed normally. Subscriptions execute the selection once per event delivered by the source stream (covered in module 1).`,
    },
    {
      title: "CompleteValue and null propagation",
      body: `After a resolver returns, \`CompleteValue\` makes the value match the declared type. Scalars are serialized (an \`Int\` resolver returning \`"12"\` is coerced, returning \`"abc"\` is an error). Lists are completed item by item with the index added to the path. Objects recurse into their sub-selection.

The critical rule is **non-null**: if a field of type \`T!\` resolves to \`null\` or throws, the error cannot be represented as \`null\` there, so the **parent** becomes null instead. This repeats upward until a nullable field absorbs it; if the chain reaches the root, \`data\` itself is \`null\`. Each error is reported once, at the path where it occurred. Designing where nullability sits is a schema-design decision covered in *Nullability and schema evolution* (module 3).`,
    },
    {
      title: "The errors array",
      body: `Each entry in \`errors\` has a \`message\`, \`locations\` (line and column in the query document), a \`path\` (response keys and list indexes leading to the failed field, such as \`["posts", 2, "author", "email"]\`) and optional \`extensions\` (for example \`{ "code": "FORBIDDEN" }\`). \`path\` is what lets a client match an error to the exact piece of UI that is missing.

Three situations produce errors: **request errors** (syntax, validation, bad variables) mean no execution and no \`data\`; **field errors** during execution give partial \`data\` plus \`errors\`; and HTTP/transport errors happen outside GraphQL entirely. Modelling expected failures as data is covered in *Errors as data* (module 3).`,
      code: {
        language: "json",
        code: `{
  "data": { "post": { "title": "Hello GraphQL", "author": null } },
  "errors": [
    {
      "message": "Not authorized",
      "locations": [{ "line": 4, "column": 7 }],
      "path": ["post", "author", "email"],
      "extensions": { "code": "FORBIDDEN" }
    }
  ]
}`,
      },
    },
    {
      title: "Introspection and meta-fields",
      body: `\`__typename\` can be selected on any object, interface or union and returns the concrete type name; the executor answers it without calling a resolver. On the query root, \`__schema\` and \`__type(name:)\` expose the whole type system. Tools such as GraphiQL, Apollo Sandbox and GraphQL Code Generator use these **introspection** queries to build autocomplete and generate types.

Introspection is executed by the same algorithm with built-in resolvers. Many production APIs disable it for public traffic to reduce their attack surface (module 4), relying on a published schema file instead.`,
    },
  ],

  syntax: {
    body: "The three phases with graphql-js's public API (the functions servers call internally).",
    code: {
      language: "typescript",
      code: `import { parse, validate, execute, specifiedRules, type ExecutionResult } from "graphql";

const document = parse(source);                         // 1. string -> DocumentNode (throws GraphQLError on syntax errors)
const validationErrors = validate(schema, document, specifiedRules); // 2. readonly GraphQLError[]
if (validationErrors.length > 0) {
  return { errors: validationErrors };                  // no "data" key: nothing executed
}
const result: ExecutionResult = await execute({         // 3. { data, errors? }
  schema,
  document,
  variableValues: { id: "p1" },
  operationName: "PostPage",
  contextValue: { viewer, loaders },
});`,
    },
  },

  examples: [
    {
      id: "parallel-vs-serial",
      title: "Parallel query fields vs serial mutation fields",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let log = [];
const rootFields = {
  first: async () => { log.push("first start"); await sleep(30); log.push("first end"); return 1; },
  second: async () => { log.push("second start"); await sleep(10); log.push("second end"); return 2; },
};

// Query root fields: started together, may finish in any order
async function executeFields(names) {
  const values = await Promise.all(names.map((name) => rootFields[name]()));
  return Object.fromEntries(names.map((name, i) => [name, values[i]]));
}

// Mutation root fields: each must finish before the next starts
async function executeFieldsSerially(names) {
  const result = {};
  for (const name of names) result[name] = await rootFields[name]();
  return result;
}

console.log(await executeFields(["first", "second"]));
console.log(log.join(" -> "));
log = [];
console.log(await executeFieldsSerially(["first", "second"]));
console.log(log.join(" -> "));`,
      expectedOutput: `{ first: 1, second: 2 }
first start -> second start -> second end -> first end
{ first: 1, second: 2 }
first start -> first end -> second start -> second end`,
      explanation: `These are simplified versions of graphql-js's \`executeFields\` and \`executeFieldsSerially\`. In the query version both resolvers start immediately and \`second\` finishes first, yet the result object still lists \`first\` before \`second\`: **response key order always follows the selection order**, not completion order. In the mutation version the second root field does not start until the first has fully completed.`,
    },
    {
      id: "collect-fields",
      title: "CollectFields: fragments, @include and merging",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// query PostPage($withStats: Boolean!) {
//   post(id: "p1") {
//     id
//     title
//     ...PostMeta
//     author { name }
//     ... on Post { author { id } }
//     views @include(if: $withStats)
//   }
// }
// fragment PostMeta on Post { id createdAt }
const fragments = {
  PostMeta: { typeCondition: "Post", selections: [
    { kind: "Field", name: "id" },
    { kind: "Field", name: "createdAt" },
  ] },
};
const postSelections = [
  { kind: "Field", name: "id" },
  { kind: "Field", name: "title" },
  { kind: "FragmentSpread", name: "PostMeta" },
  { kind: "Field", name: "author", selections: [{ kind: "Field", name: "name" }] },
  { kind: "InlineFragment", typeCondition: "Post", selections: [
    { kind: "Field", name: "author", selections: [{ kind: "Field", name: "id" }] },
  ] },
  { kind: "Field", name: "views", include: "withStats" },
];

function collectFields(typeName, selections, variables, grouped = new Map(), visited = new Set()) {
  for (const sel of selections) {
    if (sel.include && !variables[sel.include]) continue; // @include(if: false)
    if (sel.skip && variables[sel.skip]) continue;        // @skip(if: true)
    if (sel.kind === "Field") {
      const key = sel.alias ?? sel.name;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(sel);
    } else if (sel.kind === "InlineFragment") {
      if (sel.typeCondition && sel.typeCondition !== typeName) continue;
      collectFields(typeName, sel.selections, variables, grouped, visited);
    } else if (sel.kind === "FragmentSpread") {
      if (visited.has(sel.name)) continue;
      visited.add(sel.name);
      const fragment = fragments[sel.name];
      if (fragment.typeCondition !== typeName) continue;
      collectFields(typeName, fragment.selections, variables, grouped, visited);
    }
  }
  return grouped;
}

const withoutStats = collectFields("Post", postSelections, { withStats: false });
console.log([...withoutStats.keys()]);
console.log("author field nodes:", withoutStats.get("author").length);
const merged = withoutStats.get("author").flatMap((node) => node.selections.map((s) => s.name));
console.log("author sub-selection:", merged);
console.log([...collectFields("Post", postSelections, { withStats: true }).keys()]);`,
      expectedOutput: `[ 'id', 'title', 'createdAt', 'author' ]
author field nodes: 2
author sub-selection: [ 'name', 'id' ]
[ 'id', 'title', 'createdAt', 'author', 'views' ]`,
      explanation: `The selection is pre-parsed into plain objects (the sandbox has no GraphQL parser). \`id\` appears twice (directly and via \`PostMeta\`) but yields one response key. The two \`author\` selections are grouped, and their sub-selections are merged when \`author\` is executed, so the author resolver runs **once** and returns both \`name\` and \`id\`. \`views\` only appears when \`$withStats\` is true. Real type-condition checks also accept interfaces and unions the object type belongs to; this sketch compares names only.`,
    },
    {
      id: "mini-executor-null-propagation",
      title: "A mini executor with null propagation and error paths",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Mini executor: selections are pre-parsed objects (no parser in the sandbox).
const schema = {
  Query: { post: "Post" },
  Post: { title: "String!", author: "User!" },
  User: { name: "String!", email: "String!" },
};
const SCALARS = new Set(["String", "Int", "Float", "Boolean", "ID"]);

const resolvers = {
  Query: { post: (_p, args) => ({ id: args.id, title: "Hello GraphQL", authorId: "u1" }) },
  Post: { author: () => ({ id: "u1", name: "Ada", email: "ada@example.com" }) },
  User: {
    email: (user, _args, ctx) => {
      if (!ctx.viewerId) throw new Error("Not authorized");
      return user.email;
    },
  },
};

async function executeSelectionSet(typeName, selections, parent, ctx, path) {
  const entries = await Promise.all(
    selections.map(async (sel) => {
      const key = sel.alias ?? sel.name;
      return [key, await executeField(typeName, sel, parent, ctx, [...path, key])];
    })
  );
  return Object.fromEntries(entries); // keys keep selection order
}

async function executeField(typeName, sel, parent, ctx, path) {
  const fieldType = schema[typeName][sel.name];
  const resolve = resolvers[typeName]?.[sel.name] ?? ((obj) => obj[sel.name]);
  try {
    const value = await resolve(parent, sel.args ?? {}, ctx);
    return await completeValue(fieldType, value, sel, ctx, path);
  } catch (error) {
    if (!error.recorded) {
      ctx.errors.push({ message: error.message, path });
      error.recorded = true;
    }
    if (fieldType.endsWith("!")) throw error; // bubble to the parent
    return null; // nullable field absorbs the error
  }
}

async function completeValue(type, value, sel, ctx, path) {
  if (type.endsWith("!")) {
    const result = await completeValue(type.slice(0, -1), value, sel, ctx, path);
    if (result === null) throw new Error("Cannot return null for non-nullable field");
    return result;
  }
  if (value === null || value === undefined) return null;
  if (SCALARS.has(type)) return value;
  return executeSelectionSet(type, sel.selections, value, ctx, path);
}

async function execute(selections, viewerId) {
  const ctx = { viewerId, errors: [] };
  let data;
  try {
    data = await executeSelectionSet("Query", selections, undefined, ctx, []);
  } catch {
    data = null;
  }
  return ctx.errors.length ? { data, errors: ctx.errors } : { data };
}

// { post(id: "p1") { title author { name email } } }
const query = [
  { name: "post", args: { id: "p1" }, selections: [
    { name: "title" },
    { name: "author", selections: [{ name: "name" }, { name: "email" }] },
  ] },
];

console.log(JSON.stringify(await execute(query, "u1")));
console.log(JSON.stringify(await execute(query, null)));
schema.User.email = "String"; // make email nullable
console.log(JSON.stringify(await execute(query, null)));`,
      expectedOutput: `{"data":{"post":{"title":"Hello GraphQL","author":{"name":"Ada","email":"ada@example.com"}}}}
{"data":{"post":null},"errors":[{"message":"Not authorized","path":["post","author","email"]}]}
{"data":{"post":{"title":"Hello GraphQL","author":{"name":"Ada","email":null}}},"errors":[{"message":"Not authorized","path":["post","author","email"]}]}`,
      explanation: `This ~60-line executor follows the spec's structure: \`executeSelectionSet\` → \`executeField\` → \`completeValue\`. In the second run \`User.email\` throws; because \`email\` is \`String!\` the error bubbles to \`author\` (\`User!\`, also non-null) and on to \`post\`, which is nullable and absorbs it, so the whole post is lost. The error is recorded **once** with the path where it happened. In the third run \`email\` is nullable, so only that field is null and the rest of the post survives. That difference is why nullability is a design decision, not a formality.`,
    },
    {
      id: "document-cache",
      title: "Caching parsed and validated documents",
      level: "real-world",
      language: "typescript",
      filename: "src/graphql/handler.ts",
      code: `import { parse, validate, execute, specifiedRules, GraphQLError, type DocumentNode, type GraphQLSchema } from "graphql";

// LRU keyed by query text: valid documents stay valid for a given schema
const documentCache = new Map<string, DocumentNode>();
const MAX_DOCUMENTS = 1000;

function getValidatedDocument(schema: GraphQLSchema, source: string): DocumentNode | readonly GraphQLError[] {
  const cached = documentCache.get(source);
  if (cached) {
    documentCache.delete(source);       // refresh LRU position
    documentCache.set(source, cached);
    return cached;
  }
  let document: DocumentNode;
  try {
    document = parse(source, { maxTokens: 2000 }); // cap parser work for huge documents
  } catch (error) {
    return [error as GraphQLError];
  }
  const errors = validate(schema, document, specifiedRules);
  if (errors.length > 0) return errors; // never cache invalid documents
  if (documentCache.size >= MAX_DOCUMENTS) {
    documentCache.delete(documentCache.keys().next().value!);
  }
  documentCache.set(source, document);
  return document;
}

export async function handleGraphQL(schema: GraphQLSchema, body: { query: string; variables?: Record<string, unknown>; operationName?: string }, contextValue: unknown) {
  const document = getValidatedDocument(schema, body.query);
  if (Array.isArray(document)) return { errors: document };
  return execute({
    schema,
    document: document as DocumentNode,
    variableValues: body.variables,
    operationName: body.operationName,
    contextValue,
  });
}`,
      explanation: `Servers like Apollo Server and GraphQL Yoga already include a document cache; this hand-written version shows why it is safe and what it saves. Parse and validate depend only on the query text and the schema, so the result can be reused across requests (the cache must be cleared when the schema changes). Variables and context still differ per request, so \`execute\` always runs. \`maxTokens\` (available in graphql-js 16) limits how much work a malicious oversized document can force on the parser.`,
    },
  ],

  internals: `graphql-js implements the spec almost line for line. \`execute()\` calls \`buildExecutionContext\` (selects the operation by \`operationName\`, coerces \`variableValues\` against declared variable types, indexes fragments), then \`executeOperation\`, which picks \`executeFieldsSerially\` for mutations and \`executeFields\` otherwise. \`collectFields\` returns a map of response key → \`FieldNode[]\` and is memoised per (return type, field nodes) so lists of 1,000 objects do not re-collect the same sub-selection 1,000 times.

\`executeField\` resolves the field definition, builds \`info\`, calls the resolver, and passes the result to \`completeValue\`, which handles \`GraphQLNonNull\`, \`GraphQLList\`, leaf types (\`serialize\`), abstract types (\`resolveType\`) and object types (\`collectSubfields\` then \`executeFields\`). Errors are caught in \`executeField\`, wrapped with \`locatedError\` (adding \`path\` and \`locations\`) and passed to \`handleFieldError\`, which **rethrows** if the field type is non-null and otherwise records the error and returns null. graphql-js avoids promises when nothing is async: \`executeFields\` only builds a promise (via \`promiseForObject\`) if at least one field value is a promise. Incremental delivery (\`@defer\`/\`@stream\`) extends this algorithm with subsequent payloads and is still an RFC; graphql-js ships it only in experimental builds.`,

  mistakes: [
    {
      title: "Assuming query fields run one after another",
      explanation: `Two sibling query fields are started concurrently. A resolver that relies on a side effect of a sibling (for example, one field writing to \`context\` and another reading it) will see inconsistent results. Query resolvers should be free of side effects; put ordered side effects in separate mutation root fields.`,
    },
    {
      title: "Expecting a mutation payload's nested fields to run serially",
      explanation: `Only the mutation's **root** fields are serial. Inside \`createPost { post { author { name } } stats }\`, sub-fields execute like any query. Ordering guarantees between nested resolvers do not exist.`,
      wrong: {
        language: "graphql",
        code: `# Expecting "notify" to run after "post" inside one payload
mutation {
  createPost(input: { title: "Hi" }) {
    post { id }
    notify    # a field with side effects: not ordered relative to "post"
  }
}`,
      },
      right: {
        language: "graphql",
        code: `# Ordered side effects belong in separate root fields (executed serially)
mutation {
  createPost(input: { title: "Hi" }) { post { id } }
  notifyFollowers(postTitle: "Hi") { sent }
}`,
      },
    },
    {
      title: "Making every field non-null",
      explanation: `With \`String!\` everywhere, one failing leaf (a slow recommendation service, a permission check) nulls out the nearest nullable ancestor, often the entire \`data\`. Partial results are one of GraphQL's strengths; non-null should be reserved for fields that truly can never fail independently. Module 3 covers how to choose.`,
    },
    {
      title: "Treating HTTP 200 as success",
      explanation: `With the traditional \`application/json\` response type, GraphQL servers return HTTP 200 for execution errors, and the newer GraphQL-over-HTTP \`application/graphql-response+json\` format still returns 200 when there is any \`data\`. Clients and monitoring must inspect the \`errors\` array, not just the status code.`,
      wrong: {
        language: "typescript",
        code: `const res = await fetch("/graphql", { method: "POST", headers, body });
if (res.ok) render((await res.json()).data); // ignores errors and partial data`,
      },
      right: {
        language: "typescript",
        code: `const res = await fetch("/graphql", { method: "POST", headers, body });
const { data, errors } = await res.json();
if (errors?.length) reportErrors(errors); // match by path to show partial UI
if (data) render(data);`,
      },
    },
  ],

  bestPractices: [
    "Let your server cache parsed and validated documents (or use persisted queries) so repeated operations skip parse/validate.",
    "Keep query resolvers free of side effects so the executor can run sibling fields concurrently.",
    "Put operations that must happen in order as separate mutation root fields, which the spec executes serially.",
    "Decide nullability deliberately: use nullable fields at boundaries where partial failure is acceptable.",
    "Use `path` from the errors array on the client to map failures to specific UI regions instead of failing the whole screen.",
    "Bound parser and validation work for untrusted input (token limits, depth/complexity limits from module 4).",
  ],

  interview: [
    {
      question: "Walk through what happens between receiving a GraphQL request and sending the response.",
      answer: `The server parses the query string into an AST (syntax errors end here), validates it against the schema using the specified rules (validation errors end here, with no \`data\`), coerces variables, selects the operation, and executes it from the root type. Execution collects fields for each selection set, calls each field's resolver, completes values according to their types (non-null checks, list mapping, scalar serialization, abstract type resolution, recursion into objects), and assembles results in selection order. Field errors are collected with their path; the response is \`{ data, errors }\`.`,
      level: "intermediate",
    },
    {
      question: "Why are mutation root fields executed serially while query fields can run in parallel?",
      answer: `Query fields are expected to be side-effect free, so their order cannot change the result and the server may overlap their I/O. Mutation root fields perform writes, and a client sending \`mutation { a b }\` expects \`b\` to observe the effects of \`a\`. The spec therefore requires executing root mutation fields one at a time, each fully completed (including its sub-selection) before the next. Nested fields in the payload are executed normally.`,
      level: "intermediate",
    },
    {
      question: "A non-null field deep in the response throws. What does the client receive?",
      answer: `The error is recorded once in \`errors\` with the field's path and locations. Because the field cannot be null, the executor nulls its parent instead; if the parent is also non-null, the null keeps propagating upward until it reaches a nullable field, which becomes \`null\`. If every field up to the root is non-null, \`data\` is \`null\`. Sibling fields outside the nulled subtree are still returned.`,
      level: "advanced",
    },
    {
      question: "What is the difference between a request error and a field error?",
      answer: `A request error (syntax, validation, invalid variable values, unknown operation name) happens before execution: the response contains \`errors\` and no \`data\` entry. A field error happens during execution (a resolver throws, a non-null field returns null, a scalar fails to serialize): execution continues elsewhere, the response contains partial \`data\` plus \`errors\` with paths.`,
      level: "intermediate",
    },
  ],

  exercises: [
    {
      id: "execute-root-fields",
      kind: "code",
      language: "javascript",
      title: "Execute root fields for queries and mutations",
      difficulty: "medium",
      prompt: `Implement \`async executeRootFields(operationType, fields)\`. \`fields\` is an array of \`[responseKey, resolverFn]\` pairs where each resolver takes no arguments and returns a value or a promise.

- For \`"query"\`, start all resolvers before awaiting any of them.
- For \`"mutation"\`, run them one at a time, awaiting each before calling the next.
- In both cases return an object whose keys are in the **original order**, regardless of completion order.`,
      requirements: [
        "Queries: call every resolver before awaiting (concurrent)",
        "Mutations: strictly sequential",
        "Result key order matches the input order",
      ],
      starter: `async function executeRootFields(operationType, fields) {
  const result = {};
  for (const [key, resolve] of fields) {
    result[key] = resolve();
  }
  return result;
}`,
      hints: [
        "For queries, `Promise.all(fields.map(([, fn]) => fn()))` starts everything at once; then rebuild the object from the original keys.",
        "For mutations, a `for...of` loop with `await` inside guarantees each resolver finishes before the next is called.",
      ],
      solution: `async function executeRootFields(operationType, fields) {
  if (operationType === "mutation") {
    const result = {};
    for (const [key, resolve] of fields) {
      result[key] = await resolve();
    }
    return result;
  }
  const values = await Promise.all(fields.map(([, resolve]) => resolve()));
  return Object.fromEntries(fields.map(([key], i) => [key, values[i]]));
}`,
      tests: [
        {
          description: "query resolves values in key order",
          call: `executeRootFields("query", [["a", () => 1], ["b", async () => 2]])`,
          expected: { a: 1, b: 2 },
        },
        {
          description: "query fields start concurrently",
          call: `(async () => { const log = []; const slow = async (n, ms) => { log.push("start " + n); await new Promise((r) => setTimeout(r, ms)); log.push("end " + n); return n; }; const res = await executeRootFields("query", [["x", () => slow("x", 20)], ["y", () => slow("y", 5)]]); return { keys: Object.keys(res), log }; })()`,
          expected: { keys: ["x", "y"], log: ["start x", "start y", "end y", "end x"] },
        },
        {
          description: "mutation fields run serially",
          call: `(async () => { const log = []; const slow = async (n, ms) => { log.push("start " + n); await new Promise((r) => setTimeout(r, ms)); log.push("end " + n); return n; }; const res = await executeRootFields("mutation", [["x", () => slow("x", 20)], ["y", () => slow("y", 5)]]); return { res, log }; })()`,
          expected: { res: { x: "x", y: "y" }, log: ["start x", "end x", "start y", "end y"] },
        },
        {
          description: "a later mutation sees the effect of an earlier one",
          call: `(async () => { let count = 0; const inc = async () => { await new Promise((r) => setTimeout(r, 5)); count += 1; return count; }; return executeRootFields("mutation", [["first", inc], ["second", inc]]); })()`,
          expected: { first: 1, second: 2 },
          hidden: true,
        },
      ],
      explanation: `This mirrors graphql-js's \`executeFields\` (start all, await together) and \`executeFieldsSerially\` (reduce over fields, awaiting each). Rebuilding the object from the original key order is what guarantees the response follows the query's selection order.`,
    },
    {
      id: "null-propagation-target",
      kind: "code",
      language: "javascript",
      title: "Find where a null lands",
      difficulty: "medium",
      prompt: `A field at the end of a response path failed. Implement \`nullTarget(pathTypes)\` where \`pathTypes\` lists each field on the path from the root to the failed field as \`{ key, nonNull }\` (list indexes are included as entries like \`{ key: 2, nonNull: true }\` for \`[Post!]\` items).

Return the response path (array of keys) of the field that ends up \`null\` after propagation, or \`null\` if the entire \`data\` becomes null.`,
      requirements: [
        "Walk upward from the failed field until a nullable entry is found",
        "Return the path up to and including that entry",
        "Return null when every entry is non-null",
      ],
      input: `nullTarget([{ key: "post", nonNull: false }, { key: "author", nonNull: true }, { key: "email", nonNull: true }])`,
      expectedOutput: `["post"]`,
      starter: `function nullTarget(pathTypes) {
  return pathTypes.map((entry) => entry.key);
}`,
      hints: [
        "Loop from the last index down to 0 and stop at the first entry with `nonNull === false`.",
        "Use `pathTypes.slice(0, i + 1).map((e) => e.key)` to build the path; if the loop finishes, return `null`.",
      ],
      solution: `function nullTarget(pathTypes) {
  for (let i = pathTypes.length - 1; i >= 0; i--) {
    if (!pathTypes[i].nonNull) {
      return pathTypes.slice(0, i + 1).map((entry) => entry.key);
    }
  }
  return null;
}`,
      tests: [
        {
          description: "nullable leaf absorbs its own error",
          call: `nullTarget([{ key: "post", nonNull: false }, { key: "author", nonNull: true }, { key: "bio", nonNull: false }])`,
          expected: ["post", "author", "bio"],
        },
        {
          description: "bubbles to the nearest nullable ancestor",
          call: `nullTarget([{ key: "post", nonNull: false }, { key: "author", nonNull: true }, { key: "email", nonNull: true }])`,
          expected: ["post"],
        },
        {
          description: "non-null list items null out the whole list field",
          call: `nullTarget([{ key: "posts", nonNull: false }, { key: 2, nonNull: true }, { key: "title", nonNull: true }])`,
          expected: ["posts"],
        },
        {
          description: "nullable list items only lose the one item",
          call: `nullTarget([{ key: "posts", nonNull: true }, { key: 2, nonNull: false }, { key: "title", nonNull: true }])`,
          expected: ["posts", 2],
          hidden: true,
        },
        {
          description: "all non-null: data becomes null",
          call: `nullTarget([{ key: "viewer", nonNull: true }, { key: "name", nonNull: true }])`,
          expected: null,
          hidden: true,
        },
      ],
      explanation: `Null propagation is a walk up the response path: each non-null position rethrows to its parent, and the first nullable position records \`null\`. Note the list cases: \`[Post!]\` means one bad item empties the whole list field, while \`[Post]!\` lets the list keep its other items.`,
    },
    {
      id: "collect-response-keys",
      kind: "code",
      language: "javascript",
      title: "Collect response keys",
      difficulty: "hard",
      prompt: `Implement \`responseKeys(typeName, selections, variables, fragments)\` that returns the ordered, de-duplicated list of response keys the executor would produce for one object, following CollectFields:

- A selection is \`{ kind: "Field", name, alias? , skipIf?, includeIf? }\`, \`{ kind: "InlineFragment", typeCondition?, selections }\` or \`{ kind: "FragmentSpread", name }\`.
- \`skipIf\` / \`includeIf\` hold a variable name: skip the field when \`variables[skipIf]\` is true, or when \`includeIf\` is set and \`variables[includeIf]\` is false.
- Fragments apply only if their \`typeCondition\` (when present) equals \`typeName\`. \`fragments\` maps names to \`{ typeCondition, selections }\`.
- The response key is the alias if present, otherwise the field name. Keep first-seen order.`,
      requirements: [
        "Handle fields, aliases, inline fragments and fragment spreads recursively",
        "Honour skipIf and includeIf",
        "Ignore fragments whose type condition does not match",
        "Return unique keys in first-seen order",
      ],
      starter: `function responseKeys(typeName, selections, variables, fragments) {
  return selections.filter((s) => s.kind === "Field").map((s) => s.name);
}`,
      hints: [
        "Write an inner recursive `visit(selections)` that pushes keys into a `Set` (sets keep insertion order).",
        "For a FragmentSpread, look up `fragments[sel.name]` and visit its selections only when the type condition matches.",
      ],
      solution: `function responseKeys(typeName, selections, variables, fragments) {
  const keys = new Set();
  const visit = (list) => {
    for (const sel of list) {
      if (sel.skipIf && variables[sel.skipIf]) continue;
      if (sel.includeIf && !variables[sel.includeIf]) continue;
      if (sel.kind === "Field") {
        keys.add(sel.alias ?? sel.name);
      } else if (sel.kind === "InlineFragment") {
        if (!sel.typeCondition || sel.typeCondition === typeName) visit(sel.selections);
      } else if (sel.kind === "FragmentSpread") {
        const fragment = fragments[sel.name];
        if (fragment && (!fragment.typeCondition || fragment.typeCondition === typeName)) visit(fragment.selections);
      }
    }
  };
  visit(selections);
  return [...keys];
}`,
      tests: [
        {
          description: "aliases become response keys",
          call: `responseKeys("Post", [{ kind: "Field", name: "id" }, { kind: "Field", name: "title", alias: "headline" }], {}, {})`,
          expected: ["id", "headline"],
        },
        {
          description: "fragments expand and duplicates merge",
          call: `responseKeys("Post", [{ kind: "Field", name: "id" }, { kind: "FragmentSpread", name: "Meta" }], {}, { Meta: { typeCondition: "Post", selections: [{ kind: "Field", name: "id" }, { kind: "Field", name: "createdAt" }] } })`,
          expected: ["id", "createdAt"],
        },
        {
          description: "non-matching inline fragments are ignored",
          call: `responseKeys("User", [{ kind: "Field", name: "__typename" }, { kind: "InlineFragment", typeCondition: "Post", selections: [{ kind: "Field", name: "title" }] }, { kind: "InlineFragment", typeCondition: "User", selections: [{ kind: "Field", name: "name" }] }], {}, {})`,
          expected: ["__typename", "name"],
        },
        {
          description: "skip and include directives",
          call: `responseKeys("Post", [{ kind: "Field", name: "views", includeIf: "stats" }, { kind: "Field", name: "body", skipIf: "compact" }, { kind: "Field", name: "id" }], { stats: false, compact: true }, {})`,
          expected: ["id"],
          hidden: true,
        },
      ],
      explanation: `This is the key-ordering half of CollectFields. The real algorithm also keeps every field node per key (so sub-selections can be merged), checks abstract types in type conditions, and tracks visited fragment names so a fragment spread twice is expanded only once.`,
    },
  ],

  quiz: [
    {
      id: "exec-validation-fail",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A query selects a field that does not exist on its type. What does the response contain?",
      options: ["data with that field set to null, plus an error", "Only errors; no resolver runs", "An empty data object", "A partial result from the valid fields"],
      answer: 1,
      optionNotes: ["That is what happens for field errors during execution, not validation errors.", null, "Validation failures produce no data entry at all.", "Validation is all-or-nothing for the document."],
      explanation: "Unknown fields fail validation, which happens before execution. The response has `errors` and no `data` key.",
    },
    {
      id: "exec-key-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "In `{ slow fast }`, `slow` resolves after 100 ms and `fast` after 1 ms. In what order do the keys appear in `data`?",
      options: ["fast, slow", "slow, fast", "Undefined; depends on timing", "Alphabetical"],
      answer: 1,
      explanation: "Results are assembled in selection order regardless of completion order, so `slow` comes first.",
    },
    {
      id: "exec-mutation-serial",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In a mutation, every nested field inside each payload is also executed serially.",
      answer: false,
      explanation: "Only the root mutation fields run serially. Sub-selections are executed with normal (potentially parallel) semantics.",
    },
    {
      id: "exec-null-bubble",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Schema: `type Query { feed: [Post!] }`, `type Post { title: String! }`. The `title` resolver throws for the third post. What is `data.feed`?",
      options: ["The list with the third item set to null", "The list without the third item", "null", "The list with title: null on the third item"],
      answer: 2,
      optionNotes: ["Items are `Post!`, so an item cannot be null.", "GraphQL never silently drops items.", null, "`title` is `String!`, so it cannot be null either."],
      explanation: "`title` is non-null so the post is nulled; the post is a non-null list item (`Post!`) so the list is nulled; `feed` is nullable, so `data.feed` becomes null.",
    },
    {
      id: "exec-path",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which property of an entry in the `errors` array lists the response keys and list indexes leading to the failed field?",
      accepted: ["path", "error.path"],
      explanation: "`path` (for example `[\"posts\", 2, \"author\"]`) identifies the exact response position; `locations` points into the query document.",
    },
    {
      id: "exec-cache",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which phases' results can safely be cached across requests keyed by the query string (for a fixed schema)?",
      options: ["Parsing", "Validation", "Execution", "Context creation"],
      answers: [0, 1],
      explanation: "Parse and validate depend only on the document text and the schema. Execution depends on variables, context and data, and context is per request.",
    },
  ],

  recap: [
    "Every request is parsed, validated, then executed; request errors stop before execution and produce no `data`.",
    "CollectFields expands fragments, applies @skip/@include and merges fields by response key, so repeated selections resolve once.",
    "Query fields may run in parallel; mutation root fields run serially; results always follow selection order.",
    "CompleteValue enforces types: non-null violations propagate null to the nearest nullable ancestor (possibly `data` itself).",
    "Errors carry `message`, `locations`, `path` and optional `extensions`; partial data plus errors is a normal response.",
    "Parsed and validated documents can be cached per schema; introspection is ordinary execution over built-in meta-fields.",
  ],

  flashcards: [
    { id: "fc-exec-phases", kind: "concept", front: "The three phases of a GraphQL request", back: "Parse (text → AST), validate (AST vs schema rules), execute (resolve and complete fields)." },
    { id: "fc-exec-collect", kind: "definition", front: "CollectFields", back: "Flattens a selection set into response key → field nodes: expands matching fragments, applies @skip/@include, merges same-key fields." },
    { id: "fc-exec-serial", kind: "concept", front: "Which fields execute serially?", back: "Only the root fields of a mutation. Query fields and nested fields may execute in parallel." },
    { id: "fc-exec-null", kind: "concept", front: "Null propagation", back: "A null/error in a non-null field nulls its parent, repeating upward until a nullable field (or `data`) absorbs it. The error is reported once with its path." },
    { id: "fc-exec-request-error", kind: "interview", front: "Request error vs field error", back: "Request errors (syntax/validation/variables) → no `data`. Field errors during execution → partial `data` + `errors`." },
  ],

  references: [
    { label: "GraphQL Specification: Execution", url: "https://spec.graphql.org/October2021/#sec-Execution" },
    { label: "GraphQL Specification: Validation", url: "https://spec.graphql.org/October2021/#sec-Validation" },
    { label: "GraphQL Learn: Execution", url: "https://graphql.org/learn/execution/" },
    { label: "GraphQL over HTTP specification", url: "https://graphql.github.io/graphql-over-http/draft/" },
  ],
};

export default executionAlgorithm;
