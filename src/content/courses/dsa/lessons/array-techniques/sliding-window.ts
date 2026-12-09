import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "sliding-window",
  title: "Sliding Window: Fixed and Variable Windows over Contiguous Ranges",
  level: "intermediate",
  minutes: 50,
  summary: "Process every contiguous subarray or substring of interest in O(n) by maintaining a window and updating its state incrementally as it slides.",
  objectives: [
    "Recognise problems about contiguous subarrays or substrings that a window can solve",
    "Implement fixed-size windows with O(1) incremental updates",
    "Implement variable-size windows that expand right and shrink left under an invariant",
    "Maintain window state with counters and maps (distinct counts, character requirements)",
    "Count subarrays with exactly K of something using the at-most-K subtraction trick",
  ],
  keyConcepts: ["Contiguous range", "Fixed window", "Variable window", "Window invariant", "Incremental state", "Shrink-while-invalid", "atMost(K) − atMost(K − 1)"],

  what: `A **sliding window** is a contiguous range \`[left, right]\` of an array or string that moves from left to right. Instead of recomputing a property of every subarray from scratch, you keep a small amount of **window state** (a sum, a frequency map, a count of distinct items) and update it in O(1) when an element **enters** on the right or **leaves** on the left.

Two flavours exist:

- **Fixed-size windows** of length k: slide by adding \`a[right]\` and removing \`a[right - k]\`. Example: maximum sum of any k consecutive days.
- **Variable-size windows**: grow \`right\` one step at a time and shrink \`left\` while the window breaks a rule. Example: longest substring without repeated characters.

Sliding window is a specialised same-direction two-pointer technique: both pointers only move forward.`,

  why: `Questions like "the busiest 5-minute interval", "the longest streak of valid sessions", "the shortest log segment containing all error codes" or "the moving average over the last 7 days" are all about **contiguous ranges**. A brute-force solution enumerates O(n²) ranges and spends O(n) on each, for O(n³) or O(n²). A sliding window answers them in **O(n)**, which matters for streams of metrics, logs and network packets where data arrives continuously and cannot be revisited cheaply.

Rate limiters (sliding-window logs and counters), TCP flow control, and real-time analytics dashboards are production systems built on exactly this idea.`,

  how: `The variable-window template has two nested loops but is still **linear**:

1. Move \`right\` forward one step and add \`a[right]\` to the window state.
2. **While** the window violates the rule, remove \`a[left]\` from the state and advance \`left\`.
3. Now the window is valid: update the answer (for "longest" problems).

For "shortest" problems the update happens **inside** the shrink loop, while the window is still valid.

Why linear? \`left\` and \`right\` each move from 0 to n at most once, so the total number of add and remove operations is at most 2n, regardless of how the inner \`while\` is distributed. This is an amortized argument, just like the monotonic stack in module 05.

The technique requires **monotonicity**: if a window is invalid, every larger window containing it must also be invalid (or, for "shortest", if a window is valid, every larger one is too). That holds for "at most k distinct" or "sum ≤ S with non-negative numbers" but **not** for sums with negative numbers; those need prefix sums (next lesson).`,

  subtopics: [
    {
      title: "Fixed-size windows",
      body: `When the window length k is given, compute the state of the first k elements, then for each new index add the incoming element and subtract the outgoing one. Moving averages, maximum sum of k consecutive elements and "count anagrams of p in s" (compare 26-letter frequency arrays) are fixed windows.

For the **maximum** or **minimum** inside each window, a sum is not enough: use the monotonic deque from module 05, which keeps window maxima in amortized O(1).`,
      code: {
        language: "javascript",
        code: `function maxSumK(a, k) {
  let sum = 0;
  for (let i = 0; i < k; i++) sum += a[i];
  let best = sum;
  for (let right = k; right < a.length; right++) {
    sum += a[right] - a[right - k]; // one in, one out
    best = Math.max(best, sum);
  }
  return best;
}`,
      },
    },
    {
      title: "Variable windows for the longest valid range",
      body: `Expand \`right\`; shrink \`left\` while the window is invalid; then record \`right - left + 1\`. Examples: longest substring without repeating characters, longest substring with at most k distinct characters, longest subarray of 1s after flipping at most k zeros ("max consecutive ones III").

A shortcut for "no repeats": store each character's **last index** in a Map and jump \`left\` directly to \`lastIndex + 1\` (taking the max with the current \`left\`, because the stored index may be outside the window).`,
    },
    {
      title: "Variable windows for the shortest valid range",
      body: `Expand \`right\` until the window becomes valid, then shrink \`left\` **while it stays valid**, recording the length at each step. Examples: minimum size subarray with sum ≥ target (non-negative numbers), and **minimum window substring** (the smallest window of s containing every character of t with multiplicity).

For minimum window substring, keep \`need\` (required counts from t) and a single integer \`missing\` = number of characters still required. Adding a character that was still needed decrements \`missing\`; the window is valid when \`missing === 0\`. This avoids comparing whole maps at each step.`,
    },
    {
      title: "Exactly K via at most K",
      body: `"Count subarrays with **exactly** K distinct values" is not monotonic: growing a window can make it valid, then invalid. But "at most K distinct" **is** monotonic, and for each \`right\` the number of valid windows ending there is \`right - left + 1\`. So:

\`exactly(K) = atMost(K) − atMost(K − 1)\`

The same trick counts subarrays with exactly K odd numbers, or binary subarrays with sum exactly S.`,
    },
  ],

  syntax: {
    body: "Variable-window template (longest valid window).",
    code: {
      language: "javascript",
      code: `let left = 0, best = 0;
const state = new Map();              // or a counter, sum, array of 26 counts
for (let right = 0; right < s.length; right++) {
  add(state, s[right]);               // 1. include the new element
  while (isInvalid(state)) {          // 2. shrink until valid
    remove(state, s[left]);
    left++;
  }
  best = Math.max(best, right - left + 1); // 3. window [left, right] is valid
}`,
    },
  },

  examples: [
    {
      id: "moving-average",
      title: "Fixed window: 3-day moving average",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function movingAverage(values, k) {
  const out = [];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];                 // enters
    if (i >= k) sum -= values[i - k]; // leaves
    if (i >= k - 1) out.push(sum / k);
  }
  return out;
}

console.log(movingAverage([3, 6, 9, 12, 3, 0], 3));`,
      expectedOutput: `[ 6, 9, 8, 5 ]`,
      explanation: "Each output costs O(1): one addition and one subtraction, instead of re-summing k values. The total is O(n) for any k. Charting libraries and monitoring systems compute rolling averages this way.",
    },
    {
      id: "longest-unique-trace",
      title: "Variable window: longest substring without repeats (traced)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function longestUnique(s) {
  const lastSeen = new Map();
  let left = 0, best = 0, bestStart = 0;
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    if (lastSeen.has(ch) && lastSeen.get(ch) >= left) {
      left = lastSeen.get(ch) + 1;  // jump past the previous copy
    }
    lastSeen.set(ch, right);
    if (right - left + 1 > best) {
      best = right - left + 1;
      bestStart = left;
    }
    console.log(right + ": window '" + s.slice(left, right + 1) + "'");
  }
  return s.slice(bestStart, bestStart + best);
}

console.log(longestUnique("abcabcbb"));`,
      expectedOutput: `0: window 'a'
1: window 'ab'
2: window 'abc'
3: window 'bca'
4: window 'cab'
5: window 'abc'
6: window 'cb'
7: window 'b'
abc`,
      explanation: "The check `lastSeen.get(ch) >= left` ignores stale indices that are already outside the window; without it `left` could move backwards. Each character is processed once: O(n) time, O(σ) space for an alphabet of size σ. (The `slice` in the log line is only for display.)",
    },
    {
      id: "min-window",
      title: "Shortest window: minimum window substring",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function minWindow(s, t) {
  const need = new Map();
  for (const ch of t) need.set(ch, (need.get(ch) ?? 0) + 1);
  let missing = t.length, left = 0, bestLen = Infinity, bestStart = 0;

  for (let right = 0; right < s.length; right++) {
    const r = s[right];
    if (need.has(r)) {
      if (need.get(r) > 0) missing--;   // this char was still required
      need.set(r, need.get(r) - 1);     // may go negative = surplus
    }
    while (missing === 0) {             // valid: try to shrink
      if (right - left + 1 < bestLen) { bestLen = right - left + 1; bestStart = left; }
      const l = s[left++];
      if (need.has(l)) {
        need.set(l, need.get(l) + 1);
        if (need.get(l) > 0) missing++; // removed a required char
      }
    }
  }
  return bestLen === Infinity ? "" : s.slice(bestStart, bestStart + bestLen);
}

console.log(minWindow("ADOBECODEBANC", "ABC"));
console.log(minWindow("aa", "aa"));
console.log(JSON.stringify(minWindow("a", "b")));`,
      expectedOutput: `BANC
aa
""`,
      explanation: "`need` counts how many more of each character are required; negative values mean the window has extras. The single integer `missing` makes the validity check O(1). Both pointers only move forward, so the time is O(|s| + |t|).",
    },
    {
      id: "rate-limiter-log",
      title: "Real-world: sliding-window log rate limiter",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Allow at most \`limit\` requests in any window of \`windowMs\` milliseconds.
function createLimiter(limit, windowMs) {
  const times = []; // timestamps inside the current window, ascending
  let head = 0;     // index of the oldest timestamp still in the window
  return function allow(now) {
    while (head < times.length && times[head] <= now - windowMs) head++; // shrink
    if (times.length - head >= limit) return false;
    times.push(now);                                                     // expand
    return true;
  };
}

const allow = createLimiter(3, 1000);
const requests = [0, 100, 200, 300, 999, 1000, 1150, 1250];
console.log(requests.map((t) => t + ":" + (allow(t) ? "ok" : "429")).join(" "));`,
      expectedOutput: `0:ok 100:ok 200:ok 300:429 999:429 1000:ok 1150:ok 1250:ok`,
      explanation: "The window is defined by time instead of a count, but the mechanics are the same: new requests enter on the right, expired ones leave on the left, and each timestamp is added and removed once. A production version would also compact the array (or use a ring buffer from module 05) so `head` does not grow forever.",
    },
  ],

  visualization: {
    id: "dsa-sliding-window",
    caption: "Watch `right` expand the window one element at a time and `left` catch up only when the window becomes invalid. Notice that neither pointer ever moves backwards: that is why the total work is O(n) even though there is a loop inside a loop.",
  },

  internals: `### The amortized argument

In a variable window, the inner \`while\` can run many times for one \`right\`, but every iteration increments \`left\`, and \`left\` never exceeds \`right + 1\`. Summed over the whole run, the inner loop executes at most n times in total. Total work = n additions + at most n removals = O(n).

### Why negative numbers break windows

"Shortest subarray with sum ≥ S" can shrink from the left only if removing elements never increases the sum, which requires non-negative values. With negatives, a window that is too small may become valid after adding *more* elements on the left. Those problems are solved with prefix sums plus a hash map (subarray sum equals k) or a monotonic deque over prefix sums.

### Choosing the state representation

- **Array of 26 or 128 counts** for lowercase letters or ASCII: fastest, O(1) space, no hashing.
- **Map** for arbitrary values: O(distinct) space; delete keys whose count reaches 0 so \`map.size\` equals the distinct count.
- **Single integers** (sum, \`missing\`, number of zeros) whenever validity can be summarised by a counter. Keeping validity O(1) is the key to a truly linear window.

### Strings and slicing

Avoid \`s.slice(left, right + 1)\` inside the loop for anything but debugging: it copies the window and turns O(n) into O(n · k). Record \`bestStart\` and \`bestLen\` and slice once at the end.`,

  mistakes: [
    {
      title: "Using `if` instead of `while` to shrink",
      explanation: "One step left may not be enough to restore the invariant. Shrinking with `if` leaves invalid windows that get counted.",
      wrong: { language: "javascript", code: `if (distinct(state) > k) { remove(s[left]); left++; }` },
      right: { language: "javascript", code: `while (distinct(state) > k) { remove(s[left]); left++; }` },
    },
    {
      title: "Applying a window to sums with negative numbers",
      explanation: "Shrinking assumes removing elements moves the sum in a known direction. With negative numbers that is false; use prefix sums with a hash map instead.",
      wrong: { language: "javascript", code: `// counts subarrays with sum = k using a window: wrong for [1, -1, 1]` },
      right: { language: "javascript", code: `// use prefix sums + Map of counts (next lesson)` },
    },
    {
      title: "Letting `left` move backwards with a last-index map",
      explanation: "When jumping `left` to `lastSeen.get(ch) + 1`, the stored index may be older than the current window. Always take the max.",
      wrong: { language: "javascript", code: `if (lastSeen.has(ch)) left = lastSeen.get(ch) + 1;` },
      right: { language: "javascript", code: `if (lastSeen.has(ch)) left = Math.max(left, lastSeen.get(ch) + 1);` },
    },
    {
      title: "Not deleting zero counts from the Map",
      explanation: "If you use `map.size` as the distinct count, a key with count 0 still counts. Delete it when its count reaches zero.",
    },
  ],

  bestPractices: [
    "Confirm the problem is about contiguous ranges and that validity is monotonic before choosing a window.",
    "Write the invariant in a comment: what is true about `[left, right]` after the shrink loop.",
    "Keep the validity check O(1) by maintaining counters (`missing`, distinct count, sum) instead of scanning the window.",
    "For \"longest\" update the answer after shrinking; for \"shortest\" update inside the shrink loop.",
    "Use fixed-size count arrays for small alphabets and Maps for arbitrary values.",
  ],

  interview: [
    {
      question: "Why is a sliding window with a nested while loop still O(n)?",
      answer: "Both pointers only move forward and each moves at most n times. Every inner-loop iteration advances `left`, so the inner loop runs at most n times across the whole algorithm, not per outer iteration. Total pointer moves ≤ 2n, each doing O(1) state updates.",
      level: "intermediate",
    },
    {
      question: "How do you count subarrays with exactly K distinct integers?",
      answer: "Exactly-K is not monotonic, so compute atMost(K) − atMost(K − 1). atMost(K) uses a variable window that shrinks while distinct > K; for each `right`, every subarray ending at `right` and starting in `[left, right]` is valid, contributing `right - left + 1`. Both calls are O(n), so the whole solution is O(n) time and O(K) space.",
      level: "advanced",
    },
    {
      question: "Can a sliding window find the shortest subarray with sum ≥ S if the array contains negative numbers?",
      answer: "Not the plain version: shrinking assumes that removing an element never increases the sum, which fails with negatives. The standard solution uses prefix sums and a monotonic deque of candidate start indices with increasing prefix sums, giving O(n) (LeetCode 862).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "sw-min-subarray-len",
      title: "Minimum size subarray sum",
      difficulty: "easy",
      language: "javascript",
      prompt: `Given an array of **positive** integers \`nums\` and a positive integer \`target\`, write \`minSubArrayLen(target, nums)\` returning the minimal length of a contiguous subarray whose sum is **≥ target**, or 0 if none exists.

**Constraints**
- 1 ≤ nums.length ≤ 10⁵ (O(n²) is too slow)
- 1 ≤ nums[i] ≤ 10⁴, 1 ≤ target ≤ 10⁹

**Example:** \`minSubArrayLen(7, [2, 3, 1, 2, 4, 3])\` → \`2\` (subarray \`[4, 3]\`).`,
      requirements: ["Return 0 when no subarray reaches target", "O(n) time, O(1) space"],
      input: "minSubArrayLen(7, [2, 3, 1, 2, 4, 3])",
      expectedOutput: "2",
      starter: `function minSubArrayLen(target, nums) {
  return nums.length;
}
`,
      hints: [
        "This is a \"shortest valid window\" problem; the numbers are positive, so shrinking always lowers the sum.",
        "Add nums[right] to a running sum. While sum ≥ target, record right − left + 1, subtract nums[left] and advance left.",
        "Start the best length at Infinity and convert it to 0 at the end if it never changed.",
      ],
      tests: [
        { description: "example", call: "minSubArrayLen(7, [2, 3, 1, 2, 4, 3])", expected: 2 },
        { description: "single element suffices", call: "minSubArrayLen(4, [1, 4, 4])", expected: 1 },
        { description: "impossible", call: "minSubArrayLen(11, [1, 1, 1, 1, 1, 1, 1, 1])", expected: 0 },
        { description: "whole array needed", call: "minSubArrayLen(15, [1, 2, 3, 4, 5])", expected: 5, hidden: true },
        { description: "100k elements", call: "minSubArrayLen(50000, Array.from({ length: 100000 }, (_, i) => (i % 10) + 1))", expected: 9091, hidden: true },
      ],
      solution: `function minSubArrayLen(target, nums) {
  let left = 0, sum = 0, best = Infinity;
  for (let right = 0; right < nums.length; right++) {
    sum += nums[right];
    while (sum >= target) {
      best = Math.min(best, right - left + 1);
      sum -= nums[left++];
    }
  }
  return best === Infinity ? 0 : best;
}`,
      explanation: "Because all numbers are positive, a window that is valid stays valid when it grows and becomes smaller in sum when it shrinks, so the window technique applies. The answer is recorded inside the shrink loop, while the window is still valid. **Time:** O(n), each index enters and leaves once. **Space:** O(1).",
    },
    {
      kind: "code",
      id: "sw-character-replacement",
      title: "Longest repeating character replacement",
      difficulty: "medium",
      language: "javascript",
      prompt: `Given an uppercase string \`s\` and an integer \`k\`, you may replace at most \`k\` characters with any other uppercase letter. Write \`characterReplacement(s, k)\` that returns the length of the longest substring that can be made of **one repeated letter**.

**Constraints**
- 0 ≤ s.length ≤ 10⁵, only 'A'–'Z'
- 0 ≤ k ≤ s.length

**Examples:**
- \`characterReplacement("ABAB", 2)\` → \`4\`
- \`characterReplacement("AABABBA", 1)\` → \`4\` ("AABA" → "AAAA" or "ABBB" → "BBBB")`,
      requirements: ["O(n) time", "Use a 26-entry count array or Map as window state"],
      input: `characterReplacement("AABABBA", 1)`,
      expectedOutput: "4",
      starter: `function characterReplacement(s, k) {
  return Math.min(s.length, k);
}
`,
      hints: [
        "A window is valid when (window length − count of its most frequent letter) ≤ k: those other letters are the ones you replace.",
        "Track counts for the window and `maxFreq`, the highest count seen. Shrink from the left while the window is invalid.",
        "`maxFreq` never needs to decrease: the answer only improves when a window with a larger maxFreq appears, so a stale (too high) maxFreq never produces a wrong larger answer.",
      ],
      tests: [
        { description: "ABAB, k = 2", call: `characterReplacement("ABAB", 2)`, expected: 4 },
        { description: "AABABBA, k = 1", call: `characterReplacement("AABABBA", 1)`, expected: 4 },
        { description: "k = 0", call: `characterReplacement("ABBBCC", 0)`, expected: 3 },
        { description: "empty string", call: `characterReplacement("", 3)`, expected: 0, hidden: true },
        { description: "k covers everything", call: `characterReplacement("ABCDE", 5)`, expected: 5, hidden: true },
        { description: "long input", call: `characterReplacement("AB".repeat(50000), 100)`, expected: 201, hidden: true },
      ],
      solution: `function characterReplacement(s, k) {
  const count = new Array(26).fill(0);
  let left = 0, maxFreq = 0, best = 0;
  for (let right = 0; right < s.length; right++) {
    const r = s.charCodeAt(right) - 65;
    count[r]++;
    maxFreq = Math.max(maxFreq, count[r]);
    while (right - left + 1 - maxFreq > k) {
      count[s.charCodeAt(left) - 65]--;
      left++;
    }
    best = Math.max(best, right - left + 1);
  }
  return best;
}`,
      explanation: "The number of replacements a window needs is its length minus its most frequent letter's count. The window grows while that is ≤ k and shrinks otherwise. Keeping `maxFreq` monotonic is safe because only a higher maxFreq can produce a longer valid window. **Time:** O(n). **Space:** O(26) = O(1).",
    },
    {
      kind: "code",
      id: "sw-exactly-k-distinct",
      title: "Subarrays with exactly K distinct integers",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`subarraysWithKDistinct(nums, k)\` returning the number of **contiguous** subarrays that contain **exactly** \`k\` distinct integers.

**Constraints**
- 1 ≤ nums.length ≤ 2 · 10⁴ (O(n²) ≈ 4 · 10⁸ is too slow)
- 1 ≤ nums[i], k ≤ nums.length

**Example:** \`subarraysWithKDistinct([1, 2, 1, 2, 3], 2)\` → \`7\`: [1,2], [2,1], [1,2], [2,3], [1,2,1], [2,1,2], [1,2,1,2].`,
      requirements: ["O(n) time", "Use the atMost(k) − atMost(k − 1) technique"],
      input: "subarraysWithKDistinct([1, 2, 1, 2, 3], 2)",
      expectedOutput: "7",
      starter: `function subarraysWithKDistinct(nums, k) {
  // counts only subarrays of length k
  let total = 0;
  for (let i = 0; i + k <= nums.length; i++) {
    if (new Set(nums.slice(i, i + k)).size === k) total++;
  }
  return total;
}
`,
      hints: [
        "\"Exactly k\" is hard to maintain with a window, but \"at most k\" is easy: shrink while distinct > k.",
        "In atMost(k), after shrinking, every subarray ending at `right` and starting anywhere in `[left, right]` is valid: add `right - left + 1`.",
        "Return atMost(k) − atMost(k − 1). Track distinct values with a Map and delete keys whose count drops to 0.",
      ],
      tests: [
        { description: "example", call: "subarraysWithKDistinct([1, 2, 1, 2, 3], 2)", expected: 7 },
        { description: "k = 3", call: "subarraysWithKDistinct([1, 2, 1, 3, 4], 3)", expected: 3 },
        { description: "single value repeated, k = 1", call: "subarraysWithKDistinct([5, 5, 5], 1)", expected: 6 },
        { description: "k larger than distinct count", call: "subarraysWithKDistinct([1, 1, 2], 3)", expected: 0, hidden: true },
        { description: "20k elements", call: "subarraysWithKDistinct(Array.from({ length: 20000 }, (_, i) => (i % 3) + 1), 2)", expected: 19999, hidden: true },
      ],
      solution: `function subarraysWithKDistinct(nums, k) {
  function atMost(limit) {
    if (limit <= 0) return 0;
    const count = new Map();
    let left = 0, total = 0;
    for (let right = 0; right < nums.length; right++) {
      count.set(nums[right], (count.get(nums[right]) ?? 0) + 1);
      while (count.size > limit) {
        const v = nums[left++];
        const c = count.get(v) - 1;
        if (c === 0) count.delete(v);
        else count.set(v, c);
      }
      total += right - left + 1;
    }
    return total;
  }
  return atMost(k) - atMost(k - 1);
}`,
      explanation: "Subarrays with at most k distinct values form a monotonic family, so a window counts them in O(n): for each right end, all starts in [left, right] are valid. Those with exactly k are the ones with at most k minus those with at most k − 1. **Time:** O(n) (two linear passes). **Space:** O(k) for the Map. In the periodic hidden test, every length-2 subarray has 2 distinct values and every longer one has 3, giving n − 1.",
    },
  ],

  quiz: [
    {
      id: "sw-q1",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Which problem is a good fit for a sliding window?",
      options: [
        "Find two numbers anywhere in an array that sum to 10",
        "Longest contiguous run of days with total rainfall ≤ 50 mm (rainfall ≥ 0)",
        "Sort an array of dates",
        "Find the median of an unsorted array",
      ],
      answer: 1,
      optionNotes: ["Not contiguous: use a hash map or two pointers.", null, null, null],
      explanation: "It asks about a contiguous range, and with non-negative values the \"sum ≤ 50\" property is monotonic: a valid window shrunk stays valid.",
    },
    {
      id: "sw-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const a = [1, 3, 2, 6, 1];\nlet sum = a[0] + a[1], best = sum;\nfor (let r = 2; r < a.length; r++) {\n  sum += a[r] - a[r - 2];\n  best = Math.max(best, sum);\n}\nconsole.log(best);` },
      options: ["6", "7", "8", "9"],
      answer: 2,
      explanation: "Window sums of size 2: 4, 5, 8, 7. The maximum is 8 ([2, 6]).",
    },
    {
      id: "sw-q3",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A variable-size sliding window can always count subarrays whose sum equals k, even if the array contains negative numbers.",
      answer: false,
      explanation: "Negative numbers break monotonicity: shrinking may increase the sum. Use prefix sums with a hash map of counts.",
    },
    {
      id: "sw-q4",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "This \"longest substring without repeats\" returns 3 for \"abba\" instead of 2. Why?",
      code: { language: "javascript", code: `for (let r = 0; r < s.length; r++) {\n  if (last.has(s[r])) left = last.get(s[r]) + 1;\n  last.set(s[r], r);\n  best = Math.max(best, r - left + 1);\n}` },
      options: [
        "The map should store counts, not indices",
        "At the final 'a', left jumps back from 2 to 1 because the stored index 0 is outside the window",
        "best should be updated before setting last",
        "The loop should start at r = 1",
      ],
      answer: 1,
      explanation: "At r = 2 ('b') left becomes 2. At r = 3 ('a') the stored index is 0, so left becomes 1, moving backwards and producing \"bba\" of length 3. Use `left = Math.max(left, last.get(s[r]) + 1)`.",
    },
    {
      id: "sw-q5",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the identity: exactly(K) = atMost(K) − ____",
      accepted: ["atMost(K - 1)", "atMost(K-1)", "atmost(k-1)", "atMost(K − 1)"],
      explanation: "Windows with at most K − 1 distinct values are exactly those counted by atMost(K) that do not have exactly K.",
    },
  ],

  recap: [
    "Sliding windows solve contiguous-range problems in O(n) by updating window state incrementally.",
    "Fixed windows add one element and remove one per step; variable windows expand right and shrink left while invalid.",
    "The technique needs monotonic validity; negative numbers in sum problems break it (use prefix sums).",
    "\"Longest\" updates after shrinking; \"shortest\" updates inside the shrink loop.",
    "Keep validity O(1) with counters such as `missing` or the size of a count Map.",
    "Exactly K = atMost(K) − atMost(K − 1). Window maxima need the monotonic deque from module 05.",
  ],

  flashcards: [
    { id: "sw-fc1", kind: "concept", front: "Why is the shrink-while loop not O(n²)?", back: "`left` only moves forward and at most n times in total across the whole run." },
    { id: "sw-fc2", kind: "definition", front: "Window invariant", back: "The property guaranteed for [left, right] after shrinking, e.g. \"at most k distinct characters\"." },
    { id: "sw-fc3", kind: "interview", front: "Count subarrays with exactly K distinct", back: "atMost(K) − atMost(K − 1); each atMost adds right − left + 1 per step." },
    { id: "sw-fc4", kind: "mistake", front: "Window with a last-index map moves left backwards", back: "Use `left = Math.max(left, last.get(ch) + 1)`." },
    { id: "sw-fc5", kind: "syntax", front: "Fixed window update for size k", back: "`sum += a[r] - a[r - k]`" },
  ],

  references: [
    { label: "MDN: Map", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map" },
    { label: "MDN: String.prototype.charCodeAt()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/charCodeAt" },
    { label: "Cloudflare blog: How we built rate limiting capable of scaling to millions of domains", url: "https://blog.cloudflare.com/counting-things-a-lot-of-different-things/" },
  ],
};

export default lesson;
