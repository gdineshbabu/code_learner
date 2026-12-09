import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "gradients-and-backgrounds",
  title: "Gradients and Background Layers",
  level: "intermediate",
  minutes: 35,
  summary: "Paint with linear, radial and conic gradients (including repeating patterns, hard stops, colour hints and oklch interpolation) and combine them as layered backgrounds with size, position, repeat and clip.",
  objectives: [
    "Write linear-, radial- and conic-gradient() with angles, shapes, colour stops and hints",
    "Create stripes, pie charts and patterns with hard stops and repeating gradients",
    "Choose an interpolation colour space to avoid grey midpoints",
    "Stack multiple background layers and control background-size, -position, -repeat, -origin and -clip",
  ],
  keyConcepts: ["linear-gradient()", "radial-gradient()", "conic-gradient()", "repeating-*-gradient()", "Colour stops and hints", "Hard stops", "in oklch interpolation", "Multiple backgrounds", "background-clip / origin", "Gradient borders"],

  what: `A **CSS gradient** is a generated **image** (\`<gradient>\` is a kind of \`<image>\`) that smoothly transitions between colours. Because it is an image, you use it wherever an image is accepted: \`background-image\`, \`border-image\`, \`mask-image\`, \`list-style-image\`. There are three shapes, **linear** (along a line), **radial** (outwards from a point) and **conic** (around a point), each with a \`repeating-\` variant.

**Backgrounds** are a stack of such images (plus one \`background-color\` at the bottom) that you position, size, repeat and clip independently.`,

  why: `Gradients replace image files for many decorative effects: subtle surface shading, overlays that keep text readable on photos, stripes, progress rings, pie charts, skeleton loaders and patterned backgrounds. They cost no network request, stay crisp at any resolution, and can be themed with custom properties.

Knowing the background layering model also fixes everyday problems: a hero image with a dark overlay, a gradient border on a rounded card (which \`border-image\` cannot do), or text filled with a gradient via \`background-clip: text\`.`,

  how: `A gradient has **no intrinsic size**: it is painted to fill the **background positioning area** of each layer (or a tile of size \`background-size\`). The browser computes a **gradient line** (linear), **ending shape** (radial) or **angle range** (conic), places each **colour stop** on it, fills in missing stop positions, and interpolates colours between adjacent stops.

Backgrounds are painted bottom-up: \`background-color\` first, then the **last** listed image, up to the **first** listed image on top. Each comma-separated value in \`background-size\`, \`background-position\`, \`background-repeat\` etc. applies to the layer at the same index.`,

  subtopics: [
    {
      title: "linear-gradient(): direction, angles and stops",
      body: `\`linear-gradient(direction, stops…)\`. Direction is an angle (\`0deg\` points **up**, \`90deg\` right, increasing clockwise) or a side/corner keyword (\`to right\`, \`to bottom left\`). The default is \`to bottom\` (180deg). With a corner keyword the angle adapts so the corner colour lands exactly in the corner even on non-square boxes.

Each stop is a colour with an optional position (\`%\` or length) or two positions (\`red 20% 40%\`, a solid band). Two stops at the same position make a **hard edge** with no blending.`,
      code: {
        language: "css",
        code: `.a { background: linear-gradient(#e0e7ff, #fff); }               /* top → bottom */
.b { background: linear-gradient(135deg, #6366f1, #ec4899); }
.c { background: linear-gradient(to right, red 0 33%, white 0 66%, blue 0); } /* hard-stop flag */`,
      },
    },
    {
      title: "radial-gradient() and conic-gradient()",
      body: `\`radial-gradient(shape size at position, stops…)\`: shape is \`circle\` or \`ellipse\` (default); size is \`closest-side\`, \`farthest-corner\` (default), \`closest-corner\`, \`farthest-side\` or explicit lengths; position defaults to \`center\`.

\`conic-gradient(from angle at position, stops…)\`: stops are placed around the centre using angles or percentages of a full turn. With hard stops it draws **pie charts** and **colour wheels**; combined with a radial mask it draws **progress rings**.`,
      code: {
        language: "css",
        code: `.spotlight { background: radial-gradient(circle at 30% 20%, #fef3c7, transparent 60%); }
.pie {
  border-radius: 50%;
  background: conic-gradient(#22c55e 0 40%, #f59e0b 0 70%, #ef4444 0);
}
.wheel { background: conic-gradient(in oklch longer hue, red, red); border-radius: 50%; }`,
      },
    },
    {
      title: "Repeating gradients and patterns",
      body: `\`repeating-linear-gradient()\` (and the radial/conic variants) repeat the stop list indefinitely, with the period equal to the distance between the first and last stop. Combined with hard stops this gives stripes. Alternatively, a normal gradient with a small \`background-size\` tiles because backgrounds repeat by default; that is how checkerboards and dot grids are made.`,
      code: {
        language: "css",
        code: `.stripes {
  background: repeating-linear-gradient(45deg, #fde68a 0 10px, #fef3c7 10px 20px);
}
.dots {
  background-image: radial-gradient(#94a3b8 1px, transparent 1.5px);
  background-size: 16px 16px;     /* each 16px tile contains one dot */
}`,
      },
    },
    {
      title: "Colour hints and interpolation spaces",
      body: `A bare position between two stops is a **colour hint**: \`linear-gradient(red, 20%, blue)\` moves the 50/50 midpoint to 20% instead of halfway, using an exponential curve.

Legacy gradients interpolate in **sRGB** with premultiplied alpha, which can produce dull grey midpoints (yellow → blue goes through grey). CSS Color 4 lets you choose the space: \`linear-gradient(in oklch, …)\` or \`in oklab\` keeps midpoints vivid and perceptually even. For polar spaces you can pick the hue path: \`in oklch longer hue\` goes the long way round the wheel (a rainbow). Supported in all current evergreen browsers.

Since premultiplied alpha is used, \`transparent\` in a gradient no longer causes the grey fringe that old browsers showed.`,
      code: {
        language: "css",
        code: `.dull  { background: linear-gradient(90deg, yellow, blue); }           /* greyish middle */
.vivid { background: linear-gradient(in oklch 90deg, yellow, blue); }  /* stays saturated */
.hint  { background: linear-gradient(90deg, #0ea5e9, 25%, #1e293b); }`,
      },
    },
    {
      title: "Multiple backgrounds, size, position, origin and clip",
      body: `\`background\` accepts a comma-separated list of layers; only the **last** layer may include a colour. Key longhands:

- \`background-size\`: \`cover\` (fill, may crop), \`contain\` (fit, may letterbox), or lengths.
- \`background-position\`: keywords, percentages (\`50% 50%\` aligns the image's centre with the box's centre) or edge offsets (\`right 1rem bottom 1rem\`).
- \`background-repeat\`: \`no-repeat\`, \`repeat-x\`, \`space\`, \`round\`.
- \`background-origin\`: which box positions the image (\`padding-box\` default).
- \`background-clip\`: where painting stops (\`border-box\` default, \`padding-box\`, \`content-box\`, \`text\`).
- \`background-attachment: fixed\` pins to the viewport (expensive on scroll and ignored on iOS Safari).

**Gradient borders** on rounded boxes use two layers with different clips: a solid fill clipped to \`padding-box\` on top of a gradient clipped to \`border-box\`, with a transparent border letting the gradient show.`,
      code: {
        language: "css",
        code: `.hero {
  background:
    linear-gradient(rgb(0 0 0 / 0.55), rgb(0 0 0 / 0.2)),  /* top layer: overlay */
    url("/img/hero.avif") center / cover no-repeat,          /* middle layer: photo */
    #0f172a;                                                 /* bottom: colour while loading */
}
.gradient-border {
  border: 2px solid transparent;
  border-radius: 12px;
  background:
    linear-gradient(var(--surface, white) 0 0) padding-box,
    linear-gradient(135deg, #6366f1, #ec4899) border-box;
}
.gradient-text {
  background: linear-gradient(90deg, #6366f1, #ec4899);
  background-clip: text;
  color: transparent;
}`,
      },
    },
  ],

  syntax: {
    body: "Gradient and background grammar at a glance:",
    code: {
      language: "css",
      code: `linear-gradient([in <space>] [<angle> | to <side-or-corner>], <color> [<pos> [<pos>]], [<hint>,] ...)
radial-gradient([in <space>] [circle | ellipse] [<size>] [at <position>], <stops>)
conic-gradient([in <space>] [from <angle>] [at <position>], <color> [<angle> | <percentage>], ...)
repeating-linear-gradient(...)   /* same grammar, repeats the stop list */

/* background shorthand, one per layer, colour only in the last: */
background: <image> <position> / <size> <repeat> <attachment> <origin> <clip>, ..., <color>;`,
    },
  },

  examples: [
    {
      id: "stop-fixup",
      title: "How missing stop positions are filled in",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Positions in %, undefined = not specified
function resolve(positions) {
  const pos = [...positions];
  if (pos[0] === undefined) pos[0] = 0;
  if (pos.at(-1) === undefined) pos[pos.length - 1] = 100;
  for (let i = 1; i < pos.length; i++) {
    if (pos[i] !== undefined) continue;
    let j = i;
    while (pos[j] === undefined) j++;
    const step = (pos[j] - pos[i - 1]) / (j - i + 1);
    for (let k = i; k < j; k++) pos[k] = pos[i - 1] + step * (k - i + 1);
  }
  return pos;
}
console.log(resolve([undefined, undefined, undefined]));            // red, green, blue
console.log(resolve([undefined, 20, undefined, undefined]));        // a, b 20%, c, d
console.log(resolve([undefined, undefined, undefined, undefined, undefined]));`,
      expectedOutput: `[ 0, 50, 100 ]
[ 0, 20, 60, 100 ]
[ 0, 25, 50, 75, 100 ]`,
      explanation: "The first stop defaults to 0% and the last to 100%. Stops without positions are spread evenly between the nearest positioned neighbours, which is why `linear-gradient(red, green, blue)` puts green exactly in the middle.",
    },
    {
      id: "colour-hint",
      title: "What a colour hint does to the blend",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// linear-gradient(red 0%, 20%, blue 100%): a colour hint at 20%
// Spec: progress P between stops is remapped to P ** (ln 0.5 / ln H)
function blendAmount(pos, start, hint, end) {
  const P = (pos - start) / (end - start);
  const H = (hint - start) / (end - start);
  return P ** (Math.log(0.5) / Math.log(H));
}
for (const pos of [10, 20, 50, 80]) {
  const t = blendAmount(pos, 0, 20, 100);
  console.log(pos + "%:", Math.round(t * 100) + "% blue");
}`,
      expectedOutput: `10%: 37% blue
20%: 50% blue
50%: 74% blue
80%: 91% blue`,
      explanation: "Without a hint the colour is 50% blue at the 50% position. The hint moves that midpoint to 20%; the exponent bends the curve so the blend still starts at pure red and ends at pure blue. Hints are handy for overlays where you want darkness to fall off quickly.",
    },
    {
      id: "progress-ring",
      title: "A progress ring driven by a custom property",
      level: "advanced",
      language: "css",
      code: `.ring {
  --value: 72;                       /* set from HTML: style="--value: 72" */
  inline-size: 6rem;
  aspect-ratio: 1;
  border-radius: 50%;
  background: conic-gradient(#22c55e calc(var(--value) * 1%), #e2e8f0 0);
  mask: radial-gradient(farthest-side, transparent calc(100% - 10px), #000 calc(100% - 9px));
}`,
      explanation: "The conic gradient fills `--value`% of the circle with a hard stop (`0` means \"at the previous stop's position\"). A radial gradient used as a mask cuts out the centre, leaving a 10px ring. The slight 1px difference in the mask anti-aliases the inner edge. Registering `--value` with `@property` (next lesson) would even let it animate.",
    },
    {
      id: "card-real-world",
      title: "Real-world: a hero with overlay, pattern and gradient-bordered card",
      level: "real-world",
      language: "css",
      code: `.hero {
  min-block-size: 60vh;
  display: grid;
  place-items: center;
  background:
    linear-gradient(in oklch 180deg, oklch(0.2 0.05 265 / 0.85), oklch(0.2 0.05 265 / 0.4)),
    url("/img/team.avif") center 30% / cover no-repeat,
    oklch(0.2 0.05 265);
  color: white;
}
.hero-card {
  padding: 2rem;
  border: 2px solid transparent;
  border-radius: 1rem;
  background:
    linear-gradient(oklch(0.22 0.04 265) 0 0) padding-box,
    linear-gradient(135deg, oklch(0.7 0.2 290), oklch(0.75 0.18 200)) border-box;
}
.section-alt {
  background-color: oklch(0.97 0.01 265);
  background-image: radial-gradient(oklch(0.85 0.02 265) 1px, transparent 1.5px);
  background-size: 20px 20px;
}`,
      explanation: "The hero stacks an overlay above a cover photo above a fallback colour that shows while the image loads, guaranteeing readable white text. The card uses the two-layer clip trick for a rounded gradient border. The alternate section uses a tiled radial gradient as a dot pattern with no image request.",
    },
  ],

  internals: `### Painting a gradient

Gradients are rasterised on the fly by the graphics library (Skia in Chrome, WebRender/Skia in Firefox, Core Graphics in Safari), usually on the GPU as a shader: each pixel computes its position along the gradient line (or radius, or angle), finds the two surrounding stops and interpolates. That is why gradients are resolution-independent. Because they have no intrinsic size, the "image" is sized to the background positioning area, or to \`background-size\` for tiles.

### Stop fix-up

Before painting, the CSS Images spec fixes up stops: first stop defaults to 0%, last to 100%; any stop positioned before an earlier one is clamped to the largest earlier position (this is what makes \`red 50%, blue 0\` a hard edge); unpositioned runs are distributed evenly. Then the gradient line's length is computed; for an angle it is chosen so that the corners get the first and last colours exactly.

### Layers and performance

Each background layer is a separate paint operation in the element's paint record. Changing a gradient forces a repaint of the element, not a re-layout; animating gradient colours directly is therefore paint-heavy. Animating a registered custom property used by the gradient is also a repaint each frame, so for large areas prefer animating \`opacity\` or \`transform\` of a layer.`,

  mistakes: [
    {
      title: "Expecting 0deg to point right",
      explanation: "CSS gradient angles are bearings: 0deg points up (towards the top), 90deg points right. This differs from maths conventions.",
      wrong: { language: "css", code: `/* intended: left → right */\nbackground: linear-gradient(0deg, red, blue);` },
      right: { language: "css", code: `background: linear-gradient(90deg, red, blue); /* or: to right */` },
    },
    {
      title: "Putting the colour in a non-final layer",
      explanation: "Only the last layer may contain a background colour. A colour in an earlier layer invalidates the whole declaration.",
      wrong: { language: "css", code: `background: #000, url(hero.jpg) center / cover;` },
      right: { language: "css", code: `background: url(hero.jpg) center / cover, #000;` },
    },
    {
      title: "Using border-image for a rounded gradient border",
      explanation: "`border-image` ignores `border-radius`, so the corners stay square.",
      wrong: { language: "css", code: `.card { border: 2px solid; border-image: linear-gradient(red, blue) 1; border-radius: 12px; }` },
      right: { language: "css", code: `.card {\n  border: 2px solid transparent; border-radius: 12px;\n  background: linear-gradient(white 0 0) padding-box, linear-gradient(red, blue) border-box;\n}` },
    },
    {
      title: "Text on images without an overlay or fallback colour",
      explanation: "Text over a photo may be unreadable on some crops and invisible while the image loads.",
      wrong: { language: "css", code: `.hero { background: url(hero.jpg) center / cover; color: white; }` },
      right: { language: "css", code: `.hero { background: linear-gradient(rgb(0 0 0 / 0.5), rgb(0 0 0 / 0.5)), url(hero.jpg) center / cover, #111; color: white; }` },
    },
  ],

  bestPractices: [
    "Prefer gradients over image files for decoration; they are free to load and scale perfectly.",
    "Interpolate in oklch or oklab when blending saturated colours of different hues.",
    "Always give hero backgrounds a fallback colour and an overlay that guarantees text contrast.",
    "Use hard stops and repeating gradients for patterns, and custom properties to make them themable.",
    "Avoid `background-attachment: fixed` and per-frame gradient animation on large areas; they are paint-expensive.",
  ],

  interview: [
    {
      question: "How would you create a gradient border on an element with rounded corners?",
      answer: "Use a transparent border and two background layers: a solid colour (written as a gradient, e.g. `linear-gradient(white 0 0)`) clipped to `padding-box` on top, and the gradient clipped to `border-box` below. The gradient only shows through the transparent border area, and both layers respect `border-radius`. `border-image` cannot do it because it ignores border-radius.",
      level: "intermediate",
    },
    {
      question: "Why can a gradient between two saturated colours look grey in the middle, and how do you fix it?",
      answer: "Legacy gradients interpolate in gamma-encoded sRGB, where the straight line between, say, yellow and blue passes near grey. Specifying a perceptual space, `linear-gradient(in oklch, yellow, blue)`, interpolates lightness, chroma and hue separately so the midpoint stays saturated.",
      level: "advanced",
    },
    {
      question: "In what order are multiple backgrounds painted?",
      answer: "Bottom-up: the background colour first, then the last image in the list, up to the first image, which is on top. Each comma-separated longhand value applies to the layer with the same index.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-stops",
      title: "Implement gradient colour-stop fix-up",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`resolveStops(stops)\` where \`stops\` is an array of \`{ color, pos }\` objects and \`pos\` is a number (percent) or missing. Return the array of resolved positions following the CSS Images rules:

1. If the first stop has no position, it is 0. If the last has none, it is 100.
2. If a positioned stop is **less than** any earlier position, it becomes the largest earlier position.
3. Each run of unpositioned stops is spaced evenly between the positioned stops on either side.`,
      requirements: ["Apply defaults for first and last", "Clamp decreasing positions", "Distribute runs evenly"],
      input: `resolveStops([{ color: "red" }, { color: "green", pos: 20 }, { color: "blue" }, { color: "gold" }])`,
      expectedOutput: `[0, 20, 60, 100]`,
      starter: `function resolveStops(stops) {
  return stops.map((s, i) => s.pos ?? (i / (stops.length - 1)) * 100);
}
`,
      hints: [
        "Copy the positions into an array first, then fix the first and last.",
        "Walk forward keeping the maximum position seen so far; clamp positioned stops to it.",
        "For each run of missing positions, find the next defined index j and divide the gap by (j - i + 1).",
      ],
      tests: [
        { description: "three unpositioned stops", call: `resolveStops([{ color: "red" }, { color: "green" }, { color: "blue" }])`, expected: [0, 50, 100] },
        { description: "run after a positioned stop", call: `resolveStops([{ color: "red" }, { color: "green", pos: 20 }, { color: "blue" }, { color: "gold" }])`, expected: [0, 20, 60, 100] },
        { description: "decreasing position is clamped (hard stop)", call: `resolveStops([{ color: "red", pos: 50 }, { color: "green", pos: 30 }, { color: "blue" }])`, expected: [50, 50, 100] },
        { description: "clamp then distribute", call: `resolveStops([{ color: "a", pos: 10 }, { color: "b" }, { color: "c", pos: 5 }, { color: "d" }])`, expected: [10, 10, 10, 100], hidden: true },
      ],
      solution: `function resolveStops(stops) {
  const pos = stops.map((s) => s.pos);
  if (pos[0] === undefined) pos[0] = 0;
  if (pos[pos.length - 1] === undefined) pos[pos.length - 1] = 100;
  let max = -Infinity;
  for (let i = 0; i < pos.length; i++) {
    if (pos[i] === undefined) continue;
    if (pos[i] < max) pos[i] = max;
    max = pos[i];
  }
  for (let i = 0; i < pos.length; i++) {
    if (pos[i] !== undefined) continue;
    let j = i;
    while (pos[j] === undefined) j++;
    const start = pos[i - 1];
    const end = pos[j];
    const n = j - i + 1;
    for (let k = i; k < j; k++) pos[k] = start + ((end - start) * (k - i + 1)) / n;
    i = j;
  }
  return pos;
}`,
      explanation: "This mirrors the spec's three fix-up steps in order. Clamping happens before distribution, which is why `red 50%, blue 0` is the idiomatic hard stop: `0` is clamped up to 50%. The distribution step divides each gap into equal parts.",
    },
    {
      kind: "self-check",
      id: "pattern-library",
      title: "Build a small pattern and effects library",
      difficulty: "medium",
      language: "css",
      prompt: "Write CSS classes using only gradients (no image files): `.stripes` (diagonal 45° stripes, 8px bands), `.checker` (16px checkerboard), `.pie` (a pie chart for 50% / 30% / 20%), `.fade-bottom` (content that fades to the page background at the bottom 4rem) and `.gradient-border` (rounded card with a 2px gradient border).",
      requirements: ["Gradients only", "Hard stops where edges must be crisp", "Gradient border must respect border-radius"],
      hints: ["A checkerboard is a conic gradient with four quarters, tiled with background-size.", "For the fade, an absolutely positioned ::after with a linear gradient to the background colour works well."],
      checklist: [
        "`.stripes` uses `repeating-linear-gradient(45deg, …)` with hard stops",
        "`.checker` tiles with `background-size` (e.g. conic-gradient with 25% quarters)",
        "`.pie` uses `conic-gradient` with hard stops at 50% and 80% and `border-radius: 50%`",
        "`.fade-bottom` keeps the text readable above the fade and ends at the page background colour",
        "`.gradient-border` uses padding-box/border-box layers with a transparent border",
      ],
      solution: `.stripes { background: repeating-linear-gradient(45deg, #e2e8f0 0 8px, #f8fafc 8px 16px); }
.checker {
  background: conic-gradient(#cbd5e1 25%, #fff 0 50%, #cbd5e1 0 75%, #fff 0) 0 0 / 32px 32px;
}
.pie {
  inline-size: 10rem; aspect-ratio: 1; border-radius: 50%;
  background: conic-gradient(#3b82f6 0 50%, #f59e0b 0 80%, #10b981 0);
}
.fade-bottom { position: relative; max-block-size: 12rem; overflow: hidden; }
.fade-bottom::after {
  content: ""; position: absolute; inset: auto 0 0 0; block-size: 4rem;
  background: linear-gradient(to bottom, transparent, var(--page-bg, white));
  pointer-events: none;
}
.gradient-border {
  border: 2px solid transparent; border-radius: 1rem; padding: 1.5rem;
  background:
    linear-gradient(var(--page-bg, white) 0 0) padding-box,
    linear-gradient(135deg, #6366f1, #ec4899) border-box;
}`,
      explanation: "Each effect is a gradient image with carefully placed hard stops. The checkerboard tile (32px containing four 16px squares) repeats automatically. The fade is an overlay pseudo-element so it does not affect layout, and `pointer-events: none` keeps the text selectable.",
    },
  ],

  quiz: [
    {
      id: "q-angle",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which direction does `linear-gradient(0deg, red, blue)` run?",
      options: ["Left to right (red on left)", "Bottom to top (red at bottom, blue at top)", "Top to bottom (red at top)", "Right to left"],
      answer: 1,
      explanation: "0deg points up: the gradient line goes from bottom (start colour) to top (end colour). The default with no direction is `to bottom` (180deg).",
    },
    {
      id: "q-hard-stop",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `linear-gradient(to right, red 50%, blue 0)` render?",
      options: ["A smooth red-to-blue blend", "Left half solid red, right half solid blue", "Solid blue", "Invalid, nothing renders"],
      answer: 1,
      explanation: "`blue 0` is clamped to 50% (the largest earlier position), giving a hard edge at the middle.",
    },
    {
      id: "q-layer-order",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In `background: url(a.png), url(b.png);` image a.png is painted on top of b.png.",
      answer: true,
      explanation: "The first layer listed is the top-most.",
    },
    {
      id: "q-oklch-interp",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Fill the gap so the gradient interpolates in OKLCh: `linear-gradient(___ 90deg, yellow, blue)` (two words)",
      accepted: ["in oklch"],
      explanation: "The interpolation method `in <colorspace>` comes before the direction.",
    },
    {
      id: "q-bg-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why is `background: #111, url(hero.jpg) center / cover;` ignored entirely?",
      options: ["Hex colours are not allowed in background", "The colour must be in the last layer only", "cover requires background-size", "url() needs quotes"],
      answer: 1,
      explanation: "A colour is only allowed in the final layer; otherwise the declaration is invalid and dropped.",
    },
  ],

  recap: [
    "Gradients are images with no intrinsic size: linear, radial, conic and repeating variants.",
    "Stops get default positions; decreasing positions clamp, which creates hard edges; bare positions are colour hints.",
    "Use `in oklch`/`in oklab` to avoid grey midpoints between saturated colours.",
    "Multiple backgrounds paint bottom-up; the colour belongs in the last layer.",
    "background-clip/origin enable gradient borders and gradient text; background-size tiles patterns.",
  ],

  flashcards: [
    { id: "fc-0deg", kind: "concept", front: "Which way does 0deg point in linear-gradient()?", back: "Up (towards the top). 90deg points right." },
    { id: "fc-hard", kind: "syntax", front: "Half red, half blue with a crisp edge", back: "`linear-gradient(to right, red 50%, blue 0)`" },
    { id: "fc-pie", kind: "syntax", front: "Pie chart 40/60", back: "`conic-gradient(teal 0 40%, orange 0); border-radius: 50%;`" },
    { id: "fc-border", kind: "mistake", front: "Why does border-image give square corners?", back: "border-image ignores border-radius; use padding-box/border-box background layers instead." },
  ],

  references: [
    { label: "MDN: Using CSS gradients", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_images/Using_CSS_gradients" },
    { label: "MDN: conic-gradient()", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/gradient/conic-gradient" },
    { label: "MDN: Using multiple backgrounds", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_backgrounds_and_borders/Using_multiple_backgrounds" },
    { label: "W3C: CSS Images Module Level 4", url: "https://www.w3.org/TR/css-images-4/" },
  ],
};

export default lesson;
