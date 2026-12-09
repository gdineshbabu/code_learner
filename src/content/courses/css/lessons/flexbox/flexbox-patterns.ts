import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "flexbox-patterns",
  title: "Real-World Flexbox Patterns and When to Use Grid",
  level: "intermediate",
  minutes: 35,
  summary: "Apply Flexbox to the patterns you build every week: centring, nav bars, media objects, sticky footers, equal-height cards and wrapping tag lists, and learn when Grid is the better tool and how to keep visual order accessible.",
  objectives: [
    "Centre content on both axes with Flexbox",
    "Build nav bars, media objects and sticky footers without extra wrappers",
    "Create equal-height cards with footers pinned to the bottom",
    "Build intrinsically responsive wrapping rows",
    "Decide between Flexbox and Grid and avoid accessibility problems with visual reordering",
  ],
  keyConcepts: ["Centring", "Push-right with auto margin", "Media object", "Sticky footer", "Equal-height cards", "Wrapping rows", "Flexbox vs Grid", "Visual vs DOM order"],

  what: `This lesson is a catalogue of **layout patterns** built from the container and item properties of the previous two lessons. Each pattern is a small, reusable recipe: a handful of declarations that solve a recurring UI problem robustly, for content of unknown size.

It also covers the decision every layout starts with: **Flexbox or Grid?** Flexbox is content-out (items size themselves and the container distributes what is left along one axis); Grid is layout-in (you define tracks and place items into them in two dimensions).`,

  why: `Most CSS bugs in production come from layouts that work with the designer's sample text and break with real content: a longer translation, a missing image, a user name with 40 characters. The patterns here are designed around those cases: they wrap instead of overflowing, stretch instead of leaving gaps, and keep fixed parts fixed. Knowing them saves you from re-deriving layouts, avoids unnecessary wrapper elements and media queries, and prevents accessibility regressions from careless visual reordering.`,

  how: `Every pattern combines a few mechanisms:

1. **Free-space distribution**: \`justify-content\` and auto margins position items when there is leftover space.
2. **Stretching**: the default \`align-items: stretch\` makes all items in a line equally tall, which gives equal-height cards for free.
3. **Flexible sizing**: \`flex: 1\` on one item lets it absorb space (content area, main section), while \`flex: none\` keeps others fixed.
4. **Wrapping with a preferred size**: \`flex: 1 1 <length>\` plus \`flex-wrap: wrap\` creates rows that reflow by themselves.
5. **Nesting**: a flex item can itself be a flex container (often a column) to lay out its own contents, e.g. a card that pins its footer to the bottom.`,

  subtopics: [
    {
      title: "Centring on both axes",
      body: `The classic "centre a box in a box" is two declarations on the container: \`justify-content: center\` (main axis) and \`align-items: center\` (cross axis). The container must be larger than the content for centring to be visible, typically via \`min-height\`.

An alternative is \`margin: auto\` on the single child: auto margins on both axes absorb all free space equally. The auto-margin version has one advantage: if the content becomes taller than the container, it overflows downward and stays scrollable, whereas \`align-items: center\` overflows in both directions and can cut off the top (use \`safe center\` to avoid that).

For centring a single element, Grid's \`place-items: center\` is equally valid; pick whichever the surrounding layout already uses.`,
      code: {
        language: "css",
        code: `.overlay { display: flex; justify-content: center; align-items: center; min-height: 100dvh; }
/* or */
.overlay { display: flex; min-height: 100dvh; }
.overlay > .dialog { margin: auto; }`,
      },
    },
    {
      title: "Nav bar with a push-right item",
      body: `A nav bar is a row of links with one group (account, sign-in) at the far end. Instead of \`justify-content: space-between\` (which spreads *all* items) or an extra wrapper, put \`margin-inline-start: auto\` on the first item that should go right. Its auto margin absorbs all free space, pushing it and every following item to the end.

Use logical properties (\`margin-inline-start\`) so the pattern flips correctly in right-to-left languages. Add \`flex-wrap: wrap\` and a \`gap\` so links wrap gracefully instead of overflowing on small screens.`,
      code: {
        language: "css",
        code: `.nav { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1.25rem; }
.nav .push { margin-inline-start: auto; }`,
      },
    },
    {
      title: "Media object",
      body: `The **media object** (image or icon beside a block of text, used in comments, notifications and list items) is one of the oldest CSS patterns. With Flexbox: the media is inflexible (\`flex: none\`), the body takes the rest (\`flex: 1; min-width: 0\`), and \`align-items: flex-start\` stops the image from stretching to the text's height.

Reverse it visually with \`flex-direction: row-reverse\` only if the DOM order still reads sensibly; otherwise change the HTML.`,
      code: {
        language: "css",
        code: `.media { display: flex; align-items: flex-start; gap: 1rem; }
.media > img { flex: none; width: 64px; height: 64px; object-fit: cover; }
.media > .body { flex: 1; min-width: 0; }`,
      },
    },
    {
      title: "Sticky footer and equal-height cards",
      body: `**Sticky footer**: on short pages the footer should sit at the bottom of the viewport, on long pages after the content. Make \`body\` a column flex container with \`min-height: 100dvh\` and give \`main\` \`flex: 1\`. The main area grows to fill any leftover height.

**Equal-height cards**: in a row of cards, \`align-items: stretch\` (the default) already makes every card as tall as the tallest one. To pin each card's button to the bottom regardless of text length, make the card itself a column flex container and put \`margin-top: auto\` on the footer (or \`flex: 1\` on the body).

Use \`dvh\` (dynamic viewport height, widely supported since 2023) rather than \`vh\` so mobile browser toolbars do not cause extra scrolling.`,
      code: {
        language: "css",
        code: `body { display: flex; flex-direction: column; min-height: 100dvh; margin: 0; }
main { flex: 1; }

.cards { display: flex; flex-wrap: wrap; gap: 1rem; }
.card  { flex: 1 1 16rem; display: flex; flex-direction: column; }
.card .actions { margin-top: auto; }`,
      },
    },
    {
      title: "Wrapping tag lists and intrinsic rows",
      body: `A **tag list** (chips, filters, badges) is a row of items of different widths that should wrap onto as many lines as needed: \`display: flex; flex-wrap: wrap; gap\`. The items keep their content width because the default \`flex: initial\` never grows.

An **intrinsic responsive row** uses \`flex: 1 1 <preferred>\` with wrapping: as many items as fit at the preferred width go on each line and then grow to fill it. This adapts to its container with no media queries. The trade-off: items on the last line also grow, so a lone last item becomes full width. When that is not acceptable, use Grid's \`repeat(auto-fill, minmax(...))\`, which keeps columns aligned.`,
    },
    {
      title: "Flexbox or Grid? And accessible ordering",
      body: `| Use Flexbox when… | Use Grid when… |
|---|---|
| Laying out items in **one direction** | Aligning items in **rows and columns** at once |
| Item sizes should come from **content** | Track sizes should come from the **layout** |
| You want items to wrap independently per line | Wrapped items must stay in aligned columns |
| Toolbars, nav bars, button groups, form rows, media objects | Page layouts, card galleries, dashboards, forms with label/input columns |

They combine well: a Grid page layout whose cells contain Flexbox components.

**Accessibility**: \`order\`, \`row-reverse\` and \`column-reverse\` change only the visual order. Keyboard focus and screen readers follow the DOM, so a mismatch makes focus jump unpredictably (WCAG 1.3.2 Meaningful Sequence and 2.4.3 Focus Order). Reorder visually only when the change is cosmetic; otherwise fix the source order.`,
    },
  ],

  syntax: {
    body: "The pattern recipes in one place:",
    code: {
      language: "css",
      code: `/* centre */       .center { display: flex; justify-content: center; align-items: center; }
/* push right */   .nav { display: flex; gap: 1rem; }  .nav .end { margin-inline-start: auto; }
/* media object */ .media { display: flex; align-items: flex-start; gap: 1rem; }
                   .media > :first-child { flex: none; }  .media > :last-child { flex: 1; min-width: 0; }
/* sticky footer */body { display: flex; flex-direction: column; min-height: 100dvh; }  main { flex: 1; }
/* card footer */  .card { display: flex; flex-direction: column; }  .card > footer { margin-top: auto; }
/* tag list */     .tags { display: flex; flex-wrap: wrap; gap: 0.5rem; }
/* intrinsic row */.row { display: flex; flex-wrap: wrap; gap: 1rem; }  .row > * { flex: 1 1 15rem; }`,
    },
  },

  examples: [
    {
      id: "centre-basic",
      title: "Centring a login card",
      level: "basic",
      language: "html",
      code: `<body style="margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100dvh;">
  <form class="login-card">
    <h1>Sign in</h1>
    <!-- fields -->
  </form>
</body>`,
      explanation: "The body is the flex container and the form its only item. Free space on the main axis is split evenly by `justify-content: center`, and `align-items: center` centres it vertically. `min-height` (not `height`) lets the page grow and scroll if the form is taller than the viewport.",
    },
    {
      id: "wrap-sim",
      title: "How an intrinsic wrapping row breaks into lines",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Items with flex: 1 1 <basis>, flex-wrap: wrap, and a gap between items.
function layoutRow(container, basis, count, gap) {
  const lines = [];
  let line = [];
  let used = 0;
  for (let i = 0; i < count; i++) {
    const needed = line.length === 0 ? basis : used + gap + basis;
    if (line.length > 0 && needed > container) {
      lines.push(line);
      line = [];
      used = 0;
    }
    used = line.length === 0 ? basis : used + gap + basis;
    line.push(i);
  }
  if (line.length) lines.push(line);
  // each line: items grow equally to fill the line
  return lines.map((l) => {
    const width = (container - gap * (l.length - 1)) / l.length;
    return l.length + " x " + width + "px";
  });
}

console.log(layoutRow(1000, 240, 5, 20)); // wide container
console.log(layoutRow(600, 240, 5, 20));  // narrow container`,
      expectedOutput: `[ '3 x 320px', '2 x 490px' ]
[ '2 x 290px', '2 x 290px', '1 x 600px' ]`,
      explanation: "Lines are decided using the 240px basis plus gaps: at 1000px, 3 items fit (240 × 3 + 40 = 760; a 4th would need 1020). Then each line's items grow to fill it. Note the last line: lone items grow to full width. This is exactly the behaviour Grid's `auto-fill` avoids by keeping column tracks.",
    },
    {
      id: "card-row",
      title: "Equal-height cards with pinned actions",
      level: "advanced",
      language: "css",
      code: `.cards { display: flex; flex-wrap: wrap; gap: 1.5rem; }
.card {
  flex: 1 1 18rem;
  max-width: 28rem;            /* stops a lone last card becoming huge */
  display: flex;
  flex-direction: column;      /* the card is also a flex container */
  border: 1px solid #e2e8f0;
  border-radius: 0.75rem;
  overflow: hidden;
}
.card img { aspect-ratio: 16 / 9; object-fit: cover; width: 100%; }
.card .body { padding: 1rem; }
.card .actions { margin-top: auto; padding: 1rem; }  /* always at the bottom */`,
      explanation: "The row stretches each card to the tallest card in its line. Inside each card, the column flex layout plus `margin-top: auto` pushes the actions to the bottom, so buttons line up across cards even when descriptions differ in length. `max-width` limits how much the last-line cards grow.",
    },
    {
      id: "app-shell",
      title: "Real-world: app shell with scrollable panes",
      level: "real-world",
      language: "css",
      code: `html, body { height: 100%; margin: 0; }
.app { display: flex; flex-direction: column; height: 100dvh; }
.app > header { flex: none; }
.app > .workspace { flex: 1; min-height: 0; display: flex; }  /* min-height: 0 is essential */
.workspace > .sidebar { flex: 0 0 16rem; overflow-y: auto; }
.workspace > .editor  { flex: 1; min-width: 0; overflow: auto; }
.app > footer { flex: none; }`,
      explanation: "A full-height column contains a header, a workspace and a status footer. The workspace takes the remaining height and is a row of independently scrolling panes. Without `min-height: 0` on the workspace, its content-based minimum height would make it as tall as the longest file and push the footer off screen; without `min-width: 0` on the editor, long lines would widen the layout.",
    },
  ],

  visualization: {
    id: "css-flexbox",
    caption: "Recreate the patterns in the playground: set `justify-content` and `align-items` to `center` for centring, add `flex-wrap: wrap` with several items to see how lines form, and compare `space-between` with giving one item an auto margin.",
  },

  internals: `### Why auto margins beat justify-content for single items

During the main-axis alignment step, the spec first distributes positive free space to **auto margins**; only if no auto margins exist does \`justify-content\` apply. That is why \`margin-inline-start: auto\` can push one item to the end while the others remain packed at the start, something \`justify-content\` alone cannot express.

### Stretch and definite sizes

When an item is stretched (\`align-self: stretch\` with an auto cross size), the spec treats its stretched size as **definite**. That lets percentage heights inside a stretched card resolve, and lets a nested column flex container distribute free height (the card footer pattern). Before browsers implemented this consistently (around 2017), equal-height cards with pinned footers often needed explicit heights.

### Visual order vs DOM order

Reordering happens when the browser builds the flex layout; the DOM, the accessibility tree and the sequential focus navigation order are untouched. The CSS Display Level 4 \`reading-flow\` property, now shipping in Chromium-based browsers, lets authors opt into making focus and reading order follow the visual flex or grid order, but it is not yet available in every engine, so source order remains the reliable fix.`,

  mistakes: [
    {
      title: "Using height: 100vh for full-height layouts",
      explanation: "`height` prevents growth when content is taller, and `vh` ignores mobile browser chrome. Use `min-height` and `dvh`.",
      wrong: { language: "css", code: `body { display: flex; flex-direction: column; height: 100vh; }` },
      right: { language: "css", code: `body { display: flex; flex-direction: column; min-height: 100dvh; }` },
    },
    {
      title: "Extra wrapper just to push items right",
      explanation: "An auto margin on the first right-side item does the job without changing markup.",
      wrong: { language: "html", code: `<nav class="nav"><div class="left">…</div><div class="right"><a>Account</a></div></nav>` },
      right: { language: "css", code: `.nav { display: flex; gap: 1rem; }\n.nav .account { margin-inline-start: auto; }` },
    },
    {
      title: "Using Flexbox wrapping for a gallery grid",
      explanation: "Wrapped flex lines are independent, so the last row's items grow wider than the others and columns do not align. A gallery is a 2D layout.",
      wrong: { language: "css", code: `.gallery { display: flex; flex-wrap: wrap; }\n.gallery > * { flex: 1 1 200px; }` },
      right: { language: "css", code: `.gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 1rem; }` },
    },
    {
      title: "row-reverse to move the primary button",
      explanation: "Reversing the row makes keyboard focus go right-to-left while users read left-to-right. Reorder the HTML instead.",
      wrong: { language: "css", code: `.dialog-actions { display: flex; flex-direction: row-reverse; }` },
      right: { language: "css", code: `.dialog-actions { display: flex; justify-content: flex-end; gap: 0.5rem; }\n/* HTML order: Cancel, then Save */` },
    },
  ],

  bestPractices: [
    "Start from content: if items should size themselves along one axis, use Flexbox; if the layout defines tracks in two axes, use Grid.",
    "Prefer auto margins over wrappers for pushing items apart.",
    "Use `min-height: 100dvh` with a column flex body for sticky footers.",
    "Make cards column flex containers and pin actions with `margin-top: auto`.",
    "Use `flex: 1 1 <preferred>` + `flex-wrap: wrap` for component-level responsiveness without media queries.",
    "Keep DOM order equal to reading order; treat `order` and `*-reverse` as cosmetic only.",
    "Always test patterns with very long and very short content, and at 320px width.",
  ],

  interview: [
    {
      question: "How would you decide between Flexbox and Grid for a layout?",
      answer: "Flexbox is one-dimensional and content-driven: items size themselves and leftover space is distributed along a row or a column, and wrapped lines are independent. Grid is two-dimensional and layout-driven: you define row and column tracks and items align to both. I use Flexbox for components such as nav bars, toolbars, button groups and media objects, and Grid for page layouts, galleries and anything where items must line up in columns across rows. They are often nested.",
      level: "intermediate",
    },
    {
      question: "How do you build a sticky footer with Flexbox?",
      answer: "Make the page wrapper (often `body`) a column flex container with `min-height: 100dvh`, and give the main content `flex: 1` (or `flex-grow: 1`). The main area absorbs any leftover height, so the footer sits at the bottom of the viewport on short pages and after the content on long pages.",
      level: "beginner",
    },
    {
      question: "What accessibility issue can Flexbox introduce, and how do you avoid it?",
      answer: "`order` and the `-reverse` directions change visual order without changing DOM order, which screen readers and keyboard navigation follow. Users then experience a focus order that does not match what they see (WCAG 2.4.3, 1.3.2). Avoid it by keeping the HTML in logical reading order and only using visual reordering for purely decorative changes.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "wrap-lines",
      title: "Break flex items into lines",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`flexLines(container, sizes, gap)\` that simulates \`flex-wrap: wrap\`. \`sizes\` are the items' hypothetical main sizes. Return an array of lines, each an array of item **indexes**. An item goes on the current line if the line's used size plus the gap plus the item fits within \`container\`; otherwise a new line starts. An item larger than the container sits alone on its own line.`,
      requirements: ["Account for gaps between items, not before the first", "Never produce an empty line", "Oversized items get their own line"],
      input: `flexLines(500, [200, 200, 200, 100], 20)`,
      expectedOutput: `[[0, 1], [2, 3]]`,
      starter: `function flexLines(container, sizes, gap) {
  return [sizes.map((_, i) => i)];
}
`,
      hints: [
        "Track the current line and its used size.",
        "The required size for adding an item is `used + gap + size`, or just `size` if the line is empty.",
        "Only start a new line if the current line is non-empty.",
      ],
      tests: [
        { description: "basic wrapping", call: `flexLines(500, [200, 200, 200, 100], 20)`, expected: [[0, 1], [2, 3]] },
        { description: "everything fits", call: `flexLines(1000, [100, 100, 100], 10)`, expected: [[0, 1, 2]] },
        { description: "gap causes the wrap", call: `flexLines(300, [100, 100, 100], 1)`, expected: [[0, 1], [2]] },
        { description: "oversized item alone", call: `flexLines(300, [100, 400, 100], 0)`, expected: [[0], [1], [2]], hidden: true },
        { description: "no items", call: `flexLines(300, [], 10)`, expected: [], hidden: true },
      ],
      solution: `function flexLines(container, sizes, gap) {
  const lines = [];
  let line = [];
  let used = 0;
  sizes.forEach((size, i) => {
    const needed = line.length === 0 ? size : used + gap + size;
    if (line.length > 0 && needed > container) {
      lines.push(line);
      line = [i];
      used = size;
    } else {
      line.push(i);
      used = needed;
    }
  });
  if (line.length > 0) lines.push(line);
  return lines;
}`,
      explanation: "This is the \"collect flex items into flex lines\" step. Gaps count only between items, so the first item on a line adds just its size. A line always accepts at least one item, which is why an oversized item sits alone (and then overflows or shrinks).",
    },
    {
      kind: "self-check",
      id: "product-page",
      title: "Lay out a product listing page with Flexbox patterns",
      difficulty: "medium",
      language: "css",
      prompt: "Build the CSS for a page with: a header (logo left, links in the middle area, cart button pushed to the far right); a filter bar of wrapping chips; a row of product cards that wrap at a preferred width of 16rem with prices and 'Add to cart' buttons aligned at the bottom of every card; and a footer that sits at the bottom of the viewport when there are few products.",
      requirements: ["Use the push-right, tag list, equal-height card and sticky footer patterns", "No media queries needed", "No `order` or `-reverse`"],
      hints: ["The body is a column; the header and the card row are rows.", "Each card is its own column flex container."],
      checklist: [
        "`body` is `display: flex; flex-direction: column; min-height: 100dvh` and `main` has `flex: 1`",
        "The cart button uses `margin-inline-start: auto` inside a wrapping header row with `gap`",
        "Chips use `display: flex; flex-wrap: wrap; gap` and do not grow",
        "Cards use `flex: 1 1 16rem`, are column flex containers, and the actions use `margin-top: auto`",
        "The layout does not overflow horizontally at 320px",
      ],
      solution: `body { margin: 0; display: flex; flex-direction: column; min-height: 100dvh; }
main { flex: 1; padding: 1rem; }

.header { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1.5rem; padding: 1rem; }
.header .cart { margin-inline-start: auto; }

.chips { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-block: 1rem; }
.chip  { padding: 0.25rem 0.75rem; border-radius: 999px; border: 1px solid #cbd5e1; }

.products { display: flex; flex-wrap: wrap; gap: 1.5rem; }
.product  { flex: 1 1 16rem; max-width: 24rem; min-width: 0;
            display: flex; flex-direction: column; gap: 0.5rem; }
.product .buy { margin-top: auto; display: flex; align-items: center; justify-content: space-between; }`,
      explanation: "Each region uses one named pattern. The page column grows `main` so the footer sticks to the bottom; the header pushes the cart with an auto margin; chips keep their content width; cards flex around a 16rem basis and pin the buy row with an auto margin. Everything wraps, so no media queries are required.",
    },
  ],

  quiz: [
    {
      id: "q-push-right",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "In a nav with five links, you want the last two at the far right and the first three on the left. What is the simplest approach?",
      options: ["`justify-content: space-between` on the nav", "`margin-inline-start: auto` on the fourth link", "`order: 99` on the last two links", "`float: right` on the last two links"],
      answer: 1,
      optionNotes: ["That spreads all five links across the width.", null, "Order does not create space.", "Floats are ignored on flex items."],
      explanation: "The auto margin absorbs all free space before the fourth link, pushing it and the fifth to the end.",
    },
    {
      id: "q-sticky-footer",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In a column flex `body` with `min-height: 100dvh`, which `flex` value on `main` makes the footer stick to the bottom? (shorthand value)",
      accepted: ["1", "flex: 1", "auto", "1 1 auto", "1 1 0%"],
      explanation: "Any growing value works; `flex: 1` is idiomatic.",
    },
    {
      id: "q-grid-or-flex",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A photo gallery must keep photos in aligned columns even on the last, partially filled row. Which layout fits best?",
      options: ["Flexbox with wrap and `flex: 1 1 200px`", "Grid with `repeat(auto-fill, minmax(200px, 1fr))`", "Inline-block elements", "Flexbox with `flex-direction: column`"],
      answer: 1,
      explanation: "Wrapped flex lines are independent, so the last row stretches. Grid tracks keep columns aligned.",
    },
    {
      id: "q-card-footer",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Cards in a flex row are equal height, but `.card .actions { margin-top: auto }` does not move the buttons down. Why?",
      options: ["Cards need `height: 100%`", "The card is not a flex container, so the auto margin has no free space to absorb", "Auto margins only work horizontally", "`align-items` must be `flex-end`"],
      answer: 1,
      explanation: "Auto margins distribute free space only inside a flex (or grid) container. Make the card `display: flex; flex-direction: column`.",
    },
    {
      id: "q-reverse-a11y",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Screen readers announce items of a `flex-direction: row-reverse` container in their visual order.",
      answer: false,
      explanation: "Assistive technology and keyboard focus follow DOM order.",
    },
  ],

  recap: [
    "Centre with `justify-content: center; align-items: center` or `margin: auto` on the single child.",
    "Push items to the end with an auto margin instead of wrappers.",
    "Media object: fixed media (`flex: none`), flexible body (`flex: 1; min-width: 0`).",
    "Sticky footer: column body with `min-height: 100dvh` and `main { flex: 1 }`.",
    "Equal-height cards come from stretch; pin card actions with a column card and `margin-top: auto`.",
    "Use Grid when items must align in two dimensions; keep DOM order equal to visual order.",
  ],

  flashcards: [
    { id: "fc-centre", kind: "syntax", front: "Centre a child on both axes with Flexbox?", back: "`display: flex; justify-content: center; align-items: center;` on the parent (or `margin: auto` on the child)." },
    { id: "fc-sticky", kind: "concept", front: "Sticky footer recipe?", back: "`body { display: flex; flex-direction: column; min-height: 100dvh }` and `main { flex: 1 }`." },
    { id: "fc-flex-vs-grid", kind: "interview", front: "Flexbox vs Grid in one line?", back: "Flexbox: one axis, content-driven sizes. Grid: two axes, layout-driven tracks." },
    { id: "fc-order", kind: "mistake", front: "Risk of `order` / `row-reverse`?", back: "Visual order no longer matches DOM/focus order, which confuses keyboard and screen-reader users." },
  ],

  references: [
    { label: "MDN: Typical use cases of flexbox", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_flexible_box_layout/Typical_use_cases_of_flexbox" },
    { label: "MDN: Relationship of flexbox to other layout methods", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_flexible_box_layout/Relationship_of_flexbox_to_other_layout_methods" },
    { label: "W3C: WCAG 2.2 Focus Order", url: "https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html" },
    { label: "web.dev: Learn CSS Flexbox", url: "https://web.dev/learn/css/flexbox" },
  ],
};

export default lesson;
