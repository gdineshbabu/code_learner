import type { Lesson } from "@/types/content";

const nPlusOneAndDataLoader: Lesson = {
  slug: "n-plus-one-and-dataloader",
  title: "The N+1 Problem and DataLoader",
  level: "intermediate",
  minutes: 50,
  summary: "Recognise the N+1 query pattern that field resolvers create, and fix it with request-scoped batching and caching using DataLoader.",
  objectives: [
    "Explain why per-field resolvers produce 1 + N (and N × M) database queries",
    "Describe how DataLoader collects keys within one tick and dispatches a single batch",
    "Write batch functions that return one result per key, in key order, for one-to-one and one-to-many relations",
    "Scope loaders per request and keep their cache correct after mutations with clear and prime",
    "Choose between DataLoader, lookahead joins and ORM-level batching",
  ],
  keyConcepts: ["N+1 queries", "Batching", "Batch function contract", "Per-request memoization cache", "Tick-based scheduling", "clear / prime", "One-to-many loaders", "Lookahead joins"],

  what: `The **N+1 problem** is the most common GraphQL performance bug. A query such as \`{ posts { title author { name } } }\` runs \`Query.posts\` once (1 query) and then \`Post.author\` once **per post** (N queries). Each resolver is correct in isolation; the waste comes from many small resolvers each talking to the database on their own.

**DataLoader** is a small utility (the \`dataloader\` npm package, originally from Facebook and now maintained under the GraphQL Foundation) that fixes this by **batching** and **caching**. Resolvers call \`loader.load(key)\` instead of querying directly; DataLoader collects every key requested during the current tick of the event loop, calls your **batch function** once with all of them, and hands each caller its own result.`,

  why: `With N+1, latency and database load grow with the *size of the data* instead of the *shape of the query*. A page listing 50 posts with authors and comment authors can issue hundreds of queries, each paying a network round trip and a connection-pool slot. Under load this saturates the pool and makes p99 latency explode even though every individual query is fast.

GraphQL makes the problem easy to create because clients choose the nesting, and you cannot hand-write one optimal SQL statement per possible query. DataLoader turns "one query per parent" into "one query per field per level", which keeps the query count bounded by the depth of the operation, and it deduplicates repeated keys (the same author on ten posts is loaded once).`,

  how: `1. Each request gets fresh loader instances in its \`context\` (for example \`userById\`).
2. A resolver calls \`ctx.loaders.userById.load(post.authorId)\`. DataLoader checks its per-request cache; on a miss it stores a pending promise and adds the key to the current batch.
3. The executor resolves sibling fields of all list items synchronously in the same tick, so every \`Post.author\` call adds its key before the batch is dispatched.
4. After the current promise jobs have run, DataLoader dispatches: it calls \`batchFn(keys)\` once, for example \`SELECT * FROM users WHERE id = ANY($1)\`.
5. The batch function must return an array **of the same length and in the same order as \`keys\`**, with \`null\` or an \`Error\` for missing items. DataLoader resolves each pending promise with the value at its index.
6. Later \`load\` calls with a key already seen return the cached promise without touching the database.`,

  subtopics: [
    {
      title: "Spotting N+1 in a resolver tree",
      body: `N+1 appears wherever a **field resolver on a list item** performs I/O keyed by its parent: \`Post.author\`, \`Post.comments\`, \`Comment.author\`, \`User.followerCount\`. Nesting multiplies it: posts → comments → author is 1 + N + N×M queries.

You find it by counting, not by reading code: enable query logging in development, add a per-request query counter to the context, or look at traces where one GraphQL operation shows dozens of identical spans differing only in a parameter. A good rule of thumb for a well-batched API is **at most one database query per field per level of the operation**, independent of how many rows each level returns.`,
      code: {
        language: "text",
        code: `query { posts(first: 20) { title author { name } comments { body author { name } } } }

naive resolvers                       with DataLoader
SELECT posts           1             SELECT posts                          1
SELECT user  x 20      20            SELECT users  WHERE id = ANY(...)     1
SELECT comments x 20   20            SELECT comments WHERE post_id = ANY   1
SELECT user  x 100     100           SELECT users  WHERE id = ANY(...)     1 (only uncached ids)
total                  141           total                                 4`,
      },
    },
    {
      title: "The batch function contract",
      body: `A batch function receives a read-only array of keys and returns (a promise of) an array of values with these rules:

- **Same length as \`keys\`.** DataLoader rejects every load in the batch with a \`TypeError\` if the lengths differ.
- **Same order as \`keys\`.** SQL \`WHERE id = ANY($1)\` returns rows in arbitrary order and skips missing ids, so you must re-index: build a \`Map\` from the rows and \`keys.map(k => map.get(k) ?? null)\`.
- **Per-key failures are values.** Put an \`Error\` instance at a position to reject only that key's \`load\`; throwing (or rejecting) fails the whole batch.
- **One-to-many loaders return arrays.** For \`commentsByPostId\`, each position holds the array of that post's comments (an empty array when there are none), so group rows by the foreign key.

Keys are compared with \`===\` by default. If keys are objects (for example \`{ postId, first }\`), supply \`cacheKeyFn\` so equal-looking keys share a cache entry.`,
      code: {
        language: "typescript",
        code: `const userById = new DataLoader<string, User | null>(async (ids) => {
  const { rows } = await pool.query<User>("SELECT * FROM users WHERE id = ANY($1)", [ids]);
  const byId = new Map(rows.map((u) => [u.id, u]));
  return ids.map((id) => byId.get(id) ?? null); // same length, same order
});

const commentsByPostId = new DataLoader<string, Comment[]>(async (postIds) => {
  const { rows } = await pool.query<Comment>(
    "SELECT * FROM comments WHERE post_id = ANY($1) ORDER BY created_at",
    [postIds],
  );
  const groups = new Map(postIds.map((id) => [id, [] as Comment[]]));
  for (const row of rows) groups.get(row.post_id)!.push(row);
  return postIds.map((id) => groups.get(id)!); // one array per key
});`,
      },
    },
    {
      title: "Scheduling: what counts as one batch",
      body: `DataLoader does not wait for a timer of a fixed length. In Node.js it schedules dispatch **after the currently queued promise jobs**, using \`process.nextTick\` inside a resolved promise's \`then\`; in browsers and other runtimes without \`process\` it falls back to \`setImmediate\` or \`setTimeout\`. Every \`load\` call made synchronously, or in promise callbacks that run before dispatch, lands in the same batch.

graphql-js helps: when a list field resolves, \`completeValue\` walks every item and calls their field resolvers synchronously, so \`Post.author\` for all 20 posts enqueues 20 keys before the batch fires. Keys requested at a **deeper level** (comment authors) arrive after the comments batch resolves, so they form a new batch. That is why query count follows depth. Options let you tune this: \`maxBatchSize\` splits huge batches (for example to stay under a database parameter limit), and \`batchScheduleFn\` lets you wait a few milliseconds to collect more keys at the cost of latency.`,
    },
    {
      title: "The per-request cache, clear and prime",
      body: `Each loader memoizes promises by key. This is **not** an application cache: it has no TTL, no size limit and no notion of who is asking. Its job is consistency and deduplication *within one request*: if \`User:7\` appears as an author three times, all three positions get the same object. Create loaders in the context factory so the cache dies with the request (see *Resolvers*, context). Cross-request caching belongs to a data-layer cache with TTLs and invalidation (module 4, *Caching*).

Mutations are the tricky case. If a request loads a user (for example during an authorization check), then updates that user and returns it through the loader, the loader returns the **stale** cached value. After a write, call \`loader.clear(key)\` and, if you already have the updated row from \`RETURNING *\`, \`loader.prime(key, row)\` (\`prime\` does nothing if the key is already cached, hence \`clear(key).prime(key, row)\`). \`clearAll()\` drops everything. Errors returned per key stay cached for the request; when the whole batch function throws, the keys are cleared so a later \`load\` can retry.`,
    },
    {
      title: "Alternatives and complements to DataLoader",
      body: `DataLoader is the general-purpose fix, but not the only one:

- **Lookahead joins.** A parent resolver can inspect \`info\` (helpers like \`graphql-parse-resolve-info\`) and, if \`author\` is selected, \`JOIN users\` in the posts query. One query instead of two, but coupling resolvers to the query shape and to SQL. Useful for a few hot paths.
- **ORM batching.** Prisma Client batches \`findUnique\` calls made in the same tick automatically, which gives DataLoader-style batching for single-record lookups. Relation loads with \`include\` are separate queries the ORM plans for you.
- **Plan-based execution.** PostGraphile V5 (Grafast) plans the whole operation before execution and compiles it to few SQL statements, removing per-field resolvers entirely.
- **Federation.** The router sends one \`_entities\` request per subgraph per level, and the subgraph's reference resolvers should themselves use DataLoader (module 4).

Whatever you choose, measure with tracing (OpenTelemetry spans per resolver and per SQL statement) and keep a regression test that asserts the number of queries for a representative operation.`,
    },
  ],

  syntax: {
    body: "The `dataloader` package API (v2). Construct loaders per request; resolvers only call `load`/`loadMany`.",
    code: {
      language: "typescript",
      code: `import DataLoader from "dataloader";

const loader = new DataLoader<K, V, C = K>(
  batchFn: (keys: readonly K[]) => Promise<ArrayLike<V | Error>>,
  {
    batch: true,              // false = call batchFn with one key at a time
    maxBatchSize: 1000,       // split larger batches
    cache: true,              // false = no memoization (still batches)
    cacheKeyFn: (key) => key, // map object keys to a primitive cache key
    cacheMap: new Map(),      // custom cache with get/set/delete/clear
    batchScheduleFn: (cb) => setTimeout(cb, 5), // custom dispatch timing
    name: "userById",         // label for debugging and tracing
  },
);

await loader.load(key);           // Promise<V>, rejects for an Error at that key
await loader.loadMany([k1, k2]);  // Promise<Array<V | Error>>, never rejects per key
loader.clear(key);                // forget one key
loader.clearAll();                // forget everything
loader.prime(key, value);         // seed the cache if the key is not cached yet`,
    },
  },

  examples: [
    {
      id: "n-plus-one-count",
      title: "Counting the queries of naive resolvers",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let queries = 0;
const DB = {
  posts: [
    { id: "p1", title: "Intro", authorId: "u1" },
    { id: "p2", title: "Batching", authorId: "u2" },
    { id: "p3", title: "Caching", authorId: "u1" },
    { id: "p4", title: "Cursors", authorId: "u3" },
  ],
  users: [
    { id: "u1", name: "Ada" },
    { id: "u2", name: "Grace" },
    { id: "u3", name: "Linus" },
  ],
};

// Fake database client: logs every statement and counts round trips
async function sql(text, params, rows) {
  queries++;
  console.log("SQL:", text, params);
  return rows;
}

const resolvers = {
  Query: {
    posts: () => sql("SELECT * FROM posts", [], DB.posts),
  },
  Post: {
    // Runs once per post: this is the "N" in N+1
    author: (post) =>
      sql("SELECT * FROM users WHERE id = $1", [post.authorId], DB.users.find((u) => u.id === post.authorId)),
  },
};

// Hand-executes: query { posts { title author { name } } }
const posts = await resolvers.Query.posts();
const data = await Promise.all(
  posts.map(async (post) => ({ title: post.title, author: (await resolvers.Post.author(post)).name })),
);
console.log(data.map((p) => p.title + " by " + p.author).join(", "));
console.log("queries:", queries);`,
      expectedOutput: `SQL: SELECT * FROM posts []
SQL: SELECT * FROM users WHERE id = $1 [ 'u1' ]
SQL: SELECT * FROM users WHERE id = $1 [ 'u2' ]
SQL: SELECT * FROM users WHERE id = $1 [ 'u1' ]
SQL: SELECT * FROM users WHERE id = $1 [ 'u3' ]
Intro by Ada, Batching by Grace, Caching by Ada, Cursors by Linus
queries: 5`,
      explanation: `One query for the list plus one per post: 1 + N. Notice that \`u1\` is fetched twice, so the naive approach also repeats identical work. With 500 posts this would be 501 round trips, even though a single \`WHERE id = ANY($1)\` query could return all three distinct authors.`,
    },
    {
      id: "mini-dataloader",
      title: "Building a minimal DataLoader",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class MiniDataLoader {
  constructor(batchFn, { maxBatchSize = Infinity } = {}) {
    this.batchFn = batchFn;
    this.maxBatchSize = maxBatchSize;
    this.cache = new Map(); // key -> Promise (per loader instance = per request)
    this.queue = [];        // pending { key, resolve, reject }
  }

  load(key) {
    if (this.cache.has(key)) return this.cache.get(key); // dedupe + memoize
    const promise = new Promise((resolve, reject) => {
      this.queue.push({ key, resolve, reject });
      // First key of a new batch schedules the dispatch (setTimeout is what
      // DataLoader itself falls back to outside Node.js)
      if (this.queue.length === 1) setTimeout(() => this.dispatch(), 0);
    });
    this.cache.set(key, promise);
    return promise;
  }

  async dispatch() {
    const queue = this.queue;
    this.queue = [];
    for (let i = 0; i < queue.length; i += this.maxBatchSize) {
      const batch = queue.slice(i, i + this.maxBatchSize);
      try {
        const values = await this.batchFn(batch.map((item) => item.key));
        if (values.length !== batch.length) throw new TypeError("batch function returned " + values.length + " values for " + batch.length + " keys");
        batch.forEach((item, j) => (values[j] instanceof Error ? item.reject(values[j]) : item.resolve(values[j])));
      } catch (err) {
        batch.forEach((item) => {
          this.cache.delete(item.key); // whole-batch failures are not cached
          item.reject(err);
        });
      }
    }
  }
}

const USERS = [{ id: "u1", name: "Ada" }, { id: "u2", name: "Grace" }, { id: "u3", name: "Linus" }];
const batches = [];
const userById = new MiniDataLoader(async (ids) => {
  batches.push(ids); // SELECT * FROM users WHERE id = ANY($1)
  const byId = new Map(USERS.filter((u) => ids.includes(u.id)).map((u) => [u.id, u]));
  return ids.map((id) => byId.get(id) ?? null); // same length and order as ids
});

const authors = await Promise.all(["u1", "u2", "u1", "u3", "u9"].map((id) => userById.load(id)));
console.log(authors.map((a) => (a ? a.name : null)));
console.log(batches);

const again = await userById.load("u2"); // served from the cache
console.log(again.name, "batches:", batches.length);`,
      expectedOutput: `[ 'Ada', 'Grace', 'Ada', 'Linus', null ]
[ [ 'u1', 'u2', 'u3', 'u9' ] ]
Grace batches: 1`,
      explanation: `Five \`load\` calls in the same tick produce **one** batch with four distinct keys: the duplicate \`u1\` hit the cache before reaching the queue. The batch function re-indexes rows by id so the result lines up with \`keys\`, returning \`null\` for the missing \`u9\`. The final \`load("u2")\` returns the memoized promise and triggers no batch. The real library adds \`loadMany\`, \`clear\`, \`prime\`, \`cacheKeyFn\` and Node-specific scheduling, but the core contract is exactly this.`,
    },
    {
      id: "nested-batching",
      title: "Batching one-to-many relations across levels",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const log = [];
const DB = {
  posts: [{ id: "p1", title: "Intro", authorId: "u1" }, { id: "p2", title: "Batching", authorId: "u2" }],
  comments: [
    { id: "c1", postId: "p1", body: "Nice", authorId: "u2" },
    { id: "c2", postId: "p1", body: "+1", authorId: "u3" },
    { id: "c3", postId: "p2", body: "Finally", authorId: "u1" },
  ],
  users: [{ id: "u1", name: "Ada" }, { id: "u2", name: "Grace" }, { id: "u3", name: "Linus" }],
};
async function sql(text, params, rows) {
  log.push(text + " " + JSON.stringify(params));
  return rows;
}

// Compact loader: batching + dedupe + per-request cache
function batchLoader(batchFn) {
  const cache = new Map();
  let queue = null;
  return {
    load(key) {
      if (cache.has(key)) return cache.get(key);
      if (!queue) {
        queue = [];
        setTimeout(async () => {
          const items = queue;
          queue = null;
          try {
            const values = await batchFn(items.map((i) => i.key));
            items.forEach((i, n) => i.resolve(values[n]));
          } catch (err) {
            items.forEach((i) => i.reject(err));
          }
        }, 0);
      }
      const promise = new Promise((resolve, reject) => queue.push({ key, resolve, reject }));
      cache.set(key, promise);
      return promise;
    },
  };
}

function createLoaders() {
  return {
    userById: batchLoader(async (ids) => {
      const rows = await sql("SELECT * FROM users WHERE id = ANY($1)", ids, DB.users.filter((u) => ids.includes(u.id)));
      const byId = new Map(rows.map((r) => [r.id, r]));
      return ids.map((id) => byId.get(id) ?? null);
    }),
    commentsByPostId: batchLoader(async (postIds) => {
      const rows = await sql("SELECT * FROM comments WHERE post_id = ANY($1)", postIds, DB.comments.filter((c) => postIds.includes(c.postId)));
      return postIds.map((id) => rows.filter((r) => r.postId === id)); // one array per key
    }),
  };
}

const resolvers = {
  Query: { posts: () => sql("SELECT * FROM posts", [], DB.posts) },
  Post: {
    author: (post, _args, ctx) => ctx.loaders.userById.load(post.authorId),
    comments: (post, _args, ctx) => ctx.loaders.commentsByPostId.load(post.id),
  },
  Comment: { author: (comment, _args, ctx) => ctx.loaders.userById.load(comment.authorId) },
};

// query { posts { title author { name } comments { body author { name } } } }
const ctx = { loaders: createLoaders() }; // fresh per request
const posts = await resolvers.Query.posts(undefined, {}, ctx);
const data = await Promise.all(
  posts.map(async (post) => {
    const [author, comments] = await Promise.all([
      resolvers.Post.author(post, {}, ctx),
      resolvers.Post.comments(post, {}, ctx),
    ]);
    return {
      title: post.title,
      author: author.name,
      comments: await Promise.all(
        comments.map(async (c) => ({ body: c.body, author: (await resolvers.Comment.author(c, {}, ctx)).name })),
      ),
    };
  }),
);
console.log(JSON.stringify(data[0]));
log.forEach((line) => console.log(line));`,
      expectedOutput: `{"title":"Intro","author":"Ada","comments":[{"body":"Nice","author":"Grace"},{"body":"+1","author":"Linus"}]}
SELECT * FROM posts []
SELECT * FROM users WHERE id = ANY($1) ["u1","u2"]
SELECT * FROM comments WHERE post_id = ANY($1) ["p1","p2"]
SELECT * FROM users WHERE id = ANY($1) ["u3"]`,
      explanation: `Four queries, and the number stays four whether there are 2 posts or 2,000: one per field per level. The post authors and the comment lists are requested in the same tick, so each becomes one batch. The comment authors arrive one level deeper, after the comments batch resolves, so they form a second \`userById\` batch; because \`u1\` and \`u2\` are already cached, that batch contains only \`u3\`. \`commentsByPostId\` is a one-to-many loader: each key maps to an array.`,
    },
    {
      id: "mutation-stale-cache",
      title: "Keeping the loader cache correct after a mutation",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function createUserLoader(db, log) {
  const cache = new Map();
  return {
    load(id) {
      if (!cache.has(id)) {
        log.push("SELECT user " + id);
        cache.set(id, Promise.resolve(db.has(id) ? { ...db.get(id) } : null));
      }
      return cache.get(id);
    },
    clear(id) {
      cache.delete(id);
      return this;
    },
    prime(id, value) {
      if (!cache.has(id)) cache.set(id, Promise.resolve(value)); // never overwrites
      return this;
    },
  };
}

async function renameUser(ctx, db, id, name, refreshLoader) {
  const before = await ctx.loaders.user.load(id); // e.g. loaded by an ownership check
  const updated = { ...before, name };
  db.set(id, updated); // UPDATE users SET name = $2 WHERE id = $1 RETURNING *
  if (refreshLoader) ctx.loaders.user.clear(id).prime(id, updated);
  return { user: await ctx.loaders.user.load(id) }; // payload field goes through the loader
}

for (const refreshLoader of [false, true]) {
  const db = new Map([["u1", { id: "u1", name: "Ada" }]]);
  const log = [];
  const ctx = { loaders: { user: createUserLoader(db, log) } };
  const payload = await renameUser(ctx, db, "u1", "Ada Lovelace", refreshLoader);
  console.log(refreshLoader ? "clear+prime:" : "no refresh: ", payload.user.name, log);
}

// A new request gets a new loader and always sees the database state
const db = new Map([["u1", { id: "u1", name: "Ada Lovelace" }]]);
const nextRequest = { loaders: { user: createUserLoader(db, []) } };
console.log("next request:", (await nextRequest.loaders.user.load("u1")).name);`,
      expectedOutput: `no refresh:  Ada [ 'SELECT user u1' ]
clear+prime: Ada Lovelace [ 'SELECT user u1' ]
next request: Ada Lovelace`,
      explanation: `Without a refresh, the mutation payload returns the **old** name: the loader memoized the row loaded before the update. \`clear(id).prime(id, updated)\` replaces the cached entry with the row the \`UPDATE ... RETURNING *\` produced, so the payload is correct without an extra query. \`prime\` alone would not work because it never overwrites an existing entry. Because loaders are per request, the next request is unaffected either way: stale data is confined to the request that wrote.`,
    },
    {
      id: "apollo-pg-loaders",
      title: "Request-scoped loaders in Apollo Server with PostgreSQL",
      level: "real-world",
      language: "typescript",
      filename: "src/loaders.ts",
      code: `import DataLoader from "dataloader";
import type { Pool } from "pg";
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";

export function createLoaders(pool: Pool) {
  return {
    userById: new DataLoader<string, User | null>(
      async (ids) => {
        const { rows } = await pool.query<User>("SELECT * FROM users WHERE id = ANY($1::uuid[])", [ids]);
        const byId = new Map(rows.map((u) => [u.id, u]));
        return ids.map((id) => byId.get(id) ?? null);
      },
      { maxBatchSize: 500, name: "userById" },
    ),
    commentsByPostId: new DataLoader<string, Comment[]>(async (postIds) => {
      const { rows } = await pool.query<Comment>(
        "SELECT * FROM comments WHERE post_id = ANY($1::uuid[]) ORDER BY created_at",
        [postIds],
      );
      const groups = new Map(postIds.map((id) => [id, [] as Comment[]]));
      for (const c of rows) groups.get(c.post_id)?.push(c);
      return postIds.map((id) => groups.get(id) ?? []);
    }),
  };
}

export interface Context {
  viewer: Viewer | null;
  loaders: ReturnType<typeof createLoaders>;
}

const resolvers = {
  Post: {
    author: (post: PostRow, _: unknown, ctx: Context) => ctx.loaders.userById.load(post.author_id),
    comments: (post: PostRow, _: unknown, ctx: Context) => ctx.loaders.commentsByPostId.load(post.id),
  },
  Mutation: {
    updateProfile: async (_: unknown, { input }: { input: ProfileInput }, ctx: Context) => {
      const user = await users.update(ctx.viewer, input); // UPDATE ... RETURNING *
      ctx.loaders.userById.clear(user.id).prime(user.id, user);
      return { user, userErrors: [] };
    },
  },
};

const server = new ApolloServer<Context>({ typeDefs, resolvers });
await startStandaloneServer(server, {
  context: async ({ req }) => ({
    viewer: await authenticate(req.headers.authorization),
    loaders: createLoaders(pool), // new instances, new cache, every request
  }),
});`,
      explanation: `The production pattern: a \`createLoaders\` factory called from the per-request context function, batch functions that use \`= ANY($1)\` with an array parameter and re-index the rows, a one-to-many loader that groups by foreign key, and a mutation that refreshes the loader with the row returned by the update. In NestJS 11 the same factory is usually called from \`GraphQLModule\`'s \`context\` option; request-scoped providers also work but make every dependent provider request-scoped, which costs performance.`,
    },
  ],

  visualization: {
    id: "js-event-loop",
    caption: "DataLoader's batching relies on the event loop: every `load` call made while the current task and its promise jobs run joins the pending batch, and dispatch happens only after that queue drains. Step through a task followed by microtasks and note where a batch would be flushed.",
  },

  internals: `In the \`dataloader\` source, each instance holds a \`_batch\` object (\`keys\`, \`callbacks\`, \`hasDispatched\`). \`load(key)\` computes \`cacheKeyFn(key)\`, returns the cached promise if present, otherwise gets or creates the current batch (a new batch is started when the previous one has dispatched or reached \`maxBatchSize\`), pushes the key and its resolve/reject callbacks, and caches the new promise. When a batch is created, it is scheduled with \`batchScheduleFn\` or the default \`enqueuePostPromiseJob\`: in Node.js \`Promise.resolve().then(() => process.nextTick(dispatch))\`, which runs after the promise jobs already queued, otherwise \`setImmediate\` or \`setTimeout\`.

\`dispatchBatch\` calls the batch function, checks that it returned a promise of an array-like value with \`values.length === keys.length\`, and settles each callback, rejecting where the value is an \`Error\`. If the batch function throws or the result is invalid, \`failedDispatch\` clears those keys from the cache and rejects them all. The cache is a plain \`Map\` unless you pass \`cacheMap\`; it stores **promises**, which is why two concurrent loads of the same key share one in-flight request.

Batching works well with graphql-js because \`completeListValue\` iterates the list synchronously and \`executeFields\` starts every sibling resolver before awaiting any of them, so all keys of one level are enqueued in the same tick.`,

  mistakes: [
    {
      title: "Returning rows in database order instead of key order",
      explanation: `\`WHERE id = ANY($1)\` returns rows in whatever order the database chooses and omits missing ids. Returning \`rows\` directly gives users the wrong author, or fails the length check when an id is missing.`,
      wrong: {
        language: "typescript",
        code: `new DataLoader(async (ids) => {
  const { rows } = await pool.query("SELECT * FROM users WHERE id = ANY($1)", [ids]);
  return rows; // wrong order, and shorter than ids if one is missing
});`,
      },
      right: {
        language: "typescript",
        code: `new DataLoader(async (ids) => {
  const { rows } = await pool.query("SELECT * FROM users WHERE id = ANY($1)", [ids]);
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id) ?? null);
});`,
      },
    },
    {
      title: "Creating loaders at module scope",
      explanation: `A global loader caches forever (no TTL), grows without bound and serves one user's rows to another, bypassing authorization done in batch functions. Loaders belong in the per-request context.`,
      wrong: {
        language: "typescript",
        code: `export const userById = new DataLoader(batchUsers); // shared by all requests`,
      },
      right: {
        language: "typescript",
        code: `context: async ({ req }) => ({ viewer: await authenticate(req), loaders: createLoaders(pool) })`,
      },
    },
    {
      title: "Awaiting inside a loop before calling load",
      explanation: `Batching only collects keys requested before dispatch. Awaiting each \`load\` in sequence dispatches a separate batch per key, recreating N+1 with extra overhead. Start all loads first, then await them together.`,
      wrong: {
        language: "javascript",
        code: `const authors = [];
for (const post of posts) authors.push(await ctx.loaders.userById.load(post.authorId)); // N batches`,
      },
      right: {
        language: "javascript",
        code: `const authors = await ctx.loaders.userById.loadMany(posts.map((p) => p.authorId)); // 1 batch`,
      },
    },
    {
      title: "Forgetting to refresh the loader after a write",
      explanation: `If the same request loaded an entity before updating it, the mutation payload resolved through the loader shows the old values. Call \`clear(key).prime(key, updatedRow)\` (or just \`clear\`) after the write.`,
    },
    {
      title: "Using object keys without cacheKeyFn",
      explanation: `\`load({ postId: "p1", first: 10 })\` creates a new object every call, and the default cache compares by identity, so nothing is deduplicated. Pass \`cacheKeyFn: (k) => k.postId + ":" + k.first\` or use string keys.`,
    },
  ],

  bestPractices: [
    "Route every relation field (`Post.author`, `Post.comments`, `Comment.author`) through a loader; never query the database directly in a field resolver on a list item.",
    "Create all loaders in a `createLoaders()` factory called from the per-request context function.",
    "In batch functions, query with `= ANY($1)` / `IN (...)`, then re-index by key so the result has the same length and order as `keys`.",
    "Return `null` (or an `Error`) for missing keys rather than shortening the array; return `[]` for one-to-many keys with no rows.",
    "Apply authorization filters inside batch functions or services so batched paths enforce the same rules as single lookups.",
    "Set `maxBatchSize` below your database's parameter or query-size limits for very large lists.",
    "After mutations, `clear` (and optionally `prime`) affected keys before resolving the payload.",
    "Add a test or trace assertion that a representative operation issues a fixed number of queries, so N+1 regressions are caught in CI.",
  ],

  interview: [
    {
      question: "What is the N+1 problem in GraphQL and why is it more common than in REST?",
      answer: `A list field resolves with 1 query, then a field resolver on each of the N items issues its own query, giving 1 + N (and multiplied at each further level). It is more common in GraphQL because resolvers are written per field without knowledge of the whole query, and clients choose the nesting, so the server cannot hand-optimise one SQL statement per endpoint as a REST handler would.`,
      level: "beginner",
    },
    {
      question: "How does DataLoader decide which keys go into one batch?",
      answer: `It collects every \`load\` call that happens before the batch is dispatched. In Node.js dispatch is scheduled after the currently queued promise jobs (\`process.nextTick\` inside a resolved promise callback); elsewhere it uses \`setImmediate\` or \`setTimeout\`. Because graphql-js starts all sibling and list-item resolvers synchronously, all keys for one level of a query land in the same batch. \`maxBatchSize\` can split it and \`batchScheduleFn\` can delay dispatch to gather more.`,
      level: "intermediate",
    },
    {
      question: "What contract must a batch function satisfy?",
      answer: `Given an array of keys it must return a promise of an array with exactly the same length and order. Missing items are \`null\` (or an \`Error\` instance, which rejects only that key's \`load\`). For one-to-many loaders each position is an array. If the function throws, every load in the batch rejects and those keys are not cached.`,
      level: "intermediate",
    },
    {
      question: "Why should DataLoader instances be per request, and how do you cache across requests instead?",
      answer: `The loader cache has no expiry, no size limit and no awareness of the viewer. Sharing it across requests would serve stale data indefinitely, grow memory without bound and leak data that a batch function filtered for one user to another. Per-request loaders give deduplication and consistency within one operation only. Cross-request caching belongs in a data-layer cache (for example Redis with TTLs and invalidation) behind the batch function, or in HTTP/response caches.`,
      level: "advanced",
    },
    {
      question: "When would you use a SQL join via lookahead instead of DataLoader?",
      answer: `For a hot path where the child is almost always selected and a join is cheap, e.g. \`posts { author { name } }\` on a feed: inspecting \`info\` and joining saves one round trip. The cost is coupling the parent resolver to the query shape and SQL, and losing reuse. DataLoader stays the default because it works for any query shape, any data source and across services.`,
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "order-by-keys",
      kind: "code",
      language: "javascript",
      title: "Align batch results with keys",
      difficulty: "easy",
      prompt: `Write two helpers used inside batch functions:

- \`orderByKeys(keys, rows, field)\` returns one entry per key, in key order: the row whose \`row[field]\` equals the key, or \`null\` if there is none.
- \`groupByKeys(keys, rows, field)\` returns one **array** per key, in key order, containing every row whose \`row[field]\` equals the key (empty array if none), preserving the rows' original order.`,
      requirements: [
        "The output length always equals `keys.length`",
        "Duplicate keys each get their own entry",
        "Rows for keys that were not requested are ignored",
      ],
      starter: `function orderByKeys(keys, rows, field) {
  return rows;
}

function groupByKeys(keys, rows, field) {
  return rows;
}`,
      hints: [
        "Build a `Map` from `row[field]` to the row (or to an array of rows) in one pass, then map over `keys`.",
        "For grouping, initialise `new Map(keys.map((k) => [k, []]))` and push each row into `map.get(row[field])` if it exists; return `keys.map((k) => map.get(k))`, but give duplicate keys separate copies with `[...]`.",
      ],
      solution: `function orderByKeys(keys, rows, field) {
  const byKey = new Map(rows.map((row) => [row[field], row]));
  return keys.map((key) => byKey.get(key) ?? null);
}

function groupByKeys(keys, rows, field) {
  const groups = new Map(keys.map((key) => [key, []]));
  for (const row of rows) groups.get(row[field])?.push(row);
  return keys.map((key) => [...groups.get(key)]);
}`,
      tests: [
        {
          description: "reorders rows to match keys",
          call: `orderByKeys(["u3", "u1"], [{ id: "u1", n: "Ada" }, { id: "u3", n: "Linus" }], "id").map((r) => r.n)`,
          expected: ["Linus", "Ada"],
        },
        {
          description: "missing keys become null",
          call: `orderByKeys(["u1", "u9"], [{ id: "u1" }], "id")`,
          expected: [{ id: "u1" }, null],
        },
        {
          description: "groups one-to-many rows per key",
          call: `groupByKeys(["p2", "p1", "p3"], [{ id: "c1", postId: "p1" }, { id: "c2", postId: "p2" }, { id: "c3", postId: "p1" }], "postId").map((g) => g.map((c) => c.id))`,
          expected: [["c2"], ["c1", "c3"], []],
        },
        {
          description: "duplicate keys and unrequested rows",
          call: `[orderByKeys(["a", "a"], [{ k: "a" }, { k: "z" }], "k").length, groupByKeys(["a", "a"], [{ k: "a" }, { k: "z" }], "k")]`,
          expected: [2, [[{ k: "a" }], [{ k: "a" }]]],
          hidden: true,
        },
      ],
      explanation: `These two functions encode the batch function contract: same length, same order, \`null\` or \`[]\` for missing keys. Every real batch function that queries with \`ANY($1)\` needs one of them, because SQL neither preserves the order of the id array nor returns rows for missing ids.`,
    },
    {
      id: "implement-loader",
      kind: "code",
      language: "javascript",
      title: "Implement a batching, caching loader",
      difficulty: "medium",
      prompt: `Implement \`createLoader(batchFn)\` returning an object with \`load(key)\`:

- All \`load\` calls made in the same tick are passed to **one** call of \`batchFn(keys)\` (schedule the dispatch with \`setTimeout(..., 0)\` when the first key of a batch arrives).
- Each distinct key appears once in the batch; repeated \`load(key)\` calls return the **same promise** (also in later ticks).
- \`batchFn\` returns a promise of values aligned with \`keys\`. If a value is an \`Error\`, that key's promise rejects with it.
- If \`batchFn\` rejects, every promise of that batch rejects with the error.`,
      requirements: [
        "One `batchFn` call per tick, with deduplicated keys",
        "Memoize promises by key",
        "Reject per key for `Error` values and for the whole batch on failure",
      ],
      starter: `function createLoader(batchFn) {
  return {
    load(key) {
      // no batching, no cache: one batchFn call per key
      return batchFn([key]).then((values) => values[0]);
    },
  };
}`,
      hints: [
        "Keep a `cache` Map of key → promise and a `queue` array (or `null` when no batch is pending). Check the cache before touching the queue.",
        "Inside `new Promise((resolve, reject) => ...)` push `{ key, resolve, reject }` to the queue; when you create the queue, call `setTimeout(dispatch, 0)`. In `dispatch`, take the queue, reset it, call `batchFn` with the keys, then resolve/reject each item by index.",
      ],
      solution: `function createLoader(batchFn) {
  const cache = new Map();
  let queue = null;

  async function dispatch() {
    const items = queue;
    queue = null;
    try {
      const values = await batchFn(items.map((item) => item.key));
      items.forEach((item, i) => (values[i] instanceof Error ? item.reject(values[i]) : item.resolve(values[i])));
    } catch (err) {
      items.forEach((item) => item.reject(err));
    }
  }

  return {
    load(key) {
      if (cache.has(key)) return cache.get(key);
      if (!queue) {
        queue = [];
        setTimeout(dispatch, 0);
      }
      const promise = new Promise((resolve, reject) => queue.push({ key, resolve, reject }));
      cache.set(key, promise);
      return promise;
    },
  };
}`,
      tests: [
        {
          description: "batches loads made in the same tick",
          call: `(async () => { const calls = []; const l = createLoader(async (keys) => { calls.push(keys); return keys.map((k) => k * 10); }); const values = await Promise.all([l.load(1), l.load(2), l.load(3)]); return [values, calls]; })()`,
          expected: [[10, 20, 30], [[1, 2, 3]]],
        },
        {
          description: "deduplicates and caches keys",
          call: `(async () => { const calls = []; const l = createLoader(async (keys) => { calls.push(keys); return keys.map((k) => k + "!"); }); const a = await Promise.all([l.load("a"), l.load("b"), l.load("a")]); const b = await l.load("b"); return [a, b, calls, l.load("a") === l.load("a")]; })()`,
          expected: [["a!", "b!", "a!"], "b!", [["a", "b"]], true],
        },
        {
          description: "Error values reject only their key",
          call: `(async () => { const l = createLoader(async (keys) => keys.map((k) => (k === 2 ? new Error("not found: " + k) : k))); const r = await Promise.allSettled([l.load(1), l.load(2)]); return r.map((x) => x.status === "fulfilled" ? x.value : x.reason.message); })()`,
          expected: [1, "not found: 2"],
        },
        {
          description: "later ticks start a new batch; batch failures reject all",
          call: `(async () => { const calls = []; const l = createLoader(async (keys) => { calls.push(keys); if (keys.includes("bad")) throw new Error("db down"); return keys; }); await l.load("x"); const r = await Promise.allSettled([l.load("y"), l.load("bad")]); return [calls, r.map((x) => x.status)]; })()`,
          expected: [[["x"], ["y", "bad"]], ["rejected", "rejected"]],
          hidden: true,
        },
      ],
      explanation: `The queue collects keys until the scheduled dispatch runs, so every \`load\` in the same tick shares one \`batchFn\` call. Caching the promise (not the value) means a second \`load\` of an in-flight key joins the same request. This is the essence of the \`dataloader\` package; the real library also clears keys from the cache when a whole batch fails and validates the result length.`,
    },
    {
      id: "audit-n-plus-one",
      kind: "self-check",
      language: "typescript",
      title: "Audit and fix a resolver map for N+1",
      difficulty: "hard",
      prompt: `A blog API has these resolvers. The \`PostPage\` query \`{ posts(first: 50) { title author { name } comments(first: 10) { body author { name } } likeCount viewerHasLiked } }\` takes 1.8 s. Count the queries the current code issues for 50 posts with 10 comments each, then rewrite the resolvers and a \`createLoaders(db, viewer)\` factory so the query count is constant.

\`\`\`ts
const resolvers = {
  Query: { posts: (_, { first }) => db.query("SELECT * FROM posts ORDER BY created_at DESC LIMIT $1", [first]) },
  Post: {
    author: (p) => db.one("SELECT * FROM users WHERE id = $1", [p.author_id]),
    comments: (p, { first }) => db.query("SELECT * FROM comments WHERE post_id = $1 ORDER BY created_at LIMIT $2", [p.id, first]),
    likeCount: (p) => db.one("SELECT count(*) FROM likes WHERE post_id = $1", [p.id]).then((r) => Number(r.count)),
    viewerHasLiked: (p, _, ctx) => db.oneOrNone("SELECT 1 FROM likes WHERE post_id = $1 AND user_id = $2", [p.id, ctx.viewer?.id]).then(Boolean),
  },
  Comment: { author: (c) => db.one("SELECT * FROM users WHERE id = $1", [c.author_id]) },
};
\`\`\``,
      requirements: [
        "State the current query count with the arithmetic",
        "Loaders for users by id, comments by post id (respecting the per-post limit), like counts and viewer likes",
        "Every batch function returns results aligned with keys",
        "Loaders are created per request",
      ],
      hints: [
        "Per-post `LIMIT` cannot be expressed with a plain `ANY($1)`; use a window function (`row_number() OVER (PARTITION BY post_id ...)`) or a `LATERAL` join, and key the loader by post id with the limit fixed for that loader (or use `cacheKeyFn` with a composite key).",
        "Counts are a one-to-one loader over `GROUP BY post_id`; posts with no likes are missing from the result and must map to 0. The viewer is part of the loader's closure, which is another reason loaders are per request.",
      ],
      checklist: [
        "The original count is 1 + 50 (authors) + 50 (comments) + 500 (comment authors) + 50 (like counts) + 50 (viewer likes) = 701 queries",
        "After the fix there are 6 queries at most: posts, users, comments, users (uncached comment authors), like counts, viewer likes",
        "The comments batch query limits per post (window function or LATERAL), not globally",
        "Missing keys map to `null`, `[]`, `0` or `false` as appropriate, never a shorter array",
        "`createLoaders` is called inside the per-request context function and closes over the viewer",
      ],
      solution: `// 701 queries before: 1 + 50 + 50 + 50*10 + 50 + 50

export function createLoaders(db: Db, viewer: Viewer | null) {
  return {
    userById: new DataLoader<string, User | null>(async (ids) => {
      const rows = await db.query<User>("SELECT * FROM users WHERE id = ANY($1)", [ids]);
      const byId = new Map(rows.map((u) => [u.id, u]));
      return ids.map((id) => byId.get(id) ?? null);
    }),

    // keyed by "postId:first" so different limits do not share entries
    commentsByPost: new DataLoader<{ postId: string; first: number }, Comment[], string>(
      async (keys) => {
        const first = Math.max(...keys.map((k) => k.first));
        const rows = await db.query<Comment & { rn: number }>(
          \`SELECT * FROM (
             SELECT c.*, row_number() OVER (PARTITION BY post_id ORDER BY created_at) AS rn
             FROM comments c WHERE post_id = ANY($1)
           ) t WHERE rn <= $2\`,
          [keys.map((k) => k.postId), first],
        );
        return keys.map((k) => rows.filter((r) => r.post_id === k.postId && r.rn <= k.first));
      },
      { cacheKeyFn: (k) => k.postId + ":" + k.first },
    ),

    likeCountByPost: new DataLoader<string, number>(async (postIds) => {
      const rows = await db.query<{ post_id: string; count: string }>(
        "SELECT post_id, count(*) FROM likes WHERE post_id = ANY($1) GROUP BY post_id",
        [postIds],
      );
      const counts = new Map(rows.map((r) => [r.post_id, Number(r.count)]));
      return postIds.map((id) => counts.get(id) ?? 0);
    }),

    viewerLikedPost: new DataLoader<string, boolean>(async (postIds) => {
      if (!viewer) return postIds.map(() => false);
      const rows = await db.query<{ post_id: string }>(
        "SELECT post_id FROM likes WHERE user_id = $1 AND post_id = ANY($2)",
        [viewer.id, postIds],
      );
      const liked = new Set(rows.map((r) => r.post_id));
      return postIds.map((id) => liked.has(id));
    }),
  };
}

const resolvers = {
  Query: { posts: (_: unknown, { first }: { first: number }) => postsRepo.latest(Math.min(first, 100)) },
  Post: {
    author: (p: PostRow, _: unknown, ctx: Context) => ctx.loaders.userById.load(p.author_id),
    comments: (p: PostRow, { first }: { first: number }, ctx: Context) =>
      ctx.loaders.commentsByPost.load({ postId: p.id, first: Math.min(first, 50) }),
    likeCount: (p: PostRow, _: unknown, ctx: Context) => ctx.loaders.likeCountByPost.load(p.id),
    viewerHasLiked: (p: PostRow, _: unknown, ctx: Context) => ctx.loaders.viewerLikedPost.load(p.id),
  },
  Comment: { author: (c: CommentRow, _: unknown, ctx: Context) => ctx.loaders.userById.load(c.author_id) },
};

// context: async ({ req }) => { const viewer = await authenticate(req); return { viewer, loaders: createLoaders(db, viewer) }; }`,
      explanation: `Every per-parent query becomes one batched query per field per level, so the count no longer depends on 50 or 10. The comments loader shows the hardest case, a per-parent limit, solved with a window function. Aggregates and viewer-specific booleans are ordinary loaders whose batch functions fill gaps with defaults. Because \`viewerLikedPost\` closes over the viewer, sharing it across requests would be a data leak, not just a stale cache.`,
    },
  ],

  quiz: [
    {
      id: "dl-count",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "Without DataLoader, `{ posts { author { name } } }` returns 30 posts written by 4 distinct authors. `Post.author` runs one SQL query per call. How many SQL queries run in total?",
      options: ["2", "5", "31", "34"],
      answer: 2,
      optionNotes: ["That is the count with batching.", "That would require deduplication, which naive resolvers do not do.", null, "Authors are not queried twice per post."],
      explanation: "1 query for the posts plus one per post for the author: 1 + 30 = 31. Duplicate authors are fetched again each time.",
    },
    {
      id: "dl-contract",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A batch function returns `rows` straight from `SELECT * FROM users WHERE id = ANY($1)`. Keys are `[\"u3\", \"u1\", \"u9\"]` and `u9` does not exist. What happens?",
      options: [
        "Everything works; DataLoader matches rows to keys by `id`",
        "All three loads reject because the array has 2 items for 3 keys",
        "`u9` resolves to undefined and the others are correct",
        "Only `u9` rejects",
      ],
      answer: 1,
      optionNotes: ["DataLoader matches by position, never by field.", null, "Length is checked before any value is used.", "A length mismatch fails the whole batch."],
      explanation: "DataLoader requires the result to have the same length as `keys` and rejects every load in the batch otherwise. Even with equal lengths, the order would be wrong. Re-index rows by id and map over keys.",
    },
    {
      id: "dl-scope",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "DataLoader instances should normally be created once per request, in the context factory.",
      answer: true,
      explanation: "Per-request loaders keep the memoization cache short-lived and tied to one viewer, avoiding stale data and leaks between users.",
    },
    {
      id: "dl-await-loop",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A resolver does `for (const id of ids) results.push(await loader.load(id))` with 20 ids. How many times is the batch function called?",
      options: ["1", "20", "21", "It depends on maxBatchSize"],
      answer: 1,
      explanation: "Each `await` waits for the previous batch to dispatch and resolve before the next `load` is made, so every key gets its own batch. Use `loadMany(ids)` or `Promise.all(ids.map((id) => loader.load(id)))`.",
    },
    {
      id: "dl-prime",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "After `UPDATE users ... RETURNING *` gives you `row`, complete the call so the loader serves the new row even if `row.id` was already cached: `loader.____(row.id).prime(row.id, row)`",
      accepted: ["clear"],
      explanation: "`prime` never overwrites an existing entry, so the stale entry must be removed with `clear` first.",
    },
    {
      id: "dl-levels",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "With per-request loaders for users and comments, which statements about `{ posts { author { name } comments { author { name } } } }` are true?",
      options: [
        "The number of SQL queries does not grow with the number of posts",
        "Post authors and comment authors are always loaded in the same batch",
        "A comment author already loaded as a post author is not fetched again",
        "Uncached comment authors form a separate `userById` batch, dispatched after the comments batch resolves",
      ],
      answers: [0, 2, 3],
      optionNotes: [null, "Comment authors are requested only after the comments batch resolves, so they form a later batch.", null, null],
      explanation: "Batches form per level, so the count follows depth. The per-request cache prevents refetching users seen at an earlier level; only the remaining ids go into the later batch.",
    },
  ],

  recap: [
    "N+1: one query for a list plus one per item from a field resolver; nesting multiplies it.",
    "DataLoader collects `load(key)` calls made before dispatch (one tick) and calls the batch function once per batch.",
    "Batch functions return one value per key, same order and length; `null`/`Error` for missing items, arrays for one-to-many.",
    "The memoization cache is per request: it deduplicates keys and keeps results consistent; it is not an application cache.",
    "After writes, `clear(key)` and optionally `prime(key, row)` so payloads are not stale.",
    "Query count should follow the depth of the operation, not the number of rows; measure it with logging, traces or tests.",
  ],

  flashcards: [
    { id: "fc-dl-n1", kind: "definition", front: "N+1 problem", back: "1 query for a list + 1 per item from a field resolver. Fixed by batching per level with DataLoader (or joins)." },
    { id: "fc-dl-contract", kind: "concept", front: "Batch function contract", back: "Receives `keys`, returns a promise of an array with the same length and order; `null`/`Error` for missing, arrays for one-to-many." },
    { id: "fc-dl-tick", kind: "concept", front: "When does DataLoader dispatch a batch?", back: "After the current tick's queued promise jobs (Node: `process.nextTick` inside a resolved promise), or via a custom `batchScheduleFn`." },
    { id: "fc-dl-prime", kind: "syntax", front: "Refresh a loader after an update", back: "`loader.clear(id).prime(id, updatedRow)`; `prime` alone never overwrites." },
    { id: "fc-dl-global", kind: "mistake", front: "Module-level DataLoader", back: "Unbounded, never-expiring cache shared by all users. Create loaders per request in the context." },
  ],

  references: [
    { label: "DataLoader (GitHub, graphql/dataloader)", url: "https://github.com/graphql/dataloader" },
    { label: "GraphQL Learn: Performance", url: "https://graphql.org/learn/performance/" },
    { label: "Apollo Server: Handling the N+1 problem", url: "https://www.apollographql.com/docs/apollo-server/performance/dataloaders" },
    { label: "Prisma: Query optimization (n+1 and findUnique batching)", url: "https://www.prisma.io/docs/orm/prisma-client/queries/query-optimization-performance" },
    { label: "PostgreSQL: Window functions", url: "https://www.postgresql.org/docs/17/tutorial-window.html" },
  ],
};

export default nPlusOneAndDataLoader;
