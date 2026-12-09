import type { Lesson, Module } from "@/types/content";
import whatIsJavaScript from "../lessons/introduction/what-is-javascript";
import enginesAndRuntimes from "../lessons/introduction/engines-and-runtimes";
import settingUpAndRunning from "../lessons/introduction/setting-up-and-running";

/* -------------------------------------------------------------------------- */
/* REFERENCE LESSON: this lesson is the quality bar for all course content.   */
/* -------------------------------------------------------------------------- */

const howJavaScriptExecutes: Lesson = {
  slug: "how-javascript-executes",
  title: "How JavaScript Executes: Parsing, JIT Compilation and the Call Stack",
  level: "beginner",
  minutes: 25,
  summary: "Follow a script from source text to running machine code: parsing, bytecode, JIT compilation and the single-threaded call stack.",
  objectives: [
    "Describe the stages an engine goes through before running your code",
    "Explain why JavaScript is both interpreted and compiled (JIT)",
    "Trace function calls on the call stack and read a stack trace",
    "Explain what 'single-threaded' means and why long tasks freeze a page",
  ],
  keyConcepts: ["Parser and AST", "Bytecode interpreter", "JIT compiler", "Deoptimisation", "Call stack", "Single thread", "Stack overflow"],

  what: `When you run a JavaScript file, a **JavaScript engine** (V8 in Chrome and Node.js, SpiderMonkey in Firefox, JavaScriptCore in Safari) turns your source text into something the CPU can execute, then runs it **one statement at a time on a single thread**.

JavaScript is often called an *interpreted* language, but every modern engine also **compiles** hot code to optimised machine code while the program runs. This is called **Just-In-Time (JIT) compilation**.

The engine keeps track of which function is currently running using a data structure called the **call stack**.`,

  why: `Understanding execution explains behaviour that otherwise looks mysterious:

- Why a syntax error anywhere in a file stops **the whole file** from running, while a runtime error only stops execution at the point it occurs.
- Why a long loop **freezes the page**: there is only one call stack, so the browser cannot repaint or handle clicks until it is empty.
- Why "Maximum call stack size exceeded" happens with runaway recursion.
- Why code that keeps types consistent tends to run faster: the JIT compiler can optimise it and does not need to *deoptimise*.

Every later topic (hoisting, closures, the event loop, performance) builds on this model.`,

  how: `An engine processes a script in stages:

1. **Parsing.** The source text is tokenised (\`const\`, \`total\`, \`=\`, \`0\`, …) and parsed into an **Abstract Syntax Tree (AST)**. If the text is not valid JavaScript, a \`SyntaxError\` is thrown *before any code runs*.
2. **Bytecode generation.** The AST is compiled into compact **bytecode**. In V8 this is done by the **Ignition** interpreter, which then starts executing that bytecode immediately, so startup is fast.
3. **Profiling.** While interpreting, the engine records which functions run often ("hot") and what types of values they see.
4. **Optimising compilation.** Hot functions are compiled by an optimising compiler (V8's **TurboFan**, plus the mid-tier **Maglev**) into machine code specialised for the observed types.
5. **Deoptimisation.** If an assumption breaks (a function that always received numbers suddenly gets a string), the engine throws away the optimised code and falls back to bytecode.

During execution, each function call pushes a **frame** onto the call stack holding its arguments, local variables and the place to return to. When the function returns, its frame is popped. JavaScript runs only the frame at the top of the stack.`,

  subtopics: [
    {
      title: "Parse errors vs runtime errors",
      body: `Because the whole script is parsed before it runs, a single \`SyntaxError\` prevents *every* line from executing, including lines above the mistake. A runtime error such as \`TypeError\` happens during execution, so statements before it have already run.

> [!TIP]
> If nothing at all happens when you run a file, look for a syntax error first. If output stops halfway, look for a runtime error at the point output stops.`,
      code: {
        language: "javascript",
        code: `console.log("first");     // runs
const user = null;
console.log(user.name);    // TypeError at runtime: "first" was already printed
console.log("never runs");`,
      },
    },
    {
      title: "Interpreter vs JIT compiler",
      body: `A pure interpreter reads and executes code instruction by instruction: quick to start, slower to run. A traditional compiler translates everything to machine code up front: slower to start, fast to run.

Modern engines combine both. They **interpret first** to start fast, then **compile hot paths** while the program runs. This is why the first iterations of a loop can be slower than later ones, and why micro-benchmarks need warm-up.`,
    },
    {
      title: "The call stack and stack traces",
      body: `The call stack is a **last-in, first-out (LIFO)** list of active function calls. When an error is thrown, the engine records the current stack as the error's \`stack\` property. Reading a stack trace from top to bottom tells you *where the error happened* and *how execution got there*.

Each frame uses memory, and engines cap the stack size. Infinite recursion keeps pushing frames until the engine throws \`RangeError: Maximum call stack size exceeded\`.`,
    },
    {
      title: "Single-threaded execution",
      body: `JavaScript code itself runs on **one thread** per realm (a browser tab, a Node.js process, a worker). Only one piece of your code runs at any moment. Asynchronous features like timers and \`fetch\` do not add threads to your code; they schedule callbacks to run *later*, when the call stack is empty. That scheduling mechanism (the **event loop**) is covered in the Asynchronous JavaScript module.`,
    },
  ],

  syntax: {
    body: "There is no special syntax for execution, but you can observe the call stack directly with `console.trace()` or an error's `stack` property.",
    code: {
      language: "javascript",
      code: `function inner() {
  console.trace("Where am I?"); // prints the current call stack
}
function outer() {
  inner();
}
outer();`,
    },
  },

  examples: [
    {
      id: "stack-order",
      title: "Watching frames push and pop",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function greet(name) {
  console.log("  enter greet");
  const message = format(name);
  console.log("  leave greet");
  return message;
}

function format(name) {
  console.log("    enter format");
  return "Hello, " + name + "!";
}

console.log("start (global frame)");
const result = greet("Ada");
console.log(result);
console.log("end");`,
      expectedOutput: `start (global frame)
  enter greet
    enter format
  leave greet
Hello, Ada!
end`,
      explanation: "The indentation mirrors the depth of the call stack. `format` is pushed on top of `greet`, must finish (pop) before `greet` can continue, and `greet` must finish before the global code continues. This strict nesting is the call stack's LIFO behaviour.",
    },
    {
      id: "runtime-error-stops-midway",
      title: "Runtime errors stop execution at the failing line",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log("step 1");
const config = undefined;
try {
  console.log(config.port);
} catch (error) {
  console.log(error.name + ": caught, execution continues");
}
console.log("step 2");`,
      expectedOutput: `step 1
TypeError: caught, execution continues
step 2`,
      explanation: "Reading a property of `undefined` throws a `TypeError` at runtime. Without `try/catch` the script would stop there; with it, control jumps to the `catch` block and execution continues. A *syntax* error could not be caught this way, because the code would never have started running.",
    },
    {
      id: "stack-overflow",
      title: "Stack overflow from unbounded recursion",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `let depth = 0;

function recurse() {
  depth++;
  recurse(); // no base case: frames are never popped
}

try {
  recurse();
} catch (error) {
  console.log(error.name);
  console.log("Reached a depth of more than 1000 frames:", depth > 1000);
}`,
      expectedOutput: `RangeError
Reached a depth of more than 1000 frames: true`,
      explanation: "Each call pushes a new frame without ever returning. The engine enforces a maximum stack size and throws a `RangeError`. The exact depth depends on the engine and frame size, which is why the example prints a comparison instead of the number.",
    },
    {
      id: "blocking",
      title: "A long synchronous task blocks everything",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `setTimeout(() => console.log("timer fired"), 0);

const start = Date.now();
while (Date.now() - start < 200) {
  // busy-wait for 200ms: the call stack is never empty
}
console.log("loop finished");`,
      expectedOutput: `loop finished
timer fired`,
      explanation: "The timer is ready after 0ms, but its callback can only run when the call stack is empty. The busy loop keeps the single thread occupied for 200ms, so the callback waits. In a browser, clicks and repaints wait too: the page appears frozen.",
    },
    {
      id: "jit-friendly",
      title: "Real-world: keeping hot functions type-stable",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// A hot function that always receives objects of the same shape
// is easy for the JIT to optimise.
function totalPrice(items) {
  let total = 0;
  for (const item of items) {
    total += item.price * item.quantity;
  }
  return total;
}

const cart = [
  { price: 12.5, quantity: 2 },
  { price: 3, quantity: 4 },
  { price: 20, quantity: 1 },
];

// Consistent shapes and number types on every call
console.log(totalPrice(cart));

// Mixing shapes and types (e.g. price as a string) forces slower,
// generic code paths and can trigger deoptimisation:
const messy = [{ price: "12.5", quantity: 2 }, { quantity: 1, price: 3 }];
console.log(totalPrice(messy)); // "12.5" * 2 coerces to 25, then 25 + 3`,
      expectedOutput: `57
28`,
      explanation: "Engines optimise property access using hidden classes (shapes) and observed types. Objects created with the same properties in the same order share a shape. You rarely need to think about this, but in hot paths such as rendering loops, parsers or data processing, consistent shapes and types avoid deoptimisation. The second call still works thanks to coercion, which is exactly why such bugs can hide.",
    },
  ],

  visualization: {
    id: "js-call-stack",
    caption: "Step through the program and watch each function call push a frame onto the stack and pop it on return. Notice that only the top frame is ever executing.",
  },

  internals: `### Inside V8

- **Lazy parsing.** V8 does not fully parse every function up front. It *pre-parses* function bodies to find syntax errors quickly and fully parses a function only when it is first called. This speeds up page load for large bundles.
- **Ignition (interpreter).** Generates and executes register-based bytecode. It also collects *type feedback* in feedback vectors.
- **Sparkplug and Maglev.** Sparkplug is a fast, non-optimising baseline compiler; Maglev is a mid-tier optimising compiler. They bridge the gap between interpreting and full optimisation.
- **TurboFan.** The top-tier optimising compiler. It uses type feedback to make speculative assumptions ("\`item.price\` is always a number at offset 12") and emits machine code with guard checks.
- **Deoptimisation.** When a guard fails, execution bails out of the optimised code and resumes in the interpreter with an equivalent frame.

### Stack frames

A frame records the function, its arguments, local variables, the value of \`this\`, and the return address. Primitive locals live in the frame; objects live on the **heap** and the frame holds references to them (see *Stack vs heap* in the Scope module).

> [!NOTE]
> Pipeline tier names change between engine versions. The concept of *interpret first, optimise hot code, deoptimise on broken assumptions* is stable across V8, SpiderMonkey and JavaScriptCore.`,

  mistakes: [
    {
      title: "Assuming code above a syntax error still runs",
      explanation: "A syntax error anywhere in a script prevents the whole script from running, because parsing happens before execution.",
      wrong: { language: "javascript", code: `console.log("Will this print?");\nconst = 5; // SyntaxError: nothing in this file runs` },
      right: { language: "javascript", code: `console.log("Will this print?");\nconst limit = 5;` },
    },
    {
      title: "Running heavy synchronous work on the main thread",
      explanation: "Long loops or large JSON parsing on the main thread block rendering and input. Split work into chunks, move it to a Web Worker (browser) or worker thread (Node.js), or use a more efficient algorithm.",
      wrong: { language: "javascript", code: `button.onclick = () => {\n  const result = expensiveComputation(); // UI frozen for seconds\n  render(result);\n};` },
      right: { language: "javascript", code: `const worker = new Worker("compute.js");\nbutton.onclick = () => worker.postMessage(input);\nworker.onmessage = (e) => render(e.data); // UI stays responsive` },
    },
    {
      title: "Recursion without a reachable base case",
      explanation: "Every recursive function needs a base case that is guaranteed to be reached. For very deep inputs, prefer iteration, because JavaScript engines do not reliably perform tail-call optimisation.",
    },
  ],

  bestPractices: [
    "Keep functions small and focused: stack traces become readable and the JIT optimises small functions more easily.",
    "Keep object shapes consistent in hot code: initialise all properties in the same order (for example in a constructor or factory).",
    "Move CPU-heavy work off the main thread with Web Workers or Node.js worker threads.",
    "Use the browser DevTools Performance panel or `node --cpu-prof` to find long tasks instead of guessing.",
    "Read stack traces from the top: the first frame from **your** code is usually where to start debugging.",
  ],

  interview: [
    {
      question: "Is JavaScript interpreted or compiled?",
      answer: "Both. The language specification does not mandate either. Modern engines parse source into an AST, compile it to bytecode that an interpreter runs immediately, and JIT-compile frequently executed functions into optimised machine code, deoptimising when type assumptions are violated.",
      level: "beginner",
    },
    {
      question: "What is the call stack and what happens when it overflows?",
      answer: "The call stack is a LIFO structure of execution contexts (frames). Calling a function pushes a frame; returning pops it. If frames are pushed without being popped (e.g. unbounded recursion), the engine hits its stack size limit and throws `RangeError: Maximum call stack size exceeded`.",
      level: "beginner",
    },
    {
      question: "JavaScript is single-threaded. How can it handle many concurrent requests in Node.js?",
      answer: "Your JavaScript runs on one thread, but I/O is delegated to the operating system and libuv's thread pool. When I/O completes, callbacks are queued and the event loop runs them on the main thread when the call stack is empty. Concurrency comes from not blocking while waiting, not from running JavaScript in parallel.",
      level: "intermediate",
    },
    {
      question: "What is deoptimisation in V8?",
      answer: "Optimised machine code is generated under speculative assumptions based on observed types and object shapes. When an assumption fails at runtime (a guard check fails), V8 discards the optimised frame and resumes execution in the interpreter. Frequent deopts can make hot code significantly slower.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "stack-depth",
      title: "Measure call depth",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write a function `depthOf(n)` that calls a recursive helper `n` times and returns the **maximum stack depth reached by the helper**, counting the first helper call as depth 1. For example, `depthOf(3)` should return `3`.",
      requirements: ["Use recursion (the helper calls itself)", "Track the current depth with a parameter", "Return a number"],
      input: "depthOf(3)",
      expectedOutput: "3",
      starter: `function depthOf(n) {
  // Write a recursive helper that goes n levels deep
  // and returns the deepest level it reached.
}
`,
      hints: [
        "Write an inner function `go(level)` that returns `level` when `level === n`.",
        "Otherwise `go` should return `go(level + 1)`.",
        "Start with `go(1)`. Think about what should happen when `n` is 0.",
      ],
      tests: [
        { description: "depthOf(3) is 3", call: "depthOf(3)", expected: 3 },
        { description: "depthOf(1) is 1", call: "depthOf(1)", expected: 1 },
        { description: "depthOf(0) is 0 (no calls)", call: "depthOf(0)", expected: 0 },
        { description: "depthOf(500) is 500", call: "depthOf(500)", expected: 500, hidden: true },
      ],
      solution: `function depthOf(n) {
  if (n === 0) return 0;
  function go(level) {
    if (level === n) return level; // base case
    return go(level + 1);          // push another frame
  }
  return go(1);
}`,
      explanation: "Each call to `go` adds a frame. When `level === n` the base case returns and the frames unwind. The deepest point on the stack had `n` helper frames, so we return `n`. Handling `n === 0` separately avoids an infinite recursion, since `level` would start at 1 and never equal 0.",
    },
    {
      kind: "code",
      id: "chunked-sum",
      title: "Sum without blocking: process in chunks",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write an **async** function `chunkedSum(numbers, chunkSize)` that sums an array in chunks of `chunkSize`, yielding to the event loop between chunks with `await new Promise((r) => setTimeout(r, 0))`. It must resolve to the total. This technique keeps the page responsive when processing large datasets.",
      requirements: ["Process at most `chunkSize` items per chunk", "Yield between chunks using setTimeout", "Resolve to the correct total"],
      input: "chunkedSum([1, 2, 3, 4, 5], 2)",
      expectedOutput: "15",
      starter: `async function chunkedSum(numbers, chunkSize) {
  let total = 0;
  // Loop over the array chunkSize items at a time.
  // After each chunk, yield to the event loop.
  return total;
}
`,
      hints: [
        "Use a `for` loop with `i += chunkSize`.",
        "Inside, loop from `i` to `Math.min(i + chunkSize, numbers.length)`.",
        "After the inner loop, `await new Promise((r) => setTimeout(r, 0));`.",
      ],
      tests: [
        { description: "sums 1..5 in chunks of 2", call: "chunkedSum([1, 2, 3, 4, 5], 2)", expected: 15 },
        { description: "empty array resolves to 0", call: "chunkedSum([], 3)", expected: 0 },
        { description: "chunk size larger than array", call: "chunkedSum([10, 20], 100)", expected: 30 },
        { description: "1..1000 in chunks of 64", call: "chunkedSum(Array.from({ length: 1000 }, (_, i) => i + 1), 64)", expected: 500500, hidden: true },
      ],
      solution: `async function chunkedSum(numbers, chunkSize) {
  let total = 0;
  for (let i = 0; i < numbers.length; i += chunkSize) {
    const end = Math.min(i + chunkSize, numbers.length);
    for (let j = i; j < end; j++) {
      total += numbers[j];
    }
    // Let the event loop handle rendering and input before the next chunk.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return total;
}`,
      explanation: "Awaiting a `setTimeout` promise ends the current task and lets the call stack empty, so the browser can repaint and handle events before the next chunk runs. The total is the same as a plain loop; only the scheduling differs. In production you might use `scheduler.yield()` where supported, or a Web Worker for truly heavy work.",
    },
    {
      kind: "self-check",
      id: "read-stack-trace",
      title: "Read a real stack trace",
      difficulty: "easy",
      language: "text",
      prompt: `Given this Node.js error, identify (a) the error type, (b) the line in *your* code that threw, and (c) the chain of calls that led there.

\`\`\`text
TypeError: Cannot read properties of undefined (reading 'email')
    at formatUser (/app/src/users.js:14:22)
    at /app/src/users.js:30:28
    at Array.map (<anonymous>)
    at listUsers (/app/src/users.js:30:16)
    at main (/app/src/index.js:8:3)
\`\`\``,
      requirements: ["Name the error type", "Give the file, line and column", "List the calls from outermost to innermost"],
      hints: ["The first line is the error type and message.", "The top frame is where the error was thrown.", "Read frames bottom-up to see the order calls were made."],
      checklist: [
        "Error type: TypeError (reading `email` of `undefined`)",
        "Thrown in `formatUser` at src/users.js line 14, column 22",
        "Call chain: main → listUsers → Array.map → anonymous callback (users.js:30) → formatUser",
        "Likely cause: one element passed to `formatUser` is `undefined` (e.g. a sparse array or a missing lookup)",
      ],
      solution: "TypeError thrown in formatUser (src/users.js:14:22). main() called listUsers(), which called users.map(...); the anonymous map callback on line 30 called formatUser with an undefined user.",
      explanation: "Stack traces list the most recent call first. The top frame is the throw site; frames below it are its callers. Frames like `Array.map (<anonymous>)` are built-ins and can usually be skipped.",
    },
  ],

  quiz: [
    {
      id: "q-syntax-error",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this script print?",
      code: { language: "javascript", code: `console.log("A");\nlet x = ;\nconsole.log("B");` },
      options: ["A", "A then a SyntaxError", "Nothing: a SyntaxError is thrown before any code runs", "A and B"],
      answer: 2,
      optionNotes: ["The script is parsed before it runs, so line 1 never executes.", "The error happens at parse time, before `console.log(\"A\")` can run.", null, "Line 2 is invalid syntax, so nothing runs."],
      explanation: "The engine parses the entire script first. Invalid syntax on line 2 produces a SyntaxError during parsing, so no statement executes, not even line 1.",
    },
    {
      id: "q-jit",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does a JIT compiler do in a modern JavaScript engine?",
      options: [
        "Compiles the entire program to machine code before it starts",
        "Compiles frequently executed code to optimised machine code while the program runs",
        "Converts JavaScript to WebAssembly",
        "Runs JavaScript on multiple threads",
      ],
      answer: 1,
      explanation: "Just-In-Time compilation happens during execution: code starts in the interpreter, and hot functions are compiled to optimised machine code using runtime type feedback.",
    },
    {
      id: "q-stack-order",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "In what order are the letters logged?",
      code: { language: "javascript", code: `function a() { console.log("a"); b(); console.log("c"); }\nfunction b() { console.log("b"); }\na();` },
      options: ["a b c", "a c b", "b a c", "c b a"],
      answer: 0,
      explanation: "`a` logs \"a\", then calls `b`, which is pushed on the stack and logs \"b\". When `b` returns, `a` resumes and logs \"c\".",
    },
    {
      id: "q-single-thread",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "While a long synchronous `while` loop is running in a browser tab, click handlers on that page can still run.",
      answer: false,
      explanation: "There is one call stack for the page's JavaScript. Event handlers are queued and can only run after the current task finishes and the stack is empty.",
    },
    {
      id: "q-deopt",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A hot function `area(shape)` has been optimised assuming `shape.width` and `shape.height` are numbers. Which changes could trigger deoptimisation? (Select all that apply)",
      options: [
        "Calling it with `{ width: \"10\", height: 2 }`",
        "Calling it with objects whose properties were added in a different order",
        "Calling it more often",
        "Renaming a local variable inside the function",
      ],
      answers: [0, 1],
      explanation: "Optimised code relies on observed types and object shapes. A string width breaks the type assumption; a different property order creates a different hidden class. Calling it more often or renaming locals does not invalidate assumptions.",
    },
    {
      id: "q-overflow-name",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Unbounded recursion throws an error of which type? (Just the constructor name.)",
      accepted: ["RangeError"],
      explanation: "Engines throw `RangeError: Maximum call stack size exceeded` when the stack limit is reached.",
    },
  ],

  recap: [
    "Engines parse → generate bytecode → interpret → JIT-compile hot code → deoptimise when assumptions break.",
    "A SyntaxError prevents the entire script from running; runtime errors stop execution where they occur.",
    "The call stack is LIFO: calls push frames, returns pop them; only the top frame runs.",
    "JavaScript runs on a single thread, so long synchronous work blocks rendering and input.",
    "Unbounded recursion overflows the stack and throws a RangeError.",
    "Consistent types and object shapes help the JIT keep code optimised.",
  ],

  flashcards: [
    { id: "fc-jit", kind: "definition", front: "What is JIT compilation?", back: "Compiling code to machine code **during** execution, guided by runtime profiling, rather than ahead of time." },
    { id: "fc-stack", kind: "concept", front: "What does the call stack store?", back: "One frame per active function call: arguments, locals, `this`, and the return address. LIFO order." },
    { id: "fc-syntax", kind: "mistake", front: "Why does a syntax error on line 50 stop line 1 from running?", back: "The whole script is parsed before execution starts. Parsing fails, so nothing executes." },
    { id: "fc-deopt", kind: "interview", front: "What is deoptimisation?", back: "Discarding optimised machine code when a speculative assumption (type or shape) fails, and resuming in the interpreter." },
    { id: "fc-trace", kind: "syntax", front: "How do you print the current call stack?", back: "`console.trace()` or read `new Error().stack`." },
  ],

  references: [
    { label: "MDN: JavaScript execution model", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model" },
    { label: "V8 blog: Ignition and TurboFan", url: "https://v8.dev/blog/launching-ignition-and-turbofan" },
    { label: "V8 blog: Maglev", url: "https://v8.dev/blog/maglev" },
  ],
};

const introduction: Module = {
  slug: "introduction",
  title: "Introduction to JavaScript",
  level: "beginner",
  introduction: `This module answers the big-picture questions: what JavaScript is, where it came from, who defines it, where it runs and how an engine executes your code. You will also set up a working environment and run your first programs in the browser and in Node.js.`,
  objectives: [
    "Explain what JavaScript is and where it runs",
    "Distinguish JavaScript, ECMAScript and engines",
    "Describe how engines parse, compile and execute code",
    "Run JavaScript in the browser console, an HTML page, and Node.js",
    "Set up a reproducible Node.js project with npm scripts, a linter and a formatter",
  ],
  lessons: [whatIsJavaScript, enginesAndRuntimes, howJavaScriptExecutes, settingUpAndRunning],
  quiz: [
    {
      id: "m1-runtime",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these is a JavaScript **runtime** rather than an engine?",
      options: ["V8", "SpiderMonkey", "Node.js", "JavaScriptCore"],
      answer: 2,
      explanation: "V8, SpiderMonkey and JavaScriptCore are engines. Node.js is a runtime: it embeds V8 and adds APIs such as `fs`, `http` and an event loop powered by libuv.",
    },
    {
      id: "m1-ecmascript",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is ECMAScript?",
      options: ["A JavaScript framework", "The language specification that JavaScript implements", "Microsoft's version of JavaScript", "A JavaScript engine"],
      answer: 1,
      explanation: "ECMAScript (ECMA-262) is the standard maintained by TC39. JavaScript engines implement it; browsers and runtimes add host APIs like the DOM or `fs`.",
    },
    {
      id: "m1-parse",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Engines parse a script before executing any of it.",
      answer: true,
      explanation: "That is why a SyntaxError anywhere in a script prevents every statement in it from running.",
    },
    {
      id: "m1-dom-node",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A script using `document.querySelector` works in Chrome but fails in Node.js with `ReferenceError: document is not defined`. Why?",
      options: ["Node.js uses an older version of JavaScript", "`document` is a browser host API, not part of the language", "Node.js does not support functions on objects", "The script must be compiled first"],
      answer: 1,
      explanation: "The DOM is provided by the browser environment. The language itself (ECMAScript) has no `document`; Node.js provides different host APIs instead.",
    },
    {
      id: "m1-stage",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "At which TC39 stage is a feature considered finished and scheduled for the next ECMAScript edition?",
      options: ["Stage 1", "Stage 2.7", "Stage 3", "Stage 4"],
      answer: 3,
      optionNotes: ["Stage 1 only means the problem is worth exploring.", "Stage 2.7 means the design is approved but tests and validation are still pending.", "Stage 3 features are implemented and shipping, but are not yet finished.", null],
      explanation: "Stage 4 requires Test262 tests and two compatible shipping implementations; the feature is then included in the next June edition of ECMA-262.",
    },
    {
      id: "m1-script-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A page contains, in order: `<script defer src=\"a.js\">`, `<script src=\"b.js\">`, `<script type=\"module\" src=\"c.js\">`. Each script logs its letter. Assuming instant downloads, what is logged?",
      options: ["a b c", "b a c", "b c a", "c a b"],
      answer: 1,
      explanation: "The classic script `b` runs as soon as the parser reaches it. Deferred and module scripts run after parsing, in document order: `a` then `c`.",
    },
    {
      id: "m1-jit",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Modern JavaScript engines both interpret bytecode and compile hot functions to machine code while the program runs.",
      answer: true,
      explanation: "Engines start by interpreting bytecode for fast startup, then JIT-compile frequently executed code using runtime type feedback, deoptimising when assumptions break.",
    },
  ],
  assignment: {
    title: "Run the same program in three environments",
    brief: "Write a small program that prints the current date, the result of a calculation and the environment it runs in, then run it in the browser console, inside an HTML page and with Node.js.",
    requirements: [
      "Create `hello.js` that logs a greeting, `2 ** 10`, and `typeof window !== \"undefined\" ? \"browser\" : \"node\"`",
      "Load it from `index.html` with a `<script src>` tag and check the browser console",
      "Run it with `node hello.js` in a terminal",
    ],
    acceptanceCriteria: [
      "The browser console prints `browser` and Node prints `node`",
      "You can explain why `window` exists in one environment but not the other",
      "You introduce a deliberate syntax error and observe that nothing prints",
    ],
    stretchGoals: ["Add a long synchronous loop and observe the page freezing in the browser"],
  },
  summary: [
    "JavaScript is a dynamic, prototype-based, garbage-collected language created in 1995 and standardised as ECMAScript.",
    "TC39 evolves ECMAScript through stages 0–4 and publishes a new edition every June; old behaviour is never removed.",
    "Runtimes (browsers, Node.js, Deno, Bun) embed an engine and add host APIs.",
    "Engines parse, interpret bytecode and JIT-compile hot code.",
    "All of your JavaScript runs on a single call stack per realm.",
    "Run code in the DevTools console, via `<script type=\"module\">`, with `node file.js` or in the REPL; pin Node.js 24 LTS per project.",
  ],
};

export default introduction;
