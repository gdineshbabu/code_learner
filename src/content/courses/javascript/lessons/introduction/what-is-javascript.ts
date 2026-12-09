import type { Lesson } from "@/types/content";

const whatIsJavaScript: Lesson = {
  slug: "what-is-javascript",
  title: "What Is JavaScript? History, ECMAScript and TC39",
  level: "beginner",
  minutes: 20,
  summary: "What kind of language JavaScript is, how it grew from a 10-day prototype into the language of the web, and how ECMAScript and TC39 evolve it every year.",
  objectives: [
    "Describe JavaScript's defining characteristics: dynamic, weakly typed, multi-paradigm, prototype-based, garbage-collected",
    "Summarise the key milestones in JavaScript's history and why they still affect the language today",
    "Explain the relationship between JavaScript, ECMAScript (ECMA-262) and TC39",
    "Describe the TC39 stage process and use feature detection instead of version checks",
  ],
  keyConcepts: ["Dynamic typing", "First-class functions", "Prototypes", "ECMAScript / ECMA-262", "TC39 stages", "Backwards compatibility", "Feature detection"],

  what: `**JavaScript** is a high-level, general-purpose programming language. It is the only language every web browser runs natively, and through runtimes such as Node.js, Deno and Bun it also powers servers, command-line tools, desktop apps and edge functions.

Its defining characteristics:

- **Dynamically typed**: variables do not have types, *values* do. The same variable can hold a number and later a string.
- **Weakly typed**: operators convert (coerce) values between types automatically, e.g. \`"5" * 2\` is \`10\`.
- **Multi-paradigm**: you can write imperative, object-oriented (prototype-based) and functional code. Functions are **first-class values**.
- **Garbage-collected**: memory is allocated and freed for you.
- **Single-threaded with an event loop**: your code runs on one thread, and asynchronous work is scheduled with callbacks, promises and \`async/await\`.

**ECMAScript** is the name of the *standard* that defines the language. JavaScript is the most widely used implementation of it.`,

  why: `Knowing what JavaScript is (and is not) prevents a whole class of confusion that slows developers down:

- You can tell **language features** (\`Array.prototype.map\`, \`Promise\`, classes) apart from **environment features** (\`document\`, \`fetch\`, \`fs\`). That tells you where to look for documentation and why code fails when moved between browser and server.
- History explains the **odd parts** you will meet: \`typeof null === "object"\`, \`var\` scoping and loose equality all exist because the web can never break old pages.
- Understanding the **yearly ECMAScript releases** and the TC39 process tells you whether a feature is safe to use in production, needs a polyfill, or is still an experiment.`,

  how: `JavaScript evolves through a well-defined pipeline:

1. **TC39** (Technical Committee 39 of Ecma International) is the group of browser vendors, companies and invited experts that designs the language.
2. Ideas move through **stages 0 → 4** as proposals. Each stage requires more evidence: a champion, a precise spec text, tests, and finally two shipping implementations.
3. Every **June**, Ecma International publishes a new edition of **ECMA-262** containing everything that reached stage 4 that year (ES2015, ES2016, … ES2025).
4. **Engines** (V8, SpiderMonkey, JavaScriptCore) implement the spec, often shipping features as soon as they reach stage 3 or 4, so you rarely wait for the official edition.
5. **Hosts** (browsers, Node.js) add their own APIs on top: the DOM and \`fetch\` come from WHATWG/W3C specs, \`fs\` and \`process\` from Node.js.

The golden rule of the process is **"don't break the web"**: once a behaviour ships and pages depend on it, it is practically never removed.`,

  subtopics: [
    {
      title: "A short history of JavaScript",
      body: `- **1995**: Brendan Eich creates the language at Netscape in about ten days. It is called *Mocha*, then *LiveScript*, and finally ships as **JavaScript** in Netscape Navigator 2.0. The name was a marketing tie-in with Java; the languages are unrelated.
- **1996**: Microsoft ships a compatible implementation called *JScript* in Internet Explorer 3. Netscape submits the language to **Ecma International** for standardisation.
- **1997–1999**: ECMAScript 1, 2 and 3 are published. ES3 (1999) adds regular expressions and \`try/catch\` and becomes the baseline for a decade.
- **2008**: The ambitious **ES4** (classes, optional types, packages) is abandoned after years of disagreement.
- **2009**: **ES5** adds strict mode, \`JSON\`, \`Array.prototype.forEach/map/filter\` and property descriptors. Node.js is released the same year.
- **2015**: **ES2015 (ES6)** is the largest update ever: \`let/const\`, arrow functions, classes, modules, promises, template literals, destructuring, \`Map/Set\`, generators.
- **2016 onwards**: a **new edition every year**, named after the year (ES2016, ES2017 with \`async/await\`, ES2020 with \`??\` and optional chaining, ES2022 with top-level \`await\` and class fields, ES2025 with iterator helpers and new \`Set\` methods).

> [!NOTE]
> "JavaScript" is a trademark (held by Oracle since it acquired Sun). That is one reason the standard is named *ECMAScript*.`,
    },
    {
      title: "ECMAScript, ECMA-262 and what the spec does not include",
      body: `**ECMA-262** is the document that defines ECMAScript: syntax, types, operators, the semantics of every statement and the built-in objects (\`Object\`, \`Array\`, \`Promise\`, \`Map\`, \`JSON\`, \`Math\`, \`Intl\` is a separate spec, ECMA-402).

It deliberately says **nothing** about input/output. There is no \`console\`, no \`setTimeout\`, no DOM, no files and no network in the language itself. Those are **host APIs**, provided by the environment:

| Comes from | Examples |
|---|---|
| ECMAScript (ECMA-262) | \`Array\`, \`Promise\`, \`class\`, \`JSON.parse\`, \`Map\`, \`Symbol\` |
| ECMA-402 (Intl) | \`Intl.NumberFormat\`, \`Intl.DateTimeFormat\` |
| WHATWG / W3C web specs | \`document\`, \`fetch\`, \`setTimeout\`, \`localStorage\` |
| Node.js | \`fs\`, \`process\`, \`Buffer\`, \`require\` |

This split is covered in depth in the next lesson, *Engines and Runtimes*.`,
    },
    {
      title: "TC39 and the stage process",
      body: `Every new feature goes through stages:

| Stage | Meaning |
|---|---|
| 0 | Idea, not yet formally considered |
| 1 | Proposal: the committee agrees the problem is worth solving |
| 2 | Draft: the preferred solution and initial spec text exist |
| 2.7 | Approved in principle; waiting for tests and validation (a newer stage, added between 2 and 3) |
| 3 | Candidate: spec complete, engines implement and ship it |
| 4 | Finished: tests in **Test262** and two compatible shipping implementations; included in the next edition |

Proposals are developed in public on GitHub (\`github.com/tc39/proposals\`). As a rule of thumb, **stage 3 features may still change** and should only be used behind a transpiler or with care; **stage 4 features** are safe once your target environments support them.`,
    },
    {
      title: "\"Don't break the web\": why quirks are permanent",
      body: `Billions of pages were written against older behaviour, and browsers cannot ask them all to update. So the committee almost never removes or changes existing semantics. Instead it **adds** better alternatives:

- \`var\` stayed, \`let\` and \`const\` were added.
- \`==\` stayed, \`===\` and \`Object.is\` exist alongside it.
- Sloppy mode stayed, **strict mode** (\`"use strict"\`) and modules (which are always strict) opt into stricter rules.
- \`typeof null === "object"\` is a bug from the very first implementation; a proposal to fix it was rejected because it broke existing sites.

Even method names are chosen to avoid collisions with old libraries: \`Array.prototype.flatten\` was renamed \`flat\` because an old version of MooTools defined an incompatible \`flatten\` (the "SmooshGate" episode in 2018).`,
    },
    {
      title: "Where JavaScript is used today",
      body: `- **Browsers**: every interactive web page and single-page application.
- **Servers**: Node.js (and Deno, Bun) for APIs, real-time apps and server-side rendering (Next.js, Remix).
- **Tooling**: bundlers, linters, test runners and CLIs are frequently written in JavaScript or TypeScript.
- **Mobile and desktop**: React Native, Electron (VS Code, Slack, Discord), Tauri front-ends.
- **Edge and serverless**: Cloudflare Workers, Vercel and Netlify functions, AWS Lambda.
- **Embedded scripting**: databases (MongoDB shell), design tools (Figma plugins), and games.

**TypeScript** is a typed superset of JavaScript that compiles (or has its types stripped) to plain JavaScript; it does not replace the runtime language.`,
    },
  ],

  syntax: {
    body: "There is no single 'JavaScript syntax' to learn for this lesson, but these lines show the characteristics described above in action: dynamic types, first-class functions and prototype-based objects.",
    code: {
      language: "javascript",
      code: `let value = 42;          // a number...
value = "forty-two";     // ...now a string: types belong to values

const shout = (s) => s.toUpperCase() + "!";
const apply = (fn, x) => fn(x);   // functions are values
apply(shout, "hello");            // "HELLO!"

const animal = { speak() { return "..."; } };
const dog = Object.create(animal); // dog's prototype is animal
dog.speak();                       // "..." found via the prototype chain`,
    },
  },

  examples: [
    {
      id: "wij-dynamic",
      title: "Dynamic and weak typing",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let item = 10;
console.log(typeof item, item);

item = "10";
console.log(typeof item, item);

// Weak typing: operators coerce operands
console.log("10" * 2);   // string coerced to number
console.log("10" + 2);   // number coerced to string
console.log(true + 1);   // true becomes 1`,
      expectedOutput: `number 10
string 10
20
102
2`,
      explanation: "The variable `item` has no type of its own; `typeof` reports the type of the value it currently holds. Operators such as `*` and `+` coerce their operands, and `+` prefers string concatenation when either side is a string. The *Type Conversion and Coercion* lesson explains the exact rules.",
    },
    {
      id: "wij-first-class",
      title: "Functions are first-class values",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function double(n) {
  return n * 2;
}

const operations = [double, (n) => n + 1, Math.sqrt];

for (const op of operations) {
  console.log(op.name || "(anonymous)", op(16));
}

// Functions can be passed to other functions and returned from them
const twice = (fn) => (x) => fn(fn(x));
console.log(twice(double)(3));`,
      expectedOutput: `double 32
(anonymous) 17
sqrt 4
12`,
      explanation: "Functions can be stored in arrays, passed as arguments and returned from other functions. `twice` takes a function and returns a new one. This 'functions as values' idea, inherited from Scheme, is the foundation of callbacks, higher-order functions and closures later in the course.",
    },
    {
      id: "wij-prototypes",
      title: "Objects inherit from other objects",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const vehicle = {
  wheels: 4,
  describe() {
    return this.name + " has " + this.wheels + " wheels";
  },
};

const bike = Object.create(vehicle); // bike -> vehicle -> Object.prototype
bike.name = "Bike";
bike.wheels = 2;                     // own property shadows the inherited one

const car = Object.create(vehicle);
car.name = "Car";

console.log(bike.describe());
console.log(car.describe());
console.log(Object.getPrototypeOf(car) === vehicle);
console.log(Object.hasOwn(car, "wheels"));`,
      expectedOutput: `Bike has 2 wheels
Car has 4 wheels
true
false`,
      explanation: "JavaScript's object model is **prototype-based** (inspired by the Self language): objects link directly to other objects. `car` has no `wheels` of its own, so the lookup continues to its prototype `vehicle`. The `class` syntax added in ES2015 is built on exactly this mechanism, as the Objects and Prototypes modules show.",
    },
    {
      id: "wij-feature-detect",
      title: "Feature detection instead of version checks",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Features from different ECMAScript editions
const features = {
  "ES2015 Promise": typeof Promise === "function",
  "ES2020 globalThis": typeof globalThis === "object",
  "ES2022 Array.prototype.at": typeof Array.prototype.at === "function",
  "ES2023 Array.prototype.toSorted": typeof Array.prototype.toSorted === "function",
  "ES2024 Object.groupBy": typeof Object.groupBy === "function",
};

for (const [name, supported] of Object.entries(features)) {
  console.log(name + ": " + (supported ? "yes" : "no"));
}`,
      expectedOutput: `ES2015 Promise: yes
ES2020 globalThis: yes
ES2022 Array.prototype.at: yes
ES2023 Array.prototype.toSorted: yes
ES2024 Object.groupBy: yes`,
      explanation: "Engines ship features individually, so there is no reliable way to ask 'which ECMAScript version is this?'. Instead, test for the specific feature you need. Every modern browser and Node.js 22+ supports all of these; on an older engine some lines would print `no`, and you would load a polyfill or use a fallback.",
    },
    {
      id: "wij-ponyfill",
      title: "Real-world: using a new feature with a safe fallback",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Object.groupBy is ES2024. Libraries that must support older
// runtimes use it when available and fall back otherwise.
function groupBy(items, keyFn) {
  if (typeof Object.groupBy === "function") {
    return Object.groupBy(items, keyFn);
  }
  const groups = Object.create(null);
  for (const item of items) {
    const key = keyFn(item);
    (groups[key] ??= []).push(item);
  }
  return groups;
}

const orders = [
  { id: 1, status: "paid" },
  { id: 2, status: "pending" },
  { id: 3, status: "paid" },
];

const byStatus = groupBy(orders, (o) => o.status);
console.log(Object.keys(byStatus));
console.log(byStatus.paid.map((o) => o.id));`,
      expectedOutput: `[ 'paid', 'pending' ]
[ 1, 3 ]`,
      explanation: "A *ponyfill* is a function that uses the native feature when it exists and an equivalent implementation otherwise, without modifying built-ins (unlike a *polyfill*, which patches `Object.groupBy` itself). This is how production libraries adopt new ECMAScript features while still supporting older browsers. Build tools such as Babel and core-js automate the same idea.",
    },
  ],

  internals: `### From proposal to your browser

1. A proposal reaches **stage 3**. Engine teams implement it, usually behind a flag first (\`--harmony-*\` flags in V8, \`about:config\` prefs in Firefox).
2. The feature is enabled by default in a browser release. MDN's compatibility tables and [caniuse.com](https://caniuse.com) track this per browser version.
3. Implementations are checked against **Test262**, the official conformance suite with tens of thousands of tests. Stage 4 requires Test262 coverage and two compatible shipping implementations.
4. In June the feature appears in that year's ECMA-262 edition. The *living standard* at \`tc39.es/ecma262\` is updated continuously in between.

### How the spec is written

ECMA-262 describes behaviour with **abstract operations** in pseudo-code (\`ToNumber\`, \`ToPrimitive\`, \`OrdinaryGetPrototypeOf\`) and internal slots written in double brackets (\`[[Prototype]]\`, \`[[Call]]\`). Engines are free to implement them however they like, as long as observable behaviour matches. That freedom is why V8 can use hidden classes and JIT compilation while still being "spec compliant".

> [!INFO]
> When you see the double-bracket notation in MDN or blog posts, such as \`[[Prototype]]\`, it refers to these spec-internal slots, which you cannot access directly from code.`,

  mistakes: [
    {
      title: "Confusing JavaScript with Java",
      explanation: "The name was a 1995 marketing decision. Java is a statically typed, class-based language compiled to JVM bytecode. JavaScript is dynamically typed, prototype-based and has first-class functions. Advice, libraries and documentation for one do not apply to the other.",
    },
    {
      title: "Assuming browser APIs are part of the language",
      explanation: "`document`, `window`, `fetch` and `localStorage` are host APIs. Code that uses them will not run in Node.js (or only partly: Node.js 18+ has `fetch`, but never `document`). Keep pure logic separate from environment-specific code so it can run and be tested anywhere.",
      wrong: { language: "javascript", code: `// utils.js: imported by both browser and server code
export function formatPrice(cents) {
  const el = document.querySelector("#currency"); // breaks on the server
  return el.textContent + (cents / 100).toFixed(2);
}` },
      right: { language: "javascript", code: `// Pure logic: works in every runtime and is easy to test
export function formatPrice(cents, currency) {
  return currency + (cents / 100).toFixed(2);
}
// The browser-specific part reads the DOM and passes the value in.` },
    },
    {
      title: "Checking versions instead of features",
      explanation: "Parsing user-agent strings or Node.js version numbers to decide what code to run is fragile: features ship at different times in different engines. Test for the capability itself.",
      wrong: { language: "javascript", code: `if (navigator.userAgent.includes("Chrome/1")) {
  useToSorted(list);
}` },
      right: { language: "javascript", code: `const sorted = typeof list.toSorted === "function"
  ? list.toSorted()
  : [...list].sort();` },
    },
    {
      title: "Using stage 1–2 proposals in production code",
      explanation: "Early-stage proposals regularly change syntax or are withdrawn entirely (for example, the original decorators proposal was redesigned several times). Only depend on early proposals through a transpiler, and expect to rewrite that code.",
    },
  ],

  bestPractices: [
    "Look up language features in the **MDN JavaScript Reference** and check its browser-compatibility table before relying on a recently added feature.",
    "Use **feature detection** (`typeof X === \"function\"`, `\"prop\" in obj`) rather than browser or version sniffing.",
    "Separate pure language logic from host-specific code (DOM, `fs`, `process`) so it is portable and testable.",
    "Prefer the modern alternatives the committee added: `let/const` over `var`, `===` over `==`, modules over globals.",
    "Configure your build tool's target (e.g. a Browserslist query or `target` in TypeScript/esbuild) instead of guessing which syntax needs transpiling.",
  ],

  interview: [
    {
      question: "What is the difference between JavaScript and ECMAScript?",
      answer: "ECMAScript is the language specification (ECMA-262), maintained by TC39 at Ecma International. JavaScript is the most widely used implementation of that specification, as found in browsers and Node.js. In practice JavaScript also includes host APIs (DOM, timers, `fs`) that are not part of ECMAScript.",
      level: "beginner",
    },
    {
      question: "Describe the TC39 proposal process.",
      answer: "Proposals move through stages 0 (idea), 1 (problem worth solving), 2 (draft spec), 2.7 (approved pending tests), 3 (candidate: implementations ship) and 4 (finished). Stage 4 requires Test262 tests and two compatible shipping implementations; finished proposals are included in the next yearly edition published each June.",
      level: "intermediate",
    },
    {
      question: "Why can't TC39 fix known mistakes like `typeof null === \"object\"`?",
      answer: "Because of web compatibility. Existing sites depend on current behaviour, and browsers will not ship a change that breaks them. The committee instead adds new, better features alongside the old ones (`let`, `===`, strict mode, `Object.is`).",
      level: "intermediate",
    },
    {
      question: "Is JavaScript an object-oriented language?",
      answer: "Yes, but prototype-based rather than class-based. Objects inherit directly from other objects via the `[[Prototype]]` link. ES2015 `class` syntax is a cleaner way to set up constructor functions and prototypes; it does not introduce a separate class-based model. JavaScript is also strongly functional thanks to first-class functions and closures.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "wij-edition",
      title: "Name the ECMAScript edition",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`esEdition(year)\` that returns the ECMAScript edition published in that year as an object \`{ name, edition }\`, or \`null\` if no edition was published.

- 1997 → \`{ name: "ES1", edition: 1 }\`, 1998 → ES2 (2), 1999 → ES3 (3)
- 2009 → \`{ name: "ES5", edition: 5 }\`, 2011 → \`{ name: "ES5.1", edition: 5.1 }\`
- From 2015 on, one edition per year: \`{ name: "ES" + year, edition: year - 2009 }\` (so 2015 is the 6th edition)
- Every other year (including 2008, when ES4 was abandoned) → \`null\``,
      requirements: ["Return an object with `name` and `edition`", "Handle the yearly editions from 2015 with a formula, not a hard-coded list", "Return null for years without an edition"],
      input: "esEdition(2015)",
      expectedOutput: `{ name: "ES2015", edition: 6 }`,
      starter: `function esEdition(year) {
  // Handle the early editions, then the yearly editions from 2015.
}
`,
      hints: [
        "A small lookup object works well for the five editions before 2015.",
        "For `year >= 2015`, build the name with string concatenation and compute `year - 2009`.",
        "Anything not found in the lookup and below 2015 should return `null`.",
      ],
      tests: [
        { description: "1997 is ES1", call: "esEdition(1997)", expected: { name: "ES1", edition: 1 } },
        { description: "2015 is the 6th edition", call: "esEdition(2015)", expected: { name: "ES2015", edition: 6 } },
        { description: "2009 is ES5", call: "esEdition(2009)", expected: { name: "ES5", edition: 5 } },
        { description: "2008 (ES4 abandoned) is null", call: "esEdition(2008)", expected: null },
        { description: "2024 is the 15th edition", call: "esEdition(2024)", expected: { name: "ES2024", edition: 15 }, hidden: true },
        { description: "2011 is ES5.1", call: "esEdition(2011)", expected: { name: "ES5.1", edition: 5.1 }, hidden: true },
        { description: "2013 is null", call: "esEdition(2013)", expected: null, hidden: true },
      ],
      solution: `function esEdition(year) {
  const early = {
    1997: { name: "ES1", edition: 1 },
    1998: { name: "ES2", edition: 2 },
    1999: { name: "ES3", edition: 3 },
    2009: { name: "ES5", edition: 5 },
    2011: { name: "ES5.1", edition: 5.1 },
  };
  if (year >= 2015) {
    return { name: "ES" + year, edition: year - 2009 };
  }
  return early[year] ?? null;
}`,
      explanation: "The irregular early history (no ES4, a 5.1 maintenance release) is best captured in a lookup table, while the yearly cadence since 2015 follows a formula. `??` returns `null` only when the lookup yields `undefined`, so valid entries pass through unchanged.",
    },
    {
      kind: "code",
      id: "wij-has-feature",
      title: "Feature detection by path",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`hasFeature(path, root = globalThis)\` that returns \`true\` if the dotted path exists on \`root\` and its final value is not \`undefined\`, otherwise \`false\`. It must never throw.

Examples: \`hasFeature("Array.prototype.map")\` → \`true\`, \`hasFeature("Array.prototype.nope")\` → \`false\`, \`hasFeature("NoSuchGlobal.x")\` → \`false\`.`,
      requirements: ["Split the path on dots", "Walk one property at a time starting at `root`", "Stop and return false as soon as a step is null or undefined", "Never throw for missing intermediate objects"],
      input: `hasFeature("Promise.withResolvers")`,
      expectedOutput: "true",
      starter: `function hasFeature(path, root = globalThis) {
  // Walk the path one segment at a time.
  return root[path] !== undefined;
}
`,
      hints: [
        "`path.split(\".\")` gives you the property names in order.",
        "Keep a `current` variable that starts at `root` and becomes `current[key]` at each step.",
        "Before reading `current[key]`, check `current == null` (true for both null and undefined) and return false.",
      ],
      tests: [
        { description: "Array.prototype.map exists", call: `hasFeature("Array.prototype.map")`, expected: true },
        { description: "missing method is false", call: `hasFeature("Array.prototype.nope")`, expected: false },
        { description: "missing global does not throw", call: `hasFeature("NoSuchGlobal.x")`, expected: false },
        { description: "works with a custom root", call: `hasFeature("a.b.c", { a: { b: { c: 0 } } })`, expected: true },
        { description: "null in the middle of the path", call: `hasFeature("a.b.c", { a: { b: null } })`, expected: false, hidden: true },
        { description: "ES2024 Promise.withResolvers", call: `hasFeature("Promise.withResolvers")`, expected: true, hidden: true },
      ],
      solution: `function hasFeature(path, root = globalThis) {
  let current = root;
  for (const key of path.split(".")) {
    if (current == null) return false; // null or undefined: cannot go deeper
    current = current[key];
  }
  return current !== undefined;
}`,
      explanation: "Walking the path step by step and bailing out on `null`/`undefined` avoids the `TypeError` you would get from reading a property of `undefined`. A falsy but defined value such as `0` still counts as present. This is the same idea as `globalThis.Array?.prototype?.map !== undefined`, generalised to any path.",
    },
  ],

  quiz: [
    {
      id: "wij-q-ecma",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Who maintains the ECMAScript specification?",
      options: ["Mozilla", "The W3C", "TC39 at Ecma International", "The OpenJS Foundation"],
      answer: 2,
      optionNotes: ["Mozilla is a member of TC39 but does not own the spec.", "The W3C (with WHATWG) defines web APIs like the DOM, not the language.", null, "The OpenJS Foundation hosts Node.js and other projects, not the language spec."],
      explanation: "TC39 (Technical Committee 39) at Ecma International designs the language and publishes ECMA-262 every year.",
    },
    {
      id: "wij-q-host",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are defined by ECMAScript itself, not by a host environment? (Select all that apply)",
      options: ["`Promise`", "`setTimeout`", "`JSON.parse`", "`document.querySelector`", "`Map`", "`console.log`"],
      answers: [0, 2, 4],
      optionNotes: [null, "Timers come from the HTML spec in browsers and from Node.js on the server.", null, "The DOM is a browser API.", null, "`console` is a host API (standardised separately by WHATWG's Console spec)."],
      explanation: "ECMA-262 defines the language and its built-in objects such as `Promise`, `JSON` and `Map`. Timers, the console and the DOM are provided by the environment.",
    },
    {
      id: "wij-q-stage",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your team wants to use a new syntax that is currently a **stage 2** TC39 proposal in production code. What is the best advice?",
      options: [
        "Use it directly; all browsers support stage 2 features",
        "Avoid it, or use it only through a transpiler and expect the syntax to change",
        "Wait for it to reach stage 0",
        "Use it only in Node.js, where all proposals are enabled",
      ],
      answer: 1,
      explanation: "Stage 2 means a draft solution exists, but details often change and proposals can be withdrawn. Browsers generally ship features at stage 3 or 4.",
    },
    {
      id: "wij-q-es6",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "ES6 is the old name for which yearly edition? (Answer in the form ES20XX.)",
      accepted: ["ES2015", "ECMAScript 2015", "ECMAScript2015"],
      explanation: "ES6 was renamed ES2015 when TC39 switched to yearly releases named after the publication year.",
    },
    {
      id: "wij-q-typeof-null",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`typeof null === \"object\"` is considered a bug, and it remains in the language because fixing it would break existing websites.",
      answer: true,
      explanation: "The behaviour comes from the first implementation, where values carried a type tag and `null` shared the object tag. A proposal to change it was rejected for web-compatibility reasons.",
    },
    {
      id: "wij-q-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `let x = "3";\nx = x * 2;\nconsole.log(typeof x, x);` },
      options: ["string 33", "number 6", "string 6", "TypeError"],
      answer: 1,
      optionNotes: ["`*` never concatenates; only `+` does.", null, "The result of `*` is always a number.", "Coercion converts \"3\" to 3; no error is thrown."],
      explanation: "`*` coerces both operands to numbers, so `x` now holds the number 6. Variables take whatever type their current value has.",
    },
  ],

  recap: [
    "JavaScript is dynamic, weakly typed, multi-paradigm, prototype-based and garbage-collected, running on a single thread with an event loop.",
    "ECMAScript (ECMA-262) is the specification; JavaScript is its main implementation; hosts add APIs like the DOM or `fs`.",
    "TC39 evolves the language through stages 0 → 4 and publishes a new edition every June since ES2015.",
    "Web compatibility means old behaviour is never removed; better alternatives are added instead.",
    "Use feature detection (and ponyfills/polyfills) rather than version checks.",
  ],

  flashcards: [
    { id: "wij-fc-ecma", kind: "definition", front: "What is ECMA-262?", back: "The ECMAScript language specification, maintained by TC39 at Ecma International and published yearly." },
    { id: "wij-fc-stage4", kind: "concept", front: "What does a TC39 proposal need to reach stage 4?", back: "Test262 conformance tests and two compatible shipping implementations (plus editor sign-off). It is then included in the next yearly edition." },
    { id: "wij-fc-es2015", kind: "concept", front: "Name four features introduced in ES2015.", back: "Any of: `let`/`const`, arrow functions, classes, modules, promises, template literals, destructuring, `Map`/`Set`, generators, symbols." },
    { id: "wij-fc-host", kind: "mistake", front: "Is `setTimeout` part of JavaScript the language?", back: "No. It is a host API (HTML spec in browsers, implemented separately by Node.js). ECMAScript has no I/O or timers." },
    { id: "wij-fc-detect", kind: "syntax", front: "How do you check whether `Array.prototype.toSorted` is available?", back: "`typeof Array.prototype.toSorted === \"function\"` (feature detection)." },
  ],

  references: [
    { label: "MDN: About JavaScript", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Introduction" },
    { label: "ECMA-262 living standard", url: "https://tc39.es/ecma262/" },
    { label: "TC39 process document", url: "https://tc39.es/process-document/" },
    { label: "TC39 proposals repository", url: "https://github.com/tc39/proposals" },
  ],
};

export default whatIsJavaScript;
