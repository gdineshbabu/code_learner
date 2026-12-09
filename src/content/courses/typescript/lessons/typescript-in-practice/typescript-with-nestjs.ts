import type { Lesson } from "@/types/content";

const typescriptWithNestjs: Lesson = {
  slug: "typescript-with-nestjs",
  title: "TypeScript with NestJS 11: Decorators, Dependency Injection and Typed DTOs",
  level: "advanced",
  minutes: 45,
  summary: "Understand why NestJS depends on legacy decorators and emitted metadata, how type information drives dependency injection and validation, and how to type DTOs, config, guards and interceptors.",
  objectives: [
    "Explain the tsconfig options NestJS needs and why it uses legacy (experimental) decorators",
    "Describe how constructor parameter types become runtime metadata for dependency injection",
    "Write DTO classes validated by `ValidationPipe` and explain why interfaces cannot be used for validation",
    "Type configuration, guards and interceptors in a NestJS 11 application",
  ],
  keyConcepts: ["experimentalDecorators", "emitDecoratorMetadata", "reflect-metadata", "design:paramtypes", "Constructor injection", "Providers and tokens", "DTO classes", "class-validator", "ValidationPipe", "ConfigService generics", "Guards", "Interceptors"],

  what: `**NestJS** is a Node.js framework built around TypeScript. It uses **decorators** (\`@Controller()\`, \`@Injectable()\`, \`@Get()\`, \`@Body()\`) to attach metadata to classes, methods and parameters, and a **dependency injection (DI) container** that creates and wires class instances for you.

NestJS is one of the few places where TypeScript types have a **runtime effect**. With \`emitDecoratorMetadata\` enabled, the compiler emits the *constructor parameter types* of decorated classes as metadata (\`design:paramtypes\`). Nest reads that metadata to know that \`UsersController\` needs a \`UsersService\`. Similarly, \`ValidationPipe\` reads the *parameter type* of a \`@Body()\` argument to know which DTO class to validate against. This only works for types that exist at runtime, i.e. **classes**, never interfaces or type aliases.`,

  why: `Large backends need structure: modules with clear boundaries, testable services with replaceable dependencies, consistent validation and cross-cutting concerns (auth, logging, caching) applied declaratively. NestJS provides that structure, and TypeScript makes it safe:

- DI via constructor types means no manual wiring and easy mocking in tests.
- DTO classes double as **static types** and **runtime validation rules**, so the request contract is declared once.
- Typed guards, interceptors and config services catch mistakes in cross-cutting code that otherwise fails only in production.

Understanding the metadata mechanism matters because its failure modes are confusing: an innocent \`import type\` or an interface-typed constructor parameter breaks DI at startup with "Nest can't resolve dependencies…".`,

  how: `1. **Compile options.** Nest projects set \`experimentalDecorators: true\` and \`emitDecoratorMetadata: true\`. TypeScript then compiles decorators using the *legacy* (pre-TC39) semantics and, for each decorated declaration, emits calls like \`__metadata("design:paramtypes", [UsersService, ConfigService])\`.
2. **Metadata storage.** The \`reflect-metadata\` polyfill (imported once by Nest) provides \`Reflect.defineMetadata\`/\`getMetadata\`, storing metadata on the class constructor.
3. **Bootstrapping.** \`NestFactory.create(AppModule)\` scans modules, reads \`@Module({ providers, controllers, imports })\` metadata, and builds a graph of **providers** identified by tokens (usually the class itself).
4. **Resolution.** For each class, Nest reads \`design:paramtypes\` to find constructor dependencies, resolves them recursively (singletons by default), and instantiates the class.
5. **Request handling.** For each route, Nest runs middleware → guards → interceptors → pipes (e.g. \`ValidationPipe\`, which uses \`design:paramtypes\` of the handler to find the DTO class) → handler → interceptors (response) → exception filters.

If a constructor parameter's type is an interface, a type alias, or a class imported with \`import type\`, the emitted metadata is just \`Object\`, and Nest cannot know what to inject.`,

  subtopics: [
    {
      title: "Legacy decorators vs TC39 standard decorators",
      body: `TypeScript supports two decorator implementations:

| | Legacy (\`experimentalDecorators: true\`) | Standard (TypeScript 5.0+, default) |
|---|---|---|
| Spec | Early proposal, TypeScript-specific | TC39 Stage 3 decorators |
| Parameter decorators (\`@Body() dto\`) | Supported | Not supported |
| \`emitDecoratorMetadata\` | Supported | Not supported |
| Used by | NestJS, Angular, TypeORM, class-validator | New libraries, Lit, MobX 6+ |

NestJS 11 relies on parameter decorators and emitted type metadata, so it **requires legacy decorators**. That is why every Nest \`tsconfig.json\` contains both flags. Do not mix the two systems in one project: when \`experimentalDecorators\` is on, all decorators are compiled with legacy semantics.

Decorators also generate runtime code, so they are not erasable syntax: Node.js's type stripping cannot run Nest sources directly; the Nest CLI compiles with \`tsc\` or SWC (\`nest start -b swc\`), and SWC must be configured to emit decorator metadata too.`,
      code: {
        language: "json",
        filename: "tsconfig.json (NestJS)",
        code: `{
  "compilerOptions": {
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "target": "ES2023",
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "strict": true,
    "strictPropertyInitialization": false,
    "outDir": "./dist",
    "sourceMap": true,
    "declaration": true
  }
}`,
      },
    },
    {
      title: "Dependency injection with constructor parameter properties",
      body: `Nest's idiomatic style uses **parameter properties**: \`private readonly usersService: UsersService\` both declares a field and assigns the constructor argument. With metadata emission, the parameter's type is recorded:

\`\`\`ts
@Injectable()
export class UsersService {
  constructor(private readonly repo: UsersRepository, private readonly config: ConfigService) {}
}

// Emitted (simplified):
// UsersService = __decorate([
//   Injectable(),
//   __metadata("design:paramtypes", [UsersRepository, ConfigService])
// ], UsersService);
\`\`\`

For dependencies that are not classes (a config object, a third-party client, an interface-based abstraction), register a provider with a **token** and inject it explicitly:

\`\`\`ts
export const PAYMENT_GATEWAY = Symbol("PAYMENT_GATEWAY");
export interface PaymentGateway { charge(cents: number): Promise<string> }

@Module({ providers: [{ provide: PAYMENT_GATEWAY, useClass: StripeGateway }] })
export class BillingModule {}

@Injectable()
export class BillingService {
  constructor(@Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway) {}
}
\`\`\``,
    },
    {
      title: "DTOs: classes, not interfaces",
      body: `A **DTO** (Data Transfer Object) describes the shape of request data. In Nest it must be a **class**, because:

1. \`ValidationPipe\` needs a runtime value (the class constructor) to look up validation rules; interfaces are erased.
2. \`class-validator\` decorators (\`@IsEmail()\`, \`@Length(2, 50)\`) store rules on the class.
3. \`class-transformer\` (\`transform: true\`) instantiates the class and converts primitive strings (e.g. query params) to the declared types.

\`\`\`ts
import { IsEmail, IsInt, IsOptional, IsString, Length, Min } from "class-validator";

export class CreateUserDto {
  @IsEmail()
  email!: string;

  @IsString()
  @Length(2, 50)
  name!: string;

  @IsOptional()
  @IsInt()
  @Min(13)
  age?: number;
}
\`\`\`

The \`!\` (definite assignment) is needed under \`strictPropertyInitialization\` because the framework, not a constructor, assigns the fields; many Nest projects instead disable that one flag. \`@nestjs/mapped-types\` (or \`@nestjs/swagger\`) offers \`PartialType\`, \`PickType\`, \`OmitType\`: runtime-aware equivalents of \`Partial\`/\`Pick\`/\`Omit\` that also copy validation metadata.`,
    },
    {
      title: "ValidationPipe configuration",
      body: `Enable validation globally in \`main.ts\`:

\`\`\`ts
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,              // strip properties without validation decorators
    forbidNonWhitelisted: true,   // or reject them with 400
    transform: true,              // instantiate DTO classes, convert "42" -> 42 for typed params
  }),
);
\`\`\`

With \`whitelist\`, a body like \`{ "email": "a@b.c", "name": "Ada", "isAdmin": true }\` reaches your handler without \`isAdmin\`, preventing mass-assignment attacks. With \`transform\`, \`@Param("id", ParseIntPipe) id: number\` or simply \`@Param("id") id: number\` receives a real number. Invalid input produces a \`400 Bad Request\` with an array of messages, before your code runs.`,
    },
    {
      title: "Typed configuration, guards and interceptors",
      body: `**ConfigService** from \`@nestjs/config\` is generic. Passing your environment type and \`true\` (meaning "validated, so values are defined") makes \`get\` type-safe:

\`\`\`ts
type Env = { PORT: number; DATABASE_URL: string };
constructor(private readonly config: ConfigService<Env, true>) {}
const port = this.config.get("PORT", { infer: true }); // number
\`\`\`

Pair it with a \`validate\` function (or a Zod/Joi schema) in \`ConfigModule.forRoot({ validate })\` so the type is backed by a runtime check.

**Guards** implement \`CanActivate\` and return \`boolean | Promise<boolean> | Observable<boolean>\`. **Interceptors** implement \`NestInterceptor<T, R>\`: \`T\` is the handler's result type, \`R\` the transformed response type, so a response-wrapping interceptor documents its effect in its type:

\`\`\`ts
@Injectable()
export class WrapInterceptor<T> implements NestInterceptor<T, { data: T }> {
  intercept(_ctx: ExecutionContext, next: CallHandler<T>): Observable<{ data: T }> {
    return next.handle().pipe(map((data) => ({ data })));
  }
}
\`\`\`

To attach the authenticated user to the request, augment Express's \`Request\` type (see the declaration-files lesson) or create a typed \`@CurrentUser()\` param decorator with \`createParamDecorator\`.`,
    },
  ],

  syntax: {
    body: "The core building blocks of a NestJS feature module, with their TypeScript-relevant parts annotated.",
    code: {
      language: "typescript",
      code: `@Module({ imports: [], controllers: [UsersController], providers: [UsersService] })
export class UsersModule {}

@Injectable()                                   // registers metadata for DI
export class UsersService {
  constructor(private readonly repo: UsersRepository) {}   // design:paramtypes = [UsersRepository]
}

@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get(":id")
  findOne(@Param("id", ParseUUIDPipe) id: string): Promise<UserDto> { return this.users.findOne(id); }

  @Post()
  create(@Body() dto: CreateUserDto): Promise<UserDto> { return this.users.create(dto); } // DTO must be a class
}

@Inject(TOKEN) private readonly client: SomeInterface   // explicit token for non-class dependencies`,
    },
  },

  examples: [
    {
      id: "mini-di-container",
      title: "How Nest resolves constructor dependencies",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `// emitDecoratorMetadata stores constructor parameter types on each class.
// We simulate that metadata with a static "paramtypes" array.
type Ctor<T = unknown> = (new (...args: any[]) => T) & { paramtypes?: Ctor[] };

class Container {
  private instances = new Map<Ctor, unknown>();

  resolve<T>(target: Ctor<T>, path: string[] = []): T {
    if (this.instances.has(target)) return this.instances.get(target) as T;
    if (path.includes(target.name)) throw new Error("Circular dependency: " + [...path, target.name].join(" -> "));
    const deps = (target.paramtypes ?? []).map((dep) => this.resolve(dep, [...path, target.name]));
    const instance = new target(...deps);
    this.instances.set(target, instance); // singleton scope, Nest's default
    return instance;
  }
}

class ConfigService {
  get(key: string) { return key === "DB" ? "postgres://localhost/app" : undefined; }
}
class UsersRepository {
  static paramtypes = [ConfigService];
  constructor(private readonly config: ConfigService) {}
  describe() { return "repo on " + this.config.get("DB"); }
}
class UsersService {
  static paramtypes = [UsersRepository];
  constructor(private readonly repo: UsersRepository) {}
  info() { return this.repo.describe(); }
}

const container = new Container();
const service = container.resolve(UsersService);
console.log(service.info());
console.log(container.resolve(UsersService) === service);`,
      expectedOutput: `repo on postgres://localhost/app
true`,
      explanation: "With decorators and `emitDecoratorMetadata`, TypeScript writes the equivalent of `static paramtypes` for you: `Reflect.getMetadata(\"design:paramtypes\", UsersService)` returns `[UsersRepository]`. Nest walks this graph recursively, creating each provider once (singleton scope) and detecting cycles. If a parameter were typed with an interface, the metadata entry would be `Object`, and there would be nothing to construct.",
    },
    {
      id: "dto-validation-sim",
      title: "What ValidationPipe does with a DTO class",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `// class-validator stores rules per class and property. We simulate the registry.
type Rule = { check: (v: unknown) => boolean; message: string };
const rules = new Map<Function, Record<string, Rule[]>>();

function addRule(target: Function, prop: string, rule: Rule) {
  const forClass = rules.get(target) ?? {};
  (forClass[prop] ??= []).push(rule);
  rules.set(target, forClass);
}

class CreateUserDto {
  email!: string;
  name!: string;
}
// What @IsEmail() and @Length(2, 50) register at class-definition time:
addRule(CreateUserDto, "email", { check: (v) => typeof v === "string" && /^[^@\\s]+@[^@\\s]+$/.test(v), message: "email must be an email" });
addRule(CreateUserDto, "name", { check: (v) => typeof v === "string" && v.length >= 2 && v.length <= 50, message: "name must be 2-50 characters" });

// ValidationPipe({ whitelist: true, transform: true }) in miniature:
function validate<T extends object>(metatype: new () => T, body: unknown): T {
  const classRules = rules.get(metatype) ?? {};
  const input = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const errors: string[] = [];
  const instance = new metatype() as Record<string, unknown>;
  for (const [prop, propRules] of Object.entries(classRules)) {
    for (const rule of propRules) if (!rule.check(input[prop])) errors.push(rule.message);
    instance[prop] = input[prop]; // whitelist: only decorated properties are copied
  }
  if (errors.length) throw new Error("400 Bad Request: " + errors.join("; "));
  return instance as T;
}

const dto = validate(CreateUserDto, { email: "ada@example.com", name: "Ada", isAdmin: true });
console.log(dto, dto instanceof CreateUserDto);

try {
  validate(CreateUserDto, { email: "nope", name: "A" });
} catch (err) {
  console.log((err as Error).message);
}`,
      expectedOutput: `CreateUserDto { email: 'ada@example.com', name: 'Ada' } true
400 Bad Request: email must be an email; name must be 2-50 characters`,
      explanation: "The pipe needs the *class* (`metatype`) to find the rules, which it gets from the handler's `design:paramtypes` metadata. An interface would be erased, leaving nothing to look up, so validation would silently be skipped. Whitelisting drops `isAdmin`, and `transform` returns a real `CreateUserDto` instance.",
    },
    {
      id: "roles-guard-logic",
      title: "Typed role-based guard logic",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `const ROLES = ["viewer", "editor", "admin"] as const;
type Role = (typeof ROLES)[number];

type AuthUser = { id: string; roles: Role[] };
type RequestLike = { user?: AuthUser };

// What a Nest guard's canActivate would contain; required roles normally come
// from @Roles("admin") metadata read with the Reflector.
function canActivate(request: RequestLike, required: readonly Role[]): boolean {
  if (required.length === 0) return true;          // public route
  const user = request.user;
  if (!user) return false;                         // not authenticated
  return required.some((role) => user.roles.includes(role));
}

function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

const editor: RequestLike = { user: { id: "u1", roles: ["editor"] } };
console.log(canActivate(editor, []));
console.log(canActivate(editor, ["editor", "admin"]));
console.log(canActivate(editor, ["admin"]));
console.log(canActivate({}, ["viewer"]));

// Roles arriving from a JWT are strings; narrow them before trusting them:
const fromToken = ["admin", "superuser"].filter(isRole);
console.log(fromToken);`,
      expectedOutput: `true
true
false
false
[ 'admin' ]`,
      explanation: "Deriving `Role` from a `const` array gives both a runtime list (for validation) and a union type (for checking `@Roles(...)` arguments). The `isRole` type guard narrows untrusted strings from a token, so `\"superuser\"` is rejected at runtime and `fromToken` is typed `Role[]`. In Nest, this function body lives in `canActivate(context: ExecutionContext)` after extracting the request with `context.switchToHttp().getRequest()`.",
    },
    {
      id: "nest-feature-module",
      title: "Real-world: a typed NestJS feature module",
      level: "real-world",
      language: "typescript",
      filename: "src/orders/orders.controller.ts",
      code: `import { Body, Controller, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { IsArray, IsInt, IsString, IsUUID, Min, ValidateNested, ArrayMinSize } from "class-validator";
import { Type } from "class-transformer";
import { OrdersRepository } from "./orders.repository.js"; // value import: needed for DI metadata
import { RolesGuard, Roles } from "../auth/roles.guard.js";

class OrderItemDto {
  @IsString() sku!: string;
  @IsInt() @Min(1) qty!: number;
}

export class CreateOrderDto {
  @IsUUID() customerId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)          // nested DTOs need an explicit runtime type
  items!: OrderItemDto[];
}

export type OrderView = { id: string; status: "pending" | "paid"; total: number };
type Env = { ORDER_LIMIT: number };

@Injectable()
export class OrdersService {
  constructor(
    private readonly repo: OrdersRepository,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async create(dto: CreateOrderDto): Promise<OrderView> {
    const limit = this.config.get("ORDER_LIMIT", { infer: true }); // number
    if (dto.items.length > limit) throw new Error("Too many items");
    return this.repo.insert(dto);
  }

  async findOne(id: string): Promise<OrderView> {
    const order = await this.repo.findById(id);
    if (!order) throw new NotFoundException(\`Order \${id} not found\`);
    return order;
  }
}

@Controller("orders")
@UseGuards(RolesGuard)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get(":id")
  @Roles("viewer")
  findOne(@Param("id", ParseUUIDPipe) id: string): Promise<OrderView> {
    return this.orders.findOne(id);
  }

  @Post()
  @Roles("editor")
  create(@Body() dto: CreateOrderDto): Promise<OrderView> {
    return this.orders.create(dto);
  }
}

@Module({ controllers: [OrdersController], providers: [OrdersService, OrdersRepository] })
export class OrdersModule {}`,
      explanation: "Every runtime behaviour here is driven by metadata the compiler emits: DI resolves `OrdersRepository` and `ConfigService` from `design:paramtypes`, `ValidationPipe` validates `CreateOrderDto` (and its nested `OrderItemDto` thanks to `@Type`, because array element types are not emitted as metadata), and `ParseUUIDPipe` validates the param. Return types like `Promise<OrderView>` keep controllers and services aligned. Note the plain value import of `OrdersRepository`: an `import type` would erase it and break injection.",
    },
  ],

  visualization: {
    id: "nest-request-pipeline",
    caption: "Trace a request through middleware, guards, interceptors, pipes, the handler and exception filters. The guard and pipe stages rely on metadata emitted by TypeScript (roles, DTO classes, parameter types).",
  },

  internals: `### What the compiler emits for decorators

With \`experimentalDecorators\` and \`emitDecoratorMetadata\`, a decorated class compiles to roughly:

\`\`\`js
let UsersController = class UsersController {
  constructor(users) { this.users = users; }
  create(dto) { return this.users.create(dto); }
};
__decorate([
  Post(),
  __param(0, Body()),
  __metadata("design:type", Function),
  __metadata("design:paramtypes", [CreateUserDto]),
  __metadata("design:returntype", Promise)
], UsersController.prototype, "create", null);
UsersController = __decorate([
  Controller("users"),
  __metadata("design:paramtypes", [UsersService])
], UsersController);
\`\`\`

The metadata values are **serialised type references**: a class becomes a reference to the constructor; \`string\`/\`number\`/\`boolean\` become \`String\`/\`Number\`/\`Boolean\`; unions, interfaces, type aliases and generics' type arguments become \`Object\`; array types become \`Array\` (element types are lost, hence \`@Type(() => OrderItemDto)\`). A class imported with \`import type\` (or used where \`isolatedModules\` cannot prove it is a value) also becomes \`Object\`, or causes TS1272 under \`isolatedModules\`.

### Why per-file transpilers need care

Emitting \`design:paramtypes\` requires knowing whether an imported name is a class (value) or only a type. tsc knows; SWC and esbuild must guess per file. SWC supports \`decoratorMetadata: true\` in \`.swcrc\` (used by \`nest start -b swc\`); esbuild does not emit decorator metadata, which is why Nest projects avoid it for compilation.`,

  mistakes: [
    {
      title: "Using an interface (or import type) for an injected dependency",
      explanation: "The emitted metadata becomes `Object`, so Nest fails at startup with \"Nest can't resolve dependencies of the OrdersService (?)\". Inject a class imported as a value, or use an explicit token with `@Inject()`.",
      wrong: { language: "typescript", code: `import type { OrdersRepository } from "./orders.repository.js";\n\n@Injectable()\nexport class OrdersService {\n  constructor(private readonly repo: OrdersRepository) {} // metadata: [Object]\n}` },
      right: { language: "typescript", code: `import { OrdersRepository } from "./orders.repository.js";\n\n@Injectable()\nexport class OrdersService {\n  constructor(private readonly repo: OrdersRepository) {} // metadata: [OrdersRepository]\n}` },
    },
    {
      title: "Declaring DTOs as interfaces",
      explanation: "`@Body() dto: CreateUserDto` with an interface compiles, but `ValidationPipe` receives `Object` as the metatype and skips validation entirely. Unvalidated, non-whitelisted data reaches your service.",
      wrong: { language: "typescript", code: `export interface CreateUserDto { email: string; name: string }` },
      right: { language: "typescript", code: `export class CreateUserDto {\n  @IsEmail() email!: string;\n  @Length(2, 50) name!: string;\n}` },
    },
    {
      title: "Forgetting @Type for nested DTOs",
      explanation: "Metadata records arrays as `Array` and nested object types are not used by class-transformer automatically, so `@ValidateNested()` has plain objects without rules to check. Add `@Type(() => ChildDto)`.",
    },
    {
      title: "Enabling standard decorators in a Nest project",
      explanation: "Removing `experimentalDecorators` switches TypeScript 5 to TC39 decorators, which do not support parameter decorators (`@Body()`, `@Inject()`) or metadata emission. The project stops compiling or DI breaks. Keep both legacy flags enabled for NestJS 11.",
    },
  ],

  bestPractices: [
    "Keep `experimentalDecorators` and `emitDecoratorMetadata` on; compile with tsc or SWC with decorator metadata enabled.",
    "Inject classes imported as values; use symbol/string tokens with `@Inject()` for interfaces and configuration objects.",
    "Model every request payload as a DTO class with class-validator decorators, and enable a global `ValidationPipe` with `whitelist`, `forbidNonWhitelisted` and `transform`.",
    "Use `PartialType`/`PickType`/`OmitType` from `@nestjs/mapped-types` to derive DTOs while keeping validation metadata.",
    "Type `ConfigService<Env, true>` and validate configuration at startup with a schema.",
    "Declare explicit return types on controller methods (`Promise<OrderView>`) so response contracts are visible and stable.",
  ],

  interview: [
    {
      question: "How does NestJS know what to inject into a constructor?",
      answer: "With `emitDecoratorMetadata`, TypeScript emits `design:paramtypes` metadata for decorated classes: an array of the constructor parameter types as runtime references (class constructors). Nest reads it via reflect-metadata, resolves each class token from the module's providers, and instantiates dependencies recursively. Non-class dependencies need explicit tokens via `@Inject(TOKEN)`.",
      level: "intermediate",
    },
    {
      question: "Why must NestJS DTOs be classes rather than interfaces?",
      answer: "Interfaces are erased at compile time, so there is nothing at runtime for ValidationPipe or class-transformer to use. Classes exist at runtime, carry class-validator decorator metadata, appear in `design:paramtypes` of the handler, and can be instantiated by `transform: true`.",
      level: "intermediate",
    },
    {
      question: "Why does NestJS still use experimental (legacy) decorators when TypeScript 5 supports standard decorators?",
      answer: "Nest depends on parameter decorators (`@Body()`, `@Param()`, `@Inject()`) and on `emitDecoratorMetadata`. TC39 standard decorators support neither parameter decoration nor TypeScript's design-type metadata emission, so Nest requires `experimentalDecorators: true` and `emitDecoratorMetadata: true`.",
      level: "advanced",
    },
    {
      question: "A Nest app fails at startup with \"Nest can't resolve dependencies of the UsersService (?)\". What do you check?",
      answer: "That the dependency's provider is registered in (or exported to) the module; that the constructor parameter type is a class imported as a value (not `import type` or an interface); that there is no circular import making the class `undefined` at decoration time (use `forwardRef`); and that the build tool emits decorator metadata (tsc, or SWC with decoratorMetadata).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "di-container",
      title: "Build a tiny DI container with tokens",
      difficulty: "hard",
      language: "typescript",
      prompt: `Implement a \`Container\` class mimicking Nest's provider resolution:

- \`register(token: string, factory: (...deps: any[]) => unknown, deps: string[] = [])\`: registers a provider. \`deps\` lists the tokens the factory needs, in order.
- \`resolve<T>(token: string): T\`: returns the instance, creating it on first use by resolving its dependencies first. Instances are **singletons** (same object on every resolve).
- Resolving an unregistered token throws \`Error("No provider for <token>")\`.
- A circular dependency throws \`Error("Circular dependency: A -> B -> A")\` listing the path.`,
      requirements: ["Singleton instances", "Recursive dependency resolution in declared order", "Exact error messages for missing providers and cycles"],
      input: `const c = new Container(); c.register("config", () => ({ db: "pg" })); c.register("repo", (cfg) => ({ url: cfg.db }), ["config"]); c.resolve("repo")`,
      expectedOutput: "{ url: 'pg' }",
      starter: `class Container {
  register(token: string, factory: (...deps: any[]) => unknown, deps: string[] = []): void {}

  resolve<T>(token: string): T {
    throw new Error("not implemented");
  }
}
`,
      hints: [
        "Store providers in a `Map<string, { factory; deps }>` and instances in another `Map<string, unknown>`.",
        "Make `resolve` delegate to a private helper that takes the current `path: string[]`.",
        "Before resolving, check `path.includes(token)`; the error path is `[...path, token].join(\" -> \")`.",
      ],
      tests: [
        { description: "resolves dependencies", call: `(() => { const c = new Container(); c.register("config", () => ({ db: "pg" })); c.register("repo", (cfg) => ({ url: cfg.db }), ["config"]); return c.resolve("repo"); })()`, expected: { url: "pg" } },
        { description: "singletons", call: `(() => { let n = 0; const c = new Container(); c.register("a", () => ({ id: ++n })); return [c.resolve("a") === c.resolve("a"), n]; })()`, expected: [true, 1] },
        { description: "missing provider", call: `(() => { const c = new Container(); c.register("svc", (x) => x, ["repo"]); try { c.resolve("svc"); return "no error"; } catch (e) { return e.message; } })()`, expected: "No provider for repo" },
        { description: "cycle detection", call: `(() => { const c = new Container(); c.register("A", (b) => b, ["B"]); c.register("B", (a) => a, ["A"]); try { c.resolve("A"); return "no error"; } catch (e) { return e.message; } })()`, expected: "Circular dependency: A -> B -> A" },
        { description: "dependency order is preserved", call: `(() => { const c = new Container(); c.register("x", () => 1); c.register("y", () => 2); c.register("sum", (a, b) => [a, b], ["y", "x"]); return c.resolve("sum"); })()`, expected: [2, 1], hidden: true },
        { description: "shared dependency created once", call: `(() => { let n = 0; const c = new Container(); c.register("db", () => ({ n: ++n })); c.register("a", (db) => db, ["db"]); c.register("b", (db) => db, ["db"]); return [c.resolve("a") === c.resolve("b"), n]; })()`, expected: [true, 1], hidden: true },
      ],
      solution: `type Provider = { factory: (...deps: any[]) => unknown; deps: string[] };

class Container {
  private providers = new Map<string, Provider>();
  private instances = new Map<string, unknown>();

  register(token: string, factory: (...deps: any[]) => unknown, deps: string[] = []): void {
    this.providers.set(token, { factory, deps });
  }

  resolve<T>(token: string): T {
    return this.resolveWithPath(token, []) as T;
  }

  private resolveWithPath(token: string, path: string[]): unknown {
    if (this.instances.has(token)) return this.instances.get(token);
    if (path.includes(token)) {
      throw new Error("Circular dependency: " + [...path, token].join(" -> "));
    }
    const provider = this.providers.get(token);
    if (!provider) throw new Error("No provider for " + token);
    const deps = provider.deps.map((dep) => this.resolveWithPath(dep, [...path, token]));
    const instance = provider.factory(...deps);
    this.instances.set(token, instance);
    return instance;
  }
}`,
      explanation: "This is the heart of Nest's injector: tokens map to providers, dependencies are resolved depth-first in declaration order, and instances are cached (singleton scope). In Nest the `deps` array comes from `design:paramtypes` metadata (or `inject: [...]` for factory providers), and cycles must be broken with `forwardRef()`. `resolve<T>` returns `T` by assertion, exactly like Nest's `app.get<T>()`: the token-to-type mapping is a contract the container cannot verify.",
    },
    {
      kind: "self-check",
      id: "nest-dto-endpoint",
      title: "Write a validated NestJS endpoint",
      difficulty: "medium",
      language: "typescript",
      prompt: "Write a `ProductsController` with `POST /products` (create) and `PATCH /products/:id` (partial update). Create a `CreateProductDto` (name 2-100 chars, price positive number, optional tags array of strings) and derive `UpdateProductDto` from it. Show the `main.ts` line that enables validation so unknown properties are rejected.",
      requirements: ["DTOs are classes with class-validator decorators", "Update DTO derived with PartialType", "Validated UUID route param", "Global ValidationPipe with whitelist, forbidNonWhitelisted and transform"],
      hints: ["`@IsString() @Length(2, 100)`, `@IsPositive()`, `@IsOptional() @IsArray() @IsString({ each: true })`.", "`export class UpdateProductDto extends PartialType(CreateProductDto) {}` from `@nestjs/mapped-types`."],
      checklist: [
        "`CreateProductDto` is a class; every property has validation decorators and uses `!` or `?` appropriately",
        "`UpdateProductDto extends PartialType(CreateProductDto)` (not the `Partial<>` utility type, which has no runtime metadata)",
        "`@Param(\"id\", ParseUUIDPipe) id: string` validates the route parameter",
        "Controller methods inject `ProductsService` through the constructor and declare return types",
        "`app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))` in main.ts",
      ],
      solution: `// products.dto.ts
import { IsArray, IsOptional, IsPositive, IsString, Length } from "class-validator";
import { PartialType } from "@nestjs/mapped-types";

export class CreateProductDto {
  @IsString() @Length(2, 100) name!: string;
  @IsPositive() price!: number;
  @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
}
export class UpdateProductDto extends PartialType(CreateProductDto) {}

// products.controller.ts
import { Body, Controller, Param, ParseUUIDPipe, Patch, Post } from "@nestjs/common";
import { ProductsService, type Product } from "./products.service.js";

@Controller("products")
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Post()
  create(@Body() dto: CreateProductDto): Promise<Product> {
    return this.products.create(dto);
  }

  @Patch(":id")
  update(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateProductDto): Promise<Product> {
    return this.products.update(id, dto);
  }
}

// main.ts
app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));`,
      explanation: "`PartialType` creates a new class at runtime that copies the validation metadata and marks every property optional, something the compile-time `Partial<T>` cannot do. Note `import { ProductsService, type Product }`: the service is a value import (needed for DI metadata) while `Product`, used only as a type, is marked `type`.",
    },
  ],

  quiz: [
    {
      id: "q-nest-flags",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which tsconfig options does a NestJS 11 project require for decorators and DI to work? (Select all that apply)",
      options: ["experimentalDecorators", "emitDecoratorMetadata", "erasableSyntaxOnly", "isolatedDeclarations"],
      answers: [0, 1],
      explanation: "Legacy decorators plus emitted design-type metadata are what Nest's DI and pipes rely on. `erasableSyntaxOnly` would reject decorators' generated code patterns such as parameter properties.",
    },
    {
      id: "q-metadata-interface",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With `emitDecoratorMetadata`, what is emitted in `design:paramtypes` for `constructor(private repo: IRepository)` where `IRepository` is an interface?",
      options: ["IRepository", "Object", "undefined", "\"IRepository\" as a string"],
      answer: 1,
      explanation: "Interfaces do not exist at runtime, so the serialised type is `Object`, which gives Nest no information about what to inject.",
    },
    {
      id: "q-dto-interface-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A global `ValidationPipe({ whitelist: true })` is enabled, yet requests with invalid emails reach `create(@Body() dto: CreateUserDto)`. What is the most likely cause?",
      options: ["ValidationPipe only validates query params", "`CreateUserDto` is declared as an interface or type alias", "whitelist disables validation", "The controller is missing @Injectable()"],
      answer: 1,
      explanation: "With an interface, the handler's param metadata is `Object`, so the pipe has no class and no rules to apply, and validation is skipped.",
    },
    {
      id: "q-standard-decorators",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "TypeScript 5's standard (TC39) decorators support parameter decorators like `@Body()`.",
      answer: false,
      explanation: "Standard decorators apply to classes, methods, accessors, fields and auto-accessors, not parameters. That is one reason Nest requires `experimentalDecorators`.",
    },
    {
      id: "q-nested-type",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which class-transformer decorator must be added next to `@ValidateNested()` so nested array elements are converted into `OrderItemDto` instances? (Name only, without @ or arguments.)",
      accepted: ["Type", "@Type"],
      explanation: "`@Type(() => OrderItemDto)` supplies the element type that emitted metadata cannot express (arrays are recorded only as `Array`).",
    },
  ],

  recap: [
    "NestJS uses legacy decorators: keep `experimentalDecorators` and `emitDecoratorMetadata` enabled.",
    "`design:paramtypes` metadata (serialised constructor parameter types) drives dependency injection.",
    "Only classes survive to runtime: inject classes imported as values, or use `@Inject(TOKEN)` for interfaces.",
    "DTOs must be classes with class-validator decorators; a global ValidationPipe with whitelist/transform enforces them.",
    "`ConfigService<Env, true>`, typed guards and `NestInterceptor<T, R>` keep cross-cutting code type-safe.",
  ],

  flashcards: [
    { id: "fc-paramtypes", kind: "definition", front: "`design:paramtypes`", back: "Metadata emitted with `emitDecoratorMetadata`: the constructor (or method) parameter types as runtime references. Nest uses it for DI and pipes." },
    { id: "fc-dto-class", kind: "concept", front: "Why are Nest DTOs classes?", back: "Interfaces are erased; ValidationPipe and class-transformer need a runtime class with decorator metadata." },
    { id: "fc-inject-token", kind: "syntax", front: "Inject an interface-typed dependency", back: "Register `{ provide: TOKEN, useClass: Impl }` and use `constructor(@Inject(TOKEN) private dep: MyInterface)`." },
    { id: "fc-import-type-di", kind: "mistake", front: "`import type { Repo }` in an injectable's constructor", back: "The metadata becomes `Object` and Nest cannot resolve the dependency. Use a value import." },
    { id: "fc-validation-pipe", kind: "syntax", front: "Recommended global ValidationPipe options", back: "`new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`" },
  ],

  references: [
    { label: "NestJS: Providers and dependency injection", url: "https://docs.nestjs.com/providers" },
    { label: "NestJS: Validation", url: "https://docs.nestjs.com/techniques/validation" },
    { label: "NestJS: Configuration", url: "https://docs.nestjs.com/techniques/configuration" },
    { label: "TypeScript Handbook: Decorators (experimental)", url: "https://www.typescriptlang.org/docs/handbook/decorators.html" },
    { label: "TypeScript 5.0 release notes: Decorators", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-0.html#decorators" },
  ],
};

export default typescriptWithNestjs;
