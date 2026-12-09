import type { Lesson } from "@/types/content";

const mutationsAndSubscriptions: Lesson = {
  slug: "mutations-and-subscriptions",
  title: "Mutations and Subscriptions",
  level: "beginner",
  minutes: 40,
  summary: "Change data with mutations (and understand their serial execution), then push real-time updates to clients with subscriptions over WebSockets or SSE.",
  objectives: [
    "Write mutations with input types and selection sets on the returned payload",
    "Explain why top-level mutation fields execute serially",
    "Define a Subscription type and describe how the event stream is executed",
    "Compare the graphql-ws WebSocket protocol, SSE and polling for real-time data",
  ],
  keyConcepts: ["Mutation", "Serial execution", "Input/payload pattern", "Subscription", "Source stream / response stream", "graphql-ws", "Server-Sent Events", "PubSub"],

  what: `A **mutation** is an operation that changes data on the server and then returns data, selected exactly like a query. A **subscription** is a long-lived operation: the client subscribes once and the server pushes a new result every time a relevant event happens (a comment is added, an order changes status).

Both are declared as fields on root types, \`Mutation\` and \`Subscription\`, just as reads are fields on \`Query\`. The difference lies in how the server **executes** them: mutation root fields run one after another, and a subscription's root field produces a stream of events, each of which executes the rest of the selection set.`,

  why: `Real applications write data and need to show changes made by others. Mutations give writes the same typed, self-documenting contract as reads, and because they return data, the client can update its cache from the response instead of refetching. Subscriptions remove the need for aggressive polling in features such as chat, notifications, collaborative editing and live dashboards, which saves bandwidth and gives sub-second updates.`,

  how: `**Mutations:** the executor resolves the fields of the mutation's root selection set **serially**, in document order, waiting for each to finish before starting the next. Fields *inside* each payload resolve in parallel as usual.

**Subscriptions:** the operation must have exactly one root field. On subscribe, the server calls that field's \`subscribe\` function, which returns an **async iterator** of events (the *source stream*). For each event, the server runs the normal execution algorithm on the selection set, with the event as the root value, producing the *response stream*. The transport (a WebSocket using the \`graphql-ws\` protocol, or Server-Sent Events) delivers each result to the client until either side completes the subscription.`,

  subtopics: [
    {
      title: "Mutation syntax and the input/payload pattern",
      body: `A mutation looks like a query with the \`mutation\` keyword. By convention each mutation takes a single \`input\` argument of a dedicated input type and returns a dedicated **payload** type. The payload contains the changed entity (so clients can update caches) and room for future fields such as validation errors, without breaking existing clients.

Name mutations as **verbs for business actions** (\`publishPost\`, \`addComment\`), not generic CRUD (\`updatePost(status: ...)\`), because specific actions carry intent, map to clear authorization rules and can evolve independently. Module 3 goes deeper into mutation design and errors-as-data payloads.`,
      code: {
        language: "graphql",
        code: `type Mutation {
  createPost(input: CreatePostInput!): CreatePostPayload!
  publishPost(input: PublishPostInput!): PublishPostPayload!
  addComment(input: AddCommentInput!): AddCommentPayload!
}

input AddCommentInput { postId: ID!, text: String! }
type AddCommentPayload { comment: Comment, post: Post }

# client
mutation AddComment($input: AddCommentInput!) {
  addComment(input: $input) {
    comment { id text createdAt author { displayName } }
    post { id commentCount }
  }
}`,
      },
    },
    {
      title: "Serial execution of root mutation fields",
      body: `The spec requires that the top-level fields of a mutation execute **serially**. If a document contains \`a: createPost(...)\` and \`b: publishPost(...)\`, the second does not start until the first and its entire sub-selection have completed. This gives predictable ordering when several writes are sent in one request.

Two caveats matter in practice:

- Serial does **not** mean transactional. If the second field fails, the first one's write is not rolled back. If you need atomicity, design a single mutation that performs both changes in one database transaction.
- Only the root level is serial. Nested fields in the payload resolve in parallel, and mutating data from a nested field resolver (a side effect in a "read" position) breaks this guarantee, so never do it.`,
    },
    {
      title: "Defining and consuming subscriptions",
      body: `Subscriptions are declared on the \`Subscription\` root type, typically with arguments that filter the events (\`commentAdded(postId: ID!)\`). Each subscription operation must select **exactly one** root field (validation rule *Single root field*). In the resolver map, a subscription field has a \`subscribe\` function returning an async iterator and an optional \`resolve\` function that maps each event payload to the field value.

Events usually come from a **PubSub** system: a mutation publishes an event after a successful write, and subscribers receive it. The in-memory PubSub that ships with many examples only works within one process; with several server instances you need a shared broker such as Redis pub/sub, NATS, Kafka or Postgres \`LISTEN/NOTIFY\` so that an event published on instance A reaches a subscriber connected to instance B.`,
      code: {
        language: "graphql",
        code: `type Subscription {
  commentAdded(postId: ID!): Comment!
  postPublished: Post!
}

# client
subscription OnCommentAdded($postId: ID!) {
  commentAdded(postId: $postId) {
    id
    text
    author { displayName }
  }
}`,
      },
    },
    {
      title: "Transports: graphql-ws, SSE and alternatives",
      body: `The GraphQL spec does not define the transport for subscriptions. Two are standard in the JavaScript ecosystem today:

| Transport | Details |
|---|---|
| **WebSocket with \`graphql-ws\`** | Sub-protocol \`graphql-transport-ws\`. Messages: \`connection_init\` (with auth \`payload\`) → \`connection_ack\`, then \`subscribe\` (id + operation) → many \`next\` → \`complete\`; \`error\` for operation errors; \`ping\`/\`pong\` keep-alive. Supported by Apollo Server, Yoga, Mercurius and NestJS. |
| **Server-Sent Events** (\`graphql-sse\`, Yoga's default) | Plain HTTP response streaming \`text/event-stream\`. Works through HTTP/2, proxies and serverless platforms more easily; one-way (server → client). |
| Legacy \`subscriptions-transport-ws\` | Old Apollo protocol (\`graphql-ws\` sub-protocol name, confusingly). Unmaintained; migrate away from it. |

Alternatives to subscriptions are **polling** (re-run the query every N seconds; simple and cache-friendly) and **refetch on notification** (subscribe to a tiny event, then refetch the query). Use subscriptions for small, frequent, latency-sensitive updates; use polling when data changes slowly or many clients would receive the same large payload.`,
    },
  ],

  syntax: {
    body: "Schema and client operations for writing and subscribing.",
    code: {
      language: "graphql",
      code: `type Mutation {
  addComment(input: AddCommentInput!): AddCommentPayload!
}

type Subscription {
  commentAdded(postId: ID!): Comment!
}

mutation AddComment($input: AddCommentInput!) {
  addComment(input: $input) { comment { id text } }
}

subscription CommentFeed($postId: ID!) {
  commentAdded(postId: $postId) { id text author { displayName } }
}`,
    },
  },

  examples: [
    {
      id: "serial-vs-parallel",
      title: "Serial mutation fields versus parallel query fields",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];

async function field(name, ms) {
  log.push("start " + name);
  await sleep(ms);
  log.push("end " + name);
  return name;
}

// Query: root fields may run in parallel
async function executeQuery(fields) {
  const values = await Promise.all(fields.map(([name, ms]) => field(name, ms)));
  return values;
}

// Mutation: root fields run one after another, in document order
async function executeMutation(fields) {
  const values = [];
  for (const [name, ms] of fields) values.push(await field(name, ms));
  return values;
}

await executeQuery([["a", 30], ["b", 10]]);
console.log("query:   ", log.join(", "));
log.length = 0;
await executeMutation([["a", 30], ["b", 10]]);
console.log("mutation:", log.join(", "));`,
      expectedOutput: `query:    start a, start b, end b, end a
mutation: start a, end a, start b, end b`,
      explanation: `In the query, both resolvers start immediately and \`b\` finishes first. In the mutation, \`b\` waits until \`a\` (and in a real server, \`a\`'s whole sub-selection) is complete. This is the guarantee the spec gives for root mutation fields, and the reason a document with several mutations executes in a predictable order.`,
    },
    {
      id: "pubsub-async-iterator",
      title: "A PubSub with async iterators (how subscribe works)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createPubSub() {
  const subscribers = new Map(); // topic -> Set of push functions
  return {
    publish(topic, payload) {
      for (const push of subscribers.get(topic) ?? []) push(payload);
    },
    async *subscribe(topic) {
      const queue = [];
      let wake = null;
      const push = (p) => { queue.push(p); wake?.(); };
      if (!subscribers.has(topic)) subscribers.set(topic, new Set());
      subscribers.get(topic).add(push);
      try {
        while (true) {
          if (queue.length === 0) await new Promise((r) => (wake = r));
          wake = null;
          yield queue.shift();
        }
      } finally {
        subscribers.get(topic).delete(push); // runs when the client completes
      }
    },
  };
}

const pubsub = createPubSub();
const stream = pubsub.subscribe("COMMENT_ADDED");
const first = stream.next(); // start listening

pubsub.publish("COMMENT_ADDED", { id: "c1", text: "First!" });
pubsub.publish("COMMENT_ADDED", { id: "c2", text: "Nice post" });

console.log((await first).value);
console.log((await stream.next()).value);
await stream.return(); // client sends "complete"
pubsub.publish("COMMENT_ADDED", { id: "c3", text: "nobody hears this" });
console.log("still subscribed:", (await stream.next()).done === false);`,
      expectedOutput: `{ id: 'c1', text: 'First!' }
{ id: 'c2', text: 'Nice post' }
still subscribed: false`,
      explanation: `A subscription's \`subscribe\` resolver returns exactly this kind of **async iterator**. The server pulls events with \`next()\`, executes the selection set for each one, and calls \`return()\` when the client disconnects or sends \`complete\`, which triggers the \`finally\` block that removes the listener. Forgetting that cleanup is the classic subscription memory leak.`,
    },
    {
      id: "filtered-subscription",
      title: "Filtering events and executing the selection per event",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `async function* source() {
  // events as they are published by addComment mutations
  yield { commentAdded: { id: "c1", postId: "p1", text: "Great", authorId: "u1" } };
  yield { commentAdded: { id: "c2", postId: "p2", text: "Other post", authorId: "u2" } };
  yield { commentAdded: { id: "c3", postId: "p1", text: "Thanks!", authorId: "u2" } };
}

async function* withFilter(iterator, predicate) {
  for await (const event of iterator) if (predicate(event)) yield event;
}

const users = { u1: "Ada", u2: "Linus" };

// Execute the selection { id text author { displayName } } for one event
function executeSelection(event) {
  const c = event.commentAdded;
  return { data: { commentAdded: { id: c.id, text: c.text, author: { displayName: users[c.authorId] } } } };
}

const args = { postId: "p1" };
const responseStream = withFilter(source(), (e) => e.commentAdded.postId === args.postId);

for await (const event of responseStream) {
  console.log(JSON.stringify(executeSelection(event)));
}`,
      expectedOutput: `{"data":{"commentAdded":{"id":"c1","text":"Great","author":{"displayName":"Ada"}}}}
{"data":{"commentAdded":{"id":"c3","text":"Thanks!","author":{"displayName":"Linus"}}}}`,
      explanation: `The **source stream** carries raw events for every post. Filtering by the subscription's arguments happens before execution, and then each surviving event is executed against the selection set like a tiny query, so nested fields such as \`author\` are resolved per event. Each result is sent to the client as a \`next\` message. Many libraries provide a \`withFilter\` helper with this exact shape.`,
    },
    {
      id: "server-resolvers",
      title: "Mutation and subscription resolvers on a real server",
      level: "real-world",
      language: "typescript",
      filename: "resolvers.ts",
      code: `import { createPubSub } from "graphql-yoga";
import { GraphQLError } from "graphql";

type CommentEvent = { commentAdded: Comment };
const pubSub = createPubSub<{ "comment:added": [postId: string, event: CommentEvent] }>();

export const resolvers = {
  Mutation: {
    async addComment(_: unknown, { input }: { input: { postId: string; text: string } }, ctx: Context) {
      if (!ctx.user) throw new GraphQLError("Sign in to comment", { extensions: { code: "UNAUTHENTICATED" } });
      const comment = await ctx.db.comment.create({
        data: { postId: input.postId, text: input.text, authorId: ctx.user.id },
      });
      // publish only after the write has committed
      pubSub.publish("comment:added", input.postId, { commentAdded: comment });
      return { comment, post: { id: input.postId } };
    },
  },
  Subscription: {
    commentAdded: {
      // Yoga's pubSub supports topic + id routing, so filtering happens at the source
      subscribe: (_: unknown, { postId }: { postId: string }) => pubSub.subscribe("comment:added", postId),
      resolve: (event: CommentEvent) => event.commentAdded,
    },
  },
};

// Scale-out: createPubSub({ eventTarget: createRedisEventTarget({ publishClient, subscribeClient }) })`,
      explanation: `The mutation authorizes, writes, then publishes; the subscription field has \`subscribe\` (returns the async iterator) and \`resolve\` (maps the event payload to the field value). Passing a Redis-backed event target lets every server instance receive events published by any other, which is required as soon as you run more than one replica.`,
    },
  ],

  internals: `In graphql-js, \`execute\` picks \`executeFieldsSerially\` for mutation operations, which reduces over the root fields with promise chaining, and \`executeFields\` (parallel) for queries. Subscriptions use a separate entry point, \`subscribe()\`: it validates the single-root-field rule, calls the root field's \`subscribe\` resolver (or the default one, which reads the field from the root value) to create the source event stream, and wraps it with \`mapAsyncIterator\` so each event is passed to \`execute\` with \`rootValue: event\`.

On the transport side, a \`graphql-ws\` server keeps per-socket state: whether \`connection_init\` was acknowledged (servers close sockets that never send it within a timeout, code 4408), and a map from subscription id to the running iterator. When the client sends \`complete\` or the socket closes, the server calls \`iterator.return()\`, which propagates cleanup to the PubSub. Load balancers must allow long-lived connections (and sticky sessions are **not** required as long as events go through a shared broker).`,

  mistakes: [
    {
      title: "Assuming several mutations in one request are a transaction",
      explanation: `Root mutation fields are serial, not atomic. If \`chargeCard\` succeeds and \`createOrder\` fails, the charge stays. Put related writes in one mutation backed by one database transaction.`,
      wrong: {
        language: "graphql",
        code: `mutation Checkout {
  charge: chargeCard(input: { amount: 4200 }) { id }
  order: createOrder(input: { cartId: "c1" }) { id }
}`,
      },
      right: {
        language: "graphql",
        code: `mutation Checkout($input: CheckoutInput!) {
  checkout(input: $input) { order { id } payment { id status } }
}`,
      },
    },
    {
      title: "Using an in-memory PubSub with multiple server instances",
      explanation: `Events published on one instance never reach clients connected to another, so subscriptions "randomly" miss events behind a load balancer. Use a shared broker (Redis, NATS, Kafka, Postgres LISTEN/NOTIFY).`,
    },
    {
      title: "Publishing before the write commits",
      explanation: `If the event is published before the transaction commits, subscribers may react (for example by refetching) before the data exists, or receive an event for a write that later rolls back. Publish after commit, or use an outbox table for guaranteed delivery.`,
      wrong: {
        language: "typescript",
        code: `pubSub.publish("comment:added", postId, { commentAdded: draft });
await db.$transaction(async (tx) => { await tx.comment.create({ data: draft }); });`,
      },
      right: {
        language: "typescript",
        code: `const comment = await db.$transaction((tx) => tx.comment.create({ data: draft }));
pubSub.publish("comment:added", postId, { commentAdded: comment });`,
      },
    },
    {
      title: "Returning nothing useful from a mutation",
      explanation: `A mutation that returns \`Boolean\` forces the client to refetch to learn the new state. Return the changed entity (with \`id\`) so normalized caches update automatically.`,
    },
  ],

  bestPractices: [
    "Give each mutation one `input` argument and a dedicated payload type that returns the changed entities.",
    "Name mutations after business actions (`publishPost`) rather than generic updates.",
    "Make multi-step writes a single mutation with a database transaction; do not rely on serial root fields for atomicity.",
    "Authenticate WebSocket subscriptions in `connection_init` (`connectionParams`) and re-check authorization per event when data is sensitive.",
    "Use a shared broker for PubSub in any multi-instance deployment and always clean up iterators on completion.",
    "Prefer polling or refetch-on-event when updates are infrequent or payloads are large.",
  ],

  interview: [
    {
      question: "Why does the spec execute top-level mutation fields serially but query fields in parallel?",
      answer: `Query fields are side-effect free, so their order does not matter and parallel execution reduces latency. Mutation fields have side effects that may depend on each other (create then publish), so the spec guarantees document order: each root field and its sub-selection completes before the next starts. Serial is not transactional, though; a later failure does not undo earlier writes.`,
      level: "intermediate",
    },
    {
      question: "How does a GraphQL subscription work end to end?",
      answer: `The client opens a transport (graphql-ws WebSocket or SSE) and sends a subscription operation. The server validates it (exactly one root field), calls the field's \`subscribe\` resolver which returns an async iterator over events, typically backed by a PubSub. A mutation publishes an event after writing; the iterator yields it; the server executes the selection set with the event as root value and sends the result as a \`next\` message. When the client sends \`complete\` or disconnects, the server calls \`return()\` on the iterator to release resources.`,
      level: "intermediate",
    },
    {
      question: "When would you choose polling over subscriptions?",
      answer: `When data changes slowly (a dashboard updated every minute), when many clients would receive the same large payload (polling can be HTTP-cached), when infrastructure makes long-lived connections expensive (some serverless platforms), or when eventual freshness is acceptable. Subscriptions fit small, frequent, latency-sensitive events like chat messages or presence.`,
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "execute-serially",
      kind: "code",
      language: "javascript",
      title: "Execute mutation fields serially",
      difficulty: "medium",
      prompt: `Write \`async function executeMutationFields(fields)\` where \`fields\` is an array of \`{ key, resolve }\` and \`resolve\` is an async function. Run them **one at a time in order** and return an object mapping each key to its result. If a resolver throws, set that key to \`null\`, record \`{ path: [key], message }\` in an \`errors\` array, and **continue** with the next field. Return \`{ data, errors }\` where \`errors\` is omitted when empty.`,
      requirements: [
        "Each resolver starts only after the previous one finished",
        "A failing field becomes null and adds an error with its path",
        "Later fields still run after a failure",
        "Omit `errors` when there are none",
      ],
      input: `executeMutationFields([{ key: "a", resolve: async () => 1 }])`,
      expectedOutput: `{ data: { a: 1 } }`,
      starter: `async function executeMutationFields(fields) {
  const data = {};
  await Promise.all(fields.map(async (f) => { data[f.key] = await f.resolve(); }));
  return { data };
}`,
      solution: `async function executeMutationFields(fields) {
  const data = {};
  const errors = [];
  for (const { key, resolve } of fields) {
    try {
      data[key] = await resolve();
    } catch (err) {
      data[key] = null;
      errors.push({ path: [key], message: err.message });
    }
  }
  return errors.length ? { data, errors } : { data };
}`,
      hints: [
        "`Promise.all` starts every resolver at once; you need a plain `for...of` loop with `await`.",
        "Wrap each `await resolve()` in its own `try/catch` so one failure does not stop the loop.",
        "Build the return object conditionally: `errors.length ? { data, errors } : { data }`.",
      ],
      tests: [
        { description: "returns data for successful fields", call: `executeMutationFields([{ key: "a", resolve: async () => 1 }, { key: "b", resolve: async () => 2 }])`, expected: { data: { a: 1, b: 2 } } },
        {
          description: "runs in order even when the first is slower",
          call: `(async () => { const order = []; await executeMutationFields([{ key: "a", resolve: () => new Promise((r) => setTimeout(() => { order.push("a"); r(1); }, 20)) }, { key: "b", resolve: async () => { order.push("b"); return 2; } }]); return order; })()`,
          expected: ["a", "b"],
        },
        {
          description: "a failure becomes null and execution continues",
          call: `executeMutationFields([{ key: "a", resolve: async () => { throw new Error("boom"); } }, { key: "b", resolve: async () => "ok" }])`,
          expected: { data: { a: null, b: "ok" }, errors: [{ path: ["a"], message: "boom" }] },
          hidden: true,
        },
      ],
      explanation: `This mirrors graphql-js's \`executeFieldsSerially\`: a sequential loop instead of \`Promise.all\`, and per-field error handling so a failing nullable field becomes \`null\` with an error entry while later mutations still run. Note how this demonstrates that serial execution is not transactional.`,
    },
    {
      id: "design-realtime",
      kind: "self-check",
      language: "graphql",
      title: "Design real-time notifications",
      difficulty: "hard",
      prompt: `Design the schema and server flow for live notifications on a blog: authors get notified when someone comments on their posts or follows them. Write the SDL (mutation, subscription, notification types) and describe in a few bullet points how events are produced, routed to the right user across 4 server instances, authenticated, and cleaned up.`,
      requirements: [
        "SDL for the subscription and a notification type that can represent both kinds of event",
        "A description of authentication on the WebSocket",
        "A description of cross-instance event delivery",
      ],
      hints: [
        "Two different event kinds with different fields suggest a union or an interface.",
        "The subscription should not take a user id argument; derive the user from the authenticated connection.",
        "Think about where the event is published and which broker delivers it to the other instances.",
      ],
      checklist: [
        "`Subscription.notificationReceived: Notification!` without a userId argument",
        "`Notification` is an interface or union covering `CommentNotification` and `FollowNotification`",
        "Auth token is validated in `connection_init` / `onConnect`, and the user is put in the subscription context",
        "Events are published after the write commits to a shared broker (e.g. Redis) on a per-user topic",
        "Iterator cleanup on `complete`/disconnect is mentioned",
      ],
      solution: `interface Notification {
  id: ID!
  createdAt: DateTime!
  read: Boolean!
}

type CommentNotification implements Notification {
  id: ID!
  createdAt: DateTime!
  read: Boolean!
  comment: Comment!
  post: Post!
}

type FollowNotification implements Notification {
  id: ID!
  createdAt: DateTime!
  read: Boolean!
  follower: User!
}

type Subscription {
  notificationReceived: Notification!
}

type Mutation {
  markNotificationRead(input: MarkNotificationReadInput!): MarkNotificationReadPayload!
}

Flow:
- addComment / followUser write to the database in a transaction, insert a notification row, and after commit publish to Redis channel "notifications:<recipientUserId>".
- Clients connect with graphql-ws and send { authToken } in connection_init. The server's onConnect verifies the JWT and rejects the socket if invalid; the user goes into the subscription context.
- notificationReceived's subscribe() reads ctx.user.id and subscribes to "notifications:<id>" via a Redis-backed PubSub, so any of the 4 instances can deliver events published by any other.
- __resolveType returns CommentNotification or FollowNotification based on the event's kind.
- On complete or socket close the server calls iterator.return(), which unsubscribes from the Redis channel. Token expiry closes the socket so the client reconnects with a fresh token.`,
      explanation: `Deriving the recipient from the authenticated connection prevents users from subscribing to someone else's notifications. A per-user topic on a shared broker solves multi-instance routing, publishing after commit avoids phantom events, and an interface lets clients render shared fields while branching on type-specific ones.`,
    },
  ],

  quiz: [
    {
      id: "q-serial",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "The nested fields inside a mutation's payload are also resolved serially.",
      answer: false,
      explanation: "Only the root fields of a mutation are serial. Sub-selections resolve like any query, possibly in parallel.",
    },
    {
      id: "q-sub-root",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why is this subscription rejected?",
      code: { language: "graphql", code: `subscription Live {\n  commentAdded(postId: "p1") { id }\n  postPublished { id }\n}` },
      options: [
        "Subscriptions cannot take arguments",
        "A subscription operation must have exactly one root field",
        "Subscriptions must be anonymous",
        "`id` cannot be selected in subscriptions",
      ],
      answer: 1,
      explanation: "The *Single root field* validation rule requires each subscription operation to select exactly one root field. Use two subscriptions.",
    },
    {
      id: "q-multi-instance",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Subscriptions work locally but in production (3 replicas behind a load balancer) clients receive only about a third of events. Most likely cause?",
      options: [
        "WebSockets do not work behind load balancers",
        "An in-memory PubSub: events are delivered only to clients on the publishing instance",
        "The client forgot `__typename`",
        "Mutations run serially",
      ],
      answer: 1,
      explanation: "In-memory PubSub is process-local. A shared broker such as Redis pub/sub is needed so every instance receives every event.",
    },
    {
      id: "q-ws-messages",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which are message types of the `graphql-transport-ws` (graphql-ws) protocol?",
      options: ["connection_init", "subscribe", "next", "data", "complete"],
      answers: [0, 1, 2, 4],
      optionNotes: [null, null, null, "`data` (and `start`) belonged to the legacy subscriptions-transport-ws protocol.", null],
      explanation: "graphql-ws uses connection_init/connection_ack, subscribe, next, error, complete, ping and pong.",
    },
    {
      id: "q-sub-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Mutation document `mutation { a: slow { id } b: fast { id } }` where `slow` takes 50 ms and `fast` takes 5 ms. In which order do the resolvers finish?",
      options: ["fast, then slow", "slow, then fast", "Order is random", "Both finish at the same time"],
      answer: 1,
      explanation: "Root mutation fields run serially in document order, so `fast` does not even start until `slow` finishes.",
    },
  ],

  recap: [
    "Mutations change data and return a selection; use one `input` argument and a payload type.",
    "Root mutation fields run serially in document order, but serial is not transactional.",
    "Subscriptions have one root field whose `subscribe` returns an async iterator; each event executes the selection set.",
    "graphql-ws (WebSocket) and SSE are the standard transports; authenticate on connection init.",
    "Use a shared broker for PubSub across instances and clean up iterators on completion.",
  ],

  flashcards: [
    { id: "fc-mutation-order", kind: "concept", front: "Execution order of root mutation fields", back: "Serial, in document order; each completes (with its sub-selection) before the next starts." },
    { id: "fc-sub-stream", kind: "concept", front: "Source stream vs response stream", back: "Source: events from `subscribe` (async iterator). Response: the result of executing the selection set for each event." },
    { id: "fc-graphql-ws", kind: "definition", front: "graphql-ws handshake", back: "`connection_init` (with auth payload) → `connection_ack`, then `subscribe` → `next`… → `complete`." },
    { id: "fc-pubsub-scale", kind: "mistake", front: "Why do subscriptions miss events with several replicas?", back: "An in-memory PubSub only delivers within one process; use Redis/NATS/Kafka." },
  ],

  references: [
    { label: "GraphQL: Mutations", url: "https://graphql.org/learn/mutations/" },
    { label: "GraphQL: Subscriptions", url: "https://graphql.org/learn/subscriptions/" },
    { label: "graphql-ws protocol", url: "https://github.com/enisdenjo/graphql-ws/blob/master/PROTOCOL.md" },
    { label: "GraphQL Yoga: Subscriptions", url: "https://the-guild.dev/graphql/yoga-server/docs/features/subscriptions" },
  ],
};

export default mutationsAndSubscriptions;
