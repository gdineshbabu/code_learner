import type { Lesson } from "@/types/content";

const arraysTuplesAndObjects: Lesson = {
  slug: "arrays-tuples-and-objects",
  title: "Arrays, Tuples and Object Types",
  level: "beginner",
  minutes: 35,
  summary: "Type collections and records: arrays, readonly arrays, tuples, object types with optional and readonly properties, index signatures and excess property checks.",
  objectives: [
    "Type arrays with `T[]` and `Array<T>`, and protect them with `readonly`",
    "Model fixed-length, positional data with tuples (optional, rest, named and readonly elements)",
    "Describe objects with optional, readonly and index-signature properties",
    "Explain excess property checking and when it applies",
  ],
  keyConcepts: ["T[] / Array<T>", "ReadonlyArray", "Tuple types", "Named and rest tuple elements", "Optional properties", "readonly modifier", "Index signatures", "Excess property checks"],

  what: `Most data in real programs is grouped: lists of orders, pairs of coordinates, configuration objects, lookup tables. TypeScript has a type for each shape:

- **Array types** (\`string[]\` or \`Array<string>\`) describe lists of any length whose elements share one type.
- **Tuple types** (\`[string, number]\`) describe arrays of a **known length** where each position has its own type, like the \`[value, setValue]\` pair returned by React's \`useState\`.
- **Object types** (\`{ id: number; name?: string }\`) describe the properties an object has, which are optional, and which are read-only.
- **Index signatures** (\`{ [key: string]: number }\`) describe objects used as dictionaries whose keys are not known in advance.`,

  why: `Collections are where many runtime bugs live: reading position \`[2]\` of a pair, pushing the wrong kind of item into a list, mutating an array that another component also holds, misspelling a configuration key. Precise collection types catch these mistakes at compile time.

\`readonly\` types matter in production because shared mutable data is a major source of bugs, especially in UI state (React requires immutable updates) and in caches shared between requests. Excess property checks catch typos in object literals (\`{ colour: "red" }\` instead of \`color\`) that would otherwise be silently ignored.`,

  how: `At runtime arrays, tuples and objects are just JavaScript arrays and objects; every distinction here exists only in the checker.

- An **array type** \`T[]\` says "every element is a \`T\`"; indexing returns \`T\` (or \`T | undefined\` with \`noUncheckedIndexedAccess\`).
- A **tuple type** is an array type with a fixed \`length\` literal and a type per index. \`[string, number]\` has \`length: 2\`, and index \`0\` is \`string\`.
- An **object type** lists property names with types. Assignability is structural: a value may have *more* properties than required (see *Introduction to TypeScript*).
- **\`readonly\`** removes mutating members from the type (\`push\`, \`splice\`, assignment to properties). It is a compile-time view: the underlying object is still mutable via other references, and nothing is frozen at runtime.
- **Excess property checking** is a special rule for *fresh* object literals: when a literal is assigned directly to a typed target, unknown properties are errors, because they are almost always typos.`,

  subtopics: [
    {
      title: "Arrays and readonly arrays",
      body: `\`number[]\` and \`Array<number>\` are identical; use the short form for simple element types and \`Array<…>\` when the element type is complex (\`Array<string | number>\` reads better than \`(string | number)[]\`).

\`readonly number[]\` (or \`ReadonlyArray<number>\`) has no \`push\`, \`pop\`, \`sort\` or index assignment. Accept \`readonly\` arrays in function parameters to promise callers you will not mutate their data; a mutable array is assignable to a readonly one, but not the other way round. Non-mutating methods (\`map\`, \`filter\`, \`toSorted\`) remain available.`,
      code: {
        language: "typescript",
        code: `function average(values: readonly number[]): number {
  // values.push(1);  // error TS2339: Property 'push' does not exist on type 'readonly number[]'.
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

const scores: number[] = [80, 90];
average(scores); // OK: mutable -> readonly is allowed`,
      },
    },
    {
      title: "Tuples: optional, rest, named and readonly elements",
      body: `Tuples describe positional data:

- \`[string, number]\`: exactly two elements.
- **Optional** elements: \`[number, number, number?]\` has length \`2 | 3\`.
- **Rest** elements: \`[string, ...number[]]\` is a string followed by any number of numbers (rest can also be in the middle since TypeScript 4.2).
- **Named** elements (TypeScript 4.0+): \`[lat: number, lng: number]\` improves editor hints and documentation; names do not change compatibility.
- **readonly** tuples: \`readonly [number, number]\`, also produced by \`as const\`.

Use tuples for short, positional values (coordinates, \`[key, value]\` entries, hook return values). For more than two or three elements, an object with named properties is clearer.`,
      code: {
        language: "typescript",
        code: `type Point3 = [x: number, y: number, z?: number];
type LogLine = [level: string, ...parts: unknown[]];
type Range = readonly [start: number, end: number];

const p: Point3 = [1, 2];
const line: LogLine = ["info", "user", 42];
const r: Range = [0, 10];
// r[0] = 5; // error TS2540: Cannot assign to '0' because it is a read-only property.`,
      },
    },
    {
      title: "Object types: optional and readonly properties",
      body: `An object type lists properties separated by \`;\` or \`,\`. A \`?\` after the name makes a property **optional**: it may be absent, and reading it gives \`T | undefined\`. \`readonly\` forbids reassigning the property through this type.

With \`exactOptionalPropertyTypes\` (not part of \`strict\`), \`name?: string\` means "absent or a string" and explicitly assigning \`undefined\` becomes an error, which matters when code distinguishes \`"name" in obj\` from \`obj.name === undefined\`.

\`readonly\` is **shallow**: \`readonly address: Address\` stops replacing the address object but not changing \`address.city\`.`,
      code: {
        language: "typescript",
        code: `type Account = {
  readonly id: string;
  email: string;
  nickname?: string;          // string | undefined when read
  readonly tags: readonly string[];
};

const acc: Account = { id: "a1", email: "ada@example.com", tags: ["admin"] };
acc.email = "new@example.com"; // OK
// acc.id = "a2";               // error TS2540: Cannot assign to 'id' because it is a read-only property.`,
      },
    },
    {
      title: "Index signatures and Record",
      body: `When keys are not known in advance, use an **index signature**: \`{ [sku: string]: number }\`. The name \`sku\` is documentation only. Key types may be \`string\`, \`number\`, \`symbol\`, template literal patterns, or unions of these. The utility type \`Record<string, number>\` is an equivalent shorthand.

Two cautions:

- Reading \`stock["anything"]\` is typed as \`number\`, even if the key does not exist. Enable \`noUncheckedIndexedAccess\` to get \`number | undefined\` instead (strongly recommended).
- Plain objects inherit from \`Object.prototype\`, so keys like \`"constructor"\` can surprise you. For arbitrary user-supplied keys, prefer a \`Map<string, number>\`.`,
      code: {
        language: "typescript",
        code: `interface Inventory {
  [sku: string]: number;
}
const stock: Inventory = { "KB-1": 4, "MS-2": 0 };
const kb = stock["KB-1"];   // number (number | undefined with noUncheckedIndexedAccess)`,
      },
    },
    {
      title: "Excess property checks",
      body: `Structural typing normally allows extra properties. But when you write an **object literal directly** where a type is expected, TypeScript reports properties the target does not declare:

\`\`\`text
error TS2353: Object literal may only specify known properties, and 'colour' does not exist in type 'Options'.
\`\`\`

The check applies only to *fresh* literals. Assigning the literal to a variable first and passing the variable skips it, because the object may legitimately be used elsewhere with its extra properties. If a type really should accept extra keys, say so with an index signature.`,
      code: {
        language: "typescript",
        code: `interface Options { color?: string; width?: number }
function draw(opts: Options) {}

draw({ colour: "red", width: 2 });  // error TS2353 (typo caught)
const o = { colour: "red", width: 2 };
draw(o);                            // no error: not a fresh literal, typo silently ignored`,
      },
    },
  ],

  syntax: {
    body: "Collection and object type syntax side by side.",
    code: {
      language: "typescript",
      code: `let ids: number[];                         // array
let names: Array<string>;                  // same thing, generic form
let frozen: readonly string[];             // readonly array
let pair: [string, number];                // tuple
let rgb: readonly [r: number, g: number, b: number]; // named readonly tuple
let args: [command: string, ...flags: string[]];      // rest element

let user: { readonly id: number; name: string; age?: number };
let scores: { [player: string]: number };  // index signature
let lookup: Record<string, boolean>;       // equivalent utility type`,
    },
  },

  examples: [
    {
      id: "tuple-runtime",
      title: "Tuples are plain arrays at runtime",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `type Entry = [name: string, score: number];

const entries: Entry[] = [
  ["ada", 91],
  ["linus", 78],
  ["grace", 85],
];

for (const [name, score] of entries) {
  console.log(name.padEnd(6) + score);
}

const best = entries.reduce((a, b) => (b[1] > a[1] ? b : a));
console.log(best);
console.log(Array.isArray(best), best.length);`,
      expectedOutput: `ada   91
linus 78
grace 85
[ 'ada', 91 ]
true 2`,
      explanation: "Destructuring a tuple gives each variable its positional type (`name: string`, `score: number`). At runtime the tuple is an ordinary two-element array; only the checker knows that index 1 is a number.",
    },
    {
      id: "readonly-is-compile-time",
      title: "readonly is a compile-time view, not a freeze",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `const settings: number[] = [1, 2, 3];
const view: readonly number[] = settings;   // same array, read-only view

// view.push(4); // error TS2339: Property 'push' does not exist on type 'readonly number[]'.
settings.push(4);                            // mutate through the mutable reference
console.log(view);

// Non-mutating methods are fine on readonly arrays:
console.log(view.map((n) => n * 10));
console.log(view.toSorted((a, b) => b - a));

// For a real runtime guarantee, freeze it:
const frozen = Object.freeze([1, 2, 3]);     // typed as readonly number[]
try {
  (frozen as number[]).push(4);
} catch (err) {
  console.log((err as Error).constructor.name);
}`,
      expectedOutput: `[ 1, 2, 3, 4 ]
[ 10, 20, 30, 40 ]
[ 4, 3, 2, 1 ]
TypeError`,
      explanation: "`readonly` only removes mutating members from the *type*. Another reference can still mutate the same array, and the readonly view sees the change. `Object.freeze` gives a runtime guarantee (and TypeScript types its result as readonly). `toSorted` (ES2023) returns a new sorted array instead of sorting in place.",
    },
    {
      id: "optional-props",
      title: "Optional properties and defaults",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `interface ButtonProps {
  label: string;
  variant?: "primary" | "secondary";
  disabled?: boolean;
}

function renderButton(props: ButtonProps): string {
  const { label, variant = "primary", disabled = false } = props;
  return "<button class=\\"" + variant + "\\"" + (disabled ? " disabled" : "") + ">" + label + "</button>";
}

console.log(renderButton({ label: "Save" }));
console.log(renderButton({ label: "Cancel", variant: "secondary", disabled: true }));
console.log("variant" in { label: "x" });`,
      expectedOutput: `<button class="primary">Save</button>
<button class="secondary" disabled>Cancel</button>
false`,
      explanation: "Optional properties are typed `T | undefined` when read, so destructuring defaults are a natural fit. At runtime an omitted optional property simply does not exist on the object, which `in` reveals.",
    },
    {
      id: "index-signature-counts",
      title: "Index signatures vs Map for dynamic keys",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `function countWords(text: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const word of text.toLowerCase().split(/\\W+/).filter(Boolean)) {
    counts[word] = (counts[word] ?? 0) + 1; // typed as number... but is it?
  }
  return counts;
}

function countWordsMap(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const word of text.toLowerCase().split(/\\W+/).filter(Boolean)) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return counts;
}

const text = "the cat saw the constructor";
const plain = countWords(text);
console.log(plain.the, typeof plain.constructor);
console.log(countWordsMap(text));`,
      expectedOutput: `2 string
Map(4) { 'the' => 2, 'cat' => 1, 'saw' => 1, 'constructor' => 1 }`,
      explanation: "`Record<string, number>` claims every key maps to a number, but for the word `\"constructor\"` the lookup `counts[word]` finds the *inherited* `Object` function, so `?? 0` never kicks in and the function is coerced into a string: the count becomes `\"function Object() { [native code] }1\"`. The type system could not see this because index signatures know nothing about the prototype. A `Map` has no inherited keys and counts correctly. For user-controlled keys use `Map` (or `Object.create(null)`), and enable `noUncheckedIndexedAccess` for honest lookup types.",
    },
    {
      id: "csv-rows",
      title: "Real-world: typed CSV rows with tuples and readonly records",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `type Row = readonly [sku: string, name: string, qty: number];

interface Product {
  readonly sku: string;
  readonly name: string;
  readonly qty: number;
}

function parseRow(line: string): Row {
  const [sku, name, qty] = line.split(",");
  const n = Number(qty);
  if (!sku || !name || !Number.isInteger(n)) throw new Error("Bad row: " + line);
  return [sku, name, n] as const;
}

function toProduct([sku, name, qty]: Row): Product {
  return { sku, name, qty };
}

const csv = "KB-1,Keyboard,4\\nMS-2,Mouse,0\\nXX,,abc";
const products: Product[] = [];
for (const line of csv.split("\\n")) {
  try {
    products.push(toProduct(parseRow(line)));
  } catch (err) {
    console.log((err as Error).message);
  }
}
console.log(products);`,
      expectedOutput: `Bad row: XX,,abc
[ { sku: 'KB-1', name: 'Keyboard', qty: 4 }, { sku: 'MS-2', name: 'Mouse', qty: 0 } ]`,
      explanation: "A readonly tuple is a good fit for a parsed row (positional, fixed length), and destructuring it in a parameter list keeps the names. The data is converted into a readonly object type for the rest of the application, where named properties are clearer than positions.",
    },
  ],

  internals: `### Tuples are object types with numeric keys

Internally a tuple type is a special generic *type reference* to a tuple target that records each element's flags (required, optional, rest, variadic) and optional labels. It has numeric-literal properties \`"0"\`, \`"1"\`, … and a \`length\` property whose type is a literal (\`2\`) or a union of literals (\`2 | 3\`) when elements are optional. That is why \`[string, number]\` is assignable to \`(string | number)[]\` but not the reverse: an array's \`length\` is \`number\`, not \`2\`.

### readonly arrays

\`readonly T[]\` is sugar for the \`ReadonlyArray<T>\` interface in \`lib.es5.d.ts\`, which simply declares no mutating methods and a \`readonly [n: number]: T\` index signature. Mutable \`Array<T>\` structurally contains everything \`ReadonlyArray<T>\` has, so it is assignable to it.

### Freshness

Object literal expressions get a *fresh* flag in the checker. When a fresh type is assigned, \`hasExcessProperties\` compares its properties against the target; as soon as the value is widened into a variable's declared type, freshness is lost. This is a deliberate heuristic for catching typos, not a rule of the structural type system.`,

  mistakes: [
    {
      title: "Using an array type where a tuple was meant",
      explanation: "`(string | number)[]` allows any length and any mix, so index 0 could be a number. Use a tuple when positions have specific meanings.",
      wrong: { language: "typescript", code: `function toEntry(name: string, age: number): (string | number)[] {\n  return [name, age];\n}\nconst [n] = toEntry(\"Ada\", 36);\nn.toUpperCase(); // error: n is string | number` },
      right: { language: "typescript", code: `function toEntry(name: string, age: number): [string, number] {\n  return [name, age];\n}\nconst [n] = toEntry(\"Ada\", 36);\nn.toUpperCase(); // OK: n is string` },
    },
    {
      title: "Expecting readonly to deep-freeze",
      explanation: "`readonly` is shallow and compile-time only. Nested objects stay mutable, and other references can mutate the same data.",
      wrong: { language: "typescript", code: `type Cfg = { readonly db: { host: string } };\ndeclare const cfg: Cfg;\ncfg.db.host = \"evil\"; // allowed: readonly is shallow` },
      right: { language: "typescript", code: `type Cfg = { readonly db: { readonly host: string } };\n// or use Readonly<> recursively / Object.freeze at runtime` },
    },
    {
      title: "Trusting index signature lookups",
      explanation: "Without `noUncheckedIndexedAccess`, `prices[key]` is typed `number` even when the key is missing, so `prices[key].toFixed(2)` compiles and crashes.",
      wrong: { language: "typescript", code: `const prices: Record<string, number> = { apple: 1 };\nprices[\"pear\"].toFixed(2); // compiles, TypeError at runtime` },
      right: { language: "typescript", code: `// tsconfig: \"noUncheckedIndexedAccess\": true\nconst price = prices[\"pear\"]; // number | undefined\nconsole.log(price?.toFixed(2) ?? \"n/a\");` },
    },
    {
      title: "Bypassing excess property checks with a variable or cast",
      explanation: "Moving a literal into a variable or casting with `as Options` silences the typo check, so the misspelled option is ignored at runtime.",
    },
  ],

  bestPractices: [
    "Accept `readonly T[]` in parameters you do not mutate; it documents intent and accepts both mutable and readonly arrays.",
    "Use tuples only for short positional data; prefer objects with named properties beyond two or three elements.",
    "Add labels to tuple elements (`[lat: number, lng: number]`) for better editor hints.",
    "Enable `noUncheckedIndexedAccess` so index-signature and array lookups include `undefined`.",
    "Use `Map` instead of plain objects for dictionaries keyed by untrusted or dynamic strings.",
  ],

  interview: [
    {
      question: "What is the difference between an array type and a tuple type?",
      answer: "An array type `T[]` has any length and every element has the same type. A tuple has a known length (literal `length` type) and each position has its own type, e.g. `[string, number]`. Both are ordinary arrays at runtime.",
      level: "beginner",
    },
    {
      question: "Does `readonly` make data immutable?",
      answer: "No. It is a compile-time restriction on a particular reference, and it is shallow. Other mutable references can change the same object, nested objects are not protected, and nothing is enforced at runtime. Use `Object.freeze` (shallow too) or immutable patterns when runtime guarantees are needed.",
      level: "intermediate",
    },
    {
      question: "When does TypeScript perform excess property checking?",
      answer: "Only when a fresh object literal is assigned or passed directly to a target with a known type. Unknown properties are then reported (TS2353) because they are probably typos. Values assigned through a variable are checked structurally and may have extra properties. An index signature on the target disables the check.",
      level: "intermediate",
    },
    {
      question: "What does `noUncheckedIndexedAccess` do and why enable it?",
      answer: "It adds `| undefined` to the type of index-signature and array element accesses (`arr[i]`, `record[key]`), because those reads may not exist at runtime. It catches out-of-bounds and missing-key bugs at the cost of a few extra checks. It is not part of `strict`, so it must be enabled explicitly.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "min-max",
      title: "Return a [min, max] tuple",
      difficulty: "easy",
      language: "typescript",
      prompt: "Write `minMax(values: readonly number[]): [min: number, max: number] | null` that returns a tuple with the smallest and largest value, or `null` for an empty array. Do not mutate the input.",
      requirements: ["Return a two-element tuple", "Return null for an empty array", "Do not call mutating methods like sort on the input"],
      input: "minMax([3, -1, 8])",
      expectedOutput: "[ -1, 8 ]",
      starter: `function minMax(values: readonly number[]): [min: number, max: number] | null {
  return null;
}
`,
      hints: [
        "Check `values.length === 0` first.",
        "Start `min` and `max` at `values[0]` and loop over the rest.",
        "`Math.min(...values)` also works for moderate sizes.",
      ],
      tests: [
        { description: "mixed values", call: "minMax([3, -1, 8])", expected: [-1, 8] },
        { description: "single value", call: "minMax([5])", expected: [5, 5] },
        { description: "empty array", call: "minMax([])", expected: null },
        { description: "input is not mutated", call: "(() => { const a = [3, 1, 2]; minMax(a); return a; })()", expected: [3, 1, 2], hidden: true },
      ],
      solution: `function minMax(values: readonly number[]): [min: number, max: number] | null {
  if (values.length === 0) return null;
  let min = values[0];
  let max = values[0];
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return [min, max];
}`,
      explanation: "The tuple return type tells callers exactly what positions mean, and destructuring `const [lo, hi] = minMax(xs)!` gives both values the `number` type. The `readonly` parameter guarantees at compile time that the function cannot call `sort` or `push` on the caller's array.",
    },
    {
      kind: "code",
      id: "merge-inventory",
      title: "Merge inventories with index signatures",
      difficulty: "medium",
      language: "typescript",
      prompt: "Write `mergeInventory(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): Record<string, number>` that returns a **new** object where each SKU's quantity is the sum from both inputs. Keys with a total of 0 must be omitted. Do not mutate the inputs.",
      requirements: ["Return a new object", "Sum quantities for keys present in either input", "Omit keys whose total is 0"],
      input: `mergeInventory({ kb: 2, ms: 1 }, { ms: -1, hd: 5 })`,
      expectedOutput: "{ kb: 2, hd: 5 }",
      starter: `function mergeInventory(
  a: Readonly<Record<string, number>>,
  b: Readonly<Record<string, number>>,
): Record<string, number> {
  return {};
}
`,
      hints: [
        "Start with `const result: Record<string, number> = {}`.",
        "Loop over `Object.entries(a)` and then `Object.entries(b)`, adding into `result` with `(result[key] ?? 0) + qty`.",
        "Finally delete keys whose value is 0 (or build a filtered copy).",
      ],
      tests: [
        { description: "sums and drops zeros", call: `mergeInventory({ kb: 2, ms: 1 }, { ms: -1, hd: 5 })`, expected: { kb: 2, hd: 5 } },
        { description: "empty inputs", call: `mergeInventory({}, {})`, expected: {} },
        { description: "same key in both", call: `mergeInventory({ x: 1 }, { x: 2 })`, expected: { x: 3 } },
        { description: "does not mutate inputs", call: `(() => { const a = { x: 1 }; mergeInventory(a, { x: 1 }); return a; })()`, expected: { x: 1 }, hidden: true },
      ],
      solution: `function mergeInventory(
  a: Readonly<Record<string, number>>,
  b: Readonly<Record<string, number>>,
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const source of [a, b]) {
    for (const [sku, qty] of Object.entries(source)) {
      totals[sku] = (totals[sku] ?? 0) + qty;
    }
  }
  const result: Record<string, number> = {};
  for (const [sku, qty] of Object.entries(totals)) {
    if (qty !== 0) result[sku] = qty;
  }
  return result;
}`,
      explanation: "`Readonly<Record<…>>` prevents writing into the inputs at compile time. `Object.entries` on a `Record<string, number>` yields `[string, number][]`, so `qty` is correctly typed. Using `?? 0` treats missing keys as zero.",
    },
    {
      kind: "self-check",
      id: "model-shapes",
      title: "Model a GPS track",
      difficulty: "medium",
      language: "typescript",
      prompt: "Write types for a GPS track: a point is a named tuple of latitude, longitude and an optional elevation; a track has a read-only `id`, a `name`, an optional `description`, a read-only list of points, and free-form `metadata` whose keys are strings and values are strings.",
      requirements: ["Use a named tuple with an optional element", "Use readonly where data must not change", "Use an index signature or Record for metadata"],
      hints: ["`[lat: number, lng: number, ele?: number]`", "Combine `readonly` on the property with a `readonly` array type."],
      checklist: [
        "`TrackPoint` is a tuple with labels and an optional third element",
        "`id` is `readonly`",
        "`points` is `readonly TrackPoint[]` (and the property itself is readonly)",
        "`description` is optional (`?`)",
        "`metadata` is `Record<string, string>` or `{ [key: string]: string }`",
      ],
      solution: `type TrackPoint = readonly [lat: number, lng: number, ele?: number];

interface Track {
  readonly id: string;
  name: string;
  description?: string;
  readonly points: readonly TrackPoint[];
  metadata: Record<string, string>;
}`,
      explanation: "A point is small positional data, ideal for a labelled tuple. The `points` list is protected at two levels: the property cannot be reassigned and the array cannot be mutated through this type.",
    },
  ],

  quiz: [
    {
      id: "q-tuple-length",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the type of `t.length` for `declare const t: [string, number, boolean?]`?",
      options: ["number", "3", "2 | 3", "0 | 1 | 2 | 3"],
      answer: 2,
      explanation: "With one optional element the tuple has either 2 or 3 elements, so `length` is the literal union `2 | 3`.",
    },
    {
      id: "q-readonly-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `const a = [1, 2];\nconst r: readonly number[] = a;\na.push(3);\nconsole.log(r.length);` },
      options: ["2", "3", "TypeError", "It does not compile"],
      answer: 1,
      explanation: "`r` is a read-only *view* of the same array. Mutating through `a` is allowed and visible through `r`. `readonly` has no runtime effect.",
    },
    {
      id: "q-excess",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`interface Opts { host: string; retries?: number }` and `connect({ host: \"db\", retry: 3 })` reports TS2353. Which change silences the error **without** fixing the bug?",
      options: ["Renaming `retry` to `retries`", "`const o = { host: \"db\", retry: 3 }; connect(o);`", "Adding `retries: 3` next to `retry`", "Removing the `retry` property"],
      answer: 1,
      explanation: "Excess property checks apply only to fresh literals. Passing a variable skips the check because `o` structurally satisfies `Opts`, so the misspelled `retry` is silently ignored at runtime and the default retry count is used.",
    },
    {
      id: "q-array-syntax",
      format: "multiple",
      category: "completion",
      difficulty: "easy",
      prompt: "Which declarations describe an array of strings that cannot be mutated through this reference? (Select all that apply)",
      options: ["`readonly string[]`", "`ReadonlyArray<string>`", "`const string[]`", "`Readonly<string[]>`"],
      answers: [0, 1, 3],
      explanation: "`readonly string[]`, `ReadonlyArray<string>` and `Readonly<string[]>` are equivalent. `const string[]` is not valid type syntax.",
    },
    {
      id: "q-optional-read",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Reading an optional property `name?: string` gives a value of type `string | undefined`.",
      answer: true,
      explanation: "An optional property may be missing, so reading it yields `undefined` in that case, and the type reflects it.",
    },
    {
      id: "q-noUnchecked",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which compiler option makes `record[key]` and `array[i]` include `| undefined` in their types?",
      accepted: ["noUncheckedIndexedAccess", "--noUncheckedIndexedAccess"],
      explanation: "`noUncheckedIndexedAccess` is not part of `strict` but is widely recommended for safer lookups.",
    },
  ],

  recap: [
    "`T[]` = `Array<T>`; `readonly T[]` = `ReadonlyArray<T>` removes mutating methods (compile time only, shallow).",
    "Tuples have fixed positions and a literal `length`; they support optional, rest, named and readonly elements.",
    "Object types use `?` for optional and `readonly` for non-reassignable properties.",
    "Index signatures and `Record<K, V>` describe dictionaries; enable `noUncheckedIndexedAccess` for honest lookups.",
    "Excess property checks catch typos in fresh object literals only.",
  ],

  flashcards: [
    { id: "fc-readonly-arr", kind: "syntax", front: "Two ways to write a read-only array of numbers", back: "`readonly number[]` and `ReadonlyArray<number>`" },
    { id: "fc-named-tuple", kind: "syntax", front: "Named tuple with optional third element", back: "`[x: number, y: number, z?: number]`" },
    { id: "fc-excess", kind: "concept", front: "When do excess property checks run?", back: "Only for fresh object literals assigned/passed directly to a typed target." },
    { id: "fc-readonly-shallow", kind: "mistake", front: "Is `readonly` deep?", back: "No. It is shallow and compile-time only; nested objects stay mutable." },
    { id: "fc-index-sig", kind: "definition", front: "What is an index signature?", back: "A type member like `[key: string]: number` that describes properties whose names are not known in advance." },
  ],

  references: [
    { label: "TypeScript Handbook: Object Types", url: "https://www.typescriptlang.org/docs/handbook/2/objects.html" },
    { label: "TypeScript Handbook: Tuple types", url: "https://www.typescriptlang.org/docs/handbook/2/objects.html#tuple-types" },
    { label: "TSConfig reference: noUncheckedIndexedAccess", url: "https://www.typescriptlang.org/tsconfig/#noUncheckedIndexedAccess" },
  ],
};

export default arraysTuplesAndObjects;
