import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "backtracking",
  title: "Backtracking: Subsets, Permutations, Combinations and Constraint Search",
  level: "intermediate",
  minutes: 55,
  summary: "Explore a decision tree with choose → explore → unchoose, generate subsets, permutations and combinations, and prune aggressively for N-Queens, word search and sudoku-style puzzles.",
  objectives: [
    "Model a search problem as a decision tree of choices",
    "Apply the choose → explore → unchoose template with a shared path",
    "Generate subsets, permutations and combinations (with and without duplicates)",
    "Prune invalid branches early and estimate the cost of exhaustive search",
    "Solve grid and constraint problems such as N-Queens, word search and sudoku",
  ],
  keyConcepts: ["Decision tree", "Choose / explore / unchoose", "State space", "Pruning", "Start index for combinations", "Used flags for permutations", "Duplicate skipping", "Constraint satisfaction"],

  what: `**Backtracking** is a systematic way to search every candidate solution by building it **one choice at a time**. At each step you *choose* an option, *explore* everything that follows from it recursively, and then *undo* the choice (backtrack) so the next option starts from a clean state.

The set of all partial choices forms a **decision tree**: the root is "nothing chosen yet", each edge is a choice, each leaf is a complete candidate. Backtracking is a depth-first walk of that tree. Its power comes from **pruning**: as soon as a partial candidate can no longer lead to a valid answer, the whole subtree below it is skipped.`,

  why: `Many problems have no clever formula: you have to *try* combinations. Generating test cases, scheduling meetings into rooms, choosing features within a budget, solving puzzles (sudoku, crosswords), matching regular expressions, type inference, and SAT/constraint solvers in compilers and package managers (npm and pip dependency resolution is a constraint search) all rely on backtracking.

In interviews, "return **all** possible …" (subsets, permutations, combinations, partitions, valid parentheses, paths) is the signature of a backtracking problem. Small input limits (n ≤ 10–20) are a strong hint that exponential search is intended, as explained in the Complexity Analysis module.`,

  how: `Every backtracking solution answers three questions:

1. **What is the state?** Usually a \`path\` array of choices made so far, plus helpers like a \`used\` array or a start index.
2. **What are the choices at this state?** The candidates you may append next.
3. **When is the state complete (or dead)?** Record a solution at a goal state; return immediately when a constraint is violated.

The recursive function mutates the shared state before recursing and restores it afterwards. Because the state after \`explore\` is identical to the state before \`choose\`, sibling branches never see each other's changes. Total cost ≈ (number of nodes visited) × (work per node), and good pruning shrinks the number of nodes by orders of magnitude.`,

  subtopics: [
    {
      title: "The choose → explore → unchoose template",
      body: `Keep **one** mutable \`path\` for the whole search instead of creating a new array at each call. Push before recursing, pop after. When you record a result, **copy** the path (\`[...path]\`), because the same array keeps changing. This keeps each node O(1) work apart from copying solutions.`,
      code: {
        language: "javascript",
        code: `function backtrack(state) {
  if (isGoal(state)) { results.push(copy(state)); return; }
  for (const choice of choicesFor(state)) {
    if (!isValid(state, choice)) continue; // prune
    apply(state, choice);                   // choose
    backtrack(state);                       // explore
    undo(state, choice);                    // unchoose
  }
}`,
      },
    },
    {
      title: "Subsets, combinations and permutations",
      body: `The three classic generators differ only in which choices are allowed next:

| Problem | Choices at each node | Count | Trick |
|---|---|---|---|
| Subsets | any element after the last chosen one | 2ⁿ | record **every** node |
| Combinations (k of n) | elements after the last chosen one | C(n, k) | stop at length k |
| Permutations | any element not yet used | n! | \`used[]\` flags |

Passing a **start index** (\`i + 1\`) means each set is generated in exactly one order, so {1,2} and {2,1} are not both produced. For combination sum, where an element may be reused, recurse with \`i\` instead of \`i + 1\`.`,
    },
    {
      title: "Handling duplicates in the input",
      body: `With input \`[1, 2, 2]\` the naive subset generator produces \`[1, 2]\` twice. Sort the input first, then at each level skip a value equal to the previous sibling: \`if (i > start && nums[i] === nums[i - 1]) continue;\`. The condition \`i > start\` is crucial: it skips duplicates **among siblings** (same position in the result) but still allows the same value deeper in the path. For permutations the equivalent rule is \`if (i > 0 && nums[i] === nums[i - 1] && !used[i - 1]) continue;\`.`,
    },
    {
      title: "Pruning and constraint search",
      body: `Pruning checks constraints **as early as possible**:

- **Feasibility**: in N-Queens, never place a queen on an attacked column or diagonal.
- **Bounds**: in combination sum with sorted candidates, once \`candidate > remaining\` break the loop, because every later candidate is bigger.
- **Ordering heuristics**: in sudoku, fill the cell with the *fewest* legal values first (minimum remaining values); dead ends are discovered sooner.

Constant-time validity checks (sets or boolean arrays for used columns and diagonals) keep the work per node small.`,
      code: {
        language: "javascript",
        code: `// O(1) N-Queens attack check with three boolean arrays
const cols = new Array(n).fill(false);
const diag = new Array(2 * n).fill(false);     // row + col
const anti = new Array(2 * n).fill(false);     // row - col + n
const free = (r, c) => !cols[c] && !diag[r + c] && !anti[r - c + n];`,
      },
    },
    {
      title: "Backtracking on grids",
      body: `For word search and maze paths, the state is the current cell plus a **visited marker**. Mark the cell before exploring its 4 neighbours and unmark it afterwards, otherwise a path could reuse a letter, or a cell visited by a failed branch would wrongly block another branch. A common trick is to overwrite the cell temporarily (\`board[r][c] = "#"\`) and restore it when returning.`,
    },
  ],

  syntax: {
    body: "A complete, reusable shape for \"generate all\" problems: shared path, copy on record, undo after recursion.",
    code: {
      language: "javascript",
      code: `function generateAll(input) {
  const results = [];
  const path = [];

  function backtrack(start) {
    if (/* goal reached */ path.length === input.length) {
      results.push([...path]);      // copy: path keeps changing
      return;
    }
    for (let i = start; i < input.length; i++) {
      // if (!valid(i)) continue;   // prune
      path.push(input[i]);          // choose
      backtrack(i + 1);             // explore
      path.pop();                   // unchoose
    }
  }

  backtrack(0);
  return results;
}`,
    },
  },

  examples: [
    {
      id: "subsets-template",
      title: "All subsets with choose / explore / unchoose",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function subsets(nums) {
  const result = [];
  const path = [];
  function backtrack(start) {
    result.push([...path]);            // every node is a valid subset
    for (let i = start; i < nums.length; i++) {
      path.push(nums[i]);              // choose
      backtrack(i + 1);                // explore
      path.pop();                      // unchoose
    }
  }
  backtrack(0);
  return result;
}

const all = subsets(["a", "b", "c"]);
console.log(all.length);
console.log(all.map((s) => "{" + s.join(",") + "}").join(" "));`,
      expectedOutput: `8
{} {a} {a,b} {a,b,c} {a,c} {b} {b,c} {c}`,
      explanation: "Each node of the decision tree is a subset, so it is recorded on entry. The start index prevents re-using earlier elements, so each subset appears once, in a depth-first order. n elements give 2ⁿ subsets; copying each costs up to O(n), so the total is O(n · 2ⁿ).",
    },
    {
      id: "permutations-used",
      title: "Permutations with used flags",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function permutations(items) {
  const result = [];
  const path = [];
  const used = new Array(items.length).fill(false);
  function backtrack() {
    if (path.length === items.length) {
      result.push(path.join(""));
      return;
    }
    for (let i = 0; i < items.length; i++) {
      if (used[i]) continue;
      used[i] = true;  path.push(items[i]);   // choose
      backtrack();                             // explore
      path.pop();      used[i] = false;        // unchoose
    }
  }
  backtrack();
  return result;
}

console.log(permutations(["A", "B", "C"]));
console.log(permutations([..."ABCD"]).length);`,
      expectedOutput: `[ 'ABC', 'ACB', 'BAC', 'BCA', 'CAB', 'CBA' ]
24`,
      explanation: "Order matters for permutations, so every level may pick any unused item (no start index). The `used` array is both set and reset around the recursive call; forgetting the reset would make later branches think items are taken. n items give n! leaves, and building each costs O(n): O(n · n!) in total.",
    },
    {
      id: "n-queens-pruning",
      title: "N-Queens: brute force vs pruning",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function solve(n, prune) {
  let nodes = 0, solutions = 0;
  const cols = []; // cols[row] = column of the queen in that row

  const safe = (row, col) => {
    for (let r = 0; r < row; r++) {
      if (cols[r] === col || Math.abs(cols[r] - col) === row - r) return false;
    }
    return true;
  };
  const allSafe = () => cols.every((c, r) => safe(r, c));

  function place(row) {
    nodes++;
    if (row === n) {
      if (prune || allSafe()) solutions++;   // brute force checks only at the leaf
      return;
    }
    for (let col = 0; col < n; col++) {
      if (prune && !safe(row, col)) continue; // cut the subtree right away
      cols.push(col);
      place(row + 1);
      cols.pop();
    }
  }
  place(0);
  return { solutions, nodes };
}

console.log("n=6 brute force:", solve(6, false));
console.log("n=6 with pruning:", solve(6, true));
console.log("n=8 with pruning:", solve(8, true));`,
      expectedOutput: `n=6 brute force: { solutions: 4, nodes: 55987 }
n=6 with pruning: { solutions: 4, nodes: 153 }
n=8 with pruning: { solutions: 92, nodes: 2057 }`,
      explanation: "Both versions place one queen per row, so the tree has n levels. Brute force visits every node (1 + 6 + 6² + … + 6⁶ = 55,987) and validates only complete boards. Checking each placement immediately cuts that to 153 nodes: a 365× reduction for the same answers. For n = 8, pruning visits only 2,057 of the 19 million possible nodes.",
    },
    {
      id: "mini-sudoku",
      title: "Real-world: a constraint solver for a 4×4 sudoku",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const grid = [
  [1, 0, 0, 4],
  [0, 0, 1, 0],
  [0, 1, 0, 0],
  [4, 0, 0, 1],
];
let attempts = 0;

function canPlace(g, r, c, v) {
  for (let i = 0; i < 4; i++) {
    if (g[r][i] === v || g[i][c] === v) return false;     // row and column
  }
  const br = r - (r % 2), bc = c - (c % 2);               // 2×2 box
  for (let i = br; i < br + 2; i++)
    for (let j = bc; j < bc + 2; j++) if (g[i][j] === v) return false;
  return true;
}

function solve(g) {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (g[r][c] !== 0) continue;          // first empty cell
      for (let v = 1; v <= 4; v++) {
        attempts++;
        if (!canPlace(g, r, c, v)) continue;
        g[r][c] = v;                         // choose
        if (solve(g)) return true;           // explore: stop at first solution
        g[r][c] = 0;                         // unchoose
      }
      return false;                          // no value fits: backtrack
    }
  }
  return true;                               // no empty cell left
}

console.log(solve(grid) ? "solved" : "no solution");
for (const row of grid) console.log(row.join(" "));
console.log("values tried:", attempts);`,
      expectedOutput: `solved
1 2 3 4
3 4 1 2
2 1 4 3
4 3 2 1
values tried: 28`,
      explanation: "This is the shape of every constraint solver: pick an unassigned variable, try each value that satisfies the constraints, recurse, and undo on failure. Returning `true` as soon as a solution is found turns \"find all\" into \"find one\". Real solvers (and 9×9 sudoku solvers) add the minimum-remaining-values heuristic and constraint propagation to shrink the tree further.",
    },
  ],

  visualization: {
    id: "js-call-stack",
    caption: "Backtracking is depth-first recursion: watch frames being pushed as choices are made and popped as they are undone. The deepest the stack ever gets equals the length of the longest partial solution, which is why backtracking needs only O(depth) extra space even when it explores millions of nodes.",
  },

  internals: `### Cost of exhaustive search

Total time ≈ nodes visited × work per node. Upper bounds for the classic generators:

| Search | Leaves | Total time (incl. copying) |
|---|---|---|
| Subsets of n | 2ⁿ | O(n · 2ⁿ) |
| k-combinations of n | C(n, k) | O(k · C(n, k)) |
| Permutations of n | n! | O(n · n!) |
| Word search (L letters, R×C grid) | — | O(R · C · 3^L) |

Output-sensitive problems ("return all subsets") can never beat the size of the output. Pruning does not improve the worst-case bound but changes the *actual* node count dramatically, as the N-Queens example shows.

### Space

Only the current path lives on the call stack: O(depth) frames plus O(depth) for \`path\` and helper arrays, excluding the output. That is why backtracking scales to enormous search spaces that would never fit in memory if enumerated up front.

### Why mutate-and-undo is fast

Creating a new array per call (\`backtrack([...path, x])\`) is correct but allocates O(depth) memory at every node and puts pressure on the garbage collector. A single shared array with \`push\`/\`pop\` does O(1) work per edge; you only pay for copying when a solution is recorded.

### Backtracking vs dynamic programming

If the same sub-state is reached by different paths and its answer does not depend on how you got there (e.g. "can the remaining suffix be segmented?"), memoise it: that is dynamic programming (module 12). Backtracking is the right tool when you need the **actual** list of solutions or when states rarely repeat.`,

  mistakes: [
    {
      title: "Recording the path by reference",
      explanation: "`result.push(path)` stores the same array object every time. After the search finishes, all entries point to the (now empty) path.",
      wrong: { language: "javascript", code: `if (path.length === k) {\n  result.push(path); // every entry is the same array\n  return;\n}` },
      right: { language: "javascript", code: `if (path.length === k) {\n  result.push([...path]); // snapshot\n  return;\n}` },
    },
    {
      title: "Forgetting to undo a choice",
      explanation: "Every mutation done before recursing must be reverted after it: `pop` the path, reset `used[i]`, unmark the visited grid cell. Otherwise state leaks into sibling branches and solutions are silently missed.",
      wrong: { language: "javascript", code: `used[i] = true;\npath.push(nums[i]);\nbacktrack();\npath.pop(); // used[i] is never reset` },
      right: { language: "javascript", code: `used[i] = true;\npath.push(nums[i]);\nbacktrack();\npath.pop();\nused[i] = false;` },
    },
    {
      title: "Producing duplicate combinations",
      explanation: "With duplicate values in the input, or without a start index, the same combination is generated several times. Sort, use a start index, and skip equal siblings with `i > start`. Deduplicating afterwards with a Set of JSON strings works but wastes exponential time generating duplicates.",
      wrong: { language: "javascript", code: `for (let i = start; i < nums.length; i++) {\n  path.push(nums[i]);\n  backtrack(i + 1);\n  path.pop();\n}` },
      right: { language: "javascript", code: `nums.sort((a, b) => a - b);\n// ...\nfor (let i = start; i < nums.length; i++) {\n  if (i > start && nums[i] === nums[i - 1]) continue;\n  path.push(nums[i]);\n  backtrack(i + 1);\n  path.pop();\n}` },
    },
    {
      title: "Checking constraints only at the leaves",
      explanation: "Validating only complete candidates explores the entire tree. Check each partial choice as soon as it is made so impossible branches are cut at the top, where cuts remove the most nodes.",
    },
  ],

  bestPractices: [
    "Write down the state, the choices and the goal/dead-end conditions before coding.",
    "Use one shared mutable path; copy it only when recording a solution.",
    "Undo every mutation in reverse order immediately after the recursive call.",
    "Prune as early as possible; sort the input when it enables `break` on bounds or duplicate skipping.",
    "Prefer O(1) constraint checks (boolean arrays, Sets) over rescanning the path.",
    "Return a boolean to stop early when only one solution is needed.",
  ],

  interview: [
    {
      question: "How do subsets, combinations and permutations differ in a backtracking implementation?",
      answer: "Subsets record every node and pass `i + 1` as the next start index; combinations do the same but record only when the path has length k; permutations ignore start indices and instead track which elements are used, recording at depth n. Counts: 2ⁿ, C(n, k) and n! respectively.",
      level: "beginner",
    },
    {
      question: "How do you avoid duplicate results when the input contains duplicates?",
      answer: "Sort the input, then skip an element if it equals the previous one *at the same level of the tree*: `if (i > start && nums[i] === nums[i - 1]) continue;`. For permutations use `if (i > 0 && nums[i] === nums[i-1] && !used[i-1]) continue;`, which forces equal values to be used in their original order.",
      level: "intermediate",
    },
    {
      question: "What is the time complexity of word search on an R×C board for a word of length L, and how do you prune it?",
      answer: "O(R · C · 3^L): each of the R·C start cells can branch into up to 4 neighbours for the first step and 3 afterwards (you never go back to the cell you came from). Prune by checking the letter before recursing, rejecting early if the board lacks enough of some letter, and starting from the rarer end of the word (reverse the word if its last letter is less frequent on the board).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "bt-generate-parentheses",
      title: "Generate balanced parentheses",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`generateParentheses(n)\` that returns **all** strings of n pairs of balanced parentheses, in **lexicographic order** (\`"("\` sorts before \`")"\`).

**Constraints**
- 0 ≤ n ≤ 8 (n = 8 has 1,430 answers)
- n = 0 returns \`[""]\`

**Example:** \`generateParentheses(2)\` → \`["(())", "()()"]\``,
      requirements: ["Return every balanced string exactly once", "Lexicographic order", "Never generate an unbalanced prefix (prune)"],
      input: "generateParentheses(3)",
      expectedOutput: `["((()))", "(()())", "(())()", "()(())", "()()()"]`,
      starter: `function generateParentheses(n) {
  const result = [];
  return result;
}
`,
      hints: [
        "Build the string one character at a time. Which characters are allowed next, given how many opens and closes you have used?",
        "You may add \"(\" while open < n, and \")\" while close < open. Record when the length is 2n.",
        "Trying \"(\" before \")\" at every step yields lexicographic order automatically.",
      ],
      tests: [
        { description: "n = 1", call: "generateParentheses(1)", expected: ["()"] },
        { description: "n = 2", call: "generateParentheses(2)", expected: ["(())", "()()"] },
        { description: "n = 3", call: "generateParentheses(3)", expected: ["((()))", "(()())", "(())()", "()(())", "()()()"] },
        { description: "n = 0", call: "generateParentheses(0)", expected: [""], hidden: true },
        { description: "n = 8 count and order", call: "(() => { const r = generateParentheses(8); return [r.length, r[0], r[r.length - 1]]; })()", expected: [1430, "(((((((())))))))", "()()()()()()()()"], hidden: true },
      ],
      solution: `function generateParentheses(n) {
  const result = [];
  const path = [];
  function backtrack(open, close) {
    if (path.length === 2 * n) {
      result.push(path.join(""));
      return;
    }
    if (open < n) {
      path.push("(");
      backtrack(open + 1, close);
      path.pop();
    }
    if (close < open) {
      path.push(")");
      backtrack(open, close + 1);
      path.pop();
    }
  }
  backtrack(0, 0);
  return result;
}`,
      explanation: "The two rules (open < n, close < open) prune every prefix that could never become balanced, so every leaf reached is a valid answer and no filtering is needed. Exploring \"(\" first gives lexicographic order. **Time:** O(n · Cₙ) where Cₙ is the n-th Catalan number (≈ 4ⁿ / n^1.5), since each of the Cₙ answers costs O(n) to build. **Space:** O(n) recursion depth plus the output.",
    },
    {
      kind: "code",
      id: "bt-combination-sum-unique",
      title: "Combination sum without reuse (duplicates in input)",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`combinationSum2(candidates, target)\` that returns all **unique** combinations of candidates summing to \`target\`. Each candidate (each array position) may be used **at most once**, but the array may contain duplicate values.

Each combination must be sorted ascending, and the list of combinations must be in lexicographic order (compare element by element).

**Constraints**
- 1 ≤ candidates.length ≤ 100, 1 ≤ candidates[i] ≤ 50, 1 ≤ target ≤ 30
- Do not mutate the caller's array.

**Example:** \`combinationSum2([10, 1, 2, 7, 6, 1, 5], 8)\` → \`[[1, 1, 6], [1, 2, 5], [1, 7], [2, 6]]\``,
      requirements: ["No duplicate combinations in the output", "Each position used at most once", "Sorted combinations in lexicographic order", "Prune once the remaining target is exceeded"],
      input: "combinationSum2([10, 1, 2, 7, 6, 1, 5], 8)",
      expectedOutput: "[[1, 1, 6], [1, 2, 5], [1, 7], [2, 6]]",
      starter: `function combinationSum2(candidates, target) {
  const result = [];
  // 1. Sort a copy of candidates (never mutate the input).
  // 2. backtrack(start, remaining, path): record path when remaining === 0,
  //    stop the loop once nums[i] > remaining, and skip equal neighbours
  //    at the same depth so duplicate combinations are never generated.
  return result;
}
`,
      hints: [
        "Sort a copy of the candidates. Sorting enables both early termination and duplicate skipping.",
        "Inside the loop: `if (nums[i] > remaining) break;` and `if (i > start && nums[i] === nums[i - 1]) continue;`.",
        "Recurse with `i + 1` so each position is used at most once; record `[...path]` when remaining hits 0.",
      ],
      tests: [
        { description: "classic example", call: "combinationSum2([10, 1, 2, 7, 6, 1, 5], 8)", expected: [[1, 1, 6], [1, 2, 5], [1, 7], [2, 6]] },
        { description: "many duplicates", call: "combinationSum2([2, 5, 2, 1, 2], 5)", expected: [[1, 2, 2], [5]] },
        { description: "no solution", call: "combinationSum2([3, 5], 4)", expected: [] },
        { description: "input is not mutated", call: "(() => { const c = [3, 1, 2]; combinationSum2(c, 3); return c; })()", expected: [3, 1, 2], hidden: true },
        { description: "100 ones: only one combination, must be fast", call: "combinationSum2(Array(100).fill(1), 30)", expected: [Array(30).fill(1)], hidden: true },
      ],
      solution: `function combinationSum2(candidates, target) {
  const nums = [...candidates].sort((a, b) => a - b);
  const result = [];
  const path = [];
  function backtrack(start, remaining) {
    if (remaining === 0) {
      result.push([...path]);
      return;
    }
    for (let i = start; i < nums.length; i++) {
      if (nums[i] > remaining) break;                    // sorted: later ones are bigger
      if (i > start && nums[i] === nums[i - 1]) continue; // skip equal siblings
      path.push(nums[i]);
      backtrack(i + 1, remaining - nums[i]);
      path.pop();
    }
  }
  backtrack(0, target);
  return result;
}`,
      explanation: "Sorting puts equal values next to each other, so skipping `nums[i] === nums[i - 1]` when `i > start` ensures a given value is chosen as the *first* option at a level only once, while still allowing it again deeper in the path (e.g. [1, 1, 6]). The `break` prunes every branch that would overshoot. Without duplicate skipping, the 100-ones test would explore C(100, 30) ≈ 3 · 10²⁵ branches. **Time:** O(2ⁿ · n) worst case, far less in practice. **Space:** O(target) depth, since every value is ≥ 1.",
    },
    {
      kind: "code",
      id: "bt-word-search",
      title: "Word search in a grid",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`exist(board, word)\` that returns \`true\` if \`word\` can be formed from letters of sequentially **adjacent** cells (up, down, left, right). The same cell may not be used more than once in a word.

**Constraints**
- 1 ≤ rows, cols ≤ 6; 1 ≤ word.length ≤ 15
- The board must be unchanged after the call returns.

**Example:**
\`\`\`text
A B C E
S F C S
A D E E
\`\`\`
"ABCCED" → true, "SEE" → true, "ABCB" → false (would reuse B).`,
      requirements: ["Depth-first search from every cell", "Mark cells as visited and restore them", "Stop as soon as the word is found", "Leave the board unchanged"],
      input: `exist([["A","B","C","E"],["S","F","C","S"],["A","D","E","E"]], "ABCCED")`,
      expectedOutput: "true",
      starter: `function exist(board, word) {
  return false;
}
`,
      hints: [
        "Write `dfs(r, c, k)`: can the suffix `word.slice(k)` be matched starting at cell (r, c)?",
        "Fail if out of bounds or `board[r][c] !== word[k]`. Succeed when k is the last index. Otherwise mark the cell (e.g. set it to \"#\"), try 4 neighbours with k + 1, then restore it.",
        "Prune before the search: if the board has fewer copies of some letter than the word needs, return false immediately.",
      ],
      tests: [
        { description: "ABCCED is present", call: `exist([["A","B","C","E"],["S","F","C","S"],["A","D","E","E"]], "ABCCED")`, expected: true },
        { description: "SEE is present", call: `exist([["A","B","C","E"],["S","F","C","S"],["A","D","E","E"]], "SEE")`, expected: true },
        { description: "ABCB would reuse a cell", call: `exist([["A","B","C","E"],["S","F","C","S"],["A","D","E","E"]], "ABCB")`, expected: false },
        { description: "single cell", call: `[exist([["a"]], "a"), exist([["a"]], "b")]`, expected: [true, false], hidden: true },
        { description: "board is restored", call: `(() => { const b = [["A","B"],["C","D"]]; exist(b, "ABDC"); exist(b, "ABCD"); return b; })()`, expected: [["A", "B"], ["C", "D"]], hidden: true },
        { description: "worst case all A's with a missing letter finishes quickly", call: `exist(Array.from({ length: 6 }, () => Array(6).fill("A")), "AAAAAAAAAAAAAAB")`, expected: false, hidden: true },
      ],
      solution: `function exist(board, word) {
  const rows = board.length, cols = board[0].length;

  // Prune: the board must contain enough of every letter.
  const counts = new Map();
  for (const row of board) for (const ch of row) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  for (const ch of word) {
    const left = (counts.get(ch) ?? 0) - 1;
    if (left < 0) return false;
    counts.set(ch, left);
  }

  function dfs(r, c, k) {
    if (r < 0 || c < 0 || r >= rows || c >= cols || board[r][c] !== word[k]) return false;
    if (k === word.length - 1) return true;
    const saved = board[r][c];
    board[r][c] = "#";                 // choose: mark visited
    const found =
      dfs(r + 1, c, k + 1) || dfs(r - 1, c, k + 1) ||
      dfs(r, c + 1, k + 1) || dfs(r, c - 1, k + 1);
    board[r][c] = saved;               // unchoose: restore
    return found;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (dfs(r, c, 0)) return true;
    }
  }
  return false;
}`,
      explanation: "Each DFS call matches one letter; marking the cell with \"#\" prevents reuse within the current path, and restoring it lets other paths use the cell. `||` short-circuits, so the search stops at the first success. The letter-count check rejects impossible words in O(R·C + L) before any exponential work: without it, the all-A's test explores millions of paths. **Time:** O(R · C · 3^L) worst case. **Space:** O(L) recursion depth plus O(alphabet) for counts.",
    },
  ],

  quiz: [
    {
      id: "bt-q1",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const result = [];\nconst path = [];\nfunction bt(i) {\n  if (i === 2) { result.push(path); return; }\n  path.push(i);\n  bt(i + 1);\n  path.pop();\n}\nbt(0);\nconsole.log(result);` },
      options: ["[ [ 0, 1 ] ]", "[ [] ]", "[ [ 0 ], [ 1 ] ]", "[]"],
      answer: 1,
      optionNotes: ["That would require copying the path when recording it.", null, null, "One result is pushed."],
      explanation: "`result` holds a reference to `path`, which is emptied by the pops after recording. Push `[...path]` to snapshot it.",
    },
    {
      id: "bt-q2",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the time complexity of generating (and storing) all permutations of n distinct elements?",
      options: ["O(2ⁿ)", "O(n²)", "O(n · n!)", "O(n!) / n"],
      answer: 2,
      explanation: "There are n! permutations and each one takes O(n) to copy into the output.",
    },
    {
      id: "bt-q3",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "How many subsets (including the empty set) does a set of 10 distinct elements have?",
      accepted: ["1024", "2^10", "1,024"],
      explanation: "Each element is either in or out: 2¹⁰ = 1,024.",
    },
    {
      id: "bt-q4",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Good pruning usually reduces the worst-case Big O bound of a backtracking algorithm.",
      answer: false,
      explanation: "Pruning typically leaves the worst-case bound unchanged (adversarial inputs can still force exponential work) but slashes the number of nodes actually visited on realistic inputs, often by orders of magnitude.",
    },
    {
      id: "bt-q5",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which problems are natural fits for backtracking? (Select all that apply)",
      options: [
        "List every way to split a string into palindromes",
        "Find the shortest path in an unweighted grid",
        "Place 8 queens so that none attack each other",
        "Return all combinations of k numbers from 1..n",
      ],
      answers: [0, 2, 3],
      optionNotes: [null, "Shortest paths in unweighted graphs are found with BFS (module 11); DFS backtracking would explore far more paths.", null, null],
      explanation: "\"Return all …\" and constraint-placement problems call for backtracking. Shortest path is a BFS problem.",
    },
  ],

  recap: [
    "Backtracking is a depth-first walk of a decision tree: choose, explore, unchoose.",
    "Use one shared path and copy it only when recording a solution.",
    "Subsets and combinations use a start index; permutations use used flags.",
    "Sort and skip equal siblings (`i > start`) to avoid duplicate results.",
    "Prune partial candidates as early as possible; check constraints in O(1) where you can.",
    "Cost ≈ nodes × work per node: O(n · 2ⁿ) for subsets, O(n · n!) for permutations; space is O(depth).",
  ],

  flashcards: [
    { id: "bt-fc1", kind: "definition", front: "Backtracking", back: "Building candidates one choice at a time, recursing, and undoing each choice so the next option starts from a clean state; abandon partial candidates that violate constraints." },
    { id: "bt-fc2", kind: "syntax", front: "Duplicate-skipping condition for combinations of a sorted array", back: "`if (i > start && nums[i] === nums[i - 1]) continue;`" },
    { id: "bt-fc3", kind: "concept", front: "Subsets vs permutations: what controls the next choices?", back: "Subsets/combinations: a start index (only later elements). Permutations: a used[] array (any unused element)." },
    { id: "bt-fc4", kind: "mistake", front: "`result.push(path)` in backtracking", back: "Stores a reference to the shared, mutating array. Push a copy: `[...path]`." },
    { id: "bt-fc5", kind: "interview", front: "Complexity of word search", back: "O(R · C · 3^L) time, O(L) space: every cell can start a path that branches up to 3 ways per letter." },
  ],

  references: [
    { label: "Wikipedia: Backtracking", url: "https://en.wikipedia.org/wiki/Backtracking" },
    { label: "Wikipedia: Eight queens puzzle", url: "https://en.wikipedia.org/wiki/Eight_queens_puzzle" },
    { label: "Introduction to Algorithms (CLRS)", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
    { label: "MDN: Array.prototype.push / pop", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/push" },
  ],
};

export default lesson;
