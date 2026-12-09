import type { Lesson } from "@/types/content";

const microservicesTransports: Lesson = {
  slug: "microservices-transports",
  title: "Nest Microservices: Transports, Message Patterns and Clients",
  level: "expert",
  minutes: 60,
  summary: "Build message-driven Nest services with `@nestjs/microservices`: standalone and hybrid apps, the built-in transporters, request-response vs event patterns, ClientProxy, transport contexts with manual acknowledgement, RPC error handling and gRPC.",
  objectives: [
    "Bootstrap a standalone microservice with `NestFactory.createMicroservice` and a hybrid HTTP + microservice app with `connectMicroservice` and `startAllMicroservices`",
    "Choose a transporter (TCP, Redis, NATS, MQTT, RabbitMQ, Kafka, gRPC) based on delivery guarantees and operational cost",
    "Distinguish `@MessagePattern` (request-response) from `@EventPattern` (fire-and-forget) and `send()` from `emit()`",
    "Register clients with `ClientsModule.registerAsync` and consume them safely with `firstValueFrom` and `timeout`",
    "Use `@Payload` and `@Ctx` to read transport context, including manual acknowledgement with `RmqContext`",
    "Map errors across the wire with `RpcException` and RPC exception filters, and define gRPC services from `.proto` files",
  ],
  keyConcepts: ["@nestjs/microservices", "Transporter", "Standalone vs hybrid app", "@MessagePattern", "@EventPattern", "ClientProxy", "send() vs emit()", "Cold vs hot Observable", "@Payload / @Ctx", "RmqContext ack", "RpcException", "gRPC + .proto", "unwrap() and status (Nest 11)"],

  what: `\`@nestjs/microservices\` lets a Nest application receive work over something other than HTTP: a TCP socket, a Redis or NATS subject, an MQTT topic, a RabbitMQ queue, a Kafka topic or a gRPC service. The programming model stays the same as for HTTP: modules, providers, dependency injection, guards, interceptors, pipes and filters all work. Only the **controller decorators** change:

- \`@MessagePattern(pattern)\` marks a handler for **request-response** messages: the caller waits for the return value.
- \`@EventPattern(pattern)\` marks a handler for **events**: the publisher does not wait for, and never receives, a result.

The code that talks to the transport is called a **transporter** (a server strategy on the receiving side and a \`ClientProxy\` on the sending side). The same handler can be served over TCP during development and RabbitMQ in production by changing only the bootstrap options. A process can be a pure microservice (\`NestFactory.createMicroservice\`) or a **hybrid application**: a normal HTTP app that *also* listens on one or more transports.`,

  why: `Once an order-management API grows, some work no longer belongs in the HTTP request: sending confirmation emails, charging cards through a payment provider, reserving stock in a warehouse system. Doing it inline makes the request slow and couples the API's availability to every downstream system. Message-based communication lets you:

- **Decouple in time**: \`orders\` emits \`order.created\` and returns 201 immediately; \`notifications\` sends the email when it can.
- **Scale and deploy independently**: the payments worker can run three replicas behind a queue while the API runs ten.
- **Survive downstream outages**: a durable broker (RabbitMQ, Kafka) keeps messages until the consumer is back.

Nest's abstraction matters because transports are an infrastructure decision that changes over time. Writing handlers against patterns rather than against \`amqplib\` or \`kafkajs\` directly keeps business code portable and testable, while transport contexts still give you the low-level control (acks, headers, partitions) when you need it.`,

  how: `**Server side.** \`NestFactory.createMicroservice(AppModule, { transport, options })\` builds the same DI container as an HTTP app, but instead of an HTTP adapter it instantiates a **server strategy** for the chosen transport (\`ServerTCP\`, \`ServerRMQ\`, \`ServerKafka\`...). During init, Nest scans controllers for \`@MessagePattern\`/\`@EventPattern\` metadata and registers each handler in the server's handler map under a **normalized pattern** (strings as-is, objects serialized with keys sorted). When a packet arrives, the server deserializes it, looks up the handler, runs it through the usual guards → interceptors → pipes → handler → filters chain (with an \`RpcArgumentsHost\` instead of an HTTP one) and, for messages, serializes the result back to the caller.

**Client side.** \`ClientsModule.register/registerAsync\` creates a \`ClientProxy\` provider under an injection token. \`client.send(pattern, data)\` returns a **cold** Observable: nothing is sent until you subscribe (\`firstValueFrom\` subscribes). The proxy attaches a unique **id** to the packet and stores a callback in a routing map; when a response packet with that id arrives, the Observable emits and completes. \`client.emit(pattern, data)\` sends a packet **without** an id and returns a **hot** Observable: the event is dispatched immediately whether or not anyone subscribes, and no reply is expected.

**Transport differences.** TCP is point-to-point with no broker (no durability). Redis and NATS core are pub/sub without persistence. RabbitMQ and Kafka are durable brokers with acknowledgement or offset semantics. gRPC is strongly typed request-response over HTTP/2 driven by \`.proto\` contracts and uses \`@GrpcMethod\` instead of string patterns.`,

  subtopics: [
    {
      title: "Standalone microservice vs hybrid application",
      body: `A **standalone microservice** has no HTTP server at all: \`NestFactory.createMicroservice(AppModule, options)\` then \`await app.listen()\`. Use it for pure workers (a notifications consumer, a payments RPC service).

A **hybrid application** is an HTTP app that also consumes messages. Call \`app.connectMicroservice(options)\` once per transport, then \`await app.startAllMicroservices()\` **before** \`app.listen(port)\`. By default the connected microservices do **not** inherit global pipes, guards, interceptors and filters registered with \`app.useGlobal*()\`; pass \`{ inheritAppConfig: true }\` as the second argument to share them. A hybrid app is the usual first step when splitting a monolith: the orders API keeps serving REST while it starts consuming \`payment.succeeded\` events from a queue.

Install the package (and the driver for your transporter) first: \`npm i @nestjs/microservices\` plus e.g. \`amqplib amqp-connection-manager\` for RabbitMQ, \`kafkajs\` for Kafka, \`ioredis\` for Redis, \`nats\` for NATS, \`mqtt\` for MQTT, \`@grpc/grpc-js @grpc/proto-loader\` for gRPC.`,
      code: {
        language: "typescript",
        filename: "apps/payments/src/main.ts + apps/orders/src/main.ts",
        code: `// Standalone: the payments service has no HTTP endpoints
async function bootstrapPayments() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(PaymentsModule, {
    transport: Transport.TCP,
    options: { host: "0.0.0.0", port: 4001 },
  });
  app.enableShutdownHooks();
  await app.listen();
}

// Hybrid: the orders API serves REST and consumes RabbitMQ messages
async function bootstrapOrders() {
  const app = await NestFactory.create(OrdersModule);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  app.connectMicroservice<MicroserviceOptions>(
    {
      transport: Transport.RMQ,
      options: {
        urls: [process.env.RABBITMQ_URL!],
        queue: "orders",
        queueOptions: { durable: true },
        noAck: false,          // we acknowledge manually (see RmqContext below)
        prefetchCount: 10,     // at most 10 unacknowledged messages in flight
      },
    },
    { inheritAppConfig: true },  // share the global ValidationPipe, filters, interceptors
  );

  await app.startAllMicroservices();
  await app.listen(3000);
}`,
      },
    },
    {
      title: "The built-in transporters (the Transport enum)",
      body: `| Transport | Model | Durability | Typical use |
|---|---|---|---|
| \`Transport.TCP\` (default) | Point-to-point socket, JSON over a length-prefixed stream | None: if the server is down the call fails | Internal RPC in development or simple setups |
| \`Transport.REDIS\` | Redis pub/sub channels | None (pub/sub is fire-and-forget) | Cheap broadcast when Redis already exists |
| \`Transport.NATS\` | NATS subjects; \`queue\` option for load-balanced queue groups | None in NATS core (JetStream needs a custom transporter) | Low-latency RPC and events |
| \`Transport.MQTT\` | MQTT topics with QoS levels | Depends on QoS and broker | IoT devices |
| \`Transport.RMQ\` | RabbitMQ queues | Durable queues, acks, dead-lettering | Reliable work queues, events between services |
| \`Transport.KAFKA\` | Kafka topics, partitions, consumer groups | Durable log with offsets and replay | High-throughput event streaming |
| \`Transport.GRPC\` | HTTP/2 + Protocol Buffers | None (synchronous RPC) | Typed, low-latency service-to-service calls, streaming |

Some transporters need extra care for request-response. With Kafka, \`send()\` needs a reply topic: call \`client.subscribeToResponseOf('payments.charge')\` in \`onModuleInit\` and \`await client.connect()\`. Nest also appends \`-server\` / \`-client\` to Kafka \`clientId\` and \`groupId\` by default so a hybrid app's server and client do not share a consumer group. For anything not in the list (SQS, Google Pub/Sub, NATS JetStream) you can implement a **custom transporter** by extending \`Server\` and \`ClientProxy\` and passing \`{ strategy: new MyServer() }\`.`,
    },
    {
      title: "@MessagePattern vs @EventPattern, send() vs emit()",
      body: `Choose by asking *does the caller need the answer to continue?*

- **Request-response** (\`@MessagePattern\` + \`client.send\`): "charge this order and tell me the payment id". The caller blocks (asynchronously) on the reply, so it must also handle **timeouts** and **remote errors**. Only **one** handler per message pattern makes sense.
- **Event** (\`@EventPattern\` + \`client.emit\`): "an order was created". The publisher does not know or care who listens. **Several** handlers (even in the same app) may subscribe to the same event pattern, and the handler's return value is discarded.

Patterns can be strings (\`'order.created'\`) or objects (\`{ cmd: 'charge', v: 1 }\`). Object patterns are normalized with **sorted keys**, so \`{ v: 1, cmd: 'charge' }\` matches the same handler. Prefer dotted string patterns for brokers, since they map naturally onto queue, subject or topic names.

\`send()\` returns a **cold** Observable: no message leaves the process until something subscribes. Forgetting to subscribe (or to \`await firstValueFrom(...)\`) is the most common "my message never arrives" bug. \`emit()\` returns a **hot** Observable: the event is dispatched immediately, and subscribing only lets you observe completion or a publish error.`,
      code: {
        language: "typescript",
        filename: "apps/payments/src/payments.controller.ts",
        code: `@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  // Request-response: the orders API waits for this return value
  @MessagePattern("payments.charge")
  charge(@Payload() dto: ChargeOrderDto): Promise<PaymentResult> {
    return this.payments.charge(dto);
  }

  // Event: no reply; several services may listen to order.cancelled
  @EventPattern("order.cancelled")
  async onOrderCancelled(@Payload("orderId") orderId: string) {
    await this.payments.refundIfCaptured(orderId);
  }
}`,
      },
    },
    {
      title: "Registering and using clients: ClientsModule.registerAsync",
      body: `\`ClientsModule.registerAsync([...])\` creates one \`ClientProxy\` per entry, under the \`name\` token, with options computed from injected config. Inject it with \`@Inject('PAYMENTS')\`.

Turn the Observable into a Promise with \`firstValueFrom\` (from \`rxjs\`) and **always** add a \`timeout\`: by default a request whose reply never arrives waits forever, holding the HTTP request that triggered it. Map transport errors to HTTP errors at the boundary (\`TimeoutError\` → 504, remote business errors → 4xx).

Clients connect lazily on the first call. Call \`await client.connect()\` in \`onApplicationBootstrap\` if you prefer to fail fast at startup, and let Nest close them on shutdown (\`enableShutdownHooks()\`).`,
      code: {
        language: "typescript",
        filename: "apps/orders/src/payments/payments.client.ts",
        code: `@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: "PAYMENTS",
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.TCP,
          options: { host: config.getOrThrow("PAYMENTS_HOST"), port: config.getOrThrow<number>("PAYMENTS_PORT") },
        }),
      },
    ]),
  ],
  providers: [PaymentsClient],
  exports: [PaymentsClient],
})
export class PaymentsClientModule {}

@Injectable()
export class PaymentsClient {
  constructor(@Inject("PAYMENTS") private readonly client: ClientProxy) {}

  async charge(orderId: string, amountCents: number): Promise<PaymentResult> {
    try {
      return await firstValueFrom(
        this.client.send<PaymentResult>("payments.charge", { orderId, amountCents }).pipe(timeout(3000)),
      );
    } catch (err) {
      if (err instanceof TimeoutError) throw new GatewayTimeoutException("Payments did not answer in time");
      throw new BadGatewayException(err?.message ?? "Payment failed");
    }
  }
}`,
      },
    },
    {
      title: "@Payload, @Ctx and transport contexts (manual ack with RabbitMQ)",
      body: `\`@Payload()\` injects the message data (optionally a property: \`@Payload('orderId')\`, and pipes work as with \`@Body()\`). \`@Ctx()\` injects a transport-specific context: \`TcpContext\`, \`RedisContext\`, \`NatsContext\` (subject, headers), \`MqttContext\` (topic, packet), \`RmqContext\` (channel, raw message), \`KafkaContext\` (topic, partition, offset, consumer).

With RabbitMQ the default is \`noAck: true\`: the broker considers a message delivered as soon as it is pushed, so a crash mid-handler **loses** it. Set \`noAck: false\` and acknowledge yourself **after** the work succeeds. If the handler fails, \`nack\` it: with \`requeue: false\` and a dead-letter exchange configured on the queue, poison messages go to a DLQ instead of looping forever. Because a crash after the work but before the \`ack\` causes redelivery, the handler must be **idempotent** (see *Distributed patterns*).`,
      code: {
        language: "typescript",
        filename: "apps/notifications/src/order-events.controller.ts",
        code: `@Controller()
export class OrderEventsController {
  constructor(private readonly mailer: OrderMailer) {}

  @EventPattern("order.created")
  async onOrderCreated(@Payload() event: OrderCreatedEvent, @Ctx() context: RmqContext) {
    const channel = context.getChannelRef();
    const message = context.getMessage();
    try {
      await this.mailer.sendConfirmation(event);   // idempotent: keyed by event.eventId
      channel.ack(message);
    } catch (err) {
      channel.nack(message, false, false);         // no requeue: goes to the dead-letter queue
    }
  }
}`,
      },
    },
    {
      title: "Errors across the wire: RpcException and RPC exception filters",
      body: `HTTP exceptions mean nothing on a queue. In a microservice handler throw \`RpcException\` with a string or an object (\`{ code: 'CARD_DECLINED', message: '...' }\`). Nest's built-in \`BaseRpcExceptionFilter\` sends the error to the caller: an object passes through as is, a string becomes \`{ status: 'error', message }\`. **Any other exception** (including \`BadRequestException\` from a \`ValidationPipe\`) becomes \`{ status: 'error', message: 'Internal server error' }\`, hiding the real cause.

Custom filters implement \`RpcExceptionFilter\` and must **return an Observable** (\`throwError(() => ...)\`), not write to a response. On the client, \`firstValueFrom\` rejects with the error object. For events there is nobody to reply to: the filter is where you log, and the transport decides about redelivery.`,
      code: {
        language: "typescript",
        filename: "apps/payments/src/rpc-exception.filter.ts",
        code: `@Catch()
export class AllRpcExceptionsFilter implements RpcExceptionFilter<unknown> {
  private readonly logger = new Logger(AllRpcExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): Observable<never> {
    if (exception instanceof RpcException) {
      return throwError(() => exception.getError());
    }
    if (exception instanceof HttpException) {           // e.g. BadRequestException from ValidationPipe
      return throwError(() => ({ code: "BAD_REQUEST", status: exception.getStatus(), details: exception.getResponse() }));
    }
    this.logger.error(exception, { pattern: host.switchToRpc().getContext() });
    return throwError(() => ({ code: "INTERNAL", message: "Internal server error" }));
  }
}

// Alternative: make the ValidationPipe throw RpcException directly
new ValidationPipe({ exceptionFactory: (errors) => new RpcException({ code: "VALIDATION", errors }) });`,
      },
    },
    {
      title: "gRPC: contracts first with .proto and @GrpcMethod",
      body: `gRPC differs from the other transporters: the contract is a \`.proto\` file, messages are binary Protocol Buffers over HTTP/2, and handlers are bound with \`@GrpcMethod('ServiceName', 'MethodName')\` (or \`@GrpcStreamMethod\` for streaming). The client is a \`ClientGrpc\`; call \`getService<T>('PaymentsService')\` in \`onModuleInit\` to get a typed stub whose methods return Observables. \`@grpc/proto-loader\` converts \`snake_case\` fields to \`camelCase\` by default (\`keepCase: false\`), so \`order_id\` arrives as \`orderId\`.

Errors use gRPC status codes: throw \`new RpcException({ code: status.FAILED_PRECONDITION, message: '...' })\` with \`status\` from \`@grpc/grpc-js\`. Tools such as \`ts-proto\` can generate the TypeScript interfaces from the \`.proto\` file so client and server share one source of truth.`,
      code: {
        language: "text",
        filename: "libs/contracts/proto/payments.proto",
        code: `syntax = "proto3";

package payments;

service PaymentsService {
  rpc Charge (ChargeRequest) returns (ChargeReply);
}

message ChargeRequest {
  string order_id = 1;
  int32 amount_cents = 2;
  string currency = 3;
}

message ChargeReply {
  string payment_id = 1;
  string status = 2;      // "CAPTURED" | "DECLINED"
}`,
      },
    },
    {
      title: "NestJS 11 additions: unwrap(), status and on()",
      body: `NestJS 11 made transporters less of a black box. Stated conservatively (check the *Microservices basics* page for your exact minor version):

- **\`unwrap()\`** on clients and servers returns the underlying driver instance (for example the \`net.Server\`, the NATS connection or the Kafka client), for things Nest's options do not expose.
- **\`status\`** is an Observable on clients and servers that emits transporter-specific connection states (such as \`connected\` / \`disconnected\`), useful for health checks and logging.
- **\`on(event, callback)\`** subscribes to internal driver events (errors, reconnects) without reaching into private fields.

Before Nest 11 these needed casts to private properties (\`(client as any).client\`), which broke on upgrades. Nest 11 also requires Node.js 20 or newer, so the Node 24 LTS baseline of this course is fine.`,
      code: {
        language: "typescript",
        filename: "apps/orders/src/payments/payments-health.ts",
        code: `@Injectable()
export class PaymentsConnectionMonitor implements OnApplicationBootstrap {
  private readonly logger = new Logger("PaymentsConnection");
  constructor(@Inject("PAYMENTS") private readonly client: ClientProxy) {}

  onApplicationBootstrap() {
    this.client.status.subscribe((state) => this.logger.log("payments client: " + state));
  }
}`,
      },
    },
  ],

  syntax: {
    body: "The minimum to send a request and an event from the orders API to a payments microservice.",
    code: {
      language: "typescript",
      filename: "overview.ts",
      code: `// Server (payments)
const app = await NestFactory.createMicroservice<MicroserviceOptions>(PaymentsModule, {
  transport: Transport.TCP,
  options: { port: 4001 },
});
await app.listen();

@Controller()
export class PaymentsController {
  @MessagePattern("payments.charge")                   // request-response
  charge(@Payload() data: ChargeDto, @Ctx() ctx: TcpContext) { /* return a value or Observable */ }

  @EventPattern("order.cancelled")                     // fire-and-forget
  onCancelled(@Payload() data: OrderCancelledEvent) { /* return value is ignored */ }
}

// Client (orders)
ClientsModule.register([{ name: "PAYMENTS", transport: Transport.TCP, options: { port: 4001 } }]);

constructor(@Inject("PAYMENTS") private readonly payments: ClientProxy) {}

const result = await firstValueFrom(this.payments.send("payments.charge", dto).pipe(timeout(3000)));
this.payments.emit("order.cancelled", { orderId });   // dispatched immediately (hot)

// Errors
throw new RpcException({ code: "CARD_DECLINED", message: "Card declined" });`,
    },
  },

  examples: [
    {
      id: "pattern-routing-model",
      title: "How a transporter routes packets to handlers",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A toy model of the server side of @nestjs/microservices.
function normalizePattern(pattern) {
  if (typeof pattern === "string") return pattern;
  const sorted = {};
  for (const key of Object.keys(pattern).sort()) sorted[key] = pattern[key];
  return JSON.stringify(sorted);               // { v, cmd } and { cmd, v } give the same route
}

class ToyServer {
  messageHandlers = new Map();   // @MessagePattern: one handler per route
  eventHandlers = new Map();     // @EventPattern: many handlers per route

  addMessageHandler(pattern, fn) { this.messageHandlers.set(normalizePattern(pattern), fn); }
  addEventHandler(pattern, fn) {
    const route = normalizePattern(pattern);
    this.eventHandlers.set(route, [...(this.eventHandlers.get(route) || []), fn]);
  }

  async handlePacket(packet) {
    const route = normalizePattern(packet.pattern);
    if (packet.id === undefined) {                  // no id: this is an event
      for (const h of this.eventHandlers.get(route) || []) await h(packet.data);
      return "no reply";
    }
    const handler = this.messageHandlers.get(route);
    if (!handler) {
      return { id: packet.id, err: "There is no matching message handler defined in the remote service.", isDisposed: true };
    }
    try {
      return { id: packet.id, response: await handler(packet.data), isDisposed: true };
    } catch (e) {
      return { id: packet.id, err: e.message, isDisposed: true };
    }
  }
}

const server = new ToyServer();
server.addMessageHandler({ cmd: "charge", v: 1 }, (d) => ({ orderId: d.orderId, status: "CAPTURED" }));
server.addEventHandler("order.created", (d) => console.log("email for", d.orderId));
server.addEventHandler("order.created", (d) => console.log("analytics for", d.orderId));

console.log(await server.handlePacket({ id: "1", pattern: { v: 1, cmd: "charge" }, data: { orderId: "o-7" } }));
console.log(await server.handlePacket({ pattern: "order.created", data: { orderId: "o-7" } }));
console.log(await server.handlePacket({ id: "2", pattern: "payments.refund", data: {} }));`,
      expectedOutput: `{ id: '1', response: { orderId: 'o-7', status: 'CAPTURED' }, isDisposed: true }
email for o-7
analytics for o-7
no reply
{ id: '2', err: 'There is no matching message handler defined in the remote service.', isDisposed: true }`,
      explanation: "Packets with an `id` are messages and get a response packet carrying the same id; packets without one are events and fan out to every registered handler. The object pattern matches although its keys were sent in a different order, because Nest normalizes patterns with sorted keys. The last line is the exact error text Nest returns for an unknown message pattern.",
    },
    {
      id: "cold-send-hot-emit",
      title: "send() is cold, emit() is hot, and timeouts are your job",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Minimal Observable + firstValueFrom + timeout, enough to model ClientProxy.
class Observable {
  constructor(producer) { this.producer = producer; }
  subscribe(observer) { this.producer(observer); }
}
const firstValueFrom = (obs) => new Promise((resolve, reject) => obs.subscribe({ next: resolve, error: reject }));
const withTimeout = (obs, ms) => new Observable((observer) => {
  const timer = setTimeout(() => observer.error(new Error("Timeout has occurred")), ms);
  obs.subscribe({
    next: (v) => { clearTimeout(timer); observer.next(v); },
    error: (e) => { clearTimeout(timer); observer.error(e); },
  });
});

const wire = [];                                              // what actually left the process
const remote = { "orders.get": (id) => ({ id, status: "PAID" }) }; // "slow.report" never answers

function send(pattern, data) {                                // cold: work happens on subscribe
  return new Observable((observer) => {
    wire.push("request " + pattern);
    const handler = remote[pattern];
    if (handler) Promise.resolve().then(() => observer.next(handler(data)));
  });
}
function emit(pattern, data) {                                // hot: dispatched right now
  wire.push("event " + pattern);
  return new Observable((observer) => observer.next(undefined));
}

const pending = send("orders.get", 42);
emit("order.created", { id: 43 });
console.log(wire);                       // the request has not been sent yet
console.log(await firstValueFrom(pending));
console.log(wire);

try {
  await firstValueFrom(withTimeout(send("slow.report", {}), 20));
} catch (e) {
  console.log("caught:", e.message);
}`,
      expectedOutput: `[ 'event order.created' ]
{ id: 42, status: 'PAID' }
[ 'event order.created', 'request orders.get' ]
caught: Timeout has occurred`,
      explanation: "Creating the `send()` Observable does nothing; `firstValueFrom` subscribes and only then is the request written to the wire. `emit()` writes immediately. Without the `timeout` operator the last call would wait forever; with it, the caller gets rxjs's `TimeoutError` (message `Timeout has occurred`) and can map it to a 504.",
    },
    {
      id: "rmq-consumer-ack",
      title: "Reliable RabbitMQ consumer with manual ack and RPC error mapping",
      level: "advanced",
      language: "typescript",
      filename: "apps/payments/src/payments.controller.ts",
      code: `@Controller()
@UseFilters(AllRpcExceptionsFilter)
export class PaymentsController {
  private readonly logger = new Logger(PaymentsController.name);
  constructor(private readonly payments: PaymentsService) {}

  @MessagePattern("payments.charge")
  async charge(@Payload(new ValidationPipe({ exceptionFactory: (e) => new RpcException({ code: "VALIDATION", errors: e }) })) dto: ChargeOrderDto,
               @Ctx() ctx: RmqContext) {
    const channel = ctx.getChannelRef();
    const msg = ctx.getMessage();
    try {
      const result = await this.payments.charge(dto);        // idempotent on dto.orderId
      channel.ack(msg);
      return result;                                           // sent to the reply queue
    } catch (err) {
      channel.ack(msg);                                        // a business error is a final answer, do not redeliver
      if (err instanceof CardDeclinedError) {
        throw new RpcException({ code: "CARD_DECLINED", message: err.message });
      }
      throw err;                                               // filter turns it into { code: "INTERNAL" }
    }
  }

  @EventPattern("order.cancelled")
  async onCancelled(@Payload() event: OrderCancelledEvent, @Ctx() ctx: RmqContext) {
    const channel = ctx.getChannelRef();
    const msg = ctx.getMessage();
    try {
      await this.payments.refundIfCaptured(event.orderId);
      channel.ack(msg);
    } catch (err) {
      this.logger.error("refund failed for " + event.orderId, err as Error);
      channel.nack(msg, false, false);                         // dead-letter it for inspection/replay
    }
  }
}`,
      explanation: "With `noAck: false` every path must ack or nack, otherwise the channel stops receiving once `prefetchCount` messages are unacknowledged. Business failures (card declined) are acknowledged and returned as structured `RpcException` errors; infrastructure failures on events are dead-lettered rather than requeued in a tight loop. The parameter-scoped `ValidationPipe` throws `RpcException` so validation errors reach the caller instead of becoming \"Internal server error\".",
    },
    {
      id: "orders-hybrid-real-world",
      title: "Real-world: orders API calling payments over gRPC and publishing events to RabbitMQ",
      level: "real-world",
      language: "typescript",
      filename: "apps/orders/src/orders.module.ts + orders.service.ts",
      code: `@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: "PAYMENTS_GRPC",
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.GRPC,
          options: {
            package: "payments",
            protoPath: join(__dirname, "../../../libs/contracts/proto/payments.proto"),
            url: config.getOrThrow("PAYMENTS_GRPC_URL"),          // e.g. payments:5000
          },
        }),
      },
      {
        name: "EVENTS",
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.RMQ,
          options: { urls: [config.getOrThrow("RABBITMQ_URL")], queue: "notifications", queueOptions: { durable: true } },
        }),
      },
    ]),
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}

interface PaymentsServiceClient {
  charge(req: { orderId: string; amountCents: number; currency: string }): Observable<{ paymentId: string; status: string }>;
}

@Injectable()
export class OrdersService implements OnModuleInit {
  private payments!: PaymentsServiceClient;

  constructor(
    @Inject("PAYMENTS_GRPC") private readonly grpc: ClientGrpc,
    @Inject("EVENTS") private readonly events: ClientProxy,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    this.payments = this.grpc.getService<PaymentsServiceClient>("PaymentsService");
  }

  async place(customerId: string, dto: CreateOrderDto) {
    const order = await this.prisma.order.create({ data: { customerId, status: "PENDING", totalCents: dto.totalCents } });
    const reply = await firstValueFrom(
      this.payments.charge({ orderId: order.id, amountCents: order.totalCents, currency: "EUR" }).pipe(timeout(3000)),
    );
    const status = reply.status === "CAPTURED" ? "PAID" : "PAYMENT_FAILED";
    const updated = await this.prisma.order.update({ where: { id: order.id }, data: { status } });
    if (status === "PAID") {
      await lastValueFrom(this.events.emit("order.paid", { eventId: randomUUID(), orderId: order.id, customerId }));
    }
    return updated;
  }
}

// apps/payments/src/payments.grpc.controller.ts
@Controller()
export class PaymentsGrpcController {
  constructor(private readonly payments: PaymentsService) {}

  @GrpcMethod("PaymentsService", "Charge")
  async charge(data: { orderId: string; amountCents: number; currency: string }) {
    if (data.amountCents <= 0) {
      throw new RpcException({ code: status.INVALID_ARGUMENT, message: "amount must be positive" });
    }
    return this.payments.charge(data);       // { paymentId, status }
  }
}`,
      explanation: "A typical split: synchronous, typed gRPC for the call whose answer the API needs (was the card charged?), and a durable RabbitMQ event for consequences that can happen later (send the receipt). Note the remaining weakness: if the process crashes between the database update and `emit`, the event is lost. The *Distributed patterns* lesson fixes exactly that with a transactional outbox.",
    },
  ],

  internals: `### The TCP wire format

\`ServerTCP\` and \`ClientTCP\` exchange JSON over a socket using a length prefix: \`<byteLength>#<json>\`, which lets the receiver split a stream into messages. A request packet is \`{ pattern, data, id }\`; an event packet is \`{ pattern, data }\`; a response packet is \`{ id, response?, err?, isDisposed? }\`. \`isDisposed\` signals that a (possibly streaming) response is complete. You can replace JSON with your own \`serializer\`/\`deserializer\` options on server and client.

### What ClientProxy.send does

\`send()\` returns \`new Observable(observer => ...)\`. On subscription it calls \`connect()\` (once, shared), creates the packet with a random id, stores \`id → callback\` in a **routing map** and writes the packet. Incoming responses are matched by id, which is how many concurrent requests share one connection and can return **out of order**. Unsubscribing (for example because \`timeout\` fired) removes the routing-map entry, so a late reply is silently dropped. The remote handler, however, **has still executed**: a timeout tells you nothing about whether the payment happened, which is why remote operations should be idempotent.

### Server dispatch

At bootstrap, \`ListenersController\` walks every controller's methods, reads the pattern metadata and calls \`server.addHandler(pattern, callback, isEventHandler)\`. The callback is built by \`RpcContextCreator\`, which wraps the method with guards, interceptors, pipes and the exception filter chain, exactly like \`RouterExecutionContext\` does for HTTP; that is why \`context.getType()\` returns \`'rpc'\` inside a guard and \`context.switchToRpc().getData()\` returns the payload. Handlers may return a value, a Promise or an Observable; an Observable that emits several values is streamed back as several response packets before the final \`isDisposed\`.

### Brokers change the semantics, not the API

With RabbitMQ, \`send()\` uses a reply queue (RabbitMQ's *direct reply-to*) and a correlation id; \`emit()\` publishes to the configured queue. With Kafka, events are records on a topic (the key decides the partition, and ordering is per partition), while request-response uses a reply topic. Delivery guarantees (at-most-once vs at-least-once) come from the broker plus your ack/commit strategy, not from Nest.`,

  mistakes: [
    {
      title: "Calling send() without subscribing",
      explanation: "`send()` is cold. Without `subscribe`, `firstValueFrom` or `lastValueFrom`, nothing is sent and the remote handler never runs, with no error.",
      wrong: { language: "typescript", code: `this.payments.send("payments.charge", dto);   // nothing happens
return { status: "processing" };` },
      right: { language: "typescript", code: `const result = await firstValueFrom(this.payments.send("payments.charge", dto).pipe(timeout(3000)));` },
    },
    {
      title: "No timeout on request-response calls",
      explanation: "If the remote service is down (TCP) or slow (broker), the request waits indefinitely, tying up the HTTP request and memory. Always pipe `timeout(ms)` and map `TimeoutError` to a 504 or a retry decision.",
      wrong: { language: "typescript", code: `return firstValueFrom(this.inventory.send("stock.reserve", items));` },
      right: { language: "typescript", code: `return firstValueFrom(this.inventory.send("stock.reserve", items).pipe(timeout(2000)));` },
    },
    {
      title: "Throwing HttpException in a microservice handler",
      explanation: "`BaseRpcExceptionFilter` only understands `RpcException`; any other error reaches the caller as `{ status: 'error', message: 'Internal server error' }`. The same happens with a default `ValidationPipe`, which throws `BadRequestException`.",
      wrong: { language: "typescript", code: `@MessagePattern("payments.charge")
charge(@Payload() dto: ChargeDto) {
  if (dto.amountCents <= 0) throw new BadRequestException("Invalid amount");
}` },
      right: { language: "typescript", code: `@MessagePattern("payments.charge")
charge(@Payload() dto: ChargeDto) {
  if (dto.amountCents <= 0) throw new RpcException({ code: "INVALID_AMOUNT", message: "Invalid amount" });
}` },
    },
    {
      title: "Using @MessagePattern for something nobody needs to wait for",
      explanation: "Sending emails or updating analytics via `send()` makes the orders API wait for (and fail with) the notifications service, re-creating the coupling you split to avoid. Notifications are events: `emit()` + `@EventPattern`.",
    },
    {
      title: "noAck: false without acknowledging on every path",
      explanation: "If one branch (often the error path) forgets `ack`/`nack`, the message stays unacknowledged; after `prefetchCount` such messages the consumer receives nothing more and looks hung. Acknowledge in `try`/`catch` or a `finally`.",
    },
  ],

  bestPractices: [
    "Use events (`emit` + `@EventPattern`) by default between services; reserve request-response for cases where the caller truly needs the answer now.",
    "Wrap every `send()` in `firstValueFrom(...pipe(timeout(ms)))` and translate `TimeoutError` and remote errors to HTTP errors at the API boundary.",
    "Prefer a durable broker (RabbitMQ, Kafka) over TCP/Redis pub/sub for anything that must not be lost; set `noAck: false` and ack after the work succeeds.",
    "Name patterns as versioned, dotted strings (`order.created`, `payments.charge.v2`) and keep payload types in a shared contracts library.",
    "Throw `RpcException` with a structured `{ code, message }` object and install one RPC exception filter per service; make the `ValidationPipe` produce `RpcException` too.",
    "Use `inheritAppConfig: true` for hybrid apps so global pipes, interceptors and filters apply to message handlers.",
    "Keep handlers thin: a controller method maps the message to a service call, exactly as HTTP controllers do, so the service can be unit-tested without a broker.",
  ],

  interview: [
    {
      question: "What is the difference between `send()` and `emit()` on a ClientProxy?",
      answer: "`send()` implements request-response: it returns a cold Observable, sends a packet with a correlation id only when subscribed, and emits the remote handler's return value (or errors). It targets `@MessagePattern` handlers. `emit()` publishes an event without an id, is hot (dispatched immediately), expects no reply and targets `@EventPattern` handlers, of which there may be several. Use `send` when you need the answer to continue, `emit` for notifications of facts.",
      level: "intermediate",
    },
    {
      question: "A payments call timed out after 3 seconds. Was the customer charged?",
      answer: "You cannot know. The timeout only means the reply did not arrive in time; the request may never have been delivered, may still be running, or may have succeeded with the reply lost. Therefore the remote operation must be idempotent (keyed by order id or an idempotency key), and the caller should either retry safely or query the status later and reconcile, never assume failure and charge again blindly.",
      level: "advanced",
    },
    {
      question: "How do errors propagate from a Nest microservice handler to the caller?",
      answer: "The handler's exception goes through the RPC exception filter chain. The built-in `BaseRpcExceptionFilter` returns `RpcException.getError()` to the client (objects as is, strings as `{ status: 'error', message }`) and converts any other error into `{ status: 'error', message: 'Internal server error' }`. The client's Observable errors with that value, so `firstValueFrom` rejects. Custom filters implement `RpcExceptionFilter` and return `throwError(() => payload)`.",
      level: "intermediate",
    },
    {
      question: "When would you choose gRPC over a message broker transport?",
      answer: "gRPC for synchronous, low-latency, strongly typed calls where the caller needs an answer and both sides are available (internal queries, pricing, payment authorization), with streaming and code generation from `.proto` contracts. A broker (RabbitMQ/Kafka) for asynchronous work and events that must survive consumer downtime, load-level traffic and fan out to multiple consumers. Many systems use both.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "toy-broker",
      title: "Build a pattern router with send() and emit()",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createBroker()` returning an object with:\n- `messagePattern(pattern, handler)`: registers a request-response handler\n- `eventPattern(pattern, handler)`: registers an event handler (several per pattern allowed)\n- `send(pattern, data)`: returns a Promise of the handler's (possibly async) result; rejects with `Error(\"There is no matching message handler defined in the remote service.\")` if no handler exists\n- `emit(pattern, data)`: calls every event handler for the pattern with `data` and returns how many were called (0 is fine, events need no listener)\n\nPatterns are strings or flat objects; object patterns must match regardless of key order, like Nest.",
      requirements: ["Normalize object patterns with sorted keys", "Multiple event handlers per pattern", "send rejects for unknown patterns", "emit never throws for unknown patterns"],
      input: `const b = createBroker(); b.messagePattern({ cmd: "sum", v: 1 }, (d) => d.a + d.b); b.send({ v: 1, cmd: "sum" }, { a: 2, b: 3 })`,
      expectedOutput: "Promise resolving to 5",
      starter: `function createBroker() {
  const messages = new Map();
  const events = new Map();
  return {
    messagePattern(pattern, handler) {
      messages.set(JSON.stringify(pattern), handler);
    },
    eventPattern(pattern, handler) {
      events.set(JSON.stringify(pattern), handler);
    },
    async send(pattern, data) {
      return messages.get(JSON.stringify(pattern))(data);
    },
    emit(pattern, data) {
      const h = events.get(JSON.stringify(pattern));
      if (h) h(data);
      return h ? 1 : 0;
    },
  };
}
`,
      hints: [
        "Write a `normalize(pattern)` helper: return strings as they are; for objects, build a new object with `Object.keys(p).sort()` and `JSON.stringify` it.",
        "Store an array of handlers per event route and push into it.",
        "In `send`, check for a missing handler and `throw` inside the async function so the Promise rejects.",
      ],
      tests: [
        { description: "string pattern request-response", call: `(() => { const b = createBroker(); b.messagePattern("orders.get", (id) => ({ id, status: "PAID" })); return b.send("orders.get", 7); })()`, expected: { id: 7, status: "PAID" } },
        { description: "object pattern matches regardless of key order", call: `(() => { const b = createBroker(); b.messagePattern({ cmd: "sum", v: 1 }, (d) => d.a + d.b); return b.send({ v: 1, cmd: "sum" }, { a: 2, b: 3 }); })()`, expected: 5 },
        { description: "unknown pattern rejects with Nest's message", call: `(async () => { try { await createBroker().send("nope", 1); return "ok"; } catch (e) { return e.message; } })()`, expected: "There is no matching message handler defined in the remote service." },
        { description: "events fan out to every handler", call: `(() => { const b = createBroker(); const seen = []; b.eventPattern("order.created", (d) => seen.push("mail:" + d.id)); b.eventPattern("order.created", (d) => seen.push("stats:" + d.id)); const n = b.emit("order.created", { id: 1 }); return [n, seen]; })()`, expected: [2, ["mail:1", "stats:1"]] },
        { description: "emit without listeners returns 0", call: `createBroker().emit("order.shipped", {})`, expected: 0, hidden: true },
        { description: "async handlers are awaited", call: `(() => { const b = createBroker(); b.messagePattern("slow", async (x) => x * 2); return b.send("slow", 21); })()`, expected: 42, hidden: true },
      ],
      solution: `function createBroker() {
  const normalize = (pattern) => {
    if (typeof pattern === "string") return pattern;
    const sorted = {};
    for (const key of Object.keys(pattern).sort()) sorted[key] = pattern[key];
    return JSON.stringify(sorted);
  };
  const messages = new Map();
  const events = new Map();
  return {
    messagePattern(pattern, handler) {
      messages.set(normalize(pattern), handler);
    },
    eventPattern(pattern, handler) {
      const route = normalize(pattern);
      if (!events.has(route)) events.set(route, []);
      events.get(route).push(handler);
    },
    async send(pattern, data) {
      const handler = messages.get(normalize(pattern));
      if (!handler) throw new Error("There is no matching message handler defined in the remote service.");
      return await handler(data);
    },
    emit(pattern, data) {
      const handlers = events.get(normalize(pattern)) || [];
      for (const h of handlers) h(data);
      return handlers.length;
    },
  };
}`,
      explanation: "This mirrors Nest's server: message handlers live in a map keyed by the normalized pattern and produce exactly one reply; event handlers are a list, all invoked, and nothing is returned to the publisher. Sorting object keys before serializing makes `{ cmd, v }` and `{ v, cmd }` the same route, which is what Nest's pattern normalization does.",
    },
    {
      kind: "code",
      id: "client-correlation",
      title: "Correlate out-of-order replies like ClientProxy",
      difficulty: "hard",
      language: "javascript",
      prompt: "Implement `createClient(write)` modelling the client side of a transporter. `write(packet)` sends a packet to the server (you just call it). Return:\n- `send(pattern, data)`: assigns ids `\"1\"`, `\"2\"`, ... (per client), calls `write({ pattern, data, id })` and returns a Promise for the reply\n- `onPacket(packet)`: handles a response `{ id, response, err, isDisposed }`. If `err` is present, reject that request's Promise with `err` (the raw value); otherwise resolve it with `response`. Unknown ids are ignored. Remove the request from the pending map once settled.\n- `pending()`: number of requests still waiting.\n\nReplies may arrive in any order.",
      requirements: ["Packet shape exactly { pattern, data, id }", "Match replies by id, not arrival order", "Reject with the raw err value", "Ignore unknown ids", "Clean up settled requests"],
      input: `const sent = []; const c = createClient((p) => sent.push(p)); c.send("orders.get", 1); sent[0]`,
      expectedOutput: `{ pattern: "orders.get", data: 1, id: "1" }`,
      starter: `function createClient(write) {
  const queue = [];
  return {
    send(pattern, data) {
      write({ pattern, data });
      return new Promise((resolve) => queue.push(resolve));
    },
    onPacket(packet) {
      const resolve = queue.shift();
      resolve(packet.response);
    },
    pending() {
      return queue.length;
    },
  };
}
`,
      hints: [
        "Keep a counter and a `Map` from id to `{ resolve, reject }`.",
        "In `onPacket`, look up `packet.id`; return early if it is not in the map.",
        "Delete the map entry before resolving or rejecting so `pending()` is accurate.",
      ],
      tests: [
        { description: "packet shape", call: `(() => { const sent = []; const c = createClient((p) => sent.push(p)); c.send("orders.get", 1); return sent[0]; })()`, expected: { pattern: "orders.get", data: 1, id: "1" } },
        { description: "out-of-order replies are matched by id", call: `(async () => { const sent = []; const c = createClient((p) => sent.push(p)); const a = c.send("orders.get", 1); const b = c.send("orders.get", 2); c.onPacket({ id: sent[1].id, response: "B", isDisposed: true }); c.onPacket({ id: sent[0].id, response: "A", isDisposed: true }); return [await a, await b]; })()`, expected: ["A", "B"] },
        { description: "err rejects with the raw value", call: `(async () => { const sent = []; const c = createClient((p) => sent.push(p)); const a = c.send("payments.charge", {}); c.onPacket({ id: "1", err: { code: "CARD_DECLINED" }, isDisposed: true }); try { await a; return "resolved"; } catch (e) { return e; } })()`, expected: { code: "CARD_DECLINED" } },
        { description: "settled requests are removed", call: `(async () => { const c = createClient(() => {}); const a = c.send("x", 1); c.send("y", 2); c.onPacket({ id: "1", response: 1, isDisposed: true }); await a; return c.pending(); })()`, expected: 1 },
        { description: "unknown ids are ignored", call: `(() => { const c = createClient(() => {}); c.send("x", 1); c.onPacket({ id: "99", response: "late", isDisposed: true }); return c.pending(); })()`, expected: 1, hidden: true },
      ],
      solution: `function createClient(write) {
  let nextId = 0;
  const routing = new Map();
  return {
    send(pattern, data) {
      const id = String(++nextId);
      return new Promise((resolve, reject) => {
        routing.set(id, { resolve, reject });
        write({ pattern, data, id });
      });
    },
    onPacket(packet) {
      const entry = routing.get(packet.id);
      if (!entry) return;
      routing.delete(packet.id);
      if (packet.err !== undefined) entry.reject(packet.err);
      else entry.resolve(packet.response);
    },
    pending() {
      return routing.size;
    },
  };
}`,
      explanation: "This is the routing map inside `ClientProxy`: each request gets a unique id, the callback is stored under it, and replies are dispatched by id, so many requests can share one connection and complete in any order. Ignoring unknown ids is what happens to a late reply after a timeout unsubscribed: the remote work already happened, the answer is simply dropped.",
    },
  ],

  quiz: [
    {
      id: "q-ms-cold",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`client.send('payments.charge', dto)` sends the message even if nobody subscribes to the returned Observable.",
      answer: false,
      explanation: "`send()` returns a cold Observable; the message is only sent on subscription (e.g. via `firstValueFrom`). `emit()` is the one that dispatches immediately.",
    },
    {
      id: "q-ms-event-choice",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After an order is placed, the notifications service should send a confirmation email. The orders API must not slow down or fail if notifications is down. What do you use?",
      options: ["`client.send('order.created', ...)` + `@MessagePattern`", "`client.emit('order.created', ...)` over a durable RabbitMQ queue + `@EventPattern`", "`client.emit` over TCP", "Call the notifications HTTP API inside the request"],
      answer: 1,
      optionNotes: ["The API would wait for and depend on the notifications service.", null, "TCP has no broker: if notifications is down the event is lost.", "Synchronous coupling, exactly what we want to avoid."],
      explanation: "It is a fact that something happened, nobody needs a reply, and it must survive downtime: an event on a durable queue.",
    },
    {
      id: "q-ms-validation-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A payments microservice uses `app.useGlobalPipes(new ValidationPipe())`. When the orders API sends an invalid DTO, it receives `{ status: 'error', message: 'Internal server error' }`. Why?",
      code: {
        language: "typescript",
        code: `@MessagePattern("payments.charge")
charge(@Payload() dto: ChargeOrderDto) {
  return this.payments.charge(dto);
}`,
      },
      options: ["The DTO is not exported", "ValidationPipe throws BadRequestException, which the RPC exception filter does not recognize", "Pipes do not run in microservices", "The pattern must be an object"],
      answer: 1,
      optionNotes: [null, null, "Pipes do run for message handlers.", "String patterns are fine."],
      explanation: "`BaseRpcExceptionFilter` passes through only `RpcException`; anything else becomes a generic internal error. Use `exceptionFactory: (errors) => new RpcException(...)` or a custom RPC filter that maps `HttpException`.",
    },
    {
      id: "q-ms-hybrid",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "In a hybrid app, after `app.connectMicroservice(...)`, which `app` method must you call (before `app.listen(3000)`) so the message consumers start? Give the method name only.",
      accepted: ["startAllMicroservices", "app.startAllMicroservices", "startAllMicroservices()", "app.startAllMicroservices()"],
      explanation: "`await app.startAllMicroservices()` starts every connected microservice server; `listen()` starts only the HTTP server.",
    },
    {
      id: "q-ms-transports",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these transporters retain messages while the consumer is offline, given suitable configuration? (Select all that apply)",
      options: ["Transport.TCP", "Transport.RMQ", "Transport.KAFKA", "Transport.REDIS (pub/sub)", "Transport.GRPC"],
      answers: [1, 2],
      optionNotes: ["Direct socket, no broker.", null, null, "Redis pub/sub drops messages when no subscriber is connected.", "Synchronous RPC; the call fails if the server is down."],
      explanation: "RabbitMQ durable queues and Kafka's log persist messages; TCP, Redis pub/sub and gRPC do not.",
    },
    {
      id: "q-ms-ack",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A RabbitMQ consumer runs with `noAck: false` and `prefetchCount: 10`. After a burst of failures it stops receiving messages entirely. Most likely cause?",
      options: ["RabbitMQ deleted the queue", "The error path never calls `ack` or `nack`, so 10 messages stay unacknowledged", "prefetchCount must be 1", "Events cannot use manual ack"],
      answer: 1,
      explanation: "With prefetch 10 the broker stops delivering once 10 messages are unacknowledged. Every path must ack or nack.",
    },
  ],

  recap: [
    "`@nestjs/microservices` keeps Nest's programming model; only the controller decorators and bootstrap change.",
    "Standalone: `NestFactory.createMicroservice` + `listen()`. Hybrid: `connectMicroservice` (with `inheritAppConfig`) + `startAllMicroservices()` + `listen(port)`.",
    "`@MessagePattern` + `send()` = request-response (cold, needs subscribe and timeout); `@EventPattern` + `emit()` = fire-and-forget (hot, many listeners).",
    "Transports differ in durability: TCP/Redis/NATS core/gRPC do not persist; RabbitMQ and Kafka do.",
    "`@Payload` and `@Ctx` expose data and transport context; with RabbitMQ use `noAck: false` and ack after success.",
    "Throw `RpcException`; other exceptions become \"Internal server error\" for the caller.",
    "gRPC uses `.proto` contracts, `@GrpcMethod` and `ClientGrpc.getService`; Nest 11 adds `unwrap()`, `status` and `on()` to transporters.",
  ],

  flashcards: [
    { id: "fc-ms-send-emit", kind: "concept", front: "`send()` vs `emit()`?", back: "`send`: request-response, cold Observable, targets `@MessagePattern`. `emit`: event, hot, no reply, targets `@EventPattern` (many handlers)." },
    { id: "fc-ms-hybrid", kind: "syntax", front: "Start a hybrid app?", back: "`app.connectMicroservice(opts, { inheritAppConfig: true })`, then `await app.startAllMicroservices()`, then `await app.listen(3000)`." },
    { id: "fc-ms-timeout", kind: "syntax", front: "Await a reply safely?", back: "`await firstValueFrom(client.send(p, d).pipe(timeout(3000)))` and handle `TimeoutError`." },
    { id: "fc-ms-rpcex", kind: "mistake", front: "Why does the caller see \"Internal server error\"?", back: "The handler threw something other than `RpcException` (e.g. `BadRequestException` from ValidationPipe)." },
    { id: "fc-ms-ack", kind: "definition", front: "What does `noAck: false` mean for RMQ?", back: "Manual acknowledgement: call `context.getChannelRef().ack(context.getMessage())` after success; unacked messages are redelivered." },
    { id: "fc-ms-grpc", kind: "syntax", front: "Bind a gRPC method?", back: "`@GrpcMethod('PaymentsService', 'Charge')` on a controller method; client uses `ClientGrpc.getService<T>('PaymentsService')`." },
  ],

  references: [
    { label: "NestJS: Microservices basics", url: "https://docs.nestjs.com/microservices/basics" },
    { label: "NestJS: RabbitMQ transporter", url: "https://docs.nestjs.com/microservices/rabbitmq" },
    { label: "NestJS: Kafka transporter", url: "https://docs.nestjs.com/microservices/kafka" },
    { label: "NestJS: gRPC", url: "https://docs.nestjs.com/microservices/grpc" },
    { label: "NestJS: Exception filters (microservices)", url: "https://docs.nestjs.com/microservices/exception-filters" },
    { label: "NestJS: Hybrid application", url: "https://docs.nestjs.com/faq/hybrid-application" },
    { label: "RabbitMQ: Consumer acknowledgements", url: "https://www.rabbitmq.com/docs/confirms" },
  ],
};

export default microservicesTransports;
