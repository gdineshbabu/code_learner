import type { Lesson } from "@/types/content";

const parametersAndArguments: Lesson = {
  slug: "parameters-and-arguments",
  title: "Parameters and Arguments: Defaults, Rest, Spread and Destructuring",
  level: "beginner",
  minutes: 30,
  summary: "Understand how values flow into a function: missing and extra arguments, the arguments object, default and rest parameters, spread syntax and options objects.",
  objectives: [
    "Distinguish parameters (declared names) from arguments (passed values)",
    "Predict what happens with missing or extra arguments",
    "Use default parameters correctly, including when they are and are not applied",
    "Collect variable arguments with rest parameters and expand iterables with spread syntax",
    "Explain pass-by-sharing and design functions that take an options object",
  ],
  keyConcepts: ["Parameter vs argument", "arguments object", "Default parameters", "Rest parameters", "Spread syntax", "Shallow copy", "Pass-by-sharing", "Options object"],

  what: `**Parameters** are the names listed in a function's definition. **Arguments** are the actual values passed when the function is called:

\`\`\`js
function greet(name, greeting) { ... } // name, greeting are parameters
greet("Ada", "Hello");                 // "Ada", "Hello" are arguments
\`\`\`

JavaScript is very permissive: you may pass fewer or more arguments than there are parameters, and nothing complains. Modern syntax gives you precise control over this: **default parameters** fill in missing values, **rest parameters** gather any number of extra arguments into an array, and **spread syntax** does the reverse, expanding an array (or any iterable) into individual arguments or elements.`,

  why: `Real functions rarely have a fixed, perfectly supplied set of inputs. A logging helper takes any number of messages; an HTTP client takes a URL plus a dozen optional settings; a \`max\` function works on lists of any length.

Without defaults and rest parameters, code used to be littered with \`if (x === undefined) x = ...\` checks and awkward \`arguments\` handling. Spread replaced \`Function.prototype.apply\` and manual copying loops.

Understanding **pass-by-sharing** matters even more: a function that receives an object can mutate the caller's data. Many production bugs (a "shared" default config that gets modified, a React state object mutated in place) come from not knowing that objects are passed by reference value.`,

  how: `When a function is called, the engine creates a new execution context and binds each parameter, left to right, to the argument in the same position:

1. If an argument is missing (or explicitly \`undefined\`) and the parameter has a **default**, the default expression is evaluated **now, at call time**, in a scope where earlier parameters are already visible.
2. A **rest parameter** (\`...items\`, always last) receives a real \`Array\` of all remaining arguments (an empty array if there are none).
3. Extra arguments with no matching parameter are ignored by the parameters but remain visible in the \`arguments\` object of non-arrow functions.

Arguments are passed **by value**, but for objects that value is a *reference*. Reassigning a parameter never affects the caller; mutating the object a parameter points to does. This is called **pass-by-sharing** (or "call by sharing").

**Spread** (\`...expr\`) at a call site or inside an array literal iterates over \`expr\` with the iterator protocol; inside an object literal it copies own enumerable properties. Both produce **shallow** copies.`,

  subtopics: [
    {
      title: "Parameters vs arguments, missing and extra arguments",
      body: `A missing argument makes its parameter \`undefined\`. Extra arguments are simply not bound to any parameter. The function's \`length\` property reports how many parameters are declared *before* the first default or rest parameter, which libraries sometimes use to inspect callbacks.

Because nothing enforces the argument count, validate important inputs yourself or use TypeScript to catch mismatches at compile time.`,
      code: {
        language: "javascript",
        code: `function describe(a, b) {
  return \`a=\${a}, b=\${b}\`;
}
describe(1);       // "a=1, b=undefined"
describe(1, 2, 3); // "a=1, b=2": the 3 is ignored
describe.length;   // 2`,
      },
    },
    {
      title: "The arguments object",
      body: `Every non-arrow function has an \`arguments\` object: an **array-like** (indexed, has \`length\`, but no \`map\`/\`filter\`) list of all passed arguments. It predates rest parameters and is now considered legacy.

In sloppy mode with simple parameters, \`arguments[0]\` and the first parameter are even *linked*: changing one changes the other. Strict mode, default/rest parameters and arrow functions remove that surprise. Prefer rest parameters in new code.`,
    },
    {
      title: "Default parameters",
      body: `\`function f(x = 10)\` uses \`10\` when the argument is **\`undefined\`**, whether missing or passed explicitly. It does **not** apply to \`null\`, \`0\`, \`""\` or \`false\`.

The default expression is evaluated **on every call** that needs it, so \`(list = [])\` creates a fresh array each time (unlike Python, where defaults are evaluated once). Defaults can reference earlier parameters (\`(start, end = start + 10)\`) and can call functions, which enables the "required parameter" trick: \`(id = required("id"))\`.`,
      code: {
        language: "javascript",
        code: `function page(items, size = 10, start = 0, end = start + size) {
  return items.slice(start, end);
}
page([1, 2, 3, 4, 5], 2);         // [1, 2]
page([1, 2, 3, 4, 5], 2, 3);      // [4, 5]
page([1, 2, 3], undefined, 1);    // [2, 3]: undefined triggers the default`,
      },
    },
    {
      title: "Rest parameters",
      body: `A rest parameter \`...name\` collects all remaining arguments into a **real array**. It must be the last parameter and there can only be one. It can follow regular parameters: \`function log(level, ...messages)\`.

Unlike \`arguments\`, rest parameters work in arrow functions, have all array methods, and only contain the *unnamed* extra arguments.`,
    },
    {
      title: "Spread syntax in calls, arrays and objects",
      body: `Spread looks like rest but does the opposite: it **expands** values.

- In a call: \`Math.max(...numbers)\` passes each element as a separate argument.
- In an array literal: \`[...a, ...b]\` concatenates; \`[...set]\` converts any iterable to an array.
- In an object literal (ES2018): \`{ ...defaults, ...overrides }\` copies own enumerable properties; later keys win.

All spread copies are **shallow**: nested objects are shared, not cloned. Use \`structuredClone(value)\` for a deep copy of plain data.

> [!NOTE]
> Spreading a huge array into a call (\`Math.max(...bigArray)\`) pushes every element as an argument and can exceed engine argument limits (a RangeError around tens or hundreds of thousands of items). Use \`reduce\` or a loop for very large arrays.`,
    },
    {
      title: "Pass-by-sharing and options objects",
      body: `JavaScript always passes arguments **by value**. For objects and arrays, the value is a reference, so the function and the caller share the same object. Reassigning the parameter breaks the link; mutating through it does not.

For functions with several optional settings, accept a single **options object** and destructure it with defaults: \`function connect({ host = "localhost", port = 5432 } = {})\`. Call sites become self-documenting (\`connect({ port: 6543 })\`), argument order stops mattering, and adding a new option never breaks existing callers. The trailing \`= {}\` lets callers omit the object entirely.`,
      code: {
        language: "javascript",
        code: `function rename(user) {
  user.name = "Grace"; // mutates the caller's object
  user = { name: "Linus" }; // rebinds the local parameter only
}
const u = { name: "Ada" };
rename(u);
console.log(u.name); // "Grace"`,
      },
    },
  ],

  syntax: {
    body: "Defaults, rest and destructuring can be combined in one parameter list. Spread appears at call sites and inside literals.",
    code: {
      language: "javascript",
      code: `// default parameters
function greet(name = "friend", punctuation = "!") {}

// rest parameter (must be last)
function sum(first, ...others) {}

// destructured options object with defaults, and a default for the whole object
function request(url, { method = "GET", retries = 3, headers = {} } = {}) {}

// spread in a call, an array literal and an object literal
Math.max(...[3, 9, 4]);
const merged = [...listA, ...listB];
const config = { ...defaults, ...overrides };`,
    },
  },

  examples: [
    {
      id: "pa-defaults-undefined",
      title: "When defaults apply (and when they do not)",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function label(text = "untitled") {
  return "[" + text + "]";
}

console.log(label());
console.log(label(undefined));
console.log(label(null));
console.log(label(""));
console.log(label(0));`,
      expectedOutput: `[untitled]
[untitled]
[null]
[]
[0]`,
      explanation: "Defaults are triggered only by `undefined`. `null`, the empty string and `0` are real values the caller chose, so they are used as-is. If you want to replace any falsy value, use `text || \"untitled\"` inside the body; if you want to replace only `null`/`undefined`, use `text ?? \"untitled\"`.",
    },
    {
      id: "pa-default-call-time",
      title: "Defaults are evaluated at call time",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function addItem(item, list = []) {
  list.push(item);
  return list;
}

console.log(addItem("a"));
console.log(addItem("b")); // fresh array, not ["a", "b"]

let calls = 0;
function nextId() {
  calls++;
  return calls;
}
function createTask(title, id = nextId()) {
  return { id, title };
}
console.log(createTask("write tests"));
console.log(createTask("deploy", 42));
console.log(createTask("review"));
console.log("nextId called", calls, "times");`,
      expectedOutput: `[ 'a' ]
[ 'b' ]
{ id: 1, title: 'write tests' }
{ id: 42, title: 'deploy' }
{ id: 2, title: 'review' }
nextId called 2 times`,
      explanation: "Each call that needs the default evaluates the expression again, so `list = []` gives every call its own array, and `nextId()` runs only when no `id` is supplied. This is different from Python, where a mutable default is created once and shared between calls.",
    },
    {
      id: "pa-rest-arguments",
      title: "Rest parameters vs the arguments object",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function legacyMax() {
  console.log(Array.isArray(arguments), arguments.length);
  return Math.max.apply(null, arguments);
}

const modernMax = (first, ...rest) => {
  console.log(Array.isArray(rest), rest);
  return rest.reduce((max, n) => (n > max ? n : max), first);
};

console.log(legacyMax(3, 9, 4));
console.log(modernMax(3, 9, 4));
console.log(modernMax.length);`,
      expectedOutput: `false 3
9
true [ 9, 4 ]
9
1`,
      explanation: "`arguments` is array-like, so the legacy version needs `apply` to pass it on. The rest parameter is a real array containing only the arguments after `first`, and it works in an arrow function. `length` counts only parameters before the rest parameter, so it is `1`.",
    },
    {
      id: "pa-spread-shallow",
      title: "Spread copies are shallow",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const defaults = { theme: "light", layout: { sidebar: true } };
const userPrefs = { ...defaults, theme: "dark" };

userPrefs.layout.sidebar = false; // mutates the SHARED nested object

console.log(defaults.theme, userPrefs.theme);
console.log(defaults.layout.sidebar);
console.log(defaults.layout === userPrefs.layout);

const safe = structuredClone(defaults);
safe.layout.sidebar = true;
console.log(defaults.layout.sidebar, safe.layout.sidebar);

const letters = [..."hey"];
const unique = [...new Set([1, 1, 2, 3, 3])];
console.log(letters, unique);`,
      expectedOutput: `light dark
false
true
false true
[ 'h', 'e', 'y' ] [ 1, 2, 3 ]`,
      explanation: "Object spread copies top-level properties only. `theme` was overridden in the copy, but `layout` is the *same* object in both, so changing it through `userPrefs` also changes `defaults`. `structuredClone` makes a deep copy. Array spread works with any iterable: strings spread into characters and Sets into their unique values.",
    },
    {
      id: "pa-options-object",
      title: "Real-world: a fetch wrapper with an options object",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function buildRequest(url, { method = "GET", retries = 3, timeoutMs = 5000, headers = {} } = {}) {
  if (!url) throw new TypeError("url is required");
  return {
    url,
    method,
    retries,
    timeoutMs,
    headers: { Accept: "application/json", ...headers },
  };
}

console.log(buildRequest("/api/users"));
console.log(buildRequest("/api/users", { method: "POST", headers: { "X-Trace": "abc" } }).headers);
console.log(buildRequest("/api/users", { retries: 0 }).retries);`,
      expectedOutput: `{ url: '/api/users', method: 'GET', retries: 3, timeoutMs: 5000, headers: { Accept: 'application/json' } }
{ Accept: 'application/json', 'X-Trace': 'abc' }
0`,
      explanation: "Destructuring the second parameter with per-property defaults gives every option a sensible value, and `= {}` lets callers omit the whole object. `retries: 0` is kept because defaults only replace `undefined`. Spreading caller headers *after* the default `Accept` lets callers override it. This is the shape used by `fetch`, Node's `http.request` and most well-designed APIs.",
    },
  ],

  internals: `### Argument binding

On a call, the engine runs *FunctionDeclarationInstantiation*. If the parameter list is **simple** (no defaults, rest or destructuring), parameters are bound directly; otherwise each parameter is initialised in order, evaluating defaults as it goes. Parameters with defaults live in their own scope, separate from the body's \`var\` scope, which is why a default cannot see variables declared inside the body.

Parameters behave like \`let\` bindings while being initialised, so a default referencing a *later* parameter (\`(a = b, b = 1)\`) throws a ReferenceError: \`b\` is still in its Temporal Dead Zone.

### The arguments object

In sloppy mode with a simple parameter list, the engine creates a *mapped* arguments object whose indices alias the parameter bindings. With strict mode or non-simple parameters it creates an *unmapped* object (a plain snapshot). V8 avoids materialising \`arguments\` entirely when the function never references it, which is one reason rest parameters are friendlier to optimisation.

### Spread under the hood

\`f(...x)\` and \`[...x]\` call \`x[Symbol.iterator]()\` and pull values until \`done\`. That is why they work on strings, Sets, Maps and generators, and fail with a TypeError on plain objects. Object spread instead uses *CopyDataProperties*, which reads own enumerable string and symbol keys and **invokes getters** (it does not copy the getter itself).`,

  mistakes: [
    {
      title: "Expecting a default to replace null",
      explanation: "Defaults only apply to `undefined`. APIs and databases often return `null`; handle it explicitly with `??`.",
      wrong: { language: "javascript", code: `function avatar(url = "/default.png") { return url; }\navatar(user.avatarUrl); // null from the API → returns null` },
      right: { language: "javascript", code: `function avatar(url) { return url ?? "/default.png"; }\navatar(null); // "/default.png"` },
    },
    {
      title: "Mutating an object argument",
      explanation: "Arguments are shared, so mutating them changes the caller's data. Return a new object instead.",
      wrong: { language: "javascript", code: `function applyDiscount(order) {\n  order.total *= 0.9; // caller's order changes silently\n  return order;\n}` },
      right: { language: "javascript", code: `function applyDiscount(order) {\n  return { ...order, total: order.total * 0.9 };\n}` },
    },
    {
      title: "Treating spread as a deep copy",
      explanation: "`{ ...obj }` and `[...arr]` copy one level. Nested objects and arrays are still shared.",
      wrong: { language: "javascript", code: `const copy = { ...state };\ncopy.user.name = "x"; // also changes state.user` },
      right: { language: "javascript", code: `const copy = { ...state, user: { ...state.user, name: "x" } };\n// or: const copy = structuredClone(state);` },
    },
    {
      title: "Destructuring a parameter without a fallback object",
      explanation: "Destructuring `undefined` throws a TypeError. Give the parameter itself a default of `{}`.",
      wrong: { language: "javascript", code: `function init({ debug = false }) {}\ninit(); // TypeError: cannot destructure undefined` },
      right: { language: "javascript", code: `function init({ debug = false } = {}) {}\ninit(); // fine` },
    },
  ],

  bestPractices: [
    "Use default parameters instead of `if (x === undefined)` checks, and `??` when `null` must also fall back.",
    "Replace `arguments` with rest parameters in all new code.",
    "When a function needs more than two or three parameters, or any optional flags, accept an options object with destructured defaults and a `= {}` fallback.",
    "Do not mutate arguments; return new values (immutability makes functions predictable and is required by React state).",
    "Use `structuredClone` when you need an independent deep copy; remember spread is shallow.",
  ],

  interview: [
    {
      question: "Is JavaScript pass-by-value or pass-by-reference?",
      answer: "Always pass-by-value. For objects, the value being copied is a reference, so the caller and callee share the same object (often called pass-by-sharing). Mutating the object through the parameter is visible to the caller; reassigning the parameter to a new object is not.",
      level: "beginner",
    },
    {
      question: "What is the difference between rest parameters and spread syntax?",
      answer: "They share the `...` token but are opposites. Rest appears in a parameter list (or destructuring pattern) and *collects* multiple values into an array. Spread appears at a call site or inside an array/object literal and *expands* an iterable or object into individual elements or properties.",
      level: "beginner",
    },
    {
      question: "When is a default parameter evaluated, and what can it reference?",
      answer: "At call time, each time the argument is `undefined`. It is evaluated in the parameter scope, so it can use earlier parameters and anything in the enclosing scope, but not later parameters (TDZ) or variables declared inside the function body.",
      level: "intermediate",
    },
    {
      question: "Why should you avoid `Math.max(...hugeArray)`?",
      answer: "Spread pushes every element as a separate argument on the stack. Engines limit the argument count, so very large arrays throw a RangeError. A `reduce` or loop processes the array without that limit.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "pa-ex-average",
      title: "Variadic average",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `average(...numbers)` using a **rest parameter**. It returns the arithmetic mean of all arguments, or `0` when called with no arguments.",
      requirements: ["Use a rest parameter, not `arguments`", "Return 0 for no arguments"],
      input: "average(2, 4, 9)",
      expectedOutput: "5",
      starter: `function average() {
  // collect the arguments with a rest parameter
}
`,
      hints: ["`function average(...numbers)` gives you a real array.", "Sum with `reduce((sum, n) => sum + n, 0)` and divide by `numbers.length`, guarding against length 0."],
      tests: [
        { description: "average(2, 4, 9) is 5", call: "average(2, 4, 9)", expected: 5 },
        { description: "single value", call: "average(7)", expected: 7 },
        { description: "no arguments returns 0", call: "average()", expected: 0 },
        { description: "works with spread", call: "average(...[1, 2, 3, 4])", expected: 2.5, hidden: true },
      ],
      solution: `function average(...numbers) {
  if (numbers.length === 0) return 0;
  const total = numbers.reduce((sum, n) => sum + n, 0);
  return total / numbers.length;
}`,
      explanation: "The rest parameter turns any number of arguments into an array, so array methods are available directly. The explicit zero-length guard avoids returning `NaN` (0 / 0). The hidden test shows spread and rest working together: spread expands the array at the call site and rest collects it again.",
    },
    {
      kind: "code",
      id: "pa-ex-format-price",
      title: "Options object with defaults",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `formatPrice(amount, options)` where `options` is an optional object with `currency` (default `\"$\"`), `decimals` (default `2`) and `suffix` (default `\"\"`). Return the currency symbol, then `amount.toFixed(decimals)`, then the suffix. The function must work when `options` is omitted, and `decimals: 0` must be respected.",
      requirements: ["Destructure the options in the parameter list", "Provide a default for the whole options object", "Do not use `||` for defaults (it would break `decimals: 0`)"],
      input: `formatPrice(5, { currency: "€", decimals: 0 })`,
      expectedOutput: `"€5"`,
      starter: `function formatPrice(amount, options) {
  const currency = options.currency || "$";
  const decimals = options.decimals || 2;
  const suffix = options.suffix || "";
  return currency + amount.toFixed(decimals) + suffix;
}
`,
      hints: [
        "Change the signature to `formatPrice(amount, { currency = \"$\", decimals = 2, suffix = \"\" } = {})`.",
        "The starter breaks in two ways: it crashes when `options` is missing, and `||` replaces `0` with `2`.",
      ],
      tests: [
        { description: "defaults apply when options is omitted", call: "formatPrice(3.5)", expected: "$3.50" },
        { description: "custom currency and zero decimals", call: `formatPrice(5, { currency: "€", decimals: 0 })`, expected: "€5" },
        { description: "suffix is appended", call: `formatPrice(12, { suffix: " / month" })`, expected: "$12.00 / month" },
        { description: "empty options object", call: "formatPrice(1, {})", expected: "$1.00", hidden: true },
        { description: "empty-string currency is kept", call: `formatPrice(2, { currency: "", decimals: 1 })`, expected: "2.0", hidden: true },
      ],
      solution: `function formatPrice(amount, { currency = "$", decimals = 2, suffix = "" } = {}) {
  return currency + amount.toFixed(decimals) + suffix;
}`,
      explanation: "Destructuring defaults apply only to `undefined`, so `decimals: 0` and `currency: \"\"` survive, whereas `||` would replace them. The `= {}` fallback means `formatPrice(3.5)` destructures an empty object instead of throwing.",
    },
    {
      kind: "code",
      id: "pa-ex-merge",
      title: "Merge settings without mutation",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `mergeSettings(base, ...overrides)` that returns a **new** object combining `base` with every override in order (later wins). Top-level keys are merged with spread, and the nested `flags` object must be merged one level deep as well (so overriding one flag keeps the others). Neither `base` nor any override may be mutated. Treat a missing `flags` as `{}`.",
      requirements: ["Use a rest parameter for overrides", "Use spread to build new objects", "Merge `flags` one level deep", "Never mutate inputs"],
      input: `mergeSettings({ theme: "light", flags: { beta: false, ads: true } }, { flags: { beta: true } })`,
      expectedOutput: `{ theme: "light", flags: { beta: true, ads: true } }`,
      starter: `function mergeSettings(base, ...overrides) {
  for (const o of overrides) Object.assign(base, o);
  return base;
}
`,
      hints: [
        "Start with `let result = { ...base, flags: { ...base.flags } };`.",
        "For each override: `result = { ...result, ...o, flags: { ...result.flags, ...o.flags } };` (spreading `undefined` in an object literal is allowed and copies nothing).",
      ],
      tests: [
        { description: "merges nested flags", call: `mergeSettings({ theme: "light", flags: { beta: false, ads: true } }, { flags: { beta: true } })`, expected: { theme: "light", flags: { beta: true, ads: true } } },
        { description: "later overrides win", call: `mergeSettings({ theme: "light" }, { theme: "dark" }, { theme: "contrast" }).theme`, expected: "contrast" },
        { description: "does not mutate base", call: `(() => { const b = { theme: "light", flags: { x: 1 } }; mergeSettings(b, { theme: "dark", flags: { x: 2 } }); return b; })()`, expected: { theme: "light", flags: { x: 1 } } },
        { description: "no overrides returns an equal copy, not the same object", call: `(() => { const b = { a: 1, flags: {} }; const r = mergeSettings(b); return [r !== b, r.flags !== b.flags, r.a]; })()`, expected: [true, true, 1], hidden: true },
        { description: "missing flags everywhere becomes {}", call: `mergeSettings({ a: 1 }, { b: 2 })`, expected: { a: 1, b: 2, flags: {} }, hidden: true },
      ],
      solution: `function mergeSettings(base, ...overrides) {
  let result = { ...base, flags: { ...base.flags } };
  for (const override of overrides) {
    result = {
      ...result,
      ...override,
      flags: { ...result.flags, ...override.flags },
    };
  }
  return result;
}`,
      explanation: "Every step builds a fresh object, so inputs are never touched. A plain `{ ...result, ...override }` would *replace* `flags` wholesale; spreading the two `flags` objects into a new one merges them one level deep. Object spread of `undefined` is a no-op, so missing `flags` need no special case. This is the same immutable-update pattern used for Redux reducers and React state.",
    },
  ],

  quiz: [
    {
      id: "pa-q-null-default",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this log?",
      code: { language: "javascript", code: `function f(x = 5) { return x; }\nconsole.log(f(null), f(undefined));` },
      options: ["5 5", "null 5", "null undefined", "5 undefined"],
      answer: 1,
      optionNotes: ["Defaults do not replace `null`.", null, "Passing `undefined` explicitly triggers the default.", "Reversed: `null` is kept, `undefined` is replaced."],
      explanation: "Default parameters apply only when the argument is `undefined`.",
    },
    {
      id: "pa-q-sharing",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `function update(list) {\n  list.push(4);\n  list = [9];\n}\nconst nums = [1, 2, 3];\nupdate(nums);\nconsole.log(nums);` },
      options: ["[ 1, 2, 3 ]", "[ 1, 2, 3, 4 ]", "[ 9 ]", "[ 9, 4 ]"],
      answer: 1,
      explanation: "`push` mutates the shared array. Reassigning `list` only changes the local parameter, not `nums`.",
    },
    {
      id: "pa-q-rest-position",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`function f(...items, last) {}` is valid JavaScript.",
      answer: false,
      explanation: "A rest parameter must be the last parameter; this is a SyntaxError.",
    },
    {
      id: "pa-q-length",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "What is `f.length`?",
      code: { language: "javascript", code: `function f(a, b = 2, c, ...rest) {}` },
      options: ["1", "2", "3", "4"],
      answer: 0,
      explanation: "`length` counts parameters before the first one with a default or the rest parameter. Only `a` qualifies.",
    },
    {
      id: "pa-q-spread",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which expressions produce `[ 1, 2, 3 ]`? (Select all that apply)",
      options: ["`[...[1, 2], 3]`", "`[...new Set([1, 2, 2, 3])]`", "`[...{ a: 1, b: 2, c: 3 }]`", "`Array.of(...[1, 2, 3])`"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Plain objects are not iterable: array spread throws a TypeError.", null],
      explanation: "Array spread works on iterables (arrays, Sets, strings, Maps, generators). Plain objects are only spreadable inside object literals.",
    },
    {
      id: "pa-q-destructure",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`connect()` throws `TypeError: Cannot destructure property 'host' of 'undefined'`. What is the fix?",
      code: { language: "javascript", code: `function connect({ host = "localhost", port = 5432 }) {\n  return host + ":" + port;\n}` },
      options: ["Use `var` instead of destructuring", "Add `= {}` after the destructuring pattern", "Make `host` a rest parameter", "Call it with `connect(null)`"],
      answer: 1,
      explanation: "`function connect({ host = \"localhost\", port = 5432 } = {})` makes the whole object default to `{}`, so the inner defaults then apply.",
    },
  ],

  recap: [
    "Parameters are declared names; arguments are passed values. Missing ones are `undefined`, extra ones are ignored.",
    "Defaults apply only for `undefined` and are evaluated on every call; they can use earlier parameters.",
    "Rest parameters collect remaining arguments into a real array; prefer them over `arguments`.",
    "Spread expands iterables into calls and arrays, and objects into object literals; it is always shallow.",
    "Arguments are passed by sharing: mutations are visible to the caller, reassignment is not.",
    "Options objects with destructured defaults and `= {}` make APIs readable and extensible.",
  ],

  flashcards: [
    { id: "pa-fc-default", kind: "concept", front: "Which argument values trigger a default parameter?", back: "Only `undefined` (missing or passed explicitly). Not `null`, `0`, `\"\"` or `false`." },
    { id: "pa-fc-rest-spread", kind: "definition", front: "Rest vs spread", back: "Rest **collects** values into an array (parameter lists, destructuring). Spread **expands** an iterable or object (calls, array/object literals)." },
    { id: "pa-fc-sharing", kind: "interview", front: "What is pass-by-sharing?", back: "Arguments are copied by value, but an object's value is a reference, so callee and caller share the object. Mutation is visible; reassignment is not." },
    { id: "pa-fc-options", kind: "syntax", front: "Options object parameter with defaults", back: "`function f({ a = 1, b = 2 } = {}) {}`" },
    { id: "pa-fc-shallow", kind: "mistake", front: "Does `{ ...obj }` clone nested objects?", back: "No. It is shallow: nested objects are shared. Use `structuredClone` for deep copies." },
  ],

  references: [
    { label: "MDN: Default parameters", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Default_parameters" },
    { label: "MDN: Rest parameters", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/rest_parameters" },
    { label: "MDN: Spread syntax", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Spread_syntax" },
    { label: "MDN: The arguments object", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/arguments" },
  ],
};

export default parametersAndArguments;
