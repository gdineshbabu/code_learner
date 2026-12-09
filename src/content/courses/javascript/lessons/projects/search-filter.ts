import type { Lesson } from "@/types/content";

const PRODUCTS_SRC = `const PRODUCTS = [
  { id: 1, name: "Café Crème Mug", category: "kitchen", price: 12, inStock: true, tags: ["coffee", "ceramic"] },
  { id: 2, name: "Espresso Machine", category: "kitchen", price: 249, inStock: false, tags: ["coffee", "appliance"] },
  { id: 3, name: "Desk Lamp", category: "office", price: 39, inStock: true, tags: ["light", "led"] },
  { id: 4, name: "Ergonomic Chair", category: "office", price: 189, inStock: true, tags: ["seating"] },
  { id: 5, name: "Crème Brûlée Torch", category: "kitchen", price: 29, inStock: true, tags: ["dessert"] },
  { id: 6, name: "Noise-Cancelling Headphones", category: "audio", price: 199, inStock: true, tags: ["music", "travel"] },
  { id: 7, name: "Bluetooth Speaker", category: "audio", price: 59, inStock: false, tags: ["music"] },
  { id: 8, name: "Coffee Grinder", category: "kitchen", price: 45, inStock: true, tags: ["coffee"] },
];`;

const searchFilter: Lesson = {
  slug: "project-search-and-filtering",
  title: "Project: Product Search and Filtering",
  level: "intermediate",
  minutes: 75,
  summary: "Build a product catalogue with accent-insensitive search, multi-facet filters with live counts, sorting, pagination, URL state and a debounced search box.",
  objectives: [
    "Normalise text so search ignores case and diacritics",
    "Combine search, facets and ranges into one pure query pipeline",
    "Compute disjunctive facet counts like real e-commerce sites",
    "Sort without mutating data and paginate with clamped page numbers",
    "Keep search state in the URL and debounce expensive work",
  ],
  keyConcepts: ["Unicode normalisation", "Diacritics", "Tokenised AND search", "Facets", "Disjunctive faceting", "Stable sort", "Pagination", "URLSearchParams", "Debounce"],

  what: `A product catalogue page like the ones on every shop: a search box, filter checkboxes in a sidebar with counts next to each option, a sort dropdown and numbered pages.

Requirements:

- Search matches **name and tags**, ignoring case and accents: \`creme\` finds *Crème Brûlée Torch*; multiple words must **all** match.
- Filters: categories (any of the selected), price range, "in stock only".
- Each filter option shows how many results it would produce: **facet counts**.
- Sort by relevance (original order), price (asc/desc) or name.
- Paginate results; out-of-range pages clamp to the last page.
- The URL reflects the current search, so it can be shared and survives reloads.
- Typing in the search box does not run a search on every keystroke.`,

  why: `Search and filtering is where data-heavy UIs either feel instant and trustworthy or confusing and slow. Typical production bugs this project prevents:

- Users type \`resume\` and do not find *Résumé Template* because accents were not normalised.
- Selecting a category makes all other categories show \`(0)\`, so users cannot see what switching would give them: a facet-count bug.
- Sorting mutates the source array, so "relevance" order is lost forever after the first sort.
- Page 7 of 3 shows an empty page after a filter change.
- The back button and shared links lose the user's search because it only lived in memory.

The same pipeline (normalise → match → filter → count → sort → paginate) appears in admin tables, log viewers and server-side search APIs.`,

  how: `Everything is a **pure function of (data, state)**:

\`\`\`text
URL ⇄ state { query, categories, minPrice, maxPrice, inStockOnly, sort, page }
                  │
products ─► search(query) ─► filter(facets) ─► sort ─► paginate ─► page of results
                  │                 └────► facet counts (each facet ignores its own selection)
\`\`\`

- **Normalisation** happens once per product (precomputed search text) and once per query.
- **Filters** are predicates combined with AND across facets and OR within a facet.
- **Facet counts** for a facet are computed with all *other* filters applied.
- **Sorting** works on a copy (\`toSorted\` or \`[...arr].sort\`).
- **State** is serialised to the query string with \`URLSearchParams\`; the input handler is debounced; the view re-renders from state.`,

  subtopics: [
    {
      title: "Step 1: Normalising text",
      body: `\`"Crème".toLowerCase()\` is still \`"crème"\`. Unicode normalisation form **NFD** decomposes \`è\` into \`e\` + a combining grave accent (U+0300); removing combining marks with \`/\\p{Diacritic}/gu\` (or the range \`[\\u0300-\\u036f]\`) leaves plain \`e\`:

\`\`\`js
const normalize = (s) => s.normalize("NFD").replace(/\\p{Diacritic}/gu, "").toLowerCase().trim();
normalize("Crème Brûlée"); // "creme brulee"
\`\`\`

Apply the same function to the query **and** to the searchable text, and precompute the product side once instead of on every keystroke.`,
    },
    {
      title: "Step 2: Matching multiple words",
      body: `Split the normalised query on whitespace and require **every** term to appear somewhere in the product's searchable text (\`name + " " + tags\`). This is AND semantics, which is what users expect from a filter-style search: adding words narrows results. An empty query matches everything. For ranking you can later score matches (name match > tag match, prefix match > substring match) and sort by score when the sort is "relevance".`,
    },
    {
      title: "Step 3: Facets and disjunctive counts",
      body: `Within one facet, selections are **OR** (kitchen *or* office); across facets they are **AND** (category *and* price *and* availability).

The count next to "Office (2)" must answer *"how many results would I get if I also ticked Office?"*. If you computed counts from the already category-filtered results, every unselected category would show 0. The fix, called **disjunctive faceting**, is to compute each facet's counts with **all filters except that facet's own selection** applied.`,
    },
    {
      title: "Step 4: Sorting and pagination",
      body: `\`Array.prototype.sort\` sorts **in place**. Sorting the source array destroys the original "relevance" order and can surprise other code holding the array. Use \`toSorted\` (ES2023) or copy first. Since ES2019, \`sort\` is required to be **stable**, so items with equal prices keep their relative order.

Pagination is \`slice((page - 1) * size, page * size)\`. Compute \`totalPages = Math.max(1, Math.ceil(total / size))\` and clamp the requested page into \`[1, totalPages]\`, because filters can shrink the result set while the user is on a late page.`,
    },
    {
      title: "Step 5: URL state and debouncing",
      body: `\`URLSearchParams\` builds and parses query strings with correct encoding, including repeated keys for multi-select (\`category=kitchen&category=office\`). Update the URL with \`history.replaceState\` while typing (no history spam) and \`pushState\` for deliberate changes like page navigation. Listen to \`popstate\` to restore state on back/forward.

Debounce the search input (wait until the user pauses typing for ~200 ms) so filtering a large list, or calling a search API, happens once per pause instead of once per keystroke. Debounce itself is covered in depth in the Performance module.`,
    },
  ],

  syntax: {
    body: "The query state and the functions that consume it:",
    code: {
      language: "javascript",
      code: `const state = {
  query: "creme",
  categories: ["kitchen"],      // OR within the facet
  minPrice: 0, maxPrice: 100,   // inclusive range
  inStockOnly: true,
  sort: "price-asc",            // "relevance" | "price-asc" | "price-desc" | "name"
  page: 1, pageSize: 12,
};

searchProducts(products, state.query);      // → matching products
queryProducts(products, state);             // → { ids, total, page, totalPages }
facetCounts(products, state);               // → { category: { kitchen: 4, … }, availability: { … } }`,
    },
  },

  examples: [
    {
      id: "search-normalize",
      title: "Accent- and case-insensitive multi-word search",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `${PRODUCTS_SRC}

const normalize = (s) => s.normalize("NFD").replace(/\\p{Diacritic}/gu, "").toLowerCase().trim();

// Precompute once, not on every keystroke
const index = PRODUCTS.map((p) => ({ product: p, text: normalize(p.name + " " + p.tags.join(" ")) }));

function search(query) {
  const terms = normalize(query).split(/\\s+/).filter(Boolean);
  return index.filter(({ text }) => terms.every((t) => text.includes(t))).map(({ product }) => product.name);
}

console.log(normalize("  Crème BRÛLÉE "));
console.log(search("creme"));
console.log(search("COFFEE"));
console.log(search("coffee   grinder"));
console.log(search("").length);`,
      expectedOutput: `creme brulee
[ 'Café Crème Mug', 'Crème Brûlée Torch' ]
[ 'Café Crème Mug', 'Espresso Machine', 'Coffee Grinder' ]
[ 'Coffee Grinder' ]
8`,
      explanation: "NFD splits accented letters into base letter + combining mark, and the `\\p{Diacritic}` Unicode property escape (requires the `u` flag) removes the marks. Splitting the query into terms and requiring `every` term gives AND semantics; an empty query has no terms, and `every` on an empty array is `true`, so everything matches.",
    },
    {
      id: "search-facets",
      title: "Facet filters and disjunctive counts",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `${PRODUCTS_SRC}

const byCategory = (cats) => (p) => cats.length === 0 || cats.includes(p.category);
const byStock = (only) => (p) => !only || p.inStock;

function countBy(items, key) {
  const counts = {};
  for (const item of items) counts[key(item)] = (counts[key(item)] ?? 0) + 1;
  return counts;
}

const state = { categories: ["office"], inStockOnly: true };

// Results: every filter applies
const results = PRODUCTS.filter(byCategory(state.categories)).filter(byStock(state.inStockOnly));
console.log("results:", results.map((p) => p.name));

// WRONG: counting categories from the results
console.log("naive counts:", countBy(results, (p) => p.category));

// RIGHT: each facet ignores its own selection
console.log("category counts:", countBy(PRODUCTS.filter(byStock(state.inStockOnly)), (p) => p.category));
console.log("stock counts:", countBy(PRODUCTS.filter(byCategory(state.categories)), (p) => (p.inStock ? "in" : "out")));`,
      expectedOutput: `results: [ 'Desk Lamp', 'Ergonomic Chair' ]
naive counts: { office: 2 }
category counts: { kitchen: 3, office: 2, audio: 1 }
stock counts: { in: 2 }`,
      explanation: "With naive counting, the sidebar would hide Kitchen and Audio entirely once Office is ticked. Disjunctive counts tell the user that ticking Kitchen would add 3 in-stock items. The stock facet shows `{ in: 2 }` because both office products are in stock; with nothing to toggle, a UI would show the out-of-stock option as `(0)`.",
    },
    {
      id: "search-sort-page",
      title: "Non-mutating sort and clamped pagination",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `${PRODUCTS_SRC}

const SORTS = {
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  name: (a, b) => a.name.localeCompare(b.name),
};

function sortProducts(items, sort) {
  return SORTS[sort] ? [...items].sort(SORTS[sort]) : items; // copy, never sort the source
}

function paginate(items, page, pageSize) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  return { items: items.slice((current - 1) * pageSize, current * pageSize), page: current, totalPages };
}

const sorted = sortProducts(PRODUCTS, "price-desc");
console.log(sorted.slice(0, 3).map((p) => p.price));
console.log(PRODUCTS[0].name); // source order untouched

const result = paginate(sorted, 9, 3); // user was on page 9, now only 3 pages exist
console.log(result.page, "/", result.totalPages, result.items.map((p) => p.id));
console.log(paginate([], 1, 3));`,
      expectedOutput: `[ 249, 199, 189 ]
Café Crème Mug
3 / 3 [ 5, 1 ]
{ items: [], page: 1, totalPages: 1 }`,
      explanation: "A lookup table of comparators keeps sorting declarative; unknown sort keys keep relevance order. Copying before sorting keeps the source intact. Pagination clamps the page so a filter change never leaves the user on a page that does not exist, and an empty result still reports one (empty) page, which avoids \"page 1 of 0\".",
    },
    {
      id: "search-url",
      title: "Keeping search state in the URL",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function toQueryString(state) {
  const params = new URLSearchParams();
  if (state.query) params.set("q", state.query);
  for (const c of state.categories) params.append("category", c);
  if (state.sort !== "relevance") params.set("sort", state.sort);
  if (state.page > 1) params.set("page", String(state.page));
  return params.toString();
}

function fromQueryString(search) {
  const params = new URLSearchParams(search);
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  return {
    query: params.get("q") ?? "",
    categories: params.getAll("category"),
    sort: params.get("sort") ?? "relevance",
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

const qs = toQueryString({ query: "crème brûlée", categories: ["kitchen", "office"], sort: "price-asc", page: 2 });
console.log(qs);
console.log(fromQueryString("?" + qs));
console.log(fromQueryString("?page=-4&sort=name"));`,
      expectedOutput: `q=cr%C3%A8me+br%C3%BBl%C3%A9e&category=kitchen&category=office&sort=price-asc&page=2
{ query: 'crème brûlée', categories: [ 'kitchen', 'office' ], sort: 'price-asc', page: 2 }
{ query: '', categories: [], sort: 'name', page: 1 }`,
      explanation: "`URLSearchParams` percent-encodes UTF-8 and encodes spaces as `+`, and decodes both on the way back. Repeated keys model multi-select facets (`getAll`). Defaults are omitted from the URL to keep links short, and parsing validates untrusted input: a hand-edited `page=-4` becomes page 1.",
    },
    {
      id: "search-debounce",
      title: "Debouncing the search box",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

let searches = 0;
const runSearch = debounce((q) => {
  searches++;
  console.log("search:", q);
}, 40);

// Simulate a user typing one character every 10 ms, pausing, then typing more
["c", "cr", "cre", "crem", "creme"].forEach((q, i) => setTimeout(() => runSearch(q), i * 10));
setTimeout(() => runSearch("creme b"), 200);

await new Promise((r) => setTimeout(r, 320));
console.log("searches run:", searches);`,
      expectedOutput: `search: creme
search: creme b
searches run: 2`,
      explanation: "Each keystroke cancels the pending timer and starts a new one, so the search only runs after a 40 ms pause. Seven input events produce two searches. With a real API this also cuts request volume dramatically; combine it with latest-request-wins (from the weather project) because debounced requests can still overlap.",
    },
    {
      id: "search-dom",
      title: "Real-world: wiring state, URL and DOM",
      level: "real-world",
      language: "javascript",
      code: `import { queryProducts, facetCounts, toQueryString, fromQueryString, debounce } from "./catalog.js";
import products from "./products.json" with { type: "json" };

let state = { ...fromQueryString(location.search), pageSize: 12 };

function update(patch, { push = false } = {}) {
  state = { ...state, ...patch };
  const url = "?" + toQueryString(state);
  push ? history.pushState(null, "", url) : history.replaceState(null, "", url);
  render();
}

function render() {
  const { ids, total, page, totalPages } = queryProducts(products, state);
  const counts = facetCounts(products, state);
  document.querySelector("#count").textContent = total + " results";
  document.querySelectorAll("[data-category]").forEach((label) => {
    label.querySelector(".n").textContent = "(" + (counts.category[label.dataset.category] ?? 0) + ")";
  });
  renderGrid(ids);                     // builds cards with textContent
  renderPager(page, totalPages);
}

const search = document.querySelector("#search");
search.value = state.query;
search.addEventListener("input", debounce((e) => update({ query: e.target.value, page: 1 }), 200));
document.querySelector("#filters").addEventListener("change", (e) => {
  const categories = [...document.querySelectorAll("[name=category]:checked")].map((el) => el.value);
  update({ categories, page: 1 });     // any filter change resets to page 1
});
document.querySelector("#pager").addEventListener("click", (e) => {
  if (e.target.dataset.page) update({ page: Number(e.target.dataset.page) }, { push: true });
});
window.addEventListener("popstate", () => { state = { ...state, ...fromQueryString(location.search) }; render(); });
render();`,
      explanation: "Browser-only code. Observable behaviour: typing updates results after a short pause and the address bar shows `?q=…` without adding history entries; ticking a category resets to page 1 and updates every facet count; page clicks create history entries, so Back returns to the previous page of results; sharing the URL reproduces the exact view.",
    },
  ],

  internals: `### Unicode normalisation

Many accented characters have two encodings: a single precomposed code point (\`é\` = U+00E9) or a base letter plus a combining mark (\`e\` + U+0301). They look identical but compare unequal. \`normalize("NFC")\` composes, \`normalize("NFD")\` decomposes; after NFD, accents are separate code points with the Unicode property *Diacritic* (and general category *Mark*), so a regex can strip them. Some letters do not decompose (\`ø\`, \`ß\`, \`æ\`); production search engines add explicit folding tables, or use \`Intl.Collator(locale, { sensitivity: "base" })\` for comparisons.

### Sort stability and comparators

V8 uses **TimSort** for \`Array.prototype.sort\`, which is stable and O(n log n). A comparator must be consistent (return negative/zero/positive and be transitive); returning booleans (\`a.price > b.price\`) is a classic bug, because \`false\` and \`true\` coerce to 0 and 1, never negative. \`localeCompare\` uses ICU collation, which orders \`é\` next to \`e\` rather than after \`z\`.

### Performance budget

Filtering 10,000 products with precomputed normalised text takes on the order of a millisecond, so client-side search is fine for small catalogues. Beyond tens of thousands of items, or with fuzzy matching, move search to a server (Postgres full-text search, Elasticsearch/OpenSearch, Meilisearch) or build an inverted index, and keep the same state/URL model on the client.`,

  mistakes: [
    {
      title: "Sorting the source array",
      explanation: "`products.sort(...)` reorders the shared array in place. After choosing \"price\" once, \"relevance\" can never be restored and other modules see a reordered list.",
      wrong: { language: "javascript", code: `const visible = products.sort((a, b) => a.price - b.price);` },
      right: { language: "javascript", code: `const visible = products.toSorted((a, b) => a.price - b.price); // or [...products].sort(...)` },
    },
    {
      title: "Boolean comparators",
      explanation: "`sort((a, b) => a.price > b.price)` returns `true`/`false`, which coerce to `1`/`0`. The comparator never says \"a before b\", so results are inconsistent across engines and inputs.",
      wrong: { language: "javascript", code: `items.sort((a, b) => a.price > b.price);` },
      right: { language: "javascript", code: `items.sort((a, b) => a.price - b.price);` },
    },
    {
      title: "Counting facets from filtered results",
      explanation: "Once a category is selected, all other categories show `(0)` and users think nothing else exists. Count each facet with every filter except its own.",
    },
    {
      title: "Not resetting or clamping the page",
      explanation: "If the user is on page 5 and a new filter leaves 2 pages, an unclamped slice renders an empty page. Reset to page 1 on filter changes and clamp anyway for URLs that point beyond the end.",
    },
  ],

  bestPractices: [
    "Normalise both sides of a comparison with the same function and precompute the product side.",
    "Express filters as small predicate factories and compose them; keep OR within a facet, AND across facets.",
    "Compute facet counts disjunctively so users can see what each option would yield.",
    "Never mutate source data when sorting; use `toSorted` or copy first.",
    "Treat the URL as the source of truth for shareable view state, and validate what you parse from it.",
    "Debounce input-driven searches and protect async searches against stale responses.",
  ],

  interview: [
    {
      question: "How do you make a search box ignore accents in JavaScript?",
      answer: "Normalise to NFD with `str.normalize(\"NFD\")`, which decomposes accented characters into a base letter plus combining marks, then strip the marks with `/\\p{Diacritic}/gu` (or `[\\u0300-\\u036f]`), and lowercase. Apply the same normalisation to the indexed text and the query. For comparisons and sorting, `Intl.Collator` with `sensitivity: \"base\"` treats accented and unaccented letters as equal.",
      level: "intermediate",
    },
    {
      question: "What are disjunctive facets?",
      answer: "Facets where multiple selections within the same facet are ORed. Their counts must be computed with all other active filters applied but excluding the facet's own selection; otherwise selecting one option makes every other option in that facet show zero.",
      level: "advanced",
    },
    {
      question: "Why put search state in the URL?",
      answer: "The URL is the only state that survives reloads, can be bookmarked and shared, and integrates with back/forward navigation. With `URLSearchParams` for (de)serialisation, `replaceState` for keystrokes and `pushState` for navigational changes, the UI becomes a function of the URL.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "search-ex-search",
      title: "Accent-insensitive multi-word search",
      difficulty: "easy",
      language: "javascript",
      prompt: "Using the provided `PRODUCTS`, implement `searchProducts(products, query)` that returns the **ids** of matching products in original order. A product matches when **every** whitespace-separated term of the query appears in its name or tags, ignoring case and diacritics. An empty or blank query matches every product.",
      requirements: ["Normalise with NFD and strip diacritics", "All terms must match (AND)", "Search name and tags", "Keep original order"],
      input: `searchProducts(PRODUCTS, "creme")`,
      expectedOutput: "[1, 5]",
      starter: `${PRODUCTS_SRC}

function searchProducts(products, query) {
  return products.filter((p) => p.name.includes(query)).map((p) => p.id);
}
`,
      hints: [
        "Write `normalize(s)` using `s.normalize(\"NFD\").replace(/\\p{Diacritic}/gu, \"\").toLowerCase()`.",
        "Split the normalised query with `.split(/\\s+/).filter(Boolean)` and use `terms.every(...)`.",
      ],
      tests: [
        { description: "accent-insensitive", call: `searchProducts(PRODUCTS, "creme")`, expected: [1, 5] },
        { description: "case-insensitive, matches tags", call: `searchProducts(PRODUCTS, "COFFEE")`, expected: [1, 2, 8] },
        { description: "all terms must match", call: `searchProducts(PRODUCTS, "coffee mug")`, expected: [1] },
        { description: "blank query matches all", call: `searchProducts(PRODUCTS, "   ")`, expected: [1, 2, 3, 4, 5, 6, 7, 8] },
        { description: "accented query", call: `searchProducts(PRODUCTS, "  BRÛLÉE ")`, expected: [5], hidden: true },
        { description: "terms across name and tags", call: `searchProducts(PRODUCTS, "music speaker")`, expected: [7], hidden: true },
        { description: "no match", call: `searchProducts(PRODUCTS, "xyz")`, expected: [], hidden: true },
      ],
      solution: `${PRODUCTS_SRC}

const normalize = (s) => s.normalize("NFD").replace(/\\p{Diacritic}/gu, "").toLowerCase();

function searchProducts(products, query) {
  const terms = normalize(query).split(/\\s+/).filter(Boolean);
  return products
    .filter((p) => {
      const text = normalize(p.name + " " + p.tags.join(" "));
      return terms.every((term) => text.includes(term));
    })
    .map((p) => p.id);
}`,
      explanation: "Normalising both sides with the same function makes \"BRÛLÉE\" and \"Brûlée\" both become \"brulee\". `filter(Boolean)` removes the empty strings that `split` produces for leading or trailing whitespace, and `every` over zero terms is `true`, so a blank query returns everything.",
    },
    {
      kind: "code",
      id: "search-ex-query",
      title: "Filter, sort and paginate",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`queryProducts(products, options)\` returning \`{ ids, total, page, totalPages }\`.

Options (all optional): \`categories\` (array; empty/missing = all; OR within), \`minPrice\`, \`maxPrice\` (inclusive), \`inStockOnly\`, \`sort\` (\`"price-asc"\`, \`"price-desc"\`, \`"name"\`; anything else keeps original order), \`page\` (default 1), \`pageSize\` (default 3).

\`totalPages\` is at least 1; \`page\` is clamped into \`[1, totalPages]\`. Do not mutate \`products\`.`,
      requirements: ["AND across filters, OR within categories", "Inclusive price range", "Non-mutating sort", "Clamped page"],
      input: `queryProducts(PRODUCTS, { categories: ["kitchen"], sort: "price-asc" })`,
      expectedOutput: "{ ids: [1, 5, 8], total: 4, page: 1, totalPages: 2 }",
      starter: `${PRODUCTS_SRC}

function queryProducts(products, options = {}) {
  return { ids: products.map((p) => p.id), total: products.length, page: 1, totalPages: 1 };
}
`,
      hints: [
        "Destructure with defaults: `const { categories = [], minPrice = -Infinity, maxPrice = Infinity, inStockOnly = false, sort, page = 1, pageSize = 3 } = options;`",
        "Filter once with all predicates, copy, then sort with a comparator from a lookup table.",
        "`const totalPages = Math.max(1, Math.ceil(total / pageSize))`, then clamp `page` and `slice`.",
      ],
      tests: [
        { description: "category + price sort, first page", call: `queryProducts(PRODUCTS, { categories: ["kitchen"], sort: "price-asc" })`, expected: { ids: [1, 5, 8], total: 4, page: 1, totalPages: 2 } },
        { description: "second page", call: `queryProducts(PRODUCTS, { categories: ["kitchen"], sort: "price-asc", page: 2 })`, expected: { ids: [2], total: 4, page: 2, totalPages: 2 } },
        { description: "multiple categories, in stock, price desc", call: `queryProducts(PRODUCTS, { categories: ["office", "audio"], inStockOnly: true, sort: "price-desc" })`, expected: { ids: [6, 4, 3], total: 3, page: 1, totalPages: 1 } },
        { description: "price range + name sort", call: `queryProducts(PRODUCTS, { minPrice: 40, maxPrice: 200, sort: "name", pageSize: 10 })`, expected: { ids: [7, 8, 4, 6], total: 4, page: 1, totalPages: 1 } },
        { description: "page beyond the end is clamped", call: `queryProducts(PRODUCTS, { categories: ["kitchen"], page: 99 })`, expected: { ids: [8], total: 4, page: 2, totalPages: 2 }, hidden: true },
        { description: "no results", call: `queryProducts(PRODUCTS, { categories: ["garden"] })`, expected: { ids: [], total: 0, page: 1, totalPages: 1 }, hidden: true },
        { description: "source array is not mutated", call: `(() => { const before = PRODUCTS.map((p) => p.id).join(); queryProducts(PRODUCTS, { sort: "price-desc" }); return PRODUCTS.map((p) => p.id).join() === before; })()`, expected: true, hidden: true },
      ],
      solution: `${PRODUCTS_SRC}

const SORTS = {
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  name: (a, b) => a.name.localeCompare(b.name),
};

function queryProducts(products, options = {}) {
  const {
    categories = [],
    minPrice = -Infinity,
    maxPrice = Infinity,
    inStockOnly = false,
    sort,
    page = 1,
    pageSize = 3,
  } = options;

  let items = products.filter(
    (p) =>
      (categories.length === 0 || categories.includes(p.category)) &&
      p.price >= minPrice &&
      p.price <= maxPrice &&
      (!inStockOnly || p.inStock),
  );
  if (SORTS[sort]) items = [...items].sort(SORTS[sort]);

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const ids = items.slice((current - 1) * pageSize, current * pageSize).map((p) => p.id);
  return { ids, total, page: current, totalPages };
}`,
      explanation: "Default values in destructuring make every option optional, and `-Infinity`/`Infinity` turn a missing bound into a no-op comparison. `filter` already returns a new array, but copying before `sort` makes the non-mutation explicit and safe even when no filter removed anything. Clamping after computing `totalPages` handles both negative and too-large pages.",
    },
    {
      kind: "code",
      id: "search-ex-facets",
      title: "Disjunctive facet counts",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`facetCounts(products, filters)\` where \`filters\` may contain \`query\` (string, same matching rules as \`searchProducts\`), \`categories\` (array) and \`inStockOnly\` (boolean). Return:

\`\`\`js
{
  category: { [categoryName]: count },          // all filters applied EXCEPT categories
  availability: { inStock: n, outOfStock: n },  // all filters applied EXCEPT inStockOnly
}
\`\`\`

Only include categories with a count above zero. \`availability\` always has both keys.`,
      requirements: ["Reuse accent-insensitive AND query matching", "Each facet ignores its own selection", "Category object omits zero counts"],
      input: `facetCounts(PRODUCTS, { categories: ["kitchen"] })`,
      expectedOutput: "{ category: { kitchen: 4, office: 2, audio: 2 }, availability: { inStock: 3, outOfStock: 1 } }",
      starter: `${PRODUCTS_SRC}

function facetCounts(products, filters = {}) {
  return { category: {}, availability: { inStock: 0, outOfStock: 0 } };
}
`,
      hints: [
        "Write three predicates: `matchesQuery(p)`, `matchesCategory(p)`, `matchesStock(p)`.",
        "Category counts: filter by query and stock only. Availability counts: filter by query and category only.",
        "Count categories with `counts[p.category] = (counts[p.category] ?? 0) + 1`.",
      ],
      tests: [
        { description: "no filters", call: `facetCounts(PRODUCTS, {})`, expected: { category: { kitchen: 4, office: 2, audio: 2 }, availability: { inStock: 6, outOfStock: 2 } } },
        { description: "category selection does not affect category counts", call: `facetCounts(PRODUCTS, { categories: ["kitchen"] })`, expected: { category: { kitchen: 4, office: 2, audio: 2 }, availability: { inStock: 3, outOfStock: 1 } } },
        { description: "query and stock filter", call: `facetCounts(PRODUCTS, { query: "coffee", inStockOnly: true })`, expected: { category: { kitchen: 2 }, availability: { inStock: 2, outOfStock: 1 } } },
        { description: "all three filters", call: `facetCounts(PRODUCTS, { query: "MUSIC", categories: ["audio"], inStockOnly: true })`, expected: { category: { audio: 1 }, availability: { inStock: 1, outOfStock: 1 } }, hidden: true },
        { description: "query with no matches", call: `facetCounts(PRODUCTS, { query: "nothing here" })`, expected: { category: {}, availability: { inStock: 0, outOfStock: 0 } }, hidden: true },
      ],
      solution: `${PRODUCTS_SRC}

const normalize = (s) => s.normalize("NFD").replace(/\\p{Diacritic}/gu, "").toLowerCase();

function facetCounts(products, filters = {}) {
  const { query = "", categories = [], inStockOnly = false } = filters;
  const terms = normalize(query).split(/\\s+/).filter(Boolean);

  const matchesQuery = (p) => {
    const text = normalize(p.name + " " + p.tags.join(" "));
    return terms.every((t) => text.includes(t));
  };
  const matchesCategory = (p) => categories.length === 0 || categories.includes(p.category);
  const matchesStock = (p) => !inStockOnly || p.inStock;

  const category = {};
  for (const p of products) {
    if (matchesQuery(p) && matchesStock(p)) category[p.category] = (category[p.category] ?? 0) + 1;
  }

  const availability = { inStock: 0, outOfStock: 0 };
  for (const p of products) {
    if (matchesQuery(p) && matchesCategory(p)) availability[p.inStock ? "inStock" : "outOfStock"]++;
  }
  return { category, availability };
}`,
      explanation: "Each facet's counts answer \"what would I get if I changed *this* facet?\", so that facet's own predicate is left out while every other predicate stays in. Writing the filters as separate predicates makes it easy to choose which ones apply per facet; with more facets you would loop over them and exclude one at a time.",
    },
  ],

  quiz: [
    {
      id: "search-q-normalize",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `console.log("Crème".toLowerCase() === "creme");
console.log("Crème".normalize("NFD").replace(/\\p{Diacritic}/gu, "").toLowerCase() === "creme");` },
      options: ["true, true", "false, true", "false, false", "true, false"],
      answer: 1,
      explanation: "Lowercasing does not remove accents, so the first comparison is false. NFD splits `è` into `e` + combining mark, which the regex removes.",
    },
    {
      id: "search-q-sort-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After the user picks \"Price: low to high\" once, choosing \"Relevance\" no longer restores the original order. Why?",
      code: { language: "javascript", code: `function visible(sort) {
  if (sort === "price-asc") return products.sort((a, b) => a.price - b.price);
  return products;
}` },
      options: ["The comparator is wrong", "`sort` mutates `products` in place", "`sort` is not stable", "Relevance needs `reverse()`"],
      answer: 1,
      explanation: "`Array.prototype.sort` sorts the array in place and returns the same array, so the original order is permanently lost. Use `toSorted` or copy first.",
    },
    {
      id: "search-q-facets",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Category facet counts should be computed from the results after the category filter has been applied.",
      answer: false,
      explanation: "That makes every unselected category show 0. Disjunctive facets apply all filters *except* their own.",
    },
    {
      id: "search-q-url",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which are good reasons to store the search query, filters and page in the URL? (Select all that apply)",
      options: ["Links can be shared and bookmarked", "Back/forward buttons restore previous result pages", "It makes filtering faster", "State survives a page reload"],
      answers: [0, 1, 3],
      explanation: "URL state is about persistence and navigation, not speed. Filtering cost is unchanged.",
    },
    {
      id: "search-q-pages",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "With 7 results and 3 per page, how many pages are there? (number)",
      accepted: ["3"],
      explanation: "`Math.ceil(7 / 3) = 3`: two full pages and one page with a single result.",
    },
  ],

  recap: [
    "Normalise text with NFD + diacritic removal + lowercase on both sides of a match.",
    "Multi-word queries use AND; filters use OR within a facet and AND across facets.",
    "Facet counts apply every filter except the facet's own (disjunctive faceting).",
    "Sort a copy, use numeric comparators, and clamp pages after filtering.",
    "Keep view state in the URL with URLSearchParams; debounce input-driven searches.",
  ],

  flashcards: [
    { id: "search-fc-nfd", kind: "syntax", front: "Strip accents from a string?", back: "`s.normalize(\"NFD\").replace(/\\p{Diacritic}/gu, \"\")`" },
    { id: "search-fc-disj", kind: "concept", front: "Disjunctive facet counts?", back: "Counts for a facet computed with all other filters applied but not the facet's own selection." },
    { id: "search-fc-sort", kind: "mistake", front: "Why is `arr.sort(...)` risky in a render function?", back: "It mutates the array in place; use `toSorted` or `[...arr].sort(...)`." },
    { id: "search-fc-usp", kind: "definition", front: "What does `URLSearchParams.getAll(key)` return?", back: "Every value for a repeated key, e.g. `category=a&category=b` → `[\"a\", \"b\"]`." },
  ],

  references: [
    { label: "MDN: String.prototype.normalize()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/normalize" },
    { label: "MDN: Unicode character class escape \\p{...}", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Unicode_character_class_escape" },
    { label: "MDN: Array.prototype.toSorted()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted" },
    { label: "MDN: URLSearchParams", url: "https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams" },
    { label: "MDN: History.pushState()", url: "https://developer.mozilla.org/en-US/docs/Web/API/History/pushState" },
  ],
};

export default searchFilter;
