import type { Lesson } from "@/types/content";

const floatingPointAndBigInt: Lesson = {
  slug: "floating-point-and-bigint",
  title: "Floating-Point Precision (IEEE-754) and BigInt",
  level: "advanced",
  minutes: 40,
  summary: "Understand how IEEE-754 doubles store numbers, why 0.1 + 0.2 !== 0.3, where integers stop being exact, how to handle money safely, and when to use BigInt.",
  objectives: [
    "Describe the IEEE-754 binary64 layout: sign, exponent and fraction",
    "Explain why decimal fractions like 0.1 cannot be stored exactly and compare floats with a tolerance",
    "Explain Number.MAX_SAFE_INTEGER and detect precision loss on large integers",
    "Handle money with integer minor units and format it with Intl.NumberFormat",
    "Use BigInt for arbitrary-precision integers and know its restrictions",
  ],
  keyConcepts: ["IEEE-754 binary64", "Sign / exponent / fraction", "Rounding error", "Number.EPSILON", "Relative tolerance", "MAX_SAFE_INTEGER", "Integer minor units", "BigInt", "Mixing types TypeError", "JSON and BigInt"],

  what: `Every JavaScript \`number\` is an **IEEE-754 double-precision (binary64)** floating-point value. Like scientific notation in base 2, it stores a **sign**, an **exponent** and a **fraction** (also called the mantissa or significand). This gives an enormous range (about ±1.8 × 10^308) but only about **15–17 significant decimal digits** of precision.

Because the format is binary, most decimal fractions (0.1, 0.2, 0.3…) cannot be represented exactly, just as 1/3 cannot be written exactly in decimal. Results are rounded to the nearest representable double, which is why \`0.1 + 0.2\` is \`0.30000000000000004\`.

**BigInt** (ES2020) is a separate primitive type for **integers of arbitrary size**, written with an \`n\` suffix (\`123n\`). It is exact for any integer, but cannot represent fractions and does not mix implicitly with \`number\`.`,

  why: `Floating-point behaviour causes real production incidents:

- Shopping carts showing \`$59.980000000000004\`, invoices that are off by a cent, or totals that fail \`===\` checks in tests.
- Database IDs and Twitter/X-style 64-bit snowflake IDs above 2^53 silently changing when parsed from JSON (\`9007199254740993\` becomes \`9007199254740992\`), so the wrong record is fetched.
- Loops like \`for (let x = 0; x !== 1; x += 0.1)\` that never terminate.

Knowing the representation lets you choose the right tool: tolerances for scientific values, integer cents (or a decimal library) for money, strings or BigInt for large IDs, and BigInt for cryptography, hashing or exact large-integer arithmetic.`,

  how: `A binary64 value is 64 bits:

| Bits | Field | Meaning |
|---|---|---|
| 1 | sign | 0 = positive, 1 = negative |
| 11 | exponent | stored with a bias of 1023; all-zeros = subnormal/zero, all-ones = Infinity/NaN |
| 52 | fraction | the digits after the implicit leading \`1.\` |

The value of a normal number is **(-1)^sign × 1.fraction × 2^(exponent − 1023)**. That gives 53 bits of precision (52 stored + 1 implicit).

To store \`0.1\`, the engine needs its binary expansion, \`0.000110011001100…\` repeating forever. It keeps 53 significant bits and rounds, so the stored value is \`0.1000000000000000055511151231257827…\`. \`0.2\` is similarly rounded. Adding them gives a double that is slightly *above* the double nearest to 0.3, so the result prints as \`0.30000000000000004\`.

Integers are exact as long as they fit in 53 bits: up to **2^53 − 1 = 9,007,199,254,740,991** (\`Number.MAX_SAFE_INTEGER\`). Beyond that, the gap between consecutive doubles is 2, then 4, and so on, so odd integers start disappearing.

**BigInt** values are stored as a sign plus an arbitrary-length array of machine-word "digits". Arithmetic is done in software with schoolbook or faster algorithms, so it is exact but slower than \`number\` arithmetic, and memory grows with the size of the value.`,

  subtopics: [
    {
      title: "Why 0.1 + 0.2 !== 0.3",
      body: `In base 10 you can write 1/10 exactly, but in base 2 it is a repeating fraction, just as 1/3 = 0.333… repeats in base 10. The engine stores the nearest double to 0.1, which is very slightly larger than 0.1. The same happens for 0.2. The exact sum of the two stored values falls between two doubles and is rounded to the nearest one, \`0.3000000000000000444…\`, while the literal \`0.3\` is stored as \`0.2999999999999999888…\`. They are different doubles, so \`===\` is \`false\`.

JavaScript prints the **shortest decimal string that round-trips** to the same double. For \`0.1\` that is \`"0.1"\`, which hides the error; for the sum it is \`"0.30000000000000004"\`. Use \`toFixed(20)\` or \`toPrecision(20)\` to see more of the stored value.

This is not a JavaScript bug: Python, Java, C# \`double\`, Go \`float64\` and every other language using IEEE-754 doubles give the same result.`,
    },
    {
      title: "Comparing floats: Number.EPSILON and relative tolerance",
      body: `\`Number.EPSILON\` (2^-52 ≈ 2.22e-16) is the gap between 1 and the next larger double. It is the right scale for numbers **near 1**. For numbers of any magnitude, use a **relative tolerance**:

\`\`\`js
const nearlyEqual = (a, b, eps = Number.EPSILON * 4) =>
  Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
\`\`\`

The \`Math.max(1, …)\` keeps an absolute tolerance near zero. Choose the tolerance from your domain: physics simulations or geometry often use \`1e-9\`; financial values should not be compared with tolerances at all because they should not be floats.

Also avoid floating-point loop counters (\`x += 0.1\` until \`x === 1\`); loop over integers and derive the fraction (\`i / 10\`).`,
    },
    {
      title: "Safe integers and large IDs",
      body: `\`Number.MAX_SAFE_INTEGER\` (2^53 − 1) is the largest integer \`n\` such that \`n\` and \`n + 1\` are both exactly representable. Above it, \`2 ** 53 + 1 === 2 ** 53\` is \`true\`. Use \`Number.isSafeInteger(n)\` to check.

This matters for IDs. 64-bit IDs from databases (PostgreSQL \`bigint\`), Snowflake-style IDs, and Discord or X (Twitter) IDs exceed 2^53. \`JSON.parse\` turns them into doubles and **silently rounds** them. The safe patterns are:

- Have the API send large IDs as **strings** (this is why many APIs include both \`id\` and \`id_str\`).
- Parse them as BigInt where arithmetic is needed (\`BigInt(idString)\`).
- In Node.js database drivers, configure \`bigint\` columns to arrive as strings or BigInt (node-postgres returns \`int8\` as a string by default for exactly this reason).

V8 (Chrome 114+, Node.js 21+) also implements the *JSON.parse source text access* proposal: a reviver receives a third \`context\` argument whose \`source\` property holds the raw text of a primitive, which lets you convert large numeric literals to BigInt without loss. Check engine support before relying on it.`,
    },
    {
      title: "Money: integer minor units and formatting",
      body: `Never represent money as a floating-point number of major units. Instead:

1. **Store and compute in integer minor units** (cents, pence, yen have none, some currencies have 3 decimals). \`1999\` cents is exact, and sums of integers stay exact up to 2^53.
2. **Convert at the edges**: parse user input like \`"19.99"\` into cents with string handling (or \`Math.round(parseFloat(x) * 100)\`), and format for display with \`Intl.NumberFormat\` using the correct currency.
3. **Round deliberately** when dividing (tax, discounts, splitting a bill), and distribute leftover cents so totals still add up.
4. For complex financial rules, use a decimal library (decimal.js, big.js, dinero.js) or the database's \`NUMERIC\` type.

Beware \`toFixed\` for rounding: it rounds the **binary** value, so \`(1.005).toFixed(2)\` is \`"1.00"\` because 1.005 is stored as 1.00499999999999989…. Similarly \`Math.round(1.005 * 100)\` is \`100\`. Rounding is only reliable on values that are already integers in minor units.`,
    },
    {
      title: "BigInt: syntax, operations and restrictions",
      body: `Create BigInts with the \`n\` suffix (\`42n\`) or the \`BigInt()\` function (\`BigInt("9007199254740993")\`, \`BigInt(42)\`). \`typeof 42n\` is \`"bigint"\`.

- Operators \`+ - * ** % \` and bitwise operators work between BigInts. **Division truncates** towards zero: \`7n / 2n\` is \`3n\`, \`-7n / 2n\` is \`-3n\`. Division by \`0n\` throws a \`RangeError\`.
- **No implicit mixing**: \`1n + 1\` throws a \`TypeError\`. Convert explicitly with \`BigInt(n)\` or \`Number(big)\` (the latter may lose precision).
- Unary \`+\` is not allowed (\`+1n\` throws), and \`Math\` functions do not accept BigInt.
- Comparisons work across types: \`1n == 1\` is \`true\`, \`1n === 1\` is \`false\`, \`2n > 1\` is \`true\`, and mixed arrays sort correctly with a comparator.
- \`BigInt(1.5)\` throws a \`RangeError\`; only integral numbers convert.
- \`JSON.stringify\` throws on BigInt (\`TypeError: Do not know how to serialize a BigInt\`). Convert to strings with a replacer, or define \`toJSON\`.
- \`BigInt.asIntN(bits, x)\` and \`BigInt.asUintN(bits, x)\` wrap values to fixed widths, useful for emulating 64-bit integer arithmetic.

Use BigInt for exact large integers: 64-bit IDs that need arithmetic, cryptography, hashing (FNV, xxHash), combinatorics and nanosecond timestamps (\`process.hrtime.bigint()\` in Node.js). Keep using \`number\` for everyday values; BigInt is slower and allocates.`,
    },
  ],

  syntax: {
    body: "Precision-aware comparisons, safe-integer checks, money handling and BigInt.",
    code: {
      language: "javascript",
      code: `// Precision
0.1 + 0.2;                         // 0.30000000000000004
Number.EPSILON;                    // 2.220446049250313e-16
Math.abs(a - b) < Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b));

// Safe integers
Number.MAX_SAFE_INTEGER;           // 9007199254740991 (2 ** 53 - 1)
Number.isSafeInteger(n);

// Money in minor units
const totalCents = 1999 + 2999;    // exact
new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(totalCents / 100);

// BigInt
const big = 2n ** 64n;             // 18446744073709551616n
BigInt("9007199254740993");        // from a string: exact
Number(big);                       // back to number: may lose precision
7n / 2n;                           // 3n (truncates)
big.toString();                    // for JSON / display`,
    },
  },

  examples: [
    {
      id: "fp-classic",
      title: "Seeing the stored values",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log(0.1 + 0.2);
console.log(0.1 + 0.2 === 0.3);
console.log((0.1).toFixed(20));
console.log((0.3).toFixed(20));
console.log((0.1 + 0.2).toFixed(20));
console.log(0.3 - 0.1);
console.log(1.1 * 3);
console.log((0.1 + 0.2).toFixed(2), Number((0.1 + 0.2).toFixed(2)) === 0.3);`,
      expectedOutput: `0.30000000000000004
false
0.10000000000000000555
0.29999999999999998890
0.30000000000000004441
0.19999999999999998
3.3000000000000003
0.30 true`,
      explanation: "Printing more digits with `toFixed(20)` exposes the values that are actually stored: 0.1 is slightly above 0.1, 0.3 is slightly below 0.3, and their sum lands on a different double than the literal `0.3`. Rounding the *display* with `toFixed(2)` hides the error, which is fine for presentation but not for comparisons in business logic.",
    },
    {
      id: "fp-bits",
      title: "Inspecting the IEEE-754 bits with DataView",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function inspect(x) {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  const bits = view.getBigUint64(0);
  const sign = Number(bits >> 63n);
  const exponent = Number((bits >> 52n) & 0x7ffn);
  const fraction = bits & ((1n << 52n) - 1n);
  return {
    hex: bits.toString(16).padStart(16, "0"),
    sign,
    exponent: exponent - 1023, // remove the bias
    fraction: fraction.toString(16).padStart(13, "0"),
  };
}

console.log(1, inspect(1));
console.log(-2.5, inspect(-2.5));
console.log(0.1, inspect(0.1));`,
      expectedOutput: `1 { hex: '3ff0000000000000', sign: 0, exponent: 0, fraction: '0000000000000' }
-2.5 { hex: 'c004000000000000', sign: 1, exponent: 1, fraction: '4000000000000' }
0.1 { hex: '3fb999999999999a', sign: 0, exponent: -4, fraction: '999999999999a' }`,
      explanation: "A `DataView` lets you write a double and read back its raw 64 bits (as a BigInt). `1` is `1.0 × 2^0`, so the fraction is all zeros. `-2.5` is `-1.25 × 2^1`: sign bit 1, exponent 1, fraction `.01` in binary (hex 4…). For `0.1` (`1.6 × 2^-4`) the fraction is the repeating pattern `1001` (hex 9) cut off after 52 bits and rounded up to `a` at the end: that final rounding is the representation error.",
    },
    {
      id: "fp-safe-int",
      title: "Where integers stop being exact",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const max = Number.MAX_SAFE_INTEGER;
console.log(max, Number.isSafeInteger(max), Number.isSafeInteger(max + 1));
console.log(max + 1 === max + 2); // two different integers, same double

const json = '{"id": 9007199254740993, "id_str": "9007199254740993"}';
const parsed = JSON.parse(json);
console.log(parsed.id);              // silently rounded
console.log(BigInt(parsed.id_str));  // exact

console.log(2 ** 64, 2n ** 64n);
console.log(BigInt(Number.MAX_SAFE_INTEGER) + 2n);`,
      expectedOutput: `9007199254740991 true false
true
9007199254740992
9007199254740993n
18446744073709552000 18446744073709551616n
9007199254740993n`,
      explanation: "Above 2^53 the spacing between doubles is 2, so `max + 1` and `max + 2` round to the same value. `JSON.parse` turns the large numeric ID into the nearest double, a different ID, with no error. Sending the ID as a string and converting with `BigInt` preserves it. Note how `2 ** 64` prints with trailing zeros: the double is close to, but not exactly, the true value.",
    },
    {
      id: "fp-bigint-rules",
      title: "BigInt operations and restrictions",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `console.log(typeof 10n, 7n / 2n, -7n / 2n, 7n % 2n, 2n ** 100n);
console.log(1n == 1, 1n === 1, 2n > 1, [3n, 1, 2n].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));

const attempts = [
  () => 1n + 1,
  () => Math.max(1n, 2n),
  () => BigInt(1.5),
  () => 1n / 0n,
  () => JSON.stringify({ id: 1n }),
];
for (const attempt of attempts) {
  try {
    attempt();
  } catch (error) {
    console.log(error.name);
  }
}

// Explicit conversions and a JSON replacer
console.log(1n + BigInt(1), Number(10n) + 1);
console.log(JSON.stringify({ id: 12345678901234567890n }, (k, v) => (typeof v === "bigint" ? v.toString() : v)));
console.log(BigInt.asUintN(64, -1n), BigInt.asIntN(8, 255n));`,
      expectedOutput: `bigint 3n -3n 1n 1267650600228229401496703205376n
true false true [ 1, 2n, 3n ]
TypeError
TypeError
RangeError
RangeError
TypeError
2n 11
{"id":"12345678901234567890"}
18446744073709551615n -1n`,
      explanation: "BigInt division truncates towards zero and the results stay exact at any size. Loose equality and relational comparison work across `number` and `bigint`, so mixed values can be sorted with a comparator (not with `a - b`, which would mix types). Mixing in arithmetic, passing BigInts to `Math`, converting non-integers, dividing by zero and serialising to JSON all throw. `asUintN`/`asIntN` wrap values to fixed bit widths like C integer types.",
    },
    {
      id: "fp-money",
      title: "Real-world: a cart total in integer cents",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Floats: the classic bug
const floatTotal = [19.99, 39.99].reduce((sum, p) => sum + p, 0);
console.log(floatTotal);

// Convert input strings to integer cents without floating-point parsing
function toCents(amount) {
  const match = /^(\\d+)(?:\\.(\\d{1,2}))?$/.exec(amount);
  if (!match) throw new Error("Invalid amount: " + amount);
  return Number(match[1]) * 100 + Number((match[2] ?? "0").padEnd(2, "0"));
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const items = [{ price: "19.99", qty: 3 }, { price: "0.1", qty: 2 }, { price: "5", qty: 1 }];

const subtotal = items.reduce((sum, item) => sum + toCents(item.price) * item.qty, 0);
const tax = Math.round(subtotal * 0.0825); // round once, on an integer base
console.log(subtotal, tax, usd.format((subtotal + tax) / 100));

// Split a bill so the parts always add up to the total
function split(cents, ways) {
  const base = Math.floor(cents / ways);
  const remainder = cents % ways;
  return Array.from({ length: ways }, (_, i) => base + (i < remainder ? 1 : 0));
}
const parts = split(1000, 3);
console.log(parts, parts.reduce((a, b) => a + b, 0));
console.log((1.005).toFixed(2), Math.round(1.005 * 100)); // why not to round floats`,
      expectedOutput: `59.980000000000004
6517 538 $70.55
[ 334, 333, 333 ] 1000
1.00 100`,
      explanation: "Summing float prices produces the familiar trailing noise. Parsing decimal strings directly into integer cents avoids ever creating an inexact value; all further arithmetic is exact integer arithmetic. Tax is rounded exactly once. Splitting distributes the leftover cents so the parts add up to the total. The last line shows why rounding with `toFixed` or `Math.round(x * 100)` on float input is unreliable: 1.005 is stored as 1.00499999….",
    },
  ],

  internals: `### Special encodings

- **Exponent all zeros**: zero (\`+0\`/\`-0\` depending on the sign) and *subnormal* numbers, which trade precision for range near zero. \`Number.MIN_VALUE\` (≈ 5e-324) is the smallest subnormal.
- **Exponent all ones**: fraction zero means \`±Infinity\`; non-zero fraction means \`NaN\`. There are many NaN bit patterns, but JavaScript exposes them as a single NaN value.
- \`Number.MAX_VALUE\` (≈ 1.7976931348623157e308) has the largest finite exponent and an all-ones fraction.

### Rounding

IEEE-754 arithmetic is *correctly rounded*: each \`+ - * /\` and \`Math.sqrt\` produce the exact mathematical result rounded to the nearest double (ties to even). Errors come from representing inputs and from accumulating rounding across many operations, not from sloppy hardware. Summing many values can accumulate error; algorithms like Kahan summation reduce it, and the newer \`Math.sumPrecise()\` (standardised in 2025, not yet available in every engine) returns the correctly rounded sum of an iterable.

### Number to string

\`Number.prototype.toString\` uses a shortest-round-trip algorithm (V8 implements Grisu3 with a Bignum fallback, and newer engines use Ryu-style algorithms). That is why \`String(0.1)\` is \`"0.1"\`: it is the shortest decimal that parses back to the same double, not the exact stored value.

### BigInt in V8

A BigInt is a heap object with a sign bit and a length-prefixed array of 64-bit digits. Addition is linear in the number of digits; multiplication switches from schoolbook to Karatsuba and FFT-based algorithms for very large values. Every operation allocates a new BigInt (they are immutable primitives), so tight loops on BigInt are much slower than on Smis or doubles.`,

  mistakes: [
    {
      title: "Comparing floating-point results with ===",
      explanation: "Results of fractional arithmetic are rarely exactly equal to a decimal literal. Compare with a tolerance, or restructure the computation around integers.",
      wrong: { language: "javascript", code: `if (0.1 * 3 === 0.3) applyDiscount(); // never runs` },
      right: { language: "javascript", code: `const nearlyEqual = (a, b) =>\n  Math.abs(a - b) <= Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b));\nif (nearlyEqual(0.1 * 3, 0.3)) applyDiscount();` },
    },
    {
      title: "Storing money as floating-point dollars",
      explanation: "Floats accumulate representation errors and `toFixed` rounds the binary value. Use integer minor units (or a decimal library) end to end, and format only for display.",
      wrong: { language: "javascript", code: `let total = 0;\nfor (const p of prices) total += p; // 59.980000000000004\nshow(total.toFixed(2));` },
      right: { language: "javascript", code: `const totalCents = pricesInCents.reduce((a, b) => a + b, 0);\nshow(usd.format(totalCents / 100));` },
    },
    {
      title: "Parsing large IDs as numbers",
      explanation: "64-bit IDs above 2^53 are rounded by `JSON.parse` and `Number()`, so you may silently fetch or update the wrong record. Keep IDs as strings; use BigInt only if you need arithmetic.",
      wrong: { language: "javascript", code: `const id = JSON.parse(body).id; // 1234567890123456789 -> 1234567890123456800` },
      right: { language: "javascript", code: `const id = JSON.parse(body).id_str; // "1234567890123456789"` },
    },
    {
      title: "Mixing BigInt and number in arithmetic",
      explanation: "`10n * 2` throws a TypeError. Convert explicitly, and decide which type the result should be. Converting a large BigInt to `number` may lose precision.",
      wrong: { language: "javascript", code: `const nextId = BigInt(id) + 1; // TypeError` },
      right: { language: "javascript", code: `const nextId = BigInt(id) + 1n;` },
    },
    {
      title: "Using a floating-point loop counter",
      explanation: "`for (let x = 0; x !== 1; x += 0.1)` never terminates because x skips over exactly 1. Loop over integers and compute the fraction.",
      wrong: { language: "javascript", code: `for (let x = 0; x !== 1; x += 0.1) draw(x); // infinite loop` },
      right: { language: "javascript", code: `for (let i = 0; i <= 10; i++) draw(i / 10);` },
    },
  ],

  bestPractices: [
    "Treat every non-integer `number` as approximate: compare with a relative tolerance, never with `===`.",
    "Represent money as integers in minor units (or use a decimal library / database `NUMERIC`), and format with `Intl.NumberFormat` only for display.",
    "Round once, at well-defined points (e.g. per line item or on the final total, according to business rules), and distribute remainders explicitly.",
    "Keep 64-bit IDs as strings in JSON and JavaScript; check numeric IDs with `Number.isSafeInteger`.",
    "Use BigInt for exact large-integer arithmetic (IDs, hashing, cryptography, nanosecond timers), not as a general replacement for `number`.",
    "Provide a JSON replacer or `toJSON` when serialising objects that may contain BigInt values.",
  ],

  interview: [
    {
      question: "Why is `0.1 + 0.2 !== 0.3` in JavaScript?",
      answer: "Numbers are IEEE-754 binary64 doubles. 0.1 and 0.2 have infinite binary expansions, so each is stored as the nearest representable double (slightly above the true value). Their sum is rounded again and lands on the double `0.30000000000000004`, which is a different double from the one nearest to 0.3. Every language using IEEE-754 doubles behaves this way. Compare with a tolerance or use integers/decimal arithmetic for exact values.",
      level: "beginner",
    },
    {
      question: "What is `Number.MAX_SAFE_INTEGER` and why does it exist?",
      answer: "It is 2^53 − 1. A double has 53 bits of precision (52 stored fraction bits plus an implicit leading 1), so every integer up to 2^53 is exactly representable, and `MAX_SAFE_INTEGER` is the largest n for which n and n + 1 are both exact. Above it, consecutive integers collapse onto the same double, so arithmetic and equality checks on large IDs become wrong.",
      level: "intermediate",
    },
    {
      question: "How would you handle currency calculations in JavaScript?",
      answer: "Avoid floating-point major units. Store and compute in integer minor units (cents), parse decimal input strings directly into cents, round deliberately only where business rules require (tax, discounts, splits) and distribute remainders, then format with `Intl.NumberFormat` and the correct currency code. For complex rules or arbitrary precision, use a decimal library or the database's NUMERIC type. For amounts beyond 2^53 minor units, use BigInt.",
      level: "intermediate",
    },
    {
      question: "What are BigInt's limitations compared to number?",
      answer: "BigInt only represents integers (division truncates), cannot be mixed with numbers in arithmetic without explicit conversion (TypeError), does not support unary `+` or `Math` functions, throws when serialised with `JSON.stringify`, and is slower because operations are done in software and allocate. Conversion back to number may lose precision. It is ideal for exact large integers, not for general-purpose math.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "fp-ex-nearly-equal",
      title: "Compare floats with a relative tolerance",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `nearlyEqual(a, b, epsilon = 1e-9)` that returns `true` when `|a - b| <= epsilon * max(1, |a|, |b|)`. It must return `false` if either value is NaN, and `true` when `a === b` (which also covers equal infinities).",
      requirements: ["Use a relative tolerance scaled by the magnitudes", "Return true for exactly equal values including Infinity", "Return false for NaN"],
      input: "nearlyEqual(0.1 + 0.2, 0.3)",
      expectedOutput: "true",
      starter: `function nearlyEqual(a, b, epsilon = 1e-9) {
  return a === b;
}
`,
      hints: ["Handle `a === b` first: it covers identical values and equal infinities.", "`Infinity - Infinity` is NaN, so infinities must be handled before subtracting.", "Then return `Math.abs(a - b) <= epsilon * Math.max(1, Math.abs(a), Math.abs(b))`; any NaN makes the comparison false."],
      tests: [
        { description: "0.1 + 0.2 is nearly 0.3", call: "nearlyEqual(0.1 + 0.2, 0.3)", expected: true },
        { description: "clearly different values", call: "nearlyEqual(1, 1.001)", expected: false },
        { description: "large values use relative tolerance", call: "nearlyEqual(1e15 + 0.1, 1e15)", expected: true },
        { description: "NaN is never equal", call: "nearlyEqual(NaN, NaN)", expected: false, hidden: true },
        { description: "equal infinities", call: "nearlyEqual(Infinity, Infinity)", expected: true, hidden: true },
        { description: "small absolute difference near zero", call: "nearlyEqual(1e-12, 0)", expected: true, hidden: true },
      ],
      solution: `function nearlyEqual(a, b, epsilon = 1e-9) {
  if (a === b) return true;
  return Math.abs(a - b) <= epsilon * Math.max(1, Math.abs(a), Math.abs(b));
}`,
      explanation: "Exact equality short-circuits identical values and matching infinities (whose difference would be NaN). For everything else the allowed difference scales with the larger magnitude, so the same epsilon works for 1e-3 and 1e15, while `Math.max(1, …)` acts as an absolute tolerance near zero. Any NaN makes `<=` false, so NaN is never nearly equal to anything.",
    },
    {
      kind: "code",
      id: "fp-ex-cents",
      title: "Sum prices exactly",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `sumPrices(prices)` where `prices` is an array of decimal **strings** such as `\"19.99\"`, `\"0.1\"`, `\"5\"`. Convert each to integer cents **without** floating-point arithmetic on fractions, sum them, and return the total formatted as a string with exactly two decimals (e.g. `\"25.09\"`). Throw an `Error` for invalid strings (more than 2 decimals, signs, letters, empty).",
      requirements: ["Parse decimals into integer cents with string operations", "Sum integers only", "Format as \"<units>.<2 digits>\"", "Throw on invalid input"],
      input: `sumPrices(["19.99", "0.1", "5"])`,
      expectedOutput: `"25.09"`,
      starter: `function sumPrices(prices) {
  return prices.reduce((sum, p) => sum + parseFloat(p), 0).toFixed(2);
}
`,
      hints: [
        "Validate with `/^(\\d+)(?:\\.(\\d{1,2}))?$/` and capture the integer and fraction parts.",
        "Cents = `Number(whole) * 100 + Number(fraction.padEnd(2, \"0\"))`.",
        "Format: `Math.floor(total / 100)` + `\".\"` + `String(total % 100).padStart(2, \"0\")`.",
      ],
      tests: [
        { description: "mixed decimals", call: `sumPrices(["19.99", "0.1", "5"])`, expected: "25.09" },
        { description: "classic float trap", call: `sumPrices(["0.1", "0.2"])`, expected: "0.30" },
        { description: "empty list", call: `sumPrices([])`, expected: "0.00" },
        { description: "throws on three decimals", call: `(() => { try { sumPrices(["1.005"]); return "no error"; } catch (e) { return e instanceof Error; } })()`, expected: true },
        { description: "many small amounts stay exact", call: `sumPrices(Array(1000).fill("0.01"))`, expected: "10.00", hidden: true },
        { description: "throws on letters", call: `(() => { try { sumPrices(["12abc"]); return "no error"; } catch (e) { return e instanceof Error; } })()`, expected: true, hidden: true },
      ],
      solution: `function toCents(price) {
  const match = /^(\\d+)(?:\\.(\\d{1,2}))?$/.exec(price);
  if (!match) throw new Error("Invalid price: " + price);
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

function sumPrices(prices) {
  const total = prices.reduce((sum, p) => sum + toCents(p), 0);
  return Math.floor(total / 100) + "." + String(total % 100).padStart(2, "0");
}`,
      explanation: "Splitting the string at the decimal point means no inexact double is ever created: `\"0.1\"` becomes `10` cents directly. Integer sums are exact, so adding 0.01 a thousand times gives exactly 1000 cents. Formatting divides into whole units and a zero-padded remainder. The starter would accept invalid strings like `\"12abc\"` because `parseFloat` reads a prefix.",
    },
    {
      kind: "code",
      id: "fp-ex-bigint",
      title: "Exact factorials and binomials with BigInt",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `factorial(n)` returning `n!` as a **BigInt**, and `choose(n, k)` returning the binomial coefficient C(n, k) as a BigInt (0n when k > n). Tests compare `.toString()` results because BigInts cannot be JSON-compared. `factorial(25)` must be exact (`15511210043330985984000000`), which plain numbers cannot represent.",
      requirements: ["Use BigInt literals and arithmetic", "Never mix number and bigint in an operation", "Compute choose efficiently with the multiplicative formula"],
      input: "factorial(25).toString()",
      expectedOutput: `"15511210043330985984000000"`,
      starter: `function factorial(n) {
  let result = 1;
  for (let i = 2; i <= n; i++) result *= i;
  return result;
}

function choose(n, k) {
  return factorial(n) / (factorial(k) * factorial(n - k));
}
`,
      hints: [
        "Start from `1n` and multiply by `BigInt(i)` in the loop.",
        "For choose, use `result = result * BigInt(n - i) / BigInt(i + 1)` for i from 0 to k - 1: each intermediate result is an integer.",
        "Use `Math.min(k, n - k)` iterations to keep it fast.",
      ],
      tests: [
        { description: "5! = 120", call: "factorial(5).toString()", expected: "120" },
        { description: "25! is exact", call: "factorial(25).toString()", expected: "15511210043330985984000000" },
        { description: "returns a bigint", call: "typeof factorial(3)", expected: "bigint" },
        { description: "C(5, 2) = 10", call: "choose(5, 2).toString()", expected: "10" },
        { description: "C(100, 50)", call: "choose(100, 50).toString()", expected: "100891344545564193334812497256", hidden: true },
        { description: "k > n gives 0n", call: "choose(3, 5).toString()", expected: "0", hidden: true },
      ],
      solution: `function factorial(n) {
  let result = 1n;
  for (let i = 2n; i <= BigInt(n); i++) result *= i;
  return result;
}

function choose(n, k) {
  if (k < 0 || k > n) return 0n;
  k = Math.min(k, n - k);
  let result = 1n;
  for (let i = 0; i < k; i++) {
    result = (result * BigInt(n - i)) / BigInt(i + 1);
  }
  return result;
}`,
      explanation: "Starting from `1n` keeps every intermediate value a BigInt, so results are exact at any size (25! needs 84 bits). In the multiplicative binomial formula, after step `i` the result equals C(n, i + 1), which is always an integer, so BigInt's truncating division never loses information. The starter's float version is off for 25! and returns a `number`.",
    },
  ],

  quiz: [
    {
      id: "fp-q-sum",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `console.log(0.1 + 0.2 === 0.3, 0.5 + 0.25 === 0.75)` print?",
      options: ["true true", "false false", "false true", "true false"],
      answer: 2,
      explanation: "0.1, 0.2 and 0.3 cannot be stored exactly in binary, so the sum differs from the literal. 0.5, 0.25 and 0.75 are sums of powers of two (1/2, 1/4, 3/4), which are exact, so the second comparison is true.",
    },
    {
      id: "fp-q-safe",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why is `Number.MAX_SAFE_INTEGER` equal to 2^53 − 1?",
      options: [
        "Because numbers are stored in 53-bit integers",
        "Because a double has 53 bits of significand precision (52 stored + 1 implicit)",
        "Because the exponent field has 53 values",
        "It is an arbitrary limit chosen by TC39",
      ],
      answer: 1,
      explanation: "Doubles have a 52-bit fraction plus an implicit leading 1, giving 53 significant bits. All integers up to 2^53 are exact; beyond that, the gap between representable values exceeds 1.",
    },
    {
      id: "fp-q-bigint-mix",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "This line throws. Why?",
      code: { language: "javascript", code: `const next = BigInt(lastId) + 1;` },
      options: [
        "BigInt() cannot take a string",
        "BigInt and number cannot be mixed in arithmetic; use `1n`",
        "BigInts are immutable",
        "The result exceeds MAX_SAFE_INTEGER",
      ],
      answer: 1,
      explanation: "Implicit conversion between bigint and number is disallowed to avoid silent precision loss, so `+` throws a TypeError. Write `BigInt(lastId) + 1n`.",
    },
    {
      id: "fp-q-bigint-ops",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which expressions are valid and do **not** throw? (Select all that apply)",
      options: ["`7n / 2n`", "`2n > 1`", "`JSON.stringify({ n: 1n })`", "`Math.sqrt(16n)`", "`1n == 1`"],
      answers: [0, 1, 4],
      explanation: "BigInt division (truncating to `3n`), relational comparison with numbers and loose equality all work. `JSON.stringify` throws on BigInt values, and `Math` functions do not accept BigInt.",
    },
    {
      id: "fp-q-tofixed",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`(1.005).toFixed(2)` returns `\"1.01\"`.",
      answer: false,
      explanation: "1.005 is stored as 1.00499999999999989…, so rounding to two decimals gives `\"1.00\"`. `toFixed` rounds the binary value, which is why money should be kept in integer minor units.",
    },
    {
      id: "fp-q-money",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An e-commerce backend stores prices as floats in dollars and reports totals like 59.980000000000004. What is the most robust fix?",
      options: [
        "Call `toFixed(2)` on every intermediate result",
        "Store and calculate prices as integer cents, format only for display",
        "Use `Math.round` after every addition",
        "Switch all prices to BigInt dollars",
      ],
      answer: 1,
      optionNotes: ["`toFixed` returns strings and rounds binary values (1.005 → \"1.00\").", null, "Repeated rounding of float dollars still accumulates errors and loses cents.", "BigInt cannot represent cents as a fraction of dollars."],
      explanation: "Integer minor units are exact under addition and multiplication by quantities, so totals are always correct. Rounding happens only where business rules demand it, and formatting happens at the edge.",
    },
  ],

  recap: [
    "A `number` is an IEEE-754 binary64: 1 sign bit, 11 exponent bits (bias 1023), 52 fraction bits, 53 bits of precision.",
    "Most decimal fractions are stored approximately; `0.1 + 0.2` is `0.30000000000000004` in every IEEE-754 language.",
    "Compare non-integers with a relative tolerance; never loop on a floating-point counter.",
    "Integers are exact only up to `Number.MAX_SAFE_INTEGER` (2^53 − 1); keep large IDs as strings.",
    "Handle money in integer minor units and format with `Intl.NumberFormat`; `toFixed` rounds binary values.",
    "BigInt (`123n`) gives exact integers of any size, truncating division, no mixing with numbers, and no JSON support by default.",
  ],

  flashcards: [
    { id: "fp-fc-layout", kind: "definition", front: "IEEE-754 binary64 layout?", back: "1 sign bit, 11 exponent bits (bias 1023), 52 fraction bits; value = (-1)^s × 1.f × 2^(e−1023)." },
    { id: "fp-fc-epsilon", kind: "concept", front: "What is `Number.EPSILON`?", back: "2^-52 ≈ 2.22e-16: the gap between 1 and the next double. Scale it by the operands' magnitude for comparisons." },
    { id: "fp-fc-safe", kind: "interview", front: "Value of `Number.MAX_SAFE_INTEGER`?", back: "9007199254740991 (2^53 − 1)." },
    { id: "fp-fc-bigint-mix", kind: "mistake", front: "What does `1n + 1` do?", back: "Throws a TypeError: bigint and number cannot be mixed. Use `1n + 1n` or explicit conversion." },
    { id: "fp-fc-money", kind: "concept", front: "How should you store $19.99?", back: "As the integer `1999` (cents), formatted for display with `Intl.NumberFormat`." },
  ],

  references: [
    { label: "MDN: Number (encoding and precision)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number#number_encoding" },
    { label: "MDN: BigInt", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt" },
    { label: "MDN: Number.EPSILON", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/EPSILON" },
    { label: "What Every Computer Scientist Should Know About Floating-Point Arithmetic", url: "https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html" },
  ],
};

export default floatingPointAndBigInt;
