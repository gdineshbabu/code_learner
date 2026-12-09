import type { Project } from "@/types/content";

const searchFilterApp: Project = {
  slug: "search-filter-app",
  title: "Faceted Search & Filter App",
  difficulty: "medium",
  tier: "intermediate",
  summary:
    "Build a fast faceted search over 10,000 local records — fuzzy text search, facet counts, range filters, sorting, URL state and virtualised results.",
  description: `Search UIs appear in almost every product: catalogues, admin tables, job boards. Making one *feel instant* over thousands of records is a real algorithms-and-UX exercise.

You will generate a dataset of 10,000 products (or films/books) with a seeded faker script, load it in the browser, and build a React UI with a search box, facets (category, brand, rating) that show **live counts**, a price range filter, sorting and pagination or virtualised scrolling. All filter state lives in the URL so any result set can be shared and the back button works.

The core is a pure, tested \`query(index, params)\` function backed by an **inverted index** you build yourself — the same idea that powers Elasticsearch and Postgres full-text search, at small scale.

> [!NOTE]
> Everything runs locally from a JSON file. No search service (Algolia, Elasticsearch cloud) is needed.`,
  technologies: ["React", "TypeScript", "Vite", "@faker-js/faker (seeded data)", "@tanstack/react-virtual", "Web Workers", "Vitest"],
  courses: ["react", "typescript", "javascript", "dsa"],
  objectives: [
    "Build an inverted index and intersect posting lists for multi-term search",
    "Compute facet counts that respect all *other* active filters",
    "Keep UI state in the URL with `URLSearchParams` as the single source of truth",
    "Debounce input and move heavy work off the main thread with a Web Worker",
    "Render large lists efficiently with virtualisation",
    "Measure performance with the Performance panel and `performance.now()`",
  ],
  features: [
    "Text search across name and description with prefix matching (`lam` matches `lamp`)",
    "Facets: category and brand (multi-select checkboxes with counts), minimum rating",
    "Price range filter with two linked inputs (min/max) and validation",
    "Sort by relevance, price ascending/descending, rating",
    "Highlighted matching terms in results",
    "Virtualised result list (or paginated, 24 per page) with result count and query time",
    "All state in the URL; \"Clear all\" and removable active-filter chips",
    "Empty state with suggestions (e.g. remove the most restrictive filter)",
  ],
  steps: [
    {
      title: "Generate a deterministic dataset",
      detail: `Write \`scripts/generate.ts\` using \`faker.seed(42)\` so the data is identical on every run (and therefore testable). Output \`public/products.json\` with \`id, name, description, category, brand, price, rating\`. 10,000 items is ~2–3 MB — fine for local use, and big enough that naive approaches feel slow.

\`\`\`bash
npx tsx scripts/generate.ts
\`\`\``,
    },
    {
      title: "Tokenize and build an inverted index",
      detail: `\`\`\`ts
export const tokenize = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").split(/[^a-z0-9]+/).filter(Boolean);

export function buildIndex(items: Product[]) {
  const postings = new Map<string, Set<number>>();
  items.forEach((item, i) => {
    for (const tok of new Set(tokenize(item.name + " " + item.description))) {
      if (!postings.has(tok)) postings.set(tok, new Set());
      postings.get(tok)!.add(i);
    }
  });
  const terms = [...postings.keys()].sort(); // for prefix lookup via binary search
  return { items, postings, terms };
}
\`\`\`

For prefix search, binary-search \`terms\` for the first term \`>= prefix\` and walk forward while terms start with the prefix; union their posting sets.`,
    },
    {
      title: "Implement query and relevance",
      detail: `For a multi-word query, **intersect** the matching sets for each word (AND semantics), starting with the smallest set to minimise work. Score relevance simply: +3 if a term matches the name, +1 if only in the description, +1 for exact (not prefix) match. Then apply filters and sort.

Keep \`query(index, params)\` pure: same input → same output. That makes it trivial to test and to move into a worker.`,
    },
    {
      title: "Facet counts done correctly",
      detail: `A facet's counts must reflect every active filter **except its own**; otherwise selecting \"Books\" would make every other category count 0 and the user could never multi-select.

\`\`\`ts
const base = textMatches(index, params.q);
const forCategoryCounts = applyFilters(base, { ...params, categories: [] });
const forBrandCounts = applyFilters(base, { ...params, brands: [] });
const results = applyFilters(base, params);
\`\`\`

Count with a single pass and a \`Map<string, number>\` per facet.`,
    },
    {
      title: "URL as state",
      detail: `Parse \`URLSearchParams\` into a typed \`SearchParams\` object with validation (unknown sort → default, non-numeric price → ignored). Write back with \`history.replaceState\` while typing and \`pushState\` for discrete changes (checkbox, sort) so the back button steps through meaningful states. Multi-select values use repeated keys: \`?brand=acme&brand=globex\`.`,
    },
    {
      title: "Debounce and move work to a Web Worker",
      detail: `Debounce the text input by ~150 ms. Build the index and run queries inside a worker so typing never janks:

\`\`\`ts
const worker = new Worker(new URL("./search.worker.ts", import.meta.url), { type: "module" });
worker.postMessage({ type: "query", id: ++requestId, params });
worker.onmessage = (e) => { if (e.data.id === requestId) setResult(e.data.result); }; // ignore stale replies
\`\`\`

Send back only the ids/page you need plus facet counts — not 10,000 objects.`,
    },
    {
      title: "Virtualise results and highlight matches",
      detail: `Use \`@tanstack/react-virtual\` so only ~20 rows are in the DOM regardless of result count. Highlight matches by splitting the name on the query terms and wrapping matches in \`<mark>\` — never by injecting HTML strings (XSS risk).`,
    },
    {
      title: "Measure and test",
      detail: `Display the query time (\`performance.now()\` around \`query\`) and aim for < 10 ms per query on 10k items. Write unit tests for \`tokenize\`, prefix lookup, intersection, facet counts and URL parsing, using a 20-item fixture with hand-computed expectations.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
search-filter-app/
├── scripts/generate.ts
├── public/products.json        # generated
├── src/
│   ├── search/
│   │   ├── tokenize.ts
│   │   ├── buildIndex.ts
│   │   ├── query.ts
│   │   ├── facets.ts
│   │   └── search.worker.ts
│   ├── url/params.ts
│   ├── components/             # SearchBox, Facets, PriceRange, Results, ActiveFilters
│   └── App.tsx
└── tests/
\`\`\`

### Commands

\`\`\`bash
npm create vite@latest search-filter-app -- --template react-ts
cd search-filter-app && npm install
npm install @tanstack/react-virtual
npm install -D @faker-js/faker tsx vitest
npx tsx scripts/generate.ts && npm run dev
\`\`\`

### Libraries

- **@faker-js/faker** (seeded) — realistic, reproducible data.
- **@tanstack/react-virtual** — headless list virtualisation.
- No search library: building the index yourself is the point.`,
  acceptanceCriteria: [
    "Searching `wood lamp` returns only items containing both terms (prefix matches allowed), ranked with name matches first",
    "Facet counts update with every change and exclude their own facet's filter (multi-select works)",
    "Copying the URL into a new tab reproduces the exact same results, sort and page",
    "The back button steps through filter changes but not through every keystroke",
    "Typing stays smooth (no long tasks > 50 ms on the main thread in the Performance panel)",
    "Queries over 10,000 items complete in under 10 ms (displayed in the UI)",
    "Only a small, constant number of result rows exist in the DOM while scrolling",
    "Highlighting uses `<mark>` elements and never `dangerouslySetInnerHTML`",
  ],
  testing: [
    "Unit tests: tokenize (accents, punctuation), prefix lookup at array boundaries, set intersection",
    "Facet count tests on a 20-item fixture with hand-computed expected counts",
    "URL parsing/serialisation round-trip tests, including invalid values",
    "Component test: selecting a facet updates the URL and result count",
    "Benchmark script (Vitest `bench`) for `query` on the full dataset",
  ],
  architecture: `\`\`\`text
 URL (?q=&brand=&sort=) ◀──────────▶ useSearchParams (typed)
                                          │ debounced params
                                          ▼
                          ┌──── Web Worker ─────────────────┐
 products.json ─fetch───▶ │ buildIndex → query → facets    │
                          └───────────────┬─────────────────┘
                                          │ { ids, total, facets, ms }
                                          ▼
                    Facets │ ActiveFilters │ VirtualResults
\`\`\`

| Structure | Purpose | Complexity |
|---|---|---|
| \`postings: Map<term, Set<id>>\` | term → matching items | O(1) lookup |
| sorted \`terms[]\` | prefix search | O(log n + k) |
| per-facet \`Map<value, count>\` | live counts | O(results) |`,
  challenges: [
    "Typo tolerance using Levenshtein distance ≤ 1 for terms longer than 4 characters",
    "BM25 relevance scoring instead of the simple heuristic",
    "Move search to the server: an Express or Next.js endpoint backed by PostgreSQL full-text search (`tsvector`, GIN index) and compare",
    "Persist the built index in IndexedDB so reloads skip indexing",
    "Add keyboard shortcuts (`/` focuses search) and a saved-searches feature",
  ],
  estimatedHours: 16,
};

export default searchFilterApp;
