import type { Lesson } from "@/types/content";

const prototypesAndTheChain: Lesson = {
  slug: "prototypes-and-the-chain",
  title: "Prototypes and the Prototype Chain",
  level: "advanced",
  minutes: 35,
  summary: "Understand the hidden [[Prototype]] link behind every object, how property lookup walks the chain, and how instanceof, shadowing and Object.create(null) really work.",
  objectives: [
    "Distinguish an object's `[[Prototype]]` from a function's `.prototype` property",
    "Trace a property lookup along the prototype chain and predict shadowing on writes",
    "Use `Object.getPrototypeOf`, `Object.create` and `Object.hasOwn` instead of legacy `__proto__`",
    "Explain the `instanceof` algorithm and its limits",
    "Explain why changing an object's prototype after creation is slow",
  ],
  keyConcepts: ["[[Prototype]]", "Function.prototype property", "Prototype chain", "Property shadowing", "Object.create", "Object.create(null)", "instanceof", "Own vs inherited properties"],

  what: `Every JavaScript object has a hidden internal link called **\`[[Prototype]]\`** that points to another object (or to \`null\`). When you read a property the object does not have, the engine follows that link and looks on the prototype, then on the prototype's prototype, and so on. This linked list of objects is the **prototype chain**, and it ends at \`Object.prototype\`, whose \`[[Prototype]]\` is \`null\`.

This is JavaScript's inheritance model. Classes, \`new\`, array methods like \`map\`, and even \`toString\` on a plain object all work because of prototype lookup.`,

  why: `Prototypes let thousands of objects **share one copy** of each method instead of carrying their own. Every array you create can call \`push\` and \`map\` because those functions live once on \`Array.prototype\`.

Understanding the chain is essential in practice:

- Debugging "where does this method come from?" in DevTools (\`[[Prototype]]\` entries).
- Avoiding bugs where shared mutable data on a prototype leaks between instances.
- Knowing why \`{ ...obj }\` and \`Object.keys\` ignore inherited properties while \`for...in\` and \`in\` do not.
- Building safe dictionaries (\`Object.create(null)\`) so keys like \`"constructor"\` or \`"__proto__"\` from user input cannot collide with inherited members, a root cause of **prototype pollution** vulnerabilities.
- Reading class-based code: \`class\` and \`extends\` are built on exactly this mechanism.`,

  how: `**Reading** \`obj.key\` performs the internal \`[[Get]]\` operation:

1. If \`obj\` has an **own** property \`key\`, return its value (or call its getter).
2. Otherwise, set \`obj = obj.[[Prototype]]\`. If that is \`null\`, return \`undefined\`.
3. Repeat from step 1.

When a getter or method is found on a prototype, it is invoked with \`this\` set to the **original** object, which is why a shared method can work with per-instance data.

**Writing** \`obj.key = value\` (\`[[Set]]\`) does *not* walk the chain to modify the prototype. It creates or updates an **own** property on \`obj\`, which then **shadows** the inherited one. Two exceptions: if an inherited property is a non-writable data property, the write is rejected; if it is an accessor with a setter, the setter is called.

**Functions** have a separate, ordinary property named \`prototype\`. It is not the function's own \`[[Prototype]]\`; it is the object that will become the \`[[Prototype]]\` of instances created with \`new Fn()\`.`,

  subtopics: [
    {
      title: "[[Prototype]] vs .prototype",
      body: `These two are constantly confused:

| | What it is | Who has it |
|---|---|---|
| \`[[Prototype]]\` | Internal link used for lookup | Every object |
| \`.prototype\` | Ordinary property holding the object that \`new\` will link instances to | Constructor functions and classes |

So for \`const u = new User()\`: \`Object.getPrototypeOf(u) === User.prototype\`, while \`Object.getPrototypeOf(User) === Function.prototype\` (because \`User\` itself is a function). \`u.prototype\` is \`undefined\`: instances do not get a \`.prototype\` property.`,
    },
    {
      title: "Reading and changing the link: getPrototypeOf, Object.create, __proto__",
      body: `- \`Object.getPrototypeOf(obj)\`: read the link (the standard way).
- \`Object.create(proto, descriptors?)\`: create a new object with a chosen \`[[Prototype]]\`, including \`null\`.
- \`Object.setPrototypeOf(obj, proto)\`: change the link of an existing object. Works, but is slow (see internals).
- \`obj.__proto__\`: a legacy accessor defined on \`Object.prototype\`. It is in the spec only for web compatibility (Annex B), does not exist on objects that do not inherit from \`Object.prototype\`, and should not be used in new code. The \`__proto__: value\` key **inside an object literal** is a separate, standardised syntax that sets the prototype at creation.`,
      code: {
        language: "javascript",
        code: `const base = { greet() { return "hi"; } };
const a = Object.create(base);        // preferred
const b = { __proto__: base };        // literal syntax, also fine
Object.getPrototypeOf(a) === base;    // true
Object.getPrototypeOf(b) === base;    // true`,
      },
    },
    {
      title: "Own vs inherited: hasOwn, in, keys and for...in",
      body: `Different operations see different parts of the chain:

| Operation | Own | Inherited |
|---|---|---|
| \`Object.hasOwn(obj, k)\` | yes | no |
| \`k in obj\` | yes | yes |
| \`Object.keys\` / \`entries\` / spread / \`JSON.stringify\` | enumerable own only | no |
| \`for...in\` | enumerable own | enumerable inherited |

Built-in methods on prototypes (\`Array.prototype.map\`, \`Object.prototype.toString\`) are **non-enumerable**, which is why they do not appear in \`for...in\`. \`Object.hasOwn\` (ES2022) replaces \`obj.hasOwnProperty(k)\`, which fails on null-prototype objects and can be shadowed.`,
    },
    {
      title: "Null-prototype objects as dictionaries",
      body: `\`Object.create(null)\` produces an object with **no** prototype: no \`toString\`, no \`constructor\`, no \`__proto__\` accessor. That makes it a safe dictionary for arbitrary string keys coming from users or files. A plain \`{}\` already "contains" keys such as \`constructor\` and \`toString\` via inheritance, so \`counts[word] ??= 0\` misbehaves for those words, and assigning to \`obj["__proto__"]\` changes the prototype instead of storing data. For dynamic keys, a \`Map\` is usually even better.`,
    },
    {
      title: "How instanceof works",
      body: `\`value instanceof Ctor\` walks \`value\`'s prototype chain and returns \`true\` if any link is \`=== Ctor.prototype\`. It does **not** check how the object was created. Consequences:

- Changing a prototype (\`Object.setPrototypeOf\`) changes \`instanceof\` results.
- Objects from another realm (an iframe, a \`vm\` context) have different \`Array.prototype\`, so \`instanceof Array\` is \`false\`; use \`Array.isArray\`.
- A class can customise the check with a static \`[Symbol.hasInstance]\` method.
- Primitives always give \`false\` (\`5 instanceof Number\` is \`false\`).`,
    },
  ],

  syntax: {
    body: "The modern API for inspecting and building prototype chains.",
    code: {
      language: "javascript",
      code: `const proto = { shared() {} };
const obj = Object.create(proto);           // obj.[[Prototype]] = proto
Object.getPrototypeOf(obj) === proto;       // read the link
proto.isPrototypeOf(obj);                   // true: proto is somewhere in obj's chain
Object.hasOwn(obj, "shared");               // false: inherited
"shared" in obj;                            // true: found on the chain
const dict = Object.create(null);           // no prototype at all
obj instanceof Object;                      // true: Object.prototype is in the chain`,
    },
  },

  examples: [
    {
      id: "pc-lookup",
      title: "Property lookup walks the chain",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const animal = {
  eats: true,
  describe() {
    return \`\${this.kind} eats: \${this.eats}\`;
  },
};

const rabbit = Object.create(animal);
rabbit.kind = "rabbit";

console.log(rabbit.eats);                            // found on animal
console.log(rabbit.describe());                      // method from animal, this = rabbit
console.log(Object.getPrototypeOf(rabbit) === animal);
console.log(Object.hasOwn(rabbit, "eats"), "eats" in rabbit);
console.log(rabbit);                                 // only own properties are printed`,
      expectedOutput: `true
rabbit eats: true
true
false true
{ kind: 'rabbit' }`,
      explanation: "`rabbit` owns only `kind`. Reading `eats` or `describe` fails on `rabbit` and succeeds one link up, on `animal`. When `describe` runs, `this` is `rabbit` (the object the lookup started from), so it can combine inherited and own data.",
    },
    {
      id: "pc-prototype-vs-link",
      title: "[[Prototype]] vs the .prototype property",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function User(handle) {
  this.handle = handle;
}
User.prototype.greet = function () {
  return "hi " + this.handle;
};

const u = new User("ada");

console.log(Object.getPrototypeOf(u) === User.prototype);
console.log(Object.getPrototypeOf(User.prototype) === Object.prototype);
console.log(Object.getPrototypeOf(Object.prototype));
console.log(Object.getPrototypeOf(User) === Function.prototype);
console.log(u.prototype);
console.log(User.prototype.constructor === User);

const names = new Map([[u, "u"], [User.prototype, "User.prototype"], [Object.prototype, "Object.prototype"]]);
const chain = [];
for (let o = u; o !== null; o = Object.getPrototypeOf(o)) chain.push(names.get(o));
console.log(chain.join(" -> ") + " -> null");`,
      expectedOutput: `true
true
null
true
undefined
true
u -> User.prototype -> Object.prototype -> null`,
      explanation: "`new User()` links the instance to `User.prototype`. That object is itself an ordinary object linked to `Object.prototype`, which ends the chain with `null`. `User` the *function* has its own, unrelated chain via `Function.prototype`. The default `.prototype` object has a `constructor` property pointing back to the function.",
    },
    {
      id: "pc-shadowing",
      title: "Writes create own properties (shadowing), but mutations go through",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const defaults = { theme: "light", tags: [] };
const prefs = Object.create(defaults);

prefs.theme = "dark";              // assignment: new OWN property shadows the inherited one
console.log(prefs.theme, defaults.theme);

prefs.tags.push("beta");           // read (inherited array), then mutate it: shared!
console.log(defaults.tags, Object.hasOwn(prefs, "tags"));

delete prefs.theme;                // remove the shadow, inherited value is visible again
console.log(prefs.theme);

// A non-writable inherited property blocks the assignment
const proto = Object.defineProperty({}, "id", { value: 1, writable: false });
const child = Object.create(proto);
child.id = 2;                      // ignored here (sloppy); TypeError in strict mode
console.log(child.id, Object.hasOwn(child, "id"));`,
      expectedOutput: `dark light
[ 'beta' ] false
light
1 false`,
      explanation: "Assignment never modifies the prototype; it creates an own property on the target. But `prefs.tags.push(...)` is a *read* of `tags` (found on the prototype) followed by a mutation of that shared array, so every object inheriting from `defaults` sees it. This is why classes put per-instance data in the constructor, never on the prototype. The last case shows the rule that a read-only inherited property also prevents shadowing by assignment (use `Object.defineProperty` if you really need to).",
    },
    {
      id: "pc-instanceof-null-proto",
      title: "instanceof follows the chain; null-prototype dictionaries",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class Animal {}
class Dog extends Animal {}
const d = new Dog();

console.log(d instanceof Dog, d instanceof Animal, d instanceof Object);

// instanceof only inspects the chain, so rewiring it changes the answer
Object.setPrototypeOf(d, Array.prototype);
console.log(d instanceof Dog, d instanceof Array, Array.isArray(d));

// Counting words with a plain object vs a null-prototype object
const words = ["constructor", "toString", "constructor"];

const naive = {};
for (const w of words) naive[w] = (naive[w] ?? 0) + 1;
console.log(typeof naive.constructor);   // inherited function + 1 became a string!

const safe = Object.create(null);
for (const w of words) safe[w] = (safe[w] ?? 0) + 1;
console.log(safe.constructor, safe.toString);`,
      expectedOutput: `true true true
false true false
string
2 1`,
      explanation: "After `setPrototypeOf`, `d` is not a `Dog` any more and claims to be an `Array` to `instanceof`, yet `Array.isArray` (which checks the internal array-ness, not the chain) says `false`. In the word counter, `naive[\"constructor\"]` is not nullish: it inherits `Object`, so `Object + 1` produces a string. The null-prototype object has no inherited keys, so every word starts at `undefined`.",
    },
    {
      id: "pc-layered-config",
      title: "Real-world: layered configuration and the spread pitfall",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const defaults = { retries: 3, timeoutMs: 1000, region: "eu" };
const teamConfig = Object.create(defaults, {
  timeoutMs: { value: 5000, enumerable: true, writable: true },
});
const runtimeConfig = Object.create(teamConfig);
runtimeConfig.retries = 5;

// Lookup resolves each key at the nearest layer
console.log(runtimeConfig.retries, runtimeConfig.timeoutMs, runtimeConfig.region);

// But own-only operations see just the top layer
console.log(Object.keys(runtimeConfig), { ...runtimeConfig });

// Flatten explicitly when the result must be serialised or spread
const flat = {};
for (const key in runtimeConfig) flat[key] = runtimeConfig[key];
console.log(flat);
console.log(JSON.stringify(runtimeConfig), JSON.stringify(flat));`,
      expectedOutput: `5 5000 eu
[ 'retries' ] { retries: 5 }
{ retries: 5, timeoutMs: 5000, region: 'eu' }
{"retries":5} {"retries":5,"timeoutMs":5000,"region":"eu"}`,
      explanation: "Prototype chains are a natural fit for layered settings (defaults → team → runtime overrides): lookups resolve to the most specific layer without copying. The production pitfall is that spread, `Object.keys` and `JSON.stringify` only see **own** enumerable properties, so sending `runtimeConfig` to a worker or over the network silently drops inherited settings. `for...in` includes inherited enumerable keys (shadowed ones only once), which makes it the right tool to flatten.",
    },
  ],

  visualization: {
    id: "js-prototype-chain",
    caption: "Pick a property and watch the lookup start at the instance and hop along `[[Prototype]]` links until it finds an own property or reaches `null`. Notice that assignments always land on the starting object.",
  },

  internals: `### Shapes and prototype lookups in V8

V8 represents each object's layout with a **hidden class** (a *Map* in V8 terms) that also records the object's prototype. Property access sites use **inline caches**: after the first lookup of \`user.greet\`, the cache remembers "for objects with this hidden class, \`greet\` was found on that prototype object", and later lookups skip the walk entirely. To keep this safe, V8 marks prototype objects specially and invalidates the dependent caches whenever a prototype changes shape (a method is added or deleted).

### Why setPrototypeOf is slow

\`Object.setPrototypeOf(obj, p)\` (and assigning \`obj.__proto__\`) changes the hidden class of an *existing* object. Every inline cache that saw the old shape becomes invalid, code optimised under the old assumptions may deoptimise, and the object can be moved into slower "dictionary mode". MDN explicitly warns that this is a very slow operation in every engine. Set the prototype at creation instead: \`Object.create(proto)\`, \`{ __proto__: proto, ... }\` in a literal, or \`class ... extends\`.

### The end of the chain

\`Object.prototype\` is an **immutable prototype exotic object**: its own \`[[Prototype]]\` is fixed to \`null\` and cannot be changed, which prevents cycles at the root. Engines also reject cycles anywhere (\`Object.setPrototypeOf(a, b)\` when \`b\` already inherits from \`a\` throws a TypeError).

> [!WARNING]
> **Prototype pollution.** Code that recursively merges untrusted JSON into objects (\`merge(target, JSON.parse(body))\`) can be tricked by a key \`"__proto__"\` into writing onto \`Object.prototype\`, adding properties to *every* object in the process. Defences: skip \`__proto__\`, \`constructor\` and \`prototype\` keys, use \`Object.create(null)\` or \`Map\` for dictionaries, validate input with a schema, and consider \`Object.freeze(Object.prototype)\` in hardened Node.js services.`,

  mistakes: [
    {
      title: "Putting mutable data on the prototype",
      explanation: "Arrays or objects stored on a prototype are shared by every instance. Mutating them through one instance affects all of them. Per-instance state belongs in the constructor (or class fields).",
      wrong: { language: "javascript", code: `function Cart() {}\nCart.prototype.items = [];\nconst a = new Cart();\nconst b = new Cart();\na.items.push("apple");\nb.items; // [ 'apple' ]: shared!` },
      right: { language: "javascript", code: `function Cart() {\n  this.items = []; // own array per instance\n}` },
    },
    {
      title: "Confusing `.prototype` with the object's prototype",
      explanation: "`instance.prototype` is almost always `undefined`. To read an object's prototype use `Object.getPrototypeOf(instance)`; `Ctor.prototype` is only the template that `new Ctor()` links instances to.",
      wrong: { language: "javascript", code: `const u = new User();\nu.prototype.greet = function () {}; // TypeError: u.prototype is undefined` },
      right: { language: "javascript", code: `User.prototype.greet = function () {}; // or Object.getPrototypeOf(u).greet = ...` },
    },
    {
      title: "Using plain objects as dictionaries for untrusted keys",
      explanation: "Keys such as `constructor`, `toString` or `__proto__` already exist on `{}` through inheritance (or are special). Use `Object.create(null)`, a `Map`, or check with `Object.hasOwn`.",
      wrong: { language: "javascript", code: `const seen = {};\nif (seen[key]) { /* true for key === "toString" */ }` },
      right: { language: "javascript", code: `const seen = new Map();\nif (seen.has(key)) { /* only keys you set */ }` },
    },
    {
      title: "Changing prototypes after creation for 'inheritance'",
      explanation: "`Object.setPrototypeOf` or `obj.__proto__ = x` on live objects is slow and deoptimises code that touches them. Choose the prototype when creating the object.",
    },
  ],

  bestPractices: [
    "Read prototypes with `Object.getPrototypeOf` and create linked objects with `Object.create` or `class ... extends`; avoid `__proto__` accessors in new code.",
    "Keep methods on the prototype and per-instance data on the instance.",
    "Use `Object.hasOwn(obj, key)` for own-property checks; reserve `in` for when inherited members should count.",
    "Use `Map` or `Object.create(null)` for dictionaries with dynamic or untrusted keys, and never deep-merge untrusted input without filtering `__proto__`/`constructor`/`prototype`.",
    "Do not extend built-in prototypes (`Array.prototype.myHelper = ...`) in application or library code: it can clash with future standard methods (the reason `Array.prototype.flatten` had to be named `flat`).",
    "Use `Array.isArray` rather than `instanceof Array` when values may come from another realm.",
  ],

  interview: [
    {
      question: "What is the prototype chain?",
      answer: "Every object has an internal `[[Prototype]]` link to another object or `null`. When a property is not found on an object, the engine looks it up on the prototype, then its prototype, until it finds it or reaches `null` (returning `undefined`). This is how methods are shared and how inheritance (including classes) works in JavaScript.",
      level: "beginner",
    },
    {
      question: "What is the difference between `__proto__`, `[[Prototype]]` and `prototype`?",
      answer: "`[[Prototype]]` is the internal link every object has. `__proto__` is a legacy getter/setter on `Object.prototype` that exposes that link (use `Object.getPrototypeOf`/`Object.create` instead). `prototype` is an ordinary property on constructor functions and classes: the object that becomes the `[[Prototype]]` of instances created with `new`.",
      level: "intermediate",
    },
    {
      question: "How does `instanceof` work, and when can it give a misleading answer?",
      answer: "`a instanceof C` walks `a`'s prototype chain and returns true if it finds `C.prototype` (unless `C` defines `Symbol.hasInstance`). It is misleading when prototypes are changed after creation, when values come from another realm (iframes, `vm` contexts, where `Array.prototype` differs), and for primitives, which always return false. Prefer `Array.isArray` or duck typing in those cases.",
      level: "intermediate",
    },
    {
      question: "What is prototype pollution and how do you prevent it?",
      answer: "An attacker supplies keys like `__proto__` or `constructor.prototype` to code that recursively merges or assigns paths into objects, ending up writing properties onto `Object.prototype`, which then appear on every object (e.g. `isAdmin: true`). Prevent it by validating input against a schema, rejecting those keys in merge/set-path utilities, using `Map` or `Object.create(null)` for dictionaries, and optionally freezing `Object.prototype`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "pc-ex-instanceof",
      title: "Implement instanceof",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `myInstanceOf(value, Ctor)` that returns the same result as `value instanceof Ctor` for ordinary constructors, **without** using `instanceof` or `isPrototypeOf`. Primitives (and `null`/`undefined`) must return `false`.",
      requirements: ["Do not use instanceof or isPrototypeOf", "Walk the chain with Object.getPrototypeOf", "Return false for primitives", "Stop when the chain reaches null"],
      input: "myInstanceOf([], Object)",
      expectedOutput: "true",
      starter: `function myInstanceOf(value, Ctor) {
  return false;
}
`,
      hints: [
        "Only objects and functions have a prototype chain worth walking.",
        "Start with `let proto = Object.getPrototypeOf(value)` and loop while `proto !== null`.",
        "Compare each link with `Ctor.prototype` using `===`.",
      ],
      tests: [
        { description: "array is an Array", call: "myInstanceOf([], Array)", expected: true },
        { description: "array is an Object", call: "myInstanceOf([], Object)", expected: true },
        { description: "subclass instance is an instance of the base", call: "(() => { class A {} class B extends A {} return myInstanceOf(new B(), A); })()", expected: true },
        { description: "unrelated class is false", call: "(() => { class A {} return myInstanceOf({}, A); })()", expected: false },
        { description: "primitives are false", call: "[myInstanceOf(5, Number), myInstanceOf('s', String), myInstanceOf(null, Object)]", expected: [false, false, false], hidden: true },
        { description: "null-prototype objects are not Objects", call: "myInstanceOf(Object.create(null), Object)", expected: false, hidden: true },
        { description: "functions are Functions", call: "myInstanceOf(() => {}, Function)", expected: true, hidden: true },
      ],
      solution: `function myInstanceOf(value, Ctor) {
  if (value === null || (typeof value !== "object" && typeof value !== "function")) {
    return false;
  }
  const target = Ctor.prototype;
  let proto = Object.getPrototypeOf(value);
  while (proto !== null) {
    if (proto === target) return true;
    proto = Object.getPrototypeOf(proto);
  }
  return false;
}`,
      explanation: "This is the spec's `OrdinaryHasInstance` algorithm: reject non-objects, then compare every link of the chain with `Ctor.prototype`. It shows why `instanceof` is about the chain, not about how the object was constructed. The real operator first checks `Ctor[Symbol.hasInstance]` and handles bound functions.",
    },
    {
      kind: "code",
      id: "pc-ex-chain-names",
      title: "List the prototype chain",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `protoChain(obj)` that returns an array of the constructor names of each object on `obj`'s prototype chain (not including `obj` itself). For each prototype, use `proto.constructor.name` if the prototype has an **own** `constructor` property, otherwise `\"(anonymous)\"`. For example `protoChain([])` is `[\"Array\", \"Object\"]`.",
      requirements: ["Exclude obj itself", "Use own constructor properties only", "Return [] for null-prototype objects"],
      input: "protoChain([])",
      expectedOutput: "[ 'Array', 'Object' ]",
      starter: `function protoChain(obj) {
  const names = [];
  return names;
}
`,
      hints: [
        "Loop: `for (let p = Object.getPrototypeOf(obj); p !== null; p = Object.getPrototypeOf(p))`.",
        "`Object.hasOwn(p, \"constructor\")` tells you whether the prototype defines its own constructor.",
      ],
      tests: [
        { description: "array chain", call: "protoChain([])", expected: ["Array", "Object"] },
        { description: "class hierarchy", call: "(() => { class Animal {} class Dog extends Animal {} return protoChain(new Dog()); })()", expected: ["Dog", "Animal", "Object"] },
        { description: "null prototype", call: "protoChain(Object.create(null))", expected: [] },
        { description: "anonymous link", call: "protoChain(Object.create(Object.create(null)))", expected: ["(anonymous)"], hidden: true },
        { description: "functions", call: "protoChain(function f() {})", expected: ["Function", "Object"], hidden: true },
      ],
      solution: `function protoChain(obj) {
  const names = [];
  for (let p = Object.getPrototypeOf(obj); p !== null; p = Object.getPrototypeOf(p)) {
    names.push(Object.hasOwn(p, "constructor") ? p.constructor.name : "(anonymous)");
  }
  return names;
}`,
      explanation: "Each prototype created by a constructor or class carries an own `constructor` back-reference, so walking the chain and reading it reveals the inheritance hierarchy. Objects made with `Object.create` have no own `constructor`, and reading `p.constructor` without the `hasOwn` check would return an *inherited* one, giving a misleading name.",
    },
    {
      kind: "code",
      id: "pc-ex-own-inherited",
      title: "Split own and inherited keys",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `splitKeys(obj)` returning `{ own, inherited }`: `own` is the array of enumerable own string keys (same as `Object.keys`), and `inherited` is the array of enumerable string keys found **only** on the prototype chain (keys shadowed by an own property must not appear in `inherited`). Keep `for...in` order.",
      requirements: ["own equals Object.keys(obj)", "inherited excludes shadowed keys", "Preserve for...in order"],
      input: "splitKeys(Object.assign(Object.create({ a: 1, b: 2 }), { b: 3, c: 4 }))",
      expectedOutput: "{ own: [ 'b', 'c' ], inherited: [ 'a' ] }",
      starter: `function splitKeys(obj) {
  return { own: Object.keys(obj), inherited: [] };
}
`,
      hints: [
        "`for...in` visits enumerable own keys first, then inherited ones, each name once.",
        "Inside the loop, use `Object.hasOwn(obj, key)` to sort keys into the two arrays.",
      ],
      tests: [
        { description: "basic split with shadowing", call: "splitKeys(Object.assign(Object.create({ a: 1, b: 2 }), { b: 3, c: 4 }))", expected: { own: ["b", "c"], inherited: ["a"] } },
        { description: "plain object has no inherited enumerable keys", call: "splitKeys({ x: 1 })", expected: { own: ["x"], inherited: [] } },
        { description: "two levels deep", call: "splitKeys(Object.create(Object.assign(Object.create({ top: 1 }), { mid: 2 })))", expected: { own: [], inherited: ["mid", "top"] }, hidden: true },
      ],
      solution: `function splitKeys(obj) {
  const own = [];
  const inherited = [];
  for (const key in obj) {
    (Object.hasOwn(obj, key) ? own : inherited).push(key);
  }
  return { own, inherited };
}`,
      explanation: "`for...in` enumerates enumerable string keys along the whole chain, reporting a name only once even if several layers define it (the nearest one shadows the others). `Object.hasOwn` then tells you which layer it came from. Non-enumerable built-ins like `toString` never appear.",
    },
  ],

  quiz: [
    {
      id: "pc-q-shadow",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const base = { n: 1 };\nconst obj = Object.create(base);\nobj.n = 2;\nconsole.log(base.n, obj.n);` },
      options: ["1 2", "2 2", "1 1", "2 1"],
      answer: 0,
      optionNotes: [null, "Assignment does not walk up to modify the prototype.", "obj now has its own n.", "base was never modified."],
      explanation: "Assigning `obj.n` creates an own property on `obj` that shadows `base.n`. The prototype is unchanged.",
    },
    {
      id: "pc-q-shared-array",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why do all teams end up with the same members?",
      code: { language: "javascript", code: `function Team() {}\nTeam.prototype.members = [];\nconst a = new Team();\nconst b = new Team();\na.members.push("ann");\nconsole.log(b.members); // [ 'ann' ]` },
      options: [
        "`push` assigns to the prototype through the chain",
        "`members` is read from the shared prototype and the same array is mutated",
        "`new` copies prototype properties onto each instance by reference",
        "Arrays are always shared between objects",
      ],
      answer: 1,
      explanation: "`a.members` is a read that resolves to `Team.prototype.members`; `push` then mutates that one array. No assignment happens, so no own property is created. Initialise `this.members = []` in the constructor.",
    },
    {
      id: "pc-q-prototype-property",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "For `const u = new User()`, `u.prototype === User.prototype` is `true`.",
      answer: false,
      explanation: "Instances do not get a `prototype` property, so `u.prototype` is `undefined`. The correct check is `Object.getPrototypeOf(u) === User.prototype`.",
    },
    {
      id: "pc-q-own-ops",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which operations include **inherited** enumerable properties? (Select all that apply)",
      options: ["`for...in`", "`Object.keys(obj)`", "`key in obj`", "`{ ...obj }`", "`JSON.stringify(obj)`"],
      answers: [0, 2],
      explanation: "`for...in` and the `in` operator walk the chain. `Object.keys`, spread and `JSON.stringify` only consider own enumerable properties.",
    },
    {
      id: "pc-q-end",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "What does `Object.getPrototypeOf(Object.prototype)` return?",
      accepted: ["null"],
      explanation: "`Object.prototype` is the end of ordinary chains; its `[[Prototype]]` is `null` and cannot be changed.",
    },
    {
      id: "pc-q-setproto",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A hot code path calls `Object.setPrototypeOf(record, RecordMethods)` on every row parsed from a database. Profiling shows it is slow. What is the best fix?",
      options: [
        "Use `record.__proto__ = RecordMethods` instead",
        "Create rows with `Object.create(RecordMethods)` (or a class constructor) and assign fields afterwards",
        "Call `Object.freeze(record)` before changing the prototype",
        "Wrap the call in try/catch",
      ],
      answer: 1,
      optionNotes: ["The `__proto__` setter performs the same slow operation.", null, "Frozen objects cannot have their prototype changed at all.", "Error handling does not change the cost."],
      explanation: "Changing the prototype of an existing object invalidates hidden classes and inline caches. Choosing the prototype at creation time gives every row the same stable shape.",
    },
  ],

  recap: [
    "Every object has an internal `[[Prototype]]` link; lookups follow it until a property is found or `null` is reached.",
    "Functions' `.prototype` property is the object `new` links instances to; it is not the function's own prototype.",
    "Assignments create own properties that shadow inherited ones; mutating an inherited object or array affects all inheritors.",
    "`Object.hasOwn`, `Object.keys`, spread and JSON see own properties; `in` and `for...in` also see inherited ones.",
    "`instanceof` checks whether `Ctor.prototype` appears on the chain; it can be fooled and fails across realms.",
    "`Object.create(null)` makes safe dictionaries; `setPrototypeOf` on existing objects is slow.",
  ],

  flashcards: [
    { id: "pc-fc-lookup", kind: "concept", front: "How does a property read resolve?", back: "Own property first; otherwise follow `[[Prototype]]` links until found or `null` (then `undefined`)." },
    { id: "pc-fc-prototype", kind: "definition", front: "What is `Fn.prototype`?", back: "An ordinary property of a constructor: the object that instances created by `new Fn()` get as their `[[Prototype]]`." },
    { id: "pc-fc-write", kind: "mistake", front: "Does `child.x = 1` change `x` on child's prototype?", back: "No. It creates an own `x` on `child` (shadowing), unless the inherited `x` is read-only or has a setter." },
    { id: "pc-fc-instanceof", kind: "interview", front: "What does `a instanceof C` actually test?", back: "Whether `C.prototype` appears anywhere on `a`'s prototype chain." },
    { id: "pc-fc-null", kind: "syntax", front: "How do you create an object with no prototype?", back: "`Object.create(null)`: no `toString`, no `constructor`, no `__proto__` accessor." },
  ],

  references: [
    { label: "MDN: Inheritance and the prototype chain", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Inheritance_and_the_prototype_chain" },
    { label: "MDN: Object.create", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/create" },
    { label: "MDN: Object.setPrototypeOf", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/setPrototypeOf" },
    { label: "MDN: instanceof", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/instanceof" },
    { label: "V8 blog: Fast properties", url: "https://v8.dev/blog/fast-properties" },
  ],
};

export default prototypesAndTheChain;
