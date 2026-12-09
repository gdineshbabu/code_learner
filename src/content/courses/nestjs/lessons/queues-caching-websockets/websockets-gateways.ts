import type { Lesson } from "@/types/content";

const websocketsGateways: Lesson = {
  slug: "websockets-gateways",
  title: "Real-Time APIs with WebSocket Gateways and Socket.IO",
  level: "advanced",
  minutes: 45,
  summary: "Push live updates to clients with NestJS gateways: Socket.IO and ws adapters, message handlers with acknowledgements, authenticating the handshake, rooms for per-resource channels, validation and errors, scaling across instances with the Redis adapter, and choosing between WebSockets, SSE and polling.",
  objectives: [
    "Build a gateway with @WebSocketGateway, @SubscribeMessage, @MessageBody and @ConnectedSocket",
    "Authenticate connections during the handshake and authorise room membership",
    "Use rooms to target events and emit from HTTP services and background workers",
    "Scale Socket.IO horizontally with the Redis adapter and understand sticky sessions",
    "Handle validation, errors, reconnection and missed events correctly",
  ],
  keyConcepts: ["WebSocket", "Gateway", "Socket.IO", "WsAdapter", "@SubscribeMessage", "Acknowledgement", "Handshake auth", "Rooms", "Namespaces", "WsException", "Redis adapter", "Sticky sessions", "Server-Sent Events"],

  what: `A **WebSocket** is a long-lived, full-duplex TCP connection that starts as an HTTP request with \`Upgrade: websocket\`. After the upgrade, both sides can send messages at any time, which makes it the standard way to push order status, chat messages, notifications and live dashboards to clients.

In NestJS, a **gateway** is a class decorated with \`@WebSocketGateway()\`. It is a provider (so it supports dependency injection) whose methods handle incoming messages with \`@SubscribeMessage('event')\`. Nest ships two platform adapters:

- \`@nestjs/platform-socket.io\` (default): **Socket.IO**, a protocol on top of WebSocket (with HTTP long-polling fallback) that adds named events, acknowledgements, rooms, namespaces, automatic reconnection and heartbeats.
- \`@nestjs/platform-ws\` (\`WsAdapter\`): plain WebSocket via the \`ws\` library; lighter and interoperable with any WebSocket client, but without rooms or acks.

Gateways reuse the request pipeline concepts you know: guards, pipes, interceptors and exception filters apply to message handlers.`,

  why: `Polling (\`GET /orders/42\` every 2 seconds) wastes requests when nothing changes and still adds latency when something does. With thousands of clients, most of the API's traffic becomes "no change".

A gateway lets the server push exactly when state changes: the payment webhook marks order 42 as paid and the customer's browser updates within milliseconds. Real-time features carry their own production problems, which this lesson addresses:

- **Authentication** happens once per connection, not per request, and tokens can expire while the socket stays open.
- **Authorisation**: a client must only receive events for resources it may see; rooms make this explicit.
- **Scaling**: with several API replicas, the event is produced on instance A while the client is connected to instance B.
- **Delivery**: messages sent while a client is disconnected are lost unless you design for it.`,

  how: `1. On bootstrap, the adapter attaches a Socket.IO (or ws) server to the same HTTP server as your REST routes (or to a separate port if \`@WebSocketGateway(81)\`).
2. A client connects: Socket.IO performs the handshake (\`/socket.io/?EIO=4&transport=...\`) carrying \`auth\` data such as a JWT. Server middleware registered in \`afterInit\` (\`server.use((socket, next) => ...)\`) can reject it; otherwise \`handleConnection(client)\` runs.
3. The client emits \`socket.emit('order:subscribe', { orderId }, ack)\`. Nest routes the event name to the \`@SubscribeMessage('order:subscribe')\` method, running guards, interceptors and pipes first. The method's return value is sent back as the **acknowledgement**; returning \`{ event, data }\` instead emits an event to that client.
4. The handler calls \`client.join('order:42')\`. Later, any provider that injects the gateway calls \`this.server.to('order:42').emit('order:status', payload)\`.
5. With the **Redis adapter**, \`emit\` to a room is also published to Redis, so every replica delivers it to its own connected members of that room.
6. On disconnect (network loss, missed heartbeats after \`pingInterval + pingTimeout\`), Socket.IO removes the socket from all rooms and \`handleDisconnect\` runs; the client reconnects automatically and must re-join.`,

  subtopics: [
    {
      title: "Gateways, handlers and acknowledgements",
      body: `\`@WebSocketGateway(options)\` accepts Socket.IO server options: \`namespace\` (e.g. \`'/orders'\` to separate concerns over one connection), \`cors\` (an explicit origin allow-list; never \`*\` with credentials), \`transports\`, \`pingInterval\`.

- \`@WebSocketServer() server: Server\` gives access to the namespace server for broadcasting.
- \`@MessageBody()\` extracts the payload (optionally a property: \`@MessageBody('orderId')\`), \`@ConnectedSocket()\` the client \`Socket\`.
- Lifecycle interfaces: \`OnGatewayInit.afterInit(server)\`, \`OnGatewayConnection.handleConnection(client)\`, \`OnGatewayDisconnect.handleDisconnect(client)\`.
- Return a value (or a Promise/Observable) to acknowledge; the client receives it in its ack callback or via \`await socket.emitWithAck(...)\`.

Gateways are singletons by default and **cannot be request-scoped**. Keep them thin: authenticate, authorise, join rooms and delegate to services.`,
      code: {
        language: "typescript",
        filename: "src/orders/orders.gateway.ts",
        code: `@WebSocketGateway({ namespace: "/orders", cors: { origin: ["https://shop.example"], credentials: true } })
export class OrdersGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(OrdersGateway.name);

  constructor(private readonly orders: OrdersService) {}

  handleConnection(client: Socket) {
    this.logger.debug(\`connected \${client.id} user=\${client.data.user?.id}\`);
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(\`disconnected \${client.id}\`);
  }

  @SubscribeMessage("order:subscribe")
  async subscribe(@MessageBody() dto: SubscribeOrderDto, @ConnectedSocket() client: Socket) {
    const order = await this.orders.findForUser(dto.orderId, client.data.user); // throws if not visible
    await client.join(\`order:\${order.id}\`);
    return { ok: true, status: order.status, version: order.version };          // acknowledgement
  }

  @SubscribeMessage("order:unsubscribe")
  async unsubscribe(@MessageBody("orderId") orderId: string, @ConnectedSocket() client: Socket) {
    await client.leave(\`order:\${orderId}\`);
    return { ok: true };
  }
}`,
      },
    },
    {
      title: "Authenticating the handshake",
      body: `Guards on \`@SubscribeMessage\` handlers run per message, **not** on connect. An unauthenticated client could therefore connect and sit on a socket, or receive broadcasts sent to the whole namespace. Authenticate during the handshake:

- Browsers cannot set custom headers on WebSocket connections; Socket.IO clients pass the token in \`io(url, { auth: { token } })\`, readable as \`socket.handshake.auth.token\`. Cookies are also sent with the upgrade request (check \`Origin\` to prevent cross-site WebSocket hijacking).
- Register a Socket.IO middleware in \`afterInit\` that verifies the JWT and stores the user in \`socket.data.user\`, or call \`next(new Error('unauthorized'))\` to refuse the connection (the client receives a \`connect_error\`).
- Access tokens expire while sockets live for hours. Either disconnect when \`exp\` passes (a timer per socket) and let the client reconnect with a fresh token, or require a re-auth message.

Message-level guards are still useful for per-event authorisation (roles), reading \`context.switchToWs().getClient()\`.`,
      code: {
        language: "typescript",
        code: `afterInit(server: Server) {
  server.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const payload = await this.jwt.verifyAsync<JwtPayload>(token);
      socket.data.user = { id: payload.sub, role: payload.role };
      const msLeft = payload.exp * 1000 - Date.now();
      setTimeout(() => socket.disconnect(true), msLeft); // force re-auth on expiry
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });
}`,
      },
    },
    {
      title: "Validation, errors and filters",
      body: `Pipes work on \`@MessageBody()\`, but the default \`ValidationPipe\` throws \`BadRequestException\`, an HTTP exception that the WebSocket exception filter reports as a generic \`"Internal server error"\`. Configure it to throw **\`WsException\`**:

\`@UsePipes(new ValidationPipe({ whitelist: true, exceptionFactory: (errors) => new WsException(errors) }))\`

\`WsException\` (and errors handled by a filter extending \`BaseWsExceptionFilter\`) are sent to the client as an \`exception\` event: \`{ status: 'error', message }\`. When the handler uses acknowledgements, many teams prefer returning \`{ ok: false, error }\` in the ack so the caller's promise resolves with the failure. Pick one convention and document it.`,
    },
    {
      title: "Rooms, emitting from anywhere and scaling out",
      body: `**Rooms** are server-side groups of sockets. Name them after the resource and authorise on join: \`order:42\`, \`user:7\` (join every socket of a user to its own room on connect, so "notify user 7" works across their tabs and devices).

Emit from any provider by injecting the gateway (or a small \`RealtimeService\` wrapping \`server\`). Emit **after the database transaction commits**, or from the outbox relay, so clients never see a state that was rolled back.

**Multiple replicas**: each Socket.IO server only knows its own sockets. Install \`@socket.io/redis-adapter\` with a custom \`IoAdapter\` (below) so room broadcasts are relayed through Redis pub/sub. Background workers that have no Socket.IO server can publish with \`@socket.io/redis-emitter\`.

**Sticky sessions**: Socket.IO's HTTP long-polling transport sends several requests that must reach the same instance. Either enable sticky sessions at the load balancer (cookie or IP based) or disable polling with \`transports: ['websocket']\` on both client and server.`,
      code: {
        language: "typescript",
        filename: "src/realtime/redis-io.adapter.ts",
        code: `export class RedisIoAdapter extends IoAdapter {
  private adapterConstructor: ReturnType<typeof createAdapter>;

  async connectToRedis(url: string) {
    const pubClient = createClient({ url });
    const subClient = pubClient.duplicate();
    await Promise.all([pubClient.connect(), subClient.connect()]);
    this.adapterConstructor = createAdapter(pubClient, subClient);
  }

  createIOServer(port: number, options?: ServerOptions) {
    const server = super.createIOServer(port, options);
    server.adapter(this.adapterConstructor);
    return server;
  }
}

// main.ts
const redisIoAdapter = new RedisIoAdapter(app);
await redisIoAdapter.connectToRedis(config.getOrThrow("REDIS_URL"));
app.useWebSocketAdapter(redisIoAdapter);`,
      },
    },
    {
      title: "Delivery guarantees, reconnection and alternatives",
      body: `Socket.IO delivers **at most once** by default: events emitted while a client is disconnected are lost. For anything that matters:

- Treat pushes as **notifications that state changed**; the source of truth remains the REST API. On (re)connect, the client re-subscribes and fetches current state, or sends the last version it saw.
- Include a monotonically increasing \`version\` (or event sequence) in each event so clients can ignore stale or duplicate events and detect gaps.
- Socket.IO 4.6+ **connection state recovery** can replay missed packets after short disconnections, but it is best-effort and adapter-dependent; do not rely on it for correctness.

**Alternatives**: **Server-Sent Events** (\`@Sse()\` returning an \`Observable<MessageEvent>\`) are one-way over plain HTTP, reconnect automatically with \`Last-Event-ID\`, and pass through proxies easily; ideal for status feeds and dashboards. **Polling** is fine for low-frequency data. Use WebSockets when the client also sends frequent messages (chat, collaboration, games).`,
    },
  ],

  syntax: {
    body: "Gateway and client in one view (display only).",
    code: {
      language: "typescript",
      code: `// server
@WebSocketGateway({ namespace: "/chat" })
export class ChatGateway {
  @WebSocketServer() server: Server;

  @SubscribeMessage("message")
  handle(@MessageBody() body: { room: string; text: string }, @ConnectedSocket() client: Socket) {
    client.to(body.room).emit("message", { from: client.data.user.id, text: body.text }); // everyone else in the room
    return { delivered: true };                                                          // ack to the sender
  }
}

// client (socket.io-client v4)
const socket = io("https://api.shop.example/chat", { auth: { token }, transports: ["websocket"] });
const ack = await socket.emitWithAck("message", { room: "support:42", text: "hi" });
socket.on("message", (m) => render(m));`,
    },
  },

  examples: [
    {
      id: "rooms-model",
      title: "Rooms: who receives an emit?",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `class MiniIoServer {
  constructor() { this.rooms = new Map(); this.sockets = new Map(); }
  connect(id) {
    const socket = {
      id, inbox: [], rooms: new Set([id]),            // every socket is in a room named after its id
      join: (room) => { socket.rooms.add(room); this.members(room).add(id); },
      leave: (room) => { socket.rooms.delete(room); this.members(room).delete(id); },
    };
    this.sockets.set(id, socket);
    this.members(id).add(id);
    return socket;
  }
  members(room) {
    if (!this.rooms.has(room)) this.rooms.set(room, new Set());
    return this.rooms.get(room);
  }
  disconnect(id) {
    for (const room of this.sockets.get(id).rooms) this.members(room).delete(id);
    this.sockets.delete(id);
  }
  to(room) {
    return { emit: (event, data) => { for (const id of this.members(room)) this.sockets.get(id).inbox.push(event + ":" + data); } };
  }
}

const io = new MiniIoServer();
const alice = io.connect("a1");
const bob = io.connect("b1");
const aliceTab2 = io.connect("a2");

alice.join("user:alice"); aliceTab2.join("user:alice");
alice.join("order:42");
bob.join("order:77");

io.to("order:42").emit("order:status", "PAID");
io.to("user:alice").emit("notification", "Your order shipped");
io.disconnect("a2");
io.to("user:alice").emit("notification", "Review your purchase");

console.log(alice.inbox);
console.log(aliceTab2.inbox);
console.log(bob.inbox);`,
      expectedOutput: `[ 'order:status:PAID', 'notification:Your order shipped', 'notification:Review your purchase' ]
[ 'notification:Your order shipped' ]
[]`,
      explanation: "Rooms are just server-side sets of socket ids. A per-user room reaches every tab and device of that user; a per-resource room reaches everyone allowed to watch that order. Disconnecting removes a socket from all rooms, so events sent while it is offline are simply not delivered: the client must re-join and resync on reconnect.",
    },
    {
      id: "handshake-auth",
      title: "Handshake authentication and room authorisation",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `type User = { id: string; role: "CUSTOMER" | "STAFF" };
type Handshake = { auth: { token?: string } };

// Stand-in for JwtService.verifyAsync
const TOKENS: Record<string, User> = { "tok-ada": { id: "ada", role: "CUSTOMER" }, "tok-sam": { id: "sam", role: "STAFF" } };
const ORDERS: Record<string, { customerId: string }> = { "42": { customerId: "ada" }, "77": { customerId: "lin" } };

function authenticate(h: Handshake): { ok: true; user: User } | { ok: false; error: string } {
  const user = h.auth.token ? TOKENS[h.auth.token] : undefined;
  return user ? { ok: true, user } : { ok: false, error: "unauthorized" };
}

function canWatch(user: User, orderId: string) {
  const order = ORDERS[orderId];
  if (!order) return false;
  return user.role === "STAFF" || order.customerId === user.id;
}

function subscribe(user: User, orderId: string) {
  // Same response for "missing" and "not yours": do not reveal which orders exist
  return canWatch(user, orderId) ? { ok: true, room: "order:" + orderId } : { ok: false, error: "Order not found" };
}

for (const token of ["tok-ada", undefined, "forged"]) {
  const res = authenticate({ auth: { token } });
  console.log(String(token), "->", res.ok ? "connected as " + res.user.id : "connect_error " + res.error);
}

const ada = TOKENS["tok-ada"];
const sam = TOKENS["tok-sam"];
console.log(subscribe(ada, "42"));
console.log(subscribe(ada, "77"));
console.log(subscribe(ada, "999"));
console.log(subscribe(sam, "77"));`,
      expectedOutput: `tok-ada -> connected as ada
undefined -> connect_error unauthorized
forged -> connect_error unauthorized
{ ok: true, room: 'order:42' }
{ ok: false, error: 'Order not found' }
{ ok: false, error: 'Order not found' }
{ ok: true, room: 'order:77' }`,
      explanation: "Two separate checks: the handshake proves *who* the client is (once per connection), and the subscribe handler decides *what* they may watch (per room). Responding identically for missing and foreign orders mirrors the REST rule of returning 404 for resources the caller may not see.",
    },
    {
      id: "redis-adapter-model",
      title: "Why multiple instances need the Redis adapter",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A pub/sub bus standing in for Redis
const bus = { subs: [], publish(msg) { this.subs.forEach((fn) => fn(msg)); }, subscribe(fn) { this.subs.push(fn); } };

class Instance {
  constructor(name, useAdapter) {
    this.name = name;
    this.useAdapter = useAdapter;
    this.rooms = new Map();
    if (useAdapter) bus.subscribe((m) => { if (m.origin !== name) this.localEmit(m.room, m.event, m.data); });
  }
  join(socketId, room, inbox) {
    if (!this.rooms.has(room)) this.rooms.set(room, []);
    this.rooms.get(room).push({ socketId, inbox });
  }
  localEmit(room, event, data) {
    for (const s of this.rooms.get(room) ?? []) s.inbox.push(this.name + " delivered " + event + "=" + data);
  }
  emit(room, event, data) {
    this.localEmit(room, event, data);
    if (this.useAdapter) bus.publish({ origin: this.name, room, event, data });
  }
}

function scenario(useAdapter) {
  const a = new Instance("A", useAdapter);
  const b = new Instance("B", useAdapter);
  const browser = [];
  b.join("socket-1", "order:42", browser); // the customer's socket landed on instance B
  a.emit("order:42", "status", "PAID");    // the webhook was handled by instance A
  bus.subs = [];
  return browser;
}

console.log("without adapter:", scenario(false));
console.log("with adapter:", scenario(true));`,
      expectedOutput: `without adapter: []
with adapter: [ 'B delivered status=PAID' ]`,
      explanation: "Each Socket.IO server only knows its own sockets. The Redis adapter publishes every room broadcast to a Redis channel; every instance receives it and delivers to its local members. The same mechanism lets a worker with `@socket.io/redis-emitter` push events without running a Socket.IO server.",
    },
    {
      id: "orders-realtime-service",
      title: "Real-world: emitting order status after commit",
      level: "real-world",
      language: "typescript",
      code: `// realtime.service.ts: the only class that talks to the Socket.IO server
@Injectable()
export class RealtimeService {
  constructor(private readonly gateway: OrdersGateway) {}

  orderStatusChanged(e: { orderId: string; customerId: string; status: OrderStatus; version: number }) {
    const payload = { orderId: e.orderId, status: e.status, version: e.version };
    this.gateway.server.to(\`order:\${e.orderId}\`).to(\`user:\${e.customerId}\`).emit("order:status", payload);
  }
}

// orders.service.ts
async markPaid(orderId: string, paymentId: string) {
  const order = await this.prisma.$transaction(async (tx) => {
    const updated = await tx.order.update({
      where: { id: orderId, status: "PENDING" },
      data: { status: "PAID", paymentId, version: { increment: 1 } },
    });
    await tx.outbox.create({ data: { type: "order.status_changed", payload: { orderId, status: "PAID", version: updated.version, customerId: updated.customerId } } });
    return updated;
  });
  return order; // the outbox relay calls RealtimeService after commit, at least once
}

// client: ignore stale or duplicate events
socket.on("order:status", (e) => {
  if (e.version <= current.version) return;
  if (e.version > current.version + 1) return refetchOrder(e.orderId); // gap detected
  current = { ...current, status: e.status, version: e.version };
});`,
      explanation: "Emitting from the outbox relay (or after the transaction resolves) guarantees clients never see a status that was rolled back. Chaining `.to()` targets the union of both rooms, and Socket.IO delivers once per socket even if it is in both. The `version` field makes at-least-once delivery and reconnection gaps harmless on the client.",
    },
  ],

  internals: `**Upgrade**: the WebSocket handshake is an HTTP/1.1 \`GET\` with \`Connection: Upgrade\`, \`Upgrade: websocket\` and a \`Sec-WebSocket-Key\`; the server answers \`101 Switching Protocols\` with \`Sec-WebSocket-Accept\` (SHA-1 of the key plus a fixed GUID, base64). From then on, data flows in frames (text, binary, ping, pong, close) over the same TCP socket. Load balancers must allow upgrades and long idle timeouts.

**Socket.IO** layers two protocols on top: **Engine.IO** manages the transport (long-polling first or WebSocket directly, upgrades, heartbeats with \`pingInterval\` 25 s and \`pingTimeout\` 20 s by default) and **Socket.IO** packets add namespaces, event names, acknowledgement ids and binary attachments. A Socket.IO client therefore cannot talk to a plain \`ws\` server and vice versa.

**Nest integration**: \`IoAdapter\` creates the server and binds message handlers. For each \`@SubscribeMessage\`, Nest's \`WsContextCreator\` wraps the method with the same guard/interceptor/pipe/filter machinery used for HTTP, using a \`WsArgumentsHost\` (\`switchToWs().getClient()\`, \`.getData()\`). The returned value is resolved (Promise or Observable) and passed to the ack callback if the client provided one. The Redis adapter publishes broadcasts on a channel per namespace and uses request/response channels for cross-node operations such as \`fetchSockets()\`.`,

  mistakes: [
    {
      title: "Relying on message guards for authentication",
      explanation: "Guards run only when a decorated message arrives, so unauthenticated clients can still connect and receive namespace-wide broadcasts. Verify the token in handshake middleware and reject the connection.",
    },
    {
      title: "Broadcasting private data to everyone",
      explanation: "`server.emit()` sends to every connected client of the namespace. Target rooms that were joined only after an authorisation check.",
      wrong: { language: "typescript", code: `this.server.emit("order:status", { orderId, status, address });` },
      right: { language: "typescript", code: `this.server.to(\`order:\${orderId}\`).emit("order:status", { orderId, status, version });` },
    },
    {
      title: "Using the default ValidationPipe in a gateway",
      explanation: "It throws `BadRequestException`, which the WebSocket filter turns into \"Internal server error\". Use `exceptionFactory: (errors) => new WsException(errors)`.",
    },
    {
      title: "Running several replicas without an adapter or sticky sessions",
      explanation: "Emits reach only clients on the same instance, and long-polling requests bounce between instances and fail the handshake. Add the Redis adapter, and either sticky sessions or WebSocket-only transport.",
    },
    {
      title: "Treating pushes as the source of truth",
      explanation: "Events sent during a disconnect are lost. Clients must resync state over REST on reconnect and use versions to discard stale events.",
    },
  ],

  bestPractices: [
    "Authenticate in handshake middleware, store the user on `socket.data`, and disconnect when the token expires.",
    "Authorise every room join; name rooms after resources (`order:42`) and users (`user:7`).",
    "Validate message bodies with a `ValidationPipe` that throws `WsException`, and keep one documented error convention.",
    "Emit after commit (ideally from the outbox relay) through one `RealtimeService`; include a version in every event.",
    "Use the Redis adapter for multiple replicas and either sticky sessions or `transports: ['websocket']`.",
    "Set an explicit CORS origin allow-list and check `Origin` when cookies authenticate the socket.",
    "Prefer SSE for one-way feeds and keep REST as the source of truth.",
  ],

  interview: [
    {
      question: "How do you scale a Socket.IO gateway to several instances behind a load balancer?",
      answer: "Add `@socket.io/redis-adapter` via a custom `IoAdapter` so room broadcasts are relayed through Redis to every instance; workers can emit with `@socket.io/redis-emitter`. Make the load balancer support WebSocket upgrades with a long idle timeout, and either enable sticky sessions (needed for the long-polling transport) or use `transports: ['websocket']` on both sides. Keep per-connection state in `socket.data` or Redis, not in instance memory, and plan for connection storms after deploys (staggered rollouts, client reconnection backoff).",
      level: "advanced",
    },
    {
      question: "WebSockets or Server-Sent Events for order status updates?",
      answer: "SSE is usually enough: updates flow one way, it is plain HTTP (works through proxies, uses normal auth cookies or headers), reconnects automatically with `Last-Event-ID`, and Nest supports it with `@Sse()` returning an Observable. WebSockets fit when clients also send frequent messages (chat, collaborative editing) or need binary data. Either way, REST remains the source of truth and clients resync on reconnect.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "room-hub",
      title: "Implement a room hub",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createHub()` returning an object with:\n- `join(socketId, room)`\n- `leave(socketId, room)`\n- `disconnect(socketId)`: removes the socket from every room\n- `emitTo(rooms)`: `rooms` is an array of room names; return the **sorted, de-duplicated** array of socket ids that would receive the event (a socket in two targeted rooms receives it once)\n- `roomsOf(socketId)`: sorted array of rooms the socket is in\n\nEmpty rooms should not keep stale members.",
      requirements: ["Each socket receives an event at most once per emit", "disconnect removes the socket from all rooms", "Results are sorted"],
      starter: `function createHub() {
  const rooms = {};
  return {
    join(id, room) { (rooms[room] ||= []).push(id); },
    leave(id, room) {},
    disconnect(id) {},
    emitTo(targets) { return targets.flatMap((r) => rooms[r] || []); },
    roomsOf(id) { return []; },
  };
}
`,
      hints: [
        "Keep two maps: room → Set of socket ids, and socket id → Set of rooms.",
        "For `emitTo`, collect ids into one `Set`, then `[...set].sort()`.",
      ],
      tests: [
        { description: "union without duplicates", call: `(() => { const h = createHub(); h.join("s1", "order:1"); h.join("s1", "user:a"); h.join("s2", "user:a"); return h.emitTo(["order:1", "user:a"]); })()`, expected: ["s1", "s2"] },
        { description: "leave", call: `(() => { const h = createHub(); h.join("s1", "r"); h.join("s2", "r"); h.leave("s1", "r"); return h.emitTo(["r"]); })()`, expected: ["s2"] },
        { description: "disconnect removes from all rooms", call: `(() => { const h = createHub(); h.join("s1", "a"); h.join("s1", "b"); h.join("s2", "b"); h.disconnect("s1"); return [h.emitTo(["a", "b"]), h.roomsOf("s1")]; })()`, expected: [["s2"], []] },
        { description: "roomsOf sorted", call: `(() => { const h = createHub(); h.join("s1", "user:z"); h.join("s1", "order:9"); h.join("s1", "order:9"); return h.roomsOf("s1"); })()`, expected: ["order:9", "user:z"], hidden: true },
        { description: "unknown room", call: `createHub().emitTo(["nobody"])`, expected: [], hidden: true },
      ],
      solution: `function createHub() {
  const rooms = new Map();   // room -> Set<socketId>
  const sockets = new Map(); // socketId -> Set<room>
  const get = (map, key) => {
    if (!map.has(key)) map.set(key, new Set());
    return map.get(key);
  };
  return {
    join(id, room) {
      get(rooms, room).add(id);
      get(sockets, id).add(room);
    },
    leave(id, room) {
      rooms.get(room)?.delete(id);
      sockets.get(id)?.delete(room);
      if (rooms.get(room)?.size === 0) rooms.delete(room);
    },
    disconnect(id) {
      for (const room of sockets.get(id) ?? []) this.leave(id, room);
      sockets.delete(id);
    },
    emitTo(targets) {
      const out = new Set();
      for (const r of targets) for (const id of rooms.get(r) ?? []) out.add(id);
      return [...out].sort();
    },
    roomsOf(id) {
      return [...(sockets.get(id) ?? [])].sort();
    },
  };
}`,
      explanation: "This mirrors Socket.IO's in-memory adapter: two indexes so that both broadcasting to rooms and cleaning up on disconnect are cheap. Union semantics with a set is exactly what `server.to(a).to(b).emit()` does, so a user watching an order in their own room gets one event, not two.",
    },
    {
      kind: "self-check",
      id: "reconnect-design",
      title: "Design reconnection and missed-event handling",
      difficulty: "hard",
      language: "text",
      prompt: "A staff dashboard shows live orders over Socket.IO. Staff laptops sleep and lose Wi-Fi regularly, and the API runs 4 replicas. Describe how the server and client guarantee that, after a reconnect, the dashboard shows correct data and never applies stale updates.",
      requirements: ["Cover server emit design, client reconnect flow and ordering", "Work across replicas", "Do not rely on connection state recovery for correctness"],
      hints: [
        "What does the client know about the last state it applied?",
        "Which component is the source of truth after a gap?",
      ],
      checklist: [
        "Every event carries the resource id and a monotonically increasing version (or a global sequence number)",
        "Events are emitted after commit through the Redis adapter so all replicas deliver them",
        "On `connect`, the client re-authenticates, re-joins rooms and fetches current state (or changes since its last sequence) over REST",
        "The client discards events with a version less than or equal to what it has and refetches on gaps",
        "Handshake failures due to expired tokens trigger a token refresh before reconnecting",
      ],
      solution: `Server
- Order changes write an outbox row with { orderId, status, version } in the same transaction.
- The relay emits "order:changed" to room "staff:orders" via the Redis adapter, so whichever replica a laptop is connected to delivers it.
- GET /staff/orders?changedSince=<seq> returns orders changed after a sequence number (from an indexed updated_seq column).

Client
- Keeps a map orderId -> version and the highest sequence seen.
- On "connect" (initial and every reconnect): emit "staff:subscribe" (server re-checks role and joins the room), then call GET /staff/orders?changedSince=<lastSeq> and merge results by version.
- On "order:changed": if version <= known version, ignore; if version > known + 1, refetch that order; else apply.
- On "connect_error" with "unauthorized": refresh the access token, update socket.auth, reconnect.

Socket.IO connection state recovery may reduce refetches after short drops, but correctness comes from versions plus the REST resync.`,
      explanation: "Real-time channels are lossy by nature; versions make updates idempotent and ordered, and the REST resync closes any gap regardless of which replica or how long the disconnect was.",
    },
  ],

  quiz: [
    {
      id: "q-ws-ack",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "With the Socket.IO adapter, what happens to the value returned from a `@SubscribeMessage` handler?",
      options: ["It is broadcast to all clients", "It is sent to the calling client as the acknowledgement", "It is ignored", "It is logged by Nest"],
      answer: 1,
      explanation: "The return value resolves the client's ack callback or `emitWithAck` promise. Returning `{ event, data }` emits that event to the client instead.",
    },
    {
      id: "q-ws-guard",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A guard applied to the gateway class prevents unauthenticated clients from opening a connection.",
      answer: false,
      explanation: "Guards run per message handler. Reject unauthenticated connections in handshake middleware or `handleConnection`.",
    },
    {
      id: "q-ws-scale",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After scaling to 3 replicas, some customers stop receiving order status events. What is the most likely fix?",
      options: ["Increase `pingTimeout`", "Install the Socket.IO Redis adapter", "Switch to `WsAdapter`", "Make the gateway request-scoped"],
      answer: 1,
      optionNotes: ["Heartbeats are unrelated to cross-instance delivery.", null, "Plain ws has no cross-instance broadcasting either.", "Gateways cannot be request-scoped."],
      explanation: "Without an adapter, an emit only reaches sockets connected to the instance that emitted it.",
    },
    {
      id: "q-ws-validation",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete: `new ValidationPipe({ exceptionFactory: (errors) => new ____(errors) })` so validation errors reach Socket.IO clients properly.",
      accepted: ["WsException"],
      explanation: "The WebSocket exception filter only forwards `WsException` messages; HTTP exceptions become a generic error.",
    },
  ],

  recap: [
    "Gateways are providers with `@SubscribeMessage` handlers; the return value is the acknowledgement.",
    "Socket.IO adds events, acks, rooms, namespaces and reconnection on top of WebSocket; `WsAdapter` gives plain ws.",
    "Authenticate in the handshake, authorise room joins, and disconnect expired sessions.",
    "Emit after commit to targeted rooms; scale with the Redis adapter plus sticky sessions or WebSocket-only transport.",
    "Delivery is at most once: version events and resync over REST on reconnect; consider SSE for one-way feeds.",
  ],

  flashcards: [
    { id: "fc-ws-room", kind: "definition", front: "Socket.IO room?", back: "A server-side set of sockets; `server.to(room).emit()` sends to every member. Each socket is automatically in a room named after its id." },
    { id: "fc-ws-adapter", kind: "concept", front: "Why the Redis adapter?", back: "It relays broadcasts between Socket.IO servers via Redis pub/sub so clients on any replica receive room events." },
    { id: "fc-ws-auth", kind: "syntax", front: "Where does a Socket.IO client send its JWT?", back: "`io(url, { auth: { token } })`, read on the server as `socket.handshake.auth.token`." },
    { id: "fc-ws-sticky", kind: "mistake", front: "Why do Socket.IO handshakes fail behind a load balancer?", back: "Long-polling requests hit different instances; enable sticky sessions or use `transports: ['websocket']`." },
  ],

  references: [
    { label: "NestJS: Gateways", url: "https://docs.nestjs.com/websockets/gateways" },
    { label: "NestJS: WebSocket adapters", url: "https://docs.nestjs.com/websockets/adapter" },
    { label: "Socket.IO: Rooms", url: "https://socket.io/docs/v4/rooms/" },
    { label: "Socket.IO: Redis adapter", url: "https://socket.io/docs/v4/redis-adapter/" },
    { label: "Socket.IO: Using multiple nodes", url: "https://socket.io/docs/v4/using-multiple-nodes/" },
    { label: "RFC 6455: The WebSocket Protocol", url: "https://www.rfc-editor.org/rfc/rfc6455" },
    { label: "MDN: Server-sent events", url: "https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events" },
  ],
};

export default websocketsGateways;
