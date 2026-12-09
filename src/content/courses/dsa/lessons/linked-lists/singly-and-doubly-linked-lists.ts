import type { Lesson } from "@/types/content";

const helpers = `class ListNode {
  constructor(val, next = null) {
    this.val = val;
    this.next = next;
  }
}
function fromArray(values) {
  let head = null;
  for (let i = values.length - 1; i >= 0; i--) head = new ListNode(values[i], head);
  return head;
}
function toArray(head) {
  const out = [];
  for (let node = head; node; node = node.next) out.push(node.val);
  return out;
}
`;

const lesson: Lesson = {
  slug: "singly-and-doubly-linked-lists",
  title: "Singly and Doubly Linked Lists",
  level: "intermediate",
  minutes: 45,
  summary: "Build linked lists from nodes and pointers, implement insertion, deletion and reversal, and compare them with arrays.",
  objectives: [
    "Describe nodes, head/tail pointers and the cost of each list operation",
    "Implement a singly linked list class with O(1) push and prepend",
    "Reverse and merge lists by rewiring pointers",
    "Explain when doubly linked lists and sentinel nodes simplify code",
  ],
  keyConcepts: ["Node", "Head and tail pointers", "Singly linked list", "Doubly linked list", "Sentinel (dummy) node", "Pointer rewiring", "Cache locality"],

  what: `A **linked list** is a chain of **nodes**. Each node stores a value and a **pointer** (reference) to the next node; the last node points to \`null\`. The list itself only needs to remember the first node, the **head** (and often the last, the **tail**).

In a **singly linked list** each node knows only its successor. In a **doubly linked list** each node also points to its predecessor (\`prev\`), so you can walk both ways and remove a node in O(1) when you already hold a reference to it.

Unlike an array, nodes are **not contiguous** in memory: they can live anywhere on the heap, linked only by references.`,

  why: `Linked lists make **insertion and removal at a known position O(1)**: you change a couple of pointers instead of shifting elements. That property powers:

- **LRU caches** (doubly linked list + hash map), used in browsers, CDNs and databases.
- **Queues and deques** without the O(n) cost of \`Array.prototype.shift\`.
- Operating-system schedulers, memory allocators' free lists and undo histories.
- Persistent (immutable) data structures that share tails between versions, as in functional languages.

They are also an interview staple, because pointer manipulation tests careful, step-by-step reasoning.`,

  how: `A node is just an object: \`{ val, next }\` (plus \`prev\` for doubly linked).

- **Prepend:** create a node whose \`next\` is the old head; make it the head. O(1).
- **Append:** with a tail pointer, set \`tail.next = node\` and move the tail. O(1). Without a tail pointer, you must walk to the end: O(n).
- **Access by index / search:** walk from the head counting steps. O(n), there is no address arithmetic.
- **Remove after a node:** \`node.next = node.next.next\`. O(1), but *finding* the predecessor in a singly list is O(n).
- **Remove a given node (doubly):** \`node.prev.next = node.next; node.next.prev = node.prev\`. O(1).

The golden rule of pointer code: **save any pointer you are about to overwrite** before changing it.`,

  subtopics: [
    {
      title: "Arrays vs linked lists",
      body: `| Operation | Array | Singly list (head+tail) | Doubly list |
|---|---|---|---|
| Access index i | O(1) | O(n) | O(n) |
| Insert/remove at front | O(n) | O(1) | O(1) |
| Append | O(1) amortized | O(1) | O(1) |
| Remove last | O(1) | O(n) (need predecessor) | O(1) |
| Remove given node | O(n) | O(n) | O(1) |
| Memory per element | value | value + 1 pointer | value + 2 pointers |
| Cache locality | excellent | poor | poor |

In practice arrays win for most workloads because of locality. Choose a list when you need O(1) splicing at positions you already hold references to.`,
    },
    {
      title: "Sentinel (dummy) nodes",
      body: `Many edge cases come from the head changing (inserting before it, deleting it, merging into an empty list). A **dummy node** placed before the real head removes the special case: every real node now has a predecessor. Build the result after \`dummy\` and return \`dummy.next\`. Doubly linked lists often use **two** sentinels (head and tail) so that insertion and removal never touch \`null\`.`,
      code: {
        language: "javascript",
        code: `function removeAll(head, val) {
  const dummy = new ListNode(0, head);
  let prev = dummy;
  while (prev.next) {
    if (prev.next.val === val) prev.next = prev.next.next; // unlink
    else prev = prev.next;
  }
  return dummy.next; // may differ from the original head
}`,
      },
    },
    {
      title: "Reversing by rewiring",
      body: `Reversal walks the list once with three references: \`prev\` (already reversed part), \`curr\` (node being processed) and \`next\` (saved before overwriting \`curr.next\`). Each step points \`curr.next\` back at \`prev\`. This same three-pointer dance appears in reversing sublists, k-group reversal and palindrome checks.`,
    },
    {
      title: "Doubly linked lists",
      body: `With \`prev\` pointers, removing a node you hold costs O(1) because you can reach its predecessor directly. The price is an extra pointer per node and more pointers to keep consistent: every insert updates four links. Doubly linked lists underpin LRU caches, deques (Java's \`LinkedList\`), and the browser's back/forward history.`,
    },
  ],

  syntax: {
    body: "Node shapes and the core pointer updates.",
    code: {
      language: "javascript",
      code: `class ListNode {               // singly linked
  constructor(val, next = null) { this.val = val; this.next = next; }
}
class DNode {                  // doubly linked
  constructor(val) { this.val = val; this.prev = null; this.next = null; }
}

head = new ListNode(x, head);          // prepend
tail.next = node; tail = node;         // append (with tail pointer)
prev.next = prev.next.next;            // delete the node after prev
node.prev.next = node.next;            // doubly: unlink node
node.next.prev = node.prev;`,
    },
  },

  examples: [
    {
      id: "build-traverse",
      title: "Building and traversing a list",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `${helpers}
let head = fromArray([10, 20, 30]);
head = new ListNode(5, head);      // prepend: O(1)

let length = 0;
for (let node = head; node !== null; node = node.next) length++;

console.log(toArray(head), "length:", length);
console.log(head.next.next.val);   // walk two pointers to reach index 2`,
      expectedOutput: `[ 5, 10, 20, 30 ] length: 4
20`,
      explanation: "Nodes are linked by `next` references. Reaching index i means following i pointers, which is why list access is O(n). Prepending only creates one node and redirects the head.",
    },
    {
      id: "reverse-iterative",
      title: "Reversing a list in place",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `${helpers}
function reverse(head) {
  let prev = null;
  let curr = head;
  while (curr) {
    const next = curr.next; // 1. save
    curr.next = prev;       // 2. rewire
    prev = curr;            // 3. advance prev
    curr = next;            // 4. advance curr
  }
  return prev;
}

const list = fromArray([1, 2, 3, 4]);
const reversed = reverse(list);
console.log(toArray(reversed));
console.log(toArray(list)); // the old head is now the tail`,
      expectedOutput: `[ 4, 3, 2, 1 ]
[ 1 ]`,
      explanation: "No new nodes are created; only `next` pointers change. The variable `list` still references node 1, which is now the tail with `next === null`, so printing from it shows a single element. O(n) time, O(1) space.",
    },
    {
      id: "doubly-remove",
      title: "O(1) removal in a doubly linked list with sentinels",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class DNode {
  constructor(val) { this.val = val; this.prev = null; this.next = null; }
}
class DoublyList {
  constructor() {
    this.head = new DNode(null); // sentinels
    this.tail = new DNode(null);
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }
  pushBack(val) {
    const node = new DNode(val);
    node.prev = this.tail.prev;
    node.next = this.tail;
    this.tail.prev.next = node;
    this.tail.prev = node;
    return node; // callers keep a handle for O(1) removal
  }
  remove(node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
  }
  toArray() {
    const out = [];
    for (let n = this.head.next; n !== this.tail; n = n.next) out.push(n.val);
    return out;
  }
}

const list = new DoublyList();
const a = list.pushBack("a");
const b = list.pushBack("b");
list.pushBack("c");
list.remove(b);
list.remove(a);
console.log(list.toArray());`,
      expectedOutput: "[ 'c' ]",
      explanation: "Because every real node sits between two nodes (sentinels at the ends), `remove` never checks for null and never searches. Holding a node handle turns removal into two pointer assignments.",
    },
    {
      id: "history",
      title: "Real-world: browser-style back/forward history",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `class History {
  constructor(home) {
    this.current = { url: home, prev: null, next: null };
  }
  visit(url) {
    const page = { url, prev: this.current, next: null };
    this.current.next = page; // drops the old forward chain
    this.current = page;
  }
  back() {
    if (this.current.prev) this.current = this.current.prev;
    return this.current.url;
  }
  forward() {
    if (this.current.next) this.current = this.current.next;
    return this.current.url;
  }
}

const h = new History("/home");
h.visit("/products");
h.visit("/cart");
console.log(h.back(), h.back(), h.forward());
h.visit("/checkout");
console.log(h.forward(), h.back());`,
      expectedOutput: `/products /home /products
/checkout /products`,
      explanation: "Each page is a doubly linked node. Visiting a new page while in the middle of history replaces the forward chain (which becomes garbage), exactly like a browser. Back and forward are O(1) pointer moves.",
    },
  ],

  visualization: {
    id: "dsa-linked-list",
    caption: "Insert and delete nodes and watch which arrows change. Notice that an insertion never moves existing nodes: only one or two pointers are redirected.",
  },

  internals: `### Memory layout

Each node is a separate heap object. In V8, a small object like \`{ val, next }\` takes roughly 20-32 bytes (header, hidden-class pointer, two fields), versus 8 bytes or less per element in a packed array. Nodes allocated at different times end up scattered, so traversal causes cache misses; each \`node.next\` is a dependent load the CPU cannot prefetch well.

### Garbage collection

Unlinking a node does not free it immediately. Once nothing references it, the garbage collector reclaims it. In languages without GC (C, C++), forgetting to free unlinked nodes leaks memory, and freeing a node still referenced elsewhere causes use-after-free bugs. Rust's ownership rules make doubly linked lists famously awkward for exactly this reason.

### Hidden classes matter

Create every node with the same constructor and property order so they share one hidden class. Then \`node.next\` compiles to a fixed-offset load, keeping traversal loops fast.

### Where real runtimes use lists

V8 and Node.js use intrusive linked lists internally for timers (each timer list for a given duration is a linked list), and libuv keeps handles and requests in intrusive queues. Linux's kernel \`list_head\` is a circular doubly linked list embedded in structs.`,

  mistakes: [
    {
      title: "Losing the rest of the list",
      explanation: "Overwriting `curr.next` before saving it disconnects everything after `curr`, and the nodes become unreachable.",
      wrong: { language: "javascript", code: `while (curr) {\n  curr.next = prev; // the rest of the list is lost\n  prev = curr;\n  curr = curr.next; // now points backwards!\n}` },
      right: { language: "javascript", code: `while (curr) {\n  const next = curr.next;\n  curr.next = prev;\n  prev = curr;\n  curr = next;\n}` },
    },
    {
      title: "Special-casing the head everywhere",
      explanation: "Code full of `if (node === head)` branches is a sign you need a dummy node. Point `dummy.next` at the head, operate uniformly, and return `dummy.next`.",
    },
    {
      title: "Forgetting to update the tail or size",
      explanation: "In a list class with `tail` and `size` fields, every operation that can change the last node (append, removing the last node, removing the only node) must update `tail`, and every insert or delete must update `size`.",
      wrong: { language: "javascript", code: `removeFirst() {\n  this.head = this.head.next; // tail still points at the removed node when the list had one element\n}` },
      right: { language: "javascript", code: `removeFirst() {\n  this.head = this.head.next;\n  if (!this.head) this.tail = null;\n  this.size--;\n}` },
    },
  ],

  bestPractices: [
    "Draw the nodes and arrows before coding; update pointers in an order that never loses a reference.",
    "Use a dummy head node whenever the head might change.",
    "Keep `tail` and `size` fields consistent in every mutating method; test empty and single-node lists.",
    "Prefer arrays or ring buffers unless you need O(1) insertion/removal at held positions.",
    "Avoid recursion over long lists in production: a 100,000-node list overflows the stack.",
  ],

  interview: [
    {
      question: "When would you choose a linked list over an array?",
      answer: "When you frequently insert or remove at positions you already have references to (e.g. LRU eviction, splicing sublists) and rarely need random access. Arrays are better for indexed access, iteration speed (cache locality) and memory overhead.",
      level: "beginner",
    },
    {
      question: "How do you reverse a singly linked list? What are the complexities?",
      answer: "Iterate with prev = null and curr = head; at each step save next = curr.next, set curr.next = prev, then advance prev = curr and curr = next. Return prev. O(n) time, O(1) space. The recursive version is also O(n) time but uses O(n) stack.",
      level: "beginner",
    },
    {
      question: "Why can a doubly linked list delete a node in O(1) but a singly linked list cannot?",
      answer: "Deletion needs the predecessor's `next` pointer to be updated. A doubly linked node stores `prev`, so the predecessor is available immediately. In a singly linked list you must traverse from the head to find it, which is O(n). (The trick of copying the next node's value into the current node works except for the tail.)",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ll-reverse",
      title: "Reverse a linked list",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`reverseList(head)\` that reverses a singly linked list **in place** and returns the new head. \`ListNode\`, \`fromArray\` and \`toArray\` are provided.

**Constraints**
- 0 ≤ number of nodes ≤ 10⁵ (an iterative solution avoids stack overflow).
- O(n) time, O(1) extra space; do not create new nodes.

**Example:** \`toArray(reverseList(fromArray([1, 2, 3])))\` → \`[3, 2, 1]\`.`,
      requirements: ["Return the new head", "Reuse the existing nodes", "Handle an empty list"],
      input: "toArray(reverseList(fromArray([1, 2, 3])))",
      expectedOutput: "[3, 2, 1]",
      starter: `${helpers}
function reverseList(head) {
  return head;
}
`,
      hints: [
        "You need three references: `prev`, `curr` and a saved `next`.",
        "In each iteration: save `curr.next`, point `curr.next` at `prev`, then move `prev` and `curr` forward.",
        "When `curr` becomes null, `prev` is the new head.",
      ],
      tests: [
        { description: "three nodes", call: "toArray(reverseList(fromArray([1, 2, 3])))", expected: [3, 2, 1] },
        { description: "two nodes", call: "toArray(reverseList(fromArray([1, 2])))", expected: [2, 1] },
        { description: "empty list", call: "reverseList(null)", expected: null },
        { description: "reuses the original nodes", call: "(() => { const h = fromArray([1, 2, 3]); const tail = h.next.next; return reverseList(h) === tail && h.next === null; })()", expected: true, hidden: true },
        { description: "100,000 nodes (no recursion overflow)", call: "(() => { const r = reverseList(fromArray(Array.from({ length: 100000 }, (_, i) => i))); return [r.val, r.next.val]; })()", expected: [99999, 99998], hidden: true },
      ],
      solution: `${helpers}
function reverseList(head) {
  let prev = null;
  let curr = head;
  while (curr) {
    const next = curr.next;
    curr.next = prev;
    prev = curr;
    curr = next;
  }
  return prev;
}`,
      explanation: "Each node's `next` is flipped exactly once while `next` is saved so the rest of the list stays reachable. **Time:** O(n). **Space:** O(1). A recursive version would use O(n) stack frames and overflow on the 100,000-node test.",
    },
    {
      kind: "code",
      id: "ll-class",
      title: "Implement a LinkedList class",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`class LinkedList\` (singly linked, with \`head\`, \`tail\` and \`size\`):

- \`push(val)\`: append in O(1).
- \`prepend(val)\`: insert at the front in O(1).
- \`removeFirst()\`: remove and return the first value (\`undefined\` if empty).
- \`removeAt(index)\`: remove and return the value at index (\`undefined\` if out of range).
- \`insertAt(index, val)\`: insert so the new value ends up at \`index\` (0 ≤ index ≤ size); return \`true\`, or \`false\` if out of range.
- \`toArray()\`: values from head to tail.

Keep \`tail\` correct after every operation (tests append after removals).`,
      requirements: ["O(1) push and prepend using a tail pointer", "Keep head, tail and size consistent", "Return undefined/false for invalid indices"],
      input: "const l = new LinkedList(); l.push(2); l.prepend(1); l.push(3); l.toArray()",
      expectedOutput: "[1, 2, 3]",
      starter: `class Node {
  constructor(val) {
    this.val = val;
    this.next = null;
  }
}

class LinkedList {
  constructor() {
    this.head = null;
    this.tail = null;
    this.size = 0;
  }
  push(val) {}
  prepend(val) {}
  removeFirst() {}
  removeAt(index) {}
  insertAt(index, val) {
    return false;
  }
  toArray() {
    return [];
  }
}
`,
      hints: [
        "Handle the empty list in `push`/`prepend`: both head and tail become the new node.",
        "For `removeAt(i)` with i > 0, walk to the node at i − 1 and unlink its successor; if you removed the tail, the predecessor becomes the tail.",
        "Implement `insertAt` by delegating: index 0 → `prepend`, index size → `push`, otherwise walk to i − 1 and splice in a node.",
      ],
      tests: [
        { description: "push and prepend", call: "(() => { const l = new LinkedList(); l.push(2); l.prepend(1); l.push(3); return [l.toArray(), l.size]; })()", expected: [[1, 2, 3], 3] },
        { description: "removeFirst until empty, then push again", call: "(() => { const l = new LinkedList(); l.push('a'); const x = l.removeFirst(); const y = l.removeFirst() === undefined; l.push('b'); return [x, y, l.toArray(), l.head === l.tail]; })()", expected: ["a", true, ["b"], true] },
        { description: "removeAt middle and tail keeps tail correct", call: "(() => { const l = new LinkedList(); [1, 2, 3, 4].forEach((v) => l.push(v)); const a = l.removeAt(1); const b = l.removeAt(2); l.push(9); return [a, b, l.toArray(), l.tail.val, l.size]; })()", expected: [2, 4, [1, 3, 9], 9, 3] },
        { description: "insertAt front, middle, end and invalid", call: "(() => { const l = new LinkedList(); l.insertAt(0, 'b'); l.insertAt(1, 'd'); l.insertAt(1, 'c'); l.insertAt(0, 'a'); const bad = l.insertAt(9, 'z'); l.push('e'); return [l.toArray(), bad, l.size]; })()", expected: [["a", "b", "c", "d", "e"], false, 5] },
        { description: "out-of-range removeAt", call: "(() => { const l = new LinkedList(); l.push(1); return [l.removeAt(5) === undefined, l.removeAt(-1) === undefined, l.size]; })()", expected: [true, true, 1], hidden: true },
        { description: "removeAt(0) on a single node clears tail", call: "(() => { const l = new LinkedList(); l.push(7); const v = l.removeAt(0); return [v, l.head, l.tail, l.size]; })()", expected: [7, null, null, 0], hidden: true },
      ],
      solution: `class Node {
  constructor(val) {
    this.val = val;
    this.next = null;
  }
}

class LinkedList {
  constructor() {
    this.head = null;
    this.tail = null;
    this.size = 0;
  }

  push(val) {
    const node = new Node(val);
    if (!this.tail) this.head = this.tail = node;
    else {
      this.tail.next = node;
      this.tail = node;
    }
    this.size++;
  }

  prepend(val) {
    const node = new Node(val);
    node.next = this.head;
    this.head = node;
    if (!this.tail) this.tail = node;
    this.size++;
  }

  removeFirst() {
    if (!this.head) return undefined;
    const val = this.head.val;
    this.head = this.head.next;
    if (!this.head) this.tail = null;
    this.size--;
    return val;
  }

  nodeAt(index) {
    let node = this.head;
    for (let i = 0; i < index; i++) node = node.next;
    return node;
  }

  removeAt(index) {
    if (index < 0 || index >= this.size) return undefined;
    if (index === 0) return this.removeFirst();
    const prev = this.nodeAt(index - 1);
    const removed = prev.next;
    prev.next = removed.next;
    if (removed === this.tail) this.tail = prev;
    this.size--;
    return removed.val;
  }

  insertAt(index, val) {
    if (index < 0 || index > this.size) return false;
    if (index === 0) this.prepend(val);
    else if (index === this.size) this.push(val);
    else {
      const prev = this.nodeAt(index - 1);
      const node = new Node(val);
      node.next = prev.next;
      prev.next = node;
      this.size++;
    }
    return true;
  }

  toArray() {
    const out = [];
    for (let n = this.head; n; n = n.next) out.push(n.val);
    return out;
  }
}`,
      explanation: "The tail pointer makes `push` O(1); every path that can remove the last node updates `tail` (to null for an emptied list, or to the predecessor). Delegating edge indices to `prepend`/`push` keeps `insertAt` simple. **Time:** `push`, `prepend`, `removeFirst` O(1); `removeAt`, `insertAt` O(i) to walk to the position; `toArray` O(n). **Space:** O(1) per operation, O(n) for the list.",
    },
    {
      kind: "code",
      id: "ll-merge-sorted",
      title: "Merge two sorted lists",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`mergeTwoLists(a, b)\` that merges two **sorted** singly linked lists into one sorted list by **splicing the existing nodes** together (no new value nodes), and returns its head. When values are equal, take the node from \`a\` first (stable merge).

**Constraints**
- 0 ≤ length of each list ≤ 5 · 10⁴; values are integers, possibly negative or duplicated.

**Example:** \`toArray(mergeTwoLists(fromArray([1, 2, 4]), fromArray([1, 3, 4])))\` → \`[1, 1, 2, 3, 4, 4]\`.`,
      requirements: ["Reuse the input nodes", "Stable: ties take from `a` first", "Handle empty lists"],
      input: "toArray(mergeTwoLists(fromArray([1, 2, 4]), fromArray([1, 3, 4])))",
      expectedOutput: "[1, 1, 2, 3, 4, 4]",
      starter: `${helpers}
function mergeTwoLists(a, b) {
  return a;
}
`,
      hints: [
        "Create a dummy node and a `tail` pointer to the end of the merged list.",
        "While both lists have nodes, attach the smaller head (`a` on ties) to `tail.next` and advance that list.",
        "When one list runs out, attach the remainder of the other in one step: `tail.next = a ?? b`.",
      ],
      tests: [
        { description: "example", call: "toArray(mergeTwoLists(fromArray([1, 2, 4]), fromArray([1, 3, 4])))", expected: [1, 1, 2, 3, 4, 4] },
        { description: "one empty", call: "[toArray(mergeTwoLists(null, fromArray([0]))), toArray(mergeTwoLists(fromArray([5]), null))]", expected: [[0], [5]] },
        { description: "both empty", call: "mergeTwoLists(null, null)", expected: null },
        { description: "stable on ties: node from a first", call: "(() => { const a = fromArray([2]); const b = fromArray([2]); return mergeTwoLists(a, b) === a; })()", expected: true, hidden: true },
        { description: "negatives and interleaving", call: "toArray(mergeTwoLists(fromArray([-5, 0, 10]), fromArray([-7, 1, 2, 3, 20])))", expected: [-7, -5, 0, 1, 2, 3, 10, 20], hidden: true },
        { description: "large lists reuse nodes", call: "(() => { const a = fromArray(Array.from({ length: 50000 }, (_, i) => 2 * i)); const b = fromArray(Array.from({ length: 50000 }, (_, i) => 2 * i + 1)); const m = toArray(mergeTwoLists(a, b)); return [m.length, m[0], m[99999], m.every((v, i) => v === i)]; })()", expected: [100000, 0, 99999, true], hidden: true },
      ],
      solution: `${helpers}
function mergeTwoLists(a, b) {
  const dummy = new ListNode(0);
  let tail = dummy;
  while (a && b) {
    if (a.val <= b.val) {
      tail.next = a;
      a = a.next;
    } else {
      tail.next = b;
      b = b.next;
    }
    tail = tail.next;
  }
  tail.next = a ?? b; // attach whatever remains
  return dummy.next;
}`,
      explanation: "The dummy node removes the special case of choosing the first head. Each step moves one node, and `<=` makes ties take from `a` first, keeping the merge stable. Attaching the leftover list is O(1) because it is already sorted. **Time:** O(n + m). **Space:** O(1): only pointers change. This is the merge step of merge sort on linked lists.",
    },
  ],

  quiz: [
    {
      id: "ll1-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the time complexity of accessing the k-th element of a singly linked list?",
      options: ["O(1)", "O(log k)", "O(k)", "O(n²)"],
      answer: 2,
      explanation: "You must follow k `next` pointers from the head; there is no address arithmetic.",
    },
    {
      id: "ll1-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const c = { val: 3, next: null };\nconst b = { val: 2, next: c };\nconst a = { val: 1, next: b };\na.next = a.next.next;\nlet s = "";\nfor (let n = a; n; n = n.next) s += n.val;\nconsole.log(s);` },
      options: ["123", "13", "12", "1"],
      answer: 1,
      explanation: "`a.next = a.next.next` skips node b, unlinking it. Traversal visits 1 then 3.",
    },
    {
      id: "ll1-q3",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which operations are O(1) on a doubly linked list with head and tail pointers? (Select all that apply)",
      options: ["Insert at front", "Remove last", "Remove a node you hold a reference to", "Find the node with value x", "Append"],
      answers: [0, 1, 2, 4],
      explanation: "All structural changes at known positions are O(1). Searching by value still requires a linear walk.",
    },
    {
      id: "ll1-q4",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Iterating over a linked list of n numbers is typically as fast as iterating over an array of n numbers, since both are O(n).",
      answer: false,
      explanation: "Arrays are contiguous and cache-friendly; list nodes are scattered and each step is a dependent pointer load, often several times slower.",
    },
  ],

  recap: [
    "A linked list is a chain of nodes connected by `next` (and `prev`) pointers.",
    "O(1) insert/remove at known positions; O(n) access by index or value.",
    "Always save a pointer before overwriting it; reversal uses prev/curr/next.",
    "Dummy (sentinel) nodes remove head and tail special cases.",
    "Doubly linked lists delete held nodes in O(1) at the cost of an extra pointer.",
  ],

  flashcards: [
    { id: "ll1-fc1", kind: "definition", front: "Sentinel (dummy) node", back: "A placeholder node before the head (and/or after the tail) so every real node has neighbours, eliminating edge cases." },
    { id: "ll1-fc2", kind: "syntax", front: "The 4 steps to reverse a list", back: "`next = curr.next; curr.next = prev; prev = curr; curr = next;`" },
    { id: "ll1-fc3", kind: "concept", front: "Why are lists slower to iterate than arrays?", back: "Poor cache locality: nodes are scattered on the heap and each step is a dependent load." },
    { id: "ll1-fc4", kind: "mistake", front: "Common bug when removing the last node", back: "Forgetting to update `tail` (and `size`), so later appends attach to a removed node." },
  ],

  references: [
    { label: "Algorithms, 4th ed.: Bags, Queues and Stacks (linked lists)", url: "https://algs4.cs.princeton.edu/13stacks/" },
    { label: "Introduction to Algorithms (CLRS), Section 10.2: Linked lists", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
    { label: "VisuAlgo: Linked List", url: "https://visualgo.net/en/list" },
  ],
};

export default lesson;
