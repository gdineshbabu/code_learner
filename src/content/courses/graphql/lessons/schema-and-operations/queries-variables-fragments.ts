import type { Lesson } from "@/types/content";

const queriesVariablesFragments: Lesson = {
  slug: "queries-variables-fragments",
  title: "Queries: Arguments, Aliases, Variables, Fragments and Directives",
  level: "beginner",
  minutes: 45,
  summary: "Write production-quality queries with named operations, arguments, aliases, typed variables, reusable and inline fragments, and @include/@skip.",
  objectives: [
    "Write named queries with arguments and aliases",
    "Declare typed variables with defaults and pass them in the request",
    "Reuse selections with named fragments and query abstract types with inline fragments",
    "Toggle fields conditionally with @include and @skip",
    "Explain which validation rules reject a malformed operation",
  ],
  keyConcepts: ["Operation name", "Selection set", "Arguments", "Aliases", "Variables", "Default values", "Fragments", "Inline fragments", "@include / @skip", "Validation"],

  what: `A **query** is a read operation. Its body is a **selection set**: the fields you want, each optionally with **arguments**, nested selection sets for object fields, and **aliases** to rename results. **Variables** (\`$id: ID!\`) make the operation reusable by separating the query text from its input values. **Fragments** are named, reusable pieces of a selection set, and **inline fragments** select fields conditionally on the concrete type of an interface or union. The executable directives **\`@include(if:)\`** and **\`@skip(if:)\`** toggle fields at request time.`,

  why: `Most production GraphQL traffic is a fixed set of queries written once in the client codebase and executed millions of times with different variables. Variables keep the document text constant, which enables parse/validation caching, persisted queries and safe input handling. Fragments let each UI component declare the data it needs next to its code (*fragment colocation*, the core idea of Relay and Apollo Client's fragment APIs), so a page query is assembled from its components and never over- or under-fetches as the UI changes.`,

  how: `An executable document contains one or more **operation definitions** and any number of **fragment definitions**. When a request arrives, the server picks the operation (by \`operationName\` if there are several), **coerces the variables** against their declared types (applying defaults and rejecting missing required ones), then **collects fields**: fragment spreads are expanded in place, inline fragments are kept only if the object's type matches the type condition, and fields with \`@skip(if: true)\` or \`@include(if: false)\` are dropped. Fields with the same response key (alias or name) are **merged** into one, which is why the validator requires them to be identical in arguments.`,

  subtopics: [
    {
      title: "Operations, names and arguments",
      body: `The full form is \`query OperationName(variables) { ... }\`. A document with a single anonymous query can use the shorthand \`{ ... }\`, but always name operations in real code: names appear in server logs, tracing, metrics and persisted-query manifests, and are required when a document contains more than one operation.

Any field can take **arguments**, not just root fields. Arguments are how you paginate (\`comments(first: 5)\`), filter, or ask for a variant (\`avatar(size: 64)\`). Argument values can be literals of any input type: \`"text"\`, \`42\`, \`true\`, \`null\`, enum values without quotes (\`PUBLISHED\`), lists \`[1, 2]\` and input objects \`{ title: "x" }\`.`,
      code: {
        language: "graphql",
        code: `query PostPage {
  post(by: { slug: "hello-graphql" }) {
    title
    status
    author {
      displayName
      avatar(size: 64)
    }
    comments(first: 5) {
      text
    }
  }
}`,
      },
    },
    {
      title: "Aliases",
      body: `The response key of a field defaults to the field name. An **alias** (\`alias: field\`) renames it, which is required when you ask for the same field twice with different arguments, because two different values cannot share one JSON key. Aliases are also handy for adapting names to client conventions. Note that aliases multiply work on the server: \`a: expensive, b: expensive, c: expensive\` runs the resolver three times, which is one reason for cost limits (module 4).`,
      code: {
        language: "graphql",
        code: `query AvatarSizes {
  viewer {
    small: avatar(size: 32)
    large: avatar(size: 256)
    name: displayName
  }
}
# { "data": { "viewer": { "small": "...32.png", "large": "...256.png", "name": "Ada" } } }`,
      },
    },
    {
      title: "Variables and default values",
      body: `Variables are declared after the operation name with a \`$\`, a type and an optional default: \`($first: Int = 10, $status: PostStatus!)\`. Their values are sent in the request's \`variables\` JSON object. Rules worth knowing:

- Variable types must be **input types** (scalars, enums, input objects, lists of them).
- A required variable (\`!\` without default) missing from \`variables\` is a **request error**; nothing executes.
- A variable can be used anywhere a value of a compatible type is expected. Passing a nullable variable \`$x: Int\` to a non-null argument \`Int!\` is only allowed if the variable or the argument has a default value.
- Values are coerced: an \`ID\` variable accepts \`"42"\` or \`42\`; an \`Int\` given as \`"42"\` is rejected. A single value passed to a list type is wrapped into a one-item list.`,
      code: {
        language: "graphql",
        code: `query AuthorPosts($handle: String!, $first: Int = 10, $status: PostStatus = PUBLISHED) {
  user(handle: $handle) {
    displayName
    posts(first: $first, status: $status) {
      title
    }
  }
}
# variables: { "handle": "ada", "first": 3 }`,
      },
    },
    {
      title: "Fragments and fragment colocation",
      body: `A **named fragment** is \`fragment Name on Type { ...fields }\` and is used with a spread \`...Name\`. The type condition says which type the fragment applies to. Fragments are expanded at execution, so they never change the response shape; they only avoid repetition.

In component-based UIs, each component exports the fragment describing its data (\`PostCard_post\`), and the page query spreads them. With Relay and Apollo Client's **data masking**, a component can read only the fields from its own fragment, which prevents hidden coupling between components. Validation forbids **unused fragments** and **fragment cycles** (a fragment that spreads itself directly or indirectly).`,
      code: {
        language: "graphql",
        code: `fragment AuthorChip on User {
  id
  displayName
  avatar(size: 32)
}

fragment PostCard on Post {
  id
  title
  excerpt
  author { ...AuthorChip }
}

query HomeFeed($first: Int = 20) {
  feed(first: $first) {
    ...PostCard
  }
}`,
      },
    },
    {
      title: "Inline fragments, __typename and directives",
      body: `When a field returns an **interface or union**, select type-specific fields with **inline fragments** \`... on Type { }\`. Request \`__typename\` so the client knows which branch it received. Inline fragments without a type condition are useful to apply a directive to a group of fields.

\`@include(if: Boolean!)\` keeps a field only if the condition is true; \`@skip(if: Boolean!)\` drops it if true. If both are present, the field is included only when \`@include\` is true **and** \`@skip\` is false. They are evaluated during field collection, so a skipped field is never resolved. Other directives such as \`@defer\` and \`@stream\` are proposals implemented experimentally by some servers and clients (for example graphql-js 17 pre-releases, Apollo and Yoga) but are not yet in the official spec.`,
      code: {
        language: "graphql",
        code: `query Search($term: String!, $withAuthors: Boolean = false) {
  search(term: $term) {
    __typename
    ... on Post {
      title
      author @include(if: $withAuthors) { displayName }
    }
    ... on User {
      displayName
    }
    ... on Video {
      title
      durationSeconds
    }
  }
}`,
      },
    },
  ],

  syntax: {
    body: "Every piece of query syntax from this lesson in one document.",
    code: {
      language: "graphql",
      code: `query PostDetail($id: ID!, $commentCount: Int = 5, $preview: Boolean = false) {
  node(id: $id) {
    __typename
    ... on Post {
      ...PostHeader
      body @skip(if: $preview)
      latest: comments(first: $commentCount) { text }
    }
  }
}

fragment PostHeader on Post {
  title
  publishedAt
  author { displayName }
}`,
    },
  },

  examples: [
    {
      id: "variable-coercion",
      title: "Coercing variables against their declarations",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Declared: query ($handle: String!, $first: Int = 10, $tags: [String!])
const definitions = [
  { name: "handle", type: "String", required: true },
  { name: "first", type: "Int", required: false, defaultValue: 10 },
  { name: "tags", type: "String", list: true, required: false },
];

function coerceVariables(defs, input) {
  const out = {};
  for (const d of defs) {
    let value = input[d.name];
    if (value === undefined) {
      if (d.required) throw new Error('Variable "$' + d.name + '" of required type was not provided.');
      if ("defaultValue" in d) out[d.name] = d.defaultValue;
      continue;
    }
    if (d.list && value !== null && !Array.isArray(value)) value = [value]; // list input coercion
    out[d.name] = value;
  }
  return out;
}

console.log(coerceVariables(definitions, { handle: "ada" }));
console.log(coerceVariables(definitions, { handle: "ada", first: 3, tags: "graphql" }));
try {
  coerceVariables(definitions, { first: 3 });
} catch (err) {
  console.log(err.message);
}`,
      expectedOutput: `{ handle: 'ada', first: 10 }
{ handle: 'ada', first: 3, tags: [ 'graphql' ] }
Variable "$handle" of required type was not provided.`,
      explanation: `Before execution starts, the server builds the final variable values: defaults fill in omitted optional variables, a single value given for a list type is wrapped in a list, and a missing required variable aborts the whole request with an error. Omitted optional variables without defaults stay **absent**, which is different from an explicit \`null\` (this distinction matters for "partial update" mutations).`,
    },
    {
      id: "aliases-merge",
      title: "Response keys, aliases and field merging",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Selections after parsing: alias is optional
const selections = [
  { name: "avatar", alias: "small", args: { size: 32 } },
  { name: "avatar", alias: "large", args: { size: 256 } },
  { name: "displayName" },
  { name: "displayName" }, // duplicated by a fragment spread
];

const user = {
  avatar: ({ size }) => "https://cdn.example.com/ada-" + size + ".png",
  displayName: () => "Ada",
};

const grouped = new Map();
for (const s of selections) {
  const key = s.alias ?? s.name;
  if (!grouped.has(key)) grouped.set(key, s); // same key: merged into one field
}

const result = {};
for (const [key, s] of grouped) result[key] = user[s.name](s.args ?? {});
console.log(result);
console.log("resolver calls:", grouped.size);`,
      expectedOutput: `{ small: 'https://cdn.example.com/ada-32.png', large: 'https://cdn.example.com/ada-256.png', displayName: 'Ada' }
resolver calls: 3`,
      explanation: `The executor groups fields by **response key** (alias if present, otherwise the name). Two \`displayName\` selections merge into one resolver call, while the two aliased \`avatar\` fields are separate calls with different arguments. Validation (*OverlappingFieldsCanBeMergedRule*) rejects a document where one key would map to different fields or arguments, because only one value could be returned.`,
    },
    {
      id: "collect-fields",
      title: "Expanding fragments and evaluating @skip/@include",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const fragments = {
  PostHeader: { typeCondition: "Post", selections: [{ field: "title" }, { field: "author" }] },
};

const selectionSet = [
  { field: "__typename" },
  { spread: "PostHeader" },
  { field: "body", directives: { skip: "preview" } },
  { inline: "Video", selections: [{ field: "durationSeconds" }] },
  { inline: "Post", selections: [{ field: "wordCount", directives: { include: "stats" } }] },
];

function shouldInclude(sel, vars) {
  const d = sel.directives ?? {};
  if (d.skip && vars[d.skip]) return false;
  if (d.include && !vars[d.include]) return false;
  return true;
}

function collectFields(typeName, selections, vars, out = []) {
  for (const sel of selections) {
    if (!shouldInclude(sel, vars)) continue;
    if (sel.field) out.push(sel.field);
    else if (sel.spread) {
      const frag = fragments[sel.spread];
      if (frag.typeCondition === typeName) collectFields(typeName, frag.selections, vars, out);
    } else if (sel.inline === typeName) collectFields(typeName, sel.selections, vars, out);
  }
  return out;
}

console.log(collectFields("Post", selectionSet, { preview: false, stats: true }));
console.log(collectFields("Post", selectionSet, { preview: true, stats: false }));
console.log(collectFields("Video", selectionSet, { preview: false, stats: true }));`,
      expectedOutput: `[ '__typename', 'title', 'author', 'body', 'wordCount' ]
[ '__typename', 'title', 'author' ]
[ '__typename', 'body', 'durationSeconds' ]`,
      explanation: `This is a simplified **CollectFields** from the spec. Spreads and inline fragments are flattened into a single list of fields, but only when their type condition matches the runtime type of the object (\`Post\` or \`Video\`). Directives are evaluated against the coerced variables *before* any resolver runs, so skipped fields cost nothing. The real algorithm also handles interfaces (a condition on \`Content\` matches every implementing type) and avoids visiting the same fragment twice.`,
    },
    {
      id: "colocated-fragments",
      title: "Colocated fragments in a React client",
      level: "real-world",
      language: "tsx",
      filename: "PostCard.tsx",
      code: `import { gql, useFragment } from "@apollo/client";

export const POST_CARD_FRAGMENT = gql\`
  fragment PostCard on Post {
    id
    title
    excerpt
    author { id displayName }
  }
\`;

export function PostCard({ id }: { id: string }) {
  const { data, complete } = useFragment({
    fragment: POST_CARD_FRAGMENT,
    from: { __typename: "Post", id },
  });
  if (!complete) return null;
  return (
    <article>
      <h2>{data.title}</h2>
      <p>{data.excerpt}</p>
      <small>by {data.author.displayName}</small>
    </article>
  );
}

// HomePage.tsx
export const HOME_FEED_QUERY = gql\`
  query HomeFeed($first: Int = 20) {
    feed(first: $first) { id ...PostCard }
  }
  \${POST_CARD_FRAGMENT}
\`;`,
      explanation: `The component owns its data requirements. The page query spreads \`...PostCard\` and includes the fragment definition, so adding a field to the card means editing one file. \`useFragment\` reads the card's data from Apollo Client's normalized cache by \`__typename\` and \`id\`. Relay enforces the same pattern at compile time with its compiler.`,
    },
  ],

  internals: `Variables are coerced once per request by \`getVariableValues\` in graphql-js, which walks each variable definition, applies defaults and runs input coercion (\`coerceInputValue\`). Errors here produce a response with only \`errors\` and no \`data\` key, because execution never started.

Validation rules relevant to this lesson include \`NoUndefinedVariablesRule\`, \`NoUnusedVariablesRule\`, \`VariablesInAllowedPositionRule\` (type compatibility of variable usage), \`KnownFragmentNamesRule\`, \`NoUnusedFragmentsRule\`, \`NoFragmentCyclesRule\`, \`PossibleFragmentSpreadsRule\` (a fragment on \`Video\` cannot be spread where only \`User\` is possible) and \`OverlappingFieldsCanBeMergedRule\`. The last one is the most expensive rule: naive implementations are quadratic in the number of fields, a known denial-of-service vector that graphql-js mitigates with caching of compared pairs.

During execution, \`collectFields\` produces an ordered map from response key to the list of field nodes. Merged fields' sub-selections are combined, so selecting \`author { name }\` in one fragment and \`author { id }\` in another yields \`author { name id }\` with a single \`author\` resolver call.`,

  mistakes: [
    {
      title: "Asking for the same field with different arguments without aliases",
      explanation: `Both fields would need the response key \`avatar\`, so validation fails with *Fields "avatar" conflict because they have differing arguments*.`,
      wrong: { language: "graphql", code: `{ viewer { avatar(size: 32) avatar(size: 256) } }` },
      right: { language: "graphql", code: `{ viewer { small: avatar(size: 32) large: avatar(size: 256) } }` },
    },
    {
      title: "Passing a nullable variable to a required argument",
      explanation: `\`post(id: ID!)\` requires a non-null value. A variable declared \`$id: ID\` might be null, so \`VariablesInAllowedPositionRule\` rejects the document.`,
      wrong: { language: "graphql", code: `query ($id: ID) { post(id: $id) { title } }` },
      right: { language: "graphql", code: `query ($id: ID!) { post(id: $id) { title } }` },
    },
    {
      title: "Forgetting __typename on abstract fields",
      explanation: `Without \`__typename\` the client cannot reliably tell which inline fragment matched, and normalized caches cannot store union or interface members correctly. Apollo Client adds it automatically, but hand-written fetch code does not.`,
    },
    {
      title: "Selecting a field that only exists on one member of a union",
      explanation: `On a union only \`__typename\` can be selected directly. Every other field must be inside an inline or named fragment for a specific type.`,
      wrong: { language: "graphql", code: `{ search(term: "ql") { title } }` },
      right: { language: "graphql", code: `{ search(term: "ql") { __typename ... on Post { title } ... on User { displayName } } }` },
    },
  ],

  bestPractices: [
    "Name every operation and keep the name unique across the client codebase.",
    "Use variables for every dynamic value so the document text stays constant and cacheable.",
    "Colocate fragments with the components that render the data and spread them into page queries.",
    "Request `__typename` and `id` on every object you want a normalized client cache to store.",
    "Use `@include`/`@skip` for optional sections instead of maintaining near-duplicate queries.",
    "Avoid deep selections you do not render; every field has a server cost.",
  ],

  interview: [
    {
      question: "Why should clients use variables instead of string interpolation?",
      answer: `Variables keep the operation text **static**, so the server can cache its parsed and validated form and clients can use persisted queries (sending only a hash). They are **typed and coerced** by the server, so invalid input is rejected before execution and no string escaping or injection is possible. They also make logs and metrics group by operation instead of by every unique string.`,
      level: "beginner",
    },
    {
      question: "What is fragment colocation and why do Relay and Apollo encourage it?",
      answer: `Each UI component declares a fragment with the fields it renders, stored next to the component. Parent queries spread the fragments of their children. This keeps data requirements and rendering in sync, avoids over-fetching when components are removed and under-fetching when they change, and with **data masking** prevents components from depending on fields fetched for someone else.`,
      level: "intermediate",
    },
    {
      question: "How are `@skip` and `@include` evaluated, and do they reduce server work?",
      answer: `They are evaluated during field collection using the coerced variable values, before any resolver for those fields runs. A skipped field is removed from the selection, so its resolver and its whole subtree never execute. If both directives are present, the field is included only when \`@include(if:)\` is true and \`@skip(if:)\` is false.`,
      level: "intermediate",
    },
  ],

  exercises: [
    {
      id: "response-keys",
      kind: "code",
      language: "javascript",
      title: "Compute response keys and detect conflicts",
      difficulty: "medium",
      prompt: `Selections are objects \`{ name, alias?, args? }\` where \`args\` is a plain object. Write \`responseKeys(selections)\` that returns the list of unique response keys in first-seen order, or throws an \`Error\` with message \`Conflict on "<key>"\` if two selections share a response key but have a different \`name\` or different \`args\` (compare args with \`JSON.stringify\`; missing args equals \`{}\`).`,
      requirements: [
        "Use the alias as the key when present, otherwise the field name",
        "Merge identical selections",
        "Throw `Conflict on \"key\"` for incompatible duplicates",
      ],
      input: `responseKeys([{ name: "a" }, { name: "b", alias: "x" }, { name: "a" }])`,
      expectedOutput: `["a", "x"]`,
      starter: `function responseKeys(selections) {
  return selections.map((s) => s.name);
}`,
      solution: `function responseKeys(selections) {
  const seen = new Map();
  for (const s of selections) {
    const key = s.alias ?? s.name;
    const signature = s.name + JSON.stringify(s.args ?? {});
    if (seen.has(key)) {
      if (seen.get(key) !== signature) throw new Error('Conflict on "' + key + '"');
    } else {
      seen.set(key, signature);
    }
  }
  return [...seen.keys()];
}`,
      hints: [
        "Use a `Map` from response key to something that identifies the field and its arguments.",
        "A signature like `name + JSON.stringify(args ?? {})` makes comparison a string equality.",
        "A `Map` preserves insertion order, so `[...map.keys()]` gives first-seen order.",
      ],
      tests: [
        { description: "merges duplicates and uses aliases", call: `responseKeys([{ name: "a" }, { name: "b", alias: "x" }, { name: "a" }])`, expected: ["a", "x"] },
        { description: "aliases allow different args", call: `responseKeys([{ name: "avatar", alias: "s", args: { size: 32 } }, { name: "avatar", alias: "l", args: { size: 256 } }])`, expected: ["s", "l"] },
        { description: "detects differing args", call: `(() => { try { responseKeys([{ name: "avatar", args: { size: 1 } }, { name: "avatar", args: { size: 2 } }]); return "no error"; } catch (e) { return e.message; } })()`, expected: `Conflict on "avatar"` },
        { description: "detects alias pointing to different fields", call: `(() => { try { responseKeys([{ name: "title", alias: "x" }, { name: "body", alias: "x" }]); return "no error"; } catch (e) { return e.message; } })()`, expected: `Conflict on "x"`, hidden: true },
        { description: "missing args equals empty args", call: `responseKeys([{ name: "id" }, { name: "id", args: {} }])`, expected: ["id"], hidden: true },
      ],
      explanation: `This is the essence of the *OverlappingFieldsCanBeMerged* validation rule plus the field grouping step of execution. One JSON key can hold one value, so selections that share a key must be the same field with the same arguments; otherwise the document is rejected before execution.`,
    },
    {
      id: "write-feed-query",
      kind: "self-check",
      language: "graphql",
      title: "Write a feed query with fragments and directives",
      difficulty: "easy",
      prompt: `Using the blog schema from the previous lesson, write a named query \`Feed\` that takes \`$first\` (default 10) and \`$withComments\` (default false). It loads \`search(term: "graphql", first: $first)\` and, for posts, the title and a \`PostMeta\` fragment (author display name and publish date); for users, the handle. Include the two latest comments' text only when \`$withComments\` is true, under the alias \`latestComments\`.`,
      requirements: [
        "Named operation with typed variables and defaults",
        "A named fragment `PostMeta on Post`",
        "Inline fragments for the union members",
        "`@include` on the aliased comments field",
      ],
      hints: [
        "`search` returns a union, so request `__typename` and use `... on Post` / `... on User`.",
        "The alias goes before the field name: `latestComments: comments(first: 2)`.",
      ],
      checklist: [
        "Operation is `query Feed($first: Int = 10, $withComments: Boolean = false)`",
        "`__typename` is selected on the union",
        "`fragment PostMeta on Post { author { displayName } publishedAt }` is defined and spread",
        "`latestComments: comments(first: 2) @include(if: $withComments)` appears inside `... on Post`",
        "`... on User { handle }` is present",
      ],
      solution: `query Feed($first: Int = 10, $withComments: Boolean = false) {
  search(term: "graphql", first: $first) {
    __typename
    ... on Post {
      id
      title
      ...PostMeta
      latestComments: comments(first: 2) @include(if: $withComments) {
        edges { node { text } }
      }
    }
    ... on User {
      id
      handle
    }
  }
}

fragment PostMeta on Post {
  author { displayName }
  publishedAt
}`,
      explanation: `Variables make the feed reusable, the union forces type-conditioned selections, the named fragment can be shared with other queries, and the directive removes the comments subtree entirely when not needed. (\`comments\` is a connection in our schema, hence \`edges { node }\`; module 3 explains connections.)`,
    },
  ],

  quiz: [
    {
      id: "q-alias-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What are the keys of `data.viewer` for this query?",
      code: { language: "graphql", code: `{ viewer { id handle: displayName displayName } }` },
      options: ["`id`, `displayName`", "`id`, `handle`, `displayName`", "`id`, `handle`", "Validation error"],
      answer: 1,
      explanation: "`handle` is an alias for `displayName`; the second `displayName` uses its own name as the key. Different keys, so both appear.",
    },
    {
      id: "q-missing-var",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An operation declares `$id: ID!` but the request's `variables` is `{}`. What does the client receive?",
      options: [
        "`data` with `post: null`",
        "A response with an `errors` entry and no execution",
        "The server substitutes an empty string",
        "Only a warning in `extensions`",
      ],
      answer: 1,
      explanation: "Variable coercion fails before execution starts, so the response contains a request error and no `data`.",
    },
    {
      id: "q-skip-include",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With `field @include(if: true) @skip(if: true)`, the field is included.",
      answer: false,
      explanation: "A field is included only if `@include` is true AND `@skip` is false.",
    },
    {
      id: "q-fragment-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why is this document rejected?",
      code: { language: "graphql", code: `query Home { viewer { displayName } }\n\nfragment PostCard on Post { title }` },
      options: ["Fragments must come before operations", "`PostCard` is never used", "`viewer` needs arguments", "Fragments cannot select scalar fields"],
      answer: 1,
      explanation: "The `NoUnusedFragmentsRule` rejects documents with fragments that are not spread anywhere. Definition order does not matter.",
    },
    {
      id: "q-inline-frag",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the syntax to select `durationSeconds` only when a `search` result is a `Video`: `search(term: \"x\") { ___ Video { durationSeconds } }`",
      accepted: ["... on", "...on"],
      explanation: "An inline fragment is written `... on TypeName { fields }`.",
    },
  ],

  recap: [
    "Name operations; use arguments on any field and aliases to request one field several ways.",
    "Variables are typed, coerced before execution, can have defaults, and keep query text static.",
    "Named fragments reuse selections and enable colocation; inline fragments handle interfaces and unions.",
    "`@include` and `@skip` prune fields during field collection, before resolvers run.",
    "Validation rejects unused or cyclic fragments, incompatible variable positions and conflicting response keys.",
  ],

  flashcards: [
    { id: "fc-alias", kind: "syntax", front: "Syntax for an alias", back: "`aliasName: fieldName(args)`, e.g. `small: avatar(size: 32)`." },
    { id: "fc-variables", kind: "syntax", front: "Declare an optional Int variable with default 10", back: "`query Q($first: Int = 10) { ... }`" },
    { id: "fc-fragment", kind: "syntax", front: "Define and use a named fragment", back: "`fragment PostCard on Post { title }` … `...PostCard`" },
    { id: "fc-colocation", kind: "concept", front: "Fragment colocation", back: "Each component declares the fragment for the data it renders; page queries spread those fragments." },
    { id: "fc-response-key", kind: "definition", front: "Response key", back: "The alias of a field if present, otherwise its name; fields with the same key are merged." },
  ],

  references: [
    { label: "GraphQL: Queries", url: "https://graphql.org/learn/queries/" },
    { label: "Spec: Executable Definitions and Fragments", url: "https://spec.graphql.org/draft/#sec-Language.Fragments" },
    { label: "Spec: Validation", url: "https://spec.graphql.org/draft/#sec-Validation" },
    { label: "Apollo Client: Fragments", url: "https://www.apollographql.com/docs/react/data/fragments" },
  ],
};

export default queriesVariablesFragments;
