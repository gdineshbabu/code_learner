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

const cycleHelper = `// Builds a list and links the tail back to the node at index pos (-1 = no cycle).
function withCycle(values, pos) {
  const head = fromArray(values);
  if (pos < 0 || !head) return head;
  let tail = head;
  let target = null;
  for (let i = 0; tail; i++) {
    if (i === pos) target = tail;
    if (!tail.next) break;
    tail = tail.next;
  }
  tail.next = target;
  return head;
}
`;

const lesson: Lesson = {
  slug: "linked-list-techniques",
  title: "Linked List Techniques: Fast/Slow Pointers, Gaps and LRU Caches",
  level: "intermediate",
  minutes: 50,
  summary: "Solve classic list problems with two pointers moving at different speeds or a fixed gap, and combine a doubly linked list with a hash map to build an O(1) LRU cache.",
  objectives: [
    "Detect cycles and find the middle node with Floyd's fast/slow pointers",
    "Remove the n-th node from the end in one pass using a pointer gap",
    "Design an LRU cache with O(1) get and put",
    "Explain why combining structures beats either one alone",
  ],
  keyConcepts: ["Fast and slow pointers", "Floyd's cycle detection", "Pointer gap", "Middle of list", "LRU eviction", "Hash map + doubly linked list"],

  what: `Most linked-list problems are solved with a handful of reusable **pointer techniques** rather than new data structures:

- **Fast and slow pointers** (tortoise and hare): one pointer moves two steps for every one step of the other. It finds the middle of a list and detects cycles in O(1) extra space.
- **Fixed gap**: start a second pointer k nodes ahead; when the leader hits the end, the follower is k nodes from the end.
- **Composition**: pairing a doubly linked list (order) with a hash map (lookup) yields structures like the **LRU cache**, where both lookup and reordering are O(1).`,

  why: `These techniques show up in real systems, not just interviews:

- **Cycle detection** guards against corrupted pointer structures, infinite redirect chains, and appears in pseudo-random number generator analysis (Pollard's rho) and in detecting loops in iterated functions.
- **LRU caches** are everywhere: CPU caches approximate LRU, databases keep LRU buffer pools, CDNs and browsers evict least-recently-used objects, and libraries like \`lru-cache\` (npm) power memoisation in Node.js applications.
- One-pass algorithms matter when the data is a stream or a list you can only traverse forwards.`,

  how: `**Fast/slow:** move \`slow = slow.next\` and \`fast = fast.next.next\`. If the list ends, \`fast\` reaches \`null\` first, and \`slow\` is at the middle. If there is a cycle, \`fast\` enters it and gains one node per step on \`slow\`, so they must meet inside the cycle.

**Gap:** advance \`lead\` n steps; then move \`lead\` and \`trail\` together until \`lead\` reaches the last node. \`trail\` is now just before the n-th node from the end, ready to unlink it. A dummy head handles removing the first node.

**LRU cache:** a \`Map<key, node>\` finds nodes in O(1); a doubly linked list keeps nodes ordered from most to least recently used. \`get\` moves the node to the front; \`put\` inserts at the front and, when over capacity, removes the node at the back and deletes its key from the map.`,

  subtopics: [
    {
      title: "Finding the middle node",
      body: `When \`fast\` moves twice as fast, it covers the whole list while \`slow\` covers half. Loop while \`fast && fast.next\`: for odd lengths \`slow\` ends on the exact middle; for even lengths it ends on the **second** of the two middle nodes. Use \`while (fast.next && fast.next.next)\` to get the first middle instead (useful for splitting a list in merge sort).`,
      code: {
        language: "javascript",
        code: `function middle(head) {
  let slow = head, fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  return slow;
}`,
      },
    },
    {
      title: "Floyd's cycle detection and finding the entry",
      body: `If slow and fast meet, a cycle exists. To find **where** the cycle starts, reset one pointer to the head and move both one step at a time; they meet at the cycle entry. Proof sketch: let the distance from head to entry be a, and the meeting point be b steps into the cycle of length c. Fast travelled twice as far: 2(a + b) = a + b + kc, so a = kc − b. Walking a steps from the meeting point therefore lands exactly on the entry.

The alternative, a \`Set\` of visited nodes, is simpler but uses O(n) memory.`,
    },
    {
      title: "Why an LRU cache needs two structures",
      body: `A \`Map\` alone gives O(1) lookup but cannot cheaply find and remove the least-recently-used entry *and* reorder entries on access (JavaScript's Map can, via delete-and-reinsert, because it preserves insertion order; most languages' hash maps cannot). A list alone keeps order but lookup is O(n). Storing **list nodes as map values** gives O(1) for both: find the node through the map, then unlink and relink it in O(1) because it is doubly linked.`,
    },
  ],

  syntax: {
    body: "Templates for the three techniques.",
    code: {
      language: "javascript",
      code: `// fast/slow
let slow = head, fast = head;
while (fast && fast.next) { slow = slow.next; fast = fast.next.next; if (slow === fast) break; }

// gap of n
const dummy = { next: head };
let lead = dummy, trail = dummy;
for (let i = 0; i < n; i++) lead = lead.next;
while (lead.next) { lead = lead.next; trail = trail.next; }
trail.next = trail.next.next; // remove n-th from end

// LRU: Map<key, node> + doubly linked list with sentinels
// get: map lookup -> move node to front
// put: insert/update at front -> evict tail.prev when size > capacity`,
    },
  },

  examples: [
    {
      id: "middle-node",
      title: "Middle of a list with fast and slow pointers",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `${helpers}
function middle(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  return slow;
}

console.log(middle(fromArray([1, 2, 3, 4, 5])).val);
console.log(middle(fromArray([1, 2, 3, 4, 5, 6])).val);`,
      expectedOutput: `3
4`,
      explanation: "When `fast` can no longer take two steps, `slow` has taken half as many steps. For even lengths this returns the second middle (4 of 3 and 4). One pass, O(1) space, no need to count the length first.",
    },
    {
      id: "cycle-entry",
      title: "Detecting a cycle and finding its entry",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `${helpers}
${cycleHelper}
function cycleEntry(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) {
      let p = head;                  // phase 2: walk from head and meeting point
      while (p !== slow) {
        p = p.next;
        slow = slow.next;
      }
      return p;
    }
  }
  return null;
}

console.log(cycleEntry(withCycle([3, 2, 0, -4], 1)).val);
console.log(cycleEntry(withCycle([1, 2, 3], -1)));`,
      expectedOutput: `2
null`,
      explanation: "Phase 1 confirms a cycle when the pointers meet. Phase 2 uses the identity a = kc − b: moving one pointer from the head and one from the meeting point at equal speed, they meet at the first node of the cycle (value 2 at index 1).",
    },
    {
      id: "palindrome-list",
      title: "Palindrome list: middle + reverse + compare",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `${helpers}
function isPalindrome(head) {
  let slow = head, fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  // reverse the second half
  let prev = null;
  while (slow) {
    const next = slow.next;
    slow.next = prev;
    prev = slow;
    slow = next;
  }
  // compare halves
  for (let a = head, b = prev; b; a = a.next, b = b.next) {
    if (a.val !== b.val) return false;
  }
  return true;
}

console.log(isPalindrome(fromArray([1, 2, 2, 1])), isPalindrome(fromArray([1, 2, 3])));`,
      expectedOutput: "true false",
      explanation: "Combining techniques: find the middle, reverse the second half in place, then walk both halves together. O(n) time and O(1) space instead of copying values to an array. (Production code would reverse the half back to restore the input.)",
    },
    {
      id: "map-lru",
      title: "Real-world: a tiny LRU using Map insertion order",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `class TinyLRU {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map();
  }
  get(key) {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key);
    this.map.delete(key);       // move to the "most recent" end
    this.map.set(key, value);
    return value;
  }
  set(key, value) {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) {
      const oldest = this.map.keys().next().value; // first inserted = least recent
      this.map.delete(oldest);
    }
  }
}

const cache = new TinyLRU(2);
cache.set("/home", "<html>home</html>");
cache.set("/about", "<html>about</html>");
cache.get("/home");                     // /home is now most recent
cache.set("/blog", "<html>blog</html>"); // evicts /about
console.log([...cache.map.keys()]);`,
      expectedOutput: "[ '/home', '/blog' ]",
      explanation: "JavaScript's Map keeps insertion order and deletes in O(1), so delete-then-set moves a key to the end, and the first key is the least recently used. This is a practical shortcut in JS. The exercise below builds the language-agnostic version with an explicit doubly linked list, which is what you would write in Java, Go or C++.",
    },
  ],

  visualization: {
    id: "dsa-linked-list",
    caption: "Step the fast and slow pointers along the list. Count how many steps fast needs to reach the end, and where slow is at that moment. Then add a cycle and watch them meet.",
  },

  internals: `### Why fast/slow always meets in a cycle

Once both pointers are inside a cycle of length c, the distance from fast to slow (measured forwards) decreases by exactly 1 each step, because fast moves 2 and slow moves 1. A distance that decreases by 1 must hit 0 within c steps, so they meet without fast "jumping over" slow. Total time is O(a + c) = O(n).

### Memory and garbage collection with cycles

Cyclic references are not a problem for JavaScript's tracing garbage collector: it marks objects reachable from roots, so an unreachable cycle is collected. Reference-counting systems (CPython's primary mechanism, older COM, Swift ARC) leak cycles unless they have a separate cycle collector or use weak references.

### Production LRU caches

- npm's \`lru-cache\` preallocates typed arrays for prev/next indices instead of node objects, avoiding per-entry allocations and GC pressure.
- Redis uses an *approximated* LRU: it samples a few random keys and evicts the oldest among them, avoiding the memory cost of a global list.
- Linux's page cache uses two lists (active/inactive), a variant that resists one-off scans flushing the cache.`,

  mistakes: [
    {
      title: "Dereferencing fast.next.next without checks",
      explanation: "`fast.next.next` throws if `fast` or `fast.next` is null. The loop condition must check both.",
      wrong: { language: "javascript", code: `while (fast.next.next) { /* TypeError on short lists */ }` },
      right: { language: "javascript", code: `while (fast && fast.next) {\n  slow = slow.next;\n  fast = fast.next.next;\n}` },
    },
    {
      title: "Removing the n-th from end without a dummy node",
      explanation: "When n equals the list length, the node to remove is the head, which has no predecessor. Starting both pointers at a dummy node makes the head removable like any other node.",
    },
    {
      title: "Forgetting to delete the evicted key from the map",
      explanation: "In an LRU cache, evicting the tail node but leaving its key in the map makes later `get` calls return a stale, unlinked node, and the map grows without bound.",
      wrong: { language: "javascript", code: `const lru = this.tail.prev;\nthis.unlink(lru); // map still holds lru.key` },
      right: { language: "javascript", code: `const lru = this.tail.prev;\nthis.unlink(lru);\nthis.map.delete(lru.key); // store the key on the node for this` },
    },
  ],

  bestPractices: [
    "Reach for fast/slow pointers whenever a problem mentions the middle, cycles or 'k from the end'.",
    "Store the key inside each LRU node so eviction can remove it from the map.",
    "Use sentinel head/tail nodes in doubly linked lists to make unlink/insert branch-free.",
    "In JavaScript, a Map's insertion order gives a compact LRU; use explicit lists when porting to other languages or when you need more control.",
    "Restore input lists you mutate temporarily (e.g. reversing a half) when callers still own them.",
  ],

  interview: [
    {
      question: "How do you detect a cycle in a linked list using O(1) memory?",
      answer: "Floyd's algorithm: move slow one step and fast two steps. If fast reaches null there is no cycle; if they meet, there is one. To find the entry, reset one pointer to the head and advance both one step at a time until they meet. O(n) time, O(1) space.",
      level: "intermediate",
    },
    {
      question: "Design an LRU cache with O(1) get and put.",
      answer: "Combine a hash map from key to node with a doubly linked list ordered by recency (with sentinel head and tail). get: look up the node, move it to the front, return its value. put: if the key exists, update and move to front; otherwise insert a new node at the front and, if size exceeds capacity, remove the node before the tail sentinel and delete its key from the map. All operations are O(1).",
      level: "advanced",
    },
    {
      question: "How do you remove the n-th node from the end in one pass?",
      answer: "Use a dummy node pointing at the head. Advance a lead pointer n steps from the dummy, then move lead and trail together until lead.next is null. trail now precedes the target; set trail.next = trail.next.next and return dummy.next.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "llt-has-cycle",
      title: "Detect a cycle in O(1) space",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`hasCycle(head)\` that returns \`true\` if the linked list contains a cycle. Use **O(1) extra memory** (no Set). The helper \`withCycle(values, pos)\` builds a list whose tail links back to index \`pos\` (\`-1\` for no cycle).

**Constraints**
- 0 ≤ nodes ≤ 10⁴.

**Example:** \`hasCycle(withCycle([3, 2, 0, -4], 1))\` → \`true\`.`,
      requirements: ["Return a boolean", "O(n) time and O(1) extra space", "Handle empty and single-node lists"],
      input: "hasCycle(withCycle([3, 2, 0, -4], 1))",
      expectedOutput: "true",
      starter: `${helpers}
${cycleHelper}
function hasCycle(head) {
  return false;
}
`,
      hints: [
        "A pointer that walks a cyclic list never reaches null. How can two pointers prove a cycle exists?",
        "Move `slow` by one and `fast` by two. If they ever point to the same node, there is a cycle.",
        "Loop while `fast && fast.next`; if the loop ends, there is no cycle.",
      ],
      tests: [
        { description: "cycle to index 1", call: "hasCycle(withCycle([3, 2, 0, -4], 1))", expected: true },
        { description: "no cycle", call: "hasCycle(withCycle([1, 2, 3], -1))", expected: false },
        { description: "self-loop single node", call: "hasCycle(withCycle([1], 0))", expected: true },
        { description: "empty list", call: "hasCycle(null)", expected: false, hidden: true },
        { description: "long list, cycle to the last node", call: "hasCycle(withCycle(Array.from({ length: 10000 }, (_, i) => i), 9999))", expected: true, hidden: true },
        { description: "does not use a Set or Map", call: "/new (Set|Map)/.test(hasCycle.toString())", expected: false, hidden: true },
      ],
      solution: `${helpers}
${cycleHelper}
function hasCycle(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) return true;
  }
  return false;
}`,
      explanation: "Without a cycle, `fast` reaches the end. With one, both pointers eventually circle inside it and the gap closes by one node per step, so they meet. **Time:** O(n). **Space:** O(1). Compare identity (`===`) of nodes, not values: different nodes may share a value.",
    },
    {
      kind: "code",
      id: "llt-remove-nth",
      title: "Remove the n-th node from the end",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`removeNthFromEnd(head, n)\` that removes the n-th node **from the end** of the list in **one pass** and returns the (possibly new) head.

**Constraints**
- 1 ≤ list length ≤ 10⁵, 1 ≤ n ≤ length.

**Example:** \`toArray(removeNthFromEnd(fromArray([1, 2, 3, 4, 5]), 2))\` → \`[1, 2, 3, 5]\`.`,
      requirements: ["One traversal (no counting pass)", "Handle removing the head (n = length)", "Return the head of the result"],
      input: "toArray(removeNthFromEnd(fromArray([1, 2, 3, 4, 5]), 2))",
      expectedOutput: "[1, 2, 3, 5]",
      starter: `${helpers}
function removeNthFromEnd(head, n) {
  return head;
}
`,
      hints: [
        "If one pointer is n nodes ahead of another, where is the trailing pointer when the leader reaches the end?",
        "Start both pointers at a dummy node before the head so the head itself can be removed.",
        "Advance `lead` n times, then advance both until `lead.next` is null; unlink `trail.next`.",
      ],
      tests: [
        { description: "remove 2nd from end", call: "toArray(removeNthFromEnd(fromArray([1, 2, 3, 4, 5]), 2))", expected: [1, 2, 3, 5] },
        { description: "remove the only node", call: "toArray(removeNthFromEnd(fromArray([1]), 1))", expected: [] },
        { description: "remove the last node", call: "toArray(removeNthFromEnd(fromArray([1, 2]), 1))", expected: [1] },
        { description: "remove the head", call: "toArray(removeNthFromEnd(fromArray([1, 2, 3]), 3))", expected: [2, 3], hidden: true },
        { description: "large list", call: "(() => { const r = toArray(removeNthFromEnd(fromArray(Array.from({ length: 100000 }, (_, i) => i)), 50000)); return [r.length, r[49999], r[50000]]; })()", expected: [99999, 49999, 50001], hidden: true },
      ],
      solution: `${helpers}
function removeNthFromEnd(head, n) {
  const dummy = new ListNode(0, head);
  let lead = dummy;
  let trail = dummy;
  for (let i = 0; i < n; i++) lead = lead.next;
  while (lead.next) {
    lead = lead.next;
    trail = trail.next;
  }
  trail.next = trail.next.next; // unlink the n-th from end
  return dummy.next;
}`,
      explanation: "Keeping `lead` exactly n nodes ahead means that when `lead` is on the last node, `trail` is on the node just before the target. The dummy node gives the head a predecessor. **Time:** O(L), one pass. **Space:** O(1).",
    },
    {
      kind: "code",
      id: "llt-lru-cache",
      title: "LRU cache with a hash map and doubly linked list",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`class LRUCache\`:

- \`constructor(capacity)\` (capacity ≥ 1)
- \`get(key)\`: return the value, or \`-1\` if absent. A successful get makes the key **most recently used**.
- \`put(key, value)\`: insert or update the key and make it most recently used. If the number of keys exceeds capacity, evict the **least recently used** key.
- \`keys()\`: return keys ordered from **most** to **least** recently used.

Both \`get\` and \`put\` must be **O(1)**. Use a \`Map\` from key to node plus your own **doubly linked list** (do not rely on Map insertion order for recency: the test inspects \`keys()\` produced by walking your list).`,
      requirements: ["O(1) get and put", "Doubly linked list with nodes storing key and value", "Evict the least recently used key and delete it from the map"],
      input: "const c = new LRUCache(2); c.put(1, 1); c.put(2, 2); c.get(1); c.put(3, 3); [c.get(2), c.keys()]",
      expectedOutput: "[-1, [3, 1]]",
      starter: `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map();
  }
  get(key) {
    return -1;
  }
  put(key, value) {}
  keys() {
    return [];
  }
}
`,
      hints: [
        "Use sentinel `head` and `tail` nodes; the node after `head` is the most recent, the node before `tail` the least recent.",
        "Write two helpers: `unlink(node)` and `addFront(node)`. `get` and updates call unlink + addFront.",
        "On insert, if `map.size > capacity`, take `tail.prev`, unlink it, and `map.delete(node.key)`.",
      ],
      tests: [
        { description: "classic sequence", call: "(() => { const c = new LRUCache(2); c.put(1, 1); c.put(2, 2); const a = c.get(1); c.put(3, 3); return [a, c.get(2), c.get(3), c.keys()]; })()", expected: [1, -1, 3, [3, 1]] },
        { description: "update moves key to front without eviction", call: "(() => { const c = new LRUCache(2); c.put('a', 1); c.put('b', 2); c.put('a', 10); c.put('c', 3); return [c.get('a'), c.get('b'), c.keys()]; })()", expected: [10, -1, ["a", "c"]] },
        { description: "capacity 1", call: "(() => { const c = new LRUCache(1); c.put(1, 1); c.put(2, 2); return [c.get(1), c.get(2), c.keys()]; })()", expected: [-1, 2, [2]] },
        { description: "get on missing key does not change order", call: "(() => { const c = new LRUCache(3); c.put(1, 1); c.put(2, 2); c.get(9); return c.keys(); })()", expected: [2, 1], hidden: true },
        { description: "falsy values are stored", call: "(() => { const c = new LRUCache(2); c.put('z', 0); return [c.get('z'), c.keys()]; })()", expected: [0, ["z"]], hidden: true },
        { description: "100,000 operations stay fast and bounded", call: "(() => { const c = new LRUCache(100); for (let i = 0; i < 100000; i++) { c.put(i, i); c.get(i - 50); } return [c.map.size, c.get(99999), c.get(0), c.keys().length]; })()", expected: [100, 99999, -1, 100], hidden: true },
      ],
      solution: `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map(); // key -> node
    this.head = { key: null, value: null, prev: null, next: null }; // most recent side
    this.tail = { key: null, value: null, prev: null, next: null }; // least recent side
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }

  unlink(node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
  }

  addFront(node) {
    node.prev = this.head;
    node.next = this.head.next;
    this.head.next.prev = node;
    this.head.next = node;
  }

  get(key) {
    const node = this.map.get(key);
    if (!node) return -1;
    this.unlink(node);
    this.addFront(node);
    return node.value;
  }

  put(key, value) {
    let node = this.map.get(key);
    if (node) {
      node.value = value;
      this.unlink(node);
      this.addFront(node);
      return;
    }
    node = { key, value, prev: null, next: null };
    this.map.set(key, node);
    this.addFront(node);
    if (this.map.size > this.capacity) {
      const lru = this.tail.prev;
      this.unlink(lru);
      this.map.delete(lru.key);
    }
  }

  keys() {
    const out = [];
    for (let n = this.head.next; n !== this.tail; n = n.next) out.push(n.key);
    return out;
  }
}`,
      explanation: "The map finds any node in O(1); the doubly linked list lets us unlink it and move it to the front in O(1) because each node knows both neighbours. Sentinels remove null checks. Nodes store their key so eviction can delete the map entry. **Time:** `get`/`put` O(1); `keys` O(capacity). **Space:** O(capacity).",
    },
  ],

  quiz: [
    {
      id: "llt-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In Floyd's algorithm, how many nodes does the fast pointer advance per step?",
      options: ["1", "2", "n/2", "It depends on the cycle length"],
      answer: 1,
      explanation: "Fast moves two nodes per step and slow moves one; the relative speed of 1 guarantees they meet inside a cycle.",
    },
    {
      id: "llt-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "For the list 10 → 20 → 30 → 40, which value does `slow` end on with the loop `while (fast && fast.next) { slow = slow.next; fast = fast.next.next; }`?",
      options: ["10", "20", "30", "40"],
      answer: 2,
      explanation: "Iterations: slow 20/fast 30, slow 30/fast null. For even lengths this loop stops on the second middle node.",
    },
    {
      id: "llt-q3",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Why does an LRU cache store doubly linked list nodes as map values? (Select all that apply)",
      options: [
        "To find a key's node in O(1)",
        "So a node can be unlinked in O(1) without searching for its predecessor",
        "Because maps cannot store numbers",
        "So the least recently used entry is always at a known end of the list",
      ],
      answers: [0, 1, 3],
      explanation: "The map provides O(1) lookup, the prev pointer provides O(1) unlinking, and the list order exposes the LRU entry at the tail.",
    },
    {
      id: "llt-q4",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Detecting a cycle with a Set of visited nodes uses O(1) extra space.",
      answer: false,
      explanation: "The set stores up to n node references: O(n) space. Floyd's algorithm achieves O(1).",
    },
  ],

  recap: [
    "Fast/slow pointers find the middle and detect cycles in O(1) space.",
    "Resetting one pointer to the head after they meet finds the cycle entry.",
    "A fixed gap of n between two pointers finds the n-th node from the end in one pass.",
    "Dummy nodes make head removal uniform.",
    "LRU cache = hash map (lookup) + doubly linked list (recency), both O(1).",
  ],

  flashcards: [
    { id: "llt-fc1", kind: "concept", front: "Floyd's cycle entry trick", back: "After slow and fast meet, move one pointer to the head and step both by one; they meet at the cycle entry." },
    { id: "llt-fc2", kind: "interview", front: "LRU cache structure", back: "Map<key, node> + doubly linked list with sentinels. get/put move the node to the front; evict tail.prev." },
    { id: "llt-fc3", kind: "syntax", front: "Safe fast/slow loop condition", back: "`while (fast && fast.next)`" },
    { id: "llt-fc4", kind: "mistake", front: "What breaks if LRU eviction forgets the map?", back: "Stale keys still map to unlinked nodes, the map grows unbounded, and `get` returns evicted values." },
  ],

  references: [
    { label: "Floyd's cycle-finding algorithm (cp-algorithms: Tortoise and Hare)", url: "https://cp-algorithms.com/others/tortoise_and_hare.html" },
    { label: "npm lru-cache", url: "https://www.npmjs.com/package/lru-cache" },
    { label: "Redis: Key eviction (approximated LRU)", url: "https://redis.io/docs/latest/develop/reference/eviction/" },
  ],
};

export default lesson;
