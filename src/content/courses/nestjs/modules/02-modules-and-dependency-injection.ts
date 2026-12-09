import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Modules                                                          */
/* -------------------------------------------------------------------------- */

const modulesLesson: Lesson = {
  slug: "modules",
  title: "Modules: Encapsulation, Shared, Global and Dynamic Modules",
  level: "beginner",
  minutes: 35,
  summary: "Use modules to encapsulate providers, share them through exports, configure infrastructure with dynamic modules and untangle circular imports.",
  objectives: [
    "Explain the four `@Module()` properties and the visibility rules they create",
    "Share providers between modules with `exports` and re-exports",
    "Decide when a module should be `@Global()`",
    "Build and consume dynamic modules (`forRoot`, `forRootAsync`, `register`, `ConfigurableModuleBuilder`)",
    "Resolve circular module dependencies",
  ],
  keyConcepts: ["@Module metadata", "Encapsulation", "exports", "Shared module", "Global module", "Dynamic module", "forRoot / forRootAsync", "forwardRef"],

  what: `A **module** is a class annotated with \`@Module()\` that groups a set of related providers and controllers and declares what it needs from, and offers to, the rest of the application:

| Property | Meaning |
|---|---|
| \`providers\` | Providers instantiated by this module's injector and available *inside* it |
| \`controllers\` | Controllers whose routes belong to this module |
| \`imports\` | Other modules whose **exported** providers this module needs |
| \`exports\` | The subset of providers (or imported modules) that importing modules may use |

Modules are **singletons**: importing \`UsersModule\` in five places gives all five the same \`UsersService\` instance. A **dynamic module** is a module created at runtime by a static method (\`forRoot()\`, \`register()\`) that returns module metadata configured with options, e.g. a database module configured with a connection URL.`,

  why: `Without encapsulation, every provider is reachable from everywhere, and a large codebase becomes one tangled graph. Modules give you:

- **Explicit public APIs.** Only exported providers can be injected elsewhere, so internal helpers can be refactored freely.
- **A dependency map.** Reading \`imports\` tells you what a feature depends on; circular or unexpected dependencies are visible.
- **Configurable infrastructure.** Packages like \`@nestjs/config\`, \`@nestjs/jwt\`, \`@nestjs/typeorm\` and \`@nestjs/bullmq\` are dynamic modules you configure once (\`forRoot\`) and then use everywhere.
- **Extraction paths.** A well-bounded module can later become a library in a monorepo or a separate microservice.`,

  how: `Every module gets its own **injector scope**. When a provider in module M requests a token, Nest looks in this order:

1. M's own \`providers\`.
2. Providers **exported** by modules in M's \`imports\` (including providers those modules re-export from *their* imports).
3. Providers exported by **global** modules (\`@Global()\` or a dynamic module with \`global: true\`).

If nothing matches, bootstrap fails with \`Nest can't resolve dependencies of ...\`. Note that importing a module does **not** give you access to the modules *it* imports unless it re-exports them.

A **dynamic module** is just an object of type \`DynamicModule\`: \`{ module: SomeModule, providers, exports, imports, global }\`. Nest merges this metadata with the static \`@Module()\` metadata of \`SomeModule\`. Because the same class can be configured differently (\`register({ name: 'a' })\` vs \`register({ name: 'b' })\`), each distinct dynamic-module object becomes a separate module instance.`,

  subtopics: [
    {
      title: "Feature modules and shared modules",
      body: `A **feature module** owns one capability (orders). A **shared module** is any module whose exports are consumed by several others; in Nest every module is shareable by default. Export the *services*, not the repositories or helpers they use internally.

You can also **re-export** an imported module so that consumers get its providers transitively. A \`CoreModule\` that imports and re-exports \`ConfigModule\`, \`PrismaModule\` and \`LoggerModule\` lets features import one module instead of three.`,
      code: {
        language: "typescript",
        filename: "src/users/users.module.ts",
        code: `@Module({
  imports: [PrismaModule],
  controllers: [UsersController],
  providers: [UsersService, UsersRepository, PasswordHasher],
  exports: [UsersService], // public API: repository and hasher stay private
})
export class UsersModule {}

@Module({
  imports: [UsersModule],          // OrdersService may inject UsersService
  providers: [OrdersService],
})
export class OrdersModule {}`,
      },
    },
    {
      title: "Global modules",
      body: `\`@Global()\` makes a module's exports injectable everywhere without importing it. Register it **once**, normally in the root module. Use it for true infrastructure needed by almost every module (configuration, database client, logger). Overusing it hides dependencies, the very thing modules exist to show.

\`ConfigModule.forRoot({ isGlobal: true })\` is the standard example: a dynamic module that sets \`global: true\` on itself.`,
      code: {
        language: "typescript",
        filename: "src/prisma/prisma.module.ts",
        code: `@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {} // import once in AppModule; inject PrismaService anywhere`,
      },
    },
    {
      title: "Dynamic modules: forRoot, forRootAsync, register, forFeature",
      body: `Conventions used by official packages:

- **\`forRoot(options)\`**: configure once for the whole app (a DB connection, a Redis client). Often global.
- **\`forRootAsync({ imports, inject, useFactory })\`**: same, but options come from other providers, typically \`ConfigService\`, so secrets are read from validated config.
- **\`register(options)\`**: configure a fresh instance for the importing module only (e.g. an HTTP client with a module-specific base URL).
- **\`forFeature(...)\`**: add module-specific pieces to a \`forRoot\` configuration (e.g. \`TypeOrmModule.forFeature([Order])\` provides \`Repository<Order>\`; \`BullModule.registerQueue({ name: 'orders' })\`).

Since Nest 9, \`ConfigurableModuleBuilder\` generates the boilerplate (options token, \`register\`/\`registerAsync\`, typing) for your own dynamic modules.`,
      code: {
        language: "typescript",
        filename: "src/mailer/mailer.module-definition.ts",
        code: `import { ConfigurableModuleBuilder } from "@nestjs/common";

export interface MailerOptions { apiKey: string; from: string }

export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder<MailerOptions>().setClassMethodName("forRoot").build();

// mailer.module.ts
@Module({ providers: [MailerService], exports: [MailerService] })
export class MailerModule extends ConfigurableModuleClass {}

// mailer.service.ts
@Injectable()
export class MailerService {
  constructor(@Inject(MODULE_OPTIONS_TOKEN) private readonly options: MailerOptions) {}
}

// app.module.ts: MailerModule.forRootAsync({ inject: [ConfigService], useFactory: (c: ConfigService) => ({ apiKey: c.getOrThrow("MAIL_KEY"), from: "shop@example.com" }) })`,
      },
    },
    {
      title: "Circular module dependencies and forwardRef",
      body: `If \`OrdersModule\` imports \`UsersModule\` and \`UsersModule\` imports \`OrdersModule\`, one of the two \`import\` statements evaluates while the other file is still loading, so Nest receives \`undefined\` and reports *"Nest cannot create the module instance ... A circular dependency between modules"*. \`forwardRef(() => UsersModule)\` defers the reference. The same applies to providers that inject each other: both sides need \`@Inject(forwardRef(() => OtherService))\`.

> [!TIP]
> Treat \`forwardRef\` as a smell. Usually the shared logic belongs in a third module both can import, or one direction can become an event (see the Microservices and Queues modules).`,
      code: {
        language: "typescript",
        code: `@Module({ imports: [forwardRef(() => UsersModule)], providers: [OrdersService], exports: [OrdersService] })
export class OrdersModule {}

@Module({ imports: [forwardRef(() => OrdersModule)], providers: [UsersService], exports: [UsersService] })
export class UsersModule {}`,
      },
    },
  ],

  syntax: {
    body: "A hand-written dynamic module: a static method returns `DynamicModule` metadata built from options.",
    code: {
      language: "typescript",
      filename: "src/storage/storage.module.ts",
      code: `import { DynamicModule, Module } from "@nestjs/common";

export const STORAGE_OPTIONS = Symbol("STORAGE_OPTIONS");
export interface StorageOptions { bucket: string; region: string }

@Module({})
export class StorageModule {
  static forRoot(options: StorageOptions): DynamicModule {
    return {
      module: StorageModule,
      global: true,
      providers: [{ provide: STORAGE_OPTIONS, useValue: options }, StorageService],
      exports: [StorageService],
    };
  }
}

// app.module.ts
@Module({ imports: [StorageModule.forRoot({ bucket: "orders-attachments", region: "eu-west-1" })] })
export class AppModule {}`,
    },
  },

  examples: [
    {
      id: "visibility",
      title: "Which providers can a module see?",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const modules = {
  PrismaModule: { global: true, providers: ["PrismaService"], exports: ["PrismaService"], imports: [] },
  UsersModule: { providers: ["UsersService", "PasswordHasher"], exports: ["UsersService"], imports: [] },
  OrdersModule: { providers: ["OrdersService"], exports: [], imports: ["UsersModule"] },
};

function visibleIn(name) {
  const mod = modules[name];
  const visible = new Set(mod.providers);
  for (const imp of mod.imports) modules[imp].exports.forEach((t) => visible.add(t));
  for (const m of Object.values(modules)) if (m.global) m.exports.forEach((t) => visible.add(t));
  return [...visible];
}

console.log("OrdersModule sees:", visibleIn("OrdersModule"));
console.log("Can OrdersModule inject PasswordHasher?", visibleIn("OrdersModule").includes("PasswordHasher"));`,
      expectedOutput: `OrdersModule sees: [ 'OrdersService', 'UsersService', 'PrismaService' ]
Can OrdersModule inject PasswordHasher? false`,
      explanation: "`OrdersModule` sees its own providers, `UsersService` (exported by an imported module) and `PrismaService` (exported by a global module). `PasswordHasher` is private to `UsersModule` because it is not exported; injecting it in `OrdersService` fails at bootstrap.",
    },
    {
      id: "dynamic-module-object",
      title: "A dynamic module is just metadata built from options",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class HttpClientModule {
  static register(options) {
    const config = { timeoutMs: 5000, retries: 0, ...options };
    return {
      module: HttpClientModule,
      providers: [{ provide: "HTTP_OPTIONS", useValue: config }, "HttpClient"],
      exports: ["HttpClient"],
    };
  }
}

const payments = HttpClientModule.register({ baseUrl: "https://payments.internal", retries: 2 });
const shipping = HttpClientModule.register({ baseUrl: "https://shipping.internal" });

console.log(payments.module === shipping.module);          // same class
console.log(payments === shipping);                        // different module instances
console.log(payments.providers[0].useValue);
console.log(shipping.providers[0].useValue.timeoutMs);`,
      expectedOutput: `true
false
{ timeoutMs: 5000, retries: 2, baseUrl: 'https://payments.internal' }
5000`,
      explanation: "`register()` returns a plain `DynamicModule` object. Both calls reference the same class, but they are different objects with different option providers, so Nest creates two separate module instances, each with its own `HttpClient`. That is exactly the semantics of `register` (per-consumer configuration) versus `forRoot` (configure once).",
    },
    {
      id: "for-root-async",
      title: "forRootAsync with ConfigService",
      level: "advanced",
      language: "typescript",
      filename: "src/app.module.ts",
      code: `import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { BullModule } from "@nestjs/bullmq";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>("JWT_SECRET"),
        signOptions: { expiresIn: "15m" },
      }),
    }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: { host: config.get("REDIS_HOST", "localhost"), port: config.get<number>("REDIS_PORT", 6379) },
      }),
    }),
  ],
})
export class AppModule {}`,
      explanation: "The async variants register a **factory provider** that Nest calls after `ConfigService` exists, so options can depend on validated environment variables. Synchronous `forRoot({ secret: process.env.JWT_SECRET })` runs at import time, before config is loaded and validated, which is a frequent source of `undefined` secrets.",
    },
    {
      id: "core-module",
      title: "Real-world: a CoreModule that re-exports infrastructure",
      level: "real-world",
      language: "typescript",
      filename: "src/core/core.module.ts",
      code: `@Global()
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    PrismaModule,
    LoggerModule.forRoot({ json: process.env.NODE_ENV === "production" }),
    CacheModule.registerAsync({ inject: [ConfigService], useFactory: cacheOptionsFactory }),
  ],
  exports: [PrismaModule, LoggerModule, CacheModule], // re-export imported modules
})
export class CoreModule {}

// app.module.ts
@Module({ imports: [CoreModule, AuthModule, OrdersModule, ProductsModule] })
export class AppModule {}`,
      explanation: "Re-exporting modules (not just providers) forwards all of their exports. A single global `CoreModule` imported once in `AppModule` centralises infrastructure, while feature modules still import each other explicitly. Keep it small: only things nearly every module needs.",
    },
  ],

  internals: `### How module tokens work

The \`NestContainer\` stores modules in a map keyed by a **module token**. For a static module the token derives from the class. For a dynamic module it must distinguish \`register({a})\` from \`register({b})\`: before Nest 11 the token was a **hash of the serialised dynamic metadata** (slow for large configs and fragile for non-serialisable values); **since Nest 11** the default \`ModuleOpaqueKeyFactory\` uses the **object reference**, so the same \`DynamicModule\` object always maps to the same module, and two separate calls create two modules. Store the result in a constant if you need to import the identical dynamic module in several places.

### Distance and resolution

Each module records its **distance** from the root module; Nest uses it to order lifecycle hooks (modules closer to leaves initialise first) and to pick providers when the same token is exported from several places. Global modules are linked to every module after scanning (\`bindGlobalScope\`), which is why they need no import.

### Re-exports

\`exports\` can contain providers *or* modules. When a module is exported, Nest adds all of that module's exports to the exporting module's public set, recursively. This is how \`CoreModule\` above forwards \`PrismaService\` without listing it.`,

  mistakes: [
    {
      title: "Re-declaring an imported provider in `providers`",
      explanation: "Adding `UsersService` to `OrdersModule.providers` creates a second instance inside `OrdersModule`, with its own dependencies (which must now also be resolvable there). Import the module that exports it instead.",
      wrong: { language: "typescript", code: `@Module({ providers: [OrdersService, UsersService] }) // second UsersService!
export class OrdersModule {}` },
      right: { language: "typescript", code: `@Module({ imports: [UsersModule], providers: [OrdersService] })
export class OrdersModule {}` },
    },
    {
      title: "Expecting transitive access to an imported module's imports",
      explanation: "If `UsersModule` imports `PrismaModule` but does not export it, `OrdersModule` importing `UsersModule` cannot inject `PrismaService`. Import `PrismaModule` directly, re-export it, or make it global.",
    },
    {
      title: "Reading process.env in synchronous forRoot",
      explanation: "Arguments to `forRoot()` are evaluated when the decorator runs (at import time), before `ConfigModule` loads `.env` and validates it. Use `forRootAsync` with `inject: [ConfigService]`.",
      wrong: { language: "typescript", code: `JwtModule.register({ secret: process.env.JWT_SECRET }) // may be undefined` },
      right: { language: "typescript", code: `JwtModule.registerAsync({ inject: [ConfigService], useFactory: (c: ConfigService) => ({ secret: c.getOrThrow("JWT_SECRET") }) })` },
    },
    {
      title: "Making feature modules global",
      explanation: "`@Global()` on `UsersModule` lets any module inject `UsersService` without declaring it, hiding the dependency graph and inviting cycles. Reserve global scope for infrastructure.",
    },
  ],

  bestPractices: [
    "Export only a module's public services; keep repositories and helpers private.",
    "Use `@Global()` sparingly, for infrastructure (config, database, logger), registered once in the root module.",
    "Prefer `forRootAsync`/`registerAsync` with `ConfigService` for anything reading secrets or environment variables.",
    "Use `ConfigurableModuleBuilder` for your own configurable modules instead of hand-writing option tokens.",
    "Break module cycles by extracting shared logic or using events; use `forwardRef` only as a last resort.",
  ],

  interview: [
    {
      question: "What is the difference between `forRoot` and `register` in dynamic modules?",
      answer: "They are naming conventions. `forRoot` configures a module once for the whole application (a shared connection or client) and is often global. `register` creates a module configured specifically for the importing module, so different importers can get differently configured instances. `forFeature` adds per-module pieces on top of a `forRoot` configuration, such as repositories or queues.",
      level: "intermediate",
    },
    {
      question: "If module A imports module B, and B imports C, can A inject C's providers?",
      answer: "Only if B re-exports C (or the specific providers), or C is global. Imports are not transitive: A sees B's exports only. This keeps each module's public surface explicit.",
      level: "beginner",
    },
    {
      question: "How do circular dependencies arise in Nest and how do you fix them?",
      answer: "At module level, two modules import each other; at provider level, two services inject each other. Because of ES module evaluation order one side receives `undefined`. `forwardRef(() => X)` defers resolution on both sides. The better fix is architectural: move the shared logic to a third provider/module, or invert one dependency with events.",
      level: "intermediate",
    },
    {
      question: "What changed about dynamic module identity in NestJS 11?",
      answer: "Earlier versions computed a module token by hashing the dynamic module's metadata, which was slow for large configs. Nest 11 uses object references by default, so each distinct `DynamicModule` object is a distinct module; to share one configured instance across several imports, reuse the same object (e.g. assign it to a constant).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "can-inject",
      title: "Implement module visibility rules",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `canInject(modules, moduleName, token)` returning `true` if a provider in `moduleName` can inject `token`. Each module is `{ providers: [], imports: [], exports: [], global?: boolean }`. A module can see: its own providers; the exports of modules it imports; and the exports of global modules. `exports` may contain provider tokens **or names of imported modules** (a re-export), in which case all of that module's exports are forwarded (recursively).",
      requirements: ["Own providers are visible", "Imported modules' exports are visible; imports are not transitive", "Re-exported modules forward their exports", "Global modules' exports are visible everywhere"],
      input: `canInject({ A: { providers: [], imports: ["B"], exports: [] }, B: { providers: ["X"], imports: [], exports: ["X"] } }, "A", "X")`,
      expectedOutput: "true",
      starter: `function canInject(modules, moduleName, token) {
  const mod = modules[moduleName];
  return mod.providers.includes(token);
}
`,
      hints: [
        "Write a helper `publicTokens(name)` that returns the set of tokens a module exports.",
        "For each entry in `exports`: if it is the name of a module in `modules`, add `publicTokens(thatModule)`; otherwise add the token itself.",
        "Visibility = own providers ∪ publicTokens(each import) ∪ publicTokens(each global module).",
      ],
      tests: [
        { description: "exported provider of an imported module", call: `canInject({ A: { providers: [], imports: ["B"], exports: [] }, B: { providers: ["X"], imports: [], exports: ["X"] } }, "A", "X")`, expected: true },
        { description: "non-exported provider is private", call: `canInject({ A: { providers: [], imports: ["B"], exports: [] }, B: { providers: ["X", "Y"], imports: [], exports: ["X"] } }, "A", "Y")`, expected: false },
        { description: "imports are not transitive", call: `canInject({ A: { providers: [], imports: ["B"], exports: [] }, B: { providers: [], imports: ["C"], exports: [] }, C: { providers: ["Z"], imports: [], exports: ["Z"] } }, "A", "Z")`, expected: false },
        { description: "re-exported module forwards its exports", call: `canInject({ A: { providers: [], imports: ["B"], exports: [] }, B: { providers: [], imports: ["C"], exports: ["C"] }, C: { providers: ["Z"], imports: [], exports: ["Z"] } }, "A", "Z")`, expected: true },
        { description: "global module exports are visible", call: `canInject({ A: { providers: [], imports: [], exports: [] }, G: { global: true, providers: ["Config"], imports: [], exports: ["Config"] } }, "A", "Config")`, expected: true, hidden: true },
        { description: "own provider", call: `canInject({ A: { providers: ["Own"], imports: [], exports: [] } }, "A", "Own")`, expected: true, hidden: true },
      ],
      solution: `function canInject(modules, moduleName, token) {
  function publicTokens(name) {
    const result = new Set();
    for (const entry of modules[name].exports) {
      if (entry in modules) publicTokens(entry).forEach((t) => result.add(t));
      else result.add(entry);
    }
    return result;
  }
  const mod = modules[moduleName];
  if (mod.providers.includes(token)) return true;
  for (const imp of mod.imports) if (publicTokens(imp).has(token)) return true;
  for (const [name, m] of Object.entries(modules)) {
    if (m.global && publicTokens(name).has(token)) return true;
  }
  return false;
}`,
      explanation: "This mirrors Nest's injector lookup: own providers, then exported providers of imported modules (with module re-exports expanded), then global modules. Imports are deliberately not transitive, which is why the third test fails until `B` re-exports `C`.",
    },
    {
      kind: "code",
      id: "configurable-module",
      title: "Build a forRoot / register dynamic module factory",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `createConfigurableModule(moduleName, defaults)` that returns an object with two methods. `forRoot(options)` returns `{ module: moduleName, global: true, providers: [{ provide: moduleName + \"_OPTIONS\", useValue: merged }] }` where `merged` is `defaults` overridden by `options`. `register(options)` returns the same shape but with `global: false`. Neither method may mutate `defaults`.",
      requirements: ["Merge defaults with options (options win)", "`forRoot` is global, `register` is not", "Options token is `<moduleName>_OPTIONS`", "Do not mutate defaults"],
      input: `createConfigurableModule("Mailer", { from: "noreply@shop.test", retries: 1 }).register({ retries: 3 })`,
      expectedOutput: `{ module: "Mailer", global: false, providers: [{ provide: "Mailer_OPTIONS", useValue: { from: "noreply@shop.test", retries: 3 } }] }`,
      starter: `function createConfigurableModule(moduleName, defaults) {
  return {
    forRoot(options) {
      return { module: moduleName, global: true, providers: [] };
    },
    register(options) {
      return { module: moduleName, global: true, providers: [] };
    },
  };
}
`,
      hints: [
        "Spread both objects: `{ ...defaults, ...options }` creates a new object.",
        "Share one internal `build(options, global)` helper between both methods.",
      ],
      tests: [
        { description: "register merges options and is not global", call: `createConfigurableModule("Mailer", { from: "noreply@shop.test", retries: 1 }).register({ retries: 3 })`, expected: { module: "Mailer", global: false, providers: [{ provide: "Mailer_OPTIONS", useValue: { from: "noreply@shop.test", retries: 3 } }] } },
        { description: "forRoot is global", call: `createConfigurableModule("Storage", { region: "eu-west-1" }).forRoot({ bucket: "files" }).global`, expected: true },
        { description: "defaults are not mutated", call: `(() => { const d = { a: 1 }; const m = createConfigurableModule("X", d); m.forRoot({ a: 2 }); return d; })()`, expected: { a: 1 }, hidden: true },
        { description: "missing options keep defaults", call: `createConfigurableModule("Cache", { ttl: 60000 }).forRoot({}).providers[0].useValue`, expected: { ttl: 60000 } },
      ],
      solution: `function createConfigurableModule(moduleName, defaults) {
  const build = (options, global) => ({
    module: moduleName,
    global,
    providers: [{ provide: moduleName + "_OPTIONS", useValue: { ...defaults, ...options } }],
  });
  return {
    forRoot: (options) => build(options, true),
    register: (options) => build(options, false),
  };
}`,
      explanation: "This is the essence of `ConfigurableModuleBuilder`: a value provider under an options token, created per call, with a flag controlling global registration. Services in the module inject the options with `@Inject(MODULE_OPTIONS_TOKEN)`.",
    },
  ],

  quiz: [
    {
      id: "q-exports",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "`OrdersModule` imports `UsersModule`, but injecting `UsersService` into `OrdersService` fails at startup. What is the most likely cause?",
      options: ["`UsersService` is not listed in `UsersModule.exports`", "`OrdersModule` is not global", "`UsersService` is not `async`", "Controllers cannot inject services"],
      answer: 0,
      explanation: "Providers are private to their module until exported.",
    },
    {
      id: "q-global",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A `@Global()` module must still be imported once (typically in the root module) for its providers to be registered.",
      answer: true,
      explanation: "Global only removes the need to import it *everywhere*; it must be part of the module graph once.",
    },
    {
      id: "q-register-semantics",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Two feature modules each import `HttpClientModule.register({ baseUrl })` with different URLs. How many `HttpClient` instances exist?",
      options: ["One shared instance", "Two, one per dynamic module", "Zero until the first request", "It throws a duplicate module error"],
      answer: 1,
      explanation: "Each `register()` call returns a distinct dynamic module object, so Nest creates a separate module instance with its own providers.",
    },
    {
      id: "q-forwardref",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete: `imports: [_____(() => UsersModule)]` to break a circular module import.",
      accepted: ["forwardRef"],
      explanation: "`forwardRef` defers evaluation of the reference until both modules are defined.",
    },
  ],

  recap: [
    "`@Module()` declares providers, controllers, imports and exports; providers are private unless exported.",
    "Imports are not transitive; re-export modules or use global modules for shared infrastructure.",
    "Dynamic modules are `DynamicModule` objects returned by `forRoot`/`register`/`forFeature`.",
    "Use async variants with `ConfigService` for options that depend on configuration.",
    "Since Nest 11, dynamic modules are identified by object reference.",
  ],

  flashcards: [
    { id: "fc-module-props", kind: "syntax", front: "Four properties of `@Module()`?", back: "`providers`, `controllers`, `imports`, `exports`." },
    { id: "fc-dynamic", kind: "definition", front: "What is a dynamic module?", back: "An object `{ module, providers, exports, imports, global }` returned by a static method such as `forRoot(options)`." },
    { id: "fc-transitive", kind: "concept", front: "Are module imports transitive?", back: "No. A module sees only the exports of modules it imports directly (plus global modules)." },
    { id: "fc-global-smell", kind: "mistake", front: "Why not make feature modules global?", back: "It hides dependencies and encourages coupling; reserve it for infrastructure." },
  ],

  references: [
    { label: "NestJS: Modules", url: "https://docs.nestjs.com/modules" },
    { label: "NestJS: Dynamic modules", url: "https://docs.nestjs.com/fundamentals/dynamic-modules" },
    { label: "NestJS: Circular dependency", url: "https://docs.nestjs.com/fundamentals/circular-dependency" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Providers, services and dependency injection                     */
/* -------------------------------------------------------------------------- */

const providersDi: Lesson = {
  slug: "providers-dependency-injection",
  title: "Providers, Services and Dependency Injection",
  level: "intermediate",
  minutes: 40,
  summary: "Learn how Nest's IoC container resolves injection tokens and how to register class, value, factory and alias providers.",
  objectives: [
    "Explain dependency injection and the role of the IoC container",
    "Write services and inject them by class",
    "Register custom providers with `useClass`, `useValue`, `useFactory` and `useExisting`",
    "Inject non-class tokens with `@Inject()` and optional dependencies with `@Optional()`",
    "Swap implementations behind an interface for testing and multi-environment setups",
  ],
  keyConcepts: ["Dependency injection", "IoC container", "Injection token", "useClass", "useValue", "useFactory", "useExisting", "@Inject", "@Optional"],

  what: `A **provider** is anything Nest's container can create and inject: a class marked \`@Injectable()\`, a constant value, the result of a factory function, or an alias of another provider. A **service** is simply the most common kind of provider: a class that holds business logic.

**Dependency injection (DI)** means a class *declares* what it needs (in its constructor) and something else, the **IoC container**, supplies it. Every provider is registered under an **injection token**:

- a **class** (\`OrdersService\`), which is also the default;
- a **string** (\`'PAYMENT_GATEWAY'\`);
- a **symbol** (\`Symbol('CLOCK')\`), which avoids name collisions.`,

  why: `Without DI, a service creates its own dependencies:

\`\`\`ts
class OrdersService { private repo = new PrismaOrdersRepository(new PrismaClient()); }
\`\`\`

That hard-wires the implementation: tests must hit a real database, you cannot share one client across services, and switching to a different payment provider means editing every consumer. With DI, \`OrdersService\` asks for an \`OrdersRepository\` and a \`PaymentGateway\`; the module decides which implementation fulfils them. Tests replace them with fakes in one line (\`overrideProvider\`), and environments can wire different implementations (Stripe in production, a stub in development).`,

  how: `Registration and injection are two halves of one mapping:

1. **Registration**: \`providers: [OrdersService]\` is shorthand for \`{ provide: OrdersService, useClass: OrdersService }\`. The token on the left, the recipe on the right.
2. **Injection**: in a constructor, \`constructor(private orders: OrdersService)\` makes TypeScript emit \`design:paramtypes = [OrdersService]\`; Nest treats that class as the token. For string/symbol tokens there is no type to emit, so you write \`@Inject(TOKEN)\`.
3. **Resolution**: the injector finds the provider for each token in the module's scope, creates it (resolving *its* dependencies first), caches it (singleton by default) and passes it to the constructor.

The recipe types:

| Recipe | Creates |
|---|---|
| \`useClass: X\` | \`new X(...deps)\` |
| \`useValue: v\` | exactly \`v\` (no instantiation) |
| \`useFactory: (a, b) => ..., inject: [A, B]\` | the factory's return value; may be \`async\` |
| \`useExisting: OtherToken\` | an alias: the same instance as \`OtherToken\` |`,

  subtopics: [
    {
      title: "Services and @Injectable()",
      body: `\`@Injectable()\` marks a class as managed by the container and (with \`emitDecoratorMetadata\`) causes its constructor parameter types to be recorded. Technically the decorator is needed on any class whose *constructor has dependencies*; adding it to every service is the convention. Keep services focused on one responsibility; a 2,000-line \`OrdersService\` usually hides a pricing service, an inventory service and a notification service.`,
      code: {
        language: "typescript",
        filename: "src/orders/pricing.service.ts",
        code: `@Injectable()
export class PricingService {
  constructor(private readonly taxRates: TaxRatesRepository) {}

  async totalCents(items: { unitPriceCents: number; quantity: number }[], country: string) {
    const subtotal = items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
    const rate = await this.taxRates.rateFor(country);
    return Math.round(subtotal * (1 + rate));
  }
}`,
      },
    },
    {
      title: "Custom providers: useValue, useClass, useFactory, useExisting",
      body: `- **useValue** for constants, configuration objects and test doubles.
- **useClass** to choose an implementation dynamically: \`{ provide: PaymentGateway, useClass: isProd ? StripeGateway : FakeGateway }\`.
- **useFactory** when creation needs logic or async work (connecting a client, reading config). \`inject\` lists the factory's dependencies in parameter order; wrap optional ones as \`{ token: X, optional: true }\`.
- **useExisting** to expose one instance under two tokens, e.g. a \`LoggerService\` also available as \`'APP_LOGGER'\`.`,
      code: {
        language: "typescript",
        filename: "src/payments/payments.module.ts",
        code: `export const CLOCK = Symbol("CLOCK");
export const REDIS = Symbol("REDIS");

@Module({
  providers: [
    { provide: CLOCK, useValue: { now: () => new Date() } },
    { provide: PaymentGateway, useClass: process.env.NODE_ENV === "production" ? StripeGateway : FakeGateway },
    {
      provide: REDIS,
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => {
        const client = new Redis(config.getOrThrow("REDIS_URL"));
        await client.ping();            // async factories delay bootstrap until resolved
        return client;
      },
    },
    { provide: "PAYMENTS", useExisting: PaymentGateway }, // alias, same instance
  ],
  exports: [PaymentGateway, CLOCK, REDIS],
})
export class PaymentsModule {}`,
      },
    },
    {
      title: "Injecting by interface: abstract classes and tokens",
      body: `TypeScript interfaces disappear at runtime, so \`constructor(repo: OrdersRepository)\` cannot work if \`OrdersRepository\` is an \`interface\`: there is nothing to emit. Two idiomatic fixes:

1. Use an **abstract class** as the contract and token: \`{ provide: OrdersRepository, useClass: PrismaOrdersRepository }\`. Consumers inject the abstract class with no \`@Inject\` needed.
2. Keep the interface and pair it with a **symbol token**: \`@Inject(ORDERS_REPOSITORY) repo: OrdersRepository\`.`,
      code: {
        language: "typescript",
        code: `export abstract class OrdersRepository {
  abstract findById(id: string): Promise<Order | null>;
  abstract save(order: Order): Promise<void>;
}

@Injectable()
export class PrismaOrdersRepository extends OrdersRepository { /* ... */ }

// module: { provide: OrdersRepository, useClass: PrismaOrdersRepository }
@Injectable()
export class OrdersService {
  constructor(private readonly orders: OrdersRepository) {} // no @Inject needed
}`,
      },
    },
    {
      title: "Optional dependencies and property injection",
      body: `\`@Optional()\` tells the injector to pass \`undefined\` instead of failing when a token is not registered, which is useful for library code with optional collaborators (e.g. an optional metrics client). Property injection (\`@Inject(TOKEN) private readonly x\` on a field) exists for class hierarchies where passing everything through \`super()\` is awkward, but constructor injection is preferred because dependencies are explicit and the object is fully initialised when constructed.`,
      code: {
        language: "typescript",
        code: `@Injectable()
export class CheckoutService {
  constructor(
    private readonly orders: OrdersService,
    @Optional() @Inject(METRICS) private readonly metrics?: MetricsClient,
  ) {}

  async checkout(cartId: string) {
    this.metrics?.increment("checkout.started");
    return this.orders.placeFromCart(cartId);
  }
}`,
      },
    },
  ],

  syntax: {
    body: "All provider recipes side by side.",
    code: {
      language: "typescript",
      code: `providers: [
  OrdersService,                                            // class shorthand
  { provide: OrdersRepository, useClass: PrismaOrdersRepository },
  { provide: "APP_NAME", useValue: "shop-api" },
  { provide: CLOCK, useFactory: () => ({ now: () => new Date() }) },
  { provide: REDIS, useFactory: (c: ConfigService) => new Redis(c.getOrThrow("REDIS_URL")), inject: [ConfigService] },
  { provide: "ORDERS_ALIAS", useExisting: OrdersService },
]

constructor(
  private readonly orders: OrdersService,                  // by class
  @Inject("APP_NAME") private readonly appName: string,    // by string token
  @Inject(CLOCK) private readonly clock: Clock,            // by symbol token
) {}`,
    },
  },

  examples: [
    {
      id: "manual-vs-di",
      title: "Hard-wired dependencies vs injected dependencies",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `class EmailSender { send(to, text) { return "smtp -> " + to + ": " + text; } }
class FakeSender { constructor() { this.sent = []; } send(to, text) { this.sent.push(to); return "fake"; } }

// Hard-wired: impossible to test without sending real email
class HardWiredSignup {
  constructor() { this.sender = new EmailSender(); }
  register(email) { return this.sender.send(email, "Welcome!"); }
}

// Injected: the caller (the container) chooses the implementation
class SignupService {
  constructor(sender) { this.sender = sender; }
  register(email) { return this.sender.send(email, "Welcome!"); }
}

console.log(new HardWiredSignup().register("ada@example.com"));
const fake = new FakeSender();
const service = new SignupService(fake);
service.register("ada@example.com");
console.log(fake.sent);`,
      expectedOutput: `smtp -> ada@example.com: Welcome!
[ 'ada@example.com' ]`,
      explanation: "The only difference is *who* creates the sender. With injection, a test passes a fake and asserts on what was sent; production wiring passes the real sender. Nest's container automates the `new SignupService(sender)` call for every class in the graph.",
    },
    {
      id: "token-container",
      title: "A container supporting all four provider recipes",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class Container {
  constructor(providers) {
    this.providers = new Map();
    this.instances = new Map();
    for (const p of providers) {
      const def = typeof p === "function" ? { provide: p, useClass: p } : p;
      this.providers.set(def.provide, def);
    }
  }
  get(token) {
    if (this.instances.has(token)) return this.instances.get(token);
    const def = this.providers.get(token);
    if (!def) throw new Error("No provider for " + String(token.name ?? token));
    let value;
    if ("useValue" in def) value = def.useValue;
    else if (def.useFactory) value = def.useFactory(...(def.inject ?? []).map((t) => this.get(t)));
    else if (def.useExisting) value = this.get(def.useExisting);
    else value = new def.useClass(...(def.useClass.inject ?? []).map((t) => this.get(t)));
    this.instances.set(token, value);
    return value;
  }
}

const CONFIG = Symbol("CONFIG");
class Db { constructor(config) { this.url = config.dbUrl; } }
Db.inject = [CONFIG];
class UsersService { constructor(db) { this.db = db; } }
UsersService.inject = [Db];

const c = new Container([
  { provide: CONFIG, useValue: { dbUrl: "postgres://db/shop" } },
  { provide: Db, useFactory: (config) => new Db(config), inject: [CONFIG] },
  UsersService,
  { provide: "USERS", useExisting: UsersService },
]);

console.log(c.get(UsersService).db.url);
console.log(c.get("USERS") === c.get(UsersService));
try { c.get("MISSING"); } catch (e) { console.log(e.message); }`,
      expectedOutput: `postgres://db/shop
true
No provider for MISSING`,
      explanation: "Each recipe is a different way to produce the value for a token, and every result is cached, so `useExisting` returns the very same instance. Nest's real injector adds module scoping, async factories, scopes and cycle detection, but this is the core algorithm.",
    },
    {
      id: "env-specific-wiring",
      title: "Environment-specific implementations",
      level: "advanced",
      language: "typescript",
      filename: "src/notifications/notifications.module.ts",
      code: `export abstract class SmsSender {
  abstract send(to: string, body: string): Promise<void>;
}

@Injectable()
class TwilioSmsSender extends SmsSender {
  constructor(private readonly config: ConfigService) { super(); }
  async send(to: string, body: string) { /* call Twilio API */ }
}

@Injectable()
class LogSmsSender extends SmsSender {
  private readonly logger = new Logger("SMS");
  async send(to: string, body: string) { this.logger.log(\`to=\${to} body=\${body}\`); }
}

@Module({
  providers: [
    {
      provide: SmsSender,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        config.get("SMS_DRIVER") === "twilio" ? new TwilioSmsSender(config) : new LogSmsSender(),
    },
  ],
  exports: [SmsSender],
})
export class NotificationsModule {}`,
      explanation: "Consumers inject `SmsSender` and never know which driver is active. A factory gives full control but you must construct the class yourself (its dependencies come from `inject`). With `useClass` instead, Nest would construct the chosen class and resolve its dependencies automatically.",
    },
    {
      id: "real-world-clock",
      title: "Real-world: injecting a clock to make time testable",
      level: "real-world",
      language: "typescript",
      filename: "src/orders/order-expiry.service.ts",
      code: `export const CLOCK = Symbol("CLOCK");
export interface Clock { now(): Date }

@Injectable()
export class OrderExpiryService {
  constructor(
    private readonly orders: OrdersRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async expireUnpaid(maxAgeMinutes = 30) {
    const cutoff = new Date(this.clock.now().getTime() - maxAgeMinutes * 60_000);
    return this.orders.cancelPendingOlderThan(cutoff);
  }
}

// production module:  { provide: CLOCK, useValue: { now: () => new Date() } }
// unit test:
const module = await Test.createTestingModule({
  providers: [
    OrderExpiryService,
    { provide: OrdersRepository, useValue: { cancelPendingOlderThan: jest.fn().mockResolvedValue(3) } },
    { provide: CLOCK, useValue: { now: () => new Date("2025-01-01T12:00:00Z") } },
  ],
}).compile();`,
      explanation: "Time, randomness, IDs and HTTP clients are hidden dependencies. Injecting them under a token turns non-deterministic code into code you can test with fixed inputs. The symbol token plus interface pattern keeps the contract explicit.",
    },
  ],

  internals: `### Resolution algorithm

For each provider, Nest keeps an \`InstanceWrapper\` with its token, recipe (\`metatype\`, \`inject\`, \`useValue\`…), scope and an \`isResolved\` flag. \`Injector.loadInstance\`:

1. Reads constructor dependencies: the \`inject\` array for factories, otherwise \`design:paramtypes\` merged with \`@Inject()\` overrides stored under \`self:paramtypes\`.
2. For each dependency calls \`resolveComponentInstance\`, which looks up the token in the host module, then in imported modules' exports (\`lookupComponentInImports\`), then in global modules.
3. Awaits all dependencies (factories may be async, so the whole resolution is promise-based) and then instantiates: \`new metatype(...deps)\` for classes or \`await factory(...deps)\`.
4. Marks the wrapper resolved and caches the instance (for default scope).

Property-injected dependencies (\`@Inject()\` on fields) are resolved the same way and assigned after construction.

### Why \`useExisting\` is not a copy

\`useExisting\` is implemented as a factory \`(instance) => instance\` that injects the target token, so both tokens resolve to the identical object. Use it to expose a provider under a legacy name during a refactor.

### Cycles

While resolving, an unresolved wrapper that is requested again signals a cycle. Unless one side was declared with \`forwardRef\`, Nest throws an error listing the dependency chain.`,

  mistakes: [
    {
      title: "Injecting an interface type",
      explanation: "Interfaces have no runtime representation, so TypeScript emits `Object` as the parameter type and Nest cannot resolve it. Use an abstract class or a token with `@Inject()`.",
      wrong: { language: "typescript", code: `constructor(private readonly repo: IOrdersRepository) {} // resolves to Object` },
      right: { language: "typescript", code: `constructor(@Inject(ORDERS_REPOSITORY) private readonly repo: IOrdersRepository) {}` },
    },
    {
      title: "Forgetting `inject` order in factory providers",
      explanation: "Factory parameters are matched to `inject` by position, not by type. Swapping the order silently passes the wrong object.",
      wrong: { language: "typescript", code: `{ provide: REDIS, inject: [Logger, ConfigService], useFactory: (config: ConfigService, logger: Logger) => ... }` },
      right: { language: "typescript", code: `{ provide: REDIS, inject: [ConfigService, Logger], useFactory: (config: ConfigService, logger: Logger) => ... }` },
    },
    {
      title: "Instantiating services manually inside other services",
      explanation: "`new UsersService(new PrismaService())` creates a second, unmanaged instance that misses lifecycle hooks (no `onModuleInit` connect), opens extra DB connections and cannot be overridden in tests.",
    },
    {
      title: "Using string tokens that collide",
      explanation: "Two libraries both providing `'CONFIG'` overwrite each other in the same module. Prefer exported `Symbol` constants (or classes) as tokens.",
    },
  ],

  bestPractices: [
    "Inject by class wherever possible; use symbol tokens for values, clients and interface-based contracts.",
    "Export token constants from the module that owns them, never re-type string literals.",
    "Use async `useFactory` for clients that must connect before the app starts, so failures happen at boot.",
    "Inject clocks, ID generators and external clients to keep business logic deterministic and testable.",
    "Prefer constructor injection; use property injection only in inheritance scenarios.",
    "Keep each service small with a single responsibility; split before it reaches thousands of lines.",
  ],

  interview: [
    {
      question: "What is an injection token and why would you use a Symbol instead of a string?",
      answer: "A token is the key under which a provider is registered and requested. Classes are tokens by default. Strings and symbols are used for values, factories and interface contracts. Symbols are unique, so two modules cannot accidentally collide on `'CONFIG'`, and importing the exported symbol constant gives refactoring safety.",
      level: "intermediate",
    },
    {
      question: "Compare useClass, useValue, useFactory and useExisting.",
      answer: "`useClass` instantiates a class (resolving its dependencies), useful for choosing an implementation. `useValue` registers an existing value as-is, ideal for constants and mocks. `useFactory` calls a (possibly async) function with dependencies listed in `inject`, for conditional or async creation. `useExisting` aliases another token so both resolve to the same instance.",
      level: "intermediate",
    },
    {
      question: "How does dependency injection improve testability?",
      answer: "Classes depend on abstractions supplied from outside, so tests can supply fakes (via `Test.createTestingModule` providers or `overrideProvider`) instead of real databases, queues or clocks. Tests become fast and deterministic, and each unit can be tested in isolation.",
      level: "beginner",
    },
    {
      question: "Why can't Nest inject a TypeScript interface, and what are the alternatives?",
      answer: "Interfaces are erased at compile time, so `design:paramtypes` contains `Object`. Alternatives: an abstract class used as both contract and token, or an interface paired with a symbol token and `@Inject(TOKEN)`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "mini-injector",
      title: "Build an injector with custom providers",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createInjector(providers)` returning `{ get(token) }`. Providers are either a class (with an optional static `inject` array of tokens) or an object `{ provide, useValue | useClass | useFactory (+ inject) | useExisting }`. Instances are singletons (created once, cached). `get` of an unknown token throws `Error(\"No provider for \" + name)` where `name` is the class's `name` for class tokens and the token itself for strings. An object provider may also have `optional: true` entries in `inject` written as `{ token, optional: true }`: if that token is missing, pass `undefined` instead of throwing.",
      requirements: ["Support useValue, useClass, useFactory with inject, useExisting", "Singletons: same instance on repeated get", "Throw `No provider for X` for unknown tokens", "Optional inject entries resolve to undefined"],
      input: `createInjector([{ provide: "A", useValue: 1 }, { provide: "B", useFactory: (a) => a + 1, inject: ["A"] }]).get("B")`,
      expectedOutput: "2",
      starter: `function createInjector(providers) {
  return {
    get(token) {
      const p = providers.find((x) => x.provide === token);
      return p ? p.useValue : undefined;
    },
  };
}
`,
      hints: [
        "Normalise class providers into `{ provide: C, useClass: C }` and store them in a `Map` by token.",
        "Write `resolveDep(dep)`: if `dep` is an object with `optional`, return `undefined` when `dep.token` has no provider, else `get(dep.token)`.",
        "Cache in a second `Map`; for `useClass`, read dependencies from the class's static `inject` property.",
      ],
      tests: [
        { description: "factory with injected value", call: `createInjector([{ provide: "A", useValue: 1 }, { provide: "B", useFactory: (a) => a + 1, inject: ["A"] }]).get("B")`, expected: 2 },
        { description: "class with static inject is a singleton", call: `(() => { class Db {} class Repo { constructor(db) { this.db = db; } } Repo.inject = [Db]; const i = createInjector([Db, Repo]); return [i.get(Repo) === i.get(Repo), i.get(Repo).db === i.get(Db)]; })()`, expected: [true, true] },
        { description: "useExisting aliases the same instance", call: `(() => { class S {} const i = createInjector([S, { provide: "ALIAS", useExisting: S }]); return i.get("ALIAS") === i.get(S); })()`, expected: true },
        { description: "unknown token throws", call: `(() => { class Missing {} try { createInjector([]).get(Missing); return "no error"; } catch (e) { return e.message; } })()`, expected: "No provider for Missing" },
        { description: "optional dependency resolves to undefined", call: `createInjector([{ provide: "S", useFactory: (m) => m === undefined ? "no metrics" : "metrics", inject: [{ token: "METRICS", optional: true }] }]).get("S")`, expected: "no metrics", hidden: true },
        { description: "useClass with a different implementation", call: `(() => { class Real { name() { return "real"; } } class Fake { name() { return "fake"; } } return createInjector([{ provide: Real, useClass: Fake }]).get(Real).name(); })()`, expected: "fake", hidden: true },
      ],
      solution: `function createInjector(providers) {
  const defs = new Map();
  const cache = new Map();
  for (const p of providers) {
    const def = typeof p === "function" ? { provide: p, useClass: p } : p;
    defs.set(def.provide, def);
  }
  const nameOf = (token) => (typeof token === "function" ? token.name : String(token));
  function resolveDep(dep) {
    if (dep && typeof dep === "object" && "token" in dep) {
      if (!defs.has(dep.token) && dep.optional) return undefined;
      return get(dep.token);
    }
    return get(dep);
  }
  function get(token) {
    if (cache.has(token)) return cache.get(token);
    const def = defs.get(token);
    if (!def) throw new Error("No provider for " + nameOf(token));
    let value;
    if ("useValue" in def) value = def.useValue;
    else if (def.useFactory) value = def.useFactory(...(def.inject ?? []).map(resolveDep));
    else if (def.useExisting) value = get(def.useExisting);
    else value = new def.useClass(...(def.useClass.inject ?? []).map(resolveDep));
    cache.set(token, value);
    return value;
  }
  return { get };
}`,
      explanation: "The injector is a map from token to recipe plus a cache of produced values. `useExisting` delegates to the target token and therefore shares its cached instance. Optional dependencies mirror `@Optional()` / `{ token, optional: true }` in Nest factory providers.",
    },
    {
      kind: "code",
      id: "detect-cycle-chain",
      title: "Report a dependency cycle like Nest does",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `resolveAll(deps)` where `deps` maps a provider name to the names it injects. Resolve every provider (key order, dependencies in listed order) and return the creation order. If a cycle is found, throw an `Error` whose message is `Circular dependency: A -> B -> A` (the chain from the first repeated provider back to itself). Unknown dependencies throw `Missing provider: X`.",
      requirements: ["Return creation order when acyclic", "Detect cycles and report the chain", "Report missing providers"],
      input: `resolveAll({ A: ["B"], B: ["A"] })`,
      expectedOutput: `Error: Circular dependency: A -> B -> A`,
      starter: `function resolveAll(deps) {
  const order = [];
  for (const name of Object.keys(deps)) order.push(name);
  return order;
}
`,
      hints: [
        "Keep a `resolving` stack (array) and a `resolved` set.",
        "When you enter a name that is already on the stack, slice the stack from its index and append the name to get the chain.",
        "Check `name in deps` before anything else to report missing providers.",
      ],
      tests: [
        { description: "acyclic order", call: `resolveAll({ Controller: ["Service"], Service: ["Repo", "Logger"], Repo: [], Logger: [] })`, expected: ["Repo", "Logger", "Service", "Controller"] },
        { description: "two-node cycle", call: `(() => { try { resolveAll({ A: ["B"], B: ["A"] }); return "ok"; } catch (e) { return e.message; } })()`, expected: "Circular dependency: A -> B -> A" },
        { description: "missing provider", call: `(() => { try { resolveAll({ A: ["Ghost"] }); return "ok"; } catch (e) { return e.message; } })()`, expected: "Missing provider: Ghost" },
        { description: "longer cycle reached from a root", call: `(() => { try { resolveAll({ Root: ["X"], X: ["Y"], Y: ["Z"], Z: ["X"] }); return "ok"; } catch (e) { return e.message; } })()`, expected: "Circular dependency: X -> Y -> Z -> X", hidden: true },
      ],
      solution: `function resolveAll(deps) {
  const order = [];
  const resolved = new Set();
  const stack = [];
  function visit(name) {
    if (!(name in deps)) throw new Error("Missing provider: " + name);
    if (resolved.has(name)) return;
    const idx = stack.indexOf(name);
    if (idx !== -1) throw new Error("Circular dependency: " + [...stack.slice(idx), name].join(" -> "));
    stack.push(name);
    for (const dep of deps[name]) visit(dep);
    stack.pop();
    resolved.add(name);
    order.push(name);
  }
  for (const name of Object.keys(deps)) visit(name);
  return order;
}`,
      explanation: "The `resolving` stack is the current chain of constructors waiting for their arguments. Re-entering a provider already on that stack means it (indirectly) needs itself before it can be built: a cycle. Nest reports the same chain, and the fix is either `forwardRef` on both sides or restructuring so that one dependency goes away.",
    },
  ],

  quiz: [
    {
      id: "q-shorthand",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "`providers: [OrdersService]` is shorthand for which provider?",
      options: ["`{ provide: OrdersService, useValue: OrdersService }`", "`{ provide: OrdersService, useClass: OrdersService }`", "`{ provide: 'OrdersService', useExisting: OrdersService }`", "`{ provide: OrdersService, useFactory: () => OrdersService }`"],
      answer: 1,
      explanation: "The class is both the token and the class to instantiate.",
    },
    {
      id: "q-use-existing",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With `providers: [Logger, { provide: 'LOG', useExisting: Logger }]`, what does `moduleRef.get('LOG') === moduleRef.get(Logger)` evaluate to?",
      options: ["true", "false", "It throws", "undefined"],
      answer: 0,
      explanation: "`useExisting` is an alias: both tokens resolve to the same singleton instance.",
    },
    {
      id: "q-interface",
      format: "multiple",
      category: "bug",
      difficulty: "hard",
      prompt: "`constructor(private repo: IOrdersRepository)` fails to resolve. Which fixes work? (Select all that apply)",
      options: [
        "Turn `IOrdersRepository` into an abstract class and register `{ provide: OrdersRepository, useClass: PrismaOrdersRepository }`",
        "Add `@Inject(ORDERS_REPOSITORY)` and register `{ provide: ORDERS_REPOSITORY, useClass: PrismaOrdersRepository }`",
        "Add `@Optional()`",
        "Change the import to `import type`",
      ],
      answers: [0, 1],
      optionNotes: [null, null, "That only hides the error by injecting `undefined`.", "Type-only imports make the problem worse."],
      explanation: "A runtime token is required: either an abstract class or an explicit token with `@Inject()`.",
    },
    {
      id: "q-factory-async",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A `useFactory` provider may return a Promise, and Nest waits for it before instantiating providers that depend on it.",
      answer: true,
      explanation: "Async factories are awaited during bootstrap, which is how database or Redis clients can connect before the app starts listening.",
    },
  ],

  recap: [
    "Providers are registered under tokens (class, string, symbol) with a recipe.",
    "Recipes: `useClass`, `useValue`, `useFactory` (+`inject`, may be async), `useExisting` (alias).",
    "Inject by class automatically; use `@Inject(TOKEN)` for non-class tokens and `@Optional()` for optional ones.",
    "Interfaces vanish at runtime; use abstract classes or symbol tokens.",
    "DI makes code testable by letting tests supply fakes for repositories, clocks and clients.",
  ],

  flashcards: [
    { id: "fc-token", kind: "definition", front: "What is an injection token?", back: "The key a provider is registered and requested under: a class, string or symbol." },
    { id: "fc-recipes", kind: "syntax", front: "Four custom provider recipes?", back: "`useClass`, `useValue`, `useFactory` (+ `inject`), `useExisting`." },
    { id: "fc-inject", kind: "syntax", front: "Inject a symbol token?", back: "`constructor(@Inject(CLOCK) private readonly clock: Clock) {}`" },
    { id: "fc-interface", kind: "mistake", front: "Why does injecting an interface fail?", back: "Interfaces are erased; the emitted type is `Object`. Use an abstract class or token." },
  ],

  references: [
    { label: "NestJS: Providers", url: "https://docs.nestjs.com/providers" },
    { label: "NestJS: Custom providers", url: "https://docs.nestjs.com/fundamentals/custom-providers" },
    { label: "NestJS: Asynchronous providers", url: "https://docs.nestjs.com/fundamentals/async-providers" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: Injection scopes and lifecycle                                   */
/* -------------------------------------------------------------------------- */

const scopesLifecycle: Lesson = {
  slug: "injection-scopes-lifecycle",
  title: "Injection Scopes, Lifecycle Hooks and ModuleRef",
  level: "intermediate",
  minutes: 40,
  summary: "Control provider lifetimes with DEFAULT, REQUEST and TRANSIENT scopes, hook into startup and shutdown, and resolve providers dynamically with ModuleRef.",
  objectives: [
    "Choose between singleton, request and transient scopes and explain their costs",
    "Explain scope bubbling up the injection chain",
    "Access the current request in request-scoped providers and know durable providers exist",
    "Use lifecycle hooks in the correct order, including NestJS 11 shutdown ordering",
    "Resolve and create providers dynamically with `ModuleRef`",
  ],
  keyConcepts: ["Scope.DEFAULT", "Scope.REQUEST", "Scope.TRANSIENT", "Scope bubbling", "REQUEST token", "Durable providers", "Lifecycle hooks", "enableShutdownHooks", "ModuleRef"],

  what: `Every provider has an **injection scope** that decides how many instances exist:

| Scope | Instances | Typical use |
|---|---|---|
| \`DEFAULT\` (singleton) | one for the whole app, created at bootstrap | almost everything: services, repositories, clients |
| \`REQUEST\` | one per incoming request, garbage-collected after it | per-request context: tenant, user, request-scoped caches/loaders |
| \`TRANSIENT\` | a new instance for **each consumer** that injects it | stateful helpers that must not be shared, e.g. a logger with a per-class context |

**Lifecycle hooks** are methods Nest calls at specific moments: \`onModuleInit\`, \`onApplicationBootstrap\` on startup; \`onModuleDestroy\`, \`beforeApplicationShutdown\`, \`onApplicationShutdown\` on shutdown. **\`ModuleRef\`** lets code look up or create providers at runtime.`,

  why: `Scopes and hooks solve real production needs:

- A multi-tenant API must route each request to the tenant's database. A request-scoped \`TenantContext\` holds the tenant for *this* request without passing it through every method.
- A database client must **connect before** the first request and **close cleanly** when Kubernetes sends \`SIGTERM\`; otherwise in-flight queries are cut off and connections leak.
- A plugin system needs to choose a handler class by name at runtime (\`ModuleRef.get\`).

Getting scopes wrong is also a common **performance bug**: one request-scoped provider deep in the graph silently makes every controller above it request-scoped, so Nest re-creates large object graphs on every request.`,

  how: `**Scope bubbling.** Scope propagates *up* the dependency chain. If \`OrdersController → OrdersService → TenantContext(REQUEST)\`, then \`OrdersService\` and \`OrdersController\` also become request-scoped, because a singleton cannot hold a reference to something that changes per request. Transient providers do *not* bubble the same way: a singleton depending on a transient provider just gets its own private instance once.

**Request scope mechanics.** For a request-scoped route, Nest creates a fresh **context id** per request and instantiates the request-scoped part of the graph for that id. The special \`REQUEST\` token (from \`@nestjs/core\`) injects the platform request object.

**Lifecycle sequence.**

1. Bootstrap: modules are instantiated, then \`onModuleInit()\` is called on providers/controllers module by module, then \`onApplicationBootstrap()\`. Async hooks are awaited before continuing.
2. \`app.listen()\` starts accepting traffic.
3. Shutdown (on \`app.close()\`, or on signals when \`app.enableShutdownHooks()\` was called): \`onModuleDestroy()\` → \`beforeApplicationShutdown(signal)\` → connections closed → \`onApplicationShutdown(signal)\`. **Since Nest 11** these termination hooks run in the **reverse** order of initialisation, so consumers stop before the infrastructure they depend on.`,

  subtopics: [
    {
      title: "Declaring scopes",
      body: `Set the scope in \`@Injectable({ scope })\` or on a custom provider with \`scope\`. Controllers can be scoped too (\`@Controller({ path, scope })\`). Request-scoped providers can inject the request with the \`REQUEST\` token. Note that request-scoped providers are **not** available in places without a request: queue processors, cron jobs and \`onModuleInit\`.`,
      code: {
        language: "typescript",
        filename: "src/tenancy/tenant-context.ts",
        code: `import { Inject, Injectable, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import type { Request } from "express";

@Injectable({ scope: Scope.REQUEST })
export class TenantContext {
  readonly tenantId: string;
  constructor(@Inject(REQUEST) request: Request) {
    this.tenantId = String(request.headers["x-tenant-id"] ?? "public");
  }
}

@Injectable({ scope: Scope.TRANSIENT })
export class ContextLogger extends ConsoleLogger {} // each consumer gets its own instance + context`,
      },
    },
    {
      title: "The cost of request scope and alternatives",
      body: `Every request to a request-scoped route constructs the scoped sub-graph: more allocations, more GC, and no reuse of per-instance caches. Nest's docs measure noticeable latency increases in apps with many request-scoped providers.

Alternatives, in order of preference:
1. **Pass context explicitly** (\`ordersService.list(user.tenantId)\`), often via a custom param decorator.
2. **AsyncLocalStorage** (e.g. the \`nestjs-cls\` package): a singleton reads request context from async-local storage, no re-instantiation.
3. **Durable providers** (\`durable: true\` plus a \`ContextIdStrategy\`): instances are shared per *tenant* rather than per request, ideal for multi-tenancy.`,
    },
    {
      title: "Lifecycle hooks in practice",
      body: `| Hook | Called | Typical use |
|---|---|---|
| \`onModuleInit\` | after the host module's dependencies are resolved | connect clients, warm caches, validate config |
| \`onApplicationBootstrap\` | after all modules are initialised, before listening | start consumers, schedule jobs |
| \`onModuleDestroy\` | on \`app.close()\` / signal | stop accepting new work |
| \`beforeApplicationShutdown(signal)\` | after all \`onModuleDestroy\` handlers resolve | drain in-flight jobs |
| \`onApplicationShutdown(signal)\` | after connections are closed | final cleanup, flush logs |

Shutdown hooks only fire on OS signals if you call \`app.enableShutdownHooks()\`; it is off by default because it registers process listeners. Hooks are not called on request-scoped or transient providers.`,
      code: {
        language: "typescript",
        filename: "src/prisma/prisma.service.ts",
        code: `@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();      // fail fast at boot if the DB is unreachable
  }
  async onModuleDestroy() {
    await this.$disconnect();   // runs after consumers (Nest 11 reverse order)
  }
}

// main.ts
app.enableShutdownHooks();      // listen for SIGTERM/SIGINT`,
      },
    },
    {
      title: "ModuleRef: dynamic resolution",
      body: `Inject \`ModuleRef\` to resolve providers at runtime:

- \`moduleRef.get(Token, { strict: false })\` returns a singleton instance (strict: false searches the whole app, not just the current module).
- \`await moduleRef.resolve(Token, contextId?)\` resolves request-scoped or transient providers; each call without a context id creates a new instance.
- \`await moduleRef.create(SomeClass)\` instantiates a class that is *not* registered as a provider, resolving its dependencies.

Use it for plugin/strategy registries (pick a payment processor by name). Avoid it as a general service locator: it hides dependencies from the constructor.`,
      code: {
        language: "typescript",
        code: `@Injectable()
export class PaymentProcessorRegistry {
  private readonly map = { stripe: StripeProcessor, paypal: PaypalProcessor } as const;
  constructor(private readonly moduleRef: ModuleRef) {}

  forProvider(name: keyof typeof this.map): PaymentProcessor {
    return this.moduleRef.get(this.map[name], { strict: false });
  }
}`,
      },
    },
  ],

  syntax: {
    body: "Scope declarations, the REQUEST token, lifecycle hooks and ModuleRef in one place.",
    code: {
      language: "typescript",
      code: `@Injectable()                                   // DEFAULT: singleton
export class OrdersService implements OnModuleInit, OnApplicationShutdown {
  onModuleInit() {}
  onApplicationShutdown(signal?: string) {}
}

@Injectable({ scope: Scope.REQUEST })           // one per request
export class RequestContext {
  constructor(@Inject(REQUEST) private readonly req: Request) {}
}

@Injectable({ scope: Scope.TRANSIENT })         // one per consumer
export class TaggedLogger {}

{ provide: "LOADER", useFactory: () => new DataLoader(batchFn), scope: Scope.REQUEST }

const instance = await this.moduleRef.resolve(RequestContext, ContextIdFactory.getByRequest(req));`,
    },
  },

  examples: [
    {
      id: "scopes-model",
      title: "Singleton vs request vs transient instances",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let created = 0;
class Thing { constructor() { this.id = ++created; } }

function makeResolver(scope) {
  let singleton;                          // DEFAULT: created once, then shared
  const perRequest = new Map();
  return (requestId) => {
    if (scope === "DEFAULT") return (singleton ??= new Thing());
    if (scope === "TRANSIENT") return new Thing();
    if (!perRequest.has(requestId)) perRequest.set(requestId, new Thing());
    return perRequest.get(requestId);
  };
}

for (const scope of ["DEFAULT", "REQUEST", "TRANSIENT"]) {
  created = 0;
  const get = makeResolver(scope);
  // two consumers in request 1, one consumer in request 2
  const ids = [get("req-1").id, get("req-1").id, get("req-2").id];
  console.log(scope.padEnd(9), ids.join(","));
}`,
      expectedOutput: `DEFAULT   1,1,1
REQUEST   1,1,2
TRANSIENT 1,2,3`,
      explanation: "The singleton is shared everywhere. The request-scoped provider is shared by consumers within one request but differs between requests. The transient provider is new for every injection. In real Nest, transient instances are created once per *consumer class*, not per method call.",
    },
    {
      id: "scope-bubbling",
      title: "Scope bubbling up the dependency chain",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const graph = {
  OrdersController: { scope: "DEFAULT", deps: ["OrdersService"] },
  OrdersService: { scope: "DEFAULT", deps: ["OrdersRepository", "TenantContext"] },
  OrdersRepository: { scope: "DEFAULT", deps: ["PrismaService"] },
  TenantContext: { scope: "REQUEST", deps: [] },
  PrismaService: { scope: "DEFAULT", deps: [] },
  HealthController: { scope: "DEFAULT", deps: ["PrismaService"] },
};

function effectiveScope(name) {
  const node = graph[name];
  if (node.scope === "REQUEST") return "REQUEST";
  return node.deps.some((d) => effectiveScope(d) === "REQUEST") ? "REQUEST" : "DEFAULT";
}

for (const name of Object.keys(graph)) console.log(name.padEnd(17), effectiveScope(name));`,
      expectedOutput: `OrdersController  REQUEST
OrdersService     REQUEST
OrdersRepository  DEFAULT
TenantContext     REQUEST
PrismaService     DEFAULT
HealthController  DEFAULT`,
      explanation: "Only `TenantContext` was declared request-scoped, yet `OrdersService` and `OrdersController` become request-scoped because they depend on it. Providers below it in the chain (`OrdersRepository`, `PrismaService`) and unrelated branches (`HealthController`) stay singletons. Placing request-scoped providers as close to the leaves as possible, or avoiding them, limits the blast radius.",
    },
    {
      id: "lifecycle-order",
      title: "Startup and shutdown hook order (Nest 11)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Modules in initialisation order: dependencies first.
const modules = [
  { name: "PrismaModule", provider: "PrismaService" },
  { name: "OrdersModule", provider: "OrdersService" },
  { name: "JobsModule", provider: "OrdersProcessor" },
];

async function run(hook, list) {
  for (const m of list) {
    await Promise.resolve(); // hooks may be async; Nest awaits each module's hooks
    console.log(hook + ": " + m.provider);
  }
}

await run("onModuleInit", modules);
await run("onApplicationBootstrap", modules);
console.log("-- listening; SIGTERM received --");
const reversed = [...modules].reverse(); // Nest 11: termination hooks in reverse order
await run("onModuleDestroy", reversed);
await run("beforeApplicationShutdown", reversed);
await run("onApplicationShutdown", reversed);`,
      expectedOutput: `onModuleInit: PrismaService
onModuleInit: OrdersService
onModuleInit: OrdersProcessor
onApplicationBootstrap: PrismaService
onApplicationBootstrap: OrdersService
onApplicationBootstrap: OrdersProcessor
-- listening; SIGTERM received --
onModuleDestroy: OrdersProcessor
onModuleDestroy: OrdersService
onModuleDestroy: PrismaService
beforeApplicationShutdown: OrdersProcessor
beforeApplicationShutdown: OrdersService
beforeApplicationShutdown: PrismaService
onApplicationShutdown: OrdersProcessor
onApplicationShutdown: OrdersService
onApplicationShutdown: PrismaService`,
      explanation: "Each hook phase completes for all modules before the next phase starts. Because termination hooks run in reverse (since Nest 11), the queue processor stops taking jobs before `PrismaService` disconnects, so in-flight jobs can still write to the database. Before Nest 11 termination hooks ran in the same order as initialisation, and code had to work around it.",
    },
    {
      id: "graceful-worker",
      title: "Real-world: graceful shutdown of a polling worker",
      level: "real-world",
      language: "typescript",
      filename: "src/outbox/outbox-relay.service.ts",
      code: `@Injectable()
export class OutboxRelayService implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(OutboxRelayService.name);
  private running = false;
  private loop?: Promise<void>;

  constructor(private readonly prisma: PrismaService, private readonly broker: BrokerClient) {}

  onApplicationBootstrap() {
    this.running = true;
    this.loop = this.poll();          // start only after every module is ready
  }

  async beforeApplicationShutdown(signal?: string) {
    this.logger.log(\`Stopping relay (\${signal})\`);
    this.running = false;              // stop picking new batches
    await this.loop;                   // let the current batch finish
  }

  private async poll() {
    while (this.running) {
      const batch = await this.prisma.outboxEvent.findMany({ where: { sentAt: null }, take: 100 });
      for (const event of batch) {
        await this.broker.publish(event.type, event.payload);
        await this.prisma.outboxEvent.update({ where: { id: event.id }, data: { sentAt: new Date() } });
      }
      if (batch.length === 0) await new Promise((r) => setTimeout(r, 1000));
    }
  }
}`,
      explanation: "Starting the loop in `onApplicationBootstrap` guarantees all dependencies are initialised. Stopping it in `beforeApplicationShutdown` and awaiting the loop drains the current batch before `PrismaService.onModuleDestroy` disconnects. Combined with `enableShutdownHooks()` and a Kubernetes `terminationGracePeriodSeconds`, deployments no longer cut work in half.",
    },
  ],

  internals: `### Context ids and the instance map

Each \`InstanceWrapper\` stores instances in a map keyed by **context id**. Singletons use the static context id; request-scoped wrappers get a new entry for each request's context id (created by \`ContextIdFactory.getByRequest(req)\` and attached to the request object so all lookups during that request share it). Transient wrappers additionally key instances by the **inquirer** (the consumer that requested them).

### How bubbling is computed

At bootstrap Nest checks every wrapper's dependency tree; if any dependency is non-static (request-scoped), the wrapper is flagged \`isDependencyTreeStatic() === false\`. The router then knows a controller must be instantiated per request and creates its handler accordingly. That is why the bubbling cost is paid on *every* request to affected routes.

### Durable providers

With a custom \`ContextIdStrategy\` you can map many requests to one **durable** context id (e.g. per tenant). Providers marked \`durable: true\` are then created once per tenant and reused, combining isolation with caching.

### Hook invocation

\`NestApplication.init()\` calls \`callInitHook\` per module sorted by distance (leaf modules first), then \`callBootstrapHook\`. On \`close()\`, Nest calls \`callDestroyHook\`, \`callBeforeShutdownHook\`, closes the HTTP server and microservices, then \`callShutdownHook\`, each awaiting all providers' promises module by module.`,

  mistakes: [
    {
      title: "Accidentally making half the app request-scoped",
      explanation: "Injecting a request-scoped provider into a widely used service forces every consumer up the chain to be re-instantiated per request. Pass context explicitly or use AsyncLocalStorage instead.",
      wrong: { language: "typescript", code: `@Injectable()
export class PrismaService { constructor(private readonly tenant: TenantContext) {} } // REQUEST scope bubbles into everything` },
      right: { language: "typescript", code: `@Injectable()
export class OrdersService {
  list(tenantId: string) { return this.repo.findByTenant(tenantId); } // context passed explicitly
}` },
    },
    {
      title: "Expecting shutdown hooks without enableShutdownHooks()",
      explanation: "In containers, `SIGTERM` kills the process without calling `onModuleDestroy` unless `app.enableShutdownHooks()` was called in `main.ts`.",
    },
    {
      title: "Using request-scoped providers in queue processors or cron jobs",
      explanation: "There is no HTTP request outside the HTTP pipeline, so `REQUEST` is undefined and request-scoped providers cannot be resolved there. Model per-job context explicitly (pass tenant id in job data).",
    },
    {
      title: "Long-running work in onModuleInit",
      explanation: "Startup blocks until every `onModuleInit` resolves. Starting an infinite polling loop there with `await` hangs bootstrap forever. Start background loops in `onApplicationBootstrap` without awaiting them.",
      wrong: { language: "typescript", code: `async onModuleInit() { await this.pollForever(); } // app never starts` },
      right: { language: "typescript", code: `onApplicationBootstrap() { this.loop = this.pollForever(); } // not awaited` },
    },
  ],

  bestPractices: [
    "Default to singleton scope; treat REQUEST scope as an exception with a clear reason.",
    "Prefer explicit parameters or AsyncLocalStorage (nestjs-cls) for request context; use durable providers for per-tenant instances.",
    "Connect infrastructure in `onModuleInit`, start background work in `onApplicationBootstrap`, drain in `beforeApplicationShutdown`.",
    "Always call `app.enableShutdownHooks()` in containerised deployments.",
    "Use `ModuleRef` for strategy registries, not as a general-purpose service locator.",
  ],

  interview: [
    {
      question: "What is scope bubbling in NestJS?",
      answer: "A provider's effective scope can never be 'wider' than any dependency's. If a provider depends on a request-scoped provider, it becomes request-scoped too, and so does everything that depends on it, up to the controller. The consequence is that one request-scoped leaf can force entire controller graphs to be re-created per request.",
      level: "intermediate",
    },
    {
      question: "When would you use a transient provider?",
      answer: "When each consumer needs its own stateful instance that must not be shared, the classic example being a logger that stores the consuming class name as its context. Each injection site gets a separate instance, but unlike request scope it does not bubble or re-create per request.",
      level: "intermediate",
    },
    {
      question: "Describe the order of lifecycle hooks during startup and shutdown in Nest 11.",
      answer: "Startup: `onModuleInit` for all modules (dependencies first), then `onApplicationBootstrap` for all modules, then the server listens. Shutdown (via `app.close()` or a signal with shutdown hooks enabled): `onModuleDestroy`, then `beforeApplicationShutdown`, then servers/connections close, then `onApplicationShutdown`. Since Nest 11 the termination phases run in reverse module order, so dependents stop before their dependencies.",
      level: "advanced",
    },
    {
      question: "How would you implement multi-tenancy without making everything request-scoped?",
      answer: "Options: pass the tenant id explicitly from a param decorator; store it in AsyncLocalStorage via middleware and read it in singleton services; or use durable providers with a `ContextIdStrategy` that maps requests to a per-tenant context so tenant-specific instances (e.g. a connection per tenant) are created once and reused.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "scoped-container",
      title: "A DI container with singleton, request and transient scopes",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `createContainer(providers)` where each provider is `{ token, deps: [tokens], scope: \"DEFAULT\" | \"REQUEST\" | \"TRANSIENT\", factory: (...deps) => value }`. Return `{ resolve(token, requestId) }` with these rules: DEFAULT instances are created once and shared; REQUEST instances are created once per `requestId`; TRANSIENT instances are created fresh on every resolution of that token. Dependencies are resolved within the same `requestId`. **Scope bubbling:** a DEFAULT provider that (directly or indirectly) depends on a REQUEST provider must behave as REQUEST scoped.",
      requirements: ["DEFAULT: one shared instance", "REQUEST: one instance per requestId", "TRANSIENT: new instance per resolution", "Bubble REQUEST scope up to dependents"],
      input: `see tests`,
      expectedOutput: `see tests`,
      starter: `function createContainer(providers) {
  const byToken = new Map(providers.map((p) => [p.token, p]));
  const singletons = new Map();
  return {
    resolve(token, requestId) {
      const p = byToken.get(token);
      if (!singletons.has(token)) {
        singletons.set(token, p.factory(...p.deps.map((d) => this.resolve(d, requestId))));
      }
      return singletons.get(token);
    },
  };
}
`,
      hints: [
        "Write `effectiveScope(token)`: REQUEST if declared REQUEST or any dependency's effective scope is REQUEST; otherwise the declared scope.",
        "Keep a `Map` for singletons and a `Map` of `requestId -> Map(token -> instance)` for request scope.",
        "For TRANSIENT, never cache: call the factory with freshly resolved dependencies every time.",
      ],
      tests: [
        { description: "singleton shared across requests", call: `(() => { let n = 0; const c = createContainer([{ token: "S", deps: [], scope: "DEFAULT", factory: () => ({ id: ++n }) }]); return [c.resolve("S", "r1").id, c.resolve("S", "r2").id]; })()`, expected: [1, 1] },
        { description: "request scope: same within, different across requests", call: `(() => { let n = 0; const c = createContainer([{ token: "R", deps: [], scope: "REQUEST", factory: () => ({ id: ++n }) }]); return [c.resolve("R", "r1").id, c.resolve("R", "r1").id, c.resolve("R", "r2").id]; })()`, expected: [1, 1, 2] },
        { description: "transient: new every time", call: `(() => { let n = 0; const c = createContainer([{ token: "T", deps: [], scope: "TRANSIENT", factory: () => ({ id: ++n }) }]); return [c.resolve("T", "r1").id, c.resolve("T", "r1").id]; })()`, expected: [1, 2] },
        { description: "scope bubbles to dependents", call: `(() => { let n = 0; const c = createContainer([{ token: "Ctx", deps: [], scope: "REQUEST", factory: () => ({ id: ++n }) }, { token: "Svc", deps: ["Ctx"], scope: "DEFAULT", factory: (ctx) => ({ ctx: ctx.id }) }]); return [c.resolve("Svc", "a").ctx, c.resolve("Svc", "a").ctx, c.resolve("Svc", "b").ctx]; })()`, expected: [1, 1, 2] },
        { description: "singleton dependency stays shared inside request-scoped provider", call: `(() => { let db = 0; const c = createContainer([{ token: "Db", deps: [], scope: "DEFAULT", factory: () => ({ id: ++db }) }, { token: "Ctx", deps: ["Db"], scope: "REQUEST", factory: (d) => ({ db: d.id }) }]); c.resolve("Ctx", "a"); c.resolve("Ctx", "b"); return db; })()`, expected: 1, hidden: true },
      ],
      solution: `function createContainer(providers) {
  const byToken = new Map(providers.map((p) => [p.token, p]));
  const singletons = new Map();
  const requests = new Map();

  function effectiveScope(token) {
    const p = byToken.get(token);
    if (p.scope === "REQUEST") return "REQUEST";
    if (p.deps.some((d) => effectiveScope(d) === "REQUEST")) return "REQUEST";
    return p.scope;
  }

  function resolve(token, requestId) {
    const p = byToken.get(token);
    const create = () => p.factory(...p.deps.map((d) => resolve(d, requestId)));
    const scope = effectiveScope(token);
    if (scope === "TRANSIENT") return create();
    if (scope === "REQUEST") {
      if (!requests.has(requestId)) requests.set(requestId, new Map());
      const cache = requests.get(requestId);
      if (!cache.has(token)) cache.set(token, create());
      return cache.get(token);
    }
    if (!singletons.has(token)) singletons.set(token, create());
    return singletons.get(token);
  }

  return { resolve };
}`,
      explanation: "Each scope is just a different cache: global for DEFAULT, keyed by request id for REQUEST, none for TRANSIENT. Bubbling is computed from the dependency tree, which is what Nest does at bootstrap with `isDependencyTreeStatic()`. The hidden test confirms that singletons below a request-scoped provider are still shared.",
    },
    {
      kind: "code",
      id: "hook-order",
      title: "Compute lifecycle hook order",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `hookOrder(modules)` where `modules` is an array of `{ name, imports: [names] }`. Return the list of hook calls as strings `\"hook:Module\"`. Initialisation order is a dependency-first ordering of the modules (visit modules in array order, imported modules first, each once). Emit `onModuleInit` for all modules in that order, then `onApplicationBootstrap` in that order, then `onModuleDestroy`, `beforeApplicationShutdown` and `onApplicationShutdown`, each in **reverse** order (Nest 11 behaviour).",
      requirements: ["Dependency-first init order", "Each phase completes for all modules before the next", "Termination phases in reverse order"],
      input: `hookOrder([{ name: "App", imports: ["Db"] }, { name: "Db", imports: [] }])`,
      expectedOutput: `["onModuleInit:Db", "onModuleInit:App", "onApplicationBootstrap:Db", "onApplicationBootstrap:App", "onModuleDestroy:App", "onModuleDestroy:Db", "beforeApplicationShutdown:App", "beforeApplicationShutdown:Db", "onApplicationShutdown:App", "onApplicationShutdown:Db"]`,
      starter: `function hookOrder(modules) {
  const names = modules.map((m) => m.name);
  const out = [];
  for (const hook of ["onModuleInit", "onApplicationBootstrap", "onModuleDestroy", "beforeApplicationShutdown", "onApplicationShutdown"]) {
    for (const n of names) out.push(hook + ":" + n);
  }
  return out;
}
`,
      hints: [
        "First compute `order` with a DFS: visit imports before pushing the module name; skip already visited names.",
        "Startup phases iterate `order`; termination phases iterate `[...order].reverse()`.",
      ],
      tests: [
        { description: "two modules", call: `hookOrder([{ name: "App", imports: ["Db"] }, { name: "Db", imports: [] }])`, expected: ["onModuleInit:Db", "onModuleInit:App", "onApplicationBootstrap:Db", "onApplicationBootstrap:App", "onModuleDestroy:App", "onModuleDestroy:Db", "beforeApplicationShutdown:App", "beforeApplicationShutdown:Db", "onApplicationShutdown:App", "onApplicationShutdown:Db"] },
        { description: "init phase of a diamond graph", call: `hookOrder([{ name: "App", imports: ["Orders", "Users"] }, { name: "Orders", imports: ["Prisma"] }, { name: "Users", imports: ["Prisma"] }, { name: "Prisma", imports: [] }]).slice(0, 4)`, expected: ["onModuleInit:Prisma", "onModuleInit:Orders", "onModuleInit:Users", "onModuleInit:App"] },
        { description: "destroy phase is reversed", call: `hookOrder([{ name: "App", imports: ["Orders", "Users"] }, { name: "Orders", imports: ["Prisma"] }, { name: "Users", imports: ["Prisma"] }, { name: "Prisma", imports: [] }]).filter((h) => h.startsWith("onModuleDestroy"))`, expected: ["onModuleDestroy:App", "onModuleDestroy:Users", "onModuleDestroy:Orders", "onModuleDestroy:Prisma"], hidden: true },
      ],
      solution: `function hookOrder(modules) {
  const byName = new Map(modules.map((m) => [m.name, m]));
  const order = [];
  const seen = new Set();
  function visit(name) {
    if (seen.has(name)) return;
    seen.add(name);
    for (const dep of byName.get(name).imports) visit(dep);
    order.push(name);
  }
  modules.forEach((m) => visit(m.name));
  const out = [];
  for (const hook of ["onModuleInit", "onApplicationBootstrap"]) order.forEach((n) => out.push(hook + ":" + n));
  const reversed = [...order].reverse();
  for (const hook of ["onModuleDestroy", "beforeApplicationShutdown", "onApplicationShutdown"]) reversed.forEach((n) => out.push(hook + ":" + n));
  return out;
}`,
      explanation: "Initialising dependencies first guarantees a provider's collaborators are ready in its `onModuleInit`. Reversing the order on shutdown (the NestJS 11 behaviour) guarantees that code using a database or broker stops before that database or broker is closed.",
    },
  ],

  quiz: [
    {
      id: "q-bubble",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`OrdersController` (default) → `OrdersService` (default) → `RequestContext` (REQUEST). How many `OrdersController` instances exist after 100 requests to its routes?",
      options: ["1", "100", "2", "0"],
      answer: 1,
      explanation: "REQUEST scope bubbles up: the service and the controller become request-scoped, so one controller instance is created per request.",
    },
    {
      id: "q-transient",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A transient provider injected into two different singleton services results in two separate instances.",
      answer: true,
      explanation: "Transient providers are instantiated once per consumer (inquirer).",
    },
    {
      id: "q-shutdown",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`PrismaService.onModuleDestroy()` disconnects the database, but in Kubernetes it never runs when pods are terminated. What is missing?",
      options: ["`app.enableShutdownHooks()` in `main.ts`", "`@Global()` on PrismaModule", "`Scope.REQUEST` on PrismaService", "`onApplicationBootstrap` on PrismaService"],
      answer: 0,
      explanation: "Without `enableShutdownHooks()`, Nest does not listen for SIGTERM, so termination hooks are only called on explicit `app.close()`.",
    },
    {
      id: "q-hook-name",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which lifecycle hook runs after all modules have been initialised but before the app starts listening? (method name)",
      accepted: ["onApplicationBootstrap"],
      explanation: "`onApplicationBootstrap` follows `onModuleInit` for all modules.",
    },
    {
      id: "q-moduleref",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Which `ModuleRef` method should you use to obtain an instance of a REQUEST-scoped provider?",
      options: ["`get()`", "`resolve()`", "`create()`", "`select()`"],
      answer: 1,
      optionNotes: ["`get()` only returns static (singleton) instances and throws for scoped providers.", null, "`create()` instantiates an unregistered class.", "`select()` navigates to another module, it does not resolve scoped instances."],
      explanation: "`resolve()` returns scoped instances, optionally for a given context id.",
    },
  ],

  recap: [
    "Scopes: DEFAULT (singleton), REQUEST (per request), TRANSIENT (per consumer).",
    "REQUEST scope bubbles up to every dependent; it costs performance on every affected request.",
    "Prefer explicit context, AsyncLocalStorage or durable providers over broad request scope.",
    "Hooks: onModuleInit → onApplicationBootstrap; shutdown: onModuleDestroy → beforeApplicationShutdown → onApplicationShutdown (reverse order since Nest 11).",
    "Call `app.enableShutdownHooks()` so signals trigger termination hooks.",
  ],

  flashcards: [
    { id: "fc-scopes", kind: "definition", front: "Three injection scopes?", back: "DEFAULT (singleton), REQUEST (one per request), TRANSIENT (one per consumer)." },
    { id: "fc-bubbling", kind: "concept", front: "What is scope bubbling?", back: "Dependents of a request-scoped provider become request-scoped too, up to the controller." },
    { id: "fc-request-token", kind: "syntax", front: "Inject the request object into a provider?", back: "`@Injectable({ scope: Scope.REQUEST })` + `constructor(@Inject(REQUEST) req: Request)`" },
    { id: "fc-shutdown", kind: "mistake", front: "Termination hooks don't fire on SIGTERM. Why?", back: "`app.enableShutdownHooks()` was not called." },
    { id: "fc-v11-order", kind: "interview", front: "Shutdown hook order in Nest 11?", back: "Reverse of initialisation order: dependents are destroyed before their dependencies." },
  ],

  references: [
    { label: "NestJS: Injection scopes", url: "https://docs.nestjs.com/fundamentals/injection-scopes" },
    { label: "NestJS: Lifecycle events", url: "https://docs.nestjs.com/fundamentals/lifecycle-events" },
    { label: "NestJS: Module reference", url: "https://docs.nestjs.com/fundamentals/module-ref" },
  ],
};

const modulesAndDi: Module = {
  slug: "modules-and-dependency-injection",
  title: "Modules, Providers and Dependency Injection",
  level: "intermediate",
  introduction: "Modules and dependency injection are the backbone of every Nest application. This module covers how modules encapsulate and share providers, how the IoC container resolves tokens and custom providers, and how scopes and lifecycle hooks control when instances are created and destroyed. Each runnable exercise rebuilds part of the container so you understand exactly what Nest does for you.",
  objectives: [
    "Design module boundaries with exports, global and dynamic modules",
    "Register and inject providers with class, value, factory and alias recipes",
    "Choose provider scopes deliberately and understand scope bubbling",
    "Use lifecycle hooks for startup and graceful shutdown",
  ],
  lessons: [modulesLesson, providersDi, scopesLifecycle],
  quiz: [
    {
      id: "m2-private",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Providers are private to their module unless listed in `exports`.",
      answer: true,
      explanation: "Encapsulation is the default; `exports` defines a module's public API.",
    },
    {
      id: "m2-async-config",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "The JWT secret comes from validated configuration. How should `JwtModule` be configured?",
      options: ["`JwtModule.register({ secret: process.env.JWT_SECRET })`", "`JwtModule.registerAsync({ inject: [ConfigService], useFactory: ... })`", "Hard-code the secret", "Read it inside every controller"],
      answer: 1,
      explanation: "The async variant runs after `ConfigService` is available, so the value is loaded and validated.",
    },
    {
      id: "m2-factory",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which provider recipe lets you create a Redis client asynchronously from configuration?",
      options: ["useValue", "useClass", "useFactory with inject", "useExisting"],
      answer: 2,
      explanation: "Factory providers can be async and receive their dependencies through `inject`.",
    },
    {
      id: "m2-scope-cost",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A team notices higher latency after adding a request-scoped `AuditContext` to `PrismaService`. Which are valid fixes? (Select all that apply)",
      options: ["Pass the audit user explicitly to repository methods", "Read the user from AsyncLocalStorage in a singleton", "Make `PrismaService` TRANSIENT", "Keep `AuditContext` request-scoped but inject it only where needed near the leaves"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Transient would create many database clients, one per consumer, which is worse.", null],
      explanation: "The goal is to stop REQUEST scope from bubbling through a core singleton used everywhere.",
    },
  ],
  assignment: {
    title: "Wire a multi-environment notification module",
    brief: "Build a `NotificationsModule` that sends order confirmations via email and SMS, configurable per environment, with graceful shutdown.",
    requirements: [
      "Create a dynamic `NotificationsModule.forRootAsync()` using `ConfigurableModuleBuilder` with options `{ emailDriver, smsDriver }`",
      "Register `EmailSender` and `SmsSender` abstract-class tokens with factory providers choosing real or logging implementations",
      "Inject a `CLOCK` symbol token for timestamps and an optional `METRICS` client",
      "Implement `onModuleInit` (verify credentials) and `beforeApplicationShutdown` (flush queued messages)",
    ],
    acceptanceCriteria: [
      "Switching `SMS_DRIVER=log` requires no code change in consumers",
      "Unit tests replace both senders with `useValue` fakes",
      "The app boots without a `METRICS` provider",
      "On SIGTERM, queued messages are flushed before the process exits",
    ],
    stretchGoals: ["Add a per-tenant durable provider for tenant-specific sender credentials"],
  },
  summary: [
    "Modules define encapsulation boundaries; `exports` and `imports` make dependencies explicit.",
    "Dynamic modules (`forRoot`/`register`/async variants) configure reusable infrastructure.",
    "The injector maps tokens to recipes and caches instances according to scope.",
    "Scopes and lifecycle hooks control when instances live, start and stop.",
  ],
};

export default modulesAndDi;
