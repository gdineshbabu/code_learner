import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "css-transforms",
  title: "2D and 3D Transforms",
  level: "intermediate",
  minutes: 35,
  summary: "Move, rotate, scale and skew elements with transform functions and the individual translate/rotate/scale properties, control the pivot with transform-origin, add depth with perspective, and understand why transforms never affect layout.",
  objectives: [
    "Use translate, rotate, scale and skew functions and the individual transform properties",
    "Predict how the order of transform functions changes the result",
    "Control the pivot point with transform-origin",
    "Build 3D effects with perspective, transform-style and backface-visibility",
    "Explain why transforms do not trigger layout and how they map to a matrix",
  ],
  keyConcepts: ["transform functions", "Order of functions (right-to-left)", "translate / rotate / scale properties", "transform-origin", "perspective", "transform-style: preserve-3d", "backface-visibility", "Transformation matrix", "Transforms do not affect layout"],

  what: `A **transform** changes how an element's box is *drawn* without changing where it sits in the layout. The \`transform\` property takes a list of **transform functions**: \`translate()\` moves, \`rotate()\` turns, \`scale()\` resizes, \`skew()\` slants, and \`matrix()\` expresses any 2D combination. 3D variants (\`translateZ()\`, \`rotateX()\`, \`rotateY()\`, \`perspective()\`, \`matrix3d()\`) add depth.

Since 2022 all major browsers also support the **individual transform properties** \`translate\`, \`rotate\` and \`scale\`, which can be set and animated independently of each other and of \`transform\`.`,

  why: `Transforms are the cheapest way to make things move. Sliding drawers, card flips, hover lifts, loading spinners, zoom-on-hover images and centring tricks all use them. Because a transform does not change layout, the browser can usually move the already-painted layer on the GPU instead of recalculating the position of every element on the page, which is what keeps animations at 60fps (or 120fps on high-refresh screens).

They also solve layout-independent problems: nudging an icon by 1px, mirroring an arrow with \`scale: -1 1\`, or centring an absolutely positioned element of unknown size with \`translate: -50% -50%\` (percentages in translate refer to the element's own size).`,

  how: `Layout runs first and produces the element's border box. The browser then builds a **transformation matrix** from the \`transform\` list and the individual properties, relative to the **transform origin** (by default the centre of the border box), and applies it when painting and compositing.

The full order is fixed by the spec: \`translate\`, then \`rotate\`, then \`scale\`, then the \`transform\` list, each multiplied together. Within the \`transform\` list, functions are multiplied left to right, which means that, read as operations on the element, they take effect **from right to left**: \`translate(100px) rotate(45deg)\` rotates first and then moves along the page's x axis; \`rotate(45deg) translate(100px)\` moves along the *rotated* x axis.

The transformed element keeps its original space in the flow: siblings do not move, scrollbars may appear if it overflows a scroll container, and it gains a **stacking context** and becomes the **containing block** for its \`position: fixed\` descendants.`,

  subtopics: [
    {
      title: "Transform functions and units",
      body: `- \`translate(x, y)\`, \`translateX()\`, \`translateY()\`: lengths or percentages; **percentages refer to the element's own border box**, not the parent.
- \`rotate(angle)\`: \`deg\`, \`rad\`, \`grad\` or \`turn\`. Positive angles rotate **clockwise** because the y axis points down.
- \`scale(sx, sy)\`: unitless factors or percentages (\`scale(150%)\`). Negative values mirror.
- \`skew(ax, ay)\`, \`skewX()\`, \`skewY()\`: slant along an axis. There is no individual \`skew\` property.
- \`matrix(a, b, c, d, e, f)\`: the general 2D affine form; DevTools and \`getComputedStyle\` report transforms in this form.

\`transform: none\` removes all functions. Setting \`transform\` replaces the **whole list**, so a hover rule that sets \`transform: scale(1.1)\` throws away an earlier \`translate(-50%, -50%)\`.`,
      code: {
        language: "css",
        code: `.badge  { transform: translate(4px, -2px) rotate(-8deg); }
.mirror { transform: scaleX(-1); }            /* flip horizontally */
.italic { transform: skewX(-12deg); }
.spin   { transform: rotate(0.25turn); }       /* same as 90deg */`,
      },
    },
    {
      title: "Order matters",
      body: `Matrix multiplication is not commutative, so the order of functions changes the result. A useful mental model: **read the list right to left**, applying each function to the element in the page's coordinate system. Equivalently, read it left to right and imagine each function moving the element's *local coordinate system*.

| \`transform\` | Effect on a box at the origin |
|---|---|
| \`translate(100px) rotate(90deg)\` | Rotates in place, then moves 100px right |
| \`rotate(90deg) translate(100px)\` | Moves 100px along the rotated x axis: ends up 100px **down** |
| \`scale(2) translate(50px)\` | The translation is scaled too: moves 100px |
| \`translate(50px) scale(2)\` | Moves 50px, then doubles in size |`,
    },
    {
      title: "Individual transform properties",
      body: `\`translate\`, \`rotate\` and \`scale\` are standalone properties (Baseline since 2022). They are applied in a **fixed order** (translate → rotate → scale), then any \`transform\` list on top. Their main advantage is composability: a hover rule can change \`scale\` without clobbering a \`translate\` used for positioning, and different animations can target different properties at the same time.

Syntax differs slightly from the functions: values are space-separated, not comma-separated: \`translate: 10px 20px\`, \`scale: 1.2\` or \`scale: -1 1\`, \`rotate: 45deg\` or \`rotate: x 30deg\` (axis then angle).`,
      code: {
        language: "css",
        code: `.tooltip {
  position: absolute;
  left: 50%;
  translate: -50% 0;            /* positioning */
}
.tooltip:hover { scale: 1.05; } /* does not wipe out the translate */`,
      },
    },
    {
      title: "transform-origin",
      body: `\`transform-origin\` sets the fixed point for rotate, scale and skew. The default is \`50% 50%\` (centre) for HTML elements and \`0 0\` for most SVG elements. Keywords (\`top left\`, \`bottom\`), lengths and percentages (of the border box) are accepted, plus a third value for the z offset in 3D.

Internally the browser computes \`translate(origin) × transform × translate(-origin)\`: it moves the origin to (0,0), applies the transform, and moves back. Translation is unaffected by the origin; only the other functions pivot around it.`,
      code: {
        language: "css",
        code: `.door        { transform-origin: left center; }   /* hinges on the left edge */
.door:hover  { rotate: y -70deg; }
.menu        { transform-origin: top right; scale: 0.95; } /* grows from its anchor */`,
      },
    },
    {
      title: "3D: perspective, transform-style and backface-visibility",
      body: `- \`perspective: 800px\` on a **parent** gives its children a shared vanishing point; the \`perspective()\` function inside \`transform\` gives a single element its own. Smaller values exaggerate depth. \`perspective-origin\` moves the vanishing point.
- \`transform-style: preserve-3d\` on a parent keeps its children in the same 3D space instead of flattening them onto the parent's plane. It is required for nested 3D (a cube made of six faces). Some properties force flattening: \`overflow\` other than visible/clip, \`filter\`, \`opacity < 1\`, \`clip-path\`, \`mask\`.
- \`backface-visibility: hidden\` hides an element when it is rotated away from the viewer, used for card flips where front and back faces are stacked.`,
      code: {
        language: "css",
        code: `.scene { perspective: 900px; }
.card  { transform-style: preserve-3d; transition: rotate 0.6s; display: grid; }
.card.is-flipped { rotate: y 180deg; }
.face  { grid-area: 1 / 1; backface-visibility: hidden; }
.face.back { rotate: y 180deg; }`,
      },
    },
    {
      title: "Transforms do not affect layout",
      body: `Layout uses the **untransformed** box. A \`scale(2)\` element still reserves its original space and overlaps its neighbours; a \`translate\` leaves a gap where the element was. That is a feature: it is why transforms animate without reflowing the page.

Side effects to remember: any transform other than \`none\` creates a **stacking context** (so \`z-index\` of children is scoped to it) and makes the element the **containing block for \`position: fixed\`** descendants, so a fixed modal inside a transformed wrapper is positioned relative to that wrapper, not the viewport. Transformed content can also cause scrollable overflow in a scroll container.`,
    },
  ],

  syntax: {
    body: "The transform toolkit at a glance:",
    code: {
      language: "css",
      code: `.el {
  transform: translate(10px, 20%) rotate(15deg) scale(1.1) skewX(5deg);
  transform-origin: 0 100%;       /* bottom-left corner */

  /* individual properties: applied translate → rotate → scale → transform */
  translate: 10px 20px;
  rotate: 15deg;                  /* or: rotate: y 45deg; rotate: 1 1 0 30deg; */
  scale: 1.1;                     /* or: scale: 2 0.5; */
}

.parent { perspective: 800px; perspective-origin: 50% 0; }
.child  { transform: rotateY(30deg) translateZ(40px); transform-style: preserve-3d; backface-visibility: hidden; }`,
    },
  },

  examples: [
    {
      id: "hover-lift",
      title: "Hover lift without layout shift",
      level: "basic",
      language: "css",
      code: `.card {
  transition: translate 150ms ease-out, box-shadow 150ms ease-out;
}
.card:hover {
  translate: 0 -4px;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.15);
}`,
      explanation: "The card moves up 4px on hover, but its neighbours do not move because the space it reserves in the layout is unchanged. Using the individual `translate` property means another rule can add `scale` or `rotate` without conflict.",
    },
    {
      id: "order-matters-js",
      title: "Why the order of transform functions matters",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Apply CSS transform functions to a point. CSS y points down,
// so a positive angle turns clockwise on screen.
const round = (v) => Math.round(v) + 0; // + 0 turns -0 into 0
const fns = {
  translate: ([x, y], dx) => [x + dx, y],
  rotate: ([x, y], deg) => {
    const r = (deg * Math.PI) / 180;
    return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
  },
};

// The list is applied to the element from right to left.
function apply(list, point) {
  return list.reduceRight((p, [name, arg]) => fns[name](p, arg), point).map(round);
}

const corner = [10, 0];
console.log("translate(100px) rotate(90deg):", apply([["translate", 100], ["rotate", 90]], corner));
console.log("rotate(90deg) translate(100px):", apply([["rotate", 90], ["translate", 100]], corner));`,
      expectedOutput: `translate(100px) rotate(90deg): [ 100, 10 ]
rotate(90deg) translate(100px): [ 0, 110 ]`,
      explanation: "With `translate(100px) rotate(90deg)` the point is rotated first (10,0 → 0,10) and then moved right (100,10). Reversing the list moves it first (110,0) and then rotates the moved point around the origin, sending it 110px down. Same functions, very different result.",
    },
    {
      id: "matrix-js",
      title: "Composing functions into one matrix",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A 2D CSS matrix(a, b, c, d, e, f) maps (x, y) to (a*x + c*y + e, b*x + d*y + f).
const multiply = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const translate = (x, y) => [1, 0, 0, 1, x, y];
const scale = (sx, sy) => [sx, 0, 0, sy, 0, 0];

// transform: translate(20px, 10px) scale(2)  → multiply left to right
const m = multiply(translate(20, 10), scale(2, 2));
console.log("matrix(" + m.join(", ") + ")");

// transform-origin: 50px 50px wraps the transform: T(origin) · M · T(-origin)
const withOrigin = multiply(multiply(translate(50, 50), scale(2, 2)), translate(-50, -50));
console.log("scale(2) about 50px 50px → matrix(" + withOrigin.join(", ") + ")");`,
      expectedOutput: `matrix(2, 0, 0, 2, 20, 10)
scale(2) about 50px 50px → matrix(2, 0, 0, 2, -50, -50)`,
      explanation: "This is what the browser does internally and why `getComputedStyle(el).transform` returns a `matrix(...)` string. The second line shows how `transform-origin` is implemented: scaling around the centre of a 100×100 box is the same as scaling around (0,0) and shifting by -50px so the centre stays put.",
    },
    {
      id: "card-flip",
      title: "Real-world: a 3D card flip",
      level: "real-world",
      language: "html",
      code: `<div class="scene">
  <button class="card" aria-pressed="false">
    <span class="face front">Question</span>
    <span class="face back">Answer</span>
  </button>
</div>

<style>
  .scene { perspective: 1000px; }
  .card {
    display: grid;
    transform-style: preserve-3d;
    transition: rotate 0.6s cubic-bezier(0.3, 0.7, 0.4, 1);
  }
  .card[aria-pressed="true"] { rotate: y 180deg; }
  .face { grid-area: 1 / 1; backface-visibility: hidden; padding: 2rem; }
  .back { rotate: y 180deg; }
  @media (prefers-reduced-motion: reduce) { .card { transition: none; } }
</style>`,
      explanation: "Both faces share one grid cell. The back face starts rotated 180° so its back is towards the viewer and hidden. Rotating the card keeps the children in 3D space (`preserve-3d`), so the front turns away and the back turns towards the viewer. A script toggles `aria-pressed`, which keeps state accessible.",
    },
  ],

  internals: `### From property values to a matrix

During style computation, \`transform\` stays a list of functions; that list (not a matrix) is the computed value, and it is what gets interpolated during transitions and animations. At paint time the browser multiplies \`translate\`, \`rotate\`, \`scale\` and the \`transform\` list, wrapped in the transform-origin translation, into a single 4×4 matrix. 2D transforms are a special case where only six entries are meaningful, which is why \`matrix()\` has six arguments and \`matrix3d()\` has sixteen.

### Why transforms are cheap

Layout happens before transforms are applied, so changing a transform skips layout. If the element is on its own **compositor layer** (promoted because it is animating a transform, has \`will-change: transform\`, or has a 3D transform), changing the transform also skips paint: the GPU redraws the existing layer texture with a new matrix on the compositor thread. This is why transform animations stay smooth even when JavaScript is blocking the main thread.

### Hit testing and bounding boxes

Although layout ignores transforms, **hit testing does not**: clicks land on the transformed shape. \`getBoundingClientRect()\` returns the axis-aligned box around the transformed element, while \`offsetWidth\`/\`offsetLeft\` report the untransformed layout box.`,

  mistakes: [
    {
      title: "Overwriting an existing transform on hover",
      explanation: "Setting `transform` replaces the whole list. A centred element jumps when hovered because the translate is lost.",
      wrong: { language: "css", code: `.modal { transform: translate(-50%, -50%); }\n.modal:hover { transform: scale(1.02); }  /* jumps off-centre */` },
      right: { language: "css", code: `.modal { translate: -50% -50%; }\n.modal:hover { scale: 1.02; }  /* independent properties compose */` },
    },
    {
      title: "Expecting neighbours to make room for a scaled element",
      explanation: "Transforms do not change layout, so a scaled element overlaps its siblings. Change width/height or padding if surrounding content must reflow, and accept the layout cost.",
      wrong: { language: "css", code: `.thumb:hover { transform: scale(1.5); } /* expected the grid to grow */` },
      right: { language: "css", code: `.thumb { position: relative; }\n.thumb:hover { scale: 1.5; z-index: 1; } /* overlap is intentional; raise it */` },
    },
    {
      title: "position: fixed inside a transformed ancestor",
      explanation: "Any transform makes the element the containing block for fixed descendants, so a fixed modal or toast scrolls with the transformed wrapper.",
      wrong: { language: "css", code: `.page { transform: translateZ(0); } /* "GPU hack" */\n.page .toast { position: fixed; bottom: 1rem; } /* no longer viewport-fixed */` },
      right: { language: "css", code: `/* Remove the needless transform, or render the toast outside .page (or in the top layer with <dialog>/popover) */\n.toast { position: fixed; bottom: 1rem; }` },
    },
    {
      title: "Forgetting perspective for 3D rotations",
      explanation: "Without `perspective`, `rotateY()` just looks like a horizontal squash because there is no depth projection.",
      wrong: { language: "css", code: `.card:hover { transform: rotateY(40deg); }` },
      right: { language: "css", code: `.scene { perspective: 800px; }\n.card:hover { transform: rotateY(40deg); }` },
    },
  ],

  bestPractices: [
    "Prefer the individual `translate`, `rotate` and `scale` properties when different rules or animations need to change different parts of the transform.",
    "Animate `transform` and `opacity` rather than `top`/`left`/`width`/`height`: they skip layout and usually paint.",
    "Set `transform-origin` explicitly for menus, popovers and doors so they grow or swing from their anchor.",
    "Do not add `transform: translateZ(0)` everywhere as a performance hack: each layer costs GPU memory and it changes containing blocks and stacking.",
    "Use `perspective` on the parent so siblings share one vanishing point.",
    "Respect `prefers-reduced-motion` for large rotations, flips and zooms.",
  ],

  interview: [
    {
      question: "Why does `rotate(45deg) translate(100px)` give a different result from `translate(100px) rotate(45deg)`?",
      answer: "Transform functions are multiplied as matrices, and matrix multiplication is not commutative. The list is effectively applied from right to left to the element: in the first case the element is translated along x and the result is rotated, so it travels along the 45° diagonal; in the second it is rotated in place and then moved 100px to the right.",
      level: "intermediate",
    },
    {
      question: "Why are transforms better for animation than changing `left` or `margin`?",
      answer: "Changing `left` or `margin` changes geometry, so the browser must recalculate layout for the element and often its neighbours, then repaint. Transforms are applied after layout; if the element is on a compositor layer, the compositor thread can just redraw the existing texture with a new matrix, skipping layout and paint and continuing even when the main thread is busy.",
      level: "intermediate",
    },
    {
      question: "What side effects does applying a transform have besides moving the element?",
      answer: "Any non-`none` transform creates a stacking context, makes the element the containing block for `position: fixed` and `absolute` descendants, may promote it to its own compositor layer, and can create scrollable overflow. Layout itself is unchanged: the element keeps its original space.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "apply-transform-list",
      title: "Apply a transform list to a point",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`applyTransforms(point, list)\` that returns where the point \`[x, y]\` ends up after a CSS \`transform\` list (transform-origin at 0 0).

Each item is one of:
- \`{ fn: "translate", x, y }\`
- \`{ fn: "rotate", deg }\` (positive = clockwise on screen, since y points down)
- \`{ fn: "scale", x, y }\`

Remember: the list is applied to the element **from right to left**. Round both coordinates with \`Math.round\` and make sure \`-0\` becomes \`0\`.`,
      requirements: ["Apply functions right to left", "Rotate with x' = x·cos − y·sin, y' = x·sin + y·cos", "Round results and normalise -0"],
      input: `applyTransforms([10, 0], [{ fn: "translate", x: 100, y: 0 }, { fn: "rotate", deg: 90 }])`,
      expectedOutput: `[100, 10]`,
      starter: `function applyTransforms(point, list) {
  let [x, y] = point;
  for (const t of list) {
    if (t.fn === "translate") { x += t.x; y += t.y; }
    if (t.fn === "scale") { x *= t.x; y *= t.y; }
    if (t.fn === "rotate") {
      const r = (t.deg * Math.PI) / 180;
      [x, y] = [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
    }
  }
  return [Math.round(x), Math.round(y)];
}
`,
      hints: [
        "The starter loops in the wrong direction.",
        "Iterate from `list.length - 1` down to 0, or use `[...list].reverse()`.",
        "`Math.round(v) + 0` converts -0 to 0.",
      ],
      tests: [
        { description: "single translate", call: `applyTransforms([5, 5], [{ fn: "translate", x: 10, y: -5 }])`, expected: [15, 0] },
        { description: "rotate then translate (list order translate, rotate)", call: `applyTransforms([10, 0], [{ fn: "translate", x: 100, y: 0 }, { fn: "rotate", deg: 90 }])`, expected: [100, 10] },
        { description: "translate then rotate (list order rotate, translate)", call: `applyTransforms([10, 0], [{ fn: "rotate", deg: 90 }, { fn: "translate", x: 100, y: 0 }])`, expected: [0, 110] },
        { description: "scale also scales a later-applied translate", call: `applyTransforms([0, 0], [{ fn: "scale", x: 2, y: 2 }, { fn: "translate", x: 50, y: 0 }])`, expected: [100, 0] },
        { description: "mirror and rotate", call: `applyTransforms([10, 20], [{ fn: "rotate", deg: 180 }, { fn: "scale", x: -1, y: 1 }])`, expected: [10, -20], hidden: true },
        { description: "empty list returns the point", call: `applyTransforms([3, 4], [])`, expected: [3, 4], hidden: true },
      ],
      solution: `function applyTransforms(point, list) {
  let [x, y] = point;
  for (let i = list.length - 1; i >= 0; i--) {
    const t = list[i];
    if (t.fn === "translate") { x += t.x; y += t.y; }
    else if (t.fn === "scale") { x *= t.x; y *= t.y; }
    else if (t.fn === "rotate") {
      const r = (t.deg * Math.PI) / 180;
      [x, y] = [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
    }
  }
  return [Math.round(x) + 0, Math.round(y) + 0];
}`,
      explanation: "The transform list multiplies matrices left to right, and multiplying a point by `A·B` means applying `B` first. Iterating from the end reproduces that. The scale-then-translate test shows the classic surprise: in `scale(2) translate(50px)` the translation is itself doubled.",
    },
    {
      kind: "self-check",
      id: "flip-card-css",
      title: "Build an accessible 3D flip card",
      difficulty: "hard",
      language: "css",
      prompt: "Write the CSS for a flip card: a `.scene` wrapper, a `.card` that flips around the vertical axis when it has the class `.is-flipped`, and `.front`/`.back` faces stacked on top of each other. The flip should take 600ms, the back must not show through the front, and users who prefer reduced motion should see an instant swap.",
      requirements: ["Use perspective on the wrapper", "Keep faces in 3D space", "Hide back faces", "Honour prefers-reduced-motion"],
      hints: ["Stack both faces in one grid cell with `grid-area: 1 / 1`.", "The back face needs to start rotated 180° around y, and the card needs `transform-style: preserve-3d`."],
      checklist: [
        "`.scene` sets `perspective` (roughly 600px–1200px)",
        "`.card` has `transform-style: preserve-3d` and a transition on `rotate` or `transform`",
        "`.card.is-flipped` rotates 180deg around the y axis",
        "Both faces have `backface-visibility: hidden`, and `.back` starts at `rotate: y 180deg`",
        "A `prefers-reduced-motion: reduce` media query removes or shortens the transition",
      ],
      solution: `.scene { perspective: 1000px; }
.card {
  display: grid;
  transform-style: preserve-3d;
  transition: rotate 600ms ease-in-out;
}
.card.is-flipped { rotate: y 180deg; }
.front, .back {
  grid-area: 1 / 1;
  backface-visibility: hidden;
}
.back { rotate: y 180deg; }

@media (prefers-reduced-motion: reduce) {
  .card { transition: none; }
}`,
      explanation: "Perspective gives depth, `preserve-3d` keeps the faces in the card's 3D space so they rotate with it, and hidden back faces ensure only the face pointing at the viewer is visible. The reduced-motion query keeps the feature but removes the vestibular trigger.",
    },
  ],

  quiz: [
    {
      id: "q-layout",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An element with `transform: scale(2)` pushes its siblings apart to make room for its larger size.",
      answer: false,
      explanation: "Transforms are applied after layout; the element keeps its original space and overlaps neighbours.",
    },
    {
      id: "q-percent",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In `translate: -50% -50%`, what are the percentages relative to?",
      options: ["The parent's content box", "The viewport", "The element's own border box", "The containing block"],
      answer: 2,
      optionNotes: ["That is what `left: 50%` uses, not translate.", null, null, "Containing block is for `top`/`left` percentages."],
      explanation: "Translate percentages refer to the element's own size, which is why `translate: -50% -50%` centres an element of unknown size.",
    },
    {
      id: "q-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A box at the origin gets `transform: scale(2) translate(30px)`. How far right does its origin move?",
      options: ["30px", "60px", "15px", "0px"],
      answer: 1,
      explanation: "Applied right to left: translate 30px, then the whole result is scaled by 2, so the translation becomes 60px.",
    },
    {
      id: "q-hover-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`.pop { transform: translate(-50%, -50%) } .pop:hover { transform: rotate(3deg) }`. What goes wrong on hover?",
      options: ["Nothing", "The element jumps because the translate is replaced", "The rotation is ignored", "The element is removed from layout"],
      answer: 1,
      explanation: "`transform` is one property; the hover rule replaces the list. Use `rotate: 3deg` (individual property) or repeat the translate.",
    },
    {
      id: "q-3d",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which property, set to `hidden`, stops the back of a rotated element from being visible?",
      accepted: ["backface-visibility"],
      explanation: "`backface-visibility: hidden` hides an element whose back faces the viewer.",
    },
  ],

  recap: [
    "Transforms change how a box is drawn, not where it is laid out; neighbours never move.",
    "The transform list is applied right to left; order changes the result.",
    "`translate`, `rotate` and `scale` properties compose independently, in that fixed order, before `transform`.",
    "`transform-origin` sets the pivot for rotate/scale/skew; translate percentages refer to the element's own box.",
    "3D needs `perspective`; nested 3D needs `transform-style: preserve-3d`; flips need `backface-visibility: hidden`.",
    "Transforms create a stacking context and a containing block for fixed descendants.",
  ],

  flashcards: [
    { id: "fc-order", kind: "concept", front: "In which order are functions in a `transform` list applied to the element?", back: "Right to left (the matrices are multiplied left to right)." },
    { id: "fc-individual", kind: "syntax", front: "Scale on hover without losing an existing translate?", back: "Use the individual property: `scale: 1.05;`" },
    { id: "fc-origin", kind: "definition", front: "Default `transform-origin` for HTML elements?", back: "`50% 50%`: the centre of the border box." },
    { id: "fc-fixed", kind: "mistake", front: "Why is my `position: fixed` toast scrolling with the page?", back: "An ancestor has a transform, which makes it the containing block for fixed descendants." },
  ],

  references: [
    { label: "MDN: transform", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/transform" },
    { label: "MDN: Using CSS transforms", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_transforms/Using_CSS_transforms" },
    { label: "MDN: translate property", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/translate" },
    { label: "W3C: CSS Transforms Module Level 2", url: "https://www.w3.org/TR/css-transforms-2/" },
  ],
};

export default lesson;
