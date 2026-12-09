import type { Lesson } from "@/types/content";

const buildTooling: Lesson = {
  slug: "build-tooling",
  title: "Build Tooling: Bundlers, Vite, Babel, ESLint, Prettier and Source Maps",
  level: "intermediate",
  minutes: 45,
  summary: "Understand the modern JavaScript toolchain: what bundlers and Vite do, how Babel transpiles, how ESLint and Prettier keep code correct and consistent, and how source maps connect shipped code back to your source.",
  objectives: [
    "Explain what a bundler does: dependency graph, transforms, tree shaking, code splitting, minification",
    "Describe how Vite differs between development (native ESM) and production (bundled) builds",
    "Explain what Babel does and when you still need it",
    "Configure ESLint (flat config) and Prettier and explain the different jobs they do",
    "Explain how source maps work and configure them safely for production",
  ],
  keyConcepts: ["Bundler", "Dependency graph", "Tree shaking", "Code splitting", "Minification", "Vite dev server", "HMR", "Transpilation", "Babel plugins/presets", "Linting", "Formatting", "Source maps", "VLQ mappings"],

  what: `The **toolchain** is the set of programs that turns the code you write into the code users download and keeps that code healthy:

- A **bundler** (Vite/Rollup, webpack, esbuild, Rspack, Parcel) starts at entry files, follows \`import\`s to build a dependency graph, transforms each module, and emits a small number of optimised files (bundles/chunks).
- **Vite** is a build tool: a fast dev server using native ES modules plus a production bundler (Rollup today; Rolldown, a Rust port, is replacing it).
- **Babel** is a **transpiler**: it parses JavaScript (and JSX/TypeScript) into an AST, transforms it with plugins, and prints JavaScript that older environments understand.
- **ESLint** is a **linter**: it statically analyses code to find bugs and enforce conventions.
- **Prettier** is a **formatter**: it reprints code in one consistent style.
- **Source maps** are JSON files that map positions in generated code back to the original source, so stack traces and debuggers show your real code.`,

  why: `Browsers download every byte you ship over a network, then parse and execute it on devices that may be slow. Shipping 400 unbundled source files with comments, dev-only code and unused exports would be slow; shipping minified code without source maps would make production errors impossible to debug.

- Bundlers reduce request count, remove dead code, split rarely used code into lazy chunks, and add content hashes for long-term caching.
- Transpilers let you write modern syntax, JSX and TypeScript while supporting your target browsers.
- Linters catch real bugs before runtime: unused variables, missing \`await\`, accidental globals, unreachable code, rules-of-hooks violations.
- Formatters end style debates and make diffs smaller and reviews faster.

These tools run in every professional JavaScript project and in CI, so you need to configure and debug them.`,

  how: `A production build with a typical bundler:

1. **Resolve** entry points and every import specifier to files (Node resolution, aliases, \`package.json\` \`exports\`).
2. **Load and transform** each module through plugins: TypeScript/JSX stripping (esbuild, SWC or Babel), CSS processing, asset handling (images → hashed files).
3. **Build the module graph** and analyse which exports are actually used.
4. **Tree shake**: drop unused exports and side-effect-free modules (relies on static ESM and the \`"sideEffects"\` field in package.json).
5. **Chunk**: put each entry and each dynamic \`import()\` target into chunks; extract shared code into common chunks.
6. **Optimise**: minify (rename locals, remove whitespace, constant-fold), and emit files with content hashes (\`index-3f9a1c.js\`).
7. **Emit source maps** that map every generated position back to the original file, line and column.

In development Vite skips most of this: the browser requests modules directly as native ESM, and Vite transforms each file on demand, so startup is nearly instant regardless of app size. Dependencies in \`node_modules\` are **pre-bundled** once with esbuild to avoid hundreds of tiny requests. **Hot Module Replacement (HMR)** swaps an edited module in the running page without a full reload.`,

  subtopics: [
    {
      title: "Bundlers: graph, tree shaking, code splitting",
      body: `A bundler's input is a graph, its output is a set of **chunks**. Three optimisations matter most:

- **Tree shaking** removes exports that nothing imports. It only works on ES modules (static structure) and only if the module has no side effects that must be kept; mark packages \`"sideEffects": false\` when safe.
- **Code splitting** puts dynamically imported modules (\`import("./Chart.js")\`) and, with frameworks, each route into separate chunks downloaded on demand.
- **Hashing and caching**: file names include a hash of their content, so they can be cached for a year (\`Cache-Control: immutable\`); a change produces a new name.

Popular choices: **Vite** (apps and libraries), **webpack** (large legacy configs, Module Federation), **esbuild** (very fast, used under the hood by many tools), **Rspack** (webpack-compatible, written in Rust), **Rollup** (libraries).`,
    },
    {
      title: "Vite in development and production",
      body: `- \`npm create vite@latest\` scaffolds a project; \`vite\` starts the dev server; \`vite build\` creates \`dist/\`; \`vite preview\` serves the build locally.
- **Dev:** native ESM, on-demand transforms, dependency pre-bundling, HMR over WebSocket. TypeScript is only *stripped* (fast); run \`tsc --noEmit\` separately for type checking.
- **Prod:** a full bundle with tree shaking, code splitting, CSS extraction, asset hashing and minification.
- **Env variables:** only variables prefixed with \`VITE_\` are exposed to client code via \`import.meta.env\`, which prevents leaking server secrets into the bundle.`,
    },
    {
      title: "Babel and transpilation",
      body: `Babel parses source to an AST, runs **plugins** (each transforms one feature, e.g. optional chaining) grouped in **presets** (\`@babel/preset-env\`, \`@babel/preset-react\`, \`@babel/preset-typescript\`), and generates code. \`preset-env\` uses your **browserslist** targets to include only the transforms your browsers need.

Transpiling **syntax** is different from **polyfilling APIs**: Babel can rewrite \`a ?? b\`, but cannot make \`Array.prototype.findLast\` exist; that requires a polyfill (core-js) injected via \`useBuiltIns: "usage"\`.

Today many projects use faster Rust/Go tools (SWC, esbuild, Oxc) for the same job. Babel remains common for custom transforms, React Compiler, and older setups.`,
    },
    {
      title: "ESLint and Prettier: different jobs",
      body: `| | ESLint | Prettier |
|---|---|---|
| Job | find problems (bugs, risky patterns, conventions) | format code consistently |
| Configurable | many rules, plugins | very few options, on purpose |
| Can fix | some rules (\`--fix\`) | everything it touches |
| Example | \`no-unused-vars\`, \`eqeqeq\`, \`react-hooks/rules-of-hooks\` | quotes, semicolons, line width, indentation |

Since ESLint 9 the default is **flat config** (\`eslint.config.js\` exporting an array). Let Prettier own formatting and turn off ESLint's stylistic rules with \`eslint-config-prettier\` so the tools never fight. Run both in the editor on save, in a pre-commit hook (lint-staged) and in CI (\`eslint .\` and \`prettier --check .\`).`,
    },
    {
      title: "Source maps",
      body: `A source map (\`app.js.map\`) contains \`sources\` (original file names), optionally \`sourcesContent\`, \`names\`, and \`mappings\`: a compact string of **Base64 VLQ** segments, \`;\` per generated line and \`,\` per segment. Each segment encodes *relative* deltas: generated column, source index, original line, original column and optionally a name index.

The generated file ends with \`//# sourceMappingURL=app.js.map\`, which DevTools follows to show original code. In production you can:

- publish maps publicly (easy debugging, exposes source),
- generate **hidden** maps (no URL comment) and upload them privately to an error tracker such as Sentry, which symbolicates stack traces server-side,
- or not generate them (hardest to debug).

Node.js can apply source maps to stack traces with \`--enable-source-maps\`.`,
    },
  ],

  syntax: {
    body: "A minimal modern setup: Vite config, ESLint flat config and Prettier config.",
    code: {
      language: "javascript",
      filename: "vite.config.js / eslint.config.js",
      code: `// vite.config.js
import { defineConfig } from "vite";
export default defineConfig({
  build: {
    target: "es2022",
    sourcemap: "hidden",           // generate maps without the URL comment
  },
});

// eslint.config.js (ESLint 9 flat config)
import js from "@eslint/js";
import globals from "globals";
import prettier from "eslint-config-prettier";
export default [
  js.configs.recommended,
  {
    languageOptions: { globals: globals.browser },
    rules: { eqeqeq: "error", "no-console": ["warn", { allow: ["warn", "error"] }] },
  },
  prettier,                         // turn off rules that conflict with Prettier
];

// .prettierrc.json
// { "singleQuote": false, "printWidth": 100, "trailingComma": "all" }`,
    },
  },

  examples: [
    {
      id: "mini-bundle-runtime",
      title: "What a bundle looks like inside",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A bundler turns each module into a function in a module map,
// rewrites imports to calls of a tiny runtime, and adds an entry call.
const modules = {
  "./src/format.js": (exports) => {
    exports.currency = (n) => "$" + n.toFixed(2);
  },
  "./src/cart.js": (exports, require) => {
    const { currency } = require("./src/format.js");
    exports.total = (items) => currency(items.reduce((s, i) => s + i.price * i.qty, 0));
  },
  "./src/main.js": (exports, require) => {
    const { total } = require("./src/cart.js");
    console.log("Cart total:", total([{ price: 9.5, qty: 2 }, { price: 1.25, qty: 4 }]));
  },
};

// --- the bundler's runtime ---
const cache = {};
function require(id) {
  if (!cache[id]) {
    cache[id] = { exports: {} };
    modules[id](cache[id].exports, require);
  }
  return cache[id].exports;
}
require("./src/main.js"); // entry point`,
      expectedOutput: `Cart total: $24.00`,
      explanation: "This is close to what webpack emitted for years: a module registry plus a small loader. Modern bundlers like Rollup go further with *scope hoisting*: they concatenate modules into one scope and rename conflicts, removing the function-per-module overhead entirely.",
    },
    {
      id: "babel-output",
      title: "What Babel does to modern syntax",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const settings = { theme: { color: null } };

// Modern source
const color1 = settings?.theme?.color ?? "blue";

// Roughly what Babel emits for targets without ?. and ?? (ES2019)
var _settings$theme, _settings$theme$color;
const color2 =
  (_settings$theme$color =
    settings === null || settings === void 0
      ? void 0
      : (_settings$theme = settings.theme) === null || _settings$theme === void 0
        ? void 0
        : _settings$theme.color) !== null && _settings$theme$color !== void 0
    ? _settings$theme$color
    : "blue";

console.log(color1, color2, color1 === color2);`,
      expectedOutput: `blue blue true`,
      explanation: "Babel rewrites syntax into equivalent older syntax, using temporary variables so each expression is evaluated once. The output is larger and harder to read, which is why you should set realistic browserslist targets: every modern browser supports `?.` and `??`, so modern targets ship the short form.",
    },
    {
      id: "vlq-decode",
      title: "Decoding a source map mapping segment",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function decodeVlq(segment) {
  const values = [];
  let value = 0, shift = 0;
  for (const ch of segment) {
    const digit = B64.indexOf(ch);
    value += (digit & 31) << shift;       // low 5 bits are data
    if (digit & 32) { shift += 5; continue; } // bit 6 = continuation
    values.push(value & 1 ? -(value >>> 1) : value >>> 1); // lowest bit = sign
    value = 0; shift = 0;
  }
  return values;
}

// "mappings" for two generated lines; segments are deltas from the previous one
const mappings = "AAAA,SAAS;AACA,gBAAgB";
mappings.split(";").forEach((line, i) => {
  console.log("generated line", i + 1, line.split(",").map(decodeVlq));
});`,
      expectedOutput: `generated line 1 [ [ 0, 0, 0, 0 ], [ 9, 0, 0, 9 ] ]
generated line 2 [ [ 0, 0, 1, 0 ], [ 16, 0, 0, 16 ] ]`,
      explanation: "Each segment is [generated column delta, source index delta, original line delta, original column delta]. On line 2 the first segment says \"column 0 maps to the original line one below the previous segment's line\". Relative deltas keep the numbers small, so most segments are only 4 to 6 characters.",
    },
    {
      id: "lint-catches-bugs",
      title: "Bugs ESLint catches before runtime",
      level: "intermediate",
      language: "javascript",
      code: `async function saveAll(users) {
  users.forEach(async (u) => await save(u)); // no-misused-promises (typescript-eslint)
  if (users.length = 0) return;              // no-cond-assign: assignment, not comparison
  const total = count + 1;                    // no-undef: 'count' is not defined
  for (let i = 0; i < users.length; i--) {}  // for-direction: loop never ends
  return total;
  console.log("done");                        // no-unreachable
}`,
      explanation: "Each commented line is a real bug that a linter reports in the editor before the code ever runs. `eslint --fix` can auto-fix some rules, but these need human judgement. Rules from typescript-eslint use type information to catch async mistakes such as floating promises.",
    },
    {
      id: "ci-pipeline",
      title: "Real-world: tooling in CI and pre-commit hooks",
      level: "real-world",
      language: "yaml",
      filename: ".github/workflows/ci.yml",
      code: `name: ci
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npx prettier --check .
      - run: npx eslint . --max-warnings=0
      - run: npx tsc --noEmit
      - run: npm test
      - run: npm run build
      # upload hidden source maps to the error tracker, then delete them from dist/
      - run: npx @sentry/cli sourcemaps upload dist --release=$GITHUB_SHA && rm dist/**/*.map`,
      explanation: "CI enforces what editors suggest: formatting, lint with zero warnings, types, tests and a production build. Source maps are uploaded privately and stripped from the deployed files, so error reports are readable without exposing source code publicly.",
    },
  ],

  internals: `### Inside a bundler

Modern bundlers are written in Go or Rust (esbuild, Rolldown, Rspack, Turbopack) and parallelise parsing across cores. They parse each module once into an AST, record imports/exports and side-effect information, then:

- **Mark** used exports by walking from entry points (like a garbage collector's mark phase), respecting \`/*#__PURE__*/\` annotations that tell the minifier a call has no side effects.
- **Scope-hoist** modules of the same chunk into one function scope, renaming colliding identifiers.
- **Minify** with a separate pass (Terser, esbuild, SWC, Oxc): mangling local names, removing dead branches (\`if (process.env.NODE_ENV !== "production")\` after the bundler replaces it with a constant), collapsing constants.

### Vite's dev server

The browser requests \`/src/main.tsx\`; Vite's middleware transforms it (esbuild strips TS/JSX), rewrites bare imports like \`"react"\` to \`/node_modules/.vite/deps/react.js\` (pre-bundled), and serves it. Each module is cached; HMR uses the module graph to find the nearest "HMR boundary" (a module that accepts updates) and re-imports only that subtree.

### Babel's pipeline

\`@babel/parser\` → AST (ESTree-like) → \`@babel/traverse\` visits nodes, plugins mutate them via the visitor pattern → \`@babel/generator\` prints code and a source map. Plugins are ordered; presets run in reverse order.

### Source map format (v3)

\`{ version: 3, file, sources, sourcesContent, names, mappings }\`. Within a line, segment fields are deltas relative to the previous segment; the generated column resets at each \`;\`. Base64 VLQ uses 5 data bits per character plus a continuation bit; the first chunk's lowest bit is the sign.`,

  mistakes: [
    {
      title: "Assuming the dev server type-checks TypeScript",
      explanation: "Vite (and most bundlers) only strip types for speed. A type error will not fail `vite build`. Run `tsc --noEmit` in CI or use a checker plugin.",
    },
    {
      title: "Letting ESLint and Prettier fight over formatting",
      explanation: "Stylistic lint rules that disagree with Prettier cause endless diffs and failing CI. Disable them with `eslint-config-prettier` and let Prettier own formatting.",
      wrong: { language: "javascript", code: `export default [\n  js.configs.recommended,\n  { rules: { quotes: ["error", "single"], indent: ["error", 4] } }, // fights Prettier\n];` },
      right: { language: "javascript", code: `import prettier from "eslint-config-prettier";\nexport default [js.configs.recommended, prettier];` },
    },
    {
      title: "Exposing secrets through bundled environment variables",
      explanation: "Anything referenced in client code ends up in the bundle in plain text. Vite only exposes `VITE_*` variables for this reason; never prefix secrets with it.",
      wrong: { language: "javascript", code: `const key = import.meta.env.VITE_STRIPE_SECRET_KEY; // shipped to every browser` },
      right: { language: "javascript", code: `// Call your own server endpoint, which reads STRIPE_SECRET_KEY on the server.\nawait fetch("/api/create-payment-intent", { method: "POST" });` },
    },
    {
      title: "Importing whole libraries and defeating tree shaking",
      explanation: "CommonJS builds and namespace-style imports of large libraries can pull in everything. Prefer ESM builds and named imports (`lodash-es`, `date-fns`), and check with a bundle analyser.",
      wrong: { language: "javascript", code: `import _ from "lodash"; // whole CommonJS library\n_.debounce(fn, 300);` },
      right: { language: "javascript", code: `import { debounce } from "lodash-es";\ndebounce(fn, 300);` },
    },
  ],

  bestPractices: [
    "Use Vite (or your framework's built-in bundler) instead of hand-rolled webpack configs for new projects.",
    "Run Prettier, ESLint (zero warnings), type checking and tests in CI, plus on staged files in a pre-commit hook.",
    "Set realistic browserslist/build targets so you do not ship unnecessary transpiled code and polyfills.",
    "Generate hidden source maps in production and upload them to your error tracker.",
    "Inspect bundle size regularly (rollup-plugin-visualizer, source-map-explorer) and lazy-load heavy features.",
  ],

  interview: [
    {
      question: "What does a bundler do and why do we still need one with native ES modules?",
      answer: "It builds the dependency graph from entry points, transforms modules (TS, JSX, CSS, assets), tree-shakes unused code, splits code into lazy chunks, minifies and hashes output, and generates source maps. Native ESM works, but shipping hundreds of unoptimised modules causes request waterfalls and larger downloads; bundling remains faster for production.",
      level: "intermediate",
    },
    {
      question: "Why is Vite's dev server fast?",
      answer: "It does not bundle the app in development. It serves source files as native ES modules and transforms each on demand when the browser requests it, pre-bundles dependencies once with esbuild, and uses HMR to replace only changed modules. Startup time is independent of app size.",
      level: "intermediate",
    },
    {
      question: "What is the difference between transpiling and polyfilling?",
      answer: "Transpiling rewrites new syntax (optional chaining, classes, JSX) into equivalent older syntax at build time. Polyfilling adds missing runtime APIs (Promise.withResolvers, Array.prototype.at) by shipping an implementation that runs in the browser. Babel's preset-env can do the first and inject core-js imports for the second.",
      level: "intermediate",
    },
    {
      question: "How do source maps work and how would you use them safely in production?",
      answer: "A .map file maps generated line/column positions back to original files and positions using Base64-VLQ-encoded relative deltas. DevTools and error trackers use it to show original code and stack traces. In production, generate hidden maps (no sourceMappingURL comment), upload them to the error tracker during CI, and do not deploy them publicly if source exposure matters.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "loose-equality-rule",
      title: "Write a tiny lint rule: eqeqeq",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `findLooseEquality(code)` that returns the 1-based line numbers containing a loose comparison `==` or `!=` (but not `===`, `!==`, `<=`, `>=` or `=>`). Report each line at most once, in ascending order. You may ignore strings and comments.",
      requirements: ["Detect == and !=", "Ignore ===, !==, <=, >= and =>", "1-based line numbers, unique, ascending"],
      input: `findLooseEquality("if (a == b) {}\\nif (a === b) {}\\nif (x != null) {}")`,
      expectedOutput: "[1, 3]",
      starter: `function findLooseEquality(code) {
  return code.split("\\n").flatMap((line, i) => (line.includes("==") ? [i + 1] : []));
}
`,
      hints: [
        "Split into lines and test each one with a regular expression.",
        "Match `==` or `!=` that is not preceded by `=`, `!`, `<` or `>` and not followed by `=`.",
        "`/(^|[^=!<>])[=!]=(?!=)/` does exactly that.",
      ],
      tests: [
        { description: "finds == and !=", call: `findLooseEquality("if (a == b) {}\\nif (a === b) {}\\nif (x != null) {}")`, expected: [1, 3] },
        { description: "ignores strict and relational operators", call: `findLooseEquality("a === b\\na !== b\\na <= b\\na >= b\\nconst f = () => 1")`, expected: [] },
        { description: "reports a line once", call: `findLooseEquality("ok\\nif (a == 1 || b == 2) {}")`, expected: [2] },
        { description: "operator at line start", call: `findLooseEquality("x\\n== y")`, expected: [2], hidden: true },
      ],
      solution: `function findLooseEquality(code) {
  const loose = /(^|[^=!<>])[=!]=(?!=)/;
  const lines = [];
  code.split("\\n").forEach((line, i) => {
    if (loose.test(line)) lines.push(i + 1);
  });
  return lines;
}`,
      explanation: "The pattern requires the two-character operator not to be part of a longer one: the lookbehind-style group rejects `!==`/`===` (second `=` pair), `<=` and `>=`, and the negative lookahead rejects `===`/`!==` from the left. Real ESLint rules work on the AST, not text, so they never confuse operators inside strings or comments.",
    },
    {
      kind: "code",
      id: "decode-vlq",
      title: "Decode Base64 VLQ (source maps)",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `decodeVlq(segment)` that decodes a source map segment into an array of integers. Each Base64 character (alphabet `A–Z a–z 0–9 + /`) holds 6 bits: bit 5 (value 32) is the continuation flag and the low 5 bits are data, least-significant group first. In the final number, the lowest bit is the sign (1 = negative) and the remaining bits are the magnitude.",
      requirements: ["Support multi-character values (continuation bit)", "Apply the sign bit", "Return all values in the segment"],
      input: `decodeVlq("AAgBC")`,
      expectedOutput: "[0, 0, 16, 1]",
      starter: `function decodeVlq(segment) {
  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  return [...segment].map((ch) => B64.indexOf(ch));
}
`,
      hints: [
        "Accumulate `value += (digit & 31) << shift` and increase `shift` by 5 while `digit & 32` is set.",
        "When the continuation bit is clear, the number is complete: push it and reset `value` and `shift`.",
        "Sign: `value & 1 ? -(value >>> 1) : value >>> 1`.",
      ],
      tests: [
        { description: "single-character values", call: `decodeVlq("AACD")`, expected: [0, 0, 1, -1] },
        { description: "multi-character value", call: `decodeVlq("AAgBC")`, expected: [0, 0, 16, 1] },
        { description: "typical segment", call: `decodeVlq("SAAS")`, expected: [9, 0, 0, 9] },
        { description: "larger negative value", call: `decodeVlq("7/B")`, expected: [-1021], hidden: true },
      ],
      solution: `function decodeVlq(segment) {
  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const values = [];
  let value = 0;
  let shift = 0;
  for (const ch of segment) {
    const digit = B64.indexOf(ch);
    value += (digit & 31) << shift;
    if (digit & 32) {
      shift += 5;
      continue;
    }
    values.push(value & 1 ? -(value >>> 1) : value >>> 1);
    value = 0;
    shift = 0;
  }
  return values;
}`,
      explanation: "VLQ packs small integers into few characters: values from -15 to 15 need one character, and larger ones continue in 5-bit groups. \"7/B\": 7 = 59 (continue, data 27), / = 63 (continue, data 31 << 5), B = 1 (data 1 << 10) gives 27 + 992 + 1024 = 2043; the low bit is 1, so the value is -(2043 >>> 1) = -1021.",
    },
    {
      kind: "code",
      id: "tree-shake",
      title: "Compute which exports survive tree shaking",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`treeShake(modules, entry)\`. Each module is \`{ imports: { [dep]: [names...] }, exports: [names...] }\`. Starting from \`entry\`, follow imports to find every **reachable** module and which of its exports are **used** by any reachable importer. Return an object mapping each reachable module **except the entry** to the list of its used exports, in the order of its \`exports\` array. Modules that are not reachable must not appear.`,
      requirements: ["Only follow imports from reachable modules", "Collect used names per module", "Preserve the exporter's export order", "Exclude the entry and unreachable modules"],
      input: `treeShake({ main: { imports: { math: ["add"] }, exports: [] }, math: { imports: {}, exports: ["add", "sub"] } }, "main")`,
      expectedOutput: `{ math: ["add"] }`,
      starter: `function treeShake(modules, entry) {
  const result = {};
  for (const name of Object.keys(modules)) {
    if (name !== entry) result[name] = modules[name].exports;
  }
  return result;
}
`,
      hints: [
        "Use a queue (or recursion) starting at `entry` and a `visited` Set.",
        "For each visited module, for each `[dep, names]` in its imports: add names to `used[dep]` (a Set) and enqueue `dep`.",
        "Finally build the result: `modules[dep].exports.filter((e) => used[dep].has(e))`.",
      ],
      tests: [
        { description: "drops unused export", call: `treeShake({ main: { imports: { math: ["add"] }, exports: [] }, math: { imports: {}, exports: ["add", "sub"] } }, "main")`, expected: { math: ["add"] } },
        { description: "unreachable modules are removed", call: `treeShake({ main: { imports: { a: ["x"] }, exports: [] }, a: { imports: {}, exports: ["x"] }, legacy: { imports: { a: ["x"] }, exports: ["old"] } }, "main")`, expected: { a: ["x"] } },
        { description: "uses are merged across importers, order from exporter", call: `treeShake({ main: { imports: { ui: ["Button"], utils: ["clamp"] }, exports: [] }, ui: { imports: { utils: ["cx"] }, exports: ["Button", "Modal"] }, utils: { imports: {}, exports: ["cx", "clamp", "debounce"] } }, "main")`, expected: { ui: ["Button"], utils: ["cx", "clamp"] } },
        { description: "imports of unreachable modules do not count", call: `treeShake({ main: { imports: { b: ["one"] }, exports: [] }, b: { imports: {}, exports: ["one", "two"] }, dead: { imports: { b: ["two"] }, exports: [] } }, "main")`, expected: { b: ["one"] }, hidden: true },
      ],
      solution: `function treeShake(modules, entry) {
  const used = {};
  const visited = new Set([entry]);
  const queue = [entry];
  while (queue.length) {
    const current = queue.shift();
    for (const [dep, names] of Object.entries(modules[current].imports)) {
      used[dep] ??= new Set();
      names.forEach((n) => used[dep].add(n));
      if (!visited.has(dep)) {
        visited.add(dep);
        queue.push(dep);
      }
    }
  }
  const result = {};
  for (const dep of Object.keys(used)) {
    if (dep === entry) continue;
    result[dep] = modules[dep].exports.filter((e) => used[dep].has(e));
  }
  return result;
}`,
      explanation: "This is the \"mark\" half of tree shaking: a graph traversal from the entry that records which exports are referenced. Everything unmarked (unreachable modules and unused exports) can be dropped, provided it has no side effects. Real bundlers do this per binding on the AST and also track exports used only by other unused code.",
    },
  ],

  quiz: [
    {
      id: "q-eslint-vs-prettier",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which tool should own decisions about quotes, semicolons and line width?",
      options: ["ESLint", "Prettier", "Babel", "Vite"],
      answer: 1,
      explanation: "Prettier is the formatter. ESLint should focus on code-quality problems, with conflicting stylistic rules turned off.",
    },
    {
      id: "q-vite-dev",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "How does Vite serve your application code during development?",
      options: [
        "It bundles the whole app with Rollup on every change",
        "It serves source files as native ES modules, transforming each on request",
        "It uses Babel to produce one ES5 file",
        "It serves the production build from dist/",
      ],
      answer: 1,
      explanation: "Vite's dev server relies on the browser's native ESM support and transforms modules on demand; only dependencies are pre-bundled.",
    },
    {
      id: "q-tree-shaking-cjs",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Tree shaking works equally well for CommonJS and ES module dependencies.",
      answer: false,
      explanation: "CommonJS is dynamic (`require` can be conditional, `module.exports` can be mutated), so bundlers cannot reliably determine unused exports. ES modules' static structure is what makes tree shaking reliable.",
    },
    {
      id: "q-babel-polyfill",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your code uses `array.findLast()` and must run in an old browser. Babel transpiles your code, but it still throws \"findLast is not a function\". Why?",
      options: ["Babel is misconfigured for JSX", "findLast is an API, not syntax: it needs a polyfill (e.g. core-js)", "Source maps are disabled", "ESLint removed it"],
      answer: 1,
      explanation: "Transpilers rewrite syntax; missing built-in methods require a polyfill that implements them at runtime.",
    },
    {
      id: "q-sourcemap",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about source maps are true? (Select all that apply)",
      options: [
        "They map generated positions back to original files, lines and columns",
        "The `mappings` field uses Base64 VLQ-encoded relative deltas",
        "They make the minified bundle larger for every user",
        "They can be uploaded privately to an error tracker instead of being served publicly",
      ],
      answers: [0, 1, 3],
      explanation: "Maps are separate files that browsers only download when DevTools is open; the bundle only carries a one-line comment (or none for hidden maps).",
    },
    {
      id: "q-flat-config",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "What is the default ESLint 9 configuration file name for the flat config format?",
      accepted: ["eslint.config.js", "eslint.config.mjs", "eslint.config.cjs"],
      explanation: "ESLint 9 uses `eslint.config.js` (or `.mjs`/`.cjs`/`.ts`) exporting an array of config objects; `.eslintrc` is the legacy format.",
    },
  ],

  recap: [
    "Bundlers build a module graph, transform, tree-shake, split into chunks, minify, hash and emit source maps.",
    "Vite: native-ESM dev server with on-demand transforms and HMR; full optimised bundle for production.",
    "Babel transpiles syntax via plugins/presets; APIs need polyfills; faster Rust/Go tools often replace it.",
    "ESLint finds problems, Prettier formats; disable conflicting lint style rules and run both in CI.",
    "Source maps map generated code to source using Base64 VLQ deltas; ship hidden maps to your error tracker.",
  ],

  flashcards: [
    { id: "fc-tree-shaking", kind: "definition", front: "Tree shaking", back: "Removing unused exports and side-effect-free modules from a bundle, based on static ESM imports/exports." },
    { id: "fc-code-splitting", kind: "concept", front: "Code splitting", back: "Emitting separate chunks (e.g. per dynamic import or route) that load on demand." },
    { id: "fc-transpile-polyfill", kind: "interview", front: "Transpile vs polyfill", back: "Transpile: rewrite syntax at build time. Polyfill: ship an implementation of a missing runtime API." },
    { id: "fc-vite-env", kind: "mistake", front: "Why never put secrets in VITE_ variables?", back: "VITE_ variables are inlined into the client bundle in plain text." },
    { id: "fc-sourcemap-comment", kind: "syntax", front: "How does a bundle point to its source map?", back: "A trailing comment `//# sourceMappingURL=app.js.map` (omitted for hidden maps)." },
  ],

  references: [
    { label: "Vite: Why Vite", url: "https://vite.dev/guide/why.html" },
    { label: "Babel: What is Babel?", url: "https://babeljs.io/docs/" },
    { label: "ESLint: Configuration files (flat config)", url: "https://eslint.org/docs/latest/use/configure/configuration-files" },
    { label: "Prettier: Prettier vs. Linters", url: "https://prettier.io/docs/comparison" },
    { label: "MDN: Source map", url: "https://developer.mozilla.org/en-US/docs/Glossary/Source_map" },
    { label: "Source Map specification (ECMA-426)", url: "https://tc39.es/ecma426/" },
  ],
};

export default buildTooling;
