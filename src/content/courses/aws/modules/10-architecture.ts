import type { Module } from "@/types/content";
import serverlessAndEventDrivenArchitecture from "../lessons/architecture/serverless-and-event-driven-architecture";
import multiAzHighAvailabilityAndDisasterRecovery from "../lessons/architecture/multi-az-high-availability-and-disaster-recovery";
import costOptimizationAndWellArchitected from "../lessons/architecture/cost-optimization-and-well-architected";

const architecture: Module = {
  slug: "architecture",
  title: "Architecture on AWS: Serverless, Resilience, Disaster Recovery and Cost",
  level: "advanced",
  introduction: "The previous modules introduced AWS services one at a time. This capstone module combines them into architectures and teaches the trade-offs that decide between them. You will build serverless, event-driven systems from API Gateway, Lambda, DynamoDB, SQS, SNS, EventBridge and Step Functions, and handle the problems they create: partial failure, duplicates, sagas and eventual consistency. You will then design for failure: Multi-AZ deployments that survive losing a data centre, static stability, health-check-driven failover, and the four disaster recovery strategies measured by RTO and RPO. Finally you will make architectures cost-efficient with pricing models, data transfer awareness and cost visibility, and review the whole design against the six pillars of the AWS Well-Architected Framework. All examples are simulations: no AWS account is needed.",
  objectives: [
    "Design serverless, event-driven applications with API Gateway, Lambda, DynamoDB and asynchronous messaging, choosing choreography or orchestration",
    "Make distributed workflows correct with idempotent consumers, the transactional outbox and sagas with compensating actions",
    "Build Multi-AZ, statically stable architectures and calculate the availability, RTO and RPO a design actually achieves",
    "Choose between backup and restore, pilot light, warm standby and multi-site active/active for a business requirement",
    "Reduce cost with Savings Plans, Spot, right-sizing, VPC endpoints and tagging, and run a Well-Architected review",
  ],
  lessons: [serverlessAndEventDrivenArchitecture, multiAzHighAvailabilityAndDisasterRecovery, costOptimizationAndWellArchitected],
  quiz: [
    {
      id: "m10-duplicates",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An SQS-triggered Lambda function that charges customers occasionally charges twice. What is the most robust fix?",
      options: ["Switch to an SQS FIFO queue and assume exactly-once processing end to end", "Make the consumer idempotent, e.g. a conditional write on a payment idempotency key before charging", "Increase the Lambda timeout", "Disable retries on the event source mapping"],
      answer: 1,
      optionNotes: ["FIFO deduplicates sends within a 5-minute window, but a consumer can still crash after charging and before deleting the message.", null, "Longer timeouts reduce one cause of redelivery but not all.", "Losing messages is worse than processing them twice."],
      explanation: "At-least-once delivery is the norm for AWS messaging; correctness comes from idempotent consumers.",
    },
    {
      id: "m10-static-stability",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A statically stable design across three AZs provisions enough capacity in the remaining two AZs to serve full load if one AZ fails, without needing to launch new instances during the event.",
      answer: true,
      explanation: "Static stability avoids depending on control-plane actions (launching capacity) during an impairment, which is when they are least reliable.",
    },
    {
      id: "m10-dr-choice",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A payments platform needs RTO under 5 minutes and RPO of seconds for a full Region outage, and can afford running a scaled-down copy of production in a second Region. Which DR strategy fits best?",
      options: ["Backup and restore", "Pilot light", "Warm standby", "No DR; Multi-AZ is enough"],
      answer: 2,
      explanation: "Warm standby keeps a smaller but fully functional stack running with continuous replication, so failover is a scale-up and DNS change. Pilot light needs services started; backup and restore takes hours; Multi-AZ does not cover a Region outage.",
    },
    {
      id: "m10-cost",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "A workload in private subnets sends 9 TB/month to S3 through a NAT Gateway and runs steady EC2 capacity 24/7. Which changes reduce cost without reducing availability? (Select all that apply)",
      options: ["Add an S3 gateway VPC endpoint", "Buy a Compute Savings Plan sized to the steady baseline", "Move the database to a single AZ", "Right-size over-provisioned instances based on CloudWatch utilisation"],
      answers: [0, 1, 3],
      explanation: "Gateway endpoints remove NAT data-processing charges for S3, Savings Plans discount committed baseline usage, and right-sizing removes waste. Dropping Multi-AZ trades availability for cost.",
    },
    {
      id: "m10-orchestration",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "An order workflow needs ordered steps, timeouts, retries and compensation when payment fails, with a visual history of every execution. Which approach fits?",
      options: ["Choreography with EventBridge rules only", "Orchestration with AWS Step Functions", "A cron job that polls DynamoDB", "Synchronous Lambda-to-Lambda calls"],
      answer: 1,
      explanation: "Step Functions makes the workflow explicit, handles retries, timeouts and catch/compensate branches, and records execution history.",
    },
    {
      id: "m10-pillars",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The AWS Well-Architected Framework has six pillars: operational excellence, security, reliability, performance efficiency, cost optimization and ______.",
      accepted: ["sustainability"],
      explanation: "Sustainability was added as the sixth pillar in 2021.",
    },
  ],
  assignment: {
    title: "Architecture design document for a ticketing platform",
    brief: "Design a concert ticketing platform on AWS: a public web/mobile front end, a ticket search API, a checkout flow that reserves seats, takes payment through a third-party provider and issues tickets, plus email notifications. Traffic is usually modest but spikes 50x when popular events go on sale. Write an architecture design document and support its key claims with JavaScript simulations from this module.",
    requirements: [
      "An architecture diagram (text or drawn) covering edge (Route 53, CloudFront, WAF), API, compute, data, messaging and observability, with the AWS service chosen for each and why",
      "A checkout workflow designed as a saga (Step Functions or choreography) with compensating actions for payment failure and seat-reservation timeout",
      "Idempotency design for checkout requests and every asynchronous consumer, and a strategy for the 50x on-sale spike (queues, concurrency limits, DynamoDB capacity mode)",
      "A Multi-AZ and static-stability plan, with the expected availability calculated from component availabilities",
      "RTO/RPO targets agreed with the business, the chosen DR strategy, and the failover and failback runbook",
      "A monthly cost estimate for normal and on-sale months, with at least three concrete cost optimisations",
      "A Well-Architected self-review listing one risk and one mitigation per pillar",
    ],
    acceptanceCriteria: [
      "No single AZ failure causes an outage or requires launching capacity to recover",
      "A seat can never be sold twice, and a payment can never be captured twice, even with duplicate deliveries (demonstrated in a simulation)",
      "The DR strategy's RTO and RPO meet the stated targets, with replication lag and DNS TTLs accounted for",
      "The cost estimate separates fixed costs (e.g. NAT Gateways, standby capacity) from usage-based costs",
      "Every asynchronous path has a dead-letter queue and an alarm",
    ],
    stretchGoals: [
      "Run a simulated game day: inject an AZ failure and a payment-provider outage into your simulation and show how the system degrades",
      "Compare the cost and RTO of warm standby versus multi-site active/active for this workload",
    ],
  },
  summary: [
    "Serverless architectures combine managed services (API Gateway, Lambda, DynamoDB, SQS, SNS, EventBridge, Step Functions) and shift effort from servers to event design.",
    "Distributed workflows need idempotent consumers, the transactional outbox, and sagas with compensating actions instead of distributed transactions.",
    "Multi-AZ plus static stability survives data-centre failures; Regions are the unit of disaster recovery, measured by RTO and RPO.",
    "DR strategies trade cost for recovery speed: backup and restore, pilot light, warm standby, multi-site active/active.",
    "Cost optimisation is continuous: commit to the baseline with Savings Plans, use Spot for interruptible work, watch data transfer and NAT, and tag everything; review designs against the six Well-Architected pillars.",
  ],
};

export default architecture;
