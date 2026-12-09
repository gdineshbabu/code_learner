import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "intervals-and-bit-manipulation",
  title: "Interval Patterns and Bit Manipulation",
  level: "advanced",
  minutes: 50,
  summary: "Two recurring interview pattern families not covered elsewhere: sorting and sweeping intervals (merge, insert, overlap counting) and bitwise tricks (XOR cancellation, masks, subsets as integers).",
  objectives: [
    "Merge, insert and intersect intervals after sorting by start",
    "Count maximum overlap with a sweep line over start/end events",
    "Use JavaScript's bitwise operators correctly, including their 32-bit semantics",
    "Apply XOR cancellation, bit masks for sets and bitmask enumeration of subsets",
  ],
  keyConcepts: ["Interval overlap test", "Sort by start", "Merge intervals", "Sweep line", "Events", "Bitwise AND/OR/XOR/NOT", "Shifts", "XOR cancellation", "Bit mask as a set", "Subset enumeration", "32-bit integers in JavaScript"],

  what: `This lesson covers two compact pattern families that appear in many interview problems.

**Interval patterns** operate on ranges \`[start, end]\`: calendar bookings, IP ranges, time windows, genomic regions. Two intervals \`[a, b]\` and \`[c, d]\` overlap exactly when \`a <= d && c <= b\` (or with strict \`<\` for half-open intervals). Sorting by start time puts overlapping intervals next to each other, so merging, inserting and intersecting become single linear passes. A **sweep line** turns each interval into a start event and an end event and scans them in order to count how many are active at any moment.

**Bit manipulation** treats integers as arrays of bits. Operators \`&\`, \`|\`, \`^\`, \`~\`, \`<<\`, \`>>\` and \`>>>\` test, set, clear and toggle bits in O(1). A 32-bit integer can represent a **set** of up to 32 small items, and XOR's self-cancellation (\`x ^ x === 0\`) finds the odd one out without extra memory.`,

  why: `Interval logic is everywhere in production: calendar and room booking, merging overlapping log time ranges, coalescing free/busy slots, compacting IP allow-lists into CIDR blocks, memory allocators merging adjacent free blocks, and video editors merging clips. Getting the boundary conditions wrong (does a meeting ending at 10:00 conflict with one starting at 10:00?) is a classic production bug.

Bit manipulation powers permission flags (Unix file modes, Discord and GitHub permission bitfields), feature flags packed into one integer, Bloom filters, hashing, compression, graphics, and the bitboards used by chess engines. In interviews it shows up as "single number", "counting bits", "power of two", subset enumeration and bitmask DP.`,

  how: `### Intervals

1. **Sort by start** (copy first if the input must not change).
2. Walk the sorted list keeping a current interval. If the next one starts at or before the current end, they overlap: extend the end with \`max\`. Otherwise emit the current one and start a new one.
3. For **maximum overlap** (rooms, concurrent sessions), create events \`[start, +1]\` and \`[end, −1]\`, sort by time (process ends before starts at equal times for half-open intervals), and track a running count.

### Bits

- Test bit i: \`(x >> i) & 1\`
- Set bit i: \`x | (1 << i)\`
- Clear bit i: \`x & ~(1 << i)\`
- Toggle bit i: \`x ^ (1 << i)\`
- Lowest set bit: \`x & -x\`
- Clear lowest set bit: \`x & (x - 1)\`
- Power of two (x > 0): \`(x & (x - 1)) === 0\`

In JavaScript, bitwise operators convert operands to **32-bit signed integers** (except \`>>>\`, which produces an unsigned result). Numbers above 2³¹ − 1 wrap around, so use \`BigInt\` (\`1n << 40n\`) for wider masks.`,

  subtopics: [
    {
      title: "Merge, insert and intersect",
      body: `- **Merge overlapping**: sort by start, then extend or emit (O(n log n)).
- **Insert into sorted, non-overlapping intervals**: copy intervals ending before the new one, merge all that overlap it, copy the rest (O(n), no sort needed).
- **Intersection of two sorted lists**: two pointers; the overlap of \`[a, b]\` and \`[c, d]\` is \`[max(a, c), min(b, d)]\` if non-empty; advance whichever interval ends first.

Decide early whether intervals are **closed** (\`[1, 2]\` and \`[2, 3]\` touch and merge) or **half-open** (\`[1, 2)\` and \`[2, 3)\` do not overlap). Calendar systems almost always use half-open intervals so back-to-back meetings do not conflict.`,
      code: { language: "javascript", code: `const overlaps = (a, b) => a[0] <= b[1] && b[0] <= a[1];       // closed\nconst overlapsHalfOpen = (a, b) => a[0] < b[1] && b[0] < a[1]; // [start, end)` },
    },
    {
      title: "Sweep line",
      body: `Instead of comparing intervals pairwise (O(n²)), convert them into 2n events sorted by time and sweep once. The running sum of +1/−1 events is the number of active intervals at each moment; its maximum is the minimum number of rooms (or servers, or parking spots) needed. The same idea computes skyline outlines, total covered length (add length whenever the count is > 0), and is the 1D version of the difference array from the prefix-sums lesson.`,
    },
    {
      title: "XOR tricks",
      body: `XOR is associative and commutative, \`x ^ 0 === x\` and \`x ^ x === 0\`. XOR-ing all elements of an array where every value appears twice except one leaves that one value: O(n) time, O(1) space. Variants: the **missing number** in 0 … n is \`XOR(0 … n) ^ XOR(array)\`; two unique numbers can be separated by the lowest set bit of their XOR. XOR also swaps without a temporary and underlies parity checks and simple checksums.`,
    },
    {
      title: "Bit masks as sets and subset enumeration",
      body: `With n ≤ 30 items, an integer \`mask\` represents a subset: bit i set means item i is included. Union is \`|\`, intersection \`&\`, difference \`a & ~b\`, membership \`(mask >> i) & 1\`. Looping \`mask\` from 0 to \`(1 << n) − 1\` enumerates all 2ⁿ subsets without recursion. Bitmask DP (\`dp[mask]\`) solves problems like travelling salesman for n ≤ 20 in O(2ⁿ · n²). Representing each word's letters as a 26-bit mask turns "do these words share a letter?" into a single \`&\`.`,
    },
  ],

  syntax: {
    body: "Common bitwise helpers. Note `>>> 0` to view a value as unsigned.",
    code: {
      language: "javascript",
      code: `const hasBit = (x, i) => ((x >> i) & 1) === 1;
const setBit = (x, i) => x | (1 << i);
const clearBit = (x, i) => x & ~(1 << i);
const isPowerOfTwo = (x) => x > 0 && (x & (x - 1)) === 0;
function popcount(x) {          // Brian Kernighan: one iteration per set bit
  let count = 0;
  while (x !== 0) { x &= x - 1; count++; }
  return count;
}
(-1 >>> 0).toString(2);         // '11111111111111111111111111111111'`,
    },
  },

  examples: [
    {
      id: "intervals-merge-insert",
      title: "Merging and inserting intervals",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function merge(intervals) {
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [s, e] of sorted) {
    const last = out[out.length - 1];
    if (last && s <= last[1]) last[1] = Math.max(last[1], e);
    else out.push([s, e]);
  }
  return out;
}

function insert(sortedIntervals, added) {
  const out = [];
  let [s, e] = added;
  let i = 0;
  while (i < sortedIntervals.length && sortedIntervals[i][1] < s) out.push(sortedIntervals[i++]);
  while (i < sortedIntervals.length && sortedIntervals[i][0] <= e) {
    s = Math.min(s, sortedIntervals[i][0]);
    e = Math.max(e, sortedIntervals[i][1]);
    i++;
  }
  out.push([s, e]);
  while (i < sortedIntervals.length) out.push(sortedIntervals[i++]);
  return out;
}

console.log(merge([[8, 10], [1, 3], [2, 6], [15, 18], [17, 20]]));
console.log(insert([[1, 2], [3, 5], [6, 7], [8, 10], [12, 16]], [4, 8]));`,
      expectedOutput: `[ [ 1, 6 ], [ 8, 10 ], [ 15, 20 ] ]
[ [ 1, 2 ], [ 3, 10 ], [ 12, 16 ] ]`,
      explanation: "After sorting by start, overlapping intervals are adjacent, so one pass merges them. `insert` needs no sort because the input is already sorted and disjoint: copy what ends before the new interval, absorb everything that overlaps it, then copy the rest. Note that `merge` pushes new `[s, e]` arrays so the caller's intervals are not mutated.",
    },
    {
      id: "intervals-sweep-line",
      title: "Sweep line: peak concurrent sessions",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Sessions are half-open [login, logout): a logout at t frees capacity for a login at t.
function peakConcurrency(sessions) {
  const events = [];
  for (const [start, end] of sessions) {
    events.push([start, +1], [end, -1]);
  }
  // sort by time; at equal times process -1 (end) before +1 (start)
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let active = 0, peak = 0, peakAt = null;
  for (const [time, delta] of events) {
    active += delta;
    if (active > peak) { peak = active; peakAt = time; }
  }
  return { peak, peakAt };
}

console.log(peakConcurrency([[1, 5], [2, 6], [5, 8], [6, 9], [7, 10]]));`,
      expectedOutput: "{ peak: 3, peakAt: 7 }",
      explanation: "Ten events are sorted once and swept once: O(n log n). Ending events at the same timestamp are processed first because sessions are half-open, so [1, 5) and [5, 8) never count as simultaneous. Capacity planning dashboards compute peak concurrency from login/logout logs exactly like this.",
    },
    {
      id: "bits-xor-and-masks",
      title: "XOR cancellation and bit masks",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// 1) the element that appears once while all others appear twice
const single = [4, 1, 2, 1, 2].reduce((acc, x) => acc ^ x, 0);

// 2) the missing number in 0..n
const nums = [3, 0, 1, 4, 6, 5];
let missing = nums.length;
nums.forEach((x, i) => { missing ^= i ^ x; });

// 3) enumerate all subsets of ["a", "b", "c"] as masks 0..7
const items = ["a", "b", "c"];
const subsets = [];
for (let mask = 0; mask < 1 << items.length; mask++) {
  subsets.push(items.filter((_, i) => (mask >> i) & 1).join("") || "∅");
}

// 4) 32-bit pitfalls
console.log(single, missing);
console.log(subsets.join(" "));
console.log(1 << 31, (1 << 31) >>> 0, 2 ** 32 | 0);`,
      expectedOutput: `4 2
∅ a b ab c ac bc abc
-2147483648 2147483648 0`,
      explanation: "Pairs cancel under XOR, leaving 4. For the missing number, XOR-ing every index and value plus n leaves the one value with no partner. Counting masks from 0 to 2ⁿ − 1 visits every subset exactly once. The last line shows JavaScript's 32-bit semantics: `1 << 31` is negative (sign bit), `>>> 0` reinterprets it as unsigned, and 2³² wraps to 0.",
    },
    {
      id: "bits-permissions",
      title: "Real-world: permission flags in one integer",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const Perm = Object.freeze({
  READ: 1 << 0,    // 1
  WRITE: 1 << 1,   // 2
  DELETE: 1 << 2,  // 4
  ADMIN: 1 << 3,   // 8
});

const grant = (perms, p) => perms | p;
const revoke = (perms, p) => perms & ~p;
const can = (perms, p) => (perms & p) === p; // all bits of p present

let editor = grant(Perm.READ, Perm.WRITE);
console.log("editor:", editor, editor.toString(2));
console.log("can write:", can(editor, Perm.WRITE));
console.log("can read+delete:", can(editor, Perm.READ | Perm.DELETE));
editor = revoke(grant(editor, Perm.DELETE), Perm.WRITE);
console.log("after changes:", editor.toString(2).padStart(4, "0"));`,
      expectedOutput: `editor: 3 11
can write: true
can read+delete: false
after changes: 0101`,
      explanation: "Each permission is one bit, so a role is a single small integer that is cheap to store, compare and send over the network. Discord's permission bitfield and Unix file modes (rwx = 4, 2, 1) work this way. `can` checks that all requested bits are set; checking `(perms & p) !== 0` instead would mean \"any of\" them. Discord moved to strings/BigInt once it needed more than 53 bits.",
    },
  ],

  internals: `### ToInt32 conversion

Every bitwise operator except \`>>>\` applies the spec's **ToInt32**: the number is truncated towards zero, taken modulo 2³², and interpreted as a signed 32-bit two's-complement integer. That is why \`x | 0\` truncates decimals (and breaks for |x| ≥ 2³¹), why \`~~3.7 === 3\`, and why \`~x === -x - 1\`. \`>>>\` uses ToUint32 and returns values in [0, 2³² − 1]. V8 represents small integers (Smis, 31 or 32 bits depending on platform) without heap allocation, so bitwise code on small values is very fast.

### BigInt for wide masks

\`BigInt\` supports \`& | ^ ~ << >>\` with arbitrary width (no \`>>>\`, since there is no fixed width to fill from). Use it for masks above 32 bits, 64-bit hashes or bitsets of a few hundred bits. It is slower than 32-bit integer arithmetic, and BigInt and Number cannot be mixed in one expression.

### Typed arrays as bitsets

For millions of flags (visited sets, Bloom filters, sieves), a \`Uint32Array\` of size ⌈n / 32⌉ stores 32 flags per element: index \`i >>> 5\`, bit \`i & 31\`. This uses 1 bit per flag instead of the 8+ bytes of a boolean array slot or a Set entry.

### Sorting intervals

Sorting dominates interval algorithms: O(n log n). V8 sorts with TimSort (stable since 2018/ES2019), which is fast on partially sorted data such as logs that are almost in time order.`,

  mistakes: [
    {
      title: "Using the wrong overlap boundary",
      explanation: "Whether `[1, 2]` and `[2, 3]` overlap depends on the interval convention. Mixing `<` and `<=` across functions causes double bookings or rejected back-to-back meetings. Decide (closed or half-open) and use the same comparison everywhere.",
      wrong: { language: "javascript", code: `// half-open bookings, but closed comparison\nif (next.start <= current.end) conflict();` },
      right: { language: "javascript", code: `// half-open [start, end)\nif (next.start < current.end) conflict();` },
    },
    {
      title: "Forgetting Math.max when merging",
      explanation: "When an interval is fully contained in the previous one (`[1, 10]` then `[2, 3]`), setting the end to the new interval's end shrinks the merged range.",
      wrong: { language: "javascript", code: `if (s <= last[1]) last[1] = e;` },
      right: { language: "javascript", code: `if (s <= last[1]) last[1] = Math.max(last[1], e);` },
    },
    {
      title: "Bitwise operations on values beyond 32 bits",
      explanation: "`x | 0`, `x >> 1` and `1 << i` silently wrap for |x| ≥ 2³¹ or i ≥ 31. Timestamps in milliseconds and large ids exceed this. Use `Math.trunc`, `Math.floor(x / 2)` or BigInt.",
      wrong: { language: "javascript", code: `const seconds = Date.now() / 1000 | 0; // breaks after 2038 (2^31 s)\nconst flag = 1 << 40;                    // 256, not 2^40` },
      right: { language: "javascript", code: `const seconds = Math.trunc(Date.now() / 1000);\nconst flag = 1n << 40n;` },
    },
    {
      title: "Operator precedence with bitwise operators",
      explanation: "`&`, `|` and `^` bind more loosely than `===`, so `x & 1 === 0` parses as `x & (1 === 0)`, which is `x & false` → always 0. Always parenthesise.",
      wrong: { language: "javascript", code: `if (x & 1 === 0) { /* even? never true */ }` },
      right: { language: "javascript", code: `if ((x & 1) === 0) { /* even */ }` },
    },
  ],

  bestPractices: [
    "Decide on closed or half-open intervals up front and document it; half-open is standard for time ranges.",
    "Sort a copy by start before merging or sweeping; break ties explicitly in the comparator.",
    "Use a sweep line for \"how many at once\" questions instead of pairwise comparisons.",
    "Parenthesise every bitwise expression used in a comparison.",
    "Name masks with constants (`Perm.WRITE`) instead of magic numbers.",
    "Switch to BigInt or typed-array bitsets when masks exceed 31 bits.",
  ],

  interview: [
    {
      question: "How do you merge overlapping intervals and what is the complexity?",
      answer: "Sort by start time, then iterate keeping the last merged interval: if the next interval starts at or before its end, extend the end with `max`; otherwise append a new interval. Sorting costs O(n log n), the pass O(n); output space O(n). If the input is already sorted, merging is O(n).",
      level: "beginner",
    },
    {
      question: "Find the single number in an array where every other number appears twice, in O(1) space.",
      answer: "XOR all elements. XOR is commutative and associative, `x ^ x = 0` and `x ^ 0 = x`, so every pair cancels and the remaining value is the single number. O(n) time, O(1) space. If every other number appears three times, count each bit position modulo 3 instead.",
      level: "intermediate",
    },
    {
      question: "What does `x & (x - 1)` do, and what is it used for?",
      answer: "Subtracting 1 flips the lowest set bit and all zeros below it, so AND-ing with x clears the lowest set bit. Uses: testing powers of two (`x > 0 && (x & (x - 1)) === 0`), counting set bits in O(number of set bits) (Kernighan's algorithm), and iterating over the set bits of a mask.",
      level: "intermediate",
    },
    {
      question: "What is the minimum number of meeting rooms needed for a list of meetings?",
      answer: "The maximum number of meetings active at the same time. Either sweep sorted start/end events with a running counter (ends before starts at equal times for half-open intervals), or sort by start and keep a min-heap of end times, reusing the room that frees earliest. Both are O(n log n).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "bits-single-number",
      title: "Single number",
      difficulty: "easy",
      language: "javascript",
      prompt: `Every element of \`nums\` appears **twice** except one, which appears once. Return that element using O(1) extra space.

**Constraints**
- 1 ≤ nums.length ≤ 3 · 10⁴ (odd), -3 · 10⁴ ≤ nums[i] ≤ 3 · 10⁴

**Example:** \`singleNumber([4, 1, 2, 1, 2])\` → \`4\``,
      requirements: ["O(n) time", "O(1) extra space (no Map or Set)", "Works with negative numbers"],
      input: "singleNumber([4, 1, 2, 1, 2])",
      expectedOutput: "4",
      starter: `function singleNumber(nums) {
  // assumes the single number is first
  return nums[0];
}
`,
      hints: [
        "Which binary operation turns a value combined with itself into 0?",
        "XOR: `x ^ x === 0` and `x ^ 0 === x`, and order does not matter.",
        "Start with 0 and XOR every element into it.",
      ],
      tests: [
        { description: "example", call: "singleNumber([4, 1, 2, 1, 2])", expected: 4 },
        { description: "single element", call: "singleNumber([7])", expected: 7 },
        { description: "negative numbers", call: "singleNumber([-1, 3, 3])", expected: -1 },
        { description: "single at the end", call: "singleNumber([2, 2, 1])", expected: 1, hidden: true },
        { description: "uses no Map or Set", call: "/new (Map|Set)/.test(singleNumber.toString())", expected: false, hidden: true },
      ],
      solution: `function singleNumber(nums) {
  let acc = 0;
  for (const x of nums) acc ^= x;
  return acc;
}`,
      explanation: "XOR is commutative and associative, so the order of elements does not matter; pairs cancel to 0 and the remaining value is the unpaired one. Negative numbers work because XOR acts on their 32-bit two's-complement representation and the round trip is exact for values in range. **Time:** O(n). **Space:** O(1).",
    },
    {
      kind: "code",
      id: "intervals-merge-ex",
      title: "Merge intervals",
      difficulty: "medium",
      language: "javascript",
      prompt: `Given \`intervals[i] = [start, end]\` (closed intervals, in any order), merge all overlapping intervals and return the result sorted by start. Intervals that touch (\`[1, 4]\` and \`[4, 5]\`) overlap.

**Constraints**
- 1 ≤ intervals.length ≤ 10⁴, 0 ≤ start ≤ end ≤ 10⁴
- Do not mutate the input (including the inner arrays).

**Example:** \`merge([[1, 3], [2, 6], [8, 10], [15, 18]])\` → \`[[1, 6], [8, 10], [15, 18]]\``,
      requirements: ["O(n log n) time", "Touching intervals merge", "Input array and its inner arrays are unchanged"],
      input: "merge([[1, 3], [2, 6], [8, 10], [15, 18]])",
      expectedOutput: "[[1, 6], [8, 10], [15, 18]]",
      starter: `function merge(intervals) {
  // merges only adjacent pairs in input order, without sorting
  const out = [];
  for (const [s, e] of intervals) {
    const last = out[out.length - 1];
    if (last && s <= last[1]) last[1] = e;
    else out.push([s, e]);
  }
  return out;
}
`,
      hints: [
        "Overlapping intervals are only guaranteed to be adjacent after sorting by start.",
        "Keep the last merged interval; if the next one starts at or before its end, extend the end with Math.max (containment!).",
        "Push copies (`[s, e]`) rather than the original inner arrays so updating `last[1]` cannot mutate the input.",
      ],
      tests: [
        { description: "example", call: "merge([[1, 3], [2, 6], [8, 10], [15, 18]])", expected: [[1, 6], [8, 10], [15, 18]] },
        { description: "touching", call: "merge([[1, 4], [4, 5]])", expected: [[1, 5]] },
        { description: "unsorted input", call: "merge([[8, 10], [1, 3], [2, 6]])", expected: [[1, 6], [8, 10]] },
        { description: "containment", call: "merge([[1, 10], [2, 3], [4, 5]])", expected: [[1, 10]], hidden: true },
        { description: "input not mutated", call: "(() => { const a = [[2, 6], [1, 3]]; merge(a); return a; })()", expected: [[2, 6], [1, 3]], hidden: true },
      ],
      solution: `function merge(intervals) {
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [s, e] of sorted) {
    const last = out[out.length - 1];
    if (last && s <= last[1]) last[1] = Math.max(last[1], e);
    else out.push([s, e]);
  }
  return out;
}`,
      explanation: "After sorting by start, any interval that overlaps the current merged block must come immediately after it, so one pass suffices. `Math.max` handles intervals fully contained in the block. Destructuring and pushing `[s, e]` creates new arrays, so the caller's data is untouched. **Time:** O(n log n). **Space:** O(n).",
    },
    {
      kind: "code",
      id: "bits-max-word-product",
      title: "Maximum product of word lengths",
      difficulty: "hard",
      language: "javascript",
      prompt: `Given an array of lowercase \`words\`, return the maximum value of \`words[i].length * words[j].length\` where the two words share **no common letters**. Return 0 if no such pair exists.

**Constraints**
- 2 ≤ words.length ≤ 1000, 1 ≤ words[i].length ≤ 1000
- Comparing letters character by character for every pair is too slow for the largest tests; precompute.

**Example:** \`maxProduct(["abcw", "baz", "foo", "bar", "xtfn", "abcdef"])\` → \`16\` ("abcw" × "xtfn")`,
      requirements: ["Represent each word's letter set as a 26-bit mask", "Compare pairs with a single bitwise AND", "O(L + n²) time where L is total length"],
      input: `maxProduct(["abcw", "baz", "foo", "bar", "xtfn", "abcdef"])`,
      expectedOutput: "16",
      starter: `function maxProduct(words) {
  // multiplies the two longest words without checking shared letters
  const lengths = words.map((w) => w.length).sort((a, b) => b - a);
  return lengths[0] * lengths[1];
}
`,
      hints: [
        "Precompute one integer per word: bit (charCode − 97) is set if the word contains that letter.",
        "Two words share no letters exactly when `(maskA & maskB) === 0`.",
        "Check all pairs with the masks; optionally keep only the longest word per distinct mask to cut pairs.",
      ],
      tests: [
        { description: "example", call: `maxProduct(["abcw", "baz", "foo", "bar", "xtfn", "abcdef"])`, expected: 16 },
        { description: "small words", call: `maxProduct(["a", "ab", "abc", "d", "cd", "bcd", "abcd"])`, expected: 4 },
        { description: "no valid pair", call: `maxProduct(["a", "aa", "aaa", "aaaa"])`, expected: 0 },
        { description: "repeated letters count in length", call: `maxProduct(["aaaa", "bbb", "ab"])`, expected: 12, hidden: true },
        { description: "1000 long words", call: `maxProduct(Array.from({ length: 1000 }, (_, i) => String.fromCharCode(97 + (i % 26)).repeat(1000 - i)))`, expected: 999000, hidden: true },
      ],
      solution: `function maxProduct(words) {
  const masks = words.map((w) => {
    let m = 0;
    for (let i = 0; i < w.length; i++) m |= 1 << (w.charCodeAt(i) - 97);
    return m;
  });
  let best = 0;
  for (let i = 0; i < words.length; i++) {
    for (let j = i + 1; j < words.length; j++) {
      if ((masks[i] & masks[j]) === 0) {
        best = Math.max(best, words[i].length * words[j].length);
      }
    }
  }
  return best;
}`,
      explanation: "A 26-bit mask is a set of letters, so \"no common letters\" becomes an O(1) `&` instead of an O(length) comparison. Building masks costs O(L) and the pair loop O(n²) = 500,000 AND operations for 1000 words. In the hidden test, words 0 ('a' × 1000) and 1 ('b' × 999) share no letter, giving 999,000. **Space:** O(n).",
    },
  ],

  quiz: [
    {
      id: "ib-q1",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `console.log(5 & 3, 5 | 3, 5 ^ 3, ~5);` },
      options: ["1 7 6 -6", "1 7 6 -5", "0 8 6 -6", "1 6 7 4"],
      answer: 0,
      explanation: "5 = 101, 3 = 011. AND = 001 (1), OR = 111 (7), XOR = 110 (6). `~x` is `-x - 1`, so `~5` is -6.",
    },
    {
      id: "ib-q2",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "After sorting intervals by start, when does interval `[s, e]` overlap the last merged interval `[ls, le]` (closed intervals)?",
      options: ["s < ls", "s <= le", "e <= le", "e >= ls"],
      answer: 1,
      explanation: "Because the list is sorted, s ≥ ls is guaranteed; overlap only requires the new interval to start before or at the current end.",
    },
    {
      id: "ib-q3",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This parity check never reports even numbers. Why?",
      code: { language: "javascript", code: `function isEven(x) {\n  return x & 1 === 0;\n}` },
      options: ["& does not work on negative numbers", "=== binds tighter than &, so it computes x & false", "It should use >>", "1 must be written as 1n"],
      answer: 1,
      explanation: "Equality has higher precedence than bitwise AND. Write `(x & 1) === 0`.",
    },
    {
      id: "ib-q4",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "In JavaScript, `(2 ** 31) | 0` equals `2147483648`.",
      answer: false,
      explanation: "Bitwise operators convert to signed 32-bit integers; 2³¹ wraps to -2147483648.",
    },
    {
      id: "ib-q5",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You have login/logout timestamps for 10 million sessions and need the peak number of simultaneous users. Which approach?",
      options: ["Compare every pair of sessions", "Sweep line over sorted +1/−1 events", "Union-find", "Trie of timestamps"],
      answer: 1,
      explanation: "Pairwise comparison is O(n²). Sorting 2n events and keeping a running count is O(n log n), and O(n) if timestamps are already ordered.",
    },
  ],

  recap: [
    "Intervals: sort by start, then merge/insert/intersect in one pass; agree on closed vs half-open boundaries.",
    "Sweep line: +1 at starts, −1 at ends, sorted by time; the running maximum is the peak overlap.",
    "XOR cancels pairs (`x ^ x = 0`): single number and missing number in O(1) space.",
    "Masks represent small sets: `|` union, `&` intersection, `& ~` difference; loop 0 … 2ⁿ − 1 to enumerate subsets.",
    "JavaScript bitwise operators work on 32-bit signed integers; use `>>> 0`, BigInt or typed arrays where needed.",
  ],

  flashcards: [
    { id: "ib-fc1", kind: "syntax", front: "Clear the lowest set bit", back: "`x & (x - 1)`" },
    { id: "ib-fc2", kind: "concept", front: "Merge intervals algorithm", back: "Sort by start; extend the last merged interval's end with max while the next start ≤ that end; otherwise start a new one." },
    { id: "ib-fc3", kind: "definition", front: "Sweep line", back: "Turn intervals into sorted start/end events and scan them while maintaining a running state (such as the active count)." },
    { id: "ib-fc4", kind: "mistake", front: "`x & 1 === 0`", back: "Parses as `x & (1 === 0)`. Write `(x & 1) === 0`." },
    { id: "ib-fc5", kind: "interview", front: "Two words share no letters?", back: "Build 26-bit letter masks; they are disjoint when `(a & b) === 0`." },
  ],

  references: [
    { label: "MDN: Bitwise operators (expressions and operators)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators#bitwise_shift_operators" },
    { label: "MDN: Operator precedence", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Operator_precedence" },
    { label: "MDN: BigInt", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt" },
    { label: "Bit Twiddling Hacks (Stanford)", url: "https://graphics.stanford.edu/~seander/bithacks.html" },
  ],
};

export default lesson;
