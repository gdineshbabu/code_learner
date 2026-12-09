import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: What is Node.js                                                   */
/* -------------------------------------------------------------------------- */

const whatIsNodejs: Lesson = {
  slug: "what-is-nodejs",
  title: "What Node.js Is and How to Run It (Node.js 24 LTS)",
  level: "beginner",
  minutes: 25,
  summary: "Node.js is a JavaScript runtime built on V8 and libuv. Learn what it adds to the language, what it is good at, and how to run scripts with Node 24's built-in tooling.",
  objectives: [
    "Explain the difference between JavaScript the language and Node.js the runtime",
    "Describe which workloads Node.js handles well and which it handles poorly",
    "Run scripts, the REPL, watch mode, env files and TypeScript files with Node 24",
    "Identify Node globals versus web-standard globals shared with browsers",
  ],
  keyConcepts: ["Runtime vs engine", "Non-blocking I/O", "LTS release lines", "node: prefix", "--watch", "--env-file", "Type stripping", "Web-standard globals"],

  what: `**Node.js** is a **JavaScript runtime**: a program that embeds Google's **V8** engine and adds everything the language itself does not provide, such as reading files, opening network sockets, spawning processes and an event loop that ties them together.

JavaScript (ECMAScript) defines syntax, types and built-ins like \`Array\` and \`Promise\`. It says nothing about files or HTTP. Browsers add the DOM and \`fetch\`; Node.js adds modules like \`node:fs\`, \`node:http\` and \`node:crypto\`, plus many web-standard APIs (\`fetch\`, \`URL\`, \`AbortController\`, \`WebSocket\`) so the same code can run on both.

Node.js was created by Ryan Dahl in 2009. Today it is governed by the OpenJS Foundation and ships a new major version every six months. Even-numbered majors become **Long-Term Support (LTS)** releases. This course targets **Node.js 24 LTS**.`,

  why: `Most backend programs spend their time **waiting**: for a database query, a file read, an upstream API. A thread-per-request server parks an entire OS thread (with its own stack, often 1 MB or more) for each waiting request. Node.js instead uses a single JavaScript thread plus **non-blocking I/O**: it starts the operation, registers a callback and moves on to the next request.

That model lets one Node process hold tens of thousands of open connections cheaply, which is why Node is popular for APIs, real-time services (WebSockets), proxies, BFFs (backend-for-frontend) and developer tooling (bundlers, linters, test runners). Using one language across the frontend and backend also lets teams share validation code, types and people.

Knowing *what Node is* also tells you what it is bad at: CPU-heavy work (image processing, big JSON transforms, crypto in a loop) runs on that single thread and blocks every other request unless you move it to worker threads.`,

  how: `When you run \`node app.js\`:

1. Node starts, initialises **V8** (the engine that parses, compiles and runs JavaScript) and **libuv** (a C library providing the event loop, a thread pool and cross-platform async I/O).
2. It sets up the global environment: Node globals (\`process\`, \`Buffer\`, \`global\`/\`globalThis\`) and web-standard globals (\`fetch\`, \`URL\`, \`TextEncoder\`, \`setTimeout\`).
3. It loads your entry file as a **CommonJS** or **ES module** (decided by file extension and \`package.json\` \`"type"\`), and runs its top-level code synchronously on the main thread.
4. Any async work you started (timers, sockets, file reads) is registered with libuv. When the main script finishes, Node enters the **event loop**, which waits for that work to complete and runs your callbacks.
5. When there is nothing left to wait for (no active handles or requests), the loop exits and the process ends with exit code \`process.exitCode ?? 0\`.

This is why a script with only \`console.log\` exits immediately, while a script that calls \`server.listen()\` keeps running: the listening socket is an active handle that keeps the loop alive.`,

  subtopics: [
    {
      title: "Runtime vs engine vs language",
      body: `- **ECMAScript** is the specification (TC39, ECMA-262).
- **V8** is an engine implementing it (also used by Chrome, Deno and Electron).
- **Node.js** is a runtime: V8 + libuv + C++ bindings + a JavaScript standard library (\`lib/*.js\` in the Node repository).

Bun (JavaScriptCore + Zig) and Deno (V8 + Rust/Tokio) are alternative runtimes. They implement many of Node's APIs for compatibility, but Node remains the reference implementation for the npm ecosystem.`,
    },
    {
      title: "Release lines and LTS",
      body: `Node publishes a new major every April and October. **Odd** majors (23, 25) are short-lived "Current" releases. **Even** majors (22, 24) enter **Active LTS** in October and receive about 30 months of support in total (Active LTS, then Maintenance).

Node.js 24 was released in May 2025 and became LTS in October 2025. It ships V8 13.6 and npm 11. Use an LTS release in production and pin it in \`package.json\` \`"engines"\`, \`.nvmrc\` or your Docker base image (\`node:24-slim\`).`,
    },
    {
      title: "Modern built-in tooling (Node 22–24)",
      body: `Several tasks that used to need npm packages are now built in:

| Need | Built-in | Replaces |
|---|---|---|
| Restart on file change | \`node --watch app.js\` | nodemon |
| Load a \`.env\` file | \`node --env-file=.env app.js\` | dotenv |
| Run TypeScript directly | \`node app.ts\` (type stripping, on by default since 23.6 / 22.18) | ts-node, tsx (for simple cases) |
| Tests | \`node --test\` with \`node:test\` | Jest, Mocha (for many projects) |
| HTTP client | global \`fetch\` (Undici) | node-fetch, axios |
| Run package scripts fast | \`node --run build\` | \`npm run build\` |
| Sandbox file/process access | \`node --permission --allow-fs-read=./data\` | nothing comparable |

**Type stripping** removes type annotations without type-checking, so it only supports *erasable* syntax: \`enum\`, \`namespace\` with runtime code and parameter properties need \`--experimental-transform-types\`. Run \`tsc --noEmit\` in CI for type checking.`,
      code: {
        language: "bash",
        code: `node --version                 # v24.x.y
node                           # interactive REPL (.help, .exit, Tab completion)
node app.js                    # run a script
node --watch app.js            # restart when app.js or its imports change
node --env-file=.env app.js    # load KEY=value pairs into process.env
node server.ts                 # run TypeScript (types stripped, not checked)
node -e "console.log(1 + 1)"   # evaluate a one-liner, prints 2
node --run dev                 # run the "dev" script from package.json`,
      },
    },
    {
      title: "The node: prefix for built-in modules",
      body: `Built-in modules can be imported as \`"fs"\` or \`"node:fs"\`. Always use the **\`node:\` prefix**: it is unambiguous (a malicious npm package named \`fs\` can never shadow it), it skips the \`node_modules\` lookup, and some newer modules exist **only** with the prefix (\`node:test\`, \`node:sqlite\`, \`node:sea\`).`,
      code: {
        language: "javascript",
        code: `import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test"; // only available as node:test`,
      },
    },
    {
      title: "Node globals vs web-standard globals",
      body: `Node exposes a mix of its own globals (\`process\`, \`Buffer\`, \`__dirname\` in CommonJS only, \`require\` in CommonJS only) and web-platform APIs that behave like the browser versions: \`fetch\`, \`Request\`, \`Response\`, \`Headers\`, \`URL\`, \`URLSearchParams\`, \`AbortController\`, \`TextEncoder\`/\`TextDecoder\`, \`structuredClone\`, \`crypto.randomUUID()\`, \`WebSocket\` (client, stable in Node 22+), \`BroadcastChannel\` and Web Streams. There is **no** \`window\` or \`document\`. In ES modules use \`import.meta.dirname\` and \`import.meta.filename\` instead of \`__dirname\`/\`__filename\`.`,
    },
  ],

  syntax: {
    body: "A minimal Node 24 program in ES module syntax. Save it as `hello.mjs` (or `hello.js` with `\"type\": \"module\"` in package.json) and run `node hello.mjs`.",
    code: {
      language: "javascript",
      filename: "hello.mjs",
      code: `import os from "node:os";
import { setTimeout as sleep } from "node:timers/promises";

console.log(\`Node \${process.version} on \${os.platform()}\`);
console.log("argv:", process.argv.slice(2));

await sleep(100); // top-level await works in ES modules
console.log("done after 100ms");`,
    },
  },

  examples: [
    {
      id: "web-standard-globals",
      title: "Web-standard APIs that behave the same in Node and the browser",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// These globals exist in Node.js 24 and in browsers (and in this sandbox).
const url = new URL("https://api.example.com/users?page=2&limit=10");
console.log(url.hostname);
console.log(url.searchParams.get("page"));

const bytes = new TextEncoder().encode("héllo");
console.log("UTF-8 bytes:", bytes.length);

const original = { user: { name: "Ada" }, tags: ["admin"] };
const copy = structuredClone(original); // deep copy
copy.user.name = "Grace";
console.log(original.user.name, copy.user.name);

const controller = new AbortController();
controller.signal.addEventListener("abort", () => console.log("aborted:", controller.signal.aborted));
controller.abort();`,
      expectedOutput: `api.example.com
2
UTF-8 bytes: 6
Ada Grace
aborted: true`,
      explanation: "Node implements WHATWG/W3C APIs so that code (validation, URL handling, cancellation) can be shared between server and client. `é` is two bytes in UTF-8, so the five-character string encodes to six bytes. `structuredClone` performs a deep copy, and `AbortController` is the standard cancellation mechanism accepted by `fetch`, `fs.readFile`, timers and many other Node APIs.",
    },
    {
      id: "parse-args-model",
      title: "How CLI arguments reach your program",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// In Node, process.argv is: [pathToNode, pathToScript, ...userArgs].
// Here we simulate it so the example runs anywhere.
const argv = ["/usr/local/bin/node", "/app/cli.js", "serve", "--port", "8080", "--verbose"];

const [, , command, ...rest] = argv;
const flags = {};
for (let i = 0; i < rest.length; i++) {
  const arg = rest[i];
  if (!arg.startsWith("--")) continue;
  const key = arg.slice(2);
  const next = rest[i + 1];
  if (next !== undefined && !next.startsWith("--")) {
    flags[key] = next;
    i++;
  } else {
    flags[key] = true;
  }
}
console.log(command);
console.log(flags);`,
      expectedOutput: `serve
{ port: '8080', verbose: true }`,
      explanation: "`process.argv` always starts with the Node binary and the script path, so user arguments begin at index 2. Note that values are **strings** (`'8080'`, not `8080`). In real code use the built-in `parseArgs` from `node:util`, which supports typed options, short aliases and strict validation instead of hand-rolled loops.",
    },
    {
      id: "node-only-script",
      title: "Real-world: a small Node script using built-in modules",
      level: "real-world",
      language: "javascript",
      filename: "report.mjs",
      code: `import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: { input: { type: "string", short: "i" }, out: { type: "string", default: "summary.json" } },
});

const file = path.resolve(values.input);
const orders = JSON.parse(await readFile(file, "utf8"));
const total = orders.reduce((sum, o) => sum + o.amount, 0);

await writeFile(values.out, JSON.stringify({ count: orders.length, total }, null, 2));
console.log(\`Wrote \${values.out}: \${orders.length} orders, total \${total}\`);

// $ node report.mjs -i orders.json
// Wrote summary.json: 3 orders, total 120`,
      explanation: "This script cannot run in the browser sandbox because it uses `node:fs`. Given an `orders.json` containing three orders whose amounts sum to 120, it prints `Wrote summary.json: 3 orders, total 120`. It shows the typical shape of Node tooling: parse arguments with `parseArgs`, resolve paths with `node:path`, use the promise-based `fs` API with top-level `await`.",
    },
  ],

  internals: `### What happens between \`node app.js\` and your first line

1. **Process bootstrap (C++).** \`node::Start\` parses CLI flags and \`NODE_OPTIONS\`, initialises OpenSSL, ICU (internationalisation) and the V8 platform (which owns V8's own background threads for GC and compilation).
2. **Isolate and context.** Node creates a V8 *isolate* (an independent heap + engine instance) and a *context* (a global object). Much of the bootstrap state is restored from a **startup snapshot** baked into the binary, which is why \`node -e ""\` starts in tens of milliseconds.
3. **Internal JavaScript.** Node's own standard library is largely JavaScript (\`lib/internal/...\`) compiled into the binary. It wires \`process\`, timers, the module loaders and the web globals, and calls into C++ via *internal bindings*.
4. **Load the entry point.** The CommonJS or ESM loader resolves and evaluates your file.
5. **Event loop.** \`SpinEventLoop\` calls libuv's \`uv_run\` until no active handles/requests remain, then emits \`'beforeExit'\` (which can schedule more work) and finally \`'exit'\`.

> [!NOTE]
> Type stripping is implemented with **Amaro** (a wrapper around SWC). It replaces type annotations with whitespace so line and column numbers in stack traces stay correct without source maps.`,

  mistakes: [
    {
      title: "Using browser-only globals in Node",
      explanation: "`window`, `document` and `localStorage` do not exist in Node. Code shared between client and server must feature-detect or stay within web-standard APIs both runtimes implement.",
      wrong: { language: "javascript", code: `const token = localStorage.getItem("token"); // ReferenceError: localStorage is not defined` },
      right: { language: "javascript", code: `const token = process.env.API_TOKEN; // server-side config comes from the environment` },
    },
    {
      title: "Running an odd-numbered (Current) release in production",
      explanation: "Odd majors lose support after about 8 months and never become LTS. Production services should run an Active or Maintenance LTS release and upgrade on a schedule.",
      wrong: { language: "dockerfile", code: `FROM node:25` },
      right: { language: "dockerfile", code: `FROM node:24-slim` },
    },
    {
      title: "Expecting type stripping to type-check",
      explanation: "`node app.ts` erases types and runs the code even when it contains type errors. Keep `tsc --noEmit` (or your editor) as the type checker, and avoid non-erasable syntax such as `enum` unless you enable `--experimental-transform-types`.",
      wrong: { language: "typescript", code: `const port: number = "3000"; // node app.ts runs this happily` },
      right: { language: "bash", code: `npx tsc --noEmit && node app.ts` },
    },
  ],

  bestPractices: [
    "Pin the Node version (`engines` in package.json, `.nvmrc`, Docker tag) and use the same version in development, CI and production.",
    "Import built-ins with the `node:` prefix to avoid shadowing by npm packages.",
    "Prefer built-in tools (`--watch`, `--env-file`, `node:test`, `fetch`, `parseArgs`) before adding dependencies; each dependency is supply-chain risk.",
    "Keep CPU-heavy work off the main thread; Node shines when most time is spent waiting on I/O.",
    "Use ES modules for new projects; they are the standard module system shared with browsers.",
  ],

  interview: [
    {
      question: "What is Node.js, and how is it different from JavaScript?",
      answer: "JavaScript is a language defined by ECMAScript. Node.js is a runtime that embeds the V8 engine and adds an event loop and async I/O (via libuv) plus system APIs such as `fs`, `net`, `http`, `crypto` and `child_process`. The language is the same; the host APIs differ from the browser's.",
      level: "beginner",
    },
    {
      question: "What kinds of workloads is Node.js well-suited for, and which are a poor fit?",
      answer: "Good: I/O-bound services with many concurrent connections (REST/GraphQL APIs, proxies, real-time WebSocket apps, streaming). Poor without extra design: CPU-bound work on the main thread (image/video processing, heavy computation), because it blocks the single JavaScript thread. Such work should move to worker threads, separate services or native code.",
      level: "beginner",
    },
    {
      question: "Why should you use the `node:` prefix when importing built-in modules?",
      answer: "It guarantees you get the built-in module rather than a same-named package from `node_modules`, it skips module resolution, it makes code intent obvious, and some modules (`node:test`, `node:sqlite`) are only available with the prefix.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-flags",
      title: "Parse CLI flags like process.argv",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `parseFlags(argv)` that takes a full `process.argv`-style array (`[node, script, ...args]`) and returns `{ positionals, flags }`. Arguments starting with `--` are flags: `--name=value` and `--name value` set a string value; a flag followed by another flag or nothing is `true`. Everything else is a positional argument.",
      requirements: ["Skip the first two entries", "Support `--key=value` and `--key value`", "Bare flags are `true`", "Collect positionals in order"],
      input: `parseFlags(["node", "cli.js", "build", "src", "--out=dist", "--minify"])`,
      expectedOutput: `{ positionals: ["build", "src"], flags: { out: "dist", minify: true } }`,
      starter: `function parseFlags(argv) {
  const positionals = [];
  const flags = {};
  // Walk argv starting at index 2.
  return { positionals, flags };
}
`,
      hints: [
        "Use a classic `for` loop so you can skip the value that follows a flag (`i++`).",
        "For `--key=value`, split on the first `=` only: `arg.indexOf(\"=\")`.",
        "A flag takes the next item as its value only if that item exists and does not start with `--`.",
      ],
      tests: [
        { description: "mixed flags and positionals", call: `parseFlags(["node", "cli.js", "build", "src", "--out=dist", "--minify"])`, expected: { positionals: ["build", "src"], flags: { out: "dist", minify: true } } },
        { description: "space-separated value", call: `parseFlags(["node", "cli.js", "--port", "8080"])`, expected: { positionals: [], flags: { port: "8080" } } },
        { description: "no user arguments", call: `parseFlags(["node", "cli.js"])`, expected: { positionals: [], flags: {} } },
        { description: "value containing =", call: `parseFlags(["node", "cli.js", "--filter=a=b", "--dry", "--level", "3"])`, expected: { positionals: [], flags: { filter: "a=b", dry: true, level: "3" } }, hidden: true },
      ],
      solution: `function parseFlags(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      positionals.push(arg);
      continue;
    }
    const body = arg.slice(2);
    const eq = body.indexOf("=");
    if (eq !== -1) {
      flags[body.slice(0, eq)] = body.slice(eq + 1);
      continue;
    }
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) {
      flags[body] = next;
      i++;
    } else {
      flags[body] = true;
    }
  }
  return { positionals, flags };
}`,
      explanation: "`process.argv` contains the Node binary and script path first, so parsing starts at index 2. Splitting on the *first* `=` keeps values such as `a=b` intact. Because all values arrive as strings, real programs convert and validate them; `util.parseArgs` from `node:util` does this declaratively and throws on unknown options when `strict` is enabled.",
    },
    {
      kind: "self-check",
      id: "node24-setup",
      title: "Set up a Node 24 project with built-in tooling",
      difficulty: "easy",
      language: "bash",
      prompt: "Create a project folder with a `package.json` (`\"type\": \"module\"`), a `.env` file containing `PORT=4000`, and a `server.ts` that prints `listening on <PORT>` using `process.env.PORT`. Run it with watch mode and the env file, without installing any packages.",
      requirements: ["No npm dependencies", "Use `--watch` and `--env-file`", "Use a TypeScript file run directly by Node"],
      hints: ["`npm init -y` then `npm pkg set type=module`.", "Run with `node --watch --env-file=.env server.ts`."],
      checklist: [
        "`node --version` prints v24.x",
        "`package.json` contains `\"type\": \"module\"`",
        "Running `node --watch --env-file=.env server.ts` prints `listening on 4000`",
        "Editing `server.ts` causes an automatic restart",
        "You can explain why a type error in `server.ts` does not stop it from running",
      ],
      solution: `mkdir hello-node && cd hello-node
npm init -y
npm pkg set type=module
echo "PORT=4000" > .env
cat > server.ts <<'EOF'
const port: string = process.env.PORT ?? "3000";
console.log(\`listening on \${port}\`);
EOF
node --watch --env-file=.env server.ts
# listening on 4000`,
      explanation: "Node 24 can load `.env` files, watch for changes and strip TypeScript types natively. Types are erased, not checked, so pair this workflow with `tsc --noEmit` in your editor or CI.",
    },
  ],

  quiz: [
    {
      id: "q-runtime",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which component of Node.js provides the event loop and asynchronous file system access?",
      options: ["V8", "libuv", "npm", "ECMAScript"],
      answer: 1,
      optionNotes: ["V8 runs JavaScript and manages the heap; it has no event loop for I/O.", null, "npm is the package manager.", "ECMAScript is the language specification."],
      explanation: "libuv is the C library that implements Node's event loop, its thread pool and cross-platform asynchronous I/O.",
    },
    {
      id: "q-exit",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A script calls `console.log(\"hi\")` and then `http.createServer(handler).listen(3000)`. Why does the process not exit after printing?",
      options: ["Node always runs forever", "The listening server is an active handle that keeps the event loop alive", "console.log is asynchronous", "The process waits for the first request before exiting"],
      answer: 1,
      explanation: "The event loop keeps running while there are active handles (servers, sockets, timers) or pending requests. A listening socket is a handle, so the loop never becomes empty.",
    },
    {
      id: "q-ts",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Running `node app.ts` in Node 24 type-checks the file and refuses to run it if there are type errors.",
      answer: false,
      explanation: "Type stripping erases type annotations without checking them. Use `tsc --noEmit` for type checking.",
    },
    {
      id: "q-prefix",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the import so it is guaranteed to load the built-in test runner: `import { test } from \"____\";`",
      accepted: ["node:test"],
      explanation: "`node:test` is one of the modules that exists only with the `node:` prefix.",
    },
    {
      id: "q-lts",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about Node.js releases are true? (Select all that apply)",
      options: ["Even-numbered majors become LTS", "Odd-numbered majors become LTS after 12 months", "Node 24 is an LTS line", "A new major is released every six months"],
      answers: [0, 2, 3],
      explanation: "Majors ship every April and October. Even-numbered majors become LTS in October; odd-numbered majors never become LTS.",
    },
  ],

  recap: [
    "Node.js = V8 (runs JavaScript) + libuv (event loop, thread pool, async I/O) + bindings + a JavaScript standard library.",
    "Node is ideal for I/O-heavy, high-concurrency services; CPU-heavy work blocks the single JS thread.",
    "Use even-numbered LTS releases (Node 24) in production and pin the version.",
    "Node 24 has built-in `--watch`, `--env-file`, TypeScript type stripping, `node:test`, `fetch` and a permission model.",
    "Import built-ins with the `node:` prefix; use `import.meta.dirname` in ES modules.",
    "The process exits when the event loop has no active handles or pending requests.",
  ],

  flashcards: [
    { id: "fc-runtime", kind: "definition", front: "What is a JavaScript runtime?", back: "An engine (e.g. V8) plus host APIs and an event loop. Node.js, browsers, Deno and Bun are runtimes." },
    { id: "fc-exit", kind: "concept", front: "When does a Node.js process exit on its own?", back: "When the event loop has no active handles (servers, sockets, timers) and no pending requests left." },
    { id: "fc-env-file", kind: "syntax", front: "How do you load a `.env` file without dotenv?", back: "`node --env-file=.env app.js` (or `process.loadEnvFile()` in code)." },
    { id: "fc-ts", kind: "mistake", front: "Does `node app.ts` catch type errors?", back: "No. It strips types only. Run `tsc --noEmit` to type-check." },
  ],

  references: [
    { label: "Node.js: Introduction to Node.js", url: "https://nodejs.org/en/learn/getting-started/introduction-to-nodejs" },
    { label: "Node.js release schedule", url: "https://nodejs.org/en/about/previous-releases" },
    { label: "Node.js: Running TypeScript natively", url: "https://nodejs.org/api/typescript.html" },
    { label: "Node.js CLI options", url: "https://nodejs.org/api/cli.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Architecture: V8, libuv, bindings, call stack                     */
/* -------------------------------------------------------------------------- */

const nodeArchitecture: Lesson = {
  slug: "node-architecture",
  title: "Node.js Architecture: V8, libuv, Bindings and the Call Stack",
  level: "beginner",
  minutes: 30,
  summary: "See how V8, libuv, the C++ bindings and Node's JavaScript library cooperate, and why one call stack can serve thousands of concurrent requests.",
  objectives: [
    "Draw the layers of Node.js and say what each layer is responsible for",
    "Explain what V8 does (parsing, JIT compilation, garbage collection) and what it does not do",
    "Explain how libuv uses OS async primitives and a thread pool",
    "Trace how a call like `fs.readFile` travels through the layers and back to your callback",
  ],
  keyConcepts: ["V8 isolate", "Heap and GC", "libuv", "epoll / kqueue / IOCP", "C++ bindings", "Call stack", "Run-to-completion", "Concurrency vs parallelism"],

  what: `Node.js is built in **layers**:

| Layer | Written in | Responsibility |
|---|---|---|
| Your code + npm packages | JavaScript/TypeScript | Business logic |
| Node.js standard library (\`node:fs\`, \`node:http\`, …) | JavaScript | Public APIs, validation, streams |
| Bindings | C++ | Bridge between JS objects and native code |
| **V8** | C++ | Parse, compile and execute JS; manage the heap and garbage collection |
| **libuv** | C | Event loop, non-blocking network I/O, thread pool, timers, signals, child processes |
| Other native deps | C/C++ | OpenSSL (TLS, crypto), llhttp (HTTP parsing), zlib, c-ares (DNS), ICU, simdutf, Ada (URL parsing) |

Your JavaScript runs on **one thread**, with **one call stack**. Everything that involves waiting is handed to libuv and the operating system.`,

  why: `Understanding the layers lets you predict performance and debug production issues:

- A slow request might be slow because the **call stack is busy** (CPU-bound code), because the **thread pool is saturated** (too many concurrent \`fs\` or \`crypto\` calls), or because the **remote service** is slow. Each needs a different fix.
- Memory problems live in V8's **heap** (JS objects) or **outside** it (Buffers, native addons), and are diagnosed with different tools.
- It explains why \`await\` does not create threads, why \`JSON.parse\` on a 200 MB string freezes a server, and why Node can still handle many sockets at once.`,

  how: `Take \`fs.readFile("data.json", cb)\`:

1. Your code calls \`readFile\`. A frame is pushed on the **call stack**; Node's JS library validates arguments.
2. The library calls a **C++ binding**, which creates a libuv request (\`uv_fs_t\`) and submits it to libuv's **thread pool**, because most operating systems lack a portable non-blocking file API.
3. \`readFile\` returns immediately. The stack unwinds and your program continues; the main thread is free to run other callbacks.
4. A thread-pool worker performs the blocking \`open\`/\`read\`/\`close\` system calls.
5. When done, the worker signals the event loop. In the **poll phase** the loop picks up the completion and calls back into JavaScript via the binding.
6. Your callback \`cb(err, data)\` is pushed onto the now-empty call stack and runs to completion.

Network I/O is different: sockets are **non-blocking at the OS level**. libuv registers them with **epoll** (Linux), **kqueue** (macOS/BSD) or **IOCP** (Windows) and the OS notifies the loop when data arrives, so no extra thread is needed per connection.`,

  subtopics: [
    {
      title: "V8: the engine",
      body: `V8 parses JavaScript, generates bytecode (Ignition), JIT-compiles hot code (Sparkplug, Maglev, TurboFan) and runs it. It also owns the **heap** where JS objects live and runs the **garbage collector** (Orinoco: a generational, mostly concurrent and parallel collector).

V8 knows nothing about files, sockets or timers. Even \`setTimeout\` is not part of V8: Node implements it on top of libuv timers. An embedder such as Node provides those features and tells V8 when to run microtasks.`,
    },
    {
      title: "libuv: the event loop and async I/O",
      body: `libuv was written for Node and is now used by other projects too. It provides:

- The **event loop** (\`uv_run\`) with its phases (covered in detail in the *Event loop* module).
- Non-blocking **TCP/UDP/pipes/TTY** via epoll, kqueue, event ports or IOCP.
- A **thread pool** (default **4** threads, configurable with \`UV_THREADPOOL_SIZE\` up to 1024) for work the OS cannot do asynchronously: file system operations, \`dns.lookup\`, and CPU-heavy \`crypto\` and \`zlib\` functions.
- Timers, signals, child processes and file-system watching.`,
    },
    {
      title: "Bindings and the JavaScript standard library",
      body: `Node's public API is mostly JavaScript in \`lib/\`. For example, \`lib/fs.js\` validates arguments and then calls \`binding.open(...)\`, a C++ function in \`src/node_file.cc\` that issues a libuv request. *Native addons* (\`.node\` files built with Node-API) use the same mechanism to expose C/C++/Rust code to JavaScript, which is how packages like \`bcrypt\` or \`sharp\` work.`,
    },
    {
      title: "One call stack, run-to-completion",
      body: `Every callback Node runs (a request handler, a timer, a resolved promise continuation) executes on the same call stack and **runs to completion**: nothing else in your JavaScript can interrupt it. This removes data races on ordinary variables (no locks needed) but means a callback that takes 500 ms delays *every* other pending callback by 500 ms.

**Concurrency** (many operations in progress at once) comes from overlapping waits. **Parallelism** (multiple things executing at the same instant) only happens inside libuv's threads, the OS kernel, or explicit worker threads and processes.`,
      code: {
        language: "javascript",
        code: `let counter = 0;
// Even with 10,000 concurrent requests, this increment is never torn:
// each handler runs to completion before the next callback starts.
server.on("request", (req, res) => {
  counter++;
  res.end(String(counter));
});`,
      },
    },
  ],

  syntax: {
    body: "You can inspect the versions of each layer bundled into your Node binary:",
    code: {
      language: "javascript",
      code: `console.log(process.versions);
// {
//   node: '24.x.y', v8: '13.6.x', uv: '1.5x.x', zlib: '...', ares: '...',
//   llhttp: '9.x', openssl: '3.x', simdutf: '...', ada: '...', icu: '...', ...
// }
console.log(process.versions.v8, process.versions.uv);`,
    },
  },

  examples: [
    {
      id: "callback-after-stack",
      title: "Callbacks wait for the call stack to empty",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function handleRequest(id) {
  console.log("start handling", id);
  // Simulate async I/O: the callback is queued, not run now.
  setTimeout(() => console.log("I/O finished for", id), 0);
  console.log("returned from handler", id);
}

handleRequest(1);
handleRequest(2);
console.log("main script done (stack empty next)");`,
      expectedOutput: `start handling 1
returned from handler 1
start handling 2
returned from handler 2
main script done (stack empty next)
I/O finished for 1
I/O finished for 2`,
      explanation: "Both handlers start their \"I/O\" and return immediately. The completion callbacks only run once the main script has finished and the call stack is empty. This is exactly how Node serves request 2 while request 1 is still waiting for its database or file.",
    },
    {
      id: "concurrency-vs-blocking",
      title: "Overlapping waits vs blocking the single thread",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function ioBound(name) {
  await wait(100); // waiting does not occupy the thread
  return name;
}

function cpuBound(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {} // occupies the thread
}

let start = Date.now();
await Promise.all([ioBound("a"), ioBound("b"), ioBound("c")]);
const ioElapsed = Date.now() - start;
console.log("3 waits of 100ms overlapped:", ioElapsed < 250);

start = Date.now();
cpuBound(60); cpuBound(60); cpuBound(60);
const cpuElapsed = Date.now() - start;
console.log("3 CPU tasks of 60ms ran one after another:", cpuElapsed >= 180);`,
      expectedOutput: `3 waits of 100ms overlapped: true
3 CPU tasks of 60ms ran one after another: true`,
      explanation: "Three 100 ms waits complete in about 100 ms total because the thread is idle while waiting: that is non-blocking concurrency. Three 60 ms CPU loops take at least 180 ms because they all need the one thread. Booleans are printed instead of exact times so the output is deterministic.",
    },
    {
      id: "readfile-journey",
      title: "Advanced: following fs.readFile through the layers",
      level: "advanced",
      language: "javascript",
      code: `import { readFile } from "node:fs";

console.log("1. calling readFile");
readFile(new URL("./data.txt", import.meta.url), "utf8", (err, text) => {
  // 4. runs in the poll phase after a thread-pool worker finished the read
  console.log("4. callback:", err ? err.code : text.trim());
});
console.log("2. readFile returned (request queued in libuv thread pool)");
setTimeout(() => console.log("3. a timer can run while the file is being read"), 0);

// Typical output (data.txt contains "hello"):
// 1. calling readFile
// 2. readFile returned (request queued in libuv thread pool)
// 3. a timer can run while the file is being read
// 4. callback: hello`,
      explanation: "The numbering shows the layers at work: the JS library submits a `uv_fs_t` request to the thread pool and returns; the main thread keeps running timers; the completion is delivered in the poll phase. Line 3 usually precedes line 4 because a 0 ms timer is ready immediately while the file read takes a system call round-trip, but that order is not guaranteed for slow timers or a very fast disk cache.",
    },
  ],

  internals: `### How completions get back to JavaScript

libuv keeps a queue of *handles* (long-lived: servers, sockets, timers) and *requests* (one-shot: an \`fs\` read, a DNS lookup). Thread-pool workers push completed requests onto a queue and wake the loop through an internal \`uv_async_t\` (an eventfd or pipe that is itself watched by epoll/kqueue). The poll phase notices the wake-up, runs the C++ completion, and the binding calls into V8 with \`MakeCallback\`.

\`MakeCallback\` matters: after the JS callback returns, Node **drains the \`process.nextTick\` queue and then the V8 microtask queue** before returning to libuv. That is how promise continuations get to run between I/O callbacks.

### Memory layout

- **V8 heap**: JS objects, strings, closures. Limited by \`--max-old-space-size\` and collected by V8's GC.
- **Off-heap**: \`Buffer\`/\`ArrayBuffer\` backing stores, OpenSSL contexts, libuv structures. Counted in \`process.memoryUsage().external\` and \`arrayBuffers\`, not in \`heapUsed\`.

### Threads in a running Node process

A typical process has roughly 7+ OS threads even though your code uses one: the main thread, 4 libuv pool threads (created lazily on first use), V8 platform worker threads for concurrent GC and background compilation, and an inspector thread when debugging.`,

  mistakes: [
    {
      title: "Believing async functions run in parallel threads",
      explanation: "`async`/`await` is syntax over promises. An `async` function that performs CPU work still runs on the main thread and blocks everything else. Only the waiting is non-blocking.",
      wrong: { language: "javascript", code: `app.get("/hash", async (req, res) => {\n  const digest = await slowSyncHash(req.body); // still blocks the thread\n  res.send(digest);\n});` },
      right: { language: "javascript", code: `import { Worker } from "node:worker_threads";\n// or use an async native API that runs in the thread pool:\nimport { scrypt } from "node:crypto";` },
    },
    {
      title: "Assuming one Node process uses only one CPU thread",
      explanation: "Your JavaScript uses one thread, but the process also has libuv pool threads and V8 GC threads. Container CPU limits that are too tight (e.g. 0.25 CPU) can starve GC and the thread pool and cause latency spikes.",
    },
    {
      title: "Using sync APIs in request handlers",
      explanation: "`fs.readFileSync`, `crypto.pbkdf2Sync` and `zlib.gzipSync` run on the main thread and block all other requests. They are fine at startup (loading config) but not per request.",
      wrong: { language: "javascript", code: `server.on("request", (req, res) => {\n  res.end(fs.readFileSync("./big-report.html"));\n});` },
      right: { language: "javascript", code: `server.on("request", async (req, res) => {\n  res.end(await fs.promises.readFile("./big-report.html"));\n});` },
    },
  ],

  bestPractices: [
    "Classify each slow path as CPU-bound or I/O-bound before optimising; the fixes are different.",
    "Use async (callback/promise) versions of `fs`, `crypto` and `zlib` in request paths; reserve `*Sync` APIs for startup scripts and CLIs.",
    "Move sustained CPU work to worker threads or a separate service.",
    "Watch both heap and off-heap memory (`process.memoryUsage()`) in production metrics.",
    "Give containers enough CPU for GC and the thread pool, not just for the JS thread.",
  ],

  interview: [
    {
      question: "Describe the architecture of Node.js.",
      answer: "Node is layered: your JavaScript and Node's JS standard library run on V8, which parses, JIT-compiles, executes and garbage-collects. C++ bindings connect the JS library to native code. libuv provides the event loop, non-blocking network I/O through epoll/kqueue/IOCP and a thread pool for file system, DNS lookup, crypto and zlib work. Other native libraries include OpenSSL, llhttp, zlib and c-ares.",
      level: "intermediate",
    },
    {
      question: "If Node is single-threaded, how does it handle 10,000 concurrent connections?",
      answer: "Only JavaScript execution is single-threaded. Sockets are registered with the OS event notification mechanism (epoll/kqueue/IOCP); the OS tells libuv which sockets are ready, and Node runs the corresponding callbacks one at a time. Because each callback is short and nothing blocks while waiting, one thread can multiplex thousands of connections. Throughput drops if callbacks do heavy CPU work.",
      level: "intermediate",
    },
    {
      question: "What is the difference between concurrency and parallelism in the context of Node?",
      answer: "Concurrency means multiple operations are in progress at overlapping times, e.g. many requests waiting on I/O while the event loop serves others. Parallelism means executing at the same instant on different cores. Node's JavaScript gives concurrency on one thread; parallelism happens in libuv's thread pool, the kernel, worker threads, child processes or cluster workers.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "finish-times",
      title: "Model a single-threaded server",
      difficulty: "medium",
      language: "javascript",
      prompt: `All requests arrive at time 0. Each request first needs \`cpu\` ms of work on the single JavaScript thread, then waits \`io\` ms for a database (the wait does not use the thread). The thread processes CPU work in arrival order, one request at a time. Write \`finishTimes(requests)\` returning the time at which each request finishes.

Example: \`[{ cpu: 10, io: 100 }, { cpu: 10, io: 100 }]\` → \`[110, 120]\`: request 2's CPU work starts at 10 ms (after request 1's), and both waits overlap.`,
      requirements: ["CPU work is serial in array order", "I/O waits overlap freely", "Return an array of numbers in the original order"],
      input: "finishTimes([{ cpu: 10, io: 100 }, { cpu: 10, io: 100 }])",
      expectedOutput: "[110, 120]",
      starter: `function finishTimes(requests) {
  // Naive model: everything is sequential, as in a blocking server.
  let t = 0;
  return requests.map((r) => {
    t += r.cpu + r.io;
    return t;
  });
}
`,
      hints: [
        "Keep a clock `cpuFreeAt` for when the thread becomes free.",
        "Each request's CPU work ends at `cpuFreeAt + r.cpu`; that becomes the new `cpuFreeAt`.",
        "The request finishes at its CPU end time plus its own `io`; I/O never advances `cpuFreeAt`.",
      ],
      tests: [
        { description: "two equal requests overlap their I/O", call: "finishTimes([{ cpu: 10, io: 100 }, { cpu: 10, io: 100 }])", expected: [110, 120] },
        { description: "a CPU-heavy request delays later ones", call: "finishTimes([{ cpu: 200, io: 5 }, { cpu: 1, io: 5 }])", expected: [205, 206] },
        { description: "empty input", call: "finishTimes([])", expected: [] },
        { description: "pure I/O requests all finish together", call: "finishTimes([{ cpu: 0, io: 50 }, { cpu: 0, io: 50 }, { cpu: 0, io: 50 }])", expected: [50, 50, 50], hidden: true },
      ],
      solution: `function finishTimes(requests) {
  let cpuFreeAt = 0;
  return requests.map((r) => {
    cpuFreeAt += r.cpu;        // CPU work is serialised on the one thread
    return cpuFreeAt + r.io;   // waiting overlaps with other requests
  });
}`,
      explanation: "The single JavaScript thread is a shared resource: CPU time accumulates across requests. I/O waits do not consume the thread, so they overlap. The second test shows the classic Node failure mode: one 200 ms CPU-bound request delays an otherwise 6 ms request to 206 ms.",
    },
    {
      kind: "code",
      id: "classify-layer",
      title: "Which layer does the work?",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`whoDoesTheWork(op)\` returning where the actual work for an operation happens in Node.js: \`"main-thread"\`, \`"thread-pool"\` or \`"os-async"\`.

- \`"main-thread"\`: \`JSON.parse\`, \`crypto.createHash\` (hash.update is synchronous), \`fs.readFileSync\`, \`Array.prototype.sort\`
- \`"thread-pool"\`: \`fs.readFile\`, \`dns.lookup\`, \`crypto.pbkdf2\`, \`crypto.scrypt\`, \`zlib.gzip\`
- \`"os-async"\`: \`net.connect\`, \`http.request\`, \`dns.resolve\`, \`server.listen\`

Return \`"unknown"\` for anything else.`,
      requirements: ["Handle every listed operation", "Return \"unknown\" for unlisted names"],
      starter: `function whoDoesTheWork(op) {
  return "main-thread";
}
`,
      hints: [
        "A lookup object (or Map) from operation name to category is clearer than a long if/else chain.",
        "`dns.lookup` uses getaddrinfo (blocking, so thread pool); `dns.resolve` uses c-ares over UDP sockets (OS async).",
      ],
      tests: [
        { description: "fs.readFile uses the thread pool", call: `whoDoesTheWork("fs.readFile")`, expected: "thread-pool" },
        { description: "http.request is OS async", call: `whoDoesTheWork("http.request")`, expected: "os-async" },
        { description: "JSON.parse is main thread", call: `whoDoesTheWork("JSON.parse")`, expected: "main-thread" },
        { description: "dns.lookup vs dns.resolve", call: `[whoDoesTheWork("dns.lookup"), whoDoesTheWork("dns.resolve")]`, expected: ["thread-pool", "os-async"] },
        { description: "unknown op", call: `whoDoesTheWork("fs.teleport")`, expected: "unknown", hidden: true },
      ],
      solution: `const LAYERS = {
  "JSON.parse": "main-thread",
  "crypto.createHash": "main-thread",
  "fs.readFileSync": "main-thread",
  "Array.prototype.sort": "main-thread",
  "fs.readFile": "thread-pool",
  "dns.lookup": "thread-pool",
  "crypto.pbkdf2": "thread-pool",
  "crypto.scrypt": "thread-pool",
  "zlib.gzip": "thread-pool",
  "net.connect": "os-async",
  "http.request": "os-async",
  "dns.resolve": "os-async",
  "server.listen": "os-async",
};

function whoDoesTheWork(op) {
  return LAYERS[op] ?? "unknown";
}`,
      explanation: "Network sockets are natively non-blocking, so libuv only waits for OS readiness notifications. File system calls, `getaddrinfo` and heavy crypto/zlib functions are blocking at the OS level, so libuv runs them on its thread pool. Synchronous functions always run on the main thread, whatever they do internally.",
    },
  ],

  quiz: [
    {
      id: "q-v8-role",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are responsibilities of V8 inside Node.js? (Select all that apply)",
      options: ["JIT-compiling JavaScript", "Garbage collection of JS objects", "Reading files asynchronously", "Implementing setTimeout", "Running the microtask queue when asked by the embedder"],
      answers: [0, 1, 4],
      optionNotes: [null, null, "File I/O is libuv's job (thread pool).", "Timers are implemented by Node on top of libuv.", null],
      explanation: "V8 compiles and executes JavaScript, manages the heap and runs microtasks when Node asks it to. Timers, files and sockets are provided by Node and libuv.",
    },
    {
      id: "q-socket-thread",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Each open TCP connection in a Node.js server uses one libuv thread-pool thread while it waits for data.",
      answer: false,
      explanation: "Sockets are non-blocking and multiplexed with epoll/kqueue/IOCP on the event-loop thread. The thread pool is used for file system, `dns.lookup`, crypto and zlib work.",
    },
    {
      id: "q-order",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is printed?",
      code: { language: "javascript", code: `setTimeout(() => console.log("A"), 0);\nfor (let i = 0; i < 1e6; i++) {}\nconsole.log("B");` },
      options: ["A B", "B A", "Only B", "It depends on CPU speed"],
      answer: 1,
      explanation: "The timer callback cannot run until the synchronous code (including the loop) finishes and the call stack is empty.",
    },
    {
      id: "q-default-pool",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "How many threads does libuv's thread pool have by default? (number)",
      accepted: ["4", "four"],
      explanation: "The default is 4, configurable with the `UV_THREADPOOL_SIZE` environment variable (max 1024) before the pool is first used.",
    },
  ],

  recap: [
    "Layers: your JS → Node's JS library → C++ bindings → V8 (execute + GC) and libuv (loop, async I/O, thread pool) + OpenSSL, llhttp, zlib, c-ares.",
    "Network I/O uses OS readiness notification (epoll/kqueue/IOCP); file system, dns.lookup, crypto and zlib use the 4-thread pool.",
    "Your JavaScript runs on one call stack; each callback runs to completion.",
    "Concurrency comes from overlapping waits; CPU work is serialised and blocks everything.",
    "After every callback from native code, Node drains nextTick and microtask queues.",
  ],

  flashcards: [
    { id: "fc-layers", kind: "concept", front: "Name the two core native components of Node.js and their roles.", back: "**V8**: parses, compiles, runs JS and garbage-collects. **libuv**: event loop, non-blocking I/O, thread pool, timers." },
    { id: "fc-pool-ops", kind: "definition", front: "Which operations use libuv's thread pool?", back: "File system calls, `dns.lookup`, async `crypto` (pbkdf2, scrypt, randomBytes…) and async `zlib`." },
    { id: "fc-rtc", kind: "concept", front: "What does run-to-completion mean?", back: "A JS callback runs until it returns; no other JS callback can interrupt it. No data races, but long callbacks block everything." },
    { id: "fc-epoll", kind: "interview", front: "How does libuv wait on thousands of sockets with one thread?", back: "It registers them with the OS readiness API (epoll on Linux, kqueue on macOS, IOCP on Windows) and processes ready ones in the poll phase." },
  ],

  references: [
    { label: "Node.js: Don't block the event loop (or the worker pool)", url: "https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop" },
    { label: "libuv design overview", url: "https://docs.libuv.org/en/v1.x/design.html" },
    { label: "V8 documentation", url: "https://v8.dev/docs" },
  ],
};

const introduction: Module = {
  slug: "introduction",
  title: "Introduction and Architecture",
  level: "beginner",
  introduction: `This module explains what Node.js is, which problems it solves well, and how its pieces fit together: V8 for running JavaScript, libuv for the event loop and asynchronous I/O, and the C++ bindings that connect them. You will also learn the modern Node 24 workflow: \`--watch\`, \`--env-file\`, native TypeScript type stripping and the \`node:\` prefix.`,
  objectives: [
    "Explain the difference between JavaScript, V8 and Node.js",
    "Describe Node's layered architecture and the role of V8 and libuv",
    "Explain how a single call stack can serve many concurrent connections",
    "Run Node 24 scripts with built-in tooling instead of extra dependencies",
  ],
  lessons: [whatIsNodejs, nodeArchitecture],
  quiz: [
    {
      id: "m-intro-engine",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which statement best describes Node.js?",
      options: ["A JavaScript framework for building web pages", "A JavaScript runtime built on V8 and libuv", "A new programming language derived from JavaScript", "A package manager for JavaScript"],
      answer: 1,
      explanation: "Node.js is a runtime: it embeds V8 and adds an event loop, async I/O and system APIs. npm is its package manager.",
    },
    {
      id: "m-intro-cpu",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An API endpoint resizes uploaded images synchronously in JavaScript. Under load, unrelated health-check requests start timing out. What is the root cause?",
      options: ["The thread pool is too small", "CPU-bound work blocks the single JavaScript thread", "Health checks are low priority in Node", "V8 runs out of heap memory"],
      answer: 1,
      explanation: "Synchronous CPU work runs on the main thread; while it runs no other callback (including health checks) can execute.",
    },
    {
      id: "m-intro-pool",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which operations are performed on libuv's thread pool? (Select all that apply)",
      options: ["fs.readFile", "Accepting TCP connections", "crypto.pbkdf2", "dns.lookup", "Running a promise .then callback"],
      answers: [0, 2, 3],
      explanation: "File system calls, `dns.lookup` (getaddrinfo) and async crypto run on the pool. TCP uses OS readiness notification; promise callbacks run on the main thread.",
    },
    {
      id: "m-intro-watch",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which Node CLI flag restarts the process when source files change? (include the dashes)",
      accepted: ["--watch"],
      explanation: "`node --watch app.js` restarts on changes to the entry file and its imported modules; it replaces nodemon for most cases.",
    },
  ],
  assignment: {
    title: "Map the layers of a real Node program",
    brief: "Write a small Node 24 script that reads a JSON file, makes an HTTP request with `fetch`, and computes a SHA-256 hash, then document which layer (main thread, thread pool, OS async) performs each step.",
    requirements: [
      "Use `node:fs/promises`, global `fetch` and `node:crypto` with the `node:` prefix",
      "Print `process.versions.node`, `process.versions.v8` and `process.versions.uv` at startup",
      "Run it with `node --watch` and an `--env-file` providing the URL to fetch",
      "Write a short table classifying each operation by layer, with one sentence of justification",
    ],
    acceptanceCriteria: [
      "The script runs on Node 24 without any npm dependencies",
      "The classification correctly places file reads on the thread pool and the fetch socket on OS async I/O",
      "You can explain why the process exits when all work completes",
    ],
    stretchGoals: ["Add a 200 ms busy loop and measure how it delays a concurrent `setTimeout(…, 0)`"],
  },
  summary: [
    "Node.js is a runtime: V8 executes JavaScript, libuv provides the event loop and async I/O.",
    "Your JavaScript runs on one call stack; concurrency comes from non-blocking waits.",
    "File system, dns.lookup, crypto and zlib use libuv's thread pool; sockets use OS readiness APIs.",
    "Node 24 LTS includes `--watch`, `--env-file`, type stripping, `node:test`, `fetch` and a permission model.",
  ],
};

export default introduction;
