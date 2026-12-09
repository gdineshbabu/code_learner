import type { Module } from "@/types/content";
import pagesLayoutsNavigation from "../lessons/routing/pages-layouts-navigation";
import dynamicRoutes from "../lessons/routing/dynamic-routes";
import advancedRouting from "../lessons/routing/route-groups-parallel-intercepting";

const routing: Module = {
  slug: "routing",
  title: "Routing: Layouts, Dynamic Segments and Advanced Patterns",
  level: "intermediate",
  introduction: `Routing is where the App Router differs most from client-side React. In this module you build routes from pages and nested layouts and learn exactly what persists during navigation, model families of URLs with dynamic and catch-all segments (and prerender them with generateStaticParams), and then use route groups, parallel routes and intercepting routes to build multi-panel dashboards and modals that have their own shareable URLs.`,
  objectives: [
    "Compose routes from nested layouts, templates and pages and predict what persists across navigation",
    "Navigate with Link, useRouter and redirect and keep UI state in the URL",
    "Model URLs with dynamic, catch-all and optional catch-all segments and read params correctly in v16",
    "Prerender dynamic routes with generateStaticParams and reason about route priority",
    "Use route groups, parallel routes (with default.tsx) and intercepting routes for advanced layouts",
  ],
  lessons: [pagesLayoutsNavigation, dynamicRoutes, advancedRouting],
  quiz: [
    {
      id: "m2-layout-state",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A video player lives in `app/(app)/layout.tsx`. Users complain playback restarts when they click a `<Link>` to another page in the same group. Which change most likely caused it?",
      options: ["The player was moved from layout.tsx into template.tsx", "The links were switched from <a> to <Link>", "generateStaticParams was added", "A loading.tsx was added"],
      answer: 0,
      optionNotes: [null, "<Link> preserves shared layouts; <a> would reload the page.", "Prerendering does not remount layouts.", "loading.tsx wraps the page, not the layout."],
      explanation: "Templates remount on every navigation between their children; layouts persist. Persistent media belongs in a layout.",
    },
    {
      id: "m2-params",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "For `app/docs/[[...slug]]/page.tsx` and the URL `/docs`, what does `await params` return?",
      options: ["{ slug: [] }", "{ slug: '' }", "{}", "null"],
      answer: 2,
      explanation: "An optional catch-all matching the bare parent has no value: `slug` is undefined.",
    },
    {
      id: "m2-priority",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`app/blog/[slug]/page.tsx` can shadow `app/blog/archive/page.tsx` for the URL `/blog/archive`.",
      answer: false,
      explanation: "Static segments always win over dynamic segments.",
    },
    {
      id: "m2-default",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After upgrading to Next.js 16 the build fails, pointing at `app/dashboard/@stats`. What is the most likely fix?",
      options: ["Rename @stats to (stats)", "Add app/dashboard/@stats/default.tsx", "Add 'use client' to the dashboard layout", "Move @stats into pages/"],
      answer: 1,
      explanation: "v16 requires `default.js` for named slots that can be unmatched. Return `null` or call `notFound()`.",
    },
    {
      id: "m2-intercept",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about intercepting routes are true? (Select all that apply)",
      options: ["They only apply to client-side (soft) navigations", "`(..)` counts file-system folders including @slots", "The target route must still exist as a full page", "They are commonly combined with parallel routes to build modals"],
      answers: [0, 2, 3],
      optionNotes: [null, "Levels are counted in route segments; slots and groups are skipped.", null, null],
      explanation: "Interception happens on soft navigation; refresh renders the real page, so it must exist. Combining with a slot gives URL-addressable modals.",
    },
    {
      id: "m2-hook",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which hook from `next/navigation` returns the current pathname in a Client Component? (name only)",
      accepted: ["usePathname", "usePathname()"],
      explanation: "`usePathname()` returns the current URL's pathname; pair it with `useSearchParams()` for the query.",
    },
  ],
  assignment: {
    title: "Photo-sharing app routing",
    brief: "Build the routing skeleton of a photo-sharing app: a marketing area and an app area with separate root layouts, a feed, user profiles, photo pages that open as modals from the feed, and a dashboard with parallel panels.",
    requirements: [
      "Two root layouts via `(marketing)` and `(app)` route groups",
      "`/feed`, `/u/[username]`, `/photo/[id]` and an optional catch-all `/help/[[...slug]]`",
      "A root `@modal` slot with `default.tsx` and an intercepting `(.)photo/[id]` page that renders the photo in a modal",
      "`/dashboard` with `@stats` and `@activity` slots, each with `loading.tsx` and `default.tsx`",
      "`generateStaticParams` prerendering the 20 most popular photos",
    ],
    acceptanceCriteria: [
      "Clicking a photo in the feed opens a modal and changes the URL; refresh shows the full photo page; Back closes the modal",
      "`next build` succeeds and lists the prerendered photo pages",
      "Navigating between dashboard sub-pages preserves the state of the panels that did not change",
      "Unknown photo ids render the not-found UI with a 404 status",
    ],
    stretchGoals: ["Add a tab bar that highlights the active dashboard panel with `useSelectedLayoutSegment`", "Store feed filters in `searchParams` and update them with `router.replace`"],
  },
  summary: [
    "Layouts nest and persist across navigation; templates remount; the root layout renders html/body.",
    "Use `<Link>`, `useRouter`, `redirect()` and URL state; prefetching makes navigations fetch only changed segments.",
    "Dynamic, catch-all and optional catch-all segments model URL families; `params` is a Promise in v15+.",
    "`generateStaticParams` prerenders known values; static > dynamic > catch-all > optional catch-all.",
    "Route groups, parallel routes (with required `default.tsx`) and intercepting routes enable advanced layouts and URL modals.",
  ],
};

export default routing;
