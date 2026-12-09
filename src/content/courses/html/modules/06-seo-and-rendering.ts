import type { Module } from "@/types/content";
import seoAndMetaTags from "../lessons/seo-and-rendering/seo-and-meta-tags";
import criticalRenderingPath from "../lessons/seo-and-rendering/critical-rendering-path";
import loadingAndResourceHints from "../lessons/seo-and-rendering/loading-and-resource-hints";

const seoAndRendering: Module = {
  slug: "seo-and-rendering",
  title: "SEO, Metadata and Browser Rendering",
  level: "advanced",
  introduction: `The final module looks at the page from the outside in. First, how search engines and social platforms read your HTML: titles, descriptions, robots directives, canonical URLs, Open Graph and structured data. Then, how the browser itself turns that HTML into pixels: the critical rendering path, what blocks it, and how script loading attributes and resource hints change the timeline. It ends with Core Web Vitals, the metrics that tie these decisions to real user experience.`,
  objectives: [
    "Write complete head metadata for search, social sharing and internationalised pages",
    "Control indexing and duplicate content with robots directives and canonical URLs",
    "Explain the rendering pipeline and identify render-blocking and parser-blocking resources",
    "Choose script loading strategies and resource hints deliberately",
    "Relate HTML decisions to LCP, INP and CLS and verify improvements with field data",
  ],
  lessons: [seoAndMetaTags, criticalRenderingPath, loadingAndResourceHints],
  quiz: [
    {
      id: "m6-ssr-seo",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A client-rendered React app shows correct titles in the browser, but link previews in Slack show the same generic title for every page. Why?",
      options: ["Slack caches previews forever", "Slack's preview bot does not execute JavaScript, so it only sees the static HTML head", "Open Graph is not supported by Slack", "Titles must be under 30 characters"],
      answer: 1,
      explanation: "Most preview bots read only the initial HTML. Metadata must be rendered on the server (SSR/SSG) to be seen.",
    },
    {
      id: "m6-blocking",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these in the `<head>` delay first paint? (Select all that apply)",
      options: ["`<link rel=\"stylesheet\" href=\"a.css\">`", "`<script src=\"b.js\"></script>`", "`<script src=\"c.js\" defer></script>`", "`<link rel=\"stylesheet\" href=\"p.css\" media=\"print\">`"],
      answers: [0, 1],
      optionNotes: [null, null, "Deferred scripts do not block parsing or rendering.", "Non-matching media makes it non-blocking."],
      explanation: "Matching stylesheets are render-blocking; classic scripts block the parser and therefore rendering of everything after them.",
    },
    {
      id: "m6-canonical",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`rel=\"canonical\"` should contain an absolute URL.",
      answer: true,
      explanation: "Relative canonicals are allowed by HTML but error-prone (e.g. when the same HTML is served on staging hosts); absolute URLs are recommended by Google.",
    },
    {
      id: "m6-transform",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which pipeline stages run when a composited element's `transform` changes?",
      options: ["Style, layout, paint, composite", "Layout and paint only", "Composite (after style)", "None"],
      answer: 2,
      explanation: "Transform changes on a composited layer skip layout and paint; the compositor reuses the painted layer with a new transform.",
    },
    {
      id: "m6-lcp-fix",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "LCP is slow and the LCP element is `<img src=\"hero.jpg\" loading=\"lazy\">`. What is the first fix?",
      options: ["Add `decoding=\"sync\"`", "Remove `loading=\"lazy\"` and add `fetchpriority=\"high\"`", "Move the image into CSS as a background", "Add `rel=\"prefetch\"` for hero.jpg"],
      answer: 1,
      optionNotes: ["Decoding mode is not the bottleneck here.", null, "CSS backgrounds are discovered later, making LCP worse.", "Prefetch is for future navigations at lowest priority."],
      explanation: "The hero should be fetched immediately at high priority.",
    },
    {
      id: "m6-inp",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which Core Web Vital measuring responsiveness replaced FID in March 2024? (abbreviation)",
      accepted: ["INP", "Interaction to Next Paint"],
      explanation: "Interaction to Next Paint measures the latency of all interactions throughout a visit.",
    },
  ],
  assignment: {
    title: "Ship a fast, discoverable article page",
    brief: "Build a static blog article page (with an author, a hero image, embedded code samples and a related-articles section) and optimise it for search, sharing and Core Web Vitals. Document measurements before and after each change.",
    requirements: [
      "Complete head metadata: title, description, canonical, Open Graph, Twitter card and Article JSON-LD",
      "No parser-blocking scripts; all first-party scripts deferred or modules, third-party scripts async",
      "The hero image is in the HTML with srcset/sizes, dimensions and fetchpriority=\"high\"; below-the-fold images lazy-load",
      "A self-hosted variable font preloaded correctly with font-display set",
      "A short write-up listing render-blocking resources before and after, with Lighthouse and WebPageTest screenshots",
    ],
    acceptanceCriteria: [
      "Lighthouse SEO and Best Practices scores are 100, and the Rich Results Test recognises the Article",
      "Lab LCP under 2.5 s on Lighthouse mobile throttling and CLS of 0",
      "The Network panel shows the hero image and font requested before any deferred script executes",
      "A preview generated with an Open Graph debugger shows the correct title, description and image",
    ],
    stretchGoals: [
      "Add speculation rules to prefetch the first related article on hover (check support)",
      "Collect real-user Web Vitals with the web-vitals library and log them to the console",
    ],
  },
  summary: [
    "Search engines crawl, render, index and rank; server-rendered HTML with unique titles and descriptions is the foundation.",
    "robots directives control crawling vs indexing; canonical and hreflang manage duplicates and languages; Open Graph and JSON-LD power previews and rich results.",
    "The rendering pipeline is DOM + CSSOM → render tree → layout → paint → composite; CSS blocks rendering and classic scripts block parsing.",
    "defer/module, async, preload, preconnect, prefetch and fetchpriority shape the loading timeline.",
    "LCP, INP and CLS connect these choices to real user experience and should be verified with field data.",
  ],
};

export default seoAndRendering;
