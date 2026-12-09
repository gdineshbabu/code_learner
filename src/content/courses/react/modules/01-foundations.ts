import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: React introduction and architecture                               */
/* -------------------------------------------------------------------------- */

const reactArchitecture: Lesson = {
  slug: "react-introduction-and-architecture",
  title: "What React Is and How It Is Built: Declarative UI, Elements, Render and Commit",
  level: "beginner",
  minutes: 30,
  summary: "Understand React's mental model (UI as a function of state), the packages it ships as, and the trigger → render → commit cycle that turns components into DOM.",
  objectives: [
    "Explain the difference between imperative DOM code and React's declarative model",
    "Describe what React elements, components and the component tree are",
    "Trace the trigger → render → commit cycle for an update",
    "Name the role of `react`, `react-dom` and frameworks such as Next.js",
  ],
  keyConcepts: ["Declarative UI", "UI = f(state)", "React element", "Component tree", "Render phase", "Commit phase", "Renderer (react-dom)", "createRoot"],

  what: `**React** is a JavaScript library for building user interfaces out of **components**: reusable functions that take inputs (*props*), hold memory (*state*) and return a description of what should appear on screen.

That description is not real DOM. It is a tree of lightweight JavaScript objects called **React elements**. React compares the tree you return now with the one you returned last time and applies only the necessary changes to the real DOM (or to native views in React Native).

You write *what* the UI should look like for the current data. React works out *how* to get the screen there. This is what "React is declarative" means.`,

  why: `Before component libraries, interactive pages were built by manually finding DOM nodes and mutating them: add a class here, update a text node there, remove a list item somewhere else. As an app grows, every new feature multiplies the number of ways the DOM can get out of sync with the data, and bugs like "the badge says 3 but the list shows 4 items" become routine.

React solves this by making the UI a **pure projection of state**. You change data; React re-runs your components and reconciles the screen. You never write code that moves the UI from state A to state B, so an entire class of synchronisation bugs disappears. Components also give teams a unit of reuse, testing and ownership, which is why React powers products from small dashboards to Facebook, Instagram, Netflix and Shopify admin.`,

  how: `Every screen update goes through the same three steps:

1. **Trigger.** Something requests an update: the initial \`root.render(<App />)\`, or a state setter such as \`setCount(1)\`.
2. **Render.** React calls your component functions. Each returns React elements; for child components React calls those too, recursively, building a new element tree. Rendering is *pure calculation*: no DOM is touched.
3. **Commit.** React compares (reconciles) the new tree with the previous one and applies the minimal set of DOM operations: insert, update attributes or text, remove. Then it runs effects, and the browser paints.

React itself (the \`react\` package) knows about components, hooks and elements but nothing about the DOM. A **renderer** such as \`react-dom\` performs the commit for a particular platform. That split is why the same component model drives web (\`react-dom\`), mobile (\`react-native\`), and server HTML (\`react-dom/server\`).`,

  subtopics: [
    {
      title: "Imperative vs declarative UI",
      body: `**Imperative** code lists the steps: "find the button, read its count, add one, write the text back, if it is now 10 disable it". **Declarative** code describes the result: "the button shows \`count\` and is disabled when \`count >= 10\`".

In the imperative version every possible transition must be coded by hand. In the declarative version there is only one rule per piece of UI, evaluated against the *current* data, so adding a feature adds a rule, not a set of transitions.

> [!NOTE]
> Declarative does not mean slower. React batches updates and touches only nodes that changed, which is usually as fast as hand-written DOM code and much easier to keep correct.`,
      code: {
        language: "tsx",
        code: `// Imperative (vanilla DOM)
button.addEventListener("click", () => {
  count++;
  button.textContent = \`Clicked \${count} times\`;
  button.disabled = count >= 10;
});

// Declarative (React)
function Counter() {
  const [count, setCount] = useState(0);
  return (
    <button disabled={count >= 10} onClick={() => setCount(count + 1)}>
      Clicked {count} times
    </button>
  );
}`,
      },
    },
    {
      title: "Elements, components and the component tree",
      body: `- A **React element** is an immutable plain object such as \`{ type: "button", props: { disabled: false, children: "Save" } }\`. It is cheap to create and describes *one* piece of UI.
- A **component** is a function that returns elements. Its name starts with a capital letter so JSX can tell \`<Button>\` (component) from \`<button>\` (DOM tag).
- Components render other components, forming the **component tree**. Data flows down the tree as props; React walks the tree during render.

The tree is the unit React reasons about: it decides what to re-render, which state belongs to which component, and which DOM nodes to keep, all by position in this tree.`,
    },
    {
      title: "Render and commit are separate phases",
      body: `"Rendering" in React means **calling your components**, not painting pixels. A component can render many times without the DOM changing at all, for example when it returns the same output as before.

Keeping the phases separate is what lets React pause or discard render work (concurrent rendering, Suspense) and then apply the result in one consistent commit, so users never see a half-updated screen. It is also why render must be pure: React may call your component more often than you expect, and in development Strict Mode deliberately calls it twice to surface impurities. Rendering, reconciliation and Fiber are covered in depth in the *React rendering internals* part of this course.`,
    },
    {
      title: "Packages and the modern toolchain",
      body: `| Package | Responsibility |
|---|---|
| \`react\` | Components, hooks, elements, context; platform-agnostic |
| \`react-dom\` | DOM-specific APIs: \`createPortal\`, \`flushSync\`, resource preloading |
| \`react-dom/client\` | \`createRoot\` and \`hydrateRoot\` for the browser |
| \`react-dom/server\` | Rendering to HTML streams on the server |
| \`react-native\` | Renderer targeting iOS/Android views |

The React team recommends starting new apps with a **framework** (Next.js, React Router v7 framework mode, Expo for native) that adds routing, data loading and bundling. For a client-only app, **Vite** is the common choice. Create React App was officially deprecated in February 2025.`,
    },
    {
      title: "React 19 at a glance",
      body: `React 19 (December 2024, with 19.1 and 19.2 updates in 2025) is the version this course targets. Headline changes you will meet in later lessons:

- **Actions**: async functions passed to \`<form action>\` and \`startTransition\`, with \`useActionState\`, \`useFormStatus\` and \`useOptimistic\`.
- **\`use\`**: reads a promise or context during render, and can be called conditionally.
- **\`ref\` as a regular prop** for function components; \`forwardRef\` is no longer needed.
- **\`<Context value>\`** can be rendered directly as a provider instead of \`<Context.Provider>\`.
- Document metadata (\`<title>\`, \`<meta>\`) rendered anywhere is hoisted to \`<head>\`.
- Removed legacy APIs: \`ReactDOM.render\`, \`hydrate\`, string refs, \`propTypes\` and \`defaultProps\` on function components.`,
    },
  ],

  syntax: {
    body: "A browser app has one entry point that creates a **root** for a DOM container and renders the top component into it. Everything else is components rendering components.",
    code: {
      language: "tsx",
      filename: "src/main.tsx",
      code: `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";

// 1. Find the container that React will own.
const container = document.getElementById("root")!;

// 2. Create a root (enables concurrent features since React 18).
const root = createRoot(container);

// 3. Trigger the initial render.
root.render(
  <StrictMode>
    <App />
  </StrictMode>,
);`,
    },
  },

  examples: [
    {
      id: "ui-as-function",
      title: "UI as a function of state",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A "component" is just a function from data to a description of UI.
function TodoSummary(state) {
  const remaining = state.todos.filter((t) => !t.done).length;
  return remaining === 0 ? "All done!" : remaining + " left to do";
}

let state = { todos: [{ text: "Write", done: false }, { text: "Test", done: false }] };
console.log(TodoSummary(state));

// Never patch the output. Produce new state and run the function again.
state = { todos: state.todos.map((t, i) => (i === 0 ? { ...t, done: true } : t)) };
console.log(TodoSummary(state));

state = { todos: state.todos.map((t) => ({ ...t, done: true })) };
console.log(TodoSummary(state));`,
      expectedOutput: `2 left to do
1 left to do
All done!`,
      explanation: "This is the core idea of React without React. The output is recomputed from the current state every time, so it can never drift out of sync. React adds an efficient way to turn each new output into the minimum DOM changes.",
    },
    {
      id: "create-element-model",
      title: "What an element really is",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A simplified createElement, close to what the JSX runtime produces.
function createElement(type, config, ...children) {
  const { key = null, ...props } = config ?? {};
  if (children.length === 1) props.children = children[0];
  else if (children.length > 1) props.children = children;
  return { type, key, props };
}

function Greeting(props) {
  return createElement("h1", { className: "title" }, "Hello, ", props.name);
}

const element = createElement(Greeting, { name: "Ada", key: "g1" });
console.log(typeof element.type, element.key, element.props);

// Rendering = calling the component to get more elements.
const output = element.type(element.props);
console.log(output.type, output.props.className, output.props.children);`,
      expectedOutput: `function g1 { name: 'Ada' }
h1 title [ 'Hello, ', 'Ada' ]`,
      explanation: "An element is a description, not a DOM node. When `type` is a string it is a host element (a DOM tag); when it is a function it is a component that React will call during render. `key` is pulled out of props, which is why a component can never read `props.key`.",
    },
    {
      id: "render-commit-model",
      title: "Render computes, commit applies only the difference",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A toy "renderer" for a flat list of text nodes.
const dom = [];          // pretend DOM
let previous = [];       // last rendered output

function render(state) {
  // Render phase: pure, just compute the new description.
  return state.items.map((item) => item.toUpperCase());
}

function commit(next) {
  // Commit phase: compare with the previous output, apply minimal changes.
  const ops = [];
  next.forEach((text, i) => {
    if (previous[i] === undefined) { dom[i] = text; ops.push("insert " + text); }
    else if (previous[i] !== text) { dom[i] = text; ops.push("update " + i + " -> " + text); }
  });
  for (let i = next.length; i < previous.length; i++) ops.push("remove " + previous[i]);
  dom.length = next.length;
  previous = next;
  console.log(ops.length ? ops.join(", ") : "no DOM changes");
}

commit(render({ items: ["a", "b"] }));
commit(render({ items: ["a", "b"] }));
commit(render({ items: ["a", "c", "d"] }));
commit(render({ items: ["a"] }));`,
      expectedOutput: `insert A, insert B
no DOM changes
update 1 -> C, insert D
remove C, remove D`,
      explanation: "The second update rendered (the function ran) but committed nothing, because the output was identical. This is the key distinction between rendering and DOM work. Real React compares by element type and key, not just by index; that algorithm (reconciliation) is covered in the rendering internals module.",
    },
    {
      id: "real-app-shell",
      title: "Real-world: a small app with components, state and a root",
      level: "real-world",
      language: "tsx",
      filename: "src/App.tsx",
      code: `import { useState } from "react";

type Product = { id: string; name: string; price: number };

const PRODUCTS: Product[] = [
  { id: "p1", name: "Keyboard", price: 79 },
  { id: "p2", name: "Mouse", price: 39 },
];

function ProductRow({ product, onAdd }: { product: Product; onAdd: (p: Product) => void }) {
  return (
    <li>
      {product.name}: \${product.price}
      <button onClick={() => onAdd(product)}>Add</button>
    </li>
  );
}

function CartBadge({ count }: { count: number }) {
  return <span aria-label="items in cart">{count}</span>;
}

export default function App() {
  const [cart, setCart] = useState<Product[]>([]);

  return (
    <main>
      <header>
        Shop <CartBadge count={cart.length} />
      </header>
      <ul>
        {PRODUCTS.map((p) => (
          <ProductRow key={p.id} product={p} onAdd={(item) => setCart([...cart, item])} />
        ))}
      </ul>
    </main>
  );
}`,
      explanation: "State lives in `App`; `CartBadge` and `ProductRow` receive data through props and report events through callbacks. Clicking *Add* triggers an update, React re-renders `App` and its children, and the commit only changes the badge text. No code anywhere says \"update the badge\": the badge is derived from `cart.length`.",
    },
  ],

  visualization: {
    id: "react-render-tree",
    caption: "Trigger a state update and watch which components render (are called) and which DOM nodes are actually committed. Notice that a re-render of a parent re-renders its children by default, but unchanged output produces no DOM mutations.",
  },

  internals: `### Elements are plain objects

JSX compiles to calls like \`jsx("button", { children: "Save" })\`, which return objects shaped like \`{ $$typeof, type, key, ref, props }\`. In React 19 \`$$typeof\` is \`Symbol.for("react.transitional.element")\` (earlier versions used \`"react.element"\`). Because a JSON payload cannot contain a Symbol, this tag protects against injected "fake elements" coming from untrusted JSON.

### The Fiber tree

React does not re-walk elements directly. Internally each component instance and host node is represented by a **fiber**: a mutable object holding the component type, its props, its **state and hooks list**, a pointer to the DOM node, and links to child, sibling and parent fibers. React keeps two trees: the **current** tree (what is on screen) and a **work-in-progress** tree it builds during render. On commit the pointers swap. This is how state survives between renders even though your function's local variables do not.

### Scheduling

Updates are assigned priorities (lanes). A click is urgent; a \`startTransition\` update is not and can be interrupted. Render work for low-priority updates can be paused and resumed, which is possible only because render has no side effects. The commit phase is always synchronous so the DOM is never shown half-updated.

> [!NOTE]
> Fiber, lanes, reconciliation and batching are covered in depth in the *React rendering internals* modules. For now, remember: **render = compute, commit = apply**.`,

  mistakes: [
    {
      title: "Thinking a re-render means the DOM was rebuilt",
      explanation: "Re-rendering only calls component functions. React then commits the *difference*. Optimising to avoid DOM writes that React already avoids wastes effort; optimise expensive render *calculations* instead, and only after measuring.",
    },
    {
      title: "Mixing manual DOM mutation with React-managed nodes",
      explanation: "If you change nodes that React owns (removing children, changing text), React's view of the DOM no longer matches reality, and the next commit can throw or overwrite your change. Let React own its subtree; use refs only for things React does not manage, such as focus or measuring.",
      wrong: { language: "tsx", code: `function Status({ online }: { online: boolean }) {
  useEffect(() => {
    document.getElementById("status")!.textContent = online ? "Online" : "Offline";
  });
  return <p id="status">Loading…</p>;
}` },
      right: { language: "tsx", code: `function Status({ online }: { online: boolean }) {
  return <p>{online ? "Online" : "Offline"}</p>;
}` },
    },
    {
      title: "Using deprecated entry points",
      explanation: "`ReactDOM.render` and `ReactDOM.hydrate` were removed in React 19. Code copied from older tutorials fails at runtime. Use `createRoot(container).render(...)` and `hydrateRoot(container, <App />)`.",
      wrong: { language: "tsx", code: `import ReactDOM from "react-dom";
ReactDOM.render(<App />, document.getElementById("root"));` },
      right: { language: "tsx", code: `import { createRoot } from "react-dom/client";
createRoot(document.getElementById("root")!).render(<App />);` },
    },
  ],

  bestPractices: [
    "Start new projects with a framework (Next.js, React Router) or Vite; avoid Create React App, which is deprecated.",
    "Treat render as a pure calculation: derive the UI from props and state, and keep side effects in event handlers or effects.",
    "Keep a single `createRoot` for a fully React page; use multiple roots only when embedding React islands into an existing non-React page.",
    "Wrap the app in `<StrictMode>` during development to surface impure renders and missing effect cleanups early.",
    "Use TypeScript for props and state so the tree's data contracts are checked at compile time.",
  ],

  interview: [
    {
      question: "What does it mean that React is declarative?",
      answer: "You describe what the UI should look like for a given state, and React figures out the DOM operations to reach it. You never write transitions between UI states; you change state and React re-renders and reconciles. This removes most DOM/state synchronisation bugs.",
      level: "beginner",
    },
    {
      question: "What is the difference between a React element and a component?",
      answer: "A component is a function (or class) that returns elements. An element is the immutable plain object it returns, describing a host node or another component with its props. Elements are cheap descriptions; components are the reusable logic that produces them.",
      level: "beginner",
    },
    {
      question: "Explain the render and commit phases.",
      answer: "In the render phase React calls components to compute a new element tree and reconciles it against the current fiber tree to find what changed. It is pure and may be interrupted or repeated. In the commit phase React applies the resulting DOM mutations synchronously, attaches refs, then runs layout effects and schedules passive effects. Only the commit touches the DOM.",
      level: "intermediate",
    },
    {
      question: "Why are `react` and `react-dom` separate packages?",
      answer: "`react` defines the platform-independent component model (elements, hooks, context). Renderers implement the host-specific commit: `react-dom` for browsers, `react-native` for native views, and others like react-three-fiber. The reconciler is shared; only host operations differ.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "implement-create-element",
      title: "Implement createElement",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `createElement(type, config, ...children)` returning `{ type, key, props }`. `key` comes from `config.key` (default `null`) and must **not** appear in `props`. If there is exactly one child, `props.children` is that child; if there are several, it is an array; if there are none, `props` has no `children` property. `config` may be `null`.",
      requirements: ["Return an object with type, key and props", "Remove key from props", "Handle 0, 1 and many children", "Accept a null config"],
      input: `createElement("p", { id: "x", key: "k" }, "hi")`,
      expectedOutput: `{ type: "p", key: "k", props: { id: "x", children: "hi" } }`,
      starter: `function createElement(type, config, ...children) {
  // Build and return { type, key, props }
}
`,
      hints: [
        "Destructure `key` out of the config with rest syntax: `const { key = null, ...props } = config ?? {}`.",
        "Use `children.length` to decide whether to set `props.children` to a single value or an array.",
      ],
      tests: [
        { description: "single child", call: `createElement("p", { id: "x", key: "k" }, "hi")`, expected: { type: "p", key: "k", props: { id: "x", children: "hi" } } },
        { description: "multiple children become an array", call: `createElement("ul", null, "a", "b")`, expected: { type: "ul", key: null, props: { children: ["a", "b"] } } },
        { description: "no children: no children prop", call: `createElement("br", {})`, expected: { type: "br", key: null, props: {} } },
        { description: "key is never in props", call: `"key" in createElement("li", { key: 1 }, "x").props`, expected: false, hidden: true },
      ],
      solution: `function createElement(type, config, ...children) {
  const { key = null, ...props } = config ?? {};
  if (children.length === 1) props.children = children[0];
  else if (children.length > 1) props.children = children;
  return { type, key, props };
}`,
      explanation: "This mirrors React's own logic: `key` (and historically `ref`) are reserved and extracted, the rest become props, and children are attached as `props.children`. That is why components receive children like any other prop but can never read their own key.",
    },
    {
      kind: "code",
      id: "render-to-string",
      title: "A tiny renderer: elements to HTML",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`renderToString(node)\` that turns an element tree into an HTML string.

- Strings and numbers render as text. \`null\`, \`undefined\` and booleans render nothing.
- Arrays render each item in order.
- If \`node.type\` is a **function**, call it with \`node.props\` and render the result (this is a component).
- If \`node.type\` is a **string**, render \`<type>children</type>\`. Ignore all props except \`children\`.

Elements have the shape \`{ type, props }\`.`,
      requirements: ["Handle text, null/boolean, arrays", "Call function components with their props", "Render host elements with opening and closing tags"],
      input: `renderToString({ type: "p", props: { children: ["Hi ", { type: "b", props: { children: "Ada" } }] } })`,
      expectedOutput: `"<p>Hi <b>Ada</b></p>"`,
      starter: `function renderToString(node) {
  // 1. primitives  2. arrays  3. components  4. host elements
  return "";
}
`,
      hints: [
        "Check `node == null || typeof node === \"boolean\"` first and return an empty string.",
        "For arrays use `node.map(renderToString).join(\"\")`.",
        "For components return `renderToString(node.type(node.props))`; for host tags wrap `renderToString(node.props.children)`.",
      ],
      tests: [
        { description: "text and nested host elements", call: `renderToString({ type: "p", props: { children: ["Hi ", { type: "b", props: { children: "Ada" } }] } })`, expected: "<p>Hi <b>Ada</b></p>" },
        { description: "function component is called with props", call: `renderToString({ type: (p) => ({ type: "h1", props: { children: p.title } }), props: { title: "Docs" } })`, expected: "<h1>Docs</h1>" },
        { description: "null, false and true render nothing; 0 renders", call: `renderToString({ type: "div", props: { children: [null, false, true, 0] } })`, expected: "<div>0</div>" },
        { description: "nested components", call: `(() => { const Item = (p) => ({ type: "li", props: { children: p.label } }); const List = (p) => ({ type: "ul", props: { children: p.items.map((label) => ({ type: Item, props: { label } })) } }); return renderToString({ type: List, props: { items: ["a", "b"] } }); })()`, expected: "<ul><li>a</li><li>b</li></ul>", hidden: true },
      ],
      solution: `function renderToString(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(renderToString).join("");
  if (typeof node.type === "function") return renderToString(node.type(node.props));
  return "<" + node.type + ">" + renderToString(node.props.children) + "</" + node.type + ">";
}`,
      explanation: "This is the essence of server rendering: components are called recursively until only host elements and text remain. Note the rule that `0` renders but `false`, `true`, `null` and `undefined` do not; React applies exactly the same rule, which is the source of the famous `{count && <Badge />}` bug covered in Conditional rendering.",
    },
    {
      kind: "self-check",
      id: "classify-phases",
      title: "Classify work into render or commit",
      difficulty: "easy",
      language: "text",
      prompt: `For each item, say whether it happens in the **render** phase, the **commit** phase, or **neither** (it should not happen in React code at all):

1. React calls \`ProductList(props)\`.
2. A \`<li>\` is inserted into the document.
3. Your component sorts an array it received in props using \`.sort()\` in place.
4. A ref's \`.current\` is set to a DOM node.
5. React compares the new element tree with the previous fiber tree.
6. \`useEffect\` callbacks run.`,
      requirements: ["Classify all six items", "Justify item 3"],
      hints: ["Render is anything that computes the next UI; commit is anything that touches the host environment.", "Mutating a prop in place is a side effect during render."],
      checklist: [
        "1 and 5 are render phase (calling components, reconciling)",
        "2 and 4 are commit phase (DOM mutation, attaching refs)",
        "6 happens after commit (passive effects run after the browser paints, normally)",
        "3 is a bug: `.sort()` mutates props during render; copy first with `[...items].sort()` or `toSorted()`",
      ],
      solution: "1 render; 2 commit; 3 neither: it mutates props during render, use `toSorted()`; 4 commit; 5 render (reconciliation); 6 after commit (effects phase).",
      explanation: "Keeping this classification in mind tells you where code belongs: calculations in render, DOM/side effects in handlers or effects, and nothing in render that mutates shared data.",
    },
  ],

  quiz: [
    {
      id: "q-declarative",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which statement best describes React's declarative model?",
      options: [
        "You write the DOM operations needed for each user action",
        "You describe the UI for the current state, and React updates the DOM to match",
        "React generates HTML on the server only",
        "Components must be written as classes",
      ],
      answer: 1,
      explanation: "You describe the desired output for given data; React computes and applies the DOM changes.",
    },
    {
      id: "q-rerender-dom",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Every time a component re-renders, React recreates its DOM nodes.",
      answer: false,
      explanation: "Re-rendering calls the component. React then reconciles and commits only differences; unchanged nodes are left alone.",
    },
    {
      id: "q-element-shape",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Using the simplified `createElement` from this lesson, what does this log?",
      code: { language: "javascript", code: `const el = createElement("li", { key: "a", title: "x" }, "one");\nconsole.log(el.props.key, el.key);` },
      options: ["a a", "undefined a", "a undefined", "undefined null"],
      answer: 1,
      explanation: "`key` is extracted from config and stored on the element, not in `props`. That is why components cannot read their own key.",
    },
    {
      id: "q-packages",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are provided by `react-dom` (or its subpaths) rather than by `react`? (Select all that apply)",
      options: ["`createRoot`", "`useState`", "`createPortal`", "`createContext`"],
      answers: [0, 2],
      explanation: "`createRoot` (from `react-dom/client`) and `createPortal` are DOM-renderer APIs. Hooks and context are platform-independent and live in `react`.",
    },
    {
      id: "q-phase-order",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the order of steps after `setCount(5)` is called?",
      options: ["commit → render → trigger", "trigger → render → commit", "render → trigger → commit", "trigger → commit → render"],
      answer: 1,
      explanation: "The setter triggers an update; React renders (calls components) to compute the new tree; then commits the differences to the DOM.",
    },
    {
      id: "q-react19-removed",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After upgrading to React 19 an old app crashes at startup on `ReactDOM.render(<App />, el)`. What is the fix?",
      options: [
        "Downgrade react-dom only",
        "Replace it with `createRoot(el).render(<App />)` from `react-dom/client`",
        "Wrap `<App />` in `<StrictMode>`",
        "Rename the file to .tsx",
      ],
      answer: 1,
      explanation: "The legacy root API was deprecated in React 18 and removed in React 19.",
    },
    {
      id: "q-commit-name",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The phase in which React applies DOM mutations is called the ____ phase.",
      accepted: ["commit", "commit phase"],
      explanation: "Render computes; commit applies.",
    },
  ],

  recap: [
    "React builds UIs from components that return a description (elements) of the UI for the current data.",
    "Declarative UI: describe the result, not the steps; React computes DOM changes.",
    "Every update follows trigger → render (call components) → commit (apply minimal DOM changes).",
    "`react` is platform-independent; renderers like `react-dom` perform the commit for a host platform.",
    "Render must be pure because React may run it more than once or throw it away.",
    "Target React 19: `createRoot`, Actions, `use`, ref as a prop; legacy `ReactDOM.render` is gone.",
  ],

  flashcards: [
    { id: "fc-element", kind: "definition", front: "What is a React element?", back: "An immutable plain object `{ type, key, props }` describing a DOM node or component instance to render." },
    { id: "fc-phases", kind: "concept", front: "Render vs commit?", back: "Render = call components and compute the new tree (pure). Commit = apply DOM changes, attach refs, run effects." },
    { id: "fc-root", kind: "syntax", front: "How do you mount a React 19 app in the browser?", back: "`createRoot(document.getElementById(\"root\")).render(<App />)` from `react-dom/client`." },
    { id: "fc-rerender", kind: "mistake", front: "Does a re-render mean the DOM is rebuilt?", back: "No. Re-render = function call. React only commits differences." },
    { id: "fc-declarative", kind: "interview", front: "Why is declarative UI less bug-prone?", back: "The UI is derived from state every time, so there are no hand-written transitions that can leave the DOM out of sync." },
  ],

  references: [
    { label: "react.dev: Quick Start", url: "https://react.dev/learn" },
    { label: "react.dev: Render and Commit", url: "https://react.dev/learn/render-and-commit" },
    { label: "react.dev: React 19 release post", url: "https://react.dev/blog/2024/12/05/react-19" },
    { label: "react.dev: createRoot", url: "https://react.dev/reference/react-dom/client/createRoot" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: JSX                                                               */
/* -------------------------------------------------------------------------- */

const jsx: Lesson = {
  slug: "jsx",
  title: "JSX: Markup in JavaScript and What It Compiles To",
  level: "beginner",
  minutes: 30,
  summary: "Learn JSX rules (one root, closed tags, camelCase attributes, curly braces), what the compiler turns JSX into, and how React renders and escapes values.",
  objectives: [
    "Write valid JSX: single root, fragments, closed tags, camelCase attributes",
    "Embed JavaScript expressions with curly braces and know which values render",
    "Explain what JSX compiles to with the automatic runtime",
    "Explain how JSX protects against XSS and when `dangerouslySetInnerHTML` is needed",
  ],
  keyConcepts: ["JSX transform", "jsx() runtime", "Fragments", "Curly braces", "className / htmlFor", "style objects", "Renderable values", "Auto-escaping"],

  what: `**JSX** is a syntax extension that lets you write HTML-like markup inside JavaScript:

\`\`\`tsx
const card = <h2 className="title">Hello, {user.name}</h2>;
\`\`\`

It is **not** HTML and not a template language. A compiler (TypeScript, Babel, SWC, esbuild) turns every tag into a function call that creates a React element. Because it is just JavaScript underneath, you can store JSX in variables, return it from functions, put it in arrays and pass it as props.`,

  why: `UI logic and markup are tightly coupled: a button's label, disabled state and click handler all depend on the same data. Traditional templates separate them into different files and invent a mini-language (\`v-if\`, \`{{#each}}\`) for logic. JSX keeps them together and uses **real JavaScript** for logic: \`map\` for loops, ternaries for conditions, functions for reuse. You get full editor support, type checking of props, and no new language to learn. It also escapes embedded values by default, which removes the most common XSS hole in hand-built HTML strings.`,

  how: `At build time the compiler rewrites JSX into function calls. With the **automatic runtime** (React 17+, the default in every modern toolchain):

\`\`\`tsx
<button className="primary" disabled={busy}>Save</button>
// becomes
import { jsx as _jsx } from "react/jsx-runtime";
_jsx("button", { className: "primary", disabled: busy, children: "Save" });
\`\`\`

- Lowercase tags become **strings** (\`"button"\`): host elements.
- Capitalised tags become **references** to the variable in scope (\`Button\`): components.
- Attributes become a props object; nested content becomes \`props.children\`.
- \`{ expression }\` inserts any JavaScript expression's value.

At runtime the call returns an element object. React later decides what to render from it.`,

  subtopics: [
    {
      title: "The rules of JSX",
      body: `1. **Return a single root.** A component returns one element. Wrap siblings in a \`<div>\` or a **Fragment** (\`<>...</>\`) which adds no DOM node. This is because a function cannot return two values.
2. **Close every tag.** \`<img />\`, \`<br />\`, \`<input />\`; self-close components without children.
3. **camelCase most attributes.** JSX attributes become JavaScript object keys, so \`class\` → \`className\`, \`for\` → \`htmlFor\`, \`onclick\` → \`onClick\`, \`tabindex\` → \`tabIndex\`. Exceptions: \`aria-*\` and \`data-*\` keep their dashes.
4. **Curly braces switch to JavaScript.** Use them in content (\`{count}\`) and attribute values (\`src={url}\`). Only *expressions* are allowed: no \`if\`, \`for\` or statements.

> [!TIP]
> Converting a large HTML snippet? Tools like transform.tools/html-to-jsx apply these rules automatically.`,
      code: {
        language: "tsx",
        code: `function Profile({ user }: { user: { name: string; avatar: string } }) {
  return (
    <>
      <img src={user.avatar} alt="" className="avatar" />
      <label htmlFor="bio">Bio for {user.name}</label>
      <textarea id="bio" data-testid="bio" aria-describedby="bio-hint" />
    </>
  );
}`,
      },
    },
    {
      title: "What renders and what does not",
      body: `When a value appears as a child (\`{value}\`), React renders:

| Value | Output |
|---|---|
| string, number (including \`0\` and \`NaN\`) | text |
| element | that element |
| array | each item in order (items need keys) |
| \`null\`, \`undefined\`, \`true\`, \`false\` | **nothing** |
| plain object | **error**: "Objects are not valid as a React child" |

These rules power conditional rendering (\`{isAdmin && <AdminPanel />}\`) and cause its classic bug: \`{items.length && <List />}\` renders the text **0** when the list is empty, because \`0\` is a number and numbers render.`,
    },
    {
      title: "Attributes: strings, expressions, style and spreads",
      body: `- Quoted values are strings: \`title="Save"\`. Braced values are expressions: \`tabIndex={0}\`, \`disabled={!valid}\`.
- An attribute with no value means \`true\`: \`<input disabled />\`.
- \`style\` takes an **object** with camelCase properties: \`style={{ marginTop: 8, backgroundColor: "red" }}\`. Numeric values get \`px\` added except for unitless properties such as \`opacity\`, \`zIndex\`, \`lineHeight\`, \`flexGrow\`. The double braces are an object literal inside an expression slot.
- Spread an object of props with \`{...props}\`. Later attributes override earlier ones, so order matters.`,
    },
    {
      title: "Escaping and dangerouslySetInnerHTML",
      body: `Strings embedded with \`{}\` are inserted as **text**, not parsed as HTML, so \`{"<img src=x onerror=alert(1)>"}\` shows those characters literally. This automatic escaping prevents cross-site scripting through user content.

When you really need raw HTML (for example, sanitized output from a Markdown renderer), React makes it deliberately awkward: \`dangerouslySetInnerHTML={{ __html: html }}\`. **Sanitize first** (e.g. DOMPurify) and never pass user input directly.

> [!WARNING]
> Escaping does not protect attributes like \`href\`. \`<a href={userUrl}>\` with \`javascript:alert(1)\` is still dangerous. React 19 blocks \`javascript:\` URLs in \`href\`/\`src\`, but validating URLs (allow only \`http:\`/\`https:\`) remains your job.`,
    },
    {
      title: "Historical: the classic runtime and React in scope",
      body: `Before React 17, JSX compiled to \`React.createElement(type, props, ...children)\`, so every file that used JSX needed \`import React from "react"\` even if it never referenced \`React\`. The **automatic runtime** (React 17, 2020) imports \`jsx\`/\`jsxs\` from \`react/jsx-runtime\` for you. You will still see \`React.createElement\` in old code and in libraries that build elements without JSX; it still works.`,
    },
  ],

  syntax: {
    body: "The building blocks of JSX in one component:",
    code: {
      language: "tsx",
      code: `export function Article({ post, onLike }: { post: Post; onLike: () => void }) {
  const published = new Date(post.publishedAt).toLocaleDateString();
  return (
    <article className="card" style={{ maxWidth: 640 }}>
      {/* comments go inside braces */}
      <h2>{post.title}</h2>
      <p className="meta">Published {published}</p>
      {post.tags.length > 0 && <ul>{post.tags.map((t) => <li key={t}>{t}</li>)}</ul>}
      <button type="button" onClick={onLike} disabled={post.liked}>
        {post.liked ? "Liked" : "Like"}
      </button>
    </article>
  );
}`,
    },
  },

  examples: [
    {
      id: "what-jsx-compiles-to",
      title: "JSX compiles to function calls",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A stand-in for react/jsx-runtime's jsx(): returns an element object.
function jsx(type, props) {
  return { type, props };
}

// <h1 className="title">Hello, {name}</h1>
const name = "Ada";
const heading = jsx("h1", { className: "title", children: ["Hello, ", name] });
console.log(heading.type, heading.props.className, heading.props.children);

// <Badge count={3} />  (capitalised: a reference, not a string)
function Badge(props) { return jsx("span", { children: props.count }); }
const badge = jsx(Badge, { count: 3 });
console.log(typeof badge.type, badge.type.name, badge.props);`,
      expectedOutput: `h1 title [ 'Hello, ', 'Ada' ]
function Badge { count: 3 }`,
      explanation: "A lowercase tag compiles to a string type; a capitalised tag compiles to a reference to the function in scope. That is why `<badge />` would render an unknown DOM tag instead of your component.",
    },
    {
      id: "renderable-values",
      title: "Which child values render",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// React's rule for turning children into text output.
function renderChild(value) {
  if (value === null || value === undefined || typeof value === "boolean") return "";
  if (Array.isArray(value)) return value.map(renderChild).join("");
  if (typeof value === "object") throw new Error("Objects are not valid as a React child");
  return String(value);
}

const items = [];
const user = { name: "Ada" };
console.log(JSON.stringify(renderChild([items.length && "List"])));   // the classic bug
console.log(JSON.stringify(renderChild([items.length > 0 && "List"]))); // the fix
console.log(JSON.stringify(renderChild([null, undefined, true, false, "ok"])));
try {
  renderChild(user);
} catch (e) {
  console.log(e.message);
}`,
      expectedOutput: `"0"
""
"ok"
Objects are not valid as a React child`,
      explanation: "`items.length && \"List\"` evaluates to `0` when the array is empty, and numbers render. Converting the condition to a boolean (`> 0`, `!!`, or a ternary) fixes it. Plain objects cannot be rendered; render a field (`user.name`) instead.",
    },
    {
      id: "style-object",
      title: "How a style object becomes CSS",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const UNITLESS = new Set(["opacity", "zIndex", "lineHeight", "flexGrow", "flexShrink", "fontWeight", "order"]);

function styleToCss(style) {
  return Object.entries(style)
    .filter(([, v]) => v != null && v !== "")
    .map(([prop, value]) => {
      const cssName = prop.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
      const cssValue = typeof value === "number" && value !== 0 && !UNITLESS.has(prop) ? value + "px" : value;
      return cssName + ":" + cssValue;
    })
    .join(";");
}

console.log(styleToCss({ marginTop: 8, backgroundColor: "teal", opacity: 0.5 }));
console.log(styleToCss({ zIndex: 10, padding: 0, width: null }));`,
      expectedOutput: `margin-top:8px;background-color:teal;opacity:0.5
z-index:10;padding:0`,
      explanation: "React converts camelCase keys to CSS property names and appends `px` to numbers except for a list of unitless properties. `null`/`undefined` values are skipped, which makes conditional styles easy: `style={{ color: error ? \"red\" : undefined }}`.",
    },
    {
      id: "escaping-model",
      title: "Auto-escaping: user text is never parsed as HTML",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function escapeText(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const comment = '<img src=x onerror="alert(1)">';
// What react-dom/server would emit for <p>{comment}</p>:
console.log("<p>" + escapeText(comment) + "</p>");`,
      expectedOutput: `<p>&lt;img src=x onerror="alert(1)"&gt;</p>`,
      explanation: "On the client React sets text through `textContent`, which never parses HTML; on the server it escapes the characters. Either way user content shows as literal text. Only `dangerouslySetInnerHTML` bypasses this.",
    },
    {
      id: "real-world-jsx",
      title: "Real-world: a notification list with fragments, conditions and safe HTML",
      level: "real-world",
      language: "tsx",
      code: `import DOMPurify from "dompurify";

type Notice = { id: string; title: string; bodyHtml: string; unread: boolean };

export function NotificationList({ notices }: { notices: Notice[] }) {
  if (notices.length === 0) return <p className="empty">You're all caught up.</p>;

  const unread = notices.filter((n) => n.unread).length;

  return (
    <>
      <h2>
        Notifications {unread > 0 && <span className="badge">{unread}</span>}
      </h2>
      <ul>
        {notices.map((n) => (
          <li key={n.id} className={n.unread ? "unread" : undefined}>
            <strong>{n.title}</strong>
            {/* bodyHtml comes from our CMS: sanitize before injecting */}
            <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(n.bodyHtml) }} />
          </li>
        ))}
      </ul>
    </>
  );
}`,
      explanation: "This combines an early return for the empty state, a Fragment to return two siblings, `unread > 0 &&` (a boolean, so no stray `0`), conditional `className` with `undefined` to omit the attribute, keys on list items, and sanitized HTML for trusted-but-rich content.",
    },
  ],

  visualization: {
    id: "react-render-tree",
    caption: "Each JSX tag becomes one node in the element tree. Compare the JSX on the left with the tree: Fragments disappear from the DOM, and `null`/`false` children leave no node at all.",
  },

  internals: `### jsx vs jsxs and keys

The automatic runtime emits \`jsx(type, props, key)\` for elements with zero or one child and \`jsxs(type, props, key)\` when \`children\` is a static array written in source. \`jsxs\` tells React (in development) that the array is static, so it does not warn about missing keys; arrays you produce with \`map\` go through \`jsx\` and do get key warnings. The \`key\` is passed as a separate argument so it never lands in \`props\`.

In development the compiler uses \`jsxDEV\` from \`react/jsx-dev-runtime\`, which also records the source file and line, powering better warnings and React DevTools "view source".

### No runtime parsing

There is no template parsing at runtime: all JSX has already become function calls by the time the browser sees the code. This is why JSX is fast and why mistakes like an unclosed tag are **compile errors**, not runtime errors.

### Props are frozen in development

In development builds React calls \`Object.freeze\` on elements and their \`props\`, so mutating \`props.title = "x"\` throws in strict-mode JavaScript. This enforces the rule that elements are immutable snapshots.`,

  mistakes: [
    {
      title: "Using `class` and `for` instead of `className` and `htmlFor`",
      explanation: "`class` and `for` are reserved words in JavaScript. React warns about `class` and maps nothing for `for`, so labels silently lose their association.",
      wrong: { language: "tsx", code: `<label for="email" class="field">Email</label>` },
      right: { language: "tsx", code: `<label htmlFor="email" className="field">Email</label>` },
    },
    {
      title: "Rendering `0` with `&&`",
      explanation: "`{count && <Badge count={count} />}` renders the text `0` when `count` is 0. Compare explicitly or use a ternary.",
      wrong: { language: "tsx", code: `{messages.length && <MessageList messages={messages} />}` },
      right: { language: "tsx", code: `{messages.length > 0 && <MessageList messages={messages} />}` },
    },
    {
      title: "Returning adjacent elements without a wrapper",
      explanation: "A component must return a single value. Two sibling tags at the top level is a compile error; wrap them in a Fragment when you do not want an extra DOM node.",
      wrong: { language: "tsx", code: `return (
  <h1>Title</h1>
  <p>Body</p>
);` },
      right: { language: "tsx", code: `return (
  <>
    <h1>Title</h1>
    <p>Body</p>
  </>
);` },
    },
    {
      title: "Passing a string to `style`",
      explanation: "`style` expects an object. A CSS string throws an error in React DOM.",
      wrong: { language: "tsx", code: `<div style="margin-top: 8px">…</div>` },
      right: { language: "tsx", code: `<div style={{ marginTop: 8 }}>…</div>` },
    },
  ],

  bestPractices: [
    "Wrap multi-line JSX in parentheses after `return` to avoid automatic semicolon insertion returning `undefined`.",
    "Prefer Fragments over wrapper `<div>`s that exist only to satisfy the single-root rule; extra divs break CSS layouts such as grid and flex.",
    "Keep complex logic out of JSX: compute values in variables above the `return` and reference them.",
    "Use explicit booleans in `&&` conditions (`list.length > 0`, `!!value`).",
    "Never pass unsanitized user content to `dangerouslySetInnerHTML`; validate URLs used in `href` and `src`.",
  ],

  interview: [
    {
      question: "What does JSX compile to?",
      answer: "With the automatic runtime (React 17+) each tag compiles to `jsx(type, props, key)` (or `jsxs` for static multiple children) imported from `react/jsx-runtime`; with the classic runtime it compiled to `React.createElement(type, props, ...children)`. Both return a React element object. Lowercase tags become string types, capitalised tags become references to components.",
      level: "beginner",
    },
    {
      question: "Why must a component return a single root element?",
      answer: "JSX expressions are function calls that return one value, and a function can return only one value. Siblings must be wrapped, typically in a Fragment, which groups children without adding a DOM node. Returning an array also works but needs keys.",
      level: "beginner",
    },
    {
      question: "How does React protect against XSS, and where is that protection insufficient?",
      answer: "Text inserted through JSX is set as text (`textContent` on the client, escaped on the server), so it is never parsed as HTML. It does not protect `dangerouslySetInnerHTML` (you must sanitize), and URL attributes need validation; React 19 blocks `javascript:` URLs, but you should still allow-list protocols. Server-side injection into `<script>` tags and third-party libraries that touch `innerHTML` are also outside React's protection.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "jsx-attr-name",
      title: "Map JSX attribute names to HTML",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `toHtmlAttribute(name)` that converts a JSX prop name to the HTML attribute name React will emit: `className` → `class`, `htmlFor` → `for`, names starting with `aria-` or `data-` are unchanged, and every other camelCase name becomes lowercase (e.g. `tabIndex` → `tabindex`, `readOnly` → `readonly`).",
      requirements: ["Handle className and htmlFor specially", "Leave aria-* and data-* unchanged", "Lowercase everything else"],
      input: `toHtmlAttribute("tabIndex")`,
      expectedOutput: `"tabindex"`,
      starter: `function toHtmlAttribute(name) {
  return name;
}
`,
      hints: ["Use a small lookup object for the two special cases.", "Check `name.startsWith(\"aria-\") || name.startsWith(\"data-\")` before lowercasing."],
      tests: [
        { description: "className → class", call: `toHtmlAttribute("className")`, expected: "class" },
        { description: "htmlFor → for", call: `toHtmlAttribute("htmlFor")`, expected: "for" },
        { description: "tabIndex → tabindex", call: `toHtmlAttribute("tabIndex")`, expected: "tabindex" },
        { description: "aria and data unchanged", call: `[toHtmlAttribute("aria-label"), toHtmlAttribute("data-testId")]`, expected: ["aria-label", "data-testId"], hidden: true },
      ],
      solution: `function toHtmlAttribute(name) {
  const special = { className: "class", htmlFor: "for" };
  if (name in special) return special[name];
  if (name.startsWith("aria-") || name.startsWith("data-")) return name;
  return name.toLowerCase();
}`,
      explanation: "JSX attributes are JavaScript object keys, so reserved words are renamed and multi-word attributes are camelCased. HTML attribute names are case-insensitive, so lowercasing is how they are emitted. `aria-*` and `data-*` are passed through exactly as written.",
    },
    {
      kind: "code",
      id: "jsx-children-text",
      title: "Collect the text a JSX tree renders",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`textContent(node)\` that returns the text a React tree would display. Nodes are strings, numbers, booleans, \`null\`/\`undefined\`, arrays, or host elements \`{ type: string, props: { children } }\`. Follow React's rules: \`null\`, \`undefined\` and booleans render nothing; numbers (including \`0\`) render; arrays render each item.`,
      requirements: ["Follow React's renderable-value rules", "Recurse into arrays and element children"],
      input: `textContent({ type: "p", props: { children: ["Total: ", 0, false, null] } })`,
      expectedOutput: `"Total: 0"`,
      starter: `function textContent(node) {
  if (typeof node === "string") return node;
  return "";
}
`,
      hints: ["Handle the 'renders nothing' cases first.", "For elements, recurse into `node.props.children` (which may itself be an array or a single value)."],
      tests: [
        { description: "zero renders, false/null don't", call: `textContent({ type: "p", props: { children: ["Total: ", 0, false, null] } })`, expected: "Total: 0" },
        { description: "nested elements", call: `textContent({ type: "div", props: { children: [{ type: "b", props: { children: "Hi" } }, " ", { type: "i", props: { children: ["A", "da"] } }] } })`, expected: "Hi Ada" },
        { description: "true renders nothing", call: `textContent([true, "x", undefined])`, expected: "x" },
        { description: "element without children", call: `textContent({ type: "br", props: {} })`, expected: "", hidden: true },
      ],
      solution: `function textContent(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textContent).join("");
  return textContent(node.props.children);
}`,
      explanation: "This is the same rule that makes `{cond && <X />}` work and that causes the stray `0` bug. Note that an element with no `children` prop gives `textContent(undefined)`, which correctly renders nothing.",
    },
    {
      kind: "self-check",
      id: "html-to-jsx",
      title: "Convert HTML to JSX",
      difficulty: "easy",
      language: "tsx",
      prompt: `Convert this HTML into a JSX component \`SignupForm\`:

\`\`\`html
<h2 class="title">Sign up</h2>
<form onsubmit="return false">
  <label for="email">Email</label>
  <input id="email" type="email" required tabindex="1">
  <br>
  <button style="margin-top: 8px; background-color: navy" disabled>Send</button>
</form>
\`\`\``,
      requirements: ["Single root", "Valid attribute names", "Closed tags", "Style as an object"],
      hints: ["You need a Fragment because there are two top-level siblings.", "`onsubmit` becomes an `onSubmit` function that calls `e.preventDefault()`."],
      checklist: [
        "The two siblings are wrapped in `<>...</>`",
        "`class` → `className`, `for` → `htmlFor`, `tabindex` → `tabIndex`",
        "`<input>` and `<br>` are self-closed",
        "`style={{ marginTop: 8, backgroundColor: \"navy\" }}`",
        "`onSubmit={(e) => e.preventDefault()}` replaces the inline string handler",
      ],
      solution: `export function SignupForm() {
  return (
    <>
      <h2 className="title">Sign up</h2>
      <form onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="email">Email</label>
        <input id="email" type="email" required tabIndex={1} />
        <br />
        <button style={{ marginTop: 8, backgroundColor: "navy" }} disabled>
          Send
        </button>
      </form>
    </>
  );
}`,
      explanation: "Every change follows a JSX rule: one root, closed tags, camelCase names, expressions in braces, objects for style and functions for event handlers.",
    },
  ],

  quiz: [
    {
      id: "q-zero",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "`items` is an empty array. What appears on screen?",
      code: { language: "tsx", code: `<div>{items.length && <List items={items} />}</div>` },
      options: ["Nothing", "0", "false", "An error"],
      answer: 1,
      explanation: "`0 && …` evaluates to `0`, and numbers render as text.",
    },
    {
      id: "q-capital",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why does `<card title=\"x\" />` not render the `card` component you defined?",
      options: [
        "Components must be default-exported",
        "Lowercase tags compile to string types, so React creates a `<card>` DOM element",
        "`title` is a reserved prop",
        "JSX requires a Fragment",
      ],
      answer: 1,
      explanation: "Capitalisation is how JSX distinguishes components (references) from DOM tags (strings). Name it `Card`.",
    },
    {
      id: "q-compiles",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "With the automatic JSX runtime, which import is added to files that use JSX?",
      options: ["`import React from \"react\"`", "`import { jsx } from \"react/jsx-runtime\"`", "`import { render } from \"react-dom\"`", "None: JSX is interpreted at runtime"],
      answer: 1,
      explanation: "Since React 17 the compiler injects `jsx`/`jsxs` from `react/jsx-runtime`; you no longer need React in scope.",
    },
    {
      id: "q-renders-nothing",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which children render **nothing**? (Select all that apply)",
      options: ["`null`", "`false`", "`0`", "`undefined`", "`\"\"` (empty string)", "`true`"],
      answers: [0, 1, 3, 4, 5],
      optionNotes: [null, null, "Numbers render, including 0.", null, "It renders an empty text node, which displays nothing.", null],
      explanation: "`null`, `undefined` and booleans are skipped. An empty string renders an empty text node, visually nothing. `0` is a number and renders.",
    },
    {
      id: "q-style",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Fill the gap: `<p style=____>` to set a 12px top margin.",
      options: ["`\"margin-top: 12px\"`", "`{{ marginTop: 12 }}`", "`{ marginTop: 12 }`", "`{{ \"margin-top\": \"12\" }}`"],
      answer: 1,
      explanation: "The outer braces open an expression slot; the inner braces are an object literal. Numbers get `px` added automatically.",
    },
    {
      id: "q-xss",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`<p>{userComment}</p>` is safe even if `userComment` contains `<script>` tags.",
      answer: true,
      explanation: "Text children are inserted as text, not parsed as HTML.",
    },
  ],

  recap: [
    "JSX is syntax sugar compiled to `jsx()` calls (automatic runtime) that return element objects.",
    "Lowercase tags are DOM elements (strings); capitalised tags are components (references).",
    "Rules: one root (use Fragments), close all tags, camelCase attributes, expressions in `{}`.",
    "`null`, `undefined` and booleans render nothing; numbers, including `0`, render.",
    "`style` takes an object; numbers get `px` except unitless properties.",
    "Text is auto-escaped; `dangerouslySetInnerHTML` bypasses escaping and requires sanitizing.",
  ],

  flashcards: [
    { id: "fc-fragment", kind: "syntax", front: "How do you return two siblings without an extra DOM node?", back: "Wrap them in a Fragment: `<>…</>` (or `<Fragment key={…}>` when a key is needed)." },
    { id: "fc-runtime", kind: "definition", front: "What is the automatic JSX runtime?", back: "The React 17+ transform that compiles JSX to `jsx()` calls imported from `react/jsx-runtime`, so `React` need not be in scope." },
    { id: "fc-zero", kind: "mistake", front: "Why does `{n && <X />}` sometimes print 0?", back: "When `n` is 0 the expression evaluates to 0, and numbers render. Use `n > 0 &&` or a ternary." },
    { id: "fc-classname", kind: "syntax", front: "JSX names for HTML `class`, `for`, `tabindex`?", back: "`className`, `htmlFor`, `tabIndex`." },
    { id: "fc-escape", kind: "interview", front: "How does JSX help prevent XSS?", back: "Embedded strings are inserted as text, never parsed as HTML; only `dangerouslySetInnerHTML` bypasses this." },
  ],

  references: [
    { label: "react.dev: Writing Markup with JSX", url: "https://react.dev/learn/writing-markup-with-jsx" },
    { label: "react.dev: JavaScript in JSX with Curly Braces", url: "https://react.dev/learn/javascript-in-jsx-with-curly-braces" },
    { label: "React blog: Introducing the New JSX Transform", url: "https://legacy.reactjs.org/blog/2020/09/22/introducing-the-new-jsx-transform.html" },
    { label: "react.dev: Common components (dangerouslySetInnerHTML)", url: "https://react.dev/reference/react-dom/components/common" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const foundations: Module = {
  slug: "react-foundations",
  title: "React Foundations: Architecture and JSX",
  level: "beginner",
  introduction: `Start with the mental model that everything else in React builds on: the UI is a function of state, components return lightweight element descriptions, and React turns those descriptions into DOM through a render phase and a commit phase. Then learn JSX, the syntax you will write every day, including exactly what it compiles to and which values it renders.`,
  objectives: [
    "Explain React's declarative model and the trigger → render → commit cycle",
    "Describe elements, components and the component tree",
    "Write correct JSX and predict what it renders",
    "Set up a React 19 entry point with `createRoot`",
  ],
  lessons: [reactArchitecture, jsx],
  quiz: [
    {
      id: "m-react-f-1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does a React component return?",
      options: ["DOM nodes", "An HTML string", "React elements describing the UI", "A promise of DOM nodes"],
      answer: 2,
      explanation: "Components return elements (plain objects). The renderer creates and updates DOM nodes during commit.",
    },
    {
      id: "m-react-f-2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What text does this render when `unread` is 0?",
      code: { language: "tsx", code: `<h2>Inbox {unread && <b>({unread})</b>}</h2>` },
      options: ["Inbox", "Inbox 0", "Inbox (0)", "Inbox false"],
      answer: 1,
      explanation: "`0 && …` is `0`, which renders as text.",
    },
    {
      id: "m-react-f-3",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Rendering a component always causes DOM mutations.",
      answer: false,
      explanation: "Rendering is calling the component. If the output did not change, the commit has nothing to do.",
    },
    {
      id: "m-react-f-4",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your team wants to start a new React 19 single-page dashboard with no server rendering. What is a sensible starting point?",
      options: ["Create React App", "Vite with the React template", "A script tag loading React from a CDN in production", "Write a custom webpack config from scratch"],
      answer: 1,
      explanation: "Vite is the common choice for client-only apps; CRA is deprecated. A framework such as Next.js is recommended when you need routing, SSR or data loading.",
    },
    {
      id: "m-react-f-5",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "JSX attribute for the HTML `class` attribute:",
      accepted: ["className"],
      explanation: "`class` is a reserved word in JavaScript, so JSX uses `className`.",
    },
  ],
  assignment: {
    title: "Profile card from scratch",
    brief: "Create a Vite + React + TypeScript project and build a `ProfileCard` that renders a user's avatar, name, role and a list of skills, rendering correctly for users with and without skills.",
    requirements: [
      "Mount the app with `createRoot` inside `<StrictMode>`",
      "Render the card from a `user` object defined in `App.tsx` (no hard-coded text in the JSX)",
      "Use a Fragment, a `style` object and a conditional that shows \"No skills listed\" when the array is empty",
      "Write a plain JavaScript object (no JSX) that describes the same card as nested `{ type, props }` elements in a comment, to show what JSX compiles to",
    ],
    acceptanceCriteria: [
      "No React warnings appear in the browser console",
      "An empty `skills` array never renders a stray `0`",
      "Changing the `user` object and saving updates the UI without manual DOM code",
    ],
    stretchGoals: ["Add a bio rendered from Markdown using a sanitizer and `dangerouslySetInnerHTML`, and explain why sanitizing is required"],
  },
  summary: [
    "React renders UI from components; the UI is derived from data, not manually mutated.",
    "Elements are immutable descriptions; components are functions that return them.",
    "Updates go trigger → render → commit; only commit touches the DOM.",
    "JSX compiles to `jsx()` calls; know which values render and the `0 &&` pitfall.",
  ],
};

export default foundations;
