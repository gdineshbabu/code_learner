import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: NestJS architecture                                              */
/* -------------------------------------------------------------------------- */

const nestjsArchitecture: Lesson = {
  slug: "nestjs-architecture",
  title: "What NestJS Is: Architecture, Platform Adapters and Bootstrapping",
  level: "beginner",
  minutes: 30,
  summary: "Understand what NestJS adds on top of Express or Fastify: modules, dependency injection, decorators and a predictable request pipeline.",
  objectives: [
    "Explain what NestJS is and which problems it solves compared with plain Express",
    "Describe the module / controller / provider triad and how they relate",
    "Explain how decorators and reflect-metadata let Nest discover your code",
    "Trace what `NestFactory.create()` does when the application boots",
    "Name the main changes introduced in NestJS 11",
  ],
  keyConcepts: ["Framework vs library", "Platform adapter", "Module", "Controller", "Provider", "IoC container", "Decorator metadata", "NestFactory"],

  what: `**NestJS** is a TypeScript-first framework for building server-side Node.js applications. It does not replace an HTTP server: underneath, every Nest application runs on an **HTTP platform**, either **Express** (the default; Express 5 since Nest 11) or **Fastify**. Nest adds the *architecture* those libraries leave to you:

- **Modules** group related code into cohesive units (orders, users, auth).
- **Controllers** map incoming HTTP requests to handler methods.
- **Providers** (services, repositories, factories) contain business logic and are created and wired together by Nest's **dependency injection (DI) container**.
- A fixed **request pipeline** (middleware, guards, interceptors, pipes, exception filters) gives every cross-cutting concern a well-defined place to live.

You describe *what* your classes are with **decorators** such as \`@Module()\`, \`@Controller()\` and \`@Injectable()\`; Nest reads that metadata at startup and assembles the application for you.`,

  why: `Express is deliberately minimal: a router plus middleware. That is great for small services, but in a large codebase every team invents its own folder layout, its own way of sharing a database connection, its own validation and error handling. Code becomes hard to test because modules \`require\` their dependencies directly.

Nest solves this with conventions borrowed from Angular and Spring:

- **Consistency.** Every Nest project looks alike, so new developers are productive quickly.
- **Testability.** Dependencies are injected, so a test can swap the real database repository for a fake in one line.
- **Separation of concerns.** Authentication goes in a guard, validation in a pipe, logging in an interceptor, error formatting in a filter, not scattered across handlers.
- **Scalability of the codebase.** Feature modules can later be extracted into microservices with the same programming model.`,

  how: `When you call \`NestFactory.create(AppModule)\` Nest:

1. **Scans the module graph.** Starting from the root module, it reads the \`@Module()\` metadata (\`imports\`, \`controllers\`, \`providers\`, \`exports\`) recursively and builds a graph of modules.
2. **Registers providers.** Every provider becomes an entry in its module's container, keyed by an **injection token** (usually the class itself).
3. **Resolves dependencies.** For each class, Nest reads the constructor parameter types (emitted by TypeScript as \`design:paramtypes\` metadata) and instantiates dependencies first, recursively. By default each provider is a **singleton** shared across the app.
4. **Calls lifecycle hooks** such as \`onModuleInit()\` and \`onApplicationBootstrap()\`.
5. **Creates the router.** For every controller it reads \`@Controller('prefix')\` and method decorators like \`@Get(':id')\`, and registers the routes with the underlying Express or Fastify instance, wrapping each handler in the Nest pipeline.
6. \`app.listen(3000)\` starts the HTTP server.

At request time, the platform (Express/Fastify) receives the request and hands it to Nest's router proxy, which runs the pipeline and finally calls your controller method.`,

  subtopics: [
    {
      title: "Framework, not library: inversion of control",
      body: `With a library *you* call the code (\`express()\`, \`app.get(...)\`). With a framework, **the framework calls your code**: you write classes, annotate them, and Nest decides when to instantiate them and when to invoke their methods. This is **Inversion of Control (IoC)**. The practical consequence is that you rarely write \`new OrdersService(...)\` yourself; you declare the dependency in a constructor and the container supplies it.`,
      code: {
        language: "typescript",
        filename: "src/orders/orders.controller.ts",
        code: `@Controller("orders")
export class OrdersController {
  // Nest creates OrdersService and passes it in: you never call "new"
  constructor(private readonly ordersService: OrdersService) {}

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.ordersService.findOne(id);
  }
}`,
      },
    },
    {
      title: "The module / controller / provider triad",
      body: `- A **module** is a class decorated with \`@Module()\`. It is the unit of encapsulation: providers are private to their module unless listed in \`exports\`.
- A **controller** handles the transport layer: it parses the request (params, body, query) and returns a value. It should contain *no business logic*.
- A **provider** is anything Nest can inject: a service with business logic, a repository, a config object, a factory result.

Every application has exactly one **root module** (conventionally \`AppModule\`), and usually one **feature module** per business capability.`,
    },
    {
      title: "Platform adapters: Express 5 and Fastify",
      body: `Nest talks to the HTTP server through a **platform adapter**. \`@nestjs/platform-express\` is installed by default; \`@nestjs/platform-fastify\` is a drop-in alternative that is usually faster for high-throughput JSON APIs. Your controllers stay the same; only code that touches the raw request/response (e.g. \`@Req()\`, \`@Res()\`, middleware written for Express) is platform-specific.

> [!NOTE]
> **Since NestJS 11** the Express adapter uses **Express 5**. Express 5 upgraded \`path-to-regexp\`, so wildcard routes must be named (\`'*splat'\` or \`'{*splat}'\` instead of a bare \`'*'\`). Routes are covered in the *Controllers and Routing* lesson.`,
      code: {
        language: "typescript",
        filename: "src/main.ts (Fastify)",
        code: `import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, NestFastifyApplication } from "@nestjs/platform-fastify";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());
  await app.listen(3000, "0.0.0.0"); // Fastify binds to 127.0.0.1 by default
}
bootstrap();`,
      },
    },
    {
      title: "Decorators and reflect-metadata",
      body: `TypeScript decorators are functions that run **once, when the class is defined**, not on every request. Nest's decorators only *store metadata* on the class or method using the \`reflect-metadata\` API (\`Reflect.defineMetadata(key, value, target)\`). At bootstrap Nest reads that metadata back. With \`emitDecoratorMetadata: true\` in \`tsconfig.json\`, the TypeScript compiler also records constructor parameter types (\`design:paramtypes\`), which is how Nest knows that \`OrdersController\` needs an \`OrdersService\` without you naming it twice.

> [!WARNING]
> \`import type { OrdersService }\` erases the class at runtime, so no type metadata is emitted and injection fails. Inject classes with normal imports.`,
    },
    {
      title: "What changed in NestJS 11",
      body: `NestJS 11 (January 2025) is the version this course targets:

- Requires **Node.js 20 or newer**.
- **Express 5** is the default HTTP platform (named wildcards, stricter route syntax, promise-aware error handling).
- \`ConsoleLogger\` supports **JSON logs** (\`new ConsoleLogger({ json: true })\`), useful in containers.
- New built-in \`ParseDatePipe\`.
- Faster module resolution for large apps: dynamic modules are keyed by object reference instead of a hash of their metadata.
- **Termination lifecycle hooks** (\`onModuleDestroy\`, \`beforeApplicationShutdown\`, \`onApplicationShutdown\`) now run in **reverse** module order, so dependents shut down before their dependencies.
- The cache module moved to \`cache-manager\` v6 with **Keyv** stores.`,
    },
  ],

  syntax: {
    body: "The smallest complete Nest application: a root module, a controller, a provider and a bootstrap function.",
    code: {
      language: "typescript",
      filename: "src/main.ts + src/app.module.ts",
      code: `// app.service.ts
import { Injectable } from "@nestjs/common";

@Injectable()
export class AppService {
  getHello(): string {
    return "Hello from Nest";
  }
}

// app.controller.ts
import { Controller, Get } from "@nestjs/common";

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()              // GET /
  getHello(): string {
    return this.appService.getHello(); // strings are sent as text, objects as JSON
  }
}

// app.module.ts
import { Module } from "@nestjs/common";

@Module({
  imports: [],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

// main.ts
import { NestFactory } from "@nestjs/core";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();`,
    },
  },

  examples: [
    {
      id: "metadata-store",
      title: "How decorators only record metadata",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A tiny stand-in for reflect-metadata: a WeakMap from target -> Map of keys.
const store = new WeakMap();
function defineMetadata(key, value, target) {
  if (!store.has(target)) store.set(target, new Map());
  store.get(target).set(key, value);
}
function getMetadata(key, target) {
  return store.get(target)?.get(key);
}

// "Decorator factories": called once at class-definition time.
const Controller = (prefix) => (cls) => defineMetadata("path", prefix, cls);
const Get = (path) => (cls, method) => {
  const routes = getMetadata("routes", cls) ?? [];
  routes.push({ method: "GET", path, handler: method });
  defineMetadata("routes", routes, cls);
};

class UsersController {
  findAll() { return ["ada", "linus"]; }
  findOne(id) { return "user " + id; }
}
// What "@Controller('users')" and "@Get(...)" compile down to:
Get("")(UsersController, "findAll");
Get(":id")(UsersController, "findOne");
Controller("users")(UsersController);

console.log(getMetadata("path", UsersController));
for (const r of getMetadata("routes", UsersController)) {
  console.log(r.method, "/" + getMetadata("path", UsersController) + (r.path ? "/" + r.path : ""), "->", r.handler);
}`,
      expectedOutput: `users
GET /users -> findAll
GET /users/:id -> findOne`,
      explanation: "Decorators do not wrap or execute your handlers. They run once and attach data to the class. At bootstrap Nest reads this metadata to build the route table, which is why it can print `Mapped {/users/:id, GET} route` in its startup logs. The real implementation uses `Reflect.defineMetadata` from `reflect-metadata`, but the principle is identical.",
    },
    {
      id: "bootstrap-model",
      title: "Modelling NestFactory: scan modules, instantiate providers, map routes",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class Logger { log(msg) { console.log("[log] " + msg); } }
class UsersService {
  constructor(logger) { this.logger = logger; }
  findAll() { this.logger.log("findAll"); return ["ada"]; }
}
class UsersController {
  constructor(users) { this.users = users; }
  list() { return this.users.findAll(); }
}

// Metadata that decorators + emitDecoratorMetadata would have produced:
UsersService.deps = [Logger];
UsersController.deps = [UsersService];
UsersController.routes = [{ method: "GET", path: "/users", handler: "list" }];

const UsersModule = { providers: [Logger, UsersService], controllers: [UsersController] };
const AppModule = { imports: [UsersModule], providers: [], controllers: [] };

function create(root) {
  const instances = new Map();
  const routes = new Map();
  const resolve = (cls) => {
    if (!instances.has(cls)) {
      const args = (cls.deps ?? []).map(resolve); // dependencies first
      instances.set(cls, new cls(...args));
      console.log("instantiated " + cls.name);
    }
    return instances.get(cls);
  };
  const scan = (mod) => {
    (mod.imports ?? []).forEach(scan);
    mod.providers.forEach(resolve);
    for (const ctrl of mod.controllers) {
      const instance = resolve(ctrl);
      for (const r of ctrl.routes) {
        routes.set(r.method + " " + r.path, () => instance[r.handler]());
        console.log("Mapped {" + r.path + ", " + r.method + "} route");
      }
    }
  };
  scan(root);
  return { handle: (method, path) => routes.get(method + " " + path)() };
}

const app = create(AppModule);
console.log(app.handle("GET", "/users"));`,
      expectedOutput: `instantiated Logger
instantiated UsersService
instantiated UsersController
Mapped {/users, GET} route
[log] findAll
[ 'ada' ]`,
      explanation: "This 40-line model captures the real bootstrap sequence: walk the module graph, resolve each class's dependencies before the class itself, cache instances (singletons), then register controller routes. Nest's real `NestFactory` adds module encapsulation, scopes, lifecycle hooks and the request pipeline, but the dependency-first instantiation order is exactly what you see in its startup logs.",
    },
    {
      id: "nest-minimal-app",
      title: "A real feature: controller + service + module",
      level: "intermediate",
      language: "typescript",
      filename: "src/products/products.module.ts",
      code: `import { Controller, Get, Injectable, Module, NotFoundException, Param } from "@nestjs/common";

export interface Product { id: string; name: string; priceCents: number }

@Injectable()
export class ProductsService {
  private readonly products: Product[] = [
    { id: "p1", name: "Keyboard", priceCents: 4999 },
    { id: "p2", name: "Mouse", priceCents: 1999 },
  ];

  findAll(): Product[] {
    return this.products;
  }

  findOne(id: string): Product {
    const product = this.products.find((p) => p.id === id);
    if (!product) throw new NotFoundException(\`Product \${id} not found\`);
    return product;
  }
}

@Controller("products")
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  findAll() {
    return this.products.findAll();      // 200 + JSON array
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.products.findOne(id);    // 404 JSON error if missing
  }
}

@Module({ controllers: [ProductsController], providers: [ProductsService] })
export class ProductsModule {}`,
      explanation: "Notice what is *absent*: no `res.json()`, no `try/catch`, no manual status codes. The return value is serialised to JSON with status 200 (201 for POST). Throwing `NotFoundException` is caught by Nest's built-in exception layer, which responds with `{ statusCode: 404, message: 'Product p9 not found', error: 'Not Found' }`. Add `ProductsModule` to `AppModule.imports` to activate it.",
    },
    {
      id: "express-vs-nest",
      title: "Real-world: the same endpoint in Express and in Nest",
      level: "real-world",
      language: "typescript",
      filename: "comparison.ts",
      code: `// ---------- Express 5 ----------
const db = new Pool();                               // module-level singleton: hard to mock
app.post("/orders", authenticate, async (req, res) => {
  const { productId, quantity } = req.body;
  if (typeof productId !== "string" || !Number.isInteger(quantity) || quantity < 1) {
    return res.status(400).json({ message: "Invalid body" });
  }
  const order = await createOrder(db, req.user.id, productId, quantity);
  res.status(201).json(order);
});

// ---------- NestJS 11 ----------
export class CreateOrderDto {
  @IsString() productId: string;
  @IsInt() @Min(1) quantity: number;
}

@Controller("orders")
@UseGuards(JwtAuthGuard)                              // authentication: a guard
export class OrdersController {
  constructor(private readonly orders: OrdersService) {} // injected: easy to mock

  @Post()                                            // 201 by default for POST
  create(@CurrentUser() user: User, @Body() dto: CreateOrderDto) {
    return this.orders.create(user.id, dto);         // validation already done by ValidationPipe
  }
}`,
      explanation: "Both work. The Nest version moves authentication into a guard, validation into a DTO checked by the global `ValidationPipe`, and the database into an injected service. Each piece can be unit-tested in isolation, and the same guard and pipe apply uniformly to every endpoint. The cost is more files and a learning curve, which pays off as the team and codebase grow.",
    },
  ],

  internals: `### What happens inside \`NestFactory.create()\`

1. **\`DependenciesScanner\`** walks the module graph from the root module. Each module becomes a \`Module\` wrapper in the \`NestContainer\`, keyed by a **token** derived from the class (and, for dynamic modules, the dynamic metadata object; since v11 this uses object identity rather than hashing the metadata).
2. Each provider becomes an **\`InstanceWrapper\`** that records its token, scope, and whether it is resolved.
3. **\`InstanceLoader\`** asks the **\`Injector\`** to create instances. The injector reads \`design:paramtypes\` (or \`@Inject()\` tokens), looks the tokens up in the current module, then in the modules it imports (only *exported* providers are visible), then in **global** modules. Missing tokens raise the familiar \`Nest can't resolve dependencies of X (?)\` error.
4. Lifecycle hooks run: \`onModuleInit\` for every module (in dependency order), then \`onApplicationBootstrap\`.
5. **\`RoutesResolver\`** reads controller and method metadata, and the **\`RouterExecutionContext\`** builds a single function per route that runs guards, interceptors, pipes, your handler and the exception filters. That function is registered on the Express or Fastify router.

### Request time

The platform calls the registered function. Nest creates an **\`ExecutionContext\`** (an abstraction over the request, response and handler) so that guards and interceptors can be written once for HTTP, WebSockets and microservices alike.

> [!NOTE]
> All of this work happens **once at startup**. That is why misconfigured DI fails fast at boot rather than on the first request, and why decorators cost nothing per request.`,

  mistakes: [
    {
      title: "Putting business logic in controllers",
      explanation: "Controllers should translate HTTP into method calls. Logic in controllers cannot be reused from a queue worker, a WebSocket gateway or a CLI command, and is harder to test.",
      wrong: { language: "typescript", code: `@Post()
async create(@Body() dto: CreateOrderDto) {
  const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
  if (product.stock < dto.quantity) throw new BadRequestException("Out of stock");
  return this.prisma.order.create({ data: { /* ... */ } });
}` },
      right: { language: "typescript", code: `@Post()
create(@Body() dto: CreateOrderDto) {
  return this.ordersService.create(dto); // logic lives in the service
}` },
    },
    {
      title: "Forgetting to register a provider or import its module",
      explanation: "A class decorated with `@Injectable()` is not automatically available. It must be listed in a module's `providers`, and if another module uses it, it must also be `exports`-ed and the consuming module must `imports` that module. The error message `Nest can't resolve dependencies of the OrdersService (?). Please make sure that the argument UsersService at index [0] is available in the OrdersModule context` tells you exactly which token is missing and where.",
    },
    {
      title: "Using `import type` for injected classes",
      explanation: "Type-only imports are erased, so TypeScript cannot emit the constructor parameter type and Nest sees `undefined` (or `Object`). Use a regular import for any class used as an injection token.",
      wrong: { language: "typescript", code: `import type { UsersService } from "../users/users.service";
constructor(private readonly users: UsersService) {} // Nest can't resolve dependencies` },
      right: { language: "typescript", code: `import { UsersService } from "../users/users.service";
constructor(private readonly users: UsersService) {}` },
    },
    {
      title: "Using Express-only features and then switching to Fastify",
      explanation: "`@Req()`/`@Res()` objects, Express middleware packages and `res.cookie()` calls tie code to Express. Keep handlers platform-agnostic (return values, use `@Param`/`@Body`, throw `HttpException`s) so the adapter can be swapped later.",
    },
  ],

  bestPractices: [
    "Keep controllers thin: parse input, call a service, return the result.",
    "Organise by **feature module** (orders, users, auth), not by technical layer.",
    "Let Nest create instances; never `new` up a service that has dependencies.",
    "Prefer platform-agnostic code (return values, throw `HttpException`) so you can move from Express to Fastify.",
    "Pin your Nest packages to the same major version (`@nestjs/common`, `@nestjs/core`, `@nestjs/platform-*` must match) to avoid subtle DI errors.",
    "Run Node.js 20+ (Node 24 LTS recommended) for NestJS 11.",
  ],

  interview: [
    {
      question: "What is NestJS and how does it relate to Express?",
      answer: "NestJS is an opinionated framework for building server-side applications in TypeScript. It runs on top of an HTTP platform (Express by default, Fastify optionally) through an adapter and adds modules, a dependency injection container and a structured request pipeline (middleware, guards, interceptors, pipes, filters). Express handles HTTP; Nest provides architecture.",
      level: "beginner",
    },
    {
      question: "How does Nest know what to inject into a constructor?",
      answer: "With `emitDecoratorMetadata` enabled, TypeScript emits `design:paramtypes` metadata listing constructor parameter types for any class that has a decorator (e.g. `@Injectable()`). At bootstrap the injector reads that array, treats each class as an injection token, finds the matching provider in the module's scope (own providers, exported providers of imported modules, global modules) and instantiates it first. For non-class tokens you use `@Inject(TOKEN)`.",
      level: "intermediate",
    },
    {
      question: "Why do Nest decorators have no per-request cost?",
      answer: "Decorators are evaluated once when the class is defined; Nest's decorators only store metadata. The framework reads the metadata during bootstrap and compiles a handler function per route. At request time only that pre-built function runs.",
      level: "intermediate",
    },
    {
      question: "When would you choose the Fastify adapter over Express?",
      answer: "For high-throughput JSON APIs where request overhead matters: Fastify has a faster router and schema-based serialisation. Choose Express when you depend on Express middleware or ecosystem packages. Because controllers are platform-agnostic, switching is usually limited to `main.ts`, middleware and any code using `@Req()`/`@Res()`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "route-table",
      title: "Build the route table from controller metadata",
      difficulty: "easy",
      language: "javascript",
      prompt: "Nest prints `Mapped {/path, METHOD} route` for every route at startup. Write `buildRoutes(controllers)` that takes an array of controller descriptors `{ name, prefix, routes: [{ method, path, handler }] }` and returns an array of strings `\"METHOD /full/path -> Name.handler\"`. Join prefix and path with a single `/`, ignore empty segments, and always start with `/`. An empty prefix and path produce `/`.",
      requirements: ["Return routes in controller order, then route order", "Normalise slashes (no `//`, no trailing slash)", "Root route is `/`"],
      input: `buildRoutes([{ name: "UsersController", prefix: "users", routes: [{ method: "GET", path: ":id", handler: "findOne" }] }])`,
      expectedOutput: `["GET /users/:id -> UsersController.findOne"]`,
      starter: `function buildRoutes(controllers) {
  const result = [];
  // for each controller, for each route: build "METHOD /prefix/path -> Name.handler"
  return result;
}
`,
      hints: [
        "Split `prefix` and `path` on `/` and filter out empty strings.",
        "Join the remaining segments with `/` and prefix the result with `/`.",
        "`\"/\" + [].join(\"/\")` is `\"/\"`, which handles the root route for free.",
      ],
      tests: [
        { description: "single route", call: `buildRoutes([{ name: "UsersController", prefix: "users", routes: [{ method: "GET", path: ":id", handler: "findOne" }] }])`, expected: ["GET /users/:id -> UsersController.findOne"] },
        { description: "empty path maps to the prefix", call: `buildRoutes([{ name: "UsersController", prefix: "users", routes: [{ method: "GET", path: "", handler: "findAll" }, { method: "POST", path: "/", handler: "create" }] }])`, expected: ["GET /users -> UsersController.findAll", "POST /users -> UsersController.create"] },
        { description: "root controller", call: `buildRoutes([{ name: "AppController", prefix: "", routes: [{ method: "GET", path: "", handler: "health" }] }])`, expected: ["GET / -> AppController.health"] },
        { description: "messy slashes are normalised", call: `buildRoutes([{ name: "A", prefix: "/api/v1/", routes: [{ method: "DELETE", path: "/orders//:id/", handler: "remove" }] }, { name: "B", prefix: "b", routes: [] }])`, expected: ["DELETE /api/v1/orders/:id -> A.remove"], hidden: true },
      ],
      solution: `function buildRoutes(controllers) {
  const result = [];
  for (const ctrl of controllers) {
    for (const route of ctrl.routes) {
      const segments = (ctrl.prefix + "/" + route.path).split("/").filter(Boolean);
      result.push(route.method + " /" + segments.join("/") + " -> " + ctrl.name + "." + route.handler);
    }
  }
  return result;
}`,
      explanation: "Nest's `RoutesResolver` does the same: it concatenates the global prefix, the controller path and the method path, and normalises slashes (via its `addLeadingSlash` / path utilities) before registering the route with the HTTP adapter. Splitting on `/` and filtering empty segments handles every combination of leading, trailing and doubled slashes.",
    },
    {
      kind: "code",
      id: "resolve-order",
      title: "Instantiation order of providers",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `instantiationOrder(deps)` where `deps` maps a provider name to the names of its constructor dependencies, e.g. `{ OrdersService: [\"PrismaService\", \"Logger\"], PrismaService: [], Logger: [] }`. Return the order in which a DI container would create each provider exactly once: visit providers in object key order and create each provider's dependencies (in listed order) before the provider itself. If a dependency is not a key in `deps`, throw an `Error` with message `Cannot resolve X` where X is the missing name.",
      requirements: ["Each provider appears once", "Dependencies come before dependents", "Throw `Cannot resolve <name>` for unknown dependencies"],
      input: `instantiationOrder({ OrdersService: ["PrismaService", "Logger"], PrismaService: [], Logger: [] })`,
      expectedOutput: `["PrismaService", "Logger", "OrdersService"]`,
      starter: `function instantiationOrder(deps) {
  return Object.keys(deps);
}
`,
      hints: [
        "Use a depth-first function `visit(name)` and a `Set` of already-created names.",
        "In `visit`, first check that `name` exists in `deps`; then visit every dependency; then push `name`.",
        "Loop over `Object.keys(deps)` calling `visit` so that providers nobody depends on are still created.",
      ],
      tests: [
        { description: "dependencies first", call: `instantiationOrder({ OrdersService: ["PrismaService", "Logger"], PrismaService: [], Logger: [] })`, expected: ["PrismaService", "Logger", "OrdersService"] },
        { description: "shared dependency created once", call: `instantiationOrder({ A: ["C"], B: ["C"], C: [] })`, expected: ["C", "A", "B"] },
        { description: "missing dependency throws", call: `(() => { try { instantiationOrder({ A: ["Missing"] }); return "no error"; } catch (e) { return e.message; } })()`, expected: "Cannot resolve Missing" },
        { description: "deep chain", call: `instantiationOrder({ Controller: ["Service"], Service: ["Repo"], Repo: ["Db"], Db: [] })`, expected: ["Db", "Repo", "Service", "Controller"], hidden: true },
      ],
      solution: `function instantiationOrder(deps) {
  const created = new Set();
  const order = [];
  function visit(name) {
    if (!(name in deps)) throw new Error("Cannot resolve " + name);
    if (created.has(name)) return;
    for (const dep of deps[name]) visit(dep);
    created.add(name);
    order.push(name);
  }
  for (const name of Object.keys(deps)) visit(name);
  return order;
}`,
      explanation: "This is a depth-first topological sort, the same strategy Nest's injector uses: before constructing a class it recursively resolves each constructor parameter, caching results so singletons are created once. (Cycles would recurse forever here; Nest detects them and asks you to use `forwardRef()`, covered in the Modules lesson.)",
    },
  ],

  quiz: [
    {
      id: "q-platform",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which HTTP platform does a new NestJS 11 application use by default?",
      options: ["Fastify", "Express 5", "Express 4", "Node's raw `http` module without any framework"],
      answer: 1,
      optionNotes: ["Fastify is supported through `@nestjs/platform-fastify`, but it is opt-in.", null, "Express 4 was the default before Nest 11.", "Nest always uses a platform adapter."],
      explanation: "`@nestjs/platform-express` is the default adapter, and since NestJS 11 it is built on Express 5.",
    },
    {
      id: "q-decorator-time",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "The `@Get(':id')` decorator runs on every incoming GET request to wrap the handler.",
      answer: false,
      explanation: "Decorators run once at class-definition time and only record metadata. Nest reads it at bootstrap to register routes.",
    },
    {
      id: "q-provider-role",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "You need code that calculates order totals and is used by both an HTTP controller and a queue worker. Where should it live?",
      options: ["In the controller", "In a provider (service) injected where needed", "In `main.ts`", "In a middleware"],
      answer: 1,
      explanation: "Business logic belongs in providers so any consumer (controller, gateway, processor) can inject and reuse it.",
    },
    {
      id: "q-paramtypes",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which `tsconfig.json` compiler option makes TypeScript emit constructor parameter types so Nest can inject by class? (option name only)",
      accepted: ["emitDecoratorMetadata"],
      explanation: "`emitDecoratorMetadata` (together with `experimentalDecorators`) emits `design:paramtypes` metadata for decorated classes.",
    },
    {
      id: "q-v11",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about NestJS 11 are true? (Select all that apply)",
      options: ["It requires Node.js 20 or newer", "Bare `'*'` wildcard routes work exactly as in Express 4", "`ConsoleLogger` can emit JSON logs", "Termination lifecycle hooks run in reverse module order"],
      answers: [0, 2, 3],
      explanation: "Nest 11 requires Node 20+, adds JSON logging and reverses termination hook order. With Express 5, wildcards must be named, e.g. `'*splat'`.",
    },
  ],

  recap: [
    "NestJS is a structured framework on top of Express 5 (default) or Fastify, connected through a platform adapter.",
    "Modules group code; controllers handle transport; providers hold logic and are injected by the IoC container.",
    "Decorators only record metadata; Nest reads it once at bootstrap to build the DI graph and routes.",
    "Dependencies are created before dependents and are singletons by default.",
    "NestJS 11 requires Node 20+, uses Express 5 and reverses termination hook order.",
  ],

  flashcards: [
    { id: "fc-ioc", kind: "definition", front: "What is Inversion of Control in Nest?", back: "The framework creates your classes and calls your methods; you declare dependencies instead of constructing them." },
    { id: "fc-triad", kind: "concept", front: "Module vs controller vs provider?", back: "Module: unit of encapsulation. Controller: maps requests to handlers. Provider: injectable class/value with logic." },
    { id: "fc-adapter", kind: "concept", front: "What is a platform adapter?", back: "The bridge between Nest and the HTTP library: `@nestjs/platform-express` (default) or `@nestjs/platform-fastify`." },
    { id: "fc-bootstrap", kind: "syntax", front: "How do you start a Nest app?", back: "`const app = await NestFactory.create(AppModule); await app.listen(3000);`" },
    { id: "fc-import-type", kind: "mistake", front: "Why does `import type { Service }` break injection?", back: "Type-only imports are erased, so no `design:paramtypes` metadata can reference the class." },
  ],

  references: [
    { label: "NestJS: First steps", url: "https://docs.nestjs.com/first-steps" },
    { label: "NestJS: Platform agnosticism", url: "https://docs.nestjs.com/techniques/performance" },
    { label: "NestJS: Migration guide (v11)", url: "https://docs.nestjs.com/migration-guide" },
    { label: "TypeScript: Decorators", url: "https://www.typescriptlang.org/docs/handbook/decorators.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Project structure and the Nest CLI                               */
/* -------------------------------------------------------------------------- */

const projectStructureCli: Lesson = {
  slug: "project-structure-cli",
  title: "Project Structure, the Nest CLI and Code Organisation",
  level: "beginner",
  minutes: 25,
  summary: "Generate a project with the Nest CLI, understand every file it creates, and organise a growing codebase by feature module.",
  objectives: [
    "Create a project and generate resources with the Nest CLI",
    "Explain the purpose of `main.ts`, `app.module.ts`, `nest-cli.json` and `tsconfig.json`",
    "Organise code by feature module with a shared `common` area",
    "Recognise and avoid cross-module coupling and circular imports",
  ],
  keyConcepts: ["Nest CLI", "Schematics", "Feature module", "Barrel files", "nest-cli.json", "Monorepo mode", "SWC builder"],

  what: `The **Nest CLI** (\`@nestjs/cli\`) scaffolds projects and generates code from **schematics** (templates). \`nest new shop-api\` creates a ready-to-run TypeScript project with a root module, a sample controller and service, unit and e2e test setup, ESLint and Prettier.

**Project structure** is how you arrange files as the application grows. Nest's convention is **one folder per feature module** (\`src/orders\`, \`src/users\`), each containing that feature's module, controller, service, DTOs, entities and tests, plus a small \`common\` (or \`shared\`) area for cross-cutting pieces such as guards, filters and decorators.`,

  why: `Structure decides how expensive change is. In a layer-first layout (\`controllers/\`, \`services/\`, \`models/\`), adding one feature touches five folders and nothing stops any file from importing any other. In a feature-first layout, everything about orders is in \`src/orders\`, the module's \`exports\` define its public API, and deleting or extracting a feature is a folder operation.

The CLI matters because it keeps naming and wiring consistent across the team: \`nest g resource orders\` creates the files *and* registers the new module in \`AppModule\`, so nothing is forgotten.`,

  how: `\`nest generate <schematic> <name>\` runs an Angular-devkit schematic that:

1. Converts the name to **kebab-case** for files (\`OrderItems\` → \`order-items\`) and **PascalCase** for classes (\`OrderItemsService\`).
2. Writes files using the suffix convention \`<name>.<type>.ts\` (\`orders.controller.ts\`, \`orders.service.ts\`, \`orders.module.ts\`, \`*.spec.ts\`).
3. **Updates the nearest module**: it adds the new controller/provider to the \`@Module()\` metadata of the closest module file, or adds a new module to the parent's \`imports\`.

\`nest build\` compiles with \`tsc\` (or **SWC** with \`--builder swc\`/\`"builder": "swc"\`, which is much faster), copies assets listed in \`nest-cli.json\`, and outputs to \`dist/\`. \`nest start --watch\` rebuilds and restarts on change. In production you run the compiled \`node dist/main.js\`.`,

  subtopics: [
    {
      title: "Files created by `nest new`",
      body: `| File | Purpose |
|---|---|
| \`src/main.ts\` | Entry point: creates the app with \`NestFactory\`, applies global setup (pipes, prefix, CORS), calls \`listen\` |
| \`src/app.module.ts\` | Root module: imports every feature module and global infrastructure (config, database) |
| \`src/app.controller.ts\` / \`app.service.ts\` | Sample code you usually delete or turn into a health endpoint |
| \`test/app.e2e-spec.ts\` | End-to-end test that boots the app and calls it with supertest |
| \`nest-cli.json\` | CLI configuration: \`sourceRoot\`, compiler options, assets, plugins, monorepo projects |
| \`tsconfig.json\` / \`tsconfig.build.json\` | Compiler options; \`experimentalDecorators\` and \`emitDecoratorMetadata\` must be \`true\` |`,
    },
    {
      title: "Generating code with schematics",
      body: `The most useful generators are \`module\` (\`mo\`), \`controller\` (\`co\`), \`service\` (\`s\`), \`guard\` (\`gu\`), \`interceptor\` (\`itc\`), \`pipe\` (\`pi\`), \`filter\` (\`f\`), \`middleware\` (\`mi\`), \`decorator\` (\`d\`), \`gateway\` (\`ga\`) and \`resource\` (\`res\`). \`resource\` asks which transport you want (REST, GraphQL, microservice, WebSockets) and generates a full CRUD skeleton with DTOs and an entity class. Use \`--dry-run\` (\`-d\`) to preview and \`--no-spec\` to skip test files.`,
      code: {
        language: "bash",
        code: `npm i -g @nestjs/cli
nest new shop-api --package-manager npm --strict
cd shop-api
nest g resource orders --no-spec      # REST CRUD: module, controller, service, dto/, entities/
nest g module common/health           # nested path: src/common/health/health.module.ts
nest g guard auth/roles --flat        # --flat: no extra folder
nest g service orders -d              # dry run: show what would change`,
      },
    },
    {
      title: "Feature-first layout",
      body: `A structure that scales to dozens of modules:

\`\`\`text
src/
  main.ts
  app.module.ts
  config/                  configuration schema and typed config factories
  common/                  cross-cutting: decorators/, filters/, guards/, interceptors/, pipes/
  prisma/                  PrismaModule + PrismaService (infrastructure)
  auth/                    auth.module.ts, auth.controller.ts, auth.service.ts, strategies/, dto/
  users/
  orders/
    orders.module.ts
    orders.controller.ts
    orders.service.ts
    orders.repository.ts
    dto/create-order.dto.ts
    entities/order.entity.ts
    orders.service.spec.ts
test/
  orders.e2e-spec.ts
\`\`\`

Rules of thumb: a feature folder only imports another feature through that feature's **module exports** (inject \`UsersService\`, never reach into \`users/internal/...\`); \`common/\` must not import from feature folders; infrastructure modules (\`prisma\`, \`config\`) are imported by features, never the other way round.`,
    },
    {
      title: "nest-cli.json, SWC and monorepo mode",
      body: `\`nest-cli.json\` controls compilation. \`"builder": "swc"\` swaps \`tsc\` for the Rust-based SWC compiler (often 10–20× faster builds; type checking can run separately with \`"typeCheck": true\`). \`"plugins": ["@nestjs/swagger"]\` enables the Swagger CLI plugin that infers API metadata from DTOs. \`"assets"\` copies non-TS files (email templates, \`.proto\` files) into \`dist\`.

**Monorepo mode** (\`nest g app worker\`, \`nest g library shared\`) turns the workspace into multiple applications (\`apps/api\`, \`apps/worker\`) and libraries (\`libs/shared\`) that share one \`node_modules\` and are imported through path aliases such as \`@app/shared\`. It suits an API plus a background worker that share domain code.`,
      code: {
        language: "json",
        filename: "nest-cli.json",
        code: `{
  "$schema": "https://json.schemastore.org/nest-cli",
  "collection": "@nestjs/schematics",
  "sourceRoot": "src",
  "compilerOptions": {
    "builder": "swc",
    "typeCheck": true,
    "deleteOutDir": true,
    "assets": [{ "include": "mail/templates/**/*.hbs", "watchAssets": true }],
    "plugins": ["@nestjs/swagger"]
  }
}`,
      },
    },
  ],

  syntax: {
    body: "A production-style `main.ts`: everything global is configured here, before `listen`.",
    code: {
      language: "typescript",
      filename: "src/main.ts",
      code: `import { ValidationPipe, VersioningType } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.setGlobalPrefix("api");                                   // /api/...
  app.enableVersioning({ type: VersioningType.URI });           // /api/v1/...
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableCors({ origin: ["https://shop.example.com"] });
  app.enableShutdownHooks();                                    // run onModuleDestroy etc. on SIGTERM

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();`,
    },
  },

  examples: [
    {
      id: "naming-convention",
      title: "How the CLI derives file and class names",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function kebab(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2") // OrderItems -> Order-Items
    .replace(/[\\s_]+/g, "-")
    .toLowerCase();
}
function pascal(name) {
  return kebab(name).split("-").map((p) => p[0].toUpperCase() + p.slice(1)).join("");
}

const name = "OrderItems";
for (const type of ["module", "controller", "service"]) {
  const cls = pascal(name) + type[0].toUpperCase() + type.slice(1);
  console.log("src/" + kebab(name) + "/" + kebab(name) + "." + type + ".ts  ->  " + cls);
}`,
      expectedOutput: `src/order-items/order-items.module.ts  ->  OrderItemsModule
src/order-items/order-items.controller.ts  ->  OrderItemsController
src/order-items/order-items.service.ts  ->  OrderItemsService`,
      explanation: "Schematics normalise names in exactly this way, so `nest g s orderItems`, `nest g s order-items` and `nest g s OrderItems` all produce the same files. Consistent names make files easy to find and let tools (and teammates) predict where code lives.",
    },
    {
      id: "generated-resource",
      title: "What `nest g resource orders` generates",
      level: "intermediate",
      language: "typescript",
      filename: "src/orders/orders.controller.ts (generated)",
      code: `import { Controller, Get, Post, Body, Patch, Param, Delete } from "@nestjs/common";
import { OrdersService } from "./orders.service";
import { CreateOrderDto } from "./dto/create-order.dto";
import { UpdateOrderDto } from "./dto/update-order.dto";

@Controller("orders")
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  create(@Body() createOrderDto: CreateOrderDto) {
    return this.ordersService.create(createOrderDto);
  }

  @Get()
  findAll() {
    return this.ordersService.findAll();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.ordersService.findOne(+id);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() updateOrderDto: UpdateOrderDto) {
    return this.ordersService.update(+id, updateOrderDto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.ordersService.remove(+id);
  }
}
// Also generated: orders.module.ts, orders.service.ts, dto/create-order.dto.ts,
// dto/update-order.dto.ts (PartialType of Create), entities/order.entity.ts,
// and OrdersModule is added to AppModule.imports.`,
      explanation: "The generated skeleton is a starting point, not production code: `+id` converts the string param manually (prefer `ParseIntPipe` or `ParseUUIDPipe`), and DTOs are empty classes until you add validation decorators. Later lessons replace each of these shortcuts.",
    },
    {
      id: "boundary-check",
      title: "Detecting forbidden imports between layers",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Simple architecture rule checker, similar to what eslint-plugin-boundaries
// or dependency-cruiser enforce in CI.
const files = {
  "src/common/guards/roles.guard.ts": ["src/common/decorators/roles.decorator.ts"],
  "src/orders/orders.service.ts": ["src/users/users.service.ts", "src/prisma/prisma.service.ts"],
  "src/users/users.service.ts": ["src/prisma/prisma.service.ts"],
  "src/common/filters/http.filter.ts": ["src/orders/orders.service.ts"], // violation
  "src/orders/orders.controller.ts": ["src/users/internal/password.util.ts"], // violation
};

function layerOf(path) {
  return path.split("/")[1]; // "common", "orders", "users", "prisma"
}

for (const [file, imports] of Object.entries(files)) {
  for (const target of imports) {
    if (layerOf(file) === "common" && !["common", "prisma"].includes(layerOf(target))) {
      console.log("common must not depend on features: " + file + " -> " + target);
    }
    if (target.includes("/internal/") && layerOf(file) !== layerOf(target)) {
      console.log("private file of another feature: " + file + " -> " + target);
    }
  }
}`,
      expectedOutput: `common must not depend on features: src/common/filters/http.filter.ts -> src/orders/orders.service.ts
private file of another feature: src/orders/orders.controller.ts -> src/users/internal/password.util.ts`,
      explanation: "Nest's module system prevents *injection* of non-exported providers, but TypeScript will happily let any file `import` any other file. Automated boundary rules in CI keep the feature-first structure honest as the team grows.",
    },
    {
      id: "app-module-real",
      title: "Real-world: a root module for the order-management API",
      level: "real-world",
      language: "typescript",
      filename: "src/app.module.ts",
      code: `import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { PrismaModule } from "./prisma/prisma.module";
import { AuthModule } from "./auth/auth.module";
import { UsersModule } from "./users/users.module";
import { ProductsModule } from "./products/products.module";
import { OrdersModule } from "./orders/orders.module";
import { HealthModule } from "./health/health.module";
import { validateEnv } from "./config/env.validation";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }), // infrastructure first
    PrismaModule,
    AuthModule,
    UsersModule,
    ProductsModule,
    OrdersModule,
    HealthModule,
  ],
})
export class AppModule {}`,
      explanation: "In a mature app the root module only *composes* other modules; it has no controllers or providers of its own. Reading `AppModule` tells you every capability the application has. This is the skeleton of the capstone project at the end of the course.",
    },
  ],

  internals: `### What the CLI really does

- \`nest new\` copies the \`application\` schematic from \`@nestjs/schematics\`, then installs dependencies.
- \`nest generate\` runs a schematic against a **virtual file tree**: it computes changes, then commits them atomically (which is why \`--dry-run\` can show changes without touching disk). To register a class in a module it parses the module file into a TypeScript AST and inserts the identifier into the right array of the \`@Module()\` decorator, plus the import statement.
- \`nest build\` reads \`nest-cli.json\`, runs the chosen compiler (\`tsc\`, \`swc\` or \`webpack\`), then copies assets. With \`tsc\`, CLI plugins such as \`@nestjs/swagger\` hook into the compiler as **transformers** that add decorator metadata at compile time.
- \`nest start\` is \`nest build\` followed by \`node dist/main\`; \`--watch\` uses the compiler's watch mode and restarts the process on every successful build.

### Why decorator settings matter

\`experimentalDecorators: true\` enables the legacy (TypeScript) decorator implementation that Nest uses; the newer TC39 standard decorators do **not** support parameter decorators like \`@Body()\` and do not emit \`design:paramtypes\`. Keep both \`experimentalDecorators\` and \`emitDecoratorMetadata\` enabled in Nest projects.`,

  mistakes: [
    {
      title: "Layer-first folders that grow without boundaries",
      explanation: "`src/controllers`, `src/services`, `src/entities` makes every feature span many folders and invites accidental coupling. Group by feature and expose only what the module exports.",
    },
    {
      title: "Running `nest start` (ts-node style) in production",
      explanation: "Production containers should run the compiled output with plain Node so startup is fast and no compiler is needed at runtime.",
      wrong: { language: "dockerfile", code: `CMD ["npx", "nest", "start"]` },
      right: { language: "dockerfile", code: `RUN npm run build\nCMD ["node", "dist/main.js"]` },
    },
    {
      title: "Disabling decorator options in tsconfig",
      explanation: "Copying a generic `tsconfig.json` without `experimentalDecorators` and `emitDecoratorMetadata` leads to runtime DI failures that are hard to diagnose. Keep the options the CLI generated.",
      wrong: { language: "json", code: `{ "compilerOptions": { "target": "ES2023", "strict": true } }` },
      right: { language: "json", code: `{ "compilerOptions": { "target": "ES2023", "strict": true, "experimentalDecorators": true, "emitDecoratorMetadata": true } }` },
    },
  ],

  bestPractices: [
    "Use `nest g` so naming and module registration stay consistent; review the diff it makes.",
    "Structure by feature module; keep cross-cutting code in `common/` and infrastructure in its own modules.",
    "Keep `main.ts` small: global prefix, versioning, global pipes, CORS, shutdown hooks, then `listen`.",
    "Enable the SWC builder for fast local builds and run type checking in CI.",
    "Enforce module boundaries with lint rules (e.g. eslint-plugin-boundaries or dependency-cruiser).",
    "Use monorepo mode when an API and a worker share domain code; otherwise stay with a single app.",
  ],

  interview: [
    {
      question: "How would you structure a NestJS application with 30 features?",
      answer: "Feature-first: one module per bounded capability (orders, payments, users), each owning its controller, services, DTOs, persistence and tests, exposing a minimal API through `exports`. Shared infrastructure (config, database, logging) lives in its own modules, often global; cross-cutting pipeline pieces live in `common/`. Boundary rules in CI prevent deep imports. If parts need independent deployment, monorepo mode with `apps/` and `libs/` lets you split processes without duplicating code.",
      level: "intermediate",
    },
    {
      question: "What does `nest g resource` do beyond creating files?",
      answer: "It generates a CRUD controller, service, DTOs (with `UpdateDto` as `PartialType(CreateDto)`) and an entity for the chosen transport, and it edits the parent module file's AST to add the new module to `imports`. It is a scaffold: you still add validation, persistence and proper param parsing.",
      level: "beginner",
    },
    {
      question: "Why does Nest require `experimentalDecorators` rather than standard decorators?",
      answer: "Nest relies on parameter decorators (`@Body()`, `@Param()`, `@Inject()`) and on TypeScript's `design:paramtypes` emission, which only exist in the legacy experimental decorator implementation. TC39 standard decorators (TypeScript 5.0+) do not support parameter decorators or metadata emission in that form.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "schematic-files",
      title: "Predict the files a schematic creates",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `generatedFiles(name, types, flat)` that returns the file paths the Nest CLI would create under `src/`. `name` may be PascalCase, camelCase or kebab-case; convert it to kebab-case. `types` is an array such as `[\"module\", \"controller\"]`. When `flat` is false, files go into a folder named after the resource: `src/order-items/order-items.module.ts`. When `flat` is true, there is no folder: `src/order-items.module.ts`.",
      requirements: ["Convert names to kebab-case", "One path per type, in the given order", "Respect the `flat` flag"],
      input: `generatedFiles("OrderItems", ["service"], false)`,
      expectedOutput: `["src/order-items/order-items.service.ts"]`,
      starter: `function generatedFiles(name, types, flat) {
  return types.map((t) => "src/" + name + "." + t + ".ts");
}
`,
      hints: [
        "Insert a dash between a lowercase letter or digit and an uppercase letter, then lowercase everything.",
        "`name.replace(/([a-z0-9])([A-Z])/g, \"$1-$2\").toLowerCase()`.",
        "Build the folder part as `flat ? \"\" : kebab + \"/\"`.",
      ],
      tests: [
        { description: "PascalCase, not flat", call: `generatedFiles("OrderItems", ["service"], false)`, expected: ["src/order-items/order-items.service.ts"] },
        { description: "multiple types", call: `generatedFiles("users", ["module", "controller", "service"], false)`, expected: ["src/users/users.module.ts", "src/users/users.controller.ts", "src/users/users.service.ts"] },
        { description: "flat camelCase", call: `generatedFiles("rolesGuard", ["guard"], true)`, expected: ["src/roles-guard.guard.ts"] },
        { description: "already kebab-case", call: `generatedFiles("order-items", ["module"], false)`, expected: ["src/order-items/order-items.module.ts"], hidden: true },
      ],
      solution: `function generatedFiles(name, types, flat) {
  const kebab = name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  const folder = flat ? "" : kebab + "/";
  return types.map((t) => "src/" + folder + kebab + "." + t + ".ts");
}`,
      explanation: "Schematics normalise names with a dasherize function and append the schematic type as a suffix. Predictable names (`*.service.ts`, `*.controller.ts`) are also what test runners and lint rules rely on, e.g. Jest's default `.*\\.spec\\.ts$` pattern.",
    },
    {
      kind: "code",
      id: "module-cycle",
      title: "Find a circular module import",
      difficulty: "medium",
      language: "javascript",
      prompt: "Circular module imports (OrdersModule imports UsersModule which imports OrdersModule) make Nest fail with an `undefined` module error unless you use `forwardRef()`. Write `findCycle(graph)` where `graph` maps a module name to the modules it imports. Return the first cycle found as an array that starts and ends with the same module (e.g. `[\"A\", \"B\", \"A\"]`), exploring modules in key order and imports in listed order. Return `null` if there is no cycle.",
      requirements: ["Depth-first search in key order", "Return the cycle path closed with its first module", "Return `null` for acyclic graphs"],
      input: `findCycle({ OrdersModule: ["UsersModule"], UsersModule: ["OrdersModule"] })`,
      expectedOutput: `["OrdersModule", "UsersModule", "OrdersModule"]`,
      starter: `function findCycle(graph) {
  return null;
}
`,
      hints: [
        "Keep the current DFS path in an array; a cycle exists when you visit a module that is already on the path.",
        "When you detect it, slice the path from the first occurrence of that module and append the module again.",
        "Track fully explored modules in a `done` set so you do not re-explore them.",
      ],
      tests: [
        { description: "two-module cycle", call: `findCycle({ OrdersModule: ["UsersModule"], UsersModule: ["OrdersModule"] })`, expected: ["OrdersModule", "UsersModule", "OrdersModule"] },
        { description: "acyclic graph", call: `findCycle({ AppModule: ["OrdersModule", "UsersModule"], OrdersModule: ["PrismaModule"], UsersModule: ["PrismaModule"], PrismaModule: [] })`, expected: null },
        { description: "cycle not starting at the root", call: `findCycle({ App: ["A"], A: ["B"], B: ["C"], C: ["A"] })`, expected: ["A", "B", "C", "A"] },
        { description: "self import", call: `findCycle({ X: ["X"] })`, expected: ["X", "X"], hidden: true },
      ],
      solution: `function findCycle(graph) {
  const done = new Set();
  const path = [];
  function dfs(node) {
    const idx = path.indexOf(node);
    if (idx !== -1) return [...path.slice(idx), node];
    if (done.has(node)) return null;
    path.push(node);
    for (const next of graph[node] ?? []) {
      const cycle = dfs(next);
      if (cycle) return cycle;
    }
    path.pop();
    done.add(node);
    return null;
  }
  for (const node of Object.keys(graph)) {
    const cycle = dfs(node);
    if (cycle) return cycle;
  }
  return null;
}`,
      explanation: "A module on the current DFS path that is reached again closes a cycle. Nest hits the same situation at import time: when `orders.module.ts` and `users.module.ts` import each other, one of them sees the other as `undefined` because the JS module has not finished evaluating. The proper fix is usually to extract the shared piece into a third module; `forwardRef(() => UsersModule)` is the escape hatch.",
    },
    {
      kind: "self-check",
      id: "plan-structure",
      title: "Design the folder structure for a library API",
      difficulty: "medium",
      language: "text",
      prompt: "A library management API has: members (sign-up, profile), books (catalogue, search), loans (borrow, return, overdue fines), JWT authentication, a nightly job that emails overdue reminders and a PostgreSQL database via Prisma. Write the `src/` tree you would create and list which modules import which.",
      requirements: ["One folder per feature module", "Shared infrastructure separated from features", "State the import relationships"],
      hints: ["Start with the nouns: members, books, loans.", "Authentication and the database are infrastructure other modules depend on.", "Where does the nightly job live, and what does it need to inject?"],
      checklist: [
        "Feature modules: `members/`, `books/`, `loans/`, `auth/`, each with module, controller, service, dto/",
        "Infrastructure: `prisma/` (PrismaModule exporting PrismaService) and `config/`",
        "Cross-cutting code (guards, decorators, filters) in `common/` with no imports from features",
        "LoansModule imports BooksModule and MembersModule (through their exported services), not their internal files",
        "The overdue job lives in `loans/` (or a `jobs/` module) and injects LoansService plus a mail service",
        "AppModule only composes modules",
      ],
      solution: `src/
  main.ts
  app.module.ts            imports: ConfigModule, PrismaModule, AuthModule, MembersModule, BooksModule, LoansModule, MailModule
  config/                  env validation
  prisma/                  PrismaModule (global, exports PrismaService)
  common/                  decorators/current-user.decorator.ts, guards/roles.guard.ts, filters/
  auth/                    AuthModule imports MembersModule, JwtModule; strategies/jwt.strategy.ts
  members/                 MembersModule exports MembersService
  books/                   BooksModule exports BooksService
  loans/                   LoansModule imports BooksModule, MembersModule, MailModule
    loans.controller.ts
    loans.service.ts
    overdue.scheduler.ts   @Cron job injecting LoansService and MailService
  mail/                    MailModule exports MailService`,
      explanation: "Features depend on infrastructure and on each other's exported services, never on internals. The dependency arrows all point one way (loans → books/members → prisma), which keeps the graph acyclic and makes each module testable in isolation.",
    },
  ],

  quiz: [
    {
      id: "q-generate-registers",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`nest g service orders` both creates `orders.service.ts` and adds `OrdersService` to the nearest module's `providers`.",
      answer: true,
      explanation: "Schematics edit the nearest module file's `@Module()` metadata so the new provider is registered automatically.",
    },
    {
      id: "q-flat",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "Which file does `nest g guard auth/roles --flat --no-spec` create?",
      options: ["src/auth/roles/roles.guard.ts", "src/auth/roles.guard.ts", "src/roles.guard.ts", "src/auth/roles.guard.spec.ts"],
      answer: 1,
      optionNotes: ["Without `--flat`, a `roles/` folder would be created.", null, "The `auth/` path segment is kept.", "`--no-spec` skips the spec file."],
      explanation: "`--flat` places the file directly in the given path instead of creating a folder named after the element.",
    },
    {
      id: "q-structure",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`OrdersService` needs to look up users. What is the correct way to access `UsersService`?",
      options: [
        "Import `users/users.service.ts` and call `new UsersService()`",
        "Export `UsersService` from `UsersModule`, import `UsersModule` in `OrdersModule`, and inject it",
        "Add `UsersService` to `OrdersModule.providers` as well",
        "Make every module global",
      ],
      answer: 1,
      optionNotes: ["Manual instantiation bypasses DI and its dependencies.", null, "This creates a *second* instance with its own dependencies, breaking the singleton.", "Global modules hide dependencies and should be reserved for infrastructure."],
      explanation: "Modules communicate through exports and imports. Re-registering a provider creates a separate instance.",
    },
    {
      id: "q-swc",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the `nest-cli.json` setting to use the faster Rust-based compiler: `\"compilerOptions\": { \"builder\": \"___\" }`",
      accepted: ["swc"],
      explanation: "`\"builder\": \"swc\"` switches compilation to SWC; add `\"typeCheck\": true` to keep type checking.",
    },
  ],

  recap: [
    "`nest new` scaffolds a project; `nest g <schematic>` generates code and registers it in the nearest module.",
    "`main.ts` configures global behaviour; `AppModule` composes feature modules.",
    "Organise by feature module; keep `common/` and infrastructure modules free of feature imports.",
    "`nest-cli.json` controls the builder (tsc/SWC), assets, plugins and monorepo projects.",
    "Keep `experimentalDecorators` and `emitDecoratorMetadata` enabled.",
  ],

  flashcards: [
    { id: "fc-resource", kind: "syntax", front: "Generate a full REST CRUD feature?", back: "`nest g resource orders` (choose REST API, generate CRUD entry points)." },
    { id: "fc-feature-first", kind: "concept", front: "Feature-first vs layer-first?", back: "Feature-first groups everything about one capability in one folder/module; layer-first splits by technical role and couples features." },
    { id: "fc-monorepo", kind: "definition", front: "What is Nest monorepo mode?", back: "A workspace with multiple `apps/` and shared `libs/` built by one CLI, sharing `node_modules`." },
    { id: "fc-prod-run", kind: "mistake", front: "How should production start a Nest app?", back: "Build once (`nest build`) and run `node dist/main.js`, not `nest start`." },
  ],

  references: [
    { label: "NestJS CLI overview", url: "https://docs.nestjs.com/cli/overview" },
    { label: "NestJS CLI: usages (generate)", url: "https://docs.nestjs.com/cli/usages" },
    { label: "NestJS: Monorepo mode", url: "https://docs.nestjs.com/cli/monorepo" },
    { label: "NestJS: SWC recipe", url: "https://docs.nestjs.com/recipes/swc" },
  ],
};

const fundamentals: Module = {
  slug: "fundamentals",
  title: "NestJS Fundamentals and Project Structure",
  level: "beginner",
  introduction: "This module explains what NestJS is, what it adds to Express and Fastify, and what happens between `NestFactory.create()` and your first handled request. You will then generate a project with the Nest CLI and learn the feature-first structure used for the rest of the course and in the capstone order-management API.",
  objectives: [
    "Explain NestJS's architecture: modules, controllers, providers and the IoC container",
    "Describe how decorators and metadata drive bootstrapping",
    "Use the Nest CLI to create projects and generate resources",
    "Organise a codebase by feature module with clear boundaries",
  ],
  lessons: [nestjsArchitecture, projectStructureCli],
  quiz: [
    {
      id: "m1-triad",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which building block maps incoming HTTP requests to handler methods?",
      options: ["Module", "Controller", "Provider", "Pipe"],
      answer: 1,
      explanation: "Controllers declare routes with method decorators and delegate work to providers.",
    },
    {
      id: "m1-boot",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "When does Nest detect a missing provider dependency?",
      options: ["On the first request that needs it", "At bootstrap, when the injector resolves the module graph", "Only in production", "Never; it injects `undefined`"],
      answer: 1,
      explanation: "The injector instantiates all (default-scoped) providers during `NestFactory.create()`, so missing dependencies fail fast at startup.",
    },
    {
      id: "m1-express5",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In NestJS 11 with Express 5, a route path containing a bare `*` wildcard should be rewritten with a named wildcard such as `*splat`.",
      answer: true,
      explanation: "Express 5's path-to-regexp v8 requires named wildcards (`*splat` or `{*splat}` to also match the root).",
    },
    {
      id: "m1-common",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A filter in `src/common/filters` imports `OrdersService` from `src/orders`. What is the problem?",
      options: ["Nothing", "Shared code now depends on a feature, creating coupling and possible cycles", "Filters cannot import anything", "It will not compile"],
      answer: 1,
      explanation: "Cross-cutting code must stay independent of features; otherwise every feature that uses the filter transitively depends on orders.",
    },
  ],
  assignment: {
    title: "Scaffold the bookstore API skeleton",
    brief: "Create a new Nest 11 project for a bookstore and lay out its feature-first structure with the CLI, then document the bootstrap sequence you observe in the logs.",
    requirements: [
      "Create the project with `nest new bookstore-api --strict` and switch the builder to SWC",
      "Generate `books`, `authors` and `orders` resources (REST) and a `common` folder with one guard",
      "Configure `main.ts` with a global `api` prefix, URI versioning, a global `ValidationPipe` and shutdown hooks",
      "Write a short `ARCHITECTURE` section in the README listing each module and what it imports/exports",
    ],
    acceptanceCriteria: [
      "`npm run start:dev` logs `Mapped {/api/v1/books, GET} route` style lines for every generated endpoint",
      "`OrdersModule` accesses `BooksService` only through `BooksModule` exports",
      "No file in `src/common` imports from a feature folder",
      "`npm run build && node dist/main.js` starts the app",
    ],
    stretchGoals: ["Switch to the Fastify adapter and confirm every endpoint still works", "Add a dependency-cruiser rule that fails CI on `common -> feature` imports"],
  },
  summary: [
    "NestJS adds modules, DI and a structured request pipeline on top of Express 5 or Fastify.",
    "Decorators record metadata; bootstrap reads it to build the DI graph and route table.",
    "The CLI generates consistently named code and wires it into modules.",
    "Feature-first structure with explicit exports keeps large codebases maintainable.",
  ],
};

export default fundamentals;
