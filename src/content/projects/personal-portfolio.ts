import type { Project } from "@/types/content";

const personalPortfolio: Project = {
  slug: "personal-portfolio",
  title: "Personal Portfolio",
  difficulty: "easy",
  tier: "beginner",
  summary:
    "Design and build a fast, accessible, responsive portfolio site with semantic HTML and modern CSS, then rebuild it as a statically generated Next.js site with Markdown project pages.",
  description: `Your portfolio is the one project every employer will actually open. This brief treats it as an engineering exercise: **semantic HTML, a real design system in CSS, accessibility, performance budgets, and static generation**.

You will build it in two phases:

1. **Phase 1 — HTML & CSS only.** A single page with hero, about, projects, skills, experience and contact sections. Focus on layout (Grid + Flexbox), typography, a light/dark theme, and a Lighthouse score of 95+ in every category.
2. **Phase 2 — Next.js.** Port it to the App Router, generate a page per project from local Markdown files at build time, and export it as a fully static site.

> [!NOTE]
> The contact form must not depend on a paid service. In Phase 1 use a \`mailto:\` fallback; in Phase 2 post to a Next.js Route Handler that validates input and writes messages to a local JSON file (or logs them) — and say clearly that a real deployment would plug in an email provider.`,
  technologies: ["HTML5", "CSS (Grid, Flexbox, custom properties, container queries)", "Next.js (App Router, static export)", "TypeScript", "Markdown", "Playwright + axe-core"],
  courses: ["html", "css", "nextjs", "react", "typescript"],
  objectives: [
    "Write semantic, landmark-based HTML that works without CSS and JavaScript",
    "Build a small design system with CSS custom properties (colour, spacing, type scale)",
    "Create responsive layouts with Grid, Flexbox, `clamp()` and container queries",
    "Meet WCAG 2.1 AA: contrast, focus styles, skip link, reduced motion",
    "Statically generate pages from Markdown with Next.js `generateStaticParams`",
    "Measure and optimise performance (images, fonts, Core Web Vitals)",
  ],
  features: [
    "Sections: hero, about, featured projects, skills, experience timeline, contact",
    "Sticky header with in-page navigation that highlights the current section",
    "Light/dark theme following `prefers-color-scheme`, with a manual toggle persisted in `localStorage`",
    "Project cards linking to a detail page per project (Phase 2), generated from Markdown front matter",
    "Responsive images (`<picture>`/`next/image`) with explicit dimensions to avoid layout shift",
    "Accessible contact form with client- and server-side validation",
    "SEO: per-page titles/descriptions, Open Graph tags, `sitemap.xml` and `robots.txt`",
    "Respects `prefers-reduced-motion` for all animations",
  ],
  steps: [
    {
      title: "Plan content and a design system",
      detail: `Write the actual content first (headline, 3–6 projects with problem / solution / tech / outcome). Then define tokens:

\`\`\`css
:root {
  --font-sans: system-ui, sans-serif;
  --step-0: clamp(1rem, 0.95rem + 0.25vw, 1.125rem);
  --step-3: clamp(1.75rem, 1.4rem + 1.8vw, 2.75rem);
  --space-s: 0.75rem; --space-m: 1.5rem; --space-l: 3rem;
  --bg: #ffffff; --fg: #111827; --muted: #4b5563; --accent: #2563eb;
}
[data-theme="dark"] { --bg: #0b1020; --fg: #e5e7eb; --muted: #9ca3af; --accent: #60a5fa; }
\`\`\`

Check every foreground/background pair for at least 4.5:1 contrast before writing components.`,
    },
    {
      title: "Write semantic HTML",
      detail: `Use landmarks and a logical heading outline: one \`<h1>\`, then \`<h2>\` per section.

\`\`\`html
<a class="skip-link" href="#main">Skip to content</a>
<header><nav aria-label="Primary">...</nav></header>
<main id="main">
  <section id="projects" aria-labelledby="projects-title">
    <h2 id="projects-title">Projects</h2>
    <ul class="cards" role="list">
      <li><article class="card">...</article></li>
    </ul>
  </section>
</main>
<footer>...</footer>
\`\`\`

Test: disable CSS in DevTools. The page should still read sensibly top to bottom.`,
    },
    {
      title: "Lay out with Grid, Flexbox and container queries",
      detail: `- Page shell: a centred column with \`width: min(100% - 2rem, 70rem); margin-inline: auto;\`.
- Project grid: \`grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr));\` — no media queries needed.
- Card internals: make the card a container (\`container-type: inline-size\`) and switch to a horizontal layout with \`@container (min-width: 32rem)\`.

Pitfall: avoid fixed heights on cards; let content define height and use \`align-items: stretch\` on the grid.`,
    },
    {
      title: "Theme toggle without a flash",
      detail: `Put a tiny inline script in \`<head>\` (before CSS paints) that sets \`data-theme\` from \`localStorage\` or the media query, so dark-mode users never see a white flash:

\`\`\`html
<script>
  (function () {
    var t = localStorage.getItem("theme") ||
      (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    document.documentElement.dataset.theme = t;
  })();
</script>
\`\`\`

The toggle is a \`<button aria-pressed>\` whose label states what it does.`,
    },
    {
      title: "Accessibility and motion",
      detail: `- Visible focus: \`:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }\`.
- Skip link becomes visible on focus.
- Wrap animations: \`@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; } }\`.
- Images: meaningful \`alt\`, or \`alt=""\` for decorative ones.
- Highlight the current nav link with \`IntersectionObserver\` and set \`aria-current="true"\`.`,
    },
    {
      title: "Port to Next.js with Markdown project pages",
      detail: `\`\`\`bash
npx create-next-app@latest portfolio --ts --app --eslint
npm install gray-matter remark remark-html
\`\`\`

Store projects as \`content/projects/<slug>.md\` with front matter (\`title\`, \`summary\`, \`tech\`, \`cover\`). Read them at build time:

\`\`\`ts
// app/projects/[slug]/page.tsx
export async function generateStaticParams() {
  return (await getAllProjects()).map((p) => ({ slug: p.slug }));
}
export const dynamicParams = false; // unknown slugs → 404
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = await getProject(slug);
  return <article dangerouslySetInnerHTML={{ __html: project.html }} />;
}
\`\`\`

Only render Markdown you wrote yourself this way; never untrusted input.`,
    },
    {
      title: "Contact form with a local Route Handler",
      detail: `Use a \`<form>\` with \`required\`, \`type="email"\` and \`maxlength\` for instant feedback, then validate again on the server (never trust the client). Without a paid email provider, the handler appends to \`data/messages.json\` in development and returns \`201\`.

> [!WARNING]
> \`output: "export"\` (fully static) does not support Route Handlers that run per request. Either keep the contact form as \`mailto:\`, or deploy the non-exported build. Decide explicitly and document the trade-off in your README.

Add a honeypot field (hidden input bots fill in) as a lightweight spam check.`,
    },
    {
      title: "SEO, performance and audit",
      detail: `- Export \`metadata\` / \`generateMetadata\` per page (title, description, openGraph).
- Add \`app/sitemap.ts\` and \`app/robots.ts\`.
- Use \`next/font\` (self-hosted, no layout shift) and \`next/image\` with width/height.
- Run Lighthouse (Chrome DevTools) on mobile settings; target 95+ for Performance, Accessibility, Best Practices and SEO.
- Run \`npx @axe-core/cli\` or the Playwright axe integration and fix every violation.`,
    },
  ],
  starter: `### Folder structure (Phase 2)

\`\`\`text
portfolio/
├── app/
│   ├── layout.tsx          # fonts, theme script, header/footer
│   ├── page.tsx            # home sections
│   ├── projects/[slug]/page.tsx
│   ├── api/contact/route.ts
│   ├── sitemap.ts
│   └── robots.ts
├── components/             # Header, ThemeToggle, ProjectCard, ContactForm
├── content/projects/*.md
├── lib/projects.ts         # read + parse markdown
├── styles/tokens.css
└── e2e/a11y.spec.ts
\`\`\`

### Commands

\`\`\`bash
# Phase 1: just files + any static server
npx serve .
# Phase 2
npx create-next-app@latest portfolio --ts --app --eslint
cd portfolio && npm install gray-matter remark remark-html
npm install -D @playwright/test @axe-core/playwright
npm run dev
\`\`\`

### Libraries

- **gray-matter / remark** — parse front matter and Markdown at build time; zero runtime cost.
- **Playwright + @axe-core/playwright** — automated accessibility checks on every page.
- No CSS framework: hand-writing the layout is the learning goal.`,
  acceptanceCriteria: [
    "The page has one `<h1>`, a logical heading order, landmarks, and a working skip link",
    "Lighthouse (mobile) scores 95+ for Accessibility, Best Practices and SEO, and 90+ for Performance",
    "No horizontal scroll from 320px to 1920px widths; project grid reflows without media queries",
    "Theme toggle persists across reloads and there is no flash of the wrong theme",
    "All animations are disabled when `prefers-reduced-motion: reduce` is set",
    "Each Markdown file in `content/projects` produces a statically generated page; unknown slugs return 404",
    "Contact form rejects invalid emails both in the browser and on the server",
    "axe-core reports zero violations on every page",
  ],
  testing: [
    "Playwright e2e: navigate home → project page → back; theme toggle persists after reload",
    "Playwright + axe: zero accessibility violations on home and every project page",
    "Unit test `lib/projects.ts`: parses front matter, sorts by date, throws on missing required fields",
    "Unit test the contact Route Handler: 201 on valid input, 400 with field errors on invalid input, honeypot rejected",
    "Visual check at 320px, 768px, 1280px in DevTools device mode",
  ],
  architecture: `Content lives in Markdown, is parsed at **build time**, and becomes static HTML.

\`\`\`text
 content/projects/*.md ──▶ lib/projects.ts (gray-matter + remark)
                                   │  build time
                                   ▼
          generateStaticParams ──▶ /projects/[slug]  (static HTML)
          app/page.tsx         ──▶ /                 (static HTML)
                                   │
 Browser ── ContactForm ──POST──▶ /api/contact (Route Handler) ──▶ data/messages.json (dev only)
\`\`\`

| Layer | Runs when | Notes |
|---|---|---|
| Markdown parsing | build | no runtime cost |
| Theme script | first paint | inline, tiny, prevents flash |
| Contact handler | request | omitted for pure static export |`,
  challenges: [
    "Add a blog section with tags, reading time and an RSS feed generated at build time",
    "Generate dynamic Open Graph images per project with `next/og`",
    "Add view transitions between the home page and project pages",
    "Internationalise the site (two languages) with locale-prefixed routes",
    "Set up a GitHub Actions workflow that runs Playwright + Lighthouse CI on every pull request",
  ],
  estimatedHours: 14,
};

export default personalPortfolio;
