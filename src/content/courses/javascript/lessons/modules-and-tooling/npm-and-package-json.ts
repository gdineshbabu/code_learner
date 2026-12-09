import type { Lesson } from "@/types/content";

const npmAndPackageJson: Lesson = {
  slug: "npm-and-package-json",
  title: "npm, npx and package.json: Dependencies, Versions and Scripts",
  level: "intermediate",
  minutes: 35,
  summary: "Manage a JavaScript project with npm: the package.json manifest, dependencies vs devDependencies, semantic versioning ranges, lockfiles, scripts and npx.",
  objectives: [
    "Read and write the important fields of package.json",
    "Decide whether a package belongs in dependencies, devDependencies or peerDependencies",
    "Interpret semver ranges (^, ~, exact) and predict which versions npm installs",
    "Explain the role of package-lock.json and use npm ci for reproducible installs",
    "Run tools with npm scripts and npx, and apply basic supply-chain hygiene",
  ],
  keyConcepts: ["package.json", "npm registry", "dependencies", "devDependencies", "peerDependencies", "Semantic versioning", "Caret and tilde ranges", "package-lock.json", "npm ci", "npm scripts", "npx", "node_modules/.bin"],

  what: `**npm** is the package manager bundled with Node.js. It downloads packages from the **npm registry**, installs them into \`node_modules\`, and runs project scripts.

**package.json** is the project manifest: name, version, module type, entry points, scripts, and the lists of packages the project depends on:

- **dependencies**: needed at runtime by the code you ship (e.g. \`express\`, \`react\`, \`zod\`).
- **devDependencies**: needed only to develop, build or test (e.g. \`vite\`, \`typescript\`, \`eslint\`, \`vitest\`).

**npx** runs a command from a package: a locally installed binary, or a package downloaded temporarily (e.g. \`npx create-vite@latest\`).`,

  why: `Modern JavaScript projects depend on dozens to thousands of packages. Without a manifest and a lockfile:

- teammates and CI would install different versions and hit "works on my machine" bugs,
- production images would include test and build tools they do not need,
- upgrades would be guesswork, because you would not know which versions are compatible.

Understanding version ranges explains why a fresh install can pull a new minor version overnight, why lockfiles must be committed, and why a single compromised transitive dependency can affect your app (supply-chain attacks are a real, recurring risk).`,

  how: `When you run \`npm install\`:

1. npm reads \`package.json\` and \`package-lock.json\` (if present).
2. It **resolves** the dependency tree: for each dependency range it picks a version, preferring what the lockfile records; otherwise the highest version that satisfies the range.
3. It **deduplicates and hoists** packages into a mostly flat \`node_modules\` so Node's resolution algorithm (walk up directories looking for \`node_modules/<name>\`) finds them. Conflicting versions are nested under the package that needs them.
4. It downloads tarballs (verifying \`integrity\` hashes), extracts them, runs install scripts if any, and links binaries into \`node_modules/.bin\`.
5. It writes the exact resolved tree to \`package-lock.json\`.

\`npm run <script>\` executes the command from the \`scripts\` field with \`node_modules/.bin\` added to \`PATH\`, which is why scripts can call \`vite\` or \`eslint\` directly. \`npx <cmd>\` does the same lookup and falls back to downloading the package into a cache.`,

  subtopics: [
    {
      title: "package.json essentials",
      body: `| Field | Purpose |
|---|---|
| \`name\`, \`version\` | identity; required to publish |
| \`type\` | \`"module"\` makes \`.js\` files ES modules |
| \`main\` / \`exports\` | entry points for consumers (\`exports\` takes precedence and restricts deep imports) |
| \`scripts\` | named commands (\`dev\`, \`build\`, \`test\`, \`lint\`) |
| \`dependencies\` / \`devDependencies\` | packages and version ranges |
| \`peerDependencies\` | packages the *consumer* must provide (plugins, React component libraries) |
| \`engines\` | supported Node.js versions |
| \`private: true\` | prevents accidental publishing |

Create one with \`npm init -y\`; edit it by hand or with commands such as \`npm pkg set\`.`,
    },
    {
      title: "Dependencies vs devDependencies (and peers)",
      body: `Ask: *does the code that runs in production import this package?*

- Yes → \`dependencies\` (\`npm install zod\`).
- No, it is only used to build, test, lint or type-check → \`devDependencies\` (\`npm install -D vitest\`).

For **front-end apps** everything is bundled, so the split mostly documents intent and keeps \`npm ci --omit=dev\` images small for any server part. For **Node.js services and published libraries** it matters a lot: \`npm install --omit=dev\` (or \`NODE_ENV=production\`) skips devDependencies, and consumers of your library only install your \`dependencies\`.

**peerDependencies** declare "I work with your copy of X": a React component library lists \`react\` as a peer so the app does not end up with two React copies. npm 7+ installs peers automatically and errors on conflicts (\`ERESOLVE\`).`,
    },
    {
      title: "Semantic versioning and ranges",
      body: `Versions are \`MAJOR.MINOR.PATCH\`: breaking changes bump MAJOR, new backwards-compatible features bump MINOR, bug fixes bump PATCH. Pre-releases look like \`2.0.0-beta.1\`.

| Range | Allows | Example: \`1.4.2\` |
|---|---|---|
| \`1.4.2\` | exactly that version | 1.4.2 |
| \`~1.4.2\` | patch updates | ≥1.4.2 <1.5.0 |
| \`^1.4.2\` (npm default) | minor + patch updates | ≥1.4.2 <2.0.0 |
| \`^0.4.2\` | 0.x is unstable: patch only | ≥0.4.2 <0.5.0 |
| \`>=1.4.2\`, \`*\` | anything newer / anything | rarely appropriate |

Ranges exclude pre-releases unless the range itself names a pre-release of the same version.`,
    },
    {
      title: "Lockfiles, npm ci and updating",
      body: `\`package-lock.json\` records the **exact** version, download URL and integrity hash of every package in the tree, including transitive ones. Commit it.

- \`npm install\` may update the lockfile when package.json changed.
- \`npm ci\` installs **exactly** what the lockfile says, deletes \`node_modules\` first, and fails if package.json and the lockfile disagree. Use it in CI and Docker builds.
- \`npm outdated\` lists newer versions; \`npm update\` upgrades within ranges; \`npm install pkg@latest\` crosses a major version.
- \`overrides\` in package.json forces a transitive dependency to a specific version (e.g. a security fix).`,
    },
    {
      title: "npm scripts and npx",
      body: `Scripts are the project's command interface. \`npm run build\` runs \`scripts.build\`; \`npm test\` and \`npm start\` are shortcuts. npm also runs \`pre<name>\` and \`post<name>\` scripts around a script if they exist. Arguments after \`--\` are forwarded: \`npm run test -- --watch\`.

\`npx\` (and \`npm exec\`) runs binaries: \`npx eslint .\` uses the local version from \`node_modules/.bin\`; \`npx create-vite@latest my-app\` downloads a package temporarily and runs it. Pin versions (\`@latest\` or an exact version) when running remote packages, and be careful: npx executes code from the internet.`,
    },
  ],

  syntax: {
    body: "A typical application manifest and the commands you use daily:",
    code: {
      language: "json",
      filename: "package.json",
      code: `{
  "name": "invoice-app",
  "version": "1.3.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=24" },
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "test": "vitest run",
    "lint": "eslint .",
    "format": "prettier --write ."
  },
  "dependencies": {
    "date-fns": "^4.1.0",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "eslint": "^9.20.0",
    "prettier": "^3.5.0",
    "vite": "^6.1.0",
    "vitest": "^3.0.5"
  }
}`,
    },
  },

  examples: [
    {
      id: "npm-commands",
      title: "Everyday npm and npx commands",
      level: "basic",
      language: "bash",
      code: `npm init -y                      # create package.json
npm install zod                  # add a runtime dependency (^ range)
npm install -D vitest eslint     # add devDependencies
npm install lodash@4.17.21 -E    # exact version (no range)
npm uninstall lodash             # remove
npm ci                           # clean, lockfile-exact install (CI, Docker)
npm ci --omit=dev                # production install without devDependencies
npm run build                    # run a script
npm test -- --watch              # forward args to the script
npm outdated                     # show available updates
npm ls react                     # why/where is react installed?
npm audit                        # known vulnerabilities
npx eslint .                     # run local binary
npx create-vite@latest my-app    # run a package without installing it`,
      explanation: "Each command reads or updates package.json and package-lock.json. The ones worth memorising for production are `npm ci` (reproducible installs) and `--omit=dev` (smaller production images).",
    },
    {
      id: "semver-compare",
      title: "Comparing versions correctly",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const versions = ["1.10.0", "1.2.0", "1.9.3", "0.9.0", "2.0.0"];

// Wrong: string sort compares character by character
console.log([...versions].sort());

// Right: compare numerically, part by part
function compare(a, b) {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}
console.log([...versions].sort(compare));`,
      expectedOutput: `[ '0.9.0', '1.10.0', '1.2.0', '1.9.3', '2.0.0' ]
[ '0.9.0', '1.2.0', '1.9.3', '1.10.0', '2.0.0' ]`,
      explanation: "\"1.10.0\" < \"1.2.0\" as strings because '1' < '2' at the third character. Semver components are integers and must be compared numerically, major first. This bug appears in real version-check scripts.",
    },
    {
      id: "range-demo",
      title: "What ^ and ~ allow",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const parse = (v) => v.split(".").map(Number);
const cmp = (a, b) => {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
};

function caret(base) {
  const [M, m, p] = parse(base);
  const upper = M > 0 ? [M + 1, 0, 0] : m > 0 ? [0, m + 1, 0] : [0, 0, p + 1];
  return (v) => cmp(parse(v), parse(base)) >= 0 && cmp(parse(v), upper) < 0;
}
function tilde(base) {
  const [M, m] = parse(base);
  return (v) => cmp(parse(v), parse(base)) >= 0 && cmp(parse(v), [M, m + 1, 0]) < 0;
}

const published = ["1.4.1", "1.4.2", "1.4.9", "1.5.0", "1.9.0", "2.0.0"];
console.log("^1.4.2 ->", published.filter(caret("1.4.2")));
console.log("~1.4.2 ->", published.filter(tilde("1.4.2")));
console.log("^0.4.2 ->", ["0.4.2", "0.4.7", "0.5.0"].filter(caret("0.4.2")));`,
      expectedOutput: `^1.4.2 -> [ '1.4.2', '1.4.9', '1.5.0', '1.9.0' ]
~1.4.2 -> [ '1.4.2', '1.4.9' ]
^0.4.2 -> [ '0.4.2', '0.4.7' ]`,
      explanation: "Caret allows changes that do not modify the left-most non-zero component; tilde allows only patch changes. For 0.x packages, caret is as strict as tilde because the semver spec treats 0.x as unstable, where any minor bump may break.",
    },
    {
      id: "lockfile-entry",
      title: "Inside package-lock.json",
      level: "advanced",
      language: "json",
      filename: "package-lock.json (excerpt)",
      code: `{
  "name": "invoice-app",
  "lockfileVersion": 3,
  "packages": {
    "": {
      "dependencies": { "zod": "^3.24.1" },
      "devDependencies": { "vitest": "^3.0.5" }
    },
    "node_modules/zod": {
      "version": "3.24.2",
      "resolved": "https://registry.npmjs.org/zod/-/zod-3.24.2.tgz",
      "integrity": "sha512-...",
      "license": "MIT"
    },
    "node_modules/vitest": {
      "version": "3.0.5",
      "dev": true
    }
  }
}`,
      explanation: "package.json says \"any 3.x from 3.24.1\"; the lockfile says \"exactly 3.24.2 from this URL with this hash\". `npm ci` installs precisely these entries and verifies the integrity hash, so every machine gets identical bytes. `\"dev\": true` marks packages only reachable through devDependencies, which `--omit=dev` skips.",
    },
    {
      id: "prepost-scripts",
      title: "Real-world: a release pipeline with scripts",
      level: "real-world",
      language: "json",
      filename: "package.json (scripts)",
      code: `{
  "scripts": {
    "lint": "eslint .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "check": "npm run lint && npm run typecheck && npm run test",
    "prebuild": "npm run check",
    "build": "vite build",
    "postbuild": "node scripts/report-bundle-size.js",
    "preview": "vite preview"
  }
}`,
      explanation: "`npm run build` automatically runs `prebuild` (lint, types, tests) first and `postbuild` afterwards, failing fast if any step exits non-zero. CI then only needs `npm ci && npm run build`. Note that `&&` works in npm scripts on all platforms because npm runs them through a shell (`cmd.exe` on Windows).",
    },
  ],

  internals: `### Module resolution and node_modules layout

Node resolves a bare specifier like \`"zod"\` by looking for \`node_modules/zod\` in the importing file's directory, then each parent directory up to the root. npm (v3+) **hoists** packages to the top-level \`node_modules\` when possible so they are shared; when two packages need incompatible versions, one is installed nested (\`node_modules/a/node_modules/zod\`). A side effect is **phantom dependencies**: your code can import a hoisted package you never declared, and it breaks when hoisting changes. pnpm avoids this with a strict symlinked layout.

### Registry and integrity

Each package version is an immutable tarball plus metadata (the *packument*). The lockfile stores a Subresource-Integrity hash (\`sha512-…\`); npm refuses to install a tarball whose hash does not match. Since 2023 npm also supports **provenance** attestations linking a package to the CI build that published it (\`npm publish --provenance\`).

### Lifecycle scripts

Packages can declare \`preinstall\`/\`install\`/\`postinstall\` scripts that run arbitrary code during installation. They are a common vector for supply-chain malware. \`npm ci --ignore-scripts\` disables them; tools like Socket or \`npm audit signatures\` help vet dependencies.

### npx resolution

\`npx foo\` checks \`./node_modules/.bin/foo\`, then globally installed binaries, then downloads the package \`foo\` into the npm cache (\`~/.npm/_npx\`) and asks for confirmation before running it (npm 7+).`,

  mistakes: [
    {
      title: "Not committing package-lock.json",
      explanation: "Without the lockfile, each install resolves ranges afresh, so CI and production can run different transitive versions from your laptop.",
    },
    {
      title: "Using npm install in CI",
      explanation: "`npm install` may modify the lockfile and silently resolve new versions. `npm ci` is faster, deterministic and fails on mismatch.",
      wrong: { language: "bash", code: `RUN npm install && npm run build` },
      right: { language: "bash", code: `RUN npm ci && npm run build` },
    },
    {
      title: "Build tools in dependencies (or runtime libraries in devDependencies)",
      explanation: "A server that imports a package listed only in devDependencies crashes in production after `npm ci --omit=dev`. Conversely, build tools in dependencies bloat production images and widen the attack surface.",
      wrong: { language: "json", code: `{\n  "devDependencies": { "express": "^5.0.1" },\n  "dependencies": { "eslint": "^9.20.0" }\n}` },
      right: { language: "json", code: `{\n  "dependencies": { "express": "^5.0.1" },\n  "devDependencies": { "eslint": "^9.20.0" }\n}` },
    },
    {
      title: "Installing CLIs globally for a project",
      explanation: "`npm install -g eslint` means every developer and CI machine may run a different version. Install tools as devDependencies and call them via scripts or npx.",
    },
    {
      title: "Comparing version strings with < or sort()",
      explanation: "\"1.10.0\" < \"1.9.0\" is true for strings. Use a semver library (`semver` package) or numeric comparison.",
    },
  ],

  bestPractices: [
    "Commit package-lock.json and use `npm ci` in CI and Dockerfiles.",
    "Keep runtime packages in dependencies and build/test tools in devDependencies; set `\"private\": true` for apps.",
    "Expose project commands as npm scripts so everyone runs the same tool versions.",
    "Review new dependencies (maintenance, size, install scripts) and run `npm audit` regularly; use `overrides` for urgent transitive fixes.",
    "Declare supported Node versions in `engines` and pin the toolchain (e.g. `.nvmrc` or Volta).",
  ],

  interview: [
    {
      question: "What is the difference between dependencies and devDependencies?",
      answer: "dependencies are required at runtime by the shipped code and are installed for consumers and production installs. devDependencies are only needed for development, building and testing; they are skipped with `npm install --omit=dev` and are not installed when someone installs your package as a dependency.",
      level: "beginner",
    },
    {
      question: "What does ^1.2.3 mean and how does it differ from ~1.2.3?",
      answer: "^1.2.3 allows any version >=1.2.3 and <2.0.0 (minor and patch updates). ~1.2.3 allows >=1.2.3 <1.3.0 (patch updates only). For 0.x versions caret is stricter: ^0.2.3 means <0.3.0.",
      level: "beginner",
    },
    {
      question: "Why use npm ci instead of npm install in CI?",
      answer: "npm ci installs exactly what package-lock.json specifies, removes node_modules first for a clean state, never writes the lockfile, fails if package.json and the lockfile disagree, and is faster. This gives reproducible builds.",
      level: "intermediate",
    },
    {
      question: "When would you use peerDependencies?",
      answer: "For plugins and libraries that must share a single instance of a host package with the app, e.g. a React component library (react), an ESLint plugin (eslint) or a Vite plugin (vite). Declaring them as peers prevents duplicate copies and lets the app choose the version within a compatible range.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "npm-run-order",
      title: "Which scripts does npm run?",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `runOrder(scripts, name)` that returns the list of script names npm executes for `npm run <name>`: `pre<name>` if it exists, then `<name>`, then `post<name>` if it exists. If `<name>` itself is missing, return an empty array (npm errors with \"Missing script\").",
      requirements: ["Include pre/post only if defined", "Return [] if the script itself is missing"],
      input: `runOrder({ prebuild: "...", build: "...", postbuild: "..." }, "build")`,
      expectedOutput: `["prebuild", "build", "postbuild"]`,
      starter: `function runOrder(scripts, name) {
  return ["pre" + name, name, "post" + name];
}
`,
      hints: ["Check `Object.hasOwn(scripts, name)` first.", "Build the array conditionally with push."],
      tests: [
        { description: "pre, main and post", call: `runOrder({ prebuild: "a", build: "b", postbuild: "c" }, "build")`, expected: ["prebuild", "build", "postbuild"] },
        { description: "only main", call: `runOrder({ test: "vitest" }, "test")`, expected: ["test"] },
        { description: "missing script", call: `runOrder({ build: "x" }, "deploy")`, expected: [] },
        { description: "post only", call: `runOrder({ lint: "eslint .", postlint: "echo ok" }, "lint")`, expected: ["lint", "postlint"], hidden: true },
      ],
      solution: `function runOrder(scripts, name) {
  if (!Object.hasOwn(scripts, name)) return [];
  const order = [];
  if (Object.hasOwn(scripts, "pre" + name)) order.push("pre" + name);
  order.push(name);
  if (Object.hasOwn(scripts, "post" + name)) order.push("post" + name);
  return order;
}`,
      explanation: "npm looks up the pre/post hooks by name around the requested script. If any step exits non-zero, later steps do not run, which makes `prebuild` a convenient quality gate.",
    },
    {
      kind: "code",
      id: "semver-satisfies",
      title: "Implement semver range matching",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `satisfies(version, range)` for versions `MAJOR.MINOR.PATCH` (no pre-releases) and these ranges: `\"*\"`, an exact version `\"1.2.3\"`, `\">=1.2.3\"`, tilde `\"~1.2.3\"` (<1.3.0) and caret `\"^1.2.3\"` (<2.0.0; for `^0.y.z` <0.(y+1).0; for `^0.0.z` <0.0.(z+1)).",
      requirements: ["Compare numerically", "Support *, exact, >=, ~ and ^", "Handle caret for 0.x and 0.0.x"],
      input: `satisfies("1.9.0", "^1.4.2")`,
      expectedOutput: "true",
      starter: `function satisfies(version, range) {
  return version === range.replace(/^[\\^~>=]+/, "");
}
`,
      hints: [
        "Write `parse(v)` → `[M, m, p]` numbers and `cmp(a, b)` → negative/0/positive.",
        "Each range type is `>= base` plus an exclusive upper bound (or none).",
        "Caret upper bound: M > 0 → [M+1,0,0]; else m > 0 → [0,m+1,0]; else [0,0,p+1].",
      ],
      tests: [
        { description: "caret allows minor updates", call: `[satisfies("1.9.0", "^1.4.2"), satisfies("2.0.0", "^1.4.2"), satisfies("1.4.1", "^1.4.2")]`, expected: [true, false, false] },
        { description: "tilde allows patch updates", call: `[satisfies("1.4.9", "~1.4.2"), satisfies("1.5.0", "~1.4.2")]`, expected: [true, false] },
        { description: "exact, >= and *", call: `[satisfies("1.2.3", "1.2.3"), satisfies("1.2.4", "1.2.3"), satisfies("3.0.0", ">=1.2.3"), satisfies("0.0.1", "*")]`, expected: [true, false, true, true] },
        { description: "numeric comparison (1.10 > 1.9)", call: `satisfies("1.10.0", "^1.9.0")`, expected: true },
        { description: "caret on 0.x and 0.0.x", call: `[satisfies("0.4.7", "^0.4.2"), satisfies("0.5.0", "^0.4.2"), satisfies("0.0.3", "^0.0.3"), satisfies("0.0.4", "^0.0.3")]`, expected: [true, false, true, false], hidden: true },
      ],
      solution: `function satisfies(version, range) {
  const parse = (v) => v.split(".").map(Number);
  const cmp = (a, b) => {
    for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  };
  if (range === "*") return true;
  const v = parse(version);

  if (range.startsWith(">=")) return cmp(v, parse(range.slice(2))) >= 0;

  if (range.startsWith("~")) {
    const base = parse(range.slice(1));
    return cmp(v, base) >= 0 && cmp(v, [base[0], base[1] + 1, 0]) < 0;
  }

  if (range.startsWith("^")) {
    const [M, m, p] = parse(range.slice(1));
    const upper = M > 0 ? [M + 1, 0, 0] : m > 0 ? [0, m + 1, 0] : [0, 0, p + 1];
    return cmp(v, [M, m, p]) >= 0 && cmp(v, upper) < 0;
  }

  return cmp(v, parse(range)) === 0;
}`,
      explanation: "Every range reduces to a lower bound and an optional exclusive upper bound. Numeric part-by-part comparison makes 1.10.0 greater than 1.9.0. The caret rule \"do not change the left-most non-zero part\" produces the special 0.x and 0.0.x bounds. The real `semver` package adds pre-releases, `x` ranges, hyphen ranges and unions (`||`).",
    },
    {
      kind: "code",
      id: "max-satisfying",
      title: "Pick the version npm would install",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `resolveVersion(published, range, locked)` that mimics npm's choice for one dependency: if `locked` (a version string or `null`) satisfies `range`, return it (the lockfile wins). Otherwise return the **highest** version in `published` that satisfies `range` (caret `^` or tilde `~` ranges only), or `null` if none does.",
      requirements: ["Lockfile version wins when it satisfies the range", "Otherwise choose the highest satisfying version", "Compare numerically", "Return null if nothing matches"],
      input: `resolveVersion(["1.4.2", "1.9.0", "1.10.1", "2.0.0"], "^1.4.0", null)`,
      expectedOutput: `"1.10.1"`,
      starter: `function resolveVersion(published, range, locked) {
  return locked ?? published[published.length - 1];
}
`,
      hints: [
        "Reuse a `satisfies` helper for `^` and `~` (see the previous exercise).",
        "Filter `published` with it, then reduce to the maximum using numeric comparison (not string sort).",
        "Check `locked !== null && satisfies(locked, range)` first.",
      ],
      tests: [
        { description: "highest matching caret version", call: `resolveVersion(["1.4.2", "1.9.0", "1.10.1", "2.0.0"], "^1.4.0", null)`, expected: "1.10.1" },
        { description: "lockfile wins", call: `resolveVersion(["1.4.2", "1.9.0", "1.10.1"], "^1.4.0", "1.9.0")`, expected: "1.9.0" },
        { description: "stale lock outside range is ignored", call: `resolveVersion(["1.4.2", "2.1.0", "2.3.4"], "^2.0.0", "1.4.2")`, expected: "2.3.4" },
        { description: "tilde range", call: `resolveVersion(["3.1.0", "3.1.7", "3.2.0"], "~3.1.0", null)`, expected: "3.1.7" },
        { description: "no match", call: `resolveVersion(["1.0.0"], "^2.0.0", null)`, expected: null, hidden: true },
      ],
      solution: `function resolveVersion(published, range, locked) {
  const parse = (v) => v.split(".").map(Number);
  const cmp = (a, b) => {
    const pa = parse(a), pb = parse(b);
    for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
    return 0;
  };
  const satisfies = (v, r) => {
    const base = r.slice(1);
    const [M, m, p] = parse(base);
    let upper;
    if (r[0] === "~") upper = [M, m + 1, 0];
    else upper = M > 0 ? [M + 1, 0, 0] : m > 0 ? [0, m + 1, 0] : [0, 0, p + 1];
    return cmp(v, base) >= 0 && cmp(v, upper.join(".")) < 0;
  };

  if (locked !== null && satisfies(locked, range)) return locked;
  const candidates = published.filter((v) => satisfies(v, range));
  if (candidates.length === 0) return null;
  return candidates.reduce((best, v) => (cmp(v, best) > 0 ? v : best));
}`,
      explanation: "This is the core of npm's resolution for a single package: prefer the locked version for reproducibility, otherwise take the maximum satisfying version. That is also why deleting the lockfile can silently upgrade dozens of packages: every range is re-resolved to its current maximum.",
    },
  ],

  quiz: [
    {
      id: "q-caret",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which versions can `\"^2.3.1\"` resolve to?",
      options: ["Only 2.3.1", "2.3.x only", ">=2.3.1 and <3.0.0", "Any version >= 2.3.1"],
      answer: 2,
      explanation: "Caret allows minor and patch updates within the same major version.",
    },
    {
      id: "q-dev-dep",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An Express API crashes in production with `Cannot find package 'dotenv'`. Locally it works. The Docker build runs `npm ci --omit=dev`. Most likely cause?",
      options: ["The lockfile is missing", "dotenv is listed in devDependencies but imported at runtime", "npm ci does not install dependencies", "Node.js version mismatch"],
      answer: 1,
      explanation: "`--omit=dev` skips devDependencies. Anything the running server imports must be in dependencies.",
    },
    {
      id: "q-npm-ci",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about `npm ci` are true? (Select all that apply)",
      options: ["It installs exactly the versions in package-lock.json", "It may update package-lock.json", "It deletes node_modules before installing", "It fails if package.json and the lockfile are out of sync"],
      answers: [0, 2, 3],
      explanation: "npm ci never writes the lockfile; it uses it as the source of truth and errors on mismatch.",
    },
    {
      id: "q-npx",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`npx eslint .` uses the project's locally installed eslint from node_modules/.bin when it exists.",
      answer: true,
      explanation: "npx resolves local binaries first and only downloads a package when no local or global binary is found.",
    },
    {
      id: "q-tilde-text",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which range character allows only patch updates (e.g. 1.4.2 → 1.4.9 but not 1.5.0)?",
      accepted: ["~", "tilde"],
      explanation: "Tilde (`~1.4.2`) means >=1.4.2 <1.5.0.",
    },
  ],

  recap: [
    "package.json is the manifest: identity, module type, entry points, scripts and dependency ranges.",
    "dependencies ship to production; devDependencies are for building/testing; peers are provided by the consumer.",
    "Semver MAJOR.MINOR.PATCH; ^ allows minor+patch, ~ allows patch; 0.x is stricter.",
    "Commit package-lock.json and use npm ci for reproducible installs.",
    "npm scripts run with node_modules/.bin on PATH; npx runs local or temporary package binaries.",
  ],

  flashcards: [
    { id: "fc-dev", kind: "definition", front: "devDependencies", back: "Packages needed only to develop, build or test; skipped by `--omit=dev` and by consumers of your package." },
    { id: "fc-caret", kind: "syntax", front: "^1.2.3 vs ~1.2.3", back: "^ → >=1.2.3 <2.0.0. ~ → >=1.2.3 <1.3.0." },
    { id: "fc-ci", kind: "interview", front: "Why npm ci in CI?", back: "Exact lockfile install, clean node_modules, never writes the lockfile, fails on mismatch: reproducible and fast." },
    { id: "fc-lock", kind: "mistake", front: "Not committing package-lock.json", back: "Each install re-resolves ranges, so environments drift and builds become non-reproducible." },
    { id: "fc-npx", kind: "concept", front: "What does npx do?", back: "Runs a package binary: local node_modules/.bin first, otherwise downloads the package temporarily." },
  ],

  references: [
    { label: "npm Docs: package.json", url: "https://docs.npmjs.com/cli/v11/configuring-npm/package-json" },
    { label: "npm Docs: npm ci", url: "https://docs.npmjs.com/cli/v11/commands/npm-ci" },
    { label: "npm Docs: npx", url: "https://docs.npmjs.com/cli/v11/commands/npx" },
    { label: "npm Docs: About semantic versioning", url: "https://docs.npmjs.com/about-semantic-versioning" },
    { label: "Semantic Versioning 2.0.0", url: "https://semver.org/" },
  ],
};

export default npmAndPackageJson;
