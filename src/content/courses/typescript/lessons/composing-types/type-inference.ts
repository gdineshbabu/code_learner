import type { Lesson } from "@/types/content";

const typeInference: Lesson = {
  slug: "type-inference",
  title: "Type Inference: Widening, Contextual Typing and satisfies",
  level: "beginner",
  minutes: 35,
  summary: "How TypeScript works out types you did not write, why literals widen, how context flows into callbacks, and how `satisfies` checks a value without changing its inferred type.",
  objectives: [
    "Predict the inferred type of variables, arrays, objects and function return values",
    "Explain literal widening and how `const`, annotations and `as const` affect it",
    "Use contextual typing to avoid redundant annotations in callbacks",
    "Use `satisfies` to validate a value against a type while keeping its precise inferred type",
    "Decide when an explicit annotation is better than inference",
  ],
  keyConcepts: ["Type inference", "Literal widening", "Best common type", "Contextual typing", "Return type inference", "satisfies operator", "Annotation vs inference"],

  what: `**Type inference** is the compiler's ability to work out a type from the code itself, without an annotation. In \`let count = 0\`, TypeScript infers \`count: number\` from the initialiser. Most of the types in a well-written TypeScript program are inferred, not written.

Inference happens in several directions:

- **From values to declarations**: initialisers decide variable types; \`return\` statements decide a function's return type.
- **From context to values (contextual typing)**: when a function expression is passed where a known function type is expected, its parameters get their types from that expectation.

The \`satisfies\` operator (TypeScript 4.9) adds a third tool: it **checks** that an expression matches a type, but keeps the **inferred** (more precise) type of the expression instead of replacing it with the annotated one.`,

  why: `Annotating everything makes code noisy and harder to change: every edit to a value would require editing its annotation too. Good inference gives you full type safety with code that looks almost like JavaScript.

But inference is not magic: it follows rules, and when you do not know them you get surprises such as a variable typed \`string\` when you expected \`"dark" | "light"\`, an array typed \`(string | number)[]\` instead of a tuple, or a config object whose keys you can no longer autocomplete because an annotation widened it to \`Record<string, ...>\`. Knowing the rules tells you **where annotations add value** (public function signatures, boundaries, empty initialisers) and **where they hurt** (local variables, callbacks), and when \`satisfies\` is the right tool.`,

  how: `The checker infers types while it walks expressions:

1. **Initialisers.** A variable's declared type is the type of its initialiser, **widened** for mutable locations: \`let x = "a"\` is \`string\`, \`const x = "a"\` stays \`"a"\`. Object properties are mutable, so \`{ mode: "dark" }\` infers \`{ mode: string }\`.
2. **Best common type.** For array literals and multiple \`return\` statements, the candidates are combined into a union (\`[1, "a"]\` → \`(string | number)[]\`), with subtype reduction removing redundant members.
3. **Return types.** Without an annotation, a function's return type is the union of the types of all its \`return\` expressions (\`void\` if none).
4. **Contextual typing.** If an expression's location already has an expected type (a typed parameter, an annotated variable, a \`return\` with a declared return type), that type flows *into* the expression: callback parameters and object literal methods get typed without annotations, and literals are checked against it.
5. **satisfies.** \`expr satisfies T\` contextually types \`expr\` with \`T\` and checks assignability, then the expression's type is its own inferred type, not \`T\`.`,

  subtopics: [
    {
      title: "Variable inference and literal widening",
      body: `| Declaration | Inferred type | Why |
|---|---|---|
| \`const a = "on"\` | \`"on"\` | a const binding cannot change |
| \`let b = "on"\` | \`string\` | widened: it may be reassigned |
| \`const c = { mode: "on" }\` | \`{ mode: string }\` | properties are mutable |
| \`const d = { mode: "on" } as const\` | \`{ readonly mode: "on" }\` | const assertion |
| \`let e: Mode = "on"\` (where \`Mode\` is a union of literals) | \`Mode\` | annotation wins |
| \`let f = null\` | evolving \`any\`: its type follows later assignments | empty initialiser |

Widening is why passing \`c.mode\` to a function that expects \`"on" | "off"\` fails with *Type 'string' is not assignable to type '"on" | "off"'*: by the time you read the property, it is a \`string\`.`,
      code: {
        language: "typescript",
        code: `type Mode = "on" | "off";
function setMode(m: Mode) {}

const options = { mode: "on" };
// setMode(options.mode);
// error TS2345: Argument of type 'string' is not assignable to parameter of type 'Mode'.

const fixed = { mode: "on" as Mode };          // annotate the property
const frozen = { mode: "on" } as const;        // or keep the literal
setMode(fixed.mode);
setMode(frozen.mode);`,
      },
    },
    {
      title: "Best common type and return type inference",
      body: `Array literals get an element type that is the union of the element types: \`[1, null]\` is \`(number | null)[]\`. They never become tuples unless the context asks for one (an annotation, \`as const\`, or a parameter typed as a tuple).

Function return types are inferred from **all** \`return\` statements. A function returning \`user\` in one branch and \`null\` in another is inferred as \`User | null\`. That is convenient, but for exported functions an explicit return type documents the contract and turns accidental changes (an extra \`return undefined\`) into errors at the function instead of at distant call sites.`,
      code: {
        language: "typescript",
        code: `const mixed = [1, "two", 3];          // (string | number)[]
const pair: [number, string] = [1, "a"]; // tuple, from the annotation

function parse(input: string) {
  if (input === "") return null;
  return input.split(",").map(Number);
}
// inferred: function parse(input: string): number[] | null`,
      },
    },
    {
      title: "Contextual typing",
      body: `When a function expression appears where a function type is expected, its parameters are typed from that expectation. This is why \`[1, 2].map((n) => n * 2)\` needs no annotation: \`map\`'s signature says the callback receives a \`number\`. The same works for event handlers, \`Array.prototype.sort\` comparators, object literal methods assigned to a typed variable, and \`return\` expressions in functions with a declared return type.

Context only flows in when the target type is known. If you first store the callback in an unannotated variable, the context is lost and the parameter becomes implicitly \`any\` (an error under \`noImplicitAny\`):

\`\`\`text
error TS7006: Parameter 'n' implicitly has an 'any' type.
\`\`\``,
      code: {
        language: "typescript",
        code: `const doubled = [1, 2, 3].map((n) => n * 2);  // n: number from context

type Handler = (event: { type: string; at: number }) => void;
const onEvent: Handler = (e) => console.log(e.type); // e typed from Handler

const loose = (n) => n * 2; // error TS7006 under noImplicitAny: no context`,
      },
    },
    {
      title: "The satisfies operator (TypeScript 4.9+)",
      body: `An annotation \`const x: T = value\` does two things: it checks \`value\` against \`T\` **and** sets the type of \`x\` to \`T\`, discarding what TypeScript knew about \`value\`. \`const x = value satisfies T\` does only the first: the value is checked (including excess property checks and typos in keys), but \`x\` keeps its precise inferred type.

This is ideal for configuration objects and lookup tables: you want the compiler to verify the shape, but you also want to keep the exact keys and literal values for autocompletion and narrowing. Combine with \`as const\` (\`{...} as const satisfies T\`) to keep literal values readonly.`,
      code: {
        language: "typescript",
        code: `type Color = string | [number, number, number];

const annotated: Record<string, Color> = { red: [255, 0, 0], green: "#0f0" };
// annotated.red is Color: annotated.red.map(...) errors, and annotated.blue is allowed (any key)

const palette = { red: [255, 0, 0], green: "#0f0" } satisfies Record<string, Color>;
// palette.red: number[] and palette.green: string
palette.red.map((v) => v / 255);   // OK
palette.green.toUpperCase();       // OK
// palette.blue;                   // error TS2339: Property 'blue' does not exist`,
      },
    },
    {
      title: "When to annotate",
      body: `A practical rule set used by many teams (and the TypeScript handbook's advice):

- **Let inference work** for local variables with initialisers, callback parameters, and private helper return types.
- **Annotate** function **parameters** (they are never inferred from usage), **exported/public return types** (stable contract, faster checking of large projects, and required for \`isolatedDeclarations\` in TypeScript 5.5+), variables declared **without an initialiser** or initialised with \`[]\`/\`{}\`/\`null\`, and values coming from **boundaries** (\`unknown\` → validated type).
- **Use \`satisfies\`** when you want both validation and the precise inferred type, typically for config objects and maps.
- **Use \`as const\`** when you want literal types and readonly tuples.`,
    },
  ],

  syntax: {
    body: "Inference needs no syntax; these are the tools that steer it.",
    code: {
      language: "typescript",
      code: `let a = 1;                          // number (inferred)
let b: number | undefined;          // annotation without initialiser
const c = ["x", "y"] as const;      // readonly ["x", "y"]

function add(x: number, y: number) { // parameters annotated
  return x + y;                      // return type inferred: number
}

const config = {
  port: 3000,
  env: "dev",
} satisfies { port: number; env: "dev" | "prod" };
// config.env keeps type "dev" (contextually typed literal)`,
    },
  },

  examples: [
    {
      id: "inferred-return",
      title: "Return types are inferred from every return statement",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `// Inferred return type: { min: number; max: number } | null
function range(values: number[]) {
  if (values.length === 0) return null;
  return { min: Math.min(...values), max: Math.max(...values) };
}

const r = range([4, 9, 1]);
// r is possibly null, so TypeScript requires a check (or ?.)
console.log(r?.min, r?.max);
console.log(range([]));

// Contextual typing: (a, b) are numbers because sort's signature says so
const sorted = [10, 2, 33].sort((a, b) => a - b);
console.log(sorted);`,
      expectedOutput: `1 9
null
[ 2, 10, 33 ]`,
      explanation: "No annotation was needed for the return type: the checker unions the two `return` expressions into `{ min: number; max: number } | null`, and then forces callers to handle `null`. In the `sort` callback the parameters are typed by context, so `a - b` is checked as number arithmetic.",
    },
    {
      id: "widening",
      title: "Widening in practice: let vs const vs as const",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `type Direction = "left" | "right";

function move(direction: Direction, steps: number): string {
  return "move " + direction + " x" + steps;
}

const d1 = "left";                         // type "left"
let d2 = "right";                          // type string (widened)
const cmd = { direction: "left", steps: 2 };        // direction: string
const cmdConst = { direction: "left", steps: 2 } as const; // direction: "left"

console.log(move(d1, 1));
// move(d2, 1);  error TS2345: 'string' is not assignable to 'Direction'
console.log(move(d2 as Direction, 1));     // assertion: we promise it is valid
// move(cmd.direction, cmd.steps);  error TS2345 again
console.log(move(cmdConst.direction, cmdConst.steps));
console.log(typeof d2, typeof cmd.direction);`,
      expectedOutput: `move left x1
move right x1
move left x2
string string`,
      explanation: "At runtime every value is just a string, as the last line shows; widening is purely a compile-time decision. `d2` and `cmd.direction` were widened to `string` because they are mutable, so they no longer prove they are a valid `Direction`. `as const` keeps the literals. The `as Direction` assertion compiles but is unchecked: prefer fixing the declaration.",
    },
    {
      id: "satisfies-config",
      title: "satisfies keeps precise keys and values",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `type Route = { path: string; auth: boolean };

const routes = {
  home: { path: "/", auth: false },
  dashboard: { path: "/dashboard", auth: true },
  settings: { path: "/settings", auth: true },
} satisfies Record<string, Route>;

// The keys are still known: "home" | "dashboard" | "settings"
type RouteName = keyof typeof routes;

function href(name: RouteName): string {
  return routes[name].path;
}

const protectedRoutes = (Object.keys(routes) as RouteName[]).filter((n) => routes[n].auth);

console.log(href("dashboard"));
console.log(protectedRoutes);
// href("profile");  error TS2345: '"profile"' is not assignable to 'RouteName'
// A typo inside the object, e.g. { pth: "/" }, would be reported by satisfies.`,
      expectedOutput: `/dashboard
[ 'dashboard', 'settings' ]`,
      explanation: "With `const routes: Record<string, Route> = ...` every string would be a valid key, so `href(\"profile\")` would compile and crash at runtime (`routes.profile` is `undefined`). `satisfies` still validates every entry against `Route` but keeps the inferred object type, so `keyof typeof routes` is the exact union of route names. `satisfies` itself emits nothing.",
    },
    {
      id: "contextual-lost",
      title: "Losing context and implicit any",
      level: "intermediate",
      language: "typescript",
      code: `type Comparator<T> = (a: T, b: T) => number;

// Context present: parameters inferred as string
const byLength: Comparator<string> = (a, b) => a.length - b.length;

// Context lost: no expected type for this arrow function
const compare = (a, b) => a.length - b.length;
// error TS7006: Parameter 'a' implicitly has an 'any' type.
// error TS7006: Parameter 'b' implicitly has an 'any' type.

// Inline callbacks always have context
["ccc", "a", "bb"].sort((a, b) => a.length - b.length);`,
      explanation: "Contextual typing flows from the *location* of an expression. A standalone arrow function has no expected type, so its parameters cannot be inferred and `noImplicitAny` reports them. Either annotate the variable with a function type or annotate the parameters.",
    },
    {
      id: "feature-flags",
      title: "Real-world: typed feature flags with as const satisfies",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `type Flag = { enabled: boolean; rollout: number; owner: string };

const FLAGS = {
  newCheckout: { enabled: true, rollout: 25, owner: "payments" },
  darkMode: { enabled: true, rollout: 100, owner: "web" },
  aiSearch: { enabled: false, rollout: 0, owner: "search" },
} as const satisfies Record<string, Flag>;

type FlagName = keyof typeof FLAGS;

// Deterministic bucketing: the same user always lands in the same bucket.
function bucket(userId: string): number {
  let hash = 0;
  for (const ch of userId) hash = (hash * 31 + ch.charCodeAt(0)) % 100;
  return hash;
}

function isOn(flag: FlagName, userId: string): boolean {
  const f = FLAGS[flag];
  return f.enabled && bucket(userId) < f.rollout;
}

console.log(bucket("bob"), bucket("dave"));
console.log(isOn("newCheckout", "bob"), isOn("newCheckout", "dave"));
console.log(isOn("darkMode", "dave"), isOn("aiSearch", "bob"));`,
      expectedOutput: `17 76
true false
true false`,
      explanation: "`as const satisfies Record<string, Flag>` gives three guarantees: every flag has a valid shape (a missing `owner` is a compile error), flag names are an exact union (`isOn(\"newChekout\", ...)` is a compile error), and values stay literal and readonly. The functions themselves need only parameter annotations; everything else is inferred.",
    },
  ],

  internals: `### How inference is implemented

- **Declared vs widened literal types.** For \`let\` declarations, mutable properties and non-readonly array elements, the checker calls a widening step that maps *fresh* literal types to their base primitive (\`"a"\` → \`string\`, \`1\` → \`number\`). \`const\` declarations and \`readonly\` positions skip widening. Widening only applies to fresh literals, which is why \`let x = someConstOfTypeA\` where \`const someConstOfTypeA: "a" = "a"\` (an annotated, non-fresh literal) stays \`"a"\`.
- **Contextual types** are computed top-down: before checking a function expression, the checker asks "what type does my parent expect here?" (\`getContextualType\`). For overloaded or generic targets this may require inference first, so TypeScript checks *context-sensitive* arguments (like untyped arrow functions) in a later pass after inferring type arguments from the other arguments.
- **Control-flow types.** The declared type of a variable is fixed, but its *narrowed* type at each point is computed by walking the control-flow graph backwards from a reference. This is what turns \`User | null\` into \`User\` after an \`if\` (Module 4).
- **satisfies** is implemented as: check the expression with the target as its contextual type, verify assignability (with excess-property checks for fresh object literals), then return the expression's own type. It is erased in the output, just like \`as\`.
- **isolatedDeclarations** (TypeScript 5.5) requires exported declarations to have explicit types so tools can generate \`.d.ts\` files without running inference, enabling parallel declaration emit in large monorepos.`,

  mistakes: [
    {
      title: "Annotating with a wide type and losing information",
      explanation: "An annotation replaces the inferred type. Annotating a lookup table with `Record<string, X>` throws away its keys, so typos in keys compile. Use `satisfies`.",
      wrong: { language: "typescript", code: `const icons: Record<string, string> = { home: "🏠", user: "👤" };\nicons.hmoe; // no error: any string key is allowed` },
      right: { language: "typescript", code: `const icons = { home: "🏠", user: "👤" } satisfies Record<string, string>;\nicons.hmoe; // error TS2551: Did you mean 'home'?` },
    },
    {
      title: "Initialising with an empty array without a type",
      explanation: "`const items = []` starts as an evolving `any[]` (or `never[]` in some configurations), which is either unsafe or useless. Annotate empty collections.",
      wrong: { language: "typescript", code: `const ids = [];\nids.push("a"); // evolving any[]: unclear intent, easy to misuse` },
      right: { language: "typescript", code: `const ids: string[] = [];\nids.push("a");` },
    },
    {
      title: "Using `as` where `satisfies` or an annotation was meant",
      explanation: "`as T` is an assertion: it does not check that the value matches `T` in full (only that the types are comparable), so missing properties slip through. `satisfies` and annotations do check.",
      wrong: { language: "typescript", code: `const user = { name: "Ada" } as { name: string; email: string };\nuser.email.toLowerCase(); // compiles, crashes at runtime` },
      right: { language: "typescript", code: `const user = { name: "Ada" } satisfies { name: string; email: string };\n// error TS1360: Property 'email' is missing` },
    },
    {
      title: "Relying on inference for exported function return types",
      explanation: "An accidental change in the body (returning `undefined` from a new branch) silently changes the public type and breaks callers elsewhere. Declaring the return type makes the error appear inside the function.",
    },
  ],

  bestPractices: [
    "Let inference handle locals and callbacks; annotate parameters, exported return types and empty initialisers.",
    "Use `satisfies` for config objects and lookup tables to validate them without losing precise keys and literals.",
    "Use `as const` (or `as const satisfies T`) for fixed data whose literal values matter.",
    "Avoid `as` assertions to \"fix\" inference; correct the declaration instead.",
    "Hover in the editor to see the inferred type whenever you are unsure; it is the ground truth.",
  ],

  interview: [
    {
      question: "What is the difference between `const x: T = value` and `const x = value satisfies T`?",
      answer: "Both check that `value` is assignable to `T`. The annotation sets `x`'s type to `T`, losing details such as exact keys and literal values. `satisfies` keeps the expression's inferred type, so `x` retains its precise shape while still being validated. `satisfies` was added in TypeScript 4.9 and produces no runtime code.",
      level: "intermediate",
    },
    {
      question: "Why is `let x = \"a\"` inferred as `string` but `const x = \"a\"` as `\"a\"`?",
      answer: "Literal widening. A `let` binding may be reassigned later, so the checker widens the fresh literal type to its base primitive. A `const` binding cannot change, so the literal type is kept. Object properties and array elements are mutable and widen too, unless `as const` or a contextual literal type is present.",
      level: "beginner",
    },
    {
      question: "What is contextual typing?",
      answer: "Inference that flows from the expected type of a location into an expression. For example, callback parameters passed to `map` get their types from `map`'s signature, and an arrow function assigned to a variable with a function type gets its parameter types from that annotation.",
      level: "beginner",
    },
    {
      question: "When should you write explicit return types?",
      answer: "On exported or public functions: they document the contract, catch accidental changes inside the function, speed up type checking in large projects, and are required by `isolatedDeclarations` for fast parallel `.d.ts` generation. For small private helpers inference is fine.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "stats-inferred",
      title: "Let inference type the result",
      difficulty: "easy",
      language: "typescript",
      prompt: "Write `stats(values: number[])` **without a return type annotation**. It returns `null` for an empty array, otherwise `{ count, sum, mean }` where `mean` is rounded to 2 decimals (use `Math.round(x * 100) / 100`). Hover over the function in an editor afterwards: the inferred return type should be `{ count: number; sum: number; mean: number } | null`.",
      requirements: ["Annotate only the parameter", "Return null for []", "Round mean to two decimals"],
      input: "stats([1, 2, 4])",
      expectedOutput: "{ count: 3, sum: 7, mean: 2.33 }",
      starter: `function stats(values: number[]) {
  return null;
}
`,
      hints: [
        "Handle the empty case first with an early `return null`.",
        "`values.reduce((a, b) => a + b, 0)` gives the sum; the callback parameters are typed by context.",
      ],
      tests: [
        { description: "three values", call: "stats([1, 2, 4])", expected: { count: 3, sum: 7, mean: 2.33 } },
        { description: "empty array", call: "stats([])", expected: null },
        { description: "single value", call: "stats([5])", expected: { count: 1, sum: 5, mean: 5 } },
        { description: "negative numbers", call: "stats([-1, -2])", expected: { count: 2, sum: -3, mean: -1.5 }, hidden: true },
      ],
      solution: `function stats(values: number[]) {
  if (values.length === 0) return null;
  const sum = values.reduce((a, b) => a + b, 0);
  return { count: values.length, sum, mean: Math.round((sum / values.length) * 100) / 100 };
}`,
      explanation: "The return type is the union of both `return` expressions. The `reduce` callback needs no annotations because `values` is `number[]`, so context types `a` and `b` as numbers. Callers must handle `null`, which the compiler enforces.",
    },
    {
      kind: "code",
      id: "satisfies-routes",
      title: "Build URLs from a satisfies-checked route table",
      difficulty: "medium",
      language: "typescript",
      prompt: `Complete \`buildUrl(name, params)\`. The \`ROUTES\` table is declared with \`satisfies\` so its keys stay precise. Replace each \`:param\` segment in the path with the matching value from \`params\` (URL-encoded with \`encodeURIComponent\`). If a required parameter is missing, throw \`Error("Missing param: <name>")\`. Extra params are ignored.`,
      requirements: ["Keep the `satisfies` declaration", "Replace every `:param` segment", "Encode values", "Throw on missing params"],
      input: `buildUrl("userPost", { userId: "42", postId: "a b" })`,
      expectedOutput: "/users/42/posts/a%20b",
      starter: `const ROUTES = {
  home: "/",
  user: "/users/:userId",
  userPost: "/users/:userId/posts/:postId",
} satisfies Record<string, string>;

type RouteName = keyof typeof ROUTES;

function buildUrl(name: RouteName, params: Record<string, string> = {}): string {
  return ROUTES[name];
}
`,
      hints: [
        "`path.replace(/:([A-Za-z]+)/g, (_, key) => ...)` calls your function for each parameter.",
        "Inside the callback, look up `params[key]`; if it is `undefined`, throw the error.",
        "Return `encodeURIComponent(value)` from the callback.",
      ],
      tests: [
        { description: "no params", call: `buildUrl("home")`, expected: "/" },
        { description: "one param", call: `buildUrl("user", { userId: "7" })`, expected: "/users/7" },
        { description: "two params with encoding", call: `buildUrl("userPost", { userId: "42", postId: "a b" })`, expected: "/users/42/posts/a%20b" },
        { description: "missing param throws", call: `(() => { try { buildUrl("user"); return "no error"; } catch (e) { return e.message; } })()`, expected: "Missing param: userId" },
        { description: "extra params ignored", call: `buildUrl("user", { userId: "1", x: "y" })`, expected: "/users/1", hidden: true },
      ],
      solution: `const ROUTES = {
  home: "/",
  user: "/users/:userId",
  userPost: "/users/:userId/posts/:postId",
} satisfies Record<string, string>;

type RouteName = keyof typeof ROUTES;

function buildUrl(name: RouteName, params: Record<string, string> = {}): string {
  return ROUTES[name].replace(/:([A-Za-z]+)/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) throw new Error("Missing param: " + key);
    return encodeURIComponent(value);
  });
}`,
      explanation: "Because `ROUTES` uses `satisfies` rather than an annotation, `RouteName` is `\"home\" | \"user\" | \"userPost\"` and a call like `buildUrl(\"usr\")` fails to compile. Note that `params[key]` is typed `string` but may be `undefined` at runtime; enabling `noUncheckedIndexedAccess` (Module 9) makes the compiler reflect that.",
    },
    {
      kind: "self-check",
      id: "predict-inference",
      title: "Predict the inferred types",
      difficulty: "medium",
      language: "typescript",
      prompt: `Write down the type TypeScript infers for each name, then verify by hovering in an editor.

\`\`\`ts
const a = 42;
let b = 42;
const c = [1, "x", null];
const d = { theme: "dark", size: 12 };
const e = { theme: "dark" } as const;
const f = [10, 20].map((n) => n.toString());
function g(flag: boolean) { return flag ? "yes" : 0; }
const h = { port: 80 } satisfies { port: number };
\`\`\``,
      requirements: ["Give a type for each of the eight names", "Explain any widening you predicted"],
      hints: ["`const` primitives keep literals; `let` and properties widen.", "Array literals produce the union of element types."],
      checklist: [
        "`a: 42`, `b: number`",
        "`c: (string | number | null)[]`",
        "`d: { theme: string; size: number }` (properties widen)",
        "`e: { readonly theme: \"dark\" }`",
        "`f: string[]` (n is number by context)",
        "`g(flag: boolean): \"yes\" | 0`",
        "`h: { port: number }` (satisfies keeps the inferred type; the property widens to number)",
      ],
      solution: `const a: 42
let b: number
const c: (string | number | null)[]
const d: { theme: string; size: number }
const e: { readonly theme: "dark" }
const f: string[]
function g(flag: boolean): "yes" | 0
const h: { port: number }`,
      explanation: "An unannotated function whose inferred return type is a *union of literals* keeps it (`\"yes\" | 0`); a single literal such as `return \"yes\"` alone would widen to `string`. Properties of object literals widen unless `as const` or a literal contextual type is present.",
    },
  ],

  quiz: [
    {
      id: "q-let-widen",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the inferred type of `status` in `let status = \"active\";`?",
      options: ["\"active\"", "string", "any", "unknown"],
      answer: 1,
      explanation: "`let` bindings are mutable, so the literal is widened to `string`.",
    },
    {
      id: "q-satisfies",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does `satisfies` do that a type annotation does not?",
      options: [
        "It validates at runtime",
        "It checks the value against the type but keeps the value's own inferred type",
        "It skips excess property checks",
        "It converts the value to the target type",
      ],
      answer: 1,
      explanation: "`satisfies` checks assignability like an annotation but the resulting type is the expression's inferred type. It emits no runtime code.",
    },
    {
      id: "q-context",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In `[\"a\", \"b\"].forEach((s) => s.toUpperCase())`, `s` must be annotated to avoid an implicit any error.",
      answer: false,
      explanation: "Contextual typing gives `s` the type `string` from `forEach`'s signature.",
    },
    {
      id: "q-inference-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `const cfg = { retries: 3 } satisfies { retries: number };\nconst copy = { ...cfg, retries: cfg.retries + 1 };\nconsole.log(cfg.retries, copy.retries);` },
      options: ["3 4", "4 4", "3 3", "A compile error is printed"],
      answer: 0,
      explanation: "`satisfies` has no runtime effect. The spread creates a new object, so `cfg` keeps `3` and the copy has `4`.",
    },
    {
      id: "q-bug-record",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`const LABELS: Record<string, string> = { save: \"Save\" }; LABELS.sve.toUpperCase();` compiles but crashes. What is the best fix?",
      options: ["Use `as const` on the property access", "Declare with `satisfies Record<string, string>` instead of annotating", "Change `Record<string, string>` to `any`", "Add `!` after `sve`"],
      answer: 1,
      explanation: "The annotation widened the keys to any string. `satisfies` keeps the exact key `save`, so `LABELS.sve` becomes a compile error.",
    },
    {
      id: "q-annotate-where",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Where are explicit annotations generally recommended? (Select all that apply)",
      options: ["Function parameters", "Return types of exported functions", "`const total = a + b` inside a function", "Variables initialised with an empty array"],
      answers: [0, 1, 3],
      explanation: "Parameters cannot be inferred from usage, exported return types form a contract, and empty arrays carry no element type. Simple local initialisers are best left to inference.",
    },
  ],

  recap: [
    "Most types are inferred: from initialisers, return statements and context.",
    "Mutable locations widen literals (`let`, properties); `const`, annotations and `as const` keep them.",
    "Contextual typing flows expected types into callbacks and literals; standalone functions lose it.",
    "`satisfies` validates a value against a type while keeping its precise inferred type.",
    "Annotate parameters, public return types, empty initialisers and boundaries; let inference do the rest.",
  ],

  flashcards: [
    { id: "fc-widening", kind: "definition", front: "Literal widening", back: "Converting a fresh literal type to its base primitive (`\"a\"` → `string`) for mutable locations like `let` and object properties." },
    { id: "fc-contextual", kind: "concept", front: "Contextual typing", back: "Types flowing from an expected type into an expression, e.g. callback parameters typed by the function they are passed to." },
    { id: "fc-satisfies", kind: "syntax", front: "Validate a config but keep its exact keys", back: "`const cfg = { ... } satisfies Record<string, Route>;`" },
    { id: "fc-as-vs-satisfies", kind: "mistake", front: "`{ name: \"Ada\" } as User` with a missing `email`: error?", back: "Often no: `as` only asserts. `satisfies User` (or an annotation) reports the missing property." },
    { id: "fc-best-common", kind: "interview", front: "Inferred type of `[1, \"a\", null]`?", back: "`(string | number | null)[]`: the best common type is the union of the element types." },
  ],

  references: [
    { label: "TypeScript Handbook: Type inference", url: "https://www.typescriptlang.org/docs/handbook/type-inference.html" },
    { label: "TypeScript 4.9 release notes: the satisfies operator", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html#the-satisfies-operator" },
    { label: "TypeScript 5.5 release notes: isolatedDeclarations", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-5.html#isolated-declarations" },
  ],
};

export default typeInference;
