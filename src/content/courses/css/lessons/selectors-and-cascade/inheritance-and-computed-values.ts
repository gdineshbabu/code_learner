import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "inheritance-and-computed-values",
  title: "Inheritance, CSS-wide Keywords and Computed Values",
  level: "intermediate",
  minutes: 30,
  summary: "Understand which properties inherit, how inherit/initial/unset/revert/revert-layer work, and how a declared value becomes the computed, used and actual value on screen.",
  objectives: [
    "Distinguish inherited from non-inherited properties and predict defaults",
    "Use inherit, initial, unset, revert, revert-layer and the all shorthand",
    "Trace a value through specified, computed, used and actual stages",
    "Explain why em and percentage values inherit as computed lengths, not as factors",
  ],
  keyConcepts: ["Inherited properties", "Initial value", "inherit / initial / unset", "revert / revert-layer", "Specified → computed → used → actual", "currentColor", "all shorthand"],

  what: `**Inheritance** is how an element gets a value for a property when no rule in the cascade sets it. For **inherited properties** (mostly text-related: \`color\`, \`font-*\`, \`line-height\`, \`letter-spacing\`, \`text-align\`, \`visibility\`, \`cursor\`, custom properties) the element takes its **parent's computed value**. For **non-inherited properties** (box and layout: \`margin\`, \`padding\`, \`border\`, \`background\`, \`width\`, \`display\`, \`position\`) it takes the property's **initial value** defined by the spec.

CSS also defines **CSS-wide keywords** valid for every property, \`inherit\`, \`initial\`, \`unset\`, \`revert\` and \`revert-layer\`, which let you choose explicitly between these behaviours.`,

  why: `Inheritance is why setting \`font-family\` and \`color\` once on \`body\` styles the whole page, and why a border set on a container does not appear around every paragraph inside it. Without it, every element would need every text property set individually.

Misunderstanding it causes classic bugs: form controls that ignore the page font (they do not inherit by default in UA styles), em-based sizes that compound unexpectedly in nested lists, and "resets" with \`initial\` that make \`display\` inline for a \`<div>\` because the initial value of \`display\` is \`inline\`, not \`block\`.`,

  how: `For every element and every property, the browser determines a value in stages:

1. **Declared values**: all declarations that match the element.
2. **Cascaded value**: the winner of the cascade (previous lesson), if any.
3. **Specified value**: the cascaded value; or, if there is none, the parent's computed value (inherited properties) or the initial value (others). CSS-wide keywords are resolved here.
4. **Computed value**: relative values resolved as far as possible *without layout*: \`em\` → px, \`rem\` → px, \`currentColor\` kept as keyword for inheritance, \`var()\` substituted, percentages for some properties kept as percentages (e.g. \`width: 50%\`). **This is the value children inherit.**
5. **Used value**: after layout, all values are absolute: \`width: 50%\` → 384px, \`auto\` resolved.
6. **Actual value**: the used value adjusted to device constraints, e.g. a 0.5px border rounded to 1 device pixel on some screens.

\`getComputedStyle()\` returns the *resolved value*, which for most layout properties is actually the used value (a historical quirk).`,

  subtopics: [
    {
      title: "Which properties inherit?",
      body: `Every property's definition in the spec lists "Inherited: yes/no" (MDN shows it in the Formal definition box). As a rule of thumb:

| Inherited (text) | Not inherited (box/layout) |
|---|---|
| \`color\`, \`font\`, \`font-size\`, \`line-height\` | \`margin\`, \`padding\`, \`border\` |
| \`text-align\`, \`text-indent\`, \`letter-spacing\` | \`width\`, \`height\`, \`display\` |
| \`visibility\`, \`cursor\`, \`list-style\` | \`background\`, \`position\`, \`overflow\` |
| \`direction\`, \`white-space\`, custom properties | \`opacity\`, \`transform\`, \`z-index\` |

Note that non-inherited properties can still *look* inherited: a parent's background shows through a child because the child's initial background is \`transparent\`, and a parent's \`opacity\` applies to the whole subtree as a group.`,
    },
    {
      title: "CSS-wide keywords",
      body: `- \`inherit\`: use the parent's computed value (works for non-inherited properties too: \`border: inherit\`).
- \`initial\`: use the spec's initial value (\`display: initial\` → \`inline\`, \`color: initial\` → \`canvastext\`).
- \`unset\`: \`inherit\` if the property inherits, otherwise \`initial\`; i.e. "behave as if no rule set this".
- \`revert\`: roll back to the value the **previous origin** would give, typically the **browser's default** stylesheet (\`display: revert\` on a \`div\` → \`block\`).
- \`revert-layer\`: roll back to the value from the **previous cascade layer**.

The \`all\` shorthand applies a keyword to every property except \`direction\` and \`unicode-bidi\`: \`all: unset\` strips a button down to plain text; \`all: revert\` returns an element to browser defaults.`,
      code: {
        language: "css",
        code: `.reset-button {
  all: unset;          /* no border, background, padding, font... (inherits text props) */
  cursor: pointer;
}
.reset-button:focus-visible { outline: 2px solid; } /* all: unset removed the focus ring too! */`,
      },
    },
    {
      title: "Inheriting computed values: em, percentages and line-height",
      body: `Children inherit the **computed** value, not the declaration. If \`.parent { font-size: 20px; padding: 2em; }\`, the child does not inherit padding at all, and if \`line-height: 1.5em\` is set on the parent, it computes to 30px and **every** child inherits 30px, even a child with \`font-size: 40px\`, causing overlapping lines.

A **unitless** \`line-height: 1.5\` computes to the number 1.5, so each child multiplies its own font size. This is why unitless line-heights are recommended.

Similarly, \`font-size: 1.2em\` compounds in nested elements (1.2 × 1.2 × …), whereas \`rem\` always refers to the root font size.`,
    },
    {
      title: "currentColor and form controls",
      body: `\`currentColor\` is the element's \`color\` value. It is inherited as the keyword, so \`border: 1px solid currentColor\` or an SVG \`fill: currentColor\` automatically follows text colour, including on hover. It is also the initial value of \`border-color\`, \`outline-color\`, \`text-decoration-color\` and \`caret-color\`.

User-agent stylesheets set explicit fonts on \`button\`, \`input\`, \`select\` and \`textarea\`, so they do not pick up the page font through inheritance. A common reset is \`button, input, select, textarea { font: inherit; color: inherit; }\`.`,
    },
  ],

  syntax: {
    body: "Inheritance and the CSS-wide keywords in practice:",
    code: {
      language: "css",
      code: `body {
  font-family: system-ui, sans-serif;  /* inherited by all descendants */
  color: #0f172a;
  line-height: 1.5;                    /* unitless: each child recomputes */
}

button, input, select, textarea { font: inherit; }  /* opt form controls into inheritance */

.card { border: 1px solid currentColor; }          /* follows text colour */
.card a { color: inherit; }                        /* links use the card's colour */
.plain-list { list-style: revert; }                /* back to browser default */
.widget { all: unset; display: block; }            /* strip everything, then rebuild */`,
    },
  },

  examples: [
    {
      id: "inherit-basic",
      title: "What inherits and what does not",
      level: "basic",
      language: "html",
      code: `<div style="color: darkgreen; border: 2px solid; font-style: italic; padding: 1rem;">
  Parent text
  <p>Child paragraph</p>
</div>`,
      explanation: "The paragraph is dark green and italic because `color` and `font-style` inherit. It has no border and no padding because those properties do not inherit. The parent's border is dark green because `border-color` defaults to `currentColor`.",
    },
    {
      id: "line-height-js",
      title: "Why unitless line-height inherits better",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Parent: font-size 16px. Child heading: font-size 32px.
const parentFont = 16;
const childFont = 32;

// line-height: 1.5em → computed on the parent as a length (24px), inherited as 24px
const emLineHeight = 1.5 * parentFont;
console.log("1.5em → child line-height:", emLineHeight + "px", "(text is 32px: lines overlap)");

// line-height: 1.5 → computed value is the number 1.5, child multiplies its own size
const unitless = 1.5;
console.log("1.5 → child line-height:", unitless * childFont + "px");`,
      expectedOutput: `1.5em → child line-height: 24px (text is 32px: lines overlap)
1.5 → child line-height: 48px`,
      explanation: "Inheritance passes the computed value. For `1.5em` the computed value is already a length, so the child cannot adapt. For a unitless number the computed value stays a factor and each element resolves it against its own font size.",
    },
    {
      id: "keywords",
      title: "initial vs unset vs revert",
      level: "advanced",
      language: "css",
      code: `/* For a <div class="x"> inside a parent with color: navy */
.x.a { display: initial; }  /* inline: the spec's initial value for display   */
.x.b { display: revert; }   /* block: the UA stylesheet's value for div        */
.x.c { color: initial; }    /* canvastext (usually black): ignores the parent */
.x.d { color: unset; }      /* navy: color inherits, so unset = inherit        */
.x.e { margin: unset; }     /* 0: margin does not inherit, so unset = initial  */`,
      explanation: "`initial` means the spec's initial value, which is often not the browser default (the default `div { display: block }` comes from the user-agent stylesheet). `revert` rolls back to the UA stylesheet. `unset` picks inherit or initial depending on whether the property inherits.",
    },
    {
      id: "theme-inheritance",
      title: "Real-world: theming a component through inheritance",
      level: "real-world",
      language: "css",
      code: `.alert {
  color: #92400e;                 /* one colour drives the whole component */
  background: #fffbeb;
  border: 1px solid currentColor;
  font: inherit;
}
.alert svg { fill: currentColor; width: 1.25em; height: 1.25em; }
.alert a { color: inherit; text-decoration-thickness: 2px; }

.alert.error { color: #991b1b; background: #fef2f2; }  /* only colour and bg change */`,
      explanation: "Border, icon and link colours all derive from `color` via `currentColor` and `inherit`, so a variant only changes one or two declarations. Icon size uses `em`, so it scales with whatever font size the alert inherits.",
    },
  ],

  internals: `### Style sharing and inheritance in engines

Computing every property for every element would be slow, so engines split computed style into groups (inherited vs non-inherited, and further into sub-structs such as font, box, background). Children that inherit a whole group just share a pointer to the parent's group. When a parent's \`color\` changes, the engine propagates down only to children that inherit it, and siblings with identical matched rules can **share** a computed style object entirely.

### Initial values and the UA stylesheet

The *initial value* is defined per property in the spec and is independent of elements; \`display\`'s initial value is \`inline\` for every element. Element-specific defaults (\`div\` is block, \`h1\` is bold and large, \`ul\` has padding) come from the **user-agent stylesheet**, a real stylesheet in the user-agent origin. This is why \`revert\` (back to UA styles) is usually what people mean when they reach for \`initial\`.

### Resolved values and getComputedStyle

For historical reasons, \`getComputedStyle()\` returns the *resolved value*: for most properties that is the computed value, but for properties such as \`width\`, \`height\`, \`margin\`, \`top\` it is the used value after layout (e.g. a percentage becomes pixels). Reading it can therefore force a synchronous layout.`,

  mistakes: [
    {
      title: "Using initial to reset to browser defaults",
      explanation: "`initial` is the spec's initial value, not the browser default for that element. `display: initial` makes a div inline.",
      wrong: { language: "css", code: `.card div { display: initial; } /* now inline! */` },
      right: { language: "css", code: `.card div { display: revert; }  /* back to block from the UA stylesheet */` },
    },
    {
      title: "line-height with em or px on a parent",
      explanation: "The computed length is inherited unchanged, so larger child text gets cramped or overlapping lines.",
      wrong: { language: "css", code: `body { line-height: 24px; }\nh1 { font-size: 2.5rem; } /* 40px text, 24px lines */` },
      right: { language: "css", code: `body { line-height: 1.5; }\nh1 { font-size: 2.5rem; line-height: 1.15; }` },
    },
    {
      title: "Forms not using the page font",
      explanation: "Browsers give form controls their own font settings, so they do not inherit from the body.",
      wrong: { language: "css", code: `body { font-family: Inter, sans-serif; } /* buttons still use system font */` },
      right: { language: "css", code: `body { font-family: Inter, sans-serif; }\nbutton, input, select, textarea { font: inherit; }` },
    },
    {
      title: "all: unset removing focus indicators",
      explanation: "`all: unset` also removes the outline and other UA affordances. Always restore focus styles after it.",
      wrong: { language: "css", code: `.icon-btn { all: unset; }` },
      right: { language: "css", code: `.icon-btn { all: unset; cursor: pointer; }\n.icon-btn:focus-visible { outline: 2px solid #1d4ed8; }` },
    },
  ],

  bestPractices: [
    "Set typography (font, colour, line-height) once on `html`/`body` and let it inherit.",
    "Use unitless `line-height` values.",
    "Add `font: inherit` to form controls in your reset.",
    "Use `currentColor` for borders, icons and decorations so variants only change `color`.",
    "Prefer `revert` over `initial` when you want browser defaults back.",
    "Use DevTools' Computed pane (with \"Show all\") to see inherited values and where they came from.",
  ],

  interview: [
    {
      question: "What is the difference between `initial`, `unset` and `revert`?",
      answer: "`initial` sets the property's spec-defined initial value. `unset` behaves like `inherit` for inherited properties and `initial` for the rest, i.e. as if no declaration existed. `revert` rolls back to the value from the previous cascade origin, typically the user-agent stylesheet, so elements get their browser defaults.",
      level: "intermediate",
    },
    {
      question: "What is inherited: the specified value or the computed value?",
      answer: "The computed value. Relative units are resolved on the parent before inheriting, so `1.5em` becomes a pixel length and the child cannot reinterpret it, while unitless numbers (like `line-height: 1.5`) stay numbers and are applied to each child's own font size.",
      level: "intermediate",
    },
    {
      question: "Why does the parent's background appear behind child elements if background is not inherited?",
      answer: "The child's background is its initial value, `transparent`, so the parent's painted background shows through. Nothing is inherited; it is just layering.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-value",
      title: "Resolve a computed value through inheritance",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`computedValue(prop, chain, props)\`.
- \`chain\` is an array of elements from the **target element up to the root**: \`[target, parent, grandparent, …]\`. Each element is \`{ declared: { [prop]: value } }\` holding the cascaded value (or nothing).
- \`props\` describes properties: \`{ color: { inherited: true, initial: "canvastext" }, … }\`.

Rules: if the element has no declared value, treat it as \`"unset"\`. \`"inherit"\` takes the parent's computed value (the root has no parent: use the initial value). \`"initial"\` gives the initial value. \`"unset"\` behaves as \`inherit\` for inherited properties and \`initial\` otherwise. Any other string is used as-is.`,
      requirements: ["Recurse (or iterate) up the chain", "Implement inherit, initial and unset", "Treat missing declarations as unset"],
      input: `computedValue("color", [{ declared: {} }, { declared: { color: "navy" } }], { color: { inherited: true, initial: "canvastext" } })`,
      expectedOutput: `"navy"`,
      starter: `function computedValue(prop, chain, props) {
  const own = chain[0].declared[prop];
  return own || props[prop].initial;
}
`,
      hints: [
        "Write `resolve(i)` that computes the value for `chain[i]`.",
        "Map missing → \"unset\", then unset → inherit or initial depending on `props[prop].inherited`.",
        "For inherit: if `i + 1 < chain.length` return `resolve(i + 1)`, else the initial value.",
      ],
      tests: [
        { description: "inherited property takes parent's value", call: `computedValue("color", [{ declared: {} }, { declared: { color: "navy" } }], { color: { inherited: true, initial: "canvastext" } })`, expected: "navy" },
        { description: "non-inherited property falls back to initial", call: `computedValue("border-style", [{ declared: {} }, { declared: { "border-style": "solid" } }], { "border-style": { inherited: false, initial: "none" } })`, expected: "none" },
        { description: "explicit inherit on a non-inherited property", call: `computedValue("border-style", [{ declared: { "border-style": "inherit" } }, { declared: { "border-style": "dashed" } }], { "border-style": { inherited: false, initial: "none" } })`, expected: "dashed" },
        { description: "initial ignores ancestors", call: `computedValue("color", [{ declared: { color: "initial" } }, { declared: { color: "red" } }], { color: { inherited: true, initial: "canvastext" } })`, expected: "canvastext" },
        { description: "inherits through several levels", call: `computedValue("font-style", [{ declared: {} }, { declared: { "font-style": "unset" } }, { declared: {} }, { declared: { "font-style": "italic" } }], { "font-style": { inherited: true, initial: "normal" } })`, expected: "italic", hidden: true },
        { description: "inherit at the root uses the initial value", call: `computedValue("color", [{ declared: { color: "inherit" } }], { color: { inherited: true, initial: "canvastext" } })`, expected: "canvastext", hidden: true },
      ],
      solution: `function computedValue(prop, chain, props) {
  const def = props[prop];
  function resolve(i) {
    let value = chain[i].declared[prop];
    if (value === undefined) value = "unset";
    if (value === "unset") value = def.inherited ? "inherit" : "initial";
    if (value === "initial") return def.initial;
    if (value === "inherit") return i + 1 < chain.length ? resolve(i + 1) : def.initial;
    return value;
  }
  return resolve(0);
}`,
      explanation: "This is the specified-value step of the CSS value pipeline. Missing declarations and `unset` are the same thing; they turn into `inherit` or `initial` depending on the property. `inherit` recursively asks the parent, and the root, having no parent, falls back to the initial value.",
    },
    {
      kind: "self-check",
      id: "base-typography",
      title: "Write an inheritance-friendly base stylesheet",
      difficulty: "easy",
      language: "css",
      prompt: "Write base styles for a site so that: the whole page uses one font stack and text colour; headings have tighter line-height than body text; form controls match the page font; links inside `.muted` blocks use the block's colour; and lists with `role=\"list\"` lose bullets while other lists keep browser defaults.",
      requirements: ["Set inherited typography once", "Unitless line-heights", "Use inherit/currentColor/revert appropriately"],
      hints: ["`font: inherit` copies all font properties at once.", "Use `:where()` to keep base styles easy to override."],
      checklist: [
        "`body` sets `font-family`, `color` and a unitless `line-height`",
        "Headings set a smaller unitless `line-height` (e.g. 1.15–1.25)",
        "`button, input, select, textarea { font: inherit; }` (and optionally `color: inherit`)",
        "`.muted a { color: inherit; }`",
        "Only `[role=\"list\"]` lists get `list-style: none`; no global list reset",
      ],
      solution: `body {
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: #0f172a;
  line-height: 1.6;
}
:where(h1, h2, h3, h4) { line-height: 1.2; }
:where(button, input, select, textarea) { font: inherit; color: inherit; }
.muted { color: #64748b; }
.muted a { color: inherit; text-decoration: underline; }
:where(ul, ol)[role="list"] { list-style: none; padding: 0; }`,
      explanation: "Typography is defined once and flows down. Unitless line-heights adapt per element. Form controls and links opt into inheritance explicitly. Only lists that declare `role=\"list\"` are reset, which also preserves list semantics in Safari, where `list-style: none` can remove the list role.",
    },
  ],

  quiz: [
    {
      id: "q-inherits",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which properties are inherited by default? (Select all that apply)",
      options: ["color", "padding", "font-family", "border"],
      answers: [0, 2],
      optionNotes: [null, "Box properties do not inherit.", null, "Borders do not inherit."],
      explanation: "Text-related properties inherit; box-model properties do not.",
    },
    {
      id: "q-display-initial",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is the display of `<div style=\"display: initial\">`?",
      options: ["block", "inline", "none", "contents"],
      answer: 1,
      explanation: "The initial value of `display` is `inline` for all elements. `block` for divs comes from the UA stylesheet, which `revert` would restore.",
    },
    {
      id: "q-unset",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "`color: unset` on a child of a red-text parent gives…",
      options: ["red", "black (canvastext)", "transparent", "inherits nothing"],
      answer: 0,
      explanation: "`color` is inherited, so `unset` acts as `inherit`.",
    },
    {
      id: "q-line-height-bug",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "With `body { font-size: 16px; line-height: 1.5em }`, an `h1` with `font-size: 32px` gets a 48px line-height.",
      answer: false,
      explanation: "`1.5em` computes to 24px on body and children inherit 24px, so the h1's lines are cramped. A unitless `1.5` would give 48px.",
    },
    {
      id: "q-currentcolor",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which keyword refers to the element's own `color` value? (one word)",
      accepted: ["currentColor", "currentcolor"],
      explanation: "`currentColor` is also the initial value of `border-color` and `outline-color`.",
    },
  ],

  recap: [
    "Inherited properties (mostly text) take the parent's computed value; others take their initial value.",
    "inherit / initial / unset / revert / revert-layer work on any property; `all` applies one to everything.",
    "initial ≠ browser default; use revert to return to UA styles.",
    "Values flow: declared → cascaded → specified → computed (inherited) → used → actual.",
    "Unitless line-height inherits as a factor; em/px inherit as fixed lengths.",
    "Form controls need `font: inherit`; currentColor ties borders and icons to text colour.",
  ],

  flashcards: [
    { id: "fc-inherited", kind: "concept", front: "What value does a child inherit?", back: "The parent's computed value." },
    { id: "fc-unset", kind: "definition", front: "What does `unset` do?", back: "inherit for inherited properties, initial otherwise." },
    { id: "fc-revert", kind: "syntax", front: "Restore a div's browser-default display?", back: "`display: revert;` (not `initial`, which gives inline)." },
    { id: "fc-forms", kind: "mistake", front: "Why don't buttons use my body font?", back: "UA styles set fonts on form controls. Add `font: inherit`." },
  ],

  references: [
    { label: "MDN: Inheritance", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/Inheritance" },
    { label: "MDN: Computed value", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_cascade/Value_processing" },
    { label: "MDN: revert", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/revert" },
    { label: "W3C: CSS Cascading and Inheritance Level 5", url: "https://www.w3.org/TR/css-cascade-5/" },
  ],
};

export default lesson;
