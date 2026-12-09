import type { Module } from "@/types/content";
import twoPointers from "../lessons/array-techniques/two-pointers";
import slidingWindow from "../lessons/array-techniques/sliding-window";
import prefixSums from "../lessons/array-techniques/prefix-sums";

const arrayTechniques: Module = {
  slug: "array-techniques",
  title: "Two Pointers, Sliding Window and Prefix Sums",
  level: "intermediate",
  introduction: `Most array and string interview problems ask about **pairs** or **contiguous ranges**, and the brute-force answer enumerates O(n²) of them. This module teaches the three techniques that collapse those searches into linear passes: **two pointers** (move two indices under a rule that never skips an answer), **sliding windows** (maintain the state of a contiguous range incrementally) and **prefix sums** (precompute cumulative totals so any range is one subtraction, and range updates are two writes). You will learn when each applies, the correctness argument behind it, and how to choose between them.`,
  objectives: [
    "Replace O(n²) pair searches with opposite-end or same-direction two pointers",
    "Solve longest/shortest contiguous-range problems with fixed and variable sliding windows",
    "Answer range queries and count target-sum subarrays with prefix sums and hash maps",
    "Apply range updates with difference arrays and rectangle queries with 2D prefix sums",
    "Decide between two pointers, sliding window, prefix sums and hashing from the problem's constraints",
  ],
  lessons: [twoPointers, slidingWindow, prefixSums],
  quiz: [
    {
      id: "m08-q1",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Count subarrays whose sum equals k in an array that contains negative numbers. Which technique is correct and O(n)?",
      options: ["Variable sliding window", "Opposite-end two pointers after sorting", "Prefix sums with a Map of prefix counts", "Binary search on prefix sums"],
      answer: 2,
      optionNotes: [
        "Windows need monotonic validity; negatives break it.",
        "Sorting destroys contiguity.",
        null,
        "Prefix sums are not sorted when values can be negative.",
      ],
      explanation: "A subarray sums to k when two prefixes differ by k; counting earlier prefixes in a Map finds them in O(1) each.",
    },
    {
      id: "m08-q2",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Find the longest substring with at most 2 distinct characters. Which technique fits best?",
      options: ["Prefix sums", "Variable sliding window with a count Map", "Dutch national flag partition", "Merging two sorted arrays"],
      answer: 1,
      explanation: "\"At most 2 distinct\" is monotonic in window size, so expand right and shrink left while the Map has more than 2 keys.",
    },
    {
      id: "m08-q3",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Opposite-end two pointers find a pair with a given sum in O(n) on any array, sorted or not.",
      answer: false,
      explanation: "The decision of which pointer to move relies on sorted order. Unsorted input needs sorting first (O(n log n)) or a hash map.",
    },
    {
      id: "m08-q4",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const a = [2, -1, 3, 4];\nconst P = [0];\nfor (const x of a) P.push(P.at(-1) + x);\nconsole.log(P[4] - P[1], P[3] - P[0]);` },
      options: ["6 4", "8 4", "6 2", "4 6"],
      answer: 0,
      explanation: "P = [0, 2, 1, 4, 8]. P[4] − P[1] = sum(a[1..3]) = −1 + 3 + 4 = 6; P[3] − P[0] = sum(a[0..2]) = 4.",
    },
    {
      id: "m08-q5",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements are true? (Select all that apply)",
      options: [
        "A variable sliding window is O(n) because each pointer moves forward at most n times",
        "A difference array turns k range additions over n elements into O(n + k) work",
        "3Sum with sorting and two pointers runs in O(n log n)",
        "Exactly-K counting can be done as atMost(K) − atMost(K − 1)",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "The outer loop over n elements times an O(n) inner scan is O(n²).", null],
      explanation: "Amortized pointer movement, O(1) difference updates and the at-most subtraction are the core arguments of this module; 3Sum is O(n²).",
    },
    {
      id: "m08-q6",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In the container-with-most-water algorithm, you always move the pointer at the ____ line (one word).",
      accepted: ["shorter", "shortest", "smaller", "lower"],
      explanation: "The shorter line caps the height of every narrower container that uses it, so it can be discarded.",
    },
  ],
  assignment: {
    title: "Metrics toolkit for a time-series dashboard",
    brief: "Build a small library that powers a monitoring dashboard over an array of per-minute request counts (and a parallel array of error counts). Each function must use the technique from this module that gives the best complexity, and you must justify the choice in a comment.",
    requirements: [
      "`rangeTotal(l, r)`: total requests in any minute range in O(1) after O(n) preprocessing (prefix sums)",
      "`busiestWindow(k)`: start minute of the k-minute window with the most requests in O(n) (fixed sliding window)",
      "`longestCalmStreak(maxErrors)`: longest run of minutes whose total errors ≤ maxErrors in O(n) (variable window; error counts are non-negative)",
      "`windowsWithExactErrors(e)`: number of contiguous ranges with exactly e total errors in O(n) (prefix sums + Map)",
      "`applyIncidents(list)`: add a penalty value to every minute covered by each incident [start, end, penalty] in O(n + k) (difference array)",
      "Unit tests for each function, including empty input, single minute and ranges touching both ends",
    ],
    acceptanceCriteria: [
      "Every function has a comment stating its time and space complexity and why the technique applies",
      "All functions agree with a brute-force O(n²) reference implementation on 1,000 random inputs",
      "Processing 10⁶ minutes completes each function in well under one second in Node.js 24",
    ],
    stretchGoals: [
      "Support updates to individual minutes with a Fenwick tree and keep `rangeTotal` at O(log n)",
      "Add `maxInEveryWindow(k)` using the monotonic deque from module 05",
    ],
  },
  summary: [
    "Two pointers need structure (usually sorting) that proves moving a pointer never skips an answer; they run in O(n) with O(1) space.",
    "Sliding windows handle contiguous ranges with monotonic validity: expand right, shrink left while invalid, O(n) amortized.",
    "Prefix sums answer static range queries in O(1); combined with a Map they count exact-sum subarrays even with negatives.",
    "Difference arrays batch range updates; 2D prefix sums answer rectangle queries via inclusion-exclusion.",
    "Pick the technique from the constraints: sorted data → two pointers, contiguous + monotonic → window, exact sums or negatives → prefix sums + hashing.",
  ],
};

export default arrayTechniques;
