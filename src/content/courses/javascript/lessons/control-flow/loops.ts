import type { Lesson } from "@/types/content";

const loops: Lesson = {
  slug: "loops",
  title: "Loops: for, while, do/while, break and continue",
  level: "beginner",
  minutes: 30,
  summary: "Repeat work with for, while and do/while, control iteration with break, continue and labels, and avoid off-by-one and infinite loops.",
  objectives: [
    "Write for, while and do/while loops and choose the right one for a task",
    "Explain the three clauses of a for loop and the per-iteration binding of let",
    "Use break, continue and labeled statements to control iteration",
    "Choose between for...of and for...in, and avoid off-by-one and infinite loops",
  ],
  keyConcepts: ["for loop", "while loop", "do/while loop", "break", "continue", "Labeled statement", "for...of vs for...in", "Off-by-one error"],

  what: `A **loop** runs a block of code repeatedly while a condition holds. JavaScript has three classic loop statements:

- \`for (init; condition; update)\`: the counting loop, ideal when you know how many iterations you need or need an index.
- \`while (condition)\`: checks the condition **before** each iteration; may run zero times.
- \`do { ... } while (condition)\`: checks **after** each iteration; always runs at least once.

Two statements control a running loop: \`break\` exits it immediately, and \`continue\` skips to the next iteration. Modern JavaScript also has \`for...of\` (iterate the *values* of an iterable such as an array, string, Map or Set) and \`for...in\` (iterate the *keys* of an object).`,

  why: `Programs constantly process collections and repeat until something happens: sum the items in a cart, retry a request until it succeeds, read pages from an API until there are no more, scan a log for the first error. Loops are how you express "do this for each" and "keep going until".

They are also a common source of production incidents. An off-by-one error drops the last record of a report; an infinite loop freezes a browser tab or pins a Node.js server at 100% CPU, blocking every other request because JavaScript runs on a single thread. Knowing precisely when each loop checks its condition and how \`break\`/\`continue\` behave prevents both.`,

  how: `A \`for\` loop runs in a fixed order:

1. Run the **initialiser** once (\`let i = 0\`).
2. Evaluate the **condition**. If falsy, exit the loop.
3. Run the **body**.
4. Run the **update** (\`i++\`), then go back to step 2.

\`while\` is the same without steps 1 and 4: just check, run, repeat. \`do/while\` swaps the order: run the body, then check.

\`break\` jumps to the statement after the loop. \`continue\` jumps to the next check: in a \`for\` loop it runs the **update first**, then the condition; in a \`while\` loop it goes straight to the condition, which is why \`continue\` before an increment in a \`while\` loop can create an infinite loop.

When the initialiser uses \`let\`, the specification creates a **fresh binding of \`i\` for every iteration** (copying the previous value forward). That is why closures created inside a \`for (let ...)\` loop each see their own \`i\`, while with \`var\` they all share one variable.`,

  subtopics: [
    {
      title: "The for loop and per-iteration let bindings",
      body: `All three clauses are optional: \`for (;;)\` is an infinite loop that must be exited with \`break\`. You can also count down, step by more than one, or update several variables.

With \`let\` in the initialiser, each iteration gets its own copy of the loop variable. Callbacks created in the body (timers, event handlers, promises) capture that iteration's value. With \`var\`, there is a single function-scoped variable, and every callback sees its final value. This difference is explored further in the Scope module.`,
      code: {
        language: "javascript",
        code: `for (let i = 10; i > 0; i -= 3) {
  console.log(i); // 10, 7, 4, 1
}

const fns = [];
for (let i = 0; i < 3; i++) fns.push(() => i);
console.log(fns.map((f) => f())); // [ 0, 1, 2 ] (with var: [ 3, 3, 3 ])`,
      },
    },
    {
      title: "while: loop until a condition changes",
      body: `Use \`while\` when you do not know the number of iterations in advance: consuming a queue, walking a linked structure, retrying, or reading until a sentinel value. The body **must** make progress towards making the condition false; otherwise the loop never ends.

A \`while\` loop may run **zero** times if the condition is false at the start, which is usually what you want for "process remaining items".`,
      code: {
        language: "javascript",
        code: `const queue = ["a", "b", "c"];
while (queue.length > 0) {
  const job = queue.shift(); // progress: the queue shrinks
  console.log("processing", job);
}`,
      },
    },
    {
      title: "do/while: run at least once",
      body: `\`do/while\` checks its condition after the body, so the body always runs at least once. This fits "attempt, then decide whether to repeat": retry loops, prompting until valid input, or pagination where you must fetch the first page before you know whether there is a next one.

It is the least common loop in practice; reach for it when the "at least once" semantics are genuinely what you mean, and remember the semicolon after \`while (...)\`.`,
      code: {
        language: "javascript",
        code: `let attempt = 0;
let ok;
do {
  attempt++;
  ok = attempt >= 3; // pretend the 3rd attempt succeeds
} while (!ok && attempt < 5);
console.log(attempt); // 3`,
      },
    },
    {
      title: "break, continue and labeled statements",
      body: `\`break\` exits the innermost enclosing loop (or \`switch\`). \`continue\` ends the current iteration of the innermost loop and moves to the next one. Both are useful for early exit ("found it, stop searching") and for skipping items without an extra level of nesting.

A **label** (\`outer:\`) names a loop so that \`break outer\` or \`continue outer\` can target an *outer* loop from inside a nested one. Labels are legitimate but rare; extracting the nested loop into a function and using \`return\` is often clearer. Note that \`break\` and \`continue\` do **not** work inside \`forEach\` callbacks, because the callback is a separate function, not a loop body.`,
      code: {
        language: "javascript",
        code: `outer: for (const row of [[1, 2], [3, -1], [5, 6]]) {
  for (const n of row) {
    if (n < 0) break outer;   // leave both loops
    if (n % 2 === 0) continue; // skip even numbers
    console.log(n);            // 1, 3
  }
}`,
      },
    },
    {
      title: "for...of vs for...in",
      body: `\`for...of\` iterates the **values** produced by an iterable: arrays, strings (by code point), \`Map\`, \`Set\`, generators, \`arguments\`, NodeLists. It is the default choice for arrays when you do not need the index (use \`array.entries()\` when you do).

\`for...in\` iterates the **enumerable string keys** of an object, *including inherited ones*, as strings. On arrays it yields \`"0"\`, \`"1"\`, … plus any extra enumerable properties, so it is the wrong tool for arrays. For objects, prefer \`Object.keys/values/entries(obj)\` with \`for...of\`, which only include own properties.`,
      code: {
        language: "javascript",
        code: `const arr = ["x", "y"];
for (const v of arr) console.log(v);      // x, y
for (const k in arr) console.log(typeof k); // string, string

const user = { name: "Ada", role: "admin" };
for (const [key, value] of Object.entries(user)) {
  console.log(key, value);
}`,
      },
    },
    {
      title: "Off-by-one errors and infinite loops",
      body: `Arrays are zero-indexed, so a loop over \`arr\` runs while \`i < arr.length\`. Using \`<=\` reads one element past the end (\`undefined\`); starting at \`1\` skips the first element. When writing a loop, check the **first** and **last** iteration explicitly.

Infinite loops come from a condition that never becomes false: forgetting the update, updating the wrong variable, \`continue\` skipping the update in a \`while\` loop, or floating-point conditions like \`x !== 1\` with \`x += 0.1\`. In a browser this freezes the tab; in Node.js it blocks every request. Prefer \`<\`/\`>=\` over \`!==\` in loop conditions, and give retry loops a maximum count.`,
    },
  ],

  syntax: {
    body: "The five loop forms. `break` and `continue` work in all of them.",
    code: {
      language: "javascript",
      code: `for (let i = 0; i < n; i++) { /* index-based */ }

while (condition) { /* checked before each iteration */ }

do { /* runs at least once */ } while (condition);

for (const value of iterable) { /* values of arrays, strings, Maps, Sets */ }

for (const key in object) { /* enumerable string keys, incl. inherited */ }

label: for (...) { for (...) { break label; } }`,
    },
  },

  examples: [
    {
      id: "loop-for-basics",
      title: "Three ways to count",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const temps = [18, 21, 25, 19];

// 1. Classic for: when you need the index
let total = 0;
for (let i = 0; i < temps.length; i++) {
  total += temps[i];
}
console.log("average:", total / temps.length);

// 2. for...of: when you only need values
let max = -Infinity;
for (const t of temps) {
  if (t > max) max = t;
}
console.log("max:", max);

// 3. while: when the stop condition is not a count
let day = 0;
while (day < temps.length && temps[day] < 25) {
  day++;
}
console.log("first day >= 25:", day);`,
      expectedOutput: `average: 20.75
max: 25
first day >= 25: 2`,
      explanation: "Each loop fits a different question. The `for` loop needs `i` to index the array. `for...of` hides the index when you do not need it. The `while` loop stops on a data condition; note the `day < temps.length` check comes first so the loop also stops safely if no day reaches 25.",
    },
    {
      id: "loop-continue-while-trap",
      title: "continue in for vs while",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// In a for loop, continue still runs the update clause (i++)
const odds = [];
for (let i = 0; i < 6; i++) {
  if (i % 2 === 0) continue;
  odds.push(i);
}
console.log(odds);

// In a while loop, continue jumps straight to the condition.
// Incrementing BEFORE continue avoids an infinite loop.
const evens = [];
let j = 0;
while (j < 6) {
  j++;                       // progress first
  if (j % 2 !== 0) continue;
  evens.push(j);
}
console.log(evens);`,
      expectedOutput: `[ 1, 3, 5 ]
[ 2, 4, 6 ]`,
      explanation: "`continue` in a `for` loop jumps to the update (`i++`), then the condition. In a `while` loop there is no update clause, so if `j++` were placed after the `continue`, the loop would stop making progress on the first skipped value and spin forever.",
    },
    {
      id: "loop-let-vs-var",
      title: "let creates a new binding per iteration",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const withLet = [];
for (let i = 0; i < 3; i++) {
  withLet.push(() => i);
}

const withVar = [];
for (var k = 0; k < 3; k++) {
  withVar.push(() => k);
}

console.log(withLet.map((fn) => fn()));
console.log(withVar.map((fn) => fn()));

// The same effect with timers: each callback sees its own i
for (let i = 1; i <= 3; i++) {
  setTimeout(() => console.log("timer", i), 0);
}`,
      expectedOutput: `[ 0, 1, 2 ]
[ 3, 3, 3 ]
timer 1
timer 2
timer 3`,
      explanation: "With `let`, the engine creates a fresh `i` for each iteration and copies the value forward before running the update, so each arrow function closes over a different variable. With `var`, there is a single `k` for the whole function; by the time the functions run, it is 3. The timers run after the synchronous code finishes and still print 1, 2, 3.",
    },
    {
      id: "loop-do-while-pagination",
      title: "do/while for pagination",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Simulated API: returns 2 items per page and a cursor to the next page.
const DATA = ["a", "b", "c", "d", "e"];
async function fetchPage(cursor = 0) {
  const items = DATA.slice(cursor, cursor + 2);
  const next = cursor + 2 < DATA.length ? cursor + 2 : null;
  return { items, next };
}

async function fetchAll() {
  const all = [];
  let cursor = 0;
  let pages = 0;
  do {
    const page = await fetchPage(cursor);
    all.push(...page.items);
    cursor = page.next;
    pages++;
  } while (cursor !== null && pages < 100); // safety cap
  return { all, pages };
}

const result = await fetchAll();
console.log(result.all);
console.log("pages:", result.pages);`,
      expectedOutput: `[ 'a', 'b', 'c', 'd', 'e' ]
pages: 3`,
      explanation: "You must fetch the first page before you know whether a next page exists, which is exactly the \"at least once\" semantics of `do/while`. The `pages < 100` cap is a production habit: if the API ever returns a cursor that never becomes `null`, the loop still terminates instead of hammering the server forever.",
    },
    {
      id: "loop-first-error",
      title: "Real-world: find the first error in a log with break",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const log = [
  "08:00:01 INFO server started",
  "08:00:05 DEBUG cache warmed",
  "",
  "08:01:12 WARN slow query 812ms",
  "08:02:44 ERROR db connection lost",
  "08:02:45 ERROR retry failed",
];

let firstError = null;
let scanned = 0;
for (const line of log) {
  scanned++;
  if (line.trim() === "") continue;            // skip blank lines
  const [time, level, ...rest] = line.split(" ");
  if (level === "DEBUG") continue;             // ignore noise
  if (level === "ERROR") {
    firstError = { time, message: rest.join(" ") };
    break;                                     // stop scanning
  }
}

console.log(firstError);
console.log("lines scanned:", scanned);`,
      expectedOutput: `{ time: '08:02:44', message: 'db connection lost' }
lines scanned: 5`,
      explanation: "`continue` skips lines that are irrelevant without nesting the main logic, and `break` stops as soon as the answer is known, so the sixth line is never examined. On a multi-gigabyte log, early exit is the difference between milliseconds and minutes. Array methods like `find` give the same early exit, but a loop lets you combine skipping, parsing and stopping in one pass.",
    },
  ],

  visualization: {
    id: "js-closure",
    caption: "Compare a `for (let ...)` loop with a `for (var ...)` loop: with `let`, each iteration creates a new environment record that the callback closes over; with `var`, every callback points at the same single variable.",
  },

  internals: `### What the engine does with a loop

- **Bytecode.** A loop compiles to a condition check, a conditional jump out of the loop, the body, and a backward jump (\`JumpLoop\` in V8's Ignition). \`break\` and \`continue\` are just jumps to the loop exit or to the update/condition.
- **On-stack replacement (OSR).** A function that is called once but loops millions of times never gets "hot" by call count. V8 counts back-edges (\`JumpLoop\`), and when a loop is hot it compiles optimised code and **switches to it in the middle of the running loop**, replacing the interpreter frame on the stack. That is why a long loop speeds up after its first iterations.
- **Per-iteration bindings.** The spec (\`CreatePerIterationEnvironment\`) copies \`let\` loop variables into a new environment each iteration. Engines optimise this away when no closure captures the variable, so \`let\` in loops costs nothing in ordinary code.
- **for...of** uses the **iterator protocol**: it calls \`array[Symbol.iterator]()\` and then \`next()\` until \`done: true\`. For plain arrays, optimising compilers inline this into an index-based loop, so it is as fast as a classic \`for\` in hot code. If you \`break\` out of \`for...of\`, the engine calls the iterator's \`return()\` method so generators and other resources can clean up.
- **for...in** must walk the prototype chain and skip shadowed and non-enumerable keys. V8 caches the key list per hidden class ("enum cache"), but \`for...in\` is still slower and semantically riskier than \`Object.keys\`.

> [!WARNING]
> A loop never yields to the event loop on its own. Until it finishes, timers, promise callbacks, network events and (in browsers) rendering all wait.`,

  mistakes: [
    {
      title: "Off-by-one: using <= with length",
      explanation: "Valid indices run from `0` to `length - 1`. `i <= arr.length` performs one extra iteration and reads `undefined`, which often becomes `NaN` in sums.",
      wrong: { language: "javascript", code: `let sum = 0;\nfor (let i = 0; i <= prices.length; i++) {\n  sum += prices[i]; // last iteration adds undefined → NaN\n}` },
      right: { language: "javascript", code: `let sum = 0;\nfor (let i = 0; i < prices.length; i++) {\n  sum += prices[i];\n}` },
    },
    {
      title: "Using for...in to iterate an array",
      explanation: "`for...in` yields string keys, includes inherited enumerable properties and is not meant for ordered iteration. Use `for...of` (or `entries()` when you need the index).",
      wrong: { language: "javascript", code: `for (const i in scores) {\n  total += scores[i];\n  console.log(i + 1); // "01", "11"…: i is a string\n}` },
      right: { language: "javascript", code: `for (const [i, score] of scores.entries()) {\n  total += score;\n  console.log(i + 1); // 1, 2…\n}` },
    },
    {
      title: "Expecting break or continue to work in forEach",
      explanation: "`forEach` calls a function per element; `break` inside it is a SyntaxError, and `return` only ends the current callback. Use `for...of` when you need early exit, or `some`/`find`/`every` which stop on their own.",
      wrong: { language: "javascript", code: `users.forEach((u) => {\n  if (u.banned) break; // SyntaxError: Illegal break statement\n});` },
      right: { language: "javascript", code: `for (const u of users) {\n  if (u.banned) break;\n}` },
    },
    {
      title: "Floating-point or != conditions that never become false",
      explanation: "`0.1 * 3` is `0.30000000000000004`, so a condition like `x !== 0.3` may never be false. Use ordered comparisons (`<`, `>=`) or integer counters.",
      wrong: { language: "javascript", code: `for (let x = 0; x !== 1; x += 0.1) { /* infinite */ }` },
      right: { language: "javascript", code: `for (let step = 0; step < 10; step++) {\n  const x = step / 10;\n}` },
    },
  ],

  bestPractices: [
    "Default to `for...of` for arrays and other iterables; use a classic `for` when you need the index or a custom step.",
    "Use `while` when the stop condition is not a count, and make sure every iteration makes progress.",
    "Give retry and polling loops a maximum number of iterations.",
    "Use `continue` for skip conditions and `break` for early exit instead of deeply nested ifs.",
    "Iterate objects with `Object.keys/values/entries` rather than `for...in`.",
    "Prefer `<` / `>=` over `!==` in loop conditions so overshooting cannot cause an infinite loop.",
  ],

  interview: [
    {
      question: "What is the difference between while and do/while?",
      answer: "`while` checks the condition before each iteration, so the body may run zero times. `do/while` runs the body first and checks afterwards, so it always runs at least once. Use `do/while` for \"attempt, then decide whether to repeat\", such as retries or cursor-based pagination.",
      level: "beginner",
    },
    {
      question: "Why does `for (var i = 0; i < 3; i++) setTimeout(() => console.log(i))` print 3, 3, 3, and how does `let` fix it?",
      answer: "`var` is function-scoped, so all three callbacks close over the same variable, which is 3 by the time they run after the loop. With `let`, the specification creates a new binding for each iteration (CreatePerIterationEnvironment), so each callback captures a different `i` and prints 0, 1, 2.",
      level: "intermediate",
    },
    {
      question: "What is the difference between for...of and for...in?",
      answer: "`for...of` iterates the values of an iterable using the iterator protocol (arrays, strings, Maps, Sets, generators). `for...in` iterates the enumerable string-keyed properties of an object, including inherited ones, in property order. Use `for...of` for arrays and `Object.entries()` + `for...of` for objects.",
      level: "beginner",
    },
    {
      question: "How do you exit two nested loops at once?",
      answer: "Label the outer loop and use `break outerLabel`, or (often clearer) move the nested loops into a function and `return` when done. A flag variable checked in the outer loop also works but adds noise.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "loop-sum-range",
      title: "Sum a range with a step",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `sumRange(start, end, step)` that returns the sum of `start, start + step, start + 2*step, …` for all values **less than or equal to** `end`. `step` defaults to `1` and is always positive. If `start > end`, return `0`.",
      requirements: ["Use a for loop", "Include `end` when it is reached exactly", "Default `step` to 1"],
      input: "sumRange(1, 10, 3)",
      expectedOutput: "22  (1 + 4 + 7 + 10)",
      starter: `function sumRange(start, end, step = 1) {
  let total = 0;
  for (let i = start; i < end; i += step) {
    total += i;
  }
  return total;
}
`,
      hints: [
        "Check whether the last value is included: does the condition allow `i === end`?",
        "Change `<` to `<=`.",
      ],
      tests: [
        { description: "1..10 step 3 is 22", call: "sumRange(1, 10, 3)", expected: 22 },
        { description: "1..5 default step is 15", call: "sumRange(1, 5)", expected: 15 },
        { description: "start > end is 0", call: "sumRange(5, 1)", expected: 0 },
        { description: "single value range", call: "sumRange(7, 7)", expected: 7, hidden: true },
        { description: "end not reached exactly", call: "sumRange(0, 10, 4)", expected: 12, hidden: true },
      ],
      solution: `function sumRange(start, end, step = 1) {
  let total = 0;
  for (let i = start; i <= end; i += step) {
    total += i;
  }
  return total;
}`,
      explanation: "The starter is a classic off-by-one: `<` excludes `end`. With `<=` the loop includes `end` when the sequence lands on it exactly (1, 4, 7, 10) and stops before overshooting otherwise (0, 4, 8). When `start > end` the condition is false immediately and the loop body never runs.",
    },
    {
      kind: "code",
      id: "loop-collatz",
      title: "Collatz steps with a while loop",
      difficulty: "medium",
      language: "javascript",
      prompt: "The Collatz sequence starts at a positive integer `n`: if `n` is even, divide by 2; otherwise compute `3n + 1`. Write `collatzSteps(n, maxSteps = 1000)` that returns the number of steps needed to reach `1`. If `n` is not a positive integer, return `-1`. If `1` is not reached within `maxSteps` steps, return `-1` (a safety cap).",
      requirements: ["Use a while loop", "Validate the input with a guard clause", "Stop after maxSteps steps"],
      input: "collatzSteps(6)",
      expectedOutput: "8  (6 → 3 → 10 → 5 → 16 → 8 → 4 → 2 → 1)",
      starter: `function collatzSteps(n, maxSteps = 1000) {
  let steps = 0;
  // loop until n is 1
  return steps;
}
`,
      hints: [
        "Guard first: `if (!Number.isInteger(n) || n < 1) return -1;`.",
        "Loop `while (n !== 1)`, updating `n` and incrementing `steps`.",
        "Inside the loop, `if (steps >= maxSteps) return -1;` before taking another step.",
      ],
      tests: [
        { description: "6 takes 8 steps", call: "collatzSteps(6)", expected: 8 },
        { description: "1 takes 0 steps", call: "collatzSteps(1)", expected: 0 },
        { description: "27 takes 111 steps", call: "collatzSteps(27)", expected: 111 },
        { description: "0 is invalid", call: "collatzSteps(0)", expected: -1, hidden: true },
        { description: "2.5 is invalid", call: "collatzSteps(2.5)", expected: -1, hidden: true },
        { description: "cap is respected", call: "collatzSteps(27, 50)", expected: -1, hidden: true },
      ],
      solution: `function collatzSteps(n, maxSteps = 1000) {
  if (!Number.isInteger(n) || n < 1) return -1;
  let steps = 0;
  while (n !== 1) {
    if (steps >= maxSteps) return -1;
    n = n % 2 === 0 ? n / 2 : 3 * n + 1;
    steps++;
  }
  return steps;
}`,
      explanation: "The number of iterations is not known up front, so `while` fits. The guard clause rejects inputs that would loop forever (0 stays 0; non-integers never reach 1). The `maxSteps` cap is the defensive habit every unbounded loop in production should have.",
    },
    {
      kind: "code",
      id: "loop-first-duplicate",
      title: "Find the first repeated word",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `firstRepeated(text)` that returns the first word that appears for the second time when reading left to right, compared case-insensitively and returned in lowercase. Words are separated by whitespace; ignore the punctuation characters `.,!?`. Return `null` if no word repeats. Stop scanning as soon as you find the answer.",
      requirements: ["Use a for...of loop with break or an early return", "Compare case-insensitively", "Return null when there is no repeat"],
      input: "firstRepeated(\"The cat saw the dog. The end\")",
      expectedOutput: "\"the\"",
      starter: `function firstRepeated(text) {
  const seen = new Set();
  return null;
}
`,
      hints: [
        "Split with `text.split(/\\s+/)` and normalise each word with `toLowerCase()` and `replace(/[.,!?]/g, \"\")`.",
        "Skip empty strings with `continue`.",
        "If `seen.has(word)` return it; otherwise add it to `seen`.",
      ],
      tests: [
        { description: "finds 'the'", call: "firstRepeated(\"The cat saw the dog. The end\")", expected: "the" },
        { description: "no repeats", call: "firstRepeated(\"one two three\")", expected: null },
        { description: "punctuation ignored", call: "firstRepeated(\"Go, go! Now\")", expected: "go" },
        { description: "earliest second occurrence wins", call: "firstRepeated(\"a b c b a\")", expected: "b", hidden: true },
        { description: "empty string", call: "firstRepeated(\"\")", expected: null, hidden: true },
      ],
      solution: `function firstRepeated(text) {
  const seen = new Set();
  for (const raw of text.split(/\\s+/)) {
    const word = raw.toLowerCase().replace(/[.,!?]/g, "");
    if (word === "") continue;
    if (seen.has(word)) return word; // early exit
    seen.add(word);
  }
  return null;
}`,
      explanation: "The loop stops at the first word already in the `Set`, which is the earliest *second occurrence* (in `\"a b c b a\"` that is `b`, at position 4, before the second `a`). `continue` skips empty tokens (an empty input splits into `[\"\"]`). Set lookups are constant time, so the whole scan is a single pass.",
    },
  ],

  quiz: [
    {
      id: "loop-q-do-while",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "How many times does `\"tick\"` print?",
      code: { language: "javascript", code: `let n = 10;\ndo {\n  console.log("tick");\n  n++;\n} while (n < 5);` },
      options: ["0", "1", "5", "Infinite"],
      answer: 1,
      optionNotes: ["`do/while` runs the body before checking the condition.", null, "The condition is false after the first iteration.", "`n` increases away from the condition, and the condition is already false."],
      explanation: "The body runs once, then `11 < 5` is false, so the loop exits.",
    },
    {
      id: "loop-q-var-timeout",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `for (var i = 0; i < 3; i++) {\n  setTimeout(() => console.log(i), 0);\n}` },
      options: ["0 1 2", "3 3 3", "2 2 2", "undefined ×3"],
      answer: 1,
      optionNotes: ["That is the `let` behaviour.", null, "The loop stops when `i` becomes 3, not 2.", "`i` is defined; it is shared."],
      explanation: "`var` creates one variable shared by all callbacks. The timers run after the loop, when `i` is 3.",
    },
    {
      id: "loop-q-continue",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `const out = [];\nfor (let i = 1; i <= 5; i++) {\n  if (i === 2) continue;\n  if (i === 4) break;\n  out.push(i);\n}\nconsole.log(out);` },
      options: ["[ 1, 3 ]", "[ 1, 3, 5 ]", "[ 1 ]", "[ 1, 3, 4 ]"],
      answer: 0,
      explanation: "1 is pushed, 2 is skipped by `continue`, 3 is pushed, and at 4 `break` exits the loop before pushing.",
    },
    {
      id: "loop-q-for-in",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`for (const k in [\"a\", \"b\"])` gives `k` the values `\"a\"` and `\"b\"`.",
      answer: false,
      explanation: "`for...in` iterates keys, so `k` is `\"0\"` and `\"1\"` (strings). `for...of` gives the values.",
    },
    {
      id: "loop-q-bug-while",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "This function hangs forever for some inputs. Why?",
      code: { language: "javascript", code: `function countPositives(nums) {\n  let i = 0, count = 0;\n  while (i < nums.length) {\n    if (nums[i] <= 0) continue;\n    count++;\n    i++;\n  }\n  return count;\n}` },
      options: [
        "`continue` jumps back to the condition without running `i++`, so a non-positive value is checked forever",
        "`while` cannot be used with arrays",
        "`count++` should come after `i++`",
        "`nums.length` changes on each iteration",
      ],
      answer: 0,
      explanation: "In a `while` loop, `continue` goes straight to the condition. Since `i` is not incremented, the loop keeps looking at the same element. Increment before `continue`, or use a `for` loop whose update clause always runs.",
    },
    {
      id: "loop-q-label",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the statement so it exits **both** loops: `outer: for (...) { for (...) { if (found) ____ ; } }`",
      accepted: ["break outer", "break outer;"],
      explanation: "`break label` exits the labeled statement, here the outer loop, which also ends the inner one.",
    },
  ],

  recap: [
    "`for` runs init once, then condition → body → update; all clauses are optional.",
    "`while` checks first (may run 0 times); `do/while` checks last (runs at least once).",
    "`break` exits the innermost loop; `continue` skips to the next iteration; labels target outer loops.",
    "`let` in a for-loop header creates a fresh binding per iteration; `var` shares one.",
    "Use `for...of` for values of iterables; `for...in` iterates object keys (including inherited) and is wrong for arrays.",
    "Guard against off-by-one (`<` vs `<=`) and infinite loops (progress, caps, ordered comparisons).",
  ],

  flashcards: [
    { id: "loop-fc-order", kind: "concept", front: "In what order do the parts of a `for` loop run?", back: "init (once) → condition → body → update → condition → body → … until the condition is falsy." },
    { id: "loop-fc-dowhile", kind: "definition", front: "When does `do/while` check its condition?", back: "After each iteration, so the body always runs at least once." },
    { id: "loop-fc-continue-while", kind: "mistake", front: "Why can `continue` cause an infinite `while` loop?", back: "It jumps straight to the condition; if the counter update comes after `continue`, it never runs for skipped items." },
    { id: "loop-fc-of-in", kind: "syntax", front: "`for...of` vs `for...in`?", back: "`of` → values of an iterable (arrays, strings, Map, Set). `in` → enumerable string keys of an object, including inherited." },
    { id: "loop-fc-label", kind: "syntax", front: "How do you skip to the next iteration of an outer loop?", back: "Label it (`outer: for ...`) and use `continue outer;`." },
  ],

  references: [
    { label: "MDN: Loops and iteration", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Loops_and_iteration" },
    { label: "MDN: for", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for" },
    { label: "MDN: for...of", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for...of" },
    { label: "MDN: label", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/label" },
    { label: "V8 blog: on-stack replacement and tiering", url: "https://v8.dev/blog/maglev" },
  ],
};

export default loops;
