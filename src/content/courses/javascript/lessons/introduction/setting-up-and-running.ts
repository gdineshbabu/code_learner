import type { Lesson } from "@/types/content";

const settingUpAndRunning: Lesson = {
  slug: "setting-up-and-running",
  title: "Setting Up Your Environment and Running JavaScript",
  level: "beginner",
  minutes: 30,
  summary: "Install Node.js and an editor, then run JavaScript four ways: the browser console, an HTML page, Node.js scripts and the Node.js REPL.",
  objectives: [
    "Install Node.js 24 LTS with a version manager and verify the installation",
    "Run code in the browser DevTools console and from an HTML page with the right script loading strategy",
    "Run scripts with Node.js, use the REPL, and pass arguments and environment variables",
    "Create a minimal project with `package.json`, npm scripts, a formatter and a linter",
  ],
  keyConcepts: ["Node.js LTS", "Version manager", "DevTools console", "<script> defer/async/module", "Node REPL", "npm scripts", "Strict mode", "Linting and formatting"],

  what: `To write JavaScript you need three things: an **editor** to write code, a **runtime** to execute it, and **tools** to inspect what it does.

- **Editor**: Visual Studio Code is the most common choice; it understands JavaScript and TypeScript out of the box.
- **Runtimes**: every browser already contains one, and **Node.js** lets you run JavaScript from the terminal.
- **Tools**: the browser **DevTools** (console, debugger, network and performance panels), the **Node.js REPL**, and **npm**, the package manager installed with Node.js.

There are four everyday ways to run code: typing into the **browser console**, loading a file from an **HTML page**, running a file with **\`node file.js\`**, and experimenting interactively in the **Node.js REPL**.`,

  why: `A reliable setup removes a whole category of problems before they start:

- **Reproducibility**: pinning the Node.js version (via a version manager and \`.nvmrc\`) means your laptop, your teammates' laptops and CI run the same runtime. Many "works for me" bugs are version mismatches.
- **Fast feedback**: the console and REPL let you test an idea in seconds; \`node --watch\` reruns a script on every save.
- **Fewer bugs**: a linter (ESLint) catches mistakes such as undeclared variables or unused code while you type, and a formatter (Prettier) ends style debates in code review.
- **Correct loading**: choosing between classic, \`defer\`, \`async\` and \`type="module"\` scripts decides whether your code can see the DOM and whether it blocks page rendering.`,

  how: `Each way of running code hands your source text to an engine, but the host differs:

1. **Browser console**: DevTools evaluates each entry in the page's global scope, so you can inspect and change the live page. It supports top-level \`await\` and remembers the last result as \`$_\`.
2. **HTML page**: the HTML parser meets a \`<script>\` element, fetches the file if it has \`src\`, and executes it according to its type and attributes. Classic scripts block parsing; \`defer\` and module scripts run after parsing finishes.
3. **\`node file.js\`**: Node.js reads the file, decides whether it is CommonJS or an ES module (from the extension and \`package.json\` \`"type"\`), runs it, then keeps the process alive while the event loop has pending work (timers, sockets). When nothing is left, the process exits.
4. **REPL** (Read-Eval-Print Loop): Node.js reads a line, evaluates it, prints the result and loops. Variables persist between lines, which makes it ideal for exploring APIs.`,

  subtopics: [
    {
      title: "Installing Node.js (and why to use a version manager)",
      body: `Node.js has a release line every six months. **Even-numbered** majors become **LTS** (Long-Term Support) and are what you should use in production; this course targets **Node.js 24 LTS**.

You can download an installer from nodejs.org, but a **version manager** lets you switch versions per project:

\`\`\`bash
# macOS / Linux with nvm (fnm, Volta and mise work similarly; nvm-windows on Windows)
nvm install 24
nvm use 24
node --version     # v24.x.x
npm --version      # npm is installed with Node.js

# Pin the version for a project so others get the same one
echo "24" > .nvmrc
nvm use            # reads .nvmrc
\`\`\`

> [!TIP]
> Also declare the version in \`package.json\` (\`"engines": { "node": ">=24" }\`) and use the same major in your Dockerfile and CI configuration.`,
    },
    {
      title: "The browser DevTools console",
      body: `Open DevTools with **F12**, **Ctrl+Shift+J** (Windows/Linux) or **Cmd+Option+J** (macOS) in Chrome/Edge (Firefox: Ctrl+Shift+K / Cmd+Option+K).

Useful console features:

- **Shift+Enter** inserts a new line, so you can type multi-line code.
- Top-level \`await\` works: \`await fetch("/api").then(r => r.json())\`.
- \`$_\` is the last evaluated result; \`$0\` is the element currently selected in the Elements panel.
- \`console.table(array)\`, \`console.group()\`, \`console.time()\` and \`console.count()\` structure output.
- **Live expressions** (the eye icon) re-evaluate an expression continuously.
- **Sources → Snippets** stores small scripts you can rerun on any page.

> [!WARNING]
> Console code runs with the page's full privileges. Never paste code you do not understand into the console of a site you are logged into; this is a known social-engineering attack ("self-XSS").`,
    },
    {
      title: "Running JavaScript from an HTML page",
      body: `\`\`\`html
<!doctype html>
<html>
  <head>
    <!-- Recommended: module scripts are deferred automatically -->
    <script type="module" src="./main.js"></script>
    <!-- Classic script that should not block parsing -->
    <script defer src="./analytics.js"></script>
  </head>
  <body>
    <h1>Hello</h1>
  </body>
</html>
\`\`\`

| Script type | Blocks HTML parsing? | Runs when | Order preserved? |
|---|---|---|---|
| \`<script>\` (classic) | Yes, while downloading and running | Immediately | Yes |
| \`<script defer>\` | No | After parsing, before \`DOMContentLoaded\` | Yes |
| \`<script async>\` | No (only while running) | As soon as downloaded | **No** |
| \`<script type="module">\` | No | Like \`defer\` (unless \`async\`) | Yes |

Module scripts are also always in **strict mode**, have their own top-level scope (no accidental globals), and can use \`import\`/\`export\`. Browsers refuse to load modules from \`file://\` URLs because of CORS, so serve the folder over HTTP: \`npx serve\`, \`python3 -m http.server\`, or a dev server such as Vite (\`npm create vite@latest\`).`,
    },
    {
      title: "Running scripts with Node.js",
      body: `\`\`\`bash
node app.js                      # run a file
node --watch app.js              # rerun on file changes (stable since Node.js 22)
node --env-file=.env app.js      # load environment variables from a file
node -e "console.log(2 ** 10)"   # evaluate a string
node -p "1 + 1"                  # evaluate and print the result
node --check app.js              # syntax-check without running
node --inspect app.js            # attach Chrome DevTools or VS Code as a debugger
node greet.js Ada --shout        # arguments appear in process.argv
\`\`\`

Inside the script, \`process.argv\` is \`[pathToNode, pathToScript, ...yourArgs]\`, so user arguments start at index 2. \`process.env\` holds environment variables (always strings), and \`process.exitCode = 1\` reports failure to the shell.

**Module format**: \`.mjs\` files are ES modules and \`.cjs\` files are CommonJS. For \`.js\` files, Node.js uses \`"type": "module"\` or \`"type": "commonjs"\` from the nearest \`package.json\`; recent versions also detect ES module syntax automatically. New projects should use ES modules.

> [!NOTE]
> Since Node.js 23.6 (and 22.18) Node.js can run \`.ts\` files directly by **stripping** type annotations. It does not type-check; run \`tsc --noEmit\` for that.`,
    },
    {
      title: "The Node.js REPL",
      body: `Type \`node\` with no arguments to start the REPL:

\`\`\`text
$ node
> const nums = [3, 1, 2]
undefined
> nums.toSorted()
[ 1, 2, 3 ]
> _                       // last result
[ 1, 2, 3 ]
> await Promise.resolve(42)
42
> .editor                 // multi-line editing mode, finish with Ctrl+D
> .help
\`\`\`

- **Tab** completes variable names and properties (try \`Math.\` + Tab).
- \`_\` holds the last result and \`_error\` the last thrown error.
- \`.load file.js\` runs a file into the session; \`.save file.js\` saves your session.
- Exit with \`.exit\`, **Ctrl+D**, or **Ctrl+C** twice.

The REPL prints the value of every expression, which is why a declaration shows \`undefined\`: a \`const\` statement has no value.`,
    },
    {
      title: "A minimal project: package.json, npm scripts, lint and format",
      body: `\`\`\`bash
mkdir my-app && cd my-app
npm init -y                               # creates package.json
npm pkg set type=module                   # use ES modules
npm install --save-dev eslint @eslint/js prettier
\`\`\`

\`\`\`json
{
  "name": "my-app",
  "type": "module",
  "engines": { "node": ">=24" },
  "scripts": {
    "start": "node src/index.js",
    "dev": "node --watch src/index.js",
    "lint": "eslint .",
    "format": "prettier --write ."
  }
}
\`\`\`

Run scripts with \`npm run dev\` (or \`node --run dev\`, which skips npm's startup cost). Commit \`package-lock.json\` so every install resolves the same dependency versions, and use \`npm ci\` in CI. In VS Code, install the **ESLint** and **Prettier** extensions and enable *format on save*.`,
    },
  ],

  syntax: {
    body: "A typical first Node.js script: read arguments and environment variables, do some work, report success or failure through the exit code.",
    code: {
      language: "javascript",
      filename: "greet.js",
      code: `// Run with: node greet.js Ada --shout
const [, , name = "world", ...flags] = process.argv;
const greeting = \`Hello, \${name}!\`;

console.log(flags.includes("--shout") ? greeting.toUpperCase() : greeting);

if (!process.env.LANG) {
  console.error("Warning: LANG is not set"); // goes to stderr
  process.exitCode = 1;                       // non-zero = failure for the shell/CI
}`,
    },
  },

  examples: [
    {
      id: "sr-console",
      title: "More than console.log",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log("Strings, numbers and objects:", 42, { id: 7, tags: ["new"] });

console.group("Checkout");
console.log("validate cart");
console.log("charge card");
console.groupEnd();

for (const status of ["ok", "error", "ok"]) {
  console.count(status);
}

console.error("Errors go to stderr in Node.js and show in red in DevTools");`,
      expectedOutput: `Strings, numbers and objects: 42 { id: 7, tags: [ 'new' ] }
Checkout
  validate cart
  charge card
ok: 1
error: 1
ok: 2
Errors go to stderr in Node.js and show in red in DevTools`,
      explanation: "`console.log` accepts any number of arguments and formats objects for inspection. `console.group` indents related output, and `console.count` keeps a running count per label, handy for checking how often code runs. `console.error` writes to standard error, so in Node.js it can be redirected separately from normal output (`node app.js 2> errors.log`).",
    },
    {
      id: "sr-argv",
      title: "Reading command-line arguments",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// What process.argv looks like for: node greet.js Ada --shout
const argv = ["/usr/local/bin/node", "/home/me/greet.js", "Ada", "--shout"];

const args = argv.slice(2);                 // drop node and script paths
const flags = args.filter((a) => a.startsWith("--"));
const positional = args.filter((a) => !a.startsWith("--"));

const name = positional[0] ?? "world";
let message = "Hello, " + name + "!";
if (flags.includes("--shout")) message = message.toUpperCase();

console.log(args);
console.log(message);`,
      expectedOutput: `[ 'Ada', '--shout' ]
HELLO, ADA!`,
      explanation: "In a real script you would read `process.argv`; here it is simulated with an array so it runs in the playground. The first two entries are always the Node.js executable and the script path. For anything beyond a few flags, Node.js has a built-in parser, `util.parseArgs` from `node:util`.",
    },
    {
      id: "sr-strict",
      title: "Strict mode turns silent mistakes into errors",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// ES modules and classes are always strict. In classic scripts
// you opt in with "use strict" at the top of a file or function.
function updateTotal() {
  "use strict";
  totl = 100; // typo: the variable is called total
}

function changeFrozen() {
  "use strict";
  const config = Object.freeze({ port: 3000 });
  config.port = 8080;
}

for (const fn of [updateTotal, changeFrozen]) {
  try {
    fn();
    console.log(fn.name + ": no error");
  } catch (error) {
    console.log(fn.name + ": " + error.name);
  }
}`,
      expectedOutput: `updateTotal: ReferenceError
changeFrozen: TypeError`,
      explanation: "In sloppy mode the typo would silently create a global variable `totl`, and the write to the frozen object would be silently ignored. Strict mode throws instead, so the bug surfaces immediately. Because module scripts (`type=\"module\"`, `.mjs`, `\"type\": \"module\"`) are strict automatically, modern projects get this protection by default.",
    },
    {
      id: "sr-tla",
      title: "Top-level await in modules, the console and the REPL",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Simulates loading configuration asynchronously (e.g. from a file or API)
function loadConfig() {
  return new Promise((resolve) => {
    setTimeout(() => resolve({ port: 3000, env: "development" }), 10);
  });
}

console.log("loading config...");
const config = await loadConfig(); // allowed at the top level of a module
console.log("starting server on port " + config.port + " (" + config.env + ")");`,
      expectedOutput: `loading config...
starting server on port 3000 (development)`,
      explanation: "Since ES2022, `await` can be used at the top level of **ES modules**. It also works in the DevTools console, the Node.js REPL and this playground. It does **not** work in classic scripts or CommonJS files, where you would wrap the code in an `async` function. A module that awaits at the top level delays every module that imports it, so keep top-level awaits short.",
    },
    {
      id: "sr-cli",
      title: "Real-world: a testable CLI entry point",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Keep the logic in a pure function that receives argv and env,
// and returns the output and exit code. The real entry point is tiny:
//   const { code, out, err } = run(process.argv.slice(2), process.env);
//   if (out) console.log(out); if (err) console.error(err);
//   process.exitCode = code;
function run(args, env) {
  const [command, ...rest] = args;
  if (command === "sum") {
    const numbers = rest.map(Number);
    if (numbers.some(Number.isNaN)) {
      return { code: 2, err: "sum: all arguments must be numbers" };
    }
    return { code: 0, out: String(numbers.reduce((a, b) => a + b, 0)) };
  }
  if (command === "whoami") {
    return { code: 0, out: env.USER ?? "unknown" };
  }
  return { code: 1, err: "usage: tool <sum|whoami> [args]" };
}

console.log(run(["sum", "1", "2", "39"], {}));
console.log(run(["sum", "1", "two"], {}));
console.log(run(["whoami"], { USER: "ada" }));
console.log(run([], {}).code);`,
      expectedOutput: `{ code: 0, out: '42' }
{ code: 2, err: 'sum: all arguments must be numbers' }
{ code: 0, out: 'ada' }
1`,
      explanation: "Command-line tools communicate through arguments, environment variables, standard output/error and the **exit code** (0 means success; CI pipelines and shell scripts rely on it). Isolating that contract in a pure `run` function means every behaviour can be tested without spawning processes, while the few lines touching `process` stay trivial.",
    },
  ],

  internals: `### What \`node app.js\` actually does

1. The \`node\` binary starts, initialises V8 and libuv, and creates the main **isolate** and **context**.
2. Node.js bootstraps its own internal JavaScript (the code behind \`require\`, \`process\`, timers), much of which is loaded from a startup **snapshot** to save time.
3. The module loader resolves \`app.js\`, determines CommonJS vs ES module, wraps CommonJS code in a function \`(exports, require, module, __filename, __dirname) => { ... }\` and runs it. ES modules are parsed, linked (imports resolved) and then evaluated.
4. Node.js enters the **event loop**. The process stays alive as long as there are active handles (servers, timers, open sockets). When none remain, it emits \`beforeExit\` and \`exit\`, and terminates with \`process.exitCode\`.

### What the browser does with \`<script>\`

For a classic \`<script src>\` the HTML parser **pauses**, fetches and executes the script, then resumes, because the script might call \`document.write\`. \`defer\` and module scripts are fetched in parallel and queued to run in document order after parsing. Browsers also run a *preload scanner* that looks ahead in the HTML to start downloads early, which reduces (but does not remove) the cost of blocking scripts.

### Why the REPL prints \`undefined\`

The REPL prints the **completion value** of each statement, a concept from the spec. Declarations such as \`const x = 1\` have an empty completion value, shown as \`undefined\`, while expression statements such as \`x + 1\` complete with their value.`,

  mistakes: [
    {
      title: "Loading a classic script in <head> that touches the DOM",
      explanation: "A classic script in `<head>` runs before the body is parsed, so `document.querySelector` returns `null` and the next line throws.",
      wrong: { language: "html", code: `<head>
  <script src="app.js"></script> <!-- runs before <button> exists -->
</head>
<body><button id="buy">Buy</button></body>` },
      right: { language: "html", code: `<head>
  <script type="module" src="app.js"></script> <!-- deferred: runs after parsing -->
</head>
<body><button id="buy">Buy</button></body>` },
    },
    {
      title: "Opening an index.html that uses modules from the file system",
      explanation: "Double-clicking `index.html` opens it with a `file://` URL. Module scripts are fetched with CORS, which `file://` does not support, so the console shows a CORS error and nothing runs. Serve the folder over HTTP with `npx serve`, `python3 -m http.server` or a dev server.",
    },
    {
      title: "Mixing module systems",
      explanation: "Using `require` in a file Node.js treats as an ES module (or `import` in a CommonJS file) fails with `require is not defined in ES module scope` or `Cannot use import statement outside a module`. Pick one format per file, set `\"type\"` in `package.json`, and use `.cjs`/`.mjs` for exceptions.",
      wrong: { language: "javascript", code: `// package.json has "type": "module"
const fs = require("fs"); // ReferenceError: require is not defined in ES module scope` },
      right: { language: "javascript", code: `import { readFile } from "node:fs/promises";` },
    },
    {
      title: "Installing Node.js globally with sudo and never updating it",
      explanation: "A system-wide install shared by all projects leads to permission errors with global packages and to projects silently running on an outdated, unsupported version. Use a version manager, pin the version per project, and upgrade LTS lines before they reach end-of-life.",
    },
  ],

  bestPractices: [
    "Use an even-numbered **LTS** release (Node.js 24) and pin it with `.nvmrc`, `engines` and your CI/Docker configuration.",
    "Prefer `<script type=\"module\">` (or `defer`) so scripts never block HTML parsing and always see the full DOM.",
    "Start new projects as ES modules (`\"type\": \"module\"`) and import core modules with the `node:` prefix.",
    "Set up ESLint and Prettier from day one and run them in CI, not only in the editor.",
    "Use `node --watch` and the debugger (`node --inspect`, VS Code's JavaScript Debug Terminal) instead of sprinkling `console.log` everywhere.",
    "Commit `package-lock.json` and install with `npm ci` in CI for reproducible builds.",
  ],

  interview: [
    {
      question: "What is the difference between `defer`, `async` and `type=\"module\"` on a script tag?",
      answer: "All three download without blocking HTML parsing. `defer` scripts run after parsing completes, in document order, before `DOMContentLoaded`. `async` scripts run as soon as they finish downloading, in any order, possibly before parsing ends. Module scripts behave like `defer` by default (or like `async` with the `async` attribute), are always strict, have module scope and can use `import`.",
      level: "beginner",
    },
    {
      question: "How does Node.js decide whether a `.js` file is CommonJS or an ES module?",
      answer: "`.mjs` is always ESM and `.cjs` always CommonJS. For `.js`, Node.js looks at the nearest `package.json`: `\"type\": \"module\"` means ESM, `\"type\": \"commonjs\"` (or no field) means CommonJS. Recent Node.js versions additionally detect ESM syntax in ambiguous `.js` files when no `type` is set.",
      level: "intermediate",
    },
    {
      question: "When does a Node.js process exit?",
      answer: "When the event loop has no more active handles or pending work (no timers, open servers or sockets), or when `process.exit()` is called explicitly. The exit code is `process.exitCode` (0 by default); an uncaught exception exits with code 1. Setting `process.exitCode` is preferred over calling `process.exit()` so pending output can be flushed.",
      level: "intermediate",
    },
    {
      question: "Why use a Node.js version manager?",
      answer: "Different projects need different Node.js versions, and production should match development. Version managers (nvm, fnm, Volta, mise) install versions per user without `sudo`, switch automatically from `.nvmrc`/`package.json`, and make upgrades easy.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "sr-ex-parse-args",
      title: "Parse command-line arguments",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`parseArgs(argv)\` that receives a full \`process.argv\`-style array and returns \`{ flags, positional }\`:

- Ignore the first two entries (node path and script path).
- \`--name=value\` sets \`flags.name = "value"\` (split on the **first** \`=\` only).
- \`--flag\` (no \`=\`) sets \`flags.flag = true\`.
- \`--\` on its own means "everything after this is positional", even if it starts with \`--\`.
- Anything else is pushed to \`positional\` in order.`,
      requirements: ["Skip argv[0] and argv[1]", "Support `--key=value` and boolean `--key`", "Support the `--` terminator", "Keep positional arguments in order"],
      input: `parseArgs(["node", "app.js", "build", "--minify", "--out=dist"])`,
      expectedOutput: `{ flags: { minify: true, out: "dist" }, positional: ["build"] }`,
      starter: `function parseArgs(argv) {
  const flags = {};
  const positional = [];
  // Walk argv starting at index 2.
  return { flags, positional };
}
`,
      hints: [
        "Loop over `argv.slice(2)` and keep a boolean `onlyPositional` that becomes true after `--`.",
        "For an argument starting with `--`, remove the prefix with `arg.slice(2)` and look for `=` with `indexOf`.",
        "With `const i = body.indexOf(\"=\")`, the key is `body.slice(0, i)` and the value is `body.slice(i + 1)`, which keeps any later `=` characters.",
      ],
      tests: [
        { description: "flags and positional", call: `parseArgs(["node", "app.js", "build", "--minify", "--out=dist"])`, expected: { flags: { minify: true, out: "dist" }, positional: ["build"] } },
        { description: "no user arguments", call: `parseArgs(["node", "app.js"])`, expected: { flags: {}, positional: [] } },
        { description: "value containing =", call: `parseArgs(["node", "app.js", "--query=a=b"])`, expected: { flags: { query: "a=b" }, positional: [] } },
        { description: "-- terminator", call: `parseArgs(["node", "app.js", "--verbose", "--", "--not-a-flag", "file.txt"])`, expected: { flags: { verbose: true }, positional: ["--not-a-flag", "file.txt"] }, hidden: true },
        { description: "empty value", call: `parseArgs(["node", "app.js", "--name=", "x"])`, expected: { flags: { name: "" }, positional: ["x"] }, hidden: true },
      ],
      solution: `function parseArgs(argv) {
  const flags = {};
  const positional = [];
  let onlyPositional = false;

  for (const arg of argv.slice(2)) {
    if (onlyPositional) {
      positional.push(arg);
    } else if (arg === "--") {
      onlyPositional = true;
    } else if (arg.startsWith("--")) {
      const body = arg.slice(2);
      const eq = body.indexOf("=");
      if (eq === -1) {
        flags[body] = true;
      } else {
        flags[body.slice(0, eq)] = body.slice(eq + 1);
      }
    } else {
      positional.push(arg);
    }
  }
  return { flags, positional };
}`,
      explanation: "The parser is a small state machine: one boolean tracks whether the `--` terminator has been seen. Splitting on the first `=` only (with `indexOf` + `slice` rather than `split(\"=\")`) preserves values that contain `=`, such as URLs or queries. This mirrors the conventions used by most Unix tools and by Node.js's own `util.parseArgs`.",
    },
    {
      kind: "code",
      id: "sr-ex-script-order",
      title: "Predict script execution order",
      difficulty: "easy",
      language: "javascript",
      prompt: `An HTML page contains scripts described as \`{ name, type }\` objects in document order. \`type\` is \`"classic"\`, \`"defer"\`, \`"module"\` or \`"async"\`.

Write \`executionOrder(scripts)\` that returns the names in the order they execute, assuming all downloads are instant:

- Classic scripts run first, in document order, as the parser reaches them.
- Then \`defer\` and \`module\` scripts run, together, in document order.
- \`async\` scripts have no guaranteed order, so leave them **out** of the result.`,
      requirements: ["Return an array of names", "Keep document order within each group", "Exclude async scripts"],
      input: `executionOrder([{ name: "a", type: "defer" }, { name: "b", type: "classic" }, { name: "c", type: "module" }])`,
      expectedOutput: `["b", "a", "c"]`,
      starter: `function executionOrder(scripts) {
  return scripts.map((s) => s.name);
}
`,
      hints: [
        "You need two groups: scripts that run during parsing, and scripts that run after it.",
        "`filter` each group while preserving order, then concatenate them.",
        "`[...classic, ...deferred].map((s) => s.name)` gives the final list.",
      ],
      tests: [
        { description: "defer, classic, module", call: `executionOrder([{ name: "a", type: "defer" }, { name: "b", type: "classic" }, { name: "c", type: "module" }])`, expected: ["b", "a", "c"] },
        { description: "async scripts are excluded", call: `executionOrder([{ name: "x", type: "async" }, { name: "y", type: "classic" }])`, expected: ["y"] },
        { description: "module and defer keep document order", call: `executionOrder([{ name: "m1", type: "module" }, { name: "d1", type: "defer" }, { name: "c1", type: "classic" }, { name: "m2", type: "module" }, { name: "c2", type: "classic" }])`, expected: ["c1", "c2", "m1", "d1", "m2"], hidden: true },
        { description: "empty page", call: `executionOrder([])`, expected: [], hidden: true },
      ],
      solution: `function executionOrder(scripts) {
  const duringParse = scripts.filter((s) => s.type === "classic");
  const afterParse = scripts.filter((s) => s.type === "defer" || s.type === "module");
  return [...duringParse, ...afterParse].map((s) => s.name);
}`,
      explanation: "Classic scripts block the parser and run where they appear. Deferred and (non-async) module scripts share a single queue that runs in document order once parsing finishes, which is why mixing them still preserves their relative order. `async` scripts run whenever their download completes, so no order can be promised.",
    },
    {
      kind: "self-check",
      id: "sr-ex-setup",
      title: "Set up a reproducible project",
      difficulty: "easy",
      language: "bash",
      prompt: "On your own machine, create a project folder that runs a script with Node.js 24 in watch mode and is protected by a linter and formatter. Then run the same script from an HTML page in the browser.",
      requirements: ["Node.js 24 installed via a version manager and pinned with `.nvmrc`", "`package.json` with `type`, `engines` and `dev`/`lint`/`format` scripts", "An `index.html` that loads the script as a module, served over HTTP"],
      hints: ["`nvm install 24 && echo 24 > .nvmrc`", "`npm init -y && npm pkg set type=module`, then add scripts with `npm pkg set scripts.dev=\"node --watch src/index.js\"`."],
      checklist: [
        "`node --version` prints v24.x inside the project folder",
        "`npm run dev` reruns the script automatically when you save a change",
        "`npm run lint` reports an error when you add an unused variable",
        "Opening the page through `npx serve` (not `file://`) shows the script's output in the DevTools console",
        "Introducing a syntax error makes nothing print in either environment",
      ],
      solution: `nvm install 24 && nvm use 24
mkdir hello-js && cd hello-js
echo "24" > .nvmrc
npm init -y
npm pkg set type=module engines.node=">=24"
npm pkg set scripts.dev="node --watch src/index.js" scripts.lint="eslint ." scripts.format="prettier --write ."
npm install --save-dev eslint @eslint/js prettier
mkdir src && echo 'console.log("Hello from", typeof window === "undefined" ? "Node.js" : "the browser");' > src/index.js
echo '<!doctype html><script type="module" src="./src/index.js"></script>' > index.html
npm run dev        # terminal
npx serve .        # then open the printed URL and the DevTools console`,
      explanation: "The version manager and `.nvmrc` make the runtime reproducible; `package.json` scripts give everyone the same commands; ESLint and Prettier enforce consistency. Serving over HTTP is required for module scripts, and the same file runs in both environments because it only uses language features plus a safe `typeof` check.",
    },
  ],

  quiz: [
    {
      id: "sr-q-defer",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which script tag downloads in parallel **and** guarantees execution in document order after the HTML is parsed?",
      options: ["`<script src=\"a.js\">`", "`<script async src=\"a.js\">`", "`<script defer src=\"a.js\">`", "`<script src=\"a.js\" onload>`"],
      answer: 2,
      optionNotes: ["A classic script blocks the parser while it downloads and runs.", "Async scripts run as soon as they are downloaded, in no guaranteed order.", null, "`onload` is an event handler attribute; it does not change loading behaviour."],
      explanation: "`defer` (and module scripts, which are deferred by default) download without blocking and run in order after parsing, before `DOMContentLoaded`.",
    },
    {
      id: "sr-q-argv",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "Running `node tool.js build --prod`, what is `process.argv[2]`?",
      options: ["`\"tool.js\"`", "`\"build\"`", "`\"--prod\"`", "The path to the node binary"],
      answer: 1,
      explanation: "`process.argv[0]` is the Node.js executable, `[1]` is the script path, and user arguments start at index 2.",
    },
    {
      id: "sr-q-repl",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In the Node.js REPL, typing `const x = 5` prints `undefined` because `x` was not actually assigned.",
      answer: false,
      explanation: "`x` is assigned. The REPL prints the statement's completion value, and declarations have none, so it shows `undefined`. Typing `x` afterwards prints `5`.",
    },
    {
      id: "sr-q-module-file",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You double-click `index.html` containing `<script type=\"module\" src=\"main.js\">`. The console shows a CORS error and nothing runs. What is the fix?",
      options: [
        "Remove `type=\"module\"` and keep using imports",
        "Serve the folder over HTTP, e.g. with `npx serve` or `python3 -m http.server`",
        "Rename `main.js` to `main.mjs`",
        "Add `crossorigin` to the HTML tag",
      ],
      answer: 1,
      explanation: "Browsers fetch module scripts with CORS, which is not supported for `file://` URLs. Any local HTTP server solves it.",
    },
    {
      id: "sr-q-esm",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these make Node.js treat a file as an ES module? (Select all that apply)",
      options: ["The file extension is `.mjs`", "The nearest `package.json` has `\"type\": \"module\"` and the file is `.js`", "The file extension is `.cjs`", "The file starts with `\"use strict\"`"],
      answers: [0, 1],
      optionNotes: [null, null, "`.cjs` always means CommonJS.", "`\"use strict\"` enables strict mode but does not change the module system."],
      explanation: "The extension (`.mjs`) or the package `type` field decide the format for Node.js. Strict mode is unrelated, although ES modules are always strict.",
    },
    {
      id: "sr-q-strict",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "In a classic (sloppy-mode) script, what happens on the marked line?",
      code: { language: "javascript", code: `let total = 0;\nfunction add(n) {\n  totl = total + n; // <-- typo\n}\nadd(5);\nconsole.log(total);` },
      options: ["A ReferenceError is thrown", "A new global variable `totl` is silently created and `total` stays 0", "`total` becomes 5", "A SyntaxError is reported before running"],
      answer: 1,
      explanation: "In sloppy mode, assigning to an undeclared name creates a global variable. Strict mode (and ES modules) would throw a `ReferenceError`, catching the typo immediately.",
    },
  ],

  recap: [
    "Use an LTS Node.js (24) installed with a version manager, pinned with `.nvmrc` and `engines`.",
    "Four ways to run code: DevTools console, an HTML `<script>`, `node file.js`, and the Node.js REPL.",
    "Prefer `type=\"module\"` or `defer` scripts; serve module pages over HTTP, not `file://`.",
    "`process.argv` (from index 2), `process.env` and `process.exitCode` form a CLI's contract with the shell.",
    "ES modules are strict and support top-level `await`; set `\"type\": \"module\"` for new projects.",
    "Add ESLint, Prettier and npm scripts from the start; use `node --watch` and `node --inspect` while developing.",
  ],

  flashcards: [
    { id: "sr-fc-lts", kind: "concept", front: "Which Node.js versions become LTS?", back: "Even-numbered major versions (e.g. 20, 22, 24). Use LTS in production." },
    { id: "sr-fc-defer", kind: "definition", front: "What does `<script defer>` do?", back: "Downloads without blocking parsing and runs after the document is parsed, in document order, before `DOMContentLoaded`." },
    { id: "sr-fc-argv", kind: "syntax", front: "Where do user arguments start in `process.argv`?", back: "At index 2. Index 0 is the Node.js binary, index 1 the script path." },
    { id: "sr-fc-repl", kind: "syntax", front: "In the Node.js REPL, what are `_` and `.editor`?", back: "`_` is the last result; `.editor` enters multi-line editing mode (finish with Ctrl+D)." },
    { id: "sr-fc-watch", kind: "syntax", front: "How do you rerun a Node.js script automatically on save?", back: "`node --watch app.js` (stable since Node.js 22)." },
  ],

  references: [
    { label: "Node.js: Download and release schedule", url: "https://nodejs.org/en/about/previous-releases" },
    { label: "Node.js: Command-line options", url: "https://nodejs.org/api/cli.html" },
    { label: "Node.js: REPL", url: "https://nodejs.org/api/repl.html" },
    { label: "MDN: The script element", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script" },
    { label: "Chrome DevTools: Console overview", url: "https://developer.chrome.com/docs/devtools/console" },
    { label: "MDN: Strict mode", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Strict_mode" },
  ],
};

export default settingUpAndRunning;
