import type { Lesson } from "@/types/content";

const routeHandlers: Lesson = {
  slug: "route-handlers",
  title: "Route Handlers, File Uploads and API Integrations",
  level: "advanced",
  minutes: 40,
  summary: "Build HTTP endpoints with route.ts using Web Request/Response: methods, params, caching, CORS, webhooks, streaming, file uploads and the Backend-for-Frontend pattern.",
  objectives: [
    "Create Route Handlers for multiple HTTP methods and read params, query strings, headers and bodies",
    "Decide when to use a Route Handler instead of a Server Action",
    "Explain how GET handlers are cached with Cache Components and in the previous model",
    "Verify webhook signatures and handle file uploads safely",
    "Use Route Handlers as a Backend-for-Frontend in front of external APIs",
  ],
  keyConcepts: ["route.ts", "Web Request/Response", "NextRequest/NextResponse", "RouteContext", "405 Method Not Allowed", "CORS", "Webhook signature", "ReadableStream", "multipart/form-data", "Presigned URL", "Backend-for-Frontend"],

  what: `A **Route Handler** is a \`route.ts\` (or \`route.js\`) file inside \`app/\` that exports functions named after HTTP methods: \`GET\`, \`POST\`, \`PUT\`, \`PATCH\`, \`DELETE\`, \`HEAD\` and \`OPTIONS\`. Each function receives a standard Web [\`Request\`](https://developer.mozilla.org/docs/Web/API/Request) and returns a [\`Response\`](https://developer.mozilla.org/docs/Web/API/Response). The folder path is the URL, exactly like pages: \`app/api/orders/[id]/route.ts\` answers \`/api/orders/42\`.

Route Handlers are the App Router replacement for **API Routes** (\`pages/api/*\`) from the Pages Router. They return raw HTTP responses (JSON, files, streams, redirects) rather than UI.`,

  why: `Not every client is your React UI. Mobile apps, partner integrations, payment providers sending **webhooks**, cron jobs, RSS readers and OAuth callbacks all need a plain HTTP endpoint with a stable URL, explicit status codes and headers. Server Actions are POST-only, tied to your pages, dispatched sequentially and return React payloads, so they are the wrong tool for those callers.

Route Handlers give you that HTTP surface inside the same project, sharing your data layer, auth helpers and environment variables. They are also the natural place for a **Backend-for-Frontend (BFF)**: one server-side endpoint that hides API keys, aggregates several upstream services and shapes the data the browser needs.`,

  how: `1. At build time Next.js maps every \`route.ts\` to a URL in the same tree as pages. A \`route.ts\` cannot live in the same segment as a \`page.tsx\`, because both would claim every HTTP verb for that URL.
2. When a request arrives, routing (including Proxy) runs first, then Next.js calls the exported function matching the method. An unsupported method gets an automatic **405 Method Not Allowed**. If you export \`GET\` but not \`HEAD\`, Next.js answers \`HEAD\` using \`GET\`; if you omit \`OPTIONS\`, Next.js answers it with an \`Allow\` header listing your methods.
3. The handler gets \`(request, context)\`. \`context.params\` is a **Promise** of the dynamic segments (since v15; sync access removed in v16), typed with the generated \`RouteContext<'/path/[id]'>\` helper.
4. You return a \`Response\` (or \`NextResponse\`, which adds helpers such as \`NextResponse.json\`, \`redirect\`, \`rewrite\` and a \`cookies\` API).
5. Route Handlers do **not** participate in layouts or client-side navigation. Link to them with a plain \`<a>\`, not \`<Link>\`.`,

  subtopics: [
    {
      title: "Requests, params and responses",
      body: `Inside a handler you have the full Web platform: \`await request.json()\`, \`await request.formData()\`, \`await request.text()\`, \`request.headers.get('authorization')\`. Use \`NextRequest\` when you want \`request.nextUrl.searchParams\` or \`request.cookies\`. Next.js helpers from \`next/headers\` (\`cookies()\`, \`headers()\`) work too and are async.

Return \`Response.json(data, { status: 201 })\` for JSON, \`new Response(body, { headers })\` for anything else, or \`Response.redirect(url, 307)\`. Always set an explicit status for errors (400 for bad input, 401/403 for auth, 404, 409 for conflicts, 422 for validation) so non-browser clients can react correctly.`,
      code: {
        language: "typescript",
        filename: "app/api/orders/[id]/route.ts",
        code: `import type { NextRequest } from 'next/server'
import { getOrderForUser } from '@/lib/dal'

export async function GET(request: NextRequest, ctx: RouteContext<'/api/orders/[id]'>) {
  const { id } = await ctx.params            // params is a Promise
  const include = request.nextUrl.searchParams.get('include')
  const order = await getOrderForUser(id, { include })
  if (!order) return Response.json({ error: 'Not found' }, { status: 404 })
  return Response.json(order)
}`,
      },
    },
    {
      title: "Caching GET handlers: current and previous models",
      body: `Only \`GET\` can be cached; \`POST\`, \`PUT\`, \`PATCH\` and \`DELETE\` never are.

- **With Cache Components (\`cacheComponents: true\`)**, \`GET\` handlers follow the same model as pages. A handler that touches no runtime or uncached data (no \`request\` properties, \`cookies()\`, \`headers()\`, network/DB calls, \`Math.random()\`) is **prerendered at build time**. To include database data in the static response, move the query into a helper with \`'use cache'\` and \`cacheLife\`; the directive cannot be placed directly in the handler body. The \`dynamic\` segment config is not supported in this mode.
- **Previous model (no Cache Components)**: handlers are dynamic by default (since v15). Opt a \`GET\` into static caching with \`export const dynamic = 'force-static'\`, and refresh it with \`export const revalidate = 60\`.

> [!NOTE]
> In Next.js 14, \`GET\` handlers without request-time data were cached by default. Next.js 15 flipped that default, which is why older tutorials do not mention \`force-static\`.`,
    },
    {
      title: "Webhooks, CORS and streaming",
      body: `**Webhooks** (Stripe, GitHub, a CMS) POST events to your handler. Read the **raw body** with \`await request.text()\`, compute an HMAC with your shared secret and compare it to the signature header with a constant-time comparison *before* parsing JSON. Reject stale timestamps to block replays, make processing **idempotent** (store event ids), respond quickly with 2xx, and push slow work to a queue or \`after()\`. A typical use is calling \`revalidateTag(tag, 'max')\` when CMS content changes.

**CORS**: browsers on other origins need \`Access-Control-Allow-Origin\` and a preflight \`OPTIONS\` response. Set headers per handler, or centrally in \`proxy.ts\` or \`next.config\` \`headers()\`. Only echo origins from an allow-list.

**Streaming**: return \`new Response(readableStream)\` to send data as it is produced, for example tokens from an LLM, server-sent events or a large CSV export, without buffering everything in memory.`,
    },
    {
      title: "File uploads",
      body: `There are three common shapes:

1. **Small files through the app**: \`const form = await request.formData(); const file = form.get('avatar')\` gives a \`File\` with \`name\`, \`size\` and \`type\`. Validate size and MIME type (and ideally the magic bytes) before storing. Server Actions can accept files too, but the whole file is held in memory and the action body is capped at **1MB** by default.
2. **Large files streamed**: read \`request.body\` as a stream and pipe it to storage so memory stays flat.
3. **Direct-to-storage (recommended for large files)**: a Route Handler authenticates the user, validates the declared size/type and returns a short-lived **presigned URL** (S3, R2, GCS). The browser uploads straight to storage, and a second call (or a storage event webhook) records the object. Your server never proxies the bytes.

Never trust the client-supplied file name or extension: generate your own storage key, and serve user uploads from a separate domain or with \`Content-Disposition: attachment\` to avoid stored XSS.`,
    },
    {
      title: "Route Handlers vs Server Actions vs Pages Router API Routes",
      body: `| Need | Use |
|---|---|
| Form submission or mutation from your own UI | Server Action |
| Public/partner API, mobile app, webhook, OAuth callback | Route Handler |
| Data reads for the UI | Server Components (not an internal API call) |
| Custom status codes, headers, streaming, file downloads | Route Handler |

**Legacy:** in the Pages Router, endpoints live in \`pages/api/*.ts\` and use Node-style \`(req, res)\` handlers (\`res.status(200).json(...)\`). They still work in Next.js 16 and can coexist with \`app/\`, but new endpoints should be Route Handlers using Web \`Request\`/\`Response\`.

> [!WARNING]
> Don't \`fetch('/api/...')\` your own Route Handler from a Server Component. It adds a network hop and loses type safety; call the shared data function directly.`,
    },
  ],

  syntax: {
    body: "A `route.ts` exports one async function per supported HTTP method.",
    code: {
      language: "typescript",
      filename: "app/api/items/route.ts",
      code: `import { NextResponse, type NextRequest } from 'next/server'

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q') ?? ''
  return NextResponse.json({ q, items: await searchItems(q) })
}

export async function POST(request: Request) {
  const body = await request.json()
  const item = await createItem(body)
  return Response.json(item, { status: 201, headers: { Location: \`/api/items/\${item.id}\` } })
}

// No PUT export: PUT /api/items → 405 Method Not Allowed`,
    },
  },

  examples: [
    {
      id: "basic-health",
      title: "A health-check endpoint",
      level: "basic",
      language: "typescript",
      filename: "app/api/health/route.ts",
      code: `import { connection } from 'next/server'
import { db } from '@/lib/db'

export async function GET() {
  await connection() // always run at request time, never prerender
  try {
    await db.$queryRaw\`SELECT 1\`
    return Response.json({ status: 'ok' })
  } catch {
    return Response.json({ status: 'degraded' }, { status: 503 })
  }
}`,
      explanation: "Load balancers poll this URL. `connection()` makes the intent explicit: the response must reflect the live database, not a build-time prerender. Returning 503 lets the orchestrator take the instance out of rotation.",
    },
    {
      id: "webhook-verify",
      title: "Verifying a signed webhook and revalidating content",
      level: "intermediate",
      language: "typescript",
      filename: "app/api/webhooks/cms/route.ts",
      code: `import { createHmac, timingSafeEqual } from 'node:crypto'
import { revalidateTag } from 'next/cache'

export async function POST(request: Request) {
  const raw = await request.text() // raw body: needed for the signature
  const signature = request.headers.get('x-cms-signature') ?? ''
  const expected = createHmac('sha256', process.env.CMS_WEBHOOK_SECRET!).update(raw).digest('hex')

  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return new Response('Invalid signature', { status: 401 })
  }

  const event = JSON.parse(raw) as { type: string; slug: string }
  if (event.type === 'entry.published') {
    revalidateTag(\`post-\${event.slug}\`, 'max') // stale-while-revalidate
    revalidateTag('posts', 'max')
  }
  return Response.json({ received: true })
}`,
      explanation: "The signature is computed over the exact bytes received, so the body must be read as text before parsing. `timingSafeEqual` prevents timing attacks. `updateTag` is not available in Route Handlers, so content invalidation uses `revalidateTag` with the recommended `'max'` profile (or `{ expire: 0 }` if stale content must never be served).",
    },
    {
      id: "model-dispatch",
      title: "Modelling method dispatch, 405 and HEAD",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A tiny model of how Next.js picks the exported function for a method.
const handlers = {
  GET: (req) => ({ status: 200, headers: {}, body: "list of items" }),
  POST: (req) => ({ status: 201, headers: {}, body: "created " + req.body }),
};

function handle(handlers, req) {
  if (handlers[req.method]) return handlers[req.method](req);
  if (req.method === "HEAD" && handlers.GET) {
    const res = handlers.GET(req);
    return { ...res, body: null }; // same headers, no body
  }
  const allow = Object.keys(handlers).join(", ");
  if (req.method === "OPTIONS") return { status: 204, headers: { Allow: allow }, body: null };
  return { status: 405, headers: { Allow: allow }, body: null };
}

console.log(handle(handlers, { method: "GET" }).status);
console.log(handle(handlers, { method: "POST", body: "book" }).body);
console.log(handle(handlers, { method: "HEAD" }));
console.log(handle(handlers, { method: "DELETE" }));`,
      expectedOutput: `200
created book
{ status: 200, headers: {}, body: null }
{ status: 405, headers: { Allow: 'GET, POST' }, body: null }`,
      explanation: "Each exported function owns one verb. A missing verb produces 405 with an `Allow` header so clients know what is supported. `HEAD` reuses `GET` without a body. This simplified model mirrors the framework's behaviour, which also answers `OPTIONS` automatically when you don't export it.",
    },
    {
      id: "presigned-upload",
      title: "Real-world: direct-to-storage uploads with presigned URLs",
      level: "real-world",
      language: "typescript",
      filename: "app/api/uploads/route.ts",
      code: `import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { verifySession } from '@/lib/dal'

const s3 = new S3Client({ region: process.env.AWS_REGION })
const Body = z.object({
  contentType: z.enum(['image/png', 'image/jpeg', 'application/pdf']),
  size: z.number().int().positive().max(20 * 1024 * 1024), // 20MB
})

export async function POST(request: Request) {
  const session = await verifySession()
  const parsed = Body.safeParse(await request.json())
  if (!parsed.success) return Response.json({ error: 'Invalid file' }, { status: 422 })

  // Our own key: never use the client's file name as a path
  const key = \`uploads/\${session.userId}/\${randomUUID()}\`
  const url = await getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: process.env.UPLOAD_BUCKET,
      Key: key,
      ContentType: parsed.data.contentType,
      ContentLength: parsed.data.size,
    }),
    { expiresIn: 60 },
  )
  return Response.json({ url, key }, { status: 201 })
}`,
      explanation: "The handler authenticates, validates the declared type and size, and signs a URL valid for 60 seconds that only permits that exact upload. The browser PUTs the file directly to S3, so large files never pass through (or exhaust) your server. A follow-up action records `key` against the user once the upload succeeds.",
    },
    {
      id: "bff-stream",
      title: "Real-world: a BFF endpoint that streams an upstream API",
      level: "real-world",
      language: "typescript",
      filename: "app/api/assistant/route.ts",
      code: `import { verifySession } from '@/lib/dal'

export async function POST(request: Request) {
  await verifySession()
  const { prompt } = await request.json()

  const upstream = await fetch('https://llm.example.com/v1/stream', {
    method: 'POST',
    headers: { Authorization: \`Bearer \${process.env.LLM_API_KEY}\`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
    signal: AbortSignal.timeout(30_000),
  })
  if (!upstream.ok || !upstream.body) {
    return Response.json({ error: 'Upstream failed' }, { status: 502 })
  }

  // Pass the stream through: the browser receives tokens as they arrive
  return new Response(upstream.body, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' },
  })
}`,
      explanation: "The API key never reaches the browser, the endpoint enforces your own auth, a timeout protects your server from a hung upstream, and the upstream `ReadableStream` is piped through without buffering. This is the BFF pattern: shape and secure third-party APIs at your edge.",
    },
  ],

  internals: `### How a route.ts becomes an endpoint

At build time each \`route.ts\` compiles into its own server entry (an "app route" module) registered in the routes manifest next to pages. At runtime the router resolves the URL, runs Proxy, then loads the module and calls \`module[request.method]\`. Next.js wraps the incoming Node.js request in a Web \`Request\` (a \`NextRequest\`), and converts your returned \`Response\` back to the Node.js response, streaming the body if it is a \`ReadableStream\`.

### Static vs dynamic

With Cache Components, a \`GET\` handler is prerendered during the build like a page: Next.js invokes it, and if it completes without touching request data or uncached I/O, the response body and headers are stored as static output. Accessing \`request.url\`, \`request.headers\`, \`cookies()\`, \`headers()\`, \`connection()\`, uncached fetches or random values stops prerendering and the handler runs per request. In the previous model, the \`dynamic\`, \`revalidate\` and \`fetchCache\` segment exports control the same decision.

### Body parsing

\`request.formData()\` buffers and parses the whole multipart body in memory. For large uploads read \`request.body\` (a \`ReadableStream\`) incrementally or use presigned URLs. Platform limits (for example serverless request size limits) apply before your code runs.`,

  mistakes: [
    {
      title: "Putting route.ts next to page.tsx",
      explanation: "Both files claim every HTTP verb for the same URL, so Next.js reports a conflict. Move the handler to a sub-path such as `app/api/...`.",
      wrong: { language: "text", code: `app/products/page.tsx\napp/products/route.ts   ← conflict` },
      right: { language: "text", code: `app/products/page.tsx\napp/api/products/route.ts` },
    },
    {
      title: "Calling your own Route Handler from a Server Component",
      explanation: "Server Components already run on the server. Fetching `/api/...` adds a network hop, needs an absolute URL, and may fail during prerendering. Call the data function directly.",
      wrong: { language: "tsx", code: `export default async function Page() {\n  const res = await fetch('http://localhost:3000/api/products')\n  const products = await res.json()\n}` },
      right: { language: "tsx", code: `import { getProducts } from '@/lib/products'\nexport default async function Page() {\n  const products = await getProducts()\n}` },
    },
    {
      title: "Parsing a webhook body as JSON before verifying the signature",
      explanation: "Re-serialising parsed JSON rarely reproduces the exact bytes that were signed, so verification fails or, worse, developers skip it. Read `request.text()` first, verify, then `JSON.parse`.",
      wrong: { language: "typescript", code: `const event = await request.json()\nverify(JSON.stringify(event), signature)` },
      right: { language: "typescript", code: `const raw = await request.text()\nverify(raw, signature)\nconst event = JSON.parse(raw)` },
    },
    {
      title: "Trusting the uploaded file's name and type",
      explanation: "`file.name` and `file.type` come from the client. Using the name as a storage path enables path traversal and overwrites; trusting `type` lets an HTML file be served as an image. Generate your own key, check size and allowed types, and sniff magic bytes for sensitive flows.",
    },
  ],

  bestPractices: [
    "Use Route Handlers for external consumers (webhooks, mobile, partners) and Server Actions for mutations from your own UI.",
    "Return explicit status codes and JSON error bodies; never leak stack traces or upstream error details.",
    "Authenticate and authorize in every handler; Proxy is only an optimistic first check.",
    "Verify webhook signatures over the raw body with constant-time comparison and make processing idempotent.",
    "Upload large files directly to object storage with short-lived presigned URLs; validate size and type on the server.",
    "Set timeouts (`AbortSignal.timeout`) and retries with backoff for upstream API calls, and keep API keys in server-only env vars.",
    "Know which caching model you are in: `use cache` helpers with Cache Components, `dynamic = 'force-static'` in the previous model.",
  ],

  interview: [
    {
      question: "When would you choose a Route Handler over a Server Action?",
      answer: "When the caller is not your React UI (webhooks, mobile apps, third parties, OAuth callbacks), when you need a GET endpoint, custom status codes or headers, streaming or file downloads, or when requests must run in parallel. Server Actions are POST-only, tied to your pages, sequentially dispatched and return React payloads.",
      level: "intermediate",
    },
    {
      question: "Are Route Handlers cached?",
      answer: "Only GET can be. With Cache Components, a GET handler that uses no runtime or uncached data is prerendered at build time, and uncached data can be included via a `'use cache'` helper. Without Cache Components (v15+), handlers are dynamic by default and you opt in with `export const dynamic = 'force-static'`. In v14, GET handlers were cached by default unless they used request data.",
      level: "advanced",
    },
    {
      question: "How would you securely accept 500MB video uploads?",
      answer: "Don't stream them through the app server. Authenticate in a Route Handler, validate the declared size and type, create a storage key, and return a short-lived presigned (or multipart) upload URL. The browser uploads directly to object storage; a storage event or follow-up call records the object and kicks off processing in a background job.",
      level: "advanced",
    },
    {
      question: "How do Route Handlers differ from Pages Router API Routes?",
      answer: "API Routes (`pages/api`) use Node-style `(req, res)` objects and a single default export. Route Handlers (`app/**/route.ts`) export one function per HTTP method, use the Web `Request`/`Response` APIs, receive `params` as a Promise in the context argument, and integrate with the App Router caching model.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "dispatch-methods",
      title: "Implement method dispatch for a route module",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`dispatch(handlers, req)\`. \`handlers\` is an object whose keys are uppercase method names mapped to functions \`(req) => ({ status, headers, body })\`. \`req\` is \`{ method, body? }\` (method may be lowercase). Rules:

1. Normalise \`req.method\` to uppercase. If a handler exists for it, return its result.
2. \`HEAD\` without a \`HEAD\` handler but with \`GET\`: return the GET result with \`body: null\`.
3. \`OPTIONS\` without an \`OPTIONS\` handler: return \`{ status: 204, headers: { Allow }, body: null }\`.
4. Anything else: \`{ status: 405, headers: { Allow }, body: null }\`.

\`Allow\` is the comma+space-separated list of supported methods in this order: \`GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS\`, including only methods that are handled (HEAD counts if \`GET\` or \`HEAD\` exists; OPTIONS is **always** included).`,
      requirements: ["Case-insensitive methods", "Allow lists methods in the canonical order", "HEAD falls back to GET without a body"],
      input: `dispatch({ GET: () => ({ status: 200, headers: {}, body: "ok" }) }, { method: "delete" })`,
      expectedOutput: `{ status: 405, headers: { Allow: 'GET, HEAD, OPTIONS' }, body: null }`,
      starter: `function dispatch(handlers, req) {
  const handler = handlers[req.method];
  if (handler) return handler(req);
  return { status: 404, headers: {}, body: null };
}
`,
      hints: [
        "Build `Allow` by filtering the canonical order list.",
        "HEAD is supported if `handlers.HEAD || handlers.GET`; OPTIONS is always supported.",
        "Use object spread `{ ...handlers.GET(req), body: null }` for the HEAD fallback.",
      ],
      tests: [
        { description: "calls the matching handler", call: `dispatch({ GET: () => ({ status: 200, headers: {}, body: "ok" }) }, { method: "GET" })`, expected: { status: 200, headers: {}, body: "ok" } },
        { description: "lowercase method is normalised", call: `dispatch({ POST: (r) => ({ status: 201, headers: {}, body: r.body }) }, { method: "post", body: "x" })`, expected: { status: 201, headers: {}, body: "x" } },
        { description: "unsupported method returns 405 with Allow", call: `dispatch({ GET: () => ({ status: 200, headers: {}, body: "ok" }) }, { method: "delete" })`, expected: { status: 405, headers: { Allow: "GET, HEAD, OPTIONS" }, body: null } },
        { description: "HEAD falls back to GET without body", call: `dispatch({ GET: () => ({ status: 200, headers: { "Content-Type": "text/plain" }, body: "ok" }) }, { method: "HEAD" })`, expected: { status: 200, headers: { "Content-Type": "text/plain" }, body: null } },
        { description: "automatic OPTIONS lists methods in canonical order", call: `dispatch({ DELETE: () => ({}), POST: () => ({}), GET: () => ({}) }, { method: "OPTIONS" })`, expected: { status: 204, headers: { Allow: "GET, HEAD, POST, DELETE, OPTIONS" }, body: null }, hidden: true },
        { description: "HEAD without GET is 405", call: `dispatch({ POST: () => ({}) }, { method: "HEAD" })`, expected: { status: 405, headers: { Allow: "POST, OPTIONS" }, body: null }, hidden: true },
      ],
      solution: `function dispatch(handlers, req) {
  const method = String(req.method).toUpperCase();
  if (handlers[method]) return handlers[method](req);

  const order = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];
  const supported = (m) =>
    m === "OPTIONS" || Boolean(handlers[m]) || (m === "HEAD" && Boolean(handlers.GET));
  const Allow = order.filter(supported).join(", ");

  if (method === "HEAD" && handlers.GET) return { ...handlers.GET(req), body: null };
  if (method === "OPTIONS") return { status: 204, headers: { Allow }, body: null };
  return { status: 405, headers: { Allow }, body: null };
}`,
      explanation: "Exact handlers win, then the two framework fallbacks (HEAD via GET, automatic OPTIONS), and finally 405 with an `Allow` header as required by HTTP semantics. Building `Allow` from a fixed order keeps the output deterministic regardless of export order.",
    },
    {
      kind: "code",
      id: "validate-upload",
      title: "Validate an uploaded file",
      difficulty: "easy",
      language: "javascript",
      prompt: `Implement \`validateUpload(file, rules)\`. \`file\` is \`{ name, size, type }\` (as from a \`File\`), \`rules\` is \`{ maxBytes, allowedTypes }\`. Return \`{ ok: true, key }\` or \`{ ok: false, error }\`. Checks, in order:

1. \`size\` is 0 → \`"File is empty"\`
2. \`size > maxBytes\` → \`"File is too large"\`
3. \`type\` not in \`allowedTypes\` → \`"Unsupported file type"\`

On success, \`key\` is a safe storage name: the extension taken from the **type** (\`image/png\` → \`png\`, \`image/jpeg\` → \`jpg\`, \`application/pdf\` → \`pdf\`, otherwise \`bin\`), prefixed with \`"upload."\`, so \`"upload.png"\`. Never reuse \`file.name\`.`,
      requirements: ["Checks run in the documented order", "Never trust the client file name", "Extension derived from the MIME type"],
      input: `validateUpload({ name: "../../etc/passwd.png", size: 1000, type: "image/png" }, { maxBytes: 5000, allowedTypes: ["image/png"] })`,
      expectedOutput: `{ ok: true, key: 'upload.png' }`,
      starter: `function validateUpload(file, rules) {
  return { ok: true, key: file.name };
}
`,
      hints: ["Return early for each failing rule in the given order.", "Use a lookup object `{ 'image/png': 'png', 'image/jpeg': 'jpg', 'application/pdf': 'pdf' }` with a `?? 'bin'` fallback."],
      tests: [
        { description: "valid png ignores the malicious name", call: `validateUpload({ name: "../../etc/passwd.png", size: 1000, type: "image/png" }, { maxBytes: 5000, allowedTypes: ["image/png"] })`, expected: { ok: true, key: "upload.png" } },
        { description: "empty file", call: `validateUpload({ name: "a.png", size: 0, type: "image/png" }, { maxBytes: 5000, allowedTypes: ["image/png"] })`, expected: { ok: false, error: "File is empty" } },
        { description: "too large", call: `validateUpload({ name: "a.png", size: 6000, type: "image/png" }, { maxBytes: 5000, allowedTypes: ["image/png"] })`, expected: { ok: false, error: "File is too large" } },
        { description: "wrong type", call: `validateUpload({ name: "a.html", size: 10, type: "text/html" }, { maxBytes: 5000, allowedTypes: ["image/png"] })`, expected: { ok: false, error: "Unsupported file type" } },
        { description: "jpeg maps to jpg", call: `validateUpload({ name: "x", size: 10, type: "image/jpeg" }, { maxBytes: 50, allowedTypes: ["image/jpeg"] })`, expected: { ok: true, key: "upload.jpg" }, hidden: true },
        { description: "unknown allowed type maps to bin", call: `validateUpload({ name: "x", size: 10, type: "application/zip" }, { maxBytes: 50, allowedTypes: ["application/zip"] })`, expected: { ok: true, key: "upload.bin" }, hidden: true },
      ],
      solution: `function validateUpload(file, rules) {
  if (file.size === 0) return { ok: false, error: "File is empty" };
  if (file.size > rules.maxBytes) return { ok: false, error: "File is too large" };
  if (!rules.allowedTypes.includes(file.type)) return { ok: false, error: "Unsupported file type" };
  const ext = { "image/png": "png", "image/jpeg": "jpg", "application/pdf": "pdf" }[file.type] ?? "bin";
  return { ok: true, key: "upload." + ext };
}`,
      explanation: "Size and type are checked before any storage work, and the storage key is derived from validated data rather than the client's file name, which blocks path traversal. In production you would also add a random id and the user id to the key and, for sensitive flows, sniff the file's magic bytes.",
    },
  ],

  quiz: [
    {
      id: "q-rh-conflict",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`app/dashboard/page.tsx` and `app/dashboard/route.ts` can coexist.",
      answer: false,
      explanation: "A `route.ts` and a `page.tsx` in the same segment would both handle every HTTP verb for that URL, so Next.js treats it as a conflict.",
    },
    {
      id: "q-rh-405",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "`app/api/items/route.ts` exports only `GET` and `POST`. What does `DELETE /api/items` return?",
      options: ["404 Not Found", "405 Method Not Allowed", "500 Internal Server Error", "200 with an empty body"],
      answer: 1,
      optionNotes: ["The route exists; only the method is unsupported.", null, "Nothing threw; the method simply has no handler.", "Next.js does not invent handlers for mutating methods."],
      explanation: "Unsupported methods on an existing route get 405 Method Not Allowed.",
    },
    {
      id: "q-rh-params",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This handler logs `undefined` for `id` in Next.js 16. Why?",
      code: { language: "typescript", code: `export async function GET(req: Request, ctx: RouteContext<'/users/[id]'>) {\n  const id = ctx.params.id\n  console.log(id)\n}` },
      options: ["Route Handlers cannot have dynamic segments", "`params` is a Promise and must be awaited", "The second argument is the response", "`id` is only available in `searchParams`"],
      answer: 1,
      optionNotes: ["Dynamic segments work in Route Handlers.", null, "The second argument is the context object.", "Dynamic segments come from `params`."],
      explanation: "Since v15 `params` is a Promise; v16 removed the synchronous compatibility. Use `const { id } = await ctx.params`.",
    },
    {
      id: "q-rh-cache",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "With Cache Components enabled, which `GET` handlers are prerendered at build time? (Select all that apply)",
      options: [
        "Returns `Response.json({ version: '1.2.0' })`",
        "Reads `request.headers.get('accept-language')`",
        "Returns the result of a helper marked `'use cache'` with `cacheLife('hours')`",
        "Returns `Response.json({ n: Math.random() })`",
      ],
      answers: [0, 2],
      optionNotes: [null, "Reading request properties is runtime data and stops prerendering.", null, "Random values stop prerendering unless they are cached."],
      explanation: "GET handlers follow the page model: static work and cached helpers can be prerendered; runtime request data and random values defer to request time.",
    },
    {
      id: "q-rh-webhook",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A CMS webhook hits your Route Handler when a post is published. Which invalidation call is valid there?",
      options: ["`updateTag('posts')`", "`revalidateTag('posts', 'max')`", "`refresh()`", "`router.refresh()`"],
      answer: 1,
      optionNotes: ["`updateTag` only works inside Server Actions.", null, "`refresh` is for Server Actions and refreshes the caller's router; a webhook has no client router.", "`router.refresh` is a client-side API."],
      explanation: "Route Handlers use `revalidateTag(tag, profile)`; pass `{ expire: 0 }` instead of `'max'` if stale content must not be served.",
    },
    {
      id: "q-rh-upload",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "What is the default request body size limit for a Server Action (write it like `XMB`)?",
      accepted: ["1MB", "1 MB", "1mb"],
      explanation: "Server Action bodies are capped at 1MB by default (`experimental.serverActions.bodySizeLimit`), one reason large uploads go through Route Handlers or presigned URLs.",
    },
  ],

  recap: [
    "`route.ts` exports one function per HTTP method and uses Web `Request`/`Response`; unsupported methods get 405.",
    "`context.params` is a Promise; type it with `RouteContext<'/path/[id]'>`.",
    "A `route.ts` cannot share a segment with `page.tsx`, and Route Handlers don't participate in layouts or `<Link>` navigation.",
    "Only GET can be cached: with Cache Components it is prerendered unless it uses runtime data; previously opt in with `dynamic = 'force-static'`.",
    "Verify webhooks over the raw body, respond fast and process idempotently.",
    "Send large files directly to object storage with presigned URLs; validate size and type and generate your own keys.",
    "Use Route Handlers as a BFF for external APIs; don't call your own API from Server Components. `pages/api` is the legacy equivalent.",
  ],

  flashcards: [
    { id: "fc-rh-def", kind: "definition", front: "Route Handler", back: "An `app/**/route.ts` file exporting HTTP-method functions that take a Web `Request` and return a `Response`." },
    { id: "fc-rh-params", kind: "syntax", front: "Read `[id]` in a Route Handler (v16)", back: "`export async function GET(req, ctx: RouteContext<'/x/[id]'>) { const { id } = await ctx.params }`" },
    { id: "fc-rh-vs-sa", kind: "concept", front: "Route Handler or Server Action for a Stripe webhook?", back: "Route Handler: external caller, needs raw body, custom status codes and signature verification." },
    { id: "fc-rh-legacy", kind: "concept", front: "Pages Router equivalent of Route Handlers?", back: "API Routes in `pages/api`, with Node-style `(req, res)` handlers (legacy)." },
    { id: "fc-rh-upload", kind: "mistake", front: "Why not use `file.name` as the storage key?", back: "It is client-controlled: enables path traversal, overwrites and misleading extensions. Generate your own key." },
  ],

  references: [
    { label: "Next.js: Route Handlers", url: "https://nextjs.org/docs/app/getting-started/route-handlers" },
    { label: "Next.js: route.js API reference", url: "https://nextjs.org/docs/app/api-reference/file-conventions/route" },
    { label: "Next.js: Backend for Frontend guide", url: "https://nextjs.org/docs/app/guides/backend-for-frontend" },
    { label: "MDN: Response", url: "https://developer.mozilla.org/docs/Web/API/Response" },
  ],
};

export default routeHandlers;
