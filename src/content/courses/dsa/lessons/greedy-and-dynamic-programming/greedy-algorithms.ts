import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "greedy-algorithms",
  title: "Greedy Algorithms",
  level: "advanced",
  minutes: 50,
  summary: "Build a solution by repeatedly taking the locally best choice, and learn to prove (or disprove) that this choice is safe with exchange arguments and counterexamples.",
  objectives: [
    "Describe the greedy-choice property and optimal substructure",
    "Solve interval scheduling, jump game and gas station problems greedily",
    "Prove a greedy algorithm correct with an exchange or \"stays ahead\" argument",
    "Recognise when greedy fails (e.g. coin change with arbitrary denominations) and switch to dynamic programming",
  ],
  keyConcepts: ["Greedy choice", "Optimal substructure", "Exchange argument", "Greedy stays ahead", "Interval scheduling", "Sort by end time", "Counterexample", "Reach / frontier tracking"],

  what: `A **greedy algorithm** builds a solution step by step, at each step committing to the option that looks best **right now** (cheapest, earliest-ending, farthest-reaching) and never revisiting that decision. There is no backtracking and no table of subproblems, so greedy algorithms are usually short and fast: often a sort followed by one linear pass, O(n log n).

Greedy only works when the problem has two properties:

- **Greedy-choice property**: some optimal solution begins with the greedy choice.
- **Optimal substructure**: after making that choice, the rest of the problem is a smaller instance of the same problem.

When either property fails, greedy returns a valid but non-optimal answer, and **dynamic programming** (next lessons) is usually the fix.`,

  why: `Greedy algorithms run in production everywhere: Dijkstra's algorithm and Prim's and Kruskal's MST algorithms (Module 11) are greedy; Huffman coding (used inside gzip and PNG's DEFLATE) greedily merges the two least frequent symbols; CPU and Kubernetes schedulers use greedy heuristics to place work; meeting-room booking, ad slot allocation and rate limiting use interval-scheduling logic.

In interviews, greedy problems are common because the code is short but the **reasoning** is the test: you must explain why the local choice is safe. Equally important is spotting when greedy is wrong, which is the usual entry point into dynamic programming.`,

  how: `A reliable process for greedy problems:

1. **Find a candidate rule.** Common ones: sort by end time, by start time, by ratio, by deadline; always extend the farthest reach; always take the largest/smallest available.
2. **Try to break it.** Hand-test small adversarial inputs (2–4 items). A single counterexample kills the rule.
3. **Prove it.** Two standard techniques:
   - **Exchange argument**: take any optimal solution that differs from greedy at the first decision, swap in the greedy choice, and show the result is no worse. Repeat, so greedy is optimal.
   - **Greedy stays ahead**: show that after every step, greedy's partial solution is at least as good as any other solution's partial solution (e.g. it has finished at least as many intervals, at an end time no later).
4. **Implement** with a sort (O(n log n)) or a heap if choices change dynamically, then one pass.`,

  subtopics: [
    {
      title: "Interval scheduling: sort by end time",
      body: `**Problem:** choose the maximum number of non-overlapping intervals. **Greedy rule:** sort by end time and take every interval that starts at or after the end of the last one taken.

**Why end time:** the interval that ends first leaves the most room for everything else (exchange argument: replacing the first interval of any optimal solution with the earliest-ending one cannot create an overlap). Sorting by start time or by length both have counterexamples: a long interval starting first blocks many short ones; a short interval can overlap two otherwise compatible ones.

The complement, "minimum intervals to remove so the rest do not overlap", is n minus the maximum kept.`,
      code: { language: "javascript", code: `intervals.sort((a, b) => a[1] - b[1]);\nlet kept = 0, end = -Infinity;\nfor (const [s, e] of intervals) {\n  if (s >= end) { kept++; end = e; }\n}` },
    },
    {
      title: "Reach and frontier problems",
      body: `Many array problems track a single **frontier**: the farthest index reachable so far. **Jump game**: scan left to right; if the current index is beyond the farthest reach, you are stuck; otherwise extend reach to \`max(reach, i + nums[i])\`. **Minimum jumps** is BFS in disguise: each "level" is the range reachable with k jumps, and the greedy step picks the farthest end of the next level. Both are O(n) with O(1) space.`,
    },
    {
      title: "When greedy fails: coin change",
      body: `For coin systems like {1, 5, 10, 25} ("canonical" systems), always taking the largest coin that fits gives the fewest coins. For arbitrary denominations it does not: with coins {1, 3, 4} and amount 6, greedy takes 4 + 1 + 1 (three coins) but 3 + 3 uses two. The greedy choice (take 4) is not part of any optimal solution, so the greedy-choice property fails.

The fix is dynamic programming: compute the best answer for every smaller amount and combine them (next lesson). The general lesson: **if you cannot prove the greedy choice is safe, search for a counterexample before coding.**`,
    },
    {
      title: "Greedy with a heap",
      body: `When the "best" choice changes as you go, keep candidates in a heap (Module 10). Examples: **Huffman coding** repeatedly merges the two least frequent nodes; **meeting rooms II** keeps a min-heap of end times to reuse the earliest-freed room; **task scheduling with deadlines** sorts by deadline and evicts the longest task from a max-heap when the schedule overruns. These run in O(n log n).`,
    },
  ],

  syntax: {
    body: "The general shape of most greedy solutions: sort by the key that makes the local choice safe, then make one pass that commits to decisions.",
    code: {
      language: "javascript",
      code: `function greedy(items) {
  const sorted = [...items].sort(byGreedyKey); // e.g. end time, ratio, deadline
  const chosen = [];
  for (const item of sorted) {
    if (isCompatible(item, chosen)) chosen.push(item); // never undone
  }
  return chosen;
}`,
    },
  },

  examples: [
    {
      id: "greedy-activity-selection",
      title: "Activity selection: most meetings in one room",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function maxMeetings(meetings) {
  const sorted = [...meetings].sort((a, b) => a.end - b.end);
  const chosen = [];
  let freeAt = -Infinity;
  for (const m of sorted) {
    if (m.start >= freeAt) {
      chosen.push(m.name);
      freeAt = m.end;
    }
  }
  return chosen;
}

const meetings = [
  { name: "standup", start: 9, end: 10 },
  { name: "all-hands", start: 9, end: 12 },
  { name: "design", start: 10, end: 11 },
  { name: "1:1", start: 11, end: 12 },
  { name: "lunch talk", start: 11.5, end: 13 },
  { name: "retro", start: 12, end: 13 },
];
console.log(maxMeetings(meetings));`,
      expectedOutput: "[ 'standup', 'design', '1:1', 'retro' ]",
      explanation: "Sorting by end time puts standup (ends 10) first. Every later meeting that starts at or after the room becomes free is taken. The long all-hands meeting would have blocked three others; that is exactly why sorting by start time is wrong.",
    },
    {
      id: "greedy-coin-counterexample",
      title: "Greedy coin change works for some coin systems only",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function greedyCoins(coins, amount) {
  const sorted = [...coins].sort((a, b) => b - a);
  const used = [];
  for (const c of sorted) {
    while (amount >= c) { amount -= c; used.push(c); }
  }
  return amount === 0 ? used : null;
}

console.log(greedyCoins([25, 10, 5, 1], 63)); // canonical: optimal
console.log(greedyCoins([1, 3, 4], 6));        // greedy: 3 coins
console.log("optimal for 6 with [1, 3, 4]: [ 3, 3 ]");
console.log(greedyCoins([5, 2], 6));           // greedy gets stuck`,
      expectedOutput: `[ 25, 25, 10, 1, 1, 1 ]
[ 4, 1, 1 ]
optimal for 6 with [1, 3, 4]: [ 3, 3 ]
null`,
      explanation: "US coins are a canonical system, so greedy is optimal. With {1, 3, 4} greedy commits to 4 and needs two more coins, while 3 + 3 needs two in total. With {5, 2}, greedy takes 5 and cannot make the remaining 1, even though 2 + 2 + 2 works. Both failures are why coin change is a dynamic-programming problem.",
    },
    {
      id: "greedy-jump-game",
      title: "Jump game: tracking the farthest reach",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function canReachEnd(nums) {
  let reach = 0;
  for (let i = 0; i < nums.length; i++) {
    if (i > reach) return false;         // this index is unreachable
    reach = Math.max(reach, i + nums[i]);
  }
  return true;
}

function minJumps(nums) {
  let jumps = 0, levelEnd = 0, farthest = 0;
  for (let i = 0; i < nums.length - 1; i++) {
    farthest = Math.max(farthest, i + nums[i]);
    if (i === levelEnd) {                // must jump to go further
      jumps++;
      levelEnd = farthest;
    }
  }
  return jumps;
}

console.log(canReachEnd([2, 3, 1, 1, 4]), canReachEnd([3, 2, 1, 0, 4]));
console.log(minJumps([2, 3, 1, 1, 4]), minJumps([1, 1, 1, 1]));`,
      expectedOutput: `true false
2 3`,
      explanation: "`canReachEnd` only needs the maximum reachable index: in the second array every path lands on the 0 at index 3. `minJumps` treats indices reachable with k jumps as BFS level k; when the scan reaches the end of a level, one more jump is needed and the next level ends at the farthest index seen. Both are O(n) time, O(1) space.",
    },
    {
      id: "greedy-meeting-rooms",
      title: "Real-world: minimum meeting rooms with a heap of end times",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Minimal binary min-heap of numbers
const heap = [];
const push = (x) => { heap.push(x); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p] <= heap[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l] < heap[m]) m = l; if (r < heap.length && heap[r] < heap[m]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };

function minRooms(bookings) {
  const sorted = [...bookings].sort((a, b) => a[0] - b[0]);
  let rooms = 0;
  for (const [start, end] of sorted) {
    if (heap.length && heap[0] <= start) pop(); // reuse the room freed earliest
    push(end);
    rooms = Math.max(rooms, heap.length);
  }
  return rooms;
}

console.log(minRooms([[9, 10], [9, 12], [10, 11], [11, 12], [11.5, 13], [12, 13]]));`,
      expectedOutput: "3",
      explanation: "Process bookings by start time. The heap holds the end times of rooms in use; if the earliest-ending room is free when the next booking starts, reuse it, otherwise open a new room. The heap's peak size is the answer: at 11:30 the all-hands, the 1:1 and the lunch talk overlap. Calendar systems and Kubernetes bin-packing heuristics use the same idea.",
    },
  ],

  internals: `### Why greedy is fast

Greedy algorithms make each decision once, in a fixed order, so the cost is usually the sort (O(n log n)) plus a linear pass, or O(n log n) with a heap. Dynamic programming explores all subproblem combinations, typically O(n²) or O(n · W). When a greedy proof exists, it is almost always the better algorithm.

### Matroids (the theory behind "greedy works")

A deep result connects greedy algorithms to **matroids**: set systems where any subset of a valid set is valid and smaller valid sets can always be extended from larger ones. On any weighted matroid, "sort by weight and add an element if the result stays valid" is optimal. Kruskal's MST is exactly this on the graphic matroid (valid = acyclic). You do not need matroid theory in interviews, but it explains why Kruskal works and why many other greedy rules do not.

### Stability of the sort

Greedy rules often tie (two intervals ending at the same time). \`Array.prototype.sort\` has been **stable** since ES2019, so ties keep their input order; if the answer depends on tie-breaking, encode the tie-breaker in the comparator explicitly.`,

  mistakes: [
    {
      title: "Sorting intervals by start time for maximum non-overlapping",
      explanation: "A long interval that starts first blocks many short ones. Sort by **end** time for interval scheduling; sort by start time for merging intervals or counting rooms.",
      wrong: { language: "javascript", code: `intervals.sort((a, b) => a[0] - b[0]); // start time: wrong for max count` },
      right: { language: "javascript", code: `intervals.sort((a, b) => a[1] - b[1]); // end time` },
    },
    {
      title: "Assuming greedy works without a proof or counterexample search",
      explanation: "Greedy code always produces *an* answer, and it often passes the sample tests. Before coding, try 2–4 element adversarial inputs (like coins {1, 3, 4} and amount 6). If you cannot argue the choice is safe, consider dynamic programming.",
    },
    {
      title: "Mutating the caller's array while sorting",
      explanation: "`sort` sorts in place. Sorting the input inside a helper surprises callers that rely on the original order. Sort a copy (`[...arr].sort(...)` or `arr.toSorted(...)`, available since ES2023).",
      wrong: { language: "javascript", code: `function plan(meetings) {\n  meetings.sort((a, b) => a.end - b.end);\n}` },
      right: { language: "javascript", code: `function plan(meetings) {\n  const sorted = meetings.toSorted((a, b) => a.end - b.end);\n}` },
    },
    {
      title: "Using subtraction comparators on huge values",
      explanation: "`(a, b) => a - b` is fine for normal numbers, but for BigInt mixtures or values near ±Number.MAX_VALUE subtraction can overflow to ±Infinity or throw. Compare explicitly: `a < b ? -1 : a > b ? 1 : 0`.",
    },
  ],

  bestPractices: [
    "State the greedy rule in one sentence before coding (\"always take the interval that ends first\").",
    "Hunt for a counterexample on tiny inputs; if none appears, sketch an exchange argument.",
    "Sort a copy of the input and encode tie-breaking in the comparator.",
    "Use a heap when the best candidate changes as items are added or removed.",
    "When greedy fails, keep the same state definition and move to dynamic programming.",
  ],

  interview: [
    {
      question: "How do you prove a greedy algorithm is correct?",
      answer: "Usually with an **exchange argument**: take an optimal solution that differs from the greedy one, swap the first differing choice for the greedy choice, and show the solution stays valid and no worse; repeating the swap transforms it into the greedy solution. Alternatively, **greedy stays ahead**: show by induction that after each step greedy's partial solution is at least as good as any other. And always try small counterexamples first.",
      level: "advanced",
    },
    {
      question: "Why is coin change solved with dynamic programming instead of greedy?",
      answer: "For arbitrary denominations, the largest coin is not always part of an optimal solution (coins {1, 3, 4}, amount 6: greedy gives 4+1+1, optimal is 3+3), so the greedy-choice property fails. DP computes the optimal count for every amount from 0 up to the target, which is O(amount · coins).",
      level: "intermediate",
    },
    {
      question: "Greedy vs dynamic programming: how do you decide?",
      answer: "Both need optimal substructure. Greedy additionally needs a provably safe local choice, so only one subproblem remains after each decision. If several choices must be compared (take or skip, which split point), and their results combine, you need DP. A practical test: if a tiny counterexample defeats every simple greedy rule you try, go to DP.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "greedy-can-jump",
      title: "Jump game",
      difficulty: "easy",
      language: "javascript",
      prompt: `You start at index 0 of \`nums\`. Each element is the **maximum** jump length from that position. Return \`true\` if you can reach the last index.

**Constraints**
- 1 ≤ nums.length ≤ 10⁵, 0 ≤ nums[i] ≤ 10⁵

**Example:** \`canJump([2, 3, 1, 1, 4])\` → \`true\`; \`canJump([3, 2, 1, 0, 4])\` → \`false\``,
      requirements: ["O(n) time and O(1) extra space", "A single-element array is always reachable"],
      input: "canJump([3, 2, 1, 0, 4])",
      expectedOutput: "false",
      starter: `function canJump(nums) {
  // only looks at the first jump
  return nums[0] >= nums.length - 1;
}
`,
      hints: [
        "You do not need to know which path you take, only how far you could possibly get.",
        "Track `reach`, the farthest index reachable so far. If the current index is greater than `reach`, you are stuck.",
        "Update `reach = max(reach, i + nums[i])` at every reachable index; return true once reach ≥ last index.",
      ],
      tests: [
        { description: "reachable", call: "canJump([2, 3, 1, 1, 4])", expected: true },
        { description: "stuck on a zero", call: "canJump([3, 2, 1, 0, 4])", expected: false },
        { description: "single element", call: "canJump([0])", expected: true },
        { description: "zero at the start", call: "canJump([0, 1])", expected: false, hidden: true },
        { description: "100000 ones", call: "canJump(new Array(100000).fill(1))", expected: true, hidden: true },
      ],
      solution: `function canJump(nums) {
  let reach = 0;
  for (let i = 0; i < nums.length; i++) {
    if (i > reach) return false;
    reach = Math.max(reach, i + nums[i]);
    if (reach >= nums.length - 1) return true;
  }
  return true;
}`,
      explanation: "Every index up to `reach` is reachable (you can always jump shorter than the maximum), so the set of reachable indices is a prefix described by one number. Greedily extending it is optimal because a larger reach never hurts. **Time:** O(n). **Space:** O(1).",
    },
    {
      kind: "code",
      id: "greedy-erase-overlap",
      title: "Non-overlapping intervals",
      difficulty: "medium",
      language: "javascript",
      prompt: `Given \`intervals[i] = [start, end]\`, return the **minimum number of intervals to remove** so that the rest do not overlap. Intervals that only touch (\`[1, 2]\` and \`[2, 3]\`) do not overlap.

**Constraints**
- 1 ≤ intervals.length ≤ 10⁵, -5 · 10⁴ ≤ start < end ≤ 5 · 10⁴
- Do not mutate the input.

**Example:** \`eraseOverlapIntervals([[1, 2], [2, 3], [3, 4], [1, 3]])\` → \`1\``,
      requirements: ["O(n log n) time", "Touching intervals are compatible", "Do not mutate the input array"],
      input: "eraseOverlapIntervals([[1, 2], [2, 3], [3, 4], [1, 3]])",
      expectedOutput: "1",
      starter: `function eraseOverlapIntervals(intervals) {
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  let removed = 0, end = -Infinity;
  for (const [s, e] of sorted) {
    if (s >= end) end = e;
    else removed++;          // keeps the earlier-starting interval, even if it is longer
  }
  return removed;
}
`,
      hints: [
        "Removing the fewest is the same as keeping the most non-overlapping intervals.",
        "Which interval should you keep first so that the most room is left for the others?",
        "Sort a copy by end time; keep an interval when its start ≥ the end of the last kept one. Answer = n − kept.",
      ],
      tests: [
        { description: "example", call: "eraseOverlapIntervals([[1, 2], [2, 3], [3, 4], [1, 3]])", expected: 1 },
        { description: "all identical", call: "eraseOverlapIntervals([[1, 2], [1, 2], [1, 2]])", expected: 2 },
        { description: "touching intervals are fine", call: "eraseOverlapIntervals([[1, 2], [2, 3]])", expected: 0 },
        { description: "one long interval covers many short ones", call: "eraseOverlapIntervals([[1, 100], [2, 3], [4, 5], [6, 7]])", expected: 1, hidden: true },
        { description: "input not mutated", call: "(() => { const a = [[3, 4], [1, 2]]; eraseOverlapIntervals(a); return a; })()", expected: [[3, 4], [1, 2]], hidden: true },
      ],
      solution: `function eraseOverlapIntervals(intervals) {
  const sorted = [...intervals].sort((a, b) => a[1] - b[1]);
  let kept = 0, end = -Infinity;
  for (const [s, e] of sorted) {
    if (s >= end) {
      kept++;
      end = e;
    }
  }
  return intervals.length - kept;
}`,
      explanation: "Keeping the interval that ends first is safe by an exchange argument: in any optimal set, the first interval can be replaced by the earliest-ending one without creating an overlap. The starter sorts by start time and keeps [1, 100], which forces three removals in the hidden test instead of one. **Time:** O(n log n). **Space:** O(n) for the sorted copy.",
    },
    {
      kind: "code",
      id: "greedy-gas-station",
      title: "Gas station circuit",
      difficulty: "hard",
      language: "javascript",
      prompt: `There are \`n\` gas stations on a circular route. Station \`i\` gives \`gas[i]\` fuel and driving from station \`i\` to \`i + 1\` costs \`cost[i]\`. You start with an empty tank at some station. Return the index of the starting station from which you can complete the circuit once clockwise, or \`-1\` if impossible. If a solution exists it is unique.

**Constraints**
- 1 ≤ n ≤ 10⁵, 0 ≤ gas[i], cost[i] ≤ 10⁴

**Example:** \`canCompleteCircuit([1, 2, 3, 4, 5], [3, 4, 5, 1, 2])\` → \`3\``,
      requirements: ["O(n) time (an O(n²) simulation from every start is too slow)", "O(1) extra space"],
      input: "canCompleteCircuit([1, 2, 3, 4, 5], [3, 4, 5, 1, 2])",
      expectedOutput: "3",
      starter: `function canCompleteCircuit(gas, cost) {
  // picks the station with the most gas: not always a valid start
  let best = 0;
  for (let i = 1; i < gas.length; i++) if (gas[i] > gas[best]) best = i;
  return best;
}
`,
      hints: [
        "If total gas < total cost, no start works. Otherwise some start does.",
        "Simulate from a candidate start. If the tank goes negative when arriving at station j, can any station between the start and j be a valid start?",
        "No: each of them would arrive at j with even less fuel. So restart the candidate at j + 1 and reset the tank; one pass suffices.",
      ],
      tests: [
        { description: "example", call: "canCompleteCircuit([1, 2, 3, 4, 5], [3, 4, 5, 1, 2])", expected: 3 },
        { description: "impossible", call: "canCompleteCircuit([2, 3, 4], [3, 4, 3])", expected: -1 },
        { description: "single station", call: "canCompleteCircuit([5], [4])", expected: 0 },
        { description: "most gas is not the answer", call: "canCompleteCircuit([5, 1, 2, 3, 4], [4, 4, 1, 5, 1])", expected: 4, hidden: true },
        { description: "100000 stations", call: "(() => { const n = 100000; const g = new Array(n).fill(1), c = new Array(n).fill(1); c[0] = 2; g[n - 1] = 2; return canCompleteCircuit(g, c); })()", expected: 1, hidden: true },
      ],
      solution: `function canCompleteCircuit(gas, cost) {
  let total = 0, tank = 0, start = 0;
  for (let i = 0; i < gas.length; i++) {
    const diff = gas[i] - cost[i];
    total += diff;
    tank += diff;
    if (tank < 0) {
      start = i + 1;
      tank = 0;
    }
  }
  return total >= 0 ? start : -1;
}`,
      explanation: "If the tank runs dry on the way from `start` to j, every station in between also fails (it would arrive at j with no more fuel than the start did), so the next candidate is j + 1. If the total surplus is non-negative, the last candidate can cover the deficit of the prefix it skipped, so it completes the circuit. **Time:** O(n). **Space:** O(1).",
    },
  ],

  quiz: [
    {
      id: "greedy-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "To select the maximum number of non-overlapping intervals greedily, sort by…",
      options: ["Start time", "End time", "Length", "Number of overlaps"],
      answer: 1,
      optionNotes: ["A long early interval can block many others.", null, "A short interval can overlap two compatible ones.", "Greedy by fewest overlaps has known counterexamples."],
      explanation: "The earliest-ending interval leaves the most room for the rest (exchange argument).",
    },
    {
      id: "greedy-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Greedy coin change (always take the largest coin that fits) with coins [1, 3, 4] and amount 6 uses how many coins?",
      options: ["2", "3", "4", "6"],
      answer: 1,
      explanation: "Greedy takes 4, then 1, then 1: three coins. The optimum is 3 + 3 = two coins, which shows greedy is not optimal here.",
    },
    {
      id: "greedy-q3",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Kruskal's and Dijkstra's algorithms are examples of greedy algorithms.",
      answer: true,
      explanation: "Kruskal always adds the cheapest safe edge; Dijkstra always finalises the closest unfinished vertex. Both have proofs that the local choice is safe.",
    },
    {
      id: "greedy-q4",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This jump-game solution returns `true` for `[0, 1]`. Why?",
      code: { language: "javascript", code: `function canJump(nums) {\n  let reach = 0;\n  for (let i = 0; i < nums.length; i++) {\n    reach = Math.max(reach, i + nums[i]);\n  }\n  return reach >= nums.length - 1;\n}` },
      options: [
        "It never checks whether index i is reachable before using nums[i]",
        "reach should start at 1",
        "The loop should run backwards",
        "Math.max should be Math.min",
      ],
      answer: 0,
      explanation: "Index 1 is unreachable, but the loop still uses its value to extend `reach`. Add `if (i > reach) return false;` at the top of the loop.",
    },
    {
      id: "greedy-q5",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which problems have a correct greedy solution? (Select all that apply)",
      options: [
        "Minimum number of meeting rooms for a set of bookings",
        "0/1 knapsack (maximise value under a weight limit, items indivisible)",
        "Fractional knapsack (items can be split)",
        "Huffman coding",
      ],
      answers: [0, 2, 3],
      optionNotes: [null, "Taking the best value/weight ratio first can leave capacity unused; this needs DP.", null, null],
      explanation: "Rooms (sort by start + heap of end times), fractional knapsack (best ratio first) and Huffman (merge two least frequent) are greedy; 0/1 knapsack is the classic DP counterpart.",
    },
  ],

  recap: [
    "Greedy commits to the locally best choice and never revisits it; it needs the greedy-choice property and optimal substructure.",
    "Prove correctness with an exchange argument or a \"stays ahead\" induction; disprove it with a small counterexample.",
    "Interval scheduling: sort by end time. Merging and room counting: sort by start time.",
    "Reach/frontier problems (jump game, gas station) are greedy one-pass O(n) algorithms.",
    "When greedy fails (coin change, 0/1 knapsack), use dynamic programming.",
  ],

  flashcards: [
    { id: "greedy-fc1", kind: "definition", front: "Greedy-choice property", back: "Some optimal solution starts with the locally best choice, so committing to it never loses optimality." },
    { id: "greedy-fc2", kind: "concept", front: "Exchange argument", back: "Swap the first non-greedy choice in an optimal solution for the greedy one and show the result is no worse; repeat." },
    { id: "greedy-fc3", kind: "interview", front: "Counterexample to greedy coin change", back: "Coins {1, 3, 4}, amount 6: greedy 4+1+1 (3 coins), optimal 3+3 (2 coins)." },
    { id: "greedy-fc4", kind: "syntax", front: "Max non-overlapping intervals (core loop)", back: "Sort by end; `if (s >= end) { kept++; end = e; }`" },
  ],

  references: [
    { label: "Introduction to Algorithms (CLRS), Chapter 15: Greedy Algorithms", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
    { label: "MDN: Array.prototype.sort (stability)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort" },
    { label: "MDN: Array.prototype.toSorted", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted" },
  ],
};

export default lesson;
