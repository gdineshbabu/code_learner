import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "stacking-context-and-overflow",
  title: "Z-index, Stacking Contexts and Overflow",
  level: "intermediate",
  minutes: 40,
  summary: "Learn how browsers decide what paints on top (stacking order, z-index and stacking contexts) and what happens when content does not fit its box (overflow, scroll containers, clipping and text-overflow).",
  objectives: [
    "Explain the default painting order and how z-index changes it",
    "List what creates a stacking context and debug \"z-index: 9999 does not work\"",
    "Use isolation: isolate to contain z-index inside components",
    "Choose between overflow visible, hidden, clip, scroll and auto, and truncate text with ellipsis",
    "Predict how overflow affects sticky positioning and absolutely positioned children",
  ],
  keyConcepts: ["Painting order", "z-index", "Stacking context", "isolation: isolate", "overflow values", "Scroll container", "overflow: clip", "text-overflow / line-clamp"],

  what: `**Stacking** decides the front-to-back order in which overlapping boxes are painted along the imaginary z-axis. \`z-index\` sets a box's level, but only **within its stacking context**: a group of elements that is painted as one unit inside its parent context. A child can never escape above something its stacking-context ancestor is below.

**Overflow** decides what happens when a box's content is larger than the box: show it spilling out (\`visible\`), cut it off (\`hidden\`, \`clip\`), or make the box scrollable (\`scroll\`, \`auto\`). Boxes with \`hidden\`, \`scroll\` or \`auto\` become **scroll containers**, which affects sticky positioning and formatting contexts.`,

  why: `"I set z-index: 99999 and the dropdown is still behind the header" is one of the most common CSS complaints. It is never fixed by a bigger number; it is fixed by understanding which stacking context each element is in. Overflow bugs are just as common: horizontal scrollbars on mobile from one wide element, dropdowns clipped by a card with \`overflow: hidden\`, sticky headers that stopped sticking. Both topics are about how the browser groups boxes, and knowing the rules turns guesswork into a two-minute DevTools check.`,

  how: `Within a stacking context, the browser paints in this order (back to front):

1. The context root's background and borders.
2. Positioned descendants with **negative** \`z-index\`.
3. In-flow, non-positioned **block** boxes.
4. Non-positioned **floats**.
5. In-flow **inline** content (text, inline-blocks, images).
6. Positioned descendants with \`z-index: auto\` or \`0\`, in DOM order.
7. Positioned descendants with **positive** \`z-index\`, lowest first.

Any element that creates its **own** stacking context is painted as a single layer at its slot in its parent's list; its children are sorted only among themselves.

For overflow, layout computes the **scrollable overflow** area (the union of all descendant boxes). If it exceeds the padding box, the \`overflow\` value decides whether it is painted outside, clipped at the padding edge, or made reachable by scrolling.`,

  subtopics: [
    {
      title: "z-index basics",
      body: `\`z-index\` applies to **positioned** elements (any \`position\` except \`static\`) and to **flex and grid items** (even when static). On other elements it is ignored.

- \`z-index: auto\` (default): the element sits in its parent's context and does not form a new one (for relative/absolute).
- Any integer, including \`0\` and negatives: sets the level **and creates a stacking context**.

Equal z-index values fall back to DOM order: later elements paint on top. Negative values place an element behind its context's in-flow content, but never behind the context root's own background.`,
    },
    {
      title: "What creates a stacking context",
      body: `Besides the root element, a new stacking context is created by an element with:

- \`position: relative\` or \`absolute\` **and** \`z-index\` other than \`auto\`
- \`position: fixed\` or \`sticky\` (always)
- a flex or grid item with \`z-index\` other than \`auto\`
- \`opacity\` less than 1
- \`transform\`, \`scale\`, \`rotate\`, \`translate\`, \`filter\`, \`backdrop-filter\`, \`perspective\`, \`clip-path\`, \`mask\` (any value other than none)
- \`mix-blend-mode\` other than \`normal\`
- \`isolation: isolate\`
- \`contain: layout\` or \`paint\`, and \`container-type: size\`/\`inline-size\`
- \`will-change\` naming any of the above properties
- elements in the **top layer** (modal \`<dialog>\`, popovers, fullscreen)

The common trap: a parent with \`opacity: 0.99\` or a hover \`transform\` silently becomes a stacking context, and its high-z-index child can no longer rise above a sibling of the parent.`,
    },
    {
      title: "isolation: isolate and z-index scales",
      body: `\`isolation: isolate\` creates a stacking context with **no other visual effect**. Put it on a component's root, and the z-indexes inside (a decorative \`::before\` with \`z-index: -1\`, an overlapping avatar) stay local: they cannot leak out and fight with the page header.

For app-level layers, keep a short, named scale in custom properties rather than arbitrary numbers:`,
      code: {
        language: "css",
        code: `:root {
  --z-dropdown: 100;
  --z-sticky: 200;
  --z-overlay: 300;
  --z-toast: 400;
}
.card { isolation: isolate; }              /* inner z-index stays inside the card */
.card::before { content: ""; position: absolute; inset: 0; z-index: -1; }`,
      },
    },
    {
      title: "overflow values and scroll containers",
      body: `| Value | Clips? | Scrollable? | Scroll container? | New BFC? |
|---|---|---|---|---|
| \`visible\` (default) | no | no | no | no |
| \`hidden\` | yes | programmatically only | **yes** | yes |
| \`clip\` | yes | no | **no** | no |
| \`scroll\` | yes | yes, scrollbars always shown | yes | yes |
| \`auto\` | yes | yes, scrollbars when needed | yes | yes |

\`overflow-x\` and \`overflow-y\` set each axis, but if one is \`visible\` and the other is not, \`visible\` is computed as \`auto\` (\`clip\` pairs with \`visible\` only when both are \`clip\`/\`visible\`). Use \`overflow: clip\` when you want clipping without a scroll container (sticky keeps working). \`overflow-clip-margin\` lets \`clip\` extend a little past the edge, e.g. for focus rings.

\`scrollbar-gutter: stable\` reserves space for the scrollbar so content does not shift when it appears. \`overscroll-behavior: contain\` stops scroll chaining from a modal or sidebar to the page behind it.`,
    },
    {
      title: "Text overflow and overflow interplay",
      body: `Single-line truncation needs three declarations: \`white-space: nowrap\`, \`overflow: hidden\` and \`text-overflow: ellipsis\` (on a block or inline-block with a constrained width). Multi-line truncation uses \`line-clamp\`, which ships today as \`-webkit-line-clamp\` together with \`display: -webkit-box\` and \`-webkit-box-orient: vertical\` in all major browsers.

Interplay to remember:

- An absolutely positioned child is clipped by an \`overflow\` ancestor **only if that ancestor is (or contains) its containing block**. A dropdown inside \`.card { overflow: hidden }\` gets cut off if \`.card\` or something inside it is positioned.
- \`position: sticky\` sticks relative to the nearest scroll container, so any \`overflow: hidden/auto\` ancestor redefines where it sticks.
- In flex and grid, a child's \`min-width: auto\` prevents it from shrinking below its content, so long words or \`<pre>\` blocks overflow the track. Add \`min-width: 0\` (or \`overflow: hidden\`) to the item.`,
      code: {
        language: "css",
        code: `.truncate { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.clamp-3 {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
}`,
      },
    },
  ],

  syntax: {
    body: "Stacking and overflow declarations side by side:",
    code: {
      language: "css",
      code: `.header   { position: sticky; top: 0; z-index: var(--z-sticky); }
.menu     { position: absolute; z-index: var(--z-dropdown); }
.card     { isolation: isolate; }               /* local stacking context */

.panel    { overflow: auto; max-block-size: 20rem; scrollbar-gutter: stable; }
.media    { overflow: clip; overflow-clip-margin: 4px; }
.modal    { overscroll-behavior: contain; }
.title    { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }`,
    },
  },

  examples: [
    {
      id: "trapped-z",
      title: "A z-index of 9999 that cannot win",
      level: "basic",
      language: "html",
      code: `<header style="position: relative; z-index: 2">Header</header>

<main style="position: relative; z-index: 1">
  <div class="dropdown" style="position: absolute; z-index: 9999">Menu</div>
</main>`,
      explanation: "`main` forms a stacking context at level 1; the header is at level 2 in the same (root) context. The dropdown's 9999 only orders it among `main`'s descendants. Since `main` as a whole paints below the header, so does everything in it. Fix: remove `z-index` from `main`, or raise `main` above the header, or move the dropdown elsewhere in the DOM.",
    },
    {
      id: "stacking-sim",
      title: "Simulating paint order with nested stacking contexts",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Each node: { name, z (number or "auto"), createsContext, children }
// Flatten into paint order: sort siblings within a context by z, DOM order breaks ties.
function paintOrder(context) {
  const out = [];
  const items = [];
  (function collect(nodes) {
    for (const node of nodes) {
      items.push(node);
      if (!node.createsContext) collect(node.children || []); // non-context children join this context
    }
  })(context.children || []);

  const level = (n) => (n.z === "auto" ? 0 : n.z);
  items
    .map((n, i) => ({ n, i }))
    .sort((a, b) => level(a.n) - level(b.n) || a.i - b.i)
    .forEach(({ n }) => {
      out.push(n.name);
      if (n.createsContext) out.push(...paintOrder(n)); // children painted as one unit
    });
  return out;
}

const root = {
  children: [
    { name: "header", z: 2, createsContext: true, children: [] },
    { name: "main", z: 1, createsContext: true, children: [
      { name: "dropdown", z: 9999, createsContext: true, children: [] },
    ] },
  ],
};
console.log(paintOrder(root).join(" < "));

root.children[1] = { name: "main", z: "auto", createsContext: false, children: [
  { name: "dropdown", z: 9999, createsContext: true, children: [] },
] };
console.log(paintOrder(root).join(" < "));`,
      expectedOutput: `main < dropdown < header
main < header < dropdown`,
      explanation: "In the first tree `main` is a stacking context, so the dropdown is sorted only inside it and the whole group paints before (behind) the header. Removing `main`'s z-index (so it no longer creates a context) lets the dropdown compete directly with the header in the root context, where 9999 beats 2. This simplified model ignores the block/float/inline layers and only orders positioned boxes.",
    },
    {
      id: "isolate-card",
      title: "Containing a negative z-index with isolation",
      level: "advanced",
      language: "css",
      code: `.fancy-button {
  position: relative;
  isolation: isolate;          /* without this, ::before can drop behind the page background */
  background: transparent;
  color: white;
}
.fancy-button::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;                 /* behind the text, but still inside the button */
  border-radius: inherit;
  background: linear-gradient(135deg, #6366f1, #ec4899);
}`,
      explanation: "A `z-index: -1` pseudo-element is painted behind the nearest stacking context's in-flow content. Without `isolation: isolate`, that context may be the page root, so the gradient disappears behind a parent's background. Isolating the button makes it the context, keeping the layer exactly between the button's (transparent) background and its text.",
    },
    {
      id: "overflow-audit",
      title: "Real-world: finding the element that causes horizontal scroll",
      level: "real-world",
      language: "javascript",
      code: `// Paste into the DevTools console on a page with an unwanted horizontal scrollbar
const vw = document.documentElement.clientWidth;
for (const el of document.querySelectorAll("body *")) {
  const rect = el.getBoundingClientRect();
  if (rect.right > vw + 1 || rect.left < -1) {
    console.log(el, Math.round(rect.left), Math.round(rect.right));
    el.style.outline = "2px solid red";
  }
}`,
      explanation: "Horizontal overflow on mobile is almost always one element: a fixed-width image, a long URL, a `100vw` element (which includes the scrollbar width on desktop), or a negative margin. This script highlights the offenders. Fix the cause (`max-width: 100%`, `overflow-wrap: anywhere`, `width: 100%` instead of `100vw`) rather than hiding the symptom with `body { overflow-x: hidden }`, which also breaks sticky positioning.",
    },
  ],

  internals: `### Stacking contexts and compositor layers

Stacking contexts are a **painting** concept: the engine builds a paint tree where each context sorts its own children. Separately, engines promote some elements to **compositor layers** (GPU textures) for cheap animation: elements with 3D transforms, \`will-change: transform\`, video, canvas, fixed elements, and anything that would overlap a promoted layer and must stay in correct order ("layer squashing" limits the explosion). Many layer triggers also create stacking contexts, which is why adding \`will-change: transform\` "for performance" can change what is on top.

### The top layer

Modal dialogs, popovers and fullscreen elements are rendered in the **top layer**, a separate list above the whole document. No z-index on the page can cover them, and ancestor \`overflow\` and transforms cannot clip them. That is why \`<dialog>\` and the Popover API make most global z-index scales unnecessary.

### Scroll containers

An element with \`overflow: hidden | scroll | auto\` gets a **scroll offset** and a scrollport (its padding box). Even \`hidden\` can be scrolled by script (\`el.scrollTop = 100\`) or by focusing an off-screen child, which is a source of bugs; \`clip\` forbids all scrolling. Browsers often give scroll containers their own compositor layer so scrolling runs on the compositor thread without main-thread layout.`,

  mistakes: [
    {
      title: "Escalating z-index numbers",
      explanation: "If two elements are in different stacking contexts, the numbers inside are irrelevant. Find the context ancestors and fix the order there.",
      wrong: { language: "css", code: `.dropdown { z-index: 999999 !important; }` },
      right: { language: "css", code: `/* remove the stray context, or order the ancestors */\nmain { position: relative; /* no z-index */ }\n.dropdown { position: absolute; z-index: var(--z-dropdown); }` },
    },
    {
      title: "z-index on a static element",
      explanation: "`z-index` is ignored on non-positioned elements that are not flex or grid items.",
      wrong: { language: "css", code: `.tooltip { z-index: 10; } /* position: static */` },
      right: { language: "css", code: `.tooltip { position: relative; z-index: 10; }` },
    },
    {
      title: "Dropdown clipped by overflow: hidden",
      explanation: "A positioned dropdown inside a card with `overflow: hidden` (often added for rounded image corners) is cut at the card's edge.",
      wrong: { language: "css", code: `.card { position: relative; overflow: hidden; border-radius: 12px; }` },
      right: { language: "css", code: `.card { position: relative; border-radius: 12px; }\n.card > img { border-radius: 12px 12px 0 0; } /* clip only the image */\n/* or render the menu with the Popover API in the top layer */` },
    },
    {
      title: "Hiding horizontal overflow on body",
      explanation: "`body { overflow-x: hidden }` masks the real bug and turns body into a scroll container context that breaks sticky children in some layouts.",
      wrong: { language: "css", code: `body { overflow-x: hidden; }` },
      right: { language: "css", code: `img, video { max-width: 100%; height: auto; }\n.long-url { overflow-wrap: anywhere; }\n/* if clipping is truly needed: */ .section { overflow-x: clip; }` },
    },
  ],

  bestPractices: [
    "Debug z-index by finding each element's stacking-context ancestor first (DevTools Layers panel or the 3D view help).",
    "Use `isolation: isolate` on components that use internal z-index.",
    "Keep a small, named z-index scale in custom properties.",
    "Use `<dialog>` and popovers (top layer) for modals, menus and toasts instead of z-index races.",
    "Prefer `overflow: clip` when you want clipping without a scroll container.",
    "Use `overflow: auto`, not `scroll`, unless scrollbars must always be visible; add `scrollbar-gutter: stable` to avoid layout shift.",
    "Fix the overflowing element instead of hiding overflow on `html`/`body`.",
  ],

  interview: [
    {
      question: "Why does an element with z-index: 9999 appear behind one with z-index: 2?",
      answer: "Because they are in different stacking contexts. z-index only orders elements within the same context. If the 9999 element's ancestor forms a stacking context (z-index on a positioned element, opacity < 1, transform, filter, isolation, etc.) and that ancestor is below the z-index: 2 element, everything inside it paints below too. The fix is at the ancestor level: remove the unnecessary context or reorder the ancestors.",
      level: "intermediate",
    },
    {
      question: "Name five things that create a stacking context.",
      answer: "A positioned element (relative/absolute) with z-index other than auto; position fixed or sticky; opacity below 1; transform/filter/perspective/clip-path/mask; isolation: isolate; mix-blend-mode; flex/grid items with z-index; will-change on those properties; contain: paint/layout; top-layer elements like modal dialogs.",
      level: "intermediate",
    },
    {
      question: "What is the difference between overflow: hidden and overflow: clip?",
      answer: "Both clip content at the padding box. `hidden` makes the element a scroll container (it can still be scrolled programmatically or by focus), creates a block formatting context and becomes the sticky reference for descendants. `clip` forbids all scrolling, does not create a scroll container or BFC, so sticky descendants keep sticking to the outer scroller, and it supports `overflow-clip-margin`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "creates-stacking-context",
      title: "Detect stacking contexts",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createsStackingContext(style)\` returning \`true\` when an element with that computed style creates a stacking context. \`style\` may contain: \`position\`, \`zIndex\` (number or \`"auto"\`), \`opacity\` (number), \`transform\`, \`filter\`, \`isolation\`, \`parentDisplay\` (the parent's display, to detect flex/grid items). Missing values are initial (\`static\`, \`"auto"\`, \`1\`, \`"none"\`, \`"none"\`, \`"auto"\`, \`"block"\`).

Rules:
- \`fixed\` or \`sticky\` → true
- \`relative\`/\`absolute\` with numeric \`zIndex\` → true
- flex/grid item (\`parentDisplay\` is flex, inline-flex, grid or inline-grid) with numeric \`zIndex\` → true
- \`opacity < 1\`, \`transform\` or \`filter\` not \`"none"\`, \`isolation === "isolate"\` → true`,
      requirements: ["Apply defaults for missing values", "Return a boolean"],
      input: `createsStackingContext({ opacity: 0.99 })`,
      expectedOutput: `true`,
      starter: `function createsStackingContext(style) {
  return style.zIndex !== undefined;
}
`,
      hints: [
        "Destructure with defaults, e.g. `zIndex = \"auto\"`, `opacity = 1`.",
        "Define `hasZ = typeof zIndex === \"number\"` and reuse it for positioned and flex/grid-item checks.",
      ],
      tests: [
        { description: "opacity below 1", call: `createsStackingContext({ opacity: 0.99 })`, expected: true },
        { description: "relative without z-index does not", call: `createsStackingContext({ position: "relative" })`, expected: false },
        { description: "z-index on a static non-flex-item is ignored", call: `createsStackingContext({ zIndex: 5 })`, expected: false },
        { description: "flex item with z-index", call: `createsStackingContext({ zIndex: 0, parentDisplay: "flex" })`, expected: true, hidden: true },
        { description: "sticky, transform and isolation", call: `[createsStackingContext({ position: "sticky" }), createsStackingContext({ transform: "translateX(1px)" }), createsStackingContext({ isolation: "isolate" })]`, expected: [true, true, true], hidden: true },
      ],
      solution: `function createsStackingContext(style) {
  const {
    position = "static", zIndex = "auto", opacity = 1,
    transform = "none", filter = "none", isolation = "auto", parentDisplay = "block",
  } = style;
  const hasZ = typeof zIndex === "number";
  if (position === "fixed" || position === "sticky") return true;
  if ((position === "relative" || position === "absolute") && hasZ) return true;
  if (["flex", "inline-flex", "grid", "inline-grid"].includes(parentDisplay) && hasZ) return true;
  return opacity < 1 || transform !== "none" || filter !== "none" || isolation === "isolate";
}`,
      explanation: "The function encodes the most frequent triggers. Note that `z-index` alone is not enough: it needs a positioned element or a flex/grid item. Visual effects such as opacity, transform and filter create a context because the browser must render the subtree as a group before applying the effect.",
    },
    {
      kind: "self-check",
      id: "layering-system",
      title: "Design a layering and overflow strategy",
      difficulty: "hard",
      language: "css",
      prompt: "An app has a sticky header, cards with hover lift (`transform`), dropdown menus inside cards, a scrollable sidebar with sticky group titles, toasts and a modal. Today the dropdowns appear behind neighbouring cards and the sidebar titles do not stick. Write the CSS (and note any HTML changes) that fixes both problems and defines a layering system.",
      requirements: ["Named z-index scale", "Explain where stacking contexts are created", "Fix the sidebar's sticky titles"],
      hints: [
        "A hovered card with a transform creates a stacking context; its dropdown cannot rise above the next card unless the hovered/open card itself is raised.",
        "The sticky titles need the sidebar itself to be the scroll container, with no clipping wrapper in between.",
      ],
      checklist: [
        "A custom-property z-index scale exists and is used everywhere",
        "The open/hovered card is raised (e.g. `.card:has(.menu[open]) { z-index: var(--z-raised) }`) or menus use the top layer via popover",
        "The sidebar has `overflow-y: auto` and a constrained height; titles use `position: sticky; top: 0`",
        "No wrapper between the sidebar and the titles has `overflow: hidden` (use `clip` if clipping is needed)",
        "The modal uses `<dialog>` with `showModal()` rather than a z-index",
      ],
      solution: `:root { --z-raised: 1; --z-dropdown: 100; --z-sticky: 200; --z-toast: 400; }

.site-header { position: sticky; top: 0; z-index: var(--z-sticky); }

.card { position: relative; transition: transform 0.2s; }
.card:hover { transform: translateY(-2px); }          /* creates a stacking context */
.card:has(.menu:popover-open), .card:focus-within { z-index: var(--z-raised); }
.card .menu { position: absolute; z-index: var(--z-dropdown); }
/* Better still: <div class="menu" popover> renders in the top layer */

.sidebar { position: sticky; top: 4rem; max-block-size: calc(100dvh - 4rem); overflow-y: auto; overscroll-behavior: contain; }
.sidebar .group-title { position: sticky; top: 0; background: white; }
.sidebar .inner { overflow: clip; } /* was overflow: hidden, which broke stickiness */

.toast-region { position: fixed; inset-block-end: 1rem; inset-inline-end: 1rem; z-index: var(--z-toast); }
/* Modal: <dialog> opened with showModal(), no z-index needed */`,
      explanation: "Cards are siblings in the same context, so the card containing an open menu must itself be raised; inside it the menu's z-index is local. Moving menus and the modal to the top layer avoids the problem altogether. The sidebar is the scroll container, and replacing an inner `overflow: hidden` with `clip` removes the intermediate scroll container that was capturing the sticky titles.",
    },
  ],

  quiz: [
    {
      id: "q-z-static",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`z-index` has an effect on a `position: static` block that is not a flex or grid item.",
      answer: false,
      explanation: "z-index applies to positioned elements and to flex/grid items only.",
    },
    {
      id: "q-opacity-context",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After adding `opacity: 0.95` to `.sidebar`, its `z-index: 50` tooltip appears behind the main content (`position: relative; z-index: 1`), which comes later in the DOM. Why?",
      options: ["opacity lowers z-index by 5%", "opacity creates a stacking context, so the tooltip is ordered only inside `.sidebar`, which (z-index auto, painted as a group) sits below the later z-index 1 content", "Tooltips need `isolation: isolate`", "Opacity removes positioning"],
      answer: 1,
      explanation: "The sidebar becomes a stacking context painted as a unit at level 0 in the parent context; main content at z-index 1 is above it, so nothing in the sidebar can rise above main.",
    },
    {
      id: "q-overflow-sticky",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Which overflow value on a wrapper clips its content but does NOT stop a descendant's `position: sticky` from sticking to the page scroll?",
      options: ["hidden", "auto", "clip", "scroll"],
      answer: 2,
      explanation: "`clip` does not create a scroll container, so sticky descendants still refer to the outer scroller.",
    },
    {
      id: "q-ellipsis",
      format: "multiple",
      category: "completion",
      difficulty: "easy",
      prompt: "Which declarations are needed for a single-line ellipsis? (Select all that apply)",
      options: ["`white-space: nowrap`", "`overflow: hidden`", "`text-overflow: ellipsis`", "`display: inline`"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "text-overflow needs a block container with a constrained width; plain inline boxes do not truncate."],
      explanation: "No wrapping, clipping, and the ellipsis marker, on a block-level or inline-block box with a limited width.",
    },
    {
      id: "q-paint-order",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Inside one stacking context, which paints on top: a non-positioned block with a background, or a `position: relative` element with `z-index: auto` that comes earlier in the DOM?",
      options: ["The non-positioned block (later in DOM)", "The positioned element", "Whichever has the larger width", "They are painted in a random order"],
      answer: 1,
      explanation: "Positioned descendants with z-index auto/0 paint after (above) in-flow non-positioned blocks, floats and inline content, regardless of DOM order.",
    },
  ],

  recap: [
    "Paint order: context background, negative z, blocks, floats, inline content, z auto/0 positioned, positive z.",
    "z-index only orders siblings within the same stacking context; bigger numbers cannot escape a context.",
    "Contexts come from positioned + z-index, fixed/sticky, opacity, transforms, filters, isolation, containment and more.",
    "`isolation: isolate` creates a context with no side effects; the top layer sits above all of them.",
    "overflow hidden/scroll/auto create scroll containers; clip only clips; ellipsis needs nowrap + hidden + text-overflow.",
  ],

  flashcards: [
    { id: "fc-z-context", kind: "concept", front: "Why can't z-index: 9999 rise above z-index: 2?", back: "It is inside a stacking context that is itself below the z-index: 2 element." },
    { id: "fc-isolate", kind: "syntax", front: "Create a stacking context with no visual change?", back: "`isolation: isolate;`" },
    { id: "fc-clip", kind: "definition", front: "`overflow: clip` vs `hidden`?", back: "clip clips without making a scroll container (no scrolling at all, sticky unaffected)." },
    { id: "fc-opacity", kind: "mistake", front: "Does `opacity: 0.99` affect stacking?", back: "Yes: any opacity below 1 creates a stacking context." },
  ],

  references: [
    { label: "MDN: Stacking context", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_positioned_layout/Stacking_context" },
    { label: "MDN: z-index", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/z-index" },
    { label: "MDN: overflow", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/overflow" },
    { label: "MDN: text-overflow", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/text-overflow" },
    { label: "W3C: CSS Overflow Module Level 3", url: "https://www.w3.org/TR/css-overflow-3/" },
  ],
};

export default lesson;
