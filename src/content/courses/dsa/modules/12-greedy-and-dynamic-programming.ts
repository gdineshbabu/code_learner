import type { Module } from "@/types/content";
import greedyAlgorithms from "../lessons/greedy-and-dynamic-programming/greedy-algorithms";
import dynamicProgrammingFundamentals from "../lessons/greedy-and-dynamic-programming/dynamic-programming-fundamentals";
import multidimensionalDynamicProgramming from "../lessons/greedy-and-dynamic-programming/multidimensional-dynamic-programming";

const greedyAndDynamicProgramming: Module = {
  slug: "greedy-and-dynamic-programming",
  title: "Greedy Algorithms and Dynamic Programming",
  level: "advanced",
  introduction: `Optimisation problems ask for the best answer among exponentially many candidates. This module covers the two main strategies for avoiding brute force. **Greedy algorithms** commit to the locally best choice and never look back; they are fast but only correct when that choice can be proven safe. **Dynamic programming** keeps every option open but solves each distinct subproblem once, turning exponential recursions (Module 6) into polynomial tables. You will learn to prove greedy rules, spot their counterexamples, and design DP states for 1D sequences, grids, pairs of strings and knapsack problems.`,
  objectives: [
    "Design greedy algorithms and justify them with exchange arguments or counterexamples",
    "Recognise overlapping subproblems and optimal substructure",
    "Implement DP top-down with memoization and bottom-up with tabulation",
    "Solve 1D DP (house robber, coin change, LIS) and 2D DP (grid paths, LCS, edit distance, knapsack)",
    "Optimise DP memory with rolling arrays and reconstruct solutions from tables",
  ],
  lessons: [greedyAlgorithms, dynamicProgrammingFundamentals, multidimensionalDynamicProgramming],
  quiz: [
    {
      id: "m12-q1",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A vending machine uses coin denominations {1, 7, 10}. You must return 14 in the fewest coins. Which approach is guaranteed correct?",
      options: ["Greedy: largest coin first", "Dynamic programming over amounts", "Binary search", "Sort coins ascending and take the smallest first"],
      answer: 1,
      optionNotes: ["Greedy takes 10 + 1 + 1 + 1 + 1 = 5 coins, but 7 + 7 = 2 coins.", null, "There is no sorted search space here.", "This maximises the number of coins."],
      explanation: "This coin system is not canonical, so the greedy choice is unsafe; DP over amounts finds 7 + 7.",
    },
    {
      id: "m12-q2",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which property distinguishes problems solvable greedily from those that need DP?",
      options: ["Optimal substructure", "Overlapping subproblems", "The greedy-choice property", "Recursion"],
      answer: 2,
      explanation: "Both families need optimal substructure. Greedy additionally needs a locally best choice that is provably part of an optimal solution.",
    },
    {
      id: "m12-q3",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is the length of the longest common subsequence of \"ABCBDAB\" and \"BDCABA\"?",
      options: ["3", "4", "5", "6"],
      answer: 1,
      explanation: "One LCS is \"BCBA\" (another is \"BDAB\"): length 4. This is the classic CLRS example.",
    },
    {
      id: "m12-q4",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Memoization and tabulation usually have the same time complexity for a given DP.",
      answer: true,
      explanation: "Both compute each state once. Tabulation may compute unreachable states, and memoization has recursion overhead, but the asymptotic cost is the same.",
    },
    {
      id: "m12-q5",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements are correct? (Select all that apply)",
      options: [
        "Interval scheduling (max non-overlapping intervals) is solved greedily by earliest end time",
        "0/1 knapsack in a 1D table iterates capacity from high to low",
        "Edit distance can be computed in O(min(n, m)) extra space",
        "Longest increasing subsequence cannot be solved faster than O(n²)",
      ],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "The patience-sorting method with binary search is O(n log n)."],
      explanation: "The first three are standard results; LIS has an O(n log n) algorithm.",
    },
    {
      id: "m12-q6",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "This subset-sum check returns true for `nums = [3], target = 6`. What is wrong?",
      code: { language: "javascript", code: `const can = new Array(target + 1).fill(false);\ncan[0] = true;\nfor (const x of nums)\n  for (let s = x; s <= target; s++)\n    if (can[s - x]) can[s] = true;` },
      options: ["can[0] should be false", "The inner loop goes upwards, so the same number is reused (3 + 3)", "The table is too small", "It should use Math.max"],
      answer: 1,
      explanation: "Iterating upwards reads `can[3]` after it was set using x = 3 in the same pass. Iterate from target down to x for 0/1 subset sum.",
    },
  ],
  assignment: {
    title: "Text tools: spell suggestions, line diff and release planning",
    brief: "Build three small utilities that each use a different optimisation technique, with tests and a short write-up of why the chosen technique is correct.",
    requirements: [
      "`suggest(word, dictionary, k)` returns the k closest dictionary words by edit distance, using a two-row DP and early termination when the row minimum exceeds the current k-th best",
      "`diffLines(a, b)` returns a unified-style diff (`  `, `- `, `+ ` prefixes) using LCS with reconstruction",
      "`planRelease(features, capacity)` picks features maximising value within a capacity using 0/1 knapsack and returns the chosen names",
      "`scheduleMeetings(meetings)` returns the maximum set of non-overlapping meetings for one room using a greedy rule, with a comment proving it by an exchange argument",
      "Each function has a header comment with its time and space complexity",
    ],
    acceptanceCriteria: [
      "Unit tests cover empty inputs, identical inputs, ties, and an example where a greedy approach to the knapsack fails",
      "`suggest` handles a 50,000-word dictionary in under 300 ms in Node.js 24",
      "`diffLines` on two 2,000-line files completes in under one second",
      "No function mutates its inputs",
    ],
    stretchGoals: [
      "Add Damerau-Levenshtein (adjacent transpositions) and compare suggestions",
      "Implement Hirschberg's algorithm so `diffLines` uses linear memory",
    ],
  },
  summary: [
    "Greedy: commit to a provably safe local choice; prove it with an exchange argument or refute it with a small counterexample.",
    "DP: overlapping subproblems + optimal substructure; define the state, the recurrence, base cases and fill order.",
    "Memoization is quick to write; tabulation is stack-safe and easy to space-optimise.",
    "1D patterns: Fibonacci/stairs, take-or-skip, unbounded choice, ending-at-i subsequences.",
    "2D patterns: grid paths, LCS and edit distance on prefixes, knapsack on item × capacity, with rolling rows for memory.",
  ],
};

export default greedyAndDynamicProgramming;
