import type { Lesson } from "@/types/content";

const softwareArchitectureBasics: Lesson = {
  slug: "software-architecture-basics",
  title: "Software Architecture Basics: Layers, Ports and Adapters, Monoliths and Services",
  level: "advanced",
  minutes: 50,
  summary: "What software architecture is, how separation of concerns, layers and the dependency rule keep a codebase changeable, and how to reason about modular monoliths, microservices, quality attributes and Conway's law.",
  objectives: [
    "Define software architecture as the set of decisions that are expensive to change",
    "Structure code into layers with clear responsibilities and dependencies pointing inward",
    "Apply ports and adapters (hexagonal architecture) to isolate business logic from frameworks and I/O",
    "Compare a modular monolith with microservices and choose based on real constraints",
    "Measure coupling and cohesion between modules and spot dependency-rule violations",
    "Reason about quality attributes, their trade-offs, and the effect of team structure (Conway's law)",
  ],
  keyConcepts: ["Architecture as hard-to-change decisions", "Separation of concerns", "Layered architecture", "Dependency rule", "Ports and adapters", "Modular monolith", "Microservices", "Coupling and cohesion", "Instability metric", "Quality attributes", "Conway's law"],

  what: `**Software architecture** is the high-level structure of a system: its major parts, their responsibilities, how they communicate, and the rules that govern their dependencies. A useful working definition (popularised by Martin Fowler and Ralph Johnson) is that architecture is *the set of decisions that are hard to change later*: the programming language, the database, how the code is split into modules or services, how data flows between them.

Architecture exists at every scale. Inside one application it is about **layers and modules** (where business rules live, who may import whom). Across a company it is about **deployable units** (one modular monolith or many microservices) and how they talk (function calls, HTTP, messages). This lesson covers the fundamentals; the System Design course goes deeper into distributed systems.`,

  why: `Code that "just works" today becomes expensive when every feature touches every file. Typical symptoms of missing architecture: business rules buried in HTTP handlers or SQL queries, a database change that breaks the UI, tests that need a running database for every case, and teams constantly blocking each other on the same files.

Good architecture keeps the **cost of change** low: you can swap a payment provider by writing one adapter, test pricing rules in milliseconds without a database, and let two teams ship independently. It also forces explicit trade-offs: a microservice split buys independent deployment at the price of network failures and distributed data. Making those trade-offs consciously (and writing them down in an ADR, see the Teamwork module) is the job of architecture.`,

  how: `Most maintainable architectures apply the same few ideas:

1. **Separation of concerns**: split the system by *reason to change*: presentation (HTTP, UI), application logic (use cases), domain logic (business rules), infrastructure (database, queues, external APIs).
2. **Direct the dependencies**: the stable, valuable core (domain and use cases) must not depend on volatile details (frameworks, databases). Details depend on the core: the **dependency rule**.
3. **Invert where needed**: when the core needs I/O (save an order, charge a card), it defines an interface (**port**) and the outer layer provides an implementation (**adapter**). This is the Dependency Inversion Principle (Module 3) applied at architectural scale.
4. **Draw module boundaries** around business capabilities (orders, billing, inventory) with small public APIs, high cohesion inside and low coupling between them.
5. **Choose deployment units** last: a well-modularised monolith can later extract a module into a service when there is a concrete reason (scaling, team autonomy, technology).`,

  subtopics: [
    {
      title: "What architecture is: decisions that are expensive to change",
      body: `Not every design decision is architectural. Renaming a variable is cheap; switching from PostgreSQL to a document database, or from one deployable to twenty services, is not. Architecture is about identifying those expensive decisions, making them deliberately, and **keeping as many options open as possible** for the rest.

Practical consequences:

- Prefer **reversible** decisions when you are unsure (a modular monolith is easier to split than microservices are to merge).
- Isolate decisions behind boundaries so they become cheaper to change (a repository interface makes the database choice less sticky).
- Record the important ones with their context and alternatives in **Architecture Decision Records** (covered in the Teamwork module).
- Architecture is driven by **quality attributes** (how fast, how available, how secure, how easy to change) more than by features: almost any architecture can implement a feature.`,
    },
    {
      title: "Separation of concerns and layered architecture",
      body: `A **layered architecture** groups code by technical responsibility, with each layer only calling the one below it:

| Layer | Responsibility | Examples |
|---|---|---|
| Presentation / interface | Translate between the outside world and use cases | HTTP controllers, CLI commands, React components, message consumers |
| Application (use cases) | Orchestrate a business operation: load, call domain, save, publish | \`registerUser\`, \`placeOrder\` |
| Domain | Business rules and invariants, no I/O | \`Order\`, \`calculateTax\`, \`canCancel()\` |
| Infrastructure | Talk to databases, queues, external APIs | \`PostgresOrderRepository\`, \`StripePaymentGateway\` |

Benefits: each layer can be understood and tested in isolation, and a controller never contains SQL. The classic pitfall is the *anaemic* pass-through layer that only forwards calls, and the "layers all the way down" codebase where one feature requires editing six folders. For larger systems, organise **by feature first** (\`orders/\`, \`billing/\`) and use layers inside each feature.`,
    },
    {
      title: "Ports and adapters (hexagonal) and the dependency rule",
      body: `Alistair Cockburn's **hexagonal architecture** (2005), also called **ports and adapters**, puts the application core in the centre and everything else outside:

- A **port** is an interface owned by the core, expressed in domain language: \`OrderStore.save(order)\`, \`PaymentGateway.charge(customerId, cents)\`.
- An **adapter** implements a port for a specific technology: \`PostgresOrderStore\`, \`StripePaymentGateway\`, \`InMemoryOrderStore\` for tests.
- **Driving** (primary) adapters call into the core: HTTP controllers, CLI, tests. **Driven** (secondary) adapters are called by the core: databases, email, payment.

Robert C. Martin's **Clean Architecture** and Jeffrey Palermo's **Onion Architecture** express the same idea as concentric circles with one rule: **source-code dependencies point only inward**. The domain never imports Express, an ORM or an HTTP client. The payoff: the core is testable with fast in-memory adapters, and frameworks become replaceable details.

In JavaScript, "interfaces" are implicit: a port is the set of methods the core expects. In TypeScript you write it as an \`interface\`; NestJS expresses the same idea with providers and injection tokens.`,
      code: {
        language: "typescript",
        code: `// core/ports.ts (owned by the core, no imports from infrastructure)
export interface OrderStore {
  save(order: Order): Promise<void>;
  findById(id: string): Promise<Order | null>;
}

// infrastructure/postgres-order-store.ts (depends on the core, not vice versa)
import type { OrderStore } from "../core/ports";
export class PostgresOrderStore implements OrderStore {
  constructor(private readonly pool: Pool) {}
  async save(order: Order) {
    await this.pool.query("INSERT INTO orders (id, total_cents) VALUES ($1, $2)", [order.id, order.totalCents]);
  }
  async findById(id: string) { /* SELECT ... */ return null; }
}

// main.ts (composition root: the only place that knows every concrete class)
const orderService = new OrderService(new PostgresOrderStore(pool), new StripeGateway(apiKey));`,
      },
    },
    {
      title: "Coupling and cohesion between modules",
      body: `**Cohesion** is how strongly the things inside a module belong together (everything in \`billing/\` changes for billing reasons). **Coupling** is how much modules depend on each other. Aim for high cohesion and low, explicit coupling.

Forms of coupling, from loosest to tightest: data passed through a small public API → shared events → shared library code → shared database tables → reaching into another module's internals. Shared database tables are a particularly sticky form: two modules that write the same table cannot change its schema independently.

Robert C. Martin's **instability** metric makes coupling measurable: for a module, *Ce* (efferent) is the number of modules it depends on and *Ca* (afferent) the number that depend on it; **I = Ce / (Ca + Ce)**, from 0 (stable: many dependants, few dependencies) to 1 (unstable: free to change). The *Stable Dependencies Principle* says dependencies should point toward more stable modules, which is the dependency rule again, expressed as a number. Tools such as dependency-cruiser or ESLint's \`import/no-restricted-paths\` (and Nx module boundaries) enforce these rules in CI.`,
    },
    {
      title: "Modular monolith vs microservices",
      body: `| | Modular monolith | Microservices |
|---|---|---|
| Deployment | One deployable unit | Many independently deployable services |
| Communication | In-process function calls (fast, reliable) | Network calls / messages (latency, partial failure) |
| Data | One database, module-owned schemas | Database per service; no cross-service joins or transactions |
| Consistency | ACID transactions across modules | Eventual consistency, sagas, outbox pattern |
| Team scaling | Good up to several teams with clear module ownership | Teams deploy independently, at a high operational cost |
| Operations | One pipeline, one set of dashboards | Service discovery, distributed tracing, many pipelines |
| Refactoring boundaries | Cheap (move code) | Expensive (change APIs, migrate data) |

Microservices solve **organisational** scaling problems (many teams needing independent deployment) and some **technical** ones (very different scaling or runtime needs per component). They do not make code cleaner by themselves: a badly modularised monolith becomes a *distributed monolith*, with all the coupling plus network failures. Martin Fowler's "MonolithFirst" advice: start with a well-structured monolith, and extract services when a boundary has proven stable and there is a concrete reason. The System Design course covers the distributed patterns.`,
    },
    {
      title: "Quality attributes and trade-offs",
      body: `**Quality attributes** (non-functional requirements, "-ilities") drive architecture: performance (latency, throughput), scalability, availability, reliability, security, maintainability, testability, observability, cost. Make them concrete and measurable, e.g. "p99 checkout latency below 300 ms at 200 requests/s", "99.9% monthly availability", "a new payment provider can be added in one sprint".

They conflict, so every architecture is a trade-off:

- **Caching** improves latency but adds staleness and invalidation complexity.
- **Microservices** improve team autonomy and independent scaling but hurt simplicity, debuggability and consistency.
- **Encryption and authorization checks** improve security at a small performance cost.
- **Abstraction layers** improve changeability but add indirection.

There is no "best" architecture, only one that fits the current priorities. Write those priorities down, because they change as the product grows.`,
    },
    {
      title: "Conway's law",
      body: `Melvin Conway (1968): *"Organizations which design systems are constrained to produce designs which are copies of the communication structures of these organizations."* If three teams build a compiler, you get a three-pass compiler.

Implications in practice:

- Module and service boundaries tend to follow team boundaries. If two teams must coordinate on every change to one service, the boundary is in the wrong place (or the team structure is).
- The **inverse Conway manoeuvre** shapes teams around the architecture you want: e.g. a stream-aligned team per business capability that owns its module end to end (the *Team Topologies* model).
- A single small team rarely benefits from many services: the coordination costs that microservices remove do not exist yet, while the operational costs do.`,
    },
  ],

  syntax: {
    body: "A typical feature-first folder structure with layers and ports inside each module, and a single composition root.",
    code: {
      language: "text",
      code: `src/
  orders/                      <- module (business capability), public API in index.js
    index.js                   <- exports only what other modules may use
    domain/order.js            <- entities, invariants, pure rules (no I/O)
    application/place-order.js <- use case, depends on ports
    ports.js                   <- OrderStore, PaymentGateway (interfaces / JSDoc types)
    adapters/
      http-controller.js       <- driving adapter (Express route)
      postgres-order-store.js  <- driven adapter
  billing/
  inventory/
  shared/                      <- small, stable utilities only
  main.js                      <- composition root: wires adapters into use cases

Rules (enforced by a dependency checker in CI):
  domain      -> (nothing outside domain)
  application -> domain, ports
  adapters    -> application, domain, ports, frameworks
  other modules -> orders/index.js only`,
    },
  },

  examples: [
    {
      id: "layered-registration",
      title: "Layers: controller → service → repository",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Infrastructure: data access only
function createUserRepository() {
  const rows = new Map();
  let nextId = 1;
  return {
    findByEmail: (email) => [...rows.values()].find((u) => u.email === email) ?? null,
    insert(user) {
      const saved = { id: nextId++, ...user };
      rows.set(saved.id, saved);
      return saved;
    },
  };
}

// Application/domain: business rules, no HTTP, no SQL
function createUserService(repo) {
  return {
    register(email, name) {
      const normalized = email.trim().toLowerCase();
      if (repo.findByEmail(normalized)) return { ok: false, error: "email_taken" };
      return { ok: true, value: repo.insert({ email: normalized, name }) };
    },
  };
}

// Presentation: translate HTTP <-> use case
function createUserController(service) {
  return {
    post(req) {
      const result = service.register(req.body.email, req.body.name);
      return result.ok
        ? { status: 201, body: result.value }
        : { status: 409, body: { error: result.error } };
    },
  };
}

const controller = createUserController(createUserService(createUserRepository()));
console.log(controller.post({ body: { email: "Ada@x.io", name: "Ada" } }));
console.log(controller.post({ body: { email: "ada@x.io ", name: "Ada L" } }));`,
      expectedOutput: `{ status: 201, body: { id: 1, email: 'ada@x.io', name: 'Ada' } }
{ status: 409, body: { error: 'email_taken' } }`,
      explanation: "Each layer has one reason to change: HTTP status codes live only in the controller, the uniqueness rule only in the service, storage only in the repository. Because the service receives its repository as a parameter, it can be tested with an in-memory repository while production wires a PostgreSQL one. The last line wires everything together: that is the composition root.",
    },
    {
      id: "ports-and-adapters",
      title: "Ports and adapters: swap infrastructure without touching the core",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Core: depends only on ports (orderStore, paymentGateway, clock)
function createOrderService({ orderStore, paymentGateway, clock }) {
  return {
    async placeOrder(customerId, items) {
      const totalCents = items.reduce((sum, i) => sum + i.priceCents * i.qty, 0);
      if (totalCents <= 0) return { ok: false, error: "empty_order" };
      const payment = await paymentGateway.charge(customerId, totalCents);
      if (!payment.approved) return { ok: false, error: "payment_declined" };
      const order = { id: "ord-" + (orderStore.count() + 1), customerId, totalCents, placedAt: clock() };
      await orderStore.save(order);
      return { ok: true, value: order };
    },
  };
}

// Adapters (in production: PostgresOrderStore, StripeGateway, () => new Date().toISOString())
function inMemoryOrderStore() {
  const orders = [];
  return { save: async (o) => { orders.push(o); }, count: () => orders.length, all: () => orders };
}
const alwaysApprove = { charge: async () => ({ approved: true }) };
const declineOver = (limit) => ({ charge: async (_customer, cents) => ({ approved: cents <= limit }) });
const fixedClock = () => "2026-03-01T10:00:00Z";

const store = inMemoryOrderStore();
const service = createOrderService({ orderStore: store, paymentGateway: alwaysApprove, clock: fixedClock });
console.log(await service.placeOrder("c1", [{ priceCents: 1500, qty: 2 }]));

const strict = createOrderService({ orderStore: store, paymentGateway: declineOver(1000), clock: fixedClock });
console.log(await strict.placeOrder("c2", [{ priceCents: 1500, qty: 1 }]));
console.log(store.all().length);`,
      expectedOutput: `{ ok: true, value: { id: 'ord-1', customerId: 'c1', totalCents: 3000, placedAt: '2026-03-01T10:00:00Z' } }
{ ok: false, error: 'payment_declined' }
1`,
      explanation: "The order service never imports a database driver, an HTTP client or `Date`: everything it needs arrives as a port. Swapping `alwaysApprove` for `declineOver(1000)` changes behaviour without editing the core, which is exactly how you test edge cases (declines, timeouts) quickly and how you migrate providers later. Even time is a port, which makes `placedAt` deterministic in tests.",
    },
    {
      id: "dependency-rule-check",
      title: "Detecting dependency-rule violations and measuring instability",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Module -> modules it imports. Layer = first path segment.
const deps = {
  "domain/order": [],
  "domain/pricing": ["domain/order"],
  "application/placeOrder": ["domain/order", "domain/pricing"],
  "adapters/http": ["application/placeOrder"],
  "adapters/postgres": ["domain/order"],
  "domain/invoice": ["adapters/postgres"], // the core reaching outward
};
const rank = { domain: 0, application: 1, adapters: 2 }; // 0 = innermost
const layerOf = (mod) => mod.split("/")[0];

function violations(graph) {
  const found = [];
  for (const [from, targets] of Object.entries(graph)) {
    for (const to of targets) {
      if (rank[layerOf(to)] > rank[layerOf(from)]) found.push(from + " -> " + to);
    }
  }
  return found;
}

// I = Ce / (Ca + Ce): 0 = stable (depended upon), 1 = unstable (free to change)
function instability(graph) {
  const result = {};
  for (const mod of Object.keys(graph)) {
    const ce = graph[mod].length;
    const ca = Object.values(graph).filter((targets) => targets.includes(mod)).length;
    result[mod] = ce + ca === 0 ? 0 : Math.round((ce / (ce + ca)) * 100) / 100;
  }
  return result;
}

console.log(violations(deps));
console.log(instability(deps));`,
      expectedOutput: `[ 'domain/invoice -> adapters/postgres' ]
{ 'domain/order': 0, 'domain/pricing': 0.5, 'application/placeOrder': 0.67, 'adapters/http': 1, 'adapters/postgres': 0.5, 'domain/invoice': 1 }`,
      explanation: "This is a miniature version of what dependency-cruiser or Nx boundary rules do in CI. The only violation is a domain module importing an adapter: fix it by having `domain/invoice` depend on a port that `adapters/postgres` implements. The instability numbers confirm the healthy shape: `domain/order` (I = 0) is depended upon by many and depends on nothing, while adapters (I = 1) sit at the unstable edge where change is cheap.",
    },
    {
      id: "modular-monolith",
      title: "Real-world: a modular monolith with public APIs and in-process events",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function createEventBus() {
  const handlers = new Map();
  return {
    subscribe(type, fn) { handlers.set(type, [...(handlers.get(type) ?? []), fn]); },
    publish(event) { for (const fn of handlers.get(event.type) ?? []) fn(event); },
  };
}

// Inventory module: private state, a tiny public API, reacts to events
function createInventoryModule(bus) {
  const stock = new Map([["sku-1", 5], ["sku-2", 0]]);
  bus.subscribe("OrderPlaced", (e) => stock.set(e.sku, stock.get(e.sku) - e.qty));
  return { available: (sku) => stock.get(sku) ?? 0 };
}

// Orders module: uses inventory's public API only, announces what happened
function createOrdersModule(bus, inventory) {
  const orders = [];
  return {
    place(sku, qty) {
      if (inventory.available(sku) < qty) return "rejected: insufficient stock";
      orders.push({ sku, qty });
      bus.publish({ type: "OrderPlaced", sku, qty });
      return "accepted";
    },
  };
}

const bus = createEventBus();
const inventory = createInventoryModule(bus);
const orders = createOrdersModule(bus, inventory);

console.log(orders.place("sku-1", 2), inventory.available("sku-1"));
console.log(orders.place("sku-2", 1), inventory.available("sku-2"));
console.log(orders.place("sku-1", 4), inventory.available("sku-1"));`,
      expectedOutput: `accepted 3
rejected: insufficient stock 0
rejected: insufficient stock 3`,
      explanation: "The orders module cannot touch the inventory `Map` directly; it uses `available()` and publishes an `OrderPlaced` event that inventory handles. Because modules interact only through a public API and events, extracting inventory into a separate service later means replacing the in-process bus with a message broker and the function call with an HTTP/gRPC call. Note what you would lose: today the check and the update happen in one process, with no network failure between them.",
    },
  ],

  internals: `### What actually enforces an architecture

- **Nothing in JavaScript itself** stops \`domain/\` from importing \`pg\`. Boundaries hold only if they are enforced: ES module \`exports\` maps in \`package.json\` (only listed entry points are importable), workspace packages in a monorepo, ESLint rules such as \`import/no-restricted-paths\` or \`no-restricted-imports\`, dependency-cruiser or Nx \`enforce-module-boundaries\` running in CI.
- **Dependency inversion at runtime**: the core calls a method on an object it received; JavaScript resolves the method dynamically (prototype lookup), so any adapter with matching method names works. TypeScript interfaces make the contract explicit at compile time and are erased in the output.
- The **composition root** (\`main.js\`, NestJS's module system, or a DI container) is where concrete adapters are constructed and injected. Keeping it in one place means only one file knows about every technology choice.
- **Monolith vs microservices at runtime**: an in-process call costs nanoseconds and cannot partially fail; a network call costs milliseconds and can time out after the remote side already did the work. That single difference is why distributed systems need idempotency, retries, timeouts, circuit breakers, and patterns such as the transactional outbox and sagas (System Design course).
- **Architectural drift** happens gradually: each shortcut import looks harmless. Measuring dependencies continuously (as in the advanced example) makes drift visible before it hardens.`,

  mistakes: [
    {
      title: "Business rules in controllers or SQL",
      explanation: "When pricing or validation logic lives in an Express handler, it cannot be reused by a queue consumer or tested without HTTP. Move it to the domain/application layer and keep controllers thin.",
      wrong: { language: "javascript", code: `app.post("/orders", async (req, res) => {\n  const total = req.body.items.reduce((s, i) => s + i.price * i.qty, 0);\n  const discounted = req.user.isVip ? total * 0.9 : total; // business rule in HTTP layer\n  await db.query("INSERT INTO orders (total) VALUES ($1)", [discounted]);\n  res.status(201).end();\n});` },
      right: { language: "javascript", code: `app.post("/orders", async (req, res) => {\n  const result = await placeOrder.execute({ userId: req.user.id, items: req.body.items });\n  res.status(result.ok ? 201 : 422).json(result.ok ? result.value : { error: result.error });\n});` },
    },
    {
      title: "Starting with microservices",
      explanation: "Splitting a new product into many services before the domain boundaries are understood creates a distributed monolith: services that must be deployed together, chatty network calls, and no transactions. Start with a modular monolith and extract services when there is a concrete need.",
    },
    {
      title: "The core importing infrastructure",
      explanation: "A domain module that imports the ORM or an HTTP client couples business rules to a technology and makes unit tests slow. Define a port in the core and implement it in an adapter.",
      wrong: { language: "javascript", code: `// domain/invoice.js\nimport { pool } from "../infrastructure/db.js";\nexport async function issueInvoice(order) { await pool.query("INSERT ..."); }` },
      right: { language: "javascript", code: `// domain/invoice.js\nexport function createInvoiceIssuer({ invoiceStore }) {\n  return { issue: (order) => invoiceStore.save(toInvoice(order)) };\n}` },
    },
    {
      title: "Sharing database tables between modules or services",
      explanation: "If two modules read and write the same table, neither can change its schema without coordinating. Give each module ownership of its data and expose it through an API or events.",
    },
  ],

  bestPractices: [
    "Organise code by business capability first, then by layer inside each module.",
    "Keep dependencies pointing inward: domain and use cases never import frameworks, ORMs or HTTP clients.",
    "Define ports in the core and implement them as adapters; wire everything in a single composition root.",
    "Give each module a small public API and its own data; communicate through that API or events.",
    "Enforce boundaries automatically in CI (dependency-cruiser, ESLint restricted paths, Nx boundaries).",
    "Start with a modular monolith; extract a service only for a concrete reason such as independent scaling or team autonomy.",
    "Make quality attributes measurable and record significant decisions and trade-offs in ADRs.",
  ],

  interview: [
    {
      question: "What is hexagonal architecture (ports and adapters), and what problem does it solve?",
      answer: "The application core (domain and use cases) sits in the centre and defines ports, interfaces in its own language for everything it needs from or offers to the outside world. Adapters implement those ports for concrete technologies (HTTP controllers, PostgreSQL repositories, payment SDKs). Dependencies point inward, so the core is independent of frameworks and infrastructure: it can be tested with in-memory adapters and technologies can be swapped by writing new adapters.",
      level: "intermediate",
    },
    {
      question: "When would you choose microservices over a monolith?",
      answer: "When there is a concrete need that outweighs the costs: many teams that must deploy independently, components with very different scaling or availability requirements, or a need for different technology stacks. The costs are network latency and partial failure, eventual consistency instead of transactions, and much more operational work (deployment, tracing, monitoring). For most new products and small teams a well-modularised monolith is the better start; modules with stable boundaries can be extracted later.",
      level: "advanced",
    },
    {
      question: "Explain Conway's law and how it affects architecture decisions.",
      answer: "Systems tend to mirror the communication structure of the organisation that builds them. Service and module boundaries end up following team boundaries; if they do not, every change needs cross-team coordination. Architects therefore design team structure and system structure together, sometimes deliberately reorganising teams around desired boundaries (the inverse Conway manoeuvre).",
      level: "intermediate",
    },
    {
      question: "What is the difference between coupling and cohesion?",
      answer: "Cohesion measures how closely related the responsibilities inside one module are; coupling measures how much modules depend on each other. High cohesion and low coupling mean a change usually stays inside one module. Coupling can be reduced with small public APIs, events instead of direct calls, and module-owned data; it can be measured with metrics like instability (Ce / (Ca + Ce)).",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "layer-violations",
      title: "Find dependency-rule violations",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`findViolations(deps, layers)\`.

- \`deps\` maps a module path to the modules it imports, e.g. \`{ "domain/order": [], "adapters/db": ["domain/order"] }\`. A module's layer is the part before the first \`/\`.
- \`layers\` lists layer names from **innermost to outermost**, e.g. \`["domain", "application", "adapters"]\`.
- A dependency is a violation when the imported module's layer is **further out** than the importing module's layer.
- Return the violations as strings \`"from -> to"\`, **sorted alphabetically**.`,
      requirements: ["Derive the layer from the path", "Inner layers must not import outer layers", "Same-layer and inward imports are allowed", "Return a sorted array"],
      input: `findViolations({ "domain/a": ["adapters/db"], "adapters/db": ["domain/a"] }, ["domain", "application", "adapters"])`,
      expectedOutput: `["domain/a -> adapters/db"]`,
      starter: `function findViolations(deps, layers) {
  return [];
}
`,
      hints: [
        "Turn the layers array into a rank lookup: `layers.indexOf(name)` gives 0 for the innermost.",
        "Loop over `Object.entries(deps)` and every target; compare `rank(to) > rank(from)`.",
        "Collect strings and call `.sort()` at the end.",
      ],
      tests: [
        { description: "single violation", call: `findViolations({ "domain/a": ["adapters/db"], "adapters/db": ["domain/a"] }, ["domain", "application", "adapters"])`, expected: ["domain/a -> adapters/db"] },
        { description: "clean graph", call: `findViolations({ "domain/a": [], "application/b": ["domain/a"], "adapters/c": ["application/b", "domain/a"] }, ["domain", "application", "adapters"])`, expected: [] },
        { description: "several violations sorted", call: `findViolations({ "domain/z": ["application/u"], "application/u": ["adapters/http"], "domain/b": ["adapters/db"] }, ["domain", "application", "adapters"])`, expected: ["application/u -> adapters/http", "domain/b -> adapters/db", "domain/z -> application/u"] },
        { description: "same-layer imports allowed", call: `findViolations({ "domain/a": ["domain/b"], "domain/b": [] }, ["domain", "adapters"])`, expected: [], hidden: true },
      ],
      solution: `function findViolations(deps, layers) {
  const rank = (mod) => layers.indexOf(mod.split("/")[0]);
  const found = [];
  for (const [from, targets] of Object.entries(deps)) {
    for (const to of targets) {
      if (rank(to) > rank(from)) found.push(from + " -> " + to);
    }
  }
  return found.sort();
}`,
      explanation: "The dependency rule becomes a simple comparison once each layer has a rank: imports may point to the same rank or lower (inward), never higher. Real tools work the same way on the import graph they extract from source files, and run in CI so a violating pull request fails before it is merged.",
    },
    {
      kind: "code",
      id: "instability-metric",
      title: "Compute module instability",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`instability(deps)\` that returns an object mapping every module in \`deps\` to its instability **I = Ce / (Ca + Ce)**, rounded to two decimals (\`Math.round(x * 100) / 100\`).

- **Ce** (efferent): number of modules this module imports.
- **Ca** (afferent): number of modules that import this module.
- A module with no dependencies in either direction has instability \`0\`.`,
      requirements: ["Compute Ce and Ca for each key of deps", "Round to two decimals", "Handle isolated modules"],
      input: `instability({ a: ["b"], b: [], c: ["b"] })`,
      expectedOutput: "{ a: 1, b: 0, c: 1 }",
      starter: `function instability(deps) {
  const result = {};
  for (const mod of Object.keys(deps)) result[mod] = 0;
  return result;
}
`,
      hints: [
        "Ce is simply `deps[mod].length`.",
        "Ca counts how many arrays in `Object.values(deps)` include `mod`.",
        "Guard against dividing by zero when `Ca + Ce === 0`.",
      ],
      tests: [
        { description: "simple star", call: `instability({ a: ["b"], b: [], c: ["b"] })`, expected: { a: 1, b: 0, c: 1 } },
        { description: "chain", call: `instability({ ui: ["app"], app: ["core"], core: [] })`, expected: { ui: 1, app: 0.5, core: 0 } },
        { description: "rounding", call: `instability({ x: ["y", "z"], y: [], z: [], w: ["x"] })`, expected: { x: 0.67, y: 0, z: 0, w: 1 } },
        { description: "isolated module", call: `instability({ lonely: [] })`, expected: { lonely: 0 }, hidden: true },
      ],
      solution: `function instability(deps) {
  const result = {};
  for (const mod of Object.keys(deps)) {
    const ce = deps[mod].length;
    const ca = Object.values(deps).filter((targets) => targets.includes(mod)).length;
    result[mod] = ce + ca === 0 ? 0 : Math.round((ce / (ce + ca)) * 100) / 100;
  }
  return result;
}`,
      explanation: "Stable modules (I near 0) have many dependants, so changing them is risky and they should contain stable abstractions such as domain types and ports. Unstable modules (I near 1) depend on others but nothing depends on them, so they are cheap to change: controllers, adapters, scripts. Healthy dependency graphs flow from unstable to stable.",
    },
    {
      kind: "self-check",
      id: "architecture-decision",
      title: "Choose an architecture for a growing product",
      difficulty: "hard",
      language: "text",
      prompt: `A startup with 6 engineers (one team) is building a B2B invoicing product: customers, invoices, payments, PDF generation and email reminders. PDF generation is CPU-heavy and spiky at month end. They plan to grow to three teams within 18 months.

Propose an architecture: deployment units, module boundaries, how modules communicate, how data is owned, and what you would extract first and why. List the quality attributes you are optimising for and the trade-offs you accept.`,
      requirements: ["Name deployment units and modules", "Explain data ownership and communication", "Justify any service extraction with a concrete driver", "State quality attributes and trade-offs"],
      hints: [
        "With one team, what problem would microservices solve today?",
        "Which component has very different scaling needs from the rest?",
      ],
      checklist: [
        "Recommends a modular monolith as the main deployable for a single team",
        "Defines modules by business capability (customers, invoicing, payments, notifications, documents) with public APIs",
        "Each module owns its tables; no cross-module writes to the same tables",
        "Uses in-process events or a job queue for reminders and PDF generation rather than direct coupling",
        "Justifies extracting PDF generation into a separately scaled worker because of CPU-heavy, spiky load",
        "States quality attributes (e.g. changeability, cost, month-end throughput) and the trade-offs accepted",
        "Mentions enforcing boundaries in CI and recording the decision in an ADR",
      ],
      solution: `Deployment units:
1. "app" - a modular monolith (Node.js 24 + PostgreSQL 17) containing all business modules.
2. "pdf-worker" - a separate process consuming a job queue, scaled independently.

Modules (feature folders, each with index.js as its public API):
- customers, invoicing, payments, notifications, documents
- each owns its tables (customers.*, invoicing.* schemas); others read via the public API or events
- in-process event bus: InvoiceIssued -> notifications schedules reminders, documents enqueues a PDF job

Why not microservices now: one team, no independent-deployment pain yet; microservices would add network failures,
distributed data and operational cost with no organisational benefit.

First extraction: PDF generation. Concrete driver: CPU-heavy, spiky at month end; in the monolith it would starve
request handling. As a queue-driven worker it scales horizontally and failures are retried without affecting the API.

Next candidates (when the second and third teams arrive): payments (compliance, provider integrations) if a team
owns it end to end and its API has been stable for months.

Quality attributes: changeability and delivery speed (single deployable, simple ops), cost, month-end throughput
for PDFs, data consistency for invoices/payments (ACID inside one database).
Trade-offs accepted: one deployable means coordinated releases; worker adds a queue to operate.
Enforcement: dependency-cruiser rules in CI; decision recorded in ADR-0001.`,
      explanation: "A good answer is driven by constraints, not fashion: one team gains little from service independence, while one component (PDF generation) has a genuinely different scaling profile that justifies isolation. Clear module boundaries and data ownership keep the option to extract more services when the organisation grows, in line with Conway's law.",
    },
  ],

  quiz: [
    {
      id: "q-dependency-rule",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In Clean/Hexagonal architecture, which way should source-code dependencies point?",
      options: ["Outward, from the domain to the database", "Inward, from adapters and frameworks toward the domain", "Both ways, as long as there are interfaces", "Dependencies do not matter if there are tests"],
      answer: 1,
      explanation: "The dependency rule: details (frameworks, databases, UI) depend on the core; the core depends on nothing outside itself and defines ports for what it needs.",
    },
    {
      id: "q-port-adapter",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your `OrderService` imports the Stripe SDK directly. You need to support a second payment provider and test declines quickly. What is the architectural fix?",
      options: ["Add an `if (provider === \"stripe\")` branch inside OrderService", "Define a `PaymentGateway` port in the core and write a Stripe adapter, a new-provider adapter and a fake for tests", "Move OrderService into the Stripe adapter", "Call Stripe from the HTTP controller instead"],
      answer: 1,
      optionNotes: ["This couples the core to every provider and grows with each new one.", null, "That puts business logic inside infrastructure.", "That moves the business operation into the presentation layer."],
      explanation: "A port owned by the core inverts the dependency: adapters implement it, the composition root chooses one, and tests use a fake.",
    },
    {
      id: "q-microservices-multi",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are real costs of moving from a modular monolith to microservices? (Select all that apply)",
      options: ["Network latency and partial failures between components", "Loss of ACID transactions across components", "More pipelines, dashboards and tracing to operate", "Code automatically becomes less coupled", "Independent deployment of components"],
      answers: [0, 1, 2],
      explanation: "Independent deployment is the main benefit, not a cost. Services do not reduce coupling by themselves: badly drawn boundaries become a distributed monolith.",
    },
    {
      id: "q-instability-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Module `pricing` imports 1 module and is imported by 3 modules. What is its instability I = Ce / (Ca + Ce)?",
      options: ["0.25", "0.75", "0.33", "3"],
      answer: 0,
      explanation: "Ce = 1, Ca = 3, so I = 1 / 4 = 0.25: a fairly stable module that many others depend on.",
    },
    {
      id: "q-conway",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The observation that systems mirror the communication structure of the organisation that builds them is called ______ law.",
      accepted: ["Conway's", "Conway", "Conways", "Conway's law"],
      explanation: "Melvin Conway, 1968. It is why team boundaries and module/service boundaries should be designed together.",
    },
    {
      id: "q-architecture-definition",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A useful definition of architecture is \"the decisions that are expensive to change later\".",
      answer: true,
      explanation: "Choices like the database, module boundaries or deployment units are costly to reverse, so they deserve deliberate analysis and documentation.",
    },
  ],

  recap: [
    "Architecture is the set of hard-to-change decisions, driven mainly by quality attributes and their trade-offs.",
    "Separate concerns into presentation, application, domain and infrastructure; organise by feature first.",
    "Dependencies point inward: the core defines ports, adapters implement them, a composition root wires them.",
    "High cohesion and low coupling keep changes local; measure and enforce boundaries in CI.",
    "Start with a modular monolith; extract services for concrete reasons, remembering Conway's law.",
  ],

  flashcards: [
    { id: "fc-port", kind: "definition", front: "Port (hexagonal architecture)", back: "An interface owned by the application core, in domain language, describing what the core needs from (or offers to) the outside world." },
    { id: "fc-adapter", kind: "definition", front: "Adapter", back: "A technology-specific implementation of a port, e.g. a PostgreSQL repository, a Stripe gateway, an HTTP controller, or an in-memory fake for tests." },
    { id: "fc-instability", kind: "concept", front: "Instability metric", back: "I = Ce / (Ca + Ce). 0 = stable (many dependants), 1 = unstable (free to change). Dependencies should point toward stability." },
    { id: "fc-distributed-monolith", kind: "mistake", front: "Distributed monolith", back: "Microservices that must be deployed together and call each other constantly: all the coupling of a monolith plus network failures." },
    { id: "fc-conway", kind: "interview", front: "Conway's law", back: "Organisations produce designs that copy their communication structures; align team and system boundaries." },
  ],

  references: [
    { label: "Alistair Cockburn: Hexagonal architecture", url: "https://alistair.cockburn.us/hexagonal-architecture/" },
    { label: "Martin Fowler: Software Architecture Guide", url: "https://martinfowler.com/architecture/" },
    { label: "Martin Fowler: MonolithFirst", url: "https://martinfowler.com/bliki/MonolithFirst.html" },
    { label: "Martin Fowler: Microservices", url: "https://martinfowler.com/articles/microservices.html" },
    { label: "Martin Fowler: Conway's Law", url: "https://martinfowler.com/bliki/ConwaysLaw.html" },
    { label: "Robert C. Martin: The Clean Architecture", url: "https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html" },
  ],
};

export default softwareArchitectureBasics;
