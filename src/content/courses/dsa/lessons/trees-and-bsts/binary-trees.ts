import type { Lesson } from "@/types/content";

const TREE_HELPERS = `class TreeNode {
  constructor(val, left = null, right = null) {
    this.val = val;
    this.left = left;
    this.right = right;
  }
}

// Builds a tree from a level-order array where null marks a missing child,
// e.g. [3, 9, 20, null, null, 15, 7] (the format LeetCode uses).
function buildTree(values) {
  if (!values.length || values[0] === null) return null;
  const root = new TreeNode(values[0]);
  const queue = [root];
  let head = 0;
  let i = 1;
  while (i < values.length) {
    const node = queue[head++];
    if (values[i] !== null && values[i] !== undefined) {
      node.left = new TreeNode(values[i]);
      queue.push(node.left);
    }
    i++;
    if (i < values.length && values[i] !== null && values[i] !== undefined) {
      node.right = new TreeNode(values[i]);
      queue.push(node.right);
    }
    i++;
  }
  return root;
}
`;

const lesson: Lesson = {
  slug: "binary-trees",
  title: "Binary Trees: Terminology, Traversals and Tree Recursion",
  level: "intermediate",
  minutes: 55,
  summary: "Learn tree vocabulary, represent binary trees with nodes, traverse them depth-first (pre/in/post-order) and breadth-first, and solve height, diameter, path-sum, LCA and serialization problems.",
  objectives: [
    "Use tree terminology precisely: root, leaf, depth, height, subtree, full, complete, perfect, balanced",
    "Implement pre-order, in-order, post-order and level-order traversals recursively and iteratively",
    "Solve tree problems by deciding what each recursive call returns and what it combines",
    "Compute height, diameter, maximum path sum and lowest common ancestor in O(n)",
    "Serialize and deserialize a binary tree unambiguously",
  ],
  keyConcepts: ["Root, leaf, depth, height", "Full / complete / perfect / balanced", "Pre-order, in-order, post-order", "Level-order (BFS)", "Return value vs global best", "Lowest common ancestor", "Serialization with null markers"],

  what: `A **tree** is a hierarchical structure of **nodes** connected by edges, with one **root** and no cycles: every node except the root has exactly one **parent**. Nodes without children are **leaves**. A **binary tree** restricts every node to at most two children, called **left** and **right**.

Key vocabulary:

- **Depth** of a node: number of edges from the root to it (the root has depth 0).
- **Height** of a tree: number of edges (or, in many interview problems, number of *levels*) on the longest root-to-leaf path. Always check which convention a problem uses.
- **Subtree**: a node together with all of its descendants. Every subtree of a binary tree is itself a binary tree, which is why tree algorithms are naturally recursive.

General (n-ary) trees allow any number of children per node; they model file systems, the DOM and org charts. Binary trees are the building block for binary search trees (next lesson), heaps and expression trees.`,

  why: `Hierarchies are everywhere in production software: the DOM and React component trees, JSON and YAML documents, abstract syntax trees in compilers, Babel and ESLint, file systems, comment threads, category menus and organisation charts. Databases index data with B-trees, routers match URLs with prefix trees, and schedulers use heaps, which are binary trees stored in arrays.

Tree questions are also the most common category in coding interviews because they test whether you can think recursively: define what a function returns for a subtree and combine the answers of the two children.`,

  how: `A binary tree node stores a value plus references to its left and right children (\`null\` when absent). Algorithms walk the tree in one of two families:

1. **Depth-first (DFS)**: go as deep as possible before backtracking. The three orders differ only in *when* you visit the node relative to its children: **pre-order** (node, left, right), **in-order** (left, node, right) and **post-order** (left, right, node). DFS uses the call stack (or an explicit stack): O(h) extra space for height h.
2. **Breadth-first (BFS / level-order)**: visit nodes level by level using a **queue**: O(w) extra space for maximum width w.

Most tree problems follow one template: \`solve(node)\` returns an answer for the subtree rooted at \`node\`, computed from \`solve(node.left)\` and \`solve(node.right)\`. The empty tree (\`null\`) is the base case. Every node is visited once, so these algorithms are O(n) time.`,

  subtopics: [
    {
      title: "Shapes: full, complete, perfect and balanced",
      body: `- **Full** (proper): every node has 0 or 2 children.
- **Complete**: every level is completely filled except possibly the last, which is filled from left to right. Heaps are complete trees, which lets them live in an array (Module 10).
- **Perfect**: all internal nodes have two children and all leaves are on the same level: exactly 2^(h+1) − 1 nodes for height h (in edges).
- **Balanced** (height-balanced): for every node, the heights of the left and right subtrees differ by at most 1. Height is then O(log n), which keeps operations fast.
- **Degenerate** (skewed): every node has one child. The tree is effectively a linked list with height n − 1.

A tree with n nodes has exactly n − 1 edges, and its height is between ⌊log₂ n⌋ and n − 1.`,
    },
    {
      title: "Representations: linked nodes, arrays and n-ary children",
      body: `The usual representation is a node object with \`left\`/\`right\` pointers. A **complete** binary tree can instead be stored in an array: the children of index i are at 2i + 1 and 2i + 2, and its parent is at ⌊(i − 1) / 2⌋. No pointers are needed, which is how binary heaps work.

General trees store a \`children\` array. Interview inputs often arrive as a **level-order array with nulls** (\`[3, 9, 20, null, null, 15, 7]\`); the exercises in this lesson include a \`buildTree\` helper that converts this format into linked nodes.`,
      code: {
        language: "javascript",
        code: `// General (n-ary) tree: an org chart
const org = {
  name: "CEO",
  children: [
    { name: "CTO", children: [{ name: "Dev", children: [] }] },
    { name: "CFO", children: [] },
  ],
};

function headcount(node) {
  return 1 + node.children.reduce((sum, child) => sum + headcount(child), 0);
}
headcount(org); // 4`,
      },
    },
    {
      title: "Depth-first traversals: pre-order, in-order, post-order",
      body: `- **Pre-order** visits a node before its subtrees: use it to copy or serialize a tree (the root comes first, so a reader can rebuild top-down) and to print indented outlines.
- **In-order** visits left subtree, node, right subtree: in a binary *search* tree this yields keys in sorted order.
- **Post-order** visits children before the node: use it when a node's answer depends on its children's answers (heights, sizes, freeing memory, evaluating expression trees, computing folder sizes).

Recursive versions are three lines each. Iterative versions replace the call stack with an explicit stack, which avoids stack overflow on very deep (skewed) trees.`,
      code: {
        language: "javascript",
        code: `// Iterative pre-order with an explicit stack.
function preorderIterative(root) {
  const out = [];
  const stack = root ? [root] : [];
  while (stack.length) {
    const node = stack.pop();
    out.push(node.val);
    if (node.right) stack.push(node.right); // push right first
    if (node.left) stack.push(node.left);   // so left is popped first
  }
  return out;
}`,
      },
    },
    {
      title: "Breadth-first (level-order) traversal",
      body: `BFS processes the tree one level at a time with a FIFO queue: dequeue a node, record it, enqueue its children. To group values by level, process the queue in batches of its current size (or swap in a fresh array per level). Level-order answers "per level" questions: right-side view, level averages, zigzag order, minimum depth (the first leaf found by BFS is the shallowest, so BFS can stop early, unlike DFS).

Remember from Module 5 that \`Array.prototype.shift()\` is O(n); use a head index or a per-level array instead.`,
    },
    {
      title: "Return a value, track a global best",
      body: `Harder tree problems need two different quantities per node:

- what the node **returns to its parent** (a path that can still be extended upwards, so it may only use one child), and
- the **best answer that passes through the node** (which may combine both children, but then cannot be extended).

Diameter and maximum path sum both follow this pattern: return the best one-sided height or gain, and update an outer \`best\` variable with the two-sided value. Confusing the two is the classic bug in these problems.`,
    },
    {
      title: "Lowest common ancestor and serialization",
      body: `The **lowest common ancestor (LCA)** of nodes p and q is the deepest node that has both as descendants (a node counts as its own descendant). Post-order recursion solves it in O(n): return a node if it is p or q; if both the left and right calls return something, the current node is the LCA; otherwise pass up whichever side found something.

**Serialization** turns a tree into a string (to store it, send it over the network, or cache it). A single traversal order is ambiguous on its own (many trees share the same in-order sequence), but pre-order **with explicit null markers** uniquely determines the tree and can be rebuilt in one pass.`,
    },
  ],

  syntax: {
    body: "A binary tree node and the general shape of a recursive tree algorithm.",
    code: {
      language: "javascript",
      code: `class TreeNode {
  constructor(val, left = null, right = null) {
    this.val = val;
    this.left = left;
    this.right = right;
  }
}

function solve(node) {
  if (node === null) return BASE;     // empty subtree
  const left = solve(node.left);      // answer for the left subtree
  const right = solve(node.right);    // answer for the right subtree
  return combine(node.val, left, right);
}`,
    },
  },

  examples: [
    {
      id: "dfs-orders",
      title: "Pre-order, in-order and post-order on the same tree",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `class TreeNode {
  constructor(val, left = null, right = null) {
    this.val = val;
    this.left = left;
    this.right = right;
  }
}

//        1
//       / \\
//      2   3
//     / \\   \\
//    4   5   6
const root = new TreeNode(1,
  new TreeNode(2, new TreeNode(4), new TreeNode(5)),
  new TreeNode(3, null, new TreeNode(6)));

function preorder(node, out = []) {
  if (!node) return out;
  out.push(node.val);          // node first
  preorder(node.left, out);
  preorder(node.right, out);
  return out;
}
function inorder(node, out = []) {
  if (!node) return out;
  inorder(node.left, out);
  out.push(node.val);          // node between children
  inorder(node.right, out);
  return out;
}
function postorder(node, out = []) {
  if (!node) return out;
  postorder(node.left, out);
  postorder(node.right, out);
  out.push(node.val);          // node last
  return out;
}

console.log("pre ", preorder(root));
console.log("in  ", inorder(root));
console.log("post", postorder(root));`,
      expectedOutput: `pre  [ 1, 2, 4, 5, 3, 6 ]
in   [ 4, 2, 5, 1, 3, 6 ]
post [ 4, 5, 2, 6, 3, 1 ]`,
      explanation: "The three functions are identical except for where `out.push(node.val)` sits. Pre-order starts with the root, post-order ends with it, and in-order places the root between its left and right subtrees. Each visits every node once: O(n) time and O(h) stack space.",
    },
    {
      id: "level-order",
      title: "Level-order traversal, height and right-side view",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class TreeNode {
  constructor(val, left = null, right = null) {
    this.val = val; this.left = left; this.right = right;
  }
}
const root = new TreeNode(1,
  new TreeNode(2, new TreeNode(4), new TreeNode(5, new TreeNode(7))),
  new TreeNode(3, null, new TreeNode(6)));

function levelOrder(root) {
  if (!root) return [];
  const levels = [];
  let queue = [root];
  while (queue.length) {
    const next = [];
    const values = [];
    for (const node of queue) {          // everything in queue is one level
      values.push(node.val);
      if (node.left) next.push(node.left);
      if (node.right) next.push(node.right);
    }
    levels.push(values);
    queue = next;
  }
  return levels;
}

const levels = levelOrder(root);
console.log(levels);
console.log("height (levels):", levels.length);
console.log("right side view:", levels.map((level) => level.at(-1)));`,
      expectedOutput: `[ [ 1 ], [ 2, 3 ], [ 4, 5, 6 ], [ 7 ] ]
height (levels): 4
right side view: [ 1, 3, 6, 7 ]`,
      explanation: "Each loop iteration consumes exactly one level and builds the next one, so no `shift()` is needed and grouping by level is free. Many problems are one-liners on top of this: the number of levels is the height, the last value per level is what you see from the right, and averaging each level gives level averages. Time O(n), space O(w) for the widest level.",
    },
    {
      id: "iterative-inorder-diameter",
      title: "Iterative in-order and the diameter of a tree",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class TreeNode {
  constructor(val, left = null, right = null) {
    this.val = val; this.left = left; this.right = right;
  }
}
//          1
//         / \\
//        2   3
//       / \\
//      4   5
//     /     \\
//    8       9
const root = new TreeNode(1,
  new TreeNode(2,
    new TreeNode(4, new TreeNode(8)),
    new TreeNode(5, null, new TreeNode(9))),
  new TreeNode(3));

// Iterative in-order: walk left pushing nodes, pop, visit, go right.
function inorderIterative(root) {
  const out = [];
  const stack = [];
  let node = root;
  while (node || stack.length) {
    while (node) {
      stack.push(node);
      node = node.left;
    }
    node = stack.pop();
    out.push(node.val);
    node = node.right;
  }
  return out;
}

// Diameter: longest path (in edges) between any two nodes.
// Post-order: each call returns its height, and updates the best
// path that "bends" at the current node.
function diameter(root) {
  let best = 0;
  function height(node) {
    if (!node) return 0;
    const l = height(node.left);
    const r = height(node.right);
    best = Math.max(best, l + r);
    return 1 + Math.max(l, r);
  }
  height(root);
  return best;
}

console.log(inorderIterative(root));
console.log("diameter:", diameter(root));`,
      expectedOutput: `[ 8, 4, 2, 5, 9, 1, 3 ]
diameter: 4`,
      explanation: "The iterative in-order keeps the path of unfinished ancestors on an explicit stack, so it never overflows on deep trees. The diameter (8 → 4 → 2 → 5 → 9, four edges) does **not** pass through the root; this is why the function tracks a global `best` while each call returns only its one-sided height. Both run in O(n) time.",
    },
    {
      id: "serialize-deserialize",
      title: "Real-world: serializing a tree for storage or the network",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `class TreeNode {
  constructor(val, left = null, right = null) {
    this.val = val; this.left = left; this.right = right;
  }
}

// Pre-order with "#" markers for missing children makes the shape unambiguous.
function serialize(root) {
  const parts = [];
  (function walk(node) {
    if (!node) { parts.push("#"); return; }
    parts.push(String(node.val));
    walk(node.left);
    walk(node.right);
  })(root);
  return parts.join(",");
}

function deserialize(data) {
  const tokens = data.split(",");
  let i = 0;
  function build() {
    const token = tokens[i++];
    if (token === "#") return null;
    const node = new TreeNode(Number(token));
    node.left = build();   // same order as serialize: node, left, right
    node.right = build();
    return node;
  }
  return build();
}

const tree = new TreeNode(1, new TreeNode(2), new TreeNode(3, new TreeNode(4), new TreeNode(5)));
const wire = serialize(tree);
console.log(wire);
const copy = deserialize(wire);
console.log(serialize(copy) === wire, copy.right.left.val);
console.log(serialize(null));`,
      expectedOutput: `1,2,#,#,3,4,#,#,5,#,#
true 4
#`,
      explanation: "Caches, undo stacks and network protocols need trees as flat strings. Pre-order with null markers is self-delimiting: the reader consumes tokens in the same order the writer produced them, so one shared index rebuilds the exact shape in O(n). A tree with n nodes produces n + 1 null markers. In practice `JSON.stringify` on nested objects does the same job for plain data; this technique matters when you control the format or need it compact.",
    },
  ],

  visualization: {
    id: "dsa-bst",
    caption: "Use the **Pre-order**, **In-order** and **Post-order** buttons and watch the output row fill: the same tree yields three different sequences depending on when each node is visited relative to its children. Load the **Balanced** and **Sorted (degenerate)** presets and compare the height counter: DFS stack space is proportional to that height.",
  },

  internals: `### What the call stack does during DFS

A recursive traversal pushes one frame per node on the current root-to-node path. At any moment the stack holds exactly the ancestors of the node being visited, so the extra space is O(h): O(log n) for a balanced tree, O(n) for a skewed one. A skewed tree of 100,000 nodes will throw \`RangeError: Maximum call stack size exceeded\` with recursive DFS in V8; the iterative versions use a heap-allocated array instead and only fail when memory runs out.

### Why BFS needs a queue and DFS a stack

DFS must return to the *most recently* discovered unfinished node (LIFO), BFS to the *earliest* discovered one (FIFO). Swapping the data structure in the same loop turns one traversal into the other, which is exactly how graph BFS and DFS work in Module 11. For a perfect tree the last level holds about n/2 nodes, so BFS can use O(n) memory while DFS uses O(log n).

### Morris traversal (O(1) extra space)

In-order traversal can run without a stack by temporarily making the rightmost node of each left subtree point back to its ancestor ("threading"), then removing the link on the second visit. It is O(n) time and O(1) space, but mutates the tree while it runs, so it is unsafe with concurrent readers. It is mostly an interview curiosity.

### Memory layout

Each node in V8 is a small heap object (val, left, right plus a hidden-class pointer, around 32 bytes on a 64-bit build with pointer compression). Pointer-chasing between scattered objects is cache-unfriendly, which is why performance-critical trees (B-trees, heaps) pack many keys or whole levels into contiguous arrays.`,

  mistakes: [
    {
      title: "Mixing up 'height in edges' and 'height in levels'",
      explanation: "A single node has height 0 in edges but 1 in levels. Returning 0 for null and 1 + max(...) for a node counts levels; returning -1 for null counts edges. Read the problem statement and keep the convention consistent, or you will be off by one.",
    },
    {
      title: "Returning the two-sided value to the parent",
      explanation: "In diameter and path-sum problems, a parent can extend only a one-sided path. Returning `left + right` (or `node.val + left + right`) instead of the larger side builds paths that fork, which are not valid paths.",
      wrong: { language: "javascript", code: `function gain(node) {\n  if (!node) return 0;\n  const l = gain(node.left), r = gain(node.right);\n  best = Math.max(best, node.val + l + r);\n  return node.val + l + r; // a path cannot fork upwards\n}` },
      right: { language: "javascript", code: `function gain(node) {\n  if (!node) return 0;\n  const l = Math.max(0, gain(node.left));\n  const r = Math.max(0, gain(node.right));\n  best = Math.max(best, node.val + l + r);\n  return node.val + Math.max(l, r);\n}` },
    },
    {
      title: "Using queue.shift() for BFS on large trees",
      explanation: "`shift()` re-indexes the whole array on every call, turning BFS into O(n²) for wide trees. Use a head index, a ring-buffer queue from Module 5, or a fresh array per level.",
      wrong: { language: "javascript", code: `while (queue.length) {\n  const node = queue.shift(); // O(n) each time\n  ...\n}` },
      right: { language: "javascript", code: `for (let head = 0; head < queue.length; head++) {\n  const node = queue[head];   // O(1)\n  if (node.left) queue.push(node.left);\n  if (node.right) queue.push(node.right);\n}` },
    },
    {
      title: "Recomputing height inside a recursive check",
      explanation: "Checking 'is balanced' by calling a separate `height()` at every node visits each node once per ancestor: O(n log n) on balanced trees and O(n²) on skewed ones. Compute height and balance in the same post-order pass (return -1 as a 'not balanced' sentinel).",
    },
  ],

  bestPractices: [
    "Before coding, write one sentence: \"`solve(node)` returns … for the subtree rooted at node.\" Handle `null` first.",
    "Choose the traversal by dependency: post-order when a node needs its children's results, pre-order when children need the parent's (depth, path so far), BFS for anything 'per level' or 'nearest'.",
    "Pass accumulators (an output array, the current depth) as parameters instead of concatenating arrays at every level.",
    "Use an explicit stack or queue when the tree can be deep or unbalanced (user-provided data, linked-list-shaped inputs).",
    "Separate what a call returns from the global answer it updates when paths can bend at a node.",
    "State complexity as O(n) time and O(h) space for DFS, O(w) space for BFS, and mention the skewed worst case.",
  ],

  interview: [
    {
      question: "When would you choose BFS over DFS on a tree?",
      answer: "BFS when the question is about levels or the *nearest* something: level averages, right-side view, minimum depth (BFS can stop at the first leaf). DFS when the answer is built from subtree results (height, sums, validation) or when memory matters on wide trees: DFS uses O(h), BFS O(w), and the last level of a balanced tree holds about half the nodes.",
      level: "intermediate",
    },
    {
      question: "Can you rebuild a binary tree from its in-order traversal alone?",
      answer: "No: many trees share the same in-order sequence. In-order **plus** pre-order (or post-order) uniquely determines a tree with distinct values: the first pre-order value is the root, and its position in the in-order sequence splits the left and right subtrees. Alternatively, a single traversal with explicit null markers is enough.",
      level: "intermediate",
    },
    {
      question: "How do you find the lowest common ancestor of two nodes in a binary tree, and what is the complexity?",
      answer: "Post-order recursion: return the node if it is null, p or q. Recurse left and right; if both return non-null, the current node is the LCA; otherwise return the non-null side. Every node is visited once: O(n) time and O(h) space. In a BST you can do better (O(h)) by walking down from the root while both values are on the same side.",
      level: "intermediate",
    },
    {
      question: "Explain why the diameter of a tree might not pass through the root.",
      answer: "The diameter is the longest path between any two nodes. If one subtree is very deep and bushy while the other is tiny, the longest path can lie entirely inside the deep subtree, bending at some internal node. That is why the algorithm considers `leftHeight + rightHeight` at every node and keeps a global maximum, rather than only computing it at the root.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "bt-max-depth",
      title: "Maximum depth of a binary tree",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`maxDepth(root)\` that returns the number of **levels** in a binary tree (the number of nodes on the longest root-to-leaf path). An empty tree (\`null\`) has depth 0.

The starter includes \`TreeNode\` and \`buildTree\`, which builds a tree from a level-order array with \`null\` for missing children. Keep them: the tests use them.

**Constraints**
- 0 ≤ number of nodes ≤ 10⁴
- The tree may be completely skewed (depth up to a few thousand).

**Example:** \`maxDepth(buildTree([3, 9, 20, null, null, 15, 7]))\` → \`3\``,
      requirements: ["Return 0 for an empty tree", "Visit each node at most once", "Count levels, not edges"],
      input: "maxDepth(buildTree([3, 9, 20, null, null, 15, 7]))",
      expectedOutput: "3",
      starter: `${TREE_HELPERS}
function maxDepth(root) {
  return 0;
}
`,
      hints: [
        "The depth of a tree is 1 (for the root) plus the depth of its deeper subtree.",
        "Base case: `null` has depth 0. Recursive case: `1 + Math.max(maxDepth(root.left), maxDepth(root.right))`.",
        "Alternatively, BFS level by level and count the levels.",
      ],
      tests: [
        { description: "example tree", call: "maxDepth(buildTree([3, 9, 20, null, null, 15, 7]))", expected: 3 },
        { description: "right-leaning tree", call: "maxDepth(buildTree([1, null, 2]))", expected: 2 },
        { description: "single node", call: "maxDepth(buildTree([1]))", expected: 1 },
        { description: "empty tree", call: "maxDepth(null)", expected: 0, hidden: true },
        { description: "skewed tree of 3000 nodes", call: "(() => { let r = null; for (let i = 0; i < 3000; i++) { const n = new TreeNode(i); n.left = r; r = n; } return maxDepth(r); })()", expected: 3000, hidden: true },
      ],
      solution: `${TREE_HELPERS}
function maxDepth(root) {
  if (!root) return 0;
  return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
}`,
      explanation: "Post-order recursion: a subtree's depth depends on its children's depths. Each node is visited once. **Time:** O(n). **Space:** O(h) for the recursion, which is O(n) for a skewed tree; for trees deeper than roughly 10,000 levels, switch to iterative BFS (count levels) to avoid a stack overflow.",
    },
    {
      kind: "code",
      id: "bt-lca",
      title: "Lowest common ancestor",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`lowestCommonAncestor(root, p, q)\` that returns the **value** of the lowest common ancestor of the nodes with values \`p\` and \`q\`. The LCA is the deepest node that has both p and q as descendants, where a node is a descendant of itself.

All values are unique, and p and q are guaranteed to exist in the tree. The tree is a plain binary tree (not a BST), so values are in no particular order.

**Constraints**
- 1 ≤ number of nodes ≤ 10⁵, tree height ≤ 3,000
- Aim for O(n) time and a single traversal.

**Example:** for \`buildTree([3, 5, 1, 6, 2, 0, 8, null, null, 7, 4])\`: LCA(5, 1) = 3, LCA(5, 4) = 5.`,
      requirements: ["Return the LCA's value", "Handle p === q and the case where one node is an ancestor of the other", "O(n) time"],
      input: "lowestCommonAncestor(buildTree([3, 5, 1, 6, 2, 0, 8, null, null, 7, 4]), 5, 1)",
      expectedOutput: "3",
      starter: `${TREE_HELPERS}
function lowestCommonAncestor(root, p, q) {
  return root ? root.val : null;
}
`,
      hints: [
        "Think about what a recursive call could return for a subtree: whether it contains p, q, or both.",
        "Return the node itself if it is null, p or q. Otherwise recurse into both children.",
        "If both recursive calls return a node, p and q are on different sides, so the current node is the LCA. Otherwise return the non-null side.",
      ],
      tests: [
        { description: "nodes in different subtrees of the root", call: "lowestCommonAncestor(buildTree([3, 5, 1, 6, 2, 0, 8, null, null, 7, 4]), 5, 1)", expected: 3 },
        { description: "one node is the ancestor of the other", call: "lowestCommonAncestor(buildTree([3, 5, 1, 6, 2, 0, 8, null, null, 7, 4]), 5, 4)", expected: 5 },
        { description: "deep nodes in the left subtree", call: "lowestCommonAncestor(buildTree([3, 5, 1, 6, 2, 0, 8, null, null, 7, 4]), 6, 4)", expected: 5 },
        { description: "far apart leaves", call: "lowestCommonAncestor(buildTree([3, 5, 1, 6, 2, 0, 8, null, null, 7, 4]), 7, 8)", expected: 3, hidden: true },
        { description: "p equals q in a single-node tree", call: "lowestCommonAncestor(buildTree([1]), 1, 1)", expected: 1, hidden: true },
        { description: "skewed chain", call: "lowestCommonAncestor(buildTree([1, 2, null, 3, null, 4]), 4, 3)", expected: 3, hidden: true },
      ],
      solution: `${TREE_HELPERS}
function lowestCommonAncestor(root, p, q) {
  function walk(node) {
    if (!node || node.val === p || node.val === q) return node;
    const left = walk(node.left);
    const right = walk(node.right);
    if (left && right) return node; // p and q split here
    return left ?? right;           // pass up whatever was found
  }
  const lca = walk(root);
  return lca ? lca.val : null;
}`,
      explanation: "Each call reports which target (if any) it found in its subtree. The first node where both sides report a find is where the paths to p and q diverge: the LCA. If a node is itself p (or q), returning it immediately is correct because the other target is either below it (so it is the LCA) or elsewhere (so a higher node will combine both sides). **Time:** O(n), each node visited at most once. **Space:** O(h) recursion.",
    },
    {
      kind: "code",
      id: "bt-max-path-sum",
      title: "Binary tree maximum path sum",
      difficulty: "hard",
      language: "javascript",
      prompt: `A **path** is a sequence of nodes where each adjacent pair is connected by an edge; a node appears at most once and the path does not need to pass through the root. Write \`maxPathSum(root)\` that returns the maximum sum of node values over all **non-empty** paths.

Values can be negative, so the best path may be a single node.

**Constraints**
- 1 ≤ number of nodes ≤ 3 · 10⁴, -1000 ≤ value ≤ 1000
- O(n) time required.

**Examples:**
- \`buildTree([1, 2, 3])\` → \`6\` (2 → 1 → 3)
- \`buildTree([-10, 9, 20, null, null, 15, 7])\` → \`42\` (15 → 20 → 7)`,
      requirements: ["Paths can start and end at any node", "Handle all-negative trees", "Single post-order pass"],
      input: "maxPathSum(buildTree([-10, 9, 20, null, null, 15, 7]))",
      expectedOutput: "42",
      starter: `${TREE_HELPERS}
function maxPathSum(root) {
  let sum = 0;
  (function walk(node) {
    if (!node) return;
    sum += node.val;
    walk(node.left);
    walk(node.right);
  })(root);
  return sum;
}
`,
      hints: [
        "For every node, consider the best path that has this node as its highest point: node.val plus the best downward path from the left and from the right.",
        "A recursive helper should return the best *downward* path starting at the node (it can use only one child), so the parent can extend it.",
        "Ignore negative contributions with `Math.max(0, gain(child))`, and start the global best at `-Infinity` so all-negative trees work.",
      ],
      tests: [
        { description: "small tree", call: "maxPathSum(buildTree([1, 2, 3]))", expected: 6 },
        { description: "best path avoids the root", call: "maxPathSum(buildTree([-10, 9, 20, null, null, 15, 7]))", expected: 42 },
        { description: "single negative node", call: "maxPathSum(buildTree([-3]))", expected: -3 },
        { description: "skip a negative child", call: "maxPathSum(buildTree([2, -1]))", expected: 2, hidden: true },
        { description: "all negative: pick the largest single node", call: "maxPathSum(buildTree([-2, -1]))", expected: -1, hidden: true },
        { description: "larger tree", call: "maxPathSum(buildTree([5, 4, 8, 11, null, 13, 4, 7, 2, null, null, null, 1]))", expected: 48, hidden: true },
        { description: "root alone beats paths through negative children", call: "maxPathSum(buildTree([10, -20, -30, 5, 6]))", expected: 10, hidden: true },
      ],
      solution: `${TREE_HELPERS}
function maxPathSum(root) {
  let best = -Infinity;
  function gain(node) {
    if (!node) return 0;
    const left = Math.max(0, gain(node.left));   // drop negative branches
    const right = Math.max(0, gain(node.right));
    best = Math.max(best, node.val + left + right); // path bending here
    return node.val + Math.max(left, right);        // extendable upwards
  }
  gain(root);
  return best;
}`,
      explanation: "Every path has a unique highest node. At that node the path is `val + bestDown(left) + bestDown(right)`, with negative branches dropped. The helper returns the best *one-sided* downward path so the parent can extend it, while the two-sided value only updates the global maximum. **Time:** O(n), one post-order pass. **Space:** O(h) recursion.",
    },
  ],

  quiz: [
    {
      id: "bt-q1",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "For the tree below, what is the **post-order** traversal?",
      code: { language: "text", code: `      A\n     / \\\n    B   C\n   /   / \\\n  D   E   F` },
      options: ["A B D C E F", "D B A E C F", "D B E F C A", "A B C D E F"],
      answer: 2,
      optionNotes: ["That is pre-order.", "That is in-order.", null, "That is level-order."],
      explanation: "Post-order visits left subtree, right subtree, then the node: D B (left of A), E F C (right of A), then A.",
    },
    {
      id: "bt-q2",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the worst-case extra space of a recursive DFS on a binary tree with n nodes?",
      options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
      answer: 2,
      explanation: "Space is O(h). A skewed tree has height n − 1, so the worst case is O(n). For balanced trees it is O(log n).",
    },
    {
      id: "bt-q3",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements are true? (Select all that apply)",
      options: [
        "Every perfect binary tree is also complete and full",
        "A complete binary tree can be stored in an array without pointers",
        "A tree with n nodes has n edges",
        "The in-order traversal alone uniquely determines a binary tree",
      ],
      answers: [0, 1],
      optionNotes: [null, null, "A tree with n nodes has n − 1 edges: one per non-root node.", "Different shapes can share an in-order sequence; you also need pre- or post-order (or null markers)."],
      explanation: "Perfect trees satisfy both stronger definitions. Complete trees map to arrays via indices 2i + 1 and 2i + 2.",
    },
    {
      id: "bt-q4",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "This function should return the diameter (longest path, in edges). Why does it return a wrong answer for some trees?",
      code: { language: "javascript", code: `function diameter(root) {\n  function height(n) {\n    if (!n) return 0;\n    return 1 + Math.max(height(n.left), height(n.right));\n  }\n  if (!root) return 0;\n  return height(root.left) + height(root.right);\n}` },
      options: [
        "The base case should return -1",
        "It only considers paths that bend at the root; the longest path may lie inside one subtree",
        "Math.max should be Math.min",
        "It visits nodes in the wrong order",
      ],
      answer: 1,
      explanation: "The longest path can bend at any node. Track the best `left + right` at every node during one post-order pass.",
    },
    {
      id: "bt-q5",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Level-order traversal of a tree is breadth-first search. Which data structure does it use to hold the nodes waiting to be visited? (one word)",
      accepted: ["queue", "a queue", "fifo queue"],
      explanation: "BFS needs FIFO order so that all nodes of one level are visited before any node of the next: a queue.",
    },
  ],

  recap: [
    "A tree has one root, no cycles and n − 1 edges; a binary tree node has at most two children.",
    "Depth is measured from the root; height is the longest root-to-leaf path. Check whether edges or levels are counted.",
    "Pre-order, in-order and post-order differ only in when the node is visited; level-order uses a queue.",
    "Tree recursion: define what `solve(node)` returns, handle null, combine left and right. O(n) time, O(h) space.",
    "For paths that can bend (diameter, max path sum), return a one-sided value and update a global best with the two-sided value.",
    "Pre-order with null markers serializes a tree unambiguously.",
  ],

  flashcards: [
    { id: "bt-fc1", kind: "definition", front: "Complete binary tree", back: "All levels full except possibly the last, which is filled left to right. Can be stored in an array (children at 2i + 1, 2i + 2)." },
    { id: "bt-fc2", kind: "concept", front: "Which DFS order for 'node depends on its children'?", back: "Post-order (left, right, node): heights, sizes, sums, deleting a tree." },
    { id: "bt-fc3", kind: "syntax", front: "Iterative in-order loop", back: "`while (node || stack.length) { while (node) { stack.push(node); node = node.left; } node = stack.pop(); visit(node); node = node.right; }`" },
    { id: "bt-fc4", kind: "interview", front: "LCA in a binary tree", back: "Return node if null/p/q; recurse both sides; if both non-null the current node is the LCA, else return the non-null side. O(n)." },
    { id: "bt-fc5", kind: "mistake", front: "Returning `left + right` from a path helper", back: "A parent can only extend a one-sided path. Return `val + max(left, right)`; use `left + right` only to update the global best." },
  ],

  references: [
    { label: "Introduction to Algorithms (CLRS), Chapter 12: Binary Search Trees (tree walks)", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
    { label: "Wikipedia: Binary tree (types and properties)", url: "https://en.wikipedia.org/wiki/Binary_tree" },
    { label: "Open Data Structures (free textbook): binary trees", url: "https://opendatastructures.org/" },
  ],
};

export default lesson;
