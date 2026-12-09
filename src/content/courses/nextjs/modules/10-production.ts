import type { Module } from "@/types/content";
import performanceOptimization from "../lessons/performance-deployment-production/performance-optimization";
import deploymentAndEnvironment from "../lessons/performance-deployment-production/deployment-and-environment";
import productionArchitecture from "../lessons/performance-deployment-production/production-architecture";

const production: Module = {
  slug: "performance-deployment-production",
  title: "Performance, Deployment and Production Architecture",
  level: "expert",
  introduction: `The final module takes an application from "works on my machine" to a fast, observable, scalable production system. You will measure and improve Core Web Vitals with the levers Next.js provides, choose and configure a deployment target (including the build-time vs runtime nature of environment variables), make self-hosted multi-instance deployments consistent, and design the surrounding architecture: CDN tiers, backend-for-frontend, multi-tenancy, background work, observability and security. Next.js 16 changes that affect operations (Turbopack by default, removed runtime config, deployment IDs, \`after()\`, the Proxy rename) are called out explicitly.`,
  objectives: [
    "Diagnose and improve LCP, INP and CLS using Next.js features and measurement tools",
    "Deploy to Node.js, Docker, static hosting or a platform, with correct environment variable handling",
    "Configure multi-instance self-hosting: shared caches, encryption keys, deployment IDs and streaming-friendly proxies",
    "Design a production architecture with tenant routing, background processing, observability and security headers",
  ],
  lessons: [performanceOptimization, deploymentAndEnvironment, productionArchitecture],
  quiz: [
    {
      id: "m10-vitals",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which Core Web Vital measures responsiveness to user input?",
      options: ["LCP", "INP", "CLS", "TTFB"],
      answer: 1,
      explanation: "Interaction to Next Paint measures the latency from an interaction to the next frame; good is ≤ 200 ms.",
    },
    {
      id: "m10-public-env",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`NEXT_PUBLIC_` environment variables are read by the browser at runtime from the server's environment.",
      answer: false,
      explanation: "They are inlined into client bundles at build time; the browser never reads the server environment.",
    },
    {
      id: "m10-scale",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "You move from one `next start` instance to a fleet behind a load balancer. Which settings become necessary? (Select all that apply)",
      options: ["A shared cache handler with tag coordination", "`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`", "`deploymentId`", "`output: 'export'`"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Static export removes server features; it is not a scaling setting."],
      explanation: "Shared caches keep instances consistent, a fixed key lets any instance decrypt Server Action closures, and a deployment ID handles version skew.",
    },
    {
      id: "m10-after",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After a successful checkout you must send a receipt email exactly once, even during deploys. Where should the work go?",
      options: ["Inline in the Server Action before returning", "In `after()`", "In a durable queue consumed by a worker", "In `proxy.ts`"],
      answer: 2,
      optionNotes: ["Delays the response and has no retry.", "`after()` is best effort and lost on shutdown.", null, "Proxy runs before rendering and must stay fast."],
      explanation: "Critical side effects need durability, retries and idempotency, which a queue provides.",
    },
    {
      id: "m10-client-js",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A blog post page has a poor INP. The page file starts with `'use client'` so that a like button works. What is the best fix?",
      options: ["Add `fetchPriority=\"high\"` to images", "Make the page a Server Component and move only the like button into a Client Component", "Wrap the page in `<Suspense>`", "Increase `cacheLife`"],
      answer: 1,
      explanation: "Keeping `'use client'` at the leaf removes the rest of the page (and its imports) from the client bundle and hydration work.",
    },
    {
      id: "m10-standalone",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which `next.config` option should be set to `'standalone'` for minimal Docker images?",
      accepted: ["output"],
      explanation: "`output: 'standalone'` traces dependencies and emits `.next/standalone/server.js`.",
    },
  ],
  assignment: {
    title: "Take a Next.js app to production",
    brief: "Deploy an existing Next.js 16 application (for example the blog or storefront from earlier modules) as a containerized, multi-instance service with performance budgets, observability and security headers.",
    requirements: [
      "Measure baseline Core Web Vitals in a production build and fix at least two issues (client JS, waterfalls, LCP image, scripts)",
      "Build a multi-stage Docker image with `output: 'standalone'`, running as a non-root user",
      "Separate server-only secrets from `NEXT_PUBLIC_` values and document which are build-time inputs",
      "Run two instances behind a reverse proxy with a shared cache handler, a fixed Server Actions encryption key and a `deploymentId`",
      "Add `instrumentation.ts` with tracing and `onRequestError` reporting, and `useReportWebVitals` field reporting",
      "Configure security headers and a CSP (nonce-based on authenticated routes only)",
    ],
    acceptanceCriteria: [
      "Lighthouse (production build) reports LCP ≤ 2.5 s and CLS ≤ 0.1 on the home page; bundle analysis shows no unexpected large client dependencies",
      "Revalidating a tag on one instance updates content served by both instances",
      "A Server Action submitted from a page rendered by instance A succeeds when handled by instance B",
      "Streaming works through the reverse proxy (the Suspense fallback appears before slow content)",
      "A thrown server error appears in your error sink with route path and digest",
    ],
    stretchGoals: [
      "Add host-based multi-tenant routing with a custom-domain lookup",
      "Move a slow side effect into a queue worker and a non-critical one into `after()`",
    ],
  },
  summary: [
    "Core Web Vitals (LCP, INP, CLS) map to concrete Next.js levers: static shells and caching, less client JS, image/font optimization, script strategies and prefetching.",
    "Deployment targets differ in features: `next start`/Docker support everything, static export supports only build-time output.",
    "Env files load in a fixed order; `NEXT_PUBLIC_` values are inlined at build time; runtime config was removed in 16.",
    "Multi-instance self-hosting needs shared caches, a fixed action encryption key, deployment IDs and non-buffering proxies.",
    "Production architecture puts the CDN first, keeps Proxy cheap, enforces authorization in a DAL, offloads critical work to queues and instruments everything.",
  ],
};

export default production;
