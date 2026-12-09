import type { Lesson } from "@/types/content";

const CART_SRC = `const CART = [
  { sku: "TEA", name: "Green tea", category: "grocery", unitPriceCents: 450, qty: 3 },
  { sku: "MUG", name: "Mug", category: "home", unitPriceCents: 1299, qty: 2 },
  { sku: "BAG", name: "Tote bag", category: "home", unitPriceCents: 999, qty: 1 },
];
const RULES = {
  teaDeal: { id: "TEA3FOR2", type: "bogo", sku: "TEA", buy: 2, get: 1 },
  home10: { id: "HOME10", type: "percent", percent: 10, category: "home" },
  save5: { id: "SAVE5", type: "fixed", amountCents: 500, minSubtotal: 4000 },
};`;

const shoppingCart: Lesson = {
  slug: "project-shopping-cart",
  title: "Project: Shopping Cart with Discount Rules and Tax",
  level: "advanced",
  minutes: 80,
  summary: "Build a shopping cart engine: line items, quantity rules, buy-X-get-Y, percentage and fixed discounts, tax in basis points and remainder-safe rounding, all in integer cents.",
  objectives: [
    "Manage cart lines with an immutable reducer that merges, caps and removes items",
    "Implement buy-X-get-Y, percentage and fixed-amount discounts as data-driven rules",
    "Apply rules in a defined order and cap discounts so totals never go negative",
    "Compute tax with integer basis points and a single explicit rounding step",
    "Allocate a cart-level amount across lines so the parts always sum to the whole",
  ],
  keyConcepts: ["Line items", "Cart reducer", "Discount rules as data", "BOGO", "Rule ordering", "Discount cap", "Basis points", "Rounding policy", "Largest-remainder allocation"],

  what: `The pricing engine behind a checkout page. Shoppers add products, change quantities and see a live summary: subtotal, each discount that applied, tax and total.

Requirements:

- Adding a product already in the cart increases its quantity; quantities are capped at 99; setting quantity to 0 removes the line.
- Promotions are **configured as data**, not hard-coded:
  - *Buy 2, get 1 free* on a specific product (BOGO / "3 for 2").
  - *10 % off* a category, or the whole cart.
  - *5.00 off* orders over a minimum subtotal.
- The summary lists which promotions applied, and the total discount can never exceed the subtotal.
- Tax (for example 8.25 %) is applied to the discounted amount, rounded once to the cent.
- Everything is computed in **integer cents** (see the expense tracker project for why).`,

  why: `Cart totals are where users and finance teams spot errors instantly. Real incidents include totals that differ by a cent between the cart page and the invoice (different rounding paths), negative totals when stacked coupons exceed the price, and promotions that only engineers can change because they are buried in \`if\` statements.

A rules-as-data engine lets marketing add a promotion by adding an object, lets you unit-test every combination, and guarantees that the cart page, the order confirmation and the server compute **the same number**, because the same pure function runs in all three places.`,

  how: `Two pure modules and a thin view:

\`\`\`text
user actions ─► cartReducer(lines, action) ─► lines [{ sku, name, category, unitPriceCents, qty }]
                                                    │
                     rules (data from CMS/API) ─► priceCart(lines, rules, taxBps)
                                                    │
                     { subtotal, discount, taxable, tax, total, applied } ─► render summary
\`\`\`

- **Lines** store the unit price at the time of adding, a quantity and enough product data to render.
- **priceCart** walks the rules **in order**. Each rule computes its discount from the current state (BOGO reduces a line's net amount; a later percentage rule sees that reduced amount), is capped at the remaining payable amount, and is recorded in \`applied\` if it saved anything.
- **Tax** uses basis points (1 bp = 0.01 %, so 8.25 % = 825 bp), keeping the rate an integer: \`Math.round(taxable * 825 / 10000)\`.
- **Allocation** spreads a cart-level number (discount or tax) over lines using the largest-remainder method, so per-line receipts add up exactly.`,

  subtopics: [
    {
      title: "Step 1: Line items and the cart reducer",
      body: `Identify lines by \`sku\`. \`add\` either appends a new line or increases the existing quantity; \`setQty\` replaces the quantity, removing the line at 0 or below; \`remove\` filters it out. Clamp quantities into \`[1, 99]\` in one helper so every action obeys the same rule. As with the to-do reducer, return new arrays and objects and leave inputs untouched.`,
      code: {
        language: "javascript",
        code: `const clampQty = (q) => Math.min(99, Math.max(0, Math.floor(q)));`,
      },
    },
    {
      title: "Step 2: Discount rules as data",
      body: `Each rule is a plain object with a \`type\` and its parameters:

\`\`\`js
{ id: "TEA3FOR2", type: "bogo", sku: "TEA", buy: 2, get: 1 }
{ id: "HOME10", type: "percent", percent: 10, category: "home" }   // omit category = whole cart
{ id: "SAVE5", type: "fixed", amountCents: 500, minSubtotal: 4000 }
\`\`\`

The engine has one branch per **type**, not per promotion. For BOGO, every complete group of \`buy + get\` items yields \`get\` free items: \`Math.floor(qty / (buy + get)) * get * unitPrice\`. So 3 teas give 1 free, 5 teas still 1 free, 6 teas 2 free.`,
    },
    {
      title: "Step 3: Ordering, stacking and caps",
      body: `Order changes results: 10 % off *then* 5.00 off is not the same as 5.00 off *then* 10 % off. Make the order explicit (an array, or a \`priority\` field) and document the stacking policy. In this engine item-level BOGO runs first and reduces the affected line's net amount; percentage rules apply to the net of eligible lines; fixed amounts apply to the order.

Cap each rule at the amount still payable (\`subtotal - discountSoFar\`) so a 10.00 coupon on a 3.00 cart results in 0.00, never -7.00.`,
    },
    {
      title: "Step 4: Tax and rounding policy",
      body: `Represent rates as integer basis points and round exactly **once** per amount with an explicit rule (\`Math.round\` is half-up for positive values). Whether tax is computed per line or on the total is a legal/accounting decision that differs by country; both are valid, but the two can differ by a cent, so pick one and use it everywhere (cart, invoice, server). This engine taxes the discounted order total.`,
    },
    {
      title: "Step 5: Allocating cart-level amounts to lines",
      body: `Invoices and refunds often need a cart-level discount spread across lines. Proportional shares are fractional, and rounding each share independently can make the parts sum to more or less than the whole. The **largest-remainder method** floors every share, then hands the leftover cents to the shares with the largest fractional remainders: 10.00 over three equal lines becomes 3.34 + 3.33 + 3.33.`,
    },
  ],

  syntax: {
    body: "Engine API:",
    code: {
      language: "javascript",
      code: `cartReducer(lines, { type: "add", item, qty })      // merge by sku, cap at 99
cartReducer(lines, { type: "setQty", sku, qty })     // 0 removes
cartReducer(lines, { type: "remove", sku })

priceCart(lines, rules, taxBps)
// → { subtotal, discount, taxable, tax, total, applied: ["TEA3FOR2", …] }

allocate(totalCents, weights)                        // → integers proportional to weights, summing to total`,
    },
  },

  examples: [
    {
      id: "cart-reducer",
      title: "Merging, capping and removing lines",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const clampQty = (q) => Math.min(99, Math.max(0, Math.floor(q)));

function cartReducer(lines, action) {
  switch (action.type) {
    case "add": {
      const qty = action.qty ?? 1;
      const existing = lines.find((l) => l.sku === action.item.sku);
      if (!existing) return [...lines, { ...action.item, qty: clampQty(qty) }];
      return lines.map((l) => (l.sku === action.item.sku ? { ...l, qty: clampQty(l.qty + qty) } : l));
    }
    case "setQty": {
      const qty = clampQty(action.qty);
      if (qty === 0) return lines.filter((l) => l.sku !== action.sku);
      return lines.map((l) => (l.sku === action.sku ? { ...l, qty } : l));
    }
    case "remove":
      return lines.filter((l) => l.sku !== action.sku);
    default:
      return lines;
  }
}

const tea = { sku: "TEA", name: "Green tea", category: "grocery", unitPriceCents: 450 };
const mug = { sku: "MUG", name: "Mug", category: "home", unitPriceCents: 1299 };
let cart = [];
cart = cartReducer(cart, { type: "add", item: tea });
cart = cartReducer(cart, { type: "add", item: mug, qty: 2 });
cart = cartReducer(cart, { type: "add", item: tea, qty: 2 });
console.log(cart.map((l) => l.sku + " x" + l.qty));
cart = cartReducer(cart, { type: "setQty", sku: "MUG", qty: 250 });
console.log(cart.map((l) => l.sku + " x" + l.qty));
cart = cartReducer(cart, { type: "setQty", sku: "TEA", qty: 0 });
console.log(cart.map((l) => l.sku + " x" + l.qty));`,
      expectedOutput: `[ 'TEA x3', 'MUG x2' ]
[ 'TEA x3', 'MUG x99' ]
[ 'MUG x99' ]`,
      explanation: "Adding an item that is already in the cart merges into its line instead of creating a duplicate. Every quantity goes through `clampQty`, so the 99 cap and the remove-at-zero rule are enforced in one place regardless of which action changed the quantity.",
    },
    {
      id: "cart-rules",
      title: "BOGO, percentage and fixed discounts as data",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `${CART_SRC}

function discounts(lines, rules) {
  const subtotal = lines.reduce((s, l) => s + l.unitPriceCents * l.qty, 0);
  const net = new Map(lines.map((l) => [l.sku, l.unitPriceCents * l.qty]));
  let total = 0;
  for (const rule of rules) {
    let amount = 0;
    if (rule.type === "bogo") {
      const line = lines.find((l) => l.sku === rule.sku);
      if (line) {
        amount = Math.floor(line.qty / (rule.buy + rule.get)) * rule.get * line.unitPriceCents;
        net.set(line.sku, net.get(line.sku) - amount);
      }
    } else if (rule.type === "percent") {
      const eligible = lines
        .filter((l) => !rule.category || l.category === rule.category)
        .reduce((s, l) => s + net.get(l.sku), 0);
      amount = Math.round((eligible * rule.percent) / 100);
    } else if (rule.type === "fixed" && subtotal >= rule.minSubtotal) {
      amount = rule.amountCents;
    }
    amount = Math.min(amount, subtotal - total);
    total += amount;
    console.log(rule.id.padEnd(9), "-" + (amount / 100).toFixed(2));
  }
  console.log("subtotal ", (subtotal / 100).toFixed(2), "| discount", (total / 100).toFixed(2));
}

discounts(CART, [RULES.teaDeal, RULES.home10, RULES.save5]);`,
      expectedOutput: `TEA3FOR2  -4.50
HOME10    -3.60
SAVE5     -5.00
subtotal  49.47 | discount 13.10`,
      explanation: "Three teas form one complete \"buy 2 get 1\" group, so one tea (4.50) is free. The home category is mugs (25.98) plus the bag (9.99) = 35.97, and 10 % of that is 3.597, rounded to 3.60. The subtotal 49.47 meets the 40.00 minimum, so the fixed 5.00 applies. Adding a new promotion is a new object, not new code.",
    },
    {
      id: "cart-tax-rounding",
      title: "Tax in basis points, and why rounding once matters",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const TAX_BPS = 825; // 8.25 %
const lines = [199, 199, 199]; // three items at 1.99, in cents

// Policy A: tax the total, round once
const subtotal = lines.reduce((a, b) => a + b, 0);
const taxOnTotal = Math.round((subtotal * TAX_BPS) / 10000);

// Policy B: tax each line, round each line
const taxPerLine = lines.map((c) => Math.round((c * TAX_BPS) / 10000)).reduce((a, b) => a + b, 0);

console.log("subtotal:", subtotal);
console.log("exact tax:", (subtotal * TAX_BPS) / 10000);
console.log("tax on total:", taxOnTotal);
console.log("tax per line:", taxPerLine);

// Float rates make it worse: 0.0825 is not exact in binary
console.log(597 * 0.0825);`,
      expectedOutput: `subtotal: 597
exact tax: 49.2525
tax on total: 49
tax per line: 48
49.252500000000005`,
      explanation: "Each line's tax is 16.4175 cents, which rounds down to 16, so per-line rounding totals 48 while taxing the total gives 49. Both are legitimate policies, but mixing them between the cart page and the invoice produces a one-cent mismatch that customers notice. Integer basis points keep the rate exact; `0.0825` as a float introduces a tiny error before rounding even starts.",
    },
    {
      id: "cart-allocate",
      title: "Largest-remainder allocation",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function allocate(total, weights) {
  const w = weights.every((x) => x === 0) ? weights.map(() => 1) : weights;
  const sumW = w.reduce((a, b) => a + b, 0);
  const shares = w.map((x) => Math.floor((total * x) / sumW));
  const remainders = w.map((x, i) => ({ i, r: (total * x) % sumW }));
  let left = total - shares.reduce((a, b) => a + b, 0);
  remainders.sort((a, b) => b.r - a.r || a.i - b.i);
  for (let k = 0; k < left; k++) shares[remainders[k].i]++;
  return shares;
}

console.log(allocate(1000, [1, 1, 1]));
console.log(allocate(1310, [1350, 2598, 999])); // spread a cart discount over line amounts
const naive = [1350, 2598, 999].map((x) => Math.round((1310 * x) / 4947));
console.log(naive, naive.reduce((a, b) => a + b, 0));`,
      expectedOutput: `[ 334, 333, 333 ]
[ 357, 688, 265 ]
[ 357, 688, 265 ] 1310`,
      explanation: "Flooring guarantees the shares never exceed the total; the leftover cents go to the shares that lost the most to flooring (ties go to the earlier line), so the sum is exact by construction. Naive rounding happens to sum correctly in the second case, but it fails for inputs like `[1, 1, 1]` (333 × 3 = 999), which is why production systems use an allocation algorithm instead of hoping.",
    },
    {
      id: "cart-dom",
      title: "Real-world: rendering the summary",
      level: "real-world",
      language: "javascript",
      code: `import { cartReducer, priceCart } from "./cart-engine.js";
import { RULES, TAX_BPS } from "./promotions.js";   // fetched from the CMS in production

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
let lines = JSON.parse(sessionStorage.getItem("cart") ?? "[]");

function dispatch(action) {
  lines = cartReducer(lines, action);
  sessionStorage.setItem("cart", JSON.stringify(lines));
  render();
}

function render() {
  const s = priceCart(lines, RULES, TAX_BPS);
  document.querySelector("#subtotal").textContent = money.format(s.subtotal / 100);
  document.querySelector("#discount").textContent = "-" + money.format(s.discount / 100);
  document.querySelector("#applied").textContent = s.applied.join(", ") || "None";
  document.querySelector("#tax").textContent = money.format(s.tax / 100);
  document.querySelector("#total").textContent = money.format(s.total / 100); // inside aria-live="polite"
}

document.querySelector("#cart").addEventListener("change", (e) => {
  if (e.target.matches("input[name=qty]")) {
    dispatch({ type: "setQty", sku: e.target.closest("[data-sku]").dataset.sku, qty: Number(e.target.value) });
  }
});
render();`,
      explanation: "Browser-only code. Observable behaviour: changing the tea quantity from 2 to 3 makes *TEA3FOR2* appear in the applied list and the total drop by 4.50 plus tax; typing 0 removes the line; typing 250 snaps back to 99; screen readers announce the new total because its container is an `aria-live` region. The server runs the same `priceCart` at checkout, so the charged amount matches what the page showed.",
    },
  ],

  internals: `### Rule engines in production

Commercial platforms (Shopify scripts/functions, commercetools, Salesforce Commerce) model promotions exactly like this: a **target** (which lines), a **condition** (minimum subtotal, customer group, date window), a **benefit** (percent, fixed, free items, fixed price) and **stacking/priority** metadata. Evaluating them is a deterministic fold over the rules, which is why the engine must be pure: the same inputs must give the same price on the client preview and on the authoritative server.

### Never trust client totals

The browser's computed total is a *preview*. The server must recompute prices from its own product catalogue and rule set, because a user can edit any value in DevTools or send a forged request. Sharing the engine code (an isomorphic module) keeps preview and authority consistent without trusting the client.

### Why basis points and integers

\`0.0825\` is stored as the nearest binary double, so \`597 * 0.0825\` is \`49.252500000000005\`. With integers (\`597 * 825 / 10000\`) the only inexact step is the final division, which is immediately rounded by your chosen policy. Some engines go further and use \`BigInt\` or fixed-point decimal libraries to avoid even that.

### Allocation correctness

The largest-remainder method uses exact integer remainders (\`(total * w) % sumW\`) instead of floating-point fractional parts, so ties and ordering are deterministic. The output sums to \`total\` because exactly \`total - Σ floor\` shares receive one extra cent, and that difference is always smaller than the number of shares.`,

  mistakes: [
    {
      title: "Letting stacked discounts exceed the subtotal",
      explanation: "Without a cap, a 10.00 coupon on a 3.00 order produces a negative total, which payment providers reject or, worse, which turns into a credit.",
      wrong: { language: "javascript", code: `discount += rule.amountCents;` },
      right: { language: "javascript", code: `discount += Math.min(rule.amountCents, subtotal - discount);` },
    },
    {
      title: "Hard-coding promotions in pricing logic",
      explanation: "`if (sku === \"TEA\" && qty >= 3)` requires a deployment for every campaign and cannot be tested generically. Model promotions as typed data and implement one handler per type.",
    },
    {
      title: "Rounding at several different places",
      explanation: "Rounding each line's discount, then each line's tax, then the total produces values that do not reconcile. Decide where rounding happens (once per amount) and allocate cart-level amounts with a remainder-safe algorithm.",
      wrong: { language: "javascript", code: `const lineDiscounts = lines.map((l) => Math.round(discount * l.share)); // may sum to discount ± 1` },
      right: { language: "javascript", code: `const lineDiscounts = allocate(discount, lines.map((l) => l.amount)); // sums exactly` },
    },
    {
      title: "Trusting the price sent by the browser",
      explanation: "Posting `{ total: 39.37 }` to the server and charging it lets anyone pay what they like. The server must recompute from its catalogue and rules.",
    },
  ],

  bestPractices: [
    "Keep all amounts in integer cents and rates in basis points.",
    "Express promotions as data with an explicit order or priority; implement one handler per promotion type.",
    "Cap every discount at the remaining payable amount.",
    "Round once, with a documented policy, and allocate shared amounts with the largest-remainder method.",
    "Return which rules applied so the UI can explain the price.",
    "Run the same pure pricing module on the server and treat client totals as previews only.",
  ],

  interview: [
    {
      question: "How would you design a discount engine for an e-commerce cart?",
      answer: "Represent promotions as data (type, target, condition, benefit, priority/stacking policy), evaluate them as a pure, ordered fold over the cart in integer minor units, cap discounts at the remaining amount, record which rules applied, and compute tax after discounts with a single rounding policy. Run the same engine on the server as the source of truth, and test combinations with table-driven tests.",
      level: "advanced",
    },
    {
      question: "A customer's invoice line amounts sum to one cent more than the order total. What went wrong and how do you fix it?",
      answer: "Each line's share of a cart-level amount (discount or tax) was rounded independently, so rounding errors accumulated. Fix it by allocating the cart-level amount with the largest-remainder method (floor each share, distribute the remaining cents to the largest remainders), which guarantees the parts sum to the whole.",
      level: "intermediate",
    },
    {
      question: "What is a basis point and why use it for tax rates?",
      answer: "One hundredth of a percent (0.01 %). Expressing 8.25 % as the integer 825 keeps rate arithmetic in integers, avoiding binary floating-point representation error (0.0825 is not exact). The only inexact step is the final division, which is immediately rounded by the chosen policy.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cart-ex-reducer",
      title: "Cart reducer",
      difficulty: "easy",
      language: "javascript",
      prompt: `Implement \`cartReducer(lines, action)\`:

- \`{ type: "add", item, qty = 1 }\`: if a line with \`item.sku\` exists, add \`qty\` to it; otherwise append \`{ ...item, qty }\`.
- \`{ type: "setQty", sku, qty }\`: set the quantity; \`qty <= 0\` removes the line; unknown skus change nothing.
- \`{ type: "remove", sku }\`.
- Quantities are capped at **99** for every action. Unknown actions return \`lines\` unchanged. Never mutate inputs.`,
      requirements: ["Merge by sku", "Cap at 99", "0 or less removes", "Immutable"],
      input: `cartReducer([], { type: "add", item: { sku: "A", unitPriceCents: 100 } })`,
      expectedOutput: `[{ sku: "A", unitPriceCents: 100, qty: 1 }]`,
      starter: `function cartReducer(lines, action) {
  if (action.type === "add") {
    return [...lines, { ...action.item, qty: action.qty ?? 1 }];
  }
  return lines;
}
`,
      hints: [
        "Write a `clampQty` helper: `Math.min(99, Math.max(0, q))`.",
        "For `add`, check `lines.some((l) => l.sku === action.item.sku)` and `map` to update the match.",
        "For `setQty`, clamp first; if the result is 0, `filter` the line out.",
      ],
      tests: [
        { description: "adding twice merges", call: `[{ type: "add", item: { sku: "A", unitPriceCents: 100 } }, { type: "add", item: { sku: "A", unitPriceCents: 100 }, qty: 2 }].reduce(cartReducer, [])`, expected: [{ sku: "A", unitPriceCents: 100, qty: 3 }] },
        { description: "different items keep order", call: `[{ type: "add", item: { sku: "A", unitPriceCents: 100 } }, { type: "add", item: { sku: "B", unitPriceCents: 50 } }].reduce(cartReducer, []).map((l) => l.sku)`, expected: ["A", "B"] },
        { description: "setQty and remove at 0", call: `[{ type: "add", item: { sku: "A", unitPriceCents: 1 } }, { type: "add", item: { sku: "B", unitPriceCents: 1 } }, { type: "setQty", sku: "A", qty: 5 }, { type: "setQty", sku: "B", qty: 0 }].reduce(cartReducer, [])`, expected: [{ sku: "A", unitPriceCents: 1, qty: 5 }] },
        { description: "quantity capped at 99", call: `cartReducer([{ sku: "A", qty: 1 }], { type: "setQty", sku: "A", qty: 500 })`, expected: [{ sku: "A", qty: 99 }] },
        { description: "add respects the cap", call: `cartReducer([{ sku: "A", qty: 98 }], { type: "add", item: { sku: "A" }, qty: 5 })`, expected: [{ sku: "A", qty: 99 }], hidden: true },
        { description: "remove and unknown sku", call: `[{ type: "remove", sku: "A" }, { type: "setQty", sku: "Z", qty: 3 }].reduce(cartReducer, [{ sku: "A", qty: 1 }, { sku: "B", qty: 2 }])`, expected: [{ sku: "B", qty: 2 }], hidden: true },
        { description: "does not mutate input", call: `(() => { const lines = [{ sku: "A", qty: 1 }]; cartReducer(lines, { type: "add", item: { sku: "A" } }); cartReducer(lines, { type: "setQty", sku: "A", qty: 7 }); return lines[0].qty === 1 && lines.length === 1; })()`, expected: true, hidden: true },
      ],
      solution: `const clampQty = (q) => Math.min(99, Math.max(0, q));

function cartReducer(lines, action) {
  switch (action.type) {
    case "add": {
      const qty = action.qty ?? 1;
      if (!lines.some((l) => l.sku === action.item.sku)) {
        return [...lines, { ...action.item, qty: clampQty(qty) }];
      }
      return lines.map((l) => (l.sku === action.item.sku ? { ...l, qty: clampQty(l.qty + qty) } : l));
    }
    case "setQty": {
      const qty = clampQty(action.qty);
      if (qty === 0) return lines.filter((l) => l.sku !== action.sku);
      return lines.map((l) => (l.sku === action.sku ? { ...l, qty } : l));
    }
    case "remove":
      return lines.filter((l) => l.sku !== action.sku);
    default:
      return lines;
  }
}`,
      explanation: "All quantity changes go through `clampQty`, so the cap cannot be bypassed by any action. `map` and `filter` create new arrays and the spread creates new line objects, so the original lines are never modified. Setting the quantity of a sku that is not in the cart simply maps over lines without a match.",
    },
    {
      kind: "code",
      id: "cart-ex-allocate",
      title: "Allocate cents proportionally",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`allocate(total, weights)\` that splits a non-negative integer \`total\` into integers proportional to non-negative integer \`weights\`, **summing exactly to \`total\`**. Use the largest-remainder method:

1. \`share = floor(total * w / sumW)\`.
2. Give one extra unit to the shares with the largest remainders \`(total * w) % sumW\` until the sum equals \`total\`; ties go to the lower index.

If every weight is 0, split equally (treat all weights as 1).`,
      requirements: ["Integer results", "Exact sum", "Largest remainder first, ties to lower index", "All-zero weights split equally"],
      input: "allocate(1000, [1, 1, 1])",
      expectedOutput: "[334, 333, 333]",
      starter: `function allocate(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => Math.round((total * w) / sum));
}
`,
      hints: [
        "Compute integer remainders with `%` instead of using fractional parts of floats.",
        "Sort an array of `{ index, remainder }` by remainder descending, then index ascending.",
        "The number of extra units is `total - sum(floors)`; it is always less than `weights.length`.",
      ],
      tests: [
        { description: "three equal parts", call: `allocate(1000, [1, 1, 1])`, expected: [334, 333, 333] },
        { description: "exact proportions", call: `allocate(100, [50, 30, 20])`, expected: [50, 30, 20] },
        { description: "remainder goes to the largest fraction", call: `allocate(10, [1, 2])`, expected: [3, 7] },
        { description: "all-zero weights split equally", call: `allocate(5, [0, 0])`, expected: [3, 2] },
        { description: "zero total", call: `allocate(0, [1, 2])`, expected: [0, 0], hidden: true },
        { description: "single weight gets everything", call: `allocate(7, [3])`, expected: [7], hidden: true },
        { description: "one unit, ties to first", call: `allocate(1, [1, 1, 1])`, expected: [1, 0, 0], hidden: true },
        { description: "sum is always exact", call: `allocate(1310, [1350, 2598, 999]).reduce((a, b) => a + b, 0)`, expected: 1310, hidden: true },
      ],
      solution: `function allocate(total, weights) {
  const w = weights.every((x) => x === 0) ? weights.map(() => 1) : weights;
  const sumW = w.reduce((a, b) => a + b, 0);
  const shares = w.map((x) => Math.floor((total * x) / sumW));
  const order = w
    .map((x, index) => ({ index, remainder: (total * x) % sumW }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  let left = total - shares.reduce((a, b) => a + b, 0);
  for (let k = 0; k < left; k++) shares[order[k].index] += 1;
  return shares;
}`,
      explanation: "Flooring can only lose less than one unit per share, so the leftover is smaller than the number of shares and the loop never runs past the array. Using integer remainders keeps the ordering exact (no floating-point fractional parts), and the secondary sort key makes ties deterministic. The starter's independent rounding fails `[1, 1, 1]` because 333 × 3 = 999.",
    },
    {
      kind: "code",
      id: "cart-ex-price",
      title: "The pricing engine",
      difficulty: "hard",
      language: "javascript",
      prompt: `Using the provided \`CART\` and \`RULES\`, implement \`priceCart(lines, rules, taxBps)\` returning \`{ subtotal, discount, taxable, tax, total, applied }\` (all cents).

Process \`rules\` **in order**, tracking a per-line net amount (starting at \`unitPriceCents * qty\`):

- \`bogo\` (\`sku, buy, get\`): \`Math.floor(qty / (buy + get)) * get * unitPriceCents\` for that line (0 if the sku is not in the cart); also reduce that line's net amount.
- \`percent\` (\`percent\`, optional \`category\`): \`Math.round(eligibleNet * percent / 100)\` where \`eligibleNet\` sums the net amounts of lines in the category (all lines if no category).
- \`fixed\` (\`amountCents, minSubtotal\`): applies only if \`subtotal >= minSubtotal\`.

Cap each rule's amount at \`subtotal - discountSoFar\`. Add the rule's \`id\` to \`applied\` only if its (capped) amount is > 0. \`taxable = subtotal - discount\`, \`tax = Math.round(taxable * taxBps / 10000)\`, \`total = taxable + tax\`.`,
      requirements: ["Rules applied in order", "BOGO reduces line net before percentages", "Discount capped", "Tax after discount, rounded once"],
      input: "priceCart(CART, [RULES.teaDeal, RULES.home10, RULES.save5], 825)",
      expectedOutput: `{ subtotal: 4947, discount: 1310, taxable: 3637, tax: 300, total: 3937, applied: ["TEA3FOR2", "HOME10", "SAVE5"] }`,
      starter: `${CART_SRC}

function priceCart(lines, rules, taxBps) {
  const subtotal = lines.reduce((s, l) => s + l.unitPriceCents * l.qty, 0);
  return { subtotal, discount: 0, taxable: subtotal, tax: 0, total: subtotal, applied: [] };
}
`,
      hints: [
        "Keep `const net = new Map(lines.map((l) => [l.sku, l.unitPriceCents * l.qty]))`.",
        "Compute `amount` per rule in a branch per type, then `amount = Math.min(amount, subtotal - discount)`.",
        "Tax: `Math.round((taxable * taxBps) / 10000)`.",
      ],
      tests: [
        { description: "no rules, tax only", call: `priceCart(CART, [], 825)`, expected: { subtotal: 4947, discount: 0, taxable: 4947, tax: 408, total: 5355, applied: [] } },
        { description: "all three rules", call: `priceCart(CART, [RULES.teaDeal, RULES.home10, RULES.save5], 825)`, expected: { subtotal: 4947, discount: 1310, taxable: 3637, tax: 300, total: 3937, applied: ["TEA3FOR2", "HOME10", "SAVE5"] } },
        { description: "fixed discount needs the minimum subtotal", call: `priceCart(CART.slice(0, 1), [RULES.save5], 0)`, expected: { subtotal: 1350, discount: 0, taxable: 1350, tax: 0, total: 1350, applied: [] } },
        { description: "whole-cart percent sees BOGO-reduced net", call: `priceCart(CART, [RULES.teaDeal, { id: "ALL20", type: "percent", percent: 20 }], 0)`, expected: { subtotal: 4947, discount: 1349, taxable: 3598, tax: 0, total: 3598, applied: ["TEA3FOR2", "ALL20"] } },
        { description: "discount is capped at the subtotal", call: `priceCart([{ sku: "PEN", category: "office", unitPriceCents: 300, qty: 1 }], [{ id: "BIG", type: "fixed", amountCents: 1000, minSubtotal: 0 }], 1000)`, expected: { subtotal: 300, discount: 300, taxable: 0, tax: 0, total: 0, applied: ["BIG"] }, hidden: true },
        { description: "six teas give two free", call: `priceCart([{ sku: "TEA", category: "grocery", unitPriceCents: 450, qty: 6 }], [RULES.teaDeal], 0).discount`, expected: 900, hidden: true },
        { description: "BOGO for a sku not in the cart does not apply", call: `priceCart(CART.slice(1), [RULES.teaDeal], 0).applied`, expected: [], hidden: true },
      ],
      solution: `${CART_SRC}

function priceCart(lines, rules, taxBps) {
  const subtotal = lines.reduce((s, l) => s + l.unitPriceCents * l.qty, 0);
  const net = new Map(lines.map((l) => [l.sku, l.unitPriceCents * l.qty]));
  let discount = 0;
  const applied = [];

  for (const rule of rules) {
    let amount = 0;
    if (rule.type === "bogo") {
      const line = lines.find((l) => l.sku === rule.sku);
      if (line) {
        amount = Math.floor(line.qty / (rule.buy + rule.get)) * rule.get * line.unitPriceCents;
        net.set(line.sku, net.get(line.sku) - amount);
      }
    } else if (rule.type === "percent") {
      const eligible = lines
        .filter((l) => !rule.category || l.category === rule.category)
        .reduce((s, l) => s + net.get(l.sku), 0);
      amount = Math.round((eligible * rule.percent) / 100);
    } else if (rule.type === "fixed") {
      if (subtotal >= rule.minSubtotal) amount = rule.amountCents;
    }
    amount = Math.min(amount, subtotal - discount);
    if (amount > 0) {
      discount += amount;
      applied.push(rule.id);
    }
  }

  const taxable = subtotal - discount;
  const tax = Math.round((taxable * taxBps) / 10000);
  return { subtotal, discount, taxable, tax, total: taxable + tax, applied };
}`,
      explanation: "The engine is a single ordered fold: each rule reads the current state (the net map and the discount so far) and contributes a capped amount. Because BOGO lowers the tea line's net amount, the later whole-cart 20 % is computed on 44.97 rather than 49.47. Tax is computed once from the integer taxable amount with integer basis points, so the only rounding is the documented `Math.round`.",
    },
  ],

  quiz: [
    {
      id: "cart-q-bogo",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "With a \"buy 2, get 1 free\" rule on a 4.50 item, how much discount does a quantity of 5 earn?",
      options: ["4.50", "9.00", "7.50", "0.00"],
      answer: 0,
      optionNotes: [null, "Two free items need six in the cart (two complete groups of three).", "Discounts are whole free items, not a percentage.", "Five contains one complete group of three."],
      explanation: "`Math.floor(5 / (2 + 1)) * 1 = 1` free item, so 4.50.",
    },
    {
      id: "cart-q-order",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Applying \"10 % off\" then \"5.00 off\" to a 100.00 cart gives the same total as applying them in the opposite order.",
      answer: false,
      explanation: "10 % then 5.00: 100 → 90 → 85. 5.00 then 10 % (on the reduced amount): 100 → 95 → 85.50. Rule order must be explicit.",
    },
    {
      id: "cart-q-cap",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A 3.00 cart with a 10.00 coupon shows a total of -7.00. What is the fix?",
      options: ["Use `Math.abs` on the total", "Cap each discount at `subtotal - discountSoFar`", "Round the discount", "Apply the coupon after tax"],
      answer: 1,
      optionNotes: ["That would charge 7.00 for a 3.00 cart.", null, "Rounding does not change a 10.00 coupon.", "The total would still go negative."],
      explanation: "Capping keeps the cumulative discount at most the subtotal, so the payable amount bottoms out at 0.",
    },
    {
      id: "cart-q-alloc",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "You must show each line's share of a 10.00 cart discount on the invoice. Which approaches guarantee the shares sum to exactly 10.00? (Select all that apply)",
      options: ["Round each proportional share with `Math.round`", "Largest-remainder allocation in cents", "Floor every share and add the leftover cents to the last line", "Use `toFixed(2)` on each float share"],
      answers: [1, 2],
      explanation: "Both largest-remainder and \"floor plus leftover to one line\" sum exactly; largest-remainder is fairer. Independent rounding (with `Math.round` or `toFixed`) can sum to 9.99 or 10.01.",
    },
    {
      id: "cart-q-bps",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "A sales tax rate of 7.5 % expressed in basis points is …? (number)",
      accepted: ["750"],
      explanation: "1 % = 100 basis points, so 7.5 % = 750 bp.",
    },
  ],

  recap: [
    "Lines merge by sku; all quantity changes are clamped by one helper; 0 removes.",
    "Promotions are data (type + parameters), evaluated in a defined order by one handler per type.",
    "BOGO reduces the line's net amount; later percentage rules see the reduced amount.",
    "Cap discounts at the remaining payable amount; record which rules applied.",
    "Tax in basis points, rounded once; allocate cart-level amounts with the largest-remainder method.",
    "The server recomputes prices with the same engine; client totals are previews.",
  ],

  flashcards: [
    { id: "cart-fc-bogo", kind: "syntax", front: "Free items for buy X get Y?", back: "`Math.floor(qty / (X + Y)) * Y`" },
    { id: "cart-fc-bps", kind: "definition", front: "Basis point?", back: "0.01 %. 8.25 % = 825 bp; tax = `Math.round(amount * bps / 10000)`." },
    { id: "cart-fc-lrm", kind: "concept", front: "Largest-remainder allocation?", back: "Floor every proportional share, then give leftover units to the shares with the largest remainders so the parts sum exactly to the whole." },
    { id: "cart-fc-trust", kind: "mistake", front: "Why recompute the cart total on the server?", back: "Client values can be edited; only server-side prices from the catalogue and rules are authoritative." },
  ],

  references: [
    { label: "MDN: Math.round()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/round" },
    { label: "MDN: Intl.NumberFormat", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat" },
    { label: "MDN: Window.sessionStorage", url: "https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage" },
    { label: "MDN: ARIA live regions", url: "https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/ARIA_Live_Regions" },
  ],
};

export default shoppingCart;
