import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Distributed systems fundamentals                                 */
/* -------------------------------------------------------------------------- */

const distributedFundamentals: Lesson = {
  slug: "distributed-systems-fundamentals",
  title: "Distributed Systems Fundamentals: Partial Failure, Time and Consensus",
  level: "advanced",
  minutes: 50,
  summary: "Understand what makes distributed systems hard: unreliable networks, partial failure, timeouts that cannot tell slow from dead, unsynchronised clocks, and how logical clocks, consensus and fencing tokens tame them.",
  objectives: [
    "Explain partial failure and the fallacies of distributed computing",
    "Explain why a timeout cannot distinguish a slow node from a dead one, and what that means for retries",
    "Order events with Lamport clocks and detect concurrency with vector clocks",
    "Describe leader election with Raft, split brain and fencing tokens",
  ],
  keyConcepts: ["Partial failure", "Fallacies of distributed computing", "Timeouts and failure detection", "Clock skew", "Lamport clocks", "Vector clocks", "Consensus (Raft)", "Split brain", "Fencing tokens"],

  what: `A **distributed system** is a set of independent computers (nodes) that communicate only by sending messages over a network and cooperate to look like one coherent system to their users. A web app with a database, a cache and a queue is already one; so is a Kafka cluster or a fleet of microservices.

What makes it different from a program on one machine is that there is **no shared memory, no shared clock and no reliable way to know the state of another node**. Messages can be delayed, lost, duplicated or reordered; nodes can crash, pause (garbage collection, VM migration) or run slowly; and any of this can affect *some* nodes while others work fine. This is called **partial failure**, and handling it is the core of distributed systems engineering.`,

  why: `As soon as you scale beyond one machine (replicas, shards, services, regions) you inherit these problems, whether you think about them or not:

- A payment request times out. Did the charge happen? Retrying blindly may charge twice.
- Two servers both believe they hold a lock and both write to the same file, corrupting it.
- Two events logged on different machines carry timestamps in the wrong order because one clock is 300 ms ahead.
- A network glitch isolates the database leader; a new leader is elected; the old one keeps accepting writes: **split brain**.

Understanding these failure modes lets you pick the right tools (idempotency keys, consensus systems like etcd, logical clocks, fencing tokens) instead of discovering them in a postmortem.`,

  how: `### Communication and failure detection

Nodes talk via request/response or messages. The network is **asynchronous**: there is no upper bound on how long a message may take. A node therefore detects failure with **timeouts** and **heartbeats**: "if I have not heard from you in 5 s, I suspect you are dead". The suspicion can be wrong; the other node may just be slow or partitioned away.

### Ordering without synchronised clocks

Physical clocks drift and are corrected by NTP, sometimes jumping backwards. Instead of trusting wall-clock time for ordering, systems use **logical clocks**:

- **Lamport clock:** each node keeps a counter; increment on every event; send the counter with messages; on receive set \`counter = max(local, received) + 1\`. If *a* happened before *b*, then \`L(a) < L(b)\`.
- **Vector clock:** each node keeps one counter *per node*. Comparing two vectors tells you whether one event happened before the other or whether they were **concurrent**.

### Agreement: consensus

When nodes must agree on one value (who is leader, the order of log entries, whether a transaction committed), they use a **consensus algorithm** such as **Raft** or **Paxos**. Raft elects a leader by majority vote in numbered **terms**; the leader appends commands to a replicated log and commits an entry once a **majority** has stored it. Any two majorities overlap, so two leaders can never both commit in the same term.

### Protecting shared resources: fencing

A node holding a lease or lock can be paused past its expiry without knowing it. **Fencing tokens** (monotonically increasing numbers issued with each lock grant) let the protected resource reject writes from stale holders.`,

  subtopics: [
    {
      title: "The fallacies of distributed computing",
      body: `Peter Deutsch and colleagues at Sun listed eight assumptions that newcomers make and that are all false:

1. The network is reliable.
2. Latency is zero.
3. Bandwidth is infinite.
4. The network is secure.
5. Topology doesn't change.
6. There is one administrator.
7. Transport cost is zero.
8. The network is homogeneous.

Each one maps to a design rule: retry with backoff (1), batch and avoid chatty calls (2, 3), encrypt and authenticate service-to-service traffic (4), use service discovery instead of hard-coded addresses (5), and so on.`,
    },
    {
      title: "Partial failure and the slow-vs-dead problem",
      body: `When a request times out, the possibilities are indistinguishable from the caller's side:

- the request was lost before arriving;
- the server crashed before processing it;
- the server processed it and crashed before replying;
- the server processed it and the **reply** was lost or is still on its way;
- the server is just slow (GC pause, overloaded) and will process it later.

So after a timeout you **do not know whether the operation happened**. Consequences: retries must be safe (idempotent operations or idempotency keys, see the Messaging module); timeouts must be tuned to balance false suspicion against slow detection; and failure detectors (heartbeats, phi-accrual in Cassandra and Akka) give a *suspicion level*, never certainty.`,
    },
    {
      title: "Clocks: physical, Lamport and vector",
      body: `**Physical clocks** on different machines disagree (skew of milliseconds is normal; far more after a bad NTP sync or VM pause), and can jump backwards. Never rely on wall-clock order across machines for correctness (e.g. last-write-wins with timestamps silently drops the "earlier" write even if it was actually later). Google Spanner gets away with timestamps only because TrueTime exposes an explicit uncertainty interval and commits wait it out.

**Lamport clocks** give a total order consistent with causality (ties broken by node id) but cannot tell you whether two events were concurrent.

**Vector clocks** can: event *a* happened before *b* if every entry of *a* ≤ the matching entry of *b* and at least one is strictly less. If neither dominates, they are **concurrent** and may conflict. Dynamo-style stores and CRDT libraries use version vectors to detect conflicting writes.`,
      code: {
        language: "text",
        code: `A = {n1: 2, n2: 1}   B = {n1: 3, n2: 1}   ->  A happened before B
A = {n1: 2, n2: 1}   C = {n1: 1, n2: 2}   ->  A and C are concurrent (conflict)`,
      },
    },
    {
      title: "Consensus and leader election with Raft",
      body: `Raft (Ongaro & Ousterhout, 2014) is the consensus algorithm behind etcd (and therefore Kubernetes), Consul, CockroachDB, TiKV and Kafka's KRaft mode.

1. Nodes are **followers**. If a follower hears no heartbeat for a randomised election timeout (e.g. 150–300 ms), it becomes a **candidate**, increments the **term** and requests votes.
2. Each node votes at most once per term, only for candidates whose log is at least as up to date as its own. A candidate with votes from a **majority** becomes **leader**.
3. The leader appends client commands to its log and replicates them; an entry is **committed** once stored on a majority, then applied to every node's state machine in log order.
4. A node seeing a higher term steps down. An old leader that was partitioned away cannot commit anything because it cannot reach a majority.

With 2f + 1 nodes, Raft tolerates *f* failures: 3 nodes tolerate 1, 5 tolerate 2. That is why consensus clusters have odd sizes.`,
    },
    {
      title: "Split brain and fencing tokens",
      body: `**Split brain** happens when two nodes both act as leader (or both hold a lock), typically after a network partition or a long pause. Majority-based election prevents two leaders from being *elected* in the same term, but an old leader may not yet *know* it was replaced.

**Fencing tokens** close that gap: every time the lock service grants the lock, it returns an increasing number. Clients include the token in every write; the storage service remembers the highest token seen and **rejects writes with a lower one**. A client that paused for 30 s and wakes up still thinking it holds the lock is rejected automatically.

> [!WARNING]
> A lock with a lease (e.g. a Redis key with a TTL) without fencing is only safe as an efficiency optimisation, not for correctness.`,
    },
  ],

  syntax: {
    body: "The update rules for logical clocks:",
    code: {
      language: "javascript",
      code: `// Lamport clock
let clock = 0;
const localEvent = () => ++clock;
const send = () => ++clock;                                  // attach to message
const receive = (msgClock) => (clock = Math.max(clock, msgClock) + 1);

// Vector clock (node "a" in a cluster)
const vc = { a: 0, b: 0, c: 0 };
const tick = () => { vc.a++; };
const onReceive = (other) => {
  for (const k of Object.keys(other)) vc[k] = Math.max(vc[k] ?? 0, other[k]);
  vc.a++;
};`,
    },
  },

  examples: [
    {
      id: "timeout-ambiguity",
      title: "A timeout cannot tell slow from dead",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const ledger = [];

// Server that processes the request but answers slowly (e.g. a GC pause)
function slowServer(req) {
  return new Promise((resolve) => {
    setTimeout(() => { ledger.push(req.id); resolve("ok"); }, 150);
  });
}
// Server that crashed: never answers
function deadServer() {
  return new Promise(() => {});
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

for (const [name, server] of [["slow", slowServer], ["dead", deadServer]]) {
  try {
    await withTimeout(server({ id: "charge-" + name }), 50);
  } catch (err) {
    console.log(name + " server -> " + err.message);
  }
}

await new Promise((r) => setTimeout(r, 200));
console.log("ledger:", ledger);`,
      expectedOutput: `slow server -> timeout
dead server -> timeout
ledger: [ 'charge-slow' ]`,
      explanation: "Both calls look identical to the caller: a timeout. Yet the slow server *did* record the charge. A client that retries on timeout would charge twice unless the operation is idempotent (for example, keyed by a client-generated idempotency key the server deduplicates).",
    },
    {
      id: "lamport-clock",
      title: "Lamport clocks across three services",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class LamportClock {
  constructor(name) { this.name = name; this.time = 0; }
  local(what) { this.time++; console.log(this.name + " " + what + " @" + this.time); }
  send(what) { this.time++; console.log(this.name + " sends " + what + " @" + this.time); return this.time; }
  receive(what, t) {
    this.time = Math.max(this.time, t) + 1;
    console.log(this.name + " receives " + what + " @" + this.time);
  }
}

const orders = new LamportClock("orders");
const payments = new LamportClock("payments");
const email = new LamportClock("email");

payments.local("warm-up");
payments.local("warm-up");
payments.local("warm-up");          // payments' counter is ahead: 3
const t1 = orders.send("OrderPlaced"); // orders: 1
payments.receive("OrderPlaced", t1);   // max(3, 1) + 1 = 4
const t2 = payments.send("PaymentCaptured");
email.receive("PaymentCaptured", t2);  // max(0, 5) + 1 = 6`,
      expectedOutput: `payments warm-up @1
payments warm-up @2
payments warm-up @3
orders sends OrderPlaced @1
payments receives OrderPlaced @4
payments sends PaymentCaptured @5
email receives PaymentCaptured @6`,
      explanation: "Every causal chain gets strictly increasing timestamps: OrderPlaced (1) → received (4) → PaymentCaptured (5) → email (6), even though the services' local counters started at different values. Lamport timestamps never require synchronised wall clocks. The limitation: a smaller timestamp does not prove one event caused another; for that you need vector clocks.",
    },
    {
      id: "vector-clock-compare",
      title: "Vector clocks detect concurrent writes",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function compare(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let aLess = false, bLess = false;
  for (const k of keys) {
    const x = a[k] ?? 0, y = b[k] ?? 0;
    if (x < y) aLess = true;
    if (y < x) bLess = true;
  }
  if (aLess && bLess) return "concurrent";
  if (aLess) return "before";
  if (bLess) return "after";
  return "equal";
}

// A shopping cart edited on two replicas during a partition
const base = { r1: 1 };                  // cart: [book]
const onR1 = { r1: 2 };                  // r1 adds pen
const onR2 = { r1: 1, r2: 1 };           // r2 adds mug (didn't see the pen)
const merged = { r1: 2, r2: 1 };         // after merging both

console.log("base vs onR1:", compare(base, onR1));
console.log("onR1 vs onR2:", compare(onR1, onR2));
console.log("merged vs onR2:", compare(merged, onR2));
console.log("merged vs merged:", compare(merged, { ...merged }));`,
      expectedOutput: `base vs onR1: before
onR1 vs onR2: concurrent
merged vs onR2: after
merged vs merged: equal`,
      explanation: "The two edits made during the partition are concurrent: neither replica had seen the other's update, so neither should silently overwrite the other. A store using version vectors (like Riak, or Amazon's original Dynamo cart) keeps both siblings and lets the application merge them (union of cart items). The merged version dominates both and replaces them.",
    },
    {
      id: "fencing-tokens",
      title: "Real-world: fencing tokens stop a paused lock holder",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Lock service grants leases with monotonically increasing tokens.
let nextToken = 33;
const grantLock = (client) => ({ client, token: ++nextToken });

// Storage remembers the highest token it has accepted.
const storage = {
  highestToken: 0,
  data: null,
  write(token, value) {
    if (token < this.highestToken) return "REJECTED (stale token " + token + ")";
    this.highestToken = token;
    this.data = value;
    return "ok (token " + token + ")";
  },
};

const lockA = grantLock("A");              // token 34
// Client A enters a long GC pause; its lease expires...
const lockB = grantLock("B");              // token 35
console.log("B writes:", storage.write(lockB.token, "B's report"));
// ...A wakes up, still believing it holds the lock:
console.log("A writes:", storage.write(lockA.token, "A's report"));
console.log("final data:", storage.data);`,
      expectedOutput: `B writes: ok (token 35)
A writes: REJECTED (stale token 34)
final data: B's report`,
      explanation: "Leases expire based on time, and a paused process cannot notice that time passed. Without fencing, A's late write would overwrite B's work: a split-brain corruption. With fencing, the storage layer enforces the ordering. ZooKeeper's zxid / znode version and etcd's revision numbers are commonly used as fencing tokens.",
    },
  ],

  internals: `### How Raft keeps logs consistent

- Each log entry stores the **term** in which the leader received it. The leader's AppendEntries RPC includes the index and term of the entry *preceding* the new ones; a follower rejects the RPC if it does not have a matching entry, and the leader walks back until the logs match, then overwrites the follower's divergent suffix. This **log matching property** guarantees that if two logs contain an entry with the same index and term, all preceding entries are identical.
- A leader only counts replicas toward committing entries from its **current** term; earlier-term entries are committed indirectly. This rule prevents a subtle case where a committed-looking entry could be overwritten.
- **Election restriction:** voters refuse candidates whose last log term/index is behind theirs, so any elected leader already holds every committed entry.
- Reads must also be linearizable: the leader confirms it is still leader (a heartbeat round to a majority, or a time-bound lease) before answering, otherwise a deposed leader could serve stale data.

### Failure detectors

Simple detectors use a fixed timeout. **Phi accrual** detectors (Cassandra, Akka) track the distribution of heartbeat inter-arrival times and output a suspicion value φ; the application chooses the threshold, trading detection speed against false positives.

### FLP and why timeouts are unavoidable

The FLP result (Fischer, Lynch, Paterson, 1985) proves that in a fully asynchronous network, no deterministic consensus algorithm can guarantee termination if even one node may crash. Practical algorithms (Raft, Paxos) stay **safe** always and are **live** only when the network behaves "well enough" for timeouts to work: they never decide wrongly, but may stall during prolonged instability.

> [!NOTE]
> You rarely implement consensus yourself. Use etcd, ZooKeeper or Consul for leader election, configuration and locks, or a database that embeds consensus (CockroachDB, Spanner, Kafka KRaft).`,

  mistakes: [
    {
      title: "Treating a timeout as \"the operation failed\"",
      explanation: "A timeout only means you did not get an answer in time. The operation may have succeeded. Make operations idempotent before retrying them.",
      wrong: { language: "javascript", code: `try { await payments.charge(order); }\ncatch (e) { if (e.name === "TimeoutError") await payments.charge(order); } // may double charge` },
      right: { language: "javascript", code: `const key = order.id; // stable idempotency key\ntry { await payments.charge(order, { idempotencyKey: key }); }\ncatch (e) { if (e.name === "TimeoutError") await payments.charge(order, { idempotencyKey: key }); }` },
    },
    {
      title: "Ordering events from different machines by wall-clock timestamps",
      explanation: "Clock skew and NTP corrections make cross-machine timestamps unreliable for ordering. Use a single sequencer (database sequence, Kafka partition offset), logical clocks, or hybrid logical clocks.",
    },
    {
      title: "Using a TTL lock without fencing for correctness",
      explanation: "A process can pause past its lease and resume writing. Without a fencing token checked by the resource, two holders can write concurrently.",
    },
    {
      title: "Running consensus clusters with an even number of nodes",
      explanation: "A 4-node cluster needs 3 for a majority and tolerates only 1 failure, the same as 3 nodes, while adding cost and a higher chance of failures. Use 3, 5 or 7 nodes.",
    },
  ],

  bestPractices: [
    "Assume every remote call can fail, hang or succeed without replying: set timeouts and make retries idempotent.",
    "Never use wall-clock timestamps from different machines for correctness-critical ordering.",
    "Use a proven coordination service (etcd, ZooKeeper, Consul) for leader election and locks rather than building your own.",
    "Protect shared resources with fencing tokens, not leases alone.",
    "Run consensus groups with an odd number of members spread across failure domains (3 or 5 zones).",
    "Design for partial failure: degrade features when a dependency is down instead of failing the whole request.",
  ],

  interview: [
    {
      question: "A request to another service times out. What do you know, and what should the client do?",
      answer: "Nothing certain: the request may never have arrived, may have been processed with the reply lost, or may still be processing. The client should retry only if the operation is idempotent or carries an idempotency key the server deduplicates, use exponential backoff with jitter, and possibly query the status of the operation before retrying.",
      level: "intermediate",
    },
    {
      question: "What is the difference between Lamport clocks and vector clocks?",
      answer: "Lamport clocks are a single counter per node; they guarantee that if a happened-before b then L(a) < L(b), giving a total order consistent with causality, but L(a) < L(b) does not imply causality, so they cannot detect concurrency. Vector clocks keep one counter per node; comparing vectors tells you whether one event happened before another or whether they are concurrent, at the cost of size proportional to the number of nodes.",
      level: "advanced",
    },
    {
      question: "How does Raft prevent two leaders from committing conflicting entries?",
      answer: "Leaders are elected per term by a majority, and each node votes once per term, so there is at most one leader per term. An entry is committed only when stored on a majority. Any two majorities intersect, so a new leader's majority includes a node that has every committed entry, and the election restriction ensures only candidates with up-to-date logs can win. A deposed leader cannot reach a majority and cannot commit.",
      level: "advanced",
    },
    {
      question: "What is split brain and how do fencing tokens help?",
      answer: "Split brain is when two nodes simultaneously believe they are the leader or lock holder, typically after a partition or a long pause, and both accept writes. Fencing tokens are monotonically increasing numbers issued with each lock grant; the protected resource rejects requests carrying a token lower than the highest it has seen, so the stale holder's writes are refused.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "lamport-class",
      title: "Implement a Lamport clock",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `class LamportClock` with:\n\n- `tick()`: a local event; increments and returns the time.\n- `send()`: increments and returns the time to attach to an outgoing message.\n- `receive(remoteTime)`: sets the time to `max(local, remoteTime) + 1` and returns it.\n- `now()`: returns the current time without changing it.\n\nThe clock starts at 0.",
      requirements: ["Start at 0", "tick and send increment by one", "receive takes the max then adds one"],
      input: "const c = new LamportClock(); c.tick(); c.receive(10)",
      expectedOutput: "11",
      starter: `class LamportClock {
  constructor() {
    this.time = 0;
  }
  tick() {}
  send() {}
  receive(remoteTime) {}
  now() {
    return this.time;
  }
}
`,
      hints: [
        "`tick` and `send` are both `return ++this.time;`.",
        "`receive`: `this.time = Math.max(this.time, remoteTime) + 1; return this.time;`.",
      ],
      tests: [
        { description: "tick increments", call: "(() => { const c = new LamportClock(); c.tick(); return c.tick(); })()", expected: 2 },
        { description: "receive jumps ahead of a larger remote time", call: "(() => { const c = new LamportClock(); c.tick(); return c.receive(10); })()", expected: 11 },
        { description: "receive of a smaller remote time still increments", call: "(() => { const c = new LamportClock(); for (let i = 0; i < 5; i++) c.tick(); return c.receive(2); })()", expected: 6 },
        { description: "causality across two clocks", call: "(() => { const a = new LamportClock(), b = new LamportClock(); const t = a.send(); const r = b.receive(t); const t2 = b.send(); const r2 = a.receive(t2); return [t, r, t2, r2, a.now()]; })()", expected: [1, 2, 3, 4, 4] },
      ],
      solution: `class LamportClock {
  constructor() {
    this.time = 0;
  }
  tick() {
    return ++this.time;
  }
  send() {
    return ++this.time;
  }
  receive(remoteTime) {
    this.time = Math.max(this.time, remoteTime) + 1;
    return this.time;
  }
  now() {
    return this.time;
  }
}`,
      explanation: "Taking the maximum on receive ensures the receive event is ordered after the send event, and the +1 makes it strictly later than everything the node had already done. Together these make the timestamps consistent with the happened-before relation.",
    },
    {
      kind: "code",
      id: "vector-compare",
      title: "Compare and merge vector clocks",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write two functions for vector clocks represented as objects (`{ nodeId: counter }`, missing entries count as 0):\n\n- `compareVC(a, b)` returns `\"before\"` (a happened before b), `\"after\"`, `\"equal\"` or `\"concurrent\"`.\n- `mergeVC(a, b)` returns a new object with the element-wise maximum over all node ids, with keys sorted alphabetically.",
      requirements: ["Treat missing entries as 0", "Detect concurrency when each vector is ahead in some entry", "Merge with element-wise max without mutating inputs"],
      input: "compareVC({ a: 1, b: 2 }, { a: 2, b: 1 })",
      expectedOutput: "'concurrent'",
      starter: `function compareVC(a, b) {
  return "equal";
}

function mergeVC(a, b) {
  return {};
}
`,
      hints: [
        "Collect all keys from both objects with a Set.",
        "Track two flags: `aBehind` (some a[k] < b[k]) and `bBehind` (some b[k] < a[k]).",
        "For merge, iterate the sorted keys and take `Math.max(a[k] ?? 0, b[k] ?? 0)`.",
      ],
      tests: [
        { description: "concurrent", call: "compareVC({ a: 1, b: 2 }, { a: 2, b: 1 })", expected: "concurrent" },
        { description: "before", call: "compareVC({ a: 1 }, { a: 1, b: 1 })", expected: "before" },
        { description: "after", call: "compareVC({ a: 3, b: 2 }, { a: 2, b: 2 })", expected: "after" },
        { description: "equal with missing zero entries", call: "compareVC({ a: 1, b: 0 }, { a: 1 })", expected: "equal" },
        { description: "merge takes element-wise max", call: "mergeVC({ b: 1, a: 4 }, { a: 2, c: 5 })", expected: { a: 4, b: 1, c: 5 } },
        { description: "merged clock is after both concurrent inputs", call: "(() => { const x = { a: 2, b: 1 }, y = { a: 1, b: 3 }; const m = mergeVC(x, y); return [compareVC(m, x), compareVC(m, y)]; })()", expected: ["after", "after"], hidden: true },
      ],
      solution: `function compareVC(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let aBehind = false;
  let bBehind = false;
  for (const k of keys) {
    const x = a[k] ?? 0;
    const y = b[k] ?? 0;
    if (x < y) aBehind = true;
    if (y < x) bBehind = true;
  }
  if (aBehind && bBehind) return "concurrent";
  if (aBehind) return "before";
  if (bBehind) return "after";
  return "equal";
}

function mergeVC(a, b) {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  const out = {};
  for (const k of keys) out[k] = Math.max(a[k] ?? 0, b[k] ?? 0);
  return out;
}`,
      explanation: "A vector happens before another only if it is less than or equal in every entry and strictly less in at least one. If each is ahead somewhere, neither saw the other's update: the writes are concurrent and need conflict resolution. Merging with element-wise max produces a version that dominates both, which is what a store records after resolving siblings.",
    },
    {
      kind: "self-check",
      id: "leader-election-design",
      title: "Make a scheduled job run exactly once across a cluster",
      difficulty: "hard",
      language: "text",
      prompt: "Five instances of a billing service run in three availability zones. A nightly job must generate invoices, and running it twice would double-bill customers. Design how the instances decide who runs it, what happens if that instance pauses or dies mid-run, and how you prevent a paused instance from writing after another took over.",
      requirements: ["Choose a coordination mechanism", "Handle crashes and pauses", "Prevent duplicate effects even if two runs overlap"],
      hints: [
        "Leader election via etcd/ZooKeeper/Consul or a database row lock with a lease.",
        "Leases expire; a paused process may not notice. What does the invoice store check?",
        "Even with perfect election, make invoice creation idempotent per (customer, period).",
      ],
      checklist: [
        "Uses a consensus-backed coordination service (etcd, ZooKeeper, Consul) or a database lease, not an in-memory flag",
        "Leader holds a lease that must be renewed; another instance takes over after expiry",
        "Writes carry a fencing token (lease revision) that the database checks, rejecting stale holders",
        "Invoice creation is idempotent with a unique constraint on (customer_id, billing_period)",
        "Job progress is checkpointed so a new leader resumes instead of restarting from scratch",
        "Coordination cluster is an odd size spread across the three zones",
      ],
      solution: `Coordination: a 3-node etcd cluster across the 3 zones (or the existing database). Each billing instance campaigns for leadership with an etcd lease (TTL 15 s, renewed every 5 s). The winner runs the job; the lease revision is its fencing token.

Crash: the lease expires, another instance wins election and resumes from the last checkpoint (job_runs table with last processed customer id).

Pause: a paused ex-leader may resume and keep writing. Every invoice write includes the fencing token; the invoices service stores the highest token per job run and rejects lower ones.

Defence in depth: UNIQUE (customer_id, billing_period) on invoices with INSERT ... ON CONFLICT DO NOTHING, so even an overlapping run cannot double-bill.`,
      explanation: "Leader election reduces duplicate work, fencing prevents stale leaders from corrupting state, and idempotent writes make duplicates harmless if both other layers fail. Production systems use all three because each covers a different failure mode.",
    },
  ],

  quiz: [
    {
      id: "q-timeout",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A call to the inventory service times out after 2 seconds. What can the caller conclude?",
      options: ["The inventory service is down", "The reservation was not made", "Nothing certain: the request may or may not have been processed", "The network is partitioned"],
      answer: 2,
      explanation: "Timeouts cannot distinguish lost requests, lost replies, crashes and slowness. The operation may have happened.",
    },
    {
      id: "q-lamport-output",
      format: "text",
      category: "output",
      difficulty: "medium",
      prompt: "A node's Lamport clock is at 7. It receives a message stamped 12. What is its clock after processing the receive?",
      accepted: ["13"],
      explanation: "max(7, 12) + 1 = 13.",
    },
    {
      id: "q-raft-size",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "How many node failures can a 5-node Raft cluster tolerate while still committing writes?",
      options: ["1", "2", "3", "4"],
      answer: 1,
      explanation: "A majority of 5 is 3, so up to 2 nodes can fail.",
    },
    {
      id: "q-vc",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "How do these version vectors relate? A = {x: 2, y: 0}, B = {x: 1, y: 1}",
      options: ["A before B", "B before A", "Concurrent", "Equal"],
      answer: 2,
      explanation: "A is ahead in x, B is ahead in y. Neither dominates, so the versions are concurrent.",
    },
    {
      id: "q-fencing",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A Redis lock with a 30-second TTL is sufficient on its own to guarantee that only one process writes to a shared file at a time.",
      answer: false,
      explanation: "A holder can pause (GC, VM freeze) beyond the TTL and resume writing after another process acquired the lock. Correctness requires a fencing token checked by the resource.",
    },
    {
      id: "q-fallacies",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which are among the fallacies of distributed computing? (Select all that apply)",
      options: ["The network is reliable", "Latency is zero", "Disks never fail", "Topology doesn't change"],
      answers: [0, 1, 3],
      explanation: "The eight fallacies are about networks: reliability, latency, bandwidth, security, topology, administration, transport cost and homogeneity. Disk failure is a real concern but not one of the listed fallacies.",
    },
  ],

  recap: [
    "Distributed systems communicate only by messages and suffer partial failure: some parts fail while others work.",
    "A timeout cannot tell slow from dead or tell whether the operation happened; make retries idempotent.",
    "Wall clocks drift and jump; use Lamport clocks for causal order and vector clocks to detect concurrency.",
    "Consensus (Raft, Paxos) uses majorities so that any two quorums overlap; 2f + 1 nodes tolerate f failures.",
    "Split brain arises when a deposed leader keeps acting; fencing tokens let resources reject stale holders.",
  ],

  flashcards: [
    { id: "fc-partial", kind: "definition", front: "What is partial failure?", back: "Some components of a distributed system fail (or slow down) while others keep working, often undetectably." },
    { id: "fc-lamport-rule", kind: "syntax", front: "Lamport clock receive rule?", back: "`time = max(local, received) + 1`." },
    { id: "fc-vc-concurrent", kind: "concept", front: "When are two vector clocks concurrent?", back: "When each is greater than the other in at least one entry: neither happened before the other." },
    { id: "fc-raft-majority", kind: "interview", front: "Why do consensus clusters have odd sizes?", back: "2f + 1 nodes tolerate f failures; adding a 4th node to 3 raises the majority to 3 without tolerating more failures." },
    { id: "fc-fencing", kind: "mistake", front: "Why are lock leases alone unsafe?", back: "A paused holder can resume after expiry and write concurrently with the new holder. Use fencing tokens." },
  ],

  references: [
    { label: "Raft consensus algorithm (official site and paper)", url: "https://raft.github.io/" },
    { label: "Lamport: Time, Clocks, and the Ordering of Events (1978)", url: "https://lamport.azurewebsites.net/pubs/time-clocks.pdf" },
    { label: "etcd: concurrency API (leases and elections)", url: "https://etcd.io/docs/v3.5/dev-guide/api_concurrency_reference_v3/" },
    { label: "Martin Kleppmann: How to do distributed locking", url: "https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: CAP theorem and consistency models                               */
/* -------------------------------------------------------------------------- */

const capConsistency: Lesson = {
  slug: "cap-theorem-and-consistency",
  title: "CAP, PACELC and Consistency Models",
  level: "advanced",
  minutes: 50,
  summary: "Frame CAP correctly (during a partition, choose consistency or availability), extend it with PACELC, compare consistency models from linearizable to eventual, and resolve conflicts with LWW, version vectors and CRDTs.",
  objectives: [
    "State the CAP theorem precisely and avoid the common \"pick two of three\" misreading",
    "Use PACELC to discuss the latency/consistency trade-off when there is no partition",
    "Compare linearizable, sequential, causal, session and eventual consistency",
    "Resolve concurrent updates with last-write-wins, version vectors and CRDTs",
  ],
  keyConcepts: ["CAP theorem", "Network partition", "CP vs AP", "PACELC", "Linearizability", "Causal consistency", "Session guarantees", "Eventual consistency", "Last-write-wins", "CRDTs"],

  what: `The **CAP theorem** (Brewer's conjecture, proved by Gilbert and Lynch in 2002) says that a replicated data store cannot provide all three of the following at the same time **when a network partition occurs**:

- **Consistency (C)**: every read sees the most recent write, as if there were a single copy (formally, *linearizability*).
- **Availability (A)**: every request to a non-failed node receives a non-error response.
- **Partition tolerance (P)**: the system keeps operating even when messages between nodes are lost.

Because partitions *will* happen in any real network, P is not optional. The real choice is: **during a partition, do you refuse some requests to stay consistent (CP), or answer them all and risk inconsistency (AP)?**

**Consistency models** describe the precise guarantees a system gives about what reads may return, from the strongest (linearizable) to the weakest useful one (eventual).`,

  why: `Choosing a database or designing a replicated feature means choosing what users may observe when things go wrong, and how much latency you pay when things go right.

- A bank balance or seat reservation must not be double-spent: it needs strong consistency, even if that means rejecting requests during a partition.
- A like counter, a product view count or a social feed can be briefly stale or temporarily diverge: availability and low latency matter more.
- Many systems mix both: a shopping cart is AP (always accept "add to cart"), while checkout is CP (inventory and payment).

Knowing the models also prevents bugs: assuming read-your-writes on an eventually consistent store is one of the most common production surprises.`,

  how: `### CAP during a partition

Imagine replicas R1 and R2 and the link between them fails. A client writes \`x = 2\` to R1; another client reads \`x\` from R2.

- **CP choice:** R2 cannot confirm it has the latest value, so it returns an error or blocks (or only the majority side keeps serving). Consistent, not available on the minority side. Examples: etcd, ZooKeeper, Spanner, HBase, MongoDB with majority read/write concerns.
- **AP choice:** R2 answers with its local value \`x = 1\`. Available, but stale; the replicas must reconcile after the partition heals. Examples: Cassandra and DynamoDB with eventually consistent settings, Riak, DNS, CRDT-based systems.

### PACELC: the trade-off that exists all the time

Daniel Abadi's **PACELC**: if there is a **P**artition, choose **A** or **C**; **E**lse (normal operation), choose **L**atency or **C**onsistency. Even without failures, waiting for replicas in other zones or regions to confirm a write costs latency. DynamoDB (default reads) and Cassandra are PA/EL; Spanner and etcd are PC/EC.

### Consistency models (strongest to weakest)

1. **Linearizable:** operations appear to take effect atomically at a single point between call and return, in real-time order. "Behaves like one copy."
2. **Sequential:** all clients see operations in the same order, consistent with each client's own order, but not necessarily real-time order.
3. **Causal:** operations that are causally related are seen in the same order by everyone; concurrent ones may be seen in different orders.
4. **Session guarantees:** per client: *read-your-writes*, *monotonic reads* (never go back in time), *monotonic writes*, *writes-follow-reads*.
5. **Eventual:** if writes stop, all replicas eventually converge. No guarantee about what you read in the meantime.

### Resolving conflicts in AP systems

When replicas accept concurrent writes they must converge: **last-write-wins** (simple, loses data), **version vectors with siblings** (keep both, let the application merge), or **CRDTs** (data types whose merge is mathematically guaranteed to converge without coordination).`,

  subtopics: [
    {
      title: "Common CAP misconceptions",
      body: `- **"Pick any two of three."** You cannot opt out of partitions in a distributed system. CA only describes a single-node system (or one that stops entirely on any partition).
- **"Our database is CP, so it is always consistent."** The CAP "C" is linearizability for single-object operations; it says nothing about transactions, and many "CP" systems offer weaker read modes by default for speed.
- **"AP means no consistency."** AP systems can still offer causal consistency, session guarantees or convergence via CRDTs.
- **CAP is binary per system.** In practice it is a per-operation choice: Cassandra lets each query choose \`ONE\` or \`QUORUM\`; MongoDB lets each operation choose read/write concerns.`,
    },
    {
      title: "Linearizability vs serializability",
      body: `These are easy to confuse:

| | Linearizability | Serializability |
|---|---|---|
| Scope | Single object/register | Transactions over many objects |
| Guarantee | Real-time order: a read after a completed write sees it | Result equals *some* serial order of transactions |
| Typical source | Consensus (Raft), single leader | Database isolation level (SERIALIZABLE) |

**Strict serializability** combines both (Spanner, CockroachDB, FoundationDB). PostgreSQL's \`SERIALIZABLE\` isolation is serializable on one node; reading from an async replica is neither linearizable nor guaranteed to show your latest commit.`,
    },
    {
      title: "Session guarantees in practice",
      body: `Many user-facing anomalies are fixed with session guarantees rather than full linearizability:

- **Read-your-writes:** after posting a comment, the author sees it. Implement by reading from the leader for a short window, or passing a version token (LSN, Cosmos DB session token) that replicas must reach before answering.
- **Monotonic reads:** pin a user to one replica, or keep the highest version seen in the session and reject older answers.
- **Causal consistency:** a reply is never visible before the message it answers. MongoDB offers causally consistent sessions; Azure Cosmos DB offers five levels (strong, bounded staleness, session, consistent prefix, eventual).`,
    },
    {
      title: "Conflict resolution: LWW, siblings and CRDTs",
      body: `- **Last-write-wins (LWW):** each write carries a timestamp; the highest wins. Simple and convergent, but concurrent writes are **silently discarded**, and clock skew can make an older write win. Cassandra uses LWW per cell.
- **Version vectors + siblings:** the store detects concurrency and keeps all concurrent values; the next reader merges them (Riak, original Dynamo carts).
- **CRDTs (Conflict-free Replicated Data Types):** data structures whose merge is commutative, associative and idempotent, so replicas converge regardless of order or duplication. Examples: **G-Counter** (per-node counters, merge by max), **PN-Counter** (two G-Counters), **OR-Set** (add-wins set), LWW-Register, sequence CRDTs used by collaborative editors (Automerge, Yjs). Redis Enterprise active-active and Riak use CRDTs.`,
      code: {
        language: "javascript",
        code: `// G-Counter: each node only increments its own slot; merge = element-wise max
const merge = (a, b) => {
  const out = { ...a };
  for (const [node, n] of Object.entries(b)) out[node] = Math.max(out[node] ?? 0, n);
  return out;
};
const value = (c) => Object.values(c).reduce((s, n) => s + n, 0);`,
      },
    },
  ],

  syntax: {
    body: "Per-operation consistency choices in real systems:",
    code: {
      language: "text",
      code: `Cassandra (CQL shell):   CONSISTENCY QUORUM;   -- or ONE, LOCAL_QUORUM, ALL
MongoDB:                 { writeConcern: { w: "majority" }, readConcern: { level: "majority" } }
DynamoDB GetItem:        ConsistentRead: true    -- strongly consistent read (default false)
PostgreSQL:              synchronous_commit = remote_apply   -- standby has applied the commit`,
    },
  },

  examples: [
    {
      id: "partition-cp-ap",
      title: "A partition forces a choice: CP vs AP",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function makeCluster(mode) {
  const replicas = { r1: { x: 1 }, r2: { x: 1 } };
  let partitioned = false;
  return {
    partition() { partitioned = true; },
    write(node, value) {
      if (partitioned && mode === "CP") return "error: cannot reach peer, write rejected";
      replicas[node].x = value;
      if (!partitioned) for (const r of Object.values(replicas)) r.x = value;
      return "ok";
    },
    read(node) {
      if (partitioned && mode === "CP") return "error: cannot confirm latest value";
      return replicas[node].x;
    },
  };
}

for (const mode of ["CP", "AP"]) {
  const c = makeCluster(mode);
  c.partition();
  console.log(mode, "write to r1:", c.write("r1", 2));
  console.log(mode, "read from r2:", c.read("r2"));
}`,
      expectedOutput: `CP write to r1: error: cannot reach peer, write rejected
CP read from r2: error: cannot confirm latest value
AP write to r1: ok
AP read from r2: 1`,
      explanation: "With only two replicas, the CP system cannot form a majority on either side, so it refuses requests to avoid returning or creating inconsistent data. The AP system answers everything, but the read on r2 returns the stale value 1 because r2 never received the write. Real CP systems with three or more replicas keep serving on the majority side and reject only the minority side.",
    },
    {
      id: "lww-lost-update",
      title: "Last-write-wins silently drops a concurrent update",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Each replica stores { value, ts, node }. Merge keeps the highest timestamp.
function mergeLww(a, b) {
  if (a.ts !== b.ts) return a.ts > b.ts ? a : b;
  return a.node > b.node ? a : b; // deterministic tie-break
}

// During a partition, two users edit the same document title.
const onEurope = { value: "Q3 plan (reviewed by Ana)", ts: 1000, node: "eu" };
// The US server's clock runs ahead, so its write looks "later" even if it was not
const onUs = { value: "Q3 plan v2", ts: 1020, node: "us" };

const merged = mergeLww(onEurope, onUs);
console.log("converged to:", merged.value);
console.log("same result in either order:", mergeLww(onUs, onEurope).value === merged.value);
console.log("lost:", [onEurope, onUs].filter((w) => w !== merged).map((w) => w.value));`,
      expectedOutput: `converged to: Q3 plan v2
same result in either order: true
lost: [ 'Q3 plan (reviewed by Ana)' ]`,
      explanation: "LWW converges (both replicas pick the same winner regardless of merge order), which is why it is popular. But one user's edit simply disappears, and because the timestamps come from unsynchronised clocks, the \"winner\" may not even be the later edit in real time. Use LWW only where losing concurrent updates is acceptable (e.g. a last-seen timestamp), not for user content.",
    },
    {
      id: "pn-counter-crdt",
      title: "A PN-Counter CRDT converges without coordination",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const empty = () => ({ p: {}, n: {} });
const inc = (c, node, k = 1) => ({ ...c, p: { ...c.p, [node]: (c.p[node] ?? 0) + k } });
const dec = (c, node, k = 1) => ({ ...c, n: { ...c.n, [node]: (c.n[node] ?? 0) + k } });
const maxMerge = (a, b) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
};
const merge = (a, b) => ({ p: maxMerge(a.p, b.p), n: maxMerge(a.n, b.n) });
const value = (c) =>
  Object.values(c.p).reduce((s, x) => s + x, 0) - Object.values(c.n).reduce((s, x) => s + x, 0);

// Like counts accepted independently in three regions
let eu = inc(empty(), "eu", 10);       // 10 likes in Europe
let us = inc(empty(), "us", 7);        // 7 likes in the US
us = dec(us, "us", 2);                 // 2 un-likes in the US
let ap = inc(empty(), "ap", 4);

const a = merge(merge(eu, us), ap);
const b = merge(ap, merge(us, eu));    // different order
const c = merge(a, a);                 // duplicate delivery
console.log("values:", value(a), value(b), value(c));
console.log("state:", a);`,
      expectedOutput: `values: 19 19 19
state: { p: { eu: 10, us: 7, ap: 4 }, n: { us: 2 } }`,
      explanation: "Each region only increments its own slots, and merge takes element-wise maxima, which is commutative, associative and idempotent. So replicas converge to the same value whatever the order of merges and even if a merge message is delivered twice. A PN-Counter suits likes or view counts. It cannot enforce invariants such as \"never below zero\" (selling the last seat twice), which still needs coordination.",
    },
    {
      id: "session-token",
      title: "Real-world: read-your-writes with a session version token",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Replicas apply a shared log; each knows the last version it applied.
const log = [];
const replicas = { a: { applied: 0 }, b: { applied: 0 } };
const valueAt = (version) => log.slice(0, version).reduce((acc, e) => ({ ...acc, ...e }), {});

function write(entry) {
  log.push(entry);
  replicas.a.applied = log.length;     // replica a is caught up
  return log.length;                   // version token returned to the client
}

function read(replicaName, key, minVersion) {
  const r = replicas[replicaName];
  if (r.applied < minVersion) return "replica " + replicaName + " behind (" + r.applied + " < " + minVersion + "), retry elsewhere";
  return valueAt(r.applied)[key];
}

const token = write({ bio: "Distributed systems nerd" });
console.log("read from b:", read("b", "bio", token));
console.log("read from a:", read("a", "bio", token));
console.log("anonymous read from b:", read("b", "bio", 0));`,
      expectedOutput: `read from b: replica b behind (0 < 1), retry elsewhere
read from a: Distributed systems nerd
anonymous read from b: undefined`,
      explanation: "The writer receives a version token and sends it with later reads; replicas that have not reached that version refuse (or wait). This gives the writer read-your-writes while other users can still read from any replica. Azure Cosmos DB session tokens, MongoDB causal sessions (`afterClusterTime`) and PostgreSQL LSN-based routing all follow this pattern.",
    },
  ],

  visualization: {
    id: "sd-cap-theorem",
    caption: "Cut the link between replicas, then send writes and reads to each side. Switch between CP and AP modes to see which requests are rejected and which return stale data, and watch how the replicas reconcile when the partition heals.",
  },

  internals: `### How linearizable reads are actually served

A Raft leader cannot simply read its local state: it might have been deposed without knowing. Options:

- **ReadIndex:** record the current commit index, confirm leadership with a heartbeat round to a majority, wait until that index is applied, then answer (etcd's default linearizable read).
- **Lease reads:** after a successful heartbeat round, assume leadership for a lease shorter than the election timeout and answer locally, relying on bounded clock drift.
- **Serializable/stale reads:** answer from any member's local state (etcd \`--consistency=s\`): fast but possibly stale.

### How Spanner achieves external consistency

Spanner assigns commit timestamps from **TrueTime**, which returns an interval \`[earliest, latest]\` with bounded uncertainty (a few milliseconds, kept small with GPS and atomic clocks). A transaction waits until \`latest\` has passed before its commit is visible (*commit wait*), so timestamp order matches real-time order across the globe. The price is that extra wait on every write: the "EC" in PC/EC.

### Why CRDT merges converge

A state-based CRDT's states form a **join-semilattice**: merge computes the least upper bound, which is commutative (order does not matter), associative (grouping does not matter) and idempotent (duplicates do not matter). Any replicas that have received the same set of updates, in any order, any number of times, reach the same state. This is *strong eventual consistency*.

> [!NOTE]
> Choose consistency per operation, not per company. The same product often uses a CP store for payments and inventory, an AP store for carts and feeds, and caches that are eventually consistent by nature.`,

  mistakes: [
    {
      title: "Describing a distributed database as \"CA\"",
      explanation: "Partitions are not optional in a distributed system. A system that claims CA either is not distributed or becomes unavailable (or inconsistent) when a partition happens. Describe behaviour during partitions explicitly.",
    },
    {
      title: "Assuming an eventually consistent read returns your own write",
      explanation: "DynamoDB reads are eventually consistent by default; a read right after a write may return the old item.",
      wrong: { language: "javascript", code: `await ddb.put({ TableName: "Users", Item: user });\nconst { Item } = await ddb.get({ TableName: "Users", Key: { id: user.id } }); // may be stale` },
      right: { language: "javascript", code: `await ddb.put({ TableName: "Users", Item: user });\nconst { Item } = await ddb.get({ TableName: "Users", Key: { id: user.id }, ConsistentRead: true });` },
    },
    {
      title: "Using last-write-wins for user-generated content",
      explanation: "LWW discards concurrent edits silently and depends on clock accuracy. For documents, carts or lists use siblings with merge, or CRDTs (OR-Set, sequence CRDTs).",
    },
    {
      title: "Using a CRDT counter to enforce a limit",
      explanation: "CRDTs converge but cannot prevent two regions from both selling the last item. Invariants like \"stock ≥ 0\" need coordination (a CP store, escrow/reservation per region, or a single owner per item).",
    },
  ],

  bestPractices: [
    "Frame CAP as: during a partition, which operations reject requests (CP) and which serve possibly stale data (AP)?",
    "Use PACELC to discuss normal-operation latency costs of strong consistency, especially across regions.",
    "Choose consistency per operation: strong for money and invariants, session or causal for user-facing flows, eventual for counters and feeds.",
    "Provide read-your-writes for users' own actions with version tokens or leader reads.",
    "Prefer CRDTs or application-level merges over last-write-wins when concurrent edits must be preserved.",
    "Document the consistency guarantees of every API so clients do not assume more than you provide.",
  ],

  interview: [
    {
      question: "Explain the CAP theorem correctly.",
      answer: "In a replicated system, when a network partition separates nodes, a node that cannot communicate with others must choose between answering (availability) and possibly returning stale or conflicting data, or refusing/blocking to preserve linearizable consistency. Because partitions are unavoidable, the meaningful choice is CP or AP behaviour during partitions; without partitions you can have both C and A.",
      level: "intermediate",
    },
    {
      question: "What does PACELC add to CAP?",
      answer: "CAP only describes behaviour during partitions. PACELC adds that, else (normal operation), you trade latency against consistency, because strong consistency requires synchronous coordination with other replicas, often across zones or regions. It explains why systems like Cassandra and DynamoDB default to weaker consistency even when the network is healthy.",
      level: "advanced",
    },
    {
      question: "Which consistency model would you choose for: a bank transfer, a social feed, a user editing their profile?",
      answer: "Bank transfer: strong (linearizable/serializable transactions on a CP store), because invariants like non-negative balances must hold. Social feed: eventual consistency is fine; seconds of staleness are invisible and availability and latency matter more. Profile edit: session guarantees, specifically read-your-writes for the editing user, while other users can tolerate eventual consistency.",
      level: "intermediate",
    },
    {
      question: "What is a CRDT and when would you use one?",
      answer: "A conflict-free replicated data type is a data structure whose merge operation is commutative, associative and idempotent, so replicas that accept updates independently always converge without coordination. Use them for AP features with concurrent updates: counters, sets, collaborative text editing, offline-first apps, active-active multi-region caches. They do not enforce global invariants such as uniqueness or limits.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "pn-counter",
      title: "Implement a PN-Counter CRDT",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement a PN-Counter as plain immutable objects `{ p: {}, n: {} }`:\n\n- `increment(c, node, k = 1)` and `decrement(c, node, k = 1)` return **new** counters (do not mutate `c`).\n- `merge(a, b)` returns a new counter with element-wise maxima for both `p` and `n`.\n- `value(c)` returns sum(p) − sum(n).",
      requirements: ["No mutation of inputs", "Merge is commutative, associative and idempotent", "value = increments minus decrements"],
      input: "value(merge(increment({ p: {}, n: {} }, \"a\", 3), decrement({ p: {}, n: {} }, \"b\")))",
      expectedOutput: "2",
      starter: `function increment(c, node, k = 1) {
  return c;
}
function decrement(c, node, k = 1) {
  return c;
}
function merge(a, b) {
  return a;
}
function value(c) {
  return 0;
}
`,
      hints: [
        "Increment: `({ p: { ...c.p, [node]: (c.p[node] ?? 0) + k }, n: { ...c.n } })`.",
        "Write a helper `maxMap(x, y)` that copies x and takes `Math.max` for every key of y.",
        "`value` sums `Object.values(c.p)` minus the sum of `Object.values(c.n)`.",
      ],
      tests: [
        { description: "increments and decrements from two nodes", call: "value(merge(increment({ p: {}, n: {} }, \"a\", 3), decrement({ p: {}, n: {} }, \"b\")))", expected: 2 },
        { description: "merge is commutative", call: "(() => { const x = increment(increment({ p: {}, n: {} }, \"a\"), \"a\"); const y = decrement(increment({ p: {}, n: {} }, \"b\", 5), \"b\", 2); return [value(merge(x, y)), value(merge(y, x))]; })()", expected: [5, 5] },
        { description: "merge is idempotent (duplicate delivery)", call: "(() => { const x = increment({ p: {}, n: {} }, \"a\", 4); return value(merge(merge(x, x), x)); })()", expected: 4 },
        { description: "inputs are not mutated", call: "(() => { const c = { p: { a: 1 }, n: {} }; increment(c, \"a\"); decrement(c, \"a\"); merge(c, { p: { a: 9 }, n: {} }); return c; })()", expected: { p: { a: 1 }, n: {} } },
        { description: "concurrent updates on one node's old state are not double-counted", call: "(() => { const base = increment({ p: {}, n: {} }, \"a\", 2); const later = increment(base, \"a\", 3); return value(merge(base, later)); })()", expected: 5, hidden: true },
      ],
      solution: `function increment(c, node, k = 1) {
  return { p: { ...c.p, [node]: (c.p[node] ?? 0) + k }, n: { ...c.n } };
}
function decrement(c, node, k = 1) {
  return { p: { ...c.p }, n: { ...c.n, [node]: (c.n[node] ?? 0) + k } };
}
function maxMap(x, y) {
  const out = { ...x };
  for (const [k, v] of Object.entries(y)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}
function merge(a, b) {
  return { p: maxMap(a.p, b.p), n: maxMap(a.n, b.n) };
}
function value(c) {
  const sum = (m) => Object.values(m).reduce((s, x) => s + x, 0);
  return sum(c.p) - sum(c.n);
}`,
      explanation: "Each node's slot only grows, so the maximum of two states is always the more recent one for that node. Max is commutative, associative and idempotent, giving convergence under any delivery order or duplication. Splitting increments and decrements into two grow-only maps is what lets a counter go down without breaking those properties.",
    },
    {
      kind: "code",
      id: "lww-register",
      title: "Last-write-wins register with deterministic ties",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `mergeLww(a, b)` for registers `{ value, ts, node }`. Return the one with the larger `ts`; if `ts` is equal, return the one whose `node` string is larger (lexicographically). Then write `mergeAll(registers)` that folds a non-empty array with `mergeLww` and returns the winner's `value`.",
      requirements: ["Higher timestamp wins", "Ties broken by node id so all replicas agree", "mergeAll returns only the value"],
      input: "mergeAll([{ value: \"x\", ts: 5, node: \"a\" }, { value: \"y\", ts: 5, node: \"b\" }])",
      expectedOutput: "'y'",
      starter: `function mergeLww(a, b) {
  return a;
}
function mergeAll(registers) {
  return registers[0].value;
}
`,
      hints: [
        "Compare `ts` first, then `node` with `>`.",
        "`registers.reduce(mergeLww).value`.",
      ],
      tests: [
        { description: "higher timestamp wins", call: "mergeLww({ value: \"old\", ts: 1, node: \"z\" }, { value: \"new\", ts: 2, node: \"a\" }).value", expected: "new" },
        { description: "tie broken by node id", call: "mergeAll([{ value: \"x\", ts: 5, node: \"a\" }, { value: \"y\", ts: 5, node: \"b\" }])", expected: "y" },
        { description: "order does not matter", call: "(() => { const rs = [{ value: 1, ts: 3, node: \"n2\" }, { value: 2, ts: 7, node: \"n1\" }, { value: 3, ts: 7, node: \"n3\" }]; return [mergeAll(rs), mergeAll([...rs].reverse()), mergeAll([rs[1], rs[2], rs[0]])]; })()", expected: [3, 3, 3] },
      ],
      solution: `function mergeLww(a, b) {
  if (a.ts !== b.ts) return a.ts > b.ts ? a : b;
  return a.node > b.node ? a : b;
}
function mergeAll(registers) {
  return registers.reduce(mergeLww).value;
}`,
      explanation: "Without a deterministic tie-break, two replicas receiving the same two writes in different orders could keep different values forever. Breaking ties by node id makes the merge commutative, so LWW converges. It still discards the losing write, which is the trade-off to remember.",
    },
    {
      kind: "self-check",
      id: "consistency-per-feature",
      title: "Assign consistency levels to an e-commerce platform",
      difficulty: "medium",
      language: "text",
      prompt: "For a multi-region e-commerce platform, choose a consistency model and CAP behaviour (during a partition) for each feature: product catalogue reads, shopping cart, inventory decrement at checkout, payment capture, product review counts, order history shown to the buyer. Justify each choice in one or two sentences.",
      requirements: ["One model per feature", "State CP or AP behaviour during a partition", "Justify with user impact or invariants"],
      hints: [
        "Which features have invariants that must never be violated?",
        "Which features only need the user to see their own changes?",
        "Where would a CRDT or merge be natural?",
      ],
      checklist: [
        "Catalogue: eventual consistency, AP (served from caches/replicas; staleness of minutes is acceptable)",
        "Cart: AP with merge (OR-Set/union of items) so 'add to cart' never fails",
        "Inventory decrement: CP / linearizable (or a single owner per SKU) to prevent overselling",
        "Payment capture: CP with idempotency keys; reject rather than risk double capture",
        "Review counts: eventual, counter CRDT or async aggregation",
        "Order history: read-your-writes for the buyer (session guarantee), eventual for others",
      ],
      solution: `Catalogue: eventual / AP. Reads from caches and regional replicas; a price update taking a minute to propagate is acceptable (charge the price confirmed at checkout).
Cart: AP. Accept adds in any region; on partition heal, merge carts as a union (add-wins OR-Set), as Amazon's Dynamo did.
Inventory: CP. Decrement stock in one home region per SKU with a conditional update (stock >= qty), or reserve per-region quotas (escrow). During a partition, regions that cannot reach the owner stop selling that SKU or use only their pre-allocated quota.
Payment: CP plus idempotency keys; when the payment provider or ledger is unreachable, fail the checkout rather than guess.
Review counts: eventual; PN-counter or periodic aggregation.
Order history: session consistency (read-your-writes) for the buyer via leader reads or version tokens; eventual for support dashboards.`,
      explanation: "The pattern is: invariants (stock, money) get coordination and accept unavailability during partitions; user convenience features (cart, catalogue, counts) stay available and converge later; the user's own actions get session guarantees so the UI never appears to lose them.",
    },
  ],

  quiz: [
    {
      id: "q-cap-framing",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statement best describes the CAP theorem?",
      options: [
        "Every distributed database must pick two of consistency, availability and partition tolerance permanently",
        "During a network partition, a replicated system must choose between linearizable consistency and availability",
        "Strong consistency is impossible in distributed systems",
        "Partition tolerance means the network never partitions",
      ],
      answer: 1,
      explanation: "Partitions are inevitable, so the real choice is what to do when one occurs: refuse some requests (CP) or answer with possibly stale data (AP).",
      optionNotes: ["The \"pick two\" framing is the classic misreading: you cannot opt out of partitions.", null, "Consensus systems provide strong consistency; they sacrifice availability during partitions.", "Partition tolerance means operating correctly despite partitions."],
    },
    {
      id: "q-pacelc",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In PACELC terms, what does a system that waits for cross-region replicas on every write choose in normal operation?",
      options: ["Latency", "Consistency", "Availability", "Partition tolerance"],
      answer: 1,
      explanation: "Else (no partition), it chooses Consistency over Latency: EC. Spanner is a typical PC/EC system.",
    },
    {
      id: "q-ryw",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A user posts a comment, the page reloads and the comment is missing; it appears a few seconds later. Which guarantee was violated?",
      options: ["Linearizability of transactions", "Read-your-writes", "Monotonic writes", "Partition tolerance"],
      answer: 1,
      explanation: "The user did not see their own write. Fix with leader reads for the author, version tokens or sticky sessions to a caught-up replica.",
    },
    {
      id: "q-crdt",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which properties must a state-based CRDT merge function have? (Select all that apply)",
      options: ["Commutative", "Associative", "Idempotent", "Requires synchronised clocks"],
      answers: [0, 1, 2],
      explanation: "These three properties make replicas converge regardless of order, grouping or duplicate delivery. CRDTs need no synchronised clocks.",
    },
    {
      id: "q-lww",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Last-write-wins conflict resolution preserves all concurrent updates.",
      answer: false,
      explanation: "LWW keeps exactly one write and discards the others, and clock skew can even make the earlier write win.",
    },
    {
      id: "q-dynamo-default",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Code writes an item to DynamoDB and immediately reads it with a default `GetItem`, sometimes getting the old item. What is the fix if the read must reflect the write?",
      options: ["Retry the write", "Set `ConsistentRead: true` on the read", "Add a global secondary index", "Increase provisioned capacity"],
      answer: 1,
      explanation: "DynamoDB reads are eventually consistent by default. Strongly consistent reads (on the base table) reflect all prior successful writes.",
    },
  ],

  recap: [
    "CAP: during a partition, a replicated system chooses consistency (reject/block) or availability (serve possibly stale data).",
    "PACELC: without partitions, strong consistency costs latency; with them, it costs availability.",
    "Models from strongest to weakest: linearizable, sequential, causal, session guarantees, eventual.",
    "Linearizability is about single objects in real-time order; serializability is about transactions.",
    "LWW converges but loses data; version vectors keep siblings; CRDTs merge automatically.",
    "Choose consistency per operation: invariants need coordination; convenience features can be AP.",
  ],

  flashcards: [
    { id: "fc-cap", kind: "definition", front: "CAP theorem in one sentence?", back: "When a partition happens, a replicated store must choose between linearizable consistency and availability." },
    { id: "fc-pacelc", kind: "concept", front: "PACELC?", back: "If Partition: Availability or Consistency; Else: Latency or Consistency." },
    { id: "fc-lin-ser", kind: "interview", front: "Linearizability vs serializability?", back: "Linearizability: single-object, real-time order. Serializability: transactions equivalent to some serial order. Both = strict serializability." },
    { id: "fc-gcounter", kind: "syntax", front: "G-Counter merge and value?", back: "Merge: element-wise max per node. Value: sum of all entries." },
    { id: "fc-ca", kind: "mistake", front: "Why is \"our distributed DB is CA\" wrong?", back: "Partitions cannot be ruled out in a distributed system; CA only describes a single node or a system that stops on any partition." },
  ],

  references: [
    { label: "Gilbert & Lynch: Brewer's Conjecture and the Feasibility of CAP (2002)", url: "https://groups.csail.mit.edu/tds/papers/Gilbert/Brewer2.pdf" },
    { label: "Jepsen: Consistency models", url: "https://jepsen.io/consistency" },
    { label: "Amazon DynamoDB: Read consistency", url: "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html" },
    { label: "CRDT.tech: resources on CRDTs", url: "https://crdt.tech/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const distributedSystems: Module = {
  slug: "distributed-systems",
  title: "Distributed Systems, CAP and Consistency",
  level: "advanced",
  introduction: `Once a system spans more than one machine, networks drop messages, clocks disagree and nodes fail independently. This module explains partial failure, why timeouts are ambiguous, how logical clocks order events, how consensus and fencing prevent split brain, and how to reason about CAP, PACELC, consistency models and conflict resolution when choosing or designing a replicated store.`,
  objectives: [
    "Reason about partial failure, timeouts and safe retries",
    "Use Lamport and vector clocks to order events and detect concurrency",
    "Explain leader election, majorities and fencing tokens",
    "Apply CAP and PACELC correctly and pick a consistency model per operation",
    "Resolve conflicts with LWW, version vectors and CRDTs",
  ],
  lessons: [distributedFundamentals, capConsistency],
  quiz: [
    {
      id: "m5-partition",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A 3-node etcd cluster loses the network link to one node. What happens to writes?",
      options: ["All writes fail", "The 2-node majority side keeps accepting writes; the isolated node rejects them", "Both sides accept writes and merge later", "The isolated node becomes a second leader"],
      answer: 1,
      explanation: "etcd is CP via Raft: the side with a majority (2 of 3) can elect or keep a leader and commit; the minority node cannot.",
    },
    {
      id: "m5-clock",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Wall-clock timestamps from different servers are a reliable way to order events across those servers.",
      answer: false,
      explanation: "Clock skew and NTP adjustments make cross-machine timestamps unreliable. Use a sequencer, logical clocks or bounded-uncertainty clocks like TrueTime.",
    },
    {
      id: "m5-idempotent",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A client retries a \"transfer $100\" request after a timeout. What prevents a double transfer?",
      options: ["A shorter timeout", "An idempotency key the server deduplicates", "Using UDP", "Vector clocks"],
      answer: 1,
      explanation: "The first attempt may have succeeded. An idempotency key lets the server recognise the retry and return the original result.",
    },
    {
      id: "m5-models",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements are true? (Select all that apply)",
      options: ["Causal consistency is weaker than linearizability", "Eventual consistency guarantees read-your-writes", "Read-your-writes is a session guarantee", "CRDTs provide strong eventual consistency"],
      answers: [0, 2, 3],
      explanation: "Eventual consistency only promises convergence once writes stop; read-your-writes must be added explicitly.",
    },
    {
      id: "m5-fencing",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "The monotonically increasing number issued with each lock grant, checked by storage to reject stale lock holders, is called a ____ token.",
      accepted: ["fencing", "fencing token"],
      explanation: "Fencing tokens let the protected resource enforce lock ordering even if a client pauses past its lease.",
    },
  ],
  assignment: {
    title: "Consistency design for a collaborative to-do app",
    brief: "Design the replication and consistency approach for a to-do list app used offline on phones and online across two regions, where several family members edit shared lists.",
    requirements: [
      "Classify each operation (add item, complete item, rename list, delete list, share list) as needing coordination or tolerating eventual consistency",
      "Choose a conflict-resolution strategy per data type (e.g. OR-Set for items, LWW for titles) and justify it",
      "Describe what the app does during a partition between regions and while a phone is offline",
      "Implement, in JavaScript, a merge function for the list state and show that merge order does not change the result",
    ],
    acceptanceCriteria: [
      "The merge function is commutative, associative and idempotent, demonstrated with at least three merge orders",
      "Concurrent add and complete of the same item has a documented, deterministic outcome",
      "Sharing a list (permission change) is handled with stronger consistency than item edits, with justification",
      "The design names at least two failure modes and how users experience them",
    ],
    stretchGoals: ["Add vector clocks to detect and display concurrent renames to the user instead of silently using LWW"],
  },
  summary: [
    "Distributed systems face partial failure; timeouts are ambiguous, so retries must be idempotent.",
    "Logical clocks order events without trusting wall clocks; vector clocks detect concurrency.",
    "Consensus uses overlapping majorities; fencing tokens stop stale leaders and lock holders.",
    "CAP is a choice during partitions; PACELC adds the everyday latency cost of consistency.",
    "Pick consistency per operation and resolve conflicts with merges or CRDTs rather than silent LWW where data matters.",
  ],
};

export default distributedSystems;
