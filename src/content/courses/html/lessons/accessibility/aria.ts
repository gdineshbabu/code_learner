import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "aria",
  title: "ARIA: Roles, States, Accessible Names and Live Regions",
  level: "advanced",
  minutes: 40,
  summary: "Use WAI-ARIA to fill the gaps native HTML cannot cover: how roles, states and properties work, how accessible names are computed, and how to announce dynamic changes without breaking semantics.",
  objectives: [
    "Apply the rules of ARIA use, starting with \"prefer native HTML\"",
    "Distinguish roles, states and properties and keep states in sync with the UI",
    "Predict an element's accessible name from aria-labelledby, aria-label, labels, alt, content and title",
    "Build a disclosure widget and announce status messages with live regions",
  ],
  keyConcepts: ["WAI-ARIA", "First rule of ARIA", "Implicit roles", "Accessible name computation", "aria-expanded / aria-controls", "aria-hidden", "Live regions"],

  what: `**WAI-ARIA** (Accessible Rich Internet Applications) is a W3C specification of HTML attributes that change how elements are exposed in the **accessibility tree**. It provides:

- **Roles** (\`role="tablist"\`, \`role="dialog"\`, \`role="switch"\`): what an element is.
- **Properties** (\`aria-label\`, \`aria-describedby\`, \`aria-controls\`, \`aria-required\`): characteristics that rarely change.
- **States** (\`aria-expanded\`, \`aria-checked\`, \`aria-selected\`, \`aria-invalid\`): characteristics that change with interaction.

ARIA **only changes semantics**. It adds no behaviour: \`role="button"\` does not make an element focusable or respond to the Enter key. Those you must implement yourself.`,

  why: `Modern interfaces contain widgets HTML has no element for: tabs, comboboxes, tree views, toggles, menus, toasts. Without ARIA, a screen reader user hears "clickable, Settings" with no idea whether it is expanded, selected or what changed after they clicked.

But ARIA is powerful enough to make things **worse**. Large-scale audits of top home pages (WebAIM Million) consistently find that pages using ARIA have *more* detected accessibility errors on average than pages without it, because ARIA is often applied incorrectly: wrong roles, names that contradict visible labels, \`aria-hidden\` on focusable content. Knowing when **not** to use ARIA is as important as knowing how.`,

  how: `The browser computes each element's role, name, description and states from HTML semantics first, then **ARIA attributes override** them:

1. **Role**: an explicit \`role\` replaces the element's implicit role (\`<ul role="tablist">\` is no longer a list).
2. **Name**: computed by the *Accessible Name and Description Computation* algorithm (simplified order): \`aria-labelledby\` → \`aria-label\` → native labelling (\`<label>\`, \`alt\`, \`<caption>\`, \`<legend>\`) → text content (for roles that allow "name from content", such as buttons, links, headings) → \`title\`/\`placeholder\` as a last resort.
3. **Description**: \`aria-describedby\` (then \`title\` if it was not used for the name).
4. **States**: \`aria-*\` states are exposed as-is. Your script must update them when the UI changes.

Assistive technology reads these through platform APIs and listens for change events, which is how **live regions** work: when content inside an element with \`aria-live\` changes, the screen reader announces the new text.`,

  subtopics: [
    {
      title: "The rules of ARIA use",
      body: `The W3C *Using ARIA* note gives five rules:

1. **If a native HTML element or attribute has the semantics and behaviour you need, use it** instead of re-purposing an element and adding ARIA. ("No ARIA is better than bad ARIA.")
2. Do not change native semantics unless you really have to (\`<h2 role="tab">\` is wrong; wrap instead).
3. All interactive ARIA controls must be **usable with the keyboard**.
4. Do not use \`role="presentation"\` or \`aria-hidden="true"\` on a **focusable** element.
5. All interactive elements must have an **accessible name**.

In practice: \`<button>\` over \`role="button"\`, \`<input type="checkbox">\` over \`role="checkbox"\`, \`<dialog>\` over \`role="dialog"\`, \`<details>\` over a hand-built disclosure when its behaviour fits.`,
    },
    {
      title: "Accessible names: labelledby, label, describedby",
      body: `- \`aria-labelledby="id1 id2"\` builds the name from other elements' text, in the listed order. It wins over everything else and can even reference hidden elements.
- \`aria-label="Close"\` provides a string directly. Use it when there is no visible text (icon buttons). It overrides content, so \`<button aria-label="Close">Cancel</button>\` is announced as "Close", which confuses voice control users who say "click Cancel". WCAG 2.5.3 *Label in Name* requires the visible label text to be part of the accessible name.
- \`aria-describedby\` adds supplementary text (hints, error messages) read after the name and role.

Note that \`aria-label\` on a generic \`<div>\` or \`<span>\` without a role is not reliably announced: naming is prohibited on the \`generic\` role.`,
    },
    {
      title: "States must reflect reality",
      body: `States are promises. A disclosure button must toggle \`aria-expanded\` between \`"true"\` and \`"false"\` every time the panel opens or closes; a tab must update \`aria-selected\`; a toggle button uses \`aria-pressed\`. Stale states are worse than none, because the user is told something false.

ARIA states are strings: \`aria-expanded="false"\` is a valid state, whereas for HTML boolean attributes like \`disabled\` *any* value (even \`"false"\`) means true. Prefer native states where possible: \`disabled\`, \`required\`, \`checked\` automatically map to the accessibility tree.`,
    },
    {
      title: "Hiding content: aria-hidden, hidden and visually hidden",
      body: `| Technique | Visible | In accessibility tree |
|---|---|---|
| \`hidden\` attribute / \`display: none\` | no | no |
| \`aria-hidden="true"\` | yes | no |
| visually-hidden CSS class | no | yes |
| \`inert\` | yes (dimmed by you) | no, and not focusable |

Use \`aria-hidden\` for decorative icons next to text. **Never** put it on focusable elements or their ancestors: keyboard users can still tab to them, and screen readers then land on an unnamed "ghost" control. Use \`inert\` to disable whole regions such as the page behind a modal.`,
    },
    {
      title: "Live regions",
      body: `Live regions announce changes that happen away from the focus: "Saved", "3 results found", "Item added to cart".

- \`role="status"\` (implicitly \`aria-live="polite"\`): announced when the user is idle. Use for most messages.
- \`role="alert"\` (implicitly \`aria-live="assertive"\`): interrupts. Use only for urgent errors.
- \`aria-atomic="true"\`: read the whole region, not just the changed part.

The region must **exist in the DOM before** its content changes; inserting a new element that already contains text is often not announced. Render an empty container on load and update its text later.`,
      code: {
        language: "html",
        code: `<!-- Present from page load, initially empty -->
<p role="status" class="visually-hidden" id="cart-status"></p>
<script>
  // later, after adding to cart:
  document.getElementById("cart-status").textContent = "Added Trail shoes to cart. 3 items.";
</script>`,
      },
    },
  ],

  syntax: {
    body: "The anatomy of ARIA on a disclosure (show/hide) widget:",
    code: {
      language: "html",
      code: `<button type="button"
        aria-expanded="false"
        aria-controls="filters-panel">
  Filters
</button>
<div id="filters-panel" hidden>
  …filter controls…
</div>
<!-- role: implicit (button) · name: from content "Filters"
     state: aria-expanded · relationship: aria-controls -->`,
    },
  },

  examples: [
    {
      id: "icon-button",
      title: "Naming an icon-only button",
      level: "basic",
      language: "html",
      code: `<!-- Unnamed: announced as just "button" -->
<button type="button"><svg viewBox="0 0 24 24"><path d="…"/></svg></button>

<!-- Named: announced as "Close dialog, button" -->
<button type="button" aria-label="Close dialog">
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="…"/></svg>
</button>`,
      explanation: "An SVG with no text gives the button no accessible name, failing WCAG 4.1.2. `aria-label` supplies one, and `aria-hidden` on the SVG stops screen readers from trying to describe the graphic. An alternative is visually hidden text inside the button.",
    },
    {
      id: "disclosure-js",
      title: "A disclosure widget that keeps its state in sync",
      level: "intermediate",
      language: "html",
      code: `<button type="button" id="faq-1-btn" aria-expanded="false" aria-controls="faq-1">
  How long does delivery take?
</button>
<div id="faq-1" hidden>Usually 2–3 working days.</div>

<script>
  const btn = document.getElementById("faq-1-btn");
  const panel = document.getElementById("faq-1");
  btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") === "true";
    btn.setAttribute("aria-expanded", String(!open));
    panel.hidden = open;
  });
</script>`,
      explanation: "Because it is a real `<button>`, keyboard support is free. The script flips `aria-expanded` and the `hidden` attribute together, so the announced state always matches what is shown: \"How long does delivery take?, button, collapsed\" then \"expanded\". `<details>`/`<summary>` gives the same result without any script.",
    },
    {
      id: "name-computation-js",
      title: "Modelling accessible name computation",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const byId = { "dlg-title": "Delete project", "hint": "This cannot be undone" };

function accName(node) {
  const a = node.attrs || {};
  if (a["aria-labelledby"]) {
    return a["aria-labelledby"].split(" ").map((id) => byId[id] || "").join(" ").trim();
  }
  if (a["aria-label"] && a["aria-label"].trim()) return a["aria-label"].trim();
  if (node.tag === "img") return (a.alt || "").trim();
  if (node.text && node.text.trim()) return node.text.trim();
  return (a.title || "").trim();
}

console.log(accName({ tag: "div", attrs: { role: "dialog", "aria-labelledby": "dlg-title" } }));
console.log(accName({ tag: "button", attrs: { "aria-label": "Close" }, text: "×" }));
console.log(accName({ tag: "img", attrs: { alt: "" } }) === "");
console.log(accName({ tag: "a", attrs: { title: "Profile" }, text: "  " }));`,
      expectedOutput: `Delete project
Close
true
Profile`,
      explanation: "A simplified version of the accname algorithm: `aria-labelledby` wins, then `aria-label`, then native mechanisms (`alt` for images), then content, then `title`. The real algorithm also handles `<label>`, recursion into children, hidden content and embedded controls; the DevTools Accessibility pane shows the computed result and its source.",
    },
    {
      id: "live-search",
      title: "Real-world: announcing search results with a status region",
      level: "real-world",
      language: "html",
      code: `<label for="q">Search products</label>
<input id="q" type="search" aria-describedby="q-hint">
<p id="q-hint">Results update as you type.</p>

<div role="status" aria-atomic="true" class="visually-hidden" id="result-count"></div>
<ul id="results">…</ul>

<script>
  let timer;
  document.getElementById("q").addEventListener("input", (e) => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const items = await search(e.target.value);
      renderResults(items);
      document.getElementById("result-count").textContent =
        items.length === 0 ? "No products found" : items.length + " products found";
    }, 400); // debounce so screen readers are not flooded
  });
</script>`,
      explanation: "Results change away from the focused input, so sighted users see them but screen reader users would not know. The polite status region, present from page load, announces the count once typing pauses. Debouncing avoids a stream of interrupted announcements.",
    },
  ],

  internals: `### How ARIA reaches assistive technology

ARIA attributes do not change rendering or behaviour; they are inputs to the browser's accessibility tree. The **Core Accessibility API Mappings** (Core-AAM) spec defines how each role and state maps to platform APIs (for example \`role="switch"\` becomes a toggle button with a checked state on some platforms). When a state attribute changes, the browser fires a platform event (such as *state changed* or *name changed*) that the screen reader may announce.

### Implicit roles and conflicts

Every HTML element has an implicit ARIA role defined in *HTML-AAM* and *ARIA in HTML*: \`<nav>\` → \`navigation\`, \`<button>\` → \`button\`, \`<a href>\` → \`link\`, \`<input type="checkbox">\` → \`checkbox\`, \`<div>\` → \`generic\`. *ARIA in HTML* also lists which explicit roles are **allowed** on each element. Conformance checkers flag redundant roles (\`<button role="button">\`) and forbidden ones.

### Accessible name algorithm details

The real accname algorithm walks the tree: for name-from-content roles it concatenates the text of descendants, includes the *value* of embedded controls (a select inside a label), skips hidden nodes unless referenced by \`aria-labelledby\`, and adds CSS-generated content (\`::before\`/\`::after\`). This is why icon fonts inserted via CSS can produce garbage names.

### Live region timing

Screen readers queue polite announcements and may drop rapid successive updates. Assertive messages may clear the queue. Because support differs between screen reader and browser pairs, keep messages short, update a pre-existing region and test with at least two combinations (e.g. NVDA + Firefox/Chrome, VoiceOver + Safari).`,

  mistakes: [
    {
      title: "role=\"button\" without keyboard support",
      explanation: "ARIA does not add behaviour. The div is announced as a button but cannot be focused or activated with Enter/Space.",
      wrong: { language: "html", code: `<div role="button" onclick="buy()">Buy now</div>` },
      right: { language: "html", code: `<button type="button" onclick="buy()">Buy now</button>` },
    },
    {
      title: "aria-hidden on focusable content",
      explanation: "Keyboard users can still Tab into the hidden subtree, but screen readers announce nothing meaningful. Use `inert` or `hidden` instead.",
      wrong: { language: "html", code: `<div aria-hidden="true">\n  <a href="/offer">See offer</a>\n</div>` },
      right: { language: "html", code: `<div inert>\n  <a href="/offer">See offer</a>\n</div>` },
    },
    {
      title: "aria-label that contradicts the visible text",
      explanation: "Voice control users say what they see. If the name does not contain the visible label, \"click Read more\" fails (WCAG 2.5.3).",
      wrong: { language: "html", code: `<a href="/post/42" aria-label="Open article">Read more</a>` },
      right: { language: "html", code: `<a href="/post/42">Read more<span class="visually-hidden"> about CSS Grid</span></a>` },
    },
    {
      title: "Creating the live region at the same time as its message",
      explanation: "Many screen readers only announce changes to regions they already track. Insert the empty region on load and change its text later.",
      wrong: { language: "javascript", code: `document.body.insertAdjacentHTML("beforeend", '<div role="alert">Payment failed</div>');` },
      right: { language: "javascript", code: `// <div role="alert" id="errors"></div> exists from page load\ndocument.getElementById("errors").textContent = "Payment failed";` },
    },
  ],

  bestPractices: [
    "Reach for native HTML first; add ARIA only for semantics HTML lacks.",
    "Follow the WAI-ARIA Authoring Practices Guide (APG) patterns for keyboard behaviour of custom widgets.",
    "Keep states (`aria-expanded`, `aria-selected`, `aria-pressed`, `aria-checked`) updated in the same code path that changes the UI.",
    "Ensure every interactive element has an accessible name that includes its visible label.",
    "Use `role=\"status\"` for most announcements and reserve `role=\"alert\"` for urgent errors.",
    "Verify the result in the DevTools accessibility tree and with a real screen reader.",
  ],

  interview: [
    {
      question: "What is the first rule of ARIA, and why does it exist?",
      answer: "If a native HTML element or attribute provides the semantics and behaviour you need, use it instead of adding ARIA. Native elements come with keyboard support, focus management and robust cross-browser accessibility mappings; ARIA only changes semantics, so hand-built equivalents are frequently incomplete or wrong.",
      level: "beginner",
    },
    {
      question: "How is an element's accessible name computed?",
      answer: "Roughly: `aria-labelledby` (concatenated referenced text) takes precedence, then `aria-label`, then the host language's labelling mechanism (label element, alt, caption, legend), then the element's content for roles that support name from content (buttons, links, headings), and finally `title` or `placeholder`. Hidden content is skipped unless explicitly referenced.",
      level: "intermediate",
    },
    {
      question: "What is the difference between `aria-hidden=\"true\"`, the `hidden` attribute and `inert`?",
      answer: "`hidden` (like `display:none`) hides content visually and from assistive tech. `aria-hidden` removes it only from the accessibility tree while it stays visible and focusable. `inert` keeps it visible but removes it from the accessibility tree and makes it non-focusable and non-interactive, which is what you want for background content behind a modal.",
      level: "advanced",
    },
    {
      question: "How do you announce a message such as \"Saved\" to screen reader users?",
      answer: "Use a live region that is present in the DOM before the message: `<div role=\"status\">` (polite) for confirmations, `role=\"alert\"` (assertive) for urgent errors. Set its text content when the event happens. Keep messages short and avoid rapid repeated updates.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "accessible-name-checker",
      title: "Find interactive elements without an accessible name",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`unnamedControls(nodes)\`. Each node is \`{ id, tag, attrs, text, labelText }\`:
- \`attrs\` may contain \`aria-labelledby\` (space-separated ids of other nodes in the array), \`aria-label\`, \`alt\`, \`title\`, \`aria-hidden\`, \`role\`.
- \`text\` is the element's text content; \`labelText\` is the text of an associated \`<label>\` (inputs only).

Use the first **non-empty** source in this order: aria-labelledby (join referenced nodes' \`text\` with a space) → aria-label → \`alt\` for \`img\` / \`labelText\` for \`input\` → \`text\` (only for \`button\`, \`a\` or nodes with role \`button\`/\`link\`) → \`title\`. Names are trimmed. Return the **ids of interactive nodes with an empty name**, in order. Interactive means tag \`button\`, \`a\`, \`input\`, or role \`button\`/\`link\`. Skip nodes with \`attrs["aria-hidden"] === "true"\`.`,
      requirements: ["Implement the precedence order", "Only check interactive nodes", "Ignore aria-hidden nodes", "Treat whitespace-only names as empty"],
      input: `unnamedControls([{ id: "a", tag: "button", attrs: {}, text: " " }, { id: "b", tag: "button", attrs: { "aria-label": "Close" }, text: "" }])`,
      expectedOutput: `[ 'a' ]`,
      starter: `function unnamedControls(nodes) {
  // Naive: only looks at text content
  return nodes.filter((n) => !n.text).map((n) => n.id);
}
`,
      hints: [
        "Write a helper `nameOf(node)` that returns the first non-empty source, then filter.",
        "For aria-labelledby, look up nodes by id: `nodes.find((m) => m.id === ref)`.",
        "`isInteractive` = tag in [button, a, input] or role in [button, link].",
      ],
      tests: [
        { description: "whitespace-only button is unnamed", call: `unnamedControls([{ id: "a", tag: "button", attrs: {}, text: " " }, { id: "b", tag: "button", attrs: { "aria-label": "Close" }, text: "" }])`, expected: ["a"] },
        { description: "input named by its label", call: `unnamedControls([{ id: "email", tag: "input", attrs: {}, text: "", labelText: "Email" }, { id: "q", tag: "input", attrs: { placeholder: "Search" }, text: "" }])`, expected: ["q"] },
        { description: "aria-labelledby resolves other nodes' text", call: `unnamedControls([{ id: "h", tag: "h2", attrs: {}, text: "Billing" }, { id: "btn", tag: "button", attrs: { "aria-labelledby": "h" }, text: "" }])`, expected: [] },
        { description: "title is the last-resort name; images are not interactive", call: `unnamedControls([{ id: "logo", tag: "a", attrs: { title: "Home" }, text: "" }, { id: "img", tag: "img", attrs: { alt: "" }, text: "" }])`, expected: [] },
        { description: "aria-hidden nodes and non-interactive nodes are skipped", call: `unnamedControls([{ id: "x", tag: "button", attrs: { "aria-hidden": "true" }, text: "" }, { id: "d", tag: "div", attrs: {}, text: "" }, { id: "r", tag: "div", attrs: { role: "button" }, text: "" }])`, expected: ["r"], hidden: true },
        { description: "a broken aria-labelledby reference falls back to content", call: `unnamedControls([{ id: "b1", tag: "button", attrs: { "aria-labelledby": "missing" }, text: "Save" }, { id: "b2", tag: "button", attrs: { "aria-labelledby": "missing" }, text: "" }])`, expected: ["b2"], hidden: true },
      ],
      solution: `function unnamedControls(nodes) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const role = (n) => (n.attrs || {}).role;
  const isInteractive = (n) =>
    ["button", "a", "input"].includes(n.tag) || ["button", "link"].includes(role(n));
  const nameFromContent = (n) =>
    ["button", "a"].includes(n.tag) || ["button", "link"].includes(role(n));

  function nameOf(n) {
    const a = n.attrs || {};
    if (a["aria-labelledby"]) {
      const fromRefs = a["aria-labelledby"]
        .split(/\\s+/)
        .map((id) => (byId.get(id) ? byId.get(id).text : ""))
        .join(" ")
        .trim();
      if (fromRefs) return fromRefs; // an empty result falls through
    }
    if (a["aria-label"] && a["aria-label"].trim()) return a["aria-label"].trim();
    if (n.tag === "img" && a.alt && a.alt.trim()) return a.alt.trim();
    if (n.tag === "input" && n.labelText && n.labelText.trim()) return n.labelText.trim();
    if (nameFromContent(n) && n.text && n.text.trim()) return n.text.trim();
    return (a.title || "").trim();
  }

  return nodes
    .filter((n) => (n.attrs || {})["aria-hidden"] !== "true")
    .filter(isInteractive)
    .filter((n) => nameOf(n) === "")
    .map((n) => n.id);
}`,
      explanation: "The helper mirrors the precedence of the accname algorithm. Note the hidden test: an `aria-labelledby` pointing only to missing ids produces an empty string, and browsers then fall back to the next source (here, content). A broken reference therefore hides silently when there is fallback text, and produces an unnamed control when there is not. Browsers do use `placeholder` as a last-resort name for inputs, but this checker deliberately flags such fields: the placeholder disappears while typing and is not a substitute for a visible label.",
    },
    {
      kind: "self-check",
      id: "tabs-pattern",
      title: "Build an accessible tabs widget",
      difficulty: "hard",
      language: "html",
      prompt: "Write the markup (and describe the keyboard script) for three tabs: Overview, Specs, Reviews, following the WAI-ARIA APG tabs pattern with automatic activation.",
      requirements: ["Correct roles and relationships", "Correct selected state and focus management", "Arrow-key navigation"],
      hints: ["Roles: tablist, tab, tabpanel. Tabs are buttons.", "Only the selected tab is in the Tab order (roving tabindex)."],
      checklist: [
        "A container with `role=\"tablist\"` and an accessible name (`aria-label` or `aria-labelledby`)",
        "Each tab is a `<button role=\"tab\">` with `aria-selected` and `aria-controls` pointing to its panel",
        "Each panel has `role=\"tabpanel\"`, `aria-labelledby` pointing to its tab, and inactive panels use `hidden`",
        "Roving tabindex: selected tab has `tabindex=\"0\"`, others `tabindex=\"-1\"`",
        "Left/Right arrows move focus and selection, Home/End go to first/last; Tab moves into the active panel",
      ],
      solution: `<div role="tablist" aria-label="Product information">
  <button role="tab" id="tab-overview" aria-selected="true"  aria-controls="panel-overview" tabindex="0">Overview</button>
  <button role="tab" id="tab-specs"    aria-selected="false" aria-controls="panel-specs"    tabindex="-1">Specs</button>
  <button role="tab" id="tab-reviews"  aria-selected="false" aria-controls="panel-reviews"  tabindex="-1">Reviews</button>
</div>
<div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" tabindex="0">…</div>
<div role="tabpanel" id="panel-specs"    aria-labelledby="tab-specs"    tabindex="0" hidden>…</div>
<div role="tabpanel" id="panel-reviews"  aria-labelledby="tab-reviews"  tabindex="0" hidden>…</div>

<!-- Script: on ArrowRight/ArrowLeft (wrapping), Home, End:
     1. set aria-selected="false" + tabindex="-1" on the old tab, hide its panel
     2. set aria-selected="true" + tabindex="0" on the new tab, unhide its panel
     3. newTab.focus() -->`,
      explanation: "Roles and states tell screen readers \"Specs, tab, 2 of 3, selected\". Roving tabindex makes the tablist a single Tab stop, matching how native composite widgets behave; arrows move within it. Panels are named by their tabs.",
    },
  ],

  quiz: [
    {
      id: "q-aria-behaviour",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Adding `role=\"button\"` to a `<div>` makes it focusable and activatable with the Enter key.",
      answer: false,
      explanation: "ARIA changes only the semantics exposed to assistive technology. Focusability (`tabindex=\"0\"`) and key handling must be added manually, which is why `<button>` is preferred.",
    },
    {
      id: "q-name-precedence",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is the accessible name of this button?",
      code: { language: "html", code: `<span id="t">Archive</span>\n<button aria-labelledby="t" aria-label="Delete" title="Remove">Trash</button>` },
      options: ["Trash", "Delete", "Archive", "Remove"],
      answer: 2,
      explanation: "`aria-labelledby` has the highest precedence, so the name comes from the referenced span: \"Archive\".",
    },
    {
      id: "q-live",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After a user saves a form, you want to say \"Changes saved\" without interrupting them. What should you use?",
      options: ["`role=\"alert\"`", "`role=\"status\"`", "`aria-hidden=\"true\"`", "`alert()`"],
      answer: 1,
      optionNotes: ["Alert is assertive and interrupts; reserve it for urgent errors.", null, "This hides content from assistive technology.", "A blocking browser dialog is disruptive for everyone."],
      explanation: "`role=\"status\"` is a polite live region, announced when the user is idle.",
    },
    {
      id: "q-aria-hidden-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "What is the accessibility bug here?",
      code: { language: "html", code: `<div class="modal-backdrop" aria-hidden="true">\n  <nav><a href="/">Home</a><a href="/shop">Shop</a></nav>\n</div>` },
      options: ["Nav needs a role", "Links inside aria-hidden are still keyboard-focusable but unannounced", "aria-hidden must be \"yes\"", "There is no bug"],
      answer: 1,
      explanation: "`aria-hidden` does not affect focus. Keyboard users can Tab to links that screen readers cannot describe. Use `inert` on background content.",
    },
    {
      id: "q-states",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are ARIA **states** that typically change during interaction? (Select all that apply)",
      options: ["aria-expanded", "aria-selected", "aria-labelledby", "aria-pressed"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "aria-labelledby is a property (a relationship), not a changing state.", null],
      explanation: "Expanded, selected and pressed change as the user interacts; labelledby is a relationship property.",
    },
    {
      id: "q-first-rule",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the saying: \"No ARIA is better than ___ ARIA.\"",
      accepted: ["bad"],
      explanation: "Incorrect ARIA overrides correct native semantics and misinforms users, which is worse than no ARIA.",
    },
  ],

  recap: [
    "ARIA changes semantics only (role, name, states); it never adds behaviour.",
    "First rule: use native HTML elements whenever they fit.",
    "Name precedence: aria-labelledby → aria-label → native label/alt → content → title.",
    "Keep states like aria-expanded and aria-selected in sync with the UI.",
    "Never aria-hide focusable content; use inert or hidden.",
    "Announce off-focus changes with pre-existing live regions: status (polite) or alert (assertive).",
  ],

  flashcards: [
    { id: "fc-rule1", kind: "concept", front: "The first rule of ARIA?", back: "Use a native HTML element or attribute with the needed semantics and behaviour instead of adding ARIA." },
    { id: "fc-name-order", kind: "definition", front: "Accessible name precedence (simplified)?", back: "aria-labelledby → aria-label → native labelling (label, alt…) → content → title." },
    { id: "fc-status", kind: "syntax", front: "Polite live region markup?", back: "`<div role=\"status\"></div>` present on load; update its text content." },
    { id: "fc-hidden-focus", kind: "mistake", front: "Why is `aria-hidden` on a focusable element a bug?", back: "It stays keyboard-focusable but is unannounced: a \"ghost\" control." },
  ],

  references: [
    { label: "W3C: Using ARIA (rules of ARIA)", url: "https://www.w3.org/TR/using-aria/" },
    { label: "W3C: ARIA Authoring Practices Guide", url: "https://www.w3.org/WAI/ARIA/apg/" },
    { label: "W3C: Accessible Name and Description Computation", url: "https://www.w3.org/TR/accname-1.2/" },
    { label: "MDN: ARIA", url: "https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA" },
  ],
};

export default lesson;
