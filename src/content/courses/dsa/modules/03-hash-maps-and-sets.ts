import type { Module } from "@/types/content";
import mapsAndSets from "../lessons/hash-maps-and-sets/maps-and-sets";
import hashMapInternals from "../lessons/hash-maps-and-sets/hash-map-internals";

const hashMapsAndSets: Module = {
  slug: "hash-maps-and-sets",
  title: "Hash Maps and Sets",
  level: "beginner",
  introduction: `Hash maps and sets are the most frequently used tools for making code fast: they answer "where is this key?" and "have I seen this?" in O(1) average time. This module first applies JavaScript's \`Map\` and \`Set\` to counting, grouping and seen-before problems, then opens the box: hash functions, collisions, chaining, open addressing, load factor and resizing, ending with two implementations you build yourself.`,
  objectives: [
    "Use Map and Set idiomatically and avoid object-as-map pitfalls",
    "Recognise counting, grouping and seen-before patterns in problems",
    "Implement a hash map with separate chaining and resizing",
    "Implement open addressing with linear probing and tombstones",
    "Explain average vs worst-case hash table performance",
  ],
  lessons: [mapsAndSets, hashMapInternals],
  quiz: [
    {
      id: "m03-q1",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "You need to check, for each of 1,000,000 incoming events, whether its id was already processed. Which structure fits best?",
      options: ["An array with `includes`", "A `Set` of processed ids", "A sorted array with `indexOf`", "A string of concatenated ids"],
      answer: 1,
      explanation: "A Set answers membership in O(1) on average; the alternatives scan linearly.",
    },
    {
      id: "m03-q2",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why does a hash table double its capacity when the load factor exceeds a threshold?",
      options: ["To keep iteration order stable", "To keep chains/probe sequences short while making resizing O(1) amortized", "Because hash functions only work with powers of two", "To free memory"],
      answer: 1,
      explanation: "Bounded load keeps operations O(1) on average; geometric growth keeps the total rehashing cost linear.",
    },
    {
      id: "m03-q3",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In JavaScript, `new Map([[{ id: 1 }, 'a']]).get({ id: 1 })` returns 'a'.",
      answer: false,
      explanation: "Object keys are compared by identity; the lookup uses a different object, so the result is `undefined`.",
    },
    {
      id: "m03-q4",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which techniques mitigate hash-flooding denial-of-service attacks? (Select all that apply)",
      options: ["Randomised per-process hash seeds", "Keyed hash functions such as SipHash", "Converting long chains into balanced trees", "Using a smaller load factor only"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "If attackers can make all keys collide, a lower load factor does not help."],
      explanation: "Attackers need predictable collisions; seeds and keyed hashes remove predictability, and tree-ified buckets cap the damage at O(log n).",
    },
    {
      id: "m03-q5",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const m = new Map();\nfor (const w of ["b", "a", "b"]) m.set(w, (m.get(w) ?? 0) + 1);\nconsole.log([...m]);` },
      options: ["[ [ 'a', 1 ], [ 'b', 2 ] ]", "[ [ 'b', 2 ], [ 'a', 1 ] ]", "[ 'b', 'a' ]", "{ b: 2, a: 1 }"],
      answer: 1,
      explanation: "Map iterates in insertion order and spreading yields [key, value] pairs. Updating 'b' does not move it.",
    },
  ],
  assignment: {
    title: "Build and benchmark your own hash map",
    brief: "Turn the chaining hash map from the lesson into a small library with a test suite, then compare it against JavaScript's built-in Map on realistic workloads.",
    requirements: [
      "Support `set`, `get`, `has`, `delete`, `size`, iteration in insertion order and `clear`",
      "Accept string and number keys (normalise numbers to strings or hash them separately)",
      "Resize up at load factor 0.75 and down when it falls below 0.1",
      "Benchmark 1e5 and 1e6 inserts/lookups against `Map` and report operations per second",
    ],
    acceptanceCriteria: [
      "A test suite covers updates, deletes, falsy values, collisions and resizing in both directions",
      "Average bucket length stays below 1 after 1e6 random inserts",
      "A short write-up explains the performance gap with the built-in Map",
    ],
    stretchGoals: ["Add an open-addressing variant with Robin Hood hashing and compare probe-length distributions"],
  },
  summary: [
    "Map/Set provide O(1) average lookups; objects suit fixed-shape records.",
    "Counting, grouping by canonical key and seen-before turn O(n²) searches into O(n).",
    "Hash tables are arrays of buckets indexed by hash mod capacity.",
    "Chaining and open addressing resolve collisions; load factor and doubling keep operations fast.",
  ],
};

export default hashMapsAndSets;
