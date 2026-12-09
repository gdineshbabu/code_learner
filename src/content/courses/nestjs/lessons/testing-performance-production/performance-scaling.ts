import type { Lesson } from "@/types/content";

const performanceScaling: Lesson = {
  slug: "performance-scaling",
  title: "Performance and Scaling: Measuring, Optimising and Scaling Out",
  level: "expert",
  minutes: 50,
  summary: "Find real bottlenecks with load tests and profiles, then fix the usual suspects in a Nest API: N+1 queries, over-fetching, offset pagination, pool sizing, event-loop blocking and stateful instances that cannot scale horizontally.",
  objectives: [
    "Measure before optimising: load test with autocannon, read p50/p95/p99 latency, and profile with `--cpu-prof` and Clinic.js",
    "Decide when the Fastify adapter, compression and SWC builds pay off",
    "Eliminate N+1 queries and over-fetching with Prisma `select`/`include` and batching",
    "Implement cursor (keyset) pagination and explain why offset pagination degrades",
    "Size database connection pools relative to instance count and PostgreSQL `max_connections`",
    "Keep the event loop free: move CPU-bound work to worker threads or queues",
    "Design stateless instances for horizontal scaling and explain cluster mode vs multiple containers",
  ],
  keyConcepts: ["Latency percentiles (p95/p99)", "Throughput", "autocannon", "CPU profile / flame graph", "Fastify adapter", "N+1 query", "Over-fetching", "Keyset (cursor) pagination", "Connection pool", "Event-loop lag", "worker_threads", "Stateless instances", "Horizontal scaling", "REQUEST scope cost"],

  what: `Performance work on a Nest API is about two numbers under realistic load: **latency** (how long one request takes, usually reported as percentiles: p50, p95, p99) and **throughput** (requests per second the system sustains before latency degrades). **Scaling** is how you raise throughput as traffic grows: first by making each instance efficient (fewer queries, less data, no blocking), then by running more instances (**horizontal scaling**) behind a load balancer.

In most real Nest services the framework is not the bottleneck. Time goes to the database (too many queries, missing indexes, scanning huge offsets), to serialising large payloads, to synchronous CPU work that blocks the single JavaScript thread, and to waiting for a connection from an exhausted pool. Nest-specific factors exist too: the HTTP adapter (Express vs Fastify), REQUEST-scoped providers that are re-instantiated per request, and build tooling (tsc vs SWC) that affects developer feedback loops rather than runtime speed.`,

  why: `Users feel the **tail**, not the average. If an order-history page makes 40 calls and each has a 1% chance of hitting a 2-second p99, most page loads see at least one slow call. Averages hide this; percentiles reveal it.

Guessing is expensive: teams switch to Fastify for a 10% framework gain while a single N+1 query costs 300 ms per request. Measuring first tells you where time actually goes. And when traffic grows, an API that keeps sessions, uploaded files or in-memory caches inside one process cannot be scaled by simply adding instances; designing for statelessness early makes scaling an infrastructure decision instead of a rewrite.`,

  how: `1. **Reproduce load**: run a load generator (\`autocannon\`, k6) against a production-like build (\`node dist/main\`, \`NODE_ENV=production\`) with a realistic database size. Record throughput and p50/p95/p99.
2. **Find the bottleneck**: check database query counts and durations (Prisma query logs, \`pg_stat_statements\`), event-loop lag (\`perf_hooks.monitorEventLoopDelay\`), CPU profiles (\`node --cpu-prof dist/main.js\`, then open the \`.cpuprofile\` in Chrome DevTools) or Clinic.js (\`clinic doctor\`, \`clinic flame\`).
3. **Fix the biggest item**, usually data access: batch or join instead of N+1, \`select\` only needed columns, keyset pagination, indexes.
4. **Protect the event loop**: anything CPU-heavy (PDF invoices, image resizing, bcrypt/argon2 at scale, big JSON transforms) goes to \`worker_threads\` or a queue (Module 08).
5. **Scale out**: keep instances stateless (sessions/tokens, caches and rate-limit counters in Redis, files in object storage), size connection pools so \`instances × pool ≤ database capacity\`, and add replicas behind the load balancer.
6. **Re-measure** and compare against the baseline; keep the load test in CI or run it before releases.`,

  subtopics: [
    {
      title: "Measure first: autocannon, profiles and Clinic.js",
      body: `**autocannon** is a Node HTTP benchmarking tool: \`npx autocannon -c 50 -d 30 http://localhost:3000/api/products\` (50 connections for 30 s) prints latency percentiles and requests/sec. Benchmark a **production build**; \`nest start --watch\` adds file watching and source maps. Always include a warm-up run, because the first requests trigger JIT compilation and lazy connections.

For CPU analysis, start Node with \`--cpu-prof\` (writes a V8 \`.cpuprofile\` on exit; open it in Chrome DevTools > Performance or VS Code), or attach the inspector (\`--inspect\`). **Clinic.js** wraps these: \`clinic doctor\` classifies the problem (I/O, event loop, GC), \`clinic flame\` builds a flame graph. It is less actively maintained than it once was, so check compatibility with your Node version; \`--cpu-prof\` always works. In production, rely on APM/OpenTelemetry traces and metrics (Lesson 4) to find slow endpoints, and on \`pg_stat_statements\` for slow SQL.`,
      code: {
        language: "bash",
        code: `npm run build
NODE_ENV=production node --cpu-prof --cpu-prof-dir=./profiles dist/main.js &
npx autocannon -c 50 -d 30 -w 5 http://localhost:3000/api/orders?limit=20   # -w: warm-up seconds
kill -INT %1            # profile is written on exit; open profiles/*.cpuprofile in DevTools`,
      },
    },
    {
      title: "Fastify adapter, compression and SWC builds",
      body: `**Fastify** (\`@nestjs/platform-fastify\`) has lower per-request overhead than Express thanks to schema-based routing and serialisation, and typically shows a clear gain in "hello world" benchmarks. In a database-bound API the end-to-end gain is smaller. Switching costs: Express middleware (\`helmet\`, \`compression\`, \`multer\`) must be replaced by Fastify plugins (\`@fastify/helmet\`, \`@fastify/compress\`, \`@fastify/multipart\`), and you must listen on \`0.0.0.0\` in containers (Fastify defaults to \`localhost\`). See Module 01 for the adapter model.

**Compression**: gzip/brotli is CPU work on the event loop. It is usually better done by the reverse proxy, ingress or CDN (nginx, Envoy, a cloud load balancer) than in Node. If you must compress in-app, use the \`compression\` middleware (Express) or \`@fastify/compress\` and set a size threshold.

**SWC**: \`nest start -b swc\` (or \`"builder": "swc"\` in \`nest-cli.json\`) compiles roughly an order of magnitude faster than \`tsc\`. It speeds up builds and tests, **not** runtime: the emitted JavaScript runs at the same speed. Pair it with \`typeCheck: true\` or a separate \`tsc --noEmit\`.`,
      code: {
        language: "typescript",
        filename: "src/main.ts",
        code: `import { FastifyAdapter, NestFastifyApplication } from "@nestjs/platform-fastify";

const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter({ trustProxy: true }), {
  bufferLogs: true,
});
await app.listen(process.env.PORT ?? 3000, "0.0.0.0");   // Fastify binds to localhost by default`,
      },
    },
    {
      title: "N+1 queries and over-fetching",
      body: `The **N+1 problem**: one query loads a list (1), then the code loops and runs one more query per row (N). With 50 orders that is 51 round trips; at 2 ms each it is 100 ms of pure latency, and it multiplies pool usage. Fixes:

- **Let the ORM join or batch**: Prisma \`include\`/\`select\` on relations loads related rows in one extra query per relation (or a join, with \`relationLoadStrategy: "join"\`), not one per row.
- **Batch manually**: collect ids and load with \`where: { id: { in: ids } }\`, then map in memory. A **DataLoader** automates this per request (common in GraphQL).
- **Over-fetching**: \`findMany()\` without \`select\` reads every column, including large JSON or text fields, and serialises them. Select only what the endpoint returns; it also prevents leaking internal fields.

Detect N+1 by logging query counts per request in development (Prisma \`log: ["query"]\`) or with tracing spans in production: a request with 50 identical DB spans is an N+1.`,
      code: {
        language: "typescript",
        filename: "src/orders/orders.service.ts",
        code: `// N+1: 1 query for orders + 1 per order for its customer
const orders = await this.prisma.order.findMany({ where: { status: "PAID" }, take: 50 });
for (const o of orders) o["customer"] = await this.prisma.customer.findUnique({ where: { id: o.customerId } });

// Fixed: 2 queries total, and only the columns the response needs
const orders = await this.prisma.order.findMany({
  where: { status: "PAID" },
  take: 50,
  select: {
    id: true, totalCents: true, createdAt: true,
    customer: { select: { id: true, name: true } },
  },
});`,
      },
    },
    {
      title: "Pagination: offset vs cursor (keyset)",
      body: `**Offset pagination** (\`LIMIT 20 OFFSET 10000\`) is easy and supports "jump to page 500", but PostgreSQL must still produce and discard the first 10 000 rows, so deep pages get slower linearly. Inserts or deletes between page requests shift rows, causing **duplicates or skipped items**.

**Cursor (keyset) pagination** remembers the last row's sort key and asks for rows *after* it: \`WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20\`. With an index on \`(created_at DESC, id DESC)\` every page is an index range scan: constant time regardless of depth, and stable under concurrent inserts. The sort key must be **unique** (add \`id\` as a tie-breaker), and the cursor should be **opaque** to clients (base64 of the key) so you can change it later. Prisma's \`cursor\` option works with a unique field: \`cursor: { id }, skip: 1, take: 20\`. Fetch \`limit + 1\` rows to know whether a next page exists without a \`COUNT(*)\`.`,
    },
    {
      title: "Connection pool sizing",
      body: `Each instance keeps a **pool** of PostgreSQL connections; each connection is a server process using memory. The rule that matters at scale: **instances × pool size (+ migrations, admin tools, workers) must stay below PostgreSQL \`max_connections\`** (default 100) with headroom. Ten pods with a pool of 20 need 200 connections and will fail during a scale-up or rolling deploy (old and new pods overlap).

Bigger pools are not faster: PostgreSQL throughput peaks at a modest number of active connections (a common starting point is around 2–4 × the database's CPU cores in total, across all clients). Beyond that, queries queue inside the database instead of inside your app. Use a **connection pooler** such as PgBouncer (transaction mode) or a managed proxy when you have many instances.

With Prisma, how you configure the pool depends on the engine: with the driver-adapter setup that is the default in Prisma 7 (\`@prisma/adapter-pg\`), the pool is a \`pg\` pool and you set \`max\` on it; with the older query engine it was the \`connection_limit\` URL parameter (default \`num_cpus * 2 + 1\`). Watch pool wait time: requests waiting for a connection look like slow queries in traces.`,
    },
    {
      title: "Event-loop blocking: worker_threads and queues",
      body: `Node runs your JavaScript on **one thread**. While a synchronous function runs (a 200 ms PDF render, \`JSON.parse\` of a 50 MB body, a CPU-heavy loop, \`bcrypt.hashSync\`, a catastrophic regex), **no other request on that instance makes progress**: not even health checks, which can get the pod killed. Symptoms: p99 explodes while CPU sits at 100% of one core, and event-loop delay metrics spike.

Options, by latency requirement:

- **Must answer in the request**: offload to \`worker_threads\` with a pool (e.g. \`piscina\`), so the main loop keeps serving while another core does the work.
- **Can be asynchronous**: enqueue a job (BullMQ, Module 08) and return \`202 Accepted\` with a status URL; separate worker processes do the heavy lifting and scale independently.
- **Long but divisible work**: process in chunks and yield (\`await setImmediate()\` from \`node:timers/promises\`) between chunks.

Monitor with \`perf_hooks.monitorEventLoopDelay()\` and export p99 loop delay as a metric.`,
      code: {
        language: "typescript",
        filename: "src/invoices/invoice-renderer.ts",
        code: `import Piscina from "piscina";
import { resolve } from "node:path";

@Injectable()
export class InvoiceRenderer implements OnModuleDestroy {
  private readonly pool = new Piscina({ filename: resolve(__dirname, "render-invoice.worker.js"), maxThreads: 2 });

  render(order: OrderView): Promise<Buffer> {
    return this.pool.run(order);          // CPU work happens on another thread
  }

  onModuleDestroy() {
    return this.pool.destroy();
  }
}`,
      },
    },
    {
      title: "Horizontal scaling: stateless instances, cluster vs containers",
      body: `To add instances safely, nothing a later request needs may live only in one process's memory:

| State | Move it to |
|---|---|
| Sessions / refresh tokens | PostgreSQL or Redis (JWT access tokens are already stateless) |
| Caches | Redis (\`@nestjs/cache-manager\` with a Redis store, Module 08); an in-process cache is fine only as a small L1 with short TTL |
| Rate-limit counters | Redis-backed throttler storage (Lesson 3) |
| Uploaded files | Object storage (S3-compatible), not local disk (Module 07) |
| Scheduled jobs | A queue or a single scheduler instance; \`@Cron\` runs on **every** replica |
| WebSocket fan-out | Redis adapter so events reach clients on other instances (Module 08) |

**Cluster mode** (Node's \`cluster\` module or PM2 forking one process per core) was the classic way to use all cores on one VM. In containers, prefer **one Node process per container** and let the orchestrator run more replicas: each replica gets its own resource limits, health checks, restarts and logs, and the scheduler spreads them across nodes. Size each container around one CPU core (Node needs a little extra for GC and libuv threads).`,
    },
    {
      title: "REQUEST scope, caching and other Nest-specific costs",
      body: `A REQUEST-scoped provider (Module 02) is instantiated **per request**, and scope **bubbles up**: every controller and provider that depends on it becomes request-scoped too. In a hot path that means constructing a chain of objects per request and defeating some optimisations; prefer singletons and pass request data explicitly or use \`AsyncLocalStorage\` (e.g. \`nestjs-cls\`) for request context. If you need per-tenant instances, durable providers (\`ContextIdStrategy\` with \`durable: true\`) build one sub-tree per tenant instead of per request.

**Caching** (Module 08) is the biggest lever for read-heavy endpoints (product catalogue, prices): cache-aside in Redis with explicit invalidation, plus HTTP caching headers (\`Cache-Control\`, \`ETag\`) so CDNs and browsers absorb traffic. **Serialization**: \`ClassSerializerInterceptor\` with \`class-transformer\` (Module 03) is convenient but costs CPU on large lists; selecting exactly the needed columns often removes the need to transform at all.`,
    },
  ],

  syntax: {
    body: "Keyset pagination with Prisma and an opaque cursor, plus the index that makes it fast.",
    code: {
      language: "typescript",
      filename: "src/orders/orders.service.ts",
      code: `// schema.prisma:  @@index([customerId, createdAt(sort: Desc), id(sort: Desc)])

async listForCustomer(customerId: string, limit = 20, cursor?: string) {
  const after = cursor ? (JSON.parse(Buffer.from(cursor, "base64url").toString()) as { createdAt: string; id: string }) : null;

  const rows = await this.prisma.order.findMany({
    where: {
      customerId,
      ...(after && {
        OR: [
          { createdAt: { lt: new Date(after.createdAt) } },
          { createdAt: new Date(after.createdAt), id: { lt: after.id } },
        ],
      }),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,                                         // one extra row = "has next page"
    select: { id: true, status: true, totalCents: true, createdAt: true },
  });

  const page = rows.slice(0, limit);
  const last = page.at(-1);
  const nextCursor = rows.length > limit && last
    ? Buffer.from(JSON.stringify({ createdAt: last.createdAt.toISOString(), id: last.id })).toString("base64url")
    : null;
  return { data: page, nextCursor };
}`,
    },
  },

  examples: [
    {
      id: "percentiles",
      title: "Why p95 matters more than the average",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Latencies (ms) from a load test of GET /api/orders: mostly fast, a slow tail
const latencies = [12, 14, 11, 13, 15, 12, 14, 13, 250, 12, 16, 13, 11, 12, 14, 13, 480, 12, 15, 13];

// Nearest-rank percentile: the smallest value with at least p% of samples <= it
function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.max(0, rank - 1)];
}

const mean = latencies.reduce((a, b) => a + b, 0) / latencies.length;
console.log("mean:", mean.toFixed(1), "ms");
console.log("p50:", percentile(latencies, 50), "ms");
console.log("p90:", percentile(latencies, 90), "ms");
console.log("p95:", percentile(latencies, 95), "ms");
console.log("p99:", percentile(latencies, 99), "ms");

// A page that makes 10 independent calls: chance that at least one is slower than p95
const pAllFast = Math.pow(0.95, 10);
console.log("page sees a p95+ call:", Math.round((1 - pAllFast) * 100) + "%");`,
      expectedOutput: `mean: 48.3 ms
p50: 13 ms
p90: 16 ms
p95: 250 ms
p99: 480 ms
page sees a p95+ call: 40%`,
      explanation: "The mean (48 ms) describes no real request: most take ~13 ms and two take hundreds. p95/p99 expose the tail, which is what users of multi-call pages actually experience: with 10 calls per page, 40% of page views include at least one p95-or-slower call. Load-testing tools (autocannon, k6) report these percentiles; set SLOs on them, not on averages.",
    },
    {
      id: "offset-vs-cursor",
      title: "Offset vs cursor pagination under concurrent inserts",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Orders sorted newest first (higher id = newer)
let orders = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((id) => ({ id }));
const newestFirst = () => [...orders].sort((a, b) => b.id - a.id);

function offsetPage(page, size) {
  return newestFirst().slice(page * size, page * size + size).map((o) => o.id);
}

function cursorPage(afterId, size) {
  const rows = newestFirst().filter((o) => afterId === null || o.id < afterId).slice(0, size + 1);
  const data = rows.slice(0, size).map((o) => o.id);
  return { data, next: rows.length > size ? data[data.length - 1] : null };
}

const off1 = offsetPage(0, 4);
const cur1 = cursorPage(null, 4);
console.log("page 1 offset:", off1, "cursor:", cur1.data);

// Two new orders arrive while the user reads page 1
orders.push({ id: 11 }, { id: 12 });

console.log("page 2 offset:", offsetPage(1, 4));
const cur2 = cursorPage(cur1.next, 4);
console.log("page 2 cursor:", cur2.data, "next:", cur2.next);
console.log("last page:", cursorPage(cur2.next, 4));`,
      expectedOutput: `page 1 offset: [ 10, 9, 8, 7 ] cursor: [ 10, 9, 8, 7 ]
page 2 offset: [ 8, 7, 6, 5 ]
page 2 cursor: [ 6, 5, 4, 3 ] next: 3
last page: { data: [ 2, 1 ], next: null }`,
      explanation: "With offset pagination, two inserts at the top shift everything down, so page 2 repeats orders 8 and 7 (deletes would skip rows instead). The cursor version asks for rows *after id 7*, so it is unaffected by inserts above the cursor. Fetching `size + 1` rows reveals whether another page exists without counting. In PostgreSQL the cursor query is an index range scan, so page 1000 costs the same as page 1.",
    },
    {
      id: "event-loop-blocking",
      title: "Event-loop blocking: one slow handler delays everyone",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const log = [];
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
function cpuChunk() {                       // stands in for ~50 ms of PDF rendering
  let x = 0;
  for (let i = 0; i < 300000; i++) x += i % 7;
  return x;
}

// 1) Blocking handler: renders 3 chunks synchronously
log.push("--- blocking ---");
setTimeout(() => log.push("GET /health answered"), 0);  // arrives while we render
for (let c = 1; c <= 3; c++) { cpuChunk(); log.push("render chunk " + c); }
log.push("invoice done");
await tick(); await tick();

// 2) Cooperative handler: yields to the event loop between chunks
log.push("--- yielding ---");
setTimeout(() => log.push("GET /health answered"), 0);
for (let c = 1; c <= 3; c++) { cpuChunk(); log.push("render chunk " + c); await tick(); }
log.push("invoice done");

console.log(log.join("\\n"));`,
      expectedOutput: `--- blocking ---
render chunk 1
render chunk 2
render chunk 3
invoice done
GET /health answered
--- yielding ---
render chunk 1
GET /health answered
render chunk 2
render chunk 3
invoice done`,
      explanation: "Timers, I/O callbacks and new requests only run when the current synchronous code finishes. In the blocking version the health check (a stand-in for every other request on the instance) waits for the whole render. Yielding between chunks lets it run after the first chunk. Yielding only improves fairness; it does not add CPU. For real CPU-bound work, run it on another core (`worker_threads`/piscina) or in a queue worker so the API process stays responsive.",
    },
    {
      id: "products-endpoint-optimised",
      title: "Real-world: optimising GET /products from 51 queries to 2",
      level: "real-world",
      language: "typescript",
      filename: "src/products/products.service.ts",
      code: `@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService, @Inject(CACHE_MANAGER) private readonly cache: Cache) {}

  async list(query: ListProductsQuery) {
    const key = "products:v3:" + query.category + ":" + (query.cursor ?? "first") + ":" + query.limit;
    const cached = await this.cache.get<ProductPage>(key);
    if (cached) return cached;

    // Before: findMany() of all columns + one stock query per product (N+1), OFFSET pagination
    const rows = await this.prisma.product.findMany({
      where: { categorySlug: query.category, active: true },
      orderBy: { id: "asc" },
      take: query.limit + 1,
      ...(query.cursor && { cursor: { id: decodeCursor(query.cursor) }, skip: 1 }),
      select: {
        id: true, name: true, priceCents: true,
        inventory: { select: { available: true } },      // 1 extra query for all rows, not 1 per row
      },
    });

    const page = {
      data: rows.slice(0, query.limit).map((p) => ({ id: p.id, name: p.name, priceCents: p.priceCents, inStock: (p.inventory?.available ?? 0) > 0 })),
      nextCursor: rows.length > query.limit ? encodeCursor(rows[query.limit - 1].id) : null,
    };
    await this.cache.set(key, page, 30_000);            // 30 s TTL (ms in cache-manager v6+)
    return page;
  }
}

// products.controller.ts: let CDNs and browsers cache public catalogue pages too
@Get()
@Header("Cache-Control", "public, max-age=30, stale-while-revalidate=60")
list(@Query() query: ListProductsQuery) {
  return this.products.list(query);
}`,
      explanation: "The measured problems were an N+1 on inventory, full-row fetching (including a large `description` column), deep `OFFSET`s and identical requests hitting the database repeatedly. The fix selects only response fields, loads inventory for all rows in one extra query, switches to cursor pagination on the primary key (Prisma `cursor` + `skip: 1`), and adds a short Redis cache plus `Cache-Control` for public data. Re-run the load test after each change to confirm the gain.",
    },
  ],

  internals: `### Where the time goes in one request

On a Nest + Express instance a request passes the HTTP parser (C++ \`llhttp\`), Express routing, Nest's pipeline (middleware, guards, interceptors, pipes; Module 04), your handler, the database driver, and JSON serialisation. Everything in JavaScript runs on the single main thread; I/O waits (database, Redis, HTTP) do not block it because libuv and the kernel handle sockets asynchronously. That is why a Node instance can hold thousands of concurrent in-flight requests while using one core: concurrency comes from overlapping waits, not threads.

### Why blocking hurts so much

The event loop processes phases (timers → pending callbacks → poll for I/O → check (\`setImmediate\`) → close callbacks). A synchronous 100 ms function freezes all phases: sockets with completed responses are not read, timers do not fire, new connections are not accepted. With 50 concurrent requests, one slow synchronous handler adds its full duration to the latency of all others. \`perf_hooks.monitorEventLoopDelay()\` samples how late a high-resolution timer fires, which directly measures this freeze.

### Why offset scans are linear

For \`OFFSET n LIMIT k\` PostgreSQL must produce rows in order and throw away the first \`n\`: even with an index, it walks \`n + k\` index entries and fetches heap tuples (unless an index-only scan applies). A keyset predicate \`(created_at, id) < ($1, $2)\` lets the B-tree descend directly to the starting position (O(log n)) and read \`k\` entries.

### Pools and queuing

A pool holds open connections; \`query()\` borrows one, and if none is free the call waits in a FIFO queue inside your process. Latency then equals queue wait + query time. Under overload, increasing the pool just moves the queue into PostgreSQL, where too many concurrent backends compete for CPU, locks and memory, reducing total throughput.`,

  mistakes: [
    {
      title: "Optimising without measuring",
      explanation: "Rewriting to Fastify or adding caches everywhere before profiling often leaves the real bottleneck (an N+1, a missing index, a pool that is too small) untouched. Establish a baseline with a load test and identify the top cost first.",
    },
    {
      title: "Benchmarking the development server",
      explanation: "`nest start --watch` runs with a file watcher and debug-friendly settings and is not representative. Benchmark `node dist/main.js` with `NODE_ENV=production`, a realistic dataset and a warm-up period.",
      wrong: { language: "bash", code: `npm run start:dev & npx autocannon http://localhost:3000/api/orders` },
      right: { language: "bash", code: `npm run build && NODE_ENV=production node dist/main.js & npx autocannon -w 5 -c 50 -d 30 http://localhost:3000/api/orders` },
    },
    {
      title: "Awaiting queries inside a loop",
      explanation: "A `for ... await` over rows issues one query per row (N+1). Batch with `in`, use relation `select`/`include`, or a per-request DataLoader.",
      wrong: { language: "typescript", code: `for (const item of order.items) item.product = await prisma.product.findUnique({ where: { id: item.productId } });` },
      right: {
        language: "typescript",
        code: `const products = await prisma.product.findMany({ where: { id: { in: order.items.map((i) => i.productId) } } });
const byId = new Map(products.map((p) => [p.id, p]));
for (const item of order.items) item.product = byId.get(item.productId);`,
      },
    },
    {
      title: "Setting a large pool on every replica",
      explanation: "A pool of 50 × 8 replicas = 400 connections, far beyond a typical `max_connections` of 100; during a rolling deploy old and new pods overlap and connections fail. Size pools from the database's capacity divided by the maximum replica count, or use PgBouncer.",
    },
    {
      title: "Running @Cron jobs or in-memory state in every replica",
      explanation: "After scaling to 4 replicas, a `@Cron('0 * * * *')` that sends invoice emails runs 4 times, and an in-memory cache gives users inconsistent data depending on which pod they hit. Move scheduled work to a queue with a single scheduler (or a distributed lock), and shared state to Redis.",
    },
  ],

  bestPractices: [
    "Define latency SLOs as percentiles (e.g. p95 < 200 ms for GET /orders) and keep a repeatable load test against a production build.",
    "Profile before optimising: CPU profiles for compute, query logs and `pg_stat_statements` for the database, event-loop delay for blocking.",
    "Select only the fields an endpoint returns and load relations in batches; treat a query inside a loop as a bug.",
    "Use keyset pagination with a unique, indexed sort key and an opaque cursor; cap `limit` server-side.",
    "Size pools so `replicas × pool` fits PostgreSQL capacity with room for deploy overlap; add PgBouncer when replica counts grow.",
    "Move CPU-heavy work to worker threads or queue workers, and export event-loop delay as a metric.",
    "Keep instances stateless (Redis, PostgreSQL, object storage) and run one Node process per container.",
    "Terminate TLS and compress at the proxy/CDN; use HTTP caching headers for public data.",
    "Avoid REQUEST-scoped providers on hot paths; use `AsyncLocalStorage`-based context instead.",
  ],

  interview: [
    {
      question: "An endpoint has p50 = 20 ms but p99 = 1.8 s. How do you investigate?",
      answer: "A wide p50/p99 gap means a subset of requests is slow, so look at what differs: trace the slow requests (OpenTelemetry) to see whether time is in the database, an external call or the process itself. Common causes: pool exhaustion (time waiting for a connection), lock contention, deep OFFSET pages or specific large customers (data-dependent N+1), GC pauses or event-loop blocking from another endpoint on the same instance (check event-loop delay), and cold caches. Reproduce with a load test that includes those inputs, fix, and compare percentiles.",
      level: "advanced",
    },
    {
      question: "Why is cursor pagination faster and more correct than offset pagination?",
      answer: "Offset forces the database to walk and discard all preceding rows, so cost grows with page depth, and concurrent inserts/deletes shift rows between requests, producing duplicates or gaps. A cursor encodes the last row's unique sort key; the next query uses a range predicate on an index, so each page is O(log n + k) and is stable under inserts. Trade-off: no random access to page N and the sort key must be unique and indexed.",
      level: "intermediate",
    },
    {
      question: "Should you use Node's cluster module in Kubernetes?",
      answer: "Generally no. Run one Node process per container and scale replicas. The orchestrator then handles health checks, restarts, resource limits and placement per process, and metrics/logs map one-to-one to processes. Cluster mode inside a container hides crashed workers from the orchestrator and complicates graceful shutdown. Cluster or PM2 still makes sense on a plain VM without an orchestrator.",
      level: "advanced",
    },
    {
      question: "What makes a Nest instance stateless, and why does it matter?",
      answer: "Any request can be served by any instance because nothing needed later lives only in process memory or on local disk: auth is token-based or sessions are in Redis/DB, caches and rate-limit counters are in Redis, files go to object storage, scheduled jobs are coordinated through a queue or lock, and WebSocket events are fanned out through a Redis adapter. Then scaling, rolling deploys and pod crashes do not lose data or break user sessions.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "keyset-paginate",
      title: "Keyset pagination with a composite cursor",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `paginate(orders, { limit, cursor })` for orders `{ id, createdAt }` (`createdAt` is an ISO string, `id` a string). Sort **newest first**: `createdAt` descending, then `id` descending as a tie-breaker. The cursor is `btoa(JSON.stringify([createdAt, id]))` of the last returned row. Return `{ data, nextCursor }`, where `data` contains at most `limit` orders strictly *after* the cursor in that order, and `nextCursor` is `null` when there are no more rows. Do not mutate the input array.",
      requirements: ["Sort by createdAt desc, then id desc", "Rows after the cursor only", "nextCursor null on the last page", "Input array is not mutated"],
      input: `paginate(orders, { limit: 2 })`,
      expectedOutput: `{ data: [o5, o4], nextCursor: "..." }`,
      starter: `function paginate(orders, { limit, cursor }) {
  const start = cursor ? Number(atob(cursor)) : 0;
  const data = orders.slice(start, start + limit);
  return { data, nextCursor: btoa(String(start + limit)) };
}
`,
      hints: [
        "Copy then sort: `[...orders].sort(cmp)` where `cmp` compares `createdAt` strings (ISO strings sort lexicographically) and falls back to `id`.",
        "Decode the cursor to `[createdAt, id]` and keep rows where `cmp(row, cursorRow) > 0`, i.e. rows that come after it in the sort order.",
        "Take `limit + 1` rows; if you got more than `limit`, build `nextCursor` from the last row you return.",
      ],
      tests: [
        {
          description: "first page and next cursor",
          call: `(() => { const orders = [{ id: "o1", createdAt: "2026-01-01" }, { id: "o3", createdAt: "2026-01-02" }, { id: "o2", createdAt: "2026-01-02" }, { id: "o4", createdAt: "2026-01-03" }]; const p = paginate(orders, { limit: 2 }); return [p.data.map((o) => o.id), JSON.parse(atob(p.nextCursor))]; })()`,
          expected: [["o4", "o3"], ["2026-01-02", "o3"]],
        },
        {
          description: "walks all pages without duplicates or gaps (ties on createdAt)",
          call: `(() => { const orders = [{ id: "o1", createdAt: "2026-01-01" }, { id: "o3", createdAt: "2026-01-02" }, { id: "o2", createdAt: "2026-01-02" }, { id: "o4", createdAt: "2026-01-03" }, { id: "o5", createdAt: "2026-01-02" }]; const ids = []; let cursor = null; let pages = 0; do { const p = paginate(orders, { limit: 2, cursor }); ids.push(...p.data.map((o) => o.id)); cursor = p.nextCursor; pages++; } while (cursor && pages < 10); return ids; })()`,
          expected: ["o4", "o5", "o3", "o2", "o1"],
        },
        {
          description: "last page has nextCursor null",
          call: `(() => { const orders = [{ id: "a", createdAt: "2026-01-01" }, { id: "b", createdAt: "2026-01-02" }]; const p = paginate(orders, { limit: 2 }); return [p.data.length, p.nextCursor]; })()`,
          expected: [2, null],
        },
        {
          description: "stable when a newer order is inserted between pages",
          call: `(() => { const orders = [{ id: "o1", createdAt: "2026-01-01" }, { id: "o2", createdAt: "2026-01-02" }, { id: "o3", createdAt: "2026-01-03" }]; const p1 = paginate(orders, { limit: 2 }); orders.push({ id: "o9", createdAt: "2026-02-01" }); const p2 = paginate(orders, { limit: 2, cursor: p1.nextCursor }); return p2.data.map((o) => o.id); })()`,
          expected: ["o1"],
          hidden: true,
        },
        {
          description: "does not mutate input",
          call: `(() => { const orders = [{ id: "o1", createdAt: "2026-01-01" }, { id: "o2", createdAt: "2026-01-02" }]; paginate(orders, { limit: 1 }); return orders.map((o) => o.id); })()`,
          expected: ["o1", "o2"],
          hidden: true,
        },
      ],
      solution: `function paginate(orders, { limit, cursor }) {
  // newest first: negative when a comes before b
  const cmp = (a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt > b.createdAt ? -1 : 1;
    if (a.id !== b.id) return a.id > b.id ? -1 : 1;
    return 0;
  };
  const sorted = [...orders].sort(cmp);

  let rows = sorted;
  if (cursor) {
    const [createdAt, id] = JSON.parse(atob(cursor));
    const after = { createdAt, id };
    rows = sorted.filter((o) => cmp(o, after) > 0);
  }

  const slice = rows.slice(0, limit + 1);
  const data = slice.slice(0, limit);
  const last = data[data.length - 1];
  const nextCursor = slice.length > limit ? btoa(JSON.stringify([last.createdAt, last.id])) : null;
  return { data, nextCursor };
}`,
      explanation: "The comparator defines a total order (createdAt, then id), which is what makes the cursor unambiguous even when many orders share a timestamp. Filtering with `cmp(row, cursor) > 0` is the in-memory equivalent of `WHERE (created_at, id) < ($1, $2)` with descending order. The `limit + 1` trick detects the last page without a count, and because the cursor is a position in the sort order (not a row number), inserts of newer orders never shift later pages.",
    },
    {
      kind: "code",
      id: "batch-loader",
      title: "Fix N+1 with a DataLoader-style batch loader",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `createLoader(batchFn)` returning `{ load(key) }`. `load` returns a Promise. All `load` calls made in the **same tick** (before the microtask queue runs) must be collected and passed to **one** `batchFn(keys)` call, with duplicate keys removed (keep first-seen order). `batchFn` returns a Promise of an array of values aligned with `keys`. Each `load(key)` resolves with its value. If `batchFn` rejects, every pending `load` in that batch rejects with the same error. Calls made after a batch has been dispatched start a new batch.",
      requirements: ["One batchFn call per tick", "Duplicate keys deduplicated", "Results mapped back to each caller", "Batch errors propagate to every caller"],
      input: `await Promise.all([loader.load(1), loader.load(2), loader.load(1)])`,
      expectedOutput: `[10, 20, 10] with batchFn called once with [1, 2]`,
      starter: `function createLoader(batchFn) {
  return {
    load(key) {
      return batchFn([key]).then((values) => values[0]);
    },
  };
}
`,
      hints: [
        "Keep a `pending` array of `{ key, resolve, reject }` and a flag/scheduled promise for the current batch.",
        "On the first `load` of a tick, schedule dispatch with `queueMicrotask(dispatch)` (or `Promise.resolve().then(dispatch)`). Subsequent loads just push to `pending`.",
        "In `dispatch`, take the pending list and reset it, compute unique keys, `await batchFn(keys)`, build a `Map(key → value)` and resolve each waiter; in `catch`, reject each waiter.",
      ],
      tests: [
        {
          description: "batches and deduplicates keys in the same tick",
          call: `(async () => { const calls = []; const l = createLoader(async (keys) => { calls.push(keys); return keys.map((k) => k * 10); }); const r = await Promise.all([l.load(1), l.load(2), l.load(1)]); return { r, calls }; })()`,
          expected: { r: [10, 20, 10], calls: [[1, 2]] },
        },
        {
          description: "separate ticks create separate batches",
          call: `(async () => { const calls = []; const l = createLoader(async (keys) => { calls.push(keys); return keys.map((k) => "p" + k); }); const a = await l.load(1); const b = await Promise.all([l.load(2), l.load(3)]); return { a, b, calls }; })()`,
          expected: { a: "p1", b: ["p2", "p3"], calls: [[1], [2, 3]] },
        },
        {
          description: "errors reject every caller in the batch",
          call: `(async () => { const l = createLoader(async () => { throw new Error("db down"); }); const r = await Promise.allSettled([l.load(1), l.load(2)]); return r.map((x) => x.status + ":" + (x.reason && x.reason.message)); })()`,
          expected: ["rejected:db down", "rejected:db down"],
        },
        {
          description: "string keys keep first-seen order",
          call: `(async () => { const calls = []; const l = createLoader(async (keys) => { calls.push(keys); return keys.map((k) => k.toUpperCase()); }); const r = await Promise.all(["b", "a", "b", "c"].map((k) => l.load(k))); return { r, calls }; })()`,
          expected: { r: ["B", "A", "B", "C"], calls: [["b", "a", "c"]] },
          hidden: true,
        },
      ],
      solution: `function createLoader(batchFn) {
  let pending = [];

  async function dispatch() {
    const batch = pending;
    pending = [];
    const keys = [];
    for (const { key } of batch) if (!keys.includes(key)) keys.push(key);
    try {
      const values = await batchFn(keys);
      const byKey = new Map(keys.map((k, i) => [k, values[i]]));
      for (const w of batch) w.resolve(byKey.get(w.key));
    } catch (err) {
      for (const w of batch) w.reject(err);
    }
  }

  return {
    load(key) {
      return new Promise((resolve, reject) => {
        if (pending.length === 0) queueMicrotask(dispatch);
        pending.push({ key, resolve, reject });
      });
    },
  };
}`,
      explanation: "This is the core of Facebook's DataLoader: loads issued synchronously in one tick (for example by resolving 50 order rows that each need a customer) are coalesced into one `WHERE id IN (...)` query. Scheduling dispatch as a microtask means it runs after the current synchronous code but before I/O. In Nest, create one loader per request (a REQUEST-scoped provider or a CLS-stored instance) so cached values never leak between users.",
    },
  ],

  quiz: [
    {
      id: "q-p95",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which metric best describes the latency that most users of a multi-call page experience?",
      options: ["Mean latency", "Minimum latency", "High percentiles such as p95/p99", "Requests per second"],
      answer: 2,
      optionNotes: ["The mean hides the tail and may describe no real request.", "The best case says nothing about typical experience.", null, "Throughput, not latency."],
      explanation: "A page making many calls almost always includes one from the tail, so p95/p99 drive perceived performance.",
    },
    {
      id: "q-offset",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With a suitable index, `OFFSET 100000 LIMIT 20` costs about the same as `OFFSET 0 LIMIT 20` in PostgreSQL.",
      answer: false,
      explanation: "PostgreSQL still walks and discards the skipped rows; cost grows with the offset. Keyset pagination avoids this.",
    },
    {
      id: "q-pool",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "PostgreSQL has `max_connections = 100`. You run 6 API replicas with a pool of 20 each, and deployments use a rolling update with `maxSurge: 2`. What happens?",
      options: [
        "Nothing; idle connections do not count",
        "Up to 160 connections are attempted; new pods fail to connect during deploys and under load",
        "Prisma automatically shares connections between pods",
        "PostgreSQL queues the extra connections until others close",
      ],
      answer: 1,
      optionNotes: ["Open connections count against max_connections even when idle.", null, "Each process has its own pool.", "PostgreSQL rejects connections over the limit ('too many clients')."],
      explanation: "(6 + 2) × 20 = 160 > 100. Size pools as capacity ÷ max replicas (including surge) or put PgBouncer in front.",
    },
    {
      id: "q-blocking",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: {
        language: "javascript",
        code: `setTimeout(() => console.log("timer"), 0);
const end = Date.now() + 50;
while (Date.now() < end) {}          // busy-wait 50 ms
console.log("sync done");`,
      },
      options: ["timer, sync done", "sync done, timer", "sync done only", "It depends on CPU speed"],
      answer: 1,
      explanation: "The timer cannot fire while synchronous code occupies the thread; it runs after `sync done`, roughly 50 ms late. This is exactly how a blocking handler delays every other request.",
    },
    {
      id: "q-stateless",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "You scale the orders API from 1 to 4 replicas. Which designs now cause bugs? (Select all that apply)",
      options: ["An in-memory map of idempotency keys", "`@Cron` jobs that send daily invoice emails", "Rate-limit counters in process memory", "JWT access tokens verified with a shared public key"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Stateless verification works on every replica."],
      explanation: "In-memory state differs per replica and cron jobs run on every replica; move state to Redis/PostgreSQL and schedule through a queue or a lock.",
    },
    {
      id: "q-swc",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the command to build a Nest project with the SWC compiler: `nest build -b ____`",
      accepted: ["swc"],
      explanation: "`-b swc` (or `\"builder\": \"swc\"` in `nest-cli.json`) speeds up builds; runtime speed is unchanged.",
    },
  ],

  recap: [
    "Measure first: production build, warm-up, autocannon/k6 percentiles, CPU profiles and query statistics.",
    "Most API latency is data access: kill N+1 queries, select only needed fields, add indexes, use keyset pagination.",
    "Pools: `replicas × pool` must fit the database; bigger pools often hurt; use PgBouncer at scale.",
    "Never block the event loop: CPU work to worker threads or queue workers; monitor event-loop delay.",
    "Scale horizontally with stateless instances, one Node process per container; Fastify, compression at the proxy and SWC are secondary levers.",
  ],

  flashcards: [
    { id: "fc-n1", kind: "definition", front: "N+1 query problem?", back: "1 query for a list plus 1 query per row for related data; fix with relation loading, `IN (...)` batching or DataLoader." },
    { id: "fc-keyset", kind: "syntax", front: "Keyset pagination SQL for newest-first orders?", back: "`WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 21` with an index on `(created_at DESC, id DESC)`." },
    { id: "fc-cpuprof", kind: "syntax", front: "Capture a CPU profile of a Nest app?", back: "`node --cpu-prof dist/main.js`, generate load, stop the process, open the `.cpuprofile` in Chrome DevTools." },
    { id: "fc-pool", kind: "concept", front: "Pool sizing rule across replicas?", back: "(max replicas incl. surge) × pool size + other clients < PostgreSQL `max_connections`, with headroom." },
    { id: "fc-cluster", kind: "interview", front: "Cluster mode or more containers on Kubernetes?", back: "One Node process per container, scale replicas; the orchestrator handles health, restarts and limits." },
  ],

  references: [
    { label: "NestJS: Performance (Fastify)", url: "https://docs.nestjs.com/techniques/performance" },
    { label: "Node.js: Don't block the event loop", url: "https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop" },
    { label: "Node.js: Profiling Node.js applications", url: "https://nodejs.org/en/learn/getting-started/profiling" },
    { label: "Prisma: Pagination", url: "https://www.prisma.io/docs/orm/prisma-client/queries/pagination" },
    { label: "PostgreSQL 17: LIMIT and OFFSET", url: "https://www.postgresql.org/docs/17/queries-limit.html" },
    { label: "autocannon", url: "https://github.com/mcollina/autocannon" },
  ],
};

export default performanceScaling;
