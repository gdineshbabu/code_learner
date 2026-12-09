import type { Lesson } from "@/types/content";

const TREE_HELPERS = `class TreeNode {
  constructor(val, left = null, right = null) {
    this.val = val;
    this.left = left;
    this.right = right;
  }
}

// Builds a tree from a level-order array where null marks a missing child.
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

const INORDER_HELPER = `
// Returns the keys in in-order (sorted for a valid BST). Used by the tests.
function inorder(root, out = []) {
  if (root) {
    inorder(root.left, out);
    out.push(root.val);
    inorder(root.right, out);
  }
  return out;
}
`;

const lesson: Lesson = {
  slug: "binary-search-trees",
  title: "Binary Search Trees: Search, Insert, Delete and Balancing",
  level: "intermediate",
  minutes: 55,
  summary: "Use the BST ordering invariant for O(h) search, insert and delete, get sorted order from in-order traversal, validate BSTs with bounds, and understand why self-balancing trees (AVL, red-black, B-trees) keep h = O(log n).",
  objectives: [
    "State the BST invariant and use it to search, insert and find min/max in O(h)",
    "Delete a node in all three cases (leaf, one child, two children) using the in-order successor",
    "Validate a BST with min/max bounds and find the k-th smallest key and successor",
    "Explain how sorted insertions degenerate a BST and how AVL and red-black trees prevent it with rotations",
    "Relate BSTs to ordered maps, range queries and database B-tree indexes",
  ],
  keyConcepts: ["BST invariant", "O(h) operations", "In-order = sorted", "In-order successor", "Three delete cases", "Validation with bounds", "Degenerate tree", "Rotations, AVL, red-black", "B-trees"],

  what: `A **binary search tree (BST)** is a binary tree that keeps its keys ordered. For **every** node:

- all keys in its **left subtree** are **smaller** than the node's key, and
- all keys in its **right subtree** are **larger**.

This invariant applies to whole subtrees, not just to immediate children. Because of it, an in-order traversal visits keys in sorted order, and every search can discard one subtree at each step, exactly like binary search on a sorted array (Module 7) but on a structure that also supports fast inserts and deletes.

Most BSTs store unique keys, often with an associated value (a key-value **ordered map**). Duplicates, if allowed, need an explicit rule such as "equal keys go right" or a count per node.`,

  why: `Hash maps (Module 3) give O(1) lookups but no order: you cannot ask "what is the smallest key greater than 42?", "list all orders between 9:00 and 10:00" or "what is the 10th highest score?" without sorting everything. A sorted array answers those in O(log n) but needs O(n) to insert.

A **balanced** BST does all of it in O(log n): lookup, insert, delete, min/max, predecessor/successor, rank and range queries. That is why ordered maps in many standard libraries (Java's \`TreeMap\`, C++'s \`std::map\`) are red-black trees, why Linux schedules processes with a red-black tree, and why every relational database indexes tables with B-trees, the disk-friendly generalisation of a BST.`,

  how: `Every operation walks a single root-to-leaf path, comparing the target with the current key and going left or right. The cost is therefore **O(h)** where h is the tree's height.

- **Search**: stop on equality, go left if smaller, right if larger, fail at \`null\`.
- **Insert**: search for the key; the \`null\` where the search ends is exactly where the new leaf belongs.
- **Min / max**: keep going left (or right) until there is no child.
- **Delete**: find the node, then handle three cases (leaf, one child, two children; see below).

With n random insertions the expected height is O(log n), but inserting keys in sorted order builds a chain of height n − 1, and every operation becomes O(n). **Self-balancing** trees (AVL, red-black) restore balance after each insert or delete with local **rotations**, guaranteeing h = O(log n) in the worst case.`,

  subtopics: [
    {
      title: "Deleting a node: the three cases",
      body: `1. **Leaf** (no children): remove it; the parent's pointer becomes \`null\`.
2. **One child**: splice the node out by linking its parent directly to its only child. The child's whole subtree stays valid because it was already on the correct side of the parent.
3. **Two children**: find the **in-order successor** (the minimum of the right subtree, which has no left child), copy its key/value into the node, then delete the successor from the right subtree, which is now case 1 or 2. Using the in-order *predecessor* (maximum of the left subtree) works symmetrically.

Writing delete recursively as \`root.left = remove(root.left, key)\` and returning the (possibly new) subtree root handles the parent-pointer updates for free.`,
    },
    {
      title: "Validating a BST with bounds",
      body: `Checking only \`left.val < node.val < right.val\` at each node is **wrong**: a node deep in the left subtree can still be larger than an ancestor. Instead, pass down the allowed open interval \`(low, high)\`: going left tightens \`high\` to the node's key, going right tightens \`low\`. Every node must fall strictly inside its interval. An equivalent approach checks that the in-order traversal is strictly increasing.`,
      code: {
        language: "javascript",
        code: `function isValid(node, low = -Infinity, high = Infinity) {
  if (!node) return true;
  if (node.val <= low || node.val >= high) return false;
  return isValid(node.left, low, node.val) && isValid(node.right, node.val, high);
}`,
      },
    },
    {
      title: "Order queries: k-th smallest, successor, floor and range",
      body: `- **k-th smallest**: run an in-order traversal and stop at the k-th visited node: O(h + k). If each node also stores its subtree size (an *order-statistic tree*), rank queries become O(h).
- **Successor** of key x (smallest key > x): walk from the root; whenever you go left, the current node is a candidate. If the node has a right subtree, the successor is the minimum of that subtree.
- **Floor / ceiling**: same walk, remembering the best candidate on the correct side.
- **Range query** [lo, hi]: in-order traversal that skips the left subtree when the node's key ≤ lo and the right subtree when it is ≥ hi: O(h + number of results).`,
    },
    {
      title: "Degenerate trees and self-balancing (AVL, red-black)",
      body: `Insert 1, 2, 3, …, n into a plain BST and every node becomes the right child of the previous one: a linked list with height n − 1. This happens in practice with auto-increment ids, timestamps or already-sorted input.

Balanced BSTs fix the height with **rotations**: a local restructuring of three nodes that preserves in-order order while moving one subtree up and another down, in O(1).

- **AVL trees** require the heights of every node's two subtrees to differ by at most 1. They are more rigidly balanced (height ≤ ~1.44 log₂ n), so lookups are slightly faster, but inserts and deletes may rotate more.
- **Red-black trees** colour nodes red/black with rules guaranteeing that no root-to-leaf path is more than twice as long as any other (height ≤ 2 log₂(n + 1)). They do fewer rotations per update, which is why most standard-library ordered maps use them.`,
      code: {
        language: "text",
        code: `Right rotation at y (fixes a left-heavy subtree):

        y                x
       / \\              / \\
      x   C    ==>     A   y
     / \\                  / \\
    A   B                B   C

In-order (A x B y C) is unchanged; height of the left side drops by one.`,
      },
    },
    {
      title: "B-trees: BSTs for disks and databases",
      body: `A **B-tree** node holds many sorted keys (hundreds) and has one more child than keys. Because each node fills a disk page, a B-tree of height 3 or 4 can index billions of rows, and every lookup touches only that many pages. PostgreSQL's default index type and most file systems use B-tree variants (B+ trees keep all values in linked leaves for fast range scans). The PostgreSQL course covers how this affects query plans; the idea you learn here, "discard everything outside the key's range at each level", is the same.`,
    },
  ],

  syntax: {
    body: "Search, insert and minimum in a BST. Each walks one root-to-leaf path: O(h).",
    code: {
      language: "javascript",
      code: `function search(node, key) {
  while (node && node.key !== key) {
    node = key < node.key ? node.left : node.right;
  }
  return node; // null if absent
}

function insert(node, key) {
  if (!node) return { key, left: null, right: null };
  if (key < node.key) node.left = insert(node.left, key);
  else if (key > node.key) node.right = insert(node.right, key);
  return node;
}

function min(node) {
  while (node.left) node = node.left;
  return node;
}`,
    },
  },

  examples: [
    {
      id: "bst-insert-search",
      title: "Insert, search and sorted output",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `class Node {
  constructor(key) {
    this.key = key;
    this.left = null;
    this.right = null;
  }
}

function insert(root, key) {
  if (!root) return new Node(key);
  if (key < root.key) root.left = insert(root.left, key);
  else if (key > root.key) root.right = insert(root.right, key);
  return root;                      // duplicates are ignored
}

function search(root, key) {
  let node = root;
  let steps = 0;
  while (node) {
    steps++;
    if (key === node.key) return { found: true, steps };
    node = key < node.key ? node.left : node.right; // discard half
  }
  return { found: false, steps };
}

function inorder(node, out = []) {
  if (node) { inorder(node.left, out); out.push(node.key); inorder(node.right, out); }
  return out;
}

let root = null;
for (const key of [50, 30, 70, 20, 40, 60, 80, 30]) root = insert(root, key);

console.log(inorder(root));
console.log(search(root, 60));
console.log(search(root, 65));`,
      expectedOutput: `[ 20, 30, 40, 50, 60, 70, 80 ]
{ found: true, steps: 3 }
{ found: false, steps: 3 }`,
      explanation: "The keys go in unsorted (with a duplicate 30, which is ignored), yet in-order traversal returns them sorted. Both a successful and an unsuccessful search touch at most 3 nodes, the height of this balanced tree, instead of scanning all 7.",
    },
    {
      id: "bst-delete-cases",
      title: "Deleting a leaf, a node with one child and a node with two children",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class Node {
  constructor(key, left = null, right = null) {
    this.key = key; this.left = left; this.right = right;
  }
}
function insert(root, key) {
  if (!root) return new Node(key);
  if (key < root.key) root.left = insert(root.left, key);
  else if (key > root.key) root.right = insert(root.right, key);
  return root;
}
function inorder(node, out = []) {
  if (node) { inorder(node.left, out); out.push(node.key); inorder(node.right, out); }
  return out;
}

function remove(root, key) {
  if (!root) return null;                          // not found
  if (key < root.key) { root.left = remove(root.left, key); return root; }
  if (key > root.key) { root.right = remove(root.right, key); return root; }
  // Found the node to delete.
  if (!root.left) return root.right;               // case 1 and 2: 0 or 1 child
  if (!root.right) return root.left;
  let succ = root.right;                           // case 3: two children
  while (succ.left) succ = succ.left;              // smallest key on the right
  root.key = succ.key;                             // copy successor up
  root.right = remove(root.right, succ.key);       // delete it below
  return root;
}

let root = null;
for (const k of [50, 30, 70, 20, 40, 60, 80, 65]) root = insert(root, k);

root = remove(root, 20);  // leaf
console.log("leaf 20:      ", inorder(root));
root = remove(root, 60);  // one child (65)
console.log("one-child 60: ", inorder(root));
root = remove(root, 50);  // two children: root
console.log("two-child 50: ", inorder(root), "new root:", root.key);`,
      expectedOutput: `leaf 20:       [ 30, 40, 50, 60, 65, 70, 80 ]
one-child 60:  [ 30, 40, 50, 65, 70, 80 ]
two-child 50:  [ 30, 40, 65, 70, 80 ] new root: 65`,
      explanation: "Returning the new subtree root from `remove` lets each parent re-link itself (`root.left = remove(...)`), so the leaf and one-child cases are just `return root.right` / `return root.left`. Deleting 50 (two children) copies its successor 65, the smallest key in its right subtree, into the root and then deletes 65 lower down, where it has at most one child. In-order stays sorted after every step.",
    },
    {
      id: "bst-degenerate",
      title: "Sorted inserts create a degenerate tree",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class Node {
  constructor(key, left = null, right = null) {
    this.key = key; this.left = left; this.right = right;
  }
}
function insert(root, key) {          // iterative: safe for deep trees
  const fresh = new Node(key);
  if (!root) return fresh;
  let node = root;
  while (true) {
    if (key < node.key) {
      if (!node.left) { node.left = fresh; break; }
      node = node.left;
    } else {
      if (!node.right) { node.right = fresh; break; }
      node = node.right;
    }
  }
  return root;
}
function height(root) {               // levels, computed with BFS
  let levels = 0;
  let queue = root ? [root] : [];
  while (queue.length) {
    levels++;
    queue = queue.flatMap((n) => [n.left, n.right].filter(Boolean));
  }
  return levels;
}
// Build a perfectly balanced BST from sorted keys: middle element is the root.
function fromSorted(keys, lo = 0, hi = keys.length - 1) {
  if (lo > hi) return null;
  const mid = (lo + hi) >> 1;
  return new Node(keys[mid], fromSorted(keys, lo, mid - 1), fromSorted(keys, mid + 1, hi));
}

const n = 1023;
const sorted = Array.from({ length: n }, (_, i) => i + 1);

let skewed = null;
for (const k of sorted) skewed = insert(skewed, k);

console.log("sorted inserts -> height", height(skewed));
console.log("balanced build -> height", height(fromSorted(sorted)));
console.log("log2(n + 1) =", Math.log2(n + 1));`,
      expectedOutput: `sorted inserts -> height 1023
balanced build -> height 10
log2(n + 1) = 10`,
      explanation: "The same 1,023 keys give a height of 1,023 (a linked list, so search is O(n) and building it cost O(n²)) or 10 (perfectly balanced, O(log n) search) depending only on insertion order. `fromSorted` picks the middle key as the root recursively, which is how you build a balanced BST from sorted data in O(n). Self-balancing trees achieve a similar height automatically for any insertion order.",
    },
    {
      id: "bst-ordered-map",
      title: "Real-world: an ordered map with floor and range queries",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// An ordered map of timestamp -> event, backed by a BST.
class Node {
  constructor(key, value) {
    this.key = key; this.value = value; this.left = null; this.right = null;
  }
}
class OrderedMap {
  #root = null;
  set(key, value) {
    if (!this.#root) { this.#root = new Node(key, value); return; }
    let node = this.#root;
    while (true) {
      if (key === node.key) { node.value = value; return; }
      const side = key < node.key ? "left" : "right";
      if (!node[side]) { node[side] = new Node(key, value); return; }
      node = node[side];
    }
  }
  // Largest key <= target (e.g. "latest config version at time t").
  floor(target) {
    let node = this.#root, best = null;
    while (node) {
      if (node.key === target) return node.key;
      if (node.key < target) { best = node.key; node = node.right; }
      else node = node.left;
    }
    return best;
  }
  // All entries with lo <= key <= hi, in order; prunes subtrees outside the range.
  range(lo, hi) {
    const out = [];
    (function walk(node) {
      if (!node) return;
      if (node.key > lo) walk(node.left);
      if (node.key >= lo && node.key <= hi) out.push(node.key + ":" + node.value);
      if (node.key < hi) walk(node.right);
    })(this.#root);
    return out;
  }
}

const log = new OrderedMap();
for (const [t, e] of [[1200, "deploy"], [900, "boot"], [1500, "alert"], [1100, "login"], [1300, "scale"], [1700, "resolve"]]) {
  log.set(t, e);
}
console.log(log.range(1000, 1500));
console.log(log.floor(1250), log.floor(1700), log.floor(800));`,
      expectedOutput: `[ '1100:login', '1200:deploy', '1300:scale', '1500:alert' ]
1200 1700 null
`,
      explanation: "JavaScript has no built-in sorted map: `Map` keeps insertion order, not key order. A BST answers \"events between two times\" and \"latest entry at or before time t\" without sorting, which is exactly what time-series stores, rate limiters and versioned configs need. A production version would use a balanced tree (or a B-tree, as databases do) so timestamps arriving in increasing order do not degenerate the tree.",
    },
  ],

  visualization: {
    id: "dsa-bst",
    caption: "Insert values and watch each one walk down a single path (left if smaller, right if larger) to an empty spot. Try **Delete** on a leaf, a node with one child and a node with two children to see the successor copied up. Then compare the **Balanced** and **Sorted (degenerate)** presets: the height counter shows why sorted inserts turn O(log n) into O(n).",
  },

  internals: `### Expected height of a random BST

If n distinct keys are inserted in uniformly random order, the expected height is about 4.31 ln n (roughly 3 log₂ n), and the average node depth is about 1.39 log₂ n. That is why a plain BST works well on shuffled data, yet production code cannot rely on input order: sorted and nearly sorted inputs are common.

### Rotations keep order and fix height

A rotation re-links three pointers. A right rotation at y makes y's left child x the new subtree root, moves x's right subtree B to become y's left subtree, and makes y the right child of x. Every key's relative order is preserved, so the BST invariant still holds. AVL trees store a height (or balance factor) per node and apply a single or double rotation on the way back up after an insert; at most one rebalancing (single or double rotation) is needed per insert. Red-black trees recolour nodes and perform at most two rotations per insert and three per delete.

### Treaps, splay trees and skip lists

Other balanced structures trade guarantees for simplicity: **treaps** give each node a random priority and keep heap order on it, making the tree behave like a random BST; **splay trees** move every accessed node to the root (amortized O(log n), great for skewed access patterns); **skip lists** use layered linked lists with random promotion and are used by Redis sorted sets.

### Why databases use B-trees, not binary trees

A binary tree of 10⁹ keys has height ~30; if each node is a separate disk read, that is 30 random I/Os per lookup. A B-tree node of ~8 KB holds hundreds of keys, giving height 3–4, and the top levels stay cached in memory. Cache lines play the same role in RAM, so even in-memory ordered indexes (e.g. in modern databases) favour wide nodes over binary ones.`,

  mistakes: [
    {
      title: "Validating only parent-child pairs",
      explanation: "Each node can satisfy `left < node < right` locally while the tree is still invalid: in `[5, 4, 6, null, null, 3, 7]`, the 3 sits in 5's right subtree although 3 < 5. Pass down min/max bounds (or check that in-order output is strictly increasing).",
      wrong: { language: "javascript", code: `function isValid(node) {\n  if (!node) return true;\n  if (node.left && node.left.val >= node.val) return false;\n  if (node.right && node.right.val <= node.val) return false;\n  return isValid(node.left) && isValid(node.right);\n}` },
      right: { language: "javascript", code: `function isValid(node, low = -Infinity, high = Infinity) {\n  if (!node) return true;\n  if (node.val <= low || node.val >= high) return false;\n  return isValid(node.left, low, node.val) && isValid(node.right, node.val, high);\n}` },
    },
    {
      title: "Forgetting to re-link the parent after delete or insert",
      explanation: "Recursive insert/delete must assign the returned subtree back (`root.left = remove(root.left, key)`). Calling `remove(root.left, key)` without the assignment discards the change, so a leaf deletion silently does nothing.",
      wrong: { language: "javascript", code: `if (key < root.key) remove(root.left, key); // result ignored` },
      right: { language: "javascript", code: `if (key < root.key) root.left = remove(root.left, key);` },
    },
    {
      title: "Assuming a BST is always O(log n)",
      explanation: "A plain BST is O(h), and h can be n − 1. Sorted ids, timestamps or alphabetical names produce a chain. State complexity as O(h) and use a balanced tree (or shuffle input) when order is not under your control.",
    },
    {
      title: "Using sentinel numbers as bounds",
      explanation: "Using `Number.MIN_SAFE_INTEGER` or `-2147483648` as the initial low bound breaks when a key equals the sentinel. Use `-Infinity` / `Infinity`, or `null` meaning \"no bound\".",
    },
  ],

  bestPractices: [
    "Describe BST costs as O(h), then say what guarantees h = O(log n) (balancing) or when it can be O(n).",
    "Write insert and delete as functions that return the new subtree root; assign it back to the parent's pointer.",
    "Validate with inherited bounds, not with local parent-child comparisons.",
    "Exploit the ordering to prune: skip subtrees that cannot contain the answer in range, floor and LCA queries.",
    "In production, use a battle-tested balanced structure (a red-black or B-tree library, or a database index) rather than a hand-rolled plain BST.",
    "Decide the duplicate policy up front (reject, count, or always go right) and apply it consistently in insert, search and delete.",
  ],

  interview: [
    {
      question: "How do you delete a node with two children from a BST?",
      answer: "Find its in-order successor (the minimum node of its right subtree), copy the successor's key/value into the node, and then delete the successor from the right subtree. The successor has no left child, so that second deletion is the leaf or one-child case. The in-order predecessor (maximum of the left subtree) works equally well. Cost is O(h).",
      level: "intermediate",
    },
    {
      question: "When would you use a balanced BST instead of a hash map?",
      answer: "When you need order: sorted iteration, min/max, floor/ceiling, successor, rank ('k-th smallest') or range queries. A hash map gives O(1) average point lookups but no order, and its worst case can degrade. A balanced BST gives O(log n) for every operation in the worst case, plus all order queries.",
      level: "intermediate",
    },
    {
      question: "Compare AVL and red-black trees.",
      answer: "Both guarantee O(log n) height using rotations. AVL trees are more strictly balanced (subtree heights differ by at most 1), so lookups are slightly faster, but updates may need more rotations. Red-black trees allow a longest path up to twice the shortest, need at most two rotations per insert and three per delete, and are preferred for write-heavy workloads; most standard-library ordered maps use them.",
      level: "advanced",
    },
    {
      question: "How do you find the lowest common ancestor in a BST, and why is it faster than in a general binary tree?",
      answer: "Start at the root: if both keys are smaller, go left; if both are larger, go right; otherwise the current node is where they split, so it is the LCA. This walks one path, O(h), and needs no recursion into both sides, because the ordering tells you which side each key is on.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "bst-validate",
      title: "Validate a binary search tree",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`isValidBST(root)\` that returns \`true\` if the tree is a valid BST with **strictly** increasing keys: every key in a node's left subtree is smaller than the node's key, every key in its right subtree is larger, and both subtrees are valid BSTs. An empty tree is valid.

The starter checks only each node against its direct children, which is a common bug. Fix it.

**Constraints**
- 0 ≤ number of nodes ≤ 10⁴
- Keys are integers in [-2³¹, 2³¹ − 1] (so no integer sentinel is safe as a bound).

**Example:** \`isValidBST(buildTree([5, 4, 6, null, null, 3, 7]))\` → \`false\` (3 is in 5's right subtree).`,
      requirements: ["Strict inequality: duplicates make the tree invalid", "Check whole-subtree constraints, not just children", "O(n) time"],
      input: "isValidBST(buildTree([5, 4, 6, null, null, 3, 7]))",
      expectedOutput: "false",
      starter: `${TREE_HELPERS}
function isValidBST(root) {
  if (!root) return true;
  if (root.left && root.left.val >= root.val) return false;
  if (root.right && root.right.val <= root.val) return false;
  return isValidBST(root.left) && isValidBST(root.right);
}
`,
      hints: [
        "A node deep in the tree is constrained by *all* of its ancestors, not just its parent.",
        "Pass an allowed interval (low, high) down the recursion. Going left sets high = node.val; going right sets low = node.val.",
        "Start with `-Infinity` and `Infinity` so keys equal to the 32-bit extremes still work.",
      ],
      tests: [
        { description: "simple valid tree", call: "isValidBST(buildTree([2, 1, 3]))", expected: true },
        { description: "invalid right child", call: "isValidBST(buildTree([5, 1, 4, null, null, 3, 6]))", expected: false },
        { description: "grandchild violates an ancestor", call: "isValidBST(buildTree([5, 4, 6, null, null, 3, 7]))", expected: false },
        { description: "duplicates are invalid", call: "isValidBST(buildTree([1, 1]))", expected: false, hidden: true },
        { description: "empty tree", call: "isValidBST(null)", expected: true, hidden: true },
        { description: "32-bit extreme keys", call: "isValidBST(buildTree([-2147483648, null, 2147483647]))", expected: true, hidden: true },
      ],
      solution: `${TREE_HELPERS}
function isValidBST(root) {
  function check(node, low, high) {
    if (!node) return true;
    if (node.val <= low || node.val >= high) return false;
    return check(node.left, low, node.val) && check(node.right, node.val, high);
  }
  return check(root, -Infinity, Infinity);
}`,
      explanation: "Each node must lie strictly inside the interval implied by its ancestors. Going left the node becomes the new upper bound; going right it becomes the new lower bound. Infinite initial bounds avoid sentinel collisions. **Time:** O(n). **Space:** O(h) recursion. An alternative is an in-order traversal that checks each key is greater than the previous one.",
    },
    {
      kind: "code",
      id: "bst-kth-smallest",
      title: "K-th smallest key in a BST",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`kthSmallest(root, k)\` that returns the k-th smallest key (1-indexed) in a BST.

Stop as soon as you have found it: do not collect all n keys when k is small.

**Constraints**
- 1 ≤ k ≤ n ≤ 10⁴
- The tree may be heavily skewed (height up to n), so prefer an iterative traversal.

**Example:** \`kthSmallest(buildTree([5, 3, 6, 2, 4, null, null, 1]), 3)\` → \`3\``,
      requirements: ["Use the BST ordering (in-order traversal)", "Stop early after k nodes", "Must not overflow the stack on a skewed tree of 5,000 nodes"],
      input: "kthSmallest(buildTree([5, 3, 6, 2, 4, null, null, 1]), 3)",
      expectedOutput: "3",
      starter: `${TREE_HELPERS}
function kthSmallest(root, k) {
  return root.val;
}
`,
      hints: [
        "In-order traversal of a BST visits keys in ascending order.",
        "Use the iterative in-order loop with an explicit stack and decrement k each time you pop a node.",
        "When k reaches 0, return the current node's value immediately.",
      ],
      tests: [
        { description: "k = 1", call: "kthSmallest(buildTree([3, 1, 4, null, 2]), 1)", expected: 1 },
        { description: "middle key", call: "kthSmallest(buildTree([5, 3, 6, 2, 4, null, null, 1]), 3)", expected: 3 },
        { description: "largest key", call: "kthSmallest(buildTree([5, 3, 6, 2, 4, null, null, 1]), 6)", expected: 6 },
        { description: "single node", call: "kthSmallest(buildTree([1]), 1)", expected: 1, hidden: true },
        { description: "right-skewed tree of 5000 nodes", call: "(() => { let r = null; for (let i = 5000; i >= 1; i--) { const n = new TreeNode(i); n.right = r; r = n; } return kthSmallest(r, 4321); })()", expected: 4321, hidden: true },
      ],
      solution: `${TREE_HELPERS}
function kthSmallest(root, k) {
  const stack = [];
  let node = root;
  while (node || stack.length) {
    while (node) {
      stack.push(node);
      node = node.left;
    }
    node = stack.pop();
    if (--k === 0) return node.val;
    node = node.right;
  }
  return null;
}`,
      explanation: "The iterative in-order traversal yields keys in sorted order, so the k-th popped node is the answer. **Time:** O(h + k): we first descend to the minimum, then visit k nodes. **Space:** O(h) for the explicit stack, which lives on the heap and cannot overflow the call stack. If k-th queries are frequent while the tree changes, store subtree sizes in each node to answer in O(h).",
    },
    {
      kind: "code",
      id: "bst-delete",
      title: "Delete a key from a BST",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`deleteNode(root, key)\` that deletes the node with value \`key\` from a BST and returns the (possibly new) root. If the key is absent, return the tree unchanged.

Handle all three cases: leaf, one child, and two children (replace with the **in-order successor**, the minimum of the right subtree). The tests check the in-order sequence (it must stay sorted and lose exactly that key) and, for the two-children case, the successor policy.

The starter includes \`inorder(root)\`, which the tests use.

**Constraints**
- 0 ≤ number of nodes ≤ 10⁴, keys unique
- O(h) time.

**Example:** \`inorder(deleteNode(buildTree([5, 3, 6, 2, 4, null, 7]), 3))\` → \`[2, 4, 5, 6, 7]\``,
      requirements: ["Return the new root", "Handle leaf, one-child and two-children cases", "Use the in-order successor for two children", "Leave the tree unchanged if the key is missing"],
      input: "inorder(deleteNode(buildTree([5, 3, 6, 2, 4, null, 7]), 3))",
      expectedOutput: "[2, 4, 5, 6, 7]",
      starter: `${TREE_HELPERS}${INORDER_HELPER}
function deleteNode(root, key) {
  return root;
}
`,
      hints: [
        "Recurse towards the key and assign the result back: `root.left = deleteNode(root.left, key)`.",
        "When you find the node: if it has no left child return its right child, and vice versa. That covers the leaf case too.",
        "With two children: find the minimum of the right subtree, copy its value into the node, then delete that value from the right subtree.",
      ],
      tests: [
        { description: "two children (internal node)", call: "inorder(deleteNode(buildTree([5, 3, 6, 2, 4, null, 7]), 3))", expected: [2, 4, 5, 6, 7] },
        { description: "leaf", call: "inorder(deleteNode(buildTree([5, 3, 6, 2, 4, null, 7]), 7))", expected: [2, 3, 4, 5, 6] },
        { description: "one child", call: "inorder(deleteNode(buildTree([5, 3, 6, 2, 4, null, 7]), 6))", expected: [2, 3, 4, 5, 7] },
        { description: "delete the root uses the successor", call: "(() => { const r = deleteNode(buildTree([5, 3, 6, 2, 4, null, 7]), 5); return [r.val, r.right.val, inorder(r)]; })()", expected: [6, 7, [2, 3, 4, 6, 7]], hidden: true },
        { description: "missing key leaves the tree unchanged", call: "inorder(deleteNode(buildTree([5, 3, 6, 2, 4, null, 7]), 0))", expected: [2, 3, 4, 5, 6, 7], hidden: true },
        { description: "deleting the only node and deleting from an empty tree", call: "[deleteNode(buildTree([1]), 1), deleteNode(null, 1)]", expected: [null, null], hidden: true },
        { description: "keeps the same root object when the root survives", call: "(() => { const t = buildTree([8, 3, 10, 1, 6, null, 14, null, null, 4, 7, 13]); const r = deleteNode(t, 3); return [r === t, inorder(r)]; })()", expected: [true, [1, 4, 6, 7, 8, 10, 13, 14]], hidden: true },
      ],
      solution: `${TREE_HELPERS}${INORDER_HELPER}
function deleteNode(root, key) {
  if (!root) return null;
  if (key < root.val) {
    root.left = deleteNode(root.left, key);
    return root;
  }
  if (key > root.val) {
    root.right = deleteNode(root.right, key);
    return root;
  }
  // root is the node to delete
  if (!root.left) return root.right; // leaf or only a right child
  if (!root.right) return root.left; // only a left child
  let succ = root.right;             // two children: in-order successor
  while (succ.left) succ = succ.left;
  root.val = succ.val;
  root.right = deleteNode(root.right, succ.val);
  return root;
}`,
      explanation: "Returning the new subtree root makes parent re-linking automatic. A missing left (or right) child collapses the leaf and one-child cases into one line each. For two children, the successor is the smallest key larger than the deleted one, so placing it in the node keeps everything on the left smaller and everything on the right larger; the successor itself has no left child, so removing it is an easy case. **Time:** O(h) (one descent plus one walk to the successor). **Space:** O(h) recursion.",
    },
  ],

  quiz: [
    {
      id: "bst-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which traversal of a BST returns the keys in ascending order?",
      options: ["Pre-order", "In-order", "Post-order", "Level-order"],
      answer: 1,
      explanation: "In-order visits the left subtree (smaller keys), then the node, then the right subtree (larger keys).",
    },
    {
      id: "bst-q2",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You insert the keys 1, 2, 3, …, 100,000 in order into a plain (unbalanced) BST. What is the cost of searching for 100,000?",
      options: ["O(1)", "O(log n): about 17 comparisons", "O(n): about 100,000 comparisons", "It depends on the hash function"],
      answer: 2,
      explanation: "Sorted inserts produce a right-leaning chain of height n − 1, so search walks every node. A balanced tree would need about 17 comparisons.",
    },
    {
      id: "bst-q3",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "A tree in which every node satisfies `node.left.val < node.val < node.right.val` (for the children that exist) is always a valid BST.",
      answer: false,
      explanation: "The constraint applies to whole subtrees. A grandchild can violate an ancestor's bound while every parent-child pair looks fine.",
    },
    {
      id: "bst-q4",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "In the BST built by inserting 50, 30, 70, 60, 80, 65 (in that order), you delete 50 using the in-order successor. What is the new root?",
      options: ["30", "60", "65", "70"],
      answer: 1,
      optionNotes: ["30 would be the in-order predecessor.", null, "65 is the successor of 60, not of 50.", "70 is the right child, but not the minimum of the right subtree."],
      explanation: "The successor of 50 is the minimum of its right subtree (70 → 60): 60. It is copied into the root and removed from below, where its right child 65 takes its place.",
    },
    {
      id: "bst-q5",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about balanced search trees are true? (Select all that apply)",
      options: [
        "A rotation preserves the in-order sequence of keys",
        "Red-black trees guarantee O(log n) height in the worst case",
        "AVL trees allow subtree heights to differ by up to 2",
        "B-trees store many keys per node to minimise disk page reads",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "AVL trees allow a height difference of at most 1.", null],
      explanation: "Rotations re-link pointers without changing order. Red-black rules bound height by 2 log₂(n + 1). B-trees match nodes to disk pages for shallow, I/O-efficient indexes.",
    },
  ],

  recap: [
    "BST invariant: everything in the left subtree is smaller, everything in the right subtree is larger, for every node.",
    "Search, insert, delete, min, max, floor, successor and range all walk one path: O(h).",
    "Delete has three cases; with two children, copy the in-order successor and delete it from the right subtree.",
    "Validate with inherited (low, high) bounds; local parent-child checks are not enough.",
    "In-order traversal gives sorted keys, which powers k-th smallest and range queries.",
    "Sorted inserts make h = n; AVL and red-black trees use rotations to keep h = O(log n), and databases use wide B-trees.",
  ],

  flashcards: [
    { id: "bst-fc1", kind: "definition", front: "BST invariant", back: "For every node: all keys in the left subtree < node key < all keys in the right subtree." },
    { id: "bst-fc2", kind: "concept", front: "In-order successor of a node with a right subtree", back: "The minimum (leftmost) node of its right subtree." },
    { id: "bst-fc3", kind: "interview", front: "BST delete: two children", back: "Copy the in-order successor's key into the node, then delete the successor from the right subtree (it has at most one child)." },
    { id: "bst-fc4", kind: "mistake", front: "Validating a BST by checking only children", back: "Misses violations against ancestors. Pass (low, high) bounds down, starting at (-Infinity, Infinity)." },
    { id: "bst-fc5", kind: "concept", front: "Why do ordered maps use red-black trees?", back: "Guaranteed O(log n) height for any insertion order, with few rotations per update (≤ 2 on insert, ≤ 3 on delete)." },
  ],

  references: [
    { label: "Introduction to Algorithms (CLRS), Chapters 12–13: Binary Search Trees and Red-Black Trees", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
    { label: "PostgreSQL 17 docs: B-Tree indexes", url: "https://www.postgresql.org/docs/17/btree.html" },
    { label: "Wikipedia: AVL tree", url: "https://en.wikipedia.org/wiki/AVL_tree" },
    { label: "Wikipedia: Red–black tree", url: "https://en.wikipedia.org/wiki/Red%E2%80%93black_tree" },
  ],
};

export default lesson;
