import type { Course } from "@/types/content";
import complexityAnalysis from "./modules/01-complexity-analysis";
import arraysAndStrings from "./modules/02-arrays-and-strings";
import hashMapsAndSets from "./modules/03-hash-maps-and-sets";
import linkedLists from "./modules/04-linked-lists";
import stacksQueuesAndDeques from "./modules/05-stacks-queues-and-deques";
import recursionAndBacktracking from "./modules/06-recursion-and-backtracking";
import sortingAndSearching from "./modules/07-sorting-and-searching";
import arrayTechniques from "./modules/08-array-techniques";
import treesAndBsts from "./modules/09-trees-and-bsts";
import heapsAndTries from "./modules/10-heaps-and-tries";
import graphs from "./modules/11-graphs";
import greedyAndDynamicProgramming from "./modules/12-greedy-and-dynamic-programming";
import interviewPatterns from "./modules/13-interview-patterns";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "dsa",
  title: "Data Structures and Algorithms",
  shortTitle: "DSA",
  icon: "binary",
  category: "cs-fundamentals",
  tagline: "Complexity analysis, core data structures and interview problem-solving patterns.",
  description: "Data structures organise data; algorithms process it. Knowing their trade-offs lets you write code that scales and solve interview problems systematically.",
  prerequisites: ["javascript"],
  objectives: [
      "Analyse time and space complexity with Big O",
      "Implement arrays, linked lists, stacks, queues, hash maps, trees, heaps, tries and graphs",
      "Apply sorting, searching, recursion and backtracking",
      "Recognise patterns: two pointers, sliding window, prefix sums, binary search",
      "Solve problems with greedy algorithms and dynamic programming"
  ],
  introduction: "Every problem has a statement, hints, test cases and a solution with explanation. Visualisations animate sorting, searching, trees and graph traversals step by step.",
  applications: ["Technical interviews","Performance-critical code","Search, routing and recommendation systems"],
  modules: [
    complexityAnalysis,
    arraysAndStrings,
    hashMapsAndSets,
    linkedLists,
    stacksQueuesAndDeques,
    recursionAndBacktracking,
    sortingAndSearching,
    arrayTechniques,
    treesAndBsts,
    heapsAndTries,
    graphs,
    greedyAndDynamicProgramming,
    interviewPatterns,
  ],
  projects: [],
  references: [{"label":"Introduction to Algorithms (CLRS)","url":"https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/"}],
};

export default course;
