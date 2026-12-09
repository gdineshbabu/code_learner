import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "custom-properties",
  title: "Custom Properties (CSS Variables) and Theming",
  level: "intermediate",
  minutes: 40,
  summary: "Declare and use CSS custom properties, understand their scoping, inheritance and invalid-at-computed-value-time behaviour, register typed properties with @property, and build themes and dark mode on top of them.",
  objectives: [
    "Declare custom properties, read them with var() and provide fallbacks",
    "Use scoping and inheritance to create component-level APIs and theme overrides",
    "Explain invalid-at-computed-value-time and the guaranteed-invalid value",
    "Register typed, animatable properties with @property and drive themes and dark mode from tokens",
  ],
  keyConcepts: ["--custom-property", "var(--x, fallback)", "Scoping and inheritance", "Invalid at computed-value time", "Guaranteed-invalid value", "@property (syntax, inherits, initial-value)", "Design tokens", "Theming / dark mode", "setProperty / getPropertyValue"],

  what: `A **custom property** is a property whose name starts with two dashes (\`--brand\`, \`--space-4\`). You declare it like any other property and read it anywhere with the **\`var()\`** function: \`color: var(--brand)\`. Because they are commonly used to store reusable values, they are often called **CSS variables**, but they are real properties: they take part in the cascade, they **inherit**, and they can be changed per element, per media query, or from JavaScript at run time.

By default a custom property is **untyped**: the browser stores its value as a sequence of tokens and only checks it when it is substituted into a real property. **\`@property\`** lets you register a property with a type, an initial value and inheritance behaviour.`,

  why: `Before custom properties, reusing a colour or spacing value meant a preprocessor variable (Sass \`$brand\`), which is replaced at build time and cannot change in the browser. Custom properties are **live**: changing \`--brand\` on \`:root\` re-themes the whole page instantly, overriding it on \`.card\` re-themes only that subtree, and a media query or \`:hover\` can change it.

That makes them the foundation of **design tokens**, **dark mode**, user-customisable themes, component APIs (\`<Button style="--btn-bg: …">\`), and a clean bridge between JavaScript and CSS (set \`--progress\` from JS, let CSS draw it). Tailwind CSS v4, Open Props, shadcn/ui and most design systems expose their tokens this way.`,

  how: `Custom properties go through the normal cascade and inheritance to get a **computed value** for each element (an inherited token list). Then, for each ordinary property whose value contains \`var()\`, the browser **substitutes** the computed value of the custom property at **computed-value time**, and only then parses the result against that property's grammar.

If the custom property has no value (the **guaranteed-invalid value**) and no fallback is given, or the substituted result does not parse, the declaration becomes **invalid at computed-value time**: the property behaves as \`unset\` (inherits if it is inherited, otherwise its initial value). It does **not** fall back to an earlier declaration in the cascade, because the cascade has already been decided.`,

  subtopics: [
    {
      title: "Declaring and using: var() and fallbacks",
      body: `Names are **case-sensitive** (\`--Brand\` and \`--brand\` differ). Values can be almost any token sequence: lengths, colours, numbers, strings, even partial values such as \`10px 20px\`. Declare global tokens on \`:root\` (the \`html\` element, with the specificity of a class).

\`var(--name, fallback)\` uses the fallback when \`--name\` has no value. Everything after the first comma is the fallback, so \`var(--font, Inter, sans-serif)\` correctly falls back to the whole list. Fallbacks can nest: \`var(--btn-bg, var(--brand, blue))\`.

You cannot use a custom property as a property **name** or a selector, and \`var()\` cannot build a unit by concatenation: \`var(--n)px\` is two tokens; use \`calc(var(--n) * 1px)\` instead.`,
      code: {
        language: "css",
        code: `:root {
  --brand: oklch(0.55 0.2 265);
  --radius: 0.5rem;
  --space: 4;               /* a unitless number */
}
.btn {
  background: var(--btn-bg, var(--brand));
  border-radius: var(--radius);
  padding: calc(var(--space) * 1px) calc(var(--space) * 3px);
}`,
      },
    },
    {
      title: "Scoping and inheritance",
      body: `Custom properties inherit by default, so a value set on an element is visible to its whole subtree, and the **nearest** ancestor's declaration wins. This is the basis for:

- **Theme scopes**: \`.theme-dark { --surface: #0f172a; }\` changes everything inside.
- **Component APIs**: the component reads \`var(--card-padding, 1rem)\`; consumers set \`--card-padding\` on the element or a wrapper without touching internal selectors.
- **Contextual overrides**: inside \`.sidebar\`, \`--space\` can be smaller.

A common gotcha: if \`:root\` defines \`--size: 1rem; --gap: calc(var(--size) * 2);\`, then \`--gap\` is computed **on :root** (as 2rem) and inherited; redefining \`--size\` on a child does not change \`--gap\` there. Define derived tokens where the override happens (or on \`*\` with care).`,
      code: {
        language: "css",
        code: `.card {
  padding: var(--card-padding, 1.5rem);
  background: var(--card-bg, var(--surface));
}
.sidebar { --card-padding: 0.75rem; }  /* every card in the sidebar is compact */
.card.featured { --card-bg: var(--brand-soft); }`,
      },
    },
    {
      title: "Invalid at computed-value time",
      body: `Because substitution happens after the cascade, an invalid result cannot fall back to an earlier, valid declaration:

\`p { color: red; color: var(--size); }\` with \`--size: 16px\` gives \`color: unset\` → inherited colour, **not** red. Contrast this with a parse-time error such as \`color: 16px\`, which is dropped so \`red\` wins.

Two consequences: always provide sensible fallbacks or registered types, and remember that \`@supports\` and the "duplicate declaration fallback" pattern do not protect against bad variable values. Registering the property with \`@property\` changes this: a value that does not match the registered \`syntax\` is rejected and the **initial-value** is used instead.`,
      code: {
        language: "css",
        code: `:root { --size: 16px; }
p {
  color: red;
  color: var(--size);   /* valid at parse time, invalid at computed-value time */
}                       /* → behaves as color: unset (inherited), not red */`,
      },
    },
    {
      title: "@property: typed, animatable custom properties",
      body: `\`@property\` registers a custom property with three descriptors: \`syntax\` (\`"<color>"\`, \`"<length>"\`, \`"<number>"\`, \`"<percentage>"\`, \`"<angle>"\`, \`"<length-percentage>"\`, \`"*"\`, or combinations like \`"<length> | auto"\`), \`inherits\` (true/false) and \`initial-value\` (required unless syntax is \`"*"\`).

Benefits: the browser knows the type, so the property can be **transitioned and animated** (unregistered properties flip discretely); invalid values fall back to the initial value; and \`inherits: false\` stops tokens leaking into nested components and is cheaper for the engine. Supported in all evergreen browsers (Firefox since 128). The JavaScript equivalent is \`CSS.registerProperty()\`.`,
      code: {
        language: "css",
        code: `@property --angle {
  syntax: "<angle>";
  inherits: false;
  initial-value: 0deg;
}
.spinner-border {
  background: conic-gradient(from var(--angle), #6366f1, #ec4899, #6366f1);
  animation: spin 2s linear infinite;
}
@keyframes spin { to { --angle: 360deg; } }  /* animates smoothly because the type is known */`,
      },
    },
    {
      title: "Theming, dark mode and JavaScript",
      body: `A robust theme has two layers of tokens: **primitive** tokens (\`--blue-600\`) and **semantic** tokens (\`--color-surface\`, \`--color-text\`, \`--color-accent\`) that components use. Dark mode swaps only the semantic layer:

- automatically with \`@media (prefers-color-scheme: dark)\` or \`light-dark()\` (previous lesson);
- by user choice with a \`data-theme\` attribute on \`<html>\`, stored in \`localStorage\` and applied by a small inline script before first paint to avoid a flash.

From JavaScript, \`element.style.setProperty("--progress", "40%")\` sets a value inline, and \`getComputedStyle(element).getPropertyValue("--brand")\` reads the computed token string. This is how scroll position, pointer coordinates or slider values flow into CSS without rewriting style rules.`,
      code: {
        language: "css",
        code: `:root {
  --color-surface: #ffffff;
  --color-text: #0f172a;
  --color-accent: oklch(0.55 0.2 265);
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --color-surface: oklch(0.18 0.02 265);
    --color-text: oklch(0.94 0.01 265);
    --color-accent: oklch(0.72 0.16 265);
  }
}
:root[data-theme="dark"] {
  --color-surface: oklch(0.18 0.02 265);
  --color-text: oklch(0.94 0.01 265);
  --color-accent: oklch(0.72 0.16 265);
}
body { background: var(--color-surface); color: var(--color-text); }`,
      },
    },
  ],

  syntax: {
    body: "Declaring, reading, registering and scoping custom properties:",
    code: {
      language: "css",
      code: `:root { --brand: teal; --gap: 1rem; }          /* declare (global scope) */
.card { gap: var(--gap); }                      /* read */
.card { color: var(--accent, var(--brand)); }   /* nested fallback */
.compact { --gap: 0.5rem; }                     /* override for a subtree */
.bar { inline-size: calc(var(--value) * 1%); }  /* number → percentage */

@property --value {                             /* register a typed property */
  syntax: "<number>";
  inherits: false;
  initial-value: 0;
}`,
    },
  },

  examples: [
    {
      id: "var-inheritance",
      title: "Which value does an element see?",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Custom properties inherit: each element sees the nearest ancestor's value
const declared = {
  html:   { "--brand": "teal", "--space": "8px" },
  card:   { "--brand": "crimson" },
  button: {},
};
const ancestry = ["button", "card", "html"]; // element first, root last

function lookup(name) {
  for (const el of ancestry) {
    if (declared[el][name] !== undefined) return declared[el][name] + " (from " + el + ")";
  }
  return "guaranteed-invalid (no value anywhere)";
}
for (const name of ["--brand", "--space", "--radius"]) {
  console.log("button sees", name, "=", lookup(name));
}`,
      expectedOutput: `button sees --brand = crimson (from card)
button sees --space = 8px (from html)
button sees --radius = guaranteed-invalid (no value anywhere)`,
      explanation: "A button inside `.card` gets `--brand` from the card (nearest ancestor), `--space` from the root, and `--radius` from nowhere. Using `var(--radius)` without a fallback would make that declaration invalid at computed-value time.",
    },
    {
      id: "iacvt",
      title: "Invalid at computed-value time vs parse-time errors",
      level: "intermediate",
      language: "css",
      code: `:root { --size: 16px; }
.parent { color: navy; }

.a { color: red; color: 16px; }          /* parse error: 2nd declaration dropped → red   */
.b { color: red; color: var(--size); }   /* IACVT: behaves as unset → navy (inherited)  */
.c { color: red; color: var(--nope); }   /* no value, no fallback: IACVT → navy          */
.d { color: var(--nope, crimson); }      /* fallback used → crimson                      */
.e { margin: var(--nope); }              /* non-inherited property: unset → initial 0    */`,
      explanation: "For `.a` the parser can reject `16px` immediately, so the earlier `red` remains the winning declaration. For `.b` and `.c`, the parser cannot know what `var()` will produce, so the declaration wins the cascade and fails later; at that point the only option is `unset`.",
    },
    {
      id: "property-animate",
      title: "Animating a gradient with @property",
      level: "advanced",
      language: "css",
      code: `@property --stop {
  syntax: "<percentage>";
  inherits: false;
  initial-value: 0%;
}
.progress {
  --stop: 0%;
  block-size: 0.5rem;
  border-radius: 999px;
  background: linear-gradient(90deg, #22c55e var(--stop), #e2e8f0 0);
  transition: --stop 400ms ease-out;
}
.progress[data-value="75"] { --stop: 75%; }`,
      explanation: "Gradients themselves cannot be transitioned, but a registered `<percentage>` property can, and the gradient re-renders with each intermediate value. Without `@property`, `--stop` would jump from 0% to 75% instantly. In JavaScript you could instead call `bar.style.setProperty('--stop', value + '%')`.",
    },
    {
      id: "theme-switcher",
      title: "Real-world: a themable component with a JavaScript toggle",
      level: "real-world",
      language: "html",
      code: `<html data-theme="light">
<head>
  <script>
    // Runs before first paint: no flash of the wrong theme
    const saved = localStorage.getItem("theme");
    const dark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  </script>
  <style>
    :root { color-scheme: light; --surface: #fff; --text: #0f172a; --accent: oklch(0.55 0.2 265); }
    :root[data-theme="dark"] { color-scheme: dark; --surface: oklch(0.18 0.02 265); --text: oklch(0.94 0.01 265); --accent: oklch(0.72 0.16 265); }
    body { background: var(--surface); color: var(--text); }
    .btn { background: var(--btn-bg, var(--accent)); color: var(--btn-fg, white); padding: 0.5rem 1rem; }
    .btn.ghost { --btn-bg: transparent; --btn-fg: var(--accent); }
  </style>
</head>
<body>
  <button class="btn" id="toggle">Toggle theme</button>
  <script>
    toggle.onclick = () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      localStorage.setItem("theme", next);
    };
  </script>
</body>
</html>`,
      explanation: "Semantic tokens are swapped by one attribute; components never mention light or dark. `color-scheme` follows the theme so form controls and scrollbars match. The ghost button is a variant built purely by overriding the component's own custom properties.",
    },
  ],

  internals: `### Storage and substitution

Unregistered custom properties are stored as **token streams**, not typed values. Their computed value is the specified token list with nested \`var()\` references substituted (cycles such as \`--a: var(--b); --b: var(--a)\` make both guaranteed-invalid). Then, during style computation for each element, any normal property that contains \`var()\` is re-parsed after substitution; engines cache these results per unique input to keep this fast.

### Inheritance cost

Because custom properties inherit by default, an element's computed style carries every inherited custom property. Changing a token on \`:root\` invalidates style for the entire document, which is fine for an occasional theme switch but expensive if you update a root-level property every animation frame. Set frequently changing variables on the smallest element that needs them, and register them with \`inherits: false\` so the engine can skip propagation.

### Registered properties

\`@property\` gives the property a type, so its computed value is a real typed value (a length in px, a colour) rather than tokens. That enables interpolation for transitions and animations, early validation, and an initial value. Registration is global for the document; if the same name is registered twice, the last \`@property\` rule wins (a JavaScript \`CSS.registerProperty()\` call takes precedence over \`@property\`).`,

  mistakes: [
    {
      title: "Concatenating units onto a variable",
      explanation: "`var()` substitutes tokens; `var(--n)px` becomes the number followed by a separate `px` token, which is invalid.",
      wrong: { language: "css", code: `:root { --n: 12; }\n.box { padding: var(--n)px; }` },
      right: { language: "css", code: `:root { --n: 12; }\n.box { padding: calc(var(--n) * 1px); }` },
    },
    {
      title: "Expecting an earlier declaration as a fallback",
      explanation: "An invalid substituted value is not a parse error; the property becomes `unset`. Use the `var()` fallback argument instead.",
      wrong: { language: "css", code: `.title { color: black; color: var(--title-color); } /* if unset → inherited, not black */` },
      right: { language: "css", code: `.title { color: var(--title-color, black); }` },
    },
    {
      title: "Overriding a base token but not the derived one",
      explanation: "Derived tokens are computed where they are declared and inherited as results.",
      wrong: { language: "css", code: `:root { --unit: 8px; --gap: calc(var(--unit) * 2); }\n.dense { --unit: 4px; } /* --gap is still 16px here */` },
      right: { language: "css", code: `:root, .dense { --gap: calc(var(--unit) * 2); }\n:root { --unit: 8px; }\n.dense { --unit: 4px; }  /* --gap recomputed: 8px */` },
    },
    {
      title: "Transitioning an unregistered custom property",
      explanation: "Without a type the browser cannot interpolate, so the value flips discretely at the end (or start) of the transition.",
      wrong: { language: "css", code: `.bar { --w: 0%; transition: --w 300ms; inline-size: var(--w); }` },
      right: { language: "css", code: `@property --w { syntax: "<percentage>"; inherits: false; initial-value: 0%; }\n.bar { --w: 0%; transition: --w 300ms; inline-size: var(--w); }` },
    },
  ],

  bestPractices: [
    "Use semantic token names (`--color-text`, `--space-3`) in components; keep raw palette values as primitives.",
    "Give every component-level `var()` a sensible fallback so components work without configuration.",
    "Register properties you animate or want type-checked with `@property`, and use `inherits: false` for component-local ones.",
    "Avoid updating root-level custom properties every frame; scope them to the element that needs them.",
    "Swap themes by changing tokens on one attribute or class, and set `color-scheme` alongside.",
    "Never assemble units by concatenation; multiply by 1 unit inside `calc()`.",
  ],

  interview: [
    {
      question: "How are CSS custom properties different from Sass variables?",
      answer: "Sass variables are compile-time: they are replaced by values in the output CSS and cannot change at run time or per element. Custom properties are real properties: they cascade, inherit through the DOM, can be overridden in media queries, by state selectors or by JavaScript, and changes take effect live. Sass variables are still useful for build-time values such as breakpoints in media queries, where `var()` is not allowed.",
      level: "beginner",
    },
    {
      question: "What does 'invalid at computed-value time' mean?",
      answer: "A declaration containing `var()` cannot be fully validated at parse time, so it wins the cascade normally. If, after substitution, the value is missing (and there is no fallback) or does not match the property's grammar, it is too late to fall back to another declaration, so the property behaves as `unset`: inherited properties inherit, others take their initial value.",
      level: "advanced",
    },
    {
      question: "What does @property add to a custom property?",
      answer: "A type (`syntax`), an `initial-value` and control over inheritance (`inherits`). Typed properties can be smoothly transitioned and animated, invalid values fall back to the initial value instead of making declarations invalid, and non-inheriting registered properties are cheaper and do not leak into descendants.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-var",
      title: "Implement var() substitution",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`resolveVar(value, vars)\`. \`value\` is a CSS value string that may contain \`var(--name)\` or \`var(--name, fallback)\` (fallbacks may contain parentheses and nested \`var()\`). \`vars\` maps custom property names to their raw values, which may themselves contain \`var()\`.

Return the fully substituted string. If any \`var()\` refers to a missing property and has no fallback, return \`null\` (the guaranteed-invalid value makes the whole declaration invalid). Trim the name and the fallback; keep everything outside \`var()\` unchanged.`,
      requirements: ["Match balanced parentheses", "Split name and fallback at the first comma", "Resolve recursively, including values from `vars`", "Return null when unresolved"],
      input: `resolveVar("1px solid var(--c)", { "--c": "var(--brand)", "--brand": "teal" })`,
      expectedOutput: `"1px solid teal"`,
      starter: `function resolveVar(value, vars) {
  return value.replace(/var\\((--[\\w-]+)\\)/g, (_, name) => vars[name]);
}
`,
      hints: [
        "Scan the string; when you see `var(`, walk forward counting parentheses until depth returns to 0.",
        "Inside, `indexOf(\",\")` gives the split between name and fallback; the fallback may contain more commas.",
        "Call resolveVar recursively on the substituted value (from vars or the fallback) and propagate null.",
      ],
      tests: [
        { description: "simple substitution", call: `resolveVar("var(--gap)", { "--gap": "1rem" })`, expected: "1rem" },
        { description: "fallback when missing", call: `resolveVar("var(--missing, 8px)", {})`, expected: "8px" },
        { description: "missing without fallback is invalid", call: `resolveVar("var(--missing)", {})`, expected: null },
        { description: "inside calc()", call: `resolveVar("calc(var(--n) * 2px)", { "--n": "4" })`, expected: "calc(4 * 2px)" },
        { description: "nested fallback", call: `resolveVar("var(--a, var(--b, red))", { "--b": "blue" })`, expected: "blue", hidden: true },
        { description: "variable referencing another variable", call: `resolveVar("1px solid var(--c)", { "--c": "var(--brand)", "--brand": "teal" })`, expected: "1px solid teal", hidden: true },
        { description: "fallback with parentheses", call: `resolveVar("var(--x, rgb(0 0 0 / 50%))", {})`, expected: "rgb(0 0 0 / 50%)", hidden: true },
        { description: "one missing reference invalidates the whole value", call: `resolveVar("var(--a) var(--b)", { "--a": "1px" })`, expected: null, hidden: true },
      ],
      solution: `function resolveVar(value, vars) {
  let out = "";
  let i = 0;
  while (i < value.length) {
    if (value.startsWith("var(", i)) {
      let depth = 1;
      let j = i + 4;
      while (depth > 0) {
        if (value[j] === "(") depth++;
        else if (value[j] === ")") depth--;
        j++;
      }
      const inner = value.slice(i + 4, j - 1);
      const comma = inner.indexOf(",");
      const name = (comma === -1 ? inner : inner.slice(0, comma)).trim();
      let sub;
      if (vars[name] !== undefined) sub = resolveVar(vars[name], vars);
      else if (comma !== -1) sub = resolveVar(inner.slice(comma + 1).trim(), vars);
      else sub = null;
      if (sub === null) return null;
      out += sub;
      i = j;
    } else {
      out += value[i++];
    }
  }
  return out;
}`,
      explanation: "This is a simplified version of the engine's substitution step. Balanced-parenthesis scanning is needed because fallbacks can contain functions. Substitution is recursive because custom property values can reference other custom properties, and a single unresolved reference makes the entire value guaranteed-invalid, which is what produces invalid-at-computed-value-time behaviour.",
    },
    {
      kind: "self-check",
      id: "token-system",
      title: "Design a token-driven component with theme support",
      difficulty: "medium",
      language: "css",
      prompt: "Create a token layer (primitives and semantic tokens), light and dark themes switchable both automatically and by a `data-theme` attribute, and a `.alert` component whose padding, radius, background and text colour are configurable through its own custom properties with fallbacks. Add an `.alert--compact` variant without writing any new selectors inside the component. Register one property so the alert's accent stripe width animates on hover.",
      requirements: ["Primitive and semantic tokens", "prefers-color-scheme plus data-theme override", "Component-level custom properties with fallbacks", "@property for an animated value"],
      hints: ["Variants only need to set `--alert-*` properties.", "`@property --stripe { syntax: \"<length>\"; inherits: false; initial-value: 4px; }`"],
      checklist: [
        "Primitives (e.g. `--blue-600`) are separate from semantic tokens (e.g. `--color-accent`)",
        "Dark values apply under `prefers-color-scheme: dark` unless `data-theme=\"light\"`, and under `data-theme=\"dark\"`",
        "`.alert` reads `var(--alert-padding, …)`, `var(--alert-radius, …)` etc. with fallbacks to semantic tokens",
        "`.alert--compact` only sets custom properties",
        "A registered property is transitioned on hover and actually animates",
      ],
      solution: `@property --stripe { syntax: "<length>"; inherits: false; initial-value: 4px; }

:root {
  --blue-600: oklch(0.55 0.2 265);
  --blue-300: oklch(0.78 0.11 265);
  --slate-50: oklch(0.98 0.005 265);
  --slate-900: oklch(0.2 0.02 265);

  --color-surface: var(--slate-50);
  --color-text: var(--slate-900);
  --color-accent: var(--blue-600);
  --radius-md: 0.5rem;
  --space-4: 1rem;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --color-surface: var(--slate-900);
    --color-text: var(--slate-50);
    --color-accent: var(--blue-300);
  }
}
:root[data-theme="dark"] {
  --color-surface: var(--slate-900);
  --color-text: var(--slate-50);
  --color-accent: var(--blue-300);
}

.alert {
  --stripe: 4px;
  padding: var(--alert-padding, var(--space-4));
  border-radius: var(--alert-radius, var(--radius-md));
  background: var(--alert-bg, color-mix(in oklch, var(--color-accent) 12%, var(--color-surface)));
  color: var(--alert-fg, var(--color-text));
  box-shadow: inset var(--stripe) 0 0 var(--color-accent);
  transition: --stripe 200ms ease;
}
.alert:hover { --stripe: 10px; }
.alert--compact { --alert-padding: 0.5rem 0.75rem; --alert-radius: 0.25rem; }`,
      explanation: "Components depend only on semantic tokens and their own `--alert-*` hooks, so themes and variants never touch component internals. The theme logic is in one place, and `@property` gives `--stripe` a type so the inset shadow width interpolates smoothly.",
    },
  ],

  quiz: [
    {
      id: "q-iacvt",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "Given `.parent { color: navy }` and `:root { --size: 16px }`, what colour is the text of a `.child` inside `.parent` with `.child { color: red; color: var(--size); }`?",
      options: ["red", "navy", "black (canvastext)", "16px is coerced to a colour"],
      answer: 1,
      optionNotes: ["The red declaration already lost the cascade; it is not a fallback.", null, "That would be the initial value, but color is inherited, so unset means inherit.", "There is no such coercion."],
      explanation: "The `var()` declaration wins the cascade, then is invalid at computed-value time, so `color` behaves as `unset`, which for an inherited property means it inherits navy.",
    },
    {
      id: "q-units",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "`--gap: 12;` and `gap: var(--gap)px;` produces no gap. What is the fix?",
      options: ["`gap: var(--gap + px)`", "`gap: calc(var(--gap) * 1px)`", "`gap: var(--gap)\"px\"`", "`gap: px(var(--gap))`"],
      answer: 1,
      explanation: "Substitution is token-based, so units must be applied with arithmetic in `calc()`.",
    },
    {
      id: "q-inherit",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Unregistered custom properties inherit by default.",
      answer: true,
      explanation: "They behave like inherited properties; `@property` with `inherits: false` changes that.",
    },
    {
      id: "q-property",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are effects of registering `--x` with `@property { syntax: \"<length>\"; inherits: false; initial-value: 0px; }`? (Select all that apply)",
      options: ["`--x` can be smoothly transitioned", "Descendants no longer inherit `--x`", "Invalid values fall back to `0px`", "`--x` can be used as a selector"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Custom properties are never selectors."],
      explanation: "A registered type enables interpolation and validation; `inherits: false` stops inheritance.",
    },
    {
      id: "q-fallback",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete so that `--btn-bg` falls back to `--brand`: `background: var(--btn-bg, ___);`",
      accepted: ["var(--brand)"],
      explanation: "Fallbacks can themselves be `var()` references.",
    },
  ],

  recap: [
    "Custom properties (`--name`) cascade and inherit; read them with `var(--name, fallback)`.",
    "Override tokens on a subtree to theme it; components expose their own `--component-*` hooks with fallbacks.",
    "A bad or missing substituted value makes the declaration invalid at computed-value time: the property becomes `unset`.",
    "@property adds a type, initial value and inheritance control, enabling animation and validation.",
    "Themes and dark mode swap semantic tokens; JS reads and writes them with getPropertyValue/setProperty.",
  ],

  flashcards: [
    { id: "fc-var", kind: "syntax", front: "Read --gap with a 1rem fallback", back: "`var(--gap, 1rem)`" },
    { id: "fc-iacvt", kind: "definition", front: "Invalid at computed-value time", back: "A var()-containing value that fails after substitution; the property behaves as `unset`." },
    { id: "fc-units", kind: "mistake", front: "`var(--n)px` does not work. Fix?", back: "`calc(var(--n) * 1px)`" },
    { id: "fc-property", kind: "concept", front: "Why register a property with @property?", back: "To give it a type (animatable, validated), an initial value and control over inheritance." },
    { id: "fc-js", kind: "syntax", front: "Set --progress from JavaScript", back: "`el.style.setProperty(\"--progress\", \"40%\")`" },
  ],

  references: [
    { label: "MDN: Using CSS custom properties", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/Using_CSS_custom_properties" },
    { label: "MDN: var()", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/var" },
    { label: "MDN: @property", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/@property" },
    { label: "W3C: CSS Custom Properties for Cascading Variables Level 1", url: "https://www.w3.org/TR/css-variables-1/" },
  ],
};

export default lesson;
