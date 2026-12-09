import type { Module } from "@/types/content";
import conditionalTypes from "../lessons/type-level-programming/conditional-types";
import mappedTypes from "../lessons/type-level-programming/mapped-types";
import templateLiteralTypes from "../lessons/type-level-programming/template-literal-types";
import advancedPatterns from "../lessons/type-level-programming/advanced-patterns";

const typeLevelProgramming: Module = {
  slug: "type-level-programming",
  title: "Type-Level Programming and Advanced Patterns",
  level: "advanced",
  introduction: "TypeScript's type system is expressive enough to compute new types from existing ones. This module teaches the three type-level tools that power modern libraries (conditional types with `infer`, mapped types with key remapping, and template literal types) and then combines them into production patterns: branded types, Result types, type-state builders, typed event emitters, `satisfies`, `const` type parameters and `using`. Every runnable example pairs a computed type with the runtime code that honours it, because types are erased and the runtime must still do the work.",
  objectives: [
    "Write and read conditional types, including `infer` and distribution over unions",
    "Transform object types with mapped types, modifiers and key remapping",
    "Build and parse string types with template literal types and intrinsic string types",
    "Apply advanced patterns (brands, Result, builders, emitters, satisfies) to real code",
    "Judge when type-level complexity pays off and when it hurts maintainability",
  ],
  lessons: [conditionalTypes, mappedTypes, templateLiteralTypes, advancedPatterns],
  quiz: [
    {
      id: "m8-exclude",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is `R`?",
      code: { language: "typescript", code: `type Status = "idle" | "loading" | "error" | "success";\ntype R = Exclude<Status, "idle" | "loading">;` },
      options: ["never", "\"error\" | \"success\"", "\"idle\" | \"loading\"", "Status"],
      answer: 1,
      explanation: "`Exclude` is a distributive conditional type: each member assignable to the second argument becomes `never` and disappears.",
    },
    {
      id: "m8-mapped-modifiers",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which mapped type turns `{ readonly a?: number }` into `{ a: number }`?",
      options: ["`{ [K in keyof T]: T[K] }`", "`{ -readonly [K in keyof T]-?: T[K] }`", "`{ readonly [K in keyof T]?: T[K] }`", "`Partial<T>`"],
      answer: 1,
      explanation: "`-readonly` removes readonly and `-?` removes optionality; a plain homomorphic copy would preserve both modifiers.",
    },
    {
      id: "m8-template",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `H` resolve to?",
      code: { language: "typescript", code: "type H = `on${Capitalize<\"open\" | \"close\">}`;" },
      options: ["\"onopen\" | \"onclose\"", "\"onOpen\" | \"onClose\"", "\"OnOpen\" | \"OnClose\"", "string"],
      answer: 1,
      explanation: "`Capitalize` distributes over the union and the template literal prefixes each result with `on`.",
    },
    {
      id: "m8-infer",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the built-in: `type Parameters<T extends (...args: any) => any> = T extends (...args: ____ P) => any ? P : never;`",
      accepted: ["infer"],
      explanation: "`infer P` captures the parameter list as a tuple type.",
    },
    {
      id: "m8-brand",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about branded types are true? (Select all that apply)",
      options: [
        "They prevent mixing values with the same runtime type at compile time",
        "They add a property to the value at runtime",
        "They should be created through a validating function",
        "A branded string can still be passed where a plain `string` is expected",
      ],
      answers: [0, 2, 3],
      explanation: "The brand is a phantom intersection that exists only in types, so nothing is added at runtime. Because `Brand = string & {...}` is a subtype of `string`, it is usable wherever a string is accepted, but not vice versa.",
    },
    {
      id: "m8-satisfies",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`satisfies` changes the type of the expression to the type on its right-hand side.",
      answer: false,
      explanation: "`satisfies` only checks compatibility; the expression keeps its own inferred type. That is the difference from an annotation or an `as` assertion.",
    },
  ],
  assignment: {
    title: "Type-safe API client generated from a route table",
    brief: "Build a small typed HTTP client whose types are derived from a single route table. The route table is a `const` object mapping route names to `{ method, path, response }` entries, with `path` strings such as `/users/:id`. Calls like `client.call(\"getUser\", { id: \"42\" })` must require exactly the path parameters of that route and return the route's response type wrapped in a `Result`.",
    requirements: [
      "Declare the route table with `as const satisfies Record<string, RouteDef>` so names and paths keep literal types",
      "Derive path parameters from each path with a template literal type using `infer`",
      "Return `Result<Response, ApiError>` where `ApiError` is a discriminated union handled exhaustively",
      "Brand IDs returned by the API (`UserId`, `OrderId`) and accept only branded IDs in follow-up calls",
      "Implement the runtime path interpolation and test it with a fake `fetch` function",
    ],
    acceptanceCriteria: [
      "Calling a route with a missing or misspelled parameter is a compile-time error",
      "Adding a new `ApiError` kind produces a compile error in the error-message function until it is handled",
      "Passing a `UserId` where an `OrderId` is expected does not compile",
      "Runtime tests show `/users/:id` with `{ id: \"a b\" }` produces `/users/a%20b`",
    ],
    stretchGoals: [
      "Generate an `on${Capitalize<RouteName>}Success` event map from the route names and emit events through a typed emitter",
      "Add type-level tests with Vitest's `expectTypeOf` for the parameter extraction type",
    ],
  },
  summary: [
    "Conditional types choose types by assignability; `infer` extracts parts; naked parameters distribute over unions.",
    "Mapped types iterate over keys, adjust modifiers and remap or filter keys with `as`.",
    "Template literal types build and parse string types; intrinsics change case.",
    "Brands, Result types, type-state builders, typed emitters, `satisfies` and `const` type parameters turn domain rules into compile-time checks.",
    "Types are erased: each computed type needs runtime code (and tests) that produces matching values.",
  ],
};

export default typeLevelProgramming;
