import type { Lesson } from "@/types/content";

const enginesAndRuntimes: Lesson = {
  slug: "engines-and-runtimes",
  title: "JavaScript Engines and Runtimes: Browser vs Node.js",
  level: "beginner",
  minutes: 25,
  summary: "Separate the engine that executes JavaScript from the runtime that hosts it, and compare what browsers, Node.js, Deno and Bun each provide.",
  objectives: [
    "Name the major JavaScript engines and where each one is used",
    "Explain the difference between an engine and a runtime (host environment)",
    "Compare the browser and Node.js runtimes: globals, APIs, module systems, security model",
    "Write portable code that detects or injects host capabilities instead of assuming them",
  ],
  keyConcepts: ["Engine", "Runtime / host", "Host APIs", "Global object", "Realm", "libuv", "Event loop", "WinterTC"],

  what: `A **JavaScript engine** is the program that parses, compiles and executes JavaScript code: it implements the ECMAScript specification and manages memory (garbage collection). The engine on its own cannot draw on screen, read files or talk to the network.

A **runtime** (also called a *host environment*) **embeds** an engine and adds everything else a program needs:

- **Host APIs**: the DOM and \`fetch\` in browsers, \`fs\`, \`http\` and \`process\` in Node.js.
- An **event loop** and task queues that decide when callbacks run.
- A **global object** (\`window\` in browser pages, \`global\` in Node.js; \`globalThis\` everywhere).
- A **module loader**, security model and tooling (DevTools, debugger, package manager integration).

So *Chrome* and *Node.js* both use the **V8** engine, but they are very different runtimes.`,

  why: `Most "it works on my machine" problems in JavaScript are really **runtime** problems, not language problems:

- \`ReferenceError: document is not defined\` when a front-end utility is imported on the server during server-side rendering.
- \`require is not defined\` in the browser, or \`Cannot use import statement outside a module\` in Node.js.
- A library that assumes \`process.env\` breaks in an edge runtime or a browser bundle.

Knowing which APIs come from the engine (available everywhere) and which come from the host (available only in some places) lets you write code that runs in the browser, on the server, at the edge and in tests without surprises. It also explains performance characteristics: Node.js is fast at I/O because of its event loop design, not because its engine is different from Chrome's.`,

  how: `When a runtime starts your program it:

1. **Creates an engine instance.** In V8 this is an *isolate*: a separate heap and garbage collector.
2. **Creates a realm** (V8 calls it a *context*): a fresh set of built-ins (\`Array\`, \`Object\`, \`Promise\` …) and a global object.
3. **Installs host bindings**: native C++ (or Rust/Zig) functions exposed to JavaScript as globals or modules, such as \`fetch\`, \`setTimeout\`, \`document\` or \`fs.readFile\`.
4. **Loads and runs your code** in the engine. When your code calls a host API, control passes to native code, which may start background work (a network request, a disk read).
5. **Runs the event loop.** When background work finishes, the host queues a callback; the event loop pushes it onto the engine's call stack once the stack is empty.

The engine only knows how to run JavaScript. **Everything asynchronous, and all input/output, is the host's job.**`,

  subtopics: [
    {
      title: "The major engines",
      body: `| Engine | Written in | Used by |
|---|---|---|
| **V8** | C++ | Chrome, Edge, Opera, Node.js, Deno, Electron, Cloudflare Workers |
| **SpiderMonkey** | C++ / Rust | Firefox |
| **JavaScriptCore** (JSC) | C++ | Safari, all iOS browsers, Bun |
| **Hermes** | C++ | React Native (default since 0.70); compiles to bytecode ahead of time |
| **QuickJS**, **Boa**, **LibJS** | C / Rust / C++ | Embedded scripting, experiments, Ladybird browser |

Historically there were also **Chakra** (Internet Explorer and the original Edge) and Opera's **Carakan**. Since Edge moved to Chromium in 2020, three engines (V8, SpiderMonkey, JSC) run almost all browser JavaScript.

All modern engines follow the same broad design (parser → bytecode interpreter → tiered JIT compilers → garbage collector) covered in *How JavaScript Executes*.`,
    },
    {
      title: "The browser runtime",
      body: `In a browser tab, the engine is embedded in the **rendering engine** (Blink, Gecko, WebKit). The host provides:

- **The DOM and CSSOM**: \`document\`, elements, events, styles.
- **Web APIs**: \`fetch\`, \`setTimeout\`, \`localStorage\`, \`IndexedDB\`, \`WebSocket\`, \`Canvas\`, \`Web Workers\`, \`crypto.subtle\`.
- **Global object**: \`window\` (also reachable as \`self\`, \`frames\` and \`globalThis\`). Each \`<iframe>\` has its own window and therefore its own **realm** with separate built-ins.
- **Event loop** defined by the HTML specification, interleaved with **rendering**: style, layout and paint happen between tasks, which is why long JavaScript tasks freeze the page.
- **Security sandbox**: no file system access, network requests limited by the same-origin policy and CORS, permissions prompts for camera, location and so on.

In a **Web Worker** there is no DOM; the global object is a \`WorkerGlobalScope\` reached via \`self\`. The code playgrounds in this course run in a worker, which is why \`document\` is unavailable there.`,
    },
    {
      title: "The Node.js runtime",
      body: `Node.js embeds V8 and adds:

- **libuv**: a C library providing the event loop, asynchronous file system, network and DNS operations, and a **thread pool** (4 threads by default) for work the OS cannot do asynchronously.
- **Core modules**: \`node:fs\`, \`node:http\`, \`node:path\`, \`node:crypto\`, \`node:stream\`, \`node:worker_threads\`, \`node:test\` and more.
- **Globals**: \`process\`, \`Buffer\`, \`global\` (plus \`globalThis\`), and, in CommonJS files, \`require\`, \`module\`, \`__dirname\`.
- **Two module systems**: CommonJS (\`require\`) and ECMAScript modules (\`import\`), selected by the \`.cjs/.mjs\` extension or \`"type"\` in \`package.json\`.
- **Full system access**: files, processes, sockets and environment variables. Node.js 20+ also offers an opt-in permission model (\`--permission\`).

Modern Node.js also implements many **web-standard APIs**: \`fetch\`, \`URL\`, \`AbortController\`, \`TextEncoder\`, \`structuredClone\`, \`Blob\`, Web Streams and (since 22) a \`WebSocket\` client. This course targets **Node.js 24 LTS**.`,
    },
    {
      title: "Browser vs Node.js at a glance",
      body: `| | Browser | Node.js |
|---|---|---|
| Purpose | Interactive UI | Servers, CLIs, tooling |
| Global object | \`window\` / \`self\` | \`global\` |
| DOM | Yes | No |
| File system | No (only user-picked files) | Yes (\`node:fs\`) |
| Modules | ES modules via \`<script type="module">\` | ES modules and CommonJS |
| Event loop | HTML spec, includes rendering | libuv phases (timers, poll, check …) |
| Environment info | \`navigator\`, \`location\` | \`process.env\`, \`process.argv\` |
| Security | Sandboxed, same-origin policy | Full access as the OS user |
| Updates | Users' browsers, many versions | You choose the exact version |

The last row matters in production: on the server you control the runtime version; in the browser you must support whatever versions your users have.`,
    },
    {
      title: "Other runtimes: Deno, Bun and the edge",
      body: `- **Deno** (V8 + Rust): secure by default (permissions such as \`--allow-net\` must be granted), runs TypeScript directly, web-standard APIs first, and since Deno 2 strong Node.js and npm compatibility.
- **Bun** (JavaScriptCore + Zig): focuses on startup speed and an all-in-one toolkit (runtime, package manager, bundler, test runner) with high Node.js compatibility.
- **Edge runtimes** (Cloudflare Workers, Vercel Edge Functions): V8 *isolates* rather than full processes, so thousands of tenants share one process with very fast cold starts; only web-standard APIs, no \`fs\`.

To keep code portable across all of these, server runtimes are converging on a common **web-interoperable API surface** defined by **WinterTC** (Ecma TC55, formerly the WinterCG community group): \`fetch\`, \`Request/Response\`, \`URL\`, streams, \`crypto\`, \`structuredClone\` and friends.`,
    },
  ],

  syntax: {
    body: "`globalThis` (ES2020) is the one portable way to reach the global object in every runtime. Combine it with optional chaining to probe for host APIs without throwing.",
    code: {
      language: "javascript",
      code: `// Works in browsers, workers, Node.js, Deno and Bun
const g = globalThis;

const inBrowserPage = typeof g.document === "object" && g.window === g;
const nodeVersion = g.process?.versions?.node;   // undefined outside Node-compatible runtimes
const hasFetch = typeof g.fetch === "function";

// Node-only APIs are imported explicitly with the node: prefix:
// import { readFile } from "node:fs/promises";`,
    },
  },

  examples: [
    {
      id: "er-builtins",
      title: "Language built-ins exist in every runtime",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// These come from ECMAScript (and ECMA-402 for Intl), so every
// conforming engine provides them, whatever the host.
const builtins = { Array, Promise, Map, JSON, Math, Intl };

for (const [name, value] of Object.entries(builtins)) {
  console.log(name.padEnd(8), typeof value);
}

// Host APIs are different: this playground runs in a worker,
// so there is no DOM.
console.log("document:", typeof document);`,
      expectedOutput: `Array    function
Promise  function
Map      function
JSON     object
Math     object
Intl     object
document: undefined`,
      explanation: "Constructors such as `Array` are functions; namespaces such as `JSON`, `Math` and `Intl` are plain objects. They are created by the engine for every realm. `typeof` on an undeclared name returns `\"undefined\"` instead of throwing, which makes it a safe probe for host APIs like `document`.",
    },
    {
      id: "er-detect",
      title: "Detecting the runtime from its global object",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function detectRuntime(g) {
  if (g.Deno) return "deno";                   // check before process: Deno 2 also defines it
  if (g.Bun) return "bun";                     // Bun also sets process.versions.node
  if (g.process?.versions?.node) return "node";
  if (g.window === g && typeof g.document === "object") return "browser";
  if (typeof g.importScripts === "function") return "worker";
  return "unknown";
}

// Fake global objects so the example is deterministic
const browserLike = { document: {} };
browserLike.window = browserLike;

console.log(detectRuntime(browserLike));
console.log(detectRuntime({ process: { versions: { node: "24.0.0" } } }));
console.log(detectRuntime({ Bun: {}, process: { versions: { node: "24.3.0" } } }));
console.log(detectRuntime({}));`,
      expectedOutput: `browser
node
bun
unknown`,
      explanation: "Runtimes are identified by the host globals they install. Order matters: Bun and Deno deliberately imitate Node.js (`process.versions.node`) for compatibility, so their own markers must be checked first. Passing the global object as a parameter makes the function testable with fakes; in real code you would call `detectRuntime(globalThis)`. Prefer detecting the specific *capability* you need whenever possible.",
    },
    {
      id: "er-jobs-vs-tasks",
      title: "Engine jobs vs host tasks",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `console.log("1: synchronous code");

setTimeout(() => console.log("4: timer callback (host task)"), 0);

Promise.resolve().then(() => console.log("3: promise reaction (ECMAScript job)"));

console.log("2: still synchronous");`,
      expectedOutput: `1: synchronous code
2: still synchronous
3: promise reaction (ECMAScript job)
4: timer callback (host task)`,
      explanation: "ECMAScript defines promise *jobs*, but it delegates *when* they run to the host through the `HostEnqueuePromiseJob` hook. Both browsers and Node.js run them as **microtasks** immediately after the current synchronous code, before any timer **task**. Timers themselves are entirely a host feature. The Asynchronous JavaScript module covers the event loop in depth.",
    },
    {
      id: "er-common-apis",
      title: "Web-standard APIs shared by browsers and servers",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// structuredClone, URL and TextEncoder are host APIs, but browsers,
// Node.js, Deno, Bun and edge runtimes all implement them.
const original = { user: "ada", tags: new Set(["admin"]), created: new Date(0) };
const copy = structuredClone(original);

copy.tags.add("editor");
console.log(original.tags.size, copy.tags.size);
console.log(copy.created instanceof Date);

const url = new URL("/api/orders?page=2", "https://shop.example.com");
console.log(url.pathname, url.searchParams.get("page"));

console.log(new TextEncoder().encode("héllo").length);`,
      expectedOutput: `1 2
true
/api/orders 2
6`,
      explanation: "`structuredClone` deep-copies objects including `Set`, `Map` and `Date` (unlike `JSON.parse(JSON.stringify(x))`). `URL` parses URLs per the WHATWG URL standard. `TextEncoder` encodes to UTF-8, where `é` takes two bytes, so 5 characters become 6 bytes. Relying on this common set, rather than on Node-only or browser-only APIs, is what makes code portable to edge runtimes.",
    },
    {
      id: "er-inject",
      title: "Real-world: inject host capabilities for portable, testable code",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// The core logic depends only on the capabilities it is given,
// not on window, process or fs directly.
function createLogger({ now, write, level = "info" }) {
  const order = ["debug", "info", "warn", "error"];
  const min = order.indexOf(level);
  const log = (lvl) => (message) => {
    if (order.indexOf(lvl) >= min) {
      write(new Date(now()).toISOString() + " [" + lvl.toUpperCase() + "] " + message);
    }
  };
  return { debug: log("debug"), info: log("info"), warn: log("warn"), error: log("error") };
}

// In production: createLogger({ now: Date.now, write: (l) => process.stdout.write(l + "\\n") })
// In a browser:   createLogger({ now: Date.now, write: console.log })
// In a test, everything is deterministic:
const lines = [];
const logger = createLogger({ now: () => 0, write: (l) => lines.push(l), level: "warn" });

logger.info("server started");     // below the minimum level: ignored
logger.warn("disk 91% full");
logger.error("payment API timeout");
console.log(lines.join("\\n"));`,
      expectedOutput: `1970-01-01T00:00:00.000Z [WARN] disk 91% full
1970-01-01T00:00:00.000Z [ERROR] payment API timeout`,
      explanation: "Instead of reaching for host globals deep inside business logic, pass the host capabilities (clock, output) in as parameters. The same module now runs in Node.js, the browser or an edge function, and tests can supply a fixed clock. This dependency-injection style is how well-designed libraries stay runtime-agnostic.",
    },
  ],

  visualization: {
    id: "node-event-loop",
    caption: "Watch how Node.js hands I/O to libuv and the operating system while V8 keeps running JavaScript on one thread. Notice that callbacks only enter the call stack when it is empty.",
  },

  internals: `### Embedding an engine

V8 exposes a C++ embedding API. A runtime creates:

- an **Isolate**: one independent engine instance with its own heap and garbage collector (one per thread; Node.js worker threads and browser workers each get their own);
- one or more **Contexts** (ECMAScript *realms*): each has its own global object and its own copies of \`Array\`, \`Object\` and every other built-in. A page with an iframe has two realms, which is why \`arr instanceof Array\` can be \`false\` for an array created in the iframe, while \`Array.isArray(arr)\` is still \`true\`;
- **bindings**: native functions registered as JavaScript functions. Calling \`fs.readFile\` in Node.js runs a little JavaScript in \`lib/fs.js\` which calls into C++ bindings that hand the work to libuv.

### Host hooks in the specification

ECMA-262 defines explicit extension points named \`Host…\` operations, such as \`HostEnqueuePromiseJob\` (when promise callbacks run), \`HostLoadImportedModule\` (how \`import\` finds files or URLs) and \`HostEnsureCanCompileStrings\` (whether \`eval\` is allowed, used by Content Security Policy). The HTML standard and Node.js each implement these hooks differently, which is exactly where browsers and Node.js diverge.

### Node.js threads

Your JavaScript runs on the main thread, but a Node.js process also has V8 helper threads (background compilation, concurrent GC) and the libuv thread pool (file system, DNS lookup, \`crypto.pbkdf2\`, \`zlib\`). Network sockets do not use the pool; they use the OS's non-blocking I/O (epoll, kqueue, IOCP).`,

  mistakes: [
    {
      title: "Using browser globals in code that also runs on the server",
      explanation: "With server-side rendering (Next.js, Remix) the same component code runs in Node.js first. Touching `window` or `localStorage` at module load time crashes the render.",
      wrong: { language: "javascript", code: `// Runs on import, on the server too
const theme = localStorage.getItem("theme") ?? "light";` },
      right: { language: "javascript", code: `function readTheme() {
  if (typeof localStorage === "undefined") return "light"; // server
  return localStorage.getItem("theme") ?? "light";
}` },
    },
    {
      title: "Testing for a global with a bare reference",
      explanation: "Reading an undeclared identifier throws a `ReferenceError`. Use `typeof name !== \"undefined\"` or `globalThis.name` to probe safely.",
      wrong: { language: "javascript", code: `if (process) { /* ... */ } // ReferenceError in the browser` },
      right: { language: "javascript", code: `if (typeof process !== "undefined") { /* ... */ }
// or: if (globalThis.process?.versions?.node) { ... }` },
    },
    {
      title: "Blocking the Node.js event loop with synchronous APIs in a server",
      explanation: "Functions such as `fs.readFileSync` or `crypto.pbkdf2Sync` block the only JavaScript thread. That is fine in a CLI script or at startup, but inside a request handler it stalls every other request.",
      wrong: { language: "javascript", code: `app.get("/report", (req, res) => {
  const data = fs.readFileSync("big-report.csv"); // every request waits
  res.send(data);
});` },
      right: { language: "javascript", code: `app.get("/report", async (req, res) => {
  const data = await fs.promises.readFile("big-report.csv");
  res.send(data);
});` },
    },
    {
      title: "Assuming the engine determines API availability",
      explanation: "Chrome and Node.js share V8, but `document` exists only in Chrome and `fs` only in Node.js. Availability is decided by the runtime, so always check the runtime's documentation (MDN for browsers, nodejs.org for Node.js).",
    },
  ],

  bestPractices: [
    "Use `globalThis` instead of `window`, `self` or `global` when you need the global object in shared code.",
    "Keep business logic free of host APIs; inject clocks, storage, loggers and HTTP clients as parameters.",
    "Prefer web-standard APIs (`fetch`, `URL`, `structuredClone`, Web Streams) for code that must run in browsers, Node.js and edge runtimes.",
    "Import Node.js core modules with the `node:` prefix (`node:fs`) so they cannot be confused with npm packages.",
    "Pin the Node.js version for servers (`.nvmrc`, `engines` in `package.json`, Docker base image) and use an LTS release such as Node.js 24.",
  ],

  interview: [
    {
      question: "What is the difference between a JavaScript engine and a runtime?",
      answer: "The engine (V8, SpiderMonkey, JavaScriptCore) parses, compiles and executes ECMAScript and manages memory. A runtime (browser, Node.js, Deno, Bun) embeds an engine and adds host APIs (DOM, `fetch`, `fs`), an event loop, a module loader and a global object. Chrome and Node.js share V8 but are different runtimes.",
      level: "beginner",
    },
    {
      question: "How does Node.js handle I/O if JavaScript is single-threaded?",
      answer: "Node.js delegates I/O to libuv. Network I/O uses the OS's non-blocking mechanisms (epoll, kqueue, IOCP); file system and some CPU-heavy operations use libuv's thread pool. When an operation completes, its callback is queued, and the event loop runs it on the main JavaScript thread once the call stack is empty.",
      level: "intermediate",
    },
    {
      question: "Why might `value instanceof Array` be false for an actual array?",
      answer: "If the array was created in a different realm (an iframe, or a Node.js `vm` context), it inherits from that realm's `Array.prototype`, not the current one. `Array.isArray` checks an internal property instead and works across realms.",
      level: "advanced",
    },
    {
      question: "What are edge runtimes and what constraints do they impose?",
      answer: "Edge runtimes (Cloudflare Workers, Vercel Edge) run JavaScript in lightweight V8 isolates close to users. They start in milliseconds and scale cheaply, but offer only web-standard APIs (no `fs`, limited or no native Node modules), have CPU-time and memory limits, and usually forbid `eval`. Code must be written against the common WinterTC API surface.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "er-ex-detect",
      title: "Detect the runtime",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`detectRuntime(g)\` that receives a global-like object and returns one of \`"deno"\`, \`"bun"\`, \`"node"\`, \`"browser"\`, \`"worker"\` or \`"unknown"\`.

Rules, checked **in this order**:
1. \`g.Deno\` is truthy → \`"deno"\`
2. \`g.Bun\` is truthy → \`"bun"\`
3. \`g.process.versions.node\` is a non-empty string → \`"node"\` (must not throw when \`process\` is missing)
4. \`g.window === g\` and \`g.document\` is an object → \`"browser"\`
5. \`g.importScripts\` is a function → \`"worker"\`
6. otherwise → \`"unknown"\``,
      requirements: ["Follow the order exactly", "Never throw for missing properties", "Return one of the six strings"],
      input: `detectRuntime({ process: { versions: { node: "24.1.0" } } })`,
      expectedOutput: `"node"`,
      starter: `function detectRuntime(g) {
  return "unknown";
}
`,
      hints: [
        "Write one `if` per rule, each with an early `return`.",
        "Optional chaining (`g.process?.versions?.node`) reads nested properties without throwing.",
        "For the browser rule, check both `g.window === g` and `typeof g.document === \"object\"` (and that it is not null).",
      ],
      tests: [
        { description: "node", call: `detectRuntime({ process: { versions: { node: "24.1.0" } } })`, expected: "node" },
        { description: "deno wins even with process defined", call: `detectRuntime({ Deno: {}, process: { versions: { node: "22.0.0" } } })`, expected: "deno" },
        { description: "bun wins over node", call: `detectRuntime({ Bun: {}, process: { versions: { node: "24.3.0" } } })`, expected: "bun" },
        { description: "browser", call: `(() => { const g = { document: {} }; g.window = g; return detectRuntime(g); })()`, expected: "browser" },
        { description: "worker", call: `detectRuntime({ importScripts() {} })`, expected: "worker" },
        { description: "unknown for an empty object", call: `detectRuntime({})`, expected: "unknown" },
        { description: "process without versions is not node", call: `detectRuntime({ process: {} })`, expected: "unknown", hidden: true },
        { description: "window that is not the global object is not a browser", call: `detectRuntime({ window: {}, document: {} })`, expected: "unknown", hidden: true },
      ],
      solution: `function detectRuntime(g) {
  if (g.Deno) return "deno";
  if (g.Bun) return "bun";
  const node = g.process?.versions?.node;
  if (typeof node === "string" && node.length > 0) return "node";
  if (g.window === g && typeof g.document === "object" && g.document !== null) return "browser";
  if (typeof g.importScripts === "function") return "worker";
  return "unknown";
}`,
      explanation: "Runtimes that imitate Node.js for compatibility (Deno 2, Bun) must be ruled out first, otherwise they would be reported as Node.js. Optional chaining stops at the first missing property and yields `undefined` instead of throwing. Checking `g.window === g` distinguishes a real browser global from an object that merely has a `window` property.",
    },
    {
      kind: "code",
      id: "er-ex-env",
      title: "Read configuration portably",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`getEnv(name, g = globalThis)\` that reads an environment variable in any runtime:

- If \`g.Deno?.env?.get\` is a function, return \`g.Deno.env.get(name)\`.
- Otherwise, if \`g.process?.env\` exists, return \`g.process.env[name]\`.
- Otherwise (browsers, edge runtimes) return \`undefined\`.
- If reading throws (Deno throws when the \`--allow-env\` permission is missing), return \`undefined\` instead of crashing.`,
      requirements: ["Support Deno, Node.js-compatible runtimes and browsers", "Never throw", "Return undefined for missing variables"],
      input: `getEnv("PORT", { process: { env: { PORT: "8080" } } })`,
      expectedOutput: `"8080"`,
      starter: `function getEnv(name, g = globalThis) {
  return g.process.env[name];
}
`,
      hints: [
        "Check for Deno first, using optional chaining and `typeof ... === \"function\"`.",
        "Wrap the reading logic in `try { ... } catch { return undefined; }`.",
        "When there is no `process.env`, fall through to `return undefined`.",
      ],
      tests: [
        { description: "Node.js-style env", call: `getEnv("PORT", { process: { env: { PORT: "8080" } } })`, expected: "8080" },
        { description: "Deno-style env", call: `getEnv("PORT", { Deno: { env: { get: (k) => (k === "PORT" ? "3000" : undefined) } } })`, expected: "3000" },
        { description: "browser: no env at all", call: `getEnv("PORT", {}) === undefined`, expected: true },
        { description: "missing variable", call: `getEnv("NOPE", { process: { env: {} } }) === undefined`, expected: true },
        { description: "Deno without permission does not throw", call: `getEnv("PORT", { Deno: { env: { get() { throw new Error("PermissionDenied"); } } } }) === undefined`, expected: true, hidden: true },
      ],
      solution: `function getEnv(name, g = globalThis) {
  try {
    if (typeof g.Deno?.env?.get === "function") {
      return g.Deno.env.get(name);
    }
    if (g.process?.env) {
      return g.process.env[name];
    }
  } catch {
    // e.g. Deno without --allow-env
  }
  return undefined;
}`,
      explanation: "Each runtime exposes configuration differently, so a small adapter hides the differences from the rest of the code. Optional chaining handles missing objects; `try/catch` handles runtimes that refuse access at runtime. Because the global object is a parameter, every branch can be tested with a fake, without needing all three runtimes installed.",
    },
    {
      kind: "self-check",
      id: "er-ex-classify",
      title: "Who provides each API?",
      difficulty: "easy",
      language: "text",
      prompt: `For each identifier below, say whether it comes from **ECMAScript**, the **browser** (web platform), **Node.js**, or is a **web-standard API implemented by both** browsers and Node.js:

\`Array.prototype.map\`, \`document.createElement\`, \`fs.readFile\`, \`fetch\`, \`Promise.all\`, \`process.argv\`, \`localStorage\`, \`URL\`, \`JSON.stringify\`, \`setTimeout\``,
      requirements: ["Classify all ten identifiers", "Explain one case where the answer surprised you"],
      hints: ["If MDN lists it under *JavaScript → Reference → Standard built-in objects*, it is ECMAScript.", "If MDN lists it under *Web APIs*, check nodejs.org to see whether Node.js implements it too."],
      checklist: [
        "ECMAScript: `Array.prototype.map`, `Promise.all`, `JSON.stringify`",
        "Browser only: `document.createElement`, `localStorage`",
        "Node.js only: `fs.readFile`, `process.argv`",
        "Both (web-standard, implemented by Node.js too): `fetch`, `URL`, `setTimeout` (Node.js's timers return objects rather than numbers)",
      ],
      solution: "ECMAScript: Array.prototype.map, Promise.all, JSON.stringify. Browser: document.createElement, localStorage. Node.js: fs.readFile, process.argv. Both: fetch (Node 18+), URL, setTimeout (a host API in both; Node's version returns a Timeout object).",
      explanation: "The language defines data structures and control flow; everything that touches the outside world (time, network, storage, files, UI) comes from the host. Many web APIs are now implemented by Node.js as well, which is why `fetch` and `URL` work in both.",
    },
  ],

  quiz: [
    {
      id: "er-q-engine",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which engine does Node.js use?",
      options: ["SpiderMonkey", "JavaScriptCore", "V8", "Hermes"],
      answer: 2,
      optionNotes: ["SpiderMonkey powers Firefox.", "JavaScriptCore powers Safari and Bun.", null, "Hermes is used by React Native."],
      explanation: "Node.js embeds Google's V8 engine, the same engine used by Chrome and Edge, and adds libuv and its own core modules.",
    },
    {
      id: "er-q-fs",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Because Chrome and Node.js share the V8 engine, `require(\"fs\")` also works in a Chrome tab.",
      answer: false,
      explanation: "`require` and `fs` are provided by the Node.js runtime, not by V8. A browser tab has no file system API of that kind.",
    },
    {
      id: "er-q-ssr",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This module works in the browser but crashes during server-side rendering. Why?",
      code: { language: "javascript", code: `const width = window.innerWidth;\nexport function isMobile() {\n  return width < 768;\n}` },
      options: [
        "`innerWidth` is misspelled",
        "`window` does not exist in Node.js, and it is read as soon as the module is imported",
        "`export` is not allowed in Node.js",
        "Arrow functions are required for exports",
      ],
      answer: 1,
      explanation: "Module top-level code runs on import. On the server there is no `window`, so the first line throws a `ReferenceError`. Read browser globals lazily inside functions and guard with `typeof window !== \"undefined\"`.",
    },
    {
      id: "er-q-libuv",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these does Node.js add on top of V8? (Select all that apply)",
      options: ["The libuv event loop and thread pool", "`Array.prototype.map`", "The `process` object", "The `node:fs` module", "Garbage collection"],
      answers: [0, 2, 3],
      optionNotes: [null, "Array methods are part of ECMAScript and implemented by V8.", null, null, "Garbage collection is done by the engine (V8's Orinoco GC)."],
      explanation: "V8 provides the language and memory management. Node.js adds libuv, core modules such as `fs` and `http`, and globals like `process` and `Buffer`.",
    },
    {
      id: "er-q-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is the output order?",
      code: { language: "javascript", code: `setTimeout(() => console.log("T"), 0);\nPromise.resolve().then(() => console.log("P"));\nconsole.log("S");` },
      options: ["T P S", "S T P", "S P T", "P S T"],
      answer: 2,
      explanation: "Synchronous code runs first. Promise reactions run as microtasks right after it; the timer callback is a host task that runs later.",
    },
    {
      id: "er-q-globalthis",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which identifier refers to the global object in every modern runtime (browser, worker, Node.js, Deno, Bun)?",
      accepted: ["globalThis"],
      explanation: "`globalThis` was standardised in ES2020 precisely because `window`, `self` and `global` each only work in some environments.",
    },
  ],

  recap: [
    "An engine executes ECMAScript; a runtime embeds an engine and adds host APIs, an event loop and a global object.",
    "V8 (Chrome, Node.js, Deno), SpiderMonkey (Firefox) and JavaScriptCore (Safari, Bun) are the main engines.",
    "Browsers provide the DOM and Web APIs inside a security sandbox; Node.js provides libuv, `fs`, `process` and full system access.",
    "Many web-standard APIs (`fetch`, `URL`, `structuredClone`) now work in both, forming the WinterTC common surface.",
    "Write portable code with `globalThis`, `typeof` checks and injected capabilities.",
  ],

  flashcards: [
    { id: "er-fc-runtime", kind: "definition", front: "What is a JavaScript runtime?", back: "A host environment that embeds an engine and adds host APIs, an event loop, a module loader and a global object (e.g. a browser, Node.js, Deno, Bun)." },
    { id: "er-fc-libuv", kind: "concept", front: "What is libuv?", back: "The C library under Node.js that provides the event loop, async I/O and a thread pool (4 threads by default)." },
    { id: "er-fc-realm", kind: "concept", front: "What is a realm?", back: "A global environment with its own global object and set of built-ins. Each iframe, worker or `vm` context has its own realm." },
    { id: "er-fc-probe", kind: "syntax", front: "How do you check for a global without risking a ReferenceError?", back: "`typeof name !== \"undefined\"` or `globalThis.name !== undefined`." },
    { id: "er-fc-bun", kind: "interview", front: "Which engine does Bun use?", back: "JavaScriptCore (Safari's engine). Deno and Node.js use V8." },
  ],

  references: [
    { label: "MDN: JavaScript technologies overview", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/JavaScript_technologies_overview" },
    { label: "Node.js: Introduction to Node.js", url: "https://nodejs.org/en/learn/getting-started/introduction-to-nodejs" },
    { label: "Node.js: Differences between Node.js and the browser", url: "https://nodejs.org/en/learn/getting-started/differences-between-nodejs-and-the-browser" },
    { label: "V8 documentation: embedding", url: "https://v8.dev/docs/embed" },
    { label: "WinterTC (Ecma TC55)", url: "https://wintertc.org/" },
  ],
};

export default enginesAndRuntimes;
