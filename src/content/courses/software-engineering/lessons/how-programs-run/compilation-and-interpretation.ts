import type { Lesson } from "@/types/content";

const compilationAndInterpretation: Lesson = {
  slug: "compilation-and-interpretation",
  title: "From Source Code to Execution: Compilers, Interpreters and JIT",
  level: "intermediate",
  minutes: 45,
  summary: "How human-readable source code becomes something a CPU can run: lexing, parsing, ASTs, compilation to machine code or bytecode, interpretation, just-in-time compilation in V8, and garbage collection.",
  objectives: [
    "Describe the stages of a language pipeline: lexing, parsing, analysis, code generation",
    "Compare ahead-of-time compilation, interpretation and just-in-time compilation and their trade-offs",
    "Explain how V8 runs JavaScript with Ignition bytecode and optimizing compilers, and what deoptimization is",
    "Explain how tracing garbage collection decides what memory to free, and how leaks still happen",
    "Build a tiny tokenizer, parser and stack-based virtual machine",
  ],
  keyConcepts: ["Source code", "Lexer / tokens", "Parser / AST", "Compiler", "Interpreter", "Bytecode and virtual machines", "JIT compilation", "Deoptimization", "Transpilation", "Garbage collection"],

  what: `A CPU only executes **machine code** for its instruction set. Everything else, from C to Python to JavaScript, must be translated. There are two basic strategies:

- A **compiler** translates the whole program *ahead of time* into another language, usually machine code (C, C++, Rust, Go) or a portable **bytecode** (Java, C#). You ship the output and run it later.
- An **interpreter** reads the program and *executes it directly*, statement by statement, without producing a standalone machine-code file.

Most modern runtimes are **hybrids**. JavaScript engines like V8 (Chrome, Node.js, Deno) parse your code into an **abstract syntax tree**, compile it to bytecode, interpret that bytecode, and then **just-in-time (JIT) compile** the hot parts into optimized machine code while the program runs. Tools such as the TypeScript compiler, Babel or esbuild are **transpilers**: compilers whose output is another high-level language (JavaScript).`,

  why: `Knowing how your code is executed explains everyday engineering facts:

- Why a syntax error stops the whole file before anything runs, while a \`TypeError\` appears only when that line executes.
- Why TypeScript types do not exist at runtime (they are erased during compilation) and why you still need runtime validation of API input.
- Why Go or Rust programs start instantly while a JVM or Node.js service needs warm-up, and why benchmarks must run long enough for the JIT to kick in.
- Why code that keeps object shapes consistent runs faster in V8, and how a growing \`Map\` cache becomes a memory leak despite garbage collection.

It also demystifies tools you use daily: linters, formatters, bundlers and minifiers all start by parsing code into an AST.`,

  how: `Almost every language implementation follows the same pipeline:

1. **Lexing (tokenizing)**: the source text is split into **tokens** such as \`let\`, \`total\`, \`=\`, \`42\`, \`;\`. Whitespace and comments are discarded.
2. **Parsing**: tokens are arranged into an **abstract syntax tree (AST)** according to the grammar, respecting precedence (\`*\` binds tighter than \`+\`). Syntax errors are detected here.
3. **Semantic analysis**: scopes are resolved, and in statically typed languages types are checked.
4. **Code generation**: the AST is turned into target code: machine code, bytecode, or another language.
5. **Execution**: the CPU runs machine code directly, or a **virtual machine** (an interpreter for bytecode) runs the bytecode, possibly JIT-compiling hot paths.

Meanwhile, a **memory manager** allocates objects and, in managed languages such as JavaScript, Java, Go, C# and Python, a **garbage collector** automatically frees objects that are no longer reachable.`,

  subtopics: [
    {
      title: "Lexing and parsing: from text to an AST",
      body: `The **lexer** turns characters into tokens using simple patterns (digits form a number, letters form an identifier). The **parser** checks that the token sequence matches the language grammar and builds a tree. For \`2 + 3 * 4\` the AST is \`+(2, *(3, 4))\`: the tree shape encodes precedence, so evaluation order is unambiguous.

ASTs are everywhere in tooling. ESLint walks the AST to find problems, Prettier prints the AST back as formatted code, bundlers inspect \`import\` nodes to build a dependency graph, and codemods transform ASTs to refactor thousands of files safely. You can explore real JavaScript ASTs at astexplorer.net, which uses the same ESTree format as ESLint.`,
      code: {
        language: "json",
        code: `// Simplified ESTree AST for: total = price * 2
{
  "type": "AssignmentExpression",
  "operator": "=",
  "left": { "type": "Identifier", "name": "total" },
  "right": {
    "type": "BinaryExpression",
    "operator": "*",
    "left": { "type": "Identifier", "name": "price" },
    "right": { "type": "Literal", "value": 2 }
  }
}`,
      },
    },
    {
      title: "Ahead-of-time compilation vs interpretation",
      body: `| | Ahead-of-time compiled (C, Rust, Go) | Interpreted / VM-based (Python, Ruby, early JS) |
|---|---|---|
| When translation happens | Before running, once | While running |
| Startup | Instant | Parse and compile at startup |
| Peak speed | Very high, optimizations across the whole program | Lower; each operation pays dispatch overhead |
| Portability | One binary per OS and CPU architecture | Same source runs anywhere the interpreter exists |
| Error detection | Many errors at compile time | Many errors only when the line runs |
| Feedback loop | Compile step (seconds to minutes) | Edit and rerun immediately |

The distinction describes **implementations**, not languages: CPython compiles Python to bytecode (\`.pyc\` files) and interprets it, PyPy JIT-compiles Python, and Java compiles to bytecode that the JVM interprets and JIT-compiles. "Is X compiled or interpreted?" is best answered by describing its typical pipeline.`,
    },
    {
      title: "Bytecode and virtual machines",
      body: `**Bytecode** is a compact instruction set for an imaginary machine (a **virtual machine**). It is lower level than source code but independent of the real CPU, so the same bytecode runs on x86-64 and ARM64. Most VMs are **stack machines**: instructions push operands onto a stack and operators pop them. \`2 + 3 * 4\` becomes \`PUSH 2, PUSH 3, PUSH 4, MUL, ADD\`.

The JVM, .NET CLR, CPython, WebAssembly and V8's **Ignition** interpreter all execute bytecode (Ignition is a register machine with an accumulator rather than a pure stack machine). An interpreter loop fetches a bytecode, dispatches to its handler and repeats, which mirrors the CPU's fetch-decode-execute cycle in software.`,
      code: {
        language: "bash",
        code: `# See V8's bytecode for a function (Node.js 24)
node --print-bytecode --print-bytecode-filter=add -e "function add(a,b){return a+b} add(1,2)"
#   Ldar a1          load argument b into the accumulator
#   Add a0, [0]      accumulator = a + accumulator (slot 0 records type feedback)
#   Return`,
      },
    },
    {
      title: "Just-in-time compilation in V8",
      body: `V8 uses a **tiered** pipeline (current as of Node.js 24 / Chrome):

1. **Ignition** interprets bytecode immediately, so code starts fast. While running, it records **type feedback**: which shapes of objects and which types of values each operation actually sees.
2. **Sparkplug** quickly compiles bytecode to unoptimized machine code for warm functions.
3. **Maglev** (mid-tier) produces reasonably optimized code quickly using the feedback.
4. **TurboFan** produces highly optimized machine code for hot functions, using **speculation**: "this \`+\` has only ever seen small integers, so emit a single integer add".

If a speculation turns out wrong (a string suddenly arrives), the engine **deoptimizes**: it throws away the optimized code and falls back to the interpreter, later perhaps re-optimizing. This is why consistent types and object shapes (**monomorphic** code) are faster, and why micro-benchmarks that run only a few iterations measure the interpreter rather than optimized code.`,
    },
    {
      title: "Transpilers and the JavaScript toolchain",
      body: `A **transpiler** (source-to-source compiler) translates one high-level language into another. TypeScript compiles \`.ts\` into JavaScript, **erasing** type annotations; the types never reach the runtime. Babel, SWC and esbuild rewrite modern syntax and JSX into JavaScript that the target environment supports. Node.js 24 can run many \`.ts\` files directly by **type stripping** (replacing annotations with whitespace), without type checking, which is why \`tsc --noEmit\` still runs in CI.

Bundlers (Vite, webpack, Rollup, Turbopack) parse every module, follow imports, and emit optimized bundles; **minifiers** rename variables and remove whitespace by transforming the AST. **Source maps** map positions in generated code back to your original source, so stack traces and debuggers show your TypeScript lines.`,
    },
    {
      title: "Garbage collection",
      body: `In C you call \`malloc\` and \`free\` yourself; forgetting \`free\` leaks memory and freeing twice corrupts it. Managed runtimes use a **garbage collector (GC)** instead. JavaScript engines use **tracing** GC: starting from **roots** (global objects, the current call stack, active closures), they mark every object reachable through references; anything unmarked is garbage and its memory is reclaimed.

V8's **Orinoco** collector is **generational**: most objects die young, so new objects go into a small *young generation* that is collected often and cheaply (a "scavenge"), and survivors are promoted to the *old generation*, collected less often with concurrent and incremental marking to keep pauses short.

GC prevents dangling pointers but **not leaks**: if your code keeps a reference (an ever-growing cache \`Map\`, an event listener never removed, a closure capturing a large object), the object stays reachable and is never freed. \`WeakMap\` and \`WeakRef\` hold references that do not keep objects alive.`,
      code: {
        language: "javascript",
        code: `// Leak: entries are reachable forever through the module-level Map
const cache = new Map();
function getProfile(user) {
  if (!cache.has(user.id)) cache.set(user.id, buildProfile(user));
  return cache.get(user.id);
}

// Better: bounded size (LRU) or a WeakMap keyed by the object itself
const profiles = new WeakMap();
function getProfileWeak(user) {
  if (!profiles.has(user)) profiles.set(user, buildProfile(user));
  return profiles.get(user);   // entry disappears when 'user' is unreachable
}`,
      },
    },
  ],

  syntax: {
    body: "The pipeline in a few lines of pseudocode, which the examples below implement for arithmetic expressions:",
    code: {
      language: "text",
      code: `source  "2 + 3 * 4"
  lex   -> tokens   [2] [+] [3] [*] [4]
  parse -> AST      { op: "+", left: 2, right: { op: "*", left: 3, right: 4 } }
  then either
    interpret the AST directly            -> 14
  or
    compile  -> bytecode  PUSH 2, PUSH 3, PUSH 4, MUL, ADD
    run on a stack VM                     -> 14`,
    },
  },

  examples: [
    {
      id: "tokenizer",
      title: "A lexer: turning text into tokens",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function tokenize(source) {
  const tokens = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (ch === " ") { i++; continue; }                 // skip whitespace
    if (/[0-9]/.test(ch)) {                            // a number: read all digits
      let num = "";
      while (i < source.length && /[0-9.]/.test(source[i])) num += source[i++];
      tokens.push({ type: "num", value: Number(num) });
      continue;
    }
    if ("+-*/()".includes(ch)) { tokens.push({ type: "op", value: ch }); i++; continue; }
    throw new SyntaxError("Unexpected character '" + ch + "' at " + i);
  }
  return tokens;
}

console.log(tokenize("12 + 3.5").map((t) => t.value));
console.log(tokenize("(1+2)*3").length);
try {
  tokenize("2 $ 3");
} catch (err) {
  console.log(err.name + ": " + err.message);
}`,
      expectedOutput: `[ 12, '+', 3.5 ]
7
SyntaxError: Unexpected character '$' at 2`,
      explanation: "The lexer walks the text once, grouping characters into meaningful units. Errors like an unknown character are detected before any code runs, which is exactly why a JavaScript syntax error prevents an entire script from executing.",
    },
    {
      id: "parser-interpreter",
      title: "A parser and a tree-walking interpreter",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const tokenize = (src) => src.match(/\\d+(\\.\\d+)?|[+\\-*/()]/g);

// Recursive descent parser. Grammar (lowest precedence first):
//   expr   = term (("+" | "-") term)*
//   term   = factor (("*" | "/") factor)*
//   factor = NUMBER | "(" expr ")"
function parse(tokens) {
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function expr() {
    let node = term();
    while (peek() === "+" || peek() === "-") node = { op: next(), left: node, right: term() };
    return node;
  }
  function term() {
    let node = factor();
    while (peek() === "*" || peek() === "/") node = { op: next(), left: node, right: factor() };
    return node;
  }
  function factor() {
    const t = next();
    if (t === "(") { const node = expr(); next(); return node; }
    return Number(t);
  }
  return expr();
}

// Interpreter: evaluate the tree recursively
function evaluate(node) {
  if (typeof node === "number") return node;
  const a = evaluate(node.left), b = evaluate(node.right);
  switch (node.op) {
    case "+": return a + b;
    case "-": return a - b;
    case "*": return a * b;
    case "/": return a / b;
  }
}

const ast = parse(tokenize("2 + 3 * 4"));
console.log(JSON.stringify(ast));
console.log(evaluate(ast));
console.log(evaluate(parse(tokenize("(2 + 3) * 4"))));`,
      expectedOutput: `{"op":"+","left":2,"right":{"op":"*","left":3,"right":4}}
14
20`,
      explanation: "Precedence comes from the grammar: `term` handles `*` and `/` *inside* `expr`, so `3 * 4` becomes a subtree before the addition. The interpreter evaluates the tree directly: simple and flexible, but each evaluation re-walks the tree, which is why production engines compile to bytecode instead.",
    },
    {
      id: "bytecode-vm",
      title: "Compiling an AST to bytecode and running it on a stack VM",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// AST for (2 + 3) * 4 - 1, as produced by a parser like the previous example
const ast = { op: "-", left: { op: "*", left: { op: "+", left: 2, right: 3 }, right: 4 }, right: 1 };

const OPCODES = { "+": "ADD", "-": "SUB", "*": "MUL", "/": "DIV" };

// Compiler: post-order walk emits operands before their operator
function compile(node, code = []) {
  if (typeof node === "number") {
    code.push(["PUSH", node]);
  } else {
    compile(node.left, code);
    compile(node.right, code);
    code.push([OPCODES[node.op]]);
  }
  return code;
}

// Virtual machine: a fetch-decode-execute loop over bytecode
function runVM(bytecode) {
  const stack = [];
  for (const [op, arg] of bytecode) {
    if (op === "PUSH") { stack.push(arg); continue; }
    const b = stack.pop(), a = stack.pop();
    if (op === "ADD") stack.push(a + b);
    else if (op === "SUB") stack.push(a - b);
    else if (op === "MUL") stack.push(a * b);
    else if (op === "DIV") stack.push(a / b);
  }
  return stack.pop();
}

const bytecode = compile(ast);
console.log(bytecode.map((ins) => ins.join(" ")));
console.log(runVM(bytecode));`,
      expectedOutput: `[ 'PUSH 2', 'PUSH 3', 'ADD', 'PUSH 4', 'MUL', 'PUSH 1', 'SUB' ]
19`,
      explanation: "Compilation happens once; the flat bytecode can be run many times without re-parsing or walking a tree. This is the core design of CPython, the JVM and V8's Ignition. Note the order: operators come after their operands (postfix / reverse Polish notation), which is exactly what a stack machine needs.",
    },
    {
      id: "compile-once",
      title: "Real world: compile once, run many (a template engine)",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Template engines (Handlebars, EJS) and regex engines "compile" patterns once
// into an efficient form, then execute that form for every render.
function compileTemplate(template) {
  // Parse ONCE: split into static text and variable slots
  const parts = template.split(/{{\\s*(\\w+)\\s*}}/);
  // Odd indexes are variable names; even indexes are literal text
  const renderers = parts.map((part, i) =>
    i % 2 === 0 ? () => part : (data) => String(data[part] ?? "")
  );
  // The "compiled" form: a function closed over the prepared renderers
  return (data) => renderers.map((render) => render(data)).join("");
}

const greet = compileTemplate("Hello {{ name }}, you have {{count}} new messages.");
console.log(greet({ name: "Ada", count: 3 }));
console.log(greet({ name: "Linus", count: 0 }));
console.log(greet({ name: "Grace" }));`,
      expectedOutput: `Hello Ada, you have 3 new messages.
Hello Linus, you have 0 new messages.
Hello Grace, you have  new messages.`,
      explanation: "Parsing the template is paid once; each render only runs prepared closures. The same separation between a compile phase and a run phase explains why you create `RegExp` objects outside loops, why prepared SQL statements are faster, and why frameworks precompile templates and JSX at build time.",
    },
  ],

  internals: `### Inside V8 when Node.js runs your file

1. **Parsing.** V8 *pre-parses* functions lazily: it only checks the syntax of function bodies and builds full ASTs when a function is first called, which speeds up startup for large bundles. Code caching can store compiled bytecode between runs.
2. **Ignition** generates bytecode from the AST and interprets it. Each operation has a **feedback vector slot** where inline caches record observed object shapes (hidden classes) and value types.
3. **Tier-up.** Counters on each function decide when to compile with **Sparkplug** (a fast baseline compiler that translates bytecode to machine code without optimization), then **Maglev**, and finally **TurboFan** for the hottest code. Optimized compilation runs on background threads.
4. **Speculation and deopt.** Optimized code contains cheap guards ("is this object still shape S1?"). When a guard fails, V8 performs an **eager deoptimization**, reconstructing interpreter frames from machine registers and resuming in Ignition. Repeated deopts are visible with \`node --trace-deopt\`.
5. **Garbage collection.** The young generation uses a parallel **Scavenger** that copies live objects between semi-spaces; the old generation uses **mark-compact** with concurrent marking on helper threads. You can raise the old-space limit with \`--max-old-space-size\` and inspect the heap with Chrome DevTools heap snapshots (\`node --inspect\`).

The **WebAssembly** pipeline is similar: \`.wasm\` bytecode is validated, compiled by the Liftoff baseline compiler for fast startup, then by TurboFan for peak performance.`,

  mistakes: [
    {
      title: "Thinking TypeScript types validate data at runtime",
      explanation: "Types are erased during compilation, so a value from `JSON.parse` or an HTTP request is whatever the sender sent. Validate input at runtime (for example with a schema library such as Zod).",
      wrong: { language: "typescript", code: `type Order = { id: string; total: number };\nconst order = (await req.json()) as Order; // no runtime check at all\norder.total.toFixed(2); // crashes if total is missing` },
      right: { language: "typescript", code: `const Order = z.object({ id: z.string(), total: z.number() });\nconst order = Order.parse(await req.json()); // throws a clear error on bad input` },
    },
    {
      title: "Micro-benchmarking without warm-up",
      explanation: "Running a snippet a handful of times measures the interpreter, parsing and compilation, not the optimized code your server will execute after warm-up. Use a benchmarking tool that warms up and runs many iterations, and benchmark realistic workloads.",
    },
    {
      title: "Unbounded caches and forgotten listeners",
      explanation: "The garbage collector only frees unreachable objects. A module-level Map that only grows, or listeners added per request and never removed, keep objects reachable forever and slowly exhaust the heap.",
      wrong: { language: "javascript", code: `const seen = new Map();\nfunction track(req) { seen.set(req.id, req); } // grows forever` },
      right: { language: "javascript", code: `const seen = new Map();\nfunction track(req) {\n  seen.set(req.id, req);\n  if (seen.size > 10_000) seen.delete(seen.keys().next().value); // evict oldest\n}` },
    },
    {
      title: "Changing object shapes in hot code",
      explanation: "Adding properties in different orders or deleting properties creates many hidden classes and makes property access polymorphic or megamorphic, preventing optimization. Initialise all properties in the constructor, in the same order.",
      wrong: { language: "javascript", code: `const p = {};\nif (hasX) p.x = 1;\np.y = 2;\ndelete p.x;` },
      right: { language: "javascript", code: `const p = { x: hasX ? 1 : undefined, y: 2 };` },
    },
  ],

  bestPractices: [
    "Run the type checker (`tsc --noEmit`) in CI even if your runtime strips types, and validate untrusted data at runtime.",
    "Write monomorphic hot paths: consistent argument types and object shapes created the same way.",
    "Compile expensive things once (regexes, templates, prepared statements) and reuse them.",
    "Bound every cache (size or TTL) and remove listeners and timers you no longer need.",
    "Ship source maps for production error reporting so stack traces point at your original code.",
    "Benchmark with warm-up and realistic data; profile with `node --cpu-prof` or DevTools before optimising.",
  ],

  interview: [
    {
      question: "Is JavaScript compiled or interpreted?",
      answer: "Both, depending on the stage. Modern engines parse JavaScript into an AST, compile it to bytecode, interpret the bytecode (V8's Ignition), and JIT-compile hot functions into optimized machine code (Sparkplug, Maglev, TurboFan in V8). Language-wise there is no separate ahead-of-time compile step for the developer, which is why it is often called interpreted.",
      level: "intermediate",
    },
    {
      question: "What is a JIT compiler and what is deoptimization?",
      answer: "A just-in-time compiler compiles code to machine code while the program runs, using profiling information gathered by the interpreter (observed types and shapes) to generate specialised fast code. Because that code relies on speculation, it contains guards; when a guard fails (for example a function that always received numbers gets a string), the engine deoptimizes: discards the optimized code and resumes execution in the interpreter.",
      level: "advanced",
    },
    {
      question: "What is an abstract syntax tree and where is it used outside compilers?",
      answer: "An AST is a tree representation of the program's syntactic structure, with nodes for expressions, statements and declarations, without formatting details. Linters (ESLint rules visit nodes), formatters (Prettier prints the AST), bundlers (finding imports), minifiers, codemods and IDE features like rename-symbol all work on ASTs.",
      level: "intermediate",
    },
    {
      question: "How does garbage collection work in JavaScript, and can you still leak memory?",
      answer: "Engines use tracing GC: starting from roots (globals, the stack, active closures) they mark reachable objects and reclaim the rest. V8's collector is generational: a frequently collected young generation and a less frequently collected old generation with concurrent marking. Leaks still happen whenever code keeps unwanted references reachable: growing caches, global arrays, uncleared timers or listeners, closures capturing large objects. Use bounded caches, WeakMap/WeakRef and heap snapshots to find them.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "evaluate-rpn",
      title: "Run a stack machine",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `evaluateRPN(tokens)` that evaluates an expression in reverse Polish notation (the order a stack VM executes). Tokens are numeric strings or one of `+`, `-`, `*`, `/`. For each number, push it; for each operator, pop the right operand, then the left operand, and push the result. Return the final value. Throw `Error(\"Stack underflow\")` if an operator finds fewer than two values.",
      requirements: ["Push numbers as numbers", "Pop right operand first", "Support + - * /", "Throw on underflow"],
      input: `evaluateRPN(["2", "3", "4", "*", "+"])`,
      expectedOutput: "14",
      starter: `function evaluateRPN(tokens) {
  const stack = [];
  return stack.pop();
}
`,
      hints: [
        "Loop over tokens; if a token is an operator, pop twice, otherwise push `Number(token)`.",
        "Order matters for `-` and `/`: the first value you pop is the right-hand operand.",
        "Check `stack.length < 2` before popping for an operator.",
      ],
      tests: [
        { description: "2 + 3 * 4", call: `evaluateRPN(["2", "3", "4", "*", "+"])`, expected: 14 },
        { description: "subtraction order", call: `evaluateRPN(["10", "4", "-"])`, expected: 6 },
        { description: "division order", call: `evaluateRPN(["20", "5", "/"])`, expected: 4 },
        { description: "(2 + 3) * 4 - 1", call: `evaluateRPN(["2", "3", "+", "4", "*", "1", "-"])`, expected: 19 },
        { description: "underflow", call: `(() => { try { evaluateRPN(["1", "+"]); return "no error"; } catch (e) { return e.message; } })()`, expected: "Stack underflow", hidden: true },
      ],
      solution: `function evaluateRPN(tokens) {
  const stack = [];
  const ops = {
    "+": (a, b) => a + b,
    "-": (a, b) => a - b,
    "*": (a, b) => a * b,
    "/": (a, b) => a / b,
  };
  for (const token of tokens) {
    if (token in ops) {
      if (stack.length < 2) throw new Error("Stack underflow");
      const b = stack.pop();
      const a = stack.pop();
      stack.push(ops[token](a, b));
    } else {
      stack.push(Number(token));
    }
  }
  return stack.pop();
}`,
      explanation: "This is the execution loop of a stack-based virtual machine. Operands are pushed, operators consume the top two values. Popping the right operand first preserves the meaning of non-commutative operators like `-` and `/`. A lookup table of operations replaces a long `switch`, a pattern real interpreters use as a dispatch table.",
    },
    {
      kind: "code",
      id: "infix-to-rpn",
      title: "Compile infix expressions to stack bytecode",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`toRPN(expression)\` that compiles an infix arithmetic expression (numbers, \`+ - * /\`, parentheses, spaces) into an array of RPN tokens using Dijkstra's **shunting-yard** algorithm. \`*\` and \`/\` have higher precedence than \`+\` and \`-\`; all four operators are left-associative.`,
      requirements: ["Tokenize numbers (including multi-digit)", "Respect precedence", "Respect left associativity", "Handle parentheses"],
      input: `toRPN("2 + 3 * 4")`,
      expectedOutput: `[ '2', '3', '4', '*', '+' ]`,
      starter: `function toRPN(expression) {
  return expression.split(" ");
}
`,
      hints: [
        "Tokenize with a regex such as `/\\d+(\\.\\d+)?|[+\\-*/()]/g`.",
        "Numbers go straight to the output. Operators go onto an operator stack, but first pop to the output any operators with greater or equal precedence (left associativity).",
        "On `(` push it; on `)` pop operators to the output until the matching `(`, then discard it. At the end, pop all remaining operators.",
      ],
      tests: [
        { description: "precedence", call: `toRPN("2 + 3 * 4")`, expected: ["2", "3", "4", "*", "+"] },
        { description: "parentheses", call: `toRPN("(2 + 3) * 4")`, expected: ["2", "3", "+", "4", "*"] },
        { description: "left associativity", call: `toRPN("10 - 4 - 3")`, expected: ["10", "4", "-", "3", "-"] },
        { description: "no spaces and multi-digit", call: `toRPN("12*(3+40)/2")`, expected: ["12", "3", "40", "+", "*", "2", "/"] },
        { description: "nested parentheses", call: `toRPN("((1+2)*(3-1))")`, expected: ["1", "2", "+", "3", "1", "-", "*"], hidden: true },
      ],
      solution: `function toRPN(expression) {
  const tokens = expression.match(/\\d+(\\.\\d+)?|[+\\-*/()]/g) ?? [];
  const precedence = { "+": 1, "-": 1, "*": 2, "/": 2 };
  const output = [];
  const ops = [];
  for (const t of tokens) {
    if (t in precedence) {
      while (ops.length && ops.at(-1) !== "(" && precedence[ops.at(-1)] >= precedence[t]) {
        output.push(ops.pop());
      }
      ops.push(t);
    } else if (t === "(") {
      ops.push(t);
    } else if (t === ")") {
      while (ops.length && ops.at(-1) !== "(") output.push(ops.pop());
      ops.pop(); // discard "("
    } else {
      output.push(t);
    }
  }
  while (ops.length) output.push(ops.pop());
  return output;
}`,
      explanation: "Shunting-yard is a classic compiler technique: it turns precedence and parentheses into a flat postfix sequence that a stack machine executes without any further parsing. Popping operators of *equal* precedence before pushing implements left associativity (`10 - 4 - 3` is `(10 - 4) - 3`). Combined with `evaluateRPN`, you now have a complete compile-then-execute pipeline.",
    },
    {
      kind: "self-check",
      id: "describe-pipelines",
      title: "Describe real language pipelines",
      difficulty: "medium",
      language: "text",
      prompt: `For each of the following, describe in one or two sentences what happens between the source file and CPU instructions, and when type errors are reported:

1. \`main.go\` built with \`go build\`
2. \`app.py\` run with CPython 3.13
3. \`server.ts\` run with \`node server.ts\` (Node.js 24) after \`tsc --noEmit\` in CI
4. \`Main.java\` run on the JVM`,
      requirements: ["Cover all four", "Name the intermediate form (machine code, bytecode, JavaScript)", "State when type errors appear"],
      hints: [
        "Ask: is there a separate build step, and what does it output?",
        "Ask: is there a JIT at runtime? CPython 3.13 ships an experimental, disabled-by-default JIT.",
      ],
      checklist: [
        "Go is compiled ahead of time to a native binary for one OS/architecture; type errors are compile errors",
        "CPython compiles to bytecode (cached in __pycache__ .pyc files) and interprets it; type hints are not enforced at runtime, so type errors appear only when the faulty operation executes (or via a separate checker such as mypy)",
        "Node.js strips TypeScript types and runs the JavaScript through V8 (bytecode, then JIT); type errors are caught only by tsc in CI, never at runtime",
        "javac compiles Java to JVM bytecode (.class files); the JVM interprets and JIT-compiles hot code (HotSpot C1/C2); type errors are compile errors",
      ],
      solution: `1. Go: "go build" lexes, parses, type-checks and compiles ahead of time into a
   self-contained native binary for the target OS/CPU. Type errors stop the build.
2. CPython 3.13: source is compiled to bytecode (cached as .pyc) at import time and
   executed by the bytecode interpreter. Type hints are ignored at runtime; a wrong
   type fails only when that operation runs (mypy/pyright can check earlier).
   3.13 includes an experimental JIT that is off by default.
3. Node.js 24: type annotations are stripped, the remaining JavaScript is parsed by
   V8, compiled to Ignition bytecode, interpreted and JIT-compiled when hot.
   Type errors exist only in tsc's report in CI; the runtime never sees types.
4. Java: javac compiles to platform-independent bytecode (.class/.jar). The JVM
   interprets it and HotSpot JIT-compiles hot methods to machine code.
   Type errors are reported by javac before anything runs.`,
      explanation: "\"Compiled vs interpreted\" is a property of an implementation's pipeline. Being able to describe the pipeline, including where checks happen, is more useful than the label, and is a common interview question.",
    },
  ],

  quiz: [
    {
      id: "q-stage",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which stage of a language pipeline turns a sequence of tokens into a tree that reflects operator precedence?",
      options: ["Lexing", "Parsing", "Code generation", "Garbage collection"],
      answer: 1,
      explanation: "The parser applies the grammar to the token stream and produces the AST. The lexer only splits text into tokens.",
    },
    {
      id: "q-ts-runtime",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "When a TypeScript program runs, the runtime checks values against their declared types.",
      answer: false,
      explanation: "Types are erased (compiled away or stripped). Runtime checks must be written explicitly, for example with a schema validator.",
    },
    {
      id: "q-rpn-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A stack VM executes `PUSH 8, PUSH 2, PUSH 3, MUL, SUB`. What value is left on the stack?",
      options: ["18", "2", "30", "-2"],
      answer: 1,
      explanation: "`2 * 3` = 6 is pushed, then `SUB` pops 6 (right) and 8 (left): 8 - 6 = 2.",
    },
    {
      id: "q-deopt",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A hot function `area(shape)` is fast in benchmarks but slows down in production, where shapes are created with properties in many different orders. What is the most likely cause?",
      options: [
        "The garbage collector is disabled in production",
        "Inline caches see many hidden classes, so the optimized code becomes megamorphic or deoptimizes",
        "Production uses an interpreter instead of V8",
        "Property order changes the result of the calculation",
      ],
      answer: 1,
      explanation: "V8 specialises property access on the object shapes it has observed. Many different shapes make access sites megamorphic and can cause deoptimization. Creating objects consistently (same properties, same order) fixes it.",
    },
    {
      id: "q-leak",
      format: "multiple",
      category: "bug",
      difficulty: "medium",
      prompt: "Which of these can leak memory in a long-running Node.js server despite garbage collection? (Select all that apply)",
      options: [
        "A module-level `Map` that stores every request by ID and never deletes",
        "`setInterval` callbacks that are never cleared and reference large objects",
        "A local array created inside a request handler and not returned",
        "Event listeners added per request to a long-lived emitter and never removed",
      ],
      answers: [0, 1, 3],
      explanation: "Leaks are unwanted references that keep objects reachable. A local array becomes unreachable when the handler returns and is collected.",
    },
    {
      id: "q-jit-name",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "What is the name of V8's bytecode interpreter?",
      accepted: ["Ignition", "ignition"],
      explanation: "Ignition generates and interprets bytecode; Sparkplug, Maglev and TurboFan are the compiler tiers above it.",
    },
  ],

  recap: [
    "Source code goes through lexing (tokens), parsing (AST), analysis and code generation before it can run.",
    "AOT compilers produce machine code before running; interpreters execute directly; most modern runtimes combine bytecode VMs with JIT compilation.",
    "V8 interprets bytecode with Ignition, then tiers up hot code through Sparkplug, Maglev and TurboFan, deoptimizing when speculation fails.",
    "Transpilers such as tsc and esbuild compile to JavaScript; TypeScript types are erased and never checked at runtime.",
    "Tracing garbage collectors free unreachable objects; leaks are references you keep by accident.",
  ],

  flashcards: [
    { id: "fc-ast", kind: "definition", front: "Abstract syntax tree (AST)", back: "A tree of the program's syntactic structure produced by the parser. Used by compilers, linters, formatters, bundlers and codemods." },
    { id: "fc-jit", kind: "concept", front: "Just-in-time compilation", back: "Compiling code to machine code at runtime, using profiling feedback to specialise hot paths; guarded by checks that trigger deoptimization when assumptions break." },
    { id: "fc-bytecode", kind: "definition", front: "Bytecode", back: "A compact, CPU-independent instruction set executed by a virtual machine (JVM, CPython, V8 Ignition, WebAssembly)." },
    { id: "fc-gc-roots", kind: "interview", front: "What does a tracing garbage collector start from?", back: "Roots: global objects, the current call stack and registers, and other engine-held references. Everything reachable from roots survives; the rest is freed." },
    { id: "fc-erasure", kind: "mistake", front: "`const user = data as User;` validates the data", back: "No: TypeScript types and assertions are erased. Validate untrusted input at runtime." },
  ],

  references: [
    { label: "V8 blog: Ignition and TurboFan pipeline", url: "https://v8.dev/blog/launching-ignition-and-turbofan" },
    { label: "V8 blog: Sparkplug, a non-optimizing compiler", url: "https://v8.dev/blog/sparkplug" },
    { label: "V8 blog: Maglev, V8's fastest optimizing JIT", url: "https://v8.dev/blog/maglev" },
    { label: "V8 blog: Trash talk, the Orinoco garbage collector", url: "https://v8.dev/blog/trash-talk" },
    { label: "Node.js docs: Running TypeScript natively", url: "https://nodejs.org/api/typescript.html" },
    { label: "Crafting Interpreters (free online book)", url: "https://craftinginterpreters.com/" },
  ],
};

export default compilationAndInterpretation;
