# TypeScript course: curriculum coverage

Curriculum source: `task.md`, "COURSE 02: TypeScript – Complete Course".
10 modules, 26 lessons. Every curriculum bullet maps to a module → lesson (→ subtopic).

| # | Curriculum bullet | Module | Lesson (subtopic) | Status |
|---|---|---|---|---|
| 1 | Introduction to TypeScript | 01 getting-started | introduction-to-typescript | ✅ |
| 2 | JavaScript vs TypeScript | 01 getting-started | introduction-to-typescript (JavaScript vs TypeScript at a glance; Type erasure) | ✅ |
| 3 | Installation and configuration | 01 getting-started | installation-and-configuration | ✅ |
| 4 | Type annotations | 02 everyday-types | type-annotations-and-primitives | ✅ |
| 5 | Primitive types | 02 everyday-types | type-annotations-and-primitives | ✅ |
| 6 | Arrays and tuples | 02 everyday-types | arrays-tuples-and-objects | ✅ |
| 7 | Objects | 02 everyday-types | arrays-tuples-and-objects | ✅ |
| 8 | Interfaces | 02 everyday-types | interfaces-and-type-aliases | ✅ |
| 9 | Type aliases | 02 everyday-types | interfaces-and-type-aliases | ✅ |
| 10 | Union types | 03 composing-types | union-and-intersection-types | ✅ |
| 11 | Intersection types | 03 composing-types | union-and-intersection-types | ✅ |
| 12 | Literal types | 03 composing-types | literal-types-and-enums | ✅ |
| 13 | Enums | 03 composing-types | literal-types-and-enums | ✅ |
| 14 | Type inference | 03 composing-types | type-inference (incl. `satisfies`) | ✅ |
| 15 | Type narrowing | 04 narrowing | type-narrowing-and-type-guards | ✅ |
| 16 | Type guards | 04 narrowing | type-narrowing-and-type-guards (type predicates, assertion functions) | ✅ |
| 17 | Functions | 05 functions-and-classes | typing-functions-and-overloads | ✅ |
| 18 | Function overloads | 05 functions-and-classes | typing-functions-and-overloads | ✅ |
| 19 | Generics | 06 generics | generics (incl. `const` type parameters, `NoInfer`) | ✅ |
| 20 | Generic constraints | 06 generics | generic-constraints | ✅ |
| 21 | Utility types | 07 type-operators | utility-types | ✅ |
| 22 | keyof | 07 type-operators | keyof-typeof-and-indexed-access | ✅ |
| 23 | typeof | 07 type-operators | keyof-typeof-and-indexed-access | ✅ |
| 24 | Indexed access types | 07 type-operators | keyof-typeof-and-indexed-access | ✅ |
| 25 | Conditional types | 08 type-level-programming | conditional-types | ✅ |
| 26 | Mapped types | 08 type-level-programming | mapped-types | ✅ |
| 27 | Template literal types | 08 type-level-programming | template-literal-types | ✅ |
| 28 | Discriminated unions | 04 narrowing | discriminated-unions | ✅ |
| 29 | Classes and inheritance | 05 functions-and-classes | classes-and-access-modifiers | ✅ |
| 30 | Access modifiers | 05 functions-and-classes | classes-and-access-modifiers | ✅ |
| 31 | Abstract classes | 05 functions-and-classes | abstract-classes-and-interfaces (incl. decorators status) | ✅ |
| 32 | Modules | 09 modules-and-configuration | modules-and-declaration-files | ✅ |
| 33 | Declaration files | 09 modules-and-configuration | modules-and-declaration-files | ✅ |
| 34 | tsconfig | 09 modules-and-configuration | tsconfig-and-strict-mode (basics first in 01 installation-and-configuration) | ✅ |
| 35 | Strict mode | 09 modules-and-configuration | tsconfig-and-strict-mode | ✅ |
| 36 | Advanced TypeScript patterns | 08 type-level-programming | advanced-patterns (branded types, Result, builder, typed events, `using`) | ✅ |
| 37 | TypeScript with React | 10 typescript-in-practice | typescript-with-react | ✅ |
| 38 | TypeScript with Node.js | 10 typescript-in-practice | typescript-with-nodejs | ✅ |
| 39 | TypeScript with NestJS | 10 typescript-in-practice | typescript-with-nestjs | ✅ |

## Deliberate merges and additions

- "Introduction" and "JavaScript vs TypeScript" share one lesson; the comparison is a subtopic.
- "Type narrowing" and "Type guards" share one lesson (guards are a narrowing technique).
- "Functions" and "Function overloads" share one lesson.
- "Discriminated unions" is placed in the narrowing module (it depends on narrowing), before generics.
- "keyof", "typeof" and "indexed access types" are one lesson (type operators used together).
- "Modules" and "Declaration files" share one lesson; "tsconfig" and "Strict mode" share one lesson.
- Additions: Node.js native type stripping and `erasableSyntaxOnly` (TS 5.8), `satisfies` (4.9),
  `const` type parameters (5.0), standard decorators (5.0), `using` (5.2), `NoInfer` (5.4),
  inferred type predicates (5.5).
