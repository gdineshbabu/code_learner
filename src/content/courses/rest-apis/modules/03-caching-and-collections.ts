import type { Module } from "@/types/content";
import httpCaching from "../lessons/caching-and-collections/http-caching";
import conditionalRequestsAndEtags from "../lessons/caching-and-collections/conditional-requests-and-etags";
import pagination from "../lessons/caching-and-collections/pagination";
import filteringSortingAndFieldSelection from "../lessons/caching-and-collections/filtering-sorting-and-field-selection";

const mod: Module = {
  slug: "caching-and-collections",
  title: "Caching and Collections",
  level: "intermediate",
  introduction: "Read-heavy endpoints dominate most APIs, and collection endpoints are where they hurt the most. This module makes reads cheap and predictable: HTTP caching with `Cache-Control` and `Vary` (RFC 9111), validators and conditional requests with ETags for 304 revalidation and lost-update protection, pagination strategies from offset to keyset cursors, and a safe, validated convention for filtering, sorting, search and sparse fieldsets.",
  objectives: [
    "Choose correct `Cache-Control` and `Vary` headers for public, per-user and sensitive responses",
    "Implement ETag-based revalidation (304) and optimistic concurrency (If-Match, 412, 428)",
    "Paginate collections with offset or keyset cursors, stable ordering, Link headers and page-size limits",
    "Design and validate filtering, sorting, search and field-selection parameters and translate them into parameterised SQL",
  ],
  lessons: [httpCaching, conditionalRequestsAndEtags, pagination, filteringSortingAndFieldSelection],
  quiz: [
    {
      id: "m3-private-data",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`GET /me/orders` is served through a CDN. Which header combination is the safest correct choice?",
      options: ["`Cache-Control: public, max-age=300`", "`Cache-Control: private, no-cache` with an `ETag`", "`Cache-Control: s-maxage=60` with `Vary: Authorization`", "No header at all"],
      answer: 1,
      optionNotes: ["Shared caches may store and serve it to other users.", null, "`Vary` is not a privacy control and `s-maxage` explicitly invites shared caching.", "Caches may then apply heuristic freshness."],
      explanation: "`private` keeps it out of shared caches, `no-cache` forces revalidation, and the ETag makes revalidation cheap with 304.",
    },
    {
      id: "m3-304-vs-412",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about conditional requests are true?",
      options: [
        "`If-None-Match` on GET returns 304 when the tag matches",
        "`If-Match` uses weak comparison",
        "A failed `If-Match` on PUT returns 412",
        "428 tells the client a precondition header is required",
      ],
      answers: [0, 2, 3],
      optionNotes: [null, "`If-Match` uses strong comparison; weak tags never match.", null, null],
      explanation: "Reads revalidate with `If-None-Match` (weak comparison, 304); writes are guarded by `If-Match` (strong comparison, 412), and 428 enforces that guards are sent.",
    },
    {
      id: "m3-deep-pages",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Page 5,000 of `GET /logs?page=5000&per_page=50` takes 8 seconds while page 1 takes 20 ms. What is the best fix?",
      options: ["Increase per_page to 500", "Switch to keyset (cursor) pagination on an indexed sort key", "Add `Cache-Control: no-store`", "Return the total count"],
      answer: 1,
      explanation: "`OFFSET 249950` reads and discards rows. Keyset pagination seeks directly via the index, so each page costs the same.",
    },
    {
      id: "m3-sort-injection",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Binding the sort column as a query parameter (`ORDER BY $1`) is a safe way to support `?sort=name`.",
      answer: false,
      explanation: "Parameters are values, so `ORDER BY $1` sorts by a constant and does nothing useful. Identifiers must come from an allowlist map.",
    },
    {
      id: "m3-link-header",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "A response has `Link: <https://api.example.com/items?cursor=Yz>; rel=\"next\"`. What should a client do to fetch all items?",
      options: ["Increment a page counter", "Follow the `next` URL until a response no longer contains a `next` link", "Decode the cursor and add 1", "Request `?cursor=*`"],
      answer: 1,
      explanation: "Cursors are opaque; clients follow `next` links blindly until they disappear.",
    },
    {
      id: "m3-tiebreaker",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the deterministic sort for keyset pagination: `ORDER BY created_at DESC, ____ DESC` (the column that serves as a unique tiebreaker in most tables).",
      accepted: ["id"],
      explanation: "Appending the primary key gives a total order so no row is duplicated or skipped across pages.",
    },
  ],
  assignment: {
    title: "A cacheable, paginated product catalogue",
    brief: "Build the read side of a product catalogue API as plain JavaScript handler functions (or in Express 5/NestJS 11 if you prefer). Handlers receive `{ params, query, headers }` and return `{ status, headers, body }`. Back them with an in-memory array of at least 50 products, each with `id`, `name`, `category`, `priceCents`, `rating`, `createdAt`, `version` and an internal `costCents` field that must never be exposed.",
    requirements: [
      "`GET /products` supports `category`, `price[gte]`, `price[lte]`, `q`, `sort` (allowlisted fields, `-` for descending), `fields` and `limit` (default 20, max 100), and rejects unknown or malformed parameters with a 400 problem-details body",
      "`GET /products` uses keyset pagination with an opaque base64url cursor bound to the sort, returns `has_more` and a `Link` header with `rel=\"next\"` that preserves the filters",
      "`GET /products/:id` returns a strong version-based `ETag`, `Cache-Control: public, max-age=60, s-maxage=300`, and answers `If-None-Match` with 304",
      "`PATCH /products/:id` requires `If-Match` (428 if missing, 412 if stale), bumps `version` and returns the new `ETag`",
      "Every list response sets an explicit `Cache-Control` and the internal `costCents` field cannot be filtered, sorted or selected",
    ],
    acceptanceCriteria: [
      "Paging through all products with any allowed sort visits every product exactly once, even if new products are inserted between page requests",
      "`?catgory=shoes`, `?sort=costCents` and `?fields=costCents` each return 400 naming the bad parameter",
      "A GET repeated with the returned ETag yields 304 with no body; after a successful PATCH the same ETag yields 200",
      "Two PATCH requests sent with the same original ETag result in exactly one 200 and one 412",
      "A tampered cursor returns 400, never a crash",
    ],
    stretchGoals: [
      "Sign cursors with an HMAC so clients cannot forge them",
      "Add an ETag to the collection response computed from the ids and versions on the page",
      "Add `stale-while-revalidate` and write a tiny in-memory shared cache in front of the handlers to measure the hit ratio",
    ],
  },
  summary: [
    "`Cache-Control` decides who may store a response (`public`, `private`, `no-store`) and for how long (`max-age`, `s-maxage`); `Vary` extends the cache key.",
    "ETags enable cheap 304 revalidation (`If-None-Match`) and lost-update protection (`If-Match` → 412, missing → 428).",
    "Offset pagination is simple but slow at depth and unstable under writes; keyset cursors with a unique tiebreaker scale and stay consistent.",
    "Filtering, sorting, search and sparse fieldsets are query-string conventions that must be allowlisted, validated (400 on errors) and translated into parameterised SQL.",
  ],
};

export default mod;
