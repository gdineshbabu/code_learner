import type { Lesson } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson: Background jobs and queues with BullMQ                             */
/* -------------------------------------------------------------------------- */

const backgroundJobsQueues: Lesson = {
  slug: "background-jobs-queues",
  title: "Background Jobs and Queues with BullMQ and @nestjs/schedule",
  level: "advanced",
  minutes: 55,
  summary: "Move slow and unreliable work out of the request cycle: Redis-backed BullMQ queues, processors with retries and backoff, delayed and scheduled jobs, cron with @nestjs/schedule, idempotent handlers and dead-letter handling.",
  objectives: [
    "Decide which work belongs in a background job and which must stay in the request",
    "Configure `@nestjs/bullmq` with a shared Redis connection, register queues and enqueue jobs with retry, backoff, retention and deduplication options",
    "Implement processors with `WorkerHost`, tune concurrency and react to worker events",
    "Schedule delayed and recurring work with BullMQ job schedulers and `@nestjs/schedule`, and explain why cron needs coordination across replicas",
    "Write idempotent handlers, route permanently failed jobs to a dead-letter queue, and run workers as a separate process",
  ],
  keyConcepts: ["Background job", "Producer / consumer", "BullMQ", "Queue / Worker", "Job options (attempts, backoff, jobId)", "Exponential backoff", "UnrecoverableError", "Concurrency", "Job scheduler", "@Cron / @Interval", "Idempotency", "At-least-once delivery", "Dead-letter queue", "Stalled jobs"],

  what: `A **background job** is a unit of work that the API records now and a separate **worker** executes later, outside the HTTP request that triggered it. A **queue** sits between them: the **producer** (your controller or service) adds a job describing *what* to do, and one or more **consumers** take jobs off the queue and do it.

In the NestJS ecosystem the standard queue is **BullMQ**, a Node library that stores queues in **Redis**. The official integration is **\`@nestjs/bullmq\`**:

- \`BullModule.forRoot()\` / \`forRootAsync()\` configures the Redis connection once.
- \`BullModule.registerQueue({ name: 'orders' })\` registers a queue; \`@InjectQueue('orders')\` injects a \`Queue\` you call \`.add()\` on.
- A class decorated with \`@Processor('orders')\` that extends **\`WorkerHost\`** and implements \`process(job)\` becomes a BullMQ **Worker**.

For time-based work there is **\`@nestjs/schedule\`**, which runs methods decorated with \`@Cron()\`, \`@Interval()\` or \`@Timeout()\` inside the current process.

> [!NOTE]
> \`@nestjs/bull\` (based on the older **Bull** library) still exists but is in maintenance mode. New projects should use \`@nestjs/bullmq\`; the concepts are the same, the APIs differ (\`WorkerHost.process\` instead of \`@Process()\` methods, \`connection\` instead of \`redis\`).`,

  why: `Placing an order in the shop API triggers several slow or unreliable side effects: charging the card through a payment provider, reserving stock in a warehouse system, generating a PDF invoice, sending a confirmation email. Doing all of that inside \`POST /orders\` causes real problems:

- **Latency**: the customer waits for the slowest third party; p99 latency explodes.
- **Reliability**: if the email provider times out, should the whole order fail? A retry by the client may charge the card twice.
- **Load spikes**: a flash sale sends 50x the normal traffic; synchronous work saturates CPU and connection pools, and everything slows down together.
- **Crashes**: a deploy or crash mid-request loses work that was half done.

A durable queue fixes these: the API stores the order and enqueues a job in a few milliseconds, then returns \`202 Accepted\`. Workers process jobs at their own pace, **retry** transient failures with **backoff**, survive restarts (the job is in Redis, not in memory), and can be scaled independently of the HTTP tier.`,

  how: `1. **Enqueue.** \`queue.add(name, data, opts)\` serialises \`data\` to JSON and runs a Lua script in Redis that creates a job hash (\`bull:orders:<id>\`) and pushes its id into the **wait** list (or the **delayed** sorted set if \`delay\` is set, or the **prioritized** set if \`priority\` is set).
2. **Fetch.** Each Worker keeps a blocking connection to Redis and atomically moves the next job id from *wait* to **active**, taking a **lock** on it with a TTL (\`lockDuration\`, 30 s by default) that it keeps renewing while the job runs.
3. **Process.** The worker calls your \`process(job)\`. Up to \`concurrency\` jobs run at the same time in one worker (they share the event loop, so concurrency helps I/O-bound work, not CPU-bound work).
4. **Complete or fail.** If \`process\` resolves, the return value is stored and the job moves to **completed**. If it throws, BullMQ checks \`attemptsMade < attempts\`: if so, the job goes to *delayed* with a backoff delay and will be retried; otherwise it moves to **failed**. Throwing \`UnrecoverableError\` skips remaining attempts.
5. **Recovery.** If a worker process dies, its lock expires; another worker's stalled-job checker moves the job back to *wait*. This is why delivery is **at least once**: a handler can run more than once for the same job, so handlers must be **idempotent**.

\`@nestjs/bullmq\` adds the Nest layer: during bootstrap it discovers providers decorated with \`@Processor\`, creates a BullMQ \`Worker\` per processor that calls the instance's \`process\` method, wires \`@OnWorkerEvent\` methods as listeners, and closes workers and queue connections on application shutdown.`,

  subtopics: [
    {
      title: "What belongs in a background job",
      body: `Move work to a queue when it is **slow** (PDFs, image processing, exports), **unreliable** (third-party APIs, email, webhooks), **bursty** (bulk imports), or **not needed for the response** (analytics, search indexing). Keep work in the request when the client needs the result immediately to continue, e.g. validating stock before confirming the order total.

A common pattern for orders: the request writes the order with status \`PENDING\` in a database transaction and enqueues \`process-order\`; the response is \`202 Accepted\` with the order id and a \`Location\` header; the client then polls \`GET /orders/:id\` or receives live updates (the WebSockets lesson in this module).

> [!WARNING]
> If you write to PostgreSQL and then enqueue in Redis, a crash between the two loses the job (or, the other way round, enqueues a job for an order that was rolled back). For strict guarantees use the **transactional outbox** pattern: insert an \`outbox\` row in the same database transaction and let a relay enqueue it. The Microservices module covers the outbox in depth.`,
    },
    {
      title: "Connecting and registering queues",
      body: `Configure the connection once with \`forRootAsync\` so it can read \`ConfigService\`. Queue-level \`defaultJobOptions\` set sensible retry and retention policies for every job, so callers cannot forget them. Register each queue in the feature module that owns it.

\`removeOnComplete\` / \`removeOnFail\` matter more than they look: without them every completed job stays in Redis forever and memory grows until Redis evicts or crashes. Pass a number (keep the last N) or \`{ age: seconds, count: N }\`.`,
      code: {
        language: "typescript",
        filename: "src/app.module.ts",
        code: `import { BullModule } from "@nestjs/bullmq";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.getOrThrow<string>("REDIS_HOST"),
          port: config.get<number>("REDIS_PORT", 6379),
          password: config.get<string>("REDIS_PASSWORD"),
        },
        prefix: "shop",                                   // keys become shop:<queue>:<id>
        defaultJobOptions: {
          attempts: 5,
          backoff: { type: "exponential", delay: 1_000 },   // 1s, 2s, 4s, 8s
          removeOnComplete: { age: 24 * 3600, count: 1_000 },
          removeOnFail: { age: 7 * 24 * 3600 },
        },
      }),
    }),
    OrdersModule,
  ],
})
export class AppModule {}

// orders.module.ts
@Module({
  imports: [BullModule.registerQueue({ name: "orders" }, { name: "emails" })],
  providers: [OrdersService],
})
export class OrdersModule {}`,
      },
    },
    {
      title: "Producing jobs: options that matter",
      body: `- \`attempts\` / \`backoff\`: how many times to try and how long to wait between tries. \`exponential\` waits \`delay * 2^(attemptsMade - 1)\`; \`fixed\` waits \`delay\` every time.
- \`jobId\`: a custom id. **Adding a job whose id already exists is a no-op**, which gives cheap deduplication: \`jobId: "confirm-order:" + orderId\` guarantees one confirmation job per order even if the request is retried. (Once the job is removed by \`removeOnComplete\`, the same id can be added again. Custom ids must not contain \`:\` in recent BullMQ versions, so use \`-\` as a separator. BullMQ 5 also offers a \`deduplication: { id, ttl }\` option for time-windowed dedup.)
- \`delay\` (ms): run later, e.g. "cancel unpaid orders after 30 minutes".
- \`priority\`: lower numbers run first (1 is highest).
- \`removeOnComplete\` / \`removeOnFail\`: retention.

Use **job names** to distinguish kinds of work in one queue (\`"charge"\`, \`"invoice"\`) and keep payloads small: pass ids, not whole entities, and load fresh data in the worker.`,
      code: {
        language: "typescript",
        filename: "src/orders/orders.service.ts",
        code: `@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue("orders") private readonly ordersQueue: Queue<OrderJobData>,
  ) {}

  async placeOrder(userId: string, dto: CreateOrderDto) {
    const order = await this.prisma.order.create({ data: { userId, status: "PENDING", items: { create: dto.items } } });

    await this.ordersQueue.add("process-order", { orderId: order.id }, {
      jobId: \`process-order-\${order.id}\`,        // dedup: one job per order
      attempts: 6,
      backoff: { type: "exponential", delay: 2_000 },
    });

    // Cancel automatically if still unpaid after 30 minutes
    await this.ordersQueue.add("expire-unpaid", { orderId: order.id }, {
      jobId: \`expire-unpaid-\${order.id}\`,
      delay: 30 * 60_000,
    });

    return order;
  }
}`,
      },
    },
    {
      title: "Consuming jobs: WorkerHost, concurrency and events",
      body: `A processor extends \`WorkerHost\` and implements \`process(job)\`. Since one queue can carry several job names, switch on \`job.name\`. Options passed to \`@Processor(name, options)\` go to the BullMQ \`Worker\`: \`concurrency\`, \`limiter\` (\`{ max, duration }\` to respect a third-party rate limit), \`lockDuration\`.

\`@OnWorkerEvent('completed' | 'failed' | 'active' | 'progress' | 'stalled')\` methods receive worker events. Use them for logging and metrics, **not** for business logic that must not be lost: an event listener is best-effort and is not retried.

Throw \`UnrecoverableError\` (from \`bullmq\`) for failures that retrying cannot fix, such as a declined card or a deleted order: the job fails immediately instead of burning through its attempts.`,
      code: {
        language: "typescript",
        filename: "src/orders/orders.processor.ts",
        code: `import { Processor, WorkerHost, OnWorkerEvent } from "@nestjs/bullmq";
import { Job, UnrecoverableError } from "bullmq";

@Processor("orders", { concurrency: 10, limiter: { max: 50, duration: 1_000 } })
export class OrdersProcessor extends WorkerHost {
  private readonly logger = new Logger(OrdersProcessor.name);

  constructor(private readonly fulfilment: FulfilmentService) { super(); }

  async process(job: Job<OrderJobData>): Promise<unknown> {
    switch (job.name) {
      case "process-order":
        return this.fulfilment.processOrder(job.data.orderId, (p) => job.updateProgress(p));
      case "expire-unpaid":
        return this.fulfilment.expireIfUnpaid(job.data.orderId);
      default:
        throw new UnrecoverableError(\`Unknown job name \${job.name}\`);
    }
  }

  @OnWorkerEvent("failed")
  onFailed(job: Job<OrderJobData> | undefined, error: Error) {
    this.logger.warn(\`Job \${job?.id} attempt \${job?.attemptsMade} failed: \${error.message}\`);
  }
}`,
      },
    },
    {
      title: "Delayed, repeatable and cron jobs",
      body: `**Delayed jobs** (\`delay\`) run once after a pause. **Recurring jobs** in BullMQ 5 are created with **job schedulers**: \`queue.upsertJobScheduler(schedulerId, repeatOpts, template)\`. *Upsert* means calling it on every boot is safe: it creates or updates the scheduler with that id instead of duplicating it. Repeat options are \`{ pattern: '0 2 * * *', tz }\` (cron) or \`{ every: ms }\`. Before BullMQ 5.16 the API was \`queue.add(name, data, { repeat: { pattern } })\`, now deprecated; it was easy to create duplicate repeatable jobs when the pattern changed.

**\`@nestjs/schedule\`** (\`ScheduleModule.forRoot()\`) runs \`@Cron('0 */5 * * * *')\` (optional seconds field), \`@Cron(CronExpression.EVERY_HOUR, { timeZone: 'Europe/Berlin' })\`, \`@Interval(10_000)\` and \`@Timeout(5_000)\` methods **in every process that loads the module**. With three API replicas, a "send daily sales report" cron fires three times. Options:

1. Use a BullMQ job scheduler instead: Redis holds one schedule, exactly one worker gets each run.
2. Keep \`@Cron\` but make it only **enqueue** a job with a time-bucketed \`jobId\` (\`daily-report-2026-12-08\`): duplicates are ignored.
3. Acquire a short Redis lock (\`SET key value NX PX ttl\`, see the caching lesson) and skip if another replica holds it.`,
      code: {
        language: "typescript",
        filename: "src/reports/reports.scheduler.ts",
        code: `@Injectable()
export class ReportsScheduler implements OnApplicationBootstrap {
  constructor(@InjectQueue("reports") private readonly reports: Queue) {}

  // Option 1: a BullMQ job scheduler (one schedule in Redis, safe with N replicas)
  async onApplicationBootstrap() {
    await this.reports.upsertJobScheduler(
      "daily-sales-report",
      { pattern: "0 2 * * *", tz: "Europe/Berlin" },
      { name: "daily-sales", data: {}, opts: { attempts: 3 } },
    );
  }

  // Option 2: @nestjs/schedule cron that only enqueues, deduplicated per minute
  @Cron(CronExpression.EVERY_MINUTE)
  async sweepAbandonedCarts() {
    const bucket = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-"); // 2026-12-08-14-05
    await this.reports.add("sweep-carts", {}, { jobId: \`sweep-carts-\${bucket}\` });
  }
}`,
      },
    },
    {
      title: "Idempotency and dead-letter handling",
      body: `Because delivery is at least once, design every handler so running it twice has the same effect as running it once:

- **Check state first**: \`if (order.status !== 'PENDING') return\` before charging.
- **Pass an idempotency key** to third parties (\`Idempotency-Key: order-123-charge\` for Stripe-like APIs) so a retried request does not charge twice.
- **Record processed keys** in a table with a unique constraint, inside the same transaction as the side effect.
- **Make writes naturally idempotent**: \`upsert\` instead of \`insert\`, \`SET status = 'PAID'\` instead of \`balance = balance - x\`.

BullMQ has no built-in dead-letter queue: a job that exhausts its attempts sits in the **failed** set (until \`removeOnFail\` trims it). Common practice is to listen for \`failed\`, check \`job.attemptsMade >= job.opts.attempts\` (or \`error instanceof UnrecoverableError\`), and copy the job to a \`dead-letter\` queue or table with the error, then alert. Operators inspect it in a dashboard (Bull Board) and retry with \`job.retry()\` once the cause is fixed.`,
      code: {
        language: "typescript",
        filename: "src/orders/orders.processor.ts",
        code: `@OnWorkerEvent("failed")
async onFailed(job: Job<OrderJobData> | undefined, error: Error) {
  if (!job) return;
  const exhausted = job.attemptsMade >= (job.opts.attempts ?? 1) || error instanceof UnrecoverableError;
  if (!exhausted) return;                                 // a retry is scheduled

  await this.deadLetters.add(job.name, {
    originalQueue: job.queueName,
    originalId: job.id,
    data: job.data,
    reason: error.message,
    failedAt: new Date().toISOString(),
  }, { jobId: \`dlq-\${job.queueName}-\${job.id}\` });
  await this.prisma.order.update({ where: { id: job.data.orderId }, data: { status: "NEEDS_ATTENTION" } });
}`,
      },
    },
    {
      title: "Running workers as a separate process",
      body: `By default, every process that imports a module containing a \`@Processor\` becomes a worker. For production, split the roles:

- The **API** process registers queues (to produce) but **not** the processors.
- A **worker** process boots with \`NestFactory.createApplicationContext(WorkerModule)\`: full DI, no HTTP server. It can be scaled to a different number of replicas, given more CPU/memory, and deployed without restarting the API.

Call \`app.enableShutdownHooks()\` in both so SIGTERM triggers \`onApplicationShutdown\`; \`@nestjs/bullmq\` then closes workers, which waits for active jobs to finish (keep jobs short or make them resumable so a deploy does not have to wait minutes). In a Nest monorepo this is \`apps/api\` and \`apps/worker\` sharing \`libs/orders\`.`,
      code: {
        language: "typescript",
        filename: "src/worker.ts",
        code: `// Worker entrypoint: node dist/worker.js
async function bootstrap() {
  const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();                 // SIGTERM -> close workers gracefully
}
bootstrap();

// worker.module.ts: same config + queues, plus the processors
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), BullModule.forRootAsync(bullConfig), OrdersCoreModule,
    BullModule.registerQueue({ name: "orders" }, { name: "dead-letters" })],
  providers: [OrdersProcessor, EmailsProcessor],
})
export class WorkerModule {}`,
      },
    },
  ],

  syntax: {
    body: "The four building blocks of `@nestjs/bullmq`: connection, queue registration, producer and processor.",
    code: {
      language: "typescript",
      filename: "src/orders/orders-queue.ts",
      code: `// 1. Connection (once, root module)
BullModule.forRootAsync({ inject: [ConfigService], useFactory: (c: ConfigService) => ({ connection: { url: c.getOrThrow("REDIS_URL") } }) });

// 2. Queue registration (feature module)
BullModule.registerQueue({ name: "orders" });

// 3. Producer
constructor(@InjectQueue("orders") private readonly queue: Queue) {}
await this.queue.add("process-order", { orderId }, {
  jobId: \`process-order-\${orderId}\`, attempts: 5,
  backoff: { type: "exponential", delay: 1_000 },
  removeOnComplete: 1_000, removeOnFail: 5_000,
});

// 4. Consumer
@Processor("orders", { concurrency: 5 })
export class OrdersProcessor extends WorkerHost {
  async process(job: Job<{ orderId: string }>) { /* ... */ }

  @OnWorkerEvent("completed")
  onCompleted(job: Job) { /* metrics */ }
}

// Scheduling
await queue.upsertJobScheduler("nightly", { pattern: "0 3 * * *" }, { name: "cleanup" });
@Cron(CronExpression.EVERY_10_MINUTES) handleCron() {}   // @nestjs/schedule, ScheduleModule.forRoot()`,
    },
  },

  examples: [
    {
      id: "backoff-schedule",
      title: "How exponential backoff spaces out retries",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// BullMQ's built-in strategies, given the number of attempts already made
function exponentialBackoff(attemptsMade, delay) {
  return Math.round(Math.pow(2, attemptsMade - 1) * delay);
}
function fixedBackoff(attemptsMade, delay) {
  return delay;
}

const opts = { attempts: 5, backoff: { type: "exponential", delay: 1000 } };

// A job that fails every time: attempt 1 runs immediately, then 4 retries
const waits = [];
for (let made = 1; made < opts.attempts; made++) {
  waits.push(exponentialBackoff(made, opts.backoff.delay));
}
console.log("waits before retries (ms):", waits);
console.log("total extra wait (s):", waits.reduce((a, b) => a + b, 0) / 1000);
console.log("fixed:", [1, 2, 3, 4].map((n) => fixedBackoff(n, 1000)));`,
      expectedOutput: `waits before retries (ms): [ 1000, 2000, 4000, 8000 ]
total extra wait (s): 15
fixed: [ 1000, 1000, 1000, 1000 ]`,
      explanation: "`attempts: 5` means five tries in total, so four waits. Exponential backoff gives a struggling dependency (a payment provider under load) progressively more breathing room, while fixed backoff keeps hammering it at the same rate. Pick `attempts` and `delay` so the total window covers a typical outage: here only 15 seconds, which is too short for a provider incident; `delay: 5000, attempts: 8` spans roughly 10 minutes.",
    },
    {
      id: "in-memory-queue",
      title: "A miniature queue: retries, backoff, delays and jobId dedup",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A model of what BullMQ does in Redis, with a virtual clock instead of real time.
class InMemoryQueue {
  constructor() {
    this.now = 0;
    this.seq = 0;
    this.jobs = new Map();          // insertion-ordered, like job ids in Redis
  }
  add(name, data, opts = {}) {
    const id = opts.jobId ?? String(++this.seq);
    if (this.jobs.has(id)) {
      console.log("t=" + this.now + " add " + id + " ignored (duplicate jobId)");
      return this.jobs.get(id);
    }
    const job = { id, name, data, attemptsMade: 0, state: "waiting",
      attempts: opts.attempts ?? 1, backoff: opts.backoff ?? 0, runAt: this.now + (opts.delay ?? 0) };
    this.jobs.set(id, job);
    return job;
  }
  async run(handler) {
    for (;;) {
      const due = [...this.jobs.values()]
        .filter((j) => j.state === "waiting" || j.state === "delayed")
        .sort((a, b) => a.runAt - b.runAt)[0];
      if (!due) return;
      this.now = Math.max(this.now, due.runAt);   // jump the virtual clock
      due.attemptsMade++;
      try {
        await handler(due);
        due.state = "completed";
        console.log("t=" + this.now + " " + due.id + " completed (attempt " + due.attemptsMade + ")");
      } catch (err) {
        if (due.attemptsMade < due.attempts) {
          const wait = due.backoff * 2 ** (due.attemptsMade - 1);
          due.state = "delayed";
          due.runAt = this.now + wait;
          console.log("t=" + this.now + " " + due.id + " failed: " + err.message + "; retry in " + wait + "ms");
        } else {
          due.state = "failed";
          console.log("t=" + this.now + " " + due.id + " failed permanently after " + due.attemptsMade + " attempts");
        }
      }
    }
  }
}

const q = new InMemoryQueue();
let gatewayCalls = 0;
q.add("charge", { orderId: "o1" }, { jobId: "charge-o1", attempts: 4, backoff: 1000 });
q.add("charge", { orderId: "o1" }, { jobId: "charge-o1", attempts: 4, backoff: 1000 }); // client retried
q.add("email", { orderId: "o2" }, { jobId: "email-o2", delay: 500 });
q.add("charge", { orderId: "o3" }, { jobId: "charge-o3", attempts: 2, backoff: 100 });

await q.run(async (job) => {
  if (job.name === "email") return "sent";
  if (job.data.orderId === "o1") {
    gatewayCalls++;
    if (gatewayCalls < 3) throw new Error("gateway timeout");   // transient
    return "paid";
  }
  throw new Error("card declined");
});

console.log([...q.jobs.values()].map((j) => j.id + "=" + j.state));`,
      expectedOutput: `t=0 add charge-o1 ignored (duplicate jobId)
t=0 charge-o1 failed: gateway timeout; retry in 1000ms
t=0 charge-o3 failed: card declined; retry in 100ms
t=100 charge-o3 failed permanently after 2 attempts
t=500 email-o2 completed (attempt 1)
t=1000 charge-o1 failed: gateway timeout; retry in 2000ms
t=3000 charge-o1 completed (attempt 3)
[ 'charge-o1=completed', 'email-o2=completed', 'charge-o3=failed' ]`,
      explanation: "The same job id added twice creates one job. A failing job is not retried in a tight loop: it moves to a *delayed* state with a growing wait, and other jobs (the delayed email, the second charge) run in between. `charge-o3` exhausts its two attempts and ends in *failed*, where a dead-letter handler would pick it up. Note that `card declined` was retried even though retrying cannot help: in real code throw `UnrecoverableError` for that case.",
    },
    {
      id: "order-pipeline",
      title: "Producer and processor for order fulfilment",
      level: "advanced",
      language: "typescript",
      filename: "src/orders/fulfilment.service.ts",
      code: `@Injectable()
export class FulfilmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsClient,
    @InjectQueue("emails") private readonly emails: Queue<{ orderId: string; template: string }>,
  ) {}

  async processOrder(orderId: string, progress: (p: number) => Promise<void>) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) throw new UnrecoverableError(\`Order \${orderId} not found\`);
    if (order.status !== "PENDING") return { skipped: order.status };        // idempotent: already handled

    // Idempotency key: a retried job reuses the same key, so the provider charges once
    const charge = await this.payments.charge({
      amountCents: order.totalCents,
      customerId: order.userId,
      idempotencyKey: \`order-\${order.id}-charge\`,
    });
    if (charge.status === "declined") {
      await this.prisma.order.update({ where: { id: orderId }, data: { status: "PAYMENT_FAILED" } });
      throw new UnrecoverableError("card declined");                          // no point retrying
    }
    await progress(50);

    // Conditional update: only one execution can move PENDING -> PAID
    const { count } = await this.prisma.order.updateMany({
      where: { id: orderId, status: "PENDING" },
      data: { status: "PAID", paymentId: charge.id },
    });
    if (count === 1) {
      await this.emails.add("order-paid", { orderId, template: "order-paid" }, { jobId: \`order-paid-\${orderId}\` });
    }
    await progress(100);
    return { paymentId: charge.id };
  }
}`,
      explanation: "Every step is safe to repeat: the status check short-circuits completed orders, the payment provider deduplicates by idempotency key, the `updateMany ... where status = PENDING` acts as a compare-and-set so only one execution wins, and the follow-up email uses a deterministic `jobId`. Permanent failures throw `UnrecoverableError`; transient ones (network errors) throw normally and are retried with backoff. The job returns a small result that is stored on the completed job.",
    },
    {
      id: "worker-deployment",
      title: "Real-world: API and worker as separate deployments",
      level: "real-world",
      language: "yaml",
      filename: "docker-compose.yml",
      code: `services:
  redis:
    image: redis:7-alpine
    command: ["redis-server", "--appendonly", "yes", "--maxmemory-policy", "noeviction"]

  api:
    build: .
    command: ["node", "dist/main.js"]          # registers queues, produces jobs, no processors
    environment: { REDIS_URL: "redis://redis:6379", DATABASE_URL: "postgresql://shop@db:5432/shop" }
    deploy: { replicas: 3 }

  worker:
    build: .
    command: ["node", "dist/worker.js"]        # NestFactory.createApplicationContext(WorkerModule)
    environment: { REDIS_URL: "redis://redis:6379", DATABASE_URL: "postgresql://shop@db:5432/shop" }
    deploy: { replicas: 2 }
    stop_grace_period: 60s                     # let active jobs finish on SIGTERM`,
      explanation: "One image, two entrypoints. The API scales with HTTP traffic and the workers scale with queue depth (watch `queue.getWaitingCount()` or export it as a metric). Redis for queues should use persistence (AOF) and `maxmemory-policy noeviction`: with an eviction policy Redis may silently delete job keys under memory pressure, and BullMQ warns about it at startup. Do not share this Redis instance with a cache that relies on eviction; use a separate instance or database.",
    },
  ],

  visualization: {
    id: "sd-message-queue",
    caption: "Watch producers enqueue messages while consumers take them at their own pace. Notice that the producer never waits for the consumer: this decoupling is what lets `POST /orders` return quickly while payment and email work happens later, and lets you add consumers when the backlog grows.",
  },

  internals: `### Redis data structures behind a BullMQ queue

For a queue \`orders\` with prefix \`bull\` BullMQ uses keys such as: \`bull:orders:wait\` (list of job ids), \`bull:orders:active\` (list), \`bull:orders:delayed\` and \`bull:orders:prioritized\` (sorted sets scored by timestamp/priority), \`bull:orders:completed\` and \`bull:orders:failed\` (sorted sets by finish time), \`bull:orders:<id>\` (a hash with data, opts, attemptsMade, returnvalue, stacktrace), \`bull:orders:<id>:lock\`, \`bull:orders:events\` (a Redis **stream** for global events), and \`bull:orders:meta\`. Every state transition is a **Lua script**, so moving a job between states is atomic even with many workers.

### Locks and stalled jobs

When a worker takes a job it sets \`<id>:lock\` with a token and \`lockDuration\` TTL and renews it periodically. If the event loop is blocked by CPU-heavy code for longer than the lock duration, the renewal does not happen, another worker considers the job **stalled**, and the job may run twice in parallel. After \`maxStalledCount\` stalls (1 by default) the job fails. CPU-heavy jobs should therefore use **sandboxed processors** (a separate file run in a child process or worker thread) or be split into smaller jobs.

### Connections

A BullMQ \`Worker\` uses blocking Redis commands (\`BZPOPMIN\`-style waits on a marker key) and needs its own connection with \`maxRetriesPerRequest: null\`; BullMQ sets this when it creates connections from options, and warns if you pass an ioredis instance configured otherwise. A \`Queue\` used only for producing can share a connection.

### @nestjs/schedule

\`ScheduleModule.forRoot()\` uses the \`cron\` package. At bootstrap, an explorer scans providers for \`@Cron\`/\`@Interval\`/\`@Timeout\` metadata and creates \`CronJob\` instances or \`setInterval\`/\`setTimeout\` timers in the current process, registered in \`SchedulerRegistry\` (which also lets you add, stop or delete jobs dynamically). Nothing is persisted: a cron tick that happens while the process is down is simply missed, and every replica has its own timers.`,

  mistakes: [
    {
      title: "Running the same cron in every replica",
      explanation: "`@Cron` runs in each process that loads the module. With three API pods the nightly invoice run happens three times and customers receive triple emails. Use a BullMQ job scheduler, or have the cron enqueue a job with a time-bucketed `jobId`, or guard it with a Redis lock.",
      wrong: {
        language: "typescript",
        code: `@Cron("0 2 * * *")
async sendDailyReport() {
  await this.reports.generateAndEmail();     // runs once per replica
}`,
      },
      right: {
        language: "typescript",
        code: `async onApplicationBootstrap() {
  await this.queue.upsertJobScheduler("daily-report", { pattern: "0 2 * * *" }, { name: "daily-report" });
}   // one schedule in Redis; exactly one worker receives each run`,
      },
    },
    {
      title: "Non-idempotent handlers",
      explanation: "Retries, stalled-job recovery and duplicate enqueues all mean a handler can run more than once. Incrementing counters, inserting rows without a unique key or charging without an idempotency key produces duplicates.",
      wrong: {
        language: "typescript",
        code: `async process(job: Job<{ orderId: string }>) {
  await this.payments.charge(job.data.orderId);           // retry = double charge
  await this.prisma.loyalty.update({ where: { userId }, data: { points: { increment: 10 } } });
}`,
      },
      right: {
        language: "typescript",
        code: `async process(job: Job<{ orderId: string }>) {
  const order = await this.orders.find(job.data.orderId);
  if (order.status !== "PENDING") return;                  // already processed
  await this.payments.charge(order.id, { idempotencyKey: \`order-\${order.id}\` });
  await this.prisma.loyaltyEvent.upsert({ where: { orderId: order.id }, create: { orderId: order.id, points: 10 }, update: {} });
}`,
      },
    },
    {
      title: "Passing whole entities in job data",
      explanation: "Job data is serialised into Redis at enqueue time. A stale snapshot of the order (old status, old price) is then processed minutes later, and large payloads waste Redis memory. Pass ids and load fresh state in the worker. Also remember that `Date` objects become strings after JSON serialisation.",
      wrong: { language: "typescript", code: `await queue.add("ship", { order });                   // full entity, Date fields become strings` },
      right: { language: "typescript", code: `await queue.add("ship", { orderId: order.id });       // worker loads current state` },
    },
    {
      title: "Keeping every completed job forever",
      explanation: "Without `removeOnComplete`/`removeOnFail`, the completed and failed sets grow without bound. At millions of jobs Redis memory fills up, and with `noeviction` writes start failing, which takes the whole queue down. Set retention in `defaultJobOptions`.",
    },
    {
      title: "Retrying errors that can never succeed",
      explanation: "Validation failures, a deleted order or a declined card fail identically on every attempt, wasting minutes of retries and delaying the alert. Throw `UnrecoverableError` so the job fails immediately and goes to dead-letter handling.",
    },
  ],

  bestPractices: [
    "Return `202 Accepted` for work completed asynchronously, and expose job or order status so clients can follow progress.",
    "Set `attempts`, exponential `backoff`, `removeOnComplete` and `removeOnFail` in `defaultJobOptions` so every job gets a sane policy.",
    "Use deterministic `jobId`s derived from business keys (`process-order-<id>`) to deduplicate enqueues.",
    "Make every handler idempotent: check state first, use idempotency keys with third parties, and conditional updates or upserts in the database.",
    "Throw `UnrecoverableError` for permanent failures and move exhausted jobs to a dead-letter queue or table with an alert.",
    "Run workers as a separate process (`createApplicationContext`) with graceful shutdown, and scale them on queue depth.",
    "Use BullMQ job schedulers (or a cron that only enqueues with a bucketed `jobId`) for recurring work in multi-replica deployments.",
    "Give queue Redis persistence and `noeviction`; keep it separate from cache Redis.",
  ],

  interview: [
    {
      question: "Why must background job handlers be idempotent, and how do you make them so?",
      answer: "Queues like BullMQ deliver **at least once**: a job is retried after a failure, re-run if a worker crashes or stalls before acknowledging, and may be enqueued twice by a retried request. If the side effect already happened before the failure (the card was charged, then the DB write timed out), the retry repeats it. Techniques: check current state before acting (status machine), pass idempotency keys to external APIs, use conditional updates (`UPDATE ... WHERE status = 'PENDING'`) or upserts, record processed message ids under a unique constraint in the same transaction as the effect, and deduplicate enqueues with deterministic job ids.",
      level: "advanced",
    },
    {
      question: "You run three replicas of a Nest app with an `@Cron` job that emails a daily report. What happens and how do you fix it?",
      answer: "Each replica schedules its own timer, so the report is sent three times. Fixes: (1) move the schedule to Redis with a BullMQ job scheduler (`upsertJobScheduler`), so one schedule produces one job consumed by one worker; (2) let the cron only enqueue a job with a time-bucketed `jobId` so duplicates are ignored; (3) take a distributed lock with `SET key value NX PX ttl` and skip if not acquired; or (4) run the scheduler in a single dedicated process. The queue-based approaches also give retries and visibility.",
      level: "intermediate",
    },
    {
      question: "What is the difference between `attempts`, `backoff` and `UnrecoverableError` in BullMQ?",
      answer: "`attempts` is the total number of tries (including the first). `backoff` controls the wait between tries: `fixed` waits `delay` each time, `exponential` waits `delay * 2^(attemptsMade-1)`, and you can register a custom strategy. Throwing `UnrecoverableError` from the processor marks the job failed immediately, regardless of remaining attempts, for errors that retrying cannot fix.",
      level: "intermediate",
    },
    {
      question: "How do you handle jobs that keep failing?",
      answer: "Bound the retries with `attempts` and backoff; when a job is exhausted (detected in the `failed` worker event by `attemptsMade >= opts.attempts`, or an `UnrecoverableError`), record it in a dead-letter queue or table with the payload and error, update the business entity to a visible state (e.g. `NEEDS_ATTENTION`), and alert. Keep failed jobs long enough (`removeOnFail` with an age) to inspect them in a dashboard such as Bull Board, then retry them manually or with a script after fixing the root cause.",
      level: "advanced",
    },
    {
      question: "Why run workers in a separate process from the HTTP API?",
      answer: "Different scaling signals (queue depth vs request rate), isolation (a CPU-heavy job cannot add latency to HTTP requests, a worker crash does not drop connections), independent deployments, and different resource limits. In Nest the worker uses `NestFactory.createApplicationContext()` with a module that includes the processors, while the API module registers queues only to produce.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "simulate-retries",
      title: "Simulate retries with exponential backoff",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `simulateRetries(outcomes, { attempts, delay })` that models how BullMQ handles one job. `outcomes[i]` is the result of attempt `i + 1`: `\"ok\"`, `\"error\"` (transient, retry) or `\"fatal\"` (an `UnrecoverableError`, no more retries). A missing entry counts as `\"error\"`.\n\nReturn `{ state, attemptsMade, waits }` where `state` is `\"completed\"` or `\"failed\"`, `attemptsMade` is how many attempts ran, and `waits` lists the backoff delay (ms) applied before each retry: `delay * 2^(attemptsMade - 1)` after the `attemptsMade`-th failure. No wait is recorded when there is no further attempt.",
      requirements: [
        "Stop at the first `\"ok\"` with state `\"completed\"`",
        "`\"fatal\"` fails immediately without recording a wait",
        "Never run more than `attempts` attempts",
        "Use exponential backoff for the waits",
      ],
      input: `simulateRetries(["error", "error", "ok"], { attempts: 5, delay: 1000 })`,
      expectedOutput: `{ state: "completed", attemptsMade: 3, waits: [1000, 2000] }`,
      starter: `function simulateRetries(outcomes, { attempts, delay }) {
  const waits = [];
  let attemptsMade = 0;
  while (attemptsMade < attempts) {
    const outcome = outcomes[attemptsMade];
    attemptsMade++;
    if (outcome === "ok") return { state: "completed", attemptsMade, waits };
    waits.push(delay);
  }
  return { state: "failed", attemptsMade, waits };
}
`,
      hints: [
        "Handle the three outcomes separately: `ok` returns, `fatal` returns, anything else may schedule a retry.",
        "Only push a wait if `attemptsMade < attempts` after the failure.",
        "The wait after the n-th failure is `delay * 2 ** (n - 1)`.",
      ],
      tests: [
        { description: "succeeds on the third attempt", call: `simulateRetries(["error", "error", "ok"], { attempts: 5, delay: 1000 })`, expected: { state: "completed", attemptsMade: 3, waits: [1000, 2000] } },
        { description: "exhausts all attempts", call: `simulateRetries(["error", "error", "error"], { attempts: 3, delay: 500 })`, expected: { state: "failed", attemptsMade: 3, waits: [500, 1000] } },
        { description: "fatal stops retries", call: `simulateRetries(["error", "fatal", "ok"], { attempts: 5, delay: 100 })`, expected: { state: "failed", attemptsMade: 2, waits: [100] } },
        { description: "first attempt succeeds", call: `simulateRetries(["ok"], { attempts: 1, delay: 1000 })`, expected: { state: "completed", attemptsMade: 1, waits: [] } },
        { description: "missing outcomes count as errors", call: `simulateRetries([], { attempts: 2, delay: 10 })`, expected: { state: "failed", attemptsMade: 2, waits: [10] }, hidden: true },
      ],
      solution: `function simulateRetries(outcomes, { attempts, delay }) {
  const waits = [];
  let attemptsMade = 0;
  while (attemptsMade < attempts) {
    const outcome = outcomes[attemptsMade] ?? "error";
    attemptsMade++;
    if (outcome === "ok") return { state: "completed", attemptsMade, waits };
    if (outcome === "fatal") return { state: "failed", attemptsMade, waits };
    if (attemptsMade < attempts) waits.push(delay * 2 ** (attemptsMade - 1));
  }
  return { state: "failed", attemptsMade, waits };
}`,
      explanation: "This mirrors BullMQ's decision after each failed attempt: an `UnrecoverableError` moves the job straight to *failed*; otherwise, if `attemptsMade < attempts`, the job is moved to *delayed* with the backoff delay; when attempts are exhausted it goes to *failed* with no further wait. The starter used a fixed delay, ignored fatal errors and recorded a pointless wait after the final attempt.",
    },
    {
      kind: "code",
      id: "idempotent-handler",
      title: "Make a job handler idempotent",
      difficulty: "hard",
      language: "javascript",
      prompt: "Payment jobs may be delivered more than once. Write `makeIdempotent(handler)` returning an async function `(job) => result` that:\n\n- uses `job.data.idempotencyKey` as the key, falling back to `job.id` when it is missing;\n- calls `handler(job)` at most once per key **that succeeded**: later calls with the same key resolve to the stored result without calling the handler;\n- if two calls with the same key run **concurrently**, the second waits for the first and gets the same result (one handler call);\n- if the handler throws, nothing is remembered: the error propagates and a later call with the same key runs the handler again (a retry).",
      requirements: [
        "Key = `job.data.idempotencyKey ?? job.id`",
        "Completed results are reused",
        "Concurrent duplicates share one execution",
        "Failures are not cached",
      ],
      input: `const charge = makeIdempotent(async (job) => "charged " + job.data.orderId);
await charge({ id: "1", data: { orderId: "o1", idempotencyKey: "pay-o1" } });
await charge({ id: "2", data: { orderId: "o1", idempotencyKey: "pay-o1" } });`,
      expectedOutput: "Both calls resolve to `\"charged o1\"`, the handler runs once.",
      starter: `function makeIdempotent(handler) {
  return async function (job) {
    return handler(job);
  };
}
`,
      hints: [
        "Keep two maps: completed results by key, and in-flight promises by key.",
        "Check the completed map, then the in-flight map, before calling the handler.",
        "Store the result only after the promise resolves, and always remove the in-flight entry in a `finally` block.",
      ],
      tests: [
        { description: "duplicate delivery charges once", call: `(async () => { let calls = 0; const h = makeIdempotent(async (job) => { calls++; return "charged " + job.data.orderId; }); const a = await h({ id: "1", data: { orderId: "o1", idempotencyKey: "pay-o1" } }); const b = await h({ id: "2", data: { orderId: "o1", idempotencyKey: "pay-o1" } }); return [a, b, calls]; })()`, expected: ["charged o1", "charged o1", 1] },
        { description: "concurrent duplicates share one execution", call: `(async () => { let calls = 0; const h = makeIdempotent(async () => { calls++; await new Promise((r) => setTimeout(r, 5)); return "ok"; }); const r = await Promise.all([h({ id: "1", data: { idempotencyKey: "k" } }), h({ id: "2", data: { idempotencyKey: "k" } })]); return [r, calls]; })()`, expected: [["ok", "ok"], 1] },
        { description: "failures are retried", call: `(async () => { let calls = 0; const h = makeIdempotent(async () => { calls++; if (calls === 1) throw new Error("timeout"); return "ok"; }); const job = { id: "9", data: { idempotencyKey: "k" } }; let first; try { await h(job); first = "no error"; } catch (e) { first = e.message; } const second = await h(job); return [first, second, calls]; })()`, expected: ["timeout", "ok", 2] },
        { description: "different keys run separately", call: `(async () => { let calls = 0; const h = makeIdempotent(async () => ++calls); await h({ id: "1", data: { idempotencyKey: "a" } }); await h({ id: "2", data: { idempotencyKey: "b" } }); return calls; })()`, expected: 2 },
        { description: "falls back to job.id", call: `(async () => { let calls = 0; const h = makeIdempotent(async () => ++calls); await h({ id: "j1", data: {} }); await h({ id: "j1", data: {} }); await h({ id: "j2", data: {} }); return calls; })()`, expected: 2, hidden: true },
      ],
      solution: `function makeIdempotent(handler) {
  const completed = new Map();
  const inFlight = new Map();
  return async function (job) {
    const key = (job.data && job.data.idempotencyKey) ?? job.id;
    if (completed.has(key)) return completed.get(key);
    if (inFlight.has(key)) return inFlight.get(key);
    const promise = (async () => handler(job))();
    inFlight.set(key, promise);
    try {
      const result = await promise;
      completed.set(key, result);
      return result;
    } finally {
      inFlight.delete(key);
    }
  };
}`,
      explanation: "Completed keys short-circuit duplicates, in-flight promises collapse concurrent duplicates, and a failure leaves no record so the queue's retry can try again. In production the `completed` map is a database table (`processed_jobs` with a unique key) written in the same transaction as the side effect, because worker memory is lost on restart and is not shared between worker replicas.",
    },
  ],

  quiz: [
    {
      id: "q-bull-legacy",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which package is the recommended queue integration for a new NestJS 11 project?",
      options: ["@nestjs/bull", "@nestjs/bullmq", "@nestjs/schedule", "@nestjs/event-emitter"],
      answer: 1,
      optionNotes: ["Based on the older Bull library, in maintenance mode.", null, "Runs in-process timers and cron, not durable queues.", "In-process events; nothing is persisted or retried."],
      explanation: "`@nestjs/bullmq` integrates BullMQ, the actively developed successor of Bull, with `WorkerHost`-based processors.",
    },
    {
      id: "q-backoff-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A job is added with `{ attempts: 4, backoff: { type: 'exponential', delay: 500 } }` and fails every time. What waits are applied between attempts?",
      options: ["500, 500, 500", "500, 1000, 2000", "500, 1000, 2000, 4000", "1000, 2000, 4000"],
      answer: 1,
      optionNotes: ["That is fixed backoff.", null, "Four attempts means only three waits.", "The first retry waits `delay * 2^0` = 500."],
      explanation: "Exponential backoff waits `delay * 2^(attemptsMade - 1)`: 500, 1000, 2000 before attempts 2, 3 and 4.",
    },
    {
      id: "q-jobid-dedup",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Adding a job with a `jobId` that already exists in the queue creates a second job with the same id.",
      answer: false,
      explanation: "BullMQ ignores the add and returns the existing job, which makes deterministic job ids a simple deduplication tool. Once the job has been removed (e.g. by `removeOnComplete`) the id can be reused.",
    },
    {
      id: "q-cron-replicas",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An `@Cron(CronExpression.EVERY_DAY_AT_2AM)` method sends invoices. After scaling the API to 4 pods, customers receive 4 invoices. Which fix is the most robust?",
      options: [
        "Increase the cron interval",
        "Replace it with a BullMQ job scheduler (`upsertJobScheduler`) processed by workers",
        "Wrap the method in try/catch",
        "Set `concurrency: 1` on the processor",
      ],
      answer: 1,
      optionNotes: ["Each pod still fires once per interval.", null, "Errors are not the problem; duplication is.", "Concurrency limits parallel jobs within one worker; the cron is not a job."],
      explanation: "A job scheduler keeps one schedule in Redis and produces one job per run, which exactly one worker processes, with retries.",
    },
    {
      id: "q-processor-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "What is the main problem with this processor?",
      code: {
        language: "typescript",
        code: `@Processor("orders")
export class OrdersProcessor extends WorkerHost {
  async process(job: Job<{ orderId: string }>) {
    const order = await this.orders.find(job.data.orderId);
    await this.payments.charge(order.totalCents, order.cardToken);
    await this.orders.markPaid(order.id);
  }
}`,
      },
      options: [
        "`process` must be decorated with `@Process()`",
        "It is not idempotent: a retry after `markPaid` fails charges the card again",
        "Processors cannot inject services",
        "`job.data` is always a string",
      ],
      answer: 1,
      optionNotes: ["That is the old `@nestjs/bull` style; `WorkerHost.process` is correct for `@nestjs/bullmq`.", null, "Processors are providers and use normal DI.", "BullMQ deserialises the JSON data for you."],
      explanation: "If `markPaid` throws (or the worker crashes) after the charge, BullMQ retries the job and charges again. Check the order status first and pass an idempotency key to the payment provider.",
    },
    {
      id: "q-schedule-features",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about `@nestjs/schedule` are true? (Select all that apply)",
      options: [
        "`@Cron`, `@Interval` and `@Timeout` run inside the current process",
        "Missed ticks while the process is down are replayed on startup",
        "`SchedulerRegistry` lets you add or stop jobs at runtime",
        "Each replica runs its own timers",
      ],
      answers: [0, 2, 3],
      optionNotes: [null, "Nothing is persisted; missed ticks are lost.", null, null],
      explanation: "`@nestjs/schedule` creates in-memory timers per process. It is simple and fine for per-instance housekeeping, but it is not durable or coordinated across replicas.",
    },
    {
      id: "q-unrecoverable",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which BullMQ error class do you throw from `process()` to fail a job immediately without using its remaining attempts?",
      accepted: ["UnrecoverableError", "new UnrecoverableError", "new UnrecoverableError()"],
      explanation: "`throw new UnrecoverableError('card declined')` moves the job directly to the failed state.",
    },
  ],

  recap: [
    "Queue slow, unreliable or bursty work; return `202 Accepted` and let workers process it with retries.",
    "`@nestjs/bullmq`: `forRootAsync` connection, `registerQueue`, `@InjectQueue` + `queue.add`, `@Processor` + `WorkerHost.process`.",
    "Job options: `attempts`, exponential `backoff`, `jobId` dedup, `delay`, `priority`, `removeOnComplete`/`removeOnFail`.",
    "Recurring work: BullMQ `upsertJobScheduler`; `@Cron` runs in every replica, so coordinate it with a queue or a lock.",
    "Delivery is at least once: handlers must be idempotent; exhausted jobs go to a dead-letter queue with an alert.",
    "Run workers as a separate `createApplicationContext` process with graceful shutdown.",
  ],

  flashcards: [
    { id: "fc-bq-processor", kind: "syntax", front: "Shape of a `@nestjs/bullmq` consumer?", back: "`@Processor('orders') class X extends WorkerHost { async process(job: Job) { ... } }`" },
    { id: "fc-bq-backoff", kind: "concept", front: "Exponential backoff formula in BullMQ?", back: "`delay * 2^(attemptsMade - 1)`: 1s, 2s, 4s, 8s for `delay: 1000`." },
    { id: "fc-bq-jobid", kind: "concept", front: "How does a custom `jobId` deduplicate jobs?", back: "Adding a job whose id already exists is ignored, so `process-order-<id>` yields one job per order." },
    { id: "fc-bq-alo", kind: "interview", front: "Why must job handlers be idempotent?", back: "Delivery is at least once: retries, stalled-job recovery and duplicate enqueues can run a handler more than once." },
    { id: "fc-bq-cron", kind: "mistake", front: "Problem with `@Cron` in a multi-replica app?", back: "Every replica fires it. Use a BullMQ job scheduler, a bucketed `jobId`, or a Redis lock." },
    { id: "fc-bq-dlq", kind: "definition", front: "Dead-letter queue?", back: "Where jobs that exhausted their attempts (or failed unrecoverably) are parked for inspection, alerting and manual retry." },
  ],

  references: [
    { label: "NestJS: Queues", url: "https://docs.nestjs.com/techniques/queues" },
    { label: "NestJS: Task scheduling", url: "https://docs.nestjs.com/techniques/task-scheduling" },
    { label: "BullMQ documentation", url: "https://docs.bullmq.io/" },
    { label: "BullMQ: Retrying failing jobs", url: "https://docs.bullmq.io/guide/retrying-failing-jobs" },
    { label: "BullMQ: Job schedulers", url: "https://docs.bullmq.io/guide/job-schedulers" },
    { label: "BullMQ: Going to production", url: "https://docs.bullmq.io/guide/going-to-production" },
  ],
};

export default backgroundJobsQueues;
