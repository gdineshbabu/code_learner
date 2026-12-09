import type { Lesson } from "@/types/content";

const calculator: Lesson = {
  slug: "project-calculator",
  title: "Project: Expression Calculator (Tokenizer and Recursive-Descent Parser)",
  level: "intermediate",
  minutes: 60,
  summary: "Build a calculator that evaluates typed expressions with correct precedence, parentheses, unary minus and clean error messages, without eval.",
  objectives: [
    "Split an input string into tokens with a hand-written tokenizer",
    "Encode operator precedence and associativity in a recursive-descent parser",
    "Report malformed input and division by zero as values the UI can render",
    "Format floating-point results so users never see 0.30000000000000004",
    "Keep the calculation engine pure and wire it to a keypad and keyboard",
  ],
  keyConcepts: ["Tokenizer (lexer)", "Grammar", "Recursive descent", "Operator precedence", "Left associativity", "Unary operators", "Result objects", "Floating-point formatting"],

  what: `In this project you build a **calculator that understands whole expressions**, such as \`2 * (3 + 4) - -1\`, instead of a toy that only combines two numbers.

Requirements:

- Supports \`+\`, \`-\`, \`*\`, \`/\`, parentheses, decimals (\`3.5\`, \`.5\`) and unary minus/plus (\`-(2 + 3)\`, \`--3\`).
- Respects precedence (\`*\` and \`/\` before \`+\` and \`-\`) and left associativity (\`10 - 4 - 3\` is \`3\`, not \`9\`).
- Never crashes the page: malformed input (\`2 +\`, \`(1 + 2\`) and division by zero produce a readable message.
- Shows clean results: \`0.1 + 0.2\` displays \`0.3\`.
- Works from on-screen buttons **and** the keyboard.

The heart of the project is a small **tokenizer + parser**, the same technique used by spreadsheet formula bars, template engines, query languages and compilers.`,

  why: `The tempting shortcut is \`eval(input)\`. It is wrong for a real product:

- **Security.** \`eval\` runs *any* JavaScript. If the expression can come from a URL, a saved file or another user, that is a code-injection hole.
- **Content Security Policy.** Production sites commonly ship a CSP without \`'unsafe-eval'\`, so \`eval\` simply throws.
- **Control.** You cannot choose which operators exist, how errors are worded, or how \`1/0\` behaves (\`eval\` returns \`Infinity\`).

Writing the evaluator yourself teaches a pattern you will reuse whenever you accept a mini-language from users: filter syntax in a search box, formula fields, feature-flag rules or pricing rules.`,

  how: `The app is a pipeline of **pure functions**, with the UI as a thin shell around it:

\`\`\`text
"2*(3+4)"  →  tokenize  →  [2, *, (, 3, +, 4, )]  →  parse/evaluate  →  14  →  formatResult  →  "14"
                                                                                    ↓
                               UI (buttons, keyboard, display) only calls calculate(input) and renders
\`\`\`

1. **Tokenizer**: walks the string character by character and groups characters into tokens (numbers and operators). It rejects unknown characters.
2. **Parser/evaluator**: a *recursive-descent* parser with one function per precedence level. Lower-precedence functions call higher-precedence ones, so precedence falls out of the call structure.
3. **Formatter**: rounds away binary floating-point noise and normalises \`-0\`.
4. **\`calculate(input)\`**: wraps everything in \`try/catch\` and returns \`{ ok: true, value }\` or \`{ ok: false, error }\`, so the UI never handles exceptions.

Because the core is pure (string in, object out), it is trivially unit-testable, exactly what the exercises do.`,

  subtopics: [
    {
      title: "Step 1: Tokenizing the input",
      body: `A tokenizer (lexer) converts characters into meaningful units. Spaces are skipped; consecutive digits and dots become one **number token**; each of \`+ - * / ( )\` becomes an **operator token**. Anything else is a \`SyntaxError\` that reports the position, which helps users find the typo.

Validate number text with a regular expression such as \`/^(\\d+\\.?\\d*|\\.\\d+)$/\` so \`1.2.3\` is rejected instead of silently becoming \`NaN\`.`,
      code: {
        language: "javascript",
        code: `// "12.5*(3)" →
[
  { type: "num", value: 12.5 },
  { type: "op", value: "*" },
  { type: "op", value: "(" },
  { type: "num", value: 3 },
  { type: "op", value: ")" },
]`,
      },
    },
    {
      title: "Step 2: Grammar and precedence",
      body: `Write the grammar first; the code mirrors it line by line:

\`\`\`text
expression := term (("+" | "-") term)*
term       := factor (("*" | "/") factor)*
factor     := ("+" | "-") factor | number | "(" expression ")"
\`\`\`

\`expression\` can only combine results of \`term\`, and \`term\` already consumed every \`*\` and \`/\`, so multiplication binds tighter than addition automatically. The \`while\` loops fold results **left to right**, which gives left associativity: \`10 - 4 - 3\` is \`(10 - 4) - 3\`.`,
    },
    {
      title: "Step 3: Unary minus and parentheses",
      body: `In \`factor\`, a leading \`-\` means "negate the next factor": \`return -factor()\`. Because it recurses into \`factor\`, \`--3\` works and \`-2 * 3\` is \`(-2) * 3\`.

A \`(\` starts a fresh \`expression()\`, which is why anything is allowed inside parentheses. After it returns, the parser **must** see \`)\`, otherwise it reports \`Missing )\`. After the top-level expression, any leftover token (as in \`2 3\`) is an error too.`,
    },
    {
      title: "Step 4: Errors as values",
      body: `Inside the engine, throwing is convenient: a deep \`factor()\` call can abort the whole parse. At the boundary, convert exceptions into a **result object**:

\`\`\`js
{ ok: true, value: "14" }
{ ok: false, error: "Division by zero" }
\`\`\`

The UI then renders \`result.ok ? result.value : result.error\` without any \`try/catch\`. Throw a \`RangeError("Division by zero")\` explicitly: JavaScript would otherwise return \`Infinity\`, which is not what a calculator user expects.`,
    },
    {
      title: "Step 5: Formatting floating-point results",
      body: `Numbers are IEEE-754 doubles, so \`0.1 + 0.2\` is \`0.30000000000000004\`. Rounding to **12 significant digits** (\`Number(n.toPrecision(12))\`) hides this noise while keeping more precision than any display shows. Converting back with \`Number\` drops trailing zeros. Also normalise \`-0\` (from \`-0 * 5\`) to \`"0\"\`, and reject \`NaN\`/\`Infinity\` before formatting.`,
    },
    {
      title: "Step 6: Wiring the UI",
      body: `The UI keeps a single string, the current expression. Buttons append their \`data-key\` to it, \`C\` clears it, \`=\` calls \`calculate\` and renders the result. Use **one delegated click listener** on the keypad instead of one per button, and a \`keydown\` listener that maps \`Enter\` to \`=\` and \`Backspace\` to delete. Render errors in an element with \`role="status"\` so screen readers announce them.`,
    },
  ],

  syntax: {
    body: "The public surface of the engine is three functions and one result type:",
    code: {
      language: "javascript",
      code: `tokenize(input)        // → Array<{ type: "num", value: number } | { type: "op", value: string }>
parse(tokens)          // → number (throws SyntaxError / RangeError)
formatResult(number)   // → string
calculate(input)       // → { ok: true, value: string } | { ok: false, error: string }`,
    },
  },

  examples: [
    {
      id: "calc-tokenize",
      title: "A tokenizer in 20 lines",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function tokenize(input) {
  const tokens = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === " ") { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < input.length && /[0-9.]/.test(input[j])) j++;
      const text = input.slice(i, j);
      if (!/^(\\d+\\.?\\d*|\\.\\d+)$/.test(text)) throw new SyntaxError("Invalid number " + text);
      tokens.push({ type: "num", value: Number(text) });
      i = j;
      continue;
    }
    if ("+-*/()".includes(ch)) { tokens.push({ type: "op", value: ch }); i++; continue; }
    throw new SyntaxError("Unexpected character " + ch + " at " + i);
  }
  return tokens;
}

console.log(tokenize("2*(3+4.5)").map((t) => t.value));
console.log(tokenize(" .5 - 1 ").length);
try {
  tokenize("2 $ 3");
} catch (e) {
  console.log(e.name + ": " + e.message);
}`,
      expectedOutput: `[ 2, '*', '(', 3, '+', 4.5, ')' ]
3
SyntaxError: Unexpected character $ at 2`,
      explanation: "The tokenizer is a simple loop with an index. Number tokens are built greedily from consecutive digits and dots, then validated, so malformed text such as `1.2.3` is rejected early. Unknown characters produce a `SyntaxError` with the position, which the UI can show to the user.",
    },
    {
      id: "calc-parser",
      title: "Recursive descent: precedence and associativity from structure",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// tokens are written out by hand here to keep the example focused on parsing
const t = (s) => s.split(" ").map((v) => (isNaN(v) ? { type: "op", value: v } : { type: "num", value: Number(v) }));

function parse(tokens) {
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function expression() {
    let value = term();
    while (peek() && (peek().value === "+" || peek().value === "-")) {
      const op = next().value;
      const right = term();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }
  function term() {
    let value = factor();
    while (peek() && (peek().value === "*" || peek().value === "/")) {
      const op = next().value;
      const right = factor();
      if (op === "/" && right === 0) throw new RangeError("Division by zero");
      value = op === "*" ? value * right : value / right;
    }
    return value;
  }
  function factor() {
    const token = next();
    if (!token) throw new SyntaxError("Unexpected end of input");
    if (token.type === "num") return token.value;
    if (token.value === "-") return -factor();
    if (token.value === "+") return factor();
    if (token.value === "(") {
      const value = expression();
      if (!peek() || peek().value !== ")") throw new SyntaxError("Missing )");
      next();
      return value;
    }
    throw new SyntaxError("Unexpected token " + token.value);
  }

  const result = expression();
  if (pos < tokens.length) throw new SyntaxError("Unexpected token " + peek().value);
  return result;
}

console.log(parse(t("2 + 3 * 4")));
console.log(parse(t("( 2 + 3 ) * 4")));
console.log(parse(t("10 - 4 - 3")));
console.log(parse(t("- ( 2 + 3 ) * - 2")));
for (const bad of ["1 / 0", "2 +", "( 1 + 2", "2 3"]) {
  try { parse(t(bad)); } catch (e) { console.log(bad, "→", e.message); }
}`,
      expectedOutput: `14
20
3
10
1 / 0 → Division by zero
2 + → Unexpected end of input
( 1 + 2 → Missing )
2 3 → Unexpected token 3`,
      explanation: "Each grammar rule is one function. `expression` only ever combines `term` results, so `3 * 4` is fully evaluated before the `+` sees it. The `while` loops fold from the left, giving `(10 - 4) - 3 = 3`. Errors are thrown from wherever they are detected and unwind the whole recursion in one step.",
    },
    {
      id: "calc-format",
      title: "Formatting floating-point results",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function formatResult(n) {
  if (!Number.isFinite(n)) throw new RangeError("Result is not a finite number");
  const rounded = Number(n.toPrecision(12));
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

console.log(0.1 + 0.2);
console.log(formatResult(0.1 + 0.2));
console.log(formatResult(1 / 3));
console.log(formatResult(-0 * 5));
console.log(formatResult(2 ** 70));
console.log(formatResult(1.005 * 1000));`,
      expectedOutput: `0.30000000000000004
0.3
0.333333333333
0
1.18059162072e+21
1005`,
      explanation: "`toPrecision(12)` rounds to 12 significant digits, which removes the binary representation error introduced by operations like `0.1 + 0.2` (whose error is around the 17th digit). Wrapping in `Number` removes trailing zeros. Very large values switch to exponent notation, which is what most calculators do as well.",
    },
    {
      id: "calc-dom",
      title: "Real-world: wiring the engine to a keypad and keyboard",
      level: "real-world",
      language: "javascript",
      code: `// index.html: <output id="display" role="status"></output>
//             <div id="keypad"> <button data-key="7">7</button> ... <button data-key="=">=</button> </div>
import { calculate } from "./engine.js";

const display = document.querySelector("#display");
let expression = "";

function render(text, isError = false) {
  display.textContent = text || "0";
  display.classList.toggle("error", isError);
}

function press(key) {
  if (key === "C") expression = "";
  else if (key === "Backspace") expression = expression.slice(0, -1);
  else if (key === "=") {
    const result = calculate(expression);
    if (!result.ok) return render(result.error, true);
    expression = result.value; // allow chaining from the result
  } else expression += key;
  render(expression);
}

// One delegated listener for every button
document.querySelector("#keypad").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-key]");
  if (button) press(button.dataset.key);
});

document.addEventListener("keydown", (event) => {
  if (/^[0-9.+\\-*/()]$/.test(event.key)) press(event.key);
  else if (event.key === "Enter") { event.preventDefault(); press("="); }
  else if (event.key === "Backspace" || event.key === "Escape") press(event.key === "Escape" ? "C" : "Backspace");
});`,
      explanation: "This browser code cannot run in the sandbox. The observable result: clicking `2`, `*`, `(`, `3`, `+`, `4`, `)`, `=` shows `14`; typing `1/0` and pressing Enter shows *Division by zero* in red and is announced by screen readers because the display has `role=\"status\"`. Notice the UI has no arithmetic in it at all: it only edits a string and calls `calculate`.",
    },
  ],

  internals: `### How recursive descent maps to the call stack

Parsing \`2 + 3 * 4\` produces this sequence of calls:

\`\`\`text
expression()
  term() → factor() → 2          (no * or /, term returns 2)
  sees "+": term()
              factor() → 3
              sees "*": factor() → 4  → term returns 12
  value = 2 + 12 = 14
\`\`\`

The parser never builds an explicit tree here: the **call stack is the tree**. Each pending frame holds a partial result while a higher-precedence sub-expression is evaluated. Production parsers usually build an **AST** first (so they can pretty-print, optimise or evaluate with variables later), but the control flow is identical.

### Why not just split on operators?

Splitting the string on \`+\` breaks on \`-(2+3)\`, \`2*-1\` or nested parentheses. A grammar handles every nesting depth because each \`(\` recursively starts a new \`expression\`.

### Alternative: shunting-yard

Dijkstra's shunting-yard algorithm converts infix tokens to Reverse Polish Notation using an operator stack and a precedence table, then evaluates RPN with a value stack. It is iterative (no recursion depth limit) and table-driven, which suits languages with many operators. Recursive descent is easier to read and extend with good error messages, which is why many hand-written production parsers (including those in V8 and TypeScript) are recursive descent.

> [!NOTE]
> Extremely deep nesting such as 10,000 opening parentheses could overflow the call stack. Real products cap input length; shunting-yard avoids the issue entirely.`,

  mistakes: [
    {
      title: "Using eval or new Function to compute the result",
      explanation: "`eval` executes arbitrary code, is blocked by strict Content Security Policies and gives you no control over errors. A user (or a shared link) can run `fetch(...)` with the victim's cookies.",
      wrong: { language: "javascript", code: `display.textContent = eval(input); // input = "alert(document.cookie)"` },
      right: { language: "javascript", code: `const result = calculate(input); // only numbers and + - * / ( ) are understood
display.textContent = result.ok ? result.value : result.error;` },
    },
    {
      title: "Evaluating strictly left to right",
      explanation: "A loop that applies each operator as it is encountered computes `2 + 3 * 4` as `20`. Precedence needs either a grammar with one level per precedence or an operator stack.",
      wrong: { language: "javascript", code: `let acc = nums[0];
ops.forEach((op, i) => { acc = apply(acc, op, nums[i + 1]); }); // 2 + 3 * 4 → 20` },
      right: { language: "javascript", code: `// expression → term → factor: * and / are folded inside term() first
parse(tokenize("2 + 3 * 4")); // 14` },
    },
    {
      title: "Ignoring leftover tokens",
      explanation: "If the parser returns after the first complete expression without checking that every token was consumed, `2 3` evaluates to `2` and `(1+2))` silently succeeds. Always verify `pos === tokens.length` at the end.",
    },
    {
      title: "Showing raw floating-point output",
      explanation: "Displaying `String(0.1 + 0.2)` shows `0.30000000000000004`. Round for display with `toPrecision`, but keep the full-precision number internally if you chain calculations.",
    },
  ],

  bestPractices: [
    "Write the grammar down before coding; one function per rule keeps the parser readable.",
    "Keep the engine pure (string in, result object out) and put it in its own module so it can be unit-tested without a DOM.",
    "Return `{ ok, value | error }` at the UI boundary instead of letting exceptions escape into event handlers.",
    "Include the position in syntax errors so the UI can highlight the problem.",
    "Cap expression length and nesting depth for anything that accepts untrusted input.",
    "Format only for display; never round intermediate results.",
  ],

  interview: [
    {
      question: "Why is `eval` a bad choice for a calculator, and what would you do instead?",
      answer: "`eval` executes arbitrary JavaScript (an injection risk if input can come from URLs or other users), is blocked by CSPs without `unsafe-eval`, and offers no control over operators or error messages. Instead, tokenize the input and evaluate it with a recursive-descent parser or the shunting-yard algorithm, which only understands the operators you define.",
      level: "intermediate",
    },
    {
      question: "How does a recursive-descent parser implement operator precedence?",
      answer: "With one function per precedence level, where each level calls the next higher one for its operands. `expression` handles `+`/`-` and calls `term`; `term` handles `*`/`/` and calls `factor`; `factor` handles numbers, unary operators and parentheses. Higher-precedence operators are therefore fully evaluated before lower-precedence ones see their operands. Loops inside each level give left associativity.",
      level: "intermediate",
    },
    {
      question: "Compare recursive descent with shunting-yard.",
      answer: "Recursive descent mirrors the grammar, is easy to extend and produces good error messages, but recursion depth is bounded by the call stack. Shunting-yard is iterative and table-driven: an operator stack and precedence table convert infix to RPN (or evaluate directly). It handles many operators uniformly and avoids deep recursion, but error reporting and unary operators need extra care.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "calc-ex-tokenize",
      title: "Write the tokenizer",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`tokenize(input)\`. It returns an array of tokens:

- numbers → \`{ type: "num", value: <number> }\` (digits with an optional single decimal point; \`.5\` and \`3.\` are valid)
- each of \`+ - * / ( )\` → \`{ type: "op", value: "<char>" }\`
- spaces are ignored
- any other character, or a malformed number such as \`1.2.3\`, throws a \`SyntaxError\`.`,
      requirements: ["Return token objects in input order", "Skip spaces", "Throw SyntaxError for unknown characters and malformed numbers"],
      input: `tokenize("12+3")`,
      expectedOutput: `[{ type: "num", value: 12 }, { type: "op", value: "+" }, { type: "num", value: 3 }]`,
      starter: `function tokenize(input) {
  const tokens = [];
  // Walk the string with an index.
  // Group digits/dots into number tokens, single chars into op tokens.
  return tokens;
}
`,
      hints: [
        "Use a `while (i < input.length)` loop and decide what to do based on `input[i]`.",
        "For numbers, advance a second index `j` while the character matches `/[0-9.]/`, then slice.",
        "Validate the sliced text with `/^(\\d+\\.?\\d*|\\.\\d+)$/` before calling `Number`.",
      ],
      tests: [
        { description: "simple sum", call: `tokenize("12+3")`, expected: [{ type: "num", value: 12 }, { type: "op", value: "+" }, { type: "num", value: 3 }] },
        { description: "spaces, decimals, parentheses", call: `tokenize(" 3.5 * (2) ")`, expected: [{ type: "num", value: 3.5 }, { type: "op", value: "*" }, { type: "op", value: "(" }, { type: "num", value: 2 }, { type: "op", value: ")" }] },
        { description: "leading decimal point", call: `tokenize(".5-1")`, expected: [{ type: "num", value: 0.5 }, { type: "op", value: "-" }, { type: "num", value: 1 }] },
        { description: "unknown character throws SyntaxError", call: `(() => { try { tokenize("2 $ 3"); return "no error"; } catch (e) { return e.name; } })()`, expected: "SyntaxError" },
        { description: "malformed number throws SyntaxError", call: `(() => { try { tokenize("1.2.3"); return "no error"; } catch (e) { return e.name; } })()`, expected: "SyntaxError", hidden: true },
        { description: "empty input gives no tokens", call: `tokenize("   ")`, expected: [], hidden: true },
      ],
      solution: `function tokenize(input) {
  const tokens = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === " ") { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < input.length && /[0-9.]/.test(input[j])) j++;
      const text = input.slice(i, j);
      if (!/^(\\d+\\.?\\d*|\\.\\d+)$/.test(text)) throw new SyntaxError("Invalid number " + text);
      tokens.push({ type: "num", value: Number(text) });
      i = j;
      continue;
    }
    if ("+-*/()".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }
    throw new SyntaxError("Unexpected character " + ch + " at " + i);
  }
  return tokens;
}`,
      explanation: "The loop consumes one token per iteration. Number scanning is greedy, so `12` becomes one token rather than two. Validating the slice with a regular expression catches `1.2.3` (which `Number` would turn into `NaN`) and a lone `.`, keeping bad input from reaching the parser.",
    },
    {
      kind: "code",
      id: "calc-ex-calculate",
      title: "Build calculate(): parse, evaluate, format",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`calculate(input)\` returning \`{ ok: true, value }\` where \`value\` is the result formatted as a string (rounded to 12 significant digits, \`-0\` shown as \`"0"\`), or \`{ ok: false, error }\` for invalid input.

Support \`+ - * /\`, parentheses, decimals and unary \`-\`/\`+\` with normal precedence and left associativity. Division by zero must return \`{ ok: false, error: "Division by zero" }\`. Any other problem (unknown character, missing \`)\`, trailing operator, two numbers in a row) must return \`ok: false\` with any message. Do **not** use \`eval\` or \`Function\`.`,
      requirements: ["Tokenize the input", "Recursive descent (or shunting-yard) with correct precedence", "Exact error message for division by zero", "Never throw: always return a result object"],
      input: `calculate("2 + 3 * 4")`,
      expectedOutput: `{ ok: true, value: "14" }`,
      starter: `function calculate(input) {
  // 1. tokenize  2. parse with precedence  3. format
  return { ok: false, error: "Not implemented yet" };
}
`,
      hints: [
        "Reuse your tokenizer, then write `expression`, `term` and `factor` functions that share a `pos` index.",
        "`factor` handles numbers, `-factor()`, `+factor()` and `( expression )`; `term` checks for a zero divisor before dividing.",
        "Wrap everything in try/catch and format with `Number(n.toPrecision(12))`, converting `-0` to `\"0\"`.",
      ],
      tests: [
        { description: "precedence", call: `calculate("2 + 3 * 4")`, expected: { ok: true, value: "14" } },
        { description: "parentheses", call: `calculate("(2 + 3) * 4")`, expected: { ok: true, value: "20" } },
        { description: "left associativity", call: `calculate("10 - 4 - 3")`, expected: { ok: true, value: "3" } },
        { description: "unary minus", call: `calculate("-(2 + 3) * -2")`, expected: { ok: true, value: "10" } },
        { description: "floating-point formatting", call: `calculate("0.1 + 0.2")`, expected: { ok: true, value: "0.3" } },
        { description: "division by zero", call: `calculate("1 / (3 - 3)")`, expected: { ok: false, error: "Division by zero" } },
        { description: "trailing operator is an error", call: `calculate("2 +").ok`, expected: false, hidden: true },
        { description: "missing ) is an error", call: `calculate("(1 + 2").ok`, expected: false, hidden: true },
        { description: "two numbers in a row is an error", call: `calculate("2 3").ok`, expected: false, hidden: true },
        { description: "double negation and decimals", call: `calculate("--3 * 1.5")`, expected: { ok: true, value: "4.5" }, hidden: true },
        { description: "negative zero displays as 0", call: `calculate("-0 * 5")`, expected: { ok: true, value: "0" }, hidden: true },
      ],
      solution: `function tokenize(input) {
  const tokens = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === " ") { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < input.length && /[0-9.]/.test(input[j])) j++;
      const text = input.slice(i, j);
      if (!/^(\\d+\\.?\\d*|\\.\\d+)$/.test(text)) throw new SyntaxError("Invalid number " + text);
      tokens.push({ type: "num", value: Number(text) });
      i = j;
      continue;
    }
    if ("+-*/()".includes(ch)) { tokens.push({ type: "op", value: ch }); i++; continue; }
    throw new SyntaxError("Unexpected character " + ch);
  }
  return tokens;
}

function parse(tokens) {
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];
  const isOp = (tok, ...ops) => tok && tok.type === "op" && ops.includes(tok.value);

  function expression() {
    let value = term();
    while (isOp(peek(), "+", "-")) {
      const op = next().value;
      const right = term();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }
  function term() {
    let value = factor();
    while (isOp(peek(), "*", "/")) {
      const op = next().value;
      const right = factor();
      if (op === "/" && right === 0) throw new RangeError("Division by zero");
      value = op === "*" ? value * right : value / right;
    }
    return value;
  }
  function factor() {
    const token = next();
    if (!token) throw new SyntaxError("Unexpected end of input");
    if (token.type === "num") return token.value;
    if (token.value === "-") return -factor();
    if (token.value === "+") return factor();
    if (token.value === "(") {
      const value = expression();
      if (!isOp(peek(), ")")) throw new SyntaxError("Missing )");
      next();
      return value;
    }
    throw new SyntaxError("Unexpected token " + token.value);
  }

  const result = expression();
  if (pos < tokens.length) throw new SyntaxError("Unexpected token " + peek().value);
  return result;
}

function formatResult(n) {
  if (!Number.isFinite(n)) throw new RangeError("Result is not a finite number");
  const rounded = Number(n.toPrecision(12));
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

function calculate(input) {
  try {
    return { ok: true, value: formatResult(parse(tokenize(input))) };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}`,
      explanation: "The three stages stay independent: `tokenize` knows nothing about precedence, `parse` knows nothing about display, and `formatResult` knows nothing about syntax. `calculate` is the only place that catches, turning any thrown error into a value. The zero check sits in `term` because that is the only place division happens.",
    },
  ],

  quiz: [
    {
      id: "calc-q-assoc",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "With a correct parser, what does `calculate(\"10 - 4 - 3\").value` return?",
      options: ["\"3\"", "\"9\"", "\"-3\"", "\"17\""],
      answer: 0,
      optionNotes: [null, "That would be right-associative: 10 - (4 - 3).", "That is not a valid grouping of this expression.", "Subtraction is not addition."],
      explanation: "Subtraction is left-associative: `(10 - 4) - 3 = 3`. The `while` loop in `expression` folds results from left to right.",
    },
    {
      id: "calc-q-levels",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In the grammar `expression → term → factor`, which function should handle unary minus?",
      options: ["expression", "term", "factor", "the tokenizer"],
      answer: 2,
      optionNotes: ["Then `-2 * 3` would parse as `-(2 * 3)`, and `2 * -3` would fail.", "Unary minus binds tighter than `*`, so it belongs below `term`.", null, "The tokenizer cannot know whether `-` is binary or unary; that depends on grammar position."],
      explanation: "Unary minus binds tighter than multiplication, so it belongs at the highest-precedence level: `factor` returns `-factor()`.",
    },
    {
      id: "calc-q-eval",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Why is `eval(input)` unacceptable for a calculator that can load expressions from a shared URL? (Select all that apply)",
      options: ["It can execute arbitrary code from the URL", "A CSP without 'unsafe-eval' makes it throw", "It cannot handle parentheses", "You cannot control which operators are allowed or how errors are worded"],
      answers: [0, 1, 3],
      explanation: "`eval` handles parentheses fine; the problem is that it handles *everything*, including malicious code, is blocked by strict CSPs and gives no control over the language or its errors.",
    },
    {
      id: "calc-q-leftover",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "A parser that returns `expression()` without checking that all tokens were consumed will correctly reject the input `2 3`.",
      answer: false,
      explanation: "`expression()` stops after `2` because the next token is not an operator. Without a final `pos === tokens.length` check, the leftover `3` is silently ignored and the result is `2`.",
    },
    {
      id: "calc-q-precision",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which Number method rounds a value to a given number of *significant digits* and returns a string? (method name only)",
      accepted: ["toPrecision", "toPrecision()", "Number.prototype.toPrecision"],
      explanation: "`n.toPrecision(12)` rounds to 12 significant digits. `toFixed` rounds to a number of digits *after the decimal point*, which is not appropriate for both very large and very small values.",
    },
  ],

  recap: [
    "Pipeline: tokenize → parse/evaluate → format; the UI only calls `calculate` and renders.",
    "One parser function per precedence level gives precedence; loops inside each level give left associativity.",
    "Unary operators and parentheses live in `factor`, the highest-precedence level.",
    "Throw inside the engine, convert to `{ ok, value | error }` at the boundary.",
    "Round with `toPrecision` for display only; normalise `-0` and reject non-finite results.",
    "Never use `eval` for user-supplied expressions.",
  ],

  flashcards: [
    { id: "calc-fc-token", kind: "definition", front: "What does a tokenizer (lexer) do?", back: "Converts a character stream into a list of meaningful tokens (numbers, operators, identifiers), skipping whitespace and rejecting unknown characters." },
    { id: "calc-fc-rd", kind: "concept", front: "How does recursive descent encode precedence?", back: "One function per precedence level; each level calls the next-higher level for its operands, so tighter operators are evaluated first." },
    { id: "calc-fc-float", kind: "mistake", front: "Why does `0.1 + 0.2` show `0.30000000000000004` and how do you display it?", back: "Binary doubles cannot represent 0.1 exactly. Display with `Number(n.toPrecision(12))`." },
    { id: "calc-fc-syd", kind: "interview", front: "What is the shunting-yard algorithm?", back: "Dijkstra's stack-based algorithm that converts infix expressions to Reverse Polish Notation using an operator stack and a precedence table." },
  ],

  references: [
    { label: "MDN: Number.prototype.toPrecision()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/toPrecision" },
    { label: "MDN: eval() — never use direct eval!", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/eval#never_use_direct_eval!" },
    { label: "MDN: SyntaxError", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SyntaxError" },
    { label: "MDN: KeyboardEvent.key", url: "https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/key" },
  ],
};

export default calculator;
