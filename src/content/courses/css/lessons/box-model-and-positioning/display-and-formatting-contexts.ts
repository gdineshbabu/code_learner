import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "display-and-formatting-contexts",
  title: "Display Types and Formatting Contexts",
  level: "beginner",
  minutes: 30,
  summary: "Understand the two halves of the display property (outer and inner), the common values block, inline, inline-block, none, contents and flow-root, block formatting contexts, and the difference between hiding with display and visibility.",
  objectives: [
    "Explain outer display (how a box participates in its parent) vs inner display (how it lays out its children)",
    "Choose between block, inline, inline-block, flow-root, contents and none",
    "Identify what creates a block formatting context and why it matters",
    "Hide content correctly with display: none, visibility: hidden, the hidden attribute or a visually-hidden utility",
  ],
  keyConcepts: ["Outer display type", "Inner display type", "Block vs inline boxes", "inline-block", "display: contents", "Block formatting context (BFC)", "flow-root", "visibility vs display"],

  what: `The \`display\` property decides **what kind of box** an element generates. Since CSS Display Level 3 it is understood as two values:

- The **outer display type** says how the box behaves among its siblings: \`block\` (starts on a new line, fills the available width) or \`inline\` (flows within a line of text).
- The **inner display type** says how the box lays out its own children: \`flow\` (normal block and inline layout), \`flow-root\`, \`flex\`, \`grid\`, \`table\`.

Familiar single keywords are shorthands: \`block\` = \`block flow\`, \`inline-block\` = \`inline flow-root\`, \`flex\` = \`block flex\`, \`inline-grid\` = \`inline grid\`. Special values \`none\` (generate no box) and \`contents\` (generate no box for itself, but keep its children) complete the picture.`,

  why: `Layout bugs often come from the wrong box type: a \`<span>\` ignoring \`width\` and vertical margins because it is inline, an \`<a>\` button whose padding overlaps the line above, a floated image escaping its container, or a "hidden" panel that still takes up space or remains reachable by screen readers. Knowing the display model tells you which properties will even apply, and formatting contexts explain why containers sometimes fail to contain their children.`,

  how: `During **box tree** construction, the browser reads each element's computed \`display\`. Elements with \`display: none\` (and their descendants) produce no boxes at all. \`display: contents\` elements are skipped while their children are attached to the grandparent. Every other element produces a box whose outer type decides whether it is placed in a **block formatting context** (stacked vertically) or an **inline formatting context** (laid out in line boxes, wrapping like text).

Some boxes establish a **new block formatting context (BFC)**: the root element, floats, absolutely positioned boxes, \`inline-block\`, \`flow-root\`, flex/grid items, table cells, and boxes with \`overflow\` other than \`visible\`/\`clip\`, among others. A BFC contains its floats, stops margin collapsing with its children, and does not overlap floats outside it.`,

  subtopics: [
    {
      title: "Block, inline and inline-block",
      body: `| | block | inline | inline-block |
|---|---|---|---|
| Starts a new line | yes | no | no |
| Respects \`width\`/\`height\` | yes | **no** | yes |
| Vertical margin and padding push neighbours | yes | **no** (padding paints but does not move lines) | yes |
| Default width | fills container | shrinks to content | shrinks to content |
| Examples | \`div\`, \`p\`, \`section\`, \`h1\` | \`span\`, \`a\`, \`em\`, \`code\` | \`button\`, \`img\`-like controls |

Inline-block boxes sit on the text **baseline**, so whitespace between them in the HTML renders as a gap (about 4px) and there is a small space under images used inline. Flex or grid usually replaces inline-block for laying out rows of items.`,
      code: {
        language: "css",
        code: `a.button { display: inline-block; padding: 0.5rem 1rem; } /* padding now moves lines */
img { display: block; max-width: 100%; }                  /* removes the baseline gap */`,
      },
    },
    {
      title: "Two-value syntax and other values",
      body: `Modern browsers accept the explicit two-value syntax: \`display: inline flex\`, \`display: block grid\`, \`display: inline flow-root\`. It means exactly the same as the legacy keywords but makes the outer/inner split visible.

- \`display: list-item\` (default for \`<li>\`) generates a block box plus a \`::marker\` box.
- Table values (\`table\`, \`table-row\`, \`table-cell\`) let non-table markup use table layout.
- \`display: flex\` and \`display: grid\` are covered in their own modules; they change the inner layout for children while the container stays block-level.`,
    },
    {
      title: "display: none, contents and hiding content",
      body: `There are several ways to hide things and they differ in layout, rendering and accessibility:

| Technique | Takes space | Visible | In accessibility tree | Animatable |
|---|---|---|---|---|
| \`display: none\` / \`hidden\` attribute | no | no | no | only with \`transition-behavior: allow-discrete\` |
| \`visibility: hidden\` | **yes** | no | no | yes (discrete) |
| \`opacity: 0\` | yes | no | **yes** (still focusable) | yes |
| visually-hidden utility | no | no | **yes** | n/a |

\`visibility\` is inherited, and a child with \`visibility: visible\` inside a hidden parent **shows**; with \`display: none\` nothing inside can show.

\`display: contents\` removes the element's own box (no background, border or padding) and promotes its children, useful for making grandchildren participate in a parent's grid or flex layout. Use it on semantically neutral wrappers; on buttons and other interactive elements it has historically caused accessibility bugs.`,
      code: {
        language: "css",
        code: `.visually-hidden {
  position: absolute;
  width: 1px; height: 1px;
  margin: -1px; padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}`,
      },
    },
    {
      title: "Block formatting contexts and flow-root",
      body: `A **block formatting context** is an isolated region of block layout. Inside it, block boxes stack vertically and margins between them may collapse; nothing inside affects layout outside, and vice versa.

Creating a BFC on a container:

- **Contains floats**: a parent whose only children are floated normally collapses to zero height; a BFC parent grows to wrap them (replacing the old "clearfix" hack).
- **Stops parent-child margin collapsing** (see the previous lesson).
- **Avoids floats**: a BFC box next to a float shrinks beside it instead of flowing under it.

\`display: flow-root\` exists solely to create a BFC with no side effects. Older tricks like \`overflow: hidden\` also create a BFC but clip content and shadows.`,
      code: {
        language: "css",
        code: `.media { display: flow-root; }       /* contains the floated image */
.media img { float: left; margin-inline-end: 1rem; }`,
      },
    },
  ],

  syntax: {
    body: "Display values in one-keyword and two-keyword forms:",
    code: {
      language: "css",
      code: `.a { display: block; }          /* = block flow */
.b { display: inline; }         /* = inline flow */
.c { display: inline-block; }   /* = inline flow-root */
.d { display: flow-root; }      /* = block flow-root: new BFC */
.e { display: inline flex; }    /* = inline-flex */
.f { display: contents; }       /* no box for .f; children promoted */
.g { display: none; }           /* no boxes at all */
.h { visibility: hidden; }      /* box kept, not painted */`,
    },
  },

  examples: [
    {
      id: "inline-ignores-size",
      title: "Inline boxes ignore width and vertical margins",
      level: "basic",
      language: "html",
      code: `<p>
  Text before
  <span style="width: 200px; height: 80px; margin: 30px; padding: 10px; background: gold;">inline span</span>
  text after.
</p>
<p>
  Text before
  <span style="display: inline-block; width: 200px; margin: 30px; padding: 10px; background: gold;">inline-block span</span>
  text after.
</p>`,
      explanation: "The first span ignores `width`, `height` and the vertical margins; its vertical padding paints over neighbouring lines without moving them. As `inline-block` it becomes a sized box that still sits in the line, and its margin and padding push the line box taller.",
    },
    {
      id: "display-decode",
      title: "Decoding legacy display keywords into outer and inner types",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const legacy = {
  block: ["block", "flow"],
  inline: ["inline", "flow"],
  "inline-block": ["inline", "flow-root"],
  "flow-root": ["block", "flow-root"],
  flex: ["block", "flex"],
  "inline-flex": ["inline", "flex"],
  grid: ["block", "grid"],
  "inline-grid": ["inline", "grid"],
};

function decode(value) {
  const pair = legacy[value];
  return pair ? { outer: pair[0], inner: pair[1] } : null;
}

console.log(decode("inline-block"));
console.log(decode("flex"));
console.log(decode("inline-grid"));`,
      expectedOutput: `{ outer: 'inline', inner: 'flow-root' }
{ outer: 'block', inner: 'flex' }
{ outer: 'inline', inner: 'grid' }`,
      explanation: "Every single-keyword display value is a pair. `inline-block` is an inline-level box whose contents form a new formatting context (flow-root). This is why an inline-block contains floats and margins, while an inline element does not.",
    },
    {
      id: "bfc-contains-floats",
      title: "Containing floats with flow-root",
      level: "advanced",
      language: "html",
      code: `<article class="media">
  <img src="avatar.png" alt="" width="64" height="64" style="float: left">
  <p>Short text.</p>
</article>

<style>
  .media { border: 1px solid #cbd5e1; padding: 0.5rem; }
  /* Without a BFC the 64px float overflows the bottom border because
     floats are taken out of flow for height calculation. */
  .media { display: flow-root; }  /* the border now wraps the image */
</style>`,
      explanation: "A block container's auto height only includes in-flow children. Floats are out of flow, so they overhang. A block formatting context includes floats in its height calculation; `flow-root` creates one without clipping like `overflow: hidden` would.",
    },
    {
      id: "contents-grid",
      title: "Real-world: display: contents for a semantic list inside a grid",
      level: "real-world",
      language: "html",
      code: `<dl class="specs">
  <div><dt>Weight</dt><dd>1.2 kg</dd></div>
  <div><dt>Battery</dt><dd>18 h</dd></div>
</dl>

<style>
  .specs { display: grid; grid-template-columns: max-content 1fr; gap: 0.25rem 1rem; }
  .specs > div { display: contents; }   /* dt and dd become grid items directly */
  .specs dt { font-weight: 600; }
</style>`,
      explanation: "HTML allows wrapping each `dt`/`dd` group in a `div`, which is good for styling and semantics, but the wrapper would become the grid item. `display: contents` removes the wrapper's box so the terms and definitions line up in two shared columns. The `div` has no semantics, so nothing is lost for assistive technology.",
    },
  ],

  internals: `### DOM tree vs box tree

The DOM is the document; the **box tree** is what layout works on. They differ: \`display: none\` subtrees are absent, \`display: contents\` elements are absent while their children remain, pseudo-elements like \`::before\` and \`::marker\` add boxes that are not in the DOM, and text runs become anonymous inline boxes.

### Anonymous boxes

A block container may only contain all block-level or all inline-level children. When you mix them (\`<div>text<p>para</p>more text</div>\`), the engine wraps the loose text in **anonymous block boxes**. You cannot select these with CSS; they inherit from the parent. Similarly, table parts missing in the markup are generated as anonymous table boxes.

### Line boxes

In an inline formatting context, the engine breaks content into **line boxes**. Each line's height is computed from the \`line-height\` of the inline boxes on it and their vertical alignment (\`vertical-align\`, baseline by default). That is why an inline image leaves a gap underneath: it sits on the baseline, and the space below is reserved for text descenders.

### Changing display is expensive

Toggling \`display\` rebuilds part of the box tree and forces layout for the affected subtree and ancestors. Toggling \`visibility\` or \`opacity\` keeps the box tree and can skip layout entirely.`,

  mistakes: [
    {
      title: "Setting width or vertical margin on an inline element",
      explanation: "Inline boxes take their size from their content; width, height and vertical margins have no effect.",
      wrong: { language: "css", code: `a.tag { width: 120px; margin-top: 8px; }` },
      right: { language: "css", code: `a.tag { display: inline-block; width: 120px; margin-top: 8px; }` },
    },
    {
      title: "Hiding content with opacity: 0",
      explanation: "The element still takes space, can receive clicks and keyboard focus, and is announced by screen readers.",
      wrong: { language: "css", code: `.menu.closed { opacity: 0; }` },
      right: { language: "css", code: `.menu.closed { display: none; } /* or the hidden attribute; or visibility: hidden to keep layout */` },
    },
    {
      title: "Using overflow: hidden as a clearfix",
      explanation: "It contains floats, but also clips focus rings, shadows and dropdowns that extend outside the box.",
      wrong: { language: "css", code: `.row { overflow: hidden; }` },
      right: { language: "css", code: `.row { display: flow-root; }` },
    },
    {
      title: "Using display: none on content meant for screen readers",
      explanation: "`display: none` removes the element from the accessibility tree. Use a visually-hidden utility for labels that should be read but not shown.",
      wrong: { language: "html", code: `<button><svg>…</svg><span style="display:none">Close</span></button>` },
      right: { language: "html", code: `<button><svg aria-hidden="true">…</svg><span class="visually-hidden">Close</span></button>` },
    },
  ],

  bestPractices: [
    "Think of `display` as outer + inner: decide how the box sits among siblings and how it arranges children.",
    "Use `display: flow-root` instead of clearfix hacks or `overflow: hidden` to contain floats.",
    "Make images `display: block` (or `vertical-align: middle`) to remove the baseline gap.",
    "Pick the hiding technique by intent: `hidden`/`display: none` to remove, `visibility: hidden` to keep space, visually-hidden to keep for assistive tech.",
    "Use `display: contents` only on semantically neutral wrappers such as `div`.",
    "Prefer flex or grid over inline-block for rows of items.",
  ],

  interview: [
    {
      question: "What is the difference between display: none and visibility: hidden?",
      answer: "`display: none` generates no box: the element takes no space and is removed from the accessibility tree, and no descendant can be shown. `visibility: hidden` keeps the box and its space but does not paint it; it is also removed from the accessibility tree, it is inherited, and a descendant can override it with `visibility: visible`.",
      level: "beginner",
    },
    {
      question: "What is a block formatting context, and how do you create one?",
      answer: "A BFC is an independent region of block layout. Its children's margins do not collapse with the container, it contains floats in its height, and it does not overlap external floats. It is created by the root element, floats, absolute/fixed positioning, inline-block, table cells, flex and grid items, overflow other than visible/clip, `contain: layout`/`paint`, multi-column containers, and most cleanly by `display: flow-root`.",
      level: "intermediate",
    },
    {
      question: "What does `display: inline-block` mean in terms of the two-value syntax?",
      answer: "`inline flow-root`: the box participates in its parent's inline formatting context like a word of text (outer type inline), while its own contents are laid out in a new block formatting context (inner type flow-root), so it can have width, height and vertical margins.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "creates-bfc",
      title: "Does this box create a block formatting context?",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createsBFC(style)\` returning \`true\` if a box with the given computed style establishes a new block formatting context. \`style\` may contain \`display\`, \`float\`, \`position\` and \`overflow\` (strings; missing means the initial value).

Return true when any of these holds:
- \`display\` is \`flow-root\`, \`inline-block\`, \`table-cell\` or \`inline flow-root\`
- \`float\` is \`left\` or \`right\`
- \`position\` is \`absolute\` or \`fixed\`
- \`overflow\` is anything other than \`visible\` or \`clip\``,
      requirements: ["Treat missing properties as initial values (display inline, float none, position static, overflow visible)", "Return a boolean"],
      input: `createsBFC({ display: "block", overflow: "auto" })`,
      expectedOutput: `true`,
      starter: `function createsBFC(style) {
  return style.display === "flow-root";
}
`,
      hints: [
        "Destructure with defaults: `const { display = \"inline\", float = \"none\", position = \"static\", overflow = \"visible\" } = style;`",
        "Use arrays and `.includes()` for each condition and combine them with `||`.",
      ],
      tests: [
        { description: "flow-root creates a BFC", call: `createsBFC({ display: "flow-root" })`, expected: true },
        { description: "overflow auto creates a BFC", call: `createsBFC({ display: "block", overflow: "auto" })`, expected: true },
        { description: "plain block does not", call: `createsBFC({ display: "block" })`, expected: false },
        { description: "overflow clip does not", call: `createsBFC({ display: "block", overflow: "clip" })`, expected: false, hidden: true },
        { description: "floats and absolute positioning do", call: `[createsBFC({ float: "left" }), createsBFC({ position: "absolute" }), createsBFC({ position: "relative" })]`, expected: [true, true, false], hidden: true },
      ],
      solution: `function createsBFC(style) {
  const { display = "inline", float = "none", position = "static", overflow = "visible" } = style;
  return (
    ["flow-root", "inline-block", "table-cell", "inline flow-root"].includes(display) ||
    ["left", "right"].includes(float) ||
    ["absolute", "fixed"].includes(position) ||
    !["visible", "clip"].includes(overflow)
  );
}`,
      explanation: "These are the most common BFC triggers from the CSS specs. `overflow: clip` is the notable exception among overflow values: it clips like `hidden` but deliberately does not create a scroll container or a BFC. Relative positioning only offsets a box and never changes its formatting context.",
    },
    {
      kind: "self-check",
      id: "hide-correctly",
      title: "Choose the right hiding technique",
      difficulty: "easy",
      language: "css",
      prompt: "Write CSS for four cases: (1) a closed mobile menu that must not be focusable or announced; (2) a \"Skip to content\" link that is hidden until it receives keyboard focus; (3) a loading placeholder row that must keep its height while its text is invisible; (4) an icon-only button's text label that screen readers must announce.",
      requirements: ["One rule set per case", "Justify each choice in a comment"],
      hints: ["A skip link can combine the visually-hidden pattern with `:focus` to undo it.", "Only one of the cases needs `visibility`."],
      checklist: [
        "Closed menu uses `display: none` or the `hidden` attribute",
        "Skip link is visually hidden by default and becomes visible on `:focus` / `:focus-visible`",
        "Loading row uses `visibility: hidden` so it keeps its space",
        "Icon button label uses a visually-hidden utility, not display: none",
      ],
      solution: `/* 1: remove from layout, focus order and accessibility tree */
.menu[data-open="false"] { display: none; }

/* 2: off-screen until focused */
.skip-link { position: absolute; inset-inline-start: 1rem; translate: 0 -200%; }
.skip-link:focus-visible { translate: 0 0; }

/* 3: keep the box, hide the paint */
.row.is-loading .text { visibility: hidden; }

/* 4: readable by screen readers, invisible on screen */
.visually-hidden {
  position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0;
  overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0;
}`,
      explanation: "Each technique removes a different combination of space, paint and accessibility. Matching the technique to the requirement avoids both invisible-but-focusable traps and content that is accidentally hidden from assistive technology.",
    },
  ],

  quiz: [
    {
      id: "q-inline-width",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Setting `width: 200px` on a `<span>` with default styles makes it 200px wide.",
      answer: false,
      explanation: "Spans are inline; `width` does not apply to non-replaced inline boxes. Make it `inline-block` or `block`.",
    },
    {
      id: "q-two-value",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which two-value display is equivalent to `inline-flex`?",
      options: ["`inline grid`", "`inline flex`", "`inline flow-root`", "`block flex`"],
      answer: 1,
      optionNotes: ["That is inline-grid.", null, "That is inline-block.", "That is `flex`."],
      explanation: "Outer type `inline`, inner type `flex`.",
    },
    {
      id: "q-hidden-space",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "You want an element invisible but still occupying its space in the layout, and not announced by screen readers. Which property?",
      options: ["`display: none`", "`visibility: hidden`", "`opacity: 0`", "`display: contents`"],
      answer: 1,
      optionNotes: ["Removes the space.", null, "Keeps space but is still announced and focusable.", "Removes the element's own box, not hidden."],
      explanation: "`visibility: hidden` keeps layout but skips painting and removes it from the accessibility tree.",
    },
    {
      id: "q-float-overflow",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A card contains a floated image taller than the text, and the image sticks out of the card's bottom border. What is the cleanest fix?",
      options: ["`.card { height: 100%; }`", "`.card { display: flow-root; }`", "`.card { position: relative; }`", "`.card img { display: inline; }`"],
      answer: 1,
      explanation: "A block formatting context includes floats in its auto height. `flow-root` creates one without clipping.",
    },
  ],

  recap: [
    "`display` = outer type (block or inline) + inner type (flow, flow-root, flex, grid, table).",
    "Inline boxes ignore width, height and vertical margins; inline-block and block respect them.",
    "`display: none` removes boxes; `visibility: hidden` keeps space; `opacity: 0` keeps everything including focus.",
    "`display: contents` drops an element's own box and promotes its children.",
    "A block formatting context contains floats and child margins; create one with `display: flow-root`.",
  ],

  flashcards: [
    { id: "fc-inline-block", kind: "definition", front: "`inline-block` in two-value syntax?", back: "`inline flow-root`" },
    { id: "fc-flow-root", kind: "syntax", front: "Contain floats without clipping?", back: "`display: flow-root;` on the container." },
    { id: "fc-visibility", kind: "concept", front: "display: none vs visibility: hidden?", back: "none: no box, no space. hidden: box and space kept, not painted." },
    { id: "fc-contents", kind: "concept", front: "What does `display: contents` do?", back: "Removes the element's own box; its children act as children of its parent." },
  ],

  references: [
    { label: "MDN: display", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/display" },
    { label: "MDN: Block formatting context", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_display/Block_formatting_context" },
    { label: "MDN: visibility", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/visibility" },
    { label: "W3C: CSS Display Module Level 3", url: "https://www.w3.org/TR/css-display-3/" },
  ],
};

export default lesson;
