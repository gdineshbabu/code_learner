import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson: React architecture                                                 */
/* -------------------------------------------------------------------------- */

const reactArchitecture: Lesson = {
  slug: "react-architecture",
  title: "React Architecture: Structuring Large Applications",
  level: "advanced",
  minutes: 40,
  summary: "Organise a growing React codebase by feature, enforce dependency direction between layers, and give every kind of state a clear home.",
  objectives: [
    "Compare type-based and feature-based folder structures and explain when each breaks down",
    "Define layers with a one-way dependency rule and public APIs per feature",
    "Classify state as server, URL, form, global client or local UI state and pick a tool for each",
    "Detect and remove circular dependencies and boundary violations automatically",
  ],
  keyConcepts: ["Feature-based structure", "Layers and dependency direction", "Public API (index.ts)", "State categories", "Container / presentational split", "Design system", "Circular dependencies", "Lint-enforced boundaries", "Monorepo packages"],

  what: `**React architecture** is the set of decisions about *where code lives* and *what is allowed to depend on what* in a React application: folder structure, layers, module boundaries, where each kind of state is stored, how data flows from the server to components, and how shared UI is packaged.

React itself is deliberately unopinionated: it renders components and nothing more. Routing, data fetching, state management and project layout are left to you or to a framework (Next.js, React Router in framework mode, Expo). Architecture is what keeps a codebase of 500 components as easy to change as one with 20.`,

  why: `Small apps survive any structure. Large ones fail in predictable ways:

- A \`components/\` folder with 300 files where nobody knows which are shared and which belong to one page.
- A change to the checkout breaks the admin dashboard because they share a "utils" file that grew into a god module.
- Server data duplicated into Redux, getting out of sync with the backend.
- Circular imports that cause \`undefined\` at module load time and break code splitting.
- Every team touching every folder, so reviews and ownership are impossible.

A clear architecture limits the **blast radius** of a change, lets teams own features, makes lazy loading per feature natural and lets new developers find code by asking "which feature is this?".`,

  how: `Most successful React architectures combine four ideas:

1. **Group by feature, not by file type.** Everything for "cart" (components, hooks, API calls, types, tests) lives in \`features/cart/\`. Deleting a feature means deleting a folder.
2. **Layers with one-way dependencies.** For example \`app → pages → features → entities → shared\`. A layer may import only from layers *below* it; features never import each other directly, they are composed by a page. This rules out cycles by construction.
3. **Public APIs.** Each feature exposes an \`index.ts\`; other code imports \`@/features/cart\`, never \`@/features/cart/components/CartRow\`. Internals can then change freely.
4. **State has a home by category.** Server state in a cache (TanStack Query, RTK Query, or framework loaders/Server Components), URL state in the router, form state in the form, global client state in a small store (Zustand/Redux Toolkit/context), everything else local with \`useState\`.

These rules are enforced by tooling (ESLint \`import/no-restricted-paths\`, \`eslint-plugin-boundaries\`, dependency-cruiser) rather than by code review alone.`,

  subtopics: [
    {
      title: "Type-based vs feature-based structure",
      body: `A **type-based** layout (\`components/\`, \`hooks/\`, \`services/\`, \`utils/\`) is fine for small apps but scatters each feature across many folders, so a single change touches five directories and ownership is unclear.

A **feature-based** layout co-locates by domain. Shared, domain-free code goes to \`shared/\` (UI kit, helpers, API client). Feature-Sliced Design formalises this into layers (\`app\`, \`pages\`, \`widgets\`, \`features\`, \`entities\`, \`shared\`) with strict import rules; you do not need to adopt all of it to benefit from the core idea.`,
      code: {
        language: "text",
        code: `src/
  app/                 # providers, router, global styles, entry point
  pages/               # route-level components: compose features
    checkout/
  features/
    cart/
      api/             # queries & mutations (TanStack Query hooks)
      components/
      model/           # store slice, selectors, types
      index.ts         # public API: the only allowed import path
    auth/
  entities/            # domain models shared by features (User, Product)
  shared/
    ui/                # design-system components: Button, Dialog
    lib/               # pure helpers: formatMoney, debounce
    api/               # fetch wrapper, base URL, error types`,
      },
    },
    {
      title: "Where each kind of state belongs",
      body: `| Category | Example | Recommended home |
|---|---|---|
| Server state | products, current user profile | TanStack Query / RTK Query / framework loaders or Server Components |
| URL state | filters, page number, selected tab | Router search params and path params |
| Form state | field values, validation errors | \`<form>\` + actions, or a form library |
| Global client state | theme, cart before checkout, feature flags | Context (rarely changing) or Zustand / Redux Toolkit |
| Local UI state | open/closed, hover, input draft | \`useState\` / \`useReducer\` in the component |

The most common architectural mistake is copying **server state into a global store**: it becomes a hand-written, buggy cache. The second is keeping shareable state (filters) in memory instead of the URL, which breaks reload, back button and link sharing.`,
    },
    {
      title: "Separating logic from presentation with hooks",
      body: `The old *container/presentational* split (a class container fetching data, a stateless view rendering it) is now usually expressed with **custom hooks**: \`useCartSummary()\` encapsulates queries, derived values and actions; \`<CartSummary>\` renders. Presentational components in \`shared/ui\` receive data and callbacks through props, know nothing about the API, and are easy to test and document in Storybook.

Do not split mechanically. A small component that fetches and renders is fine; extract a hook when the logic is reused, complex or needs isolated testing.`,
    },
    {
      title: "Enforcing boundaries and avoiding cycles",
      body: `Rules that are not enforced erode within weeks. Encode them:

- ESLint \`no-restricted-imports\` to forbid deep imports (\`@/features/*/*\`).
- \`eslint-plugin-boundaries\` or \`import/no-restricted-paths\` to forbid upward imports (\`shared\` → \`features\`).
- \`import/no-cycle\` or dependency-cruiser in CI to detect circular dependencies.

Circular imports are more than style: with ES modules, a module in a cycle can observe another's exports before they are initialised (TDZ errors or \`undefined\`), and cycles prevent bundlers from splitting features into separate chunks.`,
    },
    {
      title: "Scaling further: design systems, monorepos and frameworks",
      body: `As organisations grow, shared code moves into packages: a **design system** (\`@acme/ui\`) with tokens, accessible primitives (often built on Radix or React Aria) and Storybook docs; shared \`@acme/api-client\` generated from OpenAPI; and apps in a **monorepo** managed by pnpm workspaces with Turborepo or Nx for cached builds.

At the application level, react.dev recommends starting new apps with a **framework** (Next.js, React Router v7 framework mode, Expo) because routing, data loading, code splitting and server rendering are architectural concerns that are hard to retrofit. React 19's Server Components move data fetching to the server inside such frameworks; see the Next.js course for that architecture.`,
    },
  ],

  syntax: {
    body: "A feature's public API and an ESLint configuration that enforces deep-import and layer rules.",
    code: {
      language: "typescript",
      code: `// src/features/cart/index.ts: the ONLY entry point other code may import
export { CartButton } from "./components/CartButton";
export { useCart } from "./model/useCart";
export type { CartItem } from "./model/types";

// eslint.config.js (excerpt)
export default [
  {
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: ["@/features/*/*"], message: "Import from the feature's index.ts" }],
      }],
      "import/no-cycle": "error",
      "import/no-restricted-paths": ["error", {
        zones: [
          { target: "./src/shared", from: "./src/features" },   // shared must not know features
          { target: "./src/features", from: "./src/pages" },    // features must not import pages
        ],
      }],
    },
  },
];`,
    },
  },

  examples: [
    {
      id: "classify-state",
      title: "Giving each piece of state a home",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function homeFor(state) {
  if (state.fromServer) return "server cache (TanStack Query / loader)";
  if (state.shareableViaLink) return "URL search params";
  if (state.partOfForm) return "form state";
  if (state.usedBy > 1) return "global store or context";
  return "local useState";
}

const inventory = [
  { name: "product list", fromServer: true },
  { name: "search filters", shareableViaLink: true },
  { name: "checkout address", partOfForm: true },
  { name: "theme", usedBy: 40 },
  { name: "dropdown open", usedBy: 1 },
];

for (const s of inventory) console.log(s.name.padEnd(16), "→", homeFor(s));`,
      expectedOutput: `product list     → server cache (TanStack Query / loader)
search filters   → URL search params
checkout address → form state
theme            → global store or context
dropdown open    → local useState`,
      explanation: "The order of the checks is the point: ask *is it server data?* first, because that rules out most global-store usage. Only state that is client-owned, not URL-worthy, not form data and genuinely shared deserves a global store. Everything else stays local, which is also the best default for performance (smaller re-render scope).",
    },
    {
      id: "layer-check",
      title: "Checking imports against layer rules",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const LAYERS = ["app", "pages", "features", "entities", "shared"]; // top → bottom

function layerOf(path) {
  return path.split("/")[1]; // "src/features/cart/x.ts" → "features"
}

function checkImport(from, to) {
  const a = LAYERS.indexOf(layerOf(from));
  const b = LAYERS.indexOf(layerOf(to));
  if (b < a) return "✗ upward import";
  if (a === b && layerOf(from) !== "shared" && from.split("/")[2] !== to.split("/")[2]) {
    return "✗ cross-slice import";
  }
  return "✓";
}

const imports = [
  ["src/pages/checkout/Page.tsx", "src/features/cart/index.ts"],
  ["src/features/cart/CartRow.tsx", "src/shared/ui/Button.tsx"],
  ["src/shared/lib/format.ts", "src/features/cart/index.ts"],
  ["src/features/cart/useCart.ts", "src/features/auth/index.ts"],
  ["src/features/cart/useCart.ts", "src/features/cart/api.ts"],
];

for (const [from, to] of imports) console.log(checkImport(from, to), from, "→", to);`,
      expectedOutput: `✓ src/pages/checkout/Page.tsx → src/features/cart/index.ts
✓ src/features/cart/CartRow.tsx → src/shared/ui/Button.tsx
✗ upward import src/shared/lib/format.ts → src/features/cart/index.ts
✗ cross-slice import src/features/cart/useCart.ts → src/features/auth/index.ts
✓ src/features/cart/useCart.ts → src/features/cart/api.ts`,
      explanation: "This is what boundary lint rules do: map each file to a layer and slice and reject edges that point upward or sideways between slices. If `cart` needs the current user, the page composes both features (passing the user as a prop) or the user model moves down into `entities/`, so the dependency graph stays a DAG.",
    },
    {
      id: "cycle-detection",
      title: "Finding a circular dependency with DFS",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const graph = {
  "cart/index": ["cart/useCart"],
  "cart/useCart": ["shared/api", "cart/totals"],
  "cart/totals": ["cart/index"],          // imports its own barrel: cycle!
  "shared/api": [],
};

function findCycle(graph) {
  const state = {}; // undefined = unvisited, 1 = on current path, 2 = done
  const path = [];
  function visit(node) {
    if (state[node] === 1) return [...path.slice(path.indexOf(node)), node];
    if (state[node] === 2) return null;
    state[node] = 1;
    path.push(node);
    for (const dep of graph[node] ?? []) {
      const cycle = visit(dep);
      if (cycle) return cycle;
    }
    path.pop();
    state[node] = 2;
    return null;
  }
  for (const node of Object.keys(graph)) {
    const cycle = visit(node);
    if (cycle) return cycle;
  }
  return null;
}

console.log(findCycle(graph).join(" → "));
graph["cart/totals"] = ["shared/api"]; // fix: import the sibling module directly
console.log(findCycle(graph));`,
      expectedOutput: `cart/index → cart/useCart → cart/totals → cart/index
null`,
      explanation: "A depth-first search that marks nodes *on the current path* finds a back edge, which is a cycle. This particular cycle (a file inside a feature importing the feature's own `index.ts`) is the most common one in barrel-based architectures. At runtime it can make `cart/totals` see `undefined` exports or throw a TDZ `ReferenceError`. Rule of thumb: barrels are for *other* features; inside a feature, import siblings by relative path.",
    },
    {
      id: "feature-composition",
      title: "Real-world: a page composing independent features",
      level: "real-world",
      language: "tsx",
      filename: "src/pages/product/ProductPage.tsx",
      code: `import { useParams, useSearchParams } from "react-router";
import { ProductDetails, useProduct } from "@/features/catalog";
import { AddToCartButton } from "@/features/cart";
import { ReviewList } from "@/features/reviews";
import { PageLayout, Spinner, ErrorState } from "@/shared/ui";

export default function ProductPage() {
  const { productId } = useParams();                 // URL state: path
  const [params, setParams] = useSearchParams();     // URL state: ?tab=reviews
  const tab = params.get("tab") ?? "details";
  const product = useProduct(productId!);            // server state: TanStack Query inside the feature

  if (product.isPending) return <Spinner />;
  if (product.isError) return <ErrorState error={product.error} />;

  return (
    <PageLayout title={product.data.name}>
      <ProductDetails product={product.data} />
      {/* The page wires features together; cart does not import catalog */}
      <AddToCartButton productId={product.data.id} price={product.data.price} />
      <nav>
        <button onClick={() => setParams({ tab: "details" })}>Details</button>
        <button onClick={() => setParams({ tab: "reviews" })}>Reviews</button>
      </nav>
      {tab === "reviews" && <ReviewList productId={product.data.id} />}
    </PageLayout>
  );
}`,
      explanation: "The page is the composition root: it reads URL state, gets server state through the catalog feature's hook and passes plain data into the cart and reviews features, which stay unaware of each other. Each feature is imported through its public API, so it can be lazy-loaded or refactored independently. The selected tab lives in the URL, so reloading or sharing the link preserves it.",
    },
  ],

  visualization: {
    id: "react-props-flow",
    caption: "Watch data flow down from a composing parent into independent children. In a layered architecture the page plays this role: it owns the wiring, and features receive plain props instead of importing each other.",
  },

  internals: `### Why the dependency direction matters to the bundler

Bundlers (Rollup/Rolldown in Vite, webpack/Turbopack in Next.js) build a **module graph** from imports. Code splitting works by cutting that graph at dynamic \`import()\` points: everything reachable only from a lazily loaded route goes into its chunk. If \`shared/\` imports from a feature, or features import each other, the graph becomes entangled and the feature's code is pulled into the main chunk or a shared chunk, increasing initial load.

### Barrels and tree shaking

An \`index.ts\` that re-exports everything is convenient but can defeat tree shaking when modules have side effects, and in development it forces the dev server to load every re-exported module. Keep feature barrels small (the public API, not every file), mark packages \`"sideEffects": false\` when true, and avoid one giant \`shared/index.ts\`.

### Circular imports at runtime

ES modules are evaluated depth-first. In a cycle A → B → A, B runs while A is still mid-evaluation, so B's top-level code that reads A's \`const\` exports hits the **temporal dead zone** (ReferenceError) or, after CommonJS interop, sees \`undefined\`. Function declarations are hoisted and may work, which is why cycles often appear harmless until someone adds a top-level constant.

> [!NOTE]
> Architecture conventions are not React APIs and change by team. What is stable is the goal: a directed acyclic dependency graph, explicit public APIs and state stored by category.`,

  mistakes: [
    {
      title: "Copying server data into a global store",
      explanation: "Fetching in an effect and dispatching into Redux/Zustand means hand-writing caching, deduplication, refetching and invalidation, and the copy drifts from the server. Use a server-state library or framework loaders; keep the global store for client-owned state.",
      wrong: { language: "tsx", code: `useEffect(() => {\n  api.getProducts().then((p) => useStore.getState().setProducts(p));\n}, []);` },
      right: { language: "tsx", code: `const products = useQuery({ queryKey: ["products"], queryFn: api.getProducts });` },
    },
    {
      title: "Features importing each other's internals",
      explanation: "Deep imports such as `@/features/cart/components/CartRow` from the reviews feature create invisible coupling; any refactor inside `cart` breaks `reviews`. Expose what is needed through `index.ts`, or compose the features in a page.",
      wrong: { language: "typescript", code: `import { CartRow } from "@/features/cart/components/CartRow";` },
      right: { language: "typescript", code: `import { CartRow } from "@/features/cart"; // public API\n// or better: let the page render both features side by side` },
    },
    {
      title: "A shared/utils folder that becomes a dumping ground",
      explanation: "When anything without an obvious home goes to `utils`, it grows into a god module that imports from features (creating cycles) and that everyone depends on. Keep `shared/` domain-free; domain helpers live in their feature or entity.",
    },
    {
      title: "Keeping shareable view state only in memory",
      explanation: "Filters, sort order, pagination and selected tabs kept in `useState` or a store are lost on reload and cannot be shared or bookmarked, and the back button does not work. Put them in URL search params.",
      wrong: { language: "tsx", code: `const [page, setPage] = useState(1);` },
      right: { language: "tsx", code: `const [params, setParams] = useSearchParams();\nconst page = Number(params.get("page") ?? 1);` },
    },
  ],

  bestPractices: [
    "Organise by feature; keep `shared/` free of domain knowledge.",
    "Make dependencies flow one way (app → pages → features → entities → shared) and enforce it with lint rules in CI.",
    "Expose each feature through a small public `index.ts`; inside a feature, import siblings by relative path.",
    "Classify state before choosing a tool: server, URL, form, global client, local.",
    "Co-locate tests, stories and styles with the component they belong to.",
    "Prefer a framework (Next.js, React Router framework mode) for new apps so routing, data loading and splitting follow a proven architecture.",
    "Write short architecture decision records (ADRs) for choices such as the state library, so future developers know why.",
  ],

  interview: [
    {
      question: "How would you structure a large React application?",
      answer: "By feature rather than file type: `app/` for providers and routing, `pages/` that compose features, `features/<name>/` containing their components, hooks, API calls and state with a public `index.ts`, `entities/` for shared domain models and `shared/` for domain-free UI and helpers. Dependencies flow downward only, features do not import each other, and the rules are enforced with ESLint boundary and no-cycle rules. Server state lives in TanStack Query or the framework's loaders, URL state in the router, and only genuinely global client state in a small store.",
      level: "intermediate",
    },
    {
      question: "How do you decide between Context, Zustand/Redux and TanStack Query?",
      answer: "First classify the state. Data that originates on the server belongs in a server-state cache such as TanStack Query (caching, dedup, refetching, invalidation). Client-owned global state goes to Context if it changes rarely (theme, locale, current user object) or to Zustand/Redux Toolkit when it changes often or many components subscribe to parts of it, because selectors avoid re-rendering every consumer. Everything else stays local.",
      level: "intermediate",
    },
    {
      question: "Why are circular dependencies a problem in a React codebase?",
      answer: "At runtime, ES module evaluation order means a module in a cycle can read another's exports before they are initialised, producing TDZ ReferenceErrors or `undefined` that appear only in some import orders. Architecturally, cycles mean two modules cannot change or be loaded independently, and bundlers cannot split them into separate chunks. They are prevented by one-way layer rules and detected with `import/no-cycle` or dependency-cruiser.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "find-boundary-violations",
      title: "Find architecture violations",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`findViolations(imports)\`. Each import is \`{ from, to }\` with paths like \`"src/features/cart/ui/Row.tsx"\`. Layers from top to bottom are \`app, pages, features, entities, shared\` (the second path segment). Return an array of strings \`"<from> -> <to>: <reason>"\` in input order, where reason is:

- \`"upward"\` if \`to\` is in a higher layer than \`from\`;
- \`"cross-feature"\` if both are in \`features\` but different feature folders (third segment);
- \`"deep-import"\` if \`to\` is in a *different* feature than \`from\` (or \`from\` is outside features) and \`to\` is a features path that is not that feature's \`index.ts\`.

Report only the **first** matching reason per import, checked in the order above. Imports with no violation are skipped.`,
      requirements: ["Derive layer and feature from the path", "Check upward, cross-feature, deep-import in that order", "Preserve input order", "Skip valid imports"],
      input: `findViolations([{ from: "src/shared/lib/a.ts", to: "src/features/cart/index.ts" }])`,
      expectedOutput: `["src/shared/lib/a.ts -> src/features/cart/index.ts: upward"]`,
      starter: `function findViolations(imports) {
  const LAYERS = ["app", "pages", "features", "entities", "shared"];
  // For each import, compute layers and features, then apply the rules in order.
  return [];
}
`,
      hints: [
        "`const [, layer, slice] = path.split('/')` gives the layer and (for features) the feature name.",
        "Upward means `LAYERS.indexOf(toLayer) < LAYERS.indexOf(fromLayer)`.",
        "A deep import into a feature is any `to` in features whose 4th segment is not `index.ts`, unless `from` is in the same feature.",
      ],
      tests: [
        { description: "flags upward imports", call: `findViolations([{ from: "src/shared/lib/a.ts", to: "src/features/cart/index.ts" }])`, expected: ["src/shared/lib/a.ts -> src/features/cart/index.ts: upward"] },
        { description: "flags cross-feature imports", call: `findViolations([{ from: "src/features/cart/x.ts", to: "src/features/auth/index.ts" }])`, expected: ["src/features/cart/x.ts -> src/features/auth/index.ts: cross-feature"] },
        { description: "flags deep imports from pages", call: `findViolations([{ from: "src/pages/home/Page.tsx", to: "src/features/cart/ui/Row.tsx" }])`, expected: ["src/pages/home/Page.tsx -> src/features/cart/ui/Row.tsx: deep-import"] },
        { description: "allows valid imports", call: `findViolations([{ from: "src/pages/home/Page.tsx", to: "src/features/cart/index.ts" }, { from: "src/features/cart/ui/Row.tsx", to: "src/features/cart/model/store.ts" }, { from: "src/features/cart/ui/Row.tsx", to: "src/shared/ui/Button.tsx" }])`, expected: [] },
        { description: "reports only the first reason, in input order", call: `findViolations([{ from: "src/entities/user/u.ts", to: "src/features/auth/model/x.ts" }, { from: "src/features/a/x.ts", to: "src/features/b/deep/y.ts" }])`, expected: ["src/entities/user/u.ts -> src/features/auth/model/x.ts: upward", "src/features/a/x.ts -> src/features/b/deep/y.ts: cross-feature"], hidden: true },
      ],
      solution: `function findViolations(imports) {
  const LAYERS = ["app", "pages", "features", "entities", "shared"];
  const result = [];
  for (const { from, to } of imports) {
    const [, fromLayer, fromSlice] = from.split("/");
    const [, toLayer, toSlice, toFile] = to.split("/");
    let reason = null;
    if (LAYERS.indexOf(toLayer) < LAYERS.indexOf(fromLayer)) {
      reason = "upward";
    } else if (fromLayer === "features" && toLayer === "features" && fromSlice !== toSlice) {
      reason = "cross-feature";
    } else if (toLayer === "features" && !(fromLayer === "features" && fromSlice === toSlice) && toFile !== "index.ts") {
      reason = "deep-import";
    }
    if (reason) result.push(from + " -> " + to + ": " + reason);
  }
  return result;
}`,
      explanation: "Splitting the path gives `[\"src\", layer, slice, file...]`. Rule order matters: an entity importing a feature's internals is reported as `upward` because the direction is the more fundamental problem. Same-feature imports are always allowed, which is how features use their own internals. Tools like eslint-plugin-boundaries implement the same classification with configurable element types.",
    },
    {
      kind: "code",
      id: "detect-cycles",
      title: "Detect all modules involved in cycles",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`modulesInCycles(graph)\` where \`graph\` maps a module name to the array of modules it imports. Return a **sorted** array of every module that is part of at least one cycle (including a module that imports itself). Modules that only *depend on* a cycle without being in it must not be included.`,
      requirements: ["Handle self-imports", "Handle several independent cycles", "Exclude modules that merely reach a cycle", "Return names sorted alphabetically"],
      input: `modulesInCycles({ a: ["b"], b: ["c"], c: ["a"], d: ["a"] })`,
      expectedOutput: `["a", "b", "c"]`,
      starter: `function modulesInCycles(graph) {
  // Hint: a module X is in a cycle if X can reach itself by following imports.
  return Object.keys(graph).sort();
}
`,
      hints: [
        "A module is in a cycle exactly when it can reach itself through one or more edges.",
        "For each module, run a DFS/BFS starting from its direct imports and check whether it ever returns to the start.",
        "Track visited nodes per search so cycles elsewhere do not loop forever; treat missing keys as modules with no imports.",
      ],
      tests: [
        { description: "single cycle plus a dependent module", call: `modulesInCycles({ a: ["b"], b: ["c"], c: ["a"], d: ["a"] })`, expected: ["a", "b", "c"] },
        { description: "no cycles", call: `modulesInCycles({ a: ["b"], b: ["c"], c: [] })`, expected: [] },
        { description: "self-import counts", call: `modulesInCycles({ x: ["x"], y: ["x"] })`, expected: ["x"] },
        { description: "two independent cycles", call: `modulesInCycles({ a: ["b"], b: ["a"], c: ["d"], d: ["e"], e: ["c"], f: [] })`, expected: ["a", "b", "c", "d", "e"] },
        { description: "imports of unknown modules are ignored", call: `modulesInCycles({ a: ["lodash"], b: ["c"], c: ["b", "react"] })`, expected: ["b", "c"], hidden: true },
      ],
      solution: `function modulesInCycles(graph) {
  function reachesItself(start) {
    const stack = [...(graph[start] ?? [])];
    const seen = new Set();
    while (stack.length) {
      const node = stack.pop();
      if (node === start) return true;
      if (seen.has(node)) continue;
      seen.add(node);
      stack.push(...(graph[node] ?? []));
    }
    return false;
  }
  return Object.keys(graph).filter(reachesItself).sort();
}`,
      explanation: "A node lies on a cycle iff it can reach itself. Starting the search from the node's *imports* (not the node itself) makes self-imports and longer cycles work the same way, and the `seen` set stops the search from spinning in a different cycle. This is O(V·(V+E)), fine for a codebase; tools use Tarjan's strongly connected components algorithm to do it in linear time.",
    },
    {
      kind: "self-check",
      id: "design-architecture",
      title: "Design the architecture of a SaaS dashboard",
      difficulty: "hard",
      language: "text",
      prompt: "You are starting a multi-tenant analytics dashboard: login, organisation switcher, dashboards with charts and date-range filters, reports export, team member management and billing. Propose the folder structure, the layer rules, where each kind of state lives (list at least 8 concrete pieces of state) and which tools you would use. Explain how a new 'alerts' feature would be added.",
      requirements: ["Folder tree with layers and at least five features", "Explicit import rules", "A state inventory mapping each item to a home", "A walkthrough of adding a feature"],
      hints: ["Date range and selected dashboard are URL state; the current org may be part of the path (`/orgs/:orgId/...`).", "Think about which features would want to import each other and how the page composes them instead."],
      checklist: [
        "Folders are grouped by feature (auth, org-switcher, dashboards, reports, members, billing) with a shared/ UI kit",
        "Layer rules state that features cannot import each other and shared cannot import features, enforced by lint",
        "Server data (dashboards, members, invoices) is in a server-state cache, not a global store",
        "Date range, dashboard id and org id are in the URL",
        "Only genuinely global client state (theme, sidebar collapsed, maybe auth session snapshot) is in context/Zustand",
        "Adding 'alerts' touches a new feature folder, one page/route and possibly an entity, nothing else",
      ],
      solution: `src/
  app/        providers (QueryClientProvider, Router, Theme), routes with lazy pages, error boundaries
  pages/      org-dashboard, reports, members, billing, login: compose features, read URL params
  features/   auth, org-switcher, dashboards (charts, date-range-picker), reports-export, members, billing
  entities/   organisation, user, dashboard (types, formatters, small presentational cards)
  shared/     ui (design system), api (fetch client, errors), lib (dates, money), config

Rules: app → pages → features → entities → shared. No feature-to-feature imports; deep imports
forbidden (index.ts only); import/no-cycle in CI.

State inventory:
- session / current user ............. server state (query on /me), invalidated on login/logout
- organisation list .................. server state
- active orgId ....................... URL path /orgs/:orgId
- dashboard list & chart data ........ server state, key ["dashboards", orgId, range]
- date range, selected dashboard ...... URL search params (?from=&to=&d=)
- member invite form ................. form state (form + action / form library)
- export job progress ................ server state with polling (refetchInterval)
- theme, sidebar collapsed ........... Zustand store persisted to localStorage
- chart tooltip hover ................ local useState

Adding "alerts": create features/alerts (api/ queries + mutations, ui/, model/, index.ts),
add an alerts page under pages/ and a lazy route in app/, reuse entities/dashboard for references.
If the dashboard page should show an alert badge, the page renders <AlertBadge dashboardId=.../>
from the alerts feature next to the dashboard feature; neither feature imports the other.`,
      explanation: "A good answer makes dependency direction and state ownership explicit and shows that new features are additive. The URL-first handling of org, dashboard and date range makes every view linkable and reload-safe, and keeping server data in a query cache removes most of the need for a global store.",
    },
  ],

  quiz: [
    {
      id: "q-arch-state-home",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Users complain that refreshing a product list page resets their filters and they cannot share filtered views. Where should the filters live?",
      options: ["A Zustand store", "React Context", "URL search params", "localStorage"],
      answer: 2,
      optionNotes: ["A store survives navigation but not reload or sharing.", "Context is in-memory, same problem.", null, "localStorage survives reload but cannot be shared via a link and leaks across tabs."],
      explanation: "View state that should survive reload, work with the back button and be shareable belongs in the URL.",
    },
    {
      id: "q-arch-cross-feature",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In a layered feature-based architecture, the `cart` feature needs to show the logged-in user's name. What is the recommended approach?",
      options: [
        "Import `useAuth` from `@/features/auth/hooks/useAuth`",
        "Have the page (or a lower `entities/user` layer) provide the user data to the cart",
        "Copy the auth code into the cart feature",
        "Move the cart feature into `shared/`",
      ],
      answer: 1,
      explanation: "Features should not depend on each other. Either the composing page passes the data down, or the shared concept moves down a layer (entities/session) where both features can use it.",
    },
    {
      id: "q-arch-cycle",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "With ES modules, a circular import can cause a module to read another module's `const` export before it is initialised, throwing a ReferenceError.",
      answer: true,
      explanation: "Modules in a cycle are evaluated depth-first, so one runs while the other is still evaluating. Its `const`/`let` exports are in the temporal dead zone at that point.",
    },
    {
      id: "q-arch-server-state",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are **server state**? (Select all that apply)",
      options: ["The list of orders from the API", "Whether a dropdown is open", "The current user's profile loaded from /me", "The selected theme stored only in the browser"],
      answers: [0, 2],
      explanation: "Server state originates on and is owned by the server; the client holds a cached copy that can become stale. Dropdown state and a browser-only theme are client state.",
    },
    {
      id: "q-arch-lint",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Name the ESLint rule from eslint-plugin-import that reports circular dependencies (format: `import/...`).",
      accepted: ["import/no-cycle", "no-cycle"],
      explanation: "`import/no-cycle` follows imports and reports any path that returns to the current module. dependency-cruiser and Madge offer similar checks.",
    },
  ],

  recap: [
    "Group code by feature; keep `shared/` domain-free.",
    "Dependencies flow one way through layers; features are composed by pages, not by importing each other.",
    "Each feature exposes a small public API through `index.ts`.",
    "Classify state (server, URL, form, global client, local) before choosing a tool.",
    "Enforce boundaries and no-cycle rules with lint/CI, not only reviews.",
    "Frameworks bake in routing, data loading and code-splitting architecture.",
  ],

  flashcards: [
    { id: "fc-arch-feature", kind: "concept", front: "Why group by feature instead of by file type?", back: "Changes stay local to one folder, ownership is clear, features can be lazy-loaded and deleted as a unit." },
    { id: "fc-arch-layers", kind: "definition", front: "What is the dependency rule in a layered frontend?", back: "A layer may import only from layers below it (app → pages → features → entities → shared); slices in the same layer do not import each other." },
    { id: "fc-arch-state", kind: "interview", front: "Where should filters, server data and a dropdown's open flag live?", back: "Filters: URL. Server data: TanStack Query / loaders. Dropdown: local useState." },
    { id: "fc-arch-barrel", kind: "mistake", front: "Why should files inside a feature not import the feature's own index.ts?", back: "It creates a circular dependency (index → file → index), risking TDZ errors and breaking code splitting." },
  ],

  references: [
    { label: "react.dev: Creating a React app (frameworks and build tools)", url: "https://react.dev/learn/creating-a-react-app" },
    { label: "react.dev: Thinking in React", url: "https://react.dev/learn/thinking-in-react" },
    { label: "Feature-Sliced Design", url: "https://feature-sliced.design/" },
    { label: "TanStack Query: Does this replace client state?", url: "https://tanstack.com/query/latest/docs/framework/react/guides/does-this-replace-client-state" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson: Production deployment                                              */
/* -------------------------------------------------------------------------- */

const productionDeployment: Lesson = {
  slug: "production-deployment",
  title: "Production Deployment: Building, Caching, Configuring and Monitoring React Apps",
  level: "advanced",
  minutes: 40,
  summary: "Ship a React app safely: production builds, hashed assets and cache headers, SPA routing fallback, environment configuration, security headers, chunk-load failures and monitoring.",
  objectives: [
    "Explain what a production build does differently from development",
    "Configure HTTP caching for hashed assets and index.html correctly",
    "Serve a client-side-routed SPA with a correct fallback and avoid leaking secrets through build-time env vars",
    "Handle chunk-load errors after deploys and monitor errors and Web Vitals in production",
  ],
  keyConcepts: ["Production build", "Content hashing", "Cache-Control immutable", "SPA fallback", "Build-time env vars", "Runtime config", "Source maps", "CSP", "Chunk load errors", "RUM and error monitoring"],

  what: `Deploying a React app means turning source code into **optimised static files** (or a server, for frameworks with SSR) and serving them so users get the newest version quickly, reliably and securely.

For a client-rendered app built with **Vite**, \`vite build\` produces an \`index.html\` plus JavaScript and CSS files with **content hashes** in their names (\`assets/index-B4x9fQ2a.js\`). These are static files: any CDN or static host (S3 + CloudFront, Netlify, Vercel, Cloudflare Pages, nginx) can serve them. Frameworks such as Next.js or React Router (framework mode) additionally produce a server or serverless functions for SSR and Server Components; their deployment is covered in the Next.js course.

> [!INFO]
> Create React App was officially deprecated in February 2025. For new client-side apps use Vite (or Parcel/Rsbuild), or a framework.`,

  why: `Most production incidents in frontend apps are deployment problems, not React bugs:

- Users keep seeing the **old version** because \`index.html\` was cached for a day.
- Users get a **blank page** after a deploy because their cached HTML references chunks that were deleted.
- Refreshing \`/settings/profile\` returns a **404** because the server does not know about client-side routes.
- An API key in \`VITE_API_SECRET\` is visible to anyone in the bundle.
- An error only happens in production and there are no source maps or error reports to debug it.

Getting builds, caching, configuration and monitoring right makes deploys boring, which is exactly what you want.`,

  how: `A typical pipeline for a Vite React app:

1. **CI** installs with a lockfile (\`npm ci\`), runs type-check, lint and tests.
2. **Build.** \`vite build\` sets \`process.env.NODE_ENV = "production"\`, so React's production bundle is used (no dev warnings, no Strict Mode double-invocation, smaller and faster). The bundler tree-shakes, minifies, splits code at dynamic \`import()\` points and names files by content hash. \`import.meta.env.VITE_*\` values are **inlined as string literals**.
3. **Upload** \`dist/\` to a static host/CDN. Hashed files are uploaded first, then \`index.html\` (so the new HTML never references missing files). Old hashed files are kept for a while.
4. **Serve** with the right headers: hashed assets \`Cache-Control: public, max-age=31536000, immutable\`; \`index.html\` \`Cache-Control: no-cache\` (revalidate every time); a **fallback** that returns \`index.html\` for unknown non-asset paths so the client router can handle them; security headers (CSP, HSTS, \`X-Content-Type-Options\`).
5. **Observe.** Error tracking (with source maps uploaded privately), Real User Monitoring for Core Web Vitals (LCP, INP, CLS), and alerts on error-rate spikes after a release.`,

  subtopics: [
    {
      title: "Development vs production builds",
      body: `React ships two builds. The development build includes extra checks and warnings (key warnings, hook rules, prop validation for elements), component stacks and Strict Mode's double rendering and effect re-running. The production build strips all of that, so it is several times faster and smaller. **Never benchmark or ship the development build.**

Vite's dev server serves unbundled ES modules transformed on demand; \`vite build\` produces a bundled, minified output (Rollup, or the Rust-based Rolldown in recent Vite versions). Check the result locally with \`vite preview\` and analyse bundle size with \`rollup-plugin-visualizer\` or \`vite-bundle-visualizer\`.`,
    },
    {
      title: "Content hashing and HTTP caching",
      body: `Because a file's name changes whenever its content changes, hashed assets can be cached **forever**: \`Cache-Control: public, max-age=31536000, immutable\`. A new deploy produces new names, so users never get stale JS.

The one file without a hash, \`index.html\`, must **not** be cached long: use \`no-cache\` (store but revalidate with ETag each time) so users pick up the new asset references immediately. Getting these two rules backwards is the classic cause of "users see the old version" or "users download everything on every visit".`,
      code: {
        language: "text",
        code: `/index.html                    Cache-Control: no-cache
/assets/index-B4x9fQ2a.js      Cache-Control: public, max-age=31536000, immutable
/assets/vendor-Cq81Lm0d.css    Cache-Control: public, max-age=31536000, immutable
/favicon.svg                   Cache-Control: public, max-age=86400`,
      },
    },
    {
      title: "SPA fallback routing",
      body: `With client-side routing (React Router, TanStack Router) the URL \`/orders/42\` does not correspond to a file. On a full page load the server must return \`index.html\` so the router can render the right screen. Configure a **fallback/rewrite** (nginx \`try_files $uri /index.html\`, Netlify \`_redirects\`, CloudFront custom error response, Vercel \`rewrites\`).

Exclude asset and API paths from the fallback: a request for a missing \`/assets/old-chunk.js\` must return a real **404**, not \`index.html\` with status 200, otherwise the browser tries to execute HTML as JavaScript and the error is confusing.`,
    },
    {
      title: "Environment variables and runtime configuration",
      body: `In Vite, only variables prefixed \`VITE_\` are exposed, via \`import.meta.env.VITE_API_URL\`, and they are **replaced at build time** with their literal values. Consequences:

- Anything in a \`VITE_\` variable is **public**: it is in the JS bundle. Secrets (API keys with write access, DB credentials) must stay on a server or backend-for-frontend.
- Changing a value requires a rebuild. To promote the **same artifact** from staging to production, load runtime configuration instead: fetch \`/config.json\` at startup (written per environment by the deploy), or inject a \`window.__CONFIG__\` script into \`index.html\` at serve time.`,
      code: {
        language: "typescript",
        code: `// Build time: inlined into the bundle
const apiUrl = import.meta.env.VITE_API_URL;

// Runtime: one build, many environments
const config: { apiUrl: string; sentryDsn: string } = await fetch("/config.json").then((r) => r.json());`,
      },
    },
    {
      title: "Chunk load errors after deploys",
      body: `A user opens the app (old \`index.html\` and old main chunk), you deploy, and then they navigate to a lazily loaded route whose old chunk no longer exists. \`import()\` rejects with *"Failed to fetch dynamically imported module"* and the route crashes.

Mitigations, best used together:

1. Keep previous deploys' hashed assets on the CDN for days (atomic deploys on Netlify/Vercel do this).
2. Catch the failure: Vite dispatches a \`vite:preloadError\` event on \`window\`; reload the page once (guarding against loops with \`sessionStorage\`).
3. Wrap lazy routes in an error boundary that offers "A new version is available, reload".`,
      code: {
        language: "typescript",
        code: `window.addEventListener("vite:preloadError", (event) => {
  if (!sessionStorage.getItem("reloaded-after-deploy")) {
    sessionStorage.setItem("reloaded-after-deploy", "1");
    event.preventDefault();       // do not throw
    window.location.reload();     // fetch the new index.html and chunks
  }
});`,
      },
    },
    {
      title: "Monitoring: errors, source maps and Web Vitals",
      body: `Production bundles are minified, so stack traces are unreadable without **source maps**. Generate them (\`build.sourcemap: "hidden"\` produces maps without the \`//# sourceMappingURL\` comment), upload them to your error tracker (Sentry, Datadog, Bugsnag) during CI, and do not serve them publicly unless you are fine exposing your source.

React 19's \`createRoot\` accepts \`onUncaughtError\` and \`onCaughtError\` (errors caught by an error boundary) and \`onRecoverableError\` options: wire them to your error reporter. Measure real-user Core Web Vitals (LCP, INP, CLS) with the \`web-vitals\` library and tag every report with the release version so regressions can be traced to a deploy.`,
      code: {
        language: "tsx",
        code: `createRoot(document.getElementById("root")!, {
  onUncaughtError: (error, info) => reportError(error, { componentStack: info.componentStack, fatal: true }),
  onCaughtError: (error, info) => reportError(error, { componentStack: info.componentStack }),
}).render(<App />);`,
      },
    },
  ],

  syntax: {
    body: "A production-oriented Vite configuration: manual vendor chunk, hidden source maps and a bundle budget warning.",
    code: {
      language: "typescript",
      filename: "vite.config.ts",
      code: `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    sourcemap: "hidden",           // maps for the error tracker, no public reference
    chunkSizeWarningLimit: 250,    // kB: warn when a chunk grows past the budget
    rollupOptions: {
      output: {
        // keep rarely changing libraries in their own long-cached chunk
        manualChunks: { react: ["react", "react-dom"], router: ["react-router"] },
      },
    },
  },
});`,
    },
  },

  examples: [
    {
      id: "cache-headers",
      title: "Choosing Cache-Control per file",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const HASHED = /\\.[A-Za-z0-9_-]{8,}\\.(js|css|woff2|png|svg)$/; // name.HASH.ext
const HASHED_VITE = /-[A-Za-z0-9_-]{8}\\.(js|css|woff2|png|svg)$/;  // name-HASH.ext (Vite default)

function cacheControlFor(path) {
  if (path === "/" || path.endsWith(".html")) return "no-cache";
  if (path.startsWith("/assets/") && (HASHED_VITE.test(path) || HASHED.test(path))) {
    return "public, max-age=31536000, immutable";
  }
  return "public, max-age=3600";
}

for (const p of ["/index.html", "/assets/index-B4x9fQ2a.js", "/assets/logo-Dk2m9QaZ.svg", "/robots.txt", "/assets/manual.js"]) {
  console.log(p.padEnd(28), cacheControlFor(p));
}`,
      expectedOutput: `/index.html                  no-cache
/assets/index-B4x9fQ2a.js    public, max-age=31536000, immutable
/assets/logo-Dk2m9QaZ.svg    public, max-age=31536000, immutable
/robots.txt                  public, max-age=3600
/assets/manual.js            public, max-age=3600`,
      explanation: "Only files whose name contains a content hash can be cached for a year with `immutable` (the browser will not even revalidate them). `index.html` is always revalidated so a deploy takes effect on the next navigation. Files without a hash get a short TTL, since a change would otherwise not reach users for the whole cache lifetime.",
    },
    {
      id: "spa-fallback",
      title: "Resolving requests with an SPA fallback",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const files = new Set(["/index.html", "/assets/index-B4x9fQ2a.js", "/favicon.svg"]);

function resolve(path) {
  if (files.has(path)) return { status: 200, file: path };
  if (path.startsWith("/api/")) return { status: 404, file: null };       // handled by the backend, never HTML
  if (path.startsWith("/assets/") || /\\.[a-z0-9]+$/i.test(path)) {
    return { status: 404, file: null };                                    // missing static file: real 404
  }
  return { status: 200, file: "/index.html" };                             // client-side route
}

for (const p of ["/", "/orders/42", "/assets/index-B4x9fQ2a.js", "/assets/old-Zz9.js", "/logo.png", "/api/orders"]) {
  const r = resolve(p === "/" ? "/index.html" : p);
  console.log(p, "→", r.status, r.file);
}`,
      expectedOutput: `/ → 200 /index.html
/orders/42 → 200 /index.html
/assets/index-B4x9fQ2a.js → 200 /assets/index-B4x9fQ2a.js
/assets/old-Zz9.js → 404 null
/logo.png → 404 null
/api/orders → 404 null`,
      explanation: "Deep links such as `/orders/42` are served `index.html`, and React Router renders the order page. Requests that look like files (an extension, or the assets folder) get a real 404, so a stale chunk produces a clean load error that the `vite:preloadError` handler can catch, instead of HTML being parsed as JavaScript. API paths are never rewritten.",
    },
    {
      id: "bundle-budget",
      title: "Enforcing bundle-size budgets in CI",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Sizes (kB, gzip) as reported by the build
const chunks = [
  { name: "index", kb: 92, initial: true },
  { name: "react", kb: 58, initial: true },
  { name: "charts", kb: 171, initial: false },
  { name: "settings", kb: 24, initial: false },
];
const budgets = { initialTotal: 170, perLazyChunk: 150 };

function checkBudgets(chunks, budgets) {
  const failures = [];
  const initial = chunks.filter((c) => c.initial).reduce((sum, c) => sum + c.kb, 0);
  if (initial > budgets.initialTotal) failures.push("initial JS " + initial + " kB > " + budgets.initialTotal + " kB");
  for (const c of chunks) {
    if (!c.initial && c.kb > budgets.perLazyChunk) failures.push("chunk " + c.name + " " + c.kb + " kB > " + budgets.perLazyChunk + " kB");
  }
  return failures;
}

const failures = checkBudgets(chunks, budgets);
console.log(failures.length ? "FAIL" : "PASS");
failures.forEach((f) => console.log(" -", f));`,
      expectedOutput: `FAIL
 - chunk charts 171 kB > 150 kB`,
      explanation: "Initial JavaScript (150 kB here) is what blocks the first render and dominates LCP/INP on slow devices, so it gets the strictest budget. Lazy chunks only load when needed but still need a ceiling. Failing CI on budget regressions (with tools like `size-limit` or bundler reports) catches the accidental `import \"lodash\"` before users pay for it. The fix for `charts` might be lazy-loading the chart library per chart type or switching to a lighter library.",
    },
    {
      id: "docker-nginx",
      title: "Real-world: Docker multi-stage build served by nginx",
      level: "real-world",
      language: "dockerfile",
      filename: "Dockerfile",
      code: `# ---- build stage ----
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build            # outputs /app/dist

# ---- runtime stage: only static files + nginx ----
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80

# nginx.conf
# server {
#   listen 80;
#   root /usr/share/nginx/html;
#   gzip on; gzip_types text/css application/javascript image/svg+xml;
#   location /assets/ {
#     add_header Cache-Control "public, max-age=31536000, immutable";
#     try_files $uri =404;                       # missing chunk → real 404
#   }
#   location / {
#     add_header Cache-Control "no-cache";
#     add_header Content-Security-Policy "default-src 'self'; connect-src 'self' https://api.example.com";
#     try_files $uri /index.html;                 # SPA fallback
#   }
# }`,
      explanation: "The multi-stage build keeps Node and `node_modules` out of the final image (tens of MB instead of hundreds). nginx applies the two caching rules and the SPA fallback, with assets explicitly excluded from the fallback. In many teams the same `dist/` is instead uploaded to a CDN; the header and fallback rules are identical, only the configuration syntax changes.",
    },
  ],

  internals: `### What the production build changes inside React

React's packages check \`process.env.NODE_ENV\`. Bundlers replace that expression with the string \`"production"\`, and minifiers then delete the unreachable development branches (dead-code elimination). The result omits: warnings and their message strings, component stack capture, \`StrictMode\` double invocation, the extra checks in hooks, and DevTools profiling hooks (use the \`react-dom/profiling\` build if you need the Profiler in production).

### How content hashes are computed

After bundling, each chunk's final content (including the hashed names of the chunks *it* imports) is hashed. Changing one leaf module changes its chunk's hash and, transitively, the hashes of chunks that import it, up to the entry. Splitting stable vendor code (React) into its own chunk keeps its hash stable across most deploys, so returning users re-download only the app code.

### Preloading

Vite injects \`<link rel="modulepreload">\` for the entry's static imports and, for dynamic imports, a small helper that preloads a lazy chunk's dependencies in parallel when \`import()\` is called. If any of those requests fails, the helper dispatches \`vite:preloadError\`, which is why that event is the hook for deploy-skew recovery.

### Caching layers

A request can be served by the browser memory/disk cache, a service worker, the CDN edge and finally the origin. \`immutable\` tells the browser not to revalidate even on reload; \`no-cache\` means "store, but revalidate with the origin (ETag/Last-Modified) before use", which usually costs only a 304 round-trip. After a deploy, purge or let expire only the CDN's copy of \`index.html\`; hashed files never need invalidation.`,

  mistakes: [
    {
      title: "Putting secrets in VITE_ environment variables",
      explanation: "Every `import.meta.env.VITE_*` value is inlined into the JavaScript that ships to browsers. Anyone can read it in DevTools. Keep secrets on the server and call a backend that uses them.",
      wrong: { language: "typescript", code: `fetch("https://api.payments.com/charge", {\n  headers: { Authorization: "Bearer " + import.meta.env.VITE_PAYMENTS_SECRET_KEY },\n});` },
      right: { language: "typescript", code: `// The browser calls your backend; the secret lives only in server env vars\nfetch("/api/checkout", { method: "POST", body: JSON.stringify(cart) });` },
    },
    {
      title: "Caching index.html for a long time",
      explanation: "If `index.html` is cached for hours, users keep loading the old asset names after a deploy, and when old assets are removed they get a blank page. Serve `index.html` with `no-cache` and only cache hashed assets long-term.",
      wrong: { language: "text", code: `/index.html   Cache-Control: public, max-age=86400` },
      right: { language: "text", code: `/index.html   Cache-Control: no-cache\n/assets/*     Cache-Control: public, max-age=31536000, immutable` },
    },
    {
      title: "A fallback that also rewrites missing assets",
      explanation: "A catch-all rewrite to `index.html` with status 200 turns a missing JS chunk into an HTML response. The browser fails with a MIME-type or syntax error that is hard to diagnose, and chunk-error recovery never triggers. Exclude `/assets/` and file-like paths from the fallback.",
      wrong: { language: "text", code: `location / { try_files $uri /index.html; }   # also applies to /assets/*.js` },
      right: { language: "text", code: `location /assets/ { try_files $uri =404; }\nlocation / { try_files $uri /index.html; }` },
    },
    {
      title: "Deleting old assets immediately on deploy",
      explanation: "Users with the app already open still reference the previous chunks. Removing them on deploy breaks lazy navigation for every active session. Keep at least the previous release's assets available (atomic/immutable deploys), and add reload-on-chunk-error as a safety net.",
    },
  ],

  bestPractices: [
    "Build once in CI and promote the same artifact through environments; load environment-specific values at runtime.",
    "Cache hashed assets for a year with `immutable`; serve `index.html` with `no-cache`.",
    "Configure an SPA fallback for routes but return real 404s for missing assets and API paths.",
    "Never put secrets in client-side environment variables; anything in the bundle is public.",
    "Upload hidden source maps to your error tracker and tag every event with the release version.",
    "Send a strict Content-Security-Policy, HSTS and `X-Content-Type-Options: nosniff` from the host or CDN.",
    "Set bundle-size budgets and measure real-user Web Vitals; compare them per release.",
    "Keep old assets after deploys and recover from chunk-load errors with a guarded reload.",
  ],

  interview: [
    {
      question: "How would you configure caching for a Vite-built React SPA?",
      answer: "Hashed files under `/assets/` get `Cache-Control: public, max-age=31536000, immutable`, because any content change produces a new filename. `index.html` gets `no-cache` so browsers revalidate it on every load and pick up new asset names right after a deploy. Unhashed files get a short TTL. On deploy, upload assets before `index.html`, keep old assets for a while, and only invalidate the CDN's `index.html`.",
      level: "intermediate",
    },
    {
      question: "Why does refreshing a deep link return 404 on some static hosts, and how do you fix it?",
      answer: "The route exists only in the client router; the server looks for a file at that path and finds none. Configure a rewrite that serves `index.html` for non-file paths (nginx `try_files $uri /index.html`, Netlify `_redirects`, CloudFront error responses or rewrites), while keeping real 404s for missing assets and API paths.",
      level: "beginner",
    },
    {
      question: "Users report a blank screen right after each deploy when they click to a new page. What is happening and how do you fix it?",
      answer: "Deploy skew: their open tab references lazily loaded chunks from the previous build that were deleted, so the dynamic `import()` fails. Keep previous assets available for some time (atomic deploys), make sure missing assets return 404 instead of HTML, listen for `vite:preloadError` (or catch the lazy import failure in an error boundary) and reload once to fetch the new version, guarding against reload loops.",
      level: "advanced",
    },
    {
      question: "Why should you not put an API secret in import.meta.env?",
      answer: "Vite statically replaces `import.meta.env.VITE_*` with literal values at build time, so the secret becomes part of the public JavaScript bundle. Only `VITE_`-prefixed variables are exposed precisely to avoid accidental leaks, but anything you do expose is public. Secrets must stay on a server (an API or backend-for-frontend).",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cache-header-for",
      title: "Return the right Cache-Control header",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`cacheHeaderFor(path)\` for a Vite build:

- \`"/"\` or any path ending in \`.html\` → \`"no-cache"\`
- paths under \`/assets/\` whose file name contains a \`-\` followed by an 8-character hash of letters, digits, \`_\` or \`-\`, right before the extension (e.g. \`/assets/index-B4x9fQ2a.js\`) → \`"public, max-age=31536000, immutable"\`
- everything else → \`"public, max-age=600"\``,
      requirements: ["Handle `/` and `.html`", "Detect Vite-style hashed asset names under /assets/", "Use a short TTL for everything else"],
      input: `cacheHeaderFor("/assets/index-B4x9fQ2a.js")`,
      expectedOutput: `"public, max-age=31536000, immutable"`,
      starter: `function cacheHeaderFor(path) {
  // Every file cached for a year: users would never see new index.html!
  return "public, max-age=31536000, immutable";
}
`,
      hints: [
        "Check the HTML case first with `path === \"/\" || path.endsWith(\".html\")`.",
        "A regex such as `/^\\/assets\\/.+-[A-Za-z0-9_-]{8}\\.[a-z0-9]+$/` matches Vite's `name-HASH.ext`.",
      ],
      tests: [
        { description: "root is no-cache", call: `cacheHeaderFor("/")`, expected: "no-cache" },
        { description: "html is no-cache", call: `cacheHeaderFor("/index.html")`, expected: "no-cache" },
        { description: "hashed js is immutable", call: `cacheHeaderFor("/assets/index-B4x9fQ2a.js")`, expected: "public, max-age=31536000, immutable" },
        { description: "unhashed asset gets short TTL", call: `cacheHeaderFor("/assets/config.js")`, expected: "public, max-age=600" },
        { description: "hash-looking file outside /assets is not immutable", call: `cacheHeaderFor("/logo-ABCDEFGH.png")`, expected: "public, max-age=600", hidden: true },
        { description: "hashed css is immutable", call: `cacheHeaderFor("/assets/vendor-C_q81Lm0.css")`, expected: "public, max-age=31536000, immutable", hidden: true },
      ],
      solution: `function cacheHeaderFor(path) {
  if (path === "/" || path.endsWith(".html")) return "no-cache";
  if (/^\\/assets\\/.+-[A-Za-z0-9_-]{8}\\.[a-z0-9]+$/.test(path)) {
    return "public, max-age=31536000, immutable";
  }
  return "public, max-age=600";
}`,
      explanation: "The HTML entry must always be revalidated so it can point at the newest asset names. Only files whose names change with their content can safely be cached for a year with `immutable`; everything else gets a short TTL so updates propagate within minutes.",
    },
    {
      kind: "code",
      id: "spa-resolve",
      title: "Implement SPA fallback resolution",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`resolveRequest(path, files)\` where \`files\` is an array of existing file paths (such as \`"/index.html"\`). Return \`{ status, body }\`:

1. Strip any query string (\`?…\`) from \`path\`; treat \`"/"\` as \`"/index.html"\`.
2. If the path exists in \`files\` → \`{ status: 200, body: path }\`.
3. If it starts with \`/api/\` → \`{ status: 404, body: null }\`.
4. If it starts with \`/assets/\` or its last segment contains a \`.\` → \`{ status: 404, body: null }\`.
5. Otherwise (a client-side route) → \`{ status: 200, body: "/index.html" }\`.`,
      requirements: ["Ignore query strings", "Serve existing files", "Never rewrite API or file-like paths", "Fall back to index.html for routes"],
      input: `resolveRequest("/orders/42?tab=items", ["/index.html"])`,
      expectedOutput: `{ status: 200, body: "/index.html" }`,
      starter: `function resolveRequest(path, files) {
  if (files.includes(path)) return { status: 200, body: path };
  return { status: 200, body: "/index.html" };
}
`,
      hints: [
        "`path.split(\"?\")[0]` removes the query string.",
        "The last segment is `clean.slice(clean.lastIndexOf(\"/\") + 1)`; check `.includes(\".\")`.",
        "Order matters: existing files first, then API, then file-like 404s, then the fallback.",
      ],
      tests: [
        { description: "client route falls back to index.html", call: `resolveRequest("/orders/42?tab=items", ["/index.html"])`, expected: { status: 200, body: "/index.html" } },
        { description: "root serves index.html", call: `resolveRequest("/", ["/index.html"])`, expected: { status: 200, body: "/index.html" } },
        { description: "existing asset served", call: `resolveRequest("/assets/app-12345678.js?v=1", ["/index.html", "/assets/app-12345678.js"])`, expected: { status: 200, body: "/assets/app-12345678.js" } },
        { description: "missing asset is a real 404", call: `resolveRequest("/assets/old-abcdefgh.js", ["/index.html"])`, expected: { status: 404, body: null } },
        { description: "api paths are never rewritten", call: `resolveRequest("/api/orders", ["/index.html"])`, expected: { status: 404, body: null } },
        { description: "file-like path outside assets is 404", call: `resolveRequest("/robots.txt", ["/index.html"])`, expected: { status: 404, body: null }, hidden: true },
        { description: "dots in earlier segments do not count", call: `resolveRequest("/users/ada.lovelace/profile", ["/index.html"])`, expected: { status: 200, body: "/index.html" }, hidden: true },
      ],
      solution: `function resolveRequest(path, files) {
  let clean = path.split("?")[0];
  if (clean === "/") clean = "/index.html";
  if (files.includes(clean)) return { status: 200, body: clean };
  if (clean.startsWith("/api/")) return { status: 404, body: null };
  const lastSegment = clean.slice(clean.lastIndexOf("/") + 1);
  if (clean.startsWith("/assets/") || lastSegment.includes(".")) return { status: 404, body: null };
  return { status: 200, body: "/index.html" };
}`,
      explanation: "This is the logic of `try_files $uri /index.html` plus the exclusions production setups need. Real files win; API and file-like requests fail honestly with 404 so that clients (and chunk-error handlers) see the truth; everything else is a client-side route and receives the app shell. Checking only the *last* segment for a dot keeps routes such as `/users/ada.lovelace/profile` working.",
    },
    {
      kind: "self-check",
      id: "deployment-checklist",
      title: "Write a production deployment plan",
      difficulty: "medium",
      language: "yaml",
      prompt: "Write a CI/CD pipeline (GitHub Actions YAML or equivalent pseudo-config) and hosting configuration for a Vite React SPA deployed to a CDN, with staging and production environments built from one artifact. Include caching headers, SPA fallback, runtime config, source map upload and post-deploy verification.",
      requirements: ["Single build promoted to both environments", "Correct caching and fallback rules", "Runtime config instead of per-env builds", "Error tracking with private source maps", "A smoke test after deploy"],
      hints: ["Upload `dist/` once as a CI artifact and reuse it in both deploy jobs.", "Write `config.json` per environment during the deploy job, not during the build."],
      checklist: [
        "The pipeline runs `npm ci`, type-check, lint and tests before `npm run build`",
        "The build artifact is created once and deployed to staging, then promoted to production (manual approval or tag)",
        "Assets are uploaded before `index.html`; hashed assets get `max-age=31536000, immutable`, `index.html` gets `no-cache`",
        "A `/config.json` (or injected script) with API URL and DSN is written per environment; no secrets in it",
        "Source maps are uploaded to the error tracker and removed from the public upload",
        "A smoke test (e.g. Playwright) loads `/` and a deep link after each deploy",
      ],
      solution: `name: deploy
on: { push: { branches: [main] } }
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm run typecheck && npm run lint && npm run test:ci
      - run: npm run build                       # vite build, sourcemap: "hidden"
      - run: npx @sentry/cli sourcemaps upload --release $GITHUB_SHA dist && find dist -name "*.map" -delete
      - uses: actions/upload-artifact@v4
        with: { name: dist, path: dist }

  deploy-staging:
    needs: build
    environment: staging
    steps:
      - uses: actions/download-artifact@v4
        with: { name: dist, path: dist }
      - run: echo '{"apiUrl":"https://api.staging.example.com","sentryDsn":"...","release":"'$GITHUB_SHA'"}' > dist/config.json
      - run: aws s3 sync dist/assets s3://$BUCKET/assets --cache-control "public,max-age=31536000,immutable"
      - run: aws s3 cp dist/config.json s3://$BUCKET/config.json --cache-control "no-cache"
      - run: aws s3 cp dist/index.html s3://$BUCKET/index.html --cache-control "no-cache"
      - run: aws cloudfront create-invalidation --distribution-id $DIST --paths /index.html /config.json
      - run: npx playwright test smoke/ --base-url https://staging.example.com

  deploy-production:
    needs: deploy-staging
    environment: production      # requires manual approval
    steps: [same as staging with production config and URL]

# CloudFront: custom error response 403/404 → /index.html (200) only for the app behaviour,
# a separate /assets/* behaviour without the fallback; response headers policy with CSP + HSTS.`,
      explanation: "Building once guarantees that what you tested in staging is byte-for-byte what reaches production; environment differences come from `config.json`. Upload order and cache headers prevent both stale HTML and missing chunks. Source maps go to the error tracker only, and an automated smoke test of a deep link verifies the fallback after every deploy.",
    },
  ],

  quiz: [
    {
      id: "q-deploy-cache",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After a deploy, some users still run the old version for hours. Which header configuration is most likely responsible?",
      options: [
        "`/assets/*.js` with `max-age=31536000, immutable`",
        "`/index.html` with `max-age=86400`",
        "`/index.html` with `no-cache`",
        "`/favicon.svg` with `max-age=86400`",
      ],
      answer: 1,
      optionNotes: ["Hashed assets change name on deploy, so long caching is safe.", null, "This is the correct configuration.", "The favicon does not decide which JS runs."],
      explanation: "`index.html` decides which hashed bundles load. If it is cached for a day, browsers keep requesting the old bundles until it expires.",
    },
    {
      id: "q-deploy-env",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Values read from `import.meta.env.VITE_*` are inlined into the JavaScript bundle at build time and are visible to anyone using the app.",
      answer: true,
      explanation: "Vite statically replaces these expressions with literal strings. Never put secrets in them.",
    },
    {
      id: "q-deploy-fallback",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "With this nginx config, a user with an old tab navigates to a lazy route after a deploy and sees `Failed to load module script: Expected a JavaScript module script but the server responded with a MIME type of \"text/html\"`. What is the bug?",
      code: { language: "text", code: `location / {\n  try_files $uri /index.html;\n}` },
      options: [
        "nginx cannot serve JavaScript",
        "The fallback also applies to `/assets/`, so the missing old chunk is answered with index.html",
        "The lazy route was not wrapped in Suspense",
        "`try_files` must list `$uri/` first",
      ],
      answer: 1,
      explanation: "The deleted chunk should return a 404. Instead the catch-all serves HTML with status 200, which the browser refuses to execute as a module. Add `location /assets/ { try_files $uri =404; }` and keep old assets after deploys.",
    },
    {
      id: "q-deploy-prod-build",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are removed or disabled in React's production build? (Select all that apply)",
      options: ["Development warnings such as missing `key` warnings", "Strict Mode's double rendering", "Error boundaries", "Hooks"],
      answers: [0, 1],
      explanation: "The production build strips warnings and development-only checks, and Strict Mode has no effect. Error boundaries and hooks are runtime features and work the same.",
    },
    {
      id: "q-deploy-immutable",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the header for content-hashed assets: `Cache-Control: public, max-age=31536000, ______`",
      accepted: ["immutable"],
      explanation: "`immutable` tells browsers the file will never change at this URL, so they skip revalidation even on reload.",
    },
  ],

  recap: [
    "Production builds strip React's dev checks; never ship or benchmark the dev build.",
    "Hashed assets: cache a year with `immutable`; `index.html`: `no-cache`.",
    "SPA fallback serves `index.html` for routes but real 404s for missing assets and APIs.",
    "`VITE_*` env vars are public and baked in at build time; use runtime config to build once and deploy everywhere.",
    "Keep old assets after deploys and recover from chunk-load errors with a guarded reload.",
    "Upload hidden source maps, report errors via React 19 root callbacks, and track Web Vitals per release.",
  ],

  flashcards: [
    { id: "fc-dep-cache", kind: "concept", front: "Caching rule for a Vite SPA?", back: "Hashed `/assets/*`: `public, max-age=31536000, immutable`. `index.html`: `no-cache`." },
    { id: "fc-dep-fallback", kind: "definition", front: "What is an SPA fallback?", back: "A server rewrite that returns `index.html` for unknown route paths so the client router can render them." },
    { id: "fc-dep-env", kind: "mistake", front: "Is `VITE_API_KEY` safe for secrets?", back: "No. It is inlined into the public bundle at build time." },
    { id: "fc-dep-skew", kind: "interview", front: "What causes chunk load errors right after a deploy?", back: "Open tabs request lazy chunks from the old build that were deleted. Keep old assets and reload on `vite:preloadError`." },
    { id: "fc-dep-roots", kind: "syntax", front: "How do you report uncaught React errors in React 19?", back: "`createRoot(el, { onUncaughtError, onCaughtError, onRecoverableError })`." },
  ],

  references: [
    { label: "Vite: Building for production", url: "https://vite.dev/guide/build" },
    { label: "Vite: Env variables and modes", url: "https://vite.dev/guide/env-and-mode" },
    { label: "Vite: Deploying a static site", url: "https://vite.dev/guide/static-deploy" },
    { label: "react.dev: createRoot options", url: "https://react.dev/reference/react-dom/client/createRoot" },
    { label: "MDN: Cache-Control", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Cache-Control" },
    { label: "react.dev blog: Sunsetting Create React App", url: "https://react.dev/blog/2025/02/14/sunsetting-create-react-app" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const architectureAndProduction: Module = {
  slug: "architecture-and-production",
  title: "React Architecture and Production Deployment",
  level: "advanced",
  introduction: `The final module zooms out from individual components to the whole application. You will structure a large codebase by feature with enforced dependency rules, give every kind of state a clear home, and then ship it: production builds, cache headers, SPA routing on static hosts, runtime configuration, deploy-skew recovery and production monitoring.`,
  objectives: [
    "Design a feature-based, layered folder structure with enforced boundaries",
    "Choose the right home for server, URL, form, global and local state",
    "Configure builds, caching, fallbacks and environment configuration for production",
    "Monitor errors and performance in production and recover from deployment issues",
  ],
  lessons: [reactArchitecture, productionDeployment],
  quiz: [
    {
      id: "m-arch-deps",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In a layered architecture `app → pages → features → entities → shared`, which import is allowed?",
      options: ["shared → features", "features/cart → features/auth", "pages → features", "entities → pages"],
      answer: 2,
      explanation: "Imports may only point to lower layers. Pages compose features; features never import each other; shared knows nothing about features.",
    },
    {
      id: "m-arch-state",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A team stores API responses in Redux and writes their own refetch and invalidation logic. Which change best simplifies the architecture?",
      options: ["Move the data to Context", "Use a server-state cache such as TanStack Query or RTK Query", "Store responses in localStorage", "Fetch in every component that needs the data"],
      answer: 1,
      explanation: "Server-state libraries provide caching, deduplication, background refetching and invalidation; the global store can shrink to client-owned state.",
    },
    {
      id: "m-deploy-headers",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Content-hashed asset files can be cached for a year because a new deploy produces new file names.",
      answer: true,
      explanation: "Hashes change with content, so a URL always refers to the same bytes. Only the unhashed `index.html` must be revalidated.",
    },
    {
      id: "m-deploy-skew",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Errors 'Failed to fetch dynamically imported module' spike for 10 minutes after every release. What is the most complete fix?",
      options: [
        "Disable code splitting",
        "Keep previous assets available, return 404 for missing assets, and reload once on chunk-load failure",
        "Increase the CDN cache time for index.html",
        "Add more Suspense boundaries",
      ],
      answer: 1,
      explanation: "This is deploy skew. Keeping old assets prevents most failures, honest 404s make the rest detectable, and a guarded reload moves the user to the new version.",
    },
    {
      id: "m-deploy-secret",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Vite only exposes environment variables with which prefix to client code?",
      accepted: ["VITE_", "VITE"],
      explanation: "Only `VITE_`-prefixed variables reach `import.meta.env` in client code, and they are inlined at build time, so they are public.",
    },
  ],
  assignment: {
    title: "Restructure and ship a React storefront",
    brief: "Take an existing small storefront (product list, product page, cart, login) organised by file type, restructure it into a layered feature architecture and deploy it to a static host with production-grade configuration.",
    requirements: [
      "Reorganise into app/pages/features/entities/shared with an index.ts public API per feature",
      "Add ESLint rules that forbid deep imports, upward imports and cycles, and make CI fail on violations",
      "Move filters and pagination to URL params and server data to TanStack Query",
      "Configure hashed-asset caching, `no-cache` for index.html and an SPA fallback that excludes /assets and /api",
      "Load API URL and error-tracking DSN from a runtime `config.json`, and report errors via `createRoot` callbacks",
    ],
    acceptanceCriteria: [
      "`npm run lint` reports zero boundary or cycle violations",
      "Reloading any deep link (e.g. `/products/3?tab=reviews`) renders the right page and tab",
      "A request for a non-existent `/assets/x-12345678.js` returns 404, not HTML",
      "The same build artifact runs in staging and production with different `config.json` files",
      "A deliberately thrown render error appears in the error tracker with a readable, source-mapped stack",
    ],
    stretchGoals: ["Add a bundle-size budget check that fails CI", "Report LCP and INP with the web-vitals library, tagged by release"],
  },
  summary: [
    "Feature-based structure with one-way layer dependencies keeps large codebases changeable.",
    "State has a home by category: server cache, URL, form, small global store, local state.",
    "Production deploys hinge on correct caching, SPA fallback rules and build-time vs runtime configuration.",
    "Plan for deploy skew and monitor errors and Web Vitals per release.",
  ],
};

export default architectureAndProduction;
