import type { Module } from "@/types/content";
import dataFetching from "../lessons/data-fetching-and-caching/data-fetching";
import cachingWithUseCache from "../lessons/data-fetching-and-caching/caching-with-use-cache";
import revalidationAndInvalidation from "../lessons/data-fetching-and-caching/revalidation-and-invalidation";

const dataFetchingAndCaching: Module = {
  slug: "data-fetching-and-caching",
  title: "Data Fetching, Caching and Revalidation",
  level: "advanced",
  introduction: `Fast Next.js apps fetch data on the server, close to where it is rendered, cache what is shared, and invalidate precisely when it changes. This module covers fetching patterns (parallelism, deduplication, external API integration), the explicit caching model of Next.js 16 (\`use cache\`, \`cacheLife\`, \`cacheTag\` and the layers they store into) and every way to revalidate (time-based, \`revalidateTag\`, \`updateTag\`, \`revalidatePath\`, \`refresh\`). Older defaults (Next.js 14's cached \`fetch\`, the previous segment-config model, Pages Router ISR) are called out so you can maintain existing apps.`,
  objectives: [
    "Fetch data in Server Components without waterfalls or duplicate queries",
    "Integrate external APIs securely and resiliently",
    "Cache data and UI explicitly with `use cache`, `cacheLife` and `cacheTag`",
    "Explain cache layers, cache keys and how lifetimes affect the static shell",
    "Invalidate cached data on demand with the right API for each scenario",
  ],
  lessons: [dataFetching, cachingWithUseCache, revalidationAndInvalidation],
  quiz: [
    {
      id: "m6-dedup",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A layout and a page both call `getUser(id)`, an ORM query wrapped in `React.cache`. How many database queries run per request?",
      options: ["0", "1", "2", "It depends on `cacheLife`"],
      answer: 1,
      explanation: "React.cache deduplicates calls with the same arguments within one request. Across requests nothing is shared unless you add `use cache`.",
    },
    {
      id: "m6-fetch-history",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In which Next.js version was server `fetch` cached by default?",
      options: ["Next.js 14", "Next.js 15", "Next.js 16", "All of them"],
      answer: 0,
      explanation: "Next.js 14 defaulted to `force-cache`. Next.js 15 made fetch uncached by default, and Next.js 16's Cache Components makes caching explicit with `use cache`.",
    },
    {
      id: "m6-shell",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A `use cache` function with `cacheLife(\"days\")` can be part of a route's prerendered static shell.",
      answer: true,
      explanation: "Only short lifetimes (`seconds`, `revalidate: 0`, `expire` under 5 minutes, or `stale` under 30 seconds) are excluded from prerenders.",
    },
    {
      id: "m6-webhook",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A CMS calls your Route Handler when an article is published. Which call should the handler make?",
      options: [
        "`updateTag(\"articles\")`",
        "`revalidateTag(\"articles\", \"max\")`",
        "`refresh()`",
        "`router.refresh()`",
      ],
      answer: 1,
      optionNotes: ["Only allowed in Server Actions.", null, "Only allowed in Server Actions, and does not invalidate cached data.", "A client-side router method."],
      explanation: "Route Handlers use `revalidateTag` with a profile; `'max'` gives stale-while-revalidate.",
    },
    {
      id: "m6-cookies-cache",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "What is wrong with this function?",
      code: { language: "typescript", code: `async function getCart() {\n  "use cache";\n  cacheLife("minutes");\n  const id = (await cookies()).get("cart")?.value;\n  return db.cart.findUnique({ where: { id } });\n}` },
      options: [
        "`cacheLife` must come after the query",
        "Runtime APIs like `cookies()` cannot be read inside a `use cache` scope",
        "`db` calls cannot be cached",
        "Nothing",
      ],
      answer: 1,
      explanation: "Read the cookie outside and pass the id as an argument (it becomes part of the cache key), or use `use cache: private`.",
    },
    {
      id: "m6-waterfall",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which techniques reduce request waterfalls? (Select all that apply)",
      options: ["`Promise.all` for independent requests", "Preloading with a deduplicating data function", "Awaiting each request at the top of the root layout", "Sibling Suspense boundaries around independent sections"],
      answers: [0, 1, 3],
      explanation: "Parallel starts, preloading and independent boundaries all overlap work. Awaiting everything high in the tree serialises it and blocks the whole page.",
    },
  ],
  assignment: {
    title: "Build a cached, revalidated product catalogue",
    brief: "Create a catalogue in a Next.js 16 app (Cache Components enabled) backed by a database or a JSON API. Fetch efficiently, cache shared data with explicit lifetimes and tags, and wire up on-demand revalidation from both an admin Server Action and a webhook.",
    requirements: [
      "Data functions live in `server-only` modules; ORM queries use `React.cache` or `use cache` for deduplication",
      "Independent requests on the product page run in parallel (no waterfalls)",
      "Product and category reads use `use cache` with explicit `cacheLife` and collection + item tags",
      "An admin Server Action updates a price, authorises the user and calls `updateTag` for the product",
      "A `POST /api/webhooks/catalog` Route Handler verifies a secret and calls `revalidateTag(tag, 'max')`",
      "An external API (e.g. currency rates) is called with a timeout and a retry policy, with errors mapped to a result type",
    ],
    acceptanceCriteria: [
      "`next build` shows product and category routes as prerendered or partially prerendered",
      "After the admin action, the admin immediately sees the new price",
      "After the webhook, the next visitor sees stale data once and fresh data afterwards",
      "Killing the currency API shows a graceful fallback instead of an error page or a hung request",
    ],
    stretchGoals: [
      "Move currency rates to `use cache: remote` with a Redis-backed cache handler",
      "Add a dashboard listing cache tags and the last invalidation time for each",
    ],
  },
  summary: [
    "Fetch in Server Components, in parallel, and deduplicate with fetch memoisation and `React.cache`.",
    "External APIs need server-only secrets, timeouts, retries and error mapping, ideally behind a backend-for-frontend.",
    "Caching is explicit in Next.js 16: `use cache` + `cacheLife` + `cacheTag`, stored in the shell, server, remote handler or client.",
    "Lifetimes are stale (client), revalidate (background refresh) and expire (blocking refresh).",
    "Use `updateTag` for own writes, `revalidateTag(tag, 'max')` for shared background refresh, `revalidatePath` for path-wide and `refresh()` for uncached UI.",
  ],
};

export default dataFetchingAndCaching;
