import type { Lesson } from "@/types/content";

const productionArchitecture: Lesson = {
  slug: "production-architecture",
  title: "Production Architecture",
  level: "expert",
  minutes: 45,
  summary: "Design production Next.js systems: CDN and server tiers, backend-for-frontend, multi-tenancy, multi-zones, background work, observability, security headers and migration strategy.",
  objectives: [
    "Describe a reference architecture for a Next.js application and the role of each tier",
    "Route multi-tenant traffic by host in Proxy and split large apps with multi-zones",
    "Run work after the response with `after()` and know when a real queue is required",
    "Instrument an app with `instrumentation.ts`, add security headers and CSP, and plan a Pages → App Router migration",
  ],
  keyConcepts: ["CDN + origin", "Backend-for-frontend", "Data Access Layer", "Multi-tenant routing", "Multi-zones", "after()", "Background jobs", "instrumentation.ts", "OpenTelemetry", "CSP nonces", "Incremental migration"],

  what: `**Production architecture** is how a Next.js application fits into the rest of a system: which requests a CDN answers, what the Next.js servers do, where data and files live, how slow work is offloaded, how you observe failures and how you evolve the codebase safely.

A typical layout:

\`\`\`text
Browser
  │
  ▼
CDN / edge ── static assets (/_next/static), prerendered static shells, images
  │  (cache miss / request-time work)
  ▼
Next.js servers (N instances)  ── Proxy → render RSC/HTML, Route Handlers, Server Actions
  │            │                    │
  ▼            ▼                    ▼
Database    Shared cache (Redis)   Object storage / queue / third-party APIs
\`\`\``,

  why: `Next.js blurs the line between frontend and backend: the same repository renders UI, exposes HTTP endpoints, mutates data and talks to databases. That is productive, but without deliberate architecture you get servers that do slow work inside requests, secrets reachable from the client, every tenant sharing one hard-coded domain, outages you only learn about from users, and a monolith whose build takes 20 minutes.

Architecture decisions decide cost, latency, reliability and team velocity far more than component-level optimizations.`,

  how: `Treat each tier by what it is good at:

1. **CDN/edge**: serves immutable hashed assets forever, prerendered static shells and optimized images; terminates TLS close to users.
2. **Proxy (\`proxy.ts\`)**: cheap per-request routing decisions before rendering: tenant resolution, locale redirects, optimistic auth redirects, A/B rewrites, security headers. No slow data fetching.
3. **Next.js servers**: render Server Components, stream dynamic holes, run Route Handlers (public API, webhooks) and Server Actions (mutations). All data access goes through a **Data Access Layer** that checks authorization.
4. **Data tier**: database (with pooling), shared cache for \`use cache: remote\`/ISR, object storage for files (uploaded directly via presigned URLs), and a **queue** for work that must complete reliably.
5. **Observability**: \`instrumentation.ts\` registers tracing (OpenTelemetry) at server start and \`onRequestError\` reports server errors; Web Vitals report client performance.`,

  subtopics: [
    {
      title: "Backend-for-frontend and the Data Access Layer",
      body: `Next.js works well as a **backend-for-frontend (BFF)**: Server Components and Server Actions call your databases and internal services directly, Route Handlers expose only the endpoints that external clients (mobile apps, webhooks, partners) need, and the browser never sees internal service URLs or credentials.

Centralise data access in a server-only **Data Access Layer** (\`import 'server-only'\`) that verifies the session and permissions and returns minimal DTOs. Proxy-level checks are only *optimistic* (redirect early); the real authorization happens next to the data, because Server Actions are reachable by direct POST and matchers can drift.`,
    },
    {
      title: "Multi-tenant apps and multi-zones",
      body: `**Multi-tenant** (one deployment, many customers): resolve the tenant from the \`host\` header in Proxy (\`bakery.acme.app\`, or a custom domain \`shop.bakery.com\`) and **rewrite** to an internal dynamic route such as \`/[tenant]/...\`. Each tenant's pages can be cached per tenant, and tenant settings are loaded in the layout. Reserve subdomains like \`www\`, \`app\` and \`api\`.

**Multi-zones** (one domain, several Next.js apps): split \`/blog/*\`, \`/dashboard/*\` and \`/*\` into independently built and deployed applications, routed with \`rewrites\` (each zone sets an \`assetPrefix\` so static assets do not collide). Navigation inside a zone is a soft navigation; crossing zones is a hard navigation, so group pages that are visited together. Use it to cut build times and decouple teams, not by default.`,
    },
    {
      title: "Background work: `after()` vs queues",
      body: `\`after(callback)\` from \`next/server\` schedules work to run **after the response (or prerender) has finished**, in Server Components, Server Actions, Route Handlers and Proxy. It is ideal for logging, analytics and cache warming that should not delay the user. Request APIs such as \`cookies()\` can be read inside \`after\` in Server Actions and Route Handlers.

\`after\` is **best effort**: it runs in the same server process, is not retried, and is lost if the instance stops before the drain period ends. Emails, payments, video processing, webhooks to third parties and anything that must happen exactly once belong in a **durable queue** or workflow engine, triggered from an action or handler.`,
      code: {
        language: "tsx",
        filename: "app/actions.ts",
        code: `'use server'

import { after } from 'next/server'
import { updateTag } from 'next/cache'

export async function placeOrder(formData: FormData) {
  const order = await db.order.create({ data: parseOrder(formData) })
  await queue.publish('order.created', { orderId: order.id }) // durable: email, invoice
  updateTag('orders')

  after(async () => {
    await analytics.track('order_placed', { orderId: order.id }) // best effort, non-blocking
  })

  return { ok: true, orderId: order.id }
}`,
      },
    },
    {
      title: "Observability: instrumentation and error reporting",
      body: `\`instrumentation.ts\` in the project root (or \`src/\`) exports:

- \`register()\`: called **once per server instance** before it handles requests; set up OpenTelemetry (\`@vercel/otel\` or the OTel SDK), database pools or feature-flag clients.
- \`onRequestError(error, request, context)\`: called for errors thrown during server rendering, Route Handlers, Server Actions and Proxy, with the route path, router kind and render source; forward to Sentry, Datadog or your logging pipeline.

Next.js emits OpenTelemetry spans for rendering, \`fetch\` and route handling. In the browser, \`instrumentation-client.ts\` runs before the app becomes interactive (analytics, error monitoring), and \`useReportWebVitals\` reports field performance. Error messages from Server Components are replaced with a \`digest\` in production; log the digest so users' reports map to server logs.`,
    },
    {
      title: "Security headers, CSP and the production checklist",
      body: `Set baseline headers in \`next.config\` \`headers()\` (\`Strict-Transport-Security\`, \`X-Content-Type-Options: nosniff\`, \`Referrer-Policy\`, \`Permissions-Policy\`, \`frame-ancestors\`). A strict **Content-Security-Policy with nonces** is generated per request in Proxy: create a nonce, set the CSP header (and \`x-nonce\`) on the request and response; Next.js applies the nonce to its own scripts. Nonces require **dynamic rendering**, so nonce-based CSP is incompatible with prerendered static shells (including Partial Prerendering); a hash- or \`'strict-dynamic'\`-based policy or a looser policy may be the trade-off for static pages.

Before launch, walk through the official production checklist: \`loading.tsx\`/error boundaries for every route group, \`not-found\` pages, metadata and sitemaps, Server Action authorization and input validation, \`server-only\` and taint for sensitive data, env var review, Core Web Vitals and bundle analysis.

> [!INFO]
> **Migrating from the Pages Router:** both routers can live in one app. Move routes incrementally from \`pages/\` to \`app/\` (a route must not exist in both), replace \`getServerSideProps\`/\`getStaticProps\` with Server Component data fetching and caching, \`next/head\` with the Metadata API, API Routes with Route Handlers where useful, and \`_app\`/\`_document\` with the root layout. Navigations between the two routers are hard navigations.`,
    },
  ],

  syntax: {
    body: "The two server-side hooks for observability.",
    code: {
      language: "typescript",
      filename: "instrumentation.ts",
      code: `import { registerOTel } from '@vercel/otel'
import type { Instrumentation } from 'next'

export function register() {
  registerOTel({ serviceName: 'storefront' })
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  await fetch(process.env.ERROR_INGEST_URL!, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message: error instanceof Error ? error.message : String(error),
      digest: (error as { digest?: string }).digest,
      path: request.path,
      routePath: context.routePath,   // route file path, e.g. /app/blog/[slug]
      routeType: context.routeType,   // 'render' | 'route' | 'action' | 'proxy'
    }),
  })
}`,
    },
  },

  examples: [
    {
      id: "tenant-proxy",
      title: "Host-based tenant routing in Proxy",
      level: "basic",
      language: "typescript",
      filename: "proxy.ts",
      code: `import { NextResponse, type NextRequest } from 'next/server'

const ROOT = 'acme.app'
const RESERVED = new Set(['www', 'app', 'api'])

export function proxy(request: NextRequest) {
  const host = (request.headers.get('host') ?? '').split(':')[0].toLowerCase()
  if (host === ROOT || !host.endsWith('.' + ROOT)) return // marketing site or custom domain handled elsewhere

  const sub = host.slice(0, -(ROOT.length + 1))
  if (RESERVED.has(sub)) return

  const url = request.nextUrl.clone()
  url.pathname = \`/t/\${sub}\${url.pathname}\`   // app/t/[tenant]/... renders the tenant
  return NextResponse.rewrite(url)
}

export const config = { matcher: ['/((?!api|_next|.*\\\\..*).*)'] }`,
      explanation: "Visitors keep their tenant URL (`bakery.acme.app/menu`) while the app renders `app/t/[tenant]/menu`. The tenant layout loads branding and settings for `tenant` and every query filters by it. Custom domains add a lookup table (ideally in an external store, since Proxy cannot use `use cache`).",
    },
    {
      id: "after-model",
      title: "Modelling `after()`: work that runs once the response is sent",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A tiny model of a request lifecycle with after() callbacks
async function handleRequest(handler) {
  const pending = [];
  const after = (fn) => pending.push(fn);

  const response = await handler(after);
  console.log("response sent:", response);

  // The server keeps the invocation alive and runs callbacks afterwards
  for (const fn of pending) {
    try {
      await fn();
    } catch (err) {
      console.log("after() failed (not retried):", err.message);
    }
  }
}

await handleRequest(async (after) => {
  after(async () => console.log("analytics recorded"));
  after(async () => { throw new Error("log sink down"); });
  console.log("rendering page");
  return "200 OK";
});`,
      expectedOutput: `rendering page
response sent: 200 OK
analytics recorded
after() failed (not retried): log sink down`,
      explanation: "Callbacks registered during rendering run only after the response is complete, so they never add latency. A failing callback does not affect the user, but it is also not retried, which is why critical work belongs in a durable queue.",
    },
    {
      id: "csp-nonce",
      title: "Per-request CSP nonce in Proxy",
      level: "advanced",
      language: "typescript",
      filename: "proxy.ts",
      code: `import { NextResponse, type NextRequest } from 'next/server'

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const csp = [
    \`default-src 'self'\`,
    \`script-src 'self' 'nonce-\${nonce}' 'strict-dynamic'\`,
    \`style-src 'self' 'nonce-\${nonce}'\`,
    \`img-src 'self' blob: data:\`,
    \`object-src 'none'\`,
    \`base-uri 'self'\`,
    \`frame-ancestors 'none'\`,
    \`upgrade-insecure-requests\`,
  ].join('; ')

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', csp)

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('Content-Security-Policy', csp)
  return response
}

export const config = {
  matcher: [{
    source: '/((?!api|_next/static|_next/image|favicon.ico).*)',
    missing: [{ type: 'header', key: 'next-router-prefetch' }, { type: 'header', key: 'purpose', value: 'prefetch' }],
  }],
}`,
      explanation: "A fresh nonce per request means pages must be rendered dynamically; Next.js reads the nonce from the CSP request header and adds it to its own scripts, and Server Components can read `x-nonce` via `headers()` for third-party `<Script nonce>`. Prefetch and static asset requests are excluded from the matcher.",
    },
    {
      id: "reference-architecture",
      title: "Real-world: e-commerce reference architecture",
      level: "real-world",
      language: "text",
      code: `Request flow for a storefront (Next.js 16, Cache Components, 4 instances)

CDN
 ├─ /_next/static/*            immutable, cached 1 year
 ├─ /_next/image?*             cached by CDN (optimizer TTL ≥ 4h)
 └─ product pages              static shell (cached product data via 'use cache' + cacheTag)
       │ miss / dynamic hole (cart, price for logged-in user)
       ▼
Load balancer (no response buffering) → Next.js instances
 ├─ proxy.ts                   locale redirect, tenant rewrite, CSP header, optimistic auth redirect
 ├─ Server Components          DAL → Postgres (pooled) / Redis ('use cache: remote', tags)
 ├─ Server Actions             add to cart, checkout → updateTag('cart') → queue('order.created')
 ├─ Route Handlers             /api/webhooks/cms → revalidateTag(tag, 'max'); /api/webhooks/stripe
 └─ instrumentation.ts         OpenTelemetry traces, onRequestError → error tracker

Async workers (separate service)
 └─ consume queue: emails, invoices, search indexing, image processing`,
      explanation: "Most traffic is served from the CDN. Next.js instances handle only personalized or uncached work, keep shared state in Redis, and push slow or must-succeed work to a queue consumed by separate workers. CMS updates invalidate by tag rather than by redeploying.",
    },
  ],

  internals: `### Why Proxy must stay cheap

Proxy runs before routing for every matched request, including RSC navigation and prefetch requests. Anything slow there multiplies across the whole site. Directives such as \`use cache\` and \`fetch\` caching options have no effect in Proxy, so data lookups (for example custom domain → tenant) should hit a fast external store or be precomputed. Matchers are statically analysed at build time, and Server Functions are POSTs to the page route, so a matcher change can silently remove coverage: authorization must also live in the DAL.

### How \`after\` is kept alive

The server tracks callbacks registered with \`after\` per request and keeps the invocation alive (on serverless platforms via \`waitUntil\`) until they settle. On \`SIGTERM\`, \`next start\` stops accepting connections, finishes in-flight requests and pending callbacks, and exits; anything still running when the platform's grace period ends is lost.

### Multi-zones and asset prefixes

Each zone is a separate build with its own \`/_next/static\` hashes. Without a distinct \`assetPrefix\`, the router app could not tell which zone owns \`/_next/static/chunks/x.js\`. Cross-zone links are normal \`<a>\` navigations, so client state is lost across zones.`,

  mistakes: [
    {
      title: "Doing slow or critical work inside the request",
      explanation: "Sending emails or calling slow third parties before returning makes every user wait, and putting must-succeed work in `after()` risks losing it on shutdown. Return quickly, use `after()` for best-effort work and a durable queue for critical work.",
      wrong: { language: "typescript", code: `export async function signup(formData: FormData) {\n  'use server'\n  const user = await createUser(formData)\n  await sendWelcomeEmail(user)   // 1-3 s, retried by nobody if it fails\n  await crm.sync(user)\n}` },
      right: { language: "typescript", code: `export async function signup(formData: FormData) {\n  'use server'\n  const user = await createUser(formData)\n  await queue.publish('user.created', { id: user.id }) // durable\n  after(() => analytics.track('signup', { id: user.id })) // best effort\n}` },
    },
    {
      title: "Relying on Proxy alone for authorization",
      explanation: "Proxy redirects are optimistic. Server Actions are POST requests to page routes and Route Handlers can be called directly, so a narrowed matcher or a moved action bypasses Proxy. Check permissions in the Data Access Layer for every read and mutation.",
    },
    {
      title: "Splitting into multi-zones too early",
      explanation: "Every cross-zone link becomes a full page load and shared UI must be versioned across apps. Start with one app (route groups and good module boundaries) and split only when build times or team independence demand it.",
    },
    {
      title: "Forcing nonce-based CSP on pages that should be static",
      explanation: "Nonces are per request, so every page using them renders dynamically and loses CDN caching and the static shell. Apply nonce CSP where it is needed, or use a hash-based/looser policy for static marketing pages.",
      wrong: { language: "typescript", code: `export const config = { matcher: '/:path*' } // nonce CSP on every page, nothing can be static` },
      right: { language: "typescript", code: `export const config = { matcher: ['/account/:path*', '/checkout/:path*'] }` },
    },
  ],

  bestPractices: [
    "Serve as much as possible from the CDN: hashed assets, prerendered shells and cached data; keep origin work for personalized content.",
    "Keep Proxy fast and limited to routing decisions; enforce authorization in a server-only Data Access Layer.",
    "Use `after()` for non-critical side effects and a durable queue for anything that must complete.",
    "Register tracing in `instrumentation.ts`, report errors with `onRequestError`, and log error digests.",
    "Set security headers globally and use per-request CSP nonces only where dynamic rendering is acceptable.",
    "Migrate from the Pages Router route by route, starting with low-risk pages, and measure after each step.",
  ],

  interview: [
    {
      question: "How would you architect a multi-tenant SaaS on Next.js with custom domains?",
      answer: "One deployment; Proxy reads the `host` header, maps subdomains or custom domains (via a fast lookup store) to a tenant id and rewrites to an internal `/[tenant]/...` route. The tenant layout loads branding/settings, every DAL query is scoped by tenant, cache tags include the tenant id, reserved subdomains are excluded, and TLS for custom domains is automated at the platform or load balancer.",
      level: "expert",
    },
    {
      question: "When do you use `after()` and when a queue?",
      answer: "`after()` runs best-effort work in the same process once the response is finished: logging, analytics, cache warming. It is not retried and can be lost on shutdown. Work with business consequences (emails, payments, fulfilment, third-party webhooks) goes to a durable queue or workflow engine with retries and idempotency.",
      level: "advanced",
    },
    {
      question: "What does `instrumentation.ts` give you in production?",
      answer: "`register()` runs once per server instance before requests are handled, which is where OpenTelemetry and other SDKs are initialised. `onRequestError` receives server errors from rendering, Route Handlers, Server Actions and Proxy with route context, so you can forward them to an error tracker. Combined with Next.js's built-in spans it gives end-to-end traces.",
      level: "intermediate",
    },
    {
      question: "How would you migrate a large Pages Router app to the App Router?",
      answer: "Incrementally: both routers coexist. Create the root layout, move shared providers into Client Components, then migrate routes one at a time (a path cannot live in both), converting `getServerSideProps`/`getStaticProps` to Server Component fetching with caching, `next/head` to metadata, API Routes to Route Handlers where helpful. Accept hard navigations between routers during the transition and monitor Web Vitals and errors per migrated route.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-tenant",
      title: "Resolve the tenant for a request",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`resolveTenant(host, pathname, config)\` for a multi-tenant Proxy. \`config\` is \`{ rootDomain, reserved, customDomains }\` where \`customDomains\` maps hostnames to tenant ids.

1. Normalise \`host\`: remove a \`:port\` suffix and lowercase it.
2. If host equals \`rootDomain\` or \`"www." + rootDomain\` → \`{ kind: "marketing", path: pathname }\`.
3. If host is a key of \`customDomains\` → tenant from the map.
4. Else if host ends with \`"." + rootDomain\`, the subdomain is the part before it. If it is in \`reserved\` → \`{ kind: "reserved", path: pathname }\`. If it matches \`/^[a-z0-9-]+$/\` → that subdomain is the tenant. Otherwise (e.g. nested \`a.b\`) → \`{ kind: "not-found", path: pathname }\`.
5. Any other host → \`{ kind: "not-found", path: pathname }\`.
6. For a tenant return \`{ kind: "tenant", tenant, path: "/t/" + tenant + rest }\` where \`rest\` is \`pathname\`, or \`""\` when \`pathname\` is \`"/"\`.`,
      requirements: ["Strip ports and normalise case", "Support custom domains before subdomains", "Reject reserved and nested subdomains", "Build the internal rewrite path"],
      input: `resolveTenant("Bakery.acme.app:3000", "/menu", { rootDomain: "acme.app", reserved: ["www", "app"], customDomains: {} })`,
      expectedOutput: `{ kind: "tenant", tenant: "bakery", path: "/t/bakery/menu" }`,
      starter: `function resolveTenant(host, pathname, config) {
  const sub = host.split(".")[0];
  return { kind: "tenant", tenant: sub, path: "/t/" + sub + pathname };
}
`,
      hints: [
        "`host.split(\":\")[0].toLowerCase()` normalises the host.",
        "Check the root/www and custom-domain cases before slicing off the subdomain with `host.slice(0, -(root.length + 1))`.",
        "Write a small `tenantResult(id)` helper that builds the rewrite path and handles `\"/\"`.",
      ],
      tests: [
        { description: "subdomain tenant with port and uppercase", call: `resolveTenant("Bakery.acme.app:3000", "/menu", { rootDomain: "acme.app", reserved: ["www", "app"], customDomains: {} })`, expected: { kind: "tenant", tenant: "bakery", path: "/t/bakery/menu" } },
        { description: "root domain is the marketing site", call: `resolveTenant("acme.app", "/pricing", { rootDomain: "acme.app", reserved: [], customDomains: {} })`, expected: { kind: "marketing", path: "/pricing" } },
        { description: "custom domain maps to tenant, root path", call: `resolveTenant("shop.bakery.com", "/", { rootDomain: "acme.app", reserved: [], customDomains: { "shop.bakery.com": "bakery" } })`, expected: { kind: "tenant", tenant: "bakery", path: "/t/bakery" } },
        { description: "reserved subdomain", call: `resolveTenant("app.acme.app", "/login", { rootDomain: "acme.app", reserved: ["www", "app"], customDomains: {} })`, expected: { kind: "reserved", path: "/login" } },
        { description: "www is marketing", call: `resolveTenant("www.acme.app", "/", { rootDomain: "acme.app", reserved: ["app"], customDomains: {} })`, expected: { kind: "marketing", path: "/" }, hidden: true },
        { description: "nested subdomain is not found", call: `resolveTenant("a.b.acme.app", "/", { rootDomain: "acme.app", reserved: [], customDomains: {} })`, expected: { kind: "not-found", path: "/" }, hidden: true },
        { description: "unknown host", call: `resolveTenant("evil.com", "/x", { rootDomain: "acme.app", reserved: [], customDomains: {} })`, expected: { kind: "not-found", path: "/x" }, hidden: true },
      ],
      solution: `function resolveTenant(host, pathname, config) {
  const h = host.split(":")[0].toLowerCase();
  const root = config.rootDomain;
  const tenantResult = (tenant) => ({
    kind: "tenant",
    tenant,
    path: "/t/" + tenant + (pathname === "/" ? "" : pathname),
  });

  if (h === root || h === "www." + root) return { kind: "marketing", path: pathname };
  if (Object.prototype.hasOwnProperty.call(config.customDomains, h)) {
    return tenantResult(config.customDomains[h]);
  }
  if (h.endsWith("." + root)) {
    const sub = h.slice(0, -(root.length + 1));
    if (config.reserved.includes(sub)) return { kind: "reserved", path: pathname };
    if (/^[a-z0-9-]+$/.test(sub)) return tenantResult(sub);
  }
  return { kind: "not-found", path: pathname };
}`,
      explanation: "The order matters: exact marketing hosts and custom domains are explicit and take priority, reserved names protect infrastructure subdomains, and a strict slug pattern rejects nested or malformed hosts. The rewrite path keeps the public URL unchanged while routing to `app/t/[tenant]`. Using `hasOwnProperty` avoids matching inherited keys like `constructor`.",
    },
    {
      kind: "self-check",
      id: "design-architecture",
      title: "Design the production architecture for a SaaS dashboard",
      difficulty: "expert",
      language: "text",
      prompt: "Design the production architecture for a B2B analytics SaaS built with Next.js 16: tenants on subdomains and custom domains, a public marketing site, authenticated dashboards with heavy charts, CSV uploads up to 500 MB that are processed into reports, a public REST API for customers, and a 99.9% availability target. Describe tiers, request flows, caching, background processing, observability and security.",
      requirements: ["Tier diagram with responsibilities", "Tenant routing and isolation", "Upload and processing flow", "Caching and invalidation plan", "Observability and security measures"],
      hints: [
        "Start from which requests can be answered by a CDN and which must reach your servers.",
        "Large uploads should never stream through your Next.js servers; think presigned URLs and workers.",
        "For each piece of state, ask whether it survives a second instance and a redeploy.",
      ],
      checklist: [
        "Marketing pages and static shells served from a CDN; dashboards stream dynamic data behind Suspense",
        "Proxy resolves tenants from host (subdomains + custom domain lookup) and rewrites to `/t/[tenant]`; DAL scopes every query by tenant",
        "Uploads go directly to object storage via presigned URLs; a queue triggers workers that process CSVs and then call `revalidateTag` for the tenant's reports",
        "Shared cache (Redis) for `use cache: remote` and tags with tag keys including the tenant id; encryption key and deploymentId configured for multiple instances",
        "Public REST API implemented as Route Handlers with API-key auth, rate limiting and versioned paths",
        "`instrumentation.ts` with OpenTelemetry and `onRequestError`; Web Vitals reporting; alerts on error rate and latency",
        "Security headers, CSP for authenticated areas, Server Action authorization and input validation, secrets server-only",
      ],
      solution: `Tiers
- CDN: /_next/static, images, marketing static shells, cached tenant-agnostic content.
- LB (no buffering) → 3+ Next.js instances (standalone Docker), multi-AZ.
- Data: Postgres (pooled, tenant_id on every row + RLS), Redis (use cache: remote, tags, rate limits),
  S3 (uploads, generated reports), queue (SQS/Kafka) + worker service.

Flows
- Request: CDN → proxy.ts (tenant from host → rewrite /t/[tenant], optimistic auth redirect, CSP)
  → layout loads tenant settings (cached, tag tenant:{id}) → dashboard page: static shell + Suspense charts.
- Upload: Server Action checks auth/quota → presigned S3 URL → browser uploads directly
  → S3 event → queue → worker parses CSV → writes aggregates → POST /api/internal/revalidate
  (revalidateTag('reports:{tenant}', 'max')) → notify user.
- Public API: app/api/v1/*/route.ts, API key → tenant, rate limit in Redis, DTO responses.

Ops
- deploymentId + NEXT_SERVER_ACTIONS_ENCRYPTION_KEY, shared cacheHandlers with refreshTags.
- instrumentation.ts: OTel traces to collector; onRequestError → Sentry; Web Vitals → analytics.
- SLOs: p75 LCP < 2.5s, error rate < 0.1%; health checks, graceful shutdown 30s, blue/green deploys.`,
      explanation: "A good answer pushes static and cacheable work to the edge, keeps request handling fast and stateless, moves large and slow work out of the request path, makes every shared piece of state explicit, and treats tenant isolation and authorization as data-layer concerns rather than routing concerns.",
    },
  ],

  quiz: [
    {
      id: "q-after-guarantee",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Work scheduled with `after()` is retried automatically if it fails or the server shuts down.",
      answer: false,
      explanation: "`after` is best effort: no retries, and callbacks still running when the drain period ends are lost. Use a durable queue for critical work.",
    },
    {
      id: "q-tenant-rewrite",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`bakery.acme.app/menu` must render `app/t/[tenant]/menu/page.tsx` while the browser keeps the original URL. What should Proxy return?",
      options: ["`NextResponse.redirect(new URL('/t/bakery/menu', request.url))`", "`NextResponse.rewrite(url)` with pathname `/t/bakery/menu`", "`NextResponse.next()` with a `tenant` cookie", "A 404 response"],
      answer: 1,
      optionNotes: ["A redirect changes the visible URL.", null, "The router would still try to match `/menu`.", "The tenant exists."],
      explanation: "A rewrite routes the request to a different internal path without changing the URL the visitor sees.",
    },
    {
      id: "q-instrumentation",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Which `instrumentation.ts` export runs once when a server instance starts, before it handles requests?",
      options: ["onRequestError", "register", "middleware", "init"],
      answer: 1,
      explanation: "`register()` is called once per instance and can be async; it is where tracing SDKs are initialised.",
    },
    {
      id: "q-csp-static",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Why does nonce-based CSP conflict with prerendered static shells?",
      options: [
        "Static pages cannot contain scripts",
        "A nonce must be unique per request, but a prerendered shell is identical for every request",
        "CDNs strip CSP headers",
        "Next.js does not support CSP",
      ],
      answer: 1,
      explanation: "Nonces are generated per request and injected into the HTML. Prerendered output is generated once, so pages using nonces must render dynamically.",
    },
    {
      id: "q-multizones",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about multi-zones are true? (Select all that apply)",
      options: [
        "Each zone is a separately built and deployed application",
        "Navigating between zones is a soft navigation that preserves client state",
        "Requests are routed to zones with rewrites (or another HTTP proxy)",
        "Zones should be split along paths that users rarely navigate between",
      ],
      answers: [0, 2, 3],
      optionNotes: [null, "Cross-zone navigation is a hard navigation (full page load).", null, null],
      explanation: "Multi-zones trade cross-zone hard navigations for independent builds and deployments, so split along boundaries users rarely cross.",
    },
    {
      id: "q-proxy-auth-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Proxy protects `/admin/:path*`. An `deleteUser` Server Action defined in `app/admin/actions.ts` is called from a form on `/settings`. What is the risk?",
      options: [
        "None: actions inherit the protection of the file's folder",
        "The action is invoked by a POST to `/settings`, which the matcher does not cover, so it runs without the Proxy check",
        "Server Actions cannot be imported outside their folder",
        "Proxy blocks all POST requests",
      ],
      answer: 1,
      explanation: "Server Functions are POST requests to the route where they are used. Authorization must be checked inside the action (or the DAL), not only in Proxy.",
    },
  ],

  recap: [
    "Tiers: CDN (assets, static shells, images) → Proxy (cheap routing) → Next.js servers (render, handlers, actions) → data, cache, storage, queues.",
    "Use Next.js as a backend-for-frontend with a server-only Data Access Layer that enforces authorization.",
    "Multi-tenancy: resolve tenants from the host in Proxy and rewrite to `/[tenant]` routes; multi-zones split one domain into independent apps.",
    "`after()` is for best-effort post-response work; durable queues for anything that must complete.",
    "`instrumentation.ts`: `register()` for tracing setup, `onRequestError` for server error reporting.",
    "Nonce-based CSP requires dynamic rendering; set baseline security headers globally.",
    "Migrate from the Pages Router incrementally, route by route.",
  ],

  flashcards: [
    { id: "fc-after", kind: "definition", front: "What does `after()` do?", back: "Schedules a callback to run after the response or prerender finishes; best effort, not retried." },
    { id: "fc-register", kind: "syntax", front: "Where do you initialise OpenTelemetry in Next.js?", back: "In `register()` exported from `instrumentation.ts` (runs once per server instance)." },
    { id: "fc-tenant", kind: "concept", front: "How is a tenant resolved in a multi-tenant Next.js app?", back: "Proxy reads the host (subdomain or custom domain) and rewrites to an internal `/[tenant]/...` route." },
    { id: "fc-csp", kind: "mistake", front: "Nonce CSP on every page: what breaks?", back: "Every page must render dynamically, losing static shells and CDN caching." },
    { id: "fc-zones", kind: "interview", front: "Main trade-off of multi-zones", back: "Independent builds/deploys per path group vs hard navigations and duplicated shared UI across zones." },
  ],

  references: [
    { label: "Next.js: Production checklist", url: "https://nextjs.org/docs/app/guides/production-checklist" },
    { label: "Next.js: Backend for frontend", url: "https://nextjs.org/docs/app/guides/backend-for-frontend" },
    { label: "Next.js: Multi-zones", url: "https://nextjs.org/docs/app/guides/multi-zones" },
    { label: "Next.js: after", url: "https://nextjs.org/docs/app/api-reference/functions/after" },
    { label: "Next.js: instrumentation.ts", url: "https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation" },
    { label: "Next.js: Content Security Policy", url: "https://nextjs.org/docs/app/guides/content-security-policy" },
    { label: "Next.js: App Router migration", url: "https://nextjs.org/docs/app/guides/migrating/app-router-migration" },
  ],
};

export default productionArchitecture;
