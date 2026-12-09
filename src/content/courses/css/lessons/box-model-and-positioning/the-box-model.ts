import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "the-box-model",
  title: "The Box Model: Content, Padding, Border and Margin",
  level: "beginner",
  minutes: 35,
  summary: "Every element generates a box made of content, padding, border and margin. Learn how box-sizing changes what width means, how margins collapse and how percentages resolve.",
  objectives: [
    "Name the four areas of a CSS box and the properties that size each one",
    "Predict an element's rendered size under box-sizing: content-box and border-box",
    "Explain when vertical margins collapse and how to prevent it",
    "Resolve percentage padding, margin, width and height against the containing block",
  ],
  keyConcepts: ["Content box", "Padding / border / margin", "box-sizing", "Margin collapsing", "Percentage resolution", "Logical properties", "auto margins"],

  what: `The **box model** describes the rectangular area every rendered element occupies. From the inside out it has four layers:

1. **Content box**: where text and children go, sized by \`width\`/\`height\` (by default).
2. **Padding**: space between the content and the border, painted with the element's background.
3. **Border**: a line (or nothing) around the padding.
4. **Margin**: transparent space outside the border that pushes other boxes away.

The \`box-sizing\` property decides whether \`width\` and \`height\` measure only the content box (\`content-box\`, the default) or the content plus padding plus border (\`border-box\`).`,

  why: `Almost every "why is this 20px too wide?" or "why is there a gap above my header?" bug is a box-model question. A sidebar declared \`width: 300px\` with \`padding: 20px\` and a 1px border is actually 342px wide under the default \`content-box\`, which breaks a layout that assumed 300px. Margins between paragraphs collapse into one, which surprises people who expected them to add up. Knowing the model lets you read DevTools' box diagram and fix spacing deliberately instead of nudging numbers until it looks right.`,

  how: `Layout computes each box's dimensions from its declared sizes and its **containing block** (usually the parent's content box):

- With \`box-sizing: content-box\`, total width = \`width + padding-left + padding-right + border-left + border-right\`, and margins sit outside that.
- With \`box-sizing: border-box\`, \`width\` already includes padding and border; the content box shrinks to fit (never below 0).
- Percentages for \`width\`, \`padding\` and \`margin\` (**including vertical padding and margin**) resolve against the containing block's **width** (its inline size). Percentage \`height\` resolves against the containing block's height only if that height is definite; otherwise it behaves as \`auto\`.
- In normal block flow, adjacent vertical margins **collapse**: the larger margin wins instead of both being added.`,

  subtopics: [
    {
      title: "The four areas and their properties",
      body: `Each area has longhand and shorthand properties. Shorthands go clockwise from the top: \`padding: 8px 16px 12px 4px\` is top, right, bottom, left; two values mean vertical then horizontal; three mean top, horizontal, bottom.

| Area | Properties | Painted with |
|---|---|---|
| Content | \`width\`, \`height\`, \`min-*\`, \`max-*\` | background |
| Padding | \`padding\`, \`padding-top\` … \`padding-inline\`, \`padding-block\` | background |
| Border | \`border\`, \`border-width\`, \`border-style\`, \`border-color\`, \`border-radius\` | border colour |
| Margin | \`margin\`, \`margin-top\` … \`margin-inline\`, \`margin-block\` | nothing (transparent) |

**Logical properties** such as \`margin-inline\` and \`padding-block\` follow the writing mode, so the same CSS works for right-to-left and vertical text. Prefer them in new code. \`outline\` and \`box-shadow\` are drawn outside the border but take **no space** in layout.`,
      code: {
        language: "css",
        code: `.card {
  padding-block: 1rem;      /* top and bottom in horizontal writing modes */
  padding-inline: 1.5rem;   /* left and right (start and end) */
  border: 1px solid #cbd5e1;
  margin-block-end: 2rem;   /* bottom margin */
}`,
      },
    },
    {
      title: "box-sizing: content-box vs border-box",
      body: `\`content-box\` (the initial value) makes \`width\` mean the content box only. \`border-box\` makes \`width\` mean content + padding + border, which matches how designers think ("this card is 320px wide").

Nearly every modern reset sets \`border-box\` globally. Note that \`box-sizing\` does **not** inherit, so the common pattern applies it to every element and pseudo-element:

Some form controls (for example \`<button>\`, \`<select>\` and \`<input type="checkbox">\`) already use \`border-box\` in user-agent stylesheets, which is one more reason to make it universal for consistency.`,
      code: {
        language: "css",
        code: `*, *::before, *::after { box-sizing: border-box; }`,
      },
    },
    {
      title: "Margin collapsing",
      body: `In **block** layout, vertical (block-direction) margins that touch collapse into a single margin equal to the **largest** positive margin (or, with negatives, the largest positive plus the most negative). It happens in three situations:

1. **Adjacent siblings**: \`p { margin-block: 16px 24px }\` gives 24px between paragraphs, not 40px.
2. **Parent and first/last child**: if a parent has no border, padding, inline content or clearance separating it from its first child, the child's top margin "escapes" through the parent. This is the classic "my h1 margin pushes the whole header down" bug.
3. **Empty blocks**: a block with no height, padding or border collapses its own top and bottom margins together.

Margins **never** collapse horizontally, and never inside flex or grid containers, or between a box and a child that establishes a new block formatting context (e.g. \`display: flow-root\`). Adding padding, a border or \`display: flow-root\` to the parent stops parent-child collapsing.`,
    },
    {
      title: "Percentages, auto and min/max",
      body: `- \`width: 50%\` is half of the containing block's content width.
- \`padding-top: 50%\` is also half the containing block's **width**, which is why the old "padding hack" could create aspect-ratio boxes. Today use \`aspect-ratio: 16 / 9\` instead.
- \`height: 50%\` only works if the parent's height is definite (set explicitly, or the parent is stretched by flex/grid); otherwise it computes to \`auto\`.
- \`margin-inline: auto\` on a block with a width centres it horizontally, because the browser splits leftover space between the two \`auto\` margins.
- \`min-width\`/\`max-width\` clamp the result: \`width: 100%; max-width: 60ch\` gives readable line length that shrinks on small screens.`,
      code: {
        language: "css",
        code: `.page {
  max-width: 72rem;
  margin-inline: auto;          /* centred */
  padding-inline: 1rem;
}
.video { width: 100%; aspect-ratio: 16 / 9; }`,
      },
    },
  ],

  syntax: {
    body: "The box-model properties and a sensible global default:",
    code: {
      language: "css",
      code: `*, *::before, *::after { box-sizing: border-box; }

.box {
  width: 20rem;                 /* includes padding and border (border-box) */
  min-height: 8rem;
  padding: 1rem 1.5rem;         /* block | inline */
  border: 2px solid #334155;
  border-radius: 0.5rem;
  margin: 0 auto 2rem;          /* top | inline | bottom */
  outline-offset: 4px;          /* outlines take no layout space */
}`,
    },
  },

  examples: [
    {
      id: "content-vs-border-box",
      title: "Computing rendered width under both box-sizing values",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function renderedWidth({ width, padding, border, boxSizing }) {
  if (boxSizing === "border-box") return width;          // width already includes them
  return width + 2 * padding + 2 * border;               // content-box adds them on
}

const card = { width: 300, padding: 20, border: 1 };
console.log("content-box:", renderedWidth({ ...card, boxSizing: "content-box" }) + "px");
console.log("border-box:", renderedWidth({ ...card, boxSizing: "border-box" }) + "px");
console.log("border-box content area:", card.width - 2 * card.padding - 2 * card.border + "px");`,
      expectedOutput: `content-box: 342px
border-box: 300px
border-box content area: 258px`,
      explanation: "Under `content-box` the padding and border are added to the declared width. Under `border-box` the declared width is the outer border edge and the content area shrinks to make room.",
    },
    {
      id: "margin-collapse-sim",
      title: "Simulating sibling margin collapsing",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Collapsed margin between two adjoining margins (block direction)
function collapse(...margins) {
  const positives = margins.filter((m) => m > 0);
  const negatives = margins.filter((m) => m < 0);
  const maxPos = positives.length ? Math.max(...positives) : 0;
  const minNeg = negatives.length ? Math.min(...negatives) : 0;
  return maxPos + minNeg;
}

console.log(collapse(16, 24));   // p bottom 16 + next p top 24
console.log(collapse(32, -10));  // positive and negative
console.log(collapse(-8, -20));  // both negative`,
      expectedOutput: `24
22
-20`,
      explanation: "Adjoining positive margins collapse to the largest one. When negatives are involved, the largest positive and the most negative are summed. This is why stacking `margin-bottom` and `margin-top` on siblings rarely gives the gap you expect: pick one direction (commonly `margin-block-end`) or use `gap` in flex/grid layouts.",
    },
    {
      id: "parent-child-collapse",
      title: "Parent-child margin escape and three fixes",
      level: "advanced",
      language: "html",
      code: `<header class="hero">
  <h1>Welcome</h1>          <!-- h1 has a default margin-top -->
</header>

<style>
  .hero { background: #1e293b; color: white; }
  /* Bug: the h1's top margin collapses through .hero, so the gap appears
     ABOVE the dark background instead of inside it. */

  /* Fix 1 */ .hero { padding-block-start: 1px; }
  /* Fix 2 */ .hero { display: flow-root; }       /* new block formatting context */
  /* Fix 3 */ .hero { display: flex; flex-direction: column; } /* flex never collapses */
</style>`,
      explanation: "With no padding or border separating them, the parent's and first child's top margins are adjoining and collapse into one margin outside the parent. Anything that separates them, or a new formatting context, keeps the margin inside.",
    },
    {
      id: "spacing-system",
      title: "Real-world: a predictable card with logical properties",
      level: "real-world",
      language: "css",
      code: `*, *::before, *::after { box-sizing: border-box; }

.card {
  inline-size: min(100%, 24rem);     /* logical width, never wider than the parent */
  padding: 1.25rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.75rem;
}
.card > * { margin-block: 0; }       /* kill default margins inside the card */
.card > * + * { margin-block-start: 0.75rem; } /* one-direction spacing between children */
.card img { display: block; inline-size: 100%; aspect-ratio: 4 / 3; object-fit: cover; }`,
      explanation: "Border-box keeps the outer size honest; `min()` prevents overflow on narrow screens. Spacing children in one direction only (the \"lobotomised owl\" `* + *` selector) avoids margin-collapse surprises, and making the image `display: block` removes the inline baseline gap under it.",
    },
  ],

  visualization: {
    id: "css-box-model",
    caption: "Adjust padding, border and margin and toggle `box-sizing`. Watch how the content area shrinks under `border-box` while the outer size stays fixed, and how margins remain outside the background.",
  },

  internals: `### Where the numbers come from

During layout, each box is given an **available inline size** by its containing block. For a block-level box with \`width: auto\` the browser solves an equation: \`margin-left + border-left + padding-left + width + padding-right + border-right + margin-right = containing block width\`. If everything is fixed and the sum does not match (an "over-constrained" box), the end-side margin (right margin in LTR) is ignored and recomputed. If both horizontal margins are \`auto\`, they are made equal, which is why \`margin-inline: auto\` centres.

### Fragment tree

Modern engines (Blink's LayoutNG, WebKit, Gecko) produce an immutable **fragment** per box with its border-box size and offsets. DevTools' box-model diagram reads directly from these fragments. Margin collapsing is resolved during block layout by carrying a "margin strut" (the pending positive and negative margins) down and across boxes until something (padding, border, content, a new formatting context) forces it to resolve.

### Painting

Backgrounds paint under the border box by default (\`background-clip: border-box\`), so the background shows under a dashed border; set \`background-clip: padding-box\` to stop at the padding edge. Outlines and box-shadows are painted but do not affect the fragment's size, so they can overlap neighbours.`,

  mistakes: [
    {
      title: "Adding padding to a 100% wide element under content-box",
      explanation: "With the default content-box, padding and border are added on top of 100%, so the element overflows its parent and causes horizontal scrolling.",
      wrong: { language: "css", code: `.search { width: 100%; padding: 0 12px; border: 1px solid; } /* 100% + 26px */` },
      right: { language: "css", code: `*, *::before, *::after { box-sizing: border-box; }\n.search { width: 100%; padding: 0 12px; border: 1px solid; }` },
    },
    {
      title: "Expecting sibling margins to add up",
      explanation: "Adjacent vertical margins in block flow collapse to the larger value.",
      wrong: { language: "css", code: `h2 { margin-bottom: 20px; }\np  { margin-top: 20px; }   /* expecting a 40px gap: you get 20px */` },
      right: { language: "css", code: `h2 { margin-block: 0 40px; }\np  { margin-block: 0; }     /* one owner for each gap */` },
    },
    {
      title: "Percentage height on a child of an auto-height parent",
      explanation: "If the parent's height depends on content, a percentage height cannot resolve and behaves as auto.",
      wrong: { language: "css", code: `.panel { /* height: auto */ }\n.panel .inner { height: 50%; } /* ignored */` },
      right: { language: "css", code: `.panel { height: 30rem; }\n.panel .inner { height: 50%; } /* 15rem */\n/* or make .panel a grid/flex container and let the child stretch */` },
    },
    {
      title: "Using margin to create space for a focus outline",
      explanation: "Outlines take no layout space; extra margin just shifts the layout. Use `outline-offset` instead.",
      wrong: { language: "css", code: `button:focus-visible { outline: 2px solid; margin: 2px; } /* layout jumps on focus */` },
      right: { language: "css", code: `button:focus-visible { outline: 2px solid; outline-offset: 2px; }` },
    },
  ],

  bestPractices: [
    "Set `box-sizing: border-box` on `*, *::before, *::after` in your reset.",
    "Space siblings with one margin direction (or `gap` in flex/grid) to avoid collapsing surprises.",
    "Prefer logical properties (`margin-inline`, `padding-block`, `inline-size`) for writing-mode independence.",
    "Use `aspect-ratio` instead of percentage-padding hacks for fixed proportions.",
    "Constrain widths with `max-width`/`min()` rather than fixed `width` so boxes shrink on small screens.",
    "Inspect the DevTools box-model diagram before changing numbers.",
  ],

  interview: [
    {
      question: "What is the difference between content-box and border-box?",
      answer: "With `content-box` (the default), `width`/`height` size only the content area and padding plus border are added outside it. With `border-box`, `width`/`height` include padding and border and the content area shrinks to fit. `border-box` makes declared sizes match rendered sizes, so most resets apply it globally.",
      level: "beginner",
    },
    {
      question: "When do margins collapse, and how do you stop it?",
      answer: "Vertical margins collapse in block flow between adjacent siblings, between a parent and its first/last child when nothing (padding, border, inline content, clearance) separates them, and within empty blocks. They do not collapse horizontally, in flex or grid containers, or across a box that establishes a new block formatting context. Fixes: add padding or a border, use `display: flow-root` on the parent, use flex/grid with `gap`, or only use margin in one direction.",
      level: "intermediate",
    },
    {
      question: "Why does `padding-top: 50%` depend on the width of the parent?",
      answer: "All percentage margins and paddings, including vertical ones, resolve against the containing block's inline size (width in horizontal writing modes). The spec does this so percentages are always resolvable without circular dependencies on height. It powered the old aspect-ratio padding hack, now replaced by the `aspect-ratio` property.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "box-dimensions",
      title: "Compute a box's outer dimensions",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`boxSize(style)\` returning \`{ borderBoxWidth, marginBoxWidth, contentWidth }\`.

\`style\` has numeric \`width\`, \`paddingLeft\`, \`paddingRight\`, \`borderLeft\`, \`borderRight\`, \`marginLeft\`, \`marginRight\` (all px) and \`boxSizing\` (\`"content-box"\` or \`"border-box"\`).

Under border-box, the content width cannot go below 0 (if padding + border exceed \`width\`, the border box grows to padding + border).`,
      requirements: ["Handle both box-sizing values", "Clamp content width at 0 for border-box", "Margin box = border box + horizontal margins"],
      input: `boxSize({ width: 200, paddingLeft: 10, paddingRight: 10, borderLeft: 2, borderRight: 2, marginLeft: 5, marginRight: 5, boxSizing: "content-box" })`,
      expectedOutput: `{ borderBoxWidth: 224, marginBoxWidth: 234, contentWidth: 200 }`,
      starter: `function boxSize(style) {
  return { borderBoxWidth: style.width, marginBoxWidth: style.width, contentWidth: style.width };
}
`,
      hints: [
        "Sum the horizontal padding and border once into a variable.",
        "For content-box: content = width, border box = width + extras. For border-box: content = max(0, width - extras), border box = content + extras.",
      ],
      tests: [
        { description: "content-box adds padding and border", call: `boxSize({ width: 200, paddingLeft: 10, paddingRight: 10, borderLeft: 2, borderRight: 2, marginLeft: 5, marginRight: 5, boxSizing: "content-box" })`, expected: { borderBoxWidth: 224, marginBoxWidth: 234, contentWidth: 200 } },
        { description: "border-box keeps the declared width", call: `boxSize({ width: 200, paddingLeft: 10, paddingRight: 10, borderLeft: 2, borderRight: 2, marginLeft: 0, marginRight: 16, boxSizing: "border-box" })`, expected: { borderBoxWidth: 200, marginBoxWidth: 216, contentWidth: 176 } },
        { description: "border-box content never negative", call: `boxSize({ width: 10, paddingLeft: 8, paddingRight: 8, borderLeft: 1, borderRight: 1, marginLeft: 0, marginRight: 0, boxSizing: "border-box" })`, expected: { borderBoxWidth: 18, marginBoxWidth: 18, contentWidth: 0 }, hidden: true },
      ],
      solution: `function boxSize(style) {
  const extras = style.paddingLeft + style.paddingRight + style.borderLeft + style.borderRight;
  const contentWidth = style.boxSizing === "border-box" ? Math.max(0, style.width - extras) : style.width;
  const borderBoxWidth = contentWidth + extras;
  return { borderBoxWidth, marginBoxWidth: borderBoxWidth + style.marginLeft + style.marginRight, contentWidth };
}`,
      explanation: "Both modes end up with border box = content + padding + border. The only difference is which of those you know up front: content-box fixes the content, border-box fixes the sum and derives the content (clamped at zero, exactly like browsers do).",
    },
    {
      kind: "code",
      id: "collapse-margins",
      title: "Collapse a chain of adjoining margins",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`gapBetween(blocks)\` for a vertical stack of block siblings. Each block is \`{ marginTop, marginBottom }\`. Return an array of the visible gaps between consecutive blocks (length \`blocks.length - 1\`), applying margin collapsing: the gap is the largest positive margin plus the most negative margin of the two adjoining margins (use 0 when there is no positive or no negative).`,
      requirements: ["Return one gap per pair of neighbours", "Handle negative margins"],
      input: `gapBetween([{ marginTop: 0, marginBottom: 16 }, { marginTop: 24, marginBottom: 8 }, { marginTop: -4, marginBottom: 0 }])`,
      expectedOutput: `[24, 4]`,
      starter: `function gapBetween(blocks) {
  const gaps = [];
  for (let i = 0; i < blocks.length - 1; i++) gaps.push(blocks[i].marginBottom + blocks[i + 1].marginTop);
  return gaps;
}
`,
      hints: [
        "For each neighbour pair, take `a = blocks[i].marginBottom` and `b = blocks[i + 1].marginTop`.",
        "Result = Math.max(0, a, b) + Math.min(0, a, b).",
      ],
      tests: [
        { description: "positive margins collapse to the larger", call: `gapBetween([{ marginTop: 0, marginBottom: 16 }, { marginTop: 24, marginBottom: 0 }])`, expected: [24] },
        { description: "mixed signs are summed", call: `gapBetween([{ marginTop: 0, marginBottom: 16 }, { marginTop: 24, marginBottom: 8 }, { marginTop: -4, marginBottom: 0 }])`, expected: [24, 4] },
        { description: "two negatives use the most negative", call: `gapBetween([{ marginTop: 0, marginBottom: -10 }, { marginTop: -30, marginBottom: 0 }])`, expected: [-30], hidden: true },
      ],
      solution: `function gapBetween(blocks) {
  const gaps = [];
  for (let i = 0; i < blocks.length - 1; i++) {
    const a = blocks[i].marginBottom;
    const b = blocks[i + 1].marginTop;
    gaps.push(Math.max(0, a, b) + Math.min(0, a, b));
  }
  return gaps;
}`,
      explanation: "This is the collapsing rule from CSS 2: the resulting margin is the maximum of the positive adjoining margins plus the minimum (most negative) of the negative ones. Including 0 in both `max` and `min` handles the cases where one side has no positive or no negative margin.",
    },
    {
      kind: "self-check",
      id: "fix-spacing",
      title: "Fix a broken page shell",
      difficulty: "easy",
      language: "css",
      prompt: "A page has a `.site-header` whose `h1` margin pushes the dark header background down, a `.main` column declared `width: 100%; padding: 0 24px` that causes a horizontal scrollbar, and paragraphs with both top and bottom margins whose gaps look uneven. Write the CSS that fixes all three while centring `.main` at a maximum of 70rem.",
      requirements: ["Stop the header margin escaping", "Remove the horizontal overflow", "Make paragraph spacing predictable", "Centre the main column"],
      hints: ["One global rule fixes the overflow.", "Consider `display: flow-root` or padding on the header."],
      checklist: [
        "A global `box-sizing: border-box` rule including pseudo-elements",
        "The header uses padding, a border or `display: flow-root` so the h1 margin stays inside",
        "Paragraph margins are set in one direction only (e.g. `margin-block: 0 1rem`)",
        "`.main` uses `max-width: 70rem` (or `max-inline-size`) and `margin-inline: auto`",
      ],
      solution: `*, *::before, *::after { box-sizing: border-box; }

.site-header { display: flow-root; background: #0f172a; color: white; padding-inline: 1.5rem; }

.main {
  width: 100%;
  max-width: 70rem;
  margin-inline: auto;
  padding-inline: 24px;
}

p { margin-block: 0 1rem; }`,
      explanation: "Border-box keeps `width: 100%` plus padding inside the parent. `flow-root` creates a new block formatting context so child margins cannot collapse through the header. Single-direction paragraph margins remove collapse ambiguity, and auto inline margins centre the capped column.",
    },
  ],

  quiz: [
    {
      id: "q-content-box-width",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "`div { width: 200px; padding: 10px; border: 5px solid; margin: 20px; }` with the default box-sizing. How wide is the border box?",
      options: ["200px", "230px", "270px", "220px"],
      answer: 1,
      optionNotes: ["That would be border-box.", null, "Margins are outside the border box.", "This forgets the border."],
      explanation: "200 + 2×10 padding + 2×5 border = 230px. Margins add space outside but are not part of the border box.",
    },
    {
      id: "q-collapse",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Two stacked paragraphs: the first has `margin-bottom: 30px`, the second `margin-top: 20px`. What is the gap?",
      options: ["50px", "30px", "20px", "10px"],
      answer: 1,
      explanation: "Adjoining vertical margins collapse to the larger one.",
    },
    {
      id: "q-percent-padding",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`padding-top: 10%` is calculated from the containing block's height.",
      answer: false,
      explanation: "All percentage paddings and margins resolve against the containing block's inline size (its width in horizontal writing modes).",
    },
    {
      id: "q-no-collapse",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "In which situations do vertical margins NOT collapse? (Select all that apply)",
      options: ["Between flex items", "Between two block paragraphs in normal flow", "Between a parent with `display: flow-root` and its first child", "Between grid items"],
      answers: [0, 2, 3],
      optionNotes: [null, "This is the classic case where they do collapse.", null, null],
      explanation: "Collapsing is a block-layout behaviour. Flex and grid items never collapse, and a new block formatting context isolates its children's margins.",
    },
    {
      id: "q-boxsizing",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the reset: `*, *::before, *::after { box-sizing: ____; }`",
      accepted: ["border-box"],
      explanation: "`border-box` makes width and height include padding and border.",
    },
  ],

  recap: [
    "Boxes have content, padding, border and margin; backgrounds paint under content, padding and border.",
    "content-box (default) adds padding and border to width; border-box includes them.",
    "Vertical margins collapse in block flow; flex, grid and new formatting contexts prevent it.",
    "Percentage padding and margin resolve against the containing block's width, even vertically.",
    "Auto inline margins centre a block with a width; outlines and shadows take no layout space.",
  ],

  flashcards: [
    { id: "fc-box-layers", kind: "definition", front: "The four box areas, inside out?", back: "Content, padding, border, margin." },
    { id: "fc-border-box", kind: "syntax", front: "Make width include padding and border?", back: "`box-sizing: border-box;`" },
    { id: "fc-collapse", kind: "concept", front: "Sibling margins 16px and 24px: gap?", back: "24px. Adjoining vertical margins collapse to the larger." },
    { id: "fc-percent", kind: "mistake", front: "What does `padding-top: 50%` resolve against?", back: "The containing block's width (inline size), not its height." },
  ],

  references: [
    { label: "MDN: Introduction to the CSS box model", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_box_model/Introduction_to_the_CSS_box_model" },
    { label: "MDN: box-sizing", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/box-sizing" },
    { label: "MDN: Mastering margin collapsing", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_box_model/Mastering_margin_collapsing" },
    { label: "W3C: CSS Box Model Level 3", url: "https://www.w3.org/TR/css-box-3/" },
  ],
};

export default lesson;
