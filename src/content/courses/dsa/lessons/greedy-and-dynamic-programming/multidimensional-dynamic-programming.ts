import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "multidimensional-dynamic-programming",
  title: "2D Dynamic Programming: Grids, Strings and Knapsack",
  level: "expert",
  minutes: 65,
  summary: "Extend DP to states with two indices: paths in grids, comparisons of two strings (LCS, edit distance) and capacity-constrained choices (0/1 knapsack), with rolling-array space optimisation.",
  objectives: [
    "Define two-index DP states for grids, pairs of strings and item/capacity problems",
    "Fill 2D tables in a valid order and read answers and reconstructions from them",
    "Solve unique paths, longest common subsequence, edit distance and 0/1 knapsack",
    "Reduce O(n · m) memory to O(m) with rolling rows, iterating in the correct direction",
  ],
  keyConcepts: ["2D state", "Grid DP", "Longest common subsequence", "Edit distance (Levenshtein)", "0/1 knapsack", "Unbounded knapsack", "Rolling array", "Iteration direction", "Table reconstruction"],

  what: `Many DP problems need **two numbers** to describe a subproblem:

- **Grids**: \`dp[r][c]\` = answer for reaching cell (r, c).
- **Two sequences**: \`dp[i][j]\` = answer for the first i characters of string a and the first j of string b (LCS, edit distance, regex and wildcard matching).
- **Items and capacity**: \`dp[i][w]\` = best value using the first i items with capacity w (knapsack, subset sum, partition).
- **Intervals**: \`dp[i][j]\` = answer for the subarray or substring i … j (palindromes, burst balloons, matrix-chain order).

The recipe is the same as in 1D: state, recurrence from the last decision, base cases (usually the first row and column), fill order, answer location. Tables are O(n · m) in time and space, and space can usually be cut to one or two rows.`,

  why: `Two-index DP is behind tools you use daily. \`git diff\` and \`diff\` compute a longest-common-subsequence-style alignment (Myers' algorithm) to show the fewest changed lines; spell checkers and fuzzy search ("did you mean…?") rank candidates by edit distance; DNA and protein alignment (Needleman-Wunsch, Smith-Waterman) are weighted edit distances; resource allocation, budget planning and cargo loading are knapsack problems; and grid DP appears in robot path planning and image seam carving (content-aware resizing).

In interviews, LCS, edit distance, unique paths and knapsack/partition are the most common "medium-hard" DP problems.`,

  how: `### Grid paths

To reach (r, c) moving only right or down, the last move came from (r − 1, c) or (r, c − 1): \`dp[r][c] = dp[r − 1][c] + dp[r][c − 1]\` for counting, or \`grid[r][c] + min(...)\` for cheapest path. Fill row by row.

### Two strings

Compare the **last characters** of the two prefixes:

- **LCS**: if \`a[i − 1] === b[j − 1]\`, \`dp[i][j] = dp[i − 1][j − 1] + 1\`; otherwise \`max(dp[i − 1][j], dp[i][j − 1])\`.
- **Edit distance** (insert, delete, replace, each cost 1): equal last characters cost nothing (\`dp[i − 1][j − 1]\`); otherwise \`1 + min(delete dp[i − 1][j], insert dp[i][j − 1], replace dp[i − 1][j − 1])\`. Base cases: \`dp[i][0] = i\`, \`dp[0][j] = j\`.

### 0/1 knapsack

For item i with weight w and value v: skip it (\`dp[i − 1][cap]\`) or take it once (\`dp[i − 1][cap − w] + v\`). With a single row, iterate capacity **downwards** so each item is used at most once; iterating **upwards** lets an item be reused, which is the **unbounded** knapsack.`,

  subtopics: [
    {
      title: "Grid DP and obstacles",
      body: `Unique paths in an r × c grid without obstacles equals the binomial coefficient C(r + c − 2, r − 1), but the DP generalises: an obstacle cell simply has 0 ways, and the first row/column stop being all 1s after an obstacle. A single row array works because \`dp[c]\` (from the previous row, "above") and \`dp[c − 1]\` (already updated, "left") are exactly the two dependencies: \`dp[c] += dp[c − 1]\`.`,
      code: { language: "javascript", code: `const dp = new Array(cols).fill(0);\ndp[0] = 1;\nfor (let r = 0; r < rows; r++) {\n  for (let c = 0; c < cols; c++) {\n    if (grid[r][c] === 1) dp[c] = 0;        // obstacle\n    else if (c > 0) dp[c] += dp[c - 1];     // above + left\n  }\n}` },
    },
    {
      title: "Longest common subsequence and diffs",
      body: `LCS finds the longest sequence of characters (or lines) appearing in both inputs in order. Lines in the LCS are "unchanged"; the rest of a are deletions and the rest of b are insertions, which is what a diff shows. Reconstruct by walking from \`dp[n][m]\` back: on a match go diagonally and emit the character; otherwise move towards the larger neighbour. Real diff tools use Myers' O((n + m) · D) algorithm, where D is the number of differences, because it is much faster when files are similar.`,
    },
    {
      title: "Edit distance",
      body: `Levenshtein distance counts the minimum single-character insertions, deletions and substitutions to turn a into b. The table's first row and column encode "turn a prefix into the empty string" (all deletions) and vice versa (all insertions). Variants change the costs (weighted alignment), add transposition (Damerau-Levenshtein, catches "teh" → "the" as 1 edit), or restrict to a diagonal band when only distances ≤ k matter, giving O(n · k) for fuzzy search.`,
    },
    {
      title: "Knapsack family and iteration direction",
      body: `| Problem | Item use | 1D loop over capacity |
|---|---|---|
| 0/1 knapsack, subset sum, partition equal subset | at most once | **downwards** (high → low) |
| Unbounded knapsack, coin change | unlimited | **upwards** (low → high) |

With a single row, \`dp[cap − w]\` must still hold the value **without** item i for 0/1 knapsack; iterating downwards guarantees that because smaller capacities are updated later. Knapsack is O(n · W), which is **pseudo-polynomial**: polynomial in the numeric value W, not in the number of bits needed to write it. That is why knapsack is NP-hard yet solvable for small capacities.`,
    },
  ],

  syntax: {
    body: "A 2D table with an extra row and column for the empty prefix, which makes base cases uniform.",
    code: {
      language: "javascript",
      code: `const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
// dp[i][0] and dp[0][j]: answers for an empty prefix
for (let i = 1; i <= n; i++) {
  for (let j = 1; j <= m; j++) {
    dp[i][j] = a[i - 1] === b[j - 1]
      ? dp[i - 1][j - 1] + 1
      : Math.max(dp[i - 1][j], dp[i][j - 1]);
  }
}
return dp[n][m];`,
    },
  },

  examples: [
    {
      id: "dp2-min-path-sum",
      title: "Cheapest path through a grid",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function minPathSum(grid) {
  const rows = grid.length, cols = grid[0].length;
  const dp = grid.map((row) => [...row]); // copy: do not mutate the input
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === 0 && c === 0) continue;
      const up = r > 0 ? dp[r - 1][c] : Infinity;
      const left = c > 0 ? dp[r][c - 1] : Infinity;
      dp[r][c] += Math.min(up, left);
    }
  }
  return dp[rows - 1][cols - 1];
}

console.log(minPathSum([[1, 3, 1], [1, 5, 1], [4, 2, 1]]));
console.log(minPathSum([[1, 2, 3], [4, 5, 6]]));`,
      expectedOutput: `7
12`,
      explanation: "Each cell's cost is its own value plus the cheaper of the two cells it can be entered from. For the first grid the best route is 1 → 3 → 1 → 1 → 1 = 7. Cells on the top row and left column have only one predecessor, handled by treating the missing one as Infinity.",
    },
    {
      id: "dp2-lcs-diff",
      title: "LCS with reconstruction: a tiny line diff",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function diff(a, b) {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);

  const out = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) { out.push("  " + a[i - 1]); i--; j--; }
    else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) { out.push("+ " + b[j - 1]); j--; }
    else { out.push("- " + a[i - 1]); i--; }
  }
  return out.reverse();
}

const before = ["import a", "const x = 1", "log(x)", "export x"];
const after = ["import a", "const x = 2", "log(x)", "export x", "done()"];
for (const line of diff(before, after)) console.log(line);`,
      expectedOutput: `  import a
- const x = 1
+ const x = 2
  log(x)
  export x
+ done()`,
      explanation: "The DP table gives the length of the longest common subsequence of lines (3 here). Walking back from the bottom-right corner turns it into a diff: diagonal moves on equal lines are unchanged lines, moves left are insertions, moves up are deletions. This is the conceptual core of `git diff`.",
    },
    {
      id: "dp2-edit-distance",
      title: "Edit distance for \"did you mean…?\"",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function editDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j); // row for i = 0
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = a[i - 1] === b[j - 1]
        ? prev[j - 1]
        : 1 + Math.min(prev[j], cur[j - 1], prev[j - 1]); // delete, insert, replace
    }
    prev = cur;
  }
  return prev[b.length];
}

const commands = ["install", "uninstall", "init", "info", "publish"];
function suggest(typo) {
  return commands
    .map((c) => [c, editDistance(typo, c)])
    .filter(([, d]) => d <= 2)
    .sort((x, y) => x[1] - y[1])
    .map(([c, d]) => c + " (" + d + ")");
}

console.log(editDistance("kitten", "sitting"));
console.log(suggest("instal"));
console.log(suggest("pubilsh"));`,
      expectedOutput: `3
[ 'install (1)' ]
[ 'publish (2)' ]`,
      explanation: "Two rolling rows reduce memory from O(n · m) to O(m). kitten → sitting needs 3 edits (k→s, e→i, insert g). CLIs such as npm and git suggest the closest known command this way when you mistype one; \"pubilsh\" needs 2 substitutions because plain Levenshtein has no transposition operation.",
    },
    {
      id: "dp2-knapsack",
      title: "Real-world: choosing features within a sprint budget (0/1 knapsack)",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function knapsack(items, capacity) {
  const dp = new Array(capacity + 1).fill(0);
  const take = items.map(() => new Array(capacity + 1).fill(false));
  items.forEach(({ cost, value }, i) => {
    for (let cap = capacity; cap >= cost; cap--) {     // downwards: each item once
      if (dp[cap - cost] + value > dp[cap]) {
        dp[cap] = dp[cap - cost] + value;
        take[i][cap] = true;
      }
    }
  });
  const chosen = [];
  for (let i = items.length - 1, cap = capacity; i >= 0; i--) {
    if (take[i][cap]) { chosen.push(items[i].name); cap -= items[i].cost; }
  }
  return { value: dp[capacity], chosen: chosen.reverse() };
}

const features = [
  { name: "search", cost: 5, value: 10 },
  { name: "dark mode", cost: 2, value: 3 },
  { name: "export", cost: 4, value: 7 },
  { name: "sso", cost: 6, value: 12 },
  { name: "audit log", cost: 3, value: 5 },
];
console.log(knapsack(features, 10));`,
      expectedOutput: "{ value: 19, chosen: [ 'export', 'sso' ] }",
      explanation: "With 10 points of capacity, the best plan is export + sso (cost 10, value 19). Greedy rules are not safe here in general: with capacity 10 and items (cost 6, value 7), (5, 5), (5, 5), taking the best value-per-point item first yields 7, while the two cheaper items give 10. The `take` table records each improving decision so the chosen set can be reconstructed by walking the items backwards.",
    },
  ],

  internals: `### Memory and cache behaviour

A table of \`n × m\` numbers stored as an array of arrays allocates n separate arrays. For large tables, one flat \`Float64Array\` or \`Int32Array\` of size \`(n + 1) * (m + 1)\` indexed by \`i * (m + 1) + j\` is faster (contiguous memory, no per-row headers) and avoids holey arrays. Rolling rows reduce memory further: two rows (or one row with careful ordering) for LCS, edit distance, grids and knapsack.

### Rolling arrays and reconstruction

Keeping only the last row loses the information needed to reconstruct the solution. Either keep a separate (often bit-packed) decision table, as in the knapsack example, or use **Hirschberg's algorithm**, which recovers an LCS or alignment in O(n · m) time and O(min(n, m)) space by divide and conquer.

### Pseudo-polynomial complexity

Knapsack's O(n · W) depends on the **value** of W. Doubling the number of bits in W squares the work, which is why knapsack is NP-complete in general but easy for budgets of a few thousand units. When W is huge but n is small (≤ 40), "meet in the middle" (enumerate both halves' subsets, 2^(n/2) each) is the alternative.

### Iteration order is part of the algorithm

In a 2D table any order that computes dependencies first is valid (row-major for grids and strings, increasing length for interval DP). In a 1D compressed table the order changes the meaning: downwards = 0/1, upwards = unbounded.`,

  mistakes: [
    {
      title: "Iterating capacity upwards in 0/1 knapsack",
      explanation: "With one row, an upward loop reads `dp[cap - w]` that already includes item i, so the item can be taken repeatedly. For 0/1 problems iterate from high to low capacity.",
      wrong: { language: "javascript", code: `for (let cap = w; cap <= capacity; cap++)\n  dp[cap] = Math.max(dp[cap], dp[cap - w] + v); // unbounded!` },
      right: { language: "javascript", code: `for (let cap = capacity; cap >= w; cap--)\n  dp[cap] = Math.max(dp[cap], dp[cap - w] + v);` },
    },
    {
      title: "Off-by-one between table indices and string indices",
      explanation: "With an extra row/column for the empty prefix, `dp[i][j]` refers to `a[i - 1]` and `b[j - 1]`. Mixing the two conventions compares the wrong characters.",
      wrong: { language: "javascript", code: `if (a[i] === b[j]) dp[i][j] = dp[i - 1][j - 1] + 1;` },
      right: { language: "javascript", code: `if (a[i - 1] === b[j - 1]) dp[i][j] = dp[i - 1][j - 1] + 1;` },
    },
    {
      title: "Creating rows with Array(n).fill([])",
      explanation: "`fill` puts the **same** array object in every slot, so writing one row writes all of them. Create a new array per row.",
      wrong: { language: "javascript", code: `const dp = new Array(n + 1).fill(new Array(m + 1).fill(0));` },
      right: { language: "javascript", code: `const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));` },
    },
    {
      title: "Confusing subsequence with substring",
      explanation: "A subsequence may skip characters (LCS); a substring must be contiguous (longest common substring resets to 0 on a mismatch instead of taking the max of neighbours). Read the problem statement carefully.",
    },
  ],

  bestPractices: [
    "Add an extra row and column for empty prefixes so base cases are uniform.",
    "Define `dp[i][j]` in words, including whether i and j are lengths or indices.",
    "Copy inputs before writing into them; grid DP often tempts in-place updates.",
    "Compress to one or two rows once the 2D version is correct, and check the iteration direction.",
    "Keep a decision table (or re-derive moves) when the actual path, alignment or item set is needed.",
    "Mention pseudo-polynomial complexity when discussing knapsack-style solutions.",
  ],

  interview: [
    {
      question: "Explain the edit distance recurrence.",
      answer: "`dp[i][j]` is the minimum edits to turn the first i characters of a into the first j characters of b. If the last characters match, `dp[i][j] = dp[i-1][j-1]`. Otherwise one of three operations was last: delete a's last char (`dp[i-1][j]`), insert b's last char (`dp[i][j-1]`) or replace (`dp[i-1][j-1]`), each +1. Base cases: `dp[i][0] = i`, `dp[0][j] = j`. O(n · m) time, O(min(n, m)) space with two rows.",
      level: "intermediate",
    },
    {
      question: "Why does 0/1 knapsack with a 1D array iterate capacities from high to low?",
      answer: "When processing item i, `dp[cap - w]` must still be the best value **without** item i. Iterating downwards updates larger capacities first, so the smaller entries read later are still from the previous item. Iterating upwards would read an entry already updated with item i, allowing it to be used again: that is the unbounded knapsack.",
      level: "advanced",
    },
    {
      question: "Can you partition an array into two subsets with equal sum?",
      answer: "If the total is odd, no. Otherwise it is subset sum with target total / 2: a boolean DP `can[s]` over sums, initialised `can[0] = true`, and for each number iterate s from target down to the number setting `can[s] ||= can[s - num]`. O(n · target) time, O(target) space. A `BigInt` bitset (`bits |= bits << num`) is a fast alternative.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "dp2-unique-paths-obstacles",
      title: "Unique paths with obstacles",
      difficulty: "medium",
      language: "javascript",
      prompt: `A robot starts at the top-left of a grid and can only move **right** or **down**. Cells with \`1\` are obstacles. Return the number of distinct paths to the bottom-right cell.

**Constraints**
- 1 ≤ rows, cols ≤ 100; the answer fits in a double (≤ 2 · 10⁹ in tests)

**Example:** \`uniquePathsWithObstacles([[0,0,0],[0,1,0],[0,0,0]])\` → \`2\``,
      requirements: ["O(rows · cols) time", "O(cols) extra space", "Start or end on an obstacle gives 0"],
      input: "uniquePathsWithObstacles([[0,0,0],[0,1,0],[0,0,0]])",
      expectedOutput: "2",
      starter: `function uniquePathsWithObstacles(grid) {
  // ignores obstacles: C(r + c - 2, r - 1)
  const r = grid.length, c = grid[0].length;
  let result = 1;
  for (let i = 1; i < r; i++) result = (result * (c - 1 + i)) / i;
  return Math.round(result);
}
`,
      hints: [
        "Paths into (r, c) = paths into the cell above + paths into the cell to the left; an obstacle has 0 paths.",
        "Use one row: `dp[c]` still holds the value from the row above when you reach it, and `dp[c - 1]` was just updated for this row.",
        "Initialise `dp[0] = grid[0][0] === 1 ? 0 : 1` and set `dp[c] = 0` on obstacles.",
      ],
      tests: [
        { description: "example", call: "uniquePathsWithObstacles([[0,0,0],[0,1,0],[0,0,0]])", expected: 2 },
        { description: "blocked start", call: "uniquePathsWithObstacles([[1,0],[0,0]])", expected: 0 },
        { description: "single row with an obstacle", call: "uniquePathsWithObstacles([[0,1,0]])", expected: 0 },
        { description: "no obstacles 3 × 7", call: "uniquePathsWithObstacles(Array.from({ length: 3 }, () => new Array(7).fill(0)))", expected: 28, hidden: true },
        { description: "wall with one gap", call: "uniquePathsWithObstacles([[0,0,0,0],[1,1,0,1],[0,0,0,0]])", expected: 1, hidden: true },
      ],
      solution: `function uniquePathsWithObstacles(grid) {
  const cols = grid[0].length;
  const dp = new Array(cols).fill(0);
  dp[0] = grid[0][0] === 1 ? 0 : 1;
  for (const row of grid) {
    for (let c = 0; c < cols; c++) {
      if (row[c] === 1) dp[c] = 0;
      else if (c > 0) dp[c] += dp[c - 1];
    }
  }
  return dp[cols - 1];
}`,
      explanation: "Every path into a cell arrives from above or from the left, so the counts add; obstacles contribute nothing. One row suffices because before the update `dp[c]` is the value from the row above. **Time:** O(rows · cols). **Space:** O(cols).",
    },
    {
      kind: "code",
      id: "dp2-lcs",
      title: "Longest common subsequence",
      difficulty: "medium",
      language: "javascript",
      prompt: `Return the length of the longest common subsequence of strings \`a\` and \`b\`. A subsequence keeps the original order but may skip characters.

**Constraints**
- 0 ≤ a.length, b.length ≤ 2000

**Example:** \`longestCommonSubsequence("abcde", "ace")\` → \`3\``,
      requirements: ["O(n · m) time", "O(min(n, m)) or O(m) extra space is a bonus", "Empty strings return 0"],
      input: `longestCommonSubsequence("abcde", "ace")`,
      expectedOutput: "3",
      starter: `function longestCommonSubsequence(a, b) {
  // counts shared characters, ignoring order
  const set = new Set(a);
  let count = 0;
  for (const ch of new Set(b)) if (set.has(ch)) count++;
  return count;
}
`,
      hints: [
        "Let dp[i][j] be the LCS of the first i chars of a and the first j chars of b.",
        "If a[i − 1] === b[j − 1], extend the diagonal: dp[i − 1][j − 1] + 1. Otherwise take max(dp[i − 1][j], dp[i][j − 1]).",
        "Keep two rows (previous and current) to use O(m) memory.",
      ],
      tests: [
        { description: "example", call: `longestCommonSubsequence("abcde", "ace")`, expected: 3 },
        { description: "order matters", call: `longestCommonSubsequence("abc", "cba")`, expected: 1 },
        { description: "empty string", call: `longestCommonSubsequence("", "abc")`, expected: 0 },
        { description: "repeated characters", call: `longestCommonSubsequence("aaaa", "aa")`, expected: 2, hidden: true },
        { description: "2000 × 2000", call: `longestCommonSubsequence("ab".repeat(1000), "ba".repeat(1000))`, expected: 1999, hidden: true },
      ],
      solution: `function longestCommonSubsequence(a, b) {
  let prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = new Array(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) {
      cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    }
    prev = cur;
  }
  return prev[b.length];
}`,
      explanation: "If the last characters match, some LCS uses them as its last character; otherwise at least one of them is not in the LCS, so drop one and take the better result. Only the previous row is needed. **Time:** O(n · m) (4 million steps for the largest test). **Space:** O(m).",
    },
    {
      kind: "code",
      id: "dp2-partition",
      title: "Partition equal subset sum",
      difficulty: "hard",
      language: "javascript",
      prompt: `Return \`true\` if \`nums\` can be split into two subsets with equal sums (each element used exactly once).

**Constraints**
- 1 ≤ nums.length ≤ 200, 1 ≤ nums[i] ≤ 100 (so the total is at most 20,000)

**Example:** \`canPartition([1, 5, 11, 5])\` → \`true\` ([1, 5, 5] and [11])`,
      requirements: ["O(n · total) time", "O(total) space using a 1D boolean table", "Each element used at most once"],
      input: "canPartition([1, 5, 11, 5])",
      expectedOutput: "true",
      starter: `function canPartition(nums) {
  // only checks parity of the total
  const total = nums.reduce((s, x) => s + x, 0);
  return total % 2 === 0;
}
`,
      hints: [
        "If the total is odd it is impossible. Otherwise: is there a subset summing to total / 2?",
        "Boolean DP over sums: `can[0] = true`; for each number x, mark `can[s] = can[s] || can[s - x]`.",
        "Iterate s from target **down** to x so each number is used at most once (0/1 knapsack).",
      ],
      tests: [
        { description: "example", call: "canPartition([1, 5, 11, 5])", expected: true },
        { description: "impossible with odd total", call: "canPartition([1, 2, 3, 5])", expected: false },
        { description: "even total but no split", call: "canPartition([2, 2, 3, 5])", expected: false },
        { description: "an element cannot be reused", call: "canPartition([1, 3])", expected: false, hidden: true },
        { description: "200 elements", call: "canPartition(Array.from({ length: 200 }, (_, i) => (i % 100) + 1))", expected: true, hidden: true },
      ],
      solution: `function canPartition(nums) {
  const total = nums.reduce((s, x) => s + x, 0);
  if (total % 2 !== 0) return false;
  const target = total / 2;
  const can = new Array(target + 1).fill(false);
  can[0] = true;
  for (const x of nums) {
    for (let s = target; s >= x; s--) {
      if (can[s - x]) can[s] = true;
    }
    if (can[target]) return true;
  }
  return can[target];
}`,
      explanation: "This is 0/1 subset sum: `can[s]` says whether some subset of the numbers seen so far sums to s. Iterating downwards ensures `can[s - x]` refers to subsets without x. The starter returns true for [2, 2, 3, 5] (total 12, but no subset sums to 6). **Time:** O(n · total / 2). **Space:** O(total).",
    },
  ],

  quiz: [
    {
      id: "dp2-q1",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is the edit distance between \"cat\" and \"cut\"?",
      options: ["0", "1", "2", "3"],
      answer: 1,
      explanation: "One substitution (a → u).",
    },
    {
      id: "dp2-q2",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In a 1D knapsack table, iterating capacity from low to high models which problem?",
      options: ["0/1 knapsack", "Unbounded knapsack (items reusable)", "Fractional knapsack", "Longest common subsequence"],
      answer: 1,
      explanation: "Low-to-high reads entries already updated with the current item, so the item can be taken multiple times.",
    },
    {
      id: "dp2-q3",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Every row of this table changes when one cell is written. Why?",
      code: { language: "javascript", code: `const dp = new Array(3).fill(new Array(3).fill(0));\ndp[0][0] = 5;\nconsole.log(dp[2][0]); // 5` },
      options: ["fill copies values lazily", "All three slots reference the same inner array", "Arrays are immutable", "dp[0][0] is out of bounds"],
      answer: 1,
      explanation: "`fill` evaluates its argument once and stores the same reference everywhere. Use `Array.from({ length: 3 }, () => new Array(3).fill(0))`.",
    },
    {
      id: "dp2-q4",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "0/1 knapsack's O(n · W) algorithm is polynomial in the size of the input.",
      answer: false,
      explanation: "It is pseudo-polynomial: W is a numeric value whose encoding has only log W bits, so the running time is exponential in the input size. Knapsack is NP-hard.",
    },
    {
      id: "dp2-q5",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Fill in the LCS recurrence when `a[i - 1] === b[j - 1]`: `dp[i][j] = ____ + 1`",
      accepted: ["dp[i - 1][j - 1]", "dp[i-1][j-1]"],
      explanation: "A match extends the LCS of both prefixes without their last characters: the diagonal entry.",
    },
  ],

  recap: [
    "2D DP states: grid cells, pairs of prefixes, item × capacity and intervals.",
    "Grid paths: combine the cell above and the cell to the left.",
    "LCS: diagonal + 1 on a match, else max of up and left; edit distance: diagonal on a match, else 1 + min of three.",
    "0/1 knapsack: take or skip; in 1D iterate capacity downwards. Upwards means unbounded.",
    "Space: roll rows to O(m); keep a decision table if you need to reconstruct the answer.",
  ],

  flashcards: [
    { id: "dp2-fc1", kind: "syntax", front: "Edit distance recurrence (mismatch)", back: "`1 + min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1])` (delete, insert, replace)." },
    { id: "dp2-fc2", kind: "concept", front: "0/1 vs unbounded knapsack in a 1D table", back: "0/1: capacity loop high → low. Unbounded: low → high." },
    { id: "dp2-fc3", kind: "definition", front: "Pseudo-polynomial time", back: "Polynomial in a numeric value (like capacity W) but exponential in the number of bits needed to write it." },
    { id: "dp2-fc4", kind: "mistake", front: "`new Array(n).fill(new Array(m).fill(0))`", back: "Every row is the same array. Use `Array.from({ length: n }, () => new Array(m).fill(0))`." },
  ],

  references: [
    { label: "cp-algorithms: Knapsack problem", url: "https://cp-algorithms.com/dynamic_programming/knapsack.html" },
    { label: "Myers (1986): An O(ND) Difference Algorithm and Its Variations", url: "http://www.xmailserver.org/diff2.pdf" },
    { label: "Introduction to Algorithms (CLRS), Chapter 14: Dynamic Programming (LCS)", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
  ],
};

export default lesson;
