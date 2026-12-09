import type { Lesson } from "@/types/content";

const DSU = `class DSU {
  constructor(n) {
    this.parent = Array.from({ length: n }, (_, i) => i);
    this.size = new Array(n).fill(1);
    this.count = n;                       // number of disjoint sets
  }
  find(x) {
    while (this.parent[x] !== x) {
      this.parent[x] = this.parent[this.parent[x]]; // path halving
      x = this.parent[x];
    }
    return x;
  }
  union(a, b) {
    let ra = this.find(a), rb = this.find(b);
    if (ra === rb) return false;          // already connected
    if (this.size[ra] < this.size[rb]) [ra, rb] = [rb, ra];
    this.parent[rb] = ra;                 // attach smaller tree under larger
    this.size[ra] += this.size[rb];
    this.count--;
    return true;
  }
}`;

const lesson: Lesson = {
  slug: "union-find-and-minimum-spanning-trees",
  title: "Union-Find (Disjoint Sets) and Minimum Spanning Trees",
  level: "advanced",
  minutes: 55,
  summary: "Track connectivity incrementally with a disjoint-set union structure, and connect every vertex at minimum total cost with Kruskal's and Prim's algorithms.",
  objectives: [
    "Implement union-find with path compression and union by size",
    "Explain why the amortized cost per operation is effectively constant (inverse Ackermann)",
    "Use union-find for dynamic connectivity, component counting and undirected cycle detection",
    "Build a minimum spanning tree with Kruskal's algorithm (sort edges + union-find) and Prim's algorithm (heap)",
    "Choose between BFS/DFS, union-find and MST algorithms for connectivity problems",
  ],
  keyConcepts: ["Disjoint sets", "find and union", "Path compression", "Union by size/rank", "Inverse Ackermann α(n)", "Spanning tree", "Minimum spanning tree", "Cut property", "Kruskal's algorithm", "Prim's algorithm"],

  what: `**Union-find** (also called a **disjoint-set union**, DSU) maintains a collection of non-overlapping sets over elements \`0 … n − 1\` and supports two operations:

- \`find(x)\`: return a canonical **representative** (root) of the set containing x. Two elements are in the same set exactly when their roots are equal.
- \`union(a, b)\`: merge the sets containing a and b.

A **minimum spanning tree (MST)** of a connected, undirected, weighted graph is a subset of V − 1 edges that connects every vertex with the **smallest possible total weight** and contains no cycle. **Kruskal's algorithm** builds it by scanning edges from cheapest to most expensive and keeping an edge only if union-find says it joins two different components. **Prim's algorithm** grows one tree outward from a start vertex using a min-heap.`,

  why: `Many connectivity questions arrive **incrementally**: friendships are added over time, network cables are laid one by one, pixels are merged into regions. Re-running BFS after every change costs O(V + E) each time; union-find answers "are these two connected?" after each merge in near-constant time.

MSTs solve real design problems: laying the cheapest set of cables, pipes or roads that still connects every site, building cluster hierarchies (single-linkage clustering is Kruskal stopped early), approximating the travelling salesman problem, and image segmentation. In interviews, "number of provinces", "redundant connection", "accounts merge" and "min cost to connect all points" are all union-find or MST problems.`,

  how: `### Union-find as a forest

Every set is stored as a tree through a \`parent\` array; a root points to itself. \`find\` walks parent pointers up to the root. \`union\` finds both roots and points one at the other.

Two optimisations make it fast:

1. **Union by size (or rank)**: always attach the smaller tree under the larger one, so trees stay O(log n) tall.
2. **Path compression**: while walking up in \`find\`, re-point visited nodes closer to (or directly at) the root, so later finds are almost free.

Together they give an amortized cost of **O(α(n))** per operation, where α is the inverse Ackermann function, which is at most 4 for any input that fits in the universe.

### Kruskal

Sort edges by weight. For each edge (u, v, w) in that order, if \`union(u, v)\` succeeds (u and v were in different components) add the edge to the tree. Stop after V − 1 edges. **O(E log E)**, dominated by sorting.

### Prim

Start from any vertex. Keep a min-heap of edges leaving the current tree; repeatedly pop the cheapest edge that reaches a vertex not yet in the tree, add that vertex, and push its outgoing edges. **O(E log V)** with a binary heap, or O(V²) with a plain array scan, which is better for dense graphs such as "all pairs of points".`,

  subtopics: [
    {
      title: "find, union and the two optimisations",
      body: `Without optimisations, unions can create a chain (0 ← 1 ← 2 ← … ← n − 1) and \`find\` degrades to O(n). **Union by size** prevents tall trees: a node's depth only increases when its tree is merged into one at least as large, so its set doubles each time and depth is at most log₂ n. **Path compression** flattens the trees during \`find\`. The full version re-points every node on the path at the root (two passes or recursion); **path halving**, used in this lesson, makes every node skip to its grandparent in a single loop. It is iterative (no recursion depth issues) and has the same amortized bound.`,
      code: { language: "javascript", code: `find(x) {\n  while (parent[x] !== x) {\n    parent[x] = parent[parent[x]]; // halve the path\n    x = parent[x];\n  }\n  return x;\n}` },
    },
    {
      title: "Union-find vs BFS/DFS for connectivity",
      body: `| Need | Best tool |
|---|---|
| Components of a fixed graph, once | BFS/DFS, O(V + E) |
| Connectivity while edges are **added** over time | Union-find, O(α(n)) per operation |
| Shortest path or distances | BFS / Dijkstra (union-find knows nothing about paths) |
| Edges are **deleted** over time | Neither directly; process deletions in reverse as additions (offline trick) |
| Cycle detection in an undirected graph | Either; union-find reports the first edge that closes a cycle |

Union-find cannot split sets, and it does not record which path connects two elements: only *whether* they are connected.`,
    },
    {
      title: "The cut property: why greedy MST algorithms are correct",
      body: `Split the vertices into any two groups (a **cut**). The cheapest edge crossing the cut belongs to some MST. Proof sketch: take an MST without that edge; adding it creates a cycle that must cross the cut a second time through a more expensive (or equal) edge; swapping the two gives a spanning tree that is no heavier.

Kruskal applies the property to the cut between the component containing u and everything else; Prim applies it to the cut between the current tree and the rest of the graph. Both are **greedy algorithms** (module 12) whose greedy choice is proven safe by this property. If all edge weights are distinct, the MST is unique.`,
    },
    {
      title: "Kruskal vs Prim in practice",
      body: `- **Kruskal** suits sparse graphs given as an edge list, is short to write, and naturally handles disconnected graphs (it returns a minimum spanning **forest**). Stopping it when k components remain gives single-linkage clustering into k clusters.
- **Prim** with a heap suits adjacency lists; the O(V²) array version suits **complete graphs** (every pair of points is an edge), where Kruskal would first have to materialise and sort V²/2 edges.

Both produce trees with the same total weight; the edges may differ when weights tie.`,
    },
  ],

  syntax: {
    body: "A reusable union-find class with union by size and path halving. `union` returns whether a merge happened, which is exactly what Kruskal and cycle detection need.",
    code: { language: "javascript", code: DSU },
  },

  examples: [
    {
      id: "dsu-basics",
      title: "Union-find: merging friend groups",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `${DSU}

const people = ["Ana", "Ben", "Cai", "Dev", "Eli", "Fay"];
const dsu = new DSU(people.length);
const friendships = [[0, 1], [1, 2], [3, 4]];
for (const [a, b] of friendships) dsu.union(a, b);

console.log("groups:", dsu.count);
console.log("Ana~Cai:", dsu.find(0) === dsu.find(2));
console.log("Ana~Dev:", dsu.find(0) === dsu.find(3));
console.log("merge again:", dsu.union(2, 0));
dsu.union(2, 4);
console.log("groups after Cai-Eli:", dsu.count);`,
      expectedOutput: `groups: 3
Ana~Cai: true
Ana~Dev: false
merge again: false
groups after Cai-Eli: 2`,
      explanation: "Three unions leave three groups: {Ana, Ben, Cai}, {Dev, Eli} and {Fay}. Connectivity checks compare roots. `union(2, 0)` returns false because both are already in one set, which is the signal used for cycle detection. Linking Cai and Eli merges two groups.",
    },
    {
      id: "dsu-cycle",
      title: "Detecting the edge that closes a cycle",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `${DSU}

function firstCycleEdge(n, edges) {
  const dsu = new DSU(n);
  for (const [u, v] of edges) {
    if (!dsu.union(u, v)) return [u, v]; // u and v already connected
  }
  return null;
}

console.log(firstCycleEdge(4, [[0, 1], [1, 2], [2, 3]]));
console.log(firstCycleEdge(4, [[0, 1], [1, 2], [2, 3], [3, 1], [0, 3]]));`,
      expectedOutput: `null
[ 3, 1 ]`,
      explanation: "A path has no cycle. In the second graph, after 0-1, 1-2 and 2-3 all four vertices are one set, so the edge 3-1 joins two vertices with the same root: it closes the cycle 1 → 2 → 3 → 1. Network tools use this to find redundant links.",
    },
    {
      id: "kruskal-mst",
      title: "Kruskal: cheapest cable layout",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `${DSU}

function kruskal(n, edges) {
  const dsu = new DSU(n);
  const tree = [];
  let total = 0;
  for (const [u, v, w] of [...edges].sort((a, b) => a[2] - b[2])) {
    if (dsu.union(u, v)) {
      tree.push([u, v, w]);
      total += w;
      if (tree.length === n - 1) break;
    }
  }
  return tree.length === n - 1 ? { total, tree } : null; // null: disconnected
}

// offices 0..4, [a, b, cost of cable]
const cables = [[0,1,7],[0,3,5],[1,2,8],[1,3,9],[1,4,7],[2,4,5],[3,4,15]];
const { total, tree } = kruskal(5, cables);
console.log("total:", total);
for (const [u, v, w] of tree) console.log(u + "-" + v, w);`,
      expectedOutput: `total: 24
0-3 5
2-4 5
0-1 7
1-4 7`,
      explanation: "Edges are taken cheapest first: 0-3 (5), 2-4 (5), 0-1 (7), 1-4 (7). At that point all five offices are connected (4 = V − 1 edges) so the loop stops; 1-2 (8) would have closed a cycle anyway. The copy `[...edges]` avoids mutating the caller's array.",
    },
    {
      id: "prim-points",
      title: "Real-world: Prim's O(V²) MST over map coordinates",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Connect sensors with the least total wire (Manhattan distance, wires follow streets).
function minWire(points) {
  const n = points.length;
  const inTree = new Array(n).fill(false);
  const best = new Array(n).fill(Infinity); // cheapest edge from the tree to each point
  best[0] = 0;
  let total = 0;
  for (let step = 0; step < n; step++) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!inTree[i] && (u === -1 || best[i] < best[u])) u = i;
    inTree[u] = true;
    total += best[u];
    for (let v = 0; v < n; v++) {
      if (inTree[v]) continue;
      const d = Math.abs(points[u][0] - points[v][0]) + Math.abs(points[u][1] - points[v][1]);
      if (d < best[v]) best[v] = d;
    }
  }
  return total;
}

console.log(minWire([[0, 0], [2, 2], [3, 10], [5, 2], [7, 0]]));`,
      expectedOutput: "20",
      explanation: "Every pair of sensors could be wired, so the graph is complete (E ≈ V²/2). Prim's array version picks the closest outside point in O(V) per step, O(V²) overall, without ever building the edge list. The chosen wires are 0-1 (4), 1-3 (3), 3-4 (4) and 1-2 (9): 20 in total.",
    },
  ],

  visualization: {
    id: "dsa-graph-traversal",
    caption: "Use the traversal view to compare approaches to connectivity: BFS/DFS discover a whole component from one start vertex, whereas union-find merges components edge by edge. Imagine each completed traversal as one union-find set; Kruskal adds edges in weight order and skips any edge whose endpoints the traversal would already reach.",
  },

  internals: `### Why α(n)

Tarjan proved that with both union by rank and path compression, any sequence of m operations on n elements costs O(m · α(n)), and that this bound is tight. α(n) grows so slowly that α(n) ≤ 4 for n below 2^65536, so in practice each operation is constant time. With only one of the two optimisations the bound is O(log n).

### Memory layout

Two flat integer arrays (\`parent\` and \`size\`) are all that is needed. In JavaScript, \`Int32Array\` keeps them compact and avoids boxing; for string keys (emails, account ids) map them to integers with a \`Map\` first, or keep a \`Map<string, string>\` parent table at the cost of hashing on every step.

### Rank vs size

Union by **rank** stores an upper bound on tree height; union by **size** stores the element count. Both give the same bounds. Size is more useful because it answers "how large is x's group?" for free (\`size[find(x)]\`).

### MST algorithm costs

| Algorithm | Time | Best for |
|---|---|---|
| Kruskal | O(E log E) | sparse graphs, edge lists, forests, clustering |
| Prim (binary heap) | O(E log V) | sparse graphs as adjacency lists |
| Prim (array) | O(V²) | dense / complete graphs |

Borůvka's algorithm (merge every component with its cheapest outgoing edge in rounds) parallelises well and is used in distributed and GPU MST implementations.`,

  mistakes: [
    {
      title: "Comparing elements instead of roots",
      explanation: "`parent[a] === parent[b]` is not a connectivity check: after several unions, two elements in the same set can have different direct parents. Always compare `find(a) === find(b)`.",
      wrong: { language: "javascript", code: `if (parent[a] === parent[b]) { /* same set? not necessarily */ }` },
      right: { language: "javascript", code: `if (find(a) === find(b)) { /* same set */ }` },
    },
    {
      title: "Linking elements instead of roots in union",
      explanation: "Setting `parent[a] = b` cuts a off from its old root, silently splitting a set. Union must link the **roots** of both sets.",
      wrong: { language: "javascript", code: `function union(a, b) { parent[a] = b; }` },
      right: { language: "javascript", code: `function union(a, b) {\n  const ra = find(a), rb = find(b);\n  if (ra !== rb) parent[rb] = ra;\n}` },
    },
    {
      title: "Skipping union by size and path compression",
      explanation: "A naive forest can degrade to a linked list, so n finds cost O(n²). On a 10⁵-element chain this is the difference between milliseconds and minutes.",
    },
    {
      title: "Running MST algorithms on directed graphs",
      explanation: "Kruskal and Prim are defined for **undirected** graphs. The directed analogue (minimum spanning arborescence) needs Edmonds' algorithm. For shortest paths, use Dijkstra: an MST does not contain shortest paths between vertices.",
    },
  ],

  bestPractices: [
    "Write union-find once as a small class with union by size and path halving, and have `union` return whether it merged.",
    "Track the number of sets in a counter updated on successful unions instead of recounting roots.",
    "Map non-integer keys (emails, names) to dense integer ids before building the structure.",
    "Use Kruskal for edge lists and sparse graphs; use array-based Prim for complete graphs built from coordinates.",
    "Check that an MST has exactly V − 1 edges; fewer means the graph is disconnected.",
    "Prefer BFS/DFS when the graph is static and you also need paths or distances.",
  ],

  interview: [
    {
      question: "What are path compression and union by rank, and what complexity do they give?",
      answer: "Path compression re-points nodes on a `find` path towards the root so future finds are short; union by rank/size attaches the shorter (smaller) tree under the taller (larger) one so trees stay shallow. Each alone gives O(log n) amortized; together they give O(α(n)) amortized per operation, where α is the inverse Ackermann function (≤ 4 in practice).",
      level: "intermediate",
    },
    {
      question: "How does Kruskal's algorithm work and why is it correct?",
      answer: "Sort edges by weight and add each edge if it connects two different components (checked with union-find), until V − 1 edges are chosen. Correctness follows from the cut property: the cheapest edge crossing any cut is in some MST, and each edge Kruskal accepts is the cheapest edge leaving the component of one of its endpoints. Time O(E log E).",
      level: "intermediate",
    },
    {
      question: "Accounts merge: each account is a name and a list of emails; accounts sharing any email belong to one person. How do you merge them?",
      answer: "Give each email an integer id and union all emails within the same account. Then group emails by `find(id)`, sort each group, and attach the owner name. Union-find handles transitive links (A shares with B, B shares with C) automatically. Time is O(total emails · α) plus sorting the output.",
      level: "advanced",
    },
    {
      question: "Is the shortest path between two vertices always contained in the MST?",
      answer: "No. The MST minimises total edge weight of the tree, not individual path lengths. Example: a triangle with edges A-B = 2, B-C = 2, A-C = 3. The MST is {A-B, B-C} (total 4), so the tree path A → B → C costs 4, while the direct edge A-C costs 3.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "uf-count-components",
      title: "Number of connected components",
      difficulty: "easy",
      language: "javascript",
      prompt: `Given \`n\` vertices labelled \`0 … n − 1\` and a list of undirected \`edges\`, return the number of connected components. Use union-find.

**Constraints**
- 1 ≤ n ≤ 10⁵, 0 ≤ edges.length ≤ 10⁵

**Example:** \`countComponents(5, [[0, 1], [1, 2], [3, 4]])\` → \`2\``,
      requirements: ["Implement find with path compression (or halving)", "Implement union by size or rank", "Return the number of disjoint sets"],
      input: "countComponents(5, [[0, 1], [1, 2], [3, 4]])",
      expectedOutput: "2",
      starter: `function countComponents(n, edges) {
  // counts edges instead of merging sets
  return n - edges.length;
}
`,
      hints: [
        "Start with n sets, one per vertex. Every successful merge reduces the count by one.",
        "A union whose endpoints already share a root must not reduce the count.",
        "Use path halving in find and attach the smaller tree under the larger one so a long chain stays fast.",
      ],
      tests: [
        { description: "example", call: "countComponents(5, [[0, 1], [1, 2], [3, 4]])", expected: 2 },
        { description: "no edges", call: "countComponents(4, [])", expected: 4 },
        { description: "edges forming a cycle", call: "countComponents(4, [[0, 1], [1, 2], [2, 0]])", expected: 2 },
        { description: "duplicate edges", call: "countComponents(3, [[0, 1], [1, 0], [0, 1]])", expected: 2, hidden: true },
        { description: "100000-vertex chain", call: "(() => { const e = []; for (let i = 1; i < 100000; i++) e.push([i - 1, i]); return countComponents(100000, e); })()", expected: 1, hidden: true },
      ],
      solution: `function countComponents(n, edges) {
  const parent = Array.from({ length: n }, (_, i) => i);
  const size = new Array(n).fill(1);
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  let count = n;
  for (const [a, b] of edges) {
    let ra = find(a), rb = find(b);
    if (ra === rb) continue;
    if (size[ra] < size[rb]) [ra, rb] = [rb, ra];
    parent[rb] = ra;
    size[ra] += size[rb];
    count--;
  }
  return count;
}`,
      explanation: "Each vertex starts as its own set and each merge of two different sets reduces the count by exactly one; edges inside a set (cycles, duplicates) change nothing. **Time:** O((V + E) · α(V)). **Space:** O(V). The iterative find handles the 100,000-vertex chain without recursion.",
    },
    {
      kind: "code",
      id: "uf-redundant-connection",
      title: "Redundant connection",
      difficulty: "medium",
      language: "javascript",
      prompt: `A tree with \`n\` vertices labelled \`1 … n\` had **one extra edge** added, creating exactly one cycle. \`edges\` lists the n edges in input order. Return the edge that can be removed so the result is a tree. If several answers exist, return the one that appears **last** in the input.

**Constraints**
- 3 ≤ n ≤ 10⁴; vertices are 1-indexed; there are no repeated edges.

**Example:** \`findRedundantConnection([[1, 2], [1, 3], [2, 3]])\` → \`[2, 3]\``,
      requirements: ["Use union-find over the edges in input order", "Vertices are 1-indexed", "Return the edge as [u, v] exactly as given"],
      input: "findRedundantConnection([[1, 2], [1, 3], [2, 3]])",
      expectedOutput: "[2, 3]",
      starter: `function findRedundantConnection(edges) {
  return edges[0];
}
`,
      hints: [
        "Process edges in order. Before this edge, are u and v already connected?",
        "The first edge whose endpoints already share a root is the one that closes the cycle; since the cycle is unique, it is also the last cycle edge in the input.",
        "Size the parent array n + 1 so 1-indexed vertices can be used directly.",
      ],
      tests: [
        { description: "triangle", call: "findRedundantConnection([[1, 2], [1, 3], [2, 3]])", expected: [2, 3] },
        { description: "cycle in the middle", call: "findRedundantConnection([[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]])", expected: [1, 4] },
        { description: "cycle closed by the last edge", call: "findRedundantConnection([[3, 4], [1, 2], [2, 4], [3, 5], [2, 5]])", expected: [2, 5], hidden: true },
        { description: "long cycle", call: "(() => { const e = []; for (let i = 1; i < 10000; i++) e.push([i, i + 1]); e.push([1, 10000]); return findRedundantConnection(e); })()", expected: [1, 10000], hidden: true },
      ],
      solution: `function findRedundantConnection(edges) {
  const parent = Array.from({ length: edges.length + 1 }, (_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  for (const [u, v] of edges) {
    const ru = find(u), rv = find(v);
    if (ru === rv) return [u, v];
    parent[ru] = rv;
  }
  return [];
}`,
      explanation: "A tree on n vertices has n − 1 edges; the n-th edge must join two vertices that are already connected. Scanning in order, the first such edge closes the only cycle, and every other cycle edge came earlier, so it is also the last removable edge in input order. **Time:** O(n · α(n)) (O(n log n) worst case here because only path halving is used). **Space:** O(n).",
    },
    {
      kind: "code",
      id: "mst-connect-points",
      title: "Minimum cost to connect all points",
      difficulty: "hard",
      language: "javascript",
      prompt: `Given \`points[i] = [x, y]\`, the cost of connecting two points is their **Manhattan distance** \`|x1 − x2| + |y1 − y2|\`. Return the minimum total cost to connect all points so that there is exactly one path between any two (a minimum spanning tree).

**Constraints**
- 1 ≤ points.length ≤ 1000, coordinates in [-10⁶, 10⁶], all points distinct.

**Example:** \`minCostConnectPoints([[0,0],[2,2],[3,10],[5,2],[7,0]])\` → \`20\``,
      requirements: ["Return the MST weight of the complete graph", "Run in O(n²) time (Prim with arrays) or O(n² log n) (Kruskal)", "A single point costs 0"],
      input: "minCostConnectPoints([[0,0],[2,2],[3,10],[5,2],[7,0]])",
      expectedOutput: "20",
      starter: `function minCostConnectPoints(points) {
  // greedy chain in input order: not minimal
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.abs(points[i][0] - points[i - 1][0]) + Math.abs(points[i][1] - points[i - 1][1]);
  }
  return total;
}
`,
      hints: [
        "Every pair of points is an edge: this is a complete graph with about n²/2 edges.",
        "Prim with arrays: keep `best[i]` = cheapest connection from the tree to point i; repeatedly add the closest outside point and update `best` for the rest.",
        "Kruskal also works: generate all pairs, sort by distance, and union until n − 1 edges are taken (slower: O(n² log n)).",
      ],
      tests: [
        { description: "example", call: "minCostConnectPoints([[0,0],[2,2],[3,10],[5,2],[7,0]])", expected: 20 },
        { description: "three points", call: "minCostConnectPoints([[3,12],[-2,5],[-4,1]])", expected: 18 },
        { description: "single point", call: "minCostConnectPoints([[0,0]])", expected: 0 },
        { description: "input order is not the tree", call: "minCostConnectPoints([[0,0],[10,0],[1,0],[11,0]])", expected: 11, hidden: true },
        { description: "1000 points on a line", call: "minCostConnectPoints(Array.from({ length: 1000 }, (_, i) => [(i * 7919) % 1000, 0]))", expected: 999, hidden: true },
      ],
      solution: `function minCostConnectPoints(points) {
  const n = points.length;
  const inTree = new Array(n).fill(false);
  const best = new Array(n).fill(Infinity);
  best[0] = 0;
  let total = 0;
  for (let step = 0; step < n; step++) {
    let u = -1;
    for (let i = 0; i < n; i++) {
      if (!inTree[i] && (u === -1 || best[i] < best[u])) u = i;
    }
    inTree[u] = true;
    total += best[u];
    const [ux, uy] = points[u];
    for (let v = 0; v < n; v++) {
      if (inTree[v]) continue;
      const d = Math.abs(ux - points[v][0]) + Math.abs(uy - points[v][1]);
      if (d < best[v]) best[v] = d;
    }
  }
  return total;
}`,
      explanation: "Prim's algorithm grows one tree; by the cut property the cheapest edge between the tree and the remaining points is always safe to add. With a complete graph, scanning an array of best distances (O(n) per step) beats a heap, giving **O(n²)** time and **O(n)** space without materialising ~500,000 edges.",
    },
  ],

  quiz: [
    {
      id: "uf-q1",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the amortized time per operation of union-find with both path compression and union by rank?",
      options: ["O(1) exactly", "O(α(n)), the inverse Ackermann function", "O(log n)", "O(n)"],
      answer: 1,
      optionNotes: ["Close in practice, but the proven tight bound is α(n).", null, "That is the bound with only one of the two optimisations.", "That is the naive worst case."],
      explanation: "Tarjan's analysis gives O(α(n)) amortized; α(n) ≤ 4 for any realistic n.",
    },
    {
      id: "uf-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Using the lesson's `DSU` class, what does this print?",
      code: { language: "javascript", code: `const d = new DSU(5);\nd.union(0, 1);\nd.union(2, 3);\nd.union(1, 3);\nd.union(0, 2);\nconsole.log(d.count);` },
      options: ["1", "2", "3", "4"],
      answer: 1,
      explanation: "Three successful unions (0-1, 2-3, 1-3) reduce 5 sets to 2: {0, 1, 2, 3} and {4}. The last union finds both in the same set and returns false.",
    },
    {
      id: "uf-q3",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Union-find can efficiently answer \"what is the shortest path between a and b?\"",
      answer: false,
      explanation: "Union-find only records set membership. It answers whether a and b are connected, not how. Use BFS or Dijkstra for paths.",
    },
    {
      id: "uf-q4",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "You must connect 5,000 GPS points with minimum total wire, where any two points can be wired directly. Which approach is most efficient?",
      options: ["Kruskal: build all ~12.5 million edges and sort them", "Prim with an O(V²) array scan", "Dijkstra from point 0", "BFS from point 0"],
      answer: 1,
      optionNotes: ["Correct but O(V² log V) time and O(V²) memory for the edge list.", null, "Dijkstra builds a shortest-path tree, which is not minimum total weight.", "BFS ignores weights."],
      explanation: "For a complete graph, array-based Prim runs in O(V²) = 25 million steps with O(V) memory.",
    },
    {
      id: "uf-q5",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about minimum spanning trees are true? (Select all that apply)",
      options: [
        "An MST of a connected graph with V vertices has exactly V − 1 edges",
        "If all edge weights are distinct, the MST is unique",
        "The MST contains the shortest path between every pair of vertices",
        "The cheapest edge crossing any cut belongs to some MST",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "False: an MST minimises total weight, not pairwise distances.", null],
      explanation: "V − 1 edges, uniqueness with distinct weights, and the cut property are standard facts; shortest paths are a different problem.",
    },
  ],

  recap: [
    "Union-find stores sets as a forest in a `parent` array; `find` returns the root, `union` links two roots.",
    "Union by size plus path compression gives O(α(n)) amortized per operation: effectively constant.",
    "`union` returning false means the endpoints were already connected: the basis of undirected cycle detection.",
    "Use union-find for connectivity under edge additions; BFS/DFS for one-off traversals and paths.",
    "Kruskal: sort edges, keep those that join different components, O(E log E).",
    "Prim: grow one tree with a heap (O(E log V)) or an array scan for complete graphs (O(V²)).",
  ],

  flashcards: [
    { id: "uf-fc1", kind: "definition", front: "Disjoint-set union (union-find)", back: "A structure over n elements supporting `find(x)` (set representative) and `union(a, b)` (merge sets) in near-constant amortized time." },
    { id: "uf-fc2", kind: "concept", front: "Path compression", back: "During `find`, re-point nodes on the path to the root (or to their grandparent, path halving) so later finds are faster." },
    { id: "uf-fc3", kind: "concept", front: "Kruskal's algorithm", back: "Sort edges by weight; add an edge if union-find says its endpoints are in different components; stop at V − 1 edges." },
    { id: "uf-fc4", kind: "interview", front: "Cut property", back: "For any partition of the vertices, the cheapest edge crossing it belongs to some minimum spanning tree." },
    { id: "uf-fc5", kind: "mistake", front: "Checking `parent[a] === parent[b]` for connectivity", back: "Wrong: compare roots with `find(a) === find(b)`." },
  ],

  references: [
    { label: "cp-algorithms: Disjoint Set Union", url: "https://cp-algorithms.com/data_structures/disjoint_set_union.html" },
    { label: "cp-algorithms: Kruskal's algorithm with DSU", url: "https://cp-algorithms.com/graph/mst_kruskal_with_dsu.html" },
    { label: "cp-algorithms: Prim's algorithm", url: "https://cp-algorithms.com/graph/mst_prim.html" },
    { label: "Introduction to Algorithms (CLRS), Chapter 19: Data Structures for Disjoint Sets", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
  ],
};

export default lesson;
