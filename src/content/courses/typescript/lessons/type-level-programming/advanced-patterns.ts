import type { Lesson } from "@/types/content";

const advancedPatterns: Lesson = {
  slug: "advanced-patterns",
  title: "Advanced TypeScript Patterns for Production Code",
  level: "expert",
  minutes: 45,
  summary: "Branded types, Result types, typed builders and event emitters, `satisfies`, `const` type parameters, deep utility types, variance annotations and `using`.",
  objectives: [
    "Simulate nominal typing with branded types and smart constructors",
    "Model recoverable errors with a discriminated `Result` type instead of exceptions",
    "Build type-safe event emitters and builders that track state in their type parameters",
    "Use `satisfies`, `as const` and `const` type parameters to keep literal types without losing checks",
    "Explain deep utility types, variance annotations and the status of `using` declarations",
  ],
  keyConcepts: ["Branded types", "Smart constructor", "Result / Either", "Exhaustiveness with never", "Type-state builder", "Typed event emitter", "satisfies", "const type parameters", "DeepReadonly / DeepPartial", "Variance annotations", "using / Symbol.dispose"],

  what: `This lesson combines the building blocks from earlier lessons (generics, unions, conditional, mapped and template literal types) into **patterns** that appear in real TypeScript codebases and libraries:

- **Branded types** add a compile-time tag to a primitive (\`UserId\`, \`Email\`, \`Cents\`) so values that share a runtime type cannot be mixed up.
- **Result types** represent success or failure as data (\`{ ok: true, value } | { ok: false, error }\`), making error handling visible in signatures.
- **Type-state builders** and **typed event emitters** use generics to track what has been configured or which events exist.
- **\`satisfies\`** (TypeScript 4.9) and **\`const\` type parameters** (TypeScript 5.0) keep precise literal types while still validating against a wider type.
- **Deep utility types**, **variance annotations** (\`in\`/\`out\`, TypeScript 4.7) and **\`using\` declarations** (TypeScript 5.2) round out the toolbox.`,

  why: `Production bugs often come from values that are *type-correct but semantically wrong*: passing an \`orderId\` where a \`userId\` is expected (both \`string\`), adding cents to euros (both \`number\`), forgetting to handle an error path, or emitting \`"user:craeted"\` instead of \`"user:created"\`.

These patterns let the compiler catch those mistakes. They encode **domain rules** in types: an \`Email\` can only be produced by a validating constructor, a \`Result\` must be inspected before its value is used, a builder cannot \`build()\` before required fields are set, and an event payload must match its event name. Libraries such as Zod, tRPC, Effect, neverthrow and Drizzle are built on exactly these techniques.`,

  how: `Each pattern relies on a property of the checker you already know:

1. **Branding** exploits structural typing: \`string & { readonly __brand: "Email" }\` has an extra (phantom) property that plain strings lack, so a plain \`string\` is not assignable. At runtime the value is still a plain string; the brand exists only in types.
2. **Result types** are discriminated unions; narrowing on \`ok\` gives access to \`value\` or \`error\`, and an exhaustive \`switch\` with a \`never\` default catches unhandled cases.
3. **Builders and emitters** carry information in **type parameters** that change with each method call (\`Builder<{ url: true }>\`), or look up payload types with indexed access (\`Events[K]\`).
4. **\`satisfies\`** checks an expression against a type *without* changing the expression's inferred type; \`as const\` and \`const T\` ask the checker to infer the narrowest literal/readonly types.

All of these patterns compile to ordinary JavaScript objects and functions; the safety comes from how the types constrain the code that calls them.`,

  subtopics: [
    {
      title: "Branded (opaque) types and smart constructors",
      body: `Because TypeScript is structural, \`type UserId = string\` is just an alias: any string is accepted. A **brand** intersects the primitive with a phantom property so only values that went through a **smart constructor** (a function that validates and then casts) carry it.

Use a \`unique symbol\` key so the brand cannot be forged by writing an object literal and does not show up in autocompletion. The cost is one cast inside the constructor; everywhere else, the compiler enforces that only validated values flow through.`,
      code: {
        language: "typescript",
        code: `declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

type UserId = Brand<string, "UserId">;
type OrderId = Brand<string, "OrderId">;

declare function getOrder(id: OrderId): void;
declare const userId: UserId;
// getOrder(userId);
// error TS2345: Argument of type 'UserId' is not assignable to parameter of type 'OrderId'.`,
      },
    },
    {
      title: "Result types and exhaustive handling",
      body: `Exceptions are invisible in TypeScript signatures: \`function parse(s: string): Config\` may throw anything, and \`catch (e)\` gives you \`unknown\`. A **Result** type makes failure part of the return type, so callers *must* check \`ok\` before reading \`value\`.

Combine it with an error union and an exhaustive \`switch\`: assigning the unhandled value to \`never\` in the \`default\` branch turns a newly added error code into a compile error (*TS2322: Type '"RATE_LIMITED"' is not assignable to type 'never'*). Keep exceptions for truly unexpected failures (bugs, out-of-memory) and use Result for expected ones (validation, not found, conflicts).`,
      code: {
        language: "typescript",
        code: `type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
type FetchError = { kind: "NOT_FOUND" } | { kind: "TIMEOUT"; ms: number };

function describe(e: FetchError): string {
  switch (e.kind) {
    case "NOT_FOUND": return "missing";
    case "TIMEOUT": return \`timed out after \${e.ms}ms\`;
    default: {
      const unreachable: never = e; // compile error if a kind is not handled
      return unreachable;
    }
  }
}`,
      },
    },
    {
      title: "satisfies, as const and const type parameters",
      body: `- An **annotation** (\`const c: Config = {...}\`) checks the value but *widens* its type to \`Config\`, losing literal keys and values.
- **\`satisfies\`** (TS 4.9) checks the value against \`Config\` but keeps the inferred type: you get errors for typos *and* precise types for each property.
- **\`as const\`** infers the narrowest type: literals instead of \`string\`, \`readonly\` tuples instead of arrays.
- **\`const\` type parameters** (TS 5.0) make a generic function infer arguments *as if* they were written with \`as const\`, without the caller having to write it: \`function routes<const T extends readonly string[]>(r: T): T\` infers \`readonly ["home", "about"]\`.

\`satisfies\` and \`as const\` combine well: \`{ ... } as const satisfies Config\`.`,
      code: {
        language: "typescript",
        code: `type Theme = Record<string, \`#\${string}\` | [number, number, number]>;

const theme = {
  primary: "#0055ff",
  accent: [255, 128, 0],
} satisfies Theme;

theme.primary.toUpperCase();   // OK: known to be a string
theme.accent.map((c) => c / 255); // OK: known to be a tuple
// const bad = { primary: "blue" } satisfies Theme;
// error TS2322: Type '"blue"' is not assignable to type '\`#\${string}\` | [number, number, number]'.`,
      },
    },
    {
      title: "Deep utility types",
      body: `Built-in \`Partial\` and \`Readonly\` are shallow. Recursive mapped types apply the transformation at every level. Exclude functions (and usually built-in classes such as \`Date\` or \`Map\`) from recursion, otherwise their methods become optional or readonly in strange ways. For readonly arrays, homomorphic mapped types already map arrays to arrays, so \`DeepReadonly<string[]>\` becomes \`readonly string[]\`.`,
      code: {
        language: "typescript",
        code: `type DeepPartial<T> = T extends (...args: any[]) => any
  ? T
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;

type DeepReadonly<T> = T extends (...args: any[]) => any
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

interface Config { db: { host: string; ports: number[] }; debug: boolean }
type Overrides = DeepPartial<Config>; // { db?: { host?: string; ports?: (number | undefined)[] }; debug?: boolean }`,
      },
    },
    {
      title: "Variance annotations (in / out)",
      body: `Generic types are checked for **variance**: \`Producer<Cat>\` should be assignable to \`Producer<Animal>\` (covariant, the type is only *output*), while \`Consumer<Animal>\` should be assignable to \`Consumer<Cat>\` (contravariant, the type is only *input*). TypeScript normally **measures** variance by comparing instantiations structurally.

TypeScript 4.7 added optional annotations: \`interface Producer<out T>\`, \`interface Consumer<in T>\`, \`interface Box<in out T>\` (invariant). They document intent, let the checker skip measurement (helpful for very large recursive types) and produce errors if the declaration violates the annotation. Use them rarely, mainly in library code with performance problems; incorrect annotations make the checker accept unsound code.`,
      code: {
        language: "typescript",
        code: `interface Producer<out T> { get(): T }
interface Consumer<in T> { accept(value: T): void }

// interface Bad<out T> { accept(value: T): void }
// error TS2636: Type 'Bad<sub-T>' is not assignable to type 'Bad<super-T>' as implied by variance annotation.`,
      },
    },
    {
      title: "using declarations and Symbol.dispose (TypeScript 5.2)",
      body: `The TC39 **Explicit Resource Management** proposal adds \`using\` and \`await using\` declarations. When the enclosing block exits (normally or by an exception), the runtime calls the value's \`[Symbol.dispose]()\` (or \`[Symbol.asyncDispose]()\`) method, like \`try/finally\` but declarative. TypeScript supports the syntax since **5.2** and down-levels it for older targets (requires \`lib: ["esnext.disposable"]\` or \`ESNext\` and a \`Symbol.dispose\` polyfill where missing).

Runtime support is still rolling out: it shipped in Chrome 134 / V8 13.4 and therefore Node.js 24, while some other engines were still implementing it at the time of writing. Check your targets before relying on native \`using\`; TypeScript's down-levelled output works everywhere. This sandbox does not support the syntax, so the example is not runnable.`,
      code: {
        language: "typescript",
        code: `class TempFile implements Disposable {
  constructor(public path: string) { console.log("open", path); }
  [Symbol.dispose]() { console.log("delete", this.path); }
}

function work() {
  using file = new TempFile("/tmp/report.csv");
  console.log("writing", file.path);
} // file[Symbol.dispose]() runs here, even if an exception was thrown

work();
// open /tmp/report.csv
// writing /tmp/report.csv
// delete /tmp/report.csv`,
      },
    },
  ],

  syntax: {
    body: "Compact reference for the patterns in this lesson.",
    code: {
      language: "typescript",
      code: `// branded type + smart constructor
type Email = string & { readonly __brand: "Email" };
const toEmail = (s: string): Email | null => (s.includes("@") ? (s as Email) : null);

// result type
type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };

// exhaustive check helper
function assertNever(x: never): never { throw new Error("Unexpected: " + JSON.stringify(x)); }

// satisfies keeps literal types
const routes = { home: "/", about: "/about" } as const satisfies Record<string, \`/\${string}\`>;

// const type parameter (TS 5.0)
function tuple<const T extends readonly unknown[]>(...items: T): T { return items; }

// typed event map lookup
type Listener<E, K extends keyof E> = (payload: E[K]) => void;`,
    },
  },

  examples: [
    {
      id: "branded-money",
      title: "Branded types: never mix cents and euros",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `type Cents = number & { readonly __unit: "cents" };
type Euros = number & { readonly __unit: "euros" };

function cents(value: number): Cents {
  if (!Number.isInteger(value)) throw new Error("Cents must be an integer");
  return value as Cents;
}
const euros = (value: number) => value as Euros;
const toCents = (e: Euros): Cents => cents(Math.round(e * 100));

function addCents(a: Cents, b: Cents): Cents {
  return cents(a + b);
}

const price = cents(1999);
const shipping = toCents(euros(4.5));
console.log(addCents(price, shipping));
// addCents(price, euros(4.5));
// error TS2345: Argument of type 'Euros' is not assignable to parameter of type 'Cents'.

try {
  cents(10.5);
} catch (e) {
  console.log((e as Error).message);
}
console.log(typeof price);`,
      expectedOutput: `2449
Cents must be an integer
number`,
      explanation: "At runtime `price` is just a number (`typeof` proves it), so branding costs nothing. At compile time, `Cents` and `Euros` are incompatible because their phantom `__unit` properties differ, and the only way to obtain a `Cents` is through `cents()`, which validates. This is the standard way to get nominal-like typing in a structural type system.",
    },
    {
      id: "result-type",
      title: "Result type instead of throwing",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

type ParseError = { kind: "EMPTY" } | { kind: "NOT_A_NUMBER"; input: string } | { kind: "NEGATIVE"; value: number };

function parseQuantity(input: string): Result<number, ParseError> {
  if (input.trim() === "") return err({ kind: "EMPTY" });
  const n = Number(input);
  if (Number.isNaN(n)) return err({ kind: "NOT_A_NUMBER", input });
  if (n < 0) return err({ kind: "NEGATIVE", value: n });
  return ok(n);
}

function message(e: ParseError): string {
  switch (e.kind) {
    case "EMPTY": return "Please enter a quantity";
    case "NOT_A_NUMBER": return \`"\${e.input}" is not a number\`;
    case "NEGATIVE": return \`\${e.value} must be positive\`;
    default: {
      const unreachable: never = e;
      return unreachable;
    }
  }
}

for (const input of ["3", "", "abc", "-2"]) {
  const r = parseQuantity(input);
  console.log(r.ok ? "quantity " + r.value : message(r.error));
}`,
      expectedOutput: `quantity 3
Please enter a quantity
"abc" is not a number
-2 must be positive`,
      explanation: "The signature `Result<number, ParseError>` tells callers every way the function can fail. `r.value` is only accessible after checking `r.ok` (narrowing on the discriminant), and the `never` assignment in `message` makes adding a new error kind a compile error until it is handled. `Result<T, never>` / `Result<never, E>` helpers keep construction concise.",
    },
    {
      id: "typed-emitter",
      title: "A type-safe event emitter",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `class TypedEmitter<Events extends Record<string, unknown>> {
  private listeners: { [K in keyof Events]?: Array<(payload: Events[K]) => void> } = {};

  on<K extends keyof Events>(event: K, listener: (payload: Events[K]) => void): () => void {
    (this.listeners[event] ??= []).push(listener);
    return () => {
      this.listeners[event] = this.listeners[event]?.filter((l) => l !== listener);
    };
  }

  emit<K extends keyof Events>(event: K, payload: Events[K]): number {
    const list = this.listeners[event] ?? [];
    for (const listener of list) listener(payload);
    return list.length;
  }
}

type ShopEvents = {
  "order:created": { id: string; total: number };
  "order:cancelled": { id: string; reason: string };
};

const bus = new TypedEmitter<ShopEvents>();
const off = bus.on("order:created", (o) => console.log("created", o.id, o.total));
bus.on("order:cancelled", (o) => console.log("cancelled", o.id, o.reason));

bus.emit("order:created", { id: "o1", total: 42 });
bus.emit("order:cancelled", { id: "o1", reason: "out of stock" });
off();
console.log("listeners notified:", bus.emit("order:created", { id: "o2", total: 5 }));
// bus.emit("order:craeted", ...)  -> error TS2345: Argument of type '"order:craeted"' is not assignable to parameter of type 'keyof ShopEvents'.
// bus.emit("order:created", { id: "o3" }) -> error TS2345: Property 'total' is missing ...`,
      expectedOutput: `created o1 42
cancelled o1 out of stock
listeners notified: 0`,
      explanation: "The event map type is the single source of truth. `K extends keyof Events` constrains event names, and the indexed access `Events[K]` ties each payload to its event, so listeners receive correctly typed payloads without casts. The mapped type for `listeners` keeps one typed array per event. Node's `EventEmitter` in `@types/node` supports a similar generic event map since `@types/node` 20.",
    },
    {
      id: "type-state-builder",
      title: "Builder that tracks required fields in its type",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `type RequestState = { url: boolean; method: boolean };

class RequestBuilder<S extends RequestState = { url: false; method: false }> {
  private constructor(private readonly parts: { url?: string; method?: string; headers: Record<string, string> }) {}

  static create() {
    return new RequestBuilder({ headers: {} });
  }

  url(url: string): RequestBuilder<{ url: true; method: S["method"] }> {
    return new RequestBuilder({ ...this.parts, url });
  }

  method(method: "GET" | "POST"): RequestBuilder<{ url: S["url"]; method: true }> {
    return new RequestBuilder({ ...this.parts, method });
  }

  header(name: string, value: string): RequestBuilder<S> {
    return new RequestBuilder({ ...this.parts, headers: { ...this.parts.headers, [name]: value } });
  }

  // 'this' parameter: build() is only callable when both flags are true
  build(this: RequestBuilder<{ url: true; method: true }>) {
    return { url: this.parts.url!, method: this.parts.method!, headers: this.parts.headers };
  }
}

const req = RequestBuilder.create().method("POST").header("x-id", "7").url("/orders").build();
console.log(req);
// RequestBuilder.create().url("/orders").build();
// error TS2684: The 'this' context of type 'RequestBuilder<{ url: true; method: false; }>' is not assignable to method's 'this' of type 'RequestBuilder<{ url: true; method: true; }>'.`,
      expectedOutput: "{ url: '/orders', method: 'POST', headers: { 'x-id': '7' } }",
      explanation: "Each method returns a builder whose type parameter records what has been set. `build` declares a `this` parameter that requires both flags to be `true`, so calling it too early is a compile-time error rather than a runtime `undefined`. At runtime the builder is an ordinary immutable object; the `!` assertions in `build` are justified by the type-state.",
    },
    {
      id: "satisfies-config",
      title: "Real-world: satisfies and const type parameters for config",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `type Env = "development" | "production";
type FeatureConfig = Record<string, { enabled: boolean; envs: readonly Env[] }>;

const features = {
  newCheckout: { enabled: true, envs: ["development"] },
  darkMode: { enabled: true, envs: ["development", "production"] },
} as const satisfies FeatureConfig;
// Typo "prod" would fail: Type '"prod"' is not assignable to type 'Env'.

type FeatureName = keyof typeof features; // "newCheckout" | "darkMode" (not string!)

function isOn(name: FeatureName, env: Env): boolean {
  const f: FeatureConfig[string] = features[name];
  return f.enabled && f.envs.includes(env);
}

// const type parameter: infers a readonly tuple of literals without 'as const' at the call site
function defineSteps<const T extends readonly string[]>(steps: T): T {
  return steps;
}
const steps = defineSteps(["cart", "shipping", "payment"]); // readonly ["cart", "shipping", "payment"]
type Step = (typeof steps)[number];                         // "cart" | "shipping" | "payment"

const next = (s: Step): Step | null => steps[steps.indexOf(s) + 1] ?? null;

console.log(isOn("newCheckout", "production"), isOn("darkMode", "production"));
console.log(next("cart"), next("payment"));`,
      expectedOutput: `false true
shipping null`,
      explanation: "With an annotation (`const features: FeatureConfig`) the keys would widen to `string` and `isOn(\"typo\", ...)` would compile. `satisfies` validates the shape while `keyof typeof features` stays the exact union of names. The `const` type parameter (TypeScript 5.0) gives `defineSteps` literal tuple inference, so `Step` is derived from the array instead of being declared twice.",
    },
  ],

  internals: `### Why these patterns work in the checker

- **Brands** are intersections. \`string & { __brand: "Email" }\` is a subtype of \`string\` (so it can be used anywhere a string can), but \`string\` is not assignable to it because the property is missing. Intersections with object types on primitives are never "reduced" to \`never\`, which is what makes the trick legal. Since TypeScript 4.8, \`{}\` intersections are also used by \`NonNullable<T> = T & {}\`.
- **Discriminated unions** are narrowed by the control-flow analysis built in the binder: each \`case\` creates a flow node that filters the union by the discriminant's literal type. After all members are removed, the remaining type is \`never\`, which is only assignable to \`never\`.
- **\`satisfies\`** performs an assignability check of the expression to the target type (including excess property checks and contextual typing for literals) but the expression's type is the *inferred* type, not the target.
- **\`const\` type parameters** set a flag that makes inference treat the argument as if it were in a const context, preferring literal types and readonly tuples.
- **Variance** is normally measured by instantiating the generic with marker types (\`sub-T\`, \`super-T\`) and comparing structurally; results are cached per declaration. Annotations replace the measurement and are validated against the declaration.
- **\`using\`**: when targeting below \`ESNext\`, tsc emits helper functions (\`__addDisposableResource\`, \`__disposeResources\`) wrapping the block in \`try/catch/finally\`, and collects errors from multiple disposals into a \`SuppressedError\`.`,

  mistakes: [
    {
      title: "Casting to a brand outside a validating constructor",
      explanation: "A brand is only meaningful if the single path to create it validates. Scattered `as Email` casts defeat the purpose.",
      wrong: { language: "typescript", code: `const email = form.value as Email; // unchecked, any string becomes an Email` },
      right: { language: "typescript", code: `const email = parseEmail(form.value); // Email | null, validated in one place\nif (email) sendWelcome(email);` },
    },
    {
      title: "Annotating config objects and losing literal types",
      explanation: "A type annotation widens the value to the annotated type; keys become `string` and values lose their literal types. Use `satisfies` to check without widening.",
      wrong: { language: "typescript", code: `const routes: Record<string, string> = { home: "/", about: "/about" };\ntype R = keyof typeof routes; // string` },
      right: { language: "typescript", code: `const routes = { home: "/", about: "/about" } satisfies Record<string, string>;\ntype R = keyof typeof routes; // "home" | "about"` },
    },
    {
      title: "Ignoring the error side of a Result",
      explanation: "Reading `.value` without checking `.ok` is a compile error, but casting or using `!` hides it. Narrow on the discriminant, or provide helpers such as `unwrapOr`.",
      wrong: { language: "typescript", code: `const qty = (parseQuantity(input) as { ok: true; value: number }).value;` },
      right: { language: "typescript", code: `const r = parseQuantity(input);\nconst qty = r.ok ? r.value : 1;` },
    },
    {
      title: "Over-engineering types",
      explanation: "Type-level cleverness has costs: slower editors, unreadable errors, and code teammates cannot maintain. Prefer the simplest type that prevents real bugs, and add tests for complex types (e.g. with `expectTypeOf` from Vitest or `tsd`).",
    },
  ],

  bestPractices: [
    "Brand identifiers and units that are easy to mix up (IDs, money, timestamps) and create them only through validating constructors.",
    "Use Result types for expected failures at module boundaries; keep exceptions for bugs and truly exceptional conditions.",
    "Add a `never`-based exhaustiveness check (or `assertNever`) to every switch over a union that may grow.",
    "Prefer `satisfies` (often with `as const`) for configuration objects and lookup tables.",
    "Use `const` type parameters in library APIs that should infer literal tuples or objects.",
    "Test complex types with type-level assertions (`expectTypeOf`, `tsd`) and keep them documented.",
  ],

  interview: [
    {
      question: "TypeScript is structural. How do you prevent mixing two IDs that are both strings?",
      answer: "Use branded types: `type UserId = string & { readonly __brand: \"UserId\" }`. The phantom property makes plain strings and other brands incompatible at compile time while the runtime value stays a string. Create branded values only through a validating smart constructor that performs the single cast.",
      level: "advanced",
    },
    {
      question: "What is the difference between a type annotation, `as`, and `satisfies`?",
      answer: "An annotation checks the value and gives the variable the annotated (wider) type. `as` is an assertion: it changes the type with only a weak compatibility check and can hide errors. `satisfies` checks the value against the type (including excess properties) but keeps the expression's inferred, more precise type.",
      level: "intermediate",
    },
    {
      question: "What do `const` type parameters do?",
      answer: "Introduced in TypeScript 5.0, `function f<const T>(x: T)` makes inference treat the argument as if written with `as const`, inferring literal types and readonly tuples (e.g. `readonly [\"a\", \"b\"]` instead of `string[]`) without the caller writing `as const`. The constraint should usually be `readonly` (e.g. `readonly unknown[]`), otherwise inference falls back to the mutable constraint.",
      level: "advanced",
    },
    {
      question: "What are variance annotations and when would you use them?",
      answer: "`in`, `out` and `in out` on type parameters (TypeScript 4.7) declare contravariance, covariance or invariance. They let the checker skip variance measurement and validate the declaration. They are mostly used to fix performance problems or clarify intent in complex library types; normal application code rarely needs them.",
      level: "expert",
    },
    {
      question: "What does `using` do and what is its status?",
      answer: "`using x = resource` (TypeScript 5.2, TC39 Explicit Resource Management) calls `x[Symbol.dispose]()` when the block exits, even on exceptions; `await using` calls `Symbol.asyncDispose`. TypeScript down-levels it for older targets. Native support exists in recent V8 (Chrome 134+, Node.js 24); check other engines and polyfill `Symbol.dispose` when needed.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "result-helpers",
      title: "Result helpers: map, unwrapOr, all",
      difficulty: "medium",
      language: "typescript",
      prompt: `Given \`type Result<T, E> = { ok: true; value: T } | { ok: false; error: E }\`, implement:

- \`mapResult(r, fn)\`: applies \`fn\` to the value of a success, returns failures unchanged.
- \`unwrapOr(r, fallback)\`: returns the value or the fallback.
- \`all(results)\`: returns \`{ ok: true, value: [...values] }\` if every result succeeded, otherwise the **first** failure.`,
      requirements: ["Do not throw", "Return failures unchanged (same object is fine)", "Preserve the order of values in `all`"],
      input: "unwrapOr(mapResult({ ok: true, value: 2 }, (n) => n * 3), 0)",
      expectedOutput: "6",
      starter: `type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

function mapResult<T, U, E>(r: Result<T, E>, fn: (value: T) => U): Result<U, E> {
  throw new Error("not implemented");
}

function unwrapOr<T, E>(r: Result<T, E>, fallback: T): T {
  throw new Error("not implemented");
}

function all<T, E>(results: Result<T, E>[]): Result<T[], E> {
  throw new Error("not implemented");
}
`,
      hints: [
        "Narrow with `if (r.ok)`; inside the branch `r.value` is available.",
        "`mapResult` returns `{ ok: true, value: fn(r.value) }` for successes and `r` for failures.",
        "In `all`, loop and `return r` as soon as `!r.ok`; otherwise push `r.value`.",
      ],
      tests: [
        { description: "map success", call: "mapResult({ ok: true, value: 2 }, (n) => n * 3)", expected: { ok: true, value: 6 } },
        { description: "map failure unchanged", call: `mapResult({ ok: false, error: "bad" }, (n) => n * 3)`, expected: { ok: false, error: "bad" } },
        { description: "unwrapOr success", call: "unwrapOr({ ok: true, value: 5 }, 0)", expected: 5 },
        { description: "unwrapOr failure", call: `unwrapOr({ ok: false, error: "x" }, 0)`, expected: 0 },
        { description: "all successes", call: "all([{ ok: true, value: 1 }, { ok: true, value: 2 }])", expected: { ok: true, value: [1, 2] } },
        { description: "all returns first failure", call: `all([{ ok: true, value: 1 }, { ok: false, error: "e1" }, { ok: false, error: "e2" }])`, expected: { ok: false, error: "e1" }, hidden: true },
        { description: "all of empty list", call: "all([])", expected: { ok: true, value: [] }, hidden: true },
      ],
      solution: `type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

function mapResult<T, U, E>(r: Result<T, E>, fn: (value: T) => U): Result<U, E> {
  return r.ok ? { ok: true, value: fn(r.value) } : r;
}

function unwrapOr<T, E>(r: Result<T, E>, fallback: T): T {
  return r.ok ? r.value : fallback;
}

function all<T, E>(results: Result<T, E>[]): Result<T[], E> {
  const values: T[] = [];
  for (const r of results) {
    if (!r.ok) return r;
    values.push(r.value);
  }
  return { ok: true, value: values };
}`,
      explanation: "Every helper narrows on the `ok` discriminant, so the compiler guarantees `value` is only read from successes. Returning `r` for a failure is type-safe because, after narrowing, `r` is `{ ok: false; error: E }`, which is assignable to `Result<U, E>` for any `U`. These are the core combinators of libraries like neverthrow.",
    },
    {
      kind: "code",
      id: "branded-email",
      title: "Smart constructor for a branded Email",
      difficulty: "easy",
      language: "typescript",
      prompt: "Implement `parseEmail(input: string): Email | null` where `type Email = string & { readonly __brand: \"Email\" }`. Trim and lowercase the input; it is valid if it contains exactly one `@` with at least one character before it, and the part after it contains a `.` that is neither its first nor last character. Return the normalised branded string or `null`.",
      requirements: ["Normalise with trim and lowercase", "Exactly one `@`", "Domain contains a dot that is not at its start or end"],
      input: `parseEmail("  Ada@Example.com ")`,
      expectedOutput: "ada@example.com",
      starter: `type Email = string & { readonly __brand: "Email" };

function parseEmail(input: string): Email | null {
  return input as Email;
}
`,
      hints: [
        "`const value = input.trim().toLowerCase();` then `value.split(\"@\")`.",
        "Require exactly two parts and a non-empty local part.",
        "For the domain `d`: `const i = d.indexOf(\".\")` must satisfy `i > 0` and `d.lastIndexOf(\".\") < d.length - 1`.",
      ],
      tests: [
        { description: "normalises a valid email", call: `parseEmail("  Ada@Example.com ")`, expected: "ada@example.com" },
        { description: "missing @", call: `parseEmail("ada.example.com")`, expected: null },
        { description: "two @", call: `parseEmail("a@b@c.com")`, expected: null },
        { description: "empty local part", call: `parseEmail("@example.com")`, expected: null, hidden: true },
        { description: "domain without dot", call: `parseEmail("ada@localhost")`, expected: null, hidden: true },
        { description: "trailing dot", call: `parseEmail("ada@example.")`, expected: null, hidden: true },
      ],
      solution: `type Email = string & { readonly __brand: "Email" };

function parseEmail(input: string): Email | null {
  const value = input.trim().toLowerCase();
  const parts = value.split("@");
  if (parts.length !== 2) return null;
  const [local, domain] = parts;
  if (local.length === 0) return null;
  const firstDot = domain.indexOf(".");
  if (firstDot <= 0 || domain.lastIndexOf(".") === domain.length - 1) return null;
  return value as Email;
}`,
      explanation: "The function is the only place where `as Email` appears, so any `Email` in the codebase is known to be normalised and validated. Functions such as `sendWelcome(to: Email)` then reject unvalidated strings at compile time, while the runtime value remains an ordinary string.",
    },
    {
      kind: "code",
      id: "typed-emitter-once",
      title: "Typed emitter with once()",
      difficulty: "hard",
      language: "typescript",
      prompt: "Implement `createEmitter<Events extends Record<string, unknown>>()` returning `{ on, once, emit }`. `on(event, fn)` registers a listener and returns an unsubscribe function; `once(event, fn)` registers a listener that runs at most once; `emit(event, payload)` calls listeners in registration order and returns how many were called. Listener types must be `(payload: Events[K]) => void`.",
      requirements: ["Listeners run in registration order", "`once` listeners are removed after their first call", "Unsubscribe removes only that listener", "`emit` returns the number of listeners called"],
      input: `const e = createEmitter(); e.once("a", () => {}); [e.emit("a", 1), e.emit("a", 1)]`,
      expectedOutput: "[ 1, 0 ]",
      starter: `function createEmitter<Events extends Record<string, unknown>>() {
  return {
    on<K extends keyof Events>(event: K, fn: (payload: Events[K]) => void): () => void {
      return () => {};
    },
    once<K extends keyof Events>(event: K, fn: (payload: Events[K]) => void): () => void {
      return () => {};
    },
    emit<K extends keyof Events>(event: K, payload: Events[K]): number {
      return 0;
    },
  };
}
`,
      hints: [
        "Store listeners in a `Map<keyof Events, Array<(payload: any) => void>>`.",
        "`once` can wrap `fn` in a function that unsubscribes itself before calling `fn`.",
        "In `emit`, iterate over a copy (`[...list]`) so removals during emission do not skip listeners.",
      ],
      tests: [
        { description: "once runs only once", call: `(() => { const e = createEmitter(); e.once("a", () => {}); return [e.emit("a", 1), e.emit("a", 1)]; })()`, expected: [1, 0] },
        { description: "payload delivered in order", call: `(() => { const e = createEmitter(); const log = []; e.on("x", (p) => log.push("1:" + p)); e.on("x", (p) => log.push("2:" + p)); e.emit("x", "hi"); return log; })()`, expected: ["1:hi", "2:hi"] },
        { description: "unsubscribe removes listener", call: `(() => { const e = createEmitter(); const off = e.on("a", () => {}); e.on("a", () => {}); off(); return e.emit("a", null); })()`, expected: 1 },
        { description: "unknown event returns 0", call: `createEmitter().emit("nothing", 1)`, expected: 0, hidden: true },
        { description: "once removed before running does not run", call: `(() => { const e = createEmitter(); let n = 0; const off = e.once("a", () => n++); off(); e.emit("a", 1); return n; })()`, expected: 0, hidden: true },
      ],
      solution: `function createEmitter<Events extends Record<string, unknown>>() {
  type AnyListener = (payload: any) => void;
  const listeners = new Map<keyof Events, AnyListener[]>();

  function on<K extends keyof Events>(event: K, fn: (payload: Events[K]) => void): () => void {
    const list = listeners.get(event) ?? [];
    list.push(fn);
    listeners.set(event, list);
    return () => {
      const current = listeners.get(event) ?? [];
      listeners.set(event, current.filter((l) => l !== fn));
    };
  }

  function once<K extends keyof Events>(event: K, fn: (payload: Events[K]) => void): () => void {
    const off = on(event, (payload: Events[K]) => {
      off();
      fn(payload);
    });
    return off;
  }

  function emit<K extends keyof Events>(event: K, payload: Events[K]): number {
    const list = [...(listeners.get(event) ?? [])];
    for (const listener of list) listener(payload);
    return list.length;
  }

  return { on, once, emit };
}`,
      explanation: "The public signatures tie each event name to its payload type via `Events[K]`; internally the map stores loosely typed listeners, which is a common and safe compromise because all writes go through the typed `on`. `once` reuses `on` and unsubscribes before calling the user's function, and `emit` iterates over a copy so a listener that unsubscribes during emission does not break the loop.",
    },
    {
      kind: "self-check",
      id: "deep-types",
      title: "Deep utility types and satisfies",
      difficulty: "hard",
      language: "typescript",
      prompt: `Implement \`DeepReadonly<T>\` (leave functions untouched) and answer the questions.

\`\`\`ts
interface State { user: { name: string; tags: string[] }; save: () => void }
type R = DeepReadonly<State>;

const palette = { primary: "#fff", sizes: [1, 2] } satisfies Record<string, string | number[]>;
type P = typeof palette.primary;

function pair<const T extends readonly unknown[]>(...xs: T) { return xs; }
const q = pair("a", 1);
\`\`\`

1. What is \`R\`?
2. What is \`P\`, and what would it be if \`palette\` were annotated with \`: Record<string, string | number[]>\` instead?
3. What is the type of \`q\`?`,
      requirements: ["Recursive conditional + mapped type", "Functions are not transformed", "Answer all three questions"],
      hints: [
        "Check for functions first: `T extends (...args: any[]) => any ? T : ...`.",
        "A homomorphic mapped type turns `string[]` into `readonly string[]` automatically.",
        "`satisfies` keeps the inferred type; an annotation replaces it.",
      ],
      checklist: [
        "`DeepReadonly<T> = T extends (...args: any[]) => any ? T : T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T`",
        "`R` is `{ readonly user: { readonly name: string; readonly tags: readonly string[] }; readonly save: () => void }`",
        "`P` is `string` with satisfies; with the annotation, `palette.primary` is `string | number[]`",
        "`q` is `readonly [\"a\", 1]` (it would be `(string | number)[]` without `const`)",
      ],
      solution: `type DeepReadonly<T> = T extends (...args: any[]) => any
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

// 1. { readonly user: { readonly name: string; readonly tags: readonly string[] }; readonly save: () => void }
// 2. P = string (satisfies keeps inference); annotated: string | number[]
// 3. readonly ["a", 1]`,
      explanation: "The function check must come first, because functions are objects and would otherwise be mapped into an object type without call signatures. `satisfies` validates without widening, and the `const` modifier on `T` asks inference for literal readonly tuples. Note that `\"#fff\"` stays `string`, not the literal, because object properties are mutable and widen without `as const`.",
    },
  ],

  quiz: [
    {
      id: "q-brand-runtime",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "typescript", code: `type UserId = string & { readonly __brand: "UserId" };\nconst id = "u_1" as UserId;\nconsole.log(typeof id, id.length);` },
      options: ["object 3", "string 3", "UserId 3", "string undefined"],
      answer: 1,
      explanation: "Brands are compile-time only. At runtime `id` is a normal string of length 3.",
    },
    {
      id: "q-satisfies-vs-annotation",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "`const cfg = { port: 3000 } satisfies { port: number | string }`. What is the type of `cfg.port`?",
      options: ["number | string", "number", "3000", "unknown"],
      answer: 1,
      optionNotes: ["That would be the type with an annotation.", null, "Only with `as const` would it be the literal 3000.", null],
      explanation: "`satisfies` checks against the target type but keeps the inferred type of the expression, which for a mutable property is `number`.",
    },
    {
      id: "q-exhaustive",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A new member `{ kind: \"REFUND\" }` is added to a union handled by a switch whose `default` branch does `const x: never = action;`. What happens?",
      options: ["The code compiles and REFUND falls into default at runtime", "A compile error appears in the default branch until REFUND is handled", "TypeScript inserts a runtime check", "The switch is ignored"],
      answer: 1,
      explanation: "The unhandled member reaches `default`, so `action` is `{ kind: \"REFUND\" }` there, which is not assignable to `never`: TS2322.",
    },
    {
      id: "q-const-type-param",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which modifier (TypeScript 5.0) makes `function f<___ T>(x: T)` infer literal types as if the argument had `as const`?",
      accepted: ["const"],
      explanation: "`const` type parameters request const-context inference for the argument.",
    },
    {
      id: "q-using",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With `using res = acquire()`, `res[Symbol.dispose]()` is called when the block exits, even if an exception is thrown.",
      answer: true,
      explanation: "That is the purpose of `using` (TypeScript 5.2, Explicit Resource Management): deterministic cleanup like `try/finally`.",
    },
    {
      id: "q-variance",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Which variance annotation fits `interface Sink<T> { write(value: T): void }`?",
      options: ["out T", "in T", "in out T", "No annotation is possible"],
      answer: 1,
      explanation: "`T` only appears in parameter (input) position, so `Sink` is contravariant: `in T`.",
    },
  ],

  recap: [
    "Branded types (`T & { __brand }`) give nominal-like safety; create them only via validating constructors.",
    "Result types make expected failures explicit; `never` in a default branch enforces exhaustiveness.",
    "Generics can encode state (type-state builders) and event maps (`Events[K]`) for type-safe APIs.",
    "`satisfies` validates without widening; `as const` and `const` type parameters preserve literals.",
    "Deep utility types are recursive conditional + mapped types; exclude functions from recursion.",
    "`in`/`out` annotate variance (4.7); `using` + `Symbol.dispose` (5.2) give deterministic cleanup.",
  ],

  flashcards: [
    { id: "fc-brand", kind: "definition", front: "Branded type", back: "A primitive intersected with a phantom property (`string & { readonly __brand: \"Email\" }`) so plain values and other brands are not assignable." },
    { id: "fc-result", kind: "concept", front: "Result type", back: "`{ ok: true; value: T } | { ok: false; error: E }`: failure is part of the signature and must be narrowed before use." },
    { id: "fc-satisfies", kind: "syntax", front: "Check a config without widening it", back: "`const cfg = { ... } satisfies Config;` (TS 4.9), often `as const satisfies Config`." },
    { id: "fc-const-tp", kind: "syntax", front: "Infer a literal tuple from a generic argument", back: "`function f<const T extends readonly unknown[]>(x: T)` (TS 5.0)." },
    { id: "fc-using", kind: "concept", front: "`using` declaration", back: "Calls `[Symbol.dispose]()` when the scope exits (TS 5.2; native in V8 13.4+ / Node.js 24)." },
    { id: "fc-overengineering", kind: "mistake", front: "When is a clever type a mistake?", back: "When it slows the editor, produces unreadable errors, or prevents no real bug. Prefer the simplest type that catches real mistakes." },
  ],

  references: [
    { label: "TypeScript 4.9 release notes: satisfies", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html" },
    { label: "TypeScript 5.0 release notes: const type parameters", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-0.html" },
    { label: "TypeScript 5.2 release notes: using declarations", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html" },
    { label: "TypeScript 4.7 release notes: variance annotations", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-7.html" },
  ],
};

export default advancedPatterns;
