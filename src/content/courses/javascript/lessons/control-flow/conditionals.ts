import type { Lesson } from "@/types/content";

const conditionals: Lesson = {
  slug: "conditionals",
  title: "Conditionals: if/else, switch and Lookup Tables",
  level: "beginner",
  minutes: 25,
  summary: "Choose between code paths with if/else, guard clauses and switch, and know when a lookup table is the cleaner choice.",
  objectives: [
    "Write if / else if / else chains and explain how the condition is converted to a boolean",
    "Use guard clauses (early return) to flatten deeply nested conditionals",
    "Use switch correctly: strict matching, break, fall-through, default and block-scoped cases",
    "Replace long value-to-value branches with object or Map lookup tables",
  ],
  keyConcepts: ["if / else if / else", "Truthiness of conditions", "Guard clause", "switch and strict equality", "Fall-through", "Lookup table"],

  what: `**Conditionals** let a program take different paths depending on data. JavaScript has two conditional *statements*:

- \`if\` / \`else if\` / \`else\`: evaluates a condition, converts the result to a boolean, and runs the first branch whose condition is truthy.
- \`switch\`: compares one value against a list of \`case\` values using **strict equality** (\`===\`) and jumps to the first match.

There is also the conditional (ternary) *operator* \`a ? b : c\`, covered in the Fundamentals module, which produces a value rather than running statements. And very often the cleanest "conditional" is no statement at all: a **lookup table** (object or \`Map\`) that maps keys to values or functions.`,

  why: `Almost every real program branches: validate input or reject it, choose a price based on a plan, render a loading state or the data, retry on one HTTP status and fail on another. Branching is also where many bugs live:

- A condition like \`if (count)\` silently treats \`0\` as "missing".
- A forgotten \`break\` in a \`switch\` runs the next case too.
- Five levels of nested \`if\` hide the one line that actually does the work.

Knowing exactly how conditions are evaluated and choosing the right construct (guard clause, switch, lookup table) keeps branching code correct and easy to review.`,

  how: `For \`if (condition)\`, the engine evaluates the expression and applies the abstract **ToBoolean** operation to the result. Only eight values are falsy (\`false\`, \`0\`, \`-0\`, \`0n\`, \`""\`, \`null\`, \`undefined\`, \`NaN\`); everything else, including \`[]\`, \`{}\` and \`"0"\`, is truthy. The first truthy branch runs and the rest of the chain is skipped; \`else\` runs only if no condition matched.

For \`switch (expr)\`, the engine evaluates \`expr\` **once**, then compares it with each \`case\` expression in source order using strict equality (the same rules as \`===\`: no type coercion). On the first match it starts executing statements there and keeps going, **through following cases**, until it hits \`break\`, \`return\`, \`throw\` or the end of the switch. If nothing matches, execution jumps to \`default\` (wherever it is placed) or skips the switch entirely.`,

  subtopics: [
    {
      title: "if / else if / else and truthy conditions",
      body: `A chain is checked top to bottom and **at most one** branch runs. Order matters: put the most specific conditions first, otherwise a broad condition swallows the cases below it.

Conditions do not need to be booleans; they are converted with ToBoolean. That is convenient (\`if (user)\`) but dangerous when \`0\` or \`""\` are valid values. When a value may legitimately be zero or empty, compare explicitly: \`if (count !== undefined)\` or \`if (name != null)\`.

Always use braces, even for one-line bodies. A brace-less \`if\` controls only the *next statement*, so adding a second line later silently changes behaviour.`,
      code: {
        language: "javascript",
        code: `function grade(score) {
  if (score >= 90) return "A";      // most specific first
  else if (score >= 80) return "B";
  else if (score >= 70) return "C";
  else return "F";
}

const stock = 0;
if (stock) console.log("in stock");            // skipped: 0 is falsy
if (stock !== undefined) console.log("known"); // runs: explicit check`,
      },
    },
    {
      title: "Guard clauses and early return",
      body: `A **guard clause** handles an invalid or special case at the top of a function and returns (or throws) immediately. The "happy path" then runs un-indented at the bottom.

Compared with nested \`if\` blocks, guard clauses make each precondition visible on its own line, reduce indentation, and make it obvious which branch returns what. They are the standard style for validation in request handlers, reducers and utility functions.`,
      code: {
        language: "javascript",
        code: `function shippingCost(order) {
  if (!order) throw new Error("order is required");
  if (order.items.length === 0) return 0;
  if (order.total >= 50) return 0;   // free shipping
  return 4.99;                       // happy path, no nesting
}`,
      },
    },
    {
      title: "switch: strict matching, break and fall-through",
      body: `\`switch\` evaluates its expression once and compares it to each \`case\` with **strict equality**. \`switch ("1")\` does *not* match \`case 1\`.

Execution starts at the matching case and **falls through** into the next cases until a \`break\` (or \`return\`/\`throw\`). Fall-through is useful for grouping several cases that share one body; leaving out \`break\` by accident is one of the most common JavaScript bugs, which is why linters (ESLint \`no-fallthrough\`) flag it.

\`default\` runs when no case matches. It can appear anywhere, but put it last so readers find it where they expect it.`,
      code: {
        language: "javascript",
        code: `function daysIn(month) {
  switch (month) {
    case "feb":
      return 28;
    case "apr":
    case "jun":
    case "sep":
    case "nov":     // grouped cases share one body
      return 30;
    default:
      return 31;
  }
}`,
      },
    },
    {
      title: "Block scope inside case clauses and switch (true)",
      body: `All \`case\` clauses share **one block**: the braces of the switch. Declaring \`const total\` in two cases is a \`SyntaxError\` ("Identifier 'total' has already been declared"). Wrap each case body in its own \`{ }\` to give it a private scope.

\`switch (true)\` is a pattern where each \`case\` is a boolean expression; the first case that evaluates to exactly \`true\` wins. It works, but an \`if/else if\` chain says the same thing more directly, and a case expression that returns a truthy non-boolean (like \`"yes"\`) will *not* match because the comparison is strict.`,
      code: {
        language: "javascript",
        code: `switch (action.type) {
  case "add": {
    const total = state.total + action.amount; // scoped to this block
    return { ...state, total };
  }
  case "reset": {
    const total = 0;                           // no redeclaration error
    return { ...state, total };
  }
}`,
      },
    },
    {
      title: "Lookup tables: objects and Map instead of branching",
      body: `When every branch maps an input value to an output value (or to a function), a **lookup table** is shorter, data-driven and easy to extend: adding a case is adding an entry, not editing control flow.

Use an object for string keys you control, and guard with \`Object.hasOwn(table, key)\` so inherited keys like \`"toString"\` do not match. Use a \`Map\` when keys are not strings, when the table changes at runtime, or when keys come from user input.`,
      code: {
        language: "javascript",
        code: `const STATUS_TEXT = { 200: "OK", 201: "Created", 404: "Not Found" };

function statusText(code) {
  return Object.hasOwn(STATUS_TEXT, code) ? STATUS_TEXT[code] : "Unknown";
}`,
      },
    },
  ],

  syntax: {
    body: "The two conditional statements. Conditions in `if` are converted to booleans; `switch` compares with `===`.",
    code: {
      language: "javascript",
      code: `if (conditionA) {
  // runs when conditionA is truthy
} else if (conditionB) {
  // runs when A is falsy and B is truthy
} else {
  // runs when no condition matched
}

switch (expression) {
  case valueA:
    // runs when expression === valueA
    break;
  case valueB:
  case valueC:
    // shared body for B and C
    break;
  default:
  // runs when nothing matched
}`,
    },
  },

  examples: [
    {
      id: "cond-truthiness",
      title: "Which values make an if condition true?",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const values = [0, "", "0", [], {}, null, NaN, "false", -1];

for (const value of values) {
  if (value) {
    console.log(JSON.stringify(value), "-> truthy");
  } else {
    console.log(String(value), "-> falsy");
  }
}`,
      expectedOutput: `0 -> falsy
 -> falsy
"0" -> truthy
[] -> truthy
{} -> truthy
null -> falsy
NaN -> falsy
"false" -> truthy
-1 -> truthy`,
      explanation: "The `if` statement converts its condition with ToBoolean. Empty arrays and objects are truthy (they are objects), and so are non-empty strings such as `\"0\"` and `\"false\"`. Only the eight falsy values take the `else` branch. Note the second line: `String(\"\")` is the empty string, so the line starts with a space.",
    },
    {
      id: "cond-switch-fallthrough",
      title: "Fall-through: intended and accidental",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function permissions(role) {
  const result = [];
  switch (role) {
    case "admin":
      result.push("delete");
    // falls through on purpose: admins can also edit and read
    case "editor":
      result.push("edit");
    // falls through on purpose
    case "viewer":
      result.push("read");
      break;
    default:
      result.push("none");
  }
  return result;
}

console.log(permissions("admin"));
console.log(permissions("editor"));
console.log(permissions("guest"));
console.log(permissions(1));`,
      expectedOutput: `[ 'delete', 'edit', 'read' ]
[ 'edit', 'read' ]
[ 'none' ]
[ 'none' ]`,
      explanation: "Execution starts at the matching case and continues downward until the `break` after `\"read\"`. This intentional fall-through models cumulative permissions; the comments make the intent explicit (and silence ESLint's `no-fallthrough`). `permissions(1)` matches nothing because cases are compared with `===`.",
    },
    {
      id: "cond-strict-switch",
      title: "switch uses strict equality",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function describe(value) {
  switch (value) {
    case 1:
      return "number one";
    case "1":
      return "string one";
    case true:
      return "boolean true";
    default:
      return "something else";
  }
}

console.log(describe(1));
console.log(describe("1"));
console.log(describe(true));
console.log(describe(Number("1.0")));
console.log(describe(NaN));`,
      expectedOutput: `number one
string one
boolean true
number one
something else`,
      explanation: "Each case is compared with `===`, so `1`, `\"1\"` and `true` are all different. `Number(\"1.0\")` produces the number `1`, which matches the first case. `NaN` never matches any case, not even `case NaN`, because `NaN === NaN` is `false`.",
    },
    {
      id: "cond-guard-clauses",
      title: "Refactoring nested ifs into guard clauses",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Nested version: the real work is buried three levels deep
function discountNested(user, cart) {
  if (user) {
    if (cart.length > 0) {
      if (user.plan === "pro") {
        return 0.2;
      } else {
        return 0.05;
      }
    } else {
      return 0;
    }
  } else {
    return 0;
  }
}

// Guard-clause version: same behaviour, flat structure
function discount(user, cart) {
  if (!user) return 0;
  if (cart.length === 0) return 0;
  if (user.plan === "pro") return 0.2;
  return 0.05;
}

const cases = [
  [null, [1]],
  [{ plan: "pro" }, []],
  [{ plan: "pro" }, [1]],
  [{ plan: "free" }, [1, 2]],
];
for (const [user, cart] of cases) {
  console.log(discountNested(user, cart), discount(user, cart));
}`,
      expectedOutput: `0 0
0 0
0.2 0.2
0.05 0.05`,
      explanation: "Both functions return identical results for every input, which the loop verifies. The guard-clause version reads as a list of rules in priority order. When refactoring control flow, running both versions side by side over representative inputs like this is a cheap way to prove you did not change behaviour.",
    },
    {
      id: "cond-lookup-table",
      title: "Real-world: a command dispatcher with a Map",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// A tiny CLI-style dispatcher. Each command maps to a handler function.
const handlers = new Map([
  ["add", (a, b) => a + b],
  ["sub", (a, b) => a - b],
  ["mul", (a, b) => a * b],
  ["div", (a, b) => {
    if (b === 0) throw new RangeError("division by zero");
    return a / b;
  }],
]);

function run(input) {
  const [name, ...args] = input.trim().split(/\\s+/);
  const handler = handlers.get(name);
  if (!handler) return \`unknown command "\${name}"\`;   // guard clause
  try {
    return String(handler(...args.map(Number)));
  } catch (error) {
    return "error: " + error.message;
  }
}

console.log(run("add 2 3"));
console.log(run("mul 4 2.5"));
console.log(run("div 1 0"));
console.log(run("toString 1 2"));`,
      expectedOutput: `5
10
error: division by zero
unknown command "toString"`,
      explanation: "Instead of a growing `switch` over command names, the dispatcher looks the handler up in a `Map`. Adding a command is a one-line data change. Because it is a `Map`, the input `\"toString\"` does not accidentally find `Object.prototype.toString`, which a plain object lookup like `handlers[name]` would. This pattern is common in reducers, routers, CLI tools and message handlers.",
    },
  ],

  internals: `### How engines compile branches

- **if/else** compiles to a conditional jump in bytecode (V8's Ignition has \`JumpIfToBooleanFalse\`, which applies ToBoolean and jumps over the branch). When the condition is already a boolean (for example \`a < b\`), V8 emits a cheaper \`JumpIfFalse\` that skips the conversion.
- **Branch feedback.** The optimising compiler records which branches actually run. Code in branches that have never executed may not be compiled at all in optimised code; if such a branch is later taken, the engine **deoptimises**. This is one reason rarely-hit error paths are cheap until they happen.
- **switch** is specified as a sequence of strict-equality comparisons in source order. For dense integer cases, engines can turn it into a **jump table** (constant-time dispatch); for strings or sparse values it is usually a chain of comparisons. Either way, you should choose \`switch\` versus \`if\` for readability, not speed.
- **Lookup tables** trade branches for a hash lookup. A plain object with a fixed set of keys gets a stable hidden class, so repeated \`table[key]\` lookups are fast; a \`Map\` uses a hash table optimised for frequent additions and deletions.

> [!NOTE]
> The CPU itself predicts branches. Predictable branches (almost always taken, or almost never) are nearly free; unpredictable ones cost a pipeline flush. This matters only in very hot loops, and the JavaScript engine's own overhead usually dominates.`,

  mistakes: [
    {
      title: "Treating 0 or empty string as \"missing\"",
      explanation: "A truthiness check rejects valid falsy values. A quantity of `0` or an empty search string is real data. Check for `null`/`undefined` explicitly, or use `??` for defaults.",
      wrong: { language: "javascript", code: `function setVolume(level) {\n  if (!level) level = 50; // volume 0 becomes 50!\n  return level;\n}` },
      right: { language: "javascript", code: `function setVolume(level) {\n  if (level == null) level = 50; // only null/undefined\n  return level;\n}` },
    },
    {
      title: "Forgetting break in a switch",
      explanation: "Without `break`, execution falls through into the next case and runs its statements too. Every non-empty case should end with `break`, `return` or `throw`, or carry a `// falls through` comment when intentional.",
      wrong: { language: "javascript", code: `switch (status) {\n  case "active":\n    label = "Active";\n  case "banned":\n    label = "Banned"; // active users end up "Banned"\n}` },
      right: { language: "javascript", code: `switch (status) {\n  case "active":\n    label = "Active";\n    break;\n  case "banned":\n    label = "Banned";\n    break;\n}` },
    },
    {
      title: "Using = instead of === in a condition",
      explanation: "`if (x = 5)` assigns 5 to `x` and then tests the value 5, which is always truthy. Linters (`no-cond-assign`) catch this; so does always using `===`.",
      wrong: { language: "javascript", code: `if (role = "admin") {\n  grantAccess(); // runs for everyone\n}` },
      right: { language: "javascript", code: `if (role === "admin") {\n  grantAccess();\n}` },
    },
    {
      title: "Expecting switch to coerce types",
      explanation: "Values read from forms, URLs and environment variables are strings. `switch (req.query.page)` will never match `case 1`. Convert first (`Number(...)`) or use string cases.",
    },
    {
      title: "Plain-object lookups that match inherited keys",
      explanation: "`table[key]` also finds properties from `Object.prototype` such as `constructor` or `toString`. Use `Object.hasOwn`, an object created with `Object.create(null)`, or a `Map` when the key comes from input.",
      wrong: { language: "javascript", code: `const prices = { basic: 10, pro: 20 };\nconst price = prices[plan] ?? 0; // plan = "constructor" returns a function` },
      right: { language: "javascript", code: `const price = Object.hasOwn(prices, plan) ? prices[plan] : 0;` },
    },
  ],

  bestPractices: [
    "Always use braces around `if`/`else` bodies, even single statements.",
    "Validate and handle edge cases first with guard clauses; keep the happy path un-nested.",
    "Compare explicitly (`=== null`, `=== 0`, `.length === 0`) when falsy values like `0` or `\"\"` are valid data.",
    "End every switch case with `break`, `return` or `throw`; mark intentional fall-through with a comment and enable ESLint `no-fallthrough`.",
    "Wrap case bodies that declare variables in `{ }` blocks.",
    "Prefer a lookup table (object or `Map`) when branches only map inputs to outputs or handlers.",
  ],

  interview: [
    {
      question: "What comparison does switch use to match cases?",
      answer: "Strict equality (`===` semantics, technically IsStrictlyEqual). No type coercion happens, so `switch (\"1\")` does not match `case 1`, and `NaN` never matches anything. The switch expression is evaluated once; case expressions are evaluated in order until one matches.",
      level: "beginner",
    },
    {
      question: "What is fall-through and when is it useful?",
      answer: "After a case matches, execution continues into subsequent case bodies until `break`, `return`, `throw` or the end of the switch. It is useful for grouping several cases that share a body (`case \"sat\": case \"sun\": return \"weekend\"`) or for cumulative behaviour. Accidental fall-through is a classic bug, so intentional fall-through should be commented.",
      level: "beginner",
    },
    {
      question: "When would you replace a switch statement with an object or Map?",
      answer: "When each branch simply maps a key to a value or a handler. A table is data, so it can be extended, tested, loaded from config or iterated (e.g. to list supported commands). Use a `Map` or `Object.hasOwn` when keys come from user input, to avoid matching inherited prototype properties. Keep `switch`/`if` when branches contain distinct logic or conditions that are not simple key equality.",
      level: "intermediate",
    },
    {
      question: "Why do the two `const` declarations below throw a SyntaxError, and how do you fix it?\n\n`switch (x) { case 1: const y = 1; break; case 2: const y = 2; }`",
      answer: "All case clauses share a single block (the switch body), so both declarations are in the same scope and `y` is declared twice. Wrapping each case body in braces creates a separate block scope per case. Note a related trap: a `let` declared in one case is in the Temporal Dead Zone if another case reads it without passing through the declaration.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cond-fizzbuzz-value",
      title: "Classify a number",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `classify(n)` that returns `\"FizzBuzz\"` if `n` is divisible by both 3 and 5, `\"Fizz\"` if divisible by 3, `\"Buzz\"` if divisible by 5, and otherwise the number converted to a string. Pay attention to the order of the conditions.",
      requirements: ["Use an if / else if / else chain", "Return a string in every case", "Check the most specific condition first"],
      input: "classify(15)",
      expectedOutput: "\"FizzBuzz\"",
      starter: `function classify(n) {
  // Order matters: which condition is the most specific?
}
`,
      hints: [
        "A number divisible by both 3 and 5 is divisible by 15.",
        "If you test `n % 3 === 0` first, 15 returns \"Fizz\". Test the combined case first.",
        "Use `String(n)` for the fallback.",
      ],
      tests: [
        { description: "15 is FizzBuzz", call: "classify(15)", expected: "FizzBuzz" },
        { description: "9 is Fizz", call: "classify(9)", expected: "Fizz" },
        { description: "10 is Buzz", call: "classify(10)", expected: "Buzz" },
        { description: "7 is '7'", call: "classify(7)", expected: "7" },
        { description: "0 is divisible by everything", call: "classify(0)", expected: "FizzBuzz", hidden: true },
        { description: "negative numbers work", call: "classify(-6)", expected: "Fizz", hidden: true },
      ],
      solution: `function classify(n) {
  if (n % 15 === 0) {
    return "FizzBuzz";
  } else if (n % 3 === 0) {
    return "Fizz";
  } else if (n % 5 === 0) {
    return "Buzz";
  } else {
    return String(n);
  }
}`,
      explanation: "An if/else chain runs only the first matching branch, so the most specific condition (divisible by 15) must come first. `0 % 15` is `0`, so 0 is FizzBuzz; `-6 % 3` is `-0`, and `-0 === 0` is `true`, so negatives work without special handling.",
    },
    {
      kind: "code",
      id: "cond-http-category",
      title: "Categorise HTTP status codes with switch",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `statusCategory(code)` that returns `\"success\"` for 2xx, `\"redirect\"` for 3xx, `\"client-error\"` for 4xx, `\"server-error\"` for 5xx and `\"invalid\"` for anything else, including non-integers and non-numbers. Use a `switch` on the hundreds digit (`Math.floor(code / 100)`). Codes may arrive as **strings** from headers (e.g. `\"404\"`), which should be accepted.",
      requirements: ["Convert string input with Number()", "Reject non-integers and values outside 100–599 as \"invalid\"", "Use a switch statement with a default"],
      input: "statusCategory(\"404\")",
      expectedOutput: "\"client-error\"",
      starter: `function statusCategory(code) {
  switch (Math.floor(code / 100)) {
    case 2:
      return "success";
    // add the remaining categories
  }
}
`,
      hints: [
        "Start with `const n = Number(code);` and a guard clause: `if (!Number.isInteger(n)) return \"invalid\";`.",
        "Switch on `Math.floor(n / 100)` with cases 2, 3, 4, 5.",
        "Use `default: return \"invalid\";` for 1xx and everything out of range.",
      ],
      tests: [
        { description: "200 is success", call: "statusCategory(200)", expected: "success" },
        { description: "301 is redirect", call: "statusCategory(301)", expected: "redirect" },
        { description: "string '404' is client-error", call: "statusCategory(\"404\")", expected: "client-error" },
        { description: "503 is server-error", call: "statusCategory(503)", expected: "server-error" },
        { description: "99 is invalid", call: "statusCategory(99)", expected: "invalid" },
        { description: "200.5 is invalid", call: "statusCategory(200.5)", expected: "invalid", hidden: true },
        { description: "'abc' is invalid", call: "statusCategory(\"abc\")", expected: "invalid", hidden: true },
        { description: "600 is invalid", call: "statusCategory(600)", expected: "invalid", hidden: true },
      ],
      solution: `function statusCategory(code) {
  const n = Number(code);
  if (!Number.isInteger(n)) return "invalid";
  switch (Math.floor(n / 100)) {
    case 2:
      return "success";
    case 3:
      return "redirect";
    case 4:
      return "client-error";
    case 5:
      return "server-error";
    default:
      return "invalid";
  }
}`,
      explanation: "The guard clause handles inputs that are not integers (`Number(\"abc\")` is `NaN`, which fails `Number.isInteger`). Converting first is essential because `switch` uses strict equality and would never match a string. Each case returns, so no `break` is needed, and `default` handles 1xx, 6xx and anything else.",
    },
    {
      kind: "code",
      id: "cond-plan-limits",
      title: "Replace a switch with a lookup table",
      difficulty: "medium",
      language: "javascript",
      prompt: "A SaaS app has plan limits: `free` → `{ projects: 3, seats: 1 }`, `team` → `{ projects: 50, seats: 10 }`, `enterprise` → `{ projects: Infinity, seats: Infinity }`. Write `limitsFor(plan)` using a **lookup table** that returns the limits object for a known plan, and the `free` limits for unknown plans, including inherited keys like `\"toString\"` and `\"__proto__\"`. Return a **copy** so callers cannot mutate the table.",
      requirements: ["Store limits in an object or Map, not in if/switch branches", "Fall back to free limits for unknown plans", "Do not match inherited properties", "Return a new object each call"],
      input: "limitsFor(\"team\")",
      expectedOutput: "{ projects: 50, seats: 10 }",
      starter: `function limitsFor(plan) {
  if (plan === "team") return { projects: 50, seats: 10 };
  return { projects: 3, seats: 1 };
}
`,
      hints: [
        "Create `const LIMITS = { free: {...}, team: {...}, enterprise: {...} };` outside the function.",
        "Use `Object.hasOwn(LIMITS, plan)` to decide whether the plan is known.",
        "Return `{ ...LIMITS[key] }` to give the caller a copy.",
      ],
      tests: [
        { description: "team limits", call: "limitsFor(\"team\")", expected: { projects: 50, seats: 10 } },
        { description: "enterprise limits are Infinity", call: "limitsFor(\"enterprise\").seats === Infinity", expected: true },
        { description: "unknown plan falls back to free", call: "limitsFor(\"gold\")", expected: { projects: 3, seats: 1 } },
        { description: "inherited key toString falls back to free", call: "limitsFor(\"toString\")", expected: { projects: 3, seats: 1 }, hidden: true },
        { description: "returns a copy", call: "(() => { const a = limitsFor(\"free\"); a.seats = 99; return limitsFor(\"free\").seats; })()", expected: 1, hidden: true },
      ],
      solution: `const LIMITS = {
  free: { projects: 3, seats: 1 },
  team: { projects: 50, seats: 10 },
  enterprise: { projects: Infinity, seats: Infinity },
};

function limitsFor(plan) {
  const key = Object.hasOwn(LIMITS, plan) ? plan : "free";
  return { ...LIMITS[key] };
}`,
      explanation: "The table turns branching into data: adding a plan is one line. `Object.hasOwn` ignores inherited properties, so `\"toString\"` or `\"__proto__\"` fall back to `free` instead of returning a function or the prototype. Spreading into a new object prevents callers from mutating shared configuration.",
    },
  ],

  quiz: [
    {
      id: "cond-q-truthy-array",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const items = [];\nif (items) {\n  console.log("has items");\n} else {\n  console.log("empty");\n}` },
      options: ["has items", "empty", "Nothing", "TypeError"],
      answer: 0,
      optionNotes: [null, "An empty array is an object, and all objects are truthy. Use `items.length === 0` to test for emptiness.", "One branch of an if/else always runs.", "Reading a truthy value cannot throw."],
      explanation: "All objects, including empty arrays, are truthy. To check whether an array is empty, test `items.length`.",
    },
    {
      id: "cond-q-fallthrough",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `let out = "";\nswitch (2) {\n  case 1: out += "a";\n  case 2: out += "b";\n  case 3: out += "c";\n  default: out += "d";\n}\nconsole.log(out);` },
      options: ["b", "bc", "bcd", "abcd"],
      answer: 2,
      optionNotes: ["Without `break`, execution continues past the matching case.", "`default` is also reached by fall-through.", null, "Execution starts at the matching case, not at the top."],
      explanation: "The switch jumps to `case 2` and falls through every following clause, including `default`, because there are no `break` statements.",
    },
    {
      id: "cond-q-switch-string",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`switch (\"5\") { case 5: ... }` matches the `case 5` clause.",
      answer: false,
      explanation: "switch compares with strict equality, so the string `\"5\"` does not equal the number `5`.",
    },
    {
      id: "cond-q-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`applyDiscount(0)` should return `0`, but returns `10`. What is the bug?",
      code: { language: "javascript", code: `function applyDiscount(percent) {\n  if (!percent) percent = 10; // default discount\n  return percent;\n}` },
      options: ["`!percent` is true for 0, so the default overwrites a valid value", "`percent` is const", "The function needs an else branch", "`return` must come before the if"],
      answer: 0,
      explanation: "`0` is falsy, so the truthiness check replaces it. Use `if (percent === undefined)` or a default parameter `percent = 10`, which only applies to `undefined`.",
    },
    {
      id: "cond-q-guard",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are benefits of guard clauses (early returns)? (Select all that apply)",
      options: ["Less nesting of the main logic", "Each precondition is visible on its own line", "They make the function run on multiple threads", "They remove the need for tests"],
      answers: [0, 1],
      explanation: "Guard clauses flatten code and make preconditions explicit. They have no effect on threading and do not replace tests.",
    },
    {
      id: "cond-q-nan-case",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "`switch (NaN) { case NaN: console.log(\"match\"); break; default: console.log(\"no match\"); }` prints what?",
      accepted: ["no match", "\"no match\""],
      explanation: "Case matching uses strict equality, and `NaN === NaN` is `false`. Use `Number.isNaN(x)` in an `if` to detect NaN.",
    },
  ],

  recap: [
    "`if` converts its condition with ToBoolean; only 8 values are falsy, and `[]`/`{}` are truthy.",
    "An if/else chain runs at most one branch: put the most specific condition first.",
    "Guard clauses handle edge cases early and keep the happy path un-nested.",
    "`switch` evaluates once, matches with `===`, and falls through until `break`/`return`/`throw`.",
    "All cases share one block: wrap case bodies that declare variables in `{ }`.",
    "Lookup tables (object with `Object.hasOwn`, or `Map`) replace branches that only map keys to values.",
  ],

  flashcards: [
    { id: "cond-fc-falsy", kind: "definition", front: "List the 8 falsy values.", back: "`false`, `0`, `-0`, `0n`, `\"\"`, `null`, `undefined`, `NaN`." },
    { id: "cond-fc-switch-eq", kind: "concept", front: "How does `switch` compare values?", back: "Strict equality (`===`). No coercion; `NaN` never matches." },
    { id: "cond-fc-fallthrough", kind: "mistake", front: "What happens if a case has no `break`?", back: "Execution falls through into the next case bodies until a `break`, `return`, `throw` or the end of the switch." },
    { id: "cond-fc-guard", kind: "concept", front: "What is a guard clause?", back: "An early `return`/`throw` at the top of a function that handles an invalid or special case so the main logic stays un-nested." },
    { id: "cond-fc-lookup", kind: "syntax", front: "Safe object lookup for a user-supplied key?", back: "`Object.hasOwn(table, key) ? table[key] : fallback`, or use a `Map` with `.get(key)`." },
  ],

  references: [
    { label: "MDN: if...else", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/if...else" },
    { label: "MDN: switch", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/switch" },
    { label: "MDN: Falsy", url: "https://developer.mozilla.org/en-US/docs/Glossary/Falsy" },
    { label: "MDN: Object.hasOwn()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/hasOwn" },
  ],
};

export default conditionals;
