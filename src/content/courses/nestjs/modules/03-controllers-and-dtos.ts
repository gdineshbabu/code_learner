import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Controllers, routing and REST APIs                               */
/* -------------------------------------------------------------------------- */

const controllersRouting: Lesson = {
  slug: "controllers-rest-routing",
  title: "Controllers, Routing and REST API Design",
  level: "intermediate",
  minutes: 40,
  summary: "Map HTTP requests to handlers with controller and method decorators, extract request data, control status codes, version your API and design proper REST resources.",
  objectives: [
    "Declare routes with `@Controller` and HTTP method decorators",
    "Extract params, query strings, bodies and headers with parameter decorators",
    "Control status codes, headers and redirects without touching the raw response",
    "Write Express 5-compatible route paths in NestJS 11",
    "Design RESTful resources with pagination, filtering and versioning",
  ],
  keyConcepts: ["@Controller", "@Get/@Post/@Patch/@Delete", "@Param/@Query/@Body/@Headers", "@HttpCode", "Library-specific mode (@Res)", "Route ordering", "Versioning", "REST resources", "Pagination"],

  what: `A **controller** is a class decorated with \`@Controller(prefix)\` whose methods handle requests. Method decorators (\`@Get()\`, \`@Post()\`, \`@Put()\`, \`@Patch()\`, \`@Delete()\`, \`@Options()\`, \`@Head()\`, \`@All()\`) bind a method to an HTTP verb and a path relative to the prefix. **Parameter decorators** (\`@Param()\`, \`@Query()\`, \`@Body()\`, \`@Headers()\`, \`@Ip()\`, \`@Req()\`) tell Nest which part of the request to pass into each argument.

A **REST API** models the domain as **resources** (\`/orders\`, \`/orders/:id/items\`) manipulated with standard HTTP methods and status codes. Nest does not enforce REST, but its controller model maps naturally onto it.`,

  why: `Controllers are the boundary between HTTP and your domain. Doing this layer well matters because it is your public contract:

- Clients rely on **stable URLs, verbs and status codes**; a \`200\` with \`{ error }\` in the body breaks retries, caches and monitoring.
- Thin, declarative controllers make every endpoint's inputs visible at a glance, which helps reviews, Swagger generation and security audits.
- Using Nest's **standard response mode** (return a value) instead of writing to \`res\` keeps interceptors, serialization and exception filters working.
- **Versioning** lets you evolve the API without breaking mobile apps that cannot update immediately.`,

  how: `At bootstrap, the \`RoutesResolver\` combines the **global prefix** (\`app.setGlobalPrefix('api')\`), the **version** (if enabled), the **controller path** and the **method path**, then registers a handler with the platform router. For each request:

1. The platform matches the URL and method (first registered match wins, so declaration order matters).
2. Nest runs the pipeline (covered in the Request Pipeline module).
3. Parameter decorators are evaluated: \`@Param('id')\` reads \`req.params.id\`, \`@Body()\` reads the parsed JSON body, and so on. Pipes may transform each value.
4. Your method runs. Its return value (or resolved Promise / RxJS Observable) is serialised: objects and arrays become JSON, primitives are sent as-is.
5. The status code is **200** by default, **201** for \`@Post()\`, or whatever \`@HttpCode()\` sets.

If you inject \`@Res()\`, Nest switches to **library-specific mode** and *you* must send the response, unless you pass \`{ passthrough: true }\`.`,

  subtopics: [
    {
      title: "Route paths in NestJS 11 (Express 5)",
      body: `Since Nest 11 the Express adapter uses Express 5 and \`path-to-regexp\` v8:

- Wildcards must be **named**: \`@Get('files/*path')\` (matches one or more segments); use \`'{*path}'\` to also match the empty path. A bare \`'*'\` no longer works.
- Optional segments use braces: \`'/users{/:id}'\` instead of \`':id?'\`.
- Regex characters like \`(\`, \`)\`, \`?\`, \`+\` in paths are reserved; express constraints with pipes (\`ParseIntPipe\`) instead of inline regexes.

In middleware, \`forRoutes('*')\` became \`forRoutes('{*splat}')\` (Nest auto-converts some legacy patterns with a warning). Fastify uses its own router (\`find-my-way\`), which still supports \`*\`.`,
      code: {
        language: "typescript",
        code: `@Controller("files")
export class FilesController {
  @Get("*path")                   // GET /files/a/b/c.txt -> path = ["a","b","c.txt"]
  download(@Param("path") path: string[]) {
    return this.files.stream(path.join("/"));
  }
}`,
      },
    },
    {
      title: "Extracting request data",
      body: `| Decorator | Source |
|---|---|
| \`@Param('id')\` / \`@Param()\` | path params |
| \`@Query('page')\` / \`@Query()\` | query string (strings unless transformed) |
| \`@Body()\` / \`@Body('items')\` | parsed request body |
| \`@Headers('x-request-id')\` | request headers (lower-cased) |
| \`@Ip()\`, \`@HostParam()\` | client IP, host params for host-based routing |
| \`@Req()\`, \`@Res()\` | raw platform objects (avoid unless necessary) |

All path and query values arrive as **strings**. Convert and validate them with pipes (\`ParseIntPipe\`, \`ParseUUIDPipe\`) or a DTO with \`transform: true\`.`,
    },
    {
      title: "Status codes, headers and redirects",
      body: `Use decorators instead of the response object so the endpoint stays platform-agnostic and testable:

- \`@HttpCode(204)\` for deletes with no body; \`@HttpCode(202)\` when work is queued.
- \`@Header('Cache-Control', 'no-store')\` for static headers.
- \`@Redirect(url, 301)\`, overridable by returning \`{ url, statusCode }\`.
- Throw \`HttpException\` subclasses (\`NotFoundException\`, \`ConflictException\`) for error statuses.

When you truly need the response object (streaming a file, setting a cookie), use \`@Res({ passthrough: true })\`: you can set headers/cookies and still *return* the body through Nest. For streaming, return a \`StreamableFile\`.`,
      code: {
        language: "typescript",
        code: `@Post("login")
@HttpCode(200)                                       // login creates nothing: 200, not 201
login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
  const { accessToken, refreshToken } = this.auth.login(dto);
  res.cookie("refresh_token", refreshToken, { httpOnly: true, secure: true, sameSite: "strict" });
  return { accessToken };                            // still serialised by Nest
}`,
      },
    },
    {
      title: "REST design: resources, pagination, idempotency, versioning",
      body: `- **Nouns, not verbs**: \`POST /orders\`, not \`POST /createOrder\`. State changes that do not fit CRUD become sub-resources: \`POST /orders/:id/cancellation\`.
- **Status codes**: 200 OK, 201 Created (+ \`Location\` header), 204 No Content, 400 validation error, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict, 422 semantic error, 429 throttled.
- **Pagination**: offset (\`?page=2&limit=20\`) is simple but slow and unstable on large, changing tables; **cursor** pagination (\`?after=<opaque id>&limit=20\`) is stable and index-friendly.
- **Idempotency**: GET, PUT and DELETE are idempotent by definition. Make POST safe to retry with an \`Idempotency-Key\` header (implemented in the capstone).
- **Versioning**: \`app.enableVersioning({ type: VersioningType.URI })\` plus \`@Controller({ path: 'orders', version: '1' })\` or \`@Version('2')\` on a method. Header and media-type versioning are also supported.`,
    },
  ],

  syntax: {
    body: "A complete REST controller for orders.",
    code: {
      language: "typescript",
      filename: "src/orders/orders.controller.ts",
      code: `@Controller({ path: "orders", version: "1" })         // /api/v1/orders with prefix + URI versioning
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()                                               // GET /orders?status=PAID&limit=20&after=...
  list(@Query() query: ListOrdersQueryDto) {
    return this.orders.list(query);
  }

  @Get(":id")                                          // GET /orders/:id
  findOne(@Param("id", ParseUUIDPipe) id: string) {
    return this.orders.findOne(id);
  }

  @Post()                                              // 201 Created
  create(@Body() dto: CreateOrderDto) {
    return this.orders.create(dto);
  }

  @Patch(":id")
  update(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateOrderDto) {
    return this.orders.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(204)                                       // no body
  remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.orders.remove(id);
  }
}`,
    },
  },

  examples: [
    {
      id: "route-matching",
      title: "How route patterns match (Express 5 style)",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Simplified matcher: ":name" captures one segment, "*name" captures the rest.
function match(pattern, url) {
  const p = pattern.split("/").filter(Boolean);
  const u = url.split("/").filter(Boolean);
  const params = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith("*")) {
      if (i >= u.length) return null;             // "*name" needs at least one segment
      params[p[i].slice(1)] = u.slice(i);
      return params;
    }
    if (i >= u.length) return null;
    if (p[i].startsWith(":")) params[p[i].slice(1)] = u[i];
    else if (p[i] !== u[i]) return null;
  }
  return p.length === u.length ? params : null;
}

console.log(match("/orders/:id", "/orders/42"));
console.log(match("/orders/:id", "/orders/42/items"));
console.log(match("/files/*path", "/files/2025/report.pdf"));
console.log(match("/files/*path", "/files"));`,
      expectedOutput: `{ id: '42' }
null
{ path: [ '2025', 'report.pdf' ] }
null`,
      explanation: "Path params are always strings, and a named wildcard captures the remaining segments as an array in Express 5. A route must match the whole path, so `/orders/:id` does not match `/orders/42/items`. That needs its own route, ideally a sub-resource controller.",
    },
    {
      id: "route-order",
      title: "Route declaration order matters",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const routes = [];
const register = (pattern, name) => routes.push({ pattern, name });
const matches = (pattern, url) => {
  const p = pattern.split("/"), u = url.split("/");
  return p.length === u.length && p.every((seg, i) => seg.startsWith(":") || seg === u[i]);
};
const dispatch = (url) => routes.find((r) => matches(r.pattern, url))?.name ?? "404";

// Wrong order: ":id" is declared before "stats"
register("/orders/:id", "findOne");
register("/orders/stats", "stats");
console.log("wrong order:", dispatch("/orders/stats"));

// Correct order: static segments first
routes.length = 0;
register("/orders/stats", "stats");
register("/orders/:id", "findOne");
console.log("right order:", dispatch("/orders/stats"));
console.log("right order:", dispatch("/orders/7"));`,
      expectedOutput: `wrong order: findOne
right order: stats
right order: findOne`,
      explanation: "Routes are registered in the order methods appear in the controller, and the first match wins. If `@Get(':id')` comes before `@Get('stats')`, a request for `/orders/stats` reaches `findOne` with `id = 'stats'` (and a `ParseUUIDPipe` would then reject it with 400). Declare static paths before parameterised ones.",
    },
    {
      id: "nested-resource",
      title: "Sub-resources and action endpoints",
      level: "advanced",
      language: "typescript",
      filename: "src/orders/order-items.controller.ts",
      code: `@Controller("orders/:orderId/items")
export class OrderItemsController {
  constructor(private readonly items: OrderItemsService) {}

  @Get()
  list(@Param("orderId", ParseUUIDPipe) orderId: string) {
    return this.items.list(orderId);
  }

  @Post()
  add(@Param("orderId", ParseUUIDPipe) orderId: string, @Body() dto: AddItemDto) {
    return this.items.add(orderId, dto);
  }
}

@Controller("orders/:orderId")
export class OrderActionsController {
  constructor(private readonly orders: OrdersService) {}

  // State transition modelled as creating a "cancellation" sub-resource
  @Post("cancellation")
  @HttpCode(202)
  cancel(@Param("orderId", ParseUUIDPipe) orderId: string, @Body() dto: CancelOrderDto) {
    return this.orders.cancel(orderId, dto.reason);
  }
}`,
      explanation: "Path params declared in the controller prefix (`:orderId`) are available to every method. Splitting sub-resources into their own controllers keeps classes small. Using `POST /orders/:id/cancellation` instead of `PATCH { status: 'CANCELLED' }` lets the server enforce the state machine and record a reason.",
    },
    {
      id: "cursor-pagination",
      title: "Real-world: cursor pagination endpoint",
      level: "real-world",
      language: "typescript",
      filename: "src/orders/orders.service.ts",
      code: `export class ListOrdersQueryDto {
  @IsOptional() @IsEnum(OrderStatus) status?: OrderStatus;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsString() after?: string;          // opaque cursor
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async list({ status, limit, after }: ListOrdersQueryDto) {
    const cursor = after ? JSON.parse(Buffer.from(after, "base64url").toString()) : undefined;
    const rows = await this.prisma.order.findMany({
      where: {
        status,
        ...(cursor && { OR: [{ createdAt: { lt: new Date(cursor.createdAt) } },
                             { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } }] }),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], // stable, index-backed order
      take: limit + 1,                                   // fetch one extra to know if there is a next page
    });
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    return {
      data: page,
      nextCursor: rows.length > limit && last
        ? Buffer.from(JSON.stringify({ createdAt: last.createdAt, id: last.id })).toString("base64url")
        : null,
    };
  }
}`,
      explanation: "Keyset (cursor) pagination filters on the sort key instead of skipping N rows, so page 500 is as fast as page 1 and new inserts do not shift results between pages. A composite index on `(created_at DESC, id DESC)` backs the query. Fetching `limit + 1` rows tells you whether another page exists without a `COUNT(*)`.",
    },
  ],

  internals: `### From decorator to registered route

\`@Get(':id')\` stores \`PATH_METADATA = ':id'\` and \`METHOD_METADATA = RequestMethod.GET\` on the method. At bootstrap the \`RouterExplorer\` scans each controller's prototype, reads these keys, builds full paths (prefix, version, controller path, method path) and calls \`router.get(path, handler)\` on the adapter.

The \`handler\` is produced by \`RouterExecutionContext.create()\`. It pre-computes, once per route:

- the guards, interceptors, pipes and filters that apply (global + controller + method);
- an **argument factory** for each parameter decorator (\`ROUTE_ARGS_METADATA\`), e.g. \`(req) => req.params.id\` for \`@Param('id')\`;
- the response strategy: \`@HttpCode\`, \`@Header\`, \`@Redirect\` metadata, whether \`@Res()\` is used, and whether the result is an Observable or Promise.

At request time this handler extracts arguments, runs pipes, calls your method and hands the result to the adapter's \`reply()\` (\`res.status(code).json(body)\` on Express).

### Library-specific mode

If a handler parameter uses \`@Res()\` / \`@Response()\` *without* passthrough, Nest skips its own \`reply()\` call. Interceptors that \`map()\` the result then have no effect, and forgetting to send leaves the request hanging until a timeout.`,

  mistakes: [
    {
      title: "Injecting @Res() and returning a value",
      explanation: "With `@Res()` Nest no longer sends the response; your return value is ignored and the client hangs if you never call `res.send`. Use passthrough or return a value.",
      wrong: { language: "typescript", code: `@Get()\nfindAll(@Res() res: Response) {\n  return this.orders.findAll(); // never sent\n}` },
      right: { language: "typescript", code: `@Get()\nfindAll() {\n  return this.orders.findAll();\n}` },
    },
    {
      title: "Using a bare '*' wildcard after upgrading to Nest 11",
      explanation: "Express 5 rejects unnamed wildcards. Name them.",
      wrong: { language: "typescript", code: `@Get("docs/*")` },
      right: { language: "typescript", code: `@Get("docs/*path")` },
    },
    {
      title: "Treating query and path params as numbers",
      explanation: "`@Query('limit') limit: number` is only a TypeScript annotation; the runtime value is the string `'20'`, and `limit + 1` becomes `'201'`. Use `ParseIntPipe` or a DTO with `@Type(() => Number)` and `transform: true`.",
      wrong: { language: "typescript", code: `@Get()\nlist(@Query("limit") limit: number) { return this.repo.take(limit + 1); } // "20" + 1 = "201"` },
      right: { language: "typescript", code: `@Get()\nlist(@Query("limit", new DefaultValuePipe(20), ParseIntPipe) limit: number) { return this.repo.take(limit + 1); }` },
    },
    {
      title: "Returning 200 with an error payload",
      explanation: "`return { error: 'not found' }` with status 200 hides failures from clients, caches and monitoring. Throw `NotFoundException` so the status code is correct.",
    },
  ],

  bestPractices: [
    "Keep handlers declarative: extract inputs with decorators, delegate to a service, return the result.",
    "Validate and convert every param and query value with pipes or DTOs.",
    "Declare static routes before parameterised routes in the same controller.",
    "Return correct status codes: 201 for creation, 204 for empty deletes, 202 for queued work.",
    "Prefer cursor pagination for large or frequently changing collections and cap `limit`.",
    "Enable versioning from day one; it is cheap now and painful to retrofit.",
  ],

  interview: [
    {
      question: "What is the difference between standard and library-specific response handling in Nest?",
      answer: "In standard mode the handler returns a value (or Promise/Observable) and Nest serialises it, applies `@HttpCode`/`@Header`, and runs interceptors on the result. In library-specific mode you inject `@Res()` and send the response yourself; Nest does not send anything, so interceptor transformations are bypassed. `@Res({ passthrough: true })` combines both: you can set cookies/headers on the native response while still returning the body.",
      level: "intermediate",
    },
    {
      question: "Why might `GET /orders/stats` hit the `findOne` handler?",
      answer: "Routes are registered in declaration order and the first match wins. If `@Get(':id')` is declared before `@Get('stats')`, `:id` matches `stats`. Declare static routes first, or constrain the param (e.g. `ParseUUIDPipe` rejects it, though it then returns 400 instead of reaching `stats`).",
      level: "beginner",
    },
    {
      question: "Offset vs cursor pagination: when would you use each?",
      answer: "Offset (`LIMIT/OFFSET`) is easy, supports jumping to page N and showing totals, and is fine for small, slowly changing datasets. Cursor/keyset pagination filters by the last seen sort key; it stays fast at depth (no scanning skipped rows) and is stable when rows are inserted, so it fits feeds, large tables and infinite scroll. It cannot jump to arbitrary pages.",
      level: "intermediate",
    },
    {
      question: "What changed for route paths when NestJS 11 moved to Express 5?",
      answer: "Express 5 uses path-to-regexp v8: wildcards must be named (`*splat`, or `{*splat}` to include the root), optional parts use braces instead of `?`, and inline regex characters in paths are no longer supported. Middleware `forRoutes('*')` should become `forRoutes('{*splat}')`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "router",
      title: "Implement a first-match router with params",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createRouter()` returning `{ add(method, pattern, name), dispatch(method, url) }`. Patterns contain static segments and `:param` segments (one segment each). `dispatch` returns `{ handler, params }` for the **first** registered route whose method and path match (segment counts must be equal), or `{ handler: null, status: 404 }` if no path matches, or `{ handler: null, status: 405 }` if some route matches the path but none with that method. Ignore query strings (`?…`) and trailing slashes.",
      requirements: ["First registered match wins", "`:param` captures one segment as a string", "404 vs 405 distinction", "Strip query strings and trailing slashes"],
      input: `r.add("GET", "/orders/:id", "findOne"); r.dispatch("GET", "/orders/42?x=1")`,
      expectedOutput: `{ handler: "findOne", params: { id: "42" } }`,
      starter: `function createRouter() {
  const routes = [];
  return {
    add(method, pattern, name) { routes.push({ method, pattern, name }); },
    dispatch(method, url) {
      const route = routes.find((r) => r.method === method && r.pattern === url);
      return route ? { handler: route.name, params: {} } : { handler: null, status: 404 };
    },
  };
}
`,
      hints: [
        "Normalise with `url.split(\"?\")[0].split(\"/\").filter(Boolean)` and do the same for the pattern.",
        "Write `matchPath(patternSegs, urlSegs)` returning a params object or `null`.",
        "Track whether any route matched the path at all (for 405) while searching for one that also matches the method.",
      ],
      tests: [
        { description: "param extraction and query stripping", call: `(() => { const r = createRouter(); r.add("GET", "/orders/:id", "findOne"); return r.dispatch("GET", "/orders/42?x=1"); })()`, expected: { handler: "findOne", params: { id: "42" } } },
        { description: "first match wins", call: `(() => { const r = createRouter(); r.add("GET", "/orders/:id", "findOne"); r.add("GET", "/orders/stats", "stats"); return r.dispatch("GET", "/orders/stats").handler; })()`, expected: "findOne" },
        { description: "405 when path exists for another method", call: `(() => { const r = createRouter(); r.add("GET", "/orders", "list"); return r.dispatch("DELETE", "/orders"); })()`, expected: { handler: null, status: 405 } },
        { description: "404 when nothing matches", call: `(() => { const r = createRouter(); r.add("GET", "/orders", "list"); return r.dispatch("GET", "/users"); })()`, expected: { handler: null, status: 404 } },
        { description: "trailing slash and nested params", call: `(() => { const r = createRouter(); r.add("POST", "/orders/:orderId/items/:itemId", "update"); return r.dispatch("POST", "/orders/a1/items/b2/"); })()`, expected: { handler: "update", params: { orderId: "a1", itemId: "b2" } }, hidden: true },
      ],
      solution: `function createRouter() {
  const routes = [];
  const segs = (s) => s.split("?")[0].split("/").filter(Boolean);
  function matchPath(p, u) {
    if (p.length !== u.length) return null;
    const params = {};
    for (let i = 0; i < p.length; i++) {
      if (p[i].startsWith(":")) params[p[i].slice(1)] = u[i];
      else if (p[i] !== u[i]) return null;
    }
    return params;
  }
  return {
    add(method, pattern, name) { routes.push({ method, segs: segs(pattern), name }); },
    dispatch(method, url) {
      const u = segs(url);
      let pathMatched = false;
      for (const r of routes) {
        const params = matchPath(r.segs, u);
        if (!params) continue;
        pathMatched = true;
        if (r.method === method) return { handler: r.name, params };
      }
      return { handler: null, status: pathMatched ? 405 : 404 };
    },
  };
}`,
      explanation: "This is the essence of Express/Fastify routing: ordered (or tree-based) matching with captured string params. The 405 case shows why REST semantics matter: the resource exists but does not support the verb. Note that Express itself returns 404 for unsupported methods unless you add handling; Fastify can be configured to return 405.",
    },
    {
      kind: "code",
      id: "cursor-paginate",
      title: "Keyset pagination over a sorted list",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `paginate(rows, limit, after)` for rows `{ id, createdAt }` (createdAt is a number). Sort by `createdAt` descending, then `id` descending (string comparison). Return `{ data, nextCursor }`: `data` has at most `limit` rows that come strictly *after* the cursor in that order; `nextCursor` is `\"<createdAt>:<id>\"` of the last returned row if more rows remain, otherwise `null`. `after` is `undefined` for the first page or a cursor string. Do not mutate `rows`.",
      requirements: ["Stable sort by (createdAt desc, id desc)", "Rows strictly after the cursor", "nextCursor only when more rows exist", "No mutation of input"],
      input: `paginate([{ id: "a", createdAt: 1 }, { id: "b", createdAt: 3 }, { id: "c", createdAt: 2 }], 2)`,
      expectedOutput: `{ data: [{ id: "b", createdAt: 3 }, { id: "c", createdAt: 2 }], nextCursor: "2:c" }`,
      starter: `function paginate(rows, limit, after) {
  return { data: rows.slice(0, limit), nextCursor: null };
}
`,
      hints: [
        "Copy and sort: `[...rows].sort((x, y) => y.createdAt - x.createdAt || (y.id > x.id ? 1 : y.id < x.id ? -1 : 0))`.",
        "Parse the cursor with `split(\":\")` and keep rows where `createdAt < c` or (`createdAt === c` and `id < cursorId`).",
        "Take `limit + 1` rows to know whether another page exists.",
      ],
      tests: [
        { description: "first page", call: `paginate([{ id: "a", createdAt: 1 }, { id: "b", createdAt: 3 }, { id: "c", createdAt: 2 }], 2)`, expected: { data: [{ id: "b", createdAt: 3 }, { id: "c", createdAt: 2 }], nextCursor: "2:c" } },
        { description: "second page has no next cursor", call: `paginate([{ id: "a", createdAt: 1 }, { id: "b", createdAt: 3 }, { id: "c", createdAt: 2 }], 2, "2:c")`, expected: { data: [{ id: "a", createdAt: 1 }], nextCursor: null } },
        { description: "ties on createdAt broken by id", call: `paginate([{ id: "x", createdAt: 5 }, { id: "y", createdAt: 5 }, { id: "z", createdAt: 5 }], 1, "5:y")`, expected: { data: [{ id: "x", createdAt: 5 }], nextCursor: null } },
        { description: "exact page size leaves no next cursor", call: `paginate([{ id: "a", createdAt: 1 }, { id: "b", createdAt: 2 }], 2)`, expected: { data: [{ id: "b", createdAt: 2 }, { id: "a", createdAt: 1 }], nextCursor: null }, hidden: true },
        { description: "input not mutated", call: `(() => { const rows = [{ id: "a", createdAt: 1 }, { id: "b", createdAt: 2 }]; paginate(rows, 1); return rows[0].id; })()`, expected: "a", hidden: true },
      ],
      solution: `function paginate(rows, limit, after) {
  const sorted = [...rows].sort((x, y) => y.createdAt - x.createdAt || (y.id > x.id ? 1 : y.id < x.id ? -1 : 0));
  let candidates = sorted;
  if (after) {
    const [c, id] = after.split(":");
    const createdAt = Number(c);
    candidates = sorted.filter((r) => r.createdAt < createdAt || (r.createdAt === createdAt && r.id < id));
  }
  const window = candidates.slice(0, limit + 1);
  const data = window.slice(0, limit);
  const last = data[data.length - 1];
  return { data, nextCursor: window.length > limit && last ? last.createdAt + ":" + last.id : null };
}`,
      explanation: "Keyset pagination needs a total, deterministic order, hence the `id` tie-breaker. The `WHERE (created_at, id) < (cursor)` filter maps directly to an index range scan in PostgreSQL. Fetching one extra row is the cheap way to decide whether to return a next cursor.",
    },
  ],

  quiz: [
    {
      id: "q-post-status",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What status code does a `@Post()` handler return by default when it completes successfully?",
      options: ["200", "201", "202", "204"],
      answer: 1,
      explanation: "POST handlers default to 201 Created; all other methods default to 200. Change it with `@HttpCode()`.",
    },
    {
      id: "q-query-type",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Without any pipes, what does this handler return for `GET /items?limit=20`?",
      code: { language: "typescript", code: `@Get()\nlist(@Query("limit") limit: number) {\n  return { next: limit + 1 };\n}` },
      options: ["`{ \"next\": 21 }`", "`{ \"next\": \"201\" }`", "A 400 validation error", "`{ \"next\": null }`"],
      answer: 1,
      explanation: "Query values are strings at runtime. The `number` annotation does nothing without a pipe, so `'20' + 1` concatenates.",
    },
    {
      id: "q-res",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "A handler injects `@Res() res` (no passthrough) and returns `this.service.findAll()`. Nest will still send the returned value as JSON.",
      answer: false,
      explanation: "With `@Res()` and no passthrough, Nest leaves sending to you; the return value is ignored and the request hangs.",
    },
    {
      id: "q-wildcard",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "In NestJS 11 with Express 5, complete the decorator so it matches `/assets/css/site.css`: `@Get(\"assets/____\")` (use a wildcard named `path`).",
      accepted: ["*path"],
      explanation: "Named wildcards are required in Express 5: `*path` captures the remaining segments.",
    },
  ],

  recap: [
    "Controllers map routes to methods with `@Controller` + verb decorators; first registered match wins.",
    "Parameter decorators extract params, query, body and headers; all path/query values are strings.",
    "Return values are serialised; 200 by default, 201 for POST, `@HttpCode` to override.",
    "Avoid `@Res()` unless needed; use passthrough to keep Nest features working.",
    "NestJS 11 + Express 5 requires named wildcards; design REST resources, pagination and versioning deliberately.",
  ],

  flashcards: [
    { id: "fc-param-decos", kind: "syntax", front: "Decorators to read path param, query and body?", back: "`@Param('id')`, `@Query('page')`, `@Body()`." },
    { id: "fc-passthrough", kind: "concept", front: "What does `@Res({ passthrough: true })` do?", back: "Gives access to the native response (cookies/headers) while Nest still sends the returned value." },
    { id: "fc-route-order", kind: "mistake", front: "Why does `/orders/stats` reach `findOne`?", back: "`@Get(':id')` was declared before `@Get('stats')`; first match wins." },
    { id: "fc-versioning", kind: "syntax", front: "Enable URI versioning?", back: "`app.enableVersioning({ type: VersioningType.URI })` + `@Controller({ path, version: '1' })`." },
  ],

  references: [
    { label: "NestJS: Controllers", url: "https://docs.nestjs.com/controllers" },
    { label: "NestJS: Versioning", url: "https://docs.nestjs.com/techniques/versioning" },
    { label: "Express 5 migration guide", url: "https://expressjs.com/en/guide/migrating-5.html" },
    { label: "MDN: HTTP response status codes", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Status" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: DTOs, validation and serialization                               */
/* -------------------------------------------------------------------------- */

const dtosValidation: Lesson = {
  slug: "dtos-validation-serialization",
  title: "DTOs, Validation and Serialization",
  level: "intermediate",
  minutes: 45,
  summary: "Define request and response contracts with DTO classes, validate and transform input with ValidationPipe, and control output with class-transformer serialization.",
  objectives: [
    "Write DTO classes with class-validator decorators",
    "Configure `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) and explain each option",
    "Validate nested objects and arrays",
    "Derive DTOs with mapped types (`PartialType`, `PickType`, `OmitType`, `IntersectionType`)",
    "Hide and reshape response data with `ClassSerializerInterceptor`, `@Exclude`, `@Expose` and groups",
  ],
  keyConcepts: ["DTO", "class-validator", "class-transformer", "ValidationPipe", "whitelist", "transform", "Nested validation", "Mapped types", "ClassSerializerInterceptor", "@Exclude / @Expose"],

  what: `A **DTO (Data Transfer Object)** is a class describing the shape of data that crosses your API boundary: what a client may send (\`CreateOrderDto\`) or what you send back (\`OrderResponseDto\`). Classes (not interfaces) are used because they exist at runtime, so decorators can attach validation and transformation rules to them.

- **Validation** checks incoming data against the DTO's rules using **class-validator** decorators (\`@IsString()\`, \`@IsInt()\`, \`@Min(1)\`, \`@IsEmail()\`, \`@ValidateNested()\`).
- **Transformation** converts plain JSON into DTO instances and coerces types using **class-transformer** (\`@Type(() => Number)\`).
- **Serialization** controls what leaves the server: removing \`passwordHash\`, renaming fields, exposing computed properties, using \`@Exclude()\` / \`@Expose()\` and \`ClassSerializerInterceptor\`.`,

  why: `Every byte from a client is untrusted. Without validation:

- \`quantity: -5\` creates a negative order; \`quantity: "5"\` silently concatenates strings.
- **Mass assignment**: a client sends \`{ "role": "ADMIN" }\` along with their profile update and your \`prisma.user.update({ data: body })\` happily writes it.
- Deeply nested or huge payloads can crash handlers or the database.

Without serialization, returning an entity leaks internal fields (\`passwordHash\`, \`stripeCustomerId\`, soft-delete flags). DTOs give one declarative place for each contract, which also feeds Swagger documentation (see the API documentation lesson).`,

  how: `\`ValidationPipe\` runs for each handler argument whose metatype is a class (e.g. \`@Body() dto: CreateOrderDto\`):

1. **plainToInstance**: class-transformer turns the plain object into a \`CreateOrderDto\` instance, applying \`@Type()\` conversions (and implicit conversion if enabled).
2. **validate**: class-validator reads the decorators' metadata and checks every property. With \`whitelist: true\`, properties *without any decorator* are stripped; with \`forbidNonWhitelisted: true\`, they cause an error instead.
3. On failure, the pipe throws \`BadRequestException\` with a \`message\` array such as \`["quantity must not be less than 1"]\`.
4. On success, the handler receives the **transformed instance** if \`transform: true\`, otherwise the original plain object.

For output, \`ClassSerializerInterceptor\` calls \`instanceToPlain()\` on the value your handler returns. That only applies \`@Exclude\`/\`@Expose\` rules if the value is an **instance of the decorated class**, not a plain object from the ORM.`,

  subtopics: [
    {
      title: "Global ValidationPipe options",
      body: `| Option | Effect | Recommendation |
|---|---|---|
| \`whitelist\` | strip properties without decorators | **true** (prevents mass assignment) |
| \`forbidNonWhitelisted\` | reject unknown properties with 400 | true for strict public APIs |
| \`transform\` | pass DTO instances and convert primitives for params/query | true |
| \`transformOptions.enableImplicitConversion\` | convert using TS types (\`'5'\` → 5 for \`number\`) | convenient; explicit \`@Type\` is clearer |
| \`stopAtFirstError\` | one message per property | optional |
| \`disableErrorMessages\` | hide details in production | rarely needed; messages help clients |
| \`exceptionFactory\` | custom error shape | for a consistent error contract |

Register it globally with \`app.useGlobalPipes(...)\` in \`main.ts\` or as an \`APP_PIPE\` provider (which allows DI and is picked up by e2e tests that build the app from \`AppModule\`).`,
      code: {
        language: "typescript",
        filename: "src/main.ts",
        code: `app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion: false },
  }),
);`,
      },
    },
    {
      title: "Nested objects, arrays and conditional rules",
      body: `class-validator does not descend into nested objects unless told to. Combine \`@ValidateNested()\` (validate it) with \`@Type(() => ItemDto)\` (instantiate it as the class, so its decorators exist). For arrays add \`{ each: true }\` and size limits (\`@ArrayMinSize\`, \`@ArrayMaxSize\`) to cap payload size. \`@ValidateIf((o) => o.type === 'card')\` applies rules conditionally, and custom constraints (\`@Validate(MyConstraint)\` or \`registerDecorator\`) cover domain rules.`,
      code: {
        language: "typescript",
        filename: "src/orders/dto/create-order.dto.ts",
        code: `export class OrderItemDto {
  @IsUUID() productId: string;
  @IsInt() @Min(1) @Max(100) quantity: number;
}

export class CreateOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)                // without this, items stay plain objects and are NOT validated
  items: OrderItemDto[];

  @IsOptional() @IsString() @MaxLength(500)
  note?: string;
}`,
      },
    },
    {
      title: "Mapped types: derive, don't duplicate",
      body: `\`@nestjs/mapped-types\` (or the same helpers from \`@nestjs/swagger\`, which also carry API metadata) generate new DTO classes that **inherit validation rules**:

- \`PartialType(CreateUserDto)\`: all properties optional, perfect for PATCH.
- \`PickType(CreateUserDto, ['email'] as const)\` / \`OmitType(CreateUserDto, ['password'] as const)\`.
- \`IntersectionType(A, B)\` merges two DTOs.

They compose: \`PartialType(OmitType(CreateUserDto, ['email'] as const))\`.`,
      code: {
        language: "typescript",
        code: `export class CreateUserDto {
  @IsEmail() email: string;
  @IsString() @MinLength(12) password: string;
  @IsString() @MaxLength(80) displayName: string;
}
export class UpdateProfileDto extends PartialType(OmitType(CreateUserDto, ["email", "password"] as const)) {}`,
      },
    },
    {
      title: "Serialization with ClassSerializerInterceptor",
      body: `Register \`ClassSerializerInterceptor\` globally (\`APP_INTERCEPTOR\` or \`app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)))\`). Then decorate response classes:

- \`@Exclude()\` on a property removes it (e.g. \`passwordHash\`).
- \`@Expose()\` on a getter adds a computed field; \`@Expose({ name: 'created_at' })\` renames.
- \`@Exclude()\` on the class + \`@Expose()\` on chosen fields = **allow-list** serialization (safer: new DB columns are hidden by default).
- \`@Expose({ groups: ['admin'] })\` with \`@SerializeOptions({ groups: ['admin'] })\` on a route shows fields to certain audiences.

Since Nest 10, \`@SerializeOptions({ type: UserResponseDto })\` lets you return plain objects and still have them transformed into the class before serialization.`,
      code: {
        language: "typescript",
        filename: "src/users/dto/user-response.dto.ts",
        code: `@Exclude()                                      // allow-list: hide everything by default
export class UserResponseDto {
  @Expose() id: string;
  @Expose() email: string;
  @Expose({ groups: ["admin"] }) role: Role;
  passwordHash: string;                         // never exposed

  @Expose() get initials() { return this.email.slice(0, 2).toUpperCase(); }

  constructor(partial: Partial<UserResponseDto>) { Object.assign(this, partial); }
}

@Get("me")
me(@CurrentUser() user: User) {
  return new UserResponseDto(user);               // must be an instance for @Exclude/@Expose to apply
}`,
      },
    },
  ],

  syntax: {
    body: "Request DTO, handler, and the error response ValidationPipe produces.",
    code: {
      language: "typescript",
      code: `export class CreateProductDto {
  @IsString() @Length(3, 32) sku: string;
  @IsString() @MaxLength(120) name: string;
  @IsInt() @Min(0) priceCents: number;
  @IsInt() @Min(0) @IsOptional() stock?: number = 0;
}

@Post()
create(@Body() dto: CreateProductDto) {        // dto is a validated CreateProductDto instance
  return this.products.create(dto);
}

// POST /products { "sku": "K1", "priceCents": -1, "isAdmin": true }  (with forbidNonWhitelisted)
// 400 {
//   "statusCode": 400,
//   "error": "Bad Request",
//   "message": ["property isAdmin should not exist", "sku must be longer than or equal to 3 characters",
//               "name must be a string", "priceCents must not be less than 0"]
// }`,
    },
  },

  examples: [
    {
      id: "mini-validation-pipe",
      title: "A miniature ValidationPipe",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Rules stand in for class-validator decorators on a DTO class.
const CreateOrderItemDto = {
  productId: [(v) => typeof v === "string" || "productId must be a string"],
  quantity: [
    (v) => Number.isInteger(v) || "quantity must be an integer number",
    (v) => v >= 1 || "quantity must not be less than 1",
  ],
};

function validationPipe(body, dto, { whitelist = false } = {}) {
  const errors = [];
  for (const [field, rules] of Object.entries(dto)) {
    for (const rule of rules) {
      const result = rule(body[field]);
      if (result !== true) { errors.push(result); break; }
    }
  }
  if (errors.length) return { statusCode: 400, message: errors };
  if (!whitelist) return body;
  return Object.fromEntries(Object.entries(body).filter(([k]) => k in dto));
}

console.log(validationPipe({ productId: "p1", quantity: 2 }, CreateOrderItemDto));
console.log(validationPipe({ productId: 7, quantity: 0 }, CreateOrderItemDto));
console.log(validationPipe({ productId: "p1", quantity: 1, price: 0 }, CreateOrderItemDto, { whitelist: true }));`,
      expectedOutput: `{ productId: 'p1', quantity: 2 }
{ statusCode: 400, message: [ 'productId must be a string', 'quantity must not be less than 1' ] }
{ productId: 'p1', quantity: 1 }`,
      explanation: "The real pipe does the same three things: run every rule attached to every property, collect human-readable messages into a 400 response, and (with `whitelist`) strip properties that have no rules. The third call shows why whitelisting matters: a client-supplied `price` never reaches your service.",
    },
    {
      id: "transform-types",
      title: "Why `transform` and `@Type` matter for query strings",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const query = { page: "2", limit: "50", active: "false" }; // everything in a URL is a string

// Without transform:
console.log(query.page + 1, Boolean(query.active));

// With @Type(() => Number) and an explicit boolean transform:
const toNumber = (v) => (v === undefined ? undefined : Number(v));
const toBoolean = (v) => v === "true" || v === true;
const dto = { page: toNumber(query.page), limit: toNumber(query.limit), active: toBoolean(query.active) };
console.log(dto.page + 1, dto.active);`,
      expectedOutput: `21 true
3 false`,
      explanation: "`'2' + 1` is `'21'` and `Boolean('false')` is `true`, two classic bugs. `@Type(() => Number)` fixes numbers, but beware: `enableImplicitConversion` turns the string `'false'` into `true` for boolean properties. Use an explicit `@Transform(({ value }) => value === 'true')` for boolean query flags.",
    },
    {
      id: "serialization-model",
      title: "Allow-list serialization with groups",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Metadata as @Exclude() on the class and @Expose() on fields would record it.
const UserResponse = {
  exposed: { id: [], email: [], role: ["admin"], lastLoginIp: ["admin"] },
  computed: { initials: (u) => u.email.slice(0, 2).toUpperCase() },
};

function instanceToPlain(entity, schema, groups = []) {
  const out = {};
  for (const [field, fieldGroups] of Object.entries(schema.exposed)) {
    const visible = fieldGroups.length === 0 || fieldGroups.some((g) => groups.includes(g));
    if (visible && field in entity) out[field] = entity[field];
  }
  for (const [name, fn] of Object.entries(schema.computed)) out[name] = fn(entity);
  return out;
}

const user = { id: "u1", email: "ada@shop.test", role: "CUSTOMER", passwordHash: "$argon2id$...", lastLoginIp: "10.0.0.5" };
console.log(instanceToPlain(user, UserResponse));
console.log(instanceToPlain(user, UserResponse, ["admin"]));`,
      expectedOutput: `{ id: 'u1', email: 'ada@shop.test', initials: 'AD' }
{ id: 'u1', email: 'ada@shop.test', role: 'CUSTOMER', lastLoginIp: '10.0.0.5', initials: 'AD' }`,
      explanation: "With an allow-list, `passwordHash` can never leak, even if someone adds new sensitive columns later. Groups let the same DTO serve customers and admins differently; in Nest you pass them with `@SerializeOptions({ groups: ['admin'] })` on admin routes.",
    },
    {
      id: "real-world-dtos",
      title: "Real-world: order DTOs with nested items and response mapping",
      level: "real-world",
      language: "typescript",
      filename: "src/orders/dto/order.dto.ts",
      code: `export class CreateOrderDto {
  @ApiProperty({ type: [OrderItemDto] })
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50)
  @ValidateNested({ each: true }) @Type(() => OrderItemDto)
  items: OrderItemDto[];

  @IsOptional() @IsString() @MaxLength(500)
  note?: string;
}

export class UpdateOrderStatusDto {
  @IsEnum(OrderStatus) status: OrderStatus;
}

@Exclude()
export class OrderResponseDto {
  @Expose() id: string;
  @Expose() status: OrderStatus;
  @Expose() totalCents: number;
  @Expose() @Type(() => OrderItemResponseDto) items: OrderItemResponseDto[];
  @Expose() createdAt: Date;
  userId: string;          // internal, not exposed
  idempotencyKey: string;  // internal, not exposed

  @Expose() get total() { return (this.totalCents / 100).toFixed(2); }
}

// orders.controller.ts
@Get(":id")
@SerializeOptions({ type: OrderResponseDto })   // plain Prisma objects are converted to the class first
findOne(@Param("id", ParseUUIDPipe) id: string) {
  return this.orders.findOne(id);
}`,
      explanation: "Request DTOs validate and cap nested input; response DTOs define exactly what leaves the API. `@SerializeOptions({ type })` (Nest 10+) means services can return plain ORM objects while the interceptor still applies the allow-list, including on nested `items` thanks to `@Type`.",
    },
  ],

  internals: `### How ValidationPipe decides what to validate

\`ValidationPipe.transform(value, metadata)\` receives \`ArgumentMetadata\`: \`{ type: 'body' | 'query' | 'param' | 'custom', metatype, data }\`. The \`metatype\` is the parameter's declared class (from \`design:paramtypes\`). The pipe **skips validation** when the metatype is missing or a primitive (\`String\`, \`Number\`, \`Boolean\`, \`Array\`, \`Object\`), which is why \`@Body() body: any\` or an interface type is never validated.

### class-validator metadata

Each decorator (\`@IsInt()\`) registers a \`ValidationMetadata\` entry in a global \`MetadataStorage\` keyed by the class and property. \`validate(instance)\` walks the instance's class hierarchy, groups the metadata by property and runs constraints, producing \`ValidationError\` objects (with \`children\` for nested errors). Nest's default \`exceptionFactory\` flattens these into the \`message\` array.

### class-transformer

\`plainToInstance(Cls, plain)\` creates \`new Cls()\` (without constructor arguments) and copies properties, consulting \`@Type\`, \`@Transform\` and \`@Expose\`/\`@Exclude\` metadata. \`instanceToPlain(instance)\` does the reverse for serialization. Because metadata is attached to classes, a plain object (\`{ ... }\` from Prisma) carries no rules, which is why serialization needs class instances or \`@SerializeOptions({ type })\`.

### Performance note

Validation and transformation cost CPU per request, proportional to payload size. Size limits on arrays and strings plus the body-parser limit (\`app.useBodyParser('json', { limit: '100kb' })\` on Express) keep it bounded.`,

  mistakes: [
    {
      title: "Forgetting @Type on nested DTOs",
      explanation: "`@ValidateNested()` alone does not validate plain objects, because they are not instances of the nested class and have no metadata. Always pair it with `@Type(() => NestedDto)`.",
      wrong: { language: "typescript", code: `@ValidateNested({ each: true })\nitems: OrderItemDto[]; // items are never validated` },
      right: { language: "typescript", code: `@ValidateNested({ each: true })\n@Type(() => OrderItemDto)\nitems: OrderItemDto[];` },
    },
    {
      title: "Passing the request body straight to the ORM without whitelist",
      explanation: "Without `whitelist: true`, extra properties such as `role` or `isVerified` survive validation and get written by `update({ data: dto })`: a mass-assignment vulnerability.",
    },
    {
      title: "Using interfaces for DTOs",
      explanation: "Interfaces disappear at runtime, so `ValidationPipe` sees `Object` and skips validation entirely. DTOs must be classes.",
      wrong: { language: "typescript", code: `export interface CreateUserDto { email: string }` },
      right: { language: "typescript", code: `export class CreateUserDto { @IsEmail() email: string; }` },
    },
    {
      title: "Returning ORM entities and expecting @Exclude to work",
      explanation: "`ClassSerializerInterceptor` only applies rules to class instances. Prisma returns plain objects, so `@Exclude()` on a class nobody instantiated does nothing. Map to the response class or use `@SerializeOptions({ type })`.",
    },
  ],

  bestPractices: [
    "Enable a global `ValidationPipe` with `whitelist`, `forbidNonWhitelisted` and `transform`.",
    "Bound every string, number and array (`@MaxLength`, `@Max`, `@ArrayMaxSize`) to limit abuse.",
    "Derive update DTOs with `PartialType`/`OmitType` instead of copy-pasting rules.",
    "Use allow-list serialization (`@Exclude()` on the class, `@Expose()` on fields) for response DTOs.",
    "Keep DTOs separate from persistence models; they evolve for different reasons.",
    "Return a consistent error shape (customise `exceptionFactory` if clients need field-level errors).",
  ],

  interview: [
    {
      question: "Explain `whitelist`, `forbidNonWhitelisted` and `transform` in ValidationPipe.",
      answer: "`whitelist` strips properties that have no validation decorator, preventing mass assignment. `forbidNonWhitelisted` instead rejects the request with 400 when such properties are present. `transform` makes the pipe return an instance of the DTO class (so methods/defaults work) and converts primitive route params and query values to their declared types.",
      level: "intermediate",
    },
    {
      question: "Why must DTOs be classes rather than interfaces in Nest?",
      answer: "Validation and transformation rely on runtime metadata: decorators register rules on the class, and `design:paramtypes` tells the pipe which class to validate against. Interfaces are erased at compile time, so there is nothing to attach rules to or to instantiate.",
      level: "beginner",
    },
    {
      question: "How do you prevent sensitive fields from leaking in responses?",
      answer: "Use response DTOs with class-transformer: preferably `@Exclude()` at class level and `@Expose()` on allowed fields, with `ClassSerializerInterceptor` registered globally. Ensure handlers return class instances (or use `@SerializeOptions({ type })`). Alternatively select only the needed columns in queries. Tests should assert that sensitive fields are absent.",
      level: "intermediate",
    },
    {
      question: "How would you validate a polymorphic payload, e.g. payment details that differ by method?",
      answer: "Use class-transformer's discriminator option: `@Type(() => PaymentDto, { discriminator: { property: 'method', subTypes: [{ value: CardPaymentDto, name: 'card' }, { value: BankPaymentDto, name: 'bank' }] }, keepDiscriminatorProperty: true })` together with `@ValidateNested()`, or `@ValidateIf` for simpler conditional fields.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "validation-pipe",
      title: "Implement a ValidationPipe with whitelist and transform",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `validate(body, schema, options)`. `schema` maps field names to rule objects `{ type: \"string\" | \"int\", optional?: boolean, min?: number, maxLength?: number }`. Options: `{ whitelist, forbidNonWhitelisted, transform }` (all default false).\n\nRules, checked in this order per field (stop at the first failure for that field):\n1. If the value is `undefined`: OK when `optional`, else error `<f> is required`.\n2. If `transform` is true and `type` is `int` and the value is a string, convert with `Number(value)`.\n3. `string`: must be a string, else `<f> must be a string`; `maxLength`: `<f> must be at most <n> characters`.\n4. `int`: must be an integer number, else `<f> must be an integer`; `min`: `<f> must not be less than <n>`.\n\nUnknown fields: with `forbidNonWhitelisted` add error `property <f> should not exist` (these errors come **first**, in body key order); with `whitelist` strip them. Return `{ ok: false, errors }` if any error, else `{ ok: true, value }` where `value` is a new object with the (possibly transformed) fields.",
      requirements: ["Per-field rule order with first failure only", "transform converts string ints", "whitelist strips, forbidNonWhitelisted errors", "Do not mutate the input"],
      input: `validate({ quantity: "3", productId: "p1" }, { productId: { type: "string" }, quantity: { type: "int", min: 1 } }, { transform: true })`,
      expectedOutput: `{ ok: true, value: { quantity: 3, productId: "p1" } }`,
      starter: `function validate(body, schema, options = {}) {
  const errors = [];
  for (const field of Object.keys(schema)) {
    if (body[field] === undefined) errors.push(field + " is required");
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: body };
}
`,
      hints: [
        "Start with `const value = {}` and loop over `Object.keys(body)` to detect unknown fields first.",
        "For each schema field, compute `let v = body[f]`, apply the transform, then run the checks in order using `continue` after the first error.",
        "Copy known fields into `value`; copy unknown fields only when neither `whitelist` nor `forbidNonWhitelisted` is set.",
      ],
      tests: [
        { description: "transform converts numeric strings", call: `validate({ quantity: "3", productId: "p1" }, { productId: { type: "string" }, quantity: { type: "int", min: 1 } }, { transform: true })`, expected: { ok: true, value: { quantity: 3, productId: "p1" } } },
        { description: "no transform: string int fails", call: `validate({ quantity: "3" }, { quantity: { type: "int" } })`, expected: { ok: false, errors: ["quantity must be an integer"] } },
        { description: "min and required errors", call: `validate({ quantity: 0 }, { productId: { type: "string" }, quantity: { type: "int", min: 1 } })`, expected: { ok: false, errors: ["productId is required", "quantity must not be less than 1"] } },
        { description: "whitelist strips unknown", call: `validate({ name: "Ada", role: "ADMIN" }, { name: { type: "string" } }, { whitelist: true })`, expected: { ok: true, value: { name: "Ada" } } },
        { description: "forbidNonWhitelisted errors first", call: `validate({ role: "ADMIN", name: 5 }, { name: { type: "string" } }, { forbidNonWhitelisted: true })`, expected: { ok: false, errors: ["property role should not exist", "name must be a string"] } },
        { description: "optional and maxLength", call: `[validate({}, { note: { type: "string", optional: true } }), validate({ note: "abcdef" }, { note: { type: "string", maxLength: 5 } })]`, expected: [{ ok: true, value: {} }, { ok: false, errors: ["note must be at most 5 characters"] }], hidden: true },
        { description: "unknown fields kept without whitelist", call: `validate({ a: "x", extra: 1 }, { a: { type: "string" } })`, expected: { ok: true, value: { a: "x", extra: 1 } }, hidden: true },
      ],
      solution: `function validate(body, schema, options = {}) {
  const { whitelist = false, forbidNonWhitelisted = false, transform = false } = options;
  const errors = [];
  const value = {};
  for (const key of Object.keys(body)) {
    if (key in schema) continue;
    if (forbidNonWhitelisted) errors.push("property " + key + " should not exist");
    else if (!whitelist) value[key] = body[key];
  }
  for (const [f, rule] of Object.entries(schema)) {
    let v = body[f];
    if (v === undefined) {
      if (!rule.optional) errors.push(f + " is required");
      continue;
    }
    if (transform && rule.type === "int" && typeof v === "string") v = Number(v);
    if (rule.type === "string") {
      if (typeof v !== "string") { errors.push(f + " must be a string"); continue; }
      if (rule.maxLength !== undefined && v.length > rule.maxLength) { errors.push(f + " must be at most " + rule.maxLength + " characters"); continue; }
    }
    if (rule.type === "int") {
      if (!Number.isInteger(v)) { errors.push(f + " must be an integer"); continue; }
      if (rule.min !== undefined && v < rule.min) { errors.push(f + " must not be less than " + rule.min); continue; }
    }
    value[f] = v;
  }
  return errors.length ? { ok: false, errors } : { ok: true, value };
}`,
      explanation: "This mirrors `ValidationPipe`: optional transformation (class-transformer), rule checks (class-validator), whitelist handling and a 400-style error list. Building a *new* object instead of mutating the body means only validated, known fields flow into your services, which is the mass-assignment defence in a nutshell.",
    },
    {
      kind: "code",
      id: "serialize",
      title: "Serialize with @Exclude, @Expose and groups",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `serialize(obj, meta, groups)` that returns a new plain object. `meta` has `{ strategy: \"exposeAll\" | \"excludeAll\", exclude: [fields], expose: { field: [groups] }, rename: { field: newName } }`. With `exposeAll`, every property of `obj` is included except those in `exclude`. With `excludeAll`, only fields listed in `expose` are included. A field in `expose` with a non-empty group list is included only if one of its groups is in `groups` (default `[]`); this also applies under `exposeAll`. Fields in `rename` are output under the new name. Nested values are copied as-is.",
      requirements: ["Support both strategies", "Group-restricted fields", "Renaming", "Never include excluded fields"],
      input: `serialize({ id: 1, passwordHash: "x" }, { strategy: "exposeAll", exclude: ["passwordHash"], expose: {}, rename: {} })`,
      expectedOutput: `{ id: 1 }`,
      starter: `function serialize(obj, meta, groups = []) {
  return { ...obj };
}
`,
      hints: [
        "Decide inclusion per key: `excludeAll` requires `key in meta.expose`; both strategies reject keys in `meta.exclude`.",
        "If `meta.expose[key]` is a non-empty array, require an overlap with `groups`.",
        "Write `out[meta.rename[key] ?? key] = obj[key]`.",
      ],
      tests: [
        { description: "exposeAll with exclude", call: `serialize({ id: 1, passwordHash: "x" }, { strategy: "exposeAll", exclude: ["passwordHash"], expose: {}, rename: {} })`, expected: { id: 1 } },
        { description: "excludeAll allow-list", call: `serialize({ id: 1, email: "a@b.c", secret: "s" }, { strategy: "excludeAll", exclude: [], expose: { id: [], email: [] }, rename: {} })`, expected: { id: 1, email: "a@b.c" } },
        { description: "groups restrict fields", call: `[serialize({ id: 1, role: "ADMIN" }, { strategy: "excludeAll", exclude: [], expose: { id: [], role: ["admin"] }, rename: {} }), serialize({ id: 1, role: "ADMIN" }, { strategy: "excludeAll", exclude: [], expose: { id: [], role: ["admin"] }, rename: {} }, ["admin"])]`, expected: [{ id: 1 }, { id: 1, role: "ADMIN" }] },
        { description: "rename fields", call: `serialize({ createdAt: "2025-01-01" }, { strategy: "exposeAll", exclude: [], expose: {}, rename: { createdAt: "created_at" } })`, expected: { created_at: "2025-01-01" } },
        { description: "groups also apply under exposeAll", call: `serialize({ id: 1, ip: "10.0.0.1" }, { strategy: "exposeAll", exclude: [], expose: { ip: ["admin"] }, rename: {} })`, expected: { id: 1 }, hidden: true },
      ],
      solution: `function serialize(obj, meta, groups = []) {
  const out = {};
  for (const key of Object.keys(obj)) {
    if (meta.exclude.includes(key)) continue;
    const exposeGroups = meta.expose[key];
    if (meta.strategy === "excludeAll" && exposeGroups === undefined) continue;
    if (exposeGroups && exposeGroups.length > 0 && !exposeGroups.some((g) => groups.includes(g))) continue;
    out[meta.rename[key] ?? key] = obj[key];
  }
  return out;
}`,
      explanation: "These are class-transformer's rules for `instanceToPlain`: the class-level strategy decides the default, property-level `@Exclude`/`@Expose` override it, groups filter by audience and `@Expose({ name })` renames. The allow-list (`excludeAll`) strategy is safer for responses because new fields are hidden until explicitly exposed.",
    },
  ],

  quiz: [
    {
      id: "q-whitelist",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With `new ValidationPipe({ whitelist: true })` and this DTO, what does the handler receive for body `{ \"email\": \"a@b.co\", \"role\": \"ADMIN\" }`?",
      code: { language: "typescript", code: `class UpdateMeDto {\n  @IsEmail() email: string;\n}` },
      options: ["`{ email: 'a@b.co', role: 'ADMIN' }`", "`{ email: 'a@b.co' }`", "A 400 error", "`{}`"],
      answer: 1,
      optionNotes: ["`role` has no decorator, so `whitelist` strips it.", null, "Only `forbidNonWhitelisted: true` would reject the request.", "`email` is valid and decorated."],
      explanation: "`whitelist` silently removes undecorated properties; `forbidNonWhitelisted` would reject them instead.",
    },
    {
      id: "q-nested",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Invalid order items (e.g. `quantity: -1`) pass validation. What is missing?",
      code: { language: "typescript", code: `class CreateOrderDto {\n  @IsArray()\n  @ValidateNested({ each: true })\n  items: OrderItemDto[];\n}` },
      options: ["`@Type(() => OrderItemDto)`", "`@IsNotEmpty()`", "`transform: false`", "`@Exclude()`"],
      answer: 0,
      explanation: "Without `@Type`, items remain plain objects without validation metadata, so nested rules never run.",
    },
    {
      id: "q-serializer-plain",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`ClassSerializerInterceptor` removes an `@Exclude()`-decorated field even when the handler returns a plain object literal from Prisma.",
      answer: false,
      explanation: "Rules live on the class; a plain object has none. Return an instance or use `@SerializeOptions({ type: Dto })`.",
    },
    {
      id: "q-mapped",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which mapped type makes every property of `CreateOrderDto` optional for a PATCH endpoint? (function name)",
      accepted: ["PartialType"],
      explanation: "`PartialType(CreateOrderDto)` copies all validation rules and adds `@IsOptional()` to each property.",
    },
  ],

  recap: [
    "DTOs are classes describing API contracts; decorators attach validation and transformation rules.",
    "`ValidationPipe`: plainToInstance → validate → 400 with messages; options whitelist/forbidNonWhitelisted/transform.",
    "Nested DTOs need both `@ValidateNested()` and `@Type()`; bound all sizes.",
    "Mapped types (`PartialType`, `PickType`, `OmitType`, `IntersectionType`) derive DTOs without duplication.",
    "`ClassSerializerInterceptor` applies `@Exclude`/`@Expose`/groups to class instances; prefer allow-lists.",
  ],

  flashcards: [
    { id: "fc-dto", kind: "definition", front: "What is a DTO?", back: "A class describing data crossing the API boundary, carrying validation/transformation metadata." },
    { id: "fc-vp-options", kind: "syntax", front: "Recommended global ValidationPipe?", back: "`new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`" },
    { id: "fc-type", kind: "mistake", front: "Nested DTOs are not validated. Why?", back: "Missing `@Type(() => NestedDto)` next to `@ValidateNested()`." },
    { id: "fc-allowlist", kind: "concept", front: "Allow-list serialization?", back: "`@Exclude()` on the class and `@Expose()` on each field to return; new fields stay hidden." },
    { id: "fc-mass-assign", kind: "interview", front: "What is mass assignment and how does Nest prevent it?", back: "Clients setting fields they shouldn't (e.g. `role`); prevented by `whitelist`/`forbidNonWhitelisted` and explicit DTOs." },
  ],

  references: [
    { label: "NestJS: Validation", url: "https://docs.nestjs.com/techniques/validation" },
    { label: "NestJS: Serialization", url: "https://docs.nestjs.com/techniques/serialization" },
    { label: "NestJS: Mapped types", url: "https://docs.nestjs.com/openapi/mapped-types" },
    { label: "class-validator", url: "https://github.com/typestack/class-validator" },
  ],
};

const controllersAndDtos: Module = {
  slug: "controllers-and-dtos",
  title: "Controllers, REST APIs, DTOs and Serialization",
  level: "intermediate",
  introduction: "Controllers are your API's public face and DTOs are its contract. This module covers routing in NestJS 11 (including the Express 5 path changes), extracting request data, status codes, REST resource design, pagination and versioning, then validation with `ValidationPipe` and response shaping with class-transformer serialization.",
  objectives: [
    "Build REST controllers with correct routes, status codes and versioning",
    "Design pagination, sub-resources and idempotent operations",
    "Validate and transform input with DTOs and ValidationPipe",
    "Control response payloads with serialization",
  ],
  lessons: [controllersRouting, dtosValidation],
  quiz: [
    {
      id: "m3-delete-status",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A DELETE endpoint returns no body. Which decorator gives the most appropriate status code?",
      options: ["`@HttpCode(200)`", "`@HttpCode(204)`", "`@HttpCode(201)`", "`@HttpCode(404)`"],
      answer: 1,
      explanation: "204 No Content signals success without a response body.",
    },
    {
      id: "m3-transform",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With `transform: true`, `@Param('id') id: number` receives a number instead of a string.",
      answer: true,
      explanation: "`transform` converts primitive params and query values based on their declared types (and returns DTO instances for class types).",
    },
    {
      id: "m3-leak",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`GET /users/me` returns `passwordHash` even though `UserResponseDto` marks it `@Exclude()`. The handler returns `this.prisma.user.findUnique(...)`. Why?",
      options: ["Prisma removes decorators", "The result is a plain object, not a `UserResponseDto` instance", "`@Exclude` only works on requests", "ValidationPipe is not global"],
      answer: 1,
      explanation: "Serialization rules apply to class instances. Wrap the result (`new UserResponseDto(user)`) or use `@SerializeOptions({ type: UserResponseDto })`.",
    },
    {
      id: "m3-pagination",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which are advantages of cursor (keyset) pagination over offset pagination? (Select all that apply)",
      options: ["Constant performance regardless of page depth", "Stable results when new rows are inserted", "Easy jumping to arbitrary page numbers", "Works with an index on the sort key"],
      answers: [0, 1, 3],
      explanation: "Keyset pagination is fast and stable but cannot jump to page N directly.",
    },
  ],
  assignment: {
    title: "Products catalogue API",
    brief: "Implement a versioned `/api/v1/products` REST API for the order-management system with strict validation, cursor pagination and safe serialization.",
    requirements: [
      "CRUD endpoints with correct status codes (201 + `Location`, 204 on delete) and `ParseUUIDPipe` on ids",
      "`CreateProductDto` (sku, name, priceCents, stock) with bounded validation; `UpdateProductDto` via `PartialType`",
      "`GET /products?limit&after&minPrice` with cursor pagination and a capped `limit` (max 100)",
      "`ProductResponseDto` allow-list that hides internal fields (`version`, `costCents`) except for an `admin` group",
    ],
    acceptanceCriteria: [
      "Unknown body properties are rejected with 400 and a clear message",
      "`limit=abc` returns 400; `limit=500` returns 400",
      "Paging through all products with `nextCursor` returns each product exactly once",
      "`costCents` appears only on routes using the admin serialization group",
    ],
    stretchGoals: ["Add header-based versioning for a v2 response shape", "Custom `exceptionFactory` returning `{ field, errors[] }` objects"],
  },
  summary: [
    "Controllers map HTTP to handlers; keep them thin and platform-agnostic.",
    "Use correct status codes, versioning and cursor pagination for robust REST APIs.",
    "DTO classes + global ValidationPipe validate, whitelist and transform input.",
    "Response DTOs with allow-list serialization prevent data leaks.",
  ],
};

export default controllersAndDtos;
