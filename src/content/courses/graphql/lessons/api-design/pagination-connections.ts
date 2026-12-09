import type { Lesson } from "@/types/content";

const paginationConnections: Lesson = {
  slug: "pagination-connections",
  title: "Pagination with Cursor Connections",
  level: "intermediate",
  minutes: 45,
  summary: "Compare offset and cursor pagination, implement the Relay cursor connections specification with opaque keyset cursors, and decide when totalCount is worth its cost.",
  objectives: [
    "Explain why offset pagination breaks down for large or frequently changing lists",
    "Model a list as a Connection with edges, nodes, cursors and PageInfo",
    "Implement first/after and last/before slicing over keyset cursors",
    "Encode opaque cursors and translate them into an efficient SQL WHERE clause",
    "Judge the cost of totalCount and alternatives",
  ],
  keyConcepts: ["Offset pagination", "Cursor (keyset) pagination", "Connection", "Edge", "PageInfo", "first/after, last/before", "Opaque cursor", "totalCount"],

  what: `**Pagination** returns a large list in pages. GraphQL itself does not define how; the dominant convention is the **Relay Cursor Connections specification**, supported by Relay, Apollo Client, urql and most server frameworks.

Instead of returning \`[Post!]!\`, a paginated field returns a **Connection** object:

- \`edges\`: a list of **Edge** objects, each with the item (\`node\`) and an opaque \`cursor\` that marks its position.
- \`pageInfo\`: \`hasNextPage\`, \`hasPreviousPage\`, \`startCursor\`, \`endCursor\`.
- Arguments \`first\` + \`after\` page forwards, \`last\` + \`before\` page backwards.

Many schemas also add a \`nodes\` shortcut (the items without edges) and an optional \`totalCount\`.`,

  why: `Lists grow. A blog's \`comments\` field that returns every comment works with 20 rows and takes down the database with 200,000. Pagination bounds the work per request.

The choice of *how* matters in production:

- **Offset** pagination (\`LIMIT 20 OFFSET 10000\`) makes the database scan and discard 10,000 rows, and it **skips or duplicates items** when rows are inserted or deleted between page requests, which is exactly what happens on a live comment feed.
- **Cursor** pagination remembers the last item seen (\`WHERE (created_at, id) < ($1, $2)\`), uses an index to jump straight there, and stays stable under concurrent inserts.

The connection shape also gives edges a place for **relationship data** (for example, when a user joined a group or a comment's position in a thread), and a uniform contract that client libraries can implement once for every list.`,

  how: `The server receives \`first\`/\`after\` (or \`last\`/\`before\`):

1. **Decode** the \`after\` cursor into the keyset values of the last item the client saw, for example \`{ createdAt, id }\`.
2. **Query** with a keyset predicate and fetch one extra row: \`WHERE (created_at, id) < (:createdAt, :id) ORDER BY created_at DESC, id DESC LIMIT first + 1\`.
3. If \`first + 1\` rows came back, there is a **next page**; drop the extra row.
4. **Encode** a cursor for each returned row and build the edges.
5. Set \`pageInfo.endCursor\` to the last edge's cursor so the client can pass it as the next \`after\`.

Backward paging with \`last\`/\`before\` flips the comparison and sort order, then reverses the rows so edges are still returned in the list's natural order. Cursors are base64-encoded so clients treat them as **opaque** and you can change their contents later.`,

  subtopics: [
    {
      title: "Offset vs cursor pagination",
      body: `| | Offset (\`limit\`/\`offset\` or \`page\`) | Cursor / keyset (\`first\`/\`after\`) |
|---|---|---|
| Jump to page 37 | Easy | Not directly possible |
| Cost of deep pages | Grows with offset (rows are scanned and discarded) | Constant with an index on the sort key |
| Concurrent inserts/deletes | Items skipped or duplicated | Stable |
| Total pages UI | Natural | Needs a separate count |
| Infinite scroll / feeds | Awkward | Natural |

Offset pagination is still reasonable for small, rarely changing, admin-style tables where users want numbered pages. For feeds, comments and anything public-facing, prefer cursors. Some APIs expose both: connections for clients and an \`offset\` argument for back-office tools.`,
    },
    {
      title: "The Connection, Edge and PageInfo types",
      body: `The spec defines the shape; you create one Connection and Edge type per item type (\`PostConnection\`, \`PostEdge\`). Code-first libraries and Relay helpers generate them for you.

Key rules from the spec:

- \`edges\` is a list of Edge objects; each Edge has \`node\` and \`cursor: String!\` (the cursor may be a custom scalar that serializes as a string).
- \`pageInfo: PageInfo!\` with non-null \`hasNextPage\` and \`hasPreviousPage\`, and \`startCursor\`/\`endCursor\` that are null when there are no edges.
- When paging forward, \`hasPreviousPage\` may be returned as \`false\` if determining it is expensive (and the reverse for backward paging). Clients should only rely on the flag for the direction they are paging.
- Edges are always returned in the same order whether the client used \`first\` or \`last\`.

Edge types can carry extra fields that describe the *relationship* rather than the node, for example \`FollowerEdge.followedAt\`.`,
      code: {
        language: "graphql",
        code: `type PageInfo {
  hasNextPage: Boolean!
  hasPreviousPage: Boolean!
  startCursor: String
  endCursor: String
}

type CommentEdge {
  cursor: String!
  node: Comment!
}

type CommentConnection {
  edges: [CommentEdge!]!
  nodes: [Comment!]!
  pageInfo: PageInfo!
  totalCount: Int
}

type Post {
  comments(first: Int, after: String, last: Int, before: String): CommentConnection!
}`,
      },
    },
    {
      title: "Opaque cursors that encode keyset values",
      body: `A cursor must let the server resume from an exact position. For a list sorted by \`createdAt DESC, id DESC\`, encode both values: the timestamp alone is not unique, and the \`id\` breaks ties so no item is skipped or repeated.

Base64-encode a small JSON payload (\`{"c":"2026-11-02T10:00:00Z","i":812}\`) so clients cannot meaningfully construct or parse it. Never encode a raw array index for mutable lists; it degrades into offset pagination with the same skipping bugs.

The corresponding SQL uses a **row value comparison**, which PostgreSQL can satisfy with a composite index on \`(post_id, created_at DESC, id DESC)\`. Fetch \`first + 1\` rows to compute \`hasNextPage\` without a second query.

Validate cursors: a malformed or tampered cursor should produce a clear \`BAD_USER_INPUT\` error, not a database exception. If cursors embed sort order or filters, reject a cursor used with different arguments.`,
      code: {
        language: "sql",
        code: `-- first: 20, after: cursor({ createdAt: '2026-11-02T10:00:00Z', id: 812 })
SELECT id, body, author_id, created_at
FROM comments
WHERE post_id = $1
  AND (created_at, id) < ($2, $3)
ORDER BY created_at DESC, id DESC
LIMIT 21;  -- first + 1 to detect hasNextPage

CREATE INDEX comments_post_keyset ON comments (post_id, created_at DESC, id DESC);`,
      },
    },
    {
      title: "Limits, defaults and totalCount",
      body: `Always cap page size. Reject or clamp \`first > 100\`, and decide whether omitting both \`first\` and \`last\` means a default (say 20) or an error. Unbounded lists are a denial-of-service vector, and page size also feeds query cost analysis (module 4, *Query cost and security*), where \`first\` is used as a multiplier for nested fields.

Reject \`first\` and \`last\` together: the spec discourages it because the result is confusing. Reject negative values.

\`totalCount\` looks harmless but \`SELECT count(*)\` on a large, filtered PostgreSQL table is a full index or table scan on every request. Options: make it nullable and compute it only when selected (resolvers only run for requested fields), cache it, return an estimate, or cap it (\`"1,000+"\`).`,
    },
  ],

  syntax: {
    body: "A client query paging through a post's comments, and the response shape.",
    code: {
      language: "graphql",
      code: `query PostComments($postId: ID!, $after: String) {
  post(id: $postId) {
    comments(first: 20, after: $after) {
      edges {
        cursor
        node { id body author { displayName } }
      }
      pageInfo { hasNextPage endCursor }
    }
  }
}
# Next page: re-run with { "after": <previous pageInfo.endCursor> }`,
    },
  },

  examples: [
    {
      id: "offset-drift",
      title: "Why offset pagination skips items",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Newest first. A user reads page 1, then a new comment arrives.
let comments = ["c5", "c4", "c3", "c2", "c1"];
const pageSize = 2;

const offsetPage = (offset) => comments.slice(offset, offset + pageSize);
console.log("page 1:", offsetPage(0));

comments = ["c6", ...comments]; // new comment at the top
console.log("page 2 (offset 2):", offsetPage(2));

// Cursor version: remember the last item seen, continue after it
comments = ["c5", "c4", "c3", "c2", "c1"];
const afterCursor = (cursor) => {
  const start = cursor ? comments.indexOf(cursor) + 1 : 0;
  return comments.slice(start, start + pageSize);
};
const p1 = afterCursor(null);
console.log("page 1:", p1);
comments = ["c6", ...comments];
console.log("page 2 (after c4):", afterCursor(p1[p1.length - 1]));`,
      expectedOutput: `page 1: [ 'c5', 'c4' ]
page 2 (offset 2): [ 'c4', 'c3' ]
page 1: [ 'c5', 'c4' ]
page 2 (after c4): [ 'c3', 'c2' ]`,
      explanation: `With offsets, the new comment shifts every row down by one, so \`c4\` appears twice. A deletion would cause the opposite: an item silently skipped. The cursor version continues from the *identity* of the last seen item, so concurrent inserts do not disturb it. (Here we look up the cursor by value for simplicity; a database uses a keyset \`WHERE\` clause instead.)`,
    },
    {
      id: "connection-forward",
      title: "Building a connection with first/after",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const comments = [
  { id: 9, createdAt: "2026-11-03" },
  { id: 8, createdAt: "2026-11-03" },
  { id: 5, createdAt: "2026-11-02" },
  { id: 4, createdAt: "2026-11-01" },
  { id: 2, createdAt: "2026-10-30" },
]; // already sorted createdAt DESC, id DESC

const encode = (row) => btoa(JSON.stringify([row.createdAt, row.id]));
const decode = (cursor) => JSON.parse(atob(cursor));

// keyset "less than" for DESC ordering: (createdAt, id) < (c, i)
const isBefore = (row, [c, i]) =>
  row.createdAt < c || (row.createdAt === c && row.id < i);

function commentsConnection({ first = 2, after } = {}) {
  const key = after ? decode(after) : null;
  const rows = comments.filter((r) => !key || isBefore(r, key)).slice(0, first + 1);
  const hasNextPage = rows.length > first;
  const page = rows.slice(0, first);
  const edges = page.map((node) => ({ cursor: encode(node), node }));
  return {
    edges,
    pageInfo: {
      hasNextPage,
      hasPreviousPage: Boolean(after),
      startCursor: edges.length ? edges[0].cursor : null,
      endCursor: edges.length ? edges[edges.length - 1].cursor : null,
    },
  };
}

let page = commentsConnection({ first: 2 });
console.log(page.edges.map((e) => e.node.id), page.pageInfo.hasNextPage);
page = commentsConnection({ first: 2, after: page.pageInfo.endCursor });
console.log(page.edges.map((e) => e.node.id), page.pageInfo.hasNextPage);
page = commentsConnection({ first: 2, after: page.pageInfo.endCursor });
console.log(page.edges.map((e) => e.node.id), page.pageInfo.hasNextPage);
console.log(decode(page.pageInfo.startCursor));`,
      expectedOutput: `[ 9, 8 ] true
[ 5, 4 ] true
[ 2 ] false
[ '2026-10-30', 2 ]`,
      explanation: `The cursor stores the keyset \`[createdAt, id]\`, so two comments with the same date (9 and 8) are still ordered deterministically. Fetching \`first + 1\` rows tells us whether a next page exists without a count query. \`hasPreviousPage\` is approximated as "an after cursor was given", which the spec permits when paging forward. In a real resolver the \`filter(...).slice(...)\` is the SQL \`WHERE (created_at, id) < ($1, $2) ... LIMIT first + 1\`.`,
    },
    {
      id: "connection-backward",
      title: "Paging backwards with last/before",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const ids = [9, 8, 5, 4, 2]; // list order (newest first)
const encode = (id) => btoa("c:" + id);
const decode = (cursor) => Number(atob(cursor).slice(2));

function connection({ first, after, last, before }) {
  if (first != null && last != null) throw new Error("Use either first or last, not both");
  let window = ids;
  if (after) window = window.slice(window.indexOf(decode(after)) + 1);
  if (before) window = window.slice(0, window.indexOf(decode(before)));

  let page = window;
  let hasNextPage = false;
  let hasPreviousPage = false;
  if (first != null) {
    hasNextPage = window.length > first;
    page = window.slice(0, first);
  }
  if (last != null) {
    hasPreviousPage = window.length > last;
    page = window.slice(Math.max(window.length - last, 0));
  }
  return {
    ids: page,
    hasNextPage,
    hasPreviousPage,
    startCursor: page.length ? encode(page[0]) : null,
  };
}

const lastTwo = connection({ last: 2 });
console.log(lastTwo.ids, lastTwo.hasPreviousPage);
const prev = connection({ last: 2, before: lastTwo.startCursor });
console.log(prev.ids, prev.hasPreviousPage);
try {
  connection({ first: 1, last: 1 });
} catch (err) {
  console.log(err.message);
}`,
      expectedOutput: `[ 4, 2 ] true
[ 8, 5 ] true
Use either first or last, not both`,
      explanation: `This follows the spec's algorithm: apply \`after\` and \`before\` to narrow the window, then take the first \`first\` or last \`last\` edges. Edges keep the list's natural order even when paging backwards (\`[4, 2]\`, not \`[2, 4]\`). In SQL, \`last\` is implemented by reversing the sort order, taking \`last + 1\` rows and reversing the result in the resolver.`,
    },
    {
      id: "nest-connection-real-world",
      title: "Real world: a NestJS 11 code-first connection resolver",
      level: "real-world",
      language: "typescript",
      filename: "comments.resolver.ts",
      code: `import { Args, Int, Parent, ResolveField, Resolver } from "@nestjs/graphql";
import { BadRequestException } from "@nestjs/common";
import { Post } from "./post.model";
import { CommentConnection } from "./comment-connection.model";
import { CommentsService } from "./comments.service";
import { decodeCursor, encodeCursor } from "./cursor";

@Resolver(() => Post)
export class PostCommentsResolver {
  constructor(private readonly comments: CommentsService) {}

  @ResolveField(() => CommentConnection)
  async comments(
    @Parent() post: Post,
    @Args("first", { type: () => Int, nullable: true, defaultValue: 20 }) first: number,
    @Args("after", { nullable: true }) after?: string,
  ): Promise<CommentConnection> {
    if (first < 0 || first > 100) {
      throw new BadRequestException("first must be between 0 and 100");
    }
    const key = after ? decodeCursor(after) : undefined; // throws on malformed input
    // SELECT ... WHERE post_id = $1 AND (created_at, id) < ($2, $3)
    // ORDER BY created_at DESC, id DESC LIMIT $4
    const rows = await this.comments.findPage(post.id, key, first + 1);
    const page = rows.slice(0, first);
    const edges = page.map((node) => ({ node, cursor: encodeCursor(node) }));
    return {
      edges,
      nodes: page,
      pageInfo: {
        hasNextPage: rows.length > first,
        hasPreviousPage: Boolean(after),
        startCursor: edges[0]?.cursor ?? null,
        endCursor: edges.at(-1)?.cursor ?? null,
      },
    };
  }
}`,
      explanation: `The resolver validates and clamps \`first\`, decodes the cursor before touching the database, asks the service for \`first + 1\` rows, and builds edges plus \`pageInfo\`. \`totalCount\` is deliberately omitted; if added, it would be a separate \`@ResolveField\` on \`CommentConnection\` so the count query only runs when a client selects it. Code-first object types for \`CommentConnection\` and \`PageInfo\` are declared with \`@ObjectType()\` classes (code-first vs schema-first is covered in module 4).`,
    },
  ],

  internals: `The Relay specification describes pagination as an algorithm over an ordered result set: **ApplyCursorsToEdges(allEdges, before, after)** narrows the set to the items strictly after \`after\` and strictly before \`before\`; then \`first\` keeps the leading N edges and \`last\` keeps the trailing N. \`hasNextPage\` is defined as "more edges than \`first\` existed in the window" (and symmetric for \`hasPreviousPage\` with \`last\`).

Databases implement this efficiently with **keyset pagination**: with a B-tree index on \`(post_id, created_at DESC, id DESC)\`, PostgreSQL seeks directly to the position described by the cursor and reads only \`first + 1\` index entries, so page 10,000 costs the same as page 1. \`OFFSET n\`, by contrast, must walk and discard n entries.

Because GraphQL only executes resolvers for selected fields, a \`totalCount\` field implemented as its own resolver (or computed only when \`info\` shows it was selected) costs nothing unless a client asks for it. Client caches such as Apollo Client's \`relayStylePagination()\` field policy merge pages by cursor, which is why stable, opaque cursors matter to the client as well as the server.`,

  mistakes: [
    {
      title: "Encoding an array index as the cursor",
      explanation: `\`btoa("index:40")\` looks like a cursor but behaves like an offset: inserts and deletes shift positions, so items are skipped or duplicated, and the database still scans from the start. Encode the sort-key values of the row instead.`,
      wrong: {
        language: "javascript",
        code: `const cursor = btoa("index:" + i);`,
      },
      right: {
        language: "javascript",
        code: `const cursor = btoa(JSON.stringify([row.createdAt, row.id]));`,
      },
    },
    {
      title: "Sorting by a non-unique column only",
      explanation: `If the cursor contains only \`createdAt\`, rows sharing a timestamp are skipped or repeated at page boundaries. Always add a unique tiebreaker (usually the primary key) to both the \`ORDER BY\` and the cursor.`,
      wrong: {
        language: "sql",
        code: `WHERE created_at < $1 ORDER BY created_at DESC LIMIT 21`,
      },
      right: {
        language: "sql",
        code: `WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 21`,
      },
    },
    {
      title: "No upper bound on first",
      explanation: `\`comments(first: 1000000)\` turns a paginated field back into an unbounded one. Validate \`first\`/\`last\` against a maximum and use it in query cost analysis.`,
    },
    {
      title: "Computing totalCount on every request",
      explanation: `Counting inside the main connection resolver runs \`count(*)\` even when the client never selects \`totalCount\`. Put it in its own field resolver, or cache or estimate it.`,
    },
  ],

  bestPractices: [
    "Use cursor connections for user-facing lists; keep offset pagination for small admin tables if you need numbered pages.",
    "Make cursors opaque (base64) and encode the full keyset including a unique tiebreaker.",
    "Fetch `first + 1` rows to compute `hasNextPage` without a count query.",
    "Enforce a default and a maximum page size; reject `first` and `last` together and negative values.",
    "Back every cursor ordering with a matching composite index.",
    "Resolve `totalCount` lazily in its own resolver, or omit it.",
    "Expose a `nodes` shortcut alongside `edges` for clients that do not need cursors per item.",
  ],

  interview: [
    {
      question: "Why does the Relay spec use edges instead of returning a list of nodes?",
      answer: `Edges carry per-item metadata that belongs to the *position* or *relationship*, not the node: the cursor for that item (so clients can resume from any item, not just the end) and relationship fields such as \`FollowerEdge.followedAt\` or a role in a team. Many APIs also expose \`nodes\` for convenience.`,
      level: "intermediate",
    },
    {
      question: "How would you implement cursor pagination on PostgreSQL for a comments list sorted by newest first?",
      answer: `Order by \`created_at DESC, id DESC\` with a composite index \`(post_id, created_at DESC, id DESC)\`. The cursor is base64 of \`[created_at, id]\` of the last row. The next page query is \`WHERE post_id = $1 AND (created_at, id) < ($2, $3) ORDER BY created_at DESC, id DESC LIMIT first + 1\`. The extra row determines \`hasNextPage\`. This is constant cost per page and stable under concurrent inserts.`,
      level: "advanced",
    },
    {
      question: "What are the trade-offs of exposing totalCount?",
      answer: `Clients like it for "Showing 20 of 1,234" UIs, but an exact count on a large filtered table is a scan on every request. Mitigations: make it a lazily resolved field so only clients that select it pay, cache it per filter, use an estimate (\`pg_class.reltuples\` or \`EXPLAIN\` row estimates), or cap the count.`,
      level: "intermediate",
    },
  ],

  exercises: [
    {
      id: "build-connection",
      kind: "code",
      language: "javascript",
      title: "Implement forward connection pagination",
      difficulty: "medium",
      prompt: `Implement \`paginate(items, { first, after })\` where \`items\` is an array of \`{ id }\` objects already in list order (ids are unique). Return a connection:

\`\`\`js
{
  edges: [{ cursor, node }],
  pageInfo: { hasNextPage, endCursor }
}
\`\`\`

Use \`btoa("cursor:" + id)\` as the cursor. \`after\` is a cursor from a previous page. \`endCursor\` is \`null\` when there are no edges. If \`first\` is greater than 50, clamp it to 50.`,
      requirements: [
        "Cursors are `btoa(\"cursor:\" + id)`",
        "Items strictly after the `after` cursor are returned",
        "`hasNextPage` is true only if more items exist beyond the page",
        "`first` greater than 50 is clamped to 50",
      ],
      starter: `function paginate(items, { first, after }) {
  return { edges: [], pageInfo: { hasNextPage: false, endCursor: null } };
}`,
      hints: [
        "Decode the after cursor with atob and strip the \"cursor:\" prefix to get the id.",
        "Find the index of that id, then slice from index + 1. Compare ids as strings or convert both sides to numbers.",
        "Take first + 1 items from the window: if you got more than first, there is a next page.",
      ],
      solution: `function paginate(items, { first, after }) {
  const size = Math.min(first, 50);
  let start = 0;
  if (after) {
    const id = atob(after).slice("cursor:".length);
    start = items.findIndex((item) => String(item.id) === id) + 1;
  }
  const window = items.slice(start, start + size + 1);
  const page = window.slice(0, size);
  const edges = page.map((node) => ({ cursor: btoa("cursor:" + node.id), node }));
  return {
    edges,
    pageInfo: {
      hasNextPage: window.length > size,
      endCursor: edges.length ? edges[edges.length - 1].cursor : null,
    },
  };
}`,
      tests: [
        {
          description: "first page of 2",
          call: `paginate([{id:1},{id:2},{id:3}], { first: 2 }).edges.map(e => e.node.id)`,
          expected: [1, 2],
        },
        {
          description: "hasNextPage true on first page",
          call: `paginate([{id:1},{id:2},{id:3}], { first: 2 }).pageInfo.hasNextPage`,
          expected: true,
        },
        {
          description: "second page using endCursor",
          call: `(() => { const items = [{id:1},{id:2},{id:3}]; const p = paginate(items, { first: 2 }); const q = paginate(items, { first: 2, after: p.pageInfo.endCursor }); return [q.edges.map(e => e.node.id), q.pageInfo.hasNextPage]; })()`,
          expected: [[3], false],
        },
        {
          description: "cursor format",
          call: `paginate([{id:7}], { first: 1 }).edges[0].cursor`,
          expected: "Y3Vyc29yOjc=",
          hidden: true,
        },
        {
          description: "empty page has null endCursor",
          call: `paginate([{id:1}], { first: 2, after: btoa("cursor:1") }).pageInfo`,
          expected: { hasNextPage: false, endCursor: null },
          hidden: true,
        },
        {
          description: "first is clamped to 50",
          call: `paginate(Array.from({ length: 60 }, (_, i) => ({ id: i + 1 })), { first: 500 }).edges.length`,
          expected: 50,
          hidden: true,
        },
      ],
      explanation: `The cursor identifies the last item seen, so the next page starts right after it regardless of how many items came before. Fetching one extra item is the standard trick for \`hasNextPage\`. Clamping protects the server from oversized pages. A database version replaces the \`findIndex\` and \`slice\` with a keyset \`WHERE\` clause and \`LIMIT size + 1\`.`,
    },
    {
      id: "design-connection-schema",
      kind: "self-check",
      language: "graphql",
      title: "Design a followers connection",
      difficulty: "easy",
      prompt: `Users can follow other users. Design the SDL for \`User.followers\` as a Relay-style connection that can show when each follower started following, and write the client query for the second page of 25 followers.`,
      requirements: [
        "Define FollowerConnection, FollowerEdge and reuse PageInfo",
        "Put relationship data on the edge",
        "Write the query using variables for the cursor",
      ],
      checklist: [
        "`User.followers(first: Int, after: String, last: Int, before: String): FollowerConnection!`",
        "`FollowerEdge` has `cursor: String!`, `node: User!` and `followedAt: DateTime!`",
        "`FollowerConnection` has `edges: [FollowerEdge!]!` and `pageInfo: PageInfo!`",
        "The query passes `$after` from the previous `pageInfo.endCursor` and selects `pageInfo { hasNextPage endCursor }`",
      ],
      hints: [
        "followedAt describes the relationship between two users, not either user, so it cannot live on User.",
        "The edge is the only type that represents the relationship.",
      ],
      solution: `type FollowerEdge {
  cursor: String!
  node: User!
  followedAt: DateTime!
}

type FollowerConnection {
  edges: [FollowerEdge!]!
  pageInfo: PageInfo!
}

type User implements Node {
  id: ID!
  displayName: String!
  followers(first: Int, after: String, last: Int, before: String): FollowerConnection!
}

query Followers($userId: ID!, $after: String) {
  node(id: $userId) {
    ... on User {
      followers(first: 25, after: $after) {
        edges { followedAt node { id displayName } }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
}`,
      explanation: `The edge represents the follow relationship, so relationship data belongs there. The second page is fetched by passing the first page's \`endCursor\` as \`$after\`.`,
    },
  ],

  quiz: [
    {
      id: "pg-offset-problem",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which problems does keyset cursor pagination solve compared with offset pagination?",
      options: ["Deep pages get slower as the offset grows", "Items skipped or duplicated when rows are inserted between requests", "Jumping directly to page 37", "Needing a separate count for 'page X of Y'"],
      answers: [0, 1],
      explanation: "Keyset pagination seeks via an index and resumes from a stable position. It does not enable random page access and still needs a count for page totals.",
    },
    {
      id: "pg-hasnext",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the cheapest standard way to compute `hasNextPage` for `first: 20`?",
      options: ["Run `SELECT count(*)` and compare", "Fetch 21 rows and check whether 21 came back", "Always return true", "Fetch the next page eagerly"],
      answer: 1,
      explanation: "One extra row answers the question without a second query.",
    },
    {
      id: "pg-order",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "When a client pages backwards with `last: 10, before: $c`, the spec says edges are returned in reverse order.",
      answer: false,
      explanation: "Edges are always in the connection's natural order. The server may query in reverse internally but reverses the rows back before returning.",
    },
    {
      id: "pg-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Comments are sorted by `created_at DESC`. Users report that some comments never appear when scrolling. What is the most likely bug?",
      code: { language: "sql", code: `SELECT * FROM comments WHERE post_id = $1 AND created_at < $2\nORDER BY created_at DESC LIMIT 21;` },
      options: ["LIMIT should be 20", "The cursor lacks a unique tiebreaker, so rows sharing the boundary timestamp are skipped", "DESC should be ASC", "post_id should be in the cursor"],
      answer: 1,
      explanation: "Rows with the same `created_at` as the cursor are excluded by `<`. Use `(created_at, id) < ($2, $3)` and `ORDER BY created_at DESC, id DESC`.",
    },
    {
      id: "pg-endcursor",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "To fetch the next page, the client passes `pageInfo.________` from the current page as the `after` argument.",
      accepted: ["endCursor", "endcursor"],
      explanation: "`endCursor` is the cursor of the last edge on the page.",
    },
  ],

  recap: [
    "Offset pagination is simple but slow for deep pages and unstable under concurrent writes.",
    "Connections expose `edges { cursor node }`, `pageInfo` and accept `first/after` and `last/before`.",
    "Cursors are opaque and encode the full keyset, including a unique tiebreaker.",
    "Fetch `first + 1` rows to compute `hasNextPage`; back the ordering with a composite index.",
    "Cap page sizes and make `totalCount` lazy or omit it.",
  ],

  flashcards: [
    { id: "fc-pg-1", kind: "definition", front: "Connection (Relay spec)", back: "A paginated list type with `edges` (each `{ cursor, node }`) and `pageInfo { hasNextPage hasPreviousPage startCursor endCursor }`." },
    { id: "fc-pg-2", kind: "concept", front: "What should a cursor encode?", back: "The sort-key values of the row (e.g. `createdAt` + `id`), base64-encoded so it is opaque. Never a mutable array index." },
    { id: "fc-pg-3", kind: "syntax", front: "Keyset predicate for `ORDER BY created_at DESC, id DESC`", back: "`WHERE (created_at, id) < ($1, $2)`" },
    { id: "fc-pg-4", kind: "mistake", front: "Why is totalCount risky?", back: "`count(*)` on large filtered tables is a scan per request. Resolve it lazily, cache, estimate or cap it." },
  ],

  references: [
    { label: "GraphQL Learn: Pagination", url: "https://graphql.org/learn/pagination/" },
    { label: "Relay Cursor Connections Specification", url: "https://relay.dev/graphql/connections.htm" },
    { label: "PostgreSQL: Row Constructor Comparison", url: "https://www.postgresql.org/docs/17/functions-comparisons.html#ROW-WISE-COMPARISON" },
    { label: "Apollo Client: Cursor-based pagination", url: "https://www.apollographql.com/docs/react/pagination/cursor-based" },
  ],
};

export default paginationConnections;
