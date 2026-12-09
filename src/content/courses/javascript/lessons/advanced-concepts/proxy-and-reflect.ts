import type { Lesson } from "@/types/content";

const proxyAndReflect: Lesson = {
  slug: "proxy-and-reflect",
  title: "Proxy and Reflect: Metaprogramming",
  level: "advanced",
  minutes: 40,
  summary: "Intercept fundamental object operations with Proxy traps, forward them correctly with Reflect, and understand the invariants, limits and costs behind validation layers and reactive state libraries.",
  objectives: [
    "Create proxies with get, set, has, deleteProperty, ownKeys, apply and construct traps",
    "Forward operations with Reflect and explain why the receiver argument matters",
    "Describe proxy invariants and why some traps throw TypeError",
    "Recognise why proxies break with private fields and internal slots (Map, Date) and how to work around it",
    "Apply proxies to validation, defaults, logging, revocable access and reactivity",
  ],
  keyConcepts: ["Proxy", "Target", "Handler", "Trap", "Reflect", "Receiver", "Invariants", "Internal methods", "Internal slots", "Revocable proxy", "Reactivity"],

  what: `A **Proxy** wraps a **target** object and lets a **handler** intercept the fundamental operations performed on it: reading a property, writing one, checking \`in\`, deleting, listing keys, calling a function, using \`new\`, and more. Each intercepting function in the handler is called a **trap**. Operations without a trap are forwarded to the target unchanged.

**Reflect** is a built-in namespace object with one static method per trap (\`Reflect.get\`, \`Reflect.set\`, \`Reflect.has\`, \`Reflect.ownKeys\`, \`Reflect.apply\`, \`Reflect.construct\`, …). Each method performs the *default* behaviour of that operation. Inside a trap, calling the matching \`Reflect\` method is the correct way to say "now do what would normally happen".

Together they are JavaScript's **metaprogramming** API: code that customises how the language treats objects.`,

  why: `Proxies make it possible to build behaviour that would otherwise require changing every call site:

- **Reactivity.** Vue 3's \`reactive()\`, MobX and Valtio wrap state in proxies so that reading a property *tracks a dependency* and writing one *triggers updates*, with plain \`state.count++\` syntax.
- **Validation and contracts.** Reject invalid writes to a config or model object at the moment they happen, not later when the bad value causes an unrelated crash.
- **Defaults and fallbacks.** Return a default for missing keys, support negative array indices, or build fluent APIs where any property name works (\`api.users.get()\`).
- **Access control.** Hand out a revocable view of an object to plugin or third-party code and cut it off later.
- **Observability and testing.** Log every access, build mocks and spies (\`apply\` trap), or detect which fields a function actually uses.

\`Reflect\` matters even without proxies: it offers function forms of operators (\`Reflect.has\` for \`in\`, \`Reflect.deleteProperty\` for \`delete\`) that return booleans instead of throwing, and \`Reflect.ownKeys\` lists string and symbol keys in one call.`,

  how: `The specification defines every object operation in terms of a small set of **internal methods**: \`[[Get]]\`, \`[[Set]]\`, \`[[HasProperty]]\`, \`[[Delete]]\`, \`[[OwnPropertyKeys]]\`, \`[[GetOwnProperty]]\`, \`[[DefineOwnProperty]]\`, \`[[GetPrototypeOf]]\`, \`[[SetPrototypeOf]]\`, \`[[IsExtensible]]\`, \`[[PreventExtensions]]\`, plus \`[[Call]]\` and \`[[Construct]]\` for functions. Ordinary objects implement them with the standard algorithms.

A proxy is an **exotic object** whose internal methods look up the matching trap on the handler. \`proxy.x\` runs the proxy's \`[[Get]]\`, which calls \`handler.get(target, "x", receiver)\` if it exists, or \`target.[[Get]]("x", receiver)\` otherwise. Syntax, built-ins and library code all go through these internal methods, which is why a proxy can intercept \`JSON.stringify\`, spread, \`Object.keys\` and \`for...in\` without any of them knowing.

After a trap returns, the engine checks **invariants**: rules that keep the language consistent. For example, if the target has a non-configurable, non-writable property, the \`get\` trap must return its actual value; \`ownKeys\` must report every non-configurable key. Violations throw a \`TypeError\`. A \`set\` or \`deleteProperty\` trap returning \`false\` signals failure: in strict-mode code that becomes a \`TypeError\`, in sloppy code it is silently ignored.`,

  subtopics: [
    {
      title: "Targets, handlers and the common traps",
      body: `\`new Proxy(target, handler)\` returns a new object; the target is not modified or copied. Code holding the original target bypasses the proxy entirely, so give consumers only the proxy.

| Trap | Intercepts |
|---|---|
| \`get(target, key, receiver)\` | \`obj.key\`, \`obj[key]\`, destructuring, inherited reads |
| \`set(target, key, value, receiver)\` | assignment; must return \`true\` on success |
| \`has(target, key)\` | \`key in obj\`, \`with\` lookups |
| \`deleteProperty(target, key)\` | \`delete obj.key\` |
| \`ownKeys(target)\` | \`Object.keys\`, \`Reflect.ownKeys\`, \`for...in\`, spread, JSON |
| \`getOwnPropertyDescriptor(target, key)\` | \`Object.getOwnPropertyDescriptor\`, and the enumerability check in \`Object.keys\` |
| \`defineProperty\`, \`getPrototypeOf\`, \`setPrototypeOf\` | the matching \`Object\` operations |
| \`apply(target, thisArg, args)\` | calling a proxied **function** |
| \`construct(target, args, newTarget)\` | \`new\` on a proxied constructor; must return an object |

Keys arrive as strings or symbols: \`proxy[0]\` passes \`"0"\`. Always handle symbol keys (for example \`Symbol.iterator\`, \`Symbol.toPrimitive\`) sensibly, usually by forwarding them.`,
    },
    {
      title: "Reflect and the receiver",
      body: `The \`receiver\` in \`get\`/\`set\` is the object the operation started on: usually the proxy itself, but it can be an object that *inherits* from the proxy. Getters and setters use the receiver as \`this\`.

Writing \`return target[key]\` in a \`get\` trap runs getters with \`this === target\`, which is wrong when the proxy is a prototype or when the getter should see other trapped properties. \`Reflect.get(target, key, receiver)\` performs the default lookup with the correct \`this\`. The same applies to \`Reflect.set\`, which also returns the boolean the \`set\` trap needs to return.

Rule of thumb: **every trap should end by forwarding with the matching \`Reflect\` method and the same arguments**, unless it deliberately replaces the behaviour.`,
      code: {
        language: "javascript",
        code: `const handler = {
  get(target, key, receiver) {
    // custom logic here...
    return Reflect.get(target, key, receiver); // default behaviour, correct 'this'
  },
  set(target, key, value, receiver) {
    return Reflect.set(target, key, value, receiver); // returns true/false
  },
};`,
      },
    },
    {
      title: "Invariants: what a proxy is not allowed to lie about",
      body: `Proxies can customise behaviour but cannot break the guarantees other code relies on. Examples:

- \`get\` must report the real value of a non-writable, non-configurable data property (so frozen objects stay trustworthy).
- \`has\` cannot hide a non-configurable property or any property of a non-extensible target.
- \`ownKeys\` must return a list without duplicates that includes every non-configurable own key; for non-extensible targets it must match exactly.
- \`getPrototypeOf\` on a non-extensible target must return the real prototype.
- \`construct\` must return an object.

Violations throw \`TypeError\` at the moment of the operation. In practice this mostly bites when you proxy **frozen** objects or try to "add" virtual keys through \`ownKeys\` without also answering \`getOwnPropertyDescriptor\` consistently.`,
    },
    {
      title: "Limits: private fields, internal slots and identity",
      body: `A proxy only intercepts internal *methods*. Many built-ins store data in **internal slots** (\`[[MapData]]\` of a Map, \`[[DateValue]]\` of a Date, the elements of a typed array), and class **\`#private\`** fields are stored per object in a way the proxy does not forward. When a method such as \`Map.prototype.get\` or a getter reading \`this.#balance\` runs with \`this\` set to the *proxy*, the proxy has no such slot or field and a \`TypeError\` is thrown.

Workarounds: in the \`get\` trap, bind functions to the target (\`value.bind(target)\`), or proxy a plain wrapper object instead. Vue 3 has special collection handlers for exactly this reason.

Also remember that **a proxy is a different object** from its target: \`proxy === target\` is \`false\`, so a \`Set\` or \`WeakMap\` keyed by the target will not find the proxy. Libraries keep a \`WeakMap\` from target to proxy so the same target always yields the same proxy.`,
    },
    {
      title: "Revocable proxies and the function traps",
      body: `\`Proxy.revocable(target, handler)\` returns \`{ proxy, revoke }\`. After \`revoke()\`, *every* operation on the proxy throws a \`TypeError\`, and the proxy drops its references to target and handler so they can be garbage-collected. This is the "membrane" pattern for giving untrusted code temporary access.

Proxies whose target is a function can trap \`apply\` (calls) and \`construct\` (\`new\`). These are useful for spies in tests, timing and logging wrappers, argument validation and memoisation, all without changing the original function. Use \`Reflect.apply(target, thisArg, args)\` and \`Reflect.construct(target, args, newTarget)\` to forward; passing \`newTarget\` through keeps subclassing and \`new.target\` working.`,
    },
    {
      title: "Performance and when not to use a proxy",
      body: `Every trapped operation is a JavaScript function call plus invariant checks, so property access through a proxy is typically many times slower than a plain access that the JIT can inline. Proxies also make objects harder to debug (DevTools shows \`Proxy {…}\`) and can surprise code that relies on identity.

Use proxies at **boundaries** (state containers, configuration, API clients, test doubles), not in hot inner loops or on every object in a large dataset. If a getter/setter, \`Object.defineProperty\`, a class with explicit methods or \`Object.freeze\` solves the problem, prefer it.`,
    },
  ],

  syntax: {
    body: "Creating proxies and the matching Reflect calls.",
    code: {
      language: "javascript",
      code: `const proxy = new Proxy(target, {
  get(target, key, receiver) { return Reflect.get(target, key, receiver); },
  set(target, key, value, receiver) { return Reflect.set(target, key, value, receiver); },
  has(target, key) { return Reflect.has(target, key); },
  deleteProperty(target, key) { return Reflect.deleteProperty(target, key); },
  ownKeys(target) { return Reflect.ownKeys(target); },
  getOwnPropertyDescriptor(target, key) { return Reflect.getOwnPropertyDescriptor(target, key); },
  // function targets only:
  apply(target, thisArg, args) { return Reflect.apply(target, thisArg, args); },
  construct(target, args, newTarget) { return Reflect.construct(target, args, newTarget); },
});

const { proxy: view, revoke } = Proxy.revocable(target, {});
revoke(); // every later operation on view throws TypeError`,
    },
  },

  examples: [
    {
      id: "pr-logging-defaults",
      title: "Logging access and providing defaults",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const target = { name: "Ada", role: "admin" };
const log = [];

const logged = new Proxy(target, {
  get(t, key, receiver) {
    log.push("get " + String(key));
    return Reflect.get(t, key, receiver);
  },
  set(t, key, value, receiver) {
    log.push("set " + String(key) + "=" + value);
    return Reflect.set(t, key, value, receiver);
  },
});

const greeting = "Hi " + logged.name;
logged.role = "owner";
console.log(greeting, target.role);
console.log(log);
console.log(logged === target);

const settings = new Proxy({ theme: "dark" }, {
  get: (t, key, receiver) => (key in t ? Reflect.get(t, key, receiver) : "default"),
});
console.log(settings.theme, settings.fontSize, "fontSize" in settings);`,
      expectedOutput: `Hi Ada owner
[ 'get name', 'set role=owner' ]
false
dark default false`,
      explanation: "The `get` and `set` traps see every read and write made *through the proxy*, then forward with `Reflect` so the target is actually updated. The proxy is a distinct object from its target. The defaults proxy only traps `get`, so `in` (the `has` operation) still reports the truth: the key does not exist.",
    },
    {
      id: "pr-validation-negative",
      title: "Validation on write and negative array indices",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createModel(schema) {
  return new Proxy({}, {
    set(target, key, value, receiver) {
      const type = schema[key];
      if (!type) throw new TypeError("Unknown field: " + String(key));
      if (typeof value !== type) throw new TypeError(String(key) + " must be a " + type);
      return Reflect.set(target, key, value, receiver);
    },
    deleteProperty(target, key) {
      throw new TypeError("Cannot delete " + String(key));
    },
  });
}

const user = createModel({ name: "string", age: "number" });
user.name = "Ada";
user.age = 36;
const attempts = [() => { user.age = "36"; }, () => { user.email = "a@b.c"; }, () => { delete user.name; }];
for (const attempt of attempts) {
  try { attempt(); } catch (err) { console.log(err.message); }
}
console.log(JSON.stringify(user));

const withNegativeIndex = (array) =>
  new Proxy(array, {
    get(target, key, receiver) {
      if (typeof key === "string" && /^-\\d+$/.test(key)) key = String(target.length + Number(key));
      return Reflect.get(target, key, receiver);
    },
  });

const letters = withNegativeIndex(["a", "b", "c"]);
console.log(letters[-1], letters[-3], letters[0], letters.length);
console.log(letters.map((l) => l.toUpperCase()), Array.isArray(letters));`,
      expectedOutput: `age must be a number
Unknown field: email
Cannot delete name
{"name":"Ada","age":36}
c a a 3
[ 'A', 'B', 'C' ] true`,
      explanation: "The model rejects bad writes at the moment they happen, with a precise message, instead of letting a string age travel through the system. `JSON.stringify` works through the proxy because the untrapped operations (`ownKeys`, `get`) are forwarded. For the array, property keys always arrive as strings, so `-1` arrives as `\"-1\"` and is translated into a real index. `Array.isArray` sees through proxies of arrays, and array methods work because they operate via `get`/`set` on the proxy.",
    },
    {
      id: "pr-receiver-invariants-slots",
      title: "Why Reflect needs the receiver, invariants, and internal-slot pitfalls",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// 1. The receiver decides 'this' for getters
const base = { _name: "Guest", get name() { return this._name; } };
const naive = new Proxy(base, { get: (t, key) => t[key] });
const correct = new Proxy(base, { get: (t, key, receiver) => Reflect.get(t, key, receiver) });

const admin1 = Object.create(naive);
admin1._name = "Admin";
const admin2 = Object.create(correct);
admin2._name = "Admin";
console.log(admin1.name, admin2.name);

// 2. Invariants: a proxy cannot lie about frozen data
const config = Object.freeze({ version: 1 });
const liar = new Proxy(config, { get: () => 2 });
try { liar.version; } catch (err) { console.log("invariant:", err.name); }

// 3. Internal slots: Map methods need the real Map as 'this'
const cache = new Map([["a", 1]]);
const plain = new Proxy(cache, {});
try { plain.get("a"); } catch (err) { console.log("map slot:", err.name); }

const fixed = new Proxy(cache, {
  get(target, key) {
    const value = Reflect.get(target, key, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
});
console.log(fixed.get("a"), fixed.size);

// 4. Private fields are not forwarded either
class Account {
  #balance = 100;
  get balance() { return this.#balance; }
}
const account = new Proxy(new Account(), {});
try { account.balance; } catch (err) { console.log("private field:", err.name); }`,
      expectedOutput: `Guest Admin
invariant: TypeError
map slot: TypeError
1 1
private field: TypeError`,
      explanation: "`admin1` inherits from the naive proxy, whose trap runs the getter with `this === base`, returning the wrong name. `Reflect.get` passes the receiver (`admin2`), so the getter sees `Admin`. The frozen example fails the invariant check because `version` is non-writable and non-configurable. `Map.prototype.get` and the `#balance` getter both run with `this` set to the proxy, which has no `[[MapData]]` slot or private field; binding methods to the target is the usual fix for collections.",
    },
    {
      id: "pr-apply-construct-revocable",
      title: "Function traps and revocable access",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function square(n) { return n * n; }
const calls = [];
const spy = new Proxy(square, {
  apply(target, thisArg, args) {
    calls.push(args);
    return Reflect.apply(target, thisArg, args);
  },
});
console.log(spy(4), spy(5), calls, spy.name);

class Point {
  constructor(x, y) { this.x = x; this.y = y; }
}
let created = 0;
const CountedPoint = new Proxy(Point, {
  construct(target, args, newTarget) {
    created++;
    return Reflect.construct(target, args, newTarget);
  },
});
const p = new CountedPoint(1, 2);
console.log(p, p instanceof Point, created);

const { proxy: pluginView, revoke } = Proxy.revocable({ apiKey: "k-123" }, {});
console.log(pluginView.apiKey);
revoke();
try {
  console.log(pluginView.apiKey);
} catch (err) {
  console.log("after revoke:", err.name);
}`,
      expectedOutput: `16 25 [ [ 4 ], [ 5 ] ] square
Point { x: 1, y: 2 } true 1
k-123
after revoke: TypeError`,
      explanation: "The `apply` trap turns any function into a spy without editing it; non-call operations such as reading `name` are still forwarded. The `construct` trap counts instances and forwards `newTarget`, so the result is a real `Point` (its prototype comes from `newTarget.prototype`, which is forwarded to `Point.prototype`). After `revoke()`, every operation on the proxy throws, which is how you withdraw access handed to plugin code.",
    },
    {
      id: "pr-reactive",
      title: "Real-world: a minimal reactive store (the idea behind Vue 3)",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function reactive(target, onChange, path = []) {
  return new Proxy(target, {
    get(t, key, receiver) {
      const value = Reflect.get(t, key, receiver);
      // Wrap nested objects lazily so deep writes are observed too
      if (typeof key !== "symbol" && value !== null && typeof value === "object") {
        return reactive(value, onChange, [...path, key]);
      }
      return value;
    },
    set(t, key, value, receiver) {
      const old = t[key];
      const ok = Reflect.set(t, key, value, receiver);
      if (ok && !Object.is(old, value)) onChange([...path, key].join("."), value);
      return ok;
    },
    deleteProperty(t, key) {
      const had = Object.hasOwn(t, key);
      const ok = Reflect.deleteProperty(t, key);
      if (ok && had) onChange([...path, key].join("."), undefined);
      return ok;
    },
  });
}

const changes = [];
const state = reactive(
  { user: { name: "Ada" }, todos: ["write"] },
  (path, value) => changes.push(path + " = " + JSON.stringify(value)),
);

state.user.name = "Grace";
state.todos.push("test");      // sets index 1, then length (unchanged: no event)
state.user.name = "Grace";     // same value: no event
delete state.user;
console.log(changes);
console.log(JSON.stringify(state));`,
      expectedOutput: `[ 'user.name = "Grace"', 'todos.1 = "test"', 'user = undefined' ]
{"todos":["write","test"]}`,
      explanation: "Reads wrap nested objects in proxies on demand, so `state.user.name = …` is observed at any depth with ordinary syntax. Writes compare old and new values with `Object.is` and notify only on real changes; `push` updates `length` after the element is already stored, so only one event fires. Vue 3's reactivity works the same way, additionally recording which effect read which key (dependency tracking) and caching proxies per target in a `WeakMap` so the same object always returns the same proxy.",
    },
  ],

  internals: `### Proxies are exotic objects

In the specification, a Proxy has two internal slots, \`[[ProxyTarget]]\` and \`[[ProxyHandler]]\`, and its own implementations of all internal methods. Each one: (1) throws if the proxy was revoked (handler is \`null\`), (2) looks up the trap on the handler with an ordinary \`[[Get]]\` (so handlers can themselves be proxies or use inheritance), (3) falls back to the target's internal method if the trap is \`undefined\`, otherwise calls the trap, and (4) validates the result against the target's invariants.

### Why proxies are slower

V8 optimises property access with **inline caches** keyed on hidden classes. A proxy has no useful hidden class for its virtual properties, so property access cannot be inlined; each access becomes a call into a builtin that performs the trap lookup, calls your JavaScript trap and runs invariant checks (for \`get\`, this means fetching the target's own property descriptor). TurboFan can inline some trap calls in monomorphic cases, but proxied access is still much slower than plain access, so keep proxies out of hot loops.

### Internal slots vs internal methods

Internal *methods* are the hooks a proxy can trap. Internal *slots* (\`[[MapData]]\`, \`[[DateValue]]\`, \`[[PromiseState]]\`, private names) are storage that built-in methods access directly on \`this\`. A proxy does not have its target's slots, so methods that check for them (\`Map.prototype.get\`, \`Date.prototype.getTime\`, private field access) throw a \`TypeError\` when \`this\` is the proxy. \`Array.isArray\` is a deliberate exception: it looks through proxies to the target.

### Reflect design

\`Reflect\` methods mirror the internal methods one-to-one and return status booleans where the operators would throw or silently fail (\`Reflect.defineProperty\` returns \`false\` instead of throwing; \`Reflect.set\` returns \`false\` for a non-writable property). Unlike \`Function.prototype.apply\`, \`Reflect.apply\` cannot be broken by a function that overrides its own \`apply\` property.`,

  mistakes: [
    {
      title: "Forwarding with target[key] instead of Reflect.get",
      explanation: "Using `target[key]` (or `target[key] = value`) runs getters and setters with `this === target`. When the proxy sits in a prototype chain, or when the getter reads other properties that should go through the proxy, you get the wrong value or miss tracking. Forward with `Reflect.get/set(target, key, ..., receiver)`.",
      wrong: { language: "javascript", code: `get(target, key) {\n  track(key);\n  return target[key]; // getters see the raw target as 'this'\n}` },
      right: { language: "javascript", code: `get(target, key, receiver) {\n  track(key);\n  return Reflect.get(target, key, receiver);\n}` },
    },
    {
      title: "Forgetting to return true from the set trap",
      explanation: "A `set` trap that returns nothing returns `undefined` (falsy), which signals failure. In strict-mode code (modules, classes) the assignment then throws `TypeError: 'set' on proxy: trap returned falsish`. Return the result of `Reflect.set`.",
      wrong: { language: "javascript", code: `set(target, key, value) {\n  target[key] = value; // returns undefined\n}` },
      right: { language: "javascript", code: `set(target, key, value, receiver) {\n  return Reflect.set(target, key, value, receiver);\n}` },
    },
    {
      title: "Proxying Map, Set, Date or classes with #private fields directly",
      explanation: "Built-in methods and private field access need the real object as `this`. With an empty handler, `proxy.get(k)` on a proxied Map throws `TypeError: Method Map.prototype.get called on incompatible receiver`. Bind methods to the target in the `get` trap, or wrap them explicitly.",
    },
    {
      title: "Mutating the target directly and expecting the proxy to notice",
      explanation: "Traps only run for operations performed *on the proxy*. Code that still holds the raw target bypasses validation and change tracking. Keep the target private (create it inside the factory) and hand out only the proxy.",
    },
    {
      title: "Trapping every key, including symbols and `then`",
      explanation: "A `get` trap that returns a value for *any* key makes the object look like a thenable (`await proxy` reads `then`), breaks `Symbol.iterator`/`Symbol.toPrimitive` checks and JSON's `toJSON` lookup. Forward symbol keys and well-known names unchanged.",
    },
  ],

  bestPractices: [
    "End every trap by forwarding with the matching `Reflect` method and the original arguments, including `receiver` and `newTarget`.",
    "Return the boolean from `Reflect.set`, `Reflect.deleteProperty` and `Reflect.defineProperty` in the corresponding traps.",
    "Handle symbol keys explicitly: usually forward them untouched.",
    "Cache proxies per target in a `WeakMap` so the same object always maps to the same proxy and identity checks stay consistent.",
    "Use proxies at boundaries (state stores, config, API clients, test spies), not on hot paths or for every object in large datasets.",
    "Prefer simpler tools (getters/setters, `Object.defineProperty`, `Object.freeze`, explicit methods) when they solve the problem.",
    "Use `Proxy.revocable` when handing objects to code you do not fully trust, and revoke when the access should end.",
  ],

  interview: [
    {
      question: "How does Vue 3 (or a similar library) use Proxy for reactivity?",
      answer: "`reactive(obj)` returns a proxy. The `get` trap records that the currently running effect (a render function, a computed) depends on `target.key` and lazily wraps nested objects in proxies. The `set` and `deleteProperty` traps compare values and trigger the effects that depend on that key. Proxies replaced Vue 2's `Object.defineProperty` approach because they also detect added and deleted properties and array index writes. Proxies are cached per target in a WeakMap.",
      level: "advanced",
    },
    {
      question: "Why should a trap use Reflect instead of operating on the target directly?",
      answer: "`Reflect` methods perform the exact default semantics of each internal method, accept the `receiver` so getters/setters get the correct `this` (important when the proxy is in a prototype chain), and return booleans that traps like `set` and `deleteProperty` must return. Operating on `target[key]` directly loses the receiver and makes the trap's return value easy to get wrong.",
      level: "advanced",
    },
    {
      question: "What are proxy invariants? Give an example.",
      answer: "Rules the engine checks after each trap so that proxies cannot violate guarantees of the object model. For example, if the target has a non-configurable, non-writable property `x` with value 1, the `get` trap must return 1; returning anything else throws a TypeError. Similarly `has` cannot hide non-configurable properties, and `ownKeys` must include every non-configurable key.",
      level: "advanced",
    },
    {
      question: "Why does `new Proxy(new Map(), {}).get('a')` throw?",
      answer: "`Map.prototype.get` reads the `[[MapData]]` internal slot from `this`. Calling `proxy.get` makes `this` the proxy, which has no such slot (proxies only forward internal methods, not slots), so the method throws a TypeError about an incompatible receiver. The fix is to bind methods to the target in the `get` trap.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "pr-ex-readonly",
      title: "Deep read-only view",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `readonlyDeep(obj)` that returns a proxy giving **read access** to `obj` and all nested objects, but throws `new TypeError(\"Read-only: \" + key)` on any write (`set`) or delete (`deleteProperty`) at any depth. Reading must work normally, including array methods that do not mutate (like `map`) and `JSON.stringify`. The original object must stay writable.",
      requirements: ["Trap `get`, `set` and `deleteProperty`", "Wrap nested objects lazily in `get`", "Use `String(key)` in messages (keys may be symbols)", "Forward reads with `Reflect.get`"],
      input: "const r = readonlyDeep({ a: { b: 1 } }); r.a.b = 2",
      expectedOutput: "TypeError: Read-only: b",
      starter: `function readonlyDeep(obj) {
  // Return a proxy that blocks writes and deletes at every depth.
  return obj;
}
`,
      hints: [
        "In `get`, read with `Reflect.get(target, key, receiver)`; if the value is a non-null object, return `readonlyDeep(value)`.",
        "`set` and `deleteProperty` should both `throw new TypeError(\"Read-only: \" + String(key))`.",
        "`push` on an array tries to `set` an index, so it throws automatically once nested arrays are wrapped.",
      ],
      tests: [
        { description: "reads nested values", call: "readonlyDeep({ a: { b: [1, 2] } }).a.b[1]", expected: 2 },
        { description: "blocks nested writes", call: "(() => { const r = readonlyDeep({ a: { b: 1 } }); try { r.a.b = 2; return 'no error'; } catch (e) { return [e.name, e.message, r.a.b]; } })()", expected: ["TypeError", "Read-only: b", 1] },
        { description: "blocks deletes", call: "(() => { const r = readonlyDeep({ x: 1 }); try { delete r.x; return 'no error'; } catch (e) { return e.message; } })()", expected: "Read-only: x" },
        { description: "array push is blocked, map works", call: "(() => { const r = readonlyDeep({ list: [1, 2] }); const doubled = r.list.map((n) => n * 2); try { r.list.push(3); return 'no error'; } catch (e) { return [doubled, e.message]; } })()", expected: [[2, 4], "Read-only: 2"] },
        { description: "original stays writable and JSON works", call: "(() => { const src = { a: { b: 1 } }; const r = readonlyDeep(src); src.a.b = 5; return JSON.stringify(r); })()", expected: "{\"a\":{\"b\":5}}", hidden: true },
      ],
      solution: `function readonlyDeep(obj) {
  return new Proxy(obj, {
    get(target, key, receiver) {
      const value = Reflect.get(target, key, receiver);
      if (value !== null && typeof value === "object") return readonlyDeep(value);
      return value;
    },
    set(target, key) {
      throw new TypeError("Read-only: " + String(key));
    },
    deleteProperty(target, key) {
      throw new TypeError("Read-only: " + String(key));
    },
  });
}`,
      explanation: "Wrapping nested objects on read means every path to a nested value goes through a read-only proxy, without copying anything. Array methods run with the proxy as `this`, so `map` (which only reads) works and `push` (which sets index `2`) hits the `set` trap. Unlike `Object.freeze`, the underlying object remains writable by its owner, which is how libraries expose read-only views of internal state (Vue's `readonly()`).",
    },
    {
      kind: "code",
      id: "pr-ex-defaultdict",
      title: "defaultDict: missing keys are created on read",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `defaultDict(factory)` returning a proxy over an empty object. Reading a **missing string key** stores `factory()` under that key and returns it (like Python's `defaultdict`). Reading **symbol keys** or the names `\"toJSON\"` and `\"then\"` must be forwarded unchanged and never create entries, so `JSON.stringify` and `await` behave normally. The `in` operator must report only keys that really exist.",
      requirements: ["Trap `get` only (other operations forward automatically)", "Create entries only for missing string keys", "Ignore symbol keys, `toJSON` and `then`", "Use `Reflect` to read and write"],
      input: "const counts = defaultDict(() => 0); counts.a++; counts.a++; counts.b++; JSON.stringify(counts)",
      expectedOutput: "{\"a\":2,\"b\":1}",
      starter: `function defaultDict(factory) {
  return new Proxy({}, {
    get(target, key, receiver) {
      return Reflect.get(target, key, receiver);
    },
  });
}
`,
      hints: [
        "Start the trap with: if `typeof key === \"symbol\"` or the key is `toJSON`/`then`, return `Reflect.get(...)`.",
        "Use `Reflect.has(target, key)` (or `key in target`) to detect missing keys.",
        "For a missing key: `const value = factory(); Reflect.set(target, key, value); return value;`.",
      ],
      tests: [
        { description: "counts with default 0", call: "(() => { const c = defaultDict(() => 0); for (const w of 'a b a c a'.split(' ')) c[w]++; return { ...c }; })()", expected: { a: 3, b: 1, c: 1 } },
        { description: "default arrays are stored", call: "(() => { const g = defaultDict(() => []); g.x.push(1); g.x.push(2); g.y; return [g.x, Object.keys(g)]; })()", expected: [[1, 2], ["x", "y"]] },
        { description: "`in` does not create entries", call: "(() => { const d = defaultDict(() => 1); const has = 'k' in d; return [has, Object.keys(d).length]; })()", expected: [false, 0] },
        { description: "JSON.stringify does not create toJSON", call: "(() => { const d = defaultDict(() => 0); d.a++; return JSON.stringify(d); })()", expected: "{\"a\":1}" },
        { description: "awaiting the proxy does not create then", call: "(async () => { const d = defaultDict(() => 0); d.n++; const same = await d; return [same === d, Object.keys(d)]; })()", expected: [true, ["n"]], hidden: true },
        { description: "symbol reads do not create entries", call: "(() => { const d = defaultDict(() => 'x'); String(d[Symbol.toStringTag]); return Reflect.ownKeys(d).length; })()", expected: 0, hidden: true },
      ],
      solution: `function defaultDict(factory) {
  const passthrough = new Set(["toJSON", "then"]);
  return new Proxy({}, {
    get(target, key, receiver) {
      if (typeof key === "symbol" || passthrough.has(key) || Reflect.has(target, key)) {
        return Reflect.get(target, key, receiver);
      }
      const value = factory();
      Reflect.set(target, key, value);
      return value;
    },
  });
}`,
      explanation: "Only the `get` trap is needed: `in`, `Object.keys`, spread and JSON go through `has`/`ownKeys`/`getOwnPropertyDescriptor`, which are forwarded and therefore see only real entries. `Reflect.has` also finds inherited keys like `toString`, so those are not overwritten. Excluding symbols, `toJSON` and `then` is essential: `JSON.stringify` probes `toJSON`, `await` probes `then`, and many built-ins probe symbols such as `Symbol.toStringTag`; creating entries for those would corrupt the data or make the object look like a thenable.",
    },
  ],

  quiz: [
    {
      id: "pr-q-untrapped",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const target = { a: 1 };\nconst p = new Proxy(target, {\n  get: (t, k) => (k in t ? t[k] : 0),\n});\np.b = 5;\nconsole.log(p.b, target.b, p.c);` },
      options: ["0 undefined 0", "5 5 0", "5 undefined 0", "0 5 0"],
      answer: 1,
      optionNotes: ["There is no `set` trap, so the write is forwarded to the target.", null, "Writes without a `set` trap go straight to the target.", "After the write, `b` exists on the target, so `get` returns it."],
      explanation: "Operations without a trap are forwarded, so `p.b = 5` sets `target.b`. Reading `p.b` finds it; `p.c` is missing and the trap returns 0.",
    },
    {
      id: "pr-q-set-return",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Inside an ES module (strict mode), `state.count = 1` throws `TypeError: 'set' on proxy: trap returned falsish`. What is the bug?",
      code: { language: "javascript", code: `const state = new Proxy({}, {\n  set(target, key, value) {\n    console.log("set", key);\n    target[key] = value;\n  },\n});` },
      options: [
        "Proxies cannot be used in modules",
        "The trap does not return `true`, so the assignment is reported as failed",
        "`console.log` is not allowed inside traps",
        "The target must be frozen",
      ],
      answer: 1,
      explanation: "The `set` trap must return a truthy value on success. Returning `undefined` means failure, which strict-mode code turns into a TypeError. Return `Reflect.set(target, key, value, receiver)`.",
    },
    {
      id: "pr-q-receiver",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "What is the `receiver` argument of the `get` trap?",
      options: [
        "Always the target object",
        "Always the handler object",
        "The object the property access started on: the proxy, or an object inheriting from it",
        "The function that performed the access",
      ],
      answer: 2,
      explanation: "The receiver is the `this` value for getters. It is usually the proxy, but when an object inherits from the proxy and the lookup reaches the proxy through the prototype chain, the receiver is that inheriting object. `Reflect.get(target, key, receiver)` preserves it.",
    },
    {
      id: "pr-q-breaks",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "With an empty handler `new Proxy(x, {})`, which calls throw a TypeError? (Select all that apply)",
      options: [
        "`x` is `new Map([[1, 2]])`, calling `proxy.get(1)`",
        "`x` is `new Date(0)`, calling `proxy.getTime()`",
        "`x` is `[3, 1, 2]`, calling `proxy.sort()`",
        "`x` is an instance of a class whose method reads `this.#secret`, calling that method on the proxy",
        "`x` is `{ a: 1 }`, calling `Object.keys(proxy)`",
      ],
      answers: [0, 1, 3],
      explanation: "Map and Date methods need internal slots (`[[MapData]]`, `[[DateValue]]`) on `this`, and private fields are not forwarded, so those throw when `this` is the proxy. Array methods are generic (they use `get`/`set`), and `Object.keys` uses forwarded internal methods.",
    },
    {
      id: "pr-q-invariant",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A `get` trap can return any value it likes for a property of `Object.freeze({ x: 1 })`.",
      answer: false,
      explanation: "Frozen properties are non-writable and non-configurable. The `get` invariant requires the trap to return the actual value (1); anything else throws a TypeError.",
    },
    {
      id: "pr-q-revocable",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the call that returns `{ proxy, revoke }` so access can be withdrawn later: `const { proxy, revoke } = Proxy.______(target, handler);`",
      accepted: ["revocable", "Proxy.revocable"],
      explanation: "`Proxy.revocable` creates a proxy plus a `revoke` function; after revoking, every operation on the proxy throws a TypeError.",
    },
  ],

  recap: [
    "A Proxy wraps a target; handler traps intercept internal methods such as get, set, has, deleteProperty, ownKeys, apply and construct.",
    "Untrapped operations forward to the target; operations on the raw target bypass the proxy entirely.",
    "Forward with `Reflect.*` and the original arguments; the `receiver` keeps getters' `this` correct.",
    "`set`/`deleteProperty` traps must return booleans; falsy means failure and throws in strict mode.",
    "Invariants stop proxies from lying about non-configurable or non-extensible state.",
    "Proxies do not forward internal slots or private fields: Map, Set, Date and `#private` need bound methods or wrappers.",
    "Proxies power reactivity, validation, defaults, spies and revocable access, but cost performance: use them at boundaries.",
  ],

  flashcards: [
    { id: "pr-fc-trap", kind: "definition", front: "What is a trap?", back: "A handler method that intercepts one internal operation on a proxy (e.g. `get` for property reads)." },
    { id: "pr-fc-reflect", kind: "concept", front: "What does `Reflect.get(target, key, receiver)` do?", back: "Performs the default property read on `target`, running getters with `this = receiver`." },
    { id: "pr-fc-falsish", kind: "mistake", front: "Why might `proxy.x = 1` throw 'trap returned falsish'?", back: "The `set` trap did not return `true`. Return `Reflect.set(...)`." },
    { id: "pr-fc-slots", kind: "interview", front: "Why does a proxied Map throw on `.get()`?", back: "Map methods need the `[[MapData]]` internal slot on `this`; a proxy has none. Bind methods to the target." },
    { id: "pr-fc-revocable", kind: "syntax", front: "How do you create a proxy you can disable later?", back: "`const { proxy, revoke } = Proxy.revocable(target, handler); revoke();`" },
  ],

  references: [
    { label: "MDN: Proxy", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy" },
    { label: "MDN: Reflect", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect" },
    { label: "MDN: Meta programming guide", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Meta_programming" },
    { label: "ECMAScript: Proxy object internal methods", url: "https://tc39.es/ecma262/#sec-proxy-object-internal-methods-and-internal-slots" },
    { label: "Vue.js: Reactivity in depth", url: "https://vuejs.org/guide/extras/reactivity-in-depth.html" },
  ],
};

export default proxyAndReflect;
