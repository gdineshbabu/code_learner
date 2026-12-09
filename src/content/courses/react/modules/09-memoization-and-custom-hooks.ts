import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: useMemo                                                           */
/* -------------------------------------------------------------------------- */

const useMemoLesson: Lesson = {
  slug: "usememo",
  title: "useMemo: Caching Calculations Between Renders",
  level: "intermediate",
  minutes: 30,
  summary: "Cache the result of an expensive calculation or keep an object's identity stable between renders, and learn when memoisation is not worth it.",
  objectives: [
    "Explain what useMemo caches and when React recomputes it",
    "Use useMemo to skip expensive recalculations",
    "Use useMemo to keep object/array identities stable for memo() children and effect dependencies",
    "Decide when memoisation is unnecessary and measure before optimising",
  ],
  keyConcepts: ["Memoisation", "Dependency array", "Object.is", "Referential stability", "Expensive calculation", "Cache invalidation", "React Compiler"],

  what: `\`useMemo(calculate, dependencies)\` runs \`calculate\` during render and **caches the result**. On later renders React compares the dependencies with the previous ones using \`Object.is\`; if none changed, it returns the cached value without calling \`calculate\` again.

It has two uses:

1. **Skipping expensive work**: filtering or sorting thousands of items, building a search index, parsing a large document.
2. **Preserving identity**: returning the *same* object or array across renders so that a \`memo()\` child can skip rendering or an effect that depends on it doesn't re-run.

\`useMemo\` is a **performance optimisation**, not a semantic guarantee. Your code must still be correct if React recomputes the value.`,

  why: `A component re-renders whenever its parent renders, its state changes or a context it reads changes. Every render re-executes **everything** in the function body. Usually that is cheap. It becomes a problem when:

- A list of 10,000 rows is filtered on every keystroke in an *unrelated* input, making typing laggy.
- A context provider passes \`value={{ user, logout }}\`, a new object every render, so every consumer re-renders even when nothing changed.
- A chart child wrapped in \`memo\` re-renders anyway because it receives a freshly created \`options\` object.

\`useMemo\` lets the component skip work that depends only on values that did not change.`,

  how: `Each \`useMemo\` call owns a hook slot holding \`[value, deps]\`:

1. **First render**: React calls \`calculate()\`, stores \`[result, deps]\`, returns \`result\`.
2. **Next renders**: React compares every new dependency with the stored one using \`Object.is\`.
   - All equal → return the stored value; \`calculate\` is not called.
   - Any different → call \`calculate()\` again and store the new pair.

The calculation must be **pure** (no side effects, no mutation of inputs) and take no arguments; it reads the values it needs from the closure. In development Strict Mode, React calls your calculation **twice** to help you find impurities, and keeps one of the results.`,

  subtopics: [
    {
      title: "Skipping expensive recalculation",
      body: `Wrap a calculation in \`useMemo\` when it is measurably slow (a common heuristic is **1 ms or more** in the Profiler or a \`console.time\` measurement on a slow device) **and** the component re-renders for reasons that don't affect its inputs.

\`\`\`tsx
const visibleTodos = useMemo(
  () => filterTodos(todos, tab),   // expensive
  [todos, tab]                      // recompute only when these change
);
\`\`\`

Typing in another input re-renders the component, but \`todos\` and \`tab\` are unchanged, so the filtering is skipped. Note that useMemo does not make the *first* render faster; it only helps on re-renders.`,
    },
    {
      title: "Referential stability",
      body: `Objects, arrays and functions created during render are **new identities** each time. That matters in three places:

- A child wrapped in \`memo\` compares props with \`Object.is\`; a new object prop defeats it.
- An effect or another hook listing the object as a dependency re-runs every render.
- A context provider's \`value\` re-renders every consumer when its identity changes.

\`useMemo(() => ({ user, logout }), [user, logout])\` returns the same object until \`user\` or \`logout\` changes. For functions, \`useCallback\` is the shorthand (next lesson).`,
    },
    {
      title: "When useMemo is not worth it",
      body: `Memoisation is not free: React must store the value, allocate the deps array and compare it every render. Don't use it when:

- The calculation is cheap (string concatenation, small \`map\`, simple arithmetic).
- The dependencies change on almost every render anyway.
- The result is passed to a regular (non-\`memo\`) component or a DOM element: nothing compares it.

Better first steps are often structural: **move state down** so fewer components re-render, or **pass JSX as \`children\`** so it isn't re-created. Part B's Performance Optimization lesson covers profiling in depth.`,
    },
    {
      title: "A performance hint, not a guarantee",
      body: `React may throw the cache away: during development hot reloading, when a component suspends during its initial mount, and potentially in future features such as offscreen rendering. Your component must produce correct output even if the calculation runs again. Never use \`useMemo\` to run side effects or to "only do something once"; use an effect, a ref, or module-level initialisation instead.`,
    },
    {
      title: "React Compiler: automatic memoisation",
      body: `The **React Compiler** (stable 1.0 since October 2025) is a build-time tool that analyses components and inserts memoisation automatically, at a finer granularity than hand-written \`useMemo\`. In compiled code, most manual \`useMemo\`/\`useCallback\` calls become unnecessary. It relies on your components following the Rules of React (pure render, no mutation of props/state). Understanding \`useMemo\` is still essential: for code without the compiler, for effect dependencies, and for reading existing codebases. The compiler is covered in part B.`,
    },
  ],

  syntax: {
    body: "`useMemo` takes a zero-argument function and a dependency array, and returns the cached value.",
    code: {
      language: "tsx",
      code: `import { useMemo } from "react";

const sortedProducts = useMemo(
  () => [...products].sort((a, b) => a.price - b.price), // pure: copies before sorting
  [products]
);

const chartOptions = useMemo(
  () => ({ type: "line", color: theme.primary }),       // stable identity for a memo child
  [theme.primary]
);`,
    },
  },

  examples: [
    {
      id: "memo-slot-model",
      title: "A model of useMemo's cache",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function depsEqual(a, b) {
  return a !== null && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
}

// One hook slot, like React stores per useMemo call
function createMemoSlot() {
  let cached = null; // { value, deps }
  return function useMemo(calculate, deps) {
    if (cached && depsEqual(cached.deps, deps)) return cached.value;
    const value = calculate();
    cached = { value, deps };
    return value;
  };
}

let computations = 0;
const useMemo = createMemoSlot();

function render(items, filter, unrelatedText) {
  const visible = useMemo(() => {
    computations++;
    return items.filter((item) => item.includes(filter));
  }, [items, filter]);
  console.log(unrelatedText.padEnd(6), visible, "computations:", computations);
}

const items = ["apple", "apricot", "banana"];
render(items, "ap", "a");
render(items, "ap", "ab");   // unrelated state changed: cached
render(items, "an", "ab");   // filter changed: recompute
render([...items], "an", "ab"); // same contents, new array: recompute`,
      expectedOutput: `a      [ 'apple', 'apricot' ] computations: 1
ab     [ 'apple', 'apricot' ] computations: 1
ab     [ 'banana' ] computations: 2
ab     [ 'banana' ] computations: 3`,
      explanation: "The cache is keyed only on the dependencies. A change in unrelated state doesn't recompute. The last call shows the most common surprise: an array with identical contents but a new identity counts as a change, because comparison uses `Object.is`, not deep equality.",
    },
    {
      id: "identity-stability",
      title: "Why identity matters for memo() children",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function shallowEqual(prev, next) {
  const keys = Object.keys(next);
  if (keys.length !== Object.keys(prev).length) return false;
  return keys.every((k) => Object.is(prev[k], next[k]));
}

// Models memo(Chart): re-render only if props changed shallowly
function createMemoChild(name) {
  let prevProps = null;
  return (props) => {
    const skip = prevProps !== null && shallowEqual(prevProps, props);
    prevProps = props;
    console.log(name, skip ? "skipped" : "rendered");
  };
}

const ChartA = createMemoChild("Chart without useMemo:");
const ChartB = createMemoChild("Chart with useMemo:   ");

let cachedOptions = null;
let cachedColor = null;

for (const color of ["blue", "blue", "red"]) {
  // Without useMemo: a new object every render
  ChartA({ options: { type: "line", color } });

  // With useMemo(() => ({ type: "line", color }), [color])
  if (cachedOptions === null || !Object.is(cachedColor, color)) {
    cachedOptions = { type: "line", color };
    cachedColor = color;
  }
  ChartB({ options: cachedOptions });
}`,
      expectedOutput: `Chart without useMemo: rendered
Chart with useMemo:    rendered
Chart without useMemo: rendered
Chart with useMemo:    skipped
Chart without useMemo: rendered
Chart with useMemo:    rendered`,
      explanation: "`memo` compares each prop with `Object.is`. The inline object is new every render, so the memoised child never skips. With a cached object, the second render (same colour) passes the same reference and the child is skipped. When the colour changes, a new object is created on purpose.",
    },
    {
      id: "filter-list-tsx",
      title: "Real-world: filtering a large table",
      level: "real-world",
      language: "tsx",
      code: `import { memo, useMemo, useState } from "react";

export function ProductTable({ products }: { products: Product[] }) {
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "price">("name");
  const [highlighted, setHighlighted] = useState<string | null>(null);

  // Expensive with 20k rows; must not rerun when only the highlight changes.
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? products.filter((p) => p.name.toLowerCase().includes(q)) : products;
    return [...filtered].sort((a, b) =>
      sortBy === "name" ? a.name.localeCompare(b.name) : a.price - b.price
    );
  }, [products, query, sortBy]);

  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      <SortPicker value={sortBy} onChange={setSortBy} />
      <Rows rows={rows} highlighted={highlighted} onHover={setHighlighted} />
    </>
  );
}

const Rows = memo(function Rows(props: {
  rows: Product[];
  highlighted: string | null;
  onHover: (id: string) => void;
}) {
  /* renders the table body */
  return null;
});`,
      explanation: "Hovering a row changes `highlighted`, re-rendering `ProductTable`. Without `useMemo` the 20k-row filter and sort would run on every hover. `setHighlighted` and `setSortBy` are already stable (setters never change identity), so they need no wrapping. Copying with `[...filtered]` before `sort` keeps the calculation pure.",
    },
    {
      id: "context-value-tsx",
      title: "Advanced: stabilising a context value",
      level: "advanced",
      language: "tsx",
      code: `import { createContext, useCallback, useMemo, useState } from "react";

type Auth = { user: User | null; login(u: User): void; logout(): void };
export const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);

  const login = useCallback((u: User) => setUser(u), []);
  const logout = useCallback(() => setUser(null), []);

  // Without useMemo, every render of AuthProvider would create a new value
  // object and re-render every component that reads AuthContext.
  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);

  return <AuthContext value={value}>{children}</AuthContext>; // React 19: <Context> as provider
}`,
      explanation: "If `AuthProvider` re-renders for any reason (its parent re-renders), consumers only re-render when `user` actually changes. In React 19 you can render `<AuthContext>` directly as the provider; `<AuthContext.Provider>` still works. The Context lesson covers propagation in detail.",
    },
  ],

  visualization: {
    id: "react-memo-compare",
    caption: "Re-render the parent and compare a value created inline with one wrapped in `useMemo`. Watch the identity check (`Object.is`) and whether the memoised child skips rendering. Toggle a dependency to see when the cache is invalidated.",
  },

  internals: `### Where the cache lives

\`useMemo\` stores \`[nextValue, nextDeps]\` in the hook's \`memoizedState\` on the component's fiber. On update React runs:

\`\`\`js
const prev = hook.memoizedState;
if (nextDeps !== null && areHookInputsEqual(nextDeps, prev[1])) {
  return prev[0];               // cache hit
}
const value = nextCreate();     // cache miss
hook.memoizedState = [value, nextDeps];
return value;
\`\`\`

So it caches **only the most recent** result per call site. It is not an LRU cache: going from \`a\` → \`b\` → \`a\` recomputes \`a\`.

### Cache lifetime

The cache belongs to the component instance. When the component unmounts, or its \`key\` changes, the cache is gone. Two instances of the same component have separate caches. To share computed results across components, use a module-level cache or a data library.

### No dependency array

\`useMemo(fn)\` without deps recomputes on every render (the deps are \`null\`, which never compares equal), so it does nothing useful.

### Strict Mode

In development, React calls the calculation twice and uses one result. A pure calculation gives the same answer both times; an impure one (mutating its input, for example) reveals itself.`,

  mistakes: [
    {
      title: "Memoising cheap calculations everywhere",
      explanation: "Wrapping every value adds noise and comparison overhead without benefit. Measure first; memoise the slow parts or values whose identity matters.",
      wrong: { language: "tsx", code: `const fullName = useMemo(() => first + " " + last, [first, last]);` },
      right: { language: "tsx", code: `const fullName = first + " " + last;` },
    },
    {
      title: "Depending on an object created during render",
      explanation: "If a dependency is itself a new object each render, the memo recomputes every time and is useless.",
      wrong: { language: "tsx", code: `const filters = { category, inStock };\nconst result = useMemo(() => search(items, filters), [items, filters]);` },
      right: { language: "tsx", code: `const result = useMemo(\n  () => search(items, { category, inStock }),\n  [items, category, inStock]\n);` },
    },
    {
      title: "Mutating inside the calculation",
      explanation: "`Array.prototype.sort` sorts in place, mutating props or state. Copy first (or use `toSorted`).",
      wrong: { language: "tsx", code: `const sorted = useMemo(() => items.sort(byPrice), [items]);` },
      right: { language: "tsx", code: `const sorted = useMemo(() => items.toSorted(byPrice), [items]);` },
    },
    {
      title: "Using useMemo for side effects",
      explanation: "The calculation may run twice (Strict Mode) or be re-run if the cache is discarded. Side effects belong in effects or event handlers.",
      wrong: { language: "tsx", code: `useMemo(() => analytics.track("viewed", id), [id]);` },
      right: { language: "tsx", code: `useEffect(() => {\n  analytics.track("viewed", id);\n}, [id]);` },
    },
  ],

  bestPractices: [
    "Profile before memoising: use the React DevTools Profiler or `console.time` on a throttled CPU.",
    "Memoise values that are expensive to compute or whose identity is compared (memo props, effect deps, context values).",
    "Keep calculations pure; copy arrays before sorting or reversing.",
    "List every reactive value the calculation reads; let the linter check it.",
    "Prefer structural fixes (moving state down, children as props) before adding memoisation.",
    "With the React Compiler enabled, remove manual memoisation only after verifying behaviour; keep it where it controls effect dependencies.",
  ],

  interview: [
    {
      question: "What does useMemo do and how does React decide when to recompute?",
      answer: "It caches the result of a calculation between renders of one component instance. On each render React compares the dependencies with the previous ones using Object.is; if all are equal it returns the cached value, otherwise it runs the calculation again and caches the new result. It only remembers the latest result.",
      level: "beginner",
    },
    {
      question: "Give two different reasons to use useMemo.",
      answer: "1) Skip an expensive calculation (filtering/sorting large lists) on re-renders where its inputs didn't change. 2) Keep an object or array referentially stable so a memo() child can bail out, an effect doesn't re-run, or a context value doesn't re-render all consumers.",
      level: "intermediate",
    },
    {
      question: "Can you rely on useMemo to run a calculation only once?",
      answer: "No. It is a performance hint. React may discard the cache (hot reload, suspended initial mount, future offscreen features) and calls it twice in Strict Mode development. Correctness must not depend on it; for one-time initialisation use a lazy useState initialiser, a ref with lazy init, or module scope.",
      level: "advanced",
    },
    {
      question: "How does the React Compiler change how you use useMemo?",
      answer: "The compiler automatically memoises values and JSX at build time based on data flow, so most manual useMemo/useCallback become unnecessary. It requires components to follow the Rules of React. Manual memoisation is still useful for code without the compiler and for precisely controlling effect dependencies.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "create-use-memo",
      title: "Implement a useMemo slot",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createUseMemo()` that returns a function `useMemo(calculate, deps)`. It must call `calculate` on the first call and whenever any dependency differs from the previous call by `Object.is` (or the length differs). Otherwise it returns the cached value. If `deps` is `undefined`, it must recompute every time.",
      requirements: ["Cache only the latest value and deps", "Compare with Object.is", "No deps means always recompute"],
      input: "useMemo(f, [1, 'a']); useMemo(f, [1, 'a']); useMemo(f, [2, 'a']);",
      expectedOutput: "f called 2 times",
      starter: `function createUseMemo() {
  return function useMemo(calculate, deps) {
    return calculate();
  };
}
`,
      hints: [
        "Keep `let prevDeps` and `let value` in the closure of `createUseMemo`.",
        "Write a helper that returns true when both arrays exist, have equal length and every element is `Object.is`-equal.",
        "When deps is undefined, treat it as a change.",
      ],
      tests: [
        { description: "recomputes only when deps change", call: "(() => { const useMemo = createUseMemo(); let calls = 0; const f = () => ++calls; useMemo(f, [1, 'a']); useMemo(f, [1, 'a']); useMemo(f, [2, 'a']); return calls; })()", expected: 2 },
        { description: "returns the cached value", call: "(() => { const useMemo = createUseMemo(); const a = useMemo(() => ({ n: 1 }), [1]); const b = useMemo(() => ({ n: 2 }), [1]); return a === b; })()", expected: true },
        { description: "NaN deps are equal", call: "(() => { const useMemo = createUseMemo(); let calls = 0; useMemo(() => ++calls, [NaN]); useMemo(() => ++calls, [NaN]); return calls; })()", expected: 1 },
        { description: "no deps recomputes each time", call: "(() => { const useMemo = createUseMemo(); let calls = 0; useMemo(() => ++calls); useMemo(() => ++calls); return calls; })()", expected: 2, hidden: true },
        { description: "object deps with new identity recompute", call: "(() => { const useMemo = createUseMemo(); let calls = 0; useMemo(() => ++calls, [{}]); useMemo(() => ++calls, [{}]); return calls; })()", expected: 2, hidden: true },
      ],
      solution: `function createUseMemo() {
  let prevDeps;
  let value;
  let initialised = false;

  function same(a, b) {
    return (
      a !== undefined &&
      b !== undefined &&
      a.length === b.length &&
      a.every((v, i) => Object.is(v, b[i]))
    );
  }

  return function useMemo(calculate, deps) {
    if (initialised && same(prevDeps, deps)) return value;
    value = calculate();
    prevDeps = deps;
    initialised = true;
    return value;
  };
}`,
      explanation: "This is the same algorithm React uses per hook slot: store the latest `[value, deps]`, compare by identity, recompute on any difference. Because only the latest result is kept, alternating between two inputs recomputes every time.",
    },
    {
      kind: "self-check",
      id: "memo-or-not",
      title: "Decide where memoisation helps",
      difficulty: "easy",
      language: "tsx",
      prompt: "For each line in this component, decide whether `useMemo` is useful, and justify it.\n\n```tsx\nfunction Report({ rows, currency }: Props) {\n  const [expanded, setExpanded] = useState(false);\n  const title = \"Report (\" + rows.length + \")\";\n  const totals = computeTotals(rows); // ~15 ms for 50k rows\n  const format = { style: \"currency\", currency };\n  return <ReportView title={title} totals={totals} format={format} expanded={expanded} onToggle={() => setExpanded(e => !e)} />;\n}\nconst ReportView = memo(ReportViewImpl);\n```",
      requirements: ["Classify each derived value", "Explain the role of memo(ReportView)", "Mention the inline onToggle"],
      hints: ["Which value is expensive?", "Which values are objects or functions passed to a memo() component?"],
      checklist: [
        "`title` is cheap and a primitive: no useMemo",
        "`totals` is expensive (15 ms): `useMemo(() => computeTotals(rows), [rows])`",
        "`format` is an object passed to a memo() child: `useMemo(() => ({ style: \"currency\", currency }), [currency])`",
        "`onToggle` is a new function every render and also breaks memo: wrap with `useCallback` (or the child will always re-render)",
        "Without memo(ReportView), stabilising `format` and `onToggle` would bring no benefit",
      ],
      solution: `function Report({ rows, currency }: Props) {
  const [expanded, setExpanded] = useState(false);
  const title = "Report (" + rows.length + ")";
  const totals = useMemo(() => computeTotals(rows), [rows]);
  const format = useMemo(() => ({ style: "currency", currency }), [currency]);
  const onToggle = useCallback(() => setExpanded((e) => !e), []);
  return <ReportView title={title} totals={totals} format={format} expanded={expanded} onToggle={onToggle} />;
}`,
      explanation: "Memoisation pays off for slow calculations and for identities compared by `memo`. Toggling `expanded` still re-renders ReportView (that prop changed), but `computeTotals` no longer runs on each toggle.",
    },
  ],

  quiz: [
    {
      id: "q-when-recompute",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "When does `useMemo(() => calc(a, b), [a, b])` call `calc` again?",
      options: [
        "On every render",
        "When `a` or `b` changes by Object.is compared with the previous render",
        "Only once, on mount",
        "When the component's state changes",
      ],
      answer: 1,
      explanation: "React compares each dependency with its previous value using Object.is and recomputes only if any differ.",
    },
    {
      id: "q-new-array",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "The parent renders `<List items={data.filter(d => d.ok)} />` and `List` uses `useMemo(() => expensive(items), [items])`. How often does `expensive` run?",
      options: ["Once", "Only when data changes", "On every render of the parent", "Never"],
      answer: 2,
      explanation: "`filter` returns a new array each parent render, so `items` is a new identity every time and the memo recomputes. Memoise the filtered array in the parent too.",
    },
    {
      id: "q-guarantee",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "React guarantees that a `useMemo` calculation runs at most once while its dependencies stay the same.",
      answer: false,
      explanation: "It is an optimisation hint. React may discard the cache, and Strict Mode calls the function twice in development.",
    },
    {
      id: "q-useful",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "In which cases is `useMemo` likely to help? (Select all that apply)",
      options: [
        "Sorting 30,000 rows when an unrelated input changes",
        "Computing `a + b` for two numbers",
        "An options object passed to a child wrapped in `memo`",
        "An options object passed to a plain `<div style={...}>`",
      ],
      answers: [0, 2],
      explanation: "Expensive calculations and identities compared by `memo` benefit. Cheap arithmetic doesn't, and DOM elements don't compare prop identity.",
    },
    {
      id: "q-bug-sort",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "What is wrong with `const sorted = useMemo(() => props.items.sort(cmp), [props.items]);`?",
      options: [
        "useMemo cannot return arrays",
        "`sort` mutates the props array in place, making the calculation impure",
        "The dependency should be `[props]`",
        "Nothing",
      ],
      answer: 1,
      explanation: "Props must not be mutated. Use `[...props.items].sort(cmp)` or `props.items.toSorted(cmp)`.",
    },
    {
      id: "q-latest-only",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "A component renders with dep `a`, then `b`, then `a` again. How many times is the calculation run in production? (Number)",
      accepted: ["3", "three"],
      explanation: "useMemo keeps only the latest result per call site, so returning to `a` recomputes.",
    },
  ],

  recap: [
    "`useMemo(calc, deps)` caches the latest result and recomputes when a dependency changes by `Object.is`.",
    "Use it for expensive calculations and for keeping object/array identities stable.",
    "Stable identities matter for `memo` children, effect dependencies and context values.",
    "It's a hint: the cache can be discarded, and Strict Mode calls the calculation twice.",
    "Keep calculations pure and measure before optimising.",
    "The React Compiler automates most memoisation in compiled code.",
  ],

  flashcards: [
    { id: "fc-usememo", kind: "definition", front: "What does `useMemo` cache?", back: "The **result** of a calculation, keyed by its dependency array (latest result only)." },
    { id: "fc-identity", kind: "concept", front: "Why can `useMemo` help a `memo()` child even if the calculation is cheap?", back: "It returns the same object identity across renders, so the child's shallow prop comparison passes." },
    { id: "fc-not-guarantee", kind: "mistake", front: "Can useMemo be used to run something exactly once?", back: "No, it is only a performance hint; use an effect, lazy state init or module scope." },
    { id: "fc-memo-syntax", kind: "syntax", front: "Memoise a sorted copy of `items`", back: "`const sorted = useMemo(() => items.toSorted(cmp), [items]);`" },
  ],

  references: [
    { label: "react.dev: useMemo", url: "https://react.dev/reference/react/useMemo" },
    { label: "react.dev: memo", url: "https://react.dev/reference/react/memo" },
    { label: "react.dev: React Compiler", url: "https://react.dev/learn/react-compiler" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: useCallback                                                       */
/* -------------------------------------------------------------------------- */

const useCallbackLesson: Lesson = {
  slug: "usecallback",
  title: "useCallback: Stable Function Identities",
  level: "intermediate",
  minutes: 25,
  summary: "Keep a function's identity stable between renders so memoised children, effects and custom hooks don't treat it as a change, and learn how it relates to useMemo.",
  objectives: [
    "Explain why functions defined in a component are new on every render",
    "Use useCallback where function identity is compared",
    "Reduce useCallback dependencies with updater functions",
    "Compare useCallback and useMemo precisely",
  ],
  keyConcepts: ["Function identity", "useCallback", "memo", "Shallow comparison", "Updater function", "useMemo vs useCallback"],

  what: `\`useCallback(fn, dependencies)\` returns **the same function object** across renders until a dependency changes. It doesn't call the function; it caches the function itself.

It is exactly equivalent to:

\`\`\`tsx
const handleSubmit = useMemo(() => fn, dependencies);
\`\`\`

\`useMemo\` caches the *result of calling* a function; \`useCallback\` caches *the function*. Like \`useMemo\`, it is a performance tool: it only helps when something **compares** the function's identity.`,

  why: `Every render creates new function objects for every handler declared in the component body. Usually that is completely fine; a DOM element doesn't care whether \`onClick\` is a new function. Identity matters in three situations:

- The function is passed to a child wrapped in **\`memo\`**: a new function every render means the child always re-renders.
- The function is a **dependency of an effect** (or of another \`useMemo\`/\`useCallback\`): a new function re-runs the effect every render, potentially reconnecting a socket or refetching data in a loop.
- The function is **returned from a custom hook**: consumers may use it in their own dependency arrays, so hooks should return stable functions.`,

  how: `React stores \`[fn, deps]\` in the hook slot. On each render:

1. If the dependencies are equal (\`Object.is\`, element by element) to the stored ones, React returns the **stored** function and the new one you passed is discarded.
2. Otherwise React stores and returns the new function.

Because the cached function is a closure from the render in which it was created, it sees **that render's** props and state. If you omit a dependency, the cached function keeps reading stale values (the stale closure problem from the effects lesson). The usual way to reduce dependencies honestly is the **updater form** of state setters: \`setItems(prev => [...prev, item])\` doesn't read \`items\`, so \`items\` need not be a dependency. State setters and \`dispatch\` from \`useReducer\` are always stable and never need to be listed.`,

  subtopics: [
    {
      title: "useCallback vs useMemo",
      body: `| | \`useMemo\` | \`useCallback\` |
|---|---|---|
| Caches | The return value of \`calculate()\` | The function itself |
| Calls your function? | Yes, during render | No, you call it later |
| Equivalent | — | \`useMemo(() => fn, deps)\` |
| Typical use | Expensive values, stable objects | Stable handlers for \`memo\` children, effect deps |

Both compare dependencies with \`Object.is\` and both keep only the latest entry.`,
    },
    {
      title: "useCallback only helps together with something that compares",
      body: `\`useCallback\` by itself does not make anything faster; it *adds* work (allocating deps, comparing). It pays off only when paired with:

- \`memo(Child)\` receiving the function as a prop,
- a dependency array (\`useEffect\`, \`useMemo\`, another \`useCallback\`),
- a consumer that stores or compares the function (an event emitter subscription, a custom hook).

A memoised callback passed to \`<button onClick>\` or to a non-memo component is wasted effort.`,
    },
    {
      title: "Reducing dependencies",
      body: `If a callback reads state only to compute the next state, switch to the updater form so the callback depends on nothing:

\`\`\`tsx
// depends on todos: new function whenever todos change
const add = useCallback((text) => setTodos([...todos, newTodo(text)]), [todos]);

// depends on nothing: stable forever
const add = useCallback((text) => setTodos((t) => [...t, newTodo(text)]), []);
\`\`\`

For callbacks used only inside effects that need the latest props without re-triggering the effect, use \`useEffectEvent\` (previous module) instead of \`useCallback\`.`,
    },
    {
      title: "React.memo and shallow comparison",
      body: `\`memo(Component, arePropsEqual?)\` makes React skip re-rendering a component when its new props are shallowly equal to the old ones: same keys and each value \`Object.is\`-equal. \`children\` is a prop too, and JSX creates new element objects each render, so a memo component receiving \`children\` usually re-renders anyway. \`memo\` does not prevent re-renders caused by the component's own state or by contexts it reads. Part B covers \`memo\` and profiling in the performance module.`,
    },
  ],

  syntax: {
    body: "Wrap the function definition and list the reactive values it reads.",
    code: {
      language: "tsx",
      code: `import { useCallback } from "react";

const handleSubmit = useCallback(
  (orderDetails: OrderDetails) => {
    post("/product/" + productId + "/buy", { referrer, orderDetails });
  },
  [productId, referrer] // new function only when these change
);`,
    },
  },

  examples: [
    {
      id: "use-callback-model",
      title: "useCallback is useMemo returning a function",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function createHookSlot() {
  let stored = null; // { value, deps }
  const same = (a, b) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  return {
    useMemo(calculate, deps) {
      if (stored && same(stored.deps, deps)) return stored.value;
      stored = { value: calculate(), deps };
      return stored.value;
    },
  };
}

// useCallback(fn, deps) === useMemo(() => fn, deps)
function makeUseCallback() {
  const slot = createHookSlot();
  return (fn, deps) => slot.useMemo(() => fn, deps);
}

const useCallback = makeUseCallback();
const seen = [];

function render(productId) {
  // A brand-new arrow function is created on every render...
  const handleBuy = useCallback(() => "buy " + productId, [productId]);
  seen.push(handleBuy);
  return handleBuy;
}

render(1);
render(1);
render(2);
console.log("render 1 === render 2:", seen[0] === seen[1]);
console.log("render 2 === render 3:", seen[1] === seen[2]);
console.log("calls:", seen.map((f) => f()));`,
      expectedOutput: `render 1 === render 2: true
render 2 === render 3: false
calls: [ 'buy 1', 'buy 1', 'buy 2' ]`,
      explanation: "On the second render a new arrow function is created, but because `productId` didn't change, the stored one is returned and the new one is discarded. When `productId` changes, the new closure (which sees 2) replaces it.",
    },
    {
      id: "memo-child-renders",
      title: "Counting re-renders of a memo() child",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function shallowEqual(a, b) {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => Object.is(a[k], b[k]));
}

function memo(name) {
  let prev = null;
  let renders = 0;
  return {
    render(props) {
      if (prev === null || !shallowEqual(prev, props)) renders++;
      prev = props;
    },
    report: () => console.log(name, "rendered", renders, "times"),
  };
}

const PlainList = memo("List (inline handler):     ");
const StableList = memo("List (useCallback handler):");

let cached = null;
let theme = "light";
for (let parentRender = 0; parentRender < 5; parentRender++) {
  if (parentRender === 3) theme = "dark"; // the only real change for the child

  PlainList.render({ theme, onSelect: (id) => id });

  if (cached === null) cached = (id) => id; // useCallback(fn, [])
  StableList.render({ theme, onSelect: cached });
}
PlainList.report();
StableList.report();`,
      expectedOutput: `List (inline handler):      rendered 5 times
List (useCallback handler): rendered 2 times`,
      explanation: "The parent rendered five times. With an inline arrow, `onSelect` is a new function each time, so `memo`'s shallow comparison always fails. With a cached function, the child re-renders only on the first render and when `theme` really changes.",
    },
    {
      id: "todo-list-tsx",
      title: "Real-world: stable handlers for a memoised list",
      level: "real-world",
      language: "tsx",
      code: `import { memo, useCallback, useState } from "react";

export function TodoApp() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [draft, setDraft] = useState("");

  // Updater form: no dependency on todos, so the function never changes.
  const toggle = useCallback((id: string) => {
    setTodos((list) => list.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  }, []);

  const remove = useCallback((id: string) => {
    setTodos((list) => list.filter((t) => t.id !== id));
  }, []);

  return (
    <>
      {/* typing in the draft re-renders TodoApp, but not TodoList */}
      <input value={draft} onChange={(e) => setDraft(e.target.value)} />
      <TodoList todos={todos} onToggle={toggle} onRemove={remove} />
    </>
  );
}

const TodoList = memo(function TodoList(props: {
  todos: Todo[];
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <ul>
      {props.todos.map((t) => (
        <li key={t.id}>
          <input type="checkbox" checked={t.done} onChange={() => props.onToggle(t.id)} />
          {t.title}
          <button onClick={() => props.onRemove(t.id)}>×</button>
        </li>
      ))}
    </ul>
  );
});`,
      explanation: "Typing updates `draft` on every keystroke. Because `todos`, `toggle` and `remove` keep their identity, `memo(TodoList)` skips rendering the (potentially long) list. The inline arrows inside `TodoList` don't matter: they go to DOM elements, which don't compare identity.",
    },
    {
      id: "effect-dep-tsx",
      title: "Advanced: a function used as an effect dependency",
      level: "advanced",
      language: "tsx",
      code: `import { useCallback, useEffect, useState } from "react";

export function SearchResults({ query, page }: { query: string; page: number }) {
  const [results, setResults] = useState<Result[]>([]);

  // Without useCallback, buildUrl would be new every render and the effect
  // would refetch after every render (including the one setResults causes).
  const buildUrl = useCallback(
    () => "/api/search?q=" + encodeURIComponent(query) + "&page=" + page,
    [query, page]
  );

  useEffect(() => {
    let ignore = false;
    fetch(buildUrl())
      .then((r) => r.json())
      .then((data) => {
        if (!ignore) setResults(data);
      });
    return () => {
      ignore = true;
    };
  }, [buildUrl]);

  return <ResultList results={results} />;
}

// Often simpler: move the function inside the effect and depend on [query, page].`,
      explanation: "When a function is a dependency, its identity decides whether the effect re-runs. `useCallback` ties that identity to `query` and `page`. Usually the cleaner fix is to declare the function *inside* the effect; `useCallback` is needed when the function is also used elsewhere (or comes from a custom hook).",
    },
  ],

  visualization: {
    id: "react-memo-compare",
    caption: "Compare three columns as the parent re-renders: an inline function, a `useCallback` function and a `useMemo` value. Watch which identities stay the same and when the `memo` child bails out.",
  },

  internals: `### Implementation

In React's source, \`useCallback\` on update is almost identical to \`useMemo\`:

\`\`\`js
function updateCallback(callback, deps) {
  const hook = updateWorkInProgressHook();
  const prevState = hook.memoizedState;
  if (deps !== null && areHookInputsEqual(deps, prevState[1])) {
    return prevState[0];          // reuse the old function
  }
  hook.memoizedState = [callback, deps];
  return callback;
}
\`\`\`

The only difference from \`useMemo\` is that it stores \`callback\` directly instead of \`callback()\`.

### The cost of the discarded function

Your component still **creates** the new function on every render (the arrow expression is evaluated before \`useCallback\` is called); React simply throws it away on a cache hit. So \`useCallback\` doesn't save the allocation; it saves *downstream* work (re-rendering a memo child, re-running an effect).

### Stable by design

State setters from \`useState\`, \`dispatch\` from \`useReducer\`, and the function returned by \`useEffectEvent\` (inside effects) are stable for the component's lifetime, which is why the linter doesn't require them in dependency arrays.`,

  mistakes: [
    {
      title: "Wrapping every handler in useCallback",
      explanation: "If nothing compares the function's identity, `useCallback` only adds overhead and noise.",
      wrong: { language: "tsx", code: `const onClick = useCallback(() => setOpen(true), []);\nreturn <button onClick={onClick}>Open</button>; // DOM element: no benefit` },
      right: { language: "tsx", code: `return <button onClick={() => setOpen(true)}>Open</button>;` },
    },
    {
      title: "Missing dependencies create stale callbacks",
      explanation: "A cached callback keeps the closure from when it was created. Omitting a dependency silently freezes the values it reads.",
      wrong: { language: "tsx", code: `const save = useCallback(() => api.save(draft), []); // always saves the first draft` },
      right: { language: "tsx", code: `const save = useCallback(() => api.save(draft), [draft]);` },
    },
    {
      title: "Passing a stable callback to a non-memo child",
      explanation: "A regular component re-renders whenever its parent renders, regardless of prop identity. Stabilising its props achieves nothing without `memo`.",
      wrong: { language: "tsx", code: `const onSelect = useCallback((id) => select(id), [select]);\nreturn <HeavyList onSelect={onSelect} />; // HeavyList is not memo()` },
      right: { language: "tsx", code: `const HeavyList = memo(function HeavyList(props: Props) { /* ... */ });` },
    },
  ],

  bestPractices: [
    "Use `useCallback` when a function is passed to a `memo` component, used as a hook dependency, or returned from a custom hook.",
    "Prefer updater functions so callbacks don't depend on the state they update.",
    "Declare functions used only by one effect inside that effect instead of memoising them.",
    "Don't list state setters or `dispatch` as dependencies; they're stable.",
    "Return memoised functions from custom hooks so consumers can safely depend on them.",
  ],

  interview: [
    {
      question: "What's the difference between useMemo and useCallback?",
      answer: "useMemo calls the function and caches its return value; useCallback caches the function itself without calling it. `useCallback(fn, deps)` is equivalent to `useMemo(() => fn, deps)`. Both compare deps with Object.is and keep only the latest entry.",
      level: "beginner",
    },
    {
      question: "Does useCallback prevent a function from being created on each render?",
      answer: "No. The function expression is still evaluated every render; useCallback returns the previously stored function when deps are unchanged and the new one is garbage-collected. The benefit is a stable identity for consumers that compare it (memo children, effect dependencies).",
      level: "intermediate",
    },
    {
      question: "Why might wrapping a handler in useCallback not stop a child from re-rendering?",
      answer: "The child might not be wrapped in memo; another prop (an inline object, children JSX) might change every render; one of the callback's deps might change every render; or the child re-renders due to its own state or context. All props must be stable for memo to bail out.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "shallow-equal-props",
      title: "Implement memo's prop comparison",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `shallowEqualProps(prev, next)` that returns `true` when both objects have the same set of keys and every value is equal by `Object.is`. This is the comparison `memo` uses by default.",
      requirements: ["Same number of keys", "Every key of next exists in prev", "Values compared with Object.is (not deep equality)"],
      input: "shallowEqualProps({ a: 1, f: fn }, { a: 1, f: fn })",
      expectedOutput: "true",
      starter: `function shallowEqualProps(prev, next) {
  return JSON.stringify(prev) === JSON.stringify(next);
}
`,
      hints: [
        "Compare `Object.keys(prev).length` with `Object.keys(next).length` first.",
        "Use `Object.prototype.hasOwnProperty.call(prev, key)` and `Object.is(prev[key], next[key])` for every key of next.",
      ],
      tests: [
        { description: "same primitive values", call: "shallowEqualProps({ a: 1, b: 'x' }, { a: 1, b: 'x' })", expected: true },
        { description: "different functions are not equal", call: "shallowEqualProps({ onClick: () => 1 }, { onClick: () => 1 })", expected: false },
        { description: "same function reference is equal", call: "(() => { const f = () => 1; return shallowEqualProps({ f }, { f }); })()", expected: true },
        { description: "objects with equal contents but new identity differ", call: "shallowEqualProps({ style: { color: 'red' } }, { style: { color: 'red' } })", expected: false },
        { description: "different key sets", call: "shallowEqualProps({ a: 1 }, { a: 1, b: undefined })", expected: false, hidden: true },
        { description: "NaN equals NaN", call: "shallowEqualProps({ n: NaN }, { n: NaN })", expected: true, hidden: true },
      ],
      solution: `function shallowEqualProps(prev, next) {
  const prevKeys = Object.keys(prev);
  const nextKeys = Object.keys(next);
  if (prevKeys.length !== nextKeys.length) return false;
  for (const key of nextKeys) {
    if (!Object.prototype.hasOwnProperty.call(prev, key)) return false;
    if (!Object.is(prev[key], next[key])) return false;
  }
  return true;
}`,
      explanation: "This is why inline functions and objects defeat `memo`: two separately created functions or objects are never `Object.is`-equal. The JSON starter fails because it drops functions and treats equal contents as equal, which `memo` does not.",
    },
    {
      kind: "code",
      id: "use-callback-slot",
      title: "Build useCallback on top of a memo slot",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createUseCallback()` returning `useCallback(fn, deps)`, which returns the previously stored function when `deps` are equal (Object.is, same length) to the previous call's deps, and otherwise stores and returns `fn`.",
      requirements: ["Return the stored function on equal deps", "Store the new function when deps change", "Compare with Object.is"],
      input: "const a = useCallback(() => 1, [x]); const b = useCallback(() => 2, [x]);",
      expectedOutput: "a === b, and b() returns 1",
      starter: `function createUseCallback() {
  return function useCallback(fn, deps) {
    return fn;
  };
}
`,
      hints: ["Keep `let stored = null` holding `{ fn, deps }`.", "Compare deps exactly like useMemo; on a hit return `stored.fn`."],
      tests: [
        { description: "same deps return the same function", call: "(() => { const useCallback = createUseCallback(); const a = useCallback(() => 1, ['x']); const b = useCallback(() => 2, ['x']); return [a === b, b()]; })()", expected: [true, 1] },
        { description: "changed deps return the new function", call: "(() => { const useCallback = createUseCallback(); useCallback(() => 1, ['x']); const b = useCallback(() => 2, ['y']); return b(); })()", expected: 2 },
        { description: "empty deps keep the first function", call: "(() => { const useCallback = createUseCallback(); const fns = [1, 2, 3].map((n) => useCallback(() => n, [])); return fns.map((f) => f()); })()", expected: [1, 1, 1], hidden: true },
      ],
      solution: `function createUseCallback() {
  let stored = null;
  const same = (a, b) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  return function useCallback(fn, deps) {
    if (stored !== null && same(stored.deps, deps)) return stored.fn;
    stored = { fn, deps };
    return fn;
  };
}`,
      explanation: "The hidden test shows the stale-closure trade-off: with `[]` deps the first function (which captured `n = 1`) is kept forever. That's exactly what happens when a real `useCallback` omits a dependency.",
    },
  ],

  quiz: [
    {
      id: "q-equivalent",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "`useCallback(fn, deps)` is equivalent to:",
      options: ["useMemo(fn, deps)", "useMemo(() => fn, deps)", "useRef(fn)", "useEffect(fn, deps)"],
      answer: 1,
      optionNotes: ["That would cache the *result* of calling fn.", null, "A ref never updates when deps change.", "Effects run after commit; they don't return values."],
      explanation: "useCallback caches the function itself, which is what `useMemo(() => fn, deps)` returns.",
    },
    {
      id: "q-no-memo-child",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Wrapping a handler in useCallback prevents a regular (non-memo) child component from re-rendering when the parent re-renders.",
      answer: false,
      explanation: "Without `memo`, a child re-renders whenever its parent does, regardless of prop identity.",
    },
    {
      id: "q-stale-callback",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After typing \"hello\", clicking Save sends an empty string. Why?",
      code: { language: "tsx", code: `const [text, setText] = useState("");\nconst save = useCallback(() => api.save(text), []);` },
      options: ["api.save is async", "The callback captured text from the first render and [] never refreshes it", "useCallback can't access state", "setText is unstable"],
      answer: 1,
      explanation: "With empty deps the first function is kept forever, and it closed over `text === \"\"`. Add `text` to the deps.",
    },
    {
      id: "q-setter-dep",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Do you need to list a `useState` setter in useCallback's dependency array?",
      options: ["Yes, always", "No, setters are stable for the component's lifetime", "Only in Strict Mode", "Only if the state is an object"],
      answer: 1,
      explanation: "React guarantees setter (and dispatch) identity is stable.",
    },
    {
      id: "q-children-memo",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "`<Panel onClose={stableClose}><p>Hi</p></Panel>` where `Panel = memo(...)`. The parent re-renders. Does Panel re-render?",
      options: [
        "No, all props are stable",
        "Yes, `children` is a new React element object every render",
        "Only if onClose changes",
        "Only in development",
      ],
      answer: 1,
      explanation: "JSX creates new element objects on each render, and `children` is just a prop, so the shallow comparison fails.",
    },
  ],

  recap: [
    "`useCallback` caches a function's identity; `useMemo` caches a computed value.",
    "`useCallback(fn, deps)` ≡ `useMemo(() => fn, deps)`.",
    "It only helps when identity is compared: `memo` children, dependency arrays, custom hook consumers.",
    "Updater functions remove state from the dependency list.",
    "Missing dependencies produce stale callbacks; setters and dispatch never need listing.",
  ],

  flashcards: [
    { id: "fc-usecallback", kind: "definition", front: "What does `useCallback` return?", back: "The same function object across renders until a dependency changes." },
    { id: "fc-vs-usememo", kind: "interview", front: "useMemo vs useCallback?", back: "useMemo caches `fn()`'s result; useCallback caches `fn` itself. `useCallback(fn, d) === useMemo(() => fn, d)`." },
    { id: "fc-memo-shallow", kind: "concept", front: "How does `memo` decide to skip a render?", back: "Shallow comparison: same keys and every prop `Object.is`-equal to the previous props." },
    { id: "fc-updater-deps", kind: "syntax", front: "Make `add` stable without depending on `items`", back: "`useCallback((x) => setItems((prev) => [...prev, x]), [])`" },
  ],

  references: [
    { label: "react.dev: useCallback", url: "https://react.dev/reference/react/useCallback" },
    { label: "react.dev: memo", url: "https://react.dev/reference/react/memo" },
    { label: "react.dev: Removing Effect Dependencies", url: "https://react.dev/learn/removing-effect-dependencies" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: Custom hooks                                                      */
/* -------------------------------------------------------------------------- */

const customHooks: Lesson = {
  slug: "custom-hooks",
  title: "Custom Hooks: Reusing Stateful Logic",
  level: "advanced",
  minutes: 40,
  summary: "Extract reusable stateful logic into your own hooks, design their APIs, and build production hooks for debouncing, local storage, fetching and online status.",
  objectives: [
    "Extract logic that uses hooks into a function whose name starts with `use`",
    "Explain why each call to a custom hook has independent state",
    "Design hook APIs: tuple vs object returns, stable functions, options",
    "Build useDebouncedValue, useLocalStorage, useFetch and useOnlineStatus",
    "Keep hook logic testable by separating pure functions from React glue",
  ],
  keyConcepts: ["Custom hook", "`use` prefix", "Rules of Hooks", "Logic reuse vs state sharing", "Return value design", "useSyncExternalStore", "Pure core, thin hook"],

  what: `A **custom hook** is a JavaScript function whose name starts with \`use\` and that **calls other hooks**. It lets you extract stateful logic (state + effects + refs + memoisation) from a component into a reusable unit:

\`\`\`tsx
function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(true);
  useEffect(() => { /* subscribe to online/offline events */ }, []);
  return isOnline;
}
\`\`\`

Custom hooks share **logic**, not **state**. Every component that calls \`useOnlineStatus()\` gets its own independent state and effects, exactly as if the code were written inline in that component.`,

  why: `As components grow, the same patterns repeat: debouncing an input, syncing with \`localStorage\`, fetching data with loading and error states, subscribing to browser events, paginating. Copy-pasting this logic means every copy must be fixed separately when a bug (a missing cleanup, a race condition) is found.

Custom hooks give these patterns a **name** and a **single implementation**. Components then read like a description of *what* they need (\`const isOnline = useOnlineStatus()\`) instead of *how* it's done. Before hooks (React 16.8, 2019), this reuse required higher-order components or render props, which wrapped components in extra layers; those patterns are covered in part B.`,

  how: `There is no special mechanism: a custom hook is **just a function call** inside your component's render. The hooks it calls are registered on the **calling component's** fiber, in order, as if they were written directly in the component. That's why:

- Each component calling the hook gets its **own** state slots.
- The hook re-runs on every render of the component and receives the latest props/state you pass it.
- The **Rules of Hooks** apply: call it only at the top level of a component or another hook, never conditionally or in loops, so the order of hook calls stays the same each render.

The \`use\` prefix is a **convention enforced by tooling**: the \`eslint-plugin-react-hooks\` linter and the React Compiler use it to recognise hooks and check the rules. A function that doesn't call any hooks should *not* be named \`use...\`; make it a regular function.`,

  subtopics: [
    {
      title: "Sharing logic, not state",
      body: `Two components calling \`useFormInput("")\` each get their own value. If you want them to share **the same** value, lift the state up to a common parent (or use context or an external store) and pass it down; a custom hook alone can't do that.

The exception is a hook that subscribes to something **outside React** (the browser's online status, a store, \`localStorage\` events): every caller sees the same external source, but each still holds its own React state or subscription.`,
    },
    {
      title: "Designing the return value",
      body: `- **Single value** for simple hooks: \`const isOnline = useOnlineStatus()\`.
- **Tuple** \`[value, setValue]\` when it mirrors \`useState\` and callers will rename it: \`const [theme, setTheme] = useLocalStorage("theme", "light")\`.
- **Object** when there are several fields and callers pick some: \`const { data, error, isLoading, refetch } = useFetch(url)\`. Objects are easier to extend without breaking callers.

Return **stable** functions (\`useCallback\` or setters) so callers can put them in dependency arrays, and memoise returned objects only if callers are likely to pass them to \`memo\` components.`,
    },
    {
      title: "Hooks that wrap effects",
      body: `Good custom hooks are focused on a **concrete use case** (\`useChatRoom\`, \`useDebouncedValue\`), not generic lifecycle wrappers like \`useMount(fn)\` or \`useEffectOnce\`. Lifecycle wrappers hide the dependency array from the linter and encourage "run once" thinking that breaks under Strict Mode.

When a hook accepts a callback (e.g. \`onMessage\`), it should not force callers to memoise it. Store it in an Effect Event (\`useEffectEvent\`, React 19.2) inside the hook so the subscription doesn't restart when the callback identity changes.`,
    },
    {
      title: "Subscribing to external stores: useSyncExternalStore",
      body: `For browser APIs and stores outside React, \`useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot?)\` is safer than \`useState\` + \`useEffect\`: it reads the value during render (no flash of the initial value) and stays consistent during concurrent rendering ("tearing" protection).

\`\`\`tsx
function subscribe(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function useOnlineStatus() {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}
\`\`\`

\`subscribe\` is defined outside the component so its identity is stable; a new \`subscribe\` each render would resubscribe every time.`,
    },
    {
      title: "Testing: a pure core and a thin hook",
      body: `Put calculations and state transitions in **pure functions** (a reducer, a pagination calculator, a debounce scheduler) and keep the hook as thin glue that wires them to \`useState\`/\`useReducer\`/\`useEffect\`. Pure functions are tested with plain unit tests; the hook itself is tested with React Testing Library's \`renderHook\` (part B covers testing). This is also how the runnable examples in this lesson work: they model the core logic without React.`,
    },
  ],

  syntax: {
    body: "A custom hook is a function starting with `use` that calls other hooks and returns whatever the component needs.",
    code: {
      language: "tsx",
      code: `import { useEffect, useState } from "react";

export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id); // a newer value cancels the pending update
  }, [value, delayMs]);

  return debounced;
}

// Usage
function Search() {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 400);
  const { data } = useFetch("/api/search?q=" + encodeURIComponent(debouncedQuery));
  // ...
}`,
    },
  },

  examples: [
    {
      id: "debounce-timeline",
      title: "The logic of useDebouncedValue as a timeline",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Each change schedules an update after delayMs; a newer change cancels it
// (that's the effect cleanup). Returns the moments the debounced value updates.
function debounceTimeline(changes, delayMs) {
  const emitted = [];
  for (let i = 0; i < changes.length; i++) {
    const fireAt = changes[i].t + delayMs;
    const next = changes[i + 1];
    const cancelled = next !== undefined && next.t < fireAt;
    if (!cancelled) emitted.push(changes[i].value + " @" + fireAt + "ms");
  }
  return emitted;
}

const typing = [
  { t: 0, value: "r" },
  { t: 120, value: "re" },
  { t: 250, value: "rea" },
  { t: 900, value: "reac" },
  { t: 1000, value: "react" },
];

console.log(debounceTimeline(typing, 300));
console.log("requests saved:", typing.length - debounceTimeline(typing, 300).length);`,
      expectedOutput: `[ 'rea @550ms', 'react @1300ms' ]
requests saved: 3`,
      explanation: "Every keystroke re-runs the hook's effect. The cleanup clears the previous timeout, so only values that stay unchanged for the full delay are emitted. Five keystrokes produce two fetches.",
    },
    {
      id: "pagination-core",
      title: "A pure core for usePagination",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function paginate(totalItems, pageSize, requestedPage) {
  const pageCount = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(Math.max(1, requestedPage), pageCount); // clamp
  const start = (page - 1) * pageSize;
  const end = Math.min(start + pageSize, totalItems);
  return { page, pageCount, start, end, hasPrev: page > 1, hasNext: page < pageCount };
}

console.log(paginate(95, 10, 1));
console.log(paginate(95, 10, 10));
console.log(paginate(95, 10, 42)); // out of range → last page
console.log(paginate(0, 10, 1));   // empty list still has one page

/* The hook is thin glue around it:
function usePagination(totalItems, pageSize) {
  const [requested, setRequested] = useState(1);
  const info = paginate(totalItems, pageSize, requested);
  return { ...info, next: () => setRequested(info.page + 1), prev: () => setRequested(info.page - 1) };
} */`,
      expectedOutput: `{ page: 1, pageCount: 10, start: 0, end: 10, hasPrev: false, hasNext: true }
{ page: 10, pageCount: 10, start: 90, end: 95, hasPrev: true, hasNext: false }
{ page: 10, pageCount: 10, start: 90, end: 95, hasPrev: true, hasNext: false }
{ page: 1, pageCount: 1, start: 0, end: 0, hasPrev: false, hasNext: false }`,
      explanation: "All the tricky arithmetic (rounding up, clamping, the short last page, the empty list) lives in a pure function that's trivial to test. The hook just stores the requested page and derives everything else during render, so it can never be out of sync when `totalItems` shrinks.",
    },
    {
      id: "fetch-state-machine",
      title: "The state machine behind useFetch",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `type FetchState<T> =
  | { status: "idle" }
  | { status: "loading"; data?: T }
  | { status: "success"; data: T }
  | { status: "error"; error: string; data?: T };

type FetchAction<T> =
  | { type: "start" }
  | { type: "resolve"; data: T }
  | { type: "reject"; error: string };

function fetchReducer<T>(state: FetchState<T>, action: FetchAction<T>): FetchState<T> {
  const previous = "data" in state ? state.data : undefined;
  switch (action.type) {
    case "start":
      return { status: "loading", data: previous }; // keep stale data while refetching
    case "resolve":
      return { status: "success", data: action.data };
    case "reject":
      return { status: "error", error: action.error, data: previous };
  }
}

let state: FetchState<string[]> = { status: "idle" };
const actions: FetchAction<string[]>[] = [
  { type: "start" },
  { type: "resolve", data: ["Ada", "Linus"] },
  { type: "start" },
  { type: "reject", error: "HTTP 500" },
];
for (const action of actions) {
  state = fetchReducer(state, action);
  console.log(action.type.padEnd(8), JSON.stringify(state));
}`,
      expectedOutput: `start    {"status":"loading"}
resolve  {"status":"success","data":["Ada","Linus"]}
start    {"status":"loading","data":["Ada","Linus"]}
reject   {"status":"error","error":"HTTP 500","data":["Ada","Linus"]}`,
      explanation: "A `useFetch` hook can hold this state with `useReducer(fetchReducer, { status: \"idle\" })`, dispatching `start` in its effect and `resolve`/`reject` when the race-safe request settles. Keeping previous data during refetches avoids flashing an empty screen. `JSON.stringify` drops the `data: undefined` on the first loading state.",
    },
    {
      id: "use-fetch-tsx",
      title: "Real-world: useFetch and useLocalStorage",
      level: "real-world",
      language: "tsx",
      code: `import { useCallback, useEffect, useReducer, useState } from "react";

export function useFetch<T>(url: string | null) {
  const [state, dispatch] = useReducer(fetchReducer<T>, { status: "idle" } as FetchState<T>);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (url === null) return; // allow callers to skip fetching
    const controller = new AbortController();
    dispatch({ type: "start" });
    fetch(url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json() as Promise<T>;
      })
      .then((data) => dispatch({ type: "resolve", data }))
      .catch((err: Error) => {
        if (err.name !== "AbortError") dispatch({ type: "reject", error: err.message });
      });
    return () => controller.abort();
  }, [url, reloadToken]);

  const refetch = useCallback(() => setReloadToken((n) => n + 1), []); // stable
  return { ...state, refetch };
}

export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    const stored = localStorage.getItem(key); // lazy: read once on mount
    return stored !== null ? (JSON.parse(stored) as T) : initial;
  });

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue] as const; // tuple, like useState
}

// Usage
function Users() {
  const [pageSize, setPageSize] = useLocalStorage("users.pageSize", 20);
  const { status, data, error, refetch } = useFetch<User[]>("/api/users?limit=" + pageSize);
  // ...
}`,
      explanation: "Each hook has one focused job, returns a shape suited to its callers (object vs tuple) and returns stable functions. `useFetch` composes `useReducer`, `useState`, `useEffect` and `useCallback`; components calling it each get their own request and state. In production you'd usually reach for TanStack Query (part B) which adds caching and deduplication, but the shape of the API is the same.",
    },
  ],

  visualization: {
    id: "react-stale-closure",
    caption: "Custom hooks are re-run on every render and their effects capture that render's arguments. Use the stale-closure demo to see why a hook like `useInterval(callback)` must keep the latest callback (via an Effect Event) instead of capturing the first one.",
  },

  internals: `### Hooks are just calls in order

React has no registry of custom hooks. When \`ProfilePage\` calls \`useFetch(url)\`, and \`useFetch\` calls \`useReducer\`, \`useState\`, \`useEffect\` and \`useCallback\`, those four hooks are appended to **ProfilePage's** hook list (on its fiber) in call order. React DevTools reconstructs the "custom hook" grouping by inspecting call stacks in development.

That is why:

- Two components calling the same hook have independent state.
- Calling a hook conditionally would shift the order of every later hook and React would hand the wrong state to the wrong call. React detects some of these mismatches in development and throws "Rendered more/fewer hooks than during the previous render".

### Why the \`use\` prefix matters

The linter treats any function named \`use[A-Z]...\` as a hook: it checks that hooks inside it are called unconditionally and that it's only called from components or other hooks. The React Compiler uses the same convention to decide what it may memoise. React 19's \`use(promise | context)\` API is special: it may be called conditionally, but it is still only allowed in components and hooks.

### useSyncExternalStore under the hood

React calls \`getSnapshot\` during render and again before committing; if the snapshot changed during a concurrent render, React re-renders synchronously so all components show the same value (no tearing). \`getSnapshot\` must return a cached/immutable value: returning a new object every call causes an infinite loop.`,

  mistakes: [
    {
      title: "Naming a regular function use...",
      explanation: "A function that calls no hooks isn't a hook. The `use` prefix makes the linter impose hook rules on callers (no conditional calls) for no reason.",
      wrong: { language: "tsx", code: `function useSorted(items: Item[]) {\n  return items.toSorted(byName); // no hooks inside\n}` },
      right: { language: "tsx", code: `function getSorted(items: Item[]) {\n  return items.toSorted(byName);\n}` },
    },
    {
      title: "Expecting a hook to share state between components",
      explanation: "Each call has its own state. To share, lift state up, use context, or subscribe to an external store.",
      wrong: { language: "tsx", code: `// Header and Sidebar both call useCart() and expect the same items\nfunction useCart() {\n  const [items, setItems] = useState<Item[]>([]);\n  return { items, setItems };\n}` },
      right: { language: "tsx", code: `const CartContext = createContext<CartApi | null>(null);\nfunction useCart() {\n  const cart = use(CartContext);\n  if (!cart) throw new Error("useCart must be used inside <CartProvider>");\n  return cart;\n}` },
    },
    {
      title: "Generic lifecycle hooks",
      explanation: "`useMount(fn)` hides dependencies from the linter and leads to stale values. Write a hook for the concrete purpose instead.",
      wrong: { language: "tsx", code: `function useMount(fn: () => void) {\n  useEffect(() => { fn(); }, []); // fn's deps are invisible\n}` },
      right: { language: "tsx", code: `function useChatRoom(roomId: string) {\n  useEffect(() => {\n    const c = createConnection(roomId);\n    c.connect();\n    return () => c.disconnect();\n  }, [roomId]);\n}` },
    },
    {
      title: "Returning new functions on every render",
      explanation: "Callers who put returned functions in dependency arrays will re-run effects every render. Return setters or `useCallback`-wrapped functions.",
      wrong: { language: "tsx", code: `return { data, refetch: () => setToken((n) => n + 1) };` },
      right: { language: "tsx", code: `const refetch = useCallback(() => setToken((n) => n + 1), []);\nreturn { data, refetch };` },
    },
  ],

  bestPractices: [
    "Start the name with `use` only if the function calls hooks; give it a name describing its purpose (`useOnlineStatus`, not `useEffectWrapper`).",
    "Extract a custom hook when logic repeats or when it makes a component read as a description of intent.",
    "Keep the core logic pure (reducers, calculators) and the hook thin, so it's easy to test.",
    "Return stable functions and choose tuple vs object deliberately.",
    "Use `useSyncExternalStore` for subscriptions to external sources; keep `subscribe` outside the component.",
    "Accept callbacks without requiring callers to memoise them; wrap them with `useEffectEvent` inside the hook.",
  ],

  interview: [
    {
      question: "What is a custom hook and what are its rules?",
      answer: "A function whose name starts with `use` and which calls other hooks, used to reuse stateful logic. It follows the Rules of Hooks: called only at the top level of components or other hooks, never conditionally or in loops, so the hook call order is stable across renders.",
      level: "beginner",
    },
    {
      question: "If two components call the same custom hook, do they share state?",
      answer: "No. Each call registers its own hooks on the calling component's fiber, so each gets independent state and effects. Custom hooks share logic; to share state you lift it up, use context, or subscribe to an external store.",
      level: "intermediate",
    },
    {
      question: "Why use useSyncExternalStore instead of useState + useEffect for subscriptions?",
      answer: "It reads the external value during render (no initial mismatch frame), supports a server snapshot for SSR, and prevents tearing in concurrent rendering by re-rendering synchronously if the snapshot changes mid-render. It also handles subscribe/unsubscribe for you.",
      level: "advanced",
    },
    {
      question: "How would you design and test a useFetch hook?",
      answer: "Model state with a reducer (idle/loading/success/error, keeping previous data), run the request in an effect keyed on the URL, make it race-safe with AbortController, return an object with stable `refetch`. Unit-test the reducer as a pure function and test the hook with renderHook and a mocked fetch. In production, prefer TanStack Query for caching and deduplication.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "pagination",
      title: "Pagination math for usePagination",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `getPagination(totalItems, pageSize, page)` returning `{ page, pageCount, start, end, hasPrev, hasNext }`. `pageCount` is at least 1. Clamp `page` to `[1, pageCount]`. `start` is the zero-based index of the first item on the page and `end` the exclusive end index (never above `totalItems`).",
      requirements: ["pageCount = ceil(total / size), minimum 1", "Clamp the page", "end never exceeds totalItems", "hasPrev / hasNext booleans"],
      input: "getPagination(25, 10, 3)",
      expectedOutput: "{ page: 3, pageCount: 3, start: 20, end: 25, hasPrev: true, hasNext: false }",
      starter: `function getPagination(totalItems, pageSize, page) {
  const pageCount = totalItems / pageSize;
  const start = page * pageSize;
  return { page, pageCount, start, end: start + pageSize, hasPrev: page > 0, hasNext: true };
}
`,
      hints: [
        "Use `Math.ceil` and `Math.max(1, ...)` for pageCount.",
        "Clamp with `Math.min(Math.max(1, page), pageCount)`.",
        "Pages are 1-based but indices are 0-based: `start = (page - 1) * pageSize`.",
      ],
      tests: [
        { description: "last partial page", call: "getPagination(25, 10, 3)", expected: { page: 3, pageCount: 3, start: 20, end: 25, hasPrev: true, hasNext: false } },
        { description: "first page", call: "getPagination(25, 10, 1)", expected: { page: 1, pageCount: 3, start: 0, end: 10, hasPrev: false, hasNext: true } },
        { description: "page above range is clamped", call: "getPagination(25, 10, 9)", expected: { page: 3, pageCount: 3, start: 20, end: 25, hasPrev: true, hasNext: false } },
        { description: "page below range is clamped", call: "getPagination(25, 10, 0).page", expected: 1, hidden: true },
        { description: "empty list", call: "getPagination(0, 10, 1)", expected: { page: 1, pageCount: 1, start: 0, end: 0, hasPrev: false, hasNext: false }, hidden: true },
      ],
      solution: `function getPagination(totalItems, pageSize, page) {
  const pageCount = Math.max(1, Math.ceil(totalItems / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const start = (current - 1) * pageSize;
  const end = Math.min(start + pageSize, totalItems);
  return {
    page: current,
    pageCount,
    start,
    end,
    hasPrev: current > 1,
    hasNext: current < pageCount,
  };
}`,
      explanation: "A `usePagination` hook stores only the requested page in state and derives this object during render. Clamping during render (instead of correcting state in an effect) means deleting items from the last page instantly shows a valid page.",
    },
    {
      kind: "code",
      id: "fetch-reducer",
      title: "The reducer behind useFetch",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `fetchReducer(state, action)`. States: `{ status: \"idle\" }`, `{ status: \"loading\", data }`, `{ status: \"success\", data }`, `{ status: \"error\", error, data }`. Actions: `start` → loading, keeping any previous `data`; `resolve` (with `data`) → success; `reject` (with `error`) → error, keeping previous `data`. Unknown actions return the same state object. When there's no previous data, use `data: null`.",
      requirements: ["Pure: return new objects, never mutate", "Keep previous data on start and reject", "Return the same state for unknown actions"],
      input: "fetchReducer({ status: 'success', data: [1] }, { type: 'start' })",
      expectedOutput: "{ status: 'loading', data: [1] }",
      starter: `function fetchReducer(state, action) {
  switch (action.type) {
    case "start":
      return { status: "loading" };
  }
}
`,
      hints: [
        "Compute `const previous = state.data ?? null` once at the top.",
        "Use a `switch` on `action.type` with a `default: return state`.",
      ],
      tests: [
        { description: "idle → loading", call: "fetchReducer({ status: 'idle' }, { type: 'start' })", expected: { status: "loading", data: null } },
        { description: "loading → success", call: "fetchReducer({ status: 'loading', data: null }, { type: 'resolve', data: [1, 2] })", expected: { status: "success", data: [1, 2] } },
        { description: "refetch keeps data", call: "fetchReducer({ status: 'success', data: [1] }, { type: 'start' })", expected: { status: "loading", data: [1] } },
        { description: "error keeps data", call: "fetchReducer({ status: 'loading', data: [1] }, { type: 'reject', error: 'HTTP 500' })", expected: { status: "error", error: "HTTP 500", data: [1] } },
        { description: "unknown action returns same object", call: "(() => { const s = { status: 'idle' }; return fetchReducer(s, { type: 'nope' }) === s; })()", expected: true, hidden: true },
        { description: "does not mutate the input", call: "(() => { const s = { status: 'success', data: [1] }; fetchReducer(s, { type: 'start' }); return s.status; })()", expected: "success", hidden: true },
      ],
      solution: `function fetchReducer(state, action) {
  const previous = state.data ?? null;
  switch (action.type) {
    case "start":
      return { status: "loading", data: previous };
    case "resolve":
      return { status: "success", data: action.data };
    case "reject":
      return { status: "error", error: action.error, data: previous };
    default:
      return state;
  }
}`,
      explanation: "Returning the same object for unknown actions lets React bail out of re-rendering (`Object.is` equal). Keeping `data` during loading and error lets the UI show stale results with a spinner or an error banner instead of a blank page. `useReducer` is covered in depth in the State Hooks module.",
    },
    {
      kind: "self-check",
      id: "use-online-status",
      title: "Write useOnlineStatus with useSyncExternalStore",
      difficulty: "hard",
      language: "tsx",
      prompt: "Write a `useOnlineStatus()` hook that returns `true`/`false` from `navigator.onLine`, updates on the `online`/`offline` events, works with server rendering, and is used by two components (`StatusBar`, `SaveButton`) that each disable/annotate themselves when offline.",
      requirements: ["Use useSyncExternalStore", "Define subscribe outside the hook", "Provide a server snapshot", "Use the hook in two components"],
      hints: ["`subscribe(callback)` adds two listeners and returns a function removing both.", "`getSnapshot` is `() => navigator.onLine`; the server snapshot can be `() => true`."],
      checklist: [
        "`subscribe` is a module-level function adding and removing both `online` and `offline` listeners",
        "The hook returns `useSyncExternalStore(subscribe, () => navigator.onLine, () => true)`",
        "The hook name starts with `use` and contains no conditional hook calls",
        "Both components call the hook independently and render correctly offline",
        "No `useEffect` + `useState` pair is needed",
      ],
      solution: `import { useSyncExternalStore } from "react";

function subscribe(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function useOnlineStatus() {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine, // client snapshot (a boolean: stable by value)
    () => true              // server snapshot: assume online during SSR
  );
}

export function StatusBar() {
  const isOnline = useOnlineStatus();
  return <p>{isOnline ? "Online" : "Disconnected"}</p>;
}

export function SaveButton({ onSave }: { onSave(): void }) {
  const isOnline = useOnlineStatus();
  return (
    <button disabled={!isOnline} onClick={onSave}>
      {isOnline ? "Save" : "Reconnecting..."}
    </button>
  );
}`,
      explanation: "Both components share the logic but each has its own subscription. Because `subscribe` has a stable identity, React subscribes once per component. The snapshot is a primitive boolean, so `getSnapshot` returns equal values between changes and avoids re-render loops.",
    },
  ],

  quiz: [
    {
      id: "q-shared-state",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "`Header` and `Footer` both call `useCounter()`, which uses `useState(0)`. Header increments its count. What happens to Footer's count?",
      options: ["It increments too", "It stays 0: each call has its own state", "It throws", "It resets Header's count"],
      answer: 1,
      explanation: "Custom hooks share logic, not state. Each component's call creates its own state slot.",
    },
    {
      id: "q-prefix",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A helper that only formats a date (no hooks inside) should be named `useFormattedDate`.",
      answer: false,
      explanation: "Only functions that call hooks should use the `use` prefix; otherwise the hook rules are imposed for no reason.",
    },
    {
      id: "q-conditional",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What's wrong with this component?",
      code: { language: "tsx", code: `function Profile({ userId }: { userId?: string }) {\n  if (!userId) return <Login />;\n  const user = useFetch("/api/users/" + userId);\n  return <Card user={user} />;\n}` },
      options: [
        "Nothing",
        "useFetch is called conditionally (after an early return), violating the Rules of Hooks",
        "useFetch must be called inside useEffect",
        "Custom hooks can't receive strings",
      ],
      answer: 1,
      explanation: "On renders with and without `userId`, a different number of hooks run. Call the hook unconditionally (e.g. `useFetch(userId ? url : null)`) before any early return.",
    },
    {
      id: "q-debounce-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With `useDebouncedValue(value, 300)`, the value changes at 0 ms, 100 ms and 200 ms and then stops. When does the debounced value update, and to which value?",
      options: ["At 300 ms to the first value", "At 500 ms to the third value", "Three times", "At 600 ms to the third value"],
      answer: 1,
      explanation: "Each change's effect cleanup cancels the previous timeout. Only the last change (at 200 ms) survives for 300 ms, firing at 500 ms.",
    },
    {
      id: "q-return-shape",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which are good custom hook API decisions? (Select all that apply)",
      options: [
        "Return `[value, setValue]` from `useLocalStorage`, mirroring useState",
        "Return `{ data, error, status, refetch }` from `useFetch`",
        "Return a new `refetch` arrow function on every render",
        "Write `useMount(fn)` to run any function once",
      ],
      answers: [0, 1],
      explanation: "Tuples suit useState-like hooks; objects suit multi-field results. Returned functions should be stable, and generic lifecycle wrappers hide dependencies.",
    },
    {
      id: "q-uses",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which built-in hook subscribes to an external store and protects against tearing in concurrent rendering?",
      accepted: ["useSyncExternalStore"],
      explanation: "`useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)`.",
    },
  ],

  recap: [
    "A custom hook is a `use`-prefixed function that calls hooks; it reuses logic, not state.",
    "Its hooks are registered on the calling component, in order, so the Rules of Hooks apply.",
    "Choose single value, tuple or object returns deliberately; return stable functions.",
    "Prefer purpose-specific hooks (`useChatRoom`) over lifecycle wrappers (`useMount`).",
    "Use `useSyncExternalStore` for external subscriptions and `useEffectEvent` for callbacks passed to hooks.",
    "Keep a pure, tested core (reducers, calculators) behind a thin hook.",
  ],

  flashcards: [
    { id: "fc-custom", kind: "definition", front: "What is a custom hook?", back: "A function starting with `use` that calls other hooks to package reusable stateful logic." },
    { id: "fc-share", kind: "concept", front: "Do custom hooks share state between components?", back: "No: each call has its own state. They share **logic**." },
    { id: "fc-uses", kind: "syntax", front: "Signature of useSyncExternalStore", back: "`useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot?)`" },
    { id: "fc-lifecycle", kind: "mistake", front: "Why avoid `useMount(fn)`?", back: "It hides dependencies from the linter and encourages \"run once\" logic that goes stale; write purpose-specific hooks." },
  ],

  references: [
    { label: "react.dev: Reusing Logic with Custom Hooks", url: "https://react.dev/learn/reusing-logic-with-custom-hooks" },
    { label: "react.dev: Rules of Hooks", url: "https://react.dev/reference/rules/rules-of-hooks" },
    { label: "react.dev: useSyncExternalStore", url: "https://react.dev/reference/react/useSyncExternalStore" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const memoizationAndCustomHooks: Module = {
  slug: "memoization-and-custom-hooks",
  title: "useMemo, useCallback and Custom Hooks",
  level: "advanced",
  introduction: `This module completes the core hooks. \`useMemo\` and \`useCallback\` cache values and functions between renders, either to skip expensive work or to keep identities stable for \`memo\` children and dependency arrays. You'll see exactly how React compares dependencies, why memoisation is a hint rather than a guarantee, and when it's not worth it. Then you'll package everything you've learned (state, reducers, effects, refs and memoisation) into **custom hooks**: reusable, testable units of stateful logic with well-designed APIs.`,
  objectives: [
    "Use useMemo to skip expensive calculations and stabilise object identities",
    "Use useCallback for stable functions where identity is compared",
    "Explain how memo(), useMemo and useCallback work together via Object.is",
    "Design, build and test custom hooks with clear APIs",
  ],
  lessons: [useMemoLesson, useCallbackLesson, customHooks],
  quiz: [
    {
      id: "m-memo-vs-callback",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which hook would you use to keep an `onSelect` handler's identity stable for a `memo` child?",
      options: ["useMemo", "useCallback", "useRef", "useEffect"],
      answer: 1,
      explanation: "`useCallback` caches the function itself. (`useMemo(() => fn, deps)` would also work, but useCallback is the idiomatic shorthand.)",
    },
    {
      id: "m-identity",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log on the second render if `id` didn't change?",
      code: { language: "tsx", code: `const opts = useMemo(() => ({ id }), [id]);\nconst prev = useRef(opts);\nuseEffect(() => {\n  console.log(prev.current === opts);\n  prev.current = opts;\n});` },
      options: ["true", "false", "undefined", "It throws"],
      answer: 0,
      explanation: "With unchanged deps, useMemo returns the same object, so the identity comparison is true.",
    },
    {
      id: "m-memo-useless",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`useCallback` improves performance even when the callback is passed only to a `<button onClick>`.",
      answer: false,
      explanation: "DOM elements don't compare handler identity, so there's nothing to skip; the hook only adds overhead.",
    },
    {
      id: "m-hook-state",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You extract `useCart()` with `useState` inside, and call it from both `Header` and `CartPage`. Adding an item on CartPage doesn't update Header's badge. Why?",
      options: [
        "Custom hooks must be wrapped in memo",
        "Each call has its own state; shared state must be lifted, put in context, or in an external store",
        "useState can't hold arrays",
        "Header needs a key",
      ],
      answer: 1,
      explanation: "Custom hooks share logic, not state.",
    },
    {
      id: "m-rules",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements are true? (Select all that apply)",
      options: [
        "useMemo and useCallback compare dependencies with Object.is",
        "useMemo keeps a cache of every past result",
        "A function named useX that calls hooks must follow the Rules of Hooks",
        "The React Compiler can insert memoisation automatically",
      ],
      answers: [0, 2, 3],
      explanation: "Only the latest result is cached per call site; everything else is true.",
    },
  ],
  assignment: {
    title: "A reusable data table toolkit",
    brief: "Build a set of custom hooks and a memoised table for a product list of 20,000 generated rows: search with debouncing, sorting, pagination and a persisted page size. Use profiling to justify every memoisation.",
    requirements: [
      "`useDebouncedValue(value, delay)` used for the search box",
      "`usePagination(total, pageSize)` with a pure, unit-tested `getPagination` core",
      "`useLocalStorage(key, initial)` to persist the page size",
      "A `useMemo` that filters and sorts the rows, keyed on the debounced query and sort field",
      "A `memo(TableBody)` receiving the visible rows and `useCallback` handlers for row selection",
    ],
    acceptanceCriteria: [
      "Typing in the search box stays responsive (no visible lag) with 20,000 rows",
      "Selecting a row does not re-run the filter/sort (verified with a console count or the Profiler)",
      "Page size survives a reload, and deleting rows from the last page never leaves an empty page",
      "Each hook has its own file, starts with `use`, and its pure core has unit tests",
    ],
    stretchGoals: [
      "Add `useOnlineStatus()` with useSyncExternalStore and disable actions while offline",
      "Enable the React Compiler and compare Profiler results with and without manual memoisation",
    ],
  },
  summary: [
    "useMemo caches a calculation's result; useCallback caches a function; both compare deps with Object.is.",
    "Memoisation matters for expensive work and for identities compared by memo(), effects and context.",
    "It's a performance hint, not a guarantee; keep calculations pure and measure first.",
    "Custom hooks package stateful logic under a `use` name; each call has independent state.",
    "Good hooks are purpose-specific, return stable functions and keep a pure, testable core.",
  ],
};

export default memoizationAndCustomHooks;
