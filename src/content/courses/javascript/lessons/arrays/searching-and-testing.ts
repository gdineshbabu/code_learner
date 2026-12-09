import type { Lesson } from "@/types/content";

const searchingAndTesting: Lesson = {
  slug: "searching-and-testing",
  title: "Searching and Testing: find, findIndex, some, every and includes",
  level: "intermediate",
  minutes: 25,
  summary: "Locate elements and ask yes/no questions about arrays with methods that stop as soon as they know the answer, and understand the equality rules behind includes and indexOf.",
  objectives: [
    "Use find and findIndex (and findLast/findLastIndex) to locate elements by a condition",
    "Use some and every to test arrays, and explain why every returns true for an empty array",
    "Explain the difference between includes and indexOf, including NaN handling (SameValueZero vs strict equality)",
    "Choose the right search method and know when a Set or Map lookup is better",
  ],
  keyConcepts: ["find", "findIndex", "findLast", "findLastIndex", "some", "every", "Short-circuit", "Vacuous truth", "includes", "indexOf", "SameValueZero"],

  what: `JavaScript arrays have a family of methods for **searching** and **testing**:

- **\`find(fn)\`** returns the **first element** for which \`fn\` returns truthy, or \`undefined\`.
- **\`findIndex(fn)\`** returns that element's **index**, or \`-1\`.
- **\`findLast(fn)\`** / **\`findLastIndex(fn)\`** (ES2023) do the same searching from the end.
- **\`some(fn)\`** returns \`true\` if **at least one** element passes.
- **\`every(fn)\`** returns \`true\` if **all** elements pass.
- **\`includes(value)\`** returns \`true\` if the array contains \`value\`; **\`indexOf(value)\`** / **\`lastIndexOf(value)\`** return its position or \`-1\`.

The first group takes a **predicate** (a function returning true/false); \`includes\` and \`indexOf\` compare against a **value**.`,

  why: `Questions like *"is this user an admin?"*, *"which order has this id?"*, *"are all form fields valid?"* and *"does the cart contain this SKU?"* appear in every application.

Answering them with \`filter(...).length > 0\` or \`filter(...)[0]\` works but is wasteful: \`filter\` always walks the **entire** array and allocates a new one. The search methods **short-circuit**: they stop at the first element that decides the answer. They also communicate intent precisely, and their return values (\`undefined\`, \`-1\`, \`true\`/\`false\`) are designed for direct use in conditions.`,

  how: `The predicate methods share the iteration algorithm from \`map\`/\`filter\`, with one key difference: they **return early**.

- \`find\`/\`findIndex\`: loop \`k = 0 … len - 1\`, call the predicate, and **return immediately** on the first truthy result.
- \`some\`: return \`true\` on the first truthy result; \`false\` after the loop.
- \`every\`: return \`false\` on the first falsy result; \`true\` after the loop. With no elements the loop never runs, so \`every\` returns \`true\` (*vacuous truth*, the same as "all elements of the empty set satisfy P" in logic).

There is a subtle difference for **holes**: \`find\`, \`findIndex\`, \`findLast\` and \`findLastIndex\` visit *every* index (a hole is read as \`undefined\`), while \`some\` and \`every\` **skip** holes like \`forEach\` does.

For value lookups, \`indexOf\` uses **strict equality** (\`===\`) and skips holes, while \`includes\` uses **SameValueZero**, which is \`===\` except that \`NaN\` equals \`NaN\`. Both compare objects **by reference**.`,

  subtopics: [
    {
      title: "find and findIndex",
      body: `Use \`find\` when you need the element itself and \`findIndex\` when you need its position (for example to replace it). Both return a sentinel when nothing matches: \`undefined\` and \`-1\` respectively.

The \`undefined\` sentinel is ambiguous if the array may contain \`undefined\`: use \`findIndex\` when you need to distinguish *"not found"* from *"found an undefined element"*.

**\`findLast\` / \`findLastIndex\`** (ES2023, Node.js 18+) search from the end: ideal for *"the most recent event of type X"* in a chronological log, without reversing a copy of the array.`,
      code: {
        language: "javascript",
        code: `const users = [{ id: 1, role: "user" }, { id: 2, role: "admin" }, { id: 3, role: "admin" }];
users.find((u) => u.role === "admin");          // { id: 2, role: 'admin' }
users.findIndex((u) => u.id === 99);           // -1
users.findLast((u) => u.role === "admin");      // { id: 3, role: 'admin' }`,
      },
    },
    {
      title: "some and every",
      body: `\`some\` answers *"is there at least one?"* and \`every\` answers *"are all of them?"*. They are logical **OR** and **AND** over the array, and short-circuit exactly like \`||\` and \`&&\`.

They are duals: \`every(p)\` is equivalent to \`!some((x) => !p(x))\`.

> [!WARNING]
> \`[].every(fn)\` is \`true\` and \`[].some(fn)\` is \`false\`, whatever \`fn\` is. If an empty list should fail validation (for example "a form with no fields is not valid"), check \`length\` explicitly.`,
      code: {
        language: "javascript",
        code: `const scores = [72, 88, 95];
scores.some((s) => s >= 90);   // true
scores.every((s) => s >= 70);  // true
[].every((s) => s >= 70);      // true (vacuous truth)`,
      },
    },
    {
      title: "includes vs indexOf",
      body: `Both search for a **value**, not a condition.

| | \`includes\` | \`indexOf\` |
|---|---|---|
| Returns | \`true\` / \`false\` | index / \`-1\` |
| Equality | SameValueZero | Strict \`===\` |
| \`NaN\` | found | **never** found |
| \`+0\` vs \`-0\` | equal | equal |
| Holes | read as \`undefined\` | skipped |

Use \`includes\` for membership checks (it reads better than \`indexOf(x) !== -1\` and handles \`NaN\`). Use \`indexOf\` when you need the position of a primitive. For objects, both compare **references**: \`[{ id: 1 }].includes({ id: 1 })\` is \`false\`; use \`some\` with a predicate instead.

Both accept an optional \`fromIndex\` second argument, and negative \`fromIndex\` counts from the end.`,
      code: {
        language: "javascript",
        code: `[NaN].includes(NaN);  // true
[NaN].indexOf(NaN);   // -1
[{ id: 1 }].includes({ id: 1 });           // false: different object
[{ id: 1 }].some((o) => o.id === 1);       // true`,
      },
    },
    {
      title: "Choosing the right search tool",
      body: `| Question | Method |
|---|---|
| Give me the first matching element | \`find\` |
| Where is it? (to replace or remove) | \`findIndex\` |
| The most recent matching element | \`findLast\` |
| Is there any match? | \`some\` |
| Do all match? | \`every\` |
| Is this primitive value present? | \`includes\` |
| All matching elements | \`filter\` (no short-circuit) |

All of these are **O(n)** linear scans. If you look up the same collection many times (inside another loop, for example), build a \`Set\` (membership) or \`Map\` (lookup by key) once: their \`has\`/\`get\` are O(1) on average. This turns an O(n × m) algorithm into O(n + m).`,
    },
  ],

  syntax: {
    body: "Predicate methods take `(element, index, array)`; value methods take the value and an optional start index.",
    code: {
      language: "javascript",
      code: `array.find((element, index, array) => condition);       // element | undefined
array.findIndex((element, index, array) => condition);  // index | -1
array.findLast((element) => condition);                 // element | undefined
array.findLastIndex((element) => condition);            // index | -1
array.some((element) => condition);                     // boolean
array.every((element) => condition);                    // boolean
array.includes(value, fromIndex);                       // boolean (SameValueZero)
array.indexOf(value, fromIndex);                        // index | -1 (===)
array.lastIndexOf(value, fromIndex);                    // index | -1 (===)`,
    },
  },

  examples: [
    {
      id: "st-basic",
      title: "Finding and testing",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const inventory = [
  { name: "apples", qty: 2 },
  { name: "bananas", qty: 0 },
  { name: "cherries", qty: 5 },
];

console.log(inventory.find((item) => item.name === "cherries"));
console.log(inventory.findIndex((item) => item.qty === 0));
console.log(inventory.find((item) => item.name === "kiwi"));
console.log(inventory.some((item) => item.qty === 0));
console.log(inventory.every((item) => item.qty >= 0));
console.log(["a", "b"].includes("b"), ["a", "b"].indexOf("z"));`,
      expectedOutput: `{ name: 'cherries', qty: 5 }
1
undefined
true
true
true -1`,
      explanation: "`find` returns the element itself, `findIndex` its position, and both have a *not found* sentinel (`undefined`, `-1`). `some` and `every` return booleans. `includes` and `indexOf` compare values instead of running a predicate.",
    },
    {
      id: "st-short-circuit",
      title: "Short-circuiting: counting predicate calls",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const numbers = [3, 8, 12, 5, 20];
let calls = 0;
const isBig = (n) => { calls++; return n > 10; };

numbers.find(isBig);
console.log("find:", calls);

calls = 0;
numbers.some(isBig);
console.log("some:", calls);

calls = 0;
numbers.every((n) => { calls++; return n < 10; });
console.log("every:", calls);

calls = 0;
numbers.filter(isBig).length > 0;
console.log("filter:", calls);`,
      expectedOutput: `find: 3
some: 3
every: 3
filter: 5`,
      explanation: "`find` and `some` stop at 12 (third element); `every` stops at the first failure, which is also 12. `filter` cannot stop: it must visit every element to build its result. On a list of 100,000 items where the match is near the start, the difference is enormous.",
    },
    {
      id: "st-nan-vacuous",
      title: "Edge cases: NaN, empty arrays and holes",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const readings = [1.5, NaN, 2.25];
console.log(readings.includes(NaN), readings.indexOf(NaN));
console.log(readings.findIndex(Number.isNaN));

console.log([].every(() => false), [].some(() => true));

const sparse = [1, , 3];
let everyCalls = 0;
sparse.every(() => { everyCalls++; return true; });
let findCalls = 0;
sparse.find(() => { findCalls++; return false; });
console.log("every visited", everyCalls, "find visited", findCalls);

console.log([0].includes(-0), [-0].indexOf(0));`,
      expectedOutput: `true -1
1
true false
every visited 2 find visited 3
true 0`,
      explanation: "`indexOf` uses `===`, and `NaN === NaN` is false, so it can never find `NaN`; `includes` uses SameValueZero, which treats `NaN` as equal to itself. To find the *position* of `NaN`, use `findIndex(Number.isNaN)`. Empty arrays make `every` true and `some` false without calling the predicate. `every` skips the hole, but `find` reads it as `undefined`. Both equality algorithms treat `+0` and `-0` as equal.",
    },
    {
      id: "st-findlast",
      title: "findLast for the most recent event",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const events = [
  { type: "login", at: 1 },
  { type: "purchase", at: 2, amount: 30 },
  { type: "logout", at: 3 },
  { type: "purchase", at: 4, amount: 12 },
  { type: "login", at: 5 },
];

const lastPurchase = events.findLast((e) => e.type === "purchase");
console.log(lastPurchase);
console.log(events.findLastIndex((e) => e.type === "logout"));

// The older workaround copies and reverses the whole array:
const viaReverse = [...events].reverse().find((e) => e.type === "purchase");
console.log(viaReverse === lastPurchase);`,
      expectedOutput: `{ type: 'purchase', at: 4, amount: 12 }
2
true`,
      explanation: "Logs and histories are usually stored oldest-first, so *the latest X* is a search from the end. `findLast` does that directly without allocating a reversed copy. Both approaches return the same object reference because neither copies the elements themselves.",
    },
    {
      id: "st-permissions",
      title: "Real-world: permission checks and lookups with a Set",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const user = { name: "Ada", roles: ["editor", "billing"] };
const rolePermissions = {
  viewer: ["read"],
  editor: ["read", "write"],
  billing: ["read", "invoices"],
  admin: ["read", "write", "invoices", "delete"],
};

const permissions = new Set(user.roles.flatMap((r) => rolePermissions[r] ?? []));

const can = (action) => permissions.has(action);
const canAll = (...actions) => actions.every(can);
const canAny = (...actions) => actions.some(can);

console.log(can("write"), can("delete"));
console.log(canAll("read", "invoices"), canAll("read", "delete"));
console.log(canAny("delete", "invoices"));
console.log(canAll()); // no requirements: vacuously allowed`,
      expectedOutput: `true false
true false
true
true`,
      explanation: "Permissions are computed once into a `Set`, so each `can` check is O(1) instead of scanning arrays. `every` and `some` express *all of* and *any of* directly. Note the last line: `canAll()` with no actions is `true` because of vacuous truth, which is usually what you want for an empty requirement list but worth being conscious of in security code.",
    },
  ],

  internals: `### Specification details

- \`find\`, \`findIndex\`, \`findLast\`, \`findLastIndex\` were specified to read **every** index (\`Get\`, not \`HasProperty\`), so holes are passed to the predicate as \`undefined\`. \`some\`, \`every\` (from ES5) check \`HasProperty\` first and skip holes. The difference is historical: the ES2015 methods were designed after holes were recognised as a mistake.
- \`includes\` (ES2016) uses **SameValueZero**; \`indexOf\` (ES5) uses **IsStrictlyEqual**. \`Object.is\` uses **SameValue**, which differs from SameValueZero only in treating \`+0\` and \`-0\` as different.
- All of them are **generic**: they work on array-likes via \`Array.prototype.some.call(arrayLike, fn)\`.

### Engine fast paths

For \`includes\` and \`indexOf\`, V8 has specialised builtins per elements kind. On a packed array of small integers or doubles, the search is a tight memory scan (vectorised in some cases); there are no callback calls. That makes \`includes\` very fast for small primitive arrays: a linear scan over 10 elements often beats hashing into a \`Set\`. The crossover point depends on size and how many lookups you do; Sets win clearly once you do many lookups against hundreds of elements.

For predicate methods, V8 can inline the callback into the loop when the call site is hot and monomorphic (always called with the same callback shape).

### Short-circuiting is observable

Because these methods stop early, any side effects in the predicate (logging, counters, mutations) run a different number of times than with \`filter\`. Keep predicates pure so this never matters.`,

  mistakes: [
    {
      title: "Using filter to find one element",
      explanation: "`filter(...)[0]` scans the whole array and allocates a new one just to read the first element. `find` stops at the first match.",
      wrong: { language: "javascript", code: `const admin = users.filter((u) => u.role === "admin")[0];` },
      right: { language: "javascript", code: `const admin = users.find((u) => u.role === "admin");` },
    },
    {
      title: "Checking findIndex result with a truthy test",
      explanation: "`findIndex` returns `0` for a match at the first position (falsy) and `-1` for no match (truthy). Compare with `-1` explicitly.",
      wrong: { language: "javascript", code: `if (items.findIndex(isSelected)) {\n  // wrong for index 0, and true for -1!\n}` },
      right: { language: "javascript", code: `const index = items.findIndex(isSelected);\nif (index !== -1) {\n  // found\n}` },
    },
    {
      title: "Using includes to find objects",
      explanation: "`includes` and `indexOf` compare objects by reference. A structurally identical object literal is a different object.",
      wrong: { language: "javascript", code: `cart.includes({ sku: "A1" }); // always false` },
      right: { language: "javascript", code: `cart.some((item) => item.sku === "A1");` },
    },
    {
      title: "Using indexOf to detect NaN",
      explanation: "`indexOf` uses `===`, so `NaN` is never found. Use `includes(NaN)` for membership or `findIndex(Number.isNaN)` for position.",
      wrong: { language: "javascript", code: `if (values.indexOf(NaN) !== -1) { /* never runs */ }` },
      right: { language: "javascript", code: `if (values.includes(NaN)) { /* works */ }` },
    },
    {
      title: "Forgetting that every([]) is true",
      explanation: "Validating `fields.every(isValid)` passes for an empty list. If at least one item is required, check length too.",
      wrong: { language: "javascript", code: `const canSubmit = answers.every((a) => a.trim() !== "");` },
      right: { language: "javascript", code: `const canSubmit = answers.length > 0 && answers.every((a) => a.trim() !== "");` },
    },
  ],

  bestPractices: [
    "Prefer `find`/`some`/`every` over `filter` when you need one element or a yes/no answer: they short-circuit and allocate nothing.",
    "Compare `findIndex`/`indexOf` results with `-1` explicitly; never treat them as booleans.",
    "Use `includes` for membership of primitives; use `some` with a predicate for objects.",
    "Use `findLast`/`findLastIndex` instead of reversing a copy when you need the latest match.",
    "When doing many lookups against the same collection, build a `Set` or `Map` once.",
    "Think about empty arrays: decide explicitly whether `every([])` being true is acceptable.",
  ],

  interview: [
    {
      question: "What is the difference between `includes` and `indexOf`?",
      answer: "`includes` returns a boolean and uses SameValueZero, so it finds `NaN`; `indexOf` returns a position and uses strict equality, so `[NaN].indexOf(NaN)` is -1. `includes` treats holes as `undefined`, `indexOf` skips them. Both compare objects by reference.",
      level: "beginner",
    },
    {
      question: "Why does `[].every(() => false)` return true?",
      answer: "`every` returns `false` only when it finds an element failing the predicate. An empty array has no elements, so the loop never runs and the method returns `true`. This is vacuous truth from logic: every member of the empty set satisfies any property. Correspondingly `[].some(...)` is `false`.",
      level: "intermediate",
    },
    {
      question: "You need to check, for 10,000 orders, whether each order's customer id is in a list of 5,000 blocked ids. How would you implement it?",
      answer: "Calling `blocked.includes(id)` per order is O(n × m) = 50 million comparisons. Build `const blockedSet = new Set(blocked)` once (O(m)) and use `blockedSet.has(order.customerId)` (O(1) average), giving O(n + m) overall.",
      level: "intermediate",
    },
    {
      question: "How do find and some differ in how they treat holes, and why?",
      answer: "`find`/`findIndex` (ES2015) read every index with `Get`, passing `undefined` for holes. `some`/`every` (ES5) check `HasProperty` and skip holes. The newer methods were deliberately designed to treat arrays as dense sequences; the older ones keep their original behaviour for backwards compatibility.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "st-validate",
      title: "Validate a form submission",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `validate(fields)` where `fields` is an array of `{ name, value, required }`. Return `{ valid, firstError }`: `valid` is `true` when the array is **non-empty** and every required field has a non-empty trimmed `value`; `firstError` is the `name` of the first invalid field, or `null`. Use `every` and `find`.",
      requirements: ["Use every for validity", "Use find for the first error", "An empty field list is invalid with firstError null"],
      input: `validate([{ name: "email", value: "a@b.c", required: true }, { name: "age", value: " ", required: true }])`,
      expectedOutput: "{ valid: false, firstError: 'age' }",
      starter: `function validate(fields) {
  return { valid: true, firstError: null };
}
`,
      hints: [
        "Write a helper `isValid(field)` that returns true when the field is not required or its trimmed value is non-empty.",
        "`fields.find((f) => !isValid(f))` gives the first invalid field (or undefined).",
        "Remember that `[].every(...)` is true: add `fields.length > 0`.",
      ],
      tests: [
        { description: "one invalid field", call: `validate([{ name: "email", value: "a@b.c", required: true }, { name: "age", value: " ", required: true }])`, expected: { valid: false, firstError: "age" } },
        { description: "optional empty field is fine", call: `validate([{ name: "email", value: "a@b.c", required: true }, { name: "bio", value: "", required: false }])`, expected: { valid: true, firstError: null } },
        { description: "reports the first error only", call: `validate([{ name: "a", value: "", required: true }, { name: "b", value: "", required: true }])`, expected: { valid: false, firstError: "a" } },
        { description: "empty list is invalid", call: "validate([])", expected: { valid: false, firstError: null }, hidden: true },
      ],
      solution: `function validate(fields) {
  const isValid = (f) => !f.required || f.value.trim() !== "";
  const firstInvalid = fields.find((f) => !isValid(f));
  return {
    valid: fields.length > 0 && fields.every(isValid),
    firstError: firstInvalid ? firstInvalid.name : null,
  };
}`,
      explanation: "A named predicate keeps the rule in one place and is reused by both methods. `find` short-circuits at the first invalid field. The explicit length check overrides vacuous truth so an empty submission is rejected.",
    },
    {
      kind: "code",
      id: "st-upsert",
      title: "Upsert by id with findIndex",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `upsert(items, item)` that returns a **new** array: if an element with the same `id` exists, replace it with a merged object `{ ...existing, ...item }` at the same position; otherwise append `item`. Do not mutate `items` or its objects.",
      requirements: ["Use findIndex", "Return a new array", "Merge on update, append on insert", "Keep the position of updated items"],
      input: `upsert([{ id: 1, qty: 1 }, { id: 2, qty: 5 }], { id: 1, qty: 3 })`,
      expectedOutput: "[ { id: 1, qty: 3 }, { id: 2, qty: 5 } ]",
      starter: `function upsert(items, item) {
  items.push(item);
  return items;
}
`,
      hints: [
        "`const index = items.findIndex((x) => x.id === item.id);`",
        "If `index === -1`, return `[...items, item]`.",
        "Otherwise `items.map((x, i) => (i === index ? { ...x, ...item } : x))`.",
      ],
      tests: [
        { description: "updates an existing item", call: `upsert([{ id: 1, qty: 1 }, { id: 2, qty: 5 }], { id: 1, qty: 3 })`, expected: [{ id: 1, qty: 3 }, { id: 2, qty: 5 }] },
        { description: "inserts a new item", call: `upsert([{ id: 1, qty: 1 }], { id: 9, qty: 2 })`, expected: [{ id: 1, qty: 1 }, { id: 9, qty: 2 }] },
        { description: "merges fields", call: `upsert([{ id: 1, qty: 1, name: "pen" }], { id: 1, qty: 4 })`, expected: [{ id: 1, qty: 4, name: "pen" }] },
        { description: "item with id 0 at index 0 is updated", call: `upsert([{ id: 0, v: "a" }], { id: 0, v: "b" })`, expected: [{ id: 0, v: "b" }], hidden: true },
        { description: "input is not mutated", call: `(() => { const a = [{ id: 1, qty: 1 }]; upsert(a, { id: 1, qty: 2 }); upsert(a, { id: 2, qty: 2 }); return a; })()`, expected: [{ id: 1, qty: 1 }], hidden: true },
      ],
      solution: `function upsert(items, item) {
  const index = items.findIndex((x) => x.id === item.id);
  if (index === -1) return [...items, item];
  return items.map((x, i) => (i === index ? { ...x, ...item } : x));
}`,
      explanation: "`findIndex` gives the position needed to replace in place, and comparing with `-1` handles a match at index 0 correctly. Both branches return new arrays; the updated element is a new object, so neither the array nor the original objects are mutated. This is the standard immutable update for reducers and React state.",
    },
    {
      kind: "code",
      id: "st-common",
      title: "Intersection of tags",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `commonTags(posts)` where each post is `{ tags: string[] }`. Return the tags that appear in **every** post, in the order they appear in the first post, without duplicates. Return `[]` for no posts. Build Sets so the algorithm does not do nested `includes` scans.",
      requirements: ["Return tags present in every post", "Order by first post, no duplicates", "Use Set lookups", "Empty input returns []"],
      input: `commonTags([{ tags: ["js", "web", "css"] }, { tags: ["web", "js"] }, { tags: ["js", "node", "web"] }])`,
      expectedOutput: "[ 'js', 'web' ]",
      starter: `function commonTags(posts) {
  return [];
}
`,
      hints: [
        "Convert each post's tags to a `Set` once.",
        "Take unique tags from the first post: `[...new Set(posts[0].tags)]`.",
        "Keep a tag if `sets.every((s) => s.has(tag))`.",
      ],
      tests: [
        { description: "basic intersection", call: `commonTags([{ tags: ["js", "web", "css"] }, { tags: ["web", "js"] }, { tags: ["js", "node", "web"] }])`, expected: ["js", "web"] },
        { description: "no common tags", call: `commonTags([{ tags: ["a"] }, { tags: ["b"] }])`, expected: [] },
        { description: "single post deduplicates", call: `commonTags([{ tags: ["x", "y", "x"] }])`, expected: ["x", "y"] },
        { description: "no posts", call: "commonTags([])", expected: [], hidden: true },
      ],
      solution: `function commonTags(posts) {
  if (posts.length === 0) return [];
  const sets = posts.map((p) => new Set(p.tags));
  return [...sets[0]].filter((tag) => sets.every((s) => s.has(tag)));
}`,
      explanation: "Each post's tags become a Set once (O(total tags)). A Set built from the first post's tags already preserves first-seen order and removes duplicates. `every` with `has` asks *is this tag in all posts?* with O(1) lookups and stops at the first post that lacks it.",
    },
  ],

  quiz: [
    {
      id: "st-q-nan",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `const a = [1, NaN, 3];\nconsole.log(a.includes(NaN), a.indexOf(NaN));` },
      options: ["true 1", "true -1", "false -1", "false 1"],
      answer: 1,
      explanation: "`includes` uses SameValueZero (NaN equals NaN); `indexOf` uses `===`, under which NaN is never equal to anything.",
    },
    {
      id: "st-q-vacuous",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `[].every((x) => x > 100)` return?",
      options: ["true", "false", "undefined", "It throws a TypeError"],
      answer: 0,
      explanation: "There is no element to fail the test, so `every` returns `true` (vacuous truth).",
    },
    {
      id: "st-q-findindex-bug",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why does this code fail to remove the first item when it is selected?",
      code: { language: "javascript", code: `const i = items.findIndex((x) => x.selected);\nif (i) items.splice(i, 1);` },
      options: ["`findIndex` returns the element, not the index", "Index `0` is falsy, so the condition is false for the first item", "`splice` cannot remove index 0", "`findIndex` returns `null` when nothing matches"],
      answer: 1,
      explanation: "A match at position 0 makes `i` equal `0`, which is falsy. Also, `-1` (not found) is truthy, so `splice(-1, 1)` would remove the **last** item. Use `if (i !== -1)`.",
    },
    {
      id: "st-q-objects",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`[{ id: 1 }].includes({ id: 1 })` returns `true`.",
      answer: false,
      explanation: "Objects are compared by reference. The literal in the argument creates a new object that is not the one in the array. Use `some((o) => o.id === 1)`.",
    },
    {
      id: "st-q-shortcircuit",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which methods can stop before visiting every element? (Select all that apply)",
      options: ["find", "some", "every", "filter", "forEach"],
      answers: [0, 1, 2],
      explanation: "`find`, `some` and `every` return as soon as the answer is determined. `filter` must check every element, and `forEach` cannot be stopped (short of throwing).",
    },
    {
      id: "st-q-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A chat app stores messages oldest-first. You need the latest message from user `\"ada\"`. Which is best?",
      options: [
        "`messages.filter((m) => m.user === \"ada\").at(-1)`",
        "`messages.findLast((m) => m.user === \"ada\")`",
        "`messages.reverse().find((m) => m.user === \"ada\")`",
        "`messages.find((m) => m.user === \"ada\")`",
      ],
      answer: 1,
      optionNotes: ["Correct result, but scans the whole array and allocates.", null, "`reverse()` **mutates** the original array, reordering the whole chat.", "Returns the oldest message, not the latest."],
      explanation: "`findLast` searches from the end and stops at the first match, without copying or mutating.",
    },
  ],

  recap: [
    "`find` → element or `undefined`; `findIndex` → index or `-1`; `findLast`/`findLastIndex` search from the end.",
    "`some` is OR, `every` is AND over the array; both short-circuit.",
    "`[].every(fn)` is `true` and `[].some(fn)` is `false` (vacuous truth).",
    "`includes` uses SameValueZero (finds `NaN`); `indexOf` uses `===` (never finds `NaN`).",
    "Objects are matched by reference: use a predicate (`some`, `find`) for structural matches.",
    "Compare indices with `-1`, never as booleans.",
    "For repeated lookups, convert to a `Set` or `Map` once.",
  ],

  flashcards: [
    { id: "st-fc-samevaluezero", kind: "definition", front: "What is SameValueZero?", back: "The equality used by `includes`, `Set` and `Map`: like `===` except `NaN` equals `NaN`. (`+0` and `-0` are equal.)" },
    { id: "st-fc-every-empty", kind: "concept", front: "`[].every(fn)` and `[].some(fn)`?", back: "`true` and `false`, without calling `fn`." },
    { id: "st-fc-find-vs-filter", kind: "mistake", front: "Why not `arr.filter(fn)[0]`?", back: "It scans everything and allocates an array. `arr.find(fn)` stops at the first match." },
    { id: "st-fc-findlast", kind: "syntax", front: "Get the last element matching a condition", back: "`arr.findLast(fn)` (ES2023); index via `arr.findLastIndex(fn)`." },
    { id: "st-fc-set", kind: "interview", front: "How do you speed up many membership checks?", back: "Build a `Set` once and use `set.has(x)`: O(1) average per lookup instead of O(n)." },
  ],

  references: [
    { label: "MDN: Array.prototype.find()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/find" },
    { label: "MDN: Array.prototype.findLast()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/findLast" },
    { label: "MDN: Array.prototype.some()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/some" },
    { label: "MDN: Array.prototype.every()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/every" },
    { label: "MDN: Array.prototype.includes()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/includes" },
    { label: "MDN: Equality comparisons and sameness", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Equality_comparisons_and_sameness" },
  ],
};

export default searchingAndTesting;
