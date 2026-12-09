import type { Lesson } from "@/types/content";

const sliceSpliceSortFlat: Lesson = {
  slug: "slice-splice-sort-flat",
  title: "Reshaping Arrays: slice, splice, sort, flat and flatMap",
  level: "intermediate",
  minutes: 35,
  summary: "Copy ranges with slice, edit in place with splice, sort correctly with comparators, and flatten nested data with flat and flatMap.",
  objectives: [
    "Extract sub-arrays with slice, including negative indices, without mutating the source",
    "Insert, remove and replace elements in place with splice and use its return value",
    "Explain why the default sort is lexicographic and write correct numeric, string and multi-key comparators",
    "Rely on sort stability (guaranteed since ES2019) for multi-pass sorting",
    "Flatten nested arrays with flat(depth) and map-and-flatten with flatMap",
  ],
  keyConcepts: ["slice", "splice", "sort", "Comparator", "Lexicographic order", "Stable sort", "localeCompare", "Intl.Collator", "flat", "flatMap"],

  what: `These five methods reshape arrays:

- **\`slice(start, end)\`** returns a **new** array containing a range of elements. It never changes the original.
- **\`splice(start, deleteCount, ...items)\`** **mutates** the array: removes \`deleteCount\` elements at \`start\`, inserts \`items\` there, and returns the removed elements.
- **\`sort(compareFn)\`** **mutates** the array, reordering it, and returns the same array.
- **\`flat(depth)\`** returns a new array with nested arrays flattened up to \`depth\` levels (default 1).
- **\`flatMap(fn)\`** maps each element to a value or an array, then flattens one level. It returns a new array.

The names \`slice\` and \`splice\` differ by one letter but behave very differently: one copies, the other edits.`,

  why: `Pagination (\`slice\`), removing an item from a list (\`splice\` or \`filter\`), showing a sorted table (\`sort\`), and expanding nested data such as orders → line items (\`flatMap\`) are everyday tasks.

They are also some of the most common sources of bugs:

- \`[10, 9, 1].sort()\` returns \`[ 1, 10, 9 ]\` because the default sort compares **strings**.
- \`sort\` and \`splice\` mutate. Calling them on React state or on an array shared with other code changes data that other parts of the program rely on.
- \`flatMap\` is the idiomatic way to *map and drop* or *map to many*; without it, developers write nested loops or \`map\` followed by manual concatenation.`,

  how: `**slice** reads \`length\`, normalises \`start\` and \`end\` (negative values count from the end, values are clamped to \`[0, length]\`), then copies the elements in that half-open range \`[start, end)\` into a new array. The copy is **shallow**: objects are shared.

**splice** normalises \`start\` the same way, clamps \`deleteCount\`, copies the removed elements into a new array (its return value), shifts the remaining elements left or right to make room, writes the new items, and updates \`length\`. Shifting is O(n) for elements after \`start\`.

**sort** collects the elements, sorts them using \`compareFn(a, b)\` (negative → \`a\` first, positive → \`b\` first, \`0\` → keep relative order), and writes them back. Without \`compareFn\`, elements are converted to strings and compared by UTF-16 code units. \`undefined\` values are always placed at the end and holes after them. Since **ES2019** the sort must be **stable**: equal elements keep their original order. V8 uses **TimSort**.

**flat** recursively copies elements, descending into array elements while depth remains, and **removes holes**. **flatMap(fn)** is \`map(fn).flat(1)\` done in a single pass.`,

  subtopics: [
    {
      title: "slice: copy a range",
      body: `\`slice(start, end)\` returns elements from \`start\` **up to but not including** \`end\`. Both are optional: \`slice()\` copies the whole array (a common shallow-copy idiom, equivalent to \`[...arr]\`).

Negative indices count from the end: \`slice(-2)\` is the last two elements. Out-of-range values are clamped, so \`slice(0, 1000)\` on a 3-element array simply returns all three. This makes \`slice\` ideal for pagination: \`items.slice(page * size, (page + 1) * size)\`.`,
      code: {
        language: "javascript",
        code: `const letters = ["a", "b", "c", "d", "e"];
letters.slice(1, 3);  // [ 'b', 'c' ]
letters.slice(-2);    // [ 'd', 'e' ]
letters.slice();      // shallow copy
letters;              // unchanged`,
      },
    },
    {
      title: "splice: edit in place",
      body: `\`splice(start, deleteCount, ...items)\` is the Swiss-army knife for in-place edits:

- **Remove**: \`arr.splice(i, 1)\` removes the element at \`i\`.
- **Insert**: \`arr.splice(i, 0, x, y)\` inserts \`x, y\` before index \`i\`.
- **Replace**: \`arr.splice(i, 1, x)\` replaces the element at \`i\`.
- **Truncate**: \`arr.splice(i)\` removes everything from \`i\` to the end.

It **returns an array of the removed elements** (empty if none), not the modified array. If \`deleteCount\` is omitted, everything from \`start\` is removed.

When you must not mutate (state updates), use \`toSpliced\` (ES2023) or \`filter\`/\`slice\` + spread instead (see *Mutation and Performance*).`,
      code: {
        language: "javascript",
        code: `const todo = ["wake", "code", "sleep"];
const removed = todo.splice(1, 1, "coffee", "code"); // removed = [ 'code' ]
todo; // [ 'wake', 'coffee', 'code', 'sleep' ]`,
      },
    },
    {
      title: "sort and comparators",
      body: `The default \`sort()\` converts elements to strings and compares UTF-16 code units: \`"10" < "9"\` because \`"1"\` comes before \`"9"\`. **Always pass a comparator for anything other than plain ASCII strings.**

A comparator \`(a, b) => number\` returns:

- a **negative** number if \`a\` should come first,
- a **positive** number if \`b\` should come first,
- \`0\` if they are equal (their original order is kept, because sort is stable).

| Goal | Comparator |
|---|---|
| Numbers ascending | \`(a, b) => a - b\` |
| Numbers descending | \`(a, b) => b - a\` |
| Strings (human order) | \`(a, b) => a.localeCompare(b)\` |
| By property | \`(a, b) => a.price - b.price\` |
| Dates | \`(a, b) => a.date - b.date\` (Date objects subtract as numbers) |

For **multiple keys**, chain comparisons with the logical OR operator: \`(a, b) => a.last.localeCompare(b.last) || a.age - b.age\`. A tie (\`0\`) is falsy, so the next rule decides.

A comparator must be **consistent** (same inputs → same result, and transitive). Returning a boolean (\`(a, b) => a > b\`) is a classic bug: \`false\` coerces to \`0\`, so many pairs are treated as equal and the result is wrong.`,
    },
    {
      title: "Locale-aware string sorting",
      body: `\`localeCompare\` and \`Intl.Collator\` compare strings the way humans expect: accents (\`"é"\` near \`"e"\`), case, and optionally numbers inside strings (\`"file2"\` before \`"file10"\` with \`{ numeric: true }\`).

For sorting large arrays, create one \`Intl.Collator\` and use its \`compare\` method: \`localeCompare\` may construct collation data on every call.

\`\`\`js
const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
files.sort(collator.compare); // "file2" before "file10", case-insensitive
\`\`\``,
    },
    {
      title: "flat and flatMap",
      body: `\`flat(depth = 1)\` concatenates nested arrays into a new array. \`flat(Infinity)\` flattens any depth. It also **removes holes**.

\`flatMap(fn)\` calls \`fn\` for each element and flattens the results **one level**. It covers three patterns in one method:

- **map to many**: \`orders.flatMap((o) => o.items)\`
- **map or drop**: return \`[]\` to drop an element, \`[value]\` to keep a transformed one (a combined filter + map in a single pass)
- **expand**: \`words.flatMap((w) => [w, w.toUpperCase()])\`

\`flatMap\` only flattens one level; returning nested arrays leaves them nested.`,
      code: {
        language: "javascript",
        code: `[1, [2, [3, [4]]]].flat();          // [ 1, 2, [ 3, [ 4 ] ] ]
[1, [2, [3, [4]]]].flat(Infinity);  // [ 1, 2, 3, 4 ]
["1", "x", "3"].flatMap((s) => (Number.isNaN(Number(s)) ? [] : [Number(s)])); // [ 1, 3 ]`,
      },
    },
  ],

  syntax: {
    body: "Signatures and mutation behaviour at a glance:",
    code: {
      language: "javascript",
      code: `const part    = array.slice(start, end);                 // new array, end exclusive
const removed = array.splice(start, deleteCount, ...items); // MUTATES, returns removed
array.sort((a, b) => a - b);                             // MUTATES, returns same array
const flatter = array.flat(depth);                       // new array (default depth 1)
const mapped  = array.flatMap((element, index, array) => valueOrArray); // new array`,
    },
  },

  examples: [
    {
      id: "ssf-slice-splice",
      title: "slice copies, splice edits",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const nums = [10, 20, 30, 40, 50];

const middle = nums.slice(1, 4);
console.log(middle, nums);

const removed = nums.splice(1, 2);
console.log(removed, nums);

nums.splice(1, 0, 15, 25);
console.log(nums);

nums.splice(-1, 1, 99);
console.log(nums);`,
      expectedOutput: `[ 20, 30, 40 ] [ 10, 20, 30, 40, 50 ]
[ 20, 30 ] [ 10, 40, 50 ]
[ 10, 15, 25, 40, 50 ]
[ 10, 15, 25, 40, 99 ]`,
      explanation: "`slice(1, 4)` copies indices 1–3 and leaves `nums` alone. `splice(1, 2)` removes two elements, returns them, and shrinks `nums`. `splice(1, 0, ...)` inserts without removing. A negative start (`-1`) targets the last element, here replacing 50 with 99.",
    },
    {
      id: "ssf-sort-default",
      title: "Why the default sort surprises everyone",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const values = [10, 9, 1, 100, 25];
console.log([...values].sort());
console.log([...values].sort((a, b) => a - b));
console.log([...values].sort((a, b) => b - a));

const words = ["banana", "Apple", "cherry", "apple"];
console.log([...words].sort());
console.log([...words].sort((a, b) => a.localeCompare(b, "en")));

const files = ["file10.txt", "file2.txt", "file1.txt"];
const collator = new Intl.Collator("en", { numeric: true });
console.log([...files].sort(collator.compare));

console.log([3, undefined, 1].sort((a, b) => a - b));`,
      expectedOutput: `[ 1, 10, 100, 25, 9 ]
[ 1, 9, 10, 25, 100 ]
[ 100, 25, 10, 9, 1 ]
[ 'Apple', 'apple', 'banana', 'cherry' ]
[ 'apple', 'Apple', 'banana', 'cherry' ]
[ 'file1.txt', 'file2.txt', 'file10.txt' ]
[ 1, 3, undefined ]`,
      explanation: "Without a comparator, numbers become strings, so `\"100\"` sorts before `\"25\"`. Every uppercase letter has a smaller code unit than every lowercase letter, so the default sort puts `\"Apple\"` first here, and `[\"b\", \"Z\"].sort()` gives `[ 'Z', 'b' ]`. `localeCompare` uses language rules (lowercase before uppercase in English for otherwise-equal letters). A numeric collator sorts embedded numbers by value. `undefined` always goes to the end and is never passed to the comparator. Each line sorts a **copy** (`[...values]`) because `sort` mutates.",
    },
    {
      id: "ssf-stable",
      title: "Stable, multi-key sorting",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const employees = [
  { name: "Cy", dept: "eng", salary: 120 },
  { name: "Ada", dept: "ops", salary: 100 },
  { name: "Bo", dept: "eng", salary: 100 },
  { name: "Di", dept: "ops", salary: 100 },
  { name: "Ed", dept: "eng", salary: 120 },
];

// One comparator with tie-breakers: dept asc, salary desc, name asc
const byRules = [...employees].sort(
  (a, b) =>
    a.dept.localeCompare(b.dept) ||
    b.salary - a.salary ||
    a.name.localeCompare(b.name),
);
console.log(byRules.map((e) => e.name).join(" "));

// Stability: sorting by salary keeps the existing order of equal salaries
const bySalary = [...employees].sort((a, b) => a.salary - b.salary);
console.log(bySalary.map((e) => e.name).join(" "));

// The boolean comparator bug
const wrong = [3, 1, 2].sort((a, b) => a > b);
console.log(wrong);`,
      expectedOutput: `Cy Ed Bo Ada Di
Ada Bo Di Cy Ed
[ 3, 1, 2 ]`,
      explanation: "Chaining comparisons with `||` works because `0` (a tie) is falsy, so the next rule decides. The salary-only sort shows **stability**: Ada, Bo and Di all earn 100 and stay in their original relative order, as do Cy and Ed. The last line returns booleans: `true` becomes 1 but `false` becomes 0 (\"equal\"), never negative, so the engine cannot learn that `1` should move before `3`. The exact wrong result depends on the algorithm; here nothing moves.",
    },
    {
      id: "ssf-flat",
      title: "flat and flatMap",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const nested = [1, [2, 3], [4, [5, [6]]]];
console.log(nested.flat());
console.log(nested.flat(2));
console.log(nested.flat(Infinity));
console.log([1, , 3, [4, , 6]].flat());

const sentences = ["hello world", "flat map"];
console.log(sentences.map((s) => s.split(" ")));
console.log(sentences.flatMap((s) => s.split(" ")));

// map + drop in one pass
const raw = ["4", "x", "15", ""];
console.log(raw.flatMap((s) => {
  const n = Number.parseInt(s, 10);
  return Number.isNaN(n) ? [] : [n];
}));

// flatMap flattens only one level
console.log([1, 2].flatMap((n) => [[n, n * 10]]));`,
      expectedOutput: `[ 1, 2, 3, 4, [ 5, [ 6 ] ] ]
[ 1, 2, 3, 4, 5, [ 6 ] ]
[ 1, 2, 3, 4, 5, 6 ]
[ 1, 3, 4, 6 ]
[ [ 'hello', 'world' ], [ 'flat', 'map' ] ]
[ 'hello', 'world', 'flat', 'map' ]
[ 4, 15 ]
[ [ 1, 10 ], [ 2, 20 ] ]`,
      explanation: "`flat()` removes one level of nesting per depth step, and `Infinity` flattens completely. Holes disappear during flattening. `flatMap` turns `map` (which would give an array of arrays) into a flat list of words. Returning `[]` drops an element and `[n]` keeps it, combining filter and map in one pass. The final line shows that only one level is flattened.",
    },
    {
      id: "ssf-table",
      title: "Real-world: sortable, paginated table data",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const products = [
  { name: "Desk", price: 250, tags: ["office", "wood"] },
  { name: "chair", price: 120, tags: ["office"] },
  { name: "Lamp", price: 40, tags: ["light", "office"] },
  { name: "Rug", price: 120, tags: ["home"] },
  { name: "Shelf", price: 90, tags: ["wood", "home"] },
];

const collator = new Intl.Collator("en", { sensitivity: "base" });
const comparators = {
  name: (a, b) => collator.compare(a.name, b.name),
  price: (a, b) => a.price - b.price,
};

function getPage(rows, { sortBy, direction = "asc", page = 0, pageSize = 2 }) {
  const sign = direction === "asc" ? 1 : -1;
  const sorted = rows.toSorted((a, b) => sign * comparators[sortBy](a, b));
  return sorted.slice(page * pageSize, (page + 1) * pageSize).map((r) => r.name);
}

console.log(getPage(products, { sortBy: "price" }));
console.log(getPage(products, { sortBy: "price", page: 1 }));
console.log(getPage(products, { sortBy: "name", direction: "desc", page: 2 }));
console.log(products[0].name); // original order untouched

const tagCloud = [...new Set(products.flatMap((p) => p.tags))].sort();
console.log(tagCloud);`,
      expectedOutput: `[ 'Lamp', 'Shelf' ]
[ 'chair', 'Rug' ]
[ 'chair' ]
Desk
[ 'home', 'light', 'office', 'wood' ]`,
      explanation: "A comparator map makes columns pluggable, and multiplying by `sign` reverses direction without a second comparator. `toSorted` (ES2023) sorts a copy so the source data stays in its original order; `slice` cuts out one page. Because sort is stable, `chair` and `Rug` (both 120) keep their input order. A case-insensitive collator orders `chair` correctly among capitalised names. `flatMap` collects every tag, a `Set` removes duplicates, and a default sort is fine for lowercase ASCII tags.",
    },
  ],

  internals: `### sort in V8: TimSort

Since V8 7.0 (Chrome 70, Node.js 11), \`Array.prototype.sort\` is implemented in **Torque** using **TimSort**, a hybrid of merge sort and binary insertion sort. It finds existing ordered *runs* in the data, extends short runs with insertion sort, and merges runs. Consequences:

- **Stable**, as required by the specification since ES2019. (Before that, V8 used an unstable QuickSort for arrays longer than 10 elements, so older code could see equal elements reordered.)
- **O(n log n)** worst case, and close to **O(n)** for already-sorted or nearly sorted input.
- The comparator is called roughly \`n log n\` times, so keep it cheap: precompute expensive keys (*decorate-sort-undecorate*) when sorting large arrays by derived values.

Before sorting, V8 copies the elements into a temporary list, moving \`undefined\` values and holes out of the comparison. After sorting, it writes back: sorted values, then \`undefined\`s, then holes (deleted properties). An inconsistent comparator cannot crash the engine, but the specification says the resulting order is *implementation-defined*.

### splice and element shifting

Removing or inserting near the **start** of a large array shifts every following element: \`splice(0, 1)\` and \`shift()\` are O(n). V8 has an optimisation ("left-trimming") that can move the start of the backing store for \`shift\` instead of copying, but it does not apply in all cases. Queues with heavy front removal should use an index pointer or a dedicated queue structure.

### flat

\`flat\` is specified with a recursive helper, \`FlattenIntoArray\`, that checks \`IsArray\` on each element (so array-likes are *not* flattened) and skips holes. \`flatMap\` uses the same helper with depth 1 and a mapper, avoiding the intermediate array that \`map(...).flat()\` would create.`,

  mistakes: [
    {
      title: "Sorting numbers without a comparator",
      explanation: "The default comparison is by string, so `[5, 25, 100].sort()` gives `[ 100, 25, 5 ]`.",
      wrong: { language: "javascript", code: `scores.sort();` },
      right: { language: "javascript", code: `scores.sort((a, b) => a - b);` },
    },
    {
      title: "Returning a boolean from a comparator",
      explanation: "Comparators must return negative, zero or positive numbers. `a > b` only returns `true`/`false` (1/0), which breaks the ordering.",
      wrong: { language: "javascript", code: `users.sort((a, b) => a.age > b.age);` },
      right: { language: "javascript", code: `users.sort((a, b) => a.age - b.age);` },
    },
    {
      title: "Sorting shared or state arrays in place",
      explanation: "`sort` mutates and returns the **same** array. In React, `state.items.sort(...)` mutates state, so the component may not re-render and other consumers see the new order. Sort a copy.",
      wrong: { language: "javascript", code: `const sorted = props.items.sort(byName); // mutates props!` },
      right: { language: "javascript", code: `const sorted = props.items.toSorted(byName);\n// or: [...props.items].sort(byName)` },
    },
    {
      title: "Expecting splice to return the updated array",
      explanation: "`splice` returns the **removed** elements. Assigning its result to the list variable replaces your data with the removed items.",
      wrong: { language: "javascript", code: `list = list.splice(index, 1); // list is now [removedItem]` },
      right: { language: "javascript", code: `list.splice(index, 1);          // in place\n// or immutable: list = list.toSpliced(index, 1);` },
    },
    {
      title: "Splicing while iterating forwards",
      explanation: "Removing elements inside a forward loop shifts later elements left, so the loop skips the element after each removal. Iterate backwards, or use `filter`.",
      wrong: { language: "javascript", code: `for (let i = 0; i < arr.length; i++) {\n  if (arr[i] < 0) arr.splice(i, 1); // skips the next element\n}` },
      right: { language: "javascript", code: `for (let i = arr.length - 1; i >= 0; i--) {\n  if (arr[i] < 0) arr.splice(i, 1);\n}\n// or: arr = arr.filter((x) => x >= 0);` },
    },
  ],

  bestPractices: [
    "Always pass a comparator to `sort` unless you are sorting plain ASCII strings.",
    "Use `localeCompare` or a reused `Intl.Collator` for user-visible text; enable `numeric: true` for natural sort.",
    "Combine tie-breakers with `||` in a single comparator; rely on stability rather than multiple passes when possible.",
    "Treat `sort`, `splice` and `reverse` as mutating: use `toSorted`, `toSpliced` and `toReversed` on shared data or state.",
    "Use `slice` for pagination and shallow copies; it clamps out-of-range indices safely.",
    "Prefer `flatMap` to `map(...).flat()` and to filter-then-map pairs when the mapping can drop items.",
    "Avoid `flat(Infinity)` on untrusted or deeply nested input; know the shape of your data.",
  ],

  interview: [
    {
      question: "What is the difference between slice and splice?",
      answer: "`slice(start, end)` returns a shallow copy of a range and never modifies the array. `splice(start, deleteCount, ...items)` modifies the array in place (removing and/or inserting) and returns an array of the removed elements.",
      level: "beginner",
    },
    {
      question: "Why does `[1, 10, 2].sort()` return `[1, 10, 2]`?",
      answer: "With no comparator, `sort` converts elements to strings and compares UTF-16 code unit sequences. `\"10\"` comes before `\"2\"` because `\"1\" < \"2\"`. Pass `(a, b) => a - b` for numeric order.",
      level: "beginner",
    },
    {
      question: "Is Array.prototype.sort stable? Why does it matter?",
      answer: "Yes, since ES2019 the specification requires stability, and all major engines comply (V8 switched to TimSort in 2018). Stability means equal elements keep their relative order, so sorting a table by department after it was sorted by name keeps names ordered within each department, and UI lists do not jitter when re-sorted.",
      level: "intermediate",
    },
    {
      question: "How would you sort 100,000 records by an expensive computed key?",
      answer: "Precompute the key once per record (decorate), sort the decorated pairs by key, then strip the key (undecorate): `rows.map((r) => [key(r), r]).sort((a, b) => a[0] - b[0]).map(([, r]) => r)`. The comparator runs about n log n times (~1.7 million here), so computing the key inside it would multiply the cost.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ssf-sort-users",
      title: "Sort users by multiple keys",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `sortUsers(users)` that returns a **new** array of users sorted by `lastName` (case-insensitive, A→Z), then by `age` descending for equal last names. Do not mutate the input.",
      requirements: ["Return a new array", "Primary key: lastName ascending, case-insensitive", "Secondary key: age descending"],
      input: `sortUsers([{ lastName: "smith", age: 30 }, { lastName: "Adams", age: 20 }, { lastName: "Smith", age: 40 }])`,
      expectedOutput: "[ { lastName: 'Adams', age: 20 }, { lastName: 'Smith', age: 40 }, { lastName: 'smith', age: 30 } ]",
      starter: `function sortUsers(users) {
  return users.sort();
}
`,
      hints: [
        "Copy first: `[...users]` or use `toSorted`.",
        "`a.lastName.localeCompare(b.lastName, \"en\", { sensitivity: \"base\" })` ignores case.",
        "Chain the age rule with `||`: `... || b.age - a.age`.",
      ],
      tests: [
        {
          description: "sorts by last name then age desc",
          call: `sortUsers([{ lastName: "smith", age: 30 }, { lastName: "Adams", age: 20 }, { lastName: "Smith", age: 40 }])`,
          expected: [{ lastName: "Adams", age: 20 }, { lastName: "Smith", age: 40 }, { lastName: "smith", age: 30 }],
        },
        { description: "empty array", call: "sortUsers([])", expected: [] },
        {
          description: "case-insensitive ordering",
          call: `sortUsers([{ lastName: "baker", age: 1 }, { lastName: "Allen", age: 1 }]).map((u) => u.lastName)`,
          expected: ["Allen", "baker"],
        },
        {
          description: "does not mutate input",
          call: `(() => { const u = [{ lastName: "b", age: 1 }, { lastName: "a", age: 1 }]; sortUsers(u); return u[0].lastName; })()`,
          expected: "b",
          hidden: true,
        },
      ],
      solution: `function sortUsers(users) {
  return users.toSorted(
    (a, b) =>
      a.lastName.localeCompare(b.lastName, "en", { sensitivity: "base" }) ||
      b.age - a.age,
  );
}`,
      explanation: "`toSorted` sorts a copy. `sensitivity: \"base\"` makes `\"smith\"` and `\"Smith\"` compare equal (0), so the `||` falls through to the age rule, which sorts descending by subtracting `a` from `b`.",
    },
    {
      kind: "code",
      id: "ssf-move",
      title: "Move an item within a list",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `moveItem(array, from, to)` that returns a **new** array with the element at index `from` moved to index `to` (as in drag-and-drop reordering). Negative indices count from the end. If `from` is out of range, return a copy unchanged.",
      requirements: ["Do not mutate the input", "Support negative indices", "Out-of-range `from` returns an unchanged copy"],
      input: `moveItem(["a", "b", "c", "d"], 0, 2)`,
      expectedOutput: "[ 'b', 'c', 'a', 'd' ]",
      starter: `function moveItem(array, from, to) {
  return array;
}
`,
      hints: [
        "Work on a copy: `const copy = array.slice();`.",
        "Normalise negative indices: `if (from < 0) from += array.length;`.",
        "`const [item] = copy.splice(from, 1);` then `copy.splice(to, 0, item);`.",
      ],
      tests: [
        { description: "move forward", call: `moveItem(["a", "b", "c", "d"], 0, 2)`, expected: ["b", "c", "a", "d"] },
        { description: "move backward", call: `moveItem(["a", "b", "c", "d"], 3, 1)`, expected: ["a", "d", "b", "c"] },
        { description: "negative indices", call: `moveItem([1, 2, 3], -1, 0)`, expected: [3, 1, 2] },
        { description: "out of range from", call: `moveItem([1, 2], 5, 0)`, expected: [1, 2], hidden: true },
        { description: "input not mutated", call: `(() => { const a = [1, 2, 3]; moveItem(a, 0, 2); return a; })()`, expected: [1, 2, 3], hidden: true },
      ],
      solution: `function moveItem(array, from, to) {
  const copy = array.slice();
  if (from < 0) from += copy.length;
  if (to < 0) to += copy.length;
  if (from < 0 || from >= copy.length) return copy;
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}`,
      explanation: "`slice()` makes a shallow copy so `splice` can be used freely. The first `splice` removes the item and returns it in an array, which destructuring unpacks; the second inserts it with a delete count of 0. Because the removal happens first, indices after `from` shift left, which is exactly the behaviour drag-and-drop libraries expect.",
    },
    {
      kind: "code",
      id: "ssf-flatten",
      title: "Implement flat(depth)",
      difficulty: "hard",
      language: "javascript",
      prompt: "Implement `flatten(array, depth = 1)` without using `flat` or `flatMap`. It must behave like `Array.prototype.flat`: flatten nested arrays up to `depth` levels, treat `Infinity` as unlimited, and **skip holes** at every level it flattens.",
      requirements: ["Do not use flat or flatMap", "Respect depth (default 1)", "Skip holes", "Return a new array"],
      input: "flatten([1, [2, [3, [4]]]], 2)",
      expectedOutput: "[ 1, 2, 3, [ 4 ] ]",
      starter: `function flatten(array, depth = 1) {
  return array.slice();
}
`,
      hints: [
        "Write a recursive helper `walk(source, d)` that pushes into a shared result array.",
        "For each index `k`, skip it if `!(k in source)`.",
        "If the element is an array and `d > 0`, recurse with `d - 1`; otherwise push it.",
      ],
      tests: [
        { description: "default depth 1", call: "flatten([1, [2, [3]]])", expected: [1, 2, [3]] },
        { description: "depth 2", call: "flatten([1, [2, [3, [4]]]], 2)", expected: [1, 2, 3, [4]] },
        { description: "Infinity", call: "flatten([[[[1]]], [2]], Infinity)", expected: [1, 2] },
        { description: "depth 0 returns a copy", call: "flatten([1, [2]], 0)", expected: [1, [2]], hidden: true },
        { description: "skips holes", call: "flatten([1, , [2, , 3]])", expected: [1, 2, 3], hidden: true },
      ],
      solution: `function flatten(array, depth = 1) {
  const result = [];
  const walk = (source, d) => {
    for (let k = 0; k < source.length; k++) {
      if (!(k in source)) continue;
      const value = source[k];
      if (Array.isArray(value) && d > 0) walk(value, d - 1);
      else result.push(value);
    }
  };
  walk(array, depth);
  return result;
}`,
      explanation: "The helper mirrors the spec's `FlattenIntoArray`: iterate indices, skip missing ones, recurse into arrays while depth remains, and push everything else. `Infinity - 1` is still `Infinity`, so unlimited depth needs no special case. Using `Array.isArray` means array-like objects are not flattened, matching the built-in.",
    },
  ],

  quiz: [
    {
      id: "ssf-q-default-sort",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this log?",
      code: { language: "javascript", code: `console.log([3, 20, 100].sort());` },
      options: ["[ 3, 20, 100 ]", "[ 100, 20, 3 ]", "[ 3, 100, 20 ]", "[ 100, 3, 20 ]"],
      answer: 1,
      explanation: "Compared as strings: `\"100\" < \"20\" < \"3\"` because the first characters are `1`, `2`, `3`.",
    },
    {
      id: "ssf-q-splice-return",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `const a = [1, 2, 3, 4];\nconst r = a.splice(1, 2, "x");\nconsole.log(r, a);` },
      options: ["[ 2, 3 ] [ 1, 'x', 4 ]", "[ 1, 'x', 4 ] [ 1, 'x', 4 ]", "[ 'x' ] [ 1, 2, 3, 4 ]", "[ 2 ] [ 1, 'x', 3, 4 ]"],
      answer: 0,
      explanation: "`splice(1, 2, \"x\")` removes two elements starting at index 1 (`2` and `3`), inserts `\"x\"`, and returns the removed elements.",
    },
    {
      id: "ssf-q-mutates",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which methods modify the original array? (Select all that apply)",
      options: ["slice", "splice", "sort", "flat", "flatMap", "reverse"],
      answers: [1, 2, 5],
      explanation: "`splice`, `sort` and `reverse` mutate in place. `slice`, `flat` and `flatMap` return new arrays.",
    },
    {
      id: "ssf-q-stable",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In modern JavaScript engines, `Array.prototype.sort` is guaranteed to keep elements that compare equal in their original relative order.",
      answer: true,
      explanation: "ES2019 made stability a requirement. V8 implements it with TimSort.",
    },
    {
      id: "ssf-q-comparator-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This comparator sometimes produces an incorrect order. What is the fix?",
      code: { language: "javascript", code: `items.sort((a, b) => a.price > b.price);` },
      options: [
        "Use `>=` instead of `>`",
        "Return a number: `(a, b) => a.price - b.price`",
        "Call `items.reverse()` afterwards",
        "Use `sort` with no arguments",
      ],
      answer: 1,
      explanation: "Comparators must return a negative, zero or positive number. A boolean never returns a negative value, so the engine cannot tell that `a` should come before `b`.",
    },
    {
      id: "ssf-q-flatmap",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this return?",
      code: { language: "javascript", code: `[1, 2, 3].flatMap((n) => (n % 2 ? [n, n] : []));` },
      options: ["[ 1, 1, 3, 3 ]", "[ [ 1, 1 ], [], [ 3, 3 ] ]", "[ 1, 3 ]", "[ 1, 1, 2, 3, 3 ]"],
      answer: 0,
      explanation: "Odd numbers map to two copies, even numbers to an empty array that disappears when flattened one level.",
    },
    {
      id: "ssf-q-slice-negative",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the call that returns the **last three** elements without mutating: `arr.slice(___)`",
      accepted: ["-3"],
      explanation: "A negative start counts from the end: `arr.slice(-3)`.",
    },
  ],

  recap: [
    "`slice(start, end)` copies a half-open range; negative indices count from the end; never mutates.",
    "`splice(start, deleteCount, ...items)` removes/inserts in place and returns the removed elements.",
    "Default `sort` compares strings: always pass a numeric or locale-aware comparator.",
    "Comparators return negative/zero/positive numbers; chain tie-breakers with `||`.",
    "Sort is stable since ES2019 (TimSort in V8).",
    "`flat(depth)` flattens and removes holes; `flatMap` maps then flattens one level and can drop items by returning `[]`.",
    "Use `toSorted`/`toSpliced` when the array must not change.",
  ],

  flashcards: [
    { id: "ssf-fc-slice-splice", kind: "concept", front: "slice vs splice", back: "`slice` copies a range (pure). `splice` edits in place and returns removed elements." },
    { id: "ssf-fc-numeric", kind: "syntax", front: "Sort numbers ascending", back: "`arr.sort((a, b) => a - b)` (or `toSorted` for a copy)." },
    { id: "ssf-fc-comparator", kind: "definition", front: "What must a sort comparator return?", back: "Negative if `a` goes first, positive if `b` goes first, `0` to keep their relative order." },
    { id: "ssf-fc-natural", kind: "syntax", front: "Natural sort of `file2`, `file10`", back: "`files.sort(new Intl.Collator(undefined, { numeric: true }).compare)`" },
    { id: "ssf-fc-flatmap", kind: "concept", front: "How do you filter and map in one pass?", back: "`arr.flatMap((x) => (keep(x) ? [transform(x)] : []))`" },
    { id: "ssf-fc-loop-splice", kind: "mistake", front: "Why do elements get skipped when splicing inside a forward loop?", back: "Each removal shifts later elements left. Loop backwards or use `filter`." },
  ],

  references: [
    { label: "MDN: Array.prototype.slice()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/slice" },
    { label: "MDN: Array.prototype.splice()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/splice" },
    { label: "MDN: Array.prototype.sort()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort" },
    { label: "MDN: Array.prototype.flat()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/flat" },
    { label: "MDN: Array.prototype.flatMap()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/flatMap" },
    { label: "V8 blog: Getting things sorted in V8", url: "https://v8.dev/blog/array-sort" },
  ],
};

export default sliceSpliceSortFlat;
