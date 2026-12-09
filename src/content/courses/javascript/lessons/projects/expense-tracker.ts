import type { Lesson } from "@/types/content";

const EXPENSES_SRC = `const EXPENSES = [
  { date: "2026-01-03", category: "food", description: "Groceries", amountCents: 1250 },
  { date: "2026-01-17", category: "transport", description: "Bus pass", amountCents: 300 },
  { date: "2026-01-28", category: "food", description: "Pizza, large", amountCents: 4599 },
  { date: "2026-02-02", category: "rent", description: "February rent", amountCents: 120000 },
  { date: "2026-02-14", category: "food", description: 'Dinner "Chez Ana"', amountCents: 2380 },
  { date: "2026-02-20", category: "fun", description: "=Concert tickets", amountCents: 4000 },
];`;

const expenseTracker: Lesson = {
  slug: "project-expense-tracker",
  title: "Project: Expense Tracker with Integer Money, Budgets and CSV Export",
  level: "intermediate",
  minutes: 70,
  summary: "Build an expense tracker that stores money as integer cents, groups spending by month and category, raises budget alerts and exports safe CSV.",
  objectives: [
    "Explain why floating-point numbers must not represent money and use integer cents instead",
    "Parse user-entered amounts without floating-point multiplication",
    "Group and total expenses by month and category",
    "Compute budget status with exact integer arithmetic",
    "Export RFC 4180 CSV that is safe against quoting bugs and formula injection",
  ],
  keyConcepts: ["Integer cents", "Floating-point error", "Parsing with regular expressions", "Intl.NumberFormat currency", "Group by month", "Budget thresholds", "CSV escaping", "CSV formula injection"],

  what: `A personal finance tool: the user records expenses (date, category, description, amount), sees totals per month and per category, gets warned when a category budget is close to or over its limit, and can export everything to a spreadsheet.

Requirements:

- An add-expense form that accepts amounts like \`12\`, \`12.5\` or \`12.50\` and rejects \`12.345\` or \`abc\` with a clear message.
- A monthly summary: total spent and a breakdown per category.
- Budgets per category: **ok** below 80 %, **warning** from 80 % up to 100 %, **over** above 100 %.
- Currency formatting appropriate to the user's locale.
- **Export to CSV** that opens correctly in Excel, Numbers and Google Sheets, even when descriptions contain commas, quotes or newlines.`,

  why: `Money bugs are the most expensive bugs. JavaScript numbers are binary floating-point, so \`0.1 + 0.2 !== 0.3\` and \`19.99 * 100\` is \`1998.9999999999998\`. Summing thousands of float amounts drifts by cents; rounding at the wrong moment makes totals disagree with the sum of their rows, and accountants notice.

The standard fix in payments systems (Stripe's API, for example, takes amounts in the smallest currency unit) is to store **integers in minor units** (cents) and only convert to a decimal string for display.

CSV export looks trivial until a description contains a comma and every column shifts, or a value starting with \`=\` is executed as a formula by the spreadsheet (OWASP lists *CSV injection* as a real attack). This project handles both.`,

  how: `Pure core, thin UI:

\`\`\`text
form input "12.50" ──► parseAmount ──► 1250 (integer cents) ──► store [{ date, category, description, amountCents }]
                                                                     │
                 ┌────────────────────┬──────────────────────────────┼─────────────────────┐
           monthlySummary        budgetReport(month)              toCSV()             formatCents (Intl)
\`\`\`

- **Parsing** splits the string into whole and fractional parts with a regular expression and combines them with integer arithmetic. No \`parseFloat\`, no \`* 100\`.
- **All arithmetic** (sums, comparisons, percentages) is on integers. Percent thresholds are compared by cross-multiplying (\`spent * 100 >= budget * 80\`) so no division happens at all.
- **Formatting** divides by 100 only at the very end, inside \`Intl.NumberFormat\`.
- **Export** escapes each field per RFC 4180 and neutralises formula triggers.`,

  subtopics: [
    {
      title: "Step 1: Representing money",
      body: `Choose **integer minor units**: \`amountCents: 1250\` means 12.50. Integers are exact in a JavaScript number up to \`Number.MAX_SAFE_INTEGER\` (about 9 × 10^15), i.e. 90 trillion dollars in cents: plenty for personal finance. For currencies with three decimals (KWD) or none (JPY), store the currency's exponent alongside the amount. For sums beyond the safe range, use \`BigInt\`.`,
    },
    {
      title: "Step 2: Parsing user input",
      body: `A regular expression such as \`/^\\s*(-)?(\\d+)(?:\\.(\\d{1,2}))?\\s*$/\` captures sign, whole part and up to two decimals. Then \`cents = whole * 100 + Number(frac.padEnd(2, "0"))\`. \`"12.5"\` pads to \`"50"\`, giving 1250. Invalid input returns \`null\` so the form can show an error. Localised input (\`12,50\` in German) needs locale-aware parsing; a common approach is to accept only the user's locale's decimal separator.`,
    },
    {
      title: "Step 3: Grouping by month and category",
      body: `Expense dates are ISO strings (\`2026-01-28\`), so \`date.slice(0, 7)\` is the month key \`2026-01\`, and ISO strings sort chronologically as plain text. Build a \`Map\` keyed by month whose values hold a running total and a per-category object. Never convert dates with \`new Date(...)\` just to group them: a date-only ISO string is parsed as UTC midnight, and \`getMonth()\` in a negative-offset timezone returns the *previous* day's month for the 1st.`,
    },
    {
      title: "Step 4: Budgets and alerts",
      body: `For each budgeted category: \`spent\` (0 if nothing recorded), \`remaining = budget - spent\` (negative when over) and a \`status\`. Avoid \`spent / budget >= 0.8\`: division produces floats. Compare \`spent * 100 >= budget * 80\` instead; both sides are integers, so the 80 % boundary is exact. Exactly at the budget is a warning, strictly above is over.`,
    },
    {
      title: "Step 5: Safe CSV export",
      body: `RFC 4180 rules: separate fields with commas and records with CRLF; if a field contains a comma, a double quote, CR or LF, wrap it in double quotes and **double** any quotes inside (\`"Dinner ""Chez Ana"""\`).

Spreadsheet apps treat cells starting with \`=\`, \`+\`, \`-\` or \`@\` as formulas. A description like \`=HYPERLINK("http://evil.example", "Click")\` becomes a live link. Prefix such **text** fields with an apostrophe (\`'\`), which spreadsheets display as plain text. Numeric amount fields are generated by you and keep their minus sign.`,
    },
  ],

  syntax: {
    body: "Data model and core API:",
    code: {
      language: "javascript",
      code: `// Expense record: money is always integer cents
{ date: "2026-01-28", category: "food", description: "Pizza, large", amountCents: 4599 }

parseAmount("45.99")                    // → 4599 | null
formatCents(4599, "en-US", "USD")       // → "$45.99"
monthlySummary(expenses)                // → [{ month, total, byCategory }]
budgetReport(expenses, budgets, month)  // → [{ category, spent, budget, remaining, status }]
toCSV(expenses)                         // → "date,category,description,amount\\r\\n…"`,
    },
  },

  examples: [
    {
      id: "expense-cents",
      title: "Why floats fail for money, and parsing into cents",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log(0.1 + 0.2);
console.log(19.99 * 100);
console.log(Math.trunc(19.99 * 100)); // a "simple" conversion loses a cent

function parseAmount(text) {
  const match = /^\\s*(-)?(\\d+)(?:\\.(\\d{1,2}))?\\s*$/.exec(text);
  if (!match) return null;
  const [, sign, whole, frac = ""] = match;
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return sign ? -cents : cents;
}

console.log(parseAmount("19.99"), parseAmount("0.5"), parseAmount("12"), parseAmount("1.234"));

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const total = ["19.99", "0.10", "0.20"].map(parseAmount).reduce((a, b) => a + b, 0);
console.log(total, usd.format(total / 100));`,
      expectedOutput: `0.30000000000000004
1998.9999999999998
1998
1999 50 1200 null
2029 $20.29`,
      explanation: "`19.99` cannot be represented exactly in binary, so multiplying by 100 lands just below 1999 and truncation silently loses a cent. Parsing the string's digits directly never touches floating point. Sums of integers are exact, and division by 100 only happens inside the formatter, for display.",
    },
    {
      id: "expense-monthly",
      title: "Monthly totals with a per-category breakdown",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `${EXPENSES_SRC}

function monthlySummary(expenses) {
  const months = new Map();
  for (const e of expenses) {
    const month = e.date.slice(0, 7);
    const entry = months.get(month) ?? { month, total: 0, byCategory: {} };
    entry.total += e.amountCents;
    entry.byCategory[e.category] = (entry.byCategory[e.category] ?? 0) + e.amountCents;
    months.set(month, entry);
  }
  return [...months.values()].sort((a, b) => a.month.localeCompare(b.month));
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
for (const m of monthlySummary(EXPENSES)) {
  console.log(m.month, usd.format(m.total / 100), m.byCategory);
}`,
      expectedOutput: `2026-01 $61.49 { food: 5849, transport: 300 }
2026-02 $1,263.80 { rent: 120000, food: 2380, fun: 4000 }`,
      explanation: "The month key comes straight from the ISO date string, avoiding timezone conversions. Totals stay in cents; only the displayed total is formatted. The per-category object is what a pie or bar chart would consume.",
    },
    {
      id: "expense-budget",
      title: "Budget status with exact integer thresholds",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `${EXPENSES_SRC}

function budgetReport(expenses, budgets, month) {
  const spentBy = {};
  for (const e of expenses) {
    if (e.date.startsWith(month)) spentBy[e.category] = (spentBy[e.category] ?? 0) + e.amountCents;
  }
  return Object.keys(budgets)
    .sort()
    .map((category) => {
      const budget = budgets[category];
      const spent = spentBy[category] ?? 0;
      const status = spent > budget ? "over" : spent * 100 >= budget * 80 ? "warning" : "ok";
      return { category, spent, budget, remaining: budget - spent, status };
    });
}

const show = (c) => (c / 100).toFixed(2);
for (const row of budgetReport(EXPENSES, { food: 5000, transport: 350, fun: 2000 }, "2026-01")) {
  console.log(row.category.padEnd(10), show(row.spent), "of", show(row.budget), row.status);
}`,
      expectedOutput: `food       58.49 of 50.00 over
fun        0.00 of 20.00 ok
transport  3.00 of 3.50 warning`,
      explanation: "Categories with a budget but no spending still appear (with 0 spent), which is what users expect from a budget screen. The 80 % check multiplies instead of dividing, so it is exact for every integer amount. `toFixed(2)` on `cents / 100` is acceptable for display because the value has at most two decimals.",
    },
    {
      id: "expense-csv",
      title: "RFC 4180 CSV with formula-injection protection",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `${EXPENSES_SRC}

const centsToString = (c) => {
  const abs = Math.abs(c);
  return (c < 0 ? "-" : "") + Math.floor(abs / 100) + "." + String(abs % 100).padStart(2, "0");
};

function csvField(value) {
  let text = String(value);
  if (/^[=+\\-@]/.test(text)) text = "'" + text;            // neutralise formulas
  if (/[",\\r\\n]/.test(text)) text = '"' + text.replace(/"/g, '""') + '"';
  return text;
}

function toCSV(expenses) {
  const lines = ["date,category,description,amount"];
  for (const e of expenses) {
    lines.push([e.date, csvField(e.category), csvField(e.description), centsToString(e.amountCents)].join(","));
  }
  return lines.join("\\r\\n");
}

const csv = toCSV(EXPENSES.slice(2, 6));
for (const line of csv.split("\\r\\n")) console.log(line);`,
      expectedOutput: `date,category,description,amount
2026-01-28,food,"Pizza, large",45.99
2026-02-02,rent,February rent,1200.00
2026-02-14,food,"Dinner ""Chez Ana""",23.80
2026-02-20,fun,'=Concert tickets,40.00`,
      explanation: "Only fields that need quoting are quoted, and embedded quotes are doubled, which is how every spreadsheet reads them back. The description starting with `=` gets an apostrophe so it is shown as text instead of executed. Amounts are rendered from integers with string operations, so there is no floating-point rounding in the export.",
    },
    {
      id: "expense-dom",
      title: "Real-world: form validation and CSV download",
      level: "real-world",
      language: "javascript",
      code: `import { parseAmount, toCSV, monthlySummary } from "./core.js";

const form = document.querySelector("#expense-form");
const expenses = JSON.parse(localStorage.getItem("expenses") ?? "[]");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const amountCents = parseAmount(String(data.get("amount")));
  const amountInput = form.elements.amount;
  amountInput.setCustomValidity(amountCents === null || amountCents <= 0 ? "Enter an amount like 12.50" : "");
  if (!form.reportValidity()) return;          // browser shows the message next to the field

  expenses.push({
    date: String(data.get("date")),            // <input type="date"> gives "YYYY-MM-DD"
    category: String(data.get("category")),
    description: String(data.get("description")).trim(),
    amountCents,
  });
  localStorage.setItem("expenses", JSON.stringify(expenses));
  form.reset();
  render(monthlySummary(expenses));
});

document.querySelector("#export").addEventListener("click", () => {
  const blob = new Blob(["\\uFEFF" + toCSV(expenses)], { type: "text/csv;charset=utf-8" }); // BOM helps Excel detect UTF-8
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: "expenses.csv" });
  link.click();
  URL.revokeObjectURL(url);
});`,
      explanation: "Browser-only code. Observable behaviour: entering `12.345` and submitting shows the native validation bubble *Enter an amount like 12.50* on the amount field; a valid entry is appended, saved and the monthly summary updates; *Export* downloads `expenses.csv`, which opens in Excel with accents intact (thanks to the UTF-8 BOM) and with the comma-containing descriptions in a single column.",
    },
  ],

  internals: `### Why 0.1 is not 0.1

JavaScript numbers are IEEE-754 double-precision: 52 bits of binary fraction. Decimal fractions such as 0.1 have infinite binary expansions (like 1/3 in decimal), so they are stored as the nearest representable value. Arithmetic then rounds again after each operation. Each error is tiny (around 10^-17 relative), but money requires *exact* equality and exact sums. Integers up to 2^53 are represented exactly, which is why integer cents work.

### Rounding policy

When an operation produces fractional cents (splitting a bill three ways, applying a percentage tax), you must round, and you must decide *how* (half-up, half-even "banker's rounding") and *where* (per line or on the total). Do it once, explicitly, in integer space, and distribute remainders so that parts sum to the whole: 1000 cents split three ways is 334 + 333 + 333, not 333.33 × 3. The shopping cart project applies this to discounts and tax.

### Intl.NumberFormat

\`Intl.NumberFormat\` uses the ICU library's CLDR data for currency symbols, grouping separators and symbol placement (\`$1,263.80\` in en-US, \`1.263,80 $\` in de-DE). Create the formatter once and reuse it; constructing one is far more expensive than calling \`format\`.

### CSV parsing on the other side

Spreadsheets read a quoted field until a quote that is *not* followed by another quote, which is why doubling works and why an unescaped quote corrupts every following column.`,

  mistakes: [
    {
      title: "Storing money as floating-point numbers",
      explanation: "Sums drift and comparisons fail: `0.1 + 0.2 === 0.3` is `false`, and a budget check might say you are over by 0.00000000000001.",
      wrong: { language: "javascript", code: `const amount = parseFloat(input.value);         // 19.99
const cents = Math.trunc(amount * 100);          // 1998 — a cent vanished` },
      right: { language: "javascript", code: `const cents = parseAmount(input.value);           // 1999, parsed from the digits` },
    },
    {
      title: "Building CSV with a plain join",
      explanation: "`[date, description, amount].join(\",\")` breaks as soon as a description contains a comma or quote: columns shift and the import is corrupted.",
      wrong: { language: "javascript", code: `lines.push([e.date, e.description, e.amount].join(","));` },
      right: { language: "javascript", code: `lines.push([e.date, csvField(e.description), centsToString(e.amountCents)].join(","));` },
    },
    {
      title: "Ignoring CSV formula injection",
      explanation: "Values beginning with `=`, `+`, `-` or `@` are executed as formulas when the export is opened. Attackers can plant such values in shared data. Prefix them with an apostrophe in text fields.",
    },
    {
      title: "Grouping by `new Date(date).getMonth()`",
      explanation: "`new Date(\"2026-02-01\")` is UTC midnight; in New York `getMonth()` returns January. Use the ISO string's own `YYYY-MM` prefix.",
    },
  ],

  bestPractices: [
    "Store and compute money as integer minor units; convert to decimal strings only for display or export.",
    "Parse amounts from their string digits; reject anything with more decimals than the currency supports.",
    "Compare percentages by cross-multiplying integers instead of dividing.",
    "Reuse `Intl.NumberFormat` instances and format with the user's locale.",
    "Escape CSV per RFC 4180, use CRLF, add a UTF-8 BOM for Excel, and neutralise formula prefixes.",
    "Keep dates as ISO `YYYY-MM-DD` strings for grouping and sorting.",
  ],

  interview: [
    {
      question: "How should money be represented in JavaScript?",
      answer: "As integers in the currency's minor unit (cents), which are exact up to `Number.MAX_SAFE_INTEGER`, or as `BigInt` for very large values, or with a decimal library when you need arbitrary decimal precision. Never as binary floats, which cannot represent most decimal fractions exactly. Convert to a decimal string only when displaying, ideally with `Intl.NumberFormat`.",
      level: "intermediate",
    },
    {
      question: "What is CSV injection and how do you prevent it?",
      answer: "When exported CSV is opened in a spreadsheet, cells beginning with `=`, `+`, `-` or `@` are interpreted as formulas, which can exfiltrate data or show malicious links. Prevent it by prefixing such user-supplied text fields with a single quote (or a tab), in addition to correct RFC 4180 quoting.",
      level: "advanced",
    },
    {
      question: "How do you split 10.00 three ways without losing a cent?",
      answer: "Work in cents: 1000 / 3 = 333 remainder 1. Give the remainder cents one at a time to the first parts: [334, 333, 333]. The parts always sum to the original amount. Libraries call this *allocation*.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "expense-ex-parse",
      title: "Parse amounts into cents",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `parseAmount(text)` returning integer cents, or `null` if the text is not a valid amount. Valid: optional surrounding whitespace, optional leading `-`, one or more digits, optionally `.` followed by **one or two** digits. Do not use `parseFloat` or multiply a float by 100.",
      requirements: ["Return an integer number of cents", "Return null for invalid input", "No floating-point conversion"],
      input: `parseAmount("19.99")`,
      expectedOutput: "1999",
      starter: `function parseAmount(text) {
  return Math.round(parseFloat(text) * 100);
}
`,
      hints: [
        "Use a regex with capture groups for sign, whole part and fraction: `/^\\s*(-)?(\\d+)(?:\\.(\\d{1,2}))?\\s*$/`.",
        "Pad the fraction to two digits with `padEnd(2, \"0\")` so `\"5\"` means 50 cents.",
      ],
      tests: [
        { description: "two decimals", call: `parseAmount("19.99")`, expected: 1999 },
        { description: "one decimal", call: `parseAmount("0.5")`, expected: 50 },
        { description: "whole number with spaces", call: `parseAmount(" 12 ")`, expected: 1200 },
        { description: "negative", call: `parseAmount("-3.10")`, expected: -310 },
        { description: "too many decimals is invalid", call: `parseAmount("1.234")`, expected: null },
        { description: "text is invalid", call: `parseAmount("abc")`, expected: null, hidden: true },
        { description: "empty string is invalid", call: `parseAmount("")`, expected: null, hidden: true },
        { description: "exponent notation is invalid", call: `parseAmount("1e3")`, expected: null, hidden: true },
        { description: "trailing dot is invalid", call: `parseAmount("5.")`, expected: null, hidden: true },
      ],
      solution: `function parseAmount(text) {
  const match = /^\\s*(-)?(\\d+)(?:\\.(\\d{1,2}))?\\s*$/.exec(text);
  if (!match) return null;
  const [, sign, whole, frac = ""] = match;
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return sign ? -cents : cents;
}`,
      explanation: "The regex is the validator: anything that does not match (letters, exponents, three decimals, a dangling dot) returns `null`. The whole and fractional parts are integers, so combining them is exact. Destructuring with a default (`frac = \"\"`) handles the missing fraction group, which `exec` reports as `undefined`.",
    },
    {
      kind: "code",
      id: "expense-ex-budget",
      title: "Budget report for a month",
      difficulty: "medium",
      language: "javascript",
      prompt: `Using the provided \`EXPENSES\`, implement \`budgetReport(expenses, budgets, month)\` where \`budgets\` maps category → budget in cents and \`month\` is \`"YYYY-MM"\`. Return one row per budgeted category, **sorted by category name**:

\`{ category, spent, budget, remaining, status }\`

- \`spent\`: total cents for that category in that month (0 if none); \`remaining = budget - spent\`
- \`status\`: \`"over"\` if spent > budget; otherwise \`"warning"\` if spent ≥ 80 % of budget; otherwise \`"ok"\`.
- Use integer arithmetic only (no division).`,
      requirements: ["Only budgeted categories appear", "Only expenses from the given month count", "Exact 80 % boundary", "Sorted by category"],
      input: `budgetReport(EXPENSES, { food: 5000, transport: 350, fun: 2000 }, "2026-01")`,
      expectedOutput: "[{ category: 'food', spent: 5849, budget: 5000, remaining: -849, status: 'over' }, …]",
      starter: `${EXPENSES_SRC}

function budgetReport(expenses, budgets, month) {
  return Object.keys(budgets).map((category) => ({ category, spent: 0, budget: budgets[category], remaining: budgets[category], status: "ok" }));
}
`,
      hints: [
        "First total the month's expenses per category into an object.",
        "Then map over `Object.keys(budgets).sort()`.",
        "Warning test without division: `spent * 100 >= budget * 80`.",
      ],
      tests: [
        { description: "January: over, ok, warning", call: `budgetReport(EXPENSES, { food: 5000, transport: 350, fun: 2000 }, "2026-01")`, expected: [{ category: "food", spent: 5849, budget: 5000, remaining: -849, status: "over" }, { category: "fun", spent: 0, budget: 2000, remaining: 2000, status: "ok" }, { category: "transport", spent: 300, budget: 350, remaining: 50, status: "warning" }] },
        { description: "February: exactly 100% and exactly 80% are warnings", call: `budgetReport(EXPENSES, { rent: 150000, food: 3000, fun: 4000 }, "2026-02").map((r) => r.status)`, expected: ["ok", "warning", "warning"] },
        { description: "month without expenses", call: `budgetReport(EXPENSES, { food: 100 }, "2026-03")`, expected: [{ category: "food", spent: 0, budget: 100, remaining: 100, status: "ok" }], hidden: true },
        { description: "no budgets gives empty report", call: `budgetReport(EXPENSES, {}, "2026-01")`, expected: [], hidden: true },
      ],
      solution: `${EXPENSES_SRC}

function budgetReport(expenses, budgets, month) {
  const spentBy = {};
  for (const e of expenses) {
    if (e.date.slice(0, 7) === month) {
      spentBy[e.category] = (spentBy[e.category] ?? 0) + e.amountCents;
    }
  }
  return Object.keys(budgets)
    .sort()
    .map((category) => {
      const budget = budgets[category];
      const spent = spentBy[category] ?? 0;
      let status = "ok";
      if (spent > budget) status = "over";
      else if (spent * 100 >= budget * 80) status = "warning";
      return { category, spent, budget, remaining: budget - spent, status };
    });
}`,
      explanation: "Totalling first and then iterating the budgets guarantees that every budgeted category appears exactly once, even with zero spending, and that unbudgeted categories (rent in January) are ignored. Cross-multiplication keeps the threshold exact: 120000 × 100 equals 150000 × 80, so rent is a warning, as specified.",
    },
    {
      kind: "code",
      id: "expense-ex-csv",
      title: "Export safe CSV",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`toCSV(expenses)\` producing RFC 4180 CSV:

- Header line \`date,category,description,amount\`; lines joined with \`"\\r\\n"\` (no trailing newline).
- \`amount\` is the cents value as a decimal string with exactly two decimals (\`1250\` → \`12.50\`, \`-5\` → \`-0.05\`), computed with integer/string operations.
- For \`category\` and \`description\`: if the text starts with \`=\`, \`+\`, \`-\` or \`@\`, prefix it with \`'\`. Then, if it contains \`"\`, \`,\`, CR or LF, wrap it in double quotes and double every inner \`"\`.`,
      requirements: ["CRLF line endings", "Correct quoting and quote doubling", "Formula-injection prefix", "Exact amounts"],
      input: "toCSV(EXPENSES.slice(2, 3))",
      expectedOutput: `"date,category,description,amount\\r\\n2026-01-28,food,\\"Pizza, large\\",45.99"`,
      starter: `${EXPENSES_SRC}

function toCSV(expenses) {
  const rows = expenses.map((e) => [e.date, e.category, e.description, e.amountCents / 100].join(","));
  return ["date,category,description,amount", ...rows].join("\\n");
}
`,
      hints: [
        "Write `centsToString(c)` with `Math.floor(abs / 100)` and `String(abs % 100).padStart(2, \"0\")`, adding the sign separately.",
        "Write `csvField(text)`: first the formula check `/^[=+\\-@]/`, then the quoting check `/[\",\\r\\n]/`.",
        "Inside quotes, replace `\"` with `\"\"` using `text.replace(/\"/g, '\"\"')`.",
      ],
      tests: [
        { description: "header only for no expenses", call: `toCSV([])`, expected: "date,category,description,amount" },
        { description: "plain rows with CRLF", call: `toCSV(EXPENSES.slice(0, 2))`, expected: "date,category,description,amount\r\n2026-01-03,food,Groceries,12.50\r\n2026-01-17,transport,Bus pass,3.00" },
        { description: "comma is quoted", call: `toCSV([EXPENSES[2]])`, expected: "date,category,description,amount\r\n2026-01-28,food,\"Pizza, large\",45.99" },
        { description: "quotes are doubled", call: `toCSV([EXPENSES[4]])`, expected: "date,category,description,amount\r\n2026-02-14,food,\"Dinner \"\"Chez Ana\"\"\",23.80" },
        { description: "formula is neutralised", call: `toCSV([EXPENSES[5]])`, expected: "date,category,description,amount\r\n2026-02-20,fun,'=Concert tickets,40.00" },
        { description: "newline and negative small amount", call: `toCSV([{ date: "2026-03-01", category: "refund", description: "Line1\\nLine2", amountCents: -5 }])`, expected: "date,category,description,amount\r\n2026-03-01,refund,\"Line1\nLine2\",-0.05", hidden: true },
        { description: "formula prefix and quoting combine", call: `toCSV([{ date: "2026-03-02", category: "@misc", description: "+1, maybe", amountCents: 100000 }])`, expected: "date,category,description,amount\r\n2026-03-02,'@misc,\"'+1, maybe\",1000.00", hidden: true },
      ],
      solution: `${EXPENSES_SRC}

function centsToString(cents) {
  const abs = Math.abs(cents);
  return (cents < 0 ? "-" : "") + Math.floor(abs / 100) + "." + String(abs % 100).padStart(2, "0");
}

function csvField(value) {
  let text = String(value);
  if (/^[=+\\-@]/.test(text)) text = "'" + text;
  if (/[",\\r\\n]/.test(text)) text = '"' + text.replace(/"/g, '""') + '"';
  return text;
}

function toCSV(expenses) {
  const lines = ["date,category,description,amount"];
  for (const e of expenses) {
    lines.push([e.date, csvField(e.category), csvField(e.description), centsToString(e.amountCents)].join(","));
  }
  return lines.join("\\r\\n");
}`,
      explanation: "Each concern is a small function: `centsToString` formats exact amounts (the sign is handled separately so `-5` becomes `-0.05`, not `-0.-5`), and `csvField` applies the formula guard before quoting so a guarded value that also contains a comma is still quoted correctly. Joining with CRLF and no trailing newline matches the tests and RFC 4180.",
    },
  ],

  quiz: [
    {
      id: "expense-q-float",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `Math.trunc(19.99 * 100)` evaluate to?",
      options: ["1999", "1998", "2000", "19.99"],
      answer: 1,
      optionNotes: ["That would require 19.99 to be exactly representable.", null, "No rounding up happens here.", "The multiplication does happen."],
      explanation: "`19.99 * 100` is `1998.9999999999998`, and `Math.trunc` drops the fraction, giving 1998: one cent lost.",
    },
    {
      id: "expense-q-csv",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "How is the description `Dinner \"Chez Ana\"` written as a CSV field?",
      options: ["`Dinner \"Chez Ana\"`", "`\"Dinner \\\"Chez Ana\\\"\"`", "`\"Dinner \"\"Chez Ana\"\"\"`", "`'Dinner \"Chez Ana\"'`"],
      answer: 2,
      explanation: "RFC 4180 wraps the field in quotes and escapes inner quotes by doubling them. Backslash escaping is not part of CSV.",
    },
    {
      id: "expense-q-threshold",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`spent * 100 >= budget * 80` and `spent / budget >= 0.8` always give the same result for integer cents.",
      answer: false,
      explanation: "Division produces a float that may round slightly below the exact ratio, so the boundary case can differ. Cross-multiplying integers is exact.",
    },
    {
      id: "expense-q-inject",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which description values should be prefixed with an apostrophe during CSV export? (Select all that apply)",
      options: ["`=SUM(A1:A9)`", "`@cmd`", "`+44 20 7946 0000`", "`Coffee, beans`"],
      answers: [0, 1, 2],
      explanation: "Leading `=`, `@`, `+` or `-` triggers formula evaluation. `Coffee, beans` needs quoting because of the comma, not an apostrophe.",
    },
    {
      id: "expense-q-month",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the expression that turns `\"2026-01-28\"` into the month key `\"2026-01\"`: `date.slice(0, ?)`",
      accepted: ["7"],
      explanation: "The first 7 characters of an ISO date are `YYYY-MM`.",
    },
  ],

  recap: [
    "Money is integer cents; floats cannot represent most decimal fractions exactly.",
    "Parse amounts from string digits with a regex; return null for invalid input.",
    "Group by the ISO date prefix; avoid timezone-sensitive Date conversions.",
    "Budget thresholds compare cross-multiplied integers; ≥ 80 % warning, > 100 % over.",
    "CSV: quote fields with commas/quotes/newlines, double inner quotes, CRLF, and neutralise formula prefixes.",
  ],

  flashcards: [
    { id: "expense-fc-cents", kind: "concept", front: "Why store money as integer cents?", back: "Integers up to 2^53 are exact in JS numbers; decimal fractions in binary floats are not, so sums and comparisons drift." },
    { id: "expense-fc-csvq", kind: "syntax", front: "CSV rule for a field containing a quote?", back: "Wrap the field in double quotes and double each inner quote: `\"He said \"\"hi\"\"\"`." },
    { id: "expense-fc-inj", kind: "definition", front: "CSV (formula) injection?", back: "Exported cells starting with `=`, `+`, `-` or `@` are executed as spreadsheet formulas. Prefix them with `'`." },
    { id: "expense-fc-alloc", kind: "interview", front: "Split 1000 cents three ways?", back: "[334, 333, 333]: integer division, then hand out the remainder one cent at a time." },
  ],

  references: [
    { label: "MDN: Intl.NumberFormat", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat" },
    { label: "MDN: Number.MAX_SAFE_INTEGER", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/MAX_SAFE_INTEGER" },
    { label: "RFC 4180: Common Format for CSV Files", url: "https://www.rfc-editor.org/rfc/rfc4180" },
    { label: "OWASP: CSV Injection", url: "https://owasp.org/www-community/attacks/CSV_Injection" },
    { label: "MDN: URL.createObjectURL()", url: "https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static" },
  ],
};

export default expenseTracker;
