import type { Module } from "@/types/content";
import singlyAndDoubly from "../lessons/linked-lists/singly-and-doubly-linked-lists";
import techniques from "../lessons/linked-lists/linked-list-techniques";

const linkedLists: Module = {
  slug: "linked-lists",
  title: "Linked Lists",
  level: "intermediate",
  introduction: `Linked lists trade random access for O(1) insertion and removal at positions you already hold. This module builds singly and doubly linked lists from scratch, then teaches the pointer techniques (dummy nodes, reversal, fast/slow pointers, fixed gaps) that solve most list problems, and finishes with the LRU cache: a hash map and a doubly linked list working together.`,
  objectives: [
    "Implement singly and doubly linked lists with correct head/tail/size bookkeeping",
    "Reverse, merge and splice lists by rewiring pointers safely",
    "Apply fast/slow pointers to find middles and detect cycles",
    "Design an O(1) LRU cache",
  ],
  lessons: [singlyAndDoubly, techniques],
  quiz: [
    {
      id: "m04-q1",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need a cache that evicts the least recently used entry, with O(1) get and put. Which combination works?",
      options: ["Array + binary search", "Hash map + doubly linked list", "Singly linked list alone", "Two stacks"],
      answer: 1,
      explanation: "The map finds nodes in O(1); the doubly linked list reorders and evicts in O(1).",
    },
    {
      id: "m04-q2",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This reversal loop produces a wrong result. Why?",
      code: { language: "javascript", code: `let prev = null, curr = head;\nwhile (curr) {\n  curr.next = prev;\n  prev = curr;\n  curr = curr.next;\n}` },
      options: ["`prev` should start at head", "`curr.next` is overwritten before it is saved, so `curr` moves backwards", "The loop should use `curr.next` as its condition", "Nothing is wrong"],
      answer: 1,
      explanation: "After `curr.next = prev`, `curr.next` points backwards, so the loop stops after one node and the rest of the list is lost. Save `next` first.",
    },
    {
      id: "m04-q3",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A dummy node before the head lets you delete the first real node with the same code as any other node.",
      answer: true,
      explanation: "Every real node then has a predecessor, so `prev.next = prev.next.next` works uniformly.",
    },
    {
      id: "m04-q4",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which problems are naturally solved with fast/slow pointers? (Select all that apply)",
      options: ["Finding the middle node", "Detecting a cycle", "Sorting the list", "Checking if a list is a palindrome in O(1) space"],
      answers: [0, 1, 3],
      explanation: "Middle-finding, cycle detection and the palindrome check (middle + reverse half) all use fast/slow pointers. Sorting uses merge sort, which uses fast/slow only to split.",
    },
  ],
  assignment: {
    title: "Playlist engine",
    brief: "Build a music playlist engine on top of a doubly linked list: users add, remove and reorder songs, skip forward/back, and the app keeps a 'recently played' LRU list of bounded size.",
    requirements: [
      "`Playlist` supports append, insertAfter(songId, newSong), remove(songId), moveToFront(songId) in O(1) using a Map<songId, node>",
      "`next()`/`previous()` move a cursor and wrap around at the ends (circular behaviour)",
      "`RecentlyPlayed` is an LRU of capacity 20 built from scratch",
      "`shuffle()` produces a new order without losing or duplicating songs (Fisher-Yates over node references, then relink)",
    ],
    acceptanceCriteria: [
      "Unit tests cover empty playlists, single songs, removing the current song and wrap-around",
      "No operation except shuffle and toArray walks the whole list",
      "Recently played never exceeds 20 entries and orders them most-recent first",
    ],
    stretchGoals: ["Add undo for the last 10 operations using a stack of inverse operations"],
  },
  summary: [
    "Linked lists give O(1) insert/remove at held positions and O(n) indexed access.",
    "Dummy and sentinel nodes remove head/tail edge cases.",
    "Fast/slow pointers and fixed gaps solve middle, cycle and k-from-end problems in one pass.",
    "Combining a hash map with a doubly linked list yields an O(1) LRU cache.",
  ],
};

export default linkedLists;
