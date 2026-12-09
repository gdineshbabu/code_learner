import type { Module } from "@/types/content";
import performanceAndProfiling from "../lessons/performance-testing-deployment/performance-and-profiling";
import memoryManagement from "../lessons/performance-testing-deployment/memory-management";
import testing from "../lessons/performance-testing-deployment/testing";
import productionDeployment from "../lessons/performance-testing-deployment/production-deployment";

const performanceTestingDeployment: Module = {
  slug: "performance-testing-deployment",
  title: "Performance, Memory, Testing and Production Deployment",
  level: "advanced",
  introduction: `The final module covers what it takes to run Node services with confidence. You will measure performance with load tests, event-loop metrics and CPU profiles instead of guessing; understand V8's heap and garbage collector well enough to size memory and hunt leaks with heap snapshots; build a fast, reliable test suite with the built-in \`node:test\` runner; and ship the result as a small container that shuts down gracefully, reports its health accurately and deploys without dropping a request.`,
  objectives: [
    "Load-test a service, read latency percentiles and event-loop metrics, and find hot paths with CPU profiles",
    "Explain V8's generational heap, size memory for containers and diagnose leaks with heap snapshots",
    "Write unit and integration tests with node:test, mocks, fake timers and coverage",
    "Deploy a Node service with a production Dockerfile, graceful shutdown and correct health checks",
  ],
  lessons: [performanceAndProfiling, memoryManagement, testing, productionDeployment],
  quiz: [
    {
      id: "m-ptd-percentiles",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A load test reports average latency 40 ms and p99 1.8 s. What does this tell you?",
      options: [
        "The service is fast; the average is what users experience",
        "About 1 in 100 requests takes 1.8 s or more, so a tail-latency problem (e.g. event-loop blocking, GC pauses or slow queries) needs investigating",
        "The load generator is broken",
        "p99 is always about 45x the average",
      ],
      answer: 1,
      explanation: "Averages hide tail latency. Users making many requests per page hit the p99 often, so percentiles are what you set objectives on.",
    },
    {
      id: "m-ptd-leak",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "`heapUsed` grows steadily for hours under constant traffic and never returns to baseline after GC. Which are likely causes? (Select all that apply)",
      options: [
        "A module-level Map used as a cache with no size limit or TTL",
        "Event listeners added per request to a long-lived emitter and never removed",
        "Using `const` instead of `let`",
        "Timers or intervals created per connection and never cleared",
      ],
      answers: [0, 1, 3],
      explanation: "Leaks are references that stay reachable from long-lived roots: unbounded caches, listeners and timers. Variable declaration keywords do not affect reachability.",
    },
    {
      id: "m-ptd-test-runner",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Node 24 includes a stable built-in test runner (`node --test` with `node:test` and `node:assert`), so a basic test suite needs no third-party framework.",
      answer: true,
      explanation: "node:test has been stable since Node 20 and supports subtests, hooks, mocks, fake timers, coverage and watch mode.",
    },
    {
      id: "m-ptd-shutdown",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A service handles SIGTERM with `process.on(\"SIGTERM\", () => process.exit(0))`. What happens during rolling deploys?",
      options: [
        "Nothing; this is the recommended pattern",
        "In-flight requests are cut off and connections reset, because the process exits without draining",
        "The process ignores SIGTERM",
        "Kubernetes waits for the grace period anyway, so requests complete",
      ],
      answer: 1,
      explanation: "Exiting immediately drops every in-flight request. Fail readiness, close the server, drain and close resources first, with a deadline.",
    },
    {
      id: "m-ptd-heap-limit",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which setting most directly prevents a container from being OOM-killed before V8 collects garbage?",
      options: [
        "UV_THREADPOOL_SIZE",
        "--max-old-space-size set below the container memory limit",
        "A shorter liveness probe period",
        "NODE_ENV=production",
      ],
      answer: 1,
      explanation: "Capping the old generation below the container limit makes V8 collect (or fail with a heap error you can see) before the kernel kills the process.",
    },
  ],
  assignment: {
    title: "Production-ready orders API",
    brief: "Take an existing Express or node:http orders API and make it production-ready: measured, tested, memory-safe and deployable with zero downtime.",
    requirements: [
      "An autocannon load test script with a documented baseline of throughput, p50 and p99 latency, plus event-loop delay metrics exported from the app",
      "One CPU hot path identified with `--cpu-prof` and optimised, with before/after numbers",
      "A bounded cache (size limit and TTL) replacing any unbounded in-memory map, verified with heap snapshots under load",
      "A node:test suite with unit tests (mocks, fake timers) and integration tests against the real HTTP app and a real database in a container, with coverage reported in CI",
      "A multi-stage, non-root Dockerfile with exec-form CMD and a `.dockerignore`",
      "Graceful shutdown on SIGTERM/SIGINT with a deadline, `/livez` and `/readyz` endpoints, and a Kubernetes (or Docker Compose) manifest with probes and memory limits",
    ],
    acceptanceCriteria: [
      "The load test runs from one command and prints p50/p99 latency and requests per second",
      "Heap usage stays flat during a 10-minute load test",
      "`npm test` passes locally and in CI with at least 80% line coverage on business logic",
      "A rolling restart during a load test produces zero failed requests",
      "`docker stop` on the container completes in well under 10 seconds with a `shutdown complete` log line",
      "Stopping the database makes `/readyz` return 503 while `/livez` keeps returning 200",
    ],
    stretchGoals: [
      "Add OpenTelemetry tracing and compare a slow trace with the CPU profile",
      "Run the load test in CI and fail the build on a p99 regression",
      "Add a canary deployment step with automatic rollback on error-rate increase",
    ],
  },
  summary: [
    "Measure first: latency percentiles, event-loop delay and CPU profiles show where time actually goes.",
    "V8 manages memory generationally; leaks are unwanted references, and heap limits must fit the container.",
    "node:test plus real-infrastructure integration tests give fast, trustworthy feedback.",
    "Production deployment means immutable non-root images, signal-aware graceful shutdown, accurate health checks and rolling updates.",
  ],
};

export default performanceTestingDeployment;
