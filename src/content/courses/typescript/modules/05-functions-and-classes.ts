import type { Module } from "@/types/content";
import typingFunctionsAndOverloads from "../lessons/functions-and-classes/typing-functions-and-overloads";
import classesAndAccessModifiers from "../lessons/functions-and-classes/classes-and-access-modifiers";
import abstractClassesAndInterfaces from "../lessons/functions-and-classes/abstract-classes-and-interfaces";

const functionsAndClasses: Module = {
  slug: "functions-and-classes",
  title: "Functions and Classes",
  level: "intermediate",
  introduction: "Functions and classes are where types meet behaviour. This module covers precise function signatures (optional, default and rest parameters, function types, `this`, `void`, overloads), then typed classes: fields, parameter properties, inheritance with `override`, compile-time vs runtime privacy, and finally abstract classes, `implements` and the current state of decorators in TypeScript 5.",
  objectives: [
    "Write precise function signatures and function types, and choose between overloads, unions and generics",
    "Model stateful objects with typed classes, access modifiers and `#private` fields",
    "Use inheritance safely with `super`, `override` and `noImplicitOverride`",
    "Design with interfaces, abstract classes and the template-method pattern",
    "Explain standard vs legacy decorators and why frameworks like NestJS still use the legacy mode",
  ],
  lessons: [typingFunctionsAndOverloads, classesAndAccessModifiers, abstractClassesAndInterfaces],
  quiz: [
    {
      id: "m5-default-param",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Inside `function retry(times = 3) { … }`, what is the type of `times`?",
      options: ["`number | undefined`", "`number`", "`3`", "`any`"],
      answer: 1,
      explanation: "The type is inferred from the default value and widened to `number`. Inside the body it is never `undefined`, because the default applies when the argument is omitted or `undefined`.",
    },
    {
      id: "m5-overloads-runtime",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A function with three overload signatures compiles to three separate JavaScript functions.",
      answer: false,
      explanation: "Overload signatures are erased; only the single implementation is emitted. It must check its arguments at runtime.",
    },
    {
      id: "m5-private-leak",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An API returns a `User` class instance with `res.json(user)`. The class declares `private passwordHash: string`. Code review flags a leak. What is the most robust fix?",
      options: [
        "Mark the field `protected` instead",
        "Use a `#passwordHash` ECMAScript private field (or map to a DTO before serialising)",
        "Add `readonly`",
        "Enable `strictPropertyInitialization`",
      ],
      answer: 1,
      explanation: "TypeScript modifiers are erased, so `private`, `protected` and `readonly` fields are still serialised. A `#private` field is never included by `JSON.stringify`; mapping to an explicit response DTO is also good practice.",
    },
    {
      id: "m5-output-dispatch",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `abstract class A {\n  abstract tag(): string;\n  show() { return "<" + this.tag() + ">"; }\n}\nclass B extends A { tag() { return "b"; } }\nclass C extends B { override tag() { return "c" + super.tag(); } }\nconsole.log(new C().show());` },
      options: ["<b>", "<c>", "<cb>", "A compile error: A is abstract"],
      answer: 2,
      explanation: "`show` (from A) calls `this.tag()`, which dispatches to C's override; C calls `super.tag()` from B, giving `\"cb\"`. Only `new A()` would be an error.",
    },
    {
      id: "m5-implements-vs-extends",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements are correct? (Select all that apply)",
      options: [
        "A class can `extend` one class and `implement` several interfaces",
        "`implements` copies method implementations from the interface",
        "An abstract class can implement an interface and leave some members abstract",
        "`override` is required by the compiler only when `noImplicitOverride` is enabled",
      ],
      answers: [0, 2, 3],
      explanation: "Interfaces have no implementations to copy; `implements` is only a check. Abstract classes may implement interfaces partially, leaving the rest abstract for subclasses. Without `noImplicitOverride`, `override` is optional (but still checked when present).",
    },
    {
      id: "m5-this-param",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the signature so the compiler knows `this` is a `Button`: `function onClick(______, event: MouseEvent) { this.disable(); }`",
      accepted: ["this: Button", "this:Button"],
      explanation: "A first parameter named `this` declares the receiver type. It is erased in the emitted JavaScript.",
    },
  ],
  assignment: {
    title: "A typed task scheduler",
    brief: "Build a small task-scheduling library that exercises everything from this module: precise function types for task callbacks, classes with encapsulated state, an abstract base for task types and interfaces for pluggable dependencies.",
    requirements: [
      "Define `type TaskFn<T> = (signal: { cancelled: boolean }) => Promise<T>` and a `Clock` interface used for all time-dependent logic",
      "Create `abstract class Task<T>` with a template method `run()` that handles timing, retries and status, and protected abstract hooks `execute()` and `shouldRetry(error: unknown)`",
      "Implement at least two concrete tasks (e.g. `HttpTask` and `ComputeTask`) using `override` with `noImplicitOverride` enabled",
      "Create a `Scheduler` class that stores tasks in a `#private` queue and exposes a read-only `pending` getter",
      "Provide an overloaded `schedule()` method: `schedule(task: Task<T>)` and `schedule(name: string, fn: TaskFn<T>)`",
    ],
    acceptanceCriteria: [
      "`tsc --strict --noImplicitOverride --noEmit` passes",
      "Tests use a fake `Clock` to verify retries and timing without real waiting",
      "The scheduler's queue cannot be read or modified from outside (verified by a test using `Object.keys` / `JSON.stringify`)",
      "Calling `schedule` with an invalid combination of arguments is a compile error",
    ],
    stretchGoals: ["Add a standard (TS 5.0+) method decorator `@timed` that logs execution time, compiled with tsc", "Replace the overloads with a generic signature and compare readability"],
  },
  summary: [
    "Function signatures are contracts: parameters, optional/default/rest, function types, `this` and `void`/`never` returns.",
    "Overloads expose multiple signatures over one runtime implementation; unions and generics are often simpler.",
    "Class modifiers (`private`, `protected`, `readonly`) are compile-time only; `#private` is runtime privacy.",
    "`override` with `noImplicitOverride` keeps inheritance hierarchies honest.",
    "Interfaces define contracts, abstract classes share behaviour; standard decorators are TS 5.0+, legacy ones remain for NestJS/Angular.",
  ],
};

export default functionsAndClasses;
