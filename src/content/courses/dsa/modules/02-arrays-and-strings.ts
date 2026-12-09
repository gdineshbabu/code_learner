import type { Module } from "@/types/content";
import arrays from "../lessons/arrays-and-strings/arrays";
import strings from "../lessons/arrays-and-strings/strings";

const arraysAndStrings: Module = {
  slug: "arrays-and-strings",
  title: "Arrays and Strings",
  level: "beginner",
  introduction: `Arrays and strings are the raw material of almost every algorithm. This module explains how they are laid out in memory, what each operation really costs in a JavaScript engine, and the in-place techniques (read/write pointers, prefix/suffix passes, boundary traversal, expand-around-center) that turn naive O(n²) solutions into single passes.`,
  objectives: [
    "Predict the cost of common array and string operations",
    "Modify arrays in place with O(1) extra space",
    "Traverse matrices safely, including spiral and rotation patterns",
    "Handle Unicode correctly and count characters with frequency tables",
  ],
  lessons: [arrays, strings],
  quiz: [
    {
      id: "m02-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which operation is O(1) on both arrays and strings in JavaScript?",
      options: ["Reading the element/character at index i", "Inserting at index 0", "Finding a value", "Reversing"],
      answer: 0,
      explanation: "Index access is constant time for both. Inserting, searching and reversing all touch O(n) elements.",
    },
    {
      id: "m02-q2",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You must remove all expired sessions from an array of 1,000,000 sessions as fast as possible, and the order of the rest must stay the same. What do you use?",
      options: ["`splice` each expired session inside a for loop", "A read/write pointer compaction or `filter`", "`delete sessions[i]`", "Sort by expiry then `shift`"],
      answer: 1,
      optionNotes: ["O(n²) because every splice shifts the tail.", null, "Leaves holes and does not shrink the array.", "Sorting changes order and costs O(n log n)."],
      explanation: "Compaction (or `filter`, which allocates a new array) keeps order and does O(n) work.",
    },
    {
      id: "m02-q3",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`str.slice(i, j)` inside a loop over i is free because strings are immutable.",
      answer: false,
      explanation: "Slicing generally produces a new string of length j − i (V8 may share memory for long slices, but you cannot rely on it and it keeps the parent alive). Inside a loop this adds an O(length) factor.",
    },
    {
      id: "m02-q4",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const m = Array.from({ length: 2 }, () => [0, 0]);\nm[1][0] = 5;\nconsole.log(m[0][0] + m[1][0]);` },
      options: ["0", "5", "10", "NaN"],
      answer: 1,
      explanation: "`Array.from` creates independent rows, so only `m[1][0]` changes: 0 + 5 = 5.",
    },
    {
      id: "m02-q5",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "To compute 'product of all elements except i' without division, combine a prefix product with a ____ product.",
      accepted: ["suffix"],
      explanation: "out[i] = prefix(0..i-1) × suffix(i+1..n-1).",
    },
  ],
  assignment: {
    title: "Text statistics toolkit",
    brief: "Build a small library of array and string utilities for analysing a block of text (e.g. a product review dump), using only single-pass, in-place or frequency-table techniques covered in this module.",
    requirements: [
      "`wordFrequencies(text)` returns the top 10 words with counts, ignoring case and punctuation",
      "`dedupeInPlace(words)` removes duplicates from a sorted array in place and returns the new length",
      "`isPalindromeSentence(s)` ignores case, spaces and punctuation using two indices",
      "`chunk(items, size)` and `rotateMatrix(m)` utilities with documented complexity",
    ],
    acceptanceCriteria: [
      "Each function has a comment stating time and auxiliary space complexity",
      "No `splice`/`shift` calls inside loops; no substring creation inside character scans",
      "Unit tests cover empty input, single element and Unicode (emoji) input",
    ],
    stretchGoals: ["Use `Intl.Segmenter` to count words in a language without spaces, such as Japanese"],
  },
  summary: [
    "Arrays give O(1) indexing and O(1) amortized push/pop; middle insertions and deletions are O(n).",
    "In-place techniques (compaction, swapping, reversing segments) save memory and avoid O(n²) splicing.",
    "Strings are immutable UTF-16 sequences; `length` counts code units.",
    "Frequency tables and index-based scans are the core string-processing tools.",
  ],
};

export default arraysAndStrings;
