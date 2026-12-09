import type { Module } from "@/types/content";
import typescriptWithReact from "../lessons/typescript-in-practice/typescript-with-react";
import typescriptWithNodejs from "../lessons/typescript-in-practice/typescript-with-nodejs";
import typescriptWithNestjs from "../lessons/typescript-in-practice/typescript-with-nestjs";

const typescriptInPractice: Module = {
  slug: "typescript-in-practice",
  title: "TypeScript in Practice: React, Node.js and NestJS",
  level: "advanced",
  introduction: "This module applies everything from the course to the three most common TypeScript environments. In React 19 you will type components, hooks, events, refs and context, and model UI state with discriminated unions. On Node.js 24 you will build typed services with native type stripping, validated configuration, typed Express 5 handlers and schema-first validation. In NestJS 11 you will see the one place where types drive runtime behaviour: decorator metadata powering dependency injection and DTO validation.",
  objectives: [
    "Type React 19 components, hooks, events, refs and context idiomatically",
    "Build a Node.js service whose boundaries are validated and whose internals are fully typed",
    "Explain how NestJS uses emitted type metadata for DI and validation, and avoid its pitfalls",
    "Choose the right typing strategy for each layer: inference, explicit types, runtime schemas",
  ],
  lessons: [typescriptWithReact, typescriptWithNodejs, typescriptWithNestjs],
  quiz: [
    {
      id: "m10-boundary",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these give you **runtime** guarantees about data shape? (Select all that apply)",
      options: ["`req: Request<{}, {}, CreateOrder>` in Express", "`CreateOrder.parse(req.body)` with Zod", "A NestJS DTO class with class-validator decorators plus a global ValidationPipe", "`const user: User = await res.json()` in a React component"],
      answers: [1, 2],
      explanation: "Only code that runs can check data: a schema parse or Nest's ValidationPipe acting on a DTO class. Generics and annotations are erased.",
    },
    {
      id: "m10-react-ref",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the type of `ref` after `const ref = useRef<HTMLInputElement>(null)` with React 19 types?",
      options: ["`MutableRefObject<HTMLInputElement>`", "`RefObject<HTMLInputElement | null>`", "`HTMLInputElement | null`", "`Ref<HTMLInputElement>`"],
      answer: 1,
      explanation: "React 19's types return `RefObject<T | null>` with a mutable `current`; `MutableRefObject` is deprecated and `useRef` requires an argument.",
    },
    {
      id: "m10-nest-di",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "After enabling `verbatimModuleSyntax` a developer changes `import { UsersService } from \"./users.service.js\"` to `import type { UsersService } ...` in a controller, and Nest now fails at startup. Why?",
      options: ["verbatimModuleSyntax disables decorators", "The type-only import is erased, so `design:paramtypes` no longer references the UsersService class", "Nest requires CommonJS", "Controllers cannot inject services"],
      answer: 1,
      explanation: "Decorator metadata needs a runtime reference to the class. A type-only import is erased, leaving `Object` in the metadata (or a compile error under isolatedModules).",
    },
    {
      id: "m10-express5",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In Express 5, an error thrown inside an `async` route handler is forwarded to the error-handling middleware without any wrapper.",
      answer: true,
      explanation: "Express 5 handles rejected promises from handlers and middleware, calling `next(err)` for you.",
    },
    {
      id: "m10-reducer-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `type A = { type: "inc"; by: number } | { type: "reset" };\nconst reduce = (s: number, a: A): number => (a.type === "inc" ? s + a.by : 0);\nconsole.log([{ type: "inc", by: 2 }, { type: "inc", by: 3 }, { type: "reset" }, { type: "inc", by: 1 }].reduce(reduce, 10));` },
      options: ["16", "1", "0", "6"],
      answer: 1,
      explanation: "10 → 12 → 15 → reset to 0 → 1. Narrowing on `type` makes `a.by` available only in the `inc` branch.",
    },
    {
      id: "m10-node-strip",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You want to run a NestJS app's source files directly with `node src/main.ts` on Node.js 24. What happens?",
      options: ["It works: Node strips types", "It fails: decorators and parameter properties need code generation that type stripping does not perform", "It works only with `--watch`", "It works if tsconfig has experimentalDecorators"],
      answer: 1,
      explanation: "Node's type stripping handles erasable syntax only and does not read tsconfig. Nest sources use legacy decorators and parameter properties, so they must be compiled with tsc or SWC.",
    },
  ],
  assignment: {
    title: "Full-stack typed feature: product catalogue",
    brief: "Build a small product catalogue with a typed backend (either Express 5 on Node.js 24 or NestJS 11) and a React 19 frontend. The contract between them (product shape, create/update payloads, error format) must be defined once and shared, and every boundary must be validated at runtime.",
    requirements: [
      "Backend: `GET /products`, `GET /products/:id`, `POST /products`, `PATCH /products/:id`, with validated params and bodies (Zod schemas or Nest DTO classes)",
      "Configuration loaded and validated at startup into a typed object; the app refuses to start with invalid env vars",
      "Central error handling mapping `unknown` errors to a typed `{ error: string; details?: unknown }` response",
      "Frontend: a typed `useProducts` hook whose state is a discriminated union (loading / error / success) and a generic `DataTable<T>` component",
      "A product form using React 19 form actions, narrowing `FormData` values before sending them",
      "Shared types/schemas live in one module imported by both sides",
    ],
    acceptanceCriteria: [
      "`tsc --noEmit` passes for both projects with `strict` and `noUncheckedIndexedAccess`",
      "Posting `{ \"name\": \"x\", \"price\": -1, \"isAdmin\": true }` returns 400 with readable messages, and unknown fields never reach the service",
      "Renaming a field in the shared product type produces compile errors in both backend and frontend until fixed",
      "No `any`, no non-null assertions on context or API data, and no interfaces used as Nest DTOs or injection types",
    ],
    stretchGoals: ["Generate an OpenAPI document from the schemas or DTOs", "Add a typed event emitter that publishes `product.created` events to a logger"],
  },
  summary: [
    "React: type props on the parameter, use `ComponentProps` for pass-through, discriminated unions for state, and React 19's ref-as-prop and `useRef(null)` patterns.",
    "Node.js: run erasable TypeScript natively, validate env and request data at the boundary, and derive types from schemas.",
    "Express 5 forwards async errors; error middleware handles `unknown` and maps it to responses.",
    "NestJS: legacy decorators plus emitted metadata power DI and validation, so DTOs and injected dependencies must be classes imported as values.",
  ],
};

export default typescriptInPractice;
