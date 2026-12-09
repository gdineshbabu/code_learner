import type { Lesson } from "@/types/content";

const proxy: Lesson = {
  slug: "proxy",
  title: "Proxy (formerly Middleware)",
  level: "advanced",
  minutes: 35,
  summary: "Run code before a request reaches your routes with proxy.ts: matchers, redirects, rewrites, headers, cookies and direct responses, plus its limits and the v16 rename from middleware.",
  objectives: [
    "Explain where Proxy runs in the request pipeline and what it can change",
    "Write matchers that include and exclude paths, including negative lookaheads and has/missing conditions",
    "Use NextResponse.next, redirect and rewrite, and set request vs response headers and cookies",
    "Recognise what Proxy should not do (slow data fetching, full authorization, caching)",
    "Migrate a middleware.ts file to proxy.ts and understand the runtime change",
  ],
  keyConcepts: ["proxy.ts", "matcher", "Negative lookahead", "has / missing", "NextResponse.next", "NextResponse.redirect", "NextResponse.rewrite", "Request vs response headers", "waitUntil", "Node.js runtime", "middleware.ts (deprecated)"],

  what: `**Proxy** is a single function, exported from \`proxy.ts\` at the project root (or in \`src/\`), that runs **before a request is routed** to a page, Route Handler or static file. Based on the incoming request it can let the request continue, **redirect** it, **rewrite** it to a different internal path, add or change **request and response headers**, set **cookies**, or answer **directly** with its own response.

Until Next.js 16 this feature was called **Middleware** (\`middleware.ts\`). It was renamed to Proxy because it behaves like a network proxy in front of your app, and because "middleware" made people expect Express-style chains of handlers that do the app's real work.`,

  why: `Some decisions must happen before any rendering starts and apply to many routes at once:

- Sending visitors without a session cookie from \`/dashboard\` to \`/login\` before the dashboard renders.
- Picking a locale from \`Accept-Language\` and redirecting \`/products\` to \`/en-US/products\`.
- Rewriting \`/pricing\` to an A/B-test variant based on a cookie, without changing the visible URL.
- Adding security or tracing headers, or handling CORS preflights for every \`/api\` route.
- Returning a real HTTP 404 or 401 before streaming starts (a streamed page has already committed to 200).

Doing this in every page would be repetitive and too late. Proxy gives you one interception point that runs first. The flip side: it runs on **every matched request**, including prefetches, so it must be fast and must never be the only security check.`,

  how: `For each incoming request, Next.js evaluates routing in a fixed order:

1. \`headers\` from \`next.config\`
2. \`redirects\` from \`next.config\`
3. **Proxy** (its redirects, rewrites, headers, responses)
4. \`beforeFiles\` rewrites from \`next.config\`
5. Filesystem routes (\`public/\`, \`_next/static\`, \`app/\`, \`pages/\`)
6. \`afterFiles\` rewrites
7. Dynamic routes (\`/blog/[slug]\`)
8. \`fallback\` rewrites

Proxy runs only if the request path matches \`config.matcher\` (or always, if there is no matcher, including static assets). The function receives a \`NextRequest\` and an optional \`NextFetchEvent\` and returns:

- nothing or \`NextResponse.next()\`: continue routing (optionally with modified request headers);
- \`NextResponse.redirect(url)\`: the browser receives a redirect and makes a new request;
- \`NextResponse.rewrite(url)\`: Next.js serves a different path while the URL bar stays the same;
- a \`Response\`/\`NextResponse\` with a body: Proxy answers on its own.

Since v16, Proxy runs on the **Node.js runtime** and the runtime cannot be configured.`,

  subtopics: [
    {
      title: "The matcher: deciding which requests run Proxy",
      body: `\`export const config = { matcher }\` filters requests **before** your function is invoked, which is cheaper than \`if\` checks inside it. A matcher is a string, an array, or objects with \`source\`, \`has\`, \`missing\` and \`locale\`.

- \`'/about/:path*'\`: named params with modifiers: \`*\` zero or more segments, \`+\` one or more, \`?\` zero or one.
- \`'/((?!api|_next/static|_next/image|favicon.ico).*)'\`: a regular expression in parentheses; the **negative lookahead** excludes internal and asset paths.
- \`{ source: '/api/:path*', has: [{ type: 'header', key: 'authorization' }], missing: [{ type: 'cookie', key: 'session' }] }\`: also require or forbid headers, cookies or query params.

Matcher values must be **constants** (statically analysed at build time). Without a matcher, Proxy also runs for \`_next/static\`, \`_next/image\` and \`public/\` files, so an auth redirect could block your CSS and JS.`,
      code: {
        language: "typescript",
        filename: "proxy.ts",
        code: `export const config = {
  matcher: [
    // everything except API routes, Next.js internals and common metadata files
    '/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)',
  ],
}`,
      },
    },
    {
      title: "Redirect vs rewrite vs next",
      body: `| Return | URL in browser | Extra roundtrip | Typical use |
|---|---|---|---|
| \`NextResponse.next()\` | unchanged | no | continue, maybe with headers |
| \`NextResponse.redirect(new URL('/login', request.url))\` | changes | yes (3xx) | auth gates, locale prefixes, moved pages |
| \`NextResponse.rewrite(new URL('/variant-b', request.url))\` | unchanged | no | A/B tests, multi-tenant hostnames, feature flags |

Redirects and rewrites need **absolute URLs**, which is why you build them with \`new URL(path, request.url)\` or by cloning \`request.nextUrl\`. For static, rule-based redirects prefer \`redirects()\` in \`next.config\`: they run earlier and cost nothing at runtime. Use Proxy when the decision needs request data (cookies, headers, geolocation from your platform).`,
    },
    {
      title: "Headers and cookies: request vs response",
      body: `There are two different header sets and it is easy to mix them up:

- **Request headers** forwarded *upstream* to your pages and Route Handlers: \`NextResponse.next({ request: { headers: newHeaders } })\`. Server Components can then read them with \`headers()\`. This is how Proxy passes information (for example a request id or tenant) to the app.
- **Response headers** sent *to the browser*: \`response.headers.set('x-frame-options', 'DENY')\`.

Passing \`NextResponse.next({ headers })\` (without the \`request\` key) sends those headers to the **client**, a common leak. Cookies work the same way: \`request.cookies.get('session')\` reads incoming cookies; \`response.cookies.set(...)\` writes \`Set-Cookie\`. Keep added headers small: oversized headers can trigger 431 errors upstream.`,
    },
    {
      title: "Limits: what Proxy is not for",
      body: `- **Not for slow data fetching.** Proxy sits on the hot path of every matched request, including prefetches. A database call here adds latency to every navigation.
- **Not a full authorization layer.** Use it for *optimistic* checks (is there a session cookie?) and redirect early, but verify the session and permissions again next to the data, in the Data Access Layer, Server Actions and Route Handlers. Server Functions are POSTs to the page that uses them; if your matcher excludes that path, Proxy never sees them.
- **No caching directives.** \`'use cache'\` and \`'use server'\` have no effect in Proxy, and \`fetch\` options like \`next.revalidate\` do not cache. Use an external store if you need cached lookups (for example a redirect map).
- **One file.** Only one \`proxy.ts\` per project; split logic into imported modules and compose them.
- **Don't rely on shared globals.** Proxy may be deployed and invoked separately from your render code (for example at the CDN).
- **Background work** can use \`event.waitUntil(promise)\`, which is best-effort only.`,
    },
    {
      title: "History: from middleware.ts to proxy.ts",
      body: `- **v12** introduced Middleware (beta), running only on the Edge runtime; stable in v12.2.
- **v13** allowed modifying request/response headers and returning responses directly; v13.1 added \`skipMiddlewareUrlNormalize\` and \`skipTrailingSlashRedirect\`.
- **v15.2 / v15.5** made the Node.js runtime available (experimental, then stable).
- **v16** deprecated \`middleware.ts\` and renamed it to \`proxy.ts\` (the exported function becomes \`proxy\`), and Proxy always runs on Node.js. Migrate with \`npx @next/codemod@canary middleware-to-proxy .\`.

> [!WARNING]
> The Edge runtime is **not** supported in \`proxy.ts\`. If you depend on Edge, you can keep using the deprecated \`middleware.ts\` for now. Older articles that say "middleware runs at the edge and can't use Node APIs" describe the legacy behaviour.`,
    },
  ],

  syntax: {
    body: "A proxy file exports one function (named `proxy` or default) and an optional `config` with a matcher.",
    code: {
      language: "typescript",
      filename: "proxy.ts",
      code: `import { NextResponse, type NextRequest } from 'next/server'

export function proxy(request: NextRequest) {
  if (!request.cookies.has('session')) {
    const url = new URL('/login', request.url)
    url.searchParams.set('from', request.nextUrl.pathname)
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/dashboard/:path*', '/settings/:path*'],
}`,
    },
  },

  examples: [
    {
      id: "basic-request-id",
      title: "Forwarding a request id to the app",
      level: "basic",
      language: "typescript",
      filename: "proxy.ts",
      code: `import { NextResponse, type NextRequest } from 'next/server'

export function proxy(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID()

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-request-id', requestId)

  const response = NextResponse.next({ request: { headers: requestHeaders } }) // upstream
  response.headers.set('x-request-id', requestId)                              // to browser
  return response
}

export const config = { matcher: '/((?!_next/static|_next/image|favicon.ico).*)' }`,
      explanation: "The same id is attached to the request (so Server Components and Route Handlers can log it via `headers()`) and to the response (so a support engineer can correlate a user's report with server logs). Note the two different APIs for upstream and downstream headers.",
    },
    {
      id: "intermediate-locale",
      title: "Redirecting to a locale prefix",
      level: "intermediate",
      language: "typescript",
      filename: "proxy.ts",
      code: `import { NextResponse, type NextRequest } from 'next/server'
import { match } from '@formatjs/intl-localematcher'
import Negotiator from 'negotiator'

const locales = ['en-US', 'fr', 'nl']
const defaultLocale = 'en-US'

function getLocale(request: NextRequest) {
  const headers = { 'accept-language': request.headers.get('accept-language') ?? '' }
  const languages = new Negotiator({ headers }).languages()
  return match(languages, locales, defaultLocale)
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const hasLocale = locales.some((l) => pathname === \`/\${l}\` || pathname.startsWith(\`/\${l}/\`))
  if (hasLocale) return

  request.nextUrl.pathname = \`/\${getLocale(request)}\${pathname}\`
  return NextResponse.redirect(request.nextUrl) // /products → /fr/products
}

export const config = { matcher: ['/((?!_next|api|.*\\\\..*).*)'] }`,
      explanation: "This is the pattern from the internationalization guide: if the URL has no locale, negotiate one from `Accept-Language` and redirect. All routes live under `app/[lang]/`. The matcher skips internals, API routes and any path containing a dot (static files).",
    },
    {
      id: "model-proxy-decisions",
      title: "Modelling matcher + proxy decisions",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Plain-object model of what a proxy function decides for each request.
const matcher = /^\\/(?!_next\\/static|_next\\/image|favicon\\.ico).*/;

function proxy(req) {
  const { pathname } = req;
  if (pathname.startsWith("/dashboard") && !req.cookies.session) {
    return { type: "redirect", status: 307, location: "/login?from=" + encodeURIComponent(pathname) };
  }
  if (pathname === "/pricing" && req.cookies.bucket === "b") {
    return { type: "rewrite", destination: "/pricing/variant-b" };
  }
  return { type: "next", requestHeaders: { "x-pathname": pathname } };
}

const requests = [
  { pathname: "/_next/static/chunk.js", cookies: {} },
  { pathname: "/dashboard/settings", cookies: {} },
  { pathname: "/pricing", cookies: { bucket: "b" } },
  { pathname: "/blog", cookies: { session: "abc" } },
];

for (const req of requests) {
  if (!matcher.test(req.pathname)) {
    console.log(req.pathname, "-> skipped by matcher");
    continue;
  }
  console.log(req.pathname, "->", proxy(req));
}`,
      expectedOutput: `/_next/static/chunk.js -> skipped by matcher
/dashboard/settings -> { type: 'redirect', status: 307, location: '/login?from=%2Fdashboard%2Fsettings' }
/pricing -> { type: 'rewrite', destination: '/pricing/variant-b' }
/blog -> { type: 'next', requestHeaders: { 'x-pathname': '/blog' } }`,
      explanation: "The matcher runs first, so static chunks never reach the function. The dashboard request has no session cookie and is redirected (a new request follows). The pricing request is rewritten: the user still sees `/pricing` but gets variant B. Everything else continues with an extra request header the app can read.",
    },
    {
      id: "real-world-auth-gate",
      title: "Real-world: optimistic auth gate with a signed session cookie",
      level: "real-world",
      language: "typescript",
      filename: "proxy.ts",
      code: `import { NextResponse, type NextRequest } from 'next/server'
import { decrypt } from '@/lib/session' // jose jwtVerify: no database call

const protectedPrefixes = ['/dashboard', '/settings']
const publicOnly = ['/login', '/signup']

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname
  const isProtected = protectedPrefixes.some((p) => path.startsWith(p))
  const isPublicOnly = publicOnly.includes(path)

  // Optimistic check: verify the cookie's signature only (fast, no DB)
  const session = await decrypt(request.cookies.get('session')?.value)

  if (isProtected && !session?.userId) {
    return NextResponse.redirect(new URL(\`/login?from=\${encodeURIComponent(path)}\`, request.nextUrl))
  }
  if (isPublicOnly && session?.userId) {
    return NextResponse.redirect(new URL('/dashboard', request.nextUrl))
  }
  return NextResponse.next()
}

export const config = {
  // Skip API routes, static files, images and prefetch requests
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|.*\\\\.png$).*)',
      missing: [{ type: 'header', key: 'next-router-prefetch' }],
    },
  ],
}`,
      explanation: "This mirrors the authentication guide's optional Proxy step. It only reads and verifies the signed cookie, so it is fast. It is deliberately **not** the security boundary: the Data Access Layer re-verifies the session and checks permissions before any data is read or mutated. Excluding prefetch requests avoids running the check for every visible `<Link>`.",
    },
  ],

  visualization: {
    id: "next-request-lifecycle",
    caption: "Watch where Proxy sits: after `next.config` headers and redirects, before filesystem and dynamic routes. Try a redirect (a new request starts) versus a rewrite (the same request is served by another route).",
  },

  internals: `### Build time

Next.js compiles \`proxy.ts\` as a separate entry with its own bundle, independent of your pages. The \`matcher\` is read statically and converted (via path-to-regexp) into regular expressions stored in the build manifest, which is why matcher values must be literals.

### Request time

The server (or an adapter's routing layer, possibly at the CDN) checks the URL against the compiled matchers. On a match it constructs a \`NextRequest\` (a Web \`Request\` with \`nextUrl\` and \`cookies\` helpers) and invokes your function. Next.js strips internal RSC headers (\`rsc\`, \`next-router-state-tree\`, \`next-router-prefetch\`) from \`request.headers\` so HTML and RSC requests are handled the same way; \`NextResponse.rewrite\` propagates them automatically.

The returned response is interpreted with special headers: \`x-middleware-rewrite\` tells the router which path to render, \`x-middleware-next\` means continue, \`x-middleware-request-*\` carries overridden request headers. Redirects are returned to the client as 3xx responses. Even if \`_next/data\` is excluded by a negative matcher, Proxy still runs for those Pages Router data routes so protected pages cannot leak through their JSON endpoints.`,

  mistakes: [
    {
      title: "No matcher, so Proxy blocks static assets",
      explanation: "Without a matcher Proxy runs for `_next/static`, `_next/image` and `public/` files. An auth redirect then redirects CSS/JS requests to `/login` and the login page renders unstyled.",
      wrong: { language: "typescript", code: `export function proxy(req: NextRequest) {\n  if (!req.cookies.has('session')) return NextResponse.redirect(new URL('/login', req.url))\n}\n// no config.matcher` },
      right: { language: "typescript", code: `export const config = {\n  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|login).*)'],\n}` },
    },
    {
      title: "Sending 'request' headers to the client",
      explanation: "`NextResponse.next({ headers })` sets **response** headers visible to the browser. To forward data to your app, use the `request` option.",
      wrong: { language: "typescript", code: `return NextResponse.next({ headers: { 'x-user-role': role } }) // leaks to the browser` },
      right: { language: "typescript", code: `const h = new Headers(req.headers)\nh.set('x-user-role', role)\nreturn NextResponse.next({ request: { headers: h } })` },
    },
    {
      title: "Using Proxy as the only authorization check",
      explanation: "A matcher change, a refactor that moves a Server Function to another route, or a direct POST can bypass Proxy. Always verify the session and permissions next to the data access as well.",
    },
    {
      title: "Querying the database on every request",
      explanation: "Proxy runs for every matched navigation and prefetch. A database lookup here multiplies latency and load. Verify a signed cookie instead, and do the full lookup in the DAL (which can be deduplicated per request with `React.cache`).",
      wrong: { language: "typescript", code: `const user = await db.user.findUnique({ where: { sessionId } }) // every request` },
      right: { language: "typescript", code: `const session = await decrypt(req.cookies.get('session')?.value) // signature only` },
    },
  ],

  bestPractices: [
    "Always define a matcher that excludes `_next/static`, `_next/image`, static files and, where appropriate, API routes and prefetches.",
    "Prefer `redirects()`/`rewrites()`/`headers()` in `next.config` for static rules; use Proxy only when the decision needs request data.",
    "Keep Proxy fast: no database queries or slow fetches; verify signed cookies or use an edge-friendly key-value store.",
    "Treat Proxy checks as optimistic and repeat authorization in the Data Access Layer, Server Actions and Route Handlers.",
    "Forward context to the app with request headers (`NextResponse.next({ request: { headers } })`), not response headers.",
    "Compose logic from small imported modules inside the single `proxy.ts` and unit-test it with `next/experimental/testing/server`.",
    "Migrate `middleware.ts` to `proxy.ts` with the codemod, keeping `middleware.ts` only if you truly need the Edge runtime.",
  ],

  interview: [
    {
      question: "What is the difference between a redirect and a rewrite in Proxy?",
      answer: "A redirect returns a 3xx response; the browser makes a new request and the URL bar changes. A rewrite serves the content of a different internal path within the same request; the URL bar keeps the original URL. Rewrites are used for A/B tests, multi-tenant hostnames and proxying; redirects for moved content, auth gates and locale prefixes.",
      level: "intermediate",
    },
    {
      question: "Why was middleware renamed to proxy in Next.js 16?",
      answer: "'Middleware' suggested Express-style handler chains and encouraged doing application work there. The feature actually behaves like a network proxy in front of the app (it can run separately, even at the CDN) and is meant as a last resort for request-level routing decisions. The rename clarifies that. In v16 the file is `proxy.ts`, the function is `proxy`, and it runs on Node.js only; a codemod handles the migration.",
      level: "intermediate",
    },
    {
      question: "Is it safe to implement authorization only in Proxy?",
      answer: "No. Proxy is good for optimistic redirects, but it can be bypassed by matcher gaps, Server Functions posting to excluded paths, rewrites and direct requests. Authorization must be enforced where data is read or changed: a Data Access Layer called by Server Components, Server Actions and Route Handlers.",
      level: "advanced",
    },
    {
      question: "How do you pass information from Proxy to a Server Component?",
      answer: "Set request headers with `NextResponse.next({ request: { headers } })` and read them with `headers()` in the Server Component. Cookies, rewrites to a URL containing the value, or search params also work. Globals don't, because Proxy may run in a separate invocation.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "matcher-model",
      title: "Implement a path matcher with param modifiers",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`matchPath(pattern, pathname)\` modelling the \`source\` syntax of a Proxy matcher. This is a **full-path** model (like path-to-regexp): the whole pathname must be consumed. Return \`null\` if it doesn't match, otherwise an object of params.

Pattern segments (split on \`/\`) can be:
- a literal (\`about\`): must equal the path segment;
- \`:name\`: exactly one segment → string;
- \`:name?\`: zero or one segment → string, or the key is **omitted** when absent;
- \`:name*\`: zero or more segments → array of strings (\`[]\` when none);
- \`:name+\`: one or more segments → array of strings.

Modifiers \`?\`, \`*\` and \`+\` only appear on the **last** pattern segment. Ignore empty segments, so a trailing slash in the path doesn't matter.`,
      requirements: ["Full-path matching", "Correct handling of the four param forms", "Return null on mismatch"],
      input: `matchPath("/docs/:path*", "/docs/guides/caching")`,
      expectedOutput: `{ path: [ 'guides', 'caching' ] }`,
      starter: `function matchPath(pattern, pathname) {
  // Prefix check: too permissive and returns no params.
  return pathname.startsWith(pattern.replace(/\\/:.*$/, "")) ? {} : null;
}
`,
      hints: [
        "Split both strings with `.split('/').filter(Boolean)` and walk the pattern segments with an index into the path segments.",
        "For a param, read the modifier with `/[?*+]$/` and strip it to get the name.",
        "`*` and `+` take `segs.slice(j)`; after the loop require `j === segs.length` for a full match.",
      ],
      tests: [
        { description: "literal match", call: `matchPath("/about", "/about")`, expected: {} },
        { description: "full-path: sub-path does not match a literal", call: `matchPath("/about", "/about/team")`, expected: null },
        { description: "named param", call: `matchPath("/blog/:slug", "/blog/hello")`, expected: { slug: "hello" } },
        { description: "star with segments", call: `matchPath("/docs/:path*", "/docs/guides/caching")`, expected: { path: ["guides", "caching"] } },
        { description: "star with zero segments", call: `matchPath("/docs/:path*", "/docs")`, expected: { path: [] } },
        { description: "plus requires one segment", call: `matchPath("/files/:rest+", "/files")`, expected: null, hidden: true },
        { description: "optional present and absent", call: `[matchPath("/shop/:cat?", "/shop/"), matchPath("/shop/:cat?", "/shop/shoes")]`, expected: [{}, { cat: "shoes" }], hidden: true },
        { description: "mismatched literal and extra segment", call: `[matchPath("/blog/:slug", "/news/a"), matchPath("/blog/:slug", "/blog/a/b")]`, expected: [null, null], hidden: true },
      ],
      solution: `function matchPath(pattern, pathname) {
  const pat = pattern.split("/").filter(Boolean);
  const segs = pathname.split("/").filter(Boolean);
  const params = {};
  let j = 0;

  for (const p of pat) {
    if (!p.startsWith(":")) {
      if (segs[j] !== p) return null;
      j++;
      continue;
    }
    const mod = /[?*+]$/.test(p) ? p.slice(-1) : "";
    const name = mod ? p.slice(1, -1) : p.slice(1);

    if (mod === "*" || mod === "+") {
      const rest = segs.slice(j);
      if (mod === "+" && rest.length === 0) return null;
      params[name] = rest;
      j = segs.length;
    } else if (mod === "?") {
      if (j < segs.length) params[name] = segs[j++];
    } else {
      if (j >= segs.length) return null;
      params[name] = segs[j++];
    }
  }
  return j === segs.length ? params : null;
}`,
      explanation: "The function walks pattern and path segments in lockstep. Literals must be equal, `:name` consumes exactly one segment, `?` consumes one if available, and `*`/`+` consume the rest (with `+` requiring at least one). The final `j === segs.length` check enforces full-path matching, which is why `/about` does not match `/about/team`: use `/about/:path*` to include sub-paths. Next.js compiles matchers with path-to-regexp at build time; this model captures the same modifier semantics.",
    },
    {
      kind: "code",
      id: "run-proxy",
      title: "Write the decision logic of an auth + A/B proxy",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`runProxy(req)\` where \`req\` is \`{ pathname, cookies }\` (\`cookies\` is a plain object). Return one of:
- \`{ type: "next" }\`
- \`{ type: "redirect", location }\`
- \`{ type: "rewrite", destination }\`

Rules, checked in order:
1. Paths starting with \`/_next/\` or whose last segment contains a \`.\` (static files) → \`next\`.
2. \`/dashboard\` or anything under \`/dashboard/\` without a \`session\` cookie → redirect to \`/login?from=\` + \`encodeURIComponent(pathname)\`.
3. \`/login\` **with** a \`session\` cookie → redirect to \`/dashboard\`.
4. \`/pricing\` with cookie \`bucket\` equal to \`"b"\` → rewrite to \`/pricing/b\`.
5. Otherwise → \`next\`.`,
      requirements: ["Rules evaluated in order", "`/dashboardx` is not under `/dashboard`", "Query value is URL-encoded"],
      input: `runProxy({ pathname: "/dashboard/billing", cookies: {} })`,
      expectedOutput: `{ type: 'redirect', location: '/login?from=%2Fdashboard%2Fbilling' }`,
      starter: `function runProxy(req) {
  return { type: "next" };
}
`,
      hints: [
        "Get the last segment with `pathname.split('/').pop()`.",
        "`pathname === '/dashboard' || pathname.startsWith('/dashboard/')` avoids matching `/dashboardx`.",
      ],
      tests: [
        { description: "protected path without session redirects", call: `runProxy({ pathname: "/dashboard/billing", cookies: {} })`, expected: { type: "redirect", location: "/login?from=%2Fdashboard%2Fbilling" } },
        { description: "protected path with session continues", call: `runProxy({ pathname: "/dashboard", cookies: { session: "s1" } })`, expected: { type: "next" } },
        { description: "logged-in user visiting login", call: `runProxy({ pathname: "/login", cookies: { session: "s1" } })`, expected: { type: "redirect", location: "/dashboard" } },
        { description: "A/B rewrite", call: `runProxy({ pathname: "/pricing", cookies: { bucket: "b" } })`, expected: { type: "rewrite", destination: "/pricing/b" } },
        { description: "static files and internals skip", call: `[runProxy({ pathname: "/_next/static/a.js", cookies: {} }), runProxy({ pathname: "/dashboard/logo.png", cookies: {} })]`, expected: [{ type: "next" }, { type: "next" }], hidden: true },
        { description: "/dashboardx is not protected and bucket a is not rewritten", call: `[runProxy({ pathname: "/dashboardx", cookies: {} }), runProxy({ pathname: "/pricing", cookies: { bucket: "a" } })]`, expected: [{ type: "next" }, { type: "next" }], hidden: true },
      ],
      solution: `function runProxy(req) {
  const { pathname, cookies } = req;
  const last = pathname.split("/").pop() || "";
  if (pathname.startsWith("/_next/") || last.includes(".")) return { type: "next" };

  const underDashboard = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  if (underDashboard && !cookies.session) {
    return { type: "redirect", location: "/login?from=" + encodeURIComponent(pathname) };
  }
  if (pathname === "/login" && cookies.session) return { type: "redirect", location: "/dashboard" };
  if (pathname === "/pricing" && cookies.bucket === "b") return { type: "rewrite", destination: "/pricing/b" };
  return { type: "next" };
}`,
      explanation: "The order matters: asset skipping first (in a real app the matcher does this before the function runs), then auth redirects, then experiments. Checking `=== '/dashboard' || startsWith('/dashboard/')` prevents accidental prefix matches, a classic Proxy bug. In real code the session check would verify a signed cookie, and the dashboard pages would check again in the DAL.",
    },
  ],

  quiz: [
    {
      id: "q-px-order",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which runs **before** Proxy for an incoming request?",
      options: ["Filesystem routes", "`redirects` from `next.config`", "Dynamic routes like `/blog/[slug]`", "`afterFiles` rewrites"],
      answer: 1,
      optionNotes: ["Filesystem routes are checked after Proxy and `beforeFiles` rewrites.", null, "Dynamic routes come later in the chain.", "`afterFiles` rewrites come after filesystem routes."],
      explanation: "Order: next.config headers → next.config redirects → Proxy → beforeFiles rewrites → filesystem → afterFiles → dynamic routes → fallback.",
    },
    {
      id: "q-px-rewrite",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "Proxy returns `NextResponse.rewrite(new URL('/pricing/b', request.url))` for a visit to `/pricing`. What URL does the user see?",
      options: ["/pricing", "/pricing/b", "/pricing?variant=b", "The browser receives a 307 first"],
      answer: 0,
      optionNotes: [null, "That would be a redirect.", "Nothing adds a query string.", "Rewrites don't send redirects."],
      explanation: "A rewrite serves another path internally while the URL in the browser stays the same.",
    },
    {
      id: "q-px-runtime",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In Next.js 16 you can set `export const runtime = 'edge'` in `proxy.ts`.",
      answer: false,
      explanation: "Proxy always runs on Node.js and setting `runtime` throws. Projects that need Edge can keep the deprecated `middleware.ts` for now.",
    },
    {
      id: "q-px-headers-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A developer wants Server Components to read `x-tenant` via `headers()`, but it shows up in the browser's response headers instead. Which line is wrong?",
      code: { language: "typescript", code: `const h = new Headers(request.headers)\nh.set('x-tenant', tenant)\nreturn NextResponse.next({ headers: h })` },
      options: ["`new Headers(request.headers)`", "`h.set('x-tenant', tenant)`", "`NextResponse.next({ headers: h })`: it should be `{ request: { headers: h } }`", "Server Components cannot read headers"],
      answer: 2,
      optionNotes: ["Cloning the incoming headers is correct.", "Setting the value is correct.", null, "`headers()` from `next/headers` reads request headers."],
      explanation: "The top-level `headers` option sets response headers. Forward request headers with `request: { headers }`.",
    },
    {
      id: "q-px-limits",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which are appropriate jobs for Proxy? (Select all that apply)",
      options: [
        "Redirecting visitors without a session cookie away from `/dashboard`",
        "Loading the user's orders from the database to pass to the page",
        "Rewriting `/pricing` to an experiment variant based on a cookie",
        "Being the only check that a user may delete a project",
      ],
      answers: [0, 2],
      optionNotes: [null, "Slow data fetching on every request belongs in Server Components.", null, "Authorization must be enforced next to the mutation."],
      explanation: "Proxy suits fast, request-level routing decisions. Data loading and real authorization belong in the app's data layer.",
    },
    {
      id: "q-px-codemod",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In Next.js 16, `middleware.ts` is renamed to which file?",
      accepted: ["proxy.ts", "proxy.js", "proxy"],
      explanation: "The file and the exported function are renamed to `proxy`; `npx @next/codemod@canary middleware-to-proxy .` performs the migration.",
    },
  ],

  recap: [
    "`proxy.ts` (formerly `middleware.ts`) runs before routing for every request matched by `config.matcher`.",
    "It can continue (`next`), redirect, rewrite, set request/response headers and cookies, or answer directly.",
    "Matchers support `:param`, `*`, `+`, `?`, regex groups with negative lookahead, and `has`/`missing` conditions; values must be constants.",
    "Forward data upstream with `NextResponse.next({ request: { headers } })`; top-level `headers` go to the browser.",
    "Keep it fast and optimistic: no slow data fetching, no caching directives, never the only authorization check.",
    "Since v16 Proxy runs on Node.js only; the Edge runtime requires the deprecated `middleware.ts`.",
  ],

  flashcards: [
    { id: "fc-px-def", kind: "definition", front: "Proxy (Next.js 16)", back: "A single `proxy.ts` function that runs before routing to redirect, rewrite, modify headers/cookies or respond. Formerly Middleware." },
    { id: "fc-px-rw", kind: "concept", front: "Redirect vs rewrite", back: "Redirect: 3xx, new request, URL changes. Rewrite: same request, different internal route, URL unchanged." },
    { id: "fc-px-matcher", kind: "syntax", front: "Matcher excluding internals", back: "`'/((?!api|_next/static|_next/image|favicon.ico).*)'`" },
    { id: "fc-px-headers", kind: "mistake", front: "`NextResponse.next({ headers })` sends headers where?", back: "To the browser. Use `NextResponse.next({ request: { headers } })` to forward to the app." },
    { id: "fc-px-auth", kind: "interview", front: "Can Proxy be your authorization layer?", back: "No: only optimistic checks. Enforce authorization next to data in the DAL, actions and Route Handlers." },
  ],

  references: [
    { label: "Next.js: Proxy (getting started)", url: "https://nextjs.org/docs/app/getting-started/proxy" },
    { label: "Next.js: proxy.js API reference", url: "https://nextjs.org/docs/app/api-reference/file-conventions/proxy" },
    { label: "Next.js: Version 16 upgrade guide (middleware to proxy)", url: "https://nextjs.org/docs/app/guides/upgrading/version-16" },
    { label: "Next.js: NextResponse", url: "https://nextjs.org/docs/app/api-reference/functions/next-response" },
  ],
};

export default proxy;
