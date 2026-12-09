import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "positioning",
  title: "Positioning: Relative, Absolute, Fixed and Sticky",
  level: "intermediate",
  minutes: 35,
  summary: "Use the position property and inset offsets to move boxes, understand which containing block each position value uses, and centre or pin elements reliably.",
  objectives: [
    "Describe the behaviour of static, relative, absolute, fixed and sticky positioning",
    "Find the containing block of an absolutely or fixed positioned element",
    "Use top/right/bottom/left and the inset shorthand, including stretching with opposite insets",
    "Build sticky headers, overlays, badges and centred dialogs without layout hacks",
  ],
  keyConcepts: ["position", "In-flow vs out-of-flow", "Containing block", "inset / top / left", "Sticky positioning", "Fixed positioning and transforms", "Centering"],

  what: `The \`position\` property chooses the positioning scheme for a box, and the **inset properties** (\`top\`, \`right\`, \`bottom\`, \`left\`, or the logical \`inset-block-start\` etc., and the \`inset\` shorthand) say where to put it:

- \`static\` (default): normal flow; insets are ignored.
- \`relative\`: laid out in normal flow, then **visually shifted** by the insets; its original space is kept.
- \`absolute\`: **removed from flow** and placed relative to its **containing block**, the nearest positioned ancestor.
- \`fixed\`: removed from flow and placed relative to the **viewport** (it stays put while scrolling).
- \`sticky\`: behaves like \`relative\` until scrolling would move it past an inset threshold, then sticks within its scroll container while its parent is in view.`,

  why: `Some UI simply cannot be expressed in normal flow: a notification badge on an avatar's corner, a dropdown that overlays content, a modal backdrop covering the viewport, a table header that stays visible while scrolling, a tooltip next to a button. Positioning does this, but used carelessly it creates fragile layouts (absolute everything, magic pixel offsets) and confusing bugs where an element is positioned against the wrong ancestor. Understanding containing blocks makes positioned UI predictable.`,

  how: `Layout first places every in-flow box. Then:

- **Relative** boxes are painted offset by their insets; siblings do not move.
- **Absolute** boxes are laid out against their containing block: the **padding box** of the nearest ancestor whose \`position\` is not \`static\` (or which has a \`transform\`, \`filter\`, \`contain: layout\`/\`paint\`, among others). If none exists, the **initial containing block** (viewport-sized, at the top of the document) is used.
- **Fixed** boxes use the viewport, **unless** an ancestor has \`transform\`, \`perspective\`, \`filter\`, \`backdrop-filter\`, \`contain: paint\`/\`layout\` or \`will-change\` for those, in which case that ancestor becomes the containing block.
- **Sticky** boxes are laid out in flow, then on every scroll the engine clamps their offset so they stay at least the inset distance from the edge of the nearest **scroll container**, without leaving their parent's box.

When both \`left\` and \`right\` (or \`top\` and \`bottom\`) are set on an absolute box with \`width: auto\`, the box **stretches** between them.`,

  subtopics: [
    {
      title: "relative and absolute: the badge pattern",
      body: `\`position: relative\` with no insets does nothing visually, but it makes the element the **containing block** for absolutely positioned descendants. That is the most common reason to use it.

An absolute child with \`top: 0; right: 0\` sits in the parent's top-right corner of the **padding box** (inside the border). Because it is out of flow, the parent's size ignores it; siblings flow as if it were not there.`,
      code: {
        language: "css",
        code: `.avatar { position: relative; }
.avatar .badge {
  position: absolute;
  top: -4px;
  right: -4px;          /* overlap the corner slightly */
  min-width: 1.25rem;
}`,
      },
    },
    {
      title: "inset and stretching",
      body: `\`inset\` is shorthand for \`top right bottom left\` with the same 1–4 value pattern as margin. \`inset: 0\` on an absolute or fixed box with automatic size makes it fill its containing block, perfect for overlays and backdrops.

Logical insets (\`inset-inline-start\`, \`inset-block-end\`, \`inset-inline\`, \`inset-block\`) follow the writing direction, so a badge on the "end" corner flips correctly in right-to-left languages.

Percentages in \`top\`/\`bottom\` resolve against the containing block's **height**, and \`left\`/\`right\` against its **width** (unlike percentage margins).`,
      code: {
        language: "css",
        code: `.backdrop { position: fixed; inset: 0; background: rgb(0 0 0 / 0.5); }
.close    { position: absolute; inset-block-start: 0.5rem; inset-inline-end: 0.5rem; }`,
      },
    },
    {
      title: "fixed positioning and its traps",
      body: `Fixed boxes stay put relative to the viewport while the page scrolls: cookie banners, floating action buttons, app bars.

Traps:

- An ancestor with \`transform\`, \`filter\`, \`perspective\`, \`backdrop-filter\` or \`contain: paint\` becomes the containing block, so a "fixed" modal inside an animated card scrolls with the card. Render modals at the end of \`body\`, or use the native \`<dialog>\` element with \`showModal()\`, which places it in the **top layer** above everything.
- On mobile, the viewport changes size as browser toolbars show and hide. Units like \`100dvh\` (dynamic viewport height) help size full-screen fixed panels.
- Fixed headers cover anchor targets; use \`scroll-padding-top\` on the scroll container to offset anchor jumps.`,
    },
    {
      title: "sticky positioning",
      body: `\`position: sticky; top: 0\` keeps an element in flow until its top would scroll above the scroll container's top edge, then pins it there. It needs:

1. **At least one inset** (\`top\`, \`bottom\`, …); without one it acts like \`relative\`.
2. **Room to move inside its parent**: a sticky element never leaves its parent's box. If the parent is exactly as tall as the sticky element, nothing visible happens.
3. **The right scroll container**: it sticks to the **nearest ancestor with overflow other than \`visible\`/\`clip\`**. An \`overflow: hidden\` wrapper somewhere above silently makes that wrapper the scroll container, and if that wrapper does not itself scroll, the element never sticks.

Sticky table headers (\`th { position: sticky; top: 0 }\`) and section headings in long lists are the classic uses.`,
      code: {
        language: "css",
        code: `.site-header { position: sticky; top: 0; z-index: 10; background: white; }
html { scroll-padding-top: 4rem; }   /* anchor links land below the header */`,
      },
    },
    {
      title: "Centring with positioning (and when not to)",
      body: `For an absolute or fixed box of known or intrinsic size, either of these centres it in its containing block:

- \`inset: 0; margin: auto; width: fit-content; height: fit-content;\`: auto margins split remaining space on both axes.
- \`top: 50%; left: 50%; translate: -50% -50%;\`: moves the top-left corner to the middle, then shifts back by half the box's own size.

For in-flow content, flex or grid centring (\`display: grid; place-items: center\`) is simpler and does not take the element out of flow.`,
    },
  ],

  syntax: {
    body: "The position values with their insets:",
    code: {
      language: "css",
      code: `.static   { position: static; }                     /* default; insets ignored */
.relative { position: relative; top: 4px; left: 8px; } /* shifted, space kept */
.parent   { position: relative; }                     /* containing block for… */
.absolute { position: absolute; inset: auto 0 0 auto; } /* …this: bottom-right */
.fixed    { position: fixed; inset-block-end: 1rem; inset-inline-end: 1rem; }
.sticky   { position: sticky; top: 0; }`,
    },
  },

  examples: [
    {
      id: "relative-vs-absolute",
      title: "Relative keeps its space, absolute does not",
      level: "basic",
      language: "html",
      code: `<div class="row">
  <span>A</span>
  <span class="moved">B</span>
  <span>C</span>
</div>

<style>
  .row { position: relative; }
  .moved { position: relative; top: 10px; left: 10px; }
  /* Try: .moved { position: absolute; top: 0; left: 0; }
     With relative, a gap remains where B was and A/C stay put.
     With absolute, C slides left into B's old place and B sits at .row's top-left. */
</style>`,
      explanation: "Relative positioning is a paint-time offset; layout is unchanged. Absolute positioning removes the element from flow, so siblings close the gap, and the element is placed against the nearest positioned ancestor.",
    },
    {
      id: "containing-block-finder",
      title: "Finding the containing block",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// ancestors: nearest first. Returns the name of the containing block.
function containingBlock(position, ancestors) {
  const establishesForFixed = (a) => Boolean(a.transform || a.filter || a.contain === "paint");
  if (position === "fixed") {
    const found = ancestors.find(establishesForFixed);
    return found ? found.name : "viewport";
  }
  if (position === "absolute") {
    const found = ancestors.find((a) => (a.position && a.position !== "static") || establishesForFixed(a));
    return found ? found.name : "initial containing block";
  }
  return ancestors[0] ? ancestors[0].name : "initial containing block"; // static/relative/sticky: parent
}

const tree = [
  { name: "li" },
  { name: "ul.menu", position: "relative" },
  { name: "div.card", transform: "translateY(-2px)" },
  { name: "body" },
];
console.log(containingBlock("absolute", tree));
console.log(containingBlock("fixed", tree));
console.log(containingBlock("fixed", [{ name: "main" }, { name: "body" }]));`,
      expectedOutput: `ul.menu
div.card
viewport`,
      explanation: "Absolute boxes walk up to the first positioned (or transformed) ancestor. Fixed boxes skip ordinary positioned ancestors and only stop at ones with a transform, filter or paint containment, which is why a modal inside a hovered card with `transform` suddenly stops covering the screen.",
    },
    {
      id: "sticky-offset",
      title: "How sticky computes its offset while scrolling",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A sticky header with top: 0. Positions are in page coordinates (px).
function stickyOffset({ scrollTop, elementTop, elementHeight, parentBottom, insetTop }) {
  const wanted = scrollTop + insetTop - elementTop;           // how far to push down to stay pinned
  const maxShift = parentBottom - elementTop - elementHeight; // cannot leave the parent
  return Math.max(0, Math.min(wanted, maxShift));
}

const header = { elementTop: 200, elementHeight: 50, parentBottom: 1000, insetTop: 0 };
for (const scrollTop of [0, 300, 1000]) {
  console.log("scrollTop", scrollTop, "-> shift", stickyOffset({ ...header, scrollTop }));
}`,
      expectedOutput: `scrollTop 0 -> shift 0
scrollTop 300 -> shift 100
scrollTop 1000 -> shift 750`,
      explanation: "Before the header reaches the top edge it is not shifted. Once scrolled past, it is shifted by exactly the amount needed to stay at `top: 0`. Near the end of its parent, the shift is clamped so the header scrolls away with the parent, which is why sticky section headings hand over to the next one.",
    },
    {
      id: "dropdown",
      title: "Real-world: an accessible dropdown and a centred modal",
      level: "real-world",
      language: "css",
      code: `.menu-button-wrap { position: relative; display: inline-block; }

.menu {
  position: absolute;
  inset-block-start: calc(100% + 0.25rem);  /* just below the button */
  inset-inline-start: 0;
  min-inline-size: 12rem;
  z-index: 20;
}

/* Native dialog: top layer, no containing-block or z-index worries */
dialog[open] {
  position: fixed;
  inset: 0;
  margin: auto;                 /* centred on both axes */
  inline-size: min(90vw, 32rem);
  block-size: fit-content;
}
dialog::backdrop { background: rgb(15 23 42 / 0.6); }`,
      explanation: "The dropdown is anchored to its wrapper (the containing block) and opens below it at 100% of the wrapper's height. The modal uses `<dialog>` opened with `showModal()`, which renders in the top layer so ancestor transforms and z-index cannot trap it; `inset: 0` plus `margin: auto` centres it.",
    },
  ],

  visualization: {
    id: "css-positioning",
    caption: "Switch the child between static, relative, absolute, fixed and sticky, and toggle `position: relative` on the parent. Watch whether siblings move, and which box the insets are measured from.",
  },

  internals: `### Out-of-flow layout

Absolutely positioned boxes are laid out **after** their containing block's size is known, in a separate pass. The engine solves the constraint equation \`inset-left + margin-left + border + padding + width + … + inset-right = containing block width\`. If both insets are set and \`width\` is \`auto\`, \`width\` absorbs the difference (stretching). If insets are \`auto\`, the box uses its **static position**: where it would have been in flow. That is why an absolute element with no insets stays where it was but stops taking space.

### Sticky on the compositor

Browsers implement sticky positioning as a **scroll-linked offset** on the compositor thread: the layer is translated by the clamped amount on each scroll frame without re-running layout. This makes sticky headers smooth, but it is also why sticky depends so strictly on the nearest scroll container.

### Positioning and stacking

Positioned elements (anything except \`static\`) paint **above** non-positioned in-flow content in the same stacking context, even without \`z-index\`. \`position: fixed\` and \`sticky\` always create a stacking context; relative and absolute do so only when \`z-index\` is not \`auto\`. The next lesson covers what that means.`,

  mistakes: [
    {
      title: "Forgetting a positioned ancestor",
      explanation: "Without a positioned ancestor, an absolute child is placed against the initial containing block and appears at the page corner.",
      wrong: { language: "css", code: `.card .badge { position: absolute; top: 0; right: 0; } /* lands at the top-right of the page */` },
      right: { language: "css", code: `.card { position: relative; }\n.card .badge { position: absolute; top: 0; right: 0; }` },
    },
    {
      title: "Sticky that never sticks",
      explanation: "An ancestor with `overflow: hidden` (often added to fix horizontal scroll) becomes the scroll container, and since it does not scroll, the sticky element has nothing to stick to. Also check that an inset is set.",
      wrong: { language: "css", code: `.layout { overflow: hidden; }\n.layout .sidebar-nav { position: sticky; top: 1rem; }` },
      right: { language: "css", code: `.layout { overflow: clip; } /* clips without creating a scroll container */\n.layout .sidebar-nav { position: sticky; top: 1rem; }` },
    },
    {
      title: "Fixed element trapped by a transformed ancestor",
      explanation: "Any ancestor with a transform (even `translateZ(0)`) becomes the containing block for fixed descendants.",
      wrong: { language: "html", code: `<div class="card" style="transform: translateY(-2px)">\n  <div class="modal" style="position: fixed; inset: 0">…</div>\n</div>` },
      right: { language: "html", code: `<div class="card">…</div>\n<dialog id="modal">…</dialog> <!-- shown with modal.showModal() -->` },
    },
    {
      title: "Using absolute positioning for page layout",
      explanation: "Absolutely positioned columns ignore their content size and each other, so text overlaps when it wraps. Use grid or flex for layout; reserve positioning for overlays and decorations.",
      wrong: { language: "css", code: `.sidebar { position: absolute; left: 0; width: 250px; }\n.content { position: absolute; left: 260px; }` },
      right: { language: "css", code: `.page { display: grid; grid-template-columns: 250px 1fr; gap: 10px; }` },
    },
  ],

  bestPractices: [
    "Use normal flow, flex or grid for layout; use positioning for overlays, badges, sticky UI and decorations.",
    "Add `position: relative` to the component root that should anchor absolutely positioned children.",
    "Use `inset` and logical inset properties instead of four separate physical offsets.",
    "Use `<dialog>` with `showModal()` (or the Popover API) for modals so they render in the top layer.",
    "When sticky fails, check for an inset, room inside the parent, and an `overflow` ancestor; prefer `overflow: clip` when you only want clipping.",
    "Pair fixed or sticky headers with `scroll-padding-top` so anchor targets are not hidden.",
  ],

  interview: [
    {
      question: "What is the containing block of an absolutely positioned element?",
      answer: "The padding box of the nearest ancestor that is positioned (position other than static) or that otherwise establishes a containing block for absolute descendants (transform, filter, perspective, will-change for those, contain: layout or paint). If there is none, it is the initial containing block, a viewport-sized rectangle anchored at the document origin.",
      level: "intermediate",
    },
    {
      question: "Why might position: sticky not work?",
      answer: "Common causes: no inset (`top`, `bottom`…) is set; the parent is not taller than the sticky element so there is no room to move; an ancestor between it and the scrolling element has `overflow` set to hidden, auto or scroll, making that ancestor the scroll container; or in a flex/grid row the item is stretched to the full height of the container (fix with `align-self: start`).",
      level: "intermediate",
    },
    {
      question: "What is the difference between relative and absolute positioning?",
      answer: "A relatively positioned element stays in normal flow and keeps its original space; insets only shift where it is painted. An absolutely positioned element is removed from flow (siblings ignore it, the parent does not grow to fit it) and its insets are measured from its containing block.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "absolute-rect",
      title: "Resolve an absolute box's rectangle",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`absoluteRect(cb, box)\` for an absolutely positioned box in a containing block \`cb = { width, height }\`.

\`box\` has \`top\`, \`right\`, \`bottom\`, \`left\`, \`width\`, \`height\`. Each is a number (px) or \`"auto"\`. Return \`{ x, y, width, height }\` using these simplified rules for each axis (shown for horizontal):
- \`left\` and \`right\` both numbers and \`width\` auto → \`width = cb.width - left - right\`, \`x = left\`.
- \`left\` is a number → \`x = left\` (width must be a number).
- otherwise \`right\` is a number → \`x = cb.width - right - width\`.
- all auto → \`x = 0\` (static position at the start).

Apply the same rules vertically with \`top\`/\`bottom\`/\`height\`.`,
      requirements: ["Handle stretching between opposite insets", "Handle right/bottom anchoring", "Same logic on both axes"],
      input: `absoluteRect({ width: 400, height: 300 }, { top: 10, right: 10, bottom: "auto", left: "auto", width: 50, height: 20 })`,
      expectedOutput: `{ x: 340, y: 10, width: 50, height: 20 }`,
      starter: `function absoluteRect(cb, box) {
  return { x: box.left, y: box.top, width: box.width, height: box.height };
}
`,
      hints: [
        "Write a helper `axis(size, start, end, length)` that returns `[position, length]` and call it twice.",
        "Check the cases in order: both insets with auto length, then start inset, then end inset, then fallback 0.",
      ],
      tests: [
        { description: "anchored to the top-right", call: `absoluteRect({ width: 400, height: 300 }, { top: 10, right: 10, bottom: "auto", left: "auto", width: 50, height: 20 })`, expected: { x: 340, y: 10, width: 50, height: 20 } },
        { description: "inset: 0 stretches to fill", call: `absoluteRect({ width: 400, height: 300 }, { top: 0, right: 0, bottom: 0, left: 0, width: "auto", height: "auto" })`, expected: { x: 0, y: 0, width: 400, height: 300 } },
        { description: "bottom-left anchoring", call: `absoluteRect({ width: 400, height: 300 }, { top: "auto", right: "auto", bottom: 20, left: 16, width: 100, height: 40 })`, expected: { x: 16, y: 240, width: 100, height: 40 }, hidden: true },
        { description: "stretch on one axis only", call: `absoluteRect({ width: 400, height: 300 }, { top: "auto", right: 24, bottom: 0, left: 24, width: "auto", height: 60 })`, expected: { x: 24, y: 240, width: 352, height: 60 }, hidden: true },
      ],
      solution: `function absoluteRect(cb, box) {
  function axis(size, start, end, length) {
    const num = (v) => typeof v === "number";
    if (num(start) && num(end) && length === "auto") return [start, size - start - end];
    if (num(start)) return [start, length];
    if (num(end)) return [size - end - length, length];
    return [0, length];
  }
  const [x, width] = axis(cb.width, box.left, box.right, box.width);
  const [y, height] = axis(cb.height, box.top, box.bottom, box.height);
  return { x, y, width, height };
}`,
      explanation: "This mirrors the absolute-positioning constraint equation with margins and borders left out: when both insets are fixed and the size is auto, the size absorbs the remaining space (stretching, as in `inset: 0`); otherwise the box is anchored to whichever inset is set.",
    },
    {
      kind: "self-check",
      id: "positioned-ui",
      title: "Build a positioned product card",
      difficulty: "medium",
      language: "css",
      prompt: "Write CSS for a product card with: a \"Sale\" ribbon pinned to the card's top-left corner; a favourite button in the top-right corner of the image; a sticky \"Add to cart\" bar at the bottom of the viewport on small screens; and a page header that sticks to the top while scrolling without hiding anchor targets.",
      requirements: ["Use the correct containing blocks", "Use logical insets where possible", "No absolute positioning for the card's main layout"],
      hints: ["Both the ribbon and the favourite button need a positioned ancestor, but not necessarily the same one.", "`position: sticky; bottom: 0` works for the cart bar inside a scrolling page."],
      checklist: [
        "`.card` (or the image wrapper) has `position: relative`",
        "Ribbon uses `position: absolute` with `inset-block-start: 0; inset-inline-start: 0`",
        "Favourite button is positioned against the image wrapper, not the page",
        "Cart bar uses `position: sticky; bottom: 0` (or fixed) inside a media query",
        "Header uses `position: sticky; top: 0` and `html { scroll-padding-top: … }` is set",
      ],
      solution: `.site-header { position: sticky; top: 0; z-index: 10; background: white; }
html { scroll-padding-top: 4.5rem; }

.card { position: relative; display: grid; gap: 0.75rem; }
.card .ribbon { position: absolute; inset-block-start: 0; inset-inline-start: 0; padding: 0.25rem 0.5rem; }

.card .media { position: relative; }
.card .fav { position: absolute; inset-block-start: 0.5rem; inset-inline-end: 0.5rem; }

@media (width < 40rem) {
  .cart-bar { position: sticky; bottom: 0; padding: 0.75rem; background: white; }
}`,
      explanation: "Each absolutely positioned decoration is anchored to the nearest relevant positioned ancestor. The card itself uses grid, so content can grow without overlapping. Sticky elements stay in flow, and scroll padding keeps anchor targets clear of the sticky header.",
    },
  ],

  quiz: [
    {
      id: "q-relative-space",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An element with `position: relative; top: 20px` leaves its original space empty, and its siblings do not move.",
      answer: true,
      explanation: "Relative positioning only shifts where the box is painted; layout is unchanged.",
    },
    {
      id: "q-absolute-cb",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`<section style=\"position: relative\"><div><span style=\"position: absolute; top: 0\">` — where is the span's top measured from?",
      options: ["The `div`", "The `section`'s padding box", "The viewport", "The `body`"],
      answer: 1,
      optionNotes: ["The div is static, so it is skipped.", null, "Only if no positioned ancestor existed (and then it is the initial containing block).", "body is static here."],
      explanation: "The nearest positioned ancestor is the section, and absolute boxes are placed against its padding box.",
    },
    {
      id: "q-fixed-transform",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A `position: fixed; inset: 0` overlay only covers its card, not the screen. The card has `transition: transform .2s` and `transform: translateY(-4px)` on hover. Why?",
      options: ["Fixed requires z-index", "A transformed ancestor becomes the containing block for fixed descendants", "inset is not supported on fixed elements", "Transitions disable fixed positioning"],
      answer: 1,
      explanation: "Transforms, filters, perspective and paint containment make an ancestor the containing block for fixed elements. Move the overlay out of the card or use `<dialog>`/popover in the top layer.",
    },
    {
      id: "q-sticky-needs",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "What does `position: sticky` need in order to stick? (Select all that apply)",
      options: ["An inset such as `top: 0`", "A parent taller than the sticky element", "`z-index` set", "No non-scrolling `overflow: hidden` ancestor between it and the scroller"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "z-index only affects painting order, often useful but not required.", null],
      explanation: "Sticky needs a threshold, room to move within its parent, and the intended scroll container to be its nearest overflow ancestor.",
    },
    {
      id: "q-inset",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which single shorthand declaration (property and value) makes a fixed backdrop cover the whole viewport?",
      accepted: ["inset: 0", "inset: 0;", "inset:0"],
      explanation: "`inset: 0` sets top, right, bottom and left to 0, stretching the auto-sized box.",
    },
  ],

  recap: [
    "static is normal flow; relative shifts visually and keeps its space.",
    "absolute leaves flow and uses the nearest positioned (or transformed) ancestor's padding box.",
    "fixed uses the viewport unless an ancestor has a transform, filter, perspective or paint containment.",
    "sticky stays in flow and clamps to its nearest scroll container, never leaving its parent.",
    "`inset: 0` stretches; `inset: 0; margin: auto` centres; use `<dialog>` for modals.",
  ],

  flashcards: [
    { id: "fc-abs-cb", kind: "definition", front: "Containing block of `position: absolute`?", back: "Padding box of the nearest positioned ancestor (or initial containing block)." },
    { id: "fc-sticky-fail", kind: "mistake", front: "Sticky not sticking: first thing to check?", back: "An inset is set, and no `overflow: hidden/auto` ancestor sits between it and the scroller." },
    { id: "fc-fixed-trap", kind: "concept", front: "What breaks `position: fixed` relative to the viewport?", back: "An ancestor with transform, filter, perspective, backdrop-filter or contain: paint." },
    { id: "fc-center", kind: "syntax", front: "Centre an absolute box of intrinsic size?", back: "`inset: 0; margin: auto; width: fit-content; height: fit-content;`" },
  ],

  references: [
    { label: "MDN: position", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/position" },
    { label: "MDN: Containing block", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/Containing_block" },
    { label: "MDN: inset", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/inset" },
    { label: "W3C: CSS Positioned Layout Level 3", url: "https://www.w3.org/TR/css-position-3/" },
  ],
};

export default lesson;
