import type { Lesson } from "@/types/content";

const projectStructure: Lesson = {
  slug: "project-structure-app-vs-pages",
  title: "Project Structure, App Router and Pages Router",
  level: "beginner",
  minutes: 30,
  summary: "Learn the folders and special files of a Next.js project, how special files compose into a component hierarchy, how to colocate code safely, and how the App Router relates to the legacy Pages Router.",
  objectives: [
    "Identify the top-level folders and files of a Next.js project and what each is for",
    "Name the App Router special files and the order in which they wrap each other",
    "Colocate components and utilities safely using private folders and non-routable files",
    "Explain how the Pages Router works and map its files and data APIs to App Router equivalents",
    "Plan an incremental migration where both routers coexist",
  ],
  keyConcepts: ["app/ directory", "Route segment", "Special files", "Component hierarchy", "Colocation", "Private folders", "src/ folder", "Pages Router", "Incremental adoption"],

  what: `A Next.js project is organised by **convention**. A few top-level folders and files have special meaning:

- \`app/\`: the **App Router**. Folders define URL segments; special files (\`page\`, \`layout\`, \`loading\`, \`error\`, \`not-found\`, \`route\` …) define the UI and behaviour of each segment.
- \`pages/\`: the **Pages Router**, the original router (2016–2022). Each file is a route. Still supported, but new features target \`app/\`.
- \`public/\`: static files served from the site root.
- \`src/\`: an optional folder that can contain \`app/\` or \`pages/\` to separate application code from configuration files.
- Root files: \`next.config.ts\`, \`proxy.ts\`, \`instrumentation.ts\`, \`.env*\`, \`tsconfig.json\`, \`eslint.config.mjs\`, \`package.json\`.

Understanding these conventions is what lets you open any Next.js codebase and immediately know where a URL is implemented.`,

  why: `Conventions replace configuration. Instead of a central route table that drifts out of sync, the folder tree **is** the route table. Instead of manually wiring loading spinners and error boundaries, you drop a \`loading.tsx\` or \`error.tsx\` next to a page.

The trade-off is that you must know the rules: which files become routes, which are safe to colocate, why a \`route.ts\` cannot sit next to a \`page.tsx\`, and how layouts nest. Teams that understand the structure avoid accidental public routes, duplicate layouts and confusing migrations. And because many production apps still contain a \`pages/\` directory, you need to read both routers and know how to move code from one to the other.`,

  how: `In the App Router, each folder under \`app/\` is a **route segment** that maps to a URL segment. A route becomes **publicly accessible only when it has a \`page\` or \`route\` file**. Every other file in the folder (components, styles, tests, utilities) is ignored by the router, so it can be colocated safely.

Special files in a segment are composed into a fixed **component hierarchy**:

1. \`layout\` wraps everything in the segment.
2. \`template\` (optional) wraps the content and remounts on navigation.
3. \`error\` becomes a React **error boundary**.
4. \`loading\` becomes a React **Suspense** boundary.
5. \`not-found\` becomes a boundary for \`notFound()\`.
6. \`page\` (or the nested segment's \`layout\`) is rendered innermost.

Nested segments are rendered **inside** their parent's hierarchy, which is how layouts nest. The Pages Router, by contrast, maps each file in \`pages/\` to a route and uses \`_app\` and \`_document\` for global wrappers and \`getStaticProps\`/\`getServerSideProps\` for data.`,

  subtopics: [
    {
      title: "Top-level folders and files",
      body: `| Path | Purpose |
|---|---|
| \`app/\` | App Router routes, layouts and special files |
| \`pages/\` | Pages Router routes (legacy, still supported) |
| \`public/\` | Static assets served from \`/\` (e.g. \`public/logo.svg\` → \`/logo.svg\`) |
| \`src/\` | Optional container for \`app/\`/\`pages/\` and application code |
| \`next.config.ts\` | Framework configuration (redirects, images, \`cacheComponents\` …) |
| \`proxy.ts\` | Request proxy, runs before routes (named \`middleware.ts\` before v16) |
| \`instrumentation.ts\` | Observability hooks such as OpenTelemetry registration |
| \`.env\`, \`.env.local\`, \`.env.development\`, \`.env.production\` | Environment variables (do not commit secrets) |
| \`next-env.d.ts\` | Generated TypeScript declarations (do not edit, gitignored) |

\`proxy.ts\` and \`instrumentation.ts\` must live at the project root, or inside \`src/\` when you use it, at the same level as \`app/\`.`,
    },
    {
      title: "Special files and the component hierarchy",
      body: `| File | Role |
|---|---|
| \`layout\` | Shared UI that wraps children and persists across navigations |
| \`page\` | Unique UI for a route; makes the route public |
| \`loading\` | Instant loading UI (Suspense fallback) |
| \`error\` | Error UI for the segment (Client Component error boundary) |
| \`global-error\` | Error UI replacing the root layout |
| \`not-found\` | UI for \`notFound()\` and unmatched URLs |
| \`template\` | Like a layout, but remounts on every navigation |
| \`default\` | Fallback for a parallel-route slot that has no match |
| \`route\` | Route Handler (HTTP endpoint); cannot share a segment with \`page\` |

Because \`error\` sits **inside** \`layout\` in the hierarchy, an error thrown by a segment's own layout is not caught by that segment's \`error.tsx\`; it bubbles to the parent segment's boundary. Module 03 explores this in depth.`,
      code: {
        language: "tsx",
        filename: "how one segment is composed (conceptually)",
        code: `<Layout>
  <Template>
    <ErrorBoundary fallback={<Error />}>
      <Suspense fallback={<Loading />}>
        <NotFoundBoundary fallback={<NotFound />}>
          <Page />
        </NotFoundBoundary>
      </Suspense>
    </ErrorBoundary>
  </Template>
</Layout>`,
      },
    },
    {
      title: "Colocation, private folders and the src folder",
      body: `Only \`page\` and \`route\` files are routable, so \`app/dashboard/chart.tsx\` or \`app/dashboard/utils.test.ts\` never become URLs. Still, teams often want an explicit signal. Prefix a folder with an underscore, \`_components\`, to make it a **private folder**: it and all its children are excluded from routing, even if they contain a \`page.tsx\`. (To use a literal underscore in a URL, name the folder \`%5Ffolder\`.)

Common organisation strategies, all supported:

- Keep \`app/\` for routing only and put shared code in \`src/components\`, \`src/lib\`.
- Colocate feature code inside route folders (\`app/dashboard/_components\`).
- Split by feature with **route groups** like \`(marketing)\` and \`(shop)\`, which organise folders without affecting URLs (Module 02).

The \`@/*\` import alias in \`tsconfig.json\` (created by \`create-next-app\`) maps to the project root or \`src/\`, avoiding \`../../../\` imports.`,
    },
    {
      title: "The Pages Router (legacy) and coexistence",
      body: `In the Pages Router every file in \`pages/\` is a route: \`pages/about.tsx\` → \`/about\`, \`pages/blog/[slug].tsx\` → \`/blog/:slug\`. Global wrappers live in \`pages/_app.tsx\` (shared layout/state) and \`pages/_document.tsx\` (custom \`<html>\`/\`<body>\`). API endpoints live in \`pages/api/*\`. Data is loaded with page-level functions:

- \`getStaticProps\` (+ \`getStaticPaths\` for dynamic routes): build-time data, optional \`revalidate\` for ISR.
- \`getServerSideProps\`: request-time data on every request.
- \`getInitialProps\`: the oldest API, runs on server and client.

Both routers can live in one project. Routes in \`app/\` take precedence conceptually, and **the same URL must not be defined in both**. This allows **incremental migration**: move one route at a time from \`pages/\` to \`app/\`. Navigating between the two routers is a hard (full page) navigation.

> [!NOTE]
> The Pages Router is maintained and receives fixes, but Server Components, streaming with Suspense, Server Actions and Cache Components are App Router features. Choose the App Router for new work.`,
      code: {
        language: "tsx",
        filename: "pages/blog/[slug].tsx (Pages Router, legacy)",
        code: `import type { GetStaticPaths, GetStaticProps } from "next";

export const getStaticPaths: GetStaticPaths = async () => ({
  paths: [{ params: { slug: "hello" } }],
  fallback: "blocking",
});

export const getStaticProps: GetStaticProps = async ({ params }) => {
  const post = await getPost(params!.slug as string);
  return { props: { post }, revalidate: 60 }; // ISR in the Pages Router
};

export default function Post({ post }: { post: { title: string } }) {
  return <h1>{post.title}</h1>;
}`,
      },
    },
  ],

  syntax: {
    body: "A typical App Router project. Only files named `page` or `route` create public URLs; the rest is organisation.",
    code: {
      language: "text",
      filename: "project tree",
      code: `my-app/
├─ app/
│  ├─ layout.tsx            root layout (html/body)      → wraps every route
│  ├─ page.tsx              "/"
│  ├─ not-found.tsx         404 UI
│  ├─ global-error.tsx      error UI for the root layout
│  ├─ (marketing)/about/page.tsx   "/about" (group not in URL)
│  ├─ blog/
│  │  ├─ page.tsx           "/blog"
│  │  ├─ [slug]/page.tsx    "/blog/:slug"
│  │  └─ _components/card.tsx  private, never routable
│  └─ api/health/route.ts   "GET /api/health"
├─ public/logo.svg          "/logo.svg"
├─ proxy.ts                 runs before routing
├─ instrumentation.ts
├─ next.config.ts
└─ .env.local`,
    },
  },

  examples: [
    {
      id: "root-layout",
      title: "Root layout with metadata and global styles",
      level: "basic",
      language: "tsx",
      filename: "app/layout.tsx",
      code: `import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Acme", template: "%s | Acme" },
  description: "Acme online store",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <header>Acme</header>
        {children}
      </body>
    </html>
  );
}`,
      explanation: "The root layout is required and must render `<html>` and `<body>`, because the App Router does not use `_document`. `LayoutProps` is a globally available type helper generated by `next dev`, `next build` or `next typegen`.",
    },
    {
      id: "hierarchy-model",
      title: "Modelling how special files wrap a page",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Order in which special files of ONE segment wrap each other (outermost first)
const ORDER = ["layout", "template", "error", "loading", "not-found"];
const LABEL = {
  layout: "Layout",
  template: "Template",
  error: "ErrorBoundary",
  loading: "Suspense",
  "not-found": "NotFoundBoundary",
};

function compose(segments) {
  const lines = [];
  let depth = 0;
  for (const seg of segments) {
    for (const kind of ORDER) {
      if (seg.files.includes(kind)) {
        lines.push("  ".repeat(depth) + LABEL[kind] + " (" + seg.name + ")");
        depth++;
      }
    }
  }
  lines.push("  ".repeat(depth) + "Page");
  return lines.join("\\n");
}

console.log(
  compose([
    { name: "app", files: ["layout", "not-found"] },
    { name: "dashboard", files: ["layout", "error", "loading"] },
  ])
);`,
      expectedOutput: `Layout (app)
  NotFoundBoundary (app)
    Layout (dashboard)
      ErrorBoundary (dashboard)
        Suspense (dashboard)
          Page`,
      explanation: "Each segment contributes its boundaries in a fixed order, and child segments render inside their parent's boundaries. Notice that the dashboard `ErrorBoundary` sits *inside* the dashboard `Layout`: it can catch errors from the page, but not from the layout that contains it.",
    },
    {
      id: "colocation",
      title: "Colocating feature code safely",
      level: "intermediate",
      language: "text",
      filename: "app/dashboard/",
      code: `app/dashboard/
├─ page.tsx                 "/dashboard"   (routable)
├─ layout.tsx
├─ revenue-chart.tsx        not routable: no special name
├─ revenue-chart.test.tsx   not routable
├─ _lib/
│  └─ queries.ts            private folder: never routable
└─ _drafts/
   └─ page.tsx              private folder: NOT a route, even with page.tsx`,
      explanation: "Colocation keeps related code together. Only `page` and `route` files are public, and anything under an `_underscore` folder is excluded entirely, which prevents accidentally publishing a work-in-progress page.",
    },
    {
      id: "migration",
      title: "Real-world: incrementally migrating a route from pages/ to app/",
      level: "real-world",
      language: "tsx",
      filename: "app/blog/[slug]/page.tsx (replaces pages/blog/[slug].tsx)",
      code: `import { notFound } from "next/navigation";
import { cacheLife, cacheTag } from "next/cache";

// Replaces getStaticPaths: prerender known slugs at build time
export async function generateStaticParams() {
  const posts = await getAllPosts();
  return posts.map((p) => ({ slug: p.slug }));
}

async function getPostCached(slug: string) {
  "use cache";          // replaces getStaticProps + revalidate
  cacheLife("hours");
  cacheTag(\`post-\${slug}\`);
  return getPost(slug);
}

export default async function Post({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const post = await getPostCached(slug);
  if (!post) notFound();  // replaces returning { notFound: true }
  return <article><h1>{post.title}</h1></article>;
}`,
      explanation: "Delete `pages/blog/[slug].tsx` in the same commit that adds this file, since a URL must not exist in both routers. Data functions disappear: the component fetches its own data, `generateStaticParams` replaces `getStaticPaths`, and `use cache` with `cacheLife` replaces `getStaticProps` + `revalidate` (this assumes `cacheComponents: true`).",
    },
  ],

  internals: `### How the router discovers routes

At build time (and lazily in dev) Next.js walks \`app/\` and builds a **route tree**: each folder is a segment node, special files are attached to the node, folders in parentheses are transparent, underscore folders are skipped, and \`@slot\` folders become parallel branches. From this tree it generates a route manifest used by the server to match URLs, and type helpers such as \`PageProps<'/blog/[slug]'>\` (with \`next typegen\`).

### Why special files are separate files

Splitting \`loading\`, \`error\` and \`not-found\` into files lets the bundler treat them as separate entry points. \`error.tsx\` must be a Client Component (error boundaries rely on client-side React), while \`layout\` and \`page\` default to Server Components. The router composes them into the hierarchy for you, so you never write the boundary components by hand.

### Pages Router internals (legacy)

The Pages Router ships one JavaScript bundle per page plus \`_app\`, renders pages with \`getServerSideProps\`/\`getStaticProps\` data passed as props, and serialises that data into a \`__NEXT_DATA__\` script tag for hydration. Every component in \`pages/\` is a Client Component in App Router terms: it is rendered on the server **and** hydrated in the browser.`,

  mistakes: [
    {
      title: "Putting a route.ts next to a page.tsx",
      explanation: "A segment can be a page or an API endpoint, not both. `route.ts` takes over all HTTP methods for that URL, so Next.js reports a conflict. Move the API to its own segment such as `app/api/...`.",
      wrong: { language: "text", code: `app/products/page.tsx
app/products/route.ts   ✗ conflict: same URL` },
      right: { language: "text", code: `app/products/page.tsx
app/api/products/route.ts   ✓ separate segment` },
    },
    {
      title: "Defining the same URL in pages/ and app/",
      explanation: "During migration, a URL must exist in only one router. Remove the `pages/` file in the same change that adds the `app/` route.",
    },
    {
      title: "Forgetting html and body in the root layout",
      explanation: "The App Router has no `_document`; the root layout must render `<html>` and `<body>` or the app fails with a missing root layout tags error.",
      wrong: { language: "tsx", filename: "app/layout.tsx", code: `export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <main>{children}</main>;
}` },
      right: { language: "tsx", filename: "app/layout.tsx", code: `export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><main>{children}</main></body>
    </html>
  );
}` },
    },
    {
      title: "Placing proxy.ts inside app/",
      explanation: "`proxy.ts` (and the legacy `middleware.ts`) must be at the project root, or in `src/` when using it, next to `app/`. Inside `app/` it is just an ordinary file and never runs.",
    },
  ],

  bestPractices: [
    "Choose one organisation strategy (shared folders, colocation, or feature route groups) and document it for the team.",
    "Use `_private` folders for colocated implementation details to make non-routability explicit.",
    "Use the `@/*` alias instead of long relative imports.",
    "Keep API endpoints under a clear prefix such as `app/api/` so they never collide with pages.",
    "Migrate from `pages/` route by route, deleting the old file in the same commit, and convert shared `_app` logic to the root layout first.",
  ],

  interview: [
    {
      question: "How does Next.js decide which files in app/ become routes?",
      answer: "Folders define route segments, but a route is only publicly accessible when the folder contains a `page` (UI) or `route` (Route Handler) file. Other files are ignored by the router. Folders prefixed with `_` are private and excluded entirely; folders in parentheses are route groups that do not appear in the URL.",
      level: "beginner",
    },
    {
      question: "In what order are special files composed within a segment, and why does it matter?",
      answer: "layout → template → error boundary → loading (Suspense) → not-found boundary → page or nested layout. It matters because a boundary only catches what is rendered inside it. For example, `error.tsx` cannot catch errors thrown by the `layout.tsx` of the same segment; the parent segment's error boundary (or `global-error.tsx` for the root) handles those.",
      level: "intermediate",
    },
    {
      question: "How would you migrate a large Pages Router app to the App Router?",
      answer: "Incrementally. Both routers can coexist, so first create `app/layout.tsx` (porting `_app`/`_document`), then move routes one at a time, replacing `getStaticProps`/`getServerSideProps` with async Server Components, `getStaticPaths` with `generateStaticParams`, and API routes with Route Handlers where useful. Never define the same URL in both routers, and expect navigations between the two routers to be full page loads.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "derive-routes",
      title: "Derive public URLs from an app/ file list",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`deriveRoutes(files)\` that receives file paths relative to the project root (e.g. \`"app/blog/[slug]/page.tsx"\`) and returns the **sorted, de-duplicated** list of public URL paths.

Rules:
- Only files named \`page\` or \`route\` with extension \`.js\`, \`.jsx\`, \`.ts\` or \`.tsx\` create routes.
- Any folder starting with \`_\` (private folder) excludes everything below it.
- Folders wrapped in parentheses, e.g. \`(marketing)\`, are removed from the URL.
- The root page is \`"/"\`. Keep dynamic segments as written (e.g. \`/blog/[slug]\`).
- Sort with the default string sort (\`.sort()\`).`,
      requirements: ["Ignore non-special files", "Exclude private folders", "Strip route groups", "Return sorted unique URLs"],
      input: `deriveRoutes(["app/page.tsx", "app/(marketing)/about/page.tsx", "app/_lib/page.tsx", "app/api/health/route.ts"])`,
      expectedOutput: `["/", "/about", "/api/health"]`,
      starter: `function deriveRoutes(files) {
  // Filter routable files, then convert each path into a URL
  return files;
}
`,
      hints: [
        "Split each path on '/', drop the leading 'app' and take the last part as the file name.",
        "Check the file name with a regular expression like /^(page|route)\\.(js|jsx|ts|tsx)$/.",
        "Remove segments matching /^\\(.+\\)$/, reject paths where any segment starts with '_', then join with '/' and prefix '/'. Use a Set to de-duplicate.",
      ],
      tests: [
        { description: "root page", call: `deriveRoutes(["app/page.tsx", "app/layout.tsx"])`, expected: ["/"] },
        { description: "groups, private folders and route handlers", call: `deriveRoutes(["app/page.tsx", "app/(marketing)/about/page.tsx", "app/_lib/page.tsx", "app/api/health/route.ts"])`, expected: ["/", "/about", "/api/health"] },
        { description: "colocated files are ignored", call: `deriveRoutes(["app/dashboard/page.tsx", "app/dashboard/chart.tsx", "app/dashboard/page.test.tsx", "app/dashboard/loading.tsx"])`, expected: ["/dashboard"] },
        { description: "dynamic segments are kept", call: `deriveRoutes(["app/blog/[slug]/page.tsx", "app/blog/page.tsx"])`, expected: ["/blog", "/blog/[slug]"] },
        { description: "two groups producing the same URL are de-duplicated", call: `deriveRoutes(["app/(a)/x/page.tsx", "app/(b)/x/page.js"])`, expected: ["/x"], hidden: true },
        { description: "nested private folder excludes descendants", call: `deriveRoutes(["app/shop/_drafts/new/page.tsx", "app/shop/page.jsx"])`, expected: ["/shop"], hidden: true },
        { description: "group at root maps to /", call: `deriveRoutes(["app/(home)/page.tsx"])`, expected: ["/"], hidden: true },
      ],
      solution: `function deriveRoutes(files) {
  const urls = new Set();
  for (const file of files) {
    const parts = file.split("/");
    if (parts[0] !== "app") continue;
    const name = parts[parts.length - 1];
    if (!/^(page|route)\\.(js|jsx|ts|tsx)$/.test(name)) continue;
    const folders = parts.slice(1, -1);
    if (folders.some((f) => f.startsWith("_"))) continue;
    const segments = folders.filter((f) => !/^\\(.+\\)$/.test(f));
    urls.add("/" + segments.join("/"));
  }
  return [...urls].sort();
}`,
      explanation: "The router's rules are mechanical: only `page`/`route` files are entry points, private folders prune whole subtrees, and route groups are transparent. Because groups disappear from the URL, two groups can produce the same path; in a real app that is a build error, which is why the de-duplication here also hints at a conflict you would want to detect.",
    },
    {
      kind: "code",
      id: "pages-to-app",
      title: "Map Pages Router files to App Router equivalents",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`pagesToApp(file)\` that maps a Pages Router file path to the App Router file that replaces it. Keep the original extension.

| Input | Output |
|---|---|
| \`pages/index.tsx\` | \`app/page.tsx\` |
| \`pages/about.tsx\` | \`app/about/page.tsx\` |
| \`pages/blog/index.tsx\` | \`app/blog/page.tsx\` |
| \`pages/blog/[slug].tsx\` | \`app/blog/[slug]/page.tsx\` |
| \`pages/api/users.ts\` | \`app/api/users/route.ts\` |
| \`pages/_app.tsx\` and \`pages/_document.tsx\` | \`app/layout.tsx\` |
| \`pages/404.tsx\` | \`app/not-found.tsx\` |`,
      requirements: ["Handle index files", "Turn files into folders with page files", "API routes become route files", "Map _app/_document and 404"],
      input: `pagesToApp("pages/blog/[slug].tsx")`,
      expectedOutput: `"app/blog/[slug]/page.tsx"`,
      starter: `function pagesToApp(file) {
  return file.replace("pages/", "app/");
}
`,
      hints: [
        "Split off the extension first: everything after the last '.'.",
        "Handle the special names (`_app`, `_document`, `404`) before the general case.",
        "For the general case, drop a trailing `index`, choose `route` when the path starts with `api/`, otherwise `page`.",
      ],
      tests: [
        { description: "home page", call: `pagesToApp("pages/index.tsx")`, expected: "app/page.tsx" },
        { description: "simple page", call: `pagesToApp("pages/about.tsx")`, expected: "app/about/page.tsx" },
        { description: "dynamic page", call: `pagesToApp("pages/blog/[slug].tsx")`, expected: "app/blog/[slug]/page.tsx" },
        { description: "API route", call: `pagesToApp("pages/api/users.ts")`, expected: "app/api/users/route.ts" },
        { description: "_app becomes the root layout", call: `pagesToApp("pages/_app.tsx")`, expected: "app/layout.tsx" },
        { description: "nested index", call: `pagesToApp("pages/blog/index.jsx")`, expected: "app/blog/page.jsx", hidden: true },
        { description: "404 page", call: `pagesToApp("pages/404.tsx")`, expected: "app/not-found.tsx", hidden: true },
        { description: "_document also maps to the root layout", call: `pagesToApp("pages/_document.js")`, expected: "app/layout.js", hidden: true },
        { description: "catch-all API route", call: `pagesToApp("pages/api/files/[...path].ts")`, expected: "app/api/files/[...path]/route.ts", hidden: true },
      ],
      solution: `function pagesToApp(file) {
  const withoutPrefix = file.replace(/^pages\\//, "");
  const dot = withoutPrefix.lastIndexOf(".");
  const ext = withoutPrefix.slice(dot + 1);
  const name = withoutPrefix.slice(0, dot);

  if (name === "_app" || name === "_document") return "app/layout." + ext;
  if (name === "404") return "app/not-found." + ext;

  const segments = name.split("/");
  if (segments[segments.length - 1] === "index") segments.pop();
  const kind = segments[0] === "api" ? "route" : "page";
  const folder = segments.length ? segments.join("/") + "/" : "";
  return "app/" + folder + kind + "." + ext;
}`,
      explanation: "The Pages Router uses files as routes, while the App Router uses folders plus a `page`/`route` file. `_app` and `_document` both collapse into the required root layout, and the custom 404 page becomes `not-found`. In a real migration you would also convert data functions, but the file mapping is the first step.",
    },
  ],

  quiz: [
    {
      id: "q-routable",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which file makes `app/settings` publicly accessible at `/settings`?",
      options: ["app/settings/layout.tsx", "app/settings/index.tsx", "app/settings/page.tsx", "app/settings/settings.tsx"],
      answer: 2,
      optionNotes: ["A layout alone does not make a route public.", "`index` is a Pages Router convention, not App Router.", null, "Arbitrary file names are colocated, not routable."],
      explanation: "A segment becomes a public route only when it has a `page` (or `route`) file.",
    },
    {
      id: "q-private",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`app/_drafts/new/page.tsx` is reachable at `/_drafts/new`.",
      answer: false,
      explanation: "Folders starting with an underscore are private: the folder and all its children are excluded from routing, even if they contain a `page` file.",
    },
    {
      id: "q-hierarchy",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`app/dashboard/layout.tsx` throws during render. `app/dashboard/error.tsx` and `app/error.tsx` both exist. Which error UI is shown?",
      options: ["app/dashboard/error.tsx", "app/error.tsx", "Neither: the app crashes", "global-error.tsx only"],
      answer: 1,
      optionNotes: ["The dashboard error boundary is rendered inside the dashboard layout, so it cannot catch the layout's own errors.", null, "A parent boundary exists, so the error is caught.", "global-error is only used when the root layout fails or no other boundary catches the error."],
      explanation: "In the component hierarchy, `error` sits inside `layout` of the same segment, so layout errors bubble to the parent segment's `error.tsx`.",
    },
    {
      id: "q-pages-api",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which App Router feature replaces `getStaticPaths` from the Pages Router?",
      options: ["generateMetadata", "generateStaticParams", "getServerSideProps", "dynamicParams = true"],
      answer: 1,
      explanation: "`generateStaticParams` returns the param values to prerender for a dynamic segment, the role `getStaticPaths` played in the Pages Router.",
    },
    {
      id: "q-proxy-location",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A team adds `app/proxy.ts` to redirect unauthenticated users, but it never runs. Why?",
      options: ["Proxy only works in the Pages Router", "proxy.ts must be at the project root (or src/), next to app/", "Proxy must be named middleware.ts in v16", "Proxy requires the Edge runtime"],
      answer: 1,
      optionNotes: ["Proxy works with both routers.", null, "v16 renamed middleware.ts to proxy.ts; middleware is deprecated.", "In v16 Proxy runs on the Node.js runtime."],
      explanation: "`proxy.ts` is a top-level file convention. Inside `app/` it is just a module that nothing imports.",
    },
    {
      id: "q-root-layout",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The root layout must render two HTML elements that the Pages Router used to provide via `_document`. Name the outer one (tag name only).",
      accepted: ["html", "<html>"],
      explanation: "The root layout renders `<html>` and `<body>`; the App Router has no `_document`.",
    },
  ],

  recap: [
    "`app/` is the App Router, `pages/` the legacy Pages Router, `public/` static assets, `src/` optional.",
    "Only `page` and `route` files create public URLs; other files can be colocated safely.",
    "Special files nest as layout → template → error → loading → not-found → page.",
    "`_folder` excludes a subtree from routing; `(group)` folders do not appear in URLs.",
    "Root files: `next.config.ts`, `proxy.ts` (was `middleware.ts`), `instrumentation.ts`, `.env*`.",
    "Both routers can coexist for incremental migration, but never define one URL in both.",
  ],

  flashcards: [
    { id: "fc-routable", kind: "concept", front: "Which files make a segment publicly routable?", back: "`page` (UI) and `route` (Route Handler)." },
    { id: "fc-private", kind: "syntax", front: "How do you make a folder private (non-routable)?", back: "Prefix it with an underscore: `_components`." },
    { id: "fc-hierarchy", kind: "concept", front: "Special file nesting order?", back: "layout → template → error → loading → not-found → page/nested layout." },
    { id: "fc-pages-data", kind: "definition", front: "Pages Router data functions?", back: "`getStaticProps` (+`getStaticPaths`), `getServerSideProps`, legacy `getInitialProps`." },
    { id: "fc-route-page", kind: "mistake", front: "Can `page.tsx` and `route.ts` share a folder?", back: "No. A segment is either a page or an endpoint; it is a conflict." },
  ],

  references: [
    { label: "Next.js Docs: Project Structure", url: "https://nextjs.org/docs/app/getting-started/project-structure" },
    { label: "Next.js Docs: Layouts and Pages", url: "https://nextjs.org/docs/app/getting-started/layouts-and-pages" },
    { label: "Next.js Docs: Migrating from the Pages Router", url: "https://nextjs.org/docs/app/guides/migrating/app-router-migration" },
    { label: "Next.js Docs: Pages Router", url: "https://nextjs.org/docs/pages" },
  ],
};

export default projectStructure;
