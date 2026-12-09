import type { Lesson } from "@/types/content";

const imagesAndFonts: Lesson = {
  slug: "images-and-fonts",
  title: "Image and Font Optimization",
  level: "intermediate",
  minutes: 35,
  summary: "Serve correctly sized, modern-format images and self-hosted fonts without layout shift using next/image and next/font.",
  objectives: [
    "Use `<Image>` with intrinsic sizes, `fill` and `sizes` to produce a correct `srcset`",
    "Optimise the Largest Contentful Paint image with `preload`, `loading=\"eager\"` and `fetchPriority`",
    "Configure `remotePatterns`, qualities and caching for the image optimizer, including Next.js 16 defaults",
    "Load Google and local fonts with `next/font` and explain how it prevents layout shift",
  ],
  keyConcepts: ["next/image", "srcset and sizes", "deviceSizes / imageSizes", "LCP image", "remotePatterns", "Image optimizer cache", "next/font", "Font fallback size-adjust", "CLS"],

  what: `Images and fonts are usually the heaviest resources on a page and the main causes of slow Largest Contentful Paint (LCP) and Cumulative Layout Shift (CLS).

- **\`next/image\`** extends the HTML \`<img>\` element. It reserves space to avoid layout shift, generates a responsive \`srcset\`, lazy-loads off-screen images, and serves resized, re-encoded versions (WebP/AVIF) through a built-in optimizer at \`/_next/image\`.
- **\`next/font\`** downloads font files **at build time**, self-hosts them with your static assets, generates \`@font-face\` rules and a metric-adjusted fallback font, and exposes a class name or CSS variable to apply them.`,

  why: `Without help, developers ship a 4000 px hero photo to a 375 px phone, forget \`width\`/\`height\` so text jumps when images arrive, and load fonts from a third-party CDN that costs an extra DNS + TLS connection, leaks visitor IPs to that provider, and causes a flash of invisible or restyled text.

These problems directly hurt Core Web Vitals, which affect search ranking and conversion. \`next/image\` and \`next/font\` make the fast path the default, so performance does not depend on every developer remembering every rule.`,

  how: `**Images.** \`<Image src width height sizes>\` renders an \`<img>\` whose \`src\`/\`srcset\` point at \`/_next/image?url=...&w=...&q=...\`. The browser picks a candidate from the \`srcset\` using the viewport and \`sizes\`. On the first request for a given URL, width and quality the optimizer fetches the source, resizes and encodes it (using \`sharp\`), stores the result in its cache (\`.next/cache/images\`) and serves it with cache headers. Later requests hit the cache until the TTL expires.

**Fonts.** During \`next build\` (and dev), \`next/font/google\` downloads the CSS and font files from Google once, writes them into your build output, and generates CSS with a unique family name, \`font-display: swap\` by default, and a fallback \`@font-face\` using \`size-adjust\`/ascent overrides so the fallback occupies the same space as the real font. The browser never contacts Google at runtime.`,

  subtopics: [
    {
      title: "Sizing: `width`/`height`, static imports and `fill`",
      body: `The browser needs the aspect ratio before the image downloads, otherwise content below it jumps (CLS). You provide it in one of three ways:

1. **Static import** (\`import hero from './hero.jpg'\`): width, height and a \`blurDataURL\` are read at build time.
2. **\`width\` and \`height\` props** for remote or string \`src\` values. They describe the intrinsic aspect ratio; CSS can still resize the rendered image.
3. **\`fill\`** when the size is unknown: the image fills its parent, which must be \`position: relative\` (or absolute/fixed) and have dimensions. Combine with \`style={{ objectFit: 'cover' }}\`.

\`alt\` is required; use \`alt=""\` only for purely decorative images.`,
    },
    {
      title: "`sizes` and how the `srcset` is generated",
      body: `\`sizes\` tells the browser how wide the image will be at each breakpoint **before layout**, for example \`sizes="(max-width: 768px) 100vw, 33vw"\`. It also changes what Next.js generates:

- **No \`sizes\`, fixed \`width\`**: a small density-based \`srcset\` (\`1x\`, \`2x\`), right for avatars and icons.
- **No \`sizes\`, \`fill\`**: a width-based \`srcset\` from \`deviceSizes\`, as if the image spans the full viewport.
- **With \`sizes\`**: a full width-based \`srcset\` (\`640w\`, \`750w\` …) built from \`imageSizes\` + \`deviceSizes\`.

Default \`deviceSizes\` are \`[640, 750, 828, 1080, 1200, 1920, 2048, 3840]\`. Default \`imageSizes\` are \`[32, 48, 64, 96, 128, 256, 384]\`. Forgetting \`sizes\` on a \`fill\` image in a three-column grid makes phones download full-viewport-width files.`,
    },
    {
      title: "Loading priority for the LCP image",
      body: `Images are \`loading="lazy"\` by default, which is wrong for the above-the-fold hero that is usually the LCP element.

- \`loading="eager"\` disables lazy loading.
- \`fetchPriority="high"\` asks the browser to prioritise this request.
- \`preload\` inserts a \`<link rel="preload">\` in \`<head>\` so the download starts before the \`<img>\` is parsed.

> [!WARNING]
> **Changed in Next.js 16:** the \`priority\` prop is **deprecated**. Use \`preload\` to keep its preloading behaviour, or \`loading="eager"\` (often with \`fetchPriority="high"\`) if you only need to disable lazy loading. Use these for one or two images per page, not every image.`,
    },
    {
      title: "Optimizer configuration and Next.js 16 defaults",
      body: `Remote images must be allowed explicitly with \`images.remotePatterns\` (protocol, hostname, optional port/pathname/search) so the optimizer cannot be abused to proxy arbitrary URLs. \`images.domains\` is **deprecated**; migrate to \`remotePatterns\`. Local images with query strings need \`images.localPatterns\`.

Next.js 16 changed several defaults (breaking):

| Option | Before 16 | 16+ |
|---|---|---|
| \`qualities\` | any quality allowed | only \`[75]\` |
| \`minimumCacheTTL\` | 60 seconds | 4 hours (14400 s) |
| \`imageSizes\` | included \`16\` | \`16\` removed |
| \`maximumRedirects\` | unlimited | 3 |
| Local IP upstreams | allowed | blocked unless \`dangerouslyAllowLocalIP\` |

\`next/legacy/image\` is deprecated. Set \`unoptimized\` (per image or globally) when images are already optimised elsewhere, or provide a custom \`loader\`/\`loaderFile\` to use an image CDN such as Cloudinary or imgix.`,
    },
    {
      title: "`next/font`: Google, local and variable fonts",
      body: `Call the font loader **at module scope** (the options are statically analysed at build time):

- \`next/font/google\`: \`Inter({ subsets: ['latin'], display: 'swap' })\`. Prefer **variable fonts** (no \`weight\` needed) for one file covering all weights. \`subsets\` controls which character ranges are preloaded.
- \`next/font/local\`: \`localFont({ src: './fonts/Brand.woff2' })\` or an array of \`{ path, weight, style }\` entries.

The returned object exposes \`className\`, \`style\` and, when you pass \`variable: '--font-inter'\`, a \`variable\` class that defines a CSS custom property you can use in global CSS or Tailwind (\`font-family: var(--font-inter)\`). \`adjustFontFallback\` (on by default) generates the metric-matched fallback that keeps CLS near zero while the real font loads.`,
      code: {
        language: "tsx",
        filename: "app/layout.tsx",
        code: `import { Inter, Roboto_Mono } from 'next/font/google'
import localFont from 'next/font/local'

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' })
const mono = Roboto_Mono({ subsets: ['latin'], variable: '--font-mono' })
const brand = localFont({ src: './fonts/brand.woff2', variable: '--font-brand' })

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={\`\${inter.variable} \${mono.variable} \${brand.variable}\`}>
      <body className="font-sans">{children}</body>
    </html>
  )
}`,
      },
    },
  ],

  syntax: {
    body: "The main props of `<Image>` and a typical `next.config.ts` image section.",
    code: {
      language: "tsx",
      filename: "app/page.tsx",
      code: `import Image from 'next/image'
import hero from './hero.jpg' // static import: width, height, blurDataURL

export default function Page() {
  return (
    <>
      <Image src={hero} alt="Team at work" preload placeholder="blur" sizes="100vw" />
      <Image src="https://cdn.acme.com/u/42.png" alt="Avatar" width={64} height={64} />
    </>
  )
}

// next.config.ts
// images: {
//   remotePatterns: [{ protocol: 'https', hostname: 'cdn.acme.com', pathname: '/u/**' }],
//   formats: ['image/avif', 'image/webp'],
// }`,
    },
  },

  examples: [
    {
      id: "fixed-avatar",
      title: "Fixed-size remote avatar",
      level: "basic",
      language: "tsx",
      filename: "components/avatar.tsx",
      code: `import Image from 'next/image'

export function Avatar({ url, name }: { url: string; name: string }) {
  return (
    <Image
      src={url}
      alt={name}
      width={48}
      height={48}
      className="rounded-full"
    />
  )
}
// Rendered srcset (defaults): w=48 1x, w=96 2x → retina screens get a sharp image`,
      explanation: "A fixed width without `sizes` produces a density (`1x`, `2x`) srcset. The host must be listed in `images.remotePatterns`, otherwise the optimizer returns an error instead of proxying an unknown URL.",
    },
    {
      id: "srcset-model",
      title: "Modelling srcset generation",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const deviceSizes = [640, 750, 828, 1080, 1200, 1920, 2048, 3840];
const imageSizes = [32, 48, 64, 96, 128, 256, 384];
const all = [...imageSizes, ...deviceSizes].sort((a, b) => a - b);

// Fixed width, no sizes: pick the smallest configured width >= 1x and 2x
function densityWidths(width) {
  return [width, width * 2].map((w) => all.find((s) => s >= w) ?? all[all.length - 1]);
}

console.log(densityWidths(48));   // avatar
console.log(densityWidths(414));  // card image
console.log(all.length, "candidates when sizes is set");`,
      expectedOutput: `[ 48, 96 ]
[ 640, 828 ]
15 candidates when sizes is set`,
      explanation: "Requested widths snap to the configured size list, which keeps the number of distinct optimized variants (and cache entries) bounded. A 414 px image is served from the 640 px variant at 1x. With `sizes`, all 15 widths become `w` candidates and the browser picks one using the `sizes` expression.",
    },
    {
      id: "responsive-grid",
      title: "Responsive grid with `fill` and `sizes`",
      level: "advanced",
      language: "tsx",
      filename: "app/products/product-card.tsx",
      code: `import Image from 'next/image'

export function ProductCard({ product }: { product: { name: string; image: string } }) {
  return (
    <article>
      <div style={{ position: 'relative', aspectRatio: '4 / 3' }}>
        <Image
          src={product.image}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          style={{ objectFit: 'cover' }}
        />
      </div>
      <h2>{product.name}</h2>
    </article>
  )
}`,
      explanation: "`aspect-ratio` on the parent reserves space (no CLS). `sizes` matches the CSS grid: one column on phones, two on tablets, three on desktop, so a desktop browser chooses roughly a third-width file instead of a full-viewport one.",
    },
    {
      id: "lcp-hero",
      title: "Real-world: LCP hero with blur placeholder and brand font",
      level: "real-world",
      language: "tsx",
      filename: "app/(marketing)/page.tsx",
      code: `import Image from 'next/image'
import { Playfair_Display } from 'next/font/google'
import hero from './hero.jpg'

const display = Playfair_Display({ subsets: ['latin'], display: 'swap' })

export default function Home() {
  return (
    <section style={{ position: 'relative', height: '70vh' }}>
      <Image
        src={hero}
        alt="Mountains at sunrise"
        fill
        sizes="100vw"
        preload                // Next.js 16: replaces the deprecated priority prop
        fetchPriority="high"
        placeholder="blur"     // blurDataURL comes from the static import
        style={{ objectFit: 'cover' }}
      />
      <h1 className={display.className}>Build faster</h1>
    </section>
  )
}`,
      explanation: "The hero is the LCP element, so it is preloaded and fetched with high priority instead of lazy-loaded. The blur placeholder gives instant visual feedback. The display font is self-hosted and only applied to the heading, so body text is not delayed by an extra font file.",
    },
  ],

  internals: `### The image optimizer

\`/_next/image\` is a route served by the Next.js server. It validates the \`url\` against \`localPatterns\`/\`remotePatterns\`, validates \`w\` against \`deviceSizes\` + \`imageSizes\` and \`q\` against \`qualities\` (rejecting other values so attackers cannot generate unlimited variants), then negotiates the output format from the \`Accept\` header and \`images.formats\`. Encoding uses \`sharp\` (installed automatically for \`next start\`; static exports need a custom loader because there is no server).

Optimized files are written to \`.next/cache/images\` keyed by URL, width, quality and format. The cache TTL is the larger of \`minimumCacheTTL\` (4 hours by default since Next.js 16) and the upstream \`Cache-Control\` max-age. Each server instance has its own disk cache, so multi-instance deployments often put a CDN in front or use an external image service.

### Fonts at build time

\`next/font\` is a compiler feature: calls are statically analysed, the font files are fetched during the build, hashed and emitted under \`/_next/static/media\`, and preload links are injected for the routes that use them. The generated fallback face uses \`size-adjust\`, \`ascent-override\` and \`descent-override\` computed from the real font's metrics so the fallback text occupies the same box.`,

  mistakes: [
    {
      title: "Using `fill` without a positioned, sized parent",
      explanation: "A `fill` image is absolutely positioned. If the parent is not `position: relative` (or has zero height), the image collapses or covers the wrong element.",
      wrong: { language: "tsx", code: `<div>\n  <Image src={url} alt="" fill />\n</div>` },
      right: { language: "tsx", code: `<div style={{ position: 'relative', height: 320 }}>\n  <Image src={url} alt="" fill sizes="100vw" style={{ objectFit: 'cover' }} />\n</div>` },
    },
    {
      title: "Lazy-loading the LCP image",
      explanation: "The default `loading=\"lazy\"` delays the hero image until layout determines it is in the viewport. Mark the LCP image with `preload` or `loading=\"eager\"` + `fetchPriority=\"high\"`. Do not keep using `priority` in Next.js 16: it is deprecated.",
      wrong: { language: "tsx", code: `<Image src={hero} alt="Hero" priority />` },
      right: { language: "tsx", code: `<Image src={hero} alt="Hero" preload fetchPriority="high" />` },
    },
    {
      title: "Loading fonts inside a component render",
      explanation: "Font loaders must be called at module scope with literal options; calling them inside a component or with computed options fails the static analysis and creates duplicate font instances.",
      wrong: { language: "tsx", code: `export default function Title() {\n  const font = Inter({ subsets: ['latin'] })\n  return <h1 className={font.className}>Hi</h1>\n}` },
      right: { language: "tsx", code: `const font = Inter({ subsets: ['latin'] })\n\nexport default function Title() {\n  return <h1 className={font.className}>Hi</h1>\n}` },
    },
    {
      title: "Relying on removed or changed image defaults after upgrading",
      explanation: "After upgrading to 16, `quality={90}` is rejected unless `90` is listed in `images.qualities`, `images.domains` triggers deprecation warnings, and images change less often because the minimum cache TTL is now 4 hours. Review the image config during the upgrade.",
    },
  ],

  bestPractices: [
    "Always provide `alt`, and dimensions via static import, `width`/`height` or `fill` + a sized parent.",
    "Add an accurate `sizes` to every responsive or `fill` image; derive it from your CSS breakpoints.",
    "Mark only the LCP image(s) with `preload` or `loading=\"eager\"` + `fetchPriority=\"high\"`.",
    "Restrict `remotePatterns` to exact hostnames and path prefixes; never allow `**` hosts.",
    "Prefer variable fonts, limit the number of families and subsets, and expose them as CSS variables for your design system.",
    "Put a CDN or dedicated image service in front of multi-instance deployments so optimized variants are not recomputed per instance.",
  ],

  interview: [
    {
      question: "How does `next/image` prevent layout shift?",
      answer: "It requires the intrinsic dimensions (from a static import, `width`/`height`, or `fill` within a sized parent) and renders `width`/`height` attributes so the browser reserves the correct aspect ratio before the image loads. A blur placeholder can fill the reserved box while loading.",
      level: "beginner",
    },
    {
      question: "What does the `sizes` prop change, and what goes wrong without it?",
      answer: "`sizes` tells the browser the rendered width at each breakpoint so it can choose from the `srcset` before layout, and it makes Next.js generate a full width-based `srcset`. Without it, a `fill` image is assumed to be full-viewport-width, so small grid images download far larger files than needed.",
      level: "intermediate",
    },
    {
      question: "Why does `next/font/google` improve privacy and performance compared with a Google Fonts `<link>`?",
      answer: "The CSS and font files are downloaded at build time and served from your own origin, so there is no extra connection to Google, no visitor IP sent to a third party, and the files can be preloaded and cached with your static assets. It also generates a metric-adjusted fallback to minimise layout shift.",
      level: "intermediate",
    },
    {
      question: "Which `next/image` defaults changed in Next.js 16 and why?",
      answer: "`qualities` defaults to `[75]`, `minimumCacheTTL` went from 60 s to 4 h, `16` was removed from `imageSizes`, redirects are capped and local IP upstreams are blocked; `priority` and `images.domains` are deprecated. The goals are fewer variants to generate and cache, lower revalidation cost, and safer defaults against abuse of the optimizer.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "build-srcset",
      title: "Build a next/image srcset",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`buildSrcSet(src, props, config)\` that returns the \`srcset\` string for a simplified \`next/image\` model.

- \`config\` is \`{ deviceSizes, imageSizes }\`. \`all\` = both lists combined and sorted ascending.
- \`props\` may contain \`width\`, \`sizes\`, \`fill\` and \`quality\` (default \`75\`).
- If \`props.sizes\` is set: candidates are **all** widths, descriptor \`<w>w\`.
- Else if \`props.fill\`: candidates are \`deviceSizes\` (sorted), descriptor \`<w>w\`.
- Else: for \`[width, width * 2]\` pick the smallest value in \`all\` that is \`>=\` the target (or the largest value if none), remove duplicates, and use descriptors \`1x\`, \`2x\` in order.
- Each entry is \`/_next/image?url=<encodeURIComponent(src)>&w=<w>&q=<quality> <descriptor>\`, entries joined with \`", "\`.`,
      requirements: ["Handle sizes, fill and fixed-width modes", "Snap fixed widths to configured sizes", "Deduplicate density candidates", "Encode the src URL"],
      input: `buildSrcSet("/me.png", { width: 48 }, { deviceSizes: [640, 1080], imageSizes: [48, 96] })`,
      expectedOutput: `"/_next/image?url=%2Fme.png&w=48&q=75 1x, /_next/image?url=%2Fme.png&w=96&q=75 2x"`,
      starter: `function buildSrcSet(src, props, config) {
  const q = props.quality ?? 75;
  return \`/_next/image?url=\${src}&w=\${props.width}&q=\${q} 1x\`;
}
`,
      hints: [
        "Build `all` with `[...config.imageSizes, ...config.deviceSizes].sort((a, b) => a - b)`.",
        "For fixed widths use `all.find((s) => s >= target) ?? all[all.length - 1]` and `new Set` to deduplicate.",
        "Create a small `entry(w, descriptor)` helper that formats one candidate with `encodeURIComponent(src)`.",
      ],
      tests: [
        { description: "fixed width gives 1x and 2x", call: `buildSrcSet("/me.png", { width: 48 }, { deviceSizes: [640, 1080], imageSizes: [48, 96] })`, expected: "/_next/image?url=%2Fme.png&w=48&q=75 1x, /_next/image?url=%2Fme.png&w=96&q=75 2x" },
        { description: "sizes uses all widths with w descriptors", call: `buildSrcSet("/a.jpg", { sizes: "50vw" }, { deviceSizes: [640, 1080], imageSizes: [256] })`, expected: "/_next/image?url=%2Fa.jpg&w=256&q=75 256w, /_next/image?url=%2Fa.jpg&w=640&q=75 640w, /_next/image?url=%2Fa.jpg&w=1080&q=75 1080w" },
        { description: "fill without sizes uses deviceSizes only", call: `buildSrcSet("/a.jpg", { fill: true }, { deviceSizes: [1080, 640], imageSizes: [256] })`, expected: "/_next/image?url=%2Fa.jpg&w=640&q=75 640w, /_next/image?url=%2Fa.jpg&w=1080&q=75 1080w" },
        { description: "duplicates collapse to a single 1x", call: `buildSrcSet("/big.png", { width: 3000, quality: 50 }, { deviceSizes: [640, 1080], imageSizes: [48] })`, expected: "/_next/image?url=%2Fbig.png&w=1080&q=50 1x", hidden: true },
        { description: "remote URL is encoded", call: `buildSrcSet("https://cdn.x.com/p.png", { width: 400 }, { deviceSizes: [640, 828], imageSizes: [] })`, expected: "/_next/image?url=https%3A%2F%2Fcdn.x.com%2Fp.png&w=640&q=75 1x, /_next/image?url=https%3A%2F%2Fcdn.x.com%2Fp.png&w=828&q=75 2x", hidden: true },
      ],
      solution: `function buildSrcSet(src, props, config) {
  const q = props.quality ?? 75;
  const all = [...config.imageSizes, ...config.deviceSizes].sort((a, b) => a - b);
  const entry = (w, d) => \`/_next/image?url=\${encodeURIComponent(src)}&w=\${w}&q=\${q} \${d}\`;

  if (props.sizes) return all.map((w) => entry(w, w + "w")).join(", ");
  if (props.fill) {
    return [...config.deviceSizes].sort((a, b) => a - b).map((w) => entry(w, w + "w")).join(", ");
  }

  const snap = (target) => all.find((s) => s >= target) ?? all[all.length - 1];
  const widths = [...new Set([props.width, props.width * 2].map(snap))];
  return widths.map((w, i) => entry(w, i + 1 + "x")).join(", ");
}`,
      explanation: "The three branches mirror the documented behaviour: `sizes` → full width-based srcset, `fill` without `sizes` → device sizes, fixed width → density descriptors. Snapping to a fixed list keeps the number of distinct optimized variants small, which is also why the real optimizer rejects arbitrary `w` values.",
    },
    {
      kind: "code",
      id: "lint-image-props",
      title: "Lint next/image props",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`lintImage(props, config)\` returning an array of problem messages, in this order:

1. \`"missing alt"\` when \`props.alt\` is \`undefined\`.
2. \`"missing width or height"\` when \`src\` is a **string**, \`fill\` is not set, and \`width\` or \`height\` is missing. (Object \`src\` values model static imports and carry their own size.)
3. \`"fill cannot be combined with width or height"\` when \`fill\` is set together with \`width\` or \`height\`.
4. \`"remote host not allowed: <hostname>"\` when \`src\` is a string starting with \`http://\` or \`https://\` and no entry in \`config.remotePatterns\` matches. A pattern matches when its \`protocol\` equals the URL protocol (without \`:\`) and its \`hostname\` equals the host, or the pattern hostname starts with \`"**."\` and the host ends with the rest (for example \`"**.acme.com"\` matches \`"img.acme.com"\`).
5. \`"priority is deprecated: use preload or loading=eager"\` when the \`priority\` key is present.`,
      requirements: ["Return messages in the documented order", "Treat object src as a static import", "Parse protocol and hostname without the URL class", "Support **. wildcard hostnames"],
      input: `lintImage({ src: "https://evil.com/a.png", width: 10, height: 10, alt: "" }, { remotePatterns: [] })`,
      expectedOutput: `["remote host not allowed: evil.com"]`,
      starter: `function lintImage(props, config) {
  const problems = [];
  if (!props.alt) problems.push("missing alt");
  return problems;
}
`,
      hints: [
        "Note that `alt: \"\"` is valid (decorative image): check for `undefined`, not falsiness.",
        "A regular expression like `/^(https?):\\/\\/([^/:?#]+)/` extracts protocol and hostname.",
        "For wildcard patterns compare `host.endsWith(pattern.hostname.slice(2))` and make sure the host is longer than the suffix.",
      ],
      tests: [
        { description: "remote host not in allow list", call: `lintImage({ src: "https://evil.com/a.png", width: 10, height: 10, alt: "" }, { remotePatterns: [] })`, expected: ["remote host not allowed: evil.com"] },
        { description: "valid static import", call: `lintImage({ src: { src: "/_next/static/media/a.jpg", width: 800, height: 600 }, alt: "A" }, { remotePatterns: [] })`, expected: [] },
        { description: "missing alt and size", call: `lintImage({ src: "/local.png" }, { remotePatterns: [] })`, expected: ["missing alt", "missing width or height"] },
        { description: "fill with width and deprecated priority", call: `lintImage({ src: "/a.png", fill: true, width: 100, alt: "x", priority: true }, { remotePatterns: [] })`, expected: ["fill cannot be combined with width or height", "priority is deprecated: use preload or loading=eager"] },
        { description: "wildcard hostname matches subdomain", call: `lintImage({ src: "https://img.acme.com/p.png", width: 1, height: 1, alt: "p" }, { remotePatterns: [{ protocol: "https", hostname: "**.acme.com" }] })`, expected: [], hidden: true },
        { description: "protocol must match", call: `lintImage({ src: "http://cdn.acme.com/p.png", width: 1, height: 1, alt: "p" }, { remotePatterns: [{ protocol: "https", hostname: "cdn.acme.com" }] })`, expected: ["remote host not allowed: cdn.acme.com"], hidden: true },
      ],
      solution: `function lintImage(props, config) {
  const problems = [];
  const { src, fill, width, height } = props;

  if (props.alt === undefined) problems.push("missing alt");
  if (typeof src === "string" && !fill && (width == null || height == null)) {
    problems.push("missing width or height");
  }
  if (fill && (width != null || height != null)) {
    problems.push("fill cannot be combined with width or height");
  }

  if (typeof src === "string") {
    const match = /^(https?):\\/\\/([^/:?#]+)/.exec(src);
    if (match) {
      const [, protocol, host] = match;
      const allowed = (config.remotePatterns || []).some((p) => {
        if (p.protocol && p.protocol !== protocol) return false;
        if (p.hostname.startsWith("**.")) {
          const suffix = p.hostname.slice(2); // ".acme.com"
          return host.endsWith(suffix) && host.length > suffix.length;
        }
        return p.hostname === host;
      });
      if (!allowed) problems.push("remote host not allowed: " + host);
    }
  }

  if ("priority" in props) problems.push("priority is deprecated: use preload or loading=eager");
  return problems;
}`,
      explanation: "Each rule mirrors a real `next/image` check: dimensions are needed to reserve space (static imports supply them), `fill` and explicit sizes are mutually exclusive, the optimizer only proxies allow-listed hosts, and Next.js 16 deprecates `priority`. Checking `alt === undefined` keeps empty alt text valid for decorative images.",
    },
  ],

  quiz: [
    {
      id: "q-sizes-fill",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A `fill` image is displayed in a 3-column grid on desktop but has no `sizes` prop. What happens?",
      options: [
        "Next.js infers the column width automatically",
        "The srcset is built from deviceSizes as if the image were full-viewport-width, so browsers download larger files than needed",
        "The image fails to render",
        "Only a 1x/2x srcset is generated",
      ],
      answer: 1,
      optionNotes: ["Next.js cannot know your CSS layout at render time.", null, "It renders, just inefficiently.", "Density descriptors are used for fixed-width images without `sizes`."],
      explanation: "Without `sizes`, a `fill` image is assumed to span 100vw. Provide `sizes` matching the grid, for example `(max-width: 768px) 100vw, 33vw`.",
    },
    {
      id: "q-priority-16",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In Next.js 16 the recommended way to preload the hero image is still the `priority` prop.",
      answer: false,
      explanation: "`priority` is deprecated in 16. Use `preload`, or `loading=\"eager\"` with `fetchPriority=\"high\"` if you only need to disable lazy loading.",
    },
    {
      id: "q-font-requests",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "With `next/font/google`, when are font files downloaded from Google?",
      options: ["On every page view by the browser", "At build time (and in dev) by Next.js", "Only when a user has JavaScript disabled", "Never: Google Fonts are not supported"],
      answer: 1,
      explanation: "Fonts are fetched during the build and self-hosted as static assets. The browser never sends requests to Google.",
    },
    {
      id: "q-quality-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After upgrading to Next.js 16, `<Image quality={90} ... />` no longer works as before. Why?",
      code: { language: "tsx", code: `<Image src={photo} alt="Photo" quality={90} />` },
      options: [
        "`quality` was removed",
        "`images.qualities` now defaults to `[75]`, so other values must be allowed explicitly in next.config",
        "Quality only works with `fill`",
        "Static imports ignore quality",
      ],
      answer: 1,
      explanation: "Add `images: { qualities: [75, 90] }` to `next.config.ts`. Restricting qualities limits how many variants can be generated and cached.",
    },
    {
      id: "q-cls-causes",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these reduce Cumulative Layout Shift? (Select all that apply)",
      options: [
        "Providing width/height or a static import for images",
        "`next/font` fallback fonts with size-adjust",
        "Setting `loading=\"lazy\"` on every image",
        "Giving `fill` images a parent with a fixed aspect ratio",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Lazy loading affects when images load, not whether space is reserved, and hurts LCP for above-the-fold images.", null],
      explanation: "CLS is prevented by reserving space before content arrives: known image dimensions, sized containers for `fill`, and metric-matched fallback fonts.",
    },
    {
      id: "q-remote",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which `images` config option replaces the deprecated `images.domains` for allowing remote image hosts?",
      accepted: ["remotePatterns", "images.remotePatterns"],
      explanation: "`remotePatterns` lets you restrict protocol, hostname, port, pathname and search, which is safer than allowing a whole domain.",
    },
  ],

  recap: [
    "`next/image` reserves space, generates `srcset`, lazy-loads by default and serves resized WebP/AVIF from `/_next/image`.",
    "Provide dimensions via static import, `width`/`height`, or `fill` + a positioned, sized parent; `alt` is required.",
    "`sizes` drives a width-based srcset; without it fixed images get 1x/2x and `fill` images assume 100vw.",
    "For the LCP image use `preload` or `loading=\"eager\"` + `fetchPriority=\"high\"`; `priority` is deprecated in 16.",
    "Next.js 16 defaults: qualities `[75]`, 4 h minimum cache TTL, no 16 px imageSize, `remotePatterns` instead of `domains`.",
    "`next/font` downloads fonts at build time, self-hosts them and generates metric-adjusted fallbacks to avoid CLS.",
    "Expose fonts as CSS variables (`variable`) to use them in global CSS or Tailwind.",
  ],

  flashcards: [
    { id: "fc-srcset-modes", kind: "concept", front: "Three srcset modes of next/image", back: "With `sizes` → all widths (`w`). `fill` without sizes → deviceSizes (`w`). Fixed width without sizes → `1x`/`2x`." },
    { id: "fc-lcp", kind: "syntax", front: "How do you mark the LCP image in Next.js 16?", back: "`<Image preload fetchPriority=\"high\" ... />` or `loading=\"eager\"`. `priority` is deprecated." },
    { id: "fc-font-build", kind: "definition", front: "What does next/font do at build time?", back: "Downloads font CSS/files, self-hosts them, generates `@font-face` with `font-display: swap` and a size-adjusted fallback." },
    { id: "fc-image-defaults", kind: "interview", front: "Next.js 16 image default changes", back: "`qualities: [75]`, `minimumCacheTTL` 4 h, 16 removed from `imageSizes`, max 3 redirects, local IPs blocked, `domains` deprecated." },
    { id: "fc-fill-parent", kind: "mistake", front: "Why does a `fill` image collapse?", back: "Its parent is not positioned (`relative`/`absolute`/`fixed`) or has no height." },
  ],

  references: [
    { label: "Next.js: Image optimization", url: "https://nextjs.org/docs/app/getting-started/images" },
    { label: "Next.js: Image component API", url: "https://nextjs.org/docs/app/api-reference/components/image" },
    { label: "Next.js: Font optimization", url: "https://nextjs.org/docs/app/getting-started/fonts" },
    { label: "Next.js 16 upgrade guide: next/image changes", url: "https://nextjs.org/docs/app/guides/upgrading/version-16" },
    { label: "web.dev: Responsive images", url: "https://web.dev/learn/design/responsive-images" },
  ],
};

export default imagesAndFonts;
