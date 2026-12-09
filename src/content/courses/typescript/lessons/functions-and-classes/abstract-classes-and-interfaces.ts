import type { Lesson } from "@/types/content";

const abstractClassesAndInterfaces: Lesson = {
  slug: "abstract-classes-and-interfaces",
  title: "Abstract Classes, implements and Decorators",
  level: "intermediate",
  minutes: 35,
  summary: "Define partial base classes with abstract members, make classes satisfy interfaces with `implements`, choose between the two, and understand the status of decorators in TypeScript 5.",
  objectives: [
    "Declare abstract classes and abstract methods and explain why they cannot be instantiated",
    "Use `implements` to check that a class satisfies one or more interfaces",
    "Choose between an abstract class and an interface for a given design",
    "Apply the template-method pattern with abstract hooks",
    "Explain the difference between standard (TS 5.0+) decorators and legacy `experimentalDecorators`",
  ],
  keyConcepts: ["abstract class", "abstract method", "implements", "Interface vs abstract class", "Template method pattern", "Abstract constructor types", "Standard decorators (TS 5.0)", "experimentalDecorators", "emitDecoratorMetadata"],

  what: `An **abstract class** is a class that is meant only to be extended. It can contain normal fields and implemented methods, plus **abstract members**: methods or properties declared with a signature but no implementation. Subclasses must implement every abstract member, and the abstract class itself cannot be instantiated with \`new\`.

The \`implements\` clause is a different tool: \`class S3Storage implements Storage\` asks the compiler to **check** that the class has every member of the \`Storage\` interface. It does not inherit anything and generates no code.

**Decorators** are functions applied with \`@name\` syntax to classes and class members to add behaviour or metadata. TypeScript 5.0 implements the **standard ECMAScript decorators** proposal; the older \`experimentalDecorators\` implementation (used by Angular and NestJS) still exists behind a flag.`,

  why: `Larger systems need **contracts** between parts: "every payment provider can authorise and refund", "every storage backend can read and write". Interfaces express the contract; abstract classes express a contract **plus shared behaviour**.

- Interfaces + \`implements\` let you swap implementations (an in-memory repository in tests, a PostgreSQL repository in production) and catch missing methods at the class declaration instead of at a distant call site.
- Abstract classes avoid duplicating the common algorithm (retry logic, logging, validation) across implementations while forcing each one to fill in the specific steps.
- Decorators power frameworks like NestJS (\`@Controller\`, \`@Injectable\`) and Angular (\`@Component\`). Knowing which decorator flavour a project uses avoids confusing compile errors and runtime surprises.`,

  how: `**Abstract classes** compile to ordinary JavaScript classes: the \`abstract\` keyword and abstract members are erased. The compiler enforces the rules: \`new Base()\` is rejected (TS2511), and a non-abstract subclass that misses an abstract member is rejected (TS2515). At runtime nothing stops a JavaScript caller from instantiating it, which is why some code also throws in the constructor when \`new.target === Base\`.

**\`implements\`** performs an assignability check of the class instance type against each listed interface. It does not change the class's type: method parameters are **not** contextually typed from the interface, so you still annotate them.

**Decorators** (standard, TS 5.0+) are called once when the class is defined. A method decorator receives the original method and a \`context\` object (\`kind\`, \`name\`, \`static\`, \`private\`, \`addInitializer\`, \`metadata\`) and may return a replacement function. Legacy decorators instead receive \`(target, propertyKey, descriptor)\` and can be combined with \`emitDecoratorMetadata\` to emit runtime type information, which NestJS uses for dependency injection.`,

  subtopics: [
    {
      title: "Abstract classes and abstract members",
      body: `Mark the class \`abstract\`, then mark members without implementations \`abstract\`. Abstract members can be methods, properties or accessors, and can be \`protected\`. Concrete members can call abstract ones; the subclass implementation runs through normal dynamic dispatch.

A type for "any concrete subclass constructor" is written with an **abstract construct signature** when you also want to accept abstract classes: \`abstract new (...args: any[]) => Shape\`. A plain \`new (...) => Shape\` rejects abstract classes, which is exactly what you want for factories that call \`new\`.`,
      code: {
        language: "typescript",
        code: `abstract class Shape {
  abstract readonly name: string;
  abstract area(): number;

  describe(): string {
    return this.name + " with area " + this.area().toFixed(2);
  }
}

class Square extends Shape {
  readonly name = "square";
  constructor(private side: number) { super(); }
  area() { return this.side ** 2; }
}

// new Shape(); // error TS2511: Cannot create an instance of an abstract class.`,
      },
    },
    {
      title: "implements: checking a class against interfaces",
      body: `A class can implement several interfaces (\`class Cache implements Reader, Writer, Disposable\`) and extend one class at the same time. If a member is missing or incompatible, the error appears **on the class**, with a precise message such as *TS2420: Class 'MemoryCache' incorrectly implements interface 'Cache'. Property 'delete' is missing…*.

Because TypeScript is structural, \`implements\` is optional for compatibility: a class without it can still be passed where the interface is expected. Its value is **earlier, clearer errors** and documentation of intent.`,
      code: {
        language: "typescript",
        code: `interface Cache<V> {
  get(key: string): V | undefined;
  set(key: string, value: V): void;
}

class MemoryCache<V> implements Cache<V> {
  #map = new Map<string, V>();
  get(key: string) { return this.#map.get(key); }
  set(key: string, value: V) { this.#map.set(key, value); }
}`,
      },
    },
    {
      title: "Abstract class or interface?",
      body: `| Question | Interface | Abstract class |
|---|---|---|
| Runtime footprint | None (erased) | A real class in the output |
| Shared implementation | No | Yes: concrete methods and fields |
| Multiple per class | A class can implement many | A class extends only one |
| Constructor logic / protected state | No | Yes |
| Usable with \`instanceof\` | No | Yes |
| Describes plain objects too | Yes | Only instances of subclasses |

Rule of thumb: start with an **interface** for contracts (especially across module or package boundaries). Introduce an **abstract class** when several implementations genuinely share an algorithm or state. Many designs combine them: an interface for consumers, and an abstract base that implements it to share code among the built-in implementations.`,
    },
    {
      title: "Template method pattern",
      body: `The **template method** pattern puts the fixed skeleton of an algorithm in a concrete method of the abstract class and delegates variable steps to abstract (or overridable) **hooks**. Making the hooks \`protected abstract\` keeps them out of the public API, and making the template method non-overridable by convention (or by checking in tests) preserves the invariant ordering: validate → execute → log, for example.`,
    },
    {
      title: "Decorators: standard vs experimental",
      body: `- **Standard decorators** (TypeScript 5.0+, TC39 Stage 3): enabled by default, no flag needed. Signature \`(value, context) => replacement | void\`. Support class, method, getter/setter, field and \`accessor\` (auto-accessor) decorators. They **cannot** decorate constructor parameters. TypeScript 5.2 added \`context.metadata\` (decorator metadata, using \`Symbol.metadata\`). Browsers and Node.js do not run decorator syntax natively yet, so code is compiled by TypeScript, Babel or SWC.
- **Legacy decorators** (\`"experimentalDecorators": true\`): the pre-2022 TypeScript design with \`(target, key, descriptor)\` signatures, **parameter decorators**, and optional \`emitDecoratorMetadata\`. **NestJS 11, Angular and TypeORM still rely on this mode**, because their dependency injection uses parameter decorators and emitted \`design:paramtypes\` metadata.

The two systems are incompatible: a decorator written for one does not work in the other. Check \`tsconfig.json\` before writing one. Neither mode is supported by Node.js type stripping, since decorators require a transform.`,
      code: {
        language: "typescript",
        code: `// Standard decorator (TS 5.0+, no flag)
function logged<This, Args extends unknown[], R>(
  target: (this: This, ...args: Args) => R,
  context: ClassMethodDecoratorContext<This, (this: This, ...args: Args) => R>,
) {
  return function (this: This, ...args: Args): R {
    console.log("calling " + String(context.name));
    return target.call(this, ...args);
  };
}

class Greeter {
  @logged
  greet(name: string) { return "Hello " + name; }
}`,
      },
    },
  ],

  syntax: {
    body: "Abstract members, `implements` and a decorator side by side.",
    code: {
      language: "typescript",
      code: `interface Notifier {
  notify(userId: string, message: string): Promise<void>;
}

abstract class BaseNotifier implements Notifier {
  protected abstract deliver(address: string, message: string): Promise<void>;
  protected abstract resolveAddress(userId: string): Promise<string>;

  async notify(userId: string, message: string): Promise<void> {   // template method
    const address = await this.resolveAddress(userId);
    await this.deliver(address, message);
  }
}

class EmailNotifier extends BaseNotifier {
  protected async resolveAddress(userId: string) { return userId + "@example.com"; }
  protected async deliver(address: string, message: string) { /* send email */ }
}`,
    },
  },

  examples: [
    {
      id: "abstract-shapes",
      title: "Abstract base class with concrete and abstract members",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `abstract class Shape {
  abstract readonly name: string;
  abstract area(): number;

  describe(): string {
    return this.name + ": " + this.area().toFixed(1);
  }
}

class Circle extends Shape {
  readonly name = "circle";
  constructor(private radius: number) {
    super();
  }
  area(): number {
    return Math.PI * this.radius ** 2;
  }
}

class Rect extends Shape {
  readonly name = "rect";
  constructor(private w: number, private h: number) {
    super();
  }
  area(): number {
    return this.w * this.h;
  }
}

const shapes: Shape[] = [new Circle(1), new Rect(2, 3)];
for (const s of shapes) console.log(s.describe());
console.log(shapes.every((s) => s instanceof Shape));`,
      expectedOutput: `circle: 3.1
rect: 6.0
true`,
      explanation: "`describe` is written once in the base class and calls the abstract `area` and `name`, which each subclass provides. An array typed `Shape[]` can hold any concrete subclass. Because the abstract class is a real class at runtime, `instanceof Shape` works, which an interface could never do.",
    },
    {
      id: "implements-multiple",
      title: "Implementing multiple interfaces",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `interface Readable<T> {
  read(id: string): T | undefined;
}
interface Writable<T> {
  write(id: string, value: T): void;
}
interface Countable {
  readonly count: number;
}

class MemoryStore<T> implements Readable<T>, Writable<T>, Countable {
  #data = new Map<string, T>();

  read(id: string): T | undefined {
    return this.#data.get(id);
  }
  write(id: string, value: T): void {
    this.#data.set(id, value);
  }
  get count(): number {
    return this.#data.size;
  }
}

// Consumers depend only on the capability they need:
function load(reader: Readable<string>, id: string): string {
  return reader.read(id) ?? "(missing)";
}

const store = new MemoryStore<string>();
store.write("greeting", "hello");
console.log(load(store, "greeting"));
console.log(load(store, "other"));
console.log(store.count);`,
      expectedOutput: `hello
(missing)
1`,
      explanation: "`implements` checks the class against three small interfaces at once, so a missing `write` would be reported on the class declaration. `load` accepts any `Readable<string>`, which makes it trivial to pass a fake in tests. Splitting contracts into narrow interfaces (interface segregation) keeps dependencies minimal.",
    },
    {
      id: "template-method",
      title: "Template method: a data import pipeline",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `abstract class Importer<Row> {
  // Template method: the fixed algorithm
  run(raw: string): { imported: number; rejected: number } {
    const records = this.parse(raw);
    let imported = 0;
    let rejected = 0;
    for (const record of records) {
      if (this.validate(record)) {
        this.save(record);
        imported++;
      } else {
        rejected++;
      }
    }
    return { imported, rejected };
  }

  // Hooks that subclasses must provide
  protected abstract parse(raw: string): Row[];
  protected abstract validate(row: Row): boolean;
  protected abstract save(row: Row): void;
}

interface Contact { name: string; email: string }

class CsvContactImporter extends Importer<Contact> {
  saved: Contact[] = [];

  protected parse(raw: string): Contact[] {
    return raw.trim().split("\\n").map((line) => {
      const [name, email] = line.split(",");
      return { name: name.trim(), email: (email ?? "").trim() };
    });
  }
  protected validate(row: Contact): boolean {
    return row.name.length > 0 && row.email.includes("@");
  }
  protected save(row: Contact): void {
    this.saved.push(row);
  }
}

const importer = new CsvContactImporter();
console.log(importer.run("Ada, ada@example.com\\nBob, not-an-email\\nCyd, cyd@example.com"));
console.log(importer.saved.map((c) => c.name));`,
      expectedOutput: `{ imported: 2, rejected: 1 }
[ 'Ada', 'Cyd' ]`,
      explanation: "The order parse → validate → save lives in one place, so every importer gets the same counting and error handling. Subclasses only fill in the `protected abstract` hooks, which are not part of the public API. Adding a JSON importer means writing three small methods, and the compiler lists any you forget (TS2515).",
    },
    {
      id: "abstract-factory-ctor",
      title: "Abstract classes in constructor types",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `abstract class Plugin {
  abstract readonly id: string;
  init(): string {
    return "init " + this.id;
  }
}

class AnalyticsPlugin extends Plugin {
  readonly id = "analytics";
}
class ChatPlugin extends Plugin {
  readonly id = "chat";
}

// 'new () => Plugin' only accepts concrete classes, so 'new' is safe here.
function createAll(ctors: Array<new () => Plugin>): string[] {
  return ctors.map((Ctor) => new Ctor().init());
}

// 'abstract new () => Plugin' accepts abstract classes too (no 'new' allowed inside).
function isPluginClass(ctor: abstract new () => Plugin): boolean {
  return ctor.prototype instanceof Plugin || ctor === Plugin;
}

console.log(createAll([AnalyticsPlugin, ChatPlugin]));
console.log(isPluginClass(Plugin), isPluginClass(ChatPlugin));
// createAll([Plugin]); // error TS2322: Cannot assign an abstract constructor type to a non-abstract constructor type.`,
      expectedOutput: `[ 'init analytics', 'init chat' ]
true true`,
      explanation: "Constructor types let you pass classes as values (plugin registries, DI containers). A regular construct signature excludes abstract classes, guaranteeing `new Ctor()` is valid; the `abstract new` form (TypeScript 4.2+) accepts both when you only need to inspect the class.",
    },
    {
      id: "decorators-nestjs-style",
      title: "Real-world: decorators in a NestJS-style codebase (non-runnable)",
      level: "real-world",
      language: "typescript",
      filename: "users.controller.ts",
      code: `// tsconfig.json (NestJS 11 default): "experimentalDecorators": true, "emitDecoratorMetadata": true
import { Controller, Get, Param, ParseIntPipe, Injectable } from "@nestjs/common";

@Injectable()
export class UsersService {
  findOne(id: number) {
    return { id, name: "Ada" };
  }
}

@Controller("users")
export class UsersController {
  // Parameter property + emitted design:paramtypes metadata = constructor injection
  constructor(private readonly users: UsersService) {}

  @Get(":id")
  findOne(@Param("id", ParseIntPipe) id: number) {   // parameter decorator: legacy-only feature
    return this.users.findOne(id);
  }
}

// Standard decorators (TS 5.0+, no flag) look similar for classes and methods,
// but have no parameter decorators and no emitDecoratorMetadata, so this exact
// code requires "experimentalDecorators".`,
      explanation: "NestJS reads the constructor parameter types (emitted as `design:paramtypes` metadata by `emitDecoratorMetadata`) to know that `UsersController` needs a `UsersService`. That is why NestJS projects keep `experimentalDecorators` on. Standard decorators are the future for new libraries, but you must not mix the two styles in one project.",
    },
  ],

  internals: `### What abstract and implements compile to

- \`abstract class Shape { abstract area(): number; describe() {…} }\` emits \`class Shape { describe() {…} }\`. Abstract members produce **nothing**; abstract *properties* do not even create a field (unlike a normal declared field under \`useDefineForClassFields\`).
- \`implements Foo\` is erased completely. It only triggers a check of the class instance type against \`Foo\`, reported at the class name.
- The checker marks the class symbol with an \`Abstract\` modifier flag; \`new\` expressions on a type whose construct signatures are abstract produce TS2511. Non-abstract derived classes are checked for unimplemented abstract members (TS2515).

### How standard decorators are emitted

For \`target\` below ES2025+ (decorators are not yet in any shipping engine), TypeScript emits helper calls (\`__esDecorate\`, \`__runInitializers\`) that run **once at class definition time**: decorators are evaluated top-to-bottom and applied bottom-to-top, method replacements are installed on the prototype, and \`addInitializer\` callbacks run during construction. Legacy decorators use the older \`__decorate\` helper with \`Reflect.metadata\` calls when \`emitDecoratorMetadata\` is on; the metadata records **emitted runtime constructors** for parameter types, so interfaces (erased) cannot be used as injection tokens without explicit \`@Inject(TOKEN)\`.`,

  mistakes: [
    {
      title: "Expecting `implements` to type method parameters",
      explanation: "`implements` only checks the class; it does not provide contextual types. Unannotated parameters become implicit `any` (an error under `noImplicitAny`).",
      wrong: { language: "typescript", code: `interface Handler { handle(event: { id: string }): void }\nclass Logger implements Handler {\n  handle(event) { } // error TS7006: Parameter 'event' implicitly has an 'any' type.\n}` },
      right: { language: "typescript", code: `class Logger implements Handler {\n  handle(event: { id: string }) { }\n}` },
    },
    {
      title: "Using an abstract class where an interface suffices",
      explanation: "An abstract class with only abstract members adds runtime code and forces single inheritance for no benefit. Use an interface unless there is shared behaviour or state.",
      wrong: { language: "typescript", code: `abstract class Clock {\n  abstract now(): number;\n}` },
      right: { language: "typescript", code: `interface Clock {\n  now(): number;\n}` },
    },
    {
      title: "Mixing decorator systems",
      explanation: "A decorator written for `experimentalDecorators` (target, key, descriptor) breaks under standard decorators and vice versa, producing confusing errors like TS1241/TS1270. Check the project's `tsconfig.json` and use the matching signature.",
      wrong: { language: "typescript", code: `// project uses standard decorators (no experimentalDecorators flag)\nfunction log(target: any, key: string, descriptor: PropertyDescriptor) { /* legacy signature */ }` },
      right: { language: "typescript", code: `function log<T, A extends unknown[], R>(fn: (this: T, ...a: A) => R, ctx: ClassMethodDecoratorContext) {\n  return function (this: T, ...a: A) { return fn.call(this, ...a); };\n}` },
    },
    {
      title: "Calling abstract hooks from the constructor",
      explanation: "If the base constructor calls an abstract method, it runs before the subclass's field initialisers, so the subclass implementation sees `undefined` fields. Call hooks from a separate `init()` or the template method instead.",
    },
  ],

  bestPractices: [
    "Default to interfaces for contracts; add an abstract base class only to share real behaviour or state.",
    "Write `implements` on classes that are meant to satisfy a contract, so errors appear at the class, not at distant call sites.",
    "Keep template-method hooks `protected abstract` so they are not part of the public API.",
    "Depend on small interfaces in consumers (e.g. `Readable<T>`), not on concrete classes, to make testing with fakes easy.",
    "For new libraries prefer standard decorators; in NestJS/Angular projects keep `experimentalDecorators` and follow the framework's conventions.",
  ],

  interview: [
    {
      question: "What is the difference between an abstract class and an interface in TypeScript?",
      answer: "An interface is a compile-time-only contract with no implementation, erased in output; a class can implement many. An abstract class is a real runtime class that can hold shared implementation, constructor logic and protected state; a class can extend only one, and it works with instanceof. Abstract members force subclasses to implement them.",
      level: "beginner",
    },
    {
      question: "Does `implements` change the type of the class or its methods?",
      answer: "No. It is purely a check that the class instance type is assignable to the interface. It does not add members, does not inherit implementations and does not contextually type method parameters, so parameters must still be annotated.",
      level: "intermediate",
    },
    {
      question: "Why do NestJS projects still enable `experimentalDecorators` in TypeScript 5?",
      answer: "NestJS dependency injection relies on parameter decorators (e.g. `@Inject`, `@Param`) and on `emitDecoratorMetadata`, which emits constructor parameter types as runtime metadata. Standard decorators (TS 5.0+) do not support parameter decorators or that metadata emission, so the legacy mode remains necessary for those frameworks.",
      level: "advanced",
    },
    {
      question: "How would you type a function that receives a class (not an instance) and creates it?",
      answer: "With a construct signature type such as `new (...args: any[]) => T`, often generic: `function create<T>(Ctor: new () => T): T`. To also accept abstract classes (when you will not call new), use `abstract new (...args: any[]) => T`.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "abstract-payment",
      title: "Abstract payment processor with a template method",
      difficulty: "medium",
      language: "typescript",
      prompt: `Create \`abstract class PaymentProcessor\` with:

- \`protected abstract fee(amount: number): number\`
- \`readonly abstract name: string\`
- a concrete template method \`charge(amount: number): string\` that throws \`RangeError("Invalid amount")\` when \`amount <= 0\`, otherwise returns \`"<name>: charged <total>"\` where \`total = amount + fee(amount)\` formatted with \`toFixed(2)\`.

Then implement \`CardProcessor\` (name \`"card"\`, fee = 2.9% of the amount + 0.30) and \`BankTransferProcessor\` (name \`"bank"\`, flat fee 1).`,
      requirements: ["Base class is abstract with abstract `fee` and `name`", "`charge` is implemented once, in the base class", "Exact output format with two decimals"],
      input: `new CardProcessor().charge(100)`,
      expectedOutput: `"card: charged 103.20"`,
      starter: `abstract class PaymentProcessor {
  abstract readonly name: string;
  protected abstract fee(amount: number): number;

  charge(amount: number): string {
    return "";
  }
}

class CardProcessor extends PaymentProcessor {
  readonly name = "card";
  protected fee(amount: number): number {
    return 0;
  }
}

class BankTransferProcessor extends PaymentProcessor {
  readonly name = "bank";
  protected fee(amount: number): number {
    return 0;
  }
}
`,
      hints: [
        "Validate first: `if (amount <= 0) throw new RangeError(\"Invalid amount\");`.",
        "Compute `const total = amount + this.fee(amount);`: dynamic dispatch calls the subclass fee.",
        "Card fee is `amount * 0.029 + 0.3`.",
      ],
      tests: [
        { description: "card charge", call: `new CardProcessor().charge(100)`, expected: "card: charged 103.20" },
        { description: "bank charge", call: `new BankTransferProcessor().charge(50)`, expected: "bank: charged 51.00" },
        { description: "invalid amount", call: `(() => { try { new CardProcessor().charge(0); return "no error"; } catch (e) { return e.name + ": " + e.message; } })()`, expected: "RangeError: Invalid amount" },
        { description: "processors share the base", call: `[new CardProcessor(), new BankTransferProcessor()].every((p) => p instanceof PaymentProcessor)`, expected: true, hidden: true },
        { description: "small card charge", call: `new CardProcessor().charge(10)`, expected: "card: charged 10.59", hidden: true },
      ],
      solution: `abstract class PaymentProcessor {
  abstract readonly name: string;
  protected abstract fee(amount: number): number;

  charge(amount: number): string {
    if (amount <= 0) throw new RangeError("Invalid amount");
    const total = amount + this.fee(amount);
    return this.name + ": charged " + total.toFixed(2);
  }
}

class CardProcessor extends PaymentProcessor {
  readonly name = "card";
  protected fee(amount: number): number {
    return amount * 0.029 + 0.3;
  }
}

class BankTransferProcessor extends PaymentProcessor {
  readonly name = "bank";
  protected fee(amount: number): number {
    return 1;
  }
}`,
      explanation: "Validation and formatting live in one place (`charge`), and each processor supplies only its fee rule through a protected hook. If a new processor forgets `fee` or `name`, the compiler reports TS2515. `100 * 0.029 + 0.3 = 3.2`, so the card total is `103.20`.",
    },
    {
      kind: "code",
      id: "implements-clock",
      title: "Swap implementations behind an interface",
      difficulty: "easy",
      language: "typescript",
      prompt: `Given \`interface Clock { now(): number }\`, implement:

- \`class FixedClock implements Clock\` whose constructor takes a timestamp and whose \`now()\` always returns it, plus \`advance(ms: number): void\` that moves it forward.
- \`isExpired(clock: Clock, expiresAt: number): boolean\` returning \`true\` when \`clock.now() >= expiresAt\`.

This is how time-dependent code is made testable.`,
      requirements: ["`FixedClock` declares `implements Clock`", "`isExpired` depends only on the `Clock` interface", "`advance` mutates the stored time"],
      input: `isExpired(new FixedClock(1000), 999)`,
      expectedOutput: "true",
      starter: `interface Clock {
  now(): number;
}

class FixedClock implements Clock {
  constructor(private time: number) {}
  now(): number {
    return 0;
  }
  advance(ms: number): void {}
}

function isExpired(clock: Clock, expiresAt: number): boolean {
  return false;
}
`,
      hints: ["`now()` returns `this.time`.", "`advance` adds `ms` to `this.time`; `isExpired` compares `clock.now()` with `expiresAt`."],
      tests: [
        { description: "expired", call: `isExpired(new FixedClock(1000), 999)`, expected: true },
        { description: "not yet expired", call: `isExpired(new FixedClock(1000), 1500)`, expected: false },
        { description: "advance moves time", call: `(() => { const c = new FixedClock(1000); c.advance(500); return [c.now(), isExpired(c, 1500)]; })()`, expected: [1500, true] },
        { description: "works with any object matching Clock", call: `isExpired({ now: () => 5 }, 5)`, expected: true, hidden: true },
      ],
      solution: `interface Clock {
  now(): number;
}

class FixedClock implements Clock {
  constructor(private time: number) {}
  now(): number {
    return this.time;
  }
  advance(ms: number): void {
    this.time += ms;
  }
}

function isExpired(clock: Clock, expiresAt: number): boolean {
  return clock.now() >= expiresAt;
}`,
      explanation: "`isExpired` depends on the `Clock` contract, so production code can pass `{ now: () => Date.now() }` while tests pass a `FixedClock`. The hidden test shows structural typing: any object with `now(): number` works, `implements` is just an early check on the class.",
    },
    {
      kind: "self-check",
      id: "choose-abstraction",
      title: "Interface or abstract class?",
      difficulty: "medium",
      language: "typescript",
      prompt: `For each scenario, choose an interface, an abstract class, or both, and sketch the declaration:

1. A \`Logger\` contract with \`info\`, \`warn\` and \`error\`, implemented by a console logger, a JSON logger and a test spy.
2. Several HTTP API clients that all need the same retry, timeout and auth-header logic, but different base URLs and response mapping.
3. A plugin system where third-party packages provide plugins as plain objects, and your app also ships built-in plugins that share setup code.`,
      requirements: ["One decision per scenario", "A short declaration sketch", "A one-sentence justification"],
      hints: ["Is there shared implementation? If not, an interface is enough.", "Can third parties be forced to extend your class? Plain objects cannot."],
      checklist: [
        "1: an interface `Logger` (no shared code, multiple unrelated implementations, test spies as plain objects)",
        "2: an abstract class (e.g. `abstract class ApiClient` with a concrete `request()` template method and abstract `baseUrl` / `mapResponse`)",
        "3: both: a public `Plugin` interface for third parties plus an internal abstract `BasePlugin implements Plugin` for built-ins",
        "Each justification mentions shared behaviour and/or who must implement the contract",
      ],
      solution: `// 1
interface Logger {
  info(msg: string): void;
  warn(msg: string): void;
  error(msg: string, err?: unknown): void;
}

// 2
abstract class ApiClient {
  protected abstract readonly baseUrl: string;
  protected abstract mapResponse(body: unknown): unknown;
  async request(path: string): Promise<unknown> {
    // shared retry, timeout and auth header logic here
    const res = await fetch(this.baseUrl + path);
    return this.mapResponse(await res.json());
  }
}

// 3
interface Plugin {
  id: string;
  setup(app: App): void;
}
abstract class BasePlugin implements Plugin {
  abstract readonly id: string;
  setup(app: App): void {
    app.log("setting up " + this.id);
    this.register(app);
  }
  protected abstract register(app: App): void;
}`,
      explanation: "Interfaces describe what consumers rely on and can be satisfied by anything, including plain objects and test doubles. Abstract classes are an implementation-sharing tool. Combining them keeps the public contract minimal while letting your own implementations reuse code.",
    },
  ],

  quiz: [
    {
      id: "q-abstract-new",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "What happens with `abstract class Repo {}` and `const r = new Repo();`?",
      options: ["Works, returns an empty object", "Compile error TS2511: Cannot create an instance of an abstract class", "Runtime TypeError", "Compile error only if Repo has abstract methods"],
      answer: 1,
      explanation: "The compiler forbids `new` on any abstract class, even one without abstract members. At runtime the class is ordinary, so JavaScript callers could still instantiate it.",
    },
    {
      id: "q-implements-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `interface Named { name: string }\nclass Cat implements Named {\n  name = "Tom";\n}\nconsole.log(Object.keys(new Cat()), typeof (globalThis as any).Named);` },
      options: ["[ 'name' ] undefined", "[ 'name' ] object", "[] undefined", "A compile error"],
      answer: 0,
      explanation: "The class field `name` is an own property. The interface `Named` is erased, so no such global exists: `typeof` gives `\"undefined\"`.",
    },
    {
      id: "q-iface-vs-abstract",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are true for abstract classes but NOT for interfaces? (Select all that apply)",
      options: ["Can contain method implementations", "Exist at runtime and work with `instanceof`", "A class can inherit from several of them", "Can declare protected members and constructor logic"],
      answers: [0, 1, 3],
      explanation: "Abstract classes are real classes: they can hold implementations, constructors and protected state and support `instanceof`. A class can extend only one class but implement many interfaces.",
    },
    {
      id: "q-decorators-status",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statement about decorators in TypeScript 5.x is accurate?",
      options: [
        "Decorators require `experimentalDecorators` in all cases",
        "Standard decorators work without a flag; legacy decorators (needed for parameter decorators and emitDecoratorMetadata) require `experimentalDecorators`",
        "Standard decorators support parameter decorators",
        "Node.js type stripping runs decorators natively",
      ],
      answer: 1,
      explanation: "TypeScript 5.0 implemented TC39 standard decorators, enabled by default. Parameter decorators and metadata emission exist only in the legacy mode, which frameworks such as NestJS and Angular still use. Decorators need a compile step; type stripping does not transform them.",
    },
    {
      id: "q-implements-context",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "When a class `implements` an interface, unannotated method parameters get their types from the interface.",
      answer: false,
      explanation: "`implements` is only a check. Parameters are not contextually typed and become implicit `any` unless annotated.",
    },
    {
      id: "q-abstract-ctor-type",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Complete the parameter type so that both abstract and concrete subclasses of `Base` are accepted: `function register(ctor: ________ new () => Base)`",
      accepted: ["abstract"],
      explanation: "An abstract construct signature `abstract new () => Base` (TS 4.2+) accepts abstract classes as well as concrete ones; you just cannot call `new` on it inside the function.",
    },
  ],

  recap: [
    "Abstract classes cannot be instantiated and may declare abstract members that subclasses must implement.",
    "`implements` checks a class against interfaces; it inherits nothing and does not type parameters.",
    "Prefer interfaces for contracts; use abstract classes for shared behaviour such as template methods.",
    "Standard decorators (TS 5.0+) need no flag; NestJS/Angular still use `experimentalDecorators` for parameter decorators and metadata.",
    "Construct signature types (`new () => T`, `abstract new () => T`) let you pass classes as values.",
  ],

  flashcards: [
    { id: "fc-abstract", kind: "definition", front: "Abstract method", back: "A method signature without a body in an abstract class; every concrete subclass must implement it." },
    { id: "fc-implements", kind: "concept", front: "What does `implements` generate at runtime?", back: "Nothing. It is a compile-time assignability check of the class against the interface." },
    { id: "fc-template", kind: "concept", front: "Template method pattern", back: "A base-class method defines the algorithm's fixed steps and calls abstract/overridable hooks for the variable steps." },
    { id: "fc-decorators", kind: "interview", front: "Standard vs legacy decorators", back: "Standard (TS 5.0+, no flag): `(value, context)`, no parameter decorators. Legacy (`experimentalDecorators`): `(target, key, descriptor)`, parameter decorators, `emitDecoratorMetadata`; used by NestJS/Angular." },
    { id: "fc-ctor-type", kind: "syntax", front: "Type of a class you can `new`", back: "`new (...args: any[]) => T`; add `abstract` to accept abstract classes." },
  ],

  references: [
    { label: "TypeScript Handbook: Classes (abstract, implements)", url: "https://www.typescriptlang.org/docs/handbook/2/classes.html#abstract-classes-and-members" },
    { label: "TypeScript 5.0 release notes: Decorators", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-0.html#decorators" },
    { label: "TypeScript Handbook: Decorators (experimental)", url: "https://www.typescriptlang.org/docs/handbook/decorators.html" },
    { label: "NestJS documentation: Providers", url: "https://docs.nestjs.com/providers" },
  ],
};

export default abstractClassesAndInterfaces;
