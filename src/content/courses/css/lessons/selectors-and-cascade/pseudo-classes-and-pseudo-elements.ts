import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "pseudo-classes-and-pseudo-elements",
  title: "Pseudo-classes and Pseudo-elements",
  level: "beginner",
  minutes: 35,
  summary: "Select elements by state and position with pseudo-classes (:hover, :focus-visible, :nth-child, :has) and style parts of elements with pseudo-elements (::before, ::marker, ::placeholder).",
  objectives: [
    "Style interaction and form states with user-action and input pseudo-classes",
    "Select by position with :nth-child(An+B) and its `of S` syntax",
    "Use the logical pseudo-classes :is, :where, :not and :has",
    "Generate and style content with ::before, ::after and other pseudo-elements",
  ],
  keyConcepts: [":hover / :focus-visible", ":nth-child(An+B)", ":is / :where / :not", ":has() (parent selector)", "::before / ::after", "content property", "::marker / ::placeholder / ::selection"],

  what: `A **pseudo-class** (single colon, \`:hover\`) selects elements based on information that is not a simple name or attribute: their **state** (hovered, focused, checked, invalid), their **position** in the tree (first child, every third child), or a **logical condition** (has a checked checkbox inside).

A **pseudo-element** (double colon, \`::before\`) selects a **part** of an element, or creates a box that is not in the DOM: generated content before or after an element's content, the first line, the list marker, the hint shown by an input's placeholder attribute, the selected text.

Rule of thumb: pseudo-classes filter *which* elements match; pseudo-elements target *something inside or attached to* an element.`,

  why: `Without pseudo-classes, interactive states would require JavaScript to add and remove classes on every hover, focus and input change. Pseudo-classes let the browser track state natively and style it immediately, which is faster and works without scripts.

Pseudo-elements let you add decorative details (icons, quotation marks, separators, custom bullets, overlays) without extra markup. \`:has()\`, Baseline since December 2023, finally gives CSS a "parent selector", replacing many JavaScript patterns such as "highlight the card whose checkbox is checked" or "change the layout when the form contains an error".`,

  how: `Pseudo-classes are part of selector matching. The browser keeps per-element state flags (hover, focus, active, checked, validity) and re-evaluates affected selectors when those flags change, restyling only the elements whose matching result changes (style invalidation).

Structural pseudo-classes like \`:nth-child()\` are evaluated from the element's index among its siblings. \`:has()\` is evaluated "upwards": when something changes inside an element, the engine checks whether ancestors' \`:has()\` conditions flipped, which is why it took years to implement efficiently.

Pseudo-elements create **boxes** in the render tree, not DOM nodes. \`::before\` and \`::after\` are inserted as the first and last child box of the element and exist only when \`content\` is not \`none\`. Because they are not in the DOM, they cannot be selected by JavaScript or receive their own event listeners, and generated text is only partially exposed to assistive technology.`,

  subtopics: [
    {
      title: "User-action and focus pseudo-classes",
      body: `- \`:hover\`: pointer is over the element (or a descendant). Touch devices emulate it on tap, so never hide essential information behind hover only.
- \`:active\`: being activated (mouse button down).
- \`:focus\`: has keyboard focus. \`:focus-visible\`: has focus *and* the browser judges a focus indicator should be shown (keyboard navigation, text inputs), so you can style strong rings without showing them on mouse clicks.
- \`:focus-within\`: the element or any descendant has focus, useful for highlighting a whole form row.

Order matters when they share specificity: the classic "LVHA" order for links is \`:link\`, \`:visited\`, \`:hover\`, \`:active\`. \`:visited\` is deliberately limited to colour properties for privacy (to stop sites sniffing your history).`,
    },
    {
      title: "Structural pseudo-classes and An+B",
      body: `\`:nth-child(An+B)\` matches elements whose 1-based index among siblings equals \`An+B\` for some n ≥ 0:

| Selector | Matches |
|---|---|
| \`:nth-child(3)\` | the 3rd child |
| \`:nth-child(odd)\` = \`2n+1\` | 1, 3, 5… |
| \`:nth-child(even)\` = \`2n\` | 2, 4, 6… |
| \`:nth-child(3n)\` | 3, 6, 9… |
| \`:nth-child(n+4)\` | 4th onwards |
| \`:nth-child(-n+3)\` | first three |

\`:nth-of-type()\` counts only siblings of the same element type. The newer \`:nth-child(An+B of S)\` counts only siblings matching \`S\`, e.g. zebra-striping only the visible rows: \`tr:nth-child(odd of :not([hidden]))\`. Other structural selectors: \`:first-child\`, \`:last-child\`, \`:only-child\`, \`:empty\` (no children at all, not even whitespace text), \`:root\`.`,
    },
    {
      title: "Form-state pseudo-classes",
      body: `\`:checked\`, \`:disabled\`/\`:enabled\`, \`:required\`/\`:optional\`, \`:read-only\`, \`:placeholder-shown\`, \`:default\`, \`:indeterminate\`, and validity: \`:valid\`, \`:invalid\`, \`:in-range\`, \`:out-of-range\`.

\`:invalid\` matches immediately on page load, so required empty fields look like errors before the user types. \`:user-invalid\` (Baseline 2023) matches only after the user has interacted with the field or tried to submit, which is almost always what you want for error styling.`,
    },
    {
      title: "Logical pseudo-classes: :is, :where, :not, :has",
      body: `- \`:is(A, B)\` matches if any argument matches; its specificity is that of its **most specific** argument. It also uses a forgiving list.
- \`:where(A, B)\` is identical but always has **zero** specificity, perfect for resets and library defaults that should be easy to override.
- \`:not(A, B)\` matches elements that match none of the arguments; specificity of its most specific argument.
- \`:has(relative selector)\` matches an element if the relative selector matches something relative to it: \`.card:has(img)\` (card containing an image), \`h2:has(+ p)\` (an h2 followed by a paragraph), \`form:has(:user-invalid)\`.`,
      code: {
        language: "css",
        code: `/* Highlight a label row when its checkbox is checked */
.option:has(input:checked) { background: #eff6ff; border-color: #2563eb; }

/* Two-column layout only if the article actually has a sidebar */
article:has(> aside) { display: grid; grid-template-columns: 1fr 16rem; }

/* Low-specificity defaults */
:where(ul, ol)[role="list"] { list-style: none; padding: 0; }`,
      },
    },
    {
      title: "Pseudo-elements",
      body: `- \`::before\` / \`::after\`: generated content, requires \`content\` (use \`content: ""\` for purely decorative boxes). They are inline by default.
- \`::first-line\`, \`::first-letter\`: typographic effects (drop caps); only a subset of properties apply.
- \`::marker\`: the bullet or number of list items (\`color\`, \`font\`, \`content\` and a few others).
- \`::placeholder\`: the hint text an input shows while empty (from its \`placeholder\` attribute).
- \`::selection\`: highlighted text (colour/background only).
- \`::backdrop\`: the box behind a modal \`<dialog>\` or a fullscreen element.
- \`::file-selector-button\`: the button of \`<input type="file">\`.

Replaced elements such as \`<img>\` and \`<input>\` have no content box for generated content, so \`img::before\` does not render (except for some broken-image cases).`,
    },
  ],

  syntax: {
    body: "Pseudo-classes use one colon, pseudo-elements two. A pseudo-element must come last in a compound selector:",
    code: {
      language: "css",
      code: `a:hover { text-decoration: underline; }               /* state */
li:nth-child(odd) { background: #f8fafc; }            /* position */
.card:has(img) { padding-top: 0; }                    /* condition */
input:user-invalid { border-color: #dc2626; }         /* validity after interaction */

blockquote::before { content: "“"; font-size: 3rem; }  /* generated content */
li::marker { color: #2563eb; }                         /* part of an element */
a:hover::after { content: " →"; }                      /* pseudo-class then pseudo-element */`,
    },
  },

  examples: [
    {
      id: "focus-visible",
      title: "Focus styles that respect input modality",
      level: "basic",
      language: "css",
      code: `button {
  outline: none; /* safe only because :focus-visible below restores it */
}
button:focus-visible {
  outline: 3px solid #1d4ed8;
  outline-offset: 2px;
}
.form-row:focus-within {
  background: #f1f5f9;
}`,
      explanation: "Keyboard users tabbing to a button see a thick ring; mouse users clicking it do not. Removing the default outline is acceptable only because `:focus-visible` adds a stronger one. `:focus-within` highlights the whole row while any input inside it is focused.",
    },
    {
      id: "nth-js",
      title: "Which children does An+B select?",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function selected(a, b, count) {
  const result = [];
  for (let i = 1; i <= count; i++) {
    // i = a*n + b for some integer n >= 0
    if (a === 0 ? i === b : (i - b) / a >= 0 && (i - b) % a === 0) result.push(i);
  }
  return result;
}

console.log(selected(2, 1, 10));  // odd
console.log(selected(3, 0, 10));  // 3n
console.log(selected(-1, 3, 10)); // -n+3: first three
console.log(selected(1, 4, 6));   // n+4: from the 4th`,
      expectedOutput: `[ 1, 3, 5, 7, 9 ]
[ 3, 6, 9 ]
[ 1, 2, 3 ]
[ 4, 5, 6 ]`,
      explanation: "An index i matches when `(i - B) / A` is a non-negative integer. With a negative A (`-n+3`), n = 0, 1, 2 give 3, 2, 1, so the formula selects the first three elements, a common trick for \"first N\" selection.",
    },
    {
      id: "generated-content",
      title: "Decorative generated content",
      level: "intermediate",
      language: "css",
      code: `.badge-new::after {
  content: "New";
  margin-left: 0.5rem;
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  background: #16a34a;
  color: white;
  font-size: 0.75rem;
}

.breadcrumbs li + li::before {
  content: "/" / "";   /* visible slash, empty alternative text for screen readers */
  margin-inline: 0.5rem;
  color: #94a3b8;
}`,
      explanation: "The first rule appends a green pill reading \"New\". Be aware that generated text is announced by most screen readers, so meaningful labels belong in HTML. The breadcrumb separators use the `content: <value> / <alt>` syntax to provide empty alternative text, so screen readers do not read \"slash\" between items (check support for the alt-text syntax; unsupported browsers drop the declaration).",
    },
    {
      id: "has-form",
      title: "Real-world: form-level error state with :has and :user-invalid",
      level: "real-world",
      language: "css",
      code: `.field:has(:user-invalid) label { color: #b91c1c; }
.field:has(:user-invalid) .error-text { display: block; }
.error-text { display: none; }

form:has(:user-invalid) button[type="submit"] {
  opacity: 0.6;
}

/* Custom checkbox card */
.plan:has(input:checked) {
  outline: 2px solid #2563eb;
  background: #eff6ff;
}
.plan:has(input:focus-visible) {
  outline: 3px solid #1d4ed8;
  outline-offset: 2px;
}`,
      explanation: "Errors appear only after the user has interacted with a field, the label and message in the same `.field` turn red, and the submit button is visually de-emphasised while any field is invalid, all without JavaScript. Plan cards react to their native radio/checkbox state while the input itself stays accessible.",
    },
  ],

  internals: `### Specificity of pseudo-classes and pseudo-elements

Pseudo-classes count like classes (B column). Pseudo-elements count like type selectors (C column). \`:is()\`, \`:not()\` and \`:has()\` take the specificity of their most specific argument; \`:where()\` contributes zero; \`:nth-child(An+B of S)\` adds the specificity of \`S\` on top of the pseudo-class itself.

### Why :has() was hard

Selectors normally match by looking at an element and its ancestors or previous siblings, information that is available when the element is styled. \`:has()\` depends on **descendants or later siblings**, so a change deep in the tree can change the style of an ancestor. Engines solved this with invalidation sets: they record which features (classes, attributes, states) inside a subtree could affect a \`:has()\` match, and when such a feature changes, they walk up and re-check only relevant ancestors. Very broad \`:has()\` usage (e.g. \`:root:has(.x)\`) is supported but can increase style recalculation cost.

### Generated content and the accessibility tree

Text in \`content\` is included in the accessible name computation of its element in most browsers, which is why CSS icon fonts can produce odd announcements. Images inserted with \`content: url(...)\` are not exposed with alt text unless the alternative-text syntax is used.`,

  mistakes: [
    {
      title: "Forgetting `content` on ::before/::after",
      explanation: "Without a `content` value (other than `none`/`normal`), the pseudo-element is not generated at all, so width, background and positioning have no effect.",
      wrong: { language: "css", code: `.overlay::after { position: absolute; inset: 0; background: #0006; }` },
      right: { language: "css", code: `.overlay::after { content: ""; position: absolute; inset: 0; background: #0006; }` },
    },
    {
      title: "Styling errors with :invalid",
      explanation: "`:invalid` matches required empty fields on page load, greeting users with red errors before they type anything.",
      wrong: { language: "css", code: `input:invalid { border-color: red; }` },
      right: { language: "css", code: `input:user-invalid { border-color: red; }` },
    },
    {
      title: "Putting important content in pseudo-elements",
      explanation: "Generated content cannot be selected or copied, may be ignored or misread by assistive technology and is invisible to search engines. Use HTML for content and CSS only for decoration.",
      wrong: { language: "css", code: `.price::after { content: " incl. VAT"; }` },
      right: { language: "html", code: `<p class="price">€49 <span>incl. VAT</span></p>` },
    },
    {
      title: "Expecting :nth-child to count only matching elements",
      explanation: "`.item:nth-child(2)` means \"the 2nd child, if it also has class item\", not \"the 2nd .item\". Use `:nth-child(2 of .item)`.",
      wrong: { language: "css", code: `.item:nth-child(odd) { background: #f1f5f9; } /* hidden rows break the stripes */` },
      right: { language: "css", code: `.item:nth-child(odd of :not([hidden])) { background: #f1f5f9; }` },
    },
  ],

  bestPractices: [
    "Style focus with `:focus-visible` and never remove focus indicators without a replacement.",
    "Use `:user-invalid` for validation styling so errors appear only after interaction.",
    "Use `:where()` for defaults and resets that must be easy to override; `:is()` to shorten repetitive selectors.",
    "Use `:has()` to style based on content or state instead of toggling classes from JavaScript.",
    "Keep pseudo-elements decorative; put meaningful text in HTML.",
    "Do not rely on `:hover` alone to reveal essential controls; touch and keyboard users need another path.",
  ],

  interview: [
    {
      question: "What is the difference between a pseudo-class and a pseudo-element?",
      answer: "A pseudo-class selects existing elements based on state, position or conditions (`:hover`, `:nth-child`, `:has`). A pseudo-element selects or creates a part of an element that is not a separate DOM node (`::before`, `::first-line`, `::marker`). Pseudo-classes use one colon, pseudo-elements two.",
      level: "beginner",
    },
    {
      question: "How do :is() and :where() differ?",
      answer: "They match the same elements and both take forgiving selector lists. `:is()` has the specificity of its most specific argument; `:where()` always has zero specificity, which makes it ideal for base styles and library CSS.",
      level: "intermediate",
    },
    {
      question: "What does :has() enable that was previously impossible in CSS?",
      answer: "Selecting an element based on its descendants or following siblings, effectively a parent or previous-sibling selector: `li:has(> a[aria-current])`, `.card:has(img)`, `label:has(+ input:checked)`. It replaces many JavaScript class-toggling patterns.",
      level: "intermediate",
    },
    {
      question: "Why is `:visited` limited to a few properties?",
      answer: "To prevent history sniffing. If any layout-affecting property could change, scripts could measure elements to detect which URLs the user has visited. Browsers allow only colour-related properties and return unvisited values to `getComputedStyle`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "nth-matcher",
      title: "Implement :nth-child() matching",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `nthMatches(formula, index)` returning whether the 1-based `index` matches an `:nth-child()` argument. Support `odd`, `even`, integers (`\"3\"`), and `An+B` forms such as `\"2n+1\"`, `\"3n\"`, `\"n+4\"`, `\"-n+3\"`, `\"-2n+5\"` and `\"n\"`. Whitespace around `+`/`-` may appear (`\"2n + 1\"`).",
      requirements: ["Parse odd/even/integers/An+B", "Handle negative A and missing coefficients", "Return a boolean"],
      input: `nthMatches("-n+3", 2)`,
      expectedOutput: "true",
      starter: `function nthMatches(formula, index) {
  if (formula === "odd") return index % 2 === 1;
  return String(index) === formula;
}
`,
      hints: [
        "Normalise: remove spaces and lowercase. Map `odd` → `2n+1`, `even` → `2n`.",
        "If there is no `n`, A = 0 and B is the number. Otherwise split on `n`: the part before is A (`\"\"` → 1, `\"-\"` → -1), the part after is B (`\"\"` → 0).",
        "A match means there is an integer n ≥ 0 with A·n + B = index. If A is 0 compare directly; otherwise check `(index - B) / A` is an integer ≥ 0.",
      ],
      tests: [
        { description: "odd and even", call: `[nthMatches("odd", 3), nthMatches("odd", 4), nthMatches("even", 4)]`, expected: [true, false, true] },
        { description: "plain integer", call: `[nthMatches("3", 3), nthMatches("3", 6)]`, expected: [true, false] },
        { description: "first three with -n+3", call: `[1, 2, 3, 4].map((i) => nthMatches("-n+3", i))`, expected: [true, true, true, false] },
        { description: "n+4 and 3n", call: `[nthMatches("n+4", 3), nthMatches("n+4", 9), nthMatches("3n", 9), nthMatches("3n", 10)]`, expected: [false, true, true, false] },
        { description: "spaces and -2n+5", call: `[nthMatches("2n + 1", 7), nthMatches("-2n+5", 1), nthMatches("-2n+5", 2), nthMatches("-2n+5", 7)]`, expected: [true, true, false, false], hidden: true },
        { description: "plain n matches everything", call: `[1, 5, 100].every((i) => nthMatches("n", i))`, expected: true, hidden: true },
      ],
      solution: `function nthMatches(formula, index) {
  let f = formula.replace(/\\s+/g, "").toLowerCase();
  if (f === "odd") f = "2n+1";
  if (f === "even") f = "2n";

  let a = 0;
  let b = 0;
  if (!f.includes("n")) {
    b = parseInt(f, 10);
  } else {
    const [aPart, bPart] = f.split("n");
    a = aPart === "" || aPart === "+" ? 1 : aPart === "-" ? -1 : parseInt(aPart, 10);
    b = bPart === "" ? 0 : parseInt(bPart, 10);
  }

  if (a === 0) return index === b;
  const n = (index - b) / a;
  return Number.isInteger(n) && n >= 0;
}`,
      explanation: "Every `:nth-child` argument reduces to An+B. Solving for n and requiring a non-negative integer reproduces the spec: `-2n+5` yields 5, 3, 1 (n = 0, 1, 2), so index 1 matches but 7 does not (n would be -1).",
    },
    {
      kind: "self-check",
      id: "pricing-table-pseudo",
      title: "Style a pricing list with pseudo-classes and pseudo-elements",
      difficulty: "medium",
      language: "css",
      prompt: "Given `<ul class=\"features\">` with `<li>` items (some have `class=\"included\"`, others `class=\"excluded\"`) and a `<fieldset class=\"plans\">` of `<label class=\"plan\"><input type=\"radio\" name=\"plan\"> …</label>`, write CSS for: green ✓ before included features and grey ✗ before excluded ones (decorative, hidden from screen readers if supported), zebra stripes on visible items only, and a highlighted plan card when its radio is checked or focused via keyboard.",
      requirements: ["Use ::before with content and alternative text", "Use :nth-child(… of …)", "Use :has() with :checked and :focus-visible"],
      hints: ["`content: \"✓\" / \"\";` gives empty alternative text.", "`.plan:has(input:focus-visible)` targets the card when its radio has keyboard focus."],
      checklist: [
        "`.features li.included::before` and `.excluded::before` set `content` with an empty alternative (`/ \"\"`) and different colours",
        "Stripes use `li:nth-child(odd of :not([hidden]))` or equivalent",
        "`.plan:has(input:checked)` changes border/background",
        "`.plan:has(input:focus-visible)` adds a visible outline",
        "The radio inputs remain in the DOM and focusable (not `display: none`)",
      ],
      solution: `.features li::before { display: inline-block; width: 1.25rem; font-weight: 700; }
.features li.included::before { content: "✓" / ""; color: #16a34a; }
.features li.excluded::before { content: "✗" / ""; color: #94a3b8; }
.features li:nth-child(odd of :not([hidden])) { background: #f8fafc; }

.plan { display: block; border: 1px solid #cbd5e1; border-radius: 0.5rem; padding: 1rem; }
.plan:has(input:checked) { border-color: #2563eb; background: #eff6ff; }
.plan:has(input:focus-visible) { outline: 3px solid #1d4ed8; outline-offset: 2px; }`,
      explanation: "Icons are decoration, so they are generated and given empty alternative text; the included/excluded meaning should also be present in text for screen readers. `of :not([hidden])` keeps stripes alternating when items are filtered. `:has()` lets the whole card reflect its native radio's state.",
    },
  ],

  quiz: [
    {
      id: "q-colons",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these is a pseudo-element?",
      options: [":first-child", "::first-line", ":focus-within", ":has()"],
      answer: 1,
      explanation: "`::first-line` targets part of an element. The others are pseudo-classes that filter elements.",
    },
    {
      id: "q-nth-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "In a list of 8 items, which items does `li:nth-child(3n+2)` select?",
      options: ["2, 5, 8", "3, 6", "2, 4, 6, 8", "1, 4, 7"],
      answer: 0,
      explanation: "n = 0, 1, 2 gives 2, 5, 8.",
    },
    {
      id: "q-where-spec",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`:where(#main) p` has the same specificity as `#main p`.",
      answer: false,
      explanation: "`:where()` contributes zero specificity, so `:where(#main) p` is (0,0,1) while `#main p` is (1,0,1).",
    },
    {
      id: "q-after-bug",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why does this overlay not appear?",
      code: { language: "css", code: `.card { position: relative; }\n.card::after { position: absolute; inset: 0; background: rgb(0 0 0 / 0.4); }` },
      options: ["`inset` is not supported", "The pseudo-element has no `content`, so it is not generated", "`::after` cannot be positioned", "`rgb()` needs commas"],
      answer: 1,
      explanation: "`::before`/`::after` boxes exist only when `content` is set; `content: \"\"` fixes it.",
    },
    {
      id: "q-has",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the selector that styles a `.card` only when it contains an `img`: `.card:___(img)`",
      accepted: ["has"],
      explanation: "`:has()` matches an element when its relative selector argument matches something relative to it.",
    },
    {
      id: "q-user-invalid",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Users complain the sign-up form shows red borders before they type anything. Which change fixes it?",
      options: ["Replace `:invalid` with `:user-invalid`", "Remove `required` from inputs", "Use `:focus` instead", "Add `novalidate` to the form"],
      answer: 0,
      optionNotes: [null, "That removes validation instead of fixing the styling.", "Focus is unrelated to validity.", "That disables native validation but keeps the styling issue."],
      explanation: "`:user-invalid` only matches after user interaction or a submit attempt.",
    },
  ],

  recap: [
    "Pseudo-classes (:) filter elements by state, position or condition; pseudo-elements (::) target parts or generated boxes.",
    ":focus-visible for focus rings, :focus-within for containers, :user-invalid for errors.",
    ":nth-child(An+B [of S]) selects by index; -n+3 means first three.",
    ":is()/:not()/:has() take their most specific argument's specificity; :where() is zero.",
    "::before/::after need content and are not DOM nodes; keep them decorative.",
    ":has() is CSS's parent/previous-sibling selector, Baseline since late 2023.",
  ],

  flashcards: [
    { id: "fc-pc-pe", kind: "definition", front: "Pseudo-class vs pseudo-element?", back: "`:state` filters elements; `::part` targets or creates part of an element." },
    { id: "fc-first-three", kind: "syntax", front: "Select the first three children?", back: "`:nth-child(-n+3)`" },
    { id: "fc-content", kind: "mistake", front: "Why is my ::after invisible?", back: "It needs a `content` value, e.g. `content: \"\"`." },
    { id: "fc-where", kind: "concept", front: "Specificity of `:where(...)`?", back: "Always zero." },
  ],

  references: [
    { label: "MDN: Pseudo-classes", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/Pseudo-classes" },
    { label: "MDN: Pseudo-elements", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/Pseudo-elements" },
    { label: "MDN: :has()", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/:has" },
    { label: "W3C: Selectors Level 4", url: "https://www.w3.org/TR/selectors-4/" },
  ],
};

export default lesson;
