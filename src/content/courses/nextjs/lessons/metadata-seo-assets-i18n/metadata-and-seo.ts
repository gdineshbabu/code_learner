import type { Lesson } from "@/types/content";

const metadataAndSeo: Lesson = {
  slug: "metadata-and-seo",
  title: "Metadata API and SEO",
  level: "intermediate",
  minutes: 35,
  summary: "Describe every page to browsers, search engines and social networks with the Metadata API, file-based metadata, sitemaps, robots rules and structured data.",
  objectives: [
    "Define static metadata with the `metadata` export and dynamic metadata with `generateMetadata`",
    "Predict how metadata from nested layouts and pages is merged, including title templates",
    "Use file conventions for Open Graph images, icons, sitemaps, robots.txt and manifests",
    "Explain streaming metadata and why HTML-limited bots receive blocking metadata",
  ],
  keyConcepts: ["metadata export", "generateMetadata", "title.template", "Shallow merging", "metadataBase", "sitemap.ts / robots.ts", "opengraph-image", "JSON-LD", "Streaming metadata"],

  what: `The **Metadata API** is how an App Router application fills the document \`<head>\`: \`<title>\`, \`<meta name="description">\`, Open Graph and Twitter tags, canonical links, robots directives, icons and more.

There are two ways to define it:

- **Config-based**: export a \`metadata\` object or an async \`generateMetadata\` function from a \`layout.tsx\` or \`page.tsx\` (Server Components only).
- **File-based**: drop special files into a route segment, such as \`opengraph-image.png\`, \`icon.svg\`, \`sitemap.ts\` or \`robots.ts\`, and Next.js generates the matching tags or responses.

Next.js collects the metadata of every segment in the matched route, merges it, and renders the result into the HTML it sends.`,

  why: `Search engines rank and display pages using titles, descriptions, canonical URLs and structured data. Social networks build link previews from Open Graph tags. Browsers use icons, theme colours and manifests. Getting these wrong costs real traffic: duplicate titles, missing canonical links that split ranking between URL variants, or broken preview images on every shared link.

Hand-writing \`<head>\` tags across hundreds of routes does not scale and is easy to get inconsistent. The Metadata API makes metadata **typed, colocated with the route, data-driven** (for example a product title from the database) and **deduplicated**, while keeping it on the server so it is present in the initial HTML.`,

  how: `For a request to \`/blog/hello\`, Next.js resolves metadata in **route order**, from the root layout down to the page:

1. \`app/layout.tsx\` → \`app/blog/layout.tsx\` → \`app/blog/[slug]/page.tsx\`.
2. Each segment contributes either a static \`metadata\` object or the result of \`generateMetadata({ params, searchParams }, parent)\`.
3. The objects are **shallowly merged**: a later segment's key replaces the earlier one entirely. Nested objects such as \`openGraph\` or \`robots\` are not deep-merged.
4. \`title\` is special: a layout can declare \`title.template\` (for example \`'%s | Acme'\`) that is applied to titles defined in **child** segments.
5. File-based metadata (\`opengraph-image\`, \`icon\` …) is added and takes priority over config-based values for the same field.
6. The final tags are rendered into \`<head>\`. When \`generateMetadata\` is slow, Next.js can **stream** the metadata after the initial UI for browsers, but waits for it before sending HTML to **HTML-limited bots** that only read the initial \`<head>\`.`,

  subtopics: [
    {
      title: "Static `metadata` vs `generateMetadata`",
      body: `Use the static \`metadata\` object when values are known at build time. Use \`generateMetadata\` when values depend on route params or fetched data. In Next.js 15 and later \`params\` and \`searchParams\` are **Promises** and must be awaited (synchronous access was removed in Next.js 16).

\`generateMetadata\` and the page usually need the same record. Wrap the data function in React's \`cache()\` (or use \`use cache\`) so the query runs once per request, not twice. A segment cannot export both \`metadata\` and \`generateMetadata\`.

> [!NOTE]
> Metadata is only supported in **Server Components**. If a page needs interactivity, keep \`page.tsx\` a Server Component that exports metadata and render a separate \`'use client'\` component inside it.`,
      code: {
        language: "tsx",
        filename: "app/products/[id]/page.tsx",
        code: `import type { Metadata, ResolvingMetadata } from 'next'
import { cache } from 'react'
import { db } from '@/lib/db'

const getProduct = cache(async (id: string) => db.product.findUnique({ where: { id } }))

export async function generateMetadata(
  { params }: PageProps<'/products/[id]'>,
  parent: ResolvingMetadata
): Promise<Metadata> {
  const { id } = await params
  const product = await getProduct(id)
  const previousImages = (await parent).openGraph?.images ?? []

  return {
    title: product?.name ?? 'Product not found',
    description: product?.summary,
    openGraph: { images: [product?.imageUrl ?? '', ...previousImages] },
  }
}

export default async function Page({ params }: PageProps<'/products/[id]'>) {
  const { id } = await params
  const product = await getProduct(id) // deduplicated by cache()
  return <h1>{product?.name}</h1>
}`,
      },
    },
    {
      title: "Title templates, `default` and `absolute`",
      body: `\`title\` can be a string or an object:

- \`title: 'Blog'\` sets the segment's title and is **augmented by the closest parent template**.
- \`title: { template: '%s | Acme', default: 'Acme' }\` in a layout defines a template for **child segments** and a default for children that set no title. A \`default\` is required when you add a template.
- \`title: { absolute: 'Checkout' }\` ignores any parent template.

Per the docs, a template defined in a \`layout.tsx\` does **not** apply to a title defined in the \`page.tsx\` of the **same** route segment (it applies to deeper segments), and a template in \`page.tsx\` has no effect because a page is always the terminating segment.`,
    },
    {
      title: "Merging rules and `metadataBase`",
      body: `Metadata objects are merged **shallowly** in route order. If the root layout defines \`openGraph: { title, description, images }\` and a page defines \`openGraph: { title }\`, the page's object replaces the whole layout object, so \`description\` and \`images\` disappear. Share nested fields by spreading a common object into each segment. The \`other\` field is the exception: its custom tag names are merged.

\`metadataBase\` (usually set once in the root layout) lets URL fields such as \`openGraph.images\` and \`alternates.canonical\` use relative paths; Next.js composes them into absolute URLs, which social crawlers require.`,
      code: {
        language: "tsx",
        filename: "app/layout.tsx",
        code: `import type { Metadata } from 'next'

export const metadata: Metadata = {
  metadataBase: new URL('https://acme.com'),
  title: { template: '%s | Acme', default: 'Acme' },
  description: 'Tools for builders',
  alternates: { canonical: '/' },
  robots: { index: true, follow: true },
}`,
      },
    },
    {
      title: "File-based metadata: images, icons, sitemap, robots, manifest",
      body: `Special files generate metadata without config:

| File | Produces |
|---|---|
| \`favicon.ico\`, \`icon.(png|svg|tsx)\`, \`apple-icon\` | \`<link rel="icon">\` tags |
| \`opengraph-image.(png|jpg|tsx)\`, \`twitter-image\` | \`og:image\` / \`twitter:image\` tags |
| \`sitemap.(xml|ts)\` | \`/sitemap.xml\` |
| \`robots.(txt|ts)\` | \`/robots.txt\` |
| \`manifest.(json|ts)\` | Web app manifest link |

Files ending in \`.tsx\`/\`.ts\` are **special Route Handlers**: \`opengraph-image.tsx\` can return an \`ImageResponse\` (from \`next/og\`) that renders JSX to a PNG, so every blog post gets a generated preview image. They are static by default unless they use request-time APIs. In Next.js 16 the \`params\` passed to image generators and the \`id\` passed to \`sitemap\` are Promises.`,
    },
    {
      title: "Structured data, streaming metadata and bots",
      body: `Search engines read **JSON-LD** structured data (products, articles, breadcrumbs). Next.js has no special API for it: render a \`<script type="application/ld+json">\` in the page and escape \`<\` to avoid script injection from user content.

Since Next.js 15.2, metadata from \`generateMetadata\` can **stream**: the page UI is sent first and the tags are appended when ready, so a slow metadata query no longer blocks the first paint. HTML-limited bots (detected by user agent, configurable with \`htmlLimitedBots\` in \`next.config\`) still get blocking metadata in the initial \`<head>\`. With Cache Components, those bots skip the prerendered shell and are rendered at request time, so data the shell depends on must also be available at runtime.

> [!INFO]
> **Legacy:** the Pages Router used the \`next/head\` component inside each page. It still works there, but App Router routes use the Metadata API instead.`,
    },
  ],

  syntax: {
    body: "The three forms you will use most: a static object, a dynamic function, and a file-based generator.",
    code: {
      language: "tsx",
      filename: "app/blog/[slug]/opengraph-image.tsx",
      code: `import { ImageResponse } from 'next/og'
import { getPost } from '@/lib/posts'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = 'Blog post preview'

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = await getPost(slug)
  return new ImageResponse(
    <div style={{ fontSize: 64, display: 'flex', padding: 48 }}>{post.title}</div>,
    size
  )
}`,
    },
  },

  examples: [
    {
      id: "static-metadata",
      title: "Static metadata with a title template",
      level: "basic",
      language: "tsx",
      filename: "app/blog/layout.tsx",
      code: `import type { Metadata } from 'next'

// Root layout has: title: { template: '%s | Acme', default: 'Acme' }
export const metadata: Metadata = {
  title: { template: '%s | Acme Blog', default: 'Blog' },
  description: 'Articles from the Acme team',
}

export default function BlogLayout({ children }: LayoutProps<'/blog'>) {
  return <section>{children}</section>
}

// app/blog/page.tsx sets no title       → <title>Blog | Acme</title>
// app/blog/[slug]/page.tsx title: 'Hi'  → <title>Hi | Acme Blog</title>`,
      explanation: "The blog layout's own `default` ('Blog') is augmented by the **root** template, giving 'Blog | Acme'. The layout's new template only applies to its children, so a post titled 'Hi' becomes 'Hi | Acme Blog'.",
    },
    {
      id: "merge-model",
      title: "Modelling shallow merging and title templates",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A simplified model of how Next.js merges metadata along a route.
function merge(chain) {
  let result = {};
  let template = null;
  let title;
  for (const { kind, metadata } of chain) {
    const { title: t, ...rest } = metadata;
    result = { ...result, ...rest }; // shallow: nested objects replaced
    if (typeof t === "string") title = template ? template.replace("%s", t) : t;
    else if (t && t.absolute) title = t.absolute;
    else if (t && t.default) title = template ? template.replace("%s", t.default) : t.default;
    if (kind === "layout" && t && t.template) template = t.template; // children only
  }
  return { ...result, title };
}

const out = merge([
  { kind: "layout", metadata: { title: { template: "%s | Acme", default: "Acme" }, openGraph: { siteName: "Acme", locale: "en" } } },
  // app/pricing/page.tsx: a child segment of the root layout
  { kind: "page", metadata: { title: "Pricing", openGraph: { title: "Pricing" } } },
]);
console.log(out.title);
console.log(out.openGraph);`,
      expectedOutput: `Pricing | Acme
{ title: 'Pricing' }`,
      explanation: "The page title picks up the root template. The page's `openGraph` object **replaces** the layout's, so `siteName` and `locale` are lost: this is the most common metadata surprise in production. Spread a shared object into both segments to keep fields.",
    },
    {
      id: "sitemap-robots",
      title: "Data-driven sitemap.ts and robots.ts",
      level: "advanced",
      language: "typescript",
      filename: "app/sitemap.ts",
      code: `import type { MetadataRoute } from 'next'
import { getAllPosts } from '@/lib/posts'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getAllPosts()
  return [
    { url: 'https://acme.com', lastModified: new Date(), changeFrequency: 'weekly', priority: 1 },
    ...posts.map((post) => ({
      url: \`https://acme.com/blog/\${post.slug}\`,
      lastModified: post.updatedAt,
    })),
  ]
}

// app/robots.ts
// export default function robots(): MetadataRoute.Robots {
//   return {
//     rules: { userAgent: '*', allow: '/', disallow: '/admin/' },
//     sitemap: 'https://acme.com/sitemap.xml',
//   }
// }`,
      explanation: "Both files are special Route Handlers served at `/sitemap.xml` and `/robots.txt`. They are cached/prerendered by default unless they use request-time APIs. For very large sites, `generateSitemaps` splits the sitemap into several files (Google caps each at 50,000 URLs).",
    },
    {
      id: "json-ld",
      title: "Real-world: product page with JSON-LD and canonical URL",
      level: "real-world",
      language: "tsx",
      filename: "app/products/[id]/page.tsx",
      code: `import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getProduct } from '@/lib/products' // wrapped in React cache()

export async function generateMetadata({ params }: PageProps<'/products/[id]'>): Promise<Metadata> {
  const { id } = await params
  const product = await getProduct(id)
  if (!product) return { title: 'Not found', robots: { index: false } }
  return {
    title: product.name,
    description: product.summary,
    alternates: { canonical: \`/products/\${id}\` }, // resolved against metadataBase
    openGraph: { title: product.name, images: [product.imageUrl] },
  }
}

export default async function ProductPage({ params }: PageProps<'/products/[id]'>) {
  const { id } = await params
  const product = await getProduct(id)
  if (!product) notFound()

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    offers: { '@type': 'Offer', price: product.price, priceCurrency: 'USD' },
  }

  return (
    <article>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\\\u003c') }}
      />
      <h1>{product.name}</h1>
    </article>
  )
}`,
      explanation: "Canonical URLs stop query-string variants (`?ref=twitter`) from competing in search results. Missing products get `noindex` metadata and a real 404 via `notFound()`. Escaping `<` in the JSON-LD string prevents a product name containing `</script>` from breaking out of the script tag.",
    },
  ],

  internals: `### Resolution pipeline

When a route renders, Next.js builds a list of metadata sources for every segment (layout and page modules, plus file-based metadata found next to them). It evaluates \`generateMetadata\` functions **concurrently** where possible, but each one can \`await parent\` to read the already-resolved metadata of the segments above it, which forces ordering for that segment.

The results are merged in route order into a single resolved object and converted into React elements for \`<head>\`. File-based metadata has higher priority and overrides config-based fields such as \`openGraph.images\` or \`icons\`.

### Streaming and bots

Because \`generateMetadata\` runs on the server, a slow query used to delay the whole response. Since 15.2 the metadata can be rendered in a separate stream chunk after the shell. Next.js inspects the \`User-Agent\` against a built-in list of HTML-limited crawlers; for those it waits for metadata before flushing \`<head>\`. Setting \`htmlLimitedBots: /.*/\` disables streaming metadata entirely, at the cost of slower responses.

### Deduplication

\`fetch\` calls with the same URL and options inside \`generateMetadata\`, the layouts and the page are memoized for the duration of the request; for database calls use React \`cache()\`, which keys on the function and its arguments.`,

  mistakes: [
    {
      title: "Expecting nested metadata objects to deep-merge",
      explanation: "Defining `openGraph` in a page replaces the entire `openGraph` object from the layout. Images or site names set in the root layout silently disappear from previews.",
      wrong: { language: "tsx", filename: "app/about/page.tsx", code: `export const metadata = {\n  openGraph: { title: 'About' }, // root layout's og images are gone\n}` },
      right: { language: "tsx", filename: "app/about/page.tsx", code: `import { sharedOpenGraph } from '../shared-metadata'\n\nexport const metadata = {\n  openGraph: { ...sharedOpenGraph, title: 'About' },\n}` },
    },
    {
      title: "Exporting metadata from a Client Component",
      explanation: "`metadata` and `generateMetadata` are ignored or rejected in files marked `'use client'`. Keep the page a Server Component and move interactive parts into a child component.",
      wrong: { language: "tsx", filename: "app/settings/page.tsx", code: `'use client'\nexport const metadata = { title: 'Settings' }\nexport default function Page() { /* useState ... */ }` },
      right: { language: "tsx", filename: "app/settings/page.tsx", code: `import { SettingsForm } from './settings-form' // 'use client' inside\nexport const metadata = { title: 'Settings' }\nexport default function Page() { return <SettingsForm /> }` },
    },
    {
      title: "Fetching the same record twice without deduplication",
      explanation: "A database query called from both `generateMetadata` and the page runs twice per request unless it is wrapped in React `cache()` (or cached with `use cache`). `fetch` is memoized automatically; ORM calls are not.",
      wrong: { language: "typescript", code: `export async function getPost(slug: string) {\n  return db.post.findUnique({ where: { slug } })\n}` },
      right: { language: "typescript", code: `import { cache } from 'react'\nexport const getPost = cache(async (slug: string) =>\n  db.post.findUnique({ where: { slug } })\n)` },
    },
    {
      title: "Relative Open Graph URLs without `metadataBase`",
      explanation: "Crawlers require absolute image URLs. Without `metadataBase` a relative `openGraph.images` value cannot be resolved; Next.js warns and falls back to localhost in development, which produces broken previews if deployed that way.",
    },
  ],

  bestPractices: [
    "Set `metadataBase`, a `title.template` with `default`, and a site-wide description in the root layout.",
    "Give every indexable page a unique title, description and canonical URL; set `robots: { index: false }` on search results, drafts and error states.",
    "Deduplicate data shared by `generateMetadata` and the page with React `cache()` or `use cache`.",
    "Prefer generated `opengraph-image.tsx` files for content-heavy sites so every page has a consistent preview without manual design work.",
    "Generate `sitemap.ts` from the same data source as your routes so new content is discoverable automatically, and reference it from `robots.ts`.",
    "Validate structured data with Google's Rich Results Test and escape `<` when embedding JSON-LD.",
  ],

  interview: [
    {
      question: "How are metadata objects from nested layouts and a page combined?",
      answer: "They are evaluated from the root layout to the page and shallowly merged: a later segment's top-level key replaces the earlier one. Nested objects such as `openGraph` are replaced, not deep-merged (the `other` field is the exception). `title` additionally supports `template`, `default` and `absolute`, where a layout's template applies to titles from child segments.",
      level: "intermediate",
    },
    {
      question: "Why can `generateMetadata` only run in Server Components, and how do you avoid it slowing down the page?",
      answer: "Metadata must be resolved on the server so it can be part of the HTML that crawlers and link-preview bots read. To keep it fast, deduplicate shared queries with React `cache()`/`use cache`, keep the function lean, and rely on streaming metadata (15.2+), which sends the UI first to browsers while HTML-limited bots still receive blocking metadata.",
      level: "intermediate",
    },
    {
      question: "What is the difference between `opengraph-image.png` and `openGraph.images` in the metadata object?",
      answer: "Both produce `og:image` tags. The file convention is colocated with a segment, can be generated dynamically with `ImageResponse` in a `.tsx` file, and takes priority over the config-based `openGraph.images` field. The config field is convenient for remote image URLs coming from a CMS.",
      level: "beginner",
    },
    {
      question: "A product page sometimes shows the wrong canonical URL after a refactor. How would you debug it?",
      answer: "Check which segments set `alternates` (a later segment replaces earlier ones), confirm `metadataBase` is set in the root layout so relative canonicals resolve correctly, view the rendered `<head>` with `curl` (bots see the initial HTML), and check whether the value comes from a streamed `generateMetadata` that depends on data unavailable at request time.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-metadata",
      title: "Resolve metadata along a route",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`resolveMetadata(chain)\`. \`chain\` is an array of segments from the root layout to the page: \`{ kind: "layout" | "page", metadata: {...} }\`. Each entry lives in a **deeper** route segment than the previous one (for example \`app/layout.tsx\` → \`app/blog/layout.tsx\` → \`app/blog/[slug]/page.tsx\`). Return the merged metadata object:

- All keys except \`title\` are merged **shallowly**: later segments replace earlier values for the same key.
- \`title\` rules (a "template" is the most recent \`title.template\` declared by a **layout above** the current segment):
  - string \`t\` → resolved title is \`template\` with \`%s\` replaced by \`t\`, or \`t\` if there is no template.
  - \`{ absolute }\` → resolved title is \`absolute\` (ignores templates).
  - \`{ default }\` → resolved like a string using \`default\`.
  - A **layout** with \`title.template\` sets the template for segments **after** it. A page's template is ignored.
  - A segment without \`title\` keeps the title resolved so far.
- The result has a string \`title\` key only if some segment resolved a title.`,
      requirements: ["Shallow merge in route order", "Apply templates only to later segments", "Support string, absolute and default titles", "Ignore templates declared by pages"],
      input: `resolveMetadata([
  { kind: "layout", metadata: { title: { template: "%s | Acme", default: "Acme" } } },
  { kind: "page", metadata: { title: "Pricing" } },
])`,
      expectedOutput: `{ title: "Pricing | Acme" }`,
      starter: `function resolveMetadata(chain) {
  const result = {};
  for (const segment of chain) {
    Object.assign(result, segment.metadata);
  }
  return result;
}
`,
      hints: [
        "Keep three variables while looping: the merged object, the current template, and the resolved title.",
        "Destructure `const { title, ...rest } = segment.metadata` and merge `rest` with spread; handle `title` separately.",
        "Update the template **after** resolving the current segment's title, and only when `kind === \"layout\"`.",
      ],
      tests: [
        { description: "page title uses root template", call: `resolveMetadata([{ kind: "layout", metadata: { title: { template: "%s | Acme", default: "Acme" } } }, { kind: "page", metadata: { title: "Pricing" } }])`, expected: { title: "Pricing | Acme" } },
        { description: "page without title inherits layout default", call: `resolveMetadata([{ kind: "layout", metadata: { title: { template: "%s | Acme", default: "Acme" }, description: "Root" } }, { kind: "page", metadata: { description: "Home" } }])`, expected: { title: "Acme", description: "Home" } },
        { description: "absolute ignores template", call: `resolveMetadata([{ kind: "layout", metadata: { title: { template: "%s | Acme", default: "Acme" } } }, { kind: "page", metadata: { title: { absolute: "Checkout" } } }])`, expected: { title: "Checkout" } },
        { description: "nested objects are replaced, not merged", call: `resolveMetadata([{ kind: "layout", metadata: { openGraph: { siteName: "Acme", title: "Acme" } } }, { kind: "page", metadata: { title: "Blog", openGraph: { title: "Blog" } } }])`, expected: { openGraph: { title: "Blog" }, title: "Blog" } },
        { description: "nested layout default uses parent template, its template applies to children", call: `resolveMetadata([{ kind: "layout", metadata: { title: { template: "%s | Acme", default: "Acme" } } }, { kind: "layout", metadata: { title: { template: "%s | Acme Blog", default: "Blog" } } }, { kind: "page", metadata: { title: "Hello" } }])`, expected: { title: "Hello | Acme Blog" }, hidden: true },
        { description: "page template is ignored", call: `resolveMetadata([{ kind: "page", metadata: { title: { template: "%s!", default: "Solo" } } }])`, expected: { title: "Solo" }, hidden: true },
        { description: "no titles anywhere", call: `resolveMetadata([{ kind: "layout", metadata: { description: "x" } }])`, expected: { description: "x" }, hidden: true },
      ],
      solution: `function resolveMetadata(chain) {
  let merged = {};
  let template = null;
  let title;

  for (const { kind, metadata } of chain) {
    const { title: t, ...rest } = metadata;
    merged = { ...merged, ...rest };

    const apply = (value) => (template ? template.replace("%s", value) : value);
    if (typeof t === "string") title = apply(t);
    else if (t && t.absolute !== undefined) title = t.absolute;
    else if (t && t.default !== undefined) title = apply(t.default);

    // A layout's template only affects the segments below it.
    if (kind === "layout" && t && typeof t === "object" && t.template) template = t.template;
  }

  if (title !== undefined) merged.title = title;
  return merged;
}`,
      explanation: "Shallow merging with object spread reproduces Next.js's replace-by-key behaviour. The template is updated only after the current segment is resolved, which models the rule that a template applies to **child** segments. Pages can never set a template because nothing comes after them.",
    },
    {
      kind: "code",
      id: "build-robots",
      title: "Generate robots.txt from a robots config",
      difficulty: "easy",
      language: "javascript",
      prompt: `\`robots.ts\` returns an object that Next.js turns into a text file. Write \`buildRobots(config)\` that models this:

- \`config.rules\` is an object **or** an array of objects \`{ userAgent, allow?, disallow? }\`; \`userAgent\`, \`allow\` and \`disallow\` can each be a string or an array of strings.
- For each rule group output one \`User-Agent: x\` line per agent, then one \`Allow: path\` line per allow path, then one \`Disallow: path\` line per disallow path, then an empty line.
- If \`config.sitemap\` is set (string or array), append one \`Sitemap: url\` line per entry.
- Join lines with \`"\\n"\` and trim trailing whitespace from the final string.`,
      requirements: ["Accept a single rule object or an array", "Normalise string-or-array fields", "Keep the order User-Agent → Allow → Disallow", "Append sitemap lines last"],
      input: `buildRobots({ rules: { userAgent: "*", allow: "/", disallow: "/admin/" }, sitemap: "https://acme.com/sitemap.xml" })`,
      expectedOutput: `"User-Agent: *\\nAllow: /\\nDisallow: /admin/\\n\\nSitemap: https://acme.com/sitemap.xml"`,
      starter: `function buildRobots(config) {
  return "User-Agent: *";
}
`,
      hints: [
        "Write a helper `toArray(v)` that returns `[]` for undefined, `v` for arrays and `[v]` otherwise.",
        "Collect lines in an array, push an empty string after each rule group, then `lines.join(\"\\n\").trim()`.",
      ],
      tests: [
        { description: "single rule with sitemap", call: `buildRobots({ rules: { userAgent: "*", allow: "/", disallow: "/admin/" }, sitemap: "https://acme.com/sitemap.xml" })`, expected: "User-Agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: https://acme.com/sitemap.xml" },
        { description: "multiple disallow paths, no sitemap", call: `buildRobots({ rules: { userAgent: "*", disallow: ["/api/", "/drafts/"] } })`, expected: "User-Agent: *\nDisallow: /api/\nDisallow: /drafts/" },
        { description: "array of rule groups", call: `buildRobots({ rules: [{ userAgent: "Googlebot", allow: "/" }, { userAgent: ["Bingbot", "Applebot"], disallow: "/private/" }] })`, expected: "User-Agent: Googlebot\nAllow: /\n\nUser-Agent: Bingbot\nUser-Agent: Applebot\nDisallow: /private/" },
        { description: "multiple sitemaps", call: `buildRobots({ rules: { userAgent: "*", allow: "/" }, sitemap: ["https://a.com/s1.xml", "https://a.com/s2.xml"] })`, expected: "User-Agent: *\nAllow: /\n\nSitemap: https://a.com/s1.xml\nSitemap: https://a.com/s2.xml", hidden: true },
      ],
      solution: `function buildRobots(config) {
  const toArray = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
  const lines = [];
  for (const rule of toArray(config.rules)) {
    for (const agent of toArray(rule.userAgent)) lines.push("User-Agent: " + agent);
    for (const path of toArray(rule.allow)) lines.push("Allow: " + path);
    for (const path of toArray(rule.disallow)) lines.push("Disallow: " + path);
    lines.push("");
  }
  for (const url of toArray(config.sitemap)) lines.push("Sitemap: " + url);
  return lines.join("\\n").trim();
}`,
      explanation: "Normalising every string-or-array field with one helper keeps the generator simple, which mirrors how Next.js accepts flexible `MetadataRoute.Robots` shapes and serialises them into the plain-text robots format.",
    },
    {
      kind: "self-check",
      id: "seo-audit-blog",
      title: "Add complete SEO to a blog",
      difficulty: "medium",
      language: "tsx",
      prompt: "For a blog with `app/layout.tsx`, `app/blog/page.tsx` and `app/blog/[slug]/page.tsx`, add metadata so that every page has a correct title, description, canonical URL, Open Graph image and appears in a sitemap.",
      requirements: ["Root layout sets metadataBase and a title template", "Post pages use generateMetadata with a cached data function", "Generated Open Graph image per post", "sitemap.ts and robots.ts"],
      hints: ["Start with the root layout: it controls defaults for every route.", "Reuse one `cache()`-wrapped `getPost` in both `generateMetadata` and the page."],
      checklist: [
        "Root layout exports `metadataBase`, `title: { template, default }` and a description",
        "`app/blog/[slug]/page.tsx` awaits `params` in `generateMetadata` and sets `alternates.canonical`",
        "`getPost` is wrapped in React `cache()` (or uses `use cache`) so it runs once per request",
        "`app/blog/[slug]/opengraph-image.tsx` returns an `ImageResponse` with size 1200×630",
        "`app/sitemap.ts` lists the posts and `app/robots.ts` references the sitemap URL",
        "Viewing the page source (not DevTools) shows the expected `<title>` and `og:image`",
      ],
      solution: `// app/layout.tsx
export const metadata = {
  metadataBase: new URL('https://acme.com'),
  title: { template: '%s | Acme Blog', default: 'Acme Blog' },
  description: 'Engineering notes from Acme',
}

// lib/posts.ts
export const getPost = cache(async (slug: string) => db.post.findUnique({ where: { slug } }))

// app/blog/[slug]/page.tsx
export async function generateMetadata({ params }: PageProps<'/blog/[slug]'>) {
  const { slug } = await params
  const post = await getPost(slug)
  return { title: post?.title, description: post?.excerpt, alternates: { canonical: \`/blog/\${slug}\` } }
}

// app/blog/[slug]/opengraph-image.tsx → ImageResponse (see syntax section)
// app/sitemap.ts / app/robots.ts → see examples`,
      explanation: "Defaults live in the root layout; per-post data is derived from the same cached query that renders the page, so titles, canonicals and previews can never drift from the content. The page source check matters because crawlers read the server HTML, not the hydrated DOM.",
    },
  ],

  quiz: [
    {
      id: "q-og-merge",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "The root layout sets `openGraph: { siteName: 'Acme', images: ['/og.png'] }` and `app/about/page.tsx` sets `openGraph: { title: 'About' }`. What Open Graph data does `/about` render?",
      options: ["siteName, images and title", "Only title", "Only siteName and images", "A build error about conflicting keys"],
      answer: 1,
      optionNotes: ["Metadata is not deep-merged.", null, "The page's later value wins for the `openGraph` key.", "Conflicts are resolved by replacement, not errors."],
      explanation: "Metadata objects are merged shallowly in route order, so the page's `openGraph` object replaces the layout's entirely.",
    },
    {
      id: "q-template-same-segment",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A `title.template` defined in `app/blog/layout.tsx` is applied to titles from child segments such as `app/blog/[slug]/page.tsx`, but not to the blog layout's own `title.default`.",
      answer: true,
      explanation: "Templates apply to child segments. The layout's own `default` is augmented by the template of the closest **parent** layout, if any.",
    },
    {
      id: "q-file-metadata",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these files generate metadata or metadata routes automatically? (Select all that apply)",
      options: ["app/sitemap.ts", "app/opengraph-image.tsx", "app/head.tsx", "app/robots.ts", "app/icon.svg"],
      answers: [0, 1, 3, 4],
      optionNotes: [null, null, "`head.js` was an early App Router beta convention and is not supported; use the Metadata API.", null, null],
      explanation: "`sitemap`, `robots`, `opengraph-image`, `twitter-image`, `icon`, `apple-icon`, `favicon` and `manifest` are metadata file conventions.",
    },
    {
      id: "q-bots",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "`generateMetadata` on a product page takes 800 ms. Which statement describes Next.js 16 behaviour?",
      options: [
        "Every visitor waits 800 ms before receiving any HTML",
        "Browsers can receive the UI first with metadata streamed later; HTML-limited bots get blocking metadata in the initial head",
        "Metadata is computed on the client after hydration",
        "Slow metadata is skipped and default metadata is used",
      ],
      answer: 1,
      optionNotes: ["That was the behaviour before streaming metadata (15.2).", null, "Metadata is always resolved on the server.", "Next.js never silently drops resolved metadata."],
      explanation: "Streaming metadata sends the UI first for capable clients. Bots matching `htmlLimitedBots` wait for metadata so it appears in the initial `<head>`.",
    },
    {
      id: "q-dedupe",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which React function do you wrap around an ORM query so that `generateMetadata` and the page share one database call per request? (function name only)",
      accepted: ["cache", "React.cache"],
      explanation: "`cache()` from `react` memoizes a function per request on the server. `fetch` is memoized automatically, ORM calls are not.",
    },
    {
      id: "q-canonical-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Shared links show no preview image. The page sets `openGraph: { images: ['/og/post.png'] }`. What is the most likely missing piece?",
      options: ["`metadataBase` in the root layout", "`'use client'` on the page", "A `next/head` import", "`export const dynamic = 'force-static'`"],
      answer: 0,
      explanation: "Relative URL fields are resolved against `metadataBase`. Without it, crawlers do not receive a usable absolute image URL.",
    },
  ],

  recap: [
    "Export `metadata` (static) or `generateMetadata` (dynamic, async params) from Server Component layouts and pages.",
    "Metadata is resolved from the root layout to the page and merged shallowly; nested objects are replaced.",
    "`title.template` applies to child segments; `default` is required with a template; `absolute` ignores templates.",
    "File conventions generate icons, Open Graph images (`ImageResponse`), `sitemap.xml`, `robots.txt` and manifests.",
    "Set `metadataBase` so relative URLs become absolute for crawlers.",
    "Metadata can stream to browsers (15.2+) while HTML-limited bots receive it blocking in the initial head.",
    "JSON-LD is rendered as an escaped `<script type=\"application/ld+json\">`; `next/head` is Pages Router only.",
  ],

  flashcards: [
    { id: "fc-merge", kind: "concept", front: "How are metadata objects from multiple segments merged?", back: "Shallowly, in route order (root → page). Later keys replace earlier ones; nested objects like `openGraph` are not deep-merged." },
    { id: "fc-template", kind: "syntax", front: "Title template syntax with a default", back: "`title: { template: '%s | Acme', default: 'Acme' }` in a layout. Applies to children's titles." },
    { id: "fc-metadatabase", kind: "definition", front: "What does `metadataBase` do?", back: "Sets the base URL used to turn relative URL fields (OG images, canonical) into absolute URLs." },
    { id: "fc-streaming-meta", kind: "interview", front: "Why do bots get blocking metadata?", back: "HTML-limited bots only read the initial `<head>`, so Next.js waits for `generateMetadata` for user agents matching `htmlLimitedBots`." },
    { id: "fc-client-meta", kind: "mistake", front: "Can a `'use client'` page export `metadata`?", back: "No. Metadata is Server Component only; move interactivity into a child Client Component." },
  ],

  references: [
    { label: "Next.js: Metadata and OG images", url: "https://nextjs.org/docs/app/getting-started/metadata-and-og-images" },
    { label: "Next.js: generateMetadata", url: "https://nextjs.org/docs/app/api-reference/functions/generate-metadata" },
    { label: "Next.js: Metadata file conventions", url: "https://nextjs.org/docs/app/api-reference/file-conventions/metadata" },
    { label: "Next.js: JSON-LD guide", url: "https://nextjs.org/docs/app/guides/json-ld" },
    { label: "Google Search Central: SEO starter guide", url: "https://developers.google.com/search/docs/fundamentals/seo-starter-guide" },
  ],
};

export default metadataAndSeo;
