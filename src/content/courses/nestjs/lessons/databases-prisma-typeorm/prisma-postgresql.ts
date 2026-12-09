import type { Lesson } from "@/types/content";

const prismaPostgresql: Lesson = {
  slug: "prisma-postgresql",
  title: "PostgreSQL with Prisma in NestJS",
  level: "advanced",
  minutes: 55,
  summary: "Integrate PostgreSQL through Prisma: a lifecycle-aware PrismaService, schema models and relations, include/select and nested writes, N+1 avoidance, connection pooling and mapping Prisma error codes to HTTP statuses.",
  objectives: [
    "Wire Prisma into Nest with a `PrismaService` and a global `PrismaModule` that connect and disconnect with the application lifecycle",
    "Model one-to-many, many-to-many and self relations in `schema.prisma` and map them onto existing snake_case tables",
    "Shape query results with `select` and `include`, and create related rows atomically with nested writes",
    "Recognise and remove N+1 query patterns and explain what Prisma sends to PostgreSQL",
    "Size connection pools correctly (pool per process, PgBouncer) and translate `P2002`/`P2025`/`P2003` into HTTP responses",
  ],
  keyConcepts: ["schema.prisma", "PrismaClient", "PrismaService", "Generator (prisma-client-js / prisma-client)", "Driver adapter (@prisma/adapter-pg)", "Relations and relation scalars", "include vs select", "Nested writes", "N+1 problem", "Connection pool", "PgBouncer", "Prisma error codes"],

  what: `**Prisma ORM** is a type-safe database toolkit made of three parts:

1. **Prisma schema** (\`prisma/schema.prisma\`): a declarative description of your data source, the client generator and your **models** (tables) with their fields, constraints and **relations**.
2. **Prisma Client**: a query builder *generated* from the schema (\`npx prisma generate\`), so \`prisma.order.findMany({ include: { items: true } })\` is fully typed: the return type changes with the \`select\`/\`include\` you pass.
3. **Prisma Migrate**: turns schema changes into SQL migration files (covered in the *Transactions and Migrations* lesson).

In NestJS, Prisma is not wrapped by an official \`@nestjs/*\` package. You write a small **\`PrismaService\`** that extends (or wraps) \`PrismaClient\`, hook it into Nest's lifecycle (\`OnModuleInit\`, \`OnModuleDestroy\`) and export it from a \`@Global()\` \`PrismaModule\` (the pattern from the *Modules* lesson). Every feature service then injects \`PrismaService\`, or, better, a repository built on it (next lesson).

PostgreSQL 17 is the database for the whole course: Prisma maps \`Int\` to \`integer\`, \`Decimal\` to \`numeric\`, \`DateTime\` to \`timestamp(3)\`, \`Json\` to \`jsonb\`, enums to native PostgreSQL enums, and \`@relation\` fields to foreign keys.`,

  why: `An orders API lives or dies by its persistence layer. The problems teams actually hit in production are rarely "how do I write a SELECT" but:

- **Type drift**: a column is renamed, raw SQL strings keep compiling, and the bug ships. Prisma's generated types turn schema changes into compile errors.
- **Over-fetching and N+1 queries**: a list endpoint that loads 50 orders and then queries items once per order sends 51 round trips; under load, latency explodes.
- **Connection exhaustion**: 20 pods × a default pool of 17 connections easily exceeds PostgreSQL's default \`max_connections = 100\`, and new requests fail with "too many clients".
- **Leaky errors**: a unique violation surfaces as a 500 with a stack trace instead of a 409 "email already registered".

A disciplined Prisma setup (one client per process, explicit \`select\`, batched relation loading, a sized pool and an exception filter for known error codes) prevents all four.`,

  how: `1. **Generate.** \`prisma generate\` reads \`schema.prisma\` and writes a client. With the classic \`prisma-client-js\` generator (the default up to Prisma 6) the code lands in \`node_modules/.prisma/client\` and is imported from \`@prisma/client\`. The newer \`prisma-client\` generator (introduced during 6.x and the default in Prisma 7) writes plain TypeScript into a folder you choose with \`output\`, and you import from that folder.
2. **Connect.** Up to Prisma 6, \`PrismaClient\` ships a **query engine** written in Rust (loaded as a Node-API library) that owns a connection pool. Prisma 7 makes the **Rust-free client** the default: queries are compiled in TypeScript and executed through a **driver adapter** such as \`@prisma/adapter-pg\`, which uses the \`pg\` driver and *its* pool.
3. **Query.** \`prisma.order.findMany(args)\` builds a query plan from \`args\`, renders SQL with **bind parameters** (\`$1\`, \`$2\`: no SQL injection through values), executes it and maps rows back to plain JS objects (\`Decimal\` columns become \`Prisma.Decimal\`, timestamps become \`Date\`).
4. **Relations.** \`include\`/nested \`select\` either run one extra query **per relation level** using \`WHERE fk IN (...)\` and stitch the results in memory, or, with \`relationLoadStrategy: "join"\` on PostgreSQL, a single SQL statement with \`LATERAL\` joins and JSON aggregation.
5. **Errors.** Constraint violations come back as \`Prisma.PrismaClientKnownRequestError\` with a stable \`code\` (\`P2002\` unique, \`P2003\` foreign key, \`P2025\` record not found), which an exception filter maps to HTTP.`,

  subtopics: [
    {
      title: "PrismaService and PrismaModule",
      body: `The service extends \`PrismaClient\` so callers write \`this.prisma.order.findMany()\`. \`onModuleInit\` calls \`$connect()\`: Prisma would connect lazily on the first query anyway, but connecting at boot makes a wrong \`DATABASE_URL\` **fail fast** at startup instead of on the first request. \`onModuleDestroy\` calls \`$disconnect()\` so connections are closed when the app shuts down; call \`app.enableShutdownHooks()\` in \`main.ts\` so Nest runs destroy hooks on \`SIGTERM\` (Kubernetes rolling deploys).

> [!INFO]
> Before Prisma 5, the Nest docs recommended an \`enableShutdownHooks(app)\` helper on \`PrismaService\` that listened to Prisma's \`beforeExit\` event. Since Prisma 5 the library engine no longer emits \`beforeExit\`, so that helper is obsolete: rely on Nest's own \`app.enableShutdownHooks()\` plus \`OnModuleDestroy\`.

Create **exactly one** \`PrismaClient\` per process. Each instance owns its own pool, so \`new PrismaClient()\` inside a request-scoped provider or a loop multiplies connections.`,
      code: {
        language: "typescript",
        filename: "src/prisma/prisma.service.ts",
        code: `import { Global, Injectable, Module, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";          // prisma-client-js generator (Prisma 5/6)

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({ log: [{ emit: "event", level: "query" }, "warn", "error"] });
  }

  async onModuleInit() {
    await this.$connect();                               // fail fast on a bad DATABASE_URL
  }

  async onModuleDestroy() {
    await this.$disconnect();                            // close the pool on shutdown
  }
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}

// main.ts
const app = await NestFactory.create(AppModule);
app.enableShutdownHooks();                               // run onModuleDestroy on SIGTERM/SIGINT`,
      },
    },
    {
      title: "Prisma 7: the prisma-client generator and driver adapters",
      body: `Prisma 7 changes how the client is generated and connected; the query API (\`findMany\`, \`include\`, \`$transaction\`) stays the same.

- **Generator**: \`provider = "prisma-client"\` with a required \`output\` path. The client is ordinary TypeScript in your source tree, imported from e.g. \`../generated/prisma/client\` instead of \`@prisma/client\`.
- **Driver adapters**: the Rust query engine is no longer the default; you pass an adapter such as \`new PrismaPg({ connectionString })\` from \`@prisma/adapter-pg\`. Pool size and timeouts are then **\`pg\` pool options**, not URL parameters like \`connection_limit\`.
- **Configuration**: CLI settings, including the datasource URL used by Migrate, live in \`prisma.config.ts\`, and \`.env\` files are no longer loaded automatically by the CLI.

Driver adapters already existed as a preview/GA feature in Prisma 5 and 6, so you can adopt them before upgrading. Check the official upgrade guide for your exact version; the snippet below shows the shape of a Prisma 7 \`PrismaService\`.`,
      code: {
        language: "typescript",
        filename: "src/prisma/prisma.service.ts (Prisma 7)",
        code: `// schema.prisma
// generator client {
//   provider = "prisma-client"
//   output   = "../src/generated/prisma"
// }

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(config: ConfigService) {
    super({
      adapter: new PrismaPg({
        connectionString: config.getOrThrow<string>("DATABASE_URL"),
        max: 10,                                         // pg pool size per process
      }),
    });
  }
  async onModuleInit() { await this.$connect(); }
  async onModuleDestroy() { await this.$disconnect(); }
}`,
      },
    },
    {
      title: "Models and relations: 1-n, n-m and self relations",
      body: `A relation has two sides. The side with \`@relation(fields: [...], references: [...])\` owns the **relation scalar** (\`customerId\`), which becomes the foreign key column. The other side is a virtual list field (\`orders Order[]\`) that exists only in the client.

- **One-to-many**: \`Customer.orders Order[]\` ↔ \`Order.customer Customer @relation(fields: [customerId], references: [id])\`.
- **Many-to-many, explicit**: a join model (\`OrderItem\`) with two relations and extra columns (\`quantity\`, \`unitPrice\`). Use this whenever the link carries data, which in business systems is almost always.
- **Many-to-many, implicit**: \`Product.tags Tag[]\` ↔ \`Tag.products Product[]\`; Prisma creates a hidden \`_ProductToTag\` table. Convenient, but you cannot add columns later without a migration to an explicit model.
- **Self relation**: \`Category.parent\`/\`Category.children\` on the same model need a **relation name** so Prisma can pair the two sides.

\`@map\`/\`@@map\` let you keep camelCase in TypeScript while the database uses snake_case, which is how you adopt Prisma on an existing schema (\`prisma db pull\` introspects it).`,
      code: {
        language: "text",
        filename: "prisma/schema.prisma",
        code: `model Customer {
  id     Int     @id @default(autoincrement())
  email  String  @unique
  name   String
  orders Order[]
  @@map("customers")
}

model Order {
  id         Int         @id @default(autoincrement())
  customerId Int         @map("customer_id")
  customer   Customer    @relation(fields: [customerId], references: [id])
  status     OrderStatus @default(PENDING)
  orderedAt  DateTime    @default(now()) @map("ordered_at")
  version    Int         @default(0)
  items      OrderItem[]
  @@index([customerId, orderedAt])
  @@map("orders")
}

model OrderItem {
  orderId   Int     @map("order_id")
  productId Int     @map("product_id")
  quantity  Int
  unitPrice Decimal @map("unit_price") @db.Decimal(10, 2)
  order     Order   @relation(fields: [orderId], references: [id], onDelete: Cascade)
  product   Product @relation(fields: [productId], references: [id])
  @@id([orderId, productId])
  @@map("order_items")
}

model Category {
  id       Int        @id @default(autoincrement())
  name     String     @unique
  parentId Int?       @map("parent_id")
  parent   Category?  @relation("CategoryTree", fields: [parentId], references: [id])
  children Category[] @relation("CategoryTree")
  products Product[]
  @@map("categories")
}

enum OrderStatus { PENDING PAID SHIPPED DELIVERED CANCELLED }
// Product (id, name, categoryId -> Category, price Decimal, stock Int, active Boolean) omitted for brevity`,
      },
    },
    {
      title: "include, select and nested writes",
      body: `- **\`include\`** returns all scalar fields *plus* the listed relations.
- **\`select\`** returns *only* the listed fields (and relations, which can have their own nested \`select\`). It is the tool for API responses: fewer bytes, no accidental leakage of internal columns, and a precise TypeScript type. You cannot use \`select\` and \`include\` at the same level.
- **\`_count\`** returns relation counts without loading the rows.
- **Nested writes** create or connect related rows in the same call: \`order.create({ data: { customer: { connect: { id } }, items: { create: [...] } } })\`. Prisma runs all generated statements **in one transaction**, so either the order and all items exist or none do.`,
      code: {
        language: "typescript",
        filename: "src/orders/orders.queries.ts",
        code: `// List view: only what the client needs
const orders = await prisma.order.findMany({
  where: { customerId, status: { in: ["PAID", "SHIPPED"] } },
  orderBy: { orderedAt: "desc" },
  take: 20,
  select: {
    id: true,
    status: true,
    orderedAt: true,
    customer: { select: { name: true } },
    _count: { select: { items: true } },
  },
});
// type: { id: number; status: OrderStatus; orderedAt: Date; customer: { name: string }; _count: { items: number } }[]

// Nested write: order + items in one atomic operation
const created = await prisma.order.create({
  data: {
    customer: { connect: { id: customerId } },
    items: { create: [{ productId: 4, quantity: 2, unitPrice: "39.50" }] },
  },
  include: { items: true },
});`,
      },
    },
    {
      title: "The N+1 problem and how Prisma loads relations",
      body: `N+1 means one query for a list plus one query **per row** for a relation. It usually hides in innocent code: \`for (const o of orders) o.items = await prisma.orderItem.findMany({ where: { orderId: o.id } })\`, or a GraphQL field resolver per order.

Fixes, in order of preference:

1. **Ask for the relation in the same call** (\`include\`/nested \`select\`). By default Prisma issues one query per relation *level* with \`WHERE "order_id" IN ($1, $2, ...)\` and merges in memory (2 queries for orders + items, regardless of row count). On PostgreSQL, \`relationLoadStrategy: "join"\` (the \`relationJoins\` preview feature since Prisma 5.8) produces a single statement using \`LATERAL\` subqueries and \`json_agg\`.
2. **Batch manually** with \`findMany({ where: { orderId: { in: ids } } })\` and group by key, or a DataLoader in GraphQL. Prisma also auto-batches concurrent \`findUnique\` calls issued in the same tick into one query.
3. **Aggregate in the database** (\`_count\`, \`groupBy\`, or a SQL view) instead of loading children to count them in JS.

Watch the query log (\`log: ['query']\`) in development: a sudden wall of near-identical statements is the signature of N+1.`,
    },
    {
      title: "Connection pooling and PgBouncer",
      body: `Every PostgreSQL connection is a server process (several MB of RAM); \`max_connections\` defaults to 100. Budget them:

\`instances × pool size per instance + migrations/admin headroom ≤ max_connections\`

- **Prisma ≤ 6 (Rust engine)**: the default pool is \`num_physical_cpus × 2 + 1\`. Tune via the URL: \`?connection_limit=10&pool_timeout=10\` (seconds a query waits for a free connection before failing with \`P2024\`).
- **Driver adapters / Prisma 7**: configure the \`pg\` pool (\`max\`, \`idleTimeoutMillis\`, \`connectionTimeoutMillis\`).
- **PgBouncer** (or a managed pooler such as RDS Proxy, Supabase Supavisor, Neon's pooler) multiplexes many client connections onto few server connections. In **transaction mode** a server connection is only yours for one transaction, so session state (\`SET\`, advisory session locks, \`LISTEN\`) does not survive. With the Rust engine add \`?pgbouncer=true\` (disables prepared-statement caching), and give Migrate a **direct** connection (\`directUrl\` in Prisma 5/6, the config file in Prisma 7) because migrations need session features. PgBouncer 1.21+ can track prepared statements in transaction mode (\`max_prepared_statements\`).`,
      code: {
        language: "bash",
        filename: ".env",
        code: `# Runtime traffic goes through PgBouncer (transaction mode)
DATABASE_URL="postgresql://shop:secret@pgbouncer:6432/shop?pgbouncer=true&connection_limit=5&pool_timeout=10"
# Migrations and introspection go straight to PostgreSQL
DIRECT_URL="postgresql://shop:secret@postgres:5432/shop"`,
      },
    },
    {
      title: "Mapping Prisma error codes to HTTP",
      body: `The *Interceptors and Exception Filters* lesson built a \`PrismaExceptionFilter\`; here is what each code means for the orders API:

| Code | Meaning | HTTP |
|---|---|---|
| \`P2002\` | Unique constraint failed (\`meta.target\` lists the fields) | 409 Conflict |
| \`P2025\` | Record required by the operation not found (\`update\`/\`delete\` with a missing \`where\`, \`findUniqueOrThrow\`, a nested \`connect\` target) | 404 Not Found |
| \`P2003\` | Foreign key constraint failed (e.g. \`productId\` does not exist, or deleting a referenced row) | 409 or 422 |
| \`P2034\` | Transaction failed due to a write conflict or deadlock | retry, then 409/503 |
| \`P2024\` | Timed out fetching a connection from the pool | 503 |

Rely on constraints and map the error instead of a "check then insert" (\`findUnique\` then \`create\`): two concurrent requests can both pass the check. Since Prisma 5, \`findUniqueOrThrow\`/\`findFirstOrThrow\` throw a \`PrismaClientKnownRequestError\` with \`P2025\` (the old \`NotFoundError\` class was removed).`,
    },
  ],

  syntax: {
    body: "Core Prisma Client calls used in a Nest service.",
    code: {
      language: "typescript",
      filename: "src/orders/orders.service.ts",
      code: `@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  findOne(id: number, customerId: number) {
    return this.prisma.order.findFirst({
      where: { id, customerId },                            // ownership in the query
      include: { items: { include: { product: { select: { name: true } } } } },
    });
  }

  list(customerId: number, cursor?: number) {
    return this.prisma.order.findMany({
      where: { customerId },
      orderBy: { id: "desc" },
      take: 20,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),  // keyset pagination
      select: { id: true, status: true, orderedAt: true },
    });
  }

  cancel(id: number) {
    return this.prisma.order.update({ where: { id }, data: { status: "CANCELLED" } }); // P2025 if missing
  }

  revenueByStatus() {
    return this.prisma.order.groupBy({ by: ["status"], _count: { _all: true } });
  }
}`,
    },
  },

  examples: [
    {
      id: "n-plus-one-model",
      title: "N+1 versus batched relation loading",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A fake database that counts round trips
const db = {
  orders: [{ id: 1, customerId: 1 }, { id: 4, customerId: 1 }, { id: 13, customerId: 1 }],
  items: [
    { orderId: 1, productId: 1 }, { orderId: 1, productId: 4 },
    { orderId: 4, productId: 3 }, { orderId: 4, productId: 11 },
    { orderId: 13, productId: 4 },
  ],
};
let queries = 0;
const sql = {
  ordersByCustomer(id) { queries++; return db.orders.filter((o) => o.customerId === id); },
  itemsByOrder(id) { queries++; return db.items.filter((i) => i.orderId === id); },
  itemsByOrders(ids) { queries++; return db.items.filter((i) => ids.includes(i.orderId)); },
};

// N+1: one query for the list, one per order
queries = 0;
const slow = sql.ordersByCustomer(1).map((o) => ({ ...o, items: sql.itemsByOrder(o.id) }));
console.log("N+1 queries:", queries, "items:", slow.flatMap((o) => o.items).length);

// What include does: one query per relation level, WHERE order_id IN (...)
queries = 0;
const orders = sql.ordersByCustomer(1);
const items = sql.itemsByOrders(orders.map((o) => o.id));
const byOrder = new Map();
for (const item of items) {
  if (!byOrder.has(item.orderId)) byOrder.set(item.orderId, []);
  byOrder.get(item.orderId).push(item);
}
const fast = orders.map((o) => ({ ...o, items: byOrder.get(o.id) ?? [] }));
console.log("batched queries:", queries, "items:", fast.flatMap((o) => o.items).length);
console.log(fast[0]);`,
      expectedOutput: `N+1 queries: 4 items: 5
batched queries: 2 items: 5
{ id: 1, customerId: 1, items: [ { orderId: 1, productId: 1 }, { orderId: 1, productId: 4 } ] }`,
      explanation: "With 3 orders the difference is 4 vs 2 queries; with 500 orders it is 501 vs 2, and each query is a network round trip (often 0.5–2 ms inside a cloud region). The batched version is exactly what Prisma does for `include: { items: true }` by default: collect parent keys, run one `IN (...)` query, group by foreign key, attach. Note `?? []` so orders without items get an empty array, as Prisma returns.",
    },
    {
      id: "include-as-sql",
      title: "What `include` compiles to with the join strategy",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- prisma.order.findMany({
--   where: { id: { in: [5, 13] } },
--   relationLoadStrategy: "join",
--   select: { id, status, orderedAt, customer: { select: { name } },
--             items: { select: { quantity, unitPrice, product: { select: { name } } } } },
-- })
-- is executed as ONE statement shaped like this:
SELECT o.id,
       o.status,
       o.ordered_at::text AS ordered_at,
       c.name             AS customer,
       items.items
FROM orders o
JOIN customers c ON c.id = o.customer_id
LEFT JOIN LATERAL (
  SELECT json_agg(
           json_build_object('product', p.name, 'quantity', oi.quantity, 'unitPrice', oi.unit_price)
           ORDER BY p.name
         ) AS items
  FROM order_items oi
  JOIN products p ON p.id = oi.product_id
  WHERE oi.order_id = o.id
) items ON true
WHERE o.id IN (5, 13)
ORDER BY o.id;`,
      explanation: "A to-one relation (`customer`) becomes a plain `JOIN`. A to-many relation (`items`) becomes a `LATERAL` subquery that aggregates child rows into a JSON array per parent, so the parent rows are not multiplied (a naive `JOIN order_items` would return order 5 three times). Prisma then parses the JSON back into typed objects. Run it: order 5 has three items, order 13 has one. The real SQL Prisma generates uses quoted identifiers and bind parameters (`$1`), but the shape is the same.",
    },
    {
      id: "nested-create-order",
      title: "Creating an order with items, prices taken from the database",
      level: "advanced",
      language: "typescript",
      filename: "src/orders/orders.service.ts",
      code: `async create(customerId: number, dto: CreateOrderDto) {
  const productIds = dto.items.map((i) => i.productId);
  const products = await this.prisma.product.findMany({
    where: { id: { in: productIds }, active: true },
    select: { id: true, price: true },
  });
  if (products.length !== new Set(productIds).size) {
    throw new UnprocessableEntityException("Unknown or inactive product");
  }
  const priceOf = new Map(products.map((p) => [p.id, p.price]));   // never trust client prices

  return this.prisma.order.create({
    data: {
      customer: { connect: { id: customerId } },                    // P2025 if the customer is gone
      items: {
        create: dto.items.map((i) => ({
          product: { connect: { id: i.productId } },
          quantity: i.quantity,
          unitPrice: priceOf.get(i.productId)!,
        })),
      },
    },
    select: { id: true, status: true, items: { select: { productId: true, quantity: true, unitPrice: true } } },
  });
}`,
      explanation: "Products are loaded in one `IN` query, the unit price is copied from the catalogue (a client must never set its own price), and the order plus all items are inserted by a single nested write that Prisma wraps in a transaction. Stock reservation is deliberately missing: it needs an explicit transaction with row locks or a conditional update, which the *Transactions and Migrations* lesson adds.",
    },
    {
      id: "prisma-real-world",
      title: "Real-world: query logging, slow-query warnings and error mapping",
      level: "real-world",
      language: "typescript",
      filename: "src/prisma/prisma.service.ts",
      code: `@Injectable()
export class PrismaService
  extends PrismaClient<Prisma.PrismaClientOptions, "query">
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor(config: ConfigService) {
    super({
      datasourceUrl: config.getOrThrow<string>("DATABASE_URL"),     // Prisma 5/6; with Prisma 7 pass an adapter instead
      log: [{ emit: "event", level: "query" }, { emit: "stdout", level: "warn" }, { emit: "stdout", level: "error" }],
    });
    this.$on("query", (e) => {
      if (e.duration > 200) this.logger.warn(\`slow query \${e.duration}ms: \${e.query}\`); // params omitted: may contain PII
    });
  }

  async onModuleInit() { await this.$connect(); }
  async onModuleDestroy() { await this.$disconnect(); }
}

// src/common/filters/prisma-exception.filter.ts (registered with APP_FILTER)
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
  catch(e: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const map: Record<string, () => HttpException> = {
      P2002: () => new ConflictException({ code: "UNIQUE_VIOLATION", fields: e.meta?.target }),
      P2025: () => new NotFoundException({ code: "NOT_FOUND" }),
      P2003: () => new ConflictException({ code: "FOREIGN_KEY_VIOLATION" }),
      P2034: () => new ConflictException({ code: "WRITE_CONFLICT", retryable: true }),
      P2024: () => new ServiceUnavailableException({ code: "DB_POOL_TIMEOUT" }),
    };
    return super.catch(map[e.code]?.() ?? e, host);   // unknown codes -> 500 via the default handler
  }
}`,
      explanation: "The service logs slow queries without their parameters (which may contain personal data), uses validated configuration for the URL, and a single global filter maps every known Prisma code to a consistent HTTP error. Domain services stay free of `try/catch` for constraint errors unless they need a domain-specific message (e.g. \"email already registered\").",
    },
  ],

  visualization: {
    id: "sql-joins",
    caption: "Relation loading is joining. Compare an inner join (Prisma's to-one `include` on a required relation) with a left join (an optional relation or a to-many `include` that may be empty). Notice how a one-to-many join multiplies parent rows: that is why Prisma aggregates children into JSON (join strategy) or runs a second `IN` query (query strategy) instead.",
  },

  internals: `### From call to SQL

\`prisma.order.findMany(args)\` does not build SQL in the method itself. The client serialises \`args\` into an internal JSON protocol, the **query engine** (Rust library up to Prisma 6, or the TypeScript query compiler with a driver adapter in Prisma 7) validates it against the schema's data model, builds a **query plan** (one or more SQL statements, depending on the relation load strategy), renders parameterised SQL for the PostgreSQL dialect and executes it on a pooled connection. Rows are then deserialised into the result shape implied by \`select\`/\`include\`.

### Types follow arguments

The generated method signatures are generic over the arguments: \`findMany<T extends OrderFindManyArgs>(args: SelectSubset<T, OrderFindManyArgs>): PrismaPromise<GetPayload<T>>\`. That is why \`select: { id: true }\` makes the return type \`{ id: number }[]\`. Prisma queries are **lazy thenables**: nothing is sent until you \`await\` (or \`.then\`) them, which is what allows \`$transaction([q1, q2])\` to collect several queries and run them together.

### Fluent API and auto-batching

Prisma's DataLoader-style batching groups \`findUnique\` calls created in the same tick (e.g. inside \`Promise.all\` or GraphQL resolvers) into a single \`WHERE id IN (...)\` query. It only applies to \`findUnique\`/\`findUniqueOrThrow\` with the same selection, not to \`findMany\`/\`findFirst\`.

### Decimal and BigInt

\`numeric\` columns are returned as \`Prisma.Decimal\` (decimal.js), not \`number\`, to avoid floating-point rounding of money. \`JSON.stringify\` turns them into strings, which is the safest wire format for prices. \`bigint\` columns become JS \`BigInt\`, which \`JSON.stringify\` cannot serialise without a custom \`toJSON\`.`,

  mistakes: [
    {
      title: "Creating a PrismaClient per request or per service",
      explanation: "Each `PrismaClient` owns a connection pool. Instantiating it in several services, inside request-scoped providers or in tests without disconnecting quickly exhausts `max_connections`. Register one `PrismaService` in a global module and inject it.",
      wrong: { language: "typescript", code: `@Injectable({ scope: Scope.REQUEST })
export class OrdersService {
  private prisma = new PrismaClient();   // new pool for every request!
}` },
      right: { language: "typescript", code: `@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}   // singleton from PrismaModule
}` },
    },
    {
      title: "Loading relations in a loop (N+1)",
      explanation: "Awaiting a query inside `for`/`map` per parent row multiplies round trips. Use `include`/nested `select`, or one `IN` query plus grouping.",
      wrong: { language: "typescript", code: `const orders = await prisma.order.findMany({ where: { customerId } });
for (const o of orders) {
  (o as any).items = await prisma.orderItem.findMany({ where: { orderId: o.id } });
}` },
      right: { language: "typescript", code: `const orders = await prisma.order.findMany({
  where: { customerId },
  include: { items: true },          // 2 queries total, or 1 with relationLoadStrategy: "join"
});` },
    },
    {
      title: "Returning whole rows to the client",
      explanation: "`findMany()` without `select` returns every column, including ones added later such as `passwordHash` or internal cost prices. Select explicitly for responses (or map to a response DTO as in the *DTOs, Validation and Serialization* lesson).",
      wrong: { language: "typescript", code: `return this.prisma.customer.findUnique({ where: { id } });` },
      right: { language: "typescript", code: `return this.prisma.customer.findUnique({ where: { id }, select: { id: true, name: true, email: true } });` },
    },
    {
      title: "Check-then-insert instead of relying on a unique constraint",
      explanation: "`findUnique` followed by `create` has a race window: two concurrent registrations with the same email both see \"no user\" and the second insert fails with an unmapped error, or, without a unique index, silently creates a duplicate. Put a unique constraint in the schema and map `P2002` to 409.",
    },
    {
      title: "Using serverless or many replicas with the default pool",
      explanation: "With the Rust engine the default pool is `2 × CPUs + 1` per process. Forty Lambda instances or pods times that number exceeds PostgreSQL's limit. Set `connection_limit` (or the `pg` pool `max`) explicitly and put a pooler such as PgBouncer in front.",
    },
  ],

  bestPractices: [
    "Register exactly one `PrismaService` in a `@Global()` `PrismaModule`; connect in `onModuleInit`, disconnect in `onModuleDestroy`, and call `app.enableShutdownHooks()`.",
    "Use `select` for every response-shaped query; reserve `include` for internal logic where you need the full rows.",
    "Load relations with `include`/nested `select` or one `IN` query; never `await` a query inside a per-row loop.",
    "Enforce invariants with database constraints (unique, foreign key, check) and map `P2002`/`P2003`/`P2025` in one global exception filter.",
    "Store money as `Decimal @db.Decimal(10, 2)` and serialise it as a string; never as `Float`.",
    "Size the pool explicitly (`connection_limit` or `pg` `max`) so `replicas × pool ≤ max_connections − headroom`, and route traffic through PgBouncer when replicas scale out.",
    "Map Prisma models onto snake_case tables with `@map`/`@@map`, and add `@@index` for every foreign key you filter by (PostgreSQL does not index foreign keys automatically).",
  ],

  interview: [
    {
      question: "How do you integrate Prisma into a NestJS application, and why that way?",
      answer: "Create a `PrismaService` that extends `PrismaClient`, implements `OnModuleInit` (`$connect` to fail fast) and `OnModuleDestroy` (`$disconnect`), and export it from a `@Global()` `PrismaModule` imported once in `AppModule`. Call `app.enableShutdownHooks()` so destroy hooks run on SIGTERM. One singleton means one connection pool per process; DI makes it replaceable in tests. In Prisma 7 the service additionally constructs a driver adapter (e.g. `PrismaPg`) and imports the client from the generated output folder.",
      level: "intermediate",
    },
    {
      question: "What is the N+1 problem and how does Prisma help avoid it?",
      answer: "Loading a list (1 query) and then a relation per item (N queries). Prisma's `include`/nested `select` loads each relation level with one `WHERE fk IN (...)` query and merges in memory, or with `relationLoadStrategy: \"join\"` on PostgreSQL uses a single statement with `LATERAL` joins and `json_agg`. It also auto-batches concurrent `findUnique` calls. You still have to avoid manual per-row queries in loops and resolvers; DataLoader or aggregation queries solve those.",
      level: "intermediate",
    },
    {
      question: "Your API runs 30 pods against a PostgreSQL instance with max_connections = 200. How do you configure Prisma's pool?",
      answer: "Budget connections: leave headroom (say 20) for migrations, admin and monitoring, so 180 / 30 = 6 per pod; set `connection_limit=6` (Rust engine) or `max: 6` on the `pg` pool (driver adapter). If pods autoscale beyond that, put PgBouncer in transaction mode in front, point `DATABASE_URL` at it with `pgbouncer=true` (Rust engine), and keep a direct URL for migrations. Monitor `P2024` pool timeouts and `pg_stat_activity`.",
      level: "advanced",
    },
    {
      question: "Why does Prisma return Decimal objects for numeric columns instead of numbers?",
      answer: "JavaScript numbers are IEEE-754 doubles, so 0.1 + 0.2 !== 0.3 and large values lose precision. `numeric` stores exact decimals; returning `Prisma.Decimal` (decimal.js) preserves exactness for money calculations. Serialise decimals as strings in JSON, and do arithmetic with Decimal methods or in SQL.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "orders-with-counts-sql",
      title: "Write the SQL behind an order list with _count and totals",
      difficulty: "medium",
      language: "sql",
      prompt: "The endpoint `GET /customers/3/orders` is implemented with `prisma.order.findMany({ where: { customerId: 3 }, select: { id, status, orderedAt, customer: { select: { name } }, _count: { select: { items: true } } } })` plus a computed total. Write the equivalent single SQL query against the seed database. Return the columns `id`, `status`, `ordered_at` (as text), `customer_name`, `item_count` (number of order_items rows, as integer) and `total` (sum of `quantity * unit_price`), ordered by `ordered_at` ascending.",
      requirements: [
        "Join orders, customers and order_items",
        "Cast `ordered_at` to text and `COUNT(...)` to integer",
        "Aggregate per order with GROUP BY",
        "Order by `ordered_at` ascending",
      ],
      starter: `SELECT id, status, ordered_at
FROM orders
WHERE customer_id = 3;`,
      hints: [
        "Start from `orders o`, `JOIN customers c ON c.id = o.customer_id` and `JOIN order_items oi ON oi.order_id = o.id`.",
        "Aggregate with `COUNT(oi.product_id)::int AS item_count` and `SUM(oi.quantity * oi.unit_price) AS total`, grouping by `o.id, c.name`.",
        "Alias the date: `o.ordered_at::text AS ordered_at`, and finish with `ORDER BY o.ordered_at`.",
      ],
      tests: [
        {
          description: "returns Chloe's three orders with counts and totals in date order",
          expected: [
            { id: 3, status: "delivered", ordered_at: "2024-02-03", customer_name: "Chloe Martin", item_count: 2, total: 528.98 },
            { id: 8, status: "delivered", ordered_at: "2024-04-02", customer_name: "Chloe Martin", item_count: 2, total: 87.98 },
            { id: 16, status: "shipped", ordered_at: "2024-08-01", customer_name: "Chloe Martin", item_count: 2, total: 208 },
          ],
          orderMatters: true,
        },
        {
          description: "one row per order: items are aggregated, not repeated by the join",
          expected: [
            { id: 3, status: "delivered", ordered_at: "2024-02-03", customer_name: "Chloe Martin", item_count: 2, total: 528.98 },
            { id: 8, status: "delivered", ordered_at: "2024-04-02", customer_name: "Chloe Martin", item_count: 2, total: 87.98 },
            { id: 16, status: "shipped", ordered_at: "2024-08-01", customer_name: "Chloe Martin", item_count: 2, total: 208 },
          ],
          orderMatters: true,
          hidden: true,
        },
      ],
      solution: `SELECT o.id,
       o.status,
       o.ordered_at::text                  AS ordered_at,
       c.name                              AS customer_name,
       COUNT(oi.product_id)::int           AS item_count,
       SUM(oi.quantity * oi.unit_price)    AS total
FROM orders o
JOIN customers c    ON c.id = o.customer_id
JOIN order_items oi ON oi.order_id = o.id
WHERE o.customer_id = 3
GROUP BY o.id, c.name
ORDER BY o.ordered_at;`,
      explanation: "The to-one relation (`customer`) is a join that does not multiply rows; the to-many relation (`items`) does, so it must be aggregated with `GROUP BY`. Grouping by the primary key `o.id` lets PostgreSQL accept the other `o.*` columns (functional dependency). This is what Prisma's `_count` produces internally (a correlated aggregate), and the totals are something you should compute in SQL instead of loading every item into Node. Use `LEFT JOIN` instead if orders without items must appear.",
    },
    {
      kind: "code",
      id: "batch-include",
      title: "Implement include-style batched relation loading",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `async function includeMany(parents, { key, foreignKey, as, load })` that attaches children to each parent the way Prisma's `include` does, using **exactly one** call to `load(ids)` (an async function returning all children whose `foreignKey` is in `ids`).\n- Pass `load` the **unique** parent keys, in first-seen order.\n- Skip the call entirely when `parents` is empty, returning `[]`.\n- Return new parent objects (do not mutate the inputs) with `parent[as]` set to the array of matching children in the order `load` returned them, or `[]` when none match.\n\nA helper `makeLoader(rows)` is provided; it records every call in `loader.calls`.",
      requirements: [
        "One `load` call per invocation (zero for an empty list)",
        "Unique keys passed to `load`",
        "Children grouped by foreign key; empty array when none",
        "Inputs not mutated",
      ],
      input: `includeMany([{ id: 1 }, { id: 2 }], { key: "id", foreignKey: "orderId", as: "items", load })`,
      expectedOutput: `[{ id: 1, items: [...] }, { id: 2, items: [] }]`,
      starter: `function makeLoader(rows) {
  const loader = async (ids) => {
    loader.calls.push(ids);
    return rows.filter((r) => ids.includes(r.orderId));
  };
  loader.calls = [];
  return loader;
}

async function includeMany(parents, { key, foreignKey, as, load }) {
  const result = [];
  for (const p of parents) {
    const children = await load([p[key]]);
    result.push({ ...p, [as]: children });
  }
  return result;
}
`,
      hints: [
        "Collect keys with `[...new Set(parents.map((p) => p[key]))]` and return early when the list is empty.",
        "After the single `await load(ids)`, build a `Map` from foreign key to an array of children.",
        "Map parents to `{ ...p, [as]: groups.get(p[key]) ?? [] }` so the input objects are untouched.",
      ],
      tests: [
        {
          description: "attaches children with a single load call",
          call: `(async () => { const load = makeLoader([{ orderId: 1, sku: "a" }, { orderId: 2, sku: "b" }, { orderId: 1, sku: "c" }]); const r = await includeMany([{ id: 1 }, { id: 2 }], { key: "id", foreignKey: "orderId", as: "items", load }); return { r, calls: load.calls }; })()`,
          expected: { r: [{ id: 1, items: [{ orderId: 1, sku: "a" }, { orderId: 1, sku: "c" }] }, { id: 2, items: [{ orderId: 2, sku: "b" }] }], calls: [[1, 2]] },
        },
        {
          description: "parents without children get an empty array",
          call: `(async () => { const load = makeLoader([{ orderId: 1, sku: "a" }]); return includeMany([{ id: 1 }, { id: 9 }], { key: "id", foreignKey: "orderId", as: "items", load }); })()`,
          expected: [{ id: 1, items: [{ orderId: 1, sku: "a" }] }, { id: 9, items: [] }],
        },
        {
          description: "duplicate parent keys are loaded once",
          call: `(async () => { const load = makeLoader([]); await includeMany([{ id: 3 }, { id: 3 }, { id: 4 }], { key: "id", foreignKey: "orderId", as: "items", load }); return load.calls; })()`,
          expected: [[3, 4]],
        },
        {
          description: "empty input makes no call",
          call: `(async () => { const load = makeLoader([]); const r = await includeMany([], { key: "id", foreignKey: "orderId", as: "items", load }); return { r, calls: load.calls.length }; })()`,
          expected: { r: [], calls: 0 },
          hidden: true,
        },
        {
          description: "inputs are not mutated",
          call: `(async () => { const p = { id: 1 }; await includeMany([p], { key: "id", foreignKey: "orderId", as: "items", load: makeLoader([]) }); return Object.keys(p); })()`,
          expected: ["id"],
          hidden: true,
        },
      ],
      solution: `function makeLoader(rows) {
  const loader = async (ids) => {
    loader.calls.push(ids);
    return rows.filter((r) => ids.includes(r.orderId));
  };
  loader.calls = [];
  return loader;
}

async function includeMany(parents, { key, foreignKey, as, load }) {
  if (parents.length === 0) return [];
  const ids = [...new Set(parents.map((p) => p[key]))];
  const children = await load(ids);
  const groups = new Map();
  for (const child of children) {
    const fk = child[foreignKey];
    if (!groups.has(fk)) groups.set(fk, []);
    groups.get(fk).push(child);
  }
  return parents.map((p) => ({ ...p, [as]: groups.get(p[key]) ?? [] }));
}`,
      explanation: "This is the \"query\" relation load strategy: deduplicate parent keys, one `WHERE fk IN (...)` query, group children by foreign key in a `Map` (O(n) instead of filtering per parent, which would be O(n·m)), attach. The same algorithm powers DataLoader in GraphQL servers. Deduplication matters because `IN` lists with repeated values waste bind parameters, and PostgreSQL limits a statement to 65,535 parameters, so very large lists must be chunked.",
    },
  ],

  quiz: [
    {
      id: "q-prisma-singleton",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why should a Nest application have a single `PrismaService` instance?",
      options: [
        "Prisma throws if two clients exist",
        "Each PrismaClient owns its own connection pool, so extra instances multiply database connections",
        "Nest cannot inject classes that extend other classes",
        "The generated types only work with one instance",
      ],
      answer: 1,
      optionNotes: ["It does not throw; it silently opens more connections.", null, "Extending a class is fine for DI.", "Types are per generated client, not per instance."],
      explanation: "One client per process means one pool you can size. That is why `PrismaService` is a singleton exported from a global module.",
    },
    {
      id: "q-prisma-select-include",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is the shape of each element returned by this query?",
      code: {
        language: "typescript",
        code: `await prisma.order.findMany({
  select: { id: true, customer: { select: { name: true } }, _count: { select: { items: true } } },
});`,
      },
      options: [
        "All order columns plus `customer` and `_count`",
        "`{ id, customer: { name }, _count: { items } }`",
        "`{ id, customerName, itemCount }`",
        "`{ id, customer: Customer, items: OrderItem[] }`",
      ],
      answer: 1,
      optionNotes: ["That would be `include`, which returns all scalars.", null, "Prisma does not flatten nested selections.", "`_count` returns numbers, not the rows."],
      explanation: "`select` returns exactly the selected fields, nested in the same structure, and `_count` yields `{ items: number }`.",
    },
    {
      id: "q-prisma-codes",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which mappings from Prisma error code to HTTP status are appropriate? (Select all that apply)",
      options: ["P2002 → 409 Conflict", "P2025 → 404 Not Found", "P2024 → 400 Bad Request", "P2003 → 409/422 for a missing referenced row"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "P2024 is a pool timeout: the server is overloaded, not the client's fault (503).", null],
      explanation: "Unique violations conflict with existing state, P2025 means the targeted record does not exist, and foreign-key failures mean a referenced entity is missing or still referenced. Pool timeouts are server-side capacity problems.",
    },
    {
      id: "q-prisma-nested-atomic",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A nested write such as `order.create({ data: { items: { create: [...] } } })` is executed atomically: if one item insert fails, the order is not created either.",
      answer: true,
      explanation: "Prisma wraps the statements generated by a nested write in a transaction.",
    },
    {
      id: "q-prisma-pool",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "After scaling from 4 to 40 pods, requests fail with \"sorry, too many clients already\". Each pod uses the Rust engine's default pool on 4-CPU nodes. What is the best fix?",
      options: [
        "Increase PostgreSQL `max_connections` to 10,000",
        "Create a new PrismaClient per request so connections close sooner",
        "Set `connection_limit` explicitly and put PgBouncer (transaction mode) in front of PostgreSQL",
        "Disable the pool with `connection_limit=0`",
      ],
      answer: 2,
      optionNotes: ["Each connection is a process; thousands of them exhaust memory and hurt performance.", "That makes it far worse.", null, "That is not a valid way to work without a pool."],
      explanation: "40 × (2 × 4 + 1) = 360 connections. Budget per-pod pools and multiplex with a pooler.",
    },
    {
      id: "q-prisma-generator",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "In Prisma 7 you pass a driver adapter to `PrismaClient` to talk to PostgreSQL through the `pg` driver. Which npm package provides `PrismaPg`?",
      accepted: ["@prisma/adapter-pg", "prisma/adapter-pg"],
      explanation: "`@prisma/adapter-pg` wraps the `pg` driver (and its pool) as a Prisma driver adapter.",
    },
  ],

  recap: [
    "`PrismaService extends PrismaClient` with `$connect` in `onModuleInit` and `$disconnect` in `onModuleDestroy`, exported from a global `PrismaModule`; one instance per process.",
    "Prisma 7 uses the `prisma-client` generator (output in your source tree) and driver adapters such as `@prisma/adapter-pg`; the query API is unchanged.",
    "Relations: the side with `@relation(fields, references)` owns the foreign key; explicit join models for n-m with data; named relations for self relations.",
    "`select` for response shapes, `include` for full rows, nested writes for atomic parent + children inserts.",
    "Avoid N+1: `include`/`IN` batching or the join strategy; aggregate in SQL.",
    "Budget the pool (`replicas × pool ≤ max_connections`), use PgBouncer at scale, and map P2002/P2025/P2003/P2034/P2024 in a global filter.",
  ],

  flashcards: [
    { id: "fc-prisma-service", kind: "syntax", front: "Minimal PrismaService lifecycle hooks?", back: "`onModuleInit() { return this.$connect(); }` and `onModuleDestroy() { return this.$disconnect(); }`, plus `app.enableShutdownHooks()` in main.ts." },
    { id: "fc-include-select", kind: "concept", front: "`include` vs `select`?", back: "`include` = all scalars + listed relations. `select` = only listed fields (relations can nest their own select). Not both at the same level." },
    { id: "fc-n-plus-one", kind: "definition", front: "N+1 problem?", back: "One query for a list plus one query per row for a relation. Fix with `include`, an `IN` batch query, DataLoader or SQL aggregation." },
    { id: "fc-p2002", kind: "definition", front: "P2002 / P2025 / P2003?", back: "Unique constraint failed (409) / record not found (404) / foreign key constraint failed (409 or 422)." },
    { id: "fc-pool-budget", kind: "interview", front: "Connection budget formula?", back: "`instances × pool per instance + headroom ≤ max_connections`; add PgBouncer when instances scale." },
    { id: "fc-self-relation", kind: "syntax", front: "How do you declare a self relation in Prisma?", back: "Both fields on the same model with the same relation name: `parent Category? @relation(\"CategoryTree\", fields: [parentId], references: [id])` and `children Category[] @relation(\"CategoryTree\")`." },
  ],

  references: [
    { label: "NestJS: Prisma recipe", url: "https://docs.nestjs.com/recipes/prisma" },
    { label: "Prisma: Relations", url: "https://www.prisma.io/docs/orm/prisma-schema/data-model/relations" },
    { label: "Prisma: Relation queries (include, select, nested writes)", url: "https://www.prisma.io/docs/orm/prisma-client/queries/relation-queries" },
    { label: "Prisma: Connection pool", url: "https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/connection-pool" },
    { label: "Prisma: Error reference", url: "https://www.prisma.io/docs/orm/reference/error-reference" },
    { label: "Prisma: Upgrade to Prisma ORM 7", url: "https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-7" },
    { label: "PostgreSQL 17: Connections and authentication (max_connections)", url: "https://www.postgresql.org/docs/17/runtime-config-connection.html" },
  ],
};

export default prismaPostgresql;
