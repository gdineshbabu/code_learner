import type { Lesson } from "@/types/content";

const deploymentAndEnvironment: Lesson = {
  slug: "deployment-and-environment",
  title: "Deployment, Environment Variables and Self-Hosting",
  level: "expert",
  minutes: 45,
  summary: "Choose a deployment target, manage build-time and runtime environment variables correctly, and run Next.js reliably on your own infrastructure.",
  objectives: [
    "Compare Node.js server, Docker (standalone), static export and platform adapters",
    "Explain how `.env` files are loaded and why `NEXT_PUBLIC_` variables are frozen at build time",
    "Configure caching, encryption keys and deployment IDs for multi-instance self-hosting",
    "Avoid common production pitfalls: buffered streaming, missing `sharp`, unshared caches and version skew",
  ],
  keyConcepts: ["next build / next start", "output: 'standalone'", "Static export", "Adapters", ".env load order", "NEXT_PUBLIC_ inlining", "Cache handlers", "NEXT_SERVER_ACTIONS_ENCRYPTION_KEY", "deploymentId", "Version skew"],

  what: `**Deployment** turns your app into running infrastructure. \`next build\` produces an optimized \`.next\` directory: prerendered HTML/RSC payloads (static shells), server code for request-time rendering, Route Handlers, Server Functions and Proxy, and hashed static assets. How you run that output defines the deployment target:

| Target | Command / config | Supports |
|---|---|---|
| **Node.js server** | \`next build\` + \`next start\` | all features |
| **Docker** | Node server in a container, ideally \`output: 'standalone'\` | all features |
| **Static export** | \`output: 'export'\` → \`out/\` folder of HTML/CSS/JS | only features that need no server |
| **Adapters** | platform-specific build adapters | platform-dependent |

**Environment variables** configure the same build differently per environment (database URLs, API keys, feature flags).`,

  why: `Most production incidents in Next.js deployments are not rendering bugs but **operational** mistakes: a public API URL baked into a Docker image built for staging, secrets accidentally exposed with a \`NEXT_PUBLIC_\` prefix, three containers each with their own ISR cache serving different versions of a page, Server Actions failing with "Failed to find Server Action" after a rolling deploy, or streaming silently disabled by an nginx buffer.

Understanding what is decided at **build time** versus **runtime**, and what state each instance keeps, lets you pick the right target and configure it once, correctly.`,

  how: `1. **Build.** \`next build\` loads env files, compiles server and client bundles (Turbopack by default in 16), inlines \`NEXT_PUBLIC_*\` values into client code, prerenders everything that can be prerendered, and writes the output. With \`output: 'standalone'\`, it also traces imports and copies only the required \`node_modules\` into \`.next/standalone\` with a minimal \`server.js\`.
2. **Start.** \`next start\` (or \`node .next/standalone/server.js\`) serves static files, prerendered pages and request-time renders. Server code reads \`process.env\` **at runtime** for non-public variables.
3. **Cache.** Each instance keeps an ISR/data cache on local disk and in memory by default; the image optimizer caches resized images on disk. Multiple instances need a shared cache handler.
4. **Deploy.** Every instance of one release must share the same build output, the same Server Actions encryption key and the same deployment ID; otherwise clients and servers from different builds disagree.`,

  subtopics: [
    {
      title: "Choosing a deployment target",
      body: `- **Node.js server**: any host that runs Node.js 20.9+ (the Next.js 16 minimum). Supports every feature including Proxy, ISR, Server Actions, image optimization, streaming and \`after()\`.
- **Docker**: the same server, packaged. Use \`output: 'standalone'\` to cut image size dramatically, then copy \`public/\` and \`.next/static\` next to the standalone server (or serve them from a CDN).
- **Static export** (\`output: 'export'\`): pure files on any static host or CDN. Not supported: Proxy, Server Actions, ISR, cookies, rewrites/redirects/headers, Route Handlers that read the request, dynamic routes without \`generateStaticParams\` (or with \`dynamicParams: true\`), intercepting routes, and default image optimization (use a custom loader or \`unoptimized\`).
- **Adapters**: platforms integrate through the Build Adapters API (alpha in 16) or their own tooling; feature support such as Partial Prerendering depends on the platform.`,
    },
    {
      title: "Environment variables: load order and build-time inlining",
      body: `Next.js loads \`.env*\` files from the project root (not \`src/\`) into \`process.env\`. A variable is looked up in this order, stopping at the first hit:

1. \`process.env\` (the real environment)
2. \`.env.$(NODE_ENV).local\`
3. \`.env.local\` (**not** loaded when \`NODE_ENV\` is \`test\`)
4. \`.env.$(NODE_ENV)\`
5. \`.env\`

\`NODE_ENV\` is \`development\` for \`next dev\` and \`production\` for other commands unless set. Commit \`.env\`, \`.env.development\`, \`.env.production\` defaults; never commit \`.env*.local\`.

Variables are **server-only** by default. Prefixing with \`NEXT_PUBLIC_\` makes Next.js **replace** \`process.env.NEXT_PUBLIC_X\` with the literal value **at build time** in client bundles. Consequences: the value is frozen into the build (one Docker image cannot serve staging and production with different public values), and dynamic lookups such as \`process.env[name]\` are never inlined.`,
      code: {
        language: "bash",
        filename: ".env",
        code: `# Server-only: readable in Server Components, Route Handlers, Server Actions, Proxy
DATABASE_URL=postgres://localhost:5432/app
STRIPE_SECRET_KEY=sk_test_xxx

# Inlined into client JavaScript at build time: never put secrets here
NEXT_PUBLIC_ANALYTICS_ID=G-123456

# Reference other variables with $
API_ORIGIN=https://api.acme.com
API_URL=$API_ORIGIN/v2`,
      },
    },
    {
      title: "Runtime configuration (and what was removed)",
      body: `For values that must change **per environment without rebuilding**, read non-public variables on the server at request time. With Cache Components, call \`await connection()\` (or read a request-time API) before reading \`process.env\` in a component so the value is not captured in a prerender; then pass the value to Client Components as props, or expose it through a small Route Handler.

> [!WARNING]
> **Removed in Next.js 16:** \`serverRuntimeConfig\` and \`publicRuntimeConfig\` in \`next.config.js\` (and \`next/config\`'s \`getConfig\`) no longer exist. Use environment variables read on the server instead. Also removed in 16: the \`next lint\` command (run ESLint directly) and AMP support.

Tools and scripts outside Next.js (tests, ORMs, seed scripts) can load env files the same way with \`loadEnvConfig\` from \`@next/env\`.`,
    },
    {
      title: "Self-hosting multiple instances",
      body: `A single \`next start\` instance with a persistent disk works out of the box. Once you run several containers or ephemeral instances, configure:

- **Shared cache.** By default ISR pages and data cache live on each instance's disk and memory, so pods diverge. Set \`cacheHandler\` (with \`cacheMaxMemorySize: 0\`) to a handler backed by Redis/S3, and \`cacheHandlers\` for \`'use cache: remote'\`. Implement \`refreshTags()\` so \`revalidateTag\` on one instance invalidates all.
- **Server Actions encryption key.** Each build generates a random key for encrypting closed-over action variables. Set \`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY\` (base64, 16/24/32 bytes) at build time so every instance and rebuild agrees.
- **Deployment ID / version skew.** Set \`deploymentId\` so assets carry \`?dpl=\` and navigations send \`x-deployment-id\`; on mismatch the client does a hard reload instead of requesting chunks that no longer exist. Use the same build for all instances (or a consistent \`generateBuildId\`).
- **Streaming.** Reverse proxies and load balancers must not buffer responses (for nginx send \`X-Accel-Buffering: no\`), otherwise the static shell and streamed content arrive together.
- **Images.** \`sharp\` is used by \`next start\` for optimization; each instance caches optimized images on disk, so a CDN in front helps.
- **Graceful shutdown.** On \`SIGTERM\`, Next.js finishes in-flight requests and pending \`after()\` callbacks; give the platform a 10–30 s drain period.`,
    },
  ],

  syntax: {
    body: "A production `next.config.ts` for containerized, multi-instance self-hosting.",
    code: {
      language: "typescript",
      filename: "next.config.ts",
      code: `import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',                         // minimal server + traced node_modules
  deploymentId: process.env.DEPLOYMENT_VERSION, // version-skew protection
  cacheHandler: require.resolve('./cache-handler.js'), // shared ISR/data cache (Redis)
  cacheMaxMemorySize: 0,                         // disable per-instance memory cache
  async headers() {
    return [{ source: '/:path*{/}?', headers: [{ key: 'X-Accel-Buffering', value: 'no' }] }]
  },
}

export default nextConfig`,
    },
  },

  examples: [
    {
      id: "server-env",
      title: "Server-only vs public variables",
      level: "basic",
      language: "tsx",
      filename: "app/checkout/page.tsx",
      code: `import Stripe from 'stripe'
import { PayButton } from './pay-button' // 'use client'

// Server Component: secret stays on the server
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

export default async function Checkout() {
  const session = await stripe.checkout.sessions.create({ /* ... */ })
  return <PayButton sessionId={session.id} />
}

// pay-button.tsx ('use client') can read only NEXT_PUBLIC_ values:
// const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`,
      explanation: "In a Client Component, `process.env.STRIPE_SECRET_KEY` would be `undefined` (it is not inlined). Secrets are used on the server and only derived, safe values (a session id) are passed down.",
    },
    {
      id: "inline-model",
      title: "Modelling NEXT_PUBLIC_ inlining",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// What the bundler does to client code during \`next build\` (simplified)
function inlinePublicEnv(source, buildEnv) {
  return source.replace(/process\\.env\\.(NEXT_PUBLIC_[A-Z0-9_]+)/g, (match, key) =>
    key in buildEnv ? JSON.stringify(buildEnv[key]) : match
  );
}

const clientCode = [
  "track(process.env.NEXT_PUBLIC_ANALYTICS_ID)",
  "connect(process.env.DATABASE_URL)",
  "const k = 'NEXT_PUBLIC_ANALYTICS_ID'; track(process.env[k])",
].join("\\n");

const built = inlinePublicEnv(clientCode, { NEXT_PUBLIC_ANALYTICS_ID: "G-STAGING", DATABASE_URL: "postgres://secret" });
console.log(built);`,
      expectedOutput: `track("G-STAGING")
connect(process.env.DATABASE_URL)
const k = 'NEXT_PUBLIC_ANALYTICS_ID'; track(process.env[k])`,
      explanation: "Only literal `process.env.NEXT_PUBLIC_*` references are replaced, with the value present **at build time** (`G-STAGING`). Promoting this bundle to production keeps the staging ID. Server-only variables are left alone, so in the browser they read as `undefined`, and dynamic lookups are never inlined.",
    },
    {
      id: "dockerfile",
      title: "Multi-stage Dockerfile with standalone output",
      level: "advanced",
      language: "dockerfile",
      filename: "Dockerfile",
      code: `FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Public values and the action key are build-time inputs
ARG NEXT_PUBLIC_ANALYTICS_ID
ARG NEXT_SERVER_ACTIONS_ENCRYPTION_KEY
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S nextjs && adduser -S nextjs -G nextjs
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]`,
      explanation: "The runner image contains only the traced server bundle, static assets and `public/`, running as a non-root user. Secrets such as `DATABASE_URL` are injected when the container starts and read at request time; `NEXT_PUBLIC_*` values must be provided as build args because they are inlined during `npm run build`.",
    },
    {
      id: "runtime-config",
      title: "Real-world: one image, many environments",
      level: "real-world",
      language: "tsx",
      filename: "app/layout.tsx",
      code: `import { connection } from 'next/server'
import { Suspense } from 'react'
import { ConfigProvider } from './config-provider' // 'use client' context

async function RuntimeConfig({ children }: { children: React.ReactNode }) {
  await connection() // read env at request time, not during prerendering
  const config = {
    apiUrl: process.env.PUBLIC_API_URL!,      // not NEXT_PUBLIC_: not inlined
    featureFlags: (process.env.FLAGS ?? '').split(','),
  }
  return <ConfigProvider value={config}>{children}</ConfigProvider>
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>
        <Suspense fallback={null}>
          <RuntimeConfig>{children}</RuntimeConfig>
        </Suspense>
      </body>
    </html>
  )
}`,
      explanation: "Values that differ between staging and production are read on the server at request time and handed to the client through a context provider, so the same Docker image can be promoted across environments. The trade-off: this part of the tree is request-time, so keep it small or expose the config through a cached Route Handler instead.",
    },
  ],

  internals: `### What \`next build\` writes

\`.next/\` contains \`server/\` (compiled route modules, prerendered HTML and RSC payloads for static shells, Route Handler and Proxy bundles), \`static/\` (content-hashed JS/CSS/media served with \`Cache-Control: public, max-age=31536000, immutable\`), manifests mapping routes and Server Action IDs to modules, and \`cache/\` (build cache, image cache, ISR entries when self-hosting). With \`output: 'standalone'\`, \`@vercel/nft\` traces which files each route imports and copies them into \`.next/standalone\`, which is why the standalone folder runs without a full \`npm install\`.

### Cache-Control headers

Prerendered, revalidatable output is served with \`s-maxage=<revalidate>, stale-while-revalidate\`; fully static pages are \`public\`; pages using request-time APIs are \`private, no-cache, no-store, max-age=0, must-revalidate\` so CDNs never share personalized HTML.

### Why keys and IDs must match across instances

Server Action IDs and the encryption of closed-over variables are derived per build. If instance A (old build) rendered a form and instance B (new build or different key) receives the POST, B cannot find or decrypt the action. \`deploymentId\` lets the client detect that it talks to a different release and fall back to a full page load.`,

  mistakes: [
    {
      title: "Putting secrets in `NEXT_PUBLIC_` variables",
      explanation: "Anything prefixed with `NEXT_PUBLIC_` is inlined into JavaScript that every visitor downloads. Secrets must stay unprefixed and be used only in server code.",
      wrong: { language: "bash", code: `NEXT_PUBLIC_STRIPE_SECRET_KEY=sk_live_123` },
      right: { language: "bash", code: `STRIPE_SECRET_KEY=sk_live_123\nNEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_123` },
    },
    {
      title: "Expecting `NEXT_PUBLIC_` values to change after the build",
      explanation: "Changing `NEXT_PUBLIC_API_URL` in a container's environment has no effect on client code that was already built: the old value is inlined. Rebuild per environment or read a server-only variable at runtime and pass it down.",
      wrong: { language: "bash", code: `docker run -e NEXT_PUBLIC_API_URL=https://prod.api app:staging-build` },
      right: { language: "bash", code: `docker build --build-arg NEXT_PUBLIC_API_URL=https://prod.api -t app:prod .` },
    },
    {
      title: "Scaling out without a shared cache or consistent keys",
      explanation: "Three replicas each regenerate ISR pages independently, `revalidateTag` only clears one of them, and Server Actions fail across instances. Configure a shared cache handler, `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` and `deploymentId` before scaling horizontally.",
    },
    {
      title: "Using `serverRuntimeConfig`/`publicRuntimeConfig` in Next.js 16",
      explanation: "These options were removed in Next.js 16. Migrate to environment variables read on the server (with `connection()` when the value must be read per request).",
      wrong: { language: "javascript", code: `module.exports = { publicRuntimeConfig: { apiUrl: process.env.API_URL } }` },
      right: { language: "tsx", code: `await connection()\nconst apiUrl = process.env.API_URL // read on the server at request time` },
    },
  ],

  bestPractices: [
    "Use `output: 'standalone'` for containers, run as a non-root user and serve `.next/static` from a CDN with long-lived caching.",
    "Keep secrets server-only; review every `NEXT_PUBLIC_` variable as public information.",
    "Build once per environment for public values, or read runtime values on the server so one image can be promoted.",
    "Before running more than one instance, configure a shared `cacheHandler`/`cacheHandlers`, `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` and `deploymentId`.",
    "Put a reverse proxy in front of `next start` for TLS, rate limiting and payload limits, with response buffering disabled for streaming.",
    "Cache `.next/cache` in CI between builds to speed up incremental builds.",
  ],

  interview: [
    {
      question: "Why can't you change `NEXT_PUBLIC_API_URL` at container start time?",
      answer: "Next.js inlines `process.env.NEXT_PUBLIC_*` references into the client bundles during `next build`. The running container serves already-built JavaScript containing the literal value. To vary it per environment, rebuild with the right value or read a server-only variable at request time and pass it to the client.",
      level: "intermediate",
    },
    {
      question: "What changes when you go from one self-hosted instance to several?",
      answer: "State that was local must be shared or made consistent: the ISR/data cache (custom `cacheHandler`, `cacheHandlers` for `use cache: remote`, and `refreshTags` for tag coordination), the Server Actions encryption key (`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`), the build ID/deployment ID for version skew, and the image cache (often fronted by a CDN). All instances must run the same build.",
      level: "expert",
    },
    {
      question: "When would you choose `output: 'export'`, and what do you give up?",
      answer: "When the site can be fully generated at build time and you want to host plain files on a CDN or object storage. You lose anything needing a server at request time: Proxy, Server Actions, ISR, cookies, request-reading Route Handlers, rewrites/redirects/headers, intercepting routes, dynamic params not listed in `generateStaticParams`, and default image optimization.",
      level: "intermediate",
    },
    {
      question: "In which order does Next.js resolve an environment variable?",
      answer: "`process.env` first, then `.env.$(NODE_ENV).local`, `.env.local` (skipped in test), `.env.$(NODE_ENV)`, and finally `.env`; the first definition found wins.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "load-env",
      title: "Resolve environment variables like Next.js",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`loadEnv(files, mode, processEnv)\`:

- \`files\` maps file names to parsed objects, e.g. \`{ ".env": { A: "1" }, ".env.local": { A: "2" } }\`. Missing files are simply absent.
- \`mode\` is \`"development"\`, \`"production"\` or \`"test"\`.
- Resolve every variable using the documented precedence (first hit wins): \`processEnv\`, \`.env.<mode>.local\`, \`.env.local\` (**skipped** when mode is \`"test"\`), \`.env.<mode>\`, \`.env\`.
- Return \`{ server, client }\`: \`server\` contains **all** resolved variables; \`client\` contains only keys starting with \`NEXT_PUBLIC_\`.`,
      requirements: ["Apply the five-level precedence", "Skip .env.local in test mode", "Expose only NEXT_PUBLIC_ keys to the client", "Do not mutate the inputs"],
      input: `loadEnv({ ".env": { API: "a", NEXT_PUBLIC_X: "1" }, ".env.local": { API: "b" } }, "development", {})`,
      expectedOutput: `{ server: { API: "b", NEXT_PUBLIC_X: "1" }, client: { NEXT_PUBLIC_X: "1" } }`,
      starter: `function loadEnv(files, mode, processEnv) {
  const server = { ...files[".env"], ...processEnv };
  return { server, client: server };
}
`,
      hints: [
        "List the sources from lowest to highest priority, then spread them in that order so later (higher priority) sources overwrite earlier ones.",
        "Lowest → highest: `.env`, `.env.<mode>`, `.env.local` (not in test), `.env.<mode>.local`, `processEnv`.",
        "Build `client` with `Object.entries(server).filter(([k]) => k.startsWith(\"NEXT_PUBLIC_\"))`.",
      ],
      tests: [
        { description: ".env.local overrides .env", call: `loadEnv({ ".env": { API: "a", NEXT_PUBLIC_X: "1" }, ".env.local": { API: "b" } }, "development", {})`, expected: { server: { API: "b", NEXT_PUBLIC_X: "1" }, client: { NEXT_PUBLIC_X: "1" } } },
        { description: "process.env wins over every file", call: `loadEnv({ ".env": { DB: "file" }, ".env.production.local": { DB: "local" } }, "production", { DB: "real" })`, expected: { server: { DB: "real" }, client: {} } },
        { description: "mode-specific local beats .env.local", call: `loadEnv({ ".env.local": { A: "local" }, ".env.development.local": { A: "dev-local" }, ".env.development": { A: "dev" } }, "development", {})`, expected: { server: { A: "dev-local" }, client: {} } },
        { description: "test mode ignores .env.local", call: `loadEnv({ ".env": { A: "base" }, ".env.local": { A: "local" }, ".env.test": { B: "t" } }, "test", {})`, expected: { server: { A: "base", B: "t" }, client: {} } },
        { description: "other modes' files are ignored", call: `loadEnv({ ".env.production": { NEXT_PUBLIC_API: "prod" }, ".env.development": { NEXT_PUBLIC_API: "dev" } }, "production", {})`, expected: { server: { NEXT_PUBLIC_API: "prod" }, client: { NEXT_PUBLIC_API: "prod" } }, hidden: true },
      ],
      solution: `function loadEnv(files, mode, processEnv) {
  const sources = [
    files[".env"],
    files[\`.env.\${mode}\`],
    mode === "test" ? undefined : files[".env.local"],
    files[\`.env.\${mode}.local\`],
    processEnv,
  ];
  const server = {};
  for (const source of sources) Object.assign(server, source || {});
  const client = Object.fromEntries(
    Object.entries(server).filter(([key]) => key.startsWith("NEXT_PUBLIC_"))
  );
  return { server, client };
}`,
      explanation: "Assigning sources from lowest to highest priority is equivalent to \"look up in order and stop at the first hit\". `.env.local` is skipped in tests so every developer gets identical test results. Filtering by prefix models which values Next.js may inline into client bundles; everything else exists only on the server.",
    },
    {
      kind: "code",
      id: "static-export-check",
      title: "Check whether an app can be statically exported",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`checkStaticExport(app)\` returning an array of reasons why \`output: 'export'\` would fail (empty array if it is fine). \`app\` has boolean flags and lists. Check, in this order:

1. \`app.usesProxy\` → \`"proxy"\`
2. \`app.serverActions\` → \`"server actions"\`
3. \`app.usesCookies\` → \`"cookies"\`
4. \`app.isr\` → \`"incremental static regeneration"\`
5. \`app.defaultImageLoader\` → \`"image optimization with the default loader"\`
6. For each entry in \`app.dynamicRoutes\` (\`{ path, hasGenerateStaticParams, dynamicParams }\`): if it has no \`generateStaticParams\` or \`dynamicParams\` is \`true\` → \`"dynamic route without full static params: <path>"\`.`,
      requirements: ["Return reasons in the documented order", "Handle a missing dynamicRoutes list", "Return an empty array for exportable apps"],
      input: `checkStaticExport({ usesProxy: true, dynamicRoutes: [] })`,
      expectedOutput: `["proxy"]`,
      starter: `function checkStaticExport(app) {
  return app.usesProxy ? ["proxy"] : [];
}
`,
      hints: ["Use an array of `[flag, message]` pairs for the boolean checks.", "Default `app.dynamicRoutes` to `[]` before looping."],
      tests: [
        { description: "proxy is not supported", call: `checkStaticExport({ usesProxy: true, dynamicRoutes: [] })`, expected: ["proxy"] },
        { description: "fully static blog is fine", call: `checkStaticExport({ dynamicRoutes: [{ path: "/blog/[slug]", hasGenerateStaticParams: true, dynamicParams: false }] })`, expected: [] },
        { description: "several problems in order", call: `checkStaticExport({ serverActions: true, defaultImageLoader: true, usesCookies: true, dynamicRoutes: [{ path: "/u/[id]", hasGenerateStaticParams: false }] })`, expected: ["server actions", "cookies", "image optimization with the default loader", "dynamic route without full static params: /u/[id]"] },
        { description: "dynamicParams true fails even with static params", call: `checkStaticExport({ isr: true, dynamicRoutes: [{ path: "/p/[id]", hasGenerateStaticParams: true, dynamicParams: true }] })`, expected: ["incremental static regeneration", "dynamic route without full static params: /p/[id]"], hidden: true },
        { description: "missing dynamicRoutes", call: `checkStaticExport({})`, expected: [], hidden: true },
      ],
      solution: `function checkStaticExport(app) {
  const checks = [
    ["usesProxy", "proxy"],
    ["serverActions", "server actions"],
    ["usesCookies", "cookies"],
    ["isr", "incremental static regeneration"],
    ["defaultImageLoader", "image optimization with the default loader"],
  ];
  const reasons = checks.filter(([flag]) => app[flag]).map(([, message]) => message);
  for (const route of app.dynamicRoutes || []) {
    if (!route.hasGenerateStaticParams || route.dynamicParams === true) {
      reasons.push("dynamic route without full static params: " + route.path);
    }
  }
  return reasons;
}`,
      explanation: "A static export has no server at request time, so every feature that needs one (Proxy, actions, cookies, ISR, on-demand image resizing, rendering unknown params) is rejected. Listing them up front is a useful pre-migration check before moving a site to static hosting.",
    },
    {
      kind: "self-check",
      id: "deploy-checklist",
      title: "Prepare a three-replica Kubernetes deployment",
      difficulty: "hard",
      language: "yaml",
      prompt: "Your Next.js 16 app (Server Actions, ISR via `use cache`, `revalidateTag` from a CMS webhook, streaming dashboards) will run as three replicas behind nginx. Write the configuration changes and deployment steps needed for correct behaviour.",
      requirements: ["Shared cache with tag coordination", "Consistent action encryption and deployment id", "Streaming through nginx", "Correct env handling"],
      hints: ["List every piece of state that a single instance keeps locally.", "Think about what differs between builds and what clients remember between requests."],
      checklist: [
        "`output: 'standalone'` image built once and deployed to all replicas",
        "`cacheHandler` + `cacheMaxMemorySize: 0` and `cacheHandlers` (for `use cache: remote`) backed by Redis, with `refreshTags` implemented",
        "`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` provided at build time from a secret",
        "`deploymentId` set from the release version",
        "nginx configured not to buffer (`X-Accel-Buffering: no` or `proxy_buffering off`)",
        "Secrets injected at runtime as server-only env vars; public values provided as build args",
        "Readiness probe and a termination grace period of 10–30 s for graceful shutdown",
      ],
      solution: `# next.config.ts
output: 'standalone', deploymentId: process.env.RELEASE,
cacheHandler: require.resolve('./cache-handler.js'), cacheMaxMemorySize: 0,
cacheHandlers: { remote: require.resolve('./remote-cache.js') }

# CI
docker build --build-arg NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=$KEY \\
  --build-arg NEXT_PUBLIC_ANALYTICS_ID=$GA --build-arg RELEASE=$SHA -t app:$SHA .

# k8s Deployment (excerpt)
replicas: 3
terminationGracePeriodSeconds: 30
env: [{ name: DATABASE_URL, valueFrom: { secretKeyRef: { name: app, key: db } } },
      { name: REDIS_URL, valueFrom: { secretKeyRef: { name: app, key: redis } } }]

# nginx
proxy_buffering off;  # or add_header X-Accel-Buffering no`,
      explanation: "Every piece of per-instance state is either shared (cache, tags), made deterministic (encryption key, deployment id, one build) or isolated per request. Without these, replicas serve divergent content and Server Actions fail across instances, which only shows up under load-balanced traffic.",
    },
  ],

  quiz: [
    {
      id: "q-env-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`NODE_ENV=production`. `API_URL` is defined in `.env` (`a`), `.env.production` (`b`) and `.env.local` (`c`), and not in the real environment. Which value is used?",
      options: ["a", "b", "c", "undefined: conflicting definitions"],
      answer: 2,
      optionNotes: [".env has the lowest priority.", "`.env.local` is checked before `.env.production`.", null, "The first match in the lookup order wins."],
      explanation: "Lookup order: `process.env`, `.env.production.local`, `.env.local`, `.env.production`, `.env`. `.env.local` is found first.",
    },
    {
      id: "q-public-runtime",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Setting `NEXT_PUBLIC_API_URL` when starting an already-built container changes the value used in Client Components.",
      answer: false,
      explanation: "Public variables are inlined at build time. Runtime changes only affect server code reading non-inlined variables.",
    },
    {
      id: "q-multi-instance",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "After scaling from one to four instances, users report \"Failed to find Server Action\" and pages that show different content on refresh. Which changes address this? (Select all that apply)",
      options: [
        "Set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` consistently at build time",
        "Configure a shared cache handler and tag coordination",
        "Switch to `output: 'export'`",
        "Deploy the same build with a `deploymentId` to all instances",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Static export does not support Server Actions at all.", null],
      explanation: "Action decryption and IDs must match across instances, caches must be shared so revalidation is consistent, and version skew must be detected with a deployment ID.",
    },
    {
      id: "q-standalone",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which `output` value makes `next build` produce a minimal server with only the traced `node_modules`, ideal for Docker?",
      accepted: ["standalone", "'standalone'", "\"standalone\""],
      explanation: "`output: 'standalone'` writes `.next/standalone/server.js` plus required dependencies; copy `.next/static` and `public` alongside it.",
    },
    {
      id: "q-streaming-nginx",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Self-hosted behind nginx, a page with Suspense boundaries shows nothing until all data has loaded, although it streams locally. What is the likely cause?",
      options: ["Suspense is not supported when self-hosting", "nginx buffers the response; disable buffering (e.g. `X-Accel-Buffering: no`)", "`NODE_ENV` is production", "The page needs `'use client'`"],
      answer: 1,
      explanation: "Streaming works with `next start`, but buffering proxies or load balancers collect the whole response before forwarding it.",
    },
    {
      id: "q-runtime-config",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What replaces `publicRuntimeConfig` in Next.js 16?",
      options: ["`next/config` with `getConfig()`", "Environment variables read on the server (e.g. after `connection()`), passed to the client as props", "`NEXT_PUBLIC_` variables set at container start", "Nothing: runtime configuration is impossible"],
      answer: 1,
      explanation: "`serverRuntimeConfig`/`publicRuntimeConfig` were removed. Read env vars on the server at request time and pass derived values down.",
    },
  ],

  recap: [
    "Targets: `next start` (all features), Docker with `output: 'standalone'`, static export (no server features), platform adapters.",
    "Env lookup: `process.env` → `.env.<mode>.local` → `.env.local` (not in test) → `.env.<mode>` → `.env`.",
    "`NEXT_PUBLIC_` values are inlined at build time and frozen; everything else is server-only and read at runtime.",
    "Next.js 16 removed `serverRuntimeConfig`/`publicRuntimeConfig`, `next lint` and AMP.",
    "Multiple instances need a shared cache handler with tag coordination, a fixed `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` and a `deploymentId`.",
    "Disable proxy buffering for streaming, keep `sharp` available for images, and allow graceful shutdown for `after()` work.",
  ],

  flashcards: [
    { id: "fc-env-order", kind: "definition", front: "Next.js env lookup order", back: "`process.env`, `.env.$(NODE_ENV).local`, `.env.local` (not in test), `.env.$(NODE_ENV)`, `.env`." },
    { id: "fc-public-inline", kind: "concept", front: "What happens to `process.env.NEXT_PUBLIC_X` in client code?", back: "It is replaced with the literal build-time value during `next build`." },
    { id: "fc-action-key", kind: "interview", front: "Why set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`?", back: "Each build generates a random key; all instances must share one key to decrypt Server Action closures." },
    { id: "fc-export-limits", kind: "mistake", front: "Name four features unavailable with `output: 'export'`", back: "Proxy, Server Actions, ISR, cookies (also request-reading Route Handlers, rewrites/redirects, default image optimization)." },
    { id: "fc-skew", kind: "concept", front: "What does `deploymentId` do?", back: "Tags assets and navigation requests with the release; on mismatch the client performs a hard reload, preventing version skew." },
  ],

  references: [
    { label: "Next.js: Deploying", url: "https://nextjs.org/docs/app/getting-started/deploying" },
    { label: "Next.js: Self-hosting", url: "https://nextjs.org/docs/app/guides/self-hosting" },
    { label: "Next.js: Environment variables", url: "https://nextjs.org/docs/app/guides/environment-variables" },
    { label: "Next.js: Static exports", url: "https://nextjs.org/docs/app/guides/static-exports" },
    { label: "Next.js: output config", url: "https://nextjs.org/docs/app/api-reference/config/next-config-js/output" },
    { label: "Next.js 16 upgrade guide", url: "https://nextjs.org/docs/app/guides/upgrading/version-16" },
  ],
};

export default deploymentAndEnvironment;
