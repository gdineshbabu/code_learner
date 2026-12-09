import type { Module } from "@/types/content";
import metadataAndSeo from "../lessons/metadata-seo-assets-i18n/metadata-and-seo";
import imagesAndFonts from "../lessons/metadata-seo-assets-i18n/images-and-fonts";
import internationalization from "../lessons/metadata-seo-assets-i18n/internationalization";

const metadataAssetsI18n: Module = {
  slug: "metadata-seo-assets-i18n",
  title: "Metadata, SEO, Images, Fonts and Internationalization",
  level: "intermediate",
  introduction: `A fast, correct page still fails if search engines cannot understand it, link previews are broken, the hero image takes four seconds, text jumps when a web font arrives, or a Dutch visitor lands on English content. This module covers the features that make pages discoverable and polished: the Metadata API and SEO file conventions, \`next/image\` and \`next/font\` for Core Web Vitals, and locale-aware routing for internationalized apps. Version-sensitive details (streaming metadata, Next.js 16 image defaults, the deprecated \`priority\` prop, Pages Router \`i18n\` config) are labelled explicitly.`,
  objectives: [
    "Produce correct titles, descriptions, canonical URLs, Open Graph images, sitemaps and robots rules",
    "Predict how metadata merges across layouts and pages",
    "Serve responsive, optimised images and self-hosted fonts without layout shift",
    "Build locale-prefixed routing with Proxy negotiation and server-side dictionaries",
  ],
  lessons: [metadataAndSeo, imagesAndFonts, internationalization],
  quiz: [
    {
      id: "m9-merge",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "How does Next.js combine `metadata` exported by `app/layout.tsx` and `app/docs/page.tsx`?",
      options: ["Deep merge of all nested objects", "Shallow merge in route order; later keys replace earlier ones", "Only the page's metadata is used", "Only the root layout's metadata is used"],
      answer: 1,
      explanation: "Metadata is evaluated from the root down and merged shallowly; nested objects such as `openGraph` are replaced entirely by the later segment.",
    },
    {
      id: "m9-lcp",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Lighthouse reports a slow LCP caused by a lazily loaded hero `<Image>` in a Next.js 16 app. What is the best fix?",
      options: ["Add `priority`", "Add `preload` (or `loading=\"eager\"` with `fetchPriority=\"high\"`)", "Set `unoptimized`", "Move the image into a Client Component"],
      answer: 1,
      optionNotes: ["`priority` is deprecated in Next.js 16.", null, "Disabling optimization makes the file larger.", "Client Components do not load images faster."],
      explanation: "The LCP image should not be lazy. `preload` adds a preload hint; `loading=\"eager\"` + `fetchPriority=\"high\"` disables lazy loading and raises priority.",
    },
    {
      id: "m9-font",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`next/font/google` makes the browser download fonts from fonts.gstatic.com on each visit.",
      answer: false,
      explanation: "Fonts are downloaded at build time and served from your own origin; no requests go to Google from the browser.",
    },
    {
      id: "m9-i18n",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which pieces make up App Router internationalization? (Select all that apply)",
      options: ["An `app/[lang]` dynamic segment", "Locale negotiation in `proxy.ts`", "The `i18n` key in `next.config.js`", "Server-side dictionaries loaded per locale"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "That is the Pages Router's built-in i18n routing.", null],
      explanation: "The App Router composes i18n from dynamic segments, Proxy and server data loading; the `i18n` config only applies to the Pages Router.",
    },
    {
      id: "m9-sitemap",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which file in `app/` generates `/sitemap.xml` from code? (file name with extension, TypeScript)",
      accepted: ["sitemap.ts", "app/sitemap.ts"],
      explanation: "`app/sitemap.ts` default-exports a function returning `MetadataRoute.Sitemap`; Next.js serves it as XML.",
    },
    {
      id: "m9-remote",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`<Image src=\"https://images.cms.com/a.jpg\" width={800} height={600} alt=\"\" />` returns a 400 error from `/_next/image`. What is missing?",
      options: ["A `sizes` prop", "An `images.remotePatterns` entry for images.cms.com", "`'use client'`", "A blur placeholder"],
      answer: 1,
      explanation: "The optimizer only fetches remote hosts that match `remotePatterns`, which prevents it from being abused as an open proxy.",
    },
  ],
  assignment: {
    title: "Ship a bilingual, SEO-ready marketing site",
    brief: "Build a small marketing site (home, pricing, blog with posts) in English and Dutch. Every page must have complete metadata, optimised images and fonts, and locale-aware routing.",
    requirements: [
      "Routes live under `app/[lang]` with `generateStaticParams` returning `en` and `nl`; unknown locales return 404",
      "`proxy.ts` redirects locale-less paths using a `NEXT_LOCALE` cookie first, then `Accept-Language`",
      "Root layout sets `metadataBase`, a title template, `<html lang>` and loads one variable font via `next/font`",
      "Blog posts use `generateMetadata` with canonical and `hreflang` alternates and a generated `opengraph-image.tsx`",
      "`sitemap.ts` lists every page in both languages and `robots.ts` references it",
      "The home hero uses a statically imported image with `preload`, `sizes` and a blur placeholder",
    ],
    acceptanceCriteria: [
      "`curl -H 'Accept-Language: nl' http://localhost:3000/pricing -I` returns a redirect to `/nl/pricing`",
      "Page source of a post contains the correct `<title>`, canonical link, `og:image` and two `hreflang` links",
      "Lighthouse shows no layout shift from images or fonts (CLS < 0.1) on the home page",
      "No translation JSON appears in the client JavaScript bundles",
    ],
    stretchGoals: [
      "Add domain-based routing (`acme.nl`) via a Proxy rewrite",
      "Add JSON-LD `Article` structured data to posts and validate it with the Rich Results Test",
    ],
  },
  summary: [
    "The Metadata API (static `metadata`, `generateMetadata`, file conventions) renders head tags on the server and merges them shallowly from root to page.",
    "Sitemaps, robots rules, Open Graph images and JSON-LD make content discoverable and shareable.",
    "`next/image` handles sizing, `srcset`, lazy loading and format conversion; Next.js 16 changed several defaults and deprecated `priority`.",
    "`next/font` self-hosts fonts at build time and prevents layout shift with metric-matched fallbacks.",
    "App Router i18n uses `[lang]` routes, Proxy negotiation and server dictionaries; the `i18n` config is Pages Router only.",
  ],
};

export default metadataAssetsI18n;
