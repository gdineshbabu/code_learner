import type { Lesson } from "@/types/content";

const MIN_HEAP = `class MinHeap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(item) {                       // item = [priority, value]
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}`;

const lesson: Lesson = {
  slug: "shortest-paths-and-topological-sort",
  title: "Shortest Paths (Dijkstra, Bellman-Ford) and Topological Sort",
  level: "advanced",
  minutes: 60,
  summary: "Find cheapest routes in weighted graphs with Dijkstra and Bellman-Ford, and order dependencies with Kahn's algorithm and DFS-based topological sort.",
  objectives: [
    "Implement Dijkstra's algorithm with a binary heap and lazy deletion",
    "Explain why Dijkstra fails with negative edges and when to use Bellman-Ford instead",
    "Produce a topological order with Kahn's algorithm and with DFS post-order",
    "Detect cycles in directed graphs and model build, package and course dependencies",
  ],
  keyConcepts: ["Weighted graph", "Edge relaxation", "Dijkstra's algorithm", "Lazy deletion", "Negative edges", "Bellman-Ford", "DAG", "Topological order", "In-degree", "Kahn's algorithm", "Three-colour DFS"],

  what: `This lesson covers two families of algorithms on **directed and weighted graphs**:

- **Single-source shortest paths**: given edge weights (distance, time, cost), find the cheapest path from one source to every vertex. BFS (previous lesson) only works when every edge costs the same. **Dijkstra's algorithm** handles non-negative weights; **Bellman-Ford** also handles negative weights and detects negative cycles.
- **Topological sort**: given a **directed acyclic graph (DAG)** of dependencies (u → v means "u must come before v"), produce a linear order in which every edge points forward. **Kahn's algorithm** (BFS on in-degrees) and **DFS post-order** both do this, and both detect cycles.`,

  why: `Navigation apps, network routing protocols (OSPF uses Dijkstra; RIP is distance-vector, Bellman-Ford style), game path-finding, flight-price search and latency-aware load balancing are shortest-path problems.

Topological sorting is everywhere in tooling: npm and pnpm install packages in dependency order, bundlers and TypeScript project references build modules in order, Make, Bazel and Turborepo schedule tasks from a DAG, spreadsheets recompute cells after their inputs, database migrations and Kubernetes operators apply resources in dependency order, and course planners check prerequisites. A cycle in any of these is a real bug ("circular dependency") that topological sort reports.`,

  how: `### Relaxation

All shortest-path algorithms repeat one step, **relaxing** an edge u → v with weight w:

\`if (dist[u] + w < dist[v]) dist[v] = dist[u] + w\`

**Dijkstra** relaxes edges out of the closest unfinished vertex first, using a min-priority queue keyed by tentative distance. With non-negative weights, the vertex popped with the smallest distance can never be improved later, so it is final. **Bellman-Ford** simply relaxes *every* edge V − 1 times; a shortest path has at most V − 1 edges, so that is always enough, and any improvement on a V-th pass proves a negative cycle.

### Topological order

**Kahn's algorithm**: count each vertex's in-degree (incoming edges). Enqueue all vertices with in-degree 0 (no prerequisites). Repeatedly dequeue one, append it to the order, and decrement its successors' in-degrees, enqueuing any that reach 0. If the order contains fewer than V vertices, the rest are stuck on a cycle.

**DFS**: a vertex is appended to a list when it *finishes* (after all its descendants). Reversing this post-order gives a topological order. An edge to a vertex still on the current DFS path (a back edge) means a cycle.`,

  subtopics: [
    {
      title: "Dijkstra's algorithm with a binary heap",
      body: `JavaScript has no built-in priority queue, so we write a small binary min-heap (module 10 covers heaps in depth). The common implementation uses **lazy deletion**: instead of a decrease-key operation, push a new \`[distance, vertex]\` entry whenever a distance improves, and skip popped entries whose distance is larger than the recorded best (they are stale).

Complexity: each edge can push one entry, so the heap holds O(E) items and each operation costs O(log E) = O(log V). Total **O((V + E) log V)**. Record \`prev[v] = u\` on each successful relaxation to reconstruct the path by walking back from the target.`,
      code: { language: "javascript", code: `while (heap.size) {\n  const [d, u] = heap.pop();\n  if (d > dist[u]) continue;          // stale entry: skip\n  for (const [v, w] of adj[u]) {\n    if (d + w < dist[v]) {\n      dist[v] = d + w;\n      prev[v] = u;\n      heap.push([dist[v], v]);\n    }\n  }\n}` },
    },
    {
      title: "Negative edges and Bellman-Ford",
      body: `Dijkstra assumes that once a vertex is popped, no later path can be cheaper. A negative edge breaks that: a path through a vertex popped later can reduce the cost of a vertex already finalised. Example: A→B (2), A→C (5), C→B (−4). Dijkstra finalises B at 2, but A→C→B costs 1.

**Bellman-Ford** relaxes all E edges V − 1 times: **O(V · E)**. It is slower but correct with negative weights, and a further improvement on pass V reveals a **negative cycle** (where "shortest path" is undefined because looping reduces cost forever). Currency arbitrage detection is the classic real-world use: take −log(rate) as weights and look for a negative cycle.`,
    },
    {
      title: "Choosing a shortest-path algorithm",
      body: `| Situation | Algorithm | Time |
|---|---|---|
| Unweighted (all edges equal) | BFS | O(V + E) |
| Weights only 0 or 1 | 0-1 BFS with a deque (push 0-edges to the front) | O(V + E) |
| Non-negative weights | Dijkstra with a binary heap | O((V + E) log V) |
| Negative weights, need cycle detection | Bellman-Ford | O(V · E) |
| DAG (any weights) | Relax edges in topological order | O(V + E) |
| All pairs, small V (≤ ~400) | Floyd-Warshall | O(V³) |

A* search adds a heuristic (e.g. straight-line distance) to Dijkstra's priority to explore towards the goal first; it is what game engines and map services typically use for point-to-point queries.`,
    },
    {
      title: "Kahn's algorithm (BFS topological sort)",
      body: `Kahn's algorithm is iterative, easy to reason about, and directly answers "is there a cycle?" (the output is shorter than V). Processing the zero in-degree queue in BFS layers also tells you the **minimum number of rounds** when independent tasks run in parallel (parallel courses, build stages). Using a min-heap instead of a queue gives the lexicographically smallest topological order.`,
    },
    {
      title: "DFS topological sort and three-colour cycle detection",
      body: `Give each vertex a state: 0 = unvisited, 1 = on the current path (grey), 2 = finished (black). Visiting a grey vertex means a back edge, hence a cycle. When a vertex finishes, push it to a list; reverse the list at the end. Every edge u → v ends with v finished before u, so v appears after u in the reversed order.

Recursive DFS can overflow on long dependency chains (tens of thousands of vertices); Kahn's algorithm avoids that.`,
    },
  ],

  syntax: {
    body: "Kahn's algorithm in its general form.",
    code: {
      language: "javascript",
      code: `function topoSort(n, edges) {          // edge [u, v] means u before v
  const adj = Array.from({ length: n }, () => []);
  const indegree = new Array(n).fill(0);
  for (const [u, v] of edges) { adj[u].push(v); indegree[v]++; }
  const queue = [];
  for (let v = 0; v < n; v++) if (indegree[v] === 0) queue.push(v);
  for (let head = 0; head < queue.length; head++) {
    for (const v of adj[queue[head]]) if (--indegree[v] === 0) queue.push(v);
  }
  return queue.length === n ? queue : null;   // null → cycle
}`,
    },
  },

  examples: [
    {
      id: "dijkstra-route",
      title: "Dijkstra: cheapest route with path reconstruction",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `${MIN_HEAP}

function dijkstra(adj, src) {
  const dist = new Array(adj.length).fill(Infinity);
  const prev = new Array(adj.length).fill(-1);
  dist[src] = 0;
  const heap = new MinHeap();
  heap.push([0, src]);
  while (heap.size) {
    const [d, u] = heap.pop();
    if (d > dist[u]) continue; // stale entry (lazy deletion)
    for (const [v, w] of adj[u]) {
      if (d + w < dist[v]) { dist[v] = d + w; prev[v] = u; heap.push([dist[v], v]); }
    }
  }
  return { dist, prev };
}

const names = ["Home", "Cafe", "Park", "Office", "Gym"];
const roads = [[0,1,4],[0,2,1],[2,1,2],[1,3,1],[2,3,5],[3,4,3]]; // [from, to, minutes]
const adj = names.map(() => []);
for (const [u, v, w] of roads) { adj[u].push([v, w]); adj[v].push([u, w]); }

const { dist, prev } = dijkstra(adj, 0);
names.forEach((n, i) => console.log(n.padEnd(6), dist[i]));
const path = [];
for (let v = 4; v !== -1; v = prev[v]) path.push(names[v]);
console.log(path.reverse().join(" -> "));`,
      expectedOutput: `Home   0
Cafe   3
Park   1
Office 4
Gym    7
Home -> Park -> Cafe -> Office -> Gym`,
      explanation: "The direct road Home → Cafe costs 4, but Home → Park → Cafe costs 3; Dijkstra discovers this because Park (distance 1) is popped before Cafe. The `prev` array is a shortest-path tree, walked backwards from the target to print the route.",
    },
    {
      id: "kahn-build-order",
      title: "Kahn's algorithm: package build order",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// package -> the packages it depends on
const deps = { app: ["ui", "api"], ui: ["utils"], api: ["db", "utils"], db: [], utils: [] };

const indegree = new Map();
const dependents = new Map();
for (const pkg of Object.keys(deps)) { indegree.set(pkg, 0); dependents.set(pkg, []); }
for (const [pkg, list] of Object.entries(deps)) {
  for (const dep of list) {           // edge dep -> pkg: dep must be built first
    dependents.get(dep).push(pkg);
    indegree.set(pkg, indegree.get(pkg) + 1);
  }
}

const queue = [...indegree].filter(([, d]) => d === 0).map(([pkg]) => pkg);
const order = [];
for (let head = 0; head < queue.length; head++) {
  const pkg = queue[head];
  order.push(pkg);
  for (const next of dependents.get(pkg)) {
    indegree.set(next, indegree.get(next) - 1);
    if (indegree.get(next) === 0) queue.push(next);
  }
}
console.log("build order:", order.join(", "));`,
      expectedOutput: "build order: db, utils, ui, api, app",
      explanation: "Edges point from a dependency to the package that needs it. `db` and `utils` have no dependencies, so they build first; `app` waits until both `ui` and `api` are done. This is the core of how monorepo task runners schedule builds.",
    },
    {
      id: "dfs-topo-cycle",
      title: "DFS topological sort with three-colour cycle detection",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function topoDfs(n, edges) {
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) adj[u].push(v);
  const state = new Array(n).fill(0); // 0 new, 1 on current path, 2 done
  const post = [];
  function visit(u) {
    if (state[u] === 1) throw new Error("cycle through " + u);
    if (state[u] === 2) return;
    state[u] = 1;
    for (const v of adj[u]) visit(v);
    state[u] = 2;
    post.push(u);                     // finished: all successors already in post
  }
  for (let u = 0; u < n; u++) visit(u);
  return post.reverse();
}

console.log(topoDfs(4, [[0,1],[0,2],[1,3],[2,3]]));
try {
  topoDfs(3, [[0,1],[1,2],[2,0]]);
} catch (e) {
  console.log(e.message);
}`,
      expectedOutput: `[ 0, 2, 1, 3 ]
cycle through 0`,
      explanation: "Post-order for the diamond is 3, 1, 2, 0; reversed it is 0, 2, 1, 3, and every edge points forward. In the second graph, DFS starts at 0, goes 0 → 1 → 2 → 0 and finds 0 still on the path (state 1): a back edge, so a cycle.",
    },
    {
      id: "bellman-ford",
      title: "Bellman-Ford with a negative edge and a negative cycle",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function bellmanFord(n, edges, src) {
  const dist = new Array(n).fill(Infinity);
  dist[src] = 0;
  for (let i = 0; i < n - 1; i++) {
    let changed = false;
    for (const [u, v, w] of edges) {
      if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; changed = true; }
    }
    if (!changed) break;               // early exit: already optimal
  }
  for (const [u, v, w] of edges) if (dist[u] + w < dist[v]) return "negative cycle";
  return dist;
}

// a refund (negative cost) makes the 0 -> 1 -> 2 route cheaper than 0 -> 2
console.log(bellmanFord(4, [[0,1,4],[0,2,5],[1,2,-3],[2,3,2]], 0));
console.log(bellmanFord(3, [[0,1,1],[1,2,-2],[2,1,1]], 0));`,
      expectedOutput: `[ 0, 4, 1, 3 ]
negative cycle`,
      explanation: "With the −3 edge, 0 → 1 → 2 costs 1, beating the direct edge of 5. In the second graph the cycle 1 → 2 → 1 has total weight −1, so costs can decrease forever; the extra pass detects it. Arbitrage detectors use the same check on −log(exchange rate) weights.",
    },
  ],

  internals: `### Why Dijkstra is correct

Invariant: when a vertex u is popped with distance d (and the entry is not stale), d is the true shortest distance. Suppose a shorter path existed; it must leave the set of finalised vertices at some edge x → y with y unfinished. Since weights are non-negative, dist[y] ≤ length of that path < d, so y would have been popped before u. Contradiction. The argument fails exactly when a negative edge can make a later path cheaper.

### Heap entries and memory

With lazy deletion the heap can contain up to E entries (one per successful relaxation), so memory is O(V + E). An indexed heap with decrease-key keeps it at O(V), but the bookkeeping usually makes it slower in practice. Fibonacci heaps give O(E + V log V) in theory; nobody uses them in production because the constants are large.

### Kahn vs DFS

Both are O(V + E). Kahn uses an explicit queue (no recursion limit) and naturally yields "levels" for parallel scheduling. DFS is shorter and fits naturally with other DFS work (strongly connected components via Tarjan or Kosaraju). Topological orders are generally **not unique**: any order that respects every edge is valid, so tests should check validity, not one specific order.

### Shortest paths in a DAG

In a DAG you can relax edges in topological order once: O(V + E), and negative weights are fine because there are no cycles. Negating weights gives the **longest path** in a DAG, which is the critical path in project scheduling.`,

  mistakes: [
    {
      title: "Running Dijkstra on graphs with negative weights",
      explanation: "Dijkstra finalises vertices too early when a later negative edge could lower their cost, and silently returns wrong answers. Use Bellman-Ford (or the DAG algorithm) when negative weights are possible.",
    },
    {
      title: "Not skipping stale heap entries",
      explanation: "With lazy deletion, the heap contains outdated `[distance, vertex]` pairs. Processing them re-relaxes edges with wrong distances and wastes time.",
      wrong: { language: "javascript", code: `const [d, u] = heap.pop();\nfor (const [v, w] of adj[u]) { /* ... uses d ... */ }` },
      right: { language: "javascript", code: `const [d, u] = heap.pop();\nif (d > dist[u]) continue;  // stale\nfor (const [v, w] of adj[u]) { /* ... */ }` },
    },
    {
      title: "Using a sorted array as the priority queue",
      explanation: "Re-sorting after every push makes each operation O(V log V) and Dijkstra O(V² log V). A binary heap gives O(log V) per operation.",
      wrong: { language: "javascript", code: `queue.push([dist, v]);\nqueue.sort((a, b) => a[0] - b[0]); // every time\nconst [d, u] = queue.shift();` },
      right: { language: "javascript", code: `heap.push([dist, v]);   // O(log n)\nconst [d, u] = heap.pop(); // O(log n)` },
    },
    {
      title: "Reversing edge direction in topological sort",
      explanation: "If the input says \"course a requires b\" as `[a, b]`, the edge goes **b → a**. Getting this backwards produces the reverse order. Write down what an edge means before coding.",
    },
    {
      title: "Two-colour cycle detection in a directed graph",
      explanation: "Treating any visited vertex as a cycle reports false cycles in diamonds (A→B, A→C, B→D, C→D: D is visited twice but there is no cycle). Only an edge to a vertex *on the current path* (grey) is a cycle.",
    },
  ],

  bestPractices: [
    "Pick the algorithm from the weights: BFS for equal weights, Dijkstra for non-negative, Bellman-Ford for negative.",
    "Use a binary heap with lazy deletion for Dijkstra and always skip stale entries.",
    "Store `prev` pointers whenever you need the actual path, not just its cost.",
    "For dependency problems, define edge direction explicitly (\"u must come before v\").",
    "Prefer Kahn's algorithm when inputs can be large or you need parallel levels; it has no recursion depth limit.",
    "Test topological sorts by checking that every edge points forward rather than comparing to one fixed order.",
  ],

  interview: [
    {
      question: "Why does Dijkstra's algorithm not work with negative edge weights?",
      answer: "It relies on the invariant that the vertex with the smallest tentative distance is final, because any other path must go through vertices that are already at least as far and weights can only add cost. A negative edge can make a path through a farther vertex cheaper, so a finalised distance can be wrong. Bellman-Ford, which relaxes every edge V − 1 times, handles negative weights.",
      level: "intermediate",
    },
    {
      question: "What is the complexity of Dijkstra with a binary heap, and where does it come from?",
      answer: "O((V + E) log V). Each vertex is finalised once and each edge can cause one push; every push and pop costs O(log(heap size)) and the heap holds at most O(E) entries, and log E ≤ 2 log V.",
      level: "intermediate",
    },
    {
      question: "How would you detect a circular dependency between modules?",
      answer: "Model modules as vertices and imports as directed edges, then run a topological sort. With Kahn's algorithm, if the output has fewer vertices than the graph, the remaining vertices (non-zero in-degree) participate in or depend on a cycle. With DFS, an edge to a vertex that is still on the recursion path (grey) is a back edge, and the path from that vertex to the current one is the cycle to report.",
      level: "advanced",
    },
    {
      question: "How many semesters do you need to finish all courses if any number of courses can be taken in parallel?",
      answer: "Run Kahn's algorithm level by level: all in-degree-0 courses are semester 1; removing them releases semester 2, and so on. The number of levels is the length of the longest path in the DAG (in vertices). If the graph has a cycle, it is impossible.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "topo-course-order",
      title: "Course schedule order",
      difficulty: "medium",
      language: "javascript",
      prompt: `There are \`n\` courses labelled \`0 … n − 1\`. \`prerequisites[i] = [a, b]\` means you must take course \`b\` **before** course \`a\`. Return **any** valid order to take all courses, or an empty array if it is impossible (there is a cycle).

**Constraints**
- 1 ≤ n ≤ 10⁴, 0 ≤ prerequisites.length ≤ 5 · 10⁴
- Pairs are distinct.

**Example:** \`findOrder(4, [[1,0],[2,0],[3,1],[3,2]])\` → \`[0, 1, 2, 3]\` (or \`[0, 2, 1, 3]\`). Tests check validity, not one particular order.`,
      requirements: ["Return an array containing every course exactly once", "Every prerequisite appears before the course that needs it", "Return [] if a cycle exists"],
      input: "findOrder(4, [[1,0],[2,0],[3,1],[3,2]])",
      expectedOutput: "[0, 1, 2, 3]",
      starter: `function findOrder(n, prerequisites) {
  // ignores prerequisites entirely
  return Array.from({ length: n }, (_, i) => i).reverse();
}
`,
      hints: [
        "Edge direction: `[a, b]` means b → a (b must come first).",
        "Count in-degrees, start a queue with every course whose in-degree is 0, and decrement successors as you take courses.",
        "If the resulting order has fewer than n courses, some courses are on a cycle: return [].",
      ],
      tests: [
        { description: "diamond", call: "(() => { const p = [[1,0],[2,0],[3,1],[3,2]]; const o = findOrder(4, p); const pos = new Map(o.map((c, i) => [c, i])); return o.length === 4 && p.every(([a, b]) => pos.get(b) < pos.get(a)); })()", expected: true },
        { description: "simple cycle", call: "findOrder(2, [[1,0],[0,1]])", expected: [] },
        { description: "no prerequisites", call: "findOrder(3, []).slice().sort()", expected: [0, 1, 2] },
        { description: "cycle in one component only", call: "findOrder(5, [[1,0],[3,2],[4,3],[2,4]])", expected: [], hidden: true },
        { description: "long chain of 10000 courses", call: "(() => { const n = 10000, p = []; for (let i = 1; i < n; i++) p.push([i, i - 1]); const o = findOrder(n, p); return o.length === n && o.every((c, i) => c === i); })()", expected: true, hidden: true },
      ],
      solution: `function findOrder(n, prerequisites) {
  const adj = Array.from({ length: n }, () => []);
  const indegree = new Array(n).fill(0);
  for (const [course, pre] of prerequisites) {
    adj[pre].push(course);
    indegree[course]++;
  }
  const order = [];
  for (let c = 0; c < n; c++) if (indegree[c] === 0) order.push(c);
  for (let head = 0; head < order.length; head++) {
    for (const next of adj[order[head]]) {
      if (--indegree[next] === 0) order.push(next);
    }
  }
  return order.length === n ? order : [];
}`,
      explanation: "Kahn's algorithm only releases a course once all its prerequisites have been taken, so every edge points forward in the output. Courses on a cycle never reach in-degree 0, which makes the output short. The `order` array doubles as the queue. **Time:** O(V + E). **Space:** O(V + E). No recursion, so the 10,000-course chain is safe.",
    },
    {
      kind: "code",
      id: "dijkstra-network-delay",
      title: "Network delay time",
      difficulty: "medium",
      language: "javascript",
      prompt: `A network has \`n\` nodes labelled \`1 … n\`. \`times[i] = [u, v, w]\` is a **directed** link: a signal from u reaches v after w milliseconds. A signal is sent from node \`k\`. Return the time until **all** nodes have received it, or \`-1\` if some node never does.

**Constraints**
- 1 ≤ n ≤ 10⁴, 1 ≤ times.length ≤ 5 · 10⁴, 0 ≤ w ≤ 100

**Example:** \`networkDelayTime([[2,1,1],[2,3,1],[3,4,1]], 4, 2)\` → \`2\``,
      requirements: ["Use Dijkstra with a min-heap (write the heap yourself)", "Nodes are 1-indexed", "Return the maximum shortest distance, or -1"],
      input: "networkDelayTime([[2,1,1],[2,3,1],[3,4,1]], 4, 2)",
      expectedOutput: "2",
      starter: `function networkDelayTime(times, n, k) {
  // counts hops with BFS, ignoring weights
  return -1;
}
`,
      hints: [
        "The answer is the largest of the shortest distances from k to every node.",
        "Dijkstra: a min-heap of `[distance, node]`, starting with `[0, k]`; skip entries whose distance is larger than the best known.",
        "After the loop, if any distance is still Infinity return -1, otherwise return the maximum.",
      ],
      tests: [
        { description: "example", call: "networkDelayTime([[2,1,1],[2,3,1],[3,4,1]], 4, 2)", expected: 2 },
        { description: "unreachable node", call: "networkDelayTime([[1,2,1]], 2, 2)", expected: -1 },
        { description: "single node", call: "networkDelayTime([], 1, 1)", expected: 0 },
        { description: "indirect route is faster", call: "networkDelayTime([[1,2,10],[1,3,1],[3,2,2]], 3, 1)", expected: 3, hidden: true },
        { description: "zero-weight edges", call: "networkDelayTime([[1,2,0],[2,3,0],[1,3,5]], 3, 1)", expected: 0, hidden: true },
        { description: "10000-node chain with shortcuts", call: "(() => { const t = []; for (let i = 1; i < 10000; i++) t.push([i, i + 1, 1]); for (let i = 1; i + 100 <= 10000; i += 100) t.push([i, i + 100, 50]); return networkDelayTime(t, 10000, 1); })()", expected: 5049, hidden: true },
      ],
      solution: `class MinHeap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(item) {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

function networkDelayTime(times, n, k) {
  const adj = Array.from({ length: n + 1 }, () => []);
  for (const [u, v, w] of times) adj[u].push([v, w]);
  const dist = new Array(n + 1).fill(Infinity);
  dist[k] = 0;
  const heap = new MinHeap();
  heap.push([0, k]);
  while (heap.size) {
    const [d, u] = heap.pop();
    if (d > dist[u]) continue;
    for (const [v, w] of adj[u]) {
      if (d + w < dist[v]) {
        dist[v] = d + w;
        heap.push([dist[v], v]);
      }
    }
  }
  let max = 0;
  for (let i = 1; i <= n; i++) max = Math.max(max, dist[i]);
  return max === Infinity ? -1 : max;
}`,
      explanation: "Dijkstra gives every node's earliest arrival time; the whole network is reached when the latest node is. Lazy deletion keeps the heap simple. **Time:** O((V + E) log V). **Space:** O(V + E). In the hidden chain test, taking the 50 ms shortcuts every 100 nodes and then walking the last 49 links gives 99 · 50 + 99 = 5049.",
    },
    {
      kind: "code",
      id: "dijkstra-min-effort",
      title: "Path with minimum effort",
      difficulty: "hard",
      language: "javascript",
      prompt: `You are hiking on a grid \`heights\` from the top-left to the bottom-right cell, moving up, down, left or right. The **effort** of a route is the **maximum** absolute height difference between two consecutive cells on it. Return the minimum effort needed.

**Constraints**
- 1 ≤ rows, cols ≤ 100, 1 ≤ heights[r][c] ≤ 10⁶

**Example:** \`minimumEffortPath([[1,2,2],[3,8,2],[5,3,5]])\` → \`2\` (route 1 → 3 → 5 → 3 → 5).`,
      requirements: ["Treat cells as vertices and moves as weighted edges", "Path cost is the maximum edge on the path, not the sum", "O(rows · cols · log(rows · cols))"],
      input: "minimumEffortPath([[1,2,2],[3,8,2],[5,3,5]])",
      expectedOutput: "2",
      starter: `function minimumEffortPath(heights) {
  // greedy: always step to the neighbour with the smallest difference (can get stuck on bad routes)
  return 0;
}
`,
      hints: [
        "Dijkstra works for any path cost that never decreases when you extend the path. Here the cost of extending is `max(current, |h1 − h2|)` instead of `current + w`.",
        "Keep `effort[r][c]` = best known effort to reach that cell, and a min-heap of `[effort, r, c]`.",
        "When you pop the target cell, its effort is final: return it. (Alternative: binary search on the answer + BFS, or union-find over sorted edges.)",
      ],
      tests: [
        { description: "example", call: "minimumEffortPath([[1,2,2],[3,8,2],[5,3,5]])", expected: 2 },
        { description: "flat route exists", call: "minimumEffortPath([[1,2,1,1,1],[1,2,1,2,1],[1,2,1,2,1],[1,2,1,2,1],[1,1,1,2,1]])", expected: 0 },
        { description: "single cell", call: "minimumEffortPath([[7]])", expected: 0 },
        { description: "must climb once", call: "minimumEffortPath([[1,10,6,7,9,10,4,9]])", expected: 9, hidden: true },
        { description: "100 × 100 grid", call: "(() => { const h = Array.from({ length: 100 }, (_, r) => Array.from({ length: 100 }, (_, c) => (r * 7 + c * 13) % 50 + 1)); return minimumEffortPath(h); })()", expected: 37, hidden: true },
      ],
      solution: `function minimumEffortPath(heights) {
  const rows = heights.length, cols = heights[0].length;
  const effort = Array.from({ length: rows }, () => new Array(cols).fill(Infinity));
  effort[0][0] = 0;
  const heap = [[0, 0, 0]]; // [effort, r, c]
  const push = (item) => {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (heap.length) {
    const [e, r, c] = pop();
    if (e > effort[r][c]) continue;
    if (r === rows - 1 && c === cols - 1) return e;
    for (const [dr, dc] of dirs) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const next = Math.max(e, Math.abs(heights[nr][nc] - heights[r][c]));
      if (next < effort[nr][nc]) {
        effort[nr][nc] = next;
        push([next, nr, nc]);
      }
    }
  }
  return 0;
}`,
      explanation: "Dijkstra's correctness only needs path costs that never decrease as a path is extended; `max` satisfies this just like `+` with non-negative weights. The first time the target is popped, no cheaper route can exist. **Time:** O(V log V) with V = rows · cols (each cell has at most 4 edges). **Space:** O(V).",
    },
  ],

  quiz: [
    {
      id: "sp-q1",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Flight costs are all positive and you need the cheapest route from one airport to all others. Which algorithm?",
      options: ["BFS", "Dijkstra", "Bellman-Ford", "Topological sort"],
      answer: 1,
      optionNotes: ["BFS minimises the number of flights, not cost.", null, "Correct but slower than needed: O(V·E).", "Flight networks have cycles; topological order does not exist."],
      explanation: "Non-negative weights, single source: Dijkstra in O((V + E) log V).",
    },
    {
      id: "sp-q2",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A directed graph has a topological order if and only if it contains no directed cycle.",
      answer: true,
      explanation: "Every DAG has at least one topological order, and a cycle makes one impossible because some edge on the cycle would have to point backwards.",
    },
    {
      id: "sp-q3",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Kahn's algorithm runs on 4 vertices with edges 0→1, 1→2, 2→1, 2→3. How many vertices end up in the output order?",
      options: ["0", "1", "3", "4"],
      answer: 1,
      explanation: "Only vertex 0 has in-degree 0. Removing it leaves 1 with in-degree 1 (from 2), and 2 and 3 are blocked behind the 1 ↔ 2 cycle. The output is [0], which signals a cycle.",
    },
    {
      id: "sp-q4",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "This Dijkstra sometimes returns correct distances but runs far slower than expected on dense graphs. What is missing?",
      code: { language: "javascript", code: `while (heap.size) {\n  const [d, u] = heap.pop();\n  for (const [v, w] of adj[u]) {\n    if (d + w < dist[v]) { dist[v] = d + w; heap.push([dist[v], v]); }\n  }\n}` },
      options: ["The source distance is never set", "Stale entries are not skipped (`if (d > dist[u]) continue`), so vertices are re-expanded many times", "It should use a max-heap", "Edges should be relaxed in reverse"],
      answer: 1,
      explanation: "A vertex can be pushed many times; without the stale check every copy scans all of its edges again.",
    },
    {
      id: "sp-q5",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Bellman-Ford relaxes every edge how many times (in terms of V) to guarantee shortest paths when there is no negative cycle?",
      accepted: ["V - 1", "V-1", "v - 1", "v-1", "|V| - 1", "|V|-1"],
      explanation: "A shortest simple path has at most V − 1 edges, and each pass extends correct prefixes by at least one edge.",
    },
  ],

  recap: [
    "Relaxation `dist[u] + w < dist[v]` is the core step of every shortest-path algorithm.",
    "Dijkstra: min-heap, non-negative weights, O((V + E) log V); skip stale entries with lazy deletion.",
    "Bellman-Ford: V − 1 passes over all edges, O(V · E), handles negative weights and detects negative cycles.",
    "Topological order exists only in DAGs; Kahn's algorithm uses in-degrees, DFS uses reversed post-order.",
    "Cycle detection: Kahn's output shorter than V, or a back edge to a grey vertex in DFS.",
    "Dependency tooling (package managers, build systems, migrations) is topological sorting in production.",
  ],

  flashcards: [
    { id: "sp-fc1", kind: "definition", front: "Edge relaxation", back: "If dist[u] + w < dist[v], update dist[v] (and prev[v] = u)." },
    { id: "sp-fc2", kind: "concept", front: "Dijkstra complexity with a binary heap", back: "O((V + E) log V)." },
    { id: "sp-fc3", kind: "concept", front: "Kahn's algorithm", back: "Repeatedly take a vertex with in-degree 0, append it, and decrement its successors. Output shorter than V → cycle." },
    { id: "sp-fc4", kind: "mistake", front: "Dijkstra with negative edges", back: "Gives wrong answers silently; use Bellman-Ford or DAG relaxation." },
    { id: "sp-fc5", kind: "interview", front: "Detect a cycle in a directed graph with DFS", back: "Three colours: an edge to a vertex that is still on the current path (grey) is a back edge, so a cycle." },
  ],

  references: [
    { label: "cp-algorithms: Dijkstra on sparse graphs", url: "https://cp-algorithms.com/graph/dijkstra_sparse.html" },
    { label: "cp-algorithms: Bellman-Ford", url: "https://cp-algorithms.com/graph/bellman_ford.html" },
    { label: "cp-algorithms: Topological sorting", url: "https://cp-algorithms.com/graph/topological-sort.html" },
    { label: "Introduction to Algorithms (CLRS), Chapter 22: Single-Source Shortest Paths", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
  ],
};

export default lesson;
