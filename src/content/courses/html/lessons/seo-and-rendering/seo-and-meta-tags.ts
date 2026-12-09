import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "seo-and-meta-tags",
  title: "SEO Fundamentals and Meta Tags",
  level: "intermediate",
  minutes: 35,
  summary: "Help search engines and social platforms discover, understand and present your pages: titles, descriptions, robots directives, canonical URLs, Open Graph and structured data.",
  objectives: [
    "Explain how crawling, rendering, indexing and ranking work at a high level",
    "Write effective title and meta description elements and the essential head metadata",
    "Control indexing with robots directives and duplicate content with canonical URLs",
    "Add Open Graph and JSON-LD structured data for rich previews and results",
  ],
  keyConcepts: ["Crawl / render / index / rank", "<title>", "meta description", "robots / noindex", "rel=canonical", "hreflang", "Open Graph", "JSON-LD"],

  what: `**Search engine optimisation (SEO)** is making pages easy for search engines to **discover, understand and rank**, and attractive to click in results. Technical SEO is largely an HTML concern: semantic structure, link structure, and **metadata in the \`<head>\`**.

**Meta tags** are \`<meta>\` elements (and related \`<link>\` and \`<title>\` elements) that describe the document rather than display content: its character set, viewport, description, indexing rules, canonical URL, social-sharing preview and machine-readable structured data.`,

  why: `Organic search is the largest traffic source for most content sites and online shops, and it is free per click. A page that is not indexed, or that appears as "Untitled" with a random snippet, loses that traffic no matter how good it is.

The same metadata powers link previews in Slack, WhatsApp, LinkedIn and iMessage (Open Graph), and rich results such as star ratings, prices, FAQ and breadcrumbs (structured data). Common production incidents are SEO-related: a \`noindex\` left on after launch, a staging canonical URL shipped to production, or client-side rendering that leaves the initial HTML empty.`,

  how: `Search engines work in stages:

1. **Crawl.** A crawler (e.g. Googlebot) fetches URLs found in links and sitemaps, respecting \`robots.txt\`.
2. **Render.** The HTML is parsed; Google also executes JavaScript in a headless Chromium, but rendering can be deferred, so content and links present in the **initial HTML** are discovered fastest and most reliably.
3. **Index.** The engine extracts text, headings, links, metadata and structured data, decides on a **canonical** URL among duplicates, and stores the page unless a \`noindex\` directive excludes it.
4. **Rank and present.** Ranking uses hundreds of signals (relevance, links, content quality, page experience). The result shows the \`<title>\` (or a rewritten version) and a snippet often taken from the meta description.

HTML metadata influences stages 1, 3 and 4. It does **not** directly buy rankings: the \`keywords\` meta tag, for example, has been ignored by Google for over 15 years.`,

  subtopics: [
    {
      title: "Title and meta description",
      body: `The \`<title>\` is the strongest on-page signal and the blue link in results. Make it unique per page, front-load the specific topic, and append the brand: \`Trail running shoes for women | Acme\`. Around 50–60 characters is a practical limit before truncation (truncation is by pixel width).

The meta description is not a ranking factor but often becomes the snippet: write a unique, accurate summary of about 120–160 characters that invites the click. Search engines may replace it with page text that better matches the query.`,
    },
    {
      title: "Robots directives and robots.txt",
      body: `- \`robots.txt\` (at the site root) controls **crawling**: \`Disallow: /admin/\`. It does not prevent indexing; a disallowed URL can still be indexed from external links, just without content.
- \`<meta name="robots" content="noindex, nofollow">\` (or the \`X-Robots-Tag\` HTTP header, which also works for PDFs and images) controls **indexing**. The crawler must be *allowed* to fetch the page to see the \`noindex\`.
- \`rel="nofollow"\`, \`rel="sponsored"\` and \`rel="ugc"\` on links qualify outbound links.

A classic bug: staging sites use \`noindex\`, and the template ships it to production.`,
    },
    {
      title: "Canonical URLs and hreflang",
      body: `The same content is often reachable at several URLs: with tracking parameters, with and without trailing slashes, via sorting options. \`<link rel="canonical" href="https://shop.example/shoes/trail">\` tells engines which **absolute** URL to index and to consolidate signals into. It is a strong hint, not a command.

\`<link rel="alternate" hreflang="de" href="https://example.com/de/">\` connects language/region versions so users see the right one. Each version must list all others (and itself), plus optionally \`hreflang="x-default"\`.`,
    },
    {
      title: "Social previews: Open Graph and Twitter cards",
      body: `Open Graph tags (\`og:title\`, \`og:description\`, \`og:image\`, \`og:url\`, \`og:type\`) control the card shown when a link is shared. Use an absolute \`og:image\` URL, ideally 1200×630 px. X (Twitter) reads \`twitter:card\` (e.g. \`summary_large_image\`) and falls back to Open Graph for the rest. Note that Open Graph uses \`property\`, not \`name\`.`,
    },
    {
      title: "Structured data with JSON-LD",
      body: `Structured data describes entities with the **schema.org** vocabulary so search engines can show rich results: products with price and availability, articles, breadcrumbs, events, recipes, organisation logos. Google recommends the **JSON-LD** format in a \`<script type="application/ld+json">\`. It must describe content that is **visible on the page**; marking up invisible or fake reviews violates guidelines. Validate with Google's Rich Results Test or the Schema Markup Validator.`,
    },
  ],

  syntax: {
    body: "A production-ready `<head>` for an article:",
    code: {
      language: "html",
      code: `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>How CSS Grid auto-fit works | Acme Blog</title>
  <meta name="description" content="Learn the difference between auto-fit and auto-fill in CSS Grid with interactive examples and a decision checklist.">
  <link rel="canonical" href="https://acme.dev/blog/css-grid-auto-fit">

  <meta property="og:type" content="article">
  <meta property="og:title" content="How CSS Grid auto-fit works">
  <meta property="og:description" content="auto-fit vs auto-fill, explained with examples.">
  <meta property="og:image" content="https://acme.dev/og/css-grid-auto-fit.png">
  <meta property="og:url" content="https://acme.dev/blog/css-grid-auto-fit">
  <meta name="twitter:card" content="summary_large_image">

  <link rel="icon" href="/favicon.ico" sizes="32x32">
  <link rel="icon" href="/icon.svg" type="image/svg+xml">

  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": "How CSS Grid auto-fit works",
    "datePublished": "2026-03-02",
    "author": { "@type": "Person", "name": "Ada Lovelace" }
  }
  </script>
</head>`,
    },
  },

  examples: [
    {
      id: "title-desc",
      title: "Unique titles and descriptions per page",
      level: "basic",
      language: "html",
      code: `<!-- Category page -->
<title>Women's trail running shoes | Acme</title>
<meta name="description" content="Shop 48 women's trail running shoes with grippy outsoles. Free returns within 60 days.">

<!-- Product page -->
<title>Trailrunner 3 – women's trail shoe, blue | Acme</title>
<meta name="description" content="Lightweight trail shoe with a 6 mm drop and Vibram outsole. In stock in sizes 36–43.">`,
      explanation: "Each page gets a specific title (topic first, brand last) and a description that answers what the user will find. Duplicated titles like \"Acme – Home\" on every page make results indistinguishable and give engines nothing to match.",
    },
    {
      id: "noindex-filters",
      title: "Keeping filtered pages out of the index",
      level: "intermediate",
      language: "html",
      code: `<!-- https://shop.example/shoes?sort=price&colour=blue -->
<link rel="canonical" href="https://shop.example/shoes">

<!-- Internal search results page -->
<meta name="robots" content="noindex, follow">`,
      explanation: "Sorted/filtered variants consolidate into the main category via the canonical. Internal search result pages are thin and infinite, so they are excluded from the index with `noindex` while `follow` still lets crawlers follow their links to products.",
    },
    {
      id: "meta-audit-js",
      title: "Auditing head metadata in JavaScript",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const page = {
  title: "Home",
  description: "",
  canonical: "/shoes",
  robots: "noindex",
};

const issues = [];
if (page.title.length < 10) issues.push("title too short");
if (!page.description) issues.push("description missing");
if (!/^https?:\\/\\//.test(page.canonical)) issues.push("canonical must be absolute");
if (/noindex/.test(page.robots)) issues.push("page is noindex");

console.log(issues.length + " issues");
issues.forEach((i) => console.log("- " + i));`,
      expectedOutput: `4 issues
- title too short
- description missing
- canonical must be absolute
- page is noindex`,
      explanation: "SEO checks are easy to automate in CI: render each route, extract head metadata and assert on it. A `noindex` or relative canonical shipped to production can remove pages from search, so these checks catch costly mistakes before release.",
    },
    {
      id: "product-jsonld",
      title: "Real-world: Product structured data",
      level: "real-world",
      language: "html",
      code: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Product",
  "name": "Trailrunner 3",
  "image": ["https://shop.example/img/trailrunner-3.jpg"],
  "description": "Lightweight women's trail running shoe.",
  "sku": "TR3-BLU",
  "brand": { "@type": "Brand", "name": "Acme" },
  "offers": {
    "@type": "Offer",
    "price": "129.00",
    "priceCurrency": "EUR",
    "availability": "https://schema.org/InStock",
    "url": "https://shop.example/trailrunner-3"
  },
  "aggregateRating": { "@type": "AggregateRating", "ratingValue": "4.6", "reviewCount": "212" }
}
</script>`,
      explanation: "This makes the product eligible for rich results showing price, availability and rating stars. The values must match what is visible on the page. Frameworks typically generate this JSON from the same data that renders the page, which keeps it consistent.",
    },
  ],

  internals: `### Rendering and JavaScript

Google indexes in two waves: it processes the initial HTML immediately, then queues the page for rendering in an evergreen headless Chromium (the *Web Rendering Service*). Rendering is usually quick but not guaranteed to be immediate, and other crawlers (many social preview bots, some search engines, AI crawlers) do not execute JavaScript at all. That is why server-side rendering or static generation is preferred for content that must be found, and why head metadata should be in the server response, not injected later.

### How canonicalisation works

The engine clusters duplicate or near-duplicate pages and chooses one canonical using signals: \`rel=canonical\`, redirects, internal links, sitemap URLs, HTTPS vs HTTP. Conflicting signals (canonical pointing to A, sitemap listing B, internal links to C) can make it ignore your choice.

### Title rewriting

Search engines may rewrite titles that are too long, stuffed with keywords, boilerplate or not descriptive, often using the page's \`<h1>\`. Matching \`<title>\` and \`<h1>\` intent reduces rewrites.

### Page experience

Core Web Vitals (LCP, INP, CLS) are part of Google's page experience signals. They matter mostly as a tie-breaker between similarly relevant pages, but they directly affect conversion, so they are covered in the loading lesson of this module.

> [!NOTE]
> \`<meta name="keywords">\` is ignored by Google and Bing for ranking. Spend the effort on content, titles and internal links instead.`,

  mistakes: [
    {
      title: "Shipping noindex to production",
      explanation: "A staging-only directive accidentally deployed removes pages from search results within days. Drive it from environment configuration and test for it in CI.",
      wrong: { language: "html", code: `<meta name="robots" content="noindex, nofollow"> <!-- copied from staging -->` },
      right: { language: "html", code: `<!-- Production: omit robots meta (index, follow is the default) -->` },
    },
    {
      title: "Relative or wrong canonical URLs",
      explanation: "Canonicals should be absolute and point to the preferred production URL. A canonical pointing at the homepage from every page tells engines all pages are duplicates of it.",
      wrong: { language: "html", code: `<link rel="canonical" href="/">` },
      right: { language: "html", code: `<link rel="canonical" href="https://shop.example/trailrunner-3">` },
    },
    {
      title: "Blocking a page in robots.txt to de-index it",
      explanation: "If crawling is disallowed, the crawler never sees the `noindex`, and the URL can stay indexed from external links. Allow crawling and use `noindex` (then optionally disallow later).",
      wrong: { language: "text", code: `# robots.txt\nUser-agent: *\nDisallow: /old-campaign/` },
      right: { language: "html", code: `<!-- on /old-campaign/ pages -->\n<meta name="robots" content="noindex">` },
    },
    {
      title: "Using name instead of property for Open Graph",
      explanation: "The Open Graph protocol specifies `property` attributes. Some parsers tolerate `name`, but not all.",
      wrong: { language: "html", code: `<meta name="og:image" content="/og.png">` },
      right: { language: "html", code: `<meta property="og:image" content="https://example.com/og.png">` },
    },
  ],

  bestPractices: [
    "Render content, links and head metadata on the server (SSR/SSG) so every crawler sees them.",
    "Give every indexable page a unique, descriptive `<title>` and meta description.",
    "Use absolute canonical URLs and keep canonicals, redirects, sitemaps and internal links consistent.",
    "Use real `<a href>` links for navigation: crawlers do not click buttons or run onclick handlers.",
    "Provide Open Graph tags with an absolute 1200×630 image for every shareable page.",
    "Add JSON-LD only for content visible on the page, and validate it before release.",
    "Automate checks for `noindex`, canonical and title presence in CI.",
  ],

  interview: [
    {
      question: "What is the difference between robots.txt and a noindex meta tag?",
      answer: "robots.txt controls crawling: it asks bots not to fetch certain paths. `noindex` (meta tag or X-Robots-Tag header) controls indexing: the page may be crawled but must not appear in results. To de-index a page, it must be crawlable so the bot can see the noindex.",
      level: "intermediate",
    },
    {
      question: "What does rel=canonical do and when would you use it?",
      answer: "It declares the preferred URL for a set of duplicate or very similar pages, so search engines consolidate ranking signals into it and show it in results. Use it for URL parameters (sorting, tracking), protocol/host variants, syndicated content and paginated or filtered views that duplicate a main page.",
      level: "intermediate",
    },
    {
      question: "Why can a client-side rendered SPA have SEO problems?",
      answer: "The initial HTML is mostly empty. Google can render JavaScript, but rendering may be deferred, errors or blocked resources prevent content from appearing, and many other crawlers and link-preview bots do not run JavaScript at all. Links implemented as click handlers are not crawled. SSR, SSG or pre-rendering put content and metadata in the initial response.",
      level: "advanced",
    },
    {
      question: "Does the meta description affect rankings?",
      answer: "Not directly. It influences the snippet users see and therefore click-through rate. Search engines may ignore it and generate a snippet from page content that better matches the query.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "audit-head",
      title: "Write a head-metadata auditor",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`auditHead(meta)\` that returns an array of issue codes, **in this order**, for a page metadata object \`{ title, description, canonical, robots, og }\` (any field may be missing; \`og\` is an object of Open Graph values):

1. \`"title-missing"\` if the title is empty/missing, otherwise \`"title-length"\` if it is shorter than 10 or longer than 60 characters.
2. \`"description-missing"\`, otherwise \`"description-length"\` if shorter than 50 or longer than 160 characters.
3. \`"canonical-missing"\`, otherwise \`"canonical-relative"\` if it does not start with \`http://\` or \`https://\`.
4. \`"noindex"\` if \`robots\` contains \`noindex\` (case-insensitive).
5. \`"og-image-missing"\` if \`og.image\` is missing, otherwise \`"og-image-relative"\` if it is not absolute.`,
      requirements: ["Return codes in the listed order", "Treat missing fields like empty strings", "Case-insensitive noindex detection"],
      input: `auditHead({ title: "Home", canonical: "/", robots: "NOINDEX" })`,
      expectedOutput: `[ 'title-length', 'description-missing', 'canonical-relative', 'noindex', 'og-image-missing' ]`,
      starter: `function auditHead(meta) {
  const issues = [];
  if (!meta.title) issues.push("title-missing");
  return issues;
}
`,
      hints: [
        "Normalise first: `const title = (meta.title || \"\").trim();` and similar.",
        "Use a helper `isAbsolute = (u) => /^https?:\\/\\//.test(u)`.",
        "`(meta.og || {}).image` avoids errors when `og` is missing.",
      ],
      tests: [
        { description: "a well-formed page has no issues", call: `auditHead({ title: "Trail running shoes for women | Acme", description: "Shop 48 women's trail running shoes with grippy outsoles and free returns.", canonical: "https://shop.example/trail", og: { image: "https://shop.example/og.png" } })`, expected: [] },
        { description: "many problems", call: `auditHead({ title: "Home", canonical: "/", robots: "NOINDEX" })`, expected: ["title-length", "description-missing", "canonical-relative", "noindex", "og-image-missing"] },
        { description: "empty object", call: `auditHead({})`, expected: ["title-missing", "description-missing", "canonical-missing", "og-image-missing"] },
        { description: "relative og image and long description", call: `auditHead({ title: "A reasonable title", description: "x".repeat(161), canonical: "http://a.test/", robots: "index, follow", og: { image: "/og.png" } })`, expected: ["description-length", "og-image-relative"], hidden: true },
      ],
      solution: `function auditHead(meta) {
  const issues = [];
  const isAbsolute = (u) => /^https?:\\/\\//.test(u);
  const title = (meta.title || "").trim();
  const description = (meta.description || "").trim();
  const canonical = (meta.canonical || "").trim();
  const robots = (meta.robots || "").toLowerCase();
  const ogImage = ((meta.og || {}).image || "").trim();

  if (!title) issues.push("title-missing");
  else if (title.length < 10 || title.length > 60) issues.push("title-length");

  if (!description) issues.push("description-missing");
  else if (description.length < 50 || description.length > 160) issues.push("description-length");

  if (!canonical) issues.push("canonical-missing");
  else if (!isAbsolute(canonical)) issues.push("canonical-relative");

  if (robots.includes("noindex")) issues.push("noindex");

  if (!ogImage) issues.push("og-image-missing");
  else if (!isAbsolute(ogImage)) issues.push("og-image-relative");

  return issues;
}`,
      explanation: "Normalising missing values to empty strings keeps each rule a simple if/else. The thresholds are practical heuristics (titles and descriptions are truncated by pixel width, not characters), which is exactly the kind of rule a team encodes in CI to catch regressions.",
    },
    {
      kind: "self-check",
      id: "localised-head",
      title: "Write the head of a localised product page",
      difficulty: "medium",
      language: "html",
      prompt: "Write the `<head>` for the German version of a product page at `https://shop.example/de/trailrunner-3`, which also exists in English (`/en/trailrunner-3`) and French (`/fr/trailrunner-3`). Include everything needed for search and social sharing.",
      requirements: ["Language, charset, viewport, title, description", "Canonical and hreflang set", "Open Graph and Product JSON-LD"],
      hints: ["The German page's canonical is itself, not the English page.", "Every language version lists all alternates including itself, plus x-default."],
      checklist: [
        "`<html lang=\"de\">`, `<meta charset=\"utf-8\">` first, and the responsive viewport meta",
        "German `<title>` and meta description unique to this product",
        "`<link rel=\"canonical\">` is the absolute German URL",
        "Three `hreflang` alternates (de, en, fr) plus `x-default`, all absolute",
        "Open Graph `og:title`, `og:description`, `og:image` (absolute), `og:url`, `og:locale` = `de_DE`",
        "A Product JSON-LD block with name, image, offers (price, priceCurrency, availability)",
      ],
      solution: `<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Trailrunner 3 – Trailschuh für Damen, blau | Acme</title>
  <meta name="description" content="Leichter Trailrunning-Schuh mit 6 mm Sprengung und Vibram-Sohle. Kostenlose Rücksendung innerhalb von 60 Tagen.">
  <link rel="canonical" href="https://shop.example/de/trailrunner-3">
  <link rel="alternate" hreflang="de" href="https://shop.example/de/trailrunner-3">
  <link rel="alternate" hreflang="en" href="https://shop.example/en/trailrunner-3">
  <link rel="alternate" hreflang="fr" href="https://shop.example/fr/trailrunner-3">
  <link rel="alternate" hreflang="x-default" href="https://shop.example/en/trailrunner-3">
  <meta property="og:type" content="product">
  <meta property="og:locale" content="de_DE">
  <meta property="og:title" content="Trailrunner 3 – Trailschuh für Damen">
  <meta property="og:description" content="Leicht, griffig, in Blau.">
  <meta property="og:image" content="https://shop.example/og/trailrunner-3.png">
  <meta property="og:url" content="https://shop.example/de/trailrunner-3">
  <script type="application/ld+json">
  {"@context":"https://schema.org","@type":"Product","name":"Trailrunner 3",
   "image":["https://shop.example/img/trailrunner-3.jpg"],
   "offers":{"@type":"Offer","price":"129.00","priceCurrency":"EUR",
             "availability":"https://schema.org/InStock"}}
  </script>
</head>`,
      explanation: "Each language version is its own canonical and points to its siblings with reciprocal hreflang links. Social and structured data use absolute URLs because they are consumed outside the page's context.",
    },
  ],

  quiz: [
    {
      id: "q-keywords",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Adding a `<meta name=\"keywords\">` tag improves Google rankings.",
      answer: false,
      explanation: "Google has ignored the keywords meta tag for ranking for many years; Bing treats keyword stuffing in it as a spam signal at best.",
    },
    {
      id: "q-deindex",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You want an old landing page removed from search results. What should you do?",
      options: ["Disallow it in robots.txt", "Add `<meta name=\"robots\" content=\"noindex\">` and keep it crawlable", "Remove it from the sitemap only", "Add `rel=\"nofollow\"` to links pointing to it"],
      answer: 1,
      optionNotes: ["Blocking crawling hides the noindex from the crawler; the URL may remain indexed.", null, "Sitemaps aid discovery; removing it does not de-index.", "nofollow on links does not remove the page from the index."],
      explanation: "The crawler must fetch the page to see `noindex`. Alternatively, return 404/410 or redirect if the page should not exist.",
    },
    {
      id: "q-og-attr",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete: `<meta ___=\"og:image\" content=\"https://example.com/og.png\">` (attribute name)",
      accepted: ["property"],
      explanation: "Open Graph tags use the `property` attribute, following the RDFa-based protocol.",
    },
    {
      id: "q-canonical",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Every product page on a site has `<link rel=\"canonical\" href=\"https://shop.example/\">`. What happens?",
      options: ["Nothing; canonicals are ignored", "Engines may treat products as duplicates of the homepage and drop them from the index", "Products rank higher", "The homepage is de-indexed"],
      answer: 1,
      explanation: "A canonical declares the preferred URL for duplicate content. Pointing all products at the homepage tells engines they are duplicates of it. Engines may ignore an obviously wrong canonical, but you should not rely on that.",
    },
    {
      id: "q-jsonld",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about JSON-LD structured data are true? (Select all that apply)",
      options: ["It uses the schema.org vocabulary", "It goes in a `<script type=\"application/ld+json\">`", "It may describe reviews that are not shown on the page", "It can make pages eligible for rich results"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Structured data must describe visible content; hidden or fake markup violates guidelines.", null],
      explanation: "JSON-LD describes on-page entities using schema.org types and enables rich results; it must match visible content.",
    },
  ],

  recap: [
    "Search works in stages: crawl, render, index, rank; content in the initial HTML is discovered most reliably.",
    "Unique, descriptive `<title>` and meta description per page; keywords meta is ignored.",
    "robots.txt controls crawling; `noindex` controls indexing and must be crawlable to work.",
    "`rel=canonical` (absolute URL) consolidates duplicates; `hreflang` connects language versions.",
    "Open Graph (`property=\"og:*\"`) controls link previews; JSON-LD enables rich results for visible content.",
  ],

  flashcards: [
    { id: "fc-noindex-robots", kind: "concept", front: "robots.txt vs noindex?", back: "robots.txt = don't crawl. noindex = don't show in results (requires crawling to be seen)." },
    { id: "fc-canonical", kind: "syntax", front: "Canonical link syntax?", back: "`<link rel=\"canonical\" href=\"https://absolute/url\">`" },
    { id: "fc-og", kind: "definition", front: "What is Open Graph?", back: "A protocol of `og:*` meta properties that define how a URL is previewed when shared." },
    { id: "fc-keywords", kind: "mistake", front: "Does meta keywords help SEO?", back: "No. Major search engines ignore it for ranking." },
  ],

  references: [
    { label: "Google Search Central: SEO starter guide", url: "https://developers.google.com/search/docs/fundamentals/seo-starter-guide" },
    { label: "Google: Robots meta tag and X-Robots-Tag", url: "https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag" },
    { label: "MDN: <meta> element", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta" },
    { label: "The Open Graph protocol", url: "https://ogp.me/" },
    { label: "schema.org", url: "https://schema.org/" },
  ],
};

export default lesson;
