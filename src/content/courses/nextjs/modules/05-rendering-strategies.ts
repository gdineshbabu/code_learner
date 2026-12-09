import type { Module } from "@/types/content";
import ssrSsgIsrCsr from "../lessons/rendering-strategies/ssr-ssg-isr-csr";
import prerenderingAndPpr from "../lessons/rendering-strategies/prerendering-and-ppr";
import streamingAndSuspense from "../lessons/rendering-strategies/streaming-and-suspense";

const renderingStrategies: Module = {
  slug: "rendering-strategies",
  title: "Rendering Strategies: SSR, SSG, ISR, CSR and Streaming",
  level: "advanced",
  introduction: `Where and when HTML is produced decides how fast, fresh and expensive every page is. This module starts from the classic vocabulary (SSR, SSG, ISR, CSR), then shows how Next.js 16 replaces per-page choices with **per-component** ones: Cache Components builds a prerendered static shell for every route, request-time parts become dynamic holes, and streaming with Suspense delivers those holes in the same response. Previous-model and Pages Router behaviour is labelled throughout so you can work on older codebases too.`,
  objectives: [
    "Compare SSR, SSG, ISR and CSR on TTFB, freshness, cost and SEO",
    "Map each strategy onto App Router APIs and away from legacy Pages Router data functions",
    "Explain what Cache Components prerenders into the static shell and what becomes a dynamic hole",
    "Handle runtime APIs, uncached I/O and non-deterministic values correctly",
    "Design Suspense boundaries for granular streaming and understand the HTTP contract",
  ],
  lessons: [ssrSsgIsrCsr, prerenderingAndPpr, streamingAndSuspense],
  quiz: [
    {
      id: "m5-isr",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statement best describes ISR?",
      options: [
        "HTML is rendered in the browser after hydration",
        "HTML is served from cache and regenerated in the background after a window or on demand",
        "HTML is rendered on every request and never cached",
        "HTML is generated once per deploy and can never change",
      ],
      answer: 1,
      explanation: "ISR is static generation that updates itself with stale-while-revalidate semantics, triggered by time (`cacheLife`) or on demand (`revalidateTag`, `updateTag`, `revalidatePath`).",
    },
    {
      id: "m5-cookies-route",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With Cache Components enabled, reading `cookies()` inside one Suspense-wrapped component makes the entire route render at request time.",
      answer: false,
      explanation: "Only that component becomes a dynamic hole. The rest of the route stays in the prerendered static shell. Whole-route dynamic rendering was the previous model's behaviour.",
    },
    {
      id: "m5-random",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A component renders `Math.random()` with Cache Components enabled and the dev overlay shows `blocking-prerender-random`. Which fixes are valid?",
      options: [
        "Add `export const dynamic = \"force-dynamic\"`",
        "`await connection()` before computing it and wrap the component in `<Suspense>`, or compute it inside `use cache`",
        "Move the component to the Pages Router",
        "Wrap only the `Math.random()` call in try/catch",
      ],
      answer: 1,
      optionNotes: ["Segment `dynamic` is removed with Cache Components.", null, "Not a fix; the App Router has explicit APIs for this.", "Nothing is thrown that you should catch; Next.js needs you to declare intent."],
      explanation: "Choose per-request (`connection()` + Suspense) or shared (`use cache`).",
    },
    {
      id: "m5-stream-status",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An SEO team needs unknown blog slugs to return a real 404 status. Where should the existence check go?",
      options: [
        "Inside a deeply nested component behind `<Suspense>`",
        "At the top of the page before any boundary suspends (or in proxy)",
        "In a Client Component's `useEffect`",
        "In `loading.tsx`",
      ],
      answer: 1,
      explanation: "Once streaming starts the 200 status is committed. Deciding before the first chunk (or in proxy) allows a real 404.",
    },
    {
      id: "m5-match",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are Pages Router (legacy) APIs that do not work in the `app/` directory? (Select all that apply)",
      options: ["getStaticProps", "generateStaticParams", "getServerSideProps", "getStaticPaths", "cacheLife"],
      answers: [0, 2, 3],
      explanation: "`generateStaticParams` and `cacheLife` are App Router APIs. The `get*Props`/`getStaticPaths` functions belong to the Pages Router.",
    },
    {
      id: "m5-shell-text",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "What is the prerendered part of a route called, containing static content, cached content and Suspense fallbacks? (two words)",
      accepted: ["static shell", "the static shell"],
      explanation: "The static shell is served instantly (from a CDN) while dynamic holes stream in.",
    },
  ],
  assignment: {
    title: "Rebuild a product page with a static shell and streamed holes",
    brief: "Build (or refactor) a product detail route in a Next.js 16 app with `cacheComponents` and `partialPrefetching` enabled. The page must combine static, cached, streamed and client-rendered parts and return correct status codes.",
    requirements: [
      "`app/products/[id]/page.tsx` uses `generateStaticParams` for at least 10 products and handles unknown ids via the App Shell",
      "Product data is fetched in a `use cache` function with an explicit `cacheLife` and a per-product `cacheTag`",
      "A personalised section (e.g. price or recently viewed) reads `cookies()` inside its own `<Suspense>` boundary",
      "Reviews stream in a separate sibling boundary with a skeleton that matches their final size",
      "A live stock indicator is a Client Component that polls an API (CSR)",
      "Unknown product ids return a real 404 status",
    ],
    acceptanceCriteria: [
      "`next build` reports the route as partially prerendered and shows no blocking-route errors",
      "`curl -N` shows the shell first and the reviews chunk later",
      "`curl -I` on an unknown id returns 404",
      "Changing a cookie changes only the personalised section; the rest of the HTML is identical across users",
    ],
    stretchGoals: [
      "Add an admin Server Action that calls `updateTag` for a product and observe the refreshed page",
      "Measure LCP and CLS before and after with Lighthouse and record the difference",
    ],
  },
  summary: [
    "SSG, SSR, ISR and CSR differ in when and where HTML is produced; each trades TTFB, freshness and cost.",
    "In the App Router the strategy follows from the APIs you use, and can differ per component.",
    "Cache Components prerenders a static shell; runtime APIs and uncached I/O become Suspense-wrapped dynamic holes.",
    "Unknown dynamic params get the App Shell and are upgraded in the background, the modern form of ISR.",
    "Streaming delivers holes as independent chunks; status and headers are fixed once streaming begins.",
  ],
};

export default renderingStrategies;
