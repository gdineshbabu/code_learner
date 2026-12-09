import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "hash-map-internals",
  title: "Hash Map Internals: Hash Functions, Collisions, Chaining and Resizing",
  level: "intermediate",
  minutes: 50,
  summary: "Build a hash map from scratch: hash functions, buckets, separate chaining, open addressing with linear probing, load factor and rehashing.",
  objectives: [
    "Explain what makes a good hash function and how keys map to buckets",
    "Implement a hash map with separate chaining and automatic resizing",
    "Implement open addressing with linear probing and tombstones",
    "Reason about load factor, amortized resizing and worst-case behaviour",
  ],
  keyConcepts: ["Hash function", "Bucket index", "Collision", "Separate chaining", "Open addressing", "Linear probing", "Tombstone", "Load factor", "Rehashing"],

  what: `A hash map is an **array of buckets** plus a **hash function**. The hash function turns a key into an integer; taking it modulo the number of buckets gives the index where the entry lives.

Different keys can land in the same bucket: a **collision**. The two classic ways to handle collisions are:

- **Separate chaining**: each bucket holds a small list of entries.
- **Open addressing**: all entries live directly in the array; on a collision you *probe* other slots (e.g. the next one) until you find a free slot.

To keep buckets short, the table **resizes** (typically doubling) once the **load factor** (entries ÷ buckets) passes a threshold, and every entry is **rehashed** into the new array.`,

  why: `You will rarely ship your own hash map, but understanding the internals explains behaviour you *will* meet:

- Why lookups are O(1) **on average** but can degrade under adversarial keys (hash-flooding attacks on web servers in 2011 took down PHP, Java and Python apps).
- Why inserting can occasionally be slow (a resize) and why pre-sizing helps.
- Why mutable objects make bad keys in languages that hash by value, and why JavaScript hashes objects by identity.
- How databases, caches (Redis dictionaries), compilers' symbol tables and consistent hashing in distributed systems are built.

"Implement a hash map" is also a common interview and take-home exercise.`,

  how: `**Put(key, value)**: compute \`h = hash(key)\`, \`i = h % capacity\`. With chaining, scan bucket i for the key: update it if found, otherwise append \`[key, value]\`. Then if \`size / capacity > maxLoad\`, allocate twice as many buckets and re-insert every entry (indices change because the modulus changed).

**Get(key)**: compute i the same way and scan only bucket i.

**Delete(key)**: with chaining, remove the entry from bucket i. With open addressing you cannot simply empty the slot (it would break probe sequences of other keys); you leave a **tombstone** marker that lookups skip over but inserts may reuse.

With a good hash and a bounded load factor, the expected bucket length is constant, so all three operations are O(1) average; resizing costs O(n) but happens geometrically rarely, so it is O(1) amortized.`,

  subtopics: [
    {
      title: "Hash functions for strings",
      body: `A good hash function is **deterministic**, **fast**, and **spreads keys uniformly**. A classic string hash is the polynomial rolling hash: \`h = h * 31 + charCode\`, kept in 32-bit range with \`| 0\` or \`>>> 0\`. Variants like FNV-1a XOR each byte and multiply by a prime.

Summing character codes is a **bad** hash: every anagram collides ("abc", "cab", "bca"). Production hash maps use seeded, attack-resistant functions such as SipHash (Rust, Python) or randomised seeds (V8).`,
      code: {
        language: "javascript",
        code: `function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0; // keep it a 32-bit int
  }
  return h >>> 0; // make it non-negative
}`,
      },
    },
    {
      title: "Separate chaining",
      body: `Each bucket is a list (an array of \`[key, value]\` pairs, or a linked list). Collisions simply extend the list. Chaining tolerates load factors above 1, deletes are easy, and performance degrades gracefully. The cost is extra pointers/allocations per entry and poorer cache locality. Java's \`HashMap\` uses chaining and converts long chains (8+) into red-black trees, bounding the worst case at O(log n).`,
    },
    {
      title: "Open addressing and linear probing",
      body: `All entries live in one flat array. On collision, **linear probing** tries \`i + 1\`, \`i + 2\`, … (wrapping around). It is very cache-friendly, which is why many fast tables (Python's dict, Rust's SwissTable, Google's Abseil) use open addressing variants. Downsides: the load factor must stay well below 1 (typically ≤ 0.5-0.875), clusters of occupied slots grow (**primary clustering**), and deletion needs tombstones. Alternatives include quadratic probing, double hashing and Robin Hood hashing.`,
    },
    {
      title: "Load factor and rehashing",
      body: `Load factor α = n / capacity. For chaining, expected chain length is α, so lookups cost O(1 + α). For linear probing, the expected probes for an unsuccessful search are about ½(1 + 1/(1 − α)²): at α = 0.5 that is 2.5 probes, at α = 0.9 it is 50.5. Tables therefore resize when α exceeds a threshold (0.75 for Java's HashMap, about 0.67 for Python dicts) by allocating a larger array and **reinserting every entry** with the new modulus.`,
    },
  ],

  syntax: {
    body: "The skeleton of a chaining hash map. The exercises ask you to complete it.",
    code: {
      language: "javascript",
      code: `class HashMap {
  constructor(capacity = 8) {
    this.buckets = Array.from({ length: capacity }, () => []);
    this.size = 0;
  }
  index(key) {
    return hashString(String(key)) % this.buckets.length;
  }
  get(key) {
    const bucket = this.buckets[this.index(key)];
    for (const [k, v] of bucket) if (k === key) return v;
    return undefined;
  }
  // set, delete and resize follow the same pattern
}`,
    },
  },

  examples: [
    {
      id: "bad-hash",
      title: "A bad hash function: summing character codes",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const sumHash = (s) => [...s].reduce((h, c) => h + c.charCodeAt(0), 0);
function polyHash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h >>> 0;
}

const keys = ["abc", "acb", "bac", "bca", "cab", "cba"];
const buckets = 13; // a prime bucket count
const sumBuckets = new Set(keys.map((k) => sumHash(k) % buckets));
const polyBuckets = new Set(keys.map((k) => polyHash(k) % buckets));
console.log("sum hash uses", sumBuckets.size, "bucket(s)");
console.log("polynomial hash uses", polyBuckets.size, "bucket(s)");`,
      expectedOutput: `sum hash uses 1 bucket(s)
polynomial hash uses 6 bucket(s)`,
      explanation: "Summing codes ignores order, so all six permutations collide into one bucket and lookups degrade to a linear scan. The polynomial hash weights each position differently and spreads them out. Bucket count matters too: with 16 buckets this particular hash only uses 3 buckets for these keys, because 31 ≡ −1 (mod 16) and the low bits of the hash cancel out. That is why implementations either use prime capacities or mix the hash bits before taking a power-of-two modulus.",
    },
    {
      id: "chaining-demo",
      title: "Watching collisions and a resize",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function polyHash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h >>> 0;
}

let buckets = Array.from({ length: 4 }, () => []);
let size = 0;

function set(key, value) {
  const b = buckets[polyHash(key) % buckets.length];
  const entry = b.find((e) => e[0] === key);
  if (entry) entry[1] = value;
  else {
    b.push([key, value]);
    size++;
  }
  if (size / buckets.length > 0.75) {
    const old = buckets;
    buckets = Array.from({ length: old.length * 2 }, () => []);
    for (const bucket of old) for (const [k, v] of bucket) buckets[polyHash(k) % buckets.length].push([k, v]);
    console.log("resized to", buckets.length, "buckets");
  }
}

for (const k of ["a", "b", "c", "d", "e"]) set(k, k.toUpperCase());
console.log(buckets.map((b) => b.length));`,
      expectedOutput: `resized to 8 buckets
[ 0, 1, 1, 1, 1, 1, 0, 0 ]`,
      explanation: "After the fourth insert the load factor is 1.0 > 0.75, so the table doubles and every entry is reinserted with the new modulus. Single-character keys hash to their char code (97…101), which spreads them across consecutive buckets.",
    },
    {
      id: "probing-demo",
      title: "Linear probing and clustering",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const capacity = 10;
const table = new Array(capacity).fill(null);
let probes = 0;

function insert(key) {
  let i = key % capacity;
  while (table[i] !== null) {
    i = (i + 1) % capacity; // try the next slot
    probes++;
  }
  table[i] = key;
}

for (const k of [12, 22, 32, 5, 42]) insert(k);
console.log(table.map((x) => (x === null ? "." : x)).join(" "));
console.log("extra probes:", probes);`,
      expectedOutput: `. . 12 22 32 5 42 . . .
extra probes: 7`,
      explanation: "12, 22, 32 and 42 all hash to slot 2 and form a contiguous cluster; 5 lands in slot 5 but blocks 42, which must probe past the whole run. Clusters grow as they absorb neighbours, which is why open addressing keeps the load factor low.",
    },
    {
      id: "lru-ish-cache",
      title: "Real-world: a memo cache keyed by arguments",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function memoize(fn) {
  const cache = new Map();
  let hits = 0;
  const wrapped = (...args) => {
    const key = JSON.stringify(args); // canonical key for value-equal arguments
    if (cache.has(key)) {
      hits++;
      return cache.get(key);
    }
    const result = fn(...args);
    cache.set(key, result);
    return result;
  };
  wrapped.stats = () => ({ entries: cache.size, hits });
  return wrapped;
}

const shippingCost = memoize((country, kg) => (country === "DE" ? 5 : 12) + kg * 2);
console.log(shippingCost("DE", 3), shippingCost("US", 1), shippingCost("DE", 3));
console.log(shippingCost.stats());`,
      expectedOutput: `11 14 11
{ entries: 2, hits: 1 }`,
      explanation: "Hash maps are the backbone of caches. Because JavaScript hashes objects by identity, value-equal argument lists need a canonical string key. In production, bound the cache size (LRU eviction, covered in the Linked Lists module) so it cannot grow without limit.",
    },
  ],

  visualization: {
    id: "dsa-hash-table",
    caption: "Insert keys until the load factor crosses the threshold and watch the table double and every key move to a new bucket. Try colliding keys to see a chain grow.",
  },

  internals: `### From hash code to bucket index

If capacity is a power of two, \`hash & (capacity - 1)\` replaces the slower modulo. Because that only uses the low bits, implementations **mix** the hash first (Java XORs the high 16 bits into the low 16) so keys differing only in high bits do not collide.

### Amortized cost of resizing

Doubling at load factor α_max means a resize after n entries costs O(n), and the previous resize happened at n/2. Summing 1 + 2 + 4 + … + n < 2n gives O(1) amortized per insert, exactly like dynamic arrays. Real-time systems that cannot tolerate a pause use **incremental rehashing**: Redis keeps two tables and migrates a few buckets on each operation.

### Worst cases and defences

- **Adversarial keys**: if an attacker knows the hash function, they can send thousands of colliding keys (e.g. JSON object keys or form fields), turning each insert into O(n) and the request into O(n²). Defences: randomised per-process seeds (V8, Python), keyed hashes like SipHash, and tree-ified buckets (Java).
- **Deletion in open addressing**: removing an entry by setting its slot to empty would make later keys in the same probe chain unreachable. Tombstones keep the chain intact; too many tombstones slow lookups, so tables rebuild when tombstones accumulate.

### Iteration order

A plain hash table iterates in bucket order, which looks random and changes on resize. JavaScript's \`Map\` and Python's \`dict\` (since 3.7) instead keep a separate insertion-ordered entries array, so iteration order is predictable.`,

  mistakes: [
    {
      title: "Forgetting to rehash on resize",
      explanation: "Copying buckets to the same indices in a bigger array is wrong: the bucket index depends on the capacity. Every entry must be reinserted using the new capacity.",
      wrong: { language: "javascript", code: `const bigger = new Array(cap * 2);\nfor (let i = 0; i < cap; i++) bigger[i] = buckets[i]; // keys now unreachable` },
      right: { language: "javascript", code: `for (const bucket of old)\n  for (const [k, v] of bucket)\n    buckets[hash(k) % buckets.length].push([k, v]);` },
    },
    {
      title: "Emptying a slot on delete with open addressing",
      explanation: "A lookup stops at the first empty slot. If you empty a slot in the middle of a probe chain, keys stored after it become unfindable. Use a tombstone marker.",
    },
    {
      title: "Producing negative indices",
      explanation: "`(h * 31 + c) | 0` can be negative, and in JavaScript `-7 % 8` is `-7`. Convert with `>>> 0` or use `((h % m) + m) % m` before indexing.",
      wrong: { language: "javascript", code: `const i = hash % capacity; // may be negative` },
      right: { language: "javascript", code: `const i = (hash >>> 0) % capacity;` },
    },
  ],

  bestPractices: [
    "Never roll your own hash map in production JavaScript; use `Map`/`Set`. Implement one to understand costs.",
    "Pre-size or batch-build tables when you know the final size, to avoid repeated resizes.",
    "Use immutable values (strings, numbers) or stable identities as keys.",
    "Keep load factor bounded: ≤ 0.75 for chaining, ≤ 0.5-0.7 for linear probing.",
    "Protect services that hash untrusted input with seeded hashes and limits on key counts.",
  ],

  interview: [
    {
      question: "Compare separate chaining and open addressing.",
      answer: "Chaining stores colliding entries in per-bucket lists: simple deletes, tolerates high load factors, but uses extra memory and has poor cache locality. Open addressing stores everything in one array and probes on collision: cache-friendly and compact, but needs a low load factor, suffers clustering (linear probing) and requires tombstones for deletion.",
      level: "intermediate",
    },
    {
      question: "Why do hash maps double their capacity instead of adding a fixed number of buckets?",
      answer: "Geometric growth makes the total rehashing work over n inserts O(n), so each insert is O(1) amortized. Adding a constant number of buckets would trigger a full rehash every constant number of inserts, making total work O(n²).",
      level: "intermediate",
    },
    {
      question: "What is a hash-flooding attack and how do runtimes defend against it?",
      answer: "An attacker submits many keys that collide under a known hash function, degrading the server's hash table to O(n) per operation and O(n²) per request. Defences include randomised per-process seeds, keyed hash functions like SipHash, converting long chains into balanced trees, and limiting the number of parameters or keys accepted.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "hm-top-k-frequent",
      title: "Top K frequent elements with bucket sort",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`topKFrequent(nums, k)\` returning the \`k\` most frequent values. Order the result by **frequency descending**, breaking ties by **value ascending**.

Aim for O(n) using a frequency map plus **bucket sort by frequency** (bucket i holds values that occur i times), instead of sorting all entries.

**Constraints**
- 1 ≤ nums.length ≤ 10⁵, 1 ≤ k ≤ number of distinct values.

**Example:** \`topKFrequent([1, 1, 1, 2, 2, 3], 2)\` → \`[1, 2]\`.`,
      requirements: ["Count with a Map", "Group values by frequency in buckets", "Frequency descending, ties by value ascending"],
      input: "topKFrequent([1, 1, 1, 2, 2, 3], 2)",
      expectedOutput: "[1, 2]",
      starter: `function topKFrequent(nums, k) {
  return [];
}
`,
      hints: [
        "First build `counts: Map<value, frequency>`.",
        "Create `buckets = Array.from({ length: nums.length + 1 }, () => [])` and push each value into `buckets[freq]`.",
        "Walk buckets from the highest frequency down; sort each (small) bucket ascending for ties; stop after k values.",
      ],
      tests: [
        { description: "example", call: "topKFrequent([1, 1, 1, 2, 2, 3], 2)", expected: [1, 2] },
        { description: "k = 1, single element", call: "topKFrequent([7], 1)", expected: [7] },
        { description: "ties broken by value", call: "topKFrequent([4, 4, 2, 2, 9, 9, 1], 2)", expected: [2, 4] },
        { description: "negatives and all distinct", call: "topKFrequent([-1, -5, 3], 3)", expected: [-5, -1, 3], hidden: true },
        { description: "large input", call: "topKFrequent(Array.from({ length: 100000 }, (_, i) => i % 1000 < 3 ? 1 : i % 1000), 2)", expected: [1, 3], hidden: true },
      ],
      solution: `function topKFrequent(nums, k) {
  const counts = new Map();
  for (const x of nums) counts.set(x, (counts.get(x) ?? 0) + 1);

  const buckets = Array.from({ length: nums.length + 1 }, () => []);
  for (const [value, freq] of counts) buckets[freq].push(value);

  const result = [];
  for (let freq = buckets.length - 1; freq > 0 && result.length < k; freq--) {
    const group = buckets[freq].sort((a, b) => a - b);
    for (const value of group) {
      if (result.length === k) break;
      result.push(value);
    }
  }
  return result;
}`,
      explanation: "A frequency is at most n, so an array of n + 1 buckets indexed by frequency replaces a comparison sort. Walking from the top bucket yields the most frequent values first. **Time:** O(n) plus sorting within tied buckets (O(d log d) in the worst case for d distinct values with equal counts). **Space:** O(n). In the large test, value 1 occurs 300 times and values 3..999 occur 100 times each, so the answer is 1 then the smallest of the rest, 3.",
    },
    {
      kind: "code",
      id: "hm-chaining-map",
      title: "Implement a hash map with separate chaining",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`class HashMap\` for **string keys** using **separate chaining**. Do not use \`Map\`, \`Set\` or object property lookups for storage: buckets must be arrays of \`[key, value]\` pairs.

- \`constructor(capacity = 8)\`
- \`set(key, value)\`: insert or update. After inserting a new key, if \`size / capacity > 0.75\`, **double** the capacity and rehash.
- \`get(key)\` → value or \`undefined\`; \`has(key)\` → boolean; \`delete(key)\` → \`true\` if removed.
- \`size\` and \`capacity\` properties; \`keys()\` returns all keys **sorted** ascending.

Use the provided \`hashString\`.

**Example:** after inserting 7 keys into a map with capacity 8, \`capacity\` is 16.`,
      requirements: ["Buckets are arrays of [key, value] pairs", "Update existing keys without growing size", "Resize to double capacity when load factor > 0.75, rehashing every entry"],
      input: "const m = new HashMap(); m.set('a', 1); m.set('a', 2); [m.get('a'), m.size]",
      expectedOutput: "[2, 1]",
      starter: `function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return h >>> 0;
}

class HashMap {
  constructor(capacity = 8) {
    this.capacity = capacity;
    this.size = 0;
    this.buckets = Array.from({ length: capacity }, () => []);
  }
  set(key, value) {}
  get(key) {}
  has(key) {
    return false;
  }
  delete(key) {
    return false;
  }
  keys() {
    return [];
  }
}
`,
      hints: [
        "Write a helper `bucketFor(key)` returning `this.buckets[hashString(key) % this.capacity]`.",
        "In `set`, scan the bucket: if the key exists, update the pair and return. Otherwise push a new pair, increment size, and check the load factor.",
        "To resize: keep the old buckets, create `capacity * 2` empty ones, and reinsert every pair using the new capacity (do not call `set` recursively in a way that double-counts size). For `delete`, `splice` the pair out of its bucket.",
      ],
      tests: [
        { description: "set, get and update", call: "(() => { const m = new HashMap(); m.set('a', 1); m.set('b', 2); m.set('a', 3); return [m.get('a'), m.get('b'), m.get('zzz') === undefined, m.size]; })()", expected: [3, 2, true, 2] },
        { description: "has and delete", call: "(() => { const m = new HashMap(); m.set('x', 0); const a = m.has('x'); const d1 = m.delete('x'); const d2 = m.delete('x'); return [a, d1, d2, m.has('x'), m.size]; })()", expected: [true, true, false, false, 0] },
        { description: "resizes after crossing 0.75", call: "(() => { const m = new HashMap(); for (let i = 0; i < 6; i++) m.set('k' + i, i); const before = m.capacity; m.set('k6', 6); return [before, m.capacity, m.size, m.get('k3')]; })()", expected: [8, 16, 7, 3] },
        { description: "keys sorted and falsy values stored", call: "(() => { const m = new HashMap(2); m.set('b', ''); m.set('a', false); m.set('c', 0); return [m.keys(), m.has('b'), m.get('a')]; })()", expected: [["a", "b", "c"], true, false], hidden: true },
        { description: "10,000 keys all retrievable, buckets used for storage", call: "(() => { const m = new HashMap(); for (let i = 0; i < 10000; i++) m.set('key' + i, i); let ok = true; for (let i = 0; i < 10000; i++) if (m.get('key' + i) !== i) ok = false; const stored = m.buckets.reduce((n, b) => n + b.length, 0); return [ok, m.size, m.capacity, stored]; })()", expected: [true, 10000, 16384, 10000], hidden: true },
      ],
      solution: `function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return h >>> 0;
}

class HashMap {
  constructor(capacity = 8) {
    this.capacity = capacity;
    this.size = 0;
    this.buckets = Array.from({ length: capacity }, () => []);
  }

  bucketFor(key) {
    return this.buckets[hashString(key) % this.capacity];
  }

  set(key, value) {
    const bucket = this.bucketFor(key);
    for (const pair of bucket) {
      if (pair[0] === key) {
        pair[1] = value; // update in place
        return;
      }
    }
    bucket.push([key, value]);
    this.size++;
    if (this.size / this.capacity > 0.75) this.resize(this.capacity * 2);
  }

  resize(newCapacity) {
    const old = this.buckets;
    this.capacity = newCapacity;
    this.buckets = Array.from({ length: newCapacity }, () => []);
    for (const bucket of old) {
      for (const pair of bucket) this.bucketFor(pair[0]).push(pair); // rehash
    }
  }

  get(key) {
    for (const [k, v] of this.bucketFor(key)) if (k === key) return v;
    return undefined;
  }

  has(key) {
    return this.bucketFor(key).some((pair) => pair[0] === key);
  }

  delete(key) {
    const bucket = this.bucketFor(key);
    const i = bucket.findIndex((pair) => pair[0] === key);
    if (i === -1) return false;
    bucket.splice(i, 1); // buckets are short, so this is O(1) on average
    this.size--;
    return true;
  }

  keys() {
    const out = [];
    for (const bucket of this.buckets) for (const [k] of bucket) out.push(k);
    return out.sort();
  }
}`,
      explanation: "The hash picks one bucket; only that bucket is scanned, and the 0.75 load-factor cap keeps buckets short on average. Resizing reinserts every pair because indices depend on capacity. `has` checks key presence rather than value truthiness, so falsy values are handled. **Time:** `get`/`set`/`has`/`delete` O(1) average, O(n) worst case; `set` is O(1) amortized including resizes; `keys` O(n log n) because of sorting. **Space:** O(n + capacity).",
    },
    {
      kind: "code",
      id: "hm-open-addressing-set",
      title: "Open-addressing hash set with tombstones",
      difficulty: "expert",
      language: "javascript",
      prompt: `Implement \`class ProbingSet\` storing **non-negative integers** in a single flat array using **open addressing with linear probing**. Do not use \`Map\`/\`Set\`.

- \`constructor(capacity = 8)\`: \`this.slots = new Array(capacity).fill(EMPTY)\`.
- Home slot of \`x\` is \`x % capacity\`; on collision try the next slot, wrapping around.
- \`add(x)\` → \`true\` if inserted, \`false\` if already present. Reuse the first tombstone found on the probe path. If \`(size + tombstones) / capacity > 0.5\` after inserting, rebuild into **double** capacity (dropping tombstones).
- \`has(x)\` → boolean; it must **skip tombstones** and stop at an EMPTY slot.
- \`remove(x)\` → \`true\` if removed; replace the value with \`TOMBSTONE\`.
- \`size\`, \`capacity\` properties; \`values()\` → sorted ascending array.

**Example:** with capacity 8, add 1, 9, 17 (all home slot 1), remove 9, then \`has(17)\` must still be \`true\`.`,
      requirements: ["Single flat array, linear probing", "Deletion leaves a tombstone", "Lookups skip tombstones; inserts may reuse them", "Rebuild at load > 0.5 including tombstones"],
      input: "const s = new ProbingSet(); s.add(1); s.add(9); s.add(17); s.remove(9); s.has(17)",
      expectedOutput: "true",
      starter: `const EMPTY = null;
const TOMBSTONE = -1;

class ProbingSet {
  constructor(capacity = 8) {
    this.capacity = capacity;
    this.size = 0;
    this.tombstones = 0;
    this.slots = new Array(capacity).fill(EMPTY);
  }
  add(x) {
    return false;
  }
  has(x) {
    return false;
  }
  remove(x) {
    return false;
  }
  values() {
    return [];
  }
}
`,
      hints: [
        "Write a probe loop: `for (let step = 0, i = x % cap; step < cap; step++, i = (i + 1) % cap)` and stop at EMPTY.",
        "In `add`, remember the first TOMBSTONE you pass; if you reach EMPTY without finding x, insert at that tombstone (decrementing `tombstones`) or at the EMPTY slot.",
        "`remove` writes TOMBSTONE and increments `tombstones`. To rebuild: collect live values, reset slots to `2 * capacity` EMPTY slots, zero the counters and re-add.",
      ],
      tests: [
        { description: "add and has", call: "(() => { const s = new ProbingSet(); return [s.add(3), s.add(3), s.has(3), s.has(4), s.size]; })()", expected: [true, false, true, false, 1] },
        { description: "remove keeps probe chain intact", call: "(() => { const s = new ProbingSet(); s.add(1); s.add(9); s.add(17); const r = s.remove(9); return [r, s.has(9), s.has(17), s.size]; })()", expected: [true, false, true, 2] },
        { description: "rebuild doubles capacity at load > 0.5", call: "(() => { const s = new ProbingSet(); [0, 1, 2, 3].forEach((x) => s.add(x)); const before = s.capacity; s.add(4); return [before, s.capacity, s.values()]; })()", expected: [8, 16, [0, 1, 2, 3, 4]] },
        { description: "tombstone is reused, not duplicated", call: "(() => { const s = new ProbingSet(); s.add(1); s.add(9); s.remove(1); s.add(9); s.add(1); return [s.size, s.slots[1], s.slots[2], s.tombstones]; })()", expected: [2, 1, 9, 0], hidden: true },
        { description: "tombstones count towards the rebuild threshold", call: "(() => { const s = new ProbingSet(); [10, 11, 12].forEach((x) => s.add(x)); s.remove(10); s.remove(11); s.add(18); s.add(13); const mid = [s.capacity, s.tombstones]; s.add(14); return [mid, [s.capacity, s.tombstones], s.values()]; })()", expected: [[8, 1], [16, 0], [12, 13, 14, 18]], hidden: true },
        { description: "many inserts and removes", call: "(() => { const s = new ProbingSet(); for (let i = 0; i < 5000; i++) s.add(i * 3); for (let i = 0; i < 5000; i += 2) s.remove(i * 3); let ok = true; for (let i = 0; i < 5000; i++) if (s.has(i * 3) !== (i % 2 === 1)) ok = false; return [ok, s.size, s.has(1)]; })()", expected: [true, 2500, false], hidden: true },
      ],
      solution: `const EMPTY = null;
const TOMBSTONE = -1;

class ProbingSet {
  constructor(capacity = 8) {
    this.capacity = capacity;
    this.size = 0;
    this.tombstones = 0;
    this.slots = new Array(capacity).fill(EMPTY);
  }

  add(x) {
    let firstTomb = -1;
    let i = x % this.capacity;
    for (let step = 0; step < this.capacity; step++) {
      const v = this.slots[i];
      if (v === EMPTY) break;
      if (v === TOMBSTONE) {
        if (firstTomb === -1) firstTomb = i;
      } else if (v === x) {
        return false; // already present
      }
      i = (i + 1) % this.capacity;
    }
    if (firstTomb !== -1) {
      this.slots[firstTomb] = x;
      this.tombstones--;
    } else {
      this.slots[i] = x;
    }
    this.size++;
    if ((this.size + this.tombstones) / this.capacity > 0.5) this.rebuild(this.capacity * 2);
    return true;
  }

  find(x) {
    let i = x % this.capacity;
    for (let step = 0; step < this.capacity; step++) {
      const v = this.slots[i];
      if (v === EMPTY) return -1;  // chain ends: not present
      if (v === x) return i;       // tombstones are skipped
      i = (i + 1) % this.capacity;
    }
    return -1;
  }

  has(x) {
    return this.find(x) !== -1;
  }

  remove(x) {
    const i = this.find(x);
    if (i === -1) return false;
    this.slots[i] = TOMBSTONE;
    this.size--;
    this.tombstones++;
    return true;
  }

  rebuild(newCapacity) {
    const live = this.slots.filter((v) => v !== EMPTY && v !== TOMBSTONE);
    this.capacity = newCapacity;
    this.slots = new Array(newCapacity).fill(EMPTY);
    this.size = 0;
    this.tombstones = 0;
    for (const v of live) this.add(v);
  }

  values() {
    return this.slots.filter((v) => v !== EMPTY && v !== TOMBSTONE).sort((a, b) => a - b);
  }
}`,
      explanation: "Lookups follow the probe sequence from the home slot until an EMPTY slot proves absence; tombstones keep later keys in the chain reachable. Inserts must still scan to EMPTY (to avoid adding a duplicate that sits beyond a tombstone) but reuse the first tombstone seen. Counting tombstones in the load factor forces periodic rebuilds that clear them, keeping probe sequences short. **Time:** O(1) expected per operation at load ≤ 0.5; rebuilds are O(n) but amortized O(1). **Space:** O(capacity) = O(n).",
    },
  ],

  quiz: [
    {
      id: "hmi-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the load factor of a hash table with 12 entries and 16 buckets?",
      options: ["0.25", "0.75", "1.33", "4"],
      answer: 1,
      explanation: "Load factor = entries / buckets = 12 / 16 = 0.75.",
    },
    {
      id: "hmi-q2",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After a resize, some previously inserted keys can no longer be found. What is the most likely bug?",
      options: ["The hash function is too slow", "Buckets were copied to the same indices instead of rehashing with the new capacity", "The load factor threshold is too low", "Keys are strings"],
      answer: 1,
      explanation: "The bucket index is `hash % capacity`. Changing capacity changes indices, so every entry must be reinserted.",
    },
    {
      id: "hmi-q3",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about linear probing are true? (Select all that apply)",
      options: [
        "It is cache-friendly because probes touch adjacent slots",
        "Deleting by emptying the slot can break lookups of other keys",
        "It works well at load factors close to 1",
        "It suffers from primary clustering",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Expected probes explode as α approaches 1.", null],
      explanation: "Linear probing is fast at moderate load, needs tombstones for deletion and forms clusters; performance collapses near full capacity.",
    },
    {
      id: "hmi-q4",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Summing character codes is a good string hash because it is fast and deterministic.",
      answer: false,
      explanation: "It is fast and deterministic but distributes poorly: all anagrams collide and sums cluster in a narrow range.",
    },
    {
      id: "hmi-q5",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "In open addressing, the marker left in a slot when a key is deleted is called a ____.",
      accepted: ["tombstone", "tombstones"],
      explanation: "Tombstones tell lookups to keep probing and tell inserts the slot may be reused.",
    },
  ],

  recap: [
    "A hash map = bucket array + hash function; index = hash mod capacity.",
    "Collisions are handled by chaining (lists per bucket) or open addressing (probing).",
    "Load factor drives performance; tables double and rehash to keep it bounded.",
    "Doubling makes resizing O(1) amortized per insert.",
    "Open addressing needs tombstones for deletion and a low load factor.",
    "Worst case is O(n) per operation; seeded hashes defend against attacks.",
  ],

  flashcards: [
    { id: "hmi-fc1", kind: "definition", front: "Load factor", back: "Entries ÷ buckets. Kept below a threshold (e.g. 0.75) by resizing." },
    { id: "hmi-fc2", kind: "concept", front: "Why must you rehash on resize?", back: "Bucket index depends on capacity (`hash % capacity`); new capacity → new indices." },
    { id: "hmi-fc3", kind: "concept", front: "Tombstone", back: "Marker for a deleted slot in open addressing: lookups continue past it, inserts may reuse it." },
    { id: "hmi-fc4", kind: "interview", front: "How does Java's HashMap bound worst-case chain lookups?", back: "Chains longer than 8 are converted into red-black trees: O(log n) worst case." },
  ],

  references: [
    { label: "Algorithms, 4th ed.: Hash Tables", url: "https://algs4.cs.princeton.edu/34hash/" },
    { label: "Introduction to Algorithms (CLRS), Chapter 11: Hash Tables", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
    { label: "V8 source design: deterministic hash tables (OrderedHashTable)", url: "https://v8.dev/blog/hash-code" },
  ],
};

export default lesson;
