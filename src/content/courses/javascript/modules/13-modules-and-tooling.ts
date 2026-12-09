import type { Module } from "@/types/content";
import esModulesAndCommonJs from "../lessons/modules-and-tooling/es-modules-and-commonjs";
import npmAndPackageJson from "../lessons/modules-and-tooling/npm-and-package-json";
import buildTooling from "../lessons/modules-and-tooling/build-tooling";

const modulesAndTooling: Module = {
  slug: "modules-and-tooling",
  title: "Modules and Tooling",
  level: "intermediate",
  introduction: `Real JavaScript projects are hundreds of files and dozens of third-party packages. This module explains the machinery that makes that possible: the two module systems (**ES modules** and **CommonJS**) and how Node.js 24 lets them interoperate, **npm** and \`package.json\` for dependencies, versions and scripts, and the build toolchain (bundlers, Vite, Babel, ESLint, Prettier and source maps) that turns your source into fast, correct production code.

The focus is on *how things work* so you can debug them: why an ES module import is a live binding, why \`require\` of ESM used to fail, why \`^1.4.0\` installed 1.9.2, why a bundle is huge, and how a minified stack trace maps back to your line of code. Module syntax across files cannot run in this platform's single-file sandbox, so those snippets are display-only, and the exercises model resolvers, semver and source-map lookups in plain, testable JavaScript.`,
  objectives: [
    "Write and consume ES modules with named, default, namespace and dynamic imports",
    "Explain how ESM and CommonJS load, cache and share values, and how Node.js decides which one a file uses",
    "Manage dependencies with npm: package.json fields, semver ranges, lockfiles, scripts and npx",
    "Explain what bundlers and Vite do, including tree shaking and code splitting",
    "Configure ESLint and Prettier for a project and understand where Babel still fits",
    "Use source maps to debug minified production code",
  ],
  lessons: [esModulesAndCommonJs, npmAndPackageJson, buildTooling],
  quiz: [
    {
      id: "m13-live-binding",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`counter.js` exports `let count = 0` and `function inc() { count++ }`. `main.js` does `import { count, inc } from \"./counter.js\"; inc(); console.log(count);`. What is logged?",
      options: ["0", "1", "undefined", "A TypeError, because imports are read-only"],
      answer: 1,
      explanation: "ES module imports are **live bindings** to the exporting module's variable, so after `inc()` the importer sees `1`. Imports are read-only for the importer (assigning `count = 5` in `main.js` throws), but the exporter may change them.",
      optionNotes: ["That is CommonJS-style thinking: destructuring `require()` copies the value at the time it was read.", null, null, "Imports are read-only for the importer, but the exporting module can still change the binding."],
    },
    {
      id: "m13-dynamic-import",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`import()` returns a promise and can be used inside a function or a condition, while a static `import` declaration must appear at the top level of a module.",
      answer: true,
      explanation: "Static imports are hoisted and resolved before evaluation; `import()` is an expression that loads a module on demand and resolves to its namespace object. Bundlers use it as a code-splitting point.",
    },
    {
      id: "m13-devdeps",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Where should `vitest`, `eslint` and `typescript` go in a web app's `package.json`?",
      options: ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"],
      answer: 1,
      explanation: "They are needed to build, lint and test, not at runtime in production, so they belong in `devDependencies`. `npm ci --omit=dev` skips them in production installs.",
    },
    {
      id: "m13-semver",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which versions can the range `^1.4.2` resolve to?",
      options: ["Only 1.4.2", "1.4.x with x ≥ 2", ">= 1.4.2 and < 2.0.0", "Any version >= 1.4.2"],
      answer: 2,
      explanation: "The caret allows changes that do not modify the left-most non-zero digit: minor and patch updates within major 1. `~1.4.2` would allow only 1.4.x patches.",
    },
    {
      id: "m13-lockfile",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "CI must install exactly the dependency tree that was tested locally and fail if `package.json` and the lockfile disagree. Which command?",
      options: ["npm install", "npm update", "npm ci", "npx npm-check"],
      answer: 2,
      explanation: "`npm ci` deletes `node_modules`, installs exactly what `package-lock.json` specifies and errors if the lockfile is out of sync with `package.json`.",
    },
    {
      id: "m13-tree-shaking",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which factors help a bundler tree-shake unused code? (Select all that apply)",
      options: [
        "Using static `import`/`export` syntax",
        "Marking the package `\"sideEffects\": false` when that is true",
        "Using `require()` with a computed module name",
        "Importing named exports instead of a whole namespace object passed around dynamically",
      ],
      answers: [0, 1, 3],
      explanation: "Tree shaking relies on statically analysable ESM. `sideEffects: false` tells the bundler unused files can be dropped entirely. Computed `require()` calls cannot be analysed, so everything must be kept.",
    },
    {
      id: "m13-source-maps",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which comment at the end of a generated JavaScript file tells DevTools where to find its source map? Type the directive name (without the `//#` prefix).",
      accepted: ["sourceMappingURL", "sourceMappingURL=", "# sourceMappingURL"],
      explanation: "`//# sourceMappingURL=app.js.map` (or the `SourceMap` HTTP header) points tools at the map, which translates generated line/column positions back to original files.",
    },
  ],
  assignment: {
    title: "Set up a production-grade JavaScript library and demo app",
    brief: `Create a small, publishable utility library (for example, a date or string helper) and a Vite demo app that consumes it, with professional tooling. The goal is a repository a teammate can clone, install with one command and trust: consistent formatting, linting in CI, reproducible installs and debuggable production builds.`,
    requirements: [
      "Library written as ES modules with named exports, a `package.json` that sets `\"type\": \"module\"`, an `exports` map and `\"sideEffects\": false`",
      "Correct split between `dependencies` and `devDependencies`; a committed `package-lock.json`",
      "npm scripts for `dev`, `build`, `lint`, `format` and `test`, runnable without global installs",
      "ESLint flat config (`eslint.config.js`) and Prettier configured so they do not conflict",
      "A Vite demo app that lazy-loads a heavy feature with dynamic `import()`",
      "Production build that emits source maps, uploaded to (or kept for) your error tracker rather than publicly served",
    ],
    acceptanceCriteria: [
      "`npm ci && npm run build` works on a clean checkout with Node.js 24",
      "`npm run lint` and `npx prettier --check .` pass with zero warnings",
      "The production bundle report shows the dynamically imported feature in its own chunk and unused library exports removed",
      "An error thrown in production code shows the original file and line in DevTools when the source map is loaded",
      "`npm pack --dry-run` lists only the files consumers need",
    ],
    stretchGoals: [
      "Also publish a CommonJS-compatible entry via conditional `exports` and verify both `import` and `require` work",
      "Add a pre-commit hook that runs lint-staged with ESLint and Prettier",
    ],
  },
  summary: [
    "ES modules are static, asynchronous to load, strict by default and export live bindings; CommonJS is synchronous, dynamic and exports a value copy via `module.exports`.",
    "Node.js decides the module system from the file extension (`.mjs`/`.cjs`) and the nearest `package.json` `\"type\"` field; modern Node can `require()` synchronous ESM.",
    "`import()` loads modules on demand and is the basis of code splitting.",
    "`package.json` declares dependencies with semver ranges; the lockfile pins the exact tree, and `npm ci` reproduces it.",
    "Bundlers build a dependency graph, transform, tree-shake, split and minify; Vite serves native ESM in development and bundles for production.",
    "ESLint finds bugs, Prettier formats, Babel transpiles syntax when targets require it, and source maps connect shipped code to your source.",
  ],
};

export default modulesAndTooling;
