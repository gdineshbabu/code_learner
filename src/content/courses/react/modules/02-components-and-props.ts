import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Components                                                        */
/* -------------------------------------------------------------------------- */

const components: Lesson = {
  slug: "components",
  title: "Components: Pure Functions That Describe UI",
  level: "beginner",
  minutes: 30,
  summary: "Define, nest and export function components, follow the purity rule, and understand why component identity and position matter.",
  objectives: [
    "Write and compose function components with correct naming and exports",
    "Explain why components must be pure during render and spot impurities",
    "Explain why defining a component inside another component is a bug",
    "Recognise class components in legacy code and map them to modern equivalents",
  ],
  keyConcepts: ["Function component", "Capitalised names", "Purity", "Idempotent render", "Component identity", "Strict Mode double render", "Class components (legacy)"],

  what: `A **component** is a JavaScript function whose name starts with a capital letter and which returns JSX (or \`null\`). It is the unit of reuse in React: a button, a product card, a whole page.

\`\`\`tsx
function Avatar() {
  return <img src="/ada.png" alt="Ada Lovelace" />;
}
\`\`\`

Components can render other components, so an application is a **tree**: \`App\` renders \`Layout\`, which renders \`Sidebar\` and \`Page\`, and so on. React calls each component function to find out what it should display.`,

  why: `Components let you split a large UI into independent pieces with clear inputs, which brings the same benefits functions bring to ordinary code:

- **Reuse.** Write \`<PriceTag>\` once, use it on the product page, cart and checkout.
- **Encapsulation.** Each component owns its markup, logic and state; changes in one rarely break another.
- **Testability and ownership.** A component can be rendered in isolation, documented in Storybook, and owned by one team in a design system.

Because React may call components at any time and in any order, they must behave like **pure functions** of their inputs. That rule is what makes features like concurrent rendering, Suspense and the React Compiler possible.`,

  how: `When React renders, it encounters an element whose \`type\` is your function. It calls the function with the element's props and takes the returned elements as that component's output, then repeats for any child components it finds. The result is a tree of host elements that React reconciles with the DOM.

Two properties follow:

1. **React decides when to call your component.** It calls it for the initial render and every time it or an ancestor re-renders. You never call components yourself (\`Avatar()\`); you render them (\`<Avatar />\`), which lets React attach state and hooks to the right instance.
2. **Identity is by type and position.** React recognises "the same component" by the function reference (\`type\`) at the same position in the tree. If the function reference changes, React sees a new component and throws away the old state and DOM.`,

  subtopics: [
    {
      title: "Defining, nesting and exporting",
      body: `- Name components in **PascalCase**. Lowercase JSX tags are treated as DOM elements.
- Return a single root (use a Fragment for siblings), or \`null\` to render nothing.
- Define components at the **top level** of a module. Nest them by *rendering*, not by *defining* one inside another.
- Use **named exports** for most components (easier refactors and auto-imports) and default exports where a framework requires them (for example Next.js \`page.tsx\`).

One component per file is a common convention but not a rule; small private helpers can live next to the component that uses them.`,
      code: {
        language: "tsx",
        filename: "Gallery.tsx",
        code: `function Profile() {
  return <img src="https://i.imgur.com/MK3eW3As.jpg" alt="Katherine Johnson" />;
}

export function Gallery() {
  return (
    <section>
      <h1>Amazing scientists</h1>
      <Profile />
      <Profile />
      <Profile />
    </section>
  );
}`,
      },
    },
    {
      title: "Purity: same inputs, same output, no side effects",
      body: `A pure component:

1. **Minds its own business.** It does not change objects or variables that existed before it was called (module variables, props, state objects, the DOM).
2. **Same inputs, same output.** Given the same props, state and context, it returns the same JSX.

Local mutation is fine: creating an array *inside* render and pushing into it is not a side effect because nobody else can see it. Side effects (fetching, subscriptions, timers, analytics, writing to \`localStorage\`) belong in **event handlers** or, as a last resort, in **effects**.

> [!TIP]
> In development, \`<StrictMode>\` calls each component function twice and discards one result. A pure component produces identical output both times; an impure one reveals itself (duplicated items, counters that jump by two).`,
    },
    {
      title: "Never define components inside components",
      body: `A component defined inside another component's body is a **new function on every render**. React compares element types by reference, sees a different type at that position, and **unmounts the old subtree and mounts a new one**: state is lost, inputs lose focus, effects re-run, and performance suffers.

Move the inner component to the top level and pass what it needs as props.`,
      code: {
        language: "tsx",
        code: `// ❌ SearchBox is re-created on every render of Page:
function Page() {
  const [query, setQuery] = useState("");
  function SearchBox() {
    return <input value={query} onChange={(e) => setQuery(e.target.value)} />;
  }
  return <SearchBox />; // input loses focus after each keystroke
}

// ✅ Top-level component, data via props:
function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input value={value} onChange={(e) => onChange(e.target.value)} />;
}
function Page() {
  const [query, setQuery] = useState("");
  return <SearchBox value={query} onChange={setQuery} />;
}`,
      },
    },
    {
      title: "Class components (legacy)",
      body: `Before hooks (React 16.8, 2019) stateful components were classes extending \`React.Component\` with \`this.state\`, \`this.setState\` and lifecycle methods (\`componentDidMount\`, \`componentDidUpdate\`, \`componentWillUnmount\`). They are still supported but not recommended for new code.

| Class | Function equivalent |
|---|---|
| \`this.state\` / \`setState\` | \`useState\` / \`useReducer\` |
| \`componentDidMount\` + \`componentWillUnmount\` | \`useEffect\` with cleanup |
| \`shouldComponentUpdate\` / \`PureComponent\` | \`memo\` |
| \`this.context\` | \`useContext\` / \`use\` |

The one feature with no hook equivalent is **error boundaries** (\`componentDidCatch\`), covered in the Error boundaries lesson.`,
    },
  ],

  syntax: {
    body: "A typed function component. Props are covered in the next lesson; here notice the capitalised name, the single root and the return of `null` for 'nothing'.",
    code: {
      language: "tsx",
      code: `type Props = { title: string; hidden?: boolean };

export function SectionHeading({ title, hidden = false }: Props) {
  if (hidden) return null;          // render nothing
  return <h2 className="section">{title}</h2>;
}

// Arrow functions work too:
export const Divider = () => <hr className="divider" />;`,
    },
  },

  examples: [
    {
      id: "components-are-functions",
      title: "Components are called by the renderer, not by you",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const h = (type, props = {}, ...children) => ({ type, props: { ...props, children } });

function Title(props) { return h("h1", {}, props.text); }
function Card(props) { return h("div", { className: "card" }, h(Title, { text: props.title }), h("p", {}, props.body)); }

// A minimal renderer that expands components into host elements.
let calls = [];
function resolve(node) {
  if (typeof node !== "object" || node === null) return node;
  if (typeof node.type === "function") {
    calls.push(node.type.name);
    return resolve(node.type(node.props));
  }
  return { type: node.type, children: node.props.children.map(resolve) };
}

const tree = resolve(h(Card, { title: "Hooks", body: "Reuse logic" }));
console.log(calls);
console.log(JSON.stringify(tree));`,
      expectedOutput: `[ 'Card', 'Title' ]
{"type":"div","children":[{"type":"h1","children":["Hooks"]},{"type":"p","children":["Reuse logic"]}]}`,
      explanation: "The renderer calls `Card`, finds a `Title` element in its output, and calls `Title`. The final tree contains only host elements. React works the same way but also keeps a fiber for each component call so state can be attached to it.",
    },
    {
      id: "impure-component",
      title: "An impure component gives different output for the same input",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// ❌ Impure: mutates a variable that exists outside the component.
let guest = 0;
function CupImpure() {
  guest = guest + 1;
  return "Tea cup for guest #" + guest;
}

// ✅ Pure: everything it needs comes in as input.
function Cup({ guest }) {
  return "Tea cup for guest #" + guest;
}

// Strict Mode renders twice in development:
console.log(CupImpure(), "|", CupImpure());
console.log(Cup({ guest: 1 }), "|", Cup({ guest: 1 }));`,
      expectedOutput: `Tea cup for guest #1 | Tea cup for guest #2
Tea cup for guest #1 | Tea cup for guest #1`,
      explanation: "Calling the impure version twice with the same (empty) input produces different results; this is exactly what Strict Mode's double render exposes. The pure version is safe to call any number of times.",
    },
    {
      id: "identity-by-reference",
      title: "Why inner component definitions reset state",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// React keeps a component's state only if the element type at that
// position is the *same function reference* as last render.
function sameComponent(prevType, nextType) {
  return prevType === nextType;
}

function TopLevelInput() {}
function renderParentGood() { return TopLevelInput; }

function renderParentBad() {
  function InnerInput() {}  // new function object on every call
  return InnerInput;
}

console.log("top-level keeps state:", sameComponent(renderParentGood(), renderParentGood()));
console.log("inner keeps state:", sameComponent(renderParentBad(), renderParentBad()));`,
      expectedOutput: `top-level keeps state: true
inner keeps state: false`,
      explanation: "Each call to `renderParentBad` creates a brand-new `InnerInput` function, so React sees a different type every render, unmounts the old instance (losing state and DOM focus) and mounts a fresh one.",
    },
    {
      id: "real-world-card",
      title: "Real-world: composing a product card from small components",
      level: "real-world",
      language: "tsx",
      filename: "ProductCard.tsx",
      code: `type Product = { id: string; name: string; priceCents: number; imageUrl: string; stock: number };

function formatPrice(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

function StockLabel({ stock }: { stock: number }) {
  if (stock === 0) return <span className="out">Out of stock</span>;
  if (stock < 5) return <span className="low">Only {stock} left</span>;
  return null;
}

function Price({ cents }: { cents: number }) {
  return <p className="price">{formatPrice(cents)}</p>;
}

export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="product-card">
      <img src={product.imageUrl} alt="" loading="lazy" />
      <h3>{product.name}</h3>
      <Price cents={product.priceCents} />
      <StockLabel stock={product.stock} />
    </article>
  );
}`,
      explanation: "Each piece is a pure function of its props. `formatPrice` is an ordinary helper (not a component; it returns a string). `StockLabel` returns `null` when there is nothing to show. All components are declared at module top level and composed by rendering.",
    },
  ],

  visualization: {
    id: "react-render-tree",
    caption: "Expand the component tree for a small page. Each box is one component call; notice how the tree mirrors the JSX nesting, and how re-rendering a parent calls every child below it.",
  },

  internals: `### Fibers per component instance

For each component *instance* in the tree React creates a fiber whose \`type\` is your function. On re-render React walks the fiber tree; for a fiber with the same \`type\` (and \`key\`) as the new element it **reuses** the fiber (keeping its hooks/state) and calls the function again with the new props. When the type differs, the old fiber and its subtree are deleted (effects cleaned up, DOM removed) and a new fiber is created.

### Why purity enables concurrency

With concurrent rendering (React 18+), React may start rendering an update, pause to handle a more urgent one, and then **restart** or throw the work away. If rendering had side effects (sending analytics, mutating a cache) they would run a variable number of times. Pure renders make discarded work harmless. The React Compiler also relies on purity to memoise components automatically.

### Strict Mode double invocation

In development, Strict Mode calls component bodies, \`useState\`/\`useMemo\`/\`useReducer\` initialisers and updater functions **twice**. Since React 19 the second call reuses memoised results from the first for \`useMemo\` and \`useCallback\`. Since React 18, the console logs of the second call are dimmed in DevTools rather than suppressed. Production builds call each once.`,

  mistakes: [
    {
      title: "Calling a component like a function",
      explanation: "`{Avatar()}` runs `Avatar` as part of the parent's render. It has no fiber of its own, so any hooks inside it attach to the parent and break the rules of hooks when the call is conditional. Always render with JSX.",
      wrong: { language: "tsx", code: `return <div>{Avatar({ size: 40 })}</div>;` },
      right: { language: "tsx", code: `return <div><Avatar size={40} /></div>;` },
    },
    {
      title: "Mutating props or external data during render",
      explanation: "Sorting the array you received with `.sort()` mutates the parent's data. Copy first or use non-mutating methods.",
      wrong: { language: "tsx", code: `function Leaderboard({ players }: { players: Player[] }) {
  players.sort((a, b) => b.score - a.score); // mutates the parent's array
  return <ol>{players.map((p) => <li key={p.id}>{p.name}</li>)}</ol>;
}` },
      right: { language: "tsx", code: `function Leaderboard({ players }: { players: Player[] }) {
  const ranked = players.toSorted((a, b) => b.score - a.score);
  return <ol>{ranked.map((p) => <li key={p.id}>{p.name}</li>)}</ol>;
}` },
    },
    {
      title: "Lowercase component names",
      explanation: "`function card() {}` rendered as `<card />` creates an unknown `<card>` DOM element. React warns: \"The tag <card> is unrecognized in this browser\".",
    },
    {
      title: "Side effects in the component body",
      explanation: "Network calls, timers or analytics in the body run on every render (twice in Strict Mode). Move them into event handlers, or into `useEffect` when they synchronise with an external system.",
      wrong: { language: "tsx", code: `function Page() {
  analytics.track("page_view"); // runs on every render
  return <main>…</main>;
}` },
      right: { language: "tsx", code: `function Page() {
  useEffect(() => {
    analytics.track("page_view");
  }, []);
  return <main>…</main>;
}` },
    },
  ],

  bestPractices: [
    "Keep components small and focused; extract a new component when a piece of JSX has its own purpose or state.",
    "Define every component at module top level; never inside another component or inside a loop.",
    "Treat props, state and context as read-only snapshots; compute derived values instead of mutating.",
    "Use named exports and PascalCase file names matching the component (`ProductCard.tsx`).",
    "Keep `<StrictMode>` on in development and fix whatever it reveals rather than turning it off.",
  ],

  interview: [
    {
      question: "What makes a React component pure, and why does React require it?",
      answer: "A pure component returns the same JSX for the same props, state and context, and does not mutate anything that existed before the render. React requires it because it may call components multiple times, out of order, or discard renders (concurrent rendering, Strict Mode, Suspense), and the Compiler memoises based on purity. Side effects belong in event handlers or effects.",
      level: "beginner",
    },
    {
      question: "Why does defining a component inside another component cause bugs?",
      answer: "The inner function is re-created on every parent render, so its reference changes. React identifies components by type reference and position; a new reference means a different component, so React unmounts the old subtree and mounts a fresh one, losing state, focus and DOM nodes, and re-running effects.",
      level: "intermediate",
    },
    {
      question: "When might you still write a class component today?",
      answer: "For error boundaries, which still require `componentDidCatch`/`getDerivedStateFromError` (or a library like react-error-boundary that wraps one), and when maintaining legacy code. Everything else is better expressed with function components and hooks.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "count-renders",
      title: "Count component calls in a tree",
      difficulty: "easy",
      language: "javascript",
      prompt: `Elements have the shape \`{ type, props }\`. Write \`countComponents(node)\` that returns how many **component** calls React would make to fully render \`node\`: every element whose \`type\` is a function counts as 1, and you must call it with its props and keep counting inside the result. Host elements (\`type\` is a string) do not count, but their \`props.children\` (a single node or an array) must be searched. Strings, numbers and \`null\` count 0.`,
      requirements: ["Call function components to discover their output", "Recurse into host element children (single or array)", "Return a number"],
      input: "countComponents(h(App))  // App renders Header and two Item",
      expectedOutput: "4",
      starter: `function countComponents(node) {
  return 0;
}
`,
      hints: [
        "If `typeof node.type === \"function\"` return `1 + countComponents(node.type(node.props))`.",
        "For host elements, normalise children with `[].concat(node.props.children ?? [])` and sum the counts.",
      ],
      tests: [
        { description: "a host element with text", call: `countComponents({ type: "p", props: { children: "hi" } })`, expected: 0 },
        { description: "one component returning a host element", call: `countComponents({ type: function A() { return { type: "b", props: {} }; }, props: {} })`, expected: 1 },
        { description: "App with Header and two Items", call: `(() => { const Item = () => ({ type: "li", props: { children: "x" } }); const Header = () => ({ type: "h1", props: { children: "T" } }); const App = () => ({ type: "div", props: { children: [{ type: Header, props: {} }, { type: "ul", props: { children: [{ type: Item, props: {} }, { type: Item, props: {} }] } }] } }); return countComponents({ type: App, props: {} }); })()`, expected: 4 },
        { description: "component returning null", call: `countComponents({ type: () => null, props: {} })`, expected: 1, hidden: true },
      ],
      solution: `function countComponents(node) {
  if (node === null || typeof node !== "object") return 0;
  if (Array.isArray(node)) return node.reduce((sum, n) => sum + countComponents(n), 0);
  if (typeof node.type === "function") return 1 + countComponents(node.type(node.props));
  const children = [].concat(node.props.children ?? []);
  return children.reduce((sum, child) => sum + countComponents(child), 0);
}`,
      explanation: "React's render phase is exactly this walk: call components to get their output, descend through host elements. A re-render of `App` calls all four components by default, which is why memoisation exists for expensive subtrees.",
    },
    {
      kind: "code",
      id: "make-pure",
      title: "Refactor an impure render helper",
      difficulty: "medium",
      language: "javascript",
      prompt: `This render helper is impure: it sorts the caller's array in place and appends to a module-level \`log\`.

\`\`\`js
const log = [];
function renderRanking(players) {
  players.sort((a, b) => b.score - a.score);
  log.push("rendered");
  return players.map((p, i) => (i + 1) + ". " + p.name);
}
\`\`\`

Write a **pure** \`renderRanking(players)\` that returns the same lines (highest score first; ties keep their original order) without mutating \`players\` and without touching anything outside the function.`,
      requirements: ["Do not mutate the input array", "Return lines in the format `1. Name`", "Stable for ties"],
      input: `renderRanking([{ name: "Ada", score: 3 }, { name: "Linus", score: 9 }])`,
      expectedOutput: `["1. Linus", "2. Ada"]`,
      starter: `function renderRanking(players) {
  players.sort((a, b) => b.score - a.score);
  return players.map((p, i) => (i + 1) + ". " + p.name);
}
`,
      hints: ["`toSorted` (ES2023) or `[...players].sort(...)` returns a new array.", "Array sort is stable in all modern engines, so ties keep input order."],
      tests: [
        { description: "sorted output", call: `renderRanking([{ name: "Ada", score: 3 }, { name: "Linus", score: 9 }])`, expected: ["1. Linus", "2. Ada"] },
        { description: "input is not mutated", call: `(() => { const input = [{ name: "A", score: 1 }, { name: "B", score: 2 }]; renderRanking(input); return input.map((p) => p.name); })()`, expected: ["A", "B"] },
        { description: "same input twice gives the same output", call: `(() => { const input = [{ name: "A", score: 1 }, { name: "B", score: 2 }]; return JSON.stringify(renderRanking(input)) === JSON.stringify(renderRanking(input)); })()`, expected: true },
        { description: "ties keep original order", call: `renderRanking([{ name: "X", score: 5 }, { name: "Y", score: 5 }, { name: "Z", score: 7 }])`, expected: ["1. Z", "2. X", "3. Y"], hidden: true },
      ],
      solution: `function renderRanking(players) {
  const ranked = [...players].sort((a, b) => b.score - a.score);
  return ranked.map((p, i) => (i + 1) + ". " + p.name);
}`,
      explanation: "Copying before sorting keeps the parent's data untouched, and removing the shared `log` makes the output depend only on the input. Local mutation of `ranked` is fine because nothing outside the function can observe it.",
    },
    {
      kind: "self-check",
      id: "split-page",
      title: "Decompose a page into components",
      difficulty: "easy",
      language: "tsx",
      prompt: "Take a single 80-line `Dashboard` component that renders a header with the user's name and avatar, a stats row of four cards (label + value), and a table of recent orders. Split it into components and sketch the tree.",
      requirements: ["At least four components", "Data passed via props", "No component defined inside another"],
      hints: ["Look for repeated markup (the stat cards) and for independently meaningful regions.", "Name components after what they represent, not how they look."],
      checklist: [
        "`Dashboard` renders `Header`, `StatsRow` and `OrdersTable`",
        "`StatsRow` renders four `StatCard` elements from an array, each with a `key`",
        "`OrdersTable` renders one `OrderRow` per order",
        "All components are declared at module top level and receive data through props",
      ],
      solution: `function StatCard({ label, value }: { label: string; value: string }) {
  return <div className="stat"><span>{label}</span><strong>{value}</strong></div>;
}
function StatsRow({ stats }: { stats: { label: string; value: string }[] }) {
  return <div className="stats">{stats.map((s) => <StatCard key={s.label} {...s} />)}</div>;
}
function Header({ user }: { user: User }) {
  return <header><img src={user.avatar} alt="" /> {user.name}</header>;
}
function OrderRow({ order }: { order: Order }) {
  return <tr><td>{order.id}</td><td>{order.total}</td></tr>;
}
function OrdersTable({ orders }: { orders: Order[] }) {
  return <table><tbody>{orders.map((o) => <OrderRow key={o.id} order={o} />)}</tbody></table>;
}
export function Dashboard({ user, stats, orders }: DashboardProps) {
  return (
    <>
      <Header user={user} />
      <StatsRow stats={stats} />
      <OrdersTable orders={orders} />
    </>
  );
}`,
      explanation: "Each component has one responsibility and a clear props contract. Repeated structures become list-rendered components, and the root component reads like a table of contents.",
    },
  ],

  quiz: [
    {
      id: "q-inner-def",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Users report that an input loses focus after every keystroke. What is the likely cause?",
      code: { language: "tsx", code: `function Form() {
  const [name, setName] = useState("");
  const Field = () => <input value={name} onChange={(e) => setName(e.target.value)} />;
  return <Field />;
}` },
      options: ["`useState` should be called inside `Field`", "`Field` is re-created each render, so React remounts it", "Inputs cannot be controlled", "`onChange` should be `onInput`"],
      answer: 1,
      explanation: "A new `Field` function each render means a new component type; React unmounts the old input and mounts a new one, losing focus.",
    },
    {
      id: "q-pure",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are acceptable inside a component's render body? (Select all that apply)",
      options: [
        "Creating a new array and pushing items into it",
        "Calling `fetch` to load data",
        "Calling `props.items.sort()`",
        "Computing `const total = items.reduce(...)`",
      ],
      answers: [0, 3],
      optionNotes: [null, "A network request is a side effect; use an event handler, an effect, or a data library.", "`.sort()` mutates props in place.", null],
      explanation: "Local mutation and pure calculations are fine. Side effects and mutating inputs are not.",
    },
    {
      id: "q-strict-twice",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In development with `<StrictMode>`, React calls component functions twice to help find impure code.",
      answer: true,
      explanation: "The extra call is discarded; a pure component produces identical output and is unaffected.",
    },
    {
      id: "q-null-return",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "What should a component return to render nothing?",
      options: ["`undefined`", "`false`", "`null`", "An empty array is required"],
      answer: 2,
      explanation: "`null` is the conventional way. Since React 18 returning `undefined` no longer throws, but `null` states the intent clearly and is what linters and types expect.",
    },
    {
      id: "q-class-equiv",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which class component feature still has no hook equivalent?",
      options: ["`componentDidMount`", "`setState`", "`componentDidCatch` (error boundaries)", "`shouldComponentUpdate`"],
      answer: 2,
      explanation: "Error boundaries must be class components (or a library wrapper around one).",
    },
    {
      id: "q-call-vs-render",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "`{showTips && Tips()}` sometimes throws \"Rendered more hooks than during the previous render\". Why?",
      options: [
        "`Tips` is not exported",
        "Calling `Tips()` runs its hooks as part of the parent, so toggling `showTips` changes the parent's hook count",
        "`&&` cannot be used with components",
        "`Tips` must return a Fragment",
      ],
      answer: 1,
      explanation: "Rendering `<Tips />` gives it its own fiber and hook list. Calling it directly makes its hooks the parent's, and conditionally calling them violates the rules of hooks.",
    },
  ],

  recap: [
    "Components are capitalised functions that return JSX or `null`; render them with `<Comp />`, never call them.",
    "Components must be pure: same inputs → same output, no mutation of pre-existing data during render.",
    "React identifies a component by its type reference and position; a new function reference means a remount.",
    "Define components at module top level; compose by rendering.",
    "Strict Mode double-invokes renders in development to surface impurities.",
    "Class components are legacy, except for error boundaries.",
  ],

  flashcards: [
    { id: "fc-pure", kind: "definition", front: "What is a pure component?", back: "One that returns the same JSX for the same props/state/context and does not mutate pre-existing values during render." },
    { id: "fc-inner", kind: "mistake", front: "Why not define a component inside another?", back: "It is a new type each render, so React remounts it: state and focus are lost." },
    { id: "fc-call", kind: "mistake", front: "`{Header()}` vs `<Header />`?", back: "Calling it makes it part of the parent (no own fiber/hooks). Always render with JSX." },
    { id: "fc-strict", kind: "concept", front: "What does Strict Mode do to renders?", back: "In development, calls component bodies (and initialisers/updaters) twice to reveal impure code." },
  ],

  references: [
    { label: "react.dev: Your First Component", url: "https://react.dev/learn/your-first-component" },
    { label: "react.dev: Keeping Components Pure", url: "https://react.dev/learn/keeping-components-pure" },
    { label: "react.dev: Importing and Exporting Components", url: "https://react.dev/learn/importing-and-exporting-components" },
    { label: "react.dev: Component (legacy class API)", url: "https://react.dev/reference/react/Component" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Props                                                             */
/* -------------------------------------------------------------------------- */

const props: Lesson = {
  slug: "props",
  title: "Props: Passing Data Down the Tree",
  level: "beginner",
  minutes: 30,
  summary: "Pass data and callbacks to components with props, destructure with defaults, use children and spreads, type props in TypeScript, and understand why props are read-only.",
  objectives: [
    "Pass and read props, including objects, functions and JSX",
    "Use destructuring defaults and know exactly when they apply",
    "Use `children` and prop spreading safely",
    "Explain why props are read-only and how React 19 treats `ref` and `key`",
  ],
  keyConcepts: ["Props object", "One-way data flow", "Destructuring defaults", "children", "Prop spreading", "Read-only props", "key and ref are special", "Typing props"],

  what: `**Props** (properties) are the inputs to a component. A parent passes them as JSX attributes; React collects them into a single object and passes it as the component's first argument.

\`\`\`tsx
<Avatar person={{ name: "Ada" }} size={64} />

function Avatar({ person, size }: { person: Person; size: number }) { … }
\`\`\`

Any JavaScript value can be a prop: strings, numbers, objects, arrays, functions (callbacks) and JSX itself. Nested content between the opening and closing tags arrives as the special \`children\` prop.`,

  why: `Props are what make components reusable. The same \`<Button>\` can be a "Save" button or a "Delete" button; the same \`<UserCard>\` can show any user. They also define a component's **public API**: a clear, typed contract that a parent must satisfy.

React's data flow is **one-way**: data flows down through props, and children notify parents of events by calling callback props. Because a child can never reach up and change its parent's data, you can always find where a value comes from by walking *up* the tree. This predictability is a big reason React apps stay debuggable at scale.`,

  how: `JSX attributes compile into a props object: \`<Avatar size={64} person={p} />\` becomes \`jsx(Avatar, { size: 64, person: p })\`. During render React calls \`Avatar(props)\`.

- Props are a **snapshot** for that render. When the parent re-renders with new values, React calls the child again with a **new props object**; the child never sees props change "in place".
- \`key\` is consumed by React (for list reconciliation) and is not passed. In **React 19**, \`ref\` *is* passed to function components as a normal prop; before React 19 it was stripped and you needed \`forwardRef\`.
- In development, React freezes the props object so accidental mutation throws.`,

  subtopics: [
    {
      title: "Reading props: destructuring and defaults",
      body: `Destructure props in the parameter list to see the API at a glance. Default values use JavaScript's destructuring defaults, which apply **only when the value is \`undefined\`** (missing or explicitly \`undefined\`). Passing \`null\`, \`0\` or \`""\` does **not** trigger the default.

\`defaultProps\` on function components was removed in React 19; use destructuring defaults instead (it remains on class components).`,
      code: {
        language: "tsx",
        code: `type AvatarProps = { name: string; size?: number; rounded?: boolean };

export function Avatar({ name, size = 48, rounded = true }: AvatarProps) {
  return (
    <img
      src={\`/avatars/\${encodeURIComponent(name)}.png\`}
      alt={name}
      width={size}
      height={size}
      style={{ borderRadius: rounded ? "50%" : 0 }}
    />
  );
}

<Avatar name="Ada" />             // size 48
<Avatar name="Ada" size={undefined} /> // size 48
<Avatar name="Ada" size={0} />    // size 0: default not applied`,
      },
    },
    {
      title: "children and JSX as props",
      body: `Content nested inside a component's tags is passed as \`props.children\`. This lets a component wrap arbitrary content without knowing what it is: cards, modals, layouts. You can also pass JSX through any named prop (\`icon={<StarIcon />}\`, \`footer={<Actions />}\`), a pattern called **slots**, explored further in Component composition.

Type it as \`React.ReactNode\`, which covers elements, strings, numbers, arrays, \`null\`, \`undefined\` and booleans.`,
      code: {
        language: "tsx",
        code: `import type { ReactNode } from "react";

function Card({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className="card">
      <h3>{title}</h3>
      <div className="card-body">{children}</div>
      {footer && <footer>{footer}</footer>}
    </section>
  );
}

<Card title="Billing" footer={<button>Upgrade</button>}>
  <p>You are on the free plan.</p>
</Card>`,
      },
    },
    {
      title: "Forwarding props with spread",
      body: `\`<Child {...props} />\` passes every prop through. It is useful for thin wrappers over DOM elements (a styled \`Button\` that should accept every \`<button>\` attribute). Pull out the props you handle and forward **the rest**, so unknown props do not leak to the DOM and your own values are not silently overridden. Order matters: later attributes win.`,
      code: {
        language: "tsx",
        code: `import type { ComponentProps } from "react";

type ButtonProps = ComponentProps<"button"> & { variant?: "primary" | "ghost" };

export function Button({ variant = "primary", className, ...rest }: ButtonProps) {
  return <button {...rest} className={\`btn btn-\${variant} \${className ?? ""}\`} />;
}`,
      },
    },
    {
      title: "Props are read-only; key and ref are special",
      body: `A component must never modify its props. To change what is displayed, the *owner* of the data changes it (state lives in a parent) and passes new props, or the child keeps its own **state** initialised from a prop.

- \`key\` is used by React to identify list items and is **not** available as \`props.key\`. If the child needs the id, pass it separately (\`id={item.id}\`).
- \`ref\`: in **React 19**, function components receive \`ref\` as a regular prop and can forward it to a DOM element. In React 18 and earlier, \`ref\` was stripped and \`forwardRef((props, ref) => …)\` was required; \`forwardRef\` still works but is expected to be deprecated.`,
      code: {
        language: "tsx",
        code: `// React 19: ref is just a prop
function TextInput({ ref, ...rest }: ComponentProps<"input">) {
  return <input ref={ref} {...rest} />;
}

// React 18 and earlier
const TextInputLegacy = forwardRef<HTMLInputElement, ComponentProps<"input">>(
  (props, ref) => <input ref={ref} {...props} />,
);`,
      },
    },
  ],

  syntax: {
    body: "Passing different kinds of props and receiving them with a typed, destructured parameter:",
    code: {
      language: "tsx",
      code: `type Props = {
  user: { id: string; name: string };  // object
  compact?: boolean;                   // optional with default
  onSelect: (id: string) => void;      // callback (events flow up)
  badge?: React.ReactNode;             // JSX slot
  children?: React.ReactNode;          // nested content
};

function UserRow({ user, compact = false, onSelect, badge, children }: Props) {
  return (
    <li className={compact ? "row compact" : "row"} onClick={() => onSelect(user.id)}>
      {user.name} {badge}
      {children}
    </li>
  );
}

<UserRow user={u} onSelect={setSelectedId} badge={<Pill>Admin</Pill>}>
  <small>Last seen today</small>
</UserRow>`,
    },
  },

  examples: [
    {
      id: "defaults-undefined-only",
      title: "Destructuring defaults apply only to undefined",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function Avatar({ name, size = 48 }) {
  return name + " @ " + size + "px";
}

console.log(Avatar({ name: "Ada" }));
console.log(Avatar({ name: "Ada", size: undefined }));
console.log(Avatar({ name: "Ada", size: null }));
console.log(Avatar({ name: "Ada", size: 0 }));`,
      expectedOutput: `Ada @ 48px
Ada @ 48px
Ada @ nullpx
Ada @ 0px`,
      explanation: "Defaults kick in for missing or `undefined` values only. If a parent might pass `null` (common with API data), normalise with `size ?? 48` instead.",
    },
    {
      id: "props-snapshot",
      title: "Props are a new snapshot each render",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `"use strict";
// Simulate React: parent re-renders produce a new, frozen props object.
function renderChild(Child, props) {
  return Child(Object.freeze({ ...props }));
}

function Clock({ time }) {
  return "Time: " + time;
}

console.log(renderChild(Clock, { time: "10:00" }));
console.log(renderChild(Clock, { time: "10:01" })); // new props, new call

function BadClock(props) {
  try {
    props.time = "hacked";
  } catch (e) {
    return "mutation blocked: " + e.constructor.name;
  }
  return "mutated";
}
console.log(renderChild(BadClock, { time: "10:02" }));`,
      expectedOutput: `Time: 10:00
Time: 10:01
mutation blocked: TypeError`,
      explanation: "A child does not observe props changing; it is simply called again with a new object. React freezes props in development, so assignments throw in strict-mode code (all ES modules are strict). Change data by asking the owner to update its state.",
    },
    {
      id: "split-rest",
      title: "Separating your props from forwarded ones",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function Button({ variant = "primary", className = "", ...rest }) {
  // What would be spread onto the <button> element:
  return { ...rest, className: ("btn btn-" + variant + " " + className).trim() };
}

console.log(Button({ type: "submit", disabled: true }));
console.log(Button({ variant: "ghost", className: "wide", "aria-label": "Close" }));

// Order matters when spreading: later keys win.
const userProps = { type: "submit" };
console.log({ type: "button", ...userProps }.type, { ...userProps, type: "button" }.type);`,
      expectedOutput: `{ type: 'submit', disabled: true, className: 'btn btn-primary' }
{ 'aria-label': 'Close', className: 'btn btn-ghost wide' }
submit button`,
      explanation: "The component handles `variant` and merges `className` itself; everything else passes through. Putting your computed `className` *after* `...rest` ensures it is not overwritten, while a default like `type=\"button\"` placed *before* the spread can be overridden by the caller.",
    },
    {
      id: "real-world-typed-props",
      title: "Real-world: a typed, accessible IconButton",
      level: "real-world",
      language: "tsx",
      filename: "IconButton.tsx",
      code: `import type { ComponentProps, ReactNode } from "react";

type IconButtonProps = Omit<ComponentProps<"button">, "children"> & {
  icon: ReactNode;
  label: string;            // required for screen readers
  size?: "sm" | "md";
};

export function IconButton({ icon, label, size = "md", type = "button", ref, ...rest }: IconButtonProps) {
  return (
    <button ref={ref} type={type} aria-label={label} title={label} data-size={size} {...rest}>
      {icon}
    </button>
  );
}

// Usage:
// <IconButton icon={<TrashIcon />} label="Delete row" onClick={() => remove(row.id)} />
// const ref = useRef<HTMLButtonElement>(null);
// <IconButton ref={ref} icon={<CogIcon />} label="Settings" />`,
      explanation: "`ComponentProps<\"button\">` gives every native button prop (including `ref` in React 19 types) for free. `Omit` removes `children` so callers must use `icon`. A required `label` enforces accessibility at compile time. `type` defaults to `\"button\"` to avoid accidental form submits.",
    },
  ],

  visualization: {
    id: "react-props-flow",
    caption: "Follow values as they flow from parent to child as props, and events flowing back up through callback props. Change a value at the top and watch every component that receives it re-render with a new props snapshot.",
  },

  internals: `### Where props live

When you write \`<Avatar size={64} />\`, the element stores \`props = { size: 64 }\`. During render React stores the element's props on the fiber as \`pendingProps\`, calls your function with them, and after rendering saves them as \`memoizedProps\`. Comparing \`memoizedProps\` with the next \`pendingProps\` is how \`memo\` decides whether it can skip a component (see Memoization).

### Every render creates new props objects

The parent's JSX runs again on each render, so every child element gets a **new props object**, and inline objects or arrow functions inside it are new references too. This is harmless by default (React re-renders children anyway) but matters when a child is wrapped in \`memo\` or uses a prop as an effect dependency. That is where \`useMemo\`/\`useCallback\` come in.

### key and ref extraction

The JSX runtime receives \`key\` as a separate argument and stores it on the element, not in props. In React 19, \`ref\` is left in props for function components (the element's \`ref\` field is kept only for backwards compatibility and is deprecated); for host components React reads \`props.ref\` during commit to attach the DOM node.`,

  mistakes: [
    {
      title: "Mutating props",
      explanation: "Props belong to the parent. Mutating them breaks one-way data flow, throws in development (frozen object), and can corrupt the parent's state.",
      wrong: { language: "tsx", code: `function Tag({ tag }: { tag: { label: string } }) {
  tag.label = tag.label.toUpperCase();
  return <span>{tag.label}</span>;
}` },
      right: { language: "tsx", code: `function Tag({ tag }: { tag: { label: string } }) {
  return <span>{tag.label.toUpperCase()}</span>;
}` },
    },
    {
      title: "Copying a prop into state and expecting it to update",
      explanation: "`useState(props.value)` uses the prop only as the **initial** value. Later prop changes are ignored, so the UI goes stale. Use the prop directly, or derive values during render. If you intentionally want an initial value, name the prop `initialValue` or `defaultValue`.",
      wrong: { language: "tsx", code: `function Price({ amount }: { amount: number }) {
  const [value] = useState(amount); // stuck at the first amount
  return <p>{value}</p>;
}` },
      right: { language: "tsx", code: `function Price({ amount }: { amount: number }) {
  return <p>{amount}</p>;
}` },
    },
    {
      title: "Reading `props.key`",
      explanation: "`key` is reserved and never passed to the component; React warns if you try to read it. Pass the id as a separate prop.",
      wrong: { language: "tsx", code: `{users.map((u) => <UserRow key={u.id} />)}
function UserRow(props) { return <li>{props.key}</li>; } // undefined` },
      right: { language: "tsx", code: `{users.map((u) => <UserRow key={u.id} id={u.id} />)}
function UserRow({ id }: { id: string }) { return <li>{id}</li>; }` },
    },
    {
      title: "Spreading all props onto a DOM element",
      explanation: "`<div {...props}>` forwards custom props such as `isActive` to the DOM, producing warnings like \"React does not recognize the `isActive` prop on a DOM element\". Destructure the custom props first and spread only the rest.",
    },
  ],

  bestPractices: [
    "Destructure props in the signature and give optional props destructuring defaults.",
    "Type props explicitly; reuse native element types with `ComponentProps<\"button\">` for wrappers.",
    "Name callback props `onSomething` and their handlers `handleSomething`.",
    "Prefer passing primitives or stable objects; keep the props API small and intention-revealing.",
    "Use `children` and JSX slot props for flexible layout components instead of many boolean flags.",
  ],

  interview: [
    {
      question: "What is the difference between props and state?",
      answer: "Props are inputs passed by the parent and are read-only for the receiving component. State is memory owned by the component itself, changed through its setter, and triggers a re-render. Data owned in one component's state typically becomes props for its children.",
      level: "beginner",
    },
    {
      question: "How do you pass a ref to a custom component in React 19, and how did it work before?",
      answer: "In React 19 function components receive `ref` as a regular prop and can pass it to a DOM element or another component. Before React 19, `ref` was stripped from props, so components had to be wrapped in `forwardRef((props, ref) => …)` to receive it. `forwardRef` still works in 19 but is no longer needed.",
      level: "intermediate",
    },
    {
      question: "Why should you avoid initialising state from props?",
      answer: "`useState(prop)` only reads the prop on the first render, so later changes are ignored and the UI goes stale. If the value can be computed from props, compute it during render. If you truly need an editable copy, name the prop `initialX` to signal it is only a seed, or reset the component with a `key` when the source changes.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-props",
      title: "Apply default props like destructuring does",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `resolveProps(defaults, props)` that returns a new object with every key from both objects, where a key from `defaults` is used **only** when the corresponding value in `props` is missing or `undefined` (matching destructuring defaults). `null`, `0`, `false` and `\"\"` in `props` must be kept. Do not mutate either argument.",
      requirements: ["Return a new object", "Use defaults only for undefined", "Keep keys that exist only in props"],
      input: `resolveProps({ size: 48, rounded: true }, { size: 0, name: "Ada" })`,
      expectedOutput: `{ size: 0, rounded: true, name: "Ada" }`,
      starter: `function resolveProps(defaults, props) {
  return { ...defaults, ...props };
}
`,
      hints: ["Spreading `props` last overwrites defaults even with `undefined`.", "Loop over `Object.keys(defaults)` and only fill keys where `result[key] === undefined`."],
      tests: [
        { description: "keeps 0 and adds missing defaults", call: `resolveProps({ size: 48, rounded: true }, { size: 0, name: "Ada" })`, expected: { size: 0, rounded: true, name: "Ada" } },
        { description: "explicit undefined uses default", call: `resolveProps({ size: 48 }, { size: undefined })`, expected: { size: 48 } },
        { description: "null is kept", call: `resolveProps({ label: "x" }, { label: null })`, expected: { label: null } },
        { description: "does not mutate inputs", call: `(() => { const d = { a: 1 }; const p = { b: 2 }; resolveProps(d, p); return [d, p]; })()`, expected: [{ a: 1 }, { b: 2 }], hidden: true },
      ],
      solution: `function resolveProps(defaults, props) {
  const result = { ...props };
  for (const key of Object.keys(defaults)) {
    if (result[key] === undefined) result[key] = defaults[key];
  }
  return result;
}`,
      explanation: "This is exactly how React resolved `defaultProps` on class components and how destructuring defaults behave: only `undefined` is replaced. A naive spread lets an explicit `undefined` overwrite the default.",
    },
    {
      kind: "code",
      id: "split-dom-props",
      title: "Keep custom props off the DOM",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `splitProps(props, ownKeys)` returning `[own, rest]`: `own` contains only the keys listed in `ownKeys` that exist in `props`; `rest` contains everything else. This is the pattern a wrapper uses to keep its custom props (like `variant`) off the DOM element it spreads `rest` onto.",
      requirements: ["Return a two-element array", "Only include present keys in `own`", "Do not mutate props"],
      input: `splitProps({ variant: "ghost", onClick: 1, id: "b" }, ["variant", "size"])`,
      expectedOutput: `[{ variant: "ghost" }, { onClick: 1, id: "b" }]`,
      starter: `function splitProps(props, ownKeys) {
  return [{}, props];
}
`,
      hints: ["Iterate over `Object.entries(props)`.", "Use `ownKeys.includes(key)` to decide which object the entry goes into."],
      tests: [
        { description: "splits known keys", call: `splitProps({ variant: "ghost", onClick: 1, id: "b" }, ["variant", "size"])`, expected: [{ variant: "ghost" }, { onClick: 1, id: "b" }] },
        { description: "no own keys present", call: `splitProps({ id: "x" }, ["variant"])`, expected: [{}, { id: "x" }] },
        { description: "keeps falsy own values", call: `splitProps({ active: false, title: "" }, ["active"])`, expected: [{ active: false }, { title: "" }], hidden: true },
      ],
      solution: `function splitProps(props, ownKeys) {
  const own = {};
  const rest = {};
  for (const [key, value] of Object.entries(props)) {
    if (ownKeys.includes(key)) own[key] = value;
    else rest[key] = value;
  }
  return [own, rest];
}`,
      explanation: "In components you would usually write `const { variant, size, ...rest } = props`, which does the same thing statically. A dynamic version like this is what libraries use to split style props or variant props from DOM attributes.",
    },
    {
      kind: "self-check",
      id: "design-props-api",
      title: "Design a props API for an Alert",
      difficulty: "medium",
      language: "tsx",
      prompt: "Design and implement the props for an `Alert` component used across an app. It needs a tone (info, success, warning, error), an optional title, arbitrary body content, an optional dismiss action, and must accept native `div` attributes like `id` and `className`.",
      requirements: ["TypeScript props type", "Sensible defaults", "Body via children", "Accessible role"],
      hints: ["Combine `ComponentProps<\"div\">` with your own fields.", "An optional `onDismiss` callback can control whether a close button renders."],
      checklist: [
        "`tone` is a string union with a default of `\"info\"`",
        "Body content is `children: ReactNode`; title is optional",
        "Close button renders only when `onDismiss` is provided and has an accessible label",
        "Remaining native props are spread onto the root `div`, after which `className` is merged rather than replaced",
        "Uses `role=\"alert\"` for errors (or `role=\"status\"` for non-urgent tones)",
      ],
      solution: `import type { ComponentProps, ReactNode } from "react";

type Tone = "info" | "success" | "warning" | "error";
type AlertProps = ComponentProps<"div"> & {
  tone?: Tone;
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
};

export function Alert({ tone = "info", title, children, onDismiss, className, ...rest }: AlertProps) {
  return (
    <div
      {...rest}
      role={tone === "error" ? "alert" : "status"}
      className={\`alert alert-\${tone} \${className ?? ""}\`}
    >
      {title && <strong>{title}</strong>}
      <div>{children}</div>
      {onDismiss && (
        <button type="button" aria-label="Dismiss" onClick={onDismiss}>×</button>
      )}
    </div>
  );
}`,
      explanation: "A good props API is small, typed and composable: content goes through `children`, behaviour is opt-in through callbacks, and native attributes pass through so consumers are not limited by the wrapper.",
    },
  ],

  quiz: [
    {
      id: "q-default-null",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `<Greeting name={null} />` render?",
      code: { language: "tsx", code: `function Greeting({ name = "friend" }) {\n  return <p>Hello, {name}</p>;\n}` },
      options: ["Hello, friend", "Hello, null", "Hello, ", "An error"],
      answer: 2,
      explanation: "The default applies only to `undefined`, so `name` is `null`, and `null` renders nothing. The output is \"Hello, \".",
    },
    {
      id: "q-props-readonly",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A component may update its own props to change what it displays.",
      answer: false,
      explanation: "Props are read-only. Use state in the component (or in the parent, passed down) to change what is displayed.",
    },
    {
      id: "q-key-prop",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Inside `Row`, `props.key` is `undefined`. Why?",
      code: { language: "tsx", code: `{rows.map((r) => <Row key={r.id} label={r.label} />)}` },
      options: ["Keys must be numbers", "`key` is consumed by React and not passed as a prop", "The map callback must return a Fragment", "Keys are only available in class components"],
      answer: 1,
      explanation: "Pass the id again under another name (`id={r.id}`) if the component needs it.",
    },
    {
      id: "q-ref-19",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In React 19, how does a function component receive a `ref` passed by its parent?",
      options: ["Through `forwardRef` only", "As a regular `ref` prop", "Through `this.refs`", "It cannot receive refs"],
      answer: 1,
      explanation: "React 19 passes `ref` as a normal prop to function components. `forwardRef` was required in earlier versions.",
    },
    {
      id: "q-children-type",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The TypeScript type from React that accepts anything renderable as `children` is `React.____`.",
      accepted: ["ReactNode"],
      explanation: "`ReactNode` includes elements, strings, numbers, arrays, null, undefined and booleans.",
    },
    {
      id: "q-spread-order",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "`<Button type=\"submit\" />` where `Button` returns the JSX below. What is the rendered button's `type`?",
      code: { language: "tsx", code: `function Button(props) {\n  return <button {...props} type="button" />;\n}` },
      options: ["submit", "button", "undefined", "Both attributes are rendered"],
      answer: 1,
      explanation: "Later attributes override earlier ones. Place defaults before the spread if callers should be able to override them.",
    },
  ],

  recap: [
    "Props are the read-only inputs to a component, passed as JSX attributes and received as one object.",
    "Data flows down via props; events flow up via callback props.",
    "Destructuring defaults apply only to `undefined`; `defaultProps` on function components is gone in React 19.",
    "`children` and JSX-valued props let components wrap arbitrary content.",
    "Spread props carefully: destructure your own, forward the rest, mind the order.",
    "`key` is never passed; `ref` is a normal prop in React 19 (formerly `forwardRef`).",
  ],

  flashcards: [
    { id: "fc-props", kind: "definition", front: "What are props?", back: "The read-only inputs a parent passes to a component, received as a single object (first argument)." },
    { id: "fc-default", kind: "syntax", front: "When does `{ size = 48 }` use the default?", back: "Only when `size` is missing or `undefined`; not for `null`, `0` or `\"\"`." },
    { id: "fc-key", kind: "mistake", front: "Can a component read its own key?", back: "No. `key` is consumed by React. Pass the value as another prop if needed." },
    { id: "fc-ref", kind: "concept", front: "ref in React 19 vs 18?", back: "19: `ref` is a regular prop for function components. ≤18: required `forwardRef`." },
    { id: "fc-props-state", kind: "interview", front: "Props vs state in one sentence?", back: "Props are inputs owned by the parent; state is memory owned by the component that triggers re-renders when set." },
  ],

  references: [
    { label: "react.dev: Passing Props to a Component", url: "https://react.dev/learn/passing-props-to-a-component" },
    { label: "react.dev: ref as a prop (React 19)", url: "https://react.dev/blog/2024/12/05/react-19#ref-as-a-prop" },
    { label: "react.dev: forwardRef", url: "https://react.dev/reference/react/forwardRef" },
    { label: "React TypeScript Cheatsheet: Typing component props", url: "https://react-typescript-cheatsheet.netlify.app/docs/basic/getting-started/basic_type_example" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const componentsAndProps: Module = {
  slug: "components-and-props",
  title: "Components and Props",
  level: "beginner",
  introduction: `Components are the building blocks of every React app, and props are how they talk to each other. This module covers how to define and compose components, the purity rule that React depends on, and how to design clear, typed props APIs, including \`children\`, spreading, defaults and React 19's \`ref\`-as-a-prop.`,
  objectives: [
    "Define, nest and export pure function components",
    "Pass data and callbacks through props and receive them with typed destructuring",
    "Use children and slot props to build flexible wrappers",
    "Avoid component-identity bugs and prop mutation",
  ],
  lessons: [components, props],
  quiz: [
    {
      id: "m-cp-1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which direction does data flow through props?",
      options: ["Child to parent", "Parent to child", "Both directions automatically", "Between siblings directly"],
      answer: 1,
      explanation: "Props flow down. Children communicate upward by calling callbacks passed as props.",
    },
    {
      id: "m-cp-2",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A `Chart` component shows the first dataset forever even when the parent passes new `data`. Which line is the bug?",
      code: { language: "tsx", code: `function Chart({ data }) {\n  const [series] = useState(data);\n  return <Svg series={series} />;\n}` },
      options: ["`function Chart({ data })`", "`const [series] = useState(data);`", "`return <Svg series={series} />;`", "There is no bug"],
      answer: 1,
      explanation: "The prop is used only as the initial state. Render from `data` directly.",
    },
    {
      id: "m-cp-3",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Creating and mutating a local array inside a component's render is allowed.",
      answer: true,
      explanation: "Local mutation is invisible outside the render and keeps the component pure.",
    },
    {
      id: "m-cp-4",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are valid prop values? (Select all that apply)",
      options: ["A function", "A JSX element", "An object", "A Promise"],
      answers: [0, 1, 2, 3],
      explanation: "Any JavaScript value can be a prop. In React 19 a Promise can even be passed down and read with `use` inside a Suspense boundary.",
    },
    {
      id: "m-cp-5",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You are wrapping `<input>` in a design-system `TextField` that must accept every native input prop and a parent `ref` in React 19. What is the simplest approach?",
      options: [
        "Wrap it in `forwardRef` and list every prop manually",
        "Type props as `ComponentProps<\"input\"> & { label: string }`, destructure `label`, spread the rest (including `ref`) onto `<input>`",
        "Use a class component",
        "Read the DOM node with `document.querySelector`",
      ],
      answer: 1,
      explanation: "In React 19 `ref` arrives as a normal prop and can be spread with the rest.",
    },
  ],
  assignment: {
    title: "Build a small component library",
    brief: "Create `Button`, `Card`, `Badge` and `Avatar` components with typed props, then compose them into a `TeamMemberCard` used in a grid of team members.",
    requirements: [
      "`Button` accepts all native button props, a `variant` and defaults `type` to `\"button\"`",
      "`Card` accepts `title`, `children` and an optional `footer` slot",
      "`Avatar` uses destructuring defaults for `size` and renders an accessible `alt`",
      "`TeamMemberCard` composes the others and receives a `member` object plus an `onMessage(id)` callback",
    ],
    acceptanceCriteria: [
      "No component mutates its props or defines components inside other components",
      "Passing `className` to `Button` merges with, not replaces, its internal classes",
      "No React warnings about unknown DOM props appear in the console",
    ],
    stretchGoals: ["Forward a `ref` from `Button` to the DOM node using React 19's ref-as-a-prop and focus it from a parent"],
  },
  summary: [
    "Components are pure, capitalised functions declared at module top level and rendered with JSX.",
    "React identifies components by type and position; new function references cause remounts.",
    "Props are read-only snapshots; data flows down, events flow up through callbacks.",
    "Defaults apply only to `undefined`; `key` is never a prop; `ref` is a prop in React 19.",
  ],
};

export default componentsAndProps;
