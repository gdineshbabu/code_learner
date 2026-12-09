import type { Lesson } from "@/types/content";

const classesAndAccessModifiers: Lesson = {
  slug: "classes-and-access-modifiers",
  title: "Classes, Inheritance and Access Modifiers",
  level: "intermediate",
  minutes: 40,
  summary: "Type class fields and constructors, use parameter properties, extend classes with `override`, and choose between TypeScript's `private`/`protected`/`readonly` and JavaScript's `#private` fields.",
  objectives: [
    "Declare typed fields and constructors and satisfy `strictPropertyInitialization`",
    "Use parameter properties and `readonly` to reduce boilerplate safely",
    "Extend classes with `extends`, `super` and the `override` keyword",
    "Choose between `public`, `protected`, `private` and ECMAScript `#private` fields based on compile-time vs runtime privacy",
    "Use static members and accessors (get/set) with correct types",
  ],
  keyConcepts: ["Class fields", "strictPropertyInitialization", "Definite assignment (!)", "Parameter properties", "extends / super", "override / noImplicitOverride", "public / protected / private", "#private fields", "readonly", "static members", "Accessors"],

  what: `TypeScript classes are **JavaScript classes** (ES2015+) with type annotations and a few compile-time-only features on top:

- **Typed fields**: \`balance: number = 0\`, checked to be initialised in the constructor.
- **Access modifiers** \`public\` (default), \`protected\` and \`private\`, plus \`readonly\`. These are enforced by the **compiler only**.
- **Parameter properties**: \`constructor(private readonly id: string)\` declares and assigns a field in one step.
- The \`override\` keyword, which marks methods that replace a base-class method.

A class declaration creates two things: a **value** (the constructor function you can call with \`new\`) and a **type** (the shape of its instances). That double nature is why classes, unlike interfaces, work with \`instanceof\`.`,

  why: `Classes remain the natural way to model objects that combine **state and behaviour** and must protect invariants: a bank account that cannot go negative, a connection pool, a cache, a domain entity, a NestJS service. Types on fields and methods document the object's API; access modifiers make the **public surface** explicit so that internal details can change without breaking callers.

Frameworks lean on classes heavily (NestJS providers and controllers, Angular components, TypeORM entities, Error subclasses), so knowing exactly what TypeScript checks and what survives at runtime matters in production. A classic incident: data marked \`private\` in TypeScript leaking through \`JSON.stringify\` or \`console.log\`, because \`private\` is not runtime privacy.`,

  how: `The compiler checks classes in two dimensions:

1. **Instance type checks**: every field must be assigned a value of its declared type, either by an initialiser or in the constructor (with \`strictPropertyInitialization\`). Method bodies are checked like functions, with \`this\` typed as the instance.
2. **Accessibility checks**: every property access \`x.balance\` is checked against the member's modifier and the location of the access: \`private\` only inside the declaring class, \`protected\` inside the class and subclasses, \`public\` everywhere.

On emit, annotations and modifiers are erased. Parameter properties become \`this.x = x\` assignments at the top of the constructor. Fields with initialisers become class fields (or constructor assignments for old targets, depending on \`useDefineForClassFields\`). \`#private\` fields are kept as real ECMAScript private fields, which the **engine** enforces.`,

  subtopics: [
    {
      title: "Fields, constructors and strictPropertyInitialization",
      body: `Declare every field with its type. Under \`strict\` (\`strictPropertyInitialization\`), each field without \`undefined\` in its type must be definitely assigned by an initialiser or in the constructor; otherwise you get *TS2564: Property 'x' has no initializer and is not definitely assigned in the constructor.*

If a framework assigns the field later (dependency injection, an \`init()\` lifecycle hook), you can use the **definite assignment assertion** \`name!: string\`, but this is an unchecked promise: prefer constructor assignment or an explicit \`| undefined\`.`,
      code: {
        language: "typescript",
        code: `class User {
  id: number;
  name: string;
  createdAt = new Date();   // type inferred: Date
  nickname?: string;        // may be undefined
  session!: string;         // "trust me, assigned before use"

  constructor(id: number, name: string) {
    this.id = id;
    this.name = name;
  }
}`,
      },
    },
    {
      title: "Parameter properties and readonly",
      body: `Prefixing a constructor parameter with \`public\`, \`private\`, \`protected\` or \`readonly\` turns it into a **parameter property**: a field is declared and assigned automatically. It removes repetitive code, which is why NestJS uses it for dependency injection (\`constructor(private readonly users: UsersService) {}\`).

\`readonly\` forbids reassignment after construction (compile time only). It is shallow: a \`readonly items: string[]\` can still be mutated with \`push\`; use \`readonly string[]\` for that.

Parameter properties generate code, so they are not allowed under \`erasableSyntaxOnly\` (TypeScript 5.8) and Node.js native type stripping; in those projects declare fields explicitly.`,
      code: {
        language: "typescript",
        code: `class Point {
  constructor(public readonly x: number, public readonly y: number) {}
}

// equivalent to:
class Point2 {
  readonly x: number;
  readonly y: number;
  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }
}`,
      },
    },
    {
      title: "Inheritance, super and override",
      body: `\`class Admin extends User\` inherits fields and methods. A subclass constructor must call \`super(...)\` before using \`this\` (TS17009 / a runtime ReferenceError otherwise).

The \`override\` modifier (TypeScript 4.3) marks a method that replaces a base method. With \`noImplicitOverride\` enabled, overriding **without** the keyword is an error (TS4114), and using \`override\` on a method that does not exist in the base is also an error (TS4113). This catches typos and base-class renames that would otherwise silently turn an override into a brand-new, never-called method.

Overriding methods must remain **compatible** with the base signature (subtype rules): you can accept wider parameters or return narrower types, not the reverse.`,
      code: {
        language: "typescript",
        code: `class Logger {
  log(message: string): void {
    console.log(message);
  }
}

class TimestampLogger extends Logger {
  override log(message: string): void {
    super.log("[" + new Date().toISOString() + "] " + message);
  }
}`,
      },
    },
    {
      title: "private vs #private",
      body: `| | \`private x\` (TypeScript) | \`#x\` (ECMAScript) |
|---|---|---|
| Enforced by | Compiler only | JavaScript engine at runtime |
| Visible via \`obj["x"]\`, \`Object.keys\`, \`JSON.stringify\`, \`console.log\` | Yes | No |
| Accessible in subclasses | No (use \`protected\`) | No |
| Escape hatch | \`obj["x"]\` bracket access compiles | None |
| Works with \`erasableSyntaxOnly\` | Yes (field declarations are erasable) | Yes |

Use \`#private\` for real encapsulation (secrets, library internals that must not be relied on). Use \`private\` when you want compile-time discipline but need the field to be inspectable or serialisable (some ORMs and test tools). Both are checked by the compiler; only \`#\` survives to runtime. \`protected\` has no runtime equivalent at all.`,
    },
    {
      title: "Static members and accessors",
      body: `\`static\` members belong to the constructor, not to instances: counters, factory methods, constants (\`static readonly MAX = 10\`). Static blocks (\`static { … }\`) run once when the class is evaluated.

**Accessors** (\`get\`/\`set\`) expose computed or validated properties. TypeScript infers a property with only a getter as \`readonly\`. Since TypeScript 5.1, the getter and setter may have **unrelated types** (for example a setter that accepts \`string | number\` and a getter that returns \`number\`), provided both have explicit annotations.`,
      code: {
        language: "typescript",
        code: `class Temperature {
  static readonly ABSOLUTE_ZERO = -273.15;
  #celsius = 0;

  get celsius(): number {
    return this.#celsius;
  }
  set celsius(value: number) {
    if (value < Temperature.ABSOLUTE_ZERO) throw new RangeError("below absolute zero");
    this.#celsius = value;
  }
  get fahrenheit(): number {   // getter only: readonly property
    return this.#celsius * 9 / 5 + 32;
  }
}`,
      },
    },
  ],

  syntax: {
    body: "A class showing every modifier covered in this lesson.",
    code: {
      language: "typescript",
      code: `class Account {
  static count = 0;                          // static member
  readonly id: string;                       // readonly field
  protected history: number[] = [];          // subclasses can access
  private lastAccess = Date.now();           // compile-time private
  #pin: string;                              // runtime private

  constructor(id: string, pin: string, public owner: string) {  // parameter property
    this.id = id;
    this.#pin = pin;
    Account.count++;
  }

  get balance(): number {                    // accessor
    return this.history.reduce((a, b) => a + b, 0);
  }
}

class SavingsAccount extends Account {
  constructor(id: string, pin: string, owner: string, public rate: number) {
    super(id, pin, owner);                   // must run before using this
  }
  override get balance(): number {
    return super.balance * (1 + this.rate);
  }
}`,
    },
  },

  examples: [
    {
      id: "basic-class",
      title: "A typed class with fields, constructor and methods",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `class Product {
  name: string;
  price: number;
  tags: string[] = [];

  constructor(name: string, price: number) {
    this.name = name;
    this.price = price;
  }

  addTag(tag: string): this {
    this.tags.push(tag);
    return this; // returning 'this' enables chaining, also in subclasses
  }

  priceWithTax(rate: number): number {
    return Math.round(this.price * (1 + rate) * 100) / 100;
  }
}

const p = new Product("Desk", 200).addTag("office").addTag("wood");
console.log(p);
console.log(p.priceWithTax(0.19));
console.log(p instanceof Product);`,
      expectedOutput: `Product { name: 'Desk', price: 200, tags: [ 'office', 'wood' ] }
238
true`,
      explanation: "With modern class-field semantics (`useDefineForClassFields`, the default for ES2022+ targets), every declared field is created on the instance in declaration order before the constructor body runs, so `name` and `price` exist (as `undefined`) and are then assigned; that is why the printed order matches the declarations. The return type `this` (a polymorphic this type) means a subclass calling `addTag` keeps its own type when chaining. Unlike interfaces, the class exists at runtime, so `instanceof` works.",
    },
    {
      id: "private-vs-hash",
      title: "Compile-time private vs runtime #private",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `class Credentials {
  user: string;
  private apiKey: string;
  #password: string;

  constructor(user: string, apiKey: string, password: string) {
    this.user = user;
    this.apiKey = apiKey;
    this.#password = password;
  }

  check(password: string): boolean {
    return password === this.#password;
  }
}

const c = new Credentials("ada", "key-123", "s3cret");

// creds.apiKey would be a compile error (TS2341), but at runtime the field is plain:
console.log(Object.keys(c));
console.log(JSON.stringify(c));
console.log((c as any)["apiKey"]);

// #password is invisible to reflection and serialisation:
console.log((c as any)["#password"]);
console.log(c.check("s3cret"));`,
      expectedOutput: `[ 'user', 'apiKey' ]
{"user":"ada","apiKey":"key-123"}
key-123
undefined
true`,
      explanation: "TypeScript's `private` is erased: the API key ends up in logs and JSON. `#password` is an ECMAScript private field enforced by the engine; it cannot be read from outside the class body by any means, not even bracket access. Use `#` for real secrets.",
    },
    {
      id: "inheritance-override",
      title: "Inheritance with protected members and override",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `class Employee {
  constructor(public name: string, protected baseSalary: number) {}

  monthlyPay(): number {
    return this.baseSalary / 12;
  }

  describe(): string {
    return this.name + " earns " + this.monthlyPay().toFixed(0) + "/month";
  }
}

class Manager extends Employee {
  constructor(name: string, baseSalary: number, private bonus: number) {
    super(name, baseSalary);
  }

  override monthlyPay(): number {
    // protected baseSalary is accessible in the subclass
    return super.monthlyPay() + this.bonus / 12;
  }
}

const team: Employee[] = [new Employee("Lin", 60000), new Manager("Sam", 90000, 12000)];
for (const person of team) console.log(person.describe());
console.log(team[1]);`,
      expectedOutput: `Lin earns 5000/month
Sam earns 8500/month
Manager { name: 'Sam', baseSalary: 90000, bonus: 12000 }`,
      explanation: "`describe` is defined once in `Employee` but calls the overridden `monthlyPay` through dynamic dispatch. `override` documents the intent and, with `noImplicitOverride`, makes the compiler verify that the base method exists. `protected baseSalary` is readable in `Manager` but would be an error from outside the hierarchy (TS2445).",
    },
    {
      id: "static-accessors",
      title: "Static factories, counters and validated accessors",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `class Money {
  static #created = 0;
  readonly #cents: number;

  private constructor(cents: number) {
    this.#cents = cents;
    Money.#created++;
  }

  static fromDecimal(amount: number): Money {
    if (!Number.isFinite(amount)) throw new RangeError("invalid amount");
    return new Money(Math.round(amount * 100));
  }

  static get created(): number {
    return Money.#created;
  }

  get amount(): number {
    return this.#cents / 100;
  }

  add(other: Money): Money {
    return new Money(this.#cents + other.#cents); // #fields of other instances are accessible inside the class
  }

  toString(): string {
    return "$" + this.amount.toFixed(2);
  }
}

const total = Money.fromDecimal(0.1).add(Money.fromDecimal(0.2));
console.log(String(total));
console.log(total.amount === 0.3);
console.log(Money.created);
try {
  Money.fromDecimal(NaN);
} catch (err) {
  console.log((err as Error).message);
}`,
      expectedOutput: `$0.30
true
3
invalid amount`,
      explanation: "A `private constructor` forces callers through the validating `fromDecimal` factory (`new Money(5)` is a compile error, TS2673). Storing integer cents avoids the classic `0.1 + 0.2 !== 0.3` floating-point bug. The getter-only `amount` is readonly for callers, and the static `#created` counter is truly private at runtime.",
    },
    {
      id: "repository-class",
      title: "Real-world: an in-memory repository with encapsulated state",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `interface Entity { id: string }
interface Todo extends Entity { title: string; done: boolean }

class InMemoryRepository<T extends Entity> {
  readonly #items = new Map<string, T>();

  save(item: T): T {
    this.#items.set(item.id, item);
    return item;
  }

  findById(id: string): T | undefined {
    return this.#items.get(id);
  }

  findAll(predicate: (item: T) => boolean = () => true): T[] {
    return [...this.#items.values()].filter(predicate);
  }

  get size(): number {
    return this.#items.size;
  }
}

class TodoRepository extends InMemoryRepository<Todo> {
  pending(): Todo[] {
    return this.findAll((t) => !t.done);
  }
}

const repo = new TodoRepository();
repo.save({ id: "1", title: "Write tests", done: true });
repo.save({ id: "2", title: "Ship feature", done: false });
console.log(repo.size);
console.log(repo.pending().map((t) => t.title));
console.log(repo.findById("3"));`,
      expectedOutput: `2
[ 'Ship feature' ]
undefined`,
      explanation: "The storage `Map` is a `readonly #private` field: callers cannot replace or inspect it, so the repository can later switch to a database without breaking anyone. `findById` honestly returns `T | undefined`. The subclass adds domain-specific queries on top of the generic base, a pattern used in service layers and NestJS providers.",
    },
  ],

  internals: `### Emit details

- **Parameter properties** compile to \`this.name = name;\` statements inserted at the start of the constructor (after \`super(...)\` in derived classes).
- **\`useDefineForClassFields\`** (default \`true\` when \`target\` is ES2022 or later) emits fields with ECMAScript \`[[Define]]\` semantics: a field declared without initialiser is created as \`undefined\` on the instance and **shadows** an accessor or property set by a base class. With older targets/false, fields are plain assignments in the constructor. If a subclass redeclares a base field only to narrow its type, use \`declare name: Type;\`, which emits nothing.
- **\`#private\`** fields are emitted as-is for ES2022+ targets; for older targets TypeScript down-levels them to \`WeakMap\`s, which is slower.
- **Access modifiers and \`readonly\`** produce no code at all.

### Type-level details

- Classes are compared **structurally**, with one exception: if a class has a \`private\`, \`protected\` or \`#private\` member, only instances of that class (or subclasses) are compatible, because the member must originate from the same declaration. This is a common way to get nominal-like typing.
- The class name refers to the **instance type**; \`typeof ClassName\` refers to the **constructor type** (with static members and construct signature). A function that accepts "any constructor" is typed \`new (...args: any[]) => T\`.`,

  mistakes: [
    {
      title: "Believing `private` hides data at runtime",
      explanation: "TypeScript's `private` is erased. Private fields appear in `console.log`, `JSON.stringify`, spread and bracket access. Use `#private` for real encapsulation or exclude the fields when serialising.",
      wrong: { language: "typescript", code: `class User {\n  constructor(public email: string, private passwordHash: string) {}\n}\nres.json(user); // passwordHash is sent to the client` },
      right: { language: "typescript", code: `class User {\n  #passwordHash: string;\n  constructor(public email: string, passwordHash: string) {\n    this.#passwordHash = passwordHash;\n  }\n}\nres.json(user); // { email } only` },
    },
    {
      title: "Silencing strictPropertyInitialization with `!` everywhere",
      explanation: "The definite assignment assertion disables the check; if the field is read before being set you get `undefined` at runtime despite a non-optional type.",
      wrong: { language: "typescript", code: `class Service {\n  client!: HttpClient; // never assigned if init() is forgotten\n}` },
      right: { language: "typescript", code: `class Service {\n  constructor(private readonly client: HttpClient) {}\n}` },
    },
    {
      title: "Overriding without `override` (and a typo)",
      explanation: "Without `noImplicitOverride`, a misspelled method name in a subclass silently creates a new method; the base implementation keeps running. Enable the flag and always write `override`.",
      wrong: { language: "typescript", code: `class Base { render(): string { return "base"; } }\nclass Child extends Base {\n  rendr(): string { return "child"; } // typo, never called\n}` },
      right: { language: "typescript", code: `class Child extends Base {\n  override render(): string { return "child"; }\n  // override rendr() → error TS4113: This member cannot have an 'override' modifier because it is not declared in the base class 'Base'.\n}` },
    },
    {
      title: "Losing `this` when passing methods as callbacks",
      explanation: "`button.addEventListener(\"click\", counter.increment)` calls the method with the wrong `this`. Use an arrow-function property, `.bind`, or wrap in an arrow at the call site.",
      wrong: { language: "typescript", code: `class Counter {\n  count = 0;\n  increment() { this.count++; }\n}\nsetTimeout(counter.increment, 0); // this is undefined` },
      right: { language: "typescript", code: `class Counter {\n  count = 0;\n  increment = () => { this.count++; }; // bound per instance\n}\nsetTimeout(counter.increment, 0);` },
    },
  ],

  bestPractices: [
    "Enable `strict` (including `strictPropertyInitialization`) and `noImplicitOverride` for class-heavy code.",
    "Initialise fields in the constructor or via parameter properties; use `!` only for framework-managed fields, with a comment.",
    "Use `#private` for anything that must never leak (secrets, internal caches); use `private` for compile-time discipline.",
    "Mark fields `readonly` unless they must change; it documents intent and catches accidental writes.",
    "Prefer composition (fields holding collaborators) over deep inheritance chains; keep hierarchies shallow.",
    "Expose computed values with getters and validate writes in setters or methods, not by making fields public.",
  ],

  interview: [
    {
      question: "What is the difference between TypeScript's `private` and JavaScript's `#private` fields?",
      answer: "`private` is a compile-time check that is erased: the property exists normally at runtime and is visible to reflection, JSON and bracket access. `#private` is an ECMAScript feature enforced by the engine: the field is inaccessible outside the class body and not enumerable or serialised. TypeScript checks both.",
      level: "intermediate",
    },
    {
      question: "What are parameter properties and why are they controversial in some codebases?",
      answer: "Constructor parameters prefixed with an access modifier or `readonly` declare and assign a field automatically. They reduce boilerplate (common in NestJS/Angular DI), but they are one of the few TypeScript features that generate runtime code, so they are disallowed by `erasableSyntaxOnly` and unsupported by Node.js type stripping without transforms.",
      level: "intermediate",
    },
    {
      question: "What does the `override` keyword do?",
      answer: "It marks a method or property as overriding a base class member. The compiler errors if the base member does not exist (catching typos and base renames). With `noImplicitOverride`, it also errors when a member overrides without the keyword, making overrides explicit.",
      level: "intermediate",
    },
    {
      question: "Are TypeScript classes compared nominally or structurally?",
      answer: "Structurally, like other types, as long as they only have public members. Once a class declares a private, protected or #private member, compatibility requires the member to come from the same declaration, so only that class and its subclasses are assignable, which gives nominal-like behaviour.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "bank-account",
      title: "Encapsulate a bank account",
      difficulty: "easy",
      language: "typescript",
      prompt: `Implement \`class BankAccount\`:

- \`constructor(owner: string, initialBalance = 0)\`; \`owner\` is a public readonly field.
- The balance is stored in a \`#balance\` private field and exposed through a \`balance\` getter (no setter).
- \`deposit(amount: number): void\` throws \`RangeError("Amount must be positive")\` if \`amount <= 0\`.
- \`withdraw(amount: number): void\` throws the same error for \`amount <= 0\`, and \`Error("Insufficient funds")\` if the balance would go negative.`,
      requirements: ["Use a `#balance` field", "Expose `balance` via a getter only", "Throw the exact error messages"],
      input: `(() => { const a = new BankAccount("Ada", 100); a.withdraw(30); return a.balance; })()`,
      expectedOutput: "70",
      starter: `class BankAccount {
  constructor(public readonly owner: string, initialBalance = 0) {}

  get balance(): number {
    return 0;
  }

  deposit(amount: number): void {}

  withdraw(amount: number): void {}
}
`,
      hints: [
        "Declare `#balance: number;` and assign it from `initialBalance` in the constructor.",
        "Write a small private method `#check(amount)` that throws for `amount <= 0`.",
        "In `withdraw`, check `amount > this.#balance` before subtracting.",
      ],
      tests: [
        { description: "deposit and withdraw", call: `(() => { const a = new BankAccount("Ada", 100); a.deposit(50); a.withdraw(30); return a.balance; })()`, expected: 120 },
        { description: "default balance is 0", call: `new BankAccount("Bo").balance`, expected: 0 },
        { description: "insufficient funds", call: `(() => { const a = new BankAccount("Ada", 10); try { a.withdraw(20); return "no error"; } catch (e) { return e.message; } })()`, expected: "Insufficient funds" },
        { description: "negative deposit", call: `(() => { try { new BankAccount("Ada").deposit(-5); return "no error"; } catch (e) { return e.name + ": " + e.message; } })()`, expected: "RangeError: Amount must be positive" },
        { description: "balance is not an own enumerable property", call: `Object.keys(new BankAccount("Ada", 5))`, expected: ["owner"], hidden: true },
        { description: "failed withdraw leaves balance unchanged", call: `(() => { const a = new BankAccount("Ada", 10); try { a.withdraw(11); } catch {} return a.balance; })()`, expected: 10, hidden: true },
      ],
      solution: `class BankAccount {
  #balance: number;

  constructor(public readonly owner: string, initialBalance = 0) {
    this.#balance = initialBalance;
  }

  get balance(): number {
    return this.#balance;
  }

  #check(amount: number): void {
    if (amount <= 0) throw new RangeError("Amount must be positive");
  }

  deposit(amount: number): void {
    this.#check(amount);
    this.#balance += amount;
  }

  withdraw(amount: number): void {
    this.#check(amount);
    if (amount > this.#balance) throw new Error("Insufficient funds");
    this.#balance -= amount;
  }
}`,
      explanation: "The invariant (balance never negative) can only be broken through methods that validate input, because `#balance` cannot be written from outside, not even with casts. The getter makes `balance` readable but not assignable. `Object.keys` shows only `owner`, proving the balance is not an ordinary property.",
    },
    {
      kind: "code",
      id: "notification-hierarchy",
      title: "Build a small class hierarchy with override",
      difficulty: "medium",
      language: "typescript",
      prompt: `Create a base class \`Notifier\` with:
- a \`protected\` field \`sent: string[]\` (starts empty),
- \`format(message: string): string\` returning the message unchanged,
- \`send(message: string): void\` that pushes \`this.format(message)\` into \`sent\`,
- \`get history(): string[]\` returning a **copy** of \`sent\`.

Then create \`EmailNotifier\` (constructor takes \`to: string\`) whose \`format\` returns \`"To <to>: <message>"\`, and \`SmsNotifier\` whose \`format\` truncates messages longer than 10 characters to the first 10 characters followed by \`"..."\`. Use \`override\`.`,
      requirements: ["Subclasses use `override` on `format`", "`send` is defined only in the base class", "`history` returns a copy"],
      input: `(() => { const n = new EmailNotifier("ada@x.io"); n.send("Hi"); return n.history; })()`,
      expectedOutput: `[ 'To ada@x.io: Hi' ]`,
      starter: `class Notifier {
  protected sent: string[] = [];

  format(message: string): string {
    return message;
  }

  send(message: string): void {}

  get history(): string[] {
    return [];
  }
}

class EmailNotifier extends Notifier {}

class SmsNotifier extends Notifier {}
`,
      hints: [
        "`send` should call `this.format(message)`: dynamic dispatch picks the subclass version.",
        "`EmailNotifier` needs `constructor(private to: string) { super(); }`.",
        "Return `[...this.sent]` from the getter so callers cannot mutate the internal array.",
      ],
      tests: [
        { description: "email format", call: `(() => { const n = new EmailNotifier("ada@x.io"); n.send("Hi"); return n.history; })()`, expected: ["To ada@x.io: Hi"] },
        { description: "sms truncation", call: `(() => { const n = new SmsNotifier(); n.send("Hello world, this is long"); n.send("Short"); return n.history; })()`, expected: ["Hello worl...", "Short"] },
        { description: "base notifier", call: `(() => { const n = new Notifier(); n.send("plain"); return n.history; })()`, expected: ["plain"] },
        { description: "history is a copy", call: `(() => { const n = new Notifier(); n.send("a"); n.history.push("x"); return n.history.length; })()`, expected: 1, hidden: true },
        { description: "exactly 10 chars is not truncated", call: `(() => { const n = new SmsNotifier(); n.send("0123456789"); return n.history[0]; })()`, expected: "0123456789", hidden: true },
        { description: "subclass is instanceof base", call: `new SmsNotifier() instanceof Notifier`, expected: true, hidden: true },
      ],
      solution: `class Notifier {
  protected sent: string[] = [];

  format(message: string): string {
    return message;
  }

  send(message: string): void {
    this.sent.push(this.format(message));
  }

  get history(): string[] {
    return [...this.sent];
  }
}

class EmailNotifier extends Notifier {
  constructor(private to: string) {
    super();
  }

  override format(message: string): string {
    return "To " + this.to + ": " + message;
  }
}

class SmsNotifier extends Notifier {
  override format(message: string): string {
    return message.length > 10 ? message.slice(0, 10) + "..." : message;
  }
}`,
      explanation: "This is the template-method idea in miniature: the base class owns the algorithm (`send`) and subclasses customise one step (`format`). `override` documents and verifies the replacement. `protected sent` is shared with subclasses but hidden from callers, and the getter returns a copy to protect the internal array.",
    },
  ],

  quiz: [
    {
      id: "q-private-runtime",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `class A {\n  private secret = 1;\n  #hidden = 2;\n}\nconsole.log(JSON.stringify(new A()));` },
      options: ["{}", "{\"secret\":1}", "{\"secret\":1,\"#hidden\":2}", "A compile error"],
      answer: 1,
      explanation: "TypeScript `private` is erased, so `secret` is an ordinary property and is serialised. `#hidden` is a true private field and is never serialised. The code compiles because nothing accesses the fields from outside.",
    },
    {
      id: "q-param-property",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does `constructor(private readonly repo: Repo) {}` do?",
      options: ["Declares a parameter only", "Declares a private readonly field `repo` and assigns the argument to it", "Creates a static field", "Creates a #private field"],
      answer: 1,
      explanation: "It is a parameter property: shorthand for declaring `private readonly repo: Repo;` and assigning `this.repo = repo` in the constructor.",
    },
    {
      id: "q-protected-access",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "`class Base { protected token = \"t\"; }` and `class Child extends Base {}`. Where can `token` be accessed without a compile error? (Select all that apply)",
      options: ["Inside methods of `Base`", "Inside methods of `Child`", "From `new Child().token` in unrelated code", "From `new Base().token` in unrelated code"],
      answers: [0, 1],
      explanation: "`protected` members are accessible in the declaring class and its subclasses, but not from outside code (TS2445).",
    },
    {
      id: "q-override-flag",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which compiler option makes it an error to override a base-class method without writing the `override` keyword?",
      accepted: ["noImplicitOverride", "noimplicitoverride", "--noImplicitOverride"],
      explanation: "`noImplicitOverride` requires every override to be marked explicitly, so accidental overrides and silent typos are caught.",
    },
    {
      id: "q-strict-init",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "`class Cache { store: Map<string, string>; }` reports TS2564 under strict mode. What is the best fix?",
      options: ["`store!: Map<string, string>;`", "`store = new Map<string, string>();`", "Disable `strict`", "Make the class abstract"],
      answer: 1,
      optionNotes: ["This silences the check without initialising anything; `store` would be undefined at runtime.", null, "Throws away many useful checks for one line.", "Abstract classes do not change field initialisation rules."],
      explanation: "Initialising the field satisfies `strictPropertyInitialization` and guarantees the map exists at runtime.",
    },
    {
      id: "q-hash-private-boolean",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A `#private` field can be read from outside the class with `(obj as any)[\"#field\"]`.",
      answer: false,
      explanation: "`#field` is not a string-keyed property. ECMAScript private fields are only accessible with `this.#field` syntax inside the class body; bracket access returns `undefined`.",
    },
  ],

  recap: [
    "Classes are JavaScript classes plus type annotations, modifiers and parameter properties.",
    "`strictPropertyInitialization` ensures fields are initialised; `!` bypasses it unsafely.",
    "`public`/`protected`/`private`/`readonly` are compile-time only; `#private` is enforced at runtime.",
    "`extends` + `super()` for inheritance; `override` with `noImplicitOverride` makes overrides explicit and checked.",
    "Static members live on the constructor; getters without setters are readonly.",
  ],

  flashcards: [
    { id: "fc-param-prop", kind: "syntax", front: "Parameter property", back: "`constructor(private readonly db: Db) {}` declares and assigns `this.db`." },
    { id: "fc-private-hash", kind: "concept", front: "`private` vs `#private`", back: "`private`: compile-time, erased, visible at runtime. `#private`: ECMAScript, enforced by the engine, invisible to JSON and reflection." },
    { id: "fc-definite", kind: "definition", front: "Definite assignment assertion", back: "`name!: string`: tells the compiler a field will be assigned before use, disabling the initialisation check." },
    { id: "fc-override", kind: "syntax", front: "Mark an overriding method", back: "`override render(): string { … }` (enforced with `noImplicitOverride`)" },
    { id: "fc-typeof-class", kind: "interview", front: "`Foo` vs `typeof Foo` for a class", back: "`Foo` is the instance type; `typeof Foo` is the constructor type including static members." },
  ],

  references: [
    { label: "TypeScript Handbook: Classes", url: "https://www.typescriptlang.org/docs/handbook/2/classes.html" },
    { label: "MDN: Private properties", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_properties" },
    { label: "TypeScript 4.3 release notes: override and noImplicitOverride", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-3.html" },
  ],
};

export default classesAndAccessModifiers;
