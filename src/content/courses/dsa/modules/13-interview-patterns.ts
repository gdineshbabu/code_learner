import type { Module } from "@/types/content";
import problemSolvingFramework from "../lessons/interview-patterns/problem-solving-framework";
import intervalsAndBitManipulation from "../lessons/interview-patterns/intervals-and-bit-manipulation";

const interviewPatterns: Module = {
  slug: "interview-patterns",
  title: "Common Interview Patterns",
  level: "advanced",
  introduction: `The capstone module ties the course together. The first lesson gives you a repeatable process for unfamiliar problems: clarify, derive the target complexity from the constraints, map signals in the statement to the patterns from Modules 3–12, start from brute force, optimise, and test deliberately. The second lesson adds two pattern families that appear constantly but did not fit elsewhere: interval problems (merge, insert, sweep line) and bit manipulation (XOR tricks, masks as sets, JavaScript's 32-bit semantics).`,
  objectives: [
    "Apply a structured approach from problem statement to tested solution",
    "Infer the acceptable complexity from input constraints",
    "Recognise which earlier pattern a new problem calls for",
    "Solve interval problems with sorting and sweep lines",
    "Use bitwise operators and masks correctly in JavaScript",
  ],
  lessons: [problemSolvingFramework, intervalsAndBitManipulation],
  quiz: [
    {
      id: "m13-q1",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "\"Given course prerequisites, return a valid order to take all courses.\" Which pattern?",
      options: ["Sliding window", "Topological sort", "Binary search", "Bit manipulation"],
      answer: 1,
      explanation: "Dependencies and ordering are the signal for topological sort (Kahn's algorithm or DFS post-order).",
    },
    {
      id: "m13-q2",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "\"Return the k most frequent words in a stream of 10⁷ words.\" Which combination fits best?",
      options: ["Hash map counts + size-k min-heap", "Sort every word after each insertion", "Union-find", "Backtracking"],
      answer: 0,
      explanation: "Counting is a hash-map job; keeping the top k is a size-k heap, O(n log k) overall.",
    },
    {
      id: "m13-q3",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "With n ≤ 20, an O(2ⁿ · n) solution is usually acceptable.",
      answer: true,
      explanation: "2²⁰ · 20 ≈ 2 · 10⁷ operations, well within about a second.",
    },
    {
      id: "m13-q4",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `[3, 5, 3, 9, 5].reduce((a, x) => a ^ x, 0)` return?",
      options: ["0", "3", "9", "25"],
      answer: 2,
      explanation: "The pairs of 3 and 5 cancel under XOR, leaving 9.",
    },
    {
      id: "m13-q5",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements are true? (Select all that apply)",
      options: [
        "Merging intervals requires sorting by start unless the input is already sorted",
        "The minimum number of meeting rooms equals the maximum number of simultaneously active meetings",
        "`1 << 31` is a positive number in JavaScript",
        "A brute-force solution can serve as a test oracle for an optimised one",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Bitwise results are signed 32-bit: 1 << 31 is -2147483648.", null],
      explanation: "Sorting enables one-pass merging, peak overlap equals rooms needed, and differential testing against brute force is a strong verification technique.",
    },
  ],
  assignment: {
    title: "Mock interview set",
    brief: "Solve a set of six unseen-style problems under realistic conditions, documenting your process for each one: clarifications, constraints-to-complexity reasoning, the pattern chosen and why, brute force, optimised solution, and tests.",
    requirements: [
      "Solve one problem each from: hashing/sliding window, binary search on the answer, heap, graph (BFS or topological sort), dynamic programming, and intervals or bit manipulation",
      "For each problem, write a header comment with the restatement, clarifications, target complexity and pattern signal",
      "Implement a brute-force version and an optimised version for each problem",
      "Write a seeded random differential test comparing the two versions on at least 500 small inputs",
      "Time-box each problem to 45 minutes and record where the time went",
    ],
    acceptanceCriteria: [
      "All optimised solutions pass both the hand-written edge-case tests and the differential tests",
      "Each solution states time and space complexity and at least one trade-off considered",
      "Edge cases (empty input, single element, duplicates, boundaries, no answer) are tested for every problem",
      "A short retrospective lists which signals you missed and which pattern you would now pick first",
    ],
    stretchGoals: [
      "Repeat the set a week later without notes and compare times",
      "Explain one solution aloud in under five minutes, recording yourself, and review the recording for clarity",
    ],
  },
  summary: [
    "A structured process (understand, bound, match, brute force, optimise, implement, test) beats memorising problems.",
    "Constraints imply the target complexity; signals in the statement imply the pattern.",
    "Interval problems: sort by start, merge in one pass, and sweep events to count overlaps.",
    "Bit manipulation: XOR cancellation, masks as small sets, and JavaScript's 32-bit operator semantics.",
    "Verify with dry runs, edge-case categories and differential testing against a brute force.",
  ],
};

export default interviewPatterns;
