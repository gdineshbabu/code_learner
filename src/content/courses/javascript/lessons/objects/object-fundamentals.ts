import type { Lesson } from "@/types/content";

const objectFundamentals: Lesson = {
  slug: "object-fundamentals",
  title: "Object Fundamentals: Creation, Properties and Methods",
  level: "intermediate",
  minutes: 30,
  summary: "Create objects with literals, factories, constructors and Object.create, and work with properties and methods safely.",
  objectives: [
    "Create objects with literals, factory functions, constructor functions and Object.create",
    "Read, write, add and delete properties with dot and bracket notation",
    "Use shorthand properties, shorthand methods and computed keys",
    "Check for property existence correctly with `in`, `Object.hasOwn` and `undefined` checks",
  ],
  keyConcepts: ["Object literal", "Property key", "Dot vs bracket notation", "Computed property", "Method", "Object.create", "Own vs inherited property", "Object.hasOwn"],

  what: `An **object** is a collection of **properties**: named slots that map a **key** (a string or a Symbol) to a **value**. When a property's value is a function, we call it a **method**.

Objects are JavaScript's fundamental building block. Arrays, functions, dates, maps, class instances and even the global scope are all objects underneath. Every object also has a hidden link to a **prototype** object, from which it can *inherit* properties it does not have itself.

You can create objects in several ways: an **object literal** \`{ ... }\`, a **factory function** that returns a literal, a **constructor function** or class called with \`new\`, or \`Object.create(proto)\` when you want to choose the prototype explicitly.`,

  why: `Almost every piece of real-world data is structured: a user has a name, an email and a role; an HTTP response has a status, headers and a body; a React component receives a props object. Objects let you keep related data and behaviour together under meaningful names, instead of juggling parallel variables.

Knowing the creation patterns and property rules matters in production because:

- Reading a missing property returns \`undefined\` instead of throwing, which hides typos until much later.
- Using an object as a dictionary with user-controlled keys can collide with inherited keys like \`constructor\` or \`__proto__\`.
- Consistent object creation keeps the engine's optimisations (hidden classes) effective in hot code.`,

  how: `Every object is a table of properties plus an internal \`[[Prototype]]\` reference. A property read \`obj.key\` performs the internal \`[[Get]]\` operation:

1. Convert the key to a property key (a string or Symbol). \`obj[1]\` and \`obj["1"]\` are the same property.
2. Look for an **own** property with that key. If found, return its value (or call its getter).
3. Otherwise follow \`[[Prototype]]\` and repeat. If the chain ends at \`null\`, return \`undefined\`.

Assignment \`obj.key = value\` performs \`[[Set]]\`: it creates or updates an **own** property on \`obj\` (unless an inherited setter or a read-only inherited property intercepts it). \`delete obj.key\` removes an own property only.

A method is just a property whose value is a function. When it is called as \`obj.method()\`, the engine sets \`this\` to \`obj\` for that call.`,

  subtopics: [
    {
      title: "Object literals, shorthand and computed keys",
      body: `The object literal is the most common and fastest way to create an object. Modern syntax adds three conveniences:

- **Shorthand properties**: \`{ name }\` means \`{ name: name }\`.
- **Shorthand methods**: \`{ greet() { ... } }\` instead of \`greet: function () { ... }\`. Shorthand methods can use \`super\` and are not constructible.
- **Computed keys**: \`{ [expression]: value }\` evaluates the expression and uses the result (converted to a string or kept as a Symbol) as the key.`,
      code: {
        language: "javascript",
        code: `const field = "email";
const name = "Ada";
const user = {
  name,                       // shorthand property
  [field]: "ada@example.com", // computed key
  [\`\${field}Verified\`]: true,
  greet() {                   // shorthand method
    return "Hi, " + this.name;
  },
};`,
      },
    },
    {
      title: "Factory functions, constructors and Object.create",
      body: `When you need many objects of the same shape, use a function:

- A **factory function** returns a new literal. It is simple, needs no \`new\`, and can keep private state in a closure.
- A **constructor function** (or class) is called with \`new\`, which creates an object whose prototype is \`Constructor.prototype\`. Methods placed on the prototype are shared by all instances instead of copied.
- \`Object.create(proto)\` creates an empty object with a chosen prototype. \`Object.create(null)\` creates a **dictionary object** with no prototype at all, so no inherited keys can collide with your data.

Constructors, classes and prototypes are covered in depth in the Advanced JavaScript Concepts module.`,
    },
    {
      title: "Dot vs bracket notation",
      body: `**Dot notation** (\`obj.total\`) works when the key is a valid identifier known when you write the code. **Bracket notation** (\`obj[key]\`) accepts any expression, so it is required for keys stored in variables, keys with spaces or dashes (\`headers["content-type"]\`), and numeric-looking keys.

Bracket notation converts the key with \`ToPropertyKey\`: anything that is not a Symbol becomes a string. That is why \`obj[1]\` and \`obj["1"]\` hit the same property, and why using an object as a key (\`obj[{}]\`) silently uses the string \`"[object Object]"\`.`,
    },
    {
      title: "Adding, updating and deleting properties",
      body: `Objects are dynamic: assigning to a key that does not exist creates it; assigning to an existing key updates it. \`delete obj.key\` removes an **own** property and returns \`true\` (also when the property did not exist). It cannot delete inherited properties, and it cannot delete non-configurable ones (see the descriptors lesson).

> [!TIP]
> Setting a property to \`undefined\` is not the same as deleting it: the key still exists, so it still shows up in \`Object.keys\` and \`in\` checks. (\`JSON.stringify\` happens to omit \`undefined\` values, which can hide the difference.)`,
    },
    {
      title: "Checking whether a property exists",
      body: `There are three common checks and they answer different questions:

| Check | True when |
|---|---|
| \`obj.key !== undefined\` | the value is not \`undefined\` (fails when a property legitimately holds \`undefined\`) |
| \`"key" in obj\` | the key exists **own or inherited** |
| \`Object.hasOwn(obj, "key")\` | the key is an **own** property (ES2022) |

\`Object.hasOwn\` replaces the older \`Object.prototype.hasOwnProperty.call(obj, key)\` idiom and also works on \`Object.create(null)\` objects, which have no \`hasOwnProperty\` method.`,
      code: {
        language: "javascript",
        code: `const settings = { theme: undefined };
"theme" in settings;              // true
Object.hasOwn(settings, "theme"); // true
settings.theme !== undefined;     // false: misleading
"toString" in settings;           // true (inherited)
Object.hasOwn(settings, "toString"); // false`,
      },
    },
  ],

  syntax: {
    body: "The main ways to create an object and access its properties:",
    code: {
      language: "javascript",
      code: `// 1. Literal
const point = { x: 1, y: 2 };

// 2. Factory function
function createPoint(x, y) {
  return { x, y, length() { return Math.hypot(this.x, this.y); } };
}

// 3. Constructor function (or class) with new
function Point(x, y) { this.x = x; this.y = y; }
Point.prototype.length = function () { return Math.hypot(this.x, this.y); };
const p = new Point(3, 4);

// 4. Object.create with an explicit prototype
const dict = Object.create(null);

// Access
point.x;          // dot
point["y"];       // bracket
const key = "x";
point[key];       // dynamic key
point.z = 3;      // add
delete point.z;   // remove
"x" in point;     // existence (own or inherited)
Object.hasOwn(point, "x"); // own existence`,
    },
  },

  examples: [
    {
      id: "of-literal-basics",
      title: "Literal with shorthand, computed keys and a method",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const name = "Ada";
const field = "lang";

const user = {
  name,
  [field]: "JavaScript",
  ["year" + "Started"]: 1843,
  describe() {
    return \`\${this.name} writes \${this.lang}\`;
  },
};

console.log(user);
console.log(user.describe());
console.log(user["yearStarted"], user.lang);`,
      expectedOutput: `{ name: 'Ada', lang: 'JavaScript', yearStarted: 1843, describe: [Function: describe] }
Ada writes JavaScript
1843 JavaScript`,
      explanation: "`name` is shorthand for `name: name`. The computed keys are evaluated when the literal runs, so `[field]` becomes `lang` and the string concatenation becomes `yearStarted`. `describe` is a shorthand method; called as `user.describe()`, `this` is `user`.",
    },
    {
      id: "of-dot-vs-bracket",
      title: "Bracket notation and key conversion",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const headers = {};
headers["content-type"] = "application/json"; // dash: brackets required
headers[1] = "one";                           // number key becomes "1"

console.log(headers["1"] === headers[1]);
console.log(Object.keys(headers));

const cache = {};
const a = { id: 1 };
const b = { id: 2 };
cache[a] = "first";
cache[b] = "second"; // both objects become "[object Object]"!
console.log(cache[a], Object.keys(cache));`,
      expectedOutput: `true
[ '1', 'content-type' ]
second [ '[object Object]' ]`,
      explanation: "Property keys are strings or Symbols. Numbers are converted to strings, and integer-like keys are listed first in ascending order. Objects are converted with `String(obj)`, which gives `\"[object Object]\"` for both `a` and `b`, so the second write overwrites the first. Use a `Map` when keys are objects.",
    },
    {
      id: "of-existence",
      title: "Own vs inherited properties and the undefined trap",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const defaults = { retries: 3 };
const options = Object.create(defaults); // prototype is defaults
options.timeout = undefined;

console.log(options.retries);                 // inherited
console.log("retries" in options);            // own or inherited
console.log(Object.hasOwn(options, "retries"));
console.log(options.timeout !== undefined);   // misleading
console.log(Object.hasOwn(options, "timeout"));

delete options.retries;  // no own property: nothing happens
console.log(options.retries);`,
      expectedOutput: `3
true
false
false
true
3`,
      explanation: "`Object.create(defaults)` makes `defaults` the prototype, so `retries` is found by walking the chain. `in` reports inherited keys; `Object.hasOwn` only own keys. `timeout` exists but holds `undefined`, so the `!== undefined` check gives the wrong answer. `delete` only removes own properties, so the inherited value survives.",
    },
    {
      id: "of-factory-vs-constructor",
      title: "Factory functions vs constructors: shared vs copied methods",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function createCounter(start = 0) {
  return {
    count: start,
    increment() { this.count += 1; return this.count; },
  };
}

function Counter(start = 0) {
  this.count = start;
}
Counter.prototype.increment = function () {
  this.count += 1;
  return this.count;
};

const f1 = createCounter();
const f2 = createCounter();
const c1 = new Counter();
const c2 = new Counter(10);

console.log(f1.increment(), c2.increment());
console.log("factory methods shared:", f1.increment === f2.increment);
console.log("prototype methods shared:", c1.increment === c2.increment);
console.log(Object.getPrototypeOf(c1) === Counter.prototype);
console.log(c1);`,
      expectedOutput: `1 11
factory methods shared: false
prototype methods shared: true
true
Counter { count: 0 }`,
      explanation: "Each factory call creates a new `increment` function, so 1,000 objects carry 1,000 function objects. `new Counter()` links each instance to `Counter.prototype`, so all instances share one method. Factories are simpler and fine for most code; prototypes (or classes) save memory when you create many instances. The instance prints as `Counter { ... }` because its prototype's `constructor` is `Counter`.",
    },
    {
      id: "of-dictionary",
      title: "Real-world: a safe lookup table for user-supplied keys",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Counting words from user input with a plain {} is risky:
const naive = {};
for (const word of ["constructor", "hello"]) {
  naive[word] = (naive[word] || 0) + 1;
}
console.log(typeof naive.constructor); // inherited function got in the way

// A prototype-less dictionary has no inherited keys at all.
function countWords(words) {
  const counts = Object.create(null);
  for (const word of words) {
    counts[word] = (counts[word] ?? 0) + 1;
  }
  return counts;
}

const counts = countWords(["constructor", "hello", "hello", "__proto__"]);
console.log(counts.constructor, counts.hello, counts["__proto__"]);
console.log(Object.keys(counts));`,
      expectedOutput: `string
1 2 1
[ 'constructor', 'hello', '__proto__' ]`,
      explanation: "With `{}`, `naive.constructor` starts as the inherited `Object` function, so `naive[word] || 0` produces `\"function Object() ...\" + 1`, a string. With `Object.create(null)` there is no prototype: no `constructor`, no `toString`, and `__proto__` is just an ordinary key. For heavy dynamic-key workloads a `Map` is usually even better.",
    },
  ],

  internals: `### Hidden classes (shapes)

Engines do not store each object as a hash table by default. V8 assigns every object a **hidden class** (also called a *shape* or *map*) describing which properties it has and at which memory offset. Objects created by the same literal or constructor, with properties added in the **same order**, share a hidden class. Property access in hot code can then be compiled to a single memory load guarded by a shape check (an *inline cache*).

Adding a property creates a **transition** to a new hidden class. Adding properties in different orders produces different shapes, and \`delete\` on a non-last property usually drops the object into slower **dictionary mode**. This is why initialising all fields up front (in a literal, factory or constructor) is a good habit.

### Property storage

Integer-like keys (\`"0"\`, \`"1"\`, …) are stored separately as **elements**, the same storage arrays use; other keys are **named properties**. This split is also why integer keys are always enumerated first in ascending order.

### Spec operations

Every property access is defined in terms of internal methods: \`[[Get]]\`, \`[[Set]]\`, \`[[HasProperty]]\` (used by \`in\`), \`[[GetOwnProperty]]\` (used by \`Object.hasOwn\`), \`[[Delete]]\` and \`[[DefineOwnProperty]]\`. Proxies (covered later) let you intercept exactly these operations.`,

  mistakes: [
    {
      title: "Using dot notation with a variable key",
      explanation: "`obj.key` always means the literal property named `key`. To use the value stored in a variable, use brackets.",
      wrong: { language: "javascript", code: `const field = "email";\nconst user = { email: "a@b.co" };\nconsole.log(user.field); // undefined` },
      right: { language: "javascript", code: `const field = "email";\nconst user = { email: "a@b.co" };\nconsole.log(user[field]); // "a@b.co"` },
    },
    {
      title: "Checking existence with a truthiness test",
      explanation: "`if (obj.count)` is false for `0`, `\"\"`, `false`, `null` and `undefined`, so legitimate values look missing. Use `Object.hasOwn` or `in` to test existence, and `??` to apply defaults only for `null`/`undefined`.",
      wrong: { language: "javascript", code: `const stock = { apples: 0 };\nif (!stock.apples) throw new Error("unknown product"); // wrong: apples exists` },
      right: { language: "javascript", code: `const stock = { apples: 0 };\nif (!Object.hasOwn(stock, "apples")) throw new Error("unknown product");` },
    },
    {
      title: "Using a plain object as a dictionary for untrusted keys",
      explanation: "Plain objects inherit `constructor`, `toString`, `__proto__` and friends. Writing `obj[\"__proto__\"] = value` with untrusted input can even change the prototype (part of *prototype pollution* attacks). Use `Map` or `Object.create(null)` for arbitrary keys.",
      wrong: { language: "javascript", code: `const registry = {};\nregistry[userInput] = handler; // userInput could be "__proto__"` },
      right: { language: "javascript", code: `const registry = new Map();\nregistry.set(userInput, handler);` },
    },
    {
      title: "Defining methods as arrow functions when they need `this`",
      explanation: "Arrow functions do not have their own `this`; they capture it from the surrounding scope, which for an object literal is the enclosing function or module, not the object.",
      wrong: { language: "javascript", code: `const cart = {\n  items: [1, 2],\n  count: () => this.items.length, // this is not cart\n};` },
      right: { language: "javascript", code: `const cart = {\n  items: [1, 2],\n  count() { return this.items.length; },\n};` },
    },
  ],

  bestPractices: [
    "Prefer object literals and factory functions for plain data; use classes or prototypes when you create many instances that share behaviour.",
    "Initialise all properties at creation time, in a consistent order, so objects share a hidden class and stay fast.",
    "Use `Object.hasOwn(obj, key)` for own-property checks instead of truthiness or `obj.hasOwnProperty(key)`.",
    "Use `Map` (or `Object.create(null)`) for dictionaries with dynamic or user-controlled keys.",
    "Use shorthand methods for object methods that need `this`; reserve arrow functions for callbacks.",
    "Avoid `delete` in hot paths; set the property to `undefined` or build a new object instead when performance matters.",
  ],

  interview: [
    {
      question: "What is the difference between `in` and `Object.hasOwn`?",
      answer: "`key in obj` uses `[[HasProperty]]`, which walks the prototype chain, so it is true for inherited keys like `toString`. `Object.hasOwn(obj, key)` uses `[[GetOwnProperty]]` and only checks the object itself. `Object.hasOwn` (ES2022) is also safe on objects without a prototype, unlike `obj.hasOwnProperty(key)`.",
      level: "beginner",
    },
    {
      question: "Why does `obj[1]` refer to the same property as `obj[\"1\"]`?",
      answer: "Property keys can only be strings or Symbols. Bracket access converts the key with `ToPropertyKey`, so the number `1` becomes the string `\"1\"`. Arrays work the same way: indices are string keys that engines store in a fast elements backing store.",
      level: "intermediate",
    },
    {
      question: "When would you use `Object.create(null)`?",
      answer: "When you need a pure dictionary: the object has no prototype, so keys such as `constructor`, `toString` or `__proto__` are ordinary data and cannot collide with or modify inherited members. In modern code `Map` is often preferable because it also accepts non-string keys and has a `size`.",
      level: "intermediate",
    },
    {
      question: "How do hidden classes affect object performance?",
      answer: "Engines like V8 give objects with the same properties in the same order a shared hidden class that maps keys to memory offsets. Inline caches then make property access a fast offset load. Adding properties in different orders, adding them later conditionally, or deleting them creates divergent shapes or dictionary-mode objects, which makes access polymorphic and slower in hot code.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "of-ex-create-product",
      title: "Product factory with computed fields",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write a factory `createProduct(name, price, currency = \"USD\")` that returns an object with properties `name`, `price`, `currency` and a method `label()` that returns a string like `\"Lamp: 25 USD\"`.",
      requirements: ["Use shorthand properties", "Use a shorthand method that reads `this`", "Default the currency to \"USD\""],
      input: "createProduct(\"Lamp\", 25).label()",
      expectedOutput: "\"Lamp: 25 USD\"",
      starter: `function createProduct(name, price, currency = "USD") {
  return {
    // add properties and a label() method
  };
}
`,
      hints: [
        "Return an object literal using `{ name, price, currency }`.",
        "Add `label() { return ... }` and build the string from `this.name`, `this.price` and `this.currency`.",
      ],
      tests: [
        { description: "label with default currency", call: "createProduct(\"Lamp\", 25).label()", expected: "Lamp: 25 USD" },
        { description: "label with custom currency", call: "createProduct(\"Desk\", 300, \"EUR\").label()", expected: "Desk: 300 EUR" },
        { description: "stores the fields", call: "(({ name, price, currency }) => ({ name, price, currency }))(createProduct(\"Pen\", 2))", expected: { name: "Pen", price: 2, currency: "USD" } },
        { description: "label reflects later changes via this", call: "(() => { const p = createProduct(\"Mug\", 8); p.price = 9; return p.label(); })()", expected: "Mug: 9 USD", hidden: true },
      ],
      solution: `function createProduct(name, price, currency = "USD") {
  return {
    name,
    price,
    currency,
    label() {
      return \`\${this.name}: \${this.price} \${this.currency}\`;
    },
  };
}`,
      explanation: "Shorthand properties copy the parameters into the object. `label` reads through `this`, so it always reflects the current property values (the hidden test changes `price` after creation). Capturing the parameters directly in the method would keep returning the old price.",
    },
    {
      kind: "code",
      id: "of-ex-count-by",
      title: "Group counts with a prototype-less dictionary",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `countBy(items, keyFn)` that returns an object mapping each key returned by `keyFn(item)` to how many items produced it. Keys can be any string, including `\"constructor\"`, `\"toString\"` or `\"__proto__\"`, so the result must not be affected by inherited properties. Return a **plain object** (`{}`) so it can be compared and serialised: build the counts safely first, then copy them into a normal object (for example with `Object.fromEntries`).",
      requirements: ["Count correctly for inherited-looking keys like \"constructor\"", "Do not mutate the input array", "Return an object whose own keys are exactly the produced keys"],
      input: "countBy([\"a\", \"bb\", \"cc\"], (s) => String(s.length))",
      expectedOutput: "{ '1': 1, '2': 2 }",
      starter: `function countBy(items, keyFn) {
  const counts = {};
  for (const item of items) {
    const key = keyFn(item);
    counts[key] = (counts[key] || 0) + 1;
  }
  return counts;
}
`,
      hints: [
        "With `{}`, `counts[\"constructor\"]` starts as an inherited function, not `undefined`.",
        "Use `Object.create(null)` (or a `Map`) while counting, then turn the entries into a plain object with `Object.fromEntries(Object.entries(counts))`.",
        "`Object.fromEntries` defines own data properties, so even the key `\"__proto__\"` becomes a normal own property.",
      ],
      tests: [
        { description: "counts by string length", call: "countBy([\"a\", \"bb\", \"cc\"], (s) => String(s.length))", expected: { "1": 1, "2": 2 } },
        { description: "empty input", call: "countBy([], (x) => x)", expected: {} },
        { description: "inherited-looking keys", call: "countBy([\"constructor\", \"toString\", \"constructor\"], (x) => x)", expected: { constructor: 2, toString: 1 } },
        { description: "__proto__ is just a key", call: "Object.keys(countBy([\"__proto__\", \"x\"], (k) => k))", expected: ["__proto__", "x"], hidden: true },
      ],
      solution: `function countBy(items, keyFn) {
  const counts = Object.create(null);
  for (const item of items) {
    const key = keyFn(item);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  // Copy into a plain object: fromEntries defines own data properties.
  return Object.fromEntries(Object.entries(counts));
}`,
      explanation: "The prototype-less dictionary has no inherited `constructor` or `toString`, so every first lookup is `undefined` and `?? 0` starts the count correctly. Assigning `counts[\"__proto__\"]` on a null-prototype object creates an ordinary key. `Object.fromEntries` uses `CreateDataProperty`, which defines own properties directly (no setter is triggered), so even `__proto__` survives the copy as a normal key.",
    },
  ],

  quiz: [
    {
      id: "of-q-computed",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const k = "size";\nconst o = { k: 1, [k]: 2 };\nconsole.log(o.k, o.size);` },
      options: ["1 2", "2 2", "1 undefined", "2 undefined"],
      answer: 0,
      optionNotes: [null, "`k: 1` uses the literal key `k`; only `[k]` is computed.", "`[k]` creates a `size` property.", "The literal key `k` is not replaced by the computed one."],
      explanation: "A plain key `k:` creates a property literally named `k`. `[k]:` evaluates the variable and creates `size`. So `o` is `{ k: 1, size: 2 }`.",
    },
    {
      id: "of-q-hasown",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "`const o = {};` Which expression is `true`?",
      options: ["Object.hasOwn(o, \"toString\")", "\"toString\" in o", "o.toString === undefined", "Object.keys(o).includes(\"toString\")"],
      answer: 1,
      explanation: "`toString` is inherited from `Object.prototype`. `in` walks the prototype chain, so it is `true`. `Object.hasOwn` and `Object.keys` only see own properties.",
    },
    {
      id: "of-q-object-key",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This cache returns the wrong value for `userA`. Why?",
      code: { language: "javascript", code: `const cache = {};\nfunction remember(user, value) { cache[user] = value; }\nremember({ id: 1 }, "A");\nremember({ id: 2 }, "B");\nconsole.log(cache[{ id: 1 }]); // "B"` },
      options: [
        "Objects are compared by value, so the keys collide",
        "Object keys are converted to the string \"[object Object]\", so every user shares one key",
        "`cache` must be declared with `let`",
        "Bracket notation cannot be used with objects",
      ],
      answer: 1,
      explanation: "Plain-object keys must be strings or Symbols. Every object converts to `\"[object Object]\"`, so all users write the same slot. Use a `Map` (or `WeakMap`) to key by object identity.",
    },
    {
      id: "of-q-delete",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`delete obj.toString` removes the inherited `toString` method so that `obj.toString` becomes `undefined`.",
      answer: false,
      explanation: "`delete` only removes **own** properties. `obj` has no own `toString`, so `delete` returns `true` but nothing changes; the inherited method is still found on the prototype.",
    },
    {
      id: "of-q-shared-methods",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "You create 100,000 shape objects in a rendering loop. Which choices help memory use and engine optimisation? (Select all that apply)",
      options: [
        "Put shared methods on a prototype (constructor or class) instead of creating them per object",
        "Initialise all properties in the same order at creation",
        "Add optional properties later only for some objects",
        "Use `delete` to remove properties you no longer need",
      ],
      answers: [0, 1],
      explanation: "Shared prototype methods avoid one function object per instance, and consistent initialisation keeps one hidden class. Adding properties conditionally or deleting them creates many shapes or dictionary-mode objects.",
    },
    {
      id: "of-q-arrow-method",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the gap so that `timer.elapsed()` can read `this.start`: `const timer = { start: 0, ____() { return Date.now() - this.start; } };` (just the method name used later)",
      accepted: ["elapsed"],
      explanation: "A shorthand method `elapsed() { ... }` gets `this` from the call site `timer.elapsed()`. An arrow function would not have its own `this`.",
    },
  ],

  recap: [
    "Objects map string or Symbol keys to values; function-valued properties are methods.",
    "Create objects with literals, factory functions, constructors/classes (`new`) or `Object.create(proto)`.",
    "Dot notation needs a fixed identifier; bracket notation takes any expression and converts it to a property key.",
    "Reads walk the prototype chain; writes and `delete` affect own properties.",
    "`in` checks own or inherited keys; `Object.hasOwn` checks own keys only; `!== undefined` is unreliable.",
    "Use `Map` or `Object.create(null)` for dictionaries with arbitrary keys.",
    "Consistent property order at creation keeps hidden classes shared and access fast.",
  ],

  flashcards: [
    { id: "of-fc-keys", kind: "definition", front: "What types can a property key have?", back: "String or Symbol. Everything else (numbers, objects) is converted to a string." },
    { id: "of-fc-hasown", kind: "syntax", front: "Modern way to check for an own property?", back: "`Object.hasOwn(obj, key)` (ES2022). Works even on `Object.create(null)` objects." },
    { id: "of-fc-create-null", kind: "concept", front: "What does `Object.create(null)` give you?", back: "An object with no prototype: no inherited keys like `toString`, `constructor` or `__proto__`. Ideal as a pure dictionary." },
    { id: "of-fc-arrow", kind: "mistake", front: "Why not write object methods as arrow functions?", back: "Arrow functions capture `this` from the enclosing scope, so `this` is not the object." },
    { id: "of-fc-hidden-class", kind: "interview", front: "What is a hidden class?", back: "An engine-internal description of an object's layout (keys → offsets). Objects with the same keys added in the same order share one, enabling fast inline-cached access." },
  ],

  references: [
    { label: "MDN: Working with objects", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Working_with_objects" },
    { label: "MDN: Object initializer", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Object_initializer" },
    { label: "MDN: Object.hasOwn()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/hasOwn" },
    { label: "V8: Fast properties in V8", url: "https://v8.dev/blog/fast-properties" },
  ],
};

export default objectFundamentals;
