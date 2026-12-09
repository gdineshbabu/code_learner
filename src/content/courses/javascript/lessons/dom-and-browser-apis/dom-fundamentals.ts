import type { Lesson } from "@/types/content";

const domFundamentals: Lesson = {
  slug: "dom-fundamentals",
  title: "DOM Fundamentals: The Tree, Selecting, Creating, Updating and Removing Elements",
  level: "intermediate",
  minutes: 35,
  summary: "Understand the DOM as a live tree of node objects and learn to select, create, update and remove elements safely and efficiently.",
  objectives: [
    "Describe the DOM as a tree of nodes built by the browser from HTML",
    "Select elements with querySelector/querySelectorAll and explain live vs static collections",
    "Create, insert, update and remove elements without introducing XSS vulnerabilities",
    "Batch DOM changes to avoid unnecessary layout (reflow) work",
  ],
  keyConcepts: ["Document Object Model", "Node vs Element", "querySelector", "Live vs static NodeList", "textContent vs innerHTML", "DocumentFragment", "Reflow and repaint"],

  what: `The **Document Object Model (DOM)** is the browser's in-memory representation of a web page. When the browser parses HTML, it builds a **tree of node objects**: the \`document\` at the root, then \`<html>\`, \`<head>\`, \`<body>\` and every element, text run and comment beneath them.

The DOM is also an **API**: a set of objects and methods (\`document.querySelector\`, \`element.append\`, \`node.remove\` …) that JavaScript uses to read and change that tree. When you change the tree, the browser updates what is on screen.

The DOM is not part of the JavaScript language. It is a **host API** defined by the WHATWG DOM standard and provided by browsers; Node.js has no \`document\` unless a library like jsdom emulates one.`,

  why: `Static HTML can only show what the server sent. Almost every interactive feature works by changing the DOM after load:

- Showing validation messages, toasts and modals.
- Rendering a list of search results returned by an API.
- Toggling classes to open a menu or switch to dark mode.

Frameworks such as React, Vue and Svelte ultimately call these same DOM methods. Knowing the raw API lets you debug framework output, write small widgets without a framework, avoid **XSS** bugs caused by \`innerHTML\`, and understand why some updates are slow (layout thrashing).`,

  how: `1. **Parsing builds the tree.** The HTML parser turns tags into \`Element\` nodes, text into \`Text\` nodes and nests them according to the markup (fixing invalid nesting along the way).
2. **Every node is an object** with a prototype chain: an \`<a>\` is an \`HTMLAnchorElement\` → \`HTMLElement\` → \`Element\` → \`Node\` → \`EventTarget\`. That is why every element has \`addEventListener\` (from \`EventTarget\`) and \`appendChild\` (from \`Node\`).
3. **Selection walks the tree.** \`querySelector\` matches a CSS selector against elements in document order (depth-first, pre-order) and returns the first match.
4. **Mutation changes the tree.** Methods like \`append\`, \`replaceWith\` and \`remove\` re-link nodes. The browser marks affected parts of the page as *dirty*.
5. **Rendering catches up later.** Style, layout and paint normally run once per frame, after your JavaScript task finishes, unless you force them early by reading layout values such as \`offsetHeight\`.`,

  subtopics: [
    {
      title: "The DOM tree: nodes, elements and text",
      body: `The tree contains several **node types**: \`Document\` (nodeType 9), \`Element\` (1), \`Text\` (3) and \`Comment\` (8). Whitespace between tags becomes text nodes too, which is why \`childNodes\` often contains surprising \`#text\` entries while \`children\` contains only elements.

Navigation properties come in two flavours: node-level (\`parentNode\`, \`childNodes\`, \`firstChild\`, \`nextSibling\`) and element-only (\`parentElement\`, \`children\`, \`firstElementChild\`, \`nextElementSibling\`). Prefer the element-only versions unless you really need text nodes.`,
      code: {
        language: "html",
        code: `<ul id="list">
  <li>One</li>
  <li>Two</li>
</ul>
<script>
  const list = document.getElementById("list");
  console.log(list.childNodes.length); // 5: text, li, text, li, text
  console.log(list.children.length);   // 2: only the <li> elements
</script>`,
      },
    },
    {
      title: "Selecting elements",
      body: `- \`document.getElementById(id)\`: fastest lookup, one element or \`null\`.
- \`querySelector(selector)\`: first element matching any CSS selector, or \`null\`.
- \`querySelectorAll(selector)\`: a **static** \`NodeList\` snapshot of all matches; supports \`forEach\` and spreading.
- \`getElementsByClassName\` / \`getElementsByTagName\`: **live** \`HTMLCollection\`s that update automatically when the DOM changes.
- \`element.closest(selector)\`: walks **up** from an element to the nearest ancestor (or itself) that matches; essential for event delegation.

Calling these on an element (\`form.querySelector("input")\`) scopes the search to that element's subtree.`,
      code: {
        language: "javascript",
        code: `const form = document.querySelector("#signup");
const inputs = form.querySelectorAll("input[required]"); // static NodeList
inputs.forEach((input) => input.classList.add("is-required"));

const row = document.querySelector("button.delete")?.closest("tr");`,
      },
    },
    {
      title: "Creating and inserting elements",
      body: `\`document.createElement(tag)\` creates a detached element. It is invisible until inserted with \`parent.append(...)\`, \`prepend\`, \`before\`, \`after\`, \`replaceWith\` or the older \`appendChild\` / \`insertBefore\`. \`append\` accepts multiple nodes and plain strings (converted to text nodes, so they are safe).

To insert many nodes, build them inside a **\`DocumentFragment\`** (or a detached parent) and insert once. A fragment is a lightweight container: when appended, its children move into the target and the fragment becomes empty.`,
      code: {
        language: "javascript",
        code: `const fragment = document.createDocumentFragment();
for (const name of ["Ada", "Grace", "Linus"]) {
  const li = document.createElement("li");
  li.textContent = name;       // safe: never parsed as HTML
  fragment.append(li);
}
document.querySelector("#people").append(fragment); // one insertion`,
      },
    },
    {
      title: "Updating content, attributes, classes and styles",
      body: `- **Text:** \`textContent\` sets plain text. \`innerHTML\` parses a string as HTML: convenient but dangerous with untrusted data (Cross-Site Scripting). \`innerText\` is layout-aware (respects CSS visibility) and therefore slower.
- **Attributes vs properties:** \`getAttribute("value")\` reads the original HTML attribute; \`input.value\` reads the current property. They diverge once the user types.
- **Classes:** \`classList.add/remove/toggle/contains\` instead of string manipulation of \`className\`.
- **Data attributes:** \`data-user-id="7"\` is available as \`el.dataset.userId\` (always a string).
- **Styles:** \`el.style.setProperty("--accent", "red")\` for inline styles; prefer toggling classes so styling stays in CSS.`,
    },
    {
      title: "Removing and replacing elements",
      body: `\`element.remove()\` detaches an element from its parent. \`parent.replaceChildren()\` with no arguments clears all children quickly, and \`replaceChildren(...nodes)\` swaps the whole content in one operation. \`el.replaceWith(newEl)\` substitutes a single node.

Removing a node does not destroy it: if JavaScript still references it (in a variable, a Map, or a closure in a listener) it stays in memory. That is a classic source of **detached DOM node leaks** (see the Performance module).`,
    },
  ],

  syntax: {
    body: "The core operations you will use daily:",
    code: {
      language: "javascript",
      code: `// select
const list = document.querySelector("#todo-list");
const items = list.querySelectorAll("li.done");

// create
const li = document.createElement("li");
li.textContent = "Write tests";
li.dataset.id = "42";
li.classList.add("todo");

// insert
list.append(li);             // last child
list.prepend(li);            // first child (moves it)
li.before(document.createElement("hr"));

// update
li.classList.toggle("done");
li.setAttribute("aria-checked", "true");

// remove
li.remove();
list.replaceChildren();      // clear everything`,
    },
  },

  examples: [
    {
      id: "escape-html",
      title: "Why textContent is safe and innerHTML is not",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// What innerHTML would receive if we concatenated user input:
const userName = '<img src=x onerror="alert(document.cookie)">';
const unsafe = "<p>Hello, " + userName + "</p>";
console.log(unsafe);

// textContent treats input as text. The equivalent HTML-escaped markup is:
function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
console.log("<p>Hello, " + escapeHtml(userName) + "</p>");`,
      expectedOutput: `<p>Hello, <img src=x onerror="alert(document.cookie)"></p>
<p>Hello, &lt;img src=x onerror=&quot;alert(document.cookie)&quot;&gt;</p>`,
      explanation: "Assigning the first string to `innerHTML` would create a real `<img>` whose `onerror` handler runs attacker code (XSS). Setting `textContent` stores the characters literally, which is equivalent to inserting the escaped version. Note `&` must be escaped first, otherwise the other entities would be double-escaped.",
    },
    {
      id: "tree-walk",
      title: "How querySelector walks the tree (modelled with plain objects)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A tiny model of a DOM tree. Real nodes have far more properties.
const tree = {
  tag: "body", children: [
    { tag: "header", children: [{ tag: "h1", id: "title", children: [] }] },
    { tag: "main", children: [
      { tag: "p", className: "intro", children: [] },
      { tag: "p", className: "note", children: [] },
    ] },
  ],
};

// Depth-first, pre-order traversal: the same order querySelectorAll uses.
function* walk(node, depth = 0) {
  yield [node, depth];
  for (const child of node.children) yield* walk(child, depth + 1);
}

for (const [node, depth] of walk(tree)) {
  console.log("  ".repeat(depth) + node.tag + (node.className ? "." + node.className : ""));
}

const firstP = [...walk(tree)].map(([n]) => n).find((n) => n.tag === "p");
console.log("first p:", firstP.className);`,
      expectedOutput: `body
  header
    h1
  main
    p.intro
    p.note
first p: intro`,
      explanation: "Document order is a depth-first, pre-order walk: a parent comes before its children, and a subtree is finished before its next sibling. `querySelector` returns the first match in this order, which is why `p.intro` is found before `p.note`. Browsers optimise this heavily (ID maps, class indexes, right-to-left selector matching) but the observable order is the same.",
    },
    {
      id: "live-vs-static",
      title: "Live HTMLCollection vs static NodeList",
      level: "intermediate",
      language: "html",
      code: `<ul id="list"><li class="item">A</li><li class="item">B</li></ul>
<script>
  const list = document.getElementById("list");
  const live = list.getElementsByClassName("item");   // live
  const snapshot = list.querySelectorAll(".item");     // static

  const li = document.createElement("li");
  li.className = "item";
  list.append(li);

  console.log(live.length);     // 3: updates automatically
  console.log(snapshot.length); // 2: snapshot taken at query time
</script>`,
      explanation: "A live collection re-evaluates on access, so looping over it while removing matching elements skips items (the indices shift). A static `NodeList` from `querySelectorAll` never changes, which is usually what you want. Observable result: the console prints `3` then `2`.",
    },
    {
      id: "render-list",
      title: "Real-world: render a list with one DOM write",
      level: "real-world",
      language: "javascript",
      code: `function renderProducts(container, products) {
  const fragment = document.createDocumentFragment();

  for (const product of products) {
    const card = document.createElement("article");
    card.className = "product";
    card.dataset.id = String(product.id);

    const title = document.createElement("h3");
    title.textContent = product.name;          // untrusted: use textContent

    const price = document.createElement("p");
    price.textContent = new Intl.NumberFormat("en-US", {
      style: "currency", currency: "USD",
    }).format(product.price);

    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Add to cart";
    button.dataset.action = "add";

    card.append(title, price, button);
    fragment.append(card);
  }

  container.replaceChildren(fragment); // clear + insert in one operation
}`,
      explanation: "All cards are built off-document, then `replaceChildren` swaps the content in one mutation, so the browser performs at most one style/layout pass. Product names are set via `textContent`, so a product named `<script>` is shown literally. Buttons carry `data-action` so a single delegated click handler on the container can handle them (next lesson).",
    },
  ],

  visualization: {
    id: "html-dom-tree",
    caption: "Expand nodes to see how HTML markup becomes a tree of element and text nodes. Notice that whitespace between tags produces text nodes and that the parser inserts implied elements like `<tbody>`.",
  },

  internals: `### From bytes to tree
The HTML parser is a state machine defined by the HTML standard. It tokenises the byte stream and a *tree builder* inserts nodes, applying error-recovery rules (a stray \`</p>\` creates an empty paragraph, a \`<tr>\` directly in \`<table>\` gets an implied \`<tbody>\`). \`<script>\` tags without \`defer\`/\`async\`/\`type="module"\` pause parsing until they have run.

### Nodes are C++ objects with JavaScript wrappers
In Chrome, DOM nodes live in the rendering engine (Blink) as C++ objects. JavaScript sees lightweight *wrapper* objects created on first access. That boundary crossing is why DOM calls are much slower than plain JavaScript object access, and why batching matters.

### Style, layout, paint
After a mutation, the engine marks style and layout as dirty. Normally it recalculates **once per frame**. Reading a geometry property (\`offsetWidth\`, \`getBoundingClientRect()\`, \`scrollTop\`) forces a **synchronous layout** so the value is accurate. Alternating writes and reads in a loop causes *layout thrashing*: one forced layout per iteration.

> [!NOTE]
> \`DocumentFragment\` is not magic: browsers already defer layout until needed. Its benefit is fewer insertions and mutation records, and a single point where content becomes visible.`,

  mistakes: [
    {
      title: "Using innerHTML with untrusted data",
      explanation: "Any string assigned to `innerHTML` is parsed as markup, so user-controlled data can inject elements with event-handler attributes. Use `textContent`, or build elements with `createElement`. If you truly need HTML from users, sanitise it (DOMPurify, or the Sanitizer API where available).",
      wrong: { language: "javascript", code: `comment.innerHTML = "<b>" + user.name + "</b>: " + user.message;` },
      right: { language: "javascript", code: `const name = document.createElement("b");\nname.textContent = user.name;\ncomment.replaceChildren(name, ": " + user.message); // strings become text nodes` },
    },
    {
      title: "Layout thrashing: interleaving reads and writes",
      explanation: "Reading a layout property after a write forces the browser to compute layout immediately. In a loop this happens on every iteration. Read everything first, then write.",
      wrong: { language: "javascript", code: `for (const box of boxes) {\n  box.style.width = box.offsetWidth + 10 + "px"; // read, write, read, write…\n}` },
      right: { language: "javascript", code: `const widths = boxes.map((box) => box.offsetWidth); // all reads\nboxes.forEach((box, i) => {\n  box.style.width = widths[i] + 10 + "px";         // all writes\n});` },
    },
    {
      title: "Querying before the element exists",
      explanation: "A classic script in `<head>` runs before `<body>` is parsed, so `querySelector` returns `null`. Use `<script defer>` or `type=\"module\"` (deferred by default), or place scripts at the end of `<body>`.",
      wrong: { language: "html", code: `<head><script src="app.js"></script></head> <!-- document.querySelector("#app") is null -->` },
      right: { language: "html", code: `<head><script src="app.js" defer></script></head>` },
    },
  ],

  bestPractices: [
    "Default to `textContent` and `createElement`; treat every `innerHTML` assignment as a security review point.",
    "Batch DOM writes: build content off-document (fragment or detached element) and insert once with `append` or `replaceChildren`.",
    "Separate layout reads from writes, or schedule writes inside `requestAnimationFrame`.",
    "Use `querySelectorAll` (static) when you iterate and mutate; avoid looping over live collections while changing them.",
    "Keep state in JavaScript and render from it, instead of reading state back out of the DOM.",
    "Use `data-*` attributes to connect elements to data, and classes to connect them to styles.",
  ],

  interview: [
    {
      question: "What is the difference between `textContent`, `innerText` and `innerHTML`?",
      answer: "`innerHTML` gets/sets markup and parses strings as HTML (XSS risk). `textContent` gets/sets raw text of all descendant text nodes, including hidden ones, without triggering layout. `innerText` returns the *rendered* text, respecting CSS (hidden elements excluded, line breaks from layout), so reading it forces layout and is slower.",
      level: "beginner",
    },
    {
      question: "What is the difference between a NodeList and an HTMLCollection?",
      answer: "`HTMLCollection` (from `children`, `getElementsByClassName`) contains only elements and is live. `NodeList` can contain any node type; the one from `querySelectorAll` is static, while `childNodes` returns a live `NodeList`. Static `NodeList` has `forEach`; neither is a real array, so use `Array.from` or spread for `map`/`filter`.",
      level: "intermediate",
    },
    {
      question: "What causes layout thrashing and how do you avoid it?",
      answer: "Reading a geometry property (offsetHeight, getBoundingClientRect) after a style/DOM write forces a synchronous layout. Doing that repeatedly in a loop causes many layouts per frame. Fix by batching reads before writes, caching measurements, or deferring writes to `requestAnimationFrame`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "escape-html-ex",
      title: "Implement escapeHtml",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `escapeHtml(text)` that converts `&`, `<`, `>`, `\"` and `'` into `&amp;`, `&lt;`, `&gt;`, `&quot;` and `&#39;`, so the result can be safely placed inside HTML text or a quoted attribute.",
      requirements: ["Escape all five characters", "Escape `&` without double-escaping", "Return other characters unchanged"],
      input: "escapeHtml('<a href=\"x\">Tom & Jerry</a>')",
      expectedOutput: "'&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&lt;/a&gt;'",
      starter: `function escapeHtml(text) {
  // Replace the five special characters with HTML entities.
  return text;
}
`,
      hints: [
        "A map from character to entity keeps the code short.",
        "`text.replace(/[&<>\"']/g, (ch) => map[ch])` replaces each character once, so `&` cannot be double-escaped.",
      ],
      tests: [
        { description: "escapes a tag", call: "escapeHtml('<b>')", expected: "&lt;b&gt;" },
        { description: "escapes ampersand once", call: "escapeHtml('Tom & Jerry')", expected: "Tom &amp; Jerry" },
        { description: "escapes quotes", call: "escapeHtml(`\"it's\"`)", expected: "&quot;it&#39;s&quot;" },
        { description: "existing entity text is escaped literally", call: "escapeHtml('&lt;')", expected: "&amp;lt;", hidden: true },
        { description: "plain text unchanged", call: "escapeHtml('hello world')", expected: "hello world" },
      ],
      solution: `function escapeHtml(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(text).replace(/[&<>"']/g, (ch) => map[ch]);
}`,
      explanation: "A single regex pass visits each original character once, so an `&` produced by an earlier replacement is never re-escaped. This is what `textContent` gives you for free; you need manual escaping only when generating HTML strings (templates, server rendering).",
    },
    {
      kind: "code",
      id: "query-all",
      title: "Implement a mini querySelectorAll",
      difficulty: "medium",
      language: "javascript",
      prompt: `Nodes are plain objects \`{ tag, id?, classes: string[], children: Node[] }\`. Write \`queryAll(root, selector)\` that finds all descendants of \`root\` (not \`root\` itself) matching a simple selector, in document order, and returns an array of each match's \`id ?? tag\` (its id if it has one, otherwise its tag). Supported selectors: \`"tag"\`, \`".class"\`, \`"#id"\` and \`"tag.class"\`.`,
      requirements: ["Depth-first pre-order traversal", "Exclude the root itself", "Support tag, .class, #id and tag.class"],
      input: `queryAll(tree, "li.done")`,
      expectedOutput: `[ 'a', 'c' ]`,
      starter: `function queryAll(root, selector) {
  const results = [];
  // 1. parse the selector  2. walk descendants  3. collect id ?? tag
  return results;
}
`,
      hints: [
        "Parse with a regex: `/^([a-z0-9]*)(?:#([\\w-]+))?(?:\\.([\\w-]+))?$/`.",
        "A node matches when every part present in the selector matches the node.",
        "Use a recursive `visit(node)` that checks each child and then recurses into it.",
      ],
      tests: [
        {
          description: "tag.class in document order",
          call: `queryAll({ tag: "ul", classes: [], children: [ { tag: "li", id: "a", classes: ["done"], children: [] }, { tag: "li", id: "b", classes: [], children: [] }, { tag: "li", id: "c", classes: ["done", "x"], children: [] } ] }, "li.done")`,
          expected: ["a", "c"],
        },
        {
          description: "nested tag match, pre-order",
          call: `queryAll({ tag: "div", classes: [], children: [ { tag: "p", classes: [], children: [ { tag: "span", classes: [], children: [] } ] }, { tag: "span", classes: [], children: [] } ] }, "span")`,
          expected: ["span", "span"],
        },
        {
          description: "#id",
          call: `queryAll({ tag: "main", classes: [], children: [ { tag: "section", classes: [], children: [ { tag: "h2", id: "title", classes: [], children: [] } ] } ] }, "#title")`,
          expected: ["title"],
        },
        {
          description: "root is excluded",
          call: `queryAll({ tag: "div", classes: ["box"], children: [ { tag: "div", id: "inner", classes: ["box"], children: [] } ] }, ".box")`,
          expected: ["inner"],
          hidden: true,
        },
      ],
      solution: `function queryAll(root, selector) {
  const [, tag, id, cls] = selector.match(/^([a-z0-9]*)(?:#([\\w-]+))?(?:\\.([\\w-]+))?$/);
  const matches = (node) =>
    (!tag || node.tag === tag) &&
    (!id || node.id === id) &&
    (!cls || node.classes.includes(cls));

  const results = [];
  function visit(node) {
    for (const child of node.children) {
      if (matches(child)) results.push(child.id ?? child.tag);
      visit(child);
    }
  }
  visit(root);
  return results;
}`,
      explanation: "Checking a child before recursing into it yields pre-order (document) order. Starting from the root's children excludes the root, matching `element.querySelectorAll`, which only searches descendants.",
    },
    {
      kind: "code",
      id: "diff-children",
      title: "Plan minimal list updates",
      difficulty: "hard",
      language: "javascript",
      prompt: "Re-rendering a whole list destroys focus and scroll state. Write `planListUpdate(oldIds, newIds)` returning `{ remove, add, keep }`: ids to remove (in old order), ids to add (in new order) and ids kept (in new order). This is the first step of keyed reconciliation used by frameworks.",
      requirements: ["Use Sets for O(1) membership", "Preserve the specified orders", "Do not mutate the inputs"],
      input: "planListUpdate([1, 2, 3], [3, 4, 1])",
      expectedOutput: "{ remove: [ 2 ], add: [ 4 ], keep: [ 3, 1 ] }",
      starter: `function planListUpdate(oldIds, newIds) {
  return { remove: [], add: [], keep: [] };
}
`,
      hints: ["Build `const oldSet = new Set(oldIds)` and `const newSet = new Set(newIds)`.", "remove = old ids not in newSet; add = new ids not in oldSet; keep = new ids that are in oldSet."],
      tests: [
        { description: "mixed changes", call: "planListUpdate([1, 2, 3], [3, 4, 1])", expected: { remove: [2], add: [4], keep: [3, 1] } },
        { description: "all new", call: "planListUpdate([], ['a', 'b'])", expected: { remove: [], add: ["a", "b"], keep: [] } },
        { description: "all removed", call: "planListUpdate(['x', 'y'], [])", expected: { remove: ["x", "y"], add: [], keep: [] } },
        { description: "pure reorder", call: "planListUpdate([1, 2, 3], [3, 2, 1])", expected: { remove: [], add: [], keep: [3, 2, 1] }, hidden: true },
      ],
      solution: `function planListUpdate(oldIds, newIds) {
  const oldSet = new Set(oldIds);
  const newSet = new Set(newIds);
  return {
    remove: oldIds.filter((id) => !newSet.has(id)),
    add: newIds.filter((id) => !oldSet.has(id)),
    keep: newIds.filter((id) => oldSet.has(id)),
  };
}`,
      explanation: "Sets give constant-time membership checks, so the plan is O(n + m) instead of O(n × m) with `includes`. With the plan you remove stale nodes, create only new ones and re-order kept nodes with `append` (which moves an existing node), preserving their focus and internal state.",
    },
  ],

  quiz: [
    {
      id: "q-childnodes",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Given `<ul id=\"l\">` followed by a newline, two `<li>` elements on separate lines, and `</ul>`, what does `document.getElementById(\"l\").childNodes.length` return?",
      options: ["2", "3", "5", "4"],
      answer: 2,
      explanation: "Whitespace between tags becomes text nodes: text, li, text, li, text = 5 nodes. `children.length` would be 2.",
    },
    {
      id: "q-live",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "The NodeList returned by `querySelectorAll` updates automatically when matching elements are added later.",
      answer: false,
      explanation: "`querySelectorAll` returns a static snapshot. `getElementsByClassName` and `children` return live collections.",
    },
    {
      id: "q-xss",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Which line introduces an XSS vulnerability when `query` comes from the URL?",
      code: { language: "javascript", code: `// A\nheading.textContent = "Results for " + query;\n// B\nheading.innerHTML = "Results for " + query;\n// C\nheading.append("Results for ", query);` },
      options: ["A", "B", "C", "None of them"],
      answer: 1,
      optionNotes: ["`textContent` never parses HTML.", null, "`append` converts strings to text nodes.", "B parses the query as HTML."],
      explanation: "Only `innerHTML` parses its value as markup, so `?q=<img src=x onerror=…>` would execute script.",
    },
    {
      id: "q-closest",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which element method returns the nearest ancestor (including the element itself) that matches a CSS selector?",
      accepted: ["closest", "closest()", "element.closest"],
      explanation: "`el.closest(selector)` walks up the tree from `el`, returning the first match or `null`.",
    },
    {
      id: "q-thrash",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which of these reads can force a synchronous layout if the DOM was just modified? (Select all that apply)",
      options: ["`el.offsetHeight`", "`el.getBoundingClientRect()`", "`el.dataset.id`", "`el.textContent`"],
      answers: [0, 1],
      explanation: "Geometry reads need up-to-date layout. Reading data attributes or `textContent` does not depend on layout (unlike `innerText`).",
    },
  ],

  recap: [
    "The DOM is a tree of node objects built from HTML and exposed as a host API, not part of JavaScript itself.",
    "`querySelector`/`querySelectorAll` use CSS selectors; `querySelectorAll` is static, `getElementsBy*` collections are live.",
    "Create with `createElement`, insert with `append`/`before`/`replaceChildren`, remove with `remove()`.",
    "`textContent` is safe for untrusted data; `innerHTML` parses markup and can introduce XSS.",
    "Batch DOM writes and separate reads from writes to avoid layout thrashing.",
  ],

  flashcards: [
    { id: "fc-dom", kind: "definition", front: "What is the DOM?", back: "The browser's live, tree-shaped object model of a document, plus the API to read and modify it." },
    { id: "fc-qsa", kind: "concept", front: "Is `querySelectorAll`'s result live or static?", back: "Static: a snapshot at query time. `getElementsByClassName` is live." },
    { id: "fc-text", kind: "mistake", front: "Why avoid `innerHTML = userInput`?", back: "It parses the string as HTML, allowing attacker-controlled elements and event handlers (XSS). Use `textContent`." },
    { id: "fc-frag", kind: "syntax", front: "How do you insert many elements in one operation?", back: "Build them in `document.createDocumentFragment()` (or an array) and call `parent.append(fragment)` / `replaceChildren(...)`." },
    { id: "fc-thrash", kind: "interview", front: "What is layout thrashing?", back: "Alternating DOM writes and geometry reads, forcing a synchronous layout on each read." },
  ],

  references: [
    { label: "MDN: Introduction to the DOM", url: "https://developer.mozilla.org/en-US/docs/Web/API/Document_Object_Model/Introduction" },
    { label: "MDN: Document.querySelectorAll()", url: "https://developer.mozilla.org/en-US/docs/Web/API/Document/querySelectorAll" },
    { label: "MDN: Element.innerHTML security considerations", url: "https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML#security_considerations" },
    { label: "WHATWG DOM Standard", url: "https://dom.spec.whatwg.org/" },
  ],
};

export default domFundamentals;
