import type { Module } from "@/types/content";
import whatIsNextjs from "../lessons/foundations/what-is-nextjs";
import projectStructure from "../lessons/foundations/project-structure-app-vs-pages";

const foundations: Module = {
  slug: "foundations",
  title: "Next.js Foundations and Architecture",
  level: "beginner",
  introduction: `This module builds the mental model every later module relies on: what Next.js adds to React, how the compiler, router, React Server Components and server runtime fit together, and the exact path a request takes through redirects, Proxy, rewrites and route matching. You will then learn the project layout and special files of the App Router, and how the legacy Pages Router maps onto it so you can read and migrate older codebases.`,
  objectives: [
    "Explain what Next.js adds to React and why the App Router is built on Server Components",
    "Trace a request through the routing order and distinguish HTML loads from RSC navigations",
    "Navigate any Next.js project by its folder and file conventions",
    "Map Pages Router files and data functions to their App Router equivalents",
  ],
  lessons: [whatIsNextjs, projectStructure],
  quiz: [
    {
      id: "m1-what",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which capability does Next.js add that React alone does not provide?",
      options: ["Components", "Hooks such as useState", "File-system routing with server rendering", "JSX"],
      answer: 2,
      explanation: "Components, hooks and JSX come from React. Next.js adds routing, server rendering, caching, bundling and deployment conventions.",
    },
    {
      id: "m1-order",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which runs first for an incoming request?",
      options: ["proxy.ts", "Dynamic route matching", "next.config redirects", "afterFiles rewrites"],
      answer: 2,
      explanation: "Order: headers, redirects, Proxy, beforeFiles rewrites, filesystem, afterFiles rewrites, dynamic routes, fallback rewrites.",
    },
    {
      id: "m1-colocate",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`app/dashboard/chart.tsx` is publicly reachable at `/dashboard/chart`.",
      answer: false,
      explanation: "Only `page` and `route` files create public routes; other files are colocated and ignored by the router.",
    },
    {
      id: "m1-migrate",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "You are migrating `pages/products/[id].tsx` (uses getServerSideProps) to the App Router. Which steps are correct? (Select all that apply)",
      options: ["Create `app/products/[id]/page.tsx` as an async Server Component that fetches its data", "Keep both files so old links keep working", "Await `params` to read `id`", "Delete the pages/ file in the same change"],
      answers: [0, 2, 3],
      optionNotes: [null, "The same URL must not be defined in both routers.", null, null],
      explanation: "Server Components fetch their own data, `params` is a Promise in v15+, and a URL must exist in only one router.",
    },
    {
      id: "m1-payload",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Client-side navigations request the destination's RSC payload. What content type does it use? (format: type/subtype)",
      accepted: ["text/x-component"],
      explanation: "RSC payloads are served as `text/x-component`; initial loads are `text/html` with the payload embedded.",
    },
    {
      id: "m1-v16",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After upgrading to Next.js 16, `function Page({ params }) { return params.slug }` stops working. Why?",
      options: ["`params` was renamed to `routeParams`", "Synchronous access to `params` was removed; it must be awaited", "Dynamic routes require `'use client'`", "`params` only exists in the Pages Router"],
      answer: 1,
      explanation: "v15 made `params` a Promise with temporary synchronous compatibility; v16 removed that compatibility.",
    },
  ],
  assignment: {
    title: "Map an existing application",
    brief: "Create a small Next.js 16 app and document its architecture: routes, special files, and how each request is handled. Then port one Pages Router page into it.",
    requirements: [
      "Scaffold with `create-next-app` (TypeScript, App Router) and add `/`, `/about`, `/blog`, `/blog/[slug]` and `app/api/health/route.ts`",
      "Add a `_components` private folder and a `(marketing)` route group, and verify which URLs exist",
      "Add a `next.config.ts` redirect and a `proxy.ts` that sets a response header, and observe their order with the browser network panel",
      "Port a provided Pages Router page using `getStaticProps` to an App Router page",
    ],
    acceptanceCriteria: [
      "`next build` lists exactly the routes you intended, and private folders are absent",
      "A README section explains the request order for one URL, naming each stage it passes",
      "The ported page renders the same content without `getStaticProps`, and the old pages/ file is deleted",
    ],
    stretchGoals: ["Compare the network response for a hard load and a `<Link>` navigation and explain the difference in content type and size"],
  },
  summary: [
    "Next.js is a React framework: routing, rendering, caching, mutations, bundling and deployment.",
    "Server and client module graphs meet at `'use client'`; Server Components render to an RSC payload.",
    "Requests pass through headers, redirects, Proxy, rewrites, filesystem and dynamic routes in a fixed order.",
    "Only `page` and `route` files create URLs; special files nest into a fixed component hierarchy.",
    "The Pages Router is legacy but supported, and can coexist with the App Router during migration.",
  ],
};

export default foundations;
