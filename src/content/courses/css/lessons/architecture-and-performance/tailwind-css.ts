import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "tailwind-css",
  title: "Tailwind CSS v4: Utility-first Styling",
  level: "advanced",
  minutes: 40,
  summary: "Use Tailwind CSS v4's CSS-first configuration (@import, @theme, @utility, @custom-variant), its variants and arbitrary values, understand how it generates only the classes you use, and weigh its trade-offs.",
  objectives: [
    "Set up Tailwind v4 with `@import \"tailwindcss\"` and customise the design system with `@theme`",
    "Style states, breakpoints, dark mode and parent/sibling relationships with variants",
    "Extend Tailwind with arbitrary values, `@utility`, `@custom-variant` and `@apply`",
    "Explain how class detection works and why dynamically built class names break",
    "Compose and merge class lists in React components with clsx and tailwind-merge",
  ],
  keyConcepts: ["Utility-first CSS", "@import \"tailwindcss\"", "@theme tokens", "Variants (hover:, md:, dark:, group-*, peer-*)", "Arbitrary values", "@utility / @custom-variant / @apply", "Automatic source detection", "tailwind-merge"],

  what: `**Tailwind CSS** is a utility-first CSS framework: instead of writing a \`.card\` rule, you compose small single-purpose classes directly in markup: \`class="rounded-lg bg-white p-6 shadow-md"\`. Each utility maps to one or a few declarations (\`p-6\` → \`padding: calc(var(--spacing) * 6)\`). **Variants** prefix a utility with a condition (\`hover:\`, \`md:\`, \`dark:\`, \`group-hover:\`). Tailwind is a build tool: it scans your source files for class names and generates a stylesheet containing **only the utilities you actually use**. Version 4 (January 2025) moved configuration from \`tailwind.config.js\` into CSS itself.`,

  why: `Component CSS tends to grow with every feature, and naming every wrapper (\`.card-inner-wrapper\`) is slow. Utilities solve both: the CSS bundle stays small and roughly constant because \`p-4\` is shared by thousands of elements, there is nothing to name, and styles are local to the markup so deleting a component cannot leave dead CSS behind. Because every value comes from a shared scale (spacing, colours, radii), designs stay consistent by default. These properties are why Tailwind is the default styling choice in many React and Next.js projects, including \`create-next-app\`.`,

  how: `1. Your CSS entry file contains \`@import "tailwindcss";\`. That pulls in the theme variables, a preflight reset and the utility engine, organised into native cascade layers: \`theme\`, \`base\`, \`components\`, \`utilities\`.
2. The build integration (\`@tailwindcss/vite\`, \`@tailwindcss/postcss\` or the CLI) **scans your project files** as plain text and collects every token that could be a class name. Files ignored by \`.gitignore\`, binary files and CSS files are skipped automatically; extra paths can be added with \`@source\`.
3. Each candidate is parsed into variants + utility + value and checked against the theme. Valid candidates produce CSS; everything else is ignored.
4. Theme values defined in \`@theme\` become both **CSS custom properties** (\`--color-brand-500\`) and **utilities** (\`bg-brand-500\`, \`text-brand-500\`).
5. The output is ordinary CSS processed by Lightning CSS (nesting, vendor prefixes, minification). There is no runtime JavaScript.`,

  subtopics: [
    {
      title: "Setup and CSS-first configuration with @theme",
      body: `In v4 there is no required config file. Install \`tailwindcss\` plus an integration (for Next.js 16: \`@tailwindcss/postcss\`; for Vite: \`@tailwindcss/vite\`) and write:

\`\`\`css
@import "tailwindcss";

@theme {
  --color-brand-500: oklch(0.62 0.19 259);
  --font-display: "Inter Variable", sans-serif;
  --breakpoint-3xl: 120rem;
  --radius-card: 0.75rem;
}
\`\`\`

The **namespace** of each variable decides which utilities it powers: \`--color-*\` → \`bg-*\`, \`text-*\`, \`border-*\`…; \`--font-*\` → \`font-*\`; \`--breakpoint-*\` → responsive variants; \`--radius-*\` → \`rounded-*\`; \`--spacing\` is a single base unit (0.25rem) that multiplies for \`p-4\`, \`gap-3\`, \`w-20\`. To replace a whole namespace instead of extending it, reset it: \`--color-*: initial;\`. All theme variables are emitted on \`:root\`, so plain CSS and JavaScript can use \`var(--color-brand-500)\` too.`,
    },
    {
      title: "Variants: states, breakpoints, dark mode, group and peer",
      body: `A variant wraps a utility in a selector or at-rule. They can be stacked: \`dark:md:hover:bg-slate-700\`.

- **Pseudo-classes**: \`hover:\`, \`focus-visible:\`, \`active:\`, \`disabled:\`, \`first:\`, \`odd:\`, \`invalid:\`, \`user-invalid:\`. In v4 \`hover:\` only applies on devices that support hover (\`@media (hover: hover)\`), avoiding sticky hover on touch screens.
- **Responsive**: \`sm:\` (40rem), \`md:\` (48rem), \`lg:\` (64rem), \`xl:\` (80rem), \`2xl:\` (96rem) are **min-width** queries, so unprefixed utilities are the mobile style. \`max-md:\` targets below a breakpoint. Container queries are built in: mark a parent \`@container\` and use \`@md:\` on children.
- **Dark mode**: \`dark:\` uses \`prefers-color-scheme: dark\` by default.
- **Parent state**: mark a parent with \`group\` and style children with \`group-hover:\`, \`group-focus-within:\`; name groups (\`group/item\`, \`group-hover/item:\`) when nested.
- **Sibling state**: mark an input with \`peer\` and style a following sibling with \`peer-invalid:\`, \`peer-checked:\`.
- **Other**: \`has-[:checked]:\`, \`aria-expanded:\`, \`data-[state=open]:\`, \`motion-reduce:\`, \`print:\`, \`*:\` (direct children).`,
      code: {
        language: "html",
        code: `<a href="/post/1" class="group block rounded-xl p-4 hover:bg-slate-50 dark:hover:bg-slate-800">
  <h3 class="font-semibold group-hover:text-brand-500">Post title</h3>
  <p class="text-sm text-slate-600 md:text-base">Excerpt…</p>
</a>

<input type="email" required class="peer rounded border px-3 py-2" />
<p class="hidden text-sm text-red-600 peer-user-invalid:block">Enter a valid email.</p>`,
      },
    },
    {
      title: "Arbitrary values and properties",
      body: `When the scale does not have the value you need, use square brackets: \`w-[37rem]\`, \`top-[117px]\`, \`bg-[#1da1f2]\`, \`grid-cols-[200px_1fr]\` (underscores become spaces). Reference a custom property with parentheses: \`bg-(--card-bg)\` is shorthand for \`bg-[var(--card-bg)]\`. For a property Tailwind has no utility for, write an arbitrary property: \`[mask-type:luminance]\`. Arbitrary variants work the same way: \`[&>svg]:size-4\`, \`[@supports(display:grid)]:grid\`.

Arbitrary values are an escape hatch. If one appears more than twice, it belongs in \`@theme\`.`,
    },
    {
      title: "Extending: @utility, @custom-variant, @apply and @source",
      body: `- **\`@utility\`** registers a custom utility that works with every variant and is sorted like built-ins: \`@utility content-auto { content-visibility: auto; }\` → \`md:content-auto\` just works. Functional utilities use \`--value()\`: \`@utility tab-* { tab-size: --value(integer); }\`.
- **\`@custom-variant\`** defines a variant. The common case is class-based dark mode: \`@custom-variant dark (&:where(.dark, .dark *));\`.
- **\`@apply\`** inlines utilities into your own rule: \`.btn { @apply rounded-md px-4 py-2 font-medium; }\`. Use it sparingly (third-party markup you cannot edit, prose content); overusing it recreates component CSS with extra steps. In CSS Modules or framework style blocks, add \`@reference "../app.css";\` so the file can see your theme without duplicating it.
- **\`@source\`** adds files the automatic scanner would skip, for example a UI library inside \`node_modules\`: \`@source "../node_modules/@acme/ui";\`. \`@source not "./legacy";\` excludes a path.`,
      code: {
        language: "css",
        code: `@import "tailwindcss";
@source "../node_modules/@acme/ui";

@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

@utility scrollbar-hidden {
  scrollbar-width: none;
  &::-webkit-scrollbar { display: none; }
}

@layer components {
  .prose-link { @apply font-medium text-brand-500 underline underline-offset-4; }
}`,
      },
    },
    {
      title: "Composing classes in React, and the trade-offs",
      body: `Components accept a \`className\` prop and combine it with their own classes. Two small libraries are standard:

- **clsx** builds a string from conditionals: \`clsx("btn", isActive && "ring-2", { "opacity-50": disabled })\`.
- **tailwind-merge** resolves *conflicts*: \`twMerge("px-4 py-2", "px-6")\` → \`"py-2 px-6"\`. Without it, both \`px-4\` and \`px-6\` would be present and the winner would depend on their order in the generated CSS, not in the class attribute.

Many codebases wrap both in a \`cn(...inputs)\` helper. Variant-heavy components often use a variant API (class-variance-authority or tailwind-variants).

**Trade-offs.** Pros: tiny, predictable CSS; no naming; design constraints by default; styles live with markup. Cons: long class attributes, a learning curve for the vocabulary, markup duplication unless you extract components, and class names must appear **as complete strings** in source, since the scanner cannot execute code.`,
    },
  ],

  syntax: {
    body: "A complete v4 entry stylesheet and a component using it:",
    code: {
      language: "css",
      filename: "app/globals.css",
      code: `@import "tailwindcss";

@theme {
  --color-brand-50: oklch(0.97 0.02 259);
  --color-brand-500: oklch(0.62 0.19 259);
  --color-brand-600: oklch(0.55 0.2 259);
  --font-sans: "Inter Variable", system-ui, sans-serif;
  --radius-card: 0.75rem;
}

@custom-variant dark (&:where(.dark, .dark *));

@utility container-narrow {
  max-width: 65ch;
  margin-inline: auto;
  padding-inline: --spacing(4);
}

/* Markup:
<div class="rounded-card bg-white p-6 shadow-sm dark:bg-slate-900 md:p-8">
  <button class="bg-brand-500 hover:bg-brand-600 focus-visible:outline-2 rounded-md px-4 py-2 text-white">Save</button>
</div> */`,
    },
  },

  examples: [
    {
      id: "utility-generator",
      title: "How Tailwind generates only the classes you use",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A miniature version of Tailwind's pipeline: scan text → candidates → CSS.
const source = \`<button class="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700">Save</button>
<p class="text-sm">Unrelated words like class and button are ignored</p>\`;

const rules = [
  [/^px-(\\d+)$/, (n) => \`padding-inline: calc(var(--spacing) * \${n})\`],
  [/^py-(\\d+)$/, (n) => \`padding-block: calc(var(--spacing) * \${n})\`],
  [/^rounded-(sm|md|lg|xl)$/, (s) => \`border-radius: var(--radius-\${s})\`],
  [/^bg-([a-z]+-\\d+)$/, (c) => \`background-color: var(--color-\${c})\`],
];
const variants = { hover: (sel) => sel + ":hover" };
const escape = (cls) => cls.replace(/:/g, "\\\\:");

// 1. Scan: split on anything that cannot be part of a class name
const candidates = new Set(source.split(/[^a-zA-Z0-9:-]+/).filter(Boolean));

// 2. Generate: keep only candidates that parse as variant? + known utility
const css = [];
for (const cand of candidates) {
  const parts = cand.split(":");
  const util = parts.pop();
  if (parts.some((v) => !variants[v])) continue;
  for (const [re, decl] of rules) {
    const m = util.match(re);
    if (!m) continue;
    let selector = "." + escape(cand);
    for (const v of parts) selector = variants[v](selector);
    css.push(\`\${selector} { \${decl(m[1])}; }\`);
  }
}

console.log(css.join("\\n"));
console.log(\`\${candidates.size} candidates, \${css.length} rules\`);`,
      expectedOutput: `.px-4 { padding-inline: calc(var(--spacing) * 4); }
.py-2 { padding-block: calc(var(--spacing) * 2); }
.rounded-lg { border-radius: var(--radius-lg); }
.bg-blue-600 { background-color: var(--color-blue-600); }
.hover\\:bg-blue-700:hover { background-color: var(--color-blue-700); }
16 candidates, 5 rules`,
      explanation: "The scanner does not understand HTML or JSX; it treats files as text and over-collects candidates (`button`, `Save`, `words`). Generation filters them: only tokens that parse as known variants plus a known utility become CSS, and the colon in `hover:bg-blue-700` is escaped in the selector. `text-sm` is skipped here only because this miniature has no rule for it. This is why the output contains exactly what you use, and why a class assembled at runtime never appears in the scanned text.",
    },
    {
      id: "dynamic-classes",
      title: "Dynamic class names: broken vs working",
      level: "basic",
      language: "tsx",
      code: `// Broken: "bg-red-500" never appears as a complete string, so no CSS is generated.
function BadgeBroken({ color }: { color: "red" | "green" }) {
  return <span className={\`bg-\${color}-500 rounded px-2\`}>New</span>;
}

// Working: every possible class is written out in full.
const badgeColors = {
  red: "bg-red-500 text-white",
  green: "bg-green-500 text-white",
} as const;

function Badge({ color }: { color: keyof typeof badgeColors }) {
  return <span className={\`\${badgeColors[color]} rounded px-2\`}>New</span>;
}`,
      explanation: "Tailwind's scanner reads source as text and cannot evaluate template literals. Map props to complete class strings so each one is detectable. Truly dynamic values (a user-chosen colour) should go through a CSS variable: `style={{ \"--badge\": color }}` with `className=\"bg-(--badge)\"`.",
    },
    {
      id: "cn-helper",
      title: "A simplified cn() helper with conflict resolution",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// clsx-style flattening + a tiny subset of tailwind-merge's conflict rules.
function clsx(...inputs) {
  const out = [];
  for (const x of inputs) {
    if (!x) continue;
    if (typeof x === "string") out.push(x);
    else if (Array.isArray(x)) out.push(clsx(...x));
    else for (const [k, on] of Object.entries(x)) if (on) out.push(k);
  }
  return out.filter(Boolean).join(" ");
}

const GROUPS = ["px", "py", "bg", "rounded"];
function merge(classes) {
  const list = classes.split(/\\s+/).filter(Boolean);
  const keyOf = (c) => {
    const i = c.lastIndexOf(":");
    const util = c.slice(i + 1);
    const g = GROUPS.find((g) => util === g || util.startsWith(g + "-"));
    return g ? c.slice(0, i + 1) + g : c;
  };
  const last = new Map(list.map((c, i) => [keyOf(c), i]));
  return list.filter((c, i) => last.get(keyOf(c)) === i).join(" ");
}
const cn = (...inputs) => merge(clsx(...inputs));

const base = "px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700";
console.log(cn(base, { "opacity-50": true }));
console.log(cn(base, "px-6 bg-red-600"));
console.log(cn(base, false, ["rounded-full", null]));`,
      expectedOutput: `px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 opacity-50
py-2 rounded-md hover:bg-blue-700 px-6 bg-red-600
px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-full`,
      explanation: "`clsx` turns conditionals into a string; `merge` keeps only the **last** class per conflict group *and variant*, so a consumer's `px-6` replaces the component's `px-4` while `hover:bg-blue-700` survives a plain `bg-red-600`. The real tailwind-merge knows every Tailwind group (including tricky ones like `text-lg` vs `text-red-500`), but the idea is the same.",
    },
    {
      id: "button-component",
      title: "Real-world: a variant-driven Button in React 19",
      level: "real-world",
      language: "tsx",
      code: `import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const variants = {
  primary: "bg-brand-500 text-white hover:bg-brand-600",
  secondary: "bg-white text-slate-900 ring-1 ring-slate-300 hover:bg-slate-50",
  danger: "bg-red-600 text-white hover:bg-red-700",
} as const;

const sizes = { sm: "h-8 px-3 text-sm", md: "h-10 px-4", lg: "h-12 px-6 text-lg" } as const;

type ButtonProps = React.ComponentProps<"button"> & {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
};

export function Button({ variant = "primary", size = "md", className, ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center gap-2 rounded-md font-medium transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500",
        "disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}

// <Button variant="danger" size="sm" className="w-full px-8">Delete</Button>`,
      explanation: "The component, not a CSS class, is the unit of reuse. Variants map to complete class strings (detectable by the scanner), `className` is merged last so callers can override, and `twMerge` guarantees `px-8` replaces the size's `px-3` instead of racing it in the stylesheet. `React.ComponentProps<\"button\">` forwards every native attribute, including `ref` as a regular prop in React 19.",
    },
  ],

  internals: `### The Oxide engine

Tailwind v4's engine (\"Oxide\") has a Rust scanner that walks your project in parallel, honours \`.gitignore\`, and extracts candidate strings using heuristics for many template languages. Candidates are cached; in watch mode only changed files are rescanned, and a rebuild that introduces no new candidates does no CSS work at all, which is why incremental builds are measured in microseconds.

### From candidate to CSS

Each candidate is parsed right to left: the root utility (\`bg\`), the value (\`blue-600\`, an arbitrary \`[#1da1f2]\`, or \`(--var)\`), an optional modifier (\`/50\` opacity), and a stack of variants. The value is resolved against theme namespaces (\`--color-blue-600\`). Variants are applied as nested selectors or at-rules (\`&:hover\` inside \`@media (hover: hover)\`). Generated rules are **sorted** deterministically: by layer, then by variant order (so \`md:\` comes after base styles), then by property order. That sort order, not the order of classes in your HTML, decides conflicts, which is why \`class="px-6 px-4"\` and \`class="px-4 px-6"\` render identically.

### Native CSS features

v4 targets modern browsers (Safari 16.4+, Chrome 111+, Firefox 128+) and relies on cascade layers, \`@property\` (for animatable gradients and transform composition), \`color-mix()\` (for opacity modifiers like \`bg-brand-500/50\`) and OKLCH colours. Lightning CSS then handles nesting, prefixing and minification. If you must support older browsers, stay on v3.4.`,

  mistakes: [
    {
      title: "Building class names dynamically",
      explanation: "The scanner only sees complete strings in your source, so string concatenation produces classes with no CSS.",
      wrong: { language: "tsx", code: `<div className={\`text-\${size}\`} />  // text-lg never generated` },
      right: { language: "tsx", code: `const textSize = { sm: "text-sm", lg: "text-lg" };\n<div className={textSize[size]} />` },
    },
    {
      title: "Expecting class order to resolve conflicts",
      explanation: "Both utilities exist in the stylesheet; whichever is later in the generated CSS wins, regardless of attribute order. Remove the conflict or merge with tailwind-merge.",
      wrong: { language: "tsx", code: `<Button className="px-8" />  // component already has px-4: result is unpredictable` },
      right: { language: "tsx", code: `className={twMerge("px-4 py-2", className)}  // px-4 removed when px-8 is passed` },
    },
    {
      title: "Recreating component CSS with @apply everywhere",
      explanation: "Wrapping every component in an `@apply` class reintroduces naming, global CSS growth and specificity questions. Extract a framework component instead and keep utilities in markup.",
      wrong: { language: "css", code: `.card { @apply rounded-lg bg-white p-6 shadow; }\n.card-title { @apply text-lg font-semibold; }\n.card-body { @apply text-slate-600; }` },
      right: { language: "tsx", code: `export function Card({ title, children }) {\n  return (\n    <div className="rounded-lg bg-white p-6 shadow">\n      <h3 className="text-lg font-semibold">{title}</h3>\n      <div className="text-slate-600">{children}</div>\n    </div>\n  );\n}` },
    },
    {
      title: "Using v3 configuration in a v4 project",
      explanation: "v4 no longer reads `tailwind.config.js` automatically and the `@tailwind base/components/utilities` directives are replaced by one import. Theme customisation moves to `@theme` (or load a legacy config explicitly with `@config`).",
      wrong: { language: "css", code: `@tailwind base;\n@tailwind components;\n@tailwind utilities;` },
      right: { language: "css", code: `@import "tailwindcss";\n@theme { --color-brand-500: oklch(0.62 0.19 259); }` },
    },
  ],

  bestPractices: [
    "Put every design decision in `@theme` so utilities and plain CSS share the same tokens; use arbitrary values only for true one-offs.",
    "Write class names as complete strings; map props to class strings in objects.",
    "Extract repeated patterns into framework components, not `@apply` classes.",
    "Merge consumer `className` props with tailwind-merge (via a `cn` helper) so overrides are deterministic.",
    "Install the official Prettier plugin (`prettier-plugin-tailwindcss`) to sort classes consistently, and the editor IntelliSense extension for autocomplete and linting.",
    "Always include `focus-visible:` styles and respect `motion-reduce:` for animated components.",
  ],

  interview: [
    {
      question: "How does Tailwind keep its CSS output small?",
      answer: "It generates CSS on demand. The build scans source files as text for anything that looks like a class, parses each candidate into variants, utility and value, and emits CSS only for valid ones. Utilities are shared across the whole app, so CSS size grows with the number of distinct utilities used rather than the number of components. The consequence is that class names must appear as complete strings in source; dynamically concatenated names are never generated.",
      level: "intermediate",
    },
    {
      question: "What changed in Tailwind v4 compared with v3?",
      answer: "Configuration moved into CSS: `@import \"tailwindcss\"` replaces the three `@tailwind` directives and `@theme` replaces most of `tailwind.config.js`, with theme values exposed as CSS variables. Content paths are detected automatically (with `@source` for extras). Custom utilities and variants use `@utility` and `@custom-variant`. A new Rust-based engine makes builds much faster, Lightning CSS is built in, and it relies on modern CSS (cascade layers, `@property`, `color-mix()`, OKLCH), so it requires Safari 16.4+, Chrome 111+ and Firefox 128+.",
      level: "advanced",
    },
    {
      question: "When would you not choose Tailwind?",
      answer: "When the team has a mature component CSS system or design system in another technology, when markup is generated by a CMS that you cannot annotate with classes, when you must support browsers older than v4's baseline, or when the project prefers semantic class names (for example, a themeable library consumed by many apps). Tailwind also adds a build step, which tiny static sites may not want.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "merge-classes",
      title: "Implement a simplified cn() with conflict resolution",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`mergeClasses(...inputs)\` that combines class inputs like \`clsx\` and resolves Tailwind conflicts like \`tailwind-merge\`.

Inputs may be strings (space-separated classes), arrays (recursively), objects (\`{ className: boolean }\`, include keys whose value is truthy) or falsy values (ignored).

Conflict rules (a simplified subset): the conflict groups are \`p, px, py, m, mx, my, bg, rounded, w, h, shadow\`. A class belongs to group \`g\` if its utility part equals \`g\` or starts with \`g + "-"\`. The utility part is everything after the last \`:\`; everything up to and including the last \`:\` is the variant prefix. Two classes conflict if they have the same variant prefix and the same group. Only the **last** class of each conflict keeps its place. Classes outside the groups are kept, but exact duplicates keep only the last occurrence. Return the remaining classes joined by single spaces, in their original order.`,
      requirements: ["Flatten strings, arrays and objects; ignore falsy inputs", "Resolve conflicts per variant prefix and group", "Keep the last occurrence and original order"],
      input: `mergeClasses("px-2 py-1 bg-red-500", { "bg-blue-500": true, hidden: false }, ["px-4"])`,
      expectedOutput: `"py-1 bg-blue-500 px-4"`,
      starter: `function mergeClasses(...inputs) {
  return inputs.filter((x) => typeof x === "string").join(" ");
}
`,
      hints: [
        "First flatten everything into an array of individual class names, then deal with conflicts.",
        "Compute a key for each class: variant prefix + group, or the class itself if it is in no group.",
        "Record the last index of each key in a Map, then keep only classes whose index equals the recorded last index.",
      ],
      tests: [
        { description: "strings, objects and arrays with a conflict", call: `mergeClasses("px-2 py-1 bg-red-500", { "bg-blue-500": true, hidden: false }, ["px-4"])`, expected: "py-1 bg-blue-500 px-4" },
        { description: "variants are separate conflict scopes", call: `mergeClasses("p-2 hover:p-4 md:p-6 p-3")`, expected: "hover:p-4 md:p-6 p-3" },
        { description: "falsy values and nested arrays", call: `mergeClasses("a", null, undefined, false, 0, ["b", ["c"]])`, expected: "a b c" },
        { description: "px and p are different groups", call: `mergeClasses("p-4 px-2")`, expected: "p-4 px-2" },
        { description: "exact duplicates collapse to the last", call: `mergeClasses("card shadow card")`, expected: "shadow card", hidden: true },
        { description: "bare group name conflicts with sized variant", call: `mergeClasses("rounded rounded-lg", "shadow-sm shadow")`, expected: "rounded-lg shadow", hidden: true },
        { description: "stacked variants", call: `mergeClasses("dark:hover:bg-black", "dark:hover:bg-white hover:bg-gray-100")`, expected: "dark:hover:bg-white hover:bg-gray-100", hidden: true },
      ],
      solution: `const GROUPS = ["p", "px", "py", "m", "mx", "my", "bg", "rounded", "w", "h", "shadow"];

function flatten(input, out) {
  if (!input) return;
  if (typeof input === "string") {
    out.push(...input.split(/\\s+/).filter(Boolean));
  } else if (Array.isArray(input)) {
    for (const item of input) flatten(item, out);
  } else if (typeof input === "object") {
    for (const [key, on] of Object.entries(input)) if (on) flatten(key, out);
  }
}

function keyOf(cls) {
  const i = cls.lastIndexOf(":");
  const prefix = cls.slice(0, i + 1);
  const util = cls.slice(i + 1);
  const group = GROUPS.find((g) => util === g || util.startsWith(g + "-"));
  return group ? prefix + group : cls;
}

function mergeClasses(...inputs) {
  const list = [];
  for (const input of inputs) flatten(input, list);
  const last = new Map();
  list.forEach((cls, i) => last.set(keyOf(cls), i));
  return list.filter((cls, i) => last.get(keyOf(cls)) === i).join(" ");
}`,
      explanation: "Flattening reproduces `clsx`. The conflict key combines the variant prefix with the utility group, so `hover:p-4` and `p-3` never conflict but `p-2` and `p-3` do; ungrouped classes use themselves as the key, which also removes exact duplicates. Keeping only the last index per key implements \"later wins\" while preserving the order of survivors. The real tailwind-merge does the same with a complete map of Tailwind's groups, including refinements such as `p-4` overriding an earlier `px-2`.",
    },
    {
      kind: "self-check",
      id: "tailwind-card",
      title: "Build a responsive, dark-mode-aware card with Tailwind v4",
      difficulty: "medium",
      language: "html",
      prompt: "Write the theme block and markup for a product card: a brand colour defined in `@theme`; an image on top on mobile and on the left from `md` upwards; the title changes colour when the whole card is hovered; a dark-mode variant; a 'Notify me' email field whose error message appears only after the user enters an invalid address.",
      requirements: ["@theme with a brand colour", "Responsive layout change at md", "group-hover on the title", "dark: variants", "peer-based error message"],
      hints: ["Use `flex flex-col md:flex-row` on the card.", "Put `group` on the card and `peer` on the input; the error element must come after the input."],
      checklist: [
        "`@theme` defines `--color-brand-*` and the markup uses `bg-brand-*` / `text-brand-*` utilities",
        "The card switches from column to row with an `md:` variant (mobile-first)",
        "The card has `group` and the title uses `group-hover:`",
        "Background and text colours have `dark:` counterparts",
        "The input has `peer` and the message uses `hidden peer-user-invalid:block` (or equivalent)",
        "Interactive elements have `focus-visible:` styles",
      ],
      solution: `<!-- app.css:
@import "tailwindcss";
@theme {
  --color-brand-500: oklch(0.62 0.19 259);
  --color-brand-600: oklch(0.55 0.2 259);
}
-->

<article class="group flex flex-col overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200 md:flex-row dark:bg-slate-900 dark:ring-slate-700">
  <img src="/lamp.jpg" alt="Brass desk lamp" class="aspect-video w-full object-cover md:aspect-square md:w-48" />
  <div class="flex flex-col gap-3 p-6">
    <h3 class="text-lg font-semibold text-slate-900 group-hover:text-brand-500 dark:text-white">Brass desk lamp</h3>
    <p class="text-sm text-slate-600 dark:text-slate-300">Back in stock next month.</p>
    <form class="flex flex-col gap-1">
      <label for="email" class="text-sm font-medium dark:text-slate-200">Notify me</label>
      <input id="email" type="email" required placeholder="you@example.com"
        class="peer rounded-md border border-slate-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-slate-600 dark:bg-slate-800" />
      <p class="hidden text-sm text-red-600 peer-user-invalid:block">Please enter a valid email address.</p>
      <button class="mt-2 rounded-md bg-brand-500 px-4 py-2 font-medium text-white hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500">Notify me</button>
    </form>
  </div>
</article>`,
      explanation: "Mobile-first utilities stack the card; `md:flex-row` switches the layout at 48rem. `group` on the card exposes its hover state to the title, while `peer` on the input exposes its validity to the following sibling message; `user-invalid` waits for user interaction so the error does not show on page load. Theme colours defined once in `@theme` power both background and text utilities.",
    },
  ],

  quiz: [
    {
      id: "q-tw-import",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "What is the single line that enables Tailwind CSS v4 in your stylesheet?",
      options: ["`@tailwind utilities;`", "`@import \"tailwindcss\";`", "`@use \"tailwind\";`", "`@layer tailwind;`"],
      answer: 1,
      optionNotes: ["This is v3 syntax and no longer used in v4.", null, "This is Sass module syntax.", "This only declares a cascade layer."],
      explanation: "v4 is configured in CSS; the import brings in the theme, preflight and utilities layers.",
    },
    {
      id: "q-tw-dynamic",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`<div className={\"grid grid-cols-\" + n}>` renders as a single column. Why?",
      options: ["`grid-cols-*` requires `@apply`", "The scanner only finds complete class strings in source, so no CSS was generated", "Tailwind does not support CSS Grid", "String concatenation is not allowed in className"],
      answer: 1,
      explanation: "Detection is static text scanning. Write the full class names (for example, in a lookup object) or use an arbitrary value with a CSS variable.",
    },
    {
      id: "q-tw-theme",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Adding `--color-mint-500: oklch(0.72 0.11 178);` inside `@theme` makes utilities such as `bg-mint-500` and `text-mint-500` available and also exposes `var(--color-mint-500)` to normal CSS.",
      answer: true,
      explanation: "Theme variables both drive utility generation (by namespace) and are emitted as custom properties on `:root`.",
    },
    {
      id: "q-tw-variants",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which classes correctly express the stated intent? (Select all that apply)",
      options: [
        "`md:flex` → flex from the md breakpoint and up",
        "`group-hover:underline` on a child of an element with class `group`",
        "`peer-checked:block` on an element *before* the checkbox with class `peer`",
        "`dark:bg-slate-900` → applies when the user prefers a dark colour scheme (default config)",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "`peer-*` relies on the subsequent-sibling combinator, so the styled element must come after the peer.", null],
      explanation: "Responsive variants are min-width; group variants read an ancestor's state; peer variants read a previous sibling's state; dark defaults to prefers-color-scheme.",
    },
    {
      id: "q-tw-order",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "An element has `class=\"p-8 p-2\"`. Which padding applies?",
      options: ["2 (the last class in the attribute)", "8 (the first class)", "Whichever rule comes later in the generated stylesheet", "Neither; conflicting utilities cancel out"],
      answer: 2,
      explanation: "The order of classes in an attribute never matters in CSS. Both rules have equal specificity in the same layer, so stylesheet order decides. Avoid conflicts or resolve them with tailwind-merge.",
    },
  ],

  recap: [
    "Tailwind composes single-purpose utilities in markup and generates CSS only for classes it finds.",
    "v4 is configured in CSS: `@import \"tailwindcss\"`, `@theme`, `@utility`, `@custom-variant`, `@source`.",
    "Variants (hover:, md:, dark:, group-*, peer-*, data-*, aria-*) prefix utilities with conditions and can be stacked.",
    "Arbitrary values (`w-[37rem]`, `bg-(--brand)`) are escape hatches; recurring values belong in `@theme`.",
    "Class names must be complete strings in source; use lookup objects for variants.",
    "Use clsx + tailwind-merge (a `cn` helper) to compose and override classes in components.",
  ],

  flashcards: [
    { id: "fc-tw-theme", kind: "syntax", front: "Add a brand colour to Tailwind v4?", back: "`@theme { --color-brand-500: oklch(…); }` → `bg-brand-500`, `text-brand-500`…" },
    { id: "fc-tw-detect", kind: "concept", front: "How does Tailwind know which classes to generate?", back: "It scans project files as text for candidate class names (respecting .gitignore); add paths with `@source`." },
    { id: "fc-tw-merge", kind: "definition", front: "What does tailwind-merge do?", back: "Removes conflicting Tailwind classes so the last one passed wins (`px-4` + `px-6` → `px-6`)." },
    { id: "fc-tw-dark", kind: "syntax", front: "Class-based dark mode in v4?", back: "`@custom-variant dark (&:where(.dark, .dark *));`" },
    { id: "fc-tw-dynamic", kind: "mistake", front: "Why does `bg-${color}-500` not work?", back: "The scanner cannot evaluate code; write complete class strings." },
  ],

  references: [
    { label: "Tailwind CSS: Installation", url: "https://tailwindcss.com/docs/installation" },
    { label: "Tailwind CSS: Theme variables", url: "https://tailwindcss.com/docs/theme" },
    { label: "Tailwind CSS: Hover, focus and other states", url: "https://tailwindcss.com/docs/hover-focus-and-other-states" },
    { label: "Tailwind CSS: Detecting classes in source files", url: "https://tailwindcss.com/docs/detecting-classes-in-source-files" },
    { label: "Tailwind CSS: Upgrade guide (v3 → v4)", url: "https://tailwindcss.com/docs/upgrade-guide" },
  ],
};

export default lesson;
