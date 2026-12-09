import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "stacks",
  title: "Stacks: LIFO, Bracket Matching and Monotonic Stacks",
  level: "intermediate",
  minutes: 45,
  summary: "Use the last-in-first-out stack to match brackets, evaluate expressions, track minimums in O(1) and answer 'next greater element' questions with monotonic stacks.",
  objectives: [
    "Implement a stack and state the cost of push, pop and peek",
    "Recognise problems where the most recent unmatched item matters",
    "Build a min-stack with O(1) getMin",
    "Use a monotonic stack to find the next greater element in O(n)",
  ],
  keyConcepts: ["LIFO", "push / pop / peek", "Call stack", "Bracket matching", "Min stack", "Monotonic stack", "Next greater element"],

  what: `A **stack** is a collection where the **last item added is the first one removed**: Last In, First Out (**LIFO**). Think of a stack of plates: you put plates on top and take them from the top.

It has three core operations, all O(1):

- **push(x)**: put x on top.
- **pop()**: remove and return the top item.
- **peek()** (or top): look at the top item without removing it.

In JavaScript, an array is already a perfect stack: \`push\` and \`pop\` work on the end of the array in O(1) amortized time.`,

  why: `Stacks model anything where you must **return to the most recent unfinished thing**:

- The **call stack** that runs your functions, and the undo history in editors.
- **Parsing**: matching brackets in code and JSON, evaluating arithmetic expressions, HTML tag nesting.
- **Backtracking and DFS**: remembering where to go back to (an explicit stack replaces recursion).
- Browser back buttons, navigation stacks in mobile apps, and the "monotonic stack" trick used in stock-span, histogram and temperature problems.

Recognising the "most recent unmatched item" shape turns many tricky problems into a few lines of code.`,

  how: `An array-backed stack keeps items in insertion order with the top at the **end**:

\`\`\`js
const stack = [];
stack.push(1);          // [1]
stack.push(2);          // [1, 2]
stack.at(-1);           // 2  (peek)
stack.pop();            // 2, stack is [1]
stack.length === 0;     // isEmpty
\`\`\`

Using the **front** of the array (\`unshift\`/\`shift\`) would also be LIFO but O(n) per operation, so always push and pop at the end. A linked list with a head pointer is the other classic implementation: push and pop at the head.

A **monotonic stack** keeps its elements in sorted order (e.g. decreasing). Before pushing x, you pop every element smaller than x; each popped element has just found its *next greater element*: x. Each element is pushed and popped at most once, so the whole scan is O(n).`,

  subtopics: [
    {
      title: "Bracket matching",
      body: `Scan the string. Push every opening bracket. For a closing bracket, the stack's top must be its matching opener; pop it. At the end the stack must be empty. The stack works because the **most recently opened** bracket must be the **first closed**: exactly LIFO.`,
    },
    {
      title: "Min stack: O(1) minimum",
      body: `To answer "what is the minimum?" in O(1) while still supporting pop, store alongside each element the minimum **at the time it was pushed**: push \`[x, Math.min(x, currentMin)]\`. Popping restores the previous minimum automatically. An alternative uses a second stack that only receives values ≤ its top.`,
      code: {
        language: "javascript",
        code: `const stack = [];
function push(x) {
  const min = stack.length ? Math.min(x, stack.at(-1)[1]) : x;
  stack.push([x, min]);
}
const getMin = () => stack.at(-1)[1];`,
      },
    },
    {
      title: "Monotonic stacks",
      body: `A monotonic **decreasing** stack (top is the smallest) answers "next greater element to the right" for every index in one pass. A monotonic **increasing** stack answers "next smaller element". Storing **indices** instead of values lets you compute distances (e.g. "how many days until a warmer temperature"). Typical problems: daily temperatures, stock span, largest rectangle in a histogram, trapping rain water.`,
    },
    {
      title: "Explicit stack instead of recursion",
      body: `Recursion uses the engine's call stack, which is limited (around 10,000 frames). Any recursive algorithm can be rewritten with your own array-based stack on the heap, which can hold millions of items. This is how production parsers and DFS over huge graphs avoid stack overflows.`,
    },
  ],

  syntax: {
    body: "A minimal Stack class wrapping an array.",
    code: {
      language: "javascript",
      code: `class Stack {
  #items = [];
  push(x) { this.#items.push(x); }       // O(1) amortized
  pop() { return this.#items.pop(); }    // O(1); undefined when empty
  peek() { return this.#items.at(-1); }  // O(1)
  get size() { return this.#items.length; }
  isEmpty() { return this.#items.length === 0; }
}`,
    },
  },

  examples: [
    {
      id: "stack-basics",
      title: "LIFO order in action",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const stack = [];
for (const page of ["home", "products", "item-42"]) stack.push(page);
console.log("top:", stack.at(-1));
while (stack.length > 0) {
  console.log("back to", stack.pop());
}
console.log(stack.pop());`,
      expectedOutput: `top: item-42
back to item-42
back to products
back to home
undefined`,
      explanation: "Items come out in reverse order of insertion. Popping an empty array returns `undefined` rather than throwing, so check `length` when emptiness matters.",
    },
    {
      id: "rpn",
      title: "Evaluating Reverse Polish Notation",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function evalRPN(tokens) {
  const stack = [];
  const ops = {
    "+": (a, b) => a + b,
    "-": (a, b) => a - b,
    "*": (a, b) => a * b,
    "/": (a, b) => Math.trunc(a / b),
  };
  for (const t of tokens) {
    if (t in ops) {
      const b = stack.pop(); // right operand is on top
      const a = stack.pop();
      stack.push(ops[t](a, b));
    } else {
      stack.push(Number(t));
    }
  }
  return stack.pop();
}

console.log(evalRPN(["2", "1", "+", "3", "*"]));         // (2 + 1) * 3
console.log(evalRPN(["4", "13", "5", "/", "+"]));        // 4 + 13 / 5
console.log(evalRPN(["10", "6", "9", "3", "+", "-11", "*", "/", "*", "17", "+", "5", "+"]));`,
      expectedOutput: `9
6
22`,
      explanation: "Postfix notation needs no parentheses: operands are pushed, and each operator pops its two operands and pushes the result. The order matters for `-` and `/`: the first pop is the right operand. Compilers and calculators convert infix to postfix (shunting-yard algorithm) for exactly this reason.",
    },
    {
      id: "next-greater",
      title: "Next greater element with a monotonic stack",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function nextGreater(nums) {
  const result = new Array(nums.length).fill(-1);
  const stack = []; // indices whose next greater is not found yet (values decreasing)
  for (let i = 0; i < nums.length; i++) {
    while (stack.length && nums[stack.at(-1)] < nums[i]) {
      result[stack.pop()] = nums[i];
    }
    stack.push(i);
  }
  return result;
}

console.log(nextGreater([2, 1, 2, 4, 3]));
console.log(nextGreater([5, 4, 3]));`,
      expectedOutput: `[ 4, 2, 4, -1, -1 ]
[ -1, -1, -1 ]`,
      explanation: "The stack holds indices still waiting for a greater value, in decreasing value order. When a larger value arrives, it resolves every smaller waiting index. Each index is pushed once and popped at most once: O(n) total even though there is a loop inside a loop.",
    },
    {
      id: "undo",
      title: "Real-world: undo/redo with two stacks",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `class Editor {
  constructor() {
    this.text = "";
    this.undoStack = [];
    this.redoStack = [];
  }
  type(chars) {
    this.undoStack.push(this.text);
    this.redoStack.length = 0; // a new edit invalidates redo history
    this.text += chars;
  }
  undo() {
    if (!this.undoStack.length) return;
    this.redoStack.push(this.text);
    this.text = this.undoStack.pop();
  }
  redo() {
    if (!this.redoStack.length) return;
    this.undoStack.push(this.text);
    this.text = this.redoStack.pop();
  }
}

const ed = new Editor();
ed.type("Hello");
ed.type(", world");
ed.undo();
console.log(JSON.stringify(ed.text));
ed.redo();
console.log(JSON.stringify(ed.text));
ed.undo();
ed.type("!");
ed.redo(); // nothing to redo
console.log(JSON.stringify(ed.text));`,
      expectedOutput: `"Hello"
"Hello, world"
"Hello!"`,
      explanation: "Undo pops the previous state and pushes the current one onto the redo stack; redo does the reverse. Any new edit clears the redo stack. Real editors store compact *operations* (insert/delete ranges) instead of full snapshots, but the two-stack structure is the same.",
    },
  ],

  visualization: {
    id: "dsa-stack-queue",
    caption: "Push and pop items on the stack and watch the top pointer move. Compare with the queue view: a stack removes the newest item, a queue the oldest.",
  },

  internals: `### Array-backed stacks in V8

\`push\` writes into the backing store and grows it geometrically when full; \`pop\` decrements the length and clears the slot. Both are O(1) amortized, and because the array stays packed, they compile to a few machine instructions in optimised code.

### The call stack is a stack

Each function call pushes a frame (arguments, locals, return address); \`return\` pops it. That is why recursion and explicit stacks are interchangeable: converting recursion to iteration means pushing the "frames" you would have created onto your own array. Engines limit the native call stack to roughly 1 MB (in V8, about 10,000 frames, depending on frame size), whereas a heap-allocated array can hold millions of entries.

### Amortized analysis of monotonic stacks

The inner \`while\` loop looks quadratic, but use the **accounting method**: every index is pushed exactly once and popped at most once, so across the whole run there are at most n pops. Total work is O(n) + O(n) = O(n). This "each element enters and leaves once" argument recurs in sliding windows and two-pointer algorithms.`,

  mistakes: [
    {
      title: "Popping without checking for empty",
      explanation: "`[].pop()` returns `undefined`. In bracket matching, a closing bracket with an empty stack must fail immediately; otherwise `undefined !== '('` hides the real reason or causes subtle bugs with falsy values.",
      wrong: { language: "javascript", code: `if (stack.pop() !== pairs[ch]) return false; // works, but by accident` },
      right: { language: "javascript", code: `if (stack.length === 0 || stack.pop() !== pairs[ch]) return false;` },
    },
    {
      title: "Using shift/unshift for a stack",
      explanation: "Operating on the front of an array is O(n) per call. Always use the end of the array as the top of the stack.",
    },
    {
      title: "Forgetting to check the stack is empty at the end",
      explanation: "For bracket matching, `\"(()\"` never fails during the scan; it only fails because an opener is left on the stack. Return `stack.length === 0`, not `true`.",
      wrong: { language: "javascript", code: `for (const ch of s) { /* ... */ }\nreturn true;` },
      right: { language: "javascript", code: `for (const ch of s) { /* ... */ }\nreturn stack.length === 0;` },
    },
  ],

  bestPractices: [
    "Use a plain array with `push`/`pop`/`at(-1)` as a stack in JavaScript.",
    "Store indices, not values, in monotonic stacks when you need positions or distances.",
    "Replace deep recursion with an explicit stack for large inputs.",
    "Wrap the array in a small class when the stack crosses module boundaries, to prevent misuse (e.g. random access).",
    "Look for 'most recent unmatched' or 'next greater/smaller' wording as a signal to use a stack.",
  ],

  interview: [
    {
      question: "How do you check if a string of brackets is balanced?",
      answer: "Scan left to right with a stack. Push opening brackets; on a closing bracket, check the stack is non-empty and its top is the matching opener, then pop. At the end the stack must be empty. O(n) time and O(n) space.",
      level: "beginner",
    },
    {
      question: "Design a stack that returns its minimum in O(1).",
      answer: "Store, with each pushed value, the minimum of the stack at that moment (or keep a second stack of minimums). push computes min(x, previous min); getMin reads the top's stored minimum; pop removes both together, restoring the previous minimum. All operations are O(1).",
      level: "intermediate",
    },
    {
      question: "Why is the monotonic stack solution for next greater element O(n) despite a nested loop?",
      answer: "Every index is pushed once and popped at most once over the entire run. The inner loop's iterations are pops, so their total is bounded by n. Total work is O(n) amortized.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "st-valid-brackets",
      title: "Valid brackets",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`isValid(s)\` that returns \`true\` if every bracket in \`s\` is closed by the same type of bracket in the correct order. \`s\` contains only \`()[]{}\`.

**Constraints**
- 0 ≤ s.length ≤ 10⁵

**Example:** \`isValid("([]{})")\` → \`true\`; \`isValid("(]")\` → \`false\`.`,
      requirements: ["Use a stack", "Reject wrong types, wrong order and unclosed brackets", "An empty string is valid"],
      input: `isValid("([]{})")`,
      expectedOutput: "true",
      starter: `function isValid(s) {
  return true;
}
`,
      hints: [
        "The most recently opened bracket must be closed first. Which data structure gives you the most recent item?",
        "Push openers. For a closer, compare it with the popped opener using a map like `{ ')': '(', ']': '[', '}': '{' }`.",
        "Fail immediately when the stack is empty at a closer, and require an empty stack at the end.",
      ],
      tests: [
        { description: "nested and sequential", call: `isValid("([]{})")`, expected: true },
        { description: "wrong type", call: `isValid("(]")`, expected: false },
        { description: "wrong order", call: `isValid("([)]")`, expected: false },
        { description: "unclosed opener", call: `isValid("((")`, expected: false, hidden: true },
        { description: "closer first", call: `isValid("){")`, expected: false, hidden: true },
        { description: "empty and deep nesting", call: `[isValid(""), isValid("(".repeat(50000) + ")".repeat(50000))]`, expected: [true, true], hidden: true },
      ],
      solution: `function isValid(s) {
  const openerFor = { ")": "(", "]": "[", "}": "{" };
  const stack = [];
  for (const ch of s) {
    if (ch in openerFor) {
      if (stack.length === 0 || stack.pop() !== openerFor[ch]) return false;
    } else {
      stack.push(ch);
    }
  }
  return stack.length === 0;
}`,
      explanation: "Each opener waits on the stack until its closer arrives; the LIFO order enforces proper nesting. **Time:** O(n). **Space:** O(n) in the worst case (all openers).",
    },
    {
      kind: "code",
      id: "st-min-stack",
      title: "Min stack",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`class MinStack\` with **O(1)** \`push(x)\`, \`pop()\` (returns the removed value or \`undefined\`), \`top()\` (or \`undefined\`), \`getMin()\` (or \`undefined\` when empty) and a \`size\` getter.

**Constraints**
- Up to 10⁵ operations; values are any numbers, including duplicates and negatives.
- \`getMin\` must not scan the stack.`,
      requirements: ["All operations O(1)", "Duplicates of the minimum are handled correctly", "Empty stack returns undefined"],
      input: "const s = new MinStack(); s.push(3); s.push(1); s.push(2); s.getMin()",
      expectedOutput: "1",
      starter: `class MinStack {
  constructor() {
    this.items = [];
  }
  push(x) {
    this.items.push(x);
  }
  pop() {
    return this.items.pop();
  }
  top() {
    return this.items.at(-1);
  }
  getMin() {
    return Math.min(...this.items); // O(n): not allowed
  }
  get size() {
    return this.items.length;
  }
}
`,
      hints: [
        "When an element is popped, the minimum must revert to what it was before that element was pushed. Where can you remember that?",
        "Store pairs `[value, minSoFar]`; `minSoFar` for a new element is `Math.min(value, previous minSoFar)`.",
        "`getMin()` returns the top pair's `minSoFar`; check for empty first.",
      ],
      tests: [
        { description: "min tracks pushes and pops", call: "(() => { const s = new MinStack(); s.push(3); s.push(1); s.push(2); const a = s.getMin(); s.pop(); s.pop(); return [a, s.getMin(), s.top(), s.size]; })()", expected: [1, 3, 3, 1] },
        { description: "duplicate minimums", call: "(() => { const s = new MinStack(); s.push(2); s.push(1); s.push(1); s.pop(); return s.getMin(); })()", expected: 1 },
        { description: "empty stack", call: "(() => { const s = new MinStack(); return [s.pop() === undefined, s.top() === undefined, s.getMin() === undefined]; })()", expected: [true, true, true] },
        { description: "negatives", call: "(() => { const s = new MinStack(); [-2, 0, -3].forEach((x) => s.push(x)); const a = s.getMin(); s.pop(); return [a, s.getMin()]; })()", expected: [-3, -2], hidden: true },
        { description: "100,000 pushes then getMin many times is fast", call: "(() => { const s = new MinStack(); for (let i = 100000; i > 0; i--) s.push(i); let total = 0; for (let i = 0; i < 100000; i++) total += s.getMin(); for (let i = 0; i < 99999; i++) s.pop(); return [total, s.getMin()]; })()", expected: [100000, 100000], hidden: true },
      ],
      solution: `class MinStack {
  constructor() {
    this.items = []; // [value, minAtThisLevel]
  }
  push(x) {
    const min = this.items.length ? Math.min(x, this.items.at(-1)[1]) : x;
    this.items.push([x, min]);
  }
  pop() {
    const pair = this.items.pop();
    return pair ? pair[0] : undefined;
  }
  top() {
    return this.items.length ? this.items.at(-1)[0] : undefined;
  }
  getMin() {
    return this.items.length ? this.items.at(-1)[1] : undefined;
  }
  get size() {
    return this.items.length;
  }
}`,
      explanation: "Each level of the stack remembers the minimum of itself and everything below. Popping a level exposes the previous level's minimum, so no recomputation is needed. **Time:** O(1) for every operation. **Space:** O(n), twice the values in the worst case. (The starter's `Math.min(...items)` is O(n) per call and would take ~10¹⁰ steps on the hidden test; spreading 100,000 arguments can also exceed engine argument limits.)",
    },
    {
      kind: "code",
      id: "st-daily-temperatures",
      title: "Daily temperatures (monotonic stack)",
      difficulty: "hard",
      language: "javascript",
      prompt: `Given daily temperatures, write \`dailyTemperatures(temps)\` returning an array \`answer\` where \`answer[i]\` is the number of days after day i until a **strictly warmer** temperature. If there is no warmer future day, use \`0\`.

**Constraints**
- 1 ≤ temps.length ≤ 10⁵, 30 ≤ temps[i] ≤ 100
- O(n²) is too slow for the hidden tests.

**Example:** \`dailyTemperatures([73, 74, 75, 71, 69, 72, 76, 73])\` → \`[1, 1, 4, 2, 1, 1, 0, 0]\`.`,
      requirements: ["O(n) time with a monotonic stack of indices", "Strictly warmer only", "0 when no warmer day exists"],
      input: "dailyTemperatures([73, 74, 75, 71, 69, 72, 76, 73])",
      expectedOutput: "[1, 1, 4, 2, 1, 1, 0, 0]",
      starter: `function dailyTemperatures(temps) {
  return temps.map(() => 0);
}
`,
      hints: [
        "For each day, you want the *next greater* element to its right. Which stack pattern solves that?",
        "Keep a stack of indices of days still waiting for a warmer day; their temperatures are non-increasing from bottom to top.",
        "For each day i, while `temps[i] > temps[stack.at(-1)]`, pop index j and set `answer[j] = i - j`. Then push i.",
      ],
      tests: [
        { description: "example", call: "dailyTemperatures([73, 74, 75, 71, 69, 72, 76, 73])", expected: [1, 1, 4, 2, 1, 1, 0, 0] },
        { description: "strictly increasing", call: "dailyTemperatures([30, 40, 50, 60])", expected: [1, 1, 1, 0] },
        { description: "equal temperatures are not warmer", call: "dailyTemperatures([50, 50, 51])", expected: [2, 1, 0] },
        { description: "single day", call: "dailyTemperatures([70])", expected: [0], hidden: true },
        { description: "100,000 days of repeating cool-down cycles, then one hot day", call: "(() => { const t = Array.from({ length: 99999 }, (_, i) => 99 - (i % 60)); t.push(100); const r = dailyTemperatures(t); return [r[0], r[1], r[59], r[99998]]; })()", expected: [99999, 59, 1, 1], hidden: true },
      ],
      solution: `function dailyTemperatures(temps) {
  const answer = new Array(temps.length).fill(0);
  const stack = []; // indices with non-increasing temperatures
  for (let i = 0; i < temps.length; i++) {
    while (stack.length && temps[i] > temps[stack.at(-1)]) {
      const j = stack.pop();
      answer[j] = i - j;
    }
    stack.push(i);
  }
  return answer;
}`,
      explanation: "Each day waits on the stack until a strictly warmer day arrives, which pops it and records the distance. Days never resolved keep the default 0. Equal temperatures do not pop (strict `>`). **Time:** O(n) amortized, each index is pushed and popped at most once. **Space:** O(n) for the stack in the worst case (a decreasing sequence).",
    },
  ],

  quiz: [
    {
      id: "st-q1",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const s = [];\ns.push(1); s.push(2); s.pop(); s.push(3);\nconsole.log(s.pop() + s.pop());` },
      options: ["3", "4", "5", "NaN"],
      answer: 1,
      explanation: "After the operations the stack is [1, 3]. Popping gives 3 then 1: 3 + 1 = 4.",
    },
    {
      id: "st-q2",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which problem is the best fit for a monotonic stack?",
      options: ["Find the k-th smallest element", "For each element, find the next element to its right that is larger", "Check if a key exists", "Process tasks in arrival order"],
      answer: 1,
      explanation: "Next greater/smaller element is the canonical monotonic stack problem. Arrival order is a queue; membership is a set.",
    },
    {
      id: "st-q3",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Using `unshift` to push and `shift` to pop gives a correct but O(n)-per-operation stack.",
      answer: true,
      explanation: "It is still LIFO, but every operation moves all elements. Use `push`/`pop` at the end instead.",
    },
    {
      id: "st-q4",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`isValid(\"(((\")` returns `true` with this implementation. What is missing?",
      code: { language: "javascript", code: `function isValid(s) {\n  const st = [];\n  for (const c of s) {\n    if (c === "(") st.push(c);\n    else if (st.pop() !== "(") return false;\n  }\n  return true;\n}` },
      options: ["It should use a queue", "It must return `st.length === 0` at the end", "It should check `c === ')'` first", "Nothing; the input is valid"],
      answer: 1,
      explanation: "Unclosed openers remain on the stack. The final check must require an empty stack.",
    },
  ],

  recap: [
    "A stack is LIFO with O(1) push, pop and peek; arrays are stacks via push/pop at the end.",
    "Stacks fit 'most recent unmatched' problems: brackets, parsing, undo, DFS.",
    "A min stack stores the running minimum with each element for O(1) getMin.",
    "Monotonic stacks find next greater/smaller elements in O(n) amortized.",
    "Explicit stacks replace recursion when depth could overflow the call stack.",
  ],

  flashcards: [
    { id: "st-fc1", kind: "definition", front: "LIFO", back: "Last In, First Out: the most recently added item is removed first." },
    { id: "st-fc2", kind: "concept", front: "Min stack trick", back: "Push `[x, min(x, currentMin)]`; the top pair always holds the current minimum." },
    { id: "st-fc3", kind: "interview", front: "Monotonic stack complexity argument", back: "Each index is pushed once and popped at most once → O(n) total." },
    { id: "st-fc4", kind: "syntax", front: "Peek at the top of an array-based stack", back: "`stack.at(-1)` (or `stack[stack.length - 1]`)" },
  ],

  references: [
    { label: "MDN: Array.prototype.push", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/push" },
    { label: "Algorithms, 4th ed.: Bags, Queues and Stacks", url: "https://algs4.cs.princeton.edu/13stacks/" },
    { label: "cp-algorithms: Minimum stack / Minimum queue", url: "https://cp-algorithms.com/data_structures/stack_queue_modification.html" },
  ],
};

export default lesson;
