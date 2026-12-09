import type { Lesson } from "@/types/content";

const executionContextsAndTheCallStack: Lesson = {
  slug: "execution-contexts-and-the-call-stack",
  title: "Execution Contexts: Creation Phase, Execution Phase and the Context Stack",
  level: "intermediate",
  minutes: 35,
  summary: "Look inside the call stack: what an execution context contains, what the engine does in the creation and execution phases, and how scope, hoisting and `this` all fall out of this one model.",
  objectives: [
    "List the components of an execution context: environments, this binding, realm",
    "Describe the creation phase and the execution phase of global and function code",
    "Trace the execution context stack through nested and recursive calls",
    "Explain how an environment can outlive the context that created it",
  ],
  keyConcepts: ["Execution context", "Global execution context", "Function execution context", "LexicalEnvironment", "VariableEnvironment", "Environment record", "Creation phase", "Execution phase", "Execution context stack", "this binding"],

  what: `An **execution context** is the bookkeeping record the engine creates to run a piece of code. It answers three questions for the code currently running: *which variables can I see?*, *what is \`this\`?*, and *where do I continue when I am done?*

There are three main kinds:

- The **global execution context**, created once when a script starts.
- A **function execution context**, created for **every call** of a function (two calls → two contexts, even for the same function).
- A **module** context for each ES module, plus a context for code run with \`eval\`.

Contexts are kept on the **execution context stack**, which is what developer tools call the **call stack**. The Introduction module showed frames being pushed and popped; this lesson looks at what each frame contains and how it is built.`,

  why: `The execution context model is the single idea behind several topics that otherwise look unrelated:

- **Hoisting** is what the *creation phase* of a context does.
- **Scope** is the chain of environments a context points to.
- **Closures** happen when an environment outlives the context that created it.
- **\`this\`** is a binding set when the context is created, based on how the function was called.

In production this matters when you debug: DevTools' *Scope* pane shows exactly these environments (Local, Block, Closure, Script, Global) for the selected stack frame. Knowing what each one is turns a confusing debugger panel into a precise map of your program's state.`,

  how: `Running any code follows the same two-phase pattern:

### 1. Creation phase (declaration instantiation)

Before the first statement runs, the engine:

1. Creates a new **environment record** for the code, with an **outer** reference to the environment where the function was *defined* (lexical scoping).
2. Binds the **parameters** to the argument values (and creates \`arguments\` for non-arrow functions).
3. Scans the body for declarations: \`var\` → \`undefined\`, function declarations → function objects, \`let\`/\`const\`/\`class\` → uninitialised.
4. Determines the **\`this\` binding** (for function contexts) from the way the function was called.
5. **Pushes** the context onto the execution context stack. It is now the *running execution context*.

### 2. Execution phase

Statements run top to bottom. Assignments update bindings, \`let\`/\`const\` declarations initialise theirs, and calls create new contexts on top of the stack. When the function returns (or throws), its context is **popped** and the context below resumes exactly where it paused.`,

  subtopics: [
    {
      title: "What an execution context contains",
      body: `In the ECMAScript specification, a context for ordinary code has these components:

| Component | Holds |
|---|---|
| **LexicalEnvironment** | The environment record used to resolve identifiers: \`let\`, \`const\`, \`class\`, and (via blocks) the current block's bindings. Changes as execution enters and leaves blocks. |
| **VariableEnvironment** | The environment record holding \`var\` declarations and function declarations of the function. Fixed for the whole call. |
| **Function** | The function object being executed (\`null\` for scripts and modules). |
| **Realm** | The set of built-ins (\`Array\`, \`Object\`, the global object) the code belongs to. An iframe has a different realm, which is why \`instanceof Array\` can fail across frames. |
| **ScriptOrModule** | The script or module the code came from. |

The **\`this\` value** lives in the function's environment record (a *Function Environment Record*), not directly on the context. Each environment record also has an **[[OuterEnv]]** pointer: following these pointers *is* the scope chain.`,
    },
    {
      title: "The global execution context",
      body: `When a script starts, the engine creates the global context. Its creation phase:

- Uses the **global environment record** (object record backed by \`globalThis\`, plus a declarative record for top-level \`let\`/\`const\`/\`class\`).
- Hoists every top-level \`var\` (as a global object property) and function declaration, and creates uninitialised top-level \`let\`/\`const\`/\`class\` bindings.
- Sets \`this\` to the global object in classic scripts (in ES modules, top-level \`this\` is \`undefined\`).

The global context stays at the bottom of the stack for as long as the script runs. When the script's top-level code finishes, the stack becomes empty, and only then can the event loop run queued callbacks.`,
    },
    {
      title: "Function execution contexts: creation then execution",
      body: `Each call creates a **brand-new** context with a fresh environment record. That is why locals of one call never leak into another, and why recursion works: each recursive call has its own \`n\`.

The creation phase explains three familiar behaviours:

- Parameters already hold their arguments on the first line.
- \`var\` locals read as \`undefined\` before their assignment.
- \`let\`/\`const\` locals throw if accessed early (TDZ).

Blocks inside the function do not create new execution contexts. Entering a block that declares \`let\`/\`const\` creates a new *declarative environment* and temporarily makes it the context's LexicalEnvironment; leaving the block restores the previous one.`,
      code: {
        language: "javascript",
        code: `function order(item, qty) {
  // Creation phase already did:
  //   item = "tea", qty = 2           (parameters)
  //   discount = undefined            (var)
  //   total → uninitialised           (const, TDZ)
  //   format → function object        (function declaration)
  //   this → depends on the call
  var discount = 0.1;
  const total = qty * 4 * (1 - discount);
  return format(item, total);

  function format(name, amount) {
    return name + ": " + amount.toFixed(2);
  }
}
order("tea", 2); // "tea: 7.20"`,
      },
    },
    {
      title: "The execution context stack (the call stack)",
      body: `The engine keeps contexts in a LIFO stack. Only the **top** context (the *running execution context*) executes. Calling a function suspends the current context and pushes a new one; returning pops it and resumes the caller with its environments intact.

Asynchronous callbacks fit the same model: when a timer fires, the event loop pushes a new context for the callback onto an *empty* stack (apart from the global context's internal state). That is why the callback's stack trace does not show the code that scheduled it, and why DevTools adds "async stack traces" as a separate feature.`,
    },
    {
      title: "Environments can outlive their context",
      body: `A context is popped when its function returns, but its **environment record** is an ordinary heap object. If something still references it, it stays alive.

Every function object stores a reference to the environment it was created in (the spec calls it \`[[Environment]]\`). When an inner function is returned or stored somewhere, it keeps its parent's environment reachable, so the inner function can keep reading and updating variables of a call that has already finished. That is a **closure**, covered in depth in the Closures module. The execution context is gone; the environment is not.`,
    },
    {
      title: "How the this binding is chosen",
      body: `\`this\` is decided when a function context is **created**, based on the call, not the definition (arrow functions are the exception):

- \`obj.method()\` → \`this\` is \`obj\`.
- Plain call \`fn()\` → \`undefined\` in strict mode, the global object in sloppy mode.
- \`new Fn()\` → a newly created object.
- \`fn.call(x)\`, \`fn.apply(x)\`, \`fn.bind(x)\` → \`x\`.
- **Arrow functions** have no own \`this\`: their environment record does not bind it, so \`this\` is resolved lexically from the enclosing context, like any other variable.

The full rules (including priorities) are covered in the Objects and \`this\` module.`,
    },
  ],

  syntax: {
    body: "There is no syntax for execution contexts, but you can observe them: `console.trace()` prints the stack, and DevTools' Scope pane shows the environments of the selected frame.",
    code: {
      language: "javascript",
      code: `function inner() {
  debugger;           // pause here in DevTools:
                      //   Call Stack: inner ← outer ← (anonymous/global)
                      //   Scope: Local (inner), Closure (outer), Script, Global
  console.trace("stack at inner");
}
function outer() {
  const fromOuter = 1;
  return function () { return inner() + fromOuter; };
}
outer()();`,
    },
  },

  examples: [
    {
      id: "ec-creation-phase",
      title: "Observing the creation phase from the first line",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function checkout(customer) {
  // Nothing below has executed yet, but every binding already exists.
  console.log("param:", customer);
  console.log("var:", discount);
  console.log("function:", typeof applyDiscount);
  try {
    console.log(total);
  } catch (err) {
    console.log("const:", err.name);
  }

  var discount = 0.25;
  const total = applyDiscount(100);
  console.log("total:", total);

  function applyDiscount(amount) {
    return amount * (1 - discount);
  }
}

checkout("Ada");`,
      expectedOutput: `param: Ada
var: undefined
function: function
const: ReferenceError
total: 75`,
      explanation: "On the first line of the body the creation phase has already bound the parameter, initialised `discount` to `undefined`, created `applyDiscount` as a function and left `total` uninitialised. The execution phase then assigns values in order.",
    },
    {
      id: "ec-stack-trace",
      title: "Tracing the execution context stack",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const stack = ["global"];

function enter(name) {
  stack.push(name);
  console.log("push", stack.join(" > "));
}
function leave() {
  const name = stack.pop();
  console.log("pop ", name, "→ back in", stack[stack.length - 1]);
}

function loadPage() {
  enter("loadPage");
  fetchUser();
  render();
  leave();
}
function fetchUser() {
  enter("fetchUser");
  leave();
}
function render() {
  enter("render");
  formatTitle();
  leave();
}
function formatTitle() {
  enter("formatTitle");
  leave();
}

loadPage();`,
      expectedOutput: `push global > loadPage
push global > loadPage > fetchUser
pop  fetchUser → back in loadPage
push global > loadPage > render
push global > loadPage > render > formatTitle
pop  formatTitle → back in render
pop  render → back in loadPage
pop  loadPage → back in global`,
      explanation: "We mirror the engine's stack in an array. Each call pushes a context on top; the caller is suspended until the callee returns. `fetchUser` and `render` are never on the stack together: they run one after another, each on top of `loadPage`.",
    },
    {
      id: "ec-fresh-per-call",
      title: "Every call gets its own context and environment",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function factorial(n) {
  const indent = "  ".repeat(5 - n);
  console.log(indent + "context for n =", n);
  if (n <= 1) return 1;
  const result = n * factorial(n - 1); // this context waits here
  console.log(indent + "resume n =", n, "result =", result);
  return result;
}

factorial(4);`,
      expectedOutput: `  context for n = 4
    context for n = 3
      context for n = 2
        context for n = 1
      resume n = 2 result = 2
    resume n = 3 result = 6
  resume n = 4 result = 24`,
      explanation: "Four contexts for the same function are on the stack at the deepest point, each with its own `n`, `indent` and `result`. When the innermost returns, the context below resumes with its own variables untouched, which is only possible because every call has a separate environment record.",
    },
    {
      id: "ec-environment-outlives",
      title: "An environment outliving its execution context",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function createSession(user) {
  let requests = 0;        // lives in createSession's environment record
  console.log("context for createSession is about to be popped");
  return {
    track() {
      requests++;
      return \`\${user}: \${requests} request(s)\`;
    },
  };
}

const session = createSession("ada");
// createSession's context is gone from the stack, but its environment
// is still referenced by track's [[Environment]].
console.log(session.track());
console.log(session.track());

const other = createSession("lin"); // a new call → a new environment
console.log(other.track());
console.log(session.track());`,
      expectedOutput: `context for createSession is about to be popped
ada: 1 request(s)
ada: 2 request(s)
context for createSession is about to be popped
lin: 1 request(s)
ada: 3 request(s)`,
      explanation: "After `createSession` returns, its execution context is popped, but `track` holds a reference to the environment record containing `user` and `requests`, so it stays alive on the heap. Each call to `createSession` created a separate environment, so the two sessions count independently. This is the mechanism behind closures.",
    },
    {
      id: "ec-this-binding",
      title: "Real-world: this is bound per call, arrows inherit it",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `"use strict";

const uploader = {
  name: "uploader",
  start() {
    // this = uploader, because start was called as uploader.start()
    const report = () => this.name;          // arrow: lexical this
    function plain() {
      return this === undefined ? "undefined" : this.name; // own this
    }
    return [report(), plain()];
  },
};

console.log(uploader.start());

const detached = uploader.start;
try {
  detached(); // plain call: this is undefined in strict mode
} catch (err) {
  console.log(err.name + ": this was undefined in the detached call");
}`,
      expectedOutput: `[ 'uploader', 'undefined' ]
TypeError: this was undefined in the detached call`,
      explanation: "`this` is set when a context is created, from the shape of the call. `uploader.start()` binds `this` to `uploader`. The inner `plain()` is a plain call, so its own context gets `this = undefined` (strict mode). The arrow function has no `this` of its own and resolves it from `start`'s context. Calling a detached method creates a context with `this = undefined`, so reading `this.name` throws: the classic \"lost this\" bug with callbacks such as `setTimeout(obj.method)` or event handlers.",
    },
  ],

  visualization: {
    id: "js-call-stack",
    caption: "Step through nested calls and watch each execution context being created (creation phase), pushed, executed and popped. Pay attention to the paused caller frames: each keeps its own variables while the function on top runs.",
  },

  internals: `### Specification view

The spec defines the **running execution context** as the top of the execution context stack. Calling a function performs, roughly:

1. \`PrepareForOrdinaryCall\`: create a new context, create a **Function Environment Record** whose \`[[OuterEnv]]\` is the callee's \`[[Environment]]\` slot (captured when the function object was created), set LexicalEnvironment and VariableEnvironment, push the context.
2. \`OrdinaryCallBindThis\`: unless the function is an arrow (\`[[ThisMode]]\` is *lexical*), bind \`this\` (wrapping primitives and replacing \`undefined\` with the global object in sloppy mode).
3. \`FunctionDeclarationInstantiation\`: bind parameters, create \`arguments\`, hoist declarations.
4. Evaluate the body (execution phase), then pop the context.

### Engine view (V8)

Engines implement this model efficiently rather than literally:

- A **stack frame** on the machine stack holds the return address, the function, the receiver (\`this\`), arguments and **registers** for locals that are not captured.
- Variables captured by inner functions are placed in a heap-allocated **Context** object; the frame points to it, and inner function objects point to it too. That heap object is what survives after the frame is popped.
- Scope analysis happens at parse time, so most lookups compile to a register access or "context N levels up, slot M" instead of a by-name search.
- Frames of optimised code may look different from interpreter frames; **deoptimisation** reconstructs interpreter frames when needed, which is why the debugger can always show you locals.

> [!NOTE]
> The terms "creation phase" and "execution phase" are a teaching model. The spec names the steps *declaration instantiation* and *evaluation*, but the model accurately predicts behaviour.`,

  mistakes: [
    {
      title: "Thinking a function's scope is determined by its caller",
      explanation: "A new context's outer environment is the function's **definition** environment (`[[Environment]]`), never the caller's context. Calling a function from inside another function does not give it access to the caller's locals.",
      wrong: { language: "javascript", code: `function log() { console.log(requestId); } // expects the caller's variable\nfunction handle() {\n  const requestId = 42;\n  log(); // ReferenceError: requestId is not defined\n}` },
      right: { language: "javascript", code: `function log(requestId) { console.log(requestId); }\nfunction handle() {\n  const requestId = 42;\n  log(requestId); // pass data explicitly\n}` },
    },
    {
      title: "Losing this by detaching a method",
      explanation: "`this` is bound per call. Passing `obj.method` as a callback creates a plain call later, so `this` is `undefined` (strict) or the global object (sloppy). Bind it or wrap it in an arrow.",
      wrong: { language: "javascript", code: `setTimeout(uploader.start, 100); // this is not uploader inside start` },
      right: { language: "javascript", code: `setTimeout(() => uploader.start(), 100);\n// or: setTimeout(uploader.start.bind(uploader), 100);` },
    },
    {
      title: "Expecting locals to survive between calls",
      explanation: "Each call gets a fresh environment, so local variables start over every time. To keep state between calls, store it in an outer scope (a closure), an object property or a module-level variable you control deliberately.",
      wrong: { language: "javascript", code: `function nextId() {\n  let id = 0;\n  return ++id; // always 1\n}` },
      right: { language: "javascript", code: `let lastId = 0;\nfunction nextId() {\n  return ++lastId; // 1, 2, 3, ...\n}` },
    },
  ],

  bestPractices: [
    "Pass data to functions through parameters instead of relying on variables of whoever calls them.",
    "Use DevTools' Scope pane while paused to inspect each environment (Local, Block, Closure, Script, Global) of a stack frame.",
    "Use arrow functions for callbacks that need the surrounding `this`; use methods or regular functions when `this` must be the receiver.",
    "Keep call chains shallow and functions small so stack traces stay readable and each context has a clear purpose.",
    "Be deliberate about what inner functions capture: anything they reference keeps its environment alive (see the memory lesson).",
  ],

  interview: [
    {
      question: "What is an execution context?",
      answer: "It is the internal record the engine uses to track the evaluation of code: its LexicalEnvironment and VariableEnvironment (environment records that resolve identifiers, linked by outer references into the scope chain), the `this` binding (stored in function environment records), the function being run, the realm and the script or module. One global context is created at start-up and a new function context is created for every call.",
      level: "intermediate",
    },
    {
      question: "Describe the creation phase and execution phase of a function call.",
      answer: "In the creation phase the engine creates a new environment whose outer reference is the function's definition environment, binds parameters, creates `arguments`, hoists `var` (as `undefined`) and function declarations (as functions), creates uninitialised `let`/`const`/`class` bindings, determines `this`, and pushes the context. In the execution phase it runs the statements in order, assigning values and initialising lexical bindings, then pops the context on return or throw.",
      level: "intermediate",
    },
    {
      question: "What is the difference between the execution context stack and the scope chain?",
      answer: "The stack is the *dynamic* order of active calls (who called whom); it determines where execution resumes after a return. The scope chain is the *lexical* chain of environments (where code was written); it determines how names resolve. A function called from deep inside another function still resolves names through its definition scope, not through the stack.",
      level: "advanced",
    },
    {
      question: "How can a variable live on after its function returned?",
      answer: "The function's execution context is popped, but its environment record is a heap object. Any inner function created during the call stores a reference to it in its `[[Environment]]` slot. While that inner function is reachable, so is the environment, and the garbage collector keeps it alive. This is how closures work.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ec-ex-tracer",
      title: "Build a call tracer",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createTracer()` returning `{ call(name, fn), log }`. `call` simulates entering an execution context: it pushes `name` on an internal stack, appends `` `enter ${name} (depth ${depth})` `` to `log` (depth = stack size after pushing), runs `fn()`, appends `` `leave ${name}` ``, pops, and returns `fn`'s result. The `leave` entry and the pop must happen **even if `fn` throws** (the error must still propagate). Nested `call`s inside `fn` should produce nested depths.",
      requirements: ["`log` is an array of strings", "Depth reflects the current stack size", "Use try/finally so `leave` is logged on errors", "Return the callback's return value"],
      input: "t.call('a', () => t.call('b', () => 1))",
      expectedOutput: "log: ['enter a (depth 1)', 'enter b (depth 2)', 'leave b', 'leave a']",
      starter: `function createTracer() {
  const stack = [];
  const log = [];
  return {
    log,
    call(name, fn) {
      // push, log enter, run fn, log leave, pop
      return fn();
    },
  };
}
`,
      hints: [
        "Push first, then log with `stack.length` as the depth.",
        "Wrap `return fn();` in `try { ... } finally { ... }` and do the leave logging and `stack.pop()` in `finally`.",
      ],
      tests: [
        { description: "single call", call: "(() => { const t = createTracer(); const r = t.call('main', () => 7); return [r, t.log]; })()", expected: [7, ["enter main (depth 1)", "leave main"]] },
        { description: "nested calls", call: "(() => { const t = createTracer(); t.call('a', () => t.call('b', () => 1)); return t.log; })()", expected: ["enter a (depth 1)", "enter b (depth 2)", "leave b", "leave a"] },
        { description: "sequential siblings reuse depth", call: "(() => { const t = createTracer(); t.call('a', () => { t.call('b', () => 0); t.call('c', () => 0); }); return t.log; })()", expected: ["enter a (depth 1)", "enter b (depth 2)", "leave b", "enter c (depth 2)", "leave c", "leave a"] },
        { description: "unwinds on errors and rethrows", call: "(() => { const t = createTracer(); try { t.call('a', () => t.call('b', () => { throw new Error('boom'); })); } catch (e) { t.log.push('caught ' + e.message); } t.call('z', () => 0); return t.log; })()", expected: ["enter a (depth 1)", "enter b (depth 2)", "leave b", "leave a", "caught boom", "enter z (depth 1)", "leave z"], hidden: true },
      ],
      solution: `function createTracer() {
  const stack = [];
  const log = [];
  return {
    log,
    call(name, fn) {
      stack.push(name);
      log.push(\`enter \${name} (depth \${stack.length})\`);
      try {
        return fn();
      } finally {
        log.push(\`leave \${name}\`);
        stack.pop(); // always unwind, like the engine popping a frame
      }
    },
  };
}`,
      explanation: "The tracer mirrors the execution context stack: push on entry, pop on exit. When an exception is thrown, the engine pops every context between the throw site and the matching `catch`; `finally` lets the tracer do the same, so the depth is correct for later calls (the hidden test checks that `z` is back at depth 1).",
    },
    {
      kind: "code",
      id: "ec-ex-max-depth",
      title: "Maximum stack depth of a call tree",
      difficulty: "medium",
      language: "javascript",
      prompt: "A program's calls are described as a tree: `{ name, calls: [ ...child nodes ] }`, where children are called one after another. The root represents the global context. Write `maxStackDepth(tree)` returning the largest number of contexts on the stack at once (the root alone counts as 1), and `peakStack(tree)` returning the names on the stack at the **first** moment that maximum is reached, bottom to top.",
      requirements: ["Sibling calls do not stack on each other", "The root counts as depth 1", "`peakStack` returns the first deepest path, bottom to top"],
      input: "maxStackDepth({ name: 'global', calls: [{ name: 'a', calls: [] }, { name: 'b', calls: [{ name: 'c', calls: [] }] }] })",
      expectedOutput: "3, and peakStack → ['global', 'b', 'c']",
      starter: `function maxStackDepth(tree) {
  return 1;
}

function peakStack(tree) {
  return [tree.name];
}
`,
      hints: [
        "Depth of a node = 1 + the maximum depth among its children (0 if none).",
        "For `peakStack`, recurse into each child, keep the path of the first child with the strictly largest depth, and prepend the current name.",
      ],
      tests: [
        { description: "root only", call: "maxStackDepth({ name: 'global', calls: [] })", expected: 1 },
        { description: "siblings do not stack", call: "maxStackDepth({ name: 'global', calls: [{ name: 'a', calls: [] }, { name: 'b', calls: [] }] })", expected: 2 },
        { description: "deepest branch wins", call: "maxStackDepth({ name: 'global', calls: [{ name: 'a', calls: [] }, { name: 'b', calls: [{ name: 'c', calls: [] }] }] })", expected: 3 },
        { description: "peak stack path", call: "peakStack({ name: 'global', calls: [{ name: 'a', calls: [] }, { name: 'b', calls: [{ name: 'c', calls: [] }] }] })", expected: ["global", "b", "c"] },
        { description: "first deepest path on ties", call: "peakStack({ name: 'g', calls: [{ name: 'x', calls: [{ name: 'x1', calls: [] }] }, { name: 'y', calls: [{ name: 'y1', calls: [] }] }] })", expected: ["g", "x", "x1"], hidden: true },
      ],
      solution: `function maxStackDepth(tree) {
  let deepestChild = 0;
  for (const child of tree.calls) {
    deepestChild = Math.max(deepestChild, maxStackDepth(child));
  }
  return 1 + deepestChild;
}

function peakStack(tree) {
  let best = [];
  for (const child of tree.calls) {
    const path = peakStack(child);
    if (path.length > best.length) best = path; // strictly deeper only: keeps the first
  }
  return [tree.name, ...best];
}`,
      explanation: "Children run sequentially: the first child's context is popped before the second is pushed, so siblings never add up. The stack at any moment is a single root-to-node path, and the maximum is the longest such path. Comparing with `>` (not `>=`) keeps the earliest deepest path, which is the first moment the peak occurs.",
    },
    {
      kind: "self-check",
      id: "ec-ex-phases",
      title: "Write out both phases by hand",
      difficulty: "easy",
      language: "text",
      prompt: `For the call \`ship("box", 3)\` below, write (a) the state of every binding at the **end of the creation phase**, and (b) the order of execution-context pushes and pops during the **execution phase**.

\`\`\`js
function ship(item, qty) {
  var label = describe(item);
  let cost = qty * RATE;
  return label + " " + cost;
  function describe(x) { return "[" + x + "]"; }
}
const RATE = 5;
ship("box", 3);
\`\`\``,
      requirements: ["List each binding in ship's environment and its initial state", "Mention the this binding", "List push/pop events in order"],
      hints: ["Parameters, `var`, function declarations and `let` each get a different initial state.", "`describe` is called once; `ship` is called from the global context."],
      checklist: [
        "item = \"box\", qty = 3 (parameters bound to arguments)",
        "label = undefined (var), describe = function object (function declaration), cost = uninitialised (let, TDZ)",
        "this = undefined in strict mode or globalThis in sloppy mode (plain call)",
        "Order: push ship → push describe → pop describe → pop ship (returns \"[box] 15\")",
        "RATE resolves through ship's outer environment (the global/script scope), not through the stack",
      ],
      solution: `Creation phase of ship("box", 3): item = "box", qty = 3, arguments object created, label = undefined, describe = <function>, cost = <uninitialised>, this = undefined (strict) / globalThis (sloppy), outer env = global scope.
Execution: global context running → push ship → (label = describe(item)) push describe → pop describe returning "[box]" → cost = 15 → pop ship returning "[box] 15" → back in global.`,
      explanation: "The creation phase binds parameters, hoists declarations and sets `this` before line 1 of the body. During execution, only `describe` is called from `ship`, so the stack is at most global → ship → describe. `RATE` is found via the outer environment of `ship`, which is where `ship` was defined.",
    },
  ],

  quiz: [
    {
      id: "ec-q-new-context",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Calling the same function twice reuses the same execution context and environment record.",
      answer: false,
      explanation: "Every call creates a new execution context with a fresh environment record. That is why locals start over on each call and why recursive calls do not interfere.",
    },
    {
      id: "ec-q-creation",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these happen during the **creation phase** of a function call? (Select all that apply)",
      options: ["Parameters are bound to the arguments", "`var` declarations are initialised to `undefined`", "`let` variables receive their initial values", "The `this` binding is determined", "Function declarations become callable"],
      answers: [0, 1, 3, 4],
      optionNotes: [null, null, "`let` bindings are created but stay uninitialised until their declaration runs in the execution phase.", null, null],
      explanation: "The creation phase binds parameters, hoists `var` and function declarations, creates uninitialised lexical bindings and sets `this`. `let`/`const` values are assigned only during execution.",
    },
    {
      id: "ec-q-outer",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const v = "global";\nfunction read() { return v; }\nfunction caller() {\n  const v = "caller";\n  return read();\n}\nconsole.log(caller());` },
      options: ["global", "caller", "undefined", "ReferenceError"],
      answer: 0,
      optionNotes: [null, "The caller's context is below `read` on the stack, but the stack is not used for name lookup.", "`v` is initialised in the outer scope.", "`v` is found in the outer scope."],
      explanation: "`read`'s new environment has `[[OuterEnv]]` = the environment where `read` was defined (global). The execution context stack decides where to return, not how names resolve.",
    },
    {
      id: "ec-q-max-stack",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`main()` calls `a()`, then after `a` returns calls `b()`, and `b` calls `c()`. Including the global context, what is the maximum number of contexts on the stack at once?",
      options: ["2", "3", "4", "5"],
      answer: 2,
      optionNotes: ["That ignores main or the nested call.", "That forgets either the global context or the nesting of `c` inside `b`.", null, "`a` has already returned when `b` is called."],
      explanation: "At the deepest point the stack is global → main → b → c: 4 contexts. `a` was popped before `b` was pushed.",
    },
    {
      id: "ec-q-arrow-this",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "What does this print?",
      code: { language: "javascript", code: `"use strict";\nconst counter = {\n  label: "clicks",\n  show() {\n    const arrow = () => this.label;\n    function regular() { return typeof this; }\n    return arrow() + " " + regular();\n  },\n};\nconsole.log(counter.show());` },
      options: ["clicks object", "clicks undefined", "undefined undefined", "TypeError"],
      answer: 1,
      optionNotes: ["`regular()` is a plain call in strict mode, so its own `this` is undefined.", null, "The arrow resolves `this` from `show`'s context, which is `counter`.", "Nothing reads a property of `undefined` here."],
      explanation: "The arrow function's context has no own `this`, so it uses `show`'s (`counter`). `regular()` is a plain call: its context binds `this = undefined` in strict mode, so `typeof this` is \"undefined\".",
    },
    {
      id: "ec-q-environment",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "The internal slot on every function object that stores the environment in which the function was created is called `[[______]]`.",
      accepted: ["Environment", "[[Environment]]"],
      explanation: "`[[Environment]]` is captured when the function object is created. When the function is called, the new environment's outer reference is set to it: this is lexical scoping, and it is what keeps closure variables alive.",
    },
  ],

  recap: [
    "An execution context tracks running code: LexicalEnvironment, VariableEnvironment, this (in the function environment), function, realm.",
    "One global context at start-up; a new function context for every call; modules and eval get their own.",
    "Creation phase: new environment with outer = definition environment, parameters bound, declarations hoisted, `this` set, context pushed.",
    "Execution phase: statements run in order; calls push new contexts; return/throw pops them.",
    "The context stack (call stack) is dynamic; the scope chain is lexical. Never confuse the two.",
    "Environments are heap objects and can outlive their context when inner functions reference them (closures).",
  ],

  flashcards: [
    { id: "ec-fc-context", kind: "definition", front: "What is an execution context?", back: "The engine's record for running code: environments for name resolution, the `this` binding, the function, realm and script/module. One per call." },
    { id: "ec-fc-phases", kind: "concept", front: "Creation phase vs execution phase?", back: "Creation: bind params, hoist declarations, create TDZ bindings, set `this`, push. Execution: run statements, assign values, push/pop nested calls." },
    { id: "ec-fc-lex-var", kind: "concept", front: "LexicalEnvironment vs VariableEnvironment?", back: "VariableEnvironment holds the function's `var`/function declarations. LexicalEnvironment resolves names and changes as blocks with `let`/`const` are entered and left." },
    { id: "ec-fc-stack-vs-chain", kind: "interview", front: "Call stack vs scope chain?", back: "Call stack = dynamic order of active calls (where to return). Scope chain = lexical nesting of environments (how names resolve)." },
    { id: "ec-fc-outlive", kind: "concept", front: "Why can a variable survive its function's return?", back: "Its environment record is on the heap and an inner function's `[[Environment]]` still references it." },
  ],

  references: [
    { label: "MDN: JavaScript execution model", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model" },
    { label: "MDN: Call stack (glossary)", url: "https://developer.mozilla.org/en-US/docs/Glossary/Call_stack" },
    { label: "MDN: this", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/this" },
    { label: "ECMAScript spec: Execution Contexts", url: "https://tc39.es/ecma262/#sec-execution-contexts" },
    { label: "Chrome DevTools: Scope pane and call stack", url: "https://developer.chrome.com/docs/devtools/javascript/reference" },
  ],
};

export default executionContextsAndTheCallStack;
