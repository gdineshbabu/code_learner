# Next.js course: curriculum coverage

Source curriculum: `task.md` → "COURSE 05: Next.js – Complete Advanced Course".
Target version: Next.js 16.5 (App Router, Cache Components). Legacy behaviour (Pages Router,
`middleware.ts`, v14/v15 caching defaults, route segment `revalidate`/`dynamic`) is labelled as such.

Lessons live in `lessons/<module-slug>/<lesson-slug>.ts`; module files in `modules/NN-*.ts`.

## Curriculum bullets

| Curriculum bullet | Module | Lesson (→ subtopic) | Status |
|---|---|---|---|
| Introduction to Next.js | 01 Foundations | `what-is-nextjs` | ✅ |
| Next.js architecture | 01 Foundations | `what-is-nextjs` → compiler/Turbopack, App Router, RSC, server runtime, request lifecycle | ✅ |
| App Router | 01 Foundations | `project-structure-app-vs-pages` → App Router conventions; 02 Routing (all lessons) | ✅ |
| Pages Router | 01 Foundations | `project-structure-app-vs-pages` → Pages Router (legacy), coexistence and migration | ✅ |
| Project structure | 01 Foundations | `project-structure-app-vs-pages` → top-level files/folders, special files, colocation, private folders, `src/` | ✅ |
| Routing | 02 Routing | `pages-layouts-navigation` → pages, nested routes, Link, navigation hooks | ✅ |
| Dynamic routes | 02 Routing | `dynamic-routes` → `[slug]`, catch-all, optional catch-all, async `params`, `generateStaticParams` | ✅ |
| Nested layouts | 02 Routing | `pages-layouts-navigation` → nested layouts, root layout, templates | ✅ |
| Loading UI | 03 Loading, Errors, Not Found | `loading-and-error-ui` → `loading.tsx`, component hierarchy | ✅ |
| Error handling | 03 Loading, Errors, Not Found | `loading-and-error-ui` → `error.tsx`, `retry`/`reset`, `global-error.tsx`, `catchError` | ✅ |
| Not Found pages | 03 Loading, Errors, Not Found | `not-found-and-redirects` → `not-found.tsx`, `notFound()`, `global-not-found` | ✅ |
| Server Components | 04 Server and Client Components | `server-components` | ✅ |
| Client Components | 04 Server and Client Components | `client-components-and-composition` | ✅ |
| Server vs Client rendering | 04 Server and Client Components | `server-components` → server vs client rendering; `client-components-and-composition` → hydration | ✅ |
| Rendering strategies | 05 Rendering Strategies | `ssr-ssg-isr-csr`, `prerendering-and-ppr` | ✅ |
| SSR | 05 Rendering Strategies | `ssr-ssg-isr-csr` → SSR / request-time rendering | ✅ |
| SSG | 05 Rendering Strategies | `ssr-ssg-isr-csr` → SSG / prerendering; `prerendering-and-ppr` → static shell | ✅ |
| ISR | 05 Rendering Strategies | `ssr-ssg-isr-csr` → ISR; `prerendering-and-ppr` → App Shell + ISR with Cache Components | ✅ |
| CSR | 05 Rendering Strategies | `ssr-ssg-isr-csr` → CSR in Client Components | ✅ |
| Streaming | 05 Rendering Strategies | `streaming-and-suspense` → HTML stream, RSC payload, HTTP contract | ✅ |
| Suspense | 05 Rendering Strategies | `streaming-and-suspense` → boundaries, `loading.js` vs `<Suspense>`, `use()` | ✅ |
| Server Actions | 07 Mutations | `server-actions` | ✅ |
| Route Handlers | 07 Mutations | `route-handlers` | ✅ |
| Middleware and proxy concepts (installed version) | 08 Proxy, Auth, Security | `proxy` → `proxy.ts` (v16), legacy `middleware.ts`, matcher, rewrites/redirects | ✅ |
| Data fetching | 06 Data Fetching and Caching | `data-fetching` | ✅ |
| Caching | 06 Data Fetching and Caching | `caching-with-use-cache` → `use cache`, `cacheLife`, `cacheTag`, cache layers, previous model | ✅ |
| Cache invalidation | 06 Data Fetching and Caching | `revalidation-and-invalidation` → `revalidateTag`, `updateTag`, `revalidatePath`, `refresh` | ✅ |
| Revalidation | 06 Data Fetching and Caching | `revalidation-and-invalidation` → time-based and on-demand; `caching-with-use-cache` → `cacheLife` | ✅ |
| Metadata API | 09 Metadata, SEO, Assets, i18n | `metadata-and-seo` → `metadata`, `generateMetadata`, file conventions | ✅ |
| SEO | 09 Metadata, SEO, Assets, i18n | `metadata-and-seo` → sitemap, robots, canonical, JSON-LD, bots and streaming metadata | ✅ |
| Image optimization | 09 Metadata, SEO, Assets, i18n | `images-and-fonts` → `next/image` | ✅ |
| Font optimization | 09 Metadata, SEO, Assets, i18n | `images-and-fonts` → `next/font` | ✅ |
| Authentication | 08 Proxy, Auth, Security | `authentication-sessions-cookies` | ✅ |
| Authorization | 08 Proxy, Auth, Security | `authorization-and-data-security` → DAL, DTOs, role/ownership checks | ✅ |
| Cookies | 08 Proxy, Auth, Security | `authentication-sessions-cookies` → `cookies()` API and cookie options | ✅ |
| Sessions | 08 Proxy, Auth, Security | `authentication-sessions-cookies` → stateless vs database sessions | ✅ |
| Environment variables | 10 Performance, Deployment, Production | `deployment-and-environment` → `.env` load order, `NEXT_PUBLIC_`, runtime values | ✅ |
| Database integration concepts | 08 Proxy, Auth, Security | `authorization-and-data-security` → ORMs, pooling, server-only data layer | ✅ |
| File uploads | 07 Mutations | `route-handlers` → `formData()`, validation, presigned uploads, body limits | ✅ |
| API integrations | 06 Data Fetching and Caching | `data-fetching` → external APIs, BFF; 07 `route-handlers` → webhooks, proxying APIs | ✅ |
| Parallel routes | 02 Routing | `route-groups-parallel-intercepting` → `@slot`, `default.tsx` | ✅ |
| Intercepting routes | 02 Routing | `route-groups-parallel-intercepting` → `(.)`, `(..)`, `(...)`, modal pattern | ✅ |
| Route groups | 02 Routing | `route-groups-parallel-intercepting` → `(group)`, multiple root layouts | ✅ |
| Internationalization | 09 Metadata, SEO, Assets, i18n | `internationalization` | ✅ |
| Performance optimization | 10 Performance, Deployment, Production | `performance-optimization` | ✅ |
| Deployment | 10 Performance, Deployment, Production | `deployment-and-environment` → Node server, Docker standalone, static export, adapters, self-hosting | ✅ |
| Production architecture | 10 Performance, Deployment, Production | `production-architecture` | ✅ |

## Required visualizations

| Visualization topic | Visualization id | Attached to | Status |
|---|---|---|---|
| Request lifecycle | `next-request-lifecycle` | 01 `what-is-nextjs`, 08 `proxy` | ✅ |
| Server vs Client Components | `next-server-client` | 04 `server-components` | ✅ |
| SSR vs SSG vs ISR vs CSR | `next-rendering-strategies` | 05 `ssr-ssg-isr-csr` | ✅ |
| Next.js caching | `next-caching` | 06 `caching-with-use-cache` | ✅ |
| Server Actions | `next-request-lifecycle` (action POST round trip caption) | 07 `server-actions` | ✅ |
| Streaming and Suspense | `next-streaming` | 05 `streaming-and-suspense` | ✅ |

## Deliberate additions

- Templates, Link prefetching and navigation state preservation (02).
- `forbidden()`/`unauthorized()` auth interrupts and redirect status codes (03).
- Partial Prerendering / Cache Components static shell as the current rendering model (05).
- `use cache: private` / `use cache: remote`, `updateTag`, `refresh` (06).
- Multi-tenant routing, multi-zones, instrumentation/OpenTelemetry and security headers (10).
