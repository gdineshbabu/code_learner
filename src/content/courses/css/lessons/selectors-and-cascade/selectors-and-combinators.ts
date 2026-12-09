import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "selectors-and-combinators",
  title: "Selectors and Combinators",
  level: "beginner",
  minutes: 30,
  summary: "Target exactly the elements you mean with type, class, id, attribute and universal selectors, combinators, selector lists and native CSS nesting.",
  objectives: [
    "Write simple, compound and complex selectors",
    "Use attribute selectors including prefix, suffix, substring and case-insensitive matching",
    "Choose the right combinator: descendant, child, next-sibling or subsequent-sibling",
    "Use selector lists and native nesting without unintended side effects",
  ],
  keyConcepts: ["Type / class / id selectors", "Attribute selectors", "Compound selector", "Combinators", "Selector list", "Native nesting (&)", "Right-to-left matching"],

  what: `A **CSS rule** is a selector plus a block of declarations. The **selector** decides which elements the declarations apply to.

- **Simple selectors** match one condition: \`p\` (type), \`.card\` (class), \`#main\` (id), \`[type="email"]\` (attribute), \`*\` (universal), plus pseudo-classes covered in the next lesson.
- A **compound selector** chains simple selectors with no spaces, meaning *all* must match the same element: \`button.primary[disabled]\`.
- A **complex selector** joins compound selectors with **combinators** that describe relationships: descendant (space), child (\`>\`), next-sibling (\`+\`) and subsequent-sibling (\`~\`).
- A **selector list** separates selectors with commas: \`h1, h2, h3\`.`,

  why: `Selectors are how CSS connects to HTML. Selectors that are too broad style things you did not intend (\`div p\` hits every paragraph in every div); selectors that are too specific or long are fragile and hard to override (\`body main .content ul li a\`). Good selectors keep styles predictable as the markup evolves.

Selectors are also used outside CSS: \`document.querySelector\`, testing libraries, Playwright locators, and \`Element.matches()\` all use the same syntax, so fluency pays off in JavaScript too.`,

  how: `For each element, the browser's style engine checks which rules' selectors match. Engines evaluate complex selectors **right to left**: the rightmost compound selector (the *key selector*) is checked first, because it quickly rules out most elements. For \`.nav a\`, the engine first asks "is this an \`a\`?" and only then walks up the ancestors looking for \`.nav\`.

Matching is purely structural: selectors see the DOM tree (element names, attributes, position among siblings, state), never the rendered layout. The rules that match are then sorted by the **cascade** (origin, layers, specificity, order), which is the subject of a later lesson.`,

  subtopics: [
    {
      title: "Type, class, id and universal selectors",
      body: `- **Type**: \`article\` matches every \`<article>\`. Good for base styles.
- **Class**: \`.badge\` matches elements whose \`class\` attribute contains the word \`badge\`. Classes are reusable and the workhorse of component styling.
- **ID**: \`#checkout\` matches the element with that id. IDs must be unique per page and have very high specificity, so they are rarely used for styling; they are great for fragment links and \`aria-*\` references.
- **Universal**: \`*\` matches everything; common in resets like \`*, *::before, *::after { box-sizing: border-box; }\`.

Class and id matching is case-sensitive in standards mode: \`.Card\` does not match \`class="card"\`.`,
    },
    {
      title: "Attribute selectors",
      body: `| Selector | Matches when the attribute… |
|---|---|
| \`[href]\` | exists |
| \`[type="email"]\` | equals the value exactly |
| \`[class~="new"]\` | is a space-separated list containing \`new\` |
| \`[lang|="en"]\` | is \`en\` or starts with \`en-\` |
| \`[href^="https://"]\` | starts with the value |
| \`[href$=".pdf"]\` | ends with the value |
| \`[href*="example"]\` | contains the value |
| \`[href$=".PDF" i]\` | matches case-insensitively (\`s\` forces case-sensitive) |

Attribute selectors are ideal for styling by state that already exists in HTML or ARIA: \`[aria-expanded="true"]\`, \`[data-state="open"]\`, \`[disabled]\`.`,
      code: {
        language: "css",
        code: `a[href^="http"]:not([href*="acme.dev"])::after { content: " ↗"; }  /* external links */
a[href$=".pdf" i]::after { content: " (PDF)"; }
button[aria-pressed="true"] { background: #1d4ed8; color: white; }`,
      },
    },
    {
      title: "Combinators",
      body: `- **Descendant** \`A B\`: B anywhere inside A (any depth).
- **Child** \`A > B\`: B is a direct child of A.
- **Next-sibling** \`A + B\`: B immediately follows A with the same parent.
- **Subsequent-sibling** \`A ~ B\`: B follows A (not necessarily immediately) with the same parent.

Combinators only look **down** (descendants) or **forward** (later siblings). Selecting a parent or a previous sibling is possible with \`:has()\` (covered in the next lesson).`,
    },
    {
      title: "Selector lists, forgiving lists and native nesting",
      body: `In a plain selector list, **one invalid selector invalidates the whole rule**: \`h1, p:unknown-thing { color: red }\` styles nothing. \`:is()\` and \`:where()\` take *forgiving* selector lists that just drop invalid entries.

Native **CSS nesting** (Baseline since 2023) lets you nest rules inside rules. \`&\` refers to the parent selector; nested selectors without \`&\` are treated as descendants. Nested selectors behave like \`:is()\` around the parent, which affects specificity.`,
      code: {
        language: "css",
        code: `.card {
  padding: 1rem;

  & h2 { margin-top: 0; }          /* .card h2 */
  &.featured { border-color: gold; } /* .card.featured */
  &:hover { box-shadow: 0 2px 8px #0002; }

  @media (width >= 48rem) {
    padding: 2rem;                   /* nested media query */
  }
}`,
      },
    },
  ],

  syntax: {
    body: "Anatomy of a rule with a complex selector:",
    code: {
      language: "css",
      code: `/*  compound        combinator  compound (key selector)  */
    nav.primary      >          a[aria-current="page"]   {
      font-weight: 700;        /* declaration: property: value; */
      text-decoration: underline;
    }

/* selector list: the same declarations for several selectors */
h1, h2, h3 { line-height: 1.2; }`,
    },
  },

  examples: [
    {
      id: "basic-selectors",
      title: "Type, class and compound selectors",
      level: "basic",
      language: "html",
      code: `<style>
  p { color: #333; }
  .note { border-left: 4px solid #2563eb; padding-left: 0.75rem; }
  p.note.warning { border-color: #dc2626; }
</style>

<p>Plain paragraph</p>
<p class="note">A note</p>
<p class="note warning">A warning note</p>
<div class="note warning">A warning div</div>`,
      explanation: "All paragraphs are dark grey. Both `.note` elements get a blue left border. Only the paragraph with *both* classes gets the red border: `p.note.warning` is a compound selector requiring all three conditions on one element, so the div is not matched by it and keeps the blue border.",
    },
    {
      id: "combinators",
      title: "Descendant vs child vs sibling",
      level: "intermediate",
      language: "html",
      code: `<style>
  .menu a { color: blue; }         /* any depth */
  .menu > li { list-style: none; } /* direct children only */
  h2 + p { font-size: 1.125rem; }  /* first paragraph after an h2 */
  h2 ~ p { margin-left: 1rem; }    /* every later sibling paragraph */
</style>
<ul class="menu">
  <li><a href="/">Home</a>
    <ul><li><a href="/team">Team</a></li></ul>
  </li>
</ul>
<h2>Intro</h2><p>Lead</p><p>Body</p>`,
      explanation: "Both links are blue because they are descendants of `.menu`. Only the outer `li` loses its bullet: the nested `li` is a grandchild, not a child. `Lead` is the next sibling of the h2 so it is larger; both paragraphs are subsequent siblings, so both are indented.",
    },
    {
      id: "matcher-js",
      title: "A tiny compound-selector matcher",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Parse "tag.class1.class2[attr=value]" (simplified) and test an element object.
function parse(selector) {
  const tag = (selector.match(/^[a-z][a-z0-9-]*/i) || [null])[0];
  const classes = [...selector.matchAll(/\\.([\\w-]+)/g)].map((m) => m[1]);
  const attrs = [...selector.matchAll(/\\[([\\w-]+)(?:="([^"]*)")?\\]/g)].map((m) => ({ name: m[1], value: m[2] }));
  return { tag, classes, attrs };
}

function matches(el, selector) {
  const s = parse(selector);
  if (s.tag && s.tag !== el.tag) return false;
  if (!s.classes.every((c) => el.classes.includes(c))) return false;
  return s.attrs.every((a) => a.name in el.attrs && (a.value === undefined || el.attrs[a.name] === a.value));
}

const button = { tag: "button", classes: ["btn", "primary"], attrs: { type: "submit", disabled: "" } };
console.log(matches(button, "button.btn"));
console.log(matches(button, ".primary[disabled]"));
console.log(matches(button, "button[type=\\"reset\\"]"));
console.log(matches(button, "a.btn"));`,
      expectedOutput: `true
true
false
false`,
      explanation: "A compound selector is an AND of simple selectors on one element. This is what `element.matches()` does natively (with full syntax support). Real engines pre-parse selectors into structures like this once, then match them against many elements.",
    },
    {
      id: "nav-current",
      title: "Real-world: styling a navigation from existing HTML state",
      level: "real-world",
      language: "css",
      code: `.site-nav {
  & ul { display: flex; gap: 1rem; list-style: none; padding: 0; }
  & a { color: inherit; text-decoration: none; padding-block: 0.5rem; }
  & a:hover { text-decoration: underline; }
  & a[aria-current="page"] {
    font-weight: 700;
    border-bottom: 3px solid currentColor;
  }
  & a[href^="http"]::after { content: " ↗"; }
}`,
      explanation: "The active link is styled with `[aria-current=\"page\"]`, so the same attribute that tells screen readers \"current page\" drives the visual style: no extra `.active` class to keep in sync. External links are marked by their `href` prefix. Nesting keeps all navigation styles scoped under `.site-nav`.",
    },
  ],

  internals: `### Right-to-left matching and bloom filters

Browsers build an index of rules keyed by the rightmost compound selector's id, class, tag or attribute. For each element, only rules in its buckets (plus universal ones) are tested. For descendant combinators, Blink and WebKit keep a **bloom filter** of ancestor ids, classes and tags while walking the DOM, so "does any ancestor have \`.nav\`?" can often be answered without walking up at all.

### Selector performance in practice

Modern engines match selectors extremely fast; for typical sites selector complexity is rarely the bottleneck. What matters more is **how many elements are restyled** when something changes (style invalidation). Engines track which selectors depend on which classes/attributes so that toggling a class only restyles affected elements. Very broad selectors involving \`:has()\` or sibling combinators can widen invalidation.

### Invalid selectors

The parser drops a whole style rule if its selector list contains any invalid selector. This is why vendor-prefixed pseudo-classes must not be combined in one list (\`::-webkit-input-placeholder, ::-moz-placeholder\` would fail in every browser that does not know one of them).`,

  mistakes: [
    {
      title: "Over-qualified, deeply nested selectors",
      explanation: "Long chains tie CSS to exact DOM structure and raise specificity, making overrides painful.",
      wrong: { language: "css", code: `body div#content ul.list li a.link { color: teal; }` },
      right: { language: "css", code: `.list-link { color: teal; }` },
    },
    {
      title: "Confusing compound and descendant selectors",
      explanation: "A single space changes the meaning completely: `.card.active` is one element with both classes; `.card .active` is an `.active` element inside a `.card`.",
      wrong: { language: "css", code: `.tab .selected { font-weight: bold; } /* meant: a tab that is selected */` },
      right: { language: "css", code: `.tab.selected { font-weight: bold; }` },
    },
    {
      title: "One invalid selector killing a list",
      explanation: "An unsupported or misspelled selector in a list discards the whole rule. Split risky selectors into separate rules or wrap them in `:is()`.",
      wrong: { language: "css", code: `input:focus, input:foucs-visible { outline: 2px solid; } /* typo kills both */` },
      right: { language: "css", code: `:is(input:focus, input:foucs-visible) { outline: 2px solid; } /* forgiving list */` },
    },
  ],

  bestPractices: [
    "Style mostly with single classes; keep selectors short and flat.",
    "Avoid id selectors for styling; reserve ids for anchors, labels and ARIA references.",
    "Use attribute selectors to style existing state (`[aria-expanded=\"true\"]`, `[disabled]`) instead of duplicating it in classes.",
    "Prefer the child combinator when you mean direct children, to avoid leaking styles into nested components.",
    "Keep nesting shallow (one or two levels) so the generated selectors stay readable.",
  ],

  interview: [
    {
      question: "Why do browsers match selectors from right to left?",
      answer: "Most elements fail the rightmost (key) selector immediately, so checking it first discards candidates cheaply. Matching left to right would require exploring many descendant paths from each ancestor. Combined with rule hashing by key selector and ancestor bloom filters, this keeps matching fast.",
      level: "intermediate",
    },
    {
      question: "What is the difference between `A B`, `A > B`, `A + B` and `A ~ B`?",
      answer: "Descendant (B anywhere inside A), child (B directly inside A), next-sibling (B immediately after A with the same parent) and subsequent-sibling (any B after A with the same parent).",
      level: "beginner",
    },
    {
      question: "What happens when a selector list contains an invalid selector?",
      answer: "The entire rule is dropped, because the selector list is parsed as a whole. `:is()` and `:where()` accept forgiving selector lists where invalid entries are ignored instead.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "attribute-match",
      title: "Implement attribute selector operators",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `attrMatches(value, op, expected, caseInsensitive = false)` that returns whether an attribute value matches an attribute selector operator. `op` is one of `\"=\"`, `\"~=\"`, `\"|=\"`, `\"^=\"`, `\"$=\"`, `\"*=\"`. If `value` is `null` (attribute missing) return false. With `caseInsensitive`, compare lowercase versions. Per the spec, `^=`, `$=` and `*=` with an **empty** expected value match nothing, and `~=` never matches an expected value containing whitespace or an empty string.",
      requirements: ["Support all six operators", "Handle a missing attribute", "Support the i flag", "Handle empty and whitespace edge cases"],
      input: `attrMatches("btn primary", "~=", "primary")`,
      expectedOutput: "true",
      starter: `function attrMatches(value, op, expected, caseInsensitive = false) {
  return value === expected;
}
`,
      hints: [
        "Normalise first: if caseInsensitive, lowercase both strings.",
        "`~=`: split the value on whitespace and check `includes`. `|=`: equal, or startsWith(expected + \"-\").",
        "Return false early for an empty expected value with `^=`, `$=`, `*=` and `~=`.",
      ],
      tests: [
        { description: "~= finds a word in a list", call: `attrMatches("btn primary", "~=", "primary")`, expected: true },
        { description: "|= matches language subtags", call: `[attrMatches("en-GB", "|=", "en"), attrMatches("english", "|=", "en")]`, expected: [true, false] },
        { description: "prefix, suffix, substring", call: `[attrMatches("https://a.dev/x.pdf", "^=", "https"), attrMatches("https://a.dev/x.pdf", "$=", ".pdf"), attrMatches("https://a.dev/x.pdf", "*=", "a.dev")]`, expected: [true, true, true] },
        { description: "case-insensitive flag", call: `[attrMatches("REPORT.PDF", "$=", ".pdf"), attrMatches("REPORT.PDF", "$=", ".pdf", true)]`, expected: [false, true] },
        { description: "missing attribute and empty expected values", call: `[attrMatches(null, "=", ""), attrMatches("abc", "^=", ""), attrMatches("a b", "~=", "a b"), attrMatches("", "=", "")]`, expected: [false, false, false, true], hidden: true },
      ],
      solution: `function attrMatches(value, op, expected, caseInsensitive = false) {
  if (value === null || value === undefined) return false;
  let v = value;
  let e = expected;
  if (caseInsensitive) {
    v = v.toLowerCase();
    e = e.toLowerCase();
  }
  switch (op) {
    case "=":
      return v === e;
    case "~=":
      if (e === "" || /\\s/.test(e)) return false;
      return v.split(/\\s+/).includes(e);
    case "|=":
      return v === e || v.startsWith(e + "-");
    case "^=":
      return e !== "" && v.startsWith(e);
    case "$=":
      return e !== "" && v.endsWith(e);
    case "*=":
      return e !== "" && v.includes(e);
    default:
      throw new Error("Unknown operator " + op);
  }
}`,
      explanation: "Each operator maps to a string test. The edge cases come straight from the Selectors Level 4 spec: substring operators with an empty value represent nothing, and `~=` matches whole whitespace-separated words, which is exactly how `.class` selectors work internally (`.a` is equivalent to `[class~=\"a\"]`, apart from specificity and case rules).",
    },
    {
      kind: "self-check",
      id: "write-selectors",
      title: "Write precise selectors",
      difficulty: "easy",
      language: "css",
      prompt: `Write one selector for each requirement:
1. Every link that opens a PDF (any letter case).
2. Only the list items that are direct children of \`.steps\`.
3. The paragraph immediately following any \`h2\` inside an \`article\`.
4. Inputs of type checkbox that are disabled.
5. All headings h1–h3 inside \`.prose\`, written with nesting.`,
      requirements: ["One selector per item", "No ids", "Use the most precise combinator"],
      hints: ["The `i` flag goes inside the attribute brackets.", "Use `>` for direct children and `+` for the immediately following sibling."],
      checklist: [
        "1 uses `a[href$=\".pdf\" i]`",
        "2 uses the child combinator: `.steps > li`",
        "3 uses `article h2 + p`",
        "4 is a compound selector: `input[type=\"checkbox\"][disabled]` (or `:disabled`)",
        "5 nests `& :is(h1, h2, h3)` or `& h1, & h2, & h3` inside `.prose { }`",
      ],
      solution: `a[href$=".pdf" i] { }
.steps > li { }
article h2 + p { }
input[type="checkbox"][disabled] { }
.prose {
  & :is(h1, h2, h3) { line-height: 1.2; }
}`,
      explanation: "Each selector expresses exactly the relationship asked for and nothing more, which keeps specificity low and avoids matching nested content unintentionally.",
    },
  ],

  quiz: [
    {
      id: "q-compound",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does `.btn.primary` select?",
      options: ["Elements with class `primary` inside `.btn`", "Elements that have both classes `btn` and `primary`", "Elements with either class", "Nothing; it is invalid"],
      answer: 1,
      explanation: "Without a space, simple selectors form a compound selector that must all match the same element.",
    },
    {
      id: "q-child-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "How many `li` elements turn red?",
      code: { language: "html", code: `<style>.list > li { color: red; }</style>\n<ul class="list">\n  <li>A\n    <ul><li>B</li><li>C</li></ul>\n  </li>\n  <li>D</li>\n</ul>` },
      options: ["1", "2", "4", "0"],
      answer: 1,
      explanation: "Only A and D are direct children of `.list`. B and C are children of the nested `ul`. (B and C still *inherit* red text from A, but the rule itself matches only two elements.)",
    },
    {
      id: "q-sibling",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which combinator selects only the element *immediately* after another sibling? (one character)",
      accepted: ["+"],
      explanation: "`A + B` is the next-sibling combinator; `A ~ B` matches all later siblings.",
    },
    {
      id: "q-invalid-list",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "In `h1, h2:hovr { color: red }`, the `h1` elements are still red.",
      answer: false,
      explanation: "The typo makes the selector list invalid, so the whole rule is dropped and `h1` is not styled either.",
    },
    {
      id: "q-attr",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which selectors match `<a href=\"https://docs.acme.dev/guide.pdf\">`? (Select all that apply)",
      options: ["`a[href^=\"https\"]`", "`a[href$=\".pdf\"]`", "`a[href*=\"acme\"]`", "`a[href=\"guide.pdf\"]`"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "`=` requires the entire value to match."],
      explanation: "Prefix, suffix and substring operators all match; exact equality does not.",
    },
  ],

  recap: [
    "Simple selectors: type, class, id, attribute, universal; compound = several on one element.",
    "Combinators: descendant (space), child (>), next-sibling (+), subsequent-sibling (~).",
    "Attribute operators: =, ~=, |=, ^=, $=, *=, with optional i/s flags.",
    "An invalid selector drops the whole rule; :is()/:where() are forgiving.",
    "Native nesting uses & and keeps related rules together.",
    "Engines match right to left; keep selectors short and class-based.",
  ],

  flashcards: [
    { id: "fc-compound", kind: "concept", front: "`.a.b` vs `.a .b`?", back: "`.a.b`: one element with both classes. `.a .b`: a `.b` descendant of an `.a`." },
    { id: "fc-attr-ops", kind: "syntax", front: "Attribute operators for starts with / ends with / contains?", back: "`^=`, `$=`, `*=`" },
    { id: "fc-rtl", kind: "interview", front: "Which part of a selector is checked first?", back: "The rightmost compound selector (the key selector)." },
    { id: "fc-nesting", kind: "syntax", front: "What does `&.active` inside `.tab { }` compile to?", back: "`.tab.active`" },
  ],

  references: [
    { label: "MDN: CSS selectors", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_selectors" },
    { label: "MDN: Attribute selectors", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/Attribute_selectors" },
    { label: "MDN: CSS nesting", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_nesting" },
    { label: "W3C: Selectors Level 4", url: "https://www.w3.org/TR/selectors-4/" },
  ],
};

export default lesson;
