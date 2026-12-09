import type { Module } from "@/types/content";
import conditionals from "../lessons/control-flow/conditionals";
import loops from "../lessons/control-flow/loops";
import nestedLoopsAndOptimization from "../lessons/control-flow/nested-loops-and-optimization";

const controlFlow: Module = {
  slug: "control-flow",
  title: "Control Flow",
  level: "beginner",
  introduction: `Control flow decides **which** statements run and **how many times**. This module covers branching with \`if/else\`, guard clauses, \`switch\` and lookup tables; repetition with \`for\`, \`while\` and \`do/while\`; steering loops with \`break\`, \`continue\` and labels; and finally nested loops, their quadratic cost, and the loop optimisations that make a real difference in production.`,
  objectives: [
    "Choose between if/else, guard clauses, switch and lookup tables for a branching problem",
    "Write for, while and do/while loops and control them with break, continue and labels",
    "Avoid off-by-one errors, infinite loops and accidental switch fall-through",
    "Recognise O(n²) nested loops and rewrite them with Set/Map lookups and early exit",
  ],
  lessons: [conditionals, loops, nestedLoopsAndOptimization],
  quiz: [
    {
      id: "m3-switch-coercion",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A route handler does `switch (req.query.page) { case 1: ... }`, but the case never runs for `?page=1`. Why?",
      options: [
        "Query parameters are strings and switch compares with strict equality",
        "switch only works with strings",
        "case 1 needs a break",
        "switch evaluates its expression once per case",
      ],
      answer: 0,
      optionNotes: [null, "switch works with any value type.", "A missing break causes fall-through, not a missed match.", "The expression is evaluated exactly once."],
      explanation: "`\"1\" === 1` is false. Convert with `Number(req.query.page)` before switching, or use string cases.",
    },
    {
      id: "m3-loop-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `let s = "";\nfor (let i = 0; i < 5; i++) {\n  if (i === 1) continue;\n  if (i === 3) break;\n  s += i;\n}\nconsole.log(s);` },
      options: ["02", "0234", "023", "0"],
      answer: 0,
      explanation: "0 is appended, 1 is skipped, 2 is appended, and at 3 the loop exits.",
    },
    {
      id: "m3-do-while",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A `while` loop whose condition is false at the start never runs its body, but a `do/while` loop runs it once.",
      answer: true,
      explanation: "`while` checks before each iteration; `do/while` checks after, so its body runs at least once.",
    },
    {
      id: "m3-complexity",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "You must mark which of 50,000 products are in a user's 20,000-item wishlist. Which approach scales best?",
      options: [
        "For each product, `wishlist.includes(product.id)`",
        "Nested for loops comparing every product with every wishlist item",
        "Build `new Set(wishlist)` once, then `set.has(product.id)` for each product",
        "Sort both arrays on every product",
      ],
      answer: 2,
      explanation: "Options A and B are O(n·m), about a billion comparisons. Building a Set is O(m) and each lookup O(1), so the whole job is O(n + m).",
    },
    {
      id: "m3-features",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements are true? (Select all that apply)",
      options: [
        "`break` inside a nested loop exits only the innermost loop unless a label is used",
        "`for...in` is the recommended way to iterate array values",
        "`let` in a for-loop header gives each iteration its own binding",
        "`continue` in a for loop still runs the update expression",
      ],
      answers: [0, 2, 3],
      explanation: "`for...in` iterates string keys (including inherited ones) and is not meant for arrays; use `for...of`. The other three statements are correct.",
    },
    {
      id: "m3-falsy-condition",
      format: "text",
      category: "output",
      difficulty: "easy",
      prompt: "What does `if (\"0\") console.log(\"yes\"); else console.log(\"no\");` print?",
      accepted: ["yes", "\"yes\""],
      explanation: "`\"0\"` is a non-empty string, which is truthy. Only the empty string is a falsy string.",
    },
  ],
  assignment: {
    title: "Build a seat-booking engine",
    brief: "Implement the core logic of a small cinema seat-booking system using only the control-flow tools from this module. Seats are stored as an array of strings such as `[\"..##.\", \".....\"]` where `#` is taken. Write functions to validate requests, find seats and summarise occupancy, then test them with representative inputs printed to the console.",
    requirements: [
      "`validateRequest(req)` uses guard clauses to reject missing rows, non-integer or non-positive seat counts, and unknown ticket types (use a lookup table of ticket prices: `standard`, `student`, `vip`)",
      "`findAdjacent(seats, count)` uses nested loops to return the first `[row, col]` where `count` free seats are adjacent in the same row, exiting both loops as soon as a match is found",
      "`occupancy(seats)` returns `{ taken, free, fullRows }` in a single pass over all cells",
      "`priceFor(type, count)` uses a `switch` with grouped cases for discounts (e.g. student and senior share one rate)",
      "A `do/while` loop simulates booking groups until a group cannot be seated, with a maximum iteration cap",
    ],
    acceptanceCriteria: [
      "Unknown ticket types such as `\"toString\"` are rejected (no inherited-property lookups)",
      "`findAdjacent` never returns seats that span two rows and returns `null` when nothing fits",
      "No loop can run forever: every unbounded loop has a cap",
      "No `switch` case falls through unintentionally (intentional fall-through is commented)",
      "The code contains no `includes`/`find` calls inside loops over the seat grid",
    ],
    stretchGoals: [
      "Return the best adjacent block (closest to the centre of the middle row) instead of the first",
      "Count operations for a 200 × 200 grid and show the algorithm is O(rows × cols)",
    ],
  },
  summary: [
    "if/else runs the first truthy branch; conditions are converted with ToBoolean, so be explicit when 0 or \"\" are valid.",
    "Guard clauses keep the happy path flat; lookup tables replace branches that only map keys to values.",
    "switch matches with ===, falls through until break/return/throw, and shares one block across cases.",
    "for, while and do/while differ in when the condition is checked; break, continue and labels steer them.",
    "Nested loops multiply work; replacing inner searches with Set/Map lookups and exiting early are the optimisations that matter.",
  ],
};

export default controlFlow;
