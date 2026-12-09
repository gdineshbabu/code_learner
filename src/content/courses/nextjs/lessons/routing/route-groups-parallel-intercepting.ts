import type { Lesson } from "@/types/content";

const advancedRouting: Lesson = {
  slug: "route-groups-parallel-intercepting",
  title: "Route Groups, Parallel Routes and Intercepting Routes",
  level: "advanced",
  minutes: 40,
  summary: "Organise routes without changing URLs using route groups, render several pages in one layout with parallel routes (@slots and default.tsx), and show routes in context with intercepting routes, the basis of URL-addressable modals.",
  objectives: [
    "Use route groups to organise code, opt segments into layouts and create multiple root layouts",
    "Render independent sections with parallel routes and explain soft vs hard navigation slot behaviour",
    "Explain why every named slot needs a default.tsx in Next.js 16",
    "Intercept routes with (.), (..), (..)(..) and (...) and build a shareable modal",
    "Read the active segment of a layout with useSelectedLayoutSegment(s)",
  ],
  keyConcepts: ["Route group", "Multiple root layouts", "Parallel routes", "@slot", "default.tsx", "Soft navigation", "Hard navigation", "Intercepting routes", "Modal pattern", "useSelectedLayoutSegment"],

  what: `Three folder conventions let the App Router express layouts that a simple URL-to-folder mapping cannot:

- **Route groups** \`(name)\`: folders wrapped in parentheses organise routes and share layouts **without** adding a URL segment.
- **Parallel routes** \`@name\`: named **slots** render multiple pages simultaneously inside one layout (a dashboard with independent \`@analytics\` and \`@team\` panels). Slots are not URL segments either.
- **Intercepting routes** \`(.)name\`, \`(..)name\`, \`(...)name\`: render another route **inside the current layout** during client navigation, while the URL changes to the target. A refresh or shared link shows the full target page instead.

Combined, parallel and intercepting routes produce **modals that have their own URL**, like a photo opened from a feed.`,

  why: `Real products need structures like:

- A marketing site and an app area with **different root layouts** (different \`<html>\` attributes, fonts, providers) in one project.
- Dashboards where panels load, stream and fail **independently**, each with its own loading and error UI.
- Modals that can be **shared**, **survive refresh**, close on **Back** and reopen on **Forward**: login dialogs, photo viewers, quick-edit forms.

Without these conventions you would fake them with client state and lose deep linking, or duplicate layouts across folders. Knowing how slots behave on refresh (and why \`default.tsx\` is mandatory in v16) prevents surprising 404s and build failures in production.`,

  how: `**Route groups.** The router treats \`(group)\` folders as transparent when computing the URL, but they still form a level in the layout tree, so a \`layout.tsx\` inside a group applies only to routes inside it.

**Parallel routes.** Each \`@slot\` folder becomes a prop of the parent layout (\`children\` is an implicit slot). For every navigation the router resolves an **active page per slot**:

- **Soft navigation** (client-side \`<Link>\`): slots that do not match the new URL **keep** their currently active page.
- **Hard navigation** (full load or refresh): the router cannot know the previous state, so unmatched slots render their \`default.tsx\`. In v16, a named slot that can be unmatched **must** have \`default.tsx\` or the build fails; an unmatched \`children\` without \`default\` renders a 404.

**Intercepting routes.** A folder like \`(..)photo\` declares "when navigating client-side from here to \`/photo/...\`, render this file instead". The \`(..)\` levels count **route segments**, not file-system folders, so groups and \`@slots\` are not counted. On hard navigation there is no interception and the real \`app/photo/[id]/page.tsx\` renders.`,

  subtopics: [
    {
      title: "Route groups and multiple root layouts",
      body: `Use groups to:

- **Organise by team or feature**: \`(marketing)\`, \`(shop)\`, \`(admin)\`.
- **Opt specific routes into a layout**: put \`account\` and \`orders\` in \`(authenticated)/\` with a shared layout, while \`login\` stays outside.
- **Create multiple root layouts**: remove \`app/layout.tsx\` and add \`app/(marketing)/layout.tsx\` and \`app/(app)/layout.tsx\`, each rendering its own \`<html>\` and \`<body>\`. Navigating **between different root layouts** triggers a full page load.

Two groups must not resolve to the same URL (\`(a)/about\` and \`(b)/about\` conflict). With multiple root layouts and no top-level \`page.tsx\`, define the home page inside one of the groups.`,
      code: {
        language: "text",
        filename: "app/ with two root layouts",
        code: `app/
├─ (marketing)/
│  ├─ layout.tsx        <html><body><MarketingNav/>…   root layout #1
│  ├─ page.tsx          "/"
│  └─ pricing/page.tsx  "/pricing"
└─ (app)/
   ├─ layout.tsx        <html><body><AppShell/>…       root layout #2
   └─ dashboard/page.tsx "/dashboard"`,
      },
    },
    {
      title: "Parallel routes, slots and default.tsx",
      body: `\`app/dashboard/@analytics/page.tsx\` and \`app/dashboard/@team/page.tsx\` are passed to \`app/dashboard/layout.tsx\` as the \`analytics\` and \`team\` props. Each slot can have its own \`loading.tsx\` and \`error.tsx\`, so the panels stream and fail independently, and slots can contain sub-routes (\`@analytics/visitors/page.tsx\` is active at \`/dashboard/visitors\`).

\`default.tsx\` is the fallback for a slot when the router cannot determine its active state on a hard navigation. Return \`null\` to render nothing, or call \`notFound()\` to 404.

> [!WARNING]
> **Since Next.js 16**, every named slot that can be unmatched requires an explicit \`default.tsx\`; the build fails without it. (Exceptions: a slot inside a catch-all segment, or one whose parent has no child routes.) Earlier versions silently fell back to a 404.

Slots also enable **conditional routes**: the layout can render \`admin\` or \`user\` slot based on the user's role.`,
      code: {
        language: "tsx",
        filename: "app/dashboard/layout.tsx",
        code: `export default function DashboardLayout({ children, analytics, team }: LayoutProps<"/dashboard">) {
  return (
    <>
      {children}
      <div className="grid grid-cols-2 gap-4">
        {analytics}   {/* app/dashboard/@analytics */}
        {team}        {/* app/dashboard/@team */}
      </div>
    </>
  );
}`,
      },
    },
    {
      title: "Intercepting routes: (.) (..) (..)(..) (...)",
      body: `| Convention | Meaning | Example |
|---|---|---|
| \`(.)photo\` | segment on the **same** level | \`app/feed/(.)photo\` intercepts \`/feed/photo\` |
| \`(..)photo\` | one level **above** | \`app/feed/(..)photo\` intercepts \`/photo\` |
| \`(..)(..)photo\` | two levels above | \`app/a/b/(..)(..)photo\` intercepts \`/photo\` |
| \`(...)photo\` | from the **root** \`app\` | \`app/shop/item/(...)photo\` intercepts \`/photo\` |

The level counting is based on **route segments**. In \`app/@modal/(.)photo/[id]\` the \`@modal\` slot is not a segment, so \`(.)\` refers to the root level and intercepts \`/photo/[id]\`.

Interception happens only on **soft navigation** from within the layout that contains the interceptor. Refreshing, opening the URL in a new tab, or following an external link performs a hard navigation and renders the real route.`,
    },
    {
      title: "The modal pattern and useSelectedLayoutSegment",
      body: `To build a URL-addressable modal:

1. Create the real page: \`app/photo/[id]/page.tsx\` (full-page view).
2. Add a slot \`app/@modal/\` with \`default.tsx\` returning \`null\` (no modal by default).
3. Add the interceptor \`app/@modal/(.)photo/[id]/page.tsx\` rendering the photo inside a \`<Modal>\`.
4. Render \`{modal}\` in \`app/layout.tsx\` next to \`{children}\`.
5. Close with \`router.back()\`; to close on navigation elsewhere, add \`app/@modal/[...catchAll]/page.tsx\` returning \`null\` (soft navigations would otherwise keep the modal slot active).

In a layout's Client Components, \`useSelectedLayoutSegment('analytics')\` returns the active child segment of a slot (or of \`children\` when no name is given), and \`useSelectedLayoutSegments()\` returns all active segments below the layout. They are handy for tab bars that highlight the active panel.`,
      code: {
        language: "tsx",
        filename: "app/@modal/(.)photo/[id]/page.tsx",
        code: `import { Modal } from "@/app/_components/modal";
import { getPhoto } from "@/lib/photos";

export default async function PhotoModal({ params }: PageProps<"/photo/[id]">) {
  const { id } = await params;
  const photo = await getPhoto(id);
  return (
    <Modal>
      <img src={photo.url} alt={photo.alt} />
    </Modal>
  );
}`,
      },
    },
  ],

  syntax: {
    body: "Parentheses remove a folder from the URL, `@` creates a slot prop, and `(.)`/`(..)`/`(...)` prefixes intercept another route.",
    code: {
      language: "text",
      filename: "conventions",
      code: `app/(shop)/cart/page.tsx              → /cart            (group not in URL)
app/dashboard/@team/page.tsx          → /dashboard       (slot prop "team")
app/dashboard/@team/default.tsx       → fallback for the slot on hard navigation
app/feed/(..)photo/[id]/page.tsx      → intercepts /photo/[id] when coming from /feed
app/@modal/(.)login/page.tsx          → intercepts /login from anywhere under the root layout`,
    },
  },

  examples: [
    {
      id: "group-opt-in-layout",
      title: "Opting routes into an authenticated layout with a group",
      level: "basic",
      language: "tsx",
      filename: "app/(authenticated)/layout.tsx",
      code: `// app/(authenticated)/account/page.tsx  -> /account
// app/(authenticated)/orders/page.tsx   -> /orders
// app/login/page.tsx                    -> /login (outside the group, no account chrome)
import { AccountNav } from "./_components/account-nav";

export default function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex">
      <AccountNav />
      <main>{children}</main>
    </div>
  );
}`,
      explanation: "The group adds a layout level without adding `/authenticated` to URLs. Remember that a layout is UI, not security: the account and orders pages must still verify the session when they read data.",
    },
    {
      id: "model-slots",
      title: "Modelling slot resolution on soft and hard navigation",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Slots in app/dashboard: children, @analytics (has /visitors), @team (no sub-routes)
const slots = {
  children: { "/dashboard": "page", "/dashboard/visitors": null },
  analytics: { "/dashboard": "page", "/dashboard/visitors": "visitors/page" },
  team: { "/dashboard": "page" },
};

function resolve(url, kind, previous) {
  const active = {};
  for (const [slot, routes] of Object.entries(slots)) {
    const match = routes[url];
    if (match) active[slot] = match;
    else if (kind === "soft" && previous && previous[slot]) active[slot] = previous[slot]; // keep
    else active[slot] = "default";                                                         // fallback
  }
  return active;
}

const first = resolve("/dashboard", "hard");
console.log(first);
const soft = resolve("/dashboard/visitors", "soft", first);
console.log(soft);
const refresh = resolve("/dashboard/visitors", "hard");
console.log(refresh);`,
      expectedOutput: `{ children: 'page', analytics: 'page', team: 'page' }
{ children: 'page', analytics: 'visitors/page', team: 'page' }
{ children: 'default', analytics: 'visitors/page', team: 'default' }`,
      explanation: "On a soft navigation to `/dashboard/visitors`, `children` and `team` have no match, so they keep showing what they had. After a refresh the router has no previous state, so unmatched slots render `default.tsx`. That is why v16 requires `default.tsx` for named slots: without it, the refresh case has nothing to render.",
    },
    {
      id: "model-intercept-url",
      title: "Resolving which URL an intercepting folder targets",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function interceptedUrl(filePath) {
  const folders = filePath.split("/").slice(1, -1); // drop "app" and the file name
  const url = [];
  for (const folder of folders) {
    if (/^\\(.+\\)$/.test(folder) && !folder.startsWith("(.")) continue; // route group
    if (folder.startsWith("@")) continue;                                 // slot
    const m = folder.match(/^((?:\\(\\.\\.\\))+|\\(\\.\\)|\\(\\.\\.\\.\\))(.+)$/);
    if (m) {
      if (m[1] === "(...)") url.length = 0;
      else if (m[1] !== "(.)") url.length -= m[1].length / 4; // each "(..)" goes up one level
      url.push(m[2]);
    } else url.push(folder);
  }
  return "/" + url.join("/");
}

console.log(interceptedUrl("app/feed/(..)photo/[id]/page.tsx"));
console.log(interceptedUrl("app/@modal/(.)photo/[id]/page.tsx"));
console.log(interceptedUrl("app/(shop)/products/(...)cart/page.tsx"));`,
      expectedOutput: `/photo/[id]
/photo/[id]
/cart`,
      explanation: "Interception markers are relative to route segments. Groups and slots are skipped before counting, so `app/@modal/(.)photo` targets `/photo`, not `/@modal/photo`. `(...)` always resolves from the root.",
    },
    {
      id: "real-world-photo-modal",
      title: "Real-world: a shareable photo modal (feed → photo)",
      level: "real-world",
      language: "tsx",
      filename: "app/layout.tsx + app/@modal/*",
      code: `// app/layout.tsx
export default function RootLayout({ children, modal }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        {children}
        {modal}
      </body>
    </html>
  );
}

// app/@modal/default.tsx      — no modal unless intercepted
export default function Default() { return null; }

// app/@modal/[...catchAll]/page.tsx — close the modal on soft navigation elsewhere
export default function CatchAll() { return null; }

// app/_components/modal.tsx
'use client';
import { useRouter } from "next/navigation";

export function Modal({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 bg-black/60" onClick={() => router.back()}>
      <div onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}

// app/@modal/(.)photo/[id]/page.tsx — the intercepted view (see subtopic)
// app/photo/[id]/page.tsx           — the full page for refresh and shared links`,
      explanation: "Clicking a photo in the feed performs a soft navigation to `/photo/42`; the interceptor renders it in the `@modal` slot over the feed. Copying the URL and opening it renders the full `app/photo/[id]/page.tsx`. Back closes the modal because opening it pushed a history entry; the catch-all slot page clears the modal when the user soft-navigates elsewhere.",
    },
  ],

  internals: `### Slots in the router state

The client router stores, for each layout, a map from **parallel route key** (\`children\`, \`analytics\`, \`modal\` …) to the active segment subtree. A navigation request sends the current router state tree to the server; the server renders only slots whose match changes, and the client keeps the others. On a hard navigation there is no previous tree, so the server must render something for every slot: the match if there is one, otherwise \`default\`.

### Why default.tsx became mandatory

Before v16 an unmatched slot on refresh silently became a 404 for the **whole page**, which surprised teams when they first deployed a dashboard. Requiring \`default.tsx\` at build time forces an explicit decision (\`null\` vs \`notFound()\`) and prevents a slot from rendering on pages it was not designed for.

### Interception is a client-router feature

Intercepting routes are compiled into rewrite-like rules that apply only to requests carrying the router's navigation state (soft navigations). The server looks at the *current* URL's layout (sent with the request) to decide whether an interceptor in that layout should handle the *target* URL. A document request (refresh, new tab) carries no such state, so the target's real page renders.`,

  mistakes: [
    {
      title: "Missing default.tsx for a named slot",
      explanation: "In Next.js 16 the build fails when a named slot that can be unmatched has no `default.tsx`. Decide what the slot shows on refresh of an unrelated sub-route.",
      wrong: { language: "text", code: `app/dashboard/@team/page.tsx
app/dashboard/settings/page.tsx   ✗ /dashboard/settings refresh: @team unmatched, no default` },
      right: { language: "text", code: `app/dashboard/@team/page.tsx
app/dashboard/@team/default.tsx   ✓ returns null or notFound()
app/dashboard/settings/page.tsx` },
    },
    {
      title: "Counting slots or groups when choosing (..)",
      explanation: "The interception levels count route segments. `@modal` and `(group)` folders are not segments, so `app/@modal/(..)photo` would try to go above the root. Use `(.)photo` there.",
      wrong: { language: "text", code: `app/@modal/(..)photo/[id]/page.tsx   ✗ @modal is not a segment` },
      right: { language: "text", code: `app/@modal/(.)photo/[id]/page.tsx    ✓ same level as the root` },
    },
    {
      title: "Expecting the modal to show after refresh",
      explanation: "Interception only applies to soft navigations. A refresh renders the full target page, so the target route must exist and look good on its own.",
    },
    {
      title: "Two route groups resolving to the same URL",
      explanation: "`app/(marketing)/about/page.tsx` and `app/(shop)/about/page.tsx` both map to `/about` and cause a build error. Groups organise files; they do not namespace URLs.",
    },
  ],

  bestPractices: [
    "Use route groups to scope layouts (`(authenticated)`, `(marketing)`) instead of duplicating layout code.",
    "Give every `@slot` a `default.tsx` and decide deliberately between `null` and `notFound()`.",
    "Give each parallel slot its own `loading.tsx` and `error.tsx` so panels stream and fail independently.",
    "Always build the full page for an intercepted route; the modal is an enhancement for soft navigation.",
    "Close modals with `router.back()` and add a catch-all `null` page in the modal slot to clear it on other navigations.",
  ],

  interview: [
    {
      question: "What are route groups used for?",
      answer: "Organising routes without affecting URLs: grouping by feature or team, opting a subset of routes into a shared layout, and creating multiple root layouts (each with its own html/body). Navigating between different root layouts causes a full page load, and two groups must not define the same URL.",
      level: "beginner",
    },
    {
      question: "How do parallel routes behave on soft vs hard navigation?",
      answer: "On a soft (client) navigation, slots that do not match the new URL keep their previously active page. On a hard navigation (refresh, direct load) the previous state is unknown, so unmatched slots render `default.tsx`. In v16 named slots that can be unmatched must have a `default.tsx`, otherwise the build fails; an unmatched `children` slot without default renders a 404.",
      level: "intermediate",
    },
    {
      question: "Explain how to build a modal that has its own URL in Next.js.",
      answer: "Combine a parallel slot and an intercepting route: create the full page (`app/photo/[id]/page.tsx`), add an `@modal` slot with `default.tsx` returning null, and an interceptor `@modal/(.)photo/[id]/page.tsx` that renders the content in a modal. Render `{modal}` in the layout. Soft navigation shows the modal with the URL updated; refresh or a shared link shows the full page; `router.back()` closes it.",
      level: "advanced",
    },
    {
      question: "Why does app/@modal/(.)photo intercept /photo and not /@modal/photo?",
      answer: "Interception markers are relative to route segments, and `@slot` folders (like route groups) are not segments. So `(.)` refers to the same segment level as the slot's parent, which is the root.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "file-to-url",
      title: "Compute the URL a file serves",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`fileToUrl(path)\` that returns the URL served by an App Router \`page\` file path such as \`"app/(shop)/@modal/(.)cart/page.tsx"\`.

Rules:
- Drop the leading \`app\` and the file name.
- Remove route groups \`(name)\` and slots \`@name\`.
- Intercepting prefixes are resolved against the URL built so far: \`(.)x\` → same level, \`(..)x\` → remove one segment then add \`x\`, \`(..)(..)x\` → remove two, \`(...)x\` → start from the root.
- Return \`"/"\` for the root.`,
      requirements: ["Strip groups and slots", "Resolve (.), (..), (..)(..) and (...) markers", "Return a URL starting with '/'"],
      input: `fileToUrl("app/feed/(..)photo/[id]/page.tsx")`,
      expectedOutput: `"/photo/[id]"`,
      starter: `function fileToUrl(path) {
  const folders = path.split("/").slice(1, -1);
  return "/" + folders.join("/");
}
`,
      hints: [
        "Check for intercept markers before checking for route groups: `(.)photo` also starts with a parenthesis.",
        "A route group is a folder that is entirely wrapped in parentheses: /^\\([^)]*\\)$/ and does not start with '(.'.",
        "Use a regex like /^((?:\\(\\.\\.\\))+|\\(\\.\\)|\\(\\.\\.\\.\\))(.+)$/ and count the number of '(..)' repetitions.",
      ],
      tests: [
        { description: "root page", call: `fileToUrl("app/page.tsx")`, expected: "/" },
        { description: "route group removed", call: `fileToUrl("app/(marketing)/about/page.tsx")`, expected: "/about" },
        { description: "slot removed", call: `fileToUrl("app/dashboard/@analytics/page.tsx")`, expected: "/dashboard" },
        { description: "(..) goes up one segment", call: `fileToUrl("app/feed/(..)photo/[id]/page.tsx")`, expected: "/photo/[id]" },
        { description: "(.) inside a root slot", call: `fileToUrl("app/@modal/(.)photo/[id]/page.tsx")`, expected: "/photo/[id]" },
        { description: "(...) resets to root", call: `fileToUrl("app/shop/products/(...)cart/page.tsx")`, expected: "/cart", hidden: true },
        { description: "(..)(..) goes up two", call: `fileToUrl("app/a/b/(..)(..)c/page.tsx")`, expected: "/c", hidden: true },
        { description: "groups do not count as levels", call: `fileToUrl("app/(group)/x/(.)y/page.tsx")`, expected: "/x/y", hidden: true },
      ],
      solution: `function fileToUrl(path) {
  const folders = path.split("/").slice(1, -1);
  const url = [];
  for (const folder of folders) {
    const m = folder.match(/^((?:\\(\\.\\.\\))+|\\(\\.\\)|\\(\\.\\.\\.\\))(.+)$/);
    if (m) {
      const marker = m[1];
      if (marker === "(...)") url.length = 0;
      else if (marker !== "(.)") url.length = Math.max(0, url.length - marker.length / 4);
      url.push(m[2]);
      continue;
    }
    if (/^\\([^)]*\\)$/.test(folder)) continue; // route group
    if (folder.startsWith("@")) continue;       // parallel route slot
    url.push(folder);
  }
  return "/" + url.join("/");
}`,
      explanation: "Groups and slots are organisational and never appear in URLs. Intercept markers are resolved relative to the segments collected so far, just like `./` and `../` in file paths but over route segments. Matching intercept markers first matters because `(.)y` would otherwise look like a group followed by text.",
    },
    {
      kind: "code",
      id: "resolve-soft-navigation",
      title: "Which file renders for a navigation?",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`resolveNavigation(nav, entries)\`. \`nav\` is \`{ from, to, soft }\`. \`entries\` lists files with the URL pattern they serve: \`{ file, url, interceptFrom? }\`. Entries with \`interceptFrom\` are interceptors that live in the layout at that URL prefix.

Return the file that renders \`to\`:
- URL patterns may contain \`[param]\` segments that match any single non-empty segment.
- On a **soft** navigation, an interceptor whose \`url\` matches \`to\` wins if \`from\` is inside its layout: \`interceptFrom === "/"\`, \`from === interceptFrom\`, or \`from\` starts with \`interceptFrom + "/"\`.
- Otherwise (hard navigation or no applicable interceptor) return the first non-interceptor entry whose \`url\` matches.
- Return \`null\` if nothing matches.`,
      requirements: ["Match [param] segments", "Apply interceptors only on soft navigation", "Respect the interceptor's layout scope", "Fall back to the real page"],
      input: `resolveNavigation({ from: "/feed", to: "/photo/7", soft: true }, entries)`,
      expectedOutput: `"app/feed/(..)photo/[id]/page.tsx"`,
      starter: `function resolveNavigation(nav, entries) {
  const real = entries.find((e) => e.url === nav.to);
  return real ? real.file : null;
}
`,
      hints: [
        "Write `matches(pattern, url)`: split both on '/', require the same length, and compare segment by segment.",
        "Filter interceptors first (only when `nav.soft`), then fall back to entries without `interceptFrom`.",
        "Be careful with the prefix check: `/feedback` is not inside `/feed`.",
      ],
      tests: [
        { description: "soft navigation from the feed is intercepted", call: `resolveNavigation({ from: "/feed", to: "/photo/7", soft: true }, [{ file: "app/photo/[id]/page.tsx", url: "/photo/[id]" }, { file: "app/feed/(..)photo/[id]/page.tsx", url: "/photo/[id]", interceptFrom: "/feed" }])`, expected: "app/feed/(..)photo/[id]/page.tsx" },
        { description: "hard navigation renders the real page", call: `resolveNavigation({ from: "/feed", to: "/photo/7", soft: false }, [{ file: "app/photo/[id]/page.tsx", url: "/photo/[id]" }, { file: "app/feed/(..)photo/[id]/page.tsx", url: "/photo/[id]", interceptFrom: "/feed" }])`, expected: "app/photo/[id]/page.tsx" },
        { description: "soft navigation from outside the layout is not intercepted", call: `resolveNavigation({ from: "/profile", to: "/photo/7", soft: true }, [{ file: "app/photo/[id]/page.tsx", url: "/photo/[id]" }, { file: "app/feed/(..)photo/[id]/page.tsx", url: "/photo/[id]", interceptFrom: "/feed" }])`, expected: "app/photo/[id]/page.tsx" },
        { description: "root-level interceptor applies everywhere", call: `resolveNavigation({ from: "/shop/item", to: "/login", soft: true }, [{ file: "app/login/page.tsx", url: "/login" }, { file: "app/@modal/(.)login/page.tsx", url: "/login", interceptFrom: "/" }])`, expected: "app/@modal/(.)login/page.tsx" },
        { description: "no match", call: `resolveNavigation({ from: "/", to: "/nope", soft: true }, [{ file: "app/page.tsx", url: "/" }])`, expected: null, hidden: true },
        { description: "prefix must end at a segment boundary", call: `resolveNavigation({ from: "/feedback", to: "/photo/1", soft: true }, [{ file: "app/photo/[id]/page.tsx", url: "/photo/[id]" }, { file: "app/feed/(..)photo/[id]/page.tsx", url: "/photo/[id]", interceptFrom: "/feed" }])`, expected: "app/photo/[id]/page.tsx", hidden: true },
        { description: "nested page inside the intercepting layout", call: `resolveNavigation({ from: "/feed/popular", to: "/photo/1", soft: true }, [{ file: "app/photo/[id]/page.tsx", url: "/photo/[id]" }, { file: "app/feed/(..)photo/[id]/page.tsx", url: "/photo/[id]", interceptFrom: "/feed" }])`, expected: "app/feed/(..)photo/[id]/page.tsx", hidden: true },
      ],
      solution: `function resolveNavigation(nav, entries) {
  const matches = (pattern, url) => {
    const a = pattern.split("/").filter(Boolean);
    const b = url.split("/").filter(Boolean);
    return a.length === b.length && a.every((seg, i) => (/^\\[.+\\]$/.test(seg) ? b[i] !== "" : seg === b[i]));
  };
  const inside = (prefix, url) => prefix === "/" || url === prefix || url.startsWith(prefix + "/");

  if (nav.soft) {
    const interceptor = entries.find(
      (e) => e.interceptFrom !== undefined && matches(e.url, nav.to) && inside(e.interceptFrom, nav.from)
    );
    if (interceptor) return interceptor.file;
  }
  const real = entries.find((e) => e.interceptFrom === undefined && matches(e.url, nav.to));
  return real ? real.file : null;
}`,
      explanation: "Interception depends on three things: the navigation is soft, the target matches the interceptor's URL, and the user is currently inside the layout that owns the interceptor. Anything else, including every refresh, renders the real route. This is why the full page must always exist.",
    },
  ],

  quiz: [
    {
      id: "q-group-url",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "Which URL does `app/(shop)/cart/page.tsx` serve?",
      options: ["/(shop)/cart", "/shop/cart", "/cart", "It is private and has no URL"],
      answer: 2,
      explanation: "Folders in parentheses are route groups and are omitted from the URL.",
    },
    {
      id: "q-default-required",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In Next.js 16, a named parallel-route slot that can be unmatched must have a `default.tsx`, or the build fails.",
      answer: true,
      explanation: "v16 made explicit `default.js` files required for such slots. Return `null` or call `notFound()` in it.",
    },
    {
      id: "q-refresh-modal",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A user opens `/photo/42` as a modal from the feed, then presses refresh. What renders?",
      options: ["The same modal over the feed", "The full app/photo/[id]/page.tsx", "A 404", "The feed without a modal"],
      answer: 1,
      optionNotes: ["Interception only applies to soft navigations.", null, "The real route exists, so there is no 404.", "The URL is /photo/42, so the photo page renders."],
      explanation: "A refresh is a hard navigation. No interception occurs, so the actual route for the URL renders.",
    },
    {
      id: "q-intercept-level",
      format: "single",
      category: "completion",
      difficulty: "hard",
      prompt: "Inside the root `@modal` slot, which folder name intercepts `/login`?",
      options: ["(..)login", "(.)login", "(...)(..)login", "@login"],
      answer: 1,
      optionNotes: ["Slots are not segments, so (..) would point above the root.", null, "Not a valid convention.", "That creates another slot, not an interceptor."],
      explanation: "`@modal` is not a route segment, so the same level is the root: `app/@modal/(.)login`.",
    },
    {
      id: "q-soft-slot",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "On a soft navigation, what does a slot render if it has no match for the new URL?",
      options: ["Its default.tsx", "A 404", "Its previously active page", "Nothing until refresh"],
      answer: 2,
      explanation: "During soft navigation the router keeps the current state of unmatched slots; `default.tsx` is used on hard navigations.",
    },
    {
      id: "q-root-layouts",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "You create `app/(marketing)/layout.tsx` and `app/(app)/layout.tsx` as root layouts and delete `app/layout.tsx`. Which statements are true? (Select all that apply)",
      options: ["Each of these layouts must render <html> and <body>", "Navigating from a marketing page to an app page causes a full page load", "Both groups can define /about", "URLs do not contain 'marketing' or 'app'"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Two groups resolving to the same URL is a conflict.", null],
      explanation: "Multiple root layouts each own the document. Crossing between them reloads the page, and groups never appear in URLs, so they cannot both define the same path.",
    },
  ],

  recap: [
    "`(group)` folders organise routes and scope layouts without changing URLs; they enable multiple root layouts.",
    "`@slot` folders are passed to the parent layout as props and render in parallel with independent loading/error UI.",
    "Soft navigation keeps unmatched slots; hard navigation renders `default.tsx` (required for named slots in v16).",
    "`(.)`, `(..)`, `(..)(..)` and `(...)` intercept routes relative to route segments (slots and groups don't count).",
    "Interception applies only to soft navigation from inside the owning layout; refresh renders the real page.",
    "Parallel + intercepting routes give URL-addressable modals that survive refresh and close with Back.",
  ],

  flashcards: [
    { id: "fc-group", kind: "syntax", front: "Folder syntax that does not appear in the URL?", back: "`(name)`: a route group." },
    { id: "fc-slot", kind: "definition", front: "Parallel route slot", back: "A `@name` folder rendered as a prop of the parent layout, alongside `children`." },
    { id: "fc-default", kind: "concept", front: "When does `default.tsx` render?", back: "On hard navigation, for a slot that has no match for the current URL." },
    { id: "fc-intercept", kind: "syntax", front: "Intercept a route one segment up?", back: "`(..)name` (also `(.)` same level, `(..)(..)` two up, `(...)` from root)." },
    { id: "fc-refresh", kind: "mistake", front: "Why did my modal become a full page after refresh?", back: "Interception only happens on soft navigation; refresh renders the real route." },
  ],

  references: [
    { label: "Next.js Docs: Route Groups", url: "https://nextjs.org/docs/app/api-reference/file-conventions/route-groups" },
    { label: "Next.js Docs: Parallel Routes", url: "https://nextjs.org/docs/app/api-reference/file-conventions/parallel-routes" },
    { label: "Next.js Docs: Intercepting Routes", url: "https://nextjs.org/docs/app/api-reference/file-conventions/intercepting-routes" },
    { label: "Next.js Docs: default.js", url: "https://nextjs.org/docs/app/api-reference/file-conventions/default" },
    { label: "Next.js Docs: useSelectedLayoutSegment", url: "https://nextjs.org/docs/app/api-reference/functions/use-selected-layout-segment" },
  ],
};

export default advancedRouting;
