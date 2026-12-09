import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "heaps-and-priority-queues",
  title: "Heaps and Priority Queues: Binary Heaps, Heapify, Top-K and Two-Heap Patterns",
  level: "intermediate",
  minutes: 50,
  summary: "Store a complete binary tree in an array, keep the smallest (or largest) item at the root in O(log n) per update, and use it for top-K, k-way merge, running medians and scheduling.",
  objectives: [
    "Explain the heap property and the array layout of a complete binary tree",
    "Implement sift-up and sift-down to push and pop in O(log n)",
    "Build a heap from an array in O(n) with bottom-up heapify and use it for heap sort",
    "Write a comparator-based priority queue, since JavaScript has none built in",
    "Apply heaps to top-K, k-way merge, running median and scheduling problems",
  ],
  keyConcepts: ["Heap property", "Complete binary tree", "Parent/child index math", "Sift up / sift down", "Bottom-up heapify O(n)", "Heap sort", "Priority queue comparator", "Size-k heap", "Two heaps"],

  what: `A **binary heap** is a complete binary tree (every level full except possibly the last, which fills left to right) that satisfies the **heap property**:

- **Min-heap:** every parent is ≤ its children, so the minimum is at the root.
- **Max-heap:** every parent is ≥ its children, so the maximum is at the root.

Unlike a binary search tree, siblings are not ordered relative to each other; the heap only guarantees that the root is the extreme. That weaker promise is exactly what a **priority queue** needs: "give me the most urgent item next", with insert and remove both in **O(log n)** and peek in **O(1)**.`,

  why: `Many real systems repeatedly need "the next most important thing" while new items keep arriving: an OS scheduler picking the highest-priority runnable task, a job queue running the earliest deadline first, a timer wheel firing the next expiring timeout, Dijkstra's shortest-path algorithm expanding the closest unvisited node, a log aggregator merging sorted streams, or a dashboard tracking the top 10 endpoints by latency.

Re-sorting after every insert costs O(n log n) per update, and a sorted array costs O(n) per insert. A heap does both in O(log n), using a plain array and no pointers. JavaScript has **no built-in priority queue**, so writing one correctly is a standard interview and production skill.`,

  how: `Because the tree is complete, it is stored in an array with no gaps. For the node at index \`i\` (0-based):

- parent: \`(i - 1) >> 1\` (that is, \`Math.floor((i - 1) / 2)\`)
- left child: \`2 * i + 1\`
- right child: \`2 * i + 2\`

**push(x):** append x at the end (keeps the tree complete), then **sift up**: while x is smaller than its parent, swap them. At most the height, ⌊log₂ n⌋, swaps.

**pop():** remember the root, move the **last** element to the root (keeps the tree complete), then **sift down**: swap it with its smaller child while that child is smaller. Again at most log n swaps.

**peek():** read \`a[0]\`, O(1).

A max-heap is the same code with the comparison flipped; a general priority queue takes a **comparator** \`cmp(x, y)\` that returns a negative number when x should come out first.`,

  subtopics: [
    {
      title: "The array layout of a complete binary tree",
      body: `Level by level, left to right, nodes fill consecutive indices. Index 0 is the root, 1–2 are depth 1, 3–6 depth 2, and so on: depth d starts at 2ᵈ − 1. A heap of n nodes therefore has height ⌊log₂ n⌋, which is why every operation that walks one root-to-leaf path is O(log n). Leaves occupy the second half of the array: indices ⌊n/2⌋ … n − 1.`,
      code: {
        language: "text",
        code: `            1            index:  0  1  2  3  4  5
          /   \\          value:  1  3  2  5  9  8
         3     2
        / \\   /         children of i=1 → 3, 4
       5   9 8          parent of i=5  → (5-1)>>1 = 2`,
      },
    },
    {
      title: "Bottom-up heapify is O(n), not O(n log n)",
      body: `Building a heap by pushing n items one at a time costs O(n log n). **Floyd's heapify** is faster: treat the array as a tree, skip the leaves (they are already 1-element heaps) and call sift-down on every internal node from index ⌊n/2⌋ − 1 back to 0. Most nodes are near the bottom and sift down only a level or two: n/4 nodes move ≤ 1 level, n/8 move ≤ 2, … The sum n·Σ k/2ᵏ⁺¹ converges to O(n).`,
    },
    {
      title: "Heap sort",
      body: `Heapify into a **max-heap**, then repeatedly swap the root (current maximum) with the last element of the unsorted prefix and sift down within the shrunk prefix. The sorted region grows from the right. Heap sort is **O(n log n) in the worst case and O(1) extra space**, but it is **not stable** and has poor cache locality (jumps between i and 2i), so in practice merge sort or Timsort (what \`Array.prototype.sort\` uses in V8) are usually faster. Sorting is covered in depth in the Sorting and Searching module.`,
    },
    {
      title: "Priority queues with comparators (JavaScript has none built in)",
      body: `Python ships \`heapq\`, Java has \`PriorityQueue\`, C++ has \`std::priority_queue\`; JavaScript has nothing. Write a small class parameterised by a comparator, the same contract as \`Array.prototype.sort\`: \`cmp(a, b) < 0\` means a has higher priority. For equal priorities that must come out in arrival order (FIFO fairness), add an increasing sequence number as a tie-breaker, because heaps are not stable. A heap of objects is also how Dijkstra's and Prim's algorithms pick the next closest vertex in the Graphs module.`,
      code: {
        language: "javascript",
        code: `const byDeadline = (a, b) => a.deadline - b.deadline || a.seq - b.seq;
const maxHeap = (a, b) => b - a;      // largest number first
const minHeap = (a, b) => a - b;      // smallest number first`,
      },
    },
    {
      title: "Top-K with a size-k heap",
      body: `To find the k **largest** items of a stream of n, keep a **min-heap of size k**. Its root is the smallest of the current top k, the "bar to beat". Each new item either loses to the root (skip) or replaces it (pop + push). Cost O(n log k) time and **O(k) memory**, which works for streams that do not fit in memory. Counter-intuitively, the *largest* k uses a *min*-heap. Quickselect finds the k-th element in O(n) average for an in-memory array, but it mutates the array and does not work on streams.`,
    },
    {
      title: "K-way merge and two-heap patterns",
      body: `**K-way merge:** to merge k sorted lists with N total items, put the head of each list in a min-heap; repeatedly pop the smallest and push the next item from the same list. O(N log k). Used by external sorting, LSM-tree compaction in databases and log aggregation.

**Two heaps (running median):** a max-heap holds the smaller half, a min-heap the larger half, with sizes kept within one. The median is a root or the average of both roots. Insert O(log n), median O(1).

**Scheduling:** "minimum meeting rooms" or "task scheduler" sort events by start time and keep a min-heap of end times; the heap size is the number of rooms in use.`,
    },
  ],

  syntax: {
    body: "The core of every binary heap: index math plus two repair loops.",
    code: {
      language: "javascript",
      code: `const parent = (i) => (i - 1) >> 1;
const left = (i) => 2 * i + 1;
const right = (i) => 2 * i + 2;

function siftUp(a, i, cmp) {
  while (i > 0 && cmp(a[i], a[parent(i)]) < 0) {
    [a[i], a[parent(i)]] = [a[parent(i)], a[i]];
    i = parent(i);
  }
}

function siftDown(a, i, cmp, n = a.length) {
  for (;;) {
    let best = i;
    if (left(i) < n && cmp(a[left(i)], a[best]) < 0) best = left(i);
    if (right(i) < n && cmp(a[right(i)], a[best]) < 0) best = right(i);
    if (best === i) return;
    [a[i], a[best]] = [a[best], a[i]];
    i = best;
  }
}`,
    },
  },

  examples: [
    {
      id: "min-heap-push-pop",
      title: "A min-heap step by step",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `class MinHeap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  peek() { return this.a[0]; }
  push(x) {
    const a = this.a;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p] <= a[i]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l] < a[m]) m = l;
        if (r < a.length && a[r] < a[m]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

const h = new MinHeap();
for (const x of [5, 3, 8, 1, 9, 2]) {
  h.push(x);
  console.log("push " + x + " -> " + h.a.join(" "));
}
const out = [];
while (h.size) out.push(h.pop());
console.log("popped in order: " + out.join(" "));`,
      expectedOutput: `push 5 -> 5
push 3 -> 3 5
push 8 -> 3 5 8
push 1 -> 1 3 8 5
push 9 -> 1 3 8 5 9
push 2 -> 1 3 2 5 9 8
popped in order: 1 2 3 5 8 9`,
      explanation: "Watch the array: when 1 is pushed at index 3 it is smaller than its parent 5 (index 1), then smaller than 3 (index 0), so it climbs to the root. The array is never fully sorted (8 sits before 5), yet the root is always the minimum, so popping repeatedly yields sorted order.",
    },
    {
      id: "heapify-heap-sort",
      title: "O(n) heapify and in-place heap sort",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function siftDown(a, i, n) {
  for (;;) {
    const l = 2 * i + 1, r = l + 1;
    let largest = i;
    if (l < n && a[l] > a[largest]) largest = l;
    if (r < n && a[r] > a[largest]) largest = r;
    if (largest === i) return;
    [a[i], a[largest]] = [a[largest], a[i]];
    i = largest;
  }
}

function heapify(a) {
  // leaves (the second half) are already heaps; fix parents bottom-up
  for (let i = (a.length >> 1) - 1; i >= 0; i--) siftDown(a, i, a.length);
  return a;
}

function heapSort(a) {
  heapify(a);
  for (let end = a.length - 1; end > 0; end--) {
    [a[0], a[end]] = [a[end], a[0]]; // move current max to its final slot
    siftDown(a, 0, end);             // restore the heap on the prefix
  }
  return a;
}

const data = [4, 10, 3, 5, 1, 8, 7];
console.log("max-heap: " + heapify([...data]).join(" "));
console.log("sorted:   " + heapSort([...data]).join(" "));`,
      expectedOutput: `max-heap: 10 5 8 4 1 3 7
sorted:   1 3 4 5 7 8 10`,
      explanation: "Heapify starts at index 2 (the last parent for n = 7) and works backwards to the root, sifting each value down. Heap sort then swaps the maximum to the end and shrinks the heap by one each round. No extra array is allocated: O(n log n) time, O(1) extra space.",
    },
    {
      id: "top-k-pages",
      title: "Generic priority queue and top-K with a size-k min-heap",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class PriorityQueue {
  constructor(compare) { this.a = []; this.cmp = compare; } // cmp(x, y) < 0 → x comes out first
  get size() { return this.a.length; }
  peek() { return this.a[0]; }
  push(x) {
    const a = this.a;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.cmp(a[p], a[i]) <= 0) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && this.cmp(a[l], a[m]) < 0) m = l;
        if (r < a.length && this.cmp(a[r], a[m]) < 0) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

// Top 3 most-viewed pages from a large stream, keeping only k items in memory.
function topK(entries, k) {
  const heap = new PriorityQueue((x, y) => x.views - y.views); // min-heap by views
  for (const e of entries) {
    if (heap.size < k) heap.push(e);
    else if (e.views > heap.peek().views) { heap.pop(); heap.push(e); }
  }
  const result = [];
  while (heap.size) result.push(heap.pop());
  return result.reverse(); // largest first
}

const pages = [
  { path: "/home", views: 900 }, { path: "/pricing", views: 420 },
  { path: "/blog/heaps", views: 1300 }, { path: "/docs", views: 760 },
  { path: "/about", views: 120 }, { path: "/careers", views: 980 },
];
for (const p of topK(pages, 3)) console.log(p.path, p.views);`,
      expectedOutput: `/blog/heaps 1300
/careers 980
/home 900`,
      explanation: "The heap never holds more than k = 3 pages. Its root is the weakest member of the current top 3; a new page only enters by beating it. For n entries this is O(n log k) time and O(k) space, so it works on streams of millions of log lines. Popping the final heap gives ascending order, hence the reverse.",
    },
    {
      id: "k-way-merge-logs",
      title: "Real-world: merging sorted log streams (k-way merge)",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Merge k sorted log streams (by timestamp) into one ordered stream.
// A compact min-heap of [timestamp, streamIndex, positionInStream] tuples.
function mergeLogs(streams) {
  const heap = [];
  const less = (x, y) => x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]);
  const push = (item) => {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!less(heap[i], heap[p])) break;
      [heap[i], heap[p]] = [heap[p], heap[i]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && less(heap[l], heap[m])) m = l;
        if (r < heap.length && less(heap[r], heap[m])) m = r;
        if (m === i) break;
        [heap[i], heap[m]] = [heap[m], heap[i]];
        i = m;
      }
    }
    return top;
  };

  streams.forEach((s, i) => { if (s.length) push([s[0].t, i, 0]); });
  const merged = [];
  while (heap.length) {
    const [, si, pos] = pop();
    merged.push(streams[si][pos]);
    if (pos + 1 < streams[si].length) push([streams[si][pos + 1].t, si, pos + 1]);
  }
  return merged;
}

const api = [{ t: 1, msg: "api: start" }, { t: 4, msg: "api: GET /users" }, { t: 9, msg: "api: 500" }];
const db = [{ t: 2, msg: "db: connect" }, { t: 8, msg: "db: slow query" }];
const worker = [{ t: 3, msg: "worker: job 7" }, { t: 8, msg: "worker: retry" }];
for (const e of mergeLogs([api, db, worker])) console.log(e.t, e.msg);`,
      expectedOutput: `1 api: start
2 db: connect
3 worker: job 7
4 api: GET /users
8 db: slow query
8 worker: retry
9 api: 500`,
      explanation: "Only one entry per stream is in the heap at any time, so the heap has at most k items and each of the N log lines costs O(log k). Ties on timestamp are broken by stream index, making the output deterministic. This is the same merge step used by external sort, LSM-tree compaction (RocksDB, Cassandra) and `kubectl logs` across pods.",
    },
  ],

  visualization: {
    id: "dsa-bst",
    caption: "A heap is drawn as a binary tree too, but compare the invariants: in a BST the left subtree is smaller and the right larger (fully ordered in-order), while a heap only promises parent ≤ children. That is why a heap finds the minimum in O(1) but cannot search for an arbitrary value faster than O(n).",
  },

  internals: `### Why arrays beat pointer-based trees here

A complete tree has no gaps, so index arithmetic replaces child pointers: no per-node objects, no garbage collector pressure, and V8 can store small-integer heaps in a packed SMI array. Pushing is an amortised O(1) \`Array.prototype.push\` plus sift-up.

### Cost of each operation

| Operation | Cost |
|---|---|
| peek | O(1) |
| push (sift up) | O(log n) worst, O(1) average for random input |
| pop (sift down) | O(log n) |
| heapify n items | O(n) |
| search / delete arbitrary item | O(n) to find it, then O(log n) to repair |
| decrease-key | O(log n) if you track each item's index in a Map |

### Decrease-key and lazy deletion

Dijkstra and Prim want to lower an item's priority. Real implementations either keep a \`Map\` from item to heap index (updated on every swap) so they can sift up in place, or use **lazy deletion**: push a new entry with the better priority and, when popping, skip entries that are stale. Lazy deletion is simpler and usually just as fast, at the cost of a heap that may grow to O(E) entries.

### Other heap families

d-ary heaps (4 children per node) are shallower and more cache-friendly; Node.js's internal timer list and libuv use binary min-heaps for timers. Fibonacci and pairing heaps give better theoretical decrease-key bounds but are rarely faster in practice.`,

  mistakes: [
    {
      title: "Using a max-heap for the k largest items",
      explanation: "Putting all n items in a max-heap and popping k times costs O(n + k log n) time and O(n) memory, and does not work on streams. Keep a min-heap of size k so its root is the threshold to beat.",
      wrong: { language: "javascript", code: `const heap = new PriorityQueue((a, b) => b - a); // max-heap of everything\nfor (const x of stream) heap.push(x);              // O(n) memory\nconst top = Array.from({ length: k }, () => heap.pop());` },
      right: { language: "javascript", code: `const heap = new PriorityQueue((a, b) => a - b); // min-heap of size k\nfor (const x of stream) {\n  if (heap.size < k) heap.push(x);\n  else if (x > heap.peek()) { heap.pop(); heap.push(x); }\n}` },
    },
    {
      title: "Popping by shifting the root",
      explanation: "Removing the root with `shift()` re-indexes the whole array (O(n)) and breaks every parent/child relation. Move the last element into the root and sift it down.",
      wrong: { language: "javascript", code: `pop() {\n  return this.a.shift(); // children now point at the wrong parents\n}` },
      right: { language: "javascript", code: `pop() {\n  const top = this.a[0];\n  const last = this.a.pop();\n  if (this.a.length) { this.a[0] = last; this.siftDown(0); }\n  return top;\n}` },
    },
    {
      title: "Wrong child index with 0-based arrays",
      explanation: "The formulas `2i` and `2i + 1` are for 1-based heaps (as in CLRS). With index 0 as the root, children are `2i + 1` and `2i + 2`, parent is `(i - 1) >> 1`. Mixing the two silently corrupts the heap.",
    },
    {
      title: "Expecting stable order for equal priorities",
      explanation: "Heaps reorder equal elements arbitrarily. If jobs with the same priority must run in arrival order, add a sequence number to the comparator: `a.priority - b.priority || a.seq - b.seq`.",
    },
  ],

  bestPractices: [
    "Write the comparator once (`cmp(a, b) < 0` means a first) and reuse one heap class for min-heaps, max-heaps and object priorities.",
    "For top-K, keep a heap of size k with the opposite orientation (min-heap for the largest k).",
    "Build from an existing array with bottom-up heapify (O(n)) rather than n pushes (O(n log n)).",
    "Add a monotonically increasing sequence number when equal priorities must be processed fairly.",
    "Prefer lazy deletion (skip stale entries on pop) over arbitrary deletes unless memory is tight.",
    "If you only need the minimum once, a linear scan is simpler; reach for a heap when items keep arriving between queries.",
  ],

  interview: [
    {
      question: "Why is building a heap with bottom-up heapify O(n)?",
      answer: "Sift-down cost is proportional to a node's height, not depth. Half the nodes are leaves (height 0), a quarter have height 1, an eighth height 2, and so on. The total work is n · Σ h/2^(h+1), a convergent series bounded by n, so O(n). Pushing one at a time is O(n log n) because sift-up cost depends on depth, and most nodes are deep.",
      level: "advanced",
    },
    {
      question: "How would you find the k most frequent words in a huge log file?",
      answer: "Count with a hash map (O(n)), then stream the (word, count) pairs through a min-heap of size k ordered by count (O(u log k) for u unique words). If the counts do not fit in memory, shard by hash(word) across machines, compute local top-k per shard, and merge them. Bucket sort by frequency is an O(n) alternative when counts are bounded by n.",
      level: "intermediate",
    },
    {
      question: "Heap vs balanced BST as a priority queue?",
      answer: "Both give O(log n) insert and remove-min. A heap is simpler, array-backed, cache-friendlier, and heapifies in O(n), but cannot search or delete arbitrary keys efficiently or iterate in order. A balanced BST (or sorted set) supports ordered iteration, range queries, predecessor/successor and arbitrary deletes in O(log n), at the cost of more memory and pointer chasing.",
      level: "intermediate",
    },
    {
      question: "How do you maintain the median of a stream?",
      answer: "Two heaps: a max-heap for the lower half and a min-heap for the upper half, rebalanced so their sizes differ by at most one. Insert into the correct half (compare with the max-heap's root), move one root across if sizes drift, and read the median from the roots in O(1). Each insert is O(log n).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "heap-min-heap-class",
      title: "Implement a min-heap",
      difficulty: "easy",
      language: "javascript",
      prompt: `Implement a class \`MinHeap\` backed by an array with:

- \`push(x)\`: insert a number in O(log n)
- \`pop()\`: remove and return the smallest number in O(log n); return \`undefined\` when empty
- \`peek()\`: return the smallest without removing it (\`undefined\` when empty)
- a \`size\` getter

**Constraints**
- Up to 10⁵ operations; values are numbers and may repeat.
- Do not sort the array on every operation.

**Example:** push 5, 1, 3 → \`pop()\` returns 1, then 3, then 5.`,
      requirements: ["Array-backed binary heap", "O(log n) push and pop", "Empty heap returns undefined from pop and peek"],
      input: "push 5, 1, 3; pop three times",
      expectedOutput: "1, 3, 5",
      starter: `class MinHeap {
  constructor() {
    this.items = [];
  }
  get size() {
    return this.items.length;
  }
  push(x) {
    this.items.push(x);
  }
  pop() {
    return this.items.shift();
  }
  peek() {
    return this.items[0];
  }
}
`,
      hints: [
        "After appending, the new value may be smaller than its parent at index (i - 1) >> 1. Keep swapping upward.",
        "To pop: save items[0], move the last element to index 0, then swap it down with its smaller child (2i + 1 or 2i + 2) while that child is smaller.",
        "Handle the case where popping leaves the array empty: do not write the last element back into index 0.",
      ],
      tests: [
        { description: "pops in ascending order", call: "(() => { const h = new MinHeap(); [5, 1, 3].forEach((x) => h.push(x)); return [h.pop(), h.pop(), h.pop()]; })()", expected: [1, 3, 5] },
        { description: "peek and size", call: "(() => { const h = new MinHeap(); h.push(4); h.push(2); h.push(9); return [h.peek(), h.size]; })()", expected: [2, 3] },
        { description: "empty heap", call: "(() => { const h = new MinHeap(); return [h.pop(), h.peek(), h.size]; })()", expected: [undefined, undefined, 0] },
        { description: "duplicates and negatives", call: "(() => { const h = new MinHeap(); [3, -1, 3, 0, -1].forEach((x) => h.push(x)); const out = []; while (h.size) out.push(h.pop()); return out; })()", expected: [-1, -1, 0, 3, 3], hidden: true },
        { description: "interleaved push and pop", call: "(() => { const h = new MinHeap(); h.push(10); h.push(4); const a = h.pop(); h.push(1); h.push(7); return [a, h.pop(), h.pop(), h.pop(), h.size]; })()", expected: [4, 1, 7, 10, 0], hidden: true },
        { description: "100,000 items come out sorted", call: "(() => { const h = new MinHeap(); for (let i = 0; i < 100000; i++) h.push((i * 7919) % 100003); let prev = -Infinity; for (let i = 0; i < 100000; i++) { const x = h.pop(); if (x < prev) return false; prev = x; } return h.size === 0; })()", expected: true, hidden: true },
      ],
      solution: `class MinHeap {
  constructor() {
    this.items = [];
  }
  get size() {
    return this.items.length;
  }
  peek() {
    return this.items[0];
  }
  push(x) {
    const a = this.items;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p] <= a[i]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    if (a.length === 0) return undefined;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l] < a[m]) m = l;
        if (r < a.length && a[r] < a[m]) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}`,
      explanation: "push appends (keeping the tree complete) and sifts up; pop moves the last leaf to the root and sifts down by always swapping with the smaller child, which preserves the heap property for the sibling subtree. Both walk one root-to-leaf path. **Time:** O(log n) for push and pop, O(1) for peek and size. **Space:** O(n) for the array, O(1) extra per operation. The starter's `shift()` returns insertion order instead of the minimum.",
    },
    {
      kind: "code",
      id: "heap-kth-largest",
      title: "K-th largest element with a size-k heap",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`kthLargest(nums, k)\` that returns the k-th largest value in \`nums\` (counting duplicates: in \`[3, 3, 1]\` the 2nd largest is 3). Use a **min-heap of size k**; do **not** sort the whole array.

**Constraints**
- 1 ≤ k ≤ nums.length ≤ 2 · 10⁵
- -10⁹ ≤ nums[i] ≤ 10⁹
- Target O(n log k) time and O(k) extra space.

**Example:** \`kthLargest([3, 2, 1, 5, 6, 4], 2)\` → \`5\`.`,
      requirements: ["Keep at most k elements in a min-heap", "Do not call sort", "Return the heap root at the end"],
      input: "kthLargest([3, 2, 1, 5, 6, 4], 2)",
      expectedOutput: "5",
      starter: `function kthLargest(nums, k) {
  let best = -Infinity;
  for (const x of nums) if (x > best) best = x;
  return best;
}
`,
      hints: [
        "The k-th largest is the smallest among the k largest values. Which heap gives you the smallest of a group in O(1)?",
        "Push each number into a min-heap; whenever the heap grows beyond k, pop its minimum.",
        "Write the sift-up and sift-down helpers inside the function (or in a small class) so the heap never exceeds k items.",
      ],
      tests: [
        { description: "example", call: "kthLargest([3, 2, 1, 5, 6, 4], 2)", expected: 5 },
        { description: "duplicates count", call: "kthLargest([3, 2, 3, 1, 2, 4, 5, 5, 6], 4)", expected: 4 },
        { description: "k = 1 and k = n", call: "[kthLargest([7], 1), kthLargest([4, -2, 9], 3)]", expected: [7, -2] },
        { description: "all equal", call: "kthLargest([2, 2, 2, 2], 3)", expected: 2, hidden: true },
        { description: "does not sort", call: "/\\.sort\\(/.test(kthLargest.toString())", expected: false, hidden: true },
        { description: "200,000 numbers, k = 1000", call: "(() => { const a = Array.from({ length: 200000 }, (_, i) => (i * 104729) % 200003); return kthLargest(a, 1000); })()", expected: 199003, hidden: true },
      ],
      solution: `function kthLargest(nums, k) {
  const heap = [];
  const siftUp = (i) => {
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p] <= heap[i]) return;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const siftDown = (i) => {
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      let m = i;
      if (l < heap.length && heap[l] < heap[m]) m = l;
      if (r < heap.length && heap[r] < heap[m]) m = r;
      if (m === i) return;
      [heap[i], heap[m]] = [heap[m], heap[i]];
      i = m;
    }
  };
  for (const x of nums) {
    if (heap.length < k) {
      heap.push(x);
      siftUp(heap.length - 1);
    } else if (x > heap[0]) {
      heap[0] = x;      // replace the current k-th largest
      siftDown(0);
    }
  }
  return heap[0];
}`,
      explanation: "The heap always holds the k largest values seen so far, and its root is the smallest of them, i.e. the k-th largest. When a bigger value arrives it replaces the root directly (a combined pop + push) followed by one sift-down. **Time:** O(n log k). **Space:** O(k). Quickselect achieves O(n) average time but mutates the input and degrades to O(n²) on bad pivots.",
    },
    {
      kind: "code",
      id: "heap-running-median",
      title: "Running median with two heaps",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`runningMedian(nums)\` that returns an array where element i is the median of \`nums[0..i]\`. For an even count, the median is the average of the two middle values.

**Constraints**
- 0 ≤ nums.length ≤ 10⁵
- Values are integers in [-10⁶, 10⁶].
- Target O(log n) per element (re-sorting after every insert is O(n² log n) and will time out).

**Example:** \`runningMedian([5, 15, 1, 3])\` → \`[5, 10, 5, 4]\`.`,
      requirements: ["Use a max-heap for the lower half and a min-heap for the upper half", "Keep the sizes within one of each other", "Return an empty array for empty input"],
      input: "runningMedian([5, 15, 1, 3])",
      expectedOutput: "[5, 10, 5, 4]",
      starter: `function runningMedian(nums) {
  const result = [];
  let sum = 0;
  nums.forEach((x, i) => {
    sum += x;
    result.push(sum / (i + 1)); // this is the mean, not the median
  });
  return result;
}
`,
      hints: [
        "Split the numbers seen so far into a lower half and an upper half. The median only depends on the largest of the lower half and the smallest of the upper half.",
        "Store the lower half in a max-heap and the upper half in a min-heap. Insert into the lower half if x ≤ its root, otherwise into the upper half.",
        "After each insert, rebalance so that lower.size is equal to upper.size or one larger. Then the median is lower's root (odd count) or the average of both roots (even count).",
      ],
      tests: [
        { description: "example", call: "runningMedian([5, 15, 1, 3])", expected: [5, 10, 5, 4] },
        { description: "increasing values", call: "runningMedian([1, 2, 3, 4, 5])", expected: [1, 1.5, 2, 2.5, 3] },
        { description: "empty input", call: "runningMedian([])", expected: [] },
        { description: "duplicates and negatives", call: "runningMedian([2, 2, -4, 2, -4, -4])", expected: [2, 2, 2, 2, 2, -1], hidden: true },
        { description: "decreasing values", call: "runningMedian([9, 7, 5, 3])", expected: [9, 8, 7, 6], hidden: true },
        { description: "100,000 values in time", call: "(() => { const a = Array.from({ length: 100000 }, (_, i) => (i * 7919) % 100003); const r = runningMedian(a); return [r.length, r[99999]]; })()", expected: [100000, 49999.5], hidden: true },
      ],
      solution: `class Heap {
  constructor(cmp) { this.a = []; this.cmp = cmp; }
  get size() { return this.a.length; }
  peek() { return this.a[0]; }
  push(x) {
    const a = this.a;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.cmp(a[p], a[i]) <= 0) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && this.cmp(a[l], a[m]) < 0) m = l;
        if (r < a.length && this.cmp(a[r], a[m]) < 0) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

function runningMedian(nums) {
  const low = new Heap((x, y) => y - x);  // max-heap: smaller half
  const high = new Heap((x, y) => x - y); // min-heap: larger half
  const medians = [];
  for (const x of nums) {
    if (low.size === 0 || x <= low.peek()) low.push(x);
    else high.push(x);
    // rebalance so low has the same size as high, or one more
    if (low.size > high.size + 1) high.push(low.pop());
    else if (high.size > low.size) low.push(high.pop());
    medians.push(low.size > high.size ? low.peek() : (low.peek() + high.peek()) / 2);
  }
  return medians;
}`,
      explanation: "Invariant: every value in `low` is ≤ every value in `high`, and `low` has the same number of elements or one more. Inserting into the right half preserves the first part; moving one root across restores the size balance without breaking the ordering, because the root is the boundary value. **Time:** O(log n) per insert, O(n log n) total. **Space:** O(n). The same two-heap idea solves sliding-window median (with lazy deletion) and the IPO / capital maximisation problem.",
    },
  ],

  quiz: [
    {
      id: "heap-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In a 0-based array heap, what are the indices of the children of the node at index 4?",
      options: ["8 and 9", "9 and 10", "5 and 6", "2 and 3"],
      answer: 1,
      optionNotes: ["That is the 1-based formula 2i and 2i + 1.", null, "Those are its neighbours in the array, not its children.", "Index 1 is its parent."],
      explanation: "Children are 2i + 1 = 9 and 2i + 2 = 10.",
    },
    {
      id: "heap-q2",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A min-heap stored as an array is always sorted in ascending order.",
      answer: false,
      explanation: "Only the parent ≤ child relation holds. `[1, 3, 2, 5, 9, 8]` is a valid min-heap but not sorted (3 comes before 2).",
    },
    {
      id: "heap-q3",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You must report the 100 largest transaction amounts from a stream of 10⁹ transactions on a machine with little memory. What is the best approach?",
      options: [
        "Sort all transactions and take the last 100",
        "Max-heap of all transactions, pop 100 times",
        "Min-heap capped at 100 items, replacing the root when a larger amount arrives",
        "A Set of all amounts",
      ],
      answer: 2,
      explanation: "A size-k min-heap uses O(k) memory and O(n log k) time, and processes the stream in one pass. The other options need O(n) memory.",
    },
    {
      id: "heap-q4",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This `pop` sometimes returns values out of order. What is wrong?",
      code: { language: "javascript", code: `pop() {\n  const a = this.a;\n  const top = a[0];\n  a[0] = a.pop();\n  this.siftDown(0);\n  return top;\n}` },
      options: [
        "siftDown should start at the last index",
        "When the heap has one element, `a.pop()` empties it and then `a[0] = …` writes the value back, so the heap never becomes empty",
        "It should use shift() instead of pop()",
        "Nothing is wrong",
      ],
      answer: 1,
      explanation: "With one element, `a.pop()` removes it, then `a[0] = last` re-inserts it. The size never reaches 0 and the same value is returned forever. Only write back when the array is still non-empty.",
    },
    {
      id: "heap-q5",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "What is the time complexity of building a binary heap from n unsorted items with bottom-up heapify (Floyd's method)? (Big O)",
      accepted: ["O(n)", "n", "linear", "O(N)"],
      explanation: "Most nodes are near the leaves and sift down only a short distance; the total work sums to at most about 2n swaps.",
    },
  ],

  recap: [
    "A binary heap is a complete binary tree stored in an array where every parent beats its children; the root is the min (or max).",
    "Indices: parent (i - 1) >> 1, children 2i + 1 and 2i + 2 (0-based).",
    "push = append + sift up, pop = move last to root + sift down: both O(log n); peek is O(1).",
    "Bottom-up heapify builds a heap in O(n); heap sort is O(n log n), in place, not stable.",
    "JavaScript has no priority queue: write a comparator-based one and add a sequence number for stable ties.",
    "Patterns: size-k min-heap for top-K, k-way merge in O(N log k), two heaps for running median, end-time heap for scheduling.",
  ],

  flashcards: [
    { id: "heap-fc1", kind: "definition", front: "Heap property (min-heap)", back: "Every parent is ≤ its children, so the minimum is at the root. Siblings are unordered." },
    { id: "heap-fc2", kind: "syntax", front: "0-based heap index formulas", back: "parent = (i - 1) >> 1, left = 2i + 1, right = 2i + 2." },
    { id: "heap-fc3", kind: "concept", front: "Top-K largest from a stream", back: "Min-heap capped at k items; replace the root when a larger item arrives. O(n log k) time, O(k) space." },
    { id: "heap-fc4", kind: "interview", front: "Running median data structure", back: "Max-heap for the lower half + min-heap for the upper half, sizes within one; median from the roots." },
    { id: "heap-fc5", kind: "mistake", front: "Popping a heap with shift()", back: "O(n) and breaks parent/child relations. Move the last element to the root and sift down." },
  ],

  references: [
    { label: "Introduction to Algorithms (CLRS), Chapter 6: Heapsort", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
    { label: "Python docs: heapq (reference heap implementation and notes)", url: "https://docs.python.org/3/library/heapq.html" },
    { label: "MDN: Array.prototype.sort", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort" },
  ],
};

export default lesson;
