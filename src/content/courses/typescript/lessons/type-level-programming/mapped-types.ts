import type { Lesson } from "@/types/content";

const mappedTypes: Lesson = {
  slug: "mapped-types",
  title: "Mapped Types: Transforming Every Property of a Type",
  level: "advanced",
  minutes: 35,
  summary: "Build new object types by iterating over keys with `[K in keyof T]`, changing modifiers, remapping and filtering keys.",
  objectives: [
    "Write mapped types with `[K in Keys]: ...` and explain how they iterate over a union of keys",
    "Add and remove `readonly` and `?` modifiers with `+` and `-`",
    "Rename and filter keys with `as` clauses",
    "Re-implement `Partial`, `Required`, `Readonly`, `Pick` and `Record`",
  ],
  keyConcepts: ["Mapped type", "keyof", "Homomorphic mapped type", "Modifiers (+/- readonly, ?)", "Key remapping with as", "Filtering keys with never", "Record"],

  what: `A **mapped type** creates a new object type by looping over a union of keys and computing a property type for each one:

\`\`\`ts
type Flags<T> = { [K in keyof T]: boolean };
\`\`\`

For every key \`K\` in \`keyof T\`, the new type has a property \`K\` of type \`boolean\`. It is the type-level version of \`Object.fromEntries(Object.keys(obj).map(...))\`.

Mapped types can also change property **modifiers** (\`readonly\`, optional \`?\`), **rename** keys with an \`as\` clause, and **drop** keys by mapping them to \`never\`. The built-in utilities \`Partial\`, \`Required\`, \`Readonly\`, \`Pick\` and \`Record\` are all one-line mapped types.`,

  why: `Applications constantly need variations of the same shape: a \`User\` for reading, a \`Partial<User>\` for PATCH requests, a \`Readonly<User>\` for state that must not be mutated, a form-state type where every field becomes \`{ value, error, touched }\`, a validation-errors type with an optional message per field.

Writing those by hand duplicates every property and drifts out of sync as soon as someone adds a field. A mapped type **derives** the variation from the source type, so adding \`phone\` to \`User\` automatically adds it to the patch type, the form state and the errors object, and the compiler points at every place that must handle it.`,

  how: `When the checker resolves \`{ [K in Keys as NewKey]: PropType }\`:

1. It evaluates \`Keys\` to a union of property keys (strings, numbers, symbols, or template literal patterns).
2. For each member \`K\` it computes the property name (the \`as\` clause if present, otherwise \`K\`) and the property type \`PropType\` with \`K\` substituted.
3. If the \`as\` clause produces \`never\`, the property is skipped; this is how filtering works.
4. If the mapped type is **homomorphic**, meaning it maps over \`keyof T\` for some type \`T\`, the original property's \`readonly\` and \`?\` modifiers are copied, then adjusted by any \`+\`/\`-\` modifiers you wrote.

Homomorphic mapped types also have special behaviour: applied to an array or tuple type they produce an array or tuple, and applied to a primitive they return the primitive unchanged. Like every type construct, mapped types are erased; the runtime code that builds such objects is ordinary JavaScript.`,

  subtopics: [
    {
      title: "Iterating over keys: keyof and unions",
      body: `The \`in\` clause accepts any union of keys, not only \`keyof T\`. \`{ [K in "a" | "b"]: number }\` is \`{ a: number; b: number }\`, which is exactly how \`Record<K, V>\` works. Inside the body, \`T[K]\` (an indexed access type) gives the original type of property \`K\`, so \`{ [K in keyof T]: T[K] }\` copies a type, and \`{ [K in keyof T]: T[K] | null }\` makes every property nullable.`,
      code: {
        language: "typescript",
        code: `type MyRecord<K extends PropertyKey, V> = { [P in K]: V };
type Nullable<T> = { [K in keyof T]: T[K] | null };

interface User { id: number; name: string }
type Scores = MyRecord<"alice" | "bob", number>; // { alice: number; bob: number }
type MaybeUser = Nullable<User>;                  // { id: number | null; name: string | null }`,
      },
    },
    {
      title: "Modifiers: readonly and ?",
      body: `Inside a mapped type you can add or remove modifiers. A bare \`readonly\` or \`?\` means \`+readonly\` / \`+?\`. A minus removes the modifier: \`-readonly\` makes properties writable and \`-?\` makes optional properties required (and also strips \`undefined\` that came only from the \`?\`).

Remember that \`readonly\` is compile-time only and **shallow**: \`Readonly<User>\` stops \`user.name = "x"\` in the checker, but nested objects remain writable and nothing is frozen at runtime. Use \`Object.freeze\` when you need runtime immutability.`,
      code: {
        language: "typescript",
        code: `type MyPartial<T> = { [K in keyof T]?: T[K] };
type MyRequired<T> = { [K in keyof T]-?: T[K] };
type MyReadonly<T> = { readonly [K in keyof T]: T[K] };
type Mutable<T> = { -readonly [K in keyof T]: T[K] };

interface Settings { readonly theme: string; fontSize?: number }
type S1 = MyRequired<Settings>; // { readonly theme: string; fontSize: number }
type S2 = Mutable<Settings>;    // { theme: string; fontSize?: number }`,
      },
    },
    {
      title: "Key remapping with as (TypeScript 4.1+)",
      body: `An \`as\` clause after the key variable computes a new key. Combined with template literal types and the intrinsic string types, it can rename keys (\`get\${Capitalize<K>}\`). If the \`as\` expression resolves to \`never\`, the key is removed, which gives a clean way to **filter** properties by name or by value type.

Note that \`K\` from \`keyof T\` may be \`string | number | symbol\`; use \`string & K\` (or \`Extract<K, string>\`) before putting it into a template literal.`,
      code: {
        language: "typescript",
        code: `type Getters<T> = { [K in keyof T as \`get\${Capitalize<string & K>}\`]: () => T[K] };
type OmitByValue<T, V> = { [K in keyof T as T[K] extends V ? never : K]: T[K] };

interface Person { name: string; age: number; greet: () => void }
type G = Getters<Person>;
// { getName: () => string; getAge: () => number; getGreet: () => () => void }
type Data = OmitByValue<Person, Function>; // { name: string; age: number }`,
      },
    },
    {
      title: "Homomorphic mapped types, arrays and Pick",
      body: `A mapped type of the form \`{ [K in keyof T]: ... }\` where \`T\` is a type parameter is **homomorphic**: it preserves modifiers and maps arrays and tuples element by element. \`Pick<T, K extends keyof T> = { [P in K]: T[P] }\` is also treated as homomorphic because \`K\` is constrained to \`keyof T\`, so picked properties keep their \`readonly\`/\`?\` modifiers.

By contrast, \`Record<K, V>\` is not homomorphic: it starts from an arbitrary key union and has no source properties whose modifiers could be copied.`,
      code: {
        language: "typescript",
        code: `type Boxed<T> = { [K in keyof T]: { value: T[K] } };

type B1 = Boxed<[string, number]>; // [{ value: string }, { value: number }]
type B2 = Boxed<string[]>;         // { value: string }[]

type MyPick<T, K extends keyof T> = { [P in K]: T[P] };
interface Todo { readonly id: number; title: string; done?: boolean }
type Preview = MyPick<Todo, "id" | "done">; // { readonly id: number; done?: boolean }`,
      },
    },
  ],

  syntax: {
    body: "The full mapped-type syntax. Every part except the key variable and property type is optional.",
    code: {
      language: "typescript",
      code: `type Mapped<T> = {
  // modifiers   key variable  key source      remap/filter              property type
  -readonly      [K           in keyof T       as Exclude<K, "secret">]-?: T[K];
};

// Common shapes
type Copy<T>      = { [K in keyof T]: T[K] };
type Opt<T>       = { [K in keyof T]?: T[K] };
type Frozen<T>    = { readonly [K in keyof T]: T[K] };
type Dict<K extends PropertyKey, V> = { [P in K]: V };
type Renamed<T>   = { [K in keyof T as \`old_\${string & K}\`]: T[K] };`,
    },
  },

  examples: [
    {
      id: "partial-update",
      title: "Partial updates for a PATCH endpoint",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `interface User {
  id: number;
  name: string;
  email: string;
}

// Partial<Omit<User, "id">> = { name?: string; email?: string }
type UserPatch = Partial<Omit<User, "id">>;

function applyPatch(user: User, patch: UserPatch): User {
  return { ...user, ...patch };
}

const ada: User = { id: 1, name: "Ada", email: "ada@old.dev" };
console.log(applyPatch(ada, { email: "ada@new.dev" }));
console.log(applyPatch(ada, {}));
// applyPatch(ada, { id: 2 });
// error TS2353: Object literal may only specify known properties, and 'id' does not exist in the patch type.`,
      expectedOutput: `{ id: 1, name: 'Ada', email: 'ada@new.dev' }
{ id: 1, name: 'Ada', email: 'ada@old.dev' }`,
      explanation: "`Partial` is the mapped type `{ [K in keyof T]?: T[K] }`. Combined with `Omit`, it describes exactly what a client may send: any subset of the editable fields, and never the id. If `User` gains a field, the patch type gains it too.",
    },
    {
      id: "form-state",
      title: "Deriving form state for every field",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `interface SignupForm {
  email: string;
  age: number;
}

type FieldState<T> = { value: T; touched: boolean; error?: string };
// { email: FieldState<string>; age: FieldState<number> }
type FormState<T> = { [K in keyof T]: FieldState<T[K]> };

function initForm<T extends object>(values: T): FormState<T> {
  const state = {} as FormState<T>;
  for (const key of Object.keys(values) as (keyof T)[]) {
    state[key] = { value: values[key], touched: false };
  }
  return state;
}

const form = initForm<SignupForm>({ email: "", age: 18 });
form.email.touched = true;
form.email.error = "Email is required";
console.log(form.email);
console.log(form.age);`,
      expectedOutput: `{ value: '', touched: true, error: 'Email is required' }
{ value: 18, touched: false }`,
      explanation: "`FormState<T>` maps every field to a `FieldState` whose `value` keeps the original type (`form.age.value` is `number`). `Object.keys` returns `string[]` (objects can have extra keys at runtime), so we cast to `(keyof T)[]` once, inside the helper, where we know the input object came from `T`.",
    },
    {
      id: "getters-remap",
      title: "Key remapping: generating getters",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `type Getters<T> = {
  [K in keyof T as \`get\${Capitalize<string & K>}\`]: () => T[K];
};

function makeGetters<T extends Record<string, unknown>>(obj: T): Getters<T> {
  const result: Record<string, () => unknown> = {};
  for (const key of Object.keys(obj)) {
    const name = "get" + key[0].toUpperCase() + key.slice(1);
    result[name] = () => obj[key];
  }
  return result as Getters<T>;
}

const getters = makeGetters({ name: "Ada", year: 1815 });
// typeof getters: { getName: () => string; getYear: () => number }
console.log(Object.keys(getters));
console.log(getters.getName(), getters.getYear());`,
      expectedOutput: `[ 'getName', 'getYear' ]
Ada 1815`,
      explanation: "The `as` clause renames each key with a template literal and the `Capitalize` intrinsic. The runtime loop performs the same transformation on strings. TypeScript cannot check that the string manipulation matches the type, so the result is cast once at the end and the behaviour is verified by running it.",
    },
    {
      id: "filter-by-value",
      title: "Real-world: selecting only the serialisable fields",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `// Keep keys whose value is not a function
type DataKeys<T> = { [K in keyof T]: T[K] extends (...args: any[]) => any ? never : K }[keyof T];
type DataOnly<T> = Pick<T, DataKeys<T>>;

class Cart {
  items: string[] = ["book", "pen"];
  coupon: string | null = null;
  total() {
    return this.items.length * 10;
  }
}

// DataOnly<Cart> = { items: string[]; coupon: string | null }
function toJSON<T extends object>(obj: T): DataOnly<T> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value !== "function") out[key] = value;
  }
  return out as DataOnly<T>;
}

console.log(toJSON(new Cart()));`,
      expectedOutput: "{ items: [ 'book', 'pen' ], coupon: null }",
      explanation: "`DataKeys` maps each key to itself or `never`, then indexes the result with `[keyof T]` to collect the surviving keys as a union (`\"items\" | \"coupon\"`); `never` disappears from unions. Methods live on the prototype, so `Object.entries` never sees `total` anyway, but the filter also removes function-valued instance properties such as arrow-function fields.",
    },
  ],

  internals: `### How mapped types are resolved

- A mapped type is represented by a \`MappedType\` object holding the type parameter (\`K\`), its constraint (\`keyof T\`), an optional name type (the \`as\` clause) and the template (\`T[K]\`). It is **resolved lazily**: members are only computed when something accesses them.
- **Homomorphism detection.** If the constraint is \`keyof T\` (or a type parameter constrained to \`keyof T\`), the checker records \`T\` as the *modifiers type* and copies \`readonly\`/optional flags from it. When \`T\` is instantiated with an array or tuple, the checker produces an array or tuple; with a primitive, it returns the primitive.
- **Generic mapped types are deferred.** \`Partial<T>\` inside a generic function stays symbolic. This is why assigning \`{}\` to \`Partial<T>\` works (all optional) but building a \`FormState<T>\` requires a cast: the checker cannot iterate keys that are not yet known.
- **Reverse inference.** When you call a function with a parameter of type \`Readonly<T>\` or another homomorphic mapped type, the checker can *reverse* the mapping to infer \`T\` from the argument.

At runtime there is nothing to resolve: objects are built by ordinary loops over \`Object.keys\` / \`Object.entries\`, which is why the examples pair each mapped type with an explicit runtime transformation.`,

  mistakes: [
    {
      title: "Assuming Readonly freezes objects or is deep",
      explanation: "`readonly` is erased at runtime and only applies to the top level. Nested objects stay writable in the type system, and nothing is frozen in JavaScript.",
      wrong: { language: "typescript", code: `const cfg: Readonly<{ db: { host: string } }> = { db: { host: "a" } };\ncfg.db.host = "b"; // allowed: readonly is shallow` },
      right: { language: "typescript", code: `type DeepReadonly<T> = { readonly [K in keyof T]: T[K] extends object ? DeepReadonly<T[K]> : T[K] };\nconst cfg = Object.freeze({ db: Object.freeze({ host: "a" }) }); // runtime immutability too` },
    },
    {
      title: "Putting keyof T directly into a template literal",
      explanation: "`keyof T` can include `number` and `symbol`, which are not allowed in template literal positions.",
      wrong: { language: "typescript", code: `type G<T> = { [K in keyof T as \`get\${K}\`]: T[K] };\n// error TS2322: Type 'K' is not assignable to type 'string | number | bigint | boolean | null | undefined'.\n//   Type 'keyof T' is not assignable to type 'string | number | bigint | boolean | null | undefined'.` },
      right: { language: "typescript", code: `type G<T> = { [K in keyof T as \`get\${string & K}\`]: T[K] };` },
    },
    {
      title: "Using Record<string, V> when keys are known",
      explanation: "`Record<string, V>` claims every string key exists, so `obj.typo` has type `V` instead of an error (unless `noUncheckedIndexedAccess` is on). Use a union of literal keys when the set of keys is fixed.",
      wrong: { language: "typescript", code: `const limits: Record<string, number> = { free: 10, pro: 100 };\nlimits.enterprise.toFixed(); // compiles, crashes at runtime` },
      right: { language: "typescript", code: `const limits: Record<"free" | "pro", number> = { free: 10, pro: 100 };\n// limits.enterprise -> error TS2339: Property 'enterprise' does not exist` },
    },
  ],

  bestPractices: [
    "Derive variants (`Partial`, `Readonly`, form state, error maps) from one source type instead of copying properties.",
    "Use `Record<Union, V>` for exhaustive lookup tables: adding a union member forces you to add an entry.",
    "Filter keys with `as ... ? never : K` rather than chaining many `Omit`s.",
    "Keep the runtime transformation next to the mapped type and test it; the compiler cannot verify that loops over `Object.keys` match the type.",
    "Pair `Readonly` with `Object.freeze` (or an immutable data library) when immutability must hold at runtime.",
  ],

  interview: [
    {
      question: "How is `Partial<T>` implemented?",
      answer: "`type Partial<T> = { [P in keyof T]?: T[P] };` It is a homomorphic mapped type that iterates over every key of `T` and adds the optional modifier, keeping each property's original type.",
      level: "intermediate",
    },
    {
      question: "What is a homomorphic mapped type and why does it matter?",
      answer: "A mapped type over `keyof T` for some type `T` (or a key type constrained to `keyof T`, like in `Pick`). The checker preserves the original `readonly` and optional modifiers, maps arrays and tuples to arrays and tuples, passes primitives through, and can reverse-infer `T` from arguments. Non-homomorphic mapped types like `Record<K, V>` do none of that.",
      level: "advanced",
    },
    {
      question: "How do you remove properties of a certain value type from an object type?",
      answer: "Use key remapping with a conditional: `{ [K in keyof T as T[K] extends V ? never : K]: T[K] }`. Keys mapped to `never` are dropped. Before TypeScript 4.1, the pattern was to compute the key union with `{ [K in keyof T]: ... ? never : K }[keyof T]` and then `Pick`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "implement-mapped-utilities",
      title: "Write mapped utility types",
      difficulty: "medium",
      language: "typescript",
      prompt: `Implement the following and state what each test type resolves to.

\`\`\`ts
interface Product { readonly id: number; title: string; price?: number; save(): void }

type Setters<T> = /* setTitle(value: string): void, ... for every key */;
type PickByValue<T, V> = /* keep only keys whose value type extends V */;
type Writable<T> = /* remove readonly from all keys */;
type ErrorMap<T> = /* every key optional, value string */;

type A = Setters<Pick<Product, "title">>;
type B = PickByValue<Product, number | undefined>;
type C = Writable<Pick<Product, "id">>;
type D = ErrorMap<Pick<Product, "title" | "price">>;
\`\`\``,
      requirements: ["Use key remapping for `Setters` and `PickByValue`", "Use `-readonly` in `Writable`", "Use `?` in `ErrorMap`"],
      hints: [
        "Setters: `[K in keyof T as \\`set\\${Capitalize<string & K>}\\`]: (value: T[K]) => void`.",
        "PickByValue: `as T[K] extends V ? K : never`.",
        "Optional properties include `undefined` in `T[K]` under strict mode, so `price` matches `number | undefined`.",
      ],
      checklist: [
        "`A` is `{ setTitle: (value: string) => void }`",
        "`B` is `{ readonly id: number; price?: number }` (modifiers preserved)",
        "`C` is `{ id: number }`",
        "`D` is `{ title?: string; price?: string }`",
      ],
      solution: `type Setters<T> = { [K in keyof T as \`set\${Capitalize<string & K>}\`]: (value: T[K]) => void };
type PickByValue<T, V> = { [K in keyof T as T[K] extends V ? K : never]: T[K] };
type Writable<T> = { -readonly [K in keyof T]: T[K] };
type ErrorMap<T> = { [K in keyof T]?: string };`,
      explanation: "All four are homomorphic (they map over `keyof T`), so modifiers are preserved unless explicitly changed. Key remapping keeps them homomorphic too, which is why `B` keeps `readonly id` and `price?`.",
    },
    {
      kind: "code",
      id: "map-values",
      title: "A typed mapValues",
      difficulty: "medium",
      language: "typescript",
      prompt: "Implement `mapValues<T extends object, R>(obj: T, fn: (value: T[keyof T], key: keyof T) => R): { [K in keyof T]: R }` that returns a new object with the same own enumerable keys and every value transformed by `fn`. Do not mutate `obj`.",
      requirements: ["Preserve keys and their order", "Pass both value and key to `fn`", "Return a new object"],
      input: "mapValues({ a: 1, b: 2 }, (v) => v * 10)",
      expectedOutput: "{ a: 10, b: 20 }",
      starter: `function mapValues<T extends object, R>(
  obj: T,
  fn: (value: T[keyof T], key: keyof T) => R,
): { [K in keyof T]: R } {
  return obj as any;
}
`,
      hints: [
        "Loop over `Object.keys(obj) as (keyof T)[]`.",
        "Build a `Partial<Record<keyof T, R>>` or `{} as { [K in keyof T]: R }` and assign each key.",
      ],
      tests: [
        { description: "multiplies values", call: "mapValues({ a: 1, b: 2 }, (v) => v * 10)", expected: { a: 10, b: 20 } },
        { description: "receives keys", call: "mapValues({ x: 0, y: 0 }, (_v, k) => k)", expected: { x: "x", y: "y" } },
        { description: "does not mutate", call: "(() => { const o = { a: 1 }; mapValues(o, (v) => v + 1); return o; })()", expected: { a: 1 } },
        { description: "empty object", call: "mapValues({}, () => 1)", expected: {}, hidden: true },
      ],
      solution: `function mapValues<T extends object, R>(
  obj: T,
  fn: (value: T[keyof T], key: keyof T) => R,
): { [K in keyof T]: R } {
  const out = {} as { [K in keyof T]: R };
  for (const key of Object.keys(obj) as (keyof T)[]) {
    out[key] = fn(obj[key], key);
  }
  return out;
}`,
      explanation: "The return type is a homomorphic mapped type: same keys as `T`, every value `R`. The runtime loop mirrors it. The `as (keyof T)[]` cast is the usual bridge because `Object.keys` is deliberately typed as `string[]` (objects may carry extra keys at runtime).",
    },
    {
      kind: "code",
      id: "pick-keys",
      title: "Runtime pick with a typed result",
      difficulty: "easy",
      language: "typescript",
      prompt: "Implement `pick<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Pick<T, K>` returning a new object containing only the listed keys that exist on `obj`.",
      requirements: ["Return only the requested keys", "Skip keys that are not present on the object", "Do not mutate the input"],
      input: `pick({ id: 1, name: "Ada", role: "admin" }, ["id", "name"])`,
      expectedOutput: "{ id: 1, name: 'Ada' }",
      starter: `function pick<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Pick<T, K> {
  return obj;
}
`,
      hints: ["Start from `{} as Pick<T, K>`.", "Use `key in obj` to skip missing optional keys."],
      tests: [
        { description: "picks two keys", call: `pick({ id: 1, name: "Ada", role: "admin" }, ["id", "name"])`, expected: { id: 1, name: "Ada" } },
        { description: "empty key list", call: "pick({ a: 1 }, [])", expected: {} },
        { description: "missing optional key is skipped", call: `pick({ a: 1 }, ["a", "b"])`, expected: { a: 1 }, hidden: true },
      ],
      solution: `function pick<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Pick<T, K> {
  const out = {} as Pick<T, K>;
  for (const key of keys) {
    if (key in obj) out[key] = obj[key];
  }
  return out;
}`,
      explanation: "`K extends keyof T` means callers can only request real keys, and `Pick<T, K>` precisely describes the result. Because `Pick` is homomorphic, readonly and optional modifiers of the picked properties are kept.",
    },
  ],

  quiz: [
    {
      id: "q-required",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is `R`?",
      code: { language: "typescript", code: `interface Opts { readonly a?: string; b: number }\ntype R = { -readonly [K in keyof Opts]-?: Opts[K] };` },
      options: ["{ a?: string; b: number }", "{ a: string; b: number }", "{ readonly a: string; b: number }", "{ a: string | undefined; b: number }"],
      answer: 1,
      explanation: "`-readonly` removes readonly and `-?` removes optionality (and the `undefined` that came from it), giving `{ a: string; b: number }`.",
    },
    {
      id: "q-never-filter",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In a mapped type, a key whose `as` clause resolves to `never` is removed from the result.",
      answer: true,
      explanation: "That is the standard filtering technique: `as Cond ? never : K`.",
    },
    {
      id: "q-tuple-homomorphic",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "Given `type Opt<T> = { [K in keyof T]: T[K] | null }`, what is `Opt<[string, number]>`?",
      options: ["{ 0: string | null; 1: number | null; length: ... }", "[string | null, number | null]", "(string | number | null)[]", "never"],
      answer: 1,
      explanation: "Homomorphic mapped types applied to a tuple produce a tuple, mapping only the element positions.",
    },
    {
      id: "q-record",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which built-in utility type is defined as `{ [P in K]: T }`?",
      accepted: ["Record", "Record<K, T>", "Record<K,T>"],
      explanation: "`Record<K extends keyof any, T> = { [P in K]: T }`.",
    },
    {
      id: "q-readonly-runtime",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A value typed `Readonly<State>` is passed to a JavaScript library that sets `state.count = 5`. What happens at runtime?",
      options: ["A TypeError is thrown", "The assignment succeeds", "The assignment is silently ignored", "TypeScript inserts a runtime guard"],
      answer: 1,
      explanation: "`readonly` exists only in the type checker. The object is a normal mutable object unless it was frozen with `Object.freeze`.",
    },
  ],

  recap: [
    "`{ [K in Keys]: Type }` builds an object type by iterating over a union of keys.",
    "`+`/`-` adjust `readonly` and `?`; homomorphic mapped types copy the source modifiers.",
    "`as` remaps keys; mapping a key to `never` filters it out.",
    "Partial, Required, Readonly, Pick and Record are one-line mapped types.",
    "Mapped types are erased; pair them with runtime loops and test that both agree.",
  ],

  flashcards: [
    { id: "fc-mapped-syntax", kind: "syntax", front: "Make every property optional", back: "`{ [K in keyof T]?: T[K] }` (that is `Partial<T>`)" },
    { id: "fc-minus", kind: "syntax", front: "Remove readonly / optional in a mapped type", back: "`-readonly [K in keyof T]-?: T[K]`" },
    { id: "fc-remap", kind: "concept", front: "Key remapping", back: "`[K in keyof T as NewKey]` renames keys; `as never` removes them (TS 4.1+)." },
    { id: "fc-homomorphic", kind: "definition", front: "Homomorphic mapped type", back: "A mapped type over `keyof T`: preserves modifiers, maps tuples/arrays to tuples/arrays, passes primitives through." },
    { id: "fc-readonly-shallow", kind: "mistake", front: "Does `Readonly<T>` protect nested objects?", back: "No. It is shallow and compile-time only. Use a recursive DeepReadonly type and `Object.freeze` for runtime." },
  ],

  references: [
    { label: "TypeScript Handbook: Mapped Types", url: "https://www.typescriptlang.org/docs/handbook/2/mapped-types.html" },
    { label: "TypeScript Handbook: Utility Types", url: "https://www.typescriptlang.org/docs/handbook/utility-types.html" },
    { label: "TypeScript 4.1 release notes: key remapping", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-1.html" },
  ],
};

export default mappedTypes;
