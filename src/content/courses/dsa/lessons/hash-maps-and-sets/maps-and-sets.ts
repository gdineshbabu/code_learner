import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "maps-and-sets",
  title: "Hash Maps and Sets in Practice: Map, Set and Counting Patterns",
  level: "beginner",
  minutes: 40,
  summary: "Use JavaScript's Map and Set for O(1) average lookups: frequency counting, grouping, deduplication, set algebra and the 'seen before' pattern.",
  objectives: [
    "Choose between Map, Set and plain objects for a lookup problem",
    "Apply the counting, grouping and seen-before patterns",
    "Explain SameValueZero key equality and why object keys compare by reference",
    "Turn O(n²) search problems into O(n) with a hash-based structure",
  ],
  keyConcepts: ["Hash map", "Hash set", "Map vs Object", "SameValueZero", "Frequency counting", "Grouping by key", "Canonical keys"],

  what: `A **hash map** (dictionary, associative array) stores **key → value** pairs and finds the value for a key in **O(1) average time**, no matter how many entries it holds. A **hash set** stores unique keys only and answers "is x in the set?" in O(1) average.

JavaScript provides both as built-ins: \`Map\` and \`Set\`. Plain objects (\`{}\`) can also act as maps for string keys, but \`Map\` is designed for it: any key type, insertion-ordered iteration, a \`size\` property, and no prototype keys to collide with.`,

  why: `Lookups are the most common operation in software: find a user by id, check whether a token has been revoked, count page views per URL, cache an expensive result, deduplicate events. Doing those with arrays costs O(n) per lookup; with a hash map it is O(1) on average.

In algorithm problems, a hash map is usually the first tool that turns a brute-force O(n²) solution ("for each element, search the rest") into O(n) ("for each element, look up what you need in a map"). Two Sum, anagram grouping, longest consecutive sequence and subarray-sum problems all follow this shape.`,

  how: `A hash map computes a **hash** of the key (a number derived from its contents), maps it to one of many **buckets** in an internal array, and stores the entry there. To look up a key, it hashes it again and only checks the entries in that one bucket. As long as the hash spreads keys evenly and the table grows as it fills, each bucket holds O(1) entries on average. (The next lesson builds one from scratch.)

In JavaScript:

- \`Map\` and \`Set\` compare keys using **SameValueZero**: like \`===\`, except \`NaN\` equals \`NaN\`. \`0\` and \`-0\` are the same key.
- **Objects and arrays are keys by reference**: \`map.set([1, 2], "x")\` cannot be found with a new \`[1, 2]\`. Convert composite keys to a string (\`"1,2"\`) or nest maps.
- Iteration order is **insertion order**, which makes results deterministic.`,

  subtopics: [
    {
      title: "Map vs plain object",
      body: `| | \`Map\` | Object \`{}\` |
|---|---|---|
| Key types | any value | strings and symbols (numbers become strings) |
| Size | \`map.size\` O(1) | \`Object.keys(o).length\` O(n) |
| Order | insertion order | integer-like keys first (ascending), then insertion order |
| Inherited keys | none | \`"constructor"\`, \`"__proto__"\` … unless \`Object.create(null)\` |
| Frequent add/delete | optimised | can degrade to slow dictionary mode |

Use objects for fixed, known shapes (records, JSON). Use \`Map\` for dynamic keys coming from data.`,
    },
    {
      title: "The counting pattern",
      body: `\`counts.set(key, (counts.get(key) ?? 0) + 1)\` builds a frequency table in one pass. Frequency tables answer: most common element, first unique element, whether two collections are permutations of each other, and how many pairs exist.`,
      code: {
        language: "javascript",
        code: `const counts = new Map();
for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);`,
      },
    },
    {
      title: "The grouping pattern and canonical keys",
      body: `To group items that are "equivalent", compute a **canonical key** that is equal for equivalent items and different otherwise, then map key → list. Anagrams share the key of their sorted letters (\`"eat"\` and \`"tea"\` → \`"aet"\`); points on the same line share a normalised slope; case-insensitive emails share their lowercase form.`,
    },
    {
      title: "Set algebra",
      body: `Sets model membership. Since ES2025, \`Set.prototype\` has \`union\`, \`intersection\`, \`difference\`, \`symmetricDifference\`, \`isSubsetOf\` and friends (Node.js 22+, all evergreen browsers). On older runtimes, filter one set against the other: \`[...a].filter((x) => b.has(x))\`. Intersection is O(min(|a|, |b|)) if you iterate the smaller set.`,
      code: {
        language: "javascript",
        code: `const a = new Set([1, 2, 3]);
const b = new Set([2, 3, 4]);
a.intersection(b); // Set(2) { 2, 3 }
a.union(b);        // Set(4) { 1, 2, 3, 4 }
a.difference(b);   // Set(1) { 1 }`,
      },
    },
  ],

  syntax: {
    body: "The Map and Set APIs. All operations are O(1) on average except iteration.",
    code: {
      language: "javascript",
      code: `const m = new Map([["a", 1]]);
m.set("b", 2);         // add or overwrite
m.get("a");            // 1 (undefined if missing)
m.has("c");            // false
m.delete("a");         // true if it existed
m.size;                // 1
for (const [key, value] of m) {}   // insertion order
[...m.keys()], [...m.values()], [...m.entries()];

const s = new Set([3, 1, 3]);      // Set(2) { 3, 1 }
s.add(2); s.has(1); s.delete(3); s.size;

Object.groupBy(items, (x) => x.type);  // ES2024: plain object of arrays
Map.groupBy(items, (x) => x.type);     // ES2024: Map of arrays`,
    },
  },

  examples: [
    {
      id: "key-equality",
      title: "How Map compares keys",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const m = new Map();
m.set(NaN, "not a number");
m.set(0, "zero");
m.set([1, 2], "array key");

console.log(m.get(NaN));      // SameValueZero: NaN finds NaN
console.log(m.get(-0));       // 0 and -0 are the same key
console.log(m.get([1, 2]));   // a different array object
m.set("1,2", "string key");
console.log(m.get(String([1, 2])));
console.log(m.size);`,
      expectedOutput: `not a number
zero
undefined
string key
4`,
      explanation: "Primitive keys compare by value (with NaN equal to itself), object keys by identity. Serialising a composite key to a string makes equal contents map to the same entry.",
    },
    {
      id: "object-pitfall",
      title: "Why plain objects are risky maps",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const counts = {};
for (const w of ["constructor", "a", "a"]) {
  counts[w] = (counts[w] || 0) + 1;
}
console.log(typeof counts.constructor, counts.a);

const safe = new Map();
for (const w of ["constructor", "a", "a"]) {
  safe.set(w, (safe.get(w) ?? 0) + 1);
}
console.log(safe.get("constructor"), safe.get("a"));

const ordered = { b: 1, 2: "x", a: 1, 1: "y" };
console.log(Object.keys(ordered));`,
      expectedOutput: `string 2
1 2
[ '1', '2', 'b', 'a' ]`,
      explanation: "`counts.constructor` initially resolves to the inherited `Object` function, so `function + 1` produces a string. A `Map` has no inherited keys. Objects also reorder integer-like keys before others, which surprises people who rely on insertion order.",
    },
    {
      id: "first-repeat",
      title: "The seen-before pattern: first repeated order id",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function firstRepeat(ids) {
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) return id;
    seen.add(id);
  }
  return null;
}

console.log(firstRepeat(["o1", "o7", "o3", "o7", "o1"]));
console.log(firstRepeat(["o1", "o2"]));`,
      expectedOutput: `o7
null`,
      explanation: "The set remembers everything seen so far, so each element answers 'have I seen you?' in O(1). Total O(n) time, O(n) space, versus O(n²) comparing every pair.",
    },
    {
      id: "rate-limit",
      title: "Real-world: per-user request counting",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const LIMIT = 3;
const windowCounts = new Map(); // userId -> requests in current window

function allow(userId) {
  const used = windowCounts.get(userId) ?? 0;
  if (used >= LIMIT) return false;
  windowCounts.set(userId, used + 1);
  return true;
}

const requests = ["ann", "bob", "ann", "ann", "ann", "bob"];
console.log(requests.map((u) => (allow(u) ? "ok" : "429")).join(" "));
windowCounts.clear(); // a timer would do this every window
console.log(allow("ann"));`,
      expectedOutput: `ok ok ok ok 429 ok
true`,
      explanation: "A fixed-window rate limiter is a hash map from client to counter. In production the map lives in Redis (`INCR` + `EXPIRE`) so all servers share it, but the data structure is the same.",
    },
  ],

  visualization: {
    id: "dsa-hash-table",
    caption: "Insert keys and watch each one hash to a bucket. Notice that a lookup only inspects one bucket, which is why it is O(1) on average regardless of how many keys are stored.",
  },

  internals: `### How V8 implements Map and Set

V8 uses a **deterministic hash table** (based on Tyler Close's design): entries are stored in an insertion-ordered array, and a separate bucket array of chain heads points into it. Lookups hash the key, follow the bucket's chain, and compare with SameValueZero. Deleted entries are marked and compacted when the table is rebuilt, which is why iteration order stays stable and deletes are O(1).

- Strings cache their hash in the string header after the first computation.
- Numbers are hashed from their value; objects get a random identity hash stored on the object the first time it is used as a key.
- Tables grow (roughly double) when they fill up and shrink after many deletions, giving amortized O(1) insert and delete.

### Objects as dictionaries

Objects with a stable set of keys use **hidden classes** (shapes) and inline caches: property access becomes a fixed offset load. Adding and deleting many dynamic keys makes V8 switch the object to *dictionary mode*, a slower hash table. This is another reason to use \`Map\` for data-driven keys.

### Worst case

Average O(1) assumes keys spread evenly across buckets. If many keys collide, a bucket's chain grows and operations degrade towards O(n). Engines use randomised hash seeds so attackers cannot easily craft colliding keys (hash-flooding DoS).`,

  mistakes: [
    {
      title: "Using arrays or objects as Map keys expecting value equality",
      explanation: "Two arrays with the same contents are different keys. Encode composite keys as strings (`r + \",\" + c`) or nest maps (`Map<row, Map<col, value>>`).",
      wrong: { language: "javascript", code: `visited.add([r, c]);\nvisited.has([r, c]); // false: new array each time` },
      right: { language: "javascript", code: `visited.add(r + "," + c);\nvisited.has(r + "," + c); // true` },
    },
    {
      title: "Using `if (map.get(k))` to test membership",
      explanation: "Stored values like `0`, `\"\"` or `false` are falsy, so the check fails for keys that exist. Use `map.has(k)` or compare with `undefined`.",
      wrong: { language: "javascript", code: `if (!counts.get(word)) counts.set(word, 1); // resets a count of 0` },
      right: { language: "javascript", code: `counts.set(word, (counts.get(word) ?? 0) + 1);` },
    },
    {
      title: "Relying on object key order for numeric-looking keys",
      explanation: "Objects list integer-like keys first in ascending order, regardless of insertion order. If order matters, use a `Map` or an array of pairs.",
    },
  ],

  bestPractices: [
    "Default to `Map`/`Set` for dynamic keys; reserve objects for fixed-shape records and JSON.",
    "Use `has` for membership and `?? 0` for counters to handle falsy stored values.",
    "Build canonical keys deliberately (sorted letters, lowercase, `row,col`) and document them.",
    "Iterate the smaller set when intersecting; use ES2025 set methods where available.",
    "Remember the O(n) memory cost: for huge datasets consider sorting, bitsets or probabilistic structures (Bloom filters).",
  ],

  interview: [
    {
      question: "What is the time complexity of Map get/set and why is it only 'average'?",
      answer: "O(1) average: the key is hashed to a bucket and only that bucket is examined. In the worst case many keys collide in one bucket and operations become O(n). Good hash functions, randomised seeds and resizing keep the expected chain length constant.",
      level: "beginner",
    },
    {
      question: "When would you use a plain object instead of a Map?",
      answer: "For records with a fixed, known set of string keys (they benefit from hidden classes and are JSON-serialisable), or when interoperating with APIs that expect objects. For data-driven keys, frequent add/delete, non-string keys or when you need `size` and reliable insertion order, use Map.",
      level: "intermediate",
    },
    {
      question: "How do you find the longest run of consecutive integers in an unsorted array in O(n)?",
      answer: "Put all values in a Set. For each value x that is the start of a run (x − 1 is not in the set), count upwards while x + 1, x + 2, … are in the set. Each number is visited at most twice overall, so the total is O(n) despite the inner while loop.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ms-first-unique",
      title: "First unique character",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`firstUniqChar(s)\` that returns the **index** of the first character that appears exactly once in \`s\`, or \`-1\` if there is none.

**Constraints**
- 0 ≤ s.length ≤ 10⁵, lowercase English letters.
- O(n) time.

**Example:** \`firstUniqChar("leetcode")\` → \`0\`; \`firstUniqChar("loveleetcode")\` → \`2\`.`,
      requirements: ["Return an index or -1", "Two passes at most", "O(n) time"],
      input: `firstUniqChar("loveleetcode")`,
      expectedOutput: "2",
      starter: `function firstUniqChar(s) {
  return 0;
}
`,
      hints: [
        "First count how many times each character occurs.",
        "Then scan the string again in order and return the first index whose count is 1.",
        "A `Map` works; for 26 lowercase letters an array of 26 counts is even faster.",
      ],
      tests: [
        { description: "first char unique", call: `firstUniqChar("leetcode")`, expected: 0 },
        { description: "unique in the middle", call: `firstUniqChar("loveleetcode")`, expected: 2 },
        { description: "no unique character", call: `firstUniqChar("aabb")`, expected: -1 },
        { description: "empty string", call: `firstUniqChar("")`, expected: -1, hidden: true },
        { description: "unique at the very end of a long string", call: `firstUniqChar("ab".repeat(50000) + "z")`, expected: 100000, hidden: true },
      ],
      solution: `function firstUniqChar(s) {
  const counts = new Map();
  for (const ch of s) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  for (let i = 0; i < s.length; i++) {
    if (counts.get(s[i]) === 1) return i;
  }
  return -1;
}`,
      explanation: "The first pass builds a frequency table; the second pass preserves the original order to find the earliest unique character. **Time:** O(n). **Space:** O(k) for k distinct characters (O(1) for a fixed 26-letter alphabet).",
    },
    {
      kind: "code",
      id: "ms-group-anagrams",
      title: "Group anagrams (canonical order)",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`groupAnagrams(words)\` that groups words that are anagrams of each other.

To make the output deterministic: **sort the words inside each group alphabetically**, then **sort the groups** by their first word.

**Constraints**
- 0 ≤ words.length ≤ 10⁴, each word 0-100 lowercase letters.

**Example:** \`groupAnagrams(["eat","tea","tan","ate","nat","bat"])\` → \`[["ate","eat","tea"],["bat"],["nat","tan"]]\`.`,
      requirements: ["Use a hash map keyed by a canonical form", "Sort words within each group", "Sort groups by their first word"],
      input: `groupAnagrams(["eat", "tea", "tan", "ate", "nat", "bat"])`,
      expectedOutput: `[["ate","eat","tea"],["bat"],["nat","tan"]]`,
      starter: `function groupAnagrams(words) {
  return [];
}
`,
      hints: [
        "Two words are anagrams if they have the same letters with the same counts. What key could represent that?",
        "Sorting the letters gives a canonical key: `[...w].sort().join(\"\")`. Map key → list of words.",
        "Finally sort each list, then sort the lists with `(a, b) => a[0].localeCompare(b[0])` or a plain `<` comparison.",
      ],
      tests: [
        { description: "example", call: `groupAnagrams(["eat", "tea", "tan", "ate", "nat", "bat"])`, expected: [["ate", "eat", "tea"], ["bat"], ["nat", "tan"]] },
        { description: "empty input", call: `groupAnagrams([])`, expected: [] },
        { description: "empty string word", call: `groupAnagrams(["", "b", ""])`, expected: [["", ""], ["b"]] },
        { description: "same letters, different counts are not anagrams", call: `groupAnagrams(["aab", "abb", "bab"])`, expected: [["aab"], ["abb", "bab"]], hidden: true },
        { description: "duplicates stay", call: `groupAnagrams(["ab", "ba", "ab"])`, expected: [["ab", "ab", "ba"]], hidden: true },
      ],
      solution: `function groupAnagrams(words) {
  const groups = new Map(); // sorted letters -> words
  for (const word of words) {
    const key = [...word].sort().join("");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(word);
  }
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const result = [...groups.values()].map((g) => g.sort(cmp));
  result.sort((a, b) => cmp(a[0], b[0]));
  return result;
}`,
      explanation: "Sorting a word's letters produces the same key for all its anagrams, so a single map pass groups them. **Time:** O(n · k log k) for n words of length up to k (sorting letters), plus sorting the output. A 26-count key (`counts.join(\"#\")`) makes key building O(k). **Space:** O(n · k) for the map.",
    },
    {
      kind: "code",
      id: "ms-longest-consecutive",
      title: "Longest consecutive sequence in O(n)",
      difficulty: "hard",
      language: "javascript",
      prompt: `Given an **unsorted** array of integers, write \`longestConsecutive(nums)\` that returns the length of the longest sequence of consecutive integers (e.g. 4, 5, 6, 7) that can be formed from its elements. Duplicates count once.

**Constraints**
- 0 ≤ nums.length ≤ 10⁵, values between -10⁹ and 10⁹.
- Must run in **O(n)**; sorting (O(n log n)) is not allowed.

**Example:** \`longestConsecutive([100, 4, 200, 1, 3, 2])\` → \`4\` (1, 2, 3, 4).`,
      requirements: ["O(n) time using a Set", "Ignore duplicates", "Handle negatives and empty input"],
      input: "longestConsecutive([100, 4, 200, 1, 3, 2])",
      expectedOutput: "4",
      starter: `function longestConsecutive(nums) {
  return nums.length > 0 ? 1 : 0;
}
`,
      hints: [
        "Put every number in a Set so you can ask 'is x + 1 present?' in O(1).",
        "Only start counting from numbers that begin a run: those where `x - 1` is NOT in the set.",
        "From a run start, walk `x + 1, x + 2, …` while present. Each number is then visited at most twice in total.",
      ],
      tests: [
        { description: "example", call: "longestConsecutive([100, 4, 200, 1, 3, 2])", expected: 4 },
        { description: "with duplicates and zero", call: "longestConsecutive([0, 3, 7, 2, 5, 8, 4, 6, 0, 1])", expected: 9 },
        { description: "empty", call: "longestConsecutive([])", expected: 0 },
        { description: "negatives", call: "longestConsecutive([-3, -1, -2, 5, 10])", expected: 3, hidden: true },
        { description: "100,000 consecutive values shuffled deterministically", call: "longestConsecutive(Array.from({ length: 100000 }, (_, i) => (i * 7919) % 100000))", expected: 100000, hidden: true },
        { description: "all duplicates", call: "longestConsecutive([5, 5, 5])", expected: 1, hidden: true },
      ],
      solution: `function longestConsecutive(nums) {
  const set = new Set(nums);
  let best = 0;
  for (const x of set) {
    if (set.has(x - 1)) continue; // not the start of a run
    let length = 1;
    while (set.has(x + length)) length++;
    best = Math.max(best, length);
  }
  return best;
}`,
      explanation: "Each run is walked exactly once, from its smallest element, because every other element skips immediately. Total work across all inner loops is O(n). Iterating the Set (not the array) skips duplicates. **Time:** O(n) average. **Space:** O(n) for the set. (7919 is coprime with 100,000, so the hidden test contains each of 0..99,999 exactly once.)",
    },
  ],

  quiz: [
    {
      id: "ms-q1",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const s = new Set([1, "1", 1, NaN, NaN]);\nconsole.log(s.size);` },
      options: ["2", "3", "4", "5"],
      answer: 1,
      explanation: "`1` and `\"1\"` are different keys; the second `1` is a duplicate; NaN equals NaN under SameValueZero. Members: 1, '1', NaN.",
    },
    {
      id: "ms-q2",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does `visited.has([0, 0])` return false right after `visited.add([0, 0])`?",
      options: ["Sets cannot store arrays", "Arrays are compared by reference, and these are two different array objects", "`has` only works with strings", "The set must be sorted first"],
      answer: 1,
      explanation: "Object keys use identity. Encode the coordinate as a string like `\"0,0\"` or a number like `r * cols + c`.",
    },
    {
      id: "ms-q3",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are advantages of `Map` over a plain object for dynamic keys? (Select all that apply)",
      options: ["Any value can be a key", "O(1) `size`", "No inherited keys like `constructor`", "It is automatically persisted to disk", "Insertion-ordered iteration for all keys"],
      answers: [0, 1, 2, 4],
      explanation: "Map supports any key type, tracks its size, has no prototype keys and iterates strictly in insertion order. Nothing is persisted automatically.",
    },
    {
      id: "ms-q4",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "A hash map lookup is O(1) in the worst case.",
      answer: false,
      explanation: "It is O(1) on average. If many keys collide into one bucket, lookups degrade to O(n) (or O(log n) in implementations that switch long chains to balanced trees, like Java's HashMap).",
    },
  ],

  recap: [
    "Map and Set give O(1) average lookup, insert and delete.",
    "Keys compare with SameValueZero; objects and arrays compare by reference.",
    "Counting, grouping by canonical key, and seen-before are the core hash patterns.",
    "Prefer Map over objects for dynamic keys; objects suit fixed-shape records.",
    "Hashing trades O(n) memory for turning O(n²) search into O(n).",
  ],

  flashcards: [
    { id: "ms-fc1", kind: "definition", front: "SameValueZero", back: "The equality used by Map/Set/includes: like `===`, but NaN equals NaN (and +0 equals -0)." },
    { id: "ms-fc2", kind: "syntax", front: "Increment a counter in a Map", back: "`m.set(k, (m.get(k) ?? 0) + 1)`" },
    { id: "ms-fc3", kind: "concept", front: "Canonical key for anagrams", back: "The word's letters sorted (or a 26-count signature), identical for all anagrams." },
    { id: "ms-fc4", kind: "interview", front: "Why is longest-consecutive with a Set O(n)?", back: "Runs are only expanded from their first element (x − 1 absent), so each number is visited at most twice." },
  ],

  references: [
    { label: "MDN: Map", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map" },
    { label: "MDN: Set", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set" },
    { label: "MDN: Equality comparisons and sameness", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Equality_comparisons_and_sameness" },
    { label: "V8 blog: Optimizing hash tables (hiding the hash code)", url: "https://v8.dev/blog/hash-code" },
  ],
};

export default lesson;
