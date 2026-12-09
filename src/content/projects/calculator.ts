import type { Project } from "@/types/content";

const calculator: Project = {
  slug: "calculator",
  title: "Calculator",
  difficulty: "easy",
  tier: "beginner",
  summary:
    "Build a keyboard-friendly calculator with correct operator precedence, decimal handling and a calculation history, using plain HTML, CSS and JavaScript.",
  description: `A calculator looks trivial until you try to make it *correct*. This project asks you to build a browser calculator that behaves like a real one: it respects operator precedence (\`2 + 3 × 4 = 14\`), avoids the classic floating-point surprise (\`0.1 + 0.2\` should display \`0.3\`), handles division by zero gracefully, and can be driven entirely from the keyboard.

You will separate the **calculation engine** (pure functions with no DOM access) from the **UI layer** (buttons, display, keyboard events). That split is the main lesson: the engine can be unit tested in isolation, and the UI becomes a thin layer that turns events into engine calls and engine state into DOM updates.

> [!NOTE]
> No frameworks and no \`eval()\`. You will write a tiny tokenizer and evaluator yourself, which is a gentle introduction to parsing.`,
  technologies: ["HTML", "CSS (Grid)", "JavaScript (ES modules)", "Vitest"],
  courses: ["html", "css", "javascript", "dsa"],
  objectives: [
    "Structure a small app as a pure logic module plus a thin DOM layer",
    "Lay out a button grid with CSS Grid and make it responsive",
    "Handle click and keyboard events with event delegation",
    "Tokenize and evaluate arithmetic expressions with correct precedence (shunting-yard or two-stack algorithm)",
    "Deal with floating-point rounding and invalid input (division by zero, repeated operators)",
    "Write unit tests for pure functions with Vitest",
  ],
  features: [
    "Digits 0–9, decimal point, +, −, ×, ÷, percent and sign toggle",
    "Correct operator precedence and left-to-right associativity",
    "Clear (C) and backspace/delete-last (⌫) actions",
    "Full keyboard support: digits, operators, Enter/= to evaluate, Backspace, Escape to clear",
    "Display shows the current expression and the live result preview",
    "Friendly error state for division by zero (\"Cannot divide by zero\") that clears on next input",
    "Calculation history panel (last 10 results) persisted in localStorage; clicking an entry reuses it",
    "Light/dark theme using CSS custom properties and prefers-color-scheme",
  ],
  steps: [
    {
      title: "Set up the project and file structure",
      detail: `Create a Vite vanilla project (or plain files served by any static server). Keep logic and UI in separate modules from the very first commit.

\`\`\`bash
npm create vite@latest calculator -- --template vanilla
cd calculator && npm install && npm install -D vitest
\`\`\`

Add \`"test": "vitest"\` to \`package.json\` scripts. Create \`src/engine.js\` (pure logic) and \`src/ui.js\` (DOM). \`main.js\` only wires them together.

> [!TIP]
> A good rule for this project: \`engine.js\` must never mention \`document\` or \`window\`. If it does, it cannot be tested without a browser.`,
    },
    {
      title: "Build the semantic HTML and CSS Grid layout",
      detail: `Use real \`<button>\` elements (free keyboard focus and accessibility) inside a container with \`display: grid\`. Put the value on each button in a \`data-\` attribute so one event listener can handle all buttons.

\`\`\`html
<div class="keys" role="group" aria-label="Calculator keys">
  <button data-action="clear">C</button>
  <button data-value="7">7</button>
  <button data-value="*" aria-label="multiply">×</button>
  <button data-action="equals" class="span-2">=</button>
</div>
<output id="display" aria-live="polite">0</output>
\`\`\`

\`\`\`css
.keys { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.5rem; }
.span-2 { grid-column: span 2; }
\`\`\`

Pitfall: the visible symbol (×, ÷, −) is not the same as the value you compute with (\`*\`, \`/\`, \`-\`). Keep the computing value in \`data-value\` and the symbol as the label.`,
    },
    {
      title: "Write the tokenizer",
      detail: `Turn an input string like \`"12.5+3*-2"\` into tokens: \`[12.5, "+", 3, "*", -2]\`. Decide the rules explicitly:

- A number is digits with at most one \`.\`.
- A \`-\` is a **unary minus** if it appears at the start or right after another operator.
- Anything else is an error token.

\`\`\`js
export function tokenize(input) {
  const tokens = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    const prev = tokens[tokens.length - 1];
    const unary = ch === "-" && (prev === undefined || typeof prev === "string");
    if (/[\\d.]/.test(ch) || unary) {
      let j = i + 1;
      while (j < input.length && /[\\d.]/.test(input[j])) j++;
      tokens.push(Number(input.slice(i, j)));
      i = j;
    } else if ("+-*/".includes(ch)) { tokens.push(ch); i++; }
    else throw new Error(\`Unexpected "\${ch}"\`);
  }
  return tokens;
}
\`\`\`

Write tests for this function before moving on: empty input, multiple decimals (\`1.2.3\` should throw), unary minus.`,
    },
    {
      title: "Evaluate with correct precedence",
      detail: `Use the **two-stack** (shunting-yard style) algorithm: one stack for numbers, one for operators. When you see an operator, first apply any operator on the stack with **greater or equal** precedence (that gives left-to-right associativity), then push.

\`\`\`js
const PREC = { "+": 1, "-": 1, "*": 2, "/": 2 };
export function evaluate(tokens) {
  const nums = [], ops = [];
  const apply = () => {
    const b = nums.pop(), a = nums.pop(), op = ops.pop();
    if (op === "/" && b === 0) throw new Error("Cannot divide by zero");
    nums.push(op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : a / b);
  };
  for (const t of tokens) {
    if (typeof t === "number") nums.push(t);
    else { while (ops.length && PREC[ops.at(-1)] >= PREC[t]) apply(); ops.push(t); }
  }
  while (ops.length) apply();
  return nums[0];
}
\`\`\`

Then format: \`Number(result.toPrecision(12))\` removes binary noise like \`0.30000000000000004\` without hiding real precision for normal use.

> [!WARNING]
> Never use \`eval()\` or \`new Function()\` to compute the result. It executes arbitrary code and teaches you nothing about parsing.`,
    },
    {
      title: "Model the calculator state",
      detail: `Keep a single state object and pure transition functions — a tiny reducer:

\`\`\`js
// state: { expression: "12+3", result: null, error: null, history: [] }
export function reduce(state, action) {
  switch (action.type) {
    case "input": return inputChar(state, action.value);
    case "clear": return { ...state, expression: "", result: null, error: null };
    case "backspace": return { ...state, expression: state.expression.slice(0, -1) };
    case "equals": return computeResult(state);
    default: return state;
  }
}
\`\`\`

Key decisions to encode in \`inputChar\`: pressing an operator twice replaces the previous operator (\`5+*\` → \`5*\`); a second \`.\` in the same number is ignored; after an error, any input starts a fresh expression; after \`=\`, typing a digit starts fresh but typing an operator continues from the result.`,
    },
    {
      title: "Wire up the UI with event delegation and keyboard support",
      detail: `Attach **one** click listener on the keys container and use \`event.target.closest("button")\`. For keyboard, map keys to the same actions so both paths share the reducer.

\`\`\`js
const KEY_MAP = { Enter: { type: "equals" }, "=": { type: "equals" }, Escape: { type: "clear" }, Backspace: { type: "backspace" } };
window.addEventListener("keydown", (e) => {
  const action = KEY_MAP[e.key] ?? (/^[\\d.+\\-*/]$/.test(e.key) ? { type: "input", value: e.key } : null);
  if (!action) return;
  e.preventDefault();
  dispatch(action);
});
\`\`\`

\`dispatch\` runs the reducer and then calls a single \`render(state)\` function that updates the DOM. Never update the DOM from inside event handlers directly — always go through state.`,
    },
    {
      title: "Add history with localStorage",
      detail: `On every successful \`equals\`, push \`{ expression, result }\` to \`history\`, keep only the last 10, and save with \`localStorage.setItem("calc-history", JSON.stringify(history))\`. On load, read it back inside a \`try/catch\` — corrupted JSON must not crash the app.

Render history as a \`<ol>\` of buttons; clicking one sets the expression to that result. Keep persistence in \`ui.js\` (or a small \`storage.js\`), not in the engine.`,
    },
    {
      title: "Polish: theming, accessibility and responsive layout",
      detail: `- Define colours as CSS custom properties on \`:root\` and override them inside \`@media (prefers-color-scheme: dark)\`.
- Make the display an \`<output aria-live="polite">\` so screen readers announce results.
- Give operator buttons an \`aria-label\` ("multiply", "divide").
- Show a visible \`:focus-visible\` outline.
- Use \`clamp()\` for the display font size so long numbers shrink instead of overflowing, and add \`overflow-wrap: anywhere\` as a fallback.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
calculator/
├── index.html
├── src/
│   ├── main.js        # wires engine + ui together
│   ├── engine.js      # tokenize, evaluate, reduce (pure, no DOM)
│   ├── ui.js          # render(state), event listeners
│   ├── storage.js     # load/save history
│   └── styles.css
└── tests/
    └── engine.test.js
\`\`\`

### Commands

\`\`\`bash
npm create vite@latest calculator -- --template vanilla
cd calculator
npm install
npm install -D vitest
npm run dev     # local dev server
npx vitest      # run tests in watch mode
\`\`\`

### Libraries

- **Vite** — instant dev server and ES module support with zero config.
- **Vitest** — fast test runner with a Jest-compatible API; runs your pure engine functions in Node.
- No UI framework: the point is to practise the DOM and state management by hand.`,
  acceptanceCriteria: [
    "`2 + 3 × 4` evaluates to `14` and `10 − 4 − 3` evaluates to `3` (precedence and left associativity)",
    "`0.1 + 0.2` displays `0.3`",
    "Dividing by zero shows \"Cannot divide by zero\" and the next key press starts a fresh expression",
    "Pressing two operators in a row replaces the first (`5 + ×` becomes `5 ×`)",
    "A number cannot contain two decimal points",
    "Every button action can be performed with the keyboard (digits, operators, Enter, Backspace, Escape)",
    "History shows the last 10 calculations and survives a page reload",
    "`engine.js` contains no references to `document`, `window` or `localStorage`",
  ],
  testing: [
    "Unit tests for `tokenize`: integers, decimals, unary minus, invalid characters, double decimal",
    "Unit tests for `evaluate`: precedence, associativity, division by zero error, single number input",
    "Unit tests for `reduce`: operator replacement, clear, backspace, input after equals, input after error",
    "At least 20 assertions total and 90%+ line coverage of `engine.js` (`vitest --coverage`)",
    "Manual check: tab through every button and operate the calculator using only the keyboard",
  ],
  architecture: `The app is split into a pure **engine** and a thin **UI** layer, connected by a one-way data flow.

\`\`\`text
 keydown / click
       │
       ▼
  ┌──────────┐  action   ┌────────────────────┐  new state  ┌──────────────┐
  │  ui.js   │ ────────▶ │ engine.reduce()    │ ──────────▶ │ render(state)│
  │ listeners│           │ tokenize/evaluate  │             │  DOM update  │
  └──────────┘           └────────────────────┘             └──────────────┘
                                   │ on equals
                                   ▼
                            storage.js (localStorage)
\`\`\`

| Module | Responsibility | Depends on |
|---|---|---|
| \`engine.js\` | Tokenize, evaluate, state transitions | nothing |
| \`ui.js\` | Map events to actions, render state | engine, storage |
| \`storage.js\` | Read/write history safely | \`localStorage\` |

**State shape:** \`{ expression: string, result: number | null, error: string | null, history: { expression: string, result: number }[] }\`.`,
  challenges: [
    "Support parentheses by extending the two-stack algorithm (push `(`, pop until `(` on `)`)",
    "Add a scientific mode: `^` (right-associative), `√`, `sin`, `cos`, with a toggle",
    "Use a decimal library approach (scale to integers or use BigInt) so `0.1 + 0.2` is exact without rounding",
    "Add an undo/redo stack for the expression",
    "Rewrite the UI in React and reuse `engine.js` unchanged to prove the separation works",
  ],
  estimatedHours: 8,
};

export default calculator;
