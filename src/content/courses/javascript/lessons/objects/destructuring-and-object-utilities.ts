import type { Lesson } from "@/types/content";

const destructuringAndObjectUtilities: Lesson = {
  slug: "destructuring-and-object-utilities",
  title: "Destructuring, Object.keys/values/entries, Object.assign and Optional Chaining",
  level: "intermediate",
  minutes: 35,
  summary: "Unpack objects with destructuring, iterate and transform them with Object.keys/values/entries, merge with Object.assign, and read nested data safely with ?. and ??.",
  objectives: [
    "Destructure objects with renaming, defaults, nesting and rest properties, including in function parameters",
    "Iterate and transform objects with Object.keys, Object.values, Object.entries and Object.fromEntries",
    "Predict the order in which own keys are listed",
    "Merge objects with Object.assign and explain how it differs from spread",
    "Read deeply nested, possibly missing data with optional chaining and nullish coalescing",
  ],
  keyConcepts: ["Destructuring pattern", "Default value", "Rest property", "Object.entries", "Object.fromEntries", "Key ordering", "Object.assign", "Optional chaining", "Nullish coalescing"],

  what: `This lesson covers the everyday tools for **getting data out of objects** and **reshaping objects**:

- **Object destructuring** (\`const { name, age } = user\`) declares variables from properties in one statement, with optional renaming, default values, nesting and a \`...rest\` collector.
- **\`Object.keys\`, \`Object.values\`, \`Object.entries\`** return arrays of an object's own enumerable string keys, values, or \`[key, value]\` pairs, so you can use array methods on objects. **\`Object.fromEntries\`** turns pairs back into an object.
- **\`Object.assign(target, ...sources)\`** copies own enumerable properties from sources into a target.
- **Optional chaining** (\`a?.b\`, \`a?.[key]\`, \`fn?.()\`) stops and returns \`undefined\` when the value on its left is \`null\` or \`undefined\`, instead of throwing.`,

  why: `Real data is nested and incomplete. API responses omit fields, configuration objects have optional sections, and props arrive with some values missing. Without these tools you write long chains of \`if (res && res.data && res.data.user)\` and manual \`for...in\` loops with \`hasOwnProperty\` checks.

These features make that code shorter **and** more correct: destructuring defaults document which options a function accepts, \`Object.entries\` + \`Object.fromEntries\` turn object transformations into readable \`map\`/\`filter\` pipelines, and \`?.\` with \`??\` handles missing data without treating valid values such as \`0\` or \`""\` as missing. They appear in virtually every modern codebase, from React props to Node.js configuration loaders.`,

  how: `- **Destructuring** is sugar for property reads. \`const { a: x = 5 } = obj\` performs \`obj.a\` (a normal \`[[Get]]\`, so getters and inherited properties are used), and if the result is exactly \`undefined\` evaluates the default \`5\`. Destructuring \`null\` or \`undefined\` throws a \`TypeError\`, because the engine first converts the right-hand side with \`ToObject\`.
- **Rest properties** (\`...rest\`) create a **new plain object** containing the remaining **own enumerable** properties (inherited ones are not copied).
- **\`Object.keys/values/entries\`** call the internal \`[[OwnPropertyKeys]]\` method, keep only string keys whose property is **enumerable**, and return them in spec order: integer-like keys ascending, then other strings in insertion order. Symbols are never included.
- **\`Object.assign\`** reads each source property with \`[[Get]]\` and writes with \`[[Set]]\` on the target, so getters on sources run and **setters on the target run**. Spread (\`{ ...a }\`) instead *defines* new properties on a fresh object.
- **Optional chaining** evaluates the left side; if it is \`null\` or \`undefined\`, the **whole rest of the chain** is skipped (short-circuited) and the expression yields \`undefined\`.`,

  subtopics: [
    {
      title: "Object destructuring: rename, defaults, nesting, rest",
      body: `A destructuring pattern mirrors the object's shape:

- \`{ name }\`: variable \`name\` from property \`name\`.
- \`{ name: fullName }\`: read \`name\`, store it in \`fullName\` (rename).
- \`{ role = "viewer" }\`: default used **only when the value is \`undefined\`**, not for \`null\`, \`0\` or \`""\`.
- \`{ address: { city } }\`: nested pattern; \`address\` itself is *not* declared. Add \`= {}\` (\`{ address: { city } = {} }\`) if \`address\` may be missing.
- \`{ id, ...rest }\`: \`rest\` gets a new object with the remaining own enumerable properties. A common way to *omit* a key without mutating the original.

To destructure into existing variables, wrap the statement in parentheses: \`({ a, b } = obj);\`, otherwise \`{\` starts a block.`,
      code: {
        language: "javascript",
        code: `const { a = 1, b = 2 } = { a: null };
// a is null (default not used), b is 2

let x, y;
({ x, y } = { x: 10, y: 20 }); // parentheses required`,
      },
    },
    {
      title: "Destructuring function parameters",
      body: `Destructuring in the parameter list turns an *options object* into named, documented parameters with defaults. Always give the whole pattern a default (\`= {}\`) so the function can be called with no argument; otherwise destructuring \`undefined\` throws.

This pattern is used everywhere: React components (\`function Button({ label, onClick })\`), fetch helpers, and library APIs, because named options are easier to extend than long positional argument lists.`,
      code: {
        language: "javascript",
        code: `function connect({ host = "localhost", port = 5432, ssl = false } = {}) {
  return \`\${ssl ? "postgres+ssl" : "postgres"}://\${host}:\${port}\`;
}
connect();                // "postgres://localhost:5432"
connect({ ssl: true });   // "postgres+ssl://localhost:5432"`,
      },
    },
    {
      title: "Object.keys, Object.values and Object.entries",
      body: `All three look only at **own, enumerable, string-keyed** properties. They skip inherited properties (unlike \`for...in\`) and symbol keys.

**Ordering rules** (defined by the spec since ES2020 for these methods):

1. Integer-like keys (\`"0"\`, \`"2"\`, \`"10"\`) in **ascending numeric** order.
2. Other string keys in **insertion** order.
3. (Symbols come last in \`Reflect.ownKeys\`, but these three methods omit them.)

So \`{ b: 1, 10: 1, a: 1, 2: 1 }\` lists keys as \`["2", "10", "b", "a"]\`. If you need custom ordering, sort the entries explicitly, or use a \`Map\`, which always preserves insertion order.`,
    },
    {
      title: "Transforming objects with entries and fromEntries",
      body: `\`Object.entries\` converts an object to an array of \`[key, value]\` pairs; \`Object.fromEntries\` (ES2019) converts any iterable of pairs (including a \`Map\` or \`URLSearchParams\`) back into an object. Together they let you use \`map\`, \`filter\` and \`sort\` on objects:

\`\`\`js
const prices = { apple: 1.2, bread: 2.5, caviar: 99 };
const affordable = Object.fromEntries(
  Object.entries(prices).filter(([, price]) => price < 10)
); // { apple: 1.2, bread: 2.5 }
\`\`\``,
    },
    {
      title: "Object.assign vs spread",
      body: `\`Object.assign(target, ...sources)\` copies own enumerable properties (string **and** symbol keys) from each source, left to right, into \`target\`, and **returns target**. Later sources win. \`null\`/\`undefined\` sources are skipped.

Differences from \`{ ...a, ...b }\`:

| | \`Object.assign(t, a)\` | \`{ ...a }\` |
|---|---|---|
| Result | mutates and returns \`t\` | always a new object |
| Writing | \`[[Set]]\`: triggers setters on \`t\` | defines properties: no setters run |
| Prototype of result | whatever \`t\` has | \`Object.prototype\` |

Both are **shallow**: nested objects are shared, not copied (see the next lesson). \`Object.assign({}, a, b)\` and \`{ ...a, ...b }\` produce equivalent results for plain data.`,
    },
    {
      title: "Optional chaining and nullish coalescing",
      body: `Optional chaining (ES2020) has three forms: \`obj?.prop\`, \`obj?.[expr]\` and \`fn?.(args)\`. If the value before \`?.\` is \`null\` or \`undefined\`, evaluation stops and the result is \`undefined\`; **everything to the right is skipped**, including function calls and argument evaluation.

Pair it with the nullish coalescing operator \`??\`, which falls back only for \`null\`/\`undefined\`. Using \`||\` instead would also replace \`0\`, \`""\` and \`false\`.

> [!WARNING]
> Use \`?.\` where a value is *legitimately optional*. Sprinkling it everywhere hides bugs: if \`user\` must exist, \`user?.name\` silently produces \`undefined\` instead of failing loudly at the real cause. Optional chaining also cannot be used on the left of an assignment (\`a?.b = 1\` is a SyntaxError).`,
      code: {
        language: "javascript",
        code: `let calls = 0;
const service = null;
service?.send(calls++); // skipped entirely
calls;                  // 0: the argument was never evaluated

const settings = { pageSize: 0 };
settings.pageSize || 20; // 20 (wrong: 0 is valid)
settings.pageSize ?? 20; // 0`,
      },
    },
  ],

  syntax: {
    body: "Reference syntax for the features in this lesson:",
    code: {
      language: "javascript",
      code: `// Destructuring
const { id, name: fullName, role = "user", meta: { tags = [] } = {}, ...rest } = obj;
function f({ a, b = 2 } = {}) {}

// Iterating own enumerable string keys
Object.keys(obj);     // ["k1", "k2"]
Object.values(obj);   // [v1, v2]
Object.entries(obj);  // [["k1", v1], ["k2", v2]]
Object.fromEntries([["k1", v1]]); // { k1: v1 }

// Merging (shallow)
const merged = Object.assign({}, defaults, overrides);
const merged2 = { ...defaults, ...overrides };

// Safe access
obj?.a?.b;        // property
obj?.[key];       // computed property
obj.method?.();   // call only if method exists
obj?.a ?? "fallback";`,
    },
  },

  examples: [
    {
      id: "du-destructure-basics",
      title: "Rename, defaults, nesting and rest in one pattern",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const user = {
  id: 7,
  name: "Ada",
  email: "ada@example.com",
  role: undefined,
  address: { city: "London", zip: "N1" },
};

const { id: userId, name, role = "viewer", address: { city }, ...rest } = user;

console.log(userId, name, role, city);
console.log(rest);

const { a = 1, b = 2 } = { a: null };
console.log(a, b);`,
      expectedOutput: `7 Ada viewer London
{ email: 'ada@example.com' }
null 2`,
      explanation: "`id: userId` renames, `role = \"viewer\"` applies because `role` is `undefined`, and `address: { city }` reaches into the nested object without declaring `address`. `...rest` collects the properties not mentioned in the pattern into a **new** object. The last line shows that defaults apply only to `undefined`: `null` is kept.",
    },
    {
      id: "du-params",
      title: "Options objects with destructured parameters",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function serverUrl({ host = "localhost", port = 3000, tls: { enabled = false } = {} } = {}) {
  return \`\${enabled ? "https" : "http"}://\${host}:\${port}\`;
}

console.log(serverUrl());
console.log(serverUrl({ port: 8080 }));
console.log(serverUrl({ host: "api.example.com", tls: { enabled: true } }));

try {
  const { x } = null;
} catch (err) {
  console.log(err.name);
}`,
      expectedOutput: `http://localhost:3000
http://localhost:8080
https://api.example.com:3000
TypeError`,
      explanation: "Every level has a default: the whole options object defaults to `{}`, and `tls` defaults to `{}` so its nested `enabled` can default to `false`. Without those `= {}` defaults, calling `serverUrl()` would throw just like destructuring `null` does in the last block.",
    },
    {
      id: "du-keys-order",
      title: "keys, values, entries, fromEntries and key order",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const mixed = { b: "bee", 10: "ten", a: "ay", 2: "two", [Symbol("id")]: 1 };
console.log(Object.keys(mixed));
console.log(Object.values(mixed));

const inherited = Object.create({ fromProto: true });
inherited.own = 1;
console.log(Object.keys(inherited));

const grades = { bob: 72, alice: 91, carol: 85 };
console.log(Object.entries(grades));

const curved = Object.fromEntries(
  Object.entries(grades).map(([student, score]) => [student, Math.min(100, score + 10)])
);
console.log(curved);`,
      expectedOutput: `[ '2', '10', 'b', 'a' ]
[ 'two', 'ten', 'bee', 'ay' ]
[ 'own' ]
[ [ 'bob', 72 ], [ 'alice', 91 ], [ 'carol', 85 ] ]
{ bob: 82, alice: 100, carol: 95 }`,
      explanation: "Integer-like keys come first in ascending order (`\"2\"` before `\"10\"`, compared numerically), then string keys in insertion order. The symbol key and the inherited `fromProto` are excluded. The entries → map → fromEntries pipeline transforms values without mutating `grades`.",
    },
    {
      id: "du-assign",
      title: "Object.assign: merge order, shallowness and setters",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const defaults = { retries: 3, headers: { accept: "json" } };
const config = Object.assign({}, defaults, { retries: 5 }, null);
console.log(config);
console.log("headers shared:", config.headers === defaults.headers);

const target = { a: 1 };
const result = Object.assign(target, { b: 2 });
console.log(result === target, target);

const logger = {
  set level(value) { console.log("setter received", value); },
};
Object.assign(logger, { level: "debug" }); // [[Set]]: setter runs
const copy = { ...logger, level: "info" }; // defines a data property
console.log(copy);`,
      expectedOutput: `{ retries: 5, headers: { accept: 'json' } }
headers shared: true
true { a: 1, b: 2 }
setter received debug
{ level: 'info' }`,
      explanation: "Sources are applied left to right, so `retries: 5` wins and `null` is ignored. The nested `headers` object is shared, not copied: `Object.assign` is shallow. It mutates and returns its first argument. Because it writes with `[[Set]]`, the target's setter runs; spread reads `logger.level` (an accessor with no getter, so `undefined`) and then defines a plain `level: 'info'` property, never calling the setter.",
    },
    {
      id: "du-optional-chaining",
      title: "Real-world: rendering a view model from an unreliable API response",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const responses = [
  { data: { user: { profile: { displayName: "Ada" }, settings: { pageSize: 0 } } } },
  { data: { user: null } },
  {},
];

function toViewModel(res) {
  const name = res.data?.user?.profile?.displayName ?? "Anonymous";
  const pageSize = res.data?.user?.settings?.pageSize ?? 20;
  const buggyPageSize = res.data?.user?.settings?.pageSize || 20;
  return \`\${name} | pageSize=\${pageSize} | with || it would be \${buggyPageSize}\`;
}

for (const res of responses) console.log(toViewModel(res));

const hooks = { onSuccess: (msg) => "done: " + msg };
console.log(hooks.onSuccess?.("saved"));
console.log(hooks.onError?.("failed"));`,
      expectedOutput: `Ada | pageSize=0 | with || it would be 20
Anonymous | pageSize=20 | with || it would be 20
Anonymous | pageSize=20 | with || it would be 20
done: saved
undefined`,
      explanation: "Each `?.` stops the chain when it hits `null` or `undefined`, so missing `data` or a `null` user yields `undefined` instead of a TypeError. `??` then supplies a default only for `null`/`undefined`, preserving the user's real `pageSize` of `0`, which `||` would wrongly replace. `fn?.()` calls an optional callback only if it exists.",
    },
  ],

  internals: `### What destructuring compiles to

\`const { a: x = 1, ...rest } = obj\` behaves roughly like:

\`\`\`js
const _tmp = obj;                    // RequireObjectCoercible: throws for null/undefined
let x = _tmp.a;                      // [[Get]]: runs getters, walks prototype chain
if (x === undefined) x = 1;          // default evaluated lazily, only when needed
const rest = CopyDataProperties({}, _tmp, ["a"]); // own enumerable keys except "a"
\`\`\`

Defaults are evaluated **lazily**: \`{ a = expensive() }\` only calls \`expensive\` when \`a\` is \`undefined\`.

### Key order comes from [[OwnPropertyKeys]]

For ordinary objects the spec defines \`[[OwnPropertyKeys]]\` to return: array-index keys in ascending numeric order, then string keys in property-creation order, then symbols in creation order. \`Object.keys\`, \`Object.entries\`, \`JSON.stringify\`, spread and \`Object.assign\` all build on it. (Before ES2015 the order was implementation-defined; \`for...in\` order was only fully specified in ES2020.) Engines store integer keys in a separate *elements* store, which is why they naturally come out sorted.

### Object.assign uses [[Set]], spread uses [[DefineOwnProperty]]

\`Object.assign\` calls \`Set(target, key, value)\` for each property, so it respects setters and fails on read-only target properties (throwing a TypeError, because \`Object.assign\` always uses strict-mode semantics). Spread and \`Object.fromEntries\` use \`CreateDataProperty\`, which defines a fresh own data property and never invokes setters.

### Optional chaining short-circuit

The spec models \`a?.b.c.d\` as one *OptionalChain*. When \`a\` is nullish the entire chain evaluates to \`undefined\` without evaluating \`.b\`, \`.c\` or \`.d\`. Parentheses end the chain: \`(a?.b).c\` throws if \`a\` is nullish, because \`.c\` is then applied to \`undefined\`.`,

  mistakes: [
    {
      title: "Destructuring an argument that may be undefined",
      explanation: "Destructuring `undefined` or `null` throws. Give parameter patterns (and nested patterns) a `= {}` default.",
      wrong: { language: "javascript", code: `function init({ debug }) { return debug; }\ninit(); // TypeError` },
      right: { language: "javascript", code: `function init({ debug = false } = {}) { return debug; }\ninit(); // false` },
    },
    {
      title: "Expecting defaults to replace null",
      explanation: "Destructuring and parameter defaults only apply to `undefined`. APIs and databases often return `null` for missing values; handle it with `??` after destructuring.",
      wrong: { language: "javascript", code: `const { nickname = "anon" } = { nickname: null };\n// nickname is null` },
      right: { language: "javascript", code: `const { nickname: raw } = { nickname: null };\nconst nickname = raw ?? "anon"; // "anon"` },
    },
    {
      title: "Using Object.assign(defaults, overrides) and mutating the defaults",
      explanation: "The first argument is the target and is mutated. Passing a shared defaults object as the target silently changes it for every later caller.",
      wrong: { language: "javascript", code: `const DEFAULTS = { retries: 3 };\nconst cfg = Object.assign(DEFAULTS, { retries: 0 });\n// DEFAULTS.retries is now 0 for everyone` },
      right: { language: "javascript", code: `const cfg = Object.assign({}, DEFAULTS, { retries: 0 });\n// or: const cfg = { ...DEFAULTS, retries: 0 };` },
    },
    {
      title: "Falling back with || when 0, \"\" or false are valid",
      explanation: "`||` replaces every falsy value. For counts, flags and empty strings that are meaningful, use `??`.",
      wrong: { language: "javascript", code: `const volume = settings?.volume || 50; // volume 0 becomes 50` },
      right: { language: "javascript", code: `const volume = settings?.volume ?? 50;` },
    },
  ],

  bestPractices: [
    "Destructure options objects in function parameters with defaults, and default the whole pattern to `{}`.",
    "Use `const { unwanted, ...rest } = obj` to omit keys without mutating the original object.",
    "Prefer `Object.entries` + array methods + `Object.fromEntries` for object transformations over manual `for...in` loops.",
    "Do not rely on key order for logic; if order matters, sort the entries explicitly or use a `Map`.",
    "Merge into a fresh object (`{ ...a, ...b }` or `Object.assign({}, a, b)`) unless you deliberately want to mutate the target.",
    "Use `?.` only where a value is genuinely optional, and pair it with `??` (not `||`) for defaults.",
  ],

  interview: [
    {
      question: "What is the difference between `Object.assign({}, a, b)` and `{ ...a, ...b }`?",
      answer: "For plain data they produce the same shallow copy. `Object.assign` writes with `[[Set]]`, so setters on the target run and it can mutate an existing target you pass in. Spread always creates a new object and defines properties directly (`CreateDataProperty`), so no setters are invoked. Both copy only own enumerable properties, including symbol keys, and both are shallow.",
      level: "intermediate",
    },
    {
      question: "In what order does `Object.keys` return keys?",
      answer: "Integer-like keys in ascending numeric order first, then the remaining string keys in insertion order. Symbols are excluded (they would come last in `Reflect.ownKeys`). Inherited and non-enumerable properties are skipped.",
      level: "intermediate",
    },
    {
      question: "When does a destructuring default value apply?",
      answer: "Only when the extracted value is strictly `undefined`, either because the property is missing or holds `undefined`. `null`, `0`, `false` and `\"\"` are kept. The default expression is evaluated lazily, only when it is needed.",
      level: "beginner",
    },
    {
      question: "What does `a?.b.c()` do if `a` is `null`? And if `a.b` is `undefined`?",
      answer: "If `a` is `null`, the whole chain short-circuits and the expression is `undefined`; `.c()` is never evaluated. If `a` exists but `a.b` is `undefined`, the `?.` only guarded `a`, so `.c` is read from `undefined` and throws a TypeError. You would need `a?.b?.c()` (or `a?.b?.c?.()` if `c` may be missing).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "du-ex-describe-user",
      title: "Describe a user with nested destructuring",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `describeUser(user)` that returns `\"<name> from <city>\"`. Use destructuring in the parameter list. If `name` is missing use `\"Unknown\"`; if `address` or `address.city` is missing use `\"nowhere\"`. Calling `describeUser()` with no argument must not throw.",
      requirements: ["Use a destructuring pattern in the parameter list", "Handle a missing address object", "Handle calling with no argument"],
      input: "describeUser({ name: \"Ada\", address: { city: \"London\" } })",
      expectedOutput: "\"Ada from London\"",
      starter: `function describeUser(user) {
  return user.name + " from " + user.address.city;
}
`,
      hints: [
        "Start with `function describeUser({ name = \"Unknown\", address } = {})`.",
        "Nest the address pattern and give it a default: `address: { city = \"nowhere\" } = {}`.",
      ],
      tests: [
        { description: "full user", call: "describeUser({ name: \"Ada\", address: { city: \"London\" } })", expected: "Ada from London" },
        { description: "missing address", call: "describeUser({ name: \"Linus\" })", expected: "Linus from nowhere" },
        { description: "missing city", call: "describeUser({ name: \"Grace\", address: {} })", expected: "Grace from nowhere" },
        { description: "no argument", call: "describeUser()", expected: "Unknown from nowhere", hidden: true },
      ],
      solution: `function describeUser({ name = "Unknown", address: { city = "nowhere" } = {} } = {}) {
  return \`\${name} from \${city}\`;
}`,
      explanation: "Three defaults cooperate: `= {}` for the whole parameter so calling with no argument works, `= {}` for `address` so its nested pattern has something to read from, and `= \"nowhere\"` for the city itself. Each default only applies when its value is `undefined`.",
    },
    {
      kind: "code",
      id: "du-ex-map-values",
      title: "mapValues and pickBy with entries/fromEntries",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement two helpers without mutating their input:\n\n- `mapValues(obj, fn)` returns a new object with the same keys and values `fn(value, key)`.\n- `pickBy(obj, predicate)` returns a new object containing only the entries for which `predicate(value, key)` is truthy.\n\nOnly own enumerable string keys should be considered.",
      requirements: ["Return new objects", "Pass both value and key to the callback", "Ignore inherited properties"],
      input: "mapValues({ a: 1, b: 2 }, (v) => v * 10)",
      expectedOutput: "{ a: 10, b: 20 }",
      starter: `function mapValues(obj, fn) {
  for (const key in obj) {
    obj[key] = fn(obj[key], key);
  }
  return obj;
}

function pickBy(obj, predicate) {
  return obj;
}
`,
      hints: [
        "`Object.entries(obj)` gives you `[key, value]` pairs of own enumerable properties.",
        "Map or filter the pairs, then rebuild with `Object.fromEntries(...)`.",
        "Remember the callbacks take `(value, key)`: destructure each pair as `([key, value])`.",
      ],
      tests: [
        { description: "mapValues multiplies", call: "mapValues({ a: 1, b: 2 }, (v) => v * 10)", expected: { a: 10, b: 20 } },
        { description: "mapValues passes the key", call: "mapValues({ x: 1 }, (v, k) => k + v)", expected: { x: "x1" } },
        { description: "mapValues does not mutate", call: "(() => { const o = { a: 1 }; mapValues(o, (v) => v + 1); return o; })()", expected: { a: 1 } },
        { description: "pickBy keeps matching entries", call: "pickBy({ a: 1, b: null, c: 3 }, (v) => v != null)", expected: { a: 1, c: 3 } },
        { description: "pickBy ignores inherited keys", call: "pickBy(Object.assign(Object.create({ inherited: 1 }), { own: 2 }), () => true)", expected: { own: 2 }, hidden: true },
      ],
      solution: `function mapValues(obj, fn) {
  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => [key, fn(value, key)])
  );
}

function pickBy(obj, predicate) {
  return Object.fromEntries(
    Object.entries(obj).filter(([key, value]) => predicate(value, key))
  );
}`,
      explanation: "`Object.entries` only returns own enumerable string-keyed properties, so inherited keys are excluded automatically (the starter's `for...in` would include them). Mapping or filtering the pairs and rebuilding with `Object.fromEntries` produces a new object, leaving the input untouched.",
    },
    {
      kind: "code",
      id: "du-ex-get-path",
      title: "Safe deep lookup: getPath",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `getPath(obj, path, fallback)` where `path` is a dot-separated string such as `\"user.address.city\"`. Return the value at that path, or `fallback` if any step is `null`/`undefined`. Values like `0`, `\"\"` and `false` are real values and must be returned, not replaced by the fallback. This is the dynamic-path equivalent of `obj?.user?.address?.city ?? fallback`.",
      requirements: ["Never throw for missing intermediate objects", "Return falsy-but-defined values unchanged", "Use the fallback only for null/undefined"],
      input: "getPath({ a: { b: 0 } }, \"a.b\", 5)",
      expectedOutput: "0",
      starter: `function getPath(obj, path, fallback) {
  let current = obj;
  for (const key of path.split(".")) {
    current = current[key];
  }
  return current || fallback;
}
`,
      hints: [
        "Split the path and walk it with `reduce` or a loop.",
        "Use `current?.[key]` so a missing step yields `undefined` instead of throwing.",
        "Finish with `?? fallback`, not `|| fallback`.",
      ],
      tests: [
        { description: "reads a nested value", call: "getPath({ user: { address: { city: \"Oslo\" } } }, \"user.address.city\", \"?\")", expected: "Oslo" },
        { description: "missing intermediate object", call: "getPath({ user: null }, \"user.address.city\", \"?\")", expected: "?" },
        { description: "keeps 0", call: "getPath({ a: { b: 0 } }, \"a.b\", 5)", expected: 0 },
        { description: "keeps empty string and false", call: "[getPath({ s: \"\" }, \"s\", \"x\"), getPath({ f: false }, \"f\", true)]", expected: ["", false], hidden: true },
        { description: "undefined root", call: "getPath(undefined, \"a\", \"none\")", expected: "none", hidden: true },
      ],
      solution: `function getPath(obj, path, fallback) {
  const value = path
    .split(".")
    .reduce((current, key) => current?.[key], obj);
  return value ?? fallback;
}`,
      explanation: "`current?.[key]` short-circuits to `undefined` as soon as a step is `null` or `undefined`, and every later step keeps returning `undefined`, so nothing throws. `?? fallback` then replaces only nullish results, keeping `0`, `\"\"` and `false` intact.",
    },
  ],

  quiz: [
    {
      id: "du-q-defaults-null",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const { a = 1, b = 2, c = 3 } = { a: null, b: undefined };\nconsole.log(a, b, c);` },
      options: ["1 2 3", "null 2 3", "null undefined 3", "1 undefined 3"],
      answer: 1,
      optionNotes: ["Defaults do not replace `null`.", null, "An `undefined` value triggers the default.", "`a` is `null`, not missing."],
      explanation: "Defaults apply only when the value is `undefined`. `a` is `null` (kept), `b` is `undefined` (default 2), `c` is missing (default 3).",
    },
    {
      id: "du-q-key-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `Object.keys` return here?",
      code: { language: "javascript", code: `const o = { z: 1, 3: 1, a: 1, 1: 1 };\nconsole.log(Object.keys(o));` },
      options: ["[ 'z', '3', 'a', '1' ]", "[ '1', '3', 'z', 'a' ]", "[ '1', '3', 'a', 'z' ]", "[ 'z', 'a', '1', '3' ]"],
      answer: 1,
      explanation: "Integer-like keys come first in ascending order (`'1'`, `'3'`), then string keys in insertion order (`'z'`, `'a'`). Strings are not sorted alphabetically.",
    },
    {
      id: "du-q-assign-shallow",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const base = { opts: { debug: false } };\nconst copy = Object.assign({}, base);\ncopy.opts.debug = true;\nconsole.log(base.opts.debug);` },
      options: ["false", "true", "undefined", "TypeError"],
      answer: 1,
      explanation: "`Object.assign` is shallow: `copy.opts` and `base.opts` reference the same nested object, so mutating it through `copy` is visible through `base`.",
    },
    {
      id: "du-q-optional-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "`order` is `{ customer: {} }`. Why does this line throw?",
      code: { language: "javascript", code: `const zip = order?.customer.address.zip;` },
      options: [
        "Optional chaining is not allowed on `const` declarations",
        "`?.` only protects `order`; `customer.address` is `undefined`, so reading `.zip` from it throws",
        "`order` is `null`",
        "Optional chaining cannot be followed by a normal dot",
      ],
      answer: 1,
      explanation: "Each `?.` guards only the value directly to its left. `order` exists, so the chain continues normally; `order.customer.address` is `undefined`, and `.zip` on `undefined` throws. Use `order?.customer?.address?.zip` for every optional level.",
    },
    {
      id: "du-q-short-circuit",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In `api?.track(expensiveComputation())`, if `api` is `undefined`, `expensiveComputation()` is still called.",
      answer: false,
      explanation: "Optional chaining short-circuits the entire rest of the chain, including argument evaluation. Nothing to the right of `?.` runs.",
    },
    {
      id: "du-q-fromentries",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which static method turns `[[\"a\", 1], [\"b\", 2]]` into `{ a: 1, b: 2 }`? (Write it as `Object.xxx`.)",
      accepted: ["Object.fromEntries", "Object.fromEntries()", "fromEntries"],
      explanation: "`Object.fromEntries` (ES2019) accepts any iterable of key/value pairs, including arrays of pairs, `Map`s and `URLSearchParams`.",
    },
  ],

  recap: [
    "Destructuring reads properties with `[[Get]]`; defaults apply only to `undefined`; destructuring `null`/`undefined` throws.",
    "Default parameter patterns to `{}` so functions accepting options objects can be called with no argument.",
    "`...rest` collects remaining own enumerable properties into a new object: an easy non-mutating omit.",
    "`Object.keys/values/entries` see own enumerable string keys only: integer keys ascending, then insertion order.",
    "`Object.entries` → array methods → `Object.fromEntries` is the idiomatic way to transform objects.",
    "`Object.assign` mutates and returns its target, triggers setters and is shallow; spread always creates a new object.",
    "`?.` short-circuits the rest of the chain on `null`/`undefined`; combine with `??` rather than `||`.",
  ],

  flashcards: [
    { id: "du-fc-default", kind: "concept", front: "When does a destructuring default apply?", back: "Only when the value is `undefined` (missing or explicitly undefined). `null` is kept." },
    { id: "du-fc-order", kind: "definition", front: "Own key order for ordinary objects?", back: "Integer-like keys ascending, then string keys in insertion order, then symbols (symbols are omitted by `Object.keys`)." },
    { id: "du-fc-assign", kind: "interview", front: "`Object.assign` vs spread?", back: "Both shallow-copy own enumerable props. Assign mutates/returns the target and uses `[[Set]]` (setters run); spread creates a new object and defines props." },
    { id: "du-fc-optional", kind: "syntax", front: "Three forms of optional chaining?", back: "`obj?.prop`, `obj?.[expr]`, `fn?.(args)`" },
    { id: "du-fc-param-default", kind: "mistake", front: "Why does `function f({ a }) {}` throw when called as `f()`?", back: "It destructures `undefined`. Write `function f({ a } = {}) {}`." },
  ],

  references: [
    { label: "MDN: Destructuring assignment", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Destructuring_assignment" },
    { label: "MDN: Object.entries()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/entries" },
    { label: "MDN: Object.assign()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/assign" },
    { label: "MDN: Optional chaining (?.)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining" },
    { label: "ECMAScript: OrdinaryOwnPropertyKeys", url: "https://tc39.es/ecma262/#sec-ordinaryownpropertykeys" },
  ],
};

export default destructuringAndObjectUtilities;
