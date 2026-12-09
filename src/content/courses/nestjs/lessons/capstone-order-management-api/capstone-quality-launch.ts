import type { Lesson } from "@/types/content";

const capstoneQualityLaunch: Lesson = {
  slug: "capstone-quality-launch",
  title: "Capstone Part 3: Testing, Hardening, Observability and Launch",
  level: "expert",
  minutes: 70,
  summary: "Prove Orderly works and keep it working: a test suite that covers domain rules, database invariants and full checkout flows, a security review, observability with SLOs, a production deployment pipeline and the first extraction to a microservice.",
  objectives: [
    "Design a test suite for the capstone: pure domain tests, integration tests on real PostgreSQL, e2e flows and a concurrency test",
    "Run a structured security review of the API against the OWASP API Security Top 10",
    "Instrument the service with logs, metrics and traces tied to SLOs and error budgets",
    "Ship with a CI/CD pipeline, migration job, health probes and rolling deploys",
    "Extract notifications into a microservice without changing the orders code path",
  ],
  keyConcepts: ["Test pyramid", "Testcontainers", "Concurrency test", "Contract test", "OWASP API Top 10", "SLO / SLI", "Error budget", "RED metrics", "Migration job", "Strangler extraction"],

  what: `Parts 1 and 2 produced a working design and write path. Part 3 is what turns a working program into a **production service**:

- **Verification**: a layered test suite where each layer catches a different class of bug, including a test that fires concurrent checkouts at the last units of stock and asserts no overselling.
- **Hardening**: a checklist-driven security review mapped to the OWASP API Security Top 10 (2023), with each item traced to the code or configuration that addresses it.
- **Observability**: structured logs with request and order ids, RED metrics (rate, errors, duration) per endpoint, business metrics (orders placed, payment failures), distributed traces, and **Service Level Objectives** with alerting on error-budget burn.
- **Delivery**: a pipeline that lints, tests, builds an image, runs migrations as a separate job and rolls out with readiness probes; plus a runbook for the incidents you can predict.
- **Evolution**: extracting the notifications module into its own Nest microservice consuming the same events.`,

  why: `Teams rarely fail because they could not write the endpoint; they fail because a deploy broke checkout and nobody noticed for an hour, a refactor reintroduced an IDOR, or a migration locked the orders table at peak time. The practices in this lesson give fast, specific feedback at each stage: a unit test fails in milliseconds when a transition rule breaks, the concurrency test fails when someone "simplifies" the stock update, the readiness probe keeps a broken pod out of rotation, and the SLO alert pages someone when real customers are affected, not when a single request fails.`,

  how: `The capstone applies the tools from Module 10 in a specific order:

1. **Domain unit tests** for \`nextStatus\`, \`priceOrder\` and money helpers (no Nest, no database).
2. **Service tests** with \`Test.createTestingModule\` overriding external adapters (payment provider, S3, mailer) with fakes.
3. **Integration tests** against a real PostgreSQL 17 started by Testcontainers, with migrations applied, to verify constraints, conditional updates and transactions, the things mocks cannot prove.
4. **E2E tests** with supertest against the full app (\`app.init()\`): register → login → place order → signed webhook → status PAID → staff ship → e-mail job enqueued.
5. **Security review** item by item, adding a regression test for every finding.
6. **Instrumentation** with OpenTelemetry auto-instrumentation (HTTP, Prisma, ioredis, BullMQ spans) and pino logs carrying the trace id.
7. **Pipeline and deploy**: image build, \`prisma migrate deploy\` as a pre-deploy job, rolling update gated by readiness, automatic rollback on failed health checks.`,

  subtopics: [
    {
      title: "The test suite, layer by layer",
      body: `| Layer | Tool | What it proves | Example in Orderly |
|---|---|---|---|
| Domain unit | Jest/Vitest, no Nest | Business rules | \`nextStatus(PAID, ship, customer)\` throws Forbidden |
| Service | \`Test.createTestingModule\` + fakes | Orchestration, error mapping | Payment provider timeout → order stays PENDING, 502 |
| Integration | Testcontainers PostgreSQL 17 | SQL, constraints, transactions | Duplicate \`Idempotency-Key\` returns the same order |
| Concurrency | Integration + \`Promise.all\` | Invariants under races | 20 buyers, 5 units → exactly 5 orders, stock 0 |
| E2E | supertest on the full app | Wiring: guards, pipes, filters | Customer B gets 404 for customer A's order |
| Contract | Snapshot of OpenAPI JSON / event schemas | Compatibility | CI fails if a response field is removed |

Every bug found in review or production gets a test at the **lowest layer that can reproduce it**.`,
      code: {
        language: "typescript",
        filename: "test/orders.concurrency.int-spec.ts",
        code: `it("never oversells under concurrent checkouts", async () => {
  const product = await prisma.product.create({ data: { sku: "LAST-5", name: "Limited", priceCents: 1000, stock: 5 } });
  const buyers = await Promise.all(Array.from({ length: 20 }, (_, i) => createCustomer(\`buyer\${i}\`)));

  const results = await Promise.allSettled(
    buyers.map((b) => orders.place(b.id, { items: [{ productId: product.id, quantity: 1 }] }, randomUUID())),
  );

  const ok = results.filter((r) => r.status === "fulfilled").length;
  const conflicts = results.filter((r) => r.status === "rejected" && r.reason instanceof ConflictException).length;
  expect(ok).toBe(5);
  expect(conflicts).toBe(15);
  expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(0);
});`,
      },
    },
    {
      title: "Security review against the OWASP API Security Top 10 (2023)",
      body: `| Risk | Orderly control | Regression test |
|---|---|---|
| API1 Broken Object Level Authorization | Queries scoped by actor; 404 for others' orders; room join re-checks ownership | Customer B → \`GET /orders/{A's id}\` = 404 |
| API2 Broken Authentication | argon2id, 15-min access tokens, refresh rotation, login throttling | Replayed refresh token revokes family |
| API3 Broken Object Property Level Authorization | \`whitelist + forbidNonWhitelisted\`; response DTOs with \`@Expose\` allow-list | \`POST /orders\` with \`totalCents\` → 400; no \`passwordHash\` in any response |
| API4 Unrestricted Resource Consumption | Throttler (Redis store), max page size 100, upload size limits, body size limit | 101st request in window → 429 |
| API5 Broken Function Level Authorization | Global guards; \`@Public()\` explicit; PoliciesGuard on staff routes | Customer → \`POST /orders/:id/ship\` = 403 |
| API6 Unrestricted Access to Sensitive Business Flows | Idempotency keys, per-customer checkout throttling, pending-order expiry | 6 checkouts/min from one user → 429 |
| API7 SSRF | No user-supplied URLs fetched; S3 keys built server-side | Image URL field rejected |
| API8 Security Misconfiguration | helmet, strict CORS allow-list, Swagger disabled or protected in prod, generic 500s | Prod build exposes no \`/docs\` |
| API9 Improper Inventory Management | Versioned routes, OpenAPI published, old versions sunset with \`Deprecation\` headers | Contract test |
| API10 Unsafe Consumption of APIs | Webhook HMAC + timestamp; amount checked against order; timeouts on provider calls | Tampered webhook → 400 |`,
    },
    {
      title: "Observability: logs, metrics, traces and SLOs",
      body: `- **Logs**: JSON via nestjs-pino, one line per request with \`reqId\`, \`userId\`, \`route\`, \`status\`, \`durationMs\`; domain logs include \`orderId\` and \`eventId\`. Redact \`authorization\`, cookies and \`password\` fields.
- **Metrics**: RED per route (\`http_server_duration\` histogram from OpenTelemetry), queue depth and job failures per BullMQ queue, outbox lag (\`now() - min(createdAt) where publishedAt is null\`), business counters (\`orders_placed_total\`, \`payments_failed_total\`).
- **Traces**: one trace spans HTTP → Prisma → outbox; the relay and workers continue it by storing \`traceparent\` in the event payload.
- **SLOs**: *99.9 % of \`POST /orders\` succeed (non-5xx) over 30 days* and *95 % of \`GET /orders/:id\` under 200 ms*. A 99.9 % target leaves an **error budget** of 0.1 % of requests; alert when the budget burns fast (e.g. 14× the sustainable rate over 1 hour), not on every error.`,
    },
    {
      title: "Delivery: pipeline, migrations and rollout",
      body: `1. **CI** on every pull request: \`npm ci\`, lint, type-check, unit + integration tests (Testcontainers in the CI runner), e2e tests, OpenAPI contract diff, \`npm audit --omit=dev\`.
2. **Build** a multi-stage image (\`node:24-slim\`, non-root, \`NODE_ENV=production\`, only \`dist\`, \`node_modules\` for production and the Prisma engine), tag with the git SHA, scan it.
3. **Migrate** with \`prisma migrate deploy\` as a Kubernetes \`Job\` (or CI step) **before** the rollout. Migrations follow expand/contract so old and new pods both work during the rollout.
4. **Roll out** API and worker Deployments separately. Readiness checks PostgreSQL and Redis; liveness only checks the event loop is responsive. \`terminationGracePeriodSeconds\` exceeds the time workers need to finish the current job; \`enableShutdownHooks()\` closes the HTTP server, BullMQ workers and Prisma in order.
5. **Verify** with a smoke test (synthetic checkout against a test product with a provider sandbox), then watch SLO dashboards; roll back automatically on failed probes or burn-rate alerts.`,
    },
    {
      title: "Extracting notifications into a microservice",
      body: `Because e-mails are already triggered by outbox events, extraction does not touch the orders code:

1. Create \`apps/notifications\` in the Nest monorepo; move \`NotificationsModule\` there and bootstrap it with \`NestFactory.createMicroservice\` on the chosen transport (RabbitMQ or NATS), or keep it as a BullMQ worker app reading the same queue.
2. Change the outbox relay to publish \`order.*\` events to the broker with \`client.emit()\` (\`@EventPattern\` in the consumer), keeping the event id for idempotency.
3. Run both consumers in parallel briefly with the new one in "dry-run" mode, compare, then remove the old processor (a small **strangler** step).
4. Version the event schemas (\`order.paid.v1\`) in a shared \`libs/contracts\` package and add contract tests on both sides.`,
    },
  ],

  syntax: {
    body: "The e2e test bootstrap mirrors `main.ts` so that global pipes, guards, filters and raw body behave exactly as in production.",
    code: {
      language: "typescript",
      filename: "test/checkout.e2e-spec.ts",
      code: `describe("Checkout (e2e)", () => {
  let app: INestApplication;
  let mail: FakeMailer;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PAYMENT_PROVIDER).useClass(FakePaymentProvider)
      .overrideProvider(MAILER).useClass(FakeMailer)
      .compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    configureApp(app);                         // same function main.ts uses: prefix, pipes, filters
    await app.init();
    mail = app.get(MAILER);
  });
  afterAll(() => app.close());

  it("places, pays and ships an order", async () => {
    const token = await loginAs(app, "customer@example.com");
    const placed = await request(app.getHttpServer())
      .post("/api/v1/orders").set("Authorization", \`Bearer \${token}\`).set("Idempotency-Key", randomUUID())
      .send({ items: [{ productId: seed.keyboard.id, quantity: 1 }] })
      .expect(201);

    await sendSignedWebhook(app, { type: "payment.succeeded", orderId: placed.body.id, amount: placed.body.totalCents });
    await drainQueues(app);                      // run outbox relay + workers synchronously

    const staff = await loginAs(app, "staff@example.com");
    await request(app.getHttpServer()).post(\`/api/v1/orders/\${placed.body.id}/ship\`).set("Authorization", \`Bearer \${staff}\`).expect(200);
    expect(mail.sent.map((m) => m.template)).toEqual(["order-paid", "order-shipped"]);
  });
});`,
    },
  },

  examples: [
    {
      id: "concurrency-model",
      title: "Modelling the concurrency test: 20 buyers, 5 units",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let stock = 5;
const tick = () => new Promise((r) => setTimeout(r, 0));

// Buggy: read, await (I/O), then write
async function placeReadThenWrite() {
  const seen = stock;
  await tick();
  if (seen < 1) throw new Error("409");
  stock = seen - 1;
}

// Correct: check-and-decrement in one atomic step (like UPDATE ... WHERE stock >= 1)
async function placeConditional() {
  await tick();
  if (stock < 1) throw new Error("409");
  stock -= 1;
}

async function run(place) {
  stock = 5;
  const results = await Promise.allSettled(Array.from({ length: 20 }, () => place()));
  const ok = results.filter((r) => r.status === "fulfilled").length;
  return { ok, rejected: 20 - ok, stockLeft: stock };
}

console.log("read-then-write:", await run(placeReadThenWrite));
console.log("conditional:    ", await run(placeConditional));`,
      expectedOutput: `read-then-write: { ok: 20, rejected: 0, stockLeft: 4 }
conditional:     { ok: 5, rejected: 15, stockLeft: 0 }`,
      explanation: "All twenty buggy requests read `stock = 5` before any of them writes, so all succeed and the counter ends at 4: twenty orders for five units. The atomic version checks and decrements without an `await` in between, which is what a conditional `UPDATE` gives you inside PostgreSQL. A real concurrency test against the database is what catches someone \"refactoring\" the query back into the first form.",
    },
    {
      id: "error-budget",
      title: "SLO and error-budget burn rate",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `interface Window { requests: number; errors: number }

function burnRate(w: Window, sloTarget: number): number {
  const allowedErrorRatio = 1 - sloTarget;            // 0.001 for 99.9 %
  const errorRatio = w.errors / w.requests;
  return Number((errorRatio / allowedErrorRatio).toFixed(1));
}

function budgetLeft(monthRequests: number, monthErrors: number, sloTarget: number) {
  const budget = Math.floor(monthRequests * (1 - sloTarget));
  return { budget, used: monthErrors, remainingPct: Math.round(((budget - monthErrors) / budget) * 100) };
}

const slo = 0.999;
console.log(burnRate({ requests: 120_000, errors: 60 }, slo));     // a normal hour
console.log(burnRate({ requests: 120_000, errors: 2_400 }, slo));  // a bad deploy
console.log(budgetLeft(50_000_000, 21_000, slo));

const page = (w: Window) => burnRate(w, slo) >= 14.4 ? "PAGE on-call" : "no page";
console.log(page({ requests: 120_000, errors: 60 }), "|", page({ requests: 120_000, errors: 2_400 }));`,
      expectedOutput: `0.5
20
{ budget: 50000, used: 21000, remainingPct: 58 }
no page | PAGE on-call`,
      explanation: "A burn rate of 1 spends the whole monthly budget in exactly 30 days. Paging at about 14× over one hour (a common multi-window rule) means \"at this pace 2 % of the monthly budget is gone in an hour\": severe enough to wake someone, while a single failed request never pages.",
    },
    {
      id: "readiness",
      title: "Health endpoints for API and worker pods",
      level: "advanced",
      language: "typescript",
      filename: "src/health/health.controller.ts",
      code: `@Public()
@Controller("health")
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly prismaHealth: PrismaHealthIndicator,
    private readonly prisma: PrismaService,
    private readonly redis: RedisHealthIndicator,        // custom indicator using ioredis PING
    private readonly outbox: OutboxLagIndicator,         // fails if oldest unpublished event > 60 s
  ) {}

  @Get("live")
  @HealthCheck()
  live() {
    return this.health.check([]);                        // process is up and the event loop responds
  }

  @Get("ready")
  @HealthCheck()
  ready() {
    return this.health.check([
      () => this.prismaHealth.pingCheck("db", this.prisma, { timeout: 1_000 }),
      () => this.redis.isHealthy("redis"),
    ]);
  }

  @Get("deep")                                           // for dashboards and smoke tests, not for probes
  @HealthCheck()
  deep() {
    return this.health.check([() => this.outbox.isHealthy("outbox", { maxLagMs: 60_000 })]);
  }
}`,
      explanation: "Liveness must not depend on PostgreSQL: if the database blips, restarting every pod makes things worse. Readiness removes a pod from the load balancer while its dependencies are down. Outbox lag is a business-level health signal that belongs on dashboards and alerts, not in a probe that would pull every pod out of rotation at once.",
    },
    {
      id: "k8s-deploy",
      title: "Real-world: migration job and API deployment",
      level: "real-world",
      language: "yaml",
      filename: "deploy/orderly.yaml",
      code: `apiVersion: batch/v1
kind: Job
metadata: { name: orderly-migrate-3f9c2e1 }
spec:
  backoffLimit: 0
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: registry.example.com/orderly:3f9c2e1
          command: ["npx", "prisma", "migrate", "deploy"]
          envFrom: [{ secretRef: { name: orderly-db } }]
---
apiVersion: apps/v1
kind: Deployment
metadata: { name: orderly-api }
spec:
  replicas: 3
  strategy: { rollingUpdate: { maxUnavailable: 0, maxSurge: 1 } }
  selector: { matchLabels: { app: orderly-api } }
  template:
    metadata: { labels: { app: orderly-api } }
    spec:
      terminationGracePeriodSeconds: 45
      securityContext: { runAsNonRoot: true }
      containers:
        - name: api
          image: registry.example.com/orderly:3f9c2e1
          args: ["node", "dist/apps/api/main.js"]
          ports: [{ containerPort: 3000 }]
          envFrom: [{ secretRef: { name: orderly-db } }, { configMapRef: { name: orderly-config } }]
          resources:
            requests: { cpu: 250m, memory: 256Mi }
            limits: { memory: 512Mi }
          readinessProbe: { httpGet: { path: /api/health/ready, port: 3000 }, periodSeconds: 5, failureThreshold: 2 }
          livenessProbe: { httpGet: { path: /api/health/live, port: 3000 }, periodSeconds: 10, failureThreshold: 3 }
          lifecycle: { preStop: { sleep: { seconds: 5 } } }`,
      explanation: "The migration runs once per release as a Job, never on every pod start (several pods racing to migrate is a classic outage). `maxUnavailable: 0` keeps capacity during the rollout; readiness gates traffic; the short `preStop` sleep lets the load balancer stop routing before Nest's shutdown hooks close the server. The worker Deployment (`dist/apps/worker/main.js`) is identical without ports and with a longer grace period. The `sleep` lifecycle handler is native since Kubernetes 1.30; on older clusters use an `exec` sleep.",
    },
  ],

  visualization: {
    id: "cicd-pipeline",
    caption: "Follow a commit through lint, tests, image build, scan and deploy. Notice where Orderly's gates sit: integration and concurrency tests before the image is built, the migration job before the rollout, and health checks deciding whether the rollout continues.",
  },

  internals: `### What happens to in-flight work during a rolling deploy

Kubernetes marks the old pod *Terminating*, removes it from Service endpoints (asynchronously) and runs the \`preStop\` hook, then sends **SIGTERM**. With \`enableShutdownHooks()\`, Nest calls \`onModuleDestroy\` → \`beforeApplicationShutdown\` → closes the HTTP server (stops accepting, waits for open requests) → \`onApplicationShutdown\`. \`@nestjs/bullmq\` closes workers, which wait for the active job to finish; Prisma disconnects. If everything has not finished within \`terminationGracePeriodSeconds\`, SIGKILL follows and an active BullMQ job is later detected as **stalled** and retried by another worker, which is why job handlers must be idempotent.

### Why migrations must be backward compatible

During a rollout old and new pods run at the same time against the same schema. Renaming \`totalCents\` in one migration breaks every old pod instantly. Expand/contract does it in steps: add the new column, deploy code that writes both and reads the new one, backfill, deploy code that only uses the new column, then drop the old one in a later release.

### How a trace crosses the queue

The OpenTelemetry HTTP instrumentation starts a span for the request; Prisma and ioredis instrumentation add child spans. When the service writes the outbox row it stores the W3C \`traceparent\` of the active span in the payload; the worker extracts it and starts its span as a child (or link), so one trace shows the request, the relay and the e-mail send.`,

  mistakes: [
    {
      title: "Mocking the database in tests that verify database invariants",
      explanation: "A mocked Prisma client happily \"succeeds\" twenty times for five units. Constraints, conditional updates and transactions can only be verified against real PostgreSQL (Testcontainers makes this cheap).",
    },
    {
      title: "Running migrations on application start",
      explanation: "With several replicas, pods race to migrate, the first slow migration fails readiness for all of them, and a failed migration blocks every restart. Run `prisma migrate deploy` once per release as a separate job.",
      wrong: { language: "dockerfile", code: `CMD npx prisma migrate deploy && node dist/main.js` },
      right: { language: "dockerfile", code: `CMD ["node", "dist/apps/api/main.js"]   # migrations run in a pre-deploy Job` },
    },
    {
      title: "Database checks in the liveness probe",
      explanation: "A short database outage then restarts every pod simultaneously, turning a blip into a full outage with cold caches. Liveness checks the process; readiness checks dependencies.",
    },
    {
      title: "Alerting on every 5xx",
      explanation: "Single errors page people for nothing and train them to ignore alerts. Alert on SLO burn rate, and use dashboards for individual errors.",
    },
  ],

  bestPractices: [
    "Test each rule at the lowest layer that can prove it; keep one concurrency test per invariant that matters financially.",
    "Bootstrap e2e tests with the same `configureApp()` function as `main.ts` so pipes, filters and options match production.",
    "Add a regression test for every security finding and every production incident.",
    "Define SLOs for checkout and order reads; alert on error-budget burn rate, not on individual errors.",
    "Run migrations as a separate, once-per-release step and keep them expand/contract compatible.",
    "Deploy API and workers as separate processes with their own scaling, probes and grace periods.",
  ],

  interview: [
    {
      question: "How would you test that an order API never oversells?",
      answer: "With an integration test against a real PostgreSQL instance (Testcontainers): create a product with N units, fire M > N concurrent `place` calls with `Promise.allSettled`, and assert exactly N successes, M − N conflict errors and stock 0. Unit tests with mocks cannot prove it because the guarantee comes from the database's row locking and the conditional update.",
      level: "advanced",
    },
    {
      question: "What is an error budget and how does it change alerting and release decisions?",
      answer: "With an SLO such as 99.9 % successful requests, the error budget is the remaining 0.1 %. Alerting is based on how fast the budget burns (e.g. page when the 1-hour burn rate exceeds about 14×), which ignores isolated errors but catches real incidents quickly. When the budget is exhausted, teams prioritise reliability work and slow risky releases.",
      level: "advanced",
    },
    {
      question: "How do you deploy a schema change that renames a column without downtime?",
      answer: "Expand/contract: add the new column; deploy code that writes both and reads the new one with a fallback; backfill in batches; deploy code that uses only the new column; drop the old column in a later release. Each migration runs as a separate pre-deploy job, and every step is compatible with both the previous and the next application version running during a rolling update.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "release-gate",
      title: "Automated release gate",
      difficulty: "medium",
      language: "typescript",
      prompt: "Write `releaseGate(input)` used by the pipeline after a canary deploy. `input` is `{ tests: { failed: number }, migrationsCompatible: boolean, canary: { requests: number, errors: number, p95Ms: number }, slo: { target: number, p95Ms: number } }`. Return an array of failure reasons (strings) in this order, or `[\"PROMOTE\"]` if there are none:\n- `\"tests failed\"` if `tests.failed > 0`\n- `\"incompatible migration\"` if `migrationsCompatible` is false\n- `\"canary has too little traffic\"` if `canary.requests < 1000` (and then skip the two canary checks below)\n- `\"error rate above SLO\"` if `errors / requests > 1 - slo.target` (compare with a tolerance: treat values within `1e-9` as equal)\n- `\"latency above SLO\"` if `canary.p95Ms > slo.p95Ms`.",
      requirements: ["Reasons appear in the listed order", "Traffic check short-circuits the two canary checks", "Floating-point comparison is tolerant"],
      input: `releaseGate({ tests: { failed: 0 }, migrationsCompatible: true, canary: { requests: 5000, errors: 2, p95Ms: 140 }, slo: { target: 0.999, p95Ms: 200 } })`,
      expectedOutput: `["PROMOTE"]`,
      starter: `function releaseGate(input: any): string[] {
  return input.tests.failed > 0 ? ["tests failed"] : ["PROMOTE"];
}
`,
      hints: [
        "Collect reasons in an array and return `[\"PROMOTE\"]` only if it is empty at the end.",
        "For the error rate: `const ratio = errors / requests; const allowed = 1 - target; if (ratio - allowed > 1e-9) ...`.",
        "Wrap the error-rate and latency checks in `else` after the traffic check.",
      ],
      tests: [
        { description: "healthy canary promotes", call: `releaseGate({ tests: { failed: 0 }, migrationsCompatible: true, canary: { requests: 5000, errors: 2, p95Ms: 140 }, slo: { target: 0.999, p95Ms: 200 } })`, expected: ["PROMOTE"] },
        { description: "error rate breach", call: `releaseGate({ tests: { failed: 0 }, migrationsCompatible: true, canary: { requests: 5000, errors: 30, p95Ms: 140 }, slo: { target: 0.999, p95Ms: 200 } })`, expected: ["error rate above SLO"] },
        { description: "multiple reasons in order", call: `releaseGate({ tests: { failed: 2 }, migrationsCompatible: false, canary: { requests: 5000, errors: 30, p95Ms: 450 }, slo: { target: 0.999, p95Ms: 200 } })`, expected: ["tests failed", "incompatible migration", "error rate above SLO", "latency above SLO"] },
        { description: "too little traffic skips canary checks", call: `releaseGate({ tests: { failed: 0 }, migrationsCompatible: true, canary: { requests: 200, errors: 50, p95Ms: 900 }, slo: { target: 0.999, p95Ms: 200 } })`, expected: ["canary has too little traffic"], hidden: true },
        { description: "exactly at budget is allowed", call: `releaseGate({ tests: { failed: 0 }, migrationsCompatible: true, canary: { requests: 10000, errors: 10, p95Ms: 200 }, slo: { target: 0.999, p95Ms: 200 } })`, expected: ["PROMOTE"], hidden: true },
      ],
      solution: `function releaseGate(input: {
  tests: { failed: number };
  migrationsCompatible: boolean;
  canary: { requests: number; errors: number; p95Ms: number };
  slo: { target: number; p95Ms: number };
}): string[] {
  const reasons: string[] = [];
  if (input.tests.failed > 0) reasons.push("tests failed");
  if (!input.migrationsCompatible) reasons.push("incompatible migration");
  const { requests, errors, p95Ms } = input.canary;
  if (requests < 1000) {
    reasons.push("canary has too little traffic");
  } else {
    if (errors / requests - (1 - input.slo.target) > 1e-9) reasons.push("error rate above SLO");
    if (p95Ms > input.slo.p95Ms) reasons.push("latency above SLO");
  }
  return reasons.length ? reasons : ["PROMOTE"];
}`,
      explanation: "Collecting every reason (instead of returning on the first) gives engineers the full picture in one pipeline run. The traffic check prevents promoting on statistically meaningless data. `1 - 0.999` is `0.0010000000000000009` in floating point, so `10/10000 > 1 - 0.999` would be false anyway, but a tolerance makes the intent explicit and robust for other targets.",
    },
    {
      kind: "self-check",
      id: "launch-readiness",
      title: "Write Orderly's launch-readiness review",
      difficulty: "expert",
      language: "text",
      prompt: "Before go-live, write a one-page launch-readiness review for Orderly covering: (1) the SLOs and their alert rules, (2) the three most likely incidents and the runbook steps for each, (3) the test evidence (which tests prove no overselling, no IDOR, webhook safety), (4) the rollout and rollback plan including the migration, and (5) the open risks you accept for launch.",
      requirements: ["Every SLO has an SLI definition, target, window and alert", "Each runbook lists detection, diagnosis and mitigation", "Rollback covers both code and schema"],
      hints: [
        "Likely incidents: payment-provider outage, outbox/queue backlog, database connection exhaustion.",
        "For each: which dashboard or alert detects it, what log/trace query diagnoses it, what action mitigates it.",
        "Rollback of code is redeploying the previous image; schema rollback is avoided by expand/contract.",
      ],
      solution: `1) SLOs
- Checkout availability: SLI = non-5xx responses / all responses for POST /api/v1/orders; target 99.9 % over 30 days; page at 1h burn rate >= 14.4 and 5m >= 14.4; ticket at 6h burn rate >= 6.
- Order read latency: SLI = share of GET /api/v1/orders/:id under 200 ms; target 95 %; ticket when below 95 % for 1 h.
- Event freshness: SLI = outbox lag (oldest unpublished event age); target < 60 s for 99 % of minutes; page if > 5 min for 10 min.

2) Runbooks
a) Payment provider outage. Detect: payments_failed_total spike, provider 5xx in traces. Diagnose: provider status page, error codes in logs (orderId, providerRef). Mitigate: feature-flag "payments degraded" banner, keep orders PENDING, extend expiry delay via config, do not retry aggressively (circuit breaker open).
b) Outbox/queue backlog. Detect: outbox lag alert, BullMQ waiting count. Diagnose: worker pod logs, Redis memory, failed job reasons. Mitigate: scale worker Deployment, pause non-critical queues (analytics), fix poison message and move it to the dead-letter queue.
c) DB connection exhaustion. Detect: readiness failures, P2024 pool timeout errors, p95 latency spike. Diagnose: pg_stat_activity by application_name, long-running transactions. Mitigate: kill offending queries, reduce replicas x connection_limit below max_connections, route via PgBouncer.

3) Test evidence
- No overselling: test/orders.concurrency.int-spec.ts (20 buyers, 5 units) on PostgreSQL 17 via Testcontainers.
- No IDOR: e2e "customer B gets 404 for customer A's order" for REST and for the orders:watch WebSocket event.
- Webhook safety: unit tests for tampered body, stale timestamp, duplicate event id; e2e for PENDING->PAID once.
- Idempotency: integration test for same key/same body (same order) and same key/different body (422).

4) Rollout/rollback
- Migration 20261201_add_request_hash is additive (expand). Run as Job before rollout; old pods ignore the column.
- Rolling update maxUnavailable 0, maxSurge 1; canary 10 % for 30 min gated by releaseGate.
- Rollback: redeploy previous image tag; schema stays (compatible). Contract migration (drop old columns) only in the next release after a week.

5) Accepted risks
- Single-region deployment; RPO 5 min via PITR backups, RTO 1 h.
- E-mail provider has no fallback; notifications may be delayed but are retried for 24 h.
- Admin UI not yet behind SSO; mitigated by IP allow-list and MFA on the identity provider.`,
      checklist: [
        "Each SLO names its SLI, target, window and alert condition",
        "Three runbooks each contain detection, diagnosis and mitigation steps",
        "Test evidence names the concrete tests for overselling, IDOR and webhook safety",
        "The migration is expand/contract compatible and rollback does not require a schema revert",
        "Accepted risks are explicit, with a mitigation or owner",
      ],
      explanation: "A launch review forces the team to connect every quality goal from Part 1 to evidence (tests), detection (SLO alerts) and a response (runbooks). It is a standard artefact in production-readiness reviews at companies running critical services.",
    },
  ],

  quiz: [
    {
      id: "q-cap3-mock",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which test can prove that concurrent checkouts never oversell?",
      options: ["A unit test with a mocked PrismaService", "An integration test running concurrent `place` calls against real PostgreSQL", "A Swagger contract test", "A load test that only checks p95 latency"],
      answer: 1,
      optionNotes: ["A mock does not implement row locks or conditional updates.", null, "Contracts check shapes, not invariants.", "Latency says nothing about correctness."],
      explanation: "The guarantee comes from the database, so only a test against the database can prove it.",
    },
    {
      id: "q-cap3-liveness",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "The liveness probe should fail when PostgreSQL is unreachable so that Kubernetes restarts the pod.",
      answer: false,
      explanation: "Restarting does not fix the database and causes a restart storm. Readiness should fail instead, taking the pod out of rotation until dependencies recover.",
    },
    {
      id: "q-cap3-burn",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "SLO 99.9 %. In the last hour there were 100,000 requests and 500 errors. What is the burn rate?",
      options: ["0.5", "5", "50", "500"],
      answer: 1,
      explanation: "Error ratio 0.5 % divided by the allowed 0.1 % = 5: the budget is being spent five times faster than sustainable.",
    },
    {
      id: "q-cap3-migrate",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which practices make Orderly's deployments safe? (Select all that apply)",
      options: ["Run `prisma migrate deploy` once per release as a Job before the rollout", "Run migrations in every pod's start command", "Make migrations additive first and drop columns in a later release", "Use `maxUnavailable: 0` with readiness probes"],
      answers: [0, 2, 3],
      explanation: "Single-run, backward-compatible migrations plus capacity-preserving rolling updates gated by readiness avoid both schema races and downtime.",
    },
    {
      id: "q-cap3-owasp",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Customer B can read customer A's order by changing the id in the URL. Which OWASP API Security Top 10 (2023) risk is this? Give the short name (e.g. BOLA).",
      accepted: ["BOLA", "API1", "Broken Object Level Authorization", "API1 Broken Object Level Authorization"],
      explanation: "API1:2023 Broken Object Level Authorization. Orderly prevents it by scoping every query by actor and returning 404.",
    },
  ],

  recap: [
    "Test each rule at the lowest layer that proves it; database invariants need real PostgreSQL and a concurrency test.",
    "Review security item by item against the OWASP API Top 10 and lock each fix in with a regression test.",
    "Observe with JSON logs, RED and business metrics, traces across queues, and SLO burn-rate alerts.",
    "Deploy with a migration Job, expand/contract schema changes, readiness-gated rolling updates and graceful shutdown.",
    "Outbox events make extracting notifications into a microservice a change in transport, not in business code.",
  ],

  flashcards: [
    { id: "fc-cap3-tc", kind: "definition", front: "Testcontainers?", back: "A library that starts real dependencies (e.g. PostgreSQL 17) in Docker for integration tests and tears them down afterwards." },
    { id: "fc-cap3-budget", kind: "concept", front: "Error budget for a 99.9 % SLO?", back: "0.1 % of requests in the SLO window may fail; alert on how fast it burns." },
    { id: "fc-cap3-probes", kind: "interview", front: "Liveness vs readiness?", back: "Liveness: is the process healthy (restart if not). Readiness: can it serve traffic now (remove from load balancer if not)." },
    { id: "fc-cap3-migrate", kind: "mistake", front: "Migrating in the container start command?", back: "Replicas race, failures block every restart. Use one pre-deploy migration Job." },
    { id: "fc-cap3-expand", kind: "concept", front: "Expand/contract migration?", back: "Add new schema, dual-write, backfill, switch reads, then remove the old schema in a later release." },
  ],

  references: [
    { label: "NestJS: Testing", url: "https://docs.nestjs.com/fundamentals/testing" },
    { label: "NestJS: Health checks (Terminus)", url: "https://docs.nestjs.com/recipes/terminus" },
    { label: "OWASP API Security Top 10 (2023)", url: "https://owasp.org/API-Security/editions/2023/en/0x11-t10/" },
    { label: "Google SRE Workbook: Alerting on SLOs", url: "https://sre.google/workbook/alerting-on-slos/" },
    { label: "Testcontainers for Node.js", url: "https://node.testcontainers.org/" },
    { label: "Kubernetes: Liveness, readiness and startup probes", url: "https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/" },
  ],
};

export default capstoneQualityLaunch;
