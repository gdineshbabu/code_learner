import type { Project } from "@/types/content";

const notificationSystem: Project = {
  slug: "notification-system",
  title: "Distributed Notification System",
  difficulty: "expert",
  tier: "expert",
  summary:
    "Design and build a horizontally scalable notification platform that fans out events to email, SMS, push and in-app channels with queues, retries, idempotency, rate limiting and user preferences.",
  description: `Every product eventually needs to tell users things: "your order shipped", "someone replied", "your password was changed". Doing that reliably at scale is a classic distributed-systems problem. This project asks you to build a **notification platform** that other services call with a single API, and which then takes care of templating, user preferences, channel routing, rate limiting, retries with backoff, deduplication and delivery tracking.

You will build it as a small set of services connected by a message broker:

- an **API service** (NestJS) that accepts notification requests and writes them durably,
- a **router/worker** tier that expands one event into per-channel jobs,
- **channel workers** (email, SMS, push, in-app) that talk to providers,
- a **WebSocket gateway** that delivers in-app notifications in real time.

Everything runs locally with Docker Compose. Real providers are replaced by free local substitutes:

| Real provider | Local substitute |
|---|---|
| SendGrid / SES (email) | **Mailpit** (SMTP server with a web inbox) |
| Twilio (SMS) | a **mock SMS provider** service you write that randomly fails 10% of requests |
| FCM / APNs (push) | a **mock push provider** that logs and stores payloads |
| Kafka / SQS | **Redpanda** (Kafka-compatible) or **RabbitMQ** |

> [!NOTE]
> The goal is not to send many emails; it is to prove the system is *correct under failure*: workers crash, providers time out, messages are redelivered, and users still get exactly one notification.`,
  technologies: [
    "NestJS (TypeScript)",
    "PostgreSQL",
    "Redis",
    "Redpanda (Kafka API) or RabbitMQ",
    "Socket.IO / WebSockets",
    "Mailpit",
    "Docker Compose",
    "Kubernetes (kind or k3d)",
    "Prometheus + Grafana",
    "k6",
  ],
  courses: ["system-design", "nestjs", "nodejs", "postgresql", "redis", "docker", "kubernetes", "devops", "typescript"],
  objectives: [
    "Design an event-driven architecture with a durable queue between ingestion and delivery",
    "Implement at-least-once delivery with idempotent consumers to get effectively-once notifications",
    "Use the transactional outbox pattern so database writes and published events never diverge",
    "Apply retries with exponential backoff, jitter and dead-letter queues for poison messages",
    "Implement per-user and per-channel rate limiting with Redis (token bucket or sliding window)",
    "Scale workers horizontally and reason about partitioning, ordering and consumer groups",
    "Instrument the system with metrics, structured logs and trace IDs, and load-test it with k6",
  ],
  features: [
    "`POST /v1/notifications` API that accepts `{ userId, type, data, idempotencyKey }` and returns `202 Accepted`",
    "Template registry with per-channel templates (Handlebars) and versioning",
    "User preferences: opt-in/opt-out per notification type and channel, quiet hours with timezone support",
    "Channel workers for email (via Mailpit SMTP), SMS (mock provider), push (mock provider) and in-app",
    "Retries with exponential backoff + jitter, max attempts, and a dead-letter queue with a replay endpoint",
    "Idempotency: the same `idempotencyKey` never produces a second delivery, even under redelivery",
    "Per-user rate limits (e.g. max 5 SMS/hour) and global per-provider throughput limits",
    "Real-time in-app delivery over WebSockets with an unread count and mark-as-read",
    "Delivery status tracking (`queued → sent → delivered | failed`) queryable per notification",
    "Grafana dashboard: throughput, latency percentiles, retry rate, DLQ depth, consumer lag",
  ],
  steps: [
    {
      title: "Write the design doc and capacity estimate",
      detail: `Before code, write a one-page design doc. Answer:

- **Volume:** assume 10M users, 50M notifications/day ≈ 580/s average, 5× peak ≈ 3,000/s.
- **Guarantees:** at-least-once delivery from the broker; idempotent consumers make it *effectively once* for the user.
- **Ordering:** only needed per user (in-app feed). Partition by \`userId\` so one user's events land on the same partition.
- **Latency SLO:** in-app p95 < 1s, email p95 < 30s.
- **Failure modes:** provider down, worker crash mid-send, duplicate message, poison message, broker unavailable.

> [!TIP]
> Draw the diagram first (see Architecture). Every arrow in it is a place where a message can be lost or duplicated; your design doc should say how each one is handled.`,
    },
    {
      title: "Bootstrap the monorepo and local infrastructure",
      detail: `Use an npm workspaces (or Nx/Turborepo) monorepo with one NestJS app per service and a shared \`libs/contracts\` package for event types.

\`\`\`yaml
# docker-compose.yml (excerpt)
services:
  postgres: { image: postgres:16, environment: { POSTGRES_PASSWORD: dev }, ports: ["5432:5432"] }
  redis: { image: redis:7, ports: ["6379:6379"] }
  redpanda:
    image: redpandadata/redpanda:latest
    command: redpanda start --overprovisioned --smp 1 --memory 512M --kafka-addr 0.0.0.0:9092
    ports: ["9092:9092"]
  mailpit: { image: axllent/mailpit, ports: ["8025:8025", "1025:1025"] }
\`\`\`

Define event contracts once, with a version field:

\`\`\`ts
export interface NotificationRequested {
  v: 1;
  notificationId: string;   // UUID generated by the API
  userId: string;
  type: "order.shipped" | "comment.reply" | "security.password_changed";
  data: Record<string, unknown>;
  idempotencyKey: string;
  createdAt: string;
}
\`\`\``,
    },
    {
      title: "Build the ingestion API with the transactional outbox",
      detail: `The API must not publish to the broker and write to Postgres as two separate steps — if the process dies between them, you lose or duplicate events. Instead, write the notification row **and** an outbox row in one transaction; a relay publishes outbox rows afterwards.

\`\`\`sql
CREATE TABLE notifications (
  id UUID PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  data JSONB NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE outbox (
  id BIGSERIAL PRIMARY KEY,
  topic TEXT NOT NULL,
  key TEXT NOT NULL,
  payload JSONB NOT NULL,
  published_at TIMESTAMPTZ
);
\`\`\`

On a unique violation of \`idempotency_key\`, return the **existing** notification with \`200\` instead of creating a new one. The outbox relay polls \`WHERE published_at IS NULL ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED\`, publishes with key = \`userId\`, then marks rows published.

> [!WARNING]
> The relay itself is at-least-once: it can publish and crash before marking the row. That is fine *only* because every consumer downstream is idempotent.`,
    },
    {
      title: "Implement the router: preferences, templates and fan-out",
      detail: `The router consumes \`notification.requested\`, loads user preferences (cache them in Redis with a short TTL), decides which channels apply, renders templates, and publishes one job per channel to \`notification.email\`, \`notification.sms\`, and so on.

Key decisions:

- **Quiet hours:** convert "now" to the user's timezone; for non-urgent types, delay the job (publish to a delay topic or store \`deliver_after\`). Security notifications bypass quiet hours.
- **Template versioning:** store \`template_version\` on each delivery so you can reproduce exactly what was sent.
- **Fan-out record:** insert a \`deliveries\` row per channel with status \`queued\` and a unique \`(notification_id, channel)\` constraint. That constraint is your idempotency guard against the router processing the same event twice.`,
    },
    {
      title: "Build channel workers with retries, backoff and a DLQ",
      detail: `Each worker consumes its topic, sends via the provider, and updates the delivery row. Wrap sends in a retry policy:

\`\`\`ts
function backoffMs(attempt: number, base = 500, cap = 60_000) {
  const exp = Math.min(cap, base * 2 ** attempt);
  return Math.floor(Math.random() * exp); // "full jitter"
}
\`\`\`

- Retry only **retryable** errors (timeouts, 429, 5xx). A 400 from the provider (invalid phone number) goes straight to failed.
- After \`maxAttempts\` (e.g. 6), publish to \`notification.dlq\` with the error and attempt history.
- Before sending, check the delivery row: if status is already \`sent\`, acknowledge and skip (redelivered message).
- For the mock SMS provider, pass the \`deliveryId\` as an idempotency header so even a retry after a timeout does not double-send.

Email goes to Mailpit over SMTP (\`nodemailer\`, host \`mailpit\`, port 1025). Open \`http://localhost:8025\` to see what was "sent".`,
    },
    {
      title: "Add rate limiting with Redis",
      detail: `Implement a sliding-window limiter with a sorted set, run atomically in a Lua script so concurrent workers cannot race:

\`\`\`ts
const SLIDING_WINDOW = \`
local key, now, window, limit = KEYS[1], tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3])
redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
if redis.call('ZCARD', key) >= limit then return 0 end
redis.call('ZADD', key, now, ARGV[4])
redis.call('PEXPIRE', key, window)
return 1\`;
\`\`\`

Key format: \`rl:sms:{userId}\`. When a user is over the limit, decide per type: drop (marketing), delay (digest), or always send (security). Add a second, global limiter per provider to respect its API quota.`,
    },
    {
      title: "Real-time in-app delivery via a WebSocket gateway",
      detail: `The in-app worker writes the notification to an \`inbox\` table and publishes to a Redis pub/sub channel \`inbox:{userId}\`. The gateway (NestJS \`@WebSocketGateway\` with Socket.IO) subscribes and pushes to connected sockets.

- Authenticate the socket handshake with a JWT; join the socket to room \`user:{id}\`.
- Use the **Socket.IO Redis adapter** so multiple gateway replicas can reach any user.
- On reconnect, the client sends its last seen notification id; the gateway replays missed ones from Postgres. Pub/sub alone is fire-and-forget and loses messages while a client is offline.
- Expose \`GET /v1/inbox?cursor=\` (cursor pagination) and \`POST /v1/inbox/:id/read\`.`,
    },
    {
      title: "Observability: metrics, logs and traces",
      detail: `- Expose \`/metrics\` from every service with \`prom-client\`: \`notifications_ingested_total\`, \`deliveries_total{channel,status}\`, \`delivery_latency_seconds\` (histogram from \`createdAt\` to sent), \`dlq_messages_total\`.
- Track **consumer lag** per group (Redpanda exposes it; or use \`kafka-lag-exporter\`).
- Log JSON with \`pino\` and include \`notificationId\` and \`traceId\` on every line; propagate the trace id in message headers.
- Build a Grafana dashboard and define two alerts: DLQ depth > 0 for 5 min, p95 email latency > 30s.`,
    },
    {
      title: "Load test, chaos test and deploy to Kubernetes",
      detail: `Write a k6 script that posts 500 req/s for 5 minutes with 5% duplicate idempotency keys. Then:

1. Kill a worker container mid-run (\`docker compose kill email-worker\`) and restart it.
2. Make the mock SMS provider fail 30% of requests.
3. Assert afterwards with SQL: no \`(notification_id, channel)\` was sent twice, and every delivery is \`sent\`, \`failed\` or in the DLQ.

Finally, deploy to a local **kind** or **k3d** cluster with one Deployment per service and a **HorizontalPodAutoscaler** for the email worker (scale on CPU, or on consumer lag with KEDA as a stretch).

\`\`\`bash
kind create cluster --name notify
kubectl apply -k deploy/k8s/overlays/local
\`\`\``,
    },
  ],
  starter: `### Folder structure

\`\`\`text
notification-system/
├── apps/
│   ├── api/              # NestJS: ingestion, preferences, status, inbox REST
│   ├── outbox-relay/     # polls outbox, publishes to broker
│   ├── router/           # preferences + templates + fan-out
│   ├── worker-email/     # nodemailer → Mailpit
│   ├── worker-sms/       # → mock-sms-provider
│   ├── worker-push/      # → mock-push-provider
│   ├── worker-inapp/     # inbox table + Redis pub/sub
│   ├── ws-gateway/       # Socket.IO + Redis adapter
│   └── mock-providers/   # fake SMS/push HTTP APIs with configurable failure rate
├── libs/
│   ├── contracts/        # event types + zod schemas
│   └── messaging/        # broker client, retry/backoff, idempotency helpers
├── deploy/
│   ├── docker-compose.yml
│   └── k8s/              # kustomize base + overlays/local
├── load/k6-notify.js
└── package.json          # npm workspaces
\`\`\`

### Commands

\`\`\`bash
npm install
docker compose -f deploy/docker-compose.yml up -d   # postgres, redis, redpanda, mailpit
npm run migrate                                      # SQL migrations
npm run dev --workspaces                             # all services in watch mode
k6 run load/k6-notify.js
\`\`\`

### Libraries

- **NestJS** — module system and DI make it easy to share messaging and config across many small services.
- **kafkajs** (Redpanda) or **amqplib** (RabbitMQ) — broker clients; Redpanda gives you partitions and consumer groups without running ZooKeeper.
- **ioredis** — rate limiting (Lua scripts), preference cache, pub/sub.
- **nodemailer** — SMTP to Mailpit.
- **handlebars** — channel templates.
- **zod** — validate every event at the consumer boundary.
- **prom-client** + **pino** — metrics and structured logs.

> [!INFO]
> Everything is free and local: Mailpit replaces an email provider, the mock providers replace Twilio/FCM, and kind/k3d replaces a managed Kubernetes cluster.`,
  acceptanceCriteria: [
    "`POST /v1/notifications` returns `202` and the same request repeated with the same `idempotencyKey` returns the original notification without creating a new one",
    "A user who opted out of SMS for a type receives that notification on their other enabled channels only",
    "Emails appear in the Mailpit inbox rendered from the correct template version",
    "With the mock SMS provider failing 30% of requests, every SMS is eventually `sent` or lands in the DLQ after the max attempts, and none is sent twice",
    "Killing and restarting any worker during a load test causes no lost and no duplicate deliveries (verified by SQL query)",
    "Per-user SMS rate limit is enforced across 3 concurrent worker replicas",
    "An in-app notification reaches a connected browser in under 1 second and is replayed after reconnect if the client was offline",
    "The Grafana dashboard shows throughput, p95 latency per channel, retry rate and DLQ depth",
    "All services run on a local kind/k3d cluster from a single `kubectl apply -k` command",
  ],
  testing: [
    "Unit tests: backoff calculation, preference/quiet-hours resolution (timezones, DST edge), template rendering, retryable-error classification",
    "Integration tests with Testcontainers (Postgres, Redis, Redpanda): outbox relay publishes exactly the committed rows; idempotent consumer ignores a redelivered message",
    "Rate limiter test: 20 parallel calls against a limit of 5 allow exactly 5",
    "Contract tests: every published event validates against its zod schema in `libs/contracts`",
    "End-to-end test: post a notification, assert email in Mailpit API (`GET /api/v1/messages`), in-app message on a Socket.IO test client",
    "k6 load test at 500 req/s with thresholds: `http_req_duration p(95) < 200ms` for the API and zero 5xx",
    "Chaos test script that kills workers and asserts no duplicate `(notification_id, channel)` rows were sent",
  ],
  architecture: `### Components and data flow

\`\`\`text
 Product services
       │ POST /v1/notifications (idempotencyKey)
       ▼
 ┌──────────────┐  1 tx   ┌───────────────────────────┐
 │   API (Nest) │ ──────▶ │ Postgres: notifications + │
 └──────────────┘         │ outbox, deliveries, inbox │
                          └─────────────┬─────────────┘
                                        │ poll (SKIP LOCKED)
                                 ┌──────▼───────┐
                                 │ outbox-relay │
                                 └──────┬───────┘
                       topic notification.requested (key = userId)
                                 ┌──────▼───────┐   Redis: prefs cache
                                 │    router    │◀──────────────────
                                 └──┬───┬───┬──┬┘
            notification.email ─────┘   │   │  └──── notification.inapp
                 notification.sms ──────┘   └─ notification.push
   ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────┐
   │ email wk │  │  sms wk  │  │ push wk  │  │  inapp wk  │──▶ Redis pub/sub
   └────┬─────┘  └────┬─────┘  └────┬─────┘  └────────────┘          │
     Mailpit     mock SMS API  mock push API                  ┌──────▼─────┐
        failures after N attempts ──▶ notification.dlq        │ ws-gateway │──▶ browsers
                                                              └────────────┘
\`\`\`

### Data model

| Table | Key columns | Purpose |
|---|---|---|
| \`notifications\` | \`id\`, \`user_id\`, \`type\`, \`idempotency_key UNIQUE\` | One row per request |
| \`outbox\` | \`id\`, \`topic\`, \`key\`, \`payload\`, \`published_at\` | Reliable publishing |
| \`deliveries\` | \`id\`, \`notification_id\`, \`channel\`, \`status\`, \`attempts\`, UNIQUE(\`notification_id\`, \`channel\`) | Per-channel state, idempotency |
| \`preferences\` | \`user_id\`, \`type\`, \`channel\`, \`enabled\`, \`quiet_start\`, \`quiet_end\`, \`tz\` | Routing rules |
| \`templates\` | \`type\`, \`channel\`, \`version\`, \`body\` | Versioned templates |
| \`inbox\` | \`id\`, \`user_id\`, \`title\`, \`body\`, \`read_at\` | In-app feed |

### Guarantees

- **Ingestion → broker:** outbox gives at-least-once.
- **Broker → worker:** consumer commits offsets *after* updating the delivery row; redeliveries are skipped by status check.
- **Worker → provider:** provider-side idempotency key = \`deliveryId\`.`,
  challenges: [
    "Replace the CPU-based HPA with KEDA scaling on Redpanda consumer lag",
    "Add a digest mode that batches low-priority notifications into one hourly email per user",
    "Implement priority lanes (separate topics and worker pools for security vs marketing) and prove marketing floods cannot delay security notifications",
    "Add OpenTelemetry tracing across HTTP and broker hops and view traces in Jaeger",
    "Support multi-region active-passive failover with a replicated broker and document the RPO/RTO",
    "Swap Redpanda for RabbitMQ behind the `libs/messaging` interface without changing worker code",
  ],
  estimatedHours: 70,
};

export default notificationSystem;
