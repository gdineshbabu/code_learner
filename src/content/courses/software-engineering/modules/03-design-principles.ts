import type { Module } from "@/types/content";
import solidPrinciples from "../lessons/design-principles/solid-principles";
import creationalAndStructuralPatterns from "../lessons/design-principles/creational-and-structural-patterns";
import behavioralPatterns from "../lessons/design-principles/behavioral-patterns";

const designPrinciples: Module = {
  slug: "design-principles",
  title: "SOLID and Design Patterns",
  level: "intermediate",
  introduction: "Clean code (Module 2) keeps individual functions readable; design principles keep the *relationships* between modules healthy as a system grows. This module covers the five SOLID principles and the coupling and cohesion ideas beneath them, then the most useful Gang of Four patterns written the idiomatic JavaScript way: factories, builders, module singletons, adapters, decorators, facades and proxies, followed by strategy, observer, command, state machines, iterators and middleware. It closes with the anti-patterns that appear when patterns are applied without a real need.",
  objectives: [
    "Apply SRP, OCP, LSP, ISP and DIP to JavaScript classes, objects and functions, and recognise violations in review",
    "Use dependency injection and a composition root to make business logic independent of infrastructure",
    "Choose and implement creational and structural patterns (factory, builder, singleton, adapter, decorator, facade, proxy)",
    "Choose and implement behavioral patterns (strategy, observer, command, state, iterator, middleware)",
    "Judge when a principle or pattern adds value and when it is overkill",
  ],
  lessons: [solidPrinciples, creationalAndStructuralPatterns, behavioralPatterns],
  quiz: [
    {
      id: "m3-ocp-registry",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Your export feature supports CSV and JSON via `if (format === ...)` and product asks for XML and Parquet. Which change best follows the Open/Closed Principle?",
      options: ["Add two more `else if` branches", "Create a registry of exporter functions keyed by format and register new ones", "Make the exporter a singleton", "Subclass the exporter for every format and override every method"],
      answer: 1,
      optionNotes: ["This modifies tested code for every new format.", null, "Singletons do not address variation.", "Works, but inheritance is heavier than a registry of functions and risks LSP problems."],
      explanation: "A registry turns the variation point into data: new formats are added, existing code is not edited.",
    },
    {
      id: "m3-dip-test",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which code is easiest to unit test without a database?",
      options: [
        "`function save(u) { return new PgClient(URL).insert(u); }`",
        "`const save = ({ users }) => (u) => users.insert(u);`",
        "`import { db } from './db.js'; export const save = (u) => db.insert(u);`",
        "`function save(u) { return globalThis.db.insert(u); }`",
      ],
      answer: 1,
      explanation: "Only the second receives its dependency from outside (dependency injection), so a test can pass an in-memory `users` fake. The others hard-wire a concrete client, a module singleton or a global.",
    },
    {
      id: "m3-pattern-intent",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which pattern keeps an object's interface unchanged and adds behaviour such as caching or logging around it?",
      options: ["Adapter", "Facade", "Decorator", "Builder"],
      answer: 2,
      explanation: "Decorators preserve the interface and add behaviour. Adapters change the interface, facades simplify a subsystem, builders construct objects.",
    },
    {
      id: "m3-output-compose",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "What does this print?",
      code: {
        language: "javascript",
        code: `const log = [];
const mw = [
  async (ctx, next) => { log.push("a1"); await next(); log.push("a2"); },
  async (ctx, next) => { log.push("b1"); await next(); log.push("b2"); },
  async () => { log.push("handler"); },
];
const run = (i) => (mw[i] ? mw[i]({}, () => run(i + 1)) : Promise.resolve());
await run(0);
console.log(log.join(" "));`,
      },
      options: ["a1 b1 handler b2 a2", "a1 a2 b1 b2 handler", "handler b1 b2 a1 a2", "a1 b1 handler a2 b2"],
      answer: 0,
      explanation: "This is the middleware onion: code before `await next()` runs on the way in, code after it on the way out, in reverse order.",
    },
    {
      id: "m3-lsp-bool",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "The Liskov Substitution Principle only applies to code that uses `class` and `extends`.",
      answer: false,
      explanation: "LSP applies to any substitutable implementation of a contract, including duck-typed objects and functions passed as strategies or injected dependencies.",
    },
    {
      id: "m3-overkill",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which are good signals that introducing an abstraction or pattern is justified now? (Select all that apply)",
      options: ["A second payment provider is being integrated", "Unit tests need to replace the email sender with a fake", "You might need a different database in five years", "Three functions contain the same growing `switch` over notification type"],
      answers: [0, 1, 3],
      explanation: "A real second variant, a needed test seam and duplicated conditionals are concrete pains. A speculative future database change is YAGNI; refactoring later will be cheaper than maintaining the abstraction now.",
    },
  ],
  assignment: {
    title: "Refactor a notification service with SOLID and patterns",
    brief: "You inherit a single `NotificationService` class (in JavaScript) that formats messages, decides channels with nested `if`s on user preferences, calls an email SDK and an SMS SDK directly, retries failures inline, and tracks `isQueued`, `isSent`, `isFailed` booleans per notification. Redesign and reimplement it so that adding a channel, swapping a vendor or testing the logic no longer requires editing the core.",
    requirements: [
      "Define a channel interface (`send(recipient, message)`) and implement email and SMS channels as adapters over simulated vendor SDKs with different shapes",
      "Select channels through a registry (strategy) so that a new `push` channel is added without editing the dispatcher",
      "Add retries and logging as decorators that wrap any channel without modifying it",
      "Replace the status booleans with a state machine (`queued → sending → sent | failed`, `failed → sending` on retry)",
      "Emit `notification.sent` and `notification.failed` events through an emitter with unsubscribe support",
      "Wire all concrete implementations in one composition root and inject them into the dispatcher",
    ],
    acceptanceCriteria: [
      "Adding a `push` channel requires only a new adapter file and one registration line",
      "The dispatcher can be unit tested with in-memory fake channels and a fake clock, without any vendor code",
      "An invalid status transition (for example `sent → sending`) is rejected",
      "A short design note maps each part of the code to the SOLID principle or pattern it applies, and names one pattern you deliberately did not use and why",
    ],
    stretchGoals: [
      "Add a command-based outbox so failed notifications can be replayed",
      "Port the solution to TypeScript with interfaces for channels and a discriminated union for status",
    ],
  },
  summary: [
    "SOLID targets low coupling and high cohesion: one reason to change, pluggable variation points, honest substitutes, small surfaces and injected abstractions.",
    "Dependency injection plus a composition root keeps business logic independent of databases and vendors, and makes it testable.",
    "Creational and structural patterns in JavaScript are usually functions, closures, modules and `Proxy`; adapter, decorator, facade and proxy differ by intent.",
    "Behavioral patterns (strategy, observer, command, state, iterator, middleware) are built into the tools you already use.",
    "Patterns are tools, not goals: introduce them when a real variant, seam or pain appears, and avoid god objects and pattern-itis.",
  ],
};

export default designPrinciples;
