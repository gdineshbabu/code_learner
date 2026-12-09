import type { Module } from "@/types/content";
import bigOTimeComplexity from "../lessons/complexity-analysis/big-o-time-complexity";
import spaceComplexity from "../lessons/complexity-analysis/space-complexity-and-amortized-analysis";

const complexityAnalysis: Module = {
  slug: "complexity-analysis",
  title: "Complexity Analysis",
  level: "beginner",
  introduction: `Before learning any data structure, you need a way to compare solutions. This module teaches **complexity analysis**: how to predict, from the code alone, how running time and memory grow with input size using Big O notation. Every later module states the time and space complexity of each operation and each solution, so the habits you build here are used on every page of the course.`,
  objectives: [
    "Analyse the time complexity of loops, nested loops and halving loops",
    "State best, average and worst case and explain which matters",
    "Measure auxiliary space, including recursion stack space",
    "Explain amortized O(1) operations such as dynamic-array push",
    "Use input limits to choose a target complexity before coding",
  ],
  lessons: [bigOTimeComplexity, spaceComplexity],
  quiz: [
    {
      id: "m01-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the time complexity of nested loops where the outer runs n times and the inner runs m times?",
      options: ["O(n + m)", "O(n · m)", "O(max(n, m))", "O(n²)"],
      answer: 1,
      optionNotes: ["That is for sequential loops.", null, "Nested loops multiply.", "Only if m = n."],
      explanation: "The inner body runs m times for each of the n outer iterations: n · m executions.",
    },
    {
      id: "m01-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `let steps = 0;\nfor (let i = 0; i < 8; i++) {\n  for (let j = i; j < 8; j++) steps++;\n}\nconsole.log(steps);` },
      options: ["8", "36", "64", "28"],
      answer: 1,
      explanation: "The inner loop runs 8, 7, …, 1 times: 8·9/2 = 36. In general n(n+1)/2, which is still O(n²).",
    },
    {
      id: "m01-q3",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements are true? (Select all that apply)",
      options: [
        "A recursive function 1,000 levels deep uses O(1,000) stack frames at its deepest point",
        "Amortized O(1) means every single operation is O(1)",
        "Using a Set to remove duplicates trades O(n) memory for O(n) time",
        "O(log₂ n) and O(log₁₀ n) are the same complexity class",
      ],
      answers: [0, 2, 3],
      optionNotes: [null, "Individual operations may be expensive; the average over a sequence is O(1).", null, null],
      explanation: "Logarithms of different bases differ by a constant factor. Amortized bounds average over sequences; occasional operations (like a resize) can be O(n).",
    },
    {
      id: "m01-q4",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Constraints say n ≤ 20. Which approaches are likely acceptable?",
      options: ["Only O(n)", "Up to O(n log n)", "Even O(2ⁿ · n) (about 2 · 10⁷ steps)", "Nothing exponential is ever acceptable"],
      answer: 2,
      explanation: "2²⁰ ≈ 10⁶, times 20 ≈ 2 · 10⁷ simple steps: well within a second. Small limits are a hint that exhaustive search or backtracking is intended.",
    },
    {
      id: "m01-q5",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`arr.unshift(x)` on a JavaScript array of length n is O(1).",
      answer: false,
      explanation: "Inserting at the front shifts every existing element one position: O(n).",
    },
  ],
  assignment: {
    title: "Complexity audit of real code",
    brief: "Pick three functions from a project you work on (or open-source code) that process collections. Annotate each with its time and auxiliary space complexity, find at least one hidden linear operation inside a loop, and rewrite it to a better complexity class. Prove the improvement by counting operations at three input sizes.",
    requirements: [
      "Annotate every line or block with its cost and combine them into a final Big O for time and space",
      "Identify at least one built-in call (`includes`, `find`, `shift`, `splice`, spread…) that hides a loop",
      "Rewrite one function to a lower complexity class using a Set, Map or index-based approach",
      "Write a small benchmark that counts operations (not milliseconds) for n = 1,000, 10,000 and 100,000",
    ],
    acceptanceCriteria: [
      "Each function has a complexity comment naming its variables (e.g. n = orders.length)",
      "The rewritten function produces identical output to the original on the same inputs",
      "Operation counts show the expected growth ratio when n increases tenfold",
    ],
    stretchGoals: ["Plot real timings in Node.js with `performance.now()` and compare the curve with your prediction"],
  },
  summary: [
    "Big O describes growth; drop constants and lower-order terms, and keep separate variables for separate inputs.",
    "Sequential code adds, nested code multiplies, halving loops are logarithmic.",
    "Space complexity includes data structures you allocate and the recursion stack.",
    "Amortized analysis explains why dynamic arrays and resizing hash maps are fast on average.",
    "Use input limits to pick a target complexity before writing any code.",
  ],
};

export default complexityAnalysis;
