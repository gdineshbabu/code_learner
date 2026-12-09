import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "colour-and-contrast",
  title: "Colour: Syntax, Colour Spaces and Contrast",
  level: "intermediate",
  minutes: 40,
  summary: "Write colours in hex, rgb(), hsl(), oklch() and display-p3, derive palettes with color-mix() and relative colour syntax, meet WCAG contrast, and support dark mode with color-scheme and light-dark().",
  objectives: [
    "Read and write colours in named, hex, rgb(), hsl() and the modern space-separated syntax with alpha",
    "Explain why oklch() gives perceptually even palettes and how wide-gamut colours (display-p3) fall back",
    "Derive tints, shades and transparent variants with color-mix() and relative colour syntax",
    "Check text contrast against WCAG thresholds and implement light/dark themes with color-scheme and light-dark()",
  ],
  keyConcepts: ["Hex / rgb() / hsl()", "Space-separated syntax and / alpha", "oklch() and oklab()", "Gamut: sRGB vs display-p3", "color-mix()", "Relative colour syntax (from)", "WCAG contrast ratio", "color-scheme and light-dark()"],

  what: `A **CSS colour** is a value of the \`<color>\` type, used by \`color\`, \`background-color\`, \`border-color\`, \`outline-color\`, \`fill\`, gradients and shadows. CSS can express colours in many notations: **named colours** (\`rebeccapurple\`), **hex** (\`#1d4ed8\`), functional **rgb()** and **hsl()**, and the newer CSS Color 4/5 functions **oklch()**, **oklab()**, **lab()**, **lch()** and **color()** for wide-gamut spaces such as \`display-p3\`.

All of them describe the same thing, a point in a **colour space**, but they differ in which colours they can reach (the **gamut**) and how evenly their numbers map to what humans perceive.`,

  why: `Colour carries brand, hierarchy and state (error, success, focus), and it is also an accessibility requirement: WCAG 2.2 SC 1.4.3 requires 4.5:1 contrast for normal text and 3:1 for large text, and SC 1.4.11 requires 3:1 for UI component boundaries and focus indicators. Low contrast is consistently among the most common accessibility failures found on home pages in large-scale audits.

Modern colour functions solve real design-system problems: generating a 10-step palette in \`hsl()\` gives uneven perceived lightness (yellow at 50% looks much lighter than blue at 50%), while \`oklch()\` keeps lightness consistent. \`color-mix()\` and relative colour syntax let you derive hover states and translucent variants from one token instead of hard-coding dozens of values, and \`light-dark()\` keeps both themes next to each other.`,

  how: `Every colour you write is parsed into a colour space and stored at **computed-value time** (e.g. \`hsl(220 80% 50%)\` computes to an sRGB colour; \`oklch()\` stays in OKLCh). At paint time the browser converts it to the display's colour space. If the colour is outside the screen's gamut it is **gamut-mapped** (reduced in chroma until it fits) rather than clipped arbitrarily.

When colours are combined (\`color-mix()\`, gradients, transitions) the browser **interpolates** them in a chosen space: by default **oklab** for \`color-mix()\` and gradients that specify a space, and **sRGB** for legacy gradients. Contrast is not computed by CSS; it is defined by WCAG from **relative luminance**, which you calculate (or let DevTools calculate) from linearised sRGB channels.`,

  subtopics: [
    {
      title: "Named, hex, rgb() and hsl()",
      body: `- **Named**: 148 keywords such as \`tomato\`, plus \`transparent\` and \`currentColor\` (the element's own \`color\`, inherited as a keyword, see *Inheritance and Computed Values*).
- **Hex**: \`#rrggbb\`, shorthand \`#rgb\`, and with alpha \`#rrggbbaa\` / \`#rgba\` (\`80\` ≈ 50%).
- **rgb()**: channels 0–255 or percentages.
- **hsl()**: hue in degrees on the colour wheel, saturation and lightness in percent. Easy to tweak by hand, but its "lightness" is not perceptual.

The **modern syntax** separates components with spaces and alpha with a slash: \`rgb(29 78 216 / 50%)\`, \`hsl(220 80% 50% / 0.5)\`. \`rgba()\`/\`hsla()\` are now aliases of \`rgb()\`/\`hsl()\`; the comma form still works but cannot be mixed with the space form, and the newer functions (oklch, lab, color) only accept spaces.`,
      code: {
        language: "css",
        code: `.a { color: rebeccapurple; }
.b { color: #1d4ed8; }
.c { color: #1d4ed880; }                 /* 50% alpha */
.d { color: rgb(29 78 216 / 0.5); }      /* modern syntax */
.e { color: rgb(29, 78, 216, 0.5); }     /* legacy comma syntax, still valid */
.f { color: hsl(224 76% 48%); }`,
      },
    },
    {
      title: "oklch(), oklab() and perceptual uniformity",
      body: `**OKLCh** is a polar form of the OKLab space (Björn Ottosson, 2020): \`oklch(L C H)\` where **L** is perceived lightness from 0 to 1 (or 0%–100%), **C** is chroma (colourfulness, roughly 0–0.37 in practice), and **H** is hue in degrees. Equal steps in L look like equal steps in lightness across all hues, so a palette such as \`oklch(0.95 0.03 260)\` … \`oklch(0.30 0.12 260)\` is evenly spaced and you can build matching palettes for other hues by changing only H.

OKLab is also the better space for **mixing**: midpoints do not go muddy or grey the way sRGB midpoints often do. Supported in all current evergreen browsers since 2023.`,
      code: {
        language: "css",
        code: `:root {
  --blue-100: oklch(0.95 0.03 260);
  --blue-500: oklch(0.60 0.18 260);
  --blue-900: oklch(0.30 0.12 260);
  --green-500: oklch(0.60 0.18 150);  /* same L and C, different hue: same perceived weight */
}`,
      },
    },
    {
      title: "Wide gamut: display-p3 and fallbacks",
      body: `Most phones and laptops sold in recent years display the **Display P3** gamut, roughly 50% larger than sRGB in volume, with noticeably more saturated reds and greens. \`color(display-p3 1 0 0)\` is a red no sRGB value can reach. \`oklch()\` with high chroma can also describe out-of-sRGB colours.

On an sRGB screen the browser gamut-maps the colour. For older browsers that do not parse the new function, declare an sRGB value first, or use \`@media (color-gamut: p3)\` to apply vivid colours only on capable screens.`,
      code: {
        language: "css",
        code: `.cta {
  background: #e11d48;                       /* fallback, parsed by everything */
  background: color(display-p3 0.92 0.1 0.3); /* overrides where supported */
}
@media (color-gamut: p3) {
  .badge { color: oklch(0.65 0.29 25); }    /* outside sRGB: only on P3 screens */
}`,
      },
    },
    {
      title: "color-mix() and relative colour syntax",
      body: `\`color-mix(in <space>, colorA p%, colorB)\` blends two colours in the named space (\`srgb\`, \`oklab\`, \`oklch\`…). Mixing with \`white\`/\`black\` gives tints and shades; mixing with \`transparent\` gives an alpha variant of any colour, including a custom property.

**Relative colour syntax** (CSS Color 5) takes an origin colour, exposes its channels as keywords, and lets you modify them: \`oklch(from var(--brand) calc(l - 0.1) c h)\` is a darker variant; \`rgb(from var(--brand) r g b / 40%)\` changes only alpha. Both work with custom properties, so a whole theme can be derived from one brand colour. Relative colour syntax is supported in current Chrome, Edge, Safari and Firefox (since 128); keep a static fallback if you support older browsers.`,
      code: {
        language: "css",
        code: `:root { --brand: oklch(0.55 0.2 265); }
.btn          { background: var(--brand); }
.btn:hover    { background: oklch(from var(--brand) calc(l - 0.08) c h); }
.btn-soft     { background: color-mix(in oklch, var(--brand) 15%, white); }
.btn-overlay  { background: color-mix(in srgb, var(--brand) 40%, transparent); }`,
      },
    },
    {
      title: "WCAG contrast",
      body: `The WCAG 2.x **contrast ratio** is \`(L1 + 0.05) / (L2 + 0.05)\`, where L1 and L2 are the relative luminances of the lighter and darker colour (0 for black, 1 for white), so the range is 1:1 to 21:1.

| Content | AA | AAA |
|---|---|---|
| Normal text | 4.5:1 | 7:1 |
| Large text (≥ 24px, or ≥ 18.66px bold) | 3:1 | 4.5:1 |
| UI components, focus rings, meaningful icons | 3:1 | none |

\`#767676\` is the lightest grey that passes AA on white (4.54:1). Opacity counts: grey text at \`opacity: 0.6\` has a lower effective contrast. Do not convey meaning by colour alone (SC 1.4.1): pair red error text with an icon or message. APCA, a perceptual contrast model, is being explored for future WCAG versions but WCAG 2.2 is the current standard.`,
    },
    {
      title: "color-scheme and light-dark()",
      body: `\`color-scheme: light dark\` on \`:root\` tells the browser the page supports both schemes. It then renders **UA-controlled** parts (default background, form controls, scrollbars, \`canvas\`/\`canvastext\` system colours) in the user's preferred scheme. Add \`<meta name="color-scheme" content="light dark">\` so the first paint is correct too.

\`light-dark(lightValue, darkValue)\` returns one of two colours depending on the **used colour scheme** of the element, so you can define both themes in one declaration without a media query. It only works when \`color-scheme\` allows both. You can force a section into one scheme with \`color-scheme: dark\` on that element.`,
      code: {
        language: "css",
        code: `:root {
  color-scheme: light dark;
  --surface: light-dark(#ffffff, oklch(0.2 0.02 260));
  --text:    light-dark(oklch(0.25 0.02 260), oklch(0.93 0.01 260));
}
body { background: var(--surface); color: var(--text); }
.always-dark { color-scheme: dark; }  /* light-dark() inside resolves to dark values */`,
      },
    },
  ],

  syntax: {
    body: "The colour notations side by side:",
    code: {
      language: "css",
      code: `color: tomato;                               /* named */
color: #ff6347;                              /* hex, #rrggbb[aa] */
color: rgb(255 99 71 / 80%);                 /* r g b / alpha */
color: hsl(9 100% 64%);                      /* hue saturation lightness */
color: oklch(0.7 0.19 33);                   /* lightness chroma hue */
color: color(display-p3 1 0.4 0.3);          /* wide gamut */
color: color-mix(in oklch, tomato 70%, white);
color: oklch(from tomato calc(l - 0.1) c h);  /* relative colour */
color: light-dark(#111, #eee);               /* needs color-scheme: light dark */`,
    },
  },

  examples: [
    {
      id: "hex-to-modern",
      title: "From hex to modern rgb() syntax",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function hexToRgb(hex) {
  let h = hex.slice(1);
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
  const n = [0, 2, 4, 6].filter((i) => i < h.length).map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r, g, b, a = 255] = n;
  return { r, g, b, alpha: Math.round((a / 255) * 100) / 100 };
}
const toModern = ({ r, g, b, alpha }) =>
  alpha === 1 ? \`rgb(\${r} \${g} \${b})\` : \`rgb(\${r} \${g} \${b} / \${alpha})\`;

console.log(hexToRgb("#1d4ed8"));
console.log(toModern(hexToRgb("#1d4ed8")));
console.log(toModern(hexToRgb("#f0a")));
console.log(toModern(hexToRgb("#1d4ed880")));`,
      expectedOutput: `{ r: 29, g: 78, b: 216, alpha: 1 }
rgb(29 78 216)
rgb(255 0 170)
rgb(29 78 216 / 0.5)`,
      explanation: "Hex is just three or four base-16 bytes. Shorthand digits are doubled (`f` → `ff`). The optional fourth byte is alpha: `80` is 128/255 ≈ 0.5. The modern syntax writes the same colour with spaces and a slash before alpha.",
    },
    {
      id: "color-mix-sim",
      title: "What color-mix(in srgb, …) computes",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// color-mix(in srgb, A p%, B): per-channel weighted average
function mixSrgb(a, b, pctA) {
  const p = pctA / 100;
  return a.map((ch, i) => Math.round(ch * p + b[i] * (1 - p)));
}
const blue = [29, 78, 216];
const white = [255, 255, 255];
const black = [0, 0, 0];
console.log("tint 20%:", mixSrgb(blue, white, 20));
console.log("shade 60%:", mixSrgb(blue, black, 60));
console.log("red + blue 50%:", mixSrgb([255, 0, 0], [0, 0, 255], 50));`,
      expectedOutput: `tint 20%: [ 210, 220, 247 ]
shade 60%: [ 17, 47, 130 ]
red + blue 50%: [ 128, 0, 128 ]`,
      explanation: "Mixing in sRGB averages gamma-encoded channel values. That is fine for tints, but red + blue gives a dull, dark purple. `color-mix(in oklab, red, blue)` interpolates in a perceptual space and produces a brighter, more even midpoint, which is why oklab/oklch are the recommended interpolation spaces.",
    },
    {
      id: "contrast-ratio",
      title: "Computing a WCAG contrast ratio",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function hexToRgb(hex) {
  let h = hex.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function luminance([r, g, b]) {
  const lin = (c) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function contrast(a, b) {
  const [L1, L2] = [luminance(hexToRgb(a)), luminance(hexToRgb(b))].sort((x, y) => y - x);
  return Math.round(((L1 + 0.05) / (L2 + 0.05)) * 100) / 100;
}
console.log(contrast("#000", "#fff"));
console.log(contrast("#767676", "#ffffff"));
console.log(contrast("#777", "#fff"));
console.log(contrast("#999999", "#ffffff"));
console.log(contrast("#ffffff", "#2563eb"));`,
      expectedOutput: `21
4.54
4.48
2.85
5.17`,
      explanation: "Channels are linearised (undoing the sRGB gamma curve), weighted by how sensitive the eye is to each (green dominates), and the two luminances are compared with a 0.05 flare offset. `#767676` passes AA for body text on white; `#777777`, one step lighter, fails. `#999999` at 2.85:1 fails even the 3:1 large-text threshold.",
    },
    {
      id: "theme-tokens",
      title: "Real-world: a theme derived from one brand colour",
      level: "real-world",
      language: "css",
      code: `:root {
  color-scheme: light dark;
  --brand: oklch(0.55 0.2 265);

  --surface:     light-dark(oklch(0.99 0 0), oklch(0.18 0.02 265));
  --text:        light-dark(oklch(0.22 0.02 265), oklch(0.94 0.01 265));
  --text-muted:  light-dark(oklch(0.45 0.02 265), oklch(0.75 0.02 265));
  --brand-hover: oklch(from var(--brand) calc(l - 0.07) c h);
  --brand-soft:  color-mix(in oklch, var(--brand) 14%, var(--surface));
  --focus-ring:  color-mix(in srgb, var(--brand) 60%, transparent);
}

body       { background: var(--surface); color: var(--text); }
.muted     { color: var(--text-muted); }
.btn       { background: var(--brand); color: white; }
.btn:hover { background: var(--brand-hover); }
.chip      { background: var(--brand-soft); }
:focus-visible { outline: 3px solid var(--focus-ring); outline-offset: 2px; }`,
      explanation: "The palette is defined in oklch so lightness steps are predictable, both schemes sit side by side through `light-dark()`, and hover, soft and focus variants are derived from `--brand` rather than hard-coded. Changing the brand hue re-themes everything. Verify every text pair against 4.5:1 in both schemes.",
    },
  ],

  internals: `### Parsing and computed values

Legacy notations (\`#hex\`, \`rgb()\`, \`hsl()\`, \`hwb()\`, named colours) are all **sRGB** colours and compute to an sRGB value, so \`getComputedStyle\` reports \`rgb(…)\`. Colours in other spaces (\`oklch\`, \`lab\`, \`color(display-p3 …)\`) keep their own space in the computed value, which preserves precision and out-of-sRGB values.

### Interpolation

\`color-mix()\` and gradients convert both colours into the interpolation space, handle **missing components** (\`none\`, e.g. the hue of a grey) and **premultiply alpha** before averaging, so mixing with \`transparent\` does not drag colours towards black. In polar spaces (oklch, hsl) hue can take the \`shorter\` (default), \`longer\`, \`increasing\` or \`decreasing\` path around the wheel.

### Gamut mapping and output

At paint time colours are converted to the output device's space. Out-of-gamut colours are mapped with a CSS Color 4 algorithm that reduces OKLCh chroma at constant lightness and hue until the colour fits, so a vivid P3 red becomes the most saturated sRGB red with the same lightness rather than an arbitrary clipped value. Compositing (blending translucent layers) happens in sRGB by default in browsers today.`,

  mistakes: [
    {
      title: "Mixing comma and space syntax",
      explanation: "A functional colour must use one style. Mixed separators make the whole declaration invalid, so it is dropped.",
      wrong: { language: "css", code: `color: rgb(29, 78, 216 / 0.5);` },
      right: { language: "css", code: `color: rgb(29 78 216 / 0.5);` },
    },
    {
      title: "Building palettes by stepping HSL lightness",
      explanation: "HSL lightness is not perceptual: yellow at 50% lightness looks far lighter than blue at 50%, so text contrast differs per hue.",
      wrong: { language: "css", code: `--warning: hsl(50 90% 50%);\n--info: hsl(230 90% 50%);  /* same L, wildly different contrast */` },
      right: { language: "css", code: `--warning: oklch(0.6 0.15 85);\n--info: oklch(0.6 0.15 265); /* same perceived lightness */` },
    },
    {
      title: "light-dark() without color-scheme",
      explanation: "`light-dark()` follows the element's used colour scheme. Without `color-scheme: light dark` the scheme is always light.",
      wrong: { language: "css", code: `body { background: light-dark(white, black); }` },
      right: { language: "css", code: `:root { color-scheme: light dark; }\nbody { background: light-dark(white, black); }` },
    },
    {
      title: "Low-contrast light-grey body text",
      explanation: "Light grey text such as `#999` on white is about 2.85:1 and fails WCAG AA for any text size.",
      wrong: { language: "css", code: `.meta { color: #999; }` },
      right: { language: "css", code: `.meta { color: #64748b; } /* about 4.76:1 on white */` },
    },
  ],

  bestPractices: [
    "Define palettes in oklch() so lightness steps are perceptually even across hues.",
    "Derive hover, soft and translucent variants with color-mix() or relative colour syntax instead of hard-coding them.",
    "Check every text/background pair for 4.5:1 (3:1 for large text and UI boundaries) in both light and dark themes.",
    "Set `color-scheme` (CSS and meta tag) so form controls and scrollbars match the theme.",
    "Provide an sRGB fallback before wide-gamut colours if you support older browsers.",
    "Never rely on colour alone to convey meaning.",
  ],

  interview: [
    {
      question: "Why are oklch() and oklab() preferred over hsl() for design systems?",
      answer: "They are perceptually uniform: equal numeric changes in lightness look like equal changes to humans regardless of hue, so palettes are consistent and contrast is predictable. They can also express wide-gamut colours, and interpolating in OKLab avoids the grey or muddy midpoints of sRGB mixing. HSL is just a cylindrical remapping of sRGB, so its lightness is not perceptual.",
      level: "intermediate",
    },
    {
      question: "What contrast ratios does WCAG 2.2 AA require?",
      answer: "4.5:1 for normal text, 3:1 for large text (at least 24px regular or about 18.66px bold), and 3:1 for non-text UI such as input borders, icons that convey meaning and focus indicators. AAA raises text to 7:1 and 4.5:1.",
      level: "beginner",
    },
    {
      question: "How would you implement dark mode in modern CSS?",
      answer: "Set `color-scheme: light dark` on `:root` (and the meta tag) so UA surfaces follow the OS, define colour tokens as custom properties, and give each a light and dark value, either with `light-dark()` or by overriding the tokens inside `@media (prefers-color-scheme: dark)`. For a user toggle, set `color-scheme: light` or `dark` (or a data attribute that overrides the tokens) on the root. Verify contrast in both schemes.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "wcag-check",
      title: "Write a WCAG contrast checker",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`checkContrast(fg, bg, large)\` for 3- or 6-digit hex colours. Return \`{ ratio, aa, aaa }\` where \`ratio\` is the WCAG contrast ratio **rounded to two decimals**, and \`aa\`/\`aaa\` say whether the pair passes (normal text: 4.5 and 7; large text when \`large\` is true: 3 and 4.5). Compare the **unrounded** ratio with the thresholds.

Relative luminance: linearise each channel \`c = v / 255\`; if \`c <= 0.04045\` then \`c / 12.92\`, else \`((c + 0.055) / 1.055) ** 2.4\`; then \`L = 0.2126 R + 0.7152 G + 0.0722 B\`. Ratio = \`(Lmax + 0.05) / (Lmin + 0.05)\`.`,
      requirements: ["Support #rgb and #rrggbb", "Order luminances so the ratio is ≥ 1", "Apply large-text thresholds when `large` is true"],
      input: `checkContrast("#767676", "#ffffff", false)`,
      expectedOutput: `{ ratio: 4.54, aa: true, aaa: false }`,
      starter: `function checkContrast(fg, bg, large) {
  // Naive: compares raw brightness, which is not how WCAG works
  const sum = (h) => parseInt(h.slice(1), 16);
  const ratio = Math.max(sum(fg), sum(bg)) / Math.max(1, Math.min(sum(fg), sum(bg)));
  return { ratio, aa: ratio >= 4.5, aaa: ratio >= 7 };
}
`,
      hints: [
        "Expand #abc to #aabbcc first, then read three 2-digit hex numbers.",
        "Linearise each channel before weighting; never average raw 0–255 values.",
        "Pick thresholds with `large ? [3, 4.5] : [4.5, 7]`, compare the raw ratio, round only for output.",
      ],
      tests: [
        { description: "black on white", call: `checkContrast("#000", "#fff", false)`, expected: { ratio: 21, aa: true, aaa: true } },
        { description: "#767676 just passes AA", call: `checkContrast("#767676", "#ffffff", false)`, expected: { ratio: 4.54, aa: true, aaa: false } },
        { description: "#777 just fails AA for normal text", call: `checkContrast("#777", "#fff", false)`, expected: { ratio: 4.48, aa: false, aaa: false } },
        { description: "#777 passes AA for large text", call: `checkContrast("#777", "#fff", true)`, expected: { ratio: 4.48, aa: true, aaa: false }, hidden: true },
        { description: "order does not matter", call: `checkContrast("#ffffff", "#2563eb", false)`, expected: { ratio: 5.17, aa: true, aaa: false }, hidden: true },
      ],
      solution: `function checkContrast(fg, bg, large) {
  const rgb = (hex) => {
    let h = hex.slice(1);
    if (h.length === 3) h = [...h].map((c) => c + c).join("");
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  };
  const lum = (hex) => {
    const [r, g, b] = rgb(hex).map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const a = lum(fg);
  const b = lum(bg);
  const raw = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const [aaMin, aaaMin] = large ? [3, 4.5] : [4.5, 7];
  return { ratio: Math.round(raw * 100) / 100, aa: raw >= aaMin, aaa: raw >= aaaMin };
}`,
      explanation: "This is the exact WCAG 2.x algorithm used by DevTools and contrast checkers. Linearisation matters: perceived brightness is not proportional to the stored 0–255 value. Rounding only the reported number avoids passing a pair whose real ratio is 4.496.",
    },
    {
      kind: "self-check",
      id: "palette-from-brand",
      title: "Build a themable palette from one brand colour",
      difficulty: "hard",
      language: "css",
      prompt: "Given `--brand: oklch(0.58 0.19 155)` (a green), write CSS tokens for: surface, text, muted text, brand hover, a soft brand background for badges, a translucent focus ring, and an error colour, in both light and dark schemes. Use modern colour functions so changing `--brand` re-themes the brand-related tokens.",
      requirements: ["color-scheme on :root", "light-dark() or prefers-color-scheme for both themes", "color-mix() and/or relative colour syntax for derived tokens"],
      hints: ["`oklch(from var(--brand) calc(l - 0.08) c h)` darkens without changing hue.", "Mix with `transparent` for the ring; mix with the surface for the soft background."],
      checklist: [
        "`:root` has `color-scheme: light dark`",
        "Surface and text tokens have distinct light and dark values",
        "Hover, soft and focus tokens are derived from `--brand`, not hard-coded",
        "Error colour is defined in oklch with a lightness chosen for contrast in each scheme",
        "You checked text/surface and muted/surface pairs for at least 4.5:1 in DevTools",
      ],
      solution: `:root {
  color-scheme: light dark;
  --brand: oklch(0.58 0.19 155);
  --surface:    light-dark(oklch(0.99 0.005 155), oklch(0.19 0.02 155));
  --text:       light-dark(oklch(0.24 0.02 155), oklch(0.95 0.01 155));
  --text-muted: light-dark(oklch(0.47 0.02 155), oklch(0.76 0.02 155));
  --brand-hover: oklch(from var(--brand) calc(l - 0.08) c h);
  --brand-soft:  color-mix(in oklch, var(--brand) 16%, var(--surface));
  --focus-ring:  color-mix(in srgb, var(--brand) 55%, transparent);
  --error:       light-dark(oklch(0.5 0.19 27), oklch(0.75 0.15 27));
}
body { background: var(--surface); color: var(--text); }
.badge { background: var(--brand-soft); color: var(--text); }
.btn { background: var(--brand); color: oklch(0.99 0 0); }
.btn:hover { background: var(--brand-hover); }
:focus-visible { outline: 3px solid var(--focus-ring); outline-offset: 2px; }
.error { color: var(--error); }`,
      explanation: "Neutral tokens carry a hint of the brand hue for cohesion. Brand variants are derived, so a rebrand changes one line. The error colour is darker in light mode and lighter in dark mode to keep contrast. Contrast must still be verified, because computed colours can surprise.",
    },
  ],

  quiz: [
    {
      id: "q-modern-alpha",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Which is a valid modern-syntax colour with 50% alpha?",
      options: ["rgb(255 0 0, 0.5)", "rgb(255 0 0 / 50%)", "rgba(255 0 0 0.5)", "rgb(255, 0, 0 / 0.5)"],
      answer: 1,
      explanation: "Space-separated channels, then a slash before alpha.",
    },
    {
      id: "q-oklch-l",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In `oklch(0.7 0.15 30)`, what does `0.7` represent?",
      options: ["Hue", "Chroma", "Perceived lightness", "Alpha"],
      answer: 2,
      explanation: "oklch(L C H): lightness, chroma, hue.",
    },
    {
      id: "q-contrast-aa",
      format: "text",
      category: "concept",
      difficulty: "easy",
      prompt: "What minimum contrast ratio does WCAG AA require for normal-size body text? (e.g. 3:1)",
      accepted: ["4.5:1", "4.5", "4.5 : 1"],
      explanation: "4.5:1 for normal text, 3:1 for large text and UI components.",
    },
    {
      id: "q-light-dark",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "`body { background: light-dark(white, #111); }` switches to `#111` for users with a dark OS theme even if no `color-scheme` is set anywhere.",
      answer: false,
      explanation: "Without `color-scheme: light dark` (or `dark`) the used scheme is light, so `light-dark()` always returns the first value.",
    },
    {
      id: "q-mix-transparent",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need a 30%-opacity version of `var(--brand)` whose value might be written in any colour notation. Which works?",
      options: ["`rgba(var(--brand), 0.3)`", "`color-mix(in srgb, var(--brand) 30%, transparent)`", "`opacity: 0.3`", "`var(--brand) / 30%`"],
      answer: 1,
      optionNotes: ["Only works if --brand holds bare comma-separated channels, not a colour.", null, "Fades the whole element, including text and children.", "Not valid CSS syntax."],
      explanation: "Mixing with `transparent` (premultiplied) keeps the hue and lowers alpha. `rgb(from var(--brand) r g b / 30%)` also works.",
    },
  ],

  recap: [
    "Colours can be named, hex (#rrggbbaa), rgb()/hsl() with modern `r g b / a` syntax, oklch()/oklab() or color(display-p3 …).",
    "oklch() is perceptually uniform: use it for palettes and as the interpolation space.",
    "color-mix() and relative colour syntax derive variants from one token.",
    "WCAG AA: 4.5:1 for text, 3:1 for large text and UI boundaries; compute from relative luminance.",
    "color-scheme tells the browser which schemes you support; light-dark() picks per-scheme values.",
  ],

  flashcards: [
    { id: "fc-oklch", kind: "definition", front: "oklch(L C H)", back: "Perceived lightness (0–1), chroma (colourfulness), hue angle in a perceptually uniform space." },
    { id: "fc-aa", kind: "concept", front: "WCAG AA contrast thresholds", back: "4.5:1 normal text, 3:1 large text, 3:1 UI components and focus indicators." },
    { id: "fc-tint", kind: "syntax", front: "20% tint of --brand", back: "`color-mix(in oklch, var(--brand) 20%, white)`" },
    { id: "fc-relative", kind: "syntax", front: "Darken --brand with relative colour syntax", back: "`oklch(from var(--brand) calc(l - 0.1) c h)`" },
    { id: "fc-scheme", kind: "mistake", front: "light-dark() always returns the light value. Why?", back: "`color-scheme: light dark` is missing, so the used scheme is light." },
  ],

  references: [
    { label: "MDN: <color> value", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/color_value" },
    { label: "MDN: oklch()", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/oklch" },
    { label: "MDN: color-mix()", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/color-mix" },
    { label: "MDN: light-dark()", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/light-dark" },
    { label: "W3C: WCAG 2.2 Contrast (Minimum)", url: "https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html" },
    { label: "W3C: CSS Color Module Level 4", url: "https://www.w3.org/TR/css-color-4/" },
  ],
};

export default lesson;
