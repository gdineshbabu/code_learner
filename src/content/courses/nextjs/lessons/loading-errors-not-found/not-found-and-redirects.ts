import type { Lesson } from "@/types/content";

const notFoundAndRedirects: Lesson = {
  slug: "not-found-and-redirects",
  title: "Not Found Pages, Redirects and Status Codes",
  level: "intermediate",
  minutes: 35,
  summary: "Render 404, 403 and 401 UIs with notFound(), forbidden() and unauthorized(), redirect with the right status code, and understand why streaming fixes the status once the response starts.",
  objectives: [
    "Use not-found.tsx and notFound() for missing resources and unmatched URLs",
    "Choose between redirect(), permanentRedirect() and next.config redirects",
    "Explain why redirect() and notFound() throw and how that interacts with try/catch",
    "Use forbidden() and unauthorized() behind the experimental authInterrupts flag",
    "Predict the HTTP status code of a response, including when streaming has already started",
  ],
  keyConcepts: ["not-found.tsx", "notFound()", "global-not-found.js", "redirect() 307/303", "permanentRedirect() 308", "next.config redirects", "forbidden() / unauthorized()", "Control-flow exceptions", "Streaming status contract"],

  what: `Next.js provides **navigation interrupts**: functions you call during rendering (or in Server Actions and Route Handlers) that stop the current render and hand control to the framework:

- **\`notFound()\`** renders the nearest \`not-found.tsx\` and, when possible, responds with **404**.
- **\`redirect(url)\`** sends the user elsewhere with a **307** (temporary), or a **303** for progressive-enhancement form submissions to a Server Action.
- **\`permanentRedirect(url)\`** does the same with **308** (permanent).
- **\`forbidden()\`** and **\`unauthorized()\`** render \`forbidden.tsx\` / \`unauthorized.tsx\` with **403** / **401** (experimental, behind \`authInterrupts\`).

A root \`app/not-found.tsx\` also handles **every URL that matches no route**. For redirects known in advance (renamed URLs, migrations), \`next.config.ts\` \`redirects\` run before any rendering.`,

  why: `Status codes are part of your public contract:

- **Search engines** drop 404 pages from the index, transfer ranking through 308/301 redirects and keep the old URL for 307/302. Serving a "Not found" message with status 200 creates *soft 404s* that pollute search results.
- **Clients and caches** behave differently per status: CDNs cache 308s aggressively, browsers re-send POST bodies on 307/308 but switch to GET on 303.
- **Security:** revealing whether a private resource exists (403 vs 404) is a design decision you should make explicitly.
- **UX:** a helpful not-found page with search and links recovers users that a blank error loses.

Getting these right in a streaming framework requires understanding *when* headers are sent, which is the subtle part of this lesson.`,

  how: `All interrupts work by **throwing** a special, framework-recognised error (for example \`notFound()\` throws an error whose digest is \`NEXT_HTTP_ERROR_FALLBACK;404\`; \`redirect()\` throws one with digest \`NEXT_REDIRECT;...\`). Their TypeScript return type is \`never\`, so code after the call does not run.

The framework catches the signal:

1. **Before the response starts** (no Suspense fallback has been sent yet), Next.js can still choose the status code and headers: 404/403/401 with the matching UI, or a real HTTP redirect with a \`Location\` header.
2. **After streaming has started**, the \`200 OK\` status and headers are already on the wire. Next.js then streams the not-found/forbidden UI together with \`<meta name="robots" content="noindex">\`, and turns a redirect into a **client-side redirect** (a meta tag / router navigation).

So the rule of thumb is: **run existence and permission checks before any Suspense boundary renders a fallback**. With Cache Components, the prerendered shell is sent first, so request-time checks inside the page always happen after a 200 has started; to return a real request-time 404 there, check in **Proxy** (\`proxy.ts\`) and rewrite or respond before rendering.`,

  subtopics: [
    {
      title: "not-found.tsx, notFound() and unmatched URLs",
      body: `\`not-found.tsx\` exports a component rendered when \`notFound()\` is called in its segment (or below it). In the component hierarchy it sits *inside* \`loading.tsx\` and \`error.tsx\`, directly around the page.

- Call \`notFound()\` when a dynamic parameter refers to nothing: \`/blog/does-not-exist\`.
- The **root** \`app/not-found.tsx\` additionally renders for any URL that matches no route at all.
- \`not-found.tsx\` components do not receive props; read data with Server Component techniques if you want to show suggestions.

> [!INFO]
> **\`global-not-found.js\`** (experimental, v15.4+, enabled with \`experimental.globalNotFound: true\`) is a full-document 404 that bypasses normal rendering. It is useful for apps with **multiple root layouts** (for example per-route-group roots) or a root layout under \`app/[lang]\`, where there is no single layout to wrap a global 404. It must render its own \`<html>\` and \`<body>\`.`,
      code: {
        language: "tsx",
        filename: "app/blog/[slug]/page.tsx",
        code: `import { notFound } from 'next/navigation'
import { getPostBySlug } from '@/lib/posts'

export default async function PostPage({ params }: PageProps<'/blog/[slug]'>) {
  const { slug } = await params
  const post = await getPostBySlug(slug)
  if (!post) notFound() // type 'never': TypeScript knows post is defined below

  return <article><h1>{post.title}</h1></article>
}`,
      },
    },
    {
      title: "redirect(), permanentRedirect() and config redirects",
      body: `| Tool | Status | When to use |
|---|---|---|
| \`redirect(url)\` | 307 (303 for no-JS form posts to a Server Action) | Request-dependent, temporary: after login, after creating a resource |
| \`permanentRedirect(url)\` | 308 (303 for no-JS form posts) | A canonical URL changed at runtime, e.g. a renamed username |
| \`next.config.ts\` \`redirects\` | 308 (\`permanent: true\`) or 307 | Known in advance; runs before Proxy and before rendering |
| \`NextResponse.redirect\` in \`proxy.ts\` | 307 by default | Needs request data (cookies, geo, headers) before rendering |

Why 307/308 and not 302/301? Browsers historically turned a redirected POST into a GET on 302/301. 307/308 preserve the method. 303 explicitly means "now GET this URL", which is what you want after a form submission.

By default \`redirect\` **pushes** a history entry in Server Actions and **replaces** it elsewhere; pass \`RedirectType.push\`/\`replace\` as the second argument to override. In Client Components, use it during render; in event handlers use \`useRouter().push()\`.`,
      code: {
        language: "typescript",
        filename: "next.config.ts",
        code: `import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Old blog URLs moved permanently: 308, search engines transfer ranking
      { source: '/articles/:slug', destination: '/blog/:slug', permanent: true },
      // Temporary campaign: 307
      { source: '/sale', destination: '/collections/winter', permanent: false },
    ]
  },
}

export default nextConfig`,
      },
    },
    {
      title: "Interrupts are exceptions: try/catch pitfalls",
      body: `Because \`redirect()\`, \`notFound()\`, \`forbidden()\` and \`unauthorized()\` throw, a surrounding \`try/catch\` will **swallow** them if you are not careful, and the redirect silently never happens.

- Call \`redirect()\` **after** the \`try/catch\` block, using a variable set inside it.
- If you must catch broadly, re-throw framework errors with \`unstable_rethrow(error)\` from \`next/navigation\` as the first line of the \`catch\` block.
- Revalidate **before** redirecting: code after \`redirect()\` never runs, so \`revalidatePath()\`/\`updateTag()\` must come first.`,
      code: {
        language: "typescript",
        filename: "app/posts/actions.ts",
        code: `'use server'

import { redirect } from 'next/navigation'
import { updateTag } from 'next/cache'

export async function createPost(formData: FormData) {
  let id: string
  try {
    id = await db.post.create({ title: String(formData.get('title')) })
  } catch {
    return { message: 'Could not save the post' } // expected error: return it
  }
  updateTag('posts')        // must run before redirect()
  redirect(\`/posts/\${id}\`) // outside try/catch: its exception reaches Next.js
}`,
      },
    },
    {
      title: "forbidden() and unauthorized() (experimental)",
      body: `Since v15.1, Next.js offers two more interrupts for authorization flows. They require \`experimental: { authInterrupts: true }\` in \`next.config.ts\`:

- **\`unauthorized()\`** → 401 and \`unauthorized.tsx\`: the user is **not authenticated**; show a login prompt.
- **\`forbidden()\`** → 403 and \`forbidden.tsx\`: the user is authenticated but **not allowed**.

Both inject \`<meta name="robots" content="noindex">\`. They work by throwing, so call them in the render path (a component, or a function a component awaits), in Server Actions or in Route Handlers. A call inside an un-awaited promise throws where nothing catches it and renders nothing.

Without the flag, the usual patterns are \`redirect('/login')\` for unauthenticated users and \`notFound()\` when you prefer not to reveal that a resource exists.`,
      code: {
        language: "tsx",
        filename: "app/admin/page.tsx",
        code: `import { forbidden, unauthorized } from 'next/navigation'
import { verifySession } from '@/lib/dal'

export default async function AdminPage() {
  const session = await verifySession()
  if (!session) unauthorized()            // 401 → app/unauthorized.tsx
  if (session.role !== 'admin') forbidden() // 403 → app/forbidden.tsx
  return <h1>Admin</h1>
}`,
      },
    },
  ],

  syntax: {
    body: "Imports and signatures of the navigation interrupts (all from `next/navigation`).",
    code: {
      language: "typescript",
      code: `import {
  notFound,          // notFound(): never                     → 404 + not-found.tsx
  redirect,          // redirect(path, type?): never          → 307 (303 for no-JS action posts)
  permanentRedirect, // permanentRedirect(path, type?): never → 308 (303 for no-JS action posts)
  forbidden,         // forbidden(): never    → 403 + forbidden.tsx    (experimental.authInterrupts)
  unauthorized,      // unauthorized(): never → 401 + unauthorized.tsx (experimental.authInterrupts)
  unstable_rethrow,  // unstable_rethrow(err): re-throws Next.js control-flow errors inside catch
  RedirectType,      // RedirectType.push | RedirectType.replace
} from 'next/navigation'`,
    },
  },

  examples: [
    {
      id: "basic-not-found",
      title: "A segment-level not-found page",
      level: "basic",
      language: "tsx",
      filename: "app/blog/[slug]/not-found.tsx",
      code: `import Link from 'next/link'

export default function PostNotFound() {
  return (
    <div>
      <h2>We could not find that post</h2>
      <p>It may have been renamed or removed.</p>
      <Link href="/blog">Browse all posts</Link>
    </div>
  )
}`,
      explanation: "When `app/blog/[slug]/page.tsx` calls `notFound()`, this component replaces the page inside the blog layout, so navigation and branding stay. A root `app/not-found.tsx` would additionally handle URLs that match no route at all.",
    },
    {
      id: "redirect-swallowed",
      title: "Why redirect() must not be caught",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class RedirectSignal extends Error {
  constructor(url, status) {
    super("NEXT_REDIRECT");
    this.url = url;
    this.status = status;
  }
}
function redirect(url) {
  throw new RedirectSignal(url, 307); // never returns
}

// The framework wraps every action and turns signals into responses
async function runAction(action) {
  try {
    const result = await action();
    return "returned: " + result;
  } catch (error) {
    if (error instanceof RedirectSignal) return error.status + " -> " + error.url;
    return "500";
  }
}

async function badAction() {
  try {
    const id = 42; // pretend we saved something
    redirect("/posts/" + id);
  } catch (error) {
    return "swallowed " + error.message; // the redirect is lost
  }
}

async function goodAction() {
  let id;
  try {
    id = 42;
  } catch {
    return "could not save";
  }
  redirect("/posts/" + id); // outside try/catch
}

console.log(await runAction(badAction));
console.log(await runAction(goodAction));`,
      expectedOutput: `returned: swallowed NEXT_REDIRECT
307 -> /posts/42`,
      explanation: "`redirect()` communicates with the framework by throwing. A local `catch` intercepts the signal, so the action returns normally and no redirect happens. Moving the call after the `try/catch` (or calling `unstable_rethrow(error)` first in the catch block) lets the signal reach Next.js.",
    },
    {
      id: "status-contract",
      title: "The streaming status contract",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function render(events) {
  let status = null; // null = headers not sent yet
  const log = [];
  for (const event of events) {
    if (event === "fallback" || event === "content") {
      if (status === null) {
        status = 200;
        log.push("headers 200");
      }
      log.push(event === "fallback" ? "stream fallback" : "stream content");
    }
    if (event === "notFound") {
      if (status === null) {
        status = 404;
        log.push("headers 404 + not-found UI");
      } else {
        log.push("stream not-found UI + noindex meta");
      }
    }
  }
  return log.join(" | ");
}

console.log(render(["notFound"]));             // checked before any Suspense fallback
console.log(render(["fallback", "notFound"])); // checked inside a Suspense boundary
console.log(render(["content"]));`,
      expectedOutput: `headers 404 + not-found UI
headers 200 | stream fallback | stream not-found UI + noindex meta
headers 200 | stream content`,
      explanation: "Once the first fallback (from `loading.tsx` or `<Suspense>`) is flushed, the status line is gone. A later `notFound()` can still render the right UI and keep the URL out of search results with a `noindex` meta tag, but the HTTP status stays 200. Place existence checks before the first boundary when the status code matters.",
    },
    {
      id: "check-before-suspense",
      title: "Returning a real 404 before streaming starts",
      level: "advanced",
      language: "tsx",
      filename: "app/post/[slug]/page.tsx",
      code: `import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { PostContent } from './post-content'

export default async function PostPage({ params }: PageProps<'/post/[slug]'>) {
  const { slug } = await params
  const exists = await checkSlugExists(slug) // fast, indexed lookup
  if (!exists) notFound()                    // 404 before any fallback is sent

  return (
    <Suspense fallback={<p>Loading post…</p>}>
      <PostContent slug={slug} />            {/* slow content streams later */}
    </Suspense>
  )
}`,
      explanation: "The cheap existence check runs outside any Suspense boundary, so Next.js has not committed to 200 yet and can answer 404. The expensive content streams afterwards. Note: with Cache Components the prerendered shell is sent first, so for request-time params the docs recommend checking in Proxy to return a true 404.",
    },
    {
      id: "real-world-auth-gate",
      title: "Real world: account area with 401/403 and a renamed handle",
      level: "real-world",
      language: "tsx",
      filename: "app/u/[handle]/settings/page.tsx",
      code: `import { forbidden, notFound, permanentRedirect, unauthorized } from 'next/navigation'
import { verifySession } from '@/lib/dal'
import { findUserByHandle } from '@/lib/users'

export default async function SettingsPage({ params }: PageProps<'/u/[handle]/settings'>) {
  const { handle } = await params
  const user = await findUserByHandle(handle)
  if (!user) notFound()
  if (user.handle !== handle) permanentRedirect(\`/u/\${user.handle}/settings\`) // old alias → 308

  const session = await verifySession()
  if (!session) unauthorized()                  // 401: show login UI
  if (session.userId !== user.id) forbidden()   // 403: someone else's settings

  return <SettingsForm user={user} />
}`,
      explanation: "Each failure maps to a precise status: missing user → 404, renamed handle → 308 (search engines update the canonical URL), anonymous visitor → 401, wrong user → 403. All checks run before any Suspense boundary. Remember that `forbidden`/`unauthorized` need `experimental.authInterrupts`, and that page-level checks are UX; the data layer must still enforce authorization.",
    },
  ],

  internals: `### How interrupts travel

\`notFound()\`, \`forbidden()\` and \`unauthorized()\` throw an error whose \`digest\` starts with \`NEXT_HTTP_ERROR_FALLBACK;\` followed by the status (404, 403, 401). \`redirect()\` and \`permanentRedirect()\` throw one with digest \`NEXT_REDIRECT;<type>;<url>;<status>\`. React propagates them like any error, but Next.js's own boundaries recognise these digests:

- The **HTTP access fallback boundary** (the "not-found boundary" in the hierarchy) catches 404/403/401 signals and renders \`not-found.tsx\`, \`forbidden.tsx\` or \`unauthorized.tsx\`.
- The **redirect boundary** catches redirect signals. On the server, if headers are not yet sent, the renderer converts it into an HTTP response with a \`Location\` header; otherwise it emits markup that makes the client router navigate.

\`error.tsx\` boundaries ignore these digests, which is why a \`notFound()\` never shows your generic error UI.

### Status codes and streaming

HTTP sends the status line and headers before the body. Streaming SSR flushes the body in chunks as Suspense boundaries resolve, so the first flushed chunk (a \`loading.tsx\` or \`<Suspense>\` fallback) fixes the status at 200. Later interrupts add \`<meta name="robots" content="noindex">\` so crawlers treat the page like a 404. With Cache Components the prerendered static shell (plus preload headers for CSS and fonts) is sent immediately, so any request-time check inside the page runs after a 200 has started; interrupts that run during prerendering keep their status.

### Execution order

\`next.config\` \`headers\` and \`redirects\` run first, then Proxy, then filesystem and dynamic routes. A redirect configured in \`next.config.ts\` therefore never reaches your page code.`,

  mistakes: [
    {
      title: "Calling redirect() inside try/catch",
      explanation: "The catch block intercepts the control-flow exception and the redirect never happens. Call it after the block or re-throw with `unstable_rethrow`.",
      wrong: { language: "typescript", code: `try {\n  await save(data)\n  redirect('/done')\n} catch (e) {\n  return { message: 'Failed' } // also catches NEXT_REDIRECT\n}` },
      right: { language: "typescript", code: `try {\n  await save(data)\n} catch (e) {\n  return { message: 'Failed' }\n}\nredirect('/done')` },
    },
    {
      title: "Rendering 'not found' text with a 200 status",
      explanation: "Returning a 'Post not found' paragraph from the page produces a soft 404: crawlers index an empty page. Call `notFound()` so Next.js renders `not-found.tsx` and sets 404 (or noindex if streaming already started).",
      wrong: { language: "tsx", code: `if (!post) return <p>Post not found</p>` },
      right: { language: "tsx", code: `if (!post) notFound()` },
    },
    {
      title: "Checking existence inside a Suspense boundary when the status matters",
      explanation: "If the lookup that decides 404 lives in a component under `<Suspense>` (or below `loading.tsx`), the 200 has already been sent. Move the fast check above the boundary, or into Proxy with Cache Components.",
    },
    {
      title: "Revalidating after redirect()",
      explanation: "Code after `redirect()` never runs, so the cache is never refreshed and the user lands on stale data.",
      wrong: { language: "typescript", code: `redirect('/posts')\nrevalidatePath('/posts') // unreachable` },
      right: { language: "typescript", code: `revalidatePath('/posts')\nredirect('/posts')` },
    },
    {
      title: "Using forbidden() without enabling authInterrupts",
      explanation: "`forbidden()` and `unauthorized()` are experimental and throw a configuration error unless `experimental: { authInterrupts: true }` is set in `next.config.ts`.",
    },
  ],

  bestPractices: [
    "Always call `notFound()` for missing resources instead of rendering a 'not found' message yourself.",
    "Provide a root `app/not-found.tsx` with navigation and search, plus segment-level ones where context helps.",
    "Use `next.config` redirects for URL migrations known in advance; reserve `redirect()` for request-dependent decisions.",
    "Prefer `permanentRedirect()`/`permanent: true` only when the move is truly permanent: 308s are cached hard by browsers and CDNs.",
    "Keep `redirect()` outside `try/catch`, and call revalidation functions before it.",
    "Run cheap existence and permission checks before the first Suspense boundary when the status code matters.",
    "Treat page-level 401/403 checks as UX; enforce authorization again in the data access layer and in every Server Action.",
  ],

  interview: [
    {
      question: "Why does Next.js redirect() use 307 instead of 302, and when does it use 303?",
      answer: "Browsers historically changed POST to GET when following 302/301. 307 (temporary) and 308 (permanent) preserve the request method. For progressive-enhancement form submissions to a Server Action (no JavaScript), Next.js responds with 303 See Other, which tells the browser to GET the target, the correct semantic after a form post. With JavaScript available, the action performs a client-side navigation instead.",
      level: "intermediate",
    },
    {
      question: "A page calls notFound() but the response status is 200. What happened?",
      answer: "The call ran after streaming had started: a `loading.tsx` or `<Suspense>` fallback (or, with Cache Components, the prerendered shell) was already flushed, which committed the status and headers. Next.js still renders the not-found UI and injects `noindex`. To get a real 404, run the existence check before any boundary renders, or in Proxy for request-time params.",
      level: "advanced",
    },
    {
      question: "How do notFound() and redirect() work internally?",
      answer: "They throw special errors with recognisable digests (`NEXT_HTTP_ERROR_FALLBACK;404`, `NEXT_REDIRECT;...`). Their return type is `never`. Framework boundaries in the component hierarchy catch them and render the fallback UI or perform the redirect; `error.tsx` ignores them. That is also why a local try/catch can swallow them.",
      level: "intermediate",
    },
    {
      question: "When would you return 404 instead of 403 for a resource the user cannot access?",
      answer: "When revealing that the resource exists is itself a leak, for example private repositories or another tenant's invoice IDs. Returning 404 hides existence; 403 is appropriate when the existence is not sensitive and you want to tell the user to request access.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-response",
      title: "Predict status code and UI",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`resolveResponse(scenario)\` returning \`{ status, ui }\`. \`scenario\` has \`interrupt\` (\`"none"\`, \`"notFound"\`, \`"forbidden"\`, \`"unauthorized"\`, \`"redirect"\`, \`"permanentRedirect"\`), \`streamingStarted\` (boolean) and \`noJsFormPost\` (boolean, a progressive-enhancement form submission to a Server Action). Rules:

- \`"none"\` → \`{ status: 200, ui: "page" }\`.
- If streaming has started: access interrupts give \`{ status: 200, ui: "<file>+noindex" }\` (files: \`not-found\`, \`forbidden\`, \`unauthorized\`); redirects give \`{ status: 200, ui: "client-redirect" }\`.
- Otherwise: \`notFound\` → 404 \`"not-found"\`, \`forbidden\` → 403 \`"forbidden"\`, \`unauthorized\` → 401 \`"unauthorized"\`; \`redirect\` → 307, \`permanentRedirect\` → 308, both 303 when \`noJsFormPost\`; redirect \`ui\` is \`"redirect"\`.`,
      requirements: ["Handle all six interrupts", "Respect streamingStarted", "Use 303 for no-JS form posts"],
      input: `resolveResponse({ interrupt: "redirect", streamingStarted: false, noJsFormPost: true })`,
      expectedOutput: `{ status: 303, ui: "redirect" }`,
      starter: `function resolveResponse(scenario) {
  // Decide the HTTP status and which UI is rendered.
  return { status: 200, ui: "page" };
}
`,
      hints: [
        "Handle `none` first, then split on `streamingStarted`.",
        "Keep a lookup table: `{ notFound: [404, \"not-found\"], forbidden: [403, \"forbidden\"], unauthorized: [401, \"unauthorized\"] }`.",
        "For redirects: `noJsFormPost ? 303 : (permanent ? 308 : 307)`.",
      ],
      tests: [
        { description: "no interrupt", call: `resolveResponse({ interrupt: "none", streamingStarted: false, noJsFormPost: false })`, expected: { status: 200, ui: "page" } },
        { description: "notFound before streaming", call: `resolveResponse({ interrupt: "notFound", streamingStarted: false, noJsFormPost: false })`, expected: { status: 404, ui: "not-found" } },
        { description: "notFound after streaming", call: `resolveResponse({ interrupt: "notFound", streamingStarted: true, noJsFormPost: false })`, expected: { status: 200, ui: "not-found+noindex" } },
        { description: "redirect from a no-JS form post", call: `resolveResponse({ interrupt: "redirect", streamingStarted: false, noJsFormPost: true })`, expected: { status: 303, ui: "redirect" } },
        { description: "permanent redirect", call: `resolveResponse({ interrupt: "permanentRedirect", streamingStarted: false, noJsFormPost: false })`, expected: { status: 308, ui: "redirect" } },
        { description: "redirect after streaming", call: `resolveResponse({ interrupt: "redirect", streamingStarted: true, noJsFormPost: false })`, expected: { status: 200, ui: "client-redirect" }, hidden: true },
        { description: "forbidden and unauthorized", call: `[resolveResponse({ interrupt: "forbidden", streamingStarted: false, noJsFormPost: false }), resolveResponse({ interrupt: "unauthorized", streamingStarted: true, noJsFormPost: false })]`, expected: [{ status: 403, ui: "forbidden" }, { status: 200, ui: "unauthorized+noindex" }], hidden: true },
        { description: "temporary redirect", call: `resolveResponse({ interrupt: "redirect", streamingStarted: false, noJsFormPost: false })`, expected: { status: 307, ui: "redirect" }, hidden: true },
      ],
      solution: `function resolveResponse({ interrupt, streamingStarted, noJsFormPost }) {
  if (interrupt === "none") return { status: 200, ui: "page" };

  const access = {
    notFound: [404, "not-found"],
    forbidden: [403, "forbidden"],
    unauthorized: [401, "unauthorized"],
  };

  if (access[interrupt]) {
    const [status, file] = access[interrupt];
    return streamingStarted ? { status: 200, ui: file + "+noindex" } : { status, ui: file };
  }

  // redirect or permanentRedirect
  if (streamingStarted) return { status: 200, ui: "client-redirect" };
  if (noJsFormPost) return { status: 303, ui: "redirect" };
  return { status: interrupt === "permanentRedirect" ? 308 : 307, ui: "redirect" };
}`,
      explanation: "The decision tree mirrors the framework: interrupts are signals, and what Next.js can do with them depends on whether the status line has already been sent. Before streaming it picks the precise status; afterwards it can only render the right UI with noindex or perform a client-side redirect.",
    },
    {
      kind: "code",
      id: "config-redirects",
      title: "Evaluate next.config redirects",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `matchConfigRedirect(pathname, redirects)` modelling `next.config.ts` redirects. Each rule is `{ source, destination, permanent }`. `source` segments are literal or named parameters (`:slug`); a source matches only paths with the same number of segments. Return `{ destination, statusCode }` for the **first** matching rule (`permanent` → 308, otherwise 307), substituting parameters into `destination`, or `null` if none match.",
      requirements: ["Compare segment by segment", "Substitute :params into the destination", "First match wins", "308 for permanent, 307 otherwise"],
      input: `matchConfigRedirect("/articles/hello", [{ source: "/articles/:slug", destination: "/blog/:slug", permanent: true }])`,
      expectedOutput: `{ destination: "/blog/hello", statusCode: 308 }`,
      starter: `function matchConfigRedirect(pathname, redirects) {
  // Return the first matching rule's destination and status code.
  return null;
}
`,
      hints: [
        "Split both `pathname` and `source` on `/` and compare lengths first.",
        "A source segment starting with `:` captures the path segment into a params object.",
        "Replace each `:name` in the destination with `params[name]`.",
      ],
      tests: [
        { description: "permanent rule with a param", call: `matchConfigRedirect("/articles/hello", [{ source: "/articles/:slug", destination: "/blog/:slug", permanent: true }])`, expected: { destination: "/blog/hello", statusCode: 308 } },
        { description: "temporary literal rule", call: `matchConfigRedirect("/sale", [{ source: "/sale", destination: "/collections/winter", permanent: false }])`, expected: { destination: "/collections/winter", statusCode: 307 } },
        { description: "no match returns null", call: `matchConfigRedirect("/about", [{ source: "/sale", destination: "/x", permanent: false }])`, expected: null },
        { description: "segment count must match", call: `matchConfigRedirect("/articles/a/b", [{ source: "/articles/:slug", destination: "/blog/:slug", permanent: true }])`, expected: null },
        { description: "first match wins, two params", call: `matchConfigRedirect("/u/ada/posts", [{ source: "/u/:name/:tab", destination: "/users/:name?tab=:tab", permanent: false }, { source: "/u/ada/posts", destination: "/never", permanent: true }])`, expected: { destination: "/users/ada?tab=posts", statusCode: 307 }, hidden: true },
        { description: "literal mismatch skips to next rule", call: `matchConfigRedirect("/docs/v1", [{ source: "/blog/:slug", destination: "/x", permanent: true }, { source: "/docs/:version", destination: "/documentation/:version", permanent: true }])`, expected: { destination: "/documentation/v1", statusCode: 308 }, hidden: true },
      ],
      solution: `function matchConfigRedirect(pathname, redirects) {
  const parts = pathname.split("/").filter(Boolean);
  for (const rule of redirects) {
    const pattern = rule.source.split("/").filter(Boolean);
    if (pattern.length !== parts.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < pattern.length; i++) {
      if (pattern[i].startsWith(":")) params[pattern[i].slice(1)] = parts[i];
      else if (pattern[i] !== parts[i]) { ok = false; break; }
    }
    if (!ok) continue;
    const destination = rule.destination.replace(/:([A-Za-z0-9_]+)/g, (_, name) => params[name] ?? "");
    return { destination, statusCode: rule.permanent ? 308 : 307 };
  }
  return null;
}`,
      explanation: "Next.js evaluates `redirects` in order before Proxy and before rendering, using path-to-regexp patterns. This model supports the most common subset (named segments). Real patterns also support modifiers like `:path*` and `has`/`missing` conditions, covered in the Proxy lesson.",
    },
  ],

  quiz: [
    {
      id: "q-redirect-status",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which status code does `redirect('/login')` send from a Server Component when the response has not started streaming?",
      options: ["301", "302", "307", "308"],
      answer: 2,
      optionNotes: ["301 is the legacy permanent redirect; Next.js uses 308 for permanent.", "Next.js avoids 302 because browsers may change POST to GET.", null, "308 is used by `permanentRedirect()`."],
      explanation: "`redirect()` is temporary and uses 307, which preserves the request method. `permanentRedirect()` uses 308; no-JS form posts to Server Actions get 303.",
    },
    {
      id: "q-try-catch-redirect",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does this action never redirect?",
      code: { language: "typescript", code: `export async function save(formData: FormData) {\n  'use server'\n  try {\n    await db.save(formData)\n    redirect('/saved')\n  } catch (e) {\n    console.error(e)\n  }\n}` },
      options: [
        "redirect() only works in Server Components",
        "redirect() throws a control-flow error and the catch block swallows it",
        "Server Actions cannot redirect",
        "redirect() needs an absolute URL",
      ],
      answer: 1,
      optionNotes: ["It also works in Server Actions, Route Handlers and Client Components during render.", null, "They can; this is a common pattern.", "Relative paths are fine."],
      explanation: "`redirect()` throws `NEXT_REDIRECT`. The catch block intercepts it, logs it and the function returns normally. Move `redirect()` after the try/catch or call `unstable_rethrow(e)` first.",
    },
    {
      id: "q-streaming-404",
      format: "boolean",
      category: "scenario",
      difficulty: "hard",
      prompt: "If `notFound()` is called inside a component rendered under a `<Suspense>` boundary whose fallback was already sent, the response status is still 404.",
      answer: false,
      explanation: "Once a fallback is flushed, status and headers are committed as 200. Next.js renders the not-found UI and injects `<meta name=\"robots\" content=\"noindex\">`, but cannot change the status.",
    },
    {
      id: "q-auth-interrupts",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about `forbidden()` and `unauthorized()` are true? (Select all that apply)",
      options: [
        "They require `experimental.authInterrupts` in next.config",
        "`unauthorized()` responds with 401 and renders unauthorized.tsx",
        "`forbidden()` responds with 404 to hide the resource",
        "They work by throwing, like notFound()",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "`forbidden()` uses 403. Use `notFound()` if you want to hide existence.", null],
      explanation: "Both are experimental (since v15.1), throw control-flow errors, inject noindex, and map to 403 (`forbidden.tsx`) and 401 (`unauthorized.tsx`).",
    },
    {
      id: "q-unmatched-url",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which file (path from the project root) renders for URLs that match no route at all?",
      accepted: ["app/not-found.tsx", "app/not-found.js", "not-found.tsx", "app/not-found"],
      explanation: "The root `app/not-found.tsx` handles unmatched URLs in addition to `notFound()` calls that bubble to the root. `global-not-found.js` is an experimental alternative for apps without a single root layout.",
    },
    {
      id: "q-config-redirect",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You renamed `/docs/*` to `/guides/*` permanently. What is the best tool?",
      options: [
        "`redirect()` in every docs page",
        "A `redirects` entry in next.config.ts with `permanent: true`",
        "A client-side `useEffect` that calls `router.push`",
        "Returning a 404 from the old URLs",
      ],
      answer: 1,
      optionNotes: ["Works, but runs page code and must be repeated; config redirects run before rendering.", null, "Search engines and no-JS clients would never see a redirect.", "Loses all inbound links and ranking."],
      explanation: "Static, known-in-advance moves belong in `next.config` `redirects`, which run before Proxy and rendering and send 308 for permanent moves.",
    },
  ],

  recap: [
    "notFound(), forbidden(), unauthorized(), redirect() and permanentRedirect() throw control-flow errors that the framework catches.",
    "not-found.tsx renders for notFound() in its segment; the root app/not-found.tsx also handles unmatched URLs.",
    "redirect() → 307, permanentRedirect() → 308, both 303 for no-JS form posts to Server Actions; next.config redirects run before rendering.",
    "Never call redirect() inside try/catch, and revalidate before redirecting.",
    "forbidden()/unauthorized() give 403/401 and require experimental.authInterrupts.",
    "Once streaming starts the status is fixed at 200; later interrupts render UI with noindex or a client-side redirect.",
    "Run status-deciding checks before the first Suspense boundary, or in Proxy when using Cache Components.",
  ],

  flashcards: [
    { id: "fc-redirect-codes", kind: "definition", front: "Status codes of redirect() and permanentRedirect()?", back: "307 and 308 respectively; 303 for progressive-enhancement form posts to a Server Action." },
    { id: "fc-notfound-stream", kind: "concept", front: "What happens if notFound() runs after streaming started?", back: "Status stays 200; Next.js streams the not-found UI plus `<meta name=\"robots\" content=\"noindex\">`." },
    { id: "fc-trycatch", kind: "mistake", front: "Why must redirect() be outside try/catch?", back: "It throws a NEXT_REDIRECT control-flow error; a catch block swallows it. Use `unstable_rethrow(err)` if you must catch broadly." },
    { id: "fc-authinterrupts", kind: "syntax", front: "How do you enable forbidden() and unauthorized()?", back: "`experimental: { authInterrupts: true }` in next.config.ts; add `forbidden.tsx` / `unauthorized.tsx`." },
    { id: "fc-global-not-found", kind: "definition", front: "What is global-not-found.js?", back: "An experimental (v15.4+) full-document 404 enabled with `experimental.globalNotFound`, for apps with multiple or dynamic root layouts. Renders its own html/body." },
  ],

  references: [
    { label: "Next.js: notFound", url: "https://nextjs.org/docs/app/api-reference/functions/not-found" },
    { label: "Next.js: not-found.js", url: "https://nextjs.org/docs/app/api-reference/file-conventions/not-found" },
    { label: "Next.js: redirect", url: "https://nextjs.org/docs/app/api-reference/functions/redirect" },
    { label: "Next.js: forbidden", url: "https://nextjs.org/docs/app/api-reference/functions/forbidden" },
    { label: "Next.js: Streaming guide (HTTP contract)", url: "https://nextjs.org/docs/app/guides/streaming" },
  ],
};

export default notFoundAndRedirects;
