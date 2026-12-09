import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "anatomy-of-an-html-document",
  title: "Anatomy of an HTML Document: Doctype, Head, Body and the DOM",
  level: "beginner",
  minutes: 30,
  summary: "Learn the required skeleton of every HTML page and how the browser's parser turns that text into a DOM tree, fixing your mistakes along the way.",
  objectives: [
    "Write a complete, valid HTML document skeleton from memory",
    "Explain what the doctype does and how quirks mode differs from standards mode",
    "Decide what belongs in <head> and what belongs in <body>",
    "Describe how the HTML parser tokenises markup and builds the DOM tree",
    "Explain why the DOM you see in DevTools can differ from your source code",
  ],
  keyConcepts: ["<!DOCTYPE html>", "Standards vs quirks mode", "<html lang>", "<head> metadata", "<meta charset>", "Tokenizer", "Tree construction", "Implied elements", "DOM tree"],

  what: `An **HTML document** is a text file that describes the structure of a web page using **elements** written as tags. Every modern page follows the same skeleton:

1. A **doctype** (\`<!DOCTYPE html>\`) that tells the browser to use modern standards mode.
2. A root \`<html>\` element, normally with a \`lang\` attribute.
3. A \`<head>\` holding **metadata**: character encoding, title, viewport, links to stylesheets, scripts and SEO tags. Nothing in it is rendered as page content.
4. A \`<body>\` holding the **content** people see and interact with.

When the browser downloads this text, its **HTML parser** converts it into the **Document Object Model (DOM)**: a tree of node objects that CSS styles, JavaScript manipulates and assistive technologies read.`,

  why: `The skeleton is short, but each part prevents a real class of production bugs:

- Without the doctype, browsers fall back to **quirks mode**, emulating 1990s rendering bugs. Layouts that look right in one place break elsewhere (box sizing, table font sizes, percentage heights).
- Without \`<meta charset="utf-8">\` early in the head, characters such as \`é\`, \`€\` or emoji can render as garbage (mojibake), and the browser may need to re-parse the page.
- Without \`lang\`, screen readers may pronounce your content with the wrong voice, and translation tools and hyphenation behave poorly.
- Understanding that the browser **builds a DOM from your text, repairing errors as it goes** explains why invalid markup "works" in one case and silently produces a different structure in another, which then breaks CSS selectors and JavaScript.`,

  how: `The browser processes an HTML response in stages:

1. **Bytes → characters.** The encoding is determined (BOM, HTTP \`Content-Type\` header, or \`<meta charset>\` within the first 1024 bytes) and bytes are decoded into characters.
2. **Tokenisation.** A state machine reads characters and emits **tokens**: DOCTYPE, start tag (with attributes), end tag, comment, character data.
3. **Tree construction.** Each token is processed according to the current **insertion mode** ("in head", "in body", "in table" …). Start tags create element nodes and push them onto a **stack of open elements**; end tags pop them. Text becomes text nodes attached to the current node.
4. **Error recovery.** HTML has no "invalid document, stop" mode. The spec defines exactly how to handle every mistake: missing \`<html>\`, \`<head>\` and \`<body>\` are created automatically, unclosed \`<p>\` elements are closed implicitly, misnested formatting tags are repaired.
5. **Result.** The finished tree is the DOM. It is exposed to JavaScript as \`document\`, combined with CSS to create the render tree, and mapped to the accessibility tree.

Because every browser implements the same WHATWG parsing algorithm, the same broken markup produces the same DOM everywhere, but that DOM may not be what you intended.`,

  subtopics: [
    {
      title: "The doctype: standards mode vs quirks mode",
      body: `\`<!DOCTYPE html>\` is not an element and not a version number. It exists only to switch the browser into **no-quirks (standards) mode**. Older doctypes such as HTML 4.01 Transitional can trigger **limited-quirks** mode, and a missing doctype triggers **quirks mode**.

In quirks mode browsers emulate legacy behaviour, for example: percentage heights resolve differently, table cells do not inherit font size, and some CSS rules (like the box model of certain form controls) differ. You can check the mode in the console with \`document.compatMode\`: \`"CSS1Compat"\` means standards mode, \`"BackCompat"\` means quirks mode.

> [!TIP]
> The doctype is case-insensitive and must be the very first thing in the file (only whitespace, comments or a BOM may come before it).`,
    },
    {
      title: "What goes in <head> vs <body>",
      body: `The \`<head>\` contains **metadata content** only: \`<title>\` (required in a valid document), \`<meta>\`, \`<link>\`, \`<style>\`, \`<script>\`, \`<base>\` and \`<noscript>\`. None of it is rendered as page content; it configures the document.

The \`<body>\` contains **flow content**: headings, paragraphs, landmarks, forms, images and so on.

If you put a visible element such as \`<div>\` or a text node inside \`<head>\`, the parser **closes the head early** and starts the body at that point. Any \`<meta>\` or \`<link>\` tags after it end up inside \`<body>\`. Most still work, but some (like \`<meta charset>\`) only take effect early in the document, so the order matters.`,
      code: {
        language: "html",
        code: `<head>
  <meta charset="utf-8">
  <title>Shop</title>
  <div>Oops</div>          <!-- head closes here, body starts -->
  <link rel="stylesheet" href="app.css"> <!-- ends up in <body> -->
</head>`,
      },
    },
    {
      title: "Character encoding and the viewport meta tag",
      body: `\`<meta charset="utf-8">\` must appear **within the first 1024 bytes** of the document so the parser can find it in its pre-scan. UTF-8 is the only encoding you should use for new content; the WHATWG Encoding Standard requires it for new formats.

\`<meta name="viewport" content="width=device-width, initial-scale=1">\` tells mobile browsers to use the device width as the layout viewport instead of pretending to be a ~980px desktop screen. Without it, responsive CSS media queries do not behave as expected on phones. The full set of meta tags is covered in the SEO and Meta Tags lesson.`,
    },
    {
      title: "Tokenisation, the stack of open elements and implied tags",
      body: `The parser keeps a **stack of open elements**. Whenever it sees a start tag, it creates an element, appends it to the current node (the top of the stack) and pushes it. Whenever it sees a matching end tag, it pops elements until that element is removed.

Some tags are **implied**. If text appears before any \`<body>\`, the parser creates \`<html>\`, \`<head>\` and \`<body>\` for you. A \`<tr>\` placed directly inside \`<table>\` causes an implied \`<tbody>\`. A \`<p>\` start tag while another \`<p>\` is open closes the first one. These rules are why a minimal file containing only \`<p>Hi\` still produces a full document tree.`,
    },
    {
      title: "Source HTML vs the live DOM",
      body: `"View source" shows the **bytes the server sent**. The DevTools **Elements panel shows the live DOM**: the parser's repaired tree plus any changes JavaScript has made since. When debugging a selector that "should match", always inspect the DOM, not the source.

The \`lang\` attribute on \`<html>\` (for example \`lang="en"\` or \`lang="pt-BR"\`) is inherited by every descendant. Override it on individual elements for passages in another language (\`<span lang="fr">bonjour</span>\`) so screen readers switch pronunciation.`,
    },
  ],

  syntax: {
    body: "The minimal valid, production-ready skeleton. Everything else on a page lives inside `<head>` or `<body>`.",
    code: {
      language: "html",
      filename: "index.html",
      code: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Page title shown in the tab and search results</title>
    <link rel="stylesheet" href="/styles.css">
    <script src="/app.js" defer></script>
  </head>
  <body>
    <h1>Visible content starts here</h1>
  </body>
</html>`,
    },
  },

  examples: [
    {
      id: "minimal-document",
      title: "The smallest useful document",
      level: "basic",
      language: "html",
      code: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Hello</title>
</head>
<body>
  <p>Hello, world!</p>
</body>
</html>`,
      explanation: "This renders a single paragraph. The tab shows \"Hello\". `document.compatMode` is `\"CSS1Compat\"` (standards mode) because of the doctype. Removing the doctype would still show the paragraph, but the page would silently switch to quirks mode.",
    },
    {
      id: "implied-elements",
      title: "The parser fills in missing elements",
      level: "intermediate",
      language: "html",
      code: `<!DOCTYPE html>
<title>Implied</title>
<p>First paragraph
<p>Second paragraph
<table><tr><td>Cell</td></tr></table>`,
      explanation: "There is no `<html>`, `<head>`, `<body>` or `</p>`, yet the resulting DOM is `html > head > title` and `html > body > p, p, table > tbody > tr > td`. The second `<p>` start tag implicitly closes the first, and `<tbody>` is inserted because a `<tr>` cannot be a direct child of `<table>` in the DOM. A CSS selector like `table > tr` therefore never matches; use `table tr` or `tbody > tr`.",
    },
    {
      id: "token-tree-builder",
      title: "Modelling tree construction with a stack",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Simplified tokens, as a tokenizer would emit them.
const tokens = [
  { type: "start", name: "html" },
  { type: "start", name: "body" },
  { type: "start", name: "h1" },
  { type: "text", value: "Title" },
  { type: "end", name: "h1" },
  { type: "start", name: "p" },
  { type: "text", value: "Hi" },
  { type: "end", name: "p" },
  { type: "end", name: "body" },
  { type: "end", name: "html" },
];

const root = { name: "#document", children: [] };
const stack = [root];

for (const token of tokens) {
  const current = stack[stack.length - 1];
  if (token.type === "start") {
    const el = { name: token.name, children: [] };
    current.children.push(el);
    stack.push(el);              // new element becomes the current node
  } else if (token.type === "end") {
    stack.pop();                 // close the current element
  } else {
    current.children.push({ name: "#text", value: token.value });
  }
}

function print(node, depth = 0) {
  const label = node.name === "#text" ? '"' + node.value + '"' : node.name;
  console.log("  ".repeat(depth) + label);
  for (const child of node.children ?? []) print(child, depth + 1);
}
print(root);`,
      expectedOutput: `#document
  html
    body
      h1
        "Title"
      p
        "Hi"`,
      explanation: "This is the core idea of the WHATWG tree-construction stage: the **current node** is the top of a stack of open elements. Start tags append and push, end tags pop, text attaches to the current node. Real parsers add insertion modes and error-recovery rules on top of this loop.",
    },
    {
      id: "auto-close-p",
      title: "Implicitly closing <p> when a block starts",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// The spec closes an open <p> when certain block-level start tags appear.
const closesP = new Set(["p", "div", "ul", "ol", "h1", "h2", "table", "section"]);

function build(tokens) {
  const root = { name: "body", children: [] };
  const stack = [root];
  for (const t of tokens) {
    if (t.type === "start") {
      if (closesP.has(t.name) && stack.some((el) => el.name === "p")) {
        while (stack[stack.length - 1].name !== "p") stack.pop();
        stack.pop(); // implicit </p>
      }
      const el = { name: t.name, children: [] };
      stack[stack.length - 1].children.push(el);
      stack.push(el);
    } else if (t.type === "end") {
      const i = stack.map((e) => e.name).lastIndexOf(t.name);
      if (i > 0) stack.length = i; // pop up to and including the match
      // an end tag with no open match is ignored (parse error, no crash)
    }
  }
  return root;
}

const tree = build([
  { type: "start", name: "p" },
  { type: "start", name: "div" }, // <p><div>...</div></p>
  { type: "end", name: "div" },
  { type: "end", name: "p" },     // stray </p>
]);
const shape = (n) => n.name + (n.children.length ? "(" + n.children.map(shape).join(",") + ")" : "");
console.log(shape(tree));`,
      expectedOutput: `body(p,div)`,
      explanation: "Authors often write `<p><div>…</div></p>`, expecting the div inside the paragraph. A `<p>` can only contain phrasing content, so the parser closes the paragraph when it sees `<div>`. The div becomes a **sibling**. In a real browser the stray `</p>` then creates an extra empty `<p>` element (`body(p, div, p)`); this model simply ignores it. Either way, `p div` selectors stop matching.",
    },
    {
      id: "real-world-skeleton",
      title: "Real-world: a production head",
      level: "real-world",
      language: "html",
      code: `<!DOCTYPE html>
<html lang="en-GB">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Order history · Acme Store</title>
  <meta name="description" content="View and track your Acme orders.">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/css/app.css">
  <script type="module" src="/js/app.js"></script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header>…</header>
  <main id="main">…</main>
  <footer>…</footer>
</body>
</html>`,
      explanation: "Charset first (so it is found in the first 1024 bytes), then viewport and title, then resource hints and the stylesheet. The module script is deferred by default, so it does not block parsing. The body opens with a skip link and landmarks, covered in the Semantic HTML and Accessibility modules.",
    },
  ],

  visualization: {
    id: "html-dom-tree",
    caption: "Edit the markup and watch the DOM tree update. Try removing `</p>` tags, putting a `<div>` inside a `<p>` or a `<tr>` directly inside `<table>`, and notice which nodes the parser inserts or moves.",
  },

  internals: `### Encoding sniffing

Before tokenising, the browser determines the encoding in priority order: a byte-order mark, the HTTP \`Content-Type\` charset, then a **pre-scan** of the first 1024 bytes for \`<meta charset>\`. If the meta tag is found later during real parsing and disagrees, the browser may have to **restart parsing** with the new encoding, which is slow and can re-run work.

### The tokenizer state machine

The tokenizer has around 80 states (data, tag open, tag name, attribute name, attribute value (double-quoted) …). Each input character moves it to another state and may emit a token. This is why \`<\` inside text is usually harmless (\`a < b\` stays text) but \`<b\` starts a tag.

### Tree construction and insertion modes

The tree builder's **insertion mode** (initial, before html, in head, in body, in table, in select …) decides what a token means. A \`<td>\` token in "in body" mode is ignored, but in "in row" mode it creates a cell. Special algorithms handle hard cases:

- The **adoption agency algorithm** fixes misnested formatting tags like \`<b><i>x</b></i>\`.
- **Foster parenting** moves stray content inside \`<table>\` (for example text not inside a cell) to just *before* the table.

### Speculative parsing

While the main parser is blocked by a synchronous script, a **preload scanner** reads ahead in the raw markup to discover images, stylesheets and scripts and starts downloading them. This is covered in the Browser Rendering module.

> [!NOTE]
> Before HTML5 (around 2008–2014), every browser recovered from errors differently. The WHATWG HTML parsing algorithm made error handling deterministic and interoperable, which is why "invalid but consistent" pages exist today.`,

  mistakes: [
    {
      title: "Leaving out the doctype",
      explanation: "Without a doctype the page renders in quirks mode. Layouts may look fine at first, then break in subtle ways (percentage heights, table text sizes). Always start with `<!DOCTYPE html>`.",
      wrong: { language: "html", code: `<html>\n<head><title>Shop</title></head>\n<body>…</body>\n</html>` },
      right: { language: "html", code: `<!DOCTYPE html>\n<html lang="en">\n<head><meta charset="utf-8"><title>Shop</title></head>\n<body>…</body>\n</html>` },
    },
    {
      title: "Declaring the charset too late",
      explanation: "`<meta charset>` must be inside the first 1024 bytes. Long comments, inline scripts or many tags before it can push it out of the pre-scan window, causing mojibake or a re-parse.",
      wrong: { language: "html", code: `<head>\n  <title>Café</title>\n  <style>/* 2 KB of critical CSS */</style>\n  <meta charset="utf-8">\n</head>` },
      right: { language: "html", code: `<head>\n  <meta charset="utf-8">\n  <title>Café</title>\n  <style>/* critical CSS */</style>\n</head>` },
    },
    {
      title: "Writing CSS or JS against the source instead of the DOM",
      explanation: "Selectors and scripts operate on the parsed DOM. Implied `<tbody>`, auto-closed `<p>` and foster-parented nodes mean the tree may differ from what you typed. Inspect the Elements panel, not View Source.",
      wrong: { language: "css", code: `/* never matches: browsers insert <tbody> */\ntable > tr { background: #eee; }` },
      right: { language: "css", code: `table > tbody > tr,\ntable tr { background: #eee; }` },
    },
    {
      title: "Forgetting the lang attribute",
      explanation: "Screen readers use `lang` to pick pronunciation rules; browsers use it for hyphenation, quotes and translation prompts. Set it on `<html>` and override it for foreign-language passages.",
      wrong: { language: "html", code: `<html>` },
      right: { language: "html", code: `<html lang="en">` },
    },
  ],

  bestPractices: [
    "Start every page with `<!DOCTYPE html>`, `<html lang=\"…\">`, `<meta charset=\"utf-8\">` (first in head) and a viewport meta tag.",
    "Give every page a unique, descriptive `<title>`: it is the tab label, the bookmark name, the search-result headline and the first thing a screen reader announces.",
    "Keep only metadata in `<head>`; any visible element there silently ends the head early.",
    "Validate markup with the W3C Nu HTML Checker (validator.w3.org/nu) in CI or before release: browsers will not tell you about parse errors.",
    "Debug structure in the DevTools Elements panel (the live DOM), not in View Source.",
    "Serve HTML as UTF-8 and also set `Content-Type: text/html; charset=utf-8` on the server for belt-and-braces encoding.",
  ],

  interview: [
    {
      question: "What does <!DOCTYPE html> do?",
      answer: "It switches the browser into no-quirks (standards) mode. It is not an element and carries no version number. Without it the browser uses quirks mode, emulating legacy rendering bugs for backwards compatibility with pre-standards pages. `document.compatMode` reports `CSS1Compat` in standards mode and `BackCompat` in quirks mode.",
      level: "beginner",
    },
    {
      question: "How does the browser turn HTML into the DOM?",
      answer: "It decodes bytes into characters (determining the encoding), tokenises them with a state machine into start tags, end tags, text, comments and doctype tokens, then a tree builder processes those tokens according to the current insertion mode, using a stack of open elements to decide where each node goes. The spec defines recovery for every error, so the result is always a DOM tree, even from broken markup.",
      level: "intermediate",
    },
    {
      question: "Why might `document.querySelector('table > tr')` return null even though your HTML has a <tr> directly inside <table>?",
      answer: "The parser inserts an implied `<tbody>` between `<table>` and `<tr>`. The DOM structure is `table > tbody > tr`, so the child combinator does not match. Use `table tr` or include `tbody`.",
      level: "intermediate",
    },
    {
      question: "Why should `<meta charset>` come first in the head?",
      answer: "Browsers pre-scan only the first 1024 bytes for an encoding declaration before parsing. If it appears later the browser might guess wrongly, render mojibake, or have to restart parsing once it finds the declaration, which costs time.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "max-depth",
      title: "Measure DOM depth from a token stream",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `maxDepth(tokens)` that receives an array of tokens like `{ type: \"start\", name: \"div\" }`, `{ type: \"end\", name: \"div\" }` or `{ type: \"text\", value: \"…\" }` and returns the **deepest nesting level of elements**, where a top-level element has depth 1. Text tokens do not add depth. Assume tags are correctly nested. Deeply nested DOMs are a real performance concern: Lighthouse warns when depth exceeds 32.",
      requirements: ["Return 0 for an empty token list", "Only start tags increase depth", "End tags decrease depth"],
      input: `maxDepth([{type:"start",name:"html"},{type:"start",name:"body"},{type:"end",name:"body"},{type:"end",name:"html"}])`,
      expectedOutput: "2",
      starter: `function maxDepth(tokens) {
  // Track the current depth like a stack of open elements.
  return 0;
}
`,
      hints: [
        "Keep a counter for the current depth and another for the maximum seen.",
        "Increment on `start`, update the maximum, decrement on `end`.",
      ],
      tests: [
        { description: "html > body is depth 2", call: `maxDepth([{type:"start",name:"html"},{type:"start",name:"body"},{type:"end",name:"body"},{type:"end",name:"html"}])`, expected: 2 },
        { description: "empty list is 0", call: "maxDepth([])", expected: 0 },
        { description: "siblings do not add depth", call: `maxDepth([{type:"start",name:"ul"},{type:"start",name:"li"},{type:"end",name:"li"},{type:"start",name:"li"},{type:"text",value:"x"},{type:"end",name:"li"},{type:"end",name:"ul"}])`, expected: 2 },
        { description: "text alone is depth 0", call: `maxDepth([{type:"text",value:"hi"}])`, expected: 0 },
        { description: "deep nesting of 40 divs", call: `maxDepth([...Array(40).fill({type:"start",name:"div"}), ...Array(40).fill({type:"end",name:"div"})])`, expected: 40, hidden: true },
      ],
      solution: `function maxDepth(tokens) {
  let depth = 0;
  let max = 0;
  for (const token of tokens) {
    if (token.type === "start") {
      depth++;
      if (depth > max) max = depth;
    } else if (token.type === "end") {
      depth--;
    }
  }
  return max;
}`,
      explanation: "The depth counter mirrors the size of the parser's stack of open elements: start tags push, end tags pop. The maximum stack size during the walk is the maximum DOM depth.",
    },
    {
      kind: "code",
      id: "implied-tbody",
      title: "Insert the implied <tbody>",
      difficulty: "medium",
      language: "javascript",
      prompt: "Browsers wrap `<tr>` elements that appear directly inside `<table>` in an implied `<tbody>`. Write `fixTable(table)` that takes a plain object `{ name: \"table\", children: [...] }` (children are objects with a `name` and optional `children`) and returns a **new** table object where every run of consecutive direct `tr` children is wrapped in a `{ name: \"tbody\", children: [...] }`. Leave `caption`, `thead`, `tbody` and `tfoot` children untouched and in order.",
      requirements: ["Do not mutate the input", "Consecutive `tr` children share one `tbody`", "Non-`tr` children end the current run"],
      starter: `function fixTable(table) {
  return table;
}
`,
      hints: [
        "Loop over `table.children` and keep a reference to the 'current implied tbody', or null.",
        "When you see a `tr`: if there is no current tbody, create one and push it to the output; then push the tr into it. Any other child resets the current tbody to null.",
      ],
      tests: [
        { description: "wraps direct rows", call: `fixTable({name:"table",children:[{name:"tr"},{name:"tr"}]})`, expected: { name: "table", children: [{ name: "tbody", children: [{ name: "tr" }, { name: "tr" }] }] } },
        { description: "keeps caption and thead", call: `fixTable({name:"table",children:[{name:"caption"},{name:"thead"},{name:"tr"}]})`, expected: { name: "table", children: [{ name: "caption" }, { name: "thead" }, { name: "tbody", children: [{ name: "tr" }] }] } },
        { description: "already correct table unchanged", call: `fixTable({name:"table",children:[{name:"tbody",children:[{name:"tr"}]}]})`, expected: { name: "table", children: [{ name: "tbody", children: [{ name: "tr" }] }] } },
        { description: "input is not mutated", call: `(() => { const t = {name:"table",children:[{name:"tr"}]}; fixTable(t); return t.children[0].name; })()`, expected: "tr" },
        { description: "separate runs get separate tbody", call: `fixTable({name:"table",children:[{name:"tr"},{name:"tfoot"},{name:"tr"}]}).children.map(c => c.name)`, expected: ["tbody", "tfoot", "tbody"], hidden: true },
      ],
      solution: `function fixTable(table) {
  const children = [];
  let implied = null;
  for (const child of table.children) {
    if (child.name === "tr") {
      if (!implied) {
        implied = { name: "tbody", children: [] };
        children.push(implied);
      }
      implied.children.push(child);
    } else {
      implied = null;
      children.push(child);
    }
  }
  return { ...table, children };
}`,
      explanation: "This mirrors the \"in table\" insertion mode: a `tr` token arriving while the current node is `table` triggers \"insert a tbody, then reprocess the token\". Subsequent rows go into the same tbody until something else closes it. Returning a new object keeps the function pure.",
    },
    {
      kind: "self-check",
      id: "write-skeleton",
      title: "Write a production-ready skeleton",
      difficulty: "easy",
      language: "html",
      prompt: "From memory, write a complete HTML document for a French-language blog post titled \"Recette de crêpes\". It needs a stylesheet `/css/blog.css`, a deferred script `/js/blog.js`, and a body with one `<h1>`. Then open it in a browser and check `document.compatMode` and `document.characterSet` in the console.",
      requirements: ["Valid doctype and root element with language", "Correct head order", "Deferred script", "Body content"],
      hints: ["Remember what must be in the first 1024 bytes.", "The language code for French is `fr`."],
      checklist: [
        "First line is `<!DOCTYPE html>`",
        "`<html lang=\"fr\">`",
        "`<meta charset=\"utf-8\">` is the first element in `<head>`",
        "A viewport meta tag with `width=device-width, initial-scale=1`",
        "A `<title>` containing the post title (the ê renders correctly)",
        "`<script src=\"/js/blog.js\" defer>` (or `type=\"module\"`) in the head",
        "Console shows `CSS1Compat` and `UTF-8`",
      ],
      solution: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Recette de crêpes</title>
  <link rel="stylesheet" href="/css/blog.css">
  <script src="/js/blog.js" defer></script>
</head>
<body>
  <h1>Recette de crêpes</h1>
</body>
</html>`,
      explanation: "The doctype selects standards mode, `lang=\"fr\"` drives pronunciation and hyphenation, the early charset guarantees the `ê` decodes correctly, and `defer` lets the parser continue while the script downloads.",
    },
  ],

  quiz: [
    {
      id: "q-doctype-purpose",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the purpose of `<!DOCTYPE html>`?",
      options: ["It declares the HTML version as 5", "It switches the browser into standards (no-quirks) mode", "It is the root element of the DOM", "It loads the HTML specification"],
      answer: 1,
      optionNotes: ["There is no version number; HTML is a living standard.", null, "The doctype is a separate DocumentType node, not an element; `<html>` is the root element.", "Nothing is loaded."],
      explanation: "The doctype's only job today is to trigger standards mode. Missing or legacy doctypes can trigger quirks or limited-quirks mode.",
    },
    {
      id: "q-implied-dom",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What DOM does the browser build for this markup?",
      code: { language: "html", code: `<!DOCTYPE html>\n<p>One<div>Two</div>` },
      options: [
        "html > body > p > div",
        "html > head + body > (p, div)",
        "body > p, div (no html element)",
        "A parse error page is shown",
      ],
      answer: 1,
      optionNotes: ["A `<div>` start tag closes an open `<p>`, so the div cannot be inside it.", null, "`<html>` is always created.", "HTML parsers never stop on errors."],
      explanation: "The parser creates `html`, an empty `head` and `body`. The `<div>` start tag implicitly closes the open paragraph, so `p` and `div` become siblings inside `body`.",
    },
    {
      id: "q-head-contents",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which elements are valid inside `<head>`? (Select all that apply)",
      options: ["<title>", "<meta>", "<link>", "<h1>", "<script>"],
      answers: [0, 1, 2, 4],
      optionNotes: [null, null, null, "Headings are flow content; a `<h1>` would end the head and start the body.", null],
      explanation: "The head holds metadata content: title, meta, link, style, script, base, noscript and template. Visible content belongs in the body.",
    },
    {
      id: "q-charset-window",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "`<meta charset>` must appear within the first ___ bytes of the document. (Number only.)",
      accepted: ["1024"],
      explanation: "Browsers pre-scan the first 1024 bytes for an encoding declaration before tokenising.",
    },
    {
      id: "q-source-vs-dom",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "The DevTools Elements panel always shows exactly the HTML the server sent.",
      answer: false,
      explanation: "It shows the live DOM: the parser's repaired tree plus any JavaScript changes. View Source shows what the server sent.",
    },
    {
      id: "q-compat-mode",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A page's `height: 100%` layout behaves differently from a colleague's identical CSS. `document.compatMode` returns `\"BackCompat\"`. What is the most likely cause?",
      options: ["The CSS file failed to load", "The page has no (or a legacy) doctype and is in quirks mode", "The page is not UTF-8", "JavaScript is disabled"],
      answer: 1,
      explanation: "`BackCompat` means quirks mode, which changes how percentage heights and several other rules resolve. Add `<!DOCTYPE html>` as the first line.",
    },
  ],

  recap: [
    "Every page: `<!DOCTYPE html>`, `<html lang>`, `<head>` (metadata), `<body>` (content).",
    "The doctype only switches standards mode on; without it you get quirks mode.",
    "`<meta charset=\"utf-8\">` must be in the first 1024 bytes; put it first in the head.",
    "The parser tokenises text, then builds the DOM with a stack of open elements and insertion modes.",
    "HTML parsing never fails: missing elements are implied and errors are repaired by spec-defined rules.",
    "Debug against the live DOM; it can differ from source (implied `<tbody>`, auto-closed `<p>`).",
  ],

  flashcards: [
    { id: "fc-doctype", kind: "definition", front: "What does `<!DOCTYPE html>` do?", back: "Switches the browser to standards (no-quirks) mode. No version number; not an element." },
    { id: "fc-compat", kind: "syntax", front: "How do you check whether a page is in quirks mode?", back: "`document.compatMode`: `\"CSS1Compat\"` = standards, `\"BackCompat\"` = quirks." },
    { id: "fc-tbody", kind: "mistake", front: "Why does `table > tr` not match?", back: "The parser inserts an implied `<tbody>`, so rows are grandchildren of the table." },
    { id: "fc-stack", kind: "concept", front: "What data structure does the tree builder use to decide where nodes go?", back: "The stack of open elements: start tags push, end tags pop, new nodes attach to the top (current node)." },
    { id: "fc-charset", kind: "concept", front: "Where must `<meta charset>` appear?", back: "Within the first 1024 bytes, ideally as the first child of `<head>`." },
  ],

  references: [
    { label: "MDN: Anatomy of an HTML document", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content/Basic_HTML_syntax" },
    { label: "MDN: Quirks mode and standards mode", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Quirks_mode_and_standards_mode" },
    { label: "WHATWG HTML: Parsing HTML documents", url: "https://html.spec.whatwg.org/multipage/parsing.html" },
    { label: "W3C Nu HTML Checker", url: "https://validator.w3.org/nu/" },
  ],
};

export default lesson;
