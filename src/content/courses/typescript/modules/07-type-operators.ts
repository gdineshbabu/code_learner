import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: keyof, typeof and indexed access types                           */
/* -------------------------------------------------------------------------- */

const keyofTypeofIndexedAccess: Lesson = {
  slug: "keyof-typeof-and-indexed-access",
  title: "keyof, typeof and Indexed Access Types: Deriving Types from Types and Values",
  level: "advanced",
  minutes: 35,
  summary: "Create types from existing types and values with `keyof`, the `typeof` type query and indexed access (`T[K]`, `T[number]`), keeping a single source of truth.",
  objectives: [
    "Use `keyof` to get the union of a type's keys, including numeric and symbol keys",
    "Distinguish the `typeof` type query from JavaScript's runtime `typeof` operator",
    "Derive union types from `as const` arrays and objects",
    "Look up property and element types with `T[\"key\"]`, `T[K]` and `T[number]`",
  ],
  keyConcepts: ["keyof operator", "typeof type query", "as const", "Indexed access type", "T[number]", "Single source of truth", "keyof typeof"],

  what: `TypeScript has **type operators** that compute new types from existing ones:

- **\`keyof T\`** produces the union of \`T\`'s property names: \`keyof { id: number; name: string }\` is \`"id" | "name"\`.
- **\`typeof value\`** in a *type position* produces the type of a **value** (a variable, a function, an object): \`type Config = typeof config\`.
- **Indexed access** \`T["prop"]\` looks up the type of a property; \`T[number]\` looks up the element type of an array or tuple.

Combined, they let you write data **once** (a constant array of roles, a configuration object, a table of HTTP status codes) and **derive** the types from it, instead of maintaining a value and a matching type by hand.`,

  why: `Duplicated knowledge drifts. If a list of allowed roles exists both as an array (for validation and UI dropdowns) and as a hand-written union type, sooner or later someone adds \`"owner"\` to one and forgets the other. The compiler cannot help because the two are unrelated.

With \`const ROLES = [...] as const\` and \`type Role = (typeof ROLES)[number]\`, the array is the **single source of truth**: the type updates automatically and every \`switch\` or \`Record<Role, ...>\` that is now incomplete becomes a compile error. The same technique types configuration objects, route tables, translation dictionaries, Redux action creators and API response fields (\`User["address"]\`), which is why these operators appear constantly in production codebases and library typings.`,

  how: `These operators are evaluated by the checker, never at runtime:

1. **\`keyof T\`** asks the checker for the property names of \`T\` and turns each into a literal type. String-named properties become string literals, numeric names become number literals, symbol-keyed properties become \`unique symbol\` types. An index signature contributes its key type (\`string\` index signatures contribute \`string | number\`, because \`obj[1]\` is the same as \`obj["1"]\`).
2. **\`typeof x\`** in a type annotation (after \`:\`, in a \`type\` alias, inside \`<...>\`) refers to the **declared or inferred type** of the value \`x\`. It is a *type query*: it reads what the checker already knows and emits nothing. In an expression position, \`typeof x\` is still JavaScript's runtime operator returning a string such as \`"object"\`.
3. **Indexed access** \`T[K]\` looks up property \`K\` on \`T\`. \`K\` must be a valid key type (a literal, a union of literals, \`number\` for arrays, or a generic \`K extends keyof T\`). A union key returns a union of property types.

Because \`typeof\` gives a *widened* type by default (\`string[]\`), you combine it with **\`as const\`** to keep literal and readonly tuple types, so that \`[number]\` produces a union of literals.`,

  subtopics: [
    {
      title: "keyof in detail",
      body: `\`keyof\` works on object types, not values: write \`keyof typeof obj\` for an object value. Things to know:

| Type | \`keyof\` result |
|---|---|
| \`{ id: number; name: string }\` | \`"id" | "name"\` |
| \`{ 0: string; 1: string }\` | \`0 | 1\` (number literals) |
| \`{ [key: string]: unknown }\` | \`string | number\` |
| \`{ [key: number]: unknown }\` | \`number\` |
| \`{ [sym]: true }\` (with \`const sym = Symbol()\`) | \`typeof sym\` |
| \`string[]\` | \`number | "length" | "push" | ...\` (all array members) |

When you only want string keys (for template literal types, for example), use \`Extract<keyof T, string>\` or \`keyof T & string\`.`,
      code: {
        language: "typescript",
        code: `interface User { id: number; name: string; email: string }
type UserKey = keyof User;                 // "id" | "name" | "email"

type Dict = { [key: string]: boolean };
type DictKey = keyof Dict;                 // string | number

const ID = Symbol("id");
type Tagged = { [ID]: number; label: string };
type TaggedKey = keyof Tagged;             // typeof ID | "label"
type StringKeys = keyof Tagged & string;   // "label"`,
      },
    },
    {
      title: "The `typeof` type query vs runtime `typeof`",
      body: `The same keyword means two different things depending on **where** it appears:

- In an **expression** (\`if (typeof x === "string")\`) it is JavaScript: evaluated at runtime, returns one of \`"string" | "number" | "bigint" | "boolean" | "symbol" | "undefined" | "object" | "function"\`, and TypeScript uses it for narrowing.
- In a **type position** (\`let y: typeof x\`) it is a TypeScript type query: it copies the compile-time type of \`x\`, including object shapes and function signatures, and is erased.

A type query can only reference **identifiers and property accesses** (\`typeof config.db\`), not arbitrary expressions such as \`typeof getConfig()\`. Use \`ReturnType<typeof getConfig>\` for that.`,
      code: {
        language: "typescript",
        code: `const config = { port: 8080, host: "localhost", tls: { enabled: false } };

type Config = typeof config;
// { port: number; host: string; tls: { enabled: boolean } }

type TlsConfig = typeof config.tls;       // { enabled: boolean }

function createServer(port: number) { return { port, close() {} }; }
type Server = ReturnType<typeof createServer>;  // { port: number; close(): void }

console.log(typeof config);               // runtime: "object"`,
      },
    },
    {
      title: "Deriving unions from `as const` data",
      body: `\`as const\` makes TypeScript infer the narrowest possible type for a literal: strings stay literal, arrays become **readonly tuples**, object properties become **readonly** literals. Combined with \`typeof\` and indexed access, the data becomes the source for types:

- Array of options → \`(typeof ARRAY)[number]\` gives the union of elements.
- Object map → \`keyof typeof OBJ\` gives the union of keys; \`(typeof OBJ)[keyof typeof OBJ]\` gives the union of values.

This is the recommended alternative to \`enum\` in modern TypeScript codebases, because it is plain, erasable JavaScript (see the *Literal types and enums* lesson).`,
      code: {
        language: "typescript",
        code: `const ROLES = ["admin", "editor", "viewer"] as const;
type Role = (typeof ROLES)[number];          // "admin" | "editor" | "viewer"

const STATUS = { active: 1, suspended: 2, deleted: 3 } as const;
type StatusName = keyof typeof STATUS;       // "active" | "suspended" | "deleted"
type StatusCode = (typeof STATUS)[StatusName]; // 1 | 2 | 3`,
      },
    },
    {
      title: "Indexed access types: `T[K]`, unions and `T[number]`",
      body: `Indexed access uses **types** as indexes, not values: \`User["address"]\` works, but \`const key = "address"; User[key]\` does not (use \`User[typeof key]\`). Index with a union to get a union of property types, chain lookups to reach nested types, and use \`number\` to get array or tuple element types. Indexing a tuple with a numeric literal (\`T[0]\`) gives that position's type.

This lets you reference **parts** of a large API type (\`Order["items"][number]["product"]\`) without exporting every nested piece separately, so a change in the source type flows everywhere automatically.`,
      code: {
        language: "typescript",
        code: `interface Order {
  id: string;
  items: { product: { sku: string; price: number }; quantity: number }[];
  shipping: { address: { city: string; zip: string } };
}

type Item = Order["items"][number];                 // one line item
type Product = Order["items"][number]["product"];   // { sku: string; price: number }
type City = Order["shipping"]["address"]["city"];   // string
type IdOrItems = Order["id" | "items"];             // string | Item[]

type Pair = [string, number];
type Second = Pair[1];                              // number

type Missing = Order["total"];
// error TS2339: Property 'total' does not exist on type 'Order'.`,
      },
    },
  ],

  syntax: {
    body: "The three operators and their usual combinations. All of these lines are erased from the emitted JavaScript except the value declarations.",
    code: {
      language: "typescript",
      code: `type Keys = keyof SomeType;               // union of keys
type ValueType = typeof someValue;        // type of a value
type Prop = SomeType["prop"];             // property type
type Props = SomeType["a" | "b"];         // union of property types
type Element = SomeArray[number];         // array/tuple element type

const LIST = ["a", "b"] as const;
type Item = (typeof LIST)[number];        // "a" | "b"

const MAP = { x: 1, y: 2 } as const;
type MapKey = keyof typeof MAP;           // "x" | "y"
type MapValue = (typeof MAP)[MapKey];     // 1 | 2`,
    },
  },

  examples: [
    {
      id: "roles-from-array",
      title: "One array, one type, one runtime check",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `const ROLES = ["admin", "editor", "viewer"] as const;
type Role = (typeof ROLES)[number]; // "admin" | "editor" | "viewer"

function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

const input = ["editor", "owner", "viewer"];
for (const candidate of input) {
  if (isRole(candidate)) {
    console.log(candidate + " is a valid role");
  } else {
    console.log(candidate + " is rejected");
  }
}
console.log(ROLES.length, ROLES[0]);`,
      expectedOutput: `editor is a valid role
owner is rejected
viewer is a valid role
3 admin`,
      explanation: "The array exists at runtime (used by `includes`), and the `Role` type is derived from it at compile time. Adding `\"owner\"` to `ROLES` updates both the validation and the type in one edit. The cast to `readonly string[]` is needed because `includes` on a tuple of literals only accepts those literals as arguments.",
    },
    {
      id: "keyof-typeof-lookup",
      title: "`keyof typeof` for lookup tables",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `const prices = { apple: 1.2, banana: 0.5, cherry: 4 };
type Fruit = keyof typeof prices; // "apple" | "banana" | "cherry"

function priceOf(fruit: Fruit): number {
  return prices[fruit];
}

console.log(priceOf("banana"));
// priceOf("mango"); // error TS2345: '"mango"' is not assignable to parameter of type 'Fruit'

// Object.keys returns string[] (objects may have extra keys at runtime),
// so we assert the narrower type deliberately:
const fruits = Object.keys(prices) as Fruit[];
console.log(fruits.map(priceOf));`,
      expectedOutput: `0.5
[ 1.2, 0.5, 4 ]`,
      explanation: "`keyof typeof prices` turns the object's keys into a union, so `priceOf` rejects unknown fruit names at compile time and `prices[fruit]` is typed `number` without an index signature. `Object.keys` is typed `string[]` on purpose, because structural typing allows objects with extra properties; the assertion is safe here because `prices` is a local literal.",
    },
    {
      id: "typeof-query-vs-runtime",
      title: "Type query vs runtime `typeof`",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `const defaults = { port: 8080, host: "localhost", tls: false };

// Type position: copies the compile-time type of 'defaults'
type Settings = typeof defaults; // { port: number; host: string; tls: boolean }

function describe(settings: Settings): string {
  // Expression position: JavaScript's runtime operator
  return Object.entries(settings)
    .map(([key, value]) => key + ":" + typeof value)
    .join(", ");
}

const custom: Settings = { ...defaults, port: 3000 };
console.log(describe(custom));
console.log(typeof defaults, typeof describe);`,
      expectedOutput: `port:number, host:string, tls:boolean
object function`,
      explanation: "`type Settings = typeof defaults` is erased and only tells the checker the object's shape. The `typeof value` inside `map` and the final `console.log` run in JavaScript and return strings. Same keyword, two completely different mechanisms, distinguished purely by position.",
    },
    {
      id: "status-codes",
      title: "Keys and values of an `as const` object",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
} as const;

type StatusName = keyof typeof HTTP_STATUS;        // "OK" | "CREATED" | ...
type StatusCode = (typeof HTTP_STATUS)[StatusName]; // 200 | 201 | 400 | 404

function nameOf(code: StatusCode): StatusName {
  const entries = Object.entries(HTTP_STATUS) as [StatusName, StatusCode][];
  const match = entries.find(([, value]) => value === code);
  if (!match) throw new Error("Unknown status " + code);
  return match[0];
}

function isClientError(code: StatusCode): boolean {
  return code >= 400 && code < 500;
}

console.log(nameOf(404), nameOf(201));
console.log(isClientError(HTTP_STATUS.BAD_REQUEST), isClientError(HTTP_STATUS.OK));
// nameOf(418); // error TS2345: Argument of type '418' is not assignable to parameter of type 'StatusCode'`,
      expectedOutput: `NOT_FOUND CREATED
true false`,
      explanation: "`as const` keeps every value as a literal (`200`, not `number`) and makes the properties readonly. Indexing the object type with the union of its keys gives the union of its values. Both unions are derived, so adding a status in one place updates every signature.",
    },
    {
      id: "api-response-parts",
      title: "Real-world: typing helpers with parts of an API type",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `interface OrderResponse {
  id: string;
  customer: { name: string; email: string };
  items: { sku: string; price: number; quantity: number }[];
}

// Reference nested parts instead of redefining them:
type LineItem = OrderResponse["items"][number];
type Customer = OrderResponse["customer"];

function lineTotal(item: LineItem): number {
  return item.price * item.quantity;
}

function greeting(customer: Customer): string {
  return "Thanks, " + customer.name + "!";
}

const order: OrderResponse = {
  id: "o-1",
  customer: { name: "Ada", email: "ada@example.com" },
  items: [
    { sku: "kb", price: 50, quantity: 1 },
    { sku: "cable", price: 5, quantity: 3 },
  ],
};

console.log(order.items.map(lineTotal));
console.log(order.items.reduce((sum, item) => sum + lineTotal(item), 0));
console.log(greeting(order.customer));`,
      expectedOutput: `[ 50, 15 ]
65
Thanks, Ada!`,
      explanation: "API types are often generated (OpenAPI, GraphQL codegen) as one large type with anonymous nested objects. Indexed access types let helpers refer to `OrderResponse[\"items\"][number]` without copying its shape; if the API adds a `discount` field to line items, `LineItem` picks it up automatically.",
    },
  ],

  internals: `### How the checker evaluates these operators

- **\`keyof T\`** for a concrete object type is computed from the type's property list (its *symbol table*) plus any index signatures, producing a union of literal types. For a **generic** \`T\`, \`keyof T\` stays **deferred** as an *index type* and is only resolved when \`T\` is instantiated. That is why \`K extends keyof T\` works inside generic functions.
- **\`typeof x\`** in a type position is a *type query node*. The checker resolves the symbol \`x\` and returns its type: the declared annotation if there is one, otherwise the inferred (widened) type. For \`const\` declarations of primitives, the inferred type is already the literal (\`const port = 80\` gives \`80\`); for object and array literals, properties are widened unless \`as const\` is used.
- **\`T[K]\`** is an *indexed access type*. With concrete types it is resolved immediately via property lookup (or the index signature, or the tuple element). With generic parts it stays deferred and is simplified later. Indexing by a union distributes: \`T["a" | "b"]\` is \`T["a"] | T["b"]\`.

### What \`as const\` really does

\`as const\` is a *const assertion*: it changes only inference (literal types, \`readonly\` properties, readonly tuples). It emits nothing, so the array or object is **not frozen** at runtime; mutation is only prevented by the compiler. Use \`Object.freeze\` as well if runtime immutability matters.

### Why \`Object.keys\` returns \`string[]\`

Structural typing means a value typed \`{ a: number }\` may carry extra properties at runtime. Returning \`(keyof T)[]\` would therefore be unsound, so the lib types \`Object.keys\` as \`string[]\`. Asserting \`as (keyof T)[]\` is acceptable when you control the object's creation.`,

  mistakes: [
    {
      title: "Using `keyof` on a value",
      explanation: "`keyof` operates on types. For an object value you must first take its type with `typeof`.",
      wrong: { language: "typescript", code: `const colors = { red: "#f00", green: "#0f0" };\ntype Color = keyof colors;\n// error TS2749: 'colors' refers to a value, but is being used as a type here. Did you mean 'typeof colors'?` },
      right: { language: "typescript", code: `const colors = { red: "#f00", green: "#0f0" };\ntype Color = keyof typeof colors; // "red" | "green"` },
    },
    {
      title: "Forgetting `as const` before indexing with `[number]`",
      explanation: "Without a const assertion, the array is inferred as `string[]`, so `(typeof ARR)[number]` is just `string` and the union is lost.",
      wrong: { language: "typescript", code: `const SIZES = ["s", "m", "l"];\ntype Size = (typeof SIZES)[number]; // string` },
      right: { language: "typescript", code: `const SIZES = ["s", "m", "l"] as const;\ntype Size = (typeof SIZES)[number]; // "s" | "m" | "l"` },
    },
    {
      title: "Using a value as an index in a type",
      explanation: "Indexed access types take types, not variables. Use a literal type or `typeof variable`.",
      wrong: { language: "typescript", code: `const key = "email";\ntype Email = User[key];\n// error TS2538: Type 'key' cannot be used as an index type.` },
      right: { language: "typescript", code: `const key = "email";\ntype Email = User[typeof key]; // or simply User["email"]` },
    },
    {
      title: "Believing `as const` freezes the object",
      explanation: "`as const` is erased; it only prevents mutation in type-checked code. Code that bypasses the checker (JavaScript callers, `any`) can still mutate it. Combine with `Object.freeze` if you need runtime guarantees.",
    },
  ],

  bestPractices: [
    "Keep one source of truth: define data with `as const` and derive unions with `typeof` + `[number]` / `keyof`.",
    "Reference nested parts of large types with indexed access (`T[\"items\"][number]`) instead of duplicating shapes.",
    "Use `keyof T & string` when you need string keys only (e.g. for template literal types).",
    "Use `ReturnType<typeof fn>` / `Parameters<typeof fn>` instead of rewriting a function's types by hand.",
    "Keep `Object.keys(x) as (keyof T)[]` assertions local to code that owns the object.",
  ],

  interview: [
    {
      question: "What is the difference between `typeof` in a type annotation and `typeof` in an expression?",
      answer: "In an expression it is JavaScript's runtime operator returning a string tag such as \"object\"; TypeScript also uses it for narrowing. In a type position it is a type query that returns the compile-time type of a variable or property and is erased from the output.",
      level: "intermediate",
    },
    {
      question: "How do you derive a union type from an array of strings without duplicating it?",
      answer: "Declare the array with a const assertion, `const ROLES = [\"a\", \"b\"] as const`, then `type Role = (typeof ROLES)[number]`. `as const` keeps literal element types in a readonly tuple, and indexing with `number` produces the union of all element types.",
      level: "intermediate",
    },
    {
      question: "What does `keyof` return for a type with a string index signature, and why?",
      answer: "`string | number`. JavaScript converts numeric property keys to strings, so `obj[1]` and `obj[\"1\"]` access the same property; a string index signature therefore also accepts number keys.",
      level: "advanced",
    },
    {
      question: "Why is `Object.keys` typed as returning `string[]` rather than `(keyof T)[]`?",
      answer: "Because TypeScript is structural: a value of type `T` can have more properties at runtime than `T` declares. Returning `(keyof T)[]` would claim a narrower set of keys than may actually exist, which is unsound. You can assert the narrower type where you control the object.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "invert-map",
      title: "Invert a lookup table",
      difficulty: "easy",
      language: "typescript",
      prompt: "Write `invert(map: Record<string, string>): Record<string, string>` that swaps keys and values: `invert({ a: \"x\", b: \"y\" })` returns `{ x: \"a\", y: \"b\" }`. If several keys share a value, the **last** key wins. This is the runtime part of a typed `invert` whose result type would be `{ [K in keyof T as T[K]]: K }`.",
      requirements: ["Return a new object", "Values become keys and keys become values", "Later keys win on duplicate values"],
      input: `invert({ a: "x", b: "y" })`,
      expectedOutput: "{ x: 'a', y: 'b' }",
      starter: `function invert(map: Record<string, string>): Record<string, string> {
  return map;
}
`,
      hints: [
        "`Object.entries(map)` gives `[key, value]` pairs.",
        "Assign `result[value] = key` for each pair.",
      ],
      tests: [
        { description: "simple map", call: `invert({ a: "x", b: "y" })`, expected: { x: "a", y: "b" } },
        { description: "status codes", call: `invert({ OK: "200", NOT_FOUND: "404" })`, expected: { "200": "OK", "404": "NOT_FOUND" } },
        { description: "duplicate values: last wins", call: `invert({ a: "x", b: "x" })`, expected: { x: "b" }, hidden: true },
        { description: "empty map", call: `invert({})`, expected: {}, hidden: true },
      ],
      solution: `function invert(map: Record<string, string>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(map)) {
    result[value] = key;
  }
  return result;
}`,
      explanation: "`Object.entries` preserves insertion order, so later keys overwrite earlier ones. The runtime logic is simple; the interesting part is the type. With key remapping (module 8), a generic `invert<const T extends Record<string, string>>(map: T): { [K in keyof T as T[K]]: K }` returns `{ x: \"a\"; y: \"b\" }` as a precise type.",
    },
    {
      kind: "code",
      id: "get-path",
      title: "Read a nested property with checked keys",
      difficulty: "medium",
      language: "typescript",
      prompt: "Implement `getIn<T, K1 extends keyof T, K2 extends keyof T[K1]>(obj: T, k1: K1, k2: K2): T[K1][K2]` that returns `obj[k1][k2]`. If `obj[k1]` is `null` or `undefined` at runtime, return `undefined` instead of throwing.",
      requirements: ["Use the given generic signature with chained `keyof` constraints", "Return the nested value", "Do not throw when the intermediate value is null or undefined"],
      input: `getIn({ db: { host: "localhost", port: 5432 } }, "db", "port")`,
      expectedOutput: "5432",
      starter: `function getIn<T, K1 extends keyof T, K2 extends keyof T[K1]>(obj: T, k1: K1, k2: K2): T[K1][K2] {
  return undefined as T[K1][K2];
}
`,
      hints: [
        "Read the first level into a variable: `const inner = obj[k1];`.",
        "Check `inner === null || inner === undefined` before reading `inner[k2]`.",
        "The fallback needs a cast: `return undefined as T[K1][K2];`.",
      ],
      tests: [
        { description: "reads a nested number", call: `getIn({ db: { host: "localhost", port: 5432 } }, "db", "port")`, expected: 5432 },
        { description: "reads a nested string", call: `getIn({ user: { name: "Ada" } }, "user", "name")`, expected: "Ada" },
        { description: "null intermediate returns undefined", call: `getIn({ user: null }, "user", "name") === undefined`, expected: true },
        { description: "reads array elements", call: `getIn({ tags: ["a", "b"] }, "tags", 1)`, expected: "b", hidden: true },
      ],
      solution: `function getIn<T, K1 extends keyof T, K2 extends keyof T[K1]>(obj: T, k1: K1, k2: K2): T[K1][K2] {
  const inner = obj[k1];
  if (inner === null || inner === undefined) {
    return undefined as T[K1][K2];
  }
  return inner[k2];
}`,
      explanation: "`K2 extends keyof T[K1]` uses an indexed access type inside a constraint, so the second key is checked against the type of the first property: `getIn(cfg, \"db\", \"prot\")` is a compile error. The null check is runtime safety for data that does not match its type (or types that include `null`).",
    },
    {
      kind: "self-check",
      id: "derive-types",
      title: "Derive types from a config object",
      difficulty: "medium",
      language: "typescript",
      prompt: `Given the value below, write type aliases (without retyping any literal) for: (a) \`Env\`, the union of environment names; (b) \`EnvConfig\`, the type of one environment's config; (c) \`LogLevel\`, the union of log levels; (d) \`Feature\`, the union of feature flag names.

\`\`\`ts
const CONFIG = {
  environments: {
    dev: { url: "http://localhost:3000", logLevel: "debug" },
    prod: { url: "https://app.example.com", logLevel: "warn" },
  },
  features: ["search", "export", "darkMode"],
} as const;
\`\`\``,
      requirements: ["Use only `typeof`, `keyof` and indexed access", "Do not repeat any string literal", "State the resolved type of each alias"],
      hints: ["Start with `type Config = typeof CONFIG;`.", "`Config[\"environments\"][Env][\"logLevel\"]` gives the log levels of every environment."],
      checklist: [
        "`type Env = keyof (typeof CONFIG)[\"environments\"]` resolves to `\"dev\" | \"prod\"`",
        "`type EnvConfig = (typeof CONFIG)[\"environments\"][Env]` is a union of two readonly objects with literal `url` and `logLevel`",
        "`type LogLevel = EnvConfig[\"logLevel\"]` resolves to `\"debug\" | \"warn\"`",
        "`type Feature = (typeof CONFIG)[\"features\"][number]` resolves to `\"search\" | \"export\" | \"darkMode\"`",
        "No string literal from the config was typed a second time",
      ],
      solution: `type Config = typeof CONFIG;
type Env = keyof Config["environments"];               // "dev" | "prod"
type EnvConfig = Config["environments"][Env];
// { readonly url: "http://localhost:3000"; readonly logLevel: "debug" }
// | { readonly url: "https://app.example.com"; readonly logLevel: "warn" }
type LogLevel = EnvConfig["logLevel"];                 // "debug" | "warn"
type Feature = Config["features"][number];             // "search" | "export" | "darkMode"`,
      explanation: "Indexing with a union (`[Env]`) distributes over its members, and indexing a union type with a common key gives the union of that property's types. Because the source uses `as const`, every derived type keeps literal precision, so adding a `staging` environment or a new feature updates all four aliases automatically.",
    },
  ],

  quiz: [
    {
      id: "q-keyof-basic",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is `keyof { id: number; title: string }`?",
      options: ["`number | string`", "`\"id\" | \"title\"`", "`string`", "`[\"id\", \"title\"]`"],
      answer: 1,
      optionNotes: ["That is the union of the property *types*, i.e. `T[keyof T]`.", null, "Only an index signature would produce `string`.", "`keyof` produces a union, not a tuple."],
      explanation: "`keyof` returns the union of property names as literal types.",
    },
    {
      id: "q-typeof-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `const point = { x: 1, y: 2 };\ntype Point = typeof point;\nconst p: Point = { x: 5, y: 6 };\nconsole.log(typeof p, typeof p.x);` },
      options: ["Point number", "object number", "{ x: number; y: number } number", "It does not compile"],
      answer: 1,
      explanation: "`type Point = typeof point` is a compile-time type query and is erased. The `typeof` calls in `console.log` are runtime JavaScript and return `\"object\"` and `\"number\"`.",
    },
    {
      id: "q-as-const-union",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`const LEVELS = [\"low\", \"high\"]; type Level = (typeof LEVELS)[number];` A colleague expected `Level` to be `\"low\" | \"high\"`. What is it, and what is the fix?",
      options: ["`string`; add `as const` to the array", "`\"low\" | \"high\"`; nothing to fix", "`never`; use `keyof` instead", "`string[]`; use `[0]` instead of `[number]`"],
      answer: 0,
      explanation: "Without a const assertion the array is `string[]`, so its element type is `string`. `as const` makes it `readonly [\"low\", \"high\"]`.",
    },
    {
      id: "q-index-signature-keyof",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "What is `keyof { [key: string]: number }`?",
      options: ["`string`", "`string | number`", "`number`", "`never`"],
      answer: 1,
      explanation: "Numeric keys are converted to strings in JavaScript, so a string index signature also accepts numbers. `keyof` therefore returns `string | number`.",
    },
    {
      id: "q-indexed-union",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Given `type T = { a: string; b: number; c: boolean[] }`, which statements are true? (Select all that apply)",
      options: ["`T[\"a\" | \"b\"]` is `string | number`", "`T[\"c\"][number]` is `boolean`", "`T[keyof T]` is `string | number | boolean[]`", "`T[\"d\"]` is `undefined`"],
      answers: [0, 1, 2],
      explanation: "Indexing with a union gives a union of property types; `[number]` gives the element type of an array. `T[\"d\"]` is a compile error (TS2339), not `undefined`.",
    },
    {
      id: "q-keyof-typeof",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the type so it is the union of the keys of the object value `theme`: `type ThemeKey = keyof ______ theme;`",
      accepted: ["typeof"],
      explanation: "`keyof` needs a type; `typeof theme` gets the type of the value first.",
    },
  ],

  recap: [
    "`keyof T` is the union of `T`'s keys (string/number literals, unique symbols, index signature key types).",
    "`typeof x` in a type position copies the compile-time type of a value; in an expression it is the runtime operator.",
    "`T[K]` looks up property types; union keys give union results; `T[number]` gives element types.",
    "`as const` + `typeof` + `[number]`/`keyof` derive unions from data: one source of truth.",
    "`as const` and type queries are erased: they never freeze or check anything at runtime.",
  ],

  flashcards: [
    { id: "fc-keyof", kind: "definition", front: "`keyof T`", back: "The union of the property names of type `T` as literal types (plus index-signature key types)." },
    { id: "fc-typeof-query", kind: "concept", front: "`type C = typeof config` vs `typeof config === \"object\"`", back: "The first is a compile-time type query (erased); the second is JavaScript's runtime operator." },
    { id: "fc-element-union", kind: "syntax", front: "Union of the elements of `const A = [\"x\", \"y\"] as const`", back: "`type Item = (typeof A)[number]` gives `\"x\" | \"y\"`." },
    { id: "fc-object-values", kind: "syntax", front: "Union of the values of `const M = {...} as const`", back: "`(typeof M)[keyof typeof M]`" },
    { id: "fc-keyof-value", kind: "mistake", front: "`type K = keyof colors` errors with TS2749. Why?", back: "`colors` is a value. Use `keyof typeof colors`." },
  ],

  references: [
    { label: "TypeScript Handbook: Keyof type operator", url: "https://www.typescriptlang.org/docs/handbook/2/keyof-types.html" },
    { label: "TypeScript Handbook: Typeof type operator", url: "https://www.typescriptlang.org/docs/handbook/2/typeof-types.html" },
    { label: "TypeScript Handbook: Indexed access types", url: "https://www.typescriptlang.org/docs/handbook/2/indexed-access-types.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Utility types                                                    */
/* -------------------------------------------------------------------------- */

const utilityTypes: Lesson = {
  slug: "utility-types",
  title: "Built-in Utility Types: Transforming Types Instead of Rewriting Them",
  level: "advanced",
  minutes: 40,
  summary: "Use TypeScript's built-in generic helpers (Partial, Pick, Omit, Record, ReturnType, Awaited and more) to derive variants of existing types, and see how they are implemented.",
  objectives: [
    "Transform object types with Partial, Required, Readonly, Pick, Omit and Record",
    "Filter union types with Exclude, Extract and NonNullable",
    "Extract types from functions, promises and classes with ReturnType, Parameters, Awaited, InstanceType and ConstructorParameters",
    "Read the implementations of utility types and know their pitfalls (shallowness, Omit's loose keys)",
  ],
  keyConcepts: ["Partial / Required / Readonly", "Pick / Omit", "Record", "Exclude / Extract / NonNullable", "ReturnType / Parameters", "Awaited", "InstanceType / ConstructorParameters", "NoInfer"],

  what: `**Utility types** are generic type aliases that ship with TypeScript (declared in \`lib.es5.d.ts\` and friends) and are available everywhere without imports. Each takes one or more types and returns a transformed type:

| Group | Utilities |
|---|---|
| Object property modifiers | \`Partial<T>\`, \`Required<T>\`, \`Readonly<T>\` |
| Object property selection | \`Pick<T, K>\`, \`Omit<T, K>\`, \`Record<K, V>\` |
| Union filtering | \`Exclude<U, X>\`, \`Extract<U, X>\`, \`NonNullable<T>\` |
| Functions and classes | \`ReturnType<F>\`, \`Parameters<F>\`, \`ConstructorParameters<C>\`, \`InstanceType<C>\`, \`ThisParameterType<F>\` |
| Promises | \`Awaited<T>\` |
| Inference control | \`NoInfer<T>\` (5.4) |
| Strings | \`Uppercase\`, \`Lowercase\`, \`Capitalize\`, \`Uncapitalize\` (see *Template literal types*) |

They are not magic: almost all of them are a few lines of **mapped** or **conditional** types, which you will learn to write yourself in module 8.`,

  why: `Real applications need many variants of the same entity: the full \`User\` from the database, a \`CreateUserInput\` without \`id\` and timestamps, an \`UpdateUserInput\` where everything is optional, a \`PublicUser\` without \`passwordHash\`, a read-only version for React props. Writing each by hand duplicates fields and drifts out of sync the first time someone adds a column.

Utility types express those variants as **transformations of one source type**: \`Partial<Omit<User, "id">>\`. Add a field to \`User\` and every derived type updates. Function-related utilities (\`ReturnType\`, \`Parameters\`, \`Awaited\`) let you type wrappers, mocks and caches around third-party functions whose types you do not control, without copying their signatures.`,

  how: `Each utility is an ordinary generic type alias evaluated by the checker:

- **Mapped types** iterate over keys: \`Partial<T>\` is \`{ [P in keyof T]?: T[P] }\`, i.e. "for each key of \`T\`, produce the same property, marked optional".
- **Conditional types** test types: \`Exclude<T, U>\` is \`T extends U ? never : T\`. When \`T\` is a union, the condition is applied to **each member separately** (distribution), and \`never\` results disappear from the union.
- **\`infer\`** extracts parts of a type: \`ReturnType<T>\` matches \`T\` against \`(...args: any) => infer R\` and returns \`R\`.
- A few are **intrinsic** (implemented inside the compiler): \`NoInfer\` and the string-casing helpers.

All of them are erased. \`Readonly<T>\` does not freeze anything, and \`Partial<T>\` adds no runtime defaults: they only change what the checker allows.`,

  subtopics: [
    {
      title: "Partial, Required and Readonly",
      body: `These modify every property of an object type **one level deep** (they are shallow):

- \`Partial<T>\`: all properties optional. Typical for update payloads, patch functions and options objects with defaults.
- \`Required<T>\`: removes \`?\` from all properties. Useful after defaults have been applied.
- \`Readonly<T>\`: all properties \`readonly\`. Used for props, state and configuration that must not be mutated. For arrays prefer \`readonly T[]\` / \`ReadonlyArray<T>\`.

Nested objects are not affected: \`Partial<{ db: { host: string } }>\` makes \`db\` optional, but if you provide \`db\` it still needs \`host\`. Deep versions are easy to write with recursive mapped types (module 8).`,
      code: {
        language: "typescript",
        code: `interface Options { retries: number; timeout: number; verbose?: boolean }

type OptionsInput = Partial<Options>;   // { retries?: number; timeout?: number; verbose?: boolean }
type ResolvedOptions = Required<Options>; // verbose is now required
type FrozenOptions = Readonly<Options>;

const opts: FrozenOptions = { retries: 3, timeout: 1000 };
opts.retries = 5;
// error TS2540: Cannot assign to 'retries' because it is a read-only property.`,
      },
    },
    {
      title: "Pick, Omit and Record",
      body: `- \`Pick<T, K>\` keeps only the keys \`K\` (which must be keys of \`T\`).
- \`Omit<T, K>\` removes keys \`K\`. Its \`K\` is **not** constrained to \`keyof T\` (it accepts any \`string | number | symbol\`), so a typo like \`Omit<User, "pasword">\` compiles silently and removes nothing. Prefer \`Pick\` when the list is short, or write a stricter \`StrictOmit<T, K extends keyof T>\`.
- \`Record<K, V>\` builds an object type with keys \`K\` and values \`V\`. With a union of literals as \`K\`, **every** key is required, which makes it a great exhaustiveness tool: add a member to the union and every \`Record\` over it must be updated.`,
      code: {
        language: "typescript",
        code: `interface User { id: string; name: string; email: string; passwordHash: string }

type PublicUser = Omit<User, "passwordHash">;    // id, name, email
type UserPreview = Pick<User, "id" | "name">;
type CreateUser = Omit<User, "id">;

type Status = "todo" | "doing" | "done";
const labels: Record<Status, string> = { todo: "To do", doing: "In progress" };
// error TS2741: Property 'done' is missing in type '{ todo: string; doing: string; }'
//   but required in type 'Record<Status, string>'.`,
      },
    },
    {
      title: "Exclude, Extract and NonNullable",
      body: `These work on **unions**:

- \`Exclude<U, X>\` removes members of \`U\` assignable to \`X\`.
- \`Extract<U, X>\` keeps only members of \`U\` assignable to \`X\`. With discriminated unions, \`Extract<Event, { type: "click" }>\` selects one variant.
- \`NonNullable<T>\` removes \`null\` and \`undefined\`. Since TypeScript 4.8 it is defined as \`T & {}\`.

Remember they compare by **assignability**, not equality: \`Exclude<string | "a", "a">\` is still \`string\`, because \`string | "a"\` already collapsed to \`string\`.`,
      code: {
        language: "typescript",
        code: `type Shape =
  | { kind: "circle"; radius: number }
  | { kind: "square"; size: number }
  | { kind: "line"; length: number };

type Area = Exclude<Shape, { kind: "line" }>;   // circle | square
type Circle = Extract<Shape, { kind: "circle" }>;

type MaybeName = string | null | undefined;
type Name = NonNullable<MaybeName>;               // string

type Primitive = Exclude<string | number | (() => void), Function>; // string | number`,
      },
    },
    {
      title: "Function, class and promise utilities",
      body: `When you only have a **value** (a function or class from a library), combine these with \`typeof\`:

- \`ReturnType<typeof fn>\` and \`Parameters<typeof fn>\` (a tuple, so \`Parameters<F>[0]\` is the first parameter).
- \`Awaited<T>\` unwraps promises **recursively** (\`Awaited<Promise<Promise<number>>>\` is \`number\`) and models how \`await\` behaves, including thenables. \`Awaited<ReturnType<typeof fetchUser>>\` is the standard way to get the resolved type of an async function.
- \`InstanceType<typeof MyClass>\` and \`ConstructorParameters<typeof MyClass>\` work on constructor types, handy for factories and DI containers.
- \`NoInfer<T>\` (5.4) is covered in the *Generics* lesson: it blocks inference from a position.`,
      code: {
        language: "typescript",
        code: `async function fetchUser(id: string, opts?: { cache: boolean }) {
  return { id, name: "Ada", roles: ["admin"] };
}

type FetchUserArgs = Parameters<typeof fetchUser>;     // [id: string, opts?: { cache: boolean }]
type FetchUserResult = ReturnType<typeof fetchUser>;   // Promise<{ id: string; name: string; roles: string[] }>
type UserData = Awaited<FetchUserResult>;              // { id: string; name: string; roles: string[] }

class HttpClient { constructor(baseUrl: string, timeoutMs: number) {} }
type ClientArgs = ConstructorParameters<typeof HttpClient>; // [baseUrl: string, timeoutMs: number]
type Client = InstanceType<typeof HttpClient>;              // HttpClient`,
      },
    },
    {
      title: "How the built-ins are implemented",
      body: `Reading these definitions (from \`lib.es5.d.ts\`) is the best preparation for module 8. Notice how few concepts they need: mapped types (\`[P in K]\`), modifiers (\`?\`, \`-?\`, \`readonly\`), conditional types (\`extends ? :\`) and \`infer\`.

\`keyof any\` is \`string | number | symbol\`, i.e. "any valid property key", which is why \`Omit\` and \`Record\` accept keys that do not exist on \`T\`.`,
      code: {
        language: "typescript",
        code: `type Partial<T> = { [P in keyof T]?: T[P] };
type Required<T> = { [P in keyof T]-?: T[P] };
type Readonly<T> = { readonly [P in keyof T]: T[P] };
type Pick<T, K extends keyof T> = { [P in K]: T[P] };
type Record<K extends keyof any, T> = { [P in K]: T };
type Exclude<T, U> = T extends U ? never : T;
type Extract<T, U> = T extends U ? T : never;
type Omit<T, K extends keyof any> = Pick<T, Exclude<keyof T, K>>;
type NonNullable<T> = T & {};
type Parameters<T extends (...args: any) => any> = T extends (...args: infer P) => any ? P : never;
type ReturnType<T extends (...args: any) => any> = T extends (...args: any) => infer R ? R : any;
type InstanceType<T extends abstract new (...args: any) => any> =
  T extends abstract new (...args: any) => infer R ? R : any;
type NoInfer<T> = intrinsic;`,
      },
    },
  ],

  syntax: {
    body: "Utility types are used like any generic type: pass type arguments in angle brackets, and nest them to combine transformations.",
    code: {
      language: "typescript",
      code: `type UpdateUser = Partial<Omit<User, "id" | "createdAt">>;
type UserById = Record<User["id"], User>;
type Visible = Exclude<Status, "deleted">;
type Handler = Parameters<typeof app.use>[0];
type Data = Awaited<ReturnType<typeof loadData>>;
type Props = Readonly<Pick<User, "name" | "avatarUrl">>;`,
    },
  },

  examples: [
    {
      id: "partial-update",
      title: "Partial + Omit for update payloads",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `interface User {
  id: number;
  name: string;
  email: string;
}

type UserChanges = Partial<Omit<User, "id">>; // { name?: string; email?: string }

function updateUser(user: User, changes: UserChanges): User {
  return { ...user, ...changes };
}

const ada: User = { id: 1, name: "Ada", email: "ada@old.dev" };
console.log(updateUser(ada, { email: "ada@new.dev" }));
console.log(updateUser(ada, {}));
// updateUser(ada, { id: 2 });
// error TS2353: Object literal may only specify known properties, and 'id' does not exist in type 'UserChanges'.`,
      expectedOutput: `{ id: 1, name: 'Ada', email: 'ada@new.dev' }
{ id: 1, name: 'Ada', email: 'ada@old.dev' }`,
      explanation: "`Omit` removes `id` so it can never be changed through this function, and `Partial` makes every remaining field optional. Both types are derived from `User`, so a new `phone` field automatically becomes updatable. At runtime this is just an object spread.",
    },
    {
      id: "readonly-runtime",
      title: "Readonly is compile-time only",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `interface Settings {
  theme: string;
}

const typed: Readonly<Settings> = { theme: "dark" };
// typed.theme = "light"; // error TS2540: Cannot assign to 'theme' because it is a read-only property.

// Escaping the checker shows there is no runtime protection:
(typed as Settings).theme = "light";
console.log(typed.theme);

// Object.freeze protects at runtime (and returns Readonly<T> for the checker):
const frozen = Object.freeze({ theme: "dark" });
try {
  (frozen as Settings).theme = "light";
} catch {
  // in strict-mode code the assignment throws a TypeError; in sloppy mode it is ignored
}
console.log(frozen.theme, Object.isFrozen(frozen));`,
      expectedOutput: `light
dark true`,
      explanation: "`Readonly<T>` is erased, so a cast (or plain JavaScript caller) can still mutate the object. `Object.freeze` changes the object itself, and its TypeScript signature returns `Readonly<T>`, giving you both compile-time and runtime protection. Both are shallow: nested objects stay mutable.",
    },
    {
      id: "record-exhaustive",
      title: "Record over a union and Extract on a discriminated union",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `type AppEvent =
  | { type: "click"; x: number; y: number }
  | { type: "key"; key: string }
  | { type: "scroll"; offset: number };

type EventType = AppEvent["type"];                     // "click" | "key" | "scroll"
type PointerEvent = Extract<AppEvent, { type: "click" | "scroll" }>;

function countByType(events: AppEvent[]): Record<EventType, number> {
  // Leaving out any key here is a compile error, so new event types cannot be forgotten.
  const counts: Record<EventType, number> = { click: 0, key: 0, scroll: 0 };
  for (const event of events) counts[event.type]++;
  return counts;
}

const events: AppEvent[] = [
  { type: "click", x: 1, y: 2 },
  { type: "key", key: "Enter" },
  { type: "scroll", offset: 120 },
  { type: "click", x: 5, y: 9 },
];

const pointer = events.filter((e): e is PointerEvent => e.type !== "key");
console.log(countByType(events));
console.log(pointer.map((e) => e.type));`,
      expectedOutput: `{ click: 2, key: 1, scroll: 1 }
[ 'click', 'scroll', 'click' ]`,
      explanation: "`Record<EventType, number>` requires a key for every event type, so adding `\"focus\"` to the union makes the initializer a compile error until it is handled. `Extract` selects variants of the discriminated union by their tag; the type predicate makes `filter` return `PointerEvent[]` instead of `AppEvent[]`.",
    },
    {
      id: "function-utilities",
      title: "ReturnType, Parameters and Awaited for wrappers",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `async function fetchUser(id: string, includeRoles: boolean) {
  return { id, name: "Ada", roles: includeRoles ? ["admin"] : [] };
}

type FetchArgs = Parameters<typeof fetchUser>;           // [id: string, includeRoles: boolean]
type UserData = Awaited<ReturnType<typeof fetchUser>>;   // { id: string; name: string; roles: string[] }

// A generic wrapper that keeps the wrapped function's exact signature.
function withLogging<A extends unknown[], R>(name: string, fn: (...args: A) => R) {
  return (...args: A): R => {
    console.log("calling " + name + " with", args);
    return fn(...args);
  };
}

const loggedFetchUser = withLogging("fetchUser", fetchUser);
const args: FetchArgs = ["u1", true];
const user: UserData = await loggedFetchUser(...args);
console.log(user);`,
      expectedOutput: `calling fetchUser with [ 'u1', true ]
{ id: 'u1', name: 'Ada', roles: [ 'admin' ] }`,
      explanation: "`Parameters` and `ReturnType` read the inferred signature of `fetchUser`, so these aliases never go stale. `Awaited` unwraps the promise to the resolved object. `withLogging` infers `A` and `R` from the function it receives (the same mechanism `Parameters` uses internally with `infer`), so `loggedFetchUser` has exactly the original signature.",
    },
    {
      id: "dto-variants",
      title: "Real-world: entity, DTOs and a repository from one source type",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `interface Product {
  id: number;
  name: string;
  price: number;
  stock: number;
  createdAt: string;
}

type CreateProductDto = Omit<Product, "id" | "createdAt">;
type UpdateProductDto = Partial<CreateProductDto>;
type ProductSummary = Readonly<Pick<Product, "id" | "name" | "price">>;

class ProductRepository {
  private rows = new Map<number, Product>();
  private nextId = 1;

  create(dto: CreateProductDto): Product {
    const product: Product = { ...dto, id: this.nextId++, createdAt: "2025-01-01" };
    this.rows.set(product.id, product);
    return product;
  }

  update(id: number, dto: UpdateProductDto): Product | undefined {
    const current = this.rows.get(id);
    if (!current) return undefined;
    const updated: Product = { ...current, ...dto };
    this.rows.set(id, updated);
    return updated;
  }

  summaries(): ProductSummary[] {
    return [...this.rows.values()].map(({ id, name, price }) => ({ id, name, price }));
  }
}

const repo = new ProductRepository();
repo.create({ name: "Keyboard", price: 49, stock: 10 });
repo.create({ name: "Mouse", price: 19, stock: 0 });
console.log(repo.update(2, { stock: 25 }));
console.log(repo.update(99, { price: 1 }));
console.log(repo.summaries());`,
      expectedOutput: `{ name: 'Mouse', price: 19, stock: 25, id: 2, createdAt: '2025-01-01' }
undefined
[ { id: 1, name: 'Keyboard', price: 49 }, { id: 2, name: 'Mouse', price: 19 } ]`,
      explanation: "Every DTO is a transformation of `Product`: create inputs cannot supply server-generated fields, updates are partial, and summaries are read-only views. This is exactly how NestJS and tRPC codebases structure their types (NestJS even ships runtime equivalents such as `PartialType` and `OmitType` for DTO classes).",
    },
  ],

  internals: `### Mapped utilities are homomorphic

\`Partial\`, \`Required\`, \`Readonly\` and \`Pick\` map over \`keyof T\` (or a subset of it). Such **homomorphic** mapped types preserve the original properties' modifiers and documentation, and when \`T\` is an array or tuple they produce an array or tuple (\`Partial<[number, string]>\` is \`[number?, string?]\`). They also distribute over unions: \`Partial<A | B>\` is \`Partial<A> | Partial<B>\`.

### Conditional utilities distribute

\`Exclude<T, U>\` is a **distributive conditional type**: when \`T\` is a naked type parameter instantiated with a union, the checker evaluates the condition for every member and unions the results. \`never\` is the empty union, so members mapped to \`never\` vanish. Wrapping in brackets (\`[T] extends [U]\`) disables distribution, covered in the *Conditional types* lesson.

### \`Awaited\` and \`await\`

Before TypeScript 4.5, \`await\` on nested or thenable types was modelled ad hoc. \`Awaited<T>\` formalised it: it recursively unwraps any object with a callable \`then\` method, which is also how \`Promise.all\` and \`await\` are typed in the current lib files.

### Intrinsic types

\`NoInfer\`, \`Uppercase\`, \`Lowercase\`, \`Capitalize\` and \`Uncapitalize\` are declared with the \`intrinsic\` keyword: the compiler implements them directly because they cannot be expressed with other type features. Everything else is ordinary TypeScript you can read with "Go to Definition" in your editor.`,

  mistakes: [
    {
      title: "Trusting `Omit` to catch typos",
      explanation: "`Omit<T, K>` accepts any key, so a misspelled key removes nothing and no error is reported. Sensitive fields can leak into public types this way.",
      wrong: { language: "typescript", code: `type PublicUser = Omit<User, "pasword">; // compiles; passwordHash is still there` },
      right: { language: "typescript", code: `type StrictOmit<T, K extends keyof T> = Omit<T, K>;\ntype PublicUser = StrictOmit<User, "passwordHash">; // typos are now errors` },
    },
    {
      title: "Expecting Partial or Readonly to be deep",
      explanation: "Built-in modifiers only affect the top level. Nested objects keep their original modifiers, so `Readonly<State>` still allows `state.user.name = \"x\"`.",
      wrong: { language: "typescript", code: `const state: Readonly<{ user: { name: string } }> = { user: { name: "Ada" } };\nstate.user.name = "Grace"; // allowed: Readonly is shallow` },
      right: { language: "typescript", code: `type DeepReadonly<T> = { readonly [K in keyof T]: T[K] extends object ? DeepReadonly<T[K]> : T[K] };\nconst state: DeepReadonly<{ user: { name: string } }> = { user: { name: "Ada" } };\n// state.user.name = "Grace"; // error TS2540` },
    },
    {
      title: "Using `ReturnType` on an async function and forgetting `Awaited`",
      explanation: "The return type of an `async` function is a `Promise`. Using it as the data type leads to errors like `Property 'name' does not exist on type 'Promise<...>'`.",
      wrong: { language: "typescript", code: `type User = ReturnType<typeof fetchUser>; // Promise<{...}>` },
      right: { language: "typescript", code: `type User = Awaited<ReturnType<typeof fetchUser>>; // { ... }` },
    },
    {
      title: "Using `Record<string, T>` when keys are known",
      explanation: "`Record<string, T>` claims every string key exists, so `map.missing.x` type-checks and crashes. With known keys use a union; for dynamic keys enable `noUncheckedIndexedAccess` or use `Partial<Record<string, T>>` / `Map`.",
    },
  ],

  bestPractices: [
    "Define one canonical entity type and derive DTOs and views with `Omit`, `Pick`, `Partial` and `Readonly`.",
    "Use `Record<Union, V>` for lookup tables over finite unions: missing keys become compile errors.",
    "Prefer `Pick` (checked keys) over `Omit` (unchecked keys) for security-sensitive types, or define `StrictOmit`.",
    "Use `Awaited<ReturnType<typeof fn>>` to type data from async functions you do not own.",
    "Remember utilities are shallow and compile-time only; add `Object.freeze` or validation for runtime guarantees.",
  ],

  interview: [
    {
      question: "What is the difference between `Pick` and `Omit`?",
      answer: "`Pick<T, K>` keeps only the listed keys and requires them to be keys of `T`. `Omit<T, K>` removes the listed keys and is implemented as `Pick<T, Exclude<keyof T, K>>`; its `K` accepts any property key, so typos are not reported.",
      level: "beginner",
    },
    {
      question: "How is `Partial<T>` implemented?",
      answer: "As a homomorphic mapped type: `type Partial<T> = { [P in keyof T]?: T[P] }`. It iterates over every key of `T`, keeps the property type via indexed access and adds the `?` modifier. It is shallow and preserves `readonly` modifiers.",
      level: "intermediate",
    },
    {
      question: "How would you get the resolved data type of an async function you import from a library?",
      answer: "`Awaited<ReturnType<typeof fn>>`. `typeof fn` gets the function type, `ReturnType` extracts the `Promise<...>` with `infer`, and `Awaited` recursively unwraps it to the resolved value type.",
      level: "intermediate",
    },
    {
      question: "Why is `Exclude<\"a\" | \"b\" | \"c\", \"a\">` equal to `\"b\" | \"c\"`?",
      answer: "`Exclude<T, U> = T extends U ? never : T` is a distributive conditional type. For a union `T`, the condition is evaluated per member: `\"a\"` maps to `never`, `\"b\"` and `\"c\"` map to themselves, and `never` disappears from the resulting union.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "runtime-omit",
      title: "Implement `omit` to match `Omit<T, K>`",
      difficulty: "easy",
      language: "typescript",
      prompt: "Implement `omit<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Omit<T, K>` that returns a **new** object without the given keys. The original object must not be modified. (Using `K extends keyof T` makes this stricter than the built-in `Omit`.)",
      requirements: ["Return a new object", "Remove every key in `keys`", "Do not mutate the input"],
      input: `omit({ id: 1, name: "Ada", passwordHash: "x" }, ["passwordHash"])`,
      expectedOutput: "{ id: 1, name: 'Ada' }",
      starter: `function omit<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Omit<T, K> {
  return obj;
}
`,
      hints: [
        "Copy first: `const copy = { ...obj };`.",
        "Then `delete` each key from the copy (cast the copy to a mutable record if needed), or",
        "build the result with `Object.entries(obj).filter(([k]) => !keys.includes(k as K))`.",
      ],
      tests: [
        { description: "removes one key", call: `omit({ id: 1, name: "Ada", passwordHash: "x" }, ["passwordHash"])`, expected: { id: 1, name: "Ada" } },
        { description: "removes several keys", call: `omit({ a: 1, b: 2, c: 3 }, ["a", "c"])`, expected: { b: 2 } },
        { description: "does not mutate the input", call: `(() => { const u = { a: 1, b: 2 }; omit(u, ["a"]); return u; })()`, expected: { a: 1, b: 2 } },
        { description: "empty key list copies everything", call: `(() => { const u = { a: 1 }; const r = omit(u, []); return [r, r === u]; })()`, expected: [{ a: 1 }, false], hidden: true },
      ],
      solution: `function omit<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Omit<T, K> {
  const copy: Partial<T> = { ...obj };
  for (const key of keys) {
    delete copy[key];
  }
  return copy as Omit<T, K>;
}`,
      explanation: "The type signature promises `Omit<T, K>`, and the runtime implementation must keep that promise: copy, then delete. Typing the copy as `Partial<T>` makes `delete` legal under `strict` (you may only delete optional properties). The final assertion is the usual bridge between a runtime-built object and the computed type.",
    },
    {
      kind: "code",
      id: "memoize",
      title: "A memoize helper that preserves the signature",
      difficulty: "hard",
      language: "typescript",
      prompt: "Implement `memoize<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R`. The returned function caches results by the arguments (use `JSON.stringify(args)` as the cache key) and calls `fn` only once per distinct argument list.",
      requirements: ["The returned function has the same parameters and return type as `fn`", "Results are cached per argument list", "`fn` is not called again for cached arguments"],
      input: `const square = memoize((n: number) => n * n); square(3); square(3);`,
      expectedOutput: "fn called once, both calls return 9",
      starter: `function memoize<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  return fn;
}
`,
      hints: [
        "Create a `Map<string, R>` outside the returned function.",
        "Compute `const key = JSON.stringify(args)` inside it.",
        "Use `cache.has(key)` (not truthiness) so cached falsy results such as `0` are reused.",
      ],
      tests: [
        { description: "returns correct results", call: `(() => { const sq = memoize((n) => n * n); return [sq(3), sq(4)]; })()`, expected: [9, 16] },
        { description: "calls fn once per argument list", call: `(() => { let calls = 0; const sq = memoize((n) => { calls++; return n * n; }); sq(3); sq(3); sq(4); sq(3); return calls; })()`, expected: 2 },
        { description: "multiple arguments", call: `(() => { let calls = 0; const add = memoize((a, b) => { calls++; return a + b; }); return [add(1, 2), add(1, 2), add(2, 1), calls]; })()`, expected: [3, 3, 3, 2] },
        { description: "caches falsy results", call: `(() => { let calls = 0; const zero = memoize(() => { calls++; return 0; }); zero(); zero(); return calls; })()`, expected: 1, hidden: true },
      ],
      solution: `function memoize<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const cache = new Map<string, R>();
  return (...args: A): R => {
    const key = JSON.stringify(args);
    if (cache.has(key)) {
      return cache.get(key) as R;
    }
    const result = fn(...args);
    cache.set(key, result);
    return result;
  };
}`,
      explanation: "Capturing the parameter list as a tuple type `A` (exactly like `Parameters<F>`) and the result as `R` (like `ReturnType<F>`) means `memoize(fetchPrice)` has `fetchPrice`'s precise signature. Using `has` instead of a truthiness check correctly caches `0`, `\"\"` and `false`. `JSON.stringify` is a simple key strategy that works for primitive and plain-object arguments.",
    },
    {
      kind: "self-check",
      id: "resolve-utilities",
      title: "Resolve the utility types",
      difficulty: "medium",
      language: "typescript",
      prompt: `Write down what each alias resolves to.

\`\`\`ts
interface Task { id: number; title: string; done?: boolean; tags: string[] }
type Status = "open" | "closed" | "archived" | null;
declare function load(id: number, force?: boolean): Promise<Task[]>;

type A = Required<Pick<Task, "title" | "done">>;
type B = Omit<Task, "tags" | "id">;
type C = Exclude<Status, "archived" | null>;
type D = Parameters<typeof load>;
type E = Awaited<ReturnType<typeof load>>[number]["tags"];
type F = Record<Exclude<Status, null>, number>;
\`\`\``,
      requirements: ["Give the resolved type of each alias", "Note any modifier (optional, readonly) that changes"],
      hints: ["Work inside-out: resolve the inner utility first.", "`Parameters` returns a labelled tuple; `[number]` on an array type gives the element type."],
      checklist: [
        "A = `{ title: string; done: boolean }` (done is no longer optional)",
        "B = `{ title: string; done?: boolean }` (done keeps its `?`)",
        "C = `\"open\" | \"closed\"`",
        "D = `[id: number, force?: boolean]`",
        "E = `string[]`",
        "F = `{ open: number; closed: number; archived: number }`",
      ],
      solution: `type A = { title: string; done: boolean };
type B = { title: string; done?: boolean };
type C = "open" | "closed";
type D = [id: number, force?: boolean];
type E = string[];
type F = { open: number; closed: number; archived: number };`,
      explanation: "`Pick` preserves modifiers and `Required` then removes `?`. `Omit` (via `Pick`) also preserves `?`. `Exclude` distributes over the union and drops members assignable to `\"archived\" | null`. `Parameters` keeps parameter names and optionality in a labelled tuple. `Awaited<...>` gives `Task[]`, `[number]` gives `Task`, and `[\"tags\"]` gives `string[]`.",
    },
  ],

  quiz: [
    {
      id: "q-partial-shallow",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`Partial<{ db: { host: string; port: number } }>` allows `{ db: { host: \"x\" } }`.",
      answer: false,
      explanation: "`Partial` is shallow: `db` becomes optional, but if provided it must still be a full `{ host: string; port: number }`.",
    },
    {
      id: "q-omit-typo",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`type SafeUser = Omit<User, \"passwrd\">` compiles, but `SafeUser` still contains `password`. Why?",
      options: ["`Omit` is case-insensitive", "`Omit`'s key parameter is not constrained to `keyof T`, so unknown keys are silently accepted", "`Omit` only works with interfaces", "`password` is a reserved word"],
      answer: 1,
      explanation: "`Omit<T, K extends keyof any>` accepts any key. A typo removes nothing. Use `Pick` or a `StrictOmit<T, K extends keyof T>` helper.",
    },
    {
      id: "q-record-missing",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You add `\"refunded\"` to `type OrderStatus = \"paid\" | \"shipped\"`. Which declaration now fails to compile, forcing you to handle the new status?",
      options: ["`const colors: Record<string, string> = { paid: \"green\", shipped: \"blue\" }`", "`const colors: Record<OrderStatus, string> = { paid: \"green\", shipped: \"blue\" }`", "`const colors: Partial<Record<OrderStatus, string>> = { paid: \"green\" }`", "`const colors = { paid: \"green\", shipped: \"blue\" }`"],
      answer: 1,
      explanation: "`Record<OrderStatus, string>` requires every member of the union as a key, so the missing `refunded` key is an error. The other declarations accept missing keys.",
    },
    {
      id: "q-awaited-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `async function load() { return { count: 3 }; }\ntype Data = Awaited<ReturnType<typeof load>>;\nconst data: Data = await load();\nconsole.log(data.count * 2);` },
      options: ["6", "NaN", "Promise { <pending> }", "It does not compile"],
      answer: 0,
      explanation: "`Data` is `{ count: number }`. `await load()` resolves to `{ count: 3 }`, so the output is 6. The type alias is erased.",
    },
    {
      id: "q-exclude-extract",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Given `type U = \"a\" | \"b\" | 1 | 2`, which are correct? (Select all that apply)",
      options: ["`Extract<U, string>` is `\"a\" | \"b\"`", "`Exclude<U, number>` is `\"a\" | \"b\"`", "`Exclude<U, \"a\" | 1>` is `\"b\" | 2`", "`Extract<U, boolean>` is `U`"],
      answers: [0, 1, 2],
      explanation: "Both distribute over the union. `Extract<U, boolean>` keeps nothing, so it is `never`.",
    },
    {
      id: "q-instance-type",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which utility type gives the type of the object created by `new Service()` from the class value `Service`? Fill in: `type S = ______<typeof Service>;`",
      accepted: ["InstanceType"],
      explanation: "`InstanceType<typeof Service>` extracts the instance type from the constructor type. Its counterpart for constructor arguments is `ConstructorParameters`.",
    },
  ],

  recap: [
    "Utility types are built-in generic aliases that transform types: modifiers, selection, union filtering, function/class/promise extraction.",
    "`Partial`, `Required`, `Readonly`, `Pick`, `Omit` and `Record` are mapped types; they are shallow.",
    "`Exclude`, `Extract` and `NonNullable` filter unions by assignability, distributing over members.",
    "`ReturnType`, `Parameters`, `InstanceType` and `ConstructorParameters` use `infer`; `Awaited` unwraps promises recursively.",
    "`Omit` does not check its keys; `Record<Union, V>` enforces exhaustive keys.",
  ],

  flashcards: [
    { id: "fc-partial-impl", kind: "syntax", front: "Implementation of `Partial<T>`", back: "`{ [P in keyof T]?: T[P] }`" },
    { id: "fc-omit-impl", kind: "concept", front: "How is `Omit<T, K>` built?", back: "`Pick<T, Exclude<keyof T, K>>`, with `K extends keyof any` (unchecked keys)." },
    { id: "fc-async-data", kind: "syntax", front: "Resolved data type of `async function load()`", back: "`Awaited<ReturnType<typeof load>>`" },
    { id: "fc-record-union", kind: "concept", front: "Why use `Record<Status, string>` for a label table?", back: "Every member of the `Status` union is a required key, so new statuses cause compile errors until handled." },
    { id: "fc-readonly-runtime", kind: "mistake", front: "Does `Readonly<T>` prevent mutation at runtime?", back: "No. It is erased. Use `Object.freeze` (shallow) for runtime immutability." },
  ],

  references: [
    { label: "TypeScript Handbook: Utility types", url: "https://www.typescriptlang.org/docs/handbook/utility-types.html" },
    { label: "TypeScript lib source: lib.es5.d.ts", url: "https://github.com/microsoft/TypeScript/blob/main/src/lib/es5.d.ts" },
    { label: "TypeScript 4.5 release notes: The Awaited type", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-5.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const typeOperators: Module = {
  slug: "type-operators",
  title: "Type Operators and Utility Types",
  level: "advanced",
  introduction: "So far you have written types by hand. This module teaches you to **compute** them: `keyof` turns an object type into a union of its keys, the `typeof` type query captures the type of a value, indexed access types look up property and element types, and the built-in utility types (`Partial`, `Pick`, `Omit`, `Record`, `ReturnType`, `Awaited` and friends) derive whole variants of existing types. Together they let one source of truth drive every related type in a codebase, and they are the stepping stone to writing your own mapped and conditional types in the next module.",
  objectives: [
    "Derive types from values with `typeof`, `as const`, `keyof` and indexed access",
    "Use built-in utility types to create DTOs, views and lookup tables from one entity type",
    "Extract parameter, return, instance and awaited types from functions and classes",
    "Explain how utility types are implemented with mapped and conditional types",
  ],
  lessons: [keyofTypeofIndexedAccess, utilityTypes],
  quiz: [
    {
      id: "m7-derive-union",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Given `const SIZES = [\"s\", \"m\", \"l\"] as const`, which type is `\"s\" | \"m\" | \"l\"`?",
      options: ["`keyof typeof SIZES`", "`(typeof SIZES)[number]`", "`typeof SIZES`", "`SIZES[number]`"],
      answer: 1,
      optionNotes: ["`keyof` of a tuple gives indexes and array methods, not elements.", null, "That is the readonly tuple type itself.", "`SIZES` is a value; you need `typeof SIZES` first."],
      explanation: "`typeof SIZES` is `readonly [\"s\", \"m\", \"l\"]`; indexing with `number` gives the union of its elements.",
    },
    {
      id: "m7-typeof-positions",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`type T = typeof x` produces JavaScript code that runs `typeof x` at runtime.",
      answer: false,
      explanation: "In a type position `typeof` is a compile-time type query and is erased completely.",
    },
    {
      id: "m7-dto",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need an update DTO where every field of `User` except `id` is optional. Which type is correct?",
      options: ["`Partial<User>`", "`Omit<Partial<User>, \"id\">` or `Partial<Omit<User, \"id\">>`", "`Pick<User, \"id\">`", "`Required<Omit<User, \"id\">>`"],
      answer: 1,
      explanation: "Remove `id` and make the rest optional; the order of `Partial` and `Omit` does not matter here. `Partial<User>` would still allow sending `id`.",
    },
    {
      id: "m7-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `const LIMITS = { free: 3, pro: 50 } as const;\ntype Plan = keyof typeof LIMITS;\nfunction limit(plan: Plan) { return LIMITS[plan]; }\nconsole.log(limit("pro"), Object.keys(LIMITS).length);` },
      options: ["50 2", "pro 2", "50 undefined", "It does not compile"],
      answer: 0,
      explanation: "`Plan` is `\"free\" | \"pro\"`; `LIMITS[\"pro\"]` is 50, and the object has two keys at runtime.",
    },
    {
      id: "m7-impl",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Which definition matches the built-in `Exclude<T, U>`?",
      options: ["`{ [P in keyof T]: P extends U ? never : T[P] }`", "`T extends U ? never : T`", "`T & U`", "`Pick<T, Exclude<keyof T, U>>`"],
      answer: 1,
      explanation: "`Exclude` is a distributive conditional type; for a union `T`, members assignable to `U` become `never` and disappear. The last option is `Omit`.",
    },
    {
      id: "m7-awaited",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "For `async function f(a: string, b?: number) { return [1, 2]; }`, which are correct? (Select all that apply)",
      options: ["`ReturnType<typeof f>` is `Promise<number[]>`", "`Awaited<ReturnType<typeof f>>` is `number[]`", "`Parameters<typeof f>` is `[a: string, b?: number]`", "`ReturnType<f>` is valid syntax"],
      answers: [0, 1, 2],
      explanation: "`ReturnType` needs a type, so you must write `typeof f`; `ReturnType<f>` is an error because `f` is a value.",
    },
  ],
  assignment: {
    title: "Type an API client from a single route table",
    brief: "Build a small typed client for a REST API where all route information lives in one `as const` object. Every type the client uses (route names, methods, parameters, response types) must be derived from that object and from a few entity interfaces, never written twice.",
    requirements: [
      "Declare `const ROUTES = { listUsers: { method: \"GET\", path: \"/users\" }, ... } as const` with at least four routes",
      "Derive `RouteName` with `keyof typeof` and `Method` with indexed access",
      "Define `User` once and derive `CreateUserDto`, `UpdateUserDto` and `PublicUser` with utility types",
      "Implement `request<N extends RouteName>(name: N, body?: ...)` against a fake in-memory backend and type its result with a `Record<RouteName, ...>` response map",
    ],
    acceptanceCriteria: [
      "Adding a route to `ROUTES` without updating the response map is a compile error",
      "Calling `request(\"lsitUsers\")` or passing a body with unknown fields is a compile error",
      "`PublicUser` cannot contain `passwordHash` and that is enforced by a checked-keys omit",
      "A demo script logs results for each route and type-checks with `tsc --noEmit --strict`",
    ],
    stretchGoals: ["Use `Awaited<ReturnType<typeof request>>` in a React-style hook signature", "Freeze `ROUTES` with `Object.freeze` and explain what changes and what does not"],
  },
  summary: [
    "`keyof`, the `typeof` type query and indexed access compute types from types and values.",
    "`as const` data plus derived types gives a single source of truth.",
    "Utility types derive variants (`Partial`, `Pick`, `Omit`, `Record`, `Readonly`) and filter unions (`Exclude`, `Extract`, `NonNullable`).",
    "`ReturnType`, `Parameters`, `Awaited`, `InstanceType` and `ConstructorParameters` extract types from functions, promises and classes.",
    "Utility types are erased, shallow, and built from mapped and conditional types you will write yourself next.",
  ],
};

export default typeOperators;
