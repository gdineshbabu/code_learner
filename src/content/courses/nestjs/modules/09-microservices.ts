import type { Module } from "@/types/content";
import microservicesTransports from "../lessons/microservices/microservices-transports";
import microservicePatterns from "../lessons/microservices/microservice-patterns";

const mod: Module = {
  slug: "microservices",
  title: "Microservices with NestJS",
  level: "expert",
  introduction: "NestJS has first-class support for message-driven services through @nestjs/microservices: the same modules, providers and pipeline, with transports such as TCP, Redis, NATS, RabbitMQ, Kafka and gRPC instead of HTTP. This module first builds services and clients with message and event patterns, then tackles what makes distributed systems hard: keeping data consistent with sagas, handling duplicate deliveries with idempotent consumers, evolving shared contracts in a monorepo, and containing failures with timeouts, retries and circuit breakers.",
  objectives: [
    "Build standalone and hybrid Nest microservices and choose a transport for each interaction",
    "Use request-response and event-based patterns with ClientProxy, timeouts and RPC error handling",
    "Keep multi-service operations consistent with sagas, outbox and idempotent consumers",
    "Evolve message contracts safely and make service-to-service calls resilient and traceable",
  ],
  lessons: [microservicesTransports, microservicePatterns],
  quiz: [
    {
      id: "m09-send-emit",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which pairing is correct?",
      options: ["`send()` ↔ `@EventPattern`, `emit()` ↔ `@MessagePattern`", "`send()` ↔ `@MessagePattern` (request-response), `emit()` ↔ `@EventPattern` (fire-and-forget)", "Both work with either decorator identically", "`emit()` waits for a reply"],
      answer: 1,
      explanation: "`send()` returns a cold Observable of the handler's response; `emit()` publishes an event without waiting for a result.",
    },
    {
      id: "m09-timeout",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "`await firstValueFrom(this.client.send('payments.charge', dto))` is safe without a timeout because Nest applies a default 5-second timeout to every transport.",
      answer: false,
      explanation: "Add `timeout()` from RxJS (or transport-level deadlines such as gRPC deadlines); otherwise a lost reply can hang the request.",
    },
    {
      id: "m09-rpc-error",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "How should a microservice handler signal a business error to the caller?",
      options: ["Throw `NotFoundException`", "Throw `RpcException` (or use an RPC exception filter) with a structured error object", "Return `null`", "Exit the process"],
      answer: 1,
      explanation: "HTTP exceptions have no meaning on a message transport; `RpcException` errors are serialised back to the client.",
    },
    {
      id: "m09-dup",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "The inventory consumer occasionally reserves stock twice for the same order after RabbitMQ redeliveries. What is the right fix?",
      options: ["Switch to `noAck: true`", "Record the message id in an inbox table with a unique constraint in the same transaction as the reservation, and ack after commit", "Lower the prefetch count to 1", "Use Kafka instead"],
      answer: 1,
      optionNotes: ["Auto-ack loses messages on crashes instead.", null, "Reduces concurrency but not redelivery.", "Kafka is also at-least-once for database side effects."],
      explanation: "Idempotent consumers absorb at-least-once delivery.",
    },
    {
      id: "m09-saga",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about sagas are true? (Select all that apply)",
      options: ["Each step is a local transaction in one service", "Compensations run in reverse order for completed steps", "Sagas provide isolation: intermediate states are never visible", "Irreversible steps should come last"],
      answers: [0, 1, 3],
      explanation: "Sagas give up isolation; the domain must model intermediate states such as PENDING.",
    },
  ],
  assignment: {
    title: "Split checkout into three services",
    brief: "Turn the shop's checkout into a Nest monorepo with `apps/orders` (HTTP API + saga orchestrator), `apps/inventory` and `apps/payments` (microservices) and `libs/contracts`. Use RabbitMQ for commands and events and gRPC for a synchronous price lookup. Run everything with docker-compose.",
    requirements: [
      "Shared contracts library with versioned pattern names and validated payload classes",
      "Inventory and Payments as microservices with manual acknowledgement, inbox tables and dead-letter queues",
      "Orders runs an orchestrated checkout saga (reserve → charge → confirm) with persisted state, compensations and a 2-minute timeout for stuck sagas",
      "Orders publishes commands through a transactional outbox",
      "A gRPC `Catalog.GetPrices` call from Orders with a 500 ms deadline and a circuit breaker with a fallback error response",
      "A correlation id from the HTTP request propagated in every message header and included in every log line",
    ],
    acceptanceCriteria: [
      "A declined card leaves stock unchanged and the order CANCELLED",
      "Killing the inventory container mid-processing and restarting it results in exactly one reservation",
      "Publishing a malformed message routes it to the dead-letter queue without blocking the queue",
      "With the catalog service stopped, checkout fails fast (circuit open) instead of waiting for timeouts on every request",
      "Searching logs for one correlation id shows the flow across all three services",
    ],
    stretchGoals: [
      "Replace RabbitMQ with NATS JetStream or Kafka and compare the consumer code",
      "Add OpenTelemetry tracing across HTTP, RabbitMQ and gRPC",
      "Implement the same flow with choreography and compare observability",
    ],
  },
  summary: [
    "@nestjs/microservices reuses modules, DI and the pipeline over transports such as TCP, Redis, NATS, RabbitMQ, Kafka and gRPC.",
    "`send()`/`@MessagePattern` is request-response and needs timeouts; `emit()`/`@EventPattern` is fire-and-forget.",
    "Sagas with compensations replace distributed transactions; outbox and inbox make messaging effectively once.",
    "Contracts live in a shared library and evolve additively; consumers deploy before producers.",
    "Resilience comes from deadlines, bounded retries, circuit breakers, dead-letter queues and correlation ids.",
  ],
};

export default mod;
