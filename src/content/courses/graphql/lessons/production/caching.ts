import type { Lesson } from "@/types/content";

const caching: Lesson = {
  slug: "caching",
  title: "Caching GraphQL: HTTP, Server and Client",
  level: "advanced",
  minutes: 45,
  summary: "Cache GraphQL at every layer: GET + persisted queries for CDNs, cache-control hints, full response caches with invalidation, data-layer caches, and normalized client caches.",
  objectives: [
    "Explain why POST-to-one-endpoint defeats HTTP caching and how GET + APQ restores it",
    "Compute an operation's overall cache policy from per-field cache hints",
    "Choose between response caching, data-layer caching and per-request DataLoader caching",
    "Describe how normalized client caches store entities by `__typename` and `id` and stay consistent after mutations",
  ],
  keyConcepts: ["HTTP caching / CDN", "GET requests + APQ", "@cacheControl hints", "maxAge and scope (PUBLIC / PRIVATE)", "Response cache", "Tag-based invalidation", "Data-layer cache (Redis)", "Normalized client cache"],

  what: `Caching in GraphQL happens at four layers, each with different keys and lifetimes:

1. **HTTP / CDN cache**: caches whole responses at the edge, keyed by URL. Only works for GET requests.
2. **Server response cache**: caches whole operation results inside or in front of the GraphQL server, keyed by query + variables (+ user for private data).
3. **Data-layer cache**: caches the results of database or service calls that resolvers make (for example in Redis), shared across operations and users.
4. **Client cache**: libraries such as Apollo Client, urql's Graphcache and Relay store results *normalized* by entity identity so different queries share the same \`Post:1\` object.

The per-request **DataLoader** cache from module 2 is a fifth, tiny layer: it deduplicates within one request and is discarded afterwards.`,

  why: `REST gets caching almost for free: \`GET /posts/1\` is a stable URL, so browsers, CDNs and reverse proxies cache it using \`Cache-Control\` headers. A typical GraphQL client sends every operation as \`POST /graphql\` with the query in the body. CDNs do not cache POST, and even if they did, one URL represents thousands of different queries.

Without a deliberate strategy, every request reaches your resolvers and database, latency is high for global users, and read-heavy pages (a popular post, a home feed) cost as much on the millionth view as on the first. Getting caching right is also a correctness issue: caching a response that contains \`viewer { email }\` in a shared CDN leaks private data to other users.`,

  how: `- **Make responses addressable.** Send queries as GET with the operation in the URL. Because full query text makes URLs long, combine GET with persisted queries: the URL contains only \`extensions={"persistedQuery":{"sha256Hash":…}}\` and variables, which is short and stable, so a CDN can key on it.
- **Compute a policy per operation.** Each field may carry a cache hint (\`maxAge\`, \`scope\`). The server combines the hints of every field in the response: the overall \`maxAge\` is the **minimum**, and the scope is \`PRIVATE\` if **any** field is private. The result becomes the \`Cache-Control\` header.
- **Cache inside the server.** A response cache stores results under a key built from the document, variables and, for private data, a session id; entries are evicted by TTL or invalidated by entity tags when mutations change data.
- **Cache below resolvers.** Data sources cache expensive lookups (cache-aside in Redis), independent of query shape.
- **Normalize on the client.** The client splits each response into entities keyed by \`__typename:id\` and stores references, so updating one entity updates every query that shows it.`,

  subtopics: [
    {
      title: "GET requests, APQ and CDNs",
      body: `The GraphQL-over-HTTP specification allows \`GET /graphql?query=…&variables=…\` for **queries** (never mutations). To make this CDN-friendly:

- Use persisted queries so URLs contain a hash instead of the document (APQ or trusted documents, see the previous lesson). Apollo Client's persisted-query link has \`useGETForHashedQueries: true\` for exactly this.
- Return a correct \`Cache-Control\` header per response (from cache hints) and \`Vary\` on headers that change the response.
- Keep authenticated, personalised operations \`private\` or uncacheable; only public data belongs in a shared CDN cache.

Apollo Server requires a CSRF-prevention header (such as \`apollo-require-preflight\` or a non-simple \`content-type\`) on GET requests by default, so browser clients must send one.`,
      code: {
        language: "text",
        code: `GET /graphql?extensions={"persistedQuery":{"version":1,"sha256Hash":"ecf4ed…"}}&variables={"id":"1"}
→ 200 OK
   Cache-Control: max-age=300, public
   (CDN caches it; the next viewer of Post 1 is served from the edge)`,
      },
    },
    {
      title: "Cache hints and the overall policy",
      body: `Apollo Server's cache-control feature reads a \`@cacheControl\` directive from the schema (you must declare it in your SDL) and lets resolvers set hints dynamically with \`info.cacheControl.setCacheHint\`. Rules worth memorising:

- Root fields and fields returning **object, interface or union** types default to \`maxAge: 0\` unless hinted; **scalar** fields inherit their parent's hint. One unhinted object field therefore makes the whole response uncacheable, which is a safe default.
- \`@cacheControl(inheritMaxAge: true)\` on a field makes it inherit from its parent instead of defaulting to 0.
- The overall policy is the minimum \`maxAge\` and the most restrictive \`scope\`. With \`maxAge: 0\` the server sends \`cache-control: no-store\` (behaviour of current Apollo Server versions).`,
      code: {
        language: "graphql",
        code: `enum CacheControlScope { PUBLIC PRIVATE }
directive @cacheControl(maxAge: Int, scope: CacheControlScope, inheritMaxAge: Boolean)
  on FIELD_DEFINITION | OBJECT | INTERFACE | UNION

type Post @cacheControl(maxAge: 300) {
  id: ID!
  title: String!
  author: User! @cacheControl(maxAge: 600)
  viewerHasLiked: Boolean! @cacheControl(maxAge: 30, scope: PRIVATE)
}`,
      },
    },
    {
      title: "Full response caching and invalidation",
      body: `A **response cache** (Apollo's \`@apollo/server-plugin-response-cache\`, GraphQL Yoga's \`useResponseCache\` envelop plugin, or a CDN) stores entire results. The hard part is invalidation:

- **TTL only**: simplest; data may be stale for up to \`maxAge\`. Fine for feeds and public content.
- **Entity-tag invalidation**: while executing, record every \`__typename:id\` in the response as a tag. A mutation that changes \`Post:1\` purges all cached responses tagged \`Post:1\`. Envelop's response cache does this automatically by inspecting results, and several CDNs support purge-by-tag (surrogate keys).
- **Private data**: key the cache by a session id so user A never receives user B's \`PRIVATE\` response, or simply do not cache it on shared layers.`,
    },
    {
      title: "Data-layer caching vs the DataLoader cache",
      body: `The DataLoader cache from module 2 is **per request**: it deduplicates \`load(7)\` calls inside one operation, then is thrown away. It must not be shared across requests, because it has no expiry and no authorization context.

For cross-request caching, cache *below* resolvers in data sources: a cache-aside lookup in Redis (\`GET user:7\`, on miss query PostgreSQL and \`SET user:7 … EX 60\`), and invalidate on writes. Combine both: DataLoader batches the misses into one \`WHERE id = ANY($1)\` query, Redis serves the hits. Data-layer caches work for every query shape, which makes them more reusable than response caches when queries are highly varied.`,
      code: {
        language: "typescript",
        code: `// Per request: new DataLoader in context(); its batch function consults Redis first.
const userLoader = new DataLoader(async (ids: readonly string[]) => {
  const cached = await redis.mGet(ids.map((id) => "user:" + id));
  const missing = ids.filter((_, i) => cached[i] === null);
  const rows = missing.length ? await db.users.findMany({ where: { id: { in: missing } } }) : [];
  await Promise.all(rows.map((u) => redis.set("user:" + u.id, JSON.stringify(u), { EX: 60 })));
  const byId = new Map(rows.map((u) => [u.id, u]));
  return ids.map((id, i) => (cached[i] ? JSON.parse(cached[i]!) : byId.get(id) ?? null));
});`,
      },
    },
    {
      title: "Normalized client caches",
      body: `Apollo Client's \`InMemoryCache\`, urql's Graphcache and Relay's store **normalize** responses: every object with a type name and id is stored once under a key such as \`Post:1\` (Relay uses globally unique ids), and parents store references to it. Consequences:

- A mutation that returns \`{ id title }\` for \`Post:1\` automatically updates every rendered query that shows that post, with no refetch.
- Always select \`id\` (and let the client add \`__typename\`) so objects can be normalized; objects without an id are stored inside their parent.
- Adding or removing items from **lists** is not automatic: the cache cannot know that a new post belongs in \`posts(first: 10)\`. You update it with \`cache.modify\`/\`update\` functions, \`refetchQueries\`, or connection-aware helpers (Relay's \`@appendEdge\`, Apollo field policies with \`merge\` for pagination).`,
    },
  ],

  syntax: {
    body: "Apollo Server 5 with cache hints and the response cache plugin. The `sessionId` function makes PRIVATE responses cacheable per user.",
    code: {
      language: "typescript",
      filename: "server.ts",
      code: `import { ApolloServer } from "@apollo/server";
import responseCachePlugin from "@apollo/server-plugin-response-cache";

const resolvers = {
  Query: {
    post: async (_parent, { id }, ctx, info) => {
      const post = await ctx.loaders.post.load(id);
      if (post?.status === "DRAFT") info.cacheControl.setCacheHint({ maxAge: 0 }); // never cache drafts
      return post;
    },
  },
};

const server = new ApolloServer({
  typeDefs,   // includes the @cacheControl declaration and hints
  resolvers,
  plugins: [
    responseCachePlugin({
      sessionId: async ({ request }) => request.http?.headers.get("authorization") ?? null,
    }),
  ],
});`,
    },
  },

  examples: [
    {
      id: "overall-policy",
      title: "Computing the overall cache policy",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function overallPolicy(hints) {
  let maxAge = Infinity;
  let scope = "PUBLIC";
  for (const h of hints) {
    maxAge = Math.min(maxAge, h.maxAge);
    if (h.scope === "PRIVATE") scope = "PRIVATE";
  }
  return { maxAge, scope };
}

function header({ maxAge, scope }) {
  return maxAge > 0 ? "max-age=" + maxAge + ", " + scope.toLowerCase() : "no-store";
}

const publicPost = [
  { path: "post", maxAge: 300 },
  { path: "post.author", maxAge: 600 },
];
const withViewer = [...publicPost, { path: "post.viewerHasLiked", maxAge: 30, scope: "PRIVATE" }];
const withUnhinted = [...publicPost, { path: "post.comments", maxAge: 0 }];

console.log(header(overallPolicy(publicPost)));
console.log(header(overallPolicy(withViewer)));
console.log(header(overallPolicy(withUnhinted)));`,
      expectedOutput: `max-age=300, public
max-age=30, private
no-store`,
      explanation: `The response can only be cached as long as its **shortest-lived** field, and one private field makes the whole response private. The third case shows why an object field without a hint (default \`maxAge: 0\`) silently disables caching for the entire operation.`,
    },
    {
      id: "normalize-response",
      title: "Normalizing a response like a client cache",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function normalize(data, cache = {}) {
  function visit(value) {
    if (Array.isArray(value)) return value.map(visit);
    if (value && typeof value === "object") {
      const out = {};
      for (const [key, v] of Object.entries(value)) out[key] = visit(v);
      if (value.__typename && value.id) {
        const ref = value.__typename + ":" + value.id;
        cache[ref] = { ...cache[ref], ...out };   // merge fields from all queries
        return { __ref: ref };
      }
      return out;
    }
    return value;
  }
  cache.ROOT_QUERY = { ...cache.ROOT_QUERY, ...visit(data) };
  return cache;
}

const cache = normalize({
  post: { __typename: "Post", id: "1", title: "Hello",
          author: { __typename: "User", id: "7", name: "Ada" } },
});
// A second query (or a mutation result) returns the same user with a new name.
normalize({ me: { __typename: "User", id: "7", name: "Ada L." } }, cache);

console.log(Object.keys(cache));
console.log(cache["Post:1"].author);
console.log(cache["User:7"]);`,
      expectedOutput: `[ 'User:7', 'Post:1', 'ROOT_QUERY' ]
{ __ref: 'User:7' }
{ __typename: 'User', id: '7', name: 'Ada L.' }`,
      explanation: `Each entity is stored once; parents hold \`{ __ref }\` pointers. When the \`me\` query returns user 7 with a new name, the post's author changes too, because both read \`User:7\`. This is how Apollo Client's \`InMemoryCache\` keeps the UI consistent after a mutation that returns the updated object.`,
    },
    {
      id: "tagged-response-cache",
      title: "Response cache with entity-tag invalidation",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const db = { "1": { title: "Hello" } };
let executions = 0;

function execute(query, vars) {
  executions++;
  return { post: { __typename: "Post", id: vars.id, title: db[vars.id].title } };
}

function collectTags(value, tags = new Set()) {
  if (Array.isArray(value)) value.forEach((v) => collectTags(v, tags));
  else if (value && typeof value === "object") {
    if (value.__typename && value.id) tags.add(value.__typename + ":" + value.id);
    Object.values(value).forEach((v) => collectTags(v, tags));
  }
  return tags;
}

const responseCache = new Map(); // key -> { data, tags }

function cachedExecute(query, vars) {
  const key = query + JSON.stringify(vars);
  const hit = responseCache.get(key);
  if (hit) return hit.data;
  const data = execute(query, vars);
  responseCache.set(key, { data, tags: collectTags(data) });
  return data;
}

function invalidate(tag) {
  for (const [key, entry] of responseCache) if (entry.tags.has(tag)) responseCache.delete(key);
}

const Q = "query Post($id: ID!) { post(id: $id) { id title } }";
console.log(cachedExecute(Q, { id: "1" }).post.title, "| executions:", executions);
console.log(cachedExecute(Q, { id: "1" }).post.title, "| executions:", executions);

// mutation updatePost: write to the database, then purge by tag
db["1"].title = "Hello GraphQL";
invalidate("Post:1");
console.log(cachedExecute(Q, { id: "1" }).post.title, "| executions:", executions);`,
      expectedOutput: `Hello | executions: 1
Hello | executions: 1
Hello GraphQL | executions: 2`,
      explanation: `The cache key is document + variables. While storing a result we record which entities it contains. The mutation purges every response tagged \`Post:1\`, so the next read re-executes and sees the new title. This is the strategy used by envelop's response cache and by CDNs that support surrogate-key purging. Tags are only reliable if the response includes \`__typename\` and \`id\` for each entity.`,
    },
    {
      id: "client-mutation-update",
      title: "Updating list fields after a mutation (Apollo Client)",
      level: "real-world",
      language: "typescript",
      code: `const [createPost] = useMutation(CREATE_POST, {
  update(cache, { data }) {
    const payload = data?.createPost;
    if (!payload?.post) return;                       // errors-as-data: nothing to insert
    const newRef = cache.writeFragment({
      data: payload.post,
      fragment: gql\`fragment NewPost on Post { id title createdAt }\`,
    });
    cache.modify({
      fields: {
        feed(existing = { edges: [] }) {
          return { ...existing, edges: [{ __typename: "PostEdge", node: newRef }, ...existing.edges] };
        },
      },
    });
  },
});`,
      explanation: `Field updates to an existing \`Post:1\` happen automatically through normalization, but a **new** post must be inserted into the \`feed\` connection by hand because the cache cannot know which lists it belongs to. The update writes the post entity, then prepends a reference to the cached feed edges. Alternatives are \`refetchQueries\` (simpler, costs a round trip) or connection directives in Relay.`,
    },
  ],

  visualization: {
    id: "sd-caching",
    caption: "Map the layers onto GraphQL: the CDN layer caches GET + persisted-query responses, the application cache corresponds to response and data-layer caches, and the database is what DataLoader batches against. Watch how a hit at an outer layer avoids every layer behind it.",
  },

  internals: `Apollo Server's cache-control plugin wraps every resolver: before a field resolves it records the field's static hint (from the directive on the field or its return type), resolvers can add dynamic hints through \`info.cacheControl\`, and when execution finishes the plugin folds all hints into the request's overall policy with \`restrict\` (minimum maxAge, most restrictive scope). The HTTP layer then writes the \`Cache-Control\` header, but only for responses without errors and, for GET requests, in a form shared caches can use.

The response cache plugin computes a key from the normalized document text, operation name, variables and (for private data) the session id, and checks the store in \`responseForOperation\`, a hook that runs **before execution**, so a hit skips every resolver. Writes happen in \`willSendResponse\` with TTL = overall maxAge.

Normalized client caches keep a flat map of entity records plus a \`ROOT_QUERY\` record whose keys include arguments (\`posts({"first":10})\`). Reading a query walks the document against this map, following \`__ref\`s; if any required field is missing, the read is a miss and the client fetches from the network.`,

  mistakes: [
    {
      title: "Caching private data in a shared cache",
      explanation: `If a response contains \`viewer { email }\` and is sent with \`Cache-Control: public\`, a CDN may serve user A's email to user B. Mark per-user fields \`scope: PRIVATE\` (which makes the whole response private) and key server-side caches by session.`,
      wrong: {
        language: "graphql",
        code: `type Query {
  viewer: User @cacheControl(maxAge: 60)
}`,
      },
      right: {
        language: "graphql",
        code: `type Query {
  viewer: User @cacheControl(maxAge: 60, scope: PRIVATE)
}`,
      },
    },
    {
      title: "Sharing a DataLoader across requests",
      explanation: `Creating loaders once at module scope turns the per-request dedupe cache into an unbounded, never-invalidated global cache that also ignores who is asking. Create loaders in the per-request \`context\` and put cross-request caching in a data source with TTLs.`,
      wrong: {
        language: "typescript",
        code: `const userLoader = new DataLoader(batchUsers); // module scope: lives forever
const server = new ApolloServer({ typeDefs, resolvers });`,
      },
      right: {
        language: "typescript",
        code: `context: async ({ req }) => ({
  user: await authenticate(req),
  loaders: { user: new DataLoader(batchUsers) }, // new per request
}),`,
      },
    },
    {
      title: "Forgetting `id` in selections",
      explanation: `Without \`id\`, normalized caches cannot identify an object, so it is stored inside its parent and updates from mutations will not propagate. Select \`id\` on every entity (many teams enforce this with a lint rule).`,
    },
    {
      title: "Expecting CDN caching with POST",
      explanation: `CDNs do not cache POST bodies. Without switching queries to GET (ideally with persisted query hashes), cache headers have no effect at the edge.`,
    },
  ],

  bestPractices: [
    "Decide per field which data is public and long-lived; hint those fields and let everything else default to uncacheable.",
    "Use GET + persisted queries for public queries you want cached at the CDN; never use GET for mutations.",
    "Mark any per-user field `PRIVATE` and key server-side caches by session id.",
    "Prefer TTL + entity-tag invalidation for response caches, and always include `__typename` and `id` so tags can be collected.",
    "Keep DataLoader per request; put cross-request caching in data sources (cache-aside in Redis) with TTLs and write invalidation.",
    "On the client, return the changed entity from every mutation so the normalized cache updates without a refetch.",
  ],

  interview: [
    {
      question: "Why is GraphQL considered hard to cache, and how do you cache it anyway?",
      answer: `HTTP caches key on URL and method, and GraphQL traditionally sends every operation as POST to one URL, so there is nothing for a CDN to key on. Fixes: send queries via GET with persisted query hashes so URLs are short and stable; compute a \`Cache-Control\` header per operation from field-level hints (min maxAge, private if any field is private); add a server-side response cache keyed by document + variables (+ session) with tag invalidation; cache in data sources below resolvers; and rely on normalized client caches for UI consistency.`,
      level: "intermediate",
    },
    {
      question: "How does a normalized client cache work, and what does it not handle automatically?",
      answer: `It splits each response into entity records keyed by \`__typename\` + \`id\` and replaces nested objects with references. Any later response containing the same entity merges into the same record, so all queries showing it update. It cannot infer **list membership**: after creating or deleting an item you must update the affected list fields (\`cache.modify\`, \`update\` functions, \`refetchQueries\`, or connection directives).`,
      level: "intermediate",
    },
    {
      question: "What is the difference between the DataLoader cache and a Redis cache in a GraphQL server?",
      answer: `DataLoader's cache is a per-request memoization map: it deduplicates and batches loads within one operation and is discarded when the request ends, which keeps it consistent and authorization-safe. A Redis cache is shared across requests and users, needs TTLs and invalidation on writes, and must only hold data that is safe to share. They compose: DataLoader's batch function checks Redis and only queries the database for misses.`,
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "cache-header",
      kind: "code",
      language: "javascript",
      title: "Compute a Cache-Control header from hints",
      difficulty: "easy",
      prompt: `Implement \`cacheControlHeader(hints)\`. Each hint is \`{ maxAge, scope? }\` (\`scope\` is \`"PUBLIC"\` or \`"PRIVATE"\`, default public).

- The overall \`maxAge\` is the minimum of all hints.
- The scope is private if any hint is private.
- Return \`"no-store"\` if the overall maxAge is 0 or there are no hints, otherwise \`"max-age=N, public"\` or \`"max-age=N, private"\`.`,
      requirements: ["Use the minimum maxAge", "Any PRIVATE hint makes the result private", "Empty input returns \"no-store\""],
      input: `[{ maxAge: 60 }, { maxAge: 30, scope: "PRIVATE" }]`,
      expectedOutput: `"max-age=30, private"`,
      hints: [
        "Start with maxAge = Infinity and scope = public, then fold over the hints.",
        "After the loop, treat Infinity (no hints) and 0 the same way: return \"no-store\".",
      ],
      starter: `function cacheControlHeader(hints) {
  return "max-age=60, public";
}`,
      solution: `function cacheControlHeader(hints) {
  let maxAge = Infinity;
  let isPrivate = false;
  for (const h of hints) {
    maxAge = Math.min(maxAge, h.maxAge);
    if (h.scope === "PRIVATE") isPrivate = true;
  }
  if (maxAge === Infinity || maxAge <= 0) return "no-store";
  return "max-age=" + maxAge + ", " + (isPrivate ? "private" : "public");
}`,
      tests: [
        { description: "public minimum", call: `cacheControlHeader([{ maxAge: 300 }, { maxAge: 600 }])`, expected: "max-age=300, public" },
        { description: "private wins", call: `cacheControlHeader([{ maxAge: 60 }, { maxAge: 30, scope: "PRIVATE" }])`, expected: "max-age=30, private" },
        { description: "zero means no-store", call: `cacheControlHeader([{ maxAge: 60 }, { maxAge: 0 }])`, expected: "no-store" },
        { description: "no hints", call: `cacheControlHeader([])`, expected: "no-store", hidden: true },
      ],
      explanation: `This is the same fold Apollo Server performs with \`CachePolicy.restrict\`: the most restrictive value of every dimension wins, so one short-lived or private field constrains the entire response.`,
    },
    {
      id: "normalize-exercise",
      kind: "code",
      language: "javascript",
      title: "Write a response normalizer",
      difficulty: "hard",
      prompt: `Implement \`normalize(data)\` that returns a flat cache object:

- Every object with both \`__typename\` and \`id\` is stored under the key \`"Type:id"\` and replaced in its parent by \`{ __ref: "Type:id" }\`.
- Nested objects inside entities are normalized recursively; arrays are mapped element by element.
- If the same entity appears twice, merge the fields.
- The top-level \`data\` object (after normalization) is stored under \`ROOT_QUERY\`.`,
      requirements: ["Handle nested entities and arrays", "Merge repeated entities", "Store the root under ROOT_QUERY"],
      hints: [
        "Write a recursive visit(value) that returns either a primitive, an array, a plain object or a { __ref } object.",
        "Normalize children first, then if the object is an entity, merge it into cache[key] with spread and return { __ref: key }.",
      ],
      starter: `function normalize(data) {
  const cache = {};
  cache.ROOT_QUERY = data;
  return cache;
}`,
      solution: `function normalize(data) {
  const cache = {};
  function visit(value) {
    if (Array.isArray(value)) return value.map(visit);
    if (value && typeof value === "object") {
      const out = {};
      for (const [k, v] of Object.entries(value)) out[k] = visit(v);
      if (value.__typename && value.id !== undefined) {
        const key = value.__typename + ":" + value.id;
        cache[key] = { ...cache[key], ...out };
        return { __ref: key };
      }
      return out;
    }
    return value;
  }
  cache.ROOT_QUERY = visit(data);
  return cache;
}`,
      tests: [
        {
          description: "single entity",
          call: `normalize({ post: { __typename: "Post", id: "1", title: "Hi" } })`,
          expected: { "Post:1": { __typename: "Post", id: "1", title: "Hi" }, ROOT_QUERY: { post: { __ref: "Post:1" } } },
        },
        {
          description: "nested entity and list",
          call: `normalize({ posts: [{ __typename: "Post", id: "1", author: { __typename: "User", id: "7", name: "Ada" } }] })`,
          expected: {
            "User:7": { __typename: "User", id: "7", name: "Ada" },
            "Post:1": { __typename: "Post", id: "1", author: { __ref: "User:7" } },
            ROOT_QUERY: { posts: [{ __ref: "Post:1" }] },
          },
        },
        {
          description: "repeated entity merges fields",
          call: `normalize({ a: { __typename: "User", id: "7", name: "Ada" }, b: { __typename: "User", id: "7", email: "ada@example.com" } })["User:7"]`,
          expected: { __typename: "User", id: "7", name: "Ada", email: "ada@example.com" },
          hidden: true,
        },
      ],
      explanation: `Post-order traversal (children before parent) ensures nested entities are already replaced by references when the parent is stored. Merging with spread lets different queries contribute different fields to the same record, which is exactly why normalized caches stay consistent across screens.`,
    },
  ],

  quiz: [
    {
      id: "cache-policy-min",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "A response contains fields hinted `maxAge: 600`, `maxAge: 120` and `maxAge: 120, scope: PRIVATE`. What Cache-Control header does Apollo Server send?",
      options: ["max-age=600, public", "max-age=120, public", "max-age=120, private", "no-store"],
      answer: 2,
      explanation: "Minimum maxAge is 120, and one PRIVATE field makes the whole response private.",
    },
    {
      id: "cache-post-cdn",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Setting `Cache-Control: public, max-age=300` on responses to `POST /graphql` is enough for a typical CDN to cache them.",
      answer: false,
      explanation: "CDNs cache GET requests keyed by URL. Queries must be sent as GET (ideally with persisted query hashes) for edge caching.",
    },
    {
      id: "cache-unhinted",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Every type in your schema has `@cacheControl(maxAge: 300)` except `Comment`, yet every response containing `post { comments { body } }` is sent with `no-store`. Why?",
      options: [
        "Lists are never cacheable",
        "The `comments` field returns an object type without a hint, so it defaults to maxAge 0 and the overall policy becomes 0",
        "Scalar fields such as `body` always default to 0",
        "Response caching only works for root fields",
      ],
      answer: 1,
      optionNotes: [null, null, "Scalar fields inherit their parent's hint.", null],
      explanation: "Object-returning fields without hints default to 0, and the overall policy takes the minimum. Hint `Comment` or the field (or use `inheritMaxAge`).",
    },
    {
      id: "cache-list-update",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After `createPost` succeeds, the new post does not appear in the feed rendered from Apollo Client's cache, although editing a post's title updates instantly. What is the right fix?",
      options: [
        "Disable the normalized cache",
        "Update the feed list field in the mutation's `update` function (or refetch the feed)",
        "Add `__typename` to the mutation",
        "Increase the cache maxAge",
      ],
      answer: 1,
      explanation: "Normalization updates existing entities automatically, but list membership must be updated explicitly with `cache.modify`/`update` or `refetchQueries`.",
    },
    {
      id: "cache-dataloader-scope",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "DataLoader instances should be created once per ______ (one word).",
      accepted: ["request", "operation"],
      explanation: "A per-request loader keeps its memoization short-lived and tied to one user's authorization context.",
    },
  ],

  recap: [
    "Cache at four layers: CDN (GET + persisted queries), server response cache, data-layer cache, normalized client cache.",
    "Overall cache policy = minimum maxAge across fields; any PRIVATE field makes the response private; unhinted object fields default to 0.",
    "Response caches key on document + variables (+ session) and invalidate by TTL or entity tags collected from `__typename:id`.",
    "DataLoader caching is per request; cross-request caching belongs in data sources with TTLs.",
    "Normalized client caches update entities automatically but need explicit updates for list membership.",
  ],

  flashcards: [
    { id: "fc-cache-policy", kind: "concept", front: "How is an operation's overall cache policy computed?", back: "Minimum `maxAge` of all fields; `PRIVATE` if any field is private; `no-store` when maxAge is 0." },
    { id: "fc-cache-get", kind: "concept", front: "What makes GraphQL responses CDN-cacheable?", back: "GET requests (queries only) with short stable URLs, usually persisted query hashes, plus a per-response `Cache-Control` header." },
    { id: "fc-cache-norm", kind: "definition", front: "Normalized cache", back: "A client store that keeps each entity once under `Type:id` and replaces nested objects with references, so all queries share updates." },
    { id: "fc-cache-tag", kind: "definition", front: "Entity-tag invalidation", back: "Recording which `Type:id` entities a cached response contains, so a mutation can purge every response that includes the changed entity." },
  ],

  references: [
    { label: "Apollo Server: Server-side caching", url: "https://www.apollographql.com/docs/apollo-server/performance/caching" },
    { label: "Apollo Client: Caching overview", url: "https://www.apollographql.com/docs/react/caching/overview" },
    { label: "GraphQL.org: Caching", url: "https://graphql.org/learn/caching/" },
    { label: "GraphQL over HTTP specification", url: "https://graphql.github.io/graphql-over-http/draft/" },
    { label: "Envelop response cache", url: "https://the-guild.dev/graphql/envelop/plugins/use-response-cache" },
  ],
};

export default caching;
