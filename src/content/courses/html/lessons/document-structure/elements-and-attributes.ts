import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "elements-and-attributes",
  title: "Elements and Attributes: Tags, Content Models and Escaping",
  level: "beginner",
  minutes: 30,
  summary: "Understand how elements are built, which elements may contain which, how global and boolean attributes work, and how attributes differ from DOM properties.",
  objectives: [
    "Identify the parts of an element: start tag, attributes, content, end tag",
    "Recognise void elements and know which end tags are optional",
    "Use content categories (flow, phrasing, interactive) to nest elements correctly",
    "Apply global attributes such as id, class, data-*, hidden, lang, dir and tabindex",
    "Explain boolean attributes and the difference between attributes and DOM properties",
    "Escape untrusted text with character references",
  ],
  keyConcepts: ["Start tag / end tag", "Void elements", "Content categories", "Phrasing content", "Global attributes", "data-* and dataset", "Boolean attributes", "Attribute vs property", "Character references"],

  what: `An **element** is the building block of HTML. It usually has a **start tag** (\`<a>\`), optional **attributes** inside the start tag (\`href="/docs"\`), **content** (text or other elements) and an **end tag** (\`</a>\`). Some elements, called **void elements** (\`<img>\`, \`<input>\`, \`<br>\`, \`<meta>\`, \`<link>\` …), can never have content and have no end tag.

**Attributes** are name/value pairs that configure an element. Some are specific to an element (\`href\` on \`<a>\`), others are **global** and allowed on every element (\`id\`, \`class\`, \`lang\`, \`data-*\` …). Attribute names are case-insensitive in HTML; values are strings.

Each element also belongs to **content categories** that decide where it may appear and what it may contain.`,

  why: `Correct elements and attributes decide whether your page behaves as you expect:

- Invalid nesting (a \`<div>\` inside a \`<p>\`, a \`<button>\` inside an \`<a>\`) is silently "repaired" by the parser or produces nested interactive controls that keyboards and screen readers cannot use reliably.
- Misunderstood **boolean attributes** lead to bugs such as \`disabled="false"\` still disabling a button.
- Confusing the \`value\` **attribute** with the \`value\` **property** causes form-reset and dirty-checking bugs.
- Not escaping user-supplied text when building HTML strings is the root cause of **cross-site scripting (XSS)**, one of the most common web vulnerabilities.`,

  how: `When the tokenizer reads a start tag it collects the tag name (lowercased) and a list of attributes. Attribute values may be double-quoted, single-quoted or unquoted (unquoted values cannot contain spaces, quotes, \`=\`, \`<\`, \`>\` or backticks). If the same attribute appears twice, **the first one wins** and the duplicate is a parse error.

In the DOM, each element node has an **attribute list** (\`getAttribute\`, \`setAttribute\`) and a set of **IDL properties** defined by its interface (\`HTMLInputElement.value\`, \`HTMLAnchorElement.href\`). Many properties **reflect** an attribute: reading \`el.id\` returns the \`id\` attribute, and setting it writes the attribute. Some do not reflect directly: \`input.value\` is the *current* value, while the \`value\` attribute is the *default* value.

Text content is decoded during tokenisation: **character references** such as \`&amp;\`, \`&lt;\` and \`&#x1F600;\` become the characters \`&\`, \`<\` and 😀 in the DOM.`,

  subtopics: [
    {
      title: "Element anatomy, void elements and optional end tags",
      body: `A normal element: \`<p class="lead">Hello</p>\`. A void element: \`<img src="a.png" alt="…">\`. Void elements are: \`area, base, br, col, embed, hr, img, input, link, meta, source, track, wbr\`.

The trailing slash in \`<br />\` is **allowed but ignored** in HTML; it is not a "self-closing" instruction. On a non-void element (\`<div />\`) the slash is ignored too, so the div stays open and swallows following content.

Some end tags are **optional** (\`</p>\`, \`</li>\`, \`</td>\`, \`</tr>\`, \`</option>\` and even \`</html>\`, \`</head>\`, \`</body>\`) because the parser can infer them. Writing them explicitly is still recommended for readability.`,
    },
    {
      title: "Content categories and nesting rules",
      body: `The spec groups elements into **content categories**:

| Category | Examples | Meaning |
|---|---|---|
| Metadata | \`title\`, \`meta\`, \`link\` | configures the document |
| Flow | almost everything in body | can appear in \`<body>\` |
| Sectioning | \`article\`, \`section\`, \`nav\`, \`aside\` | defines scope for headings/landmarks |
| Heading | \`h1\`–\`h6\`, \`hgroup\` | section headings |
| Phrasing | \`span\`, \`a\`, \`em\`, \`img\`, \`input\` | text-level content |
| Interactive | \`a[href]\`, \`button\`, \`input\`, \`select\` | user can interact with it |

Each element has a **content model**. \`<p>\` accepts only phrasing content, so a \`<div>\` or \`<ul>\` inside it ends the paragraph. Interactive content must not contain other interactive content (no \`<button>\` inside \`<a>\`). \`<a>\` is *transparent*: it can wrap block content if its parent allows that content.

> [!NOTE]
> "Block" and "inline" are CSS display values, not HTML categories. HTML5 replaced them with content categories; \`<a>\` wrapping a card of block content is valid.`,
    },
    {
      title: "Global attributes",
      body: `Allowed on every HTML element:

- \`id\`: unique in the document; used by fragment links (\`#pricing\`), \`<label for>\` and ARIA references.
- \`class\`: space-separated tokens for CSS and scripts (\`el.classList\`).
- \`data-*\`: custom data for scripts; available via \`el.dataset\` with kebab-case names converted to camelCase (\`data-user-id\` → \`dataset.userId\`).
- \`hidden\`: element is not relevant and is not rendered (\`display: none\` via the UA stylesheet). \`hidden="until-found"\` keeps content findable by find-in-page.
- \`lang\` and \`dir\` (\`ltr\`, \`rtl\`, \`auto\`): language and text direction.
- \`title\`: advisory tooltip; not reliably exposed to touch or keyboard users, so never use it for essential information.
- \`tabindex\`: \`0\` adds an element to the tab order, \`-1\` makes it focusable by script only; positive values are an anti-pattern.
- Also: \`style\`, \`inert\`, \`popover\`, \`autofocus\`, \`contenteditable\`, \`draggable\`, \`spellcheck\`, \`translate\`, \`accesskey\`.`,
    },
    {
      title: "Boolean attributes and attributes vs properties",
      body: `A **boolean attribute** is true when *present* and false when *absent*. Its value is irrelevant: \`disabled\`, \`disabled=""\`, \`disabled="disabled"\` and even \`disabled="false"\` all disable the control. To turn it off, **remove** the attribute (\`el.removeAttribute("disabled")\` or \`el.disabled = false\`).

Many DOM properties reflect attributes, but not all in the same shape:

- \`el.href\` returns an **absolute URL**; \`el.getAttribute("href")\` returns the raw string.
- \`input.value\` is the live current value; the \`value\` attribute (\`input.defaultValue\`) is the initial value used by form reset.
- \`checkbox.checked\` is live state; the \`checked\` attribute is \`defaultChecked\`.`,
      code: {
        language: "html",
        code: `<button disabled="false">Still disabled!</button>
<input value="initial">  <!-- typing changes .value, not the attribute -->`,
      },
    },
    {
      title: "Character references and escaping",
      body: `Some characters have special meaning in markup. In text and attribute values, write them as **character references**:

| Character | Named | Numeric |
|---|---|---|
| \`&\` | \`&amp;\` | \`&#38;\` |
| \`<\` | \`&lt;\` | \`&#60;\` |
| \`>\` | \`&gt;\` | \`&#62;\` |
| \`"\` | \`&quot;\` | \`&#34;\` |
| \`'\` | \`&apos;\` | \`&#39;\` |
| non-breaking space | \`&nbsp;\` | \`&#160;\` |

With UTF-8 you can type characters like \`é\` or \`€\` directly; references are only *needed* for markup-significant characters. When inserting **untrusted** data into HTML, escape \`& < > " '\`, or better, use DOM APIs (\`textContent\`) or a framework that escapes automatically.`,
    },
  ],

  syntax: {
    body: "Element and attribute syntax. Attribute values should always be quoted; double quotes are conventional.",
    code: {
      language: "html",
      code: `<!-- start tag with attributes, content, end tag -->
<a href="/pricing" class="nav-link is-active" data-track-id="nav-pricing">Pricing</a>

<!-- void element: no content, no end tag -->
<img src="/logo.svg" alt="Acme" width="120" height="40">

<!-- boolean attributes: presence = true -->
<input type="email" name="email" required autofocus>

<!-- global attributes -->
<p lang="fr" dir="ltr" title="Greeting" hidden>Bonjour</p>

<!-- character references -->
<p>Tom &amp; Jerry use &lt;div&gt; tags &mdash; 5&nbsp;km</p>`,
    },
  },

  examples: [
    {
      id: "void-slash",
      title: "The self-closing slash does nothing",
      level: "basic",
      language: "html",
      code: `<br />           <!-- fine: br is void, slash ignored -->
<div class="icon" />
<p>This paragraph ends up INSIDE the div.</p>`,
      explanation: "HTML has no self-closing syntax for normal elements. `<div />` is treated as `<div>`, so the following paragraph becomes its child until a `</div>` (or the end of the parent) closes it. This is a common bug when copying JSX or SVG habits into HTML.",
    },
    {
      id: "escape-html",
      title: "Escaping untrusted text before building HTML",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => map[ch]);
}

const comment = '<img src=x onerror="alert(1)">';
console.log(escapeHtml(comment));
console.log(escapeHtml("Fish & Chips"));
console.log("<p>" + escapeHtml("a < b") + "</p>");`,
      expectedOutput: `&lt;img src=x onerror=&quot;alert(1)&quot;&gt;
Fish &amp; Chips
<p>a &lt; b</p>`,
      explanation: "Replacing `&` is safe to do in the same pass because each character is replaced exactly once. The escaped comment is displayed as text instead of creating an `<img>` whose `onerror` handler would run attacker code. In the DOM, prefer `el.textContent = text`, which never parses HTML.",
    },
    {
      id: "dataset-names",
      title: "How data-* names map to dataset keys",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// The spec: drop "data-", then turn each "-" followed by a lowercase
// ASCII letter into the uppercase letter.
function toDatasetKey(attr) {
  return attr.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

console.log(toDatasetKey("data-user-id"));
console.log(toDatasetKey("data-id"));
console.log(toDatasetKey("data-api-v2-url"));
console.log(toDatasetKey("data-2fa")); // digits are not uppercased`,
      expectedOutput: `userId
id
apiV2Url
2fa`,
      explanation: "This is why `<div data-user-id=\"42\">` is read as `el.dataset.userId` in JavaScript and selected as `[data-user-id]` in CSS. Values in `dataset` are always strings, so convert numbers explicitly.",
    },
    {
      id: "boolean-attributes",
      title: "Boolean attributes: presence is what counts",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Model of how a browser reads a boolean attribute from an attribute list.
const booleanAttrs = new Set(["disabled", "checked", "required", "hidden", "readonly", "multiple"]);

function reflect(attrs, name) {
  if (booleanAttrs.has(name)) return Object.hasOwn(attrs, name); // value ignored
  return attrs[name] ?? null;
}

const button = { disabled: "false", type: "submit" };
console.log(reflect(button, "disabled"));
console.log(reflect({ type: "button" }, "disabled"));
console.log(reflect({ checked: "" }, "checked"));
console.log(reflect(button, "type"));`,
      expectedOutput: `true
false
true
submit`,
      explanation: "`disabled=\"false\"` still disables the button because the property reflects *presence*. Frameworks such as React handle this by removing the attribute when you pass `disabled={false}`; in plain DOM code use `el.disabled = false` or `removeAttribute`.",
    },
    {
      id: "real-world-card",
      title: "Real-world: a clickable product card with valid nesting",
      level: "real-world",
      language: "html",
      code: `<article class="card" data-product-id="sku-1042">
  <h3 class="card__title">
    <a href="/products/sku-1042" class="card__link">Trail Runner 2</a>
  </h3>
  <img src="/img/trail-runner.webp" alt="" width="320" height="240" loading="lazy">
  <p class="card__price">&pound;89.00</p>
  <button type="button" class="card__wishlist" aria-pressed="false">
    Add to wishlist
  </button>
</article>`,
      explanation: "Wrapping the whole card in `<a>` would put the wishlist `<button>` inside a link, which is invalid nested interactive content. Instead the heading contains the link, and CSS can stretch the link's click area over the card with a pseudo-element (`.card__link::after { content: \"\"; position: absolute; inset: 0 }`). The image is decorative here (`alt=\"\"`) because the title already names the product. `data-product-id` gives scripts a hook without abusing classes.",
    },
  ],

  internals: `### Attribute storage

Each element owns a list of \`Attr\` nodes. \`getAttribute\` is a lookup in that list; IDL properties are getters and setters defined on the element's interface (\`HTMLInputElement\`, \`HTMLAnchorElement\` …). **Reflection** rules in the spec define how each property maps to an attribute: as a string, a boolean (presence), a number with a default (\`maxLength\` returns \`-1\` when missing), an enumerated value with invalid-value defaults (\`input.type = "banana"\` reads back as \`"text"\`), or a URL resolved against the document's base URL (\`a.href\`).

### Class and id lookups

Browsers index elements by \`id\` and \`class\` so that \`getElementById\` and class selectors are fast. Duplicate ids are not an error the browser reports, but \`getElementById\` returns only the first match, and \`<label for>\` and ARIA references point to the first one, which breaks forms and accessibility.

### Character reference decoding

The tokenizer has a dedicated *character reference state*. Named references are matched against a table of more than 2,000 names (longest match wins). For legacy reasons, some names like \`&amp\` work without a semicolon in text, which is why \`?a=1&copy=2\` in an attribute could historically turn into \`?a=1©=2\`. Always escape \`&\` in URLs inside attributes, or rely on the spec's rule that references without a semicolon are *not* decoded in attributes when followed by \`=\` or alphanumerics.

> [!NOTE]
> XHTML required lowercase names, quoted values and \`<br />\`. HTML5 dropped those requirements for \`text/html\` documents; the slash is tolerated only for compatibility.`,

  mistakes: [
    {
      title: "Setting a boolean attribute to \"false\"",
      explanation: "Any presence of a boolean attribute means true. Remove the attribute instead.",
      wrong: { language: "html", code: `<input type="checkbox" checked="false">  <!-- renders checked -->` },
      right: { language: "html", code: `<input type="checkbox">                  <!-- unchecked -->` },
    },
    {
      title: "Nesting interactive elements",
      explanation: "A `<button>` inside an `<a>` (or vice versa) is invalid. Clicks hit unpredictable targets, and assistive technology may expose only one of them.",
      wrong: { language: "html", code: `<a href="/item/1">\n  Item 1 <button>Delete</button>\n</a>` },
      right: { language: "html", code: `<div class="row">\n  <a href="/item/1">Item 1</a>\n  <button type="button">Delete</button>\n</div>` },
    },
    {
      title: "Block elements inside a paragraph",
      explanation: "`<p>` accepts only phrasing content. The parser closes the paragraph when it meets `<div>`, `<ul>` or a heading, leaving an empty `<p>` at the end.",
      wrong: { language: "html", code: `<p>Features:\n  <ul><li>Fast</li></ul>\n</p>` },
      right: { language: "html", code: `<p>Features:</p>\n<ul><li>Fast</li></ul>` },
    },
    {
      title: "Building HTML from user input without escaping",
      explanation: "Concatenating untrusted strings into `innerHTML` allows script injection (XSS). Use `textContent`, escape the five special characters, or let a framework render text.",
      wrong: { language: "javascript", code: `list.innerHTML += "<li>" + comment.text + "</li>";` },
      right: { language: "javascript", code: `const li = document.createElement("li");\nli.textContent = comment.text;\nlist.append(li);` },
    },
  ],

  bestPractices: [
    "Always quote attribute values with double quotes, even when unquoted would parse.",
    "Write explicit end tags for non-void elements, even where optional, for readable diffs and fewer nesting surprises.",
    "Keep `id` values unique; prefer classes for styling and ids for fragment links, labels and ARIA references.",
    "Use `data-*` attributes for script hooks and state, not invented attributes or classes that look like styles.",
    "Toggle boolean attributes by adding/removing them (or via properties), never by setting the string \"false\".",
    "Never put untrusted text into HTML without escaping; prefer `textContent` and framework rendering.",
  ],

  interview: [
    {
      question: "What is the difference between an HTML attribute and a DOM property?",
      answer: "Attributes are part of the markup and live in the element's attribute list as strings. Properties are JavaScript members of the DOM object. Many properties reflect attributes (`id`, `className`), possibly transforming them (`href` becomes absolute, `type` normalises invalid values). Some diverge: `input.value` is the live value while the `value` attribute is the default value (`defaultValue`), used when the form resets.",
      level: "intermediate",
    },
    {
      question: "What are void elements? Is `<br />` self-closing?",
      answer: "Void elements (img, input, br, hr, meta, link, source, track, wbr, area, base, col, embed) cannot have content or an end tag. The trailing slash is permitted on them but has no effect. On non-void elements the slash is ignored, so `<div />` opens a div that is not closed.",
      level: "beginner",
    },
    {
      question: "How do boolean attributes work?",
      answer: "Presence means true, absence means false. The value is ignored, so `disabled=\"false\"` disables. Valid forms are the bare name, an empty value, or the attribute's own name. To disable, remove the attribute or set the reflecting property to false.",
      level: "beginner",
    },
    {
      question: "How would you safely display user-generated text in a page?",
      answer: "Insert it as text, not HTML: `textContent`, `createTextNode`, or a framework's normal text interpolation (React, Vue and Angular escape by default). If HTML strings are unavoidable, escape `& < > \" '`, and if rich HTML is required, sanitise it with a vetted library (DOMPurify) or the HTML Sanitizer API where supported, plus a Content-Security-Policy.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "dataset-key",
      title: "Convert data-* attribute names to dataset keys",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `toDatasetKey(attrName)` that converts a `data-*` attribute name to the camelCase key used by `element.dataset`. Remove the `data-` prefix, then replace every `-` followed by a lowercase ASCII letter with the uppercase letter. Hyphens not followed by a lowercase letter stay as they are. If the name does not start with `data-`, return `null`.",
      requirements: ["Return null for non data-* names", "Only `-` + lowercase letter is converted", "Return a string"],
      input: `toDatasetKey("data-user-id")`,
      expectedOutput: `"userId"`,
      starter: `function toDatasetKey(attrName) {
  return attrName;
}
`,
      hints: [
        "Check the prefix with `startsWith(\"data-\")`.",
        "A regular expression `/-([a-z])/g` with a replacer function can uppercase the captured letter.",
      ],
      tests: [
        { description: "data-user-id → userId", call: `toDatasetKey("data-user-id")`, expected: "userId" },
        { description: "data-id → id", call: `toDatasetKey("data-id")`, expected: "id" },
        { description: "non data attribute → null", call: `toDatasetKey("aria-label")`, expected: null },
        { description: "digits after hyphen unchanged", call: `toDatasetKey("data-step-2")`, expected: "step-2" },
        { description: "multiple segments", call: `toDatasetKey("data-api-base-url")`, expected: "apiBaseUrl", hidden: true },
      ],
      solution: `function toDatasetKey(attrName) {
  if (!attrName.startsWith("data-")) return null;
  return attrName.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}`,
      explanation: "The DOMStringMap algorithm in the spec does exactly this transformation. Knowing it lets you move between `[data-api-base-url]` in CSS and `dataset.apiBaseUrl` in JavaScript without guessing.",
    },
    {
      kind: "code",
      id: "escape-attribute",
      title: "Render a start tag safely",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `startTag(name, attrs)` that returns an HTML start tag string. `attrs` is an object whose values are strings, `true`, `false`, `null` or `undefined`. Strings render as `name=\"escaped value\"` (escape `&`, `<`, `>`, `\"` and `'` as `&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`). `true` renders a bare boolean attribute (`disabled`). `false`, `null` and `undefined` omit the attribute entirely. Keep the object's key order and separate attributes with single spaces.",
      requirements: ["Escape the five special characters in values", "Boolean true → bare attribute", "false/null/undefined → omitted"],
      input: `startTag("input", { type: "text", value: 'say "hi"', disabled: true, required: false })`,
      expectedOutput: `'<input type="text" value="say &quot;hi&quot;" disabled>'`,
      starter: `function startTag(name, attrs) {
  const parts = Object.entries(attrs).map(([k, v]) => k + '="' + v + '"');
  return "<" + name + " " + parts.join(" ") + ">";
}
`,
      hints: [
        "Filter out entries whose value is `false`, `null` or `undefined` first.",
        "Map `true` to just the key; map strings to `key=\"…\"` with escaping. Only add a space before attributes if there are any.",
      ],
      tests: [
        { description: "escapes and handles booleans", call: `startTag("input", { type: "text", value: 'say "hi"', disabled: true, required: false })`, expected: `<input type="text" value="say &quot;hi&quot;" disabled>` },
        { description: "no attributes", call: `startTag("p", {})`, expected: "<p>" },
        { description: "null and undefined omitted", call: `startTag("a", { href: "/x?a=1&b=2", title: null, target: undefined })`, expected: `<a href="/x?a=1&amp;b=2">` },
        { description: "escapes < > and single quote", call: `startTag("div", { "data-note": "<b>'x'</b>" })`, expected: `<div data-note="&lt;b&gt;&#39;x&#39;&lt;/b&gt;">` },
        { description: "all attributes false", call: `startTag("button", { disabled: false })`, expected: "<button>", hidden: true },
      ],
      solution: `function escapeAttr(value) {
  return value.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

function startTag(name, attrs) {
  const parts = [];
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue;
    parts.push(value === true ? key : key + '="' + escapeAttr(String(value)) + '"');
  }
  return "<" + name + (parts.length ? " " + parts.join(" ") : "") + ">";
}`,
      explanation: "This is the core of every server-side template engine. Escaping prevents a value from closing the attribute and injecting new ones (`\" onmouseover=\"…`). Treating booleans by presence matches HTML's boolean attribute semantics, which is also how frameworks render `disabled={false}`.",
    },
    {
      kind: "self-check",
      id: "fix-the-markup",
      title: "Find and fix invalid nesting and attributes",
      difficulty: "medium",
      language: "html",
      prompt: `Fix every problem in this snippet, then run it through the W3C Nu HTML Checker to confirm.

\`\`\`html
<p class=intro>Our plans:
  <ul><li>Basic</li><li>Pro</li></ul>
</p>
<a href="/signup"><button>Sign up</button></a>
<div id="plan" /><div id="plan">Pro</div>
<input type="checkbox" checked="false" name="terms"> I agree
<p>Prices < £10 & free shipping</p>
\`\`\``,
      requirements: ["Valid nesting", "Unique ids", "Correct boolean attributes", "Escaped special characters", "A label for the checkbox"],
      hints: [
        "Which content model does `<p>` have? Can interactive content nest?",
        "Look for duplicate ids, a self-closing div, a boolean attribute set to \"false\" and raw `<`/`&` in text.",
      ],
      checklist: [
        "The list is no longer inside the paragraph",
        "The sign-up control is a single element (either a link styled as a button or a button in a form), not a button inside a link",
        "No `<div ... />`; each div is explicitly closed and ids are unique",
        "The checkbox has no `checked` attribute and is associated with a `<label>`",
        "`<` and `&` in text are written as `&lt;` and `&amp;`",
        "Attribute values are quoted",
        "The Nu checker reports no errors",
      ],
      solution: `<p class="intro">Our plans:</p>
<ul><li>Basic</li><li>Pro</li></ul>
<a href="/signup" class="button">Sign up</a>
<div id="plan-basic"></div><div id="plan-pro">Pro</div>
<label><input type="checkbox" name="terms"> I agree</label>
<p>Prices &lt; £10 &amp; free shipping</p>`,
      explanation: "Paragraphs only accept phrasing content, interactive elements must not nest, `/>` does not close non-void elements, boolean attributes are true when present, and markup-significant characters must be escaped. Navigation to another page is a link's job, so a link styled as a button is the right element.",
    },
  ],

  quiz: [
    {
      id: "q-disabled-false",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What happens when this button renders?",
      code: { language: "html", code: `<button disabled="false">Save</button>` },
      options: ["It is enabled", "It is disabled", "The browser throws an error", "It is hidden"],
      answer: 1,
      optionNotes: ["The string \"false\" is irrelevant; presence is what counts.", null, "HTML never throws on attribute values.", "`disabled` does not hide anything."],
      explanation: "`disabled` is a boolean attribute: presence means true regardless of value.",
    },
    {
      id: "q-void",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these are void elements? (Select all that apply)",
      options: ["<img>", "<input>", "<div>", "<br>", "<span>", "<meta>"],
      answers: [0, 1, 3, 5],
      explanation: "Void elements cannot have content: area, base, br, col, embed, hr, img, input, link, meta, source, track, wbr.",
    },
    {
      id: "q-value-prop",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A user types \"Bob\" into `<input value=\"Ada\">`. What do `input.value` and `input.getAttribute(\"value\")` return?",
      options: ["\"Bob\" and \"Bob\"", "\"Ada\" and \"Ada\"", "\"Bob\" and \"Ada\"", "\"Ada\" and \"Bob\""],
      answer: 2,
      explanation: "The `value` property is the live value. The attribute is the default value (`defaultValue`) and is not changed by typing; form reset restores it.",
    },
    {
      id: "q-dataset",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In JavaScript, `<li data-order-total=\"42\">` is read as `li.dataset.____`. Fill in the key.",
      accepted: ["orderTotal"],
      explanation: "`data-` is dropped and `-t` becomes `T`: `orderTotal`. The value is the string \"42\".",
    },
    {
      id: "q-div-in-p",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "`<p><div>Text</div></p>` produces a paragraph element that contains a div.",
      answer: false,
      explanation: "`<p>` only allows phrasing content. The `<div>` start tag closes the paragraph, and the stray `</p>` creates a second, empty paragraph.",
    },
    {
      id: "q-tabindex",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does `tabindex=\"-1\"` do?",
      options: ["Removes the element from the DOM", "Makes the element focusable by script but not reachable with Tab", "Puts the element first in the tab order", "Disables the element"],
      answer: 1,
      explanation: "`-1` allows `el.focus()` (useful for headings or dialogs you move focus to) without adding a Tab stop. `0` adds it to the natural tab order; positive values reorder and should be avoided.",
    },
  ],

  recap: [
    "Elements = start tag + attributes + content + end tag; void elements have neither content nor end tag.",
    "`/>` is ignored in HTML; `<div />` is an unclosed div.",
    "Content models decide nesting: `<p>` takes phrasing content only; interactive elements must not nest.",
    "Global attributes (id, class, data-*, hidden, lang, dir, tabindex, title) work on every element.",
    "Boolean attributes are true when present, whatever the value.",
    "Properties may differ from attributes: `value` vs `defaultValue`, absolute `href`.",
    "Escape `& < > \" '` in untrusted content, or use `textContent`.",
  ],

  flashcards: [
    { id: "fc-void", kind: "definition", front: "What is a void element?", back: "An element that cannot have content or an end tag, e.g. `img`, `input`, `br`, `meta`, `link`." },
    { id: "fc-boolean", kind: "mistake", front: "Does `checked=\"false\"` uncheck a checkbox?", back: "No. Boolean attributes are true when present. Remove the attribute." },
    { id: "fc-dataset", kind: "syntax", front: "How is `data-user-id` accessed in JS?", back: "`el.dataset.userId` (always a string)." },
    { id: "fc-p-model", kind: "concept", front: "What may a `<p>` contain?", back: "Only phrasing content (text, `a`, `em`, `span`, `img` …). Block-level elements close it." },
    { id: "fc-value", kind: "interview", front: "`value` attribute vs `value` property?", back: "Attribute = default value (`defaultValue`); property = current live value." },
  ],

  references: [
    { label: "MDN: HTML elements reference", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements" },
    { label: "MDN: Global attributes", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes" },
    { label: "WHATWG HTML: Content models", url: "https://html.spec.whatwg.org/multipage/dom.html#content-models" },
    { label: "OWASP: Cross Site Scripting Prevention Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html" },
  ],
};

export default lesson;
