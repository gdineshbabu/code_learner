import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Monoliths vs microservices                                       */
/* -------------------------------------------------------------------------- */

const monolithsVsMicroservices: Lesson = {
  slug: "monoliths-vs-microservices",
  title: "Monoliths, Modular Monoliths and Microservices",
  level: "intermediate",
  minutes: 45,
  summary: "Compare monoliths, modular monoliths and microservices; learn bounded contexts, database-per-service, service discovery and when (and how) to split a system with the strangler fig pattern.",
  objectives: [
    "Describe monolith, modular monolith and microservice architectures and their trade-offs",
    "Draw service boundaries around bounded contexts and give each service its own data",
    "Choose between synchronous and asynchronous communication between services",
    "Recognise the distributed-monolith anti-pattern and its symptoms",
    "Plan an incremental migration with the strangler fig pattern",
  ],
  keyConcepts: ["Monolith", "Modular monolith", "Microservice", "Bounded context", "Database per service", "Service discovery", "Distributed monolith", "Conway's law", "Strangler fig", "Independent deployability"],

  what: `A **monolith** is a single deployable unit: one codebase, one build, one process type (often scaled to many identical instances), usually one database. All features call each other with in-process function calls.

A **modular monolith** is still one deployable, but its code is split into modules with explicit public interfaces and private internals (\`billing\` cannot reach into \`orders\`' tables or classes). It keeps the operational simplicity of a monolith while preparing clean seams.

**Microservices** split the system into independently deployable services, each owning one business capability and **its own data**, communicating over the network (HTTP/gRPC calls or messages). Each service can be built, deployed, scaled and failed independently, typically by one team.

The defining property of microservices is **independent deployability**, not small size: if you must deploy five services together, you have a distributed monolith, not microservices.`,

  why: `Architecture style is mostly a response to **organisational** and **scaling** pressure, not technology fashion.

- With 5 engineers, a monolith is fastest: one repo, one deploy, refactors across features in one commit, transactions across tables, simple debugging.
- With 200 engineers in one codebase, deploys queue up, test suites take an hour, one team's bug takes down everyone, and every change needs cross-team coordination.
- Different parts of a system have different needs: the search service wants lots of memory and replicas; the billing service wants strict correctness and rare changes; the image pipeline wants GPUs.

Microservices let teams move independently and scale parts separately, but they turn function calls into network calls (latency, partial failure), local transactions into sagas, and one deployment into many. Choosing well means knowing what you gain and what you pay.`,

  how: `**Finding boundaries.** Use domain-driven design's **bounded contexts**: areas of the business with their own language and rules (Catalog, Ordering, Payments, Shipping). The word "product" means different things in Catalog (description, images) and Shipping (weight, dimensions); each context models only what it needs. Good boundaries have high cohesion inside and few, stable interactions across.

**Owning data.** Each service owns its tables; others access the data only through the service's API or its events. Sharing a database couples schemas and deployments and defeats independence.

**Communicating.**

- *Synchronous* (REST, gRPC): simple request/response; the caller waits, so availability and latency of the chain multiply and add up.
- *Asynchronous* (events, queues): the caller continues; the consumer processes later. Better resilience and decoupling; eventual consistency.

**Finding each other.** Instances come and go, so services use **service discovery**: a registry (Consul, Eureka, Kubernetes Services backed by EndpointSlices and cluster DNS) tracks healthy instances; clients or a load balancer route to them.

**Migrating.** The **strangler fig** pattern places a routing layer in front of the monolith and moves one capability at a time to a new service, shifting traffic gradually until the old code can be deleted.`,

  subtopics: [
    {
      title: "Monolith vs modular monolith vs microservices",
      body: `| | Monolith | Modular monolith | Microservices |
|---|---|---|---|
| Deployable units | 1 | 1 | Many |
| Module boundaries | Often implicit | Enforced in code | Enforced by network |
| Data | One shared schema | One DB, schema per module | Database per service |
| Cross-feature call | Function call (ns) | Function call via module API | Network call (ms), can fail |
| Transactions | Local ACID | Local ACID | Sagas / eventual consistency |
| Scaling | Whole app | Whole app | Per service |
| Ops overhead | Low | Low | High: CI/CD, observability, discovery per service |
| Best for | Small team, early product | Most products, growing teams | Many teams, divergent scaling needs |

Most successful microservice systems started as monoliths (Amazon, Netflix, Shopify still runs a large modular monolith). A modular monolith is a strong default: it keeps options open and makes later extraction mechanical.`,
    },
    {
      title: "Bounded contexts and database per service",
      body: `A service boundary should follow a bounded context, not a technical layer. "UserService, ProductService, OrderService" split by noun often produces chatty services that need each other for every request; "Checkout, Catalog, Fulfilment" split by capability usually does not.

Database-per-service does not have to mean a separate database server: a separate schema with separate credentials gives the same isolation. Data needed by other services is shared through APIs or by publishing events that consumers project into their own local read models (e.g. Shipping keeps a copy of each order's address from \`OrderPlaced\`).

> [!WARNING]
> Two services writing the same table is the strongest coupling there is: any schema change needs both teams, and neither can enforce its invariants alone.`,
    },
    {
      title: "Synchronous vs asynchronous communication",
      body: `A synchronous chain of N services is only as available as the **product** of their availabilities and as slow as the **sum** of their latencies. Five services at 99.9% each give ≈ 99.5% for the chain.

Prefer asynchronous messaging when the caller does not need the answer to respond (sending receipts, updating search indexes, analytics). Keep synchronous calls for queries that must return data now, and protect them with timeouts, retries with backoff, circuit breakers and fallbacks. gRPC (HTTP/2, Protobuf, deadlines, streaming) is common for internal synchronous calls; REST/JSON is common at the edge.`,
    },
    {
      title: "Service discovery",
      body: `Instances have dynamic addresses (autoscaling, rescheduling). Two models:

- **Client-side discovery:** the client queries a registry (Consul, Eureka) and load-balances itself (e.g. gRPC client-side balancing).
- **Server-side discovery:** the client calls a stable name and infrastructure routes it: a cloud load balancer, or in Kubernetes a \`Service\` whose cluster DNS name (\`orders.default.svc.cluster.local\`) resolves to a virtual IP that kube-proxy forwards to ready pods.

Registries rely on **health checks** or **heartbeats with a TTL**: an instance that stops reporting is removed. Readiness (can take traffic) differs from liveness (process is alive).`,
    },
    {
      title: "The distributed monolith and Conway's law",
      body: `A **distributed monolith** has the costs of microservices and the coupling of a monolith. Symptoms:

- Services must be deployed together or in a strict order.
- A shared database or shared library with business logic changes every release.
- Long synchronous call chains: one user request touches 10 services.
- Cyclic dependencies between services.

**Conway's law**: systems mirror the communication structure of the organisations that build them. Service boundaries that cut across team boundaries create constant coordination. The *inverse Conway manoeuvre* shapes teams around the desired architecture: one team owns a service end to end ("you build it, you run it").`,
    },
    {
      title: "Strangler fig migration",
      body: `Big-bang rewrites rarely finish. The strangler fig pattern migrates incrementally:

1. Put a routing facade (API gateway, reverse proxy) in front of the monolith; initially everything routes to it.
2. Pick a capability with clear boundaries and high value (e.g. invoices). Build it as a service with its own data, synchronised from the monolith (CDC or dual reads) during transition.
3. Route a small percentage of traffic (or specific users) to the new service; compare results (shadow traffic, dark launches).
4. Ramp to 100%, then delete the code and tables from the monolith.
5. Repeat for the next capability.

At every step the system is releasable and each step is reversible by changing a route.`,
    },
  ],

  syntax: {
    body: "A service's contract is its API and the events it publishes. Writing them down explicitly (here as an OpenAPI fragment) is what lets teams evolve independently:",
    code: {
      language: "yaml",
      code: `openapi: 3.1.0
info: { title: orders-service, version: 1.4.0 }
paths:
  /orders/{id}:
    get:
      parameters: [{ name: id, in: path, required: true, schema: { type: string } }]
      responses:
        "200": { description: Order, content: { application/json: { schema: { $ref: "#/components/schemas/Order" } } } }
        "404": { description: Not found }
# Events published (documented with AsyncAPI): OrderPlaced v2, OrderCancelled v1
# Owns: orders, order_items tables. No other service reads them directly.`,
    },
  },

  examples: [
    {
      id: "sync-chain",
      title: "The cost of a synchronous call chain",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const chain = [
  { name: "gateway", availability: 0.9995, p50Ms: 5 },
  { name: "orders", availability: 0.999, p50Ms: 20 },
  { name: "inventory", availability: 0.999, p50Ms: 15 },
  { name: "pricing", availability: 0.999, p50Ms: 10 },
  { name: "users", availability: 0.9995, p50Ms: 8 },
];

const availability = chain.reduce((a, s) => a * s.availability, 1);
const latency = chain.reduce((sum, s) => sum + s.p50Ms, 0);

console.log("synchronous chain availability: " + (availability * 100).toFixed(3) + "%");
console.log("downtime per 30 days: ~" + Math.round((1 - availability) * 30 * 24 * 60) + " min");
console.log("latency: " + latency + " ms of work + " + (chain.length - 1) + " network hops");
const weakest = Math.min(...chain.map((s) => s.availability));
console.log("weakest single service: " + (weakest * 100).toFixed(1) + "%");`,
      expectedOutput: `synchronous chain availability: 99.601%
downtime per 30 days: ~173 min
latency: 58 ms of work + 4 network hops
weakest single service: 99.9%`,
      explanation: "Every service meets a 99.9% SLO, yet a request that needs all five succeeds only 99.6% of the time: almost three hours of failures a month instead of 43 minutes. Latencies add up too, plus serialisation and network time per hop. This is why microservice designs minimise synchronous depth, cache, and move non-essential work to asynchronous events.",
    },
    {
      id: "shared-tables",
      title: "Detecting a shared database between services",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Which tables does each service read or write? (from query logs or code scanning)
const access = {
  orders: ["orders", "order_items", "customers"],
  billing: ["invoices", "customers"],
  shipping: ["shipments", "orders"],
  users: ["customers"],
};

const usersOf = {};
for (const [service, tables] of Object.entries(access)) {
  for (const table of tables) (usersOf[table] ||= []).push(service);
}

for (const [table, services] of Object.entries(usersOf)) {
  if (services.length > 1) console.log("shared table " + table + ": " + services.join(", "));
}
console.log("fix: one owner per table; others use its API or consume its events");`,
      expectedOutput: `shared table orders: orders, shipping
shared table customers: orders, billing, users
fix: one owner per table; others use its API or consume its events`,
      explanation: "Shared tables are the most common reason a microservice migration stalls: no team can change `customers` without coordinating with three others. The fix is to assign ownership (Users owns `customers`) and replace direct access with API calls for queries and `CustomerUpdated` events for services that need a local copy.",
    },
    {
      id: "registry",
      title: "Service discovery with heartbeats and TTLs",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class Registry {
  constructor(ttlMs) {
    this.ttl = ttlMs;
    this.instances = new Map();
  }
  heartbeat(service, address, now) {
    this.instances.set(service + "@" + address, { service, address, lastSeen: now });
  }
  healthy(service, now) {
    return [...this.instances.values()]
      .filter((i) => i.service === service && now - i.lastSeen <= this.ttl)
      .map((i) => i.address);
  }
}

const registry = new Registry(10000); // instances must heartbeat every 10 s
registry.heartbeat("orders", "10.0.1.5:8080", 0);
registry.heartbeat("orders", "10.0.2.7:8080", 0);
registry.heartbeat("orders", "10.0.3.9:8080", 0);
console.log("t=5s:", registry.healthy("orders", 5000));

// 10.0.2.7 crashes and stops sending heartbeats
registry.heartbeat("orders", "10.0.1.5:8080", 9000);
registry.heartbeat("orders", "10.0.3.9:8080", 9000);
console.log("t=15s:", registry.healthy("orders", 15000));

// Client-side round-robin over healthy instances
let next = 0;
function pick(now) {
  const list = registry.healthy("orders", now);
  return list[next++ % list.length];
}
console.log("calls:", [pick(15000), pick(15000), pick(15000)]);`,
      expectedOutput: `t=5s: [ '10.0.1.5:8080', '10.0.2.7:8080', '10.0.3.9:8080' ]
t=15s: [ '10.0.1.5:8080', '10.0.3.9:8080' ]
calls: [ '10.0.1.5:8080', '10.0.3.9:8080', '10.0.1.5:8080' ]`,
      explanation: "Instances prove they are alive by heartbeating; one that misses its TTL silently drops out of the healthy list, and clients stop routing to it. Between the crash and the TTL expiry, clients can still be sent to a dead instance, which is why callers also need timeouts and retries. Consul, Eureka and Kubernetes readiness probes implement the same idea with more robust consensus and caching.",
    },
    {
      id: "strangler",
      title: "Real-world: a strangler fig router with a percentage rollout",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// FNV-1a: a fast, deterministic string hash
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

const routes = [
  { prefix: "/api/invoices", target: "billing-service", rolloutPercent: 100 }, // fully migrated
  { prefix: "/api/orders", target: "orders-service", rolloutPercent: 30 },     // ramping up
];

function route(path, userId) {
  for (const r of routes) {
    if (path.startsWith(r.prefix)) {
      const bucket = fnv1a(userId) % 100; // stable per user: no flip-flopping
      return bucket < r.rolloutPercent ? r.target : "monolith";
    }
  }
  return "monolith"; // everything not yet migrated
}

console.log("/api/invoices/9 ->", route("/api/invoices/9", "alice"));
console.log("/api/cart ->", route("/api/cart", "alice"));
const users = ["alice", "bob", "carol", "dave", "erin", "frank", "grace", "heidi"];
console.log(users.map((u) => u + ":" + (route("/api/orders/1", u) === "orders-service" ? "new" : "old")).join(" "));`,
      expectedOutput: `/api/invoices/9 -> billing-service
/api/cart -> monolith
alice:old bob:old carol:old dave:old erin:new frank:old grace:new heidi:old`,
      explanation: "The router is the strangler fig's trunk: migrated paths go to new services, everything else still reaches the monolith. Hashing the user ID gives each user a stable bucket, so the same user consistently sees the same backend while the rollout percentage ramps from 1% to 100%. Rolling back is a config change, not a deploy.",
    },
  ],

  internals: `### What changes when a function call becomes a network call

| Concern | In-process call | Remote call |
|---|---|---|
| Latency | Nanoseconds | 0.5–5 ms in a region, plus serialisation |
| Failure modes | Exceptions | Timeouts, partial failure, unknown outcome, retries, duplicates |
| Data consistency | One ACID transaction | Sagas, outbox, eventual consistency |
| Versioning | Compiler checks callers | Contracts must stay backward compatible across independent deploys |
| Debugging | One stack trace | Distributed tracing across services |

The *fallacies of distributed computing* (the network is reliable, latency is zero, bandwidth is infinite, the network is secure, topology doesn't change, there is one administrator, transport cost is zero, the network is homogeneous) are each violated by moving to microservices.

### Kubernetes service discovery

A \`Service\` gets a stable virtual IP and DNS name. The control plane maintains **EndpointSlices** listing ready pod IPs (pods failing their readiness probe are removed). kube-proxy (iptables/IPVS) or an eBPF data plane (Cilium) rewrites connections to the virtual IP to one of those pod IPs. Because this balances per **connection**, long-lived HTTP/2 or gRPC connections can pin to one pod; client-side balancing or a service mesh balances per request.

### Platform cost

Each service needs a CI/CD pipeline, dashboards, alerts, on-call ownership, security patching and capacity planning. Teams adopting microservices successfully usually invest in a platform (templates, a service mesh or shared libraries for retries/tracing, standard observability) before the service count grows.

> [!NOTE]
> Service granularity is a spectrum. "One service per team" is a better heuristic than "as small as possible".`,

  mistakes: [
    {
      title: "Starting with microservices for a new product",
      explanation: "Early on, domain boundaries are unknown and change weekly. Wrong service boundaries are expensive to move; wrong module boundaries in a monolith are a refactor. Start with a modular monolith and extract services when a team or scaling need justifies it.",
    },
    {
      title: "Sharing a database between services",
      explanation: "Services reading each other's tables couple their schemas and deployments, so neither can change independently.",
      wrong: { language: "sql", code: `-- shipping-service querying the orders service's tables directly\nSELECT address FROM orders.orders WHERE id = $1;` },
      right: { language: "javascript", code: `// shipping keeps its own projection from OrderPlaced events\nonEvent("OrderPlaced", (e) => db.upsert("shipping_orders", { id: e.orderId, address: e.address }));` },
    },
    {
      title: "Splitting by technical layer or entity instead of capability",
      explanation: "A \"database service\", \"validation service\" or one service per table yields chatty, tightly coupled services where every feature touches all of them. Split by business capability so most changes stay within one service.",
    },
    {
      title: "Deep synchronous call chains",
      explanation: "Request → A → B → C → D multiplies failure probability and adds latency at every hop, and one slow service backs up all callers. Flatten with aggregation at the edge, caching, local projections of other services' data, and asynchronous events.",
    },
    {
      title: "Big-bang rewrites",
      explanation: "Rewriting the monolith from scratch freezes features for months and usually loses undocumented behaviour. Migrate incrementally with the strangler fig pattern, one capability and one traffic percentage at a time.",
    },
  ],

  bestPractices: [
    "Default to a modular monolith with enforced module boundaries; extract services for clear team or scaling reasons.",
    "Draw service boundaries around bounded contexts and align each service with one owning team.",
    "Give every service exclusive ownership of its data; share via APIs and events, never tables.",
    "Keep synchronous call depth shallow; use events for work the caller does not need to wait for.",
    "Protect every remote call with timeouts, bounded retries with backoff and circuit breakers.",
    "Version APIs and events backward-compatibly so services deploy independently.",
    "Invest in platform basics (CI/CD templates, tracing, dashboards, discovery) before multiplying services.",
    "Migrate with a strangler fig facade and percentage rollouts rather than rewrites.",
  ],

  interview: [
    {
      question: "When would you choose a monolith over microservices?",
      answer: "For a small team, a new product with uncertain domain boundaries, or a system without divergent scaling needs. A monolith (ideally modular) gives fast development, simple deployment, local transactions and easy debugging. Microservices pay off when many teams need to deploy independently or parts of the system have very different scaling, reliability or technology needs, and the organisation can afford the operational overhead.",
      level: "intermediate",
    },
    {
      question: "What is a distributed monolith and how do you get out of one?",
      answer: "A system split into services that still must change and deploy together: shared databases, shared business-logic libraries, synchronous chains and cyclic dependencies. To escape: establish data ownership (one owner per table, events/APIs for others), cut cycles by inverting dependencies with events, merge services that always change together, and make contracts backward compatible so deploys decouple.",
      level: "advanced",
    },
    {
      question: "How do services find each other in Kubernetes?",
      answer: "Through Services and cluster DNS. A Service has a stable name and virtual IP; EndpointSlices list the IPs of ready pods (readiness probes gate membership). kube-proxy or an eBPF data plane forwards connections to one of the pods. Because balancing is per connection, gRPC/HTTP2 clients often use headless Services with client-side balancing or a service mesh for per-request balancing.",
      level: "intermediate",
    },
    {
      question: "How would you migrate a large monolith to services without stopping feature work?",
      answer: "Strangler fig: put a routing layer in front, choose a well-bounded, valuable capability, build it as a service with its own data synchronised from the monolith (CDC) during transition, shadow or canary traffic to it, ramp by percentage, then delete the old code. Repeat. Meanwhile modularise the monolith internally so the next extraction is easier. Each step is small, releasable and reversible.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "find-cycle",
      title: "Find a dependency cycle between services",
      difficulty: "medium",
      language: "javascript",
      prompt: "Cyclic service dependencies are a hallmark of a distributed monolith. Write `findCycle(graph)` where `graph` maps a service name to the list of services it calls. Return the first cycle found as an array that starts and ends with the same service (e.g. `[\"orders\", \"inventory\", \"orders\"]`), or `null`.\n\nUse depth-first search, visiting start nodes in `Object.keys(graph)` order and neighbours in listed order. Services that appear only as neighbours (not keys) have no outgoing calls.",
      requirements: ["Depth-first search with an 'on current path' marker", "Return the cycle path from the repeated node", "Return null for acyclic graphs"],
      input: "findCycle({ web: ['orders'], orders: ['inventory'], inventory: ['orders'] })",
      expectedOutput: "['orders', 'inventory', 'orders']",
      starter: `function findCycle(graph) {
  // depth-first search; track nodes on the current path
  return null;
}
`,
      hints: [
        "Keep a `state` map: unvisited, on-stack (visiting), done; and an array `path` of the current DFS path.",
        "When you reach a neighbour that is on the stack, the cycle is `path.slice(path.indexOf(next))` plus `next`.",
        "Use `graph[node] || []` for services that are not keys.",
      ],
      tests: [
        { description: "orders <-> inventory cycle", call: "findCycle({ web: ['orders', 'users'], orders: ['payments', 'inventory'], payments: ['users'], inventory: ['orders'], users: [] })", expected: ["orders", "inventory", "orders"] },
        { description: "acyclic graph", call: "findCycle({ web: ['orders', 'users'], orders: ['payments'], payments: ['users'], users: [] })", expected: null },
        { description: "longer cycle", call: "findCycle({ a: ['b'], b: ['c'], c: ['d'], d: ['b'] })", expected: ["b", "c", "d", "b"] },
        { description: "self-call", call: "findCycle({ a: ['a'] })", expected: ["a", "a"] },
        { description: "neighbour without its own entry", call: "findCycle({ a: ['b', 'c'], c: ['b'] })", expected: null, hidden: true },
      ],
      solution: `function findCycle(graph) {
  const state = {}; // undefined = unvisited, 1 = on path, 2 = done
  const path = [];
  function dfs(node) {
    state[node] = 1;
    path.push(node);
    for (const next of graph[node] || []) {
      if (state[next] === 1) return [...path.slice(path.indexOf(next)), next];
      if (!state[next]) {
        const cycle = dfs(next);
        if (cycle) return cycle;
      }
    }
    state[node] = 2;
    path.pop();
    return null;
  }
  for (const node of Object.keys(graph)) {
    if (!state[node]) {
      const cycle = dfs(node);
      if (cycle) return cycle;
    }
  }
  return null;
}`,
      explanation: "A back edge to a node still on the DFS path means a cycle. Marking finished nodes as done keeps the search linear in services plus dependencies. In practice you would run this over dependency data from tracing (which services actually call which) and fail CI when a new cycle appears; breaking a cycle usually means replacing one direction with an event.",
    },
    {
      kind: "code",
      id: "chain-stats",
      title: "Availability and latency of service calls",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `chainStats(calls, mode)` where `calls` is an array of `{ availability, latencyMs }` and `mode` is `\"sequential\"` (each call after the previous) or `\"parallel\"` (all at once, all required). Return `{ availability, latencyMs }`:\n\n- availability: product of all availabilities in both modes, rounded to 6 decimals.\n- latencyMs: sum in sequential mode, maximum in parallel mode.\n- An empty list gives `{ availability: 1, latencyMs: 0 }`.",
      requirements: ["Multiply availabilities", "Sum vs max latency by mode", "Round availability to 6 decimals"],
      input: "chainStats([{ availability: 0.999, latencyMs: 20 }, { availability: 0.999, latencyMs: 30 }], 'sequential')",
      expectedOutput: "{ availability: 0.998001, latencyMs: 50 }",
      starter: `function chainStats(calls, mode) {
  return { availability: 1, latencyMs: 0 };
}
`,
      hints: [
        "`calls.reduce((a, c) => a * c.availability, 1)` gives the product.",
        "Use `Math.max(0, ...calls.map((c) => c.latencyMs))` for parallel so an empty list yields 0.",
        "Round with `Math.round(x * 1e6) / 1e6`.",
      ],
      tests: [
        { description: "two sequential calls", call: "chainStats([{ availability: 0.999, latencyMs: 20 }, { availability: 0.999, latencyMs: 30 }], 'sequential')", expected: { availability: 0.998001, latencyMs: 50 } },
        { description: "two parallel calls", call: "chainStats([{ availability: 0.999, latencyMs: 20 }, { availability: 0.999, latencyMs: 30 }], 'parallel')", expected: { availability: 0.998001, latencyMs: 30 } },
        { description: "five-service chain", call: "chainStats([{ availability: 0.9995, latencyMs: 5 }, { availability: 0.999, latencyMs: 20 }, { availability: 0.999, latencyMs: 15 }, { availability: 0.999, latencyMs: 10 }, { availability: 0.9995, latencyMs: 8 }], 'sequential')", expected: { availability: 0.996006, latencyMs: 58 } },
        { description: "empty list", call: "chainStats([], 'parallel')", expected: { availability: 1, latencyMs: 0 }, hidden: true },
      ],
      solution: `function chainStats(calls, mode) {
  const availability = calls.reduce((a, c) => a * c.availability, 1);
  const latencies = calls.map((c) => c.latencyMs);
  const latencyMs = mode === "parallel"
    ? Math.max(0, ...latencies)
    : latencies.reduce((sum, l) => sum + l, 0);
  return { availability: Math.round(availability * 1e6) / 1e6, latencyMs };
}`,
      explanation: "When every call is required, failures compound regardless of whether calls are sequential or parallel, but parallelism changes latency from a sum to a maximum. That is the core trade-off when designing an aggregation endpoint: fan out in parallel to cut latency, and make non-essential calls optional (with fallbacks) so they stop counting against availability.",
    },
    {
      kind: "self-check",
      id: "decompose-monolith",
      title: "Plan the decomposition of an e-commerce monolith",
      difficulty: "hard",
      language: "text",
      prompt: "A 60-engineer company runs a Rails/Node e-commerce monolith with one PostgreSQL database: catalog, search, cart, checkout, payments, inventory, shipping, reviews, recommendations, admin. Deploys take 90 minutes and happen twice a week; Black Friday traffic overloads search. Propose a target architecture and a migration plan.",
      requirements: ["Identify bounded contexts and team ownership", "Decide which contexts to extract first and why", "Describe data ownership and communication", "Describe the migration mechanics and risks"],
      hints: [
        "Look for contexts with different scaling needs or change rates (search, recommendations).",
        "Ask which data each context owns and which it only reads.",
        "Think strangler fig: routing layer, CDC sync, percentage rollout.",
      ],
      checklist: [
        "Lists bounded contexts (e.g. Catalog, Search, Cart/Checkout, Payments, Inventory, Fulfilment, Reviews) with an owning team for each",
        "Extracts Search first (independent scaling, read-only projection of catalog via events/CDC) and justifies the order",
        "Keeps tightly coupled transactional parts (checkout + payments + inventory reservation) in the monolith initially, or uses a saga if split",
        "Assigns one owner per table and replaces cross-context reads with APIs or event-fed projections",
        "Uses a gateway/strangler facade with percentage or per-user rollout and a rollback path",
        "Mentions prerequisites: modularising the monolith, CI/CD per service, tracing, contract tests",
      ],
      solution: `Contexts and teams: Catalog, Search, Cart & Checkout, Payments, Inventory, Fulfilment, Reviews, Recommendations, Admin/back-office.
Step 0: modularise the monolith (enforce module APIs, schema per module), add tracing and a gateway in front.
Step 1: extract Search: it has the clearest scaling problem and is read-only. Feed an OpenSearch index from catalog changes via CDC/outbox; route /search through the gateway with a percentage rollout; scale it independently for Black Friday.
Step 2: extract Recommendations and Reviews (low coupling, consume OrderPlaced/ProductViewed events).
Step 3: Fulfilment (consumes OrderPlaced, owns shipments).
Keep Checkout + Payments + Inventory reservation in the monolith until the team structure needs it; if split, use an orchestrated saga with idempotent steps.
Data: each table gets one owner; others use APIs or local projections. Risks: data sync lag (show it), dual-running costs, contract drift (contract tests, schema registry).`,
      explanation: "Good plans extract by pain and coupling: services with distinct scaling needs and few write dependencies first, transactional cores last. The checklist focuses on boundaries, data ownership and a reversible migration path rather than on the number of services.",
    },
  ],

  quiz: [
    {
      id: "q-defining",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the defining property of a microservice architecture?",
      options: ["Each service is under 1,000 lines of code", "Services are independently deployable and own their data", "Every service uses a different language", "All services run in Kubernetes"],
      answer: 1,
      explanation: "Size, language and platform are incidental. Independent deployability (and the data ownership that enables it) is what distinguishes microservices from a distributed monolith.",
    },
    {
      id: "q-chain",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A request synchronously calls 4 services, each 99.9% available. Roughly what is the request's availability?",
      options: ["99.9%", "99.6%", "99.0%", "96%"],
      answer: 1,
      explanation: "0.999⁴ ≈ 0.996. Availability of required dependencies multiplies.",
    },
    {
      id: "q-distributed-monolith",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which are symptoms of a distributed monolith? (Select all that apply)",
      options: ["Releases require deploying several services together", "Two services write to the same tables", "Each service has its own CI pipeline", "Services call each other in a cycle"],
      answers: [0, 1, 3],
      explanation: "Lockstep deploys, shared tables and cyclic calls show the services are not independent. Separate pipelines are normal for microservices.",
    },
    {
      id: "q-conway",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The observation that system designs mirror the communication structure of the organisation that builds them is known as ____'s law.",
      accepted: ["Conway", "Conways", "Conway's"],
      explanation: "Conway's law (Melvin Conway, 1968). Teams and service boundaries should be aligned.",
    },
    {
      id: "q-strangler",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "The strangler fig pattern replaces a monolith by rewriting it completely and switching all traffic in one cut-over.",
      answer: false,
      explanation: "It does the opposite: a routing facade moves one capability at a time to new services, gradually, until the old code can be removed.",
    },
    {
      id: "q-k8s-grpc",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A gRPC client calls a Kubernetes ClusterIP Service backed by 6 pods, but monitoring shows one pod receiving almost all requests. Why?",
      options: ["The Service is misconfigured", "kube-proxy balances per connection and gRPC reuses one long-lived HTTP/2 connection", "gRPC does not support load balancing", "The other pods failed readiness probes"],
      answer: 1,
      explanation: "ClusterIP balancing happens when a connection is opened. gRPC multiplexes all requests over one HTTP/2 connection, so they all hit one pod. Use client-side balancing with a headless Service, or a service mesh / L7 proxy.",
      optionNotes: ["The Service is working as designed: balancing connections.", null, "gRPC supports client-side and proxy-based balancing.", "Possible in general, but monitoring would show the other pods as not ready; per-connection balancing is the classic cause."],
    },
  ],

  recap: [
    "Monolith = one deployable; modular monolith = one deployable with enforced module boundaries; microservices = independently deployable services owning their data.",
    "Draw boundaries around bounded contexts and teams (Conway's law), not entities or layers.",
    "Database per service: share data via APIs and events, never tables.",
    "Synchronous chains multiply unavailability and add latency; prefer async for non-blocking work.",
    "Service discovery tracks healthy instances via health checks or TTL heartbeats.",
    "Distributed monolith = microservice costs with monolith coupling; watch for lockstep deploys, shared tables, cycles.",
    "Migrate incrementally with the strangler fig pattern and percentage rollouts.",
  ],

  flashcards: [
    { id: "fc-modular", kind: "definition", front: "Modular monolith?", back: "One deployable unit whose code is split into modules with enforced public interfaces and private data." },
    { id: "fc-bc", kind: "concept", front: "Bounded context?", back: "A part of the domain with its own model and language; the natural boundary for a service." },
    { id: "fc-dm", kind: "mistake", front: "Distributed monolith symptoms?", back: "Lockstep deploys, shared databases, shared business libraries, deep sync chains, cyclic dependencies." },
    { id: "fc-strangler", kind: "interview", front: "Strangler fig pattern?", back: "Route traffic through a facade and migrate one capability at a time to new services, ramping traffic until the old code can be deleted." },
    { id: "fc-chain", kind: "concept", front: "Availability of N required services in a chain?", back: "The product of their availabilities: 5 × 99.9% ≈ 99.5%." },
  ],

  references: [
    { label: "Martin Fowler: Microservices", url: "https://martinfowler.com/articles/microservices.html" },
    { label: "Martin Fowler: Strangler Fig Application", url: "https://martinfowler.com/bliki/StranglerFigApplication.html" },
    { label: "microservices.io: Database per service", url: "https://microservices.io/patterns/data/database-per-service.html" },
    { label: "Kubernetes: Service", url: "https://kubernetes.io/docs/concepts/services-networking/service/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: API gateways and rate limiting                                   */
/* -------------------------------------------------------------------------- */

const apiGatewaysRateLimiting: Lesson = {
  slug: "api-gateways-and-rate-limiting",
  title: "API Gateways and Rate Limiting Algorithms",
  level: "intermediate",
  minutes: 50,
  summary: "Understand what an API gateway does at the edge, how it differs from load balancers and service meshes, and implement token bucket, leaky bucket, fixed window and sliding window rate limiters.",
  objectives: [
    "List the cross-cutting concerns an API gateway handles and when to use a backend-for-frontend",
    "Distinguish an API gateway from a load balancer and a service mesh",
    "Implement and compare token bucket, leaky bucket, fixed window, sliding window log and sliding window counter",
    "Design distributed rate limiting with atomic operations in Redis",
    "Return correct 429 responses with Retry-After and RateLimit headers",
  ],
  keyConcepts: ["API gateway", "Backend for frontend (BFF)", "Edge authentication", "Request aggregation", "Service mesh", "Token bucket", "Leaky bucket", "Fixed window", "Sliding window log", "Sliding window counter", "HTTP 429", "Retry-After"],

  what: `An **API gateway** is the single entry point between clients and backend services. It receives every external request, applies cross-cutting policies (TLS termination, authentication, rate limiting, request validation, logging) and routes the request to the right service, sometimes combining several backend calls into one response. Examples: AWS API Gateway, Kong, Envoy-based gateways, Apigee, NGINX, Kubernetes Gateway API implementations.

**Rate limiting** controls how many requests a client (user, API key, IP, tenant) may make in a period. Requests over the limit are rejected (usually HTTP **429 Too Many Requests**) or delayed. Common algorithms are the **token bucket**, **leaky bucket**, **fixed window**, **sliding window log** and **sliding window counter**; they differ in burst handling, accuracy and memory.`,

  why: `Without a gateway, every service reimplements authentication, TLS, CORS, logging and rate limiting, each slightly differently, and clients must know the address of every service. Without rate limiting, one misbehaving client can exhaust capacity for everyone.

- **Protect capacity:** a buggy mobile release retrying in a tight loop, a scraper, or a credential-stuffing attack can multiply traffic 100×.
- **Fairness:** per-tenant limits stop one large customer from degrading others (noisy neighbour).
- **Cost control and monetisation:** API plans (free 1,000 req/day, pro 100,000) are enforced as rate limits and quotas.
- **Security:** limits on login and OTP endpoints slow brute-force attacks.
- **Simpler clients:** one hostname, one auth scheme, responses shaped for each client type.`,

  how: `**Gateway request pipeline** (typical order):

1. TLS termination and HTTP parsing (HTTP/1.1, HTTP/2, HTTP/3).
2. Authentication: validate a JWT signature or API key; reject with 401.
3. Rate limiting and quotas keyed by API key, user, IP or route; reject with 429.
4. Request validation and transformation (schema check, header injection such as \`x-user-id\`, \`x-request-id\`).
5. Routing by host/path/method/header to an upstream service, using service discovery and load balancing.
6. Optional aggregation (call several services, merge results), caching, response transformation.
7. Logging, metrics and trace propagation.

**Rate-limiting algorithms in one line each:**

- **Token bucket:** a bucket holds up to *capacity* tokens, refilled at *r* tokens/s; each request takes one. Allows bursts up to capacity, sustained rate *r*.
- **Leaky bucket:** requests enter a fixed-size queue drained at a constant rate. Smooths output; bursts wait or overflow.
- **Fixed window:** count requests per calendar window (e.g. per minute). Cheap, but allows up to 2× the limit around a window boundary.
- **Sliding window log:** store each request's timestamp; allow if fewer than *limit* timestamps fall in the last window. Exact but memory grows with the limit.
- **Sliding window counter:** keep counts for the current and previous fixed windows and weight the previous one by how much of it still overlaps the sliding window. Near-exact with two counters.

**Distributed limits.** With many gateway instances, counters live in a shared store (usually Redis). The read-check-increment must be **atomic** (a Lua script or \`INCR\` + \`EXPIRE\`), or concurrent requests on different instances will all see "under the limit".`,

  subtopics: [
    {
      title: "Gateway responsibilities and the BFF pattern",
      body: `Typical gateway concerns: routing, TLS termination, authentication/authorization (JWT validation, OAuth2 token introspection, API keys), rate limiting and quotas, request/response transformation, CORS, caching, request aggregation, canary routing, observability (access logs, metrics, trace headers), and protection (WAF rules, body size limits).

A **Backend for Frontend (BFF)** is a gateway (or thin service) dedicated to one client type: the mobile BFF returns compact payloads and aggregates five calls into one to save round trips on cellular networks; the web BFF returns richer data. BFFs are owned by the frontend team and contain presentation logic only, not business rules.

> [!WARNING]
> Keep business logic out of the gateway. A gateway that knows about discounts or inventory becomes a shared bottleneck that every team must change: a new monolith at the edge.`,
    },
    {
      title: "API gateway vs load balancer vs service mesh",
      body: `| | Load balancer | API gateway | Service mesh |
|---|---|---|---|
| Traffic | North-south or internal | North-south (clients → services) | East-west (service → service) |
| Layer | L4 (TCP) or L7 (HTTP) | L7 | L7 (sidecar or node proxy) |
| Main job | Spread load across healthy instances | API management: auth, limits, routing, transformation | mTLS, retries, timeouts, traffic shifting, telemetry between services |
| Examples | AWS ALB/NLB, HAProxy | Kong, AWS API Gateway, Apigee | Istio, Linkerd, Cilium |

They are complementary: a cloud load balancer in front of gateway instances, a gateway routing to services, and a mesh handling service-to-service calls.`,
    },
    {
      title: "Token bucket and leaky bucket",
      body: `**Token bucket** parameters: capacity *b* (maximum burst) and refill rate *r*. Implementation needs only two numbers per key (tokens, last refill time): on each request, add \`elapsed × r\` tokens (capped at *b*), then take one if available. It is the most common algorithm (AWS API Gateway throttling and many cloud APIs use token-bucket semantics) because it allows natural bursts while enforcing an average.

**Leaky bucket** as a queue: incoming requests are queued (up to size *b*) and processed at a fixed rate *r*; when the queue is full, new requests are dropped. Output is perfectly smooth, which suits protecting a fragile downstream (e.g. an SMS provider limited to 10 msg/s), at the cost of added latency. NGINX's \`limit_req\` is leaky-bucket based, with \`burst\` setting the queue size.`,
    },
    {
      title: "Window-based algorithms",
      body: `**Fixed window**: \`key = client + floor(now / window)\`; \`INCR\`; reject if above the limit. One counter per key, but a client can send *limit* requests at 0:59 and *limit* more at 1:00, i.e. 2× the limit within two seconds.

**Sliding window log**: store timestamps (Redis sorted set: \`ZADD\`, \`ZREMRANGEBYSCORE\` to drop old entries, \`ZCARD\` to count). Exact, but memory is O(limit) per client, costly for limits like 10,000/hour.

**Sliding window counter**: estimate = \`previousCount × (windowMs − elapsedInCurrent) / windowMs + currentCount\`. Assumes the previous window's requests were evenly spread; in practice the error is small, and memory is two counters per key. Used by many large-scale limiters.

| Algorithm | Bursts | Accuracy | Memory per key |
|---|---|---|---|
| Token bucket | Up to capacity | Exact for its model | 2 numbers |
| Leaky bucket | Queued, smoothed | Exact | Queue up to b |
| Fixed window | Up to 2× at boundary | Approximate | 1 counter |
| Sliding log | None beyond limit | Exact | O(limit) |
| Sliding counter | Small overshoot possible | Near-exact | 2 counters |`,
    },
    {
      title: "Distributed rate limiting with Redis",
      body: `Each gateway instance must see the same counter, so state goes to Redis (or the limiter runs in a central service such as Envoy's global rate limit service). The check and update must be atomic. A Lua script runs atomically inside Redis:

Options to reduce the Redis round trip on every request: local token buckets with periodically synchronised global budgets, or accepting slightly approximate limits. If Redis is unavailable, decide explicitly whether to **fail open** (allow traffic, protect availability) or **fail closed** (reject, protect the backend); most public APIs fail open for general limits and closed for security limits such as login attempts.`,
      code: {
        language: "text",
        code: `-- Fixed-window limiter as an atomic Redis Lua script
-- KEYS[1] = "rl:{apiKey}:{windowStart}", ARGV[1] = limit, ARGV[2] = window seconds
local count = redis.call("INCR", KEYS[1])
if count == 1 then
  redis.call("EXPIRE", KEYS[1], ARGV[2])   -- old windows clean themselves up
end
if count > tonumber(ARGV[1]) then
  return {0, count}                         -- rejected
end
return {1, count}                           -- allowed`,
      },
    },
    {
      title: "Communicating limits: 429, Retry-After and RateLimit headers",
      body: `Rejected requests should get **429 Too Many Requests** (RFC 6585) with a **Retry-After** header (seconds or an HTTP date) telling well-behaved clients when to retry. Many APIs also return the current policy on every response so clients can pace themselves: the IETF *RateLimit header fields* draft defines \`RateLimit-Limit\`, \`RateLimit-Remaining\` and \`RateLimit-Reset\` (newer drafts combine them into \`RateLimit\` and \`RateLimit-Policy\`); many providers use \`X-RateLimit-*\` variants.

Use **503 Service Unavailable** (also with Retry-After) when the server sheds load for its own protection rather than because a specific client exceeded its quota. Clients must respond to 429/503 with backoff and jitter, not immediate retries.`,
      code: {
        language: "text",
        code: `HTTP/1.1 429 Too Many Requests
Retry-After: 4
RateLimit-Limit: 100
RateLimit-Remaining: 0
RateLimit-Reset: 4
Content-Type: application/problem+json

{"type":"https://example.com/problems/rate-limited","title":"Too many requests","status":429}`,
      },
    },
  ],

  syntax: {
    body: "Gateways are usually configured declaratively. A Kubernetes Gateway API route sends traffic to services by path; rate-limit and auth policies attach through implementation-specific policy resources:",
    code: {
      language: "yaml",
      code: `apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: shop-api
spec:
  parentRefs: [{ name: public-gateway }]
  hostnames: ["api.shop.example"]
  rules:
    - matches: [{ path: { type: PathPrefix, value: /orders } }]
      backendRefs: [{ name: orders-service, port: 8080 }]
    - matches: [{ path: { type: PathPrefix, value: /search } }]
      backendRefs: [{ name: search-service, port: 8080 }]`,
    },
  },

  examples: [
    {
      id: "gateway-pipeline",
      title: "A minimal gateway: authenticate, then route",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const routes = { "/users": "user-service", "/orders": "order-service", "/search": "search-service" };
const apiTokens = { "tok-ada": "ada" }; // in reality: verify a JWT signature

function gateway(req) {
  const user = apiTokens[req.token];
  if (!user) return { status: 401, body: "missing or invalid token" };

  const prefix = Object.keys(routes).find((p) => req.path.startsWith(p));
  if (!prefix) return { status: 404, body: "no route for " + req.path };

  // Forward with identity injected so services do not re-validate tokens
  return { status: 200, body: "forwarded to " + routes[prefix] + " (x-user-id: " + user + ")" };
}

for (const req of [
  { path: "/orders/17", token: "tok-ada" },
  { path: "/orders/17" },
  { path: "/billing", token: "tok-ada" },
]) {
  const res = gateway(req);
  console.log(res.status + " " + res.body);
}`,
      expectedOutput: `200 forwarded to order-service (x-user-id: ada)
401 missing or invalid token
404 no route for /billing`,
      explanation: "Authentication happens once at the edge; services receive a trusted identity header (internal traffic must then be protected, e.g. with mTLS, so nobody can forge that header). Unauthenticated requests never reach backend capacity. Real gateways add rate limiting between these two steps, plus TLS, logging and tracing.",
    },
    {
      id: "token-bucket",
      title: "Token bucket: bursts allowed, average enforced",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class TokenBucket {
  constructor(capacity, refillPerSecond) {
    this.capacity = capacity;
    this.rate = refillPerSecond;
    this.tokens = capacity; // start full
    this.last = 0;
  }
  tryConsume(nowMs) {
    const elapsedSeconds = (nowMs - this.last) / 1000;
    this.tokens = Math.min(this.capacity, this.tokens + elapsedSeconds * this.rate);
    this.last = nowMs;
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }
    return false;
  }
}

const bucket = new TokenBucket(5, 2); // burst of 5, sustained 2 req/s
const times = [0, 0, 0, 0, 0, 0, 0, 500, 1000, 1000, 1000, 4000];
const results = times.map((t) => t + "ms:" + (bucket.tryConsume(t) ? "ok" : "429"));
console.log(results.slice(0, 7).join(" "));
console.log(results.slice(7).join(" "));
console.log("allowed", results.filter((r) => r.endsWith("ok")).length, "of", times.length);`,
      expectedOutput: `0ms:ok 0ms:ok 0ms:ok 0ms:ok 0ms:ok 0ms:429 0ms:429
500ms:ok 1000ms:ok 1000ms:429 1000ms:429 4000ms:ok
allowed 8 of 12`,
      explanation: "The full bucket absorbs a burst of 5 at t=0; the 6th and 7th requests are rejected. Refill adds 2 tokens per second, i.e. one every 500 ms, so exactly one request succeeds at 500 ms and one at 1,000 ms. By 4,000 ms the bucket has refilled but is capped at capacity, so idle time cannot be banked forever. No timers are needed: tokens are computed lazily from elapsed time.",
    },
    {
      id: "window-boundary",
      title: "Fixed window boundary burst vs sliding window counter",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const LIMIT = 100;
const WINDOW = 60000; // 100 requests per minute

// A client sends 100 requests at 0:59 and 100 more at 1:01
const requests = [];
for (let i = 0; i < 100; i++) requests.push(59000);
for (let i = 0; i < 100; i++) requests.push(61000);

function fixedWindow() {
  const counts = new Map();
  let allowed = 0;
  for (const t of requests) {
    const w = Math.floor(t / WINDOW);
    const c = counts.get(w) || 0;
    if (c < LIMIT) {
      counts.set(w, c + 1);
      allowed++;
    }
  }
  return allowed;
}

function slidingWindowCounter() {
  const counts = new Map();
  let allowed = 0;
  for (const t of requests) {
    const w = Math.floor(t / WINDOW);
    const elapsed = t - w * WINDOW;
    const estimate = (counts.get(w - 1) || 0) * (WINDOW - elapsed) / WINDOW + (counts.get(w) || 0);
    if (estimate < LIMIT) {
      counts.set(w, (counts.get(w) || 0) + 1);
      allowed++;
    }
  }
  return allowed;
}

console.log("fixed window allowed:", fixedWindow(), "requests within 2 seconds");
console.log("sliding window counter allowed:", slidingWindowCounter());`,
      expectedOutput: `fixed window allowed: 200 requests within 2 seconds
sliding window counter allowed: 102`,
      explanation: "The fixed window resets its counter at 1:00, so the client gets 200 requests through in two seconds: double the intended rate. The sliding window counter weights the previous minute's 100 requests by the 59/60 of it still inside the sliding window (≈ 98.3), so only 2 more are allowed at 1:01. It slightly over-admits compared with an exact log because it assumes requests were spread evenly, but it uses just two counters per client.",
    },
    {
      id: "rate-limit-headers",
      title: "Real-world: per-key limiter with 429, Retry-After and RateLimit headers",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function createFixedWindowLimiter(limit, windowMs) {
  const counters = new Map(); // in Redis: INCR "rl:<key>:<window>" + EXPIRE
  return function check(apiKey, now) {
    const window = Math.floor(now / windowMs);
    const counterKey = apiKey + ":" + window;
    const used = counters.get(counterKey) || 0;
    const resetSeconds = Math.ceil(((window + 1) * windowMs - now) / 1000);
    if (used >= limit) {
      return {
        status: 429,
        headers: { "Retry-After": resetSeconds, "RateLimit-Limit": limit, "RateLimit-Remaining": 0, "RateLimit-Reset": resetSeconds },
      };
    }
    counters.set(counterKey, used + 1);
    return {
      status: 200,
      headers: { "RateLimit-Limit": limit, "RateLimit-Remaining": limit - used - 1, "RateLimit-Reset": resetSeconds },
    };
  };
}

const check = createFixedWindowLimiter(3, 10000); // 3 requests per 10 s per API key
const traffic = [["key-a", 0], ["key-a", 2000], ["key-b", 2500], ["key-a", 4000], ["key-a", 6000], ["key-a", 10500]];
for (const [apiKey, t] of traffic) {
  const res = check(apiKey, t);
  console.log(apiKey + " t=" + t + " -> " + res.status + " " + JSON.stringify(res.headers));
}`,
      expectedOutput: `key-a t=0 -> 200 {"RateLimit-Limit":3,"RateLimit-Remaining":2,"RateLimit-Reset":10}
key-a t=2000 -> 200 {"RateLimit-Limit":3,"RateLimit-Remaining":1,"RateLimit-Reset":8}
key-b t=2500 -> 200 {"RateLimit-Limit":3,"RateLimit-Remaining":2,"RateLimit-Reset":8}
key-a t=4000 -> 200 {"RateLimit-Limit":3,"RateLimit-Remaining":0,"RateLimit-Reset":6}
key-a t=6000 -> 429 {"Retry-After":4,"RateLimit-Limit":3,"RateLimit-Remaining":0,"RateLimit-Reset":4}
key-a t=10500 -> 200 {"RateLimit-Limit":3,"RateLimit-Remaining":2,"RateLimit-Reset":10}`,
      explanation: "Limits are tracked per API key, so key-b is unaffected by key-a's traffic. Every response tells the client its remaining budget and when the window resets; the rejected request gets 429 with `Retry-After: 4`, exactly when the next window starts. This in-memory Map never evicts old windows; in Redis, `EXPIRE` on each window key handles cleanup, and the INCR must be atomic across gateway instances.",
    },
  ],

  visualization: {
    id: "sd-rate-limiter",
    caption: "Fire requests at different rates and switch between token bucket, fixed window and sliding window. Watch the bucket drain and refill, and send a burst right at a window boundary to see the fixed window let through twice the limit while the sliding window does not.",
  },

  internals: `### Inside production gateways and limiters

- **Envoy** (the data plane behind Istio, many Kubernetes gateways and AWS App Mesh) has a *local* rate limit filter (token bucket per instance, no network hop) and a *global* rate limit filter that calls an external gRPC rate-limit service backed by Redis. Combining them gives cheap local protection plus accurate global quotas.
- **NGINX** \`limit_req\` uses a leaky bucket per key stored in shared memory across worker processes; \`burst\` sets the queue size and \`nodelay\` serves queued requests immediately while still counting them.
- **AWS API Gateway** applies token-bucket throttling at account, stage and method level (rate = steady requests per second, burst = bucket size) and separate quotas per usage plan.
- **Redis-based limiters** keep per-key state with TTLs so idle keys disappear; Lua scripts (or Redis functions) make read-modify-write atomic because Redis executes a script without interleaving other commands.

### Where to key the limit

| Key | Good for | Pitfall |
|---|---|---|
| API key / user ID | Fair per-customer quotas | Needs authentication first |
| IP address | Anonymous endpoints, login | Many users behind one NAT/carrier-grade NAT; IPv6 rotation |
| Route + key | Expensive endpoints (search, export) | More keys to store |
| Tenant | Multi-tenant SaaS fairness | One tenant's users share a budget |

Layer them: a generous per-IP limit at the edge against floods, per-key limits for fairness, and per-route limits on expensive operations.

### Gateways and latency

Every gateway hop adds latency (typically sub-millisecond to a few milliseconds) and is itself a potential single point of failure, so gateways run as multiple stateless instances behind a load balancer, keep state in a replicated store, and should degrade gracefully (fail open on non-security limits) when that store is slow.

> [!NOTE]
> Rate limiting protects **fairness and quotas**; **load shedding** protects the server itself (rejecting work when queues or CPU are saturated regardless of who sent it). Production systems need both.`,

  mistakes: [
    {
      title: "Non-atomic check-then-increment across instances",
      explanation: "Reading the counter, comparing, and writing back as separate commands lets concurrent requests on different gateway instances all pass the check. Use an atomic INCR (and compare the returned value) or a Lua script.",
      wrong: { language: "javascript", code: `const count = Number(await redis.get(key)) || 0;\nif (count < limit) {            // two instances can both read 99\n  await redis.set(key, count + 1);\n  return allow();\n}` },
      right: { language: "javascript", code: `const count = await redis.incr(key); // atomic\nif (count === 1) await redis.expire(key, windowSeconds);\nreturn count <= limit ? allow() : reject429();` },
    },
    {
      title: "Using fixed windows where bursts matter",
      explanation: "Fixed windows allow up to twice the limit across a boundary. For limits protecting fragile backends or security-sensitive endpoints, use a token bucket, sliding window counter or sliding log.",
    },
    {
      title: "Rejecting without Retry-After",
      explanation: "A bare 429 gives clients no guidance, so they often retry immediately in a loop, amplifying load. Return `Retry-After` (and remaining-budget headers) and make SDKs honour them with backoff and jitter.",
    },
    {
      title: "Keying limits only by IP",
      explanation: "Thousands of mobile users can share one carrier-grade NAT address and get blocked together, while an attacker rotates IPv6 addresses. Prefer authenticated keys (API key, user, tenant) and use IP limits as a coarse outer layer.",
    },
    {
      title: "Putting business logic in the gateway",
      explanation: "Pricing rules, inventory checks or complex orchestration in the gateway create a shared component every team must change and deploy. Keep the gateway to cross-cutting concerns; put composition logic in BFFs or services.",
    },
  ],

  bestPractices: [
    "Use the gateway for cross-cutting concerns only: TLS, authentication, rate limits, routing, observability.",
    "Run gateways as stateless, horizontally scaled instances behind a load balancer; keep limiter state in a replicated store.",
    "Prefer token bucket or sliding window counter for general API limits; sliding log for low limits needing exactness.",
    "Make limiter updates atomic (INCR or Lua) and set TTLs so idle keys expire.",
    "Layer limits: per-IP flood protection, per-key fairness, per-route limits on expensive endpoints.",
    "Return 429 with Retry-After and RateLimit headers; document limits and have SDKs back off with jitter.",
    "Decide fail-open vs fail-closed per limit when the limiter store is unavailable.",
    "Use BFFs to tailor and aggregate responses per client type instead of overloading one generic gateway.",
  ],

  interview: [
    {
      question: "Design a rate limiter for a public API: 1,000 requests per minute per API key, across 20 gateway instances.",
      answer: "Authenticate first to get the API key. Store state in a Redis cluster sharded by key. Use a sliding window counter (two counters per key per minute) or a token bucket (capacity 1,000, refill ~16.7/s) implemented as a Lua script so check-and-update is atomic, with TTLs for cleanup. Return 429 with Retry-After and RateLimit headers. Add a small local token bucket per instance as a first line of defence, fail open if Redis is unavailable for this general limit (with alerts), and emit metrics on rejections per key.",
      level: "advanced",
    },
    {
      question: "Compare token bucket and leaky bucket.",
      answer: "Token bucket allows bursts up to the bucket capacity while enforcing a long-term average rate; requests are accepted or rejected immediately. Leaky bucket queues requests and releases them at a constant rate, smoothing output perfectly but adding latency and dropping when the queue is full. Token bucket suits API limits; leaky bucket suits protecting a downstream that cannot handle bursts.",
      level: "intermediate",
    },
    {
      question: "What is the difference between an API gateway and a service mesh?",
      answer: "A gateway handles north-south traffic at the edge: client authentication, API keys, quotas, routing and transformation for external consumers. A service mesh handles east-west traffic between services via sidecar or node proxies: mTLS, retries, timeouts, circuit breaking, traffic splitting and telemetry, without application code changes. Many systems run both.",
      level: "intermediate",
    },
    {
      question: "Why does a fixed window rate limiter allow bursts of twice the limit, and how do you fix it?",
      answer: "Counters reset at window boundaries, so a client can use the full limit at the end of one window and again at the start of the next, i.e. 2× within a short span. Sliding window log (exact, O(limit) memory), sliding window counter (weights the previous window, two counters) or token bucket remove or greatly reduce the boundary burst.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "token-bucket-exercise",
      title: "Token bucket with cost and Retry-After",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `createTokenBucket({ capacity, refillPerSecond })` returning `{ take(nowMs, cost = 1) }`. The bucket starts **full** at time 0. On each call, first refill: `tokens = min(capacity, tokens + (nowMs - lastMs) / 1000 × refillPerSecond)`, then:\n\n- If `cost > capacity`: return `{ allowed: false, remaining, retryAfterMs: null }` (it can never succeed).\n- If `tokens >= cost`: subtract `cost` and return `{ allowed: true, remaining, retryAfterMs: 0 }`.\n- Otherwise return `{ allowed: false, remaining, retryAfterMs }` where `retryAfterMs = ceil((cost - tokens) / refillPerSecond × 1000)`.\n\n`remaining` is `Math.floor(tokens)` **after** the decision. Rejected requests consume nothing.",
      requirements: ["Lazy refill from elapsed time, capped at capacity", "Variable request cost", "Compute retryAfterMs for rejected requests", "Never consume tokens on rejection"],
      input: "capacity 2, refill 2/s: take(0), take(0), take(0)",
      expectedOutput: "third call: { allowed: false, remaining: 0, retryAfterMs: 500 }",
      starter: `function createTokenBucket({ capacity, refillPerSecond }) {
  let tokens = capacity;
  let lastMs = 0;
  return {
    take(nowMs, cost = 1) {
      return { allowed: true, remaining: tokens, retryAfterMs: 0 };
    },
  };
}
`,
      hints: [
        "Refill first, then update `lastMs = nowMs`.",
        "Check `cost > capacity` before anything else that depends on tokens.",
        "For the wait time: you are missing `cost - tokens` tokens and gain `refillPerSecond` per second.",
      ],
      tests: [
        { description: "burst up to capacity then reject", call: "(() => { const b = createTokenBucket({ capacity: 3, refillPerSecond: 1 }); return [b.take(0), b.take(0), b.take(0), b.take(0)].map((r) => r.allowed); })()", expected: [true, true, true, false] },
        { description: "retryAfterMs when empty", call: "(() => { const b = createTokenBucket({ capacity: 2, refillPerSecond: 2 }); b.take(0); b.take(0); return b.take(0); })()", expected: { allowed: false, remaining: 0, retryAfterMs: 500 } },
        { description: "partial refill then success", call: "(() => { const b = createTokenBucket({ capacity: 2, refillPerSecond: 2 }); b.take(0); b.take(0); return [b.take(250), b.take(500)]; })()", expected: [{ allowed: false, remaining: 0, retryAfterMs: 250 }, { allowed: true, remaining: 0, retryAfterMs: 0 }] },
        { description: "refill is capped at capacity", call: "(() => { const b = createTokenBucket({ capacity: 2, refillPerSecond: 1 }); const a = b.take(0); const c = b.take(100000); return [a.remaining, c.remaining]; })()", expected: [1, 1] },
        { description: "variable cost; rejection consumes nothing", call: "(() => { const b = createTokenBucket({ capacity: 10, refillPerSecond: 1 }); const a = b.take(0, 4); const c = b.take(0, 8); return [a, c]; })()", expected: [{ allowed: true, remaining: 6, retryAfterMs: 0 }, { allowed: false, remaining: 6, retryAfterMs: 2000 }] },
        { description: "cost larger than capacity can never succeed", call: "createTokenBucket({ capacity: 10, refillPerSecond: 1 }).take(0, 11)", expected: { allowed: false, remaining: 10, retryAfterMs: null }, hidden: true },
      ],
      solution: `function createTokenBucket({ capacity, refillPerSecond }) {
  let tokens = capacity;
  let lastMs = 0;
  return {
    take(nowMs, cost = 1) {
      tokens = Math.min(capacity, tokens + ((nowMs - lastMs) / 1000) * refillPerSecond);
      lastMs = nowMs;
      if (cost > capacity) {
        return { allowed: false, remaining: Math.floor(tokens), retryAfterMs: null };
      }
      if (tokens >= cost) {
        tokens -= cost;
        return { allowed: true, remaining: Math.floor(tokens), retryAfterMs: 0 };
      }
      const retryAfterMs = Math.ceil(((cost - tokens) / refillPerSecond) * 1000);
      return { allowed: false, remaining: Math.floor(tokens), retryAfterMs };
    },
  };
}`,
      explanation: "Lazy refill means no background timers: state is just `tokens` and `lastMs`, which is why token buckets fit in a Redis hash per key. Costs let expensive endpoints (bulk export) consume more budget than cheap ones. `retryAfterMs` maps directly to the `Retry-After` header, so clients wait exactly as long as needed. Requests that can never fit are distinguished so the API can return 400/413 instead of an endless 429 loop.",
    },
    {
      kind: "code",
      id: "sliding-log",
      title: "Sliding window log limiter",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `createSlidingLog({ limit, windowMs })` returning `{ allow(nowMs), size() }`.\n\n- `allow` first discards timestamps `t` with `t <= nowMs - windowMs`, then allows the request (recording `nowMs`) if fewer than `limit` timestamps remain. Rejected requests are **not** recorded.\n- `size()` returns how many timestamps are currently stored.",
      requirements: ["Evict timestamps that left the window", "Record only allowed requests", "Exact limit within any window of length windowMs"],
      input: "limit 3, window 1000: allow at 0, 100, 200, 300",
      expectedOutput: "[true, true, true, false]",
      starter: `function createSlidingLog({ limit, windowMs }) {
  const log = [];
  return {
    allow(nowMs) {
      log.push(nowMs);
      return true;
    },
    size() {
      return log.length;
    },
  };
}
`,
      hints: [
        "Timestamps arrive in increasing order, so expired entries are always at the front: `while (log.length && log[0] <= nowMs - windowMs) log.shift();`.",
        "Only `push` after checking `log.length < limit`.",
      ],
      tests: [
        { description: "limit reached inside the window", call: "(() => { const l = createSlidingLog({ limit: 3, windowMs: 1000 }); return [0, 100, 200, 300].map((t) => l.allow(t)); })()", expected: [true, true, true, false] },
        { description: "window slides continuously", call: "(() => { const l = createSlidingLog({ limit: 3, windowMs: 1000 }); return [0, 100, 200, 300, 1000, 1001, 1100].map((t) => l.allow(t)); })()", expected: [true, true, true, false, true, false, true] },
        { description: "rejected requests are not recorded", call: "(() => { const l = createSlidingLog({ limit: 1, windowMs: 1000 }); return [0, 500, 1000].map((t) => l.allow(t)); })()", expected: [true, false, true] },
        { description: "old entries are evicted", call: "(() => { const l = createSlidingLog({ limit: 2, windowMs: 100 }); l.allow(0); l.allow(10); l.allow(500); return l.size(); })()", expected: 1, hidden: true },
      ],
      solution: `function createSlidingLog({ limit, windowMs }) {
  const log = [];
  return {
    allow(nowMs) {
      while (log.length && log[0] <= nowMs - windowMs) log.shift();
      if (log.length >= limit) return false;
      log.push(nowMs);
      return true;
    },
    size() {
      return log.length;
    },
  };
}`,
      explanation: "The log holds exactly the accepted requests in the last `windowMs`, so the limit holds for every possible window, not only aligned ones. Memory is O(limit) per key, which is fine for 5 logins per 15 minutes but expensive for 10,000 requests per hour; in Redis this is a sorted set with ZREMRANGEBYSCORE, ZCARD and ZADD inside one Lua script.",
    },
    {
      kind: "code",
      id: "sliding-counter",
      title: "Sliding window counter limiter",
      difficulty: "hard",
      language: "javascript",
      prompt: "Implement `createSlidingCounter({ limit, windowMs })` returning `{ allow(nowMs) }` using two counters.\n\n- The current window index is `Math.floor(nowMs / windowMs)`. When the index changes: if it is exactly the previous index + 1, the old current count becomes `prev`; otherwise `prev = 0`. Reset `curr = 0`.\n- `elapsed = nowMs - index × windowMs`; `estimate = prev × (windowMs - elapsed) / windowMs + curr`.\n- If `estimate < limit`, increment `curr` and return `true`; otherwise return `false`.\n\nTimes passed to `allow` never decrease.",
      requirements: ["Track the current window index and two counters", "Roll prev only for consecutive windows", "Weight prev by the remaining overlap"],
      input: "limit 10, window 1000: 10 requests at 900, then 6 at 1500",
      expectedOutput: "the 6 at 1500 → [true, true, true, true, true, false]",
      starter: `function createSlidingCounter({ limit, windowMs }) {
  let curr = 0;
  return {
    allow(nowMs) {
      curr++;
      return curr <= limit;
    },
  };
}
`,
      hints: [
        "Keep `let index = null, prev = 0, curr = 0;`.",
        "On each call compute `const w = Math.floor(nowMs / windowMs)`; if `w !== index`, set `prev = (index !== null && w === index + 1) ? curr : 0; curr = 0; index = w;`.",
        "Then compute the weighted estimate exactly as specified and compare with `limit`.",
      ],
      tests: [
        { description: "first window behaves like a counter", call: "(() => { const l = createSlidingCounter({ limit: 10, windowMs: 1000 }); return Array.from({ length: 11 }, () => l.allow(900)).filter(Boolean).length; })()", expected: 10 },
        { description: "previous window still counts at half weight", call: "(() => { const l = createSlidingCounter({ limit: 10, windowMs: 1000 }); for (let i = 0; i < 10; i++) l.allow(900); return Array.from({ length: 6 }, () => l.allow(1500)); })()", expected: [true, true, true, true, true, false] },
        { description: "rolls over consecutive windows", call: "(() => { const l = createSlidingCounter({ limit: 10, windowMs: 1000 }); for (let i = 0; i < 10; i++) l.allow(900); for (let i = 0; i < 6; i++) l.allow(1500); return Array.from({ length: 7 }, () => l.allow(2100)).filter(Boolean).length; })()", expected: 6 },
        { description: "a skipped window resets prev to 0", call: "(() => { const l = createSlidingCounter({ limit: 10, windowMs: 1000 }); for (let i = 0; i < 10; i++) l.allow(900); return Array.from({ length: 11 }, () => l.allow(2500)).filter(Boolean).length; })()", expected: 10, hidden: true },
      ],
      solution: `function createSlidingCounter({ limit, windowMs }) {
  let index = null;
  let prev = 0;
  let curr = 0;
  return {
    allow(nowMs) {
      const w = Math.floor(nowMs / windowMs);
      if (w !== index) {
        prev = index !== null && w === index + 1 ? curr : 0;
        curr = 0;
        index = w;
      }
      const elapsed = nowMs - w * windowMs;
      const estimate = (prev * (windowMs - elapsed)) / windowMs + curr;
      if (estimate < limit) {
        curr++;
        return true;
      }
      return false;
    },
  };
}`,
      explanation: "At 1,500 ms half of the previous window still overlaps the sliding window, so its 10 requests count as 5 and only 5 new requests fit. At 2,100 ms, 90% of window 1 (5 requests) overlaps, giving 4.5, so 6 more fit. If a whole window passes with no traffic, the previous count is irrelevant and resets to 0. Two integers per key give nearly the accuracy of a full log, which is why this algorithm is popular for high-volume distributed limiters.",
    },
  ],

  quiz: [
    {
      id: "q-429",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which HTTP status code signals that a client exceeded its rate limit?",
      options: ["403 Forbidden", "429 Too Many Requests", "503 Service Unavailable", "408 Request Timeout"],
      answer: 1,
      explanation: "RFC 6585 defines 429 for rate limiting, typically with a Retry-After header. 503 is for the server being overloaded or down in general.",
    },
    {
      id: "q-burst",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A token bucket has capacity 10 and refills 1 token/s. It has been idle for a minute. How many requests sent at the same instant are allowed?",
      options: ["1", "10", "60", "0"],
      answer: 1,
      explanation: "Tokens are capped at capacity, so after any idle period at most 10 tokens are available for an instantaneous burst.",
    },
    {
      id: "q-fixed-window",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "With a fixed-window limit of 100 requests/minute, what is the maximum number of requests a client can get accepted within any 2-second span?",
      options: ["100", "~103", "200", "Unlimited"],
      answer: 2,
      explanation: "100 at the end of one window and 100 at the start of the next: 200 within two seconds.",
    },
    {
      id: "q-atomic",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Twenty gateway instances run `count = GET key; if (count < limit) SET key count+1`. What goes wrong at high traffic?",
      options: ["Nothing; Redis is single-threaded", "Concurrent requests read the same count and all pass, exceeding the limit", "Requests are always rejected", "Keys never expire"],
      answer: 1,
      explanation: "Redis executes each command atomically, but the GET and SET are separate commands; other instances' commands interleave between them. Use INCR and compare its return value, or a Lua script.",
      optionNotes: ["Single-threaded execution makes each command atomic, not the sequence.", null, "The race admits too many, it does not reject all.", "True as written (no EXPIRE), but the main bug is the race."],
    },
    {
      id: "q-gateway-mesh",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which concerns typically belong in an API gateway? (Select all that apply)",
      options: ["Validating client JWTs", "Per-API-key quotas", "Calculating order discounts", "Routing /search to the search service"],
      answers: [0, 1, 3],
      explanation: "Authentication, quotas and routing are cross-cutting edge concerns. Discount calculation is business logic and belongs in a service.",
    },
    {
      id: "q-leaky",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which algorithm queues requests and releases them at a perfectly constant rate, dropping new ones when the queue is full? (two words)",
      accepted: ["leaky bucket", "leaky-bucket"],
      explanation: "The leaky bucket smooths output to a constant rate; the token bucket permits bursts.",
    },
  ],

  recap: [
    "An API gateway is the edge entry point: TLS, auth, rate limits, routing, aggregation and observability; no business logic.",
    "BFFs tailor APIs per client type; load balancers spread load; service meshes manage service-to-service traffic.",
    "Token bucket: bursts up to capacity, average rate r, two numbers per key.",
    "Leaky bucket: constant output rate via a queue; adds latency.",
    "Fixed window is cheap but allows 2× at boundaries; sliding log is exact but O(limit) memory; sliding counter is near-exact with two counters.",
    "Distributed limits need atomic updates in a shared store (Redis INCR or Lua) with TTLs and an explicit fail-open/closed choice.",
    "Reject with 429 + Retry-After (+ RateLimit headers); clients back off with jitter.",
  ],

  flashcards: [
    { id: "fc-gw", kind: "definition", front: "API gateway?", back: "Single entry point for clients that handles TLS, authentication, rate limiting, routing, transformation and observability before forwarding to services." },
    { id: "fc-tb", kind: "concept", front: "Token bucket parameters?", back: "Capacity (max burst) and refill rate (sustained requests per second). Refill lazily from elapsed time." },
    { id: "fc-swc", kind: "concept", front: "Sliding window counter estimate?", back: "`prev × (window − elapsed) / window + curr`." },
    { id: "fc-fixed", kind: "mistake", front: "Fixed window weakness?", back: "Up to 2× the limit can pass around a window boundary." },
    { id: "fc-429", kind: "syntax", front: "Headers on a rate-limited response?", back: "`429` with `Retry-After`, plus `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` (or `X-RateLimit-*`)." },
    { id: "fc-bff", kind: "interview", front: "Backend for Frontend?", back: "A gateway/service per client type (web, mobile) that aggregates and shapes responses for that client; owned by the frontend team." },
  ],

  references: [
    { label: "RFC 6585: Additional HTTP Status Codes (429)", url: "https://www.rfc-editor.org/rfc/rfc6585" },
    { label: "IETF draft: RateLimit header fields for HTTP", url: "https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/" },
    { label: "AWS API Gateway: Throttle requests", url: "https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html" },
    { label: "Envoy: Global rate limiting", url: "https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/other_features/global_rate_limiting" },
    { label: "Kubernetes Gateway API", url: "https://gateway-api.sigs.k8s.io/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const serviceArchitecture: Module = {
  slug: "service-architecture",
  title: "Monoliths, Microservices, API Gateways and Rate Limiting",
  level: "intermediate",
  introduction: `How you split a system into deployable units shapes everything: team autonomy, failure modes, latency and operational cost. This module compares monoliths, modular monoliths and microservices, shows how to draw boundaries and migrate incrementally, and then covers the edge of the system: API gateways that centralise cross-cutting concerns and the rate-limiting algorithms that keep one client from exhausting shared capacity.`,
  objectives: [
    "Choose between monolith, modular monolith and microservices for a given team and scale",
    "Define service boundaries with data ownership and shallow synchronous dependencies",
    "Plan a strangler fig migration",
    "Place responsibilities correctly across gateway, load balancer, mesh and services",
    "Implement and select rate-limiting algorithms and communicate limits to clients",
  ],
  lessons: [monolithsVsMicroservices, apiGatewaysRateLimiting],
  quiz: [
    {
      id: "m7-default",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A six-person startup is building its first product. Which architecture is usually the best starting point?",
      options: ["Twenty microservices on Kubernetes", "A modular monolith", "One serverless function per endpoint with a shared database", "A service mesh with sidecars"],
      answer: 1,
      explanation: "A modular monolith keeps development and operations simple while boundaries are still being discovered, and makes later extraction easier.",
    },
    {
      id: "m7-data",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In a microservice architecture, it is fine for several services to write to the same tables as long as they use the same ORM models.",
      answer: false,
      explanation: "Shared tables couple schemas and deployments. Each table should have one owning service; others use its API or events.",
    },
    {
      id: "m7-rl-choice",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You must limit login attempts to 5 per 15 minutes per account, exactly, with no boundary bursts. Which algorithm fits best?",
      options: ["Fixed window", "Sliding window log", "Leaky bucket", "No limit; use CAPTCHA only"],
      answer: 1,
      explanation: "With a small limit, storing up to 5 timestamps per account is cheap, and the sliding log enforces the limit exactly for every window.",
    },
    {
      id: "m7-chain",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which change most improves the availability of an endpoint that synchronously calls five services in sequence?",
      options: ["Adding more log statements", "Making non-essential calls asynchronous or optional with fallbacks", "Increasing timeouts to 60 seconds", "Splitting each service into two smaller services"],
      answer: 1,
      explanation: "Every required synchronous dependency multiplies unavailability. Removing dependencies from the critical path (async events, cached or fallback data) raises availability; more services in the chain lowers it.",
    },
    {
      id: "m7-edge",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements are true? (Select all that apply)",
      options: ["A service mesh mainly manages east-west (service-to-service) traffic", "API gateways commonly validate JWTs and enforce quotas", "A token bucket rejects all bursts", "Rate limiter state shared across gateway instances must be updated atomically"],
      answers: [0, 1, 3],
      explanation: "Token buckets explicitly allow bursts up to their capacity; the other statements are correct.",
    },
  ],
  assignment: {
    title: "Edge gateway with rate limiting in front of a strangled monolith",
    brief: "Build a small Node.js gateway (Express 5 or Fastify) that fronts an existing monolith and one extracted service, enforcing authentication and distributed rate limits.",
    requirements: [
      "Route `/api/invoices/*` to a new invoices service and everything else to the monolith, with a configurable percentage rollout for `/api/orders/*` keyed by user ID",
      "Validate a JWT once at the gateway and forward `x-user-id` and `x-request-id` headers",
      "Implement a token-bucket limiter per API key stored in Redis via a Lua script (or an in-memory version with the same interface)",
      "Return 429 with `Retry-After`, `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset`",
      "Expose metrics: requests and rejections per route and per key",
    ],
    acceptanceCriteria: [
      "A load test from one key above its limit receives 429s while another key is unaffected",
      "Running two gateway instances against the same Redis enforces one combined limit",
      "Changing the rollout percentage moves a stable subset of users without restarts",
      "Unauthenticated requests never reach backend services",
    ],
    stretchGoals: ["Add a sliding-window-counter limiter for an expensive `/api/reports` route", "Add a mobile BFF route that aggregates two backend calls in parallel"],
  },
  summary: [
    "Start with a modular monolith; move to microservices for team autonomy or divergent scaling, paying for the operational cost.",
    "Services follow bounded contexts, own their data, and keep synchronous chains shallow.",
    "Migrate incrementally with a strangler fig facade and reversible routing.",
    "Gateways centralise edge concerns; meshes handle service-to-service; business logic stays in services.",
    "Pick rate-limiting algorithms by burst tolerance, accuracy and memory, update them atomically, and tell clients when to retry.",
  ],
};

export default serviceArchitecture;
