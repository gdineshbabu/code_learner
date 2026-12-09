import type { Lesson } from "@/types/content";

const unionAndIntersectionTypes: Lesson = {
  slug: "union-and-intersection-types",
  title: "Union and Intersection Types: Combining Types with | and &",
  level: "beginner",
  minutes: 30,
  summary: "Model values that can be one of several types with unions, and values that must satisfy several types at once with intersections.",
  objectives: [
    "Write union types and explain which members are accessible on them",
    "Write intersection types and predict the resulting shape",
    "Explain why conflicting intersections reduce to never",
    "Choose between union, intersection, interface extends and optional properties",
  ],
  keyConcepts: ["Union type (A | B)", "Intersection type (A & B)", "Common members", "Basic narrowing", "never from conflicts", "interface extends vs &"],

  what: `A **union type** \`A | B\` describes a value that is **either** an \`A\` **or** a \`B\` (or both). \`string | number\` accepts \`"42"\` and \`42\`. Unions are how TypeScript models "this parameter accepts several kinds of input" or "this function can return a result or \`null\`".

An **intersection type** \`A & B\` describes a value that is **both** an \`A\` **and** a \`B\` at the same time: it must have every member of \`A\` and every member of \`B\`. Intersections are mostly used to **combine object types**, for example \`User & Timestamps\`.

The names come from set theory: if a type is the set of values it allows, a union is the set union (more values allowed) and an intersection is the set intersection (fewer values allowed, but each value has more guaranteed properties).`,

  why: `Real JavaScript code is full of values that can take several forms: an ID that is a \`string\` or a \`number\`, a config option that is a \`boolean\` or an object, a lookup that returns a value or \`undefined\`. Without unions you would type these as \`any\` and lose all checking.

Unions make those possibilities **explicit**, and the compiler then forces every caller to handle each case. This is how \`strictNullChecks\` prevents "Cannot read properties of null" crashes: \`T | null\` must be checked before use.

Intersections let you **compose** types from reusable pieces (\`WithId\`, \`Timestamps\`, \`SoftDeletable\`) instead of copy-pasting fields, and they describe the result of functions that merge objects, such as \`Object.assign\` or a mixin.`,

  how: `The checker treats types as sets of values and applies two rules:

1. **Assigning to a union**: a value is assignable to \`A | B\` if it is assignable to *at least one* member.
2. **Using a union**: you may only access members that exist on **every** member of the union, because the compiler does not know which one you have. To use member-specific properties you must **narrow** the union with a runtime check (\`typeof\`, \`in\`, \`Array.isArray\`, …). Module 4 covers narrowing in depth.

For intersections the rules are reversed:

1. **Assigning to an intersection**: a value must be assignable to *every* member.
2. **Using an intersection**: you may access the members of *all* constituents.

When the same property appears in both sides of an intersection, its type is the intersection of the two property types. If those are incompatible (\`string & number\`), no value can satisfy them and the result is \`never\`.`,

  subtopics: [
    {
      title: "Union types and common members",
      body: `On a union, only the properties and methods shared by all members are available without narrowing. \`string | number\` has \`toString()\` and \`valueOf()\` in common, but not \`toUpperCase()\` (string only) or \`toFixed()\` (number only).

\`\`\`text
error TS2339: Property 'toUpperCase' does not exist on type 'string | number'.
  Property 'toUpperCase' does not exist on type 'number'.
\`\`\`

The fix is to check which member you have first. Inside \`if (typeof id === "string")\` TypeScript knows \`id\` is a \`string\`.`,
      code: {
        language: "typescript",
        code: `function formatId(id: string | number): string {
  // id.toUpperCase();  // error TS2339 on 'number'
  if (typeof id === "string") {
    return id.toUpperCase();      // id: string here
  }
  return id.toString().padStart(6, "0"); // id: number here
}`,
      },
    },
    {
      title: "Nullable values: T | null and T | undefined",
      body: `With \`strictNullChecks\` (part of \`strict\`), \`null\` and \`undefined\` are separate types that are *not* part of \`string\`, \`number\` and so on. A function that might not find something returns \`User | undefined\`, and the caller must handle the \`undefined\` case before using the user. Optional chaining (\`?.\`) and nullish coalescing (\`??\`) are the idiomatic tools. Optional properties (\`email?: string\`) are shorthand for "may be missing", which reads as \`string | undefined\`.`,
      code: {
        language: "typescript",
        code: `function findUser(id: number): { name: string } | undefined {
  return id === 1 ? { name: "Ada" } : undefined;
}

const user = findUser(2);
// user.name;                 // error TS18048: 'user' is possibly 'undefined'.
const name = user?.name ?? "guest"; // OK`,
      },
    },
    {
      title: "Intersection types for composing objects",
      body: `\`A & B\` merges the members of object types. It is commonly used to add cross-cutting fields to an entity, to type the result of merging objects, and to extend a type alias (aliases cannot use \`extends\`).

Intersections of object types with **different** properties simply combine them. Intersections with **the same property** intersect the property types: \`{ id: string } & { id: string | number }\` gives \`id: string\`.`,
      code: {
        language: "typescript",
        code: `type WithId = { id: string };
type Timestamps = { createdAt: Date; updatedAt: Date };
type Post = { title: string; body: string };

type PostRecord = Post & WithId & Timestamps;
// { title; body; id; createdAt; updatedAt } all required`,
      },
    },
    {
      title: "Conflicting intersections become never",
      body: `\`string & number\` has no possible values, so TypeScript reduces it to \`never\`. With objects, a conflicting property makes the **whole object** \`never\` when the property is a discriminant literal, or makes just that property \`never\` otherwise:

\`\`\`ts
type A = { kind: "a"; value: string };
type B = { kind: "b"; value: string };
type AB = A & B;            // never (kind cannot be "a" and "b")

type C = { value: string } & { value: number };
// C is { value: never }: you can never construct one
\`\`\`

An unexpected \`never\` is a strong hint that two types you combined disagree.`,
    },
    {
      title: "interface extends vs intersection",
      body: `Both \`interface B extends A\` and \`type B = A & {...}\` combine shapes, but they differ when properties conflict:

| | \`interface extends\` | \`&\` intersection |
|---|---|---|
| Conflicting property | **Error** at the declaration (TS2430) | Silently intersects (may become \`never\`) |
| Works with | object types | any types, including unions and primitives |
| Performance | interfaces are cached by name, faster for large hierarchies | recomputed structurally |

Prefer \`interface extends\` for object hierarchies (better errors and performance, as the TypeScript performance guide recommends) and \`&\` for ad-hoc composition or when combining with unions.`,
    },
  ],

  syntax: {
    body: "`|` builds a union, `&` builds an intersection. A leading `|` is allowed for multi-line unions.",
    code: {
      language: "typescript",
      code: `type Id = string | number;                 // union
type MaybeUser = User | null;              // nullable
type Status =
  | "idle"
  | "loading"
  | "success";                             // multi-line union of literals

type Entity = { id: Id };
type Audited = { createdBy: string };
type AuditedEntity = Entity & Audited;     // intersection

function print(value: string | string[]) { /* ... */ }`,
    },
  },

  examples: [
    {
      id: "union-param",
      title: "A parameter that accepts several types",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `function toArray(input: string | string[]): string[] {
  // Narrow with a runtime check before using array-only behaviour
  return Array.isArray(input) ? input : [input];
}

function totalLength(input: string | string[]): number {
  return toArray(input).reduce((sum, s) => sum + s.length, 0);
}

console.log(toArray("a"));
console.log(toArray(["a", "b"]));
console.log(totalLength(["ab", "cde"]));
console.log(totalLength("hello"));`,
      expectedOutput: `[ 'a' ]
[ 'a', 'b' ]
5
5`,
      explanation: "The union lets callers pass a single string or an array. `Array.isArray` is real JavaScript that runs, and TypeScript uses it to narrow `input` in each branch. Normalising the input once (`toArray`) keeps the rest of the code working with a single type.",
    },
    {
      id: "common-members",
      title: "Only shared members are usable without narrowing",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `type Cat = { name: string; meow(): string };
type Dog = { name: string; bark(): string };

function introduce(pet: Cat | Dog): string {
  // pet.name is fine: both Cat and Dog have it
  let line = "This is " + pet.name;
  // pet.meow() would be error TS2339: Property 'meow' does not exist on type 'Dog'.
  if ("meow" in pet) {
    line += " who says " + pet.meow();
  } else {
    line += " who says " + pet.bark();
  }
  return line;
}

console.log(introduce({ name: "Tom", meow: () => "meow" }));
console.log(introduce({ name: "Rex", bark: () => "woof" }));`,
      expectedOutput: `This is Tom who says meow
This is Rex who says woof`,
      explanation: "`name` exists on both members, so it is accessible directly. `meow` and `bark` exist on only one member each, so we first check with the `in` operator. TypeScript narrows `pet` to `Cat` inside the `if` and to `Dog` in the `else`.",
    },
    {
      id: "intersection-merge",
      title: "Typing an object merge with an intersection",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `type Timestamps = { createdAt: string; updatedAt: string };

function withTimestamps<T extends object>(entity: T, now: string): T & Timestamps {
  return { ...entity, createdAt: now, updatedAt: now };
}

const post = withTimestamps({ id: 7, title: "Unions" }, "2026-01-01");

// post has the members of both sides: id, title, createdAt, updatedAt
console.log(post.title, post.createdAt);
console.log(post);
console.log(Object.keys(post).length);`,
      expectedOutput: `Unions 2026-01-01
{ id: 7, title: 'Unions', createdAt: '2026-01-01', updatedAt: '2026-01-01' }
4`,
      explanation: "The return type `T & Timestamps` tells callers they get every property of the input plus the timestamp fields. At runtime it is just an object spread; the intersection describes that spread precisely. (The generic `T` is covered in the Generics module; read it as \"whatever object was passed in\".)",
    },
    {
      id: "intersection-conflict",
      title: "Conflicting properties and never",
      level: "advanced",
      language: "typescript",
      code: `type Admin = { role: "admin"; permissions: string[] };
type Guest = { role: "guest" };

type Impossible = Admin & Guest;
// type Impossible = never
// (role cannot be both "admin" and "guest")

type Merged = { id: string } & { id: number };
// type Merged = { id: string } & { id: number }
// Merged["id"] is never, so no object can be assigned:

const m: Merged = { id: "1" };
// error TS2322: Type 'string' is not assignable to type 'never'.

// What you usually wanted is a union:
type Visitor = Admin | Guest;
const v: Visitor = { role: "guest" }; // OK`,
      explanation: "Intersections ask for *both* types at once. When a literal property conflicts, TypeScript (since 3.9) reduces the entire intersection to `never`. When a non-literal property conflicts, the property becomes `never`. If you see `never` where you expected an object, you almost always meant `|` instead of `&`.",
    },
    {
      id: "api-response",
      title: "Real-world: a typed API result union",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `type Success = { ok: true; data: { id: number; name: string }[] };
type Failure = { ok: false; error: string; retryable: boolean };
type ApiResult = Success | Failure;

function render(result: ApiResult): string {
  if (result.ok) {
    // result is Success here
    return result.data.map((u) => u.name).join(", ");
  }
  // result is Failure here
  return "Error: " + result.error + (result.retryable ? " (retrying)" : "");
}

console.log(render({ ok: true, data: [{ id: 1, name: "Ada" }, { id: 2, name: "Linus" }] }));
console.log(render({ ok: false, error: "timeout", retryable: true }));
console.log(render({ ok: false, error: "forbidden", retryable: false }));`,
      expectedOutput: `Ada, Linus
Error: timeout (retrying)
Error: forbidden`,
      explanation: "Instead of one object with many optional fields (`data?`, `error?`), each state is its own type and the union lists the possibilities. Checking the shared literal property `ok` tells TypeScript which member you have. This pattern, a *discriminated union*, gets its own lesson in Module 4.",
    },
  ],

  internals: `### How the checker represents unions and intersections

- **Union normalisation.** Unions are stored as a flat, de-duplicated, ordered set of member types. \`string | string\` becomes \`string\`, nested unions are flattened, and **subtype reduction** may remove members that are subsumed by others in some contexts (for example \`"a" | string\` displays as \`string\`). Literal types are absorbed by their base primitive.
- **Assignability.** Checking \`S\` against \`T1 | T2\` tries each target member; checking \`S1 | S2\` against \`T\` requires *each* source member to be assignable. For intersections it is the mirror image.
- **Property lookup.** For a union, the checker creates a synthetic "union property" only if every member has the property; its type is the union of the members' property types. For an intersection, the property's type is the intersection of the types where it is declared.
- **never reduction.** Since TypeScript 3.9, an intersection of object types whose *discriminant* properties (literal-typed) have no overlap is reduced to \`never\`, and \`string & number\` collapses to \`never\` immediately. Since 4.8 \`{}\` intersections with primitives simplify too (\`string & {}\` stays as a useful trick: it prevents literal absorption in unions like \`"red" | (string & {})\` so editors still autocomplete \`"red"\`).

At runtime none of this exists: a union-typed variable simply holds whatever value was assigned.`,

  mistakes: [
    {
      title: "Using a member-specific property on a union",
      explanation: "The compiler only allows members shared by every union member. Narrow first.",
      wrong: { language: "typescript", code: `function len(x: string | string[]) {\n  return x.toUpperCase().length; // error: 'toUpperCase' does not exist on type 'string[]'\n}` },
      right: { language: "typescript", code: `function len(x: string | string[]) {\n  return typeof x === "string" ? x.length : x.join("").length;\n}` },
    },
    {
      title: "Writing & when you mean |",
      explanation: "In everyday English, \"admin and guest users\" sounds like `&`, but a value that is *either* type is a union. Intersecting incompatible object types produces `never`.",
      wrong: { language: "typescript", code: `type User = Admin & Guest; // never: no value is both` },
      right: { language: "typescript", code: `type User = Admin | Guest;  // either one` },
    },
    {
      title: "Modelling states with many optional properties",
      explanation: "A single type with `data?`, `error?` and `loading?` allows impossible combinations (data *and* error). A union of explicit states makes impossible states unrepresentable.",
      wrong: { language: "typescript", code: `type State = { loading?: boolean; data?: string[]; error?: string };` },
      right: { language: "typescript", code: `type State =\n  | { status: "loading" }\n  | { status: "success"; data: string[] }\n  | { status: "error"; error: string };` },
    },
  ],

  bestPractices: [
    "Use unions to list the real possibilities of a value and let the compiler force callers to handle each one.",
    "Normalise union inputs early (`string | string[]` → `string[]`) so the rest of the code deals with one type.",
    "Prefer a union of explicit states over one object with many optional fields.",
    "Use `interface extends` for object hierarchies (clear conflict errors); use `&` for ad-hoc composition and mixing with unions.",
    "Treat an unexpected `never` as a bug report: two combined types disagree.",
  ],

  interview: [
    {
      question: "What is the difference between a union and an intersection type?",
      answer: "A union `A | B` accepts values of either type; you can only use members common to all members until you narrow. An intersection `A & B` requires a value to satisfy both types; you can use the members of both. In set terms, a union allows more values and an intersection allows fewer values with more guaranteed members.",
      level: "beginner",
    },
    {
      question: "Why does `type X = { kind: \"a\" } & { kind: \"b\" }` resolve to never?",
      answer: "The `kind` property would have to be both `\"a\"` and `\"b\"`, which is impossible. Since TypeScript 3.9, intersections whose discriminant (literal) properties do not overlap reduce entirely to `never`, because no value can inhabit them.",
      level: "intermediate",
    },
    {
      question: "When would you pick `interface extends` over an intersection?",
      answer: "For object hierarchies: `extends` reports incompatible property overrides as an error at the declaration, and interfaces are cached by name so large codebases type-check faster. Intersections are needed when combining unions, primitives, generic parameters or aliases, and they silently compute `never` on conflicts.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "normalize-tags",
      title: "Normalise a union input",
      difficulty: "easy",
      language: "typescript",
      prompt: "Write `normalizeTags(input: string | string[] | undefined): string[]`. A string is a comma-separated list. Trim every tag, lowercase it, drop empty tags and duplicates (keep first occurrence). `undefined` returns `[]`.",
      requirements: ["Handle all three union members", "Trim and lowercase tags", "Remove empty strings and duplicates, preserving order"],
      input: `normalizeTags(" TS, js ,ts,")`,
      expectedOutput: "[ 'ts', 'js' ]",
      starter: `function normalizeTags(input: string | string[] | undefined): string[] {
  return [];
}
`,
      hints: [
        "First convert every member of the union to a `string[]`.",
        "A string becomes an array with `input.split(\",\")`; `undefined` becomes `[]`.",
        "Then `map` with trim/toLowerCase, `filter` empty strings, and use a `Set` to de-duplicate.",
      ],
      tests: [
        { description: "comma-separated string", call: `normalizeTags(" TS, js ,ts,")`, expected: ["ts", "js"] },
        { description: "array input", call: `normalizeTags(["React", " react", "Node"])`, expected: ["react", "node"] },
        { description: "undefined", call: `normalizeTags(undefined)`, expected: [] },
        { description: "only separators", call: `normalizeTags(" , ,")`, expected: [], hidden: true },
      ],
      solution: `function normalizeTags(input: string | string[] | undefined): string[] {
  const raw: string[] =
    input === undefined ? [] : typeof input === "string" ? input.split(",") : input;
  const cleaned = raw.map((t) => t.trim().toLowerCase()).filter((t) => t !== "");
  return [...new Set(cleaned)];
}`,
      explanation: "Each union member is handled once, converting everything to `string[]`. After that line the code works with a single type. The compiler would reject `input.split` before the `typeof` check because `split` does not exist on `string[]` or `undefined`.",
    },
    {
      kind: "code",
      id: "merge-defaults",
      title: "Merge options with defaults (intersection result)",
      difficulty: "medium",
      language: "typescript",
      prompt: `Write \`withDefaults(options)\` for a request helper. \`options\` is \`{ url: string } & Partial<{ method: string; timeoutMs: number; retries: number }>\`. Return an object containing every input property plus defaults for missing ones: \`method: "GET"\`, \`timeoutMs: 5000\`, \`retries: 0\`. A property explicitly set to \`undefined\` should also get the default. Extra properties in the input must be preserved.`,
      requirements: ["Return url, method, timeoutMs and retries", "Use defaults for missing or undefined values", "Keep extra properties"],
      input: `withDefaults({ url: "/a", retries: 2 })`,
      expectedOutput: "{ url: '/a', retries: 2, method: 'GET', timeoutMs: 5000 }",
      starter: `type Defaults = { method: string; timeoutMs: number; retries: number };

function withDefaults(options: { url: string } & Partial<Defaults>): { url: string } & Defaults {
  return { ...options } as { url: string } & Defaults;
}
`,
      hints: [
        "`{ ...defaults, ...options }` lets options win, but an explicit `undefined` would overwrite the default.",
        "Use `??` per field after the spread: `method: options.method ?? \"GET\"`.",
      ],
      tests: [
        { description: "fills missing values", call: `withDefaults({ url: "/a" })`, expected: { url: "/a", method: "GET", timeoutMs: 5000, retries: 0 } },
        { description: "keeps provided values", call: `withDefaults({ url: "/b", method: "POST", retries: 3 })`, expected: { url: "/b", method: "POST", timeoutMs: 5000, retries: 3 } },
        { description: "undefined gets the default", call: `withDefaults({ url: "/c", timeoutMs: undefined }).timeoutMs`, expected: 5000 },
        { description: "extra properties preserved", call: `withDefaults({ url: "/d", tag: "x" }).tag`, expected: "x", hidden: true },
      ],
      solution: `type Defaults = { method: string; timeoutMs: number; retries: number };

function withDefaults(options: { url: string } & Partial<Defaults>): { url: string } & Defaults {
  return {
    ...options,
    method: options.method ?? "GET",
    timeoutMs: options.timeoutMs ?? 5000,
    retries: options.retries ?? 0,
  };
}`,
      explanation: "The parameter type is an intersection of a required part and an optional part; the return type intersects the required part with the full `Defaults`, so callers know every field is present. `??` treats `undefined` (and `null`) as missing, which a plain spread would not. `Partial` is a utility type covered later; it makes every property optional.",
    },
    {
      kind: "self-check",
      id: "union-or-intersection",
      title: "Union or intersection?",
      difficulty: "easy",
      language: "typescript",
      prompt: "For each description write the type: (a) a function parameter that accepts a `Date` or an ISO date string; (b) an entity that has all fields of `Product` plus `{ id: string }`; (c) a payment that is either a `Card` (`{ type: \"card\"; last4: string }`) or `Cash` (`{ type: \"cash\" }`); (d) what `Card & Cash` resolves to and why.",
      requirements: ["Write four type expressions", "Explain the result of (d)"],
      hints: ["\"Either ... or\" is a union.", "\"All of X plus Y\" is an intersection or `extends`."],
      checklist: [
        "(a) `Date | string`",
        "(b) `Product & { id: string }` (or `interface ProductRecord extends Product { id: string }`)",
        "(c) `Card | Cash`",
        "(d) `never`, because `type` cannot be both `\"card\"` and `\"cash\"`",
      ],
      solution: `type DateInput = Date | string;
type ProductRecord = Product & { id: string };
type Payment = Card | Cash;
type Impossible = Card & Cash; // never: conflicting literal "type"`,
      explanation: "Unions list alternatives; intersections combine requirements. Intersecting two members of a discriminated union yields `never` because their discriminants cannot overlap.",
    },
  ],

  quiz: [
    {
      id: "q-union-access",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why does `function f(x: number | string) { return x.toFixed(2); }` fail to compile?",
      options: ["`toFixed` does not exist on `string`, and only common members are allowed on a union", "Unions cannot be used as parameters", "`toFixed` needs a generic", "number and string cannot be combined"],
      answer: 0,
      explanation: "On a union, you can only access members present on every member. Narrow with `typeof x === \"number\"` first.",
    },
    {
      id: "q-intersect-never",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does `string & number` resolve to?",
      options: ["string", "number", "string | number", "never"],
      answer: 3,
      explanation: "No value is both a string and a number, so the intersection is empty: `never`.",
    },
    {
      id: "q-intersection-members",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A value of type `{ a: string } & { b: number }` must have both `a` and `b`.",
      answer: true,
      explanation: "An intersection requires every constituent; the resulting object type has the members of all of them.",
    },
    {
      id: "q-union-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `function show(v: number | number[]) {\n  return Array.isArray(v) ? v.length : v;\n}\nconsole.log(show([4, 5, 6]), show(4));` },
      options: ["3 4", "[ 4, 5, 6 ] 4", "3 1", "4 4"],
      answer: 0,
      explanation: "For the array, `Array.isArray` is true and the length `3` is returned; for the number, the value `4` itself is returned.",
    },
    {
      id: "q-extends-vs-and",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about `interface B extends A` vs `type B = A & {...}` are true? (Select all that apply)",
      options: [
        "A conflicting property type is an error with `extends`",
        "A conflicting property type silently becomes `never` with `&`",
        "Only `&` can combine with union types",
        "`extends` works with primitive types like `string`",
      ],
      answers: [0, 1, 2],
      explanation: "Interfaces can only extend object types and report conflicts at the declaration. Intersections work with any type, including unions and primitives, and compute conflicts silently.",
    },
    {
      id: "q-nullable",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Write the type of a variable that holds a `string` or nothing (`null`). Use the union syntax.",
      accepted: ["string | null", "null | string", "string|null", "null|string"],
      explanation: "`string | null` is a union; with `strictNullChecks` you must check for `null` before using string methods.",
    },
  ],

  recap: [
    "`A | B`: the value is one of the members; only shared members are usable until you narrow.",
    "`A & B`: the value satisfies all members; all their properties are available.",
    "Conflicting intersections reduce to `never` (whole object if a literal discriminant conflicts).",
    "Unions of explicit states make impossible states unrepresentable.",
    "Prefer `interface extends` for hierarchies, `&` for ad-hoc composition.",
  ],

  flashcards: [
    { id: "fc-union", kind: "definition", front: "Union type `A | B`", back: "A value that is an `A` or a `B`. Only members common to both are accessible without narrowing." },
    { id: "fc-intersection", kind: "definition", front: "Intersection type `A & B`", back: "A value that is both an `A` and a `B`; it has the members of both." },
    { id: "fc-never-conflict", kind: "concept", front: "`{ kind: \"a\" } & { kind: \"b\" }` is…", back: "`never`: the literal properties cannot both be true." },
    { id: "fc-and-or", kind: "mistake", front: "\"Admins and guests\" as a type?", back: "`Admin | Guest` (either one). `Admin & Guest` would require both at once and is usually `never`." },
  ],

  references: [
    { label: "TypeScript Handbook: Union types", url: "https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#union-types" },
    { label: "TypeScript Handbook: Intersection types", url: "https://www.typescriptlang.org/docs/handbook/2/objects.html#intersection-types" },
    { label: "TypeScript Wiki: Performance (prefer interfaces over intersections)", url: "https://github.com/microsoft/TypeScript/wiki/Performance#preferring-interfaces-over-intersections" },
  ],
};

export default unionAndIntersectionTypes;
