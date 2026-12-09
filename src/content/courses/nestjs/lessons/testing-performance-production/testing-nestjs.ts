import type { Lesson } from "@/types/content";

const testingNestjs: Lesson = {
  slug: "testing-nestjs",
  title: "Testing NestJS Applications: Unit, Integration and E2E",
  level: "expert",
  minutes: 55,
  summary: "Build a fast, trustworthy test suite for a Nest API: unit tests with the testing module and mocks, isolated tests for guards, pipes and interceptors, and e2e tests with supertest against a real PostgreSQL started by Testcontainers.",
  objectives: [
    "Apply the testing pyramid to a Nest API and decide which layer a test belongs to",
    "Build unit tests with `Test.createTestingModule`, `useValue` mocks and `jest.fn()` / `vi.fn()`",
    "Replace providers, guards, interceptors and modules with `overrideProvider`, `overrideGuard`, `overrideInterceptor` and `overrideModule`",
    "Test guards, pipes and interceptors in isolation with a fake `ExecutionContext` and `CallHandler`",
    "Write e2e tests with supertest and a real PostgreSQL 17 from Testcontainers, with a reliable data cleanup strategy",
    "Configure coverage and understand what it does and does not tell you",
  ],
  keyConcepts: ["Testing pyramid", "Test.createTestingModule", "TestingModule", "useValue mock", "overrideProvider / overrideGuard", "jest.fn / vi.fn", "Fake ExecutionContext", "supertest", "app.init()", "Testcontainers", "Data cleanup (truncate / rollback)", "Coverage thresholds"],

  what: `Testing a Nest application means checking behaviour at three levels:

1. **Unit tests** exercise one class (a service, a guard, a pipe) with its collaborators replaced by **test doubles**. Nest's \`@nestjs/testing\` package gives you \`Test.createTestingModule()\`, which builds a real DI container from the metadata you pass, lets you swap providers for mocks, and compiles it into a \`TestingModule\`.
2. **Integration tests** wire several real pieces together, typically a service plus a real database, to verify queries, transactions and constraints that mocks cannot reproduce.
3. **End-to-end (e2e) tests** boot the whole application with \`moduleRef.createNestApplication()\`, then send real HTTP requests with **supertest** to \`app.getHttpServer()\`. The full request pipeline runs: middleware, guards, pipes, interceptors, filters, serialisation.

\`nest new\` scaffolds **Jest** (with \`ts-jest\`) for unit tests (\`*.spec.ts\` next to the code) and a separate e2e config (\`test/jest-e2e.json\`, \`*.e2e-spec.ts\`). **Vitest** is a popular alternative; because esbuild cannot emit decorator metadata, Nest's docs pair it with **SWC** through \`unplugin-swc\`.`,

  why: `Without tests, every refactor of the orders API is a gamble: a renamed DTO field silently breaks clients, a missing \`@UseGuards\` exposes admin endpoints, a Prisma query change returns other customers' orders. Tests are the safety net that lets you upgrade NestJS, Prisma or Node with confidence and deploy several times a day.

Nest's DI makes testing unusually cheap: because classes receive dependencies through constructors, you can hand them fakes without monkey-patching imports. But the framework also adds pitfalls specific to Nest: forgetting \`await app.init()\`, global guards that cannot be overridden because they were registered with \`useClass\`, global pipes configured in \`main.ts\` that are missing in e2e tests, and test databases that leak data between tests and make the suite flaky. This lesson covers those production lessons explicitly.`,

  how: `**The testing module.** \`Test.createTestingModule(metadata)\` returns a \`TestingModuleBuilder\`. The metadata is the same shape as \`@Module()\` (imports, controllers, providers). Before \`.compile()\` you can chain overrides: \`.overrideProvider(PrismaService).useValue(fake)\`, \`.overrideGuard(JwtAuthGuard).useValue({ canActivate: () => true })\`, \`.overrideInterceptor(...)\`, \`.overridePipe(...)\`, \`.overrideFilter(...)\` and \`.overrideModule(RedisModule).useModule(FakeRedisModule)\`. \`compile()\` runs the same scanner and injector as \`NestFactory\` (see Module 02, *Dependency Injection*), so missing providers fail exactly like in production. \`moduleRef.get(OrdersService)\` returns the singleton; \`moduleRef.resolve()\` is needed for REQUEST/TRANSIENT-scoped providers.

**Mocks.** \`jest.fn()\` (or \`vi.fn()\`) creates a function that records its calls and returns configured values (\`mockResolvedValue\`, \`mockReturnValueOnce\`, \`mockImplementation\`). Assertions such as \`toHaveBeenCalledWith\` read the recorded calls.

**E2E.** \`moduleRef.createNestApplication()\` creates the HTTP app; you must apply the same global setup as \`main.ts\` (validation pipe, prefix, versioning), ideally by calling a shared \`configureApp(app)\` function, and then \`await app.init()\` so routes are registered and lifecycle hooks run. supertest binds the server to an ephemeral port per request, so no \`listen()\` is needed.`,

  subtopics: [
    {
      title: "The testing pyramid for a Nest API",
      body: `Many **fast unit tests** at the base (pure domain logic, services with mocked repositories, guards, pipes), fewer **integration tests** in the middle (repositories against a real PostgreSQL, Redis-backed caches, queue processors), and a thin layer of **e2e tests** at the top (critical user journeys through HTTP: register → login → create order → pay).

For APIs the middle layer is often under-used. Mocking Prisma proves your service *calls* \`findMany\` with some arguments; only a real database proves the \`where\` clause returns the right rows, the unique index rejects duplicates and the transaction rolls back. A pragmatic shape for backend services is "testing trophy"-like: a solid integration layer with a real database, unit tests for complex logic, and a handful of e2e flows.

| Layer | Speed | What it catches | Typical tool |
|---|---|---|---|
| Unit | ms | logic bugs, branch coverage | Jest/Vitest + \`createTestingModule\` |
| Integration | 10–100 ms | SQL, constraints, transactions | Testcontainers PostgreSQL |
| E2E | 50–500 ms | wiring, guards, validation, serialisation | supertest + \`createNestApplication\` |`,
    },
    {
      title: "Unit tests with the testing module and useValue mocks",
      body: `Provide the class under test for real and replace its dependencies with plain objects whose methods are \`jest.fn()\`. Type them with \`jest.Mocked<T>\` (or Vitest's \`Mocked<T>\`) so assertions stay type-checked. For large dependency graphs, \`useMocker()\` creates a mock for every token you did not provide, for example with \`createMock()\` from \`@golevelup/ts-jest\`. Reset mocks between tests (\`clearMocks: true\` in the Jest config, or \`jest.clearAllMocks()\` in \`afterEach\`) so call counts do not leak across tests.`,
      code: {
        language: "typescript",
        filename: "src/orders/orders.service.spec.ts",
        code: `describe("OrdersService", () => {
  let service: OrdersService;
  let prisma: { order: { findUnique: jest.Mock; create: jest.Mock } };

  beforeEach(async () => {
    prisma = { order: { findUnique: jest.fn(), create: jest.fn() } };

    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: PaymentsClient, useValue: { charge: jest.fn().mockResolvedValue({ ok: true }) } },
      ],
    }).compile();

    service = moduleRef.get(OrdersService);
  });

  it("throws NotFoundException for an unknown order", async () => {
    prisma.order.findUnique.mockResolvedValue(null);
    await expect(service.findOne("o_404", "u_1")).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.order.findUnique).toHaveBeenCalledWith({ where: { id: "o_404", customerId: "u_1" } });
  });
});`,
      },
    },
    {
      title: "Overriding providers, guards, interceptors and modules",
      body: `When you import a real module (for example \`OrdersModule\`) you do not control its providers directly; use the builder's override methods instead. \`overrideGuard\`, \`overrideInterceptor\`, \`overridePipe\` and \`overrideFilter\` replace enhancers referenced by class in \`@UseGuards()\`/\`@UseInterceptors()\`. \`overrideModule(A).useModule(B)\` swaps a whole module (since Nest 10).

**Global enhancers** registered with \`{ provide: APP_GUARD, useClass: JwtAuthGuard }\` are tricky: \`overrideGuard\` does not reach them. The documented pattern is to register them with \`useExisting\` and also list the class as a provider, so tests can \`overrideProvider(JwtAuthGuard)\`.`,
      code: {
        language: "typescript",
        filename: "test/orders.e2e-spec.ts",
        code: `// app.module.ts: make the global guard overridable
providers: [
  JwtAuthGuard,
  { provide: APP_GUARD, useExisting: JwtAuthGuard },
],

// in the test
const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
  .overrideProvider(JwtAuthGuard)
  .useValue(new FakeAuthGuard({ id: "u_1", role: "CUSTOMER" }))   // sets request.user
  .overrideProvider(PaymentsClient)
  .useValue({ charge: jest.fn().mockResolvedValue({ ok: true, id: "ch_1" }) })
  .overrideInterceptor(CacheInterceptor)
  .useValue({ intercept: (_ctx, next) => next.handle() })          // no caching in tests
  .overrideModule(MailModule)
  .useModule(FakeMailModule)
  .compile();`,
      },
    },
    {
      title: "Testing guards, pipes and interceptors in isolation",
      body: `Enhancers are plain classes, so you can instantiate them directly. A guard needs an \`ExecutionContext\`; build a fake with only the methods the guard calls (\`switchToHttp().getRequest()\`, \`getHandler()\`, \`getClass()\`, \`getType()\`). For metadata-driven guards, either create a real \`Reflector\` and decorate a dummy handler, or mock \`reflector.getAllAndOverride\`. Pipes are even simpler: call \`pipe.transform(value, metadata)\`. Interceptors receive a \`CallHandler\` whose \`handle()\` returns an Observable; use \`of(value)\` or \`throwError(() => err)\` from RxJS and \`lastValueFrom\` to await the result. The request pipeline itself is covered in Module 04.`,
      code: {
        language: "typescript",
        filename: "src/auth/roles.guard.spec.ts",
        code: `function httpContext(user: unknown, handler = () => {}, cls = class {}): ExecutionContext {
  return {
    getType: () => "http",
    getHandler: () => handler,
    getClass: () => cls,
    switchToHttp: () => ({ getRequest: () => ({ user }), getResponse: () => ({}), getNext: () => () => {} }),
  } as unknown as ExecutionContext;
}

it("denies a CUSTOMER on an ADMIN route", () => {
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(["ADMIN"]) } as unknown as Reflector;
  const guard = new RolesGuard(reflector);
  expect(guard.canActivate(httpContext({ id: "u1", role: "CUSTOMER" }))).toBe(false);
});

it("TimingInterceptor passes the value through", async () => {
  const next: CallHandler = { handle: () => of({ id: "o1" }) };
  const result = await lastValueFrom(new TimingInterceptor(logger).intercept(httpContext(null), next));
  expect(result).toEqual({ id: "o1" });
});`,
      },
    },
    {
      title: "E2E tests with supertest and a real PostgreSQL (Testcontainers)",
      body: `**Testcontainers** starts disposable Docker containers from test code. \`@testcontainers/postgresql\` starts \`postgres:17-alpine\`, waits until it accepts connections and gives you a connection URI; you then run migrations (\`prisma migrate deploy\`) and boot the app pointing at that URI. Start the container **once per test file or per run** (\`beforeAll\`, or Jest \`globalSetup\`), not per test: a container start costs seconds.

Run e2e files serially (\`jest --runInBand\`) when they share one database, or give each Jest worker its own database (\`JEST_WORKER_ID\`) to keep parallelism. In CI, Docker must be available to the runner (GitHub-hosted Ubuntu runners have it).`,
    },
    {
      title: "Data cleanup strategies",
      body: `Flaky suites usually come from shared state. Options, from simplest to fastest:

- **Truncate between tests**: \`TRUNCATE "OrderItem", "Order", "Customer" RESTART IDENTITY CASCADE\` in \`beforeEach\`. Simple and reliable; cost grows with table count.
- **Transaction per test, rolled back**: each test runs inside a transaction that is never committed. Very fast, but the app must use that same connection/transaction (hard with Prisma's pool and impossible when the code under test opens its own transactions or when you go through HTTP).
- **Unique data per test**: generate unique emails/SKUs so tests never collide, and clean up at the end of the run. Enables parallel tests against one database.
- **Template databases**: create a migrated template once, then \`CREATE DATABASE test_n TEMPLATE app_template\` per worker (PostgreSQL copies it quickly).

Seed with **factories** (\`buildOrder({ status: "PAID" })\`) rather than giant shared fixtures, so each test states the data it depends on.`,
    },
    {
      title: "Jest, Vitest and SWC",
      body: `Jest + \`ts-jest\` type-checks while transforming, which is slow on large projects. Faster options: \`@swc/jest\` as the Jest transformer, or **Vitest** with \`unplugin-swc\` (SWC emits \`design:paramtypes\` metadata that Nest DI needs; plain esbuild does not, which breaks constructor injection without explicit \`@Inject()\`). Keep \`tsc --noEmit\` as a separate CI step so type errors are still caught. Mock APIs map one-to-one: \`jest.fn()\` ↔ \`vi.fn()\`, \`jest.spyOn\` ↔ \`vi.spyOn\`, \`jest.Mocked<T>\` ↔ \`Mocked<T>\`.`,
      code: {
        language: "typescript",
        filename: "vitest.config.ts",
        code: `import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { globals: true, root: "./", coverage: { provider: "v8", thresholds: { lines: 80, branches: 75 } } },
  plugins: [swc.vite({ module: { type: "es6" } })],   // emits decorator metadata for Nest DI
});`,
      },
    },
    {
      title: "Coverage: a guide, not a goal",
      body: `\`jest --coverage\` (Istanbul) or Vitest's \`v8\` provider reports line, branch, function and statement coverage. Enforce a **floor** with \`coverageThreshold\` so coverage does not silently drop, but do not chase 100%: coverage shows which lines *ran*, not whether assertions were meaningful. Exclude generated code (\`*.module.ts\`, \`main.ts\`, Prisma client, DTOs without logic) from the denominator, and pay most attention to **branch coverage** of domain services and guards, where untested \`else\` paths hide authorisation bugs.`,
    },
  ],

  syntax: {
    body: "The essential shapes: a unit test with the testing module and an e2e test with supertest.",
    code: {
      language: "typescript",
      filename: "test/orders.e2e-spec.ts",
      code: `// Unit
const moduleRef = await Test.createTestingModule({
  providers: [OrdersService, { provide: PrismaService, useValue: prismaMock }],
})
  .overrideGuard(RolesGuard).useValue({ canActivate: () => true })
  .compile();
const service = moduleRef.get(OrdersService);

// E2E
let app: INestApplication;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = moduleRef.createNestApplication();
  configureApp(app);            // same global pipes/prefix as main.ts
  await app.init();             // registers routes, runs onModuleInit
});

afterAll(() => app.close());    // runs shutdown hooks, closes DB connections

it("GET /orders/:id returns 404 for unknown ids", () =>
  request(app.getHttpServer()).get("/api/orders/o_missing").set("Authorization", "Bearer " + token).expect(404));`,
    },
  },

  examples: [
    {
      id: "mini-test-runner",
      title: "What a test runner does: collect, run, report",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A 25-line model of Jest/Vitest: register tests, run them, report failures.
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const expect = (actual) => ({
  toBe(expected) {
    if (!Object.is(actual, expected)) throw new Error("expected " + expected + ", received " + actual);
  },
  toEqual(expected) {
    const a = JSON.stringify(actual), e = JSON.stringify(expected);
    if (a !== e) throw new Error("expected " + e + ", received " + a);
  },
});

// Unit under test: order total in cents with an optional percentage discount
function orderTotal(items, discountPct = 0) {
  const subtotal = items.reduce((sum, i) => sum + i.priceCents * i.qty, 0);
  return Math.round(subtotal * (1 - discountPct / 100));
}

test("sums line items", () => expect(orderTotal([{ priceCents: 1000, qty: 2 }, { priceCents: 250, qty: 1 }])).toBe(2250));
test("applies a 10% discount", () => expect(orderTotal([{ priceCents: 1999, qty: 1 }], 10)).toBe(1799));
test("empty order is free", () => expect(orderTotal([])).toBe(0));
test("buggy expectation", () => expect({ total: orderTotal([{ priceCents: 5, qty: 3 }]) }).toEqual({ total: 16 }));

let passed = 0, failed = 0;
for (const t of tests) {
  try { await t.fn(); passed++; console.log("PASS " + t.name); }
  catch (e) { failed++; console.log("FAIL " + t.name + ": " + e.message); }
}
console.log({ passed, failed });`,
      expectedOutput: `PASS sums line items
PASS applies a 10% discount
PASS empty order is free
FAIL buggy expectation: expected {"total":16}, received {"total":15}
{ passed: 3, failed: 1 }`,
      explanation: "A runner collects test functions, runs each in a `try/catch` (awaiting async ones), and reports. `expect` matchers just throw on mismatch. Note `toBe` uses `Object.is` (identity) while `toEqual` compares structure, the same distinction Jest makes. 1999 × 0.9 = 1799.1 rounds to 1799: money in integer cents avoids floating-point surprises.",
    },
    {
      id: "di-override-model",
      title: "Modelling createTestingModule().overrideProvider() and jest.fn()",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class PrismaService {
  order = { findUnique: () => { throw new Error("real database called!"); } };
}
class OrdersService {
  static inject = [PrismaService];          // stands in for design:paramtypes metadata
  constructor(prisma) { this.prisma = prisma; }
  async findOne(id) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new Error("Order " + id + " not found");
    return order;
  }
}

// jest.fn() in miniature: records calls, returns a configurable value
function fn() {
  const mock = (...args) => { mock.calls.push(args); return mock.impl(...args); };
  mock.calls = [];
  mock.impl = () => undefined;
  mock.mockResolvedValue = (v) => { mock.impl = () => Promise.resolve(v); return mock; };
  return mock;
}

// Test.createTestingModule() in miniature: overrides win over real classes
function createTestingModule({ providers }) {
  const overrides = new Map();
  const builder = {
    overrideProvider: (token) => ({ useValue: (value) => { overrides.set(token, value); return builder; } }),
    compile() {
      const instances = new Map();
      const get = (token) => {
        if (instances.has(token)) return instances.get(token);
        if (!providers.includes(token)) throw new Error("Nest can't resolve dependencies: " + token.name);
        const instance = overrides.has(token) ? overrides.get(token) : new token(...(token.inject || []).map(get));
        instances.set(token, instance);
        return instance;
      };
      return { get };
    },
  };
  return builder;
}

const findUnique = fn().mockResolvedValue({ id: "o1", totalCents: 4200 });
const moduleRef = createTestingModule({ providers: [OrdersService, PrismaService] })
  .overrideProvider(PrismaService).useValue({ order: { findUnique } })
  .compile();

const service = moduleRef.get(OrdersService);
console.log(await service.findOne("o1"));
console.log(findUnique.calls[0][0]);

findUnique.mockResolvedValue(null);
try { await service.findOne("o2"); } catch (e) { console.log(e.message); }
console.log("calls:", findUnique.calls.length, "| same instance:", moduleRef.get(OrdersService) === service);`,
      expectedOutput: `{ id: 'o1', totalCents: 4200 }
{ where: { id: 'o1' } }
Order o2 not found
calls: 2 | same instance: true
`,
      explanation: "The container resolves `OrdersService`'s constructor dependencies, but because `PrismaService` was overridden, the fake is injected and the real class is never instantiated (otherwise \"real database called!\" would be thrown). The mock records arguments so the test can assert *how* the dependency was called. Providers are singletons per compiled module, exactly like `moduleRef.get()` in Nest.",
    },
    {
      id: "interceptor-pipe-unit",
      title: "Unit-testing a pipe and an interceptor without the HTTP layer",
      level: "advanced",
      language: "typescript",
      filename: "src/common/common.spec.ts",
      code: `import { lastValueFrom, of, throwError } from "rxjs";

describe("ParseOrderIdPipe", () => {
  const pipe = new ParseOrderIdPipe();
  const meta: ArgumentMetadata = { type: "param", data: "id" };

  it("accepts ord_ ids", () => expect(pipe.transform("ord_8f2k", meta)).toBe("ord_8f2k"));
  it("rejects anything else with 400", () => {
    expect(() => pipe.transform("1 OR 1=1", meta)).toThrow(BadRequestException);
  });
});

describe("EnvelopeInterceptor", () => {
  const ctx = { getType: () => "http", switchToHttp: () => ({ getRequest: () => ({ url: "/orders" }) }) } as ExecutionContext;

  it("wraps the handler result", async () => {
    const next: CallHandler = { handle: () => of([{ id: "o1" }]) };
    await expect(lastValueFrom(new EnvelopeInterceptor().intercept(ctx, next))).resolves.toEqual({ data: [{ id: "o1" }] });
  });

  it("does not swallow errors", async () => {
    const next: CallHandler = { handle: () => throwError(() => new NotFoundException()) };
    await expect(lastValueFrom(new EnvelopeInterceptor().intercept(ctx, next))).rejects.toBeInstanceOf(NotFoundException);
  });
});`,
      explanation: "Pipes are pure `transform` functions, so they need no testing module at all. Interceptors are tested by handing them a fake `CallHandler` whose `handle()` returns an Observable: `of(...)` for the success path and `throwError(...)` for the error path. `lastValueFrom` converts the result to a Promise for Jest's `resolves`/`rejects` matchers.",
    },
    {
      id: "e2e-testcontainers",
      title: "Real-world: orders e2e suite with Testcontainers, Prisma and supertest",
      level: "real-world",
      language: "typescript",
      filename: "test/orders.e2e-spec.ts",
      code: `import { PostgreSqlContainer, StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { execSync } from "node:child_process";
import request from "supertest";

jest.setTimeout(60_000);   // first run pulls the image

describe("Orders (e2e)", () => {
  let pg: StartedPostgreSqlContainer;
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    pg = await new PostgreSqlContainer("postgres:17-alpine").start();
    process.env.DATABASE_URL = pg.getConnectionUri();
    execSync("npx prisma migrate deploy", { env: process.env, stdio: "inherit" });

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PaymentsClient)
      .useValue({ charge: jest.fn().mockResolvedValue({ ok: true, id: "ch_test" }) })
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);                         // ValidationPipe, prefix, versioning: same as main.ts
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.$executeRaw\`TRUNCATE "OrderItem", "Order", "Product", "Customer" RESTART IDENTITY CASCADE\`;
  });

  afterAll(async () => {
    await app.close();                          // disconnects Prisma via onModuleDestroy
    await pg.stop();
  });

  it("creates an order and computes the total server-side", async () => {
    const customer = await createCustomer(prisma);
    const product = await createProduct(prisma, { priceCents: 1250, stock: 10 });

    const res = await request(app.getHttpServer())
      .post("/api/orders")
      .set("Authorization", "Bearer " + signTestToken(customer))
      .send({ items: [{ productId: product.id, quantity: 2 }], totalCents: 1 })   // client total must be ignored
      .expect(201);

    expect(res.body).toMatchObject({ status: "PENDING", totalCents: 2500 });
    expect(await prisma.product.findUnique({ where: { id: product.id } })).toMatchObject({ stock: 8 });
  });

  it("rejects unknown fields with 400 (forbidNonWhitelisted)", () =>
    request(app.getHttpServer())
      .post("/api/orders")
      .set("Authorization", "Bearer " + signTestToken({ id: "c1", role: "CUSTOMER" }))
      .send({ items: [], isAdmin: true })
      .expect(400));

  it("returns 404 for another customer's order", async () => {
    const [alice, bob] = [await createCustomer(prisma), await createCustomer(prisma)];
    const order = await createOrder(prisma, { customerId: alice.id });
    await request(app.getHttpServer())
      .get("/api/orders/" + order.id)
      .set("Authorization", "Bearer " + signTestToken(bob))
      .expect(404);
  });
});`,
      explanation: "This suite runs the real pipeline, real SQL and real constraints: only the external payment provider is faked. Key production details: migrations are applied with `migrate deploy` (the same command production uses), `configureApp(app)` keeps global setup identical to `main.ts`, tables are truncated before each test, tokens are signed with the test secret so the real JWT guard runs, and `app.close()` releases connections so Jest exits cleanly.",
    },
  ],

  internals: `### What \`compile()\` does

\`TestingModuleBuilder.compile()\` creates a \`NestContainer\`, runs the \`DependenciesScanner\` over your metadata (exactly what \`NestFactory.create\` does), then **applies overrides** by replacing the provider wrappers' definitions for the overridden tokens, and finally runs the \`InstanceLoader\` to instantiate everything. That is why an override must be registered *before* \`compile()\`, and why an overridden provider's own dependencies are never resolved: its wrapper now holds a value, not a class. \`useMocker\` hooks the injector's "unknown dependency" path: instead of throwing, it asks your factory for a value.

### Why \`app.init()\` matters

\`createNestApplication()\` only constructs the application object. \`init()\` registers middleware and router paths on the HTTP adapter and calls \`onModuleInit\`/\`onApplicationBootstrap\` hooks (where Prisma usually connects). Without it supertest gets 404 for every route. supertest's \`request(server)\` calls \`server.listen(0)\` on an ephemeral port if the server is not listening, so tests never fight over port 3000.

### Mocks under the hood

\`jest.fn()\` returns a function object carrying a \`mock\` property (\`calls\`, \`results\`, \`instances\`) and a queue of "once" implementations consulted before the default one. \`jest.spyOn(obj, "method")\` replaces the property with such a function that, by default, calls through to the original; \`mockRestore()\` puts the original back. Jest isolates each test file in its own module registry (a separate \`vm\` context), which is why module-level state does not leak between files but does leak between tests in the same file.`,

  mistakes: [
    {
      title: "Forgetting `await app.init()` or global setup in e2e tests",
      explanation: "Without `init()` no routes are registered (every request is 404). Without the same `ValidationPipe`/global prefix as `main.ts`, tests pass while production behaves differently. Extract the setup into one function used by both.",
      wrong: {
        language: "typescript",
        code: `app = moduleRef.createNestApplication();
// main.ts calls app.useGlobalPipes(new ValidationPipe({ whitelist: true })) but the test does not
await request(app.getHttpServer()).post("/orders").send({ isAdmin: true }).expect(201); // passes, wrongly`,
      },
      right: {
        language: "typescript",
        code: `app = moduleRef.createNestApplication();
configureApp(app);   // shared with main.ts
await app.init();`,
      },
    },
    {
      title: "overrideGuard has no effect on a global APP_GUARD registered with useClass",
      explanation: "`{ provide: APP_GUARD, useClass: JwtAuthGuard }` creates an anonymous provider instance that `overrideGuard(JwtAuthGuard)` does not reach, so e2e tests still get 401. Register the guard as a normal provider and alias it with `useExisting`, then override the class with `overrideProvider`.",
      wrong: { language: "typescript", code: `providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }]` },
      right: {
        language: "typescript",
        code: `providers: [JwtAuthGuard, { provide: APP_GUARD, useExisting: JwtAuthGuard }]
// test: .overrideProvider(JwtAuthGuard).useValue(fakeGuard)`,
      },
    },
    {
      title: "Mocking Prisma for logic that lives in SQL",
      explanation: "A unit test that asserts `findMany` was called with `{ where: { customerId } }` cannot tell you whether that filter actually scopes rows, whether the unique index exists or whether the transaction isolation is right. Test queries against a real PostgreSQL (Testcontainers) and keep unit tests for branching logic.",
    },
    {
      title: "Tests that depend on each other's data or order",
      explanation: "If test B only passes because test A created a customer, running B alone (or in a different order, or in parallel) fails. Truncate or isolate data per test, and create what each test needs with factories.",
    },
    {
      title: "Not closing the app and containers",
      explanation: "Leaving Prisma connections, Redis clients or BullMQ workers open makes Jest print \"did not exit one second after the test run\" and can exhaust database connections across files. Always `await app.close()` and stop containers in `afterAll`.",
    },
  ],

  bestPractices: [
    "Share one `configureApp(app)` between `main.ts` and e2e tests so pipes, prefixes, versioning and filters are identical.",
    "Mock at the boundary you do not own (payment provider, email, clock) and use the real database for repository and query tests.",
    "Register global guards/interceptors with `useExisting` so tests can override them with `overrideProvider`.",
    "Start Testcontainers once per file or run, apply migrations with `prisma migrate deploy`, and clean data per test with `TRUNCATE ... RESTART IDENTITY CASCADE`.",
    "Use factories that create exactly the data each test needs; avoid shared mutable fixtures.",
    "Inject a clock (or use fake timers) so expiry, rate limits and scheduled jobs are testable deterministically.",
    "Enforce a coverage floor in CI, focus on branch coverage of domain and authorisation code, and exclude generated code.",
    "Run `tsc --noEmit` in CI when using SWC-based test transforms, since they strip types without checking them.",
  ],

  interview: [
    {
      question: "How do you unit test a Nest service that depends on PrismaService and an external payments client?",
      answer: "Build a testing module that provides the real service and replaces both dependencies with `useValue` objects whose methods are `jest.fn()`. Configure return values per test (`mockResolvedValue`), call the service method, and assert both the result and how the dependencies were called (`toHaveBeenCalledWith`). Keep these tests to branching logic (not found, insufficient stock, payment declined); verify actual queries in integration tests against a real database.",
      level: "intermediate",
    },
    {
      question: "Your e2e tests get 401 even though you called overrideGuard(JwtAuthGuard). Why, and how do you fix it?",
      answer: "The guard is registered globally with `{ provide: APP_GUARD, useClass: JwtAuthGuard }`. That creates a separate provider under the `APP_GUARD` token, so overriding the class token does not affect it. Fix: list `JwtAuthGuard` as a provider and register `{ provide: APP_GUARD, useExisting: JwtAuthGuard }`, then use `overrideProvider(JwtAuthGuard)`. Alternatively, sign real test tokens so the real guard runs, which also tests authentication.",
      level: "advanced",
    },
    {
      question: "How do you keep database-backed tests isolated and fast?",
      answer: "Start PostgreSQL once (Testcontainers in `globalSetup` or per file), migrate once, then isolate per test: truncate tables in `beforeEach` (simple, works through HTTP), wrap each test in a rolled-back transaction (fast, but only when the code under test uses the same connection), or use unique data per test to allow parallel runs. For parallel workers, give each worker its own database, cloned from a migrated template database.",
      level: "advanced",
    },
    {
      question: "Why does Vitest need SWC to test Nest applications?",
      answer: "Nest's constructor injection relies on `design:paramtypes` metadata emitted by the TypeScript compiler when `emitDecoratorMetadata` is on. Vitest transforms with esbuild, which does not emit that metadata, so Nest cannot see constructor parameter types. `unplugin-swc` replaces the transform with SWC, which supports legacy decorators and decorator metadata.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "mock-fn",
      title: "Implement a jest.fn()-style mock",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createMockFn()` returning a function `mock` that:\n- records every call's arguments in `mock.calls` (an array of argument arrays)\n- returns `undefined` by default\n- `mock.mockReturnValue(v)` sets the default return value and returns `mock`\n- `mock.mockReturnValueOnce(v)` queues a value used for exactly one call (queued values are consumed in order before the default) and returns `mock`\n- `mock.mockImplementation(fn)` makes the default behaviour call `fn(...args)` and returns `mock`\n- `mock.mockClear()` empties `calls` (but keeps configured behaviour).",
      requirements: ["Calls are recorded even when a once-value is used", "Once-values take priority over the default", "Every configuring method is chainable"],
      input: `const m = createMockFn().mockReturnValue("d").mockReturnValueOnce("a"); [m(1), m(2)]`,
      expectedOutput: `["a", "d"]`,
      starter: `function createMockFn() {
  const mock = (...args) => {
    return undefined;
  };
  mock.calls = [];
  mock.mockReturnValue = (v) => mock;
  mock.mockReturnValueOnce = (v) => mock;
  mock.mockImplementation = (fn) => mock;
  mock.mockClear = () => {};
  return mock;
}
`,
      hints: [
        "Keep two pieces of state: a queue (array) of once-values and a default implementation function.",
        "In the mock body: push `args` to `calls`, then `if (queue.length) return queue.shift();` otherwise return `impl(...args)`.",
        "`mockReturnValue(v)` can simply set `impl = () => v`. `mockClear` should set `mock.calls.length = 0` (or reassign) without touching `impl` or the queue.",
      ],
      tests: [
        { description: "records calls", call: `(() => { const m = createMockFn(); m(1, "a"); m({ id: 2 }); return m.calls; })()`, expected: [[1, "a"], [{ id: 2 }]] },
        { description: "once-values before default", call: `(() => { const m = createMockFn().mockReturnValue("d").mockReturnValueOnce("a").mockReturnValueOnce("b"); return [m(), m(), m(), m()]; })()`, expected: ["a", "b", "d", "d"] },
        { description: "mockImplementation receives args", call: `(() => { const m = createMockFn().mockImplementation((x, y) => x * y); return [m(3, 4), m.calls.length]; })()`, expected: [12, 1] },
        { description: "default return is undefined", call: `createMockFn()() === undefined`, expected: true },
        { description: "mockClear keeps behaviour", call: `(() => { const m = createMockFn().mockReturnValue(7); m(); m(); m.mockClear(); return [m.calls.length, m(), m.calls.length]; })()`, expected: [0, 7, 1], hidden: true },
      ],
      solution: `function createMockFn() {
  let impl = () => undefined;
  const onceQueue = [];
  const mock = (...args) => {
    mock.calls.push(args);
    if (onceQueue.length > 0) return onceQueue.shift();
    return impl(...args);
  };
  mock.calls = [];
  mock.mockReturnValue = (v) => { impl = () => v; return mock; };
  mock.mockReturnValueOnce = (v) => { onceQueue.push(v); return mock; };
  mock.mockImplementation = (fn) => { impl = fn; return mock; };
  mock.mockClear = () => { mock.calls.length = 0; };
  return mock;
}`,
      explanation: "This mirrors Jest's design: a recorded `mock.calls` array, a queue of one-shot behaviours checked first, and a default implementation. Chainable configuration is why you can write `jest.fn().mockResolvedValueOnce(a).mockResolvedValue(b)`. `mockClear` resets recorded calls only; Jest's `mockReset` also removes implementations, and `mockRestore` additionally restores spied originals.",
    },
    {
      kind: "code",
      id: "fake-execution-context",
      title: "Build a fake ExecutionContext and test a RolesGuard",
      difficulty: "hard",
      language: "javascript",
      prompt: "The starter contains a metadata store with `setMetadata(target, key, value)`, a `Reflector` model with `getAllAndOverride(key, targets)` and a `RolesGuard` (do not modify them).\n\n1. Write `createHttpContext({ user, handler, controller, type = \"http\" })` returning a fake `ExecutionContext` with `getType()`, `getHandler()`, `getClass()`, `getArgs()` (returns `[request, response, next]`), and `switchToHttp()` whose `getRequest()` returns `{ user }`, `getResponse()` returns `{}` and `getNext()` returns a no-op function. The same request object must be returned every time.\n2. Write `runGuardCases(cases)`: for each case `{ user, handlerRoles, controllerRoles, type }` create fresh handler/controller functions, attach roles metadata under the key `\"roles\"` only when the array is given, run a `new RolesGuard(new Reflector())`, and return an array of `\"allow\"`, `\"deny\"`, or the thrown error's message.",
      requirements: ["Do not modify the provided guard or Reflector", "Same request object on every getRequest() call", "Metadata only set when roles are provided", "Errors become their message string"],
      input: `runGuardCases([{ user: { role: "ADMIN" }, handlerRoles: ["ADMIN"] }, { user: { role: "CUSTOMER" }, controllerRoles: ["ADMIN"] }])`,
      expectedOutput: `["allow", "deny"]`,
      starter: `const metadata = new Map();
function setMetadata(target, key, value) {
  if (!metadata.has(target)) metadata.set(target, {});
  metadata.get(target)[key] = value;
}
class Reflector {
  getAllAndOverride(key, targets) {
    for (const t of targets) {
      const v = metadata.get(t)?.[key];
      if (v !== undefined) return v;
    }
    return undefined;
  }
}
class RolesGuard {
  constructor(reflector) { this.reflector = reflector; }
  canActivate(context) {
    if (context.getType() !== "http") return true;
    const roles = this.reflector.getAllAndOverride("roles", [context.getHandler(), context.getClass()]);
    if (!roles || roles.length === 0) return true;
    const user = context.switchToHttp().getRequest().user;
    if (!user) throw new Error("Unauthorized");
    return roles.includes(user.role);
  }
}

// ---- your code below ----
function createHttpContext({ user, handler, controller, type = "http" }) {
  return { getType: () => type };
}

function runGuardCases(cases) {
  return [];
}
`,
      hints: [
        "Create the `request` object once inside `createHttpContext` and close over it; `getRequest: () => request`.",
        "In `runGuardCases`, create `const handler = function handler() {}` and `class Controller {}` per case so metadata never leaks between cases.",
        "Wrap `guard.canActivate(ctx)` in `try/catch`; map `true` to \"allow\", `false` to \"deny\", and `catch (e)` to `e.message`.",
      ],
      tests: [
        { description: "context exposes the same request", call: `(() => { const ctx = createHttpContext({ user: { id: "u1" }, handler: () => {}, controller: class {} }); const http = ctx.switchToHttp(); return [http.getRequest() === http.getRequest(), http.getRequest().user.id, ctx.getArgs()[0] === http.getRequest(), ctx.getType()]; })()`, expected: [true, "u1", true, "http"] },
        { description: "handler and class are returned", call: `(() => { const h = function h() {}; class C {} const ctx = createHttpContext({ handler: h, controller: C }); return [ctx.getHandler() === h, ctx.getClass() === C]; })()`, expected: [true, true] },
        { description: "allow and deny by role", call: `runGuardCases([{ user: { role: "ADMIN" }, handlerRoles: ["ADMIN"] }, { user: { role: "CUSTOMER" }, controllerRoles: ["ADMIN"] }])`, expected: ["allow", "deny"] },
        { description: "handler metadata overrides controller", call: `runGuardCases([{ user: { role: "CUSTOMER" }, handlerRoles: ["CUSTOMER"], controllerRoles: ["ADMIN"] }])`, expected: ["allow"] },
        { description: "missing user throws, no roles allows, non-http skips", call: `runGuardCases([{ handlerRoles: ["ADMIN"] }, { user: { role: "CUSTOMER" } }, { type: "rpc", handlerRoles: ["ADMIN"] }])`, expected: ["Unauthorized", "allow", "allow"], hidden: true },
      ],
      solution: `const metadata = new Map();
function setMetadata(target, key, value) {
  if (!metadata.has(target)) metadata.set(target, {});
  metadata.get(target)[key] = value;
}
class Reflector {
  getAllAndOverride(key, targets) {
    for (const t of targets) {
      const v = metadata.get(t)?.[key];
      if (v !== undefined) return v;
    }
    return undefined;
  }
}
class RolesGuard {
  constructor(reflector) { this.reflector = reflector; }
  canActivate(context) {
    if (context.getType() !== "http") return true;
    const roles = this.reflector.getAllAndOverride("roles", [context.getHandler(), context.getClass()]);
    if (!roles || roles.length === 0) return true;
    const user = context.switchToHttp().getRequest().user;
    if (!user) throw new Error("Unauthorized");
    return roles.includes(user.role);
  }
}

// ---- your code below ----
function createHttpContext({ user, handler, controller, type = "http" }) {
  const request = { user };
  const response = {};
  const next = () => {};
  return {
    getType: () => type,
    getHandler: () => handler,
    getClass: () => controller,
    getArgs: () => [request, response, next],
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
      getNext: () => next,
    }),
  };
}

function runGuardCases(cases) {
  return cases.map(({ user, handlerRoles, controllerRoles, type }) => {
    const handler = function handler() {};
    class Controller {}
    if (handlerRoles) setMetadata(handler, "roles", handlerRoles);
    if (controllerRoles) setMetadata(Controller, "roles", controllerRoles);
    const guard = new RolesGuard(new Reflector());
    try {
      return guard.canActivate(createHttpContext({ user, handler, controller: Controller, type })) ? "allow" : "deny";
    } catch (e) {
      return e.message;
    }
  });
}`,
      explanation: "A guard only touches a handful of `ExecutionContext` methods, so a small object literal is enough; returning the same request object matters because guards and later enhancers share state through it (e.g. `request.user`). Creating fresh handler/controller targets per case mirrors how each route has its own metadata. Table-driven cases make it cheap to cover every branch: allow, deny, override precedence, missing user and non-HTTP contexts.",
    },
  ],

  quiz: [
    {
      id: "q-init",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Every request in this e2e test returns 404. What is missing?",
      code: {
        language: "typescript",
        code: `const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
app = moduleRef.createNestApplication();
await request(app.getHttpServer()).get("/api/orders").expect(200);`,
      },
      options: ["`app.listen(3000)`", "`await app.init()`", "`moduleRef.close()`", "`app.enableShutdownHooks()`"],
      answer: 1,
      optionNotes: ["supertest starts the server on an ephemeral port itself; listen is not required.", null, "Closing would tear the module down.", "Shutdown hooks are unrelated to route registration."],
      explanation: "`init()` registers middleware and routes on the HTTP adapter and runs init lifecycle hooks. (The global prefix `api` would also need to be configured, ideally via a shared `configureApp`.)",
    },
    {
      id: "q-override-order",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`overrideProvider(...).useValue(...)` must be called before `compile()`.",
      answer: true,
      explanation: "Overrides are applied while the container is built; after `compile()` instances already exist.",
    },
    {
      id: "q-global-guard",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A global guard is registered as `{ provide: APP_GUARD, useClass: JwtAuthGuard }`. Which change lets tests replace it with `overrideProvider(JwtAuthGuard)`?",
      options: [
        "Mark the guard `@Global()`",
        "Register `JwtAuthGuard` as a provider and `{ provide: APP_GUARD, useExisting: JwtAuthGuard }`",
        "Call `app.useGlobalGuards(new JwtAuthGuard())` in the test",
        "Use `overrideGuard(APP_GUARD)`",
      ],
      answer: 1,
      explanation: "`useExisting` aliases `APP_GUARD` to the class token, so overriding the class token affects the global registration.",
    },
    {
      id: "q-cleanup",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are valid strategies to isolate database state between e2e tests? (Select all that apply)",
      options: ["TRUNCATE tables in `beforeEach`", "Unique data per test (unique emails/SKUs)", "A database per Jest worker cloned from a template", "Relying on Jest running tests in file order"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Order-dependent tests break when run alone, filtered or in parallel."],
      explanation: "Truncation, unique data and per-worker databases all remove hidden coupling; relying on execution order does not.",
    },
    {
      id: "q-vitest",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Vitest's default transformer does not emit decorator metadata. Which compiler (three letters) is plugged in via `unplugin-swc` to fix Nest DI in Vitest?",
      accepted: ["swc", "SWC"],
      explanation: "SWC supports legacy decorators and `emitDecoratorMetadata`, which Nest needs for constructor injection.",
    },
  ],

  recap: [
    "Pyramid for APIs: many unit tests for logic, a solid integration layer with a real PostgreSQL, a few e2e journeys.",
    "`Test.createTestingModule()` builds a real DI container; override dependencies with `useValue`, `overrideProvider`, `overrideGuard`, `overrideInterceptor`, `overrideModule`.",
    "Make global enhancers overridable with `useExisting`.",
    "Guards, pipes and interceptors can be tested as plain classes with a fake `ExecutionContext` and `CallHandler`.",
    "E2E: `createNestApplication()`, shared `configureApp()`, `await app.init()`, supertest on `app.getHttpServer()`, `app.close()` at the end.",
    "Testcontainers gives each run a disposable PostgreSQL 17; isolate data with truncation, unique data or per-worker databases.",
  ],

  flashcards: [
    { id: "fc-ctm", kind: "syntax", front: "Create a testing module that replaces PrismaService?", back: "`Test.createTestingModule({ providers: [OrdersService, { provide: PrismaService, useValue: mock }] }).compile()`" },
    { id: "fc-init", kind: "mistake", front: "All e2e routes return 404. Usual cause?", back: "`await app.init()` was not called (or the global prefix/versioning from `main.ts` was not applied)." },
    { id: "fc-useexisting", kind: "concept", front: "How do you make an APP_GUARD overridable in tests?", back: "Provide the guard class and alias it: `{ provide: APP_GUARD, useExisting: JwtAuthGuard }`; then `overrideProvider(JwtAuthGuard)`." },
    { id: "fc-testcontainers", kind: "definition", front: "Testcontainers?", back: "A library that starts throwaway Docker containers (e.g. `postgres:17-alpine`) from test code and returns connection details." },
    { id: "fc-tobe", kind: "concept", front: "`toBe` vs `toEqual`?", back: "`toBe` uses `Object.is` (identity); `toEqual` recursively compares structure." },
  ],

  references: [
    { label: "NestJS: Testing", url: "https://docs.nestjs.com/fundamentals/testing" },
    { label: "NestJS: SWC recipe (Jest and Vitest)", url: "https://docs.nestjs.com/recipes/swc" },
    { label: "Jest: Mock functions", url: "https://jestjs.io/docs/mock-function-api" },
    { label: "Vitest documentation", url: "https://vitest.dev/guide/" },
    { label: "Testcontainers for Node.js: PostgreSQL module", url: "https://node.testcontainers.org/modules/postgresql/" },
    { label: "supertest", url: "https://github.com/ladjs/supertest" },
  ],
};

export default testingNestjs;
