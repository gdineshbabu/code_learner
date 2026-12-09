import type { Module } from "@/types/content";
import amazonSqs from "../lessons/messaging-and-events/amazon-sqs";
import amazonSns from "../lessons/messaging-and-events/amazon-sns";
import amazonEventBridge from "../lessons/messaging-and-events/amazon-eventbridge";

const messagingAndEvents: Module = {
  slug: "messaging-and-events",
  title: "Messaging and Events: SQS, SNS and EventBridge",
  level: "intermediate",
  introduction: "Synchronous call chains couple services together: when one is slow or down, everything upstream suffers. AWS's messaging services break those chains. This module covers the three building blocks of asynchronous architectures on AWS: **SQS** queues that buffer work for consumers, **SNS** topics that push one message to many subscribers, and **EventBridge** buses that route events by content, schedule work and connect sources to targets. You will simulate visibility timeouts, dead-letter queues, filter policies and event patterns in JavaScript, and learn to choose the right service (including when Kinesis is the better fit). The Architecture module then builds full event-driven systems from these parts.",
  objectives: [
    "Build reliable SQS consumers with correct visibility timeouts, DLQs, partial batch failures, idempotency and backoff with jitter",
    "Fan out messages with SNS and route them with subscription filter policies",
    "Route events by content with EventBridge rules, transform inputs, and recover with archive and replay",
    "Use EventBridge Scheduler and Pipes instead of cron servers and glue code",
    "Choose between SQS, SNS, EventBridge and Kinesis Data Streams for a requirement",
  ],
  lessons: [amazonSqs, amazonSns, amazonEventBridge],
  quiz: [
    {
      id: "m9-at-least-once",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these can deliver the same message or event to a consumer more than once? (Select all that apply)",
      options: ["SQS standard queues", "SNS standard topics", "EventBridge rules", "EventBridge archive replay"],
      answers: [0, 1, 2, 3],
      explanation: "All of them are at-least-once, and replay deliberately re-sends events. Idempotent consumers are a requirement, not an optimisation.",
    },
    {
      id: "m9-fanout",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An `OrderPlaced` message must reach billing, inventory and email services; each must be able to fall behind for hours without losing messages. What is the standard design?",
      options: [
        "One SQS queue polled by all three services",
        "An SNS topic (or EventBridge rule) delivering to one SQS queue per service",
        "Three synchronous HTTP calls from the order service",
        "An SNS topic with three HTTP subscriptions using the default delivery policy",
      ],
      answer: 1,
      optionNotes: ["Each message would be processed by only one of the services.", null, "Couples the services and fails when any is down.", "The default HTTP policy retries only 3 times."],
      explanation: "Fan-out to per-consumer queues gives each service its own durable backlog, retries and DLQ.",
    },
    {
      id: "m9-visibility",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A Lambda function with a 5-minute timeout consumes an SQS queue whose visibility timeout is 60 s. Under load, the same job runs twice in parallel. What should change?",
      options: ["Reduce the Lambda timeout to 30 s", "Raise the queue's visibility timeout to at least 6× the function timeout (30 minutes)", "Switch to short polling", "Add a second DLQ"],
      answer: 1,
      explanation: "The message became visible again while the first invocation was still running. The visibility timeout must exceed processing time; AWS recommends 6× the function timeout for Lambda.",
    },
    {
      id: "m9-route",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "The security team wants a Lambda function invoked whenever any EC2 instance in the account is stopped, and an SQS queue to receive only GuardDuty findings with severity ≥ 7. Which service routes both?",
      options: ["SNS with filter policies", "EventBridge rules on the default event bus", "SQS FIFO queues", "Kinesis Data Streams"],
      answer: 1,
      explanation: "AWS service events arrive on the default EventBridge bus, and rules can match `detail.state` or `detail.severity` with numeric filters.",
    },
    {
      id: "m9-dlq-retention",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "A message that spends 3 days in a source queue and then moves to a DLQ with a 4-day retention period will stay in the DLQ for 4 more days.",
      answer: false,
      explanation: "Message age counts from the original enqueue time, so it would expire after about 1 more day. Give DLQs a longer retention (14 days) than their source queues.",
    },
    {
      id: "m9-scheduler",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which EventBridge feature should you use to send a reminder exactly once at a specific time for each of 2 million users?",
      accepted: ["EventBridge Scheduler", "Scheduler", "Amazon EventBridge Scheduler"],
      explanation: "Scheduler supports millions of one-time `at()` schedules with time zones, retries, DLQs and deletion after completion.",
    },
  ],
  assignment: {
    title: "Event-driven order pipeline (simulated)",
    brief: "Design and simulate the asynchronous backbone of an online shop. The order service publishes `OrderPlaced`, `OrderCancelled` and `OrderShipped` events. Billing must process events per order in order; fraud checks only orders of 1,000 or more outside the US; an email service sends confirmations; analytics receives everything; and a reminder is sent 24 hours after an order if it has not shipped. Produce the design and a JavaScript simulation that runs without any AWS account.",
    requirements: [
      "An architecture description choosing SQS (standard or FIFO), SNS and/or EventBridge for each flow, with justification",
      "Event patterns or filter policies (JSON) for the fraud, billing and email consumers",
      "Queue settings (visibility timeout, maxReceiveCount, DLQ retention) for each consumer, derived from stated processing times",
      "A JavaScript simulation that publishes 20 sample events, routes them with your patterns, delivers them to in-memory queues with random failures, retries with capped exponential backoff and jitter, and moves poison messages to DLQs",
      "Idempotent consumers that ignore duplicate deliveries using a processed-key store",
      "An EventBridge Scheduler definition for the 24-hour reminder",
    ],
    acceptanceCriteria: [
      "The simulation prints per-consumer counts of processed, retried and dead-lettered messages",
      "Injecting duplicate events does not cause double billing or duplicate emails",
      "Billing processes the events of each order in order (FIFO with orderId as the message group, or equivalent)",
      "Every consumer has a DLQ and the design names the CloudWatch alarms on DLQ depth",
      "The service choices match the requirements (content routing, fan-out, ordering, scheduling)",
    ],
    stretchGoals: [
      "Add an archive and simulate replaying a one-hour window after a billing bug, proving idempotency holds",
      "Estimate the monthly messaging cost for 5 million orders per month with approximate public prices",
    ],
  },
  summary: [
    "Asynchronous messaging decouples services in time, load and failure; every AWS messaging service is at least once, so consumers must be idempotent.",
    "SQS buffers work: receive hides, delete acknowledges; tune visibility timeouts, attach DLQs, report partial batch failures and retry with jittered backoff.",
    "SNS pushes one message to many subscribers; fan out to per-consumer SQS queues, filter with subscription policies and add subscription DLQs.",
    "EventBridge routes events by content from AWS services, SaaS partners and your apps; archives, replay, Scheduler and Pipes cover recovery, timers and integrations.",
    "Use SQS to buffer, SNS to broadcast, EventBridge to route, and Kinesis for ordered, replayable high-throughput streams.",
  ],
};

export default messagingAndEvents;
