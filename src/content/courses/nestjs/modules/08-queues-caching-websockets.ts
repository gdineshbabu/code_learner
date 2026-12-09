import type { Module } from "@/types/content";
import backgroundJobsQueues from "../lessons/queues-caching-websockets/background-jobs-queues";
import redisCaching from "../lessons/queues-caching-websockets/redis-caching";
import websocketsGateways from "../lessons/queues-caching-websockets/websockets-gateways";

const mod: Module = {
  slug: "queues-caching-websockets",
  title: "Background Jobs, Redis Caching and WebSockets",
  level: "advanced",
  introduction: "Production APIs do more than answer requests: they send e-mails and process images in the background, serve hot data from a cache, and push live updates to clients. This module uses Redis as the shared backbone for all three: BullMQ queues and @nestjs/schedule for reliable background work, @nestjs/cache-manager and direct Redis access for caching, rate limits and locks, and Socket.IO gateways with the Redis adapter for real-time updates across many instances.",
  objectives: [
    "Move slow or unreliable work into BullMQ jobs with retries, backoff, idempotency and separate worker processes",
    "Apply cache-aside with Redis, invalidate correctly and prevent cache stampedes",
    "Build authenticated WebSocket gateways with rooms and scale them with the Redis adapter",
    "Decide when to use a queue, a cache, pub/sub or a push channel for a given requirement",
  ],
  lessons: [backgroundJobsQueues, redisCaching, websocketsGateways],
  quiz: [
    {
      id: "m08-queue-or-not",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which tasks belong in a background job rather than the HTTP request? (Select all that apply)",
      options: ["Sending the order confirmation e-mail", "Validating the request body", "Generating thumbnails for an uploaded image", "Reading a product by id for the response", "Retrying a failed webhook delivery to a partner"],
      answers: [0, 2, 4],
      explanation: "Slow, retryable or external work goes to a queue; the response only needs validation and the data it returns.",
    },
    {
      id: "m08-idempotent",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Because BullMQ retries failed jobs and may re-run a job whose worker crashed, job handlers should be idempotent.",
      answer: true,
      explanation: "Delivery is at least once; idempotency (deduplication keys, conditional updates) prevents double side effects.",
    },
    {
      id: "m08-invalidate",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A service deletes the cached product and then updates the database inside a transaction. Under load, readers sometimes see the old price for the full TTL. Why?",
      options: ["Redis is eventually consistent", "A reader can repopulate the cache with the old row between the delete and the commit", "The TTL is in milliseconds", "cache-manager does not support delete"],
      answer: 1,
      explanation: "Invalidate after the write commits (and consider a short delayed second delete or versioned keys).",
    },
    {
      id: "m08-ws-auth",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Where should a Socket.IO gateway verify the client's JWT?",
      options: ["In a guard on each `@SubscribeMessage` handler only", "In handshake middleware registered in `afterInit` (or `handleConnection`)", "In the client", "It is not needed when CORS is configured"],
      answer: 1,
      explanation: "Rejecting at the handshake prevents unauthenticated connections; message guards can add per-event checks.",
    },
    {
      id: "m08-redis-roles",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which Redis feature lets several Socket.IO servers deliver the same room broadcast?",
      options: ["Sorted sets", "Pub/sub (used by the Redis adapter)", "Keyspace TTLs", "Lua scripts"],
      answer: 1,
      explanation: "The adapter publishes broadcasts on Redis channels that every instance subscribes to.",
    },
  ],
  assignment: {
    title: "Order notifications pipeline",
    brief: "Add background processing, caching and live updates to the shop API. Use one Redis instance (docker-compose) for BullMQ, cache-manager and the Socket.IO adapter. Run the API and the worker as separate processes from the same codebase.",
    requirements: [
      "A `notifications` BullMQ queue: placing an order enqueues `send-confirmation` with `jobId` = order id, 5 attempts and exponential backoff; the processor runs in a separate worker entry point",
      "A nightly cron (`@nestjs/schedule`) that enqueues cleanup of expired unpaid orders, safe to run with several API replicas",
      "`GET /products/:id` and the first page of `GET /products` cached in Redis with cache-aside, TTL with jitter, and invalidation after commit on product updates",
      "An `/orders` Socket.IO namespace with handshake JWT auth, `order:subscribe` that authorises ownership and joins `order:<id>`, and status events emitted after commit with a version number",
      "The Redis IoAdapter configured so two API replicas deliver events to clients on either replica",
      "Bull Board or equivalent admin view protected by an admin guard",
    ],
    acceptanceCriteria: [
      "Placing the same order twice (retry) produces one confirmation e-mail",
      "Stopping the worker, placing orders and restarting it sends all pending e-mails",
      "100 concurrent requests for an uncached product cause one database query",
      "A customer connected to replica B receives a status event triggered on replica A; another customer cannot subscribe to that order",
      "Updating a product's price is visible on the next read",
    ],
    stretchGoals: [
      "Push job progress for long exports to the requesting user's room",
      "Replace the WebSocket status feed with SSE and compare the client code",
      "Add a Redis-backed rate limit on order placement per user",
    ],
  },
  summary: [
    "BullMQ queues move slow and unreliable work out of requests; design jobs to be idempotent and run workers separately.",
    "Schedule cron work so it runs once across replicas, and keep failed jobs inspectable.",
    "Cache-aside with TTL, invalidation after commit and stampede protection keeps reads fast without serving stale data for long.",
    "Gateways authenticate at the handshake, authorise room joins and emit after commit with versioned events.",
    "Redis is the shared backbone: queues, cache, locks and rate limits, and pub/sub for multi-instance WebSockets.",
  ],
};

export default mod;
