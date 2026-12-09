import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "landmarks-and-sectioning",
  title: "Page Structure with Landmarks, Sections and Headings",
  level: "beginner",
  minutes: 30,
  summary: "Replace div soup with header, nav, main, article, section, aside, footer and search, and build a heading hierarchy that screen-reader users can navigate.",
  objectives: [
    "Choose between header, nav, main, article, section, aside, footer, search and div",
    "Explain how sectioning elements map to ARIA landmark roles",
    "Build a logical heading hierarchy without skipped levels",
    "Explain why the HTML5 outline algorithm must not be relied on",
  ],
  keyConcepts: ["Semantic HTML", "Landmarks", "Implicit ARIA roles", "<main>", "<article> vs <section>", "Heading hierarchy", "Outline algorithm (removed)", "Div soup"],

  what: `**Semantic HTML** means choosing elements for what content *is*, not for how it looks. A navigation menu is a \`<nav>\`, the main content is \`<main>\`, a blog post is an \`<article>\`.

The structural elements are:

- \`<header>\`: introductory content for the page or a section (logo, title, intro).
- \`<nav>\`: a block of major navigation links.
- \`<main>\`: the dominant, unique content of the page (one visible per page).
- \`<article>\`: a self-contained composition that would make sense on its own (post, product card, comment).
- \`<section>\`: a thematic grouping of content, normally with a heading.
- \`<aside>\`: content tangentially related to its surroundings (sidebar, pull quote).
- \`<footer>\`: footer for the page or a section (copyright, author, related links).
- \`<search>\`: a container for search or filtering controls (added to HTML in 2023).

Browsers expose many of these as **landmarks** that assistive technology lets users jump between.`,

  why: `A page built from \`<div class="header">\` and \`<div class="nav">\` looks the same but *means* nothing to software:

- **Screen-reader users** navigate by landmarks and headings. Research by WebAIM consistently finds that most screen-reader users navigate long pages by headings first. Without them, the only option is to listen to the whole page.
- **Search engines** and reader modes use semantics to find the primary content and ignore chrome like navigation and footers.
- **Developers** read semantic markup faster; \`<nav>\` says more than \`<div class="wrapper-2">\`.
- **Built-in behaviour** comes for free: a skip link can target \`<main>\`, browser reader mode extracts \`<article>\`.

Semantic structure is also the cheapest accessibility win: it costs nothing extra to write.`,

  how: `Each element has an **implicit ARIA role** defined by the HTML Accessibility API Mappings (HTML-AAM) spec. The browser builds an **accessibility tree** from the DOM and exposes these roles to assistive technology through platform APIs (UIA on Windows, AX API on macOS, AT-SPI on Linux).

| Element | Implicit role | Condition |
|---|---|---|
| \`<header>\` | \`banner\` | only when not inside \`article\`, \`aside\`, \`main\`, \`nav\` or \`section\` |
| \`<footer>\` | \`contentinfo\` | same scoping rule as header |
| \`<nav>\` | \`navigation\` | always |
| \`<main>\` | \`main\` | always |
| \`<aside>\` | \`complementary\` | at top level; when nested in sectioning content it should have an accessible name |
| \`<section>\` | \`region\` | **only** if it has an accessible name (e.g. \`aria-labelledby\`) |
| \`<form>\` | \`form\` | only if it has an accessible name |
| \`<search>\` | \`search\` | always |
| \`<article>\` | \`article\` | always (not a landmark, but a navigable structure) |

Headings (\`h1\`–\`h6\`) create a separate navigable structure based **only on their level number**. The nesting of sections does not change a heading's level.`,

  subtopics: [
    {
      title: "article vs section vs div",
      body: `Ask two questions:

1. **Would this make sense on its own if syndicated or shared?** (a blog post, a forum reply, a product tile, a widget) → \`<article>\`.
2. **Is it a thematic group of content with a heading?** (chapters, "Features", "Pricing" tabs on a landing page) → \`<section>\`.
3. **Neither, I just need a styling hook?** → \`<div>\`.

\`<div>\` is not "bad": it is the correct element when there is no meaning to convey. The problem is using \`<div>\` *instead of* an element that does have meaning. Articles can contain sections, and sections can contain articles (a "Latest posts" section containing article cards).`,
    },
    {
      title: "Headings and the outline algorithm myth",
      body: `HTML5 originally specified an **outline algorithm** in which every \`<section>\` reset the heading level, so you could use \`<h1>\` everywhere. **No browser or screen reader ever implemented it**, and it was removed from the WHATWG spec in 2022. A nested \`<h1>\` is still announced as heading level 1.

Rules that work today:

- One \`<h1>\` per page describing its main topic (a widely followed convention).
- Do not skip levels when going deeper (\`h2\` → \`h4\` breaks the structure); jumping back up (\`h4\` → \`h2\`) is fine.
- Choose levels by structure, then style with CSS; never pick \`<h4>\` because it "looks smaller".

> [!WARNING]
> Since 2025 browsers have been removing the UA stylesheet rules that shrank \`<h1>\` inside sections, because they implied the outline algorithm existed. Style your headings explicitly.`,
    },
    {
      title: "Landmark rules: one main, labelled duplicates",
      body: `- Use exactly **one visible \`<main>\`** per page (additional ones must be \`hidden\`), and do not place it inside \`article\`, \`aside\`, \`footer\`, \`header\` or \`nav\`.
- When a landmark type appears more than once (two \`<nav>\` elements), give each an accessible name so users can tell them apart: \`<nav aria-label="Primary">\` and \`<nav aria-label="Breadcrumb">\`. Do not include the role in the label ("Primary navigation navigation").
- Not every group of links is a \`<nav>\`: use it for *major* navigation blocks, not every list of links in a footer.
- All content should live inside some landmark so nothing is "orphaned" for landmark navigation.`,
      code: {
        language: "html",
        code: `<nav aria-label="Primary">…</nav>
<nav aria-label="Breadcrumb">…</nav>`,
      },
    },
    {
      title: "The <search> element",
      body: `\`<search>\` was added to the HTML Standard in 2023 and has been supported in all major engines since then. It represents a part of the page containing search or filtering controls and maps to the \`search\` landmark role, replacing \`<form role="search">\` or \`<div role="search">\`. It does not submit anything by itself; put a \`<form>\` inside it when you need submission. For very old browsers it degrades to an unknown element; the content still works, only the landmark is lost.`,
    },
  ],

  syntax: {
    body: "A typical page skeleton using landmarks and a proper heading hierarchy.",
    code: {
      language: "html",
      code: `<body>
  <header>                       <!-- banner -->
    <a href="/">Acme</a>
    <nav aria-label="Primary">…</nav>    <!-- navigation -->
    <search>                     <!-- search -->
      <form action="/search"><input type="search" name="q" aria-label="Search"></form>
    </search>
  </header>

  <main id="main">               <!-- main -->
    <h1>Blog</h1>
    <article>                    <!-- article -->
      <header><h2>Post title</h2><p>By Ada</p></header>  <!-- not banner -->
      <p>…</p>
      <footer>Tags: html</footer>  <!-- not contentinfo -->
    </article>
  </main>

  <aside aria-labelledby="related">  <!-- complementary -->
    <h2 id="related">Related posts</h2>
  </aside>

  <footer>© 2026 Acme</footer>   <!-- contentinfo -->
</body>`,
    },
  },

  examples: [
    {
      id: "div-soup",
      title: "From div soup to semantic markup",
      level: "basic",
      language: "html",
      code: `<!-- Before: no landmarks, no headings -->
<div class="top"><div class="logo">Acme</div><div class="menu">…</div></div>
<div class="content"><div class="title">Pricing</div>…</div>
<div class="bottom">© Acme</div>

<!-- After: same CSS hooks, real structure -->
<header class="top"><a class="logo" href="/">Acme</a><nav class="menu" aria-label="Primary">…</nav></header>
<main class="content"><h1 class="title">Pricing</h1>…</main>
<footer class="bottom">© Acme</footer>`,
      explanation: "Visually identical: the classes still drive the CSS. But a screen-reader user can now press a key to jump to `main`, list landmarks (banner, navigation, main, contentinfo) and navigate by the `h1`. Search engines can identify the primary content.",
    },
    {
      id: "heading-checker",
      title: "Detecting skipped heading levels",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Heading levels in document order, e.g. from
// [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map(h => +h.tagName[1])
const levels = [1, 2, 3, 2, 4, 2];

let previous = 0;
levels.forEach((level, i) => {
  if (level > previous + 1) {
    console.log("Heading #" + i + ": h" + level + " skips from h" + previous);
  }
  previous = level;
});
console.log("h1 count:", levels.filter((l) => l === 1).length);`,
      expectedOutput: `Heading #4: h4 skips from h2
h1 count: 1`,
      explanation: "Going deeper by more than one level is a skip; going back up any number of levels is fine. This is the same check accessibility linters (axe's `heading-order` rule) perform.",
    },
    {
      id: "implicit-roles",
      title: "Computing implicit landmark roles",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const SECTIONING = ["article", "aside", "main", "nav", "section"];

// node = { tag, ancestors: [tags from root down], name?: accessible name }
function landmarkRole(node) {
  const scoped = node.ancestors.some((a) => SECTIONING.includes(a));
  switch (node.tag) {
    case "header": return scoped ? null : "banner";
    case "footer": return scoped ? null : "contentinfo";
    case "nav": return "navigation";
    case "main": return "main";
    case "search": return "search";
    case "aside": return "complementary";
    case "section":
    case "form": return node.name ? (node.tag === "form" ? "form" : "region") : null;
    default: return null;
  }
}

console.log(landmarkRole({ tag: "header", ancestors: ["body"] }));
console.log(landmarkRole({ tag: "header", ancestors: ["body", "main", "article"] }));
console.log(landmarkRole({ tag: "section", ancestors: ["body", "main"] }));
console.log(landmarkRole({ tag: "section", ancestors: ["body", "main"], name: "Pricing" }));`,
      expectedOutput: `banner
null
null
region`,
      explanation: "A header inside an article introduces that article, not the site, so it is not a banner landmark. A section only becomes a `region` landmark when it is named; otherwise every section would flood the landmark list. This is simplified from HTML-AAM (which also treats unnamed, nested asides as generic).",
    },
    {
      id: "article-list",
      title: "Articles inside a section",
      level: "intermediate",
      language: "html",
      code: `<section aria-labelledby="latest">
  <h2 id="latest">Latest posts</h2>
  <article>
    <h3><a href="/posts/grid">Learning CSS Grid</a></h3>
    <p><time datetime="2026-03-14">14 March 2026</time></p>
  </article>
  <article>
    <h3><a href="/posts/forms">Accessible forms</a></h3>
    <p><time datetime="2026-02-02">2 February 2026</time></p>
  </article>
</section>`,
      explanation: "The section is a named region (\"Latest posts\"); each card is a self-contained article with its own `h3`. Heading levels follow the structure: page `h1`, section `h2`, card `h3`.",
    },
    {
      id: "real-world-layout",
      title: "Real-world: documentation page layout",
      level: "real-world",
      language: "html",
      code: `<body>
  <a class="skip-link" href="#content">Skip to content</a>
  <header>
    <a href="/" aria-label="Acme Docs home"><img src="/logo.svg" alt=""></a>
    <nav aria-label="Primary">…</nav>
    <search><form action="/search"><label>Search docs <input type="search" name="q"></label></form></search>
  </header>
  <nav aria-label="Docs sections">…sidebar table of contents…</nav>
  <main id="content" tabindex="-1">
    <article>
      <h1>Installing the CLI</h1>
      <section aria-labelledby="req"><h2 id="req">Requirements</h2>…</section>
      <section aria-labelledby="steps"><h2 id="steps">Steps</h2>…</section>
    </article>
    <aside aria-label="On this page">…</aside>
  </main>
  <footer>…</footer>
</body>`,
      explanation: "Two navs are distinguished by labels. The skip link jumps keyboard users past repeated navigation to `main` (`tabindex=\"-1\"` makes it reliably focusable as a target). The article holds the page's single `h1`; named sections become regions; the on-this-page aside is labelled.",
    },
  ],

  visualization: {
    id: "html-dom-tree",
    caption: "Paste the documentation layout above and inspect the tree. Notice which `header` and `footer` nodes are page-level (banner/contentinfo) and which are scoped inside the article.",
  },

  internals: `### From DOM to accessibility tree

The browser derives an **accessibility tree** from the DOM and computed styles. Each accessible object has a **role**, a **name**, a **description**, **states** and relationships. Elements with \`display: none\` or \`hidden\` are omitted; plain \`<div>\` and \`<span>\` elements get the \`generic\` role and are often pruned.

### Where implicit roles come from

The HTML-AAM specification maps each element to a platform role. Scoping rules (header/footer inside sectioning content, named sections) are applied while building the tree, which is why moving a \`<header>\` into an \`<article>\` changes how a screen reader announces the page.

### Landmark navigation in practice

- **NVDA / JAWS** (Windows): \`D\` / \`R\` (or \`;\`) jumps between landmarks, \`H\` and \`1\`–\`6\` between headings, and the elements list shows them all.
- **VoiceOver** (macOS): the rotor (\`VO + U\`) lists landmarks and headings.

### History

HTML 4 had no sectioning elements, so authors used \`<div id="header">\`. HTML5 (2008–2014) added them based on the most common class names in a web-wide survey. The outline algorithm that accompanied them never shipped and was removed in 2022; \`<search>\` was added in 2023.`,

  mistakes: [
    {
      title: "Using h1 in every section, expecting the outline algorithm",
      explanation: "The outline algorithm was never implemented. Every `<h1>` is announced as level 1, producing a flat, confusing structure.",
      wrong: { language: "html", code: `<h1>Shop</h1>\n<section><h1>Shoes</h1></section>\n<section><h1>Bags</h1></section>` },
      right: { language: "html", code: `<h1>Shop</h1>\n<section><h2>Shoes</h2></section>\n<section><h2>Bags</h2></section>` },
    },
    {
      title: "Choosing heading levels for their visual size",
      explanation: "Heading levels describe structure. If an `h2` should look small, style it with CSS.",
      wrong: { language: "html", code: `<h1>Account</h1>\n<h4>Billing</h4> <!-- skipped h2 and h3 to get small text -->` },
      right: { language: "html", code: `<h1>Account</h1>\n<h2 class="text-sm">Billing</h2>` },
    },
    {
      title: "Multiple unlabeled navs or several mains",
      explanation: "Users hear \"navigation, navigation\" with no way to tell them apart, and multiple visible `main` landmarks make \"skip to main\" ambiguous.",
      wrong: { language: "html", code: `<nav>…</nav>\n<nav>…</nav>\n<main>…</main><main>…</main>` },
      right: { language: "html", code: `<nav aria-label="Primary">…</nav>\n<nav aria-label="Footer">…</nav>\n<main>…</main>` },
    },
    {
      title: "Using section as a generic wrapper",
      explanation: "A `<section>` without a heading or name has no meaning beyond a `div`. If you only need a styling wrapper, use `<div>`.",
      wrong: { language: "html", code: `<section class="flex-row"><button>A</button><button>B</button></section>` },
      right: { language: "html", code: `<div class="flex-row"><button>A</button><button>B</button></div>` },
    },
  ],

  bestPractices: [
    "Sketch the page as landmarks first (banner, navigation, main, complementary, contentinfo), then fill in content.",
    "Use exactly one visible `<main>` and point a skip link at it.",
    "Use one `h1` per page and never skip levels when going deeper.",
    "Label repeated landmarks with `aria-label` or `aria-labelledby`, without repeating the role name.",
    "Give each `<section>` a heading; if it has none, it is probably a `<div>`.",
    "Verify structure with a screen reader's landmarks/headings list or a browser extension such as the accessibility tree in DevTools.",
  ],

  interview: [
    {
      question: "What is the difference between <article> and <section>?",
      answer: "`<article>` is a self-contained composition that would make sense independently (a post, comment, product card). `<section>` is a thematic grouping within a larger whole, usually with a heading. If neither applies and you only need a hook for styling, use `<div>`.",
      level: "beginner",
    },
    {
      question: "Why shouldn't we rely on the HTML5 document outline algorithm?",
      answer: "No browser or assistive technology ever implemented it; heading levels are always taken from the number in the tag. It was removed from the HTML Standard in 2022. Use explicit `h1`–`h6` levels that reflect the structure.",
      level: "intermediate",
    },
    {
      question: "When does a <header> element become a banner landmark?",
      answer: "Only when it is scoped to the body, i.e. not a descendant of `article`, `aside`, `main`, `nav` or `section`. Inside those it introduces that section and has no landmark role. The same rule applies to `<footer>` and `contentinfo`.",
      level: "intermediate",
    },
    {
      question: "How do semantic elements improve accessibility without any ARIA?",
      answer: "They carry implicit roles in the accessibility tree, so screen readers expose landmarks and headings that users can list and jump to. This replaces ARIA roles like `role=\"navigation\"` and follows the first rule of ARIA: prefer native HTML semantics.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "heading-issues",
      title: "Audit heading structure",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `headingIssues(levels)` that takes an array of heading levels in document order (e.g. `[1, 2, 4]`) and returns an array of issue strings:\n\n- `\"no-h1\"` if there is no level-1 heading;\n- `\"multiple-h1\"` if there is more than one;\n- `\"skip:<index>\"` for every heading that is more than one level deeper than the previous heading (the first heading is compared with level 0).\n\nReturn issues in this order: the h1 issue (if any) first, then skips in document order.",
      requirements: ["Return an empty array for a correct structure", "Jumping back up is not a skip", "First heading deeper than h1 counts as a skip"],
      input: "headingIssues([1, 2, 4, 2])",
      expectedOutput: `[ 'skip:2' ]`,
      starter: `function headingIssues(levels) {
  const issues = [];
  return issues;
}
`,
      hints: [
        "Count the 1s first to decide between `no-h1` and `multiple-h1`.",
        "Keep a `previous` variable starting at 0; a skip is `level > previous + 1`.",
      ],
      tests: [
        { description: "valid structure", call: "headingIssues([1, 2, 3, 2, 3])", expected: [] },
        { description: "one skip", call: "headingIssues([1, 2, 4, 2])", expected: ["skip:2"] },
        { description: "no h1 and starts at h2", call: "headingIssues([2, 3])", expected: ["no-h1", "skip:0"] },
        { description: "multiple h1", call: "headingIssues([1, 2, 1])", expected: ["multiple-h1"] },
        { description: "empty page", call: "headingIssues([])", expected: ["no-h1"], hidden: true },
        { description: "jumping up is allowed", call: "headingIssues([1, 2, 3, 4, 2, 3])", expected: [], hidden: true },
      ],
      solution: `function headingIssues(levels) {
  const issues = [];
  const h1s = levels.filter((l) => l === 1).length;
  if (h1s === 0) issues.push("no-h1");
  if (h1s > 1) issues.push("multiple-h1");
  let previous = 0;
  levels.forEach((level, i) => {
    if (level > previous + 1) issues.push("skip:" + i);
    previous = level;
  });
  return issues;
}`,
      explanation: "Screen readers build heading navigation from the levels alone, so the check only needs the flat list. The `previous + 1` rule encodes \"go deeper one level at a time\"; returning to a shallower level starts a new branch and is always allowed.",
    },
    {
      kind: "code",
      id: "landmark-list",
      title: "List the landmarks a screen reader would show",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `landmarks(tree)` that walks a simplified DOM tree (`{ tag, label?, children? }`) depth-first, in document order, and returns an array of strings for every landmark, formatted as `\"role\"` or `\"role: label\"`. Rules: `header` → `banner` and `footer` → `contentinfo` only when no ancestor is `article`, `aside`, `main`, `nav` or `section`; `nav` → `navigation`; `main` → `main`; `aside` → `complementary`; `search` → `search`; `section` → `region` and `form` → `form` only when they have a `label`. Other tags are not landmarks but their children are still visited.",
      requirements: ["Depth-first, document order", "Apply the header/footer scoping rule", "Unlabelled section/form are not landmarks"],
      starter: `function landmarks(tree) {
  return [];
}
`,
      hints: [
        "Write a recursive `visit(node, ancestors)` that passes the list of ancestor tags down.",
        "Compute the role for the current node first, push it (with `: label` when present), then visit children with `[...ancestors, node.tag]`.",
      ],
      tests: [
        {
          description: "basic page",
          call: `landmarks({ tag: "body", children: [{ tag: "header" }, { tag: "main", children: [{ tag: "article", children: [{ tag: "header" }] }] }, { tag: "footer" }] })`,
          expected: ["banner", "main", "contentinfo"],
        },
        {
          description: "labelled navs",
          call: `landmarks({ tag: "body", children: [{ tag: "nav", label: "Primary" }, { tag: "nav", label: "Breadcrumb" }] })`,
          expected: ["navigation: Primary", "navigation: Breadcrumb"],
        },
        {
          description: "section and form need labels",
          call: `landmarks({ tag: "body", children: [{ tag: "section" }, { tag: "section", label: "Pricing" }, { tag: "form" }, { tag: "form", label: "Sign up" }] })`,
          expected: ["region: Pricing", "form: Sign up"],
        },
        {
          description: "nested inside divs still found",
          call: `landmarks({ tag: "body", children: [{ tag: "div", children: [{ tag: "div", children: [{ tag: "search" }] }] }] })`,
          expected: ["search"],
        },
        {
          description: "footer inside aside is not contentinfo",
          call: `landmarks({ tag: "body", children: [{ tag: "aside", label: "Related", children: [{ tag: "footer" }] }, { tag: "footer" }] })`,
          expected: ["complementary: Related", "contentinfo"],
          hidden: true,
        },
      ],
      solution: `const SCOPING = ["article", "aside", "main", "nav", "section"];

function roleFor(node, ancestors) {
  const scoped = ancestors.some((a) => SCOPING.includes(a));
  switch (node.tag) {
    case "header": return scoped ? null : "banner";
    case "footer": return scoped ? null : "contentinfo";
    case "nav": return "navigation";
    case "main": return "main";
    case "aside": return "complementary";
    case "search": return "search";
    case "section": return node.label ? "region" : null;
    case "form": return node.label ? "form" : null;
    default: return null;
  }
}

function landmarks(tree) {
  const result = [];
  function visit(node, ancestors) {
    const role = roleFor(node, ancestors);
    if (role) result.push(node.label ? role + ": " + node.label : role);
    for (const child of node.children ?? []) visit(child, [...ancestors, node.tag]);
  }
  visit(tree, []);
  return result;
}`,
      explanation: "This reproduces what a screen reader's landmarks list shows. The scoping rule is why only the page-level header and footer appear, and the label requirement is why only named sections and forms do. Labels are what let users distinguish the two navigation landmarks.",
    },
    {
      kind: "self-check",
      id: "restructure-page",
      title: "Restructure a news homepage",
      difficulty: "medium",
      language: "html",
      prompt: "A news homepage has: a top bar with logo, a main menu and a search box; a lead story; a \"Most read\" list of 5 linked stories; a sidebar with a weather widget and ads; and a footer with legal links and a secondary menu. Write the semantic skeleton (no CSS), including headings.",
      requirements: ["Use landmarks", "Use correct heading levels", "Label repeated landmarks"],
      hints: ["Which parts are self-contained compositions?", "There are two navigation blocks; how will users distinguish them?"],
      checklist: [
        "Page-level `<header>` contains the logo, a labelled `<nav>` and a `<search>`",
        "Exactly one `<main>`, containing the lead story as an `<article>` with the page's structure starting at `h1`",
        "\"Most read\" is a `<section>` with an `h2` (named via `aria-labelledby`) and an ordered list of links",
        "Sidebar is an `<aside>` with a label; ads are not given headings that pollute navigation",
        "Footer `<nav>` has a different label than the primary nav",
        "No heading levels are skipped",
      ],
      solution: `<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header>
    <a href="/"><img src="/logo.svg" alt="Daily News home"></a>
    <nav aria-label="Main">…</nav>
    <search><form action="/search"><label>Search <input type="search" name="q"></label></form></search>
  </header>
  <main id="main">
    <h1 class="visually-hidden">Daily News: top stories</h1>
    <article>
      <h2><a href="/story/1">Lead story headline</a></h2>
      <p>Summary…</p>
    </article>
    <section aria-labelledby="most-read">
      <h2 id="most-read">Most read</h2>
      <ol>
        <li><a href="/story/2">…</a></li>
        <!-- 4 more -->
      </ol>
    </section>
  </main>
  <aside aria-label="Sidebar">
    <section aria-labelledby="weather"><h2 id="weather">Weather</h2>…</section>
    <div class="ad">…</div>
  </aside>
  <footer>
    <nav aria-label="Footer">…</nav>
    <p><a href="/legal">Legal</a> · © 2026</p>
  </footer>
</body>`,
      explanation: "Landmarks map directly to the regions a visitor perceives. The visually hidden `h1` gives the homepage a top-level heading without changing the design, the lead story and most-read list sit at `h2`, and both navigation blocks are labelled so they can be told apart.",
    },
  ],

  quiz: [
    {
      id: "q-header-scope",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which `<header>` is exposed as a `banner` landmark?",
      options: ["Every header", "A header that is a direct or indirect child of body but not inside article/aside/main/nav/section", "Only a header with role=\"banner\"", "A header inside main"],
      answer: 1,
      optionNotes: ["Headers inside articles introduce the article, not the site.", null, "The role is implicit; no attribute needed.", "Inside main it is scoped and not a banner."],
      explanation: "HTML-AAM scopes header/footer: only those not inside sectioning content or main become banner/contentinfo.",
    },
    {
      id: "q-outline",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Browsers adjust the announced level of an `<h1>` based on how many `<section>` elements it is nested in.",
      answer: false,
      explanation: "The outline algorithm was never implemented and has been removed from the spec. An `<h1>` is always level 1.",
    },
    {
      id: "q-section-region",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You want the \"Pricing\" section of a landing page to appear in the screen-reader landmarks list. What do you need?",
      options: ["`<section class=\"pricing\">`", "`<section aria-labelledby=\"pricing-h\">` with a heading `id=\"pricing-h\"`", "`<div role=\"section\">`", "Nothing, every section is a landmark"],
      answer: 1,
      explanation: "A `<section>` becomes a `region` landmark only when it has an accessible name. `section` is an abstract ARIA role and must not be used.",
    },
    {
      id: "q-skips",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Which heading sequence contains a skipped level?",
      options: ["h1, h2, h3, h2", "h1, h2, h2, h2", "h1, h3, h2", "h1, h2, h3, h1"],
      answer: 2,
      explanation: "h1 → h3 goes two levels deeper at once. Going back up (h3 → h2) is fine.",
    },
    {
      id: "q-two-navs",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are good practices for landmarks? (Select all that apply)",
      options: ["One visible `<main>` per page", "Label two `<nav>` elements differently", "Wrap every list of links in `<nav>`", "Use `aria-label=\"Main navigation navigation\"`", "Keep all content inside some landmark"],
      answers: [0, 1, 4],
      optionNotes: [null, null, "`<nav>` is for major navigation blocks only.", "The role is already announced; don't repeat it in the label.", null],
      explanation: "Unique main, distinguishable labels and no orphaned content make landmark navigation useful.",
    },
    {
      id: "q-search-role",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which HTML element (added in 2023) represents a search landmark without needing `role=\"search\"`? (Element name only.)",
      accepted: ["search", "<search>"],
      explanation: "`<search>` maps to the `search` landmark role.",
    },
  ],

  recap: [
    "Choose elements for meaning: header, nav, main, article, section, aside, footer, search.",
    "Landmarks come from implicit roles; header/footer are banner/contentinfo only at page level.",
    "Sections and forms become landmarks only when named.",
    "One h1 per page, no skipped levels going deeper; style headings with CSS.",
    "The HTML5 outline algorithm never existed in practice and was removed in 2022.",
    "Label repeated landmarks; keep one visible main and link a skip link to it.",
  ],

  flashcards: [
    { id: "fc-article", kind: "concept", front: "When should you use `<article>`?", back: "For self-contained content that makes sense on its own: posts, comments, product cards, widgets." },
    { id: "fc-region", kind: "definition", front: "When is `<section>` a `region` landmark?", back: "Only when it has an accessible name (aria-labelledby / aria-label)." },
    { id: "fc-outline", kind: "mistake", front: "Can you use `<h1>` in every section?", back: "No. The outline algorithm was never implemented; every h1 is level 1." },
    { id: "fc-banner", kind: "interview", front: "Which header is a banner?", back: "One not inside article, aside, main, nav or section." },
    { id: "fc-navs", kind: "syntax", front: "How do you distinguish two navs?", back: "`<nav aria-label=\"Primary\">` and `<nav aria-label=\"Breadcrumb\">`." },
  ],

  references: [
    { label: "MDN: Document and website structure", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content/Structuring_documents" },
    { label: "W3C: HTML Accessibility API Mappings (HTML-AAM)", url: "https://www.w3.org/TR/html-aam-1.0/" },
    { label: "WAI: Landmark regions", url: "https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/" },
    { label: "MDN: <search> element", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/search" },
  ],
};

export default lesson;
