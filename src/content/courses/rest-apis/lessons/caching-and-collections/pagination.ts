import type { Lesson } from "@/types/content";

const pagination: Lesson = {
  slug: "pagination",
  title: "Pagination: Offset, Page and Cursor (Keyset) Strategies",
  level: "intermediate",
  minutes: 45,
  summary: "Return large collections in pages using offset/limit or cursor-based (keyset) pagination, with stable ordering, opaque cursors, Link headers and sensible page-size limits.",
  objectives: [
    "Compare offset/limit, page-number and cursor (keyset) pagination and pick one for a given use case",
    "Explain why offset pagination skips or duplicates items under concurrent writes and gets slower with depth",
    "Implement keyset pagination with a unique tiebreaker and an opaque, base64-encoded cursor",
    "Expose navigation with RFC 8288 Link headers or response metadata and enforce a maximum page size",
  ],
  keyConcepts: ["Offset/limit", "Page number", "Cursor pagination", "Keyset pagination", "Tiebreaker", "Opaque cursor", "Link header", "rel=next", "Total count", "Max page size"],

  what: `**Pagination** splits a large collection response (\`GET /orders\`) into smaller **pages** that the client fetches one at a time. There are three common styles:

- **Offset/limit**: \`GET /orders?offset=40&limit=20\` means "skip 40, return 20".
- **Page number**: \`GET /orders?page=3&per_page=20\` is offset pagination with friendlier arithmetic (\`offset = (page - 1) * per_page\`).
- **Cursor (keyset)**: \`GET /orders?limit=20&cursor=eyJjIjoi...\` means "return 20 items that come *after* the item this cursor points to". The cursor encodes the sort-key values of the last item on the previous page.

Every page also tells the client how to get the next one, either in the body (\`next_cursor\`, \`links.next\`) or in an HTTP **\`Link\`** header as defined by RFC 8288.`,

  why: `Returning a whole table in one response is a production hazard: a collection that had 50 rows at launch has 5 million a year later. Unbounded responses mean huge payloads, slow serialisation, memory spikes, database load and timeouts.

Pagination keeps every response **bounded**. Choosing the right strategy matters:

- Offset pagination is simple and supports "jump to page 7", which admin tables need.
- On **large or fast-changing** collections (feeds, logs, events, orders) offset pagination becomes slow (the database still reads and discards all skipped rows) and **inconsistent** (rows inserted or deleted while a client pages shift every later page, causing duplicates and gaps). Cursor pagination is constant-time per page and stable under writes, which is why Stripe, GitHub, Slack and most large public APIs use it.`,

  how: `**Offset** translates directly to SQL: \`ORDER BY created_at DESC, id DESC LIMIT 20 OFFSET 40\`. The database must produce and discard 40 rows before returning 20; at offset 1,000,000 that is a million rows.

**Keyset** pagination remembers where the previous page ended and asks for rows **after** that key:

\`\`\`sql
SELECT * FROM orders
WHERE (created_at, id) < ($1, $2)      -- values from the cursor
ORDER BY created_at DESC, id DESC
LIMIT 21;                              -- one extra to know if there is a next page
\`\`\`

With an index on \`(created_at, id)\` the database seeks straight to the position, so page 10,000 costs the same as page 1. The \`id\` is a **tiebreaker**: without a unique column in the sort key, rows that share a \`created_at\` could be skipped or repeated.

The server **encodes** the last row's key values into an **opaque cursor** (for example base64url of a small JSON object) so clients treat it as a token and the server can change its internals later. Fetching \`limit + 1\` rows tells the server whether a next page exists without a separate count query.`,

  subtopics: [
    {
      title: "Offset/limit and page-number pagination",
      body: `Offset pagination is the right default for **small, slowly changing** collections and for UIs that need page numbers and a total.

\`\`\`text
GET /products?page=3&per_page=25
\`\`\`

\`\`\`json
{
  "data": [ ... 25 items ... ],
  "meta": { "page": 3, "per_page": 25, "total": 1342, "total_pages": 54 }
}
\`\`\`

Its two weaknesses:

1. **Cost grows with depth**: \`OFFSET n\` is O(n) in PostgreSQL and MySQL because skipped rows are still read.
2. **Drift under writes**: if a new item is inserted at the top while a client is on page 2, every item shifts down by one and the client sees the last item of page 2 again at the top of page 3. Deletions cause items to be skipped.`,
    },
    {
      title: "Cursor (keyset) pagination and opaque cursors",
      body: `A cursor is a pointer to a position in an ordered list. The server builds it from the sort-key values of the last item returned and encodes it so clients cannot (and need not) parse it:

\`\`\`text
{"c":"2026-11-02T10:00:00Z","id":981}  --base64url-->  eyJjIjoiMjAyNi0xMS0wMlQxMDowMDowMFoiLCJpZCI6OTgxfQ
\`\`\`

Rules that make cursors robust:

- **Opaque**: document them as strings with no structure. You can then add fields, switch encodings or sign them.
- **Bound to the query**: if the client changes \`sort\` or filters, an old cursor is meaningless. Include the sort in the cursor and reject a mismatch with 400.
- **Validated**: decoding user input can fail; return 400, never 500. Sign or encrypt cursors (HMAC) if their contents must not be tampered with.
- **Trade-offs**: no "jump to page N", and no cheap total. Fine for infinite scroll, sync and exports.`,
    },
    {
      title: "Stable ordering and the tiebreaker",
      body: `Any pagination (offset or keyset) requires a **deterministic total order**. \`ORDER BY created_at\` alone is not deterministic when two rows have the same timestamp: the database may return them in a different order on each query, so a row can land on both pages or on neither.

Always append a unique column, usually the primary key: \`ORDER BY created_at DESC, id DESC\`. For keyset pagination the cursor must contain **every** column of the sort key, and the \`WHERE\` clause must compare them as a tuple (PostgreSQL supports row comparison \`(a, b) < ($1, $2)\`). With mixed directions (\`price ASC, id DESC\`) row comparison does not work; expand it: \`price > $1 OR (price = $1 AND id < $2)\`.`,
    },
    {
      title: "Link headers and response metadata",
      body: `RFC 8288 (Web Linking) defines the \`Link\` header, used by the GitHub REST API among others:

\`\`\`text
Link: <https://api.example.com/orders?limit=20&cursor=eyJ...>; rel="next",
      <https://api.example.com/orders?limit=20>; rel="first"
\`\`\`

Registered relation types include \`next\`, \`prev\`, \`first\` and \`last\`. Many APIs **also** (or instead) include links in the body, since browsers and some clients find JSON easier to read than parsing headers:

\`\`\`json
{ "data": [...], "next_cursor": "eyJ...", "has_more": true }
\`\`\`

Either way, give **absolute URLs** that preserve the client's filters, so clients can follow \`next\` blindly until it disappears.`,
    },
    {
      title: "Totals and page-size limits",
      body: `**Total counts** look free but are not: \`SELECT count(*)\` on a large filtered table in PostgreSQL scans every matching row (MVCC means no stored row count). Options:

- Omit totals for cursor pagination and return \`has_more\` instead.
- Make totals opt-in (\`?include=total\`) or return an estimate from \`pg_class.reltuples\` / \`EXPLAIN\`.
- Cap counting (\`count up to 10,000\` then report "10,000+").

**Page size**: accept a \`limit\` parameter, apply a sensible **default** (20 to 50) and clamp it to a **maximum** (100 to 1000). Either clamp silently and report the effective limit, or reject over-limit values with 400; document which.`,
    },
  ],

  syntax: {
    body: "Typical request/response pair for cursor pagination with both a Link header and body metadata.",
    code: {
      language: "text",
      code: `GET /v1/orders?status=paid&limit=2 HTTP/1.1

HTTP/1.1 200 OK
Content-Type: application/json
Link: <https://api.example.com/v1/orders?status=paid&limit=2&cursor=eyJpZCI6OTk3fQ>; rel="next"

{
  "data": [ { "id": 999, ... }, { "id": 997, ... } ],
  "has_more": true,
  "next_cursor": "eyJpZCI6OTk3fQ"
}`,
    },
  },

  examples: [
    {
      id: "offset-drift",
      title: "Offset pagination duplicates items when rows are inserted",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let posts = [5, 4, 3, 2, 1].map((id) => ({ id })); // newest first

function pageByOffset(offset, limit) {
  return posts.slice(offset, offset + limit).map((p) => p.id);
}

const page1 = pageByOffset(0, 2);
console.log("page 1:", page1);

// Someone publishes a new post before the client asks for page 2
posts = [{ id: 6 }, ...posts];

const page2 = pageByOffset(2, 2);
console.log("page 2:", page2);
console.log("duplicate:", page1.filter((id) => page2.includes(id)));`,
      expectedOutput: `page 1: [ 5, 4 ]
page 2: [ 4, 3 ]
duplicate: [ 4 ]`,
      explanation: "The insert shifted every item down by one position, so offset 2 now points at post 4, which the client already saw. A deletion would have the opposite effect and silently skip an item. Cursor pagination avoids this because it continues *after a key*, not after a count.",
    },
    {
      id: "cursor-encode",
      title: "Opaque cursors with base64url",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function encodeCursor(obj) {
  return btoa(JSON.stringify(obj)).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
}

function decodeCursor(cursor) {
  try {
    const b64 = cursor.replace(/-/g, "+").replace(/_/g, "/");
    const obj = JSON.parse(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)));
    if (typeof obj.id !== "number" || typeof obj.c !== "string") throw new Error("shape");
    return obj;
  } catch {
    return null; // caller turns this into 400 Bad Request
  }
}

const cursor = encodeCursor({ c: "2026-11-02T10:00:00Z", id: 981 });
console.log(cursor);
console.log(decodeCursor(cursor));
console.log(decodeCursor("not-a-cursor"));`,
      expectedOutput: `eyJjIjoiMjAyNi0xMS0wMlQxMDowMDowMFoiLCJpZCI6OTgxfQ
{ c: '2026-11-02T10:00:00Z', id: 981 }
null`,
      explanation: "base64url (RFC 4648 section 5) replaces `+` and `/` and drops padding so the cursor is safe in a URL without percent-encoding. Decoding is wrapped in try/catch and validates the shape, because a cursor is user input: a garbled cursor must become a 400, not a crash. Note that base64 is encoding, not security; sign the cursor if clients must not forge it.",
    },
    {
      id: "keyset-pagination",
      title: "Keyset pagination with a tiebreaker",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const orders = [
  { id: 1, createdAt: "2026-11-01" },
  { id: 2, createdAt: "2026-11-02" },
  { id: 3, createdAt: "2026-11-02" },
  { id: 4, createdAt: "2026-11-02" },
  { id: 5, createdAt: "2026-11-03" },
];

// ORDER BY createdAt DESC, id DESC
const byNewest = (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id;

// (createdAt, id) < (c.createdAt, c.id) in descending order means "comes after"
const isAfter = (row, c) => row.createdAt < c.createdAt || (row.createdAt === c.createdAt && row.id < c.id);

function listOrders({ limit, after }) {
  const rows = orders
    .filter((r) => !after || isAfter(r, after))
    .sort(byNewest)
    .slice(0, limit + 1); // fetch one extra
  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit);
  const last = data[data.length - 1];
  return { data: data.map((r) => r.id), hasMore, next: hasMore ? { createdAt: last.createdAt, id: last.id } : null };
}

let page = listOrders({ limit: 2 });
console.log(page.data, page.hasMore);
orders.push({ id: 6, createdAt: "2026-11-04" }); // concurrent insert at the top
while (page.next) {
  page = listOrders({ limit: 2, after: page.next });
  console.log(page.data, page.hasMore);
}`,
      expectedOutput: `[ 5, 4 ] true
[ 3, 2 ] true
[ 1 ] false`,
      explanation: "Three orders share `2026-11-02`; the `id` tiebreaker gives them a strict order so none is skipped or repeated across the page boundary. The concurrent insert of order 6 does not disturb later pages because each page continues after a key. Fetching `limit + 1` rows reveals whether another page exists without a count query.",
    },
    {
      id: "link-header",
      title: "Building an RFC 8288 Link header",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function linkHeader(baseUrl, query, links) {
  return Object.entries(links)
    .filter(([, cursor]) => cursor !== undefined)
    .map(([rel, cursor]) => {
      const params = new URLSearchParams(query);
      if (cursor) params.set("cursor", cursor); else params.delete("cursor");
      return "<" + baseUrl + "?" + params.toString() + '>; rel="' + rel + '"';
    })
    .join(", ");
}

console.log(linkHeader("https://api.example.com/v1/orders", { status: "paid", limit: "20", cursor: "abc" }, {
  first: null,
  next: "eyJpZCI6OTk3fQ",
  prev: undefined,
}));`,
      expectedOutput: `<https://api.example.com/v1/orders?status=paid&limit=20>; rel="first", <https://api.example.com/v1/orders?status=paid&limit=20&cursor=eyJpZCI6OTk3fQ>; rel="next"`,
      explanation: "Each link preserves the client's filters (`status`, `limit`) and only swaps the cursor. Relations that do not apply (no previous page) are omitted entirely, so clients can loop on `rel=\"next\"` until it disappears.",
    },
    {
      id: "keyset-sql",
      title: "Real world: keyset pagination in PostgreSQL 17",
      level: "real-world",
      language: "sql",
      code: `-- Composite index that matches the sort order
CREATE INDEX orders_created_id_idx ON orders (created_at DESC, id DESC);

-- First page
SELECT id, customer_id, total, created_at
FROM orders
WHERE status = 'paid'
ORDER BY created_at DESC, id DESC
LIMIT 21;

-- Next page: $1, $2 come from the decoded cursor
SELECT id, customer_id, total, created_at
FROM orders
WHERE status = 'paid'
  AND (created_at, id) < ($1, $2)
ORDER BY created_at DESC, id DESC
LIMIT 21;`,
      explanation: "The row-value comparison `(created_at, id) < ($1, $2)` lets PostgreSQL use the composite index to seek directly to the cursor position (an Index Scan with an index condition), so page cost does not grow with depth. `LIMIT 21` for a page of 20 tells you whether `has_more` is true. If filters are selective, consider a composite index that starts with the filter column (`status, created_at, id`).",
    },
  ],

  internals: `\`OFFSET n\` is executed by the database as "produce rows in order and throw away the first n". Even with a perfect index, PostgreSQL walks n index entries (and usually heap tuples to check visibility) before returning anything, so response time grows linearly with page depth, and bots crawling deep pages can load a database heavily.

Keyset pagination turns the position into an **index range condition**. A B-tree index on \`(created_at DESC, id DESC)\` lets the planner descend the tree to the cursor's key in O(log n) and read exactly \`limit + 1\` entries.

Consistency: keyset pages are stable with respect to rows **before** the cursor; rows inserted after the cursor position in sort order (for example a new order when paging newest-first) simply do not appear in later pages, which is usually what a client wants. Neither strategy gives a snapshot of the whole collection; if you need one (exports), page within a single repeatable-read transaction or use an \`updated_since\` sync token.

Cursor size matters: cursors end up in URLs, logs and \`Link\` headers. Keep them to the minimum key values, not whole rows.`,

  mistakes: [
    {
      title: "Ordering by a non-unique column",
      explanation: "Without a unique tiebreaker, rows with equal sort values can appear on two pages or none, in both offset and keyset pagination.",
      wrong: { language: "sql", code: `SELECT * FROM orders ORDER BY created_at DESC LIMIT 20 OFFSET 20;` },
      right: { language: "sql", code: `SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 20 OFFSET 20;` },
    },
    {
      title: "No maximum page size",
      explanation: "If `limit` is passed straight to SQL, a client (or attacker) can request `limit=10000000` and exhaust memory. Always clamp to a documented maximum.",
      wrong: { language: "javascript", code: `const limit = Number(req.query.limit) || 20;` },
      right: { language: "javascript", code: `const requested = Number.parseInt(req.query.limit ?? "20", 10);
if (!Number.isInteger(requested) || requested < 1) return badRequest("limit must be a positive integer");
const limit = Math.min(requested, 100);` },
    },
    {
      title: "Exposing raw database offsets or ids as the cursor contract",
      explanation: "If clients build cursors themselves (`?after_id=981`), you can never change the sort key or encoding without breaking them. Return opaque cursors and document them as strings.",
    },
    {
      title: "Crashing on malformed cursors",
      explanation: "`JSON.parse(atob(cursor))` throws on garbage input; unhandled, it becomes a 500 and noisy alerts. Validate and return 400 with a problem-details body.",
    },
  ],

  bestPractices: [
    "Paginate every collection endpoint from day one; adding it later is a breaking change.",
    "Use cursor (keyset) pagination for large, append-heavy or public collections; offset/page for small admin lists that need page numbers.",
    "Always sort by a deterministic key ending in a unique column, and index that exact key.",
    "Make cursors opaque (base64url JSON, optionally HMAC-signed), bound to the sort and filters, and return 400 for invalid ones.",
    "Apply a default `limit` and clamp to a documented maximum.",
    "Return navigation links (`Link` header and/or `next` in the body) that preserve the client's query parameters.",
    "Treat total counts as optional or estimated on large tables.",
  ],

  interview: [
    {
      question: "Why does offset pagination get slower for deep pages, and how does keyset pagination fix it?",
      answer: "`OFFSET n` forces the database to read and discard n rows before returning results, so cost is linear in n. Keyset pagination replaces the offset with a range condition on indexed sort keys (`WHERE (created_at, id) < ($1, $2)`), letting the B-tree seek directly to the position: every page costs about the same.",
      level: "intermediate",
    },
    {
      question: "What goes into a pagination cursor and why should it be opaque?",
      answer: "The values of every sort-key column of the last returned item (including a unique tiebreaker), and ideally the sort/filter it belongs to. Opaque (base64url, possibly signed) means clients treat it as a token, so the server can change sort keys, encodings or add fields without breaking clients, and can validate tampering.",
      level: "intermediate",
    },
    {
      question: "A product owner wants infinite scroll on a feed with 50 million rows plus a total count. What do you propose?",
      answer: "Keyset pagination with `has_more` for the scroll itself. For the count, explain that an exact `count(*)` over 50 million filtered rows is expensive on every request; offer an estimate (from planner statistics), a cached count refreshed periodically, or a capped count (\"10,000+\").",
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "clamp-limit-exercise",
      kind: "code",
      language: "javascript",
      title: "Parse and clamp the page size",
      difficulty: "easy",
      prompt: `Implement \`parseLimit(raw)\` where \`raw\` is the query-string value (a string or \`undefined\`).

- Missing → default \`20\`.
- Not a whole number, or less than 1 → return \`{ error: "limit must be a positive integer" }\`.
- Greater than 100 → clamp to \`100\`.
- Return \`{ limit }\` on success.`,
      requirements: ["Default to 20", "Reject non-integers, zero and negatives", "Clamp to 100"],
      starter: `function parseLimit(raw) {
  return { limit: Number(raw) };
}`,
      solution: `function parseLimit(raw) {
  if (raw === undefined || raw === "") return { limit: 20 };
  if (!/^\\d+$/.test(raw)) return { error: "limit must be a positive integer" };
  const n = Number(raw);
  if (n < 1) return { error: "limit must be a positive integer" };
  return { limit: Math.min(n, 100) };
}`,
      tests: [
        { description: "default", call: `parseLimit(undefined)`, expected: { limit: 20 } },
        { description: "valid", call: `parseLimit("50")`, expected: { limit: 50 } },
        { description: "clamped", call: `parseLimit("5000")`, expected: { limit: 100 } },
        { description: "zero rejected", call: `parseLimit("0")`, expected: { error: "limit must be a positive integer" } },
        { description: "decimal rejected", call: `parseLimit("2.5")`, expected: { error: "limit must be a positive integer" }, hidden: true },
        { description: "text rejected", call: `parseLimit("abc")`, expected: { error: "limit must be a positive integer" }, hidden: true },
      ],
      hints: [
        "Check for the missing case first, then validate the format.",
        "A regular expression like `/^\\d+$/` accepts only digit strings; then compare with 1 and 100.",
      ],
      explanation: "Query parameters are strings. Validating the format strictly (instead of `Number(raw) || 20`) means `limit=abc` gets a clear 400 rather than silently becoming the default, and clamping protects the server.",
    },
    {
      id: "keyset-exercise",
      kind: "code",
      language: "javascript",
      title: "Implement keyset pagination with opaque cursors",
      difficulty: "hard",
      prompt: `Implement \`listPage(items, { limit, cursor })\`.

- \`items\` is an array of \`{ id: number, score: number }\` in any order.
- Order by **score descending, then id ascending** (tiebreaker).
- \`cursor\` is either \`undefined\` or a string returned by a previous call. Use \`btoa(JSON.stringify({ score, id }))\` to encode the last item of the page.
- Return \`{ ids, nextCursor }\` where \`ids\` are the ids on this page and \`nextCursor\` is \`null\` when there are no more items.
- If the cursor cannot be decoded, return \`{ error: "invalid cursor" }\`.`,
      requirements: [
        "Stable order: score desc, id asc",
        "Items after the cursor only (no duplicates, no gaps)",
        "nextCursor null on the last page",
        "Invalid cursor returns an error object instead of throwing",
      ],
      starter: `function listPage(items, { limit, cursor }) {
  const start = cursor ? Number(cursor) : 0;
  const ids = items.slice(start, start + limit).map((i) => i.id);
  return { ids, nextCursor: null };
}`,
      solution: `function listPage(items, { limit, cursor }) {
  let after = null;
  if (cursor !== undefined) {
    try {
      after = JSON.parse(atob(cursor));
      if (typeof after.score !== "number" || typeof after.id !== "number") throw new Error("bad");
    } catch {
      return { error: "invalid cursor" };
    }
  }
  const sorted = [...items].sort((a, b) => b.score - a.score || a.id - b.id);
  const rest = after
    ? sorted.filter((i) => i.score < after.score || (i.score === after.score && i.id > after.id))
    : sorted;
  const page = rest.slice(0, limit);
  const hasMore = rest.length > limit;
  const last = page[page.length - 1];
  return {
    ids: page.map((i) => i.id),
    nextCursor: hasMore ? btoa(JSON.stringify({ score: last.score, id: last.id })) : null,
  };
}`,
      tests: [
        {
          description: "walks all pages without gaps or duplicates",
          call: `(() => { const items = [{id:1,score:5},{id:2,score:9},{id:3,score:5},{id:4,score:7},{id:5,score:5}]; const out = []; let c; do { const p = listPage(items, { limit: 2, cursor: c }); out.push(p.ids); c = p.nextCursor ?? undefined; } while (c); return out; })()`,
          expected: [[2, 4], [1, 3], [5]],
        },
        {
          description: "last page has null cursor",
          call: `listPage([{id:1,score:1}], { limit: 5 }).nextCursor`,
          expected: null,
        },
        {
          description: "invalid cursor",
          call: `listPage([{id:1,score:1}], { limit: 5, cursor: "%%%" })`,
          expected: { error: "invalid cursor" },
        },
        {
          description: "stable when an item is inserted before the cursor",
          call: `(() => { const items = [{id:1,score:3},{id:2,score:2},{id:3,score:1}]; const p1 = listPage(items, { limit: 1 }); items.push({id:9,score:10}); return listPage(items, { limit: 5, cursor: p1.nextCursor }).ids; })()`,
          expected: [2, 3],
          hidden: true,
        },
      ],
      hints: [
        "Sort a copy of the array with a comparator that first compares score (descending) and then id (ascending).",
        "An item comes after the cursor if its score is lower, or the score is equal and the id is higher.",
        "Take `limit` items from the remaining list; there is a next page if the remaining list is longer than `limit`. Wrap `atob`/`JSON.parse` in try/catch.",
      ],
      explanation: "The cursor stores the full sort key of the last item, and the filter reproduces the SQL row comparison for a mixed-direction sort. Because the position is a key rather than a count, inserting a higher-scoring item does not shift later pages.",
    },
  ],

  quiz: [
    {
      id: "pg-drift",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A client pages through `GET /events?offset=…&limit=50` (newest first) while new events arrive every second. What will it observe?",
      options: ["Nothing unusual", "Items from the previous page repeated at the top of the next page", "Items missing because new ones are skipped", "A 409 Conflict"],
      answer: 1,
      explanation: "New items at the top shift everything down, so the next offset starts inside already-seen items. Keyset pagination avoids this.",
    },
    {
      id: "pg-tiebreaker",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Users report that some orders never appear when paging. The query is `ORDER BY created_at DESC LIMIT 20` with a cursor on `created_at`. What is the most likely cause?",
      options: ["The limit is too small", "Several orders share a `created_at` value, and without a unique tiebreaker they fall between pages", "PostgreSQL does not support DESC", "The cursor is base64-encoded"],
      answer: 1,
      explanation: "With `WHERE created_at < $cursor`, rows equal to the cursor's timestamp that did not fit on the previous page are skipped. Add `id` to the sort key and the cursor.",
    },
    {
      id: "pg-link",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the RFC 8288 header: `Link: <https://api.example.com/items?cursor=abc>; rel=\"____\"` to point to the following page.",
      accepted: ["next"],
      explanation: "`next` is the registered relation type for the following page; `prev`, `first` and `last` are the others commonly used.",
    },
    {
      id: "pg-count",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In PostgreSQL, `SELECT count(*)` on a large table is O(1) because the table stores its row count.",
      answer: false,
      explanation: "Because of MVCC, PostgreSQL must check visibility, so `count(*)` scans the table or an index. Use estimates or omit totals for large collections.",
    },
    {
      id: "pg-multi",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are advantages of cursor (keyset) pagination over offset pagination?",
      options: ["Constant cost per page with a suitable index", "Easy jump to an arbitrary page number", "Stable under concurrent inserts", "Free total counts"],
      answers: [0, 2],
      optionNotes: [null, "That is an advantage of offset pagination.", null, "Neither strategy gives free totals."],
      explanation: "Keyset pagination seeks via an index and continues after a key, but cannot jump to page N and does not provide totals.",
    },
  ],

  recap: [
    "Every collection endpoint must be paginated with a default and maximum page size.",
    "Offset/page pagination is simple and supports page numbers but is O(offset) and drifts under writes.",
    "Keyset (cursor) pagination continues after the last item's sort key; it is fast at any depth and stable.",
    "Sort keys must end in a unique tiebreaker; cursors must contain every sort-key column and be opaque.",
    "Expose navigation via `Link` headers (RFC 8288) and/or `next` links in the body; treat totals as optional.",
  ],

  flashcards: [
    { id: "fc-pg-1", kind: "concept", front: "Why is `OFFSET 1000000` slow?", back: "The database still reads and discards a million rows before returning the page." },
    { id: "fc-pg-2", kind: "definition", front: "Keyset pagination", back: "Fetching the next page with `WHERE (sort keys) < (last item's keys)` instead of an offset, using an index on the sort keys." },
    { id: "fc-pg-3", kind: "mistake", front: "Why add `id` to `ORDER BY created_at`?", back: "As a unique tiebreaker; otherwise rows with equal timestamps can be duplicated or skipped across pages." },
    { id: "fc-pg-4", kind: "syntax", front: "Link header for the next page", back: "`Link: <https://api.example.com/items?cursor=abc>; rel=\"next\"`" },
    { id: "fc-pg-5", kind: "interview", front: "How do you know there is a next page without counting?", back: "Fetch `limit + 1` rows; if you got the extra row, `has_more` is true." },
  ],

  references: [
    { label: "RFC 8288: Web Linking", url: "https://www.rfc-editor.org/rfc/rfc8288" },
    { label: "PostgreSQL: LIMIT and OFFSET", url: "https://www.postgresql.org/docs/17/queries-limit.html" },
    { label: "PostgreSQL: Row constructor comparison", url: "https://www.postgresql.org/docs/17/functions-comparisons.html#ROW-WISE-COMPARISON" },
    { label: "GitHub REST API: Using pagination", url: "https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api" },
    { label: "RFC 4648: base64url encoding", url: "https://www.rfc-editor.org/rfc/rfc4648#section-5" },
  ],
};

export default pagination;
