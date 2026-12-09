import type { Module } from "@/types/content";
import unionAndIntersectionTypes from "../lessons/composing-types/union-and-intersection-types";
import literalTypesAndEnums from "../lessons/composing-types/literal-types-and-enums";
import typeInference from "../lessons/composing-types/type-inference";

const composingTypes: Module = {
  slug: "composing-types",
  title: "Composing Types: Unions, Literals, Enums and Inference",
  level: "beginner",
  introduction: "Everyday types describe single shapes; real data comes in several forms. This module shows how to combine types with unions and intersections, how to restrict values to exact literals with literal types, `as const` and enums (and what enums really compile to), and how TypeScript infers types you do not write, including widening, contextual typing and the `satisfies` operator.",
  objectives: [
    "Model values that can take several forms with union types and combine shapes with intersections",
    "Restrict values to closed sets with literal unions, `as const` and enums",
    "Explain the JavaScript emitted for enums and choose erasable alternatives when needed",
    "Predict inferred types and steer inference with annotations, `as const` and `satisfies`",
  ],
  lessons: [unionAndIntersectionTypes, literalTypesAndEnums, typeInference],
  quiz: [
    {
      id: "m3-union-or",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A `search` function accepts either a single query string or a list of query strings. Which parameter type fits?",
      options: ["`string & string[]`", "`string | string[]`", "`any`", "`[string, string[]]`"],
      answer: 1,
      optionNotes: ["No value is both a string and an array: this is `never`.", null, "`any` disables checking entirely.", "This is a tuple requiring both values at once."],
      explanation: "\"Either one or the other\" is a union. Inside the function, narrow with `typeof` or `Array.isArray`.",
    },
    {
      id: "m3-enum-runtime",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `enum Tier { Free, Pro }\nconsole.log(Object.keys(Tier).length);` },
      options: ["2", "4", "0", "1"],
      answer: 1,
      explanation: "Numeric enums emit a reverse mapping, so the object has keys `0`, `1`, `Free` and `Pro`.",
    },
    {
      id: "m3-satisfies",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "`const theme = { primary: \"#00f\" } satisfies Record<string, string>;` What is the type of `theme`?",
      options: ["`Record<string, string>`", "`{ primary: string }`", "`{ readonly primary: \"#00f\" }`", "`unknown`"],
      answer: 1,
      explanation: "`satisfies` keeps the inferred type. The property widens to `string` because there is no `as const` and the contextual type is plain `string`, but the key `primary` is preserved.",
    },
    {
      id: "m3-as-const",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`as const` makes an object immutable at runtime.",
      answer: false,
      explanation: "`as const` affects only types (literal types and `readonly`). Use `Object.freeze` for runtime immutability.",
    },
    {
      id: "m3-intersection",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`type Shape = Circle & Square;` where `Circle` has `kind: \"circle\"` and `Square` has `kind: \"square\"`. Every attempt to create a `Shape` fails. Why?",
      options: ["Intersections cannot contain literal types", "`Shape` is `never`: kind cannot be both values; a union was intended", "Square and Circle must be interfaces", "`&` only works with primitives"],
      answer: 1,
      explanation: "Intersecting types with conflicting literal discriminants reduces to `never`. `Circle | Square` describes a value that is one or the other.",
    },
    {
      id: "m3-inference-multi",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which declarations give `mode` the literal type `\"dark\"`? (Select all that apply)",
      options: ["`const mode = \"dark\";`", "`let mode = \"dark\";`", "`const { mode } = { mode: \"dark\" } as const;`", "`const { mode } = { mode: \"dark\" };`"],
      answers: [0, 2],
      explanation: "`const` primitives and `as const` keep literals. `let` and plain object properties widen to `string`.",
    },
  ],
  assignment: {
    title: "Type a notification settings module",
    brief: "Build a small, fully typed settings module for user notifications. Channels, frequencies and event types are fixed sets; settings come from JSON stored in a database and must be validated before use.",
    requirements: [
      "Declare `CHANNELS` (`email`, `sms`, `push`) and `FREQUENCIES` (`instant`, `daily`, `weekly`) with `as const` and derive literal union types from them",
      "Define a `NotificationSettings` type that combines a `UserRef` (`{ userId: string }`) with the preferences using an intersection",
      "Declare a defaults table with `satisfies Record<Channel, ...>` so every channel must have a default",
      "Write `parseSettings(json: string)` that returns either `{ ok: true; settings }` or `{ ok: false; error }` (a union) and validates every literal at runtime",
      "Avoid `enum`; the code must pass `erasableSyntaxOnly`",
    ],
    acceptanceCriteria: [
      "Adding a new channel to `CHANNELS` produces a compile error until the defaults table is updated",
      "`parseSettings` rejects unknown channels or frequencies with a clear error message",
      "No `any` and no `as` assertions except one documented cast in a type guard",
      "`tsc --noEmit --strict` passes",
    ],
    stretchGoals: ["Add a `describe(settings)` function whose return type is inferred, and check it in the editor", "Write unit tests with `node --test` for valid and invalid JSON"],
  },
  summary: [
    "Unions (`|`) model alternatives and require narrowing; intersections (`&`) combine requirements and may collapse to `never`.",
    "Literal unions and `as const` model closed sets with zero runtime cost; enums emit objects with reverse mappings for numeric members.",
    "Prefer erasable alternatives to enums when running TypeScript via type stripping.",
    "Inference widens mutable literals, flows context into callbacks, and `satisfies` validates without losing precision.",
  ],
};

export default composingTypes;
