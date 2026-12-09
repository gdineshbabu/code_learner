import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "queues-and-deques",
  title: "Queues and Deques: FIFO, Ring Buffers and Monotonic Deques",
  level: "intermediate",
  minutes: 50,
  summary: "Implement first-in-first-out queues and double-ended queues with ring buffers for O(1) operations, and use a monotonic deque for sliding-window maximums.",
  objectives: [
    "Explain FIFO order and why Array.prototype.shift makes a slow queue",
    "Implement a fixed-capacity ring-buffer queue with modular indices",
    "Implement a growable deque with O(1) operations at both ends",
    "Solve sliding-window maximum in O(n) with a monotonic deque",
  ],
  keyConcepts: ["FIFO", "enqueue / dequeue", "Ring buffer (circular buffer)", "Head and tail indices", "Deque", "Monotonic deque", "Backpressure"],

  what: `A **queue** is a collection where items leave in the **same order they arrived**: First In, First Out (**FIFO**), like a line at a checkout. Its operations are **enqueue** (add at the back) and **dequeue** (remove from the front), both ideally O(1).

A **deque** ("deck", double-ended queue) generalises both stacks and queues: you can add and remove at **both** ends in O(1).

A **ring buffer** (circular buffer) is the classic way to implement both: a fixed array plus a \`head\` index and a count, where indices wrap around to the start using the modulo operator.`,

  why: `Queues are how systems handle work fairly and in order:

- **Breadth-first search** explores a graph level by level using a queue.
- **Task and message queues** (job workers, RabbitMQ, SQS, Kafka partitions) process requests in arrival order.
- The JavaScript **event loop** itself pulls callbacks from task and microtask queues.
- **Buffers** between producers and consumers: network sockets, audio streams, log shippers, and rate limiters all use ring buffers with fixed memory.

Deques power sliding-window algorithms, work-stealing schedulers and undo histories with a size limit.`,

  how: `**Why not just use an array?** \`push\` + \`shift\` gives FIFO order, but \`shift\` moves every remaining element left: O(n) per dequeue, O(n²) for a BFS over n nodes.

**Ring buffer:** allocate \`capacity\` slots. Keep \`head\` (index of the front) and \`size\`.

- Front element: \`buffer[head]\`.
- Back slot for the next enqueue: \`(head + size) % capacity\`.
- Dequeue: read \`buffer[head]\`, then \`head = (head + 1) % capacity\`, \`size--\`.
- Deque push-front: \`head = (head - 1 + capacity) % capacity\`, then write.

Nothing ever moves; indices chase each other around the circle. When a growable deque fills up, copy elements **in logical order** into a buffer twice as large and reset \`head\` to 0, which keeps every operation O(1) amortized.`,

  subtopics: [
    {
      title: "Queue options in JavaScript",
      body: `| Approach | enqueue | dequeue | Notes |
|---|---|---|---|
| \`push\` + \`shift\` | O(1) | O(n) | fine for small queues only |
| array + head index | O(1) | O(1) | memory grows until you compact or reset |
| linked list | O(1) | O(1) | allocation per item, poor locality |
| ring buffer | O(1) | O(1) | fixed or geometric memory, cache-friendly |

For BFS inside one function, "array + head index" is the simplest correct choice: \`for (let head = 0; head < queue.length; head++)\`.`,
      code: {
        language: "javascript",
        code: `const queue = [start];
for (let head = 0; head < queue.length; head++) {
  const node = queue[head];          // O(1) "dequeue"
  for (const next of graph[node]) queue.push(next);
}`,
      },
    },
    {
      title: "Modular arithmetic in ring buffers",
      body: `\`(i + 1) % capacity\` wraps forward. Wrapping backward needs care because JavaScript's \`%\` keeps the sign: \`-1 % 8\` is \`-1\`. Use \`(i - 1 + capacity) % capacity\`. With a power-of-two capacity, \`i & (capacity - 1)\` is a fast equivalent used by high-performance queues (e.g. the LMAX Disruptor).

Tracking \`size\` separately avoids the classic ambiguity where \`head === tail\` could mean either empty or full.`,
    },
    {
      title: "Bounded queues and backpressure",
      body: `A fixed-capacity queue must decide what to do when full: **reject** the new item (return false, HTTP 429/503), **block** the producer until space frees up, or **overwrite** the oldest item (useful for logs and metrics: "keep the last 1,000 events"). Choosing explicitly is called handling **backpressure**; unbounded queues just move the failure to an out-of-memory crash.`,
    },
    {
      title: "Monotonic deque",
      body: `For "maximum of every window of size k", keep a deque of **indices** whose values are **decreasing** from front to back. When a new value arrives, pop smaller values from the back (they can never be a future maximum while a larger, newer value exists). Pop the front when it slides out of the window. The front is always the current maximum. Each index enters and leaves once: O(n) total.`,
    },
  ],

  syntax: {
    body: "A fixed-capacity ring buffer skeleton.",
    code: {
      language: "javascript",
      code: `class RingBuffer {
  constructor(capacity) {
    this.buf = new Array(capacity);
    this.head = 0;   // index of the front item
    this.size = 0;
  }
  get capacity() { return this.buf.length; }
  enqueue(x) {
    if (this.size === this.capacity) return false;          // full
    this.buf[(this.head + this.size) % this.capacity] = x;
    this.size++;
    return true;
  }
  dequeue() {
    if (this.size === 0) return undefined;                  // empty
    const x = this.buf[this.head];
    this.buf[this.head] = undefined;
    this.head = (this.head + 1) % this.capacity;
    this.size--;
    return x;
  }
}`,
    },
  },

  examples: [
    {
      id: "shift-cost",
      title: "Why shift() is a slow dequeue",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function countMovesWithShift(n) {
  const queue = Array.from({ length: n }, (_, i) => i);
  let moves = 0;
  while (queue.length) {
    moves += queue.length - 1; // shift moves every remaining element left
    queue.shift();
  }
  return moves;
}

function countMovesWithHead(n) {
  const queue = Array.from({ length: n }, (_, i) => i);
  let head = 0;
  while (head < queue.length) head++; // O(1) per dequeue, nothing moves
  return 0;
}

for (const n of [10, 1000]) {
  console.log(n, countMovesWithShift(n), countMovesWithHead(n));
}`,
      expectedOutput: `10 45 0
1000 499500 0`,
      explanation: "Conceptually, each `shift` relocates the remaining n − 1 elements, so draining a queue costs n(n − 1)/2 moves: quadratic. (V8 can sometimes avoid the copy with left-trimming, but you cannot rely on it for all arrays.) A moving head index does no copying at all.",
    },
    {
      id: "ring-wrap",
      title: "Indices wrapping around a ring buffer",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const cap = 4;
const buf = new Array(cap).fill("_");
let head = 0;
let size = 0;

function enqueue(x) {
  buf[(head + size) % cap] = x;
  size++;
}
function dequeue() {
  const x = buf[head];
  buf[head] = "_";
  head = (head + 1) % cap;
  size--;
  return x;
}

enqueue("a"); enqueue("b"); enqueue("c");
dequeue(); dequeue();
enqueue("d"); enqueue("e"); // "e" wraps to index 0
console.log(buf.join(" "), "head=" + head, "size=" + size);
console.log(dequeue(), dequeue(), dequeue());`,
      expectedOutput: `e _ c d head=2 size=3
c d e`,
      explanation: "After two dequeues the head is at index 2. Enqueuing 'e' computes (2 + 2) % 4 = 0, reusing a freed slot. The physical layout is e _ c d, but the logical FIFO order is c, d, e, which is what dequeue returns.",
    },
    {
      id: "bfs-levels",
      title: "Queue-driven BFS: shortest hops in a network",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const graph = {
  gateway: ["auth", "catalog"],
  auth: ["users"],
  catalog: ["search", "pricing"],
  search: ["users"],
  pricing: [],
  users: [],
};

function hops(start) {
  const dist = { [start]: 0 };
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const node = queue[head];
    for (const next of graph[node]) {
      if (!(next in dist)) {
        dist[next] = dist[node] + 1;
        queue.push(next);
      }
    }
  }
  return dist;
}

console.log(hops("gateway"));`,
      expectedOutput: "{ gateway: 0, auth: 1, catalog: 1, users: 2, search: 2, pricing: 2 }",
      explanation: "FIFO order guarantees nodes are processed in order of distance, so the first time a node is discovered is via a shortest path. 'users' is reached in 2 hops through 'auth' before the longer route through 'search' is explored. BFS is covered in depth in the Graphs module.",
    },
    {
      id: "recent-logs",
      title: "Real-world: keep the last N log lines (overwrite when full)",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `class LastN {
  constructor(n) {
    this.buf = new Array(n);
    this.next = 0;   // where the next write goes
    this.count = 0;
  }
  add(line) {
    this.buf[this.next] = line;                  // overwrite the oldest when full
    this.next = (this.next + 1) % this.buf.length;
    this.count = Math.min(this.count + 1, this.buf.length);
  }
  lines() {
    const n = this.buf.length;
    const start = (this.next - this.count + n) % n;
    return Array.from({ length: this.count }, (_, i) => this.buf[(start + i) % n]);
  }
}

const log = new LastN(3);
["boot", "listen :8080", "GET /", "GET /api", "500 /api"].forEach((l) => log.add(l));
console.log(log.lines());`,
      expectedOutput: "[ 'GET /', 'GET /api', '500 /api' ]",
      explanation: "An overwriting ring buffer keeps memory fixed no matter how many lines arrive: the newest entry replaces the oldest. This is how crash reporters attach 'the last N log lines' and how metrics agents keep recent samples.",
    },
  ],

  visualization: {
    id: "dsa-stack-queue",
    caption: "Switch to queue mode and enqueue/dequeue items. Watch head and tail move around the circular buffer instead of elements shifting.",
  },

  internals: `### Real-world queue implementations

- **Node.js** internally uses a ring-buffer based \`FixedQueue\` (a linked list of fixed-size circular buffers) for \`process.nextTick\` callbacks, precisely to avoid \`shift()\`.
- **libuv** keeps handles and requests in intrusive doubly linked queues.
- Java's \`ArrayDeque\`, Python's \`collections.deque\` (a doubly linked list of 64-slot blocks) and Rust's \`VecDeque\` are ring-buffer-like deques.
- Lock-free single-producer/single-consumer ring buffers (power-of-two capacity, separate read and write counters) move audio samples and network packets between threads with no allocation.

### Growing a ring buffer

When full, allocate 2× capacity and copy elements from \`head\` onward in logical order (\`buf[(head + i) % cap]\` for i in 0..size-1) into indices 0..size-1 of the new buffer, then set \`head = 0\`. Copying the raw array would leave the wrapped part in the wrong place. Doubling makes the copy cost O(1) amortized per operation.

### Memory release

Clear dequeued slots (\`buf[i] = undefined\`) so that the garbage collector can reclaim large objects; otherwise the buffer keeps them alive until overwritten, a subtle memory leak in long-lived queues.`,

  mistakes: [
    {
      title: "Using shift() in a hot loop",
      explanation: "BFS over a large graph with `queue.shift()` can be O(n²). Use a head index or a real queue class.",
      wrong: { language: "javascript", code: `while (queue.length) {\n  const node = queue.shift(); // O(n)\n}` },
      right: { language: "javascript", code: `for (let head = 0; head < queue.length; head++) {\n  const node = queue[head]; // O(1)\n}` },
    },
    {
      title: "Negative modulo when moving backwards",
      explanation: "`(head - 1) % cap` is `-1` when head is 0, and `buf[-1]` silently creates a property instead of an element. Add the capacity before taking the modulo.",
      wrong: { language: "javascript", code: `this.head = (this.head - 1) % this.capacity;` },
      right: { language: "javascript", code: `this.head = (this.head - 1 + this.capacity) % this.capacity;` },
    },
    {
      title: "Copying a wrapped buffer verbatim when growing",
      explanation: "If the data wraps (head near the end), copying `buf` as-is into a bigger array leaves a gap in the middle of the logical sequence. Copy in logical order and reset head to 0.",
    },
  ],

  bestPractices: [
    "Never use `shift()` for queues that can grow large; use a head index, ring buffer or a deque class.",
    "Track `size` explicitly to distinguish empty from full.",
    "Decide the overflow policy (reject, block, overwrite, grow) of every bounded queue deliberately.",
    "Clear vacated slots so the queue does not retain garbage.",
    "For sliding-window extremes, store indices in a monotonic deque.",
  ],

  interview: [
    {
      question: "How would you implement a queue with O(1) enqueue and dequeue in JavaScript?",
      answer: "Use a ring buffer (array + head index + size, wrapping with modulo, doubling when full), a linked list with head and tail pointers, or an array with a moving head index that is periodically compacted. Avoid push + shift, because shift is O(n).",
      level: "beginner",
    },
    {
      question: "How do you implement a queue using two stacks, and what is the complexity?",
      answer: "Push onto an 'in' stack. To dequeue, if the 'out' stack is empty, pop everything from 'in' and push it onto 'out' (reversing the order), then pop from 'out'. Each element moves at most twice, so both operations are O(1) amortized.",
      level: "intermediate",
    },
    {
      question: "Find the maximum of every window of size k in O(n).",
      answer: "Keep a deque of indices with decreasing values. For each i: pop the front if it is outside the window (index ≤ i − k); pop from the back while the back's value ≤ nums[i]; push i; once i ≥ k − 1, the front is the window maximum. Each index enters and leaves once: O(n) time, O(k) space.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "qd-ring-queue",
      title: "Fixed-capacity ring buffer queue",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`class RingBufferQueue\` with a **fixed** capacity backed by \`new Array(capacity)\`. Do not use \`shift\`, \`unshift\` or \`splice\`.

- \`enqueue(x)\` → \`true\`, or \`false\` if the queue is full (reject policy).
- \`dequeue()\` → front item, or \`undefined\` if empty.
- \`peek()\` → front item without removing it, or \`undefined\`.
- \`size\` and \`capacity\` properties, \`isFull()\`, \`isEmpty()\`.
- \`toArray()\` → items from front to back.

**Example:** capacity 2: enqueue(1), enqueue(2), enqueue(3) → the third returns \`false\`.`,
      requirements: ["O(1) enqueue and dequeue", "Indices wrap around with modulo", "Reject when full; undefined when empty"],
      input: "const q = new RingBufferQueue(2); [q.enqueue(1), q.enqueue(2), q.enqueue(3)]",
      expectedOutput: "[true, true, false]",
      starter: `class RingBufferQueue {
  constructor(capacity) {
    this.capacity = capacity;
    this.buffer = new Array(capacity);
    this.head = 0;
    this.size = 0;
  }
  enqueue(x) {
    return false;
  }
  dequeue() {}
  peek() {}
  isFull() {
    return this.size === this.capacity;
  }
  isEmpty() {
    return this.size === 0;
  }
  toArray() {
    return [];
  }
}
`,
      hints: [
        "The next free slot is `(head + size) % capacity`.",
        "Dequeue reads `buffer[head]`, clears it, then advances `head = (head + 1) % capacity` and decrements size.",
        "`toArray` builds `Array.from({ length: size }, (_, i) => buffer[(head + i) % capacity])`.",
      ],
      tests: [
        { description: "reject when full", call: "(() => { const q = new RingBufferQueue(2); return [q.enqueue(1), q.enqueue(2), q.enqueue(3), q.isFull()]; })()", expected: [true, true, false, true] },
        { description: "FIFO order", call: "(() => { const q = new RingBufferQueue(3); q.enqueue('a'); q.enqueue('b'); return [q.peek(), q.dequeue(), q.dequeue(), q.dequeue() === undefined, q.isEmpty()]; })()", expected: ["a", "a", "b", true, true] },
        { description: "wraps around and keeps order", call: "(() => { const q = new RingBufferQueue(3); q.enqueue(1); q.enqueue(2); q.enqueue(3); q.dequeue(); q.dequeue(); q.enqueue(4); q.enqueue(5); return [q.toArray(), q.size, q.buffer.length]; })()", expected: [[3, 4, 5], 3, 3] },
        { description: "many cycles through a small buffer", call: "(() => { const q = new RingBufferQueue(4); let sum = 0; for (let i = 0; i < 100000; i++) { q.enqueue(i); if (q.size === 4) sum += q.dequeue(); } return [sum, q.toArray()]; })()", expected: [4999650006, [99997, 99998, 99999]], hidden: true },
        { description: "peek on empty and does not use shift", call: "(() => { const q = new RingBufferQueue(1); return [q.peek() === undefined, /shift|splice/.test(RingBufferQueue.toString())]; })()", expected: [true, false], hidden: true },
      ],
      solution: `class RingBufferQueue {
  constructor(capacity) {
    this.capacity = capacity;
    this.buffer = new Array(capacity);
    this.head = 0;
    this.size = 0;
  }
  enqueue(x) {
    if (this.size === this.capacity) return false;
    this.buffer[(this.head + this.size) % this.capacity] = x;
    this.size++;
    return true;
  }
  dequeue() {
    if (this.size === 0) return undefined;
    const x = this.buffer[this.head];
    this.buffer[this.head] = undefined; // release the reference
    this.head = (this.head + 1) % this.capacity;
    this.size--;
    return x;
  }
  peek() {
    return this.size === 0 ? undefined : this.buffer[this.head];
  }
  isFull() {
    return this.size === this.capacity;
  }
  isEmpty() {
    return this.size === 0;
  }
  toArray() {
    return Array.from({ length: this.size }, (_, i) => this.buffer[(this.head + i) % this.capacity]);
  }
}`,
      explanation: "`head` marks the front and `(head + size) % capacity` the back, so no element ever moves. Tracking `size` distinguishes full from empty. **Time:** O(1) for enqueue, dequeue and peek; O(size) for toArray. **Space:** O(capacity), fixed. In the long test, values 0..99,996 are dequeued (sum 4,999,650,006) and the last three remain.",
    },
    {
      kind: "code",
      id: "qd-deque",
      title: "Growable deque on a ring buffer",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`class Deque\` backed by a ring buffer that **doubles** its capacity when full (start at capacity 4). Do not use \`shift\`, \`unshift\` or \`splice\`.

- \`pushBack(x)\`, \`pushFront(x)\`
- \`popBack()\`, \`popFront()\` → value or \`undefined\` when empty
- \`peekFront()\`, \`peekBack()\` → value or \`undefined\`
- \`size\`, \`capacity\` (the buffer length), \`toArray()\` (front to back)
- \`get(i)\` → the i-th element from the front in O(1), or \`undefined\` if out of range

When growing, copy elements **in logical order** to the new buffer and reset \`head\` to 0.`,
      requirements: ["O(1) amortized operations at both ends", "Double capacity when full, preserving order", "Correct backwards wrap for pushFront"],
      input: "const d = new Deque(); d.pushBack(2); d.pushFront(1); d.pushBack(3); d.toArray()",
      expectedOutput: "[1, 2, 3]",
      starter: `class Deque {
  constructor() {
    this.buffer = new Array(4);
    this.head = 0;
    this.size = 0;
  }
  get capacity() {
    return this.buffer.length;
  }
  pushBack(x) {}
  pushFront(x) {}
  popBack() {}
  popFront() {}
  peekFront() {}
  peekBack() {}
  get(i) {}
  toArray() {
    return [];
  }
}
`,
      hints: [
        "Physical index of logical position i is `(head + i) % capacity`. The back element is logical position `size - 1`.",
        "pushFront moves head backwards: `head = (head - 1 + capacity) % capacity`, then writes there.",
        "Before any push, if `size === capacity`, create a buffer of double length, copy `get(0..size-1)` into indices 0..size-1, and set head to 0.",
      ],
      tests: [
        { description: "push at both ends", call: "(() => { const d = new Deque(); d.pushBack(2); d.pushFront(1); d.pushBack(3); d.pushFront(0); return [d.toArray(), d.size, d.capacity]; })()", expected: [[0, 1, 2, 3], 4, 4] },
        { description: "pop from both ends", call: "(() => { const d = new Deque(); [1, 2, 3].forEach((x) => d.pushBack(x)); return [d.popFront(), d.popBack(), d.peekFront(), d.peekBack(), d.size]; })()", expected: [1, 3, 2, 2, 1] },
        { description: "grows while wrapped, keeping order", call: "(() => { const d = new Deque(); d.pushBack('c'); d.pushBack('d'); d.pushFront('b'); d.pushFront('a'); d.pushBack('e'); return [d.toArray(), d.capacity, d.get(0), d.get(4), d.get(5) === undefined]; })()", expected: [["a", "b", "c", "d", "e"], 8, "a", "e", true] },
        { description: "empty behaviour", call: "(() => { const d = new Deque(); return [d.popFront(), d.popBack(), d.peekFront(), d.peekBack()].every((x) => x === undefined); })()", expected: true, hidden: true },
        { description: "used as a stack and a queue at scale", call: "(() => { const d = new Deque(); for (let i = 0; i < 50000; i++) { d.pushFront(-i); d.pushBack(i); } let s = 0; for (let i = 0; i < 25000; i++) s += d.popFront() + d.popBack(); return [d.size, s, d.peekFront(), d.peekBack(), d.capacity]; })()", expected: [50000, 0, -24999, 24999, 131072], hidden: true },
        { description: "does not use shift/unshift/splice", call: "/shift|splice/.test(Deque.toString())", expected: false, hidden: true },
      ],
      solution: `class Deque {
  constructor() {
    this.buffer = new Array(4);
    this.head = 0;
    this.size = 0;
  }
  get capacity() {
    return this.buffer.length;
  }
  index(i) {
    return (this.head + i) % this.buffer.length;
  }
  grow() {
    const next = new Array(this.buffer.length * 2);
    for (let i = 0; i < this.size; i++) next[i] = this.buffer[this.index(i)];
    this.buffer = next;
    this.head = 0;
  }
  pushBack(x) {
    if (this.size === this.buffer.length) this.grow();
    this.buffer[this.index(this.size)] = x;
    this.size++;
  }
  pushFront(x) {
    if (this.size === this.buffer.length) this.grow();
    this.head = (this.head - 1 + this.buffer.length) % this.buffer.length;
    this.buffer[this.head] = x;
    this.size++;
  }
  popFront() {
    if (this.size === 0) return undefined;
    const x = this.buffer[this.head];
    this.buffer[this.head] = undefined;
    this.head = (this.head + 1) % this.buffer.length;
    this.size--;
    return x;
  }
  popBack() {
    if (this.size === 0) return undefined;
    const i = this.index(this.size - 1);
    const x = this.buffer[i];
    this.buffer[i] = undefined;
    this.size--;
    return x;
  }
  peekFront() {
    return this.size === 0 ? undefined : this.buffer[this.head];
  }
  peekBack() {
    return this.size === 0 ? undefined : this.buffer[this.index(this.size - 1)];
  }
  get(i) {
    if (i < 0 || i >= this.size) return undefined;
    return this.buffer[this.index(i)];
  }
  toArray() {
    return Array.from({ length: this.size }, (_, i) => this.buffer[this.index(i)]);
  }
}`,
      explanation: "All positions are computed from `head` with modular arithmetic, so both ends are O(1). Growth copies in logical order (unwrapping the ring) and resets `head`, preserving order even when the data wrapped. Doubling makes growth O(1) amortized. **Time:** O(1) amortized for pushes, O(1) for pops, peeks and `get`. **Space:** O(n), at most 2× the elements. In the scale test, 100,000 pushes need capacity 131,072 (the first power of two ≥ 100,000, starting from 4).",
    },
    {
      kind: "code",
      id: "qd-sliding-max",
      title: "Sliding window maximum",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`maxSlidingWindow(nums, k)\` that returns the maximum of every contiguous window of size \`k\` as the window slides from left to right.

**Constraints**
- 1 ≤ k ≤ nums.length ≤ 10⁵; values may be negative.
- O(n · k) is too slow for hidden tests: use a **monotonic deque of indices**.

**Example:** \`maxSlidingWindow([1, 3, -1, -3, 5, 3, 6, 7], 3)\` → \`[3, 3, 5, 5, 6, 7]\`.`,
      requirements: ["Return n − k + 1 maxima", "O(n) time", "Handle k = 1 and k = n"],
      input: "maxSlidingWindow([1, 3, -1, -3, 5, 3, 6, 7], 3)",
      expectedOutput: "[3, 3, 5, 5, 6, 7]",
      starter: `function maxSlidingWindow(nums, k) {
  const result = [];
  return result;
}
`,
      hints: [
        "If a newer element is larger than an older one, the older one can never again be a window maximum. Throw it away.",
        "Keep indices in a deque with decreasing values. Before pushing i, pop from the back while `nums[back] <= nums[i]`.",
        "Pop from the front when its index is `<= i - k`. Once `i >= k - 1`, record `nums[front]`. An array plus a moving `front` index works as the deque here.",
      ],
      tests: [
        { description: "example", call: "maxSlidingWindow([1, 3, -1, -3, 5, 3, 6, 7], 3)", expected: [3, 3, 5, 5, 6, 7] },
        { description: "k = 1 returns the array", call: "maxSlidingWindow([4, -2, 7], 1)", expected: [4, -2, 7] },
        { description: "k = n", call: "maxSlidingWindow([2, 9, 4], 3)", expected: [9] },
        { description: "decreasing values", call: "maxSlidingWindow([9, 8, 7, 6, 5], 2)", expected: [9, 8, 7, 6], hidden: true },
        { description: "duplicates", call: "maxSlidingWindow([5, 5, 5, 1, 5], 2)", expected: [5, 5, 5, 5], hidden: true },
        { description: "100,000 elements, k = 50,000", call: "(() => { const r = maxSlidingWindow(Array.from({ length: 100000 }, (_, i) => (i * 37) % 1000), 50000); return [r.length, r[0], r[r.length - 1]]; })()", expected: [50001, 999, 999], hidden: true },
      ],
      solution: `function maxSlidingWindow(nums, k) {
  const result = [];
  const deque = []; // indices, values decreasing from front to back
  let front = 0;    // deque[front..] is the live part
  for (let i = 0; i < nums.length; i++) {
    if (front < deque.length && deque[front] <= i - k) front++; // left the window
    while (deque.length > front && nums[deque.at(-1)] <= nums[i]) deque.pop();
    deque.push(i);
    if (i >= k - 1) result.push(nums[deque[front]]);
  }
  return result;
}`,
      explanation: "The deque holds candidate indices in decreasing value order, so the front is the window maximum. Smaller values behind a newer larger value are dropped forever; the front is dropped when it leaves the window. Each index is pushed and removed at most once. **Time:** O(n). **Space:** O(k) live entries (this version keeps a growing array with a front index, O(n) worst case; a ring-buffer deque bounds it at O(k)).",
    },
  ],

  quiz: [
    {
      id: "qd-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which order does a queue return items in?",
      options: ["Last in, first out", "First in, first out", "Smallest first", "Random"],
      answer: 1,
      explanation: "Queues are FIFO. LIFO is a stack; smallest-first is a priority queue.",
    },
    {
      id: "qd-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A ring buffer has capacity 5, `head = 3` and `size = 4`. At which index will the next enqueue write?",
      options: ["0", "2", "7", "4"],
      answer: 1,
      explanation: "(head + size) % capacity = (3 + 4) % 5 = 2.",
    },
    {
      id: "qd-q3",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`pushFront` in a ring-buffer deque sets `head = (head - 1) % capacity`. What goes wrong when head is 0?",
      options: ["Nothing", "head becomes -1, so the value is written to a non-index property", "head becomes capacity", "The deque grows"],
      answer: 1,
      explanation: "In JavaScript, `-1 % n` is `-1`. Writing `buf[-1]` creates a string-keyed property, not an element. Use `(head - 1 + capacity) % capacity`.",
    },
    {
      id: "qd-q4",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A bounded in-memory job queue is full. Which overflow policies are legitimate design choices? (Select all that apply)",
      options: ["Reject the new job and signal the caller (e.g. HTTP 429/503)", "Block the producer until space frees up", "Overwrite the oldest job for lossy telemetry data", "Silently grow without limit"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "That is an unbounded queue; it just postpones the failure to an out-of-memory crash."],
      explanation: "Backpressure must be handled explicitly; the right choice depends on whether data can be dropped and whether producers can wait.",
    },
  ],

  recap: [
    "Queues are FIFO; deques allow O(1) operations at both ends.",
    "`shift()` is O(n): use a head index, ring buffer or linked list for real queues.",
    "Ring buffers wrap indices with modulo and track size to tell full from empty.",
    "Growable deques double and copy in logical order, giving O(1) amortized pushes.",
    "Monotonic deques give sliding-window maxima/minima in O(n).",
  ],

  flashcards: [
    { id: "qd-fc1", kind: "definition", front: "Ring buffer", back: "A fixed array with head index and size where indices wrap with modulo, giving O(1) queue operations without moving elements." },
    { id: "qd-fc2", kind: "syntax", front: "Move a ring index backwards safely", back: "`(i - 1 + capacity) % capacity`" },
    { id: "qd-fc3", kind: "interview", front: "Queue from two stacks: complexity?", back: "O(1) amortized per operation: each element is pushed and popped at most twice." },
    { id: "qd-fc4", kind: "concept", front: "Why can a smaller, older element be discarded in a sliding max deque?", back: "A newer, larger element stays in every future window the older one could be in, so the older one can never be the maximum again." },
  ],

  references: [
    { label: "Algorithms, 4th ed.: Bags, Queues and Stacks", url: "https://algs4.cs.princeton.edu/13stacks/" },
    { label: "cp-algorithms: Minimum stack / Minimum queue", url: "https://cp-algorithms.com/data_structures/stack_queue_modification.html" },
    { label: "Node.js source: internal/fixed_queue.js", url: "https://github.com/nodejs/node/blob/main/lib/internal/fixed_queue.js" },
  ],
};

export default lesson;
