import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "sorting-algorithms",
  title: "Sorting Algorithms: From Insertion Sort to Merge Sort, Quick Sort and Counting Sort",
  level: "intermediate",
  minutes: 55,
  summary: "Understand how the classic sorting algorithms work, why O(n log n) is the comparison-sorting limit, what stability means, and how to use Array.prototype.sort correctly.",
  objectives: [
    "Implement insertion sort, merge sort and quick sort and explain their best, average and worst cases",
    "Explain stability and why it matters for multi-key sorting",
    "Choose non-comparison sorts (counting, radix) when keys are small integers",
    "Use Array.prototype.sort and toSorted with correct comparators",
    "Find the k-th smallest element in expected O(n) with quickselect",
  ],
  keyConcepts: ["Comparison sort lower bound", "Stability", "In-place vs extra memory", "Merge sort", "Quick sort and partitioning", "Pivot choice", "Counting and radix sort", "TimSort", "Comparator contract", "Quickselect"],

  what: `**Sorting** rearranges a collection so its elements are in order according to a key and a comparison rule. Algorithms differ in how many comparisons and moves they make, how much extra memory they need, and whether they are **stable** (equal elements keep their original relative order).

The families you need to know:

- **Simple O(n²) sorts**: bubble, selection and insertion sort. Tiny code, useful for small or nearly sorted inputs.
- **Divide-and-conquer O(n log n) sorts**: merge sort (stable, O(n) extra memory) and quick sort (in place, fastest in practice, O(n²) worst case).
- **Heap sort**: O(n log n) worst case in place, built on the binary heap from the Heaps module.
- **Non-comparison sorts**: counting sort and radix sort, which beat O(n log n) when keys are small integers or fixed-width strings.`,

  why: `Sorted data unlocks fast operations: binary search (O(log n) lookups), duplicate detection by comparing neighbours, merging, range queries, and two-pointer techniques. Databases sort for \`ORDER BY\`, merge joins and index builds; UIs sort tables; schedulers sort events by time.

In everyday JavaScript you call the built-in \`sort\`, so the practical skills are writing correct comparators, knowing that it is stable and O(n log n), and recognising when sorting is the right preprocessing step. In interviews, merge sort and quick sort are also the canonical examples of divide and conquer, and their partition and merge steps reappear in many problems (inversion counting, k-th element, merging intervals).`,

  how: `Every comparison sort is a sequence of "is a before b?" questions. There are n! possible orderings of n distinct items and each comparison at best halves the remaining possibilities, so any comparison sort needs at least log₂(n!) ≈ n log₂ n comparisons in the worst case. That is why **O(n log n) is optimal for comparison sorting**.

- **Insertion sort** grows a sorted prefix, sliding each new element left into place.
- **Merge sort** splits the array in half, sorts each half recursively, then merges two sorted halves in linear time: T(n) = 2T(n/2) + O(n) = O(n log n).
- **Quick sort** picks a pivot, **partitions** elements into "less than pivot" and "greater than pivot" in place, then recurses on each side. With good pivots the halves are balanced (O(n log n)); with consistently bad pivots (e.g. the first element of sorted input) it degrades to O(n²).
- **Counting sort** skips comparisons altogether: count how often each key occurs, then write keys back in order, O(n + k) for keys in [0, k).`,

  subtopics: [
    {
      title: "The O(n²) sorts: bubble, selection, insertion",
      body: `- **Bubble sort** repeatedly swaps adjacent out-of-order pairs; after pass i, the i largest elements are in place. Stable, but almost never the right choice.
- **Selection sort** finds the minimum of the unsorted part and swaps it to the front. Always Θ(n²) comparisons but only O(n) swaps; not stable.
- **Insertion sort** inserts each element into the sorted prefix. Stable, in place, and **O(n + inversions)**: linear on nearly sorted data. That is why production hybrids (TimSort, introsort) switch to insertion sort for small runs of roughly 16 to 64 elements.`,
      code: {
        language: "javascript",
        code: `function insertionSort(a) {
  for (let i = 1; i < a.length; i++) {
    const key = a[i];
    let j = i - 1;
    while (j >= 0 && a[j] > key) {   // strict > keeps it stable
      a[j + 1] = a[j];
      j--;
    }
    a[j + 1] = key;
  }
  return a;
}`,
      },
    },
    {
      title: "Merge sort: guaranteed O(n log n) and stable",
      body: `Merge sort's work happens in the **merge**: two pointers walk the sorted halves and repeatedly take the smaller head. Taking from the left half on ties (\`<=\`) preserves stability. The recursion has log₂ n levels and each level merges n elements in total, so time is Θ(n log n) in every case. The cost is O(n) auxiliary memory for the merge buffer.

Merge sort is the natural choice for linked lists (merging needs no random access and no extra buffer), for **external sorting** of data larger than memory (sort chunks, then k-way merge them), and whenever stability is required.`,
    },
    {
      title: "Quick sort: partition schemes and pivot choice",
      body: `Quick sort does its work *before* recursing, in the **partition** step:

- **Lomuto** partition uses the last element as pivot and one write pointer. Simple, but does more swaps and degrades to O(n²) when many keys are equal.
- **Hoare** partition moves two pointers inward from both ends and swaps out-of-place pairs. Fewer swaps; the pivot does not necessarily end in its final position.
- **Three-way (Dutch national flag)** partition splits into \`< pivot\`, \`= pivot\` and \`> pivot\`, so arrays full of duplicates are handled in linear time.

Pivot choice decides the worst case. A fixed first/last pivot is O(n²) on sorted input. A **random pivot** gives expected O(n log n) on every input; **median-of-three** is a cheap deterministic improvement. Production **introsort** (used by C++ \`std::sort\`) switches to heap sort if the recursion gets too deep, guaranteeing O(n log n). Quick sort is not stable, uses O(log n) stack when you recurse on the smaller side first, and is usually the fastest in-memory sort thanks to sequential, cache-friendly scans.`,
    },
    {
      title: "Counting sort and radix sort",
      body: `When keys are integers in a small range [0, k), **counting sort** counts occurrences and uses prefix sums of the counts to compute each key's output position: O(n + k) time and O(n + k) memory, and stable when you fill the output from right to left.

**Radix sort** applies a stable counting sort digit by digit, least significant digit first (LSD). With d digits in base b it costs O(d · (n + b)). Sorting 32-bit integers with base 256 takes 4 passes of linear work. These sorts sidestep the n log n bound because they never compare two elements; they read key digits directly.`,
      code: {
        language: "javascript",
        code: `function countingSort(nums, maxValue) {
  const counts = new Array(maxValue + 1).fill(0);
  for (const x of nums) counts[x]++;
  const out = [];
  for (let v = 0; v <= maxValue; v++) {
    for (let c = 0; c < counts[v]; c++) out.push(v);
  }
  return out;
}`,
      },
    },
    {
      title: "Array.prototype.sort, toSorted and comparators",
      body: `Since ES2019 the specification **requires \`sort\` to be stable**. V8 (Chrome, Node.js) implements it with **TimSort** since V8 7.0: it finds already-sorted runs, extends short runs with binary insertion sort and merges runs, so it is O(n) on sorted input and O(n log n) worst case.

Two traps:

1. **Without a comparator, elements are converted to strings and compared by UTF-16 code units**: \`[10, 1, 2].sort()\` gives \`[1, 10, 2]\`. Always pass \`(a, b) => a - b\` for numbers.
2. \`sort\` **mutates** the array in place and returns the same array. Since ES2023, \`toSorted(cmp)\` returns a sorted copy and leaves the original untouched (supported in Node.js 20+ and all evergreen browsers).

A comparator must return a negative number, zero or a positive number and must be **consistent** (if a < b and b < c then a < c). Returning a boolean (\`a > b\`) breaks this contract: \`false\` and \`true\` coerce to 0 and 1, so "less than" is never reported and the result is engine-dependent. For user-visible text use \`a.localeCompare(b)\` or a shared \`Intl.Collator\`.`,
    },
    {
      title: "Quickselect: the k-th smallest without full sorting",
      body: `Quickselect reuses the partition step but recurses into **only one side**: after partitioning, the pivot is at its final index p. If p equals k you are done; otherwise continue in the side that contains k. With random pivots the expected work is n + n/2 + n/4 + … = **O(n)** (worst case O(n²)). It is the standard way to find a median or "k-th largest" in linear expected time; a heap of size k (Heaps module) gives O(n log k) and works on streams.`,
    },
  ],

  syntax: {
    body: "Built-in sorting in modern JavaScript.",
    code: {
      language: "javascript",
      code: `nums.sort((a, b) => a - b);                 // ascending numbers, in place
nums.sort((a, b) => b - a);                 // descending
const copy = nums.toSorted((a, b) => a - b); // ES2023: returns a new array

users.sort((a, b) => a.name.localeCompare(b.name)); // human text
users.sort((a, b) => a.age - b.age || a.name.localeCompare(b.name)); // multi-key

const collator = new Intl.Collator("en", { numeric: true });
files.sort(collator.compare);               // "file2" before "file10"`,
    },
  },

  examples: [
    {
      id: "insertion-trace",
      title: "Insertion sort, pass by pass",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function insertionSort(arr) {
  const a = [...arr];
  for (let i = 1; i < a.length; i++) {
    const key = a[i];
    let j = i - 1;
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j]; // shift larger element right
      j--;
    }
    a[j + 1] = key;
    console.log("i=" + i + ": " + a.join(" "));
  }
  return a;
}

insertionSort([5, 2, 4, 6, 1, 3]);`,
      expectedOutput: `i=1: 2 5 4 6 1 3
i=2: 2 4 5 6 1 3
i=3: 2 4 5 6 1 3
i=4: 1 2 4 5 6 3
i=5: 1 2 3 4 5 6`,
      explanation: "After pass i, the prefix a[0..i] is sorted. Pass 3 does no shifting because 6 is already larger than everything before it: on sorted or nearly sorted input insertion sort does almost no work. Pass 4 shifts four elements to insert 1 at the front, which is where the O(n²) worst case comes from.",
    },
    {
      id: "merge-vs-insertion",
      title: "Merge sort vs insertion sort: counting comparisons",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `let comparisons = 0;
function mergeSort(a) {
  if (a.length <= 1) return a;
  const mid = a.length >> 1;
  const left = mergeSort(a.slice(0, mid));
  const right = mergeSort(a.slice(mid));
  const out = [];
  let i = 0, j = 0;
  while (i < left.length && j < right.length) {
    comparisons++;
    if (left[i] <= right[j]) out.push(left[i++]); // <= keeps it stable
    else out.push(right[j++]);
  }
  while (i < left.length) out.push(left[i++]);
  while (j < right.length) out.push(right[j++]);
  return out;
}

function insertionComparisons(arr) {
  const a = [...arr];
  let count = 0;
  for (let i = 1; i < a.length; i++) {
    const key = a[i];
    let j = i - 1;
    while (j >= 0) {
      count++;
      if (a[j] <= key) break;
      a[j + 1] = a[j];
      j--;
    }
    a[j + 1] = key;
  }
  return count;
}

console.log(mergeSort([38, 27, 43, 3, 9, 82, 10]).join(" "));
for (const n of [100, 1000, 10000]) {
  const reversed = Array.from({ length: n }, (_, i) => n - i);
  comparisons = 0;
  mergeSort(reversed);
  console.log("n=" + n + " merge=" + comparisons + " insertion=" + insertionComparisons(reversed));
}`,
      expectedOutput: `3 9 10 27 38 43 82
n=100 merge=356 insertion=4950
n=1000 merge=5044 insertion=499500
n=10000 merge=69008 insertion=49995000`,
      explanation: "On reversed input, insertion sort makes n(n−1)/2 comparisons (every pair is an inversion): ×100 when n grows ×10. Merge sort stays below n log₂ n (≈ 132,877 for n = 10,000) and grows only slightly faster than linearly. The `slice` calls keep the code short; a production version merges into one reusable buffer.",
    },
    {
      id: "quickselect-trace",
      title: "Lomuto partition and quickselect",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function partition(a, lo, hi) {
  const pivot = a[hi];            // Lomuto: last element as pivot
  let i = lo;                     // invariant: a[lo..i-1] < pivot
  for (let j = lo; j < hi; j++) {
    if (a[j] < pivot) {
      [a[i], a[j]] = [a[j], a[i]];
      i++;
    }
  }
  [a[i], a[hi]] = [a[hi], a[i]];  // pivot lands in its final position
  return i;
}

function quickSelect(arr, k) {     // k-th smallest, 0-based
  const a = [...arr];
  let lo = 0, hi = a.length - 1;
  while (true) {
    const p = partition(a, lo, hi);
    console.log("pivot " + a[p] + " -> index " + p + ": [" + a.join(", ") + "]");
    if (p === k) return a[p];
    if (p < k) lo = p + 1;
    else hi = p - 1;
  }
}

const data = [7, 2, 9, 4, 1, 8, 5];
console.log("6th smallest =", quickSelect(data, 5));`,
      expectedOutput: `pivot 5 -> index 3: [2, 4, 1, 5, 9, 8, 7]
pivot 7 -> index 4: [2, 4, 1, 5, 7, 8, 9]
pivot 9 -> index 6: [2, 4, 1, 5, 7, 8, 9]
pivot 8 -> index 5: [2, 4, 1, 5, 7, 8, 9]
6th smallest = 8`,
      explanation: "After each partition the pivot sits exactly where it would be in the sorted array. Quickselect keeps only the side containing index 5, so the left part `[2, 4, 1]` is never sorted at all. Quick sort would recurse into both sides; quickselect's single-sided recursion is what makes it O(n) on average. A real implementation picks a random pivot to avoid the O(n²) worst case on sorted input.",
    },
    {
      id: "builtin-sort",
      title: "Real-world: built-in sort, multi-key comparators and stability",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `console.log([10, 1, 25, 2].sort());                 // string order!
console.log([10, 1, 25, 2].sort((a, b) => a - b));

const orders = [
  { id: 1, status: "shipped", total: 40 },
  { id: 2, status: "pending", total: 15 },
  { id: 3, status: "shipped", total: 15 },
  { id: 4, status: "pending", total: 40 },
  { id: 5, status: "cancelled", total: 15 },
];

// Multi-key: workflow rank, then total high to low, then id.
const rank = { pending: 0, shipped: 1, cancelled: 2 };
const sorted = orders.toSorted(
  (a, b) => rank[a.status] - rank[b.status] || b.total - a.total || a.id - b.id
);
console.log(sorted.map((o) => o.id).join(","));
console.log(orders.map((o) => o.id).join(","), "(original untouched)");

// Stability: sort by total only; equal totals keep their previous order.
console.log(sorted.toSorted((a, b) => a.total - b.total).map((o) => o.id).join(","));`,
      expectedOutput: `[ 1, 10, 2, 25 ]
[ 1, 2, 10, 25 ]
4,2,1,3,5
1,2,3,4,5 (original untouched)
2,3,5,4,1`,
      explanation: "The default comparator sorts `\"10\"` before `\"2\"`. The `||` chain is the idiomatic multi-key comparator: the next key is consulted only when the previous difference is 0. `toSorted` leaves `orders` unchanged. In the last line, orders 2, 3 and 5 (total 15) keep the order they had in `sorted`; that guarantee is stability, required by the spec since ES2019.",
    },
  ],

  visualization: {
    id: "dsa-sorting",
    caption: "Step through bubble, insertion, merge and quick sort on the same input. Watch how insertion sort finishes almost instantly on nearly sorted data, how merge sort works bottom-up in levels of merges, and how quick sort places one pivot in its final position per partition. Count the comparisons each algorithm makes as you change the input size.",
  },

  internals: `### Why O(n log n) is the floor for comparisons

A comparison sort can be modelled as a binary decision tree whose leaves are the n! possible permutations. A tree with n! leaves has height at least log₂(n!), and by Stirling's approximation log₂(n!) = Θ(n log n). Counting and radix sort escape the bound because they index by key values instead of comparing.

### TimSort in V8

V8 replaced its old quick sort/insertion sort hybrid with TimSort in 2018 (V8 7.0, Chrome 70, Node.js 11). TimSort scans for natural **runs** (ascending, or strictly descending runs that it reverses), extends short runs to a minimum length (32 to 64) with binary insertion sort, and merges runs with a stack that keeps merges balanced. Its **galloping mode** uses exponential search to copy long stretches when one run consistently wins. Result: stable, O(n) on presorted data, O(n log n) worst case, and O(n) temporary memory. V8 implements it in Torque, its internal language, and copies elements to a temporary array first, so a comparator that mutates the array cannot crash the engine.

### Memory and cache behaviour

Quick sort partitions in place with two sequential scans, which suits CPU caches; merge sort streams through memory but needs an O(n) buffer. Heap sort is in place with an O(n log n) guarantee but jumps around the array (index i to 2i + 1), which is why it is slower in practice and mainly used as introsort's fallback.

### Stability by construction

Merge sort is stable because ties take from the left run. Insertion sort is stable because it uses strict \`>\` when shifting. Quick sort and heap sort move elements across long distances and are not stable; you can force stability in any sort by comparing original indices as a final tie-breaker.`,

  mistakes: [
    {
      title: "Sorting numbers without a comparator",
      explanation: "The default sort converts values to strings, so 10 comes before 2 and negative numbers are ordered by their '-' character.",
      wrong: { language: "javascript", code: `const scores = [100, 25, 3, -1, -20];\nscores.sort(); // [-1, -20, 100, 25, 3]` },
      right: { language: "javascript", code: `const scores = [100, 25, 3, -1, -20];\nscores.sort((a, b) => a - b); // [-20, -1, 3, 25, 100]` },
    },
    {
      title: "Returning a boolean from the comparator",
      explanation: "`(a, b) => a > b` returns `true`/`false`, which coerce to 1/0. The comparator never reports 'less than', so it is inconsistent and the result depends on the engine's algorithm and input size.",
      wrong: { language: "javascript", code: `items.sort((a, b) => a.price > b.price);` },
      right: { language: "javascript", code: `items.sort((a, b) => a.price - b.price);\n// strings: (a, b) => a.name.localeCompare(b.name)` },
    },
    {
      title: "Forgetting that sort mutates",
      explanation: "`sort` reorders the original array. Sorting props, state or shared data in place causes surprising bugs elsewhere (and breaks React's change detection). Use `toSorted` or copy first.",
      wrong: { language: "javascript", code: `function topThree(products) {\n  return products.sort((a, b) => b.sales - a.sales).slice(0, 3);\n}` },
      right: { language: "javascript", code: `function topThree(products) {\n  return products.toSorted((a, b) => b.sales - a.sales).slice(0, 3);\n}` },
    },
    {
      title: "Quick sort with a fixed pivot on sorted input",
      explanation: "Always choosing the first or last element as pivot makes sorted or reverse-sorted input (very common in practice) produce partitions of size n − 1 and 0: O(n²) time and O(n) recursion depth. Choose a random pivot or median-of-three, and use three-way partitioning when duplicates are common.",
    },
  ],

  bestPractices: [
    "Use the built-in `sort`/`toSorted` with an explicit comparator in application code; hand-written sorts are for learning, special keys or interviews.",
    "Prefer `toSorted` (or sort a copy) when the input is shared or comes from props/state.",
    "Compare text with `localeCompare` or a shared `Intl.Collator`, never with `-` or `<` on raw strings for user-facing order.",
    "Rely on stability for multi-key ordering, or write one `||`-chained comparator; do not depend on unspecified behaviour.",
    "When only the top k or the median is needed, use quickselect or a heap instead of a full O(n log n) sort.",
    "For small integer keys (ages, scores 0 to 100, bytes) consider counting sort: O(n + k) beats O(n log n).",
  ],

  interview: [
    {
      question: "Compare merge sort and quick sort.",
      answer: "Both are divide-and-conquer O(n log n) sorts. Merge sort splits trivially and does its work in the merge; it is Θ(n log n) in every case, stable, and needs O(n) extra memory (none for linked lists). Quick sort does its work in partitioning; it is in place (O(log n) stack), usually faster in practice thanks to cache-friendly scans, but not stable and O(n²) in the worst case unless pivots are randomised or it falls back to heap sort (introsort).",
      level: "intermediate",
    },
    {
      question: "What does it mean for a sort to be stable, and when does it matter?",
      answer: "A stable sort keeps elements with equal keys in their original relative order. It matters when sorting by multiple keys in passes (sort by name, then stably by department, and names stay ordered within each department) and when the existing order carries meaning, such as arrival time. Merge sort, insertion sort, TimSort and counting sort are stable; quick sort, heap sort and selection sort are not.",
      level: "beginner",
    },
    {
      question: "Can you sort faster than O(n log n)?",
      answer: "Not with comparisons alone: a decision tree distinguishing n! permutations has height Ω(n log n). But if keys are integers in a bounded range or fixed-width strings, counting sort (O(n + k)) and radix sort (O(d · (n + b))) are linear in n because they index by key digits instead of comparing elements.",
      level: "intermediate",
    },
    {
      question: "How would you find the k-th largest element in an unsorted array?",
      answer: "Options: sort and index, O(n log n); a min-heap of size k, O(n log k) time and O(k) space, also works on a stream; or quickselect with a random pivot, expected O(n) time and O(1) extra space, worst case O(n²). Mention the trade-offs and that quickselect reorders the array.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "sort-merge-sort",
      title: "Implement merge sort",
      difficulty: "easy",
      language: "javascript",
      prompt: `Implement \`mergeSort(nums)\` that returns a **new** array with the numbers in ascending order. Do not call \`sort\` or \`toSorted\`, and do not mutate the input.

**Constraints**
- 0 ≤ nums.length ≤ 10⁵
- Values are finite numbers (negatives and duplicates allowed).
- Must run in O(n log n): an O(n²) sort will time out on the largest tests.

**Example:** \`mergeSort([5, 2, 4, 6, 1, 3])\` → \`[1, 2, 3, 4, 5, 6]\``,
      requirements: ["O(n log n) time", "Return a new array; leave the input unchanged", "Do not use sort or toSorted"],
      input: "mergeSort([5, 2, 4, 6, 1, 3])",
      expectedOutput: "[1, 2, 3, 4, 5, 6]",
      starter: `function mergeSort(nums) {
  return nums;
}
`,
      hints: [
        "Base case: arrays of length 0 or 1 are already sorted. Otherwise split at the middle and sort both halves recursively.",
        "Merge two sorted arrays with two indices i and j: push the smaller head, advance that index, then append whatever remains.",
        "Use `<=` when comparing heads so equal values from the left half come first (stability).",
      ],
      tests: [
        { description: "basic", call: "mergeSort([5, 2, 4, 6, 1, 3])", expected: [1, 2, 3, 4, 5, 6] },
        { description: "negatives and duplicates", call: "mergeSort([3, -1, 3, 0, -1])", expected: [-1, -1, 0, 3, 3] },
        { description: "empty and single", call: "[mergeSort([]), mergeSort([7])]", expected: [[], [7]] },
        { description: "does not mutate the input", call: "(() => { const a = [3, 1, 2]; mergeSort(a); return a; })()", expected: [3, 1, 2], hidden: true },
        { description: "does not use built-in sort", call: "/\\.sort\\(|toSorted/.test(mergeSort.toString())", expected: false, hidden: true },
        { description: "100,000 reversed numbers", call: "(() => { const a = Array.from({ length: 100000 }, (_, i) => 100000 - i); const r = mergeSort(a); return [r[0], r[50000], r[99999], r.length]; })()", expected: [1, 50001, 100000, 100000], hidden: true },
      ],
      solution: `function mergeSort(nums) {
  if (nums.length <= 1) return nums.slice();
  const mid = nums.length >> 1;
  const left = mergeSort(nums.slice(0, mid));
  const right = mergeSort(nums.slice(mid));
  const out = new Array(nums.length);
  let i = 0, j = 0, k = 0;
  while (i < left.length && j < right.length) {
    out[k++] = left[i] <= right[j] ? left[i++] : right[j++];
  }
  while (i < left.length) out[k++] = left[i++];
  while (j < right.length) out[k++] = right[j++];
  return out;
}`,
      explanation: "The recursion halves the array log₂ n times and each level merges n elements in total. **Time:** Θ(n log n) in every case, including the reversed input that makes insertion sort quadratic. **Space:** O(n) for the merge buffers plus O(log n) recursion depth. Returning `nums.slice()` in the base case guarantees the result is always a new array.",
    },
    {
      kind: "code",
      id: "sort-kth-largest",
      title: "K-th largest element with quickselect",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`kthLargest(nums, k)\` that returns the k-th largest element (1-based: k = 1 is the maximum) in **expected O(n)** time. Duplicates count separately: in \`[3, 3, 1]\` the 2nd largest is 3.

**Constraints**
- 1 ≤ k ≤ nums.length ≤ 10⁵
- Do not call \`sort\` or \`toSorted\`.
- Inputs include already sorted arrays and arrays where every value is equal; both must stay fast.

**Example:** \`kthLargest([3, 2, 1, 5, 6, 4], 2)\` → \`5\``,
      requirements: ["Expected O(n) time", "Do not use sort/toSorted", "Handle sorted input and many duplicates efficiently"],
      input: "kthLargest([3, 2, 1, 5, 6, 4], 2)",
      expectedOutput: "5",
      starter: `function kthLargest(nums, k) {
  return Math.max(...nums);
}
`,
      hints: [
        "The k-th largest is the element at index n − k in ascending order. Find that index with quickselect.",
        "Pick a random pivot so sorted input is not a worst case. After partitioning, continue only in the part that contains the target index.",
        "Use a three-way partition (< pivot, = pivot, > pivot). If the target index falls inside the '=' block, the pivot is the answer; this keeps all-equal input linear.",
      ],
      tests: [
        { description: "example", call: "kthLargest([3, 2, 1, 5, 6, 4], 2)", expected: 5 },
        { description: "duplicates count separately", call: "kthLargest([3, 2, 3, 1, 2, 4, 5, 5, 6], 4)", expected: 4 },
        { description: "k = n gives the minimum", call: "kthLargest([7, -3, 10, 0], 4)", expected: -3 },
        { description: "single element", call: "kthLargest([42], 1)", expected: 42, hidden: true },
        { description: "100,000 sorted values", call: "kthLargest(Array.from({ length: 100000 }, (_, i) => i), 10)", expected: 99990, hidden: true },
        { description: "100,000 equal values", call: "kthLargest(new Array(100000).fill(7), 5000)", expected: 7, hidden: true },
        { description: "does not use built-in sort", call: "/\\.sort\\(|toSorted/.test(kthLargest.toString())", expected: false, hidden: true },
      ],
      solution: `function kthLargest(nums, k) {
  const a = nums.slice();
  const target = a.length - k; // index in ascending order
  let lo = 0, hi = a.length - 1;
  while (lo <= hi) {
    const pivot = a[lo + Math.floor(Math.random() * (hi - lo + 1))];
    // three-way partition of a[lo..hi]: [< pivot][= pivot][> pivot]
    let lt = lo, i = lo, gt = hi;
    while (i <= gt) {
      if (a[i] < pivot) { [a[lt], a[i]] = [a[i], a[lt]]; lt++; i++; }
      else if (a[i] > pivot) { [a[i], a[gt]] = [a[gt], a[i]]; gt--; }
      else i++;
    }
    if (target < lt) hi = lt - 1;
    else if (target > gt) lo = gt + 1;
    else return pivot; // target is inside the '= pivot' block
  }
  return a[target];
}`,
      explanation: "Each round partitions the current range and discards the side that cannot contain the target index. A random pivot makes the expected range sizes n, n/2, n/4…, which sum to O(n). Three-way partitioning places all copies of the pivot together, so an all-equal array finishes in a single pass instead of shrinking by one element per round (O(n²) with Lomuto). **Time:** expected O(n), worst case O(n²) with vanishing probability. **Space:** O(n) for the copy (O(1) extra if mutating the input is allowed).",
    },
    {
      kind: "code",
      id: "sort-count-inversions",
      title: "Count inversions with merge sort",
      difficulty: "hard",
      language: "javascript",
      prompt: `An **inversion** is a pair of indices i < j with \`nums[i] > nums[j]\`. It measures how far an array is from sorted (insertion sort performs exactly one shift per inversion). Write \`countInversions(nums)\` that returns the number of inversions in **O(n log n)**.

**Constraints**
- 0 ≤ nums.length ≤ 10⁵ (up to about 5 · 10⁹ inversions: still exact in a JavaScript number)
- Values are integers; equal values are **not** inversions.
- An O(n²) double loop will time out.

**Examples:** \`countInversions([2, 4, 1, 3, 5])\` → \`3\` (pairs (2,1), (4,1), (4,3)); \`countInversions([1, 1, 1])\` → \`0\`.`,
      requirements: ["O(n log n) time", "Equal values are not inversions", "Return a number"],
      input: "countInversions([2, 4, 1, 3, 5])",
      expectedOutput: "3",
      starter: `function countInversions(nums) {
  let count = 0;
  for (let i = 0; i + 1 < nums.length; i++) {
    if (nums[i] > nums[i + 1]) count++;
  }
  return count;
}
`,
      hints: [
        "Split the array in half. Inversions are either inside the left half, inside the right half, or 'cross' pairs with one element in each half.",
        "While merging two sorted halves, when you take right[j] because it is smaller than left[i], it is also smaller than every remaining left element.",
        "So add `left.length - i` to the count each time you take from the right half. Take from the left on ties (`<=`) so equal values are not counted.",
      ],
      tests: [
        { description: "example", call: "countInversions([2, 4, 1, 3, 5])", expected: 3 },
        { description: "sorted and reversed", call: "[countInversions([1, 2, 3, 4]), countInversions([4, 3, 2, 1])]", expected: [0, 6] },
        { description: "equal values are not inversions", call: "countInversions([1, 1, 1])", expected: 0 },
        { description: "mixed duplicates", call: "countInversions([3, 1, 2, 3, 1])", expected: 5, hidden: true },
        { description: "empty array", call: "countInversions([])", expected: 0, hidden: true },
        { description: "100,000 reversed values", call: "countInversions(Array.from({ length: 100000 }, (_, i) => 100000 - i))", expected: 4999950000, hidden: true },
      ],
      solution: `function countInversions(nums) {
  const a = nums.slice();
  const buf = new Array(a.length);
  function sortCount(lo, hi) { // sorts a[lo..hi) and returns its inversions
    if (hi - lo <= 1) return 0;
    const mid = (lo + hi) >> 1;
    let count = sortCount(lo, mid) + sortCount(mid, hi);
    let i = lo, j = mid, k = lo;
    while (i < mid && j < hi) {
      if (a[i] <= a[j]) buf[k++] = a[i++];
      else {
        count += mid - i; // a[j] is smaller than every a[i..mid)
        buf[k++] = a[j++];
      }
    }
    while (i < mid) buf[k++] = a[i++];
    while (j < hi) buf[k++] = a[j++];
    for (let t = lo; t < hi; t++) a[t] = buf[t];
    return count;
  }
  return sortCount(0, a.length);
}`,
      explanation: "This is merge sort with one extra line. Cross inversions are counted in bulk during the merge: when the right element wins, it forms an inversion with every element still waiting in the left half. Index ranges and a single shared buffer avoid slicing at every level. **Time:** O(n log n). **Space:** O(n) buffer plus O(log n) recursion depth.",
    },
  ],

  quiz: [
    {
      id: "sort-q1",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `console.log([5, 100, 20, 1].sort().join(","));` },
      options: ["1,5,20,100", "1,100,20,5", "100,20,5,1", "5,100,20,1"],
      answer: 1,
      optionNotes: ["That needs a numeric comparator.", null, "That would be descending numeric order.", "sort does reorder the array."],
      explanation: "Without a comparator, values are compared as strings: \"1\" < \"100\" < \"20\" < \"5\".",
    },
    {
      id: "sort-q2",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these sorting algorithms are stable in their standard form? (Select all that apply)",
      options: ["Merge sort", "Quick sort", "Insertion sort", "Heap sort", "Counting sort (filled right to left)"],
      answers: [0, 2, 4],
      optionNotes: [null, "Partitioning swaps elements across long distances.", null, "Moving the root to the end reorders equal keys.", null],
      explanation: "Merge sort (ties from the left), insertion sort (strict > when shifting) and counting sort are stable. Quick sort and heap sort are not.",
    },
    {
      id: "sort-q3",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You must sort 50 million exam scores, each an integer from 0 to 100. Which approach is asymptotically best?",
      options: ["Quick sort, O(n log n)", "Merge sort, O(n log n)", "Counting sort, O(n + k)", "Insertion sort, because many values repeat"],
      answer: 2,
      explanation: "With only k = 101 possible keys, counting sort runs in O(n + 101): two linear passes, no comparisons.",
    },
    {
      id: "sort-q4",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Quick sort with the last element as pivot runs in O(n²) on an already sorted array.",
      answer: true,
      explanation: "Each partition splits n elements into n − 1 and 0, so the levels cost n + (n − 1) + … = O(n²), with O(n) recursion depth.",
    },
    {
      id: "sort-q5",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why is this comparator incorrect?",
      code: { language: "javascript", code: `users.sort((a, b) => a.age > b.age);` },
      options: [
        "Comparators must be arrow functions with a block body",
        "It returns a boolean, so 'less than' (a negative number) is never reported and ordering is inconsistent",
        "sort cannot compare objects",
        "It sorts in descending order",
      ],
      answer: 1,
      explanation: "true/false coerce to 1/0. The algorithm may treat 'a < b' as 'equal' and produce a wrong order. Return `a.age - b.age`.",
    },
    {
      id: "sort-q6",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which sorting algorithm does V8 (Node.js, Chrome) use for `Array.prototype.sort`?",
      accepted: ["TimSort", "Tim sort", "Timsort"],
      explanation: "V8 switched to TimSort in version 7.0 (2018): a stable hybrid of merge sort and binary insertion sort that exploits existing runs.",
    },
  ],

  recap: [
    "Comparison sorts need Ω(n log n) comparisons; counting and radix sort beat that by indexing on key digits.",
    "Insertion sort is O(n²) but O(n + inversions): ideal for tiny or nearly sorted inputs.",
    "Merge sort: Θ(n log n) always, stable, O(n) extra memory; best for linked lists and external sorting.",
    "Quick sort: in place and fast in practice; randomise or use median-of-three pivots and three-way partitioning to avoid O(n²).",
    "Array.prototype.sort is stable (ES2019) TimSort in V8; always pass a numeric comparator and prefer toSorted to avoid mutation.",
    "Quickselect finds the k-th smallest in expected O(n) by recursing into one side only.",
  ],

  flashcards: [
    { id: "sort-fc1", kind: "definition", front: "Stable sort", back: "Equal keys keep their original relative order. Merge, insertion, TimSort and counting sort are stable; quick and heap sort are not." },
    { id: "sort-fc2", kind: "concept", front: "Lower bound for comparison sorting", back: "Ω(n log n): the decision tree must have n! leaves, so its height is at least log₂(n!) ≈ n log₂ n." },
    { id: "sort-fc3", kind: "syntax", front: "Sort numbers ascending without mutating", back: "`const sorted = nums.toSorted((a, b) => a - b);`" },
    { id: "sort-fc4", kind: "mistake", front: "`[10, 2, 1].sort()` result", back: "`[1, 10, 2]`: the default comparator compares strings by UTF-16 code units." },
    { id: "sort-fc5", kind: "interview", front: "Quickselect complexity", back: "Expected O(n) with random pivots (n + n/2 + n/4 + …); worst case O(n²)." },
  ],

  references: [
    { label: "MDN: Array.prototype.sort()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort" },
    { label: "MDN: Array.prototype.toSorted()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted" },
    { label: "V8 blog: Getting things sorted in V8", url: "https://v8.dev/blog/array-sort" },
    { label: "Introduction to Algorithms (CLRS), Chapters 2, 7 and 8", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
  ],
};

export default lesson;
