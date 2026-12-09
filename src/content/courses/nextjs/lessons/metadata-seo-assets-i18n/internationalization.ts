import type { Lesson } from "@/types/content";

const internationalization: Lesson = {
  slug: "internationalization",
  title: "Internationalization (i18n)",
  level: "intermediate",
  minutes: 35,
  summary: "Serve the same application in several languages with locale-prefixed routes, Proxy-based locale negotiation, server-side dictionaries and localized SEO.",
  objectives: [
    "Choose between sub-path and domain routing for locales",
    "Structure the App Router under `app/[lang]` and prerender every locale with `generateStaticParams`",
    "Negotiate a locale from `Accept-Language` in `proxy.ts` and redirect accordingly",
    "Load translation dictionaries on the server and emit `lang` and `hreflang` correctly",
  ],
  keyConcepts: ["Locale", "Accept-Language", "q-values", "Sub-path routing", "app/[lang]", "Dictionaries", "server-only", "hreflang alternates", "Intl API"],

  what: `**Internationalization (i18n)** is preparing an app to work in multiple languages and regions; **localization** is providing the actual translated content and formats for a specific locale such as \`en-US\` or \`nl-NL\`.

In the App Router there is no built-in i18n router. Instead you combine general features:

- a dynamic segment such as \`app/[lang]\` that puts the locale in the URL,
- \`proxy.ts\` (formerly \`middleware.ts\`) to detect the visitor's preferred locale and redirect,
- server-side **dictionaries** loaded per locale,
- \`generateStaticParams\` to prerender each locale,
- the Metadata API for \`hreflang\` alternates.`,

  why: `Users convert better and trust a product more in their own language, and many markets legally require local language, currency and date formats. Search engines also need **separate, crawlable URLs per language** (with \`hreflang\` links between them) to show the right version in each country.

Doing i18n naively (detecting the language on the client and swapping text after load) produces a flash of the wrong language, ships every translation to every user, and hides translated pages from crawlers. Locale-aware routing on the server solves all three.`,

  how: `1. A request arrives for \`/products\` with \`Accept-Language: nl-NL,nl;q=0.9,en;q=0.5\`.
2. \`proxy.ts\` runs before routing. The path has no locale prefix, so it **negotiates** the best supported locale from the header (falling back to a default) and redirects to \`/nl-NL/products\`. Many apps also store an explicit choice in a cookie and prefer it over the header.
3. The router matches \`app/[lang]/products/page.tsx\` with \`params = Promise<{ lang: 'nl-NL' }>\`.
4. The root layout at \`app/[lang]/layout.tsx\` renders \`<html lang="nl-NL">\`.
5. The page awaits \`params\`, loads \`dictionaries/nl.json\` on the server and renders translated text. Only the strings used by Client Components need to be passed down as props.
6. With \`generateStaticParams\` returning every locale, each language version can be prerendered at build time.`,

  subtopics: [
    {
      title: "Routing strategies: sub-path vs domain",
      body: `- **Sub-path**: \`acme.com/en/...\`, \`acme.com/fr/...\`. One domain and deployment, simplest to operate, SEO authority is shared.
- **Domain**: \`acme.com\`, \`acme.fr\`. Strong local signal and separate cookies, but more DNS/TLS/analytics setup. Implement it in Proxy by reading the \`host\` header and **rewriting** to the internal \`/[lang]\` route so the URL stays clean.

Either way, the locale should be part of the **URL** (not only a cookie), so each language version is shareable, cacheable and indexable.`,
    },
    {
      title: "Locale negotiation in Proxy",
      body: `The \`Accept-Language\` header lists language tags with optional quality values: \`fr-CH, fr;q=0.9, en;q=0.8, *;q=0.5\`. A tag without \`q\` has quality 1. Negotiation sorts preferences by quality and finds the best supported locale, falling back from a region (\`fr-CH\`) to its base language (\`fr\`) if needed.

The Next.js docs use \`negotiator\` to parse the header and \`@formatjs/intl-localematcher\` to match against your supported list. Keep the matcher narrow so Proxy does not run for \`_next\` assets or API routes.`,
      code: {
        language: "typescript",
        filename: "proxy.ts",
        code: `import { NextResponse, type NextRequest } from 'next/server'
import { match } from '@formatjs/intl-localematcher'
import Negotiator from 'negotiator'

const locales = ['en-US', 'nl-NL', 'nl']
const defaultLocale = 'en-US'

function getLocale(request: NextRequest) {
  const cookieLocale = request.cookies.get('NEXT_LOCALE')?.value
  if (cookieLocale && locales.includes(cookieLocale)) return cookieLocale
  const headers = { 'accept-language': request.headers.get('accept-language') ?? '' }
  const languages = new Negotiator({ headers }).languages()
  return match(languages, locales, defaultLocale)
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const hasLocale = locales.some((l) => pathname === \`/\${l}\` || pathname.startsWith(\`/\${l}/\`))
  if (hasLocale) return

  request.nextUrl.pathname = \`/\${getLocale(request)}\${pathname}\`
  return NextResponse.redirect(request.nextUrl)
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\\\..*).*)'],
}`,
      },
    },
    {
      title: "Dictionaries on the server",
      body: `Keep translations in JSON files and load them with dynamic \`import()\` inside a module marked with \`import 'server-only'\`. The dictionaries then never reach the client bundle; Server Components render the translated strings directly into HTML, and only the handful of strings an interactive Client Component needs are passed as props.

Because the locale comes from \`params\`, guard it: an unknown \`lang\` value should trigger \`notFound()\` rather than crash the dictionary lookup. Set \`dynamicParams = false\` (or validate) if only listed locales should exist.`,
      code: {
        language: "typescript",
        filename: "app/[lang]/dictionaries.ts",
        code: `import 'server-only'

const dictionaries = {
  en: () => import('./dictionaries/en.json').then((m) => m.default),
  nl: () => import('./dictionaries/nl.json').then((m) => m.default),
}

export type Locale = keyof typeof dictionaries
export const hasLocale = (l: string): l is Locale => l in dictionaries
export const getDictionary = async (locale: Locale) => dictionaries[locale]()`,
      },
    },
    {
      title: "Formatting, `lang`, `hreflang` and static rendering",
      body: `Translation is only part of localization. Use the built-in **\`Intl\`** APIs (\`Intl.NumberFormat\`, \`Intl.DateTimeFormat\`, \`Intl.PluralRules\`, \`Intl.RelativeTimeFormat\`) with the route locale, and format on the **server** where possible so server and client output match (formatting dates on both sides with different time zones causes hydration mismatches).

Render \`<html lang={lang}>\` in \`app/[lang]/layout.tsx\` for accessibility and SEO, and add \`alternates.languages\` in metadata so search engines get \`<link rel="alternate" hreflang="...">\` tags between language versions. Return all locales from \`generateStaticParams\` in the root layout to prerender each language.

> [!INFO]
> **Legacy:** the Pages Router has built-in i18n routing via the \`i18n\` key in \`next.config.js\` (\`locales\`, \`defaultLocale\`, \`domains\`, automatic locale detection). That config is **not** supported by the App Router; use the \`[lang]\` segment + Proxy approach instead. Libraries such as \`next-intl\` package these patterns for the App Router.`,
    },
  ],

  syntax: {
    body: "The minimal App Router i18n skeleton: a locale segment with a root layout, static params and a page that loads its dictionary.",
    code: {
      language: "tsx",
      filename: "app/[lang]/layout.tsx",
      code: `import { notFound } from 'next/navigation'
import { hasLocale } from './dictionaries'

export async function generateStaticParams() {
  return [{ lang: 'en' }, { lang: 'nl' }]
}

export default async function RootLayout({ children, params }: LayoutProps<'/[lang]'>) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  return (
    <html lang={lang}>
      <body>{children}</body>
    </html>
  )
}`,
    },
  },

  examples: [
    {
      id: "translated-page",
      title: "A translated page",
      level: "basic",
      language: "tsx",
      filename: "app/[lang]/page.tsx",
      code: `import { notFound } from 'next/navigation'
import { getDictionary, hasLocale } from './dictionaries'
import { AddToCart } from './add-to-cart' // 'use client'

export default async function Page({ params }: PageProps<'/[lang]'>) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  const dict = await getDictionary(lang)

  return (
    <main>
      <h1>{dict.home.title}</h1>
      <AddToCart label={dict.products.cart} />
    </main>
  )
}`,
      explanation: "The whole dictionary stays on the server. The Client Component receives only the single string it renders, keeping the client bundle independent of the number of locales and keys.",
    },
    {
      id: "parse-accept-language",
      title: "Parsing Accept-Language quality values",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function parseAcceptLanguage(header) {
  return header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const qParam = params.find((p) => p.trim().startsWith("q="));
      const q = qParam ? Number(qParam.trim().slice(2)) : 1;
      return { tag: tag.trim(), q };
    })
    .filter((p) => p.tag && p.q > 0)
    .sort((a, b) => b.q - a.q); // stable: equal q keeps header order
}

const prefs = parseAcceptLanguage("en;q=0.5, fr-CH, fr;q=0.9, de;q=0");
console.log(prefs.map((p) => p.tag + "@" + p.q).join(" "));`,
      expectedOutput: `fr-CH@1 fr@0.9 en@0.5`,
      explanation: "`fr-CH` has no `q`, so it defaults to 1 and moves to the front even though it appears second. `de;q=0` means \"not acceptable\" and is dropped. `Array.prototype.sort` is stable, so tags with equal quality keep their header order.",
    },
    {
      id: "hreflang-metadata",
      title: "hreflang alternates and localized metadata",
      level: "advanced",
      language: "tsx",
      filename: "app/[lang]/blog/[slug]/page.tsx",
      code: `import type { Metadata } from 'next'
import { getDictionary, hasLocale } from '../../dictionaries'

const locales = ['en', 'nl'] as const

export async function generateMetadata({ params }: PageProps<'/[lang]/blog/[slug]'>): Promise<Metadata> {
  const { lang, slug } = await params
  if (!hasLocale(lang)) return {}
  const dict = await getDictionary(lang)
  return {
    title: dict.blog.title,
    alternates: {
      canonical: \`/\${lang}/blog/\${slug}\`,
      languages: Object.fromEntries(locales.map((l) => [l, \`/\${l}/blog/\${slug}\`])),
    },
  }
}`,
      explanation: "`alternates.languages` renders `<link rel=\"alternate\" hreflang=\"nl\" href=\"https://acme.com/nl/blog/...\">` for each version (resolved against `metadataBase`). Search engines use these links to serve the right language and avoid treating translations as duplicate content.",
    },
    {
      id: "domain-routing",
      title: "Real-world: domain-based locales with a rewrite",
      level: "real-world",
      language: "typescript",
      filename: "proxy.ts",
      code: `import { NextResponse, type NextRequest } from 'next/server'

const domainLocales: Record<string, string> = {
  'acme.com': 'en',
  'acme.nl': 'nl',
  'acme.de': 'de',
}

export function proxy(request: NextRequest) {
  const host = request.headers.get('host')?.split(':')[0] ?? ''
  const locale = domainLocales[host] ?? 'en'
  const url = request.nextUrl.clone()
  // Visitors see acme.nl/products; the app renders app/[lang]/products with lang = 'nl'
  url.pathname = \`/\${locale}\${url.pathname}\`
  return NextResponse.rewrite(url)
}

export const config = { matcher: ['/((?!api|_next|.*\\\\..*).*)'] }`,
      explanation: "A **rewrite** (not a redirect) keeps the public URL free of the locale prefix while the router still receives `lang` as a param. Each domain becomes its own SEO property; remember to set `metadataBase` per locale so canonical and hreflang URLs point to the right domain.",
    },
  ],

  internals: `### Where each piece runs

- **Proxy** runs before routing on every matched request (Node.js runtime by default in Next.js 16). It only sees the request, so it should do cheap work: read cookies/headers, negotiate, redirect or rewrite. It cannot read your dictionaries through \`use cache\` or cached \`fetch\` (directives have no effect in Proxy).
- **The router** treats \`[lang]\` like any dynamic segment. With \`generateStaticParams\` in the root layout, the locale is known at build time, so every page beneath can be prerendered per locale; with Cache Components, an unknown locale value would otherwise be request-time data.
- **Dictionaries** imported with dynamic \`import()\` become separate server chunks loaded on demand; \`server-only\` makes the build fail if a Client Component imports the module.

### Negotiation algorithm

Libraries implement RFC 4647 *lookup*: try the full tag (\`fr-CH\`), then progressively shorter prefixes (\`fr\`), for each preference in quality order, and return the default only when nothing matches. \`@formatjs/intl-localematcher\` also offers a *best fit* algorithm that understands related locales (for example mapping \`zh-HK\` to \`zh-Hant\`).`,

  mistakes: [
    {
      title: "Running Proxy on static assets",
      explanation: "A matcher that catches everything redirects requests for `/_next/static/...` or `/logo.png` to `/en/_next/...`, breaking CSS, JS and images. Exclude internal paths and files with extensions.",
      wrong: { language: "typescript", code: `export const config = { matcher: '/:path*' }` },
      right: { language: "typescript", code: `export const config = {\n  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\\\..*).*)'],\n}` },
    },
    {
      title: "Shipping all dictionaries to the client",
      explanation: "Importing a translations JSON from a Client Component bundles every key (and possibly every locale) into client JavaScript. Load dictionaries in Server Components and pass the few needed strings as props.",
      wrong: { language: "tsx", code: `'use client'\nimport nl from '@/dictionaries/nl.json'\nimport en from '@/dictionaries/en.json'` },
      right: { language: "tsx", code: `// Server Component\nconst dict = await getDictionary(lang)\nreturn <AddToCart label={dict.products.cart} />` },
    },
    {
      title: "Trusting the `lang` param",
      explanation: "`lang` comes from the URL, so `/xx/products` is a valid request. Indexing a dictionary map with an unknown key returns `undefined` and crashes the page. Validate with a type guard and call `notFound()`, or set `dynamicParams = false`.",
    },
    {
      title: "Using the Pages Router `i18n` config in an App Router project",
      explanation: "The `i18n` option in `next.config.js` only drives Pages Router routing. Adding it does nothing for `app/` routes; locale routing must be implemented with `[lang]` and Proxy.",
    },
  ],

  bestPractices: [
    "Put the locale in the URL (sub-path or domain) so every language version is linkable, cacheable and indexable.",
    "Negotiate once in Proxy, honour an explicit user choice stored in a cookie over the `Accept-Language` header, and keep the matcher narrow.",
    "Load dictionaries on the server behind `server-only`; pass only needed strings to Client Components.",
    "Prerender each locale with `generateStaticParams` in the root `[lang]` layout and reject unknown locales.",
    "Render `<html lang>` and `hreflang` alternates; set canonical URLs per language.",
    "Format numbers, currencies and dates with `Intl` using the route locale and an explicit time zone to avoid hydration mismatches.",
  ],

  interview: [
    {
      question: "How do you implement i18n routing in the App Router given there is no `i18n` config?",
      answer: "Nest all routes under a dynamic `app/[lang]` segment (with the root layout inside it), detect the preferred locale in `proxy.ts` from a cookie or `Accept-Language` and redirect paths without a locale prefix, load dictionaries server-side per `lang`, and prerender locales with `generateStaticParams`. Domain routing uses a Proxy rewrite based on the host header.",
      level: "intermediate",
    },
    {
      question: "Why should translations be loaded in Server Components?",
      answer: "The translated HTML is produced on the server, so there is no flash of the wrong language and crawlers see localized content. The dictionaries themselves never enter the client bundle; only strings passed as props to Client Components are serialized.",
      level: "intermediate",
    },
    {
      question: "Explain `Accept-Language` quality values and how a negotiator uses them.",
      answer: "Each tag can carry `q` between 0 and 1 (default 1); `q=0` means not acceptable. A negotiator sorts preferences by quality, then for each tries an exact match against supported locales and falls back to the base language (lookup), returning the default locale only if nothing matches.",
      level: "beginner",
    },
    {
      question: "Redirect or rewrite for locale handling: when do you use each?",
      answer: "Redirect when the locale should be visible in the URL (sub-path routing): the browser lands on `/fr/...`, which is shareable and indexable. Rewrite when the locale is implied by something else, such as the domain: the URL stays `acme.fr/products` while the app internally renders `/fr/products`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "negotiate-locale",
      title: "Negotiate a locale from Accept-Language",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`negotiateLocale(acceptLanguage, supported, defaultLocale)\`:

1. Parse the header: comma-separated tags, each with an optional \`;q=<number>\` (default \`1\`). Ignore empty tags, \`*\`, and tags with \`q <= 0\`.
2. Sort preferences by quality, highest first; equal qualities keep header order.
3. For each preference in order:
   - **exact match** (case-insensitive) against \`supported\` → return the supported spelling;
   - otherwise **base-language match**: take the part before the first \`-\` (lowercased). If \`supported\` contains that base exactly, return it; else return the first supported locale whose own base is the same.
4. If nothing matches (or the header is empty/undefined), return \`defaultLocale\`.`,
      requirements: ["Respect q-values and stable ordering", "Match case-insensitively", "Fall back from region to base language", "Return the default when nothing matches"],
      input: `negotiateLocale("fr-CH, fr;q=0.9, en;q=0.8", ["en-US", "fr"], "en-US")`,
      expectedOutput: `"fr"`,
      starter: `function negotiateLocale(acceptLanguage, supported, defaultLocale) {
  const first = (acceptLanguage || "").split(",")[0].trim();
  return supported.includes(first) ? first : defaultLocale;
}
`,
      hints: [
        "Map each part to `{ tag, q }`, filter, then sort with `(a, b) => b.q - a.q` (sort is stable).",
        "Lower-case both sides for comparisons, but return the entry from `supported`.",
        "For the base match, first look for a supported locale equal to the base, then for one whose `split(\"-\")[0]` equals it.",
      ],
      tests: [
        { description: "region falls back to base language", call: `negotiateLocale("fr-CH, fr;q=0.9, en;q=0.8", ["en-US", "fr"], "en-US")`, expected: "fr" },
        { description: "q-values reorder preferences", call: `negotiateLocale("en;q=0.5, nl-NL", ["en", "nl-NL"], "en")`, expected: "nl-NL" },
        { description: "case-insensitive exact match", call: `negotiateLocale("EN-us", ["en-US", "nl"], "nl")`, expected: "en-US" },
        { description: "empty header returns default", call: `negotiateLocale("", ["en", "de"], "en")`, expected: "en" },
        { description: "base language picks first supported regional variant", call: `negotiateLocale("pt-BR", ["en", "pt-PT"], "en")`, expected: "pt-PT", hidden: true },
        { description: "q=0 and * are ignored", call: `negotiateLocale("de;q=0, *;q=0.5", ["en", "de"], "en")`, expected: "en", hidden: true },
        { description: "undefined header", call: `negotiateLocale(undefined, ["en"], "en")`, expected: "en", hidden: true },
      ],
      solution: `function negotiateLocale(acceptLanguage, supported, defaultLocale) {
  const prefs = (acceptLanguage || "")
    .split(",")
    .map((part) => {
      const [rawTag, ...params] = part.trim().split(";");
      const qParam = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { tag: rawTag.trim(), q: qParam ? Number(qParam.slice(2)) : 1 };
    })
    .filter((p) => p.tag && p.tag !== "*" && p.q > 0)
    .sort((a, b) => b.q - a.q);

  const lower = supported.map((s) => s.toLowerCase());
  const baseOf = (tag) => tag.toLowerCase().split("-")[0];

  for (const { tag } of prefs) {
    const exact = lower.indexOf(tag.toLowerCase());
    if (exact !== -1) return supported[exact];

    const base = baseOf(tag);
    const baseExact = lower.indexOf(base);
    if (baseExact !== -1) return supported[baseExact];
    const sameBase = supported.find((s) => baseOf(s) === base);
    if (sameBase) return sameBase;
  }
  return defaultLocale;
}`,
      explanation: "Sorting by quality first and only then matching implements the visitor's priority order. Exact matches beat base-language fallbacks for each preference, which mirrors RFC 4647 lookup used by `@formatjs/intl-localematcher`. Returning the supported spelling keeps URLs canonical (`/en-US`, not `/EN-us`).",
    },
    {
      kind: "code",
      id: "localize-path",
      title: "Switch the locale of a path",
      difficulty: "easy",
      language: "javascript",
      prompt: `A language switcher needs \`localizePath(pathname, locale, locales)\`:

- If the first path segment is one of \`locales\`, replace it with \`locale\` (\`/en/blog/a\` → \`/nl/blog/a\`, \`/en\` → \`/nl\`).
- Otherwise prefix the locale (\`/blog\` → \`/nl/blog\`, \`/\` → \`/nl\`).
- Keep everything after the locale segment unchanged, including a trailing slash.`,
      requirements: ["Detect an existing locale segment", "Avoid a double slash for the root path", "Preserve the rest of the path"],
      input: `localizePath("/en/blog/hello", "nl", ["en", "nl"])`,
      expectedOutput: `"/nl/blog/hello"`,
      starter: `function localizePath(pathname, locale, locales) {
  return "/" + locale + pathname;
}
`,
      hints: [
        "`pathname.split(\"/\")` gives `[\"\", \"en\", \"blog\", \"hello\"]`: the locale candidate is index 1.",
        "Handle `\"/\"` separately so the result is `/nl`, not `/nl/`.",
      ],
      tests: [
        { description: "replaces an existing locale", call: `localizePath("/en/blog/hello", "nl", ["en", "nl"])`, expected: "/nl/blog/hello" },
        { description: "prefixes a path without locale", call: `localizePath("/blog", "nl", ["en", "nl"])`, expected: "/nl/blog" },
        { description: "root path", call: `localizePath("/", "en", ["en", "nl"])`, expected: "/en" },
        { description: "locale-only path", call: `localizePath("/en", "nl", ["en", "nl"])`, expected: "/nl", hidden: true },
        { description: "segment that only looks like a locale", call: `localizePath("/english/page/", "nl", ["en", "nl"])`, expected: "/nl/english/page/", hidden: true },
      ],
      solution: `function localizePath(pathname, locale, locales) {
  const segments = pathname.split("/");
  if (locales.includes(segments[1])) {
    segments[1] = locale;
    return segments.join("/");
  }
  return "/" + locale + (pathname === "/" ? "" : pathname);
}`,
      explanation: "Comparing whole segments (not `startsWith(\"/en\")`) avoids treating `/english` as a locale. The same check is what Proxy uses to decide whether a request already carries a locale.",
    },
  ],

  quiz: [
    {
      id: "q-i18n-config",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Adding `i18n: { locales, defaultLocale }` to `next.config.js` enables locale routing for App Router routes.",
      answer: false,
      explanation: "The `i18n` config is a Pages Router feature. App Router apps implement locale routing with a `[lang]` segment and Proxy.",
    },
    {
      id: "q-qvalue",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Supported locales are `['en', 'de']`. Which locale should be negotiated for `Accept-Language: en;q=0.3, de-AT;q=0.8`?",
      options: ["en", "de", "de-AT", "The default locale"],
      answer: 1,
      optionNotes: ["`en` has lower quality (0.3) than `de-AT` (0.8).", null, "`de-AT` is not supported; return a supported locale.", "A match exists, so the default is not needed."],
      explanation: "`de-AT` has the highest quality. It has no exact match, so it falls back to its base language `de`, which is supported.",
    },
    {
      id: "q-proxy-matcher",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After adding locale redirects in `proxy.ts`, the site renders without CSS. What is the most likely cause?",
      options: [
        "The matcher includes `/_next/static` requests, which are redirected to `/en/_next/...`",
        "CSS cannot be used with dynamic segments",
        "`<html lang>` is missing",
        "Dictionaries were loaded on the server",
      ],
      answer: 0,
      explanation: "Proxy runs on every request its matcher includes. Exclude `_next`, API routes and files with extensions.",
    },
    {
      id: "q-root-layout",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Where should the root layout live in a sub-path i18n setup?",
      options: ["app/layout.tsx only, reading the locale from a cookie", "app/[lang]/layout.tsx, so it receives `lang` and renders `<html lang>`", "pages/_document.tsx", "In proxy.ts"],
      answer: 1,
      explanation: "Placing the root layout under `[lang]` gives it access to the locale param for the `lang` attribute and for `generateStaticParams`.",
    },
    {
      id: "q-rewrite",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "For domain-based locales (`acme.fr` shows French without `/fr` in the URL), Proxy should use `NextResponse.____()` to map the request to `/fr/...` internally.",
      accepted: ["rewrite"],
      explanation: "A rewrite changes the route that renders without changing the URL the visitor sees; a redirect would expose `/fr`.",
    },
    {
      id: "q-hreflang",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which steps help search engines serve the right language version? (Select all that apply)",
      options: ["Separate URLs per locale", "`alternates.languages` in metadata", "Detecting the language only on the client with `navigator.language`", "`<html lang>` set per locale"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Crawlers receive the server HTML; client-only switching hides translations from them.", null],
      explanation: "Indexable per-locale URLs, `hreflang` alternates and the `lang` attribute let crawlers understand and connect the language versions.",
    },
  ],

  recap: [
    "App Router i18n = `app/[lang]` segment + Proxy negotiation + server dictionaries + `generateStaticParams`.",
    "Put the locale in the URL; use redirects for sub-paths and rewrites for domain-based locales.",
    "`Accept-Language` is ordered by q-values (default 1, `q=0` excluded); negotiation falls back from region to base language.",
    "Load dictionaries with `server-only` and pass only needed strings to Client Components.",
    "Validate the `lang` param and call `notFound()` for unknown locales.",
    "Render `<html lang>` and `hreflang` alternates; format with `Intl` on the server.",
    "The `next.config` `i18n` option is Pages Router only (legacy for App Router apps).",
  ],

  flashcards: [
    { id: "fc-lang-segment", kind: "concept", front: "Why put the root layout in `app/[lang]`?", back: "So it receives `lang` for `<html lang>`, can prerender locales with `generateStaticParams`, and every route is locale-scoped." },
    { id: "fc-qvalue", kind: "definition", front: "What is `q` in Accept-Language?", back: "A preference weight 0–1 (default 1). Higher is preferred; `q=0` means not acceptable." },
    { id: "fc-i18n-legacy", kind: "mistake", front: "Does `i18n` in next.config work for the App Router?", back: "No. It is Pages Router only. Use `[lang]` + Proxy." },
    { id: "fc-hreflang", kind: "syntax", front: "How do you emit hreflang links?", back: "`alternates: { languages: { en: '/en/x', nl: '/nl/x' } }` in metadata (with `metadataBase` set)." },
  ],

  references: [
    { label: "Next.js: Internationalization guide", url: "https://nextjs.org/docs/app/guides/internationalization" },
    { label: "Next.js: proxy.ts", url: "https://nextjs.org/docs/app/api-reference/file-conventions/proxy" },
    { label: "MDN: Accept-Language", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Accept-Language" },
    { label: "MDN: Intl", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl" },
    { label: "Google: Localized versions of your pages (hreflang)", url: "https://developers.google.com/search/docs/specialty/international/localized-versions" },
  ],
};

export default internationalization;
