import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "flex-item-sizing",
  title: "Flex Item Sizing: grow, shrink, basis and Alignment Overrides",
  level: "intermediate",
  minutes: 40,
  summary: "Learn exactly how flex-grow, flex-shrink and flex-basis decide item sizes, why min-width: auto causes overflow, and how order, align-self and auto margins adjust individual items.",
  objectives: [
    "Explain flex-basis and how it differs from width",
    "Calculate item sizes when free space is positive (grow) and negative (shrink)",
    "Choose the right flex shorthand: initial, auto, none, 1 and length values",
    "Fix overflow caused by the automatic minimum size of flex items",
    "Use order, align-self and auto margins on individual items",
  ],
  keyConcepts: ["flex-basis", "flex-grow", "flex-shrink (weighted by basis)", "flex shorthand", "Free space", "min-width: auto", "order", "align-self", "Auto margins"],

  what: `Each flex item has three sizing properties that together answer "how big should I be along the main axis?":

- **\`flex-basis\`**: the starting size before free space is distributed (\`auto\` means "use my \`width\`/\`height\`, or my content size if that is also auto").
- **\`flex-grow\`**: how many shares of **positive** free space the item takes (default \`0\`: do not grow).
- **\`flex-shrink\`**: how willing the item is to give up space when there is **negative** free space (default \`1\`), weighted by its basis.

The \`flex\` shorthand sets all three. Per-item overrides \`order\`, \`align-self\` and \`margin: auto\` change an individual item's position without touching the container.`,

  why: `Most real layouts are "this part is fixed, that part takes the rest": a sidebar and a content area, an icon and a label, a search input that fills a toolbar. Getting the numbers wrong produces classic bugs: columns that are not equal even though they all have \`flex: 1\`... except they used \`flex-grow: 1\` and different content; text that refuses to truncate with an ellipsis; a long URL that pushes a layout wider than the screen. Understanding the algorithm turns these from guesswork into arithmetic.`,

  how: `For each flex line the browser:

1. Determines each item's **flex base size** from \`flex-basis\` (or its width/content when \`auto\`/\`content\`).
2. Computes **free space** = container inner main size − sum of base sizes (and margins, borders, padding and gaps).
3. If free space is **positive**, each item with \`flex-grow > 0\` receives \`free × grow / Σgrow\`.
4. If free space is **negative**, each item loses \`|free| × (shrink × base) / Σ(shrink × base)\`. Bigger items shrink more in absolute terms, so items keep their proportions.
5. If any item would violate its **min or max size** (\`min-width\` defaults to \`auto\`, roughly its min-content width), it is frozen at that limit and the remaining space is redistributed among the other items. This repeats until nothing violates.

Then alignment (\`justify-content\`, auto margins, \`align-self\`) positions the sized items.`,

  subtopics: [
    {
      title: "flex-basis vs width",
      body: `\`flex-basis\` sets the item's size along the **main axis**, so it means width in a row and height in a column. When both \`flex-basis\` (other than \`auto\`) and \`width\` are set on an item in a row, \`flex-basis\` wins for the starting size; \`min-width\`/\`max-width\` still clamp the result.

- \`flex-basis: auto\` (default): look at \`width\` (row) or \`height\` (column); if that is \`auto\` too, use the content size (max-content).
- \`flex-basis: content\`: always use content size.
- \`flex-basis: 0\`: start from zero, so **all** space becomes free space and is shared purely by grow factors.
- Lengths and percentages (of the container's main size).

The basis includes only the content box by default; padding and borders are added on top unless \`box-sizing: border-box\` is in effect.`,
    },
    {
      title: "flex-grow: sharing positive free space",
      body: `Free space is divided in proportion to grow factors. With a 600px container and three items of basis 100px, 200px, 100px, there are 200px free. If grow factors are 1, 2, 1, the four shares are 50px each: the items end up 150px, 300px, 150px.

Note that the result is **not** 1:2:1 in final size, because each item started from a different basis. To get sizes exactly proportional to grow factors, use a basis of 0 (\`flex: 1\`, \`flex: 2\`), which makes all space "free".

If the sum of grow factors is less than 1, items take only that fraction of the free space (\`flex-grow: 0.5\` on a single item takes half the free space).`,
    },
    {
      title: "flex-shrink: weighted by basis",
      body: `When items are too big, the overflow is removed in proportion to **shrink × base size**, not shrink alone. Three items with bases 100px, 200px, 300px in a 300px container overflow by 300px. The weights are 100, 200, 300 (sum 600), so they lose 50px, 100px, 150px and end up 50px, 100px, 150px: still in a 1:2:3 ratio.

If shrinking were not weighted, small items would shrink to zero first. \`flex-shrink: 0\` opts an item out entirely, which is how you keep icons, avatars and fixed sidebars at their size.

Items never shrink below their **minimum size**, which leads to the most common Flexbox bug (next subtopic).`,
    },
    {
      title: "The automatic minimum size (min-width: auto)",
      body: `The initial value of \`min-width\` (and \`min-height\`) is \`auto\`. For flex items whose \`overflow\` is \`visible\`, \`auto\` resolves to their **content-based minimum size**, roughly the min-content width: the longest unbreakable word, a wide image, a \`<pre>\` block, or a nested element with \`white-space: nowrap\`.

So an item with \`flex: 1\` containing a long URL or a code block refuses to shrink below that content, and the whole row overflows. Text with \`text-overflow: ellipsis\` never truncates for the same reason.

The fix is to allow the item to shrink: \`min-width: 0\` (row) or \`min-height: 0\` (column, e.g. scrollable panes), or give it \`overflow: hidden\`/\`auto\`, which also makes the automatic minimum resolve to 0.`,
      code: {
        language: "css",
        code: `.main { flex: 1; min-width: 0; }   /* lets the content area shrink below its longest line */
.title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }`,
      },
    },
    {
      title: "The flex shorthand",
      body: `\`flex: <grow> <shrink> <basis>\`. The shorthand has important defaults that differ from the individual properties: when you omit the basis in \`flex: 1\`, it becomes **0%**, not auto.

| Shorthand | Equals | Meaning |
|---|---|---|
| \`flex: initial\` | \`0 1 auto\` | default: size from content/width, may shrink, never grows |
| \`flex: auto\` | \`1 1 auto\` | start from content size, then grow/shrink |
| \`flex: none\` | \`0 0 auto\` | fully inflexible |
| \`flex: 1\` | \`1 1 0%\` | ignore content size, share all space by ratio |
| \`flex: 2\` | \`2 1 0%\` | twice the share of a \`flex: 1\` sibling |
| \`flex: 200px\` | \`1 1 200px\` | start at 200px, grow and shrink |

Always prefer the shorthand: it resets all three properties consistently, and the spec recommends it over the longhands.`,
    },
    {
      title: "order, align-self and auto margins",
      body: `- **\`order\`** (integer, default 0) changes the **visual** order: items are laid out in ascending order, ties in source order. It does not change DOM order, tab order or screen-reader order.
- **\`align-self\`** overrides the container's \`align-items\` for one item: \`auto\`, \`stretch\`, \`flex-start\`, \`center\`, \`flex-end\`, \`baseline\`.
- **Auto margins** absorb free space **before** \`justify-content\` runs. \`margin-left: auto\` on an item pushes it (and everything after it) to the end of a row; \`margin: auto\` on a single item centres it on both axes. There is no \`justify-self\` in Flexbox; auto margins fill that role.`,
      code: {
        language: "css",
        code: `.nav .account { margin-inline-start: auto; } /* push to the far end */
.list .featured { order: -1; }               /* visually first, DOM order unchanged */
.row .tall-one { align-self: flex-start; }    /* do not stretch this item */`,
      },
    },
  ],

  syntax: {
    body: "Item-level properties:",
    code: {
      language: "css",
      code: `.item {
  flex: 1 1 200px;       /* grow shrink basis */
  flex-grow: 0;          /* default */
  flex-shrink: 1;        /* default */
  flex-basis: auto;      /* default: use width/height, else content */
  min-width: auto;       /* default for flex items: content-based minimum */
  order: 0;              /* visual order */
  align-self: auto;      /* override container's align-items */
  margin-left: auto;     /* absorb free space on that side */
}`,
    },
  },

  examples: [
    {
      id: "sidebar-layout",
      title: "Fixed sidebar, fluid content",
      level: "basic",
      language: "css",
      code: `.layout { display: flex; gap: 1.5rem; }
.sidebar { flex: 0 0 16rem; }        /* exactly 16rem, never grows or shrinks */
.content { flex: 1; min-width: 0; }  /* takes all the rest, can shrink below its content */`,
      explanation: "The sidebar is inflexible. The content area starts from a zero basis and takes all remaining space. `min-width: 0` stops long words, tables or code blocks inside the content from forcing the layout wider than the viewport.",
    },
    {
      id: "grow-shrink-sim",
      title: "Simulating grow and weighted shrink",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function flexSizes(container, items) {
  const free = container - items.reduce((s, it) => s + it.basis, 0);
  if (free >= 0) {
    const totalGrow = items.reduce((s, it) => s + it.grow, 0);
    return items.map((it) => it.basis + (totalGrow ? free * it.grow / totalGrow : 0));
  }
  const totalWeight = items.reduce((s, it) => s + it.shrink * it.basis, 0);
  return items.map((it) => it.basis + free * (it.shrink * it.basis) / totalWeight);
}

// Growing: basis 100/200/100, grow 1/2/1 in 600px
console.log(flexSizes(600, [
  { basis: 100, grow: 1, shrink: 1 },
  { basis: 200, grow: 2, shrink: 1 },
  { basis: 100, grow: 1, shrink: 1 },
]));

// Shrinking: basis 100/200/300 in 300px, all shrink 1
console.log(flexSizes(300, [
  { basis: 100, grow: 0, shrink: 1 },
  { basis: 200, grow: 0, shrink: 1 },
  { basis: 300, grow: 0, shrink: 1 },
]));

// flex: 1 vs flex: 2 (basis 0) in 600px
console.log(flexSizes(600, [
  { basis: 0, grow: 1, shrink: 1 },
  { basis: 0, grow: 2, shrink: 1 },
]));`,
      expectedOutput: `[ 150, 300, 150 ]
[ 50, 100, 150 ]
[ 200, 400 ]`,
      explanation: "Growing hands out 200px of free space in four 50px shares. Shrinking removes 300px weighted by basis (100:200:300), so the items keep a 1:2:3 ratio. With a zero basis, final sizes are exactly proportional to grow factors. This simplified model ignores min/max clamping, which the real algorithm handles by freezing violating items and redistributing.",
    },
    {
      id: "equal-columns",
      title: "Why flex-grow: 1 does not give equal columns",
      level: "advanced",
      language: "css",
      code: `/* Content: "Hi" (20px) and "A much longer label" (160px) in a 400px row */
.a .item { flex-grow: 1; }  /* basis auto: 20 + 110 = 130px, 160 + 110 = 270px */
.b .item { flex: 1; }       /* basis 0: 200px and 200px (if content fits)       */`,
      explanation: "`flex-grow: 1` keeps the default `flex-basis: auto`, so each item starts at its content width and only the leftover 220px is shared equally. `flex: 1` sets the basis to 0%, so the entire 400px is shared and the columns are equal (as long as neither hits its min-content minimum).",
    },
    {
      id: "toolbar-real",
      title: "Real-world: search toolbar with truncating title",
      level: "real-world",
      language: "css",
      code: `.toolbar { display: flex; align-items: center; gap: 0.75rem; }
.toolbar .logo   { flex: none; }                      /* never squashed */
.toolbar .title  { flex: 0 1 auto; min-width: 0;
                   white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.toolbar .search { flex: 1 1 12rem; min-width: 8rem; } /* grows, shrinks to 8rem */
.toolbar .avatar { flex: none; margin-inline-start: auto; }`,
      explanation: "Each part gets an explicit sizing policy: the logo and avatar are fixed, the search field prefers 12rem but takes extra space, and the title shrinks with an ellipsis thanks to `min-width: 0` plus `overflow: hidden`. The avatar's auto margin keeps it at the far end even when the search reaches its max.",
    },
  ],

  internals: `### Resolving flexible lengths

The spec's "resolve the flexible lengths" step is iterative. It first decides whether to use grow or shrink factors by comparing the sum of hypothetical sizes with the container size. Items with a factor of 0, or whose base size is already on the wrong side of their hypothetical size, are **frozen** immediately. Then, in a loop: distribute remaining free space among unfrozen items; clamp each item by its min/max; if the total violation is positive, freeze all items that hit a minimum (or maximum if negative) and repeat with the remaining space. This is why a \`min-width\` on one item makes its siblings absorb more of the overflow.

### Content-based minimum size

For a flex item with \`min-width: auto\` and \`overflow: visible\`, the automatic minimum is the smaller of its **content size suggestion** (min-content width) and its **specified size suggestion** (an explicit \`width\`/\`flex-basis\` length, if any). Computing min-content can require laying out the item's content, one reason deeply nested content-sized flex layouts are more expensive.

### Visual reordering

\`order\` and \`row-reverse\` reorder **boxes** in the layout tree only. The accessibility tree, the focus navigation order and text selection still follow the DOM, which is why WCAG warns against creating a mismatch between visual and DOM order.`,

  mistakes: [
    {
      title: "Content refusing to shrink (long words, code, nowrap text)",
      explanation: "Flex items default to `min-width: auto`, i.e. their content's min-content width. Override it on the flexible item.",
      wrong: { language: "css", code: `.content { flex: 1; } /* a long URL inside widens the whole page */` },
      right: { language: "css", code: `.content { flex: 1; min-width: 0; }` },
    },
    {
      title: "Expecting flex-grow: 1 to create equal columns",
      explanation: "`flex-grow: 1` alone keeps `flex-basis: auto`, so items start from their content size and only share leftover space.",
      wrong: { language: "css", code: `.col { flex-grow: 1; }` },
      right: { language: "css", code: `.col { flex: 1; } /* 1 1 0% */` },
    },
    {
      title: "Images and icons getting squashed",
      explanation: "Every item shrinks by default (`flex-shrink: 1`). Fixed-size items must opt out.",
      wrong: { language: "css", code: `.avatar { width: 40px; height: 40px; } /* squashed when the name is long */` },
      right: { language: "css", code: `.avatar { flex: none; width: 40px; height: 40px; }` },
    },
    {
      title: "Using order to fix source order",
      explanation: "`order` only changes visual order. Keyboard users tab through the DOM order, so the focus jumps around. Fix the HTML instead.",
      wrong: { language: "css", code: `.cta { order: -1; } /* visually first, focused last */` },
      right: { language: "html", code: `<!-- Put the call to action first in the HTML -->\n<a class="cta" href="/signup">Sign up</a>` },
    },
  ],

  bestPractices: [
    "Use the `flex` shorthand rather than the longhands, and know its defaults (`flex: 1` means a 0% basis).",
    "Add `min-width: 0` (or `min-height: 0` in columns) to any flexible item that contains text, code, tables or nested flex rows.",
    "Give fixed-size items (icons, avatars, sidebars) `flex: none` or `flex-shrink: 0`.",
    "Use `margin-inline-start: auto` to push items to the end instead of extra wrapper elements.",
    "Only use `order` for purely visual changes where DOM order still makes sense for keyboard and screen-reader users.",
    "Use `flex: 1 1 <length>` with `flex-wrap: wrap` for intrinsic responsive rows that wrap at a preferred item size.",
  ],

  interview: [
    {
      question: "What does `flex: 1` expand to, and how does it differ from `flex-grow: 1`?",
      answer: "`flex: 1` is `flex: 1 1 0%`: grow 1, shrink 1, basis 0%. Because the basis is zero, all space is distributed by grow factors and siblings with `flex: 1` become equal (subject to their min-content minimum). `flex-grow: 1` alone keeps the default `flex-basis: auto`, so items start from their content size and only the leftover space is shared, producing unequal widths.",
      level: "intermediate",
    },
    {
      question: "How is negative free space distributed among flex items?",
      answer: "In proportion to each item's flex-shrink factor multiplied by its flex base size. Larger items give up more pixels, so proportions are preserved and small items do not collapse first. Items are never shrunk below their min size; if one hits it, it is frozen and the remaining overflow is redistributed among the others.",
      level: "advanced",
    },
    {
      question: "Why does text-overflow: ellipsis not work inside a flex item, and how do you fix it?",
      answer: "The flex item's automatic minimum width is its min-content width; with `white-space: nowrap` that is the whole line of text, so the item never gets narrower than the text and nothing overflows to be truncated. Setting `min-width: 0` (or `overflow: hidden` on the item) lets it shrink, and then the ellipsis appears.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-flex",
      title: "Expand the flex shorthand",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`expandFlex(value)\` returning \`[grow, shrink, basis]\` where grow and shrink are numbers and basis is a string. Support: the keywords \`initial\`, \`auto\`, \`none\`; a single number (\`"2"\`); a single length (\`"200px"\`); two numbers (\`"2 0"\`); a number and a length (\`"1 200px"\`); and three values (\`"1 0 50%"\`). Remember: when the basis is omitted after a number, it becomes \`"0%"\`; when grow is omitted before a length, grow is 1 and shrink is 1.`,
      requirements: ["Handle all forms listed", "Return numbers for grow/shrink and a string basis"],
      input: `expandFlex("2")`,
      expectedOutput: `[2, 1, "0%"]`,
      starter: `function expandFlex(value) {
  return [0, 1, "auto"];
}
`,
      hints: [
        "Handle the three keywords with a lookup table first.",
        "Split on whitespace; a token is a number if `!isNaN(Number(token))`.",
        "Fill defaults: grow 1 (when only a length), shrink 1, basis \"0%\" (when numbers only).",
      ],
      tests: [
        { description: "initial", call: `expandFlex("initial")`, expected: [0, 1, "auto"] },
        { description: "auto", call: `expandFlex("auto")`, expected: [1, 1, "auto"] },
        { description: "none", call: `expandFlex("none")`, expected: [0, 0, "auto"] },
        { description: "single number", call: `expandFlex("2")`, expected: [2, 1, "0%"] },
        { description: "single length", call: `expandFlex("200px")`, expected: [1, 1, "200px"] },
        { description: "two numbers", call: `expandFlex("2 0")`, expected: [2, 0, "0%"], hidden: true },
        { description: "number and length", call: `expandFlex("1 200px")`, expected: [1, 1, "200px"], hidden: true },
        { description: "three values", call: `expandFlex("1 0 50%")`, expected: [1, 0, "50%"], hidden: true },
      ],
      solution: `function expandFlex(value) {
  const keywords = { initial: [0, 1, "auto"], auto: [1, 1, "auto"], none: [0, 0, "auto"] };
  const v = value.trim();
  if (keywords[v]) return keywords[v];
  const parts = v.split(/\\s+/);
  const isNum = (t) => t !== "" && !isNaN(Number(t));
  const nums = parts.filter(isNum).map(Number);
  const basis = parts.find((t) => !isNum(t));
  const grow = nums.length > 0 ? nums[0] : 1;
  const shrink = nums.length > 1 ? nums[1] : 1;
  return [grow, shrink, basis === undefined ? "0%" : basis];
}`,
      explanation: "The keywords map to fixed triples. Otherwise numbers fill grow then shrink, and the non-number token is the basis. The key subtlety is that an omitted basis becomes `0%`, which is why `flex: 1` and `flex-grow: 1` behave differently.",
    },
    {
      kind: "code",
      id: "resolve-flex",
      title: "Resolve flexible lengths with min sizes",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`resolveFlex(container, items)\` where each item is \`{ basis, grow, shrink, min }\` (\`min\` defaults to 0). Return final sizes.

- Free space = container − Σ basis. Positive: distribute by \`grow\`. Negative: distribute by \`shrink × basis\`.
- If an item's result is below its \`min\`, **freeze** it at \`min\`, then recompute the distribution for the remaining unfrozen items using the space left over (container − frozen sizes − unfrozen bases). Repeat until no unfrozen item violates its min.
- Items with a factor of 0 for the current direction keep their basis.`,
      requirements: ["Grow by grow factors", "Shrink weighted by shrink × basis", "Freeze items at min and redistribute"],
      input: `resolveFlex(300, [{ basis: 200, grow: 0, shrink: 1, min: 180 }, { basis: 200, grow: 0, shrink: 1 }])`,
      expectedOutput: `[180, 120]`,
      starter: `function resolveFlex(container, items) {
  const free = container - items.reduce((s, it) => s + it.basis, 0);
  return items.map((it) => it.basis + free / items.length);
}
`,
      hints: [
        "Keep a `frozen` array of booleans and a `sizes` array.",
        "In a loop: remaining = container − Σ(frozen sizes) − Σ(unfrozen bases); distribute among unfrozen items.",
        "After distributing, freeze every unfrozen item whose size is below its min and set its size to min; loop again if any were frozen.",
      ],
      tests: [
        { description: "grow by factors", call: `resolveFlex(600, [{ basis: 100, grow: 1, shrink: 1 }, { basis: 200, grow: 2, shrink: 1 }, { basis: 100, grow: 1, shrink: 1 }])`, expected: [150, 300, 150] },
        { description: "weighted shrink", call: `resolveFlex(300, [{ basis: 100, grow: 0, shrink: 1 }, { basis: 200, grow: 0, shrink: 1 }, { basis: 300, grow: 0, shrink: 1 }])`, expected: [50, 100, 150] },
        { description: "min freezes and redistributes", call: `resolveFlex(300, [{ basis: 200, grow: 0, shrink: 1, min: 180 }, { basis: 200, grow: 0, shrink: 1 }])`, expected: [180, 120] },
        { description: "shrink 0 keeps basis", call: `resolveFlex(300, [{ basis: 100, grow: 0, shrink: 0 }, { basis: 300, grow: 0, shrink: 1 }])`, expected: [100, 200], hidden: true },
        { description: "no grow keeps basis", call: `resolveFlex(500, [{ basis: 100, grow: 0, shrink: 1 }, { basis: 100, grow: 0, shrink: 1 }])`, expected: [100, 100], hidden: true },
      ],
      solution: `function resolveFlex(container, items) {
  const n = items.length;
  const totalBasis = items.reduce((s, it) => s + it.basis, 0);
  const growing = container - totalBasis >= 0;
  const factor = (it) => (growing ? it.grow : it.shrink * it.basis);
  const sizes = items.map((it) => it.basis);
  const frozen = items.map((it) => factor(it) === 0);
  for (;;) {
    let used = 0;
    let weight = 0;
    for (let i = 0; i < n; i++) {
      if (frozen[i]) used += sizes[i];
      else { used += items[i].basis; weight += factor(items[i]); }
    }
    const free = container - used;
    for (let i = 0; i < n; i++) {
      if (!frozen[i]) sizes[i] = items[i].basis + (weight ? free * factor(items[i]) / weight : 0);
    }
    let changed = false;
    for (let i = 0; i < n; i++) {
      const min = items[i].min || 0;
      if (!frozen[i] && sizes[i] < min) { sizes[i] = min; frozen[i] = true; changed = true; }
    }
    if (!changed) return sizes;
  }
}`,
      explanation: "This mirrors the spec's loop: inflexible items are frozen first; the remaining free space is distributed by grow factors or by shrink × basis; any item that violates its minimum is clamped and frozen, and the loop redistributes what is left. In the min example the first item would shrink to 150 but stops at 180, so the second absorbs the remaining overflow.",
    },
    {
      kind: "self-check",
      id: "chat-row",
      title: "Build a chat list row",
      difficulty: "medium",
      language: "css",
      prompt: "A chat row has a 48px avatar, a text block (name on one line, last message preview on the next) and a timestamp. The preview must truncate with an ellipsis, the avatar must never shrink, the timestamp sits at the top right and must not wrap, and the whole row must never overflow at 320px width. Write the CSS.",
      requirements: ["Use flex sizing on each part", "Make truncation work", "Align the timestamp to the top"],
      hints: ["The text block needs to be allowed to shrink below its content.", "`align-self` positions just the timestamp."],
      checklist: [
        "The avatar has `flex: none` (or `flex-shrink: 0`) and a fixed size",
        "The text block has `flex: 1` and `min-width: 0`",
        "The preview has `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`",
        "The timestamp has `flex: none`, `white-space: nowrap` and `align-self: flex-start`",
      ],
      solution: `.chat-row { display: flex; align-items: center; gap: 0.75rem; padding: 0.5rem 1rem; }
.chat-row .avatar { flex: none; width: 48px; height: 48px; border-radius: 50%; }
.chat-row .text { flex: 1; min-width: 0; }
.chat-row .name { font-weight: 600; }
.chat-row .preview { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #64748b; }
.chat-row .time { flex: none; align-self: flex-start; white-space: nowrap; font-size: 0.75rem; }`,
      explanation: "The fixed parts opt out of flexing, the text block absorbs all the variation, and `min-width: 0` removes its content-based minimum so the preview can actually overflow and be truncated.",
    },
  ],

  quiz: [
    {
      id: "q-flex-1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does `flex: 1` expand to?",
      options: ["1 1 auto", "1 1 0%", "1 0 auto", "0 1 auto"],
      answer: 1,
      optionNotes: ["That is `flex: auto`.", null, null, "That is the initial value."],
      explanation: "An omitted basis in the shorthand becomes 0%.",
    },
    {
      id: "q-grow-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A 500px row has items with `flex: 1 1 100px` and `flex: 3 1 100px`. How wide is the second item?",
      options: ["375px", "325px", "300px", "400px"],
      answer: 1,
      explanation: "Free space 300px, split 1:3 → 75px and 225px. Second item: 100 + 225 = 325px.",
    },
    {
      id: "q-shrink",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "Items with basis 100px and 300px (both `flex-shrink: 1`) are in a 200px container. What are the final sizes?",
      options: ["0px and 200px", "50px and 150px", "100px and 100px", "75px and 125px"],
      answer: 1,
      explanation: "Overflow 200px, weights 100:300. They lose 50px and 150px → 50px and 150px.",
    },
    {
      id: "q-ellipsis-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`.title { flex: 1; white-space: nowrap; text-overflow: ellipsis; }` overflows the row instead of truncating. What is missing?",
      options: ["`flex-shrink: 2`", "`min-width: 0` and `overflow: hidden`", "`display: block`", "`align-self: stretch`"],
      answer: 1,
      explanation: "The item's automatic minimum is the full text width, and ellipsis also needs `overflow: hidden` to clip.",
    },
    {
      id: "q-order-a11y",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Changing `order` also changes the keyboard tab order.",
      answer: false,
      explanation: "`order` only affects visual layout; focus order follows the DOM.",
    },
  ],

  recap: [
    "`flex-basis` is the starting main size; `auto` uses width/height or content.",
    "Positive free space is shared by `flex-grow`; negative free space is removed in proportion to `flex-shrink × basis`.",
    "`flex: 1` = `1 1 0%` (equal columns); `flex: auto` = `1 1 auto`; `flex: none` = `0 0 auto`.",
    "Flex items have `min-width: auto` (content minimum); set `min-width: 0` to let them shrink.",
    "Items hitting min/max are frozen and the remaining space is redistributed.",
    "`order` changes visual order only; `align-self` overrides cross alignment; auto margins absorb free space.",
  ],

  flashcards: [
    { id: "fc-flex-none", kind: "syntax", front: "Make an item fully inflexible?", back: "`flex: none` (0 0 auto)." },
    { id: "fc-shrink-weight", kind: "concept", front: "How is overflow distributed among shrinking items?", back: "Proportionally to flex-shrink × flex base size." },
    { id: "fc-min-width", kind: "mistake", front: "A flex item with long content overflows the page. Fix?", back: "`min-width: 0` (or `overflow: hidden`) on the item." },
    { id: "fc-auto-margin", kind: "concept", front: "How do you push one nav item to the far end?", back: "`margin-left: auto` (or `margin-inline-start: auto`) on it." },
  ],

  references: [
    { label: "MDN: Controlling ratios of flex items along the main axis", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_flexible_box_layout/Controlling_ratios_of_flex_items_along_the_main_axis" },
    { label: "MDN: flex", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/flex" },
    { label: "W3C: Resolving flexible lengths", url: "https://www.w3.org/TR/css-flexbox-1/#resolve-flexible-lengths" },
    { label: "MDN: Ordering flex items", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_flexible_box_layout/Ordering_flex_items" },
  ],
};

export default lesson;
