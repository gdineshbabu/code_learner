import type { Project } from "@/types/content";

const multiServiceApp: Project = {
  slug: "multi-service-app",
  title: "Multi-Service Application (Microservices Done Right)",
  difficulty: "expert",
  tier: "expert",
  summary:
    "Split a project-management product into independently deployable services with an API gateway, GraphQL federation, async events, per-service databases, distributed tracing and a full CI/CD pipeline.",
  description: `Microservices are easy to start and hard to get right. This project makes you feel both sides: you will build a small project-management product (think a mini Linear/Jira) as **four services** with their own databases, then solve the problems that only appear once you split a system — cross-service queries, data duplication, partial failures, versioned contracts, distributed debugging and independent deployments.

Services:

- **identity** (NestJS + Postgres): users, organisations, JWT issuing (with a JWKS endpoint).
- **projects** (NestJS + Postgres): projects, issues, comments.
- **activity** (Node.js + Postgres): an activity feed built purely from events.
- **files** (Express + MinIO): attachments via presigned URLs.

A **GraphQL gateway** (Apollo Federation or GraphQL Mesh) gives the Next.js frontend one schema, while services talk to each other asynchronously through **RabbitMQ**.

All infrastructure is local and free: RabbitMQ, MinIO (S3 API), Jaeger (tracing), Prometheus/Grafana, a **kind** cluster, and a **local container registry** for CI images.

> [!NOTE]
> A good outcome includes a written argument for *where you would not split*. Knowing the cost of a service boundary is the senior-level skill this project trains.`,
  technologies: [
    "NestJS",
    "Express",
    "TypeScript",
    "GraphQL (Apollo Federation)",
    "Next.js",
    "PostgreSQL (one database per service)",
    "RabbitMQ",
    "MinIO",
    "OpenTelemetry + Jaeger",
    "Docker",
    "Kubernetes (kind) + Helm",
    "GitHub Actions (or act locally)",
  ],
  courses: ["system-design", "nestjs", "express", "graphql", "nextjs", "postgresql", "docker", "kubernetes", "cicd", "git", "software-engineering"],
  objectives: [
    "Identify service boundaries from the domain and justify them in writing",
    "Expose a unified API through GraphQL federation while keeping each service's schema independent",
    "Use asynchronous events for cross-service data propagation and handle eventual consistency in the UI",
    "Secure service-to-service and client-to-service calls with JWTs verified via JWKS",
    "Trace a single request across services with OpenTelemetry and correlate logs by trace id",
    "Version contracts (events and GraphQL) and test them with consumer-driven contract tests",
    "Build a monorepo CI/CD pipeline that only builds, tests and deploys services that changed",
  ],
  features: [
    "Sign-up, organisations and role-based membership (owner, member, viewer)",
    "Projects with issues (status, assignee, priority, labels) and threaded comments",
    "Federated GraphQL schema: `Issue.assignee` resolved by identity, `Issue.attachments` by files",
    "Activity feed per project built from `issue.created`, `issue.updated`, `comment.added` events",
    "File attachments uploaded directly to MinIO using presigned URLs",
    "Graceful degradation: if the activity service is down, the issue page still loads with a feed placeholder",
    "Distributed tracing across gateway → services → RabbitMQ → consumers, visible in Jaeger",
    "Per-service health, readiness and metrics endpoints",
    "CI pipeline with affected-only builds, contract tests, image builds and Helm deploy to kind",
  ],
  steps: [
    {
      title: "Define boundaries and contracts first",
      detail: `Start from the domain, not the tech. Draw a context map and decide which data each service **owns** (writes) and which it only **references** by id.

| Service | Owns | References |
|---|---|---|
| identity | users, orgs, memberships | — |
| projects | projects, issues, comments | userId, orgId, fileId |
| activity | feed entries (denormalised) | everything, via events |
| files | file metadata, object keys | ownerId, issueId |

Write the event contracts as versioned JSON Schemas (or zod) in \`packages/contracts\`, e.g. \`issue.updated.v1\` with \`{ issueId, projectId, changes: { field, from, to }[], actorId, occurredAt }\`.

> [!WARNING]
> If two services need to write the same table, the boundary is wrong. Shared databases are the most common way "microservices" end up as a distributed monolith.`,
    },
    {
      title: "Build the identity service and JWT/JWKS auth",
      detail: `Identity issues short-lived access tokens (15 min) signed with an **RS256** private key and publishes the public key at \`/.well-known/jwks.json\`. Every other service verifies tokens locally with the JWKS (cached), so no service has to call identity on each request.

\`\`\`ts
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwks = createRemoteJWKSet(new URL("http://identity/.well-known/jwks.json"));
export async function verify(token: string) {
  const { payload } = await jwtVerify(token, jwks, { issuer: "identity", audience: "app" });
  return payload as { sub: string; orgId: string; role: "owner" | "member" | "viewer" };
}
\`\`\`

Put \`orgId\` and \`role\` in the token so authorization checks are local. Pitfall: role changes take effect only when the token expires — keep the TTL short and document it.`,
    },
    {
      title: "Build the projects service with an outbox",
      detail: `Projects is the core write service. Every mutation writes the row and an \`outbox\` event in one transaction; a relay publishes to RabbitMQ (topic exchange \`domain\`, routing key \`issue.updated.v1\`).

Expose a federated GraphQL subgraph:

\`\`\`graphql
type Issue @key(fields: "id") {
  id: ID!
  title: String!
  status: IssueStatus!
  assignee: User
  project: Project!
}
type User @key(fields: "id", resolvable: false) { id: ID! }
\`\`\`

The projects service only returns \`{ __typename: "User", id }\`; the gateway asks identity to resolve the rest. Use optimistic concurrency (\`version\` column, \`UPDATE ... WHERE id = $1 AND version = $2\`) so two users editing the same issue do not silently overwrite each other.`,
    },
    {
      title: "Build the activity service from events only",
      detail: `Activity has no synchronous dependencies: it consumes events and writes a denormalised feed (including the actor's display name, which it caches from \`user.updated\` events).

- Bind a durable queue \`activity.q\` to \`issue.*.v1\` and \`comment.*.v1\`.
- Consumers must be **idempotent**: store processed \`eventId\`s in a table with a unique constraint and skip duplicates.
- Out-of-order events: include \`occurredAt\` and a per-aggregate \`sequence\`; ignore an update older than what you already stored.
- Failed messages go to a dead-letter exchange after 5 attempts.

Provide a \`replay\` script that rebuilds the feed from the projects service's outbox history — proving the read model is disposable.`,
    },
    {
      title: "Build the files service with presigned uploads",
      detail: `The browser should never stream large files through your services. Flow:

1. Client calls \`createUpload(issueId, filename, size, contentType)\` mutation.
2. Files service validates (size limit, allowed types, user can access the issue — ask projects via a cached internal call), creates a \`pending\` row and returns a presigned PUT URL from **MinIO**.
3. Client uploads directly to MinIO.
4. MinIO bucket notification (or a client \`completeUpload\` call) marks the row \`ready\`.

\`\`\`ts
const s3 = new S3Client({ endpoint: "http://minio:9000", region: "us-east-1", forcePathStyle: true,
  credentials: { accessKeyId: "minio", secretAccessKey: "minio123" } });
const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket: "attachments", Key: key, ContentType: type }), { expiresIn: 300 });
\`\`\``,
    },
    {
      title: "Compose the gateway and handle partial failure",
      detail: `Run Apollo Gateway/Router with the three subgraphs. Forward the user's \`Authorization\` header to subgraphs.

Resilience rules:

- Timeouts on every subgraph call (e.g. 2s) — no unbounded waits.
- Make non-critical fields **nullable** (\`Issue.activity\`), so if activity is down the gateway returns \`null\` plus an error entry instead of failing the whole query.
- Use DataLoader in each subgraph to batch entity lookups and avoid N+1 (\`_entities\` with 50 users → one SQL query).
- Circuit breaker (\`opossum\`) around internal REST calls such as files → projects access checks.

On the Next.js side, render the feed section with a Suspense boundary and an inline "Activity unavailable" fallback.`,
    },
    {
      title: "Add tracing, logs and metrics",
      detail: `Use the OpenTelemetry Node SDK with auto-instrumentation for HTTP, Express/Nest, pg and amqplib. Propagate \`traceparent\` in RabbitMQ message headers so the consumer span becomes a child of the producer span.

\`\`\`ts
// tracing.ts — imported before anything else
const sdk = new NodeSDK({
  serviceName: process.env.SERVICE_NAME,
  traceExporter: new OTLPTraceExporter({ url: "http://jaeger:4318/v1/traces" }),
  instrumentations: [getNodeAutoInstrumentations()],
});
sdk.start();
\`\`\`

Add the trace id to every pino log line. Acceptance check: update an issue in the UI, then open Jaeger and see one trace spanning gateway → projects → RabbitMQ → activity.`,
    },
    {
      title: "Containerise, package with Helm and deploy to kind",
      detail: `One multi-stage Dockerfile per service. A Helm **library chart** holds the common Deployment/Service/probes template; each service has a small values file.

\`\`\`bash
kind create cluster --config deploy/kind.yaml
docker run -d -p 5001:5000 --name kind-registry registry:2   # local registry
helm upgrade --install projects deploy/charts/service -f deploy/values/projects.yaml
\`\`\`

Run database migrations as a Kubernetes **Job** (or Helm pre-upgrade hook), never on app startup with multiple replicas racing. Secrets come from Kubernetes Secrets created from a local \`.env\`, never committed.`,
    },
    {
      title: "Build the CI/CD pipeline",
      detail: `In GitHub Actions (run locally with \`act\` if you like):

1. Detect affected services (\`turbo run build --filter=...[origin/main]\` or path filters).
2. Lint, type-check and unit test affected packages.
3. Run **contract tests**: Pact consumer tests in the gateway/activity; provider verification in projects.
4. Build and push images tagged with the commit SHA to the local registry.
5. Deploy to kind with \`helm upgrade --atomic\` (auto-rollback on failed readiness).
6. Run a smoke test against the gateway.

Version rule: never remove or rename an event field in place — publish \`v2\` alongside \`v1\` until all consumers migrate.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
multi-service-app/
├── apps/
│   ├── web/              # Next.js frontend
│   ├── gateway/          # Apollo Gateway / Router config
│   ├── identity/         # NestJS + Postgres (db: identity)
│   ├── projects/         # NestJS + Postgres (db: projects) + outbox relay
│   ├── activity/         # Node.js consumer + Postgres (db: activity)
│   └── files/            # Express + MinIO
├── packages/
│   ├── contracts/        # event schemas, versioned
│   ├── auth/             # JWKS verification helpers
│   └── telemetry/        # OpenTelemetry + pino setup
├── deploy/
│   ├── docker-compose.yml
│   ├── kind.yaml
│   ├── charts/service/   # Helm library chart
│   └── values/
├── .github/workflows/ci.yml
└── turbo.json
\`\`\`

### Commands

\`\`\`bash
npm install
docker compose -f deploy/docker-compose.yml up -d   # 4x postgres dbs, rabbitmq, minio, jaeger, prometheus, grafana
npm run db:migrate --workspaces
npx turbo dev
open http://localhost:16686    # Jaeger UI
\`\`\`

### Libraries

- **Turborepo** — task caching and "affected" builds in the monorepo.
- **@apollo/subgraph / @apollo/gateway** — federation; each service owns its part of the schema.
- **amqplib** — RabbitMQ topic exchanges, DLX for poison messages.
- **jose** — JWT signing and JWKS verification.
- **@aws-sdk/client-s3** + **s3-request-presigner** against **MinIO**.
- **@opentelemetry/sdk-node** — tracing; **opossum** — circuit breaker; **dataloader** — batching.
- **Pact** — consumer-driven contract tests.

> [!INFO]
> Everything runs locally: MinIO replaces S3, kind + a local registry replace a cloud cluster and registry, Jaeger replaces a hosted APM.`,
  acceptanceCriteria: [
    "Each service has its own database and no service reads another service's tables",
    "One GraphQL query from the frontend returns an issue with its assignee (identity), attachments (files) and activity (activity)",
    "Stopping the activity service still lets the issue page load, with the feed shown as unavailable",
    "Delivering the same event twice to activity produces exactly one feed entry",
    "Concurrent edits to the same issue are detected (version conflict) instead of silently overwritten",
    "Attachments upload directly to MinIO via presigned URL; files over the size limit are rejected before upload",
    "A single trace in Jaeger spans gateway, projects, RabbitMQ and the activity consumer",
    "Changing only the files service causes CI to build, test and deploy only the files service",
    "`helm upgrade --atomic` rolls back automatically when a deployment fails readiness checks",
  ],
  testing: [
    "Unit tests per service for domain logic (status transitions, permission checks, version conflicts)",
    "Integration tests with Testcontainers for each service's database and RabbitMQ publishing/consuming",
    "Consumer-driven contract tests (Pact) for gateway ↔ subgraphs and activity ↔ event schemas",
    "Idempotency test: replay a batch of events twice and compare feed snapshots",
    "E2E Playwright test: sign up → create project → create issue → upload attachment → see activity entry",
    "Smoke test in CI against the deployed kind cluster",
    "Fault-injection test: stop one service and assert the gateway returns partial data with errors, not a 500",
  ],
  architecture: `### Runtime view

\`\`\`text
                    Next.js web
                        │ GraphQL
                 ┌──────▼──────┐
                 │   Gateway   │  (federation, auth header forwarding)
                 └─┬────┬────┬─┘
        ┌──────────┘    │    └───────────┐
 ┌──────▼─────┐  ┌──────▼─────┐   ┌──────▼─────┐      ┌───────────┐
 │  identity  │  │  projects  │   │   files    │─────▶│   MinIO   │
 │  PG: idn   │  │  PG: prj   │   │  PG: files │      └───────────┘
 └──────┬─────┘  └──────┬─────┘   └────────────┘
        │ user.*        │ outbox → issue.*, comment.*
        └───────┬───────┘
         ┌──────▼──────┐  topic exchange "domain"
         │  RabbitMQ   │──── DLX ──▶ dead letters
         └──────┬──────┘
         ┌──────▼──────┐
         │  activity   │  PG: act (feed, processed_events)
         └─────────────┘
   All services ──OTLP──▶ Jaeger     /metrics ──▶ Prometheus ──▶ Grafana
\`\`\`

### Communication rules

| From → To | Style | Why |
|---|---|---|
| Web → services | GraphQL via gateway | One schema, one auth point |
| Gateway → subgraphs | HTTP, timeouts | Query-time composition |
| projects → activity | Events (async) | Activity must not slow down writes |
| files → projects | Internal REST + circuit breaker | Access check needs fresh data |
| Any → identity | JWKS (cached), no per-request calls | Avoid a single point of failure |`,
  challenges: [
    "Replace RabbitMQ with NATS JetStream behind the same messaging interface",
    "Add a service mesh (Linkerd) for mTLS between services and compare with app-level JWTs",
    "Implement canary releases with Argo Rollouts on kind and automatic rollback on error-rate metrics",
    "Merge two services back into a modular monolith and measure latency and complexity before/after",
    "Add GraphQL subscriptions for live issue updates across gateway replicas",
  ],
  estimatedHours: 75,
};

export default multiServiceApp;
