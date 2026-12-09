import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: The request lifecycle and middleware                             */
/* -------------------------------------------------------------------------- */

const lifecycleMiddleware: Lesson = {
  slug: "request-lifecycle-middleware",
  title: "The Request Lifecycle and Middleware",
  level: "intermediate",
  minutes: 40,
  summary: "Learn the exact order in which middleware, guards, interceptors, pipes, the handler and exception filters run, and write class and functional middleware.",
  objectives: [
    "State the precise order of the NestJS request pipeline",
    "Explain global → controller → route ordering within each stage",
    "Choose the right pipeline component for a cross-cutting concern",
    "Write class-based and functional middleware and bind it with `MiddlewareConsumer`",
    "Understand what middleware can and cannot know about the matched handler",
  ],
  keyConcepts: ["Request lifecycle", "Middleware", "NestMiddleware", "MiddlewareConsumer", "forRoutes / exclude", "ExecutionContext", "Binding scope"],

  what: `Every HTTP request in Nest travels through a fixed **pipeline** of components before and after your handler:

1. **Middleware**: global (\`app.use\`) then module-bound (\`MiddlewareConsumer\`).
2. **Guards**: global → controller → route. Decide *whether* the request may proceed.
3. **Interceptors (before)**: global → controller → route. Wrap the handler call.
4. **Pipes**: global → controller → route → parameter. Validate and transform arguments.
5. **The route handler** (your controller method).
6. **Interceptors (after)**: route → controller → global, the reverse (onion) order. Transform the result.
7. **Exception filters**: route → controller → global. The first filter that matches the thrown exception builds the error response.
8. Response is sent.

**Middleware** is the outermost layer: plain functions (or classes) with the Express-style signature \`(req, res, next)\` that run before Nest has decided anything about the route.`,

  why: `Knowing the order answers practical questions instantly:

- *Why is \`request.user\` undefined in my guard?* Because the middleware that sets it is not bound to that route, or authentication runs in a guard registered **after** the one reading it.
- *Why does my logging interceptor not log requests rejected with 403?* Guards run **before** interceptors, so a failing guard short-circuits the request before any interceptor starts.
- *Why does validation not run for unauthenticated requests?* Pipes run after guards, which is good: you don't waste CPU validating bodies of requests you will reject.
- *Where do I put rate limiting, auth, validation, caching, error formatting?* Each stage has a job, and putting logic in the wrong one causes bugs that are hard to see.`,

  how: `Nest builds a single function per route at bootstrap. Conceptually:

\`\`\`text
platform router → [global middleware] → [module middleware]
  → RouterProxy (try/catch)
      → guards (all must return true)
      → interceptors.intercept(context, next)  ─┐ before
          → pipes per argument                   │
          → handler(...args)                     │
      ← interceptors (map/tap on the Observable) ┘ after
  → on any exception thrown inside the proxy: exception filters
  → reply
\`\`\`

- **Middleware** runs on the raw request before route resolution inside Nest. It has no \`ExecutionContext\`, so it cannot know which controller method will run or read its metadata.
- **Guards, interceptors, pipes and filters** run inside the router proxy and receive an \`ExecutionContext\` (or \`ArgumentsHost\`), so they can read handler metadata via \`Reflector\` (e.g. \`@Roles('ADMIN')\`).
- Everything inside the proxy is wrapped in a try/catch; exceptions from guards, interceptors, pipes or the handler are routed to exception filters. Errors passed to \`next(err)\` in middleware are also handled by Nest's exception layer.`,

  subtopics: [
    {
      title: "Which component for which job?",
      body: `| Concern | Component | Why |
|---|---|---|
| Request id, raw body parsing, CORS, helmet, compression | **Middleware** | platform-level, route-agnostic |
| Authentication, authorization, feature flags, throttling | **Guard** | yes/no decision with access to handler metadata |
| Logging timing, response mapping, caching, timeouts | **Interceptor** | wraps the handler before *and* after |
| Validation, parsing ids, default values | **Pipe** | per-argument transformation |
| Error formatting, logging exceptions, mapping DB errors | **Exception filter** | catches anything thrown inside the pipeline |`,
    },
    {
      title: "Ordering within a stage: global, controller, route",
      body: `Within each stage, Nest applies components from the widest to the narrowest binding: **global** (\`app.useGlobalX()\` or \`APP_X\` providers) → **controller** (\`@UseGuards()\` on the class) → **route** (\`@UseGuards()\` on the method). Inside one decorator, they run in the order listed: \`@UseGuards(JwtAuthGuard, RolesGuard)\` runs the JWT guard first.

The "after" phase of interceptors is the mirror image: the route interceptor's \`map()\` sees the handler result first, the global interceptor last. Exception filters are searched **route → controller → global**, and only the **first** matching filter handles an exception (they do not chain).`,
      code: {
        language: "typescript",
        code: `// Global (main.ts or APP_GUARD)          -> 1st
app.useGlobalGuards(new ThrottlerBehindProxyGuard());

@Controller("orders")
@UseGuards(JwtAuthGuard)                     // -> 2nd
export class OrdersController {
  @Delete(":id")
  @UseGuards(RolesGuard)                     // -> 3rd
  @Roles("ADMIN")
  remove(@Param("id", ParseUUIDPipe) id: string) {}
}`,
      },
    },
    {
      title: "Class-based and functional middleware",
      body: `Class middleware implements \`NestMiddleware\` and can inject providers. Functional middleware is a plain function, preferred when no dependencies are needed. Middleware is bound in a module's \`configure(consumer)\` method, not in \`@Module()\` metadata, with \`forRoutes()\` (paths, \`{ path, method }\` objects or controller classes) and \`exclude()\`.

With Express 5 (Nest 11), match everything with \`forRoutes('{*splat}')\` (Nest converts the legacy \`'*'\` with a deprecation warning). Global middleware can also be registered with \`app.use()\`, but then it cannot use DI.`,
      code: {
        language: "typescript",
        filename: "src/common/middleware/request-id.middleware.ts",
        code: `@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const id = (req.headers["x-request-id"] as string) ?? randomUUID();
    req.headers["x-request-id"] = id;
    res.setHeader("x-request-id", id);
    next();                                   // forget this and the request hangs
  }
}

export function noCache(req: Request, res: Response, next: NextFunction) {
  res.setHeader("Cache-Control", "no-store");
  next();
}

@Module({ controllers: [OrdersController, HealthController] })
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(RequestIdMiddleware)
      .exclude({ path: "health", method: RequestMethod.GET })
      .forRoutes("{*splat}");
    consumer.apply(noCache).forRoutes(OrdersController);
  }
}`,
      },
    },
    {
      title: "ExecutionContext: one abstraction for HTTP, WebSockets and RPC",
      body: `Guards and interceptors receive an \`ExecutionContext\`, which extends \`ArgumentsHost\`:

- \`context.getType()\` returns \`'http' | 'ws' | 'rpc'\` (or \`'graphql'\` via GqlExecutionContext).
- \`context.switchToHttp().getRequest()\` / \`getResponse()\`; \`switchToWs().getClient()\` / \`getData()\`; \`switchToRpc().getData()\`.
- \`context.getHandler()\` and \`context.getClass()\` return the method and controller, the keys used by \`Reflector\` to read metadata.

Because of this abstraction, one \`RolesGuard\` can protect HTTP routes, WebSocket message handlers and microservice patterns.`,
    },
  ],

  syntax: {
    body: "Binding every pipeline component globally, at controller level and at route level.",
    code: {
      language: "typescript",
      code: `// Global with DI (preferred: works in e2e tests that import AppModule)
@Module({
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_PIPE, useValue: new ValidationPipe({ whitelist: true, transform: true }) },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}

// Controller and route level
@Controller("orders")
@UseGuards(RolesGuard)
@UseInterceptors(ClassSerializerInterceptor)
@UseFilters(PrismaExceptionFilter)
export class OrdersController {
  @Post()
  @UsePipes(new ValidationPipe({ forbidNonWhitelisted: true }))
  create(@Body() dto: CreateOrderDto) {}

  @Get(":id")
  findOne(@Param("id", ParseUUIDPipe) id: string) {}     // parameter-level pipe
}`,
    },
  },

  examples: [
    {
      id: "pipeline-trace",
      title: "Tracing the full pipeline order",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const log = [];
const route = {
  middleware: [(req, next) => { log.push("middleware: requestId"); req.id = "r1"; next(); }],
  guards: [() => { log.push("guard: global throttle"); return true; }, () => { log.push("guard: route roles"); return true; }],
  interceptors: [
    async (next) => { log.push("interceptor before: global logging"); const r = await next(); log.push("interceptor after: global logging"); return r; },
    async (next) => { log.push("interceptor before: route cache"); const r = await next(); log.push("interceptor after: route cache"); return r; },
  ],
  pipes: [(v) => { log.push("pipe: ParseIntPipe"); return Number(v); }],
  handler: (id) => { log.push("handler(" + id + ")"); return { id }; },
};

async function handle(req) {
  for (const mw of route.middleware) await new Promise((resolve) => mw(req, resolve));
  for (const guard of route.guards) if (!guard(req)) throw new Error("Forbidden");
  const callHandler = async () => {
    const arg = route.pipes.reduce((v, pipe) => pipe(v), req.params.id);
    return route.handler(arg);
  };
  // Compose interceptors: the first one wraps all the others.
  const chain = route.interceptors.reduceRight((next, icpt) => () => icpt(next), callHandler);
  return chain();
}

const result = await handle({ params: { id: "42" } });
log.forEach((line, i) => console.log(i + 1 + ". " + line));
console.log(result);`,
      expectedOutput: `1. middleware: requestId
2. guard: global throttle
3. guard: route roles
4. interceptor before: global logging
5. interceptor before: route cache
6. pipe: ParseIntPipe
7. handler(42)
8. interceptor after: route cache
9. interceptor after: global logging
{ id: 42 }`,
      explanation: "This model mirrors Nest's order. Note the **onion** in steps 4–9: the global interceptor starts first and finishes last. Pipes run *inside* the interceptor chain, right before the handler, which is why an interceptor can measure total time including validation.",
    },
    {
      id: "short-circuit",
      title: "Where a request stops: guard rejection vs pipe failure",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class HttpException extends Error { constructor(status, message) { super(message); this.status = status; } }

function run({ authorized, id }) {
  const log = [];
  try {
    log.push("guard");
    if (!authorized) throw new HttpException(403, "Forbidden resource");
    log.push("interceptor:before");
    log.push("pipe");
    if (!/^\\d+$/.test(id)) throw new HttpException(400, "Validation failed (numeric string is expected)");
    log.push("handler");
    log.push("interceptor:after");
    return log.join(" > ") + " => 200";
  } catch (e) {
    log.push("filter");
    return log.join(" > ") + " => " + e.status + " " + e.message;
  }
}

console.log(run({ authorized: false, id: "1" }));
console.log(run({ authorized: true, id: "abc" }));
console.log(run({ authorized: true, id: "7" }));`,
      expectedOutput: `guard > filter => 403 Forbidden resource
guard > interceptor:before > pipe > filter => 400 Validation failed (numeric string is expected)
guard > interceptor:before > pipe > handler > interceptor:after => 200`,
      explanation: "A guard returning `false` makes Nest throw `ForbiddenException` ('Forbidden resource'); interceptors never start. A pipe failure happens *inside* the interceptor chain, so an interceptor with `catchError` would see it. In both cases the exception layer (filters) produces the response. These messages are the actual defaults of `ForbiddenException` and `ParseIntPipe`.",
    },
    {
      id: "middleware-binding",
      title: "Middleware vs guard for authentication",
      level: "advanced",
      language: "typescript",
      filename: "src/auth/jwt-auth.guard.ts",
      code: `// Middleware: runs before routing inside Nest, has no idea which handler will run
export function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  // Cannot read @Public() metadata here: no ExecutionContext / handler reference.
  next();
}

// Guard: knows the handler, can read metadata and supports HTTP, WS and RPC
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<Request & { user?: JwtPayload }>();
    const token = req.headers.authorization?.replace(/^Bearer /, "");
    if (!token) throw new UnauthorizedException();
    req.user = await this.jwt.verifyAsync<JwtPayload>(token).catch(() => {
      throw new UnauthorizedException();
    });
    return true;
  }
}`,
      explanation: "Authentication *can* be done in middleware (Express apps do it), but in Nest a guard is better: it can honour per-route metadata like `@Public()`, it works for WebSocket and microservice handlers, and it runs after all middleware so request ids and parsed bodies are already available.",
    },
    {
      id: "real-world-logging-middleware",
      title: "Real-world: HTTP access log middleware with timing",
      level: "real-world",
      language: "typescript",
      filename: "src/common/middleware/access-log.middleware.ts",
      code: `@Injectable()
export class AccessLogMiddleware implements NestMiddleware {
  private readonly logger = new Logger("HTTP");

  use(req: Request, res: Response, next: NextFunction) {
    const start = process.hrtime.bigint();
    res.on("finish", () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      this.logger.log({
        requestId: req.headers["x-request-id"],
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Math.round(ms),
      });
    });
    next();
  }
}`,
      explanation: "Middleware sees *every* request, including those rejected by guards (403) or not matching any route (404), which interceptors never see. Listening for the response `finish` event captures the final status code after filters have run. With NestJS 11 `ConsoleLogger({ json: true })`, the object is emitted as structured JSON.",
    },
  ],

  visualization: {
    id: "nest-request-pipeline",
    caption: "Send requests through the pipeline. Toggle a guard to reject, make a pipe fail or throw in the handler, and watch where execution stops and which exception filter produces the response. Notice the reverse order of interceptors on the way out.",
  },

  internals: `### How Nest composes the pipeline

At bootstrap \`RouterExecutionContext.create()\` builds for each route:

- \`guardsFn\`: from \`GuardsContextCreator\`, which collects global guards, then \`@UseGuards\` on the class, then on the method, and instantiates (or resolves from DI) each one.
- \`interceptorsFn\`: from \`InterceptorsConsumer\`, which composes interceptors into a chain of \`CallHandler\`s, each \`next.handle()\` returning an RxJS Observable of the next layer.
- \`pipesFn\`: per argument, global → class → method → parameter pipes applied with \`reduce\`.
- \`fnApplyPipes\` + the handler call wrapped by the interceptor chain.

\`RouterProxy\` wraps the whole thing: \`try { await handler(req, res, next) } catch (e) { exceptionsHandler.next(e, host) }\`. The \`ExceptionsHandler\` holds the filters resolved for this route (method → class → global) and invokes the first one whose \`@Catch()\` types match (\`instanceof\`), falling back to the built-in \`BaseExceptionFilter\`.

### Middleware

Middleware is registered directly on the platform (\`app.use\` for global, \`router.use(path, fn)\` equivalents for module middleware) by the \`MiddlewareModule\`, outside of the router proxy. Module middleware is resolved from the module's injector, so class middleware can inject providers. Since middleware runs before Nest's handler lookup, a 404 route still passes through global middleware.

### Why APP_* providers instead of useGlobal*()

\`app.useGlobalGuards(new X())\` is created outside the DI container (no injected dependencies unless you pass them manually) and is not part of the module graph, so \`Test.createTestingModule({ imports: [AppModule] })\` e2e tests do not get it. \`{ provide: APP_GUARD, useClass: X }\` is a regular provider with DI, registered as global by Nest.`,

  mistakes: [
    {
      title: "Expecting interceptors to see guard rejections",
      explanation: "Guards run before interceptors. A logging interceptor will not log 401/403 responses produced by guards; log those in middleware or an exception filter.",
    },
    {
      title: "Forgetting next() in middleware",
      explanation: "If middleware neither calls `next()` nor ends the response, the request hangs until the client times out.",
      wrong: { language: "typescript", code: `use(req, res, next) {\n  if (req.headers["x-debug"]) console.log(req.body);\n}` },
      right: { language: "typescript", code: `use(req, res, next) {\n  if (req.headers["x-debug"]) console.log(req.body);\n  next();\n}` },
    },
    {
      title: "Registering global components with `new` when they need dependencies",
      explanation: "`app.useGlobalGuards(new RolesGuard())` has no `Reflector` injected. Use `APP_GUARD` so Nest resolves dependencies.",
      wrong: { language: "typescript", code: `app.useGlobalGuards(new RolesGuard()); // reflector is undefined` },
      right: { language: "typescript", code: `providers: [{ provide: APP_GUARD, useClass: RolesGuard }]` },
    },
    {
      title: "Ordering guards incorrectly",
      explanation: "`@UseGuards(RolesGuard, JwtAuthGuard)` runs the roles check before the user is authenticated, so `request.user` is undefined. List authentication first.",
    },
  ],

  bestPractices: [
    "Memorise the order: middleware → guards → interceptors (before) → pipes → handler → interceptors (after) → filters.",
    "Use middleware only for platform-level concerns that do not need handler metadata.",
    "Register global components as `APP_*` providers so they get DI and appear in e2e tests.",
    "Put authentication before authorization in `@UseGuards()` lists (or make authentication global).",
    "Log access in middleware (sees every response) and business timing in interceptors.",
  ],

  interview: [
    {
      question: "Describe the NestJS request lifecycle in order.",
      answer: "Incoming request → global middleware → module middleware → global, controller, then route guards → global, controller, route interceptors (pre-handler) → global, controller, route and parameter pipes → route handler → route, controller, global interceptors (post-handler, reverse order) → if anything threw: exception filters searched route → controller → global, first match handles it → response.",
      level: "intermediate",
    },
    {
      question: "What is the difference between middleware and a guard?",
      answer: "Middleware runs first, on the raw request, without knowing which handler will execute; it has the `(req, res, next)` signature and is HTTP-specific. Guards run after middleware with an `ExecutionContext`, can read handler/class metadata via `Reflector`, return a boolean (or throw), and work across HTTP, WebSockets and microservices. Authorization decisions belong in guards.",
      level: "intermediate",
    },
    {
      question: "Why do interceptors run in reverse order after the handler?",
      answer: "Each interceptor wraps the next one by calling `next.handle()` and transforming the returned Observable. The outermost (global) interceptor's pipe operators are applied last to the stream, so on the way out the innermost (route) interceptor sees the result first. It is the onion model, same as Koa middleware.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "pipeline-executor",
      title: "Build a Nest-style pipeline executor",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `async function execute(route, req)` returning `{ status, body, trace }`.\n\n`route` has arrays `middleware`, `guards`, `interceptors`, `pipes`, `filters` and a `handler`. Each element has a `name` and a function:\n- middleware `{ name, fn(req) }` (may modify req)\n- guards `{ name, canActivate(req) }` returning boolean (may throw)\n- interceptors `{ name, intercept(req, next) }`: `next()` returns a Promise of the inner result; the interceptor returns (a Promise of) the final result\n- pipes `{ name, transform(value) }` applied in order to `req.arg` (may throw)\n- `handler(arg)` returns the body (may throw)\n- filters `{ name, catches(err) → boolean, handle(err) → { status, body } }`\n\nPush `\"<stage>:<name>\"` to `trace` when each component starts (`mw`, `guard`, `interceptor`, `pipe`, `filter`) and `\"handler\"` when the handler runs. If a guard returns false, throw `{ status: 403, message: \"Forbidden resource\" }`. Exceptions go to the **first** filter whose `catches(err)` is true; if none matches, respond `{ status: 500, body: { message: \"Internal server error\" } }`. On success respond `{ status: 200, body }`.",
      requirements: ["Exact stage order", "Onion-style interceptors", "Guard false → 403", "First matching filter wins, else 500"],
      input: `see tests`,
      expectedOutput: `see tests`,
      starter: `async function execute(route, req) {
  const trace = [];
  const body = await route.handler(req.arg);
  trace.push("handler");
  return { status: 200, body, trace };
}
`,
      hints: [
        "Run middleware and guards in simple loops inside a `try` block.",
        "Compose interceptors with `reduceRight`: start from an `inner` function that applies pipes and calls the handler, and wrap it: `(next, icpt) => () => { trace.push(...); return icpt.intercept(req, next); }`.",
        "In `catch (err)`, loop over filters, push `filter:<name>` only for the one you use, and return its `handle(err)` result.",
      ],
      tests: [
        {
          description: "happy path order",
          call: `execute({ middleware: [{ name: "id", fn: (r) => { r.id = 1; } }], guards: [{ name: "auth", canActivate: () => true }], interceptors: [{ name: "log", intercept: async (r, next) => next() }, { name: "wrap", intercept: async (r, next) => ({ data: await next() }) }], pipes: [{ name: "int", transform: (v) => Number(v) }], filters: [], handler: (n) => n * 2 }, { arg: "21" })`,
          expected: { status: 200, body: { data: 42 }, trace: ["mw:id", "guard:auth", "interceptor:log", "interceptor:wrap", "pipe:int", "handler"] },
        },
        {
          description: "guard rejection skips interceptors",
          call: `execute({ middleware: [], guards: [{ name: "roles", canActivate: () => false }], interceptors: [{ name: "log", intercept: (r, next) => next() }], pipes: [], filters: [{ name: "http", catches: (e) => typeof e.status === "number", handle: (e) => ({ status: e.status, body: { message: e.message } }) }], handler: () => "x" }, { arg: 1 })`,
          expected: { status: 403, body: { message: "Forbidden resource" }, trace: ["guard:roles", "filter:http"] },
        },
        {
          description: "first matching filter wins",
          call: `execute({ middleware: [], guards: [], interceptors: [], pipes: [{ name: "parse", transform: () => { throw { status: 400, message: "bad" }; } }], filters: [{ name: "db", catches: (e) => e.code === "P2002", handle: () => ({ status: 409, body: {} }) }, { name: "http", catches: (e) => !!e.status, handle: (e) => ({ status: e.status, body: { message: e.message } }) }, { name: "all", catches: () => true, handle: () => ({ status: 500, body: {} }) }], handler: () => "x" }, { arg: "a" })`,
          expected: { status: 400, body: { message: "bad" }, trace: ["pipe:parse", "filter:http"] },
        },
        {
          description: "unhandled error becomes 500",
          call: `execute({ middleware: [], guards: [], interceptors: [], pipes: [], filters: [], handler: () => { throw new Error("boom"); } }, { arg: 1 })`,
          expected: { status: 500, body: { message: "Internal server error" }, trace: ["handler"] },
          hidden: true,
        },
        {
          description: "interceptor can transform the result after the handler",
          call: `execute({ middleware: [], guards: [], interceptors: [{ name: "outer", intercept: async (r, next) => "outer(" + (await next()) + ")" }, { name: "inner", intercept: async (r, next) => "inner(" + (await next()) + ")" }], pipes: [], filters: [], handler: () => "h" }, { arg: 0 }).then((r) => r.body)`,
          expected: "outer(inner(h))",
          hidden: true,
        },
      ],
      solution: `async function execute(route, req) {
  const trace = [];
  try {
    for (const mw of route.middleware) { trace.push("mw:" + mw.name); await mw.fn(req); }
    for (const g of route.guards) {
      trace.push("guard:" + g.name);
      if (!(await g.canActivate(req))) throw { status: 403, message: "Forbidden resource" };
    }
    const inner = async () => {
      let value = req.arg;
      for (const p of route.pipes) { trace.push("pipe:" + p.name); value = await p.transform(value); }
      trace.push("handler");
      return route.handler(value);
    };
    const chain = route.interceptors.reduceRight(
      (next, icpt) => () => { trace.push("interceptor:" + icpt.name); return icpt.intercept(req, next); },
      inner,
    );
    const body = await chain();
    return { status: 200, body, trace };
  } catch (err) {
    for (const f of route.filters) {
      if (f.catches(err)) {
        trace.push("filter:" + f.name);
        const res = f.handle(err);
        return { status: res.status, body: res.body, trace };
      }
    }
    return { status: 500, body: { message: "Internal server error" }, trace };
  }
}`,
      explanation: "This is Nest's router proxy in miniature: a try/catch around guards, an interceptor chain composed with `reduceRight` so the first interceptor is outermost, pipes applied just before the handler, and a first-match search through filters with a 500 fallback (the built-in `BaseExceptionFilter` behaviour for unknown errors).",
    },
    {
      kind: "code",
      id: "middleware-routes",
      title: "Does this middleware apply?",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `applies(binding, method, path)` for a middleware binding `{ forRoutes: [route], exclude: [route] }` where a route is `{ path, method }` (`method` may be `\"ALL\"`). Paths may contain `:param` segments, and the special path `\"{*splat}\"` matches everything. The middleware applies if some `forRoutes` entry matches and no `exclude` entry matches. Matching ignores leading/trailing slashes; segment counts must match unless the pattern is `{*splat}`.",
      requirements: ["`ALL` matches any method", "`:param` matches any single segment", "`{*splat}` matches every path", "exclude wins over forRoutes"],
      input: `applies({ forRoutes: [{ path: "{*splat}", method: "ALL" }], exclude: [{ path: "health", method: "GET" }] }, "GET", "/health")`,
      expectedOutput: "false",
      starter: `function applies(binding, method, path) {
  return binding.forRoutes.some((r) => r.path === path);
}
`,
      hints: [
        "Write `matches(route, method, path)` and reuse it for both lists.",
        "Normalise with `.split(\"/\").filter(Boolean)` on both pattern and path.",
        "Return `forRoutes.some(...) && !exclude.some(...)`.",
      ],
      tests: [
        { description: "excluded health check", call: `applies({ forRoutes: [{ path: "{*splat}", method: "ALL" }], exclude: [{ path: "health", method: "GET" }] }, "GET", "/health")`, expected: false },
        { description: "wildcard applies elsewhere", call: `applies({ forRoutes: [{ path: "{*splat}", method: "ALL" }], exclude: [{ path: "health", method: "GET" }] }, "POST", "/orders")`, expected: true },
        { description: "param segments", call: `applies({ forRoutes: [{ path: "orders/:id", method: "GET" }], exclude: [] }, "GET", "/orders/42/")`, expected: true },
        { description: "method mismatch", call: `applies({ forRoutes: [{ path: "orders/:id", method: "GET" }], exclude: [] }, "DELETE", "/orders/42")`, expected: false },
        { description: "segment count must match", call: `applies({ forRoutes: [{ path: "orders", method: "ALL" }], exclude: [] }, "GET", "/orders/42")`, expected: false, hidden: true },
      ],
      solution: `function applies(binding, method, path) {
  const segs = (p) => p.split("/").filter(Boolean);
  function matches(route) {
    if (route.method !== "ALL" && route.method !== method) return false;
    if (route.path === "{*splat}") return true;
    const p = segs(route.path), u = segs(path);
    return p.length === u.length && p.every((s, i) => s.startsWith(":") || s === u[i]);
  }
  return binding.forRoutes.some(matches) && !binding.exclude.some(matches);
}`,
      explanation: "`MiddlewareConsumer.forRoutes()` and `exclude()` build exactly this kind of matcher. Excluding health and metrics endpoints from heavy middleware (auth, body logging) is common so probes stay cheap.",
    },
  ],

  quiz: [
    {
      id: "q-order",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which order is correct for the stages *before* the route handler?",
      options: ["Guards → middleware → pipes → interceptors", "Middleware → guards → interceptors → pipes", "Middleware → pipes → guards → interceptors", "Interceptors → middleware → guards → pipes"],
      answer: 1,
      explanation: "Middleware → guards → interceptors (before) → pipes → handler.",
    },
    {
      id: "q-filter-order",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A route-level filter and a global filter both `@Catch(HttpException)`. A handler throws `NotFoundException`. Which runs?",
      options: ["Both, route first", "Both, global first", "Only the route-level filter", "Only the global filter"],
      answer: 2,
      explanation: "Filters are resolved route → controller → global and only the first match handles the exception.",
    },
    {
      id: "q-interceptor-after",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Global interceptor G and route interceptor R both `map(x => name + '(' + x + ')')` the result `'h'`. What does the client receive?",
      options: ["`R(G(h))`", "`G(R(h))`", "`G(h)`", "`R(h)`"],
      answer: 1,
      explanation: "R is innermost, so it maps first; G maps last, producing `G(R(h))`.",
    },
    {
      id: "q-middleware-metadata",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Middleware can read `@Roles()` metadata of the handler that will process the request.",
      answer: false,
      explanation: "Middleware has no `ExecutionContext` and runs before Nest resolves the handler; use a guard.",
    },
    {
      id: "q-app-guard",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the provider to register a global guard with DI: `{ provide: ______, useClass: JwtAuthGuard }`",
      accepted: ["APP_GUARD"],
      explanation: "`APP_GUARD` from `@nestjs/core` registers a global guard that can inject dependencies.",
    },
  ],

  recap: [
    "Order: middleware → guards → interceptors (before) → pipes → handler → interceptors (after) → exception filters.",
    "Within a stage: global → controller → route (pipes: then parameter); interceptors unwind in reverse.",
    "Filters: route → controller → global, first match wins.",
    "Middleware is platform-level and metadata-blind; guards/interceptors get an `ExecutionContext`.",
    "Prefer `APP_GUARD`/`APP_INTERCEPTOR`/`APP_PIPE`/`APP_FILTER` providers for global components.",
  ],

  flashcards: [
    { id: "fc-pipeline", kind: "concept", front: "NestJS pipeline order?", back: "Middleware → guards → interceptors (pre) → pipes → handler → interceptors (post) → exception filters." },
    { id: "fc-forroutes", kind: "syntax", front: "Bind middleware to all routes in Nest 11?", back: "`consumer.apply(Mw).forRoutes('{*splat}')`" },
    { id: "fc-exec-context", kind: "definition", front: "What is `ExecutionContext`?", back: "A transport-agnostic wrapper around the current call, with `getHandler()`, `getClass()`, `getType()` and `switchToHttp/Ws/Rpc()`." },
    { id: "fc-guard-order", kind: "mistake", front: "`request.user` is undefined in RolesGuard. Common cause?", back: "RolesGuard runs before the authentication guard; list `JwtAuthGuard` first." },
  ],

  references: [
    { label: "NestJS FAQ: Request lifecycle", url: "https://docs.nestjs.com/faq/request-lifecycle" },
    { label: "NestJS: Middleware", url: "https://docs.nestjs.com/middleware" },
    { label: "NestJS: Execution context", url: "https://docs.nestjs.com/fundamentals/execution-context" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Pipes, guards and custom decorators                              */
/* -------------------------------------------------------------------------- */

const pipesGuardsDecorators: Lesson = {
  slug: "pipes-guards-custom-decorators",
  title: "Pipes, Guards and Custom Decorators",
  level: "intermediate",
  minutes: 45,
  summary: "Transform and validate arguments with built-in and custom pipes, protect routes with guards, and build expressive custom decorators with metadata and Reflector.",
  objectives: [
    "Use built-in pipes such as `ParseIntPipe`, `ParseUUIDPipe`, `DefaultValuePipe`, `ParseEnumPipe` and `ParseDatePipe`",
    "Write a custom `PipeTransform` using `ArgumentMetadata`",
    "Implement `CanActivate` guards that read handler metadata",
    "Create param decorators with `createParamDecorator`",
    "Create metadata decorators with `Reflector.createDecorator`/`SetMetadata` and compose them with `applyDecorators`",
  ],
  keyConcepts: ["PipeTransform", "ArgumentMetadata", "Built-in pipes", "CanActivate", "Reflector", "SetMetadata", "createParamDecorator", "applyDecorators", "getAllAndOverride"],

  what: `- A **pipe** is a class implementing \`PipeTransform\` with \`transform(value, metadata)\`. It receives one handler argument, and returns the transformed value or throws (usually \`BadRequestException\`). Pipes **validate** (reject bad input) and **transform** (string → number, string → Date, plain → DTO).
- A **guard** implements \`CanActivate\` with \`canActivate(context)\`, returning \`boolean | Promise<boolean> | Observable<boolean>\`. Returning \`false\` produces \`403 Forbidden\`; throwing lets you choose the error (e.g. \`401\`).
- **Custom decorators** attach information to handlers or extract information from requests: \`@Roles('ADMIN')\` (metadata read by a guard), \`@CurrentUser()\` (param decorator returning \`request.user\`), \`@Auth('ADMIN')\` (several decorators composed into one).`,

  why: `Pipes and guards remove repetitive, error-prone code from handlers. Compare a handler that manually parses ids, checks roles and pulls the user from \`req\` with one that declares \`@Auth('ADMIN')\`, \`@Param('id', ParseUUIDPipe)\` and \`@CurrentUser()\`: the second is shorter, consistent across hundreds of endpoints, and impossible to "forget" on one route if the guard is global.

Custom decorators also make security **reviewable**: a reviewer can grep for \`@Public()\` to see every unauthenticated endpoint.`,

  how: `**Pipes.** For each handler parameter Nest collects pipes (global → controller → method → parameter) and calls them in sequence: \`value = await pipe.transform(value, { type, metatype, data })\`. \`type\` is \`'body' | 'query' | 'param' | 'custom'\`, \`metatype\` the declared TypeScript class, \`data\` the string passed to the decorator (\`'id'\` in \`@Param('id')\`).

**Guards.** Nest calls each guard's \`canActivate\`. Guards typically use \`Reflector\` to read metadata set by decorators on the handler (\`context.getHandler()\`) and/or class (\`context.getClass()\`):

- \`reflector.get(key, target)\`: one target.
- \`reflector.getAllAndOverride(key, [handler, class])\`: first defined value wins (handler overrides class).
- \`reflector.getAllAndMerge(key, [handler, class])\`: concatenates arrays / merges objects.

**Param decorators.** \`createParamDecorator((data, ctx) => ...)\` registers an argument factory. Nest calls it when building arguments, then runs pipes on the result (only if \`validateCustomDecorators: true\` for ValidationPipe).`,

  subtopics: [
    {
      title: "Built-in pipes",
      body: `| Pipe | Converts / validates |
|---|---|
| \`ParseIntPipe\`, \`ParseFloatPipe\` | numeric strings → numbers |
| \`ParseBoolPipe\` | \`'true'\`/\`'false'\` → boolean |
| \`ParseUUIDPipe({ version: '4' })\` | rejects non-UUIDs |
| \`ParseEnumPipe(OrderStatus)\` | value must be an enum member |
| \`ParseArrayPipe({ items: Number, separator: ',' })\` | \`'1,2,3'\` → \`[1, 2, 3]\` |
| \`ParseDatePipe\` (**new in Nest 11**) | ISO strings / timestamps → \`Date\` |
| \`DefaultValuePipe(20)\` | replaces \`undefined\`/\`null\` with a default (put it **before** the parse pipe) |
| \`ValidationPipe\` | DTO validation (see the DTOs lesson) |
| \`ParseFilePipe\` | uploaded file validation (see the File Uploads lesson) |

Pass a class to let Nest instantiate it, or an instance to configure it: \`new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE })\`. Each accepts \`optional: true\` to let \`undefined\` through.`,
      code: {
        language: "typescript",
        code: `@Get()
list(
  @Query("limit", new DefaultValuePipe(20), ParseIntPipe) limit: number,
  @Query("status", new ParseEnumPipe(OrderStatus, { optional: true })) status?: OrderStatus,
  @Query("since", new ParseDatePipe({ optional: true })) since?: Date,
) {
  return this.orders.list({ limit, status, since });
}`,
      },
    },
    {
      title: "Custom pipes",
      body: `A custom pipe is ideal for domain-specific conversions, e.g. resolving a slug into an entity, or parsing a sort expression \`?sort=-createdAt,total\`. Throw \`BadRequestException\` for invalid input. Pipes can be \`@Injectable()\` and inject services (when bound by class, not instance).

> [!WARNING]
> Pipes that hit the database (e.g. "load order by id") feel elegant but hide queries and make authorization checks harder to see. Prefer doing lookups in services.`,
      code: {
        language: "typescript",
        filename: "src/common/pipes/parse-sort.pipe.ts",
        code: `@Injectable()
export class ParseSortPipe implements PipeTransform<string | undefined, { field: string; dir: "asc" | "desc" }[]> {
  constructor(private readonly allowed: string[]) {}

  transform(value: string | undefined, metadata: ArgumentMetadata) {
    if (!value) return [];
    return value.split(",").map((raw) => {
      const dir = raw.startsWith("-") ? "desc" : "asc";
      const field = raw.replace(/^[-+]/, "");
      if (!this.allowed.includes(field)) {
        throw new BadRequestException(\`Cannot sort by "\${field}" (\${metadata.type} "\${metadata.data}")\`);
      }
      return { field, dir };
    });
  }
}

// usage: @Query("sort", new ParseSortPipe(["createdAt", "totalCents"])) sort: SortSpec[]`,
      },
    },
    {
      title: "Guards and Reflector",
      body: `A guard answers one question: *may this request reach the handler?* It should be fast and side-effect free. Common guards: authentication (verify JWT), authorization (roles/permissions), feature flags, IP allow-lists, throttling (\`ThrottlerGuard\`).

Use \`getAllAndOverride\` when a method-level value should replace a class-level one (e.g. \`@Public()\` on one method of a protected controller), and \`getAllAndMerge\` when both should apply (e.g. class requires \`STAFF\`, method adds \`ADMIN\`).`,
      code: {
        language: "typescript",
        filename: "src/common/guards/feature-flag.guard.ts",
        code: `export const RequireFeature = Reflector.createDecorator<string>();

@Injectable()
export class FeatureFlagGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly flags: FeatureFlagsService) {}

  canActivate(context: ExecutionContext): boolean {
    const feature = this.reflector.getAllAndOverride(RequireFeature, [context.getHandler(), context.getClass()]);
    if (!feature) return true;                        // no requirement on this route
    return this.flags.isEnabled(feature);             // false -> 403 Forbidden resource
  }
}

@Post("express-checkout")
@RequireFeature("express-checkout")
expressCheckout() {}`,
      },
    },
    {
      title: "Custom decorators: param, metadata and composed",
      body: `Three kinds of custom decorators cover almost every need:

1. **Param decorators** with \`createParamDecorator\`: \`@CurrentUser()\`, \`@TenantId()\`, \`@ClientIp()\`.
2. **Metadata decorators**: \`Reflector.createDecorator<T>()\` (typed, since Nest 10) or \`SetMetadata(KEY, value)\`, read by guards and interceptors.
3. **Composed decorators** with \`applyDecorators(...)\`: bundle guards, metadata and Swagger decorators into one, e.g. \`@Auth('ADMIN')\`.`,
      code: {
        language: "typescript",
        filename: "src/common/decorators/index.ts",
        code: `export const CurrentUser = createParamDecorator(
  (field: keyof JwtUser | undefined, ctx: ExecutionContext) => {
    const user = ctx.switchToHttp().getRequest().user as JwtUser;
    return field ? user?.[field] : user;
  },
);

export const IS_PUBLIC_KEY = "isPublic";
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const Roles = Reflector.createDecorator<Role[]>();

export function Auth(...roles: Role[]) {
  return applyDecorators(
    Roles(roles),
    UseGuards(JwtAuthGuard, RolesGuard),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({ description: "Missing or invalid token" }),
  );
}

// usage
@Get("me/orders")
@Auth("CUSTOMER", "ADMIN")
myOrders(@CurrentUser("id") userId: string) {
  return this.orders.listForUser(userId);
}`,
      },
    },
  ],

  syntax: {
    body: "Signatures of a pipe, a guard and a param decorator.",
    code: {
      language: "typescript",
      code: `@Injectable()
export class PositiveIntPipe implements PipeTransform<string, number> {
  transform(value: string, metadata: ArgumentMetadata): number {
    const n = Number(value);
    if (!Number.isInteger(n) || n <= 0) throw new BadRequestException(\`\${metadata.data} must be a positive integer\`);
    return n;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride(Roles, [context.getHandler(), context.getClass()]);
    if (!roles?.length) return true;
    const { user } = context.switchToHttp().getRequest();
    return roles.includes(user?.role);
  }
}

export const ClientIp = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().ip);`,
    },
  },

  examples: [
    {
      id: "pipe-chain",
      title: "DefaultValuePipe then ParseIntPipe",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `class BadRequestException extends Error {}

const defaultValue = (def) => (v) => (v === undefined || v === null ? def : v);
const parseInt = (v) => {
  if (typeof v === "number") return v;
  if (!/^-?\\d+$/.test(String(v))) throw new BadRequestException("Validation failed (numeric string is expected)");
  return Number(v);
};
const run = (value, pipes) => {
  try { return pipes.reduce((v, pipe) => pipe(v), value); }
  catch (e) { return "400: " + e.message; }
};

console.log(run(undefined, [defaultValue(20), parseInt]));  // ?limit missing
console.log(run("50", [defaultValue(20), parseInt]));       // ?limit=50
console.log(run("abc", [defaultValue(20), parseInt]));      // ?limit=abc
console.log(run(undefined, [parseInt, defaultValue(20)]));  // wrong order!`,
      expectedOutput: `20
50
400: Validation failed (numeric string is expected)
400: Validation failed (numeric string is expected)`,
      explanation: "Pipes run left to right, each receiving the previous output. `DefaultValuePipe` must come **before** `ParseIntPipe`; in the wrong order `ParseIntPipe` sees `undefined` and rejects it before the default is applied.",
    },
    {
      id: "reflector-model",
      title: "getAllAndOverride vs getAllAndMerge",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const metadata = new Map(); // target -> { key: value }
const setMetadata = (key, value) => (target) => {
  metadata.set(target, { ...(metadata.get(target) ?? {}), [key]: value });
};
const get = (key, target) => metadata.get(target)?.[key];
const reflector = {
  getAllAndOverride: (key, targets) => targets.map((t) => get(key, t)).find((v) => v !== undefined),
  getAllAndMerge: (key, targets) => targets.flatMap((t) => get(key, t) ?? []),
};

class AdminController {}
function deleteUser() {}
function listUsers() {}
setMetadata("roles", ["STAFF"])(AdminController);   // @Roles("STAFF") on the class
setMetadata("roles", ["ADMIN"])(deleteUser);        // @Roles("ADMIN") on one method

for (const handler of [listUsers, deleteUser]) {
  console.log(handler.name,
    "override:", reflector.getAllAndOverride("roles", [handler, AdminController]),
    "merge:", reflector.getAllAndMerge("roles", [handler, AdminController]));
}`,
      expectedOutput: `listUsers override: [ 'STAFF' ] merge: [ 'STAFF' ]
deleteUser override: [ 'ADMIN' ] merge: [ 'ADMIN', 'STAFF' ]`,
      explanation: "`getAllAndOverride` returns the first defined value in the targets array, so listing the handler first lets method metadata override class metadata. `getAllAndMerge` combines them. Which you choose changes the security semantics: does `deleteUser` require ADMIN, or ADMIN-or-STAFF?",
    },
    {
      id: "param-decorator-model",
      title: "How a param decorator builds handler arguments",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Each parameter has a factory, like createParamDecorator / @Param / @Body produce.
const paramFactories = {
  Param: (data, req) => (data ? req.params[data] : req.params),
  Body: (data, req) => (data ? req.body[data] : req.body),
  CurrentUser: (data, req) => (data ? req.user?.[data] : req.user),
};

// Metadata for: update(@Param("id") id, @CurrentUser("id") userId, @Body() dto)
const argsMetadata = [
  { index: 0, type: "Param", data: "id" },
  { index: 1, type: "CurrentUser", data: "id" },
  { index: 2, type: "Body" },
];

function buildArgs(req) {
  const args = [];
  for (const m of argsMetadata) args[m.index] = paramFactories[m.type](m.data, req);
  return args;
}

const req = { params: { id: "o-1" }, body: { note: "leave at door" }, user: { id: "u-9", role: "CUSTOMER" } };
console.log(buildArgs(req));`,
      expectedOutput: `[ 'o-1', 'u-9', { note: 'leave at door' } ]`,
      explanation: "Nest stores `ROUTE_ARGS_METADATA` describing each parameter's source and `data`. At request time it evaluates each factory to build the argument list, then runs pipes on each argument. Custom param decorators simply register another factory, which is why `@CurrentUser('id')` costs no more than `@Param('id')`.",
    },
    {
      id: "real-world-auth-decorator",
      title: "Real-world: global auth with @Public() and @Auth()",
      level: "real-world",
      language: "typescript",
      filename: "src/auth/auth.module.ts",
      code: `@Module({
  imports: [UsersModule, JwtModule.registerAsync({ global: true, inject: [ConfigService], useFactory: jwtOptions })],
  providers: [
    AuthService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },   // 1. authenticate everything by default
    { provide: APP_GUARD, useClass: RolesGuard },     // 2. then authorize (order of registration)
  ],
  controllers: [AuthController],
})
export class AuthModule {}

@Controller("auth")
export class AuthController {
  @Public()                                          // opt out explicitly
  @Post("login")
  @HttpCode(200)
  login(@Body() dto: LoginDto) { return this.auth.login(dto); }
}

@Controller("admin/products")
@Roles(["ADMIN"])                                    // class-level requirement
export class AdminProductsController {
  @Patch(":id/price")
  updatePrice(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdatePriceDto, @CurrentUser("id") adminId: string) {
    return this.products.updatePrice(id, dto.priceCents, adminId);
  }
}`,
      explanation: "Secure-by-default: a global JWT guard protects every route, and `@Public()` makes exceptions visible and greppable. Multiple `APP_GUARD` providers run in registration order, so authentication precedes authorization. This exact setup is used in the capstone project.",
    },
  ],

  internals: `### Pipes

\`PipesContextCreator\` resolves pipes for each parameter at bootstrap. At request time \`RouterExecutionContext\` runs \`pipesFn\`, which for each argument calls \`await pipe.transform(value, { metatype, type, data })\` in sequence. Pipe instances bound by class are resolved from the module injector (singletons), so pipes must be stateless.

### Guards

\`GuardsConsumer.tryActivate()\` iterates guards and awaits each result (Promises and Observables are converted with \`lastValueFrom\`). The first falsy result stops the loop and Nest throws \`new ForbiddenException('Forbidden resource')\`.

### Metadata decorators

\`SetMetadata(key, value)\` is \`(target, key?, descriptor?) => Reflect.defineMetadata(key, value, descriptor ? descriptor.value : target)\`: on methods it stores metadata on the **function object** (\`descriptor.value\`), on classes on the constructor. That is why \`context.getHandler()\` (the function) and \`context.getClass()\` (the constructor) are the lookup targets. \`Reflector.createDecorator()\` generates a unique key internally and gives type-safe reads (\`reflector.get(Roles, handler)\` returns \`Role[]\`).

### Param decorators

\`createParamDecorator(factory)\` returns a decorator that stores \`{ index, factory, data, pipes }\` under \`ROUTE_ARGS_METADATA\` with a unique \`CUSTOM_ROUTE_ARGS\` key. During argument resolution, Nest calls \`factory(data, executionContext)\`.`,

  mistakes: [
    {
      title: "Wrong order of DefaultValuePipe",
      explanation: "Pipes run left to right; the default must be applied before parsing.",
      wrong: { language: "typescript", code: `@Query("page", ParseIntPipe, new DefaultValuePipe(1)) page: number // 400 when missing` },
      right: { language: "typescript", code: `@Query("page", new DefaultValuePipe(1), ParseIntPipe) page: number` },
    },
    {
      title: "Reading metadata from only the handler",
      explanation: "`reflector.get(ROLES, context.getHandler())` ignores `@Roles()` applied to the controller class, silently leaving routes unprotected. Use `getAllAndOverride` or `getAllAndMerge` with both targets.",
      wrong: { language: "typescript", code: `const roles = this.reflector.get(Roles, context.getHandler());` },
      right: { language: "typescript", code: `const roles = this.reflector.getAllAndOverride(Roles, [context.getHandler(), context.getClass()]);` },
    },
    {
      title: "Doing heavy work or side effects in guards",
      explanation: "Guards run on every request before validation. Writing audit logs or making slow remote calls there adds latency to rejected requests too. Keep guards to fast checks; cache permission lookups.",
    },
    {
      title: "Expecting ValidationPipe to validate custom decorator values",
      explanation: "By default `ValidationPipe` skips arguments from custom param decorators. Enable `validateCustomDecorators: true` if you rely on DTO validation for them.",
    },
  ],

  bestPractices: [
    "Validate every path and query parameter with a built-in pipe or DTO.",
    "Keep pipes stateless and side-effect free; avoid database lookups in pipes.",
    "Make authentication global and opt out with `@Public()`; keep authorization declarative with `@Roles()`.",
    "Use `Reflector.createDecorator<T>()` for type-safe metadata.",
    "Bundle recurring decorator stacks with `applyDecorators` (e.g. `@Auth()`) so security and docs stay consistent.",
  ],

  interview: [
    {
      question: "What is the difference between a pipe and a guard?",
      answer: "A guard decides whether the request may proceed at all (authentication/authorization) based on the execution context and metadata, returning a boolean; it runs before interceptors and pipes. A pipe works on a single argument, validating or transforming it, and runs just before the handler. Guards answer 'may you?', pipes answer 'is this input valid and in the right shape?'.",
      level: "beginner",
    },
    {
      question: "How does a RolesGuard know which roles a route requires?",
      answer: "A decorator such as `@Roles('ADMIN')` stores metadata on the handler function or controller class via `Reflect.defineMetadata`. The guard injects `Reflector` and reads it with `getAllAndOverride(Roles, [context.getHandler(), context.getClass()])`, then compares with the authenticated user's role from `request.user`.",
      level: "intermediate",
    },
    {
      question: "When would you use `applyDecorators`?",
      answer: "To compose several decorators that always appear together into one, e.g. `@Auth(...roles)` combining `Roles(roles)`, `UseGuards(JwtAuthGuard, RolesGuard)` and Swagger's `ApiBearerAuth()`. It reduces duplication and ensures nobody forgets one piece.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "roles-guard",
      title: "Implement a RolesGuard with metadata precedence",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `canActivate(ctx)` where `ctx = { handlerMeta, classMeta, user }`. Metadata objects may contain `isPublic: true` and/or `roles: [..]`. Rules: (1) `isPublic` on handler or class → `true` (handler value overrides class value when both are defined, so `isPublic: false` on the handler cancels a public class). (2) Required roles use override semantics: handler `roles` if defined, else class `roles`. (3) If no roles are required → `true` if a user exists, otherwise throw `Error(\"Unauthorized\")`. (4) If roles are required: no user → throw `Error(\"Unauthorized\")`; user whose `role` is not in the list → `false`; else `true`.",
      requirements: ["Override semantics: handler before class", "Public routes skip all checks", "Unauthenticated → throw Unauthorized (401)", "Wrong role → false (403)"],
      input: `canActivate({ handlerMeta: { roles: ["ADMIN"] }, classMeta: { roles: ["STAFF"] }, user: { role: "STAFF" } })`,
      expectedOutput: "false",
      starter: `function canActivate(ctx) {
  const roles = ctx.classMeta.roles;
  if (!roles) return true;
  return roles.includes(ctx.user.role);
}
`,
      hints: [
        "Write `override(key)` returning `ctx.handlerMeta[key]` if it is not undefined, else `ctx.classMeta[key]`.",
        "Check `override(\"isPublic\") === true` first.",
        "Throwing distinguishes 401 (who are you?) from returning false, which Nest turns into 403 (you may not).",
      ],
      tests: [
        { description: "handler roles override class roles", call: `canActivate({ handlerMeta: { roles: ["ADMIN"] }, classMeta: { roles: ["STAFF"] }, user: { role: "STAFF" } })`, expected: false },
        { description: "class roles apply when handler has none", call: `canActivate({ handlerMeta: {}, classMeta: { roles: ["STAFF", "ADMIN"] }, user: { role: "STAFF" } })`, expected: true },
        { description: "public route without user", call: `canActivate({ handlerMeta: { isPublic: true }, classMeta: { roles: ["ADMIN"] }, user: null })`, expected: true },
        { description: "missing user throws Unauthorized", call: `(() => { try { canActivate({ handlerMeta: {}, classMeta: {}, user: null }); return "no error"; } catch (e) { return e.message; } })()`, expected: "Unauthorized" },
        { description: "handler isPublic false cancels public class", call: `(() => { try { return canActivate({ handlerMeta: { isPublic: false }, classMeta: { isPublic: true }, user: null }); } catch (e) { return e.message; } })()`, expected: "Unauthorized", hidden: true },
        { description: "authenticated with no role requirement", call: `canActivate({ handlerMeta: {}, classMeta: {}, user: { role: "CUSTOMER" } })`, expected: true, hidden: true },
      ],
      solution: `function canActivate(ctx) {
  const override = (key) => (ctx.handlerMeta[key] !== undefined ? ctx.handlerMeta[key] : ctx.classMeta[key]);
  if (override("isPublic") === true) return true;
  if (!ctx.user) throw new Error("Unauthorized");
  const roles = override("roles");
  if (!roles || roles.length === 0) return true;
  return roles.includes(ctx.user.role);
}`,
      explanation: "This combines a global authentication guard (throwing for missing users, which Nest turns into 401 via `UnauthorizedException`) with a roles guard (returning false, which becomes 403). `getAllAndOverride` semantics let individual methods tighten or relax class-level rules.",
    },
    {
      kind: "code",
      id: "parse-pipes",
      title: "Write ParseIntPipe, ParseEnumPipe and DefaultValuePipe",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement three pipe factories and a runner:\n- `parseIntPipe({ optional })`: `undefined` passes through if `optional`, otherwise strings matching `/^-?\\d+$/` become numbers; anything else throws `Error(\"Validation failed (numeric string is expected)\")`.\n- `parseEnumPipe(values)`: value must be one of `values`, else throw `Error(\"Validation failed (enum string is expected)\")`.\n- `defaultValuePipe(def)`: replaces `undefined` or `null` (but not `NaN` or `\"\"`) with `def`.\n- `runPipes(value, pipes)`: applies pipes in order and returns `{ ok: true, value }` or `{ ok: false, status: 400, message }`.",
      requirements: ["Each pipe is a function value → value", "Correct error messages", "runPipes returns a result object instead of throwing"],
      input: `runPipes(undefined, [defaultValuePipe(10), parseIntPipe({})])`,
      expectedOutput: `{ ok: true, value: 10 }`,
      starter: `const parseIntPipe = (opts = {}) => (v) => Number(v);
const parseEnumPipe = (values) => (v) => v;
const defaultValuePipe = (def) => (v) => v || def;
function runPipes(value, pipes) {
  return { ok: true, value: pipes.reduce((v, p) => p(v), value) };
}
`,
      hints: [
        "`defaultValuePipe`: use `v === undefined || v === null`, not `||`, so `0` and `\"\"` survive.",
        "In `parseIntPipe`, already-numeric values that are integers can be returned as is; test strings with the regex.",
        "Wrap the reduce in try/catch and map errors to `{ ok: false, status: 400, message: e.message }`.",
      ],
      tests: [
        { description: "default then parse", call: `runPipes(undefined, [defaultValuePipe(10), parseIntPipe({})])`, expected: { ok: true, value: 10 } },
        { description: "parse numeric string", call: `runPipes("42", [parseIntPipe({})])`, expected: { ok: true, value: 42 } },
        { description: "reject non-numeric", call: `runPipes("4.2", [parseIntPipe({})])`, expected: { ok: false, status: 400, message: "Validation failed (numeric string is expected)" } },
        { description: "enum validation", call: `[runPipes("PAID", [parseEnumPipe(["PENDING", "PAID"])]), runPipes("LOST", [parseEnumPipe(["PENDING", "PAID"])])]`, expected: [{ ok: true, value: "PAID" }, { ok: false, status: 400, message: "Validation failed (enum string is expected)" }] },
        { description: "optional undefined passes", call: `(() => { const r = runPipes(undefined, [parseIntPipe({ optional: true })]); return r.ok && r.value === undefined; })()`, expected: true, hidden: true },
        { description: "default keeps empty string", call: `runPipes("", [defaultValuePipe("x")])`, expected: { ok: true, value: "" }, hidden: true },
      ],
      solution: `const parseIntPipe = (opts = {}) => (v) => {
  if (v === undefined && opts.optional) return v;
  if (typeof v === "number" && Number.isInteger(v)) return v;
  if (typeof v === "string" && /^-?\\d+$/.test(v)) return Number(v);
  throw new Error("Validation failed (numeric string is expected)");
};
const parseEnumPipe = (values) => (v) => {
  if (!values.includes(v)) throw new Error("Validation failed (enum string is expected)");
  return v;
};
const defaultValuePipe = (def) => (v) => (v === undefined || v === null ? def : v);
function runPipes(value, pipes) {
  try {
    return { ok: true, value: pipes.reduce((v, p) => p(v), value) };
  } catch (e) {
    return { ok: false, status: 400, message: e.message };
  }
}`,
      explanation: "These match the behaviour and messages of Nest's built-in pipes. The strict `null`/`undefined` check in `defaultValuePipe` matters: with `||`, legitimate falsy values such as `0`, `false` or an empty string would be replaced by the default. The `optional` flag mirrors `new ParseIntPipe({ optional: true })`, which lets missing values through for optional query parameters.",
    },
  ],

  quiz: [
    {
      id: "q-guard-false",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What response does Nest send when a guard returns `false`?",
      options: ["401 Unauthorized", "403 Forbidden", "400 Bad Request", "404 Not Found"],
      answer: 1,
      explanation: "A falsy guard result makes Nest throw `ForbiddenException('Forbidden resource')`. Throw `UnauthorizedException` yourself for 401.",
    },
    {
      id: "q-pipe-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`GET /orders` (no `page` query) with `@Query('page', ParseIntPipe, new DefaultValuePipe(1)) page`. What happens?",
      options: ["page = 1", "page = undefined", "400 Validation failed", "page = NaN"],
      answer: 2,
      explanation: "`ParseIntPipe` runs first and rejects `undefined`; the default is never applied.",
    },
    {
      id: "q-override",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A controller has `@Roles(['STAFF'])`; one method has `@Roles(['ADMIN'])`. The guard uses `getAllAndOverride(Roles, [handler, class])`. Which users can call that method? (Select all that apply)",
      options: ["ADMIN", "STAFF", "CUSTOMER", "Anyone authenticated"],
      answers: [0],
      explanation: "With override semantics the method's `['ADMIN']` replaces the class value. With `getAllAndMerge` both ADMIN and STAFF would pass.",
    },
    {
      id: "q-param-decorator",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which `@nestjs/common` function creates a custom parameter decorator like `@CurrentUser()`?",
      accepted: ["createParamDecorator"],
      explanation: "`createParamDecorator((data, ctx) => ...)` registers an argument factory.",
    },
  ],

  recap: [
    "Pipes transform/validate one argument; run global → controller → method → parameter, left to right.",
    "Built-ins: ParseInt/Float/Bool/UUID/Enum/Array/Date (v11) pipes, DefaultValuePipe (put first), ValidationPipe.",
    "Guards return boolean (false → 403) or throw (e.g. 401); they read metadata via Reflector.",
    "`getAllAndOverride` vs `getAllAndMerge` decide how method and class metadata combine.",
    "Custom decorators: `createParamDecorator`, `Reflector.createDecorator`/`SetMetadata`, `applyDecorators`.",
  ],

  flashcards: [
    { id: "fc-pipe-sig", kind: "syntax", front: "Pipe signature?", back: "`transform(value, metadata: ArgumentMetadata)` with `metadata.type`, `metatype`, `data`." },
    { id: "fc-guard-sig", kind: "syntax", front: "Guard signature?", back: "`canActivate(context: ExecutionContext): boolean | Promise<boolean> | Observable<boolean>`" },
    { id: "fc-override-merge", kind: "concept", front: "getAllAndOverride vs getAllAndMerge?", back: "Override: first defined value (handler beats class). Merge: combines arrays/objects from all targets." },
    { id: "fc-apply-decorators", kind: "definition", front: "What does `applyDecorators` do?", back: "Composes multiple decorators into one reusable decorator." },
  ],

  references: [
    { label: "NestJS: Pipes", url: "https://docs.nestjs.com/pipes" },
    { label: "NestJS: Guards", url: "https://docs.nestjs.com/guards" },
    { label: "NestJS: Custom decorators", url: "https://docs.nestjs.com/custom-decorators" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: Interceptors and exception filters                               */
/* -------------------------------------------------------------------------- */

const interceptorsFilters: Lesson = {
  slug: "interceptors-exception-filters",
  title: "Interceptors and Exception Filters",
  level: "advanced",
  minutes: 45,
  summary: "Wrap handlers with RxJS-based interceptors for logging, mapping, timeouts and caching, and turn every error into a consistent response with exception filters.",
  objectives: [
    "Write interceptors with `intercept(context, next)` and RxJS operators",
    "Explain the before/after (onion) behaviour of interceptors",
    "Use the built-in `HttpException` hierarchy correctly",
    "Write exception filters with `@Catch()` and `ArgumentsHost`, and extend `BaseExceptionFilter`",
    "Map infrastructure errors (e.g. Prisma unique violations) to HTTP responses",
  ],
  keyConcepts: ["NestInterceptor", "CallHandler", "RxJS map/tap/catchError/timeout", "HttpException", "Built-in exceptions", "@Catch", "ArgumentsHost", "BaseExceptionFilter", "Error contract"],

  what: `An **interceptor** implements \`NestInterceptor\`: \`intercept(context, next)\`. Code before \`next.handle()\` runs **before** the handler (and before pipes); \`next.handle()\` returns an RxJS **Observable** of the handler's result, which you can transform with operators (\`map\`, \`tap\`, \`catchError\`, \`timeout\`) to run logic **after**. Interceptors can also **short-circuit** by returning their own Observable without calling \`next.handle()\` (e.g. a cache hit).

An **exception filter** implements \`ExceptionFilter\`: \`catch(exception, host)\`. Decorated with \`@Catch(SomeError)\`, it handles exceptions of that type thrown anywhere in the pipeline and writes the response. Nest ships a global built-in filter that turns \`HttpException\`s into JSON and everything else into **500 Internal server error**.`,

  why: `Interceptors and filters remove cross-cutting code from handlers:

- **Interceptors**: response envelopes (\`{ data, meta }\`), timing/metrics, request timeouts, caching, converting \`null\` into 404, auditing of mutations.
- **Filters**: one consistent **error contract** for clients (\`{ statusCode, code, message, requestId }\`), mapping database errors (\`P2002 unique violation\` → 409), hiding stack traces in production and logging unexpected errors with context.

Without them, every handler repeats try/catch blocks and timing code, and error shapes drift between endpoints.`,

  how: `**Interceptor flow.** Nest composes interceptors so each \`next.handle()\` invokes the next interceptor, the innermost one invoking pipes + handler. The handler's return value (Promise, value or Observable) is converted to an Observable. Operators added by inner interceptors are applied first on the way out.

**Exception flow.** Any exception thrown (or Observable error) inside guards, interceptors, pipes or the handler propagates to the router proxy's catch block. Nest looks for filters bound to the **method**, then the **controller**, then **global** filters; within each, it picks the first filter whose \`@Catch()\` list contains a class the exception is an \`instanceof\` (an empty \`@Catch()\` catches everything). Only that filter runs. If none matches, the built-in filter responds:

- \`HttpException\` → its status and response body, e.g. \`{ statusCode: 404, message: 'Order not found', error: 'Not Found' }\`.
- anything else → \`{ statusCode: 500, message: 'Internal server error' }\` and the error is logged.`,

  subtopics: [
    {
      title: "Common interceptors",
      body: `- **Logging/timing**: record \`Date.now()\` before, \`tap()\` after.
- **Transform/envelope**: \`map(data => ({ data }))\`.
- **Timeout**: \`timeout(5000)\` + \`catchError\` mapping \`TimeoutError\` to \`RequestTimeoutException\` (408). Note: this stops *waiting*, it does not cancel the underlying work.
- **Null to 404**: \`map(v => { if (v == null) throw new NotFoundException(); return v; })\`.
- **Cache**: return \`of(cached)\` without calling \`next.handle()\` (the built-in \`CacheInterceptor\` is covered in the Caching lesson).
- **Serialization**: \`ClassSerializerInterceptor\` (see the DTOs lesson).`,
      code: {
        language: "typescript",
        filename: "src/common/interceptors/timeout.interceptor.ts",
        code: `@Injectable()
export class TimeoutInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      timeout(5000),
      catchError((err) => throwError(() => (err instanceof TimeoutError ? new RequestTimeoutException() : err))),
    );
  }
}`,
      },
    },
    {
      title: "The HttpException hierarchy",
      body: `\`HttpException(response, status, options?)\` is the base. Built-in subclasses: \`BadRequestException\` (400), \`UnauthorizedException\` (401), \`ForbiddenException\` (403), \`NotFoundException\` (404), \`MethodNotAllowedException\` (405), \`NotAcceptableException\` (406), \`RequestTimeoutException\` (408), \`ConflictException\` (409), \`GoneException\` (410), \`PayloadTooLargeException\` (413), \`UnsupportedMediaTypeException\` (415), \`UnprocessableEntityException\` (422), \`InternalServerErrorException\` (500), \`NotImplementedException\` (501), \`BadGatewayException\` (502), \`ServiceUnavailableException\` (503), \`GatewayTimeoutException\` (504) and more.

Pass a string for a message or an object for a custom body, and \`{ cause, description }\` as options. Throw them from services only if the service is HTTP-specific; a cleaner design throws **domain errors** (\`OutOfStockError\`) from services and maps them in a filter, so the same service works from queue processors.`,
      code: {
        language: "typescript",
        code: `throw new NotFoundException(\`Order \${id} not found\`);
// -> 404 { "statusCode": 404, "message": "Order 9 not found", "error": "Not Found" }

throw new ConflictException({ code: "SKU_TAKEN", message: "SKU already exists" }, { cause: err });
// -> 409 { "code": "SKU_TAKEN", "message": "SKU already exists" }`,
      },
    },
    {
      title: "Writing exception filters",
      body: `\`@Catch(...types)\` lists the exception classes handled. In \`catch(exception, host)\`, use \`host.switchToHttp()\` to get the request and response, or \`host.getType()\` to support several transports. To customise only some cases and keep default behaviour for others, **extend \`BaseExceptionFilter\`** and call \`super.catch(exception, host)\`.

Global filters registered with \`APP_FILTER\` can inject services (a logger, an error tracker). A filter registered with an empty \`@Catch()\` is a catch-all: make it the global last line of defence and keep the specific filters narrower.`,
      code: {
        language: "typescript",
        filename: "src/common/filters/prisma-exception.filter.ts",
        code: `@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    switch (exception.code) {
      case "P2002": // unique constraint
        return super.catch(new ConflictException(\`Duplicate value for \${(exception.meta?.target as string[])?.join(", ")}\`), host);
      case "P2025": // record not found
        return super.catch(new NotFoundException("Record not found"), host);
      default:
        return super.catch(exception, host); // -> 500 via the built-in handler
    }
  }
}`,
      },
    },
  ],

  syntax: {
    body: "An interceptor and a filter skeleton.",
    code: {
      language: "typescript",
      code: `@Injectable()
export class EnvelopeInterceptor<T> implements NestInterceptor<T, { data: T }> {
  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<{ data: T }> {
    // before: runs before pipes and the handler
    return next.handle().pipe(map((data) => ({ data })));  // after
  }
}

@Catch(HttpException)
export class HttpErrorFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();
    res.status(exception.getStatus()).json({
      statusCode: exception.getStatus(),
      message: exception.message,
      path: req.url,
    });
  }
}`,
    },
  },

  examples: [
    {
      id: "onion",
      title: "Interceptor onion with timing and envelope",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Promise-based stand-ins for Observables: next() resolves with the inner result.
const timing = async (ctx, next) => {
  const start = ctx.clock();
  ctx.log.push("timing: start");
  const result = await next();
  ctx.log.push("timing: done in " + (ctx.clock() - start) + "ms");
  return result;
};
const envelope = async (ctx, next) => ({ data: await next() });
const notFoundIfNull = async (ctx, next) => {
  const result = await next();
  if (result == null) throw Object.assign(new Error("Not Found"), { status: 404 });
  return result;
};

async function call(interceptors, handler) {
  let t = 1000;
  const ctx = { log: [], clock: () => (t += 12) }; // fake clock: +12ms per reading
  const chain = interceptors.reduceRight((next, icpt) => () => icpt(ctx, next), async () => handler());
  try {
    const body = await chain();
    console.log(JSON.stringify(body), ctx.log);
  } catch (e) {
    console.log("error " + e.status, ctx.log);
  }
}

await call([timing, envelope, notFoundIfNull], () => ({ id: "o1", status: "PAID" }));
await call([timing, envelope, notFoundIfNull], () => null);`,
      expectedOutput: `{"data":{"id":"o1","status":"PAID"}} [ 'timing: start', 'timing: done in 12ms' ]
error 404 [ 'timing: start' ]`,
      explanation: "`notFoundIfNull` is innermost so it inspects the raw handler result; `envelope` wraps it afterwards; `timing` is outermost and measures everything. When the inner interceptor throws, outer interceptors' after-logic is skipped unless they handle errors (in RxJS, with `catchError` or `finalize`), which is why the second call never logs `done`.",
    },
    {
      id: "filter-resolution",
      title: "Filter resolution: route, controller, global",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class HttpException extends Error { constructor(m, s) { super(m); this.status = s; } }
class NotFoundException extends HttpException { constructor(m) { super(m, 404); } }
class PrismaError extends Error { constructor(code) { super("prisma " + code); this.code = code; } }

const filter = (name, ...types) => ({ name, types }); // empty types = @Catch() catch-all
const bindings = {
  route: [filter("PrismaFilter", PrismaError)],
  controller: [filter("HttpFilter", HttpException)],
  global: [filter("AllExceptionsFilter")],
};

function resolveFilter(err) {
  for (const level of ["route", "controller", "global"]) {
    for (const f of bindings[level]) {
      if (f.types.length === 0 || f.types.some((T) => err instanceof T)) return level + ":" + f.name;
    }
  }
  return "built-in BaseExceptionFilter";
}

console.log(resolveFilter(new PrismaError("P2002")));
console.log(resolveFilter(new NotFoundException("order")));
console.log(resolveFilter(new TypeError("x is undefined")));`,
      expectedOutput: `route:PrismaFilter
controller:HttpFilter
global:AllExceptionsFilter`,
      explanation: "Nest walks method → controller → global filters and stops at the first whose `@Catch()` types match via `instanceof`, so subclasses (`NotFoundException`) are caught by a filter for their parent (`HttpException`). A catch-all filter with an empty `@Catch()` should therefore be global and last; registered at route level it would shadow everything else.",
    },
    {
      id: "logging-interceptor",
      title: "Structured logging interceptor with RxJS",
      level: "advanced",
      language: "typescript",
      filename: "src/common/interceptors/logging.interceptor.ts",
      code: `@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger("Handler");

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const started = performance.now();
    const handler = \`\${context.getClass().name}.\${context.getHandler().name}\`;
    const req = context.switchToHttp().getRequest<Request>();

    return next.handle().pipe(
      tap({
        next: () => this.logger.log({ handler, requestId: req.headers["x-request-id"], ms: Math.round(performance.now() - started) }),
        error: (err) => this.logger.warn({ handler, error: err?.message, ms: Math.round(performance.now() - started) }),
      }),
    );
  }
}`,
      explanation: "`tap` observes without changing the stream, so logging never alters responses. Logging the handler name (from `ExecutionContext`) rather than the URL groups metrics by endpoint instead of by id. Errors are logged here and then still reach exception filters because `tap` re-emits them.",
    },
    {
      id: "all-exceptions-filter",
      title: "Real-world: a global error contract filter",
      level: "real-world",
      language: "typescript",
      filename: "src/common/filters/all-exceptions.filter.ts",
      code: `@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);
  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const { httpAdapter } = this.adapterHost;           // works for Express and Fastify
    const ctx = host.switchToHttp();
    const req = ctx.getRequest();

    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const payload = exception instanceof HttpException ? exception.getResponse() : undefined;
    const message =
      typeof payload === "string" ? payload : (payload as { message?: string | string[] })?.message ?? "Internal server error";

    if (status >= 500) {
      this.logger.error({ err: exception, path: req.url, requestId: req.headers["x-request-id"] });
    }

    httpAdapter.reply(ctx.getResponse(), {
      statusCode: status,
      message: status >= 500 ? "Internal server error" : message, // never leak internals
      requestId: req.headers["x-request-id"],
      timestamp: new Date().toISOString(),
      path: httpAdapter.getRequestUrl(req),
    }, status);
  }
}

// app.module.ts: providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }]`,
      explanation: "Using `HttpAdapterHost` keeps the filter platform-agnostic. Every error gets the same shape with a `requestId` clients can quote in support tickets, 5xx details are logged but not returned, and validation message arrays from `ValidationPipe` pass through unchanged.",
    },
  ],

  internals: `### Interceptors and RxJS

\`InterceptorsConsumer.intercept()\` builds the chain recursively: \`nextFn(i)\` returns a \`CallHandler\` whose \`handle()\` calls \`interceptors[i+1].intercept(context, nextFn(i+1))\`, and the last one calls the handler (after pipes) and wraps its result with \`defer(() => from(result))\`-style conversion (Promises and plain values become Observables; Observables pass through). Because the chain is built from **cold** Observables, nothing runs until Nest subscribes; Nest then takes the last emitted value (\`lastValueFrom\`) as the response body. Returning a stream that never completes (e.g. from a WebSocket source) would therefore hang an HTTP request.

### Exceptions

\`RouterProxy\` catches synchronous throws and rejected Promises; Observable errors propagate through the interceptor chain and reject the final Promise. The \`ExceptionsHandler\` then calls \`invokeCustomFilters()\`: filters are stored with their \`@Catch\` metadata (\`EXCEPTION_FILTERS_METADATA\` / \`FILTER_CATCH_EXCEPTIONS\`) and matched via \`instanceof\`. If no custom filter matches, \`BaseExceptionFilter.catch\` sends the default body and logs non-HTTP errors with the \`ExceptionsHandler\` logger.

### Why exceptions from middleware are different

Middleware runs outside the router proxy. Errors passed to \`next(err)\` are handled by Nest's middleware exception handling, which also routes them to global filters, but controller- or method-scoped filters cannot apply because no route has been resolved.`,

  mistakes: [
    {
      title: "Throwing HttpExceptions from domain services used by workers",
      explanation: "A queue processor has no HTTP response, so `NotFoundException` makes little sense there. Throw domain errors in services and translate them in an HTTP filter.",
      wrong: { language: "typescript", code: `// orders.service.ts (also used by a BullMQ processor)\nif (product.stock < qty) throw new BadRequestException("Out of stock");` },
      right: { language: "typescript", code: `// orders.service.ts\nif (product.stock < qty) throw new OutOfStockError(product.id);\n// domain-errors.filter.ts: @Catch(OutOfStockError) -> 409 Conflict` },
    },
    {
      title: "Using map() to catch errors",
      explanation: "`map` only sees successful values. Use `catchError` to transform errors, and `throwError(() => err)` to rethrow.",
    },
    {
      title: "Catch-all filter registered at route level",
      explanation: "An empty `@Catch()` bound to a controller shadows every more specific global filter for those routes, because the first match wins. Keep catch-alls global.",
    },
    {
      title: "Leaking stack traces or internal messages",
      explanation: "Returning `exception.message` for unknown errors may expose SQL, file paths or secrets. Return a generic message for 5xx and log the details server-side.",
      wrong: { language: "typescript", code: `res.status(500).json({ message: (exception as Error).message, stack: (exception as Error).stack });` },
      right: { language: "typescript", code: `this.logger.error(exception);\nres.status(500).json({ statusCode: 500, message: "Internal server error", requestId });` },
    },
  ],

  bestPractices: [
    "Use interceptors for before/after concerns: timing, envelopes, timeouts, caching.",
    "Use `tap` for side effects, `map` for transforming results, `catchError` for errors.",
    "Define one error contract and implement it with a global `APP_FILTER`.",
    "Map infrastructure errors (Prisma, TypeORM, S3) to HTTP statuses in dedicated filters.",
    "Throw domain errors from services; translate to HTTP at the edge.",
    "Never return internal error details for 5xx responses; log them with a request id.",
  ],

  interview: [
    {
      question: "Can an interceptor prevent the handler from running?",
      answer: "Yes. If `intercept()` returns an Observable without calling `next.handle()` (e.g. `of(cachedValue)`), the pipes and handler never execute. This is how `CacheInterceptor` serves cache hits. Throwing in the 'before' part also prevents execution.",
      level: "intermediate",
    },
    {
      question: "How does Nest choose which exception filter handles an error?",
      answer: "It looks at filters bound to the route handler, then the controller, then global filters. Within that order it picks the first filter whose `@Catch()` types match the exception via `instanceof` (an empty `@Catch()` matches anything). Only one filter runs. If none match, the built-in `BaseExceptionFilter` handles it: HttpExceptions use their status/body, anything else becomes 500.",
      level: "intermediate",
    },
    {
      question: "Why does a timeout interceptor not stop the database query?",
      answer: "RxJS `timeout` errors the Observable and unsubscribes, but the handler's Promise (and the query behind it) keeps running; Promises are not cancellable. To actually cancel work, pass an `AbortSignal` to clients that support it or set statement timeouts in the database.",
      level: "advanced",
    },
    {
      question: "Interceptor vs middleware for logging: which and why?",
      answer: "Middleware sees every request including guard rejections and 404s, so it is right for access logs. Interceptors see only requests that pass guards, but know the handler and class (via ExecutionContext) and can measure handler time, so they suit per-endpoint metrics. Many apps use both.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "interceptor-chain",
      title: "Compose interceptors with short-circuit support",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `async function runWithInterceptors(interceptors, handler)`. Each interceptor is `async (next) => result` where `next()` returns a Promise of the inner result. The first interceptor in the array is the outermost. Return the final result. Then write three interceptor factories:\n- `envelope()` → wraps the result as `{ data: result }`\n- `cache(store, key)` → if `key in store`, return `store[key]` **without** calling `next`; otherwise call `next`, save the result in `store[key]` and return it\n- `defaultTo(value)` → if the inner result is `null` or `undefined`, return `value`.",
      requirements: ["First interceptor is outermost", "`cache` short-circuits on hits", "Handler is not called on cache hit"],
      input: `runWithInterceptors([envelope()], () => 5)`,
      expectedOutput: `{ data: 5 }`,
      starter: `async function runWithInterceptors(interceptors, handler) {
  return handler();
}
const envelope = () => async (next) => next();
const cache = (store, key) => async (next) => next();
const defaultTo = (value) => async (next) => next();
`,
      hints: [
        "Use `interceptors.reduceRight((next, icpt) => () => icpt(next), async () => handler())` and call the result.",
        "In `cache`, check `key in store` before calling `next`.",
      ],
      tests: [
        { description: "envelope", call: `runWithInterceptors([envelope()], () => 5)`, expected: { data: 5 } },
        { description: "order: outer envelope wraps inner default", call: `runWithInterceptors([envelope(), defaultTo([])], () => null)`, expected: { data: [] } },
        { description: "cache hit skips handler", call: `(async () => { let calls = 0; const store = {}; const h = () => { calls++; return "fresh"; }; await runWithInterceptors([cache(store, "k")], h); const second = await runWithInterceptors([cache(store, "k")], h); return [second, calls]; })()`, expected: ["fresh", 1] },
        { description: "cache stores the inner (unwrapped) value when inside envelope", call: `(async () => { const store = {}; const r = await runWithInterceptors([envelope(), cache(store, "p")], () => 7); return [r, store]; })()`, expected: [{ data: 7 }, { p: 7 }], hidden: true },
      ],
      solution: `async function runWithInterceptors(interceptors, handler) {
  const chain = interceptors.reduceRight((next, icpt) => () => icpt(next), async () => handler());
  return chain();
}
const envelope = () => async (next) => ({ data: await next() });
const cache = (store, key) => async (next) => {
  if (key in store) return store[key];
  const result = await next();
  store[key] = result;
  return result;
};
const defaultTo = (value) => async (next) => {
  const result = await next();
  return result === null || result === undefined ? value : result;
};`,
      explanation: "The `reduceRight` composition makes the first interceptor outermost, exactly like Nest. A cache interceptor that returns without calling `next` skips pipes and the handler entirely. Where you place it matters: inside the envelope it caches raw data, outside it would cache the envelope.",
    },
    {
      kind: "code",
      id: "error-filter",
      title: "Map errors to an HTTP error contract",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `toErrorResponse(err, requestId)` returning `{ status, body }` where body is `{ statusCode, code, message, requestId }`:\n- objects with numeric `status` (HttpException-like): status = `err.status`, code = `err.code ?? \"HTTP_ERROR\"`, message = `err.message`.\n- Prisma-like errors with `err.code === \"P2002\"` → 409, code `\"UNIQUE_VIOLATION\"`, message `\"Duplicate value for \" + err.meta.target.join(\", \")`.\n- `err.code === \"P2025\"` → 404, code `\"NOT_FOUND\"`, message `\"Record not found\"`.\n- `err.name === \"OutOfStockError\"` → 409, code `\"OUT_OF_STOCK\"`, message `err.message`.\n- anything else → 500, code `\"INTERNAL\"`, message `\"Internal server error\"` (never the original message).\nCheck the rules in the order listed.",
      requirements: ["Consistent body shape", "Specific mappings for Prisma and domain errors", "No leak of unknown error messages"],
      input: `toErrorResponse({ code: "P2002", meta: { target: ["sku"] } }, "r1")`,
      expectedOutput: `{ status: 409, body: { statusCode: 409, code: "UNIQUE_VIOLATION", message: "Duplicate value for sku", requestId: "r1" } }`,
      starter: `function toErrorResponse(err, requestId) {
  return { status: 500, body: { statusCode: 500, code: "INTERNAL", message: err.message, requestId } };
}
`,
      hints: [
        "Compute `status`, `code` and `message` with an if/else chain, then build the body once.",
        "Check `typeof err.status === \"number\"` first; be careful that `err` may be any value (even a string).",
      ],
      tests: [
        { description: "Prisma unique violation", call: `toErrorResponse({ code: "P2002", meta: { target: ["sku"] } }, "r1")`, expected: { status: 409, body: { statusCode: 409, code: "UNIQUE_VIOLATION", message: "Duplicate value for sku", requestId: "r1" } } },
        { description: "HttpException-like", call: `toErrorResponse({ status: 404, message: "Order 9 not found" }, "r2")`, expected: { status: 404, body: { statusCode: 404, code: "HTTP_ERROR", message: "Order 9 not found", requestId: "r2" } } },
        { description: "domain error", call: `(() => { const e = new Error("Product p1 is out of stock"); e.name = "OutOfStockError"; return toErrorResponse(e, "r3").body.code; })()`, expected: "OUT_OF_STOCK" },
        { description: "unknown errors do not leak", call: `toErrorResponse(new Error("connect ECONNREFUSED 10.0.0.3:5432"), "r4")`, expected: { status: 500, body: { statusCode: 500, code: "INTERNAL", message: "Internal server error", requestId: "r4" } } },
        { description: "record not found and thrown strings", call: `[toErrorResponse({ code: "P2025" }, "a").status, toErrorResponse("boom", "b").status]`, expected: [404, 500], hidden: true },
      ],
      solution: `function toErrorResponse(err, requestId) {
  let status = 500, code = "INTERNAL", message = "Internal server error";
  const e = err && typeof err === "object" ? err : {};
  if (typeof e.status === "number") {
    status = e.status; code = e.code ?? "HTTP_ERROR"; message = e.message;
  } else if (e.code === "P2002") {
    status = 409; code = "UNIQUE_VIOLATION"; message = "Duplicate value for " + e.meta.target.join(", ");
  } else if (e.code === "P2025") {
    status = 404; code = "NOT_FOUND"; message = "Record not found";
  } else if (e.name === "OutOfStockError") {
    status = 409; code = "OUT_OF_STOCK"; message = e.message;
  }
  return { status, body: { statusCode: status, code, message, requestId } };
}`,
      explanation: "This is the core of a global `AllExceptionsFilter`: normalise everything into one contract, map well-known infrastructure and domain errors to meaningful statuses, and replace unknown messages with a generic one. JavaScript lets you throw anything (even strings), so the filter must not assume `err` is an object.",
    },
  ],

  quiz: [
    {
      id: "q-before-pipes",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Code in an interceptor that runs before `next.handle()` executes before the pipes of that route.",
      answer: true,
      explanation: "Interceptors' before-phase precedes pipes; pipes run immediately before the handler inside the chain.",
    },
    {
      id: "q-default-500",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "With no custom filters, a handler throws `new Error('db down')`. What does the client receive?",
      options: ["`{ statusCode: 500, message: 'db down' }`", "`{ statusCode: 500, message: 'Internal server error' }`", "`{ statusCode: 400, message: 'db down' }`", "The process crashes"],
      answer: 1,
      explanation: "The built-in filter hides non-HttpException messages and responds with a generic 500.",
    },
    {
      id: "q-catch-error",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Which RxJS operator should a timeout interceptor use to convert `TimeoutError` into `RequestTimeoutException`?",
      options: ["map", "tap", "catchError", "filter"],
      answer: 2,
      explanation: "`catchError` receives errors from the stream and can return `throwError(() => new RequestTimeoutException())`.",
    },
    {
      id: "q-filter-instanceof",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A global filter has `@Catch(HttpException)`. Which thrown errors does it handle? (Select all that apply)",
      options: ["`new NotFoundException()`", "`new BadRequestException(['x must be a string'])` from ValidationPipe", "`new TypeError('x')`", "`new ForbiddenException()` produced by a guard returning false"],
      answers: [0, 1, 3],
      explanation: "All built-in HTTP exceptions extend `HttpException`. A `TypeError` is not one, so it falls through to the built-in 500 handling.",
    },
  ],

  recap: [
    "Interceptors wrap pipes + handler: before logic, then RxJS operators on `next.handle()` after.",
    "After-phase runs in reverse order; interceptors can short-circuit by not calling `next.handle()`.",
    "Use the HttpException hierarchy for HTTP errors; throw domain errors from services.",
    "Filters: `@Catch(types)`, resolved route → controller → global, first `instanceof` match wins.",
    "A global catch-all filter enforces one error contract and hides 5xx internals.",
  ],

  flashcards: [
    { id: "fc-icpt-sig", kind: "syntax", front: "Interceptor signature?", back: "`intercept(context: ExecutionContext, next: CallHandler): Observable<any>`" },
    { id: "fc-short-circuit", kind: "concept", front: "How does an interceptor short-circuit?", back: "Return an Observable (e.g. `of(cached)`) without calling `next.handle()`." },
    { id: "fc-catch-all", kind: "syntax", front: "Filter catching every exception?", back: "`@Catch()` with no arguments; register globally with `APP_FILTER`." },
    { id: "fc-base-filter", kind: "definition", front: "Why extend `BaseExceptionFilter`?", back: "To customise some cases and delegate the rest to Nest's default handling via `super.catch()`." },
  ],

  references: [
    { label: "NestJS: Interceptors", url: "https://docs.nestjs.com/interceptors" },
    { label: "NestJS: Exception filters", url: "https://docs.nestjs.com/exception-filters" },
    { label: "RxJS operators", url: "https://rxjs.dev/guide/operators" },
  ],
};

const requestPipeline: Module = {
  slug: "request-pipeline",
  title: "The Request Pipeline: Middleware, Guards, Interceptors, Pipes and Filters",
  level: "advanced",
  introduction: "Every request in Nest follows the same path: middleware → guards → interceptors (before) → pipes → handler → interceptors (after) → exception filters. This module makes that order second nature, then goes deep on each component, including custom decorators that connect metadata on your handlers to the guards and interceptors that read it.",
  objectives: [
    "Explain the request pipeline order and binding precedence precisely",
    "Write middleware, pipes, guards, interceptors and exception filters",
    "Build custom param, metadata and composed decorators",
    "Design a consistent error contract for an API",
  ],
  lessons: [lifecycleMiddleware, pipesGuardsDecorators, interceptorsFilters],
  quiz: [
    {
      id: "m4-order",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which component runs immediately before the route handler?",
      options: ["Guards", "Interceptors (before)", "Pipes", "Middleware"],
      answer: 2,
      explanation: "Pipes transform arguments right before the handler is invoked.",
    },
    {
      id: "m4-auth-place",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need to reject requests for routes marked `@Roles('ADMIN')` when the user is not an admin. Where does this logic belong?",
      options: ["Middleware", "Guard", "Pipe", "Exception filter"],
      answer: 1,
      explanation: "Guards decide access and can read handler metadata via Reflector.",
    },
    {
      id: "m4-onion",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "The global interceptor's after-logic runs after the route-scoped interceptor's after-logic.",
      answer: true,
      explanation: "Interceptors unwind in reverse: route → controller → global.",
    },
    {
      id: "m4-filters",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A `@Catch()` catch-all filter was added to `OrdersController`. Now the global `PrismaExceptionFilter` never maps unique violations for orders routes. Why?",
      options: ["Global filters run first", "Controller filters are checked before global ones and the catch-all matches first", "Filters cannot catch Prisma errors", "Only one filter may exist per app"],
      answer: 1,
      explanation: "The first matching filter (method → controller → global) handles the exception; a catch-all at controller level shadows global filters.",
    },
  ],
  assignment: {
    title: "Production pipeline for the orders API",
    brief: "Equip the orders API with a complete, correctly ordered request pipeline and a consistent error contract.",
    requirements: [
      "`RequestIdMiddleware` (global, excluded for `/health`) and an access-log middleware",
      "Global `JwtAuthGuard` with `@Public()` opt-out and a `RolesGuard` using `getAllAndOverride`",
      "`@CurrentUser()` param decorator and an `@Auth(...roles)` composed decorator",
      "Global `LoggingInterceptor`, `TimeoutInterceptor` (5s) and `ClassSerializerInterceptor`",
      "`PrismaExceptionFilter` and a global `AllExceptionsFilter` producing `{ statusCode, code, message, requestId }`",
    ],
    acceptanceCriteria: [
      "Unauthenticated requests get 401, wrong roles get 403, invalid params get 400, all with the same body shape",
      "Duplicate SKU creation returns 409 with code `UNIQUE_VIOLATION`",
      "5xx responses never contain internal error messages; logs contain them with the request id",
      "A unit test asserts the order of guards and interceptors using a spy log",
    ],
    stretchGoals: ["Add an idempotency interceptor that replays the stored response for a repeated `Idempotency-Key`"],
  },
  summary: [
    "Pipeline order: middleware → guards → interceptors (before) → pipes → handler → interceptors (after) → filters.",
    "Middleware is route-agnostic; guards, interceptors, pipes and filters get execution context and metadata.",
    "Custom decorators connect declarative metadata to guards and interceptors.",
    "Filters create a consistent error contract; first matching filter wins.",
  ],
};

export default requestPipeline;
