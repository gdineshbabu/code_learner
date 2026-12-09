import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "css-architecture",
  title: "CSS Architecture: Naming, Layers, Scoping and Tokens",
  level: "advanced",
  minutes: 40,
  summary: "Organise CSS for large codebases with BEM naming, ITCSS-style layering mapped to @layer, CSS Modules and @scope for isolation, and design tokens in custom properties.",
  objectives: [
    "Name components and their parts with BEM so selectors stay flat and predictable",
    "Organise a stylesheet into ITCSS-style layers and express the order with @layer",
    "Choose between global CSS, CSS Modules, @scope and utility-first CSS for a project",
    "Define design tokens as custom properties and use them to build themes",
  ],
  keyConcepts: ["BEM (block__element--modifier)", "ITCSS / layered architecture", "@layer order", "CSS Modules", "@scope", "Design tokens", "Utility-first vs component CSS", "Low, flat specificity"],

  what: `**CSS architecture** is the set of conventions that decide *where* a rule lives, *what* it is called and *how far* it reaches. CSS has a single global namespace: every selector can match any element on the page, and every rule competes in one cascade. Architecture adds structure on top of that: a **naming methodology** such as BEM, an **ordering scheme** such as ITCSS (now expressible natively with \`@layer\`), a **scoping mechanism** such as CSS Modules or \`@scope\`, and a shared vocabulary of **design tokens** (colours, spacing, radii) stored in custom properties.`,

  why: `Small sites survive without rules. Large ones do not: after a year, a team of ten typically has duplicated components, selectors like \`#main .sidebar ul li a.active\`, \`!important\` escalations, and nobody dares delete anything because they cannot tell what it affects. Architecture makes CSS **predictable** (you know which rule wins), **local** (changing a card cannot break the header), **deletable** (a component's CSS goes when the component goes) and **consistent** (everyone uses the same spacing scale and colours).`,

  how: `Each technique attacks one cause of CSS decay:

1. **Naming (BEM)** keeps selectors to a single class, so specificity is flat at (0,1,0) and source order or layers decide conflicts, not selector weight.
2. **Layering (ITCSS → \`@layer\`)** orders rules from generic to specific: settings/tokens, resets, base elements, objects (layout primitives), components, utilities. \`@layer\` makes this order part of the cascade itself, ahead of specificity (see *Specificity, Cascade Layers and the Cascade Algorithm* in module 1).
3. **Scoping (CSS Modules, \`@scope\`)** prevents name collisions and styles leaking into children owned by other components.
4. **Tokens (custom properties)** centralise design decisions so components reference \`var(--space-4)\` instead of raw \`16px\`, and themes swap token values instead of rewriting components.`,

  subtopics: [
    {
      title: "BEM: Block, Element, Modifier",
      body: `BEM names every styled thing with one class:

- **Block**: a standalone component: \`.card\`, \`.nav\`, \`.search-form\`.
- **Element**: a part that only makes sense inside its block, joined with two underscores: \`.card__title\`, \`.card__image\`.
- **Modifier**: a variant or state, joined with two hyphens: \`.card--featured\`, \`.button--small\`. It is used *alongside* the base class: \`class="card card--featured"\`.

Rules that keep BEM healthy: never nest elements in names (\`.card__body__title\` is wrong; use \`.card__title\` even if it sits in the body), never style a block by its context (\`.sidebar .card\` → add a modifier or a layout wrapper instead), and keep selectors single-class. State that comes from the DOM is better expressed with real attributes: \`.tab[aria-selected="true"]\` is more honest than \`.tab--active\` that JavaScript must keep in sync.`,
      code: {
        language: "html",
        code: `<article class="card card--featured">
  <img class="card__image" src="/hero.jpg" alt="">
  <h3 class="card__title">Spring sale</h3>
  <p class="card__body">Up to 40% off outdoor gear.</p>
  <a class="card__cta button button--primary" href="/sale">Shop now</a>
</article>`,
      },
    },
    {
      title: "ITCSS layers expressed with @layer",
      body: `**ITCSS** (Inverted Triangle CSS, Harry Roberts) orders CSS from **wide reach, low specificity** to **narrow reach, high specificity**: Settings (variables) → Tools (mixins, in preprocessors) → Generic (reset, box-sizing) → Elements (bare \`h1\`, \`a\`) → Objects (layout patterns like \`.stack\`, \`.cluster\`) → Components (\`.card\`) → Utilities (\`.visually-hidden\`, \`.mt-0\`).

Historically this worked only if every file was imported in the right order and specificity grew along the triangle. With **cascade layers** the order is declared once and enforced by the browser, so a single-class utility beats a component even if it loads first:

\`\`\`css
@layer reset, base, objects, components, utilities;
\`\`\`

Third-party CSS can be imported into its own low-priority layer: \`@import url("vendor.css") layer(vendor);\`.`,
      code: {
        language: "css",
        code: `@layer reset, base, objects, components, utilities;

@layer reset { *, *::before, *::after { box-sizing: border-box; } }
@layer base { a { color: var(--color-link); } }
@layer objects { .stack > * + * { margin-block-start: var(--stack-space, 1rem); } }
@layer components { .card { padding: var(--space-4); border-radius: var(--radius-2); } }
@layer utilities { .p-0 { padding: 0; } } /* wins over .card without !important */`,
      },
    },
    {
      title: "Scoping: CSS Modules and @scope",
      body: `**CSS Modules** (supported by Vite, Next.js, webpack) treat each \`*.module.css\` file as local: the build rewrites \`.title\` into a unique name such as \`Card_title__x7Yq2\` and exports a mapping object, so \`import styles from "./Card.module.css"\` gives \`styles.title\`. Collisions become impossible and unused files are dropped with their component. Global selectors need an explicit \`:global(...)\`.

**\`@scope\`** is the native alternative, supported in Chrome and Edge since 118, Safari since 17.4 and Firefox since late 2025. It limits rules to a subtree and can set a lower boundary ("donut scope"), so a card's styles do not reach into a nested component:

\`\`\`css
@scope (.card) to (.card__slot) {
  img { border-radius: 8px; }   /* images in the card, not in the slotted content */
}
\`\`\`

\`@scope\` also adds **scoping proximity** to the cascade: when specificity ties, the rule whose scope root is closer to the element wins, which makes nested themes behave intuitively.`,
    },
    {
      title: "Design tokens as custom properties",
      body: `A **design token** is a named design decision: \`--color-brand-600: #4f46e5\`, \`--space-4: 1rem\`, \`--radius-2: 0.5rem\`. Mature systems use two tiers:

- **Primitive tokens** describe raw values (\`--blue-600\`).
- **Semantic tokens** describe intent and point at primitives (\`--color-action: var(--blue-600)\`, \`--color-surface\`, \`--color-text-muted\`).

Components only use semantic tokens. A dark theme or a second brand then overrides a handful of semantic tokens on a container (\`[data-theme="dark"]\`) and every component follows, because custom properties inherit. Tokens are often authored in JSON and exported to CSS, iOS and Android with tools such as Style Dictionary.`,
      code: {
        language: "css",
        code: `:root {
  --blue-600: #2563eb; --slate-900: #0f172a; --white: #fff;
  --color-action: var(--blue-600);
  --color-surface: var(--white);
  --color-text: var(--slate-900);
}
[data-theme="dark"] {
  --color-surface: var(--slate-900);
  --color-text: var(--white);
}
.button { background: var(--color-action); color: var(--white); }`,
      },
    },
    {
      title: "Utility-first vs component CSS, and file organisation",
      body: `**Component CSS** gives each UI component a named class with all its declarations (\`.card { … }\`). Markup stays clean; CSS grows with the number of components and needs discipline to avoid duplication.

**Utility-first CSS** (Tailwind, covered in the next lesson) composes single-purpose classes in markup (\`class="p-4 rounded-lg shadow"\`). CSS size stays roughly constant because utilities are reused; the component abstraction moves into your UI framework (a React \`<Card>\`).

Most production codebases mix them: tokens + reset + base in global CSS, utilities for one-off spacing and layout, and component styles (modules, scoped CSS or utilities wrapped in components) for complex widgets. A typical file layout: \`styles/tokens.css\`, \`styles/reset.css\`, \`styles/base.css\`, \`styles/utilities.css\`, and \`components/Card/Card.module.css\` colocated with \`Card.tsx\`. Colocation is the key property: deleting a component folder deletes its styles.`,
    },
  ],

  syntax: {
    body: "The building blocks of a layered, token-driven, BEM-named stylesheet:",
    code: {
      language: "css",
      code: `/* main.css */
@layer reset, tokens, base, components, utilities;
@import url("vendor/datepicker.css") layer(components.vendor);

@layer tokens {
  :root { --space-2: 0.5rem; --space-4: 1rem; --radius-2: 0.5rem; --color-action: #2563eb; }
}

@layer components {
  .button { padding: var(--space-2) var(--space-4); border-radius: var(--radius-2); }
  .button--primary { background: var(--color-action); color: white; }
  .button__icon { inline-size: 1.25em; }
}

@layer utilities {
  .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
}`,
    },
  },

  examples: [
    {
      id: "bem-builder",
      title: "A BEM class-name builder",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Many teams generate BEM names in code so typos cannot creep in.
function bem(block) {
  return (element, modifiers = {}) => {
    const base = element ? \`\${block}__\${element}\` : block;
    const mods = Object.entries(modifiers)
      .filter(([, on]) => on)
      .map(([name]) => \`\${base}--\${name}\`);
    return [base, ...mods].join(" ");
  };
}

const card = bem("card");
console.log(card());
console.log(card(null, { featured: true, compact: false }));
console.log(card("title"));
console.log(card("cta", { disabled: true }));`,
      expectedOutput: `card
card card--featured
card__title
card__cta card__cta--disabled`,
      explanation: "The block name is fixed once; elements and modifiers are derived from it. Modifiers are always emitted *together with* the base class, which is the BEM rule that keeps base styles applied when a variant is active.",
    },
    {
      id: "specificity-flat",
      title: "Why flat selectors make overrides predictable",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Rough specificity: [ids, classes/attrs/pseudo-classes, types]
function specificity(sel) {
  const ids = (sel.match(/#[\\w-]+/g) || []).length;
  const classes = (sel.match(/\\.[\\w-]+|\\[[^\\]]+\\]|:(?!:)[\\w-]+/g) || []).length;
  const types = sel.split(/[\\s>+~]+/).filter((p) => /^[a-z]/.test(p)).length;
  return [ids, classes, types];
}

const legacy = ["#sidebar .widget ul li a", ".widget a.active", "a"];
const bemStyle = [".nav__link", ".nav__link--active", ".card__title"];

for (const s of [...legacy, ...bemStyle]) {
  console.log(s.padEnd(26), specificity(s).join(","));
}`,
      expectedOutput: `#sidebar .widget ul li a   1,1,3
.widget a.active           0,2,1
a                          0,0,1
.nav__link                 0,1,0
.nav__link--active         0,1,0
.card__title               0,1,0`,
      explanation: "Legacy selectors produce a wide spread of specificities, so overriding one means out-weighing it. BEM selectors are all (0,1,0); conflicts are settled by layer and source order, which you control by file organisation rather than by adding more selectors.",
    },
    {
      id: "css-modules",
      title: "CSS Modules in a React component",
      level: "advanced",
      language: "tsx",
      code: `/* Card.module.css
.root { padding: var(--space-4); border-radius: var(--radius-2); }
.featured { outline: 2px solid var(--color-action); }
.title { font-size: 1.25rem; }
*/
import styles from "./Card.module.css";

export function Card({ title, featured }: { title: string; featured?: boolean }) {
  return (
    <article className={featured ? \`\${styles.root} \${styles.featured}\` : styles.root}>
      <h3 className={styles.title}>{title}</h3>
    </article>
  );
}
// Rendered HTML: <article class="Card_root__a1B2c Card_featured__d3E4f">…`,
      explanation: "The build tool hashes each class name per file, so `.title` here can never collide with `.title` in another module. Because names are already unique, BEM's long prefixes are unnecessary inside CSS Modules; the file is the block.",
    },
    {
      id: "theme-tokens",
      title: "Real-world: multi-brand theming with semantic tokens",
      level: "real-world",
      language: "css",
      code: `@layer tokens {
  :root {
    --color-action: oklch(55% 0.2 260);
    --color-action-text: white;
    --radius-control: 0.5rem;
    --font-body: system-ui, sans-serif;
  }
  [data-brand="outdoor"] {
    --color-action: oklch(52% 0.15 150);
    --radius-control: 999px;
  }
  @media (prefers-color-scheme: dark) {
    :root { --color-action: oklch(70% 0.16 260); --color-action-text: black; }
  }
}

@layer components {
  .button {
    background: var(--color-action);
    color: var(--color-action-text);
    border-radius: var(--radius-control);
    font-family: var(--font-body);
  }
}`,
      explanation: "The `.button` component never changes. The outdoor brand and the dark scheme each override a few semantic tokens, and inheritance carries them to every component in the subtree. Adding a third brand is a token file, not a refactor.",
    },
  ],

  visualization: {
    id: "css-specificity",
    caption: "Compare a deep legacy selector with a single BEM class. Notice how the legacy selector's id column dominates, and how BEM keeps every component selector in the same (0,1,0) bucket so layers and order decide.",
  },

  internals: `### Why flat class selectors are cheap

Browsers index rules by their **rightmost compound selector** (the key): rules ending in a class go into a hash map bucket for that class. When styling an element, the engine only checks rules in the buckets for the element's id, classes, tag and the universal bucket. A single-class BEM selector matches with one hash lookup and no ancestor walk; a descendant selector such as \`.sidebar ul li a\` must walk up the tree for each candidate \`a\`. (Modern engines use Bloom filters to reject most ancestor walks quickly, so this matters less than it once did, but flat selectors remain the cheapest case.)

### How CSS Modules rewrite names

At build time the bundler parses the module with PostCSS, renames every local class and keyframe to a hash derived from the file path and class name, and emits a JavaScript object mapping original to generated names. Nothing happens at runtime: the browser receives ordinary global CSS with unique names.

### How @layer and @scope enter the cascade

Layer order is a cascade criterion evaluated **before** specificity, and @scope adds **scoping proximity** evaluated **after** specificity and before order of appearance. That is why layering fixes specificity wars at the architecture level, while @scope only breaks ties.`,

  mistakes: [
    {
      title: "Styling a component by its context",
      explanation: "Rules like `.sidebar .card` make the card look different depending on where it is placed, and the sidebar file now owns part of the card's design. Express the variation as a modifier or a token override.",
      wrong: { language: "css", code: `.sidebar .card { padding: 8px; font-size: 14px; }` },
      right: { language: "css", code: `.card--compact { padding: var(--space-2); font-size: var(--text-sm); }\n/* or: .sidebar { --card-padding: var(--space-2); } and .card { padding: var(--card-padding, var(--space-4)); } */` },
    },
    {
      title: "Nesting BEM element names",
      explanation: "Mirroring the DOM in class names couples CSS to markup structure; moving the title out of the body would force a rename.",
      wrong: { language: "html", code: `<h3 class="card__body__header__title">` },
      right: { language: "html", code: `<h3 class="card__title">` },
    },
    {
      title: "Using a modifier without its base class",
      explanation: "A modifier only contains the differences, so on its own it renders a half-styled element.",
      wrong: { language: "html", code: `<button class="button--primary">Save</button>` },
      right: { language: "html", code: `<button class="button button--primary">Save</button>` },
    },
    {
      title: "Raw values instead of tokens",
      explanation: "Hard-coded colours and spacing drift (#2563eb, #2564eb, #1d4ed8 all mean 'brand blue') and make theming impossible.",
      wrong: { language: "css", code: `.alert { padding: 14px; color: #2564eb; }` },
      right: { language: "css", code: `.alert { padding: var(--space-3); color: var(--color-action); }` },
    },
  ],

  bestPractices: [
    "Declare the layer order once, at the top of the entry stylesheet, and put every rule (including third-party CSS) in a layer.",
    "Keep component selectors to a single class; use attributes like `[aria-expanded=\"true\"]` for DOM-driven state.",
    "Colocate component styles with the component (CSS Modules, scoped files or utilities inside the component) so deleting one deletes the other.",
    "Reference semantic tokens in components and keep raw values in a single tokens file.",
    "Expose component-level custom properties (`--card-padding`) as the supported way for parents to customise a component.",
    "Enforce conventions with Stylelint (for example `selector-max-specificity`, `selector-class-pattern`, `declaration-no-important`).",
  ],

  interview: [
    {
      question: "What problem does BEM solve, and is it still useful with CSS Modules?",
      answer: "BEM solves CSS's global namespace and specificity drift by giving every styled element one unique, flat class name, so selectors never need nesting and all component selectors share the same specificity. With CSS Modules, names are made unique by the build, so BEM's prefixes are redundant inside a module; teams usually keep the block/element/modifier *thinking* (root, parts, variants) with short local names like `.root`, `.title`, `.featured`.",
      level: "intermediate",
    },
    {
      question: "How would you organise CSS for a large application with several teams?",
      answer: "Declare an explicit `@layer` order (reset, tokens, base, layout objects, components, utilities), put shared design tokens in custom properties with primitive and semantic tiers, colocate component styles using CSS Modules or `@scope`, keep component selectors flat, import vendor CSS into a low layer, and enforce rules with Stylelint in CI. This gives predictable precedence, isolation between teams and safe deletion.",
      level: "advanced",
    },
    {
      question: "What is the difference between @scope and CSS Modules?",
      answer: "CSS Modules isolate by renaming classes at build time; the result is still global CSS with unique names. `@scope` is a native browser feature that limits which elements a rule can match to a subtree (optionally with a lower boundary) and adds scoping proximity to the cascade. CSS Modules need a bundler; `@scope` needs no tooling but does not prevent two global classes with the same name from colliding.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-bem",
      title: "Parse and validate BEM class names",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`parseBem(className)\` that splits a BEM class into its parts and returns \`{ block, element, modifier }\` (use \`null\` for missing parts). Return \`null\` if the name is not valid BEM.

Valid names: block, \`block__element\`, \`block--modifier\`, \`block__element--modifier\`. Each part is lowercase letters, digits and single hyphens (kebab-case, starting with a letter). Nested elements (\`a__b__c\`) and multiple modifiers in one class (\`a--b--c\`) are invalid.`,
      requirements: ["Return an object with block, element and modifier", "Use null for missing parts", "Return null for invalid names"],
      input: `parseBem("card__title--large")`,
      expectedOutput: `{ block: "card", element: "title", modifier: "large" }`,
      starter: `function parseBem(className) {
  const [block, rest] = className.split("__");
  return { block, element: rest || null, modifier: null };
}
`,
      hints: [
        "A regular expression with optional groups handles all four shapes at once.",
        "A kebab-case part can be written as `[a-z][a-z0-9]*(?:-[a-z0-9]+)*`.",
        "Anchor the pattern with `^…$` so `a__b__c` cannot partially match; map undefined groups to null.",
      ],
      tests: [
        { description: "block only", call: `parseBem("card")`, expected: { block: "card", element: null, modifier: null } },
        { description: "block and element", call: `parseBem("card__title")`, expected: { block: "card", element: "title", modifier: null } },
        { description: "block, element and modifier", call: `parseBem("search-form__input--invalid")`, expected: { block: "search-form", element: "input", modifier: "invalid" } },
        { description: "block modifier", call: `parseBem("button--primary")`, expected: { block: "button", element: null, modifier: "primary" } },
        { description: "nested elements are invalid", call: `parseBem("card__body__title")`, expected: null, hidden: true },
        { description: "uppercase is invalid", call: `parseBem("Card__title")`, expected: null, hidden: true },
        { description: "double modifier is invalid", call: `parseBem("button--primary--large")`, expected: null, hidden: true },
      ],
      solution: `function parseBem(className) {
  const part = "[a-z][a-z0-9]*(?:-[a-z0-9]+)*";
  const re = new RegExp(\`^(\${part})(?:__(\${part}))?(?:--(\${part}))?$\`);
  const m = className.match(re);
  if (!m) return null;
  return { block: m[1], element: m[2] ?? null, modifier: m[3] ?? null };
}`,
      explanation: "Each part is a kebab-case word whose hyphens are always followed by a letter or digit, so a double hyphen can only be the modifier separator. Optional groups capture the element and modifier, and anchoring rejects anything extra such as a second element or modifier. Linters like Stylelint's `selector-class-pattern` use exactly this kind of pattern to enforce BEM.",
    },
    {
      kind: "self-check",
      id: "layered-architecture",
      title: "Restructure a stylesheet into layers and tokens",
      difficulty: "hard",
      language: "css",
      prompt: "A small app has one `styles.css` with a reset, base typography, a `.card` component (with a featured variant styled via `.home .card`), a `.button` with three colour variants using hard-coded hex values, a vendor date-picker stylesheet, and helper classes like `.hidden` and `.mt-0` that use `!important`. Write the restructured entry stylesheet: layer order, tokens, BEM-named components, vendor import and utilities.",
      requirements: ["Explicit @layer order", "Semantic tokens for colours and spacing", "BEM modifiers instead of context selectors", "No !important needed for utilities"],
      hints: ["Start with the `@layer` statement listing every layer.", "`@import url(...) layer(name)` must come before other rules except `@layer` statements."],
      checklist: [
        "The file begins with an `@layer` statement whose last layer is `utilities`",
        "The vendor stylesheet is imported into a named layer that comes before `components`",
        "Colours and spacing are custom properties; components use `var(--…)` only",
        "`.home .card` is replaced by a `.card--featured` modifier",
        "`.hidden` and `.mt-0` live in the utilities layer and contain no `!important`",
      ],
      solution: `@layer reset, vendor, tokens, base, components, utilities;
@import url("vendor/datepicker.css") layer(vendor);

@layer reset {
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; }
}
@layer tokens {
  :root {
    --space-2: 0.5rem; --space-4: 1rem; --space-6: 1.5rem;
    --color-action: #2563eb; --color-danger: #dc2626; --color-neutral: #475569;
    --color-surface: #fff; --radius: 0.5rem;
  }
}
@layer base {
  body { font-family: system-ui, sans-serif; line-height: 1.5; }
}
@layer components {
  .card { padding: var(--space-4); background: var(--color-surface); border-radius: var(--radius); }
  .card--featured { padding: var(--space-6); outline: 2px solid var(--color-action); }
  .button { padding: var(--space-2) var(--space-4); border-radius: var(--radius); color: white; background: var(--color-neutral); }
  .button--primary { background: var(--color-action); }
  .button--danger { background: var(--color-danger); }
}
@layer utilities {
  .hidden { display: none; }
  .mt-0 { margin-top: 0; }
}`,
      explanation: "The layer statement fixes precedence up front, so utilities win over components without `!important` and vendor CSS can be overridden by any component rule. Tokens centralise values, and modifiers replace context-dependent selectors so the featured card looks the same wherever it is used. One caveat: `!important` declarations reverse layer order, so if the vendor CSS uses `!important` it would beat your components' `!important`, which is another reason to avoid it.",
    },
  ],

  quiz: [
    {
      id: "q-bem-name",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In BEM, how should the title inside a featured product card be named?",
      options: ["`.product-card__title` (with `.product-card--featured` on the block)", "`.product-card--featured__title`", "`.product-card .title`", "`#product-card-title`"],
      answer: 0,
      optionNotes: [null, "Modifiers go on the block or element they modify, not inside element names.", "This is a descendant selector with generic names that can collide.", "Ids raise specificity and cannot be reused."],
      explanation: "Elements are named `block__element`; the variant is a modifier class on the block, and the title can be adjusted with `.product-card--featured .product-card__title` if really needed.",
    },
    {
      id: "q-layer-utilities",
      format: "boolean",
      category: "scenario",
      difficulty: "medium",
      prompt: "With `@layer components, utilities;`, the utility `.p-0 { padding: 0 }` overrides `.card.card--featured { padding: 2rem }` in the components layer, even though the utility has lower specificity.",
      answer: true,
      explanation: "For normal declarations, later layers win regardless of specificity. That is how layered architectures replace `!important` on utilities.",
    },
    {
      id: "q-modules",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What do CSS Modules do to `.title` in `Card.module.css`?",
      options: ["Wrap it in a Shadow DOM", "Rename it to a unique generated class at build time and export a name map", "Add `@scope (.card)` around it", "Inline it as a style attribute"],
      answer: 1,
      explanation: "CSS Modules are a build-time transform: local names become unique global names, and the import returns an object such as `{ title: \"Card_title__x7Yq2\" }`.",
    },
    {
      id: "q-tokens",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are benefits of semantic design tokens such as `--color-surface`? (Select all that apply)",
      options: ["Themes can be switched by overriding a few variables on a container", "They increase selector specificity", "Components describe intent rather than raw values", "They inherit through the DOM, so subtrees can be re-themed"],
      answers: [0, 2, 3],
      optionNotes: [null, "Custom properties have no effect on specificity.", null, null],
      explanation: "Tokens are inherited custom properties: they decouple components from raw values and let any subtree change the theme.",
    },
    {
      id: "q-context-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A card looks different on the home page and nobody can find why. Which rule is the most likely architectural cause?",
      options: ["`.card--compact { padding: 8px }`", "`.home-page .sidebar div.card { padding: 8px }`", "`@layer components { .card { padding: 16px } }`", "`.card { padding: var(--card-padding, 16px) }`"],
      answer: 1,
      explanation: "A context selector defined in another file silently restyles the component and has higher specificity than the component's own rules. Modifiers or exposed custom properties make such variations explicit.",
    },
  ],

  recap: [
    "CSS is one global namespace; architecture adds naming, ordering, scoping and shared tokens.",
    "BEM: `.block`, `.block__element`, `.block--modifier`; one flat class per selector.",
    "ITCSS orders from generic to specific; `@layer` enforces that order natively, ahead of specificity.",
    "CSS Modules scope by renaming at build time; `@scope` scopes natively with optional lower boundaries.",
    "Design tokens in custom properties (primitive + semantic) make themes a matter of overriding variables.",
    "Colocate component styles and avoid context selectors so CSS stays local and deletable.",
  ],

  flashcards: [
    { id: "fc-bem", kind: "syntax", front: "BEM pattern for an element with a modifier?", back: "`.block__element--modifier`, used together with `.block__element`." },
    { id: "fc-itcss", kind: "concept", front: "ITCSS layer order (generic → specific)?", back: "Settings, tools, generic, elements, objects, components, utilities." },
    { id: "fc-modules", kind: "definition", front: "What is a CSS Module?", back: "A CSS file whose class names are made unique at build time and exported as an object." },
    { id: "fc-scope", kind: "syntax", front: "Limit styles to `.card` but not inside `.card__slot`?", back: "`@scope (.card) to (.card__slot) { … }`" },
    { id: "fc-tokens", kind: "concept", front: "Primitive vs semantic token?", back: "Primitive = raw value (`--blue-600`); semantic = intent (`--color-action: var(--blue-600)`)." },
  ],

  references: [
    { label: "MDN: Cascade layers", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics/Cascade_layers" },
    { label: "MDN: @scope", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/@scope" },
    { label: "MDN: Using CSS custom properties", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/Using_CSS_custom_properties" },
    { label: "BEM methodology", url: "https://en.bem.info/methodology/" },
    { label: "CSS Modules", url: "https://github.com/css-modules/css-modules" },
  ],
};

export default lesson;
