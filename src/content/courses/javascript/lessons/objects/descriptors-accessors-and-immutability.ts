import type { Lesson } from "@/types/content";

const descriptorsAccessorsAndImmutability: Lesson = {
  slug: "descriptors-accessors-and-immutability",
  title: "Property Descriptors, Getters and Setters, Object.freeze and Object.seal",
  level: "advanced",
  minutes: 40,
  summary: "Look beneath property values at their descriptors, build computed and validated properties with getters and setters, and lock objects down with preventExtensions, seal and freeze.",
  objectives: [
    "Read and define property descriptors with getOwnPropertyDescriptor(s) and defineProperty/defineProperties",
    "Explain writable, enumerable and configurable and their defaults",
    "Write getters and setters for computed, validated and lazily cached properties",
    "Compare Object.preventExtensions, Object.seal and Object.freeze and implement a deep freeze",
    "Predict when a failed write is silent and when it throws a TypeError",
  ],
  keyConcepts: ["Property descriptor", "Data vs accessor property", "writable", "enumerable", "configurable", "Getter", "Setter", "Object.preventExtensions", "Object.seal", "Object.freeze", "Strict-mode TypeError"],

  what: `Every property has more than a value. Behind it sits a **property descriptor**, a small record of attributes:

- A **data property** has \`value\`, \`writable\` (can the value change?), \`enumerable\` (does it show up in \`Object.keys\`, spread and \`for...in\`?) and \`configurable\` (can it be deleted or have its attributes changed?).
- An **accessor property** has \`get\` and/or \`set\` functions instead of \`value\`/\`writable\`. Reading it calls the **getter**; assigning calls the **setter**.

On top of descriptors, JavaScript offers three levels of object-wide locking: **\`Object.preventExtensions\`** (no new properties), **\`Object.seal\`** (no new properties, none deleted) and **\`Object.freeze\`** (sealed and every data property read-only).`,

  why: `Descriptors and accessors are how the language and libraries implement much of their "magic":

- Built-ins like \`Array.prototype.map\` are **non-enumerable**, which is why they do not appear when you loop over an array.
- Frameworks implement reactivity with accessors (Vue 2 used \`Object.defineProperty\` getters/setters; MobX and Vue 3 use proxies) and ORMs expose computed fields with getters.
- Setters let you **validate** assignments (reject a negative balance) and getters let you expose **derived** values (\`fullName\`) without storing duplicates that can get out of sync.
- \`Object.freeze\` protects shared constants and configuration from accidental mutation, and turns typos into errors in strict-mode code.

Understanding them also explains puzzling behaviour, such as a property you can read but not see in \`Object.keys\`, or an assignment that silently does nothing.`,

  how: `Each object stores, per key, a descriptor plus a global **[[Extensible]]** flag.

- **Assignment** (\`obj.k = v\`) runs \`[[Set]]\`. If the property is an accessor, its setter is called. If it is a data property with \`writable: false\`, the write fails. If the property does not exist and the object is not extensible, the write fails.
- **Definition** (\`Object.defineProperty\`) runs \`[[DefineOwnProperty]]\`, which validates the requested change against the current descriptor. A non-configurable property cannot be deleted, cannot switch between data and accessor, and cannot change \`enumerable\`; the only change allowed is turning \`writable\` from \`true\` to \`false\` (or changing \`value\` while it is still writable).
- **Failure handling**: in **strict mode** (modules, classes, \`"use strict"\` functions) a failed assignment or delete throws a \`TypeError\`. In **sloppy mode** it fails **silently** and the expression still evaluates normally. \`Object.defineProperty\` always throws on failure.

\`Object.freeze(obj)\` sets [[Extensible]] to false and every own property to \`configurable: false\` and (for data properties) \`writable: false\`. \`Object.seal\` does the same except it leaves \`writable\` alone. Both are **shallow**.`,

  subtopics: [
    {
      title: "Property descriptors and their defaults",
      body: `| Attribute | Meaning | Default via literal / assignment | Default via \`defineProperty\` |
|---|---|---|---|
| \`value\` | the stored value | given | \`undefined\` |
| \`writable\` | value can be changed by assignment | \`true\` | \`false\` |
| \`enumerable\` | listed by \`Object.keys\`, spread, \`for...in\`, \`JSON.stringify\` | \`true\` | \`false\` |
| \`configurable\` | can be deleted / reconfigured | \`true\` | \`false\` |

The asymmetric defaults are a common surprise: \`Object.defineProperty(obj, "id", { value: 1 })\` creates a hidden, read-only, permanent property.

Read descriptors with \`Object.getOwnPropertyDescriptor(obj, key)\` or all at once with \`Object.getOwnPropertyDescriptors(obj)\`; define several with \`Object.defineProperties(obj, descriptors)\`.`,
      code: {
        language: "javascript",
        code: `Object.getOwnPropertyDescriptor([], "length");
// { value: 0, writable: true, enumerable: false, configurable: false }

Object.getOwnPropertyDescriptor(Array.prototype, "map").enumerable; // false`,
      },
    },
    {
      title: "Getters and setters",
      body: `Accessors look like properties to the caller but run code:

\`\`\`js
const person = {
  first: "Ada",
  last: "Lovelace",
  get fullName() { return \`\${this.first} \${this.last}\`; },
  set fullName(value) { [this.first, this.last] = value.split(" "); },
};
\`\`\`

Typical uses: **derived values** (always consistent with their sources), **validation** in setters, **lazy initialisation** (compute on first access, then cache), and **backwards-compatible APIs** (turn a field into computed logic without changing callers).

Guidelines: getters should be cheap and side-effect free (people read properties casually, and debuggers evaluate them); a getter without a setter makes the property read-only (writes fail silently in sloppy mode, throw in strict mode). Accessors in classes are covered in the Advanced JavaScript Concepts module.`,
    },
    {
      title: "preventExtensions, seal and freeze",
      body: `| | Add props | Delete props | Change values | Reconfigure | Check |
|---|---|---|---|---|---|
| \`Object.preventExtensions\` | ✗ | ✓ | ✓ | ✓ | \`Object.isExtensible\` |
| \`Object.seal\` | ✗ | ✗ | ✓ | ✗ | \`Object.isSealed\` |
| \`Object.freeze\` | ✗ | ✗ | ✗ | ✗ | \`Object.isFrozen\` |

All three are **one-way**: there is no "unfreeze"; make a copy instead. All three are **shallow**: a frozen object's nested objects remain mutable unless you freeze them too (deep freeze). Setters on a frozen object still run, because freezing does not touch accessor functions or the state they close over.`,
    },
    {
      title: "Silent failure vs TypeError (strict mode)",
      body: `Whether a forbidden write throws depends on the **code doing the write**, not on the object:

- ES modules and \`class\` bodies are always strict, so in modern app code a write to a frozen object **throws** \`TypeError\`.
- Classic scripts and plain functions without \`"use strict"\` are sloppy: the write is **ignored silently**.

Silent failures are dangerous because the program continues with stale data. This is one of the strongest reasons to write all code as modules (or with \`"use strict"\`), where mistakes surface immediately.

> [!NOTE]
> \`Object.defineProperty\`, \`Object.assign\` (which uses strict \`[[Set]]\` internally) and \`Reflect.defineProperty\` never fail silently: the first two throw, and \`Reflect\` returns \`false\`.`,
    },
  ],

  syntax: {
    body: "Descriptor, accessor and locking APIs:",
    code: {
      language: "javascript",
      code: `// Inspect
Object.getOwnPropertyDescriptor(obj, "key");
Object.getOwnPropertyDescriptors(obj);

// Define (flags default to false here!)
Object.defineProperty(obj, "id", { value: 1, writable: false, enumerable: true, configurable: false });
Object.defineProperties(obj, {
  total: { get() { return this.a + this.b; }, enumerable: true },
});

// Accessors in a literal
const o = {
  get area() { return this.w * this.h; },
  set area(v) { throw new Error("area is derived"); },
};

// Locking (shallow, irreversible)
Object.preventExtensions(obj); Object.isExtensible(obj);
Object.seal(obj);              Object.isSealed(obj);
Object.freeze(obj);            Object.isFrozen(obj);`,
    },
  },

  examples: [
    {
      id: "da-inspect-descriptors",
      title: "Inspecting and defining descriptors",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const user = { name: "Ada" };
console.log(Object.getOwnPropertyDescriptor(user, "name"));

Object.defineProperty(user, "id", { value: 42 }); // all flags default to false
console.log(Object.getOwnPropertyDescriptor(user, "id"));

console.log(user, Object.keys(user), user.id);

user.id = 99;          // sloppy mode: silently ignored
delete user.id;        // non-configurable: silently ignored
console.log(user.id);`,
      expectedOutput: `{ value: 'Ada', writable: true, enumerable: true, configurable: true }
{ value: 42, writable: false, enumerable: false, configurable: false }
{ name: 'Ada' } [ 'name' ] 42
42`,
      explanation: "Properties created by a literal or assignment get all flags `true`. `defineProperty` defaults every omitted flag to `false`, so `id` is read-only, hidden from `Object.keys` and console output, and cannot be deleted. Because this snippet runs in sloppy mode, the failing write and delete do nothing and raise no error.",
    },
    {
      id: "da-getters-setters",
      title: "Derived and validated properties with getters and setters",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const temperature = {
  celsius: 20,
  get fahrenheit() {
    return this.celsius * 9 / 5 + 32;
  },
  set fahrenheit(f) {
    this.celsius = (f - 32) * 5 / 9;
  },
};
console.log(temperature.fahrenheit);
temperature.fahrenheit = 212;
console.log(temperature.celsius);
console.log(temperature);

let balance = 0;
const account = {};
Object.defineProperty(account, "balance", {
  enumerable: true,
  get() { return balance; },
  set(value) {
    if (!Number.isFinite(value) || value < 0) throw new RangeError("invalid balance");
    balance = value;
  },
});
account.balance = 50;
try {
  account.balance = -5;
} catch (err) {
  console.log(err.name + ": " + err.message);
}
console.log(account.balance);`,
      expectedOutput: `68
100
{ celsius: 100, fahrenheit: [Getter/Setter] }
RangeError: invalid balance
50`,
      explanation: "`fahrenheit` stores nothing: the getter derives it from `celsius` and the setter converts back, so the two can never disagree. Console output shows accessors as `[Getter/Setter]` rather than invoking them. The `balance` setter validates input and throws on invalid values, so bad data never reaches the closed-over state.",
    },
    {
      id: "da-freeze-seal",
      title: "preventExtensions vs seal vs freeze, sloppy vs strict",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const frozen = Object.freeze({ a: 1, nested: { b: 1 } });
const sealed = Object.seal({ a: 1 });
const closed = Object.preventExtensions({ a: 1 });

// Sloppy-mode writes: failures are silent
frozen.a = 2; frozen.c = 3; delete frozen.a; frozen.nested.b = 2;
sealed.a = 2; sealed.c = 3; delete sealed.a;
closed.a = 2; closed.c = 3; delete closed.a;

console.log(frozen);
console.log(sealed);
console.log(closed);
console.log(Object.isFrozen(frozen), Object.isSealed(sealed), Object.isExtensible(closed));

function strictAssign(obj, key, value) {
  "use strict";
  try {
    obj[key] = value;
    return "ok";
  } catch (err) {
    return err.name;
  }
}
console.log(strictAssign(frozen, "a", 5), strictAssign(sealed, "c", 1), strictAssign(sealed, "a", 3));`,
      expectedOutput: `{ a: 1, nested: { b: 2 } }
{ a: 2 }
{}
true true false
TypeError TypeError ok`,
      explanation: "The frozen object rejects every change, but `nested` was not frozen, so its `b` changed: freezing is shallow. The sealed object accepts the value change but rejects the new key and the delete. The non-extensible object allows the update and delete but not the new key. Inside a strict-mode function the same forbidden writes throw `TypeError` instead of failing silently.",
    },
    {
      id: "da-lazy-getter",
      title: "Lazy, self-replacing getter",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `let computations = 0;

const report = {
  rows: [3, 1, 2],
  get sorted() {
    computations++;
    const value = [...this.rows].sort((a, b) => a - b);
    // Replace the accessor with a plain data property: later reads are free.
    Object.defineProperty(this, "sorted", { value, writable: false, enumerable: true });
    return value;
  },
};

console.log(report.sorted, report.sorted, computations);
const desc = Object.getOwnPropertyDescriptor(report, "sorted");
console.log("get" in desc, desc.writable, desc.configurable);`,
      expectedOutput: `[ 1, 2, 3 ] [ 1, 2, 3 ] 1
false false true`,
      explanation: "The first read runs the getter, which computes the value and redefines `sorted` as a data property on the same object. This works because literal accessors are `configurable: true`. The second read finds the data property and never calls the getter again, so `computations` is 1. `configurable` stays `true` because the redefinition did not mention it. This pattern is used for expensive, rarely needed derived values.",
    },
    {
      id: "da-sealed-settings",
      title: "Real-world: a validated, typo-proof settings object",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function createSettings() {
  const state = { volume: 50 };
  const settings = {};
  Object.defineProperties(settings, {
    volume: {
      enumerable: true,
      get: () => state.volume,
      set(v) {
        if (!Number.isInteger(v) || v < 0 || v > 100) {
          throw new RangeError(\`volume must be 0-100, got \${v}\`);
        }
        state.volume = v;
      },
    },
    version: { value: "2.1.0", enumerable: true }, // read-only
  });
  return Object.seal(settings); // no new (misspelt) keys
}

function applyPatch(settings, patch) {
  "use strict";
  for (const [key, value] of Object.entries(patch)) {
    try {
      settings[key] = value;
      console.log(\`set \${key}\`);
    } catch (err) {
      console.log(\`\${key}: \${err.name}\`);
    }
  }
}

const settings = createSettings();
applyPatch(settings, { volume: 80, volumee: 10, version: "3.0.0" });
applyPatch(settings, { volume: 101 });
console.log(settings.volume, settings.version, JSON.stringify(settings));`,
      expectedOutput: `set volume
volumee: TypeError
version: TypeError
volume: RangeError
80 2.1.0 {"volume":80,"version":"2.1.0"}`,
      explanation: "The setter enforces a valid range, `version` is read-only (`writable: false` by default), and `Object.seal` rejects unknown keys, so the typo `volumee` throws in strict code instead of silently creating a property nobody reads. `JSON.stringify` includes enumerable accessors by calling their getters.",
    },
  ],

  internals: `### Descriptor storage

In V8, an object's hidden class stores, for each named property, its key, its attributes (writable/enumerable/configurable packed as bits) and where the value lives. Changing attributes with \`defineProperty\` creates a hidden-class transition just like adding a property. Accessor properties store an \`AccessorPair\` (getter, setter) in the value slot. Freezing transitions the object to a frozen hidden class, so engines can quickly check "is this frozen?" and, in some cases, treat frozen values as constants during optimisation.

### [[DefineOwnProperty]] validation

The spec's \`ValidateAndApplyPropertyDescriptor\` decides whether a definition is allowed. Key rules for an existing **non-configurable** property:

1. It cannot become configurable or change \`enumerable\`.
2. It cannot switch between data and accessor kinds.
3. If it is a non-writable data property, its \`value\` cannot change (unless it is the same value per \`SameValue\`) and it cannot become writable.
4. Changing \`writable: true → false\` is allowed (that is how \`freeze\` works on already-sealed properties).

### [[Set]] and inherited read-only properties

Assignment consults the **prototype chain**: if an inherited property is a non-writable data property, assignment on the child fails too (it does not create an own "shadowing" property). If an inherited property is an accessor, its setter runs with \`this\` set to the child. This is why freezing a prototype can unexpectedly block assignments on instances (the so-called *override mistake*).

### Strict vs sloppy

\`[[Set]]\` and \`[[Delete]]\` return \`false\` on failure. The *calling code* decides what to do: strict-mode code throws a \`TypeError\`; sloppy code discards the result. \`Reflect.set\`/\`Reflect.deleteProperty\` expose that boolean directly.`,

  mistakes: [
    {
      title: "Forgetting that defineProperty flags default to false",
      explanation: "A property defined without explicit flags is read-only, non-enumerable and non-configurable. It disappears from `Object.keys`, spread and JSON, and cannot be changed later.",
      wrong: { language: "javascript", code: `Object.defineProperty(user, "role", { value: "admin" });\nJSON.stringify(user); // role missing\nuser.role = "guest";  // silently ignored (sloppy)` },
      right: { language: "javascript", code: `Object.defineProperty(user, "role", {\n  value: "admin", writable: true, enumerable: true, configurable: true,\n});` },
    },
    {
      title: "A setter that assigns to its own property",
      explanation: "Assigning `this.name` inside the `name` setter calls the setter again, recursing until the stack overflows. Store the value under a different key or in a closure/private field.",
      wrong: { language: "javascript", code: `const user = {\n  set name(v) { this.name = v.trim(); }, // infinite recursion\n};` },
      right: { language: "javascript", code: `const user = {\n  _name: "",\n  get name() { return this._name; },\n  set name(v) { this._name = v.trim(); },\n};` },
    },
    {
      title: "Believing Object.freeze is deep",
      explanation: "`Object.freeze` only affects the object's own properties. Nested objects and arrays stay mutable. Freeze recursively if you need full immutability.",
      wrong: { language: "javascript", code: `const CONFIG = Object.freeze({ db: { host: "prod" } });\nCONFIG.db.host = "localhost"; // works!` },
      right: { language: "javascript", code: `const CONFIG = deepFreeze({ db: { host: "prod" } });\n// or keep config in a module and expose read-only getters` },
    },
    {
      title: "Relying on frozen objects in sloppy-mode scripts",
      explanation: "In non-strict code, writes to frozen objects are silently ignored, so bugs go unnoticed. Use ES modules (always strict) or add \"use strict\" so violations throw.",
    },
  ],

  bestPractices: [
    "Always spell out `writable`, `enumerable` and `configurable` when using `Object.defineProperty`, so intent is explicit.",
    "Use getters for cheap, derived, side-effect-free values; use methods for expensive or effectful work.",
    "Validate in setters (or constructors) and throw meaningful errors rather than storing invalid state.",
    "Freeze shared constants, enums and default configuration objects; deep-freeze if they contain nested data.",
    "Write code as ES modules (strict mode) so forbidden writes throw instead of failing silently.",
    "Prefer copying (`{ ...obj, key: value }`) over unfreezing; frozen objects are a natural fit for immutable update patterns.",
    "Measure before deep-freezing large object graphs in hot paths: a single freeze is cheap, but repeatedly walking and freezing big graphs is not.",
  ],

  interview: [
    {
      question: "What is the difference between Object.freeze and Object.seal?",
      answer: "Both prevent adding and deleting properties and make all properties non-configurable. `seal` leaves existing data properties writable, so their values can still change; `freeze` additionally makes them non-writable. Both are shallow and irreversible. `Object.preventExtensions` is the weakest: it only blocks new properties.",
      level: "beginner",
    },
    {
      question: "Why don't array methods like `map` show up in a `for...in` loop over an array?",
      answer: "They are defined on `Array.prototype` with `enumerable: false`. `for...in` walks own and inherited **enumerable** string keys, so non-enumerable built-ins are skipped. Adding an enumerable method to `Array.prototype` by plain assignment would make it appear in every `for...in`, one reason not to extend built-ins.",
      level: "intermediate",
    },
    {
      question: "How would you implement a deep freeze, and what are the pitfalls?",
      answer: "Freeze the object, then recurse into each own property value that is a non-null object (or function) and not already frozen. Freezing before recursing and skipping already-frozen objects prevents infinite loops on cycles. Pitfalls: it mutates the input permanently; it can freeze objects shared with other code (including library internals); it does not freeze Map/Set contents (their entries are internal slots, not properties); and typed arrays with elements cannot be frozen at all (`Object.freeze` throws).",
      level: "advanced",
    },
    {
      question: "When does assigning to a non-writable property throw, and when is it silent?",
      answer: "It depends on the strictness of the code performing the assignment. In strict mode (ES modules, classes, \"use strict\" functions) the failed `[[Set]]` throws a `TypeError`. In sloppy-mode code it is silently ignored. `Object.defineProperty` always throws on an invalid redefinition, and `Reflect.set` returns `false`.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "da-ex-temperature",
      title: "Temperature with a validated accessor",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `createTemperature(celsius)` that returns an object with a `celsius` data property and a `kelvin` **accessor**: reading `kelvin` returns `celsius + 273.15`; assigning `kelvin` updates `celsius`, but throws a `RangeError` if the new value is below 0 (absolute zero).",
      requirements: ["`kelvin` must be a getter/setter pair, not stored data", "Throw a RangeError for negative kelvin", "Changing `celsius` must be reflected by `kelvin`"],
      input: "const t = createTemperature(0); t.kelvin",
      expectedOutput: "273.15",
      starter: `function createTemperature(celsius) {
  return {
    celsius,
    kelvin: celsius + 273.15,
  };
}
`,
      hints: [
        "Use `get kelvin() { ... }` and `set kelvin(value) { ... }` in the object literal.",
        "In the setter, check `value < 0` first and `throw new RangeError(...)`; otherwise set `this.celsius = value - 273.15`.",
      ],
      tests: [
        { description: "reads kelvin", call: "createTemperature(0).kelvin", expected: 273.15 },
        { description: "kelvin follows celsius", call: "(() => { const t = createTemperature(0); t.celsius = 100; return t.kelvin; })()", expected: 373.15 },
        { description: "setting kelvin updates celsius", call: "(() => { const t = createTemperature(0); t.kelvin = 273.15; return t.celsius; })()", expected: 0 },
        { description: "negative kelvin throws RangeError", call: "(() => { const t = createTemperature(5); try { t.kelvin = -1; return \"no error\"; } catch (e) { return [e.name, t.celsius]; } })()", expected: ["RangeError", 5], hidden: true },
        { description: "kelvin is an accessor", call: "typeof Object.getOwnPropertyDescriptor(createTemperature(1), \"kelvin\").get", expected: "function", hidden: true },
      ],
      solution: `function createTemperature(celsius) {
  return {
    celsius,
    get kelvin() {
      return this.celsius + 273.15;
    },
    set kelvin(value) {
      if (value < 0) throw new RangeError("Temperature below absolute zero");
      this.celsius = value - 273.15;
    },
  };
}`,
      explanation: "Only `celsius` is stored; `kelvin` is derived on every read, so it can never drift out of sync. The setter validates before changing state, so a rejected assignment leaves the object untouched (the hidden test checks `celsius` is still 5).",
    },
    {
      kind: "code",
      id: "da-ex-deep-freeze",
      title: "deepFreeze with cycle safety",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `deepFreeze(obj)` that freezes `obj` and, recursively, every nested object and array reachable through its own property values, then returns `obj`. It must not loop forever on circular references.",
      requirements: ["Freeze the root and all nested objects/arrays", "Return the same object it was given", "Terminate on circular structures"],
      input: "const cfg = deepFreeze({ db: { hosts: [\"a\"] } }); Object.isFrozen(cfg.db.hosts)",
      expectedOutput: "true",
      starter: `function deepFreeze(obj) {
  return Object.freeze(obj);
}
`,
      hints: [
        "Freeze the object first, then loop over `Object.values(obj)`.",
        "Recurse only into values that are objects (`typeof v === \"object\" && v !== null`).",
        "Skip values where `Object.isFrozen(v)` is already true: because you freeze before recursing, a cycle leads back to a frozen object and stops.",
      ],
      tests: [
        { description: "freezes nested arrays", call: "Object.isFrozen(deepFreeze({ db: { hosts: [\"a\"] } }).db.hosts)", expected: true },
        { description: "returns the same object", call: "(() => { const o = {}; return deepFreeze(o) === o; })()", expected: true },
        { description: "nested writes are ignored", call: "(() => { const o = deepFreeze({ a: { b: 1 } }); o.a.b = 2; return o.a.b; })()", expected: 1 },
        { description: "handles cycles", call: "(() => { const a = { x: {} }; a.x.back = a; deepFreeze(a); return [Object.isFrozen(a), Object.isFrozen(a.x)]; })()", expected: [true, true], hidden: true },
        { description: "primitives inside are fine", call: "Object.isFrozen(deepFreeze({ n: 1, s: \"x\", nil: null }))", expected: true, hidden: true },
      ],
      solution: `function deepFreeze(obj) {
  Object.freeze(obj);
  for (const value of Object.values(obj)) {
    if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
      deepFreeze(value);
    }
  }
  return obj;
}`,
      explanation: "`Object.freeze` is shallow, so we walk own property values and freeze each nested object. Freezing the current object *before* visiting its children means that when a cycle leads back to it, `Object.isFrozen` is already true and recursion stops. (`Object.values` skips symbol-keyed and non-enumerable properties; use `Reflect.ownKeys` for a fully exhaustive version.)",
    },
    {
      kind: "code",
      id: "da-ex-exact-copy",
      title: "Copy an object including accessors and prototype",
      difficulty: "hard",
      language: "javascript",
      prompt: "Spread and `Object.assign` call getters and copy their *current values*, lose non-enumerable properties and drop the prototype. Write `exactCopy(obj)` that returns a shallow copy which keeps **the same prototype** and **identical property descriptors** (getters stay live getters, non-enumerable stays non-enumerable).",
      requirements: ["Preserve the prototype", "Preserve accessor properties as accessors", "Preserve non-enumerable and read-only properties"],
      input: "exactCopy({ a: 1, get double() { return this.a * 2; } })",
      expectedOutput: "a copy whose `double` still follows `a`",
      starter: `function exactCopy(obj) {
  return { ...obj };
}
`,
      hints: [
        "`Object.getOwnPropertyDescriptors(obj)` returns every own property's descriptor, including symbols and accessors.",
        "`Object.create(proto, descriptors)` creates an object with a given prototype and defines properties from descriptors.",
        "Combine them with `Object.getPrototypeOf(obj)`.",
      ],
      tests: [
        { description: "getter stays live", call: "(() => { const c = exactCopy({ a: 1, get double() { return this.a * 2; } }); c.a = 5; return c.double; })()", expected: 10 },
        { description: "prototype preserved", call: "(() => { const proto = { hello() { return \"hi\"; } }; const c = exactCopy(Object.create(proto)); return Object.getPrototypeOf(c) === proto; })()", expected: true },
        { description: "non-enumerable preserved", call: "(() => { const o = Object.defineProperty({}, \"secret\", { value: 7 }); const c = exactCopy(o); return [c.secret, Object.keys(c).length]; })()", expected: [7, 0] },
        { description: "read-only preserved", call: "Object.getOwnPropertyDescriptor(exactCopy(Object.freeze({ x: 1 })), \"x\").writable", expected: false, hidden: true },
        { description: "copy is a different object", call: "(() => { const o = { a: 1 }; return exactCopy(o) !== o; })()", expected: true, hidden: true },
      ],
      solution: `function exactCopy(obj) {
  return Object.create(
    Object.getPrototypeOf(obj),
    Object.getOwnPropertyDescriptors(obj)
  );
}`,
      explanation: "`Object.getOwnPropertyDescriptors` captures each property's full descriptor (including `get`/`set` functions, flags and symbol keys), and `Object.create` defines them on a new object linked to the original prototype. Because accessor functions are copied rather than invoked, `double` keeps computing from the copy's own `a`. It is still shallow: nested objects are shared, and the copy is not frozen/sealed even if the original was (extensibility is not part of descriptors).",
    },
  ],

  quiz: [
    {
      id: "da-q-define-defaults",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const o = { a: 1 };\nObject.defineProperty(o, "b", { value: 2 });\nconsole.log(Object.keys(o), JSON.stringify(o));` },
      options: ["[ 'a', 'b' ] {\"a\":1,\"b\":2}", "[ 'a' ] {\"a\":1}", "[ 'a' ] {\"a\":1,\"b\":2}", "TypeError"],
      answer: 1,
      optionNotes: ["`b` was defined with `enumerable: false` by default.", null, "`JSON.stringify` also skips non-enumerable properties.", "Defining a new property on an extensible object is allowed."],
      explanation: "Omitted flags default to `false` in `defineProperty`, so `b` is non-enumerable and skipped by both `Object.keys` and `JSON.stringify`, though `o.b` still reads 2.",
    },
    {
      id: "da-q-freeze-shallow",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "After `const c = Object.freeze({ list: [] })`, calling `c.list.push(1)` fails.",
      answer: false,
      explanation: "`Object.freeze` is shallow. `c.list` cannot be reassigned, but the array it references is not frozen, so `push` works.",
    },
    {
      id: "da-q-seal",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which operation is still allowed on a **sealed** object?",
      options: ["Adding a new property", "Deleting an existing property", "Changing the value of an existing writable property", "Turning a data property into an accessor"],
      answer: 2,
      explanation: "`Object.seal` blocks additions, deletions and reconfiguration, but leaves data properties writable. `Object.freeze` would also block value changes.",
    },
    {
      id: "da-q-setter-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Setting `user.email = \"A@B.CO\"` crashes with `RangeError: Maximum call stack size exceeded`. Why?",
      code: { language: "javascript", code: `const user = {\n  get email() { return this.email; },\n  set email(v) { this.email = v.toLowerCase(); },\n};` },
      options: [
        "`toLowerCase` is recursive",
        "The setter assigns `this.email`, which calls the setter again (and the getter reads itself too)",
        "Accessors cannot be used in object literals",
        "The getter must be declared after the setter",
      ],
      answer: 1,
      explanation: "Inside the accessor, `this.email` refers to the accessor property itself, so each assignment re-enters the setter forever. Store the value elsewhere, e.g. `this._email` or a private class field.",
    },
    {
      id: "da-q-strict-throws",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "In an ES module (strict mode), which statements throw a TypeError? Assume `f = Object.freeze({ a: 1 })` and `p = Object.preventExtensions({ b: 1 })`.",
      options: ["`f.a = 2`", "`delete p.b`", "`p.c = 3`", "`console.log(f.zzz)`"],
      answers: [0, 2],
      explanation: "Writing a non-writable property and adding to a non-extensible object both fail and throw in strict mode. Deleting from a merely non-extensible object is allowed. Reading a missing property just returns `undefined`.",
    },
    {
      id: "da-q-descriptors-all",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the call that returns **all** own property descriptors of `obj` in one object: `Object.________(obj)`",
      accepted: ["getOwnPropertyDescriptors", "Object.getOwnPropertyDescriptors"],
      explanation: "`Object.getOwnPropertyDescriptors(obj)` (ES2017) returns an object mapping each own key (including symbols) to its descriptor, ready to pass to `Object.create` or `Object.defineProperties`.",
    },
  ],

  recap: [
    "Every property has a descriptor: data (`value`, `writable`) or accessor (`get`, `set`), plus `enumerable` and `configurable`.",
    "Literals and assignment create properties with all flags `true`; `defineProperty` defaults omitted flags to `false`.",
    "Non-enumerable properties are skipped by `Object.keys`, spread, `for...in` and `JSON.stringify`.",
    "Getters derive values; setters validate or transform assignments. Never assign to the accessor's own name inside it.",
    "preventExtensions blocks additions; seal also blocks deletions; freeze also blocks value changes. All are shallow and irreversible.",
    "Forbidden writes throw `TypeError` in strict code and fail silently in sloppy code.",
    "`Object.create(proto, Object.getOwnPropertyDescriptors(o))` copies an object exactly (shallow).",
  ],

  flashcards: [
    { id: "da-fc-flags", kind: "definition", front: "The four attributes of a data property?", back: "`value`, `writable`, `enumerable`, `configurable`." },
    { id: "da-fc-defaults", kind: "mistake", front: "Default flags in `Object.defineProperty`?", back: "All omitted flags default to `false` (read-only, hidden, permanent)." },
    { id: "da-fc-levels", kind: "concept", front: "preventExtensions vs seal vs freeze?", back: "No new props → + no deletes/reconfig → + no value changes. All shallow." },
    { id: "da-fc-strict", kind: "interview", front: "Does writing to a frozen object throw?", back: "Only in strict-mode code (modules, classes, \"use strict\"). Sloppy code ignores the write silently." },
    { id: "da-fc-accessor", kind: "syntax", front: "Getter/setter in an object literal?", back: "`{ get full() { ... }, set full(v) { ... } }`" },
  ],

  references: [
    { label: "MDN: Object.defineProperty()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/defineProperty" },
    { label: "MDN: getter", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/get" },
    { label: "MDN: Object.freeze()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze" },
    { label: "MDN: Object.seal()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/seal" },
    { label: "ECMAScript: ValidateAndApplyPropertyDescriptor", url: "https://tc39.es/ecma262/#sec-validateandapplypropertydescriptor" },
  ],
};

export default descriptorsAccessorsAndImmutability;
