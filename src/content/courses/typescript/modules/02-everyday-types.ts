import type { Module } from "@/types/content";
import typeAnnotationsAndPrimitives from "../lessons/everyday-types/type-annotations-and-primitives";
import arraysTuplesAndObjects from "../lessons/everyday-types/arrays-tuples-and-objects";
import interfacesAndTypeAliases from "../lessons/everyday-types/interfaces-and-type-aliases";

const everydayTypes: Module = {
  slug: "everyday-types",
  title: "Everyday Types",
  level: "beginner",
  introduction: "This module covers the types you will write every day: annotations on variables and functions, the primitive types, the special types `any`, `unknown`, `void` and `never`, collections (arrays, readonly arrays and tuples), object types with optional and readonly properties, and the two ways of naming types, interfaces and type aliases. It builds on the compile-time vs runtime model from *Getting Started*.",
  objectives: [
    "Annotate variables, parameters and return values with primitive and special types",
    "Handle possibly-missing values safely under strictNullChecks",
    "Model lists, positional data and records with arrays, tuples, object types and index signatures",
    "Name and compose types with interfaces and type aliases, and augment existing types",
  ],
  lessons: [typeAnnotationsAndPrimitives, arraysTuplesAndObjects, interfacesAndTypeAliases],
  quiz: [
    {
      id: "m2-unknown-any",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "You receive a value from `JSON.parse` and want the compiler to force you to validate it before use. Which type should you give it?",
      options: ["any", "unknown", "never", "object"],
      answer: 1,
      optionNotes: ["`any` disables all checks, which is the opposite of what you want.", null, "`never` has no values; nothing could be assigned to it.", "`object` would allow property access patterns only after further casts and rejects primitives such as numbers that JSON can contain."],
      explanation: "`unknown` accepts any value but allows no operations until you narrow it, which forces validation.",
    },
    {
      id: "m2-tuple-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "typescript", code: `const pair: readonly [string, number] = ["age", 36];\nconst [label, value] = pair;\nconsole.log(label.length + value);` },
      options: ["39", "age36", "336", "It does not compile"],
      answer: 0,
      explanation: "`label` is `\"age\"` (length 3) and `value` is `36`; `3 + 36` is `39`. Destructuring a tuple gives each variable its positional type.",
    },
    {
      id: "m2-readonly",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Marking a property `readonly` prevents it from being changed at runtime by any code.",
      answer: false,
      explanation: "`readonly` is a compile-time restriction on one type/reference. It is erased; other references or casts can still change the value. Use `Object.freeze` for runtime protection.",
    },
    {
      id: "m2-interface-vs-type",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A library wants users to be able to add their own properties to its `Theme` type. How should the library declare `Theme`?",
      options: ["As a type alias", "As an interface", "As an enum", "As a class"],
      answer: 1,
      explanation: "Only interfaces support declaration merging, which is what lets users augment `Theme` via module augmentation.",
    },
    {
      id: "m2-null-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "With `strict` on, `const u = users.find(x => x.id === id); console.log(u.name);` fails to compile. What is the best fix?",
      options: ["Write `u!.name`", "Turn off `strictNullChecks`", "Handle the `undefined` case, e.g. `if (!u) throw new Error(\"not found\")`", "Annotate `u` as `any`"],
      answer: 2,
      explanation: "`find` returns `User | undefined`. A real check handles the missing case at runtime; `!` and `any` only hide the problem.",
    },
    {
      id: "m2-never",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "What return type should a function have if it always throws an error?",
      accepted: ["never"],
      explanation: "`never` tells the compiler that the function never returns normally, so code after a call to it is unreachable.",
    },
  ],
  assignment: {
    title: "Type a product catalogue domain",
    brief: "Design the core types for a small online shop and implement a few runtime helpers that use them. The goal is to practise choosing the right everyday type for each piece of data and to keep untrusted input as `unknown` until validated.",
    requirements: [
      "Define `Product`, `Category`, `CartLine` and `Cart` with interfaces or type aliases, using `readonly` for identifiers and optional properties where data may be missing",
      "Represent price ranges as a named tuple `[min: number, max: number]`",
      "Store stock levels in a `Record<string, number>` (or a `Map`) keyed by SKU",
      "Write `parseProduct(input: unknown): Product` that validates a parsed JSON object at runtime",
      "Write `cartTotal(cart: Cart): number` that accepts the cart as readonly data and does not mutate it",
    ],
    acceptanceCriteria: [
      "The project compiles with `strict: true` and `noUncheckedIndexedAccess: true`",
      "No `any` appears in the code (search for it)",
      "`parseProduct` throws a descriptive error for at least three kinds of invalid input",
      "Attempting to `push` into the cart lines inside `cartTotal` is a compile error",
    ],
    stretchGoals: [
      "Augment a global interface (e.g. `Window`) with a typed `shop` debug helper",
      "Add `exactOptionalPropertyTypes` and fix any new errors",
    ],
  },
  summary: [
    "Annotate parameters and public return types; let inference handle locals.",
    "Use lowercase primitives; prefer `unknown` to `any`; use `never` for impossible values and `void` for ignored returns.",
    "strictNullChecks makes `null`/`undefined` explicit and forces you to handle them.",
    "Arrays, readonly arrays, tuples, object types and index signatures model collections and records; `readonly` is shallow and compile-time only.",
    "Interfaces merge and extend; type aliases name anything. Pick a convention and use each where it shines.",
  ],
};

export default everydayTypes;
