import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "graph-representation-and-traversal",
  title: "Graphs: Representations, BFS and DFS",
  level: "advanced",
  minutes: 55,
  summary: "Model relationships as graphs, store them as adjacency lists or matrices, and traverse them with breadth-first and depth-first search.",
  objectives: [
    "Describe directed, undirected, weighted, cyclic and acyclic graphs with correct vocabulary",
    "Build adjacency lists from edge lists and choose between lists, matrices and edge lists",
    "Implement BFS with an O(1) queue and use it for shortest paths in unweighted graphs",
    "Implement DFS recursively and iteratively for components, cycle detection and bipartite checks",
    "Treat grids as implicit graphs (islands, flood fill, multi-source BFS)",
  ],
  keyConcepts: ["Vertex and edge", "Directed vs undirected", "Adjacency list", "Adjacency matrix", "Breadth-first search", "Depth-first search", "Visited set", "Connected components", "Implicit graph", "Bipartite graph"],

  what: `A **graph** is a set of **vertices** (nodes) connected by **edges**. Unlike a tree, a graph may have cycles, may be disconnected, and has no root. Edges can be:

- **Undirected** (friendship: A–B means B–A) or **directed** (follows: A→B does not imply B→A).
- **Unweighted** or **weighted** (road length, latency, cost).

Trees (module 09) and linked lists (module 04) are special graphs. **Graph traversal** means visiting every vertex reachable from a start vertex exactly once. The two fundamental traversals are **breadth-first search (BFS)**, which explores in rings of increasing distance, and **depth-first search (DFS)**, which follows one path as deep as possible before backtracking.`,

  why: `Graphs model most real-world relationships: social networks, road maps, web links, package dependencies, microservice call graphs, network topologies, state machines and recommendation systems. Questions like "how many hops between two users?", "is every server reachable?", "which build steps depend on this file?" or "can this maze be solved?" are graph traversals.

In interviews, many problems are graph problems in disguise: grids, word ladders, course prerequisites, and "number of connected groups". Recognising the graph and picking BFS or DFS is often the entire solution.`,

  how: `Both traversals share one skeleton: a **frontier** of vertices to explore and a **visited set** so no vertex is processed twice (graphs, unlike trees, have cycles).

1. Put the start vertex in the frontier and mark it visited.
2. Take a vertex out of the frontier and process it.
3. For each neighbour not yet visited, mark it visited and add it to the frontier.
4. Repeat until the frontier is empty.

The only difference is the frontier's order: a **queue** (FIFO) gives BFS, which visits vertices in order of distance from the start; a **stack** (LIFO, or the call stack via recursion) gives DFS. Both run in **O(V + E)** time with an adjacency list: each vertex is dequeued once and each edge examined once (twice for undirected graphs).`,

  subtopics: [
    {
      title: "Representations: adjacency list, matrix and edge list",
      body: `| Representation | Space | Check edge u–v | Iterate neighbours | Best for |
|---|---|---|---|---|
| Adjacency list (\`Map<node, node[]>\`) | O(V + E) | O(deg u) | O(deg u) | Sparse graphs (most real ones) |
| Adjacency matrix (\`V × V\` array) | O(V²) | O(1) | O(V) | Dense graphs, small V, Floyd-Warshall |
| Edge list (\`[u, v, w][]\`) | O(E) | O(E) | O(E) | Input format, Kruskal's MST |

Problems usually give an **edge list**; the first step is converting it to an adjacency list. Social networks have billions of vertices but a few hundred edges each: a matrix would need 10¹⁸ cells, an adjacency list only O(V + E).`,
      code: {
        language: "javascript",
        code: `function buildGraph(n, edges, directed = false) {
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) {
    adj[u].push(v);
    if (!directed) adj[v].push(u);
  }
  return adj;
}`,
      },
    },
    {
      title: "BFS and shortest paths in unweighted graphs",
      body: `BFS discovers vertices in non-decreasing order of edge count from the start. The first time a vertex is reached, it has been reached by a shortest path, so recording \`dist[next] = dist[node] + 1\` at discovery time gives shortest distances in O(V + E). Store \`parent[next] = node\` as well to reconstruct the path.

Mark vertices visited **when they are enqueued**, not when they are dequeued; otherwise the same vertex can enter the queue many times. And avoid \`Array.prototype.shift()\` for the queue: it is O(n). Use a head index (as below) or the ring-buffer queue from module 05.`,
      code: {
        language: "javascript",
        code: `const queue = [start];
for (let head = 0; head < queue.length; head++) {
  const node = queue[head]; // O(1) dequeue
  for (const next of adj[node]) {
    if (dist[next] === -1) { dist[next] = dist[node] + 1; queue.push(next); }
  }
}`,
      },
    },
    {
      title: "DFS: recursive and iterative",
      body: `Recursive DFS is the shortest to write: mark, then recurse into unvisited neighbours. Its stack depth can reach V (a long path graph), so for graphs with more than a few thousand vertices use an explicit stack to avoid \`RangeError: Maximum call stack size exceeded\` (see the recursion lesson in module 06).

DFS is the tool for **reachability**, **connected components**, **cycle detection**, **topological order** (next lesson) and exploring all paths (backtracking). It does **not** find shortest paths in general.`,
    },
    {
      title: "Connected components, cycles and bipartite graphs",
      body: `- **Connected components** (undirected): loop over all vertices; each time you find an unvisited one, start a traversal from it and increment a counter. Total cost is still O(V + E).
- **Cycle in an undirected graph**: during DFS, reaching an already-visited vertex that is not the parent you came from means a cycle.
- **Cycle in a directed graph**: needs three colours (unvisited, on the current path, finished); an edge to a vertex *on the current path* is a back edge. Covered with topological sort in the next lesson.
- **Bipartite check**: colour the start 0, neighbours 1, their neighbours 0 … with BFS or DFS. If an edge ever joins two vertices of the same colour, the graph contains an odd cycle and is not bipartite.`,
    },
    {
      title: "Grids as implicit graphs",
      body: `A 2D grid is a graph where each cell is a vertex and edges go to its 4 (or 8) neighbours. You never build an adjacency list: compute neighbours on the fly with a direction array \`[[1,0],[-1,0],[0,1],[0,-1]]\` plus bounds checks. Flood fill, number of islands, shortest path in a maze and "rotting oranges" (multi-source BFS: put **all** sources in the queue at distance 0) are all grid traversals with V = rows × cols.`,
    },
  ],

  syntax: {
    body: "The generic traversal template. Swap the queue for a stack to turn BFS into (iterative) DFS.",
    code: {
      language: "javascript",
      code: `function traverse(adj, start) {
  const visited = new Set([start]);
  const frontier = [start];           // queue for BFS
  let head = 0;
  const order = [];
  while (head < frontier.length) {
    const node = frontier[head++];    // dequeue (BFS)
    order.push(node);
    for (const next of adj.get(node) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);            // mark on discovery
        frontier.push(next);
      }
    }
  }
  return order;
}`,
    },
  },

  examples: [
    {
      id: "build-representations",
      title: "Edge list → adjacency list and matrix",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const edges = [["A","B"],["A","C"],["B","D"],["C","D"],["D","E"]];
const graph = new Map();
function addEdge(u, v) {
  if (!graph.has(u)) graph.set(u, []);
  if (!graph.has(v)) graph.set(v, []);
  graph.get(u).push(v);
  graph.get(v).push(u); // undirected: store both directions
}
for (const [u, v] of edges) addEdge(u, v);
for (const [node, neighbours] of graph) console.log(node, "->", neighbours.join(", "));

const nodes = [...graph.keys()];
const matrix = nodes.map((u) => nodes.map((v) => (graph.get(u).includes(v) ? 1 : 0)));
console.log(matrix.map((row) => row.join(" ")).join("\\n"));`,
      expectedOutput: `A -> B, C
B -> A, D
C -> A, D
D -> B, C, E
E -> D
0 1 1 0 0
1 0 0 1 0
1 0 0 1 0
0 1 1 0 1
0 0 0 1 0`,
      explanation: "The adjacency list stores only existing edges (2E entries for an undirected graph); the matrix stores V² cells, mostly zeros for sparse graphs. Notice the matrix is symmetric because the graph is undirected.",
    },
    {
      id: "bfs-distances",
      title: "BFS distances from a start vertex",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function bfs(graph, start) {
  const dist = new Map([[start, 0]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const node = queue[head];
    for (const next of graph[node]) {
      if (!dist.has(next)) {           // dist doubles as the visited set
        dist.set(next, dist.get(node) + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

const g = { A: ["B", "C"], B: ["A", "D"], C: ["A", "D", "E"], D: ["B", "C", "F"], E: ["C", "F"], F: ["D", "E"] };
const dist = bfs(g, "A");
console.log("visit order:", [...dist.keys()].join(" "));
console.log(Object.fromEntries(dist));`,
      expectedOutput: `visit order: A B C D E F
{ A: 0, B: 1, C: 1, D: 2, E: 2, F: 3 }`,
      explanation: "BFS processes the graph in layers: distance 0 (A), 1 (B, C), 2 (D, E), 3 (F). D is reachable via B and via C, but it is recorded once, at discovery, with the shortest distance. The head index makes each dequeue O(1).",
    },
    {
      id: "dfs-two-ways",
      title: "Recursive and iterative DFS produce the same order",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const g = { A: ["B", "C"], B: ["D"], C: ["D", "E"], D: [], E: [] };

function dfsRecursive(node, seen = new Set(), order = []) {
  seen.add(node);
  order.push(node);
  for (const next of g[node]) if (!seen.has(next)) dfsRecursive(next, seen, order);
  return order;
}

function dfsIterative(start) {
  const seen = new Set();
  const order = [];
  const stack = [start];
  while (stack.length) {
    const node = stack.pop();
    if (seen.has(node)) continue;      // may have been pushed twice
    seen.add(node);
    order.push(node);
    for (let i = g[node].length - 1; i >= 0; i--) {   // reverse so the first neighbour is popped first
      if (!seen.has(g[node][i])) stack.push(g[node][i]);
    }
  }
  return order;
}

console.log("recursive:", dfsRecursive("A").join(" "));
console.log("iterative:", dfsIterative("A").join(" "));`,
      expectedOutput: `recursive: A B D C E
iterative: A B D C E`,
      explanation: "DFS dives A → B → D before backtracking to C. The iterative version marks vertices when they are *popped* (not pushed) and pushes neighbours in reverse, which reproduces the recursive order exactly. It cannot overflow the call stack, so prefer it for large graphs.",
    },
    {
      id: "grid-islands",
      title: "Real-world: counting regions on a map (grid as a graph)",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const grid = [
  "11000",
  "11010",
  "00010",
  "00111",
  "10000",
];

function islands(grid) {
  const rows = grid.length, cols = grid[0].length;
  const seen = grid.map(() => Array(cols).fill(false));
  const sizes = [];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] !== "1" || seen[r][c]) continue;
      let size = 0;                       // new component found
      const stack = [[r, c]];
      seen[r][c] = true;
      while (stack.length) {
        const [cr, cc] = stack.pop();
        size++;
        for (const [dr, dc] of dirs) {
          const nr = cr + dr, nc = cc + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] === "1" && !seen[nr][nc]) {
            seen[nr][nc] = true;
            stack.push([nr, nc]);
          }
        }
      }
      sizes.push(size);
    }
  }
  return sizes;
}

const sizes = islands(grid);
console.log("islands:", sizes.length, "sizes:", sizes);`,
      expectedOutput: "islands: 3 sizes: [ 4, 5, 1 ]",
      explanation: "Image segmentation, flood-fill tools in paint programs and land-mass detection in map data all count connected regions this way. Every cell is visited once, so the cost is O(rows × cols) time and space, and the explicit stack handles a 1000 × 1000 grid without stack overflow.",
    },
  ],

  visualization: {
    id: "dsa-graph-traversal",
    caption: "Run BFS and then DFS from the same start vertex. Watch the frontier: BFS's queue grows layer by layer (all distance-1 vertices before any distance-2 vertex), while DFS's stack dives down one branch and only backtracks at a dead end. Note that both mark each vertex exactly once.",
  },

  internals: `### Why O(V + E)

Each vertex enters the frontier at most once (guarded by the visited set), so the outer loop runs at most V times. Across all iterations, the inner loop walks every adjacency list once: E edges in a directed graph, 2E in an undirected one. Total: O(V + E). With an adjacency **matrix**, scanning neighbours costs O(V) per vertex, giving O(V²) regardless of edge count.

### Memory layout in JavaScript

\`Array.from({ length: n }, () => [])\` with integer vertex ids is the fastest representation: arrays of small integers stay in V8's packed SMI (small integer) element kind, and indexing is a pointer offset. \`Map<string, string[]>\` is more flexible (arbitrary keys) but each lookup hashes the key. For very large graphs, the **CSR (compressed sparse row)** format stores all neighbours in one \`Int32Array\` plus an offsets array, which is how graph libraries and databases keep adjacency cache-friendly.

### BFS layer structure

BFS implicitly builds a **BFS tree**: \`parent[v]\` points to the vertex that discovered v. Every non-tree edge connects vertices whose distances differ by at most 1, which is why BFS distances are shortest and why an odd cycle (an edge inside one layer) is exactly what makes a graph non-bipartite.

### DFS edge classification

In a directed graph DFS classifies edges as tree, back (to an ancestor on the current path), forward and cross edges. A **back edge exists if and only if the graph has a cycle**; this is the basis of DFS-based cycle detection and topological sorting.`,

  mistakes: [
    {
      title: "Marking visited on dequeue instead of on enqueue in BFS",
      explanation: "If you only mark a vertex when it is dequeued, every neighbour that sees it before then enqueues it again. In dense graphs the queue can grow to O(E) duplicates and distances can be overwritten.",
      wrong: { language: "javascript", code: `while (head < queue.length) {\n  const node = queue[head++];\n  visited.add(node);              // too late\n  for (const next of adj[node]) if (!visited.has(next)) queue.push(next);\n}` },
      right: { language: "javascript", code: `visited.add(start);\nwhile (head < queue.length) {\n  const node = queue[head++];\n  for (const next of adj[node]) {\n    if (!visited.has(next)) { visited.add(next); queue.push(next); }\n  }\n}` },
    },
    {
      title: "Using queue.shift() in BFS",
      explanation: "`shift()` re-indexes the whole array, making each dequeue O(n) and BFS O(V²) on large graphs. Use a head pointer or a ring-buffer queue.",
      wrong: { language: "javascript", code: `while (queue.length) {\n  const node = queue.shift(); // O(n)\n}` },
      right: { language: "javascript", code: `for (let head = 0; head < queue.length; head++) {\n  const node = queue[head];   // O(1)\n}` },
    },
    {
      title: "Forgetting disconnected parts of the graph",
      explanation: "A single traversal only reaches vertices connected to the start. Counting components, detecting any cycle or colouring a bipartite graph must loop over **all** vertices and start a new traversal from each unvisited one.",
    },
    {
      title: "Using DFS to find shortest paths",
      explanation: "DFS finds *a* path, not the shortest. In an unweighted graph use BFS; in a weighted graph use Dijkstra (next lesson).",
    },
  ],

  bestPractices: [
    "Convert edge-list input to an adjacency list first; map string ids to integers when performance matters.",
    "Use BFS for shortest paths in unweighted graphs and DFS for reachability, components, cycles and exhaustive search.",
    "Mark vertices as visited when they are added to the frontier (BFS) and keep one shared visited structure.",
    "Prefer iterative traversals with explicit queues or stacks when the graph can be deep.",
    "For grids, use a direction array and bounds checks instead of building an adjacency list.",
    "State complexity as O(V + E); for grids that is O(rows × cols).",
  ],

  interview: [
    {
      question: "When would you choose BFS over DFS?",
      answer: "BFS when you need the **shortest path or minimum number of steps** in an unweighted graph, or want to process vertices level by level (e.g. degrees of separation, nearest exit). DFS when you need to explore whole components, detect cycles, compute topological order, or enumerate paths, and when memory matters on wide graphs (DFS stores the current path, BFS stores a whole layer).",
      level: "intermediate",
    },
    {
      question: "Adjacency list or adjacency matrix?",
      answer: "Adjacency list for sparse graphs (E much smaller than V²): O(V + E) memory and neighbour iteration proportional to degree. Matrix for dense graphs or when O(1) edge lookup is needed and V is small (a few thousand at most, since memory is V²).",
      level: "beginner",
    },
    {
      question: "How do you detect a cycle in an undirected graph?",
      answer: "Run DFS (or BFS) while remembering each vertex's parent. If you reach an already-visited neighbour that is not the parent of the current vertex, there is a cycle. Alternatively, process edges with union-find: an edge whose endpoints are already in the same set closes a cycle. Both are O(V + E) (union-find is near-linear).",
      level: "intermediate",
    },
    {
      question: "What is multi-source BFS?",
      answer: "Initialise the queue with **all** source vertices at distance 0 and run a normal BFS. Each vertex then gets its distance to the *nearest* source in one O(V + E) pass, instead of running BFS once per source. Used for rotting oranges, distance to nearest exit, or nearest store.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "graph-shortest-path",
      title: "Fewest hops between two vertices",
      difficulty: "easy",
      language: "javascript",
      prompt: `Given \`n\` vertices labelled \`0 … n − 1\`, an undirected edge list \`edges\` and two vertices \`src\` and \`dst\`, return the **minimum number of edges** on a path from \`src\` to \`dst\`, or \`-1\` if \`dst\` is unreachable.

**Constraints**
- 1 ≤ n ≤ 10⁵, 0 ≤ edges.length ≤ 2 · 10⁵
- Self-loops and duplicate edges may appear.

**Example:** \`shortestPath(5, [[0,1],[1,2],[0,3],[3,2],[2,4]], 0, 4)\` → \`3\``,
      requirements: ["Build an adjacency list", "Use BFS with O(1) dequeue", "Return -1 when unreachable and 0 when src === dst"],
      input: "shortestPath(5, [[0,1],[1,2],[0,3],[3,2],[2,4]], 0, 4)",
      expectedOutput: "3",
      starter: `function shortestPath(n, edges, src, dst) {
  // DFS finds *a* path, not necessarily the shortest one
  return -1;
}
`,
      hints: [
        "BFS explores vertices in order of distance from the source.",
        "Keep a `dist` array filled with -1; set `dist[src] = 0` and `dist[next] = dist[node] + 1` when you first discover `next`.",
        "Use a head index instead of `shift()` so 10⁵ vertices stay fast.",
      ],
      tests: [
        { description: "example", call: "shortestPath(5, [[0,1],[1,2],[0,3],[3,2],[2,4]], 0, 4)", expected: 3 },
        { description: "same vertex", call: "shortestPath(3, [[0,1]], 2, 2)", expected: 0 },
        { description: "unreachable", call: "shortestPath(4, [[0,1],[2,3]], 0, 3)", expected: -1 },
        { description: "shortcut beats long path", call: "shortestPath(6, [[0,1],[1,2],[2,3],[3,4],[4,5],[0,5]], 0, 4)", expected: 2, hidden: true },
        { description: "self-loops and duplicates", call: "shortestPath(3, [[0,0],[0,1],[0,1],[1,2]], 0, 2)", expected: 2, hidden: true },
        { description: "long path of 100000 vertices", call: "(() => { const e = []; for (let i = 0; i < 99999; i++) e.push([i, i + 1]); return shortestPath(100000, e, 0, 99999); })()", expected: 99999, hidden: true },
      ],
      solution: `function shortestPath(n, edges, src, dst) {
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) {
    adj[u].push(v);
    adj[v].push(u);
  }
  const dist = new Array(n).fill(-1);
  dist[src] = 0;
  const queue = [src];
  for (let head = 0; head < queue.length; head++) {
    const node = queue[head];
    if (node === dst) return dist[node];
    for (const next of adj[node]) {
      if (dist[next] === -1) {
        dist[next] = dist[node] + 1;
        queue.push(next);
      }
    }
  }
  return -1;
}`,
      explanation: "BFS reaches vertices in non-decreasing distance order, so the first time `dst` is dequeued its distance is minimal. The `dist` array doubles as the visited set. **Time:** O(V + E). **Space:** O(V + E) for the adjacency list and queue. The 100,000-vertex path test would overflow a recursive DFS and time out with `shift()`.",
    },
    {
      kind: "code",
      id: "graph-bipartite",
      title: "Is the graph bipartite?",
      difficulty: "medium",
      language: "javascript",
      prompt: `Given an undirected graph as an adjacency list \`graph\` (where \`graph[i]\` lists the neighbours of vertex i), return \`true\` if its vertices can be split into two groups so that **every edge connects vertices from different groups**.

The graph may be **disconnected**.

**Constraints**
- 1 ≤ n ≤ 10⁴, total edges ≤ 5 · 10⁴, no self-loops.

**Examples:**
- \`isBipartite([[1,3],[0,2],[1,3],[0,2]])\` → \`true\` (a 4-cycle)
- \`isBipartite([[1,2,3],[0,2],[0,1,3],[0,2]])\` → \`false\` (contains a triangle)`,
      requirements: ["Two-colour the graph with BFS or DFS", "Handle every component", "O(V + E) time"],
      input: "isBipartite([[1,3],[0,2],[1,3],[0,2]])",
      expectedOutput: "true",
      starter: `function isBipartite(graph) {
  // only checks the component containing vertex 0
  const color = new Array(graph.length).fill(-1);
  color[0] = 0;
  for (const next of graph[0]) if (color[next] === 0) return false;
  return true;
}
`,
      hints: [
        "Try to colour vertices 0 and 1 so that every edge has different colours on its ends.",
        "BFS from an uncoloured vertex: give it colour 0, its neighbours colour 1 − colour[node]. A neighbour that already has the *same* colour proves the graph is not bipartite.",
        "Wrap the BFS in a loop over all vertices so disconnected components are checked too.",
      ],
      tests: [
        { description: "even cycle", call: "isBipartite([[1,3],[0,2],[1,3],[0,2]])", expected: true },
        { description: "triangle", call: "isBipartite([[1,2,3],[0,2],[0,1,3],[0,2]])", expected: false },
        { description: "single vertex", call: "isBipartite([[]])", expected: true },
        { description: "odd cycle in a second component", call: "isBipartite([[1],[0],[3,4],[2,4],[2,3]])", expected: false, hidden: true },
        { description: "isolated vertices and a path", call: "isBipartite([[],[2],[1,3],[2],[]])", expected: true, hidden: true },
        { description: "large even cycle", call: "(() => { const n = 10000; const g = Array.from({ length: n }, (_, i) => [(i + 1) % n, (i + n - 1) % n]); return isBipartite(g); })()", expected: true, hidden: true },
      ],
      solution: `function isBipartite(graph) {
  const n = graph.length;
  const color = new Array(n).fill(-1);
  for (let s = 0; s < n; s++) {
    if (color[s] !== -1) continue;
    color[s] = 0;
    const queue = [s];
    for (let head = 0; head < queue.length; head++) {
      const node = queue[head];
      for (const next of graph[node]) {
        if (color[next] === -1) {
          color[next] = 1 - color[node];
          queue.push(next);
        } else if (color[next] === color[node]) {
          return false;
        }
      }
    }
  }
  return true;
}`,
      explanation: "BFS assigns alternating colours layer by layer. A conflict means an edge joins two vertices at the same parity of distance, i.e. an odd cycle, which can never be two-coloured. The outer loop restarts BFS in every uncoloured component. **Time:** O(V + E). **Space:** O(V).",
    },
    {
      kind: "code",
      id: "graph-rotting-oranges",
      title: "Minutes until every orange rots (multi-source BFS)",
      difficulty: "hard",
      language: "javascript",
      prompt: `A grid contains \`0\` (empty), \`1\` (fresh orange) and \`2\` (rotten orange). Every minute, each fresh orange that is 4-directionally adjacent to a rotten one becomes rotten. Return the **minimum number of minutes** until no fresh orange remains, or \`-1\` if some fresh orange can never rot.

**Constraints**
- 1 ≤ rows, cols ≤ 500
- Do not mutate the input grid.

**Example:** \`orangesRotting([[2,1,1],[1,1,0],[0,1,1]])\` → \`4\``,
      requirements: ["Start BFS from all rotten oranges at once", "Count minutes by BFS layers", "Return 0 when there are no fresh oranges and -1 when some are unreachable"],
      input: "orangesRotting([[2,1,1],[1,1,0],[0,1,1]])",
      expectedOutput: "4",
      starter: `function orangesRotting(grid) {
  // runs a separate search per rotten orange and keeps the maximum: wrong when sources overlap
  return -1;
}
`,
      hints: [
        "All rotten oranges spread at the same time, so they all belong in the queue at minute 0.",
        "Process the queue layer by layer (record the queue length before each minute) or store `[row, col, minute]` in the queue.",
        "Count fresh oranges up front and decrement when one rots; if the count is not 0 at the end, return -1.",
      ],
      tests: [
        { description: "example", call: "orangesRotting([[2,1,1],[1,1,0],[0,1,1]])", expected: 4 },
        { description: "unreachable fresh orange", call: "orangesRotting([[2,1,1],[0,1,1],[1,0,1]])", expected: -1 },
        { description: "no fresh oranges", call: "orangesRotting([[0,2]])", expected: 0 },
        { description: "two sources meet in the middle", call: "orangesRotting([[2,1,1,1,2]])", expected: 2, hidden: true },
        { description: "fresh but no rotten", call: "orangesRotting([[1]])", expected: -1, hidden: true },
        { description: "does not mutate input", call: "(() => { const g = [[2,1],[1,1]]; orangesRotting(g); return g; })()", expected: [[2,1],[1,1]], hidden: true },
        { description: "500 × 500 grid with one source in a corner", call: "(() => { const g = Array.from({ length: 500 }, () => Array(500).fill(1)); g[0][0] = 2; return orangesRotting(g); })()", expected: 998, hidden: true },
      ],
      solution: `function orangesRotting(grid) {
  const rows = grid.length, cols = grid[0].length;
  const state = grid.map((row) => row.slice());
  const queue = [];
  let fresh = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (state[r][c] === 2) queue.push([r, c, 0]);
      else if (state[r][c] === 1) fresh++;
    }
  }
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let minutes = 0;
  for (let head = 0; head < queue.length; head++) {
    const [r, c, t] = queue[head];
    minutes = t;
    for (const [dr, dc] of dirs) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && state[nr][nc] === 1) {
        state[nr][nc] = 2;
        fresh--;
        queue.push([nr, nc, t + 1]);
      }
    }
  }
  return fresh === 0 ? minutes : -1;
}`,
      explanation: "Seeding the queue with every rotten orange makes BFS compute, for each cell, the distance to the *nearest* source in a single pass; the answer is the largest such distance. Marking cells rotten when they are enqueued prevents duplicates. **Time:** O(rows × cols). **Space:** O(rows × cols) for the copy and the queue. Running a BFS per source would cost O(k · rows · cols).",
    },
  ],

  quiz: [
    {
      id: "gt-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the time complexity of BFS on a graph stored as an adjacency list?",
      options: ["O(V)", "O(E)", "O(V + E)", "O(V²)"],
      answer: 2,
      optionNotes: ["Edges must be examined too.", "Isolated vertices still cost time.", null, "That is the cost with an adjacency matrix."],
      explanation: "Every vertex is enqueued once and every adjacency list is scanned once.",
    },
    {
      id: "gt-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "In what order does this BFS visit the vertices?",
      code: { language: "javascript", code: `const g = { 1: [2, 3], 2: [4], 3: [4, 5], 4: [6], 5: [], 6: [] };\nconst seen = new Set([1]);\nconst q = [1];\nfor (let h = 0; h < q.length; h++) {\n  for (const n of g[q[h]]) if (!seen.has(n)) { seen.add(n); q.push(n); }\n}\nconsole.log(q.join(" "));` },
      options: ["1 2 4 6 3 5", "1 2 3 4 5 6", "1 3 5 4 6 2", "1 2 3 4 6 5"],
      answer: 1,
      optionNotes: ["That is a DFS order.", null, null, "5 is discovered (from 3) before 6 (from 4)."],
      explanation: "Layer 0: 1. Layer 1: 2, 3. Layer 2: 4 (from 2), 5 (from 3). Layer 3: 6.",
    },
    {
      id: "gt-q3",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "DFS always finds the shortest path between two vertices in an unweighted graph.",
      answer: false,
      explanation: "DFS follows one branch as deep as possible and may reach the target by a long detour. BFS guarantees shortest paths in unweighted graphs.",
    },
    {
      id: "gt-q4",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which problems are naturally solved with a graph traversal? (Select all that apply)",
      options: [
        "Minimum moves for a knight between two squares on a chessboard",
        "Counting the number of friend groups in a social network",
        "Checking whether a maze has a way out",
        "Finding the median of an unsorted array",
      ],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "That is a selection problem (quickselect or sorting)."],
      explanation: "Knight moves is BFS on an implicit graph of squares; friend groups are connected components; maze escape is reachability.",
    },
    {
      id: "gt-q5",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "This component counter returns the wrong answer for some graphs. Why?",
      code: { language: "javascript", code: `function countComponents(n, adj) {\n  const seen = new Set();\n  let count = 0;\n  function dfs(u) {\n    seen.add(u);\n    for (const v of adj[u]) if (!seen.has(v)) dfs(v);\n  }\n  dfs(0);\n  count++;\n  return count;\n}` },
      options: ["`seen` should be an array", "It only explores the component containing vertex 0; it must loop over all vertices and start a DFS at each unvisited one", "DFS cannot count components; BFS is required", "The recursion has no base case"],
      answer: 1,
      explanation: "Wrap the call: `for (let u = 0; u < n; u++) if (!seen.has(u)) { dfs(u); count++; }`.",
    },
  ],

  recap: [
    "A graph is vertices plus edges; edges can be directed or undirected, weighted or unweighted.",
    "Adjacency lists use O(V + E) memory and suit sparse graphs; matrices use O(V²) and give O(1) edge checks.",
    "BFS uses a queue, explores in layers, and gives shortest paths in unweighted graphs.",
    "DFS uses a stack or recursion and drives components, cycle detection and topological order.",
    "Always keep a visited set; mark on discovery in BFS.",
    "Grids are implicit graphs; multi-source BFS computes distances to the nearest of many sources in one pass.",
  ],

  flashcards: [
    { id: "gt-fc1", kind: "definition", front: "Adjacency list", back: "For each vertex, the list of its neighbours. O(V + E) memory; best for sparse graphs." },
    { id: "gt-fc2", kind: "concept", front: "Why does BFS give shortest paths in unweighted graphs?", back: "It processes vertices in non-decreasing distance order, so the first discovery of a vertex uses the fewest edges." },
    { id: "gt-fc3", kind: "concept", front: "Bipartite graph test", back: "Two-colour with BFS/DFS; an edge between same-coloured vertices means an odd cycle, so not bipartite." },
    { id: "gt-fc4", kind: "mistake", front: "BFS queue with `shift()`", back: "O(n) per dequeue. Use a head index or a ring buffer for O(1)." },
    { id: "gt-fc5", kind: "interview", front: "Multi-source BFS", back: "Enqueue all sources at distance 0; one pass gives each vertex its distance to the nearest source." },
  ],

  references: [
    { label: "Introduction to Algorithms (CLRS), Chapter 20: Elementary Graph Algorithms", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
    { label: "cp-algorithms: Breadth-first search", url: "https://cp-algorithms.com/graph/breadth-first-search.html" },
    { label: "cp-algorithms: Depth-first search", url: "https://cp-algorithms.com/graph/depth-first-search.html" },
  ],
};

export default lesson;
