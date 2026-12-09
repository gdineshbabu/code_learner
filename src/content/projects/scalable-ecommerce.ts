import type { Project } from "@/types/content";

const scalableEcommerce: Project = {
  slug: "scalable-ecommerce",
  title: "Scalable E-commerce Architecture",
  difficulty: "expert",
  tier: "expert",
  summary:
    "Architect and implement the backend of a high-traffic store: catalog caching, search, inventory reservations that never oversell, a saga-based checkout, and a load-tested deployment on Kubernetes.",
  description: `Black Friday is the stress test every e-commerce system is designed around: read traffic jumps 20×, thousands of people try to buy the last 50 units of the same product, and the payment provider slows down. This project asks you to design and build an e-commerce backend that survives that day.

The focus is **architecture under load**, not UI. You will provide a minimal Next.js storefront only to exercise the APIs. The interesting parts are:

- a **read-optimised catalog** (Redis cache-aside, CDN-style HTTP caching, a search index),
- an **inventory service** that reserves stock atomically and releases expired reservations,
- a **checkout saga** that coordinates orders, inventory and payments with compensating actions,
- **horizontal scaling** with stateless services, connection pooling, read replicas and autoscaling,
- **evidence**: load tests, dashboards and a written capacity report.

Paid infrastructure is replaced with local equivalents:

| Production service | Local substitute |
|---|---|
| Stripe / payment gateway | **mock payment service** with configurable latency and failure rate |
| Elasticsearch / Algolia | **Meilisearch** (or OpenSearch) in Docker |
| S3 + CloudFront for images | **MinIO** + an Nginx caching proxy |
| SQS / SNS | **RabbitMQ** (or Redpanda) |
| EKS / RDS | **k3d/kind** cluster + Postgres with a streaming read replica |

> [!WARNING]
> Overselling is the bug that matters most here. Your design must make it *impossible* for two concurrent checkouts to both take the last unit.`,
  technologies: [
    "Node.js / NestJS (TypeScript)",
    "PostgreSQL (primary + read replica)",
    "Redis",
    "RabbitMQ or Redpanda",
    "Meilisearch",
    "MinIO",
    "Next.js (minimal storefront)",
    "Docker Compose",
    "Kubernetes (k3d/kind) + HPA",
    "k6",
    "Prometheus + Grafana",
  ],
  courses: ["system-design", "nestjs", "postgresql", "database-design", "redis", "docker", "kubernetes", "rest-apis", "nextjs", "cicd"],
  objectives: [
    "Decompose an e-commerce domain into bounded contexts (catalog, inventory, cart, order, payment) with clear data ownership",
    "Implement cache-aside with TTLs, stampede protection and explicit invalidation for the catalog",
    "Prevent overselling with atomic stock reservations (conditional UPDATE or Redis Lua) and reservation expiry",
    "Coordinate a multi-step checkout with an orchestrated saga and compensating actions",
    "Make write APIs idempotent and safe to retry",
    "Scale reads with replicas and caching, and scale services with Kubernetes autoscaling",
    "Validate the design with load tests and write a capacity report backed by data",
  ],
  features: [
    "Catalog API with categories, product variants (size/colour), price and cursor pagination",
    "Full-text search with filters and facets via Meilisearch, kept in sync from catalog change events",
    "Redis-backed cart with 7-day TTL for guests and merge-on-login",
    "Inventory reservations with a 10-minute hold that auto-expire and return stock",
    "Checkout saga: create order → reserve stock → authorise payment → confirm order, with compensations on failure",
    "Idempotent `POST /checkout` using an `Idempotency-Key` header",
    "Order history and order status updates published as events",
    "Product images stored in MinIO and served through a caching proxy with long-lived immutable URLs",
    "Per-IP and per-user rate limiting at the gateway, with a virtual waiting room for flash sales (stretch)",
    "Grafana dashboard with RPS, p95/p99 latency, cache hit ratio, DB connections and saga outcomes",
  ],
  steps: [
    {
      title: "Model the domain and write the architecture decision records",
      detail: `Identify bounded contexts and who owns which data. Each service owns its tables; other services read via APIs or events, never by joining across schemas.

| Context | Owns | Publishes |
|---|---|---|
| Catalog | products, variants, prices, categories | \`product.updated\` |
| Inventory | stock levels, reservations | \`stock.reserved\`, \`stock.released\` |
| Cart | carts (Redis) | — |
| Order | orders, order lines, saga state | \`order.placed\`, \`order.cancelled\` |
| Payment (mock) | payment intents | \`payment.authorised\`, \`payment.failed\` |

Write short ADRs (Architecture Decision Records) for: modular monolith vs microservices (a good answer: start with separate deployables only for inventory and checkout, which have different scaling needs), orchestration vs choreography for the saga, and the cache strategy.

> [!TIP]
> Estimate first: 1M daily users, 50 page views each, peak 10× average ≈ 6,000 read RPS and ~50 orders/s. Those numbers justify every later decision.`,
    },
    {
      title: "Build the catalog with cache-aside and HTTP caching",
      detail: `Read path: check Redis → on miss, read from the **replica**, store with TTL. Use a short random jitter on TTLs so thousands of keys do not expire at the same instant.

\`\`\`ts
async function getProduct(id: string) {
  const key = \`product:v1:\${id}\`;
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);
  // single-flight: only one request rebuilds a hot key
  const lock = await redis.set(\`\${key}:lock\`, "1", "PX", 3000, "NX");
  if (!lock) { await sleep(50); return getProduct(id); }
  const product = await replica.product.findUnique({ where: { id } });
  await redis.set(key, JSON.stringify(product), "EX", 300 + Math.floor(Math.random() * 60));
  await redis.del(\`\${key}:lock\`);
  return product;
}
\`\`\`

On writes, update Postgres, then **delete** the cache key (do not write the new value — deleting avoids races between concurrent writers). Also send \`Cache-Control: public, max-age=60, stale-while-revalidate=300\` on product GETs so the Nginx proxy (your stand-in CDN) absorbs most traffic.

Pitfall: replica lag. After an admin edits a product, reading from the replica may return stale data for a moment; read-your-own-writes for admins should go to the primary.`,
    },
    {
      title: "Add search with Meilisearch and event-driven indexing",
      detail: `The catalog publishes \`product.updated\` events (via an outbox table, so no event is lost). A small **indexer** worker consumes them and upserts documents into Meilisearch.

- Index only what search needs: id, title, description, category, brand, price, \`inStock\` flag, rating.
- Configure \`filterableAttributes\` (category, brand, price) and \`sortableAttributes\` (price, rating).
- Write a \`reindex\` command that rebuilds the index from Postgres into a new index and swaps it atomically — you will need it when you change the schema.

Search is eventually consistent; the product page always reads the authoritative price from the catalog API, never from the search result.`,
    },
    {
      title: "Implement inventory reservations that never oversell",
      detail: `Reserve stock with a single conditional statement so the database enforces the invariant:

\`\`\`sql
UPDATE stock
SET available = available - $2, reserved = reserved + $2
WHERE variant_id = $1 AND available >= $2
RETURNING available;
-- 0 rows updated → out of stock
\`\`\`

Insert a \`reservations\` row with \`expires_at = now() + interval '10 minutes'\` in the same transaction. A scheduled job releases expired reservations with \`FOR UPDATE SKIP LOCKED\` so multiple job replicas do not collide.

For extreme hot items (a flash sale on one SKU), the single Postgres row becomes a contention point. Alternative: keep a counter in Redis and decrement with a Lua script (\`if tonumber(redis.call('GET', k)) >= n then return redis.call('DECRBY', k, n) else return -1 end\`), then persist asynchronously. Document the trade-off: faster, but Redis becomes part of your source of truth and needs persistence (AOF) and reconciliation.`,
    },
    {
      title: "Build the checkout saga with compensations",
      detail: `Use an **orchestrated** saga: the order service drives each step and stores saga state, so the flow is visible in one place.

\`\`\`text
PENDING → STOCK_RESERVED → PAYMENT_AUTHORISED → CONFIRMED
   │             │                  │
   └─ fail ──────┴─ release stock ◀─┴─ payment failed → CANCELLED
\`\`\`

\`\`\`ts
async function runCheckout(orderId: string) {
  await step(orderId, "reserve", () => inventory.reserve(orderId, lines));
  try {
    await step(orderId, "pay", () => payments.authorise(orderId, total, { idempotencyKey: orderId }));
  } catch (err) {
    await inventory.release(orderId);          // compensation
    return orders.markCancelled(orderId, err);
  }
  await orders.confirm(orderId);
}
\`\`\`

Rules: every step and every compensation must be **idempotent** (calling \`reserve(orderId)\` twice reserves once); persist the current step before calling out, so a crashed orchestrator can resume; use timeouts — a payment call that hangs for 30s must not hold a request thread. Make \`POST /checkout\` return \`202\` with an order id and let the client poll \`GET /orders/:id\`.`,
    },
    {
      title: "Make writes idempotent and protect the edge",
      detail: `Clients retry on timeouts, so \`POST /checkout\` must accept an \`Idempotency-Key\` header. Store \`(key, request_hash, response, status)\` in a table with a unique key:

- First request: insert with status \`in_progress\`, process, store response.
- Same key, same body: return the stored response.
- Same key, different body: \`422\`.

At the gateway (Nginx or a NestJS guard backed by Redis), apply rate limits: e.g. 100 req/min per IP for anonymous browsing, 5 checkout attempts/min per user. Return \`429\` with \`Retry-After\`.`,
    },
    {
      title: "Containerise and deploy to Kubernetes with autoscaling",
      detail: `Write multi-stage Dockerfiles (build with \`node:22\`, run on \`node:22-slim\` as a non-root user). Then deploy to a local **k3d** cluster:

- One Deployment + Service per service, readiness probe on \`/health/ready\` (checks DB and Redis), liveness on \`/health/live\`.
- **HPA** on catalog and checkout: \`minReplicas: 2\`, \`maxReplicas: 10\`, target 60% CPU.
- **PgBouncer** in transaction mode in front of Postgres: 10 pods × 20 connections would otherwise exceed \`max_connections\`.
- Resource requests/limits on every container; a PodDisruptionBudget for checkout.

\`\`\`bash
k3d cluster create shop --agents 2 -p "8080:80@loadbalancer"
kubectl apply -k deploy/k8s/overlays/local
kubectl get hpa -w
\`\`\``,
    },
    {
      title: "Load test, find the bottleneck, write the capacity report",
      detail: `Write k6 scenarios that mirror real traffic: 90% browse/search, 8% cart, 2% checkout, plus a **flash-sale scenario** where 2,000 virtual users try to buy 100 units of one SKU.

\`\`\`js
export const options = {
  scenarios: { browse: { executor: "ramping-arrival-rate", startRate: 100, timeUnit: "1s",
    preAllocatedVUs: 500, stages: [{ target: 2000, duration: "3m" }] } },
  thresholds: { http_req_duration: ["p(95)<300"], http_req_failed: ["rate<0.01"] },
};
\`\`\`

After each run, check Grafana: which resource saturated first (DB CPU, connections, Redis, Node event loop lag)? Fix one bottleneck at a time and re-run. The deliverable is a short report: baseline numbers, each change, its measured effect, and the final verified capacity. Verify with SQL after the flash sale that exactly 100 units were sold.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
scalable-ecommerce/
├── services/
│   ├── gateway/          # Nginx config (rate limits, caching proxy)
│   ├── catalog/          # NestJS + Prisma, Redis cache, outbox
│   ├── search-indexer/   # consumes product events → Meilisearch
│   ├── cart/             # NestJS + Redis
│   ├── inventory/        # reservations, expiry job
│   ├── order/            # checkout saga orchestrator
│   └── payment-mock/     # fake gateway with latency/failure knobs
├── storefront/           # minimal Next.js app to drive the APIs
├── libs/contracts/       # shared event + DTO types
├── deploy/
│   ├── docker-compose.yml
│   └── k8s/ (base + overlays/local)
├── load/                 # k6 scenarios
└── docs/adr/             # architecture decision records
\`\`\`

### Commands

\`\`\`bash
npm install
docker compose -f deploy/docker-compose.yml up -d   # postgres primary+replica, pgbouncer, redis, rabbitmq, meilisearch, minio
npm run db:migrate && npm run db:seed               # seed 50k products, 200k variants
npm run dev --workspaces
k6 run load/browse.js && k6 run load/flash-sale.js
\`\`\`

### Libraries

- **NestJS + Prisma** — consistent structure across services; Prisma for typed queries, raw SQL for the reservation statement.
- **ioredis** — cache, carts, rate limiting, Lua scripts.
- **amqplib** or **kafkajs** — events between services.
- **meilisearch** JS client — search indexing and queries.
- **@aws-sdk/client-s3** pointed at **MinIO** — product images without an AWS account.
- **k6** — load testing; **prom-client** — metrics.

> [!INFO]
> No paid services: payments are mocked, S3 is MinIO, search is self-hosted Meilisearch, and the cluster is k3d on your laptop.`,
  acceptanceCriteria: [
    "Flash-sale test: 2,000 concurrent buyers for 100 units results in exactly 100 confirmed order lines and `available = 0`, never negative",
    "Retrying `POST /checkout` with the same `Idempotency-Key` never creates a second order or a second payment authorisation",
    "When the mock payment service fails, the order ends `CANCELLED` and the reserved stock is released within one saga run",
    "Unpaid reservations are automatically released after 10 minutes",
    "Catalog product reads achieve a ≥ 95% Redis cache hit ratio under the browse load test",
    "Product edits are visible in search within 5 seconds and on the product page immediately after cache invalidation",
    "The browse scenario sustains the target RPS with p95 < 300 ms and < 1% errors on the local cluster",
    "HPA scales the catalog Deployment up under load and back down afterwards",
    "A capacity report documents baseline, bottlenecks found, fixes applied and final measured throughput",
  ],
  testing: [
    "Unit tests: saga state transitions (including resume after crash at every step), idempotency key handling, price/total calculations with integer cents",
    "Concurrency integration test (Testcontainers Postgres): 50 parallel reservations for 10 units → exactly 10 succeed",
    "Integration test: cache invalidation on product update, stampede protection (100 parallel misses → 1 DB query)",
    "Contract tests between order and inventory/payment APIs (Pact or shared zod schemas)",
    "E2E test with Playwright on the storefront: search → add to cart → checkout → order confirmed",
    "k6 load tests with thresholds checked in CI as a nightly job",
  ],
  architecture: `### Component view

\`\`\`text
           Browser / Next.js storefront
                      │
              ┌───────▼────────┐  cache static + GET /products
              │ Nginx gateway  │  rate limiting
              └──┬────┬────┬───┘
     ┌───────────┘    │    └──────────────┐
┌────▼────┐      ┌────▼───┐          ┌────▼─────┐
│ catalog │      │  cart  │          │  order   │── saga ──┐
└──┬───┬──┘      └───┬────┘          └──┬───────┘          │
   │   │ Redis       │ Redis            │                  │
   │   └──── cache   │                  │ HTTP (idempotent)│
   │                                    ├──────────▶ inventory ── Postgres (stock, reservations)
   │ outbox → RabbitMQ                  └──────────▶ payment-mock
   ▼              │
Postgres primary  ▼
   │ replication  search-indexer ──▶ Meilisearch
   ▼
Postgres replica (catalog reads)          MinIO ◀── product images
\`\`\`

### Data ownership

| Service | Store | Key tables / keys |
|---|---|---|
| catalog | Postgres (+replica), Redis | \`products\`, \`variants\`, \`prices\`, \`outbox\`; \`product:v1:{id}\` |
| inventory | Postgres | \`stock(variant_id, available, reserved)\`, \`reservations(order_id, variant_id, qty, expires_at)\` |
| cart | Redis | \`cart:{userId}\` or \`cart:{sessionId}\` hash, TTL 7d |
| order | Postgres | \`orders\`, \`order_lines\`, \`saga_steps\`, \`idempotency_keys\` |

### Scaling levers

- **Reads:** CDN/proxy cache → Redis → replica. The primary only sees writes.
- **Writes:** short transactions, PgBouncer, a conditional UPDATE for stock.
- **Compute:** stateless services + HPA; sessions and carts live in Redis.`,
  challenges: [
    "Build a virtual waiting room for flash sales: admit N users per second using a Redis queue and signed tokens",
    "Shard the inventory hot row into K sub-counters and compare throughput against the single-row approach",
    "Replace the orchestrated saga with choreography over events and write up which was easier to debug",
    "Add CQRS: a denormalised order-history read model built from events",
    "Run a game-day: kill the Postgres primary, promote the replica, and measure downtime",
    "Add multi-currency pricing with exchange-rate snapshots stored on each order",
  ],
  estimatedHours: 80,
};

export default scalableEcommerce;
