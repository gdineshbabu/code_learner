import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "two-pointers",
  title: "Two Pointers: Opposite Ends, Same Direction and Partitioning",
  level: "intermediate",
  minutes: 45,
  summary: "Replace nested loops with two indices that move under a rule: converge from both ends of a sorted array, chase in the same direction, or partition in place.",
  objectives: [
    "Recognise when two pointers can replace an O(n²) pair search",
    "Apply opposite-end pointers on sorted arrays (pair sum, 3Sum, container with most water)",
    "Use same-direction pointers to merge sorted arrays and walk two sequences together",
    "Partition an array in place with the Dutch national flag algorithm",
    "Argue correctness: explain why moving a pointer never skips the answer",
  ],
  keyConcepts: ["Opposite-end pointers", "Same-direction pointers", "Monotonic movement", "Sorted input invariant", "Duplicate skipping", "Dutch national flag partition", "Merge from the back"],

  what: `The **two pointers** technique uses two indices into one or two sequences and moves them according to a simple rule, so that together they visit every relevant pair in **O(n)** instead of O(n²).

There are three main shapes:

- **Opposite ends** (\`left = 0\`, \`right = n - 1\`) that move towards each other: pair sums in sorted arrays, palindromes, container with most water.
- **Same direction** (both start at 0, possibly in two different arrays): merging sorted arrays, comparing sequences, the read/write compaction you saw in the Arrays lesson.
- **Partitioning**: several boundaries split an array into regions (smaller / equal / larger), as in quicksort's partition and the Dutch national flag problem.`,

  why: `Brute-force "check every pair" code is the most common performance bug in interviews and in production data processing: 10⁵ items means 5 · 10⁹ pairs, which takes minutes. Two pointers turn many of these into a single linear pass with O(1) extra memory.

It shows up in real code too: merging two sorted result pages from different shards, diffing two sorted ID lists to find added and removed users, deduplicating sorted logs, and the partition step inside every quicksort implementation.`,

  how: `Two pointers work when the input has **structure that tells you which pointer to move**. Usually that structure is sorting.

For a sorted array and a target sum, look at \`a[left] + a[right]\`:

1. If it equals the target, you are done.
2. If it is **too small**, the only way to increase it is to move \`left\` right (moving \`right\` left would only shrink it). So every pair using the current \`left\` with any index ≤ \`right\` is too small, and \`left\` can be discarded forever.
3. If it is **too large**, by the same argument \`right\` can be discarded.

Each step discards one index, so at most n steps happen: **O(n) time, O(1) space**. Every two-pointer algorithm has an argument of this form: *"moving this pointer cannot skip a valid answer"*. If you cannot state it, the technique probably does not apply.`,

  subtopics: [
    {
      title: "Opposite-end pointers on sorted input",
      body: `With sorted input, the sum (or difference, or area) of the two pointed elements changes **monotonically** when one pointer moves. That lets you decide which side to move by comparing with the target. The classic problems are *pair with target sum* in a sorted array, *valid palindrome* (compare characters from both ends; covered in the Strings lesson), and *reverse in place*.

If the input is **not** sorted, either sort it first (O(n log n), loses original indices) or use a hash map instead (O(n) time, O(n) space; see the Two Sum exercise in module 01).`,
      code: {
        language: "javascript",
        code: `function pairWithSum(sorted, target) {
  let left = 0, right = sorted.length - 1;
  while (left < right) {
    const sum = sorted[left] + sorted[right];
    if (sum === target) return [left, right];
    if (sum < target) left++;   // need a bigger sum
    else right--;               // need a smaller sum
  }
  return null;
}`,
      },
    },
    {
      title: "3Sum: fix one, two-pointer the rest, skip duplicates",
      body: `To find all **unique** triplets summing to 0, sort the array, fix each index \`i\` as the smallest element, and run the opposite-end pair search on \`i + 1 … n - 1\` for target \`-nums[i]\`. Total O(n²), which is optimal in practice for this problem.

Duplicates are avoided by **skipping equal values**: skip \`i\` if \`nums[i] === nums[i - 1]\`, and after recording a triplet move \`left\` past every copy of the same value. Because the array is sorted, equal values are adjacent, so skipping is O(1) amortized and no Set of strings is needed.`,
    },
    {
      title: "Container with most water: move the shorter side",
      body: `Given heights, choose two lines maximising \`min(h[l], h[r]) · (r − l)\`. Start with the widest pair. The area is limited by the **shorter** line; moving the taller one inwards can only reduce the width while the height stays capped by the shorter one, so it can never help. Therefore always move the shorter side. This greedy-looking rule is a two-pointer elimination argument: each step discards a line that cannot be part of a better answer.`,
    },
    {
      title: "Same-direction pointers: merging and comparing",
      body: `Two indices \`i\` and \`j\` walk two sorted sequences; at each step take the smaller element and advance its pointer. This is the **merge** step of merge sort (module 07), and it also computes intersections, unions and differences of sorted lists in O(n + m).

When merging into an array that has free space at the end (LeetCode's "merge sorted array"), **fill from the back**: write the largest remaining element at the last free slot. Filling from the front would overwrite elements you have not read yet.

The fast/slow variant (one pointer moves faster) was covered for linked lists in module 04 and for in-place compaction in the Arrays lesson of module 02.`,
    },
    {
      title: "Partitioning: the Dutch national flag",
      body: `Edsger Dijkstra's **Dutch national flag** problem: sort an array of 0s, 1s and 2s in one pass and O(1) space. Keep three regions with pointers \`low\`, \`mid\`, \`high\`:

- \`[0, low)\` holds 0s, \`[low, mid)\` holds 1s, \`(high, n)\` holds 2s, and \`[mid, high]\` is unknown.
- If \`a[mid]\` is 0, swap it to \`low\` and advance both. If 1, advance \`mid\`. If 2, swap it with \`high\` and decrement \`high\` **without** advancing \`mid\` (the swapped-in value is still unknown).

The same three-way partition is what makes quicksort fast on arrays with many duplicate keys.`,
    },
  ],

  syntax: {
    body: "The two most common templates.",
    code: {
      language: "javascript",
      code: `// Opposite ends
let left = 0, right = arr.length - 1;
while (left < right) {
  if (/* condition satisfied */) { /* record, then move one or both */ }
  else if (/* need larger */) left++;
  else right--;
}

// Same direction over two sorted arrays
let i = 0, j = 0;
while (i < a.length && j < b.length) {
  if (a[i] <= b[j]) i++;   // consume from a
  else j++;                // consume from b
}
// then drain whichever array still has elements`,
    },
  },

  examples: [
    {
      id: "pair-sum-trace",
      title: "Tracing pointer movement for a target sum",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function pairWithSum(sorted, target) {
  let left = 0, right = sorted.length - 1;
  while (left < right) {
    const sum = sorted[left] + sorted[right];
    console.log("left=" + left + " right=" + right + " sum=" + sum);
    if (sum === target) return [sorted[left], sorted[right]];
    if (sum < target) left++;
    else right--;
  }
  return null;
}

console.log(pairWithSum([1, 3, 4, 6, 8, 11], 10));`,
      expectedOutput: `left=0 right=5 sum=12
left=0 right=4 sum=9
left=1 right=4 sum=11
left=1 right=3 sum=9
left=2 right=3 sum=10
[ 4, 6 ]`,
      explanation: "Each comparison discards one index: when the sum is too big the largest element cannot pair with anything remaining, and when it is too small the smallest element cannot either. Five steps instead of fifteen pair checks.",
    },
    {
      id: "dutch-flag",
      title: "Dutch national flag partition in one pass",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function sortColors(a) {
  let low = 0, mid = 0, high = a.length - 1;
  while (mid <= high) {
    if (a[mid] === 0) {
      [a[low], a[mid]] = [a[mid], a[low]];
      low++; mid++;
    } else if (a[mid] === 1) {
      mid++;
    } else {
      [a[mid], a[high]] = [a[high], a[mid]];
      high--; // do not advance mid: the swapped value is unexamined
    }
  }
  return a;
}

console.log(sortColors([2, 0, 2, 1, 1, 0]));
console.log(sortColors([2, 2, 0]));
console.log(sortColors([]));`,
      expectedOutput: `[ 0, 0, 1, 1, 2, 2 ]
[ 0, 2, 2 ]
[]`,
      explanation: "Three pointers maintain four regions (0s, 1s, unknown, 2s). Every iteration shrinks the unknown region by one, so it is a single O(n) pass with O(1) space. The `high` branch deliberately does not advance `mid`.",
    },
    {
      id: "three-sum",
      title: "3Sum with duplicate skipping",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function threeSum(nums) {
  const a = [...nums].sort((x, y) => x - y);
  const result = [];
  for (let i = 0; i < a.length - 2; i++) {
    if (a[i] > 0) break;                     // smallest is positive: no more triplets
    if (i > 0 && a[i] === a[i - 1]) continue; // same first value already handled
    let left = i + 1, right = a.length - 1;
    while (left < right) {
      const sum = a[i] + a[left] + a[right];
      if (sum < 0) left++;
      else if (sum > 0) right--;
      else {
        result.push([a[i], a[left], a[right]]);
        left++; right--;
        while (left < right && a[left] === a[left - 1]) left++; // skip duplicates
      }
    }
  }
  return result;
}

console.log(JSON.stringify(threeSum([-1, 0, 1, 2, -1, -4])));
console.log(JSON.stringify(threeSum([0, 0, 0, 0])));`,
      expectedOutput: `[[-1,-1,2],[-1,0,1]]
[[0,0,0]]`,
      explanation: "Sorting makes duplicates adjacent and enables the inner two-pointer scan. Skipping repeated values for `i` and `left` guarantees each triplet appears once without a Set. Note the numeric comparator: the default `sort()` compares strings and would put -4 after -1.",
    },
    {
      id: "diff-sorted-ids",
      title: "Real-world: diffing two sorted ID lists",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Yesterday's and today's subscriber IDs, both sorted (e.g. from ORDER BY id)
function diffSorted(before, after) {
  const added = [], removed = [];
  let i = 0, j = 0;
  while (i < before.length && j < after.length) {
    if (before[i] === after[j]) { i++; j++; }
    else if (before[i] < after[j]) removed.push(before[i++]);
    else added.push(after[j++]);
  }
  while (i < before.length) removed.push(before[i++]);
  while (j < after.length) added.push(after[j++]);
  return { added, removed };
}

console.log(diffSorted([101, 104, 107, 110], [100, 104, 108, 110, 115]));`,
      expectedOutput: `{ added: [ 100, 108, 115 ], removed: [ 101, 107 ] }`,
      explanation: "A same-direction walk over two sorted streams computes the difference in O(n + m) with no extra lookup structure. This is how sync jobs and database merge joins compare large sorted sets that may not fit in a hash map.",
    },
  ],

  internals: `### Why the elimination argument is the whole proof

For the sorted pair-sum, consider all pairs (i, j) with i < j as cells of an upper-triangular grid. Starting at the top-right corner (0, n − 1), a "too small" result rules out the entire **row** i and a "too large" result rules out the entire **column** j. Each step deletes a full row or column, so after at most n − 1 steps the grid is empty or the answer is found. This is the same staircase search used to find a value in a row- and column-sorted matrix.

### Cost of sorting first

If the input is not sorted, two pointers cost O(n log n) for the sort plus O(n) for the scan. JavaScript's \`Array.prototype.sort\` is TimSort in V8 (stable since ES2019) and needs a numeric comparator for numbers. Sorting a copy (\`[...nums]\` or \`nums.toSorted()\`) avoids mutating the caller's array.

### Memory access patterns

Two-pointer scans read memory sequentially (or from both ends), which is ideal for CPU caches and prefetchers. For packed numeric arrays V8 stores elements contiguously (PACKED_SMI or PACKED_DOUBLE elements kinds), so a linear scan is often faster than a hash-based O(n) solution with the same Big O, because hashing touches memory randomly.

### Swaps and destructuring

\`[a[i], a[j]] = [a[j], a[i]]\` allocates a temporary array conceptually; optimising compilers usually remove it in hot loops, but a plain \`const t = a[i]; a[i] = a[j]; a[j] = t;\` is guaranteed allocation-free.`,

  mistakes: [
    {
      title: "Using opposite-end pointers on unsorted input",
      explanation: "The rule \"sum too small → move left\" is only valid when the array is sorted. On unsorted data it silently skips valid pairs.",
      wrong: { language: "javascript", code: `pairWithSum([8, 1, 6, 3], 9); // may miss 8 + 1 or 6 + 3` },
      right: { language: "javascript", code: `pairWithSum([...nums].sort((a, b) => a - b), 9);\n// or use a hash map if original indices matter` },
    },
    {
      title: "Sorting numbers without a comparator",
      explanation: "`[10, 9, -1].sort()` compares as strings and returns `[-1, 10, 9]`, which breaks every two-pointer invariant.",
      wrong: { language: "javascript", code: `nums.sort();` },
      right: { language: "javascript", code: `nums.sort((a, b) => a - b);` },
    },
    {
      title: "Forgetting to skip duplicates (or skipping too early)",
      explanation: "In 3Sum, not skipping produces repeated triplets; skipping before recording the first occurrence loses valid answers like [0, 0, 0]. Skip `i` only when `i > 0 && a[i] === a[i - 1]`, and skip `left` only after recording a match.",
      wrong: { language: "javascript", code: `if (a[i] === a[i + 1]) continue; // skips the first copy, loses [-1,-1,2]` },
      right: { language: "javascript", code: `if (i > 0 && a[i] === a[i - 1]) continue;` },
    },
    {
      title: "Merging into the front of the destination",
      explanation: "When merging `nums2` into the spare tail of `nums1`, writing from index 0 overwrites unread values of `nums1`. Write from the end, largest first.",
    },
  ],

  bestPractices: [
    "Before coding, state which property (sortedness, monotonic area, partition invariant) justifies moving each pointer.",
    "Write the loop condition (`left < right` vs `left <= right`) from the meaning of the indices: can both point at the same element?",
    "Sort a copy with a numeric comparator unless mutating the input is explicitly allowed.",
    "Make sure every loop iteration moves at least one pointer; otherwise you have an infinite loop.",
    "Prefer a hash map when you need original indices from unsorted input; prefer two pointers when memory is tight or the data is already sorted.",
  ],

  interview: [
    {
      question: "When would you choose two pointers over a hash map for a pair-sum problem?",
      answer: "When the input is already sorted (or sorting is acceptable) and you want O(1) extra space, or when you need all pairs without duplicates. A hash map gives O(n) time on unsorted input and preserves original indices, but uses O(n) memory. If the input is unsorted and indices matter, the hash map wins; if it is sorted, two pointers are O(n) time and O(1) space.",
      level: "intermediate",
    },
    {
      question: "Prove that the container-with-most-water algorithm is correct.",
      answer: "Let h[l] ≤ h[r]. Any container using line l and some r' < r has width smaller than (r − l) and height at most h[l], so its area is less than the current one. Therefore line l cannot be part of a better answer and can be discarded by moving l right. Each step discards one line with no loss, so after n − 1 steps the maximum has been seen. Time O(n), space O(1).",
      level: "advanced",
    },
    {
      question: "What is the time complexity of 3Sum with sorting and two pointers, and can it be improved?",
      answer: "O(n log n) for sorting plus O(n²) for the n outer iterations each running an O(n) scan, so O(n²) overall with O(1) extra space (besides output and the sort). No known algorithm solves 3Sum in O(n^(2−ε)) for general inputs; it is a standard hardness assumption (the 3SUM conjecture), so O(n²) is the expected answer.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "tp-merge-sorted",
      title: "Merge sorted array in place",
      difficulty: "easy",
      language: "javascript",
      prompt: `\`nums1\` has length \`m + n\`: its first \`m\` elements are sorted and the last \`n\` are zeros (free space). \`nums2\` has \`n\` sorted elements. Write \`merge(nums1, m, nums2, n)\` that merges \`nums2\` into \`nums1\` **in place** so that \`nums1\` is sorted, and returns \`nums1\`.

**Constraints**
- 0 ≤ m, n ≤ 10⁵; values are integers (may be negative)
- O(m + n) time, O(1) extra space; do not call \`sort\`

**Example:** \`merge([1, 2, 3, 0, 0, 0], 3, [2, 5, 6], 3)\` → \`[1, 2, 2, 3, 5, 6]\``,
      requirements: ["Modify nums1 in place and return it", "O(m + n) time", "Do not use sort or allocate a new merged array"],
      input: "merge([1, 2, 3, 0, 0, 0], 3, [2, 5, 6], 3)",
      expectedOutput: "[1, 2, 2, 3, 5, 6]",
      starter: `function merge(nums1, m, nums2, n) {
  for (let j = 0; j < n; j++) nums1[m + j] = nums2[j];
  return nums1;
}
`,
      hints: [
        "Filling from the front overwrites values of nums1 you still need. Where is the free space?",
        "Use three pointers: i = m − 1, j = n − 1 and write = m + n − 1. Put the larger of nums1[i] and nums2[j] at write.",
        "Loop while j ≥ 0. If nums1 runs out first, the remaining nums2 elements are copied; if nums2 runs out, nums1's prefix is already in place.",
      ],
      tests: [
        { description: "basic merge", call: "merge([1, 2, 3, 0, 0, 0], 3, [2, 5, 6], 3)", expected: [1, 2, 2, 3, 5, 6] },
        { description: "nums1 empty", call: "merge([0, 0], 0, [-1, 4], 2)", expected: [-1, 4] },
        { description: "nums2 empty", call: "merge([1, 7], 2, [], 0)", expected: [1, 7] },
        { description: "all of nums2 smaller", call: "merge([4, 5, 6, 0, 0, 0], 3, [1, 2, 3], 3)", expected: [1, 2, 3, 4, 5, 6], hidden: true },
        { description: "same array object is returned and sort is not used", call: "(() => { const a = [2, 0]; return [merge(a, 1, [1], 1) === a, /\\.sort\\(/.test(merge.toString())]; })()", expected: [true, false], hidden: true },
        { description: "large interleaved input", call: "(() => { const n = 50000; const a = Array.from({ length: n }, (_, i) => 2 * i).concat(new Array(n).fill(0)); const b = Array.from({ length: n }, (_, i) => 2 * i + 1); const r = merge(a, n, b, n); return r.every((v, i) => v === i); })()", expected: true, hidden: true },
      ],
      solution: `function merge(nums1, m, nums2, n) {
  let i = m - 1, j = n - 1, write = m + n - 1;
  while (j >= 0) {
    if (i >= 0 && nums1[i] > nums2[j]) nums1[write--] = nums1[i--];
    else nums1[write--] = nums2[j--];
  }
  return nums1;
}`,
      explanation: "Writing from the back is safe because `write` is always ≥ `i`: the slot being written is either free space or an element of nums1 that was already moved. When `j` drops below 0 the remaining nums1 prefix is already in its final position. **Time:** O(m + n). **Space:** O(1).",
    },
    {
      kind: "code",
      id: "tp-max-area",
      title: "Container with most water",
      difficulty: "medium",
      language: "javascript",
      prompt: `\`heights[i]\` is the height of a vertical line at x = i. Choose two lines that, together with the x-axis, hold the most water. Write \`maxArea(heights)\` returning that maximum area \`min(h[l], h[r]) * (r - l)\`.

**Constraints**
- 2 ≤ heights.length ≤ 10⁵ (an O(n²) scan is too slow)
- 0 ≤ heights[i] ≤ 10⁴

**Example:** \`maxArea([1, 8, 6, 2, 5, 4, 8, 3, 7])\` → \`49\` (lines at 1 and 8, height 7, width 7).`,
      requirements: ["Return the maximum area as a number", "O(n) time and O(1) space"],
      input: "maxArea([1, 8, 6, 2, 5, 4, 8, 3, 7])",
      expectedOutput: "49",
      starter: `function maxArea(heights) {
  // compares only adjacent lines
  let best = 0;
  for (let i = 0; i + 1 < heights.length; i++) {
    best = Math.max(best, Math.min(heights[i], heights[i + 1]));
  }
  return best;
}
`,
      hints: [
        "Start with the widest container: the first and last line.",
        "The area is capped by the shorter line. Which pointer, if moved, could possibly produce a larger area?",
        "Always move the pointer at the shorter line inwards (either one if equal) and track the best area.",
      ],
      tests: [
        { description: "classic example", call: "maxArea([1, 8, 6, 2, 5, 4, 8, 3, 7])", expected: 49 },
        { description: "two lines", call: "maxArea([1, 1])", expected: 1 },
        { description: "descending heights", call: "maxArea([4, 3, 2, 1, 4])", expected: 16 },
        { description: "zeros", call: "maxArea([0, 0, 0])", expected: 0, hidden: true },
        { description: "best pair is in the middle", call: "maxArea([1, 2, 100, 100, 2, 1])", expected: 100, hidden: true },
        { description: "100k lines in linear time", call: "maxArea(Array.from({ length: 100000 }, (_, i) => i % 2 === 0 ? 10000 : 1))", expected: 999980000, hidden: true },
      ],
      solution: `function maxArea(heights) {
  let left = 0, right = heights.length - 1, best = 0;
  while (left < right) {
    const h = Math.min(heights[left], heights[right]);
    best = Math.max(best, h * (right - left));
    if (heights[left] < heights[right]) left++;
    else right--;
  }
  return best;
}`,
      explanation: "The shorter line limits every container that uses it with a narrower partner, so it can be discarded safely. Each iteration discards one line. **Time:** O(n). **Space:** O(1). In the large test the best pair is index 0 and the last even index 99998: 10000 × 99998.",
    },
    {
      kind: "code",
      id: "tp-three-sum-closest",
      title: "3Sum closest",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`threeSumClosest(nums, target)\` that returns the **sum** of the three numbers in \`nums\` whose sum is closest to \`target\`. You may assume exactly one closest sum exists.

**Constraints**
- 3 ≤ nums.length ≤ 1,000 (O(n³) = 10⁹ is too slow; aim for O(n²))
- -1000 ≤ nums[i] ≤ 1000, -10⁴ ≤ target ≤ 10⁴
- Do not mutate \`nums\`.

**Example:** \`threeSumClosest([-1, 2, 1, -4], 1)\` → \`2\` (-1 + 2 + 1).`,
      requirements: ["O(n²) time", "Return the sum, not the triplet", "Leave the input array unchanged"],
      input: "threeSumClosest([-1, 2, 1, -4], 1)",
      expectedOutput: "2",
      starter: `function threeSumClosest(nums, target) {
  return nums[0] + nums[1] + nums[2];
}
`,
      hints: [
        "Sort a copy, then fix the first element of the triplet.",
        "For the remaining range use opposite-end pointers: if the current sum is below target, move left; above target, move right; equal, return immediately.",
        "Track the best sum by comparing `Math.abs(sum - target)` with `Math.abs(best - target)`.",
      ],
      tests: [
        { description: "example", call: "threeSumClosest([-1, 2, 1, -4], 1)", expected: 2 },
        { description: "exact match", call: "threeSumClosest([0, 0, 0], 1)", expected: 0 },
        { description: "target far above", call: "threeSumClosest([1, 1, 1, 0], 100)", expected: 3 },
        { description: "negative target", call: "threeSumClosest([4, 0, 5, -5, 3, 3, 0, -4, -5], -2)", expected: -2, hidden: true },
        { description: "input not mutated", call: "(() => { const a = [3, 1, 2]; threeSumClosest(a, 0); return a; })()", expected: [3, 1, 2], hidden: true },
        { description: "1000 elements", call: "threeSumClosest(Array.from({ length: 1000 }, (_, i) => (i * 37) % 2001 - 1000), 2999)", expected: 2993, hidden: true },
      ],
      solution: `function threeSumClosest(nums, target) {
  const a = [...nums].sort((x, y) => x - y);
  let best = a[0] + a[1] + a[2];
  for (let i = 0; i < a.length - 2; i++) {
    let left = i + 1, right = a.length - 1;
    while (left < right) {
      const sum = a[i] + a[left] + a[right];
      if (Math.abs(sum - target) < Math.abs(best - target)) best = sum;
      if (sum === target) return sum;
      if (sum < target) left++;
      else right--;
    }
  }
  return best;
}`,
      explanation: "For a fixed `i`, the pair scan visits a sequence of sums that brackets the target, and every discarded index could only move the sum further from it, so the closest sum for that `i` is always observed. **Time:** O(n log n + n²) = O(n²). **Space:** O(n) for the sorted copy (O(1) if mutation were allowed).",
    },
  ],

  quiz: [
    {
      id: "tp-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which precondition makes the opposite-end pair-sum algorithm correct?",
      options: ["The array has no duplicates", "The array is sorted", "The array length is even", "The target is positive"],
      answer: 1,
      explanation: "Sortedness guarantees that moving `left` increases the sum and moving `right` decreases it, which is what justifies discarding indices.",
    },
    {
      id: "tp-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "How many loop iterations run before this returns?",
      code: { language: "javascript", code: `const a = [1, 2, 3, 4, 5, 6];\nlet l = 0, r = a.length - 1, steps = 0;\nwhile (l < r) {\n  steps++;\n  const s = a[l] + a[r];\n  if (s === 9) break;\n  if (s < 9) l++; else r--;\n}\nconsole.log(steps);` },
      options: ["1", "2", "3", "5"],
      answer: 2,
      explanation: "Step 1: a[0] + a[5] = 1 + 6 = 7 < 9, so l = 1. Step 2: a[1] + a[5] = 8 < 9, so l = 2. Step 3: a[2] + a[5] = 9, break. Three iterations.",
    },
    {
      id: "tp-q3",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In the Dutch national flag algorithm, after swapping `a[mid]` with `a[high]` you must not advance `mid`.",
      answer: true,
      explanation: "The value swapped in from `high` has not been examined yet; it may be a 0 or a 2 that still needs moving.",
    },
    {
      id: "tp-q4",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This container-with-most-water code returns wrong answers. What is the bug?",
      code: { language: "javascript", code: `while (l < r) {\n  best = Math.max(best, Math.min(h[l], h[r]) * (r - l));\n  if (h[l] > h[r]) l++;\n  else r--;\n}` },
      options: ["The loop should be `l <= r`", "It moves the taller line instead of the shorter one", "Width should be `r - l + 1`", "`best` must start at Infinity"],
      answer: 1,
      explanation: "Moving the taller line can never increase the area because the height is capped by the shorter one. Move the shorter side.",
    },
    {
      id: "tp-q5",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which problems are naturally solved with two pointers in O(n) or O(n + m)? (Select all that apply)",
      options: [
        "Intersection of two sorted arrays",
        "Checking whether a string is a palindrome",
        "Finding two numbers summing to a target in an unsorted array while returning original indices",
        "Merging two sorted lists",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Unsorted input with original indices calls for a hash map (sorting would cost O(n log n) and lose indices).", null],
      explanation: "Sorted or symmetric structure is what enables two pointers. Unsorted pair search with indices is the hash-map Two Sum.",
    },
  ],

  recap: [
    "Two pointers replace O(n²) pair enumeration with an O(n) walk when some structure tells you which pointer to move.",
    "Opposite ends: sorted pair sums, palindromes, container with most water. Same direction: merge, diff, intersect sorted sequences.",
    "Correctness = an elimination argument: each move discards an index that cannot be part of a better answer.",
    "3Sum: sort, fix one element, two-pointer the rest, skip adjacent duplicates. O(n²).",
    "Dutch national flag partitions into three regions in one pass; do not advance `mid` after swapping with `high`.",
    "Merge into spare space from the back to avoid overwriting unread data.",
  ],

  flashcards: [
    { id: "tp-fc1", kind: "concept", front: "Why can `left++` be done when the sorted pair sum is too small?", back: "a[left] plus any remaining element ≤ a[right] is also too small, so a[left] cannot be in any answer." },
    { id: "tp-fc2", kind: "interview", front: "Container with most water: which pointer moves?", back: "The one at the shorter line; the shorter line caps the height of every narrower container using it." },
    { id: "tp-fc3", kind: "definition", front: "Dutch national flag", back: "Three-way in-place partition (less / equal / greater) with pointers low, mid, high in one O(n) pass." },
    { id: "tp-fc4", kind: "mistake", front: "`nums.sort()` on numbers", back: "Sorts lexicographically as strings. Always pass `(a, b) => a - b`." },
    { id: "tp-fc5", kind: "syntax", front: "Loop condition for opposite-end pair search", back: "`while (left < right)`: a pair needs two distinct indices." },
  ],

  references: [
    { label: "MDN: Array.prototype.sort()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort" },
    { label: "MDN: Array.prototype.toSorted()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted" },
    { label: "Dijkstra, A Discipline of Programming (Dutch national flag problem)", url: "https://en.wikipedia.org/wiki/Dutch_national_flag_problem" },
  ],
};

export default lesson;
