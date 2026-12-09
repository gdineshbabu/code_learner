import type { Lesson } from "@/types/content";

const operators: Lesson = {
  slug: "operators",
  title: "Operators: Arithmetic, Assignment, Comparison, Logical and Ternary",
  level: "beginner",
  minutes: 35,
  summary: "Use JavaScript's arithmetic, assignment, comparison, logical, nullish and conditional operators correctly, including short-circuiting, floating-point precision and precedence.",
  objectives: [
    "Use arithmetic operators and explain floating-point and remainder edge cases",
    "Use compound and logical assignment operators (+=, ||=, &&=, ??=)",
    "Compare numbers and strings and predict mixed-type comparisons",
    "Explain why && and || return operands, and choose between || and ??",
    "Write clear conditional expressions with the ternary operator and reason about precedence",
  ],
  keyConcepts: ["Arithmetic operators", "Remainder", "Exponentiation", "Increment/decrement", "Compound assignment", "Logical assignment", "Relational comparison", "Short-circuit evaluation", "Nullish coalescing", "Optional chaining", "Ternary operator", "Precedence and associativity"],

  what: `An **operator** is a symbol (or keyword) that combines one or more values, called **operands**, into a new value. \`a + b\` is a binary operator with two operands; \`!done\` and \`typeof x\` are unary; \`cond ? a : b\` is the only ternary (three-operand) operator.

JavaScript groups its operators into families:

- **Arithmetic**: \`+ - * / % **\`, unary \`+\`/\`-\`, \`++\`/\`--\`.
- **Assignment**: \`=\`, compound forms like \`+=\`, and logical assignment \`||= &&= ??=\`.
- **Comparison**: \`< > <= >=\` and the equality operators (\`=== !== == !=\`, covered in the next lesson).
- **Logical**: \`&& || !\` and the nullish coalescing operator \`??\`, plus optional chaining \`?.\`.
- **Conditional (ternary)**: \`condition ? valueIfTrue : valueIfFalse\`.`,

  why: `Operators are in nearly every line of code, and their edge cases cause real production bugs: totals that come out as \`0.30000000000000004\`, a discount of \`0\` replaced by a default because \`||\` treated it as missing, "10" sorting before "9", or a negative array index because \`%\` kept the sign.

Knowing exactly what each operator returns also unlocks idiomatic patterns: defaults with \`??\`, guards with \`&&\`, lazy initialisation with \`??=\` and safe deep property access with \`?.\`, which replace many lines of \`if\` statements.`,

  how: `Each operator evaluates its operands **left to right**, converts them as needed (ToNumber for arithmetic, ToPrimitive then string/number comparison for relational operators, ToBoolean for logical tests), and produces a result.

Two families have special evaluation rules:

- **Short-circuiting**: \`&&\`, \`||\`, \`??\`, \`?.\` and the ternary may **skip evaluating** an operand entirely. \`a && b\` returns \`a\` without evaluating \`b\` if \`a\` is falsy; \`a || b\` returns \`a\` if it is truthy; \`a ?? b\` returns \`a\` unless it is \`null\` or \`undefined\`. They return one of the **operands**, not necessarily a boolean.
- **Assignment** operators are expressions too: \`x = 5\` evaluates to \`5\`, and logical assignments only assign when needed (\`a ??= b\` does nothing if \`a\` is already set).

When several operators appear together, **precedence** decides grouping (\`*\` binds tighter than \`+\`) and **associativity** decides the order among equals (\`-\` groups left to right, \`**\` and \`=\` group right to left).`,

  subtopics: [
    {
      title: "Arithmetic operators",
      body: `\`+\`, \`-\`, \`*\`, \`/\` behave as in maths, but all numbers are 64-bit floating point: \`7 / 2\` is \`3.5\` (there is no integer division; use \`Math.trunc(7 / 2)\`), dividing by zero gives \`Infinity\` and \`0 / 0\` gives \`NaN\`.

\`%\` is the **remainder** operator, not modulo: the result takes the sign of the **dividend**, so \`-7 % 3\` is \`-1\`. \`**\` is exponentiation (ES2016); a unary minus directly before the base is a SyntaxError (\`-2 ** 2\`), so write \`(-2) ** 2\` or \`-(2 ** 2)\`.

Decimal fractions such as 0.1 cannot be represented exactly in binary, so \`0.1 + 0.2\` is \`0.30000000000000004\`. For money, work in integer cents (or \`BigInt\`) and format at the end.`,
    },
    {
      title: "Increment and decrement",
      body: `\`++\` and \`--\` add or subtract 1 and reassign the variable. The **prefix** form (\`++x\`) updates first and returns the new value; the **postfix** form (\`x++\`) returns the old value and then updates. The difference only matters when the expression's value is used. Many style guides (and ESLint's \`no-plusplus\`) prefer \`x += 1\` for clarity outside simple loop counters.`,
      code: {
        language: "javascript",
        code: `let i = 1;
const a = i++; // a = 1, i = 2
const b = ++i; // i = 3, b = 3`,
      },
    },
    {
      title: "Assignment and logical assignment",
      body: `\`=\` assigns and returns the assigned value, which is why chains like \`a = b = 0\` work (right-associative). **Compound assignment** combines an operator with assignment: \`+=\`, \`-=\`, \`*=\`, \`/=\`, \`%=\`, \`**=\`, and the bitwise forms.

**Logical assignment** (ES2021) assigns only when a condition holds, and short-circuits otherwise:

| Operator | Equivalent | Assigns when |
|---|---|---|
| \`a ||= b\` | \`a || (a = b)\` | \`a\` is falsy |
| \`a &&= b\` | \`a && (a = b)\` | \`a\` is truthy |
| \`a ??= b\` | \`a ?? (a = b)\` | \`a\` is \`null\` or \`undefined\` |

Because they do not assign when unnecessary, they do not trigger setters or create properties needlessly; \`??=\` is ideal for lazy initialisation and caches.`,
    },
    {
      title: "Comparison operators",
      body: `\`<\`, \`>\`, \`<=\`, \`>=\` return booleans. If both operands are strings, they are compared **lexicographically by UTF-16 code unit**: \`"apple" < "banana"\`, but also \`"Zebra" < "apple"\` (uppercase letters come first) and \`"10" < "9"\` (compared character by character). Otherwise both operands are converted to numbers: \`"10" < 9\` is \`false\`.

Comparisons with \`NaN\` are always \`false\`. \`null >= 0\` is \`true\` (null becomes 0) although \`null == 0\` is \`false\`, because relational and equality operators use different algorithms. For human-facing sorting, use \`a.localeCompare(b)\` or \`Intl.Collator\`.`,
    },
    {
      title: "Logical operators and short-circuit evaluation",
      body: `\`!x\` converts to boolean and negates. \`&&\` and \`||\` return **one of their operands**:

- \`a || b\`: the first truthy operand, or the last operand if none is truthy. Used for fallbacks.
- \`a && b\`: the first falsy operand, or the last operand if all are truthy. Used for guards: \`user && user.name\`.

The right-hand side is evaluated **only if needed**, so \`isAdmin && deleteEverything()\` never calls the function for non-admins. \`&&\` has higher precedence than \`||\`.`,
    },
    {
      title: "Nullish coalescing (??) and optional chaining (?.)",
      body: `\`a ?? b\` (ES2020) returns \`b\` only when \`a\` is **nullish** (\`null\` or \`undefined\`). Unlike \`||\`, it keeps valid falsy values such as \`0\`, \`""\` and \`false\`. It cannot be mixed with \`&&\`/\`||\` without parentheses (a SyntaxError by design).

\`a?.b\` (ES2020) returns \`undefined\` instead of throwing when \`a\` is nullish, and **short-circuits the rest of the chain**. It also works for calls \`fn?.()\` and computed access \`obj?.[key]\`. Combine them: \`user?.settings?.theme ?? "light"\`.`,
    },
    {
      title: "The ternary operator and precedence",
      body: `\`condition ? exprIfTrue : exprIfFalse\` is an **expression**, so it can be used where \`if\` cannot: in assignments, return statements, template literals and JSX. Nesting is legal (it is right-associative), but more than one level hurts readability; prefer \`if/else\`, a lookup object, or a small function.

A few precedence facts to remember (high → low): grouping \`()\` → member access/call/\`?.\` → \`!\`, unary \`+ -\`, \`typeof\`, \`++ --\` → \`**\` → \`* / %\` → \`+ -\` → \`< > <= >=\` → \`=== !== == !=\` → \`&&\` → \`|| ??\` → \`? :\` → assignment → comma. When in doubt, add parentheses: they cost nothing and document intent.`,
    },
  ],

  syntax: {
    body: "A compact reference of every operator family in this lesson:",
    code: {
      language: "javascript",
      code: `// Arithmetic
a + b; a - b; a * b; a / b; a % b; a ** b; -a; +a; a++; ++a; a--; --a;
// Assignment
a = b; a += b; a -= b; a *= b; a /= b; a %= b; a **= b;
a ||= b; a &&= b; a ??= b;
// Comparison
a < b; a > b; a <= b; a >= b; a === b; a !== b;
// Logical, nullish, optional chaining
a && b; a || b; !a; a ?? b; obj?.prop; obj?.[key]; fn?.();
// Conditional
const label = count === 1 ? "item" : "items";`,
    },
  },

  examples: [
    {
      id: "op-arithmetic",
      title: "Arithmetic edge cases and precedence",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log(7 + 2, 7 - 2, 7 * 2, 7 / 2);
console.log(7 % 3, -7 % 3, 7 % -3);         // remainder keeps the dividend's sign
console.log(2 ** 10, 2 ** -1, (-2) ** 3);
console.log(1 / 0, -1 / 0, 0 / 0);
console.log(0.1 + 0.2, 0.1 + 0.2 === 0.3);
console.log(Math.abs(0.1 + 0.2 - 0.3) < Number.EPSILON);
console.log(2 + 3 * 4, (2 + 3) * 4, 2 ** 3 ** 2, -(2 ** 2));`,
      expectedOutput: `9 5 14 3.5
1 -1 1
1024 0.5 -8
Infinity -Infinity NaN
0.30000000000000004 false
true
14 20 512 -4`,
      explanation: "Division never truncates. The remainder of `-7 % 3` is `-1`, not `2`. Floating-point rounding makes `0.1 + 0.2` slightly larger than `0.3`, so compare with a tolerance (`Number.EPSILON`) or use integers. `**` is right-associative: `2 ** 3 ** 2` is `2 ** 9`, not `8 ** 2`.",
    },
    {
      id: "op-increment-assign",
      title: "Prefix vs postfix and compound assignment",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let a = 5;
const b = a++; // returns 5, then a becomes 6
console.log(a, b);

let c = 5;
const d = ++c; // c becomes 6, then returns 6
console.log(c, d);

let n = 10;
n += 5;   // 15
n -= 3;   // 12
n *= 2;   // 24
n /= 4;   // 6
n **= 2;  // 36
n %= 7;   // 1
console.log(n);`,
      expectedOutput: `6 5
6 6
1`,
      explanation: "Both forms increment the variable; they differ only in the value the expression produces. Compound assignment reads the variable, applies the operator and writes the result back, which is shorter and avoids repeating long expressions such as `stats.counts[key] += 1`.",
    },
    {
      id: "op-short-circuit",
      title: "&& and || return operands and short-circuit",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `console.log("Ada" || "Guest");
console.log("" || "Guest");
console.log(0 && "never evaluated");
console.log("left" && "right");
console.log(!"text", !!"text");

let calls = 0;
const sideEffect = () => {
  calls++;
  return true;
};
false && sideEffect(); // skipped: left side already decides the result
true || sideEffect();  // skipped
true && sideEffect();  // evaluated
console.log("calls:", calls);`,
      expectedOutput: `Ada
Guest
0
right
false true
calls: 1`,
      explanation: "`||` returns the first truthy operand and `&&` the first falsy one (or the last operand). They return the actual values, not `true`/`false`. The right operand is evaluated only when needed, which makes these operators useful as guards, and dangerous if the right side has side effects you expect to always happen.",
    },
    {
      id: "op-nullish",
      title: "?? vs || and optional chaining",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const settings = { volume: 0, title: "", theme: null };

console.log(settings.volume || 50, settings.volume ?? 50);
console.log(settings.title || "Untitled", JSON.stringify(settings.title ?? "Untitled"));
console.log(settings.theme ?? "light");

const user = { profile: { address: null } };
console.log(user.profile?.address?.city);   // stops at null address
console.log(user.account?.id ?? "no account");
console.log(user.getName?.() ?? "no method");`,
      expectedOutput: `50 0
Untitled ""
light
undefined
no account
no method`,
      explanation: "`||` replaces any falsy value, so a deliberate volume of `0` and an empty title are lost. `??` only replaces `null`/`undefined`. Optional chaining returns `undefined` as soon as it meets a nullish value instead of throwing `TypeError: Cannot read properties of null`, and `?.()` calls a method only if it exists.",
    },
    {
      id: "op-logical-assignment",
      title: "Logical assignment for defaults and caches",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const config = { retries: 0, timeout: undefined, name: "" };
config.retries ||= 3;      // 0 is falsy, so it is overwritten (often a bug!)
config.timeout ??= 1000;   // undefined, so it is set
config.name &&= config.name.toUpperCase(); // "" is falsy: unchanged
console.log(config);

const cache = {};
let builds = 0;
function getUser(id) {
  cache[id] ??= (builds++, { id }); // build only on first access
  return cache[id];
}
getUser(1);
getUser(1);
getUser(2);
console.log(builds, Object.keys(cache));`,
      expectedOutput: `{ retries: 3, timeout: 1000, name: '' }
2 [ '1', '2' ]`,
      explanation: "`||=` overwrote a legitimate `0`, which shows why `??=` is usually the right choice for defaults. In the cache, the right-hand side of `??=` (including its side effect) runs only when the entry is missing, so the second `getUser(1)` reuses the stored object. Object keys are always strings, hence `'1'` and `'2'`.",
    },
    {
      id: "op-comparison",
      title: "Comparing numbers, strings and mixed types",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `console.log(5 > 3, 5 >= 5, 2 < 1);
console.log("apple" < "banana", "Zebra" < "apple", "10" < "9");
console.log("10" < 9, null >= 0, null > 0, undefined > 0, NaN < 1);

const words = ["banana", "apple", "Cherry"];
console.log(words.toSorted());
console.log(words.toSorted((x, y) => x.localeCompare(y, "en")));`,
      expectedOutput: `true true false
true true true
false true false false false
[ 'Cherry', 'apple', 'banana' ]
[ 'apple', 'banana', 'Cherry' ]`,
      explanation: "Two strings compare by code unit, so uppercase letters sort before lowercase and `\"10\"` sorts before `\"9\"`. When one side is not a string, both become numbers: `null` becomes 0 (so `null >= 0`), `undefined` and `NaN` make every comparison false. Default `sort` uses the same code-unit ordering; `localeCompare` gives human (dictionary) ordering.",
    },
    {
      id: "op-real-world-ternary",
      title: "Real-world: conditional expressions in formatting code",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const FREE_SHIPPING_CENTS = 5000;

function shippingSummary(order) {
  const feeCents = order.totalCents >= FREE_SHIPPING_CENTS ? 0 : 499;
  const speed = order.express ? "express" : "standard";
  const status = !order.paid ? "awaiting payment" : order.shipped ? "shipped" : "ready to ship";
  const items = order.items.length;
  return \`\${items} \${items === 1 ? "item" : "items"} | \${speed} | fee $\${(feeCents / 100).toFixed(2)} | \${status}\`;
}

console.log(shippingSummary({ totalCents: 7200, express: true, paid: true, shipped: false, items: ["a", "b"] }));
console.log(shippingSummary({ totalCents: 2000, express: false, paid: false, items: ["a"] }));`,
      expectedOutput: `2 items | express | fee $0.00 | ready to ship
1 item | standard | fee $4.99 | awaiting payment`,
      explanation: "Ternaries shine inside expressions such as template literals. Money is kept in integer cents and converted only for display, avoiding floating-point drift. The single nested ternary for `status` reads top to bottom like an `if/else if`; deeper nesting would be better as a function or a lookup.",
    },
  ],

  internals: `### Numbers are IEEE 754 doubles

Every \`number\` is a 64-bit float: 1 sign bit, 11 exponent bits and 52 fraction bits. Integers are exact up to 2^53 − 1 (\`Number.MAX_SAFE_INTEGER\`); beyond that, \`2 ** 53 + 1 === 2 ** 53\`. Engines still optimise integer arithmetic: V8 stores *Smis* (small integers) unboxed and emits integer machine instructions with overflow checks, falling back to doubles (*HeapNumbers*) when needed.

### Short-circuiting is control flow

\`a && b\`, \`a || b\` and \`a ?? b\` compile to conditional **jumps** in bytecode, exactly like an \`if\` statement: the engine evaluates \`a\`, tests it, and jumps over the code for \`b\` when the result is already decided. Optional chaining compiles to a nullish check followed by a jump to the end of the whole chain, which is why \`a?.b.c.d\` does not throw when \`a\` is nullish.

### Relational comparison

\`a < b\` runs the spec's *IsLessThan*: both operands go through ToPrimitive with hint "number"; if both results are strings they are compared code unit by code unit; otherwise both are converted with ToNumeric (BigInt and Number can be compared with each other). Any \`NaN\` makes the result \`undefined\` internally, which the operator reports as \`false\`. \`a >= b\` is defined as \`!(a < b)\` with that \`undefined\` case also giving \`false\`, which explains \`null >= 0\` being true.`,

  mistakes: [
    {
      title: "Using || for defaults when 0, \"\" or false are valid",
      explanation: "`||` falls back on any falsy value, overwriting legitimate zeros and empty strings.",
      wrong: { language: "javascript", code: `const pageSize = options.pageSize || 20; // pageSize: 0 becomes 20\nconst label = options.label || "N/A";    // label: "" becomes "N/A"` },
      right: { language: "javascript", code: `const pageSize = options.pageSize ?? 20;\nconst label = options.label ?? "N/A";` },
    },
    {
      title: "Comparing floating-point results with ===",
      explanation: "Binary floating point cannot represent most decimal fractions exactly. Compare with a tolerance, round, or use integers (cents).",
      wrong: { language: "javascript", code: `if (price * quantity === 0.3) { /* rarely true */ }` },
      right: { language: "javascript", code: `const totalCents = priceCents * quantity; // integers are exact\nif (totalCents === 30) { /* reliable */ }` },
    },
    {
      title: "Using % as modulo for negative numbers",
      explanation: "`%` keeps the sign of the dividend, so wrapping a negative index produces a negative result.",
      wrong: { language: "javascript", code: `const prev = (index - 1) % items.length; // -1 when index is 0` },
      right: { language: "javascript", code: `const prev = (((index - 1) % items.length) + items.length) % items.length;` },
    },
    {
      title: "Comparing numeric strings",
      explanation: "Two strings compare character by character, so `\"10\" < \"9\"` is `true`. Convert to numbers before comparing values read from inputs or CSV files.",
      wrong: { language: "javascript", code: `if (input.value > maxInput.value) { /* string comparison */ }` },
      right: { language: "javascript", code: `if (Number(input.value) > Number(maxInput.value)) { /* numeric */ }` },
    },
  ],

  bestPractices: [
    "Use `??` and `??=` for defaults; reserve `||` for cases where every falsy value really means 'missing'.",
    "Keep money and other exact quantities in integers (cents, BigInt) and format only for display with `toFixed` or `Intl.NumberFormat`.",
    "Use optional chaining for genuinely optional data, but not to hide bugs: if a value must exist, let the error surface or validate it explicitly.",
    "Limit ternaries to one level; use `if/else`, early returns or lookup objects for anything more complex.",
    "Add parentheses whenever mixing operator families (`a && b || c`, arithmetic with comparisons) so readers do not need the precedence table.",
  ],

  interview: [
    {
      question: "What do && and || return?",
      answer: "One of their operands, not necessarily a boolean. `a || b` returns `a` if it is truthy, otherwise `b`. `a && b` returns `a` if it is falsy, otherwise `b`. The right operand is only evaluated if needed (short-circuit evaluation).",
      level: "beginner",
    },
    {
      question: "What is the difference between || and ???",
      answer: "`||` falls back when the left side is any falsy value (`0`, `\"\"`, `false`, `NaN`, `null`, `undefined`). `??` falls back only for `null` or `undefined`, so it preserves valid falsy values such as `0` or an empty string. `??` cannot be combined with `&&`/`||` without parentheses.",
      level: "beginner",
    },
    {
      question: "Why is 0.1 + 0.2 !== 0.3 in JavaScript?",
      answer: "Numbers are IEEE 754 binary doubles. 0.1 and 0.2 have no exact binary representation, so each is stored as the nearest representable value; their sum rounds to 0.30000000000000004, which is a different double from the one nearest to 0.3. Use a tolerance (`Number.EPSILON` scaled to the magnitude), rounding, or integer arithmetic for money.",
      level: "intermediate",
    },
    {
      question: "Why is null >= 0 true but null == 0 false?",
      answer: "Relational operators convert operands to numbers, so `null` becomes 0 and `0 >= 0` is true. Loose equality uses a separate algorithm in which `null` is only equal to `undefined` (and itself), so `null == 0` is false.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "op-ex-discount",
      title: "Apply a percentage discount in cents",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `applyDiscount(priceCents, percent)` that returns the discounted price as a **whole number of cents**, rounded to the nearest cent. Clamp `percent` to the range 0–100 first (a discount above 100% gives 0, a negative discount gives the original price).",
      requirements: ["Return an integer", "Round to the nearest cent", "Clamp percent to 0–100"],
      input: "applyDiscount(1999, 10)",
      expectedOutput: "1799",
      starter: `function applyDiscount(priceCents, percent) {
  return priceCents - (priceCents * percent) / 100;
}
`,
      hints: [
        "Clamp with `Math.min(100, Math.max(0, percent))`.",
        "Compute `priceCents * (100 - p) / 100` and wrap it in `Math.round`.",
      ],
      tests: [
        { description: "10% off 1999", call: "applyDiscount(1999, 10)", expected: 1799 },
        { description: "no discount", call: "applyDiscount(1000, 0)", expected: 1000 },
        { description: "rounds to nearest cent", call: "applyDiscount(999, 33)", expected: 669 },
        { description: "clamps above 100", call: "applyDiscount(500, 150)", expected: 0, hidden: true },
        { description: "clamps below 0", call: "applyDiscount(500, -5)", expected: 500, hidden: true },
      ],
      solution: `function applyDiscount(priceCents, percent) {
  const p = Math.min(100, Math.max(0, percent));
  return Math.round((priceCents * (100 - p)) / 100);
}`,
      explanation: "Clamping protects against bad input. Multiplying before dividing keeps intermediate values as exact as possible, and `Math.round` turns the result back into an integer number of cents (999 × 0.67 = 669.33 → 669). Keeping prices in cents avoids accumulating floating-point error across a cart.",
    },
    {
      kind: "code",
      id: "op-ex-defaults",
      title: "Apply defaults without losing falsy values",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `withDefaults(options)` returning `{ retries, timeout, verbose }` where missing (`null`/`undefined`) values default to `3`, `1000` and `false`. Valid falsy values such as `retries: 0` must be kept, and `withDefaults()` with no argument must return all defaults.",
      requirements: ["Keep 0, false and other valid falsy values", "Default only null/undefined", "Handle a missing options object"],
      input: "withDefaults({ retries: 0 })",
      expectedOutput: "{ retries: 0, timeout: 1000, verbose: false }",
      starter: `function withDefaults(options) {
  return {
    retries: options.retries || 3,
    timeout: options.timeout || 1000,
    verbose: options.verbose || false,
  };
}
`,
      hints: [
        "Which operator falls back only on `null` and `undefined`?",
        "Use optional chaining (`options?.retries`) so a missing `options` does not throw.",
      ],
      tests: [
        { description: "keeps retries: 0", call: "withDefaults({ retries: 0 })", expected: { retries: 0, timeout: 1000, verbose: false } },
        { description: "uses provided values", call: "withDefaults({ retries: 5, timeout: 200, verbose: true })", expected: { retries: 5, timeout: 200, verbose: true } },
        { description: "no argument gives defaults", call: "withDefaults()", expected: { retries: 3, timeout: 1000, verbose: false } },
        { description: "null values are defaulted", call: "withDefaults({ retries: null, timeout: 0 })", expected: { retries: 3, timeout: 0, verbose: false }, hidden: true },
      ],
      solution: `function withDefaults(options) {
  return {
    retries: options?.retries ?? 3,
    timeout: options?.timeout ?? 1000,
    verbose: options?.verbose ?? false,
  };
}`,
      explanation: "`?.` returns `undefined` instead of throwing when `options` is missing, and `??` only substitutes the default for `null`/`undefined`. The starter's `||` replaced `retries: 0` with 3, a classic production bug (e.g. disabling retries silently re-enables them).",
    },
    {
      kind: "code",
      id: "op-ex-wrap-index",
      title: "Wrap an index around a carousel",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `wrapIndex(index, length)` that maps any integer `index` (including negative ones) into the range `0 … length - 1`, the way a carousel wraps from the first slide back to the last. For example `wrapIndex(-1, 5)` is `4` and `wrapIndex(7, 5)` is `2`.",
      requirements: ["Work for negative indexes", "Work for indexes larger than length", "Return an integer in 0 … length - 1"],
      input: "wrapIndex(-1, 5)",
      expectedOutput: "4",
      starter: `function wrapIndex(index, length) {
  return index % length;
}
`,
      hints: [
        "`%` keeps the sign of the left operand, so `-1 % 5` is `-1`.",
        "Add `length` to the remainder and take `% length` again.",
      ],
      tests: [
        { description: "-1 wraps to last", call: "wrapIndex(-1, 5)", expected: 4 },
        { description: "7 wraps to 2", call: "wrapIndex(7, 5)", expected: 2 },
        { description: "in-range index is unchanged", call: "wrapIndex(3, 5)", expected: 3 },
        { description: "large negative index", call: "wrapIndex(-11, 5)", expected: 4, hidden: true },
        { description: "exact multiple gives 0", call: "wrapIndex(-10, 5)", expected: 0, hidden: true },
      ],
      solution: `function wrapIndex(index, length) {
  return ((index % length) + length) % length;
}`,
      explanation: "`index % length` lies in `-(length - 1) … length - 1`. Adding `length` makes it non-negative, and the second `% length` brings values that are now ≥ length back into range. This 'true modulo' idiom appears in carousels, circular buffers and calendar arithmetic. (Note that `-10 % 5` is `-0`, and `(-0 + 5) % 5` is `0`.)",
    },
  ],

  quiz: [
    {
      id: "op-q-remainder",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is `-7 % 3`?",
      options: ["2", "-1", "1", "-2"],
      answer: 1,
      optionNotes: ["That would be mathematical modulo; `%` is a remainder that keeps the dividend's sign.", null, "The sign follows the dividend (-7).", "-7 = 3 × (-2) + (-1)."],
      explanation: "JavaScript's `%` truncates toward zero: -7 / 3 truncates to -2, and -7 - (3 × -2) = -1.",
    },
    {
      id: "op-q-or-and",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `console.log(0 || null || "x" || "y", 1 && "a" && 0 && "b");` },
      options: ["x 0", "true false", "y b", "x b"],
      answer: 0,
      optionNotes: [null, "`||` and `&&` return operands, not booleans.", "`||` stops at the first truthy operand; `&&` stops at the first falsy one.", "`&&` stops at the falsy 0."],
      explanation: "`||` returns the first truthy operand (`\"x\"`). `&&` returns the first falsy operand (`0`).",
    },
    {
      id: "op-q-nullish",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "A user may set `fontSize` to `0` to hide text. Which expression gives 16 only when `fontSize` is not set?",
      options: ["`fontSize || 16`", "`fontSize ?? 16`", "`fontSize && 16`", "`!fontSize ? 16 : fontSize`"],
      answer: 1,
      optionNotes: ["`||` would replace 0 with 16.", null, "`&&` returns 16 when fontSize is set, and fontSize otherwise.", "Same problem as `||`: 0 is falsy."],
      explanation: "`??` falls back only for `null`/`undefined`, so a deliberate 0 is kept.",
    },
    {
      id: "op-q-postfix",
      format: "text",
      category: "output",
      difficulty: "medium",
      prompt: "After `let x = 3; const y = x++ + ++x;` what is the value of `y`?",
      accepted: ["8"],
      explanation: "`x++` returns 3 and sets x to 4; `++x` sets x to 5 and returns 5. 3 + 5 = 8.",
    },
    {
      id: "op-q-string-compare",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`\"10\" < \"9\"` evaluates to `true`.",
      answer: true,
      explanation: "Both operands are strings, so they are compared code unit by code unit: \"1\" (49) is less than \"9\" (57). Convert to numbers for numeric comparison.",
    },
    {
      id: "op-q-optional-chaining",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Given `const order = { customer: null };`, which expressions evaluate **without throwing**? (Select all that apply)",
      options: ["`order.customer?.name`", "`order.customer.name`", "`order.customer?.address.city`", "`order.items?.length`", "`order.notify?.()`"],
      answers: [0, 2, 3, 4],
      optionNotes: [null, "Reading `.name` of `null` throws a TypeError.", "Optional chaining short-circuits the entire rest of the chain, so `.city` is never read.", null, null],
      explanation: "`?.` stops evaluation of the whole chain when the value before it is nullish, returning `undefined`. Only the plain `order.customer.name` throws.",
    },
  ],

  recap: [
    "Arithmetic uses 64-bit floats: `/` never truncates, `%` is a sign-preserving remainder, `0.1 + 0.2 !== 0.3`.",
    "Prefix `++x` returns the new value, postfix `x++` the old one.",
    "Compound (`+=`) and logical assignment (`||=`, `&&=`, `??=`) update in place; logical assignment only writes when needed.",
    "Strings compare by code unit (`\"10\" < \"9\"`); mixed types compare as numbers; any comparison with NaN is false.",
    "`&&`/`||` short-circuit and return operands; `??` falls back only on null/undefined; `?.` short-circuits a property chain.",
    "Ternaries are expressions; keep them shallow and use parentheses when mixing operator families.",
  ],

  flashcards: [
    { id: "op-fc-or-nullish", kind: "concept", front: "`a || b` vs `a ?? b`?", back: "`||` falls back on any falsy `a`; `??` only when `a` is `null` or `undefined`." },
    { id: "op-fc-short", kind: "definition", front: "What is short-circuit evaluation?", back: "Skipping the right operand of `&&`, `||`, `??` or `?.` when the left operand already determines the result." },
    { id: "op-fc-remainder", kind: "mistake", front: "Why is `-1 % 5` not 4?", back: "`%` is a remainder that takes the dividend's sign. Use `((n % m) + m) % m` for true modulo." },
    { id: "op-fc-logical-assign", kind: "syntax", front: "What does `cache[key] ??= build()` do?", back: "Calls `build()` and assigns only if `cache[key]` is `null`/`undefined`." },
    { id: "op-fc-float", kind: "interview", front: "Why is `0.1 + 0.2` not exactly 0.3?", back: "IEEE 754 binary doubles cannot represent 0.1 or 0.2 exactly; the rounded sum differs from the double nearest 0.3." },
  ],

  references: [
    { label: "MDN: Expressions and operators", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Expressions_and_operators" },
    { label: "MDN: Operator precedence", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Operator_precedence" },
    { label: "MDN: Nullish coalescing operator (??)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Nullish_coalescing" },
    { label: "MDN: Optional chaining (?.)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining" },
    { label: "MDN: Logical OR assignment (||=)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Logical_OR_assignment" },
  ],
};

export default operators;
