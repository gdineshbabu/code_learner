import type { Project } from "@/types/content";

const expenseTracker: Project = {
  slug: "expense-tracker",
  title: "Expense Tracker",
  difficulty: "medium",
  tier: "beginner",
  summary:
    "Track income and expenses by category and month, with budgets, summaries, a chart and CSV import/export — money handled correctly in integer cents.",
  description: `An expense tracker is a small app with real-world data problems: **money must never be stored as floating point**, dates must be compared in the right timezone, totals must be derived, and imports must be validated.

You will build a React + TypeScript app where users record transactions (amount, type, category, date, note), set monthly budgets per category, and see a monthly summary with a spending-by-category chart. Data lives in **IndexedDB** (via the tiny \`idb-keyval\` wrapper or Dexie) so it can grow beyond \`localStorage\` limits, and users can export and import CSV.

> [!TIP]
> Treat this like a mini accounting system: transactions are the source of truth, and every number on screen (balances, totals, budget usage) is *computed* from them.`,
  technologies: ["React", "TypeScript", "Vite", "Dexie (IndexedDB)", "Zod", "Recharts or inline SVG", "Vitest", "React Testing Library"],
  courses: ["react", "typescript", "javascript", "css", "dsa"],
  objectives: [
    "Represent money safely as integer minor units (cents) and format with `Intl.NumberFormat`",
    "Validate user input and imported data with a schema library (Zod)",
    "Persist structured data in IndexedDB and query it by date range",
    "Group, aggregate and sort data with `reduce` and `Map`",
    "Build accessible forms with inline validation errors",
    "Visualise aggregates with an accessible chart (with a data-table fallback)",
  ],
  features: [
    "Add, edit and delete transactions: amount, income/expense, category, date, optional note",
    "Month selector showing income, expenses and net balance for the selected month",
    "Spending by category as a bar or donut chart, plus an equivalent accessible table",
    "Monthly budgets per category with progress bars and an over-budget warning",
    "Filter by category and search notes; sort by date or amount",
    "CSV export of all transactions and CSV import with per-row validation report",
    "Custom categories with colour",
    "Currency setting (formatting only) stored in preferences",
  ],
  steps: [
    {
      title: "Model money and transactions",
      detail: `\`\`\`ts
export type Cents = number; // always an integer
export interface Transaction {
  id: string;
  type: "income" | "expense";
  amount: Cents;          // positive integer
  categoryId: string;
  date: string;           // "YYYY-MM-DD" (a calendar date, not an instant)
  note?: string;
  createdAt: number;
}
\`\`\`

Convert at the edges only:

\`\`\`ts
export const toCents = (input: string) => Math.round(Number(input.replace(",", ".")) * 100);
export const formatMoney = (c: Cents, currency = "USD") =>
  new Intl.NumberFormat(undefined, { style: "currency", currency }).format(c / 100);
\`\`\`

> [!WARNING]
> \`0.1 + 0.2 !== 0.3\` in JavaScript. Summing floats will eventually show totals like $10.000000001. Integer cents sum exactly.`,
    },
    {
      title: "Validate with Zod",
      detail: `One schema validates both the form and CSV rows:

\`\`\`ts
export const transactionInput = z.object({
  type: z.enum(["income", "expense"]),
  amount: z.string().regex(/^\\d+([.,]\\d{1,2})?$/, "Use a number with up to 2 decimals").transform(toCents)
    .refine((c) => c > 0, "Amount must be greater than 0"),
  categoryId: z.string().min(1, "Pick a category"),
  date: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/),
  note: z.string().max(200).optional(),
});
\`\`\`

Show errors next to fields with \`aria-describedby\` and \`aria-invalid\`.`,
    },
    {
      title: "Persist in IndexedDB with Dexie",
      detail: `\`\`\`ts
export class AppDB extends Dexie {
  transactions!: Table<Transaction, string>;
  categories!: Table<Category, string>;
  budgets!: Table<Budget, [string, string]>;
  constructor() {
    super("expense-tracker");
    this.version(1).stores({
      transactions: "id, date, categoryId, type",
      categories: "id, name",
      budgets: "[month+categoryId]",
    });
  }
}
\`\`\`

Index \`date\` so a month is a range query: \`db.transactions.where("date").between("2025-03-01", "2025-03-31", true, true)\`. Because dates are \`YYYY-MM-DD\` strings, lexical order equals chronological order. Use \`useLiveQuery\` from \`dexie-react-hooks\` so the UI updates automatically on writes.`,
    },
    {
      title: "Aggregate: summaries and per-category totals",
      detail: `Keep aggregation in pure functions (easy to test):

\`\`\`ts
export function summarize(txs: Transaction[]) {
  let income = 0, expense = 0;
  const byCategory = new Map<string, number>();
  for (const t of txs) {
    if (t.type === "income") income += t.amount;
    else {
      expense += t.amount;
      byCategory.set(t.categoryId, (byCategory.get(t.categoryId) ?? 0) + t.amount);
    }
  }
  return { income, expense, net: income - expense, byCategory: [...byCategory].sort((a, b) => b[1] - a[1]) };
}
\`\`\`

This is O(n) in one pass — no nested loops.`,
    },
    {
      title: "Budgets and progress",
      detail: `A budget is \`{ month: "2025-03", categoryId, limit: Cents }\`. For each budget compute \`spent / limit\` and render a \`<progress>\` or a styled \`div\` with \`role="progressbar"\` and \`aria-valuenow\`. States: under 80% (normal), 80–100% (warning), over 100% (danger plus the overspent amount in text — never rely on colour alone).`,
    },
    {
      title: "Chart with an accessible fallback",
      detail: `Use Recharts (\`BarChart\`) or draw bars in SVG yourself — 20 lines of code for a horizontal bar chart. Either way:

- Give the chart a title and \`role="img"\` with an \`aria-label\` summarising it.
- Render the same numbers in a \`<table>\` (visible or behind a "Show data" disclosure).
- Use category colours with sufficient contrast and also label bars with text.`,
    },
    {
      title: "CSV export and import",
      detail: `Export: build lines with a header row, escape fields that contain commas, quotes or newlines (wrap in quotes, double internal quotes), create a \`Blob\` and a temporary \`<a download>\` link.

Import: parse with a small parser or \`papaparse\`, validate each row with the Zod schema, and show a report: \"48 rows imported, 2 rejected (row 7: Amount must be greater than 0)\". Import valid rows in a **single Dexie transaction** so a crash never leaves half an import.

\`\`\`ts
await db.transaction("rw", db.transactions, async () => { await db.transactions.bulkAdd(valid); });
\`\`\``,
    },
    {
      title: "Filtering, sorting and tests",
      detail: `Keep filter state (\`category\`, \`query\`, \`sort\`) in the URL search params so views are shareable. Apply filters in a pure \`applyView(txs, view)\` function.

Write tests for: \`toCents\` (\"10\", \"10.5\", \"10,05\", \"0.1\"), \`summarize\`, CSV escaping round-trip (export then import yields identical data), budget status thresholds, and the add-transaction form with React Testing Library (use \`fake-indexeddb\` in tests).`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
expense-tracker/
├── src/
│   ├── domain/
│   │   ├── money.ts          # toCents, formatMoney
│   │   ├── schemas.ts        # zod schemas
│   │   ├── summarize.ts
│   │   └── csv.ts
│   ├── data/db.ts            # Dexie setup + seed categories
│   ├── features/
│   │   ├── transactions/     # list, form, filters
│   │   ├── budgets/
│   │   └── reports/          # chart + table
│   └── App.tsx
└── tests/
\`\`\`

### Commands

\`\`\`bash
npm create vite@latest expense-tracker -- --template react-ts
cd expense-tracker && npm install
npm install dexie dexie-react-hooks zod recharts
npm install -D vitest jsdom fake-indexeddb @testing-library/react @testing-library/user-event @testing-library/jest-dom
npm run dev
\`\`\`

### Libraries

- **Dexie** — friendly, typed wrapper over IndexedDB with indexes and transactions.
- **Zod** — one schema for form validation, CSV import and TypeScript types (\`z.infer\`).
- **Recharts** — declarative charts; optional if you prefer drawing SVG by hand.
- **fake-indexeddb** — in-memory IndexedDB so tests run in Node.`,
  acceptanceCriteria: [
    "All amounts are stored as integer cents; adding 0.10 + 0.20 shows exactly $0.30 in totals",
    "Month summary (income, expenses, net) matches the sum of that month's transactions only",
    "Invalid form input shows field-level errors and nothing is saved",
    "Budget bars show warning at 80% and an explicit overspent amount above 100%",
    "Exporting to CSV and importing that file into an empty database recreates identical data",
    "CSV import reports rejected rows with row number and reason, and imports nothing partially on failure",
    "Data persists across reloads (IndexedDB) and the chart has an equivalent data table",
    "Filters and sort are reflected in the URL",
  ],
  testing: [
    "Unit tests: `toCents`, `formatMoney`, `summarize`, budget status, CSV escape/parse round-trip",
    "Schema tests: valid and invalid rows produce expected Zod errors",
    "Component tests (RTL + fake-indexeddb): add a transaction and see totals update; edit; delete",
    "Integration test: import a CSV fixture with 2 bad rows → report shows 2 rejections",
    "Accessibility check of the form and chart table with axe (vitest-axe or Playwright)",
  ],
  architecture: `Transactions are the single source of truth; every number is derived.

\`\`\`text
  TransactionForm ──zod──▶ db.transactions (IndexedDB / Dexie)
  CSV import ──────zod──▶        │
                                 │ useLiveQuery(month range)
                                 ▼
                        Transaction[] for month
                       ┌─────────┼──────────────┐
                       ▼         ▼              ▼
                  summarize   budgetStatus   applyView(filters)
                       │         │              │
                   Summary    BudgetBars     TransactionList
                   + Chart
\`\`\`

| Store | Key | Indexes |
|---|---|---|
| transactions | id | date, categoryId, type |
| categories | id | name |
| budgets | [month+categoryId] | — |`,
  challenges: [
    "Recurring transactions (monthly rent) generated idempotently when a month is opened",
    "Multi-currency accounts with stored exchange rates and a base-currency report",
    "Year view with a 12-month trend line and month-over-month change",
    "Encrypt the local database with a passphrase using the Web Crypto API",
    "Add a sync backend (Express + PostgreSQL) with last-write-wins conflict handling",
  ],
  estimatedHours: 16,
};

export default expenseTracker;
