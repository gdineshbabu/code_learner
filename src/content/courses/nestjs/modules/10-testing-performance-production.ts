import type { Module } from "@/types/content";
import testingNestjs from "../lessons/testing-performance-production/testing-nestjs";
import performanceScaling from "../lessons/testing-performance-production/performance-scaling";
import securityProductionDeployment from "../lessons/testing-performance-production/security-production-deployment";

const mod: Module = {
  slug: "testing-performance-production",
  title: "Testing, Performance, Security and Production",
  level: "expert",
  introduction: "A backend is only professional once it is proven, fast and safe to operate. This module builds a trustworthy test suite with the Nest testing module, provider overrides, supertest and a real PostgreSQL in Testcontainers; finds and fixes performance bottlenecks by measuring first; and hardens and ships the service with helmet, CORS, rate limiting, validated configuration, structured logs, health checks, graceful shutdown and a minimal Node 24 container image.",
  objectives: [
    "Write fast unit tests and realistic integration and e2e tests for Nest applications",
    "Measure latency percentiles and remove common bottlenecks such as N+1 queries and event-loop blocking",
    "Harden HTTP, rate limiting, configuration and secrets for production",
    "Deploy with health checks, graceful shutdown, a non-root image and a safe release process",
  ],
  lessons: [testingNestjs, performanceScaling, securityProductionDeployment],
  quiz: [
    {
      id: "m10-override",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In an e2e test you want the real controllers and pipes but a fake payment provider. What do you use?",
      options: ["`jest.mock()` on the whole module graph", "`Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PAYMENTS).useValue(fake)`", "A separate AppModule copy for tests", "Disable the payments module with an env variable"],
      answer: 1,
      explanation: "Provider overrides replace one dependency while keeping the rest of the real application wiring.",
    },
    {
      id: "m10-p95",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An average latency of 40 ms guarantees that almost all users get fast responses.",
      answer: false,
      explanation: "Averages hide tails; track p95/p99, which reflect what the slowest users (and fan-out calls) experience.",
    },
    {
      id: "m10-blocking",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "One endpoint synchronously generates a large PDF, and during that time every other request on the instance stalls. Best fix?",
      options: ["Increase the connection pool", "Move the work to a worker thread or a background job", "Add more `async` keywords", "Use `REQUEST` scope"],
      answer: 1,
      explanation: "CPU-bound work blocks the single event loop; offload it to `worker_threads` or a queue worker.",
    },
    {
      id: "m10-throttle-replicas",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Login is limited to 5 attempts per minute, yet an attacker makes 20 per minute against a 4-replica deployment. Why?",
      options: ["`ttl` is in seconds", "The throttler uses per-instance in-memory storage", "helmet is missing", "CORS allows the attacker's origin"],
      answer: 1,
      explanation: "Use a shared Redis storage so all replicas count together.",
    },
    {
      id: "m10-deploy",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which practices belong in a production release of a Nest API? (Select all that apply)",
      options: ["Build the image once and promote it through environments", "Run `prisma migrate deploy` in every pod's start command", "Gate rollout on readiness probes", "Run the container as a non-root user", "Enable shutdown hooks"],
      answers: [0, 2, 3, 4],
      optionNotes: [null, "Replicas would race to migrate; run a single migration job per release.", null, null, null],
      explanation: "Immutable images, one-time migrations, readiness-gated rollouts, least privilege and graceful shutdown make releases safe.",
    },
  ],
  assignment: {
    title: "Production-ready release of the shop API",
    brief: "Take the shop API built in earlier modules to production quality. Add a layered test suite, a performance baseline with documented improvements, security hardening and a deployable container with health checks and graceful shutdown. Deliver the code, CI configuration and a one-page launch checklist.",
    requirements: [
      "Unit tests for services, guards and pipes using the testing module and provider overrides; coverage reported but not gamed",
      "E2E tests with supertest against PostgreSQL and Redis started by Testcontainers, isolated per test file",
      "An autocannon baseline for three key endpoints with p50/p95/p99, at least one fix (N+1, pagination or caching) and the measured improvement",
      "helmet, CORS allow-list, body limits, trust proxy, global ValidationPipe with whitelist and a Redis-backed throttler with a strict login limit",
      "Validated configuration with ConfigModule, pino JSON logs with request ids and redaction, Terminus liveness and readiness endpoints",
      "`enableShutdownHooks()`, a multi-stage non-root Node 24 Dockerfile and a CI pipeline that tests, builds, scans and runs migrations as a separate step",
    ],
    acceptanceCriteria: [
      "`npm test` and `npm run test:e2e` pass in CI from a clean checkout",
      "Starting the app with a missing `DATABASE_URL` fails immediately with a readable error that contains no secret values",
      "The 6th login attempt within a minute returns 429 regardless of which replica serves it",
      "Sending SIGTERM during a load test produces no failed requests",
      "Logs contain no `Authorization` headers or passwords, and the image runs as a non-root user",
    ],
    stretchGoals: [
      "Add OpenTelemetry tracing and a p95 latency SLO with burn-rate alerting",
      "Switch to the Fastify adapter and compare benchmarks",
      "Add a canary deployment step that compares error rates before full rollout",
    ],
  },
  summary: [
    "Test pyramid for Nest: unit tests with overrides, isolated guard/pipe/interceptor tests, e2e with supertest and real databases.",
    "Measure first, track percentiles, then fix N+1 queries, over-fetching, offset pagination, pool sizing and event-loop blocking.",
    "Security defaults live in `main.ts` and modules: helmet, CORS allow-list, validation whitelist, body limits and shared rate limits.",
    "Configuration is validated at boot and secrets are injected at runtime and redacted from logs.",
    "Production runs a minimal non-root image with readiness gating, graceful shutdown and one migration job per release.",
  ],
};

export default mod;
