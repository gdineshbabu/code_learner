import type { Lesson } from "@/types/content";

const capstoneArchitectureDomain: Lesson = {
  slug: "capstone-architecture-domain",
  title: "Capstone Part 1: Requirements, Architecture and the Order Domain",
  level: "expert",
  minutes: 60,
  summary: "Turn the requirements of a real order-management API into a modular NestJS architecture, a PostgreSQL schema in Prisma and an order state machine that every other part of the system relies on.",
  objectives: [
    "Translate functional and non-functional requirements into Nest feature modules with clear boundaries",
    "Design the Prisma schema for customers, products, orders, order items, payments and the outbox",
    "Model order status as an explicit state machine with allowed transitions and actor rules",
    "Represent money safely (integer minor units) and compute order totals deterministically",
    "Decide which work is synchronous (HTTP) and which is asynchronous (queues, events)",
  ],
  keyConcepts: ["Requirements to modules", "Modular monolith", "Bounded context", "Prisma schema", "Order state machine", "Money in minor units", "Price snapshot", "Outbox table", "Idempotency key", "Architecture decision record"],

  what: `This capstone builds **Orderly**, a complete order-management backend: customers browse a product catalogue, place orders, pay through an external payment provider, and staff ship and deliver orders. Every concept from the course lands somewhere in it: modules and DI, DTO validation, guards and interceptors, JWT auth and policies, Prisma and transactions, S3 uploads, BullMQ jobs, Redis caching, WebSocket status updates, an extracted notifications microservice, tests and a production deployment.

Part 1 is the **design** that the code hangs on:

- the **requirements** (what the API must do, and the qualities it must have: latency, correctness under concurrency, security, operability);
- the **module map**: which Nest modules exist, what each owns and who may import whom;
- the **data model** in Prisma for PostgreSQL 17;
- the **order domain**: a state machine (\`PENDING → PAID → SHIPPED → DELIVERED\`, with \`CANCELLED\` and \`REFUNDED\` branches) and the rules for money and totals.`,

  why: `Most production incidents in order systems are not caused by a missing framework feature but by **unclear domain rules**: an order shipped before payment cleared, a refund issued twice, a price that changed between cart and invoice, floating-point totals that are off by a cent, or two services that both believe they own "order status".

Making the state machine explicit, storing prices as integer minor units, snapshotting the unit price on each order item and giving every table exactly one owning module removes whole categories of bugs before a line of controller code is written. It also makes the later parts of the capstone (transactions, queues, microservices) straightforward, because each of them only has to respect rules already written down in one place.`,

  how: `The work proceeds outside-in:

1. **Capture requirements** as user stories plus measurable non-functional targets (for example: p95 < 200 ms for \`GET /orders/:id\`, zero overselling, every state change auditable).
2. **Cut modules by capability**, not by technical layer: \`CatalogModule\`, \`OrdersModule\`, \`PaymentsModule\`, \`CustomersModule\`, \`AuthModule\`, plus infrastructure modules (\`PrismaModule\`, \`StorageModule\`, \`QueueModule\`, \`CacheModule\`). Each feature module exports a small service API; nothing else reaches into its tables.
3. **Write the Prisma schema** with explicit relations, unique constraints, check-like invariants in code and indexes for the queries the endpoints will run.
4. **Encode the domain** in plain TypeScript classes and functions with no Nest imports (\`order-state.ts\`, \`money.ts\`). Services call them; tests exercise them without any framework.
5. **Record decisions** (Prisma over TypeORM, modular monolith first, outbox for events) as short Architecture Decision Records so later readers know *why*.`,

  subtopics: [
    {
      title: "Requirements: functional and non-functional",
      body: `**Functional (user stories):**

- As a customer I can register, log in, browse active products and see stock availability.
- As a customer I can place an order for several products; the order is created only if *all* items are in stock, and stock is reserved atomically.
- As a customer I can pay for a pending order through the payment provider and see live status updates.
- As a customer I can cancel my own order while it is \`PENDING\` or \`PAID\` (a paid cancellation triggers a refund).
- As staff I can ship paid orders and mark shipped orders delivered; as admin I can manage products, upload product images and see all orders.
- Customers receive an e-mail on payment, shipment and delivery.

**Non-functional:**

| Quality | Target | Where it is enforced |
|---|---|---|
| Correctness | No overselling, no double charge, no double refund | DB transactions, conditional updates, idempotency keys |
| Latency | p95 < 200 ms on reads, < 500 ms on order placement | Indexes, Redis cache for catalogue, async e-mails |
| Security | OWASP API Top 10 covered, no IDOR | Global JWT guard, CASL policies, scoped queries |
| Operability | Health checks, JSON logs, traces, zero-downtime deploys | Terminus, pino, OpenTelemetry, rolling updates |
| Evolvability | Notifications can be extracted to a microservice | Outbox + domain events, module boundaries |`,
    },
    {
      title: "The module map and dependency rules",
      body: `Orderly starts as a **modular monolith**: one deployable, many well-bounded modules. Dependencies point one way: features depend on infrastructure, and features talk to each other only through exported services or domain events.

\`\`\`text
src/
  app.module.ts
  config/            ConfigModule (validated env)
  prisma/            PrismaModule (global) -> PrismaService
  auth/              AuthModule: login, refresh, JwtAuthGuard (APP_GUARD), policies
  customers/         CustomersModule: profile, addresses
  catalog/           CatalogModule: products, categories, images (uses StorageModule, cache)
  orders/            OrdersModule: place/cancel/ship/deliver, OrderStateMachine
  payments/          PaymentsModule: payment intents, provider webhook, refunds
  outbox/            OutboxModule: relay job -> BullMQ / message broker
  notifications/     NotificationsModule: e-mail worker (later its own microservice)
  realtime/          RealtimeModule: OrdersGateway (Socket.IO rooms per order)
  health/            HealthModule (Terminus)
\`\`\`

Rules: \`OrdersModule\` may import \`CatalogModule\` (to reserve stock through \`CatalogService\`) and \`PaymentsModule\`; \`PaymentsModule\` must **not** import \`OrdersModule\` (that would be a cycle); instead it writes a \`payment.succeeded\` outbox event that \`OrdersModule\` handles. The layering checker you built in Module 01 can enforce this in CI.`,
    },
    {
      title: "The Prisma schema",
      body: `The schema reflects the domain decisions: money as \`Int\` cents, an \`OrderItem\` that snapshots \`unitPriceCents\` and the product name, a \`version\` column for optimistic locking, an \`idempotencyKey\` unique per customer, and an \`OutboxEvent\` table written in the same transaction as the business change.`,
      code: {
        language: "text",
        filename: "prisma/schema.prisma",
        code: `enum Role { CUSTOMER STAFF ADMIN }
enum OrderStatus { PENDING PAID SHIPPED DELIVERED CANCELLED REFUNDED }

model User {
  id           String   @id @default(uuid())
  email        String   @unique
  passwordHash String
  role         Role     @default(CUSTOMER)
  orders       Order[]
  createdAt    DateTime @default(now())
}

model Product {
  id          String      @id @default(uuid())
  sku         String      @unique
  name        String
  priceCents  Int
  stock       Int
  active      Boolean     @default(true)
  imageKey    String?                       // S3 object key, never a public URL
  items       OrderItem[]
  updatedAt   DateTime    @updatedAt
}

model Order {
  id             String      @id @default(uuid())
  customerId     String
  customer       User        @relation(fields: [customerId], references: [id])
  status         OrderStatus @default(PENDING)
  totalCents     Int
  currency       String      @default("EUR")
  version        Int         @default(0)     // optimistic locking
  idempotencyKey String
  requestHash    String                      // detects a key reused with a different body
  items          OrderItem[]
  payments       Payment[]
  createdAt      DateTime    @default(now())
  updatedAt      DateTime    @updatedAt

  @@unique([customerId, idempotencyKey])
  @@index([customerId, createdAt(sort: Desc)])
  @@index([status, createdAt])
}

model OrderItem {
  orderId        String
  order          Order   @relation(fields: [orderId], references: [id], onDelete: Cascade)
  productId      String
  product        Product @relation(fields: [productId], references: [id])
  productName    String                     // snapshot
  unitPriceCents Int                        // snapshot: later price changes do not alter the order
  quantity       Int
  @@id([orderId, productId])
}

model Payment {
  id          String   @id @default(uuid())
  orderId     String
  order       Order    @relation(fields: [orderId], references: [id])
  providerRef String   @unique               // provider's payment id: dedupes webhooks
  amountCents Int
  status      String
  createdAt   DateTime @default(now())
}

model ProcessedWebhook {
  id          String   @id                  // provider event id: retries become no-ops
  processedAt DateTime @default(now())
}

model OutboxEvent {
  id          String    @id @default(uuid())
  type        String                       // "order.paid", "order.shipped", ...
  payload     Json
  createdAt   DateTime  @default(now())
  publishedAt DateTime?
  @@index([publishedAt, createdAt])
}`,
      },
    },
    {
      title: "The order state machine",
      body: `Order status changes only through one function that knows the **allowed transitions** and **who** may trigger them. Controllers and services never assign \`order.status = ...\` directly.

| From | Event | To | Allowed actor |
|---|---|---|---|
| PENDING | pay (webhook) | PAID | system |
| PENDING | cancel | CANCELLED | owner, admin |
| PAID | ship | SHIPPED | staff, admin |
| PAID | cancel | REFUNDED | owner, admin (refund is issued) |
| SHIPPED | deliver | DELIVERED | staff, admin, system (carrier webhook) |

\`DELIVERED\`, \`CANCELLED\` and \`REFUNDED\` are terminal. Each successful transition produces a **domain event** (\`order.paid\`, \`order.shipped\` ...) that is written to the outbox and drives e-mails, WebSocket pushes and analytics. Persisting the transition uses a conditional update (\`WHERE id = $1 AND status = $from AND version = $v\`) so two concurrent transitions cannot both win; that is Part 2.`,
    },
    {
      title: "Money, totals and price snapshots",
      body: `Floating-point numbers cannot represent most decimal fractions exactly: \`0.1 + 0.2 === 0.30000000000000004\`. Orderly stores **integer minor units** (cents) and a currency code; formatting to "€12.34" happens only at the edge. PostgreSQL \`numeric\` is also correct, but Prisma maps it to \`Decimal\` objects, and integers are simpler to compute, compare and send over JSON.

Totals are **computed on the server** from the current product prices at placement time and **snapshotted** into \`OrderItem.unitPriceCents\`. The client's idea of the price is never trusted: a request body that contains a price is a mass-assignment bug waiting to happen. Discounts are applied with explicit rounding rules (for example round half up per line) so that totals are reproducible in tests and audits.`,
    },
  ],

  syntax: {
    body: "The pure domain layer: no Nest, no Prisma, fully unit-testable. Services import it; the state machine is the single source of truth for status changes.",
    code: {
      language: "typescript",
      filename: "src/orders/domain/order-state.ts",
      code: `export type OrderStatus = "PENDING" | "PAID" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "REFUNDED";
export type OrderEvent = "pay" | "cancel" | "ship" | "deliver";
export type Actor = { kind: "system" } | { kind: "user"; id: string; role: "CUSTOMER" | "STAFF" | "ADMIN" };

interface Transition { to: OrderStatus; allowed: (actor: Actor, order: { customerId: string }) => boolean }

const isRole = (a: Actor, ...roles: string[]) => a.kind === "user" && roles.includes(a.role);
const isOwnerOrAdmin = (a: Actor, o: { customerId: string }) =>
  a.kind === "user" && (a.role === "ADMIN" || a.id === o.customerId);

export const TRANSITIONS: Record<OrderStatus, Partial<Record<OrderEvent, Transition>>> = {
  PENDING:   { pay: { to: "PAID", allowed: (a) => a.kind === "system" },
               cancel: { to: "CANCELLED", allowed: isOwnerOrAdmin } },
  PAID:      { ship: { to: "SHIPPED", allowed: (a) => isRole(a, "STAFF", "ADMIN") },
               cancel: { to: "REFUNDED", allowed: isOwnerOrAdmin } },
  SHIPPED:   { deliver: { to: "DELIVERED", allowed: (a) => a.kind === "system" || isRole(a, "STAFF", "ADMIN") } },
  DELIVERED: {},
  CANCELLED: {},
  REFUNDED:  {},
};

export class InvalidTransitionError extends Error {}
export class ForbiddenTransitionError extends Error {}

export function nextStatus(order: { status: OrderStatus; customerId: string }, event: OrderEvent, actor: Actor): OrderStatus {
  const t = TRANSITIONS[order.status][event];
  if (!t) throw new InvalidTransitionError(\`Cannot \${event} an order in status \${order.status}\`);
  if (!t.allowed(actor, order)) throw new ForbiddenTransitionError(\`Actor may not \${event} this order\`);
  return t.to;
}`,
    },
  },

  examples: [
    {
      id: "float-vs-cents",
      title: "Why money is stored in integer cents",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// One item at 0.10 and one at 0.20, summed as floats
const floatTotal = [0.1, 0.2].reduce((a, b) => a + b, 0);
console.log(floatTotal);
console.log(floatTotal === 0.3);

// The same in integer cents
const centsTotal = [10, 20].reduce((a, b) => a + b, 0);
console.log(centsTotal, centsTotal === 30);

// Format only at the edge
const format = (cents, currency) =>
  new Intl.NumberFormat("en-IE", { style: "currency", currency }).format(cents / 100);
console.log(format(centsTotal, "EUR"));`,
      expectedOutput: `0.30000000000000004
false
30 true
€0.30`,
      explanation: "Binary floating point cannot represent 0.1 exactly, so sums drift. Integers are exact up to `Number.MAX_SAFE_INTEGER` (about 90 trillion euros in cents). Formatting with `Intl.NumberFormat` happens only when presenting the value.",
    },
    {
      id: "state-machine-run",
      title: "Running the order state machine",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `type Status = "PENDING" | "PAID" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "REFUNDED";
type Actor = { kind: "system" } | { kind: "user"; id: string; role: "CUSTOMER" | "STAFF" | "ADMIN" };

const isOwnerOrAdmin = (a: Actor, o: { customerId: string }) =>
  a.kind === "user" && (a.role === "ADMIN" || a.id === o.customerId);
const isStaff = (a: Actor) => a.kind === "user" && (a.role === "STAFF" || a.role === "ADMIN");

const T: Record<Status, Record<string, { to: Status; allowed: (a: Actor, o: { customerId: string }) => boolean }>> = {
  PENDING: { pay: { to: "PAID", allowed: (a) => a.kind === "system" }, cancel: { to: "CANCELLED", allowed: isOwnerOrAdmin } },
  PAID: { ship: { to: "SHIPPED", allowed: isStaff }, cancel: { to: "REFUNDED", allowed: isOwnerOrAdmin } },
  SHIPPED: { deliver: { to: "DELIVERED", allowed: (a) => a.kind === "system" || isStaff(a) } },
  DELIVERED: {}, CANCELLED: {}, REFUNDED: {},
};

function apply(order: { status: Status; customerId: string }, event: string, actor: Actor): string {
  const t = T[order.status][event];
  if (!t) return \`409 cannot \${event} when \${order.status}\`;
  if (!t.allowed(actor, order)) return \`403 \${event} not allowed\`;
  order.status = t.to;
  return order.status;
}

const order = { status: "PENDING" as Status, customerId: "u1" };
const alice: Actor = { kind: "user", id: "u1", role: "CUSTOMER" };
const staff: Actor = { kind: "user", id: "s1", role: "STAFF" };

console.log(apply(order, "ship", staff));            // not paid yet
console.log(apply(order, "pay", alice));             // only the payment webhook may pay
console.log(apply(order, "pay", { kind: "system" }));
console.log(apply(order, "ship", alice));
console.log(apply(order, "ship", staff));
console.log(apply(order, "cancel", alice));
console.log(apply(order, "deliver", { kind: "system" }));`,
      expectedOutput: `409 cannot ship when PENDING
403 pay not allowed
PAID
403 ship not allowed
SHIPPED
409 cannot cancel when SHIPPED
DELIVERED`,
      explanation: "The table answers two different questions, and the two answers map to two HTTP statuses: an event that is not valid in the current state is a **409 Conflict** (the request conflicts with the resource's state); a valid event attempted by the wrong actor is a **403 Forbidden**. Keeping this in a pure function makes every rule unit-testable.",
    },
    {
      id: "order-total",
      title: "Server-side totals with price snapshots",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `interface Product { id: string; name: string; priceCents: number; stock: number; active: boolean }
interface Line { productId: string; quantity: number }

function priceOrder(lines: Line[], catalog: Map<string, Product>) {
  const merged = new Map<string, number>();
  for (const l of lines) merged.set(l.productId, (merged.get(l.productId) ?? 0) + l.quantity);

  const items = [...merged].map(([productId, quantity]) => {
    const p = catalog.get(productId);
    if (!p || !p.active) throw new Error(\`Product \${productId} is not available\`);
    if (p.stock < quantity) throw new Error(\`Insufficient stock for \${p.name}\`);
    return { productId, productName: p.name, unitPriceCents: p.priceCents, quantity };
  });
  const totalCents = items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
  return { items, totalCents };
}

const catalog = new Map<string, Product>([
  ["p1", { id: "p1", name: "Keyboard", priceCents: 4999, stock: 10, active: true }],
  ["p2", { id: "p2", name: "Mouse", priceCents: 1999, stock: 1, active: true }],
]);

const priced = priceOrder([{ productId: "p1", quantity: 1 }, { productId: "p2", quantity: 1 }, { productId: "p1", quantity: 1 }], catalog);
console.log(priced.items.map((i) => \`\${i.quantity}x \${i.productName} @ \${i.unitPriceCents}\`));
console.log(priced.totalCents);

catalog.get("p1")!.priceCents = 5999;                 // price change after the order
console.log(priced.items[0].unitPriceCents);           // the snapshot is unchanged

try { priceOrder([{ productId: "p2", quantity: 2 }], catalog); } catch (e) { console.log((e as Error).message); }`,
      expectedOutput: `[ '2x Keyboard @ 4999', '1x Mouse @ 1999' ]
11997
4999
Insufficient stock for Mouse`,
      explanation: "Duplicate lines are merged so the stock check is per product, prices come from the catalogue (never from the request) and are copied into each item. Changing the catalogue later does not alter existing orders. In the real service the stock check is repeated atomically inside the transaction (Part 2): this pre-check only gives early, friendly errors.",
    },
    {
      id: "orders-module-wiring",
      title: "Real-world: wiring OrdersModule and its public API",
      level: "real-world",
      language: "typescript",
      filename: "src/orders/orders.module.ts",
      code: `@Module({
  imports: [
    CatalogModule,                                   // exports CatalogService (stock, prices)
    BullModule.registerQueue({ name: "orders" }),    // order timeouts, post-payment work
  ],
  controllers: [OrdersController, StaffOrdersController],
  providers: [
    OrdersService,
    OrdersRepository,                                // Prisma queries for orders only
    { provide: ORDER_CLOCK, useValue: { now: () => new Date() } },   // injectable clock for tests
    PaymentSucceededHandler,                         // consumes "payment.succeeded" outbox events
    PendingOrderExpiryProcessor,                     // cancels unpaid orders after 30 minutes
  ],
  exports: [OrdersService],                          // only the service: never the repository
})
export class OrdersModule {}

// orders.service.ts (public API used by controllers, handlers and other modules)
@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersRepository,
    private readonly catalog: CatalogService,
    @Inject(ORDER_CLOCK) private readonly clock: Clock,
  ) {}

  place(customerId: string, dto: PlaceOrderDto, idempotencyKey: string): Promise<OrderView> { /* Part 2 */ }
  transition(orderId: string, event: OrderEvent, actor: Actor): Promise<OrderView> { /* Part 2 */ }
  findForActor(orderId: string, actor: Actor): Promise<OrderView> { /* scoped query: 404 for others */ }
  listForActor(actor: Actor, page: CursorPage): Promise<Paginated<OrderView>> { /* cursor pagination */ }
}`,
      explanation: "The module exports exactly one service, so other modules cannot bypass the state machine by writing to the orders table. Time is injected through a token so expiry logic is testable. Event handlers and queue processors live inside the module that owns the data they change.",
    },
  ],

  internals: `### How the design maps onto Nest's runtime

At bootstrap Nest scans \`AppModule\`'s import graph (Module 02). Because \`OrdersModule\` exports only \`OrdersService\`, the injector refuses to resolve \`OrdersRepository\` in any other module: encapsulation is enforced by the DI container, not by convention. Global infrastructure (\`PrismaModule\`, \`ConfigModule\`) is resolved once and shared.

### Where each rule executes in a request

For \`POST /orders/:id/ship\`: middleware assigns a request id → the global \`JwtAuthGuard\` authenticates → the \`PoliciesGuard\` checks the coarse permission \`ship Order\` → \`ParseUUIDPipe\` validates the id → \`OrdersService.transition\` loads the order **scoped to the actor**, calls the pure \`nextStatus()\` (fine-grained rule: state + actor) and performs a conditional update → the interceptor maps the entity to \`OrderView\` → an exception filter maps \`InvalidTransitionError\` to 409 and \`ForbiddenTransitionError\` to 403.

### Why domain errors are not HttpExceptions

The domain layer throws its own error classes; a filter (or the service) translates them. This keeps the state machine reusable from queue processors and microservice handlers, where an HTTP status code has no meaning (RPC handlers convert them to \`RpcException\` instead).`,

  mistakes: [
    {
      title: "Assigning status directly in many places",
      explanation: "When controllers, webhooks and cron jobs each set `status`, rules drift apart and impossible transitions (DELIVERED → PENDING) slip in. Route every change through one state machine function.",
      wrong: { language: "typescript", code: `await this.prisma.order.update({ where: { id }, data: { status: "SHIPPED" } });` },
      right: { language: "typescript", code: `const to = nextStatus(order, "ship", actor);   // throws 409/403 domain errors
await this.orders.updateStatus(order.id, order.status, to, order.version);` },
    },
    {
      title: "Trusting prices sent by the client",
      explanation: "A DTO with `unitPrice` lets anyone buy a laptop for one cent. Accept only product ids and quantities; read prices on the server and snapshot them.",
      wrong: { language: "typescript", code: `class OrderLineDto { productId: string; quantity: number; unitPrice: number }` },
      right: { language: "typescript", code: `class OrderLineDto {
  @IsUUID() productId: string;
  @IsInt() @Min(1) @Max(100) quantity: number;
}` },
    },
    {
      title: "Floats for money",
      explanation: "`Float` columns and `number` arithmetic with decimals accumulate rounding errors that surface as one-cent differences between invoice and payment. Use integer minor units (or `numeric` with a decimal library).",
    },
    {
      title: "Splitting into microservices on day one",
      explanation: "Distributed transactions, network failures and deployment complexity arrive before any scaling need. Start with a modular monolith whose modules communicate through services and events; extract a module (notifications first) when there is a concrete reason.",
    },
  ],

  bestPractices: [
    "Write non-functional requirements as measurable targets and link each to the mechanism that enforces it.",
    "Keep domain rules (state machine, pricing, money) in framework-free TypeScript with exhaustive unit tests.",
    "Give every table exactly one owning module; other modules use its exported service or subscribe to its events.",
    "Store money as integer minor units with a currency; snapshot prices and names on order items.",
    "Map domain errors to HTTP (409 for invalid transitions, 403 for forbidden actors, 404 for others' orders) in one filter.",
    "Capture key decisions as short ADRs in the repository.",
  ],

  interview: [
    {
      question: "How would you structure a NestJS order-management system, and why a modular monolith?",
      answer: "Feature modules by capability (catalog, orders, payments, customers, auth, notifications) plus infrastructure modules (Prisma, config, queues, storage). Each module owns its tables and exports a narrow service. A modular monolith gives one deployment, local transactions and simple debugging while keeping boundaries that allow extracting a module into a microservice later (typically notifications or payments) using the outbox and events already in place.",
      level: "advanced",
    },
    {
      question: "Why model order status as a state machine, and which HTTP status codes do violations map to?",
      answer: "It centralises the allowed transitions and who may perform them, prevents impossible states, and makes the rules testable without the framework. An event not valid in the current state is a 409 Conflict; a valid event by an unauthorised actor is 403 Forbidden; an order the user may not see at all is 404 to avoid revealing its existence.",
      level: "intermediate",
    },
    {
      question: "Why do order items store a copy of the unit price and product name?",
      answer: "Orders are historical records. If the catalogue price or name changes, invoices, refunds and reports must still reflect what the customer agreed to pay. Joining to the live product table would silently rewrite history.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "order-transition",
      title: "Implement the order state machine",
      difficulty: "medium",
      language: "typescript",
      prompt: "Write `transition(order, event, actor)` where `order` is `{ status, customerId }`, `event` is one of `\"pay\" | \"cancel\" | \"ship\" | \"deliver\"` and `actor` is `{ kind: \"system\" }` or `{ kind: \"user\", id, role }` with role `CUSTOMER | STAFF | ADMIN`. Return the new status string, or throw an `Error` whose message is `\"409\"` for an event not allowed in the current state and `\"403\"` for an allowed event by a forbidden actor. Rules: PENDING-pay→PAID (system only); PENDING-cancel→CANCELLED (owner or ADMIN); PAID-ship→SHIPPED (STAFF or ADMIN); PAID-cancel→REFUNDED (owner or ADMIN); SHIPPED-deliver→DELIVERED (system, STAFF or ADMIN). DELIVERED, CANCELLED and REFUNDED are terminal. Do not mutate `order`.",
      requirements: ["Check the state (409) before the actor (403)", "Owner means `actor.id === order.customerId`", "Return the new status without mutating the input"],
      input: `transition({ status: "PAID", customerId: "u1" }, "ship", { kind: "user", id: "s1", role: "STAFF" })`,
      expectedOutput: `"SHIPPED"`,
      starter: `function transition(order, event, actor) {
  if (event === "pay") return "PAID";
  if (event === "ship") return "SHIPPED";
  return order.status;
}
`,
      hints: [
        "Build a table keyed by status, then by event, holding `{ to, allowed(actor, order) }`.",
        "Look up `table[order.status]?.[event]`; missing means 409.",
        "Helpers: `isStaff = a => a.kind === 'user' && (a.role === 'STAFF' || a.role === 'ADMIN')` and `isOwnerOrAdmin`.",
      ],
      tests: [
        { description: "staff ships a paid order", call: `transition({ status: "PAID", customerId: "u1" }, "ship", { kind: "user", id: "s1", role: "STAFF" })`, expected: "SHIPPED" },
        { description: "system pays a pending order", call: `transition({ status: "PENDING", customerId: "u1" }, "pay", { kind: "system" })`, expected: "PAID" },
        { description: "customer cannot pay directly", call: `(() => { try { return transition({ status: "PENDING", customerId: "u1" }, "pay", { kind: "user", id: "u1", role: "CUSTOMER" }); } catch (e) { return e.message; } })()`, expected: "403" },
        { description: "cannot ship a pending order", call: `(() => { try { return transition({ status: "PENDING", customerId: "u1" }, "ship", { kind: "user", id: "s1", role: "ADMIN" }); } catch (e) { return e.message; } })()`, expected: "409" },
        { description: "owner cancelling a paid order gets a refund", call: `transition({ status: "PAID", customerId: "u1" }, "cancel", { kind: "user", id: "u1", role: "CUSTOMER" })`, expected: "REFUNDED" },
        { description: "another customer cannot cancel", call: `(() => { try { return transition({ status: "PENDING", customerId: "u1" }, "cancel", { kind: "user", id: "u2", role: "CUSTOMER" }); } catch (e) { return e.message; } })()`, expected: "403", hidden: true },
        { description: "terminal states reject everything", call: `(() => { try { return transition({ status: "DELIVERED", customerId: "u1" }, "cancel", { kind: "user", id: "a", role: "ADMIN" }); } catch (e) { return e.message; } })()`, expected: "409", hidden: true },
        { description: "input is not mutated", call: `(() => { const o = { status: "SHIPPED", customerId: "u1" }; transition(o, "deliver", { kind: "system" }); return o.status; })()`, expected: "SHIPPED", hidden: true },
      ],
      solution: `function transition(order, event, actor) {
  const isUser = (a) => a.kind === "user";
  const isStaff = (a) => isUser(a) && (a.role === "STAFF" || a.role === "ADMIN");
  const isOwnerOrAdmin = (a, o) => isUser(a) && (a.role === "ADMIN" || a.id === o.customerId);
  const isSystem = (a) => a.kind === "system";

  const table = {
    PENDING: { pay: { to: "PAID", allowed: isSystem }, cancel: { to: "CANCELLED", allowed: isOwnerOrAdmin } },
    PAID: { ship: { to: "SHIPPED", allowed: isStaff }, cancel: { to: "REFUNDED", allowed: isOwnerOrAdmin } },
    SHIPPED: { deliver: { to: "DELIVERED", allowed: (a) => isSystem(a) || isStaff(a) } },
    DELIVERED: {}, CANCELLED: {}, REFUNDED: {},
  };

  const t = table[order.status]?.[event];
  if (!t) throw new Error("409");
  if (!t.allowed(actor, order)) throw new Error("403");
  return t.to;
}`,
      explanation: "A transition table keeps the rules declarative: adding a state or event is a one-line change, and the function stays the single gate for status changes. Checking state before actor gives clients the more useful error (an admin trying to ship an unpaid order learns it is unpaid, not that they lack permission).",
    },
    {
      kind: "self-check",
      id: "capstone-module-map",
      title: "Write the module map and an ADR",
      difficulty: "hard",
      language: "text",
      prompt: "Extend Orderly with **promotions** (percentage or fixed discount codes with usage limits) and **returns** (customers request a return within 30 days of delivery; staff approve; approval triggers a refund). Write: (1) the new modules and which existing modules they may import, (2) the new Prisma models with key constraints, (3) the new order/return state transitions, and (4) a short ADR explaining how discount usage limits stay correct under concurrent checkouts.",
      requirements: ["No import cycles", "Every new table has exactly one owning module", "Concurrency strategy for usage limits is explicit"],
      hints: [
        "Promotions are used by Orders during pricing, so Orders imports Promotions, not the other way round.",
        "A return is its own aggregate with its own states; approving it emits an event Payments reacts to.",
        "Usage limits: a conditional `UPDATE promotion SET used = used + 1 WHERE code = $1 AND used < max_uses` in the same transaction as order creation.",
      ],
      solution: `1) Modules
- PromotionsModule (owns Promotion, PromotionRedemption). Imports: PrismaModule. Exports PromotionsService.validateAndRedeem(tx, code, customerId, subtotal).
- ReturnsModule (owns ReturnRequest). Imports: OrdersModule (reads delivered order via OrdersService.findForActor). Emits outbox events "return.approved".
- OrdersModule now imports PromotionsModule. PaymentsModule handles "return.approved" -> refund. No module imports ReturnsModule except AppModule.

2) Prisma
model Promotion { id String @id @default(uuid()) code String @unique kind String /* PERCENT|FIXED */ value Int maxUses Int used Int @default(0) validUntil DateTime }
model PromotionRedemption { promotionId String orderId String @unique customerId String @@id([promotionId, customerId]) }   // one use per customer
model ReturnRequest { id String @id @default(uuid()) orderId String @unique status ReturnStatus @default(REQUESTED) reason String createdAt DateTime @default(now()) }
Order gets discountCents Int @default(0) and promotionId String?.

3) Transitions
Return: REQUESTED -approve(staff)-> APPROVED -refund(system)-> REFUNDED; REQUESTED -reject(staff)-> REJECTED.
Request allowed only if order.status = DELIVERED and now - deliveredAt <= 30 days and actor is owner.
Order: DELIVERED -returnRefunded(system)-> REFUNDED.

4) ADR-007: Promotion usage limits under concurrency
Context: two checkouts may redeem the last use simultaneously.
Decision: inside the order-placement transaction run
  UPDATE "Promotion" SET used = used + 1 WHERE code = $1 AND used < "maxUses" AND "validUntil" > now() RETURNING id;
Zero rows -> 409 PROMOTION_EXHAUSTED and the whole transaction rolls back. The composite primary key on PromotionRedemption prevents a customer redeeming twice.
Consequences: no application-level locks; the row lock is held only for the transaction; cancelled orders decrement used in their own transaction.`,
      checklist: [
        "The import graph has no cycles and Orders imports Promotions (not the reverse)",
        "Each new model is owned by exactly one module",
        "Usage-limit enforcement is a conditional update or row lock inside the order transaction, not a read-then-write in application code",
        "Return eligibility checks order status, delivery date and ownership",
        "Refunds are triggered by an event, not by ReturnsModule calling the payment provider directly",
      ],
      explanation: "This exercises the same design moves as the core capstone: capability modules, single ownership of data, state machines for lifecycles, and database-enforced invariants for anything that must hold under concurrency.",
    },
  ],

  quiz: [
    {
      id: "q-cap1-409-403",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An ADMIN calls `POST /orders/:id/ship` for an order that is still `PENDING`. Which response is most appropriate?",
      options: ["200 OK and ship anyway", "403 Forbidden", "409 Conflict", "404 Not Found"],
      answer: 2,
      optionNotes: ["Shipping before payment is exactly what the state machine prevents.", "Admins may ship; the problem is the state, not the actor.", null, "The admin can see the order, so hiding it makes no sense."],
      explanation: "The action conflicts with the current state of the resource. 409 tells the client to refresh state rather than request permissions.",
    },
    {
      id: "q-cap1-money",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `console.log(0.1 + 0.2 === 0.3, 10 + 20 === 30);` },
      options: ["true true", "false true", "false false", "true false"],
      answer: 1,
      explanation: "Floating-point addition of decimals is inexact; integer cents are exact. That is why Orderly stores `totalCents`.",
    },
    {
      id: "q-cap1-snapshot",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Order totals should be recalculated from the current product prices every time an order is displayed.",
      answer: false,
      explanation: "Orders are historical records. Prices are snapshotted on each item at placement time so later catalogue changes do not rewrite past orders.",
    },
    {
      id: "q-cap1-exports",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which choices help keep `OrdersModule`'s data consistent? (Select all that apply)",
      options: ["Export only `OrdersService`, not the repository", "Let PaymentsModule update the orders table directly for speed", "Route every status change through one state machine function", "Have PaymentsModule emit a `payment.succeeded` event that OrdersModule handles"],
      answers: [0, 2, 3],
      explanation: "Single ownership plus a single gate for status changes keeps rules in one place. Events let Payments inform Orders without an import cycle or bypassing its rules.",
    },
    {
      id: "q-cap1-text",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "In Prisma, which attribute on `Order` makes `(customerId, idempotencyKey)` unique so a retried checkout cannot create a second order? Answer with the attribute name including `@@`.",
      accepted: ["@@unique", "@@unique([customerId, idempotencyKey])"],
      explanation: "`@@unique([customerId, idempotencyKey])` creates a composite unique index; a retry hits P2002 and the service returns the existing order instead.",
    },
  ],

  recap: [
    "Orderly is a modular monolith: capability modules that own their tables and export narrow services.",
    "Non-functional requirements are measurable and mapped to the mechanism that enforces them.",
    "Order status changes only through a pure state machine: 409 for invalid state, 403 for wrong actor.",
    "Money is integer minor units; prices and names are snapshotted on order items.",
    "An outbox table and domain events connect modules without cycles and prepare for extraction.",
  ],

  flashcards: [
    { id: "fc-cap1-modmono", kind: "definition", front: "Modular monolith?", back: "One deployable composed of well-bounded modules that own their data and communicate through explicit APIs or events." },
    { id: "fc-cap1-cents", kind: "concept", front: "Why store money in cents?", back: "Integers are exact; binary floats cannot represent most decimal fractions, causing rounding drift." },
    { id: "fc-cap1-409", kind: "interview", front: "Invalid state transition: which HTTP status?", back: "409 Conflict (wrong actor: 403; not visible to actor: 404)." },
    { id: "fc-cap1-snapshot", kind: "concept", front: "Why snapshot unit price on order items?", back: "So catalogue changes never alter historical orders, invoices or refunds." },
    { id: "fc-cap1-direct", kind: "mistake", front: "Setting `status` directly in controllers and jobs?", back: "Rules drift and impossible transitions appear; use one state machine function." },
  ],

  references: [
    { label: "NestJS: Modules", url: "https://docs.nestjs.com/modules" },
    { label: "Prisma: Data model (relations, indexes)", url: "https://www.prisma.io/docs/orm/prisma-schema/data-model/models" },
    { label: "MDN: Intl.NumberFormat", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat" },
    { label: "RFC 9110: 409 Conflict", url: "https://www.rfc-editor.org/rfc/rfc9110#name-409-conflict" },
  ],
};

export default capstoneArchitectureDomain;
